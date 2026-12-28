import React from 'react';

const Plate = ({ x, h }) => (
  <>
    <rect x={x} y={176 - h} width="17" height={h} rx="4" fill="#2b2826" />
    <rect x={x} y={176 - h} width="5" height={h} rx="2" fill="#5a544e" />
  </>
);

/** A loaded weight sled, drawn in a 262 × 214 box. */
export function Sled() {
  return (
    <g>
      <path d="M18 206q-14-2-16-20l10-1q2 9 12 9h214q10 0 12-9l10 1q-2 18-16 20z" fill="#ff4d36" />
      <path d="M12 206h232l-6 6H20z" fill="#9c2415" />
      <rect x="26" y="176" width="204" height="12" fill="#c9c2b6" />
      <rect x="26" y="184" width="204" height="4" fill="#7c766d" />
      {[40, 203].map((x) => (
        <React.Fragment key={x}>
          <rect x={x} y="30" width="13" height="148" fill="#c9c2b6" />
          <rect x={x + 9} y="30" width="4" height="148" fill="#7c766d" />
          <rect x={x - 3} y="26" width="19" height="42" rx="4" fill="#ff4d36" />
        </React.Fragment>
      ))}
      <rect x="74" y="120" width="110" height="9" fill="#c9c2b6" />
      {[78, 97, 144, 163].map((x) => <Plate key={x} x={x} h={104} />)}
      <Plate x={120} h={84} />
    </g>
  );
}

/** The hero drawing: the sled on a dark training lane. */
export function IronArt({ className }) {
  return (
    <svg className={className} viewBox="0 0 900 260" preserveAspectRatio="xMidYMax slice" role="img" aria-label="A loaded weight sled on a dark training lane">
      <path d="M0 200H900V260H0z" fill="#151716" />
      <path d="M0 200H900v5H0z" fill="#292d29" />
      {Array.from({ length: 13 }, (_, i) => <path key={i} d={`M${i * 76 - 20} 205h7l-34 55h-12z`} fill="#292d29" />)}
      <path d="M330 222h290l22 14H300z" fill="#0b0908" />
      <g transform="translate(345,14)"><Sled /></g>
      <g stroke="#f3f0ea" strokeWidth="4" opacity=".55"><path d="M250 214h70M190 226h110M275 238h40" /></g>
    </svg>
  );
}
