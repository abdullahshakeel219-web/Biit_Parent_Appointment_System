import { Outlet } from 'react-router-dom'
import Sidebar from '../components/Sidebar'
import { useSession } from '../auth/session.js'
import { demoMode } from '../api/client.js'
import './AppLayout.css'

const linksByRole = {
  Parent: [
    ['/parent', 'Dashboard'], ['/parent/teachers', 'Find Teachers'], ['/parent/book', 'Book Appointment'],
    ['/parent/appointments', 'My Appointments'], ['/parent/profile', 'Profile'], ['/parent/notifications', 'Notifications'],
  ],
  Teacher: [
    ['/teacher', 'Dashboard'], ['/teacher/availability', 'Availability'], ['/teacher/requests', 'Requests'],
    ['/teacher/profile', 'Profile'], ['/teacher/notifications', 'Notifications'],
  ],
  Admin: [
    ['/admin', 'Dashboard'], ['/admin/users', 'Users'], ['/admin/teachers', 'Teachers'],
    ['/admin/appointments', 'Appointment Records'], ['/admin/reports', 'Reports'],
  ],
}

export default function AppLayout() {
  const { user, logout } = useSession()
  const links = linksByRole[user.role].map(([to, label], index) => ({ to, label, end: index === 0 }))
  return (
    <div className="app-layout">
      <Sidebar links={links} role={user.role} name={user.fullName} onLogout={logout} />
      <main className="app-content">
        <div className="portal-top"><span>BIIT Parent Appointment System</span>{demoMode && <span className="demo-label">Demo mode</span>}</div>
        <Outlet />
      </main>
    </div>
  )
}
