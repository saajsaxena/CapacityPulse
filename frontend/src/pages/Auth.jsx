import { useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { Briefcase, UserRound } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { errorMessage } from '../services/api'
import { ErrorBanner, PulseLogo } from '../components/ui'

const home = (role) => (role === 'manager' ? '/manager' : '/freelancer')

function Shell({ title, subtitle, children }) {
  return (
    <div className="grid min-h-screen lg:grid-cols-[1.05fr_1fr]">
      <div className="relative hidden overflow-hidden bg-brand-900 p-12 text-white lg:flex lg:flex-col lg:justify-between">
        <PulseLogo light />
        <div>
          <h2 className="max-w-md text-4xl font-extrabold leading-tight">Describe the project. Get a costed team.</h2>
          <p className="mt-4 max-w-md text-white/70">Write one sentence about what you need. CapacityPulse finds freelancers with the right skills and availability, then compares team combinations against your budget.</p>
          <svg viewBox="0 0 400 80" className="mt-10 w-full max-w-md" aria-hidden="true"><path className="pulse-line" d="M0 44h110l22-34 36 66 28-54 20 22h184" fill="none" stroke="#E9A23B" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" /></svg>
        </div>
        <p className="text-xs text-white/50">Demo build. Seeded freelancers are fictional.</p>
      </div>
      <div className="flex items-center justify-center p-6 sm:p-12">
        <div className="w-full max-w-md">
          <div className="mb-8 lg:hidden"><PulseLogo /></div>
          <h1 className="text-2xl font-extrabold">{title}</h1>
          <p className="mb-6 mt-1 text-sm text-ink-soft">{subtitle}</p>
          {children}
        </div>
      </div>
    </div>
  )
}

export function Login() {
  const { user, login } = useAuth()
  const navigate = useNavigate()
  const [form, setForm] = useState({ email: '', password: '' })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  if (user) return <Navigate to={home(user.role)} replace />

  const submit = async (e) => {
    e.preventDefault()
    setBusy(true); setError('')
    try { navigate(home((await login(form.email.trim(), form.password)).role)) }
    catch (err) { setError(errorMessage(err, 'Could not sign in.')) }
    finally { setBusy(false) }
  }
  return (
    <Shell title="Welcome back" subtitle="Sign in to your CapacityPulse workspace.">
      <form onSubmit={submit} className="space-y-4">
        <ErrorBanner message={error} />
        <label className="block"><span className="label">Email</span><input className="input" type="email" required autoComplete="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></label>
        <label className="block"><span className="label">Password</span><input className="input" type="password" required autoComplete="current-password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} /></label>
        <button className="btn btn-primary w-full" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
      </form>
      <div className="mt-6 rounded-lg bg-white p-4 text-sm ring-1 ring-slate-200">
        <div className="mb-2 font-bold">Demo accounts (after running the seed script)</div>
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn btn-ghost" onClick={() => setForm({ email: 'manager@example.com', password: 'Demo@12345' })}>Fill manager login</button>
          <button type="button" className="btn btn-ghost" onClick={() => setForm({ email: 'aarav.mehta@example.com', password: 'Demo@12345' })}>Fill freelancer login</button>
        </div>
      </div>
      <p className="mt-6 text-sm text-ink-soft">New here? <Link className="font-bold text-brand-600" to="/register">Create an account</Link></p>
    </Shell>
  )
}

export function Register() {
  const { user, register } = useAuth()
  const navigate = useNavigate()
  const [form, setForm] = useState({ full_name: '', email: '', password: '', role: 'manager', company: '' })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  if (user) return <Navigate to={home(user.role)} replace />
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value })

  const submit = async (e) => {
    e.preventDefault()
    setBusy(true); setError('')
    try {
      const payload = { ...form, email: form.email.trim(), company: form.role === 'manager' ? form.company || null : null }
      navigate(home((await register(payload)).role))
    } catch (err) { setError(errorMessage(err, 'Could not create the account.')) }
    finally { setBusy(false) }
  }
  return (
    <Shell title="Create your account" subtitle="Choose how you will use CapacityPulse.">
      <form onSubmit={submit} className="space-y-4">
        <ErrorBanner message={error} />
        <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Account type">
          {[['manager', 'I’m hiring', Briefcase], ['freelancer', 'I’m a freelancer', UserRound]].map(([value, label, Icon]) => (
            <button type="button" key={value} role="radio" aria-checked={form.role === value} onClick={() => setForm({ ...form, role: value })}
              className={`flex items-center justify-center gap-2 rounded-lg border px-3 py-3 text-sm font-bold ${form.role === value ? 'border-brand-500 bg-brand-50 text-brand-700 ring-2 ring-brand-200' : 'border-slate-300 bg-white'}`}>
              <Icon size={18} /> {label}
            </button>
          ))}
        </div>
        <label className="block"><span className="label">Full name</span><input className="input" required minLength={2} value={form.full_name} onChange={set('full_name')} /></label>
        {form.role === 'manager' && <label className="block"><span className="label">Company (optional)</span><input className="input" value={form.company} onChange={set('company')} /></label>}
        <label className="block"><span className="label">Email</span><input className="input" type="email" required value={form.email} onChange={set('email')} /></label>
        <label className="block"><span className="label">Password</span><input className="input" type="password" required minLength={8} maxLength={72} value={form.password} onChange={set('password')} /><span className="mt-1 block text-xs text-ink-mute">At least 8 characters.</span></label>
        <button className="btn btn-primary w-full" disabled={busy}>{busy ? 'Creating account…' : 'Create account'}</button>
      </form>
      <p className="mt-6 text-sm text-ink-soft">Already registered? <Link className="font-bold text-brand-600" to="/login">Sign in</Link></p>
    </Shell>
  )
}
