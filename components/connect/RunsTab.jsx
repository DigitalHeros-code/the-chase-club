'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Heart, X as XIcon, MessageCircle, Flag, Send, Clock, CalendarDays } from 'lucide-react';
import { useEvents } from '../../context/EventContext';
import { validateTrackAnswers } from '../../lib/connect';
import { useConnectApi, PersonCard, ReportSheet, TrackQuestions, Sheet, when } from './shared';
import styles from '../../app/connect/connect.module.css';

function ChatSheet({ match, onClose }) {
  const api = useConnectApi();
  const [data, setData] = useState(null);
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [report, setReport] = useState(false);
  const listRef = useRef(null);

  const load = useCallback(async () => {
    const res = await api(`/api/connect/chat?matchId=${encodeURIComponent(match.id)}`);
    if (res.success) setData(res);
    else setError(res.error);
  }, [api, match.id]);

  useEffect(() => {
    load();
    const t = setInterval(load, 5000);
    return () => clearInterval(t);
  }, [load]);
  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight });
  }, [data?.messages?.length]);

  const send = async (e) => {
    e.preventDefault();
    if (!text.trim() || busy) return;
    setBusy(true);
    const res = await api('/api/connect/chat', { method: 'POST', body: { matchId: match.id, text } });
    setBusy(false);
    if (!res.success) return setError(res.error);
    setText('');
    setError(res.hidden ? 'Numbers, emails and payment IDs are hidden in chat. Swap them in person if you want to.' : '');
    load();
  };

  if (report) return <ReportSheet person={match.person} context="Run match chat" onClose={() => setReport(false)} onDone={({ blocked }) => blocked && onClose(true)} />;

  return (
    <Sheet title={match.person.name} eyebrow="Your match" onClose={() => onClose(false)}>
      <p className={styles.muted}>
        <Clock size={13} /> {data?.open === false ? 'This chat has closed.' : `Chat closes ${when(match.closesAt)}.`} Say hi, then say hello at the run.
      </p>
      <div className={styles.chat} ref={listRef}>
        {!data && <p className={styles.muted}>Loading…</p>}
        {data?.messages?.length === 0 && <p className={styles.muted}>No messages yet. Start with something from their likes.</p>}
        {data?.messages?.map((m, i) => (
          <div key={i} className={`${styles.msg} ${m.mine ? styles.mine : ''}`}>
            <span>{m.text}</span>
            <time>{new Date(m.at).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })}</time>
          </div>
        ))}
      </div>
      {data?.open !== false && (
        <form className={styles.chatForm} onSubmit={send}>
          <input className="input-field" maxLength={500} placeholder="Message" value={text} onChange={(e) => setText(e.target.value)} aria-label="Message" />
          <button type="submit" className="btn btn-accent" disabled={busy || !text.trim()} aria-label="Send"><Send size={16} /></button>
        </form>
      )}
      {error && <p className="ticket-error" role="alert">{error}</p>}
      <button type="button" className={`tc-link tc-link-muted ${styles.reportLink}`} onClick={() => setReport(true)}><Flag size={13} /> Report or block</button>
    </Sheet>
  );
}

function TrackSheet({ run, onClose, onSaved }) {
  const api = useConnectApi();
  const [answers, setAnswers] = useState({});
  const [errors, setErrors] = useState({});
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const save = async () => {
    const { errors: found } = validateTrackAnswers(answers);
    if (Object.keys(found).length) return setErrors(found);
    setBusy(true);
    const res = await api('/api/connect/runs', { method: 'PUT', body: { runId: run.id, track: 'date', answers } });
    setBusy(false);
    if (!res.success) { setError(res.error); if (res.fields) setErrors(res.fields); return; }
    onSaved();
  };
  return (
    <Sheet title={run.title || 'Club Run'} eyebrow="Switch to Run, Fun & Dating" onClose={onClose} busy={busy}>
      <p className={styles.muted}>Your answers are only used for matching. Nobody sees them.</p>
      <TrackQuestions value={answers} onChange={(v) => { setAnswers(v); setErrors({}); }} errors={errors} />
      {error && <p className="ticket-error" role="alert">{error}</p>}
      <button type="button" className="btn btn-accent btn-block" onClick={save} disabled={busy}>{busy ? 'Saving…' : 'Join Track 2 for this run'}</button>
    </Sheet>
  );
}

