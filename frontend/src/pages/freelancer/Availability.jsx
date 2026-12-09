import { useState } from 'react'
import { CalendarDays, Trash2 } from 'lucide-react'
import { useToast } from '../../context/ToastContext'
import { useAsync } from '../../hooks/useAsync'
import { api, errorMessage } from '../../services/api'
import { dateOnly, todayISO } from '../../utils/format'
import { ConfirmButton, EmptyState, ErrorBanner, Field, PageHeader, Spinner } from '../../components/ui'

export default function AvailabilityPage() {
  const toast = useToast()
  const { data, loading, error, reload } = useAsync(api.myProfile, [])
  const [form, setForm] = useState({ start_date: todayISO(), end_date: '', note: '' })
  const [formError, setFormError] = useState('')

  const add = async (e) => {
    e.preventDefault(); setFormError('')
    if (!form.end_date) return setFormError('Choose an end date.')
    if (form.end_date < form.start_date) return setFormError('The end date cannot be before the start date.')
    try { await api.addAvailability({ ...form, note: form.note || null }); toast.success('Availability added.'); setForm({ ...form, end_date: '', note: '' }); reload() }
    catch (err) { setFormError(errorMessage(err)) }
  }
  const remove = async (id) => { try { await api.deleteAvailability(id); toast.success('Window removed.'); reload() } catch (err) { toast.error(errorMessage(err)) } }

  return (
    <div className="max-w-3xl space-y-6">
      <PageHeader title="Availability" subtitle="Add the date ranges when you can start work. Matching checks these against each project’s dates." />
      <form onSubmit={add} className="card grid gap-4 p-5 sm:grid-cols-4">
        <div className="sm:col-span-4"><ErrorBanner message={formError} /></div>
        <Field label="Available from"><input type="date" className="input" required value={form.start_date} onChange={(e) => setForm({ ...form, start_date: e.target.value })} /></Field>
        <Field label="Available until"><input type="date" className="input" required min={form.start_date} value={form.end_date} onChange={(e) => setForm({ ...form, end_date: e.target.value })} /></Field>
        <div className="sm:col-span-2"><Field label="Note (optional)"><input className="input" maxLength={200} value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} /></Field></div>
        <div className="sm:col-span-4"><button className="btn btn-primary">Add window</button></div>
      </form>
      {loading && <Spinner />}
      <ErrorBanner message={error} onRetry={reload} />
      {data && (data.availability.length === 0 ? <EmptyState icon={CalendarDays} title="No availability yet">Without an availability window you will not match any project dates.</EmptyState> : (
        <ul className="card divide-y divide-slate-100">
          {data.availability.map((a) => (
            <li key={a.id} className="flex items-center justify-between gap-3 p-4 text-sm"><div><div className="font-bold">{dateOnly(a.start_date)} → {dateOnly(a.end_date)}</div>{a.note && <div className="text-ink-mute">{a.note}</div>}</div>
              <ConfirmButton message="Remove this availability window?" onConfirm={() => remove(a.id)}><Trash2 size={16} /> Remove</ConfirmButton></li>
          ))}
        </ul>
      ))}
    </div>
  )
}
