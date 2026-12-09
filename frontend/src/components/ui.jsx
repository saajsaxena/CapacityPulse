import { useEffect, useRef, useState } from 'react'
import { AlertTriangle, Inbox, Loader2, X } from 'lucide-react'

export function Spinner({ label = 'Loading…' }) {
  return (
    <div className="flex items-center justify-center gap-2 py-12 text-sm text-ink-mute" role="status">
      <Loader2 className="animate-spin" size={18} /> {label}
    </div>
  )
}

export function ErrorBanner({ message, onRetry }) {
  if (!message) return null
  return (
    <div className="flex items-start gap-3 rounded-lg bg-danger-100 p-3 text-sm text-danger-600" role="alert">
      <AlertTriangle size={18} className="mt-0.5 shrink-0" />
      <div className="flex-1">{message}</div>
      {onRetry && <button className="font-semibold underline" onClick={onRetry}>Retry</button>}
    </div>
  )
}

export function EmptyState({ icon: Icon = Inbox, title, children, action }) {
  return (
    <div className="flex flex-col items-center rounded-xl border border-dashed border-slate-300 bg-white/60 px-6 py-12 text-center">
      <div className="mb-3 rounded-full bg-brand-50 p-3 text-brand-600"><Icon size={22} /></div>
      <h3 className="text-base font-bold">{title}</h3>
      {children && <p className="mt-1 max-w-md text-sm text-ink-soft">{children}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  )
}

export function PageHeader({ title, subtitle, actions }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-2xl font-extrabold">{title}</h1>
        {subtitle && <p className="mt-1 max-w-2xl text-sm text-ink-soft">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  )
}

export function StatCard({ icon: Icon, label, value, hint, tone = 'brand' }) {
  const tones = { brand: 'bg-brand-50 text-brand-600', pulse: 'bg-pulse-100 text-pulse-700', ok: 'bg-ok-100 text-ok-600', danger: 'bg-danger-100 text-danger-600' }
  return (
    <div className="card flex items-center gap-4 p-4">
      {Icon && <div className={`rounded-lg p-2.5 ${tones[tone]}`}><Icon size={20} /></div>}
      <div>
        <div className="text-2xl font-extrabold leading-none">{value}</div>
        <div className="mt-1 text-sm text-ink-soft">{label}</div>
        {hint && <div className="text-xs text-ink-mute">{hint}</div>}
      </div>
    </div>
  )
}

const BADGES = {
  ideal: 'bg-ok-100 text-ok-600', approved: 'bg-ok-100 text-ok-600', accepted: 'bg-ok-100 text-ok-600', staffed: 'bg-ok-100 text-ok-600',
  partial: 'bg-pulse-100 text-pulse-700', pending: 'bg-pulse-100 text-pulse-700', interviewing: 'bg-pulse-100 text-pulse-700',
  declined: 'bg-danger-100 text-danger-600', rejected: 'bg-danger-100 text-danger-600',
  completed: 'bg-brand-100 text-brand-700', active: 'bg-brand-100 text-brand-700', shortlisted: 'bg-brand-50 text-brand-700',
  draft: 'bg-slate-100 text-ink-soft', closed: 'bg-slate-100 text-ink-soft', cancelled: 'bg-slate-100 text-ink-soft', proposed: 'bg-slate-100 text-ink-soft',
}
const LABELS = { ideal: 'Ideal match', partial: 'Partial match' }

export function Badge({ status, children, className = '' }) {
  const text = children ?? LABELS[status] ?? (status ? status[0].toUpperCase() + status.slice(1) : '')
  return <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${BADGES[status] || 'bg-slate-100 text-ink-soft'} ${className}`}>{text}</span>
}

export function Modal({ title, onClose, children, footer, wide = false }) {
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    return () => { window.removeEventListener('keydown', onKey); document.body.style.overflow = '' }
  }, [onClose])
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-ink/50 p-0 sm:items-center sm:p-4" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div role="dialog" aria-modal="true" aria-label={title} className={`flex max-h-[92vh] w-full flex-col rounded-t-2xl bg-white shadow-2xl sm:rounded-2xl ${wide ? 'sm:max-w-3xl' : 'sm:max-w-lg'}`}>
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <h2 className="text-lg font-bold">{title}</h2>
          <button onClick={onClose} aria-label="Close" className="rounded p-1 text-ink-mute hover:bg-slate-100"><X size={18} /></button>
        </div>
        <div className="overflow-y-auto px-5 py-4">{children}</div>
        {footer && <div className="flex flex-wrap justify-end gap-2 border-t border-slate-200 px-5 py-3">{footer}</div>}
      </div>
    </div>
  )
}

export function Field({ label, hint, children }) {
  return (
    <label className="block">
      <span className="label">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-xs text-ink-mute">{hint}</span>}
    </label>
  )
}

export function TagInput({ value, onChange, suggestions = [], placeholder = 'Type a skill and press Enter' }) {
  const [draft, setDraft] = useState('')
  const listId = useRef(`skills-${Math.random().toString(36).slice(2)}`).current
  const add = (raw) => {
    const name = raw.trim().replace(/,$/, '')
    if (name && !value.some((v) => v.toLowerCase() === name.toLowerCase())) onChange([...value, name])
    setDraft('')
  }
  return (
    <div className="flex flex-wrap items-center gap-1.5 rounded-lg border border-slate-300 bg-white p-1.5 focus-within:border-brand-500 focus-within:ring-2 focus-within:ring-brand-200">
      {value.map((tag) => (
        <span key={tag} className="inline-flex items-center gap-1 rounded-md bg-brand-50 px-2 py-1 text-sm font-semibold text-brand-700">
          {tag}
          <button type="button" aria-label={`Remove ${tag}`} onClick={() => onChange(value.filter((v) => v !== tag))}><X size={14} /></button>
        </span>
      ))}
      <input list={listId} className="min-w-[10rem] flex-1 bg-transparent px-1.5 py-1 text-sm outline-none" value={draft} placeholder={placeholder}
        onChange={(e) => (e.target.value.endsWith(',') ? add(e.target.value) : setDraft(e.target.value))}
        onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); add(draft) } if (e.key === 'Backspace' && !draft && value.length) onChange(value.slice(0, -1)) }}
        onBlur={() => draft && add(draft)} />
      <datalist id={listId}>{suggestions.map((s) => <option key={s} value={s} />)}</datalist>
    </div>
  )
}

export function ScoreRing({ score, size = 56 }) {
  const r = (size - 8) / 2
  const c = 2 * Math.PI * r
  const color = score >= 80 ? '#23805A' : score >= 60 ? '#0E7C86' : score >= 40 ? '#E9A23B' : '#C23B4E'
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }} aria-label={`Match score ${score} out of 100`}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#E5EAEE" strokeWidth="5" />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={color} strokeWidth="5" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - Math.min(score, 100) / 100)} />
      </svg>
      <span className="absolute inset-0 flex items-center justify-center text-sm font-extrabold">{Math.round(score)}</span>
    </div>
  )
}

/** Cost vs budget bar. A marker shows where the budget line sits when the cost goes over it. */
export function BudgetGauge({ cost, budget }) {
  if (!budget) return <div className="text-xs text-ink-mute">No budget set</div>
  const ratio = cost / budget
  const scale = Math.max(1, ratio)
  const fill = (ratio / scale) * 100
  const marker = (1 / scale) * 100
  const over = ratio > 1
  return (
    <div>
      <div className="relative h-2.5 rounded-full bg-slate-200" role="img" aria-label={over ? 'Over budget' : 'Within budget'}>
        <div className={`h-full rounded-full ${over ? 'bg-danger-600' : ratio > 0.85 ? 'bg-pulse-500' : 'bg-brand-500'}`} style={{ width: `${fill}%` }} />
        {over && <div className="absolute -top-1 h-4 w-0.5 bg-ink" style={{ left: `${marker}%` }} />}
      </div>
      <div className="mt-1 flex justify-between text-xs text-ink-mute"><span>{Math.round(ratio * 100)}% of budget</span><span>{over ? 'over budget' : 'within budget'}</span></div>
    </div>
  )
}

export function BarList({ items, valueKey = 'count', labelKey = 'label', tone = 'bg-brand-500', empty = 'No data yet' }) {
  if (!items?.length) return <p className="py-6 text-center text-sm text-ink-mute">{empty}</p>
  const max = Math.max(...items.map((i) => i[valueKey]), 1)
  return (
    <ul className="space-y-2.5">
      {items.map((item) => (
        <li key={item[labelKey]}>
          <div className="mb-1 flex justify-between text-sm"><span className="font-semibold">{item[labelKey]}</span><span className="text-ink-soft">{item[valueKey]}</span></div>
          <div className="h-2 rounded-full bg-slate-100"><div className={`h-2 rounded-full ${tone}`} style={{ width: `${(item[valueKey] / max) * 100}%` }} /></div>
        </li>
      ))}
    </ul>
  )
}

export function Avatar({ name, size = 40 }) {
  const initials = name.split(' ').filter(Boolean).slice(0, 2).map((p) => p[0]).join('').toUpperCase()
  return <div className="flex shrink-0 items-center justify-center rounded-full bg-brand-900 font-bold text-pulse-500" style={{ width: size, height: size, fontSize: size * 0.36 }}>{initials}</div>
}

export function PulseLogo({ light = false }) {
  return (
    <div className="flex items-center gap-2.5">
      <svg width="30" height="30" viewBox="0 0 32 32" aria-hidden="true"><rect width="32" height="32" rx="8" fill={light ? '#E9A23B' : '#0F2A33'} /><path className="pulse-line" d="M5 17h5l3-8 5 15 3-9h6" fill="none" stroke={light ? '#0F2A33' : '#E9A23B'} strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
      <span className={`text-lg font-extrabold tracking-tight ${light ? 'text-white' : 'text-ink'}`}>CapacityPulse</span>
    </div>
  )
}

export function ConfirmButton({ children, onConfirm, message = 'Are you sure?', className = 'btn btn-danger', disabled }) {
  return <button className={className} disabled={disabled} onClick={() => window.confirm(message) && onConfirm()}>{children}</button>
}
