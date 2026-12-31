'use client';

// Hybrid, the race-partner section: race wall, series, race, ID, plans, chats.
// The race calendar arrives with the page; people and plans are fetched as
// whoever is signed in, and the server decides what each person may see.
import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import Navbar from '../Navbar';
import Footer from '../Footer';
import LoginPortal from '../LoginPortal';
import { useAuth } from '../../context/AuthContext';
import { FILTERS, REPORT_REASONS, RULES, SAFETY_LINE, TARGETS, TICKETS, TRAIN, addDays, canRace, daysUntil, placesFor, sizeText, todayIST, whenText, whoFor } from '../../lib/race';
import IdWizard, { WANT } from './IdWizard';
import { Chips, Cover, Dialog, Err, Name, Pic, Tick, useRaceApi } from './ui';

const POLL_MS = 20000;
const CHAT_POLL_MS = 5000;
// Kept between pages so moving around does not flash an empty screen.
let kept = { token: undefined, me: null };

// ---------- race wall, series, race ----------

function Tile({ s, next }) {
  return (
    <Link href={`/hybrid/${s.slug}`} className="tile">
      <Cover series={s} />
      <span className="cap"><b>{s.name}</b><span>{s.slug === TRAIN ? 'Gym and run partners' : next ? `Next: ${next.city}, ${next.when}` : 'Next dates soon'}</span></span>
    </Link>
  );
}
function Wall({ calendar, id, start, signIn, guest }) {
  const fav = id?.favourites || [];
  const list = [...calendar.series].sort((a, b) => fav.includes(b.slug) - fav.includes(a.slug));
  const wall = <div className="wall">{list.map((s) => <Tile key={s.slug} s={s} next={calendar.races.find((r) => r.series === s.slug && r.region !== 'abroad' && r.status === 'live')} />)}</div>;
  if (id) return <div className="in sec stack"><h1>Pick your race</h1>{wall}</div>;
  return (
    <>
      <section className="gate">
        <div className="shot"><img src="/assets/photo/sled-760.webp" srcSet="/assets/photo/sled-760.webp 760w, /assets/photo/sled-1300.webp 1300w" sizes="(min-width: 900px) 56vw, 100vw" alt="A Chase Club member pushing a loaded sled in the gym" fetchpriority="high" /></div>
        <div className="in stack">
          <h1>Hybrid</h1>
          <p className="big" style={{ maxWidth: '34ch' }}>Find your partner for HYROX, Yoddha and Devils Circuit.</p>
          <div className="row">
            <button type="button" className="bt p" onClick={start}>Create my Chase ID</button>
            {guest && <button type="button" className="bt" onClick={() => signIn('login')}>I have an ID</button>}
          </div>
          <p className="page-note">Find your pair</p>
        </div>
      </section>
      <div className="in sec stack"><h2 data-rise>Pick your race</h2>{wall}</div>
      <div className="in sec stack">
        <div className="steps" data-rise>
          <div><h3>Look around</h3><p className="mut">Races, dates and plans are open to everyone.</p></div>
          <div><h3>Make your ID</h3><p className="mut">Two photos and a selfie. One ID works for Hybrid and Connect.</p></div>
          <div><h3>Club says yes</h3><p className="mut">Every ID is checked by the club. Usually within an hour.</p></div>
          <div><h3>Match, then chat</h3><p className="mut">The chat opens only when the person accepts.</p></div>
        </div>
        <p className="quote">Only here for a Sunday run? You don’t need this ID. <Link href="/events" style={{ textDecoration: 'underline' }}>Run registration</Link> stays exactly as it is.</p>
      </div>
    </>
  );
}
function RaceRow({ r }) {
  const left = daysUntil(r.startDate);
  return (
    <Link href={`/hybrid/${r.series}/${r.slug}`} className="ev">
      <span className="d">{r.when}</span>
      <span><h3>{r.city}</h3><span className="mut">{r.venue || 'Venue: see the official site'}{r.note && <><br />{r.note}</>}{r.status !== 'live' && <><br /><b className="err">{r.status === 'cancelled' ? 'Cancelled' : 'The club is checking this race'}</b></>}</span></span>
      <span className="n sm">{r.plans ? <b>{r.plans} {r.plans === 1 ? 'plan' : 'plans'}</b> : 'Be the first'}<br /><span className="mut">{left > 1 ? `${left} days left` : left === 1 ? 'Tomorrow' : 'On now'}</span></span>
    </Link>
  );
}
const Cats = ({ cats }) => <section><h2>Categories</h2><div className="facts" style={{ marginTop: 12 }}>{cats.map((c) => <div key={c.slug}><span>{c.name}</span><span className="mut">{sizeText(c.teamSize)}</span></div>)}</div></section>;
const Stations = ({ list }) => <section><h2>What you do</h2><div className="facts" style={{ marginTop: 12 }}>{list.map((x) => <div key={x}><span>{x}</span></div>)}</div></section>;

