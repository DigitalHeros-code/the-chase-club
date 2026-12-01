import { requireAdmin } from '../../../../lib/session';
import { REPORT_REASONS, labelOf, ageFrom } from '../../../../lib/connect';
import { load, save, card, loadSelfie, deleteSelfie, photoUrl } from '../../../../lib/connectStore';
import { ok, fail } from '../../../../lib/connectApi';

export const dynamic = 'force-dynamic';

const adminCard = (p) => (p ? { ...card(p), email: p.email, dob: p.dob, suspended: Boolean(p.suspended), verification: p.verification?.status || 'none' } : null);

// Club Admin: the verification queue, open reports and simple counts.
export async function GET(request) {
  if (!requireAdmin(request)) return fail('Admin sign-in required.', 401);
  const [profiles, reports, plans, matches] = await Promise.all([load('profiles'), load('reports'), load('plans'), load('matches')]);
  const byId = new Map(profiles.map((p) => [p.id, p]));

  const queue = await Promise.all(
    profiles
      .filter((p) => p.verification?.status === 'pending')
      .sort((a, b) => Date.parse(a.verification.submittedAt) - Date.parse(b.verification.submittedAt))
      .map(async (p) => ({
        ...adminCard(p),
        challenge: p.verification.challenge,
        submittedAt: p.verification.submittedAt,
        selfie: await loadSelfie(p.id)
      }))
  );

  // Verified members who changed photos since: worth a second look.
  const photoChanges = profiles
    .filter((p) => p.verification?.status === 'verified' && p.verification.photosChangedAt)
    .map((p) => ({ ...adminCard(p), changedAt: p.verification.photosChangedAt }));

  const openReports = reports
    .filter((r) => r.status === 'open')
    .map((r) => ({
      ...r,
      reasonLabel: labelOf(REPORT_REASONS, r.reason),
      target: adminCard(byId.get(r.target)),
      from: byId.get(r.from) ? { id: r.from, name: byId.get(r.from).name, email: byId.get(r.from).email } : null,
      againstCount: reports.filter((x) => x.target === r.target).length
    }));

  const members = profiles
    .map((p) => ({
      id: p.id,
      name: p.name,
      email: p.email,
      age: ageFrom(p.dob),
      verification: p.verification?.status || 'none',
      suspended: Boolean(p.suspended),
      photo: p.photos?.[0] ? photoUrl(p.photos[0]) : null,
      reports: reports.filter((x) => x.target === p.id).length
    }))
    .sort((a, b) => b.reports - a.reports || a.name.localeCompare(b.name));

  return ok({
    queue,
    photoChanges,
    reports: openReports,
    members,
    stats: {
      profiles: profiles.length,
      verified: profiles.filter((p) => p.verification?.status === 'verified').length,
      plans: plans.filter((p) => p.status === 'open' && Date.parse(p.startsAt) > Date.now()).length,
      matches: matches.length
    }
  });
}

// { action: verify | reject | seen-photos | resolve | suspend | unsuspend, profileId?, reportId?, note? }
export async function PATCH(request) {
  if (!requireAdmin(request)) return fail('Admin sign-in required.', 401);
  const body = await request.json().catch(() => ({}));
  const profiles = await load('profiles');
  const p = profiles.find((x) => x.id === body.profileId);
  const now = new Date().toISOString();

  switch (body.action) {
    case 'verify':
    case 'reject': {
      if (!p || p.verification?.status !== 'pending') return fail('Nothing to review.', 404);
      p.verification =
        body.action === 'verify'
          ? { status: 'verified', decidedAt: now }
          : { status: 'rejected', decidedAt: now, note: String(body.note || 'The selfie did not match your photos or the pose. Please try again.').slice(0, 300) };
      await deleteSelfie(p.id); // never kept after the decision
      break;
    }
    case 'seen-photos': {
      if (!p) return fail('Profile not found.', 404);
      if (p.verification) delete p.verification.photosChangedAt;
      break;
    }
    case 'suspend':
    case 'unsuspend': {
      if (!p) return fail('Profile not found.', 404);
      p.suspended = body.action === 'suspend';
      p.suspendedAt = p.suspended ? now : null;
      break;
    }
    case 'resolve': {
      const reports = await load('reports');
      const r = reports.find((x) => x.id === body.reportId);
      if (!r) return fail('Report not found.', 404);
      r.status = 'resolved';
      r.resolvedAt = now;
      r.adminNote = String(body.note || '').slice(0, 300);
      await save('reports', reports);
      return ok({});
    }
    default:
      return fail('Unknown action.');
  }
  await save('profiles', profiles);
  return ok({});
}
