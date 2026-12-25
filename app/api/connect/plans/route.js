import { validatePlan, PLAN_ACTIVITIES, labelOf } from '../../../../lib/connect';
import { load, save, newId, card, isVerified } from '../../../../lib/connectStore';
import { member, ok, fail, locked } from '../../../../lib/connectApi';
import { rateLimit } from '../../../../lib/security';

export const dynamic = 'force-dynamic';

const MAX_ACTIVE_HOSTED = 3;
const SHOW_PAST_MS = 3 * 24 * 60 * 60 * 1000; // rate people for 3 days after

const blockedEither = (a, b) => (a.blocked || []).includes(b.id) || (b.blocked || []).includes(a.id);
const accepted = (plan) => (plan.requests || []).filter((r) => r.status === 'accepted');

function view(plan, me, byId, now) {
  const host = byId.get(plan.hostId);
  const isHost = plan.hostId === me.id;
  const mine = (plan.requests || []).find((r) => r.profileId === me.id) || null;
  const inPlan = isHost || mine?.status === 'accepted';
  const left = Math.max(0, plan.spots - accepted(plan).length);
  const started = now >= Date.parse(plan.startsAt);
  const rated = new Set((plan.ratings || []).filter((r) => r.from === me.id).map((r) => r.to));
  return {
    id: plan.id,
    activity: plan.activity,
    activityLabel: labelOf(PLAN_ACTIVITIES, plan.activity),
    title: plan.title,
    zone: plan.zone,
    startsAt: plan.startsAt,
    spots: plan.spots,
    spotsLeft: left,
    note: plan.note,
    questions: plan.questions || [],
    womenOnly: Boolean(plan.womenOnly),
    status: plan.status,
    started,
    host: card(host),
    isHost,
    myRequest: mine ? { status: mine.status, answers: mine.answers } : null,
    // The exact spot only for the host and accepted people.
    meetPoint: inPlan && plan.status === 'open' ? plan.meetPoint : null,
    requests: isHost
      ? (plan.requests || [])
          .filter((r) => r.status !== 'withdrawn')
          .map((r) => ({ profileId: r.profileId, status: r.status, answers: r.answers, at: r.at, person: card(byId.get(r.profileId)) }))
          .filter((r) => r.person)
      : [],
    // After it starts, people in the plan can rate each other.
    toRate:
      started && inPlan && plan.status === 'open'
        ? [plan.hostId, ...accepted(plan).map((r) => r.profileId)]
            .filter((id) => id !== me.id && !rated.has(id))
            .map((id) => card(byId.get(id)))
            .filter(Boolean)
        : []
  };
}

export async function GET(request) {
  const m = await member(request);
  if (m.error) return m.error;
  const me = m.profile;
  if (!isVerified(me)) return ok({ plans: [], verified: false });
  const now = Date.now();
  const byId = new Map(m.profiles.map((p) => [p.id, p]));
  const plans = (await load('plans'))
    .filter((p) => {
      const host = byId.get(p.hostId);
      if (!host) return false;
      const involved = p.hostId === me.id || (p.requests || []).some((r) => r.profileId === me.id && r.status !== 'withdrawn');
      if (involved) return Date.parse(p.startsAt) > now - SHOW_PAST_MS;
      if (p.status !== 'open' || Date.parse(p.startsAt) <= now || !isVerified(host) || blockedEither(me, host)) return false;
      if (p.womenOnly && me.gender !== 'woman') return false;
      return true;
    })
    .map((p) => view(p, me, byId, now))
    .sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt));
  return ok({ plans, verified: true });
}

export const POST = locked(async (request) => {
  const m = await member(request);
  if (m.error) return m.error;
  const me = m.profile;
  if (!isVerified(me)) return fail('Get verified to post a plan.', 403);
  const limited = await rateLimit(`connect-plan:${m.email}`, 10, 86400);
  if (limited) return limited;

  const body = await request.json().catch(() => ({}));
  const { values, errors } = validatePlan(body);
  const first = Object.values(errors)[0];
  if (first) return fail(first, 400, { fields: errors });
  if (values.womenOnly && me.gender !== 'woman') return fail('Only women can post a women-only plan.');

  const plans = await load('plans');
  const now = Date.now();
  const active = plans.filter((p) => p.hostId === me.id && p.status === 'open' && Date.parse(p.startsAt) > now);
  if (active.length >= MAX_ACTIVE_HOSTED) return fail(`You can host up to ${MAX_ACTIVE_HOSTED} upcoming plans at a time.`);

  const plan = {
    id: newId('pl'),
    hostId: me.id,
    ...values,
    startsAt: new Date(Date.parse(values.startsAt)).toISOString(),
    status: 'open',
    requests: [],
    ratings: [],
    createdAt: new Date().toISOString()
  };
  await save('plans', [plan, ...plans]);
  return ok({ plan: view(plan, me, new Map(m.profiles.map((p) => [p.id, p])), now) });
});

