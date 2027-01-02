// Hybrid race partners, server side: Chase IDs, plans, requests, reports and
// the race calendar, plus what each viewer may see of them. The privacy rules
// live here, not in the page:
//   - visitors and people without an approved ID get no name, photo, age,
//     area or host id with a plan;
//   - nobody ever gets another member's email, phone or birth date;
//   - selfie stills are seen only by Club Admin and go once a decision is made.
//
// Everything sits in one collection, changed under one lock, so an accept is
// always a single step. Chat messages have their own key per plan.
import crypto from 'crypto';
import base from './races.json';
import { loadCollection, saveCollection, loadBlob, saveBlob, deleteBlob, withLock } from './store';
import { deletePhoto, photoUrl } from './connectStore';
import { keyedHash } from './session';
import { sendNotice } from './mailer';
import {
  RULES, TRAIN, TRAIN_SERIES, todayIST, daysUntil, addDays, ageOn, whenText, barFor, needText, kindOf
} from './race';

// The switch: set HYBRID_V2=off to bring the earlier Hybrid page back.
export const hybridV2 = () => process.env.HYBRID_V2 !== 'off';

const KEY = 'hybrid-races';
const DAY = 864e5;
export const CLUB = 'club';
export const newId = (prefix) => `${prefix}-${crypto.randomBytes(9).toString('base64url')}`;
const now = () => new Date().toISOString();
const EMPTY = () => ({
  seq: 0, ids: [], plans: [], reqs: [], attended: [], reports: [], log: [], banned: [],
  races: {}, series: {}, covers: {}, changes: [], runs: [], feeds: {}
});

// ---------- races ----------

export function allSeries(s) {
  return [...base.series, ...Object.values(s.series), TRAIN_SERIES].map((x) => ({ ...x, cover: s.covers[x.slug] || null }));
}
export const findSeries = (s, slug) => allSeries(s).find((x) => x.slug === slug) || null;

const trainRace = { slug: TRAIN, series: TRAIN, city: 'Delhi NCR', venue: 'Your gym or park', region: 'india', status: 'live' };
const byBase = new Map(base.races.map((r) => [r.slug, r]));
const finish = (r) => ({ status: 'live', lastChecked: base.checkedOn, lockedFields: [], ...r });
export function findRace(s, slug) {
  if (slug === TRAIN) return trainRace;
  const b = byBase.get(slug);
  const own = s.races[slug];
  return b || own ? finish({ ...b, ...own }) : null;
}
export const allRaces = (s) => [...new Set([...byBase.keys(), ...Object.keys(s.races)])].map((k) => findRace(s, k));
export const catsOf = (s, race) => race.categories || findSeries(s, race.series)?.categories || [];
export const catOf = (s, race, slug) => catsOf(s, race).find((c) => c.slug === slug) || null;
export const raceName = (s, race) =>
  race.slug === TRAIN ? 'Train together' : race.title || `${findSeries(s, race.series)?.name || race.series} ${race.city}`;
export const racePath = (race) => (race.slug === TRAIN ? '/hybrid/train' : `/hybrid/${race.series}/${race.slug}`);
const upcoming = (r) => r.status !== 'hidden' && r.endDate && r.endDate >= todayIST();

/** The last day a plan is about, in India time. */
export const planEnd = (s, p) => {
  const r = findRace(s, p.race);
  return p.race === TRAIN || !r ? p.date || addDays(todayIST(Date.parse(p.createdAt)), RULES.trainingDays) : r.endDate;
};

// ---------- small look-ups ----------

export const findId = (s, id) => s.ids.find((u) => u.id === id) || null;
export const idByEmail = (s, email) => (email ? s.ids.find((u) => u.email === email) : null) || null;
export const acceptedOf = (s, planId) => s.reqs.filter((r) => r.plan === planId && r.st === 'accepted');
export const placesLeft = (s, p) => p.places - acceptedOf(s, p.id).length;
export const isBlocked = (a, b) => Boolean(a && b && a !== b && (a.blocked.includes(b.id) || b.blocked.includes(a.id)));
export const regular = (s, id) => s.attended.filter((a) => a.id === id).length;
const pendingNow = (r) => r.st === 'pending' && Date.parse(r.expiresAt) > Date.now();

