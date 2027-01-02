import { NextResponse } from 'next/server';
import { keyedHash, verifySession } from '../../../../lib/session';
import { normalizeEmail } from '../../../../lib/serverStore';
import { GAME_APP_URL } from '../../../../lib/games';
import { clientIp, rateLimit } from '../../../../lib/security';

export const dynamic = 'force-dynamic';

// The game app calls this with the pass it was opened with (#pass=...):
//   GET /api/games/verify?pass=<pass>  ->  { valid: true, name, admin, member } | { valid: false }
// `member` is an anonymous, stable key per signed-in member (null for guests),
// so the game can keep one seat per member and make a kick stick.
// Games are open to everyone, so any genuine, unexpired pass from /api/games
// is valid. Admin (host) rights still require the configured admin email.
const cors = {
  'Access-Control-Allow-Origin': GAME_APP_URL,
  'Access-Control-Allow-Methods': 'GET, OPTIONS',
  Vary: 'Origin'
};

export function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: cors });
}

export async function GET(request) {
  const limited = await rateLimit(`game-verify:${clientIp(request)}`, 3000, 600);
  if (limited) return limited;

  const pass = new URL(request.url).searchParams.get('pass');
  const payload = verifySession(pass);
  if (!payload || payload.kind !== 'game-pass') {
    return NextResponse.json({ valid: false }, { status: 401, headers: cors });
  }

  const adminEmail = process.env.ADMIN_EMAIL;
  const admin = Boolean(payload.admin && adminEmail && normalizeEmail(payload.email) === normalizeEmail(adminEmail));
  const member = payload.email && payload.email !== 'guest' ? keyedHash(normalizeEmail(payload.email), 'game-member') : null;
  return NextResponse.json({ valid: true, name: payload.name || 'Player', admin, member, ...(admin ? { email: normalizeEmail(adminEmail) } : {}) }, { headers: cors });
}
