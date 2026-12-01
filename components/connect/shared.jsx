'use client';

// Pieces shared by the Connect pages: the API hook, a person card, the
// report/block sheet, the Track 2 questions and a bottom sheet shell.
import React, { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { X, BadgeCheck, MapPin, Gauge, Sparkles, Flag } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { REPORT_REASONS, TRACK_QUESTIONS, MIN_AGE } from '../../lib/connect';
import styles from '../../app/connect/connect.module.css';

export function useConnectApi() {
  const { token } = useAuth();
  return useCallback(
    async (path, { method = 'GET', body } = {}) => {
      try {
        const res = await fetch(path, {
          method,
          cache: 'no-store',
          headers: { ...(body ? { 'Content-Type': 'application/json' } : {}), ...(token ? { Authorization: `Bearer ${token}` } : {}) },
          body: body ? JSON.stringify(body) : undefined
        });
        const data = await res.json().catch(() => ({}));
        if (res.ok && data.success) return data;
        return { ...data, success: false, error: data.error || 'Something went wrong. Please try again.' };
      } catch {
        return { success: false, error: 'Network error. Please try again.' };
      }
    },
    [token]
  );
}

export function Sheet({ title, eyebrow, onClose, children, busy = false }) {
  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape' && !busy) onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose, busy]);
  // Portalled to <body> so no page stacking context can put the tab bar on top.
  if (typeof document === 'undefined') return null;
  return createPortal(
    <div className="sheet-overlay" onClick={() => !busy && onClose()}>
      <div className={`sheet ${styles.sheet}`} role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()}>
        <div className="sheet-grabber" />
        <button type="button" className="icon-btn sheet-close" onClick={onClose} disabled={busy} aria-label="Close"><X size={18} /></button>
        {eyebrow && <span className="tc-label">{eyebrow}</span>}
        <h2 className={styles.sheetTitle}>{title}</h2>
        {children}
      </div>
    </div>,
    document.body
  );
}

/** A member as other members see them. `children` go under the details (buttons). */
export function PersonCard({ person, compact = false, extra = null, children }) {
  const [i, setI] = useState(0);
  if (!person) return null;
  const photos = person.photos || [];
  return (
    <article className={`${styles.person} ${compact ? styles.personCompact : ''}`}>
      <div className={styles.personPhoto} onClick={() => photos.length > 1 && setI((i + 1) % photos.length)}>
        {photos[i] ? <img src={photos[i]} alt={`${person.name}, photo ${i + 1}`} loading="lazy" /> : <span className={styles.noPhoto}>{person.name?.[0]}</span>}
        {!compact && photos.length > 1 && (
          <span className={styles.dots} aria-hidden="true">{photos.map((_, k) => <i key={k} className={k === i ? styles.dotOn : ''} />)}</span>
        )}
      </div>
      <div className={styles.personBody}>
        <h3 className={styles.personName}>
          <span className={styles.nameText}>{person.name}{person.age ? <span>, {person.age}</span> : null}</span>
          {person.verified && <BadgeCheck size={17} className={styles.verified} aria-label="Verified" />}
        </h3>
        <p className={styles.personMeta}>
          {person.area && <span><MapPin size={13} />{person.area}</span>}
          {person.pace && <span><Gauge size={13} />{person.pace}</span>}
          {person.personality && <span><Sparkles size={13} />{person.personality}</span>}
        </p>
        {!compact && person.bio && <p className={styles.bio}>{person.bio}</p>}
        {!compact && person.likes?.length > 0 && (
          <ul className={styles.tags}>{person.likes.map((l) => <li key={l}>{l}</li>)}</ul>
        )}
        {extra}
        {children}
      </div>
    </article>
  );
}