/** Still up for this viewer (me = null: a visitor). */
export function planLive(s, p, me) {
  if (!['open', 'full'].includes(p.st) || daysUntil(planEnd(s, p)) < 0) return false;
  const race = findRace(s, p.race);
  if (!race || race.status === 'hidden' || race.status === 'cancelled') return false;
  if (p.host === CLUB) return true;
  const host = findId(s, p.host);
  return Boolean(host && !['suspended', 'rejected'].includes(host.st) && !isBlocked(host, me));
}
export const membersOf = (s, p) => [p.host, ...acceptedOf(s, p.id).map((r) => r.from)];

// ---------- chats ----------

const room = (planId) => `rchat:${planId}`;
const MAX_MESSAGES = 500;
export async function loadChat(planId) {
  const list = await loadBlob(room(planId));
  return Array.isArray(list) ? list : [];
}
export const addMessage = (planId, by, text) =>
  withLock(`rchat-${planId}`, async () => {
    const list = await loadChat(planId);
    const m = { id: newId('m'), by, text, at: now() };
    list.push(m);
    await saveBlob(room(planId), list.slice(-MAX_MESSAGES));
    return m;
  });
export const chatWritable = (s, p) => daysUntil(planEnd(s, p)) >= -RULES.chatOpenDays && p.st !== 'takendown';
export const chatFor = (s, planId, me, admin) => {
  const p = s.plans.find((x) => x.id === planId);
  if (!p || p.st === 'takendown') return null;
  if (admin) return p.host === CLUB ? p : null;
  return me && me.st === 'approved' && membersOf(s, p).includes(me.id) && !(p.host !== CLUB && isBlocked(findId(s, p.host), me)) ? p : null;
};

export const selfieKey = (id) => `rself:${id}`;

// ---------- load, change, tidy up ----------

export async function loadRaces() {
  const s = await loadCollection(KEY, null);
  if (s) return { ...EMPTY(), ...s };
  return withLock(KEY, async () => {
    const again = await loadCollection(KEY, null);
    if (again) return { ...EMPTY(), ...again };
    const fresh = await moveOld();
    await saveCollection(KEY, fresh);
    return fresh;
  });
}

/** Runs once: brings Chase IDs, open calls and team rooms over from the
 *  earlier Hybrid page. Nobody there has two photos and a checked selfie, so
 *  every ID asks for them. The old records are left as they are. */
async function moveOld() {
  const s = EMPTY();
  const old = await loadCollection('hybrid', null);
  if (!old) return s;
  s.seq = old.seq || 0;
  s.ids = (old.ids || []).map((u) => ({
    id: u.id, no: u.no, email: u.email, firstName: u.name, dob: '', raceAs: u.gender === 'Woman' ? 'women' : u.gender === 'Man' ? 'men' : '',
    area: u.area || '', photos: u.photo ? [u.photo] : [], newPhotos: [], hashes: {}, favourites: [], blocked: u.blocked || [],
    phoneKey: u.phone ? keyedHash(u.phone, 'race-phone') : null,
    st: u.suspended ? 'suspended' : 'needs_photos', reason: 'Hybrid now needs two photos and a live selfie.', moved: true,
    connectOn: false, consent: { profile: u.consent?.at || null }, notes: [], createdAt: u.createdAt || now()
  }));
  const kind = { Training: 'gym', Run: 'run' };
  for (const c of old.calls || []) {
    if (c.removed || daysUntil(c.date) < -RULES.chatOpenDays) continue;
    if (c.by !== CLUB && !findId(s, c.by)) continue;
    s.plans.push({
      id: c.id, race: TRAIN, cat: kind[c.type] || 'practice', host: c.by, places: c.spots, ticket: '', target: '', womenOnly: Boolean(c.women),
      title: c.title, note: c.note || '', date: c.date, st: c.closed ? 'closed' : 'open', createdAt: c.createdAt || now()
    });
    for (const r of (old.reqs || []).filter((x) => x.call === c.id && ['in', 'pending'].includes(x.st) && findId(s, x.by))) {
      s.reqs.push({ id: r.id, plan: c.id, from: r.by, note: r.note || '', st: r.st === 'in' ? 'accepted' : 'pending', at: r.at || now(), expiresAt: new Date(Date.now() + RULES.requestDays * DAY).toISOString() });
    }
    const p = s.plans[s.plans.length - 1];
    if (p.st === 'open' && placesLeft(s, p) < 1) p.st = 'full';
    const msgs = (await loadBlob(`hroom:${c.id}`)) || [];
    await saveBlob(room(c.id), [
      { id: newId('m'), by: 'system', text: `${c.title}. Meeting point: ${c.venue}${c.time ? `, ${c.time}` : ''}.`, at: c.createdAt || now() },
      ...(Array.isArray(msgs) ? msgs : [])
    ]);
  }
  return s;
}

