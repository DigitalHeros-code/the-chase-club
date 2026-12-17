import { NextResponse } from 'next/server';
import { saveCollection, withLock } from '../../../lib/store';
import { getSessionFromRequest, requireAdmin } from '../../../lib/session';
import { withDisplayFields, parseCoords, parseSchedule, runPosters, parsePriceTiers, tierSpots, MAX_POSTERS } from '../../../lib/runs';
import { EVENTS_KEY, loadEvents } from '../../../lib/eventsStore';
import { getAccess, loadRequests } from '../../../lib/access';
import { shapeEvents, refreshPublicSnapshot } from '../../../lib/publicData';
import { toMobile } from '../../../lib/registration';
import { deletePoster, posterIdFromUrl } from '../../../lib/posters';

// Only fields the admin form can set are accepted from the client.
const EDITABLE_FIELDS = [
  'title', 'runNumber', 'dateISO', 'startTime', 'venue', 'location', 'mapsUrl', 'distance',
  'category', 'partner', 'priceFrom', 'priceLabel', 'priceTiers', 'spots', 'status', 'pacers', 'description', 'posterUrl', 'posterUrls',
  'reportingTime', 'schedule', 'coords', 'contactName', 'contactPhone', 'privateNote',
  // Public: the area people can see before approval, the finish time, what
  // the price includes, and (after the run) how many came.
  'area', 'endTime', 'included', 'headcount'
];

// Deletes posters the old version of a run had that the new one dropped.
async function dropRemovedPosters(before, after) {
  const keep = new Set(runPosters(after));
  await Promise.all(runPosters(before).filter((u) => !keep.has(u)).map(deletePoster));
}

const clip = (v, max) => String(v ?? '').trim().slice(0, max);

function sanitize(body) {
  const out = {};
  EDITABLE_FIELDS.forEach((k) => {
    if (body[k] !== undefined) out[k] = body[k];
  });
  if (out.runNumber !== undefined) out.runNumber = Number(out.runNumber) || null;
  if (out.priceFrom !== undefined) out.priceFrom = Number(out.priceFrom) || null;
  if (out.spots !== undefined) out.spots = Number(out.spots) || null;
  // With price steps, the steps add up to the number of spots.
  if (out.priceTiers !== undefined) {
    out.priceTiers = parsePriceTiers(out.priceTiers);
    if (out.priceTiers.length) out.spots = tierSpots(out.priceTiers);
  }
  if (out.pacers !== undefined && !Array.isArray(out.pacers)) out.pacers = [];
  if (out.status && !['upcoming', 'ongoing', 'completed'].includes(out.status)) out.status = 'upcoming';
  // Posters: `posterUrls` (first = cover) is the source of truth; a lone
  // `posterUrl` from an older client is treated as a one-poster list.
  // `posterUrl` is kept in step with the cover for older readers.
  if (out.posterUrls !== undefined || out.posterUrl !== undefined) {
    const raw = Array.isArray(out.posterUrls) ? out.posterUrls : out.posterUrl ? [out.posterUrl] : [];
    out.posterUrls = [...new Set(raw.filter((u) => posterIdFromUrl(u)))].slice(0, MAX_POSTERS);
    out.posterUrl = out.posterUrls[0] || '';
  }
  if (out.reportingTime !== undefined) out.reportingTime = /^\d{2}:\d{2}$/.test(out.reportingTime) ? out.reportingTime : '';
  if (out.schedule !== undefined) {
    // Accepts the parsed list or the admin's raw "06:15 | Warm-up" lines.
    const list = typeof out.schedule === 'string' ? parseSchedule(out.schedule) : Array.isArray(out.schedule) ? out.schedule : [];
    out.schedule = list.slice(0, 20)
      .map((x) => ({ time: clip(x?.time, 20), title: clip(x?.title, 140) }))
      .filter((x) => x.title);
  }
  if (out.coords !== undefined) {
    const c = parseCoords(out.coords);
    out.coords = c ? `${c.lat}, ${c.lng}` : '';
  }
  if (out.contactName !== undefined) out.contactName = clip(out.contactName, 60);
  if (out.contactPhone !== undefined) out.contactPhone = /^[6-9]\d{9}$/.test(toMobile(out.contactPhone)) ? toMobile(out.contactPhone) : '';
  if (out.privateNote !== undefined) out.privateNote = clip(out.privateNote, 800);
  if (out.area !== undefined) out.area = clip(out.area, 80);
  if (out.endTime !== undefined) out.endTime = /^\d{2}:\d{2}$/.test(out.endTime) ? out.endTime : '';
  if (out.included !== undefined) out.included = clip(out.included, 200);
  if (out.headcount !== undefined) out.headcount = Math.max(0, Math.min(5000, Math.round(Number(out.headcount) || 0))) || null;
  return out;
}

