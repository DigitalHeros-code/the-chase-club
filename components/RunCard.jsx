'use client';

import React, { useState, useRef } from 'react';
import { createPortal } from 'react-dom';
import { Clock, MapPin, Route, Ticket, Users, ArrowRight, Lock, Check, Hourglass, Ban, BadgeCheck, AlarmClock, ChevronLeft, ChevronRight } from 'lucide-react';
import { formatPrice, formatClock, slotsText, runPosters } from '../lib/runs';
import RunDetailsSheet from './RunDetailsSheet';
import { useSiteData } from '../context/SiteDataContext';

// One ticket-style card for every run, upcoming or past.
//
// Upcoming runs are public: the poster and run details show for everyone,
// and people register for the run right here (no Google Form). The server
// only holds back the meet point and map link (`locked`) until Club Admin
// approves that person's registration. `onRequest(runId)` sends the
// registration and resolves to { success, error }.
// `compact` clamps long copy so cards line up inside a horizontal swipe rail.
export default function RunCard({ evt, past = false, onRequest, compact = false }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [slide, setSlide] = useState(0);
  const trackRef = useRef(null);
  const posters = runPosters(evt);
  const price = formatPrice(evt);
  const runNo = evt.runNumber ? `RUN #${String(evt.runNumber).padStart(2, '0')}` : null;
  const locked = Boolean(evt.locked);
  const state = evt.request; // null | 'pending' | 'approved' | 'rejected'
  const title = evt.title || `${evt.category || 'Club Run'}`;
  const full = Boolean(evt.full) && !past;
  // Past runs show how many came (or were approved) instead of spots.
  const { proof } = useSiteData();
  const headcount = past ? proof?.headcounts?.[evt.id] : null;
  const slots = past ? (headcount ? `${headcount} runners` : '') : slotsText(evt);
  // Full details arrived from the server: approved runner, or the admin.
  const hasPass = !past && !locked && (state === 'approved' || evt.approvedCount !== undefined);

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

  const goTo = (i) => {
    const track = trackRef.current;
    if (!track) return;
    const next = Math.max(0, Math.min(posters.length - 1, i));
    track.scrollTo({ left: next * track.clientWidth, behavior: 'smooth' });
  };
  const onTrackScroll = () => {
    const track = trackRef.current;
    if (track?.clientWidth) setSlide(Math.round(track.scrollLeft / track.clientWidth));
  };

  // One poster, or a swipeable strip when the run has several.
  const poster = posters.length && !compact ? (
    <div className="ticket-poster">
      <div className="poster-track" ref={trackRef} onScroll={posters.length > 1 ? onTrackScroll : undefined}>
        {posters.map((src, i) => (
          <a key={src} href={src} target="_blank" rel="noopener noreferrer" className="poster-slide" aria-label={`Open poster ${i + 1} of ${posters.length} for ${title}`}>
            <img src={src} alt={`Poster ${i + 1}: ${title}`} loading={past && i === 0 ? 'eager' : 'lazy'} decoding="async" />
          </a>
        ))}
      </div>
      {posters.length > 1 && (
        <>
          <span className="poster-count">{slide + 1}/{posters.length}</span>
          <button type="button" className="poster-nav prev" onClick={() => goTo(slide - 1)} disabled={slide === 0} aria-label="Previous poster"><ChevronLeft size={18} /></button>
          <button type="button" className="poster-nav next" onClick={() => goTo(slide + 1)} disabled={slide >= posters.length - 1} aria-label="Next poster"><ChevronRight size={18} /></button>
          <div className="poster-dots" aria-hidden="true">
            {posters.map((src, i) => <span key={src} className={i === slide ? 'on' : ''} />)}
          </div>
        </>
      )}
    </div>
  ) : past && !compact ? (
    // No poster for this run: its date fills the space instead.
    <div className="ticket-poster no-poster" aria-hidden="true"><b>{evt.dateDay}</b><span>{evt.dateMonth}</span></div>
  ) : null;

  let footAction = null;
  if (!past) {
    if (state === 'approved') {
      footAction = (
        <button type="button" onClick={() => setShowPass(true)} className="btn btn-accent btn-sm">
          <BadgeCheck size={14} /> You&apos;re in · Run pass
        </button>
      );
    } else if (hasPass) {
      footAction = (
        <button type="button" onClick={() => setShowPass(true)} className="btn btn-secondary btn-sm">
          Preview run pass <ArrowRight size={14} />
        </button>
      );
    } else if (state === 'pending') {
      footAction = <span className="status-pill pending"><Hourglass size={12} /> {full ? 'Waitlisted' : 'Registration pending'}</span>;
    } else if (full) {
      footAction = <span className="status-pill denied" style={{ textDecoration: 'none' }}><Ban size={12} /> Spots full</span>;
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
          {busy ? 'Registering…' : 'Register'} <ArrowRight size={14} />
        </button>
      );
    }
  }

  return (
    <>
    {showPass && createPortal(<RunDetailsSheet evt={evt} onClose={() => setShowPass(false)} />, document.body)}
    <article id={`run-${evt.id}`} className={`ticket protected ${past ? 'past' : 'upcoming'}${locked ? ' locked' : ''}${poster ? ' has-poster' : ''}${compact ? ' compact' : ''}`}>
      {poster}
      {stub}

      <div className="ticket-body">
        <span className="ticket-tag">{evt.category || 'Club Run'}</span>
        <h3 className="ticket-title">{title}</h3>

        <div className="ticket-meta">
          {evt.time && <div><Clock size={14} /><span>{evt.time}</span></div>}
          {!past && !locked && evt.reportingTime && <div><AlarmClock size={14} /><span>Reach by {formatClock(evt.reportingTime)}</span></div>}
          {locked && evt.area && <div><MapPin size={14} /><span>{evt.area}</span></div>}
          {locked ? (
            <div>
              <Lock size={14} />
              <span>
                {state === 'pending' && full
                  ? "You're on the waitlist. We email you if a spot opens."
                  : state === 'pending'
                  ? 'Waiting for approval. The meet point will show here.'
                  : state === 'rejected'
                    ? 'Not approved, often an unclear payment screenshot. You can register again.'
                    : 'Meet point shared after approval'}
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
          {slots && <div><Users size={14} /><span className={full ? 'slots-full' : undefined}>{slots}</span></div>}
          {evt.approvedCount !== undefined && (
            <div><Check size={14} /><span>{evt.approvedCount} approved · {evt.pendingCount} pending</span></div>
          )}
        </div>

        {(evt.description || evt.pacers?.length > 0) && (
          <details className="tc-fold ticket-more">
            <summary>{past ? 'What we did' : 'The plan'}</summary>
            {evt.description && <p className="ticket-desc">{evt.description}</p>}
            {evt.pacers?.length > 0 && (
              <div className="chip-list">
                {evt.pacers.map((p, idx) => <span key={idx} className="chip-sm">{p}</span>)}
              </div>
            )}
          </details>
        )}

        {error && <p className="ticket-error" role="alert">{error}</p>}

        {/* A past run is plainly over: this line is only for its partner. */}
        {(!past || evt.partner) && <div className="ticket-foot">
          <span className="ticket-status">
            <span className={`dot ${past ? 'done' : ''}`} />
            <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {past ? `With ${evt.partner}` : `${evt.status === 'ongoing' ? 'Ongoing series' : 'Upcoming'}${evt.partner ? ` · with ${evt.partner}` : ''}`}
            </span>
          </span>
          {footAction}
        </div>}
      </div>
    </article>
    </>
  );
}
