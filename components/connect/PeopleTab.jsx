'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Users, MessageCircle, UserPlus, Check, Flag } from 'lucide-react';
import { INTENTS, ZONES } from '../../lib/connect';
import { useConnectApi, PersonCard, ReportSheet, Sheet } from './shared';
import ChatSheet from './ChatSheet';
import styles from '../../app/connect/connect.module.css';

const POLL_MS = 20000;

function HelloSheet({ person, onSend, onClose }) {
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const send = async (e) => {
    e.preventDefault();
    setBusy(true);
    const err = await onSend(note);
    setBusy(false);
    if (err) setError(err);
  };
  return (
    <Sheet title={`Say hello to ${person.name}`} eyebrow="Connect" onClose={onClose} busy={busy}>
      <form onSubmit={send}>
        <p className={styles.muted}>{person.name} sees your profile and this note. If they accept, you can chat here.</p>
        <div className="form-group" style={{ marginTop: 12 }}>
          <label htmlFor="hello-note">Your note</label>
          <textarea id="hello-note" className="input-field" rows={3} maxLength={200} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Same pace as me! Want to run together this Sunday?" />
        </div>
        {error && <p className="ticket-error" role="alert">{error}</p>}
        <button type="submit" className="btn btn-accent btn-block" disabled={busy || !note.trim()}>{busy ? 'Sending…' : 'Send'}</button>
      </form>
    </Sheet>
  );
}

