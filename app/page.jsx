'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import Navbar, { INSTAGRAM_URL, WHATSAPP_URL } from '../components/Navbar';
import Footer from '../components/Footer';
import LoginPortal from '../components/LoginPortal';
import HeroVideo from '../components/HeroVideo';
import RunRow from '../components/RunRow';
import RunRegisterModal from '../components/RunRegisterModal';
import NextRunSpotlight from '../components/NextRunSpotlight';
import PastRunsStrip from '../components/PastRunsStrip';
import Gallery from '../components/Gallery';
import InstagramFeed from '../components/InstagramFeed';
import ProofStrip from '../components/ProofStrip';
import Testimonials from '../components/Testimonials';
import GroundRules from '../components/GroundRules';
import { useEvents } from '../context/EventContext';
import { useAuth } from '../context/AuthContext';
import { useSiteData } from '../context/SiteDataContext';
import { formatPrice, runWhen, isTreasureHunt } from '../lib/runs';
import { GAMES } from '../lib/clubGames';
import { buildFaq } from '../lib/faq';
import { CONNECT_ENABLED, DATING_ENABLED } from '../lib/connect';

const STEPS = [
  { title: 'Pick a run', body: 'Fill in a short form. No account or password needed.' },
  { title: 'Get approved', body: 'Club Admin checks every registration.' },
  { title: 'Show up', body: 'We email you the meet point, timings and map once you are approved.' }
];

