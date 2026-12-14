import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'

const origin = 'http://127.0.0.1:5080'
const heading = { 'Content-Type': 'application/json' }

async function send(method, path, data, token) {
  const response = await fetch(origin + path, {
    method,
    headers: { ...heading, ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: data ? JSON.stringify(data) : undefined,
  })
  return { status: response.status, data: response.status === 204 ? null : await response.json() }
}

function requireStatus(response, status) {
  assert.equal(response.status, status, JSON.stringify(response.data))
  return response.data
}

async function login(email, password, role = 'Parent') {
  return requireStatus(await send('POST', '/api/auth/login', { email, password, role }), 200).token
}

async function findOpening(teacher, token) {
  const date = new Date()
  for (let offset = 0; offset < 14; offset += 1) {
    date.setUTCDate(date.getUTCDate() + 1)
    const day = date.toISOString().slice(0, 10)
    const slots = requireStatus(await send('GET', `/api/teachers/${teacher.id}/slots?date=${day}`, null, token), 200)
    if (slots.length)
      return { teacherId: teacher.id, date: day, startTime: slots[0].startTime, reason: 'PDC simultaneous booking test' }
  }
  throw new Error('No opening found in the next 14 days. Add availability as the demo teacher.')
}

async function main() {
  const parent = await login('parent@biit.example', 'Demo123!')
  const teacherToken = await login('teacher@biit.example', 'Demo123!', 'Teacher')
  const teacher = requireStatus(await send('GET', '/api/teachers/me', null, teacherToken), 200)
  const booking = await findOpening(teacher, parent)
  const id = randomUUID().slice(0, 12)
  const email = `pdc-${id}@example.test`
  const password = `Demo-${randomUUID()}!`
  requireStatus(await send('POST', '/api/auth/register', {
    fullName: 'PDC Demo Parent', email, phone: '03010002222', studentName: 'PDC Demo Student',
    rollNo: `PDC-${id}`, password, confirmPassword: password,
  }), 201)
  const secondParent = await login(email, password)
  const tokens = [parent, secondParent]
  const responses = await Promise.all(tokens.map((token) => send('POST', '/api/appointments', booking, token)))
  const accepted = responses.findIndex((response) => response.status === 201)
  try {
    console.log(`Testing ${booking.date} at ${booking.startTime}. Responses: ${responses.map((response) => response.status).join(', ')}`)
    assert.deepEqual(responses.map((response) => response.status).sort(), [201, 409])
    const appointments = requireStatus(await send('GET', '/api/appointments/teacher?status=Pending', null, teacherToken), 200)
    const matching = appointments.filter((appointment) => appointment.date === booking.date && appointment.startTime === booking.startTime)
    assert.equal(matching.length, 1)
    console.log('Verified one pending appointment for this time.')
  } finally {
    if (accepted !== -1)
      requireStatus(await send('PUT', `/api/appointments/${responses[accepted].data.id}/cancel`, null, tokens[accepted]), 200)
  }
}

main().catch((error) => {
  console.error(error.message)
  process.exitCode = 1
})
