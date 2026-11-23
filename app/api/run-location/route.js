import { NextResponse } from 'next/server';
import { getSessionFromRequest, requireAdmin } from '../../../lib/session';
import { getAccess } from '../../../lib/access';
import { loadEvents } from '../../../lib/eventsStore';
import { isPastRun } from '../../../lib/runs';
import { loadBlob, saveBlob, deleteBlob } from '../../../lib/store';
import { rateLimit } from '../../../lib/security';

// Live crew location on run day. Club Admin (or whoever is signed in as
// admin at the venue) shares their phone's position from /admin; runners
// approved for that run see it on their run card's map. Nobody else gets
// it: not the public, not runners approved for a different run.
//
// Kept as a blob (not a versioned collection) so the position updates
// every few seconds without making every open tab refetch the run list.
export const dynamic = 'force-dynamic';

// A position older than this is treated as "not sharing" (phone locked,
// tab closed, signal lost), so runners never chase a stale pin.
const STALE_MS = 10 * 60 * 1000;
const blobKey = (runId) => `live-location:${runId}`;

async function findUpcomingRun(runId) {
  const run = (await loadEvents()).find((e) => e.id === runId);
  return run && !isPastRun(run) ? run : null;
}

export async function GET(request) {
  const session = getSessionFromRequest(request);
  if (!session) {
    return NextResponse.json({ success: false, error: 'Sign-in required.' }, { status: 401 });
  }
  const runId = new URL(request.url).searchParams.get('runId') || '';
  const access = await getAccess(session);
  if (!access.isAdmin && access.runStatus.get(runId) !== 'approved') {
    return NextResponse.json({ success: false, error: 'Only runners approved for this run can see the live location.' }, { status: 403 });
  }

  const live = await loadBlob(blobKey(runId));
  const fresh = live && Date.now() - Date.parse(live.updatedAt) < STALE_MS;
  return NextResponse.json({ success: true, live: fresh ? live : null });
}

// Admin: send the current position (called every ~15 s while sharing).
export async function POST(request) {
  const admin = requireAdmin(request);
  if (!admin) {
    return NextResponse.json({ success: false, error: 'Admin sign-in required.' }, { status: 401 });
  }
  const limited = await rateLimit(`live-location:${admin.email}`, 600, 3600);
  if (limited) return limited;

  try {
    const body = await request.json();
    const runId = String(body.runId || '');
    const lat = Number(body.lat);
    const lng = Number(body.lng);
    const accuracy = Number(body.accuracy);
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) {
      return NextResponse.json({ success: false, error: 'Invalid position.' }, { status: 400 });
    }
    if (!(await findUpcomingRun(runId))) {
      return NextResponse.json({ success: false, error: 'That run is not upcoming.' }, { status: 404 });
    }
    const live = {
      lat: Math.round(lat * 1e6) / 1e6,
      lng: Math.round(lng * 1e6) / 1e6,
      accuracy: Number.isFinite(accuracy) ? Math.round(accuracy) : null,
      label: String(body.label || '').trim().slice(0, 60) || 'Chase Club crew',
      updatedAt: new Date().toISOString()
    };
    await saveBlob(blobKey(runId), live);
    return NextResponse.json({ success: true, live });
  } catch {
    return NextResponse.json({ success: false, error: 'Could not save the position.' }, { status: 500 });
  }
}

// Admin: stop sharing.
export async function DELETE(request) {
  if (!requireAdmin(request)) {
    return NextResponse.json({ success: false, error: 'Admin sign-in required.' }, { status: 401 });
  }
  const runId = new URL(request.url).searchParams.get('runId') || '';
  await deleteBlob(blobKey(runId)).catch(() => {});
  return NextResponse.json({ success: true });
}
