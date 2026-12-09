import { useState } from 'react'
import { CalendarClock, CalendarPlus, Check, ExternalLink, X } from 'lucide-react'
import { useToast } from '../../context/ToastContext'
import { useAsync } from '../../hooks/useAsync'
import { api, errorMessage } from '../../services/api'
import { dateTime } from '../../utils/format'
import { Badge, ConfirmButton, EmptyState, ErrorBanner, Field, Modal, PageHeader, Spinner } from '../../components/ui'
import ScheduleInterviewModal from '../../components/ScheduleInterviewModal'

const TABS = [['pending', 'Pending'], ['accepted', 'Accepted'], ['declined', 'Declined'], ['completed', 'Completed'], ['cancelled', 'Cancelled']]

export default function Interviews() {
  const toast = useToast()
  const { data, loading, error, reload } = useAsync(api.interviews, [])
  const [tab, setTab] = useState('pending')
  const [scheduling, setScheduling] = useState(false)
  const [outcomeFor, setOutcomeFor] = useState(null)
  const [outcome, setOutcome] = useState({ outcome: 'approved', notes: '' })

  const act = async (fn, message) => {
    try { await fn(); toast.success(message); reload() } catch (err) { toast.error(errorMessage(err)) }
  }
  const counts = Object.fromEntries(TABS.map(([k]) => [k, (data || []).filter((i) => i.status === k).length]))
  const rows = (data || []).filter((i) => i.status === tab)

  return (
    <div className="space-y-6">
      <PageHeader title="Interviews" subtitle="Track invitations, record what happened, and approve or reject each freelancer."
        actions={<button className="btn btn-primary" onClick={() => setScheduling(true)}><CalendarPlus size={16} /> Schedule interview</button>} />
      <div className="flex flex-wrap gap-2" role="tablist">
        {TABS.map(([key, label]) => (
          <button key={key} role="tab" aria-selected={tab === key} onClick={() => setTab(key)} className={`rounded-full px-4 py-1.5 text-sm font-semibold ${tab === key ? 'bg-brand-900 text-white' : 'bg-white text-ink-soft ring-1 ring-slate-200 hover:bg-slate-50'}`}>{label} <span className="opacity-70">{counts[key]}</span></button>
        ))}
      </div>
      {loading && <Spinner />}
      <ErrorBanner message={error} onRetry={reload} />
      {data && rows.length === 0 && <EmptyState icon={CalendarClock} title={`No ${tab} interviews`}>{tab === 'pending' ? 'Invitations you send show up here until the freelancer responds.' : 'Nothing here yet.'}</EmptyState>}
      <div className="grid gap-4 lg:grid-cols-2">
        {rows.map((i) => (
          <article key={i.id} className="card p-5">
            <div className="flex items-start justify-between gap-2">
              <div><h3 className="font-bold">{i.freelancer_name}</h3><p className="text-sm text-ink-soft">{i.project_title}</p></div>
              <div className="flex gap-1.5">{i.outcome && <Badge status={i.outcome} />}<Badge status={i.status} /></div>
            </div>
            <p className="mt-3 text-sm"><strong>{dateTime(i.scheduled_start)}</strong> · {i.duration_minutes} min · {i.meeting_type}</p>
            {i.meeting_link && <a className="mt-1 inline-flex items-center gap-1 text-sm font-semibold text-brand-600" href={i.meeting_link} target="_blank" rel="noreferrer noopener"><ExternalLink size={14} /> Meeting link</a>}
            {i.notes && <p className="mt-2 text-sm text-ink-soft">Notes: {i.notes}</p>}
            {i.outcome_notes && <p className="mt-2 rounded bg-slate-50 p-2 text-sm text-ink-soft">Outcome notes: {i.outcome_notes}</p>}
            <div className="mt-4 flex flex-wrap gap-2">
              {i.status === 'accepted' && <button className="btn btn-primary" onClick={() => act(() => api.completeInterview(i.id), 'Marked as completed.')}><Check size={16} /> Mark completed</button>}
              {i.status === 'completed' && !i.outcome && <button className="btn btn-primary" onClick={() => { setOutcomeFor(i); setOutcome({ outcome: 'approved', notes: '' }) }}>Record outcome</button>}
              {['pending', 'accepted'].includes(i.status) && <ConfirmButton message="Cancel this interview? The freelancer will be notified." onConfirm={() => act(() => api.cancelInterview(i.id), 'Interview cancelled.')}><X size={16} /> Cancel</ConfirmButton>}
            </div>
          </article>
        ))}
      </div>
      {scheduling && <ScheduleInterviewModal onClose={() => setScheduling(false)} onCreated={reload} />}
      {outcomeFor && (
        <Modal title={`Outcome for ${outcomeFor.freelancer_name}`} onClose={() => setOutcomeFor(null)}
          footer={<><button className="btn btn-ghost" onClick={() => setOutcomeFor(null)}>Cancel</button><button className="btn btn-primary" onClick={() => act(() => api.interviewOutcome(outcomeFor.id, outcome.outcome, outcome.notes || null), `Freelancer ${outcome.outcome}.`).then(() => setOutcomeFor(null))}>Save outcome</button></>}>
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-2">{['approved', 'rejected'].map((o) => <button key={o} onClick={() => setOutcome({ ...outcome, outcome: o })} className={`rounded-lg border px-3 py-3 text-sm font-bold capitalize ${outcome.outcome === o ? (o === 'approved' ? 'border-ok-600 bg-ok-100 text-ok-600' : 'border-danger-600 bg-danger-100 text-danger-600') : 'border-slate-300'}`}>{o === 'approved' ? 'Approve freelancer' : 'Reject freelancer'}</button>)}</div>
            <Field label="Notes (optional)"><textarea className="input" rows={4} value={outcome.notes} onChange={(e) => setOutcome({ ...outcome, notes: e.target.value })} /></Field>
          </div>
        </Modal>
      )}
    </div>
  )
}
