import { useEffect, useState } from 'react';
import Sidebar from '../../components/Sidebar';
import { getMyBills } from '../../services/api';
import { format } from 'date-fns';
import toast from 'react-hot-toast';
import { FiChevronRight, FiFileText, FiX } from 'react-icons/fi';

const PAY_STATUS_COLORS = { pending: '#f59e0b', paid: '#10b981', partial: '#3b82f6' };
const PAY_STATUS_BG = { pending: '#fef3c7', paid: '#d1fae5', partial: '#dbeafe' };

export default function MyBills() {
  const [bills, setBills] = useState([]);
  const [loading, setLoading] = useState(true);
  const [viewBill, setViewBill] = useState(null);

  useEffect(() => {
    getMyBills()
      .then(({ data }) => setBills(data))
      .catch(() => toast.error('Failed to load bills'))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="dashboard-layout">
      <Sidebar />
      <main className="main-content">
        <div className="page-header">
          <div>
            <h1 className="page-title">My Bills</h1>
            <div className="page-subtitle">Your uploaded bill images</div>
          </div>
        </div>

        <div className="page-body">
          {loading ? (
            <div className="patient-bill-state">Loading your bills...</div>
          ) : bills.length === 0 ? (
            <div className="card patient-bill-empty">
              <div className="patient-bill-empty-icon"><FiFileText aria-hidden="true" /></div>
              <h2>No bills available yet</h2>
              <p>Your bill images will appear here when the clinic uploads them.</p>
            </div>
          ) : (
            <div className="patient-bill-list">
              {bills.map(bill => (
                <button type="button" key={bill._id} className="card clickable-card patient-bill-card" onClick={() => setViewBill(bill)}>
                  <div className="patient-bill-card-main">
                    <div className="patient-bill-card-copy">
                      <div className="patient-bill-session">
                        Session on {bill.appointment?.date ? format(new Date(bill.appointment.date), 'dd MMM yyyy') : '—'}
                        {bill.appointment?.startTime ? ` at ${bill.appointment.startTime}` : ''}
                      </div>
                      {!bill.billImage && bill.sessionSummary && (
                        <div className="patient-bill-summary">{bill.sessionSummary}</div>
                      )}
                      <div className="patient-bill-meta">
                        {bill.billImage ? 'View uploaded bill image' : 'Previous bill · View legacy details'}
                      </div>
                    </div>
                  </div>
                  <div className="patient-bill-card-footer">
                    <span>{bill.billImage ? 'View bill image' : 'View previous bill'}</span>
                    <FiChevronRight aria-hidden="true" />
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      </main>

      {viewBill?.billImage
        ? <BillImageModal bill={viewBill} onClose={() => setViewBill(null)} />
        : viewBill && <BillDetailModal bill={viewBill} onClose={() => setViewBill(null)} />}
    </div>
  );
}

function BillDetailModal({ bill, onClose }) {
  const apt = bill.appointment;
  const svcItems = bill.lineItems?.filter(i => !i.equipment) || [];
  const eqItems = bill.lineItems?.filter(i => i.equipment) || [];
  const svcTotal = svcItems.reduce((s, i) => s + i.total, 0);
  const eqTotal = eqItems.reduce((s, i) => s + i.total, 0);
  return (
    <div className="billing-modal-overlay" style={modalOverlay}>
      <div className="billing-modal patient-bill-modal" style={modalBox} role="dialog" aria-modal="true" aria-labelledby="bill-detail-title">
        <div className="billing-modal-header" style={modalHeader}>
          <h3 id="bill-detail-title" style={{ margin: 0, fontSize: 18 }}>Session Receipt</h3>
          <button onClick={onClose} style={closeBtn} aria-label="Close receipt"><FiX /></button>
        </div>
        <div className="billing-receipt-body" style={{ padding: '20px 24px', maxHeight: '80vh', overflowY: 'auto' }}>
          {/* Clinic header */}
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 20, flexWrap: 'wrap', gap: 12 }}>
            <div>
              <div style={{ fontSize: 22, fontWeight: 800, color: '#0e7490' }}>PhysioCare</div>
              <div style={{ fontSize: 13, color: '#64748b' }}>Session Invoice / Receipt</div>
            </div>
            <div style={{ textAlign: 'right' }}>
              <div style={{ fontWeight: 600 }}>{apt?.date ? format(new Date(apt.date), 'dd MMM yyyy') : '—'}</div>
              {apt?.startTime && <div style={{ fontSize: 13, color: '#64748b' }}>{apt.startTime} – {apt.endTime}</div>}
            </div>
          </div>

          {/* Session summary */}
          {bill.sessionSummary && (
            <div style={{ background: '#f0f9ff', borderRadius: 8, padding: '12px 16px', marginBottom: 16, borderLeft: '3px solid #0e7490' }}>
              <div style={{ fontSize: 12, fontWeight: 600, color: '#0e7490', marginBottom: 4 }}>SESSION SUMMARY</div>
              <div style={{ fontSize: 14, color: '#374151', lineHeight: 1.6 }}>{bill.sessionSummary}</div>
            </div>
          )}

          {/* Session Fees */}
          {svcItems.length > 0 && (
            <div style={{ marginBottom: 16 }}>
              <div style={{ fontWeight: 700, fontSize: 13, color: '#0e7490', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 8, paddingBottom: 4, borderBottom: '2px solid #e0f2fe' }}>
                Session Fees
              </div>
              <table className="billing-receipt-table" style={{ width: '100%', borderCollapse: 'collapse' }}>
                <thead>
                  <tr style={{ background: '#f0f9ff' }}>
                    <th style={thStyle}>Description</th>
                    <th style={{ ...thStyle, textAlign: 'right' }}>Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {svcItems.map((item, idx) => (
                    <tr key={idx} style={{ borderBottom: '1px solid #f1f5f9' }}>
                      <td style={tdStyle}>{item.description}</td>
                      <td style={{ ...tdStyle, textAlign: 'right', fontWeight: 600 }}>₹{item.total?.toLocaleString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <div style={{ textAlign: 'right', fontSize: 13, color: '#0e7490', fontWeight: 600, marginTop: 4 }}>
                Subtotal: ₹{svcTotal.toLocaleString()}
              </div>
            </div>
          )}

          {/* Equipment Charges */}
          {eqItems.length > 0 && (
            <div style={{ marginBottom: 16 }}>
              <div style={{ fontWeight: 700, fontSize: 13, color: '#16a34a', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 8, paddingBottom: 4, borderBottom: '2px solid #dcfce7' }}>
                Equipment Charges
              </div>
              <table className="billing-receipt-table" style={{ width: '100%', borderCollapse: 'collapse' }}>
                <thead>
                  <tr style={{ background: '#f0fdf4' }}>
                    <th style={thStyle}>Equipment</th>
                    <th style={{ ...thStyle, textAlign: 'center' }}>Qty</th>
                    <th style={{ ...thStyle, textAlign: 'right' }}>Unit Price</th>
                    <th style={{ ...thStyle, textAlign: 'right' }}>Total</th>
                  </tr>
                </thead>
                <tbody>
                  {eqItems.map((item, idx) => (
                    <tr key={idx} style={{ borderBottom: '1px solid #f1f5f9' }}>
                      <td style={tdStyle}>
                        <span style={{ background: '#dcfce7', color: '#15803d', padding: '2px 8px', borderRadius: 12, fontSize: 12 }}>
                          {item.equipment?.productName || item.description}
                        </span>
                      </td>
                      <td style={{ ...tdStyle, textAlign: 'center' }}>{item.quantity}</td>
                      <td style={{ ...tdStyle, textAlign: 'right' }}>₹{item.unitPrice?.toLocaleString()}</td>
                      <td style={{ ...tdStyle, textAlign: 'right', fontWeight: 600 }}>₹{item.total?.toLocaleString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <div style={{ textAlign: 'right', fontSize: 13, color: '#16a34a', fontWeight: 600, marginTop: 4 }}>
                Subtotal: ₹{eqTotal.toLocaleString()}
              </div>
            </div>
          )}

          {/* Grand Total */}
          <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
            <div style={{ minWidth: 220, borderTop: '2px solid #e2e8f0', paddingTop: 12 }}>
              {bill.paidAmount > 0 && bill.paymentStatus !== 'paid' && (
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
                  <span style={{ color: '#10b981' }}>Paid</span>
                  <span style={{ color: '#10b981' }}>- ₹{bill.paidAmount?.toLocaleString()}</span>
                </div>
              )}
              <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 700, fontSize: 18, color: '#0e7490' }}>
                <span>{bill.paymentStatus === 'paid' ? 'Total Paid' : 'Amount Due'}</span>
                <span>₹{bill.paymentStatus === 'paid' ? bill.totalAmount?.toLocaleString() : (bill.totalAmount - (bill.paidAmount || 0)).toLocaleString()}</span>
              </div>
            </div>
          </div>

          {/* Payment status badge */}
          <div style={{ marginTop: 20, padding: '14px 16px', background: PAY_STATUS_BG[bill.paymentStatus], borderRadius: 10, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <div style={{ fontSize: 12, fontWeight: 600, color: '#64748b', marginBottom: 2 }}>PAYMENT STATUS</div>
              <span style={{ fontWeight: 700, fontSize: 15, textTransform: 'capitalize', color: PAY_STATUS_COLORS[bill.paymentStatus] }}>
                {bill.paymentStatus}
              </span>
              {bill.paymentMethod && <span style={{ fontSize: 13, color: '#64748b', marginLeft: 8 }}>via {bill.paymentMethod.replace('_', ' ')}</span>}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function BillImageModal({ bill, onClose }) {
  return (
    <div className="billing-modal-overlay" style={modalOverlay}>
      <div className="billing-modal patient-bill-modal" style={modalBox} role="dialog" aria-modal="true" aria-labelledby="bill-image-title">
        <div className="billing-modal-header" style={modalHeader}>
          <div>
            <h3 id="bill-image-title" style={{ margin: 0, fontSize: 18 }}>Bill image</h3>
            <div style={{ color: '#64748b', fontSize: 13, marginTop: 4 }}>
              {bill.appointment?.date ? format(new Date(bill.appointment.date), 'dd MMM yyyy') : 'Session date unavailable'}
            </div>
          </div>
          <button onClick={onClose} style={closeBtn} aria-label="Close bill image"><FiX /></button>
        </div>
        <div style={{ padding: 16, maxHeight: '80vh', overflow: 'auto', textAlign: 'center' }}>
          <a href={bill.billImage.url} target="_blank" rel="noopener noreferrer">
            <img
              src={bill.billImage.url}
              alt="Uploaded bill"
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
  background: 'white', borderRadius: 16, width: '100%', maxWidth: 600,
  boxShadow: '0 20px 60px rgba(0,0,0,0.2)',
};
const modalHeader = {
  display: 'flex', justifyContent: 'space-between', alignItems: 'center',
  padding: '16px 24px', borderBottom: '1px solid #e2e8f0',
};
const closeBtn = { background: 'none', border: 'none', fontSize: 20, cursor: 'pointer', color: '#94a3b8' };
const thStyle = {
  padding: '8px 12px', textAlign: 'left', fontSize: 12, fontWeight: 600,
  color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.05em',
};
const tdStyle = { padding: '10px 12px', fontSize: 14, color: '#374151' };
