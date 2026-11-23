'use client';

import React, { useEffect, useState } from 'react';
import { X, MapPin, Navigation, ExternalLink, Phone, MessageCircle, ListChecks, Info, Radio, Route } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { formatClock, mapQuery, mapsOpenLink, directionsLink, mapEmbedSrc } from '../lib/runs';

const LIVE_POLL_MS = 15000;

function ago(iso) {
  const s = Math.max(0, Math.round((Date.now() - Date.parse(iso)) / 1000));
  if (s < 60) return `${s}s ago`;
  return `${Math.round(s / 60)} min ago`;
}

// The run pass: everything an approved runner needs on the day. Only ever
// opened for runs the server sent in full (approved runner or admin), so
// every field here came from a response this person was allowed to get.
export default function RunDetailsSheet({ evt, onClose }) {
  const { token } = useAuth();
  const [live, setLive] = useState(null);
  const [view, setView] = useState('meet'); // 'meet' | 'live'
  const [, tick] = useState(0);

  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  // Live crew position (shared by Club Admin from /admin on run day).
  useEffect(() => {
    if (!token) return undefined;
    let cancelled = false;
    let timer;
    let first = true;
    const poll = async () => {
      try {
        const res = await fetch(`/api/run-location?runId=${encodeURIComponent(evt.id)}`, {
          headers: { Authorization: `Bearer ${token}` },
          cache: 'no-store'
        });
        const data = await res.json().catch(() => ({}));
        if (!cancelled && data.success) {
          setLive(data.live);
          if (first && data.live) setView('live');
          if (!data.live) setView((v) => (v === 'live' ? 'meet' : v));
          first = false;
        }
      } catch {
        // retried on the next tick
      }
      if (!cancelled) timer = setTimeout(poll, LIVE_POLL_MS);
    };
    poll();
    const clock = setInterval(() => tick((n) => n + 1), 5000);
    return () => { cancelled = true; clearTimeout(timer); clearInterval(clock); };
  }, [evt.id, token]);

  const meetQuery = mapQuery(evt);
  const liveQuery = live ? `${live.lat},${live.lng}` : '';
  const shownQuery = view === 'live' && live ? liveQuery : meetQuery;
  const embed = mapEmbedSrc(shownQuery, view === 'live' ? 17 : 16);
  const plan = Array.isArray(evt.schedule) ? evt.schedule : [];
  const title = evt.title || evt.category || 'Club Run';

  return (
    <div className="sheet-overlay" onClick={onClose}>
      <div className="sheet pass-sheet" role="dialog" aria-modal="true" aria-labelledby="pass-title" onClick={(e) => e.stopPropagation()}>
        <div className="sheet-grabber" />
        <button type="button" className="icon-btn sheet-close" onClick={onClose} aria-label="Close"><X size={18} /></button>

        <span className="eyebrow">Your run pass</span>
        <h2 id="pass-title" className="reg-title">{title}</h2>

        <div className="pass-times">
          {evt.dateDay && (
            <div><span>Date</span><strong>{evt.time?.split(',')[0]}, {evt.dateDay} {evt.dateMonth}</strong></div>
          )}
          {evt.reportingTime && (
            <div><span>Reach by</span><strong>{formatClock(evt.reportingTime)}</strong></div>
          )}
          {evt.startTime && (
            <div><span>Run starts</span><strong>{formatClock(evt.startTime)}</strong></div>
          )}
        </div>

        <section className="pass-section">
          <h3><MapPin size={16} /> Meet point</h3>
          {(evt.location || evt.venue) ? (
            <p className="pass-place">
              {evt.location || evt.venue}
              {evt.venue && evt.location && !evt.location.includes(evt.venue) && <small>{evt.venue}</small>}
            </p>
          ) : (
            <p className="card-hint">Club Admin will add the meet point here soon.</p>
          )}

          {(meetQuery || live) && (
            <>
              {live && (
                <div className="pass-tabs" role="tablist">
                  <button type="button" role="tab" aria-selected={view === 'live'} className={`chip ${view === 'live' ? 'active' : ''}`} onClick={() => setView('live')}>
                    <Radio size={13} /> Live crew
                  </button>
                  {meetQuery && (
                    <button type="button" role="tab" aria-selected={view === 'meet'} className={`chip ${view === 'meet' ? 'active' : ''}`} onClick={() => setView('meet')}>
                      <MapPin size={13} /> Meet point
                    </button>
                  )}
                </div>
              )}
              {embed && (
                <div className="pass-map">
                  <iframe
                    key={shownQuery}
                    src={embed}
                    title={view === 'live' ? 'Live location of the Chase Club crew' : `Map of ${evt.location || 'the meet point'}`}
                    loading="lazy"
                    referrerPolicy="no-referrer-when-downgrade"
                    allowFullScreen
                  />
                </div>
              )}
              {view === 'live' && live && (
                <p className="pass-live-note">
                  <span className="live-dot" aria-hidden="true" />
                  {live.label} is here · updated {ago(live.updatedAt)}{live.accuracy ? ` · within ${live.accuracy} m` : ''}
                </p>
              )}
              <div className="pass-actions">
                <a className="btn btn-accent btn-sm" href={directionsLink(shownQuery)} target="_blank" rel="noopener noreferrer">
                  <Navigation size={14} /><span>Directions</span>
                </a>
                {mapsOpenLink(evt) && (
                  <a className="btn btn-secondary btn-sm" href={view === 'live' && live ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(liveQuery)}` : mapsOpenLink(evt)} target="_blank" rel="noopener noreferrer">
                    <ExternalLink size={14} /><span>Open in Google Maps</span>
                  </a>
                )}
              </div>
            </>
          )}
        </section>

        {plan.length > 0 && (
          <section className="pass-section">
            <h3><ListChecks size={16} /> Activity plan</h3>
            <ol className="pass-plan">
              {plan.map((p, i) => (
                <li key={i}>
                  <span className="pass-plan-time">{p.time ? formatClock(p.time) : ''}</span>
                  <span>{p.title}</span>
                </li>
              ))}
            </ol>
          </section>
        )}

        {evt.distance && (
          <section className="pass-section compact">
            <h3><Route size={16} /> Distance</h3>
            <p>{evt.distance}</p>
          </section>
        )}

        {evt.privateNote && (
          <section className="pass-section compact">
            <h3><Info size={16} /> Before you come</h3>
            <p className="pass-note">{evt.privateNote}</p>
          </section>
        )}

        {(evt.contactName || evt.contactPhone) && (
          <section className="pass-section compact">
            <h3><Phone size={16} /> On-ground contact</h3>
            <p>{evt.contactName}{evt.contactName && evt.contactPhone ? ' · ' : ''}{evt.contactPhone ? `+91 ${evt.contactPhone}` : ''}</p>
            {evt.contactPhone && (
              <div className="pass-actions">
                <a className="btn btn-secondary btn-sm" href={`tel:+91${evt.contactPhone}`}><Phone size={14} /><span>Call</span></a>
                <a className="btn btn-secondary btn-sm" href={`https://wa.me/91${evt.contactPhone}`} target="_blank" rel="noopener noreferrer"><MessageCircle size={14} /><span>WhatsApp</span></a>
              </div>
            )}
          </section>
        )}

        <p className="reg-fineprint">Only runners Club Admin approved for this run can see this. Changes show up here live.</p>
      </div>
    </div>
  );
}
