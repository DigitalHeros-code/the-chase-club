import { NextResponse } from 'next/server';
import { getSessionFromRequest, signSession } from '../../../lib/session';
import { getAccess } from '../../../lib/access';
import { getUserByEmail } from '../../../lib/serverStore';
import { GAME_APP_URL, GAME_PATHS, GAME_PASS_TTL_SECONDS } from '../../../lib/games';

export const dynamic = 'force-dynamic';

// Tells the Games page where this person stands, and — only if Club Admin
// has approved them (for a run, or for the games directly) — the links to
// play, each carrying a signed pass that expires after a few hours.
export async function GET(request) {
  const session = getSessionFromRequest(request);
  if (!session) {
    return NextResponse.json({ success: true, signedIn: false, access: false, status: null });
  }

  const access = await getAccess(session);
  if (!access.gamesAccess) {
    return NextResponse.json({ success: true, signedIn: true, access: false, status: access.gamesStatus });
  }

  const user = access.isAdmin ? null : await getUserByEmail(access.email);
  // `kind` marks this as a game pass: lib/session.js refuses to accept it
  // as a website sign-in, so a pass that leaks from a URL can't be used to
  // act as the member here.
  const pass = signSession(
    {
      kind: 'game-pass',
      email: access.email,
      admin: access.isAdmin,
      name: access.isAdmin ? 'Club Admin' : user?.name || 'Runner'
    },
    GAME_PASS_TTL_SECONDS
  );
  // The pass rides in the URL fragment (#pass=), which browsers never send
  // to a server: it stays out of hosting logs and Referer headers. Only the
  // club admin gets the organizer (host) link.
  const fragment = `#pass=${encodeURIComponent(pass)}`;
  const links = Object.fromEntries(Object.entries(GAME_PATHS).map(([id, path]) => [id, {
    playUrl: `${GAME_APP_URL}/${path}${fragment}`,
    ...(access.isAdmin ? { hostUrl: `${GAME_APP_URL}/${path}/admin${fragment}` } : {})
  }]));

  return NextResponse.json({ success: true, signedIn: true, access: true, status: 'approved', links });
}
