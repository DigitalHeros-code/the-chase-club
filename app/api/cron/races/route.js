import { cronAllowed } from '../../../../lib/cron';
import { changeRaces, hybridV2 } from '../../../../lib/raceStore';
import { applyFeeds, readFeeds } from '../../../../lib/raceFeeds';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

// Nightly race check, 3:00 am in India (vercel.json).
export async function GET(request) {
  if (!cronAllowed(request) || !hybridV2()) return new Response('Not found', { status: 404 });
  const results = await readFeeds();
  await changeRaces((s, out) => { applyFeeds(s, out, results); return {}; });
  return Response.json({ ok: true, feeds: results.map(({ series, rows, error }) => ({ series, rows: rows?.length || 0, error })) });
}
