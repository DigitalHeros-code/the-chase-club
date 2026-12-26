'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Heart, Users, ShieldCheck, BadgeCheck, LogIn, Phone, Trash2 } from 'lucide-react';
import Navbar from '../../components/Navbar';
import Footer from '../../components/Footer';
import LoginPortal from '../../components/LoginPortal';
import GroundRules from '../../components/GroundRules';
import { useSiteData } from '../../context/SiteDataContext';
import { useAuth } from '../../context/AuthContext';
import { useConnectApi } from '../../components/connect/shared';
import ProfileTab from '../../components/connect/ProfileTab';
import PeopleTab from '../../components/connect/PeopleTab';
import RunsTab from '../../components/connect/RunsTab';
import PlansTab from '../../components/connect/PlansTab';
import { DATING_ENABLED } from '../../lib/connect';
import styles from './connect.module.css';

const TABS = [
  { id: 'people', label: 'People' },
  ...(DATING_ENABLED ? [{ id: 'runs', label: 'Matches' }] : []),
  { id: 'plans', label: 'Plans' },
  { id: 'profile', label: 'Profile' },
  { id: 'safety', label: 'Safety' }
];

// How it works, step by step, for someone deciding whether to sign up.
const HOW_IT_WORKS = [
  { title: 'Make a profile', body: 'First name, age, area, pace and a few photos. Your phone number and email are never shown.' },
  { title: 'Get verified', body: 'Take a live selfie on your phone. Club Admin checks it against your photos before you can see people or join a plan.' },
  { title: 'Say hello', body: 'See who else is on Connect and send a short note. If they accept, you can chat here. If not, nothing happens.' },
  { title: 'Make plans with people', body: 'Post a small open plan for a run, walk or coffee, or ask to join someone else’s. The host chooses who comes.' },
  ...(DATING_ENABLED ? [{ title: 'Dating is a separate track', body: 'When you register for a run, pick Just Run & Fun (no matching) or Run, Fun & Dating. Only dating-track runners get up to three suggestions from verified dating-track runners at the same run. Both say yes, you match. First meets are always in public.' }] : [])
];

const RULES = [
  'Everyone is 18+ and verified with a live selfie before they can see people or join plans.',
  'First meets happen in public: at a club run, or at a busy place you choose.',
  'The exact meet point of a plan is shown only to people the host accepts.',
  'You can chat only after the other person accepts. Phone numbers, emails and payment IDs are hidden in chat.',
  ...(DATING_ENABLED ? ['Match chats close 48 hours after the run.'] : []),
  'Never send money, share OTPs, or move to another app because someone pushes you to.',
  'Nobody is filtered or judged by religion, caste, community, income or looks. Plans that try to are removed.',
  'Block is instant and silent. Reports go to Club Admin, who can pause a profile.'
];

