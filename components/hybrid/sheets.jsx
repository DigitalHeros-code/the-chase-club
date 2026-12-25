'use client';

// The Hybrid sheets: Chase ID form, new call, request to join, requests,
// team room and report. Each gets `act(body)`, which returns an error or ''.
import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Sheet, useConnectApi } from '../connect/shared';
import { shrinkImage } from '../../lib/shrinkImage';
import {
  TYPES, FORMATS, NEED, LEVELS, CALL_LEVELS, GENDERS, TIMES, REPORT_REASONS, MAX_SPOTS, MAX_CLUB_SPOTS, PHOTO_BYTES,
  todayIST, niceDate, niceTime
} from '../../lib/hybrid';
import styles from '../../app/hybrid/hybrid.module.css';

const ROOM_POLL_MS = 5000;

export function IdCard({ person, children }) {
  const facts = [
    ['Level', person.level], ['Club runs', person.runs], ['Races done', person.races],
    ['Strong at', person.strong], ['Trains', person.time], ['Goal', person.goal],
    // Only Club Admin is ever sent these.
    ...(person.email ? [['Phone', `${person.phone}${person.phoneVerified ? ' (checked)' : ''}`], ['Emergency', person.emergency], ['Email', person.email], ['Gender', person.gender]] : [])
  ];
  return (
    <div className={styles.id}>
      <div className={styles.row}>
        {person.photo ? <img className={styles.avatar} src={person.photo} alt="" /> : <span className={styles.avatar}>{person.name[0]}</span>}
        <div>
          <h3>{person.name}</h3>
          <span className={`${styles.muted} ${styles.small}`}>{person.no} · {person.area}</span>
        </div>
      </div>
      <dl>{facts.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
      {children}
    </div>
  );
}

export function Slots({ call }) {
  if (call.spots > 6) return null;
  return (
    <div className={styles.slots} role="img" aria-label={`${call.filled} of ${call.spots} places filled`}>
      {Array.from({ length: call.spots }, (_, i) => <i key={i} className={i < call.filled ? styles.full : ''} />)}
    </div>
  );
}

// Form state plus the submit / error / busy handling every sheet needs.
function useForm(initial, submit) {
  const [v, setV] = useState(initial);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k, value) => setV((old) => ({ ...old, [k]: value }));
  const onSubmit = async (e) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError('');
    const err = await submit(v);
    setBusy(false);
    if (err) setError(err);
  };
  const input = (k, label, props = {}) => (
    <label className={styles.field}>{label}
      <input className="input-field" value={v[k] ?? ''} maxLength={80} onChange={(e) => set(k, e.target.value)} {...props} />
    </label>
  );
  const select = (k, label, options, placeholder) => (
    <label className={styles.field}>{label}
      <select className="input-field" value={v[k] ?? ''} onChange={(e) => set(k, e.target.value)}>
        {placeholder && <option value="" disabled>{placeholder}</option>}
        {options.map((o) => <option key={o}>{o}</option>)}
      </select>
    </label>
  );
  const area = (k, label, placeholder) => (
    <label className={styles.field}>{label}
      <textarea className="input-field" rows={3} maxLength={240} value={v[k] ?? ''} placeholder={placeholder} onChange={(e) => set(k, e.target.value)} />
    </label>
  );
  const check = (k, label) => (
    <label className={styles.check}><input type="checkbox" checked={Boolean(v[k])} onChange={(e) => set(k, e.target.checked)} /><span>{label}</span></label>
  );
  const end = (label) => (
    <>
      {error && <p className={styles.error} role="alert">{error}</p>}
      <button type="submit" className="btn btn-accent btn-block" disabled={busy}>{busy ? 'One moment…' : label}</button>
    </>
  );
  return { v, set, setV, setError, busy, onSubmit, input, select, area, check, end };
}

