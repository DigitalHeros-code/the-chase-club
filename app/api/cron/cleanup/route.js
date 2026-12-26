import { cronAllowed } from '../../../../lib/cron';
import { changeRaces, hybridV2 } from '../../../../lib/raceStore';
import { changeHybrid } from '../../../../lib/hybridStore';

export const dynamic = 'force-dynamic';

// Closes old requests and plans and deletes old data (the sweep in
// lib/raceStore.js, which also runs with every change).
export async function GET(request) {
  if (!cronAllowed(request) || !hybridV2()) return new Response('Not found', { status: 404 });
  await changeRaces(() => ({}));
  await changeHybrid(() => ({})); // calls and rooms left from the earlier page
  return Response.json({ ok: true });
}