function SafetyTab({ profile, onDeleted }) {
  const api = useConnectApi();
  const { site } = useSiteData();
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const del = async () => {
    if (!confirm) return setConfirm(true);
    setBusy(true);
    const res = await api('/api/connect/profile', { method: 'DELETE' });
    setBusy(false);
    if (res.success) onDeleted();
    else setError(res.error);
  };
  return (
    <>
      <section className={styles.block}>
        <h3>Emergency</h3>
        <div className={styles.row}>
          <a href="tel:112" className={`btn ${styles.sos}`}><Phone size={16} /><span>Call 112</span></a>
          <a href="tel:1091" className="btn btn-secondary"><Phone size={16} /><span>Women helpline 1091</span></a>
        </div>
        <p className={styles.muted}>112 is India’s emergency number. 1091 is the Delhi Police women’s helpline.</p>
      </section>
      <section className={styles.block}>
        <h3>How Connect stays safe</h3>
        <ol className={styles.rules}>{RULES.map((r) => <li key={r}>{r}</li>)}</ol>
      </section>
      <section className={styles.block}>
        <h3>Club ground rules</h3>
        <GroundRules site={site} heading={false} />
      </section>
      <section className={styles.block}>
        <h3>Something wrong?</h3>
        <p className={styles.muted}>Every person card, plan and chat has a Report button. You can also message Club Admin on the club WhatsApp, or write to our <Link href="/terms#grievance" className="tc-link">Grievance Officer</Link>. If someone made you feel unsafe at a club run, tell a run lead straight away.</p>
        <p className={styles.muted}>Read the <Link href="/terms#connect" className="tc-link">Connect rules</Link> and our <Link href="/privacy" className="tc-link">Privacy Policy</Link>.</p>
        {profile?.blockedCount > 0 && <p className={styles.muted}>You have blocked {profile.blockedCount} {profile.blockedCount === 1 ? 'person' : 'people'}.</p>}
      </section>
      {profile && (
        <section className={styles.block}>
          <h3>Your data</h3>
          <p className={styles.muted}>Deleting removes your profile, photos, matches, chats and plans for good. Your club account and run registrations stay.</p>
          <button type="button" className={`btn btn-secondary ${confirm ? styles.danger : ''}`} onClick={del} disabled={busy}>
            <Trash2 size={15} /><span>{busy ? 'Deleting…' : confirm ? 'Tap again to delete everything' : 'Delete my Connect profile'}</span>
          </button>
          {error && <p className="ticket-error" role="alert">{error}</p>}
        </section>
      )}
    </>
  );
}

