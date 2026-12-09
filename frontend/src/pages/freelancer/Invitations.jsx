import { Check, ExternalLink, Inbox, X } from 'lucide-react'
import { useToast } from '../../context/ToastContext'
import { useAsync } from '../../hooks/useAsync'
import { api, errorMessage } from '../../services/api'
import { dateTime } from '../../utils/format'
import { Badge, EmptyState, ErrorBanner, PageHeader, Spinner } from '../../components/ui'

export default function Invitations() {
  const toast = useToast()
  const { data, loading, error, reload } = useAsync(() => Promise.all([api.interviews(), api.myProjects()]).then(([interviews, projects]) => ({ interviews, projects })), [])
  const respond = async (id, action) => {
    try { await api.respondInterview(id, action); toast.success(action === 'accept' ? 'Interview accepted.' : 'Interview declined.'); reload() } catch (err) { toast.error(errorMessage(err)) }
  }
  const pending = (data?.interviews || []).filter((i) => i.status === 'pending')
  const answered = (data?.interviews || []).filter((i) => i.status !== 'pending')

  return (
    <div className="space-y-8">
      <PageHeader title="Project Invitations" subtitle="Reply to interview requests and follow where you stand on each project." />
      {loading && <Spinner />}
      <ErrorBanner message={error} onRetry={reload} />
      {data && (
        <>
          <section>
            <h2 className="mb-3 text-lg font-extrabold">Waiting for your reply</h2>
            {pending.length === 0 ? <EmptyState icon={Inbox} title="No pending invitations">New interview requests will show up here.</EmptyState> : (
              <div className="grid gap-4 lg:grid-cols-2">
                {pending.map((i) => (
                  <article key={i.id} className="card border-l-4 border-l-pulse-500 p-5">
                    <h3 className="font-bold">{i.project_title}</h3>
                    <p className="text-sm text-ink-soft">{i.manager_name}{i.company ? ` · ${i.company}` : ''}</p>
                    <p className="mt-3 text-sm"><strong>{dateTime(i.scheduled_start)}</strong> · {i.duration_minutes} min · {i.meeting_type}</p>
                    {i.meeting_link && <a className="mt-1 inline-flex items-center gap-1 text-sm font-semibold text-brand-600" href={i.meeting_link} target="_blank" rel="noreferrer noopener"><ExternalLink size={14} /> Meeting link</a>}
                    {i.notes && <p className="mt-2 text-sm text-ink-soft">“{i.notes}”</p>}
                    <div className="mt-4 flex gap-2"><button className="btn btn-primary" onClick={() => respond(i.id, 'accept')}><Check size={16} /> Accept</button><button className="btn btn-danger" onClick={() => respond(i.id, 'decline')}><X size={16} /> Decline</button></div>
                  </article>
                ))}
              </div>
            )}
          </section>
          <section>
            <h2 className="mb-3 text-lg font-extrabold">Project selection status</h2>
            {data.projects.length === 0 ? <p className="text-sm text-ink-soft">You have not been shortlisted for a project yet.</p> : (
              <div className="card divide-y divide-slate-100">{data.projects.map((p) => (
                <div key={p.project_id} className="flex flex-wrap items-center justify-between gap-2 p-4 text-sm">
                  <div><div className="font-bold">{p.project_title}</div><div className="text-ink-mute">{p.skills.join(', ')}{p.duration_months ? ` · ${p.duration_months} mo` : ''}{p.hours_per_day ? ` · ${p.hours_per_day} h/day` : ''}</div></div><Badge status={p.status} />
                </div>))}</div>
            )}
          </section>
          {answered.length > 0 && (
            <section>
              <h2 className="mb-3 text-lg font-extrabold">Earlier invitations</h2>
              <div className="card divide-y divide-slate-100">{answered.map((i) => <div key={i.id} className="flex flex-wrap items-center justify-between gap-2 p-4 text-sm"><div><div className="font-semibold">{i.project_title}</div><div className="text-ink-mute">{dateTime(i.scheduled_start)}</div></div><div className="flex gap-1.5">{i.outcome && <Badge status={i.outcome} />}<Badge status={i.status} /></div></div>)}</div>
            </section>
          )}
        </>
      )}
    </div>
  )
}
