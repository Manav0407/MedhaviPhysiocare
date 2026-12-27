import { useEffect, useState } from 'react';
import Sidebar from '../../components/Sidebar';
import ExerciseMedia from '../../components/ExerciseMedia';
import ExerciseInstructionsField, { ExerciseInstructions } from '../../components/ExerciseInstructions';
import {
  getAllExercises,
  createExercise,
  updateExercise,
  setExerciseAccess,
  deleteExercise,
  getAllPatients,
} from '../../services/api';
import toast from 'react-hot-toast';

const emptyForm = { title: '', description: '' };
const emptyEditForm = { title: '', description: '', media: [] };

const getMediaType = media => media.mediaType || (media.type?.startsWith('video/') ? 'video' : 'image');
const validateMediaLimits = media => {
  const imageCount = media.filter(item => getMediaType(item) === 'image').length;
  const videoCount = media.filter(item => getMediaType(item) === 'video').length;
  if (imageCount > 10) return 'An exercise can have no more than 10 images.';
  if (videoCount > 5) return 'An exercise can have no more than 5 videos.';
  return null;
};

export default function AdminExercises() {
  const [exercises, setExercises] = useState([]);
  const [patients, setPatients] = useState([]);
  const [form, setForm] = useState(emptyForm);
  const [files, setFiles] = useState([]);
  const [editingExercise, setEditingExercise] = useState(null);
  const [editForm, setEditForm] = useState(emptyEditForm);
  const [editFiles, setEditFiles] = useState([]);
  const [patientSelections, setPatientSelections] = useState({});
  const [openPatientPicker, setOpenPatientPicker] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [actionId, setActionId] = useState(null);
  const [error, setError] = useState('');

  const load = async () => {
    setError('');
    try {
      const [exerciseResponse, patientResponse] = await Promise.all([
        getAllExercises(),
        getAllPatients(),
      ]);
      setExercises(exerciseResponse.data);
      setPatients(patientResponse.data);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load exercise library');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const handleCreate = async event => {
    event.preventDefault();
    if (!files.length) return toast.error('Select at least one photo or video');
    if (files.length > 5) return toast.error('Upload up to 5 files at a time.');
    const mediaLimitError = validateMediaLimits(files);
    if (mediaLimitError) return toast.error(mediaLimitError);
    const formElement = event.currentTarget;

    const payload = new FormData();
    payload.append('title', form.title);
    payload.append('description', form.description);
    files.forEach(file => payload.append('media', file));

    setSaving(true);
    try {
      await createExercise(payload);
      toast.success('Exercise uploaded');
      setForm(emptyForm);
      setFiles([]);
      formElement.reset();
      await load();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to upload exercise');
    } finally {
      setSaving(false);
    }
  };

  const handleAccess = async (exerciseId, patientId, hasAccess) => {
    if (!patientId) return;
    setActionId(`${exerciseId}:${patientId}`);
    try {
      await setExerciseAccess(exerciseId, patientId, hasAccess);
      toast.success(hasAccess ? 'Patient access granted' : 'Patient access revoked');
      setPatientSelections(previous => ({ ...previous, [exerciseId]: '' }));
      await load();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update patient access');
    } finally {
      setActionId(null);
    }
  };

  const handleActiveToggle = async exercise => {
    setActionId(exercise._id);
    try {
      await updateExercise(exercise._id, { isActive: !exercise.isActive });
      toast.success(`Exercise ${exercise.isActive ? 'hidden' : 'activated'}`);
      await load();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update exercise');
    } finally {
      setActionId(null);
    }
  };

  const openEditor = exercise => {
    setEditingExercise(exercise);
    setEditForm({
      title: exercise.title,
      description: exercise.description,
      media: exercise.media,
    });
    setEditFiles([]);
  };

  const handleUpdate = async event => {
    event.preventDefault();
    if (editFiles.length > 5) return toast.error('Upload up to 5 files at a time.');
    const mediaLimitError = validateMediaLimits([...editForm.media, ...editFiles]);
    if (mediaLimitError) return toast.error(mediaLimitError);
    const formElement = event.currentTarget;
    const payload = new FormData();
    payload.append('title', editForm.title);
    payload.append('description', editForm.description);
    payload.append(
      'removeMediaPublicIds',
      JSON.stringify(editingExercise.media
        .filter(media => !editForm.media.some(kept => kept.publicId === media.publicId))
        .map(media => media.publicId))
    );
    editFiles.forEach(file => payload.append('media', file));

    setSaving(true);
    try {
      const { data } = await updateExercise(editingExercise._id, payload);
      if (data.warning) toast(data.warning, { icon: '⚠️', duration: 6000 });
      else toast.success('Exercise updated');
      setEditingExercise(null);
      setEditForm(emptyEditForm);
      setEditFiles([]);
      formElement.reset();
      await load();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update exercise');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async exercise => {
    if (!window.confirm(`Delete "${exercise.title}" and all patient access grants?`)) return;
    setActionId(exercise._id);
    try {
      await deleteExercise(exercise._id);
      toast.success('Exercise deleted');
      await load();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to delete exercise');
    } finally {
      setActionId(null);
    }
  };

  return (
    <div className="dashboard-layout">
      <Sidebar />
      <main className="main-content">
        <div className="page-header">
          <div>
            <h1 className="page-title">Exercise Library</h1>
            <div className="page-subtitle">Upload exercise guidance and control access for each patient.</div>
          </div>
        </div>
        <div className="page-body">
          <div className="card" style={{ marginBottom: 24 }}>
            <div className="card-header"><div className="card-title">Add Exercise</div></div>
            <form onSubmit={handleCreate}>
              <div className="form-group">
                <label htmlFor="exercise-title">Exercise Name</label>
                <input id="exercise-title" maxLength={150} value={form.title}
                  onChange={event => setForm({ ...form, title: event.target.value })} required />
              </div>
              <ExerciseInstructionsField
                id="exercise-description"
                label="Instructions and Description"
                value={form.description}
                onChange={description => setForm(previous => ({ ...previous, description }))}
                placeholder="Explain the starting position, movement, repetitions, precautions, and stopping conditions."
                required
              />
              <div className="form-group">
                <label htmlFor="exercise-media">Photos or Videos</label>
                <input id="exercise-media" type="file" accept="image/jpeg,image/png,image/webp,video/mp4,video/webm,video/quicktime"
                  multiple onChange={event => setFiles(Array.from(event.target.files || []))} required />
                <div style={{ color: '#64748b', fontSize: '0.8rem', marginTop: 6 }}>
                  Up to 10 images and 5 videos per exercise. Upload up to 5 files at a time; maximum 50 MB per file.
                </div>
              </div>
              <button type="submit" className="btn btn-primary" disabled={saving}>
                {saving ? 'Uploading...' : 'Upload Exercise'}
              </button>
            </form>
          </div>

          {loading && <div style={{ color: '#64748b' }}>Loading exercise library...</div>}
          {!loading && error && <div className="status-message error" role="alert">{error}</div>}
          {!loading && !error && exercises.length === 0 && (
            <div className="card" style={{ textAlign: 'center', color: '#64748b' }}>No exercises uploaded yet.</div>
          )}

          <div className="exercise-grid">
            {exercises.map(exercise => {
              const assignedIds = new Set(exercise.allowedPatients.map(patient => patient._id));
              const availablePatients = patients.filter(patient => patient.isActive && !assignedIds.has(patient._id));
              return (
                <article key={exercise._id} className={`card exercise-card${exercise.isActive ? '' : ' exercise-card-hidden'}`}>
                  <ExerciseMedia media={exercise.media} title={exercise.title} />
                  <div className="exercise-card-header">
                    <div className="exercise-card-heading">
                      <h2 style={{ fontSize: '1.1rem', margin: '0 0 8px' }}>{exercise.title}</h2>
                      <span className={`badge ${exercise.isActive ? 'badge-confirmed' : 'badge-cancelled'}`}>
                        {exercise.isActive ? 'Active' : 'Hidden'}
                      </span>
                    </div>
                    <div className="exercise-card-actions">
                      <button type="button" className="btn btn-sm btn-outline"
                        onClick={() => openEditor(exercise)}>
                        Edit
                      </button>
                      <button type="button" className="btn btn-sm btn-outline" disabled={actionId === exercise._id}
                        onClick={() => handleActiveToggle(exercise)}>
                        {exercise.isActive ? 'Hide' : 'Activate'}
                      </button>
                      <button type="button" className="btn btn-sm btn-danger" disabled={actionId === exercise._id}
                        onClick={() => handleDelete(exercise)}>
                        Delete
                      </button>
                    </div>
                  </div>
                  <ExerciseInstructions value={exercise.description} />

                  <div className="exercise-access">
                    <div style={{ fontWeight: 700, marginBottom: 10 }}>
                      Patient Access ({exercise.allowedPatients.length})
                    </div>
                    <div className="exercise-access-form">
                      <div className="exercise-patient-picker">
                        <button
                          type="button"
                          className="exercise-patient-picker-trigger"
                          disabled={!exercise.isActive || availablePatients.length === 0}
                          aria-expanded={openPatientPicker === exercise._id}
                          aria-haspopup="listbox"
                          onClick={() => setOpenPatientPicker(openPatientPicker === exercise._id ? null : exercise._id)}
                        >
                          <span>
                            {availablePatients.find(patient => patient._id === patientSelections[exercise._id])
                              ? (() => {
                                  const patient = availablePatients.find(patient => patient._id === patientSelections[exercise._id]);
                                  return `${patient.name}${patient.phone ? ` - ${patient.phone}` : ''}`;
                                })()
                              : availablePatients.length ? 'Select patient' : 'No available patients'}
                          </span>
                          <span aria-hidden="true">▾</span>
                        </button>
                        {openPatientPicker === exercise._id && (
                          <div className="exercise-patient-picker-menu" role="listbox">
                            {availablePatients.map(patient => (
                              <button
                                type="button"
                                role="option"
                                aria-selected={patientSelections[exercise._id] === patient._id}
                                key={patient._id}
                                onClick={() => {
                                  setPatientSelections(previous => ({ ...previous, [exercise._id]: patient._id }));
                                  setOpenPatientPicker(null);
                                }}
                              >
                                {patient.name}{patient.phone ? ` - ${patient.phone}` : ''}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                      <button type="button" className="btn btn-sm btn-primary"
                        disabled={!patientSelections[exercise._id] || actionId?.startsWith(`${exercise._id}:`)}
                        onClick={() => handleAccess(exercise._id, patientSelections[exercise._id], true)}>
                        Grant
                      </button>
                    </div>
                    <div className="exercise-patient-list">
                      {exercise.allowedPatients.length === 0 ? (
                        <div className="exercise-patient-empty">No patients can access this exercise.</div>
                      ) : (
                        exercise.allowedPatients.map(patient => (
                          <div key={patient._id} className="exercise-patient-row">
                            <span style={{ fontSize: '0.87rem' }}>{patient.name}</span>
                            <button type="button" className="btn btn-sm btn-outline"
                              disabled={actionId === `${exercise._id}:${patient._id}`}
                              onClick={() => handleAccess(exercise._id, patient._id, false)}>
                              Revoke
                            </button>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      </main>
      {editingExercise && (
        <div className="modal-overlay exercise-modal-overlay" onClick={() => setEditingExercise(null)}>
          <div className="modal exercise-modal" role="dialog" aria-modal="true" aria-labelledby="edit-exercise-title"
            onClick={event => event.stopPropagation()}>
            <div className="modal-header">
              <div className="modal-title" id="edit-exercise-title">Edit Exercise</div>
              <button type="button" className="modal-close" aria-label="Close"
                onClick={() => setEditingExercise(null)}>×</button>
            </div>
            <form onSubmit={handleUpdate}>
              <div className="form-group">
                <label htmlFor="edit-exercise-title-input">Exercise Name</label>
                <input id="edit-exercise-title-input" maxLength={150} value={editForm.title}
                  onChange={event => setEditForm({ ...editForm, title: event.target.value })} required />
              </div>
              <ExerciseInstructionsField
                id="edit-exercise-description"
                label="Instructions and Description"
                value={editForm.description}
                onChange={description => setEditForm(previous => ({ ...previous, description }))}
                required
              />
              <div className="form-group">
                <label>Current Photos and Videos</label>
                <ExerciseMedia
                  media={editingExercise.media}
                  title={editForm.title}
                  removedMediaIds={new Set(editingExercise.media
                    .filter(media => !editForm.media.some(item => item.publicId === media.publicId))
                    .map(media => media.publicId))}
                  onToggleRemove={media => setEditForm(previous => ({
                    ...previous,
                    media: previous.media.some(item => item.publicId === media.publicId)
                      ? previous.media.filter(item => item.publicId !== media.publicId)
                      : [...previous.media, media],
                  }))}
                />
              </div>
              <div className="form-group">
                <label htmlFor="edit-exercise-media">Add Photos or Videos</label>
                <input id="edit-exercise-media" type="file"
                  accept="image/jpeg,image/png,image/webp,video/mp4,video/webm,video/quicktime"
                  multiple onChange={event => setEditFiles(Array.from(event.target.files || []))} />
                <div style={{ color: '#64748b', fontSize: '0.8rem', marginTop: 6 }}>
                  Keep existing files, remove selected files, or add replacements. Maximum 10 images and 5 videos total; upload up to 5 files at a time, 50 MB each.
                </div>
              </div>
              <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
                <button type="button" className="btn btn-outline" onClick={() => setEditingExercise(null)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={saving}>
                  {saving ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