export default function ConnectPage() {
  const { user, token, loading, isAdmin } = useAuth();
  const { site } = useSiteData();
  const api = useConnectApi();
  const [showLogin, setShowLogin] = useState(false);
  const [profile, setProfile] = useState(undefined);
  const [tab, setTab] = useState('people');
  const [error, setError] = useState('');
  const [chase, setChase] = useState(null);

  const load = useCallback(async () => {
    const res = await api('/api/connect/profile');
    // An error must not look like "you have no profile yet".
    if (res.success) { setProfile(res.profile); setChase(res.chase || null); setError(''); if (!res.profile) setTab('profile'); }
    else { setProfile(undefined); setError(res.error); }
  }, [api]);

  useEffect(() => {
    if (!loading && user && !isAdmin) load();
  }, [loading, user, isAdmin, load]);

  useEffect(() => {
    const t = new URLSearchParams(window.location.search).get('tab');
    if (TABS.some((x) => x.id === t)) setTab(t);
  }, []);

  // One ID for Hybrid and Connect (chase is null when the old Hybrid is on).
  const needsId = Boolean(chase && !profile && !(chase.st === 'approved' && chase.on));
  const switchedOff = Boolean(profile?.off);
  const turnOn = async () => {
    const res = await fetch('/api/hybrid/id/connect', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }, body: JSON.stringify({ on: true }) }).then((r) => r.json()).catch(() => null);
    if (res?.ok) load();
    else setError(res?.error?.message || 'Something went wrong. Please try again.');
  };

  const verified = profile?.verification?.status === 'verified';
  const steps = [
    { done: Boolean(profile), label: 'Profile' },
    { done: (profile?.photos?.length || 0) >= 2, label: 'Photos' },
    { done: verified, label: 'Verified' }
  ];

  return (
    <>
      {showLogin && <LoginPortal onComplete={() => setShowLogin(false)} onCancel={() => setShowLogin(false)} />}
      <Navbar onOpenLogin={() => setShowLogin(true)} />
      <main>
        <div className="container">
          <header className="page-head">
            <span className="eyebrow">Chase Club Connect</span>
            <h1 className="page-title">Run. Meet. <em className={styles.em}>Make friends.</em></h1>
            <p className="page-sub">Find a running buddy and new friends at club runs and in small open plans. Verified members only, public first meets.</p>
          </header>

          {(loading || !user) && (
            <>
              <div className={styles.pillars}>
                <div><ShieldCheck size={20} /><b>Safety first</b><span>18+, selfie-verified by Club Admin, public first meets, share-trip and SOS, report and block everywhere.</span></div>
                <div><Users size={20} /><b>Run buddies &amp; open plans</b><span>Post a run, walk or coffee with 1–2 spots. People ask to join; you choose. The exact spot stays private.</span></div>
                {DATING_ENABLED
                  ? <div><Heart size={20} /><b>Dating, only if you opt in</b><span>A separate track you pick when you register for a run. If you don’t pick it, nobody is matched with you for a date.</span></div>
                  : <div><Heart size={20} /><b>See who’s here</b><span>Browse verified members, say hello, and chat once they accept.</span></div>}
              </div>

              <section className={styles.block}>
                <h3>How it works</h3>
                <ol className={styles.rules}>
                  {HOW_IT_WORKS.map(({ title, body }) => <li key={title}><b>{title}.</b> {body}</li>)}
                </ol>
              </section>
              <section className={styles.block}>
                <h3>How Connect stays safe</h3>
                <ol className={styles.rules}>{RULES.map((r) => <li key={r}>{r}</li>)}</ol>
              </section>
              <section className={styles.block}>
                <h3>Club ground rules</h3>
                <GroundRules site={site} heading={false} />
              </section>

            </>
          )}

          {loading ? null : !user ? (
            <>
              <button type="button" className="btn btn-accent" onClick={() => setShowLogin(true)}><LogIn size={16} /><span>Join the club · Free</span></button>
            </>
          ) : isAdmin ? (
            <div className={styles.notice}>You are signed in as Club Admin. Verifications and reports are in the <Link href="/admin#connect" className="tc-link">admin portal</Link>.</div>
          ) : profile === undefined ? (
            error
              ? <div className={styles.notice} role="alert">{error} <button type="button" className="tc-link" onClick={load}>Try again</button></div>
              : <p className={styles.muted}>Loading…</p>
          ) : needsId || switchedOff ? (
            <div className={styles.notice}>
              {switchedOff || chase.st === 'approved' ? (
                <>
                  <p>Connect is off for your Chase ID. {switchedOff ? 'Nobody can see your profile.' : 'Turn it on to use the same ID here.'}</p>
                  <button type="button" className="btn btn-accent" onClick={turnOn}>Turn on Connect</button>
                </>
              ) : (
                <>
                  <p>{chase.st === 'pending' ? 'The club is checking your Chase ID. You can use Connect as soon as it is approved.' : 'Connect and Hybrid use the same Chase ID: two photos and a live selfie, checked by the club.'}</p>
                  <Link href="/hybrid/id" className="btn btn-accent">{chase.st === 'pending' ? 'See my ID' : 'Make my Chase ID'}</Link>
                </>
              )}
              {error && <p role="alert">{error}</p>}
            </div>
          ) : (
            <>
              <ol className={styles.steps} aria-label="Getting started">
                {steps.map((s, i) => <li key={s.label} className={s.done ? styles.stepDone : ''}><span>{s.done ? <BadgeCheck size={14} /> : i + 1}</span>{s.label}</li>)}
              </ol>
              <nav className={styles.tabs} role="tablist" style={{ gridTemplateColumns: `repeat(${TABS.length}, 1fr)` }}>
                {TABS.map((t) => (
                  <button key={t.id} type="button" role="tab" aria-selected={tab === t.id} className={tab === t.id ? styles.tabOn : ''} onClick={() => setTab(t.id)} disabled={!profile && t.id !== 'profile' && t.id !== 'safety'}>
                    {t.label}
                  </button>
                ))}
              </nav>
              <div className={styles.panel}>
                {tab === 'profile' && <ProfileTab profile={profile} setProfile={setProfile} userName={chase?.name || user.name} chase={chase} />}
                {tab === 'people' && profile && <PeopleTab goTo={setTab} />}
                {tab === 'runs' && DATING_ENABLED && profile && <RunsTab verified={verified} goTo={setTab} />}
                {tab === 'plans' && profile && <PlansTab verified={verified} profile={profile} goTo={setTab} />}
                {tab === 'safety' && <SafetyTab profile={profile} onDeleted={() => { setProfile(null); setTab('profile'); }} />}
              </div>
            </>
          )}
        </div>
      </main>
      <Footer />
    </>
  );
}
