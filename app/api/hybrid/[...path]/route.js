// The race-partner API. One table of routes; see ROUTES at the end.
// Errors: { error: { code, message } }. Every rule is checked here, whatever
// the page shows.
import crypto from 'crypto';
import { NextResponse } from 'next/server';
import { requireSession, keyedHash } from '../../../../lib/session';
import { getUserByEmail, normalizeEmail } from '../../../../lib/serverStore';
import { isAdminEmail } from '../../../../lib/access';
import { rateLimit, clientIp } from '../../../../lib/security';
import { withLock, saveBlob } from '../../../../lib/store';
import { load as loadConnect, save as saveConnect, savePhoto, deletePhoto, newId as newPhotoId } from '../../../../lib/connectStore';
import { newLivenessSteps } from '../../../../lib/connectVerify';
import { parsePosterDataUrl, posterIdFromUrl, deletePoster } from '../../../../lib/posters';
import { cleanPhoto, samePhoto } from '../../../../lib/facePhotos';
import { CONSENT_VERSION } from '../../../../lib/legal';
import {
  RULES, TRAIN, TICKETS, TARGETS, REPORT_REASONS, CONTACT_MESSAGE, hasContact, cleanText, ageOn, isDay, daysUntil,
  canRace, placesFor, barFor, whoFor, whenText
} from '../../../../lib/race';
import {
  hybridV2, CLUB, newId, loadRaces, changeRaces, calendar, plansOf, boardOf, mine, adminView, chatFor, chatView, chatWritable, loadChat, addMessage,
  findId, idByEmail, findRace, findSeries, allSeries, catOf, raceName, racePath, planLive, placesLeft, acceptedOf, membersOf, isBlocked,
  accept, leave, releaseWaiting, removeEverywhere, hasPartner, tell, tellAdmin, tellRace, log, selfieKey, dropSelfie, MOVED_ON
} from '../../../../lib/raceStore';
import { changeHybrid, dropCalls } from '../../../../lib/hybridStore';
import { applyFeeds, decideChange, readFeeds, setDates } from '../../../../lib/raceFeeds';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

const err = (code, error, status = 400) => ({ code, error, status });
const NOT_FOUND = err('NOT_FOUND', 'That is no longer available.', 404);
const ADMIN_ONLY = err('ADMIN_ONLY', 'Club Admin only.', 403);
const SIGN_IN = err('SIGN_IN', 'Sign in to continue.', 401);
const now = () => new Date().toISOString();

function viewerOf(request) {
  const session = requireSession(request);
  const email = normalizeEmail(session?.email);
  const admin = Boolean(session && session.role === 'admin' && isAdminEmail(email));
  return { email: admin ? null : email || null, admin };
}

/** Only an approved ID may post, ask, chat, block or report. */
function gate(me) {
  if (!me || ['draft', 'needs_photos'].includes(me.st)) return err('ID_REQUIRED', 'Make your Chase ID first.', 403);
  if (me.st === 'pending') return err('ID_PENDING', 'Your ID is still being checked.', 403);
  if (me.st === 'approved') return null;
  return err('ID_BLOCKED', 'Your Chase ID is not active. Message the club on WhatsApp if you think this is a mistake.', 403);
}
const asApproved = (v, fn) =>
  changeRaces((s, out) => {
    const me = idByEmail(s, v.email);
    return gate(me) || fn(s, out, me);
  });

// ---------- Chase ID ----------

async function saveId({ v, body }) {
  if (v.admin) return err('ADMIN', 'Club Admin does not need a Chase ID.');
  const user = await getUserByEmail(v.email);
  if (!user) return SIGN_IN;
  const has = (k) => Object.hasOwn(body, k);
  return changeRaces((s) => {
    let me = idByEmail(s, v.email);
    if (me && ['suspended', 'rejected'].includes(me.st)) return gate(me);
    if (!me) {
      const phoneKey = user.phone ? keyedHash(user.phone, 'race-phone') : null;
      if (s.banned.some((b) => b.e === keyedHash(v.email, 'race-ban') || (phoneKey && b.p === phoneKey))) return err('ID_BLOCKED', 'The club did not accept your earlier Chase ID. Message the club on WhatsApp if you think this is a mistake.', 403);
      if (body.consent !== true) return err('CONSENT', 'Please tick the box to agree.');
      s.seq += 1;
      me = {
        id: newId('hid'), no: `TCC-${String(s.seq).padStart(4, '0')}`, email: v.email, firstName: '', dob: '', raceAs: '', area: '', photos: [], newPhotos: [], hashes: {},
        favourites: [], blocked: [], phoneKey, st: 'draft', connectOn: false, consent: {}, notes: [], createdAt: now()
      };
      s.ids.push(me);
    }
    if (body.consent === true) me.consent = { ...me.consent, version: CONSENT_VERSION, profile: now() };
    // Fixed once approved: the selfie, the age check and the category rules rest on these.
    if (!me.approvedOnce && me.st !== 'pending') {
      if (has('name')) {
        const name = cleanText(body.name, 20);
        if (!name) return err('NAME', 'Add your first name.');
        if (hasContact(name) || /\d/.test(name)) return err('NAME', 'Use your first name only.');
        me.firstName = name;
      }
      if (has('dob')) {
        const age = ageOn(body.dob);
        if (age === null || age > 90 || age < 0) return err('DOB', 'Check your date of birth.');
        if (age < 18) return err('UNDER_18', 'You must be 18 or older for Hybrid.', 403);
        me.dob = body.dob;
      }
      if (has('raceAs')) {
        if (!['women', 'men'].includes(body.raceAs)) return err('CATEGORY', 'Pick a race category.');
        me.raceAs = body.raceAs;
      }
    }
    if (has('area')) {
      const area = cleanText(body.area, 30);
      if (area.length < 2) return err('AREA', 'Add your area.');
      if (hasContact(area)) return err('CONTACT_IN_NOTE', 'Only the area, please. No numbers or handles.');
      me.area = area;
    }
    if (Array.isArray(body.favourites)) me.favourites = allSeries(s).map((x) => x.slug).filter((x) => body.favourites.includes(x));
    if (typeof body.want === 'string' && /^\/hybrid(\/[\w-]+)*$/.test(body.want)) me.want = body.want;
    return {};
  });
}

