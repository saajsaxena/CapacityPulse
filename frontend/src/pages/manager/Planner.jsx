import { useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { AlertCircle, ArrowRight, Info, MessageSquarePlus, RotateCcw, Save, Search, Sparkles } from 'lucide-react'
import { usePlanner } from '../../context/PlannerContext'
import { useToast } from '../../context/ToastContext'
import { useAsync } from '../../hooks/useAsync'
import { api, errorMessage } from '../../services/api'
import { inr } from '../../utils/format'
import { Badge, ErrorBanner, Field, PageHeader, Spinner, TagInput } from '../../components/ui'
import FreelancerCard from '../../components/FreelancerCard'
import FreelancerModal from '../../components/FreelancerModal'
import TeamCard from '../../components/TeamCard'

const EXAMPLES = [
  'I need 3 Python developers for a 2-month project, each working 5 hours per day. They should have at least 2 years of experience, and my total budget is ₹1,50,000.',
  'Looking for 2 React and Node.js engineers for 6 weeks, 4 hours a day, at least 3 years experience, budget 2 lakh.',
  'One UI/UX designer with Figma for 1 month, 4 hours per day, budget ₹40,000.',
]

export default function Planner() {
  const p = usePlanner()
  const toast = useToast()
  const skillsQ = useAsync(api.skills, [])
  const projectsQ = useAsync(api.projects, [])
  const [analyzing, setAnalyzing] = useState(false)
  const [matching, setMatching] = useState(false)
  const [saving, setSaving] = useState(false)
  const [shortlisting, setShortlisting] = useState(null)
  const [error, setError] = useState('')
  const [extra, setExtra] = useState('')
  const [viewId, setViewId] = useState(null)
  const resultsRef = useRef(null)
  const { req, setReq, results } = p

  const setField = (k) => (e) => setReq({ ...req, [k]: e.target.value })

  const analyze = async (text = p.text) => {
    if (text.trim().length < 10) return setError('Describe your project in a sentence or two (at least 10 characters).')
    setAnalyzing(true); setError('')
    try { await p.analyze(text); p.setResults(null) }
    catch (err) { setError(errorMessage(err)) }
    finally { setAnalyzing(false) }
  }

  const addDetail = async () => {
    const text = `${p.text.trim()} ${extra.trim()}`.trim()
    p.setText(text); setExtra('')
    await analyze(text)
  }

  const validate = () => {
    if (!req.required_skills.length) return 'Add at least one required skill.'
    if (!(Number(req.duration_months) > 0)) return 'Duration must be greater than zero.'
    if (!(Number(req.hours_per_day) > 0 && Number(req.hours_per_day) <= 16)) return 'Hours per day must be between 0 and 16.'
    if (!(Number(req.team_size) >= 1)) return 'Team size must be at least 1.'
    return ''
  }

  const search = async () => {
    const problem = validate()
    if (problem) return setError(problem)
    setMatching(true); setError('')
    try {
      await p.runMatch()
      setTimeout(() => resultsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 80)
    } catch (err) { setError(errorMessage(err)) } finally { setMatching(false) }
  }

  const saveToProject = async () => {
    const problem = validate()
    if (problem) return setError(problem)
    setSaving(true); setError('')
    try { await p.ensureProject(); toast.success('Requirements saved to the project.'); projectsQ.reload() }
    catch (err) { setError(errorMessage(err)) } finally { setSaving(false) }
  }

  const shortlist = async (f) => {
    setShortlisting(f.freelancer_id); setError('')
    try {
      const pid = await p.ensureProject()
      await api.addShortlist(pid, f.freelancer_id, f.score)
      p.setShortlistedIds((ids) => [...ids, f.freelancer_id])
      toast.success(`${f.name} shortlisted.`)
      projectsQ.reload()
    } catch (err) {
      if (err?.response?.status === 409) p.setShortlistedIds((ids) => [...new Set([...ids, f.freelancer_id])])
      else setError(errorMessage(err))
    } finally { setShortlisting(null) }
  }

  const pickProject = (value) => {
    if (!value) return p.setProjectId(null)
    const project = projectsQ.data.find((x) => String(x.id) === value)
    if (project) p.loadProject(project)
  }

  const analysis = p.analysis
  const budget = results?.requirements?.budget

  return (
    <div className="space-y-6">
      <PageHeader title=" Project Planner" subtitle="Describe the team you need in plain English. Then our matching engine finds and costs the best teams." />

      <section className="card p-5 sm:p-6">
        <label htmlFor="brief" className="sr-only">Project description</label>
        <textarea id="brief" rows={4} maxLength={4000} value={p.text} onChange={(e) => p.setText(e.target.value)}
          placeholder="Example: I need 3 Python developers for a 2-month project, 5 hours per day, at least 2 years of experience, total budget ₹1,50,000."
          className="w-full resize-y rounded-xl border border-slate-300 bg-white p-4 text-lg leading-relaxed placeholder:text-ink-mute focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-200" />
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <button className="btn btn-pulse px-5 py-2.5 text-base" onClick={() => analyze()} disabled={analyzing}><Sparkles size={18} /> {analyzing ? 'Analyzing…' : 'Analyze requirements'}</button>
          <button className="btn btn-ghost" onClick={() => { p.reset(); setError('') }}><RotateCcw size={16} /> Start over</button>
          <span className="ml-auto text-xs text-ink-mute">{p.text.length}/4000</span>
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          <span className="text-sm text-ink-mute">Try an example:</span>
          {EXAMPLES.map((ex, i) => <button key={i} className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-ink-soft hover:bg-brand-50 hover:text-brand-700" onClick={() => p.setText(ex)}>{ex.slice(0, 38)}…</button>)}
        </div>
      </section>

      <ErrorBanner message={error} />

      {analysis && (
        <section className="card p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-extrabold">Extracted requirements</h2>
            <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-ink-soft">Read by: {analysis.provider}</span>
          </div>
          <p className="mb-4 text-sm text-ink-soft">Check the values below and edit anything that looks wrong before searching.</p>

          {analysis.warnings.map((w) => <p key={w} className="mb-2 flex items-start gap-2 rounded-lg bg-pulse-100 px-3 py-2 text-sm text-pulse-700"><Info size={16} className="mt-0.5 shrink-0" />{w}</p>)}
          {analysis.clarification_questions.length > 0 && (
            <div className="mb-4 rounded-lg border border-pulse-500/40 bg-pulse-100/60 p-4">
              <p className="mb-1 flex items-center gap-2 font-bold text-pulse-700"><AlertCircle size={16} /> A few details are missing</p>
              <ul className="list-disc pl-5 text-sm">{analysis.clarification_questions.map((q) => <li key={q}>{q}</li>)}</ul>
              <div className="mt-3 flex gap-2">
                <input className="input" placeholder="Answer here, e.g. “React and Node.js, 3 months, 4 hours a day”" value={extra} onChange={(e) => setExtra(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && extra.trim() && addDetail()} />
                <button className="btn btn-primary shrink-0" onClick={addDetail} disabled={!extra.trim() || analyzing}><MessageSquarePlus size={16} /> Add details</button>
              </div>
            </div>
          )}

          <div className="grid gap-4 md:grid-cols-6">
            <div className="md:col-span-6"><Field label="Required skills"><TagInput value={req.required_skills} onChange={(v) => setReq({ ...req, required_skills: v })} suggestions={skillsQ.data || []} /></Field></div>
            <div className="md:col-span-2"><Field label="Team size"><input type="number" min="1" max="50" className="input" value={req.team_size} onChange={setField('team_size')} /></Field></div>
            <div className="md:col-span-2"><Field label="Duration (months)" hint="Weeks are converted to months"><input type="number" min="0.1" step="0.1" className="input" value={req.duration_months} onChange={setField('duration_months')} /></Field></div>
            <div className="md:col-span-2"><Field label="Hours per day (each)"><input type="number" min="0.5" max="16" step="0.5" className="input" value={req.hours_per_day} onChange={setField('hours_per_day')} /></Field></div>
            <div className="md:col-span-2"><Field label="Minimum experience (years)"><input type="number" min="0" step="0.5" className="input" value={req.minimum_experience} onChange={setField('minimum_experience')} /></Field></div>
            <div className="md:col-span-2"><Field label="Total budget (₹)" hint="Leave empty for no budget limit"><input type="number" min="0" step="1000" className="input" placeholder="e.g. 150000" value={req.budget} onChange={setField('budget')} /></Field></div>
            <div className="md:col-span-2"><Field label="Project start date"><input type="date" className="input" value={req.start_date || ''} onChange={setField('start_date')} /></Field></div>
          </div>
          {req.additional_requirements?.length > 0 && <p className="mt-3 text-sm text-ink-soft">Also noted: {req.additional_requirements.join(', ')}</p>}

          <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-4">
            <button className="btn btn-primary px-5 py-2.5" onClick={search} disabled={matching}><Search size={18} /> {matching ? 'Searching…' : 'Find freelancers & teams'}</button>
            <button className="btn btn-ghost" onClick={saveToProject} disabled={saving}><Save size={16} /> {saving ? 'Saving…' : p.projectId ? 'Update project' : 'Save as project'}</button>
            <div className="ml-auto flex items-center gap-2 text-sm">
              <label htmlFor="project-pick" className="text-ink-soft">Project:</label>
              <select id="project-pick" className="input !w-auto min-w-[12rem]" value={p.projectId || ''} onChange={(e) => pickProject(e.target.value)} disabled={projectsQ.loading}>
                <option value="">New project (created on save)</option>
                {(projectsQ.data || []).map((x) => <option key={x.id} value={x.id}>{x.title}</option>)}
              </select>
            </div>
          </div>
        </section>
      )}

      {matching && <Spinner label="Matching freelancers and building teams…" />}

      {results && !matching && (
        <div ref={resultsRef} className="space-y-6 scroll-mt-20">
          <section className="card border-l-4 border-l-pulse-500 p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-lg font-extrabold">Summary</h2>
              <span className="text-xs text-ink-mute">Explanation written by: {results.summary_source}</span>
            </div>
            <p className="mt-2 leading-relaxed text-ink-soft">{results.summary}</p>
            <details className="mt-3 text-sm">
              <summary className="cursor-pointer font-semibold text-brand-600">How costs and scores are calculated</summary>
              <ul className="mt-2 list-disc space-y-1 pl-5 text-ink-soft">
                {results.assumptions.map((a) => <li key={a}>{a}</li>)}
                <li>Score weights: {Object.entries(results.weights_used).map(([k, v]) => `${k} ${Math.round(v * 100)}%`).join(', ')}.</li>
              </ul>
            </details>
          </section>

          <section>
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-lg font-extrabold">Recommended teams</h2>
              {results.teams.length > 0 && <Link to="/manager/team-builder" className="btn btn-ghost">Compare in Team Builder <ArrowRight size={16} /></Link>}
            </div>
            {results.teams.length === 0 ? <p className="text-sm text-ink-soft">No team could be formed because no freelancer matched the required skills.</p> : (
              <div className="grid gap-4 lg:grid-cols-3">{results.teams.map((t, i) => <TeamCard key={t.label} team={t} budget={budget} highlight={i === 0} />)}</div>
            )}
          </section>

          <section>
            <h2 className="mb-1 text-lg font-extrabold">Matching freelancers <span className="text-base font-semibold text-ink-mute">({results.total_candidates})</span></h2>
            <p className="mb-3 text-sm text-ink-soft">Ranked by match score. Highlighted skills match your requirements.{budget ? ` Per-person budget share: ${inr(budget / results.requirements.team_size)}.` : ''}</p>
            {results.freelancers.length === 0 ? <p className="rounded-lg bg-white p-6 text-center text-sm text-ink-soft ring-1 ring-slate-200">No freelancers have the requested skills. Try fewer or broader skills.</p> : (
              <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                {results.freelancers.map((f) => (
                  <FreelancerCard key={f.freelancer_id} f={f} onView={setViewId} onShortlist={shortlist} busy={shortlisting === f.freelancer_id} shortlisted={p.shortlistedIds.includes(f.freelancer_id)} />
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {!analysis && !results && (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white/60 p-8 text-center text-sm text-ink-soft">
          Your extracted requirements will appear here. The AI only reads and explains your request. Matching, costs and team selection are calculated by the platform from the freelancer database.
        </div>
      )}

      {viewId && <FreelancerModal id={viewId} onClose={() => setViewId(null)} />}
    </div>
  )
}
