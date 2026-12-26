import { requireSession } from '../../../lib/session';
import { getUserByEmail, normalizeEmail } from '../../../lib/serverStore';
import { isAdminEmail, loadRequests } from '../../../lib/access';
import { loadEvents } from '../../../lib/eventsStore';
import { isPastRun } from '../../../lib/runs';
import { rateLimit } from '../../../lib/security';
import { parsePosterDataUrl } from '../../../lib/posters';
import { savePhoto, deletePhoto, newId as newPhotoId } from '../../../lib/connectStore';
import { phoneCheckOn, normalizePhone, phoneFingerprint, sendPhoneCode, checkPhoneCode } from '../../../lib/connectVerify';
import { ok, fail } from '../../../lib/connectApi';
import { hybridV2 } from '../../../lib/raceStore';
import { CONSENT_VERSION } from '../../../lib/legal';
import { validateId, validateCall, hasContact, daysUntil, REPORT_REASONS, MAX_OPEN_CALLS, PHOTO_BYTES } from '../../../lib/hybrid';
import {
  CLUB, loadHybrid, changeHybrid, viewFor, idCard, newId, findId, isLive, inTeam,
  placesLeft, accepted, requestOf, dropCalls, loadRoom, addMessage
} from '../../../lib/hybridStore';

export const dynamic = 'force-dynamic';

// The earlier Hybrid. Shut while the race-partner one is on, so nobody can
// post or read here without an approved ID.
const moved = () => (hybridV2() ? fail('Hybrid has moved. Please reload the page.', 410) : null);

function viewerOf(request) {
  const session = requireSession(request);
  const email = normalizeEmail(session?.email);
  const admin = Boolean(session && session.role === 'admin' && isAdminEmail(email));
  return { email: admin ? null : email || null, admin };
}
const meIn = (s, email) => (email ? s.ids.find((u) => u.email === email) || null : null);

// Club runs each member was approved for and that have already happened.
async function runCounts() {
  const [requests, events] = await Promise.all([loadRequests(), loadEvents()]);
  const past = new Set(events.filter((e) => isPastRun(e)).map((e) => e.id));
  const counts = new Map();
  requests.forEach((r) => {
    if (r.type === 'run' && r.status === 'approved' && past.has(r.runId)) counts.set(r.email, (counts.get(r.email) || 0) + 1);
  });
  return counts;
}

async function stateFor({ email, admin }) {
  const s = await loadHybrid();
  const me = meIn(s, email);
  const [runs, user] = await Promise.all([
    me || admin ? runCounts() : new Map(),
    email && !me ? getUserByEmail(email) : null
  ]);
  return {
    ...viewFor(s, { me, admin, runs }),
    role: admin ? 'admin' : email ? 'member' : 'guest',
    suspended: Boolean(me?.suspended),
    phoneCheck: phoneCheckOn(),
    // Saves typing on the Chase ID form; only ever the person's own details.
    prefill: user ? { name: (user.name || '').split(' ')[0], phone: user.phone || '' } : null
  };
}

// GET /api/hybrid            the page, as this viewer may see it
// GET /api/hybrid?room=<id>  one team room, for the people in it
export async function GET(request) {
  if (moved()) return moved();
  const viewer = viewerOf(request);
  const callId = new URL(request.url).searchParams.get('room');
  if (!callId) return ok(await stateFor(viewer));

  const s = await loadHybrid();
  const me = meIn(s, viewer.email);
  const c = s.calls.find((x) => x.id === callId);
  if (!c || !inTeam(s, c, me, viewer.admin)) return fail('This team room is not open to you.', 404);
  const nameOf = (id) => (id === CLUB ? 'The Chase Club' : findId(s, id)?.name || 'Former member');
  const mineId = viewer.admin ? CLUB : me.id;
  const people = [c.by, ...accepted(s, c.id).map((r) => r.by)];
  const none = new Map();
  return ok({
    venue: c.venue,
    people: people.map((id) => ({ id, name: nameOf(id), card: id === CLUB || id === mineId ? null : idCard(findId(s, id), none) })),
    messages: (await loadRoom(c.id)).map((m) => ({ id: m.id, text: m.text, at: m.at, name: nameOf(m.by), mine: m.by === mineId }))
  });
}