async function photo({ v, body }) {
  const slot = body.slot === 1 ? 1 : 0;
  const s0 = await loadRaces();
  const me0 = idByEmail(s0, v.email);
  if (!me0) return gate(null);
  if (['suspended', 'rejected', 'pending'].includes(me0.st)) return gate(me0);
  const pic = await cleanPhoto(body.image);
  if (!pic) return err('PHOTO', 'We cannot open that photo. Use a JPG, PNG or WebP.');
  const pid = newPhotoId('cph');
  await savePhoto(pid, pic.dataUrl);
  const r = await changeRaces((s, out) => {
    const me = idByEmail(s, v.email);
    if (!me || ['suspended', 'rejected', 'pending'].includes(me.st)) return gate(me);
    const other = me.newPhotos[1 - slot] || me.photos[1 - slot];
    if (other && samePhoto(me.hashes[other], pic.hash)) return err('SAME_PHOTO', 'Use two different photos.');
    if (me.newPhotos[slot]) { out.photos.push(me.newPhotos[slot]); delete me.hashes[me.newPhotos[slot]]; }
    me.newPhotos = [0, 1].map((i) => (i === slot ? pid : me.newPhotos[i] || null));
    me.hashes[pid] = pic.hash;
    return {};
  });
  if (r.error) await deletePhoto(pid);
  return r;
}

const LIVE_WINDOW_MS = 5 * 60 * 1000;
const STILL_BYTES = 300 * 1024;
async function selfie({ v, body }) {
  if (body.start) {
    if (body.consent !== true) return err('CONSENT', 'Please tick the box before the camera opens.');
    const steps = newLivenessSteps();
    const r = await changeRaces((s) => {
      const me = idByEmail(s, v.email);
      if (!me || ['suspended', 'rejected', 'pending'].includes(me.st)) return gate(me);
      me.live = { steps, at: now() };
      me.consent = { ...me.consent, selfie: now() };
      return {};
    });
    return r.error ? r : { steps };
  }
  const me0 = idByEmail(await loadRaces(), v.email);
  if (!me0?.live || !['draft', 'needs_photos', 'approved'].includes(me0.st)) return err('SELFIE', 'Start the selfie first.');
  if (Date.now() - Date.parse(me0.live.at) > LIVE_WINDOW_MS) return err('SELFIE', 'That took too long. Start the selfie again.');
  const live = body.mode !== 'plain';
  const expected = live ? ['front', ...me0.live.steps] : ['front'];
  const frames = Array.isArray(body.frames) ? body.frames : [];
  const good = frames.length === expected.length && frames.every((f, i) => {
    const p = f?.step === expected[i] && parsePosterDataUrl(f.image);
    return p && p.mime === 'image/jpeg' && p.bytes <= STILL_BYTES;
  }) && new Set(frames.map((f) => f.image)).size === frames.length;
  if (!good) return err('SELFIE', 'The selfie was not finished. Please try again.');
  await saveBlob(selfieKey(me0.id), { frames: frames.map(({ step, image }) => ({ step, image })) });
  return changeRaces((s) => {
    const me = idByEmail(s, v.email);
    if (!me) return gate(null);
    delete me.live;
    me.selfieAt = now();
    me.selfieKind = live ? 'live' : 'plain';
    return {};
  });
}

