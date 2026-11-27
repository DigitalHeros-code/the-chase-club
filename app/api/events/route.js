import { NextResponse } from 'next/server';
import { saveCollection } from '../../../lib/store';
import { getSessionFromRequest, requireAdmin } from '../../../lib/session';
import { isPastRun, withDisplayFields, parseCoords, parseSchedule, runPosters, MAX_POSTERS } from '../../../lib/runs';
import { EVENTS_KEY, loadEvents } from '../../../lib/eventsStore';
import { getAccess, loadRequests, slotCounts } from '../../../lib/access';
import { toMobile } from '../../../lib/registration';
import { deletePoster, posterIdFromUrl } from '../../../lib/posters';

// Only fields the admin form can set are accepted from the client.
const EDITABLE_FIELDS = [
  'title', 'runNumber', 'dateISO', 'startTime', 'venue', 'location', 'mapsUrl', 'distance',
  'category', 'partner', 'priceFrom', 'priceLabel', 'spots', 'status', 'pacers', 'description', 'posterUrl', 'posterUrls',
  'reportingTime', 'schedule', 'coords', 'contactName', 'contactPhone', 'privateNote'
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
  return out;
}

// Upcoming runs are public apart from the run-day details: anyone can see
// the poster, date and description and register from the site. The meet
// point, venue, map pin, reporting time, activity plan, on-ground contact
// and runner note are only sent once Club Admin approves that person's
// registration, so they are not in devtools or the raw API response before
// then. Runs that have already happened are the club's public track record
// and are shown in full (minus the contact number).
const LOCKED_FIELDS = ['location', 'venue', 'mapsUrl', 'coords', 'reportingTime', 'schedule', 'contactName', 'contactPhone', 'privateNote'];

function toTeaser(evt, request) {
  const teaser = { ...evt, locked: true, request: request || null };
  LOCKED_FIELDS.forEach((k) => { delete teaser[k]; });
  return withDisplayFields(teaser);
}

export async function GET(request) {
  // The requester's identity comes from their verified session — never from
  // an unauthenticated query param.
  const access = await getAccess(getSessionFromRequest(request));

  const serverEvents = await loadEvents();
  const counts = slotCounts(await loadRequests());
  const now = Date.now();
  const events = serverEvents.map((e) => {
    if (isPastRun(e, now)) {
      if (access.isAdmin) return e;
      const { contactPhone, ...pub } = e;
      return pub;
    }
    // Slot figures for upcoming runs: everyone sees how many are left;
    // only the admin also sees the approved/pending split.
    const c = counts.get(e.id) || { approved: 0, pending: 0 };
    const slots = e.spots
      ? { spotsLeft: Math.max(0, e.spots - c.approved), full: c.approved >= e.spots }
      : { spotsLeft: null, full: false };
    if (access.isAdmin) return { ...e, ...slots, approvedCount: c.approved, pendingCount: c.pending };
    const status = access.runStatus.get(e.id) || null;
    return status === 'approved' ? { ...e, ...slots, request: 'approved' } : toTeaser({ ...e, ...slots }, status);
  });
  return NextResponse.json({ success: true, events, full: access.isAdmin });
}

export async function POST(request) {
  if (!requireAdmin(request)) {
    return NextResponse.json({ success: false, error: 'Admin sign-in required.' }, { status: 401 });
  }
  try {
    const body = await request.json();

    if (body.action === 'clear_all') {
      const all = await loadEvents();
      await saveCollection(EVENTS_KEY, []);
      await Promise.all(all.flatMap((e) => runPosters(e)).map(deletePoster));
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
    return NextResponse.json({ success: true, event: newEvent, events: updated });
  } catch (error) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function PUT(request) {
  if (!requireAdmin(request)) {
    return NextResponse.json({ success: false, error: 'Admin sign-in required.' }, { status: 401 });
  }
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
    return NextResponse.json({ success: true, event, events: updated });
  } catch (error) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function DELETE(request) {
  if (!requireAdmin(request)) {
    return NextResponse.json({ success: false, error: 'Admin sign-in required.' }, { status: 401 });
  }
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');
    const serverEvents = await loadEvents();
    const removed = id ? serverEvents.find((e) => e.id === id) : null;
    const updated = id ? serverEvents.filter((e) => e.id !== id) : serverEvents;
    if (id) await saveCollection(EVENTS_KEY, updated);
    if (removed) await dropRemovedPosters(removed, null);
    return NextResponse.json({ success: true, events: updated });
  } catch (error) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