/** A line in the member's own list on the site, and an email if `mail`. */
export function tell(s, out, id, text, path, mail) {
  const u = findId(s, id);
  if (!u) return;
  u.notes = [{ id: newId('n'), text, path, at: now() }, ...(u.notes || [])].slice(0, 20);
  if (mail) out.mail.push({ to: u.email, name: u.firstName, text, path });
}
export const tellAdmin = (out, text) => out.mail.push({ to: 'admin', text, path: '/admin#hybrid' });
export const log = (s, by, action, target, reason = '') => { s.log = [{ at: now(), by, action, target, reason }, ...s.log].slice(0, 1000); };

/**
 * Runs `fn(state, out)` on the latest state and saves it, unless fn returns
 * { error }. `out` collects what must happen after the save: emails, and
 * pictures or chats to delete.
 */
export async function changeRaces(fn) {
  await loadRaces(); // the move from the old page has its own lock
  const out = { mail: [], photos: [], blobs: [] };
  const result = await withLock(KEY, async () => {
    const s = { ...EMPTY(), ...(await loadCollection(KEY, null)) };
    const r = (await fn(s, out)) || {};
    if (r.error) return r;
    sweep(s, out);
    await saveCollection(KEY, s);
    return r;
  });
  if (result.error) return result;
  await Promise.all([...out.photos.map(deletePhoto), ...out.blobs.map((b) => deleteBlob(b).catch(() => {}))]);
  await sendMail(out.mail);
  return result;
}

// The change is already saved: a slow or broken mail server must not hold the
// person up or look like a failure.
async function sendMail(list) {
  if (!list.length) return;
  const all = Promise.allSettled(list.slice(0, 80).map((m) => sendNotice(m)));
  await Promise.race([all, new Promise((r) => setTimeout(r, 6000))]);
}

/** Deadlines and deletion promised on /privacy. Runs with every change and nightly. */
function sweep(s, out) {
  for (const r of s.reqs) {
    if (r.st === 'pending' && !pendingNow(r)) {
      r.st = 'expired';
      const p = s.plans.find((x) => x.id === r.plan);
      if (p) tell(s, out, r.from, `Your request for ${planName(s, p)} closed. There was no answer in ${RULES.requestDays} days.`, racePath(findRace(s, p.race) || trainRace));
    }
  }
  for (const p of s.plans) {
    if (['open', 'full'].includes(p.st) && daysUntil(planEnd(s, p)) < 0) {
      p.st = 'closed';
      s.reqs.forEach((r) => { if (r.plan === p.id && r.st === 'pending') r.st = 'plan_full'; });
    }
  }
  const gone = s.plans.filter((p) => daysUntil(planEnd(s, p)) < -(RULES.chatOpenDays + RULES.chatKeepDays - 1)).map((p) => p.id);
  if (gone.length) {
    s.plans = s.plans.filter((p) => !gone.includes(p.id));
    s.reqs = s.reqs.filter((r) => !gone.includes(r.plan));
    out.blobs.push(...gone.map(room));
  }
  for (const u of s.ids) {
    if (u.selfieAt && u.st !== 'pending' && Date.parse(u.selfieAt) + 7 * DAY < Date.now()) dropSelfie(u, out);
  }
  s.reports = s.reports.filter((r) => !(r.resolvedAt && Date.parse(r.resolvedAt) + 365 * DAY < Date.now()));
  s.changes = s.changes.slice(0, 300);
  s.runs = s.runs.slice(0, 60);
}
export function dropSelfie(u, out) {
  out.blobs.push(selfieKey(u.id));
  delete u.selfieAt;
  delete u.selfieKind;
}

