// Hybrid, server side: Chase IDs, calls, requests and reports, plus what each
// viewer may see of them. Privacy rules live here, not in the page:
//   - visitors without a Chase ID never see who is hosting;
//   - the exact meeting point goes only to the host, accepted people and Club Admin;
//   - phone numbers and emergency contacts go only to their owner and Club Admin.
//
// Everything sits in one collection so an accept, block or suspension is
// always saved whole. Team room messages have their own key per call.
import crypto from 'crypto';
import { loadCollection, saveCollection, loadBlob, saveBlob, deleteBlob, withLock } from './store';
import { deletePhoto, photoUrl } from './connectStore';
import { daysUntil, KEEP_ROOM_DAYS } from './hybrid';

const KEY = 'hybrid';
const PURGE_AFTER_DAYS = 30;
const REPORT_KEEP_MS = 365 * 864e5;

export const newId = (prefix) => `${prefix}-${crypto.randomBytes(9).toString('base64url')}`;

export async function loadHybrid() {
  return { seq: 0, ids: [], calls: [], reqs: [], reports: [], ...(await loadCollection(KEY, null)) };
}

/** Runs `fn(state)` on the latest state and saves it, unless fn returns { error }. */
export async function changeHybrid(fn) {
  let gone = [];
  const result = await withLock(KEY, async () => {
    const s = await loadHybrid();
    const r = (await fn(s)) || {};
    if (r.error) return r;
    // Old calls, their requests and their rooms go 30 days after the date.
    gone = s.calls.filter((c) => daysUntil(c.date) < -PURGE_AFTER_DAYS).map((c) => c.id);
    dropCalls(s, gone);
    s.reports = s.reports.filter((x) => !(x.resolvedAt && Date.parse(x.resolvedAt) + REPORT_KEEP_MS < Date.now()));
    await saveCollection(KEY, s);
    return r;
  });
  await deleteRooms([...gone, ...(result.goneCalls || [])]);
  if (result.gonePhoto) await deletePhoto(result.gonePhoto);
  return result;
}

export function dropCalls(s, callIds) {
  if (!callIds.length) return;
  s.calls = s.calls.filter((c) => !callIds.includes(c.id));
  s.reqs = s.reqs.filter((r) => !callIds.includes(r.call));
}

// ---------- team rooms ----------

const room = (callId) => `hroom:${callId}`;
const MAX_MESSAGES = 500;

export async function loadRoom(callId) {
  const list = await loadBlob(room(callId));
  return Array.isArray(list) ? list : [];
}
export const addMessage = (callId, by, text) =>
  withLock(`hroom-${callId}`, async () => {
    const list = await loadRoom(callId);
    list.push({ id: newId('m'), by, text, at: new Date().toISOString() });
    await saveBlob(room(callId), list.slice(-MAX_MESSAGES));
  });
const deleteRooms = (ids) => Promise.all(ids.map((id) => deleteBlob(room(id)).catch(() => {})));

// ---------- rules ----------

export const CLUB = 'club'; // `by` of a Chase Club session
export const findId = (s, id) => s.ids.find((u) => u.id === id) || null;
export const accepted = (s, callId) => s.reqs.filter((r) => r.call === callId && r.st === 'in');
export const placesLeft = (s, c) => c.spots - accepted(s, c.id).length;
const isBlocked = (a, b) => Boolean(a && b && (a.blocked.includes(b.id) || b.blocked.includes(a.id)));
/** This member's request on a call. Withdrawn ones do not count. */
export const requestOf = (s, callId, me) => (me ? s.reqs.find((r) => r.call === callId && r.by === me.id && r.st !== 'left') : null) || null;

const hostOk = (s, c, me) => {
  if (c.removed) return false;
  if (c.by === CLUB) return true;
  const host = findId(s, c.by);
  return Boolean(host && !host.suspended && !isBlocked(host, me));
};
/** On the board and open to requests, for this viewer (me = null: a visitor). */
export const isLive = (s, c, me) => !c.closed && daysUntil(c.date) >= 0 && hostOk(s, c, me);
const roomOpen = (s, c, me) => daysUntil(c.date) >= -KEEP_ROOM_DAYS && hostOk(s, c, me);

