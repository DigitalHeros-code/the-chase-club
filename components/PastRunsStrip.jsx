'use client';

import React from 'react';
import SideScroll from './SideScroll';
import { runWhen, runPosters } from '../lib/runs';

// Runs that already happened, newest first, as a sideways-scrolling strip
// of cards: poster (or the run number), date, title, place.
// `headcounts` (lib/proof.js) maps run id → how many came / were approved.
export default function PastRunsStrip({ runs, headcounts = {} }) {
  return (
    <SideScroll as="ul" label="Past runs" className="tc-past">
      {runs.map((run, i) => {
        const { date } = runWhen(run);
        const poster = runPosters(run)[0];
        const number = run.runNumber || runs.length - i;
        const place = run.venue || run.location || '';
        return (
          <li key={run.id} className="tc-past-card">
            <div className={`tc-past-media tone-${'abc'[i % 3]}`}>
              <span className="tc-past-num">#{String(number).padStart(2, '0')}</span>
              {poster && <img src={poster} alt="" loading="lazy" decoding="async" onError={(e) => { e.currentTarget.style.display = 'none'; }} />}
              <span className="tc-past-date">{date}</span>
            </div>
            <div className="tc-past-body">
              <h3 className="tc-past-title">{run.title}</h3>
              {place && <p className="tc-past-place">{[place, run.distance].filter(Boolean).join(' · ')}</p>}
              {headcounts[run.id] ? <p className="tc-past-count">{headcounts[run.id]} runners</p> : null}
            </div>
          </li>
        );
      })}
    </SideScroll>
  );
}
