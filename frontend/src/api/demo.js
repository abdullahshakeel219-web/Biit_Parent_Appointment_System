import { createDemoData } from '../data/fakeData.js'
import { activeStatuses, dateKey, isUpcoming, overlaps, roles, sortAppointments } from '../data/appointments.js'

const databaseKey = 'biit-appointments-demo-v1'
const dayInFuture = (date) => date >= dateKey()
const normalize = (text) => String(text ?? '').trim().toLowerCase()
const makeId = () => crypto.randomUUID()

function readDatabase() {
  const saved = localStorage.getItem(databaseKey)
  return saved ? JSON.parse(saved) : createDemoData()
}

function saveDatabase(db) {
  localStorage.setItem(databaseKey, JSON.stringify(db))
}

function publicUser({ id, fullName, role, email, phone, address, isActive }) {
  return { id, fullName, role, email, phone, address, isActive }
}

async function demoHash(value) {
  const bytes = new TextEncoder().encode(value)
  const digest = await crypto.subtle.digest('SHA-256', bytes)
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('')
}

function requireRole(db, token, ...allowed) {
  const user = db.users.find((entry) => `demo:${entry.id}` === token && entry.isActive)
  if (!user || (allowed.length && !allowed.includes(user.role))) throw new Error('You do not have access to this page.')
  return user
}

function notify(db, userId, title, message, reminderKey) {
  db.notifications.unshift({ id: makeId(), userId, title, message, reminderKey, isRead: false, createdAt: new Date().toISOString() })
}

function teacherOwner(db, teacher) {
  return db.users.find((entry) => entry.id === teacher?.userId)
}

function teacherProfile(db, userId) {
  const teacher = db.teachers.find((entry) => entry.userId === userId && !entry.deleted)
  if (!teacher) throw new Error('Teacher profile is unavailable.')
  return teacher
}

function showTeacher(db, teacher) {
  const owner = teacherOwner(db, teacher)
  return { ...teacher, fullName: owner.fullName, email: owner.email, slotCount: db.slots.filter((slot) => slot.teacherId === teacher.id && slot.isActive).length }
}

function showAppointment(db, appointment) {
  const teacher = db.teachers.find((entry) => entry.id === appointment.teacherId)
  return {
    ...appointment,
    teacherName: teacherOwner(db, teacher)?.fullName ?? 'Former teacher',
    parentName: db.users.find((user) => user.id === appointment.parentId)?.fullName ?? '',
    studentName: db.students.find((student) => student.id === appointment.studentId)?.name ?? '',
  }
}

function minutes(time) {
  const [hours, mins] = time.split(':').map(Number)
  return hours * 60 + mins
}

function timeAt(value) {
  return [Math.floor(value / 60), value % 60].map((part) => String(part).padStart(2, '0')).join(':')
}

function openSlots(db, teacher, date) {
  if (!date || !dayInFuture(date) || !teacher || teacher.deleted || !teacherOwner(db, teacher)?.isActive) return []
  const dayOfWeek = new Date(`${date}T12:00:00`).getDay()
  const choices = []
  const booked = db.appointments.filter((appointment) =>
    appointment.teacherId === teacher.id && appointment.date === date && activeStatuses.includes(appointment.status),
  )
  for (const slot of db.slots.filter((item) => item.teacherId === teacher.id && item.dayOfWeek === dayOfWeek && item.isActive)) {
    const duration = teacher.slotMinutes
    for (let start = minutes(slot.startTime); start + duration <= minutes(slot.endTime); start += duration) {
      const startTime = timeAt(start)
      const endTime = timeAt(start + duration)
      if (isUpcoming({ date, startTime }) && !booked.some((item) => overlaps(startTime, endTime, item.startTime, item.endTime))) {
        choices.push({ startTime, endTime })
      }
    }
  }
  return choices.sort((a, b) => a.startTime.localeCompare(b.startTime))
}

function appointMatch(appointment, filters) {
  return (!filters.status || appointment.status === filters.status)
    && (!filters.from || appointment.date >= filters.from)
    && (!filters.to || appointment.date <= filters.to)
    && (!filters.date || appointment.date === filters.date)
    && (!filters.teacherId || appointment.teacherId === filters.teacherId)
    && (!filters.search || normalize(`${appointment.parentName} ${appointment.teacherName}`).includes(normalize(filters.search)))
}

function filteredAppointments(db, filters = {}) {
  return sortAppointments(db.appointments.map((item) => showAppointment(db, item)))
    .filter((appointment) => appointMatch(appointment, filters))
}

