import { useState } from 'react'
import { useAction, useQuery } from '../../api/hooks.js'
import { useSession } from '../../auth/session.js'
import { formatTime, weekdays } from '../../data/appointments.js'
import AppointmentTable from '../../components/AppointmentTable'
import StatCard from '../../components/StatCard'
import Input from '../../components/Input'
import Button from '../../components/Button'
import StatusBadge from '../../components/StatusBadge'
import { ActionLink, DataTable, DateAndTime, Feedback, PageHeading, QueryState, Select, StatusSelect, TextArea } from '../../components/ui'

export function TeacherDashboard() {
  const { user } = useSession()
  const dashboard = useQuery('teacherDashboard')
  return (
    <>
      <PageHeading title={`Welcome, ${user.fullName}`}>
        <ActionLink variant="secondary" to="/teacher/availability">Set Availability</ActionLink>
        <ActionLink to="/teacher/requests">View Requests</ActionLink>
      </PageHeading>
      <QueryState query={dashboard}>{(data) => (
        <>
          <div className="stats-grid">
            <StatCard label="Today" value={data.today} />
            <StatCard label="Pending requests" value={data.pending} />
            <StatCard label="This week" value={data.thisWeek} />
          </div>
          <section className="panel">
            <h2>Today’s appointments</h2>
            <AppointmentTable appointments={data.appointments} showParent showStudent empty="No approved appointments today." />
          </section>
        </>
      )}</QueryState>
    </>
  )
}

export function AvailabilityPage() {
  const query = useQuery('slots')
  const action = useAction()

  function add(event) {
    event.preventDefault()
    const form = event.currentTarget
    const values = Object.fromEntries(new FormData(form))
    void action.run(async (send) => {
      if (values.startTime >= values.endTime) throw new Error('The end time must be after the start time.')
      await send('addSlot', { ...values, dayOfWeek: Number(values.dayOfWeek) })
      form.reset()
      query.reload()
    })
  }

  function update(id, operation) {
    if (operation === 'deleteSlot' && !window.confirm('Delete this availability window?')) return
    void action.run(async (send) => {
      await send(operation, id)
      query.reload()
    })
  }

  return (
    <>
      <PageHeading title="My Availability" />
      <Feedback error={action.error} />
      <section className="panel">
        <h2>Add weekly availability</h2>
        <form className="filters" onSubmit={add}>
          <Select label="Day" name="dayOfWeek" defaultValue="1" options={weekdays.map((day, index) => ({ label: day, value: index }))} />
          <Input label="From" name="startTime" type="time" required />
          <Input label="To" name="endTime" type="time" required />
          <Button type="submit" disabled={action.pending}>Add Slot</Button>
        </form>
      </section>
      <QueryState query={query}>{(items) => <DataTable
        columns={['Day', 'From', 'To', 'Status', 'Actions']} empty="No availability windows yet."
        rows={items.map((item) => ({
          key: item.id,
          cells: [weekdays[item.dayOfWeek], formatTime(item.startTime), formatTime(item.endTime),
            <StatusBadge status={item.isActive ? 'Active' : 'Disabled'} />,
            <div className="button-row compact">
              <Button variant="secondary" disabled={action.pending} onClick={() => update(item.id, 'toggleSlot')}>{item.isActive ? 'Disable' : 'Enable'}</Button>
              <Button variant="danger" disabled={action.pending} onClick={() => update(item.id, 'deleteSlot')}>Delete</Button>
            </div>,
          ],
        }))} />}</QueryState>
    </>
  )
}

const actionsByStatus = {
  Pending: [{ name: 'Approve', variant: 'primary' }, { name: 'Reject', variant: 'danger' }],
  Approved: [{ name: 'Complete', variant: 'primary' }, { name: 'Cancel', variant: 'danger' }],
}

export function RequestsPage() {
  const [status, setStatus] = useState('')
  const [remarks, setRemarks] = useState('')
  const query = useQuery('teacherAppointments', { status })
  const action = useAction()

  function changeStatus(id, name) {
    if (name === 'Cancel' && !window.confirm('Cancel this appointment?')) return
    void action.run(async (send) => {
      await send('updateAppointment', id, name.toLowerCase(), { remarks })
      setRemarks('')
      query.reload()
    })
  }

  return (
    <>
      <PageHeading title="Appointment Requests" />
      <div className="panel filters request-filters">
        <StatusSelect value={status} onChange={(event) => setStatus(event.target.value)} />
        <TextArea label="Remarks for the next action (optional)" value={remarks} onChange={(event) => setRemarks(event.target.value)} maxLength={500} rows={1} />
      </div>
      <Feedback error={action.error} />
      <QueryState query={query}>{(items) => <DataTable
        columns={['Parent', 'Student', 'Date and time', 'Reason', 'Status', 'Actions']} empty="No requests match this status."
        rows={items.map((item) => ({
          key: item.id,
          cells: [item.parentName, item.studentName, <DateAndTime appointment={item} />, item.reason, <StatusBadge status={item.status} />,
            <div className="button-row compact">
              {(actionsByStatus[item.status] ?? []).map(({ name, variant }) =>
                <Button key={name} variant={variant} disabled={action.pending} onClick={() => changeStatus(item.id, name)}>{name}</Button>)}
            </div>,
          ],
        }))} />}</QueryState>
    </>
  )
}
