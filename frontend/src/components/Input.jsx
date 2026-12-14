import { useId } from 'react'
import './Input.css'

export default function Input({ label, id, ...props }) {
  const generatedId = useId()
  const inputId = id ?? generatedId
  return (
    <div className="input-group">
      <label className="input-label" htmlFor={inputId}>{label}</label>
      <input className="input-field" id={inputId} {...props} />
    </div>
  )
}