function checkEmail(db, email, ownerId) {
  if (db.users.some((user) => user.id !== ownerId && normalize(user.email) === normalize(email))) {
    throw new Error('That email address is already in use.')
  }
}

function checkSlotMinutes(value) {
  const duration = Number(value)
  if (!Number.isInteger(duration) || duration < 5 || duration > 120) throw new Error('Slot duration must be 5–120 minutes.')
  return duration
}

function availableTeachers(db, filters = {}, admin = false) {
  return db.teachers.filter((teacher) => !teacher.deleted && (admin || teacherOwner(db, teacher)?.isActive))
    .map((teacher) => showTeacher(db, teacher))
    .filter((teacher) => (!filters.search || normalize(teacher.fullName).includes(normalize(filters.search)))
      && (!filters.department || teacher.department === filters.department))
    .map((teacher) => {
      if (admin) return teacher
      for (let offset = 0; offset < 14; offset += 1) {
        const date = dateKey(offset)
        const first = openSlots(db, teacher, date)[0]
        if (first) return { ...teacher, nextAvailable: { date, ...first } }
      }
      return teacher
    })
}

function appointmentCounts(items) {
  return {
    total: items.length,
    approved: items.filter((item) => item.status === 'Approved').length,
    cancelled: items.filter((item) => item.status === 'Cancelled').length,
    completed: items.filter((item) => item.status === 'Completed').length,
  }
}

async function register(_, details) {
  if (details.password !== details.confirmPassword) throw new Error('Passwords must match.')
  const passwordHash = await demoHash(details.password)
  const db = readDatabase()
  checkEmail(db, details.email)
  const userId = makeId()
  db.users.push({
    id: userId, fullName: details.fullName.trim(), email: normalize(details.email), phone: details.phone.trim(),
    role: 'Parent', isActive: true, passwordHash, address: '',
  })
  db.students.push({ id: makeId(), parentId: userId, name: details.studentName.trim(), rollNo: details.rollNo.trim(), program: '', semester: '' })
  saveDatabase(db)
}

async function login(_, details) {
  const passwordHash = await demoHash(details.password)
  const db = readDatabase()
  const user = db.users.find((entry) => normalize(entry.email) === normalize(details.email)
    && entry.passwordHash === passwordHash && entry.role === details.role && entry.isActive)
  if (!user) throw new Error('Check your email, password, and selected role.')
  saveDatabase(db)
  return { token: `demo:${user.id}`, user: publicUser(user) }
}

async function changePassword(token, details) {
  const [oldHash, newHash] = await Promise.all([demoHash(details.oldPassword), demoHash(details.newPassword)])
  const db = readDatabase()
  const user = requireRole(db, token)
  if (user.passwordHash !== oldHash) throw new Error('The current password is incorrect.')
  user.passwordHash = newHash
  saveDatabase(db)
}

function parentProfile(db, user) {
  return { ...publicUser(user), student: db.students.find((item) => item.parentId === user.id) ?? null }
}

function saveParentProfile(db, token, details) {
  const user = requireRole(db, token, 'Parent')
  checkEmail(db, details.email, user.id)
  Object.assign(user, { fullName: details.fullName.trim(), email: normalize(details.email), phone: details.phone.trim(), address: details.address.trim() })
  const student = db.students.find((item) => item.parentId === user.id)
  const studentDetails = { name: details.studentName.trim(), rollNo: details.rollNo.trim(), program: details.program.trim(), semester: details.semester }
  if (student) Object.assign(student, studentDetails)
  else db.students.push({ ...studentDetails, id: makeId(), parentId: user.id })
  return parentProfile(db, user)
}

function saveTeacherProfile(db, token, details) {
  const user = requireRole(db, token, 'Teacher')
  const teacher = teacherProfile(db, user.id)
  checkEmail(db, details.email, user.id)
  const slotMinutes = checkSlotMinutes(details.slotMinutes)
  Object.assign(user, { fullName: details.fullName.trim(), email: normalize(details.email), phone: details.phone.trim() })
  Object.assign(teacher, { department: details.department.trim(), designation: details.designation.trim(), officeRoom: details.officeRoom.trim(), slotMinutes })
  return { ...publicUser(user), ...showTeacher(db, teacher) }
}