export function ReportSheet({ person, context = '', onClose, onDone }) {
  const api = useConnectApi();
  const [reason, setReason] = useState('');
  const [note, setNote] = useState('');
  const [block, setBlock] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [sent, setSent] = useState(false);

  const send = async (onlyBlock = false) => {
    if (!onlyBlock && !reason) return setError('Choose a reason.');
    setBusy(true);
    const res = await api('/api/connect/safety', {
      method: 'POST',
      body: onlyBlock ? { action: 'block', targetId: person.id } : { action: 'report', block, targetId: person.id, reason, note, context }
    });
    setBusy(false);
    if (!res.success) return setError(res.error);
    setSent(true);
    onDone?.({ blocked: onlyBlock || block });
  };

  return (
    <Sheet title={sent ? 'Thank you' : `Report or block ${person.name}`} eyebrow="Safety" onClose={onClose} busy={busy}>
      {sent ? (
        <>
          <p className={styles.muted}>Club Admin will look at this. {block ? `You will not see ${person.name} again, and they will not see you.` : ''} If you are in danger right now, call 112.</p>
          <button type="button" className="btn btn-accent btn-block" onClick={onClose}>Done</button>
        </>
      ) : (
        <>
          <span className="group-label">What happened?</span>
          <div className={styles.choiceList}>
            {REPORT_REASONS.map((r) => (
              <button key={r.value} type="button" className={`choice ${reason === r.value ? 'on' : ''}`} onClick={() => { setReason(r.value); setError(''); }}>{r.label}</button>
            ))}
          </div>
          <div className="form-group" style={{ marginTop: 12 }}>
            <label htmlFor="rp-note">Anything else? <em>(optional)</em></label>
            <textarea id="rp-note" className="input-field" rows={3} maxLength={1000} value={note} onChange={(e) => setNote(e.target.value)} />
          </div>
          <label className="check-row"><input type="checkbox" checked={block} onChange={(e) => setBlock(e.target.checked)} /><span>Also block {person.name}</span></label>
          {error && <p className="ticket-error" role="alert">{error}</p>}
          <div className={styles.row}>
            <button type="button" className="btn btn-secondary" onClick={() => send(true)} disabled={busy}>Just block</button>
            <button type="button" className="btn btn-accent" onClick={() => send(false)} disabled={busy}><Flag size={15} /><span>{busy ? 'Sending…' : 'Send report'}</span></button>
          </div>
        </>
      )}
    </Sheet>
  );
}

/** The Track 2 ("Run, Fun & Dating") questions. value: answers object. */
export function TrackQuestions({ value, onChange, errors = {} }) {
  const set = (k, v) => onChange({ ...value, [k]: v });
  return (
    <div className={styles.trackQs}>
      {TRACK_QUESTIONS.map((q) => (
        <div key={q.id} className="form-group" data-invalid={errors[q.id] ? 'true' : undefined}>
          <span className="group-label">{q.text}</span>
          {q.type === 'range' ? (
            <div className={styles.rangeRow}>
              <input aria-label="Youngest" className="input-field" type="number" inputMode="numeric" min={MIN_AGE} max={90} value={value.ageRange?.[0] ?? ''} onChange={(e) => set('ageRange', [e.target.value, value.ageRange?.[1] ?? ''])} />
              <span>to</span>
              <input aria-label="Oldest" className="input-field" type="number" inputMode="numeric" min={MIN_AGE} max={90} value={value.ageRange?.[1] ?? ''} onChange={(e) => set('ageRange', [value.ageRange?.[0] ?? '', e.target.value])} />
            </div>
          ) : (
            <div className="choice-row wrap" role="radiogroup">
              {q.options.map((o) => (
                <button key={o.value} type="button" role="radio" aria-checked={value[q.id] === o.value} className={`choice ${value[q.id] === o.value ? 'on' : ''}`} onClick={() => set(q.id, o.value)}>{o.label}</button>
              ))}
            </div>
          )}
          {errors[q.id] && <p className="field-error" role="alert">{errors[q.id]}</p>}
        </div>
      ))}
    </div>
  );
}

export const when = (iso) =>
  new Date(iso).toLocaleString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata' });
