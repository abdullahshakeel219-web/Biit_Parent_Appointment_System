import { Navigate, Outlet, Route, Routes } from 'react-router-dom'
import SessionProvider from './auth/SessionProvider'
import { useSession } from './auth/session.js'
import AppLayout from './layouts/AppLayout'
import { LoginPage, RegistrationPage } from './pages/auth/AuthPages'
import ParentDashboard from './pages/parent/ParentDashboard'
import { BookAppointment, FindTeachers, MyAppointments, AppointmentDetails } from './pages/parent/BookingPages'
import { NotificationsPage, ProfilePage } from './pages/AccountPages'
import { AvailabilityPage, RequestsPage, TeacherDashboard } from './pages/teacher/TeacherPages'
import { AdminDashboard, TeachersPage, UserFormPage, UsersPage, RecordsPage, ReportsPage } from './pages/admin/AdminPages'
import { ActionLink, PageHeading } from './components/ui'

function Home() {
  const { user } = useSession()
  return <Navigate to={user ? `/${user.role.toLowerCase()}` : '/login'} replace />
}

function RequireRole({ role }) {
  const { user } = useSession()
  if (!user) return <Navigate to="/login" replace />
  return user.role === role ? <Outlet /> : <Navigate to="/" replace />
}

function MissingPage() {
  return <main className="standalone"><PageHeading title="Page not found" /><ActionLink to="/">Go to dashboard</ActionLink></main>
}

export default function App() {
  return (
    <SessionProvider>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegistrationPage />} />
        <Route element={<RequireRole role="Parent" />}>
          <Route path="/parent" element={<AppLayout />}>
            <Route index element={<ParentDashboard />} />
            <Route path="profile" element={<ProfilePage />} />
            <Route path="teachers" element={<FindTeachers />} />
            <Route path="book" element={<BookAppointment />} />
            <Route path="appointments" element={<MyAppointments />} />
            <Route path="appointments/:id" element={<AppointmentDetails />} />
            <Route path="notifications" element={<NotificationsPage />} />
          </Route>
        </Route>
        <Route element={<RequireRole role="Teacher" />}>
          <Route path="/teacher" element={<AppLayout />}>
            <Route index element={<TeacherDashboard />} />
            <Route path="profile" element={<ProfilePage />} />
            <Route path="availability" element={<AvailabilityPage />} />
            <Route path="requests" element={<RequestsPage />} />
            <Route path="notifications" element={<NotificationsPage />} />
          </Route>
        </Route>
        <Route element={<RequireRole role="Admin" />}>
          <Route path="/admin" element={<AppLayout />}>
            <Route index element={<AdminDashboard />} />
            <Route path="users" element={<UsersPage />} />
            <Route path="users/new" element={<UserFormPage />} />
            <Route path="users/:id" element={<UserFormPage />} />
            <Route path="teachers" element={<TeachersPage />} />
            <Route path="appointments" element={<RecordsPage />} />
            <Route path="reports" element={<ReportsPage />} />
          </Route>
        </Route>
        <Route path="*" element={<MissingPage />} />
      </Routes>
    </SessionProvider>
  )
}
