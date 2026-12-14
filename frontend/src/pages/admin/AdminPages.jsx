import { useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { useSession } from '../../auth/session.js'
import { useAction, useQuery } from '../../api/hooks.js'
import { formatDate, formatTime, roles } from '../../data/appointments.js'
import AppointmentTable from '../../components/AppointmentTable'
import Input from '../../components/Input'
import Button from '../../components/Button'
import FormCard from '../../components/FormCard'
import StatusBadge from '../../components/StatusBadge'
import StatCard from '../../components/StatCard'
import { ActionLink, DataTable, Feedback, PageHeading, QueryState, Select, StatusSelect } from '../../components/ui'

export function AdminDashboard() {
  const dashboard = useQuery('adminStats')
  return (
    <>
      <PageHeading title="Admin Dashboard">
        <ActionLink variant="secondary" to="/admin/users">Manage Users</ActionLink>
        <ActionLink variant="secondary" to="/admin/reports">View Reports</ActionLink>
        <ActionLink to="/admin/users/new?role=Teacher">Add Teacher</ActionLink>
      </PageHeading>
      <QueryState query={dashboard}>{(data) => (
        <>
          <div className="stats-grid">
            <StatCard label="Parents" value={data.parents} />
            <StatCard label="Teachers" value={data.teachers} />
            <StatCard label="Appointments" value={data.appointments} />
            <StatCard label="Pending" value={data.pending} />
          </div>
          <section className="panel"><h2>Recent appointments</h2><AppointmentTable appointments={data.recent} showParent /></section>
        </>
      )}</QueryState>
    </>
  )
}

export function UsersPage() {
  const { user } = useSession()
  const [search, setSearch] = useState('')
  const [role, setRole] = useState('')
  const [status, setStatus] = useState('')
  const users = useQuery('users', { search, role, status })
  const action = useAction()

  function toggle(item) {
    void action.run(async (send) => {
      await send('userStatus', item.id, { isActive: !item.isActive })
      users.reload()
    })
  }

  return (
    <>
      <PageHeading title="User Management"><ActionLink to="/admin/users/new">Add User</ActionLink></PageHeading>
      <div className="panel filters">
        <Input label="Search" placeholder="Name or email" value={search} onChange={(event) => setSearch(event.target.value)} />
        <Select label="Role" value={role} onChange={(event) => setRole(event.target.value)} options={[{ value: '', label: 'All roles' }, ...roles]} />
        <Select label="Status" value={status} onChange={(event) => setStatus(event.target.value)}
          options={[{ value: '', label: 'All statuses' }, { value: 'active', label: 'Active' }, { value: 'disabled', label: 'Disabled' }]} />
      </div>
      <Feedback error={action.error} />
      <QueryState query={users}>{(items) => <DataTable columns={['Name', 'Role', 'Email', 'Status', 'Actions']}
        rows={items.map((item) => ({
          key: item.id,
          cells: [item.fullName, item.role, item.email, <StatusBadge status={item.isActive ? 'Active' : 'Disabled'} />,
            <div className="button-row compact">
              <ActionLink variant="secondary" to={`/admin/users/${item.id}`}>Edit</ActionLink>
              {String(user.id) !== String(item.id) && <Button variant={item.isActive ? 'danger' : 'secondary'} disabled={action.pending} onClick={() => toggle(item)}>
                {item.isActive ? 'Disable' : 'Enable'}
              </Button>}
            </div>,
          ],
        }))} />}</QueryState>
    </>
  )
}

function UserForm({ initial, defaultRole = 'Parent' }) {
  const [role, setRole] = useState(initial?.role ?? defaultRole)
  const navigate = useNavigate()
  const action = useAction()
  const teacher = initial?.teacher

  function save(event) {
    event.preventDefault()
    const fields = Object.fromEntries(new FormData(event.currentTarget))
    void action.run(async (send) => {
      if (!fields.fullName.trim()) throw new Error('Enter the user’s full name.')
      if (role === 'Teacher' && (!fields.department.trim() || !fields.designation.trim())) {
        throw new Error('Enter the teacher’s department and designation.')
      }
      await send('saveUser', initial?.id, {
        ...fields, role, isActive: fields.isActive === 'active',
        ...(role === 'Teacher' ? { slotMinutes: Number(fields.slotMinutes) } : {}),
      })
      navigate(role === 'Teacher' ? '/admin/teachers' : '/admin/users')
    })
  }

  return (
    <>
      <PageHeading title={initial ? 'Edit User' : role === 'Teacher' ? 'Add Teacher' : 'Add User'} />
      <Feedback error={action.error} />
      <form className="stack" onSubmit={save}>
        <FormCard title="User details">
          <div className="form-grid">
            <Input label="Full name" name="fullName" defaultValue={initial?.fullName} required />
            <Input label="Email" name="email" type="email" defaultValue={initial?.email} required />
            <Input label="Phone" name="phone" type="tel" defaultValue={initial?.phone} pattern="[+]?[0-9 ]{10,16}" required />
            <Select label="Role" value={role} onChange={(event) => setRole(event.target.value)} options={roles} />
            <Input label={initial ? 'New password (optional)' : 'Password'} name="password" type="password" autoComplete="new-password" minLength={6} required={!initial} />
            <Select label="Status" name="isActive" defaultValue={initial?.isActive === false ? 'disabled' : 'active'}
              options={[{ value: 'active', label: 'Active' }, { value: 'disabled', label: 'Disabled' }]} />
          </div>
        </FormCard>
        {role === 'Teacher' && <FormCard title="Faculty details">
          <div className="form-grid">
            <Input label="Department" name="department" defaultValue={teacher?.department} required />
            <Input label="Designation" name="designation" defaultValue={teacher?.designation} required />
            <Input label="Office room" name="officeRoom" defaultValue={teacher?.officeRoom} />
            <Input label="Slot duration (minutes)" name="slotMinutes" type="number" min={5} max={120} defaultValue={teacher?.slotMinutes ?? 30} required />
          </div>
        </FormCard>}
        <div className="button-row">
          <Button type="submit" disabled={action.pending}>Save</Button>
          <ActionLink variant="secondary" to={defaultRole === 'Teacher' || initial?.role === 'Teacher' ? '/admin/teachers' : '/admin/users'}>Cancel</ActionLink>
        </div>
      </form>
    </>
  )
}

export function UserFormPage() {
  const { id } = useParams()
  const [params] = useSearchParams()
  const query = useQuery(id ? 'getUser' : null, id)
  if (!id) return <UserForm key={params.get('role') ?? 'new'} defaultRole={params.get('role') === 'Teacher' ? 'Teacher' : 'Parent'} />
  return <QueryState query={query}>{(user) => <UserForm key={user.id} initial={user} />}</QueryState>
}

export function TeachersPage() {
  const [search, setSearch] = useState('')
  const [department, setDepartment] = useState('')
  const teachers = useQuery('adminTeachers')
  const action = useAction()

  function remove(id) {
    if (!window.confirm('Remove this teacher from the directory and disable their account?')) return
    void action.run(async (send) => {
      await send('removeTeacher', id)
      teachers.reload()
    })
  }

  return (
    <>
      <PageHeading title="Teacher Management"><ActionLink to="/admin/users/new?role=Teacher">Add Teacher</ActionLink></PageHeading>
      <Feedback error={action.error} />
      <QueryState query={teachers}>{(items) => {
        const departments = [...new Set(items.map((teacher) => teacher.department).filter(Boolean))].sort()
        const filtered = items.filter((item) => (!department || item.department === department)
          && item.fullName.toLowerCase().includes(search.trim().toLowerCase()))
        return (
          <>
            <div className="panel filters">
              <Input label="Search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Teacher name" />
              <Select label="Department" value={department} onChange={(event) => setDepartment(event.target.value)}
                options={[{ value: '', label: 'All departments' }, ...departments]} />
            </div>
            <DataTable columns={['Name', 'Department', 'Designation', 'Email', 'Slots', 'Actions']}
              rows={filtered.map((item) => ({
                key: item.id,
                cells: [item.fullName, item.department, item.designation, item.email, item.slotCount,
                  <div className="button-row compact">
                    <ActionLink variant="secondary" to={`/admin/users/${item.userId}`}>Edit</ActionLink>
                    <Button variant="danger" disabled={action.pending} onClick={() => remove(item.id)}>Delete</Button>
                  </div>,
                ],
              }))} />
          </>
        )
      }}</QueryState>
    </>
  )
}

const pageSize = 10

function downloadCsv(items) {
  const cell = (value) => {
    const text = String(value ?? '')
    const safe = /^[\s]*[=+@-]|^[\t\r\n]/.test(text) ? `'${text}` : text
    return `"${safe.replaceAll('"', '""')}"`
  }
  const header = ['ID', 'Parent', 'Teacher', 'Date', 'Time', 'Status']
  const rows = items.map((item) => [item.id, item.parentName, item.teacherName, item.date, item.startTime, item.status])
  const csv = [header, ...rows].map((row) => row.map(cell).join(',')).join('\r\n')
  const url = URL.createObjectURL(new Blob(['\uFEFF', csv], { type: 'text/csv;charset=utf-8' }))
  const link = document.createElement('a')
  link.href = url
  link.download = 'biit-appointment-records.csv'
  link.click()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export function RecordsPage() {
  const [filters, setFilters] = useState({ search: '', status: '', from: '', to: '' })
  const [page, setPage] = useState(1)
  const invalid = filters.from && filters.to && filters.from > filters.to
  const query = useQuery(invalid ? null : 'records', filters, page, pageSize)
  const action = useAction()

  function update(key, value) {
    setFilters((current) => ({ ...current, [key]: value }))
    setPage(1)
  }

  function exportCsv() {
    void action.run(async (send) => {
      const first = await send('records', filters, 1, pageSize)
      const items = [...first.items]
      for (let next = 2; next <= Math.ceil(first.total / pageSize); next += 1) {
        const result = await send('records', filters, next, pageSize)
        items.push(...result.items)
      }
      downloadCsv(items)
    })
  }

  return (
    <>
      <PageHeading title="Appointment Records"><Button onClick={exportCsv} disabled={action.pending || !query.data?.total}>Export CSV</Button></PageHeading>
      <div className="panel filters">
        <Input label="Search" placeholder="Parent or teacher" value={filters.search} onChange={(event) => update('search', event.target.value)} />
        <StatusSelect value={filters.status} onChange={(event) => update('status', event.target.value)} />
        <Input label="From" type="date" value={filters.from} onChange={(event) => update('from', event.target.value)} />
        <Input label="To" type="date" value={filters.to} onChange={(event) => update('to', event.target.value)} />
      </div>
      <Feedback error={invalid ? 'The end date must be on or after the start date.' : action.error} />
      {!invalid && <QueryState query={query}>{({ items, total }) => {
        const pages = Math.max(1, Math.ceil(total / pageSize))
        return (
          <>
            <DataTable columns={['ID', 'Parent', 'Teacher', 'Date', 'Time', 'Status']}
              rows={items.map((item) => ({
                key: item.id, cells: [item.id, item.parentName, item.teacherName, formatDate(item.date), formatTime(item.startTime), <StatusBadge status={item.status} />],
              }))} />
            <div className="pagination button-row">
              <Button variant="secondary" onClick={() => setPage(page - 1)} disabled={page <= 1}>Previous</Button>
              <span className="muted">Page {page} of {pages} · {total} records</span>
              <Button variant="secondary" onClick={() => setPage(page + 1)} disabled={page >= pages}>Next</Button>
            </div>
          </>
        )
      }}</QueryState>}
    </>
  )
}

const emptyFilters = { from: '', to: '', teacherId: '', status: '' }

export function ReportsPage() {
  const [filters, setFilters] = useState(emptyFilters)
  const [applied, setApplied] = useState(emptyFilters)
  const [error, setError] = useState('')
  const teachers = useQuery('adminTeachers')
  const report = useQuery('reports', applied)

  function generate(event) {
    event.preventDefault()
    if (filters.from && filters.to && filters.from > filters.to) {
      setError('The end date must be on or after the start date.')
      return
    }
    setError('')
    setApplied(filters)
    if (JSON.stringify(filters) === JSON.stringify(applied)) report.reload()
  }

  const update = (key) => (event) => setFilters({ ...filters, [key]: event.target.value })

  return (
    <>
      <PageHeading title="Appointment Reports"><Button onClick={() => window.print()} disabled={!report.data}>Download PDF</Button></PageHeading>
      <Feedback error={error || teachers.error} />
      <form className="panel filters print-hide" onSubmit={generate}>
        <Input label="From" type="date" value={filters.from} onChange={update('from')} />
        <Input label="To" type="date" value={filters.to} onChange={update('to')} />
        <Select label="Teacher" value={filters.teacherId} onChange={update('teacherId')} options={[
          { value: '', label: 'All teachers' },
          ...(teachers.data ?? []).map((teacher) => ({ label: teacher.fullName, value: teacher.id })),
        ]} />
        <StatusSelect value={filters.status} onChange={update('status')} />
        <Button type="submit">Generate</Button>
      </form>
      <QueryState query={report}>{(data) => (
        <section className="report-content">
          {(applied.from || applied.to || applied.teacherId || applied.status) && <p className="report-scope muted">
            {applied.from ? formatDate(applied.from) : 'Any start date'} – {applied.to ? formatDate(applied.to) : 'Any end date'}
            {applied.teacherId && ` · ${teachers.data?.find((teacher) => String(teacher.id) === applied.teacherId)?.fullName ?? 'Selected teacher'}`}
            {applied.status && ` · ${applied.status}`}
          </p>}
          <div className="stats-grid">
            <StatCard label="Total" value={data.total} /><StatCard label="Approved" value={data.approved} />
            <StatCard label="Cancelled" value={data.cancelled} /><StatCard label="Completed" value={data.completed} />
          </div>
          <DataTable columns={['Teacher', 'Total', 'Approved', 'Cancelled', 'Completed']}
            rows={data.teachers.map((teacher) => ({
              key: teacher.teacherId, cells: [teacher.teacherName, teacher.total, teacher.approved, teacher.cancelled, teacher.completed],
            }))} />
        </section>
      )}</QueryState>
    </>
  )
}
