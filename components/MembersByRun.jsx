'use client';

import React, { useMemo, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { AGE_RANGES, SIGNUP_GENDERS, AREAS, REASONS, optionLabel } from '../lib/siteFacts';
import { groupMembersByRun, firstRunRequests } from '../lib/memberRuns';

const IN = 'en-IN';
const TZ = { timeZone: 'Asia/Kolkata' };
const dayLabel = (iso, withYear = true) =>
  new Date(`${iso}T12:00:00+05:30`).toLocaleDateString(IN, { ...TZ, day: 'numeric', month: 'short', ...(withYear ? { year: 'numeric' } : {}) });
const createdLabel = (ts) =>
  new Date(ts).toLocaleString(IN, { ...TZ, day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' });
const nextDay = (iso) => {
  const d = new Date(`${iso}T12:00:00+05:30`);
  d.setDate(d.getDate() + 1);
  return d.toISOString().slice(0, 10);
};

function groupTitle(g) {
  if (g.key === 'next') return 'Next run (not posted yet)';
  if (g.key === 'unknown') return 'Sign-up date not recorded';
  const r = g.run;
  const num = r.runNumber ? `Run #${String(r.runNumber).padStart(2, '0')} · ` : '';
  return `${num}${r.title || 'Run'}`;
}

function groupWindow(g) {
  if (g.key === 'next') return `Accounts made after ${dayLabel(g.from)}`;
  if (g.key === 'unknown') return 'Older accounts without a sign-up time';
  const when = new Date(`${g.run.dateISO}T12:00:00+05:30`).toLocaleDateString(IN, { ...TZ, weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
  const window = g.from ? `${dayLabel(nextDay(g.from), false)} – ${dayLabel(g.to, false)}` : `up to ${dayLabel(g.to, false)}`;
  return `${when} · accounts made ${window}`;
}

// Admin → Members, one block per run: who created their account for which
// run (lib/memberRuns.js). Every block starts closed.
export default function MembersByRun({ members, runs, requests }) {
  const groups = useMemo(() => groupMembersByRun(members, runs), [members, runs]);
  const firstReq = useMemo(() => firstRunRequests(requests), [requests]);
  const [open, setOpen] = useState(() => new Set());
  const toggle = (key) => setOpen((prev) => {
    const next = new Set(prev);
    if (next.has(key)) next.delete(key);
    else next.add(key);
    return next;
  });

  return (
    <div className="mrun-list">
      {groups.map((g) => {
        const isOpen = open.has(g.key);
        return (
          <div key={g.key} className={`mrun-group ${isOpen ? 'open' : ''}`}>
            <button type="button" className="mrun-head" onClick={() => toggle(g.key)} aria-expanded={isOpen}>
              <span className="mrun-text">
                <span className="mrun-title">{groupTitle(g)}</span>
                <span className="mrun-sub">{groupWindow(g)}</span>
              </span>
              <span className={`count-pill ${g.members.length ? '' : 'neutral'}`}>{g.members.length} joined</span>
              <ChevronDown size={17} className="mrun-chev" aria-hidden="true" />
            </button>
            {isOpen && (
              g.members.length === 0 ? (
                <p className="mrun-empty">Nobody created an account for this run.</p>
              ) : (
                <div className="req-list mrun-members">
                  {g.members.map((r) => {
                    const req = firstReq.get(r.email);
                    return (
                      <div key={r.id || r.email} className="req-item">
                        <div className="req-top">
                          <span className="req-name">{r.name}</span>
                        </div>
                        <div className="req-meta">
                          <span>{r.email || '—'}</span>
                          <span>+91 {r.phone}</span>
                          <span>IG: {r.instagram || '—'}</span>
                          {r.ageRange && <span>{optionLabel(AGE_RANGES, r.ageRange)} · {optionLabel(SIGNUP_GENDERS, r.gender)}</span>}
                          {r.area && <span>{optionLabel(AREAS, r.area)}</span>}
                          {r.reason && <span>Here for: {optionLabel(REASONS, r.reason)}</span>}
                          <span style={{ color: 'var(--text-dim)' }}>
                            Account created {Number.isFinite(Date.parse(r.createdAt)) ? createdLabel(r.createdAt) : '—'}
                          </span>
                          <span style={{ color: 'var(--text-dim)' }}>
                            {req ? `First run request: ${req.label || 'a run'} (${req.status})` : 'No run request yet'}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )
            )}
          </div>
        );
      })}
    </div>
  );
}
