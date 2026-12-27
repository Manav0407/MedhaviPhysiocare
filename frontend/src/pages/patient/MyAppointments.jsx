import { useEffect, useState } from 'react';
import Sidebar from '../../components/Sidebar';
import { getMyAppointments, cancelAppointment } from '../../services/api';
import { format } from 'date-fns';
import toast from 'react-hot-toast';

export default function MyAppointments() {
  const [appointments, setAppointments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('all');
  const [cancelling, setCancelling] = useState(null);
  const [cancelTarget, setCancelTarget] = useState(null);
  const [cancellationReason, setCancellationReason] = useState('');
  const [error, setError] = useState('');

  const load = () => {
    setError('');
    getMyAppointments()
      .then(({ data }) => setAppointments(data))
      .catch(err => setError(err.response?.data?.message || 'Failed to load appointments'))
      .finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, []);

  const handleCancel = async (id) => {
    setCancelling(id);
    try {
      await cancelAppointment(id, { cancellationReason: cancellationReason.trim() });
      toast.success('Appointment cancelled');
      setCancelTarget(null);
      setCancellationReason('');
      load();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to cancel');
    } finally {
      setCancelling(null);
    }
  };

  const filtered = filter === 'all' ? appointments : appointments.filter(a => a.status === filter);

  return (
    <div className="dashboard-layout">
      <Sidebar />
      <main className="main-content">
        <div className="page-header">
          <div>
            <h1 className="page-title">My Appointments</h1>
            <div className="page-subtitle">{appointments.length} total appointment(s)</div>
          </div>
        </div>
        <div className="page-body">
          {/* Filter tabs */}
          <div className="my-appointment-filters">
            {['all', 'pending', 'confirmed', 'completed', 'cancelled'].map(f => (
              <button key={f} onClick={() => setFilter(f)}
                className="btn btn-sm"
                style={{
                  background: filter === f ? '#0e7490' : 'white',
                  color: filter === f ? 'white' : '#475569',
                  border: '1px solid #e2e8f0',
                  textTransform: 'capitalize',
                }}>
                {f} ({f === 'all' ? appointments.length : appointments.filter(a => a.status === f).length})
              </button>
            ))}
          </div>

          {loading && <div style={{ color: '#64748b' }}>Loading...</div>}
          {!loading && error && <div className="card status-message error" role="alert">{error}</div>}

          {!loading && filtered.length === 0 && (
            <div className="card" style={{ textAlign: 'center', padding: '48px 24px' }}>
              <div style={{ fontSize: '3rem', marginBottom: 12 }}>📭</div>
              <div style={{ color: '#64748b' }}>No appointments found.</div>
            </div>
          )}

          <div className="my-appointments-list">
            {filtered.map(appt => {
              const dateObj = new Date(appt.date);
              const canCancel =
                ['pending', 'confirmed'].includes(appt.status) &&
                appt.isUpcoming !== false;
              return (
                <article key={appt._id} className="appointment-card">
                  <div className="appt-date-box">
                    <div className="appt-day">{format(dateObj, 'd')}</div>
                    <div className="appt-month">{format(dateObj, 'MMM')}</div>
                    <div className="appt-year">{format(dateObj, 'yyyy')}</div>
                  </div>
                  <div className="appt-info">
                    <div className="appt-time">{appt.startTime} – {appt.endTime}</div>
                    {appt.reason && <div className="appt-reason"><span>Reason</span>{appt.reason}</div>}
                    {appt.cancellationReason && (
                      <div className="appt-cancellation">
                        <span>Cancellation note</span>{appt.cancellationReason}
                      </div>
                    )}
                  </div>
                  <div className="appt-actions">
                    <span className={`badge badge-${appt.status}`}>{appt.status}</span>
                    {canCancel && (
                      <button className="btn btn-sm btn-danger" onClick={() => { setCancelTarget(appt); setCancellationReason(''); }}
                        disabled={cancelling === appt._id}>
                        {cancelling === appt._id ? 'Cancelling...' : 'Cancel'}
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      </main>
      {cancelTarget && (
        <div className="modal-overlay" onClick={() => !cancelling && setCancelTarget(null)}>
          <div className="modal" role="dialog" aria-modal="true" aria-labelledby="cancel-appointment-title" onClick={event => event.stopPropagation()}>
            <div className="modal-header">
              <div className="modal-title" id="cancel-appointment-title">Cancel Appointment</div>
              <button className="modal-close" type="button" aria-label="Close" onClick={() => setCancelTarget(null)}>×</button>
            </div>
            <div className="form-group">
              <label htmlFor="cancellation-reason">Reason for cancellation (optional)</label>
              <textarea id="cancellation-reason" rows={4} maxLength={500} value={cancellationReason} onChange={event => setCancellationReason(event.target.value)} placeholder="Let the clinic know why you cannot attend" />
            </div>
            <div className="appointment-cancel-actions">
              <button className="btn" type="button" onClick={() => setCancelTarget(null)} disabled={Boolean(cancelling)}>Keep Appointment</button>
              <button className="btn btn-danger" type="button" onClick={() => handleCancel(cancelTarget._id)} disabled={Boolean(cancelling)}>{cancelling ? 'Cancelling...' : 'Confirm Cancellation'}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
