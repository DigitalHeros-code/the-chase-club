'use client';

import React, { useState, useEffect } from 'react';
import Navbar from '../../components/Navbar';
import Footer from '../../components/Footer';
import LoginPortal from '../../components/LoginPortal';
import RunCard from '../../components/RunCard';
import RunRegisterModal from '../../components/RunRegisterModal';
import { useEvents } from '../../context/EventContext';
import { useAuth } from '../../context/AuthContext';
import { Search, Calendar, X } from 'lucide-react';

function matches(evt, q) {
  if (!q) return true;
  return [evt.title, evt.location, evt.venue, evt.distance, evt.category, evt.description]
    .some((v) => v?.toLowerCase().includes(q));
}

export default function DiscoverEventsPage() {
  const { upcomingRuns, pastRuns, stats } = useEvents();
  const { user, loading: authLoading } = useAuth();
  const [searchQuery, setSearchQuery] = useState('');
  const [view, setView] = useState('upcoming');
  const [showLoginPortal, setShowLoginPortal] = useState(false);
  // A guest who taps Register signs in first; the registration form then
  // opens by itself so they don't have to find the run and tap again.
  const [pendingRunId, setPendingRunId] = useState(null);
  // The run whose registration form is open.
  const [registerRunId, setRegisterRunId] = useState(null);
  const registerRun = registerRunId ? upcomingRuns.find((e) => e.id === registerRunId) : null;

  // /events?register=<runId> is the link Club Admin shares for one run.
  const [linkedRunId, setLinkedRunId] = useState(null);

  // /events?view=past deep-links straight to the run log.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('view') === 'past') setView('past');
    const reg = params.get('register');
    if (reg) setLinkedRunId(reg);
  }, []);

  // Guests are sent to sign in / sign up first (free, no approval); a
  // signed-in runner's registration goes straight to Club Admin.
  const handleRequest = async (runId) => {
    if (!user) {
      setPendingRunId(runId);
      setShowLoginPortal(true);
      return { success: false };
    }
    setRegisterRunId(runId);
    return { success: true };
  };

  // Once sign-in state and the run list are known, jump to the linked run
  // and open its registration (guests sign in first, then it opens).
  useEffect(() => {
    if (!linkedRunId || authLoading) return;
    const run = upcomingRuns.find((e) => e.id === linkedRunId);
    if (!run) return;
    setLinkedRunId(null);
    requestAnimationFrame(() => document.getElementById(`run-${run.id}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
    if (run.request === 'pending' || run.request === 'approved' || run.full || user?.role === 'admin') return;
    handleRequest(run.id);
  }, [linkedRunId, authLoading, upcomingRuns, user]);

  useEffect(() => {
    if (user && pendingRunId && !showLoginPortal) {
      setPendingRunId(null);
      if (user.role !== 'admin') setRegisterRunId(pendingRunId);
    }
  }, [user, pendingRunId, showLoginPortal]);

  const q = searchQuery.toLowerCase().trim();
  const upcoming = upcomingRuns.filter((e) => matches(e, q));
  const past = pastRuns.filter((e) => matches(e, q));

  const tabs = [
    { key: 'upcoming', label: `Upcoming · ${upcomingRuns.length}` },
    { key: 'past', label: `Run Log · ${pastRuns.length}` }
  ];

  const emptyState = (title, body) => (
    <div className="empty-card neu-card">
      <div className="badge-ink"><Calendar size={22} /></div>
      <h3>{title}</h3>
      <p>{body}</p>
      {searchQuery && (
        <button type="button" onClick={() => setSearchQuery('')} className="btn btn-secondary btn-sm" style={{ marginTop: 18 }}>Clear Search</button>
      )}
    </div>
  );

  return (
    <>
      {showLoginPortal && (
        <LoginPortal onComplete={() => setShowLoginPortal(false)} onCancel={() => { setPendingRunId(null); setShowLoginPortal(false); }} />
      )}

      {registerRun && (
        <RunRegisterModal run={registerRun} onClose={() => setRegisterRunId(null)} />
      )}

      <Navbar onOpenLogin={() => setShowLoginPortal(true)} />

      <main>
        <div className="container">
          <header className="page-head">
            <span className="eyebrow">Run · Sweat · Connect · Belong</span>
            <h1 className="page-title">Club Runs</h1>
            <p className="page-sub">
              {stats.runsHosted > 0
                ? `${stats.runsHosted} run${stats.runsHosted === 1 ? '' : 's'} hosted so far. See what's next and register, or look back at every run.`
                : "See what's next on the calendar."}
            </p>
          </header>

          <div className="toolbar-sticky glass-panel">
            <div className="search-wrap">
              <Search size={18} />
              <input
                type="search"
                placeholder="Search venue, distance, format…"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="input-field"
                enterKeyHint="search"
                aria-label="Search runs"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="icon-btn"
                  aria-label="Clear search"
                  style={{ position: 'absolute', right: 7, top: '50%', transform: 'translateY(-50%)', width: 34, height: 34 }}
                >
                  <X size={15} />
                </button>
              )}
            </div>

            <div className="segmented" role="tablist">
              {tabs.map((t) => (
                <button
                  key={t.key}
                  type="button"
                  role="tab"
                  aria-selected={view === t.key}
                  onClick={() => setView(t.key)}
                  className={view === t.key ? 'active' : ''}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          <section style={{ paddingBottom: 20 }}>
            {view === 'past' ? (
              past.length === 0
                ? emptyState(searchQuery ? 'No Matching Runs' : 'No Runs Logged Yet', searchQuery ? `No past runs match "${searchQuery}".` : 'Runs appear here once they have happened.')
                : (
                  <div className="run-list">
                    {past.map((evt) => <RunCard key={evt.id} evt={evt} past />)}
                  </div>
                )
            ) : upcoming.length === 0 ? (
              emptyState(
                searchQuery ? 'No Matching Runs' : 'Next Run To Be Announced',
                searchQuery ? `No upcoming runs match "${searchQuery}".` : 'Follow @thechaseeclub on Instagram. New runs show up here as soon as they are announced.'
              )
            ) : (
              <div className="run-list">
                {upcoming.map((evt) => (
                  <RunCard key={evt.id} evt={evt} onRequest={handleRequest} signedIn={Boolean(user)} />
                ))}
              </div>
            )}
          </section>
        </div>
      </main>

      <Footer />

    </>
  );
}
