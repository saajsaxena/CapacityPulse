import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Plus, Search, Users } from 'lucide-react'
import { useAsync } from '../../hooks/useAsync'
import { useToast } from '../../context/ToastContext'
import { api, errorMessage } from '../../services/api'
import { EmptyState, ErrorBanner, Field, PageHeader, Spinner, TagInput } from '../../components/ui'
import FreelancerCard from '../../components/FreelancerCard'
import FreelancerModal from '../../components/FreelancerModal'
import NewProjectModal from '../../components/NewProjectModal'

const BLANK = { q: '', skills: [], min_experience: '', max_rate: '', min_daily_hours: '', available_from: '', available_to: '', sort: 'experience' }

export default function FindFreelancers() {
  const toast = useToast()
  const skillsQ = useAsync(api.skills, [])
  const projectsQ = useAsync(api.projects, [])
  const [filters, setFilters] = useState(BLANK)
  const [list, setList] = useState({ items: [], loading: true, error: '' })
  const [projectId, setProjectId] = useState('')
  const [shortlistedKeys, setShortlistedKeys] = useState(new Set())
  const [viewId, setViewId] = useState(null)
  const [newProject, setNewProject] = useState(false)

  const search = async (f = filters) => {
    setList((l) => ({ ...l, loading: true, error: '' }))
    const params = { sort: f.sort, skills: f.skills }
    ;['q', 'min_experience', 'max_rate', 'min_daily_hours', 'available_from', 'available_to'].forEach((k) => { if (f[k] !== '') params[k] = f[k] })
    try { setList({ items: await api.searchFreelancers(params), loading: false, error: '' }) }
    catch (err) { setList({ items: [], loading: false, error: errorMessage(err) }) }
  }
  useEffect(() => { search() }, []) // eslint-disable-line

  useEffect(() => {
    if (!projectId) return setShortlistedKeys(new Set())
    api.projectShortlist(projectId).then((rows) => setShortlistedKeys(new Set(rows.map((r) => r.freelancer.id)))).catch(() => {})
  }, [projectId])

  const shortlist = async (f) => {
    if (!projectId) return toast.error('Choose a project first, then shortlist.')
    try { await api.addShortlist(projectId, f.id); setShortlistedKeys((s) => new Set(s).add(f.id)); toast.success(`${f.name} shortlisted.`) }
    catch (err) { if (err?.response?.status === 409) setShortlistedKeys((s) => new Set(s).add(f.id)); else toast.error(errorMessage(err)) }
  }
  const set = (k) => (e) => setFilters({ ...filters, [k]: e.target.value })

  return (
    <div className="space-y-6">
      <PageHeader title="Find Freelancers" subtitle="Browse the whole pool with filters. For a full team, use the AI Project Planner."
        actions={<Link to="/manager/planner" className="btn btn-ghost">Open planner</Link>} />

      <form className="card grid gap-4 p-5 md:grid-cols-4" onSubmit={(e) => { e.preventDefault(); search() }}>
        <div className="md:col-span-2"><Field label="Search name or headline"><input className="input" value={filters.q} onChange={set('q')} placeholder="e.g. designer" /></Field></div>
        <div className="md:col-span-2"><Field label="Must have skills"><TagInput value={filters.skills} onChange={(v) => setFilters({ ...filters, skills: v })} suggestions={skillsQ.data || []} placeholder="Add a skill" /></Field></div>
        <Field label="Min. experience (years)"><input type="number" min="0" step="0.5" className="input" value={filters.min_experience} onChange={set('min_experience')} /></Field>
        <Field label="Max hourly rate (₹)"><input type="number" min="0" className="input" value={filters.max_rate} onChange={set('max_rate')} /></Field>
        <Field label="Min. hours per day"><input type="number" min="0" step="0.5" className="input" value={filters.min_daily_hours} onChange={set('min_daily_hours')} /></Field>
        <Field label="Sort by"><select className="input" value={filters.sort} onChange={set('sort')}><option value="experience">Most experienced</option><option value="rate_asc">Lowest rate</option><option value="rate_desc">Highest rate</option><option value="name">Name</option></select></Field>
        <Field label="Available from"><input type="date" className="input" value={filters.available_from} onChange={set('available_from')} /></Field>
        <Field label="Available until"><input type="date" className="input" value={filters.available_to} onChange={set('available_to')} /></Field>
        <div className="flex items-end gap-2 md:col-span-2">
          <button className="btn btn-primary"><Search size={16} /> Search</button>
          <button type="button" className="btn btn-ghost" onClick={() => { setFilters(BLANK); search(BLANK) }}>Clear filters</button>
        </div>
      </form>

      <div className="flex flex-wrap items-center gap-2 rounded-lg bg-white p-3 text-sm ring-1 ring-slate-200">
        <span className="font-semibold">Shortlist into:</span>
        <select className="input !w-auto min-w-[14rem]" value={projectId} onChange={(e) => setProjectId(e.target.value)}>
          <option value="">Select a project…</option>
          {(projectsQ.data || []).map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}
        </select>
        <button className="btn btn-ghost" onClick={() => setNewProject(true)}><Plus size={16} /> New project</button>
      </div>

      <ErrorBanner message={list.error} onRetry={() => search()} />
      {list.loading ? <Spinner label="Searching…" /> : list.items.length === 0 && !list.error ? (
        <EmptyState icon={Users} title="No freelancers match these filters">Try removing a filter or lowering the minimum experience.</EmptyState>
      ) : (
        <>
          <p className="text-sm text-ink-soft">{list.items.length} freelancer{list.items.length === 1 ? '' : 's'} found</p>
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {list.items.map((f) => <FreelancerCard key={f.id} f={f} onView={setViewId} onShortlist={shortlist} shortlisted={shortlistedKeys.has(f.id)} />)}
          </div>
        </>
      )}
      {viewId && <FreelancerModal id={viewId} onClose={() => setViewId(null)} />}
      {newProject && <NewProjectModal onClose={() => setNewProject(false)} onCreated={(p) => { projectsQ.reload(); setProjectId(String(p.id)) }} />}
    </div>
  )
}
