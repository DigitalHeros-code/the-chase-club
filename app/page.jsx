'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';
import LoginPortal from '../components/LoginPortal';
import HeroVideo from '../components/HeroVideo';
import RunCard from '../components/RunCard';
import RunRegisterModal from '../components/RunRegisterModal';
import { useEvents } from '../context/EventContext';
import { useAuth } from '../context/AuthContext';
import {
  ArrowRight, Calendar, Clock, Shield, LogOut, ChevronRight,
  Footprints, Trophy, Coffee, Lock, ShieldCheck
} from 'lucide-react';

function useRevealOnScroll() {
  useEffect(() => {
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('in-view');
            io.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.12 }
    );

    document.querySelectorAll('.reveal:not(.in-view)').forEach((el) => io.observe(el));

    // Content that renders later (e.g. the events grid once the async fetch
    // resolves) mounts after this effect runs — watch for it too, so it
    // never gets stuck invisible.
    const mo = new MutationObserver((mutations) => {
      mutations.forEach((mutation) => {
        mutation.addedNodes.forEach((node) => {
          if (node.nodeType !== 1) return;
          if (node.matches?.('.reveal:not(.in-view)')) io.observe(node);
          node.querySelectorAll?.('.reveal:not(.in-view)').forEach((el) => io.observe(el));
        });
      });
    });
    mo.observe(document.body, { childList: true, subtree: true });

    return () => {
      io.disconnect();
      mo.disconnect();
    };
  }, []);
}

const PILLARS = [
  { icon: Footprints, title: 'Run', body: '3 to 6 km community runs at Delhi venues, morning and evening, with a group warm-up and cool-down.' },
  { icon: Trophy, title: 'Play & Compete', body: 'After the run: games, the Zombie Run, ice baths for the brave, and sprint, squat and push-up challenges with cash prizes.' },
  { icon: Coffee, title: 'Connect', body: 'Morning raves, coffee at Cafe Coffee Day, and a WhatsApp group with the final updates for every run.' }
];

const STEPS = [
  { icon: ShieldCheck, title: 'Create your free account', body: 'Register with your name, Gmail and mobile number. Your account works straight away, with no approval needed.' },
  { icon: Clock, title: 'Register for a run', body: 'Check the poster and run details, then tap Register. No Google Forms: everything happens right here. Club Admin reviews each registration to keep sessions safe and community-first.' },
  { icon: Footprints, title: 'Get approved & show up', body: 'Once approved, the meet point and map link unlock for you.' }
];

const ZERO_TIME = { days: '00', hours: '00', mins: '00', secs: '00' };

