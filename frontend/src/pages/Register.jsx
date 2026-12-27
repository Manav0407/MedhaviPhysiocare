import { useState, useEffect, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import {
  register as registerApi,
  sendOtp,
  googleLogin,
} from '../services/api';
import PasswordInput from '../components/PasswordInput';
import toast from 'react-hot-toast';
import GoogleAuthButton from '../components/GoogleAuthButton';

const OTP_TTL = 300; // 5 minutes in seconds
const RESEND_COOLDOWN = 60; // 60 seconds

export default function Register() {
  const [form, setForm] = useState({ name: '', email: '', password: '', phone: '', gender: '', dateOfBirth: '' });
  const [step, setStep] = useState(1); // 1 = form, 2 = otp
  const [otp, setOtp] = useState(['', '', '', '', '', '']);
  const [sending, setSending] = useState(false);
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [cooldown, setCooldown] = useState(0);   // resend cooldown
  const [otpExpiry, setOtpExpiry] = useState(0); // seconds until OTP expires
  const cooldownRef = useRef(null);
  const expiryRef = useRef(null);
  const otpRefs = useRef([]);
  const { login } = useAuth();
  const navigate = useNavigate();

  const set = (field) => (e) => setForm({ ...form, [field]: e.target.value });

  // Cooldown countdown
  useEffect(() => {
    if (cooldown <= 0) return;
    cooldownRef.current = setInterval(() => setCooldown(c => { if (c <= 1) { clearInterval(cooldownRef.current); return 0; } return c - 1; }), 1000);
    return () => clearInterval(cooldownRef.current);
  }, [cooldown]);

  // OTP expiry countdown
  useEffect(() => {
    if (otpExpiry <= 0) return;
    expiryRef.current = setInterval(() => setOtpExpiry(e => { if (e <= 1) { clearInterval(expiryRef.current); return 0; } return e - 1; }), 1000);
    return () => clearInterval(expiryRef.current);
  }, [otpExpiry]);

  const formatTime = (secs) => `${String(Math.floor(secs / 60)).padStart(2, '0')}:${String(secs % 60).padStart(2, '0')}`;

  const handleGoogleSignUp = async (credentialResponse) => {
    if (!credentialResponse.credential)
      return toast.error('Google sign-up failed: No credential received');

    setGoogleLoading(true);
    try {
      const { data } = await googleLogin(credentialResponse.credential);
      login(data);
      toast.success(`Welcome, ${data.name}!`);
      navigate(data.role === 'admin' ? '/admin' : '/patient');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Google sign-up failed');
    } finally {
      setGoogleLoading(false);
    }
  };

  const handleSendOtp = async (e) => {
    if (e) e.preventDefault();
    if (!form.name || !form.email || !form.password)
      return toast.error('Please fill in name, email and password');
    if (!/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,}$/.test(form.password))
      return toast.error('Use 8+ characters with uppercase, lowercase, number, and special character');

    setSending(true);
    try {
      const { data } = await sendOtp(form.email);
      toast.success(data.message);
      setStep(2);
      setOtp(['', '', '', '', '', '']);
      setCooldown(RESEND_COOLDOWN);
      setOtpExpiry(OTP_TTL);
      setTimeout(() => otpRefs.current[0]?.focus(), 100);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to send OTP');
    } finally {
      setSending(false);
    }
  };

  const handleOtpChange = (index, value) => {
    if (!/^\d?$/.test(value)) return; // digits only
    const next = [...otp];
    next[index] = value;
    setOtp(next);
    if (value && index < 5) otpRefs.current[index + 1]?.focus();
  };

  const handleOtpKeyDown = (index, e) => {
    if (e.key === 'Backspace' && !otp[index] && index > 0) {
      otpRefs.current[index - 1]?.focus();
    }
  };

  const handleOtpPaste = (e) => {
    const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6);
    if (pasted.length === 6) {
      setOtp(pasted.split(''));
      otpRefs.current[5]?.focus();
      e.preventDefault();
    }
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    const otpStr = otp.join('');
    if (otpStr.length < 6) return toast.error('Enter the 6-digit OTP');
    if (otpExpiry === 0) return toast.error('OTP has expired. Please request a new one.');

    setLoading(true);
    try {
      const { data } = await registerApi({ ...form, otp: otpStr });
      login(data);
      toast.success('Email verified! Welcome to PhysioCare.');
      navigate('/patient');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Registration failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-container">
      <div className="auth-card" style={{ maxWidth: 520 }}>
        <div className="auth-logo">
          <img src="/medhavi-physiocare-logo.png?v=20261205-1951" alt="Medhavi Physiocare" />
          <p>Dr. Kshipra Gupta (PT) – Professional Physiotherapy</p>
        </div>

        {step === 1 ? (
          <>
            <h2 className="auth-title">Create Account</h2>
            <p className="auth-sub">Register to book and manage your appointments</p>

            {/* Google sign-up uses the same ID-token flow as login. */}
            <div style={{ width: '100%' }}>
              <GoogleAuthButton
                onSuccess={handleGoogleSignUp}
                onError={() => toast.error('Google sign-up was cancelled or failed')}
                text="signup_with"
              />
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 12, margin: '16px 0' }}>
              <div style={{ flex: 1, height: 1, background: '#e2e8f0' }} />
              <span style={{ color: '#94a3b8', fontSize: '0.8rem', whiteSpace: 'nowrap' }}>or register directly</span>
              <div style={{ flex: 1, height: 1, background: '#e2e8f0' }} />
            </div>

            <form onSubmit={handleSendOtp}>
              <div className="form-row">
                <div className="form-group">
                  <label htmlFor="register-name">Full Name *</label>
                  <input id="register-name" autoComplete="name" placeholder="John Smith" value={form.name} onChange={set('name')} required />
                </div>
                <div className="form-group">
                  <label htmlFor="register-phone">Phone Number (optional)</label>
                  <input id="register-phone" type="tel" autoComplete="tel" placeholder="+91 98765 43210" value={form.phone} onChange={set('phone')} />
                </div>
              </div>
              <div className="form-group">
                <label htmlFor="register-email">Email Address *</label>
                <input id="register-email" type="email" autoComplete="email" placeholder="you@email.com" value={form.email} onChange={set('email')} required />
              </div>
              <div className="form-group">
                <label htmlFor="register-password">Password *</label>
                <PasswordInput id="register-password" autoComplete="new-password" placeholder="8+ characters with uppercase, lowercase, number and symbol" value={form.password} onChange={set('password')} required />
              </div>
              <div className="form-row">
                <div className="form-group">
                  <label>Date of Birth</label>
                  <input type="date" max={new Date().toISOString().slice(0, 10)} value={form.dateOfBirth} onChange={set('dateOfBirth')} />
                </div>
                <div className="form-group">
                  <label>Gender</label>
                  <select value={form.gender} onChange={set('gender')}>
                    <option value="">Select</option>
                    <option value="male">Male</option>
                    <option value="female">Female</option>
                    <option value="other">Other</option>
                  </select>
                </div>
              </div>
              <button type="submit" className="btn btn-primary" style={{ width: '100%', justifyContent: 'center', padding: '12px' }} disabled={sending}>
                {sending ? 'Sending OTP...' : 'Send Verification OTP'}
              </button>
            </form>
          </>
        ) : (
          <>
            <h2 className="auth-title">Verify Your Email</h2>
            <p className="auth-sub">
              We sent a verification code to <strong>{form.email}</strong>
            </p>

            {/* OTP expiry banner */}
            {otpExpiry > 0 ? (
              <div style={{ textAlign: 'center', marginBottom: 16, fontSize: '0.83rem', color: otpExpiry < 60 ? '#dc2626' : '#64748b' }}>
                OTP expires in <strong>{formatTime(otpExpiry)}</strong>
              </div>
            ) : (
              <div style={{ textAlign: 'center', marginBottom: 16, padding: '8px 16px', background: '#fee2e2', color: '#991b1b', borderRadius: 8, fontSize: '0.85rem' }}>
                OTP expired. Please request a new one.
              </div>
            )}

            <form onSubmit={handleRegister}>
              {/* 6-box OTP input */}
              <div style={{ display: 'flex', gap: 10, justifyContent: 'center', marginBottom: 24 }} onPaste={handleOtpPaste}>
                {otp.map((digit, i) => (
                  <input
                    key={i}
                    ref={el => otpRefs.current[i] = el}
                    type="text"
                    inputMode="numeric"
                    autoComplete={i === 0 ? 'one-time-code' : 'off'}
                    aria-label={`Digit ${i + 1} of 6`}
                    maxLength={1}
                    value={digit}
                    onChange={e => handleOtpChange(i, e.target.value)}
                    onKeyDown={e => handleOtpKeyDown(i, e)}
                    style={{
                      width: 48, height: 56, textAlign: 'center', fontSize: '1.4rem', fontWeight: 700,
                      border: '2px solid', borderColor: digit ? '#0e7490' : '#e2e8f0',
                      borderRadius: 10, outline: 'none', transition: 'border-color 0.15s',
                      background: digit ? '#f0f9ff' : '#fff',
                    }}
                  />
                ))}
              </div>

              <button type="submit" className="btn btn-primary" style={{ width: '100%', justifyContent: 'center', padding: '12px' }} disabled={loading || otpExpiry === 0}>
                {loading ? 'Verifying...' : 'Verify & Create Account'}
              </button>
            </form>

            <div style={{ textAlign: 'center', marginTop: 16, fontSize: '0.87rem', color: '#64748b' }}>
              Didn't receive it?{' '}
              {cooldown > 0 ? (
                <span style={{ color: '#94a3b8' }}>Resend in {cooldown}s</span>
              ) : (
                <button
                  onClick={handleSendOtp}
                  style={{ background: 'none', border: 'none', color: '#0e7490', fontWeight: 600, cursor: 'pointer', fontSize: '0.87rem', padding: 0 }}
                >
                  Resend OTP
                </button>
              )}
            </div>

            <div style={{ textAlign: 'center', marginTop: 12 }}>
              <button
                onClick={() => setStep(1)}
                style={{ background: 'none', border: 'none', color: '#64748b', cursor: 'pointer', fontSize: '0.85rem', textDecoration: 'underline' }}
              >
                ← Change email / details
              </button>
            </div>
          </>
        )}

        <div className="auth-footer" style={{ marginTop: 16 }}>
          Already have an account? <Link to="/login">Sign in</Link>
        </div>
        <div className="auth-footer" style={{ marginTop: 8 }}>
          <Link to="/">← Back to home</Link>
        </div>
      </div>
    </div>
  );
}
