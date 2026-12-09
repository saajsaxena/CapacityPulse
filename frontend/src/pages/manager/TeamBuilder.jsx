import { useState } from 'react'
import { Link } from 'react-router-dom'
import { CheckCircle2, Network, Save, Trash2 } from 'lucide-react'
import { usePlanner } from '../../context/PlannerContext'
import { useToast } from '../../context/ToastContext'
import { useAsync } from '../../hooks/useAsync'
import { api, errorMessage } from '../../services/api'
import { inr } from '../../utils/format'
import { Badge, ConfirmButton, EmptyState, ErrorBanner, PageHeader, Spinner } from '../../components/ui'
import TeamCard from '../../components/TeamCard'

export default function TeamBuilder() {
  const p = usePlanner()
  const toast = useToast()
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(null)
  const [custom, setCustom] = useState([])
  const teamsQ = useAsync(() => (p.projectId ? api.teams(p.projectId) : Promise.resolve([])), [p.projectId])
  const results = p.results
  const budget = results?.requirements?.budget ?? (p.req.budget === '' ? null : Number(p.req.budget))

  const save = async (label, ids, approve = false, key = label) => {
    setBusy(key); setError('')
    try {
      const pid = await p.ensureProject()
      const team = await api.saveTeam(pid, label, ids)
      if (approve) await api.approveTeam(pid, team.id)
      toast.success(approve ? 'Team approved. Members were notified.' : 'Team saved to the project.')
      teamsQ.reload()
    } catch (err) { setError(errorMessage(err)) } finally { setBusy(null) }
  }

  const approveSaved = async (team) => {
    setBusy(`a${team.id}`); setError('')
    try { await api.approveTeam(p.projectId, team.id); toast.success('Team approved. Members were notified.'); teamsQ.reload() }
    catch (err) { setError(errorMessage(err)) } finally { setBusy(null) }
  }
  const removeSaved = async (team) => {
    try { await api.deleteTeam(p.projectId, team.id); toast.success('Team deleted.'); teamsQ.reload() } catch (err) { setError(errorMessage(err)) }
  }
  const toggle = (id) => setCustom((c) => (c.includes(id) ? c.filter((x) => x !== id) : [...c, id]))
  const approved = (teamsQ.data || []).find((t) => t.status === 'approved')

  return (
    <div className="space-y-8">
      <PageHeader title="Team Builder" subtitle="Compare alternative teams side by side, then save or approve the one you want." />
      <ErrorBanner message={error} />
      {approved && <p className="flex items-center gap-2 rounded-lg bg-ok-100 px-4 py-3 text-sm font-semibold text-ok-600"><CheckCircle2 size={18} /> “{approved.label}” is the approved team for this project.</p>}

      {!results ? (
        <EmptyState icon={Network} title="No team recommendations yet" action={<Link className="btn btn-primary" to="/manager/planner">Go to the AI planner</Link>}>
          Describe your project in the planner and run a search. The best team combinations will show up here for comparison.
        </EmptyState>
      ) : (
        <>
          <section>
            <h2 className="mb-3 text-lg font-extrabold">Recommended teams</h2>
            {results.teams.length === 0 ? <p className="text-sm text-ink-soft">No team could be formed for these requirements.</p> : (
              <>
                <div className="grid gap-4 lg:grid-cols-3">
                  {results.teams.map((t, i) => (
                    <TeamCard key={t.label} team={t} budget={budget} highlight={i === 0}>
                      <button className="btn btn-ghost" disabled={!!busy} onClick={() => save(t.label, t.members.map((m) => m.freelancer_id), false, t.label)}><Save size={16} /> {busy === t.label ? 'Saving…' : 'Save team'}</button>
                      <button className="btn btn-primary" disabled={!!busy} onClick={() => window.confirm(`Approve “${t.label}” as the final team?`) && save(t.label, t.members.map((m) => m.freelancer_id), true, `ok${t.label}`)}><CheckCircle2 size={16} /> {busy === `ok${t.label}` ? 'Approving…' : 'Approve team'}</button>
                    </TeamCard>
                  ))}
                </div>
                <div className="card mt-6 overflow-x-auto">
                  <table className="w-full min-w-[32rem]">
                    <caption className="px-4 pt-4 text-left text-base font-extrabold">Side-by-side comparison</caption>
                    <thead><tr><th className="th">Measure</th>{results.teams.map((t) => <th key={t.label} className="th">{t.label}</th>)}</tr></thead>
                    <tbody className="divide-y divide-slate-100">
                      {[
                        ['Match', (t) => <Badge status={t.match_type} />],
                        ['Team cost', (t) => inr(t.total_cost)],
                        ['Budget left', (t) => (budget ? (t.budget_exceeded_by > 0 ? <span className="font-semibold text-danger-600">−{inr(t.budget_exceeded_by)}</span> : inr(t.budget_remaining)) : '—')],
                        ['Skills covered', (t) => `${Math.round(t.skill_coverage_pct)}%`],
                        ['Average score', (t) => t.average_member_score],
                        ['Total experience', (t) => `${t.total_experience_years} yrs`],
                        ['Unmet requirements', (t) => t.unmet_requirements.length],
                      ].map(([label, cell]) => <tr key={label}><th scope="row" className="td font-semibold text-ink-soft">{label}</th>{results.teams.map((t) => <td key={t.label} className="td">{cell(t)}</td>)}</tr>)}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </section>

          <section className="card p-5">
            <h2 className="text-lg font-extrabold">Build your own team</h2>
            <p className="mb-3 text-sm text-ink-soft">Tick freelancers from the ranked list. The platform calculates the cost when you save.</p>
            <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {results.freelancers.map((f) => (
                <li key={f.freelancer_id}>
                  <label className={`flex cursor-pointer items-center gap-3 rounded-lg border p-3 text-sm ${custom.includes(f.freelancer_id) ? 'border-brand-500 bg-brand-50' : 'border-slate-200'}`}>
                    <input type="checkbox" className="h-4 w-4 accent-teal-700" checked={custom.includes(f.freelancer_id)} onChange={() => toggle(f.freelancer_id)} />
                    <span className="min-w-0 flex-1"><span className="block truncate font-semibold">{f.name}</span><span className="text-xs text-ink-mute">{f.years_experience} yrs · {inr(f.estimated_cost)} · score {f.score}</span></span>
                  </label>
                </li>
              ))}
            </ul>
            <button className="btn btn-primary mt-4" disabled={!custom.length || !!busy} onClick={() => save('Custom team', custom, false, 'custom')}><Save size={16} /> Save custom team ({custom.length})</button>
          </section>
        </>
      )}

      {p.projectId && (
        <section>
          <h2 className="mb-3 text-lg font-extrabold">Saved teams for this project</h2>
          {teamsQ.loading ? <Spinner /> : (teamsQ.data || []).length === 0 ? <p className="text-sm text-ink-soft">No teams saved yet.</p> : (
            <div className="grid gap-4 lg:grid-cols-3">
              {teamsQ.data.map((t) => (
                <TeamCard key={t.id} team={{ ...t, budget_exceeded_by: budget && t.total_cost > budget ? t.total_cost - budget : 0 }} budget={budget} highlight={t.status === 'approved'}>
                  <Badge status={t.status} />
                  {t.status !== 'approved' && <>
                    <button className="btn btn-primary" disabled={!!busy} onClick={() => window.confirm(`Approve “${t.label}”?`) && approveSaved(t)}>Approve</button>
                    <ConfirmButton onConfirm={() => removeSaved(t)} message="Delete this saved team?"><Trash2 size={16} /> Delete</ConfirmButton>
                  </>}
                </TeamCard>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  )
}
