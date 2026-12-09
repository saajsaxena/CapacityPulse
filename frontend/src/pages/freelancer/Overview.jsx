import { Link } from 'react-router-dom'
import { CalendarClock, Inbox, Trophy, UserRound } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { useAsync } from '../../hooks/useAsync'
import { api } from '../../services/api'
import { dateTime } from '../../utils/format'
import { Badge, EmptyState, ErrorBanner, PageHeader, Spinner, StatCard } from '../../components/ui'

export default function FreelancerOverview() {
  const { user } = useAuth()
  const { data, loading, error, reload } = useAsync(() => Promise.all([api.myOverview(), api.myProjects()]).then(([o, p]) => ({ ...o, projects: p })), [])
  return (
    <div className="space-y-6">
      <PageHeader title={`Welcome, ${user.full_name.split(' ')[0]}`} subtitle="Keep your profile and availability current so managers can find you." />
      {loading && <Spinner />}
      <ErrorBanner message={error} onRetry={reload} />
      {data && (
        <>
          {data.profile.profile_completeness < 100 && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-pulse-100 p-4 text-sm">
              <div><strong>Your profile is {data.profile.profile_completeness}% complete.</strong> Profiles with skills, rates and availability are the only ones that appear in matches.</div>
              <Link to="/freelancer/skills" className="btn btn-pulse">Finish profile</Link>
            </div>
          )}
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard icon={UserRound} label="Profile complete" value={`${data.profile.profile_completeness}%`} />
            <StatCard icon={Inbox} label="Invitations to answer" value={data.pending_invitations} tone="pulse" />
            <StatCard icon={CalendarClock} label="Upcoming interviews" value={data.upcoming_interviews.length} />
            <StatCard icon={Trophy} label="Projects selected for" value={data.selected_count} tone="ok" />
          </div>
          <div className="grid gap-6 lg:grid-cols-2">
            <section className="card p-5">
              <h2 className="mb-3 text-lg font-extrabold">Next interviews</h2>
              {data.upcoming_interviews.length === 0 ? <EmptyState icon={CalendarClock} title="No interviews booked">Accepted interviews appear here.</EmptyState> : (
                <ul className="divide-y divide-slate-100">{data.upcoming_interviews.map((i) => <li key={i.id} className="py-3 text-sm"><div className="font-semibold">{i.project_title}</div><div className="text-ink-mute">{dateTime(i.scheduled_start)} · {i.meeting_type} with {i.manager_name}</div></li>)}</ul>
              )}
            </section>
            <section className="card p-5">
              <h2 className="mb-3 text-lg font-extrabold">Project selection status</h2>
              {data.projects.length === 0 ? <EmptyState icon={Trophy} title="No projects yet">When a manager shortlists you, the project and its status show up here.</EmptyState> : (
                <ul className="divide-y divide-slate-100">{data.projects.map((p) => <li key={p.project_id} className="flex items-center justify-between gap-2 py-3 text-sm"><div><div className="font-semibold">{p.project_title}</div><div className="text-ink-mute">{p.company || p.manager_name}</div></div><Badge status={p.status} /></li>)}</ul>
              )}
            </section>
          </div>
        </>
      )}
    </div>
  )
}