function Series({ calendar, slug }) {
  const s = calendar.series.find((x) => x.slug === slug);
  const races = calendar.races.filter((r) => r.series === slug);
  const home = races.filter((r) => r.region !== 'abroad');
  const away = races.filter((r) => r.region === 'abroad');
  return (
    <>
      <section className="hero"><Cover series={s} /><div className="in"><Link href="/hybrid" className="bt t">All races</Link><h1 className="xl">{s.name}</h1><p>{s.summary}</p></div></section>
      <div className="in sec stack">
        <h2>Upcoming in India</h2>
        <div>{home.length ? home.map((r) => <RaceRow key={r.slug} r={r} />) : <p className="mut">New dates are not out yet.</p>}</div>
        {away.length > 0 && <details><summary>{away.length} {s.name} races abroad</summary>{away.map((r) => <RaceRow key={r.slug} r={r} />)}</details>}
      </div>
      <div className="in sec cols"><Cats cats={s.categories} />{s.stations.length > 0 && <Stations list={s.stations} />}</div>
    </>
  );
}

function PlanCard({ p, open }) {
  const h = p.host;
  return (
    <article className="card">
      {h ? <Pic person={h} /> : <Pic />}
      <div className="b">
        {h ? <Name person={h} /> : <h3>{p.club ? 'The Chase Club' : 'Chase Club member'}</h3>}
        <p className="mut">{p.club ? 'Club session' : h ? `${h.area}. ${h.regular ? 'Club regular' : h.sessions ? 'Raced here before' : 'New here'}` : 'Name and photo open after your ID is approved'}</p>
        <div className="row" style={{ gap: 6 }}><span className="tag r">{p.cat}</span>{p.womenOnly && <span className="tag">Women only</span>}{p.date && <span className="tag">{whenText(p.date)}</span>}</div>
        {p.title && <b>{p.title}</b>}
        <b>{p.club ? `${p.left} places left` : p.needs}</b>
        {p.note && <p>“{p.note}”</p>}
        {p.mine
          ? <Link href="/hybrid/plans" className="bt">Your plan</Link>
          : <button type="button" className={`bt ${p.asked ? '' : 'p'}`} onClick={() => open(p)}>{p.asked ? { accepted: 'Matched', pending: 'Request sent', over: 'Moved on' }[p.asked.st] : h ? (p.club ? 'Join' : 'See profile') : 'Ask to join'}</button>}
      </div>
    </article>
  );
}
function Race({ calendar, slug, ctx }) {
  const { api, me, need, setSheet, tick } = ctx;
  const race = calendar.races.find((r) => r.slug === slug);
  const s = calendar.series.find((x) => x.slug === race.series);
  const train = slug === TRAIN;
  const [plans, setPlans] = useState(null);
  const [tab, setTab] = useState('people');
  const [filter, setFilter] = useState('All');
  const [error, setError] = useState('');
  const load = useCallback(async () => {
    const r = await api(`races/${slug}/plans`);
    if (r.error) setError(r.error.message);
    else { setPlans(r.plans); setError(''); }
  }, [api, slug]);
  useEffect(() => { load(); }, [load, tick]);
  const inn = me?.id?.st === 'approved';
  const filters = FILTERS.filter((x) => (x !== 'Regulars' || inn) && (!train || x === 'All' || x === 'Regulars'));
  const list = (plans || []).filter((p) => filter === 'All' || (filter === 'Regulars' ? p.host?.regular : p.kind === filter));
  const mine = plans?.find((p) => p.mine);
  const live = race.status === 'live';
  const post = () => need(() => setSheet({ kind: 'plan', race, cats: race.categories || s.categories }), train ? '/hybrid/train' : `/hybrid/${race.series}/${slug}`);
  return (
    <>
      <section className="hero">
        <Cover series={s} />
        <div className="in stack">
          <div>{train ? <Link href="/hybrid" className="bt t">All races</Link> : <Link href={`/hybrid/${s.slug}`} className="bt t">{s.name}</Link>}<h1>{race.name}</h1></div>
          <p className="big"><b>{train ? 'Any day' : `${race.when} ${race.startDate.slice(0, 4)}`}</b><br />{train ? s.summary : race.venue || 'Venue: see the official site'}</p>
          {!live && <p className="err">{race.status === 'cancelled' ? 'This race is cancelled.' : 'The club is checking this race. New plans are paused.'}</p>}
          <div className="row">
            {mine && !train ? <Link href="/hybrid/plans" className="bt">See my plan</Link> : live && <button type="button" className="bt p" onClick={post}>{train ? 'Post a session' : 'I’m planning this race'}</button>}
            {s.officialUrl && <a className="bt" href={s.officialUrl} target="_blank" rel="noopener noreferrer">Official site</a>}
          </div>
        </div>
      </section>
      <div className="in sec stack">
        {!train && <Chips label="Show" options={[['people', 'People going'], ['info', 'Race details']]} value={tab} onPick={setTab} />}
        {tab === 'info' ? (
          <>
            <div className="cols">
              <Cats cats={race.categories || s.categories} />
              {race.schedule ? <section><h2>Start times</h2><div className="facts" style={{ marginTop: 12 }}>{race.schedule.map(([a, b]) => <div key={a}>{b ? <><span>{a}</span><span className="mut">{b}</span></> : <h3>{a}</h3>}</div>)}</div><p className="sm mut">Provisional. The organiser can change these.</p></section> : s.stations.length > 0 && <Stations list={s.stations} />}
            </div>
            <p className="sm mut">{race.note ? `${race.note}. ` : ''}Last checked {whenText(race.lastChecked)}. Always confirm dates and tickets on the official site.</p>
          </>
        ) : (
          <>
            <Chips label="Filter" options={filters} value={filter} onPick={setFilter} />
            {error ? <p className="err" role="alert">{error} <button type="button" className="bt t" onClick={load}>Try again</button></p>
              : !plans ? <p className="mut">Loading plans…</p>
                : list.length ? <div className="ppl">{list.map((p) => <PlanCard key={p.id} p={p} open={(x) => need(() => setSheet({ kind: 'view', plan: x, race }), train ? '/hybrid/train' : `/hybrid/${race.series}/${slug}`)} />)}</div>
                  : <p>{filter === 'All' ? 'No one here yet. Post your plan and be the first.' : 'No plans like this yet.'}</p>}
          </>
        )}
      </div>
    </>
  );
}

