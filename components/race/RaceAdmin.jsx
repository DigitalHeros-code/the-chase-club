'use client';

// Admin portal → Hybrid: Chase IDs, reports, race updates, the race list,
// cover photos, plans and club sessions, attendance and the log.
import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Dumbbell } from 'lucide-react';
import '../../app/hybrid/race.css';
import OldHybridAdmin from '../hybrid/HybridAdmin';
import { useAuth } from '../../context/AuthContext';
import { shrinkImage } from '../../lib/shrinkImage';
import { TARGETS, whenText } from '../../lib/race';
import { Cover, Err, Name, Pic, useRaceApi } from './ui';

const at = (iso) => (iso ? new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata' }) : '');
const LIVE = { front: 'Straight', left: 'Turn left', right: 'Turn right', blink: 'Blink', smile: 'Smile', mouth: 'Mouth open' };
const FIELD = { dates: 'New dates', venue: 'New venue', cancelled: 'Cancelled', added: 'New race', missing: 'Missing from the feed' };
const show = (v) => (Array.isArray(v) ? whenText(...v) : v || 'none');

function Fold({ title, count, open = false, children }) {
  return <details open={open}><summary style={{ fontSize: 18 }}>{title}{count !== undefined ? ` (${count})` : ''}</summary><div className="stack" style={{ paddingTop: 8 }}>{children}</div></details>;
}
/** A button that first asks for a reason. */
function WithReason({ label, hint, run, quiet, needed = true }) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  if (!open) return <button type="button" className={`bt ${quiet ? 't' : ''}`} onClick={() => setOpen(true)}>{label}</button>;
  return (
    <span className="row" style={{ width: '100%' }}>
      <input className="inp" style={{ flex: 1, minWidth: 160 }} autoFocus maxLength={200} placeholder={hint} aria-label={hint} value={text} onChange={(e) => setText(e.target.value)} />
      <button type="button" className="bt p" disabled={needed && !text.trim()} onClick={() => run(text)}>{label}</button>
      <button type="button" className="bt t" onClick={() => setOpen(false)}>Cancel</button>
    </span>
  );
}

function IdCheck({ p, act }) {
  const checks = [['18 or older', p.age >= 18, `${p.age} years`], ['Live moves done on camera', p.live, p.live ? 'Yes' : 'One picture only'], ...p.flags.map((f) => [f, false, 'Check'])];
  return (
    <article className="card">
      <div className="b">
        <Name person={p} />
        <p className="mut">{p.area}. {p.raceAs === 'women' ? 'Women’s' : 'Men’s'} category. {p.no}. Sent {at(p.submittedAt)}</p>
        <div className="cmp">
          {p.photos.map((src, i) => <div key={src}><a href={src} target="_blank" rel="noopener noreferrer" aria-label={`Open photo ${i + 1} in full size`}><Pic src={src} /></a><span className="sm mut">Photo {i + 1}</span></div>)}
          {p.frames.map((f) => <div key={f.step}><Pic src={f.image} /><span className="sm mut">Selfie: {LIVE[f.step] || f.step}</span></div>)}
        </div>
        <div className="facts">{checks.map(([t, good, v]) => <div key={t}><span>{t}</span><b className={good ? '' : 'err'}>{v}</b></div>)}</div>
        <p className="sm mut">Approve only if the selfie is the same person as both photos. The selfie is deleted once you decide.</p>
        <div className="row">
          <button type="button" className="bt p" onClick={() => act({ action: 'approve', id: p.id })}>Approve</button>
          <WithReason label="Ask for new photos" hint="What should they change?" run={(reason) => act({ action: 'photos', id: p.id, reason })} />
          <WithReason quiet label="Reject" hint="Reason (they can read it)" run={(reason) => act({ action: 'reject', id: p.id, reason })} />
        </div>
      </div>
    </article>
  );
}

