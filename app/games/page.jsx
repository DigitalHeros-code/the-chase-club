'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Navbar from '../../components/Navbar';
import Footer from '../../components/Footer';
import LoginPortal from '../../components/LoginPortal';
import { useAuth } from '../../context/AuthContext';
import { MapPin, Radar, Timer, Users, ArrowRight, Shield, Biohazard, House, Package, Compass, KeyRound, Trophy } from 'lucide-react';
import styles from './games.module.css';

// The games run as their own web app and are open to everyone: /api/games
// hands every visitor play links with a signed, expiring pass. Only the
// club admin also gets each game's organizer (host) link.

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
      'The host hides checkpoints around the park. Follow the clues, press Hint to see every checkpoint for 5 seconds, and feel your phone buzz when you step inside one. Claim it, crack its question or code, and race the other hunters and teams for points.',
    facts: [
      { icon: Users, text: 'Solo or up to 8 teams' },
      { icon: Compass, text: 'Clues & limited hints' },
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
  const { token, loading } = useAuth();
  const [showLoginPortal, setShowLoginPortal] = useState(false);
  // Play links (with a signed pass) from the server. Open to everyone.
  const [links, setLinks] = useState(null);

  const loadLinks = useCallback(async () => {
    try {
      const headers = token ? { Authorization: `Bearer ${token}` } : {};
      const res = await fetch('/api/games', { headers, cache: 'no-store' });
      const data = await res.json();
      if (data.success) setLinks(data.links || null);
    } catch (err) {
      // keep the last known links
    }
  }, [token]);

  useEffect(() => {
    if (!loading) loadLinks();
  }, [loading, loadLinks]);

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
            <h1 className={`page-title ${styles.headTitle}`}>Club Games</h1>
            <p className="page-sub">
              Games built for the crew. Get outside, run and play. Open one on your phone and join with a room code.
            </p>
          </header>

          <div className={styles.strip} aria-hidden="true"><span /><span /><span /></div>

          <div className={styles.grid}>
            {GAMES.map((game) => (
              <article key={game.id} className={`${styles.card} ${styles[`tone_${game.id}`]} neu-card`}>
                <div className={`${styles.art} ${game.art !== 'radar' ? styles[game.art] || '' : ''}`} aria-hidden="true">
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

                  {links?.[game.id] ? (
                    <div className={styles.actions}>
                      <a href={links[game.id].playUrl} className={`btn btn-accent ${styles.play}`} target="_blank" rel="noopener noreferrer">
                        <span>Play now</span> <ArrowRight size={16} />
                      </a>
                      {links[game.id].hostUrl && (
                        <a href={links[game.id].hostUrl} className={`btn btn-secondary ${styles.host}`} target="_blank" rel="noopener noreferrer">
                          <Shield size={15} /> <span>Host</span>
                        </a>
                      )}
                    </div>
                  ) : (
                    <div className={styles.actions}>
                      <button type="button" className={`btn btn-accent ${styles.play}`} disabled>
                        <span>Loading…</span>
                      </button>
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
