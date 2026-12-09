import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Bookmark, CalendarPlus, Eye, Trash2 } from 'lucide-react'
import { useToast } from '../../context/ToastContext'
import { useAsync } from '../../hooks/useAsync'
import { api, errorMessage } from '../../services/api'
import { inr } from '../../utils/format'
import { Avatar, Badge, ConfirmButton, EmptyState, ErrorBanner, PageHeader, Spinner } from '../../components/ui'
import FreelancerModal from '../../components/FreelancerModal'
import ScheduleInterviewModal from '../../components/ScheduleInterviewModal'

export default function Shortlisted() {
  const toast = useToast()
  const { data, loading, error, reload } = useAsync(api.shortlists, [])
  const [project, setProject] = useState('')
  const [viewId, setViewId] = useState(null)
  const [schedule, setSchedule] = useState(null)
  const projects = useMemo(() => [...new Map((data || []).map((s) => [s.project_id, s.project_title]))], [data])
  const rows = (data || []).filter((s) => !project || String(s.project_id) === project)

  const remove = async (s) => {
    try { await api.removeShortlist(s.project_id, s.freelancer.id); toast.success('Removed from shortlist.'); reload() } catch (err) { toast.error(errorMessage(err)) }
  }

  return (
    <div className="space-y-6">
      <PageHeader title="Shortlisted Freelancers" subtitle="People you are considering. Schedule interviews from here."
        actions={projects.length > 1 && <select aria-label="Filter by project" className="input !w-auto" value={project} onChange={(e) => setProject(e.target.value)}><option value="">All projects</option>{projects.map(([id, title]) => <option key={id} value={id}>{title}</option>)}</select>} />
      {loading && <Spinner />}
      <ErrorBanner message={error} onRetry={reload} />
      {data && rows.length === 0 && <EmptyState icon={Bookmark} title="Nobody shortlisted yet" action={<Link className="btn btn-primary" to="/manager/planner">Find freelancers</Link>}>Use the Shortlist button on any freelancer card.</EmptyState>}
      {rows.length > 0 && (
        <div className="card overflow-x-auto">
          <table className="w-full min-w-[48rem]">
            <thead><tr><th className="th">Freelancer</th><th className="th">Project</th><th className="th">Experience</th><th className="th">Rate</th><th className="th">Match</th><th className="th">Status</th><th className="th text-right">Actions</th></tr></thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map((s) => (
                <tr key={s.id}>
                  <td className="td"><div className="flex items-center gap-3"><Avatar name={s.freelancer.name} size={34} /><div><div className="font-bold">{s.freelancer.name}</div><div className="text-xs text-ink-mute">{s.freelancer.headline}</div></div></div></td>
                  <td className="td">{s.project_title}</td>
                  <td className="td">{s.freelancer.years_experience} yrs</td>
                  <td className="td">{inr(s.freelancer.hourly_rate)}/h</td>
                  <td className="td">{s.match_score ?? '—'}</td>
                  <td className="td"><Badge status={s.status} /></td>
                  <td className="td"><div className="flex justify-end gap-2">
                    <button className="btn btn-ghost" onClick={() => setViewId(s.freelancer.id)}><Eye size={16} /> Profile</button>
                    {['shortlisted', 'interviewing'].includes(s.status) && <button className="btn btn-primary" onClick={() => setSchedule({ project_id: s.project_id, freelancer_id: s.freelancer.id, label: `${s.freelancer.name} — ${s.project_title}` })}><CalendarPlus size={16} /> Interview</button>}
                    {s.status === 'shortlisted' && <ConfirmButton message="Remove from the shortlist?" onConfirm={() => remove(s)}><Trash2 size={16} /><span className="sr-only">Remove</span></ConfirmButton>}
                  </div></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {viewId && <FreelancerModal id={viewId} onClose={() => setViewId(null)} />}
      {schedule && <ScheduleInterviewModal preset={schedule} onClose={() => setSchedule(null)} onCreated={reload} />}
    </div>
  )
}