const catsText = (cats) => (cats || []).map((c) => `${c.name} | ${c.teamSize}`).join('\n');
function RaceForm({ race, series, act, done }) {
  const list = series.filter((s) => s.slug !== 'train');
  const [f, setF] = useState({ slug: race?.slug || '', series: race?.series || list[0].slug, title: race?.title || '', city: race?.city || '', region: race?.region || 'india', venue: race?.venue || '', startDate: race?.startDate || '', endDate: race?.endDate || '', note: race?.note || '', officialUrl: race?.officialUrl || '', status: race?.status || 'live', locked: (race?.lockedFields || []).includes('all'), categories: catsText(race?.categories) });
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }));
  const input = (k, label, extra = {}) => <label className="f">{label}<input className="inp" value={f[k]} onChange={set(k)} {...extra} /></label>;
  return (
    <form className="stack quote" onSubmit={async (e) => { e.preventDefault(); if (await act({ action: 'race', ...f })) done(); }}>
      <div className="grid2">
        <label className="f">Series<select className="inp" value={f.series} onChange={set('series')} disabled={Boolean(race)}>{list.map((s) => <option key={s.slug} value={s.slug}>{s.name}</option>)}</select></label>
        {input('city', 'City', { required: true })}
        <label className="f">Where<select className="inp" value={f.region} onChange={set('region')}><option value="india">India</option><option value="abroad">Abroad</option></select></label>
        {input('startDate', 'First day', { type: 'date', required: true })}
        {input('endDate', 'Last day', { type: 'date' })}
        <label className="f">Status<select className="inp" value={f.status} onChange={set('status')}><option value="live">Live</option><option value="paused">New plans paused</option><option value="cancelled">Cancelled</option><option value="hidden">Hidden</option></select></label>
      </div>
      {input('title', 'Full name (optional)')}
      {input('venue', 'Venue')}
      {input('note', 'Ticket note')}
      <label className="f">Categories, only if different from the series (one per line: name | people)<textarea className="inp" rows={3} value={f.categories} onChange={set('categories')} placeholder={'Doubles Mixed | 2'} /></label>
      <label className="ck"><input type="checkbox" checked={f.locked} onChange={set('locked')} /><span>Lock this race, so the nightly check never changes it</span></label>
      <p className="sm mut">New dates are emailed to everyone with a plan for this race.</p>
      <div className="row"><button type="submit" className="bt p">Save race</button><button type="button" className="bt t" onClick={done}>Cancel</button></div>
    </form>
  );
}
function SeriesForm({ act, done }) {
  const [f, setF] = useState({ name: '', summary: '', officialUrl: '', stations: '', categories: 'Solo | 1\nDoubles | 2' });
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }));
  return (
    <form className="stack quote" onSubmit={async (e) => { e.preventDefault(); if (await act({ action: 'series', ...f })) done(); }}>
      <label className="f">Name<input className="inp" required value={f.name} onChange={set('name')} /></label>
      <label className="f">One line about it<input className="inp" value={f.summary} onChange={set('summary')} /></label>
      <label className="f">Official site (https)<input className="inp" type="url" value={f.officialUrl} onChange={set('officialUrl')} /></label>
      <label className="f">What you do, one per line<textarea className="inp" rows={3} value={f.stations} onChange={set('stations')} /></label>
      <label className="f">Categories, one per line: name | people<textarea className="inp" rows={3} required value={f.categories} onChange={set('categories')} /></label>
      <div className="row"><button type="submit" className="bt p">Add series</button><button type="button" className="bt t" onClick={done}>Cancel</button></div>
    </form>
  );
}
function SessionForm({ api, reload, setError, done }) {
  const [f, setF] = useState({ title: '', cat: 'practice', date: '', places: 20, note: '', target: TARGETS[0] });
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }));
  const post = async (e) => {
    e.preventDefault();
    const r = await api('plans', 'POST', { ...f, race: 'train', places: Number(f.places) });
    if (r.error) return setError(r.error.message);
    await reload();
    return done();
  };
  return (
    <form className="stack quote" onSubmit={post}>
      <label className="f">Title<input className="inp" required maxLength={60} value={f.title} onChange={set('title')} placeholder="Sled and wall ball practice" /></label>
      <div className="grid2">
        <label className="f">What it is<select className="inp" value={f.cat} onChange={set('cat')}><option value="gym">Gym session</option><option value="run">Running session</option><option value="practice">Race practice</option></select></label>
        <label className="f">Date<input className="inp" type="date" required value={f.date} onChange={set('date')} /></label>
        <label className="f">Places<input className="inp" type="number" min={1} max={500} value={f.places} onChange={set('places')} /></label>
      </div>
      <label className="f">One line, with the place and time<input className="inp" maxLength={140} value={f.note} onChange={set('note')} /></label>
      <p className="sm mut">Anyone with an approved ID can join straight away, and lands in the session chat.</p>
      <div className="row"><button type="submit" className="bt p">Post session</button><button type="button" className="bt t" onClick={done}>Cancel</button></div>
    </form>
  );
}
function CoverForm({ s, act, token, setError }) {
  const [credit, setCredit] = useState(s.cover?.credit || '');
  const [licence, setLicence] = useState(s.cover?.licence || '');
  const [busy, setBusy] = useState(false);
  const pick = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!licence.trim()) return setError('First write why you may use this photo, for example "Own photo, runner agreed" or "CC BY 4.0".');
    setBusy(true);
    try {
      const dataUrl = await shrinkImage(file, { maxEdge: 1600 });
      const r = await fetch('/api/posters', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }, body: JSON.stringify({ dataUrl }) }).then((x) => x.json());
      if (r.success) await act({ action: 'cover', series: s.slug, url: r.posterUrl, credit, licence });
      else setError(r.error);
    } catch (err) { setError(err.message); }
    return setBusy(false);
  };
  return (
    <div className="card">
      <div className="pic" style={{ aspectRatio: '16 / 10' }}><Cover series={s} bare /></div>
      <div className="b">
        <b>{s.name}</b>
        <label className="f sm">Photo by<input className="inp" value={credit} onChange={(e) => setCredit(e.target.value)} /></label>
        <label className="f sm">Licence or permission<input className="inp" value={licence} onChange={(e) => setLicence(e.target.value)} placeholder="Own photo, runner agreed" /></label>
        <label className="bt" style={{ position: 'relative' }}>{busy ? 'Uploading…' : s.cover ? 'Change photo' : 'Add photo'}<input type="file" accept="image/*" style={{ position: 'absolute', inset: 0, opacity: 0, width: '100%' }} onChange={pick} disabled={busy} aria-label={`Photo for ${s.name}`} /></label>
        {s.cover && <button type="button" className="bt t" onClick={() => act({ action: 'cover', series: s.slug })}>Back to the drawing</button>}
      </div>
    </div>
  );
}