export function IdSheet({ myId, prefill, phoneCheck, act, onClose }) {
  const editing = Boolean(myId);
  const api = useConnectApi();
  const [sent, setSent] = useState('');
  const f = useForm(
    myId ? { ...myId, photo: null } : { level: LEVELS[0], time: TIMES[0], gender: '', ...prefill },
    (v) => act({ ...v, action: 'saveId' })
  );
  const needCode = phoneCheck && (!editing || f.v.phone !== myId.phone);

  const pickPhoto = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      f.set('photo', await shrinkImage(file, { maxEdge: 640, targetBytes: PHOTO_BYTES }));
      f.setError('');
    } catch (err) {
      f.setError(err.message);
    }
  };
  const sendCode = async () => {
    f.setError('');
    const res = await api('/api/hybrid', { method: 'POST', body: { action: 'sendCode', phone: f.v.phone } });
    if (res.success) setSent(f.v.phone);
    else f.setError(res.error);
  };
  const shown = f.v.photo || myId?.photo;

  return (
    <Sheet title={editing ? 'Edit my ID' : 'Create your Chase ID'} onClose={onClose} busy={f.busy}>
      <form className={styles.stack} onSubmit={f.onSubmit}>
        <div className={styles.row}>
          {shown && <img className={styles.avatar} src={shown} alt="Your photo" />}
          <label className={styles.field} style={{ flex: 1 }}>{editing ? 'Change photo (optional)' : 'A clear photo of you'}
            <input type="file" accept="image/*" onChange={pickPhoto} />
          </label>
        </div>
        {f.input('name', 'First name', { maxLength: 24, autoComplete: 'given-name' })}
        <div className={styles.two}>
          {editing
            ? <p className={`${styles.muted} ${styles.small}`}>Marked as {myId.gender}. Message the club to change this.</p>
            : f.select('gender', 'I am a', GENDERS, 'Choose')}
          {f.input('area', 'Your area', { placeholder: 'Dwarka', maxLength: 30 })}
        </div>
        <div className={styles.two}>{f.select('level', 'Level', LEVELS)}{f.select('time', 'Usually train', TIMES)}</div>
        {f.input('races', 'Races done', { placeholder: 'None yet' })}
        <div className={styles.two}>{f.input('strong', 'Strong at', { placeholder: 'Running' })}{f.input('goal', 'Goal', { placeholder: 'First race' })}</div>
        <div className={styles.two}>
          {f.input('phone', 'Your phone', { type: 'tel', maxLength: 16, autoComplete: 'tel-national' })}
          {f.input('emergency', 'Emergency contact', { type: 'tel', maxLength: 16, autoComplete: 'off' })}
        </div>
        {needCode && (
          <div className={styles.two}>
            <button type="button" className="btn btn-secondary" onClick={sendCode}>{sent === f.v.phone ? 'Send again' : 'Send code'}</button>
            {f.input('code', 'Code from the SMS', { inputMode: 'numeric', autoComplete: 'one-time-code', maxLength: 10 })}
          </div>
        )}
        <p className={`${styles.small} ${styles.muted}`}>Other members never see your phone number or emergency contact. Only the club team can.</p>
        {!editing && f.check('adult', <>I am 18 or older, and I accept the safety rules, the <Link href="/terms#hybrid" target="_blank" className="tc-link">Terms</Link> and the <Link href="/privacy" target="_blank" className="tc-link">Privacy Policy</Link></>)}
        {f.end(editing ? 'Save' : 'Create ID')}
      </form>
    </Sheet>
  );
}

export function PostSheet({ admin, canWomenOnly, act, onClose }) {
  const start = admin ? 'Training' : 'HYROX';
  const spotsFor = (fmt) => (admin ? 20 : NEED[fmt] || 1);
  const f = useForm(
    { type: start, fmt: FORMATS[start][0], spots: spotsFor(FORMATS[start][0]), level: CALL_LEVELS[0], women: false },
    (v) => act({ ...v, action: 'post' })
  );
  const pick = (type, fmt) => f.setV((v) => ({ ...v, type, fmt, spots: admin ? v.spots : spotsFor(fmt) }));
  return (
    <Sheet title={admin ? 'Post a club session' : 'Post a call'} onClose={onClose} busy={f.busy}>
      <form className={styles.stack} onSubmit={f.onSubmit}>
        <div className={styles.two}>
          <label className={styles.field}>What is it for
            <select className="input-field" value={f.v.type} onChange={(e) => pick(e.target.value, FORMATS[e.target.value][0])}>{TYPES.map((t) => <option key={t}>{t}</option>)}</select>
          </label>
          <label className={styles.field}>Format
            <select className="input-field" value={f.v.fmt} onChange={(e) => pick(f.v.type, e.target.value)}>{FORMATS[f.v.type].map((t) => <option key={t}>{t}</option>)}</select>
          </label>
        </div>
        {f.input('title', 'Title', { placeholder: 'Doubles partner for HYROX Noida', maxLength: 60 })}
        <div className={styles.two}>{f.input('date', 'Date', { type: 'date', min: todayIST() })}{f.input('time', 'Start time (optional)', { type: 'time' })}</div>
        {f.input('area', 'Area, shown to everyone', { placeholder: 'Saket', maxLength: 30 })}
        {f.input('venue', admin ? 'Exact meeting point, shown once they book' : 'Exact meeting point, shown only after you accept', { placeholder: 'Gate 2, main entrance', maxLength: 120 })}
        <div className={styles.two}>
          {admin
            ? f.input('spots', 'Places', { type: 'number', min: 1, max: MAX_CLUB_SPOTS })
            : f.select('spots', 'People you need', Array.from({ length: MAX_SPOTS }, (_, i) => i + 1))}
          {f.select('level', 'Level', CALL_LEVELS)}
        </div>
        {f.area('note', 'What should they know', 'Pace, stations, how often you train')}
        {canWomenOnly && f.check('women', 'Women only')}
        {f.end('Post it')}
      </form>
    </Sheet>
  );
}