// ---------- sheets ----------

function ViewSheet({ plan: p, race, ctx }) {
  const { act, api, close, go, setSheet } = ctx;
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const h = p.host;
  const send = async () => {
    setBusy(true);
    const r = await api(`plans/${p.id}/requests`, 'POST', { note });
    setBusy(false);
    if (r.error) return setError(r.error.message);
    await act(p.club ? 'You are in' : 'Request sent. See it in My plans.');
    if (r.chat) go(`/hybrid/chats/${r.chat}`);
    return undefined;
  };
  return (
    <Dialog label={h.name} onClose={close}>
      <Pic person={h} />
      <div className="b">
        <Name person={h} />
        {!p.club && <p className="mut">{h.area}. {h.tick ? 'Selfie matched. ' : ''}{h.sessions ? `Joined ${h.sessions} ${h.sessions === 1 ? 'race or session' : 'races or sessions'} here` : 'New here'}.</p>}
        <div className="facts">
          <div><span>Race</span><b>{race.name}</b></div>
          <div><span>Category</span><b>{p.cat}</b></div>
          {p.date && <div><span>Date</span><b>{whenText(p.date)}</b></div>}
          <div><span>Looking for</span><b>{p.club ? `${p.left} places left` : p.needs}</b></div>
          <div><span>Target</span><b>{p.target || 'Any'}</b></div>
          {p.ticket && <div><span>Has a ticket</span><b>{p.ticket}</b></div>}
        </div>
        {p.title && <b>{p.title}</b>}
        {p.note && <p>“{p.note}”</p>}
      </div>
      {h.photos?.[1] && <Pic person={h} n={1} />}
      <div className="b">
        {p.asked ? (
          <b>{{ accepted: 'You matched. Open the chat.', pending: 'Request sent. We’ll tell you when they answer.', over: 'This plan has moved on.' }[p.asked.st]}</b>
        ) : p.bar ? <p className="err">{p.bar}</p> : p.full ? <p>This plan is full.</p> : (
          <>
            {!p.club && <label className="f">Say something short<textarea className="inp" rows={2} maxLength={RULES.noteMax} placeholder="I run 5 km in 26 minutes and live nearby" value={note} onChange={(e) => { setNote(e.target.value); setError(''); }} /></label>}
            <Err>{error}</Err>
            <button type="button" className="bt p" onClick={send} disabled={busy}>{busy ? 'Sending…' : p.club ? 'Join this session' : 'Send request'}</button>
          </>
        )}
        {p.asked?.st === 'accepted' && <Link href={`/hybrid/chats/${p.id}`} className="bt p" onClick={close}>Open the chat</Link>}
        {!p.club && <button type="button" className="bt t" onClick={() => setSheet({ kind: 'report', person: h, plan: p.id })}>Report or block</button>}
      </div>
    </Dialog>
  );
}
function PersonSheet({ person, plan, chat, ctx }) {
  return (
    <Dialog label={person.name} onClose={ctx.close}>
      <Pic person={person} />
      <div className="b"><Name person={person} /><p className="mut">{person.area}. {person.sessions ? `Joined ${person.sessions} ${person.sessions === 1 ? 'race or session' : 'races or sessions'} here` : 'New here'}.</p></div>
      {person.photos?.[1] && <Pic person={person} n={1} />}
      <div className="b"><button type="button" className="bt t" onClick={() => ctx.setSheet({ kind: 'report', person, plan, chat })}>Report or block</button></div>
    </Dialog>
  );
}
function PlanSheet({ race, cats, ctx }) {
  const { me, act, api, close, go } = ctx;
  const train = race.slug === TRAIN;
  const raceAs = me.id.raceAs;
  const [d, setD] = useState({ cat: '', places: 1, ticket: '', target: 'Just finish', womenOnly: false, note: '', date: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k) => (v) => { setD((x) => ({ ...x, [k]: v, ...(k === 'cat' ? { places: 1, womenOnly: false } : {}) })); setError(''); };
  const cat = cats.find((c) => c.slug === d.cat);
  const post = async () => {
    if (!cat || (!train && !d.ticket)) return setError(train ? 'Pick what it is.' : 'Pick a category and tell us about your ticket.');
    setBusy(true);
    const r = await api('plans', 'POST', { ...d, race: race.slug });
    setBusy(false);
    if (r.error) return setError(r.error.message);
    await act('Plan posted. We’ll tell you when someone asks.');
    go('/hybrid/plans');
    return undefined;
  };
  return (
    <Dialog label="Post a plan" onClose={close}>
      <div className="b top">
        <div><h2>{race.name}</h2><p className="mut">{train ? 'You agree the place and time after you match.' : race.when}</p></div>
        <b>{train ? 'What is it?' : 'Category'}</b>
        <Chips label="Category" options={cats.filter((c) => canRace(c, raceAs)).map((c) => [c.slug, c.name])} value={d.cat} onPick={set('cat')} />
        {cat && <><b>{cat.teamSize === 1 ? 'How many people for company?' : 'How many partners do you still need?'}</b><Chips label="People" options={Array.from({ length: placesFor(cat) }, (_, i) => [i + 1, i + 1])} value={d.places} onPick={set('places')} /></>}
        {train ? <label className="f">Date (optional)<input className="inp" type="date" min={todayIST()} max={addDays(todayIST(), 366)} value={d.date} onChange={(e) => set('date')(e.target.value)} /></label>
          : <><b>Do you have a ticket?</b><Chips label="Ticket" options={TICKETS} value={d.ticket} onPick={set('ticket')} /></>}
        <b>Your target</b>
        <Chips label="Target" options={TARGETS} value={d.target} onPick={set('target')} />
        {raceAs === 'women' && !(cat && whoFor(cat.name) === 'mixed') && <button type="button" className={`bt ${d.womenOnly ? 'on' : ''}`} aria-pressed={d.womenOnly} onClick={() => set('womenOnly')(!d.womenOnly)}>Women only: {d.womenOnly ? 'on' : 'off'}</button>}
        <label className="f">One line (optional)<input className="inp" maxLength={RULES.noteMax} value={d.note} placeholder="Can practise on weekends in West Delhi" onChange={(e) => set('note')(e.target.value)} /></label>
        <p className="sm mut">Everyone can read this line, even without an ID.</p>
        <Err>{error}</Err>
        <button type="button" className="bt p" onClick={post} disabled={busy}>{busy ? 'Posting…' : 'Post my plan'}</button>
      </div>
    </Dialog>
  );
}
function ReportSheet({ person, plan, chat, ctx }) {
  const { act, api, close, go } = ctx;
  const [withChat, setWithChat] = useState(false);
  const [error, setError] = useState('');
  const send = async (why) => {
    const r = await api(`safety/${why ? 'report' : 'block'}`, 'POST', { id: person.id, plan, why, includeChat: withChat });
    if (r.error) return setError(r.error.message);
    await act(why ? 'Reported and blocked' : 'Blocked');
    if (chat) go('/hybrid/chats');
    return undefined;
  };
  return (
    <Dialog label="Report or block" onClose={close}>
      <div className="b top">
        <h2>Report or block {person.name}</h2>
        <p>They are not told. After this, you don’t see each other again, here or in Connect.</p>
        {chat && <label className="ck"><input type="checkbox" checked={withChat} onChange={(e) => setWithChat(e.target.checked)} /><span>Show the club their messages in this chat</span></label>}
        {REPORT_REASONS.map((r) => <button key={r} type="button" className="bt" onClick={() => send(r)}>{r}</button>)}
        <Err>{error}</Err>
        <button type="button" className="bt t" onClick={() => send('')}>Only block</button>
        <p className="sm mut">In danger right now? Call 112.</p>
      </div>
    </Dialog>
  );
}
function Confirm({ title, text, yes, run, ctx }) {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const go = async () => { setBusy(true); const e = await run(); setBusy(false); if (e) setError(e); };
  return (
    <Dialog label={title} onClose={ctx.close}>
      <div className="b top"><h2>{title}</h2><p>{text}</p><Err>{error}</Err><button type="button" className="bt p" onClick={go} disabled={busy}>{yes}</button><button type="button" className="bt" onClick={ctx.close}>Keep it</button></div>
    </Dialog>
  );
}

// ---------- my plans, chats, my ID ----------

function Plans({ ctx }) {
  const { me, act, api, setSheet, go } = ctx;
  const [error, setError] = useState('');
  const decide = async (id, what) => {
    const r = await api(`requests/${id}/${what}`, 'POST', {});
    if (r.error) { setError(r.error.message); return ctx.reload(); }
    setError('');
    await act(what === 'accept' ? 'It’s a match' : 'Passed. They only see that the plan moved on.');
    if (r.chat) go(`/hybrid/chats/${r.chat}`);
    return undefined;
  };
  const call = (path, method, said) => async () => { const r = await api(path, method); if (r.error) return r.error.message; await act(said); return ''; };
  return (
    <div className="in sec stack">
      <h1>My plans</h1>
      <Err>{error}</Err>
      {me.plans.map((p) => {
        const a = p.waiting[0];
        return (
          <section className="stack" key={p.id}>
            <div className="row sp">
              <div><h2>{p.name}</h2><p className="mut">{p.when}. {p.cat}. {p.full ? 'Your plan is full' : p.needs}</p></div>
              <div className="row">{p.chat && <Link className="bt" href={`/hybrid/chats/${p.chat}`}>Chat</Link>}<button type="button" className="bt t" onClick={() => setSheet({ kind: 'confirm', title: 'Remove this plan?', text: 'People who asked get a polite message. This cannot be undone.', yes: 'Remove plan', run: call(`plans/${p.id}`, 'DELETE', 'Plan removed') })}>Remove plan</button></div>
            </div>
            {a ? (
              <>
                <p><b>{p.waiting.length} waiting for your answer</b></p>
                <article className="rev">
                  <Pic person={a.person} />
                  <div className="b">
                    <Name person={a.person} />
                    <p className="mut">{a.person.area}. {a.person.sessions ? `Joined ${a.person.sessions} ${a.person.sessions === 1 ? 'race or session' : 'races or sessions'} here` : 'New here'}</p>
                    <p className="quote">“{a.note}”</p>
                    <div className="row">
                      <button type="button" className="bt p" onClick={() => decide(a.id, 'accept')}>Accept</button>
                      <button type="button" className="bt" onClick={() => decide(a.id, 'decline')}>Not this time</button>
                      <button type="button" className="bt t" onClick={() => setSheet({ kind: 'person', person: a.person, plan: p.id })}>Full profile</button>
                    </div>
                  </div>
                </article>
              </>
            ) : <p className="mut">{p.full ? 'You have everyone you need. No new requests come in.' : 'No one waiting right now.'}</p>}
          </section>
        );
      })}
      {!me.plans.length && <><p>You have no plans yet.</p><div><Link className="bt p" href="/hybrid">Pick a race</Link></div></>}
      <section className="stack" style={{ marginTop: 20 }}>
        <h2>Requests I sent</h2>
        <div>
          {me.sent.map((q) => (
            <div className="lr" key={q.id}>
              <Pic person={q.person} />
              <span><b>{q.person?.name}, {q.name}</b><br /><span className="mut">{q.when}, {q.cat}. {{ accepted: 'Accepted. Chat is open.', pending: `Waiting. Closes by itself in ${RULES.requestDays} days.`, over: 'This plan has moved on.' }[q.st]}</span></span>
              {q.st === 'accepted' && <Link className="bt" href={`/hybrid/chats/${q.chat}`}>Chat</Link>}
              {q.st === 'pending' && <button type="button" className="bt t" onClick={async () => { const e = await call(`requests/${q.id}`, 'DELETE', 'Request taken back')(); if (e) setError(e); }}>Take back</button>}
            </div>
          ))}
          {!me.sent.length && <p className="mut">Nothing sent yet.</p>}
        </div>
      </section>
    </div>
  );
}
const Chats = ({ me }) => (
  <div className="in sec stack">
    <h1>Chats</h1>
    <div>
      {me.chats.map((c) => <Link key={c.id} className="lr" href={`/hybrid/chats/${c.id}`}><Pic src={c.photo} /><span><b>{c.names.join(', ')}</b><br /><span className="mut">{c.name}, {c.when}</span></span>{c.unread && <span className="dot" role="img" aria-label="New messages" />}</Link>)}
      {!me.chats.length && <p className="mut">A chat opens after someone accepts you, or you accept them.</p>}
    </div>
  </div>
);
export function Chat({ id, ctx }) {
  const { api, act, setSheet, go } = ctx;
  const [c, setC] = useState(null);
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const end = useRef(null);
  const load = useCallback(async () => {
    const r = await api(`chats/${id}`);
    if (r.error) { setError(r.error.message); if (r.error.code === 'NOT_FOUND') setC(false); } else { setC(r.chat); setError(''); }
  }, [api, id]);
  useEffect(() => {
    load();
    const t = setInterval(() => { if (!document.hidden) load(); }, CHAT_POLL_MS);
    return () => clearInterval(t);
  }, [load]);
  const count = c ? c.messages.length : 0;
  const seen = useRef(0);
  useEffect(() => { if (seen.current && count > seen.current) end.current?.scrollIntoView({ block: 'nearest' }); seen.current = count; }, [count]);
  if (!c) return <div className="in sec stack"><h1>Chat</h1>{c === false || error ? <p role="alert">{error}</p> : <p className="mut">Loading…</p>}<div><Link className="bt" href="/hybrid/chats">All chats</Link></div></div>;
  const say = async (t) => {
    if (!t.trim() || busy) return;
    setBusy(true);
    const r = await api(`chats/${id}/messages`, 'POST', { text: t });
    setBusy(false);
    if (r.error) return setError(r.error.message);
    setText('');
    return load();
  };
  const mineReq = ctx.me?.sent?.find((q) => q.chat === id);
  return (
    <div className="in sec">
      <div className="chat">
        <div className="row sp"><Link className="bt t" href="/hybrid/chats">All chats</Link>
          {mineReq && <button type="button" className="bt t" onClick={() => setSheet({ kind: 'confirm', title: 'Leave this plan?', text: 'The poster is told and your place opens again.', yes: 'Leave', run: async () => { const r = await api(`requests/${mineReq.id}`, 'DELETE'); if (r.error) return r.error.message; await act('You left the plan'); go('/hybrid/chats'); return ''; } })}>Leave</button>}
        </div>
        <div>
          <h2>{c.people.map((p) => p.name).join(', ') || 'No one else here'}</h2>
          <div className="row">{c.people.filter((p) => !p.club).map((p) => <button key={p.id} type="button" className="bt t sm" onClick={() => setSheet({ kind: 'person', person: p, plan: id, chat: true })}>{p.name}: profile, report or block</button>)}</div>
        </div>
        <div className="facts">
          <div><span>Race</span><b>{c.name}</b></div>
          <div><span>When</span><b>{c.when}</b></div>
          <div><span>Where</span><b>{c.venue || c.city}</b></div>
          <div><span>Category</span><b>{c.cat}</b></div>
          {c.target && <div><span>Target</span><b>{c.target}</b></div>}
        </div>
        <div className="msg sys">Only the race details are shared here. Your number, email and Instagram stay private unless you type them yourself. {SAFETY_LINE}</div>
        {c.messages.map((m) => <div key={m.id} className={`msg ${m.system ? 'sys' : m.mine ? 'me' : ''}`}>{!m.mine && !m.system && c.people.length > 1 && <><b>{m.name}</b><br /></>}{m.text}</div>)}
        <div ref={end} />
        <Err>{error}</Err>
        {c.writable ? (
          <>
            {!count && <div className="chips">{['Which day can you practise?', 'What is your 5 km time?'].map((t) => <button key={t} type="button" className="bt" onClick={() => say(t)}>{t}</button>)}</div>}
            <form className="say" onSubmit={(e) => { e.preventDefault(); say(text); }}>
              <input className="inp" aria-label="Message" placeholder="Write a message" maxLength={RULES.messageMax} value={text} onChange={(e) => setText(e.target.value)} />
              <button type="submit" className="bt p" disabled={busy}>Send</button>
            </form>
          </>
        ) : <p className="mut">This chat is closed. It is deleted within {RULES.chatKeepDays} days.</p>}
      </div>
    </div>
  );
}

const MyCard = ({ id }) => <div className="card" style={{ maxWidth: 340 }}><Pic person={{ name: id.name, photos: id.photos }} /><div className="b"><Name person={{ name: id.name, age: id.age, tick: id.st === 'approved' }} /><p className="mut">{id.area}</p><p className="mut sm">{id.no}</p></div></div>;
function MyId({ calendar, ctx }) {
  const { me, act, api, setSheet } = ctx;
  const { id } = me;
  const [error, setError] = useState('');
  const run = async (path, method, body, said) => { const r = await api(path, method, body); if (r.error) setError(r.error.message); else await act(said); };
  const save = async () => {
    const r = await api('export');
    if (r.error) return setError(r.error.message);
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(r, null, 2)], { type: 'application/json' }));
    a.download = 'my-chase-id.json';
    a.click();
    return setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };
  const favs = id.favourites;
  return (
    <div className="in sec cols">
      <MyCard id={id} />
      <div className="stack" style={{ alignContent: 'start' }}>
        <h1>My ID</h1>
        <div className="facts">
          <div><span>Club approval</span><b>Approved</b></div>
          <div><span>Blue tick</span><b>Verified</b></div>
          <div><span>Races or sessions here</span><b>{id.sessions}{id.regular ? ', club regular' : ''}</b></div>
          <div><span>Use this ID in Connect</span><button type="button" className={`bt ${id.connectOn ? 'on' : ''}`} aria-pressed={id.connectOn} onClick={() => run('id/connect', 'POST', { on: !id.connectOn }, id.connectOn ? 'Connect is off' : 'Connect is on')}>{id.connectOn ? 'On' : 'Off'}</button></div>
        </div>
        {id.connectOn && <p><Link href="/connect" style={{ textDecoration: 'underline' }}>Open Connect</Link></p>}
        <Err>{error}</Err>
        <b>My races, shown first</b>
        <div className="chips">{calendar.series.map((s) => { const on = favs.includes(s.slug); return <button key={s.slug} type="button" className={`bt ${on ? 'on' : ''}`} aria-pressed={on} onClick={() => run('id', 'PATCH', { favourites: on ? favs.filter((x) => x !== s.slug) : [...favs, s.slug] }, 'Saved')}>{s.name}</button>; })}</div>
        <h2>What each mark means</h2>
        <p className="nm"><Tick /><span><b>Blue tick:</b> a live selfie matched the photos. Everyone inside has it.</span></p>
        <p><b>Club regular:</b> joined {RULES.regularAt} or more races or sessions here, confirmed by the club. Regulars show up first.</p>
        <p className="mut">Connect stays off until you turn it on. Race partners never see that you use it.</p>
        {id.blocked.length > 0 && <div><b>Blocked</b>{id.blocked.map((b) => <div className="lr" key={b.id}><span>{b.name}</span><button type="button" className="bt t" onClick={() => run('safety/unblock', 'POST', { id: b.id }, 'Unblocked')}>Unblock</button></div>)}</div>}
        <div className="row">
          <Link className="bt" href="/hybrid/id">Change photos</Link>
          <button type="button" className="bt" onClick={save}>Download my data</button>
          <DeleteId ctx={ctx} setSheet={setSheet} />
        </div>
      </div>
    </div>
  );
}
const DeleteId = ({ ctx }) => (
  <button type="button" className="bt t" onClick={() => ctx.setSheet({ kind: 'confirm', title: 'Delete my ID?', text: 'This removes your ID, photos, plans, requests and the chats of your own plans for good. Your club account and run registrations stay.', yes: 'Delete for good', run: async () => { const r = await ctx.api('id', 'DELETE'); if (r.error) return r.error.message; await ctx.act('Your ID is deleted'); ctx.go('/hybrid'); return ''; } })}>Delete my ID</button>
);
function Waiting({ id, ctx }) {
  const stopped = ['suspended', 'rejected'].includes(id.st);
  const asks = id.st === 'needs_photos';
  return (
    <div className="in sec cols" style={{ alignItems: 'center' }}>
      <MyCard id={id} />
      <div className="stack">
        <h1>{stopped ? 'This ID is not active' : asks ? 'New photos, please' : id.st === 'draft' ? 'Almost there' : 'Checking your ID'}</h1>
        <p>{stopped ? `${id.st === 'rejected' ? 'The club did not accept this ID' : 'The club has suspended this ID'}${id.reason ? `: ${id.reason}` : '.'} Message the club on WhatsApp if you think this is a mistake.`
          : asks ? `${id.reason} Add your photos and selfie, then send again.`
            : id.st === 'draft' ? 'Your ID is saved. Finish the last steps and send it for approval.'
              : 'The club team is looking at your ID. This usually takes about an hour, longer at night. We email you when it is done. You can look at the races while you wait.'}</p>
        <div className="row">{asks || id.st === 'draft' ? <Link className="bt p" href="/hybrid/id">{asks ? 'Change photos' : 'Finish my ID'}</Link> : <Link className="bt p" href="/hybrid">See the races</Link>}<DeleteId ctx={ctx} /></div>
      </div>
    </div>
  );
}

