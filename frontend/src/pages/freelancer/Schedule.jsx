import { CalendarClock, ExternalLink } from 'lucide-react'
import { useAsync } from '../../hooks/useAsync'
import { api } from '../../services/api'
import { dateTime } from '../../utils/format'
import { Badge, EmptyState, ErrorBanner, PageHeader, Spinner } from '../../components/ui'

export default function Schedule() {
  const { data, loading, error, reload } = useAsync(api.interviews, [])
  const booked = (data || []).filter((i) => ['accepted', 'completed'].includes(i.status))
  const now = new Date()
  const upcoming = booked.filter((i) => i.status === 'accepted' && new Date(i.scheduled_start) >= now)
  const past = booked.filter((i) => !upcoming.includes(i))
  const Row = ({ i }) => (
    <li className="flex flex-wrap items-center justify-between gap-3 p-4 text-sm">
      <div><div className="font-bold">{i.project_title}</div><div className="text-ink-soft">{dateTime(i.scheduled_start)} · {i.duration_minutes} min · {i.meeting_type}</div><div className="text-ink-mute">with {i.manager_name}</div></div>
      <div className="flex items-center gap-2">{i.outcome && <Badge status={i.outcome} />}<Badge status={i.status} />{i.meeting_link && <a className="btn btn-ghost" href={i.meeting_link} target="_blank" rel="noreferrer noopener"><ExternalLink size={16} /> Join</a>}</div>
    </li>
  )
  return (
    <div className="max-w-3xl space-y-6">
      <PageHeader title="Interview Schedule" subtitle="Interviews you have accepted." />
      {loading && <Spinner />}
      <ErrorBanner message={error} onRetry={reload} />
      {data && booked.length === 0 && <EmptyState icon={CalendarClock} title="No interviews scheduled">Accept an invitation and it will appear here.</EmptyState>}
      {upcoming.length > 0 && <section><h2 className="mb-2 text-lg font-extrabold">Upcoming</h2><ul className="card divide-y divide-slate-100">{upcoming.map((i) => <Row key={i.id} i={i} />)}</ul></section>}
      {past.length > 0 && <section><h2 className="mb-2 text-lg font-extrabold">Past</h2><ul className="card divide-y divide-slate-100">{past.map((i) => <Row key={i.id} i={i} />)}</ul></section>}
    </div>
  )
}
