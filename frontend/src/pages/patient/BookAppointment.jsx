import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Sidebar from '../../components/Sidebar';
import { getSlotsByDate, bookAppointment } from '../../services/api';
import { format, addDays, startOfToday } from 'date-fns';
import toast from 'react-hot-toast';

export default function BookAppointment() {
  const [selectedDate, setSelectedDate] = useState('');
  const [slots, setSlots] = useState([]);
  const [selectedSlot, setSelectedSlot] = useState(null);
  const [reason, setReason] = useState('');
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [booking, setBooking] = useState(false);
  const navigate = useNavigate();

  const loadSlots = async date => {
    const { data } = await getSlotsByDate(date);
    setSlots(data);
  };

  const handleDateChange = async (e) => {
    const date = e.target.value;
    setSelectedDate(date);
    setSelectedSlot(null);
    setSlots([]);
    if (!date) return;
    setLoadingSlots(true);
    try {
      await loadSlots(date);
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to load slots');
    } finally {
      setLoadingSlots(false);
    }
  };

  const handleBook = async () => {
    if (!selectedSlot) return toast.error('Please select a time slot');
    setBooking(true);
    try {
      await bookAppointment({ slotId: selectedSlot._id, reason });
      toast.success('Appointment booked successfully!');
      navigate('/patient/appointments');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Booking failed');
      if (err.response?.status === 409) {
        setSelectedSlot(null);
        await loadSlots(selectedDate).catch(() => {});
      }
    } finally {
      setBooking(false);
    }
  };

  const today = format(startOfToday(), 'yyyy-MM-dd');
  const maxDate = format(addDays(startOfToday(), 60), 'yyyy-MM-dd');

  const availableSlots = slots.filter(s => !s.isBooked && !s.isBlocked && !s.isPast);
  const bookedSlots = slots.filter(s => s.isBooked);
  const blockedSlots = slots.filter(s => s.isBlocked && !s.isBooked);
  const pastSlots = slots.filter(s => s.isPast && !s.isBooked && !s.isBlocked);

  return (
    <div className="dashboard-layout">
      <Sidebar />
      <main className="main-content">
        <div className="page-header">
          <div>
            <h1 className="page-title">Book Appointment</h1>
            <div className="page-subtitle">Choose a date and an available 30-minute time slot</div>
          </div>
        </div>
        <div className="page-body">
          <div className="booking-layout">
            {/* Date & Slot picker */}
            <div className="card">
              <div className="form-group">
                <label htmlFor="appointment-date">Select Date</label>
                <input id="appointment-date" type="date" value={selectedDate} onChange={handleDateChange} min={today} max={maxDate} />
              </div>

              {loadingSlots && <div style={{ color: '#64748b', padding: '20px 0' }}>Loading slots...</div>}

              {selectedDate && !loadingSlots && slots.length === 0 && (
                <div style={{ color: '#64748b', padding: '20px 0' }}>No slots available for this date.</div>
              )}

              {availableSlots.length > 0 && (
                <>
                  <div style={{ marginBottom: 12, fontWeight: 600, color: '#1e293b' }}>
                    Available Slots ({availableSlots.length})
                  </div>
                  <div className="slot-grid">
                    {availableSlots.map(slot => (
                      <button type="button" key={slot._id}
                        className={`slot-card available ${selectedSlot?._id === slot._id ? 'selected' : ''}`}
                        onClick={() => setSelectedSlot(slot)}
                        aria-pressed={selectedSlot?._id === slot._id}>
                        <div style={{ fontWeight: 700 }}>{slot.startTime}</div>
                        <div style={{ fontSize: '0.75rem', marginTop: 2 }}>{slot.endTime}</div>
                      </button>
                    ))}
                  </div>
                </>
              )}

              {bookedSlots.length > 0 && (
                <>
                  <div style={{ margin: '20px 0 12px', fontWeight: 600, color: '#dc2626' }}>
                    Booked Slots ({bookedSlots.length})
                  </div>
                  <div className="slot-grid">
                    {bookedSlots.map(slot => (
                      <div key={slot._id} className="slot-card booked">
                        <div style={{ fontWeight: 700 }}>{slot.startTime}</div>
                        <div style={{ fontSize: '0.75rem', marginTop: 2 }}>{slot.endTime} · Booked</div>
                      </div>
                    ))}
                  </div>
                </>
              )}

              {blockedSlots.length > 0 && (
                <>
                  <div style={{ margin: '20px 0 12px', fontWeight: 600, color: '#64748b' }}>
                    Unavailable Slots
                  </div>
                  <div className="slot-grid">
                    {blockedSlots.map(slot => (
                      <div key={slot._id} className="slot-card blocked">
                        <div style={{ fontWeight: 700 }}>{slot.startTime}</div>
                        <div style={{ fontSize: '0.75rem', marginTop: 2 }}>{slot.endTime} · N/A</div>
                      </div>
                    ))}
                  </div>
                </>
              )}

              {pastSlots.length > 0 && (
                <>
                  <div style={{ margin: '20px 0 12px', fontWeight: 600, color: '#64748b' }}>
                    Past Slots
                  </div>
                  <div className="slot-grid">
                    {pastSlots.map(slot => (
                      <div key={slot._id} className="slot-card blocked">
                        <div style={{ fontWeight: 700 }}>{slot.startTime}</div>
                        <div style={{ fontSize: '0.75rem', marginTop: 2 }}>{slot.endTime} · Passed</div>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </div>

            {/* Booking summary */}
            <div className="card" style={{ position: 'sticky', top: 20 }}>
              <div className="card-header">
                <div className="card-title">Booking Summary</div>
              </div>
              {selectedSlot ? (
                <>
                  <div style={{ background: '#f0f9ff', border: '1px solid #bae6fd', borderRadius: 8, padding: 16, marginBottom: 16 }}>
                    <div style={{ fontWeight: 700, color: '#0369a1' }}>📅 {format(new Date(selectedDate), 'EEEE, d MMMM yyyy')}</div>
                    <div style={{ color: '#0369a1', marginTop: 4 }}>🕐 {selectedSlot.startTime} – {selectedSlot.endTime}</div>
                  </div>
                  <div className="form-group">
                    <label htmlFor="appointment-reason">Reason for Visit (optional)</label>
                    <textarea id="appointment-reason" maxLength={100} placeholder="Describe your symptoms or reason..." value={reason} onChange={e => setReason(e.target.value)} rows={3} />
                    <div style={{ color: '#64748b', fontSize: '0.75rem', textAlign: 'right', marginTop: 4 }}>
                      {reason.length}/100 characters
                    </div>
                  </div>
                  <button className="btn btn-primary" style={{ width: '100%', justifyContent: 'center', padding: 12 }}
                    onClick={handleBook} disabled={booking}>
                    {booking ? 'Booking...' : 'Confirm Booking'}
                  </button>
                </>
              ) : (
                <div style={{ color: '#64748b', textAlign: 'center', padding: '24px 0' }}>
                  <div style={{ fontSize: '2.5rem', marginBottom: 8 }}>📅</div>
                  Select a date and click an available time slot to book.
                </div>
              )}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