const submit = ({ v }) =>
  changeRaces((s, out) => {
    const me = idByEmail(s, v.email);
    if (!me) return gate(null);
    if (me.st === 'pending') return {};
    if (['suspended', 'rejected'].includes(me.st)) return gate(me);
    if (me.st === 'approved' && !me.newPhotos.some(Boolean)) return {};
    const pics = [0, 1].map((i) => me.newPhotos[i] || me.photos[i]);
    if (!me.firstName || !me.raceAs || !me.area) return err('ID_INCOMPLETE', 'Fill in your name, category and area.');
    if (ageOn(me.dob) === null) return err('ID_INCOMPLETE', 'Add your date of birth.');
    if (ageOn(me.dob) < 18) return err('UNDER_18', 'You must be 18 or older for Hybrid.', 403);
    if (!pics.every(Boolean)) return err('PHOTOS', 'Add both photos to go on.');
    if (!me.selfieAt) return err('SELFIE', 'Take the live selfie to go on.');
    me.flags = [];
    if (me.selfieKind !== 'live') me.flags.push('The live moves could not run on this phone, so this is one camera picture');
    const twin = s.ids.find((u) => u !== me && [...u.photos, ...u.newPhotos].some((p) => pics.some((q) => samePhoto(u.hashes?.[p], me.hashes[q]))));
    if (twin) me.flags.push(`A photo is already used on ${twin.no}, ${twin.firstName}`);
    const known = me.phoneKey && s.ids.find((u) => u !== me && u.phoneKey === me.phoneKey && ['suspended', 'rejected'].includes(u.st));
    if (known) me.flags.push(`Same phone number as ${known.no}, which is ${known.st}`);
    me.st = 'pending';
    me.reason = '';
    me.submittedAt = now();
    tellAdmin(out, 'A Chase ID is waiting for your check.');
    return {};
  });

// The same person's record from the earlier Hybrid page goes too.
const forgetOld = (email) =>
  changeHybrid((s) => {
    const u = s.ids.find((x) => x.email === email);
    if (!u) return { error: 'none' };
    const goneCalls = s.calls.filter((c) => c.by === u.id).map((c) => c.id);
    dropCalls(s, goneCalls);
    s.reqs = s.reqs.filter((r) => r.by !== u.id);
    s.ids = s.ids.filter((x) => x !== u);
    return { goneCalls, gonePhoto: u.photo };
  });

const deleteId = async ({ v }) => {
  const r = await changeRaces((s, out) => {
    const me = idByEmail(s, v.email);
    if (!me) return NOT_FOUND;
    // Someone the club turned away can erase their data, but not start again.
    if (['suspended', 'rejected'].includes(me.st)) s.banned.push({ e: keyedHash(me.email, 'race-ban'), p: me.phoneKey, at: now() });
    removeEverywhere(s, out, me);
    const hosted = s.plans.filter((p) => p.host === me.id);
    hosted.forEach((p) => out.blobs.push(`rchat:${p.id}`));
    s.plans = s.plans.filter((p) => p.host !== me.id);
    s.reqs = s.reqs.filter((x) => x.from !== me.id && !hosted.some((p) => p.id === x.plan));
    s.attended = s.attended.filter((a) => a.id !== me.id);
    out.photos.push(...me.photos.filter(Boolean), ...me.newPhotos.filter(Boolean));
    dropSelfie(me, out);
    s.ids = s.ids.filter((u) => u !== me);
    s.ids.forEach((u) => { u.blocked = u.blocked.filter((id) => id !== me.id); });
    return {};
  });
  if (!r.error) await forgetOld(v.email);
  return r;
};

// "Use this ID in Connect". Off hides the Connect profile everywhere; nothing
// in Hybrid ever shows it.
async function connectSwitch({ v, body }) {
  const on = body.on === true;
  const r = await asApproved(v, (s, out, me) => { me.connectOn = on; return {}; });
  if (!r.error) await connectProfile(v.email, (p) => { p.off = !on; });
  return r;
}
const connectProfile = (email, fn) =>
  withLock('connect', async () => {
    const list = await loadConnect('profiles');
    const p = list.find((x) => x.email === email);
    if (!p) return;
    fn(p, list);
    await saveConnect('profiles', list);
  });

// ---------- plans ----------

function planInput(s, body, me) {
  const race = findRace(s, String(body.race || ''));
  if (!race || (race.slug !== TRAIN && daysUntil(race.endDate) < 0) || race.status === 'hidden') return NOT_FOUND;
  if (race.status !== 'live') return err('RACE_PAUSED', race.status === 'cancelled' ? 'This race is cancelled.' : 'New plans are paused while the club checks this race.');
  const cat = catOf(s, race, body.cat);
  if (!cat) return err('CATEGORY', 'Pick a category.');
  const note = cleanText(body.note, RULES.noteMax);
  const title = me ? '' : cleanText(body.title, 60);
  const need = cleanText(body.need, RULES.noteMax);
  if (me && (hasContact(note) || hasContact(need))) return err('CONTACT_IN_NOTE', CONTACT_MESSAGE);
  const train = race.slug === TRAIN;
  const date = train && isDay(body.date) ? body.date : null;
  if (date && (daysUntil(date) < 0 || daysUntil(date) > 366)) return err('DATE', 'Pick a date in the next year.');
  const places = Number(body.places);
  if (!Number.isInteger(places) || places < 1 || places > (me ? placesFor(cat) : RULES.clubMax)) return err('PLACES', 'Check the number of people.');
  if (!train && !TICKETS.includes(body.ticket)) return err('TICKET', 'Tell us if you have a ticket.');
  if (!TARGETS.includes(body.target)) return err('TARGET', 'Pick a target.');
  const womenOnly = body.womenOnly === true;
  if (me) {
    if (!canRace(cat, me.raceAs)) return err('WRONG_CATEGORY', `This is a ${whoFor(cat.name)}’s category.`);
    if (womenOnly && (me.raceAs !== 'women' || whoFor(cat.name) === 'mixed')) return err('WOMEN_ONLY', 'Women only is for plans posted by women, and not for mixed categories.');
  } else if (!title) return err('TITLE', 'Add a title.');
  return { race, cat, values: { race: race.slug, cat: cat.slug, places, ticket: train ? '' : body.ticket, target: body.target, womenOnly, note, need, title, date } };
}

