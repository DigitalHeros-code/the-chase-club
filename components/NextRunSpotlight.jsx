'use client';

import React, { useEffect, useState } from 'react';
import { Runner } from './PosterArt';
import { formatPrice, formatClock, runWhen, runStartMs, runPosters, isTreasureHunt, planFromDescription } from '../lib/runs';

const pad = (n) => String(n).padStart(2, '0');

function countdownParts(ms) {
  const s = Math.max(0, Math.floor(ms / 1000));
  return [
    { label: 'Days', value: pad(Math.floor(s / 86400)) },
    { label: 'Hrs', value: pad(Math.floor((s % 86400) / 3600)) },
    { label: 'Min', value: pad(Math.floor((s % 3600) / 60)) },
    { label: 'Sec', value: pad(s % 60) }
  ];
}

// The next run, big: live countdown, the day's plan as a numbered timeline,
// one call to action (plus, for Club Admin only, how many spots are filled). `action` is the button the home page
// builds (register / see details / admin link).
export default function NextRunSpotlight({ run, action }) {
  // Starts empty so the server render and the first client render match;
  // the clock fills in after mount and ticks every second.
  const [now, setNow] = useState(null);
  useEffect(() => {
    setNow(Date.now());
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  const { date, time } = runWhen(run);
  const price = formatPrice(run) || 'Free';
  const start = runStartMs(run);
  const left = start !== null && now !== null ? start - now : null;
  const live = left !== null && left <= 0;
  const poster = runPosters(run)[0];
  // The plan comes from the run's tags when the admin set them; otherwise
  // from timed / arrow lines in the description.
  const tags = (run.pacers || []).filter(Boolean);
  const parsed = planFromDescription(run.description);
  const plan = tags.length > 0 ? tags.map((title) => ({ time: '', title, detail: '' })) : parsed.steps;
  const blurb = tags.length > 0 ? (run.description || '').trim() : parsed.rest;
  const kind = isTreasureHunt(run) ? 'Treasure hunt' : (run.category || 'Club run');
  const taken = run.spots && typeof run.spotsLeft === 'number' ? run.spots - run.spotsLeft : null;
  // Finish: the admin's end time, otherwise the last timed step of the plan.
  const lastTimed = [...plan].reverse().find((st) => st.time);
  const ends = run.endTime ? formatClock(run.endTime) : lastTimed ? `${lastTimed.time.trim()} · ${lastTimed.title}` : '';
  const where = run.venue || run.area || '';
  // The four things a first-timer needs. Everything else is in the fold.
  const facts = [
    { k: 'When', v: [date, time].filter(Boolean).join(', ') },
    { k: 'Where', v: where || 'Delhi', note: run.venue ? '' : 'Exact spot after approval' },
    run.distance && { k: 'Distance', v: run.distance },
    { k: 'Price', v: price, note: run.included || '' }
  ].filter(Boolean);
  const fill = taken !== null ? Math.min(100, Math.round((taken / run.spots) * 100)) : null;

  return (
    <article className={`tc-spot ${poster ? 'has-poster' : ''}`}>
      {poster
        ? <div className="tc-spot-photo zoom"><img src={poster} alt="" onError={(e) => { e.currentTarget.style.display = 'none'; }} /></div>
        : (
          <div className="tc-spot-photo date-poster" aria-hidden="true">
            <Runner top="#23485a" shoes="#f5efd6" />
            <b>{date.split(' ')[0]}</b>
            {run.dateDay && <p><span>{String(run.dateDay).padStart(2, '0')}</span><span>{run.dateMonth}</span></p>}
          </div>
        )}
      <div className="tc-spot-inner">
        <div className="tc-spot-top">
          <span className="tc-spot-badge"><span className="tc-spot-dot" />{live ? 'Happening now' : kind}</span>
          {ends && !live && <span className="tc-spot-kind">{run.endTime ? `Ends ${ends}` : `Until about ${ends.split(' · ')[0]}`}</span>}
        </div>

        <h3 className="tc-spot-title">{run.title}</h3>

        <dl className="tc-spot-facts">
          {facts.map(({ k, v, note }) => (
            <div key={k}><dt>{k}</dt><dd>{v}{note && <small>{note}</small>}</dd></div>
          ))}
        </dl>

        {!live && start !== null && (
          <div className="tc-countdown" role="timer" aria-label="Time until the run starts">
            {(left === null ? countdownParts(0).map((p) => ({ ...p, value: '--' })) : countdownParts(left)).map((p) => (
              <div key={p.label} className="tc-countdown-cell">
                <span className="tc-countdown-num">{p.value}</span>
                <span className="tc-countdown-label">{p.label}</span>
              </div>
            ))}
          </div>
        )}

        {action && <div className="tc-spot-action">{action}</div>}

        {(plan.length > 0 || blurb) && (
          <details className="tc-spot-plan tc-fold">
            <summary>The plan</summary>
            {plan.length > 0 && (
              <ol className="tc-timeline">
                {plan.map((step, i) => (
                  <li key={`${step.title}-${i}`}>
                    <span className="tc-timeline-num">{pad(i + 1)}</span>
                    <div className="tc-timeline-text">
                      {step.time && <span className="tc-timeline-time">{step.time}</span>}
                      <span className="tc-timeline-title">{step.title}</span>
                      {step.detail && <span className="tc-timeline-detail">{step.detail}</span>}
                    </div>
                  </li>
                ))}
              </ol>
            )}
            {blurb && <p className="tc-spot-desc">{blurb}</p>}
          </details>
        )}

        {fill !== null && (
          <div className="tc-spots">
            <div className="tc-spots-bar"><span style={{ width: `${fill}%` }} /></div>
            <span className="tc-spots-text">
              {run.full ? `All ${run.spots} spots taken` : `${run.spotsLeft} of ${run.spots} spots left`} · only you see this
            </span>
          </div>
        )}
        {fill === null && run.full && <p className="tc-spots tc-spots-text">This run is full</p>}

      </div>
    </article>
  );
}
