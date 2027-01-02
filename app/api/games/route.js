import { NextResponse } from 'next/server';
import { getSessionFromRequest, signSession } from '../../../lib/session';
import { getUserByEmail } from '../../../lib/serverStore';
import { GAME_APP_URL, GAME_PATHS, GAME_PASS_TTL_SECONDS } from '../../../lib/games';

export const dynamic = 'force-dynamic';

// Games are open to everyone: no sign-in or approval needed. Every visitor
// gets play links carrying a signed, expiring pass. Signed-in members play
// under their own name; only the club admin also gets the organizer (host) link.
export async function GET(request) {
  const session = getSessionFromRequest(request);
  const isAdmin = session?.role === 'admin';

  let name = 'Player';
  if (isAdmin) name = 'Club Admin';
  else if (session?.email) name = (await getUserByEmail(session.email))?.name || 'Runner';

  // `kind` marks this as a game pass: lib/session.js refuses to accept it
  // as a website sign-in, so a pass that leaks from a URL can't be used to
  // act as a member here.
  // Play links never carry organizer rights, even the admin's: a play link
  // that gets shared or screenshotted must not open the organizer screen.
  const passFor = (admin) => signSession(
    { kind: 'game-pass', email: session?.email || 'guest', admin, name },
    GAME_PASS_TTL_SECONDS
  );
  // The pass rides in the URL fragment (#pass=), which browsers never send
  // to a server, so it stays out of hosting logs and Referer headers.
  const play = `#pass=${encodeURIComponent(passFor(false))}`;
  const host = isAdmin ? `#pass=${encodeURIComponent(passFor(true))}` : null;
  const links = Object.fromEntries(Object.entries(GAME_PATHS).map(([id, path]) => [id, {
    playUrl: `${GAME_APP_URL}/${path}${play}`,
    ...(host ? { hostUrl: `${GAME_APP_URL}/${path}/admin${host}` } : {})
  }]));

  return NextResponse.json({ success: true, signedIn: Boolean(session), access: true, status: 'open', links });
}
