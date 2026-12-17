// Server-only: what any visitor may see, shaped once and shared by the
// events API and by the server render of every page. Pages render with
// real runs, numbers and club facts in the HTML itself, so search engines,
// WhatsApp link previews and slow phones see them before any JavaScript.
import { isPastRun, withDisplayFields, currentTier } from './runs';
import { loadEvents } from './eventsStore';
import { loadRequests, slotCounts } from './access';
import { loadCollection } from './store';
import { getAllUsers } from './serverStore';
import { computeProof } from './proof';
import { siteView, AGE_RANGES, AREAS, SIGNUP_GENDERS } from './siteFacts';

// Run-day details only approved runners get (see app/api/events).
export const LOCKED_FIELDS = ['location', 'venue', 'mapsUrl', 'coords', 'reportingTime', 'schedule', 'contactName', 'contactPhone', 'privateNote'];

// Price steps show everyone else just today's price, in the normal price
// fields (how many slots each step has is for Club Admin).
function withPublicPrice(evt, approved) {
  const { priceTiers, ...run } = evt;
  if (!priceTiers?.length) return run;
  const { price } = currentTier(evt, approved);
  return { ...run, priceFrom: price || null, priceLabel: price ? `₹${price}` : '' };
}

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
      return withPublicPrice(pub, 0);
    }
    const c = counts.get(e.id) || { approved: 0, pending: 0 };
    const full = Boolean(e.spots) && c.approved >= e.spots;
    if (isAdmin) {
      const spotsLeft = e.spots ? Math.max(0, e.spots - c.approved) : null;
      return { ...e, spotsLeft, full, approvedCount: c.approved, pendingCount: c.pending, tier: currentTier(e, c.approved) };
    }
    // How many spots a run has and how many are filled is for Club Admin
    // only. Everyone else just gets `full`, so registration can close.
    const { spots, ...run } = withPublicPrice(e, c.approved);
    const status = access?.runStatus?.get(e.id) || null;
    return status === 'approved' ? { ...run, full, request: 'approved' } : toTeaser({ ...run, full }, status);
  });
}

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

// A short in-memory cache per server instance. (Next's unstable_cache is
// not used: inside it the Redis client's no-store requests came back empty
// on Vercel and the empty result was cached.)
const TTL_MS = 30 * 1000;
const g = globalThis;
if (!g.__chasePublicSnapshot) g.__chasePublicSnapshot = { at: 0, data: null, pending: null };

// Never throws: a page still renders (and the browser fetches as before)
// if the store is unreachable.
export async function loadPublicSnapshot() {
  const c = g.__chasePublicSnapshot;
  if (c.data && Date.now() - c.at < TTL_MS) return c.data;
  if (!c.pending) {
    c.pending = buildSnapshot()
      .then((data) => { c.data = data; c.at = Date.now(); return data; })
      .finally(() => { c.pending = null; });
  }
  try {
    return await c.pending;
  } catch (err) {
    console.error('[publicData] snapshot failed:', err?.message || err);
    return c.data || { events: [], proof: null, site: siteView(null), builtAt: Date.now() };
  }
}

// Call after the admin changes runs, approvals or site facts. Clears this
// instance's copy; other instances catch up within 30 seconds.
export function refreshPublicSnapshot() {
  g.__chasePublicSnapshot.at = 0;
}
