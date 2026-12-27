import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import Sidebar from '../../components/Sidebar';
import { getMyAppointments } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { format } from 'date-fns';
import { FiCalendar, FiClock, FiCheckCircle, FiAlertCircle } from 'react-icons/fi';

export default function PatientDashboard() {
  const { user } = useAuth();
  const [appointments, setAppointments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    getMyAppointments()
      .then(({ data }) => setAppointments(data))
      .catch(err => setError(err.response?.data?.message || 'Failed to load appointments'))
      .finally(() => setLoading(false));
  }, []);

  const upcoming = appointments
    .filter(a => a.isUpcoming === true || (
      a.isUpcoming === undefined &&
      ['pending', 'confirmed'].includes(a.status)
    ))
    .sort((left, right) => `${left.date.slice(0, 10)}T${left.startTime}`.localeCompare(`${right.date.slice(0, 10)}T${right.startTime}`));
  const completed = appointments.filter(a => a.status === 'completed');
  const cancelled = appointments.filter(a => a.status === 'cancelled');
  const next = upcoming[0];

  return (
    <div className="dashboard-layout">
      <Sidebar />
      <main className="main-content">
        <div className="page-header">
          <div>
            <h1 className="page-title">Welcome back, {user?.name?.split(' ')[0]} 👋</h1>
            <div className="page-subtitle">{format(new Date(), 'EEEE, d MMMM yyyy')}</div>
          </div>
          <Link to="/patient/book" className="btn btn-primary">+ Book Appointment</Link>
        </div>
        <div className="page-body">
          {error && <div className="card status-message error" role="alert" style={{ marginBottom: 20 }}>{error}</div>}
          {loading && <div className="status-message" role="status">Loading dashboard…</div>}
          {/* Stats */}
          <div className="stats-grid">
            <div className="stat-card">
              <div className="stat-icon blue"><FiCalendar /></div>
              <div><div className="stat-value">{upcoming.length}</div><div className="stat-label">Upcoming</div></div>
            </div>
            <div className="stat-card">
              <div className="stat-icon green"><FiCheckCircle /></div>
              <div><div className="stat-value">{completed.length}</div><div className="stat-label">Completed</div></div>
            </div>
            <div className="stat-card">
              <div className="stat-icon amber"><FiAlertCircle /></div>
              <div><div className="stat-value">{cancelled.length}</div><div className="stat-label">Cancelled</div></div>
            </div>
            <div className="stat-card">
              <div className="stat-icon teal"><FiClock /></div>
              <div><div className="stat-value">{appointments.length}</div><div className="stat-label">Total Sessions</div></div>
            </div>
          </div>

          {/* Next appointment */}
          {next && (
            <div className="card" style={{ marginBottom: 28, borderLeft: '4px solid #809671' }}>
              <div className="card-header">
                <div className="card-title">🗓 Next Appointment</div>
                <span className={`badge badge-${next.status}`}>{next.status}</span>
              </div>
              <div className="patient-next-appointment-details">
                <div><div className="patient-next-appointment-label">DATE</div><div className="patient-next-appointment-value">{format(new Date(next.date), 'EEEE, d MMM yyyy')}</div></div>
                <div><div className="patient-next-appointment-label">TIME</div><div className="patient-next-appointment-value">{next.startTime} – {next.endTime}</div></div>
                {next.reason && <div className="patient-next-appointment-reason"><div className="patient-next-appointment-label">REASON</div><div className="patient-next-appointment-value">{next.reason}</div></div>}
              </div>
            </div>
          )}

          {/* Quick Actions */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 16 }}>
            {[
              { to: '/patient/book', icon: '📅', title: 'Book Appointment', desc: 'Find an available slot' },
              { to: '/patient/appointments', icon: '🗓', title: 'My Appointments', desc: 'View upcoming sessions' },
              { to: '/patient/history', icon: '📋', title: 'Treatment History', desc: 'Past notes & progress' },
              { to: '/patient/profile', icon: '👤', title: 'My Profile', desc: 'Update personal details' },
            ].map(item => (
              <Link key={item.to} to={item.to} style={{ textDecoration: 'none' }}>
                <div className="card" style={{ textAlign: 'center', transition: 'all 0.2s', cursor: 'pointer' }}
                  onMouseEnter={e => { e.currentTarget.style.borderColor = '#809671'; e.currentTarget.style.transform = 'translateY(-2px)'; }}
                  onMouseLeave={e => { e.currentTarget.style.borderColor = '#CCC7BF'; e.currentTarget.style.transform = 'none'; }}>
                  <div style={{ fontSize: '2rem', marginBottom: 8 }}>{item.icon}</div>
                  <div style={{ fontWeight: 700, color: '#1e293b' }}>{item.title}</div>
                  <div style={{ color: '#64748b', fontSize: '0.8rem', marginTop: 4 }}>{item.desc}</div>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </main>
    </div>
  );
}
