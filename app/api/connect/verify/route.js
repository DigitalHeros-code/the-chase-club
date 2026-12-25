import { MIN_PHOTOS, PHOTO_MAX_BYTES, ageFrom, MIN_AGE } from '../../../../lib/connect';
import { save, ownView, newChallenge, saveSelfie } from '../../../../lib/connectStore';
import { newLivenessSteps, pendingChecks } from '../../../../lib/connectVerify';
import { parsePosterDataUrl } from '../../../../lib/posters';
import { member, ok, fail, locked } from '../../../../lib/connectApi';
import { rateLimit } from '../../../../lib/security';

export const dynamic = 'force-dynamic';

const LIVE_WINDOW_MS = 5 * 60 * 1000; // the moves must be done within 5 minutes
const FRAME_MAX_BYTES = 300 * 1024;

// Verification.
//   { action: 'challenge', mode: 'live' }  → three moves picked here (turn,
//      blink, smile…). The phone checks them on the camera feed and sends a
//      still from each move.
//   { action: 'challenge', mode: 'photo' } → a pose to copy in one selfie, for
//      phones that cannot run the live check.
//   { mode, frames | selfie, confirm18, consent } → sends it to Club Admin,
//      who compares it with the profile photos. It is deleted after the decision.
// Phone and DigiLocker age checks must be done first when they are switched on.
export const POST = locked(async (request) => {
  const m = await member(request);
  if (m.error) return m.error;
  const me = m.profile;
  const body = await request.json().catch(() => ({}));
  const now = Date.now();

  if (me.verification?.status === 'verified') return fail('You are already verified.');
  if (me.verification?.status === 'pending') return fail('Your selfie is with Club Admin. Hang tight.');
  if (pendingChecks(me).length) return fail('Finish the phone and age checks first.');
  if ((me.photos || []).length < MIN_PHOTOS) return fail(`Add at least ${MIN_PHOTOS} photos before verifying.`);
  if (ageFrom(me.dob) < MIN_AGE) return fail('Chase Club Connect is only for people 18 and over.');

  if (body.action === 'challenge') {
    const limited = await rateLimit(`connect-challenge:${m.email}`, 12, 3600);
    if (limited) return limited;
    const v = { ...(me.verification || {}) };
    if (body.mode === 'photo') {
      v.challenge = newChallenge();
      v.challengeAt = new Date(now).toISOString();
    } else {
      v.liveSteps = newLivenessSteps();
      v.liveIssuedAt = new Date(now).toISOString();
    }
    me.verification = v;
    await save('profiles', m.profiles);
    return ok({ profile: ownView(me) });
  }

  const limited = await rateLimit(`connect-verify:${m.email}`, 6, 3600);
  if (limited) return limited;
  if (body.confirm18 !== true || body.consent !== true) return fail('Please confirm both boxes.');

  let stored;
  let method;
  if (body.mode === 'live') {
    const steps = me.verification?.liveSteps;
    if (!steps?.length) return fail('Start the live check first.');
    if (now - Date.parse(me.verification.liveIssuedAt) > LIVE_WINDOW_MS) return fail('That took too long. Start the live check again.');
    const frames = Array.isArray(body.frames) ? body.frames : [];
    const expected = ['front', ...steps];
    if (frames.length !== expected.length || frames.some((f, i) => f?.step !== expected[i])) return fail('The live check was not finished. Please try again.');
    for (const f of frames) {
      const parsed = parsePosterDataUrl(f.image);
      if (!parsed || parsed.mime !== 'image/jpeg') return fail('The live check sent a bad picture. Please try again.');
      if (parsed.bytes > FRAME_MAX_BYTES) return fail('The live check pictures are too large.', 413);
    }
    if (new Set(frames.map((f) => f.image)).size !== frames.length) return fail('The live check pictures are all the same. Please try again.');
    stored = { mode: 'live', frames: frames.map((f) => ({ step: f.step, image: f.image })) };
    method = 'live';
  } else {
    if (!me.verification?.challenge) return fail('Get your pose first.');
    const parsed = parsePosterDataUrl(body.selfie);
    if (!parsed) return fail('Take a selfie with your camera.');
    if (parsed.bytes > PHOTO_MAX_BYTES) return fail('That photo is too large. Try again.', 413);
    stored = { mode: 'photo', frames: [{ step: 'pose', image: body.selfie }] };
    method = 'photo';
  }

  await saveSelfie(me.id, stored);
  me.verification = {
    status: 'pending',
    method,
    challenge: method === 'photo' ? me.verification.challenge : null,
    liveSteps: method === 'live' ? me.verification.liveSteps : null,
    submittedAt: new Date(now).toISOString(),
    confirmed18At: new Date(now).toISOString()
  };
  await save('profiles', m.profiles);
  return ok({ profile: ownView(me) });
});