const ACTIONS = {
  // ----- Chase ID -----
  async saveId(body, { email, admin }) {
    if (admin) return { error: 'Club Admin does not need a Chase ID.' };
    const before = meIn(await loadHybrid(), email);
    if (before?.suspended) return SUSPENDED;
    const { values, error } = validateId(body, { editing: Boolean(before) });
    if (error) return { error };
    const user = await getUserByEmail(email);
    if (!user) return { error: 'Sign in again to continue.', status: 401 };
    if (!before && user.ageRange === 'u18') return { error: 'Hybrid is only for people 18 and over.', status: 403 };

    let photo = before?.photo || null;
    if (body.photo) {
      const parsed = parsePosterDataUrl(body.photo);
      if (!parsed) return { error: 'Use a JPG, PNG or WebP photo.' };
      if (parsed.bytes > PHOTO_BYTES) return { error: 'That photo is too large. Try another.', status: 413 };
    } else if (!photo) {
      return { error: 'Add a photo of yourself.' };
    }

    // The one-time code, when the SMS provider is switched on.
    let phoneVerifiedAt = before?.phone === values.phone ? before.phoneVerifiedAt : null;
    if (phoneCheckOn() && !phoneVerifiedAt) {
      const limited = await rateLimit(`hybrid-otp-check:${email}`, 10, 3600);
      if (limited) return { response: limited };
      if (!(await checkPhoneCode(normalizePhone(values.phone), body.code))) return { error: 'That code is wrong or has expired.' };
      phoneVerifiedAt = new Date().toISOString();
    }

    if (body.photo) {
      photo = newPhotoId('cph');
      await savePhoto(photo, body.photo);
    }
    const result = await changeHybrid((s) => {
      const me = meIn(s, email);
      if (me?.suspended) return SUSPENDED;
      if (s.ids.some((u) => u !== me && u.phone === values.phone)) return { error: 'This number already has a Chase ID.' };
      const now = new Date().toISOString();
      if (me) {
        const gonePhoto = me.photo !== photo ? me.photo : null;
        // Fixed once made, so nobody can edit their way into a women-only call.
        const { gender, ...rest } = values;
        Object.assign(me, rest, { photo, phoneVerifiedAt, updatedAt: now });
        return { gonePhoto };
      }
      s.seq += 1;
      s.ids.push({
        id: newId('hid'), no: `TCC-${String(s.seq).padStart(4, '0')}`, email, ...values, photo, phoneVerifiedAt,
        blocked: [], suspended: false, consent: { version: CONSENT_VERSION, at: now }, createdAt: now
      });
      return {};
    });
    if (result.error && body.photo) await deletePhoto(photo);
    return result;
  },

  async sendCode(body, { email }) {
    if (!phoneCheckOn()) return { error: 'The phone check is not switched on yet.', status: 503 };
    const e164 = normalizePhone(body.phone);
    if (!e164) return { error: 'Enter your 10-digit mobile number.' };
    const limited = (await rateLimit(`hybrid-otp:${email}`, 5, 3600)) || (await rateLimit(`connect-otp-num:${phoneFingerprint(e164)}`, 5, 3600));
    if (limited) return { response: limited };
    const sent = await sendPhoneCode(e164);
    return sent.error ? { error: sent.error, status: 502 } : {};
  },

  // Erases the card, the calls and the requests. Not while suspended, or a
  // suspension could be undone by starting again.
  deleteId: (body, viewer) =>
    changeHybrid((s) => {
      const me = meIn(s, viewer.email);
      if (!me) return NO_ID;
      if (me.suspended) return SUSPENDED;
      const goneCalls = s.calls.filter((c) => c.by === me.id).map((c) => c.id);
      dropCalls(s, goneCalls);
      s.reqs = s.reqs.filter((r) => r.by !== me.id);
      s.ids = s.ids.filter((u) => u !== me);
      s.ids.forEach((u) => { u.blocked = u.blocked.filter((id) => id !== me.id); });
      return { goneCalls, gonePhoto: me.photo };
    }),

  // ----- calls -----
  post: (body, viewer) =>
    asMember(viewer, (s, me) => {
      const { values, error } = validateCall(body, { official: viewer.admin });
      if (error) return { error };
      if (values.women && me && me.gender !== 'Woman') return { error: 'Only women can post women-only calls.' };
      if (me && s.calls.filter((c) => c.by === me.id && isLive(s, c, me)).length >= MAX_OPEN_CALLS) {
        return { error: `You can have ${MAX_OPEN_CALLS} open calls at a time. Close one first.` };
      }
      s.calls.push({ id: newId('hc'), by: me ? me.id : CLUB, ...values, createdAt: new Date().toISOString() });
      return {};
    }),

  close: (body, viewer) =>
    asMember(viewer, (s, me) => {
      const c = ownCall(s, body.id, me);
      if (!c) return NOT_FOUND;
      c.closed = true;
      return {};
    }),

  // ----- requests -----
  ask: (body, viewer) =>
    asMember(viewer, (s, me) => {
      if (!me) return { error: 'Use a member account to join a call.' };
      const c = s.calls.find((x) => x.id === body.id);
      if (!c || !isLive(s, c, me)) return NOT_FOUND;
      if (c.by === me.id) return { error: 'This is your own call.' };
      if (c.women && me.gender !== 'Woman') return { error: 'This call is open to women only.' };
      const note = String(body.note || '').trim().slice(0, 240);
      const official = c.by === CLUB;
      if (!official && !note) return { error: 'Add a short note for the host.' };
      if (hasContact(note)) return { error: 'Leave out phone numbers, handles and links. You can talk once you are accepted.' };
      if (requestOf(s, c.id, me)) return { error: 'You have already asked to join this.' };
      if (placesLeft(s, c) < 1) return { error: 'This just filled up.' };
      s.reqs = s.reqs.filter((r) => !(r.call === c.id && r.by === me.id));
      s.reqs.push({ id: newId('hr'), call: c.id, by: me.id, note, st: official ? 'in' : 'pending', at: new Date().toISOString() });
      return {};
    }),

  // Takes back a request, or leaves the team.
  withdraw: (body, viewer) =>
    asMember(viewer, (s, me) => {
      const r = s.reqs.find((x) => x.id === body.id && x.by === me?.id && (x.st === 'pending' || x.st === 'in'));
      if (!r) return NOT_FOUND;
      r.st = 'left';
      return {};
    }),

  accept: (body, viewer) =>
    asMember(viewer, (s, me) => {
      const r = s.reqs.find((x) => x.id === body.id && x.st === 'pending');
      const c = r && ownCall(s, r.call, me);
      if (!c) return NOT_FOUND;
      if (daysUntil(c.date) < 0) return { error: 'This date has passed.' };
      if (placesLeft(s, c) < 1) return { error: 'Your team is already complete.' };
      r.st = 'in';
      return {};
    }),

  // Passes on a request, or removes someone from the team.
  pass: (body, viewer) =>
    asMember(viewer, (s, me) => {
      const r = s.reqs.find((x) => x.id === body.id && (x.st === 'pending' || x.st === 'in'));
      if (!r || !ownCall(s, r.call, me)) return NOT_FOUND;
      r.st = 'no';
      return {};
    }),

  async say(body, viewer) {
    const s = await loadHybrid();
    const me = meIn(s, viewer.email);
    const c = s.calls.find((x) => x.id === body.id);
    if (!c || !inTeam(s, c, me, viewer.admin)) return { error: 'This team room is not open to you.', status: 404 };
    const text = String(body.text || '').trim().slice(0, 300);
    if (!text) return { error: 'Write a message.' };
    await addMessage(c.id, viewer.admin ? CLUB : me.id, text);
    return {};
  },

  // ----- safety -----
  block: (body, viewer) =>
    asMember(viewer, (s, me) => {
      const them = findId(s, body.id);
      if (!me || !them || them === me) return NOT_FOUND;
      if (!me.blocked.includes(them.id)) me.blocked.push(them.id);
      // Neither stays on a team or a waiting list the other one runs.
      s.reqs.forEach((r) => {
        const host = s.calls.find((c) => c.id === r.call)?.by;
        if ((r.by === them.id && host === me.id) || (r.by === me.id && host === them.id)) r.st = 'left';
      });
      return {};
    }),

  unblock: (body, viewer) =>
    asMember(viewer, (s, me) => {
      if (!me) return NOT_FOUND;
      me.blocked = me.blocked.filter((id) => id !== body.id);
      return {};
    }),

  report: (body, viewer) =>
    asMember(viewer, (s, me) => {
      const them = findId(s, body.id);
      if (!me || !them || them === me) return NOT_FOUND;
      if (!REPORT_REASONS.includes(body.why)) return { error: 'Choose what happened.' };
      if (!s.reports.some((r) => !r.resolvedAt && r.who === them.id && r.by === me.id && r.why === body.why)) {
        s.reports.push({
          id: newId('hrep'), who: them.id, whoName: `${them.name}, ${them.no}`, by: me.id, byName: `${me.name}, ${me.no}`,
          why: body.why, at: new Date().toISOString()
        });
      }
      return {};
    }),

  // ----- Club Admin -----
  takedown: (body, viewer) =>
    asAdmin(viewer, (s) => {
      const c = s.calls.find((x) => x.id === body.id);
      if (!c) return NOT_FOUND;
      c.removed = true;
      return {};
    }),

  suspend: (body, viewer) =>
    asAdmin(viewer, (s) => {
      const u = findId(s, body.id);
      if (!u) return NOT_FOUND;
      const now = new Date().toISOString();
      u.suspended = true;
      u.suspendedAt = now;
      s.reqs.forEach((r) => { if (r.by === u.id) r.st = 'left'; });
      s.reports.forEach((r) => { if (r.who === u.id && !r.resolvedAt) r.resolvedAt = now; });
      return {};
    }),

  restore: (body, viewer) =>
    asAdmin(viewer, (s) => {
      const u = findId(s, body.id);
      if (!u) return NOT_FOUND;
      u.suspended = false;
      return {};
    }),

  dismiss: (body, viewer) =>
    asAdmin(viewer, (s) => {
      const r = s.reports.find((x) => x.id === body.id);
      if (!r) return NOT_FOUND;
      r.resolvedAt = new Date().toISOString();
      return {};
    })
};

