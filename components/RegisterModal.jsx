'use client';

import React, { useState, useEffect } from 'react';
import { useEvents } from '../context/EventContext';
import { useAuth } from '../context/AuthContext';
import { X, CheckCircle2, Sparkles } from 'lucide-react';
import confetti from 'canvas-confetti';

export default function RegisterModal({ isOpen, onClose, preselectedEvent }) {
  const { events, registerForEvent } = useEvents();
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
        confetti({ particleCount: 100, spread: 70, origin: { y: 0.6 } });
      } catch (err) {}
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
    <div className="modal-overlay" onClick={handleClose}>
      <div className="modal-container" onClick={(e) => e.stopPropagation()}>
        <button onClick={handleClose} className="modal-close-btn" aria-label="Close modal">
          <X size={20} />
        </button>

        {!submitted ? (
          <div>
            <span className="badge-accent">The Chase Club</span>
            <h2 className="modal-title">Reserve Your Spot</h2>
            <p className="modal-subtitle">
              Confirming as <strong>{user?.name}</strong> &bull; +91 {user?.phone}
            </p>

            {error && <div className="form-error-banner">{error}</div>}

            <form onSubmit={handleSubmit}>
              <div className="form-group">
                <label htmlFor="selectedEvent">Choose Session *</label>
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
                    No events currently posted. You will be registered for the general crew roster!
                  </div>
                )}
              </div>

              <div className="rsvp-summary-card">
                <div className="ticket-row"><span>Pace Group</span><strong>{user?.pace || 'Not specified'}</strong></div>
                <div className="ticket-row"><span>Instagram</span><strong>{user?.instagram || '—'}</strong></div>
                <div className="ticket-row"><span>WhatsApp</span><strong>+91 {user?.phone}</strong></div>
              </div>

              <button type="submit" className="btn btn-primary btn-block">
                <Sparkles size={16} />
                <span>Confirm RSVP</span>
              </button>
            </form>
          </div>
        ) : (
          <div className="success-state">
            <div className="success-icon-circle">
              <CheckCircle2 size={42} />
            </div>
            <h2>You&apos;re On The List!</h2>
            <p className="success-message">
              Welcome to the crew, <strong>{user?.name}</strong>! You are officially registered for{' '}
              <strong>{selectedEvent || 'The Chase Club Delhi Sessions'}</strong>.
            </p>

            <div className="success-ticket">
              <div className="ticket-row"><span>Pace Group:</span><strong>{user?.pace || 'Not specified'}</strong></div>
              <div className="ticket-row"><span>WhatsApp:</span><strong>+91 {user?.phone}</strong></div>
              <div className="ticket-row"><span>Instagram:</span><strong>{user?.instagram || '—'}</strong></div>
            </div>

            <div className="success-actions">
              <a href="https://chat.whatsapp.com/" target="_blank" rel="noopener noreferrer" className="btn btn-primary btn-block">
                Join WhatsApp Crew Chat &rarr;
              </a>
              <button onClick={handleClose} className="btn btn-secondary btn-block">Done</button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
