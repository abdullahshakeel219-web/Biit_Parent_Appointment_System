import { useState } from 'react'
import { useSession } from '../auth/session.js'
import { useAction, useQuery } from '../api/hooks.js'
import Button from '../components/Button'
import Input from '../components/Input'
import FormCard from '../components/FormCard'
import { Empty, Feedback, PageHeading, QueryState } from '../components/ui'

function PasswordForm() {
  const action = useAction()
  const [message, setMessage] = useState('')

  function submit(event) {
    event.preventDefault()
    const form = event.currentTarget
    const values = Object.fromEntries(new FormData(form))
    setMessage('')
    void action.run(async (send) => {
      if (values.newPassword !== values.confirmPassword) throw new Error('The new passwords must match.')
      await send('changePassword', values)
      form.reset()
      setMessage('Password changed.')
    })
  }

  return (
    <FormCard title="Change Password">
      <form className="stack" onSubmit={submit}>
        <Feedback error={action.error} message={message} />
        <div className="form-grid">
          <Input label="Current password" name="oldPassword" type="password" autoComplete="current-password" required />
          <Input label="New password" name="newPassword" type="password" autoComplete="new-password" minLength={6} required />
          <Input label="Confirm new password" name="confirmPassword" type="password" autoComplete="new-password" minLength={6} required />
        </div>
        <div><Button type="submit" disabled={action.pending}>Update Password</Button></div>
      </form>
    </FormCard>
  )
}

function ProfileForm({ profile, isTeacher }) {
  const [message, setMessage] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const { updateUser } = useSession()
  const action = useAction()

  function submit(event) {
    event.preventDefault()
    const values = Object.fromEntries(new FormData(event.currentTarget))
    setMessage('')
    void action.run(async (send) => {
      if (!values.fullName.trim() || (!isTeacher && (!values.studentName.trim() || !values.rollNo.trim()))) {
        throw new Error('Enter the required names and roll number.')
      }
      if (isTeacher) {
        if (!values.department.trim() || !values.designation.trim()) throw new Error('Enter the department and designation.')
        values.slotMinutes = Number(values.slotMinutes)
      }
      await send(isTeacher ? 'saveTeacherProfile' : 'saveParentProfile', values)
      updateUser(values)
      setMessage('Profile saved.')
    })
  }

  return (
    <div className="stack">
      <form className="stack" onSubmit={submit}>
        <Feedback error={action.error} message={message} />
        <FormCard title={isTeacher ? 'Personal information' : 'Parent information'}>
          <div className="form-grid">
            <Input label="Full name" name="fullName" defaultValue={profile.fullName} required />
            <Input label="Phone" name="phone" type="tel" defaultValue={profile.phone} pattern="[+]?[0-9 ]{10,16}" required />
            <Input label="Email" name="email" type="email" defaultValue={profile.email} required />
            {!isTeacher && <Input label="Address" name="address" defaultValue={profile.address ?? ''} />}
          </div>
        </FormCard>
        {isTeacher ? (
          <FormCard title="Faculty information">
            <div className="form-grid">
              <Input label="Department" name="department" defaultValue={profile.department} required />
              <Input label="Designation" name="designation" defaultValue={profile.designation} required />
              <Input label="Office room" name="officeRoom" defaultValue={profile.officeRoom} />
              <Input label="Slot duration (minutes)" name="slotMinutes" type="number" min={5} max={120} defaultValue={profile.slotMinutes} required />
            </div>
          </FormCard>
        ) : (
          <FormCard title="Student information">
            <div className="form-grid">
              <Input label="Student name" name="studentName" defaultValue={profile.student?.name ?? ''} required />
              <Input label="Roll number" name="rollNo" defaultValue={profile.student?.rollNo ?? ''} required />
              <Input label="Program" name="program" defaultValue={profile.student?.program ?? ''} />
              <Input label="Semester" name="semester" type="number" min={1} max={12} defaultValue={profile.student?.semester ?? ''} />
            </div>
          </FormCard>
        )}
        <div className="button-row">
          <Button type="submit" disabled={action.pending}>Save Changes</Button>
          <Button variant="secondary" aria-expanded={showPassword} onClick={() => setShowPassword((visible) => !visible)}>Change Password</Button>
        </div>
      </form>
      {showPassword && <PasswordForm />}
    </div>
  )
}

export function ProfilePage() {
  const { user } = useSession()
  const isTeacher = user.role === 'Teacher'
  const query = useQuery(isTeacher ? 'teacherProfile' : 'parentProfile')
  return (
    <>
      <PageHeading title={isTeacher ? 'Teacher Profile' : 'Parent and Student Profile'} />
      <QueryState query={query}>{(profile) => <ProfileForm profile={profile} isTeacher={isTeacher} />}</QueryState>
    </>
  )
}

export function NotificationsPage() {
  const query = useQuery('notifications')
  const action = useAction()

  function markRead(id) {
    void action.run(async (send) => {
      if (id) await send('readNotification', id)
      else await send('readAllNotifications')
      query.reload()
    })
  }

  return (
    <>
      <PageHeading title="Notifications">
        <Button variant="secondary" onClick={() => markRead()} disabled={action.pending || !query.data?.some((item) => !item.isRead)}>Mark all as read</Button>
      </PageHeading>
      <Feedback error={action.error} />
      <QueryState query={query}>{(items) => items.length ? (
        <div className="stack">{[...items].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).map((item) => (
          <article key={item.id} className={`panel notification${item.isRead ? '' : ' unread'}`}>
            <div><h2>{item.title}</h2><p>{item.message}</p><time className="muted" dateTime={item.createdAt}>{new Date(item.createdAt).toLocaleString('en-PK')}</time></div>
            {!item.isRead && <Button variant="secondary" disabled={action.pending} onClick={() => markRead(item.id)}>Mark as read</Button>}
          </article>
        ))}</div>
      ) : <Empty>No notifications yet.</Empty>}</QueryState>
    </>
  )
}