// { id, action: request | withdraw | accept | decline | cancel | rate, ... }
export const PATCH = locked(async (request) => {
  const m = await member(request);
  if (m.error) return m.error;
  const me = m.profile;
  if (!isVerified(me)) return fail('Get verified to use plans.', 403);
  const limited = await rateLimit(`connect-plan-act:${m.email}`, 120, 3600);
  if (limited) return limited;

  const body = await request.json().catch(() => ({}));
  const plans = await load('plans');
  const plan = plans.find((p) => p.id === body.id);
  if (!plan) return fail('Plan not found.', 404);
  const byId = new Map(m.profiles.map((p) => [p.id, p]));
  const host = byId.get(plan.hostId);
  const now = Date.now();
  const isHost = plan.hostId === me.id;
  plan.requests = plan.requests || [];
  const mine = plan.requests.find((r) => r.profileId === me.id);
  const future = Date.parse(plan.startsAt) > now;

  switch (body.action) {
    case 'request': {
      if (isHost) return fail('This is your plan.');
      if (!host || blockedEither(me, host) || plan.status !== 'open' || !future) return fail('This plan is no longer open.', 409);
      if (plan.womenOnly && me.gender !== 'woman') return fail('This plan is women-only.', 403);
      if (accepted(plan).length >= plan.spots) return fail('This plan is full.', 409);
      if (mine && mine.status !== 'withdrawn') return fail('You already asked to join.');
      const answers = (plan.questions || []).map((_, i) => String(body.answers?.[i] || '').trim().slice(0, 200));
      if (answers.some((a) => a.length < 2)) return fail('Answer the host’s questions.');
      plan.requests = plan.requests.filter((r) => r.profileId !== me.id);
      plan.requests.push({ profileId: me.id, answers, status: 'pending', at: new Date().toISOString() });
      break;
    }
    case 'withdraw': {
      // Not after a "no", or withdrawing would let them ask again.
      if (!mine || !['pending', 'accepted'].includes(mine.status)) return fail('Nothing to withdraw.');
      mine.status = 'withdrawn';
      break;
    }
    case 'accept':
    case 'decline': {
      if (!isHost) return fail('Only the host can do that.', 403);
      const r = plan.requests.find((x) => x.profileId === body.profileId && x.status !== 'withdrawn');
      if (!r) return fail('Request not found.', 404);
      if (body.action === 'accept') {
        if (plan.status !== 'open' || !future) return fail('This plan is no longer open.', 409);
        if (r.status !== 'accepted' && accepted(plan).length >= plan.spots) return fail('All spots are taken. Decline someone first.', 409);
      }
      r.status = body.action === 'accept' ? 'accepted' : 'declined';
      r.decidedAt = new Date().toISOString();
      break;
    }
    case 'cancel': {
      if (!isHost) return fail('Only the host can cancel.', 403);
      plan.status = 'cancelled';
      break;
    }
    case 'rate': {
      const inPlan = isHost || mine?.status === 'accepted';
      const targetIn = body.profileId === plan.hostId || accepted(plan).some((r) => r.profileId === body.profileId);
      if (!inPlan || !targetIn || body.profileId === me.id || future) return fail('You can rate people after a plan you were part of.', 403);
      const stars = Math.round(Number(body.stars));
      if (!(stars >= 1 && stars <= 5)) return fail('Choose 1 to 5 stars.');
      plan.ratings = (plan.ratings || []).filter((r) => !(r.from === me.id && r.to === body.profileId));
      plan.ratings.push({ from: me.id, to: body.profileId, stars, safe: body.safe !== false, showedUp: body.showedUp !== false, at: new Date().toISOString() });
      // Feeling unsafe or a no-show goes straight to Club Admin.
      if (body.safe === false || body.showedUp === false) {
        const reports = await load('reports');
        reports.unshift({
          id: newId('rp'),
          from: me.id,
          target: body.profileId,
          reason: body.safe === false ? 'unsafe' : 'noshow',
          note: String(body.note || '').slice(0, 500),
          context: `Plan: ${plan.title}`,
          status: 'open',
          at: new Date().toISOString()
        });
        await save('reports', reports);
      }
      break;
    }
    default:
      return fail('Unknown action.');
  }

  await save('plans', plans);
  return ok({ plan: view(plan, me, byId, now) });
});
