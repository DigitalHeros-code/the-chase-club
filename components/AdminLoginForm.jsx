'use client';

import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { Shield, Lock, ArrowRight, AlertCircle, X } from 'lucide-react';

// Used two ways: as a corner modal (pass onClose) launched from the navbar,
// and as the inline gate shown on /admin when not signed in as admin.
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
      <div className="portal-header">
        <div className="brand-mark-sm" style={{ background: 'var(--text-main)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <Shield size={24} color="var(--bg-base)" />
        </div>
        <h2 className="portal-title">Admin Access</h2>
        <p className="portal-sub">Private sign-in for Club Admin only. Runners use the regular Sign In / Register.</p>
      </div>

      {error && (
        <div className="form-error-banner">
          <AlertCircle size={16} />
          <span>{error}</span>
        </div>
      )}

      <form onSubmit={handleSubmit}>
        <div className="form-group">
          <label>Admin ID *</label>
          <input
            type="email"
            name="chase-admin-id"
            required
            className="input-field"
            placeholder="admin@thechaseclub.in"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            autoComplete="off"
          />
        </div>
        <div className="form-group">
          <label>Password *</label>
          <input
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

        <button type="submit" className="btn btn-primary btn-block" disabled={busy}>
          <Lock size={16} />
          <span>{busy ? 'Signing in…' : 'Enter Control Centre'}</span>
          <ArrowRight size={16} />
        </button>
      </form>
    </>
  );

  if (onClose) {
    return (
      <div className="login-portal-overlay" onClick={onClose}>
        <div className="login-portal-card" onClick={(e) => e.stopPropagation()}>
          <button type="button" className="modal-close-btn" onClick={onClose} aria-label="Close">
            <X size={20} />
          </button>
          {formContent}
        </div>
      </div>
    );
  }

  return (
    <div style={{ minHeight: '70vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '40px 16px' }}>
      <div className="login-portal-card" style={{ position: 'static', maxWidth: 420 }}>
        {formContent}
      </div>
    </div>
  );
}
