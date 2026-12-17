'use client';

import React, { useEffect, useState } from 'react';
import { Lock, MapPin } from 'lucide-react';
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
  // Everything a first-timer needs to say yes, in one block.
  const facts = [
    { k: 'Starts', v: [date, time].filter(Boolean).join(', ') },
    ends && { k: run.endTime ? 'Ends' : 'Last on the plan', v: ends },
    { k: 'Where', v: where ? `${where}${run.venue ? '' : ' · exact meet point after approval'}` : 'Shared once you are approved' },
    run.distance && { k: 'Distance', v: `${run.distance} · walk, jog or run` },
    { k: 'Price', v: run.included ? `${price} · ${run.included}` : price }
  ].filter(Boolean);
  const fill = taken !== null ? Math.min(100, Math.round((taken / run.spots) * 100)) : null;

  return (
    <article className={`tc-spot ${poster ? 'has-poster' : ''}`}>
      {poster && <img className="tc-spot-bg" src={poster} alt="" aria-hidden="true" onError={(e) => { e.currentTarget.style.display = 'none'; }} />}
      <div className="tc-spot-inner">
        <div className="tc-spot-top">
          <span className="tc-spot-badge"><span className="tc-spot-dot" />{live ? 'Happening now' : 'Next run'}</span>
          <span className="tc-spot-kind">{kind}</span>
        </div>

        <h3 className="tc-spot-title">{run.title}</h3>

        <dl className="tc-spot-facts">
          {facts.map(({ k, v }) => (
            <div key={k}><dt>{k}</dt><dd>{v}</dd></div>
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

        {(plan.length > 0 || blurb) && (
          <div className="tc-spot-plan">
            <span className="tc-label">What's going to happen</span>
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
          </div>
        )}

        <p className="tc-spot-where">
          {run.venue
            ? <><MapPin size={14} /> {run.venue}</>
            : <><Lock size={14} /> Exact meet point unlocks once you are approved</>}
        </p>

        {fill !== null && (
          <div className="tc-spots">
            <div className="tc-spots-bar"><span style={{ width: `${fill}%` }} /></div>
            <span className="tc-spots-text">
              {run.full ? `All ${run.spots} spots taken` : `${run.spotsLeft} of ${run.spots} spots left`} · only you see this
            </span>
          </div>
        )}
        {fill === null && run.full && <p className="tc-spots tc-spots-text">This run is full</p>}

        {action && <div className="tc-spot-action">{action}</div>}
      </div>
    </article>
  );
}
