// Vercel calls the nightly jobs with "Authorization: Bearer <CRON_SECRET>".
// Without a secret in the environment they stay shut.
import crypto from 'crypto';
export function cronAllowed(request) {
  const secret = process.env.CRON_SECRET;
  const got = Buffer.from(request.headers.get('authorization') || '');
  const want = Buffer.from(`Bearer ${secret}`);
  return Boolean(secret) && got.length === want.length && crypto.timingSafeEqual(got, want);
}
