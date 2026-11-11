'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Navbar from '../../components/Navbar';
import Footer from '../../components/Footer';
import LoginPortal from '../../components/LoginPortal';
import { useAuth } from '../../context/AuthContext';
import { useLiveSync } from '../../context/LiveSyncContext';
import { MapPin, Radar, Timer, Users, ArrowRight, Shield, Biohazard, House, Package, Compass, KeyRound, Trophy, Lock, Hourglass, Ban } from 'lucide-react';
import styles from './games.module.css';

// The games run as their own web app. Its address is deliberately not in
// this file: /api/games only sends the play links (with a signed, expiring
// pass) to people Club Admin has approved, for a run or for the games.
// Each game has its own address and organizer portal inside that app.

const GAMES = [
  {
    id: 'thechase',
    art: 'radar',
    logo: ['The', 'Chase'],
    tag: 'GPS Game',
    title: 'TheChase',
    tagline: 'Real-world tag inside a shrinking zone.',
    description:
      'Catchers hunt, runners hide. Everyone plays on their phone with live GPS, the zone closes in every few minutes and the radar pings the runners’ locations to the catchers.',
    facts: [
      { icon: Users, text: '4+ players, 1 catcher per 4' },
      { icon: Timer, text: '20–60 min rounds' },
      { icon: MapPin, text: 'Any park or campus' },
      { icon: Radar, text: 'Live map & radar pings' }
    ]
  },
  {
    id: 'infection',
    art: 'infection',
    logo: ['Infec', 'tion'],
    tag: 'New · GPS Game',
    title: 'Infection',
    tagline: 'One zombie. Everyone else runs.',
    description:
      'Patient zero starts the outbreak, and every human they tag turns into a zombie and joins the hunt. Hide in safe houses, grab supply drops for shields and decoys, and survive until the timer runs out.',
    facts: [
      { icon: Users, text: '4+ players, 1 zombie per 8' },
      { icon: Biohazard, text: 'Tagged players turn' },
      { icon: House, text: 'Safe houses to hide in' },
      { icon: Package, text: 'Supply drops & a zombie scan' }
    ]
  },
  {
    id: 'hunt',
    art: 'hunt',
    logo: ['Treasure', 'Hunt'],
    tag: 'New · GPS Game',
    title: 'Treasure Hunt',
    tagline: 'Race to hidden checkpoints. Most points wins.',
    description:
      'The host hides checkpoints around the park. Follow the clues and a hot-or-cold ring, claim each spot in person, crack its question or code, and race the other hunters and teams for points.',
    facts: [
      { icon: Users, text: 'Solo or up to 8 teams' },
      { icon: Compass, text: 'Clues & a hot/cold ring' },
      { icon: KeyRound, text: 'Questions, codes & photos' },
      { icon: Trophy, text: 'Speed bonus & power-ups' }
    ]
  }
];

/** Treasure hunt art: hidden checkpoints light up gold as they're found. */
const HUNT_CHESTS = [
  { left: '70%', top: '28%', delay: '0s' },
  { left: '26%', top: '40%', delay: '1.5s' },
  { left: '62%', top: '72%', delay: '3s' },
  { left: '34%', top: '70%', delay: '4.5s' }
];

/** Infection art: humans on the radar turn orange one by one as the outbreak spreads. */
const INFECTION_BLIPS = [
  { left: '68%', top: '30%', delay: '0s' },
  { left: '30%', top: '62%', delay: '1.2s' },
  { left: '58%', top: '74%', delay: '2.4s' },
  { left: '36%', top: '28%', delay: '3.6s' }
];

