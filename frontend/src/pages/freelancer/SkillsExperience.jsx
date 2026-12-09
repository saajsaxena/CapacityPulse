import { useEffect, useState } from 'react'
import { Plus, X } from 'lucide-react'
import { useToast } from '../../context/ToastContext'
import { useAsync } from '../../hooks/useAsync'
import { api, errorMessage } from '../../services/api'
import { ErrorBanner, Field, PageHeader, Spinner } from '../../components/ui'

const LEVELS = ['Basic', 'Working', 'Proficient', 'Advanced', 'Expert']

export default function SkillsExperience() {
  const toast = useToast()
  const { data, loading, error, reload } = useAsync(api.myProfile, [])
  const catalogue = useAsync(api.skills, [])
  const [terms, setTerms] = useState({ years_experience: '', hourly_rate: '', daily_hours: '' })
  const [skills, setSkills] = useState([])
  const [draft, setDraft] = useState('')
  const [saveError, setSaveError] = useState('')
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    if (!data) return
    setTerms({ years_experience: data.years_experience, hourly_rate: data.hourly_rate, daily_hours: data.daily_hours })
    setSkills(data.skills)
  }, [data])

  const addSkill = () => {
    const name = draft.trim()
    if (name && !skills.some((s) => s.name.toLowerCase() === name.toLowerCase())) setSkills([...skills, { name, proficiency: 3 }])
    setDraft('')
  }
  const save = async () => {
    setBusy(true); setSaveError('')
    try {
      await api.updateMyProfile({ years_experience: Number(terms.years_experience), hourly_rate: Number(terms.hourly_rate), daily_hours: Number(terms.daily_hours) })
      await api.replaceMySkills(skills)
      toast.success('Skills and experience saved.'); reload()
    } catch (err) { setSaveError(errorMessage(err)) } finally { setBusy(false) }
  }
  const set = (k) => (e) => setTerms({ ...terms, [k]: e.target.value })

  return (
    <div className="max-w-3xl space-y-6">
      <PageHeader title="Skills & Experience" subtitle="Managers match you on these numbers, so keep them honest and current." />
      {loading && <Spinner />}
      <ErrorBanner message={error} onRetry={reload} />
      {data && (
        <>
          <ErrorBanner message={saveError} />
          <section className="card grid gap-4 p-5 sm:grid-cols-3">
            <Field label="Years of experience"><input type="number" min="0" max="60" step="0.5" className="input" value={terms.years_experience} onChange={set('years_experience')} /></Field>
            <Field label="Hourly rate (₹)"><input type="number" min="0" step="10" className="input" value={terms.hourly_rate} onChange={set('hourly_rate')} /></Field>
            <Field label="Working hours per day" hint="The most you can give a project"><input type="number" min="0.5" max="16" step="0.5" className="input" value={terms.daily_hours} onChange={set('daily_hours')} /></Field>
          </section>
          <section className="card p-5">
            <h2 className="mb-3 text-lg font-extrabold">Technical skills</h2>
            <div className="mb-4 flex gap-2">
              <input list="skill-options" className="input" placeholder="Add a skill, e.g. Python" value={draft} onChange={(e) => setDraft(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), addSkill())} />
              <datalist id="skill-options">{(catalogue.data || []).map((s) => <option key={s} value={s} />)}</datalist>
              <button className="btn btn-primary shrink-0" onClick={addSkill}><Plus size={16} /> Add</button>
            </div>
            {skills.length === 0 ? <p className="text-sm text-ink-mute">No skills yet. Add at least one to appear in matches.</p> : (
              <ul className="space-y-2">
                {skills.map((s) => (
                  <li key={s.name} className="flex items-center gap-3 rounded-lg bg-slate-50 px-3 py-2">
                    <span className="flex-1 font-semibold">{s.name}</span>
                    <select aria-label={`Level for ${s.name}`} className="input !w-auto !py-1" value={s.proficiency} onChange={(e) => setSkills(skills.map((x) => (x.name === s.name ? { ...x, proficiency: Number(e.target.value) } : x)))}>{LEVELS.map((l, i) => <option key={l} value={i + 1}>{l}</option>)}</select>
                    <button aria-label={`Remove ${s.name}`} className="rounded p-1 text-ink-mute hover:bg-slate-200" onClick={() => setSkills(skills.filter((x) => x.name !== s.name))}><X size={16} /></button>
                  </li>
                ))}
              </ul>
            )}
          </section>
          <button className="btn btn-primary" onClick={save} disabled={busy}>{busy ? 'Saving…' : 'Save skills and experience'}</button>
        </>
      )}
    </div>
  )
}
