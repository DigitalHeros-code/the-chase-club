'use client';

import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { formatPrice, runWhen, isTreasureHunt, slotsText } from '../lib/runs';
import RunDetailsSheet from './RunDetailsSheet';

// One upcoming run as a single row between thin lines (Design Brief):
// label, date and time, venue line with the price, and one gold text link.
// The link follows the registration: REGISTER → Pending approval → Approved
// (which opens the run pass with the meet point).
export default function RunRow({ evt, onRequest }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [showPass, setShowPass] = useState(false);

  const { date, time } = runWhen(evt);
  const price = formatPrice(evt) || 'Free';
  const locked = Boolean(evt.locked);
  const state = evt.request; // null | 'pending' | 'approved' | 'rejected'
  const full = Boolean(evt.full);
  const hasPass = !locked && (state === 'approved' || evt.approvedCount !== undefined);
  const label = isTreasureHunt(evt) ? 'Treasure hunt' : (price === 'Free' ? 'Free' : (evt.category || 'Club run'));

  // The venue is part of the meet-point details the server only sends after
  // approval, so everyone else sees the run's own title in its place.
  const place = evt.venue || evt.title || 'Venue shared after approval';
  const spots = evt.spots && !full && typeof evt.spotsLeft === 'number' ? `${evt.spotsLeft} spots left` : (full ? slotsText(evt) : '');
  const details = [place, evt.distance, price, spots].filter(Boolean).join(' · ');

  const register = async () => {
    if (!onRequest || busy) return;
    setError('');
    setBusy(true);
    const res = await onRequest(evt.id);
    setBusy(false);
    if (res && res.success === false && res.error) setError(res.error);
  };

  let action;
  if (state === 'approved') {
    action = <button type="button" className="tc-link" onClick={() => setShowPass(true)}>Approved · Run pass</button>;
  } else if (hasPass) {
    action = <button type="button" className="tc-link" onClick={() => setShowPass(true)}>Run pass</button>;
  } else if (state === 'pending') {
    action = <span className="tc-row-state">{full ? 'Waitlisted' : 'Pending approval'}</span>;
  } else if (full) {
    action = <span className="tc-row-state">Spots full</span>;
  } else if (state === 'rejected') {
    action = onRequest
      ? <button type="button" className="tc-link" onClick={register} disabled={busy}>Register again</button>
      : <span className="tc-row-state">Not approved</span>;
  } else if (onRequest) {
    action = (
      <button type="button" className="tc-link" onClick={register} disabled={busy}>
        {busy ? 'Opening…' : 'Register'}
      </button>
    );
  }

  return (
    <>
      {showPass && createPortal(<RunDetailsSheet evt={evt} onClose={() => setShowPass(false)} />, document.body)}
      <li id={`run-${evt.id}`} className="tc-row">
        <span className="tc-label tc-row-label">{label}</span>
        <h3 className="tc-row-when">
          {date ? <>{date} · {time}</> : 'Date to be announced'}
        </h3>
        <p className="tc-row-meta">{details}</p>
        <div className="tc-row-action">{action}</div>
        {error && <p className="tc-row-error" role="alert">{error}</p>}
      </li>
    </>
  );
}