// Upcoming runs are public apart from the run-day details: anyone can see
// the poster, date and description and register from the site. The meet
// point, venue, map pin, reporting time, activity plan, on-ground contact
// and runner note are only sent once Club Admin approves that person's
// registration (lib/publicData.js LOCKED_FIELDS). Runs that have already
// happened are the club's public track record and are shown in full
// (minus the contact number and runner note).
export async function GET(request) {
  // The requester's identity comes from their verified session — never from
  // an unauthenticated query param.
  const access = await getAccess(getSessionFromRequest(request));
  const events = shapeEvents(await loadEvents(), await loadRequests(), access);
  return NextResponse.json({ success: true, events, full: access.isAdmin });
}

// Club Admin only, and one change to the run list at a time.
const adminChange = (change) => async (request) => {
  if (!requireAdmin(request)) {
    return NextResponse.json({ success: false, error: 'Admin sign-in required.' }, { status: 401 });
  }
  return withLock(EVENTS_KEY, () => change(request));
};
export const POST = adminChange(createRun);
export const PUT = adminChange(editRun);
export const DELETE = adminChange(removeRun);

async function createRun(request) {
  try {
    const body = await request.json();

    if (body.action === 'clear_all') {
      const all = await loadEvents();
      await saveCollection(EVENTS_KEY, []);
      await Promise.all(all.flatMap((e) => runPosters(e)).map(deletePoster));
      refreshPublicSnapshot();
      return NextResponse.json({ success: true, events: [] });
    }

    const serverEvents = await loadEvents();
    const newEvent = withDisplayFields({
      status: 'upcoming',
      ...sanitize(body),
      id: body.id || 'evt-' + Date.now()
    });
    const replaced = serverEvents.find((e) => e.id === newEvent.id);
    const updated = [newEvent, ...serverEvents.filter((e) => e.id !== newEvent.id)];
    await saveCollection(EVENTS_KEY, updated);
    if (replaced) await dropRemovedPosters(replaced, newEvent);
    refreshPublicSnapshot();
    return NextResponse.json({ success: true, event: newEvent, events: updated });
  } catch (error) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

async function editRun(request) {
  try {
    const body = await request.json();
    if (!body.id) {
      return NextResponse.json({ success: false, error: 'Missing run id.' }, { status: 400 });
    }
    const serverEvents = await loadEvents();
    const existing = serverEvents.find((e) => e.id === body.id);
    if (!existing) {
      return NextResponse.json({ success: false, error: 'Run not found.' }, { status: 404 });
    }
    const event = withDisplayFields({ ...existing, ...sanitize(body), id: existing.id });
    const updated = serverEvents.map((e) => (e.id === event.id ? event : e));
    await saveCollection(EVENTS_KEY, updated);
    await dropRemovedPosters(existing, event);
    refreshPublicSnapshot();
    return NextResponse.json({ success: true, event, events: updated });
  } catch (error) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

async function removeRun(request) {
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');
    const serverEvents = await loadEvents();
    const removed = id ? serverEvents.find((e) => e.id === id) : null;
    const updated = id ? serverEvents.filter((e) => e.id !== id) : serverEvents;
    if (id) await saveCollection(EVENTS_KEY, updated);
    if (removed) await dropRemovedPosters(removed, null);
    refreshPublicSnapshot();
    return NextResponse.json({ success: true, events: updated });
  } catch (error) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
