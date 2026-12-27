import { useState, useRef, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import {
  login as loginApi,
  googleLogin,
  forgotPassword,
  resetPassword,
} from '../services/api';
import toast from 'react-hot-toast';
import GoogleAuthButton from '../components/GoogleAuthButton';
import PasswordInput from '../components/PasswordInput';

// ─── Password strength checker ────────────────────────────────────────────────
const checkPassword = (pwd) => ({
  length: pwd.length >= 8,
  upper: /[A-Z]/.test(pwd),
  lower: /[a-z]/.test(pwd),
  number: /[0-9]/.test(pwd),
  special: /[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/.test(pwd),
});
const isStrongPassword = (pwd) => Object.values(checkPassword(pwd)).every(Boolean);

// ─── Small reusable OTP box input ─────────────────────────────────────────────
function OtpInput({ value, onChange }) {
  const refs = useRef([]);
  const digits = value.split('');

  const handleChange = (i, v) => {
    if (!/^\d?$/.test(v)) return;
    const next = [...digits];
    next[i] = v;
    onChange(next.join(''));
    if (v && i < 5) refs.current[i + 1]?.focus();
  };

  const handleKeyDown = (i, e) => {
    if (e.key === 'Backspace' && !digits[i] && i > 0) refs.current[i - 1]?.focus();
  };

  const handlePaste = (e) => {
    const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6);
    if (pasted.length === 6) { onChange(pasted); refs.current[5]?.focus(); e.preventDefault(); }
  };

  return (
    <div style={{ display: 'flex', gap: 8, justifyContent: 'center', marginBottom: 20 }} onPaste={handlePaste}>
      {Array.from({ length: 6 }).map((_, i) => (
        <input
          key={i}
          ref={(el) => (refs.current[i] = el)}
          type="text"
          inputMode="numeric"
          autoComplete={i === 0 ? 'one-time-code' : 'off'}
          aria-label={`Digit ${i + 1} of 6`}
          maxLength={1}
          value={digits[i] || ''}
          onChange={(e) => handleChange(i, e.target.value)}
          onKeyDown={(e) => handleKeyDown(i, e)}
          style={{
            width: 44, height: 52, textAlign: 'center', fontSize: '1.3rem', fontWeight: 700,
            border: `2px solid ${digits[i] ? '#725C3A' : '#e2e8f0'}`,
            borderRadius: 8, outline: 'none', transition: 'border-color 0.15s',
            background: digits[i] ? '#fdf8f0' : '#fff',
          }}
        />
      ))}
    </div>
  );
}

// ─── Forgot Password Modal ─────────────────────────────────────────────────────
function ForgotPasswordModal({ defaultEmail, onClose }) {
  const [step, setStep] = useState(1);           // 1 = email, 2 = otp + new password
  const [email, setEmail] = useState(defaultEmail || '');
  const [otp, setOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [countdown, setCountdown] = useState(0);
  const timerRef = useRef(null);

  useEffect(() => () => clearInterval(timerRef.current), []);

  const startCountdown = (secs) => {
    setCountdown(secs);
    timerRef.current = setInterval(() => {
      setCountdown((c) => { if (c <= 1) { clearInterval(timerRef.current); return 0; } return c - 1; });
    }, 1000);
  };

  const handleSendOtp = async (e) => {
    e?.preventDefault();
    if (!email.trim()) return toast.error('Enter your email address');
    setLoading(true);
    try {
      const { data } = await forgotPassword(email.trim().toLowerCase());
      toast.success(data.message);
      setStep(2);
      startCountdown(300); // 5-min countdown
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to send OTP');
    } finally {
      setLoading(false);
    }
  };

  const handleReset = async (e) => {
    e.preventDefault();
    if (otp.length < 6) return toast.error('Enter the 6-digit OTP');
    if (!isStrongPassword(newPassword))
      return toast.error('Password must be 8+ chars with uppercase, lowercase, number and special char');

    setLoading(true);
    try {
      const { data } = await resetPassword({ email: email.trim().toLowerCase(), otp, newPassword });
      toast.success(data.message);
      onClose();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Password reset failed');
    } finally {
      setLoading(false);
    }
  };

  const pwdChecks = checkPassword(newPassword);
  const fmt = (s) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;

  return (
    <div
      style={{
        position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.55)',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        zIndex: 2000, padding: 16,
      }}
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div role="dialog" aria-modal="true" aria-labelledby="forgot-password-title" style={{
        background: '#fff', borderRadius: 16, padding: '32px 28px',
        maxWidth: 440, width: '100%', boxShadow: '0 24px 60px rgba(0,0,0,0.18)',
        position: 'relative',
      }}>
        {/* Close button */}
        <button
          onClick={onClose}
          style={{
            position: 'absolute', top: 16, right: 16, border: 'none', background: 'none',
            fontSize: '1.3rem', cursor: 'pointer', color: '#94a3b8', lineHeight: 1,
          }}
          aria-label="Close"
        >×</button>

        {step === 1 ? (
          <>
            <h3 id="forgot-password-title" style={{ margin: '0 0 6px', fontSize: '1.2rem', fontWeight: 700, color: '#1e293b' }}>
              Forgot your password?
            </h3>
            <p style={{ color: '#64748b', fontSize: '0.9rem', margin: '0 0 20px' }}>
              Enter your registered email and we'll send you a 6-digit reset code.
            </p>
            <form onSubmit={handleSendOtp}>
              <div className="form-group">
                <label htmlFor="reset-email">Email Address</label>
                <input
                  id="reset-email"
                  type="email"
                  placeholder="you@email.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  autoFocus
                />
              </div>
              <div style={{ display: 'flex', gap: 10, marginTop: 20 }}>
                <button
                  type="button" onClick={onClose}
                  style={{ flex: 1, padding: '10px', borderRadius: 8, border: '1.5px solid #e2e8f0', background: '#f8fafc', color: '#475569', fontWeight: 600, cursor: 'pointer' }}
                >
                  Cancel
                </button>
                <button
                  type="submit" disabled={loading}
                  className="btn btn-primary"
                  style={{ flex: 2, justifyContent: 'center', padding: '10px' }}
                >
                  {loading ? 'Sending…' : 'Send Reset Code'}
                </button>
              </div>
            </form>
          </>
        ) : (
          <>
            <h3 id="forgot-password-title" style={{ margin: '0 0 4px', fontSize: '1.2rem', fontWeight: 700, color: '#1e293b' }}>
              Enter Reset Code
            </h3>
            <p style={{ color: '#64748b', fontSize: '0.87rem', margin: '0 0 4px' }}>
              A 6-digit code was sent to <strong>{email}</strong>
            </p>
            {countdown > 0 ? (
              <p style={{ color: countdown < 60 ? '#dc2626' : '#64748b', fontSize: '0.8rem', margin: '0 0 16px' }}>
                Code expires in <strong>{fmt(countdown)}</strong>
              </p>
            ) : (
              <p style={{ color: '#dc2626', fontSize: '0.8rem', margin: '0 0 16px' }}>
                Code expired.{' '}
                <button onClick={handleSendOtp} style={{ background: 'none', border: 'none', color: '#725C3A', fontWeight: 600, cursor: 'pointer', padding: 0, fontSize: '0.8rem' }}>
                  Resend
                </button>
              </p>
            )}

            <form onSubmit={handleReset}>
              <OtpInput value={otp} onChange={setOtp} />

              <div className="form-group">
                <label htmlFor="new-password">New Password</label>
                <PasswordInput
                  id="new-password"
                  autoComplete="new-password"
                  placeholder="Min. 8 chars"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  buttonLabel="new password"
                  required
                />
                {newPassword && (
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 3, marginTop: 6, fontSize: '0.73rem' }}>
                    {[
                      [pwdChecks.length, '8+ characters'],
                      [pwdChecks.upper, 'Uppercase (A-Z)'],
                      [pwdChecks.lower, 'Lowercase (a-z)'],
                      [pwdChecks.number, 'Number (0-9)'],
                      [pwdChecks.special, 'Special char (!@#$)'],
                    ].map(([ok, label]) => (
                      <span key={label} style={{ color: ok ? '#16a34a' : '#94a3b8' }}>
                        {ok ? '✓' : '•'} {label}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <div style={{ display: 'flex', gap: 10, marginTop: 20 }}>
                <button
                  type="button" onClick={() => { setStep(1); setOtp(''); setNewPassword(''); }}
                  style={{ flex: 1, padding: '10px', borderRadius: 8, border: '1.5px solid #e2e8f0', background: '#f8fafc', color: '#475569', fontWeight: 600, cursor: 'pointer' }}
                >
                  ← Back
                </button>
                <button
                  type="submit" disabled={loading || otp.length < 6}
                  className="btn btn-primary"
                  style={{ flex: 2, justifyContent: 'center', padding: '10px' }}
                >
                  {loading ? 'Resetting…' : 'Reset Password'}
                </button>
              </div>
            </form>
          </>
        )}
      </div>
    </div>
  );
}

// ─── Main Login Page ──────────────────────────────────────────────────────────
export default function Login() {
  const [form, setForm] = useState({ email: '', password: '' });
  const [loading, setLoading] = useState(false);
  const [showForgot, setShowForgot] = useState(false);
  const { login } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const { data } = await loginApi(form);
      login(data);
      toast.success(`Welcome back, ${data.name}!`);
      navigate(data.role === 'admin' ? '/admin' : '/patient');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Login failed');
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSuccess = async (credentialResponse) => {
    if (!credentialResponse.credential)
      return toast.error('Google sign-in failed: No credential received');
    try {
      const { data } = await googleLogin(credentialResponse.credential);
      login(data);
      toast.success(`Welcome, ${data.name}!`);
      navigate(data.role === 'admin' ? '/admin' : '/patient');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Google sign-in failed');
    }
  };

  return (
    <div className="auth-container">
      <div className="auth-card">
        <div className="auth-logo">
          <img src="/medhavi-physiocare-logo.png?v=20261205-1951" alt="Medhavi Physiocare" />
          <p>Dr. Kshipra Gupta (PT) – Professional Physiotherapy</p>
        </div>
        <h2 className="auth-title">Welcome Back</h2>
        <p className="auth-sub">Sign in to access your account</p>

        <div style={{ marginBottom: 8 }}>
          <GoogleAuthButton
            onSuccess={handleGoogleSuccess}
            onError={() => toast.error('Google sign-in was cancelled or failed')}
            text="continue_with"
          />
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 12, margin: '16px 0' }}>
          <div style={{ flex: 1, height: 1, background: '#e2e8f0' }} />
          <span style={{ color: '#94a3b8', fontSize: '0.8rem', whiteSpace: 'nowrap' }}>or sign in directly</span>
          <div style={{ flex: 1, height: 1, background: '#e2e8f0' }} />
        </div>

        <form onSubmit={handleSubmit}>
            <div className="form-group">
              <label htmlFor="login-email">Email Address</label>
              <input
                id="login-email" autoComplete="email"
                type="email" placeholder="your@email.com" value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })} required
              />
            </div>
            <div className="form-group">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
                <label htmlFor="login-password" style={{ marginBottom: 0 }}>Password</label>
                <button
                  type="button"
                  onClick={() => setShowForgot(true)}
                  style={{
                    background: 'none', border: 'none', color: '#725C3A',
                    fontSize: '0.8rem', fontWeight: 600, cursor: 'pointer', padding: 0,
                  }}
                >
                  Forgot password?
                </button>
              </div>
              <PasswordInput
                id="login-password" autoComplete="current-password" placeholder="••••••••" value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                buttonLabel="password"
                required style={{ marginTop: 6 }}
              />
            </div>
            <button
              type="submit" className="btn btn-primary"
              style={{ width: '100%', justifyContent: 'center', padding: '12px' }}
              disabled={loading}
            >
              {loading ? 'Signing in…' : 'Sign In'}
            </button>
          </form>

        <div className="auth-footer">
          Don't have an account? <Link to="/register">Create one</Link>
        </div>
        <div className="auth-footer" style={{ marginTop: 8 }}>
          <Link to="/">← Back to home</Link>
        </div>
      </div>

      {showForgot && (
        <ForgotPasswordModal
          defaultEmail={form.email}
          onClose={() => setShowForgot(false)}
        />
      )}
    </div>
  );
}
