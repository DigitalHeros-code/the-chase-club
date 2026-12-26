'use client';

// Small pieces shared by the race pages and the Club Admin section.
import React, { useCallback, useEffect, useRef } from 'react';
import { useAuth } from '../../context/AuthContext';
import { scene } from '../../lib/raceArt';

/** call(path, method, body) → data, or { error: { code, message } } */
export function useRaceApi() {
  const { token } = useAuth();
  return useCallback(
    async (path, method = 'GET', body) => {
      try {
        const res = await fetch(`/api/hybrid/${path}`, {
          method,
          cache: 'no-store',
          headers: { ...(body ? { 'Content-Type': 'application/json' } : {}), ...(token ? { Authorization: `Bearer ${token}` } : {}) },
          body: body ? JSON.stringify(body) : undefined
        });
        const data = await res.json().catch(() => null);
        if (data?.ok || data?.error) return data;
        return { error: { code: 'ERROR', message: 'Something went wrong. Please try again.' } };
      } catch {
        return { error: { code: 'NETWORK', message: 'No connection. Please try again.' } };
      }
    },
    [token]
  );
}

const Drawing = ({ html }) => <i aria-hidden="true" dangerouslySetInnerHTML={{ __html: html }} />;

/** A series' photo, or its drawing until the club adds one. */
export function Cover({ series, bare = false }) {
  if (bare) return series.cover ? <i><img src={series.cover.url} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} /></i> : <Drawing html={scene(series.slug)} />;
  return (
    <span className="pic">
      {series.cover ? <img src={series.cover.url} alt="" /> : <Drawing html={scene(series.slug)} />}
      {series.cover?.credit && <span className="credit">Photo: {series.cover.credit}{series.cover.licence ? `, ${series.cover.licence}` : ''}</span>}
    </span>
  );
}

const Nobody = () => (
  <svg viewBox="0 0 300 330" aria-hidden="true"><rect width="300" height="330" fill="#2a2624" /><circle cx="150" cy="128" r="52" fill="#4a4440" /><path d="M40 330q6-110 110-114 104 4 110 114z" fill="#4a4440" /></svg>
);
export function Pic({ person, n = 0, src }) {
  const url = src || person?.photos?.[n];
  return <div className="pic">{url ? <img src={url} alt={person ? `${person.name}, photo ${n + 1}` : ''} loading="lazy" /> : person?.club ? <Drawing html={scene('train')} /> : <Nobody />}</div>;
}
export const Tick = () => (
  <svg width="22" height="22" viewBox="0 0 24 24" role="img" aria-label="Verified">
    <path d="M12 1l3 2.500 4-.3 1 3.800 3.200 2.300L21.700 13l1.300 3.700-3.200 2.300-1 3.500-4-.2L12 24l-2.800-1.700-4 .2-1-3.500L1 16.700 2.300 13 .8 9.300 4 7l1-3.800 4 .3z" fill="#4db2ff" />
    <path d="M7 12.500l3.500 3.500L17 9" fill="none" stroke="#06121c" strokeWidth="2.800" />
  </svg>
);
export const Name = ({ person }) => <div className="nm"><h3>{person.name}{person.age ? `, ${person.age}` : ''}</h3>{person.tick && <Tick />}</div>;

export function Chips({ options, value, onPick, label }) {
  return (
    <div className="chips" role="group" aria-label={label}>
      {options.map((o) => {
        const [v, t] = Array.isArray(o) ? o : [o, o];
        return <button key={v} type="button" className={`bt ${value === v ? 'on' : ''}`} aria-pressed={value === v} onClick={() => onPick(v)}>{t}</button>;
      })}
    </div>
  );
}

/** A native dialog: keeps the keyboard inside, closes with Escape or a tap outside. */
export function Dialog({ label, onClose, children }) {
  const ref = useRef(null);
  useEffect(() => {
    const d = ref.current;
    if (!d.open) d.showModal();
    const { overflow } = document.documentElement.style;
    document.documentElement.style.overflow = 'hidden';
    return () => { document.documentElement.style.overflow = overflow; if (d.open) d.close(); };
  }, []);
  return (
    <dialog ref={ref} className="rh-dlg" aria-label={label} onCancel={(e) => { e.preventDefault(); onClose(); }} onClick={(e) => { if (e.target === ref.current) onClose(); }}>
      <div className="x"><button type="button" className="bt" onClick={onClose}>Close</button></div>
      {children}
    </dialog>
  );
}
export const Err = ({ children }) => (children ? <p className="err" role="alert">{children}</p> : null);