export default function HomePage() {
  const [showLoginPortal, setShowLoginPortal] = useState(false);
  // A guest who taps Register signs in first; the registration form then
  // opens by itself so they don't have to tap again.
  const [pendingRunId, setPendingRunId] = useState(null);
  // The run whose registration form is open.
  const [registerRunId, setRegisterRunId] = useState(null);
  const { upcomingRuns, pastRuns, stats, effectiveNextRun: nextRun } = useEvents();
  const registerRun = registerRunId ? upcomingRuns.find((e) => e.id === registerRunId) : null;
  const { user, logout, isAdmin } = useAuth();
  const router = useRouter();

  useRevealOnScroll();

  const handleLoginComplete = (authenticatedUser) => {
    setShowLoginPortal(false);
    if (authenticatedUser?.role === 'admin') {
      router.push('/admin');
    }
  };

  const handleRequest = async (runId) => {
    if (!user) {
      setPendingRunId(runId);
      setShowLoginPortal(true);
      return { success: false };
    }
    setRegisterRunId(runId);
    return { success: true };
  };

  useEffect(() => {
    if (user && pendingRunId && !showLoginPortal) {
      setPendingRunId(null);
      if (user.role !== 'admin') setRegisterRunId(pendingRunId);
    }
  }, [user, pendingRunId, showLoginPortal]);

  // Real-time countdown — only counts down to a run date the admin has actually set.
  // No fabricated schedule: with nothing configured, every field stays at '00'.
  const [timeLeft, setTimeLeft] = useState(ZERO_TIME);

  useEffect(() => {
    if (!nextRun?.dateTimeISO) {
      setTimeLeft(ZERO_TIME);
      return;
    }

    const target = new Date(nextRun.dateTimeISO);

    const tick = () => {
      const diff = target.getTime() - Date.now();
      if (diff > 0) {
        const d = Math.floor(diff / (1000 * 60 * 60 * 24));
        const h = Math.floor((diff / (1000 * 60 * 60)) % 24);
        const m = Math.floor((diff / 1000 / 60) % 60);
        const s = Math.floor((diff / 1000) % 60);
        setTimeLeft({
          days: String(d).padStart(2, '0'),
          hours: String(h).padStart(2, '0'),
          mins: String(m).padStart(2, '0'),
          secs: String(s).padStart(2, '0')
        });
      } else {
        setTimeLeft(ZERO_TIME);
      }
    };

    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [nextRun?.dateTimeISO]);

  const hasNextRun = Boolean(nextRun?.dateTimeISO);
  const nextRunWhen = hasNextRun
    ? new Date(nextRun.dateTimeISO).toLocaleString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })
    : '';

  return (
    <>
      {showLoginPortal && (
        <LoginPortal onComplete={handleLoginComplete} onCancel={() => { setPendingRunId(null); setShowLoginPortal(false); }} />
      )}

      {registerRun && (
        <RunRegisterModal run={registerRun} onClose={() => setRegisterRunId(null)} />
      )}

      <Navbar onOpenLogin={() => setShowLoginPortal(true)} />

      {isAdmin && (
        <div className="admin-banner glass-panel">
          <div className="admin-banner-text">
            <Shield size={15} style={{ flexShrink: 0, color: 'var(--accent)' }} />
            <span>Admin · <strong>{user?.name || 'Club Admin'}</strong> · edits sync live</span>
          </div>
          <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexShrink: 0 }}>
            <Link href="/admin" className="btn btn-primary btn-sm" style={{ minHeight: 34 }}>Panel</Link>
            <button type="button" onClick={logout} className="icon-btn" style={{ width: 34, height: 34 }} aria-label="Sign out">
              <LogOut size={15} />
            </button>
          </div>
        </div>
      )}

      <main>
        {/* ============ HERO — immersive video stage ============ */}
        <section className="hero">
          <div className="hero-stage">
            <HeroVideo />
            <div className="hero-content">
              <div className="live-pill">
                <span className={`live-dot ${hasNextRun ? '' : 'idle'}`} />
                <span>
                  {hasNextRun
                    ? `NEXT RUN · ${nextRunWhen.toUpperCase()}`
                    : 'NEXT RUN · TO BE ANNOUNCED'}
                </span>
              </div>

              <h1 className="hero-title">
                A running club for people who <span className="dawn">show up at dawn.</span>
              </h1>

              <p className="hero-sub">
                Delhi&apos;s community running crew. A few kilometres together, then games, challenges and coffee with your new crew.
              </p>
            </div>
          </div>
        </section>

        {/* Floating dock — countdown, primary action and stats layered over the hero edge */}
        <div className="container">
          <div className="hero-dock glass-panel">
            <div>
              <div className="dock-head">
                <span className="dock-label">Next group run</span>
                <span className="dock-meta">{hasNextRun ? (nextRun.location || nextRunWhen) : 'To be announced'}</span>
              </div>
              <div className="countdown" role="timer" aria-label="Countdown to next run">
                {[['days', 'Days'], ['hours', 'Hrs'], ['mins', 'Min'], ['secs', 'Sec']].map(([k, lbl]) => (
                  <div className="flip" key={k}>
                    <div className="flip-card"><div className="flip-num">{timeLeft[k]}</div></div>
                    <div className="flip-lbl">{lbl}</div>
                  </div>
                ))}
              </div>
            </div>

            <div className="dock-ctas">
              {user ? (
                <a href="#events" className="btn btn-accent">
                  <span>Register For A Run</span>
                  <ArrowRight size={17} />
                </a>
              ) : (
                <button type="button" onClick={() => setShowLoginPortal(true)} className="btn btn-accent">
                  <span>Join Free</span>
                  <ArrowRight size={17} />
                </button>
              )}
              <a href="#purpose" className="btn btn-secondary">What We Do</a>
            </div>

            <div className="stat-grid">
              <div className="stat-tile"><div className="stat-num">{stats.runsHosted}</div><div className="stat-lbl">Runs hosted</div></div>
              <div className="stat-tile"><div className="stat-num">{stats.upcoming}</div><div className="stat-lbl">Upcoming</div></div>
            </div>
          </div>
        </div>

        {/* ============ PURPOSE / WHAT WE DO ============ */}
        <section className="section" id="purpose">
          <div className="container">
            <div className="section-head reveal">
              <div>
                <span className="eyebrow">Run · Sweat · Connect · Belong</span>
                <h2 className="section-title">We chase pace, not perfection.</h2>
                <p className="section-sub">
                  No experience needed, just energy. First-timers, regulars and gym people are all welcome. Walk, jog or run at your own pace.
                </p>
              </div>
            </div>

            <div className="rail reveal">
              {PILLARS.map(({ icon: Icon, title, body }) => (
                <div key={title} className="pillar neu-card">
                  <div className="badge-ink"><Icon size={22} /></div>
                  <h3>{title}</h3>
                  <p>{body}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ============ UPCOMING RUNS (members-only details) ============ */}
        <section className="section" id="events">
          <div className="container">
            <div className="section-head reveal">
              <div>
                <span className="eyebrow">Next on the calendar</span>
                <h2 className="section-title">Upcoming Runs</h2>
                <p className="section-sub">Posters and run details from Club Admin. Register right here, and the meet point unlocks once you are approved.</p>
              </div>
              {isAdmin && (
                <Link href="/admin" className="see-all">Manage <ChevronRight size={15} /></Link>
              )}
            </div>

            {upcomingRuns.length === 0 ? (
              <div className="empty-card neu-card reveal">
                <div className="badge-ink"><Calendar size={22} /></div>
                <h3>Next Run To Be Announced</h3>
                <p>
                  The next run shows up here as soon as it is announced. Follow{' '}
                  <a href="https://www.instagram.com/thechaseeclub/" target="_blank" rel="noopener noreferrer">@thechaseeclub</a> for updates.
                </p>
              </div>
            ) : (
              <div className="run-list reveal">
                {upcomingRuns.map((evt) => (
                  <RunCard key={evt.id} evt={evt} onRequest={handleRequest} signedIn={Boolean(user)} />
                ))}
              </div>
            )}
          </div>
        </section>

        {/* ============ RUN LOG — every run we've actually hosted ============ */}
        <section className="section" id="community">
          <div className="container">
            <div className="section-head reveal">
              <div>
                <span className="eyebrow">The run log</span>
                <h2 className="section-title">Runs We&apos;ve Hosted</h2>
                <p className="section-sub">
                  {pastRuns.length > 0
                    ? `${pastRuns.length} run${pastRuns.length === 1 ? '' : 's'} so far, newest first.`
                    : 'Our first runs will be listed here once they have happened.'}
                </p>
              </div>
              {pastRuns.length > 3 && (
                <Link href="/events?view=past" className="see-all">All <ChevronRight size={15} /></Link>
              )}
            </div>

            {pastRuns.length > 0 && (
              <div className="rail reveal">
                {pastRuns.slice(0, 3).map((evt) => (
                  <RunCard key={evt.id} evt={evt} past compact />
                ))}
              </div>
            )}
          </div>
        </section>

        {/* ============ HOW IT WORKS ============ */}
        <section className="section">
          <div className="container">
            <div className="section-head reveal">
              <div>
                <span className="eyebrow">Zero friction</span>
                <h2 className="section-title">How It Works</h2>
                <p className="section-sub">Three simple steps between you and your first club run.</p>
              </div>
            </div>

            <div className="steps reveal">
              {STEPS.map(({ title, body }, i) => (
                <div key={title} className="step">
                  <div className="step-num">{i + 1}</div>
                  <div className="step-body neu-card">
                    <h3>{title}</h3>
                    <p>{body}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      </main>

      <Footer />

    </>
  );
}
