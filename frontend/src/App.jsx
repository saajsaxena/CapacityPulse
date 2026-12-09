import { Navigate, Route, Routes } from 'react-router-dom'
import { useAuth } from './context/AuthContext'
import DashboardLayout from './layouts/DashboardLayout'
import { Login, Register } from './pages/Auth'
import { Spinner } from './components/ui'
import ManagerOverview from './pages/manager/Overview'
import Planner from './pages/manager/Planner'
import FindFreelancers from './pages/manager/FindFreelancers'
import TeamBuilder from './pages/manager/TeamBuilder'
import Projects from './pages/manager/Projects'
import Shortlisted from './pages/manager/Shortlisted'
import Interviews from './pages/manager/Interviews'
import Analytics from './pages/manager/Analytics'
import AccountSettings from './pages/AccountSettings'
import FreelancerOverview from './pages/freelancer/Overview'
import MyProfile from './pages/freelancer/MyProfile'
import SkillsExperience from './pages/freelancer/SkillsExperience'
import AvailabilityPage from './pages/freelancer/Availability'
import Invitations from './pages/freelancer/Invitations'
import Schedule from './pages/freelancer/Schedule'

/** Only lets users with the right role into a section; everyone else is redirected. */
function RoleGate({ role }) {
  const { user, booting } = useAuth()
  if (booting) return <Spinner label="Restoring your session…" />
  if (!user) return <Navigate to="/login" replace />
  if (user.role !== role) return <Navigate to={user.role === 'manager' ? '/manager' : '/freelancer'} replace />
  return <DashboardLayout />
}

function Landing() {
  const { user, booting } = useAuth()
  if (booting) return <Spinner />
  if (!user) return <Navigate to="/login" replace />
  return <Navigate to={user.role === 'manager' ? '/manager' : '/freelancer'} replace />
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Landing />} />
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />

      <Route path="/manager" element={<RoleGate role="manager" />}>
        <Route index element={<ManagerOverview />} />
        <Route path="planner" element={<Planner />} />
        <Route path="freelancers" element={<FindFreelancers />} />
        <Route path="team-builder" element={<TeamBuilder />} />
        <Route path="projects" element={<Projects />} />
        <Route path="shortlist" element={<Shortlisted />} />
        <Route path="interviews" element={<Interviews />} />
        <Route path="analytics" element={<Analytics />} />
        <Route path="settings" element={<AccountSettings />} />
      </Route>

      <Route path="/freelancer" element={<RoleGate role="freelancer" />}>
        <Route index element={<FreelancerOverview />} />
        <Route path="profile" element={<MyProfile />} />
        <Route path="skills" element={<SkillsExperience />} />
        <Route path="availability" element={<AvailabilityPage />} />
        <Route path="invitations" element={<Invitations />} />
        <Route path="schedule" element={<Schedule />} />
        <Route path="settings" element={<AccountSettings />} />
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