// Photos from past runs (public/assets/crew/). A tile with no `src` shows
// a dawn gradient instead.
const CREW = [
  { caption: 'The treasure hunt crew', src: '/assets/crew/group.jpg', tone: 'a' },
  { caption: 'Checkpoints set in the hunt app', src: '/assets/crew/hunt-app.jpg', tone: 'b' },
  { caption: 'Briefing at the start line', src: '/assets/crew/hunt-briefing.jpg', tone: 'c' }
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

  // Sections fade up as they scroll into view. The class on <html> is only
  // added here, so without JavaScript everything simply shows.
  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') return undefined;
    const root = document.documentElement;
    root.classList.add('js-reveal');
    const io = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('in-view');
          io.unobserve(entry.target);
        }
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
    document.querySelectorAll('.tc-home .tc-section').forEach((el) => io.observe(el));
    return () => {
      io.disconnect();
      root.classList.remove('js-reveal');
    };
    // The run log section only mounts once runs have loaded; re-run so it
    // is observed too (sections already shown keep their in-view class).
  }, [hasPastRuns]);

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
  const nextSpots = nextRun && !nextRun.full && nextRun.spotsLeft > 0 ? `${nextRun.spotsLeft} spots left` : '';
  const nextOpen = nextRun && !nextRun.full && !nextRun.request && nextRun.locked;

  const scrollToRun = (id) => document.getElementById(id ? `run-${id}` : 'upcoming')?.scrollIntoView({ behavior: 'smooth', block: 'center' });

  // One primary call to action, repeated down the page: "Join the club ·
  // Free". For a guest it signs them up and, when a run is open, goes
  // straight on to that run's registration.
  const joinClub = () => {
    if (nextOpen) setPendingRunId(nextRun.id);
    setShowLoginPortal(true);
  };
  const joinButton = (
    <button type="button" className="btn btn-accent tc-hero-btn" onClick={joinClub}>
      Join the club · Free
    </button>
  );

  let heroCta;
  if (!user) {
    heroCta = joinButton;
  } else if (nextOpen) {
    heroCta = (
      <button type="button" className="btn btn-accent tc-hero-btn" onClick={() => handleRequest(nextRun.id)}>
        Join the next run · {nextPrice}
      </button>
    );
  } else if (nextRun) {
    heroCta = (
      <button type="button" className="btn btn-accent tc-hero-btn" onClick={() => scrollToRun(nextRun.id)}>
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
      <button type="button" className="btn btn-accent tc-hero-btn" onClick={() => handleRequest(nextRun.id)}>
        Grab your spot · {nextPrice}
      </button>
    );
  } else if (!user) {
    spotAction = joinButton;
  }

  const huntEntry = site.huntEntry || (nextHunt ? formatPrice(nextHunt) : '');
  const runsHeld = proof?.runsHeld || pastRuns.length;

  return (
    <>
      {showLoginPortal && (
        <LoginPortal onComplete={handleLoginComplete} onCancel={() => { setPendingRunId(null); setShowLoginPortal(false); }} />
      )}

      {registerRun && (
        <RunRegisterModal
          run={registerRun}
          onClose={() => setRegisterRunId(null)}
          onSignIn={() => { setPendingRunId(registerRun.id); setRegisterRunId(null); setShowLoginPortal(true); }}
        />
      )}

      <Navbar onOpenLogin={() => setShowLoginPortal(true)} />

      {isAdmin && (
        <div className="container tc-admin-line">
          <span>Signed in as Club Admin · edits sync live</span>
          <span className="tc-admin-links">
            <Link href="/admin" className="tc-link">Admin panel</Link>
            <button type="button" className="tc-link tc-link-muted" onClick={logout}>Sign out</button>
          </span>
        </div>
      )}

      <main className="tc-home">
        {/* ============ HERO ============ */}
        <section className="tc-hero">
          <HeroVideo />
          <div className="container tc-hero-inner">
            <span className="tc-label">Sunday mornings · {site.area || 'Delhi parks'}</span>
            <h1 className="tc-hero-title">
              Your Sunday crew<br /><em>in Delhi.</em>
            </h1>
            <p className="tc-hero-sub">
              Walk, jog or run 3 to 6 km, then GPS chase games, a treasure hunt and coffee together. Come solo, leave with friends.
            </p>
            <div className="tc-hero-actions">
              {heroCta}
              {nextRun && (
                <p className="tc-next">
                  Next: {nextWhen.date} · {nextWhen.time} · {nextRun.venue || nextRun.area || nextRun.title} · {nextPrice}
                  {nextSpots && <><br />{nextSpots}</>}
                </p>
              )}
              <p className="tc-signoff">We chase pace, not perfection.</p>
            </div>
          </div>
        </section>

        {/* ============ PROOF ============ */}
        {proof && (
          <section className="tc-section tc-section-tight" id="numbers">
            <div className="container">
              <ProofStrip proof={proof} />
            </div>
          </section>
        )}

        {/* ============ UPCOMING ============ */}
        <section className="tc-section" id="upcoming">
          <div className="container">
            <span className="tc-label">Next run</span>
            <h2 className="tc-title">{nextRun ? <>{nextWhen.date}, <em>in full</em></> : 'Next run: announced here first'}</h2>

            {nextRun && <NextRunSpotlight run={nextRun} action={spotAction} />}

            {upcomingRuns.length === 0 ? (
              <div className="tc-empty">
                <p>The next run is announced here first.</p>
                <a href={INSTAGRAM_URL} target="_blank" rel="noopener noreferrer" className="tc-link">Follow on Instagram</a>
              </div>
            ) : (
              <ul className="tc-rows">
                {upcomingRuns.map((evt) => (
                  <RunRow key={evt.id} evt={evt} onRequest={isAdmin ? undefined : handleRequest} />
                ))}
              </ul>
            )}

            <Link href="/events" className="tc-link tc-more">Posters and full run details</Link>
          </div>
        </section>

        {/* ============ GALLERY ============ */}
        <section className="tc-section" id="gallery">
          <div className="container">
            <span className="tc-label">Gallery · real runs</span>
            <h2 className="tc-title">{runsHeld > 1 ? <>{runsHeld} runs. <em>One crew.</em></> : <>Mornings with <em>the crew</em></>}</h2>
            <Gallery />
            <div className="tc-crew">
              {CREW.map(({ caption, src, tone }) => (
                <figure key={caption} className={`tc-crew-item tone-${tone}`}>
                  {src && <img src={src} alt={caption} loading="lazy" decoding="async" />}
                  <figcaption>{caption}</figcaption>
                </figure>
              ))}
            </div>
          </div>
        </section>

        {/* ============ MEMBER QUOTES ============ */}
        {site.testimonials?.length > 0 && (
          <section className="tc-section" id="members">
            <div className="container">
              <span className="tc-label">In their words</span>
              <h2 className="tc-title">Why they <em>keep coming back</em></h2>
              <Testimonials items={site.testimonials} />
            </div>
          </section>
        )}

        {/* ============ PREVIOUS RUNS ============ */}
        {hasPastRuns && (
          <section className="tc-section" id="previous">
            <div className="container">
              <span className="tc-label">Run log</span>
              <h2 className="tc-title">Where we've <em>been</em></h2>
              <p className="tc-body">
                {pastRuns.length} run{pastRuns.length === 1 ? '' : 's'} and counting
                {proof?.places?.length ? `, at ${proof.places.join(', ')}` : ''}. Here's what the crew got up to.
              </p>
            </div>
            <PastRunsStrip runs={pastRuns} headcounts={proof?.headcounts} />
            <div className="container">
              <Link href="/events?view=past" className="tc-link tc-more">Full run log</Link>
            </div>
          </section>
        )}

        {/* ============ TREASURE HUNT ============ */}
        <section className="tc-section">
          <div className="container tc-hunt">
            <div className="tc-hunt-text">
              <span className="tc-label">Treasure hunt{huntEntry ? ` · entry ${huntEntry}` : ''}</span>
              <h2 className="tc-title">
                {site.huntPrize
                  ? <>Win {site.huntPrize} solving clues <em>across the park</em></>
                  : <>Solve clues across the park. <em>Win the cash.</em></>}
              </h2>
              <p className="tc-body">
                Your team gets a clue at the start line. Run to each checkpoint, crack it on your phone, and be first to the finish to take the cash prize.
              </p>
              {nextHunt && !isAdmin ? (
                <button type="button" className="tc-link" onClick={() => (nextHunt.locked && !nextHunt.request && !nextHunt.full ? handleRequest(nextHunt.id) : scrollToRun(nextHunt.id))}>
                  See the next hunt
                </button>
              ) : (
                <a href={WHATSAPP_URL} target="_blank" rel="noopener noreferrer" className="tc-link">Hear about the next hunt on WhatsApp</a>
              )}
            </div>
            <svg className="tc-route" viewBox="0 0 320 110" fill="none" aria-hidden="true">
              <path d="M8 92 C 40 60, 70 52, 110 62 S 170 78, 196 60 S 250 14, 280 30 S 300 60, 306 76" stroke="var(--gold)" strokeWidth="1" strokeDasharray="3 5" strokeLinecap="round" />
              <circle cx="8" cy="92" r="3.5" fill="var(--ivory)" />
              <path d="M298 68 L 314 84 M 314 68 L 298 84" stroke="var(--gold)" strokeWidth="1.5" strokeLinecap="round" />
            </svg>
          </div>
        </section>

        {/* ============ CLUB GAMES ============ */}
        <section className="tc-section" id="games">
          <div className="container">
            <span className="tc-label">Club games · only here</span>
            <h2 className="tc-title">Tag, zombies and <em>capture the flag</em></h2>
            <p className="tc-body tc-games-intro">
              Not another cool-down. After the run the whole park becomes the game board: everyone plays on their phone, live on a map, and the winners get the bragging rights. Built by the club, played at our runs.
            </p>
            <ul className="tc-games">
              {GAMES.map((game) => {
                const link = gameLinks?.[game.id];
                return (
                  <li key={game.id} className="tc-game">
                    <span className="tc-label">{game.tag}</span>
                    <h3 className="tc-game-title">{game.title}</h3>
                    <p className="tc-game-tagline">{game.outcome}</p>
                    <p className="tc-game-desc"><b>{game.tagline}</b></p>
                    <p className="tc-game-desc">{game.description}</p>
                    <ul className="tc-game-facts">
                      {game.facts.map(({ text }) => <li key={text}>{text}</li>)}
                    </ul>
                    <div className="tc-game-actions">
                      {link ? (
                        <a href={link.playUrl} className="tc-link" target="_blank" rel="noopener noreferrer">Play now</a>
                      ) : (
                        <Link href="/games" className="tc-link">How to play</Link>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
            <Link href="/games" className="tc-link tc-more">All game details</Link>
          </div>
        </section>

        {/* ============ GROUND RULES ============ */}
        <section className="tc-section" id="rules">
          <div className="container">
            <GroundRules site={site} />
          </div>
        </section>

        {/* ============ CHASE CLUB CONNECT ============ */}
        {CONNECT_ENABLED && (
        <section className="tc-section" id="connect">
          <div className="container">
            <span className="tc-label">Chase Club Connect · optional</span>
            <h2 className="tc-title">Run partners and friends <em>first</em></h2>
            <p className="tc-body">
              Want a regular running buddy? See who else is on Connect and say hello, or post a small open plan for a run, walk or coffee.
              Everyone is 18+ and selfie-verified, and first meets are in public.
              {DATING_ENABLED && ' Dating is a separate track: only people who pick it when they register for a run are matched, with up to three verified runners from that run.'}
            </p>
            <Link href="/connect" className="tc-link">See who&apos;s on Connect</Link>
          </div>
        </section>
        )}

        {/* ============ INSTAGRAM ============ */}
        <section className="tc-section" id="instagram">
          <div className="container">
            <span className="tc-label">On Instagram</span>
            <h2 className="tc-title">See who turns up <em>on a Sunday</em></h2>
            <p className="tc-body">Reels and photos from our runs, posted by the club on Instagram.</p>
          </div>
          <InstagramFeed />
          <div className="container">
            <a href={INSTAGRAM_URL} target="_blank" rel="noopener noreferrer" className="tc-link tc-more">Follow @thechaseeclub</a>
          </div>
        </section>

        {/* ============ HOW IT WORKS ============ */}
        <section className="tc-section">
          <div className="container">
            <span className="tc-label">How it works</span>
            <ol className="tc-steps">
              {STEPS.map(({ title, body }, i) => (
                <li key={title}>
                  <span className="tc-step-num">{String(i + 1).padStart(2, '0')}</span>
                  <h3>{title}</h3>
                  <p>{body}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* ============ QUESTIONS ============ */}
        <section className="tc-section">
          <div className="container">
            <span className="tc-label">Before your first run</span>
            <h2 className="tc-title">What people <em>ask us</em></h2>
            <dl className="tc-faq">
              {questions.map(({ q, a }) => (
                <div key={q}>
                  <dt>{q}</dt>
                  <dd>{a}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>

        {/* ============ FOUNDER ============ */}
        {site.founderStory && (
          <section className="tc-section" id="story">
            <div className="container">
              <span className="tc-label">Why we started</span>
              <h2 className="tc-title">In {site.founderName}&apos;s <em>words</em></h2>
              <div className="tc-story">
                {site.founderStory.split(/\n+/).map((para) => <p key={para}>{para}</p>)}
              </div>
            </div>
          </section>
        )}

        {/* ============ CLOSING CTA ============ */}
        {!isAdmin && (
          <section className="tc-section tc-closing">
            <div className="container">
              <h2 className="tc-title">See you <em>on Sunday?</em></h2>
              <p className="tc-body">{nextRun ? `Next run: ${nextWhen.date}, ${nextWhen.time}. ` : ''}Joining is free and takes a minute.</p>
              <div className="tc-hero-actions">
                {user ? heroCta : joinButton}
                <p className="tc-signoff">We chase pace, not perfection.</p>
              </div>
            </div>
          </section>
        )}
      </main>

      <Footer />
    </>
  );
}