function bookAppointment(db, token, details) {
  const parent = requireRole(db, token, 'Parent')
  const student = db.students.find((item) => item.parentId === parent.id)
  if (!student) throw new Error('Complete the student profile before booking.')
  const teacher = db.teachers.find((item) => item.id === details.teacherId)
  const slot = openSlots(db, teacher, details.date).find((item) => item.startTime === details.startTime)
  if (!slot) throw new Error('This time is no longer available. Select another time.')
  if (!details.reason.trim()) throw new Error('Enter the reason for your meeting.')
  const appointment = {
    id: makeId(), studentId: student.id, parentId: parent.id, teacherId: teacher.id, date: details.date,
    ...slot, reason: details.reason.trim(), status: 'Pending', teacherRemarks: '', createdAt: new Date().toISOString(),
  }
  db.appointments.push(appointment)
  notify(db, teacher.userId, 'New appointment request', `${parent.fullName} requested a meeting on ${details.date}.`)
  return showAppointment(db, appointment)
}

const appointmentActions = {
  approve: { from: ['Pending'], to: 'Approved' },
  reject: { from: ['Pending'], to: 'Rejected' },
  complete: { from: ['Approved'], to: 'Completed' },
  cancel: { from: ['Pending', 'Approved'], to: 'Cancelled' },
}

function updateAppointment(db, token, id, action, details) {
  const user = requireRole(db, token, 'Parent', 'Teacher')
  const appointment = db.appointments.find((item) => item.id === id)
  const teacher = db.teachers.find((item) => item.id === appointment?.teacherId)
  const allowed = user.role === 'Parent'
    ? appointment?.parentId === user.id && action === 'cancel'
    : teacher?.userId === user.id && (action !== 'cancel' || appointment?.status === 'Approved')
  const transition = appointmentActions[action]
  if (!allowed || !transition?.from.includes(appointment?.status)) throw new Error('This appointment action is unavailable.')
  appointment.status = transition.to
  if (transition.to === 'Approved') appointment.approvedAt = new Date().toISOString()
  if (user.role === 'Teacher' && details?.remarks?.trim()) appointment.teacherRemarks = details.remarks.trim()
  const recipientId = user.role === 'Parent' ? teacher.userId : appointment.parentId
  notify(db, recipientId, `Appointment ${transition.to.toLowerCase()}`, `${user.fullName} updated the appointment on ${appointment.date}.`)
  return showAppointment(db, appointment)
}

function addSlot(db, token, details) {
  const user = requireRole(db, token, 'Teacher')
  const teacher = teacherProfile(db, user.id)
  const dayOfWeek = Number(details.dayOfWeek)
  if (!Number.isInteger(dayOfWeek) || dayOfWeek < 0 || dayOfWeek > 6 || details.startTime >= details.endTime) {
    throw new Error('Choose a valid day and an end time after the start time.')
  }
  if (minutes(details.endTime) - minutes(details.startTime) < teacher.slotMinutes) {
    throw new Error(`The window must be at least ${teacher.slotMinutes} minutes.`)
  }
  if (db.slots.some((item) => item.teacherId === teacher.id && item.dayOfWeek === dayOfWeek
    && overlaps(item.startTime, item.endTime, details.startTime, details.endTime))) {
    throw new Error('This availability overlaps an existing window.')
  }
  const slot = { ...details, id: makeId(), teacherId: teacher.id, dayOfWeek, isActive: true }
  db.slots.push(slot)
  return slot
}

function ownSlot(db, token, id) {
  const user = requireRole(db, token, 'Teacher')
  const teacher = teacherProfile(db, user.id)
  const slot = db.slots.find((item) => item.id === id && item.teacherId === teacher.id)
  if (!slot) throw new Error('This availability window is unavailable.')
  return slot
}

function notificationsFor(db, token) {
  const user = requireRole(db, token)
  if (user.role !== 'Admin') {
    const tomorrow = dateKey(1)
    for (const appointment of db.appointments) {
      if (appointment.status !== 'Approved' || appointment.date !== tomorrow) continue
      const teacher = db.teachers.find((item) => item.id === appointment.teacherId)
      if (appointment.parentId !== user.id && teacher?.userId !== user.id) continue
      const key = `${user.id}:${appointment.id}:${tomorrow}`
      if (db.notifications.some((item) => item.reminderKey === key)) continue
      notify(db, user.id, 'Appointment reminder', `You have an appointment tomorrow at ${appointment.startTime}.`, key)
    }
    saveDatabase(db)
  }
  return db.notifications.filter((notification) => notification.userId === user.id)
}