// ---------- plans and requests ----------

const planName = (s, p) => { const r = findRace(s, p.race); return r ? raceName(s, r) : 'a race'; };
export const MOVED_ON = 'This plan has moved on.';
const E = (code, error, status = 400) => ({ code, error, status });

/** Turns the waiting requests of a plan away, politely. */
export function releaseWaiting(s, out, p, except) {
  s.reqs.filter((r) => r.plan === p.id && r.id !== except && r.st === 'pending').forEach((r) => {
    r.st = 'plan_full';
    tell(s, out, r.from, `${planName(s, p)}: ${MOVED_ON}`, racePath(findRace(s, p.race) || trainRace), true);
  });
}

/** Accept a request. One step, and repeating it changes nothing. */
export function accept(s, out, host, reqId) {
  const r = s.reqs.find((x) => x.id === reqId);
  const p = r && s.plans.find((x) => x.id === r.plan && x.host === host);
  if (!p) return E('NOT_FOUND', 'That request is no longer there.', 404);
  if (r.st === 'accepted') return { chat: p.id };
  if (!pendingNow(r)) return E('REQUEST_CLOSED', 'That request is no longer waiting.', 409);
  if (placesLeft(s, p) < 1) return E('PLAN_FULL', 'This plan is full.', 409);
  if (p.st !== 'open' || !planLive(s, p, null)) return E('PLAN_CLOSED', 'This plan is closed.', 409);
  const them = findId(s, r.from);
  if (!them || them.st !== 'approved' || isBlocked(findId(s, host), them)) return E('NOT_FOUND', 'This person is no longer available.', 404);
  r.st = 'accepted';
  r.decidedAt = now();
  tell(s, out, them.id, `You are in: ${planName(s, p)}. The chat is open.`, `/hybrid/chats/${p.id}`, true);
  if (placesLeft(s, p) < 1) {
    p.st = 'full';
    releaseWaiting(s, out, p);
  }
  // Two people make a doubles team, so both stop looking in that category.
  const race = findRace(s, p.race);
  if (catOf(s, race, p.cat)?.teamSize === 2) [host, them.id].forEach((id) => stopLooking(s, out, id, p));
  return { chat: p.id, joined: them.firstName, first: acceptedOf(s, p.id).length === 1 };
}

function stopLooking(s, out, id, matched) {
  s.plans.filter((x) => x !== matched && x.host === id && x.st === 'open' && x.race === matched.race && x.cat === matched.cat).forEach((x) => {
    x.st = 'closed';
    releaseWaiting(s, out, x);
  });
  s.reqs.filter((r) => r.from === id && r.st === 'pending').forEach((r) => {
    const x = s.plans.find((y) => y.id === r.plan);
    if (x && x !== matched && x.race === matched.race && x.cat === matched.cat) r.st = 'withdrawn';
  });
}

/** Already in a doubles team for this race and category? */
export const hasPartner = (s, id, raceSlug, cat) =>
  cat.teamSize === 2 && s.plans.some((p) => p.race === raceSlug && p.cat === cat.slug && p.st !== 'takendown' && acceptedOf(s, p.id).length > 0 && membersOf(s, p).includes(id));

/** Someone accepted leaves: their place opens again and the poster is told. */
export function leave(s, out, r, why = 'left') {
  const p = s.plans.find((x) => x.id === r.plan);
  const who = findId(s, r.from)?.firstName || 'Someone';
  r.st = 'withdrawn';
  if (!p) return;
  if (p.st === 'full' && planLive(s, p, null)) p.st = 'open';
  if (p.host !== CLUB) tell(s, out, p.host, `${who} ${why === 'left' ? 'left' : 'is no longer in'} your plan for ${planName(s, p)}. The place is open again.`, '/hybrid/plans', true);
}

