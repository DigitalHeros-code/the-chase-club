'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowDown, ArrowRight } from 'lucide-react';
import Navbar, { INSTAGRAM_URL, WHATSAPP_URL } from '../components/Navbar';
import Footer from '../components/Footer';
import LoginPortal from '../components/LoginPortal';
import RunRow from '../components/RunRow';
import RunRegisterModal from '../components/RunRegisterModal';
import NextRunSpotlight from '../components/NextRunSpotlight';
import PastRunsStrip from '../components/PastRunsStrip';
import Gallery from '../components/Gallery';
import InstagramFeed from '../components/InstagramFeed';
import ProofStrip, { proofItems } from '../components/ProofStrip';
import Testimonials from '../components/Testimonials';
import GroundRules from '../components/GroundRules';
import { useEvents } from '../context/EventContext';
import { useAuth } from '../context/AuthContext';
import { useSiteData } from '../context/SiteDataContext';
import { formatPrice, runWhen, isTreasureHunt } from '../lib/runs';
import { GAMES } from '../lib/clubGames';
import { buildFaq } from '../lib/faq';
import { CONNECT_ENABLED } from '../lib/connect';

const STEPS = [
  { title: 'Pick a run', body: 'Fill a short form.' },
  { title: 'Get approved', body: 'We check every sign-up.' },
  { title: 'Show up', body: 'We email you the meet point.' }
];

// Said once under the hero, in motion.
const BAND = ['Walk, jog or run', '3 to 6 km', 'Games in the park', 'Coffee after', 'Come alone, leave with friends'];

// Real club photos, one for each word of the headline.
const BANNER = [
  { name: 'run-together', small: 640, big: 1000, alt: 'Chase Club members laughing as they run through the park' },
  { name: 'help-up', small: 640, big: 1000, alt: 'A member pulling a friend up off the grass between games' },
  { name: 'huddle', small: 760, big: 1400, alt: 'Six members huddled around a phone, solving a clue together' }
];

const SUNDAY = [
  { title: 'Run', body: '3 to 6 km. Walk, jog or run.', src: '/assets/photo/park-run-800.webp' },
  { title: 'Play', body: 'Chase games and treasure hunts.', src: '/assets/photo/tug-800.webp' },
  { title: 'Coffee', body: 'Hang out. Done by about 10 AM.', src: '/assets/photo/cafe-800.webp' }
];

