'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Navbar from '../../components/Navbar';
import Footer from '../../components/Footer';
import LoginPortal from '../../components/LoginPortal';
import { useAuth } from '../../context/AuthContext';
import { ArrowRight } from 'lucide-react';
import { GAMES } from '../../lib/clubGames';
import styles from './games.module.css';

// The games run as their own web app and are open to everyone: /api/games
// hands every visitor play links with a signed, expiring pass. Hosting a
// game is done only from the admin portal (/admin → Games), not from here.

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

/** Capture the flag art: a Red and a Blue flag either side of the line, a carrier crossing over. */
const FLAG_PINS = [
  { left: '30%', top: '30%', team: 'red' },
  { left: '70%', top: '70%', team: 'blue' }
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
            <span className="eyebrow">Club games · free to play</span>
            <h1 className={`page-title ${styles.headTitle}`}>Tag, zombies and capture the flag</h1>
            <p className="page-sub">
              After the run the whole park becomes the game board. Everyone plays on their own phone, live on a map: the club opens a room, you
              join with the code, and the winners get the bragging rights. Built by The Chase Club and played at our runs.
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
                    ) : game.art === 'flag' ? (
                      <>
                        <span className={styles.flagLine} />
                        {FLAG_PINS.map((f) => (
                          <span key={f.team} className={`${styles.flagPin} ${styles[`flag_${f.team}`]}`} style={{ left: f.left, top: f.top }} />
                        ))}
                        <span className={styles.carrier} />
                      </>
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
                  <p className={styles.tagline}>{game.outcome}</p>
                  <p className={styles.desc}><b>{game.tagline}</b></p>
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
                    </div>
                  ) : (
                    <div className={styles.actions}>
                      <button type="button" className={`btn btn-accent ${styles.play}`} disabled>
                        <span>Free to play</span>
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
