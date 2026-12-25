import { REQUESTS_KEY, loadRequests, saveRequests } from '../../../../lib/access';
import { withLock } from '../../../../lib/store';
import { loadEvents } from '../../../../lib/eventsStore';
import { startISO, withDisplayFields } from '../../../../lib/runs';
import { DATING_ENABLED, ageFrom, validateTrackAnswers, suggestionsFor, passesHardFilters, matchScore, matchReasons, CHAT_OPEN_AFTER_RUN_MS } from '../../../../lib/connect';
import { load, save, newId, card, isVerified } from '../../../../lib/connectStore';
import { member, ok, fail } from '../../../../lib/connectApi';
import { rateLimit } from '../../../../lib/security';

export const dynamic = 'force-dynamic';

// Runs last a few hours; the chat closes 48 h after the run ends.
const RUN_LENGTH_MS = 4 * 60 * 60 * 1000;
const runStart = (run) => Date.parse(startISO(run?.dateISO, run?.startTime) || '') || 0;
const chatClosesAt = (run) => runStart(run) + RUN_LENGTH_MS + CHAT_OPEN_AFTER_RUN_MS;

function person(profile, answers) {
  return {
    id: profile.id,
    gender: profile.gender,
    age: ageFrom(profile.dob),
    answers,
    blocked: new Set(profile.blocked || []),
    pace: profile.pace,
    personality: profile.personality,
    likes: profile.likes || [],
    dislikes: profile.dislikes || []
  };
}

// Track 2 people for one run: approved, verified, opted in.
function pool(runId, requests, profilesByEmail) {
  return requests
    .filter((r) => r.type === 'run' && r.runId === runId && r.status === 'approved' && r.connect?.track === 'date')
    .map((r) => {
      const p = profilesByEmail.get(r.email);
      return isVerified(p) ? person(p, r.connect.answers || {}) : null;
    })
    .filter(Boolean);
}

async function context(m) {
  const [requests, runs, decisions, matches] = await Promise.all([loadRequests(), loadEvents(), load('decisions'), load('matches')]);
  const profilesByEmail = new Map(m.profiles.map((p) => [p.email, p]));
  const profilesById = new Map(m.profiles.map((p) => [p.id, p]));
  const runsById = new Map(runs.map((r) => [r.id, r]));
  return { requests, runsById, decisions, matches, profilesByEmail, profilesById };
}

// Your Track 2 runs: status, up to 3 suggestions each and your matches.
export async function GET(request) {
  const m = await member(request);
  if (m.error) return m.error;
  const me = m.profile;
  const ctx = await context(m);
  const now = Date.now();

  const mine = ctx.requests.filter((r) => r.email === m.email && r.type === 'run' && r.connect?.track === 'date');
  const runs = mine
    .map((reg) => {
      const run = ctx.runsById.get(reg.runId);
      if (!run) return null;
      const closes = chatClosesAt(run);
      const base = {
        runId: run.id,
        title: withDisplayFields(run).title || run.category || 'Club Run',
        startsAt: new Date(runStart(run)).toISOString(),
        registration: reg.status,
        closed: now > closes
      };
      if (reg.status !== 'approved' || !isVerified(me) || base.closed) return { ...base, suggestions: [], matches: [] };

      const people = pool(run.id, ctx.requests, ctx.profilesByEmail);
      const meP = people.find((p) => p.id === me.id);
      if (!meP) return { ...base, suggestions: [], matches: [] };
      const picked = suggestionsFor(me.id, people);
      // Keep anyone you already answered, so your list does not shuffle.
      const answered = ctx.decisions.filter((d) => d.runId === run.id && d.from === me.id).map((d) => d.to);
      const ids = [...new Set([...picked.map((p) => p.id), ...answered])];
      const suggestions = ids
        .map((id) => {
          const other = people.find((p) => p.id === id);
          if (!other || !passesHardFilters(meP, other)) return null;
          const choice = ctx.decisions.find((d) => d.runId === run.id && d.from === me.id && d.to === id)?.choice || null;
          return { ...card(ctx.profilesById.get(id)), score: matchScore(meP, other), reasons: matchReasons(meP, other), choice };
        })
        .filter(Boolean);
      const matches = ctx.matches
        .filter((x) => x.runId === run.id && (x.a === me.id || x.b === me.id))
        .map((x) => {
          const otherId = x.a === me.id ? x.b : x.a;
          const other = ctx.profilesById.get(otherId);
          const blocked = (me.blocked || []).includes(otherId) || (other?.blocked || []).includes(me.id);
          return other && !blocked ? { id: x.id, person: card(other), closesAt: x.closesAt, open: now < Date.parse(x.closesAt) } : null;
        })
        .filter(Boolean);
      return { ...base, suggestions, matches };
    })
    .filter(Boolean)
    .sort((a, b) => Date.parse(b.startsAt) - Date.parse(a.startsAt));

  return ok({ runs, verified: isVerified(me) });
}

