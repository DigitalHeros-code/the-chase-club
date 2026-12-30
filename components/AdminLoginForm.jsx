'use client';

import React, { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { Shield, AlertCircle, CheckCircle2 } from 'lucide-react';
import FormStage, { StageCard } from './FormStage';

// Used two ways: as a bottom sheet (pass onClose) launched from the account
// sheet, and as the inline gate shown on /admin when not signed in as admin.
// Either way it only ever checks the private ADMIN_EMAIL/ADMIN_PASSWORD env
// credentials — never the runner signup/login system.
export default function AdminLoginForm({ onClose, onSuccess }) {
  const { adminLogin, forgotPassword } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  // Forgot password: mode 'forgot' emails a 6-digit code to the admin
  // recovery inbox, then takes the code plus a new admin password.
  const [mode, setMode] = useState('login'); // login | forgot
  const [step, setStep] = useState('email'); // email | code
  const [code, setCode] = useState('');
  const [confirm, setConfirm] = useState('');
  const [notice, setNotice] = useState('');
  const [resendIn, setResendIn] = useState(0);
  useEffect(() => {
    if (resendIn <= 0) return undefined;
    const t = setTimeout(() => setResendIn((n) => n - 1), 1000);
    return () => clearTimeout(t);
  }, [resendIn]);

  const goMode = (next) => {
    setMode(next);
    setStep('email');
    setError('');
    setNotice('');
    setPassword('');
    setConfirm('');
    setCode('');
  };

  const sendCode = async (e) => {
    e?.preventDefault();
    setError('');
    setNotice('');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError('Enter the admin ID (email).');
      return;
    }
    setBusy(true);
    const res = await forgotPassword({ action: 'send', email: email.trim(), admin: true });
    setBusy(false);
    if (!res.success) {
      setError(res.error);
      return;
    }
    setStep('code');
    setCode('');
    setResendIn(30);
    setNotice(`We sent a 6-digit code to ${res.sentTo || 'the admin recovery inbox'}. It works for 10 minutes. Check Spam too.`);
  };

  const handleReset = async (e) => {
    e.preventDefault();
    setError('');
    if (code.length !== 6) return setError('Enter the 6-digit code from the email.');
    if (password.length < 6) return setError('New password must be at least 6 characters.');
    if (password !== confirm) return setError('Passwords do not match.');
    setBusy(true);
    const res = await forgotPassword({ action: 'reset', email: email.trim(), code, password });
    setBusy(false);
    if (!res.success) {
      setError(res.error || 'Something went wrong.');
      return;
    }
    if (onSuccess) onSuccess(res.user);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    const res = await adminLogin(email.trim(), password);
    setBusy(false);
    if (!res.success) {
      setError(res.error || 'Admin sign in failed.');
      return;
    }
    if (onSuccess) onSuccess(res.user);
  };

  const formContent = (
    <StageCard
      icon={<Shield size={26} />}
      title={mode === 'forgot' ? 'Reset admin password' : 'Admin access'}
      sub={mode === 'forgot'
        ? (step === 'email' ? 'We’ll email a 6-digit code to the admin inbox.' : 'Enter the code and pick a new password.')
        : 'For Club Admin only.'}
    >
      {error && (
        <div className="form-error-banner" role="alert">
          <AlertCircle size={16} />
          <span>{error}</span>
        </div>
      )}
      {notice && !error && (
        <div className="form-notice-banner" role="status">
          <CheckCircle2 size={16} />
          <span>{notice}</span>
        </div>
      )}

      {mode === 'forgot' && (
        <form onSubmit={step === 'email' ? sendCode : handleReset}>
          <div className="form-group">
            <label htmlFor="admin-forgot-id">Admin ID</label>
            <input
              id="admin-forgot-id"
              type="email"
              name="chase-admin-forgot-id"
              required
              className="input-field"
              placeholder="admin@thechaseclub.in"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="off"
              inputMode="email"
              readOnly={step === 'code'}
            />
          </div>

          {step === 'code' && (
            <>
              <div className="form-group">
                <label htmlFor="admin-forgot-code">6-digit code</label>
                <input
                  id="admin-forgot-code"
                  type="text"
                  name="chase-admin-forgot-code"
                  required
                  className="input-field otp-field"
                  placeholder="••••••"
                  value={code}
                  onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  autoComplete="one-time-code"
                  inputMode="numeric"
                  maxLength={6}
                />
              </div>
              <div className="form-group">
                <label htmlFor="admin-forgot-password">New admin password</label>
                <input
                  id="admin-forgot-password"
                  type="password"
                  name="chase-admin-forgot-password"
                  required
                  className="input-field"
                  placeholder="At least 6 characters"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete="new-password"
                />
              </div>
              <div className="form-group">
                <label htmlFor="admin-forgot-confirm">Confirm new password</label>
                <input
                  id="admin-forgot-confirm"
                  type="password"
                  name="chase-admin-forgot-confirm"
                  required
                  className="input-field"
                  placeholder="Type it again"
                  value={confirm}
                  onChange={(e) => setConfirm(e.target.value)}
                  autoComplete="new-password"
                />
              </div>
            </>
          )}

          <button type="submit" className="btn btn-accent btn-block" disabled={busy}>
            <span>
              {step === 'email'
                ? (busy ? 'Sending code…' : 'Send code')
                : (busy ? 'Saving…' : 'Set new password & enter')}
            </span>
          </button>

          {step === 'code' && (
            <p className="stage-foot">
              {resendIn > 0
                ? <span>Resend code in {resendIn}s</span>
                : <button type="button" className="text-link" disabled={busy} onClick={sendCode}>Resend code</button>}
            </p>
          )}
          <p className="stage-foot">
            Remembered it? <button type="button" className="text-link" onClick={() => goMode('login')}>Back to admin sign in</button>
          </p>
        </form>
      )}

      {mode === 'login' && (
      <form onSubmit={handleSubmit}>
        <div className="form-group">
          <label htmlFor="admin-id">Admin ID</label>
          <input
            id="admin-id"
            type="email"
            name="chase-admin-id"
            required
            className="input-field"
            placeholder="admin@thechaseclub.in"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            autoComplete="off"
            inputMode="email"
          />
        </div>
        <div className="form-group">
          <label htmlFor="admin-password">Password</label>
          <input
            id="admin-password"
            type="password"
            name="chase-admin-password"
            required
            className="input-field"
            placeholder="••••••••"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="off"
          />
          <div className="forgot-row">
            <button type="button" className="text-link subtle" onClick={() => goMode('forgot')}>Forgot password?</button>
          </div>
        </div>

        <button type="submit" className="btn btn-accent btn-block" disabled={busy}>
          <span>{busy ? 'Signing in…' : 'Sign in'}</span>
        </button>
      </form>
      )}
    </StageCard>
  );

  if (onClose) return <FormStage label="Admin sign in" onClose={onClose}>{formContent}</FormStage>;
  return <main className="stage-inline">{formContent}</main>;
}