const postPlan = ({ v, body }) => {
  const add = (s, me) => {
    const r = planInput(s, body, me);
    if (r.error) return r;
    if (me) {
      const max = r.race.slug === TRAIN ? RULES.plansTraining : RULES.plansPerRace;
      if (s.plans.filter((p) => p.host === me.id && p.race === r.race.slug && p.st === 'open' && planLive(s, p, null)).length >= max) return err('PLAN_EXISTS', max === 1 ? 'You already have a plan for this race. Remove it to post a new one.' : `You can have ${max} open training plans.`);
      if (hasPartner(s, me.id, r.race.slug, r.cat)) return err('PLAN_EXISTS', 'You already have a partner in this category.');
    }
    const id = newId('pl');
    s.plans.push({ id, host: me ? me.id : CLUB, ...r.values, st: 'open', createdAt: now() });
    return { plan: id };
  };
  return v.admin ? changeRaces((s) => add(s, null)) : asApproved(v, (s, out, me) => add(s, me));
};

const editPlan = ({ v, body, args }) =>
  asApproved(v, (s, out, me) => {
    const p = s.plans.find((x) => x.id === args[0] && x.host === me.id && ['open', 'full'].includes(x.st));
    if (!p) return NOT_FOUND;
    const r = planInput(s, { ...p, date: p.date, ...body, race: p.race, cat: p.cat }, me);
    if (r.error) return r;
    if (r.values.places < acceptedOf(s, p.id).length) return err('PLACES', 'More people than that are already in.');
    Object.assign(p, { places: r.values.places, ticket: r.values.ticket, target: r.values.target, note: r.values.note, need: r.values.need, womenOnly: acceptedOf(s, p.id).length ? p.womenOnly : r.values.womenOnly });
    p.st = placesLeft(s, p) < 1 ? 'full' : 'open';
    if (p.st === 'full') releaseWaiting(s, out, p);
    return {};
  });

const removePlan = ({ v, args }) => {
  const drop = (s, out, host) => {
    const p = s.plans.find((x) => x.id === args[0] && x.host === host && ['open', 'full'].includes(x.st));
    if (!p) return NOT_FOUND;
    p.st = 'removed';
    releaseWaiting(s, out, p);
    acceptedOf(s, p.id).forEach((r) => tell(s, out, r.from, `The plan for ${raceName(s, findRace(s, p.race))} is no longer running. The chat stays open.`, `/hybrid/chats/${p.id}`, true));
    return {};
  };
  return v.admin ? changeRaces((s, out) => drop(s, out, CLUB)) : asApproved(v, (s, out, me) => drop(s, out, me.id));
};

const ask = async ({ v, body, args }) =>
  asApproved(v, (s, out, me) => {
    const p = s.plans.find((x) => x.id === args[0]);
    if (!p || !planLive(s, p, me)) return p && p.st === 'closed' ? err('PLAN_CLOSED', 'This plan is closed.', 409) : p ? err('PLAN_CLOSED', MOVED_ON, 409) : NOT_FOUND;
    if (p.host === me.id) return err('OWN_PLAN', 'This is your own plan.');
    const race = findRace(s, p.race);
    if (race.status !== 'live') return err('RACE_PAUSED', 'The club is checking this race. Try again soon.', 409);
    const cat = catOf(s, race, p.cat);
    const club = p.host === CLUB;
    const host = findId(s, p.host);
    const bar = barFor({ cat, womenOnly: p.womenOnly, hostAs: host?.raceAs }, me.raceAs);
    if (bar) return err(bar.code, bar.message, 403);
    if (!club && host.st !== 'approved') return err('PLAN_CLOSED', 'The club is checking this person’s ID. Try again soon.', 409);
    if (placesLeft(s, p) < 1) return err('PLAN_FULL', 'This plan is full.', 409);
    const note = cleanText(body.note, RULES.noteMax);
    if (!club && !note) return err('NOTE', 'Say something short.');
    if (hasContact(note)) return err('CONTACT_IN_NOTE', CONTACT_MESSAGE);
    const before = [...s.reqs].reverse().find((r) => r.plan === p.id && r.from === me.id && r.st !== 'withdrawn');
    if (before) return err('ALREADY_ASKED', before.st === 'pending' ? 'You have already asked.' : before.st === 'accepted' ? 'You are already in.' : MOVED_ON, 409);
    if (hasPartner(s, me.id, p.race, cat)) return err('PLAN_EXISTS', 'You already have a partner in this category.', 409);
    if (s.reqs.filter((r) => r.from === me.id && r.st === 'pending' && s.plans.find((x) => x.id === r.plan)?.race === p.race).length >= RULES.maxPending) return err('TOO_MANY_REQUESTS', `You can have ${RULES.maxPending} waiting requests for one race.`, 429);
    s.reqs = s.reqs.filter((r) => !(r.plan === p.id && r.from === me.id)); // a withdrawn one
    s.reqs.push({ id: newId('rq'), plan: p.id, from: me.id, note, st: club ? 'accepted' : 'pending', at: now(), expiresAt: new Date(Date.now() + RULES.requestDays * 864e5).toISOString() });
    if (club) { if (placesLeft(s, p) < 1) p.st = 'full'; return { chat: p.id }; }
    tell(s, out, p.host, `${me.firstName} asked to join your plan for ${raceName(s, race)}.`, '/hybrid/plans', true);
    return {};
  });

