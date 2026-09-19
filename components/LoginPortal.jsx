'use client';

import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { Lock, ArrowRight, AlertCircle } from 'lucide-react';

const PACE_OPTIONS = ['< 5:00 min/km', '5:00–6:00 min/km', '6:00–7:00 min/km', 'Beginner / Walk-Run'];
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function LoginPortal({ onComplete, onCancel }) {
  const { login, register } = useAuth();

  const [tab, setTab] = useState('login'); // login | register
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  // Shared
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  // Register-only
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [instagram, setInstagram] = useState('');
  const [pace, setPace] = useState(PACE_OPTIONS[1]);

  // Signing up or signing in never needs admin approval — everyone gets
  // straight into the site. Approval only ever gates seeing full run
  // details and reserving a spot, which the events section itself handles.
  const handleAuthResult = (res) => {
    if (!res.success) {
      setError(res.error || 'Something went wrong.');
      return;
    }
    if (onComplete) onComplete(res.user);
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    const res = await login(email.trim(), password);
    setBusy(false);
    handleAuthResult(res);
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    setError('');

    if (!EMAIL_RE.test(email.trim())) {
      setError('Enter a valid Gmail address.');
      return;
    }
    const digits = phone.replace(/\D/g, '');
    if (digits.length !== 10) {
      setError('Enter a valid 10-digit mobile number.');
      return;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setBusy(true);
    const res = await register({ name, email: email.trim(), phone: digits, password, instagram, pace });
    setBusy(false);
    handleAuthResult(res);
  };

  const switchTab = (next) => {
    setTab(next);
    setError('');
  };

  return (
    <div className="login-portal-overlay" onClick={onCancel}>
      <div className="login-portal-card" onClick={(e) => e.stopPropagation()}>

        <div className="portal-header">
          <div className="brand-mark-sm">
            <img src="/assets/chase-club-logo.jpg" alt="The Chase Club" />
          </div>
          <h2 className="portal-title">The Chase Club</h2>
          <p className="portal-sub">Sign in to view runs and reserve your spot.</p>
        </div>

        <div className="auth-tab-switch">
          <button type="button" className={tab === 'login' ? 'active' : ''} onClick={() => switchTab('login')}>Sign In</button>
          <button type="button" className={tab === 'register' ? 'active' : ''} onClick={() => switchTab('register')}>Register</button>
        </div>

        {error && (
          <div className="form-error-banner">
            <AlertCircle size={16} />
            <span>{error}</span>
          </div>
        )}

        {tab === 'login' && (
          <form onSubmit={handleLogin}>
            <div className="form-group">
              <label>Gmail Address *</label>
              <input
                type="email"
                name="chase-login-email"
                required
                className="input-field"
                placeholder="aarav.runs@gmail.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoComplete="email"
              />
            </div>
            <div className="form-group">
              <label>Password *</label>
              <input
                type="password"
                name="chase-login-password"
                required
                className="input-field"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="current-password"
              />
            </div>

            <button type="submit" className="btn btn-primary btn-block" disabled={busy}>
              <Lock size={16} />
              <span>{busy ? 'Signing in…' : 'Sign In'}</span>
            </button>

            <p className="portal-note">
              New here? <button type="button" className="portal-inline-link" onClick={() => switchTab('register')}>Register for the website</button>
            </p>
          </form>
        )}

        {tab === 'register' && (
          <form onSubmit={handleRegister} className="portal-scroll-form">
            <div className="form-group">
              <label>Your Name *</label>
              <input
                type="text"
                required
                className="input-field"
                placeholder="Aarav Sharma"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>

            <div className="form-group">
              <label>Gmail Address *</label>
              <input
                type="email"
                name="chase-register-email"
                required
                className="input-field"
                placeholder="aarav.runs@gmail.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoComplete="email"
              />
            </div>

            <div className="form-group">
              <label>Mobile Number *</label>
              <div className="phone-input-wrap">
                <span className="phone-prefix">+91</span>
                <input
                  type="tel"
                  name="chase-register-phone"
                  required
                  inputMode="numeric"
                  maxLength={10}
                  className="input-field phone-field"
                  placeholder="98765 43210"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
                  autoComplete="tel-national"
                />
              </div>
            </div>

            <div className="form-grid-2">
              <div className="form-group">
                <label>Password *</label>
                <input
                  type="password"
                  name="chase-register-password"
                  required
                  className="input-field"
                  placeholder="Min 6 characters"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete="new-password"
                />
              </div>
              <div className="form-group">
                <label>Confirm Password *</label>
                <input
                  type="password"
                  name="chase-register-confirm-password"
                  required
                  className="input-field"
                  placeholder="Re-enter password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  autoComplete="new-password"
                />
              </div>
            </div>

            <div className="form-group">
              <label>Instagram Handle (optional)</label>
              <input
                type="text"
                className="input-field"
                placeholder="@aarav_runs"
                value={instagram}
                onChange={(e) => setInstagram(e.target.value)}
              />
            </div>

            <div className="form-group">
              <label>Typical Pace</label>
              <div className="pace-grid-selector">
                {PACE_OPTIONS.map((p) => (
                  <label key={p} className={`pace-option-card ${pace === p ? 'selected' : ''}`}>
                    <input type="radio" name="paceGroup" checked={pace === p} onChange={() => setPace(p)} />
                    <span>{p}</span>
                  </label>
                ))}
              </div>
            </div>

            <button type="submit" className="btn btn-primary btn-block" disabled={busy}>
              <span>{busy ? 'Creating account…' : 'Register For The Website'}</span>
              <ArrowRight size={16} />
            </button>

            <p className="portal-note">
              Already registered? <button type="button" className="portal-inline-link" onClick={() => switchTab('login')}>Sign in instead</button>
            </p>
          </form>
        )}

        <div className="portal-guest-link">
          <button type="button" onClick={onCancel}>
            Or browse as guest without signing in &rarr;
          </button>
        </div>
      </div>
    </div>
  );
}
