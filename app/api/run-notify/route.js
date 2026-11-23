import { NextResponse } from 'next/server';
import { requireAdmin } from '../../../lib/session';
import { loadEvents } from '../../../lib/eventsStore';
import { loadRequests, approvedForRun } from '../../../lib/access';
import { withDisplayFields } from '../../../lib/runs';
import { sendRunUpdateEmail } from '../../../lib/mailer';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

// Club Admin emails an update / reminder about one run. Recipients are
// worked out here on the server: only runners whose registration for that
// run is approved. Pending, waitlisted and rejected people get nothing.
export async function POST(request) {
  if (!requireAdmin(request)) {
    return NextResponse.json({ success: false, error: 'Admin sign-in required.' }, { status: 401 });
  }

  try {
    const body = await request.json();
    const runId = String(body.runId || '');
    const message = String(body.message || '').trim().slice(0, 1500);
    const run = (await loadEvents()).find((e) => e.id === runId);
    if (!run) {
      return NextResponse.json({ success: false, error: 'Run not found.' }, { status: 404 });
    }

    const recipients = approvedForRun(await loadRequests(), runId).map((r) => r.email);
    if (!recipients.length) {
      return NextResponse.json({ success: false, error: 'No approved runners for this run yet.' }, { status: 400 });
    }

    const full = withDisplayFields(run);
    const result = await sendRunUpdateEmail(recipients, {
      run: full,
      runLabel: `${full.title || full.category || 'Club Run'}${full.dateDay ? ` (${full.dateDay} ${full.dateMonth})` : ''}`,
      message
    });
    if (result.reason === 'not_configured') {
      return NextResponse.json({ success: false, error: 'Gmail sender is not configured, so no email was sent.' }, { status: 503 });
    }
    return NextResponse.json({ success: true, sent: result.sent });
  } catch (err) {
    console.warn('[api/run-notify] failed:', err.message);
    return NextResponse.json({ success: false, error: 'Could not send the emails. Please try again.' }, { status: 500 });
  }
}
