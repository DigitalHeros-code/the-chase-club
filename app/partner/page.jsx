'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import Navbar, { INSTAGRAM_URL } from '../../components/Navbar';
import Footer from '../../components/Footer';
import LoginPortal from '../../components/LoginPortal';
import PageTop from '../../components/PageTop';
import home from '../../components/chase-home/ChaseHome.module.css';
import ProofStrip from '../../components/ProofStrip';
import { useEvents } from '../../context/EventContext';
import { useSiteData } from '../../context/SiteDataContext';
import { runWhen } from '../../lib/runs';
import { placeName } from '../../lib/proof';

// For gyms, venues, cafés, brands and creators: the club's real numbers
// and run history (lib/proof.js), what a partnership can look like, and
// how to get in touch. Every figure is counted, none is typed in.
const IDEAS = [
  { title: 'Host a run', body: 'Your gym, mall, turf, rooftop or café as start or finish.' },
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
  const contactLabel = site.whatsappLink ? 'Message us on WhatsApp' : 'DM us on Instagram';
  const since = proof?.firstRunISO ? runWhen({ dateISO: proof.firstRunISO }).date.replace(/^\w+ /, '') : '';

  return (
    <>
      {showLogin && <LoginPortal onComplete={() => setShowLogin(false)} onCancel={() => setShowLogin(false)} />}
      <Navbar onOpenLogin={() => setShowLogin(true)} />
      <main className="tc-partner flush">
        <PageTop
          title={<>Partner<br />with us</>}
          sub="For gyms, venues, cafés and brands. We bring runners out on Sunday mornings in Delhi."
          note="Let’s run it"
          photo="/assets/home/huddle-bw.jpg"
          focus="50% 42%"
        >
          <a href={contactHref} target="_blank" rel="noopener noreferrer" className="btn btn-accent">{contactLabel}</a>
        </PageTop>
        {proof && <ProofStrip proof={proof} />}

        <div className={home.root}>
          <section className={home.pad}>
            <h2 className={home.h1} data-rise>Work together</h2>
            <ul className="tc-ideas">
              {IDEAS.map(({ title, body }) => <li key={title}><h3 className={home.h4}>{title}</h3><p>{body}</p></li>)}
            </ul>
          </section>

          <section className={`${home.pad} ${home.know}`}>
            <div>
              <h2 className={home.h1} data-rise>Track<br />record</h2>
              {since && <p className={home.grey}>Since {since}</p>}
              {proof?.partners?.length > 0 && <p className="tc-with">Partners so far: {proof.partners.join(', ')}.</p>}
            </div>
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
            <section className={home.pad}>
              <h2 className={home.h1} data-rise>Who signs up</h2>
              <p className={home.grey}>{proof.audience.answered} members answered</p>
              <div className="tc-splits">
                <Split title="Age" rows={proof.audience.age} />
                <Split title="Gender" rows={proof.audience.gender} />
                <Split title="Where they live" rows={proof.audience.area} />
              </div>
            </section>
          )}

          <section className={`${home.pad} ${home.know}`}>
            <h2 className={home.h1} data-rise>How we<br />run it</h2>
            <ul className="tc-how">{HOW.map((line) => <li key={line}>{line}</li>)}</ul>
          </section>

          <section className={home.closing}>
            <img src="/assets/home/red-fountain-night.jpg" alt="" loading="lazy" />
            <h2 className={home.display}>Let’s talk</h2>
            <p className="tc-talk">Tell us what you have in mind. We’ll reply with dates and numbers.</p>
            <a href={contactHref} target="_blank" rel="noopener noreferrer" className={home.btn}>{contactLabel}</a>
            <p className="tc-talk-links">
              {site.email && <a href={`mailto:${site.email}`}>{site.email}</a>}
              {site.whatsappLink && <a href={INSTAGRAM_URL} target="_blank" rel="noopener noreferrer">DM @thechaseeclub</a>}
              <Link href="/events?view=past">Full run log</Link>
            </p>
          </section>
        </div>
      </main>
      <Footer />
    </>
  );
}