async function acceptReq({ v, args }) {
  const r = await asApproved(v, (s, out, me) => accept(s, out, me.id, args[0]));
  if (r.joined && !r.first) await addMessage(r.chat, 'system', `${r.joined} joined the chat.`);
  return r.error ? r : { chat: r.chat };
}
const declineReq = ({ v, args }) =>
  asApproved(v, (s, out, me) => {
    const r = s.reqs.find((x) => x.id === args[0]);
    const p = r && s.plans.find((x) => x.id === r.plan && x.host === me.id);
    if (!p) return NOT_FOUND;
    if (r.st === 'declined') return {};
    if (r.st !== 'pending') return err('REQUEST_CLOSED', 'That request is no longer waiting.', 409);
    r.st = 'declined';
    r.decidedAt = now();
    tell(s, out, r.from, `${raceName(s, findRace(s, p.race))}: ${MOVED_ON}`, racePath(findRace(s, p.race)), true);
    return {};
  });
const withdraw = ({ v, args }) =>
  asApproved(v, (s, out, me) => {
    const r = s.reqs.find((x) => x.id === args[0] && x.from === me.id);
    if (!r) return NOT_FOUND;
    if (r.st === 'accepted') leave(s, out, r);
    else if (r.st === 'pending') r.st = 'withdrawn';
    return {};
  });

// ---------- chat ----------

async function readChat({ v, args }) {
  const s = await loadRaces();
  const me = idByEmail(s, v.email);
  if (!v.admin) { const no = gate(me); if (no) return no; }
  const p = chatFor(s, args[0], me, v.admin);
  if (!p) return NOT_FOUND;
  const messages = await loadChat(p.id);
  if (me && p.lastAt && (p.seen?.[me.id] || '') < p.lastAt) {
    await changeRaces((x) => {
      const q = x.plans.find((y) => y.id === p.id);
      if (q) { q.seen = { ...q.seen, [me.id]: q.lastAt }; if (q.mailed) delete q.mailed[me.id]; }
      return {};
    });
  }
  return { chat: chatView(s, p, me, messages) };
}
async function say({ v, body, args }) {
  const s = await loadRaces();
  const me = idByEmail(s, v.email);
  if (!v.admin) { const no = gate(me); if (no) return no; }
  const p = chatFor(s, args[0], me, v.admin);
  if (!p) return NOT_FOUND;
  if (!chatWritable(s, p)) return err('CHAT_CLOSED', 'This chat is closed for new messages.', 409);
  const text = String(body.text || '').trim().slice(0, RULES.messageMax);
  if (!text) return err('EMPTY', 'Write a message.');
  const by = v.admin ? CLUB : me.id;
  const m = await addMessage(p.id, by, text);
  await changeRaces((x, out) => {
    const q = x.plans.find((y) => y.id === p.id);
    if (!q) return {};
    Object.assign(q, { lastAt: m.at, lastBy: by, seen: { ...q.seen, [by]: m.at }, mailed: q.mailed || {} });
    // One email per person until they open the chat, and never the text itself.
    membersOf(x, q).filter((id) => id !== by && id !== CLUB && !q.mailed[id] && !isBlocked(findId(x, id), findId(x, by))).forEach((id) => {
      q.mailed[id] = true;
      const u = findId(x, id);
      if (u) out.mail.push({ to: u.email, name: u.firstName, text: `New messages in your chat for ${raceName(x, findRace(x, q.race))}.`, path: `/hybrid/chats/${q.id}` });
    });
    return {};
  });
  return {};
}

// ---------- safety ----------

/** The same block in Connect, when both people are there. */
const blockInConnect = (a, b, on = true) =>
  connectProfile(a, (p, list) => {
    const other = list.find((x) => x.email === b);
    if (other) p.blocked = on ? [...new Set([...(p.blocked || []), other.id])] : (p.blocked || []).filter((id) => id !== other.id);
  });
