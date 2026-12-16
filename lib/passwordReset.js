// Forgot-password codes: a 6-digit one-time code emailed to the member.
// Only a keyed hash of the code is stored, it expires after 10 minutes, it
// allows 5 wrong guesses, and it is deleted as soon as it is used.
import crypto from 'crypto';
import { loadBlob, saveBlob, deleteBlob } from './store';
import { keyedHash } from './session';
import { normalizeEmail } from './serverStore';

export const CODE_TTL_MS = 10 * 60 * 1000;
export const MAX_TRIES = 5;

const blobName = (email) => `pwreset-${keyedHash(normalizeEmail(email), 'pwreset-key')}`;
const codeHash = (email, code) => keyedHash(`${normalizeEmail(email)}:${code}`, 'pwreset-code');

export async function createResetCode(email) {
  const code = String(crypto.randomInt(0, 1000000)).padStart(6, '0');
  await saveBlob(blobName(email), { hash: codeHash(email, code), exp: Date.now() + CODE_TTL_MS, tries: 0 });
  return code;
}

// Returns { ok: true } or { ok: false, error }. A good code is used up.
export async function checkResetCode(email, rawCode) {
  const code = String(rawCode ?? '').replace(/\D/g, '');
  const name = blobName(email);
  const saved = await loadBlob(name);
  if (!saved || !saved.hash) {
    return { ok: false, error: 'No active code for this email. Tap "Send code" to get a new one.' };
  }
  if (Date.now() > saved.exp) {
    await deleteBlob(name);
    return { ok: false, error: 'That code has expired. Tap "Resend code" to get a new one.' };
  }
  if (saved.tries >= MAX_TRIES) {
    await deleteBlob(name);
    return { ok: false, error: 'Too many wrong codes. Tap "Resend code" to get a new one.' };
  }

  const a = Buffer.from(codeHash(email, code));
  const b = Buffer.from(saved.hash);
  const match = code.length === 6 && a.length === b.length && crypto.timingSafeEqual(a, b);
  if (!match) {
    saved.tries += 1;
    const left = MAX_TRIES - saved.tries;
    if (left <= 0) {
      await deleteBlob(name);
      return { ok: false, error: 'Too many wrong codes. Tap "Resend code" to get a new one.' };
    }
    await saveBlob(name, saved);
    return { ok: false, error: `That code is not right. ${left} ${left === 1 ? 'try' : 'tries'} left.` };
  }

  await deleteBlob(name);
  return { ok: true };
}
