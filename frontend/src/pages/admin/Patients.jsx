import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import Sidebar from '../../components/Sidebar';
import { getAllPatients } from '../../services/api';
import { format } from 'date-fns';

export default function Patients() {
  const [patients, setPatients] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    getAllPatients()
      .then(({ data }) => setPatients(data))
      .catch(err => setError(err.response?.data?.message || 'Failed to load patients'))
      .finally(() => setLoading(false));
  }, []);

  const filtered = patients.filter(p =>
    p.name.toLowerCase().includes(search.toLowerCase()) ||
    p.email.toLowerCase().includes(search.toLowerCase()) ||
    (p.phone || '').includes(search)
  );

  return (
    <div className="dashboard-layout">
      <Sidebar />
      <main className="main-content">
        <div className="page-header">
          <div>
            <h1 className="page-title">Patients</h1>
            <div className="page-subtitle">{patients.length} registered patient(s)</div>
          </div>
        </div>
        <div className="page-body">
          <div className="patient-search">
            <input
              aria-label="Search patients"
              placeholder="Search by name, email or phone..."
              value={search}
              onChange={e => setSearch(e.target.value)}
              style={{ width: '100%', maxWidth: 400, padding: '10px 14px', border: '1.5px solid #e2e8f0', borderRadius: 8, fontSize: '0.9rem' }}
            />
          </div>

          <div className="table-container patients-table-container">
            <table className="patients-table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Email</th>
                  <th>Phone</th>
                  <th>Gender</th>
                  <th>Joined</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr className="patient-table-state"><td colSpan={7} style={{ textAlign: 'center', color: '#64748b' }}>Loading...</td></tr>
                ) : error ? (
                  <tr className="patient-table-state"><td colSpan={7} className="status-message error" style={{ textAlign: 'center' }}>{error}</td></tr>
                ) : filtered.length === 0 ? (
                  <tr className="patient-table-state"><td colSpan={7} style={{ textAlign: 'center', color: '#64748b' }}>No patients found.</td></tr>
                ) : filtered.map(p => (
                  <tr key={p._id} className="patient-row">
                    <td className="patient-name">
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        <div style={{ width: 34, height: 34, borderRadius: '50%', background: '#e0f2fe', color: '#0e7490', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700, fontSize: '0.9rem', flexShrink: 0 }}>
                          {p.name[0].toUpperCase()}
                        </div>
                        <span style={{ fontWeight: 600 }}>{p.name}</span>
                      </div>
                    </td>
                    <td className="patient-email" data-label="Email" style={{ color: '#64748b' }}>{p.email}</td>
                    <td className="patient-phone" data-label="Phone" style={{ color: '#64748b' }}>{p.phone || '—'}</td>
                    <td className="patient-gender" data-label="Gender" style={{ textTransform: 'capitalize', color: '#64748b' }}>{p.gender || '—'}</td>
                    <td className="patient-joined" data-label="Joined" style={{ color: '#64748b' }}>{format(new Date(p.createdAt), 'd MMM yyyy')}</td>
                    <td className="patient-status">
                      <span style={{ display: 'inline-flex', alignItems: 'center', padding: '3px 10px', borderRadius: 20, fontSize: '0.75rem', fontWeight: 600, background: p.isActive ? '#dcfce7' : '#fee2e2', color: p.isActive ? '#166534' : '#991b1b' }}>
                        {p.isActive ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    <td className="patient-action">
                      <Link to={`/admin/patients/${p._id}`} className="btn btn-sm btn-outline">View</Link>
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