function adminUser(db, user) {
  const teacher = db.teachers.find((item) => item.userId === user.id && !item.deleted)
  const student = db.students.find((item) => item.parentId === user.id)
  return { ...publicUser(user), teacher, student }
}

async function saveUser(token, id, details) {
  const passwordHash = details.password ? await demoHash(details.password) : null
  const db = readDatabase()
  const admin = requireRole(db, token, 'Admin')
  const existing = id ? db.users.find((user) => user.id === id) : null
  if (id && !existing) throw new Error('User not found.')
  if (!roles.includes(details.role)) throw new Error('Select a valid role.')
  if (id === admin.id && (details.role !== 'Admin' || !details.isActive)) throw new Error('Keep your own admin account active.')
  if (!existing && !passwordHash) throw new Error('Set a password for the new user.')
  if (details.role === 'Teacher' && existing && db.teachers.some((item) => item.userId === existing.id && item.deleted)) {
    throw new Error('This faculty account was removed. Use a new user account.')
  }
  const currentTeacher = existing && db.teachers.find((item) => item.userId === existing.id && !item.deleted)
  if (existing && existing.role !== details.role && db.appointments.some((appointment) =>
    appointment.parentId === existing.id || appointment.teacherId === currentTeacher?.id)) {
    throw new Error('This user has appointment records. Keep the current role to preserve its history.')
  }
  checkEmail(db, details.email, id)
  const user = existing ?? { id: makeId() }
  const slotMinutes = details.role === 'Teacher' ? checkSlotMinutes(details.slotMinutes) : null
  Object.assign(user, { fullName: details.fullName.trim(), email: normalize(details.email), role: details.role, phone: details.phone.trim(), isActive: details.isActive })
  if (passwordHash) user.passwordHash = passwordHash
  if (!existing) db.users.push(user)
  if (details.role === 'Teacher') {
    const profile = currentTeacher ?? { id: makeId(), userId: user.id }
    Object.assign(profile, { department: details.department.trim(), designation: details.designation.trim(), officeRoom: details.officeRoom.trim(), slotMinutes })
    if (!currentTeacher) db.teachers.push(profile)
  }
  if (currentTeacher && details.role !== 'Teacher') {
    db.teachers = db.teachers.filter((teacher) => teacher.id !== currentTeacher.id)
    db.slots = db.slots.filter((slot) => slot.teacherId !== currentTeacher.id)
  }
  saveDatabase(db)
  return adminUser(db, user)
}

