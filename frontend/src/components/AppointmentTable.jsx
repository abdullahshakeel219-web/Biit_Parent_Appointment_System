import StatusBadge from './StatusBadge'
import { DataTable } from './ui'
import { formatDate, formatTime } from '../data/appointments.js'

export default function AppointmentTable({ appointments = [], showParent = false, showStudent = false, actions, empty }) {
  const columns = [...(showParent ? ['Parent'] : []), ...(showStudent ? ['Student'] : []), 'Teacher', 'Date', 'Time', 'Status']
  if (actions) columns.push('Actions')
  const rows = appointments.map((item) => ({
    key: item.id,
    cells: [
      ...(showParent ? [item.parentName] : []),
      ...(showStudent ? [item.studentName] : []),
      item.teacherName, formatDate(item.date), formatTime(item.startTime), <StatusBadge status={item.status} />,
      ...(actions ? [actions(item)] : []),
    ],
  }))
  return <DataTable columns={columns} rows={rows} empty={empty} />
}
