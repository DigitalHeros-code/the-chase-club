'use client';

import React, { useState } from 'react';
import { Clock, MapPin, Route, Ticket, Users, ArrowRight, Lock, Check, Hourglass, Ban } from 'lucide-react';
import { formatPrice } from '../lib/runs';

// One ticket-style card for every run, upcoming or past.
//
// Upcoming runs are public: the poster and run details show for everyone,
// and people register for the run right here (no Google Form). The server
// only holds back the meet point and map link (`locked`) until Club Admin
// approves that person's registration. `onRequest(runId)` sends the
// registration and resolves to { success, error }.
// `compact` clamps long copy so cards line up inside a horizontal swipe rail.
export default function RunCard({ evt, past = false, onRequest, signedIn = false, compact = false }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const price = formatPrice(evt);
  const runNo = evt.runNumber ? `RUN #${String(evt.runNumber).padStart(2, '0')}` : null;
  const locked = Boolean(evt.locked);
  const state = evt.request; // null | 'pending' | 'approved' | 'rejected'
  const title = evt.title || `${evt.category || 'Club Run'}`;

  const handleRequest = async () => {
    if (!onRequest || busy) return;
    setError('');
    setBusy(true);
    const res = await onRequest(evt.id);
    setBusy(false);
    if (res && res.success === false && res.error) setError(res.error);
  };

  const stub = (
    <div className="ticket-stub">
      {evt.dateDay ? (
        <>
          <div className="stub-day">{evt.dateDay}</div>
          <div className="stub-mon">{evt.dateMonth}</div>
          {evt.year && <div className="stub-yr">’{evt.year.slice(2)}</div>}
        </>
      ) : (
        <div className="stub-mon">TBA</div>
      )}
      {runNo && <div className="stub-num">{runNo}</div>}
    </div>
  );

  const poster = evt.posterUrl && !compact ? (
    <a href={evt.posterUrl} target="_blank" rel="noopener noreferrer" className="ticket-poster" aria-label={`Open the poster for ${title}`}>
      <img src={evt.posterUrl} alt={`Poster: ${title}`} loading="lazy" decoding="async" />
    </a>
  ) : null;

  let footAction = null;
  if (!past) {
    if (state === 'approved') {
      footAction = <span className="status-pill approved"><Check size={12} /> You&apos;re in</span>;
    } else if (state === 'pending') {
      footAction = <span className="status-pill pending"><Hourglass size={12} /> Registration pending</span>;
    } else if (state === 'rejected' && onRequest) {
      footAction = (
        <button type="button" onClick={handleRequest} disabled={busy} className="btn btn-secondary btn-sm">
          Register again <ArrowRight size={14} />
        </button>
      );
    } else if (state === 'rejected') {
      footAction = <span className="status-pill denied"><Ban size={12} /> Not approved</span>;
    } else if (locked && onRequest) {
      footAction = (
        <button type="button" onClick={handleRequest} disabled={busy} className="btn btn-accent btn-sm">
          {busy ? 'Registering…' : signedIn ? 'Register' : 'Sign in to register'} <ArrowRight size={14} />
        </button>
      );
    }
  }

  return (
    <article className={`ticket protected ${past ? 'past' : 'upcoming'}${locked ? ' locked' : ''}${poster ? ' has-poster' : ''}${compact ? ' compact' : ''}`}>
      {poster}
      {stub}

      <div className="ticket-body">
        <span className="ticket-tag">{evt.category || 'Club Run'}</span>
        <h3 className="ticket-title">{title}</h3>
        {evt.description && <p className="ticket-desc">{evt.description}</p>}

        <div className="ticket-meta">
          {evt.time && <div><Clock size={14} /><span>{evt.time}</span></div>}
          {locked ? (
            <div>
              <Lock size={14} />
              <span>
                {state === 'pending'
                  ? 'Meet point shows here as soon as Club Admin approves you. No need to refresh.'
                  : state === 'rejected'
                    ? 'Club Admin could not approve this registration (often an unclear payment screenshot). You can register again.'
                    : 'Meet point is shared once your registration is approved'}
              </span>
            </div>
          ) : evt.location && (
            <div>
              <MapPin size={14} />
              {evt.mapsUrl && !past
                ? <a href={evt.mapsUrl} target="_blank" rel="noopener noreferrer">{evt.location}</a>
                : <span>{evt.location}</span>}
            </div>
          )}
          {evt.distance && <div><Route size={14} /><span>{evt.distance}</span></div>}
          {price && <div><Ticket size={14} /><span>{price}</span></div>}
          {evt.spots && <div><Users size={14} /><span>{evt.spots} spots</span></div>}
        </div>

        {evt.pacers?.length > 0 && (
          <div className="chip-list">
            {evt.pacers.map((p, idx) => <span key={idx} className="chip-sm">{p}</span>)}
          </div>
        )}

        {error && <p className="ticket-error" role="alert">{error}</p>}

        <div className="ticket-foot">
          <span className="ticket-status">
            <span className={`dot ${past ? 'done' : ''}`} />
            <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {past ? 'Completed' : evt.status === 'ongoing' ? 'Ongoing series' : 'Upcoming'}
              {evt.partner ? ` · with ${evt.partner}` : ''}
            </span>
          </span>
          {footAction}
        </div>
      </div>
    </article>
  );
}