export default function GamesPage() {
  const { user, token, loading } = useAuth();
  const liveEvent = useLiveSync();
  const [showLoginPortal, setShowLoginPortal] = useState(false);
  // { access, status, links } as decided by the server for this person.
  const [gate, setGate] = useState({ access: false, status: null, links: null });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const loadGate = useCallback(async () => {
    if (!token) {
      setGate({ access: false, status: null, links: null });
      return;
    }
    try {
      const res = await fetch('/api/games', { headers: { Authorization: `Bearer ${token}` }, cache: 'no-store' });
      const data = await res.json();
      if (data.success) setGate({ access: Boolean(data.access), status: data.status || null, links: data.links || null });
    } catch (err) {
      // keep the last known state; retried on the next live tick
    }
  }, [token]);

  useEffect(() => {
    if (!loading) loadGate();
  }, [loading, loadGate]);

  // Unlocks (or locks) within a few seconds of Club Admin's decision.
  useEffect(() => {
    if (liveEvent?.types?.includes('requests')) loadGate();
  }, [liveEvent, loadGate]);

  const requestAccess = async () => {
    if (!user) {
      setShowLoginPortal(true);
      return;
    }
    setError('');
    setBusy(true);
    try {
      const res = await fetch('/api/requests', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ type: 'games' })
      });
      const data = await res.json();
      if (!res.ok || !data.success) setError(data.error || 'Could not send the request.');
      await loadGate();
    } catch (err) {
      setError('Network error. Please try again.');
    }
    setBusy(false);
  };

  return (
    <>
      {showLoginPortal && (
        <LoginPortal onComplete={() => setShowLoginPortal(false)} onCancel={() => setShowLoginPortal(false)} />
      )}

      <Navbar onOpenLogin={() => setShowLoginPortal(true)} />

      <main>
        <div className="container">
          <header className="page-head">
            <span className="eyebrow">Play together</span>
            <h1 className="page-title">Club Games</h1>
            <p className="page-sub">
              Games built for the crew. Get outside, run and play. Open one on your phone and join with a room code.
            </p>
          </header>

          {!gate.access && (
            <div className={`${styles.gate} glass-panel`} role="status">
              <div className="badge-ink">
                {gate.status === 'pending' ? <Hourglass size={20} /> : gate.status === 'rejected' ? <Ban size={20} /> : <Lock size={20} />}
              </div>
              <div className={styles.gateText}>
                <h2>
                  {gate.status === 'pending'
                    ? 'Request pending'
                    : gate.status === 'rejected'
                      ? 'Request not approved'
                      : 'Games are for approved members'}
                </h2>
                <p>
                  {gate.status === 'pending'
                    ? 'Your request is with Club Admin. The games unlock here the moment you are approved. No need to refresh.'
                    : gate.status === 'rejected'
                      ? 'Club Admin did not approve your request to play. Reach out to the crew if you think this is a mistake.'
                      : user
                        ? 'Anyone approved for a run can play. Not on a run yet? Send a request here and Club Admin will review it.'
                        : 'Create a free account, then send a request to play. Anyone approved for a run gets the games too.'}
                </p>
                {error && <p className={styles.gateError} role="alert">{error}</p>}
              </div>
              {!gate.status && (
                <button type="button" onClick={requestAccess} disabled={busy} className="btn btn-accent">
                  <span>{busy ? 'Sending…' : user ? 'Request to play' : 'Sign in to request'}</span> <ArrowRight size={16} />
                </button>
              )}
            </div>
          )}

          <div className={styles.grid}>
            {GAMES.map((game) => (
              <article key={game.id} className={`${styles.card} neu-card`}>
                <div className={`${styles.art} ${styles[game.art] || ''}`} aria-hidden="true">
                  <div className={styles.radar}>
                    <span className={styles.sweep} />
                    <span className={styles.wave} />
                    <span className={`${styles.wave} ${styles.wave2}`} />
                    {game.art === 'infection' ? (
                      INFECTION_BLIPS.map((b) => (
                        <span key={b.left + b.top} className={styles.human} style={{ left: b.left, top: b.top, animationDelay: b.delay }} />
                      ))
                    ) : game.art === 'hunt' ? (
                      HUNT_CHESTS.map((c) => (
                        <span key={c.left + c.top} className={styles.chest} style={{ left: c.left, top: c.top, animationDelay: c.delay }} />
                      ))
                    ) : (
                      <>
                        <span className={styles.blip} style={{ left: '68%', top: '30%' }} />
                        <span className={styles.blip} style={{ left: '30%', top: '62%', animationDelay: '1.6s' }} />
                        <span className={styles.blip} style={{ left: '58%', top: '74%', animationDelay: '2.4s' }} />
                      </>
                    )}
                    <span className={styles.me} />
                  </div>
                  <div className={styles.logo}>
                    {game.logo[0]}<span>{game.logo[1]}</span>
                  </div>
                  <span className={styles.tag}>{game.tag}</span>
                </div>

                <div className={styles.body}>
                  <h3 className={styles.title}>{game.title}</h3>
                  <p className={styles.tagline}>{game.tagline}</p>
                  <p className={styles.desc}>{game.description}</p>

                  <ul className={styles.facts}>
                    {game.facts.map(({ icon: Icon, text }) => (
                      <li key={text}>
                        <span className={styles.factIcon}><Icon size={15} /></span>
                        {text}
                      </li>
                    ))}
                  </ul>

                  {gate.access && gate.links?.[game.id] ? (
                    <div className={styles.actions}>
                      <a href={gate.links[game.id].playUrl} className="btn btn-accent" target="_blank" rel="noopener noreferrer">
                        <span>Play now</span> <ArrowRight size={16} />
                      </a>
                      {gate.links[game.id].hostUrl && (
                        <a href={gate.links[game.id].hostUrl} className="btn btn-secondary" target="_blank" rel="noopener noreferrer">
                          <Shield size={15} /> <span>Host</span>
                        </a>
                      )}
                    </div>
                  ) : (
                    <div className={styles.locked}>
                      <Lock size={14} />
                      <span>{gate.status === 'pending' ? 'Unlocks when your request is approved' : 'Locked. Approved members only'}</span>
                    </div>
                  )}
                  {game.hostNote && <p className={styles.note}>{game.hostNote}</p>}
                </div>
              </article>
            ))}
          </div>
        </div>
      </main>

      <Footer />
    </>
  );
}
