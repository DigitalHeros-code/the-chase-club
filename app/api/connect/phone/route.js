import { save, ownView } from '../../../../lib/connectStore';
import { phoneCheckOn, normalizePhone, phoneFingerprint, sendPhoneCode, checkPhoneCode } from '../../../../lib/connectVerify';
import { member, ok, fail, locked } from '../../../../lib/connectApi';
import { rateLimit } from '../../../../lib/security';

export const dynamic = 'force-dynamic';

// Phone check by SMS code (Twilio Verify).
//   { action: 'send', phone }        → texts a code
//   { action: 'check', phone, code } → marks the number verified
// One number can back only one Connect profile, so a paused member cannot
// come back with a new email. We keep a keyed fingerprint and the last two
// digits, never the number itself.
export const POST = locked(async (request) => {
  const m = await member(request);
  if (m.error) return m.error;
  if (!phoneCheckOn()) return fail('The phone check is not switched on yet.', 503);
  const me = m.profile;
  const body = await request.json().catch(() => ({}));
  const e164 = normalizePhone(body.phone);
  if (!e164) return fail('Enter a 10-digit Indian mobile number.');
  const fp = phoneFingerprint(e164);
  const taken = m.profiles.some((p) => p.id !== me.id && p.phone?.hash === fp);
  if (taken) return fail('This number is already used by another Connect profile.');

  if (body.action === 'send') {
    const limited = (await rateLimit(`connect-otp:${m.email}`, 5, 3600)) || (await rateLimit(`connect-otp-num:${fp}`, 5, 3600));
    if (limited) return limited;
    const sent = await sendPhoneCode(e164);
    if (sent.error) return fail(sent.error, 502);
    me.phonePending = { hash: fp, last2: e164.slice(-2), sentAt: new Date().toISOString() };
    await save('profiles', m.profiles);
    return ok({ profile: ownView(me) });
  }

  if (body.action === 'check') {
    const limited = await rateLimit(`connect-otp-check:${m.email}`, 10, 3600);
    if (limited) return limited;
    if (me.phonePending?.hash !== fp) return fail('Send a code to this number first.');
    if (!(await checkPhoneCode(e164, body.code))) return fail('That code is wrong or has expired.');
    me.phone = { hash: fp, last2: e164.slice(-2), verifiedAt: new Date().toISOString() };
    delete me.phonePending;
    await save('profiles', m.profiles);
    return ok({ profile: ownView(me) });
  }

  return fail('Unknown action.');
});
