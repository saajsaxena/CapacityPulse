import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import { api } from '../services/api'
import { todayISO } from '../utils/format'

const PlannerContext = createContext(null)
export const usePlanner = () => useContext(PlannerContext)

export const EMPTY_REQ = { required_skills: [], team_size: 1, duration_months: 1, hours_per_day: 4, minimum_experience: 0, budget: '', start_date: todayISO(), additional_requirements: [] }
const STORAGE_KEY = 'capacitypulse.planner'

const load = () => {
  try { return JSON.parse(sessionStorage.getItem(STORAGE_KEY)) || {} } catch { return {} }
}

/** Holds the planner session (text, extracted requirements, results, linked project) so it survives page changes. */
export function PlannerProvider({ children }) {
  const saved = load()
  const [text, setText] = useState(saved.text || '')
  const [analysis, setAnalysis] = useState(saved.analysis || null)
  const [req, setReq] = useState(saved.req || EMPTY_REQ)
  const [results, setResults] = useState(saved.results || null)
  const [projectId, setProjectId] = useState(saved.projectId || null)
  const [shortlistedIds, setShortlistedIds] = useState(saved.shortlistedIds || [])

  useEffect(() => {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify({ text, analysis, req, results, projectId, shortlistedIds }))
  }, [text, analysis, req, results, projectId, shortlistedIds])

  const toPayload = useCallback((r = req) => ({
    required_skills: r.required_skills,
    team_size: Number(r.team_size) || 1,
    duration_months: Number(r.duration_months),
    hours_per_day: Number(r.hours_per_day),
    minimum_experience: Number(r.minimum_experience) || 0,
    budget: r.budget === '' || r.budget == null ? null : Number(r.budget),
    start_date: r.start_date || null,
    additional_requirements: r.additional_requirements || [],
    raw_text: text,
  }), [req, text])

  const analyze = async (inputText = text) => {
    const data = await api.analyze(inputText)
    const e = data.requirements
    setAnalysis(data)
    setReq((prev) => ({
      ...prev,
      required_skills: e.required_skills,
      team_size: e.team_size ?? prev.team_size,
      duration_months: e.duration_months ?? prev.duration_months,
      hours_per_day: e.hours_per_day ?? prev.hours_per_day,
      minimum_experience: e.minimum_experience ?? 0,
      budget: e.budget ?? '',
      additional_requirements: e.additional_requirements || [],
      title: e.project_title || prev.title,
    }))
    return data
  }

  const runMatch = async () => {
    const data = await api.match(toPayload())
    setResults(data)
    return data
  }

  /** Makes sure a project exists for the current requirements and returns its id. */
  const ensureProject = async () => {
    const payload = toPayload()
    if (projectId) {
      await api.saveRequirements(projectId, payload)
      return projectId
    }
    const title = (req.title || text.slice(0, 60) || 'Untitled project').trim()
    const project = await api.createProject({ title, description: text, requirements: payload })
    setProjectId(project.id)
    return project.id
  }

  const loadProject = (project) => {
    const r = project.requirements
    setProjectId(project.id)
    setText(r?.raw_text || project.description || '')
    setReq(r ? { ...EMPTY_REQ, ...r, budget: r.budget ?? '', title: project.title, start_date: r.start_date || todayISO() } : { ...EMPTY_REQ, title: project.title })
    setAnalysis(null)
    setResults(null)
    setShortlistedIds([])
  }

  const reset = () => {
    setText(''); setAnalysis(null); setReq({ ...EMPTY_REQ, start_date: todayISO() }); setResults(null); setProjectId(null); setShortlistedIds([])
  }

  return (
    <PlannerContext.Provider value={{ text, setText, analysis, setAnalysis, req, setReq, results, setResults, projectId, setProjectId,
      shortlistedIds, setShortlistedIds, analyze, runMatch, ensureProject, loadProject, reset, toPayload }}>
      {children}
    </PlannerContext.Provider>
  )
}