export default function RunsTab({ verified, goTo }) {
  const api = useConnectApi();
  const { upcomingRuns = [] } = useEvents();
  const [data, setData] = useState(null);
  const [myRegs, setMyRegs] = useState([]);
  const [busyId, setBusyId] = useState(null);
  const [chat, setChat] = useState(null);
  const [report, setReport] = useState(null);
  const [trackRun, setTrackRun] = useState(null);
  const [flash, setFlash] = useState('');
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    const [res, regs] = await Promise.all([api('/api/connect/runs'), api('/api/requests')]);
    if (res.success) setData(res);
    else setError(res.error);
    if (regs.success) setMyRegs(regs.requests || []);
  }, [api]);
  useEffect(() => { load(); }, [load]);

  const decide = async (runId, profileId, choice) => {
    setBusyId(profileId);
    const res = await api('/api/connect/runs', { method: 'POST', body: { runId, profileId, choice } });
    setBusyId(null);
    if (!res.success) return setError(res.error);
    setFlash(res.matched ? 'It’s a match! Your chat is open.' : choice === 'yes' ? 'Noted. If they’re interested too, you’ll match.' : '');
    load();
  };

  // Registered for an upcoming run on Track 1: offer Track 2.
  const switchable = upcomingRuns.filter((r) => {
    const reg = myRegs.find((x) => x.type === 'run' && x.runId === r.id && x.status !== 'rejected');
    return reg && reg.track !== 'date';
  });

  if (!data) return <p className={styles.muted}>{error || 'Loading…'}</p>;

  return (
    <>
      {flash && <p className={styles.flash} role="status">{flash}</p>}
      {error && <p className="ticket-error" role="alert">{error}</p>}
      {!verified && (
        <div className={styles.notice}>Matching is for verified members. <button type="button" className="tc-link" onClick={() => goTo('profile')}>Get verified</button></div>
      )}

      {data.runs.length === 0 && (
        <div className={styles.empty}>
          <Heart size={26} />
          <h3>No Track 2 runs yet</h3>
          <p>When you register for a run, pick <b>Run, Fun &amp; Dating</b>. Once Club Admin approves you, you will see up to 3 people here, picked from other verified Track 2 runners at that run.</p>
          <Link href="/events" className="btn btn-accent"><CalendarDays size={16} /><span>See upcoming runs</span></Link>
        </div>
      )}

      {switchable.length > 0 && verified && (
        <section className={styles.block}>
          <h3>Already registered?</h3>
          {switchable.map((r) => (
            <div key={r.id} className={styles.lineItem}>
              <span>{r.title || r.category || 'Club Run'}{r.dateDay ? ` · ${r.dateDay} ${r.dateMonth}` : ''}</span>
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => setTrackRun(r)}>Join Track 2</button>
            </div>
          ))}
        </section>
      )}

      {data.runs.map((run) => (
        <section key={run.runId} className={styles.block}>
          <div className={styles.blockHead}>
            <h3>{run.title}</h3>
            <span className={styles.muted}>{when(run.startsAt)}</span>
          </div>
          {run.closed ? <p className={styles.muted}>Matching for this run has closed.</p>
            : run.registration === 'pending' ? <p className={styles.muted}>Waiting for Club Admin to approve your registration. Suggestions show up after that.</p>
            : run.registration === 'rejected' ? <p className={styles.muted}>Your registration was not approved.</p>
            : null}

          {run.matches.length > 0 && (
            <div className={styles.matches}>
              <span className="tc-label">Matches</span>
              {run.matches.map((m) => (
                <PersonCard key={m.id} person={m.person} compact>
                  <div className={styles.row}>
                    <button type="button" className="btn btn-accent btn-sm" onClick={() => setChat({ ...m })}><MessageCircle size={15} /><span>{m.open ? 'Chat' : 'Chat closed'}</span></button>
                  </div>
                </PersonCard>
              ))}
            </div>
          )}

          {run.registration === 'approved' && !run.closed && verified && run.suggestions.length === 0 && (
            <p className={styles.muted}>No suggestions yet. More Track 2 runners get approved closer to the run, so check back.</p>
          )}
          {run.suggestions.filter((s) => !run.matches.some((m) => m.person.id === s.id)).map((s) => (
            <PersonCard
              key={s.id}
              person={s}
              extra={
                <>
                  <p className={styles.score}><b>{s.score}%</b> match{s.reasons.length ? ` · ${s.reasons.join(' · ')}` : ''}</p>
                </>
              }
            >
              {s.choice === 'yes' ? (
                <p className={styles.waiting}>You said Interested. If {s.name} does too, you match.</p>
              ) : s.choice === 'no' ? (
                <p className={styles.muted}>You passed. <button type="button" className="tc-link" onClick={() => decide(run.runId, s.id, 'yes')}>Change to Interested</button></p>
              ) : (
                <div className={styles.row}>
                  <button type="button" className="btn btn-secondary" disabled={busyId === s.id} onClick={() => decide(run.runId, s.id, 'no')}><XIcon size={16} /><span>Pass</span></button>
                  <button type="button" className="btn btn-accent" disabled={busyId === s.id} onClick={() => decide(run.runId, s.id, 'yes')}><Heart size={16} /><span>Interested</span></button>
                </div>
              )}
              <button type="button" className={`tc-link tc-link-muted ${styles.reportLink}`} onClick={() => setReport({ person: s })}><Flag size={13} /> Report</button>
            </PersonCard>
          ))}
        </section>
      ))}

      {chat && <ChatSheet match={chat} onClose={(changed) => { setChat(null); if (changed) load(); }} />}
      {report && <ReportSheet person={report.person} context="Run suggestion" onClose={() => { setReport(null); load(); }} />}
      {trackRun && <TrackSheet run={trackRun} onClose={() => setTrackRun(null)} onSaved={() => { setTrackRun(null); setFlash('You’re on Track 2 for this run.'); load(); }} />}
    </>
  );
}