const reads = {
  parentProfile: (db, token) => parentProfile(db, requireRole(db, token, 'Parent')),
  teacherProfile: (db, token) => {
    const user = requireRole(db, token, 'Teacher')
    return { ...publicUser(user), ...showTeacher(db, teacherProfile(db, user.id)) }
  },
  teachers: (db, token, filters) => {
    requireRole(db, token, 'Parent')
    return availableTeachers(db, filters)
  },
  teacherSlots: (db, token, id, date) => {
    requireRole(db, token, 'Parent')
    return openSlots(db, db.teachers.find((item) => item.id === id), date)
  },
  myAppointments: (db, token, filters) => {
    const parent = requireRole(db, token, 'Parent')
    return filteredAppointments(db, filters).filter((item) => item.parentId === parent.id)
  },
  getAppointment: (db, token, id) => {
    const parent = requireRole(db, token, 'Parent')
    const appointment = db.appointments.find((item) => item.id === id && item.parentId === parent.id)
    if (!appointment) throw new Error('Appointment not found.')
    return showAppointment(db, appointment)
  },
  slots: (db, token) => {
    const user = requireRole(db, token, 'Teacher')
    const teacher = teacherProfile(db, user.id)
    return db.slots.filter((item) => item.teacherId === teacher.id).sort((a, b) => a.dayOfWeek - b.dayOfWeek || a.startTime.localeCompare(b.startTime))
  },
  teacherAppointments: (db, token, filters) => {
    const user = requireRole(db, token, 'Teacher')
    return filteredAppointments(db, filters).filter((item) => item.teacherId === teacherProfile(db, user.id).id)
  },
  teacherDashboard: (db, token) => {
    const user = requireRole(db, token, 'Teacher')
    const items = filteredAppointments(db).filter((item) => item.teacherId === teacherProfile(db, user.id).id)
    const today = items.filter((item) => item.status === 'Approved' && item.date === dateKey())
    const dayFromMonday = (new Date().getDay() + 6) % 7
    const weekStart = dateKey(-dayFromMonday)
    const weekEnd = dateKey(6 - dayFromMonday)
    return { today: today.length, pending: items.filter((item) => item.status === 'Pending').length,
      thisWeek: items.filter((item) => item.status === 'Approved' && item.date >= weekStart && item.date <= weekEnd).length, appointments: today }
  },
  notifications: notificationsFor,
  adminStats: (db, token) => {
    requireRole(db, token, 'Admin')
    return { parents: db.users.filter((user) => user.role === 'Parent').length,
      teachers: db.teachers.filter((teacher) => !teacher.deleted).length,
      appointments: db.appointments.length, pending: db.appointments.filter((item) => item.status === 'Pending').length,
      recent: [...db.appointments].reverse().slice(0, 5).map((item) => showAppointment(db, item)) }
  },
  users: (db, token, filters = {}) => {
    requireRole(db, token, 'Admin')
    return db.users.filter((user) => (!filters.role || user.role === filters.role)
      && (!filters.status || user.isActive === (filters.status === 'active'))
      && (!filters.search || normalize(`${user.fullName} ${user.email}`).includes(normalize(filters.search))))
      .map(publicUser)
  },
  getUser: (db, token, id) => {
    requireRole(db, token, 'Admin')
    const user = db.users.find((item) => item.id === id)
    if (!user) throw new Error('User not found.')
    return adminUser(db, user)
  },
  adminTeachers: (db, token, filters) => {
    requireRole(db, token, 'Admin')
    return availableTeachers(db, filters, true)
  },
  records: (db, token, filters, page = 1, pageSize = 10) => {
    requireRole(db, token, 'Admin')
    const items = filteredAppointments(db, filters).reverse()
    return { items: items.slice((page - 1) * pageSize, page * pageSize), total: items.length }
  },
  reports: (db, token, filters) => {
    requireRole(db, token, 'Admin')
    const appointments = filteredAppointments(db, filters)
    const groups = Map.groupBy(appointments, (item) => item.teacherId)
    return { ...appointmentCounts(appointments), teachers: Array.from(groups, ([teacherId, items]) => ({
      teacherId, teacherName: items[0].teacherName, ...appointmentCounts(items),
    })) }
  },
}

const writes = {
  saveParentProfile, saveTeacherProfile, bookAppointment, updateAppointment, addSlot,
  toggleSlot: (db, token, id) => {
    const slot = ownSlot(db, token, id)
    slot.isActive = !slot.isActive
  },
  deleteSlot: (db, token, id) => {
    const slot = ownSlot(db, token, id)
    db.slots = db.slots.filter((item) => item.id !== slot.id)
  },
  readNotification: (db, token, id) => {
    const user = requireRole(db, token)
    const notification = db.notifications.find((item) => item.id === id && item.userId === user.id)
    if (notification) notification.isRead = true
  },
  readAllNotifications: (db, token) => {
    const user = requireRole(db, token)
    db.notifications.filter((item) => item.userId === user.id).forEach((item) => { item.isRead = true })
  },
  userStatus: (db, token, id, details) => {
    const admin = requireRole(db, token, 'Admin')
    const user = db.users.find((item) => item.id === id)
    if (!user || admin.id === id) throw new Error('You cannot change the status of your own account.')
    if (details.isActive && user.role === 'Teacher' && !db.teachers.some((item) => item.userId === id && !item.deleted)) {
      throw new Error('The faculty profile was removed. Create a new faculty account.')
    }
    user.isActive = details.isActive
  },
  removeTeacher: (db, token, id) => {
    requireRole(db, token, 'Admin')
    const teacher = db.teachers.find((item) => item.id === id && !item.deleted)
    if (!teacher) throw new Error('Teacher not found.')
    if (db.appointments.some((item) => item.teacherId === id && activeStatuses.includes(item.status) && isUpcoming(item))) {
      throw new Error('This teacher has upcoming appointments.')
    }
    teacher.deleted = true
    teacherOwner(db, teacher).isActive = false
    db.slots = db.slots.filter((item) => item.teacherId !== teacher.id)
  },
}

export async function demoRequest(method, token, ...args) {
  const authMethods = { login, register, changePassword, saveUser }
  if (Object.hasOwn(authMethods, method)) return authMethods[method](token, ...args)
  const db = readDatabase()
  if (Object.hasOwn(reads, method)) return reads[method](db, token, ...args)
  if (!Object.hasOwn(writes, method)) throw new Error('Unknown demo operation.')
  const result = writes[method](db, token, ...args)
  saveDatabase(db)
  return result
}
