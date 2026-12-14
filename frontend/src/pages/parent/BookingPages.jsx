import { useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { useAction, useQuery } from '../../api/hooks.js'
import { activeStatuses, dateKey, formatDate, formatTime } from '../../data/appointments.js'
import Input from '../../components/Input'
import Button from '../../components/Button'
import StatusBadge from '../../components/StatusBadge'
import AppointmentTable from '../../components/AppointmentTable'
import { ActionLink, Empty, Feedback, PageHeading, QueryState, Select, StatusSelect, TextArea } from '../../components/ui'

const anyDepartment = { value: '', label: 'All departments' }

export function FindTeachers() {
  const [search, setSearch] = useState('')
  const [department, setDepartment] = useState('')
  const teachers = useQuery('teachers')
  return (
    <>
      <PageHeading title="Find Teachers" />
      <QueryState query={teachers}>{(items) => {
        const departments = [...new Set(items.map((teacher) => teacher.department).filter(Boolean))].sort()
        const visible = items.filter((teacher) => (!department || teacher.department === department)
          && teacher.fullName.toLowerCase().includes(search.trim().toLowerCase()))
        return (
          <>
            <div className="panel filters">
              <Input label="Search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Teacher name" />
              <Select label="Department" value={department} onChange={(event) => setDepartment(event.target.value)} options={[anyDepartment, ...departments]} />
            </div>
            {visible.length ? <div className="directory-grid">{visible.map((teacher) => (
              <article className="panel teacher-card" key={teacher.id}>
                <div className="teacher-card-top">
                  <span aria-hidden="true" className="avatar">{teacher.fullName.split(' ').slice(0, 2).map((name) => name[0]).join('')}</span>
                  <div><h2>{teacher.fullName}</h2><p className="muted">{teacher.department} · {teacher.designation}</p></div>
                </div>
                <p className="availability-note">{teacher.nextAvailable
                  ? `Next available: ${formatDate(teacher.nextAvailable.date)}, ${formatTime(teacher.nextAvailable.startTime)}`
                  : 'No upcoming openings listed'}</p>
                <ActionLink variant="secondary" to={`/parent/book?teacher=${encodeURIComponent(teacher.id)}`}>Book Appointment</ActionLink>
              </article>
            ))}</div> : <Empty>No teachers match those filters.</Empty>}
          </>
        )
      }}</QueryState>
    </>
  )
}

export function BookAppointment() {
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const [teacherId, setTeacherId] = useState(params.get('teacher') ?? '')
  const [department, setDepartment] = useState('')
  const [date, setDate] = useState(params.get('date') || dateKey(1))
  const teachers = useQuery('teachers')
  const slots = useQuery(teacherId && date ? 'teacherSlots' : null, teacherId, date)
  const action = useAction()

  function submit(event) {
    event.preventDefault()
    const fields = Object.fromEntries(new FormData(event.currentTarget))
    void action.run(async (send) => {
      try {
        const appointment = await send('bookAppointment', { teacherId, date, startTime: fields.startTime, reason: fields.reason })
        navigate(`/parent/appointments/${appointment.id}`)
      } catch (error) {
        slots.reload()
        throw error
      }
    })
  }

  return (
    <>
      <PageHeading title="Book an Appointment"><ActionLink variant="secondary" to="/parent/teachers">Find Teachers</ActionLink></PageHeading>
      <section className="panel">
        <h2>Appointment details</h2>
        <Feedback error={action.error || slots.error} />
        <QueryState query={teachers}>{(items) => {
          const departments = [...new Set(items.map((teacher) => teacher.department).filter(Boolean))].sort()
          const visible = items.filter((teacher) => !department || teacher.department === department)
          const validTeacher = visible.some((teacher) => String(teacher.id) === teacherId)
          const slotOptions = (slots.data ?? []).map((slot) => ({
            value: slot.startTime, label: `${formatTime(slot.startTime)} – ${formatTime(slot.endTime)}`,
          }))
          const placeholder = slots.loading ? 'Loading available times…' : slotOptions.length ? 'Select a time' : validTeacher ? 'No open times on this date' : 'Choose a teacher first'
          return (
            <form className="stack" onSubmit={submit}>
              <div className="form-grid">
                <Select label="Department" value={department} options={[anyDepartment, ...departments]} onChange={(event) => {
                  setDepartment(event.target.value)
                  setTeacherId('')
                }} />
                <Select label="Teacher" value={validTeacher ? teacherId : ''} onChange={(event) => setTeacherId(event.target.value)}
                  options={[{ value: '', label: 'Select a teacher' }, ...visible.map((teacher) => ({ value: String(teacher.id), label: teacher.fullName }))]} required />
                <Input label="Date" type="date" min={dateKey()} value={date} onChange={(event) => setDate(event.target.value)} required />
                <Select key={`${teacherId}/${date}/${slots.loading}`} label="Available time slot" name="startTime"
                  defaultValue="" options={[{ value: '', label: placeholder }, ...slotOptions]} disabled={!slotOptions.length} required />
              </div>
              <TextArea label="Reason for meeting" name="reason" placeholder="For example, grades or attendance" maxLength={500} required />
              <div className="button-row"><Button type="submit" disabled={action.pending || !validTeacher || !slotOptions.length}>Request Appointment</Button></div>
            </form>
          )
        }}</QueryState>
      </section>
    </>
  )
}

export function MyAppointments() {
  const [status, setStatus] = useState('')
  const [date, setDate] = useState('')
  const query = useQuery('myAppointments', { status, date })
  const action = useAction()

  function cancel(id) {
    if (!window.confirm('Cancel this appointment?')) return
    void action.run(async (send) => {
      await send('updateAppointment', id, 'cancel')
      query.reload()
    })
  }

  return (
    <>
      <PageHeading title="My Appointments"><ActionLink to="/parent/book">Book Appointment</ActionLink></PageHeading>
      <div className="panel filters">
        <StatusSelect value={status} onChange={(event) => setStatus(event.target.value)} />
        <Input label="Date" type="date" value={date} onChange={(event) => setDate(event.target.value)} />
      </div>
      <Feedback error={action.error} />
      <QueryState query={query}>{(items) => <AppointmentTable appointments={[...items].reverse()} actions={(item) => (
        <div className="button-row compact">
          <ActionLink variant="secondary" to={`/parent/appointments/${item.id}`}>View</ActionLink>
          {activeStatuses.includes(item.status) && <Button variant="danger" disabled={action.pending} onClick={() => cancel(item.id)}>Cancel</Button>}
        </div>
      )} />}</QueryState>
    </>
  )
}

export function AppointmentDetails() {
  const { id } = useParams()
  const query = useQuery('getAppointment', id)
  const action = useAction()

  function cancel() {
    if (!window.confirm('Cancel this appointment?')) return
    void action.run(async (send) => {
      await send('updateAppointment', id, 'cancel')
      query.reload()
    })
  }

  return (
    <>
      <PageHeading title="Appointment Details"><ActionLink variant="secondary" to="/parent/appointments">Back to List</ActionLink></PageHeading>
      <Feedback error={action.error} />
      <QueryState query={query}>{(item) => {
        const approved = Boolean(item.approvedAt) || ['Approved', 'Completed'].includes(item.status)
        const progress = [
          { label: 'Requested', reached: true },
          ...(['Rejected', 'Cancelled'].includes(item.status)
            ? [...(approved ? [{ label: 'Approved', reached: true }] : []), { label: item.status, reached: true }]
            : [{ label: 'Approved', reached: approved }, { label: 'Completed', reached: item.status === 'Completed' }]),
        ]
        return (
          <div className="stack">
            <section className="panel">
              <div className="section-heading"><h2>{item.teacherName}</h2><StatusBadge status={item.status} /></div>
              <dl className="details-grid">
                <div><dt>Student</dt><dd>{item.studentName || '—'}</dd></div>
                <div><dt>Date and time</dt><dd>{formatDate(item.date)} · {formatTime(item.startTime)} – {formatTime(item.endTime)}</dd></div>
                <div><dt>Reason</dt><dd>{item.reason}</dd></div>
                <div><dt>Teacher remarks</dt><dd>{item.teacherRemarks || '—'}</dd></div>
              </dl>
            </section>
            <section className="panel"><h2>Status timeline</h2>
              <ol className="timeline">{progress.map((step, index) => (
                <li className={step.reached ? 'reached' : ''} key={step.label}><span aria-hidden="true">{index + 1}</span>{step.label}</li>
              ))}</ol>
            </section>
            {activeStatuses.includes(item.status) && <div><Button variant="danger" disabled={action.pending} onClick={cancel}>Cancel Appointment</Button></div>}
          </div>
        )
      }}</QueryState>
    </>
  )
}
