'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Navbar, { WHATSAPP_URL } from '../components/Navbar';
import LoginPortal from '../components/LoginPortal';
import RunRegisterModal from '../components/RunRegisterModal';
import { ChaseHome } from '../components/chase-home/ChaseHome';
import { useEvents } from '../context/EventContext';
import { useAuth } from '../context/AuthContext';
import { useSiteData } from '../context/SiteDataContext';
import { homeNextRun, homePastRuns, homeStats } from '../lib/homeRuns';

// The homepage. Its look and fixed wording live in components/chase-home;
// this file gives it the live runs, the club's numbers and the forms.
export default function HomePage() {
  const [showLoginPortal, setShowLoginPortal] = useState(false);
  // A run whose registration form opens by itself after signing in (from
  // "Join free", or "Sign in" on the form).
  const [pendingRunId, setPendingRunId] = useState(null);
  // The run whose registration form is open.
  const [registerRunId, setRegisterRunId] = useState(null);
  const { upcomingRuns, pastRuns } = useEvents();
  const { user, isAdmin } = useAuth();
  const { proof } = useSiteData();
  const router = useRouter();
  const registerRun = registerRunId ? upcomingRuns.find((e) => e.id === registerRunId) : null;

  useEffect(() => {
    if (user && pendingRunId && !showLoginPortal) {
      setPendingRunId(null);
      if (user.role !== 'admin') setRegisterRunId(pendingRunId);
    }
  }, [user, pendingRunId, showLoginPortal]);

  // The next run is the first upcoming run with a real date.
  const nextRun = upcomingRuns.find((e) => e.dateISO) || null;
  const nextOpen = nextRun && !nextRun.full && !nextRun.request && nextRun.locked;

  // For a guest, "Join free" opens the sign-up form and, when a run is open,
  // goes straight on to that run's registration. A signed-in member gets the
  // next useful step instead.
  let join;
  if (!user) {
    join = { label: 'Join free', onClick: () => { if (nextOpen) setPendingRunId(nextRun.id); setShowLoginPortal(true); } };
  } else if (isAdmin) {
    join = { label: 'Open Control', href: '/admin' };
  } else if (nextOpen) {
    join = { label: 'Join this run', onClick: () => setRegisterRunId(nextRun.id) };
  } else if (nextRun) {
    join = { label: 'See the run', href: '/events' };
  } else {
    join = { label: 'Get run updates', href: WHATSAPP_URL };
  }

  return (
    <>
      {showLoginPortal && (
        <LoginPortal
          start={showLoginPortal === 'login' ? 'login' : 'register'}
          onComplete={(who) => { setShowLoginPortal(false); if (who?.role === 'admin') router.push('/admin'); }}
          onCancel={() => { setPendingRunId(null); setShowLoginPortal(false); }}
        />
      )}

      {registerRun && (
        <RunRegisterModal
          run={registerRun}
          onClose={() => setRegisterRunId(null)}
          onSignIn={() => { setPendingRunId(registerRun.id); setRegisterRunId(null); setShowLoginPortal('login'); }}
        />
      )}

      <Navbar onOpenLogin={() => setShowLoginPortal(true)} />

      <ChaseHome
        nextRun={homeNextRun(nextRun)}
        pastRuns={homePastRuns(pastRuns, proof?.headcounts)}
        stats={homeStats(proof)}
        join={join}
      />
    </>
  );
}
