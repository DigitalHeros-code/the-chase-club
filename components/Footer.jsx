'use client';

import React from 'react';
import Link from 'next/link';
import { INSTAGRAM_URL, WHATSAPP_URL } from './Navbar';

// Footer (Design Brief): founder line, partner line, and three quiet links.
export default function Footer() {
  return (
    <footer className="tc-footer">
      <div className="container tc-footer-inner">
        <div>
          <h2 className="tc-footer-title">Founded by Ankit</h2>
          <p className="tc-footer-sub">
            Brands:{' '}
            <a href={INSTAGRAM_URL} target="_blank" rel="noopener noreferrer">partner with us</a>{' '}
            for runs and hunts.
          </p>
        </div>
        <nav className="tc-footer-links" aria-label="Footer">
          <a href={INSTAGRAM_URL} target="_blank" rel="noopener noreferrer">Instagram</a>
          <a href={WHATSAPP_URL} target="_blank" rel="noopener noreferrer">WhatsApp</a>
          <Link href="/events?view=past">Run Log</Link>
        </nav>
      </div>
    </footer>
  );
}
