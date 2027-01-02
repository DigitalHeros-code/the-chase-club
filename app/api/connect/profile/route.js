import { validateProfile, personalityOf, MIN_PHOTOS } from '../../../../lib/connect';
import { load, save, newId, ownView, deletePhoto, deleteSelfie, deleteChat } from '../../../../lib/connectStore';
import { member, ok, fail, locked } from '../../../../lib/connectApi';
import { rateLimit } from '../../../../lib/security';
import { CONSENT_VERSION } from '../../../../lib/legal';
import { hybridV2, loadRaces, idByEmail } from '../../../../lib/raceStore';
import { loadPhoto, savePhoto } from '../../../../lib/connectStore';

// One ID for Hybrid and Connect: a new Connect profile starts from an approved
// Chase ID (name, birth date, both photos and the checked selfie).
async function chaseId(email) {
  if (!hybridV2()) return undefined;
  const u = idByEmail(await loadRaces(), email);
  return u ? { st: u.st, on: u.connectOn, name: u.firstName, dob: u.dob, photos: u.photos } : { st: 'none', on: false };
}

export const dynamic = 'force-dynamic';

// Your own Connect profile (or null if you have not made one yet).
export async function GET(request) {
  const m = await member(request, { needProfile: false });
  if (m.error) return m.error;
  const chase = await chaseId(m.email);
  if (chase) delete chase.photos;
  return ok({ profile: ownView(m.profile), chase });
}

// Create or update your profile. Photos are uploaded separately
// (/api/connect/photos); their order is saved here.
export const PUT = locked(async (request) => {
  const m = await member(request, { needProfile: false });
  if (m.error) return m.error;
  const limited = await rateLimit(`connect-profile:${m.email}`, 60, 3600);
  if (limited) return limited;

  const body = await request.json().catch(() => ({}));
  const chase = m.profile ? undefined : await chaseId(m.email);
  if (chase) {
    if (chase.st !== 'approved') return fail('Make your Chase ID first. The same ID works for Hybrid and Connect.', 403, { code: 'chase_id' });
    if (!chase.on) return fail('Turn on "Use this ID in Connect" on your Chase ID first.', 403, { code: 'chase_id' });
    body.name = chase.name;
    body.dob = chase.dob;
  }
  const { values, errors } = validateProfile(body);
  const first = Object.values(errors)[0];
  if (first) return fail(first, 400, { fields: errors });

  // Explicit, recorded consent (DPDP Act): needed to make a profile; an
  // older version is upgraded whenever the person ticks the box again.
  if (!m.profile && body.consent !== true) return fail('Please tick the box to agree to the Connect rules and Privacy Policy.', 400, { code: 'consent' });

  // Once DigiLocker has confirmed the birth date, it can no longer be edited.
  if (m.profile?.idCheck?.status === 'verified') values.dob = m.profile.idCheck.dob;

  const profiles = m.profiles;
  const now = new Date().toISOString();
  let profile = m.profile;
  if (!profile) {
    profile = {
      id: newId('cp'),
      email: m.email,
      photos: [],
      verification: { status: 'none' },
      blocked: [],
      suspended: false,
      createdAt: now
    };
    if (chase) {
      // Copies, so deleting one side never empties the other.
      for (const id of chase.photos) {
        const copy = newId('cph');
        await savePhoto(copy, await loadPhoto(id));
        profile.photos.push(copy);
      }
      profile.verification = { status: 'verified', decidedAt: now, method: 'chase-id' };
    }
    profiles.push(profile);
  }

  // A changed birth date or new name after verification needs a fresh check.
  const identityChanged = m.profile && profile.verification?.status === 'verified' && (profile.dob !== values.dob || profile.name !== values.name);

  Object.assign(profile, values, { personality: personalityOf(values.quiz), updatedAt: now });
  if (body.consent === true) profile.consent = { version: CONSENT_VERSION, at: now };
  if (Array.isArray(body.photoOrder)) {
    const order = body.photoOrder.filter((id) => profile.photos.includes(id));
    profile.photos = [...order, ...profile.photos.filter((id) => !order.includes(id))];
  }
  if (identityChanged) profile.verification = { status: 'none', note: 'Your name or birth date changed, so please verify again.' };

  await save('profiles', profiles);
  return ok({ profile: ownView(profile), needsPhotos: profile.photos.length < MIN_PHOTOS });
});

// Delete everything: profile, photos, selfie, decisions, matches and chats.
// Plans you host are cancelled; your requests on others' plans are removed.
export const DELETE = locked(async (request) => {
  const m = await member(request);
  if (m.error) return m.error;
  const me = m.profile;

  await Promise.all((me.photos || []).map(deletePhoto));
  await deleteSelfie(me.id);
  await save('profiles', m.profiles.filter((p) => p.id !== me.id));

  const decisions = await load('decisions');
  await save('decisions', decisions.filter((d) => d.from !== me.id && d.to !== me.id));

  const links = await load('links');
  await save('links', links.filter((x) => x.from !== me.id && x.to !== me.id));

  const matches = await load('matches');
  const mine = matches.filter((x) => x.a === me.id || x.b === me.id);
  await Promise.all(mine.map((x) => deleteChat(x.id)));
  await save('matches', matches.filter((x) => !mine.includes(x)));

  const plans = await load('plans');
  await save(
    'plans',
    plans.map((p) =>
      p.hostId === me.id
        ? { ...p, status: 'cancelled', meetPoint: '', requests: [] }
        : { ...p, requests: (p.requests || []).filter((r) => r.profileId !== me.id) }
    )
  );
  return ok({ deleted: true });
});
