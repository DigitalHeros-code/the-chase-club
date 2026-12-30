'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Navbar from '../../components/Navbar';
import Footer from '../../components/Footer';
import LoginPortal from '../../components/LoginPortal';
import PageTop from '../../components/PageTop';
import { GameMap } from '../../components/chase-home/GameMap';
import { games as HOME_GAMES } from '../../components/chase-home/content';
import home from '../../components/chase-home/ChaseHome.module.css';
import { useAuth } from '../../context/AuthContext';
import { GAMES } from '../../lib/clubGames';
import styles from './games.module.css';

// The games run as their own web app and are open to everyone: /api/games
// hands every visitor play links with a signed, expiring pass. Hosting a
// game is done only from the admin portal (/admin → Games), not from here.

const mapOf = (id) => (id === 'thechase' ? 'chase' : id);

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

      <main className="flush">
        <PageTop
          title="Club games"
          sub="Free. Tap a game to open it, then join with the code we share at the run."
          note="Tag, you’re it"
          photo="/assets/home/women-running.jpg"
          focus="50% 22%"
        />

        {/* The same game panels as the homepage. The whole panel opens the game. */}
        <div className={home.root}>
          <section className={home.games}>
            {GAMES.map(({ id, icon: Icon, title, tagline }) => {
              const link = links?.[id]?.playUrl;
              const key = mapOf(id);
              const facts = HOME_GAMES.find((g) => g.key === key)?.facts || [];
              return (
                <article key={id} className={`${home.game} ${styles.game}`} data-rise>
                  <GameMap game={key} />
                  <span className={styles.icon} aria-hidden="true"><Icon strokeWidth={1.5} /></span>
                  <h2 className={home.h2}>{title}</h2>
                  <p className={home.gameText}>{tagline}</p>
                  <dl className={home.facts}>
                    {facts.map(([label, value]) => <div key={label}><dt>{label}:</dt><dd>{value}</dd></div>)}
                  </dl>
                  {link
                    ? <a href={link} className={`${home.btn} ${styles.open}`} target="_blank" rel="noopener noreferrer" aria-label={`Open ${title}`}>Open game</a>
                    : <button type="button" className={`${home.btn} ${styles.open}`} onClick={loadLinks} aria-busy="true" aria-label={`Open ${title}`}>Open game</button>}
                </article>
              );
            })}
          </section>

          <section className={`${home.pad} ${home.know}`}>
            <h2 className={home.h1} data-rise>How to<br />play</h2>
            <div>
              {GAMES.map((game, i) => (
                <details key={game.id} open={i === 0}>
                  <summary>{game.title}</summary>
                  <ol className={home.rules}>{game.how.map((step) => <li key={step}>{step}</li>)}</ol>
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
