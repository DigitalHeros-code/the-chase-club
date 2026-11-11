'use client';

import React, { useState, useEffect } from 'react';
import { useEvents } from '../context/EventContext';
import { useAuth } from '../context/AuthContext';
import { X, Check, Sparkles, MessageCircle } from 'lucide-react';
import confetti from 'canvas-confetti';

export default function RegisterModal({ isOpen, onClose, preselectedEvent }) {
  // Only runs that haven't happened yet can be booked.
  const { upcomingRuns: events, registerForEvent } = useEvents();
  const { user } = useAuth();

  const [selectedEvent, setSelectedEvent] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (preselectedEvent) {
      setSelectedEvent(preselectedEvent);
    } else if (events.length > 0 && !selectedEvent) {
      setSelectedEvent(events[0].title);
    }
  }, [preselectedEvent, events]);

  if (!isOpen) return null;

  const handleSubmit = (e) => {
    e.preventDefault();
    try {
      registerForEvent({
        firstName: user?.name?.split(' ')[0] || 'Runner',
        lastName: user?.name?.split(' ').slice(1).join(' ') || '',
        mobile: user?.phone || '',
        instagram: user?.instagram || '',
        pace: user?.pace || 'Not specified',
        selectedEvent
      });
      setSubmitted(true);
      setError('');
      try {
        confetti({ particleCount: 110, spread: 75, origin: { y: 0.7 }, colors: ['#ffffff', '#9ba1af', '#0e1117'] });
      } catch (err) {}
      try { navigator.vibrate?.(30); } catch (err) {}
    } catch (err) {
      setError('Registration failed. Please try again.');
    }
  };

  const handleClose = () => {
    setSubmitted(false);
    setError('');
    onClose();
  };

  return (
    <div className="sheet-overlay" onClick={handleClose}>
      <div className="sheet" role="dialog" aria-modal="true" aria-label="Reserve your spot" onClick={(e) => e.stopPropagation()}>
        <div className="sheet-grabber" />
        <button type="button" onClick={handleClose} className="icon-btn sheet-close" aria-label="Close">
          <X size={18} />
        </button>

        {!submitted ? (
          <div>
            <div className="sheet-header" style={{ textAlign: 'left', padding: '0 44px 0 0' }}>
              <span className="eyebrow">The Chase Club</span>
              <h2 className="sheet-title" style={{ marginTop: 8 }}>Reserve Your Spot</h2>
              <p className="sheet-sub">
                Confirming as <strong style={{ color: 'var(--text-main)' }}>{user?.name}</strong> · +91 {user?.phone}
              </p>
            </div>

            {error && <div className="form-error-banner" role="alert">{error}</div>}

            <form onSubmit={handleSubmit}>
              <div className="form-group">
                <label htmlFor="selectedEvent">Choose Session</label>
                {events.length > 0 ? (
                  <select
                    id="selectedEvent"
                    className="input-field"
                    value={selectedEvent}
                    onChange={(e) => setSelectedEvent(e.target.value)}
                  >
                    {events.map((evt) => (
                      <option key={evt.id} value={evt.title}>
                        {evt.title} ({evt.dateDay} {evt.dateMonth})
                      </option>
                    ))}
                  </select>
                ) : (
                  <div style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>
                    No upcoming runs are posted yet. You will be added to the general crew roster.
                  </div>
                )}
              </div>

              <div className="summary-card">
                <div className="ticket-row"><span>Pace Group</span><strong>{user?.pace || 'Not specified'}</strong></div>
                <div className="ticket-row"><span>Instagram</span><strong>{user?.instagram || '—'}</strong></div>
                <div className="ticket-row"><span>WhatsApp</span><strong>+91 {user?.phone}</strong></div>
              </div>

              <button type="submit" className="btn btn-accent btn-block">
                <Sparkles size={16} />
                <span>Confirm RSVP</span>
              </button>
            </form>
          </div>
        ) : (
          <div className="success-state">
            <div className="success-badge badge-ink badge-accent">
              <Check size={36} strokeWidth={3} />
            </div>
            <h2>You&apos;re on the list!</h2>
            <p>Welcome to the crew, <strong style={{ color: 'var(--text-main)' }}>{user?.name}</strong>.</p>

            <div className="pass">
              <div className="pass-top">
                <small>RUN PASS</small>
                <div>{selectedEvent || 'The Chase Club Delhi Sessions'}</div>
              </div>
              <div className="pass-body">
                <div className="ticket-row"><span>Pace Group</span><strong>{user?.pace || 'Not specified'}</strong></div>
                <div className="ticket-row"><span>WhatsApp</span><strong>+91 {user?.phone}</strong></div>
                <div className="ticket-row"><span>Instagram</span><strong>{user?.instagram || '—'}</strong></div>
              </div>
            </div>

            <div className="success-actions">
              <a href="https://chat.whatsapp.com/FragqSRzuKQIxEHsNAs9EQ" target="_blank" rel="noopener noreferrer" className="btn btn-primary btn-block">
                <MessageCircle size={16} /> Join WhatsApp Crew Chat
              </a>
              <button type="button" onClick={handleClose} className="btn btn-secondary btn-block">Done</button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
