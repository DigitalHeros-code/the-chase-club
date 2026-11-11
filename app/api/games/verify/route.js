import { NextResponse } from 'next/server';
import { verifySession } from '../../../../lib/session';
import { getAccess } from '../../../../lib/access';
import { GAME_APP_URL } from '../../../../lib/games';
import { clientIp, rateLimit } from '../../../../lib/security';

export const dynamic = 'force-dynamic';

// The game app calls this with the pass it was opened with (#pass=...), to
// confirm the player is an approved club member:
//   GET /api/games/verify?pass=<pass>  ->  { valid: true, name, admin } | { valid: false }
// The game server checks every player from one IP, so the per-IP cap is
// high; it only exists to stop someone hammering the endpoint.
// Access is re-checked live, so a pass stops working the moment Club Admin
// rejects the person.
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

  const access = await getAccess({ email: payload.email, role: payload.admin ? 'admin' : 'member' });
  if (!access.gamesAccess) {
    return NextResponse.json({ valid: false }, { status: 401, headers: cors });
  }
  return NextResponse.json({ valid: true, name: payload.name, admin: access.isAdmin }, { headers: cors });
}
