'use client';

import React, { useState, useEffect } from 'react';
import Navbar from '../../components/Navbar';
import Footer from '../../components/Footer';
import LoginPortal from '../../components/LoginPortal';
import RunCard from '../../components/RunCard';
import SideScroll from '../../components/SideScroll';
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
  const { upcomingRuns, pastRuns } = useEvents();
  const { user, loading: authLoading } = useAuth();
  const [searchQuery, setSearchQuery] = useState('');
  const [view, setView] = useState(upcomingRuns.length || !pastRuns.length ? 'upcoming' : 'past');
  const [showLoginPortal, setShowLoginPortal] = useState(false);
  // A member who picks "Sign in" on the registration form: the form opens
  // again by itself once they are in.
  const [pendingRunId, setPendingRunId] = useState(null);
  // The run whose registration form is open.
  const [registerRunId, setRegisterRunId] = useState(null);
  const registerRun = registerRunId ? upcomingRuns.find((e) => e.id === registerRunId) : null;

  // /events?register=<runId> is the link Club Admin shares for one run.
  const [linkedRunId, setLinkedRunId] = useState(null);

  // /events?view=past deep-links straight to the run log.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (['past', 'upcoming'].includes(params.get('view'))) setView(params.get('view'));
    if (params.get('q')) setSearchQuery(params.get('q'));
    const reg = params.get('register');
    if (reg) setLinkedRunId(reg);
  }, []);

  // Opens the registration form. No sign-in needed: guests give their email
  // in the form itself.
  const handleRequest = async (runId) => {
    setRegisterRunId(runId);
    return { success: true };
  };

  // Once sign-in state and the run list are known, jump to the linked run
  // and open its registration form.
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
    { key: 'past', label: `Past · ${pastRuns.length}` }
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
        <LoginPortal start={showLoginPortal === 'login' ? 'login' : 'register'} onComplete={() => setShowLoginPortal(false)} onCancel={() => { setPendingRunId(null); setShowLoginPortal(false); }} />
      )}

      {registerRun && (
        <RunRegisterModal
          run={registerRun}
          onClose={() => setRegisterRunId(null)}
          onSignIn={() => { setPendingRunId(registerRun.id); setRegisterRunId(null); setShowLoginPortal('login'); }}
        />
      )}

      <Navbar onOpenLogin={() => setShowLoginPortal(true)} />

      <main className="runs-page">
        <div className="container">
          <header className="page-head">
            <h1 className="page-title">Club runs</h1>
            <p className="page-sub">{view === 'past' ? (upcomingRuns.length ? 'Where we have been.' : 'Next date coming soon.') : 'Sundays across Delhi: parks, roads, malls and more. Pick one and register.'}</p>
          </header>

          <div className="toolbar-sticky glass-panel">
            <div className="search-wrap">
              <Search size={18} />
              <input
                type="search"
                placeholder="Search runs"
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
                ? emptyState(searchQuery ? 'No matching runs' : 'No past runs yet', searchQuery ? `No past runs match "${searchQuery}".` : 'Runs appear here once they have happened.')
                : (
                  <SideScroll key={q} label="Past runs" className="past-rail" pages>
                    {past.map((evt) => <RunCard key={evt.id} evt={evt} past />)}
                  </SideScroll>
                )
            ) : upcoming.length === 0 ? (
              emptyState(
                searchQuery ? 'No matching runs' : 'Date coming soon',
                searchQuery ? `No upcoming runs match "${searchQuery}".` : 'New runs show here and on Instagram first.'
              )
            ) : (
              <div className="run-list">
                {upcoming.map((evt) => (
                  <RunCard key={evt.id} evt={evt} onRequest={handleRequest} />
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