const NOT_FOUND = { error: 'That is no longer available.', status: 404 };
const NO_ID = { error: 'Create your Chase ID first.', status: 403 };
const SUSPENDED = { error: 'Your Chase ID is suspended. Message the club on WhatsApp if you think this is a mistake.', status: 403 };

// Club Admin acts as the club itself (me = null).
const ownCall = (s, id, me) => s.calls.find((c) => c.id === id && !c.removed && c.by === (me ? me.id : CLUB)) || null;
const asMember = (viewer, fn) =>
  changeHybrid((s) => {
    if (viewer.admin) return fn(s, null);
    const me = meIn(s, viewer.email);
    if (!me) return NO_ID;
    return me.suspended ? SUSPENDED : fn(s, me);
  });
const asAdmin = (viewer, fn) => (viewer.admin ? changeHybrid(fn) : { error: 'Club Admin only.', status: 403 });

// POST { action, ... } does one thing and returns the refreshed page state.
export async function POST(request) {
  if (moved()) return moved();
  const viewer = viewerOf(request);
  if (!viewer.admin && !viewer.email) return fail('Sign in to use Hybrid.', 401);
  const body = await request.json().catch(() => null);
  if (!body || !Object.hasOwn(ACTIONS, body.action)) return fail('Unknown action.');
  if (!viewer.admin) {
    const limited = await rateLimit(`hybrid:${viewer.email}`, 120, 600);
    if (limited) return limited;
  }
  const r = await ACTIONS[body.action](body, viewer);
  if (r.response) return r.response;
  if (r.error) return fail(r.error, r.status || 400);
  return ok(body.action === 'say' || body.action === 'sendCode' ? {} : await stateFor(viewer));
}
