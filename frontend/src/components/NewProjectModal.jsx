import { useState } from 'react'
import { api, errorMessage } from '../services/api'
import { useToast } from '../context/ToastContext'
import { ErrorBanner, Field, Modal } from './ui'

export default function NewProjectModal({ onClose, onCreated }) {
  const toast = useToast()
  const [form, setForm] = useState({ title: '', description: '' })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const submit = async () => {
    if (form.title.trim().length < 2) return setError('Give the project a title (at least 2 characters).')
    setBusy(true); setError('')
    try { const project = await api.createProject({ title: form.title.trim(), description: form.description }); toast.success('Project created.'); onCreated?.(project); onClose() }
    catch (err) { setError(errorMessage(err)) } finally { setBusy(false) }
  }
  return (
    <Modal title="New project" onClose={onClose} footer={<><button className="btn btn-ghost" onClick={onClose}>Cancel</button><button className="btn btn-primary" onClick={submit} disabled={busy}>{busy ? 'Creating…' : 'Create project'}</button></>}>
      <div className="space-y-4">
        <ErrorBanner message={error} />
        <Field label="Project title"><input className="input" autoFocus maxLength={160} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} /></Field>
        <Field label="Description (optional)"><textarea className="input" rows={4} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></Field>
      </div>
    </Modal>
  )
}