/** Takes a person out of every plan and list (suspension, rejection or deletion). */
export function removeEverywhere(s, out, u) {
  s.reqs.filter((r) => r.from === u.id && ['pending', 'accepted'].includes(r.st)).forEach((r) => (r.st === 'accepted' ? leave(s, out, r, 'gone') : (r.st = 'withdrawn')));
  s.plans.filter((p) => p.host === u.id && ['open', 'full'].includes(p.st)).forEach((p) => {
    p.st = 'removed';
    releaseWaiting(s, out, p);
    acceptedOf(s, p.id).forEach((r) => tell(s, out, r.from, `The plan for ${planName(s, p)} is no longer running.`, racePath(findRace(s, p.race) || trainRace), true));
  });
}

/** A changed race: everyone with a plan for it is told, once. */
export function tellRace(s, out, race, text) {
  const people = new Set();
  s.plans.filter((p) => p.race === race.slug && ['open', 'full'].includes(p.st)).forEach((p) => membersOf(s, p).forEach((id) => people.add(id)));
  people.delete(CLUB);
  people.forEach((id) => tell(s, out, id, text, racePath(race), true));
}

// ---------- views ----------

/** A Chase ID as another approved member sees it. */
export function person(s, u) {
  if (!u) return null;
  const n = regular(s, u.id);
  return { id: u.id, name: u.firstName, age: ageOn(u.dob), area: u.area, photos: u.photos.map(photoUrl), tick: u.st === 'approved' || Boolean(u.approvedOnce), sessions: n, regular: n >= RULES.regularAt };
}
const clubCard = { id: CLUB, name: 'The Chase Club', club: true, photos: [] };

export function planView(s, p, me) {
  const race = findRace(s, p.race);
  const cat = catOf(s, race, p.cat) || { slug: p.cat, name: 'Open', teamSize: 1 };
  const left = Math.max(0, placesLeft(s, p));
  const v = {
    id: p.id, race: p.race, cat: cat.name, kind: kindOf(cat.teamSize), left, needs: needText(cat.teamSize, left), full: p.st === 'full' || left < 1,
    ticket: p.ticket, target: p.target, womenOnly: p.womenOnly, title: p.title || '', note: p.note, need: p.need || '', date: p.date || null, club: p.host === CLUB
  };
  if (me?.st !== 'approved') return v;
  const host = findId(s, p.host);
  v.host = p.host === CLUB ? clubCard : person(s, host);
  v.mine = p.host === me.id;
  const r = [...s.reqs].reverse().find((x) => x.plan === p.id && x.from === me.id && x.st !== 'withdrawn');
  v.asked = r ? { id: r.id, st: r.st === 'accepted' ? 'accepted' : pendingNow(r) ? 'pending' : 'over' } : null;
  v.bar = v.mine ? null : barFor({ cat, womenOnly: p.womenOnly, hostAs: host?.raceAs }, me.raceAs)?.message || null;
  return v;
}

const slim = (s, r, me) => {
  const plans = s.plans.filter((p) => p.race === r.slug && planLive(s, p, me) && p.st === 'open').length;
  const { slug, series, title, city, venue, startDate, endDate, region, note, schedule, categories, lastChecked, status } = r;
  return { slug, series, title, city, venue, startDate, endDate, region, note, schedule, categories, lastChecked, status, plans, name: raceName(s, r), when: whenText(startDate, endDate) };
};
/** Race wall, series and race details: the same for everyone, no people in it. */
export function calendar(s, me = null) {
  const races = [...allRaces(s).filter(upcoming).sort((a, b) => a.startDate.localeCompare(b.startDate)), trainRace].map((r) => slim(s, r, me));
  return { series: allSeries(s), races };
}
export const plansOf = (s, raceSlug, me) =>
  s.plans.filter((p) => p.race === raceSlug && planLive(s, p, me) && (p.st === 'open' || (me && membersOf(s, p).includes(me.id))))
    .sort((a, b) => (b.host === CLUB) - (a.host === CLUB) || regular(s, b.host) - regular(s, a.host) || b.createdAt.localeCompare(a.createdAt))
    .map((p) => planView(s, p, me));

