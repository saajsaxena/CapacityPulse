import { Link } from 'react-router-dom'
import { Bookmark, CalendarClock, FolderKanban, Sparkles, Users } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { useAsync } from '../../hooks/useAsync'
import { api } from '../../services/api'
import { dateTime } from '../../utils/format'
import { Badge, EmptyState, ErrorBanner, PageHeader, Spinner, StatCard } from '../../components/ui'

export default function ManagerOverview() {
  const { user } = useAuth()
  const { data, loading, error, reload } = useAsync(async () => {
    const [analytics, interviews, projects] = await Promise.all([api.analytics(), api.interviews(), api.projects()])
    return { analytics, interviews, projects }
  }, [])

  return (
    <div className="space-y-6">
      <PageHeader title={`Hello, ${user.full_name.split(' ')[0]}`} subtitle="Here is where your hiring stands today."
        actions={<Link to="/manager/planner" className="btn btn-pulse"><Sparkles size={16} /> Plan a new team</Link>} />
      {loading && <Spinner />}
      <ErrorBanner message={error} onRetry={reload} />
      {data && (() => {
        const { totals } = data.analytics
        const pending = data.interviews.filter((i) => i.status === 'pending').length
        const upcoming = data.interviews.filter((i) => i.status === 'accepted' && new Date(i.scheduled_start) >= new Date()).slice(0, 5)
        return (
          <>
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <StatCard icon={FolderKanban} label="Projects" value={totals.projects} />
              <StatCard icon={Bookmark} label="Shortlisted" value={totals.shortlisted} tone="pulse" />
              <StatCard icon={CalendarClock} label="Interviews awaiting reply" value={pending} tone="pulse" />
              <StatCard icon={Users} label="Freelancers in pool" value={totals.freelancers_in_pool} tone="ok" />
            </div>
            <div className="grid gap-6 lg:grid-cols-2">
              <section className="card p-5">
                <h2 className="mb-3 text-lg font-extrabold">Upcoming interviews</h2>
                {upcoming.length === 0 ? <EmptyState icon={CalendarClock} title="Nothing scheduled">Accepted interviews appear here.</EmptyState> : (
                  <ul className="divide-y divide-slate-100">{upcoming.map((i) => (
                    <li key={i.id} className="flex items-center justify-between py-3 text-sm"><div><div className="font-semibold">{i.freelancer_name}</div><div className="text-ink-mute">{i.project_title}</div></div><div className="text-right">{dateTime(i.scheduled_start)}</div></li>
                  ))}</ul>
                )}
              </section>
              <section className="card p-5">
                <h2 className="mb-3 text-lg font-extrabold">Recent projects</h2>
                {data.projects.length === 0 ? <EmptyState icon={FolderKanban} title="No projects yet" action={<Link className="btn btn-primary" to="/manager/planner">Start with the planner</Link>}>Describe a project and save it to track shortlists, teams and interviews.</EmptyState> : (
                  <ul className="divide-y divide-slate-100">{data.projects.slice(0, 5).map((p) => (
                    <li key={p.id} className="flex items-center justify-between py-3 text-sm"><div><div className="font-semibold">{p.title}</div><div className="text-ink-mute">{p.shortlist_count} shortlisted · {p.interview_count} interviews</div></div><Badge status={p.status} /></li>
                  ))}</ul>
                )}
              </section>
            </div>
          </>
        )
      })()}
    </div>
  )
}
