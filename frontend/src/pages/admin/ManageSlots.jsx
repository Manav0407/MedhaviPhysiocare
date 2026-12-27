import { useState } from 'react';
import Sidebar from '../../components/Sidebar';
import { getAllSlots, createSlots, toggleBlockSlot, deleteSlot } from '../../services/api';
import { format, startOfToday } from 'date-fns';
import toast from 'react-hot-toast';

const SLOT_DURATION_MINUTES = 30;
const CLINIC_START_MINUTES = 8 * 60 + 30;
const CLINIC_END_MINUTES = 20 * 60 + 30;

const formatTime = minutes =>
  `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;

const DEFAULT_SLOTS = Array.from(
  { length: (CLINIC_END_MINUTES - CLINIC_START_MINUTES) / SLOT_DURATION_MINUTES },
  (_, index) => {
    const startMinutes = CLINIC_START_MINUTES + index * SLOT_DURATION_MINUTES;
    return {
      startTime: formatTime(startMinutes),
      endTime: formatTime(startMinutes + SLOT_DURATION_MINUTES),
    };
  }
);

const timeToMinutes = time => {
  const [hours, minutes] = time.split(':').map(Number);
  return hours * 60 + minutes;
};

const slotsOverlap = (first, second) =>
  timeToMinutes(first.startTime) < timeToMinutes(second.endTime) &&
  timeToMinutes(first.endTime) > timeToMinutes(second.startTime);

const hasStartTimePassed = (date, startTime) =>
  new Date(`${date}T${startTime}:00`).getTime() <= Date.now();

export default function ManageSlots() {
  const [selectedDate, setSelectedDate] = useState('');
  const [slots, setSlots] = useState([]);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [selectedTimes, setSelectedTimes] = useState([]);
  const [creating, setCreating] = useState(false);
  const [actionId, setActionId] = useState(null);
  const [loadError, setLoadError] = useState('');

  const loadSlots = async (date) => {
    if (!date) return;
    setLoadingSlots(true);
    setLoadError('');
    try {
      const { data } = await getAllSlots({ date });
      setSlots(data);
    } catch (error) {
      setSlots([]);
      setLoadError(error.response?.data?.message || 'Failed to load slots');
    } finally {
      setLoadingSlots(false);
    }
  };

  const handleDateChange = (e) => {
    setSelectedDate(e.target.value);
    setSelectedTimes([]);
    loadSlots(e.target.value);
  };

  const toggleTime = (time) => {
    setSelectedTimes(prev => prev.includes(time) ? prev.filter(t => t !== time) : [...prev, time]);
  };

  const handleCreate = async () => {
    if (!selectedDate || selectedTimes.length === 0) return toast.error('Select date and at least one time');
    setCreating(true);
    try {
      const slotsPayload = DEFAULT_SLOTS.filter(slot => selectedTimes.includes(slot.startTime));
      const { data } = await createSlots({ date: selectedDate, slots: slotsPayload });
      toast.success(data.message);
      setSelectedTimes([]);
      loadSlots(selectedDate);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to create slots');
    } finally {
      setCreating(false);
    }
  };

  const handleBlock = async (id) => {
    setActionId(id);
    try {
      const { data } = await toggleBlockSlot(id);
      toast.success(data.message);
      loadSlots(selectedDate);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed');
    } finally {
      setActionId(null);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this slot?')) return;
    setActionId(id);
    try {
      await deleteSlot(id);
      toast.success('Slot deleted');
      loadSlots(selectedDate);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed');
    } finally {
      setActionId(null);
    }
  };

  const today = format(startOfToday(), 'yyyy-MM-dd');

  return (
    <div className="dashboard-layout">
      <Sidebar />
      <main className="main-content">
        <div className="page-header">
          <h1 className="page-title">Manage Slots</h1>
        </div>
        <div className="page-body">
          <div className="dashboard-2col" style={{ alignItems: 'start' }}>
            {/* Add Slots */}
            <div className="card">
              <div className="card-header">
                <div className="card-title">Add New Slots</div>
              </div>
              <div className="form-group">
                <label htmlFor="slot-date">Select Date</label>
                <input id="slot-date" type="date" min={today} value={selectedDate} onChange={handleDateChange} />
              </div>
              {selectedDate && (
                <>
                  <div style={{ marginBottom: 4, fontWeight: 600, color: '#1e293b' }}>Pick Time Slots</div>
                  <div style={{ marginBottom: 12, color: '#64748b', fontSize: '0.85rem' }}>Each appointment is 30 minutes (8:30 AM–8:30 PM).</div>
                  <div className="slot-grid" style={{ marginBottom: 20 }}>
                    {DEFAULT_SLOTS.map(slot => {
                      const exists = slots.some(existing => slotsOverlap(slot, existing));
                      const isPast = hasStartTimePassed(selectedDate, slot.startTime);
                      const unavailable = exists || isPast;
                      const sel = selectedTimes.includes(slot.startTime);
                      return (
                        <button type="button" key={slot.startTime}
                          className={`slot-card ${unavailable ? 'blocked' : sel ? 'selected' : 'available'}`}
                          onClick={() => !unavailable && toggleTime(slot.startTime)}
                          disabled={unavailable}
                          aria-pressed={sel}
                          title={isPast ? 'Start time has passed' : exists ? 'Overlaps an existing slot' : '30-minute appointment'}>
                          <div>{slot.startTime}</div>
                          <div style={{ fontSize: '0.75rem', marginTop: 2 }}>to {slot.endTime}</div>
                          {unavailable && <div style={{ fontSize: '0.65rem', marginTop: 2 }}>{isPast ? 'passed' : 'unavailable'}</div>}
                        </button>
                      );
                    })}
                  </div>
                  <button className="btn btn-primary" onClick={handleCreate} disabled={creating || selectedTimes.length === 0}>
                    {creating ? 'Creating...' : `Add ${selectedTimes.length} Slot(s)`}
                  </button>
                </>
              )}
            </div>

            {/* Existing Slots */}
            <div className="card">
              <div className="card-header">
                <div className="card-title">
                  {selectedDate ? `Slots for ${format(new Date(selectedDate), 'd MMM yyyy')}` : 'Select a date'}
                </div>
              </div>
              {loadingSlots && <div style={{ color: '#64748b' }}>Loading...</div>}
              {!loadingSlots && loadError && <div className="status-message error" role="alert">{loadError}</div>}
              {!loadingSlots && selectedDate && slots.length === 0 && <div style={{ color: '#64748b' }}>No slots for this date. Create some!</div>}
              {slots.map(slot => (
                <div key={slot._id} className="manage-slot-row">
                  <div className="manage-slot-main">
                    <div className="manage-slot-time">{slot.startTime} – {slot.endTime}</div>
                    {slot.isBooked && <div className="manage-slot-meta">• Booked by: {slot.bookedBy?.name}</div>}
                    {slot.isBlocked && !slot.isBooked && <div className="manage-slot-meta">• {slot.isAutomaticallyBlocked ? 'Auto-blocked' : 'Blocked'}</div>}
                    {slot.isPast && !slot.isAutomaticallyBlocked && <div className="manage-slot-meta">• Past</div>}
                  </div>
                  {!slot.isBooked && (
                    <div className="manage-slot-actions">
                      <button className="btn btn-sm btn-outline" onClick={() => handleBlock(slot._id)}
                        disabled={actionId === slot._id || slot.isPast || slot.isAutomaticallyBlocked}>
                        {slot.isAutomaticallyBlocked ? 'Auto-blocked' : slot.isBlocked ? 'Unblock' : 'Block'}
                      </button>
                      <button className="btn btn-sm btn-danger" onClick={() => handleDelete(slot._id)} disabled={actionId === slot._id}>Delete</button>
                    </div>
                  )}
                  {slot.isBooked && <span className="badge badge-confirmed manage-slot-status">Booked</span>}
                </div>
              ))}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
