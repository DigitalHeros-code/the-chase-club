import { REPORT_REASONS } from '../../../../lib/connect';
import { load, save, newId } from '../../../../lib/connectStore';
import { member, ok, fail, locked } from '../../../../lib/connectApi';
import { rateLimit } from '../../../../lib/security';
import { hybridV2, changeRaces, idByEmail } from '../../../../lib/raceStore';

export const dynamic = 'force-dynamic';

// { action: 'report' | 'block', targetId, reason?, note?, context? }
// Blocking is instant and silent: you disappear from each other's
// suggestions, plans and chats. A report goes to Club Admin.
const act = locked(async (request) => {
  const m = await member(request);
  if (m.error) return m.error;
  const limited = await rateLimit(`connect-safety:${m.email}`, 30, 3600);
  if (limited) return limited;
  const me = m.profile;
  const body = await request.json().catch(() => ({}));
  const target = m.profiles.find((p) => p.id === body.targetId);
  if (!target || target.id === me.id) return fail('Person not found.', 404);

  if (body.action === 'block' || body.block === true) {
    me.blocked = [...new Set([...(me.blocked || []), target.id])];
    await save('profiles', m.profiles);
    // Neither stays in a plan the other one hosts (it shows the meet point).
    const plans = await load('plans');
    let changed = false;
    plans.forEach((p) => (p.requests || []).forEach((r) => {
      const pair = (p.hostId === me.id && r.profileId === target.id) || (p.hostId === target.id && r.profileId === me.id);
      if (pair && r.status !== 'withdrawn') { r.status = 'withdrawn'; changed = true; }
    }));
    if (changed) await save('plans', plans);
  }
  if (body.action === 'report') {
    const reason = REPORT_REASONS.some((r) => r.value === body.reason) ? body.reason : null;
    if (!reason) return fail('Choose a reason.');
    const reports = await load('reports');
    reports.unshift({
      id: newId('rp'),
      from: me.id,
      target: target.id,
      reason,
      note: String(body.note || '').trim().slice(0, 1000),
      context: String(body.context || '').slice(0, 120),
      status: 'open',
      at: new Date().toISOString()
    });
    await save('reports', reports);
  }
  return ok({});
});

// One ID for both sides: a block here also counts in Hybrid. Done after the
// Connect lock is free, because locks are never nested.
export async function POST(request, ctx) {
  const copy = request.clone();
  const res = await act(request, ctx);
  if (!res.ok || !hybridV2()) return res;
  const body = await copy.json().catch(() => ({}));
  if (body.action !== 'block' && body.block !== true) return res;
  const m = await member(copy);
  const target = m.profiles?.find((p) => p.id === body.targetId);
  if (m.error || !target) return res;
  await changeRaces((s) => {
    const me = idByEmail(s, m.email);
    const them = idByEmail(s, target.email);
    if (!me || !them) return { error: 'nothing to do' };
    if (!me.blocked.includes(them.id)) me.blocked.push(them.id);
    return {};
  }).catch((err) => console.warn('[connect] block not copied to Hybrid:', err.message));
  return res;
}
