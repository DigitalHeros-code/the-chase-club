'use client';

import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { Shield, Lock, ArrowRight, AlertCircle, X } from 'lucide-react';

// Used two ways: as a bottom sheet (pass onClose) launched from the account
// sheet, and as the inline gate shown on /admin when not signed in as admin.
// Either way it only ever checks the private ADMIN_EMAIL/ADMIN_PASSWORD env
// credentials — never the runner signup/login system.
export default function AdminLoginForm({ onClose, onSuccess }) {
  const { adminLogin } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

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
    <>
      <div className="sheet-header">
        <div className="sheet-logo badge-ink">
          <Shield size={26} />
        </div>
        <h2 className="sheet-title">Admin Access</h2>
        <p className="sheet-sub">Private sign-in for Club Admin only. Runners use the regular Sign In.</p>
      </div>

      {error && (
        <div className="form-error-banner" role="alert">
          <AlertCircle size={16} />
          <span>{error}</span>
        </div>
      )}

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
        </div>

        <button type="submit" className="btn btn-primary btn-block" disabled={busy} style={{ marginTop: 6 }}>
          <Lock size={16} />
          <span>{busy ? 'Signing in…' : 'Enter Control Centre'}</span>
          <ArrowRight size={16} />
        </button>
      </form>
    </>
  );

  if (onClose) {
    return (
      <div className="sheet-overlay" onClick={onClose}>
        <div className="sheet" role="dialog" aria-modal="true" aria-label="Admin login" onClick={(e) => e.stopPropagation()}>
          <div className="sheet-grabber" />
          <button type="button" className="icon-btn sheet-close" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
          {formContent}
        </div>
      </div>
    );
  }

  return (
    <main className="container" style={{ padding: '12px 16px 24px' }}>
      <div className="sheet sheet-static">
        {formContent}
      </div>
    </main>
  );
}
