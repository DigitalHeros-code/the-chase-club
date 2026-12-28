'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import Navbar, { INSTAGRAM_URL } from '../../components/Navbar';
import Footer from '../../components/Footer';
import LoginPortal from '../../components/LoginPortal';
import ProofStrip from '../../components/ProofStrip';
import { useEvents } from '../../context/EventContext';
import { useSiteData } from '../../context/SiteDataContext';
import { runWhen } from '../../lib/runs';
import { placeName } from '../../lib/proof';

// For gyms, venues, cafés, brands and creators: the club's real numbers
// and run history (lib/proof.js), what a partnership can look like, and
// how to get in touch. Every figure is counted, none is typed in.
const IDEAS = [
  { title: 'Host a run', body: 'Your gym, turf, rooftop or park as start or finish.' },
  { title: 'Sponsor a hunt', body: 'Put up the prize or the checkpoints.' },
  { title: 'Be the café', body: 'Our runners come in for coffee at 10 AM.' },
  { title: 'Create with us', body: 'Photographers, DJs and creators.' }
];

const HOW = [
  'Every runner is approved, accepts a safety waiver and gives an emergency contact.',
  'We handle sign-ups, payments and the run plan.',
  'A club run lead is on the ground.'
];

function Split({ title, rows }) {
  if (!rows?.length) return null;
  return (
    <div className="tc-split">
      <h3>{title}</h3>
      <ul>
        {rows.map((r) => (
          <li key={r.value}>
            <span>{r.label}</span>
            <span className="tc-split-bar"><span style={{ width: `${r.pct}%` }} /></span>
            <b>{r.pct}%</b>
          </li>
        ))}
      </ul>
    </div>
  );
}

export default function PartnerPage() {
  const [showLogin, setShowLogin] = useState(false);
  const { pastRuns } = useEvents();
  const { proof, site } = useSiteData();
  // A partner should reach Club Admin directly, not post in the members'
  // WhatsApp group: the club's own number when set, otherwise Instagram DM.
  const contactHref = site.whatsappLink || INSTAGRAM_URL;
  const since = proof?.firstRunISO ? runWhen({ dateISO: proof.firstRunISO }).date.replace(/^\w+ /, '') : '';

  return (
    <>
      {showLogin && <LoginPortal onComplete={() => setShowLogin(false)} onCancel={() => setShowLogin(false)} />}
      <Navbar onOpenLogin={() => setShowLogin(true)} />
      <main className="tc-partner">
        <div className="container">
          <header className="page-head">
            <h1 className="page-title">Partner <em>with us</em></h1>
            <p className="page-sub">
              For gyms, venues, cafés and brands. We bring runners out on Sunday mornings in Delhi.
            </p>
          </header>

          {proof && <ProofStrip proof={proof} />}

          <section className="tc-section tc-section-tight">
            <span className="tc-label">Track record{since ? ` · since ${since}` : ''}</span>
            {proof?.partners?.length > 0 && (
              <p className="tc-body">Partners so far: {proof.partners.join(', ')}.</p>
            )}
            <ul className="tc-partner-runs">
              {pastRuns.map((run) => {
                const { date } = runWhen(run);
                const n = proof?.headcounts?.[run.id];
                return (
                  <li key={run.id}>
                    <span className="tc-partner-date">{date}</span>
                    <span className="tc-partner-title">{run.title}</span>
                    <span className="tc-partner-meta">{[placeName(run), run.partner && run.partner.toLowerCase() !== placeName(run).toLowerCase() && `with ${run.partner}`, n && `${n} runners`].filter(Boolean).join(' · ')}</span>
                  </li>
                );
              })}
            </ul>
          </section>

          {proof?.audience && (
            <section className="tc-section tc-section-tight">
              <span className="tc-label">Who signs up · {proof.audience.answered} members answered</span>
              <div className="tc-splits">
                <Split title="Age" rows={proof.audience.age} />
                <Split title="Gender" rows={proof.audience.gender} />
                <Split title="Where they live" rows={proof.audience.area} />
              </div>
            </section>
          )}

          <section className="tc-section tc-section-tight">
            <span className="tc-label">Ways to work together</span>
            <ul className="tc-steps plain">
              {IDEAS.map(({ title, body }) => (
                <li key={title}>
                  <div><h4>{title}</h4><p>{body}</p></div>
                </li>
              ))}
            </ul>
          </section>

          <section className="tc-section tc-section-tight">
            <span className="tc-label">How we run it</span>
            <ul className="tc-rules-list plain">
              {HOW.map((line) => <li key={line}><p>{line}</p></li>)}
            </ul>
          </section>

          <section className="tc-section tc-closing">
            <h2 className="tc-title">Let’s <em>talk</em></h2>
            <p className="tc-body">Tell us what you have in mind. We’ll reply with dates and numbers.</p>
            <div className="tc-hero-actions">
              <a href={contactHref} target="_blank" rel="noopener noreferrer" className="btn btn-accent tc-hero-btn">
                {site.whatsappLink ? 'Message us on WhatsApp' : 'DM us on Instagram'}
              </a>
              <p className="tc-next">
                {site.email && <><a href={`mailto:${site.email}`} className="tc-link">{site.email}</a> · </>}
                {site.whatsappLink && <><a href={INSTAGRAM_URL} target="_blank" rel="noopener noreferrer" className="tc-link">DM @thechaseeclub</a>{' · '}</>}
                <Link href="/events?view=past" className="tc-link">Full run log</Link>
              </p>
            </div>
          </section>
        </div>
      </main>
      <Footer />
    </>
  );
}