const POLL_MS = 20000;
// Photo links are signed afresh on every read; that alone is not news.
const gist = (r) => JSON.stringify(r).replace(/\?t=[^"]*/g, '');

/** onCount(n): IDs, reports and race changes waiting for Club Admin. */
export default function RaceAdmin({ onCount }) {
  const { token } = useAuth();
  const api = useRaceApi();
  const [d, setD] = useState(null);
  const [error, setError] = useState('');
  const [off, setOff] = useState(false);
  const [form, setForm] = useState(null); // null | 'race' | 'series' | 'session' | race slug
  const [find, setFind] = useState('');
  const shown = useRef('');
  // quiet: a background check, which must not put an error over the page
  const reload = useCallback(async (quiet) => {
    const r = await api('admin');
    if (r.error) {
      if (quiet !== true) { setOff(r.error.code === 'OFF'); setError(r.error.message); }
      return;
    }
    if (quiet !== true) setError('');
    if (gist(r) === shown.current) return;
    shown.current = gist(r);
    setD(r);
  }, [api]);
  // New IDs and reports appear by themselves while the page is open.
  useEffect(() => {
    reload();
    const check = () => { if (!document.hidden) reload(true); };
    const t = setInterval(check, POLL_MS);
    document.addEventListener('visibilitychange', check);
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', check); };
  }, [reload]);
  const count = d ? d.queue.length + d.reports.length + d.changes.filter((c) => c.state === 'waiting').length : 0;
  useEffect(() => { onCount?.(count); }, [count, onCount]);
  // The emails link to /admin#hybrid, but the portal loads after the browser
  // has already looked for that spot, so go there once the list is in.
  const loaded = Boolean(d);
  useEffect(() => {
    if (loaded && window.location.hash === '#hybrid') document.getElementById('hybrid')?.scrollIntoView();
  }, [loaded]);
  const act = async (body) => {
    const r = await api('admin', 'POST', body);
    if (r.error) { setError(r.error.message); return false; }
    await reload();
    return true;
  };
  if (off) return <OldHybridAdmin />;
  const waiting = d?.changes.filter((c) => c.state === 'waiting') || [];
  const raceName = (slug) => d.races.find((r) => r.slug === slug)?.name || slug;
  const people = d?.people.filter((p) => !find || `${p.name} ${p.no} ${p.email}`.toLowerCase().includes(find.toLowerCase())) || [];
  return (
    <section className="admin-card neu-card" id="hybrid">
      <div className="card-title-row"><div className="badge-ink badge-accent"><Dumbbell size={17} /></div><h2>Hybrid</h2></div>
      <Err>{error && <span className="ticket-error">{error} <button type="button" className="tc-link" onClick={() => reload()}>Reload</button></span>}</Err>
      {!d ? <p className="card-hint">Loading…</p> : (
        <div className="rh adm">
          <div className="stack">
            <h3>{d.queue.length} {d.queue.length === 1 ? 'ID' : 'IDs'} to check</h3>
            {d.queue.map((p) => <IdCheck key={p.id} p={p} act={act} />)}
            {!d.queue.length && <p className="mut">All done.</p>}
            {d.toMail > 0 && <div className="note"><span>{d.toMail} {d.toMail === 1 ? 'person has' : 'people have'} an ID from the earlier page and must add two photos and a selfie.</span><button type="button" className="bt" onClick={() => act({ action: 'mailMoved' })}>Email them</button></div>}
          </div>
          <div className="stack">
            <h3>{d.reports.length} open {d.reports.length === 1 ? 'report' : 'reports'}</h3>
            {d.reports.map((r) => (
              <div className="quote stack" key={r.id}>
                <p><b>{r.name}</b>: {r.why}{r.plan ? `. ${r.plan}` : ''}<br /><span className="mut">From {r.byName}, {at(r.at)}. {r.total} in total about this person.</span></p>
                {r.messages?.length > 0 && <Fold title="Messages they shared" count={r.messages.length}>{r.messages.map((m, i) => <p key={i} className="quote">{m}</p>)}</Fold>}
                <div className="row">{!['suspended', 'gone'].includes(r.st) && <WithReason label="Suspend ID" hint="Reason" run={(reason) => act({ action: 'suspend', id: r.about, reason })} />}<button type="button" className="bt t" onClick={() => act({ action: 'dismiss', id: r.id })}>Dismiss</button></div>
              </div>
            ))}
          </div>
          <div className="stack">
            <h3>Race updates</h3>
            <p className="mut">{d.runs.length ? `Last check: ${d.runs[0].series}, ${at(d.runs[0].at)}. ${d.runs[0].error ? `Stopped: it ${d.runs[0].error}. Nothing was changed.` : `${d.runs[0].added} added, ${d.runs[0].changed} changed, ${d.runs[0].waiting} waiting.`}` : 'No platform feed is connected yet, so dates are edited by hand below. Every Monday you get a reminder to check the official sites.'}</p>
            {waiting.map((c) => <div className="quote stack" key={c.id}><p><b>{FIELD[c.field]}: {raceName(c.race)}</b><br /><span className="mut">{c.field === 'missing' || c.field === 'cancelled' ? c.why : `${show(c.oldValue)} to ${show(c.newValue)}. ${c.why}.`}</span></p><div className="row"><button type="button" className="bt p" onClick={() => act({ action: 'change', id: c.id, do: 'approve' })}>{['missing', 'cancelled'].includes(c.field) ? 'Mark as cancelled' : 'Use the new one'}</button><button type="button" className="bt" onClick={() => act({ action: 'change', id: c.id, do: 'dismiss' })}>Keep as it is</button></div></div>)}
            {d.changes.some((c) => c.state !== 'waiting') && <Fold title="Earlier changes">{d.changes.filter((c) => c.state !== 'waiting').map((c) => <div className="lr" key={c.id}><span><b>{raceName(c.race)}</b><br /><span className="mut">{FIELD[c.field]}: {show(c.newValue)}. {at(c.at)}, {c.state}</span></span>{c.state === 'live' && <button type="button" className="bt" onClick={() => act({ action: 'change', id: c.id, do: 'undo' })}>Undo</button>}</div>)}</Fold>}
          </div>
          <Fold title="Races" count={d.races.length}>
            <div className="row"><button type="button" className="bt" onClick={() => setForm('race')}>Add a race</button><button type="button" className="bt" onClick={() => setForm('series')}>Add a new series</button></div>
            {form === 'race' && <RaceForm series={d.series} act={act} done={() => setForm(null)} />}
            {form === 'series' && <SeriesForm act={act} done={() => setForm(null)} />}
            {d.races.map((r) => <React.Fragment key={r.slug}><div className="lr"><span><b>{r.name}</b><br /><span className="mut">{r.when}{r.status !== 'live' ? `. ${r.status}` : ''}{r.lockedFields.length ? '. Locked' : ''}. Checked {whenText(r.lastChecked)}</span></span><button type="button" className="bt" onClick={() => setForm(form === r.slug ? null : r.slug)}>Edit</button></div>{form === r.slug && <RaceForm race={r} series={d.series} act={act} done={() => setForm(null)} />}</React.Fragment>)}
          </Fold>
          <Fold title="Race photos">
            <p className="mut">Use only photos you may use: the organiser’s with written permission, members’ own with their consent, or openly licensed ones. The credit is shown on the photo.</p>
            <div className="ppl">{d.series.map((s) => <CoverForm key={s.slug} s={s} act={act} token={token} setError={setError} />)}</div>
          </Fold>
          <Fold title="Plans and club sessions" count={d.plans.length}>
            <div><button type="button" className="bt" onClick={() => setForm('session')}>Post a club session</button></div>
            {form === 'session' && <SessionForm api={api} reload={reload} setError={setError} done={() => setForm(null)} />}
            {d.plans.map((p) => <div className="lr" key={p.id}><span><b>{p.title || p.name}, {p.cat}</b><br /><span className="mut">{p.host}. {p.joined} of {p.places} in.{p.note ? ` “${p.note}”` : ''}</span></span>{p.club && p.joined > 0 && <Link className="bt" href={`/hybrid/chats/${p.id}`}>Chat</Link>}<button type="button" className="bt t" onClick={() => act({ action: 'takedown', id: p.id })}>Take down</button></div>)}
          </Fold>
          <Fold title="Who took part" count={d.attendance.length}>
            <p className="mut">Three confirmed races or sessions make someone a “Club regular”.</p>
            {d.attendance.map((x) => <div key={x.plan} className="quote"><b>{x.name}, {x.when}</b><div className="chips" style={{ marginTop: 8 }}>{x.people.map((p) => <button key={p.id} type="button" className={`bt ${p.done ? 'on' : ''}`} aria-pressed={p.done} onClick={() => act({ action: 'attend', id: p.id, plan: x.plan })}>{p.name}{p.done ? ': took part' : ''}</button>)}</div></div>)}
          </Fold>
          <Fold title="All Chase IDs" count={d.people.length}>
            <input className="inp" type="search" aria-label="Find a person" placeholder="Name, number or email" value={find} onChange={(e) => setFind(e.target.value)} />
            {people.slice(0, 60).map((p) => (
              <div className="lr" key={p.id} style={{ flexWrap: 'wrap' }}>
                <Pic src={p.photos[0]} />
                <span><b>{p.name}{p.age ? `, ${p.age}` : ''}</b> {p.no}<br /><span className="mut">{p.st.replace('_', ' ')}{p.reason ? `: ${p.reason}` : ''}. {p.email}. {p.sessions} confirmed</span></span>
                {p.st === 'approved' && <button type="button" className="bt" onClick={() => act({ action: 'attend', id: p.id })}>Came today</button>}
                {p.st === 'suspended' ? <button type="button" className="bt" onClick={() => act({ action: 'restore', id: p.id })}>Restore</button> : p.st === 'rejected' ? <button type="button" className="bt" onClick={() => act({ action: 'reopen', id: p.id })}>Reopen</button> : <WithReason quiet label="Suspend" hint="Reason" run={(reason) => act({ action: 'suspend', id: p.id, reason })} />}
              </div>
            ))}
          </Fold>
          <Fold title="Log">{d.log.map((l, i) => <p key={i} className="sm mut">{at(l.at)}: {l.action} {l.target}{l.reason ? `, ${l.reason}` : ''}</p>)}</Fold>
        </div>
      )}
    </section>
  );
}
