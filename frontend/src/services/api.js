import axios from 'axios'

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000/api'
export const TOKEN_KEY = 'capacitypulse.token'

const http = axios.create({ baseURL: API_URL, timeout: 45000, paramsSerializer: { indexes: null } })

http.interceptors.request.use((config) => {
  const token = sessionStorage.getItem(TOKEN_KEY)
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

http.interceptors.response.use(
  (res) => res,
  (error) => {
    // An expired or invalid token on a protected call sends the user back to the login page.
    const url = error.config?.url || ''
    if (error.response?.status === 401 && !url.includes('/auth/login') && !url.includes('/auth/register')) {
      window.dispatchEvent(new Event('capacitypulse:unauthorized'))
    }
    return Promise.reject(error)
  },
)

/** Turns any axios error into a short human-readable message. */
export function errorMessage(error, fallback = 'Something went wrong. Please try again.') {
  if (error?.code === 'ECONNABORTED') return 'The server took too long to respond. Please try again.'
  if (error?.response) {
    const detail = error.response.data?.detail
    if (typeof detail === 'string') return detail
    if (Array.isArray(detail)) return detail.map((d) => d.msg).join('; ')
    return `${fallback} (error ${error.response.status})`
  }
  if (error?.request) return `Cannot reach the API at ${API_URL}. Is the backend running?`
  return error?.message || fallback
}

const get = (url, params) => http.get(url, { params }).then((r) => r.data)
const post = (url, body) => http.post(url, body).then((r) => r.data)
const put = (url, body) => http.put(url, body).then((r) => r.data)
const del = (url) => http.delete(url).then((r) => r.data)

export const api = {
  // auth
  register: (b) => post('/auth/register', b),
  login: (b) => post('/auth/login', b),
  me: () => get('/auth/me'),
  updateMe: (b) => put('/auth/me', b),
  changePassword: (b) => put('/auth/me/password', b),
  health: () => get('/health'),
  // freelancer (self)
  myProfile: () => get('/freelancer/me/profile'),
  updateMyProfile: (b) => put('/freelancer/me/profile', b),
  replaceMySkills: (b) => put('/freelancer/me/skills', b),
  addAvailability: (b) => post('/freelancer/me/availability', b),
  deleteAvailability: (id) => del(`/freelancer/me/availability/${id}`),
  myProjects: () => get('/freelancer/me/projects'),
  myOverview: () => get('/freelancer/me/overview'),
  // discovery
  skills: () => get('/skills'),
  searchFreelancers: (p) => get('/freelancers', p),
  freelancer: (id) => get(`/freelancers/${id}`),
  // planner
  analyze: (text) => post('/planner/analyze', { text }),
  match: (requirements) => post('/planner/match', { requirements }),
  // projects
  projects: () => get('/projects'),
  createProject: (b) => post('/projects', b),
  updateProject: (id, b) => put(`/projects/${id}`, b),
  saveRequirements: (id, b) => put(`/projects/${id}/requirements`, b),
  deleteProject: (id) => del(`/projects/${id}`),
  shortlists: () => get('/shortlists'),
  projectShortlist: (id) => get(`/projects/${id}/shortlist`),
  addShortlist: (id, freelancer_id, match_score) => post(`/projects/${id}/shortlist`, { freelancer_id, match_score }),
  removeShortlist: (id, fid) => del(`/projects/${id}/shortlist/${fid}`),
  teams: (id) => get(`/projects/${id}/teams`),
  saveTeam: (id, label, freelancer_ids) => post(`/projects/${id}/teams`, { label, freelancer_ids }),
  approveTeam: (id, teamId) => post(`/projects/${id}/teams/${teamId}/approve`),
  deleteTeam: (id, teamId) => del(`/projects/${id}/teams/${teamId}`),
  // interviews
  interviews: (p) => get('/interviews', p),
  createInterview: (b) => post('/interviews', b),
  respondInterview: (id, action) => post(`/interviews/${id}/respond`, { action }),
  completeInterview: (id) => post(`/interviews/${id}/complete`),
  cancelInterview: (id) => post(`/interviews/${id}/cancel`),
  interviewOutcome: (id, outcome, notes) => post(`/interviews/${id}/outcome`, { outcome, notes }),
  // misc
  notifications: () => get('/notifications'),
  readAllNotifications: () => post('/notifications/read-all'),
  analytics: () => get('/analytics/manager'),
}
