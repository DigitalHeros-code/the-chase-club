'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import Navbar from './Navbar';
import Footer from './Footer';
import LoginPortal from './LoginPortal';
import { LEGAL } from '../lib/legal';

/** Page frame for /privacy and /terms, plus the Grievance Officer block. */
export default function LegalShell({ eyebrow, title, children }) {
  const [showLogin, setShowLogin] = useState(false);
  return (
    <>
      {showLogin && <LoginPortal onComplete={() => setShowLogin(false)} onCancel={() => setShowLogin(false)} />}
      <Navbar onOpenLogin={() => setShowLogin(true)} />
      <main>
        <div className="container">
          <header className="page-head">
            <span className="eyebrow">{eyebrow}</span>
            <h1 className="page-title">{title}</h1>
            <p className="page-sub">Last updated {LEGAL.updated}. See also our <Link href="/privacy" className="tc-link">Privacy Policy</Link> and <Link href="/terms" className="tc-link">Terms</Link>.</p>
          </header>
          <article className="legal-doc">{children}</article>
        </div>
      </main>
      <Footer />
    </>
  );
}

export function GrievanceOfficer() {
  const g = LEGAL.grievance;
  return (
    <div className="legal-box" id="grievance">
      <b>Grievance Officer</b>
      {g.name ? <span>{g.name}</span> : <span>Club Admin, {LEGAL.operator}</span>}
      {g.email ? <a href={`mailto:${g.email}`} className="tc-link">{g.email}</a> : <span>Message the club on WhatsApp (link at the bottom of every page) and ask for the Grievance Officer.</span>}
      {g.address && <span>{g.address}</span>}
      <span>We acknowledge every complaint within 24 hours and resolve it within 15 days.</span>
    </div>
  );
}
