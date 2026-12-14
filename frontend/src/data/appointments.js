export const roles = ['Parent', 'Teacher', 'Admin']
export const statuses = ['Pending', 'Approved', 'Completed', 'Rejected', 'Cancelled']
export const weekdays = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
export const activeStatuses = ['Pending', 'Approved']

export function dateKey(offset = 0) {
  const date = new Date()
  date.setDate(date.getDate() + offset)
  return [date.getFullYear(), date.getMonth() + 1, date.getDate()]
    .map((part) => String(part).padStart(2, '0')).join('-')
}

export function formatDate(date) {
  if (!date) return '—'
  return new Intl.DateTimeFormat('en-PK', {
    day: 'numeric', month: 'short', year: 'numeric',
  }).format(new Date(`${date.slice(0, 10)}T12:00:00`))
}

export function formatTime(time) {
  if (!time) return '—'
  const [hours, minutes] = time.split(':').map(Number)
  return `${hours % 12 || 12}:${String(minutes).padStart(2, '0')} ${hours < 12 ? 'AM' : 'PM'}`
}

export function overlaps(start, end, otherStart, otherEnd) {
  return start < otherEnd && end > otherStart
}

export function sortAppointments(items) {
  return [...items].sort((a, b) => `${a.date}${a.startTime}`.localeCompare(`${b.date}${b.startTime}`))
}

export function isUpcoming(appointment) {
  if (appointment.date !== dateKey()) return appointment.date > dateKey()
  const now = new Date()
  const time = [now.getHours(), now.getMinutes()].map((value) => String(value).padStart(2, '0')).join(':')
  return appointment.startTime >= time
}
