import { NextResponse } from 'next/server';
import { saveCollection } from '../../../lib/store';
import { getSessionFromRequest, requireAdmin } from '../../../lib/session';
import { isPastRun, withDisplayFields } from '../../../lib/runs';
import { EVENTS_KEY, loadEvents } from '../../../lib/eventsStore';
import { getAccess } from '../../../lib/access';

// Only fields the admin form can set are accepted from the client.
const EDITABLE_FIELDS = [
  'title', 'runNumber', 'dateISO', 'startTime', 'venue', 'location', 'mapsUrl', 'distance',
  'category', 'partner', 'priceFrom', 'priceLabel', 'spots', 'status', 'pacers', 'description'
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
  return out;
}

// Upcoming runs are locked per person: until Club Admin approves someone's
// request to join a given run, the server only ever sends them that run's
// theme and date — never the title, meet point, map link, price or
// description — so there is nothing to find in devtools or by calling the
// API directly. Runs that have already happened are the club's public
// track record and are shown in full.
function toTeaser(evt, request) {
  return withDisplayFields({
    id: evt.id,
    category: evt.category || 'Club Run',
    status: evt.status,
    dateISO: evt.dateISO,
    startTime: evt.startTime,
    dateDay: evt.dateDay,
    dateMonth: evt.dateMonth,
    year: evt.year,
    time: evt.time,
    locked: true,
    request: request || null
  });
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
      await saveCollection(EVENTS_KEY, []);
      return NextResponse.json({ success: true, events: [] });
    }

    const serverEvents = await loadEvents();
    const newEvent = withDisplayFields({
      status: 'upcoming',
      ...sanitize(body),
      id: body.id || 'evt-' + Date.now()
    });
    const updated = [newEvent, ...serverEvents.filter((e) => e.id !== newEvent.id)];
    await saveCollection(EVENTS_KEY, updated);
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
    const updated = id ? serverEvents.filter((e) => e.id !== id) : serverEvents;
    if (id) await saveCollection(EVENTS_KEY, updated);
    return NextResponse.json({ success: true, events: updated });
  } catch (error) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
