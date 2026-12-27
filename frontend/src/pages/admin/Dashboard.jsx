import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import Sidebar from '../../components/Sidebar';
import AdminSecondaryLogin from '../../components/AdminSecondaryLogin';
import { getAllAppointments, getAllPatients } from '../../services/api';
import { format, isToday } from 'date-fns';

export default function AdminDashboard() {
  const [appointments, setAppointments] = useState([]);
  const [patients, setPatients] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    Promise.all([getAllAppointments(), getAllPatients()]).then(([appts, pts]) => {
      setAppointments(appts.data);
      setPatients(pts.data);
    }).catch(err => setError(err.response?.data?.message || 'Failed to load dashboard data'))
      .finally(() => setLoading(false));
  }, []);

  const todayAppts = appointments.filter(a => isToday(new Date(a.date)));
  const pending = appointments.filter(a => a.status === 'pending' && a.isUpcoming !== false);
  const confirmed = appointments.filter(a => a.status === 'confirmed' && a.isUpcoming !== false);
  const completed = appointments.filter(a => a.status === 'completed');

  return (
    <div className="dashboard-layout">
      <Sidebar />
      <main className="main-content">
        <div className="page-header">
          <div>
            <h1 className="page-title">Admin Dashboard</h1>
            <div className="page-subtitle">{format(new Date(), 'EEEE, d MMMM yyyy')}</div>
          </div>
        </div>
        <div className="page-body">
          {error && <div className="card status-message error" role="alert" style={{ marginBottom: 20 }}>{error}</div>}
          <AdminSecondaryLogin />
          {/* Stats */}
          <div className="stats-grid">
            <div className="stat-card">
              <div className="stat-icon teal">📅</div>
              <div><div className="stat-value">{todayAppts.length}</div><div className="stat-label">Today's Appointments</div></div>
            </div>
            <div className="stat-card">
              <div className="stat-icon amber">⏳</div>
              <div><div className="stat-value">{pending.length}</div><div className="stat-label">Pending Requests</div></div>
            </div>
            <div className="stat-card">
              <div className="stat-icon blue">✅</div>
              <div><div className="stat-value">{confirmed.length}</div><div className="stat-label">Confirmed</div></div>
            </div>
            <div className="stat-card">
              <div className="stat-icon green">👥</div>
              <div><div className="stat-value">{patients.length}</div><div className="stat-label">Total Patients</div></div>
            </div>
          </div>

          <div className="dashboard-2col">
            {/* Today's Schedule */}
            <div className="card">
              <div className="card-header">
                <div className="card-title">Today's Schedule</div>
                <Link to="/admin/appointments" className="btn btn-sm btn-outline">View All</Link>
              </div>
              {loading && <div style={{ color: '#64748b' }}>Loading...</div>}
              {!loading && todayAppts.length === 0 && <div style={{ color: '#64748b', padding: '16px 0' }}>No appointments today.</div>}
              {todayAppts.slice(0, 6).map(a => (
                <div key={a._id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '10px 0', borderBottom: '1px solid #E5E0D8' }}>
                  <div>
                    <div style={{ fontWeight: 600 }}>{a.patient?.name}</div>
                    <div style={{ color: '#64748b', fontSize: '0.8rem' }}>{a.startTime} – {a.endTime}</div>
                  </div>
                  <span className={`badge badge-${a.status}`}>{a.status}</span>
                </div>
              ))}
            </div>

            {/* Quick Actions */}
            <div className="card">
              <div className="card-header">
                <div className="card-title">Quick Actions</div>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                {[
                  { to: '/admin/slots', icon: '🕐', title: 'Manage Slots', desc: 'Add or block appointment times' },
                  { to: '/admin/appointments', icon: '📋', title: 'All Appointments', desc: 'View and manage all bookings' },
                  { to: '/admin/patients', icon: '👥', title: 'Patient List', desc: 'View & update patient records' },
                ].map(item => (
                  <Link key={item.to} to={item.to} style={{ textDecoration: 'none' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 14, padding: '12px 14px', border: '1px solid #CCC7BF', borderRadius: 8, transition: 'all 0.2s' }}
                      onMouseEnter={e => { e.currentTarget.style.borderColor = '#809671'; e.currentTarget.style.background = '#F0EBE5'; }}
                      onMouseLeave={e => { e.currentTarget.style.borderColor = '#CCC7BF'; e.currentTarget.style.background = 'white'; }}>
                      <span style={{ fontSize: '1.5rem' }}>{item.icon}</span>
                      <div>
                        <div style={{ fontWeight: 600, color: '#1e293b' }}>{item.title}</div>
                        <div style={{ color: '#64748b', fontSize: '0.8rem' }}>{item.desc}</div>
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          </div>

          {/* Pending approval */}
          {pending.length > 0 && (
            <div className="card pending-requests-card" style={{ marginTop: 24 }}>
              <div className="card-header">
                <div className="card-title">⏳ Pending Requests ({pending.length})</div>
                <Link to="/admin/appointments" className="btn btn-sm btn-primary">Manage</Link>
              </div>
              <div className="table-container">
                <table className="pending-requests-table">
                  <thead><tr><th>Patient</th><th>Date</th><th>Time</th><th>Reason</th></tr></thead>
                  <tbody>
                    {pending.slice(0, 5).map(a => (
                      <tr key={a._id}>
                      <td data-label="Patient" style={{ fontWeight: 600 }}>{a.patient?.name}</td>
                      <td data-label="Date">{format(new Date(a.date), 'd MMM yyyy')}</td>
                      <td data-label="Time">{a.startTime}</td>
                      <td data-label="Reason" className="pending-request-reason" style={{ color: '#64748b' }}>{a.reason || '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
