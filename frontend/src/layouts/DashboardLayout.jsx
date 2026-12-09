import { useEffect, useRef, useState } from 'react'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { BadgeCheck, BarChart3, Bell, Bookmark, CalendarClock, CalendarDays, FolderKanban, Inbox, LayoutDashboard, LogOut, Menu, Network, Search, Settings, Sparkles, UserRound, X } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { api } from '../services/api'
import { Avatar, PulseLogo } from '../components/ui'
import { dateTime } from '../utils/format'

const NAV = {
  manager: [
    { to: '/manager', label: 'Overview', icon: LayoutDashboard, end: true },
    { to: '/manager/planner', label: 'Project Planner', icon: Sparkles },
    { to: '/manager/freelancers', label: 'Find Freelancers', icon: Search },
    { to: '/manager/team-builder', label: 'Team Builder', icon: Network },
    { to: '/manager/projects', label: 'Projects', icon: FolderKanban },
    { to: '/manager/shortlist', label: 'Shortlisted', icon: Bookmark },
    { to: '/manager/interviews', label: 'Interviews', icon: CalendarClock },
    { to: '/manager/analytics', label: 'Analytics', icon: BarChart3 },
    { to: '/manager/settings', label: 'Profile & Settings', icon: Settings },
  ],
  freelancer: [
    { to: '/freelancer', label: 'Overview', icon: LayoutDashboard, end: true },
    { to: '/freelancer/profile', label: 'My Profile', icon: UserRound },
    { to: '/freelancer/skills', label: 'Skills & Experience', icon: BadgeCheck },
    { to: '/freelancer/availability', label: 'Availability', icon: CalendarDays },
    { to: '/freelancer/invitations', label: 'Project Invitations', icon: Inbox },
    { to: '/freelancer/schedule', label: 'Interview Schedule', icon: CalendarClock },
    { to: '/freelancer/settings', label: 'Profile Settings', icon: Settings },
  ],
}

function Notifications() {
  const [open, setOpen] = useState(false)
  const [data, setData] = useState({ unread: 0, items: [] })
  const ref = useRef(null)
  const load = () => api.notifications().then(setData).catch(() => {})
  useEffect(() => { load(); const t = setInterval(load, 60000); return () => clearInterval(t) }, [])
  useEffect(() => {
    const close = (e) => ref.current && !ref.current.contains(e.target) && setOpen(false)
    document.addEventListener('mousedown', close)
    return () => document.removeEventListener('mousedown', close)
  }, [])
  const toggle = () => { setOpen((o) => !o); if (!open) load() }
  const markAll = async () => { await api.readAllNotifications(); load() }
  return (
    <div className="relative" ref={ref}>
      <button onClick={toggle} className="relative rounded-lg p-2 text-ink-soft hover:bg-slate-100" aria-label={`Notifications, ${data.unread} unread`}>
        <Bell size={20} />
        {data.unread > 0 && <span className="absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-pulse-500 px-1 text-[10px] font-bold text-ink">{data.unread}</span>}
      </button>
      {open && (
        <div className="absolute right-0 z-40 mt-2 w-80 max-w-[90vw] rounded-xl bg-white shadow-xl ring-1 ring-slate-200">
          <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
            <span className="font-bold">Notifications</span>
            {data.unread > 0 && <button className="text-xs font-semibold text-brand-600" onClick={markAll}>Mark all as read</button>}
          </div>
          <ul className="max-h-80 overflow-y-auto">
            {data.items.length === 0 && <li className="px-4 py-8 text-center text-sm text-ink-mute">You’re all caught up.</li>}
            {data.items.map((n) => (
              <li key={n.id} className={`border-b border-slate-50 px-4 py-3 text-sm ${n.is_read ? '' : 'bg-brand-50/50'}`}>
                <div className="font-semibold">{n.title}</div>
                <div className="text-ink-soft">{n.message}</div>
                <div className="mt-1 text-xs text-ink-mute">{dateTime(n.created_at + 'Z')}</div>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}

export default function DashboardLayout() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [menuOpen, setMenuOpen] = useState(false)
  useEffect(() => setMenuOpen(false), [location.pathname])
  const items = NAV[user.role]

  const sidebar = (
    <div className="flex h-full flex-col bg-brand-900 text-white">
      <div className="px-5 py-5"><PulseLogo light /></div>
      <nav className="flex-1 space-y-0.5 overflow-y-auto px-3" aria-label="Main">
        {items.map(({ to, label, icon: Icon, end }) => (
          <NavLink key={to} to={to} end={end}
            className={({ isActive }) => `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-semibold transition ${isActive ? 'bg-white/12 text-white shadow-[inset_3px_0_0_#E9A23B]' : 'text-white/70 hover:bg-white/8 hover:text-white'}`}>
            <Icon size={18} /> {label}
          </NavLink>
        ))}
      </nav>
      <div className="border-t border-white/10 p-4">
        <div className="mb-3 flex items-center gap-3">
          <Avatar name={user.full_name} size={36} />
          <div className="min-w-0"><div className="truncate text-sm font-bold">{user.full_name}</div><div className="text-xs capitalize text-white/60">{user.role}</div></div>
        </div>
        <button className="btn w-full bg-white/10 text-white hover:bg-white/20" onClick={() => { logout(); navigate('/login') }}><LogOut size={16} /> Sign out</button>
      </div>
    </div>
  )

  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[17rem_1fr]">
      <aside className="sticky top-0 hidden h-screen lg:block">{sidebar}</aside>
      {menuOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-ink/50" onClick={() => setMenuOpen(false)} />
          <div className="absolute inset-y-0 left-0 w-72 shadow-2xl">{sidebar}</div>
        </div>
      )}
      <div className="min-w-0">
        <header className="sticky top-0 z-30 flex items-center justify-between border-b border-slate-200 bg-paper/90 px-4 py-2.5 backdrop-blur sm:px-8">
          <button className="rounded-lg p-2 hover:bg-slate-100 lg:hidden" onClick={() => setMenuOpen((o) => !o)} aria-label="Toggle menu">{menuOpen ? <X size={20} /> : <Menu size={20} />}</button>
          <div className="hidden text-sm text-ink-mute lg:block">{user.company || (user.role === 'manager' ? 'Hiring workspace' : 'Freelancer workspace')}</div>
          <Notifications />
        </header>
        <main className="mx-auto max-w-7xl px-4 py-6 sm:px-8"><Outlet /></main>
      </div>
    </div>
  )
}
