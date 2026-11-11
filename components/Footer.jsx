'use client';

import React from 'react';
import Link from 'next/link';
import { useEvents } from '../context/EventContext';

const INSTAGRAM_URL = 'https://www.instagram.com/thechaseeclub/';
const WHATSAPP_URL = 'https://chat.whatsapp.com/FragqSRzuKQIxEHsNAs9EQ';

export default function Footer() {
  const { pastRuns: events = [] } = useEvents() || {};

  // Formats and venues come from runs that have already happened, so the footer
  // stays in step with whatever the admin posts.
  const formats = [...new Set(events.map((e) => e.category).filter(Boolean))].slice(0, 5);
  const venues = [...new Set(events.map((e) => e.venue).filter(Boolean))].slice(0, 5);

  return (
    <footer className="site-footer">
      <div className="container">
        <div className="footer-grid">
          <div className="footer-brand-col">
            <div className="footer-brand">
              <div className="brand-logo">
                <img src="/assets/chase-club-logo.jpg" alt="" />
              </div>
              <span className="brand-title">The Chase Club</span>
            </div>
            <p className="footer-tagline">
              Delhi&apos;s community running crew. Run, sweat, connect, belong. We chase pace, not perfection.
            </p>
          </div>

          <div className="footer-col">
            <h4>Run Formats</h4>
            <ul>
              {formats.length > 0
                ? formats.map((f) => <li key={f}><Link href="/events?view=past">{f}</Link></li>)
                : <li><Link href="/events">See all runs</Link></li>}
            </ul>
          </div>

          <div className="footer-col">
            <h4>Portal</h4>
            <ul>
              <li><Link href="/events">Upcoming Runs</Link></li>
              <li><Link href="/events?view=past">Run Log</Link></li>
              <li><Link href="/login">Login / Register</Link></li>
              <li><Link href="/admin">Admin</Link></li>
            </ul>
          </div>

          <div className="footer-col">
            <h4>Where We&apos;ve Run</h4>
            <ul>
              {venues.map((v) => <li key={v}>{v}</li>)}
              <li><a href={INSTAGRAM_URL} target="_blank" rel="noopener noreferrer">Instagram @thechaseeclub</a></li>
              <li><a href={WHATSAPP_URL} target="_blank" rel="noopener noreferrer">WhatsApp Community</a></li>
            </ul>
          </div>
        </div>

        <div className="footer-bottom">
          <div>&copy; {new Date().getFullYear()} The Chase Club Delhi</div>
          <div>Run · Sweat · Connect · Belong</div>
        </div>
      </div>
    </footer>
  );
}
