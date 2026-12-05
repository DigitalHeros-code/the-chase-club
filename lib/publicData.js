// Server-only: what any visitor may see, shaped once and shared by the
// events API and by the server render of every page. Pages render with
// real runs, numbers and club facts in the HTML itself, so search engines,
// WhatsApp link previews and slow phones see them before any JavaScript.
import { unstable_cache, revalidateTag } from 'next/cache';
import { isPastRun, withDisplayFields } from './runs';
import { loadEvents } from './eventsStore';
import { loadRequests, slotCounts } from './access';
import { loadCollection } from './store';
import { getAllUsers } from './serverStore';
import { computeProof } from './proof';
import { siteView, AGE_RANGES, AREAS, SIGNUP_GENDERS } from './siteFacts';

// Run-day details only approved runners get (see app/api/events).
export const LOCKED_FIELDS = ['location', 'venue', 'mapsUrl', 'coords', 'reportingTime', 'schedule', 'contactName', 'contactPhone', 'privateNote'];

function toTeaser(evt, request) {
  const teaser = { ...evt, locked: true, request: request || null };
  LOCKED_FIELDS.forEach((k) => { delete teaser[k]; });
  return withDisplayFields(teaser);
}

// `access` comes from lib/access getAccess(); pass null for a guest.
export function shapeEvents(serverEvents, requests, access, now = Date.now()) {
  const counts = slotCounts(requests);
  const isAdmin = Boolean(access?.isAdmin);
  return serverEvents.map((e) => {
    if (isPastRun(e, now)) {
      if (isAdmin) return e;
      const { contactPhone, privateNote, ...pub } = e;
      return pub;
    }
    const c = counts.get(e.id) || { approved: 0, pending: 0 };
    const slots = e.spots
      ? { spotsLeft: Math.max(0, e.spots - c.approved), full: c.approved >= e.spots }
      : { spotsLeft: null, full: false };
    if (isAdmin) return { ...e, ...slots, approvedCount: c.approved, pendingCount: c.pending };
    const status = access?.runStatus?.get(e.id) || null;
    return status === 'approved' ? { ...e, ...slots, request: 'approved' } : toTeaser({ ...e, ...slots }, status);
  });
}

export const PUBLIC_TAG = 'public-snapshot';

async function buildSnapshot() {
  const [events, requests, users, settings] = await Promise.all([
    loadEvents(),
    loadRequests(),
    getAllUsers().catch(() => []),
    loadCollection('settings', {})
  ]);
  const now = Date.now();
  const members = (users || []).filter((u) => u.role !== 'admin');
  return {
    events: shapeEvents(events, requests, null, now),
    proof: computeProof({
      events,
      requests,
      users: members,
      now,
      options: { ageRanges: AGE_RANGES, areas: AREAS, genders: SIGNUP_GENDERS }
    }),
    site: siteView(settings?.site),
    builtAt: now
  };
}

const cachedSnapshot = unstable_cache(buildSnapshot, ['public-snapshot-v1'], { revalidate: 60, tags: [PUBLIC_TAG] });

// Never throws: a page still renders (and the browser fetches as before)
// if the store is unreachable.
export async function loadPublicSnapshot() {
  try {
    return await cachedSnapshot();
  } catch (err) {
    console.error('[publicData] snapshot failed:', err?.message || err);
    return { events: [], proof: null, site: siteView(null), builtAt: Date.now() };
  }
}

// Call after the admin changes runs, approvals or site facts.
export function refreshPublicSnapshot() {
  try { revalidateTag(PUBLIC_TAG); } catch { /* outside a request: nothing cached */ }
}
