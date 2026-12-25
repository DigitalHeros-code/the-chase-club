import { NextResponse } from 'next/server';
import { load, save, deletePhoto, deleteSelfie } from '../../../../lib/connectStore';
import { ageCheckOn, digilockerStart, digilockerTakeState, digilockerFinish } from '../../../../lib/connectVerify';
import { ageFrom, MIN_AGE } from '../../../../lib/connect';
import { member, ok, fail, locked } from '../../../../lib/connectApi';
import { rateLimit, clientIp } from '../../../../lib/security';

export const dynamic = 'force-dynamic';

// Age check through DigiLocker. POST starts it and returns DigiLocker's
// consent page; DigiLocker sends the person back here (GET) with a code.
// We keep only the birth date and a fingerprint of the DigiLocker account
// (so one person cannot verify many profiles). No document, no Aadhaar
// number, no DigiLocker name or photo is fetched or stored.
export async function POST(request) {
  const m = await member(request);
  if (m.error) return m.error;
  if (!ageCheckOn()) return fail('The age check is not switched on yet.', 503);
  if (m.profile.idCheck?.status === 'verified') return fail('Your age is already confirmed.');
  const limited = await rateLimit(`connect-dl:${m.email}`, 6, 3600);
  if (limited) return limited;
  return ok({ url: await digilockerStart(m.profile.id) });
}

const back = (request, result) => NextResponse.redirect(new URL(`/connect?tab=profile&age=${result}`, request.url), 303);

export const GET = locked(async (request) => {
  const limited = await rateLimit(`connect-dl-back:${clientIp(request)}`, 20, 3600);
  if (limited) return limited;
  const url = new URL(request.url);
  const state = await digilockerTakeState(url.searchParams.get('state'));
  if (!state) return back(request, 'expired');
  const code = url.searchParams.get('code');
  if (!code) return back(request, 'cancelled'); // the person said no on DigiLocker

  const result = await digilockerFinish(code, state.verifier);
  if (result.error) return back(request, result.error === 'nodob' ? 'nodob' : 'failed');

  const profiles = await load('profiles');
  const me = profiles.find((p) => p.id === state.profileId);
  if (!me) return back(request, 'failed');
  if (profiles.some((p) => p.id !== me.id && p.idCheck?.fingerprint === result.fingerprint)) return back(request, 'used');

  const at = new Date().toISOString();
  if (ageFrom(result.dob) < MIN_AGE) {
    // Under 18: Connect is closed to them and their photos are erased. Only
    // this marker stays, so the same DigiLocker account cannot try again.
    await Promise.all((me.photos || []).map(deletePhoto));
    await deleteSelfie(me.id);
    me.photos = [];
    me.idCheck = { status: 'under18', at, fingerprint: result.fingerprint };
    me.suspended = true;
    me.suspendedAt = at;
    await save('profiles', profiles);
    return back(request, 'under18');
  }

  const dobCorrected = me.dob !== result.dob;
  if (dobCorrected) {
    me.dob = result.dob;
    // A verified badge was earned with the old age shown; check again.
    if (me.verification?.status === 'verified') me.verification = { status: 'none', note: 'Your birth date was corrected by DigiLocker, so please do the live selfie again.' };
  }
  me.idCheck = { status: 'verified', at, dob: result.dob, fingerprint: result.fingerprint, dobCorrected };
  await save('profiles', profiles);
  return back(request, dobCorrected ? 'corrected' : 'ok');
});
