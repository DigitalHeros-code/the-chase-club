import React from 'react';

// The club's own poster drawings: flat shapes in the poster colours, used for
// every banner. All decorative, so hidden from screen readers.

const SKIN = ['#b8683c', '#93492a'];
const INK = '#14303d';

const limb = (d, color, w) => <path d={d} fill="none" stroke={color} strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" />;

/** Starburst: `n` spikes around the middle of a 400 x 400 box. */
export function Burst({ color, n = 18, inner = 118, className }) {
  const pts = Array.from({ length: n * 2 }, (_, i) => {
    const a = (Math.PI * i) / n - Math.PI / 2;
    const r = i % 2 ? inner : 198;
    return `${(200 + r * Math.cos(a)).toFixed(1)},${(200 + r * Math.sin(a)).toFixed(1)}`;
  }).join(' ');
  return <svg viewBox="0 0 400 400" className={className} aria-hidden="true" focusable="false"><polygon points={pts} fill={color} /></svg>;
}

/** One runner in full stride, inside a 400 x 400 box. */
function Figure({ top, shorts, shoes, hair = INK, skin = SKIN, long = false, flag }) {
  const [near, far] = skin;
  return (
    <g>
      {limb('M214 128L148 142L128 200', far, 25)}
      {limb('M196 212L146 284', far, 40)}
      {limb('M146 284L68 296', far, 27)}
      <path d="M78 279l-24 1c-8 10-12 26-13 45 0 7 9 9 13 3l12-18 16-4z" fill={shoes} />
      {limb('M198 214L166 260', shorts, 50)}
      {long && <path d="M232 52c-30-14-58-6-84 14 18 0 22 6 40 4 12 8 30 8 40 0z" fill={hair} />}
      {limb('M226 108L240 88', near, 24)}
      <path d="M205 106c12-8 34-5 41 7 5 9 2 20-3 32l-28 72c-14 10-36 6-46-6l22-84c2-9 6-16 14-21z" fill={top} />
      {limb('M200 214L272 226', near, 42)}
      {limb('M272 226L262 304', near, 28)}
      {limb('M198 213L244 221', shorts, 52)}
      <path d="M248 298h28l8 12 30 10c8 3 8 14-1 14h-62c-5 0-8-3-7-8z" fill={shoes} />
      <circle cx="252" cy="70" r="27" fill={near} />
      <path d="M226 74c-6-22 6-40 28-40 14 0 24 7 27 18-14 4-28 3-36 0-2 9-8 14-19 22z" fill={hair} />
      {flag && <><path d="M322 190V-62" stroke="#f7f1d9" strokeWidth="8" strokeLinecap="round" /><path d="M319-60c-34-14-58 14-104-4v64c46 18 70-10 104 4z" fill={flag} /></>}
      {limb('M224 134L274 176', near, 26)}
      {limb('M274 176L322 146', near, 22)}
      <circle cx="324" cy="144" r="14" fill={near} />
      {limb('M222 132L240 147', top, 32)}
    </g>
  );
}

const art = (box, className, children) => <svg viewBox={box} className={className} aria-hidden="true" focusable="false">{children}</svg>;

export function Runner({ className, ...look }) {
  return art(look.flag ? '30 -76 320 426' : '30 10 320 340', className, <Figure top="#ff7a3d" shorts={INK} shoes="#ffc857" {...look} />);
}

/** Two runners in step. */
export function Pair({ className }) {
  return art('10 -10 480 370', className, (
    <>
      <g transform="translate(150 -14)"><Figure top="#f7f1d9" shorts="#3a2866" shoes="#ff7a3d" hair="#2b1c1a" skin={['#8d5030', '#6f3b22']} /></g>
      <Figure top="#ff7a3d" shorts="#24173f" shoes="#f7f1d9" hair="#1c1230" long />
    </>
  ));
}

/** Pushing a loaded sled. */
export function SledPush({ className }) {
  const [near, far] = SKIN;
  return art('20 40 560 320', className, (
    <>
      <path d="M352 338c-18 0-24-8-28-20h28l10 6h176l10-6h28c-4 12-10 20-28 20z" fill="#f5f5f0" />
      <path d="M414 84v240M520 84v240" stroke="#f5f5f0" strokeWidth="13" strokeLinecap="round" />
      <g fill="#ff4d36"><rect x="428" y="288" width="78" height="26" rx="7" /><rect x="428" y="258" width="78" height="26" rx="7" /></g>
      <g fill="#b92a18"><rect x="434" y="228" width="66" height="26" rx="7" /></g>
      <path d="M467 210v20" stroke="#f5f5f0" strokeWidth="13" strokeLinecap="round" />
      {limb('M300 156L352 178L410 146', far, 24)}
      {limb('M196 204L268 258', far, 42)}
      {limb('M268 258L226 326', far, 28)}
      <path d="M212 318l28 6 6 10 24 6c7 2 6 12-2 12h-56c-6 0-9-4-7-9z" fill="#ff4d36" />
      {limb('M196 206L238 236', '#3a3d3b', 52)}
      {limb('M194 206L128 252', near, 43)}
      {limb('M128 252L64 310', near, 29)}
      <path d="M50 296l24 22-4 12 12 14c5 6-1 12-8 10-16-4-34-18-42-34-3-6 0-9 4-12z" fill="#ff4d36" />
      {limb('M194 206L152 235', '#4c504d', 54)}
      <path d="M292 118c14-4 34 6 36 22 1 12-6 22-18 28l-96 62c-18 4-36-8-38-26 0-8 4-14 12-20z" fill="#f5f5f0" />
      {limb('M314 142L332 130', near, 25)}
      <circle cx="352" cy="114" r="27" fill={near} />
      <path d="M326 122c-10-20 0-40 22-42 14-2 25 4 29 14-13 6-26 7-35 5 0 9-6 16-16 23z" fill="#ff4d36" />
      {limb('M308 146L362 160', near, 27)}
      {limb('M362 160L412 124', near, 23)}
      <circle cx="414" cy="122" r="14" fill={near} />
    </>
  ));
}

/** A cup of coffee. */
export function Cup({ className }) {
  return art('0 0 320 320', className, (
    <>
      <path d="M118 92c-16-18 14-28 0-50M160 92c-16-18 14-28 0-50M202 92c-16-18 14-28 0-50" fill="none" stroke="#f7f1d9" strokeWidth="11" strokeLinecap="round" />
      <path d="M232 146h20c42 0 42 72-6 72h-20" fill="none" stroke="#f7f1d9" strokeWidth="20" />
      <path d="M72 118h176v74c0 44-30 72-70 72h-36c-40 0-70-28-70-72z" fill="#f7f1d9" />
      <path d="M72 118h176v20H72z" fill="#6f3b22" />
      <path d="M40 278h240c0 14-12 22-26 22H66c-14 0-26-8-26-22z" fill={INK} />
    </>
  ));
}
