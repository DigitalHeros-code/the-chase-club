'use client';

import React, { useState } from 'react';
import { Clock, MapPin, Route, Ticket, Users, ArrowRight, Lock, Check, Hourglass, Ban } from 'lucide-react';
import { formatPrice } from '../lib/runs';

// One ticket-style card for every run, upcoming or past.
//
// An upcoming run arrives from the server `locked` until Club Admin has
// approved this person's request to join it: a locked card only has the
// theme and date (the server never sends the rest), plus a button to send
// the request. `onRequest(runId)` sends it and resolves to { success, error }.
// `compact` clamps long copy so cards line up inside a horizontal swipe rail.
export default function RunCard({ evt, past = false, onRequest, signedIn = false, compact = false }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const price = formatPrice(evt);
  const runNo = evt.runNumber ? `RUN #${String(evt.runNumber).padStart(2, '0')}` : null;
  const locked = Boolean(evt.locked);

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

  if (locked) {
    const state = evt.request; // null | 'pending' | 'rejected'
    return (
      <article className="ticket upcoming locked">
        {stub}
        <div className="ticket-body">
          <span className="ticket-tag">{evt.category || 'Club Run'}</span>
          <h3 className="ticket-title"><Lock size={15} style={{ verticalAlign: '-2px', marginRight: 6 }} />Details unlock when you&apos;re approved</h3>
          <p className="ticket-desc">
            {state === 'pending'
              ? 'Your request is with Club Admin. The meet point, distance and full details appear here the moment you are approved. No need to refresh.'
              : state === 'rejected'
                ? 'Club Admin did not approve your request for this run. Reach out to the crew if you think this is a mistake.'
                : 'Send a request to join. Once Club Admin approves it, you get the meet point, distance and full details, plus access to the club games.'}
          </p>

          <div className="ticket-meta">
            {evt.time && <div><Clock size={14} /><span>{evt.time}</span></div>}
            <div><MapPin size={14} /><span>Meet point shared after approval</span></div>
          </div>

          {error && <p className="ticket-error" role="alert">{error}</p>}

          <div className="ticket-foot">
            <span className="ticket-status">
              <span className="dot" />
              <span>{evt.status === 'ongoing' ? 'Ongoing series' : 'Upcoming'}</span>
            </span>
            {state === 'pending' ? (
              <span className="status-pill pending"><Hourglass size={12} /> Request pending</span>
            ) : state === 'rejected' ? (
              <span className="status-pill denied"><Ban size={12} /> Not approved</span>
            ) : onRequest ? (
              <button type="button" onClick={handleRequest} disabled={busy} className="btn btn-accent btn-sm">
                {busy ? 'Sending…' : signedIn ? 'Request to join' : 'Sign in to join'} <ArrowRight size={14} />
              </button>
            ) : null}
          </div>
        </div>
      </article>
    );
  }

  return (
    <article className={`ticket protected ${past ? 'past' : 'upcoming'}${compact ? ' compact' : ''}`}>
      {stub}

      <div className="ticket-body">
        <span className="ticket-tag">{evt.category || 'Club Run'}</span>
        <h3 className="ticket-title">{evt.title}</h3>
        {evt.description && <p className="ticket-desc">{evt.description}</p>}

        <div className="ticket-meta">
          {evt.time && <div><Clock size={14} /><span>{evt.time}</span></div>}
          {evt.location && (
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

        <div className="ticket-foot">
          <span className="ticket-status">
            <span className={`dot ${past ? 'done' : ''}`} />
            <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {past ? 'Completed' : evt.status === 'ongoing' ? 'Ongoing series' : 'Upcoming'}
              {evt.partner ? ` · with ${evt.partner}` : ''}
            </span>
          </span>
          {!past && evt.request === 'approved' && (
            <span className="status-pill approved"><Check size={12} /> You&apos;re in</span>
          )}
        </div>
      </div>
    </article>
  );
}
