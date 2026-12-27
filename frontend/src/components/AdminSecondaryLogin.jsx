import { useState } from 'react';
import toast from 'react-hot-toast';
import { useAuth } from '../context/AuthContext';
import { sendSecondaryAdminEmailOtp, setSecondaryAdminEmail } from '../services/api';
import PasswordInput from './PasswordInput';

export default function AdminSecondaryLogin() {
  const { user, updateUser } = useAuth();
  const [email, setEmail] = useState(user?.secondaryAdminEmail || '');
  const [otp, setOtp] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [codeSent, setCodeSent] = useState(false);
  const [sendingCode, setSendingCode] = useState(false);
  const [saving, setSaving] = useState(false);

  const handleSendCode = async () => {
    if (!email.trim()) {
      toast.error('Enter the admin email address.');
      return;
    }

    setSendingCode(true);
    try {
      const { data } = await sendSecondaryAdminEmailOtp(email.trim().toLowerCase());
      setCodeSent(true);
      setOtp('');
      toast.success(data.message);
    } catch (error) {
      toast.error(error.response?.data?.message || 'Could not send the verification code.');
    } finally {
      setSendingCode(false);
    }
  };

  const handleSave = async (event) => {
    event.preventDefault();
    if (password !== confirmPassword) {
      toast.error('Passwords do not match.');
      return;
    }

    setSaving(true);
    try {
      const { data } = await setSecondaryAdminEmail({
        email: email.trim().toLowerCase(),
        otp,
        newPassword: password,
      });
      updateUser({
        secondaryAdminEmail: data.secondaryAdminEmail,
        hasPassword: data.hasPassword,
      });
      setCodeSent(false);
      setOtp('');
      setPassword('');
      setConfirmPassword('');
      toast.success(data.message);
    } catch (error) {
      toast.error(error.response?.data?.message || 'Could not update the admin sign-in.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="card" aria-labelledby="secondary-admin-login-title" style={{ marginBottom: 24 }}>
      <div className="card-header">
        <div>
          <h2 className="card-title" id="secondary-admin-login-title">Admin sign-in</h2>
          <p style={{ color: '#64748b', margin: '6px 0 0' }}>
            Google SSO works with either admin email. Password sign-in uses this admin email.
          </p>
        </div>
      </div>

      {user?.secondaryAdminEmail && (
        <p style={{ color: '#475569', margin: '0 0 16px' }}>
          Current admin email: <strong>{user.secondaryAdminEmail}</strong>
        </p>
      )}

      <form onSubmit={handleSave}>
        <div className="form-group">
          <label htmlFor="secondary-admin-email">Admin email</label>
          <input
            id="secondary-admin-email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            disabled={codeSent || sendingCode || saving}
            required
          />
        </div>

        {!codeSent ? (
          <button
            type="button"
            className="btn btn-primary"
            onClick={handleSendCode}
            disabled={sendingCode || saving}
          >
            {sendingCode ? 'Sending code…' : 'Send verification code'}
          </button>
        ) : (
          <>
            <p style={{ color: '#64748b', margin: '0 0 16px' }}>
              Enter the 6-digit code sent to <strong>{email}</strong>. It expires in 5 minutes.
            </p>
            <div className="form-group">
              <label htmlFor="secondary-admin-otp">Verification code</label>
              <input
                id="secondary-admin-otp"
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                pattern="[0-9]{6}"
                value={otp}
                onChange={(event) => setOtp(event.target.value.replace(/\D/g, '').slice(0, 6))}
                required
              />
            </div>
            <div className="form-group">
              <label htmlFor="secondary-admin-password">Password</label>
              <PasswordInput
                id="secondary-admin-password"
                autoComplete="new-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                buttonLabel="password"
                required
              />
            </div>
            <div className="form-group">
              <label htmlFor="secondary-admin-confirm-password">Confirm password</label>
              <PasswordInput
                id="secondary-admin-confirm-password"
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(event) => setConfirmPassword(event.target.value)}
                buttonLabel="confirm password"
                required
              />
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
              <button type="submit" className="btn btn-primary" disabled={saving || otp.length !== 6}>
                {saving ? 'Saving…' : 'Verify and save'}
              </button>
              <button
                type="button"
                className="btn btn-outline"
                onClick={() => {
                  setCodeSent(false);
                  setOtp('');
                  setPassword('');
                  setConfirmPassword('');
                }}
                disabled={saving}
              >
                Change email
              </button>
            </div>
          </>
        )}
      </form>
    </section>
  );
}
