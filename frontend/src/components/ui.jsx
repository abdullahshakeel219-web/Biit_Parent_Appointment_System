import { useId } from 'react'
import { Link } from 'react-router-dom'
import { formatDate, formatTime, statuses } from '../data/appointments.js'

export function Select({ label, value, onChange, options, ...props }) {
  const id = useId()
  return (
    <div className="input-group">
      <label className="input-label" htmlFor={id}>{label}</label>
      <select className="input-field" id={id} value={value} onChange={onChange} {...props}>
        {options.map((option) => typeof option === 'string'
          ? <option key={option} value={option}>{option}</option>
          : <option key={option.value} value={option.value}>{option.label}</option>)}
      </select>
    </div>
  )
}

export function TextArea({ label, ...props }) {
  const id = useId()
  return (
    <div className="input-group">
      <label className="input-label" htmlFor={id}>{label}</label>
      <textarea className="input-field" id={id} rows={3} {...props} />
    </div>
  )
}

export function StatusSelect({ value, onChange }) {
  return <Select label="Status" value={value} onChange={onChange} options={[{ value: '', label: 'All statuses' }, ...statuses]} />
}

export function PageHeading({ title, children }) {
  return <header className="page-heading"><h1>{title}</h1>{children && <div className="button-row">{children}</div>}</header>
}

export function ActionLink({ to, children, variant = 'primary' }) {
  return <Link className={`btn btn-${variant}`} to={to}>{children}</Link>
}

export function Feedback({ error, message }) {
  if (error) return <div className="feedback error" role="alert">{error}</div>
  if (message) return <div className="feedback success" role="status">{message}</div>
  return null
}

export function QueryState({ query, children }) {
  if (query.loading) return <p className="empty" role="status">Loading…</p>
  if (query.error) return <Feedback error={query.error} />
  return children(query.data)
}

export function Empty({ children }) {
  return <p className="empty">{children}</p>
}

export function DataTable({ columns, rows, empty = 'No records found.' }) {
  if (!rows.length) return <Empty>{empty}</Empty>
  return (
    <div className="table-shell">
      <table>
        <thead><tr>{columns.map((column) => <th key={column} scope="col">{column}</th>)}</tr></thead>
        <tbody>{rows.map(({ key, cells }) => <tr key={key}>{cells.map((cell, index) => <td key={columns[index]}>{cell}</td>)}</tr>)}</tbody>
      </table>
    </div>
  )
}

export function DateAndTime({ appointment }) {
  return <>{formatDate(appointment.date)} <span className="muted">{formatTime(appointment.startTime)}</span></>
}
