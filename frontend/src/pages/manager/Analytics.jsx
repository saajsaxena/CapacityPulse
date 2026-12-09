import { useAsync } from '../../hooks/useAsync'
import { api } from '../../services/api'
import { inr } from '../../utils/format'
import { BarList, ErrorBanner, PageHeader, Spinner, StatCard } from '../../components/ui'
import { BarChart3, CalendarClock, IndianRupee, Network } from 'lucide-react'

const toItems = (obj) => Object.entries(obj || {}).map(([label, count]) => ({ label, count }))

export default function Analytics() {
  const { data, loading, error, reload } = useAsync(api.analytics, [])
  return (
    <div className="space-y-6">
      <PageHeader title="Analytics" subtitle="How your hiring pipeline and the freelancer pool look right now." />
      {loading && <Spinner />}
      <ErrorBanner message={error} onRetry={reload} />
      {data && (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard icon={BarChart3} label="Projects" value={data.totals.projects} />
            <StatCard icon={Network} label="Approved teams" value={data.totals.approved_teams} tone="ok" />
            <StatCard icon={CalendarClock} label="Interviews" value={data.totals.interviews} tone="pulse" />
            <StatCard icon={IndianRupee} label="Average hourly rate" value={inr(data.rates.average)} hint={`${inr(data.rates.min)} to ${inr(data.rates.max)}`} />
          </div>
          <div className="grid gap-6 lg:grid-cols-2">
            <section className="card p-5"><h2 className="mb-4 text-lg font-extrabold">Skills you ask for</h2><BarList items={data.skills_demanded.map((s) => ({ label: s.skill, count: s.count }))} empty="Save project requirements to see demand." /></section>
            <section className="card p-5"><h2 className="mb-4 text-lg font-extrabold">Freelancers per skill</h2><BarList items={data.skill_supply.map((s) => ({ label: s.skill, count: s.count }))} tone="bg-pulse-500" /></section>
            <section className="card p-5"><h2 className="mb-4 text-lg font-extrabold">Interview pipeline</h2><BarList items={toItems(data.interviews_by_status)} empty="No interviews scheduled yet." /></section>
            <section className="card p-5"><h2 className="mb-4 text-lg font-extrabold">Shortlist status</h2><BarList items={toItems(data.shortlist_by_status)} tone="bg-ok-600" empty="No one shortlisted yet." /></section>
          </div>
          <section className="card p-5">
            <h2 className="mb-4 text-lg font-extrabold">Approved team cost vs budget</h2>
            {data.budget_vs_cost.length === 0 ? <p className="text-sm text-ink-mute">Approve a team to compare its cost with the project budget.</p> : (
              <ul className="space-y-4">{data.budget_vs_cost.map((b) => (
                <li key={b.project}><div className="mb-1 flex justify-between text-sm"><span className="font-semibold">{b.project}</span><span>{inr(b.team_cost)}{b.budget ? ` of ${inr(b.budget)}` : ''}</span></div>
                  <div className="h-2.5 rounded-full bg-slate-100"><div className={`h-2.5 rounded-full ${b.budget && b.team_cost > b.budget ? 'bg-danger-600' : 'bg-brand-500'}`} style={{ width: `${b.budget ? Math.min(100, (b.team_cost / b.budget) * 100) : 100}%` }} /></div></li>
              ))}</ul>
            )}
          </section>
        </>
      )}
    </div>
  )
}
