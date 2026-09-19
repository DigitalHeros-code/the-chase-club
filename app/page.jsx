'use client';

import React, { useState, useEffect, useCallback, useRef } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';
import RegisterModal from '../components/RegisterModal';
import LoginPortal from '../components/LoginPortal';
import HeroVideo from '../components/HeroVideo';
import { useEvents } from '../context/EventContext';
import { useAuth } from '../context/AuthContext';
import {
  ArrowRight, Calendar, MapPin, Clock, Users, Shield, LogOut,
  Sunrise, Route, HeartHandshake, Lock, ShieldCheck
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

export default function HomePage() {
  const [showLoginPortal, setShowLoginPortal] = useState(false);
  const [registerModalOpen, setRegisterModalOpen] = useState(false);
  const [selectedEventName, setSelectedEventName] = useState('');
  const { events, nextRun } = useEvents();
  const { user, logout, isAdmin, isApproved, isPending, isDenied, refreshStatus } = useAuth();
  const router = useRouter();

  useRevealOnScroll();

  useEffect(() => {
    if (isPending) {
      refreshStatus();
      const interval = setInterval(refreshStatus, 15000);
      return () => clearInterval(interval);
    }
  }, [isPending, refreshStatus]);

  const handleLoginComplete = (authenticatedUser) => {
    setShowLoginPortal(false);
    if (authenticatedUser?.role === 'admin') {
      router.push('/admin');
    }
  };

  const handleOpenRegister = (eventTitle = '') => {
    if (!isApproved) {
      setShowLoginPortal(true);
      return;
    }
    setSelectedEventName(eventTitle);
    setRegisterModalOpen(true);
  };

  // Real-time countdown — only counts down to a run date the admin has actually set.
  // No fabricated schedule: with nothing configured, every field stays at '00'.
  const ZERO_TIME = { days: '00', hours: '00', mins: '00', secs: '00' };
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

  return (
    <>
      {showLoginPortal && (
        <LoginPortal onComplete={handleLoginComplete} onCancel={() => setShowLoginPortal(false)} />
      )}

      {isAdmin && (
        <div className="admin-sticky-bar">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <Shield size={16} />
            <span style={{ fontWeight: 600 }}>
              Logged in as <strong>{user?.name || 'Club Admin'}</strong> &bull; changes here sync live for all runners.
            </span>
          </div>
          <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
            <Link href="/admin" className="btn btn-secondary btn-sm" style={{ padding: '5px 14px', fontSize: '0.78rem', borderColor: 'rgba(255,255,255,0.4)', color: '#fff' }}>
              <Shield size={13} />
              <span>Open Admin Panel &rarr;</span>
            </Link>
            <button onClick={logout} className="logout-btn" title="Sign Out" style={{ color: '#fff' }}>
              <LogOut size={15} />
            </button>
          </div>
        </div>
      )}

      <Navbar onOpenRegister={() => handleOpenRegister()} onOpenLogin={() => setShowLoginPortal(true)} />

      <main>
        {/* ============ HERO — the purpose, first ============ */}
        <section className="hero-section">
          <div className="container hero-layout">
            <div>
              <div className="hero-pill">
                <span className="dot" />
                <span>
                  {nextRun?.dateTimeISO
                    ? `NEXT RUN • ${new Date(nextRun.dateTimeISO).toLocaleString('en-IN', { weekday: 'long', hour: 'numeric', minute: '2-digit' }).toUpperCase()}${nextRun.location ? ` • ${nextRun.location.toUpperCase()}` : ''}`
                    : 'NEXT RUN • TO BE ANNOUNCED'}
                </span>
              </div>

              <h1 className="hero-title">
                A running club<br />for people who<br />show up at dawn.
              </h1>

              <p className="hero-subtitle">
                The Chase Club is Delhi's community-driven running &amp; fitness crew.
                No fees, no egos — just honest paces, real training, and breakfast chai after.
              </p>

              <div className="countdown-box">
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.78rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em', color: 'var(--text-muted)' }}>
                  <span>Next Group Run</span>
                  <span>Live Countdown</span>
                </div>
                <div className="countdown-digits">
                  <div className="countdown-tile"><div className="countdown-num">{timeLeft.days}</div><div className="countdown-lbl">Days</div></div>
                  <div className="countdown-tile"><div className="countdown-num">{timeLeft.hours}</div><div className="countdown-lbl">Hours</div></div>
                  <div className="countdown-tile"><div className="countdown-num">{timeLeft.mins}</div><div className="countdown-lbl">Mins</div></div>
                  <div className="countdown-tile"><div className="countdown-num">{timeLeft.secs}</div><div className="countdown-lbl">Secs</div></div>
                </div>
              </div>

              <div className="hero-ctas">
                {isApproved ? (
                  <button onClick={() => handleOpenRegister()} className="btn btn-primary">
                    <span>Reserve Your Spot</span>
                    <ArrowRight size={16} />
                  </button>
                ) : user ? (
                  <a href="#events" className="btn btn-primary">
                    <span>{isPending ? 'Check Request Status' : 'View Access Status'}</span>
                    <ArrowRight size={16} />
                  </a>
                ) : (
                  <button onClick={() => setShowLoginPortal(true)} className="btn btn-primary">
                    <span>Sign In To Register</span>
                    <ArrowRight size={16} />
                  </button>
                )}
                <a href="#purpose" className="btn btn-secondary">
                  <span>What We Do</span>
                </a>
              </div>

              <div className="hero-stats-row">
                <div className="stat-item"><div className="num">240+</div><div className="lbl">Active Runners</div></div>
                <div className="stat-item"><div className="num">{events.length}</div><div className="lbl">Live Sessions</div></div>
                <div className="stat-item"><div className="num">100%</div><div className="lbl">Free Community</div></div>
              </div>
            </div>

            <HeroVideo />
          </div>
        </section>

        {/* ============ PURPOSE / WHAT WE DO ============ */}
        <section className="section-padding" id="purpose">
          <div className="container">
            <div className="section-head-flex reveal">
              <div>
                <span className="section-eyebrow">Why We Exist</span>
                <h2 className="section-title">We chase pace, not perfection.</h2>
                <p className="section-sub">
                  Founded by runners tired of expensive run clubs and gatekept pace groups.
                  The Chase Club exists so anyone in Delhi can find a pace partner, a safe route,
                  and a reason to get out of bed before sunrise.
                </p>
              </div>
            </div>

            <div className="purpose-grid">
              <div className="pillar-card reveal">
                <div className="pillar-icon"><Sunrise size={22} /></div>
                <h3>Dawn Community Runs</h3>
                <p>Weekly sunrise loops across Delhi with pacers for every level — from 4:45/km to run-walk intervals. Free, always.</p>
              </div>
              <div className="pillar-card reveal">
                <div className="pillar-icon"><Route size={22} /></div>
                <h3>Structured Training</h3>
                <p>Track intervals, VO2 max sessions, and race-specific blocks led by experienced pacers ahead of city marathons.</p>
              </div>
              <div className="pillar-card reveal">
                <div className="pillar-icon"><HeartHandshake size={22} /></div>
                <h3>Real Support, No Egos</h3>
                <p>Bag drops, hydration points, and someone who runs your exact pace. Then chai and breakfast to close the loop.</p>
              </div>
            </div>
          </div>
        </section>

        {/* ============ EVENTS (gated) ============ */}
        <section className="section-padding" style={{ background: 'var(--bg-surface)' }} id="events">
          <div className="container">
            <div className="section-head-flex reveal">
              <div>
                <span className="section-eyebrow">Paced Sessions &amp; Races</span>
                <h2 className="section-title">Upcoming &amp; Ongoing Runs</h2>
                <p className="section-sub">
                  Posted live by Club Admin. Sign in to see the full schedule and reserve your spot.
                </p>
              </div>
              {isAdmin && (
                <Link href="/admin" className="btn btn-primary">
                  <Shield size={15} /><span>Manage Events</span>
                </Link>
              )}
            </div>

            {events.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '40px 20px', background: 'var(--bg-card)', borderRadius: 'var(--radius-md)', border: '1px solid var(--border-subtle)' }}>
                <Calendar size={32} style={{ margin: '0 auto 12px' }} />
                <h3>No Events Currently Posted</h3>
                <p style={{ color: 'var(--text-muted)', maxWidth: 420, margin: '8px auto 0' }}>
                  Check back soon — Club Admin posts new sessions every week.
                </p>
              </div>
            ) : isApproved ? (
              <div className="events-cards-grid reveal">
                {events.map((evt) => (
                  <div key={evt.id} className="event-box">
                    <div>
                      <div className="event-top-meta">
                        <div className="event-date-pill">
                          <div className="day">{evt.dateDay || '21'}</div>
                          <div className="mon">{evt.dateMonth || 'SEP'}</div>
                        </div>
                        <span className="event-status-tag">{evt.category || 'Run'}</span>
                      </div>
                      <h3 style={{ fontSize: '1.2rem', marginBottom: 8 }}>{evt.title}</h3>
                      <p style={{ color: 'var(--text-muted)', fontSize: '0.92rem', marginBottom: 16 }}>{evt.description}</p>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: '0.85rem', color: 'var(--text-muted)', marginBottom: 20 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}><Clock size={14} />{evt.time}</div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}><MapPin size={14} />{evt.location}</div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}><Users size={14} />{evt.distance}</div>
                      </div>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderTop: '1px solid var(--border-subtle)', paddingTop: 14 }}>
                      <span style={{ fontSize: '0.8rem', color: 'var(--text-dim)', fontWeight: 600 }}>
                        {evt.status === 'ongoing' ? '● Ongoing Series' : '● Upcoming'}
                      </span>
                      <button onClick={() => handleOpenRegister(evt.title)} className="btn btn-primary btn-sm">RSVP &rarr;</button>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="theme-teaser reveal">
                <div className="theme-pill-grid">
                  {events.map((evt) => (
                    <span key={evt.id} className="theme-pill">
                      <Lock size={12} />
                      {evt.category || 'Club Session'}
                    </span>
                  ))}
                </div>
                <div className="gate-overlay-card static">
                  <div className="gate-lock-icon"><Lock size={22} /></div>
                  <h3>{isDenied ? 'Access Not Approved' : isPending ? 'Approval Pending' : 'Members-Only Schedule'}</h3>
                  <p>
                    {isDenied
                      ? 'Club Admin has not approved this account for run details. Reach out to the crew if you think this is a mistake.'
                      : isPending
                        ? 'Your access request is with Club Admin. Dates, meet points, and distances unlock the moment you are approved — this page updates automatically.'
                        : 'Session themes only — sign in to see dates, meet points, distances, and reserve your spot.'}
                  </p>
                  {!user && (
                    <div className="gate-overlay-actions">
                      <button onClick={() => setShowLoginPortal(true)} className="btn btn-primary">Sign In / Register</button>
                      <Link href="/events" className="btn btn-secondary">Learn More</Link>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </section>

        {/* ============ COMMUNITY GALLERY ============ */}
        <section className="section-padding" id="community">
          <div className="container">
            <div className="section-head-flex reveal">
              <div>
                <span className="section-eyebrow">Delhi Morning Culture</span>
                <h2 className="section-title">The Dawn Community</h2>
                <p className="section-sub">Running together at dawn, training on the track, and talking over chai in Lodhi Colony.</p>
              </div>
            </div>

            <div className="bento-layout reveal">
              <div className="bento-photo tall">
                <img src="/assets/chase_hero_run.jpg" alt="Lodhi Garden Loop" />
                <div className="bento-text">
                  <span style={{ fontSize: '0.72rem', fontWeight: 700, textTransform: 'uppercase', opacity: 0.85 }}>Sunday Long Run</span>
                  <h4 style={{ fontSize: '1.15rem', fontWeight: 700 }}>Lodhi Garden Sunrise Loop &bull; 80+ Runners</h4>
                </div>
              </div>
              <div className="bento-photo">
                <img src="/assets/track_speedwork.jpg" alt="Track Speedwork" />
                <div className="bento-text">
                  <span style={{ fontSize: '0.72rem', fontWeight: 700, textTransform: 'uppercase', opacity: 0.85 }}>Speedwork Tuesdays</span>
                  <h4 style={{ fontSize: '1.05rem', fontWeight: 700 }}>Yamuna Sports Track Repeats</h4>
                </div>
              </div>
              <div className="bento-photo">
                <img src="/assets/post_run_chai.jpg" alt="Post Run Chai Culture" />
                <div className="bento-text">
                  <span style={{ fontSize: '0.72rem', fontWeight: 700, textTransform: 'uppercase', opacity: 0.85 }}>Community Ritual</span>
                  <h4 style={{ fontSize: '1.05rem', fontWeight: 700 }}>Artisanal Chai &amp; Breakfast</h4>
                </div>
              </div>
              <div className="bento-photo" style={{ gridColumn: 'span 2' }}>
                <img src="/assets/runner_focus.jpg" alt="Runner Focus & Preparation" />
                <div className="bento-text">
                  <span style={{ fontSize: '0.72rem', fontWeight: 700, textTransform: 'uppercase', opacity: 0.85 }}>Pacing &amp; Discipline</span>
                  <h4 style={{ fontSize: '1.1rem', fontWeight: 700 }}>Marathon &amp; Half-Marathon Training Programs</h4>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ============ HOW IT WORKS ============ */}
        <section className="section-padding" style={{ background: 'var(--bg-surface)' }}>
          <div className="container">
            <div className="section-head-flex reveal">
              <div>
                <span className="section-eyebrow">Zero Friction</span>
                <h2 className="section-title">How It Works</h2>
                <p className="section-sub">Three simple steps between you and your first club run.</p>
              </div>
            </div>

            <div className="purpose-grid reveal">
              <div className="pillar-card">
                <div className="pillar-icon"><ShieldCheck size={20} /></div>
                <h3>1. Verify Your Number</h3>
                <p>Enter your name and mobile number — we send a one-time code, no password to remember.</p>
              </div>
              <div className="pillar-card">
                <div className="pillar-icon"><Clock size={20} /></div>
                <h3>2. Wait For Approval</h3>
                <p>Club Admin reviews new runner requests to keep sessions safe and community-first.</p>
              </div>
              <div className="pillar-card">
                <div className="pillar-icon"><Sunrise size={20} /></div>
                <h3>3. Show Up &amp; Run</h3>
                <p>Once approved, reserve a spot on any session and turn up at the meet gate at dawn.</p>
              </div>
            </div>
          </div>
        </section>
      </main>

      <Footer />

      <RegisterModal
        isOpen={registerModalOpen}
        onClose={() => setRegisterModalOpen(false)}
        preselectedEvent={selectedEventName}
      />
    </>
  );
}
