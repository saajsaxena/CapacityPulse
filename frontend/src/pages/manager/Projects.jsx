import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { FolderKanban, Plus, Sparkles, Trash2 } from 'lucide-react'
import { usePlanner } from '../../context/PlannerContext'
import { useToast } from '../../context/ToastContext'
import { useAsync } from '../../hooks/useAsync'
import { api, errorMessage } from '../../services/api'
import { dateOnly, inr } from '../../utils/format'
import { Badge, ConfirmButton, EmptyState, ErrorBanner, PageHeader, Spinner } from '../../components/ui'
import NewProjectModal from '../../components/NewProjectModal'

export default function Projects() {
  const navigate = useNavigate()
  const planner = usePlanner()
  const toast = useToast()
  const { data, loading, error, reload } = useAsync(api.projects, [])
  const [creating, setCreating] = useState(false)

  const openInPlanner = (project) => { planner.loadProject(project); navigate('/manager/planner') }
  const setStatus = async (project, status) => {
    try { await api.updateProject(project.id, { status }); toast.success('Status updated.'); reload() } catch (err) { toast.error(errorMessage(err)) }
  }
  const remove = async (project) => {
    try { await api.deleteProject(project.id); if (planner.projectId === project.id) planner.reset(); toast.success('Project deleted.'); reload() } catch (err) { toast.error(errorMessage(err)) }
  }

  return (
    <div className="space-y-6">
      <PageHeader title="Projects" subtitle="Every project keeps its requirements, shortlist, teams and interviews together."
        actions={<button className="btn btn-primary" onClick={() => setCreating(true)}><Plus size={16} /> New project</button>} />
      {loading && <Spinner />}
      <ErrorBanner message={error} onRetry={reload} />
      {data && data.length === 0 && <EmptyState icon={FolderKanban} title="No projects yet" action={<button className="btn btn-primary" onClick={() => setCreating(true)}>Create a project</button>}>Create one here or describe it in the AI planner.</EmptyState>}
      {data && data.length > 0 && (
        <div className="card overflow-x-auto">
          <table className="w-full min-w-[56rem]">
            <thead><tr><th className="th">Project</th><th className="th">Requirements</th><th className="th">Budget</th><th className="th">Progress</th><th className="th">Status</th><th className="th text-right">Actions</th></tr></thead>
            <tbody className="divide-y divide-slate-100">
              {data.map((p) => {
                const r = p.requirements
                return (
                  <tr key={p.id} className="align-top">
                    <td className="td"><div className="font-bold">{p.title}</div><div className="text-xs text-ink-mute">Created {dateOnly(p.created_at)}</div></td>
                    <td className="td">{r ? <><div>{r.team_size} × {r.required_skills.join(', ')}</div><div className="text-xs text-ink-mute">{r.duration_months} mo · {r.hours_per_day} h/day · {r.minimum_experience}+ yrs</div></> : <span className="text-ink-mute">Not set. Use the planner.</span>}</td>
                    <td className="td">{r?.budget ? inr(r.budget) : '—'}{p.approved_team_cost != null && <div className="text-xs text-ok-600">Team cost {inr(p.approved_team_cost)}</div>}</td>
                    <td className="td text-ink-soft">{p.shortlist_count} shortlisted<br />{p.interview_count} interviews</td>
                    <td className="td"><select aria-label={`Status of ${p.title}`} className="input !w-auto !py-1" value={p.status} onChange={(e) => setStatus(p, e.target.value)}>{['draft', 'active', 'staffed', 'closed'].map((s) => <option key={s}>{s}</option>)}</select><div className="mt-1"><Badge status={p.status} /></div></td>
                    <td className="td"><div className="flex justify-end gap-2"><button className="btn btn-ghost" onClick={() => openInPlanner(p)}><Sparkles size={16} /> Open in planner</button><ConfirmButton message={`Delete “${p.title}” and all its shortlist, teams and interviews?`} onConfirm={() => remove(p)}><Trash2 size={16} /><span className="sr-only">Delete</span></ConfirmButton></div></td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
      {creating && <NewProjectModal onClose={() => setCreating(false)} onCreated={reload} />}
    </div>
  )
}
