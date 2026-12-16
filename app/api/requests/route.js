import { NextResponse } from 'next/server';
import { refreshPublicSnapshot } from '../../../lib/publicData';
import { requireAdmin, requireSession } from '../../../lib/session';
import { getUserByEmail, normalizeEmail } from '../../../lib/serverStore';
import { loadEvents } from '../../../lib/eventsStore';
import { isPastRun, withDisplayFields } from '../../../lib/runs';
import { loadRequests, saveRequests, newRequestId, approvedForRun, REQUEST_STATUSES } from '../../../lib/access';
import { sendRequestApprovedEmail } from '../../../lib/mailer';
import { rateLimit } from '../../../lib/security';
import { saveBlob, deleteBlob } from '../../../lib/store';
import { parsePosterDataUrl, POSTER_MAX_BYTES } from '../../../lib/posters';
import { validateRegistration, WAIVER_VERSION } from '../../../lib/registration';
import { validateTrackAnswers, CONNECT_ENABLED } from '../../../lib/connect';
import { profileByEmail, isVerified } from '../../../lib/connectStore';

export const dynamic = 'force-dynamic';

function runLabel(run) {
  if (!run) return 'Removed run';
  const r = withDisplayFields(run);
  const date = r.dateDay ? ` (${r.dateDay} ${r.dateMonth})` : '';
  return `${r.title || r.category || 'Club Run'}${date}`;
}

// Admin: every request, with the run it is for. Runner: only their own,
// without anything about a run they are not yet approved to see.
export async function GET(request) {
  const session = requireSession(request);
  if (!session) {
    return NextResponse.json({ success: false, error: 'Sign-in required.' }, { status: 401 });
  }

  const all = await loadRequests();

  if (session.role === 'admin') {
    const runs = new Map((await loadEvents()).map((e) => [e.id, e]));
    const requests = all
      .map((r) => ({ ...r, label: r.type === 'games' ? 'Games access' : runLabel(runs.get(r.runId)), connect: r.connect ? { track: r.connect.track } : undefined }))
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    return NextResponse.json({ success: true, requests });
  }

  const email = normalizeEmail(session.email);
  const requests = all
    .filter((r) => r.email === email)
    .map(({ id, type, runId, status, createdAt, connect }) => ({ id, type, runId, status, createdAt, track: connect?.track || null }));
  return NextResponse.json({ success: true, requests });
}