// Verified members, requests to connect, and the people you are connected to.
export default function PeopleTab({ goTo }) {
  const api = useConnectApi();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [flash, setFlash] = useState('');
  const [busy, setBusy] = useState(false);
  const [zone, setZone] = useState('');
  const [intent, setIntent] = useState('');
  const [hello, setHello] = useState(null);
  const [chat, setChat] = useState(null);
  const [report, setReport] = useState(null);

  const newest = useRef(0);
  const load = useCallback(async () => {
    const n = ++newest.current;
    const res = await api('/api/connect/people');
    if (n !== newest.current) return; // something newer has happened since
    if (res.success) { setData(res); setError(''); } else setError(res.error);
  }, [api]);
  useEffect(() => {
    load();
    const t = setInterval(() => { if (!document.hidden) load(); }, POLL_MS);
    return () => clearInterval(t);
  }, [load]);

  /** Returns the error text, or '' when it worked. */
  const act = async (body, message = '') => {
    setBusy(true);
    const res = await api('/api/connect/people', { method: 'POST', body });
    newest.current += 1; // drop a refresh that started before this was saved
    setBusy(false);
    if (!res.success) return res.error;
    setData(res);
    setError('');
    setFlash(message);
    return '';
  };
  const tap = async (body, message) => setError(await act(body, message));

  if (!data) return <p className={styles.muted}>{error || 'Loading…'}</p>;

  const hideSwitch = (
    <label className="check-row">
      <input type="checkbox" checked={!data.hidden} disabled={busy} onChange={(e) => tap({ action: 'hide', hidden: !e.target.checked })} />
      <span>Show me to other verified members</span>
    </label>
  );

  if (!data.verified) {
    return (
      <div className={styles.empty}>
        <Users size={26} />
        <h3>{data.count > 0 ? `${data.count} verified ${data.count === 1 ? 'member is' : 'members are'} here` : 'Meet the crew'}</h3>
        <p>Get verified to see who is on Connect and say hello. Everyone here has done the same.</p>
        <button type="button" className="btn btn-accent" onClick={() => goTo('profile')}>Get verified</button>
      </div>
    );
  }

  const intentLabel = INTENTS.find((i) => i.value === intent)?.label;
  const shown = data.people.filter((p) => (!zone || p.area === zone) && (!intent || p.intent === intentLabel));
  const reportLink = (person) => (
    <button type="button" className={`tc-link tc-link-muted ${styles.reportLink}`} onClick={() => setReport(person)}><Flag size={13} /> Report or block</button>
  );

  return (
    <>
      {flash && <p className={styles.flash} role="status">{flash}</p>}
      {error && <p className="ticket-error" role="alert">{error}</p>}

      {data.incoming.length > 0 && (
        <section className={styles.block}>
          <h3>Wants to connect <small>{data.incoming.length}</small></h3>
          <div className={styles.peopleGrid}>
            {data.incoming.map(({ id, note, person }) => (
              <PersonCard key={id} person={person} extra={<p className={styles.notice}>“{note}”</p>}>
                <div className={styles.row}>
                  <button type="button" className="btn btn-secondary" disabled={busy} onClick={() => tap({ action: 'decline', id: person.id })}>No thanks</button>
                  <button type="button" className="btn btn-accent" disabled={busy} onClick={() => tap({ action: 'accept', id: person.id }, `You and ${person.name} are connected.`)}><Check size={16} /><span>Accept</span></button>
                </div>
                {reportLink(person)}
              </PersonCard>
            ))}
          </div>
        </section>
      )}

      {data.connections.length > 0 && (
        <section className={styles.block}>
          <h3>Your connections</h3>
          {data.connections.map((c) => (
            <PersonCard key={c.id} person={c.person} compact>
              <div className={styles.row}>
                <button type="button" className="btn btn-accent btn-sm" onClick={() => setChat(c)}><MessageCircle size={15} /><span>Chat</span></button>
              </div>
            </PersonCard>
          ))}
        </section>
      )}

      <section className={styles.block}>
        <div className={styles.blockHead}>
          <h3>People on Connect</h3>
          <div className={styles.filters}>
            <select className={`input-field ${styles.zoneFilter}`} aria-label="Area" value={zone} onChange={(e) => setZone(e.target.value)}>
              <option value="">All areas</option>
              {ZONES.map((z) => <option key={z}>{z}</option>)}
            </select>
            <select className={`input-field ${styles.zoneFilter}`} aria-label="Here for" value={intent} onChange={(e) => setIntent(e.target.value)}>
              <option value="">Here for anything</option>
              {INTENTS.map((i) => <option key={i.value} value={i.value}>{i.label}</option>)}
            </select>
          </div>
        </div>
        {shown.length === 0 && (
          <p className={styles.muted}>{data.people.length ? 'Nobody matches these filters yet.' : 'No one new right now. More people show up here as Club Admin verifies them.'}</p>
        )}
        <div className={styles.peopleGrid}>
          {shown.map((p) => (
            <PersonCard key={p.id} person={p} extra={<p className={styles.muted}>Here for: {p.intent}</p>}>
              {p.sent ? (
                <p className={styles.waiting}>Hello sent. <button type="button" className="tc-link" disabled={busy} onClick={() => tap({ action: 'cancel', id: p.id })}>Take back</button></p>
              ) : (
                <div className={styles.row}>
                  <button type="button" className="btn btn-accent" onClick={() => setHello(p)}><UserPlus size={16} /><span>Say hello</span></button>
                </div>
              )}
              {reportLink(p)}
            </PersonCard>
          ))}
        </div>
      </section>
      <section className={styles.block}>{hideSwitch}</section>

      {hello && (
        <HelloSheet
          person={hello}
          onClose={() => setHello(null)}
          onSend={async (note) => {
            const err = await act({ action: 'ask', id: hello.id, note }, `Sent to ${hello.name}.`);
            if (!err) setHello(null);
            return err;
          }}
        />
      )}
      {chat && (
        <ChatSheet
          match={chat}
          onClose={() => { setChat(null); load(); }}
          onEnd={async () => {
            const err = await act({ action: 'end', id: chat.person.id }, `You and ${chat.person.name} are no longer connected.`);
            if (!err) setChat(null);
            return err;
          }}
        />
      )}
      {report && <ReportSheet person={report} context="People" onClose={() => { setReport(null); load(); }} />}
    </>
  );
}
