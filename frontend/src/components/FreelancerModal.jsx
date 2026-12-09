import { ExternalLink, Github } from 'lucide-react'
import { useAsync } from '../hooks/useAsync'
import { api } from '../services/api'
import { dateOnly, inr } from '../utils/format'
import { Avatar, ErrorBanner, Modal, Spinner } from './ui'

export default function FreelancerModal({ id, onClose, footer }) {
  const { data: f, loading, error } = useAsync(() => api.freelancer(id), [id])
  return (
    <Modal title="Freelancer profile" onClose={onClose} footer={footer} wide>
      {loading && <Spinner />}
      <ErrorBanner message={error} />
      {f && (
        <div className="space-y-5">
          <div className="flex items-center gap-4">
            <Avatar name={f.name} size={56} />
            <div><h3 className="text-xl font-extrabold">{f.name}</h3><p className="text-ink-soft">{f.headline}</p>{f.is_demo && <span className="text-xs font-semibold text-ink-mute">Demo profile (fictional)</span>}</div>
          </div>
          <dl className="grid grid-cols-3 gap-3 text-center">
            {[['Experience', `${f.years_experience} yrs`], ['Hourly rate', inr(f.hourly_rate)], ['Daily hours', `${f.daily_hours} h`]].map(([k, v]) => (
              <div key={k} className="rounded-lg bg-slate-50 p-3"><dd className="text-lg font-extrabold">{v}</dd><dt className="text-xs text-ink-mute">{k}</dt></div>
            ))}
          </dl>
          {f.bio && <p className="text-sm leading-relaxed text-ink-soft">{f.bio}</p>}
          <div>
            <h4 className="mb-2 text-sm font-bold">Skills</h4>
            <ul className="grid gap-2 sm:grid-cols-2">
              {f.skills.map((s) => (
                <li key={s.name} className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2 text-sm">
                  <span className="font-semibold">{s.name}</span>
                  <span className="flex gap-0.5" aria-label={`Proficiency ${s.proficiency} of 5`}>{[1, 2, 3, 4, 5].map((n) => <span key={n} className={`h-2 w-2 rounded-full ${n <= s.proficiency ? 'bg-brand-500' : 'bg-slate-300'}`} />)}</span>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <h4 className="mb-2 text-sm font-bold">Availability</h4>
            {f.availability.length ? <ul className="space-y-1 text-sm">{f.availability.map((a) => <li key={a.id}>{dateOnly(a.start_date)} → {dateOnly(a.end_date)}{a.note ? <span className="text-ink-mute"> · {a.note}</span> : null}</li>)}</ul> : <p className="text-sm text-ink-mute">No availability windows published.</p>}
          </div>
          {(f.github_url || f.portfolio_url) && (
            <div className="flex flex-wrap gap-2">
              {f.github_url && <a className="btn btn-ghost" href={f.github_url} target="_blank" rel="noreferrer noopener"><Github size={16} /> GitHub</a>}
              {f.portfolio_url && <a className="btn btn-ghost" href={f.portfolio_url} target="_blank" rel="noreferrer noopener"><ExternalLink size={16} /> Portfolio</a>}
            </div>
          )}
        </div>
      )}
    </Modal>
  )
}
