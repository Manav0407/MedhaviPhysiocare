import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import toast from 'react-hot-toast';
import {
  FiGrid, FiCalendar, FiClock, FiUser, FiUsers,
  FiList, FiLogOut, FiBookOpen, FiEdit, FiMenu, FiX, FiPackage, FiActivity,
} from 'react-icons/fi';
import { MdCurrencyRupee } from 'react-icons/md';

export default function Sidebar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);

  const patientLinks = [
    { to: '/patient', icon: <FiGrid />, label: 'Dashboard', end: true },
    { to: '/patient/book', icon: <FiCalendar />, label: 'Book Appointment' },
    { to: '/patient/appointments', icon: <FiClock />, label: 'My Appointments' },
    { to: '/patient/history', icon: <FiBookOpen />, label: 'History' },
    { to: '/patient/exercises', icon: <FiActivity />, label: 'My Exercises' },
    { to: '/patient/bills', icon: <MdCurrencyRupee />, label: 'My Bills' },
    { to: '/patient/profile', icon: <FiUser />, label: 'Profile' },
  ];

  const adminLinks = [
    { to: '/admin', icon: <FiGrid />, label: 'Dashboard', end: true },
    { to: '/admin/appointments', icon: <FiCalendar />, label: 'Appointments' },
    { to: '/admin/slots', icon: <FiClock />, label: 'Manage Slots' },
    { to: '/admin/patients', icon: <FiUsers />, label: 'Patients' },
    { to: '/admin/exercises', icon: <FiActivity />, label: 'Exercise Library' },
    { to: '/admin/inventory', icon: <FiPackage />, label: 'Inventory', inDevelopment: true },
    { to: '/admin/billing', icon: <MdCurrencyRupee />, label: 'Billing' },
    { to: '/admin/landing', icon: <FiEdit />, label: 'Edit Landing Page' },
  ];

  const links = user?.role === 'admin' ? adminLinks : patientLinks;

  const handleLogout = async () => {
    await logout();
    navigate('/');
  };

  return (
    <>
      {/* Mobile top bar (replaces floating toggle on small screens) */}
      <div className="mobile-topbar">
        <button className="mobile-topbar-toggle" onClick={() => setMobileOpen(o => !o)}
          aria-label="Toggle dashboard navigation" aria-expanded={mobileOpen} aria-controls="dashboard-navigation">
          {mobileOpen ? <FiX /> : <FiMenu />}
        </button>
        <Link to="/" className="mobile-topbar-brand" onClick={() => setMobileOpen(false)}
          aria-label="Go to Medhavi Physiocare home page">
          <img src="/medhavi-physiocare-logo.png?v=20261205-1951" alt="Medhavi Physiocare" />
        </Link>
      </div>

      {/* Overlay */}
      {mobileOpen && <div className="sidebar-overlay" onClick={() => setMobileOpen(false)} />}

      <aside className={`sidebar${mobileOpen ? ' mobile-open' : ''}`} id="dashboard-navigation">
        <Link to="/" className="sidebar-logo" onClick={() => setMobileOpen(false)}
          aria-label="Go to Medhavi Physiocare home page">
          <img src="/medhavi-physiocare-logo.png?v=20261205-1951" alt="Medhavi Physiocare" />
        </Link>
        <nav className="sidebar-nav" aria-label="Dashboard navigation">
          {links.map((link) => link.inDevelopment ? (
            <button key={link.to} type="button" className="sidebar-nav-development"
              onClick={() => toast(`${link.label} is currently under development.`, {
                style: { background: '#FEF3C7', color: '#78350F' },
              })}>
              {link.icon} {link.label}
            </button>
          ) : (
            <NavLink key={link.to} to={link.to} end={link.end}
              className={({ isActive }) => isActive ? 'active' : ''}
              onClick={() => setMobileOpen(false)}>
              {link.icon} {link.label}
            </NavLink>
          ))}
        </nav>
        <div className="sidebar-footer">
          <div className="sidebar-user">
            <div className="sidebar-user-avatar">{user?.name?.[0]?.toUpperCase()}</div>
            <div className="sidebar-user-info">
              <div className="sidebar-user-name">{user?.name}</div>
              <div className="sidebar-user-role">{user?.role}</div>
            </div>
          </div>
          <button onClick={handleLogout} className="btn btn-sm"
            style={{ width: '100%', background: 'rgba(255,255,255,0.1)', color: 'white', border: '1px solid rgba(255,255,255,0.2)' }}>
            <FiLogOut /> Logout
          </button>
        </div>
      </aside>
    </>
  );
}
