'use client';

import React, { useEffect } from 'react';
import { X } from 'lucide-react';

// The full-screen setting behind every sign-in and registration form: a soft
// blurred picture, the club logo, a close button. Two layouts sit on it:
//   <FormStage> + <StageCard>   one small card in the middle (sign in)
//   <FormStage poster=…>        picture on the left, form on the right (register)
export default function FormStage({ label, image = '/assets/home/hero-p.jpg', onClose, closeDisabled = false, children }) {
  useEffect(() => {
    if (!onClose) return undefined;
    const onKey = (e) => { if (e.key === 'Escape' && !closeDisabled) onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose, closeDisabled]);

  return (
    <div className="sheet-overlay stage" role="dialog" aria-modal="true" aria-label={label}>
      <div className="stage-bg" aria-hidden="true"><img src={image} alt="" /></div>
      <div className="stage-scroll">
        <div className="stage-bar">
          <span className="stage-logo" role="img" aria-label="The Chase Club" />
          <button type="button" className="stage-close" onClick={onClose} disabled={closeDisabled} aria-label="Close"><X size={20} /></button>
        </div>
        {children}
      </div>
    </div>
  );
}

// After a form moves to its next step: bring the top of the card back if it
// has been scrolled past.
export function stepIntoView() {
  const card = document.querySelector('.stage-main .stage-card');
  if (card && card.getBoundingClientRect().top < 0) card.scrollIntoView({ block: 'start' });
}

// Round icon, title, one line, then the form.
export function StageCard({ icon, title, sub, children }) {
  return (
    <div className="stage-card stage-small">
      <div className="stage-icon">{icon}</div>
      <h2 className="stage-card-title">{title}</h2>
      {sub && <p className="stage-sub">{sub}</p>}
      {children}
    </div>
  );
}

// Picture and host on the left; title, facts and the form card on the right.
// `whole` shows a run poster uncropped (square on phones).
export function StagePage({ poster, whole = false, posterAlt = '', title, facts = [], cardTitle, children }) {
  return (
    <div className="stage-page">
      <div className="stage-side">
        <div className={`stage-poster${whole ? ' whole' : ''}`}><img src={poster} alt={posterAlt} /></div>
        <div className="stage-host">
          <p className="stage-label">Hosted by</p>
          <a href="https://www.instagram.com/thechaseeclub/" target="_blank" rel="noopener noreferrer">
            <img src="/assets/chase-club-logo.jpg" alt="" /><span>The Chase Club</span><small>Instagram</small>
          </a>
        </div>
      </div>
      <div className="stage-main">
        <h2 className="stage-title">{title}</h2>
        <ul className="stage-facts">
          {facts.filter(Boolean).map((f) => (
            <li key={f.key}>
              <span className="stage-tile" aria-hidden="true">{f.month ? <><i>{f.month}</i><b>{f.day}</b></> : f.icon}</span>
              <span><strong>{f.title}</strong>{f.sub && <small>{f.sub}</small>}</span>
            </li>
          ))}
        </ul>
        <div className="stage-card">
          <h3 className="stage-card-head">{cardTitle}</h3>
          <div className="stage-card-body">{children}</div>
        </div>
      </div>
    </div>
  );
}
