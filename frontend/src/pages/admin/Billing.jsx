import { useEffect, useState } from 'react';
import Sidebar from '../../components/Sidebar';
import {
  getAllBills, getAllAppointments, uploadBillImage, replaceBillImage, deleteBill,
} from '../../services/api';
import { format } from 'date-fns';
import toast from 'react-hot-toast';
import { FiEye, FiPlus, FiTrash2, FiUpload, FiX } from 'react-icons/fi';

export default function Billing() {
  const [bills, setBills] = useState([]);
  const [appointments, setAppointments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [uploadTarget, setUploadTarget] = useState(undefined);
  const [viewBill, setViewBill] = useState(null);

  const load = async () => {
    setLoading(true);
    try {
      const [billResponse, appointmentResponse] = await Promise.all([
        getAllBills(),
        getAllAppointments(),
      ]);
      setBills(billResponse.data);
      setAppointments(appointmentResponse.data);
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to load bills');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const unbilledAppointments = appointments.filter(appointment =>
    appointment.status === 'completed' &&
    !bills.some(bill =>
      String(bill.appointment?._id || bill.appointment) === String(appointment._id)
    )
  );

  const handleDelete = async bill => {
    if (!window.confirm('Delete this bill?')) return;
    try {
      const { data } = await deleteBill(bill._id);
      if (data.warning) toast.error(data.warning);
      else toast.success('Bill deleted');
      load();
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to delete bill');
    }
  };

  return (
    <div className="dashboard-layout">
      <Sidebar />
      <main className="main-content">
        <div className="page-header">
          <div>
            <h1 className="page-title">Bills</h1>
            <div className="page-subtitle">Upload a bill image for patients to view</div>
          </div>
          <button className="btn btn-primary" onClick={() => setUploadTarget(null)}>
            <FiPlus /> Upload Bill
          </button>
        </div>

        <div className="page-body">
          {loading ? (
            <div role="status" style={{ textAlign: 'center', padding: 40, color: '#94a3b8' }}>Loading bills...</div>
          ) : bills.length === 0 ? (
            <div className="card" style={{ padding: 40, textAlign: 'center', color: '#64748b' }}>
              No bills yet. Upload an image for a completed appointment.
            </div>
          ) : (
            <div className="table-container billing-table-container">
              <table className="billing-table">
                <thead>
                  <tr>
                    <th>Patient</th>
                    <th>Session Date</th>
                    <th>Bill</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {bills.map(bill => (
                    <tr key={bill._id} className="billing-row">
                      <td className="billing-patient">
                        <div style={{ fontWeight: 600 }}>{bill.patient?.name || 'Patient'}</div>
                        <div style={{ fontSize: 12, color: '#64748b' }}>{bill.patient?.email}</div>
                      </td>
                      <td className="billing-date">
                        {bill.appointment?.date
                          ? format(new Date(bill.appointment.date), 'dd MMM yyyy')
                          : '—'}
                      </td>
                      <td>
                        {bill.billImage ? 'Image uploaded' : 'Legacy bill (read-only)'}
                      </td>
                      <td className="billing-actions-cell">
                        <div className="billing-actions">
                          {bill.billImage && (
                            <button
                              className="btn btn-sm"
                              title="View bill image"
                              aria-label={`View bill for ${bill.patient?.name || 'patient'}`}
                              onClick={() => setViewBill(bill)}
                              style={{ padding: '4px 8px', background: '#f1f5f9' }}
                            >
                              <FiEye />
                            </button>
                          )}
                          <button
                            className="btn btn-sm"
                            title={bill.billImage ? 'Replace bill image' : 'Upload bill image'}
                            onClick={() => setUploadTarget(bill)}
                            style={{ padding: '4px 8px', background: '#e0f2fe' }}
                          >
                            <FiUpload />
                          </button>
                          <button
                            className="btn btn-sm"
                            title="Delete bill"
                            aria-label={`Delete bill for ${bill.patient?.name || 'patient'}`}
                            onClick={() => handleDelete(bill)}
                            style={{ padding: '4px 8px', background: '#fee2e2' }}
                          >
                            <FiTrash2 />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </main>

      {uploadTarget !== undefined && (
        <BillImageUploadModal
          bill={uploadTarget}
          appointments={unbilledAppointments}
          onClose={() => setUploadTarget(undefined)}
          onSaved={() => {
            setUploadTarget(undefined);
            load();
          }}
        />
      )}
      {viewBill && <BillImageViewModal bill={viewBill} onClose={() => setViewBill(null)} />}
    </div>
  );
}

function BillImageUploadModal({ bill, appointments, onClose, onSaved }) {
  const [appointmentId, setAppointmentId] = useState('');
  const [file, setFile] = useState(null);
  const [saving, setSaving] = useState(false);

  const handleSubmit = async event => {
    event.preventDefault();
    if (!file) {
      toast.error('Choose an image of the bill to upload');
      return;
    }

    const formData = new FormData();
    formData.append('image', file);
    if (!bill) formData.append('appointmentId', appointmentId);

    setSaving(true);
    try {
      const { data } = bill
        ? await replaceBillImage(bill._id, formData)
        : await uploadBillImage(formData);
      if (data.warning) toast.error(data.warning);
      else toast.success(bill ? 'Bill image replaced' : 'Bill image uploaded');
      onSaved();
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to upload bill image');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="billing-modal-overlay" style={modalOverlay}>
      <div className="billing-modal" style={modalBox} role="dialog" aria-modal="true" aria-labelledby="bill-upload-title">
        <div className="billing-modal-header" style={modalHeader}>
          <h2 id="bill-upload-title" style={{ margin: 0, fontSize: 18 }}>
            {bill?.billImage ? 'Replace bill image' : bill ? 'Upload bill image' : 'Upload new bill'}
          </h2>
          <button type="button" onClick={onClose} style={closeBtn} aria-label="Close upload form"><FiX /></button>
        </div>
        <form onSubmit={handleSubmit} style={{ padding: 24 }}>
          {!bill && (
            <div className="form-group">
              <label htmlFor="bill-appointment">Completed appointment</label>
              <select
                id="bill-appointment"
                value={appointmentId}
                onChange={event => setAppointmentId(event.target.value)}
                required
              >
                <option value="">Select an appointment</option>
                {appointments.map(appointment => (
                  <option value={appointment._id} key={appointment._id}>
                    {appointment.patient?.name} — {appointment.date
                      ? format(new Date(appointment.date), 'dd MMM yyyy')
                      : 'Date unavailable'} {appointment.startTime}
                  </option>
                ))}
              </select>
              {appointments.length === 0 && (
                <small>No completed appointments without a bill are available.</small>
              )}
            </div>
          )}
          {bill && (
            <p style={{ color: '#475569', marginBottom: 16 }}>
              {bill.patient?.name} — {bill.appointment?.date
                ? format(new Date(bill.appointment.date), 'dd MMM yyyy')
                : 'Session date unavailable'}
            </p>
          )}
          <div className="form-group">
            <label htmlFor="bill-image-file">Bill image</label>
            <input
              id="bill-image-file"
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={event => setFile(event.target.files?.[0] || null)}
              required
            />
            <small>JPG, PNG, or WebP; up to 10 MB.</small>
          </div>
          {file && <p aria-live="polite" style={{ color: '#64748b' }}>Selected: {file.name}</p>}
          <div className="billing-form-actions">
            <button type="button" onClick={onClose} className="btn" style={{ background: '#f1f5f9', color: '#475569' }}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={saving || (!bill && appointments.length === 0)}>
              {saving ? 'Uploading...' : bill?.billImage ? 'Replace image' : bill ? 'Upload image' : 'Upload bill'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function BillImageViewModal({ bill, onClose }) {
  return (
    <div className="billing-modal-overlay" style={modalOverlay}>
      <div className="billing-modal" style={{ ...modalBox, maxWidth: 900 }} role="dialog" aria-modal="true" aria-labelledby="bill-image-title">
        <div className="billing-modal-header" style={modalHeader}>
          <div>
            <h2 id="bill-image-title" style={{ margin: 0, fontSize: 18 }}>Bill image</h2>
            <div style={{ color: '#64748b', fontSize: 13, marginTop: 4 }}>
              {bill.patient?.name} — {bill.appointment?.date
                ? format(new Date(bill.appointment.date), 'dd MMM yyyy')
                : 'Session date unavailable'}
            </div>
          </div>
          <button type="button" onClick={onClose} style={closeBtn} aria-label="Close bill image"><FiX /></button>
        </div>
        <div style={{ padding: 16, maxHeight: '80vh', overflow: 'auto', textAlign: 'center' }}>
          <a href={bill.billImage.url} target="_blank" rel="noopener noreferrer">
            <img
              src={bill.billImage.url}
              alt={`Bill for ${bill.patient?.name || 'patient'}`}
              style={{ maxWidth: '100%', maxHeight: '72vh', objectFit: 'contain' }}
            />
          </a>
        </div>
      </div>
    </div>
  );
}

const modalOverlay = {
  position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.45)', display: 'flex',
  alignItems: 'center', justifyContent: 'center', zIndex: 1000, padding: 16,
};
const modalBox = {
  background: 'white', borderRadius: 16, width: '100%', maxWidth: 560,
  boxShadow: '0 20px 60px rgba(0,0,0,0.2)',
};
const modalHeader = {
  display: 'flex', justifyContent: 'space-between', alignItems: 'center',
  padding: '16px 24px', borderBottom: '1px solid #e2e8f0',
};
const closeBtn = { background: 'none', border: 'none', fontSize: 20, cursor: 'pointer', color: '#94a3b8' };
