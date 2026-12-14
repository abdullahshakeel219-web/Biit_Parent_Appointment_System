import { useEffect, useState } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { useAction } from '../../api/hooks.js'
import { demoMode } from '../../api/client.js'
import { useSession } from '../../auth/session.js'
import Button from '../../components/Button'
import Input from '../../components/Input'
import { Feedback, Select } from '../../components/ui'
import { roles } from '../../data/appointments.js'
import { demoAccounts, demoPassword } from '../../data/fakeData.js'

function AuthCard({ title, subtitle, children, wide = false }) {
  return (
    <main className="auth-page">
      <div className={`auth-card${wide ? ' auth-wide' : ''}`}>
        <div className="brand auth-brand"><span className="brand-mark" aria-hidden="true">B</span> BIIT Parent Appointment System</div>
        <h1>{title}</h1><p className="muted">{subtitle}</p>
        {children}
      </div>
    </main>
  )
}

export function LoginPage() {
  const { user, login } = useSession()
  const { state } = useLocation()
  const [role, setRole] = useState('Parent')
  const [email, setEmail] = useState(state?.email ?? '')
  const [password, setPassword] = useState('')
  const action = useAction()
  useEffect(() => { document.title = 'Sign in | BIIT Parent Appointment System' }, [])

  if (user) return <Navigate to="/" replace />

  function submit(event) {
    event.preventDefault()
    void action.run(() => login({ email, password, role }))
  }

  return (
    <AuthCard title="Sign in" subtitle="Choose your role and enter your account details.">
      <Feedback error={action.error} message={state?.email ? 'Account created. Sign in to continue.' : ''} />
      <form className="stack" onSubmit={submit}>
        <Input label="Email" type="email" value={email} onChange={(event) => setEmail(event.target.value)} autoComplete="username" required />
        <Input label="Password" type="password" value={password} onChange={(event) => setPassword(event.target.value)} autoComplete="current-password" required />
        <Select label="Login as" value={role} onChange={(event) => setRole(event.target.value)} options={roles} />
        <Button type="submit" disabled={action.pending}>{action.pending ? 'Signing in…' : 'Login'}</Button>
      </form>
      {demoMode && (
        <section className="auth-demo" aria-label="Demo accounts">
          <p className="muted">Fill in an example account for any role.</p>
          <div className="button-row">
            {roles.map((demoRole) => <Button key={demoRole} variant="secondary" onClick={() => {
              setRole(demoRole)
              setEmail(demoAccounts[demoRole])
              setPassword(demoPassword)
            }}>{demoRole}</Button>)}
          </div>
        </section>
      )}
      <p className="auth-link">New parent? <Link to="/register">Create an account</Link></p>
    </AuthCard>
  )
}

export function RegistrationPage() {
  const { user } = useSession()
  const navigate = useNavigate()
  const action = useAction()
  useEffect(() => { document.title = 'Registration | BIIT Parent Appointment System' }, [])

  if (user) return <Navigate to="/" replace />

  function submit(event) {
    event.preventDefault()
    const data = Object.fromEntries(new FormData(event.currentTarget))
    void action.run(async (send) => {
      if (data.password !== data.confirmPassword) throw new Error('The passwords must match.')
      if (!data.fullName.trim() || !data.studentName.trim() || !data.rollNo.trim()) throw new Error('Enter the parent name, student name, and roll number.')
      await send('register', data)
      navigate('/login', { replace: true, state: { email: data.email.trim() } })
    })
  }

  return (
    <AuthCard title="Create Parent Account" subtitle="Register to book meetings with your child’s teachers." wide>
      <Feedback error={action.error} />
      <form className="stack" onSubmit={submit}>
        <div className="form-grid">
          <Input label="Full name" name="fullName" autoComplete="name" maxLength={100} required />
          <Input label="Phone" name="phone" type="tel" autoComplete="tel" placeholder="03001234567" pattern="[+]?[0-9 ]{10,16}" required />
          <div className="full-width"><Input label="Email" name="email" type="email" autoComplete="email" required /></div>
          <Input label="Student name" name="studentName" maxLength={100} required />
          <Input label="Student roll number" name="rollNo" placeholder="2026-BSCS-012" maxLength={40} required />
          <Input label="Password" name="password" type="password" autoComplete="new-password" minLength={6} required />
          <Input label="Confirm password" name="confirmPassword" type="password" autoComplete="new-password" minLength={6} required />
        </div>
        <Button type="submit" disabled={action.pending}>{action.pending ? 'Creating account…' : 'Create Account'}</Button>
      </form>
      <p className="auth-link">Already registered? <Link to="/login">Login</Link></p>
    </AuthCard>
  )
}
