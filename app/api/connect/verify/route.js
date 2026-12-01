import { MIN_PHOTOS, PHOTO_MAX_BYTES, ageFrom, MIN_AGE } from '../../../../lib/connect';
import { save, ownView, newChallenge, saveSelfie } from '../../../../lib/connectStore';
import { parsePosterDataUrl } from '../../../../lib/posters';
import { member, ok, fail } from '../../../../lib/connectApi';
import { rateLimit } from '../../../../lib/security';

export const dynamic = 'force-dynamic';

// Verification, step 1: get a pose to copy in a live selfie.
// Step 2: send the selfie. Club Admin compares it with the profile photos
// and approves (verified badge) or rejects with a note. No ID document is
// ever asked for or stored here.
export async function POST(request) {
  const m = await member(request);
  if (m.error) return m.error;
  const me = m.profile;
  const body = await request.json().catch(() => ({}));

  if (body.action === 'challenge') {
    const limited = await rateLimit(`connect-challenge:${m.email}`, 10, 3600);
    if (limited) return limited;
    if (me.verification?.status === 'verified') return fail('You are already verified.');
    if (me.verification?.status === 'pending') return fail('Your selfie is with Club Admin. Hang tight.');
    me.verification = { ...(me.verification || {}), challenge: newChallenge(), challengeAt: new Date().toISOString() };
    await save('profiles', m.profiles);
    return ok({ profile: ownView(me) });
  }

  const limited = await rateLimit(`connect-verify:${m.email}`, 6, 3600);
  if (limited) return limited;
  if (!me.verification?.challenge) return fail('Get your pose first.');
  if ((me.photos || []).length < MIN_PHOTOS) return fail(`Add at least ${MIN_PHOTOS} photos before verifying.`);
  if (ageFrom(me.dob) < MIN_AGE) return fail('Chase Club Connect is only for people 18 and over.');
  if (body.confirm18 !== true || body.consent !== true) return fail('Please confirm both boxes.');
  const parsed = parsePosterDataUrl(body.selfie);
  if (!parsed) return fail('Take a selfie with your camera.');
  if (parsed.bytes > PHOTO_MAX_BYTES) return fail('That photo is too large. Try again.', 413);

  await saveSelfie(me.id, body.selfie);
  me.verification = {
    status: 'pending',
    challenge: me.verification.challenge,
    submittedAt: new Date().toISOString(),
    confirmed18At: new Date().toISOString()
  };
  await save('profiles', m.profiles);
  return ok({ profile: ownView(me) });
}
