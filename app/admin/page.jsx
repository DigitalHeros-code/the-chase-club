'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import Navbar from '../../components/Navbar';
import Footer from '../../components/Footer';
import AdminLoginForm from '../../components/AdminLoginForm';
import { useAuth } from '../../context/AuthContext';
import { useEvents } from '../../context/EventContext';
import { useLiveSync } from '../../context/LiveSyncContext';
import { shrinkImage } from '../../lib/shrinkImage';
import {
  Shield, Plus, Trash2, RefreshCw, Calendar, MapPin, Clock, Users,
  LogOut, AlertTriangle, CheckCircle2, X, Eye, Check, Ban, UserCheck, Timer, Gamepad2, ChevronDown,
  Pencil, ImagePlus, Save, Receipt, IndianRupee
} from 'lucide-react';
import { GENDERS, SOURCES, labelOf } from '../../lib/registration';

// Must match the ids in lib/games.js GAME_PATHS.
const HOSTED_GAMES = [
  { id: 'thechase', title: 'TheChase' },
  { id: 'infection', title: 'Infection' },
  { id: 'hunt', title: 'Treasure Hunt' }
];

const EMPTY_RUN = {
  title: '', runNumber: '', dateISO: '', startTime: '06:30', category: '', distance: '',
  venue: '', location: '', mapsUrl: '', priceFrom: '', priceLabel: '', spots: '', partner: '',
  status: 'upcoming', description: '', pacers: '', posterUrl: ''
};

// Fills the run form from a saved run (for editing).
function runToForm(evt) {
  return {
    ...Object.fromEntries(Object.keys(EMPTY_RUN).map((k) => [k, evt[k] ?? EMPTY_RUN[k]])),
    runNumber: evt.runNumber ? String(evt.runNumber) : '',
    priceFrom: evt.priceFrom ? String(evt.priceFrom) : '',
    spots: evt.spots ? String(evt.spots) : '',
    pacers: Array.isArray(evt.pacers) ? evt.pacers.join(', ') : ''
  };
}

const shrinkPoster = (file) => shrinkImage(file);

