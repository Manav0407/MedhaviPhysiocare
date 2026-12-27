import { useEffect, useState } from 'react';
import Sidebar from '../../components/Sidebar';
import {
  getAllAppointments,
  updateAppointmentStatus,
  startAppointmentSession,
  endAppointmentSession,
  cancelAppointment,
} from '../../services/api';
import { format } from 'date-fns';
import toast from 'react-hot-toast';
import { Link, useNavigate } from 'react-router-dom';

export default function AllAppointments() {
  const [appointments, setAppointments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('all');
  const [actionId, setActionId] = useState(null);
  const [error, setError] = useState('');
  const navigate = useNavigate();

  const load = () => {
    setError('');
    getAllAppointments()
      .then(({ data }) => setAppointments(data))
      .catch(err => setError(err.response?.data?.message || 'Failed to load appointments'))
      .finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, []);

  const handleStatus = async (id, status) => {
    setActionId(id);
    try {
      await updateAppointmentStatus(id, status);
      toast.success(`Marked as ${status}`);
      load();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed');
    } finally {
      setActionId(null);
    }
  };

  const handleCancel = async (id) => {
    if (!window.confirm('Cancel this appointment?')) return;
    setActionId(id);
    try {
      await cancelAppointment(id, { cancellationReason: 'Cancelled by admin' });
      toast.success('Cancelled');
      load();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed');
    } finally {
      setActionId(null);
    }
  };

  const handleSessionAction = async (appointment, action) => {
    const isStarting = action === 'start';
    if (!window.confirm(`${isStarting ? 'Start' : 'End'} this treatment session now?`)) return;
    setActionId(appointment._id);
    try {
      try {
        if (isStarting) await startAppointmentSession(appointment._id);
        else await endAppointmentSession(appointment._id);
      } catch (err) {
        if (err.response?.status !== 409 || !err.response?.data?.requiresOverride)
          throw err;

        const warnings = err.response.data.warnings || [];
        if (!window.confirm(`Timing warning:\n\n${warnings.join('\n')}\n\nProceed with an override?`))
          return;
        if (isStarting)
          await startAppointmentSession(appointment._id, { overrideUsed: true });
        else
          await endAppointmentSession(appointment._id, { overrideUsed: true });
      }
      toast.success(`Session ${isStarting ? 'started' : 'ended'}`);
      load();
    } catch (err) {
      toast.error(err.response?.data?.message || `Failed to ${action} session`);
    } finally {
      setActionId(null);
    }
  };

  const openPatient = appointment => {
    if (appointment.patient?._id) navigate(`/admin/patients/${appointment.patient._id}`);
  };

  const handleRowKeyDown = (event, appointment) => {
    if (event.target !== event.currentTarget || !['Enter', ' '].includes(event.key)) return;
    event.preventDefault();
    openPatient(appointment);
  };

  const filtered = filter === 'all' ? appointments : appointments.filter(a => a.status === filter);

  return (
    <div className="dashboard-layout">
      <Sidebar />
      <main className="main-content">
        <div className="page-header">
          <div>
            <h1 className="page-title">All Appointments</h1>
            <div className="page-subtitle">{appointments.length} total</div>
          </div>
        </div>
        <div className="page-body">
          {/* Filters */}
          <div className="appointment-filters">
            {['all', 'pending', 'confirmed', 'completed', 'cancelled'].map(f => (
              <button key={f} onClick={() => setFilter(f)} className="btn btn-sm"
                style={{ background: filter === f ? '#0e7490' : 'white', color: filter === f ? 'white' : '#475569', border: '1px solid #e2e8f0', textTransform: 'capitalize' }}>
                {f} ({f === 'all' ? appointments.length : appointments.filter(a => a.status === f).length})
              </button>
            ))}
          </div>

          <div className="table-container appointments-table-container">
            <table className="appointments-table">
              <thead>
                <tr>
                  <th>Patient</th>
                  <th>Date</th>
                  <th>Time</th>
                  <th>Reason</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr><td colSpan={6} className="appointment-table-message" style={{ textAlign: 'center', color: '#64748b' }}>Loading…</td></tr>
                ) : error ? (
                  <tr><td colSpan={6} className="appointment-table-message status-message error" style={{ textAlign: 'center' }}>{error}</td></tr>
                ) : filtered.length === 0 ? (
                  <tr><td colSpan={6} className="appointment-table-message" style={{ textAlign: 'center', color: '#64748b' }}>No appointments found.</td></tr>
                ) : filtered.map(a => (
                  <tr
                    key={a._id}
                    className="appointment-clickable-row"
                    tabIndex={a.patient?._id ? 0 : undefined}
                    role={a.patient?._id ? 'link' : undefined}
                    aria-label={a.patient?._id ? `View ${a.patient.name}'s details` : undefined}
                    onClick={event => {
                      if (event.target.closest('button, a')) return;
                      openPatient(a);
                    }}
                    onKeyDown={event => handleRowKeyDown(event, a)}
                  >
                    <td className="appointment-patient">
                      <div style={{ fontWeight: 600 }}>{a.patient?.name}</div>
                      <div style={{ color: '#64748b', fontSize: '0.8rem' }}>{a.patient?.phone}</div>
                    </td>
                    <td className="appointment-date" data-label="Date">{format(new Date(a.date), 'd MMM yyyy')}</td>
                    <td className="appointment-time" data-label="Time">
                      <div>{a.startTime} – {a.endTime}</div>
                      {a.actualSessionStartedAt && (
                        <div style={{ color: '#64748b', fontSize: '0.75rem', marginTop: 3 }}>
                          Actual: {format(new Date(a.actualSessionStartedAt), 'h:mm a')}
                          {a.actualSessionEndedAt && ` – ${format(new Date(a.actualSessionEndedAt), 'h:mm a')}`}
                        </div>
                      )}
                    </td>
                    <td className="appointment-reason" data-label="Reason" style={{ color: '#64748b' }}>
                      <div className="appointment-reason-content">{a.reason || '—'}</div>
                    </td>
                    <td className="appointment-status"><span className={`badge badge-${a.status}`}>{a.status}</span></td>
                    <td className="appointment-actions-cell">
                      <div className="appointment-actions">
                        {a.status === 'pending' && (
                          <button className="btn btn-sm btn-success" onClick={() => handleStatus(a._id, 'confirmed')} disabled={actionId === a._id}>Confirm</button>
                        )}
                        {a.status === 'confirmed' && !a.actualSessionStartedAt && (
                          <button className="btn btn-sm btn-success" onClick={() => handleSessionAction(a, 'start')} disabled={actionId === a._id}>
                            Start Session
                          </button>
                        )}
                        {a.status === 'confirmed' && a.actualSessionStartedAt && !a.actualSessionEndedAt && (
                          <button className="btn btn-sm btn-danger" onClick={() => handleSessionAction(a, 'end')} disabled={actionId === a._id}>
                            End Session
                          </button>
                        )}
                        {a.status === 'confirmed' && a.actualSessionEndedAt && (
                          <Link
                            to={`/admin/patients/${a.patient?._id}?completeAppointment=${a._id}`}
                            className="btn btn-sm btn-primary"
                          >
                            Add Notes & Complete
                          </Link>
                        )}
                        {['pending', 'confirmed'].includes(a.status) && !a.actualSessionStartedAt && (
                          <button className="btn btn-sm btn-danger" onClick={() => handleCancel(a._id)} disabled={actionId === a._id}>Cancel</button>
                        )}
                        {!['pending', 'confirmed'].includes(a.status) && (
                          <span className="appointment-no-action">No action needed</span>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </main>
    </div>
  );
}
