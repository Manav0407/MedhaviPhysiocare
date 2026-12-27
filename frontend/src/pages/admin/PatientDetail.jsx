import { useEffect, useRef, useState } from 'react';
import { useParams, Link, useSearchParams } from 'react-router-dom';
import Sidebar from '../../components/Sidebar';
import {
  getPatientById,
  addNote,
  updatePatient,
  updateNote,
  updateAppointmentStatus,
  cancelAppointment,
  startAppointmentSession,
  endAppointmentSession,
} from '../../services/api';
import { format } from 'date-fns';
import toast from 'react-hot-toast';
import { FiEdit2 } from 'react-icons/fi';

const emptyNote = { sessionNotes: '' };

const getAge = dateOfBirth => {
  if (!dateOfBirth) return null;
  const birthDate = new Date(dateOfBirth);
  if (Number.isNaN(birthDate.getTime()) || birthDate > new Date()) return null;

  const today = new Date();
  let age = today.getFullYear() - birthDate.getUTCFullYear();
  if (
    today.getMonth() < birthDate.getUTCMonth() ||
    (today.getMonth() === birthDate.getUTCMonth() && today.getDate() < birthDate.getUTCDate())
  ) age -= 1;
  return age >= 0 ? age : null;
};

function SessionNotesEditor({ value, onChange, textareaRef, placeholder = 'Enter session notes...' }) {
  const applyFormat = format => {
    const textarea = textareaRef.current;
    if (!textarea) return;
    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const selected = value.slice(start, end);
    let replacement = selected;
    if (format === 'bold') replacement = selected ? `**${selected}**` : '**bold text**';
    if (format === 'bullet') replacement = selected
      ? selected.split('\n').map(line => `• ${line}`).join('\n')
      : '• ';
    if (format === 'subpoint') replacement = selected
      ? selected.split('\n').map(line => `  - ${line}`).join('\n')
      : '  - ';
    onChange(value.slice(0, start) + replacement + value.slice(end));
    requestAnimationFrame(() => {
      textarea.focus();
      textarea.setSelectionRange(start, start + replacement.length);
    });
  };

  return (
    <div className="session-notes-editor">
      <div className="session-notes-toolbar" aria-label="Session notes formatting">
        <button type="button" onClick={() => applyFormat('bold')} title="Bold"><strong>B</strong></button>
        <button type="button" onClick={() => applyFormat('bullet')} title="Add bullet">• Bullet</button>
        <button type="button" onClick={() => applyFormat('subpoint')} title="Add subpoint">- Subpoint</button>
      </div>
      <textarea
        ref={textareaRef}
        rows={8}
        placeholder={placeholder}
        value={value}
        onChange={event => onChange(event.target.value)}
      />
    </div>
  );
}

function SessionNotesText({ value }) {
  if (!value) return null;
  const renderLine = (line, index) => {
    const parts = line.split(/(\*\*[^*]+\*\*)/g).map((part, partIndex) => {
      if (part.startsWith('**') && part.endsWith('**'))
        return <strong key={partIndex}>{part.slice(2, -2)}</strong>;
      return part;
    });
    return <div className="session-notes-line" key={index}>{parts}</div>;
  };
  return <div className="session-notes-text">{value.split('\n').map(renderLine)}</div>;
}