const planHead = (s, p) => {
  const race = findRace(s, p.race) || trainRace;
  return { name: raceName(s, race), when: p.race === TRAIN ? (p.date ? whenText(p.date) : 'Any day') : whenText(race.startDate, race.endDate), where: race.venue || race.city, path: racePath(race) };
};
/** Every open plan for a race that is still on, for the front page of Hybrid. */
export const boardOf = (s, me) =>
  s.plans.filter((p) => planLive(s, p, me) && (p.st === 'open' || (me && membersOf(s, p).includes(me.id))))
    .sort((a, b) => (b.host === me?.id) - (a.host === me?.id) || regular(s, b.host) - regular(s, a.host) || b.createdAt.localeCompare(a.createdAt))
    .map((p) => { const race = findRace(s, p.race); return { ...planView(s, p, me), ...planHead(s, p), series: race.series, city: race.city }; });
const unread = (p, id) => Boolean(p.lastAt && p.lastBy !== id && (p.seen?.[id] || '') < p.lastAt);

/** Everything about the signed-in member: ID, own plans, requests, chats. */
export function mine(s, me, selfie = false) {
  if (!me) return { id: null, plans: [], sent: [], chats: [], notes: [], waiting: 0, unread: 0 };
  const next = [0, 1].map((i) => me.newPhotos[i] || me.photos[i] || null);
  const id = {
    id: me.id, no: me.no, name: me.firstName, dob: me.dob, age: ageOn(me.dob), raceAs: me.raceAs, area: me.area, st: me.st, reason: me.reason || '',
    photos: next.map((p) => (p ? photoUrl(p) : null)), changing: me.newPhotos.some(Boolean), selfie: Boolean(me.selfieAt) || selfie,
    favourites: me.favourites, connectOn: me.connectOn, sessions: regular(s, me.id), regular: regular(s, me.id) >= RULES.regularAt,
    want: me.want || '', fixed: Boolean(me.approvedOnce), blocked: me.blocked.map((b) => findId(s, b)).filter(Boolean).map((b) => ({ id: b.id, name: b.firstName }))
  };
  if (me.st !== 'approved') return { id, plans: [], sent: [], chats: [], notes: me.notes || [], waiting: 0, unread: 0 };
  const plans = s.plans.filter((p) => p.host === me.id && ['open', 'full'].includes(p.st) && daysUntil(planEnd(s, p)) >= 0).map((p) => ({
    ...planView(s, p, me), ...planHead(s, p), chat: acceptedOf(s, p.id).length ? p.id : null,
    waiting: s.reqs.filter((r) => r.plan === p.id && pendingNow(r) && !isBlocked(findId(s, r.from), me) && findId(s, r.from)?.st === 'approved')
      .map((r) => ({ id: r.id, note: r.note, person: person(s, findId(s, r.from)) }))
  }));
  const sent = s.reqs.filter((r) => r.from === me.id && r.st !== 'withdrawn').map((r) => {
    const p = s.plans.find((x) => x.id === r.plan);
    if (!p || p.st === 'takendown' || daysUntil(planEnd(s, p)) < 0 || (p.host !== CLUB && isBlocked(findId(s, p.host), me))) return null;
    return { id: r.id, st: r.st === 'accepted' ? 'accepted' : pendingNow(r) ? 'pending' : 'over', cat: planView(s, p, me).cat, person: p.host === CLUB ? clubCard : person(s, findId(s, p.host)), chat: r.st === 'accepted' ? p.id : null, ...planHead(s, p) };
  }).filter(Boolean).reverse();
  const chats = s.plans.filter((p) => acceptedOf(s, p.id).length && chatFor(s, p.id, me)).map((p) => {
    const others = membersOf(s, p).filter((x) => x !== me.id).map((x) => (x === CLUB ? clubCard : person(s, findId(s, x)))).filter(Boolean);
    return { id: p.id, ...planHead(s, p), names: others.map((o) => o.name), photo: others[0]?.photos[0] || null, unread: unread(p, me.id), at: p.lastAt || p.createdAt };
  }).filter((c) => c.names.length).sort((a, b) => b.at.localeCompare(a.at));
  return { id, plans, sent, chats, notes: me.notes || [], waiting: plans.reduce((n, p) => n + p.waiting.length, 0), unread: chats.filter((c) => c.unread).length };
}

