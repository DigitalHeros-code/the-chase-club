'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Search, X } from 'lucide-react';
import { useEvents } from '../context/EventContext';
import { runWhen } from '../lib/runs';
import { GAMES } from '../lib/clubGames';
import { CONNECT_ENABLED } from '../lib/connect';

const PAGES = [
  { href: '/events', title: 'Club runs', sub: 'Upcoming and past' },
  { href: '/games', title: 'Club games', sub: 'How to play' },
  { href: '/hybrid', title: 'Hybrid', sub: 'HYROX, Yoddha and Devils Circuit partners' },
  ...(CONNECT_ENABLED ? [{ href: '/connect', title: 'Connect', sub: 'Find a running buddy' }] : []),
  { href: '/partner', title: 'Partner with us', sub: 'Gyms, venues, cafés and brands' }
];

// Run links load the page afresh: it reads the search from its address as it opens.
const Item = ({ href, ...rest }) => (href.startsWith('/events?') ? <a href={href} {...rest} /> : <Link href={href} {...rest} />);

// Finds runs, games and pages from what the site has already loaded.
export default function SearchSheet({ onClose }) {
  const { upcomingRuns, pastRuns } = useEvents();
  const [q, setQ] = useState('');
  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  const all = useMemo(() => {
    const run = (r, view) => ({ href: `/events?${view}q=${encodeURIComponent(r.title || '')}`, title: r.title, sub: [runWhen(r).date, r.venue || r.area || r.location].filter(Boolean).join(' · ') });
    return [
      ...upcomingRuns.map((r) => run(r, '')),
      ...PAGES,
      ...GAMES.map((g) => ({ href: '/games', title: g.title, sub: g.tagline })),
      ...pastRuns.map((r) => run(r, 'view=past&'))
    ];
  }, [upcomingRuns, pastRuns]);
  const words = q.toLowerCase().trim();
  const found = (words ? all.filter((x) => `${x.title} ${x.sub}`.toLowerCase().includes(words)) : all).slice(0, 6);

  return (
    <div className="sheet-overlay" onClick={onClose}>
      <div className="sheet" role="dialog" aria-modal="true" aria-label="Search" onClick={(e) => e.stopPropagation()}>
        <div className="sheet-grabber" />
        <button type="button" className="icon-btn sheet-close" onClick={onClose} aria-label="Close"><X size={18} /></button>
        <h2 className="sheet-title">Search</h2>
        <div className="search-wrap">
          <Search size={18} />
          <input type="search" className="input-field" placeholder="Runs, games, races" aria-label="Search the site" value={q} onChange={(e) => setQ(e.target.value)} autoFocus />
        </div>
        <ul className="find-list" aria-live="polite">
          {found.map((x) => (
            <li key={x.href + x.title}><Item href={x.href} onClick={onClose}><span><b>{x.title}</b><small>{x.sub}</small></span><ArrowRight size={18} className="go" aria-hidden="true" /></Item></li>
          ))}
        </ul>
        {found.length === 0 && <p className="tc-body">Nothing found for “{q}”.</p>}
      </div>
    </div>
  );
}