function blockNow(s, out, me, them) {
  if (!me.blocked.includes(them.id)) me.blocked.push(them.id);
  s.reqs.forEach((r) => {
    const host = s.plans.find((p) => p.id === r.plan)?.host;
    if (!((r.from === them.id && host === me.id) || (r.from === me.id && host === them.id))) return;
    if (r.st === 'pending') r.st = 'withdrawn';
    if (r.st === 'accepted') { r.st = 'withdrawn'; const p = s.plans.find((x) => x.id === r.plan); if (p.st === 'full' && planLive(s, p, null)) p.st = 'open'; }
  });
}
async function safety({ v, body, args }) {
  const s0 = await loadRaces();
  let messages = [];
  const me0 = idByEmail(s0, v.email);
  if (args[0] === 'report' && body.includeChat && chatFor(s0, body.plan, me0, false)) {
    messages = (await loadChat(body.plan)).filter((m) => m.by === body.id).slice(-20).map((m) => m.text);
  }
  let emails = null;
  const r = await asApproved(v, (s, out, me) => {
    const them = findId(s, body.id);
    if (!them || them === me) return NOT_FOUND;
    if (args[0] === 'unblock') {
      me.blocked = me.blocked.filter((id) => id !== them.id);
    } else {
      if (args[0] === 'report') {
        if (!REPORT_REASONS.includes(body.why)) return err('REASON', 'Choose what happened.');
        const p = s.plans.find((x) => x.id === body.plan);
        s.reports.push({ id: newId('rrep'), by: me.id, byName: `${me.firstName}, ${me.no}`, about: them.id, name: `${them.firstName}, ${them.no}`, why: body.why, plan: p ? raceName(s, findRace(s, p.race)) : '', messages, at: now() });
        tellAdmin(out, 'There is a new report to read.');
      }
      blockNow(s, out, me, them);
    }
    emails = [me.email, them.email];
    return {};
  });
  if (emails) await blockInConnect(...emails, args[0] !== 'unblock');
  return r;
}

// ---------- Club Admin ----------

const bySlug = (text) => cleanText(text, 60).toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
/** "Doubles Mixed | 2" per line → categories */
const readCats = (text) => String(text || '').split('\n').map((l) => l.split('|')).filter((x) => x[0].trim()).slice(0, 40)
  .map(([n, z]) => ({ slug: bySlug(n), name: cleanText(n, 60), teamSize: Math.min(10, Math.max(1, Number(z) || 1)) }));