export function chatView(s, p, me, messages) {
  const race = findRace(s, p.race) || trainRace;
  const mineId = me ? me.id : CLUB;
  const nameOf = (id) => (id === CLUB ? 'The Chase Club' : findId(s, id)?.firstName || 'Former member');
  const hidden = (id) => me && isBlocked(findId(s, id), me);
  return {
    id: p.id, ...planHead(s, p), venue: race.venue || '', city: race.city, cat: catOf(s, race, p.cat)?.name || '', target: p.target, host: p.host === mineId, writable: chatWritable(s, p),
    people: membersOf(s, p).filter((id) => id !== mineId && !hidden(id)).map((id) => (id === CLUB ? clubCard : person(s, findId(s, id)))).filter(Boolean),
    messages: messages.filter((m) => !hidden(m.by)).map((m) => ({ id: m.id, text: m.text, at: m.at, system: m.by === 'system', name: m.by === 'system' ? '' : nameOf(m.by), mine: m.by === mineId }))
  };
}

// ---------- Club Admin ----------

export async function adminView(s) {
  const card = (u) => ({
    ...person(s, u), no: u.no, st: u.st, email: u.email, raceAs: u.raceAs, dob: u.dob, reason: u.reason || '', moved: Boolean(u.moved && !u.submittedAt),
    photos: [0, 1].map((i) => u.newPhotos[i] || u.photos[i]).filter(Boolean).map(photoUrl)
  });
  const queue = await Promise.all(
    s.ids.filter((u) => u.st === 'pending').sort((a, b) => (a.submittedAt || '').localeCompare(b.submittedAt || '')).map(async (u) => ({
      ...card(u), submittedAt: u.submittedAt, flags: u.flags || [], live: u.selfieKind === 'live', frames: (await loadBlob(selfieKey(u.id)))?.frames || []
    }))
  );
  const today = todayIST();
  return {
    queue,
    people: s.ids.filter((u) => u.st !== 'pending').map(card).sort((a, b) => a.name.localeCompare(b.name)),
    reports: s.reports.filter((r) => !r.resolvedAt).map((r) => ({ ...r, total: s.reports.filter((x) => x.about === r.about).length, st: findId(s, r.about)?.st || 'gone' })),
    plans: s.plans.filter((p) => planLive(s, p, null)).map((p) => ({ id: p.id, name: planName(s, p), cat: planView(s, p, null).cat, note: [p.note, p.need].filter(Boolean).join(' Needs: '), title: p.title, club: p.host === CLUB, host: p.host === CLUB ? 'The Chase Club' : findId(s, p.host)?.firstName, joined: acceptedOf(s, p.id).length, places: p.places })),
    attendance: s.plans.filter((p) => { const r = findRace(s, p.race); const d = p.race === TRAIN ? p.date : r?.startDate; return d && d <= today && acceptedOf(s, p.id).length && p.st !== 'takendown'; })
      .map((p) => ({ plan: p.id, name: planName(s, p), when: planHead(s, p).when, people: membersOf(s, p).filter((id) => id !== CLUB).map((id) => ({ id, name: findId(s, id)?.firstName, done: s.attended.some((a) => a.id === id && a.key === p.race + (p.race === TRAIN ? p.id : '')) })).filter((x) => x.name) })),
    series: allSeries(s), races: allRaces(s).filter((r) => r.endDate >= today).sort((a, b) => a.startDate.localeCompare(b.startDate)).map((r) => ({ ...r, name: raceName(s, r), when: whenText(r.startDate, r.endDate), own: !byBase.has(r.slug) })),
    changes: s.changes.slice(0, 40), runs: s.runs.slice(0, 5), log: s.log.slice(0, 40), toMail: s.ids.filter((u) => u.moved && u.st === 'needs_photos' && !u.mailed).length
  };
}
