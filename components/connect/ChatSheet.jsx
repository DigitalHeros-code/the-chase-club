'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Flag, Send, Clock } from 'lucide-react';
import { useConnectApi, ReportSheet, Sheet, when } from './shared';
import styles from '../../app/connect/connect.module.css';

// A chat with a run match, or with a connection from People (no closing time;
// `onEnd` then offers to end it).
export default function ChatSheet({ match, onClose, onEnd = null }) {
  const api = useConnectApi();
  const [data, setData] = useState(null);
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [report, setReport] = useState(false);
  const [confirmEnd, setConfirmEnd] = useState(false);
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

  if (report) return <ReportSheet person={match.person} context={match.closesAt ? 'Run match chat' : 'People chat'} onClose={() => setReport(false)} onDone={({ blocked }) => blocked && onClose(true)} />;

  return (
    <Sheet title={match.person.name} eyebrow={match.closesAt ? 'Your match' : 'Connected'} onClose={() => onClose(false)}>
      <p className={styles.muted}>
        {match.closesAt
          ? <><Clock size={13} /> {data?.open === false ? 'This chat has closed.' : `Chat closes ${when(match.closesAt)}.`} Say hi, then say hello at the run.</>
          : 'Meet the first time at a club run or a busy public place.'}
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
      {onEnd && (
        <button
          type="button"
          className={`tc-link tc-link-muted ${styles.reportLink}`}
          onClick={async () => {
            if (!confirmEnd) return setConfirmEnd(true);
            const err = await onEnd();
            if (err) setError(err);
          }}
        >
          {confirmEnd ? 'Tap again to end this and delete the chat' : 'End connection'}
        </button>
      )}
    </Sheet>
  );
}