const ADMIN = {
  approve(s, out, b) {
    const u = findId(s, b.id);
    if (!u || u.st !== 'pending') return NOT_FOUND;
    const next = [0, 1].map((i) => u.newPhotos[i] || u.photos[i]);
    out.photos.push(...u.photos.filter((p) => p && !next.includes(p)));
    u.photos = next;
    u.hashes = Object.fromEntries(next.map((p) => [p, u.hashes[p]]).filter((x) => x[1]));
    u.newPhotos = [];
    Object.assign(u, { st: 'approved', approvedOnce: true, reason: '', flags: [], decidedAt: now() });
    dropSelfie(u, out);
    tell(s, out, u.id, 'Your Chase ID is approved. You’re in.', u.want || '/hybrid', true);
    delete u.want;
  },
  photos(s, out, b) {
    const u = findId(s, b.id);
    if (!u || u.st !== 'pending') return NOT_FOUND;
    out.photos.push(...u.newPhotos.filter(Boolean));
    Object.assign(u, { st: 'needs_photos', newPhotos: [], reason: cleanText(b.reason, 200) || 'The club could not see your face clearly.', decidedAt: now() });
    dropSelfie(u, out);
    tell(s, out, u.id, `The club needs new photos for your Chase ID. ${u.reason}`, '/hybrid/id', true);
  },
  reject(s, out, b) {
    const u = findId(s, b.id);
    if (!u || u.st !== 'pending') return NOT_FOUND;
    if (!cleanText(b.reason, 200)) return err('REASON', 'Add a reason.');
    Object.assign(u, { st: 'rejected', reason: cleanText(b.reason, 200), decidedAt: now() });
    dropSelfie(u, out);
    removeEverywhere(s, out, u);
  },
  reopen(s, out, b) {
    const u = findId(s, b.id);
    if (!u || u.st !== 'rejected') return NOT_FOUND;
    Object.assign(u, { st: 'needs_photos', reason: 'The club reopened your ID. Add your photos and selfie again.' });
    tell(s, out, u.id, 'The club reopened your Chase ID. Add your photos and selfie again.', '/hybrid/id', true);
  },
  suspend(s, out, b) {
    const u = findId(s, b.id);
    if (!u) return NOT_FOUND;
    u.before = u.st === 'suspended' ? u.before : u.st;
    Object.assign(u, { st: 'suspended', reason: cleanText(b.reason, 200) });
    dropSelfie(u, out);
    removeEverywhere(s, out, u);
    s.reports.forEach((r) => { if (r.about === u.id && !r.resolvedAt) r.resolvedAt = now(); });
    return { connect: [u.email, true] };
  },
  restore(s, out, b) {
    const u = findId(s, b.id);
    if (!u || u.st !== 'suspended') return NOT_FOUND;
    u.st = u.approvedOnce && u.photos.filter(Boolean).length > 1 ? 'approved' : 'needs_photos';
    u.reason = '';
    return { connect: [u.email, false] };
  },
  dismiss(s, out, b) {
    const r = s.reports.find((x) => x.id === b.id);
    if (!r) return NOT_FOUND;
    r.resolvedAt = now();
  },
  takedown(s, out, b) {
    const p = s.plans.find((x) => x.id === b.id);
    if (!p) return NOT_FOUND;
    releaseWaiting(s, out, p);
    p.st = 'takendown';
  },
  attend(s, out, b) {
    const u = findId(s, b.id);
    const p = b.plan ? s.plans.find((x) => x.id === b.plan) : null;
    if (!u || (b.plan && !p)) return NOT_FOUND;
    const key = p ? p.race + (p.race === TRAIN ? p.id : '') : `club:${isDay(b.date) ? b.date : now().slice(0, 10)}`;
    const had = s.attended.some((a) => a.id === u.id && a.key === key);
    s.attended = had ? s.attended.filter((a) => !(a.id === u.id && a.key === key)) : [...s.attended, { id: u.id, key, at: now() }];
  },
  race(s, out, b) {
    const series = findSeries(s, b.series);
    const old = b.slug ? findRace(s, b.slug) : null;
    if (!series || series.slug === TRAIN || (b.slug && !old)) return NOT_FOUND;
    const city = cleanText(b.city, 60);
    const endDate = b.endDate || b.startDate;
    if (!city || !isDay(b.startDate) || !isDay(endDate) || endDate < b.startDate) return err('RACE', 'Add a city, and check the dates.');
    const officialUrl = /^https:\/\/\S+$/.test(b.officialUrl || '') ? b.officialUrl : undefined;
    let slug = b.slug;
    if (!slug) { slug = `${series.slug}-${bySlug(city)}-${b.startDate.slice(0, 7)}`; while (findRace(s, slug)) slug += '-2'; }
    const cats = readCats(b.categories);
    const status = ['live', 'paused', 'cancelled', 'hidden'].includes(b.status) ? b.status : 'live';
    if (old && (old.startDate !== b.startDate || old.endDate !== endDate)) setDates(s, out, old, b.startDate, endDate);
    if (old && status === 'cancelled' && old.status !== 'cancelled') tellRace(s, out, old, `${raceName(s, old)} is cancelled.`);
    const values = { slug, series: series.slug, city, title: cleanText(b.title, 80) || undefined, venue: cleanText(b.venue, 160) || undefined, startDate: b.startDate, endDate, region: b.region === 'abroad' ? 'abroad' : 'india', note: cleanText(b.note, 140) || undefined, officialUrl, status, lastChecked: now().slice(0, 10), lockedFields: b.locked ? ['all'] : [] };
    // undefined would let the built-in value show through again
    Object.keys(values).forEach((k) => { if (values[k] === undefined) values[k] = null; });
    s.races[slug] = { ...(s.races[slug] || {}), ...values, ...(cats.length ? { categories: cats } : {}) };
  },
  series(s, out, b) {
    const name = cleanText(b.name, 40);
    const slug = bySlug(name);
    const categories = readCats(b.categories);
    if (!slug || findSeries(s, slug) || !categories.length) return err('SERIES', 'Add a new name and at least one category.');
    s.series[slug] = { slug, name: name.toUpperCase(), summary: cleanText(b.summary, 120), stations: String(b.stations || '').split('\n').map((x) => cleanText(x, 60)).filter(Boolean).slice(0, 20), officialUrl: /^https:\/\/\S+$/.test(b.officialUrl || '') ? b.officialUrl : '', categories };
  },
  cover(s, out, b) {
    if (!findSeries(s, b.series)) return NOT_FOUND;
    const old = s.covers[b.series]?.url;
    if (b.url) {
      if (!posterIdFromUrl(b.url) || !cleanText(b.licence, 80)) return err('COVER', 'Say who took the photo and that you may use it.');
      s.covers[b.series] = { url: b.url, credit: cleanText(b.credit, 80), licence: cleanText(b.licence, 80) };
    } else delete s.covers[b.series];
    return { dropPoster: old && old !== b.url ? old : null };
  },
  change: (s, out, b) => decideChange(s, out, b.id, b.do),
  mailMoved(s, out) {
    s.ids.filter((u) => u.moved && u.st === 'needs_photos' && !u.mailed).slice(0, 60).forEach((u) => {
      u.mailed = true;
      out.mail.push({ to: u.email, name: u.firstName, text: 'Hybrid has a new Chase ID. Add two photos and a live selfie to keep using yours.', path: '/hybrid/id' });
    });
  }
};

async function admin({ v, body }) {
  if (!v.admin) return ADMIN_ONLY;
  if (body.action === 'checkFeeds') {
    const results = await readFeeds();
    return changeRaces((s, out) => { applyFeeds(s, out, results); return {}; });
  }
  if (!Object.hasOwn(ADMIN, body.action)) return NOT_FOUND;
  let extra = {};
  const r = await changeRaces((s, out) => {
    extra = ADMIN[body.action](s, out, body) || {};
    if (!extra.error) log(s, 'Club Admin', body.action, findId(s, body.id)?.no || body.slug || body.series || body.id || '', cleanText(body.reason, 200));
    return extra;
  });
  if (!r.error && extra.connect) await connectProfile(extra.connect[0], (p) => { p.suspended = extra.connect[1]; });
  if (!r.error && extra.dropPoster) await deletePoster(extra.dropPoster);
  return r.error ? r : {};
}

