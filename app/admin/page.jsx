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
import {
  Shield, Plus, Trash2, RefreshCw, Calendar, MapPin, Clock, Users,
  LogOut, AlertTriangle, CheckCircle2, X, Eye, Check, Ban, UserCheck, Timer, Gamepad2, ChevronDown
} from 'lucide-react';

export default function AdminPage() {
  const { user, token, logout, loading } = useAuth();
  const liveEvent = useLiveSync();
  const {
    events, addEvent, removeEvent, removeAllEvents, resetDefaultEvents, registrations,
    nextRun, updateNextRun, clearNextRun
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
  const [newEvent, setNewEvent] = useState({
    title: '', dateDay: '', dateMonth: 'Sep', time: '', location: '',
    distance: '', category: 'Sunday Long Run', status: 'upcoming', description: '', pacers: ''
  });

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

  const handleAddEvent = (e) => {
    e.preventDefault();
    const pacersArray = newEvent.pacers ? newEvent.pacers.split(',').map((p) => p.trim()).filter(Boolean) : [];
    addEvent({ ...newEvent, pacers: pacersArray });
    setNewEvent({ title: '', dateDay: '', dateMonth: 'Sep', time: '', location: '', distance: '', category: 'Sunday Long Run', status: 'upcoming', description: '', pacers: '' });
    setShowAddForm(false);
    flash('Event posted successfully!');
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

  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const CATEGORIES = ['Sunday Long Run', 'Track & Intervals', 'Official Race', 'Recovery & Mobility', 'Special Event'];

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
                  <input id="nr-loc" type="text" className="input-field" placeholder="Lodhi Garden Gate 2, Delhi" value={nextRunForm.location} onChange={(e) => setNextRunForm({ ...nextRunForm, location: e.target.value })} />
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
              Approving a run request shows that runner the run&apos;s full details and meet point, and lets them play the games. A games request only unlocks the games.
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
                      <span>+91 {r.phone}</span>
                      <span>IG: {r.instagram || '—'}</span>
                      <span style={{ color: 'var(--text-dim)' }}>Requested {new Date(r.createdAt).toLocaleDateString('en-IN')}</span>
                    </div>
                    <div className="req-actions">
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
            <button type="button" onClick={() => setShowAddForm(!showAddForm)} className="btn btn-accent btn-sm">
              {showAddForm ? <X size={14} /> : <Plus size={14} />}<span>{showAddForm ? 'Cancel' : 'Post Event'}</span>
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
            <section className="admin-card neu-card">
              <div className="card-title-row">
                <div className="badge-ink badge-accent"><Plus size={17} /></div>
                <h2>Post New Event</h2>
              </div>
              <form onSubmit={handleAddEvent}>
                <div className="form-grid-2">
                  <div className="form-group span-all">
                    <label htmlFor="ev-title">Event Title</label>
                    <input id="ev-title" type="text" required className="input-field" placeholder="e.g. Sunday Long Run — Lodhi Garden Loop" value={newEvent.title} onChange={(e) => setNewEvent({ ...newEvent, title: e.target.value })} />
                  </div>
                  <div className="form-group">
                    <label htmlFor="ev-day">Day</label>
                    <input id="ev-day" type="number" inputMode="numeric" required min="1" max="31" className="input-field" placeholder="21" value={newEvent.dateDay} onChange={(e) => setNewEvent({ ...newEvent, dateDay: e.target.value })} />
                  </div>
                  <div className="form-group">
                    <label htmlFor="ev-month">Month</label>
                    <select id="ev-month" className="input-field" value={newEvent.dateMonth} onChange={(e) => setNewEvent({ ...newEvent, dateMonth: e.target.value })}>
                      {MONTHS.map((m) => <option key={m} value={m}>{m}</option>)}
                    </select>
                  </div>
                  <div className="form-group">
                    <label htmlFor="ev-time">Time</label>
                    <input id="ev-time" type="text" required className="input-field" placeholder="Sun, 5:45 AM" value={newEvent.time} onChange={(e) => setNewEvent({ ...newEvent, time: e.target.value })} />
                  </div>
                  <div className="form-group">
                    <label htmlFor="ev-cat">Category</label>
                    <select id="ev-cat" className="input-field" value={newEvent.category} onChange={(e) => setNewEvent({ ...newEvent, category: e.target.value })}>
                      {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                    </select>
                  </div>
                  <div className="form-group">
                    <label htmlFor="ev-loc">Location</label>
                    <input id="ev-loc" type="text" required className="input-field" placeholder="Lodhi Garden Gate 2, Delhi" value={newEvent.location} onChange={(e) => setNewEvent({ ...newEvent, location: e.target.value })} />
                  </div>
                  <div className="form-group">
                    <label htmlFor="ev-dist">Distance / Format</label>
                    <input id="ev-dist" type="text" required className="input-field" placeholder="10K & 5K" value={newEvent.distance} onChange={(e) => setNewEvent({ ...newEvent, distance: e.target.value })} />
                  </div>
                  <div className="form-group span-all">
                    <label htmlFor="ev-status">Status</label>
                    <select id="ev-status" className="input-field" value={newEvent.status} onChange={(e) => setNewEvent({ ...newEvent, status: e.target.value })}>
                      <option value="upcoming">Upcoming</option>
                      <option value="ongoing">Ongoing Series</option>
                    </select>
                  </div>
                  <div className="form-group span-all">
                    <label htmlFor="ev-desc">Description</label>
                    <textarea id="ev-desc" required className="input-field" rows={3} placeholder="Brief description…" value={newEvent.description} onChange={(e) => setNewEvent({ ...newEvent, description: e.target.value })} style={{ resize: 'vertical' }} />
                  </div>
                  <div className="form-group span-all">
                    <label htmlFor="ev-pacers">Pace Groups / Tags (comma-separated)</label>
                    <input id="ev-pacers" type="text" className="input-field" placeholder="4:45/km, 5:30/km, 6:15/km" value={newEvent.pacers} onChange={(e) => setNewEvent({ ...newEvent, pacers: e.target.value })} />
                  </div>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1.5fr 1fr', gap: 10, marginTop: 4 }}>
                  <button type="submit" className="btn btn-accent"><Plus size={15} /><span>Post Event</span></button>
                  <button type="button" onClick={() => setShowAddForm(false)} className="btn btn-secondary">Cancel</button>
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
                <p style={{ marginBottom: 18 }}>Post a new event to get started.</p>
                <button type="button" onClick={() => setShowAddForm(true)} className="btn btn-accent btn-sm"><Plus size={14} /> Post Event</button>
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
                      </div>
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
