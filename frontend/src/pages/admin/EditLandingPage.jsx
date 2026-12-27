import { useEffect, useState } from 'react';
import Sidebar from '../../components/Sidebar';
import {
  getTherapistProfile, updateTherapistProfile,
  addEducationEntry, removeEducationEntry,
  addServiceEntry, removeServiceEntry,
  uploadGoogleReviewImages, removeGoogleReviewImage,
} from '../../services/api';
import toast from 'react-hot-toast';
import defaultWhyChooseUs from '../../constants/defaultWhyChooseUs';

const MAX_GOOGLE_REVIEW_IMAGES = 20;
const DEFAULT_INSTAGRAM_HANDLE = 'medhaviphysiocare';
const TABS = ['General', 'Education', 'Services', 'Why Choose Us', 'Google Reviews', 'Contact'];

const emptyEdu = { year: '', title: '', org: '', icon: '🎓' };
const emptySvc = { icon: '🩺', title: '' };
export default function EditLandingPage() {
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('General');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [uploadingReviewImages, setUploadingReviewImages] = useState(false);
  const [deletingReviewImage, setDeletingReviewImage] = useState(null);

  // Forms for adding new entries
  const [newEdu, setNewEdu] = useState(emptyEdu);
  const [newSvc, setNewSvc] = useState(emptySvc);

  const load = () => {
    setError('');
    getTherapistProfile()
      .then(({ data }) => setProfile({
        ...data,
        contact: {
          ...data.contact,
          instagram: data.contact?.instagram ?? DEFAULT_INSTAGRAM_HANDLE,
        },
        whyChooseUs: data.whyChooseUs ?? defaultWhyChooseUs,
      }))
      .catch(err => setError(err.response?.data?.message || 'Failed to load landing page content'))
      .finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, []);

  // ── General save ──────────────────────────────────────────────────────────
  const handleSaveGeneral = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        name: profile.name,
        title: profile.title,
        tagline: profile.tagline,
        taglineHighlight: profile.taglineHighlight,
        heroSubtitle: profile.heroSubtitle,
        acceptingPatients: profile.acceptingPatients,
        specializations: profile.specializations,
        bio: profile.bio,
        memberships: profile.memberships,
      };
      const { data } = await updateTherapistProfile(payload);
      setProfile(data);
      toast.success('General info saved');
    } catch {
      toast.error('Save failed');
    } finally {
      setSaving(false);
    }
  };

  // ── Contact save ──────────────────────────────────────────────────────────
  const handleSaveContact = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const { data } = await updateTherapistProfile({ contact: profile.contact });
      setProfile(data);
      toast.success('Contact info saved');
    } catch {
      toast.error('Save failed');
    } finally {
      setSaving(false);
    }
  };

  // ── Education ─────────────────────────────────────────────────────────────
  const handleAddEdu = async (e) => {
    e.preventDefault();
    try {
      await addEducationEntry(newEdu);
      toast.success('Education entry added');
      setNewEdu(emptyEdu);
      load();
    } catch { toast.error('Failed'); }
  };

  const handleRemoveEdu = async (idx) => {
    if (!window.confirm('Remove this entry?')) return;
    try {
      await removeEducationEntry(idx);
      toast.success('Removed');
      load();
    } catch { toast.error('Failed'); }
  };

  // ── Services ──────────────────────────────────────────────────────────────
  const handleAddSvc = async (e) => {
    e.preventDefault();
    try {
      await addServiceEntry(newSvc);
      toast.success('Service added');
      setNewSvc(emptySvc);
      load();
    } catch { toast.error('Failed'); }
  };

  const handleRemoveSvc = async (idx) => {
    if (!window.confirm('Remove this service?')) return;
    try {
      await removeServiceEntry(idx);
      toast.success('Removed');
      load();
    } catch { toast.error('Failed'); }
  };

  const handleSaveWhyChooseUs = async event => {
    event.preventDefault();
    setSaving(true);
    try {
      const { data } = await updateTherapistProfile({ whyChooseUs: profile.whyChooseUs });
      setProfile(data);
      toast.success('Why Choose Us section saved');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to save Why Choose Us section');
    } finally {
      setSaving(false);
    }
  };

  const updateWhyChooseUsItem = (index, value) => setProfile(previous => ({
    ...previous,
    whyChooseUs: previous.whyChooseUs.map((item, itemIndex) => itemIndex === index ? value : item),
  }));

  const addWhyChooseUsItem = () => setProfile(previous => ({
    ...previous,
    whyChooseUs: [...(previous.whyChooseUs || []), ''],
  }));

  const removeWhyChooseUsItem = index => setProfile(previous => ({
    ...previous,
    whyChooseUs: previous.whyChooseUs.filter((_, itemIndex) => itemIndex !== index),
  }));

  const handleUploadReviewImages = async (e) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    if (!files.length) return;
    if (files.length > 5) {
      toast.error('Upload up to 5 images at a time.');
      return;
    }

    const currentCount = profile.googleReviewImages?.length || 0;
    if (currentCount + files.length > MAX_GOOGLE_REVIEW_IMAGES) {
      toast.error(`You can display up to ${MAX_GOOGLE_REVIEW_IMAGES} review images.`);
      return;
    }

    const formData = new FormData();
    files.forEach(file => formData.append('images', file));
    setUploadingReviewImages(true);
    try {
      const { data } = await uploadGoogleReviewImages(formData);
      setProfile({ ...profile, googleReviewImages: data });
      toast.success('Review images uploaded');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to upload review images');
    } finally {
      setUploadingReviewImages(false);
    }
  };

  const handleRemoveReviewImage = async (idx) => {
    if (!window.confirm('Remove this Google review image?')) return;
    setDeletingReviewImage(idx);
    try {
      const { data } = await removeGoogleReviewImage(idx);
      const images = Array.isArray(data) ? data : data.images;
      setProfile({ ...profile, googleReviewImages: images });
      if (data.warning) toast.error(data.warning);
      else toast.success('Review image removed');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to remove review image');
    } finally {
      setDeletingReviewImage(null);
    }
  };

  // ── Helpers ───────────────────────────────────────────────────────────────
  const setField = (field) => (e) => setProfile({ ...profile, [field]: e.target.value });
  const setContact = (field) => (e) => setProfile({ ...profile, contact: { ...profile.contact, [field]: e.target.value } });

  // Specializations as comma-separated string for easier editing
  const specializationsStr = (profile?.specializations || []).join(', ');
  const handleSpecChange = (e) => setProfile({ ...profile, specializations: e.target.value.split(',').map(s => s.trim()).filter(Boolean) });

  // Bio paragraphs as newline-separated string
  const bioStr = (profile?.bio || []).join('\n\n');
  const handleBioChange = (e) => setProfile({ ...profile, bio: e.target.value.split('\n\n').map(s => s.trim()).filter(Boolean) });

  if (loading) return (
    <div className="dashboard-layout">
      <Sidebar />
      <main className="main-content"><div className="page-body">Loading...</div></main>
    </div>
  );
  if (error || !profile) return (
    <div className="dashboard-layout">
      <Sidebar />
      <main className="main-content"><div className="page-body"><div className="card status-message error" role="alert">{error}</div></div></main>
    </div>
  );

  return (
    <div className="dashboard-layout">
      <Sidebar />
      <main className="main-content">
        <div className="page-header">
          <div>
            <h1 className="page-title">Edit Landing Page</h1>
            <div className="page-subtitle">Changes appear live on the public website</div>
          </div>
          <a href="/" target="_blank" rel="noreferrer" className="btn btn-outline btn-sm">
            👁 Preview Landing Page
          </a>
        </div>
        <div className="page-body">
          {/* Tabs */}
          <div style={{ display: 'flex', gap: 0, marginBottom: 28, borderBottom: '2px solid #e2e8f0', overflowX: 'auto', overflowY: 'hidden' }}>
            {TABS.map(tab => (
              <button key={tab} onClick={() => setActiveTab(tab)}
                style={{
                  padding: '10px 22px', background: 'none', border: 'none', whiteSpace: 'nowrap',
                  borderBottom: activeTab === tab ? '2px solid #0e7490' : '2px solid transparent',
                  marginBottom: -2, fontWeight: activeTab === tab ? 700 : 500,
                  color: activeTab === tab ? '#0e7490' : '#64748b', cursor: 'pointer',
                }}>
                {tab}
              </button>
            ))}
          </div>

          {/* ── GENERAL TAB ── */}
          {activeTab === 'General' && (
            <form onSubmit={handleSaveGeneral}>
              <div className="editor-two-column">
                <div className="card">
                  <div className="card-header"><div className="card-title">Hero Section</div></div>
                  <div className="form-group">
                    <label>Therapist Name</label>
                    <input value={profile.name} onChange={setField('name')} required />
                  </div>
                  <div className="form-group">
                    <label>Professional Title</label>
                    <input value={profile.title} onChange={setField('title')} />
                  </div>
                  <div className="form-group">
                    <label>Hero Tagline</label>
                    <input value={profile.tagline} onChange={setField('tagline')} />
                  </div>
                  <div className="form-group">
                    <label>Tagline Highlighted Phrase</label>
                    <input value={profile.taglineHighlight} onChange={setField('taglineHighlight')} placeholder="The phrase to highlight in teal" />
                    <small style={{ color: '#64748b', fontSize: '0.8rem' }}>Must be an exact substring of the tagline above</small>
                  </div>
                  <div className="form-group">
                    <label>Hero Subtitle</label>
                    <textarea value={profile.heroSubtitle} onChange={setField('heroSubtitle')} rows={3} />
                  </div>
                  <div className="form-group">
                    <label style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <input type="checkbox" checked={profile.acceptingPatients}
                        onChange={e => setProfile({ ...profile, acceptingPatients: e.target.checked })}
                        style={{ width: 16, height: 16 }} />
                      Currently Accepting New Patients
                    </label>
                  </div>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
                  <div className="card">
                    <div className="card-header"><div className="card-title">Specializations (Hero Card)</div></div>
                    <div className="form-group">
                      <label>Comma-separated list</label>
                      <input value={specializationsStr} onChange={handleSpecChange} placeholder="Manual Therapy, Sports Rehab, ..." />
                    </div>
                  </div>
                </div>
              </div>

              <div className="card" style={{ marginTop: 24 }}>
                <div className="card-header"><div className="card-title">About Bio</div></div>
                <div className="form-group">
                  <label>Bio Paragraphs</label>
                  <textarea value={bioStr} onChange={handleBioChange} rows={6}
                    placeholder="Separate paragraphs with a blank line..." />
                  <small style={{ color: '#64748b', fontSize: '0.8rem' }}>Separate each paragraph with a blank line (double Enter)</small>
                </div>
              </div>

              <div className="card" style={{ marginTop: 24 }}>
                <div className="card-header"><div className="card-title">Memberships / Certifications Grid</div></div>
                {(profile.memberships || []).map((m, i) => (
                  <div key={i} className="membership-row">
                    <input value={m.label} onChange={e => {
                      const updated = [...profile.memberships];
                      updated[i] = { ...m, label: e.target.value };
                      setProfile({ ...profile, memberships: updated });
                    }} placeholder="Label (e.g. Member)" style={{ padding: '8px 10px', border: '1.5px solid #e2e8f0', borderRadius: 6, fontSize: '0.875rem' }} />
                    <input value={m.value} onChange={e => {
                      const updated = [...profile.memberships];
                      updated[i] = { ...m, value: e.target.value };
                      setProfile({ ...profile, memberships: updated });
                    }} placeholder="Organisation" style={{ padding: '8px 10px', border: '1.5px solid #e2e8f0', borderRadius: 6, fontSize: '0.875rem' }} />
                    <button
                      type="button"
                      className="btn btn-sm btn-danger membership-remove-button"
                      aria-label={`Remove membership ${i + 1}`}
                      onClick={() => {
                        const updated = profile.memberships.filter((_, idx) => idx !== i);
                        setProfile({ ...profile, memberships: updated });
                      }}
                    >
                      ×
                    </button>
                  </div>
                ))}
                <button type="button" className="btn btn-outline btn-sm" onClick={() =>
                  setProfile({ ...profile, memberships: [...(profile.memberships || []), { label: '', value: '' }] })}>
                  + Add Row
                </button>
              </div>

              <div style={{ marginTop: 24 }}>
                <button type="submit" className="btn btn-primary btn-lg" disabled={saving}>
                  {saving ? 'Saving...' : '💾 Save General Info'}
                </button>
              </div>
            </form>
          )}

          {/* ── EDUCATION TAB ── */}
          {activeTab === 'Education' && (
            <div>
              <div className="card" style={{ marginBottom: 24 }}>
                <div className="card-header"><div className="card-title">Current Timeline</div></div>
                {(profile.education || []).length === 0 && <div style={{ color: '#64748b' }}>No entries yet.</div>}
                {(profile.education || []).map((item, i) => (
                  <div key={i} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '12px 0', borderBottom: '1px solid #f1f5f9' }}>
                    <div style={{ display: 'flex', gap: 14, alignItems: 'center' }}>
                      <span style={{ fontSize: '1.4rem' }}>{item.icon}</span>
                      <div>
                        <div style={{ fontWeight: 700 }}>{item.title}</div>
                        <div style={{ color: '#64748b', fontSize: '0.8rem' }}>{item.org} · {item.year}</div>
                      </div>
                    </div>
                    <button className="btn btn-sm btn-danger" onClick={() => handleRemoveEdu(i)}>Remove</button>
                  </div>
                ))}
              </div>

              <div className="card">
                <div className="card-header"><div className="card-title">Add Education Entry</div></div>
                <form onSubmit={handleAddEdu}>
                  <div className="form-row">
                    <div className="form-group">
                      <label>Year</label>
                      <input value={newEdu.year} onChange={e => setNewEdu({ ...newEdu, year: e.target.value })} placeholder="e.g. 2011" required />
                    </div>
                    <div className="form-group">
                      <label>Icon (emoji)</label>
                      <input value={newEdu.icon} onChange={e => setNewEdu({ ...newEdu, icon: e.target.value })} placeholder="🎓" />
                    </div>
                  </div>
                  <div className="form-group">
                    <label>Qualification Title</label>
                    <input value={newEdu.title} onChange={e => setNewEdu({ ...newEdu, title: e.target.value })} placeholder="e.g. Bachelor of Physiotherapy" required />
                  </div>
                  <div className="form-group">
                    <label>Institution</label>
                    <input value={newEdu.org} onChange={e => setNewEdu({ ...newEdu, org: e.target.value })} placeholder="e.g. King's College London" required />
                  </div>
                  <button type="submit" className="btn btn-primary">+ Add Entry</button>
                </form>
              </div>
            </div>
          )}

          {/* ── SERVICES TAB ── */}
          {activeTab === 'Services' && (
            <div>
              <div className="editor-card-grid">
                {(profile.services || []).map((s, i) => (
                  <div key={i} className="card" style={{ position: 'relative' }}>
                    <button onClick={() => handleRemoveSvc(i)}
                      style={{ position: 'absolute', top: 12, right: 12, background: '#fee2e2', border: 'none', color: '#dc2626', borderRadius: 6, padding: '3px 8px', cursor: 'pointer', fontWeight: 700 }}>✕</button>
                    <div style={{ fontSize: '2rem', marginBottom: 8 }}>{s.icon}</div>
                    <div style={{ fontWeight: 700, marginBottom: 4 }}>{s.title}</div>
                  </div>
                ))}
              </div>

              <div className="card">
                <div className="card-header"><div className="card-title">Add Service</div></div>
                <form onSubmit={handleAddSvc}>
                  <div className="form-row">
                    <div className="form-group">
                      <label>Icon (emoji)</label>
                      <input value={newSvc.icon} onChange={e => setNewSvc({ ...newSvc, icon: e.target.value })} placeholder="🦴" />
                    </div>
                    <div className="form-group">
                      <label>Service Title</label>
                      <input value={newSvc.title} onChange={e => setNewSvc({ ...newSvc, title: e.target.value })} placeholder="e.g. Sports Injury" required />
                    </div>
                  </div>
                  <button type="submit" className="btn btn-primary">+ Add Service</button>
                </form>
              </div>
            </div>
          )}

          {/* ── WHY CHOOSE US TAB ── */}
          {activeTab === 'Why Choose Us' && (
            <form onSubmit={handleSaveWhyChooseUs} className="why-choose-us-editor-form">
              <div className="card">
                <div className="card-header"><div className="card-title">Why Choose Us?</div></div>
                <p style={{ color: '#64748b', marginBottom: 20 }}>
                  Edit the benefit titles shown in the landing-page section. This section displays titles only.
                </p>
                <div className="why-choose-us-editor-grid">
                  {(profile.whyChooseUs || []).map((item, index) => (
                    <div key={index} className="form-group why-choose-us-editor-item">
                      <label htmlFor={`why-choose-us-${index}`}>Benefit {index + 1}</label>
                      <div className="why-choose-us-editor-controls">
                        <input
                          id={`why-choose-us-${index}`}
                          value={item}
                          maxLength={120}
                          onChange={event => updateWhyChooseUsItem(index, event.target.value)}
                          required
                        />
                        <button
                          type="button"
                          className="btn btn-sm btn-danger"
                          aria-label={`Remove benefit ${index + 1}`}
                          onClick={() => removeWhyChooseUsItem(index)}
                        >
                          Remove
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
                <button type="button" className="btn btn-outline btn-sm" onClick={addWhyChooseUsItem}>
                  + Add Benefit
                </button>
              </div>
              <button type="submit" className="btn btn-primary" disabled={saving} style={{ marginTop: 20 }}>
                {saving ? 'Saving...' : 'Save Why Choose Us'}
              </button>
            </form>
          )}

          {/* ── GOOGLE REVIEWS TAB ── */}
          {activeTab === 'Google Reviews' && (
            <div>
              <div className="card" style={{ marginBottom: 24 }}>
                <div className="card-header">
                  <div className="card-title">
                    Google Review Images ({profile.googleReviewImages?.length || 0}/{MAX_GOOGLE_REVIEW_IMAGES})
                  </div>
                </div>
                <p style={{ color: '#64748b', marginBottom: 16 }}>
                  Upload screenshots of Google reviews to show in the Patient Feedback section. JPG, PNG, and WebP images up to 10 MB each are supported.
                </p>
                <div className="form-group">
                  <label htmlFor="google-review-images">Choose review images</label>
                  <input
                    id="google-review-images"
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    multiple
                    disabled={uploadingReviewImages || deletingReviewImage !== null || (profile.googleReviewImages?.length || 0) >= MAX_GOOGLE_REVIEW_IMAGES}
                    onChange={handleUploadReviewImages}
                  />
                </div>
                {uploadingReviewImages && <p role="status">Uploading review images...</p>}
              </div>

              {(profile.googleReviewImages || []).length > 0 ? (
                <div className="google-review-admin-grid">
                  {profile.googleReviewImages.map((image, i) => (
                    <div className="card google-review-admin-card" key={image.publicId || i}>
                      <img src={image.url} alt={`Google review screenshot ${i + 1}`} />
                      <button
                        type="button"
                        className="btn btn-danger btn-sm"
                        disabled={deletingReviewImage !== null || uploadingReviewImages}
                        onClick={() => handleRemoveReviewImage(i)}
                      >
                        {deletingReviewImage === i ? 'Removing...' : 'Remove image'}
                      </button>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="card" style={{ color: '#64748b' }}>No Google review images have been uploaded yet.</div>
              )}
            </div>
          )}

          {/* ── CONTACT TAB ── */}
          {activeTab === 'Contact' && (
            <form onSubmit={handleSaveContact} style={{ maxWidth: 560 }}>
              <div className="card">
                <div className="card-header"><div className="card-title">Contact Information</div></div>
                <div className="form-group">
                  <label>Clinic Address</label>
                  <input value={profile.contact?.address || ''} onChange={setContact('address')} placeholder="A-168 LGF, Sector-41, Noida" />
                </div>
                <div className="form-group">
                  <label>Phone Number</label>
                  <input value={profile.contact?.phone || ''} onChange={setContact('phone')} placeholder="+91-8448379801" />
                </div>
                <div className="form-group">
                  <label>Email Address</label>
                  <input type="email" value={profile.contact?.email || ''} onChange={setContact('email')} placeholder="medhaviphysiocare@gmail.com" />
                </div>
                <div className="form-group">
                  <label htmlFor="contact-instagram">Instagram Handle</label>
                  <input
                    id="contact-instagram"
                    type="text"
                    value={profile.contact?.instagram ?? DEFAULT_INSTAGRAM_HANDLE}
                    onChange={setContact('instagram')}
                    maxLength={31}
                    pattern="@?[A-Za-z0-9._]{1,30}"
                    title="Enter an Instagram handle, with or without the @ symbol."
                    placeholder="@medhaviphysiocare"
                  />
                </div>
                <button type="submit" className="btn btn-primary" disabled={saving}>
                  {saving ? 'Saving...' : '💾 Save Contact Info'}
                </button>
              </div>
            </form>
          )}
        </div>
      </main>
    </div>
  );
}
