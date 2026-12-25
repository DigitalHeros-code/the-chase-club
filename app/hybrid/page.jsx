'use client';

import React, { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import Navbar from '../../components/Navbar';
import Footer from '../../components/Footer';
import LoginPortal from '../../components/LoginPortal';
import { useAuth } from '../../context/AuthContext';
import { Sheet, useConnectApi } from '../../components/connect/shared';
import { IronArt } from '../../components/hybrid/art';
import { exampleCalls } from '../../components/hybrid/examples';
import {
  IdCard, Slots, Safety, IdSheet, PostSheet, AskSheet, RequestsSheet, RoomSheet, ReportSheet, ConfirmSheet
} from '../../components/hybrid/sheets';
import { TYPES, RACES, daysUntil, niceDate, niceTime } from '../../lib/hybrid';
import styles from './hybrid.module.css';

const FILTERS = ['All', ...TYPES, 'Club sessions', 'Women only'];
const POLL_MS = 20000;
const EMPTY = { role: 'guest', board: [], mine: [], asked: [], myId: null, blocked: [], reports: [], suspended: false, suspendedIds: [] };

const TOASTS = {
  saveId: 'Your Chase ID is ready', deleteId: 'Your Chase ID is deleted', post: 'Posted. Requests will show under your call.',
  block: "Blocked. You will not see each other's calls.", report: 'Report sent to the club team'
};

/** Opens the view named in a link (/hybrid?view=id), also when already here. */
function ViewFromLink({ onView }) {
  const view = useSearchParams().get('view');
  useEffect(() => {
    if (!view) return;
    onView(view);
    window.history.replaceState(null, '', '/hybrid'); // so the same link works again
  }, [view, onView]);
  return null;
}

export default function HybridPage() {
  const { token, loading: authLoading } = useAuth();
  const api = useConnectApi();
  const [data, setData] = useState(null);
  const [loadError, setLoadError] = useState('');
  const [view, setView] = useState('board');
  const [filter, setFilter] = useState('All');
  const [sheet, setSheet] = useState(null); // { kind, arg }
  const [login, setLogin] = useState(false);
  const [toast, setToast] = useState('');
  // What the person was doing when they were asked to sign in or make an ID.
  const next = useRef(null);
  const signingIn = useRef(false); // signing in to carry on with `next`
  const newest = useRef(0);

  const load = useCallback(async () => {
    const n = ++newest.current;
    const res = await api('/api/hybrid');
    if (n !== newest.current) return; // a newer answer is on its way
    if (res.success) { setData(res); setLoadError(''); } else setLoadError(res.error);
  }, [api]);

  useEffect(() => {
    if (authLoading) return undefined;
    load();
    const t = setInterval(() => { if (!document.hidden) load(); }, POLL_MS);
    return () => clearInterval(t);
  }, [authLoading, load]);

  useEffect(() => {
    if (!toast) return undefined;
    const t = setTimeout(() => setToast(''), 3200);
    return () => clearTimeout(t);
  }, [toast]);

  const d = { ...EMPTY, ...data };
  const admin = d.role === 'admin';
  const open = (kind, arg) => setSheet({ kind, arg });
  const close = () => { setSheet(null); next.current = null; };

  // Sign in, then make a Chase ID, then carry on with what was tapped.
  const withId = (kind, arg) => {
    if (d.myId || admin) return open(kind, arg);
    if (d.suspended) return setToast('Your Chase ID is suspended.');
    next.current = { kind, arg };
    if (!token) {
      signingIn.current = true;
      return setLogin(true);
    }
    return makeId();
  };
  const makeId = () => {
    if (next.current?.kind === 'id') next.current = null;
    setSheet({ kind: 'id' });
  };
  const ask = (call) => {
    if (call.women && d.myId && d.myId.gender !== 'Woman') return setToast('This call is open to women only.');
    return withId('ask', call.id);
  };

  /** Runs one action. Returns the error text, or '' when it worked. */
  const act = async (body, message, closeAfter = false) => {
    newest.current += 1; // drop any older refresh still in flight
    const res = await api('/api/hybrid', { method: 'POST', body });
    newest.current += 1; // and any that started before this was saved
    if (!res.success) return res.error;
    setData(res);
    if (closeAfter) setSheet(null);
    if (message) setToast(message);
    return '';
  };
  /** The same for sheets with one form: closes the sheet when it worked. */
  const submit = async (body) => {
    const editing = body.action === 'saveId' && Boolean(d.myId);
    const official = body.action === 'ask' && findCall(body.id)?.official;
    const err = await act(body, editing ? 'Saved' : body.action === 'ask' ? (official ? 'Your place is booked' : 'Request sent') : TOASTS[body.action], true);
    if (err) return err;
    if (body.action === 'post') setView('mine');
    if (body.action === 'ask') setView('asked');
    if (body.action === 'saveId' && next.current) {
      const { kind, arg } = next.current;
      next.current = null;
      setSheet({ kind, arg });
    }
    return '';
  };
  /** For plain buttons on the page: any error goes to the toast. */
  const tap = async (body, message) => { const err = await act(body, message); if (err) setToast(err); };

  const findCall = (id) => [...d.mine, ...d.asked, ...d.board].find((c) => c.id === id);

  // Signed in halfway through something: once we know who it is, carry on.
  // Many people signing in already have a Chase ID.
  useEffect(() => {
    if (!signingIn.current || !token || !data || data.role === 'guest') return;
    signingIn.current = false;
    const want = next.current;
    if (!want) return;
    if (!data.myId && data.role === 'member' && !data.suspended) {
      makeId();
      return;
    }
    next.current = null;
    if (want.kind === 'post') withId('post');
    else if (want.kind === 'id') setView('id');
    else if (want.kind === 'ask' && data.myId) {
      const call = findCall(want.arg);
      if (call && !call.mine && !call.myReq) ask(call);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, token]);

  const pending = d.mine.reduce((n, c) => n + (c.reqs || []).filter((r) => r.st === 'pending').length, 0);
  const views = admin
    ? [['board', 'Board'], ['mine', 'Club sessions'], ['reports', `Reports (${d.reports.length})`]]
    : [['board', 'Board'], ['mine', `My calls${pending ? ` (${pending})` : ''}`], ['asked', 'My requests'], ['id', 'My ID'], ['safe', 'Safety']];
  const shown = views.some(([k]) => k === view) ? view : 'board';
  const races = RACES.filter((r) => daysUntil(r.date) > 0);

  const card = (c) => {
    const left = c.spots - c.filled;
    const waiting = (c.reqs || []).filter((r) => r.st === 'pending').length;
    return (
      <article key={c.id} className={`${styles.card} ${styles.stack} ${c.official ? styles.official : ''}`}>
        <div className={styles.row}>
          {c.example && <span className={`${styles.tag} ${styles.example}`}>Example</span>}
          <span className={styles.tag}>{c.official ? 'Chase Club session' : c.type}</span>
          <span className={styles.tag}>{c.fmt}</span>
          {c.women && <span className={styles.tag}>Women only</span>}
        </div>
        <h3>{c.title}</h3>
        <p>{niceDate(c.date)}{c.time ? `, ${niceTime(c.time)}` : ''}<br />{c.area} · {c.level}</p>
        {c.note && <p className={styles.muted}>{c.note}</p>}
        <Slots call={c} />
        <p className={styles.small}>
          {c.closed ? 'Closed to new requests' : left > 0 ? `${left} of ${c.spots} places open` : 'All places filled'}
          {c.example ? c.by && ` · Posted by ${c.by}` : !c.official && !c.mine && (c.host
            ? <> · <button type="button" className={styles.link} onClick={() => open('who', c.host)}>Posted by {c.host.name}</button></>
            : ' · Host visible to members')}
        </p>
        <div className={styles.row}>
          {c.example ? <button type="button" className="btn btn-accent btn-sm" onClick={() => withId('post')}>{admin ? 'Post a club session' : 'Post a call like this'}</button>
            : c.mine ? <button type="button" className="btn btn-accent btn-sm" onClick={() => open('requests', c.id)}>{c.official ? `See bookings (${c.filled})` : `Review requests (${waiting})`}</button>
            : admin ? <button type="button" className="btn btn-secondary btn-sm" onClick={() => open('takedown', c)}>Take down</button>
              : c.myReq?.st === 'in' ? <button type="button" className="btn btn-accent btn-sm" onClick={() => open('room', c.id)}>Open team room</button>
                : c.myReq?.st === 'pending' ? <><span>Request sent</span><button type="button" className={styles.link} onClick={() => tap({ action: 'withdraw', id: c.myReq.id }, 'Request withdrawn')}>Withdraw</button></>
                  : c.myReq ? <span className={styles.muted}>Not picked this time</span>
                    : left < 1 ? <span className={styles.muted}>Team is full</span>
                      : <button type="button" className="btn btn-accent btn-sm" onClick={() => ask(c)}>{c.official ? 'Book my place' : 'Request to join'}</button>}
        </div>
      </article>
    );
  };
  const cards = (list, empty) => (list.length ? <div className={styles.grid}>{list.map(card)}</div> : <p>{empty}</p>);
  const needId = <div><button type="button" className="btn btn-accent" onClick={() => withId('id')}>Create my Chase ID</button></div>;

  const body = () => {
    if (!data) return loadError ? <p role="alert">{loadError} <button type="button" className={styles.link} onClick={load}>Try again</button></p> : <p className={styles.muted}>Loading…</p>;
    switch (shown) {
      case 'mine':
        return cards(d.mine, admin ? 'No club sessions yet. Post the first one.' : 'You have no open calls. Post one and requests will land here.');
      case 'asked':
        return cards(d.asked, 'You have not requested to join anything yet.');
      case 'id':
        return (
          <div className={`${styles.stack} ${styles.narrow}`}>
            <h2>Your Chase ID</h2>
            {d.myId ? (
              <>
                <IdCard person={d.myId} />
                <p className={styles.muted}>This card is what a host sees when you request to join. Your phone number and emergency contact are never on it.</p>
                <div className={styles.row}>
                  <button type="button" className="btn btn-secondary btn-sm" onClick={() => open('id')}>Edit my ID</button>
                  <button type="button" className={styles.link} onClick={() => open('deleteId')}>Delete my ID</button>
                </div>
              </>
            ) : (
              <><p>You need a Chase ID to post, request or see who is hosting.</p>{!d.suspended && needId}</>
            )}
          </div>
        );
      case 'safe':
        return (
          <div className={`${styles.stack} ${styles.narrow}`}>
            <h2>How we keep it safe</h2>
            <ol className={styles.rules}>
              <li>You need a Chase ID, a {d.phoneCheck ? 'verified phone' : 'phone number'} and to be 18 or older to post or request.</li>
              <li>Phone numbers, handles and links are blocked in posts and requests.</li>
              <li>The exact meeting point shows only to people the host accepts.</li>
              <li>Accepted people talk in the team room, not in private messages.</li>
              <li>Women can post women-only calls. Only IDs marked as woman can request.</li>
              <li>Anyone can report or block. The club reviews every report and can suspend an ID.</li>
              <li>Meet in a gym, a park at a busy hour or a Chase Club session the first time.</li>
            </ol>
            {d.blocked.length > 0 && <h2>People you blocked</h2>}
            {d.blocked.map((b) => (
              <div key={b.id} className={`${styles.row} ${styles.between}`}>
                <span>{b.name}</span>
                <button type="button" className={styles.link} onClick={() => tap({ action: 'unblock', id: b.id }, `${b.name} is unblocked`)}>Unblock</button>
              </div>
            ))}
          </div>
        );
      case 'reports':
        return (
          <>
            {!d.reports.length && <p>No open reports.</p>}
            <div className={styles.grid}>
              {d.reports.map((r) => (
                <div key={r.id} className={`${styles.card} ${styles.stack}`}>
                  <h3>{r.whoName} was reported</h3>
                  <p>{r.why}</p>
                  <p className={styles.muted}>By {r.byName}, {niceDate(r.at.slice(0, 10))}. {r.total > 1 ? `${r.total} reports about this member in all.` : ''}</p>
                  {r.who ? <IdCard person={r.who} /> : <p>They have deleted their Chase ID.</p>}
                  <div className={styles.row}>
                    {r.who && <button type="button" className="btn btn-accent btn-sm" onClick={() => open('suspend', r.who)}>Suspend ID</button>}
                    <button type="button" className="btn btn-secondary btn-sm" onClick={() => tap({ action: 'dismiss', id: r.id }, 'Report dismissed')}>Dismiss</button>
                  </div>
                </div>
              ))}
            </div>
            {d.suspendedIds.length > 0 && <h2>Suspended</h2>}
            {d.suspendedIds.map((u) => (
              <div key={u.id} className={`${styles.row} ${styles.between} ${styles.narrow}`}>
                <span>{u.name}, {u.no}, {u.phone}</span>
                <button type="button" className={styles.link} onClick={() => tap({ action: 'restore', id: u.id }, `${u.name} is back`)}>Restore</button>
              </div>
            ))}
          </>
        );
      default: {
        const examples = !d.board.length && !d.suspended;
        const list = (examples ? exampleCalls() : d.board).filter((c) =>
          filter === 'All' ? true : filter === 'Club sessions' ? c.official : filter === 'Women only' ? c.women : c.type === filter);
        return (
          <>
            <div className={styles.chips} role="group" aria-label="Filter">
              {FILTERS.map((f) => <button key={f} type="button" aria-pressed={f === filter} onClick={() => setFilter(f)}>{f}</button>)}
            </div>
            {examples && <p>No open calls yet. These examples show how it works, and they go away once the first real call is posted.</p>}
            {cards(list, 'Nothing open here yet. Post the first call.')}
          </>
        );
      }
    }
  };

  const renderSheet = () => {
    if (!sheet) return null;
    const { kind, arg } = sheet;
    const p = { act: submit, onClose: close };
    const call = ['ask', 'requests', 'room'].includes(kind) ? findCall(arg) : null;
    if (['ask', 'requests', 'room'].includes(kind) && !call) return null; // closed or taken down meanwhile
    switch (kind) {
      case 'id': return <IdSheet {...p} myId={d.myId} prefill={d.prefill} phoneCheck={d.phoneCheck} />;
      case 'post': return <PostSheet {...p} admin={admin} canWomenOnly={admin || d.myId?.gender === 'Woman'} />;
      case 'ask': return d.myId && <AskSheet {...p} call={call} myId={d.myId} />;
      case 'requests': return call.reqs && <RequestsSheet call={call} act={act} open={open} onClose={close} />;
      case 'room': return <RoomSheet call={call} act={act} open={open} onClose={close} />;
      case 'who': return (
        <Sheet title="Chase ID" onClose={close}>
          <IdCard person={arg}><Safety person={arg} open={open} /></IdCard>
          {admin && <button type="button" className="btn btn-secondary btn-block" style={{ marginTop: 14 }} onClick={() => open('suspend', arg)}>Suspend ID</button>}
        </Sheet>
      );
      case 'report': return <ReportSheet {...p} person={arg} />;
      case 'block': return <ConfirmSheet {...p} title={`Block ${arg.name}?`} text={`You will not see each other's calls, and you will leave any team the other one hosts.`} label="Block" body={{ action: 'block', id: arg.id }} />;
      case 'takedown': return <ConfirmSheet {...p} title="Take down this call?" text={`"${arg.title}" will disappear for everyone, team room included.`} label="Take down" body={{ action: 'takedown', id: arg.id }} />;
      case 'suspend': return <ConfirmSheet {...p} title={`Suspend ${arg.name}?`} text="Their calls are hidden and they leave every team. You can restore the ID later." label="Suspend ID" body={{ action: 'suspend', id: arg.id }} />;
      case 'deleteId': return <ConfirmSheet {...p} title="Delete your Chase ID?" text="This erases your card, your calls and your requests. It cannot be undone." label="Delete my ID" body={{ action: 'deleteId' }} />;
      default: return null;
    }
  };

  return (
    <>
      {login && (
        <LoginPortal
          onComplete={() => setLogin(false)}
          onCancel={() => { setLogin(false); next.current = null; signingIn.current = false; }}
        />
      )}
      <Suspense fallback={null}><ViewFromLink onView={setView} /></Suspense>
      <Navbar onOpenLogin={() => setLogin(true)} nameNote={d.myId?.no} />
      <main aria-busy={!data && !loadError}>
        <section className={styles.iron}>
          <div className="container">
            <h1>Hybrid</h1>
            <p>Find a partner for HYROX, Yoddha or your next hard session.</p>
            <div className={styles.row}>
              <button type="button" className="btn btn-accent" onClick={() => withId('post')}>{admin ? 'Post a club session' : 'Post a call'}</button>
              {data && !d.myId && !admin && !d.suspended && <button type="button" className="btn btn-secondary" onClick={() => withId('id')}>Create my Chase ID</button>}
            </div>
          </div>
          <IronArt className={styles.art} />
        </section>
        {races.length > 0 && (
          <section className={styles.race} aria-label="Next races">
            <div className={`container ${styles.raceIn}`}>
              {races.map((r) => <div key={r.name} suppressHydrationWarning><b>{daysUntil(r.date)} days</b>{r.name}, {r.label}</div>)}
            </div>
          </section>
        )}
        <section className={`container ${styles.board} ${styles.stack}`}>
          {d.suspended && <p className={styles.error} role="alert">Your Chase ID is suspended. Message the club on WhatsApp if you think this is a mistake.</p>}
          <div className={styles.chips} role="group" aria-label="View">
            {views.map(([k, label]) => <button key={k} type="button" aria-pressed={k === shown} onClick={() => setView(k)}>{label}</button>)}
          </div>
          {body()}
          <p className={`${styles.small} ${styles.muted}`}>HYROX dates are from hyrox.com and can change. Races are run by their own organisers.</p>
        </section>
      </main>
      {renderSheet()}
      <div className={styles.toast} role="status">{toast}</div>
      <Footer />
    </>
  );
}
