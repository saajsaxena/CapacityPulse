import { useState } from 'react'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import { useAsync } from '../hooks/useAsync'
import { api, errorMessage } from '../services/api'
import { ErrorBanner, Field, PageHeader } from '../components/ui'

export default function AccountSettings() {
  const { user, setUser } = useAuth()
  const toast = useToast()
  const health = useAsync(api.health, [])
  const [profile, setProfile] = useState({ full_name: user.full_name, company: user.company || '' })
  const [pw, setPw] = useState({ current_password: '', new_password: '' })
  const [error, setError] = useState('')

  const saveProfile = async (e) => {
    e.preventDefault(); setError('')
    try {
      const body = { full_name: profile.full_name }
      if (user.role === 'manager') body.company = profile.company
      setUser(await api.updateMe(body)); toast.success('Profile saved.')
    } catch (err) { setError(errorMessage(err)) }
  }
  const savePassword = async (e) => {
    e.preventDefault(); setError('')
    try { await api.changePassword(pw); setPw({ current_password: '', new_password: '' }); toast.success('Password changed.') }
    catch (err) { setError(errorMessage(err)) }
  }

  return (
    <div className="max-w-2xl space-y-6">
      <PageHeader title={user.role === 'manager' ? 'Profile & Settings' : 'Profile Settings'} subtitle="Your account details and sign-in security." />
      <ErrorBanner message={error} />
      <form onSubmit={saveProfile} className="card space-y-4 p-5">
        <h2 className="text-lg font-extrabold">Account</h2>
        <Field label="Email"><input className="input bg-slate-50" value={user.email} disabled /></Field>
        <Field label="Full name"><input className="input" required minLength={2} value={profile.full_name} onChange={(e) => setProfile({ ...profile, full_name: e.target.value })} /></Field>
        {user.role === 'manager' && <Field label="Company"><input className="input" value={profile.company} onChange={(e) => setProfile({ ...profile, company: e.target.value })} /></Field>}
        <button className="btn btn-primary">Save changes</button>
      </form>
      <form onSubmit={savePassword} className="card space-y-4 p-5">
        <h2 className="text-lg font-extrabold">Change password</h2>
        <Field label="Current password"><input type="password" className="input" required autoComplete="current-password" value={pw.current_password} onChange={(e) => setPw({ ...pw, current_password: e.target.value })} /></Field>
        <Field label="New password" hint="At least 8 characters"><input type="password" className="input" required minLength={8} maxLength={72} autoComplete="new-password" value={pw.new_password} onChange={(e) => setPw({ ...pw, new_password: e.target.value })} /></Field>
        <button className="btn btn-primary">Update password</button>
      </form>
      {user.role === 'manager' && (
        <section className="card p-5 text-sm">
          <h2 className="mb-1 text-lg font-extrabold">AI service</h2>
          <p className="text-ink-soft">{health.data ? <>Currently using <strong>{health.data.ai_provider}</strong>. Change it with <code>AI_MODE</code> and <code>OPENAI_API_KEY</code> in the backend <code>.env</code> file.</> : health.error || 'Checking…'}</p>
        </section>
      )}
    </div>
  )
}
