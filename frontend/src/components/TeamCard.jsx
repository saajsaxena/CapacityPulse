import { AlertTriangle, CheckCircle2 } from 'lucide-react'
import { Badge, BudgetGauge } from './ui'
import { inr } from '../utils/format'

/** Shows one team (from the optimiser or a saved team) with its cost against the budget. */
export default function TeamCard({ team, budget, children, highlight }) {
  const over = team.budget_exceeded_by > 0
  const members = team.members || []
  return (
    <article className={`card flex flex-col p-5 ${highlight ? 'ring-2 ring-brand-500' : ''}`}>
      <div className="flex items-start justify-between gap-2">
        <h3 className="text-lg font-extrabold">{team.label}</h3>
        <Badge status={team.match_type} />
      </div>
      <ul className="mt-3 divide-y divide-slate-100">
        {members.map((m) => (
          <li key={m.freelancer_id} className="flex items-center justify-between gap-3 py-2 text-sm">
            <div className="min-w-0"><div className="truncate font-semibold">{m.name}</div><div className="text-xs text-ink-mute">{m.years_experience} yrs · {inr(m.hourly_rate)}/h</div></div>
            <div className="text-right"><div className="font-semibold">{inr(m.estimated_cost)}</div>{m.score != null || m.match_score != null ? <div className="text-xs text-ink-mute">score {m.score ?? m.match_score}</div> : null}</div>
          </li>
        ))}
      </ul>
      <div className="mt-3 rounded-lg bg-slate-50 p-3">
        <div className="flex items-baseline justify-between"><span className="text-sm text-ink-soft">Team cost</span><span className="text-xl font-extrabold">{inr(team.total_cost)}</span></div>
        <div className="mt-2"><BudgetGauge cost={team.total_cost} budget={budget} /></div>
        {budget ? (
          <div className="mt-2 text-sm">
            {over ? <span className="font-semibold text-danger-600">Over budget by {inr(team.budget_exceeded_by)}</span> : <span className="font-semibold text-ok-600">{inr(team.budget_remaining)} remaining</span>}
          </div>
        ) : null}
      </div>
      {team.skill_coverage_pct != null && (
        <dl className="mt-3 grid grid-cols-3 gap-2 text-center text-xs">
          <div className="rounded-lg bg-slate-50 p-2"><dd className="text-base font-extrabold">{Math.round(team.skill_coverage_pct)}%</dd><dt className="text-ink-mute">skills covered</dt></div>
          <div className="rounded-lg bg-slate-50 p-2"><dd className="text-base font-extrabold">{team.average_member_score ?? '—'}</dd><dt className="text-ink-mute">avg score</dt></div>
          <div className="rounded-lg bg-slate-50 p-2"><dd className="text-base font-extrabold">{team.total_experience_years ?? '—'}</dd><dt className="text-ink-mute">total yrs</dt></div>
        </dl>
      )}
      <div className="mt-3 text-sm">
        {team.unmet_requirements?.length ? (
          <ul className="space-y-1 text-pulse-700">{team.unmet_requirements.map((u, i) => <li key={i} className="flex gap-1.5"><AlertTriangle size={15} className="mt-0.5 shrink-0" />{u}</li>)}</ul>
        ) : (
          <p className="flex items-center gap-1.5 text-ok-600"><CheckCircle2 size={15} /> Meets every requirement</p>
        )}
      </div>
      {children && <div className="mt-auto flex flex-wrap gap-2 pt-4">{children}</div>}
    </article>
  )
}