// ---------- routes ----------

const reads = {
  races: async ({ v, args }) => {
    const s = await loadRaces();
    const me = idByEmail(s, v.email);
    if (!args.length) return calendar(s, me);
    if (args[1] !== 'plans' || !findRace(s, args[0])) return NOT_FOUND;
    return { plans: plansOf(s, args[0], me) };
  },
  board: async ({ v }) => {
    const s = await loadRaces();
    return { plans: boardOf(s, idByEmail(s, v.email)) };
  },
  me: async ({ v }) => {
    const s = await loadRaces();
    const me = idByEmail(s, v.email);
    const user = v.email && !me ? await getUserByEmail(v.email) : null;
    // A Connect profile made earlier counts as switched on until turned off here.
    const inConnect = me ? (await loadConnect('profiles')).find((p) => p.email === me.email) : null;
    if (inConnect) me.connectOn = !inConnect.off;
    return { role: v.admin ? 'admin' : v.email ? 'member' : 'guest', ...mine(s, me), prefill: user ? { name: (user.name || '').split(' ')[0] } : null };
  },
  export: async ({ v }) => {
    const s = await loadRaces();
    const me = idByEmail(s, v.email);
    if (!me) return NOT_FOUND;
    const { hashes, phoneKey, flags, live, ...own } = me;
    return { chaseId: { ...own, blocked: own.blocked.length }, plans: s.plans.filter((p) => p.host === me.id).map(({ seen, mailed, ...p }) => p), requests: s.reqs.filter((r) => r.from === me.id), attended: s.attended.filter((a) => a.id === me.id) };
  },
  chats: (x) => (x.args.length ? readChat(x) : NOT_FOUND),
  admin: async ({ v }) => (v.admin ? adminView(await loadRaces()) : ADMIN_ONLY)
};

// "METHOD name[/action]" → [handler, attempts allowed, per seconds]
const ROUTES = {
  'PATCH id': [saveId, 60, 3600], 'DELETE id': [deleteId, 5, 3600],
  'POST id/photos': [photo, 30, 3600], 'POST id/selfie': [selfie, 20, 3600], 'POST id/submit': [submit, 10, 3600], 'POST id/connect': [connectSwitch, 30, 3600],
  'POST id/seen': [({ v }) => changeRaces((s) => { const me = idByEmail(s, v.email); if (me) me.notes = []; return {}; }), 120, 3600],
  'POST plans': [postPlan, 20, 3600], 'PATCH plans': [editPlan, 60, 3600], 'DELETE plans': [removePlan, 30, 3600],
  'POST plans/requests': [ask, 30, 3600],
  'POST requests/accept': [acceptReq, 120, 3600], 'POST requests/decline': [declineReq, 120, 3600], 'DELETE requests': [withdraw, 60, 3600],
  'POST chats/messages': [say, 60, 300],
  'POST safety': [safety, 30, 3600],
  'POST admin': [admin, 2000, 3600]
};

const send = (r) =>
  r.error
    ? NextResponse.json({ error: { code: r.code || 'ERROR', message: r.error } }, { status: r.status || 400 })
    : NextResponse.json({ ok: true, ...r });

async function handle(request, { params }) {
  if (!hybridV2()) return send(err('OFF', 'This page is switched off.', 404));
  const { path = [] } = await params;
  const v = viewerOf(request);
  const [name, ...args] = path;
  try {
    if (request.method === 'GET') {
      if (!Object.hasOwn(reads, name)) return send(NOT_FOUND);
      return send(await reads[name]({ v, args }));
    }
    // plans/<id>/requests, requests/<id>/accept, chats/<id>/messages; id/photos, safety/block
    const action = args.length === 2 ? args[1] : name === 'id' ? args[0] : null;
    const route = ROUTES[`${request.method} ${name}${action ? `/${action}` : ''}`];
    if (!route) return send(NOT_FOUND);
    if (!v.email && !v.admin) return send(SIGN_IN);
    const [fn, limit, seconds] = route;
    const slow = (await rateLimit(`race:${name}-${action}:${v.email || 'admin'}`, limit, seconds)) || (await rateLimit(`race-ip:${keyedHash(clientIp(request), 'ip').slice(0, 16)}`, 3000, 600));
    if (slow) return NextResponse.json({ error: { code: 'TOO_MANY', message: 'Too many tries. Please wait a little and try again.' } }, { status: 429 });
    const body = request.method === 'DELETE' ? {} : await request.json().catch(() => null);
    if (!body || typeof body !== 'object') return send(err('BAD_REQUEST', 'Something went wrong. Please try again.'));
    return send(await fn({ v, args, body }));
  } catch (error) {
    console.error('[races]', request.method, name, error);
    return send(err('ERROR', 'Something went wrong. Please try again.', 500));
  }
}
export { handle as GET, handle as POST, handle as PATCH, handle as DELETE };
