// Server-only loader for the run list, shared by the events and requests
// API routes. Backed by the shared store (Redis in production,
// data/events.json in local dev). On first load after this version ships,
// the real run history is merged in once; after that the admin panel fully
// owns the list, so a run the admin deletes or edits is never resurrected.
import { loadCollection, saveCollection } from './store';
import { CLUB_RUNS } from './runs';

export const EVENTS_KEY = 'events';
const SEED_KEY = 'events_seed_version';
const SEED_VERSION = 1;

// IDs of the placeholder sessions the site shipped with. They were never
// real runs, so the one-time seed strips them out of whatever is stored.
const PLACEHOLDER_IDS = new Set(['evt-1', 'evt-2', 'evt-3', 'evt-4']);

export async function loadEvents() {
  const stored = await loadCollection(EVENTS_KEY, []);
  const seeded = Number(await loadCollection(SEED_KEY, 0)) || 0;
  if (seeded >= SEED_VERSION) return Array.isArray(stored) ? stored : [];

  const kept = (Array.isArray(stored) ? stored : []).filter((e) => !PLACEHOLDER_IDS.has(e.id));
  const ids = new Set(kept.map((e) => e.id));
  const merged = [...kept, ...CLUB_RUNS.filter((r) => !ids.has(r.id)).map((r) => ({ ...r }))];
  await saveCollection(EVENTS_KEY, merged);
  await saveCollection(SEED_KEY, SEED_VERSION);
  return merged;
}