// A signed-in runner asks to join a run, or to play the games.
export async function POST(request) {
  const session = requireSession(request);
  if (!session) {
    return NextResponse.json({ success: false, error: 'Sign in to send a request.' }, { status: 401 });
  }
  if (session.role === 'admin') {
    return NextResponse.json({ success: false, error: 'Admins already have full access.' }, { status: 400 });
  }

  try {
    const email = normalizeEmail(session.email);
    const limited = await rateLimit(`request:${email}`, 20, 3600);
    if (limited) return limited;

    // The profile is always read from the account on the server — nothing
    // about who is asking is taken from the request body.
    const user = await getUserByEmail(email);
    if (!user) {
      return NextResponse.json({ success: false, error: 'Account not found. Please sign in again.' }, { status: 401 });
    }

    const body = await request.json();
    const type = body.type === 'games' ? 'games' : 'run';
    let runId = null;
    let run = null;

    if (type === 'run') {
      runId = String(body.runId || '');
      run = (await loadEvents()).find((e) => e.id === runId);
      if (!run || isPastRun(run)) {
        return NextResponse.json({ success: false, error: 'This run is no longer open for registration.' }, { status: 404 });
      }
    }

    const all = await loadRequests();
    const existing = all.find((r) => r.email === email && r.type === type && (type === 'games' || r.runId === runId));
    // A rejected registration can be sent again (e.g. with a clearer payment
    // screenshot); anything else is answered with what is already on file.
    if (existing && !(type === 'run' && existing.status === 'rejected')) {
      return NextResponse.json({ success: true, request: { id: existing.id, type, runId, status: existing.status } });
    }

    // Limited-slot runs stop taking registrations once every spot is
    // approved. Pending registrations below that are fine: Club Admin picks
    // who gets in, and approval is capped too (see PATCH).
    if (type === 'run' && run.spots && approvedForRun(all, runId).length >= run.spots) {
      return NextResponse.json({ success: false, error: `All ${run.spots} spot${run.spots === 1 ? "" : "s"} for this run ${run.spots === 1 ? "is" : "are"} taken.`, full: true }, { status: 409 });
    }

    const entry = {
      id: newRequestId(),
      type,
      runId,
      email,
      name: user.name,
      phone: user.phone,
      instagram: user.instagram || '',
      status: 'pending',
      createdAt: new Date().toISOString(),
      decidedAt: null
    };

    // Run registrations carry the on-site registration form (this replaced
    // the Google Form). Everything is validated here, not just in the form.
    if (type === 'run') {
      const amount = Number(run.priceFrom) || 0;
      const { values, errors } = validateRegistration(body.form || {}, { needsPayment: amount > 0 });
      const firstError = Object.values(errors)[0];
      if (firstError) {
        return NextResponse.json({ success: false, error: firstError, fields: errors }, { status: 400 });
      }
      // Chase Club Connect: Track 1 "Just Run & Fun" or Track 2 "Run, Fun &
      // Dating". Track 2 needs a verified Connect profile and its answers.
      let connect = { track: 'run' };
      if (CONNECT_ENABLED && body.form?.track === 'date') {
        if (!isVerified(await profileByEmail(email))) {
          return NextResponse.json({ success: false, error: 'Track 2 needs a verified Chase Club Connect profile. Set it up at /connect, or pick Track 1.', fields: { track: 'Verify your Connect profile first.' } }, { status: 400 });
        }
        const t = validateTrackAnswers(body.form.trackAnswers || {});
        const tErr = Object.keys(t.errors)[0];
        if (tErr) {
          return NextResponse.json({ success: false, error: 'Answer all the Track 2 questions.', fields: Object.fromEntries(Object.entries(t.errors).map(([k, v]) => [`track_${k}`, v])) }, { status: 400 });
        }
        connect = { track: 'date', answers: t.values };
      }
      let hasProof = false;
      if (amount > 0) {
        const proof = parsePosterDataUrl(body.form.paymentProof);
        if (!proof) {
          return NextResponse.json({ success: false, error: 'Upload your payment screenshot as an image.', fields: { paymentProof: 'Upload an image.' } }, { status: 400 });
        }
        if (proof.bytes > POSTER_MAX_BYTES) {
          return NextResponse.json({ success: false, error: 'That screenshot is too large. Try again.', fields: { paymentProof: 'Too large.' } }, { status: 413 });
        }
        await saveBlob(`proof:${entry.id}`, body.form.paymentProof);
        hasProof = true;
      }
      Object.assign(entry, {
        name: values.name,
        phone: values.whatsapp,
        whatsapp: values.whatsapp,
        instagram: values.instagram,
        emergencyPhone: values.emergencyPhone,
        gender: values.gender,
        source: values.source,
        waiverAcceptedAt: entry.createdAt,
        waiverVersion: WAIVER_VERSION,
        amount: amount || null,
        hasProof,
        connect
      });
    }

    const rest = existing ? all.filter((r) => r.id !== existing.id) : all;
    await saveRequests([entry, ...rest]);
    if (existing?.hasProof) await deleteBlob(`proof:${existing.id}`).catch(() => {});
    return NextResponse.json({ success: true, request: { id: entry.id, type, runId, status: 'pending' } });
  } catch (error) {
    return NextResponse.json({ success: false, error: 'Could not send the request. Please try again.' }, { status: 500 });
  }
}

// Club Admin approves or rejects a request.
export async function PATCH(request) {
  if (!requireAdmin(request)) {
    return NextResponse.json({ success: false, error: 'Admin sign-in required.' }, { status: 401 });
  }

  try {
    const body = await request.json();
    const status = body.status;
    if (!REQUEST_STATUSES.includes(status)) {
      return NextResponse.json({ success: false, error: 'Invalid status.' }, { status: 400 });
    }

    const all = await loadRequests();
    const target = all.find((r) => r.id === body.id);
    if (!target) {
      return NextResponse.json({ success: false, error: 'Request not found.' }, { status: 404 });
    }

    const wasApproved = target.status === 'approved';
    const run = target.type === 'run' ? (await loadEvents()).find((e) => e.id === target.runId) : null;

    // Never approve more runners than the run has spots.
    if (status === 'approved' && !wasApproved && run?.spots) {
      const taken = approvedForRun(all, run.id).length;
      if (taken >= run.spots) {
        return NextResponse.json({
          success: false,
          error: `All ${run.spots} spot${run.spots === 1 ? " is" : "s are"} filled. Revoke someone or raise the run's spots to approve more.`
        }, { status: 409 });
      }
    }

    const updated = { ...target, status, decidedAt: new Date().toISOString() };
    await saveRequests(all.map((r) => (r.id === updated.id ? updated : r)));
    refreshPublicSnapshot();

    const label = updated.type === 'games' ? 'Games access' : runLabel(run);

    let emailResult = null;
    if (status === 'approved' && !wasApproved) {
      emailResult = await sendRequestApprovedEmail(updated.email, updated.name, { type: updated.type, runLabel: label, run: run ? withDisplayFields(run) : null }).catch((err) => {
        console.warn('[api/requests] Approval email failed:', err.message);
        return { sent: false, reason: 'send_failed' };
      });
    }

    return NextResponse.json({ success: true, request: { ...updated, label }, email: emailResult });
  } catch (error) {
    return NextResponse.json({ success: false, error: 'Could not update the request.' }, { status: 500 });
  }
}