/** May this viewer read the team room (and see the exact meeting point)? */
export function inTeam(s, c, me, admin) {
  if (admin) return c.by === CLUB && !c.removed;
  if (!me || me.suspended || !roomOpen(s, c, me)) return false;
  return c.by === me.id || requestOf(s, c.id, me)?.st === 'in';
}

// ---------- views ----------

/** A Chase ID as others see it. Club Admin also gets the contact numbers. */
export function idCard(u, runs, admin = false) {
  if (!u) return null;
  const { id, no, name, area, level, time, races, strong, goal, photo } = u;
  return {
    id, no, name, area, level, time, races, strong, goal,
    runs: runs.get(u.email) || 0,
    photo: photo ? photoUrl(photo) : null,
    ...(admin ? { gender: u.gender, email: u.email, phone: u.phone, phoneVerified: Boolean(u.phoneVerifiedAt), emergency: u.emergency } : {})
  };
}

function callView(s, c, { me, admin, runs }) {
  const official = c.by === CLUB;
  const mine = admin ? official : Boolean(me && c.by === me.id);
  const r = requestOf(s, c.id, me);
  const view = {
    id: c.id, type: c.type, fmt: c.fmt, title: c.title, date: c.date, time: c.time, area: c.area,
    level: c.level, note: c.note, women: c.women, spots: c.spots,
    filled: accepted(s, c.id).length,
    closed: Boolean(c.closed), official, mine,
    host: official || !(me || admin) ? null : idCard(findId(s, c.by), runs, admin),
    myReq: r ? { id: r.id, st: r.st } : null
  };
  if (mine || admin) {
    view.venue = c.venue;
    view.reqs = s.reqs
      .filter((x) => x.call === c.id && (x.st === 'pending' || x.st === 'in'))
      .map((x) => ({ id: x.id, st: x.st, note: x.note, person: idCard(findId(s, x.by), runs, admin) }))
      .filter((x) => x.person);
  }
  return view;
}

/** Everything the Hybrid page shows this viewer. runs: email → club runs done. */
export function viewFor(s, { me: rawMe, admin, runs }) {
  const me = rawMe && !rawMe.suspended ? rawMe : null;
  const ctx = { me, admin, runs };
  const show = (list) => list.map((c) => callView(s, c, ctx));
  const byDate = (a, b) => (b.by === CLUB) - (a.by === CLUB) || a.date.localeCompare(b.date);
  const calls = [...s.calls].sort(byDate);
  const teamStillOn = (c) => accepted(s, c.id).length > 0 || (!c.closed && daysUntil(c.date) >= 0);

  const out = {
    board: show(calls.filter((c) => isLive(s, c, me))),
    mine: show(calls.filter((c) => (admin ? c.by === CLUB : me && c.by === me.id) && roomOpen(s, c, me) && teamStillOn(c))),
    asked: show(
      calls.filter((c) => {
        const r = requestOf(s, c.id, me);
        return r && (r.st === 'in' ? roomOpen(s, c, me) : isLive(s, c, me));
      })
    ),
    myId: me ? { ...idCard(me, runs), gender: me.gender, phone: me.phone, emergency: me.emergency } : null,
    blocked: me ? me.blocked.map((id) => findId(s, id)).filter(Boolean).map(({ id, name }) => ({ id, name })) : []
  };
  if (admin) {
    out.reports = s.reports
      .filter((r) => !r.resolvedAt)
      .map((r) => ({
        id: r.id, why: r.why, at: r.at, whoName: r.whoName, byName: r.byName,
        who: idCard(findId(s, r.who), runs, true),
        total: s.reports.filter((x) => x.who === r.who).length
      }));
    out.suspendedIds = s.ids.filter((u) => u.suspended).map((u) => idCard(u, runs, true));
    out.idCount = s.ids.length;
  }
  return out;
}
