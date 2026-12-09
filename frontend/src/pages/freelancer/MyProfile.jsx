import { useEffect, useState } from 'react'
import { useToast } from '../../context/ToastContext'
import { useAsync } from '../../hooks/useAsync'
import { api, errorMessage } from '../../services/api'
import { ErrorBanner, Field, PageHeader, Spinner } from '../../components/ui'

export default function MyProfile() {
  const toast = useToast()
  const { data, loading, error, reload } = useAsync(api.myProfile, [])
  const [form, setForm] = useState({ headline: '', bio: '', github_url: '', portfolio_url: '' })
  const [saveError, setSaveError] = useState('')
  const [busy, setBusy] = useState(false)
  useEffect(() => { if (data) setForm({ headline: data.headline, bio: data.bio, github_url: data.github_url || '', portfolio_url: data.portfolio_url || '' }) }, [data])
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value })

  const save = async (e) => {
    e.preventDefault(); setBusy(true); setSaveError('')
    try { await api.updateMyProfile(form); toast.success('Profile saved.'); reload() } catch (err) { setSaveError(errorMessage(err)) } finally { setBusy(false) }
  }
  return (
    <div className="max-w-2xl space-y-6">
      <PageHeader title="My Profile" subtitle="This is what managers read before they shortlist you." />
      {loading && <Spinner />}
      <ErrorBanner message={error} onRetry={reload} />
      {data && (
        <form onSubmit={save} className="card space-y-4 p-5">
          <ErrorBanner message={saveError} />
          <Field label="Professional headline" hint="One line, e.g. “Python / FastAPI developer”"><input className="input" maxLength={160} value={form.headline} onChange={set('headline')} /></Field>
          <Field label="About you" hint={`${form.bio.length}/3000`}><textarea className="input" rows={6} maxLength={3000} value={form.bio} onChange={set('bio')} /></Field>
          <Field label="GitHub link"><input className="input" placeholder="https://github.com/your-name" value={form.github_url} onChange={set('github_url')} /></Field>
          <Field label="Portfolio link"><input className="input" placeholder="https://your-site.com" value={form.portfolio_url} onChange={set('portfolio_url')} /></Field>
          <button className="btn btn-primary" disabled={busy}>{busy ? 'Saving…' : 'Save profile'}</button>
        </form>
      )}
    </div>
  )
}
