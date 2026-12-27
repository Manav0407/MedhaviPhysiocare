import { useEffect, useState } from 'react';
import Sidebar from '../../components/Sidebar';
import {
  getAllInventory,
  createInventoryItem,
  updateInventoryItem,
  deleteInventoryItem,
  seedInventory,
} from '../../services/api';

const EQUIPMENT_TYPES = [
  'Exercise Equipment',
  'Electrotherapy',
  'Therapeutic Devices',
  'Assessment Tools',
  'Mobility Aids',
  'Other',
];

const EMPTY_FORM = { productName: '', type: 'Exercise Equipment', quantity: '', cost: '', description: '' };

const statusStyle = (status) => {
  if (status === 'Available') return { background: '#dcfce7', color: '#166534' };
  if (status === 'Low Stock') return { background: '#fef9c3', color: '#854d0e' };
  return { background: '#fee2e2', color: '#991b1b' };
};

const typeColors = {
  'Exercise Equipment': '#e0f2fe',
  'Electrotherapy': '#f3e8ff',
  'Therapeutic Devices': '#fce7f3',
  'Assessment Tools': '#d1fae5',
  'Mobility Aids': '#ffedd5',
  'Other': '#f1f5f9',
};

export default function Inventory() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [filterType, setFilterType] = useState('All');
  const [showModal, setShowModal] = useState(false);
  const [editItem, setEditItem] = useState(null); // null = add mode
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [seeding, setSeeding] = useState(false);
  const [toast, setToast] = useState(null);
  const [error, setError] = useState('');

  const fetchItems = () => {
    setLoading(true);
    setError('');
    getAllInventory()
      .then(({ data }) => setItems(data))
      .catch(e => setError(e.response?.data?.message || 'Failed to load inventory'))
      .finally(() => setLoading(false));
  };

  useEffect(() => { fetchItems(); }, []);

  useEffect(() => {
    if (filterType !== 'All' && !items.some(item => item.type === filterType)) {
      setFilterType('All');
    }
  }, [filterType, items]);

  const showToast = (msg, type = 'success') => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3000);
  };

  const handleSeed = async () => {
    setSeeding(true);
    try {
      const { data } = await seedInventory();
      showToast(data.message);
      fetchItems();
    } catch (e) {
      showToast(e.response?.data?.message || 'Seed failed', 'error');
    } finally {
      setSeeding(false);
    }
  };

  const openAdd = () => { setEditItem(null); setForm(EMPTY_FORM); setShowModal(true); };
  const openEdit = (item) => {
    setEditItem(item);
    setForm({
      productName: item.productName,
      type: item.type,
      quantity: item.quantity,
      cost: item.cost,
      description: item.description || '',
    });
    setShowModal(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = { ...form, quantity: Number(form.quantity), cost: Number(form.cost) };
      if (editItem) {
        await updateInventoryItem(editItem._id, payload);
        showToast('Item updated successfully');
      } else {
        await createInventoryItem(payload);
        showToast('Item added successfully');
      }
      setShowModal(false);
      fetchItems();
    } catch (e) {
      showToast(e.response?.data?.message || 'Save failed', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteInventoryItem(deleteTarget._id);
      showToast('Item deleted');
      setDeleteTarget(null);
      fetchItems();
    } catch (e) {
      showToast(e.response?.data?.message || 'Delete failed', 'error');
    }
  };

  const filtered = items.filter(item => {
    const matchSearch =
      item.productName.toLowerCase().includes(search.toLowerCase()) ||
      item.type.toLowerCase().includes(search.toLowerCase());
    const matchType = filterType === 'All' || item.type === filterType;
    return matchSearch && matchType;
  });
  const typeCounts = items.reduce((counts, item) => {
    counts[item.type] = (counts[item.type] || 0) + 1;
    return counts;
  }, {});
  const availableFilterTypes = EQUIPMENT_TYPES.filter(type => typeCounts[type]);

  // Summary stats
  const totalItems = items.length;
  const totalValue = items.reduce((s, i) => s + i.cost * i.quantity, 0);
  const lowStock = items.filter(i => i.status === 'Low Stock').length;
  const outOfStock = items.filter(i => i.status === 'Out of Stock').length;

  return (
    <div className="dashboard-layout">
      <Sidebar />
      <main className="main-content">
        {/* Toast */}
        {toast && (
          <div className="inventory-toast" role="status" aria-live="polite" style={{
            position: 'fixed', top: 20, right: 20, zIndex: 9999,
            background: toast.type === 'error' ? '#fee2e2' : '#dcfce7',
            color: toast.type === 'error' ? '#991b1b' : '#166534',
            padding: '12px 20px', borderRadius: 10, fontWeight: 600,
            boxShadow: '0 4px 16px rgba(0,0,0,0.12)', fontSize: '0.9rem',
          }}>{toast.msg}</div>
        )}

        <div className="page-header inventory-page-header">
          <div>
            <h1 className="page-title">Inventory Management</h1>
            <div className="page-subtitle">Manage physiotherapy equipment and supplies</div>
          </div>
          <div className="inventory-header-actions">
            <button
              onClick={handleSeed}
              disabled={seeding}
              className="btn btn-sm btn-outline"
            >
              {seeding ? 'Seeding...' : 'Load Sample Data'}
            </button>
            <button
              onClick={openAdd}
              className="btn btn-sm btn-primary"
            >
              + Add Equipment
            </button>
          </div>
        </div>

        <div className="page-body">
          {/* Stats */}
          <div className="inventory-stats">
            {[
              { label: 'Total Items', value: totalItems, color: '#0e7490', bg: '#e0f2fe' },
              { label: 'Total Value', value: `₹${totalValue.toLocaleString()}`, color: '#166534', bg: '#dcfce7' },
              { label: 'Low Stock', value: lowStock, color: '#854d0e', bg: '#fef9c3' },
              { label: 'Out of Stock', value: outOfStock, color: '#991b1b', bg: '#fee2e2' },
            ].map(s => (
              <div key={s.label} className="inventory-stat-card" style={{ background: s.bg }}>
                <div style={{ fontSize: '1.6rem', fontWeight: 700, color: s.color }}>{s.value}</div>
                <div style={{ fontSize: '0.78rem', color: '#64748b', marginTop: 2 }}>{s.label}</div>
              </div>
            ))}
          </div>

          {/* Filters */}
          <div className="inventory-filters">
            <input
              aria-label="Search inventory"
              placeholder="Search by name or type..."
              value={search}
              onChange={e => setSearch(e.target.value)}
              className="inventory-search"
            />
            <select
              aria-label="Filter inventory by equipment type"
              value={filterType}
              onChange={e => setFilterType(e.target.value)}
              className="inventory-type-filter"
            >
              <option value="All">All Types ({items.length})</option>
              {availableFilterTypes.map(type => (
                <option key={type} value={type}>{type} ({typeCounts[type]})</option>
              ))}
            </select>
          </div>

          {/* Table */}
          <div className="table-container inventory-table-container">
            <table className="inventory-table">
              <thead>
                <tr>
                  <th>Product Name</th>
                  <th>Type</th>
                  <th>Quantity</th>
                  <th>Unit Cost</th>
                  <th>Total Value</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr className="inventory-table-state"><td colSpan={7} style={{ textAlign: 'center', color: '#64748b', padding: 32 }}>Loading...</td></tr>
                ) : error ? (
                  <tr className="inventory-table-state"><td colSpan={7} className="status-message error" style={{ textAlign: 'center' }}>{error}</td></tr>
                ) : filtered.length === 0 ? (
                  <tr className="inventory-table-state">
                    <td colSpan={7} style={{ textAlign: 'center', color: '#64748b', padding: 32 }}>
                      {items.length === 0
                        ? 'No equipment found. Click "Load Sample Data" to get started.'
                        : filterType !== 'All'
                          ? `No items found in ${filterType}.`
                          : 'No items match your search.'}
                    </td>
                  </tr>
                ) : filtered.map(item => (
                  <tr key={item._id} className="inventory-row">
                    <td className="inventory-product">
                      <div style={{ fontWeight: 600 }}>{item.productName}</div>
                      {item.description && (
                        <div style={{ fontSize: '0.75rem', color: '#94a3b8', marginTop: 2 }}>
                          {item.description.length > 60 ? item.description.slice(0, 60) + '…' : item.description}
                        </div>
                      )}
                    </td>
                    <td className="inventory-type" data-label="Type">
                      <span style={{
                        display: 'inline-block', padding: '3px 10px', borderRadius: 20,
                        fontSize: '0.75rem', fontWeight: 600,
                        background: typeColors[item.type] || '#f1f5f9', color: '#334155',
                      }}>{item.type}</span>
                    </td>
                    <td className="inventory-quantity" data-label="Quantity" style={{ fontWeight: 600, textAlign: 'center' }}>{item.quantity}</td>
                    <td className="inventory-unit-cost" data-label="Unit Cost" style={{ color: '#334155' }}>₹{item.cost.toLocaleString()}</td>
                    <td className="inventory-total-value" data-label="Total Value" style={{ fontWeight: 600, color: '#0e7490' }}>₹{(item.cost * item.quantity).toLocaleString()}</td>
                    <td className="inventory-status">
                      <span style={{
                        display: 'inline-flex', alignItems: 'center', padding: '3px 10px',
                        borderRadius: 20, fontSize: '0.75rem', fontWeight: 600,
                        ...statusStyle(item.status),
                      }}>{item.status}</span>
                    </td>
                    <td className="inventory-actions-cell">
                      <div className="inventory-actions">
                        <button
                          onClick={() => openEdit(item)}
                          className="btn btn-sm btn-outline"
                        >Edit</button>
                        <button
                          onClick={() => setDeleteTarget(item)}
                          className="btn btn-sm inventory-delete-button"
                        >Delete</button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Add / Edit Modal */}
        {showModal && (
          <div className="modal-overlay">
            <div role="dialog" aria-modal="true" aria-labelledby="inventory-form-title" className="modal inventory-modal">
              <h2 id="inventory-form-title" style={{ margin: '0 0 20px', fontSize: '1.1rem', fontWeight: 700 }}>
                {editItem ? 'Edit Equipment' : 'Add New Equipment'}
              </h2>
              <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                <div>
                  <label style={{ display: 'block', marginBottom: 5, fontSize: '0.85rem', fontWeight: 600, color: '#374151' }}>Product Name *</label>
                  <input
                    required
                    value={form.productName}
                    onChange={e => setForm(f => ({ ...f, productName: e.target.value }))}
                    placeholder="e.g. Resistance Bands Set"
                    style={{ width: '100%', padding: '9px 12px', border: '1.5px solid #e2e8f0', borderRadius: 8, fontSize: '0.875rem', boxSizing: 'border-box' }}
                  />
                </div>
                <div>
                  <label style={{ display: 'block', marginBottom: 5, fontSize: '0.85rem', fontWeight: 600, color: '#374151' }}>Type *</label>
                  <select
                    required
                    value={form.type}
                    onChange={e => setForm(f => ({ ...f, type: e.target.value }))}
                    style={{ width: '100%', padding: '9px 12px', border: '1.5px solid #e2e8f0', borderRadius: 8, fontSize: '0.875rem', background: '#fff' }}
                  >
                    {EQUIPMENT_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
                  </select>
                </div>
                <div className="inventory-form-row">
                  <div>
                    <label style={{ display: 'block', marginBottom: 5, fontSize: '0.85rem', fontWeight: 600, color: '#374151' }}>Quantity *</label>
                    <input
                      required
                      type="number"
                      min="0"
                      value={form.quantity}
                      onChange={e => setForm(f => ({ ...f, quantity: e.target.value }))}
                      placeholder="0"
                      style={{ width: '100%', padding: '9px 12px', border: '1.5px solid #e2e8f0', borderRadius: 8, fontSize: '0.875rem', boxSizing: 'border-box' }}
                    />
                  </div>
                  <div>
                    <label style={{ display: 'block', marginBottom: 5, fontSize: '0.85rem', fontWeight: 600, color: '#374151' }}>Unit Cost (₹) *</label>
                    <input
                      required
                      type="number"
                      min="0"
                      value={form.cost}
                      onChange={e => setForm(f => ({ ...f, cost: e.target.value }))}
                      placeholder="0"
                      style={{ width: '100%', padding: '9px 12px', border: '1.5px solid #e2e8f0', borderRadius: 8, fontSize: '0.875rem', boxSizing: 'border-box' }}
                    />
                  </div>
                </div>
                <div>
                  <label style={{ display: 'block', marginBottom: 5, fontSize: '0.85rem', fontWeight: 600, color: '#374151' }}>Description</label>
                  <textarea
                    value={form.description}
                    onChange={e => setForm(f => ({ ...f, description: e.target.value }))}
                    placeholder="Optional description..."
                    rows={3}
                    style={{ width: '100%', padding: '9px 12px', border: '1.5px solid #e2e8f0', borderRadius: 8, fontSize: '0.875rem', resize: 'vertical', boxSizing: 'border-box' }}
                  />
                </div>
                <div className="inventory-modal-actions">
                  <button
                    type="button"
                    onClick={() => setShowModal(false)}
                    style={{ padding: '9px 20px', borderRadius: 8, border: '1.5px solid #e2e8f0', background: '#fff', color: '#64748b', fontWeight: 600, cursor: 'pointer' }}
                  >Cancel</button>
                  <button
                    type="submit"
                    disabled={saving}
                    style={{ padding: '9px 20px', borderRadius: 8, border: 'none', background: '#0e7490', color: '#fff', fontWeight: 600, cursor: 'pointer' }}
                  >{saving ? 'Saving...' : editItem ? 'Update' : 'Add Item'}</button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Delete Confirm Modal */}
        {deleteTarget && (
          <div className="modal-overlay">
            <div role="alertdialog" aria-modal="true" aria-labelledby="delete-equipment-title" className="modal inventory-delete-modal">
              <div style={{ fontSize: '2rem', marginBottom: 12 }}>🗑️</div>
              <h2 id="delete-equipment-title" style={{ margin: '0 0 8px', fontSize: '1.05rem', fontWeight: 700 }}>Delete Equipment</h2>
              <p style={{ color: '#64748b', margin: '0 0 24px', fontSize: '0.9rem' }}>
                Are you sure you want to delete <strong>{deleteTarget.productName}</strong>? This cannot be undone.
              </p>
              <div className="inventory-modal-actions inventory-delete-actions">
                <button
                  onClick={() => setDeleteTarget(null)}
                  style={{ padding: '9px 22px', borderRadius: 8, border: '1.5px solid #e2e8f0', background: '#fff', color: '#64748b', fontWeight: 600, cursor: 'pointer' }}
                >Cancel</button>
                <button
                  onClick={handleDelete}
                  style={{ padding: '9px 22px', borderRadius: 8, border: 'none', background: '#dc2626', color: '#fff', fontWeight: 600, cursor: 'pointer' }}
                >Delete</button>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
