import { useQuery } from '../../api/hooks.js'
import { useSession } from '../../auth/session.js'
import AppointmentTable from '../../components/AppointmentTable'
import StatCard from '../../components/StatCard'
import { ActionLink, PageHeading, QueryState } from '../../components/ui'
import { activeStatuses, isUpcoming, sortAppointments } from '../../data/appointments.js'

export default function ParentDashboard() {
  const { user } = useSession()
  const profile = useQuery('parentProfile')
  const appointments = useQuery('myAppointments')

  return (
    <>
      <PageHeading title={`Welcome, ${user.fullName}`}><ActionLink to="/parent/book">Book New Appointment</ActionLink></PageHeading>
      <QueryState query={appointments}>{(items) => {
        const next = sortAppointments(items).filter((item) => isUpcoming(item) && activeStatuses.includes(item.status))
        return (
          <>
            <div className="stats-grid">
              <StatCard label="Upcoming" value={next.filter((item) => item.status === 'Approved').length} />
              <StatCard label="Pending approval" value={items.filter((item) => item.status === 'Pending').length} />
              <StatCard label="Completed" value={items.filter((item) => item.status === 'Completed').length} />
            </div>
            <div className="student-card">
              <QueryState query={profile}>{({ student }) => student
                ? <><strong>Student:</strong> {[student.name, student.rollNo, student.program].filter(Boolean).join(' · ')}</>
                : <ActionLink variant="secondary" to="/parent/profile">Complete student profile</ActionLink>}
              </QueryState>
            </div>
            <section className="panel"><h2>Next appointments</h2>
              <AppointmentTable appointments={next.slice(0, 5)} empty="No upcoming appointments." />
            </section>
          </>
        )
      }}</QueryState>
    </>
  )
}