export default function PatientDetail() {
  const { id } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('appointments');
  const [noteModal, setNoteModal] = useState(null); // appointment id
  const [editingNote, setEditingNote] = useState(null);
  const [editingPatient, setEditingPatient] = useState(false);
  const [patientForm, setPatientForm] = useState({
    name: '', phone: '', email: '', occupation: '', dateOfBirth: '', gender: '', address: '', isActive: true,
  });
  const [noteForm, setNoteForm] = useState(emptyNote);
  const addNotesTextareaRef = useRef(null);
  const editNotesTextareaRef = useRef(null);
  const [completionDocuments, setCompletionDocuments] = useState({ potSheet: null, reassessmentSheet: null });
  const [saving, setSaving] = useState(false);
  const [sessionActionId, setSessionActionId] = useState(null);
  const [error, setError] = useState('');

  const load = () => {
    setError('');
    getPatientById(id)
      .then(({ data: d }) => setData(d))
      .catch(err => setError(err.response?.data?.message || 'Failed to load patient'))
      .finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, [id]);

  useEffect(() => {
    const appointmentId = searchParams.get('completeAppointment');
    if (!appointmentId || !data) return;

    const appointment = data.appointments?.find(item => item._id === appointmentId);
    const alreadyHasNotes = data.notes?.some(note =>
      String(note.appointment?._id || note.appointment) === appointmentId
    );

    const canComplete = appointment?.status === 'completed' || appointment?.actualSessionEndedAt;
    if (appointment && canComplete && !alreadyHasNotes) {
      setNoteModal(appointmentId);
      setNoteForm(emptyNote);
    }
    setSearchParams({}, { replace: true });
  }, [data, searchParams, setSearchParams]);

  const handleAddNote = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const formData = new FormData();
      formData.append('appointmentId', noteModal);
      Object.entries(noteForm).forEach(([field, value]) => formData.append(field, value));
      if (completionDocuments.potSheet) formData.append('potSheet', completionDocuments.potSheet);
      if (completionDocuments.reassessmentSheet) formData.append('reassessmentSheet', completionDocuments.reassessmentSheet);
      await addNote(formData);
      toast.success('Note saved & appointment completed');
      setNoteModal(null);
      setNoteForm(emptyNote);
      setCompletionDocuments({ potSheet: null, reassessmentSheet: null });
      load();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to save note');
    } finally {
      setSaving(false);
    }
  };

  const handleSessionAction = async (appointment, action) => {
    const isStarting = action === 'start';
    if (!window.confirm(`${isStarting ? 'Start' : 'End'} this treatment session now?`)) return;
    setSessionActionId(appointment._id);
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
      setSessionActionId(null);
    }
  };

  const handlePendingAction = async (appointment, action) => {
    const isConfirming = action === 'confirm';
    if (!isConfirming && !window.confirm('Cancel this appointment?')) return;
    setSessionActionId(appointment._id);
    try {
      if (isConfirming) await updateAppointmentStatus(appointment._id, 'confirmed');
      else await cancelAppointment(appointment._id, { cancellationReason: 'Cancelled by admin' });
      toast.success(isConfirming ? 'Appointment confirmed' : 'Appointment cancelled');
      load();
    } catch (err) {
      toast.error(err.response?.data?.message || `Failed to ${action} appointment`);
    } finally {
      setSessionActionId(null);
    }
  };

  const openPatientEditor = () => {
    setPatientForm({
      name: data.patient.name || '',
      phone: data.patient.phone || '',
      email: data.patient.email || '',
      occupation: data.patient.occupation || '',
      dateOfBirth: data.patient.dateOfBirth?.slice(0, 10) || '',
      gender: data.patient.gender || '',
      address: data.patient.address || '',
      isActive: data.patient.isActive,
    });
    setEditingPatient(true);
  };

  const handleUpdatePatient = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await updatePatient(id, patientForm);
      toast.success('Patient details updated');
      setEditingPatient(false);
      load();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update patient');
    } finally {
      setSaving(false);
    }
  };

  const openNoteEditor = (note) => {
    setEditingNote(note);
    setNoteForm(Object.fromEntries(Object.keys(emptyNote).map(field => [field, note[field] || ''])));
  };

  const handleUpdateNote = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await updateNote(editingNote._id, noteForm);
      toast.success('Treatment note updated');
      setEditingNote(null);
      setNoteForm(emptyNote);
      load();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update note');
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <div className="dashboard-layout"><Sidebar /><main className="main-content"><div className="page-body">Loading...</div></main></div>;
  if (error || !data) return (
    <div className="dashboard-layout">
      <Sidebar />
      <main className="main-content"><div className="page-body"><div className="card status-message error" role="alert">{error || 'Patient not found'}</div></div></main>
    </div>
  );

  const { patient, appointments, notes } = data || {};
  const patientAge = getAge(patient?.dateOfBirth);
  const notedAppointmentIds = new Set(
    notes?.map(note => String(note.appointment?._id || note.appointment)) || []
  );

  return (
    <div className="dashboard-layout">
      <Sidebar />
      <main className="main-content">
        <div className="page-header">
          <div>
            <div style={{ fontSize: '0.85rem', color: '#64748b', marginBottom: 4 }}>
              <Link to="/admin/patients" style={{ color: '#0e7490' }}>← Patients</Link>
            </div>
            <h1 className="page-title">{patient?.name}</h1>
            <div className="page-subtitle">{patient?.email} · {patient?.phone || 'No phone'}</div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', padding: '4px 14px', borderRadius: 20, fontSize: '0.8rem', fontWeight: 600, background: patient?.isActive ? '#dcfce7' : '#fee2e2', color: patient?.isActive ? '#166534' : '#991b1b' }}>
              {patient?.isActive ? 'Active' : 'Inactive'}
            </span>
            <button className="btn btn-sm btn-outline" onClick={openPatientEditor} title="Edit patient">
              <FiEdit2 /> Edit
            </button>
          </div>
        </div>
        <div className="page-body">
          {/* Patient Info Card */}
          <div className="card" style={{ marginBottom: 24 }}>
            <div className="patient-info-grid">
              {[
                ['Age', patientAge === null ? '—' : `${patientAge} years`],
                ['Gender', patient?.gender || '—'],
                ['Occupation', patient?.occupation || '—'],
                ['Email', patient?.email || '—'],
                ['Address', patient?.address || '—'],
                ['Registered', format(new Date(patient?.createdAt), 'd MMM yyyy')],
              ].map(([label, val]) => (
                <div key={label}>
                  <div style={{ fontSize: '0.75rem', color: '#64748b', textTransform: 'uppercase', fontWeight: 600 }}>{label}</div>
                  <div style={{ fontWeight: 600, marginTop: 4, textTransform: label === 'Gender' ? 'capitalize' : 'none' }}>{val}</div>
                </div>
              ))}
            </div>
          </div>

          {/* Tabs */}
          <div className="patient-detail-tabs">
            {['appointments', 'notes'].map(tab => (
              <button key={tab} onClick={() => setActiveTab(tab)}
                className={`patient-detail-tab${activeTab === tab ? ' active' : ''}`}>
                {tab} ({tab === 'appointments' ? appointments?.length : notes?.length})
              </button>
            ))}
          </div>

          {/* Appointments Tab */}
          {activeTab === 'appointments' && (
            <div className="table-container patient-detail-appointments">
              <table className="patient-detail-appointments-table">
                <thead><tr><th>Date</th><th>Time</th><th>Reason</th><th>Status</th><th>Actions</th></tr></thead>
                <tbody>
                  {appointments?.length === 0 ? (
                    <tr><td colSpan={5} style={{ textAlign: 'center', color: '#64748b' }}>No appointments yet.</td></tr>
                  ) : appointments?.map(a => (
                    <tr key={a._id}>
                      <td data-label="Date">{format(new Date(a.date), 'd MMM yyyy')}</td>
                      <td data-label="Time">
                        <div className="patient-detail-time">
                          <div className="patient-detail-scheduled-time">{a.startTime} – {a.endTime}</div>
                          {a.actualSessionStartedAt && (
                            <div className="patient-detail-actual-time">
                            Actual: {format(new Date(a.actualSessionStartedAt), 'h:mm a')}
                            {a.actualSessionEndedAt && ` – ${format(new Date(a.actualSessionEndedAt), 'h:mm a')}`}
                            </div>
                          )}
                        </div>
                      </td>
                      <td data-label="Reason" className="patient-detail-reason-cell">
                        <div className="patient-detail-reason">{a.reason || '—'}</div>
                      </td>
                      <td data-label="Status" className="patient-detail-status-cell">
                        <span className={`badge badge-${a.status}`}>{a.status}</span>
                      </td>
                      <td data-label="Actions" className="patient-detail-actions-cell">
                        <div className="patient-detail-actions">
                          {a.status === 'pending' && (
                            <>
                              <button className="btn btn-sm btn-success"
                                onClick={() => handlePendingAction(a, 'confirm')}
                                disabled={sessionActionId === a._id}>
                                Confirm
                              </button>
                              <button className="btn btn-sm patient-detail-cancel-action"
                                onClick={() => handlePendingAction(a, 'cancel')}
                                disabled={sessionActionId === a._id}>
                                Cancel
                              </button>
                            </>
                          )}
                          {a.status === 'confirmed' && !a.actualSessionStartedAt && (
                            <button className="btn btn-sm btn-success"
                              onClick={() => handleSessionAction(a, 'start')}
                              disabled={sessionActionId === a._id}>
                              Start Session
                            </button>
                          )}
                          {a.status === 'confirmed' && a.actualSessionStartedAt && !a.actualSessionEndedAt && (
                            <button className="btn btn-sm btn-danger"
                              onClick={() => handleSessionAction(a, 'end')}
                              disabled={sessionActionId === a._id}>
                              End Session
                            </button>
                          )}
                          {((a.status === 'confirmed' && a.actualSessionEndedAt) || a.status === 'completed') && !notedAppointmentIds.has(a._id) && (
                            <button className="btn btn-sm btn-primary"
                              onClick={() => { setNoteModal(a._id); setNoteForm(emptyNote); }}>
                              {a.status === 'completed' ? 'Add Missing Notes' : 'Add Notes & Complete'}
                            </button>
                          )}
                          {!(
                            a.status === 'pending' ||
                            (a.status === 'confirmed' && (
                              !a.actualSessionStartedAt ||
                              !a.actualSessionEndedAt ||
                              !notedAppointmentIds.has(a._id)
                            )) ||
                            (a.status === 'completed' && !notedAppointmentIds.has(a._id))
                          ) && (
                            <span className="patient-detail-no-action">
                              {a.status === 'completed' || a.status === 'cancelled' ? 'No action needed' : 'No actions available'}
                            </span>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* Notes Tab */}
          {activeTab === 'notes' && (
            <div>
              {notes?.length === 0 && <div style={{ color: '#64748b' }}>No treatment notes yet.</div>}
              {notes?.map(note => (
                <div key={note._id} className="card" style={{ marginBottom: 16 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, marginBottom: 12 }}>
                    <div style={{ fontWeight: 700, color: '#0e7490' }}>
                      Session: {note.appointment ? `${format(new Date(note.appointment.date), 'd MMM yyyy')} at ${note.appointment.startTime}` : '—'}
                    </div>
                    <button className="btn btn-sm btn-outline" onClick={() => openNoteEditor(note)} title="Edit treatment note">
                      <FiEdit2 /> Edit
                    </button>
                  </div>
                  {note.appointment?.actualSessionStartedAt && (
                    <div style={{ marginBottom: 12, color: '#475569', fontSize: '0.875rem' }}>
                      Actual session: {format(new Date(note.appointment.actualSessionStartedAt), 'h:mm a')}
                      {note.appointment.actualSessionEndedAt && ` – ${format(new Date(note.appointment.actualSessionEndedAt), 'h:mm a')}`}
                    </div>
                  )}
                  {note.sessionNotes && (
                    <div className="treatment-note-field" style={{ background: '#f8fafc', borderRadius: 8, padding: 12 }}>
                      <div style={{ fontSize: '0.75rem', color: '#0e7490', fontWeight: 600, textTransform: 'uppercase', marginBottom: 4 }}>Session Notes</div>
                      <SessionNotesText value={note.sessionNotes} />
                    </div>
                  )}
                  {(note.potSheet || note.reassessmentSheet) && (
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 12 }}>
                      {note.potSheet?.url && (
                        <a className="btn btn-sm btn-outline" href={note.potSheet.url} target="_blank" rel="noopener noreferrer">
                          View POT Sheet
                        </a>
                      )}
                      {note.reassessmentSheet?.url && (
                        <a className="btn btn-sm btn-outline" href={note.reassessmentSheet.url} target="_blank" rel="noopener noreferrer">
                          View Re-assessment Sheet
                        </a>
                      )}
                    </div>
                  )}
                  <div style={{ marginTop: 10, fontSize: '0.75rem', color: '#94a3b8' }}>Recorded: {format(new Date(note.createdAt), 'd MMM yyyy, h:mm a')}</div>
                </div>
              ))}
            </div>
          )}
        </div>
      </main>

      {editingPatient && (
        <div className="modal-overlay" onClick={() => setEditingPatient(false)}>
          <div className="modal" role="dialog" aria-modal="true" aria-labelledby="edit-patient-title" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <div className="modal-title" id="edit-patient-title">Edit Patient</div>
              <button type="button" className="modal-close" aria-label="Close" onClick={() => setEditingPatient(false)}>×</button>
            </div>
            <form onSubmit={handleUpdatePatient}>
              <div className="form-group">
                <label htmlFor="edit-patient-name">Full Name</label>
                <input id="edit-patient-name" value={patientForm.name} required onChange={e => setPatientForm({ ...patientForm, name: e.target.value })} />
              </div>
              <div className="form-group">
                <label htmlFor="edit-patient-phone">Phone</label>
                <input id="edit-patient-phone" value={patientForm.phone} onChange={e => setPatientForm({ ...patientForm, phone: e.target.value })} />
              </div>
              <div className="form-group">
                <label htmlFor="edit-patient-email">Email ID</label>
                <input id="edit-patient-email" type="email" value={patientForm.email} onChange={e => setPatientForm({ ...patientForm, email: e.target.value })} />
              </div>
              <div className="form-group">
                <label htmlFor="edit-patient-occupation">Occupation</label>
                <input id="edit-patient-occupation" value={patientForm.occupation} onChange={e => setPatientForm({ ...patientForm, occupation: e.target.value })} />
              </div>
              <div className="form-group">
                <label htmlFor="edit-patient-gender">Gender</label>
                <select id="edit-patient-gender" value={patientForm.gender} onChange={e => setPatientForm({ ...patientForm, gender: e.target.value })}>
                  <option value="">Select gender</option>
                  <option value="male">Male</option>
                  <option value="female">Female</option>
                  <option value="other">Other</option>
                </select>
              </div>
              <div className="form-group">
                <label htmlFor="edit-patient-age">Age</label>
                <input id="edit-patient-age" type="number" value={getAge(patientForm.dateOfBirth) ?? ''} placeholder="Enter date of birth below" readOnly />
              </div>
              <div className="form-group">
                <label htmlFor="edit-patient-date-of-birth">Date of Birth</label>
                <input id="edit-patient-date-of-birth" type="date" max={new Date().toISOString().slice(0, 10)} value={patientForm.dateOfBirth} onChange={e => setPatientForm({ ...patientForm, dateOfBirth: e.target.value })} />
              </div>
              <div className="form-group">
                <label htmlFor="edit-patient-address">Address</label>
                <textarea id="edit-patient-address" rows={2} value={patientForm.address} onChange={e => setPatientForm({ ...patientForm, address: e.target.value })} />
              </div>
              <label style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 20, cursor: 'pointer' }}>
                <input type="checkbox" checked={patientForm.isActive} onChange={e => setPatientForm({ ...patientForm, isActive: e.target.checked })} />
                Active patient
              </label>
              <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
                <button type="button" className="btn btn-outline" onClick={() => setEditingPatient(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary" disabled={saving}>{saving ? 'Saving...' : 'Save Changes'}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add Note Modal */}
      {noteModal && (
        <div className="modal-overlay" onClick={() => setNoteModal(null)}>
          <div className="modal" role="dialog" aria-modal="true" aria-labelledby="add-notes-title" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <div className="modal-title" id="add-notes-title">Add Session Notes</div>
              <button type="button" className="modal-close" aria-label="Close" onClick={() => setNoteModal(null)}>×</button>
            </div>
            <form onSubmit={handleAddNote}>
              {(() => {
                const appointment = appointments?.find(item => item._id === noteModal);
                if (!appointment?.actualSessionStartedAt) return null;
                return (
                  <div className="status-message" style={{ marginBottom: 16 }}>
                    Actual session: {format(new Date(appointment.actualSessionStartedAt), 'h:mm a')}
                    {appointment.actualSessionEndedAt && ` – ${format(new Date(appointment.actualSessionEndedAt), 'h:mm a')}`}
                  </div>
                );
              })()}
              <div className="form-group">
                <label>Session Notes</label>
                <SessionNotesEditor
                  textareaRef={addNotesTextareaRef}
                  value={noteForm.sessionNotes}
                  onChange={value => setNoteForm(previous => ({ ...previous, sessionNotes: value }))}
                />
              </div>
              <div className="form-group">
                <label htmlFor="pot-sheet">POT Sheet (PDF, JPG, or PNG)</label>
                <input
                  id="pot-sheet"
                  type="file"
                  accept=".pdf,image/jpeg,image/png"
                  onChange={event => setCompletionDocuments(previous => ({
                    ...previous,
                    potSheet: event.target.files?.[0] || null,
                  }))}
                />
              </div>
              <div className="form-group">
                <label htmlFor="reassessment-sheet">Re-assessment Sheet (PDF, JPG, or PNG)</label>
                <input
                  id="reassessment-sheet"
                  type="file"
                  accept=".pdf,image/jpeg,image/png"
                  onChange={event => setCompletionDocuments(previous => ({
                    ...previous,
                    reassessmentSheet: event.target.files?.[0] || null,
                  }))}
                />
              </div>
              <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
                <button type="button" className="btn btn-outline" onClick={() => setNoteModal(null)}>Cancel</button>
                <button type="submit" className="btn btn-primary" disabled={saving}>
                  {saving ? 'Saving...' : 'Save & Complete'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {editingNote && (
        <div className="modal-overlay" onClick={() => setEditingNote(null)}>
          <div className="modal" role="dialog" aria-modal="true" aria-labelledby="edit-notes-title" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <div className="modal-title" id="edit-notes-title">Edit Session Notes</div>
              <button type="button" className="modal-close" aria-label="Close" onClick={() => setEditingNote(null)}>×</button>
            </div>
            <form onSubmit={handleUpdateNote}>
              <div className="form-group">
                <label>Session Notes</label>
                <SessionNotesEditor
                  textareaRef={editNotesTextareaRef}
                  value={noteForm.sessionNotes}
                  onChange={value => setNoteForm(previous => ({ ...previous, sessionNotes: value }))}
                />
              </div>
              <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
                <button type="button" className="btn btn-outline" onClick={() => setEditingNote(null)}>Cancel</button>
                <button type="submit" className="btn btn-primary" disabled={saving}>{saving ? 'Saving...' : 'Save Changes'}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