// Answer a suggestion: { runId, profileId, choice: 'yes' | 'no' }.
// Both saying yes makes a match and opens a chat.
export async function POST(request) {
  const m = await member(request);
  if (m.error) return m.error;
  const me = m.profile;
  if (!DATING_ENABLED) return fail('Matching is paused for now.', 403);
  if (!isVerified(me)) return fail('Get verified to use matching.', 403);
  const limited = await rateLimit(`connect-decide:${m.email}`, 60, 3600);
  if (limited) return limited;

  const body = await request.json().catch(() => ({}));
  const choice = body.choice === 'yes' ? 'yes' : body.choice === 'no' ? 'no' : null;
  if (!choice) return fail('Choose Interested or Pass.');
  const ctx = await context(m);
  const run = ctx.runsById.get(String(body.runId || ''));
  if (!run || Date.now() > chatClosesAt(run)) return fail('Matching for this run has closed.', 404);

  const people = pool(run.id, ctx.requests, ctx.profilesByEmail);
  const meP = people.find((p) => p.id === me.id);
  const other = people.find((p) => p.id === body.profileId);
  const allowed =
    meP && other && passesHardFilters(meP, other) &&
    (suggestionsFor(me.id, people).some((s) => s.id === other.id) ||
      ctx.decisions.some((d) => d.runId === run.id && d.from === me.id && d.to === other.id));
  if (!allowed) return fail('This suggestion is no longer available.', 404);

  const decisions = ctx.decisions.filter((d) => !(d.runId === run.id && d.from === me.id && d.to === other.id));
  decisions.push({ runId: run.id, from: me.id, to: other.id, choice, at: new Date().toISOString() });
  await save('decisions', decisions);

  let matched = false;
  const theirs = decisions.find((d) => d.runId === run.id && d.from === other.id && d.to === me.id);
  const existing = ctx.matches.find((x) => x.runId === run.id && [x.a, x.b].includes(me.id) && [x.a, x.b].includes(other.id));
  if (choice === 'yes' && theirs?.choice === 'yes' && !existing) {
    ctx.matches.push({ id: newId('cm'), runId: run.id, a: me.id, b: other.id, createdAt: new Date().toISOString(), closesAt: new Date(chatClosesAt(run)).toISOString() });
    await save('matches', ctx.matches);
    matched = true;
  } else if (choice === 'no' && existing) {
    // Changing your mind to Pass ends the match.
    await save('matches', ctx.matches.filter((x) => x !== existing));
  }
  return ok({ matched });
}

// Switch track on a registration you already sent: { runId, track, answers }.
export async function PUT(request) {
  const m = await member(request);
  if (m.error) return m.error;
  const body = await request.json().catch(() => ({}));
  return withLock(REQUESTS_KEY, async () => {
    const all = await loadRequests();
    const reg = all.find((r) => r.email === m.email && r.type === 'run' && r.runId === body.runId && r.status !== 'rejected');
    if (!reg) return fail('Register for this run first.', 404);
    const run = (await loadEvents()).find((e) => e.id === reg.runId);
    if (!run || Date.now() > runStart(run)) return fail('This run has already started.', 409);

    if (body.track === 'date') {
      if (!DATING_ENABLED) return fail('This track is paused for now.', 403);
      if (!isVerified(m.profile)) return fail('Get verified first.', 403);
      const t = validateTrackAnswers(body.answers || {});
      if (Object.keys(t.errors).length) return fail('Answer all the questions.', 400, { fields: t.errors });
      reg.connect = { track: 'date', answers: t.values };
    } else {
      reg.connect = { track: 'run' };
    }
    await saveRequests(all);
    return ok({ track: reg.connect.track });
  });
}
