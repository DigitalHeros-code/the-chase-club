// Real, verifiable sessions: an HMAC-signed, expiring token instead of the
// old decorative "chase_session_<email>_<timestamp>" string that no route
// ever checked. Every route that mutates data or returns private data must
// call requireAdmin()/requireSession() and bail out if it returns null.
import crypto from 'crypto';

const SECRET = process.env.SESSION_SECRET;

if (!SECRET) {
  // Sessions still work (using a per-boot random secret) so local dev never
  // hard-crashes, but every restart invalidates existing tokens, and this
  // must never happen in production — set SESSION_SECRET in the real env.
  console.warn('[session] SESSION_SECRET is not set. Set it in .env.local (and in Vercel env vars for production) or all sessions will be invalidated on every restart/cold start.');
}
const g = globalThis;
if (!g.__chaseFallbackSecret) g.__chaseFallbackSecret = crypto.randomBytes(32).toString('hex');
const effectiveSecret = SECRET || g.__chaseFallbackSecret;

const DEFAULT_TTL_SECONDS = 60 * 60 * 24 * 30; // 30 days

/** A keyed, one-way fingerprint (phone numbers, DigiLocker ids): lets us spot
 *  the same value twice without storing the value itself. */
export function keyedHash(value, purpose = 'id') {
  return crypto.createHmac('sha256', effectiveSecret).update(`${purpose}:${value}`).digest('base64url');
}

function sign(encoded) {
  return crypto.createHmac('sha256', effectiveSecret).update(encoded).digest('base64url');
}

export function signSession(payload, ttlSeconds = DEFAULT_TTL_SECONDS) {
  const body = { ...payload, iat: Date.now(), exp: Date.now() + ttlSeconds * 1000 };
  const encoded = Buffer.from(JSON.stringify(body)).toString('base64url');
  return `${encoded}.${sign(encoded)}`;
}

export function verifySession(token) {
  if (!token || typeof token !== 'string' || !token.includes('.')) return null;
  const [encoded, sig] = token.split('.');
  if (!encoded || !sig) return null;

  const expected = sign(encoded);
  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expected);
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }

  try {
    const payload = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf-8'));
    if (!payload.exp || Date.now() > payload.exp) return null;
    return payload;
  } catch {
    return null;
  }
}

export function getSessionFromRequest(request) {
  const header = request.headers.get('authorization') || '';
  const token = header.startsWith('Bearer ') ? header.slice(7).trim() : null;
  const payload = verifySession(token);
  // Tokens signed for another purpose (e.g. a game pass, which travels in a
  // URL to the game app) are never accepted as a website sign-in.
  if (!payload || payload.kind || !payload.email) return null;
  return payload;
}

// Returns the verified session when it belongs to the admin, otherwise null.
export function requireAdmin(request) {
  const session = getSessionFromRequest(request);
  return session && session.role === 'admin' ? session : null;
}

// Returns any verified, non-expired session (admin or runner), otherwise null.
export function requireSession(request) {
  return getSessionFromRequest(request);
}
