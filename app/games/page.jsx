'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Navbar from '../../components/Navbar';
import Footer from '../../components/Footer';
import LoginPortal from '../../components/LoginPortal';
import { useAuth } from '../../context/AuthContext';
import { GAMES } from '../../lib/clubGames';
import styles from './games.module.css';

// The games run as their own web app and are open to everyone: /api/games
// hands every visitor play links with a signed, expiring pass. Hosting a
// game is done only from the admin portal (/admin → Games), not from here.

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
            <h1 className="page-title">Park <em>games</em></h1>
            <p className="page-sub">Free. Tap a game to open it, then join with the code we share at the run.</p>
          </header>

          <ul className={styles.icons}>
            {GAMES.map(({ id, icon: Icon, title, tagline }) => {
              const link = links?.[id]?.playUrl;
              const inside = (
                <>
                  <span className={`${styles.icon} ${styles[id]}`} aria-hidden="true"><Icon strokeWidth={1.6} /></span>
                  <b className={styles.name}>{title}</b>
                  <span className={styles.line}>{tagline}</span>
                </>
              );
              return (
                <li key={id}>
                  {link
                    ? <a href={link} className={styles.game} target="_blank" rel="noopener noreferrer">{inside}</a>
                    : <button type="button" className={styles.game} onClick={loadLinks} aria-busy="true">{inside}</button>}
                </li>
              );
            })}
          </ul>

          <section className={styles.how}>
            <h2 className="tc-title">How to <em>play</em></h2>
            <div>
              {GAMES.map((game) => (
                <details key={game.id} className="tc-fold">
                  <summary>{game.title}</summary>
                  <ol>{game.how.map((step) => <li key={step}>{step}</li>)}</ol>
                  <ul className={styles.facts}>
                    {game.facts.map(({ icon: Icon, text }) => <li key={text}><Icon size={16} aria-hidden="true" /> {text}</li>)}
                  </ul>
                </details>
              ))}
            </div>
          </section>
        </div>
      </main>

      <Footer />
    </>
  );
}