export function AskSheet({ call, myId, act, onClose }) {
  const f = useForm({ note: '' }, (v) => act({ ...v, action: 'ask', id: call.id }));
  return (
    <Sheet title={call.official ? 'Book your place' : 'Request to join'} onClose={onClose} busy={f.busy}>
      <form className={styles.stack} onSubmit={f.onSubmit}>
        <p>{call.title}, {niceDate(call.date)}</p>
        <p className={styles.muted}>{call.official ? 'The club will see this card.' : `${call.host?.name || 'The host'} will see this card and your note, then accept or pass.`}</p>
        <IdCard person={myId} />
        {f.area('note', call.official ? 'Anything we should know (optional)' : 'Why you are a good fit', 'What you are strong at, when you can train')}
        {f.end(call.official ? 'Book' : 'Send request')}
      </form>
    </Sheet>
  );
}

export function RequestsSheet({ call, act, open, onClose }) {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const run = async (body, toast) => {
    setBusy(true);
    setError(await act(body, toast));
    setBusy(false);
  };
  const waiting = call.reqs.filter((r) => r.st === 'pending');
  const team = call.reqs.filter((r) => r.st === 'in');
  const left = call.spots - call.filled;
  return (
    <Sheet title={call.official ? 'Bookings' : 'Requests'} onClose={onClose} busy={busy}>
      <div className={styles.stack}>
        <h3>{call.title}</h3>
        <Slots call={call} />
        <p>{call.closed ? 'Closed to new requests.' : left > 0 ? `${left} of ${call.spots} places open` : 'All places are filled. New requests are closed.'}</p>
        {error && <p className={styles.error} role="alert">{error}</p>}
        {waiting.map((r) => (
          <div key={r.id} className={styles.stack}>
            <IdCard person={r.person}><Safety person={r.person} open={open} /></IdCard>
            <p>{r.note}</p>
            <div className={styles.row}>
              <button type="button" className="btn btn-accent btn-sm" disabled={busy || left < 1} onClick={() => run({ action: 'accept', id: r.id }, `${r.person.name} is in${left === 1 ? '. Team complete.' : ''}`)}>Accept {r.person.name}</button>
              <button type="button" className="btn btn-secondary btn-sm" disabled={busy} onClick={() => run({ action: 'pass', id: r.id })}>Pass</button>
            </div>
          </div>
        ))}
        {!waiting.length && !call.official && <p className={styles.muted}>No one is waiting.</p>}
        {call.official && !team.length && <p className={styles.muted}>No bookings yet.</p>}
        {team.length > 0 && <h3>{call.official ? 'Booked' : 'In the team'}</h3>}
        {team.map((r) => (
          <div key={r.id} className={styles.stack}>
            {call.official && <IdCard person={r.person} />}
            {call.official && r.note && <p>{r.note}</p>}
            <div className={`${styles.row} ${styles.between}`}>
              <span>{r.person.name}, {r.person.no}</span>
              <button type="button" className={styles.link} disabled={busy} onClick={() => run({ action: 'pass', id: r.id })}>Remove</button>
            </div>
          </div>
        ))}
        {team.length > 0 && <button type="button" className="btn btn-accent" onClick={() => open('room', call.id)}>Open team room</button>}
        {!call.closed && <div><button type="button" className={styles.link} disabled={busy} onClick={() => run({ action: 'close', id: call.id }, 'Closed to new requests')}>{call.official ? 'Close bookings' : 'Close this call'}</button></div>}
      </div>
    </Sheet>
  );
}

