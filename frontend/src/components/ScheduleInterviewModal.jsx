import { useMemo, useState } from 'react'
import { api, errorMessage } from '../services/api'
import { useAsync } from '../hooks/useAsync'
import { useToast } from '../context/ToastContext'
import { localDateTimeInput } from '../utils/format'
import { ErrorBanner, Field, Modal, Spinner } from './ui'

const TYPES = ['Video call', 'Phone call', 'In person']

/** Schedule an interview for someone on a shortlist. `preset` can fix the project and freelancer. */
export default function ScheduleInterviewModal({ preset, onClose, onCreated }) {
  const toast = useToast()
  const { data: entries, loading, error: loadError } = useAsync(api.shortlists, [])
 const eligible = useMemo(() => (entries || []).filter((s) => ['shortlisted', 'interviewing', 'approved'].includes(s.status)), [entries])
  const [choice, setChoice] = useState(preset ? `${preset.project_id}:${preset.freelancer_id}` : '')
  const [form, setForm] = useState({ scheduled_start: localDateTimeInput(24), duration_minutes: 30, meeting_type: 'Video call', meeting_link: '', notes: '' })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value })

  const submit = async () => {
    const [project_id, freelancer_id] = (choice || '').split(':').map(Number)
    if (!project_id) return setError('Choose a shortlisted freelancer first.')
    setBusy(true); setError('')
    try {
      const created = await api.createInterview({
        project_id, freelancer_id, scheduled_start: form.scheduled_start, duration_minutes: Number(form.duration_minutes),
        meeting_type: form.meeting_type, meeting_link: form.meeting_link.trim() || null, notes: form.notes.trim() || null,
      })
      toast.success('Interview invitation sent.')
      onCreated?.(created)
      onClose()
    } catch (err) { setError(errorMessage(err)) } finally { setBusy(false) }
  }

  return (
    <Modal title="Schedule an interview" onClose={onClose}
      footer={<><button className="btn btn-ghost" onClick={onClose}>Cancel</button><button className="btn btn-primary" onClick={submit} disabled={busy || loading}>{busy ? 'Sending…' : 'Send invitation'}</button></>}>
      {loading ? <Spinner /> : (
        <div className="space-y-4">
          <ErrorBanner message={loadError || error} />
          <Field label="Shortlisted freelancer" hint={eligible.length ? undefined : 'Nobody is shortlisted yet. Shortlist freelancers from the planner or the Find Freelancers page.'}>
            <select className="input" value={choice} onChange={(e) => setChoice(e.target.value)} disabled={!!preset}>
              <option value="">Select…</option>
              {eligible.map((s) => <option key={s.id} value={`${s.project_id}:${s.freelancer.id}`}>{s.freelancer.name} — {s.project_title}</option>)}
              {preset && !eligible.some((s) => `${s.project_id}:${s.freelancer.id}` === choice) && <option value={choice}>{preset.label}</option>}
            </select>
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Date and time"><input type="datetime-local" className="input" value={form.scheduled_start} onChange={set('scheduled_start')} /></Field>
            <Field label="Duration"><select className="input" value={form.duration_minutes} onChange={set('duration_minutes')}>{[15, 30, 45, 60, 90].map((m) => <option key={m} value={m}>{m} minutes</option>)}</select></Field>
          </div>
          <Field label="Meeting type"><select className="input" value={form.meeting_type} onChange={set('meeting_type')}>{TYPES.map((t) => <option key={t}>{t}</option>)}</select></Field>
          <Field label="Meeting link (optional)"><input className="input" placeholder="https://meet.example.com/room" value={form.meeting_link} onChange={set('meeting_link')} /></Field>
          <Field label="Notes for the freelancer (optional)"><textarea className="input" rows={3} maxLength={2000} value={form.notes} onChange={set('notes')} /></Field>
        </div>
      )}
    </Modal>
  )
}
