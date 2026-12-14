import { NavLink } from 'react-router-dom'
import './Sidebar.css'

export default function Sidebar({ links, role, name, onLogout }) {
  return (
    <aside className="sidebar">
      <div className="brand"><span className="brand-mark" aria-hidden="true">B</span><span>BIIT <small>{role} Portal</small></span></div>
      <nav aria-label={`${role} navigation`}>
        {links.map(({ to, label, end }) => (
          <NavLink key={to} to={to} end={end} className={({ isActive }) => isActive ? 'sidebar-link active' : 'sidebar-link'}>{label}</NavLink>
        ))}
      </nav>
      <div className="sidebar-foot">
        <span>{name}</span>
        <button className="sidebar-logout" onClick={onLogout}>Logout</button>
      </div>
    </aside>
  )
}
