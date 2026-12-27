import { useEffect, useState } from 'react';
import Sidebar from '../../components/Sidebar';
import { useAuth } from '../../context/AuthContext';
import { changePassword, getMe, updateProfile } from '../../services/api';
import toast from 'react-hot-toast';
import PasswordInput from '../../components/PasswordInput';

const emptyProfile = {
  name: '', phone: '', dateOfBirth: '', gender: '', occupation: '', address: '',
  emergencyContact: { name: '', phone: '', relation: '' },
};

const getAge = dateOfBirth => {
  if (!dateOfBirth) return '';
  const birthDate = new Date(dateOfBirth);
  if (Number.isNaN(birthDate.getTime()) || birthDate > new Date()) return '';

  const today = new Date();
  let age = today.getFullYear() - birthDate.getUTCFullYear();
  if (
    today.getMonth() < birthDate.getUTCMonth() ||
    (today.getMonth() === birthDate.getUTCMonth() && today.getDate() < birthDate.getUTCDate())
  ) age -= 1;
  return age >= 0 ? age : '';
};

export default function PatientProfile() {
  const { user, updateUser } = useAuth();
  const [profile, setProfile] = useState(emptyProfile);
  const [pwForm, setPwForm] = useState({ currentPassword: '', newPassword: '' });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [changingPw, setChangingPw] = useState(false);

  useEffect(() => {
    let active = true;
    getMe()
      .then(({ data }) => {
        if (!active) return;
        setProfile({
          ...emptyProfile,
          ...data,
          dateOfBirth: data.dateOfBirth?.slice(0, 10) || '',
          emergencyContact: { ...emptyProfile.emergencyContact, ...data.emergencyContact },
        });
        updateUser(data);
      })
      .catch(error => toast.error(error.response?.data?.message || 'Failed to load profile'))
      .finally(() => active && setLoading(false));
    return () => { active = false; };
  }, []);

  const set = field => event => setProfile(previous => ({ ...previous, [field]: event.target.value }));
  const setEmergencyContact = field => event => setProfile(previous => ({
    ...previous,
    emergencyContact: { ...previous.emergencyContact, [field]: event.target.value },
  }));

  const handleSaveProfile = async event => {
    event.preventDefault();
    setSaving(true);
    try {
      const { name, phone, dateOfBirth, gender, occupation, address, emergencyContact } = profile;
      const { data } = await updateProfile({
        name,
        phone,
        dateOfBirth,
        gender,
        occupation,
        address,
        emergencyContact,
      });
      setProfile(previous => ({
        ...previous,
        ...data,
        dateOfBirth: data.dateOfBirth?.slice(0, 10) || '',
        emergencyContact: { ...emptyProfile.emergencyContact, ...data.emergencyContact },
      }));
      updateUser(data);
      toast.success('Profile updated');
    } catch (error) {
      toast.error(error.response?.data?.message || 'Update failed');
    } finally {
      setSaving(false);
    }
  };

  const handleChangePw = async event => {
    event.preventDefault();
    if (!/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,}$/.test(pwForm.newPassword))
      return toast.error('Use 8+ characters with uppercase, lowercase, number, and special character');
    setChangingPw(true);
    try {
      const { data } = await changePassword(pwForm);
      updateUser(data);
      toast.success('Password changed; other sessions were signed out');
      setPwForm({ currentPassword: '', newPassword: '' });
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to change password');
    } finally {
      setChangingPw(false);
    }
  };

  if (loading) return (
    <div className="dashboard-layout">
      <Sidebar />
      <main className="main-content"><div className="loading-screen" role="status">Loading profile…</div></main>
    </div>
  );

  return (
    <div className="dashboard-layout">
      <Sidebar />
      <main className="main-content">
        <div className="page-header"><h1 className="page-title">My Profile</h1></div>
        <div className="page-body patient-profile-layout">
          <div className="card">
            <div className="card-header"><div className="card-title">Personal Information</div></div>
            <form onSubmit={handleSaveProfile}>
              <div className="form-row">
                <div className="form-group"><label>Full Name</label><input value={profile.name} onChange={set('name')} required /></div>
                <div className="form-group"><label>Phone Number</label><input value={profile.phone} onChange={set('phone')} /></div>
              </div>
              <div className="form-row">
                <div className="form-group"><label>Email</label><input value={user?.email || ''} disabled style={{ background: '#f1f5f9' }} /></div>
                <div className="form-group"><label>Date of Birth</label><input type="date" max={new Date().toISOString().slice(0, 10)} value={profile.dateOfBirth} onChange={set('dateOfBirth')} /></div>
              </div>
              <div className="form-row">
                <div className="form-group"><label>Age</label><input type="number" value={getAge(profile.dateOfBirth)} placeholder="Based on date of birth" readOnly /></div>
                <div className="form-group"><label>Occupation</label><input value={profile.occupation} onChange={set('occupation')} /></div>
              </div>
              <div className="form-group">
                <label>Gender</label>
                <select value={profile.gender} onChange={set('gender')}>
                  <option value="">Select</option>
                  <option value="male">Male</option>
                  <option value="female">Female</option>
                  <option value="other">Other</option>
                </select>
              </div>
              <div className="form-group"><label>Address</label><input value={profile.address} onChange={set('address')} placeholder="Your address" /></div>
              <div className="card-title" style={{ marginBottom: 16 }}>Emergency Contact</div>
              <div className="form-row">
                <div className="form-group"><label>Name</label><input value={profile.emergencyContact.name} onChange={setEmergencyContact('name')} /></div>
                <div className="form-group"><label>Phone</label><input value={profile.emergencyContact.phone} onChange={setEmergencyContact('phone')} /></div>
              </div>
              <div className="form-group"><label>Relationship</label><input value={profile.emergencyContact.relation} onChange={setEmergencyContact('relation')} /></div>
              <button type="submit" className="btn btn-primary" disabled={saving}>{saving ? 'Saving...' : 'Save Changes'}</button>
            </form>
          </div>

          <div className="card">
            <div className="card-header"><div className="card-title">Change Password</div></div>
            {!user?.hasPassword ? (
              <p>This account uses Google sign-in and does not have a password.</p>
            ) : (
              <form onSubmit={handleChangePw} style={{ maxWidth: 400 }}>
                <div className="form-group"><label>Current Password</label><PasswordInput value={pwForm.currentPassword} onChange={event => setPwForm({ ...pwForm, currentPassword: event.target.value })} buttonLabel="current password" required /></div>
                <div className="form-group"><label>New Password</label><PasswordInput placeholder="8+ characters with uppercase, lowercase, number and symbol" value={pwForm.newPassword} onChange={event => setPwForm({ ...pwForm, newPassword: event.target.value })} buttonLabel="new password" required /></div>
                <button type="submit" className="btn btn-primary" disabled={changingPw}>{changingPw ? 'Updating...' : 'Update Password'}</button>
              </form>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}