export function RoomSheet({ call, act, open, onClose }) {
  const api = useConnectApi();
  const [room, setRoom] = useState(null);
  const [error, setError] = useState('');
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const listRef = useRef(null);
  const count = room?.messages.length || 0;

  const load = useCallback(async () => {
    const res = await api(`/api/hybrid?room=${encodeURIComponent(call.id)}`);
    if (res.success) { setRoom(res); setError(''); } else setError(res.error);
  }, [api, call.id]);
  useEffect(() => {
    load();
    const t = setInterval(() => { if (!document.hidden) load(); }, ROOM_POLL_MS);
    return () => clearInterval(t);
  }, [load]);
  useEffect(() => { listRef.current?.scrollTo(0, listRef.current.scrollHeight); }, [count]);

  const send = async (e) => {
    e.preventDefault();
    if (!text.trim() || busy) return;
    setBusy(true);
    const res = await api('/api/hybrid', { method: 'POST', body: { action: 'say', id: call.id, text } });
    setBusy(false);
    if (!res.success) return setError(res.error);
    setText('');
    load();
  };

  return (
    <Sheet title="Team room" onClose={onClose}>
      <div className={styles.stack}>
        <h3>{call.title}</h3>
        {error && <p className={styles.error} role="alert">{error}</p>}
        {room && (
          <>
            <p>{niceDate(call.date)}{call.time ? `, ${niceTime(call.time)}` : ''}<br /><b>Meet at:</b> {room.venue}, {call.area}</p>
            <p className={styles.muted}>
              {room.people.map((p, i) => (
                <React.Fragment key={p.id}>
                  {i > 0 && ', '}
                  {p.card ? <button type="button" className={styles.link} onClick={() => open('who', p.card)}>{p.name}</button> : p.name}
                </React.Fragment>
              ))}
            </p>
            <div className={styles.messages} ref={listRef} aria-live="polite">
              {room.messages.map((m) => (
                <div key={m.id} className={`${styles.msg} ${m.mine ? styles.msgMine : ''}`}><b>{m.name}</b><br />{m.text}</div>
              ))}
              {!count && <p className={styles.muted}>Say hello and fix a time.</p>}
            </div>
            <form className={styles.say} onSubmit={send}>
              <input className="input-field" aria-label="Message" placeholder="Message the team" maxLength={300} value={text} onChange={(e) => setText(e.target.value)} />
              <button type="submit" className="btn btn-accent" disabled={busy}>Send</button>
            </form>
          </>
        )}
        {call.myReq?.st === 'in' && (
          <div>
            <button type="button" className={styles.link} onClick={async () => { const err = await act({ action: 'withdraw', id: call.myReq.id }, 'You have left', true); if (err) setError(err); }}>
              {call.official ? 'Give up my place' : 'Leave this team'}
            </button>
          </div>
        )}
      </div>
    </Sheet>
  );
}

/** Report / Block, under a member's card. */
export function Safety({ person, open }) {
  if (person.email) return null; // Club Admin suspends instead
  return (
    <div className={styles.row}>
      <button type="button" className={styles.link} onClick={() => open('report', person)}>Report</button>
      <button type="button" className={styles.link} onClick={() => open('block', person)}>Block</button>
    </div>
  );
}

export function ReportSheet({ person, act, onClose }) {
  const f = useForm({ why: REPORT_REASONS[0] }, (v) => act({ ...v, action: 'report', id: person.id }));
  return (
    <Sheet title={`Report ${person.name}`} onClose={onClose} busy={f.busy}>
      <form className={styles.stack} onSubmit={f.onSubmit}>
        <p>This goes to the club team only. {person.name} will not see it. If you are in danger right now, call 112.</p>
        {f.select('why', 'What happened', REPORT_REASONS)}
        {f.end('Send report')}
      </form>
    </Sheet>
  );
}

/** A yes/no step before something that is hard to take back. */
export function ConfirmSheet({ title, text, label, body, act, onClose }) {
  const f = useForm({}, () => act(body));
  return (
    <Sheet title={title} onClose={onClose} busy={f.busy}>
      <form className={styles.stack} onSubmit={f.onSubmit}><p>{text}</p>{f.end(label)}</form>
    </Sheet>
  );
}
