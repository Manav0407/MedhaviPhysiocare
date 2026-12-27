import { useEffect, useState } from 'react';
import Sidebar from '../../components/Sidebar';
import { getMyAppointments } from '../../services/api';
import { format } from 'date-fns';
import { FiClock } from 'react-icons/fi';

export default function PatientHistory() {
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    getMyAppointments().then(({ data }) => {
      const completed = data.filter(a => a.status === 'completed');
      setHistory(completed);
    }).catch(err => setError(err.response?.data?.message || 'Failed to load treatment history'))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="dashboard-layout">
      <Sidebar />
      <main className="main-content">
        <div className="page-header">
          <div>
            <h1 className="page-title">Treatment History</h1>
            <div className="page-subtitle">{history.length} completed session(s)</div>
          </div>
        </div>
        <div className="page-body">
          {loading && <div className="history-state">Loading treatment history...</div>}
          {!loading && error && <div className="card status-message error" role="alert">{error}</div>}

          {!loading && history.length === 0 && (
            <div className="card" style={{ textAlign: 'center', padding: '48px 24px' }}>
              <div style={{ fontSize: '3rem', marginBottom: 12 }}>📋</div>
              <div style={{ color: '#64748b' }}>No completed sessions yet.</div>
            </div>
          )}

          <div className="history-list">
            {history.map(appt => {
              const sessionDate = new Date(appt.date);
              return (
                <article key={appt._id} className="card history-card">
                  <div className="history-card-content">
                    <div className="history-date-box" aria-hidden="true">
                      <div className="history-date-day">{format(sessionDate, 'd')}</div>
                      <div className="history-date-month">{format(sessionDate, 'MMM')}</div>
                      <div className="history-date-year">{format(sessionDate, 'yyyy')}</div>
                    </div>
                    <div className="history-session-copy">
                      <div className="history-session-date">{format(sessionDate, 'EEEE, d MMMM yyyy')}</div>
                      <div className="history-session-time"><FiClock aria-hidden="true" /> Scheduled: {appt.startTime} – {appt.endTime}</div>
                      {appt.actualSessionStartedAt && (
                        <div className="history-session-time">
                          <FiClock aria-hidden="true" /> Actual: {format(new Date(appt.actualSessionStartedAt), 'h:mm a')}
                          {appt.actualSessionEndedAt && ` – ${format(new Date(appt.actualSessionEndedAt), 'h:mm a')}`}
                        </div>
                      )}
                      {appt.reason && <div className="history-reason"><span>Session focus</span>{appt.reason}</div>}
                    </div>
                    <div className="history-card-state">
                      <span className="badge badge-completed">Completed</span>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      </main>
    </div>
  );
}