export default function HomePage() {
  const [showLoginPortal, setShowLoginPortal] = useState(false);
  // A run whose registration form opens by itself after signing in (from
  // "Join the club", or "Sign in" on the form).
  const [pendingRunId, setPendingRunId] = useState(null);
  // The run whose registration form is open.
  const [registerRunId, setRegisterRunId] = useState(null);
  const { upcomingRuns, pastRuns } = useEvents();
  const hasPastRuns = pastRuns.length > 0;
  const registerRun = registerRunId ? upcomingRuns.find((e) => e.id === registerRunId) : null;
  const { user, logout, isAdmin, token, loading: authLoading } = useAuth();
  const { proof, site } = useSiteData();
  const questions = buildFaq(proof, site);
  const router = useRouter();

  // Play links for the club games (signed, short-lived passes from the
  // server, open to everyone). Hosting is only offered in the admin portal.
  const [gameLinks, setGameLinks] = useState(null);
  const loadGameLinks = useCallback(async () => {
    try {
      const res = await fetch('/api/games', { headers: token ? { Authorization: `Bearer ${token}` } : {}, cache: 'no-store' });
      const data = await res.json();
      if (data.success) setGameLinks(data.links || null);
    } catch {
      // keep the last known links
    }
  }, [token]);
  useEffect(() => {
    if (!authLoading) loadGameLinks();
  }, [authLoading, loadGameLinks]);

  const handleLoginComplete = (authenticatedUser) => {
    setShowLoginPortal(false);
    if (authenticatedUser?.role === 'admin') router.push('/admin');
  };

  // Opens the registration form; no sign-in needed.
  const handleRequest = async (runId) => {
    setRegisterRunId(runId);
    return { success: true };
  };

  useEffect(() => {
    if (user && pendingRunId && !showLoginPortal) {
      setPendingRunId(null);
      if (user.role !== 'admin') setRegisterRunId(pendingRunId);
    }
  }, [user, pendingRunId, showLoginPortal]);

  // The next run is the first upcoming run with a real date. With nothing
  // scheduled, the next-run line under the button is hidden.
  const nextRun = upcomingRuns.find((e) => e.dateISO) || null;
  const nextHunt = upcomingRuns.find((e) => isTreasureHunt(e)) || null;
  const nextWhen = nextRun ? runWhen(nextRun) : null;
  const nextPrice = nextRun ? formatPrice(nextRun) || 'Free' : '';
  const nextOpen = nextRun && !nextRun.full && !nextRun.request && nextRun.locked;

  const scrollToRun = (id) => document.getElementById(id ? `run-${id}` : 'upcoming')?.scrollIntoView({ behavior: 'smooth', block: 'center' });

  // One primary call to action, repeated down the page: "Join free". For a guest it signs them up and, when a run is open, goes
  // straight on to that run's registration.
  const joinClub = () => {
    if (nextOpen) setPendingRunId(nextRun.id);
    setShowLoginPortal(true);
  };
  const joinButton = (
    <button type="button" className="btn btn-accent tc-hero-btn" data-magnetic onClick={joinClub}>
      Join free <ArrowRight size={18} className="go" aria-hidden="true" />
    </button>
  );

  let heroCta;
  if (!user) {
    heroCta = joinButton;
  } else if (nextOpen) {
    heroCta = (
      <button type="button" className="btn btn-accent tc-hero-btn" data-magnetic onClick={() => handleRequest(nextRun.id)}>
        Join the next run · {nextPrice}
      </button>
    );
  } else if (nextRun) {
    heroCta = (
      <button type="button" className="btn btn-accent tc-hero-btn" data-magnetic onClick={() => scrollToRun(nextRun.id)}>
        See the next run · {nextPrice}
      </button>
    );
  } else {
    heroCta = (
      <a href={WHATSAPP_URL} target="_blank" rel="noopener noreferrer" className="btn btn-accent tc-hero-btn">
        Get run updates
      </a>
    );
  }

  // The spotlight's button: register while the next run is open; the row
  // below it carries the pending / approved / run-pass states.
  let spotAction = null;
  if (isAdmin) {
    spotAction = <Link href="/admin" className="btn btn-accent tc-hero-btn">Manage in Control</Link>;
  } else if (nextOpen) {
    spotAction = (
      <button type="button" className="btn btn-accent tc-hero-btn" data-magnetic onClick={() => handleRequest(nextRun.id)}>
        Grab your spot · {nextPrice}
      </button>
    );
  } else if (!user) {
    spotAction = joinButton;
  }

  const huntEntry = site.huntEntry || (nextHunt ? formatPrice(nextHunt) : '');
  const runsHeld = proof?.runsHeld || pastRuns.length;
  // The heading already says how many runs; one number alone is left out.
  const numbers = proof ? { ...proof, runsHeld: 0 } : null;
  // The next run's own row appears under the big card only when it has
  // something the card does not say: pending, approved, run pass, full.
  const nextHasState = nextRun && (nextRun.request || nextRun.full || !nextRun.locked);
  const rows = upcomingRuns.filter((e) => e !== nextRun || nextHasState);
  const huntLine = [site.huntPrize && `Win ${site.huntPrize}`, huntEntry && `Entry ${huntEntry}`].filter(Boolean).join(' · ');

  return (
    <>
      {showLoginPortal && (
        <LoginPortal start={showLoginPortal === 'login' ? 'login' : 'register'} onComplete={handleLoginComplete} onCancel={() => { setPendingRunId(null); setShowLoginPortal(false); }} />
      )}

      {registerRun && (
        <RunRegisterModal
          run={registerRun}
          onClose={() => setRegisterRunId(null)}
          onSignIn={() => { setPendingRunId(registerRun.id); setRegisterRunId(null); setShowLoginPortal('login'); }}
        />
      )}

      <Navbar onOpenLogin={() => setShowLoginPortal(true)} />

      {isAdmin && (
        <div className="container tc-admin-line">
          <span>Signed in as Club Admin</span>
          <span className="tc-admin-links">
            <Link href="/admin" className="tc-link">Admin panel</Link>
            <button type="button" className="tc-link tc-link-muted" onClick={logout}>Sign out</button>
          </span>
        </div>
      )}

      <main className="tc-home">
        {/* ============ WHAT THIS IS ============ */}
        <section className="banner">
          <div className="container banner-top">
            <h1 className="banner-title">
              <span><i>Run.</i></span> <span><i>Play.</i></span> <span><em>Make friends.</em></span>
            </h1>
            <p className="banner-sub">Delhi&apos;s Sunday run club. 3 to 6 km at your pace, games in the park, then coffee.</p>
            <div className="banner-go">{heroCta}</div>
          </div>
          <div className="banner-photo">
            {BANNER.map(({ name, small, big, alt }) => <div key={name} className="zoom"><img src={`/assets/photo/${name}-${small}.webp`} srcSet={`/assets/photo/${name}-${small}.webp ${small}w, /assets/photo/${name}-${big}.webp ${big}w`} sizes={name === 'huddle' ? '(min-width: 900px) 44vw, 100vw' : '(min-width: 900px) 28vw, 50vw'} alt={alt} fetchpriority={name === 'huddle' ? 'high' : 'auto'} /></div>)}
            {nextRun && (
              <button type="button" className="banner-next" onClick={() => scrollToRun(nextRun.id)}>
                <small>Next run</small> <b>{nextWhen.date}, {nextWhen.time}</b> <ArrowDown size={18} aria-hidden="true" />
              </button>
            )}
          </div>
        </section>
        <div className="band">
          <p className="visually-hidden">{BAND.join('. ')}.</p>
          <div className="band-run" aria-hidden="true">
            {[0, 1, 2, 3].map((n) => <span key={n}>{BAND.map((t) => <React.Fragment key={t}>{t}<i /></React.Fragment>)}</span>)}
          </div>
        </div>

        {/* ============ NEXT RUN + HOW TO JOIN ============ */}
        <section className="tc-section" id="upcoming">
          <div className="container">
            <h2 className="tc-title" data-rise>Next <em>run</em></h2>

            {nextRun ? (
              <div id={nextHasState ? undefined : `run-${nextRun.id}`} className="tc-anchor">
                <NextRunSpotlight run={nextRun} action={spotAction} />
              </div>
            ) : (
              <div className="tc-empty">
                <p><b>Date coming soon.</b> We post it here and on Instagram first.</p>
                <div className="tc-empty-links">
                  <a href={INSTAGRAM_URL} target="_blank" rel="noopener noreferrer" className="btn btn-secondary">Instagram</a>
                  <a href={WHATSAPP_URL} target="_blank" rel="noopener noreferrer" className="btn btn-secondary">WhatsApp group</a>
                </div>
              </div>
            )}

            {rows.length > 0 && (
              <ul className="tc-rows">
                {rows.map((evt) => (
                  <RunRow key={evt.id} evt={evt} onRequest={isAdmin ? undefined : handleRequest} />
                ))}
              </ul>
            )}

            <h3 className="tc-sub">How to join</h3>
            <ol className="tc-steps">
              {STEPS.map(({ title, body }, i) => (
                <li key={title} data-rise style={{ '--wait': `${i * 80}ms` }}>
                  <span className="tc-step-num">{i + 1}</span>
                  <div><h4>{title}</h4><p>{body}</p></div>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* ============ YOUR SUNDAY ============ */}
        <section className="tc-section" id="sunday">
          <div className="container">
            <h2 className="tc-title" data-rise>Your <em>Sunday</em></h2>
            <ul className="tc-day">
              {SUNDAY.map(({ title, body, src }, i) => (
                <li key={title} data-rise style={{ '--wait': `${i * 90}ms` }}>
                  <span className="zoom"><img src={src} alt="" loading="lazy" decoding="async" /></span>
                  <div><h3>{title}</h3><p>{body}</p></div>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* ============ GAMES ============ */}
        <section className="tc-section" id="games">
          <div className="container">
            <h2 className="tc-title" data-rise>The <em>games</em></h2>
            <p className="tc-body">Played on your phone, on a live map of the park.</p>
            <ul className="tc-games">
              {GAMES.map((game) => {
                const link = gameLinks?.[game.id];
                return (
                  <li key={game.id} className="tc-game">
                    <h3 className="tc-game-title">{game.title}</h3>
                    <p className="tc-game-desc">{game.tagline}</p>
                    {game.id === 'hunt' && huntLine && <p className="tc-game-prize">{huntLine}</p>}
                    <div className="tc-game-actions">
                      {link
                        ? <a href={link.playUrl} className="tc-link" target="_blank" rel="noopener noreferrer" aria-label={`Play ${game.title}`}>Play</a>
                        : <Link href="/games" className="tc-link" aria-label={`How to play ${game.title}`}>How to play</Link>}
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
        </section>

        {/* ============ PHOTOS + NUMBERS ============ */}
        <section className="tc-section" id="gallery">
          <div className="container">
            <h2 className="tc-title" data-rise>{runsHeld > 1 ? <>{runsHeld} runs. <em>One crew.</em></> : <>The <em>crew</em></>}</h2>
            {proofItems(numbers).length > 1 && <div id="numbers"><ProofStrip proof={numbers} compact /></div>}
            <Gallery />
          </div>
        </section>

        {/* ============ MEMBER QUOTES ============ */}
        {site.testimonials?.length > 0 && (
          <section className="tc-section" id="members">
            <div className="container">
              <h2 className="tc-title" data-rise>What members <em>say</em></h2>
              <Testimonials items={site.testimonials} />
            </div>
          </section>
        )}

        {/* ============ PAST RUNS ============ */}
        {hasPastRuns && (
          <section className="tc-section" id="previous">
            <div className="container tc-head-row">
              <h2 className="tc-title" data-rise>Past <em>runs</em></h2>
              <Link href="/events?view=past" className="tc-link">See all {pastRuns.length}</Link>
            </div>
            <PastRunsStrip runs={pastRuns} headcounts={proof?.headcounts} />
          </section>
        )}

        {/* ============ THE OTHER TWO WORLDS ============ */}
        <section className="doors" id="connect" aria-label="Hybrid and Connect">
          <div className="door door-hybrid">
            <div className="door-pic"><img src="/assets/photo/sled-760.webp" srcSet="/assets/photo/sled-760.webp 760w, /assets/photo/sled-1300.webp 1300w" sizes="(min-width: 900px) 50vw, 100vw" alt="" loading="lazy" decoding="async" /></div>
            <div className="door-words"><h2>Hybrid</h2>
            <p>Find a partner for HYROX, Yoddha and Devils Circuit.</p>
            <Link href="/hybrid" className="btn">See races <ArrowRight size={18} className="go" aria-hidden="true" /></Link></div>
          </div>
          {CONNECT_ENABLED && (
            <div className="door door-connect">
              <div className="door-pic"><img src="/assets/photo/chat-760.webp" srcSet="/assets/photo/chat-760.webp 760w, /assets/photo/chat-1300.webp 1300w" sizes="(min-width: 900px) 55vw, 100vw" alt="" loading="lazy" decoding="async" /></div>
              <div className="door-words"><h2>Connect</h2>
              <p>Find a running buddy. Verified members, 18+.</p>
              <Link href="/connect" className="btn">Meet people <ArrowRight size={18} className="go" aria-hidden="true" /></Link></div>
            </div>
          )}
        </section>

        {/* ============ INSTAGRAM ============ */}
        <section className="tc-section" id="instagram">
          <div className="container tc-head-row">
            <h2 className="tc-title" data-rise>On <em>Instagram</em></h2>
            <a href={INSTAGRAM_URL} target="_blank" rel="noopener noreferrer" className="tc-link">Follow us</a>
          </div>
          <InstagramFeed />
        </section>

        {/* ============ QUESTIONS + RULES ============ */}
        <section className="tc-section" id="rules">
          <div className="container tc-know">
            <h2 className="tc-title" data-rise>Good to <em>know</em></h2>
            <div className="tc-folds">
              {questions.map(({ q, a }) => (
                <details key={q} className="tc-fold"><summary>{q}</summary><p>{a}</p></details>
              ))}
              <details className="tc-fold"><summary>What are the club rules?</summary><GroundRules site={site} heading={false} /></details>
            </div>
          </div>
        </section>

        {/* ============ FOUNDER ============ */}
        {site.founderStory && (
          <section className="tc-section" id="story">
            <div className="container">
              <h2 className="tc-title" data-rise>Why we <em>started</em></h2>
              <div className="tc-story">
                {site.founderStory.split(/\n+/).map((para) => <p key={para}>{para}</p>)}
                <p><b>{site.founderName}, founder</b></p>
              </div>
            </div>
          </section>
        )}

        {/* ============ CLOSING ============ */}
        {!isAdmin && (
          <section className="tc-closing-card">
            <img src="/assets/photo/crew-park-760.webp" srcSet="/assets/photo/crew-park-760.webp 760w, /assets/photo/crew-park-1500.webp 1500w" sizes="(min-width: 900px) 50vw, 100vw" alt="The Chase Club crew together in the park after a run" loading="lazy" decoding="async" />
            <div>
            <h2 className="tc-title" data-rise>See you <em>Sunday?</em></h2>
            {heroCta}
            </div>
          </section>
        )}
      </main>

      <Footer />
    </>
  );
}
