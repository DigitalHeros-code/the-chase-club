import React from 'react';

// The four game logos, drawn as app icons. Decorative: the game's name
// always sits next to them.
const ART = {
  // a runner inside the shrinking zone
  thechase: (
    <>
      <path fill="#1f4fe0" d="M0 0h120v120H0z" />
      <circle cx="60" cy="60" r="53" fill="#2c5df0" />
      <circle cx="60" cy="60" r="40" fill="#4374ff" />
      <circle cx="60" cy="60" r="53" fill="none" stroke="#fff" strokeOpacity=".55" strokeWidth="2.5" strokeDasharray="7 7" />
      <g fill="none" stroke="#fff" strokeWidth="9.5" strokeLinecap="round" strokeLinejoin="round">
        <path d="M45 47h18L54 67l17 9-6 18" />
        <path d="M45 47l-9 11M63 47l10 12 12-4M54 67l-9 14H28" />
      </g>
      <circle cx="75" cy="31" r="9" fill="#ffc857" />
    </>
  ),
  // the zombie
  infection: (
    <>
      <path fill="#ff6a3d" d="M0 0h120v120H0z" />
      <path fill="#e4502a" d="M0 120V96c14-9 30-13 60-13s46 4 60 13v24z" />
      <rect x="22" y="54" width="76" height="20" rx="10" fill="#7fb04f" />
      <path fill="#a8d672" d="M30 46c0-16 13-26 30-26s30 10 30 26v30c0 7-3 11-9 14l-5 3v8c0 4-3 6-6 6H50c-3 0-6-2-6-6v-8l-5-3c-6-3-9-7-9-14z" />
      <path fill="#2a1a2e" d="M28 50c-3-22 12-36 33-36 20 0 34 13 31 36l-8-12-7 7-8-9-8 9-9-9-8 9-8-7z" />
      <circle cx="46" cy="60" r="10.5" fill="#fff" />
      <circle cx="75" cy="61" r="7.5" fill="#fff" />
      <circle cx="48" cy="61" r="4" fill="#2a1a2e" />
      <circle cx="74" cy="62" r="3" fill="#2a1a2e" />
      <path d="M44 84h32M51 79v10M60 79v10M69 79v10" fill="none" stroke="#2a1a2e" strokeWidth="4" strokeLinecap="round" />
    </>
  ),
  // the chest
  hunt: (
    <>
      <path fill="#ffc857" d="M0 0h120v120H0z" />
      <path fill="#ffdb8c" d="M60 62L20 0h22zM60 62L52 0h16zM60 62L78 0h22zM60 62L0 22v22zM60 62l60-40v22z" />
      <path fill="#b65a26" d="M20 58V50c0-13 9-22 22-22h36c13 0 22 9 22 22v8z" />
      <path fill="#8f4219" d="M20 62h80v32c0 4-3 7-7 7H27c-4 0-7-3-7-7z" />
      <path fill="#10182b" d="M32 30c2-1 6-2 10-2v73H32zM78 28c4 0 8 1 10 2v71H78zM20 56h80v8H20z" />
      <rect x="49" y="50" width="22" height="26" rx="6" fill="#fff3d6" />
      <path fill="#10182b" d="M60 56a4.5 4.5 0 0 1 2.6 8.200l1.400 6.300h-8l1.400-6.300A4.500 4.500 0 0 1 60 56z" />
    </>
  ),
  // red against blue
  flag: (
    <>
      <path fill="#10182b" d="M0 0h120v120H0z" />
      <path fill="#1b2744" d="M0 120L120 0v120z" />
      <g fill="none" stroke="#f6f0e2" strokeWidth="6" strokeLinecap="round">
        <path d="M40 20l45 80" />
        <path d="M80 20l-45 80" />
      </g>
      <path fill="#ff5a4a" d="M41 21l18 32c-9 1-13 9-22 10-5 1-9 0-13-1l1-13-12-7c9-1 11-9 17-15 3-3 7-5 11-6z" />
      <path fill="#4b86ff" d="M79 21L61 53c9 1 13 9 22 10 5 1 9 0 13-1l-1-13 12-7c-9-1-11-9-17-15-3-3-7-5-11-6z" />
      <circle cx="40" cy="19" r="5" fill="#ffc857" />
      <circle cx="80" cy="19" r="5" fill="#ffc857" />
    </>
  )
};

export default function GameIcon({ id, className }) {
  return <svg viewBox="0 0 120 120" className={className} aria-hidden="true" focusable="false">{ART[id]}</svg>;
}
