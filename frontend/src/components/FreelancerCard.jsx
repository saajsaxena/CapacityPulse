import { useState } from 'react'
import { Bookmark, BookmarkCheck, CalendarCheck2, ChevronDown, ChevronUp, Clock, Eye, IndianRupee, Star } from 'lucide-react'
import { Avatar, Badge, ScoreRing } from './ui'
import { dateOnly, inr } from '../utils/format'

export const skillNames = (f) => (f.skills || []).map((s) => (typeof s === 'string' ? s : s.name))

const BREAKDOWN_LABELS = { skills: 'Skills', experience: 'Experience', availability: 'Availability', budget: 'Budget fit', hours: 'Working hours' }

/** Works for both match results (has `score`) and plain freelancer profiles from the search page. */
export default function FreelancerCard({ f, onView, onShortlist, shortlisted, busy }) {
  const [open, setOpen] = useState(false)
  const id = f.freelancer_id ?? f.id
  const matched = new Set(f.matched_skills || [])
  const isMatch = f.score != null
  const nextWindow = f.availability?.[0]

  return (
    <article className="card flex flex-col p-5">
      <div className="flex items-start gap-3">
        <Avatar name={f.name} size={44} />
        <div className="min-w-0 flex-1">
          <h3 className="truncate font-bold">{f.name}</h3>
          <p className="truncate text-sm text-ink-soft">{f.headline || 'No headline yet'}</p>
          {f.is_demo && <span className="mt-1 inline-block rounded bg-slate-100 px-1.5 py-0.5 text-[11px] font-semibold text-ink-mute">Demo profile</span>}
        </div>
        {isMatch && <ScoreRing score={f.score} />}
      </div>

      {isMatch && <div className="mt-3"><Badge status={f.match_type} /></div>}

      <div className="mt-3 flex flex-wrap gap-1.5">
        {skillNames(f).map((s) => (
          <span key={s} className={`rounded-md px-2 py-0.5 text-xs font-semibold ${matched.has(s) ? 'bg-brand-100 text-brand-700' : 'bg-slate-100 text-ink-soft'}`}>{s}</span>
        ))}
      </div>

      <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
        <div className="flex items-center gap-1.5"><Star size={15} className="text-pulse-500" /><dt className="sr-only">Experience</dt><dd>{f.years_experience} yrs experience</dd></div>
        <div className="flex items-center gap-1.5"><IndianRupee size={15} className="text-brand-600" /><dt className="sr-only">Rate</dt><dd>{inr(f.hourly_rate)} / hour</dd></div>
        <div className="flex items-center gap-1.5"><Clock size={15} className="text-brand-600" /><dt className="sr-only">Daily hours</dt><dd>Up to {f.daily_hours} h / day</dd></div>
        <div className="flex items-center gap-1.5"><CalendarCheck2 size={15} className="text-brand-600" />
          <dt className="sr-only">Availability</dt>
          <dd>{isMatch ? `${Math.round(f.availability_coverage_pct)}% of project window` : nextWindow ? `From ${dateOnly(nextWindow.start_date)}` : 'No availability set'}</dd>
        </div>
      </dl>

      {isMatch && (
        <div className="mt-4 rounded-lg bg-brand-50 px-3 py-2 text-sm">
          <span className="text-ink-soft">Estimated cost </span><strong>{inr(f.estimated_cost)}</strong>
          <span className="text-xs text-ink-mute"> · {f.working_days} working days</span>
        </div>
      )}

      {isMatch && (
        <button className="mt-3 flex items-center gap-1 text-sm font-semibold text-brand-600" onClick={() => setOpen((o) => !o)} aria-expanded={open}>
          Why this score {open ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
        </button>
      )}
      {open && isMatch && (
        <div className="mt-2 space-y-3 text-sm">
          <ul className="space-y-1.5">
            {Object.entries(f.score_breakdown).map(([key, v]) => (
              <li key={key}>
                <div className="flex justify-between text-xs"><span className="font-semibold">{BREAKDOWN_LABELS[key]} <span className="font-normal text-ink-mute">({Math.round(v.weight * 100)}% weight)</span></span><span>{v.score} → {v.contribution} pts</span></div>
                <div className="mt-0.5 h-1.5 rounded-full bg-slate-100"><div className="h-1.5 rounded-full bg-brand-500" style={{ width: `${v.score}%` }} /></div>
              </li>
            ))}
          </ul>
          <ul className="list-disc space-y-1 pl-5 text-ink-soft">{f.explanations.map((e, i) => <li key={i}>{e}</li>)}</ul>
        </div>
      )}

      <div className="mt-auto flex gap-2 pt-4">
        <button className="btn btn-ghost flex-1" onClick={() => onView?.(id)}><Eye size={16} /> View profile</button>
        {onShortlist && (
          <button className={`btn flex-1 ${shortlisted ? 'bg-ok-100 text-ok-600' : 'btn-primary'}`} disabled={shortlisted || busy} onClick={() => onShortlist(f)}>
            {shortlisted ? <><BookmarkCheck size={16} /> Shortlisted</> : <><Bookmark size={16} /> Shortlist</>}
          </button>
        )}
      </div>
    </article>
  )
}