export default function AdminPage() {
  const { user, token, logout, loading } = useAuth();
  const liveEvent = useLiveSync();
  const {
    events, addEvent, updateEvent, removeEvent, removeAllEvents, resetDefaultEvents, registrations,
    nextRun, updateNextRun, clearNextRun, payment, updatePayment
  } = useEvents();
  const router = useRouter();
  const [nextRunForm, setNextRunForm] = useState({ date: '', time: '', location: '' });

  useEffect(() => {
    if (nextRun?.dateTimeISO) {
      const d = new Date(nextRun.dateTimeISO);
      const pad = (n) => String(n).padStart(2, '0');
      setNextRunForm({
        date: `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`,
        time: `${pad(d.getHours())}:${pad(d.getMinutes())}`,
        location: nextRun.location || ''
      });
    } else {
      setNextRunForm({ date: '', time: '', location: '' });
    }
  }, [nextRun]);

  const [showAddForm, setShowAddForm] = useState(false);
  const [showRegistrations, setShowRegistrations] = useState(false);
  const [confirmClearAll, setConfirmClearAll] = useState(false);
  const [successMsg, setSuccessMsg] = useState('');
  // Registered members (sign-up is free; nothing to approve here).
  const [runnerRequests, setRunnerRequests] = useState([]);
  const [showMembers, setShowMembers] = useState(false);
  // Requests to join a run or play the games: the only thing admin approves.
  const [joinRequests, setJoinRequests] = useState([]);
  const [requestsFilter, setRequestsFilter] = useState('pending');
  const [newEvent, setNewEvent] = useState(EMPTY_RUN);
  // null while posting a new run; the run's id while editing one.
  const [editingId, setEditingId] = useState(null);
  // A freshly picked poster (shrunk data URL) waiting to be uploaded on save.
  const [posterDraft, setPosterDraft] = useState('');
  const [posterBusy, setPosterBusy] = useState(false);
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  // Run id whose poster is uploading from the run list.
  const [rowPosterBusy, setRowPosterBusy] = useState(null);
  // Payment screen shown to runners in the registration form.
  const [paymentForm, setPaymentForm] = useState({ upiId: '', payeeName: '', qrUrl: '', note: '' });
  const [qrDraft, setQrDraft] = useState('');
  const [paymentSaving, setPaymentSaving] = useState(false);
  // The payment screenshot being viewed: { name, amount, url, error }.
  const [proof, setProof] = useState(null);

  useEffect(() => {
    setPaymentForm({
      upiId: payment?.upiId || '',
      payeeName: payment?.payeeName || '',
      qrUrl: payment?.qrUrl || '',
      note: payment?.note || ''
    });
  }, [payment]);

  const loadRequests = useCallback(async () => {
    if (!token) return;
    try {
      const res = await fetch('/api/users', { headers: { Authorization: `Bearer ${token}` } });
      const data = await res.json();
      if (data.success) setRunnerRequests(data.users);
    } catch (err) {
      // non-critical
    }
  }, [token]);

  const loadJoinRequests = useCallback(async () => {
    if (!token) return;
    try {
      const res = await fetch('/api/requests', { headers: { Authorization: `Bearer ${token}` }, cache: 'no-store' });
      const data = await res.json();
      if (data.success) setJoinRequests(data.requests);
    } catch (err) {
      // non-critical
    }
  }, [token]);

  useEffect(() => {
    if (user?.role === 'admin') {
      loadJoinRequests();
      const interval = setInterval(loadJoinRequests, 60000);
      return () => clearInterval(interval);
    }
  }, [user, loadJoinRequests]);

  useEffect(() => {
    if (user?.role === 'admin' && liveEvent?.types?.includes('requests')) loadJoinRequests();
  }, [liveEvent, user, loadJoinRequests]);

  // Host + play links for each club game. /api/games only adds hostUrl when
  // the token is a valid admin session, so a missing hostUrl means the
  // session is no longer accepted and the admin needs to sign in again.
  const [gameLinks, setGameLinks] = useState(null);
  const [gameLinksError, setGameLinksError] = useState('');
  const loadGameLinks = useCallback(async () => {
    if (!token) return;
    setGameLinksError('');
    try {
      const res = await fetch('/api/games', { headers: { Authorization: `Bearer ${token}` }, cache: 'no-store' });
      const data = await res.json();
      if (!data.success) throw new Error();
      const hasHost = Object.values(data.links || {}).some((l) => l.hostUrl);
      if (!hasHost) {
        setGameLinksError('expired');
        setGameLinks(null);
        return;
      }
      setGameLinks(data.links);
    } catch {
      setGameLinksError('Could not load the game links. Try again.');
    }
  }, [token]);

  useEffect(() => {
    if (user?.role === 'admin') loadGameLinks();
  }, [user, loadGameLinks]);

  useEffect(() => {
    if (user?.role === 'admin') {
      loadRequests();
      // Long fallback poll in case the live-sync poll (see LiveSyncContext)
      // ever misses a beat — new signups/approvals normally arrive within
      // one short poll tick via liveEvent below.
      const interval = setInterval(loadRequests, 60000);
      return () => clearInterval(interval);
    }
  }, [user, loadRequests]);

  useEffect(() => {
    if (user?.role === 'admin' && liveEvent?.types?.includes('users')) loadRequests();
  }, [liveEvent, user, loadRequests]);

  if (loading) {
    return (
      <div style={{ minHeight: '100dvh', display: 'flex', alignItems: 'center', justifyContent: 'center', flexDirection: 'column', gap: 16 }}>
        <div className="badge-ink" style={{ margin: 0 }}><Shield size={22} /></div>
        <p style={{ color: 'var(--text-muted)' }}>Loading…</p>
      </div>
    );
  }

  // Admin access is entirely separate from the runner signup/login flow —
  // there is no redirect to /login here, just a private admin-only sign-in.
  if (!user || user.role !== 'admin') {
    return (
      <>
        <Navbar />
        <AdminLoginForm />
        <Footer />
      </>
    );
  }

  const flash = (msg) => { setSuccessMsg(msg); setTimeout(() => setSuccessMsg(''), 3000); };

  const resetRunForm = () => {
    setNewEvent(EMPTY_RUN);
    setEditingId(null);
    setPosterDraft('');
    setFormError('');
    setShowAddForm(false);
  };

  const startNewRun = () => {
    setNewEvent(EMPTY_RUN);
    setEditingId(null);
    setPosterDraft('');
    setFormError('');
    setShowAddForm(true);
  };

  const startEditRun = (evt) => {
    setNewEvent(runToForm(evt));
    setEditingId(evt.id);
    setPosterDraft('');
    setFormError('');
    setShowAddForm(true);
    requestAnimationFrame(() => document.getElementById('run-form')?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
  };

  const handlePosterPick = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setFormError('');
    setPosterBusy(true);
    try {
      setPosterDraft(await shrinkPoster(file));
    } catch (err) {
      setFormError(err.message || 'Could not read that image.');
    }
    setPosterBusy(false);
  };

  const uploadPoster = async (dataUrl) => {
    const res = await fetch('/api/posters', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ dataUrl })
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.success) throw new Error(data.error || 'Could not upload the poster.');
    return data.posterUrl;
  };

  // Quick "Add poster" on a run in the list, without opening the full form.
  const handleRowPoster = async (evt, e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || rowPosterBusy) return;
    setRowPosterBusy(evt.id);
    try {
      const posterUrl = await uploadPoster(await shrinkPoster(file));
      await updateEvent(evt.id, { posterUrl });
      flash(`Poster ${evt.posterUrl ? 'updated' : 'added'} for "${evt.title}".`);
    } catch (err) {
      flash(err.message || 'Could not upload the poster.');
    }
    setRowPosterBusy(null);
  };

  const removePoster = () => {
    setPosterDraft('');
    setNewEvent((prev) => ({ ...prev, posterUrl: '' }));
  };

  const handleAddEvent = async (e) => {
    e.preventDefault();
    if (saving) return;
    setFormError('');
    setSaving(true);
    try {
      let posterUrl = newEvent.posterUrl || '';
      if (posterDraft) posterUrl = await uploadPoster(posterDraft);
      const payload = {
        ...newEvent,
        posterUrl,
        title: newEvent.title.trim(),
        pacers: newEvent.pacers ? newEvent.pacers.split(',').map((p) => p.trim()).filter(Boolean) : []
      };
      if (editingId) {
        await updateEvent(editingId, payload);
        flash('Run updated. Everyone sees the change live.');
      } else {
        await addEvent(payload);
        flash('Run posted. Runners can register now.');
      }
      resetRunForm();
    } catch (err) {
      setFormError(err.message || 'Could not save the run.');
    }
    setSaving(false);
  };

  const handleRemoveEvent = (id, title) => {
    if (window.confirm(`Remove "${title}"?`)) {
      removeEvent(id);
      flash('Event removed.');
    }
  };

  const handleClearAll = () => {
    if (confirmClearAll) {
      removeAllEvents();
      setConfirmClearAll(false);
      flash('All events cleared.');
    } else {
      setConfirmClearAll(true);
    }
  };

  const handleSaveNextRun = (e) => {
    e.preventDefault();
    if (!nextRunForm.date || !nextRunForm.time) return;
    const dateTimeISO = new Date(`${nextRunForm.date}T${nextRunForm.time}:00`).toISOString();
    updateNextRun({ dateTimeISO, location: nextRunForm.location });
    flash('Next run updated — live countdown now synced for everyone.');
  };

  const handleClearNextRun = () => {
    clearNextRun();
    setNextRunForm({ date: '', time: '', location: '' });
    flash('Next run cleared. Countdown will show 00 until it is set again.');
  };

  // Payment screenshots are admin-only, so they are fetched with the admin
  // token and shown from a temporary blob URL.
  const openProof = async (r) => {
    setProof({ name: r.name, amount: r.amount, url: '', error: '' });
    try {
      const res = await fetch(`/api/requests/proof?id=${encodeURIComponent(r.id)}`, { headers: { Authorization: `Bearer ${token}` } });
      if (!res.ok) throw new Error();
      const url = URL.createObjectURL(await res.blob());
      setProof((prev) => (prev ? { ...prev, url } : prev));
    } catch {
      setProof((prev) => (prev ? { ...prev, error: 'Could not load the screenshot.' } : prev));
    }
  };
  const closeProof = () => {
    if (proof?.url) URL.revokeObjectURL(proof.url);
    setProof(null);
  };

  const handleSavePayment = async (e) => {
    e.preventDefault();
    if (paymentSaving) return;
    setPaymentSaving(true);
    try {
      let qrUrl = paymentForm.qrUrl || '';
      if (qrDraft) qrUrl = await uploadPoster(qrDraft);
      const res = await updatePayment({ ...paymentForm, qrUrl });
      if (!res.success) throw new Error(res.error);
      setQrDraft('');
      flash('Payment details saved. Runners see them in the registration form.');
    } catch (err) {
      flash(err.message || 'Could not save the payment details.');
    }
    setPaymentSaving(false);
  };

  const handleQrPick = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      // QR codes need to stay sharp: keep them as large as the size cap allows.
      setQrDraft(await shrinkImage(file, { maxEdge: 1000, targetBytes: 400 * 1024 }));
    } catch (err) {
      flash(err.message || 'Could not read that image.');
    }
  };

  const updateRequestStatus = async (id, status) => {
    try {
      const res = await fetch('/api/requests', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ id, status })
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        flash(data.error || 'Could not update the request.');
        return;
      }
      setJoinRequests((prev) => prev.map((r) => (r.id === id ? data.request : r)));
      if (status === 'approved') {
        flash(data.email?.sent
          ? `Approved. Confirmation email sent to ${data.request.email}.`
          : `Approved. Email not sent (${data.email?.reason === 'not_configured' ? 'Gmail sender not configured yet' : 'sending failed'}).`);
      } else {
        flash('Request rejected.');
      }
    } catch (err) {
      flash('Could not update the request.');
    }
  };

  const CATEGORIES = ['Sunday Run', 'Evening Run', 'Run + Rave', 'Run + Compete', 'Special Event'];
  const posterPreview = posterDraft || newEvent.posterUrl;
  const setField = (k) => (e) => setNewEvent((prev) => ({ ...prev, [k]: e.target.value }));

  const pendingCount = joinRequests.filter((r) => r.status === 'pending').length;
  const filteredRequests = requestsFilter === 'all' ? joinRequests : joinRequests.filter((r) => r.status === requestsFilter);

  const eventStatus = (s) => (s === 'completed'
    ? { cls: 'admin', label: 'Completed' }
    : s === 'ongoing'
      ? { cls: 'approved', label: 'Ongoing' }
      : { cls: 'pending', label: 'Upcoming' });

  return (
    <>
      <Navbar />

      {proof && (
        <div className="sheet-overlay" onClick={closeProof}>
          <div className="sheet proof-sheet" role="dialog" aria-modal="true" aria-label={`Payment screenshot from ${proof.name}`} onClick={(e) => e.stopPropagation()}>
            <div className="sheet-grabber" />
            <button type="button" className="icon-btn sheet-close" onClick={closeProof} aria-label="Close"><X size={18} /></button>
            <h2 style={{ fontSize: '1.15rem', marginBottom: 4 }}>Payment from {proof.name}</h2>
            {proof.amount ? <p className="card-hint">Run fee: ₹{proof.amount}. Check the amount and transaction ID before approving.</p> : null}
            {proof.error ? (
              <p className="ticket-error">{proof.error}</p>
            ) : proof.url ? (
              <img src={proof.url} alt={`Payment screenshot from ${proof.name}`} className="proof-full" />
            ) : (
              <p className="card-hint">Loading…</p>
            )}
          </div>
        </div>
      )}

      {successMsg && (
        <div className="toast glass-panel" role="status">
          <CheckCircle2 size={18} />{successMsg}
        </div>
      )}

      <main>
        <div className="container" style={{ maxWidth: 1000 }}>
          <header className="page-head admin-head">
            <div style={{ minWidth: 0 }}>
              <span className="eyebrow">Admin portal</span>
              <h1 className="page-title" style={{ fontSize: 'clamp(1.9rem, 8vw, 2.6rem)', marginBottom: 6 }}>Control Centre</h1>
              <p className="page-sub" style={{ fontSize: '0.86rem' }}>Signed in as <strong style={{ color: 'var(--text-main)' }}>{user.name}</strong></p>
            </div>
            <div className="admin-head-actions">
              <button
                type="button"
                onClick={() => setShowRegistrations(!showRegistrations)}
                className="icon-btn"
                aria-label={`RSVPs (${registrations.length})`}
                title="RSVPs"
                style={{ width: 44, height: 44, position: 'relative' }}
              >
                <Eye size={18} />
                {registrations.length > 0 && (
                  <span className="count-pill" style={{ position: 'absolute', top: -6, right: -8, fontSize: '0.6rem', padding: '1px 6px' }}>{registrations.length}</span>
                )}
              </button>
              <button type="button" onClick={() => { logout(); router.push('/'); }} className="icon-btn" aria-label="Sign out" title="Sign out" style={{ width: 44, height: 44 }}>
                <LogOut size={18} />
              </button>
            </div>
          </header>

          {/* ============ HOST A GAME ============ */}
          <section className="admin-card neu-card">
            <div className="card-title-row">
              <div className="badge-ink badge-accent"><Gamepad2 size={17} /></div>
              <h2>Host a Game</h2>
            </div>
            <p className="card-hint">
              Opens the game&apos;s organizer screen, where you create the room and share the code. Host links stay valid for 6 hours; refresh them here if one expires.
            </p>
            {gameLinksError === 'expired' ? (
              <div className="form-error-banner" role="alert">
                <AlertTriangle size={16} />
                <span>
                  Your admin session has expired.{' '}
                  <button type="button" className="btn btn-secondary btn-sm" onClick={() => { logout(); }}>Sign in again</button>
                </span>
              </div>
            ) : gameLinksError ? (
              <p className="ticket-error" role="alert">{gameLinksError}</p>
            ) : null}
            <div style={{ display: 'grid', gap: 10 }}>
              {HOSTED_GAMES.map((g) => {
                const l = gameLinks?.[g.id];
                return (
                  <div key={g.id} style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', justifyContent: 'space-between' }}>
                    <strong style={{ color: 'var(--text-main)' }}>{g.title}</strong>
                    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                      {l?.hostUrl ? (
                        <a href={l.hostUrl} target="_blank" rel="noopener noreferrer" className="btn btn-primary btn-sm">
                          <Shield size={14} /><span>Host</span>
                        </a>
                      ) : (
                        <button type="button" className="btn btn-primary btn-sm" disabled>
                          <Shield size={14} /><span>{gameLinksError ? 'Host' : 'Loading…'}</span>
                        </button>
                      )}
                      {l?.playUrl && (
                        <a href={l.playUrl} target="_blank" rel="noopener noreferrer" className="btn btn-secondary btn-sm">
                          <span>Play</span>
                        </a>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
            <div className="form-actions">
              <button type="button" onClick={loadGameLinks} className="btn btn-secondary btn-sm">
                <RefreshCw size={14} /><span>Refresh links</span>
              </button>
            </div>
          </section>

          {/* ============ PAYMENT SCREEN (registration form) ============ */}
          <section className="admin-card neu-card">
            <div className="card-title-row">
              <div className="badge-ink badge-accent"><IndianRupee size={17} /></div>
              <h2>Payment Details</h2>
            </div>
            <p className="card-hint">
              Shown in the registration form for every paid run, with the run&apos;s price as the amount. Runners must upload a payment screenshot to register.
            </p>
            <form onSubmit={handleSavePayment}>
              <div className="form-grid-2">
                <div className="form-group">
                  <label htmlFor="pay-upi">UPI ID</label>
                  <input id="pay-upi" type="text" className="input-field" autoCapitalize="none" placeholder="chaseclub@okaxis" value={paymentForm.upiId} onChange={(e) => setPaymentForm({ ...paymentForm, upiId: e.target.value })} />
                </div>
                <div className="form-group">
                  <label htmlFor="pay-name">Payee Name</label>
                  <input id="pay-name" type="text" className="input-field" placeholder="The Chase Club" value={paymentForm.payeeName} onChange={(e) => setPaymentForm({ ...paymentForm, payeeName: e.target.value })} />
                </div>
                <div className="form-group span-all">
                  <label htmlFor="pay-qr">UPI QR Code</label>
                  <div className="poster-field">
                    {qrDraft || paymentForm.qrUrl ? (
                      <div className="poster-preview qr"><img src={qrDraft || paymentForm.qrUrl} alt="UPI QR code preview" /></div>
                    ) : (
                      <div className="poster-empty qr"><ImagePlus size={22} /><span>No QR yet</span></div>
                    )}
                    <div className="poster-actions">
                      <label htmlFor="pay-qr" className="btn btn-secondary btn-sm" style={{ cursor: 'pointer' }}>
                        <ImagePlus size={14} /><span>{qrDraft || paymentForm.qrUrl ? 'Change QR' : 'Upload QR'}</span>
                      </label>
                      <input id="pay-qr" type="file" accept="image/*" onChange={handleQrPick} className="visually-hidden" />
                      {(qrDraft || paymentForm.qrUrl) && (
                        <button type="button" onClick={() => { setQrDraft(''); setPaymentForm({ ...paymentForm, qrUrl: '' }); }} className="btn btn-secondary btn-sm btn-danger-soft"><X size={14} /><span>Remove</span></button>
                      )}
                    </div>
                  </div>
                </div>
                <div className="form-group span-all">
                  <label htmlFor="pay-note">Note for runners (optional)</label>
                  <input id="pay-note" type="text" className="input-field" placeholder="Add your name in the payment remarks" value={paymentForm.note} onChange={(e) => setPaymentForm({ ...paymentForm, note: e.target.value })} />
                </div>
              </div>
              <div className="form-actions">
                <button type="submit" className="btn btn-primary btn-sm" disabled={paymentSaving}><Save size={14} /><span>{paymentSaving ? 'Saving…' : 'Save Payment Details'}</span></button>
              </div>
            </form>
          </section>

          {/* ============ NEXT RUN / LIVE COUNTDOWN ============ */}
          <section className="admin-card neu-card">
            <div className="card-title-row">
              <div className="badge-ink badge-accent"><Timer size={17} /></div>
              <h2>Next Run &amp; Live Countdown</h2>
            </div>
            <p className="card-hint">
              The homepage countdown and hero only show what you set here. If nothing is set, they display 00 and &quot;To Be Announced&quot;.
            </p>
            <form onSubmit={handleSaveNextRun}>
              <div className="form-grid-3">
                <div className="form-group">
                  <label htmlFor="nr-date">Date</label>
                  <input id="nr-date" type="date" required className="input-field" value={nextRunForm.date} onChange={(e) => setNextRunForm({ ...nextRunForm, date: e.target.value })} />
                </div>
                <div className="form-group">
                  <label htmlFor="nr-time">Time</label>
                  <input id="nr-time" type="time" required className="input-field" value={nextRunForm.time} onChange={(e) => setNextRunForm({ ...nextRunForm, time: e.target.value })} />
                </div>
                <div className="form-group">
                  <label htmlFor="nr-loc">Location</label>
                  <input id="nr-loc" type="text" className="input-field" placeholder="Gate No. 4, Nehru Park" value={nextRunForm.location} onChange={(e) => setNextRunForm({ ...nextRunForm, location: e.target.value })} />
                </div>
              </div>
              <div className="form-actions">
                <button type="submit" className="btn btn-primary btn-sm" style={{ flex: '1 1 auto' }}><Timer size={14} /><span>Save &amp; Sync</span></button>
                {nextRun?.dateTimeISO && (
                  <button type="button" onClick={handleClearNextRun} className="btn btn-secondary btn-sm btn-danger-soft">
                    <X size={14} /><span>Clear</span>
                  </button>
                )}
                <span className="live-note">
                  {nextRun?.dateTimeISO ? `Live: ${new Date(nextRun.dateTimeISO).toLocaleString('en-IN')}` : 'Currently unset — homepage shows 00'}
                </span>
              </div>
            </form>
          </section>

          {/* ============ JOIN REQUESTS (runs + games) ============ */}
          <section className="admin-card neu-card">
            <div className="card-title-row">
              <div className="badge-ink"><UserCheck size={17} /></div>
              <h2>Join Requests</h2>
              {pendingCount > 0 && <span className="count-pill">{pendingCount} pending</span>}
            </div>
            <p className="card-hint">
              Run registrations from the site, with each runner&apos;s form details and payment screenshot. Approving one shows that runner the meet point and map link, and emails them.
            </p>

            <div className="filter-rail" role="tablist">
              {['pending', 'approved', 'rejected', 'all'].map((f) => (
                <button
                  key={f}
                  type="button"
                  role="tab"
                  aria-selected={requestsFilter === f}
                  onClick={() => setRequestsFilter(f)}
                  className={`chip ${requestsFilter === f ? 'active' : ''}`}
                >
                  {f}
                </button>
              ))}
            </div>

            {filteredRequests.length === 0 ? (
              <p style={{ color: 'var(--text-muted)', textAlign: 'center', padding: '20px 0', fontSize: '0.9rem' }}>
                No {requestsFilter !== 'all' ? requestsFilter : ''} requests.
              </p>
            ) : (
              <div className="req-list">
                {filteredRequests.map((r) => (
                  <div key={r.id} className="req-item">
                    <div className="req-top">
                      <span className="req-name">{r.name}</span>
                      <span className={`status-pill ${r.status === 'rejected' ? 'denied' : r.status}`}>{r.status}</span>
                    </div>
                    <div className="req-meta">
                      <span style={{ gridColumn: '1 / -1', color: 'var(--text-main)', fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                        {r.type === 'games' ? <Gamepad2 size={14} /> : <Calendar size={14} />}
                        {r.label}
                      </span>
                      <span>{r.email || '—'}</span>
                      <span>WhatsApp: +91 {r.whatsapp || r.phone}</span>
                      <span>IG: {r.instagram ? `@${r.instagram}` : '—'}</span>
                      {r.emergencyPhone && <span>Emergency: +91 {r.emergencyPhone}</span>}
                      {r.gender && <span>Gender: {labelOf(GENDERS, r.gender)}</span>}
                      {r.waiverAcceptedAt && <span>Heard via: {labelOf(SOURCES, r.source) || '—'}</span>}
                      {r.waiverAcceptedAt && <span>Waiver: accepted ✓</span>}
                      {r.amount ? <span>Fee: ₹{r.amount}</span> : null}
                      <span style={{ color: 'var(--text-dim)' }}>Registered {new Date(r.createdAt).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}</span>
                    </div>
                    <div className="req-actions">
                      {r.hasProof && (
                        <button type="button" onClick={() => openProof(r)} className="btn btn-secondary btn-sm">
                          <Receipt size={15} /> View payment
                        </button>
                      )}
                      {r.status !== 'approved' && (
                        <button type="button" onClick={() => updateRequestStatus(r.id, 'approved')} className="btn btn-primary btn-sm">
                          <Check size={15} /> Approve
                        </button>
                      )}
                      {r.status !== 'rejected' && (
                        <button type="button" onClick={() => updateRequestStatus(r.id, 'rejected')} className="btn btn-secondary btn-sm btn-danger-soft">
                          <Ban size={15} /> {r.status === 'approved' ? 'Revoke' : 'Reject'}
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* ============ MEMBERS (free sign-up, nothing to approve) ============ */}
          <section className="admin-card neu-card">
            <button
              type="button"
              className="card-title-row"
              onClick={() => setShowMembers(!showMembers)}
              aria-expanded={showMembers}
              style={{ width: '100%', background: 'none', border: 0, padding: 0, cursor: 'pointer', color: 'inherit', textAlign: 'left', marginBottom: showMembers ? undefined : 0 }}
            >
              <div className="badge-ink"><Users size={17} /></div>
              <h2>Members</h2>
              <span className="count-pill neutral">{runnerRequests.length}</span>
              <ChevronDown size={18} style={{ marginLeft: 'auto', transform: showMembers ? 'rotate(180deg)' : 'none', transition: 'transform 0.2s' }} />
            </button>
            {showMembers && (
              runnerRequests.length === 0 ? (
                <p style={{ color: 'var(--text-muted)', textAlign: 'center', padding: '20px 0', fontSize: '0.9rem' }}>No one has signed up yet.</p>
              ) : (
                <div className="req-list" style={{ marginTop: 14 }}>
                  {runnerRequests.map((r) => (
                    <div key={r.id || r.email} className="req-item">
                      <div className="req-top">
                        <span className="req-name">{r.name}</span>
                      </div>
                      <div className="req-meta">
                        <span>{r.email || '—'}</span>
                        <span>+91 {r.phone}</span>
                        <span>IG: {r.instagram || '—'}</span>
                        <span style={{ color: 'var(--text-dim)' }}>Joined {new Date(r.createdAt).toLocaleDateString('en-IN')}</span>
                      </div>
                    </div>
                  ))}
                </div>
              )
            )}
          </section>

          {/* ============ SESSION RSVPs ============ */}
          {showRegistrations && (
            <section className="admin-card neu-card">
              <div className="card-title-row" style={{ justifyContent: 'space-between' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <div className="badge-ink"><Eye size={17} /></div>
                  <h2>Session RSVPs</h2>
                  <span className="count-pill neutral">{registrations.length}</span>
                </div>
                <button type="button" className="icon-btn" onClick={() => setShowRegistrations(false)} aria-label="Hide RSVPs" style={{ width: 36, height: 36 }}>
                  <X size={16} />
                </button>
              </div>
              {registrations.length === 0 ? (
                <p style={{ color: 'var(--text-muted)', textAlign: 'center', padding: '20px 0' }}>No RSVPs yet.</p>
              ) : (
                <div className="req-list">
                  {registrations.map((reg, i) => (
                    <div key={reg.id || i} className="req-item">
                      <div className="req-top">
                        <span className="req-name">{reg.firstName} {reg.lastName}</span>
                        <span className="chip-sm" style={{ background: 'var(--bg-card)' }}>{reg.pace}</span>
                      </div>
                      <div className="req-meta">
                        <span>{reg.mobile}</span>
                        <span>{reg.instagram}</span>
                        <span style={{ gridColumn: '1 / -1', color: 'var(--text-main)', fontWeight: 600 }}>{reg.selectedEvent || 'General Roster'}</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}

          {/* ============ EVENT TOOLS ============ */}
          <div className="admin-toolbar neu-card">
            <button type="button" onClick={() => (showAddForm ? resetRunForm() : startNewRun())} className="btn btn-accent btn-sm">
              {showAddForm ? <X size={14} /> : <Plus size={14} />}<span>{showAddForm ? 'Cancel' : 'Post Run'}</span>
            </button>
            {/* resetDefaultEvents isn't provided by EventContext today — only show the button if it is. */}
            {typeof resetDefaultEvents === 'function' ? (
              <button type="button" onClick={() => { resetDefaultEvents(); flash('Default events restored!'); }} className="btn btn-secondary btn-sm">
                <RefreshCw size={14} /><span>Restore</span>
              </button>
            ) : <span />}
            <button type="button" onClick={handleClearAll} className={`btn btn-sm wide ${confirmClearAll ? 'btn-danger' : 'btn-secondary btn-danger-soft'}`}>
              <AlertTriangle size={14} /><span>{confirmClearAll ? 'Tap Again to Clear All' : 'Clear All Events'}</span>
            </button>
          </div>

          {showAddForm && (
            <section className="admin-card neu-card" id="run-form">
              <div className="card-title-row">
                <div className="badge-ink badge-accent">{editingId ? <Pencil size={17} /> : <Plus size={17} />}</div>
                <h2>{editingId ? 'Edit Run' : 'Post New Run'}</h2>
              </div>
              <p className="card-hint">
                The poster and run details are public, so anyone can register on the site. The venue, meet point and map link only show to runners you approve.
              </p>
              <form onSubmit={handleAddEvent}>
                <div className="form-grid-2">
                  <div className="form-group span-all">
                    <label htmlFor="ev-poster">Poster</label>
                    <div className="poster-field">
                      {posterPreview ? (
                        <div className="poster-preview">
                          <img src={posterPreview} alt="Poster preview" />
                        </div>
                      ) : (
                        <div className="poster-empty"><ImagePlus size={22} /><span>No poster yet</span></div>
                      )}
                      <div className="poster-actions">
                        <label htmlFor="ev-poster" className="btn btn-secondary btn-sm" style={{ cursor: 'pointer' }}>
                          <ImagePlus size={14} /><span>{posterBusy ? 'Preparing…' : posterPreview ? 'Change poster' : 'Upload poster'}</span>
                        </label>
                        <input id="ev-poster" type="file" accept="image/jpeg,image/png,image/webp" onChange={handlePosterPick} disabled={posterBusy} className="visually-hidden" />
                        {posterPreview && (
                          <button type="button" onClick={removePoster} className="btn btn-secondary btn-sm btn-danger-soft"><X size={14} /><span>Remove</span></button>
                        )}
                      </div>
                    </div>
                  </div>
                  <div className="form-group span-all">
                    <label htmlFor="ev-title">Run Title</label>
                    <input id="ev-title" type="text" required className="input-field" placeholder="e.g. The Chase Club × Sky Ball: Run + Rave" value={newEvent.title} onChange={setField('title')} />
                  </div>
                  <div className="form-group">
                    <label htmlFor="ev-date">Date</label>
                    <input id="ev-date" type="date" required className="input-field" value={newEvent.dateISO} onChange={setField('dateISO')} />
                  </div>
                  <div className="form-group">
                    <label htmlFor="ev-time">Start Time</label>
                    <input id="ev-time" type="time" required className="input-field" value={newEvent.startTime} onChange={setField('startTime')} />
                  </div>
                  <div className="form-group">
                    <label htmlFor="ev-cat">Category</label>
                    <input id="ev-cat" type="text" list="ev-cat-list" className="input-field" placeholder="Sunday Run" value={newEvent.category} onChange={setField('category')} />
                    <datalist id="ev-cat-list">{CATEGORIES.map((c) => <option key={c} value={c} />)}</datalist>
                  </div>
                  <div className="form-group">
                    <label htmlFor="ev-num">Run # (optional)</label>
                    <input id="ev-num" type="number" inputMode="numeric" min="1" className="input-field" placeholder="6" value={newEvent.runNumber} onChange={setField('runNumber')} />
                  </div>
                  <div className="form-group">
                    <label htmlFor="ev-dist">Distance / Format</label>
                    <input id="ev-dist" type="text" className="input-field" placeholder="3 to 6 km + games" value={newEvent.distance} onChange={setField('distance')} />
                  </div>
                  <div className="form-group">
                    <label htmlFor="ev-price">Price (₹, blank if free)</label>
                    <input id="ev-price" type="number" inputMode="numeric" min="0" className="input-field" placeholder="199" value={newEvent.priceFrom} onChange={setField('priceFrom')} />
                  </div>
                  <div className="form-group">
                    <label htmlFor="ev-price-label">Price Note (optional)</label>
                    <input id="ev-price-label" type="text" className="input-field" placeholder="₹199 incl. coffee" value={newEvent.priceLabel} onChange={setField('priceLabel')} />
                  </div>
                  <div className="form-group">
                    <label htmlFor="ev-spots">Spots (optional)</label>
                    <input id="ev-spots" type="number" inputMode="numeric" min="1" className="input-field" placeholder="60" value={newEvent.spots} onChange={setField('spots')} />
                  </div>
                  <div className="form-group">
                    <label htmlFor="ev-venue">Venue (approved runners only)</label>
                    <input id="ev-venue" type="text" className="input-field" placeholder="Nehru Park" value={newEvent.venue} onChange={setField('venue')} />
                  </div>
                  <div className="form-group">
                    <label htmlFor="ev-loc">Meet Point (approved runners only)</label>
                    <input id="ev-loc" type="text" required className="input-field" placeholder="Gate No. 4, Nehru Park, Chanakyapuri" value={newEvent.location} onChange={setField('location')} />
                  </div>
                  <div className="form-group span-all">
                    <label htmlFor="ev-map">Google Maps Link (approved runners only)</label>
                    <input id="ev-map" type="url" className="input-field" placeholder="https://maps.app.goo.gl/…" value={newEvent.mapsUrl} onChange={setField('mapsUrl')} />
                  </div>
                  <div className="form-group">
                    <label htmlFor="ev-partner">Partner (optional)</label>
                    <input id="ev-partner" type="text" className="input-field" placeholder="Sky Ball" value={newEvent.partner} onChange={setField('partner')} />
                  </div>
                  <div className="form-group">
                    <label htmlFor="ev-status">Status</label>
                    <select id="ev-status" className="input-field" value={newEvent.status} onChange={setField('status')}>
                      <option value="upcoming">Upcoming</option>
                      <option value="ongoing">Ongoing Series</option>
                      <option value="completed">Completed</option>
                    </select>
                  </div>
                  <div className="form-group span-all">
                    <label htmlFor="ev-desc">Run Details</label>
                    <textarea id="ev-desc" required className="input-field" rows={4} placeholder="What's happening, what to bring, what's included…" value={newEvent.description} onChange={setField('description')} style={{ resize: 'vertical' }} />
                  </div>
                  <div className="form-group span-all">
                    <label htmlFor="ev-pacers">Pace Groups / Tags (comma-separated)</label>
                    <input id="ev-pacers" type="text" className="input-field" placeholder="Walkers welcome, 6:30/km, 5:30/km" value={newEvent.pacers} onChange={setField('pacers')} />
                  </div>
                </div>
                {formError && <p className="ticket-error" role="alert" style={{ marginBottom: 10 }}>{formError}</p>}
                <div style={{ display: 'grid', gridTemplateColumns: '1.5fr 1fr', gap: 10, marginTop: 4 }}>
                  <button type="submit" className="btn btn-accent" disabled={saving || posterBusy}>
                    {editingId ? <Save size={15} /> : <Plus size={15} />}
                    <span>{saving ? 'Saving…' : editingId ? 'Save Changes' : 'Post Run'}</span>
                  </button>
                  <button type="button" onClick={resetRunForm} className="btn btn-secondary">Cancel</button>
                </div>
              </form>
            </section>
          )}

          {/* ============ ACTIVE EVENTS ============ */}
          <section style={{ marginTop: 8 }}>
            <div className="card-title-row">
              <h2>Active Events</h2>
              <span className="count-pill neutral">{events.length}</span>
            </div>
            {events.length === 0 ? (
              <div className="empty-card neu-card">
                <div className="badge-ink"><Calendar size={22} /></div>
                <h3>No Events Posted</h3>
                <p style={{ marginBottom: 18 }}>Post a run with its poster so people can register.</p>
                <button type="button" onClick={startNewRun} className="btn btn-accent btn-sm"><Plus size={14} /> Post Run</button>
              </div>
            ) : (
              <div style={{ display: 'grid', gap: 12 }}>
                {events.map((evt) => {
                  const st = eventStatus(evt.status);
                  return (
                    <div key={evt.id} className="event-row neu-card">
                      <div className="event-row-date">
                        <div className="d">{evt.dateDay}</div>
                        <div className="m">{evt.dateMonth}</div>
                      </div>
                      <div className="event-row-main">
                        <h3>{evt.title}</h3>
                        <span className={`status-pill ${st.cls}`} style={{ display: 'inline-block', marginBottom: 8 }}>{st.label}</span>
                        <div className="event-row-meta">
                          {evt.time && <span><Clock size={12} />{evt.time}</span>}
                          {evt.location && <span><MapPin size={12} />{evt.location}</span>}
                          {evt.distance && <span><Users size={12} />{evt.distance}</span>}
                        </div>
                        <div className="row-poster">
                          {evt.posterUrl && <img src={evt.posterUrl} alt="" className="row-poster-thumb" />}
                          <label
                            htmlFor={`poster-${evt.id}`}
                            className={`btn btn-secondary btn-sm ${rowPosterBusy === evt.id ? 'is-busy' : ''}`}
                            style={{ cursor: 'pointer' }}
                          >
                            <ImagePlus size={14} />
                            <span>{rowPosterBusy === evt.id ? 'Uploading…' : evt.posterUrl ? 'Change poster' : 'Add poster'}</span>
                          </label>
                          <input
                            id={`poster-${evt.id}`}
                            type="file"
                            accept="image/jpeg,image/png,image/webp"
                            className="visually-hidden"
                            disabled={Boolean(rowPosterBusy)}
                            onChange={(e) => handleRowPoster(evt, e)}
                          />
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => startEditRun(evt)}
                        className="icon-btn"
                        aria-label={`Edit ${evt.title}`}
                        style={{ width: 40, height: 40 }}
                      >
                        <Pencil size={16} />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRemoveEvent(evt.id, evt.title)}
                        className="icon-btn btn-danger-soft"
                        aria-label={`Remove ${evt.title}`}
                        style={{ width: 40, height: 40 }}
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          <div style={{ marginTop: 28, textAlign: 'center' }}>
            <Link href="/" className="btn btn-secondary btn-sm">Back to Website</Link>
          </div>
        </div>
      </main>
      <Footer />
    </>
  );
}
