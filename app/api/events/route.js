import { NextResponse } from 'next/server';
import { saveCollection } from '../../../lib/store';
import { getSessionFromRequest, requireAdmin } from '../../../lib/session';
import { isPastRun, withDisplayFields } from '../../../lib/runs';
import { EVENTS_KEY, loadEvents } from '../../../lib/eventsStore';
import { getAccess } from '../../../lib/access';
import { deletePoster, posterIdFromUrl } from '../../../lib/posters';

// Only fields the admin form can set are accepted from the client.
const EDITABLE_FIELDS = [
  'title', 'runNumber', 'dateISO', 'startTime', 'venue', 'location', 'mapsUrl', 'distance',
  'category', 'partner', 'priceFrom', 'priceLabel', 'spots', 'status', 'pacers', 'description', 'posterUrl'
];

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
  if (out.posterUrl !== undefined && !posterIdFromUrl(out.posterUrl)) out.posterUrl = '';
  return out;
}

// Upcoming runs are public apart from where to meet: anyone can see the
// poster and the run details and register from the site. The meet point,
// venue and map link are only sent once Club Admin approves that person's
// registration, so they are not in devtools or the raw API response before
// then. Runs that have already happened are the club's public track record
// and are shown in full.
const LOCKED_FIELDS = ['location', 'venue', 'mapsUrl'];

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
  const now = Date.now();
  const events = serverEvents.map((e) => {
    if (access.isAdmin || isPastRun(e, now)) return e;
    const status = access.runStatus.get(e.id) || null;
    return status === 'approved' ? { ...e, request: 'approved' } : toTeaser(e, status);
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
      await Promise.all(all.map((e) => deletePoster(e.posterUrl)));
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
    if (replaced?.posterUrl && replaced.posterUrl !== newEvent.posterUrl) await deletePoster(replaced.posterUrl);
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
    if (existing.posterUrl && existing.posterUrl !== event.posterUrl) await deletePoster(existing.posterUrl);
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
    if (removed?.posterUrl) await deletePoster(removed.posterUrl);
    return NextResponse.json({ success: true, events: updated });
  } catch (error) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
