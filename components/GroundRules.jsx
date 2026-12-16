import React from 'react';
import { Camera } from 'lucide-react';
import { CONNECT_ENABLED } from '../lib/connect';

// The code of conduct and the photo rule (Control → Site facts), shown on
// the home page and on Connect.
export default function GroundRules({ site, heading = true }) {
  if (!site) return null;
  return (
    <div className="tc-rules">
      {heading && (
        <>
          <span className="tc-label">Ground rules</span>
          <h2 className="tc-title">Safe for everyone, <em>first-timers included</em></h2>
        </>
      )}
      <ol className="tc-rules-list">
        {site.conduct.filter((rule) => CONNECT_ENABLED || !/\bConnect\b/.test(rule)).map((rule, i) => (
          <li key={rule}>
            <span className="tc-rules-num">{String(i + 1).padStart(2, '0')}</span>
            <p>{rule}</p>
          </li>
        ))}
      </ol>
      <p className="tc-rules-photo"><Camera size={16} aria-hidden="true" /><span>{site.photoRule}</span></p>
    </div>
  );
}