// ---------- the page ----------

export default function RacePage({ view, calendar }) {
  const { user, token, loading, isAdmin } = useAuth();
  const api = useRaceApi();
  const router = useRouter();
  const [me, setMe] = useState(null);
  const [error, setError] = useState('');
  const [sheet, setSheet] = useState(null);
  const [login, setLogin] = useState(null);
  const [toast, setToast] = useState('');
  const [tick, setTick] = useState(0);
  const go = useCallback((path) => router.push(path), [router]);

  const reload = useCallback(async () => {
    const r = await api('me');
    if (r.error) return setError(r.error.message);
    kept = { token, me: r };
    setError('');
    return setMe(r);
  }, [api, token]);
  useEffect(() => {
    if (loading) return undefined;
    setMe(kept.token === token ? kept.me : null);
    reload();
    const t = setInterval(() => { if (!document.hidden && token) reload(); }, POLL_MS);
    return () => clearInterval(t);
  }, [loading, token, reload]);
  useEffect(() => { if (!toast) return undefined; const t = setTimeout(() => setToast(''), 3400); return () => clearTimeout(t); }, [toast]);

  const id = me?.id || null;
  const inn = id?.st === 'approved';
  // Approved while this page is open: go back to the race they came from.
  const was = useRef(null);
  useEffect(() => {
    if (was.current?.st === 'pending' && id?.st === 'approved') { setToast('Approved. You’re in.'); go(was.current.want || '/hybrid'); }
    was.current = id;
  }, [id, go]);

  const start = () => go('/hybrid/id');
  const need = (fn, want) => {
    if (inn) return fn();
    try { sessionStorage.setItem(WANT, want); } catch { /* storage blocked */ }
    return setSheet({ kind: isAdmin ? 'admin' : id?.st === 'pending' ? 'waiting' : 'needid' });
  };
  const close = useCallback(() => setSheet(null), []);
  const act = async (said) => { setSheet(null); setToast(said); setTick((n) => n + 1); await reload(); };
  const ctx = { api, me, need, setSheet, close, act, go, reload, tick };

  const own = ['plans', 'chats', 'chat', 'me', 'id'].includes(view.page);
  const ready = !loading && Boolean(me);
  let body;
  if (view.page === 'wall') body = <Wall calendar={calendar} id={id} start={start} signIn={setLogin} guest={!user} />;
  else if (view.page === 'series') body = <Series calendar={calendar} slug={view.series} />;
  else if (view.page === 'race') body = <Race key={view.race} calendar={calendar} slug={view.race} ctx={ctx} />;
  else if (!ready) body = <div className="in sec">{error ? <p role="alert">{error} <button type="button" className="bt" onClick={reload}>Try again</button></p> : <p className="mut">Loading…</p>}</div>;
  else if (isAdmin && view.page === 'chat') body = <Chat id={view.id} ctx={ctx} />;
  else if (isAdmin) body = <div className="in sec stack"><h1>Club admin</h1><p>IDs, reports, races and photos are in the admin portal.</p><div><Link className="bt p" href="/admin#hybrid">Open the admin portal</Link></div></div>;
  else if (view.page === 'id' && (!id || ['draft', 'needs_photos', 'approved'].includes(id.st))) body = <div className="in sec stack"><h1>Your Chase ID</h1>{!login && <IdWizard me={id} user={user} prefill={me.prefill} series={calendar.series} api={api} reload={reload} onSignIn={setLogin} onClose={() => go(id && id.st !== 'draft' ? '/hybrid/me' : '/hybrid')} />}</div>;
  else if (!id) body = <div className="in sec stack"><h1>Make your Chase ID</h1><p>Two photos and a selfie. One ID works for Hybrid and Connect.</p><div className="row"><button type="button" className="bt p" onClick={start}>Create my Chase ID</button>{!user && <button type="button" className="bt" onClick={() => setLogin('login')}>I have an ID</button>}</div></div>;
  else if (!inn) body = <Waiting id={id} ctx={ctx} />;
  else if (view.page === 'plans') body = <Plans ctx={ctx} />;
  else if (view.page === 'chats') body = <Chats me={me} />;
  else if (view.page === 'chat') body = <Chat id={view.id} ctx={ctx} />;
  else body = <MyId calendar={calendar} ctx={ctx} />;

  const tabs = [['/hybrid', 'Races', ['wall', 'series', 'race'], 0], ...(inn ? [['/hybrid/plans', 'My plans', ['plans'], me.waiting], ['/hybrid/chats', 'Chats', ['chats', 'chat'], me.unread]] : []), ['/hybrid/me', 'My ID', ['me', 'id'], 0]];
  const note = me?.notes?.[0];
  const K = sheet?.kind;
  return (
    <>
      {login && <LoginPortal start={login} onComplete={() => setLogin(null)} onCancel={() => setLogin(null)} />}
      <Navbar onOpenLogin={() => setLogin('register')} />
      {id && <nav className="rh-tabs" aria-label="Hybrid"><div className="in">{tabs.map(([href, label, pages, n]) => <Link key={href} href={href} className={pages.includes(view.page) ? 'on' : ''} aria-current={pages.includes(view.page) ? 'page' : undefined}>{label}{n > 0 && <i aria-label={`${n} new`}>{n}</i>}</Link>)}</div></nav>}
      <main className="rh" aria-busy={own && !ready && !error}>
        {note && <div className="in" style={{ paddingTop: 14 }}><div className="note" role="status"><Link href={note.path} style={{ minWidth: 0 }}>{note.text}</Link><button type="button" className="bt t" onClick={async () => { await api('id/seen', 'POST', {}); reload(); }}>OK</button></div></div>}
        {body}
      </main>
      {K === 'view' && <ViewSheet {...sheet} ctx={ctx} />}
      {K === 'person' && <PersonSheet {...sheet} ctx={ctx} />}
      {K === 'plan' && <PlanSheet {...sheet} ctx={ctx} />}
      {K === 'report' && <ReportSheet {...sheet} ctx={ctx} />}
      {K === 'confirm' && <Confirm {...sheet} ctx={ctx} />}
      {K === 'needid' && <Dialog label="Make your Chase ID first" onClose={close}><div className="b top"><h2>Make your Chase ID first</h2><p>Looking is open to everyone. To join someone or post a plan, you need an ID, so everyone knows who they are meeting.</p><button type="button" className="bt p" onClick={() => { close(); start(); }}>{id ? 'Finish my Chase ID' : 'Create my Chase ID'}</button></div></Dialog>}
      {K === 'waiting' && <Dialog label="Almost there" onClose={close}><div className="b top"><h2>Almost there</h2><p>Your ID is still being checked. You can join and post as soon as it’s approved.</p><button type="button" className="bt p" onClick={() => { close(); go('/hybrid/me'); }}>See my ID</button></div></Dialog>}
      {K === 'admin' && <Dialog label="Club admin" onClose={close}><div className="b top"><h2>You are Club Admin</h2><p>Post club sessions and manage plans from the admin portal. To join a plan, use a member account.</p><button type="button" className="bt p" onClick={() => { close(); go('/admin#hybrid'); }}>Open the admin portal</button></div></Dialog>}
      <div className="rh-toast" role="status">{toast}</div>
      <Footer />
    </>
  );
}
