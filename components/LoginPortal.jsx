'use client';

import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { Lock, ArrowRight, AlertCircle, X } from 'lucide-react';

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

  // Signing up or signing in never needs admin approval — everyone gets
  // straight into the site. Approval only applies to a request to join a
  // run (which unlocks that run's details) or to play the club games.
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
    const res = await register({ name, email: email.trim(), phone: digits, password, instagram });
    setBusy(false);
    handleAuthResult(res);
  };

  const switchTab = (next) => {
    setTab(next);
    setError('');
  };

  return (
    <div className="sheet-overlay" onClick={onCancel}>
      <div className="sheet" role="dialog" aria-modal="true" aria-labelledby="login-title" onClick={(e) => e.stopPropagation()}>
        <div className="sheet-grabber" />
        <button type="button" className="icon-btn sheet-close" onClick={onCancel} aria-label="Close">
          <X size={18} />
        </button>

        <div className="sheet-header">
          <div className="sheet-logo">
            <img src="/assets/chase-club-logo.jpg" alt="" />
          </div>
          <h2 className="sheet-title" id="login-title">{tab === 'login' ? 'Welcome back' : 'Join the crew'}</h2>
          <p className="sheet-sub">
            {tab === 'login' ? 'Sign in to request a run or play the games.' : 'Free and instant. No approval needed to sign up.'}
          </p>
        </div>

        <div className="segmented" role="tablist" style={{ marginBottom: 18 }}>
          <button type="button" role="tab" aria-selected={tab === 'login'} className={tab === 'login' ? 'active' : ''} onClick={() => switchTab('login')}>Sign In</button>
          <button type="button" role="tab" aria-selected={tab === 'register'} className={tab === 'register' ? 'active' : ''} onClick={() => switchTab('register')}>Register</button>
        </div>

        {error && (
          <div className="form-error-banner" role="alert">
            <AlertCircle size={16} />
            <span>{error}</span>
          </div>
        )}

        {tab === 'login' && (
          <form onSubmit={handleLogin}>
            <div className="form-group">
              <label htmlFor="login-email">Gmail Address</label>
              <input
                id="login-email"
                type="email"
                name="chase-login-email"
                required
                className="input-field"
                placeholder="aarav.runs@gmail.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoComplete="email"
                inputMode="email"
              />
            </div>
            <div className="form-group">
              <label htmlFor="login-password">Password</label>
              <input
                id="login-password"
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

            <button type="submit" className="btn btn-accent btn-block" disabled={busy} style={{ marginTop: 6 }}>
              <Lock size={16} />
              <span>{busy ? 'Signing in…' : 'Sign In'}</span>
            </button>

            <p className="sheet-note">
              New here? <button type="button" className="text-link" onClick={() => switchTab('register')}>Create an account</button>
            </p>
          </form>
        )}

        {tab === 'register' && (
          <form onSubmit={handleRegister}>
            <div className="form-group">
              <label htmlFor="reg-name">Your Name</label>
              <input
                id="reg-name"
                type="text"
                required
                className="input-field"
                placeholder="Aarav Sharma"
                value={name}
                onChange={(e) => setName(e.target.value)}
                autoComplete="name"
              />
            </div>

            <div className="form-group">
              <label htmlFor="reg-email">Gmail Address</label>
              <input
                id="reg-email"
                type="email"
                name="chase-register-email"
                required
                className="input-field"
                placeholder="aarav.runs@gmail.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoComplete="email"
                inputMode="email"
              />
            </div>

            <div className="form-group">
              <label htmlFor="reg-phone">Mobile Number</label>
              <div className="phone-input-wrap">
                <span className="phone-prefix">+91</span>
                <input
                  id="reg-phone"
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
                <label htmlFor="reg-password">Password</label>
                <input
                  id="reg-password"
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
                <label htmlFor="reg-confirm">Confirm Password</label>
                <input
                  id="reg-confirm"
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
              <label htmlFor="reg-ig">Instagram Handle (optional)</label>
              <input
                id="reg-ig"
                type="text"
                className="input-field"
                placeholder="@aarav_runs"
                value={instagram}
                onChange={(e) => setInstagram(e.target.value)}
                autoCapitalize="none"
                autoCorrect="off"
              />
            </div>

            <button type="submit" className="btn btn-accent btn-block" disabled={busy} style={{ marginTop: 6 }}>
              <span>{busy ? 'Creating account…' : 'Create Account'}</span>
              <ArrowRight size={16} />
            </button>

            <p className="sheet-note">
              Already registered? <button type="button" className="text-link" onClick={() => switchTab('login')}>Sign in instead</button>
            </p>
          </form>
        )}

        <div className="sheet-footer-link">
          <button type="button" className="text-link subtle" onClick={onCancel}>
            Browse as guest &rarr;
          </button>
        </div>
      </div>
    </div>
  );
}
