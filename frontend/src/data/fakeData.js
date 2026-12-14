import { dateKey } from './appointments.js'

export const demoPassword = 'Demo123!'
export const demoAccounts = {
  Parent: 'parent@biit.example',
  Teacher: 'teacher@biit.example',
  Admin: 'admin@biit.example',
}

const seedPasswordHash = '588c55f3ce2b8569b153c5abbf13f9f74308b88a20017cc699b835cc93195d16'

export function createDemoData() {
  const users = [
    { id: 'u-parent', fullName: 'Ayesha Khan', role: 'Parent', email: demoAccounts.Parent, phone: '03001234567', address: 'Rawalpindi' },
    { id: 'u-teacher', fullName: 'Ali Ahmed', role: 'Teacher', email: demoAccounts.Teacher, phone: '03011234567' },
    { id: 'u-admin', fullName: 'Sara Malik', role: 'Admin', email: demoAccounts.Admin, phone: '03021234567' },
    { id: 'u-teacher2', fullName: 'Maryam Iqbal', role: 'Teacher', email: 'maryam@biit.example', phone: '03031234567' },
    { id: 'u-teacher3', fullName: 'Usman Khan', role: 'Teacher', email: 'usman@biit.example', phone: '03041234567' },
  ].map((user) => ({ ...user, isActive: true, passwordHash: seedPasswordHash }))

  const teachers = [
    { id: 't-ali', userId: 'u-teacher', department: 'Computer Science', designation: 'Lecturer', officeRoom: 'A-12', slotMinutes: 30 },
    { id: 't-maryam', userId: 'u-teacher2', department: 'Software Engineering', designation: 'Assistant Professor', officeRoom: 'B-04', slotMinutes: 30 },
    { id: 't-usman', userId: 'u-teacher3', department: 'Computer Science', designation: 'Lecturer', officeRoom: 'A-16', slotMinutes: 30 },
  ]

  const slots = teachers.flatMap((teacher) =>
    [1, 2, 3, 4, 5].map((dayOfWeek) => ({
      id: `${teacher.id}-${dayOfWeek}`, teacherId: teacher.id, dayOfWeek,
      startTime: '09:00', endTime: '12:00', isActive: true,
    })),
  )

  const appointments = [
    { id: '101', teacherId: 't-ali', date: dateKey(2), startTime: '10:00', endTime: '10:30', reason: 'Discuss attendance', status: 'Pending' },
    { id: '102', teacherId: 't-maryam', date: dateKey(3), startTime: '11:00', endTime: '11:30', reason: 'Discuss semester progress', status: 'Approved' },
    { id: '103', teacherId: 't-ali', date: dateKey(-4), startTime: '09:00', endTime: '09:30', reason: 'Midterm results', status: 'Completed' },
  ].map((appointment) => ({ ...appointment, parentId: 'u-parent', studentId: 's-demo', teacherRemarks: '', createdAt: new Date().toISOString() }))

  return {
    users, teachers, slots, appointments,
    students: [{ id: 's-demo', parentId: 'u-parent', name: 'Zain Khan', rollNo: '2026-BSCS-012', program: 'BS Computer Science', semester: '1' }],
    notifications: [{
      id: 'n-demo', userId: 'u-parent', title: 'Appointment approved',
      message: 'Maryam Iqbal approved your request to discuss semester progress.',
      isRead: false, createdAt: new Date().toISOString(),
    }],
  }
}
