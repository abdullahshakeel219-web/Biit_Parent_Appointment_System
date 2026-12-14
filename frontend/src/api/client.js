import axios from 'axios'
import { demoRequest } from './demo.js'

const baseURL = import.meta.env.VITE_API_BASE_URL?.trim()
export const demoMode = !baseURL

const rest = axios.create({ baseURL, timeout: 12000 })

const encoded = (value) => encodeURIComponent(value)
const appointmentPath = (id) => `/api/appointments/${encoded(id)}`
const userPath = (id) => `/api/users/${encoded(id)}`

const routes = {
  register: (data) => ({ method: 'POST', url: '/api/auth/register', data }),
  login: (data) => ({ method: 'POST', url: '/api/auth/login', data }),
  changePassword: (data) => ({ method: 'PUT', url: '/api/auth/password', data }),
  parentProfile: () => ({ url: '/api/parents/me' }),
  saveParentProfile: (data) => ({ method: 'PUT', url: '/api/parents/me', data }),
  teacherProfile: () => ({ url: '/api/teachers/me' }),
  saveTeacherProfile: (data) => ({ method: 'PUT', url: '/api/teachers/me', data }),
  teachers: (params) => ({ url: '/api/teachers', params }),
  teacherSlots: (id, date) => ({ url: `/api/teachers/${encoded(id)}/slots`, params: { date } }),
  bookAppointment: (data) => ({ method: 'POST', url: '/api/appointments', data }),
  myAppointments: (params) => ({ url: '/api/appointments/my', params }),
  getAppointment: (id) => ({ url: appointmentPath(id) }),
  updateAppointment: (id, action, data) => ({ method: 'PUT', url: `${appointmentPath(id)}/${action}`, data }),
  teacherDashboard: () => ({ url: '/api/teacher/dashboard' }),
  teacherAppointments: (params) => ({ url: '/api/appointments/teacher', params }),
  slots: () => ({ url: '/api/slots' }),
  addSlot: (data) => ({ method: 'POST', url: '/api/slots', data }),
  toggleSlot: (id) => ({ method: 'PUT', url: `/api/slots/${encoded(id)}/toggle` }),
  deleteSlot: (id) => ({ method: 'DELETE', url: `/api/slots/${encoded(id)}` }),
  notifications: () => ({ url: '/api/notifications' }),
  readNotification: (id) => ({ method: 'PUT', url: `/api/notifications/${encoded(id)}/read` }),
  readAllNotifications: () => ({ method: 'PUT', url: '/api/notifications/read-all' }),
  adminStats: () => ({ url: '/api/admin/stats' }),
  users: (params) => ({ url: '/api/users', params }),
  getUser: (id) => ({ url: userPath(id) }),
  saveUser: (id, data) => ({ method: id ? 'PUT' : 'POST', url: id ? userPath(id) : '/api/users', data }),
  userStatus: (id, data) => ({ method: 'PUT', url: `${userPath(id)}/status`, data }),
  adminTeachers: (params) => ({ url: '/api/admin/teachers', params }),
  removeTeacher: (id) => ({ method: 'DELETE', url: `/api/admin/teachers/${encoded(id)}` }),
  records: (filters, page, pageSize) => ({ url: '/api/appointments', params: { ...filters, page, pageSize } }),
  reports: (params) => ({ url: '/api/reports', params }),
}

export async function request(method, token, ...args) {
  if (demoMode) return demoRequest(method, token, ...args)
  try {
    const config = routes[method](...args)
    if (config.params) {
      config.params = Object.fromEntries(Object.entries(config.params).filter(([, value]) => value !== ''))
    }
    const { data } = await rest.request({
      ...config,
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    })
    return data
  } catch (error) {
    const details = error.response?.data
    const validation = details?.errors && Object.values(details.errors).flat().join(' ')
    throw new Error(validation || details?.message || details?.detail || details?.title
      || (error.response ? 'The server could not complete this request.' : 'Could not reach the API. Check that the ASP.NET server is running.'), { cause: error })
  }
}
