import { NextResponse } from 'next/server';
import { refreshPublicSnapshot } from '../../../lib/publicData';
import { requireAdmin, requireSession, signSession } from '../../../lib/session';
import { getUserByEmail, normalizeEmail, registerUser, publicUser } from '../../../lib/serverStore';
import { loadEvents } from '../../../lib/eventsStore';
import { isPastRun, withDisplayFields, priceNow } from '../../../lib/runs';
import { REQUESTS_KEY, loadRequests, saveRequests, newRequestId, approvedForRun, isAdminEmail, REQUEST_STATUSES } from '../../../lib/access';
import { sendRequestApprovedEmail } from '../../../lib/mailer';
import { clientIp, rateLimit } from '../../../lib/security';
import { saveBlob, deleteBlob, withLock } from '../../../lib/store';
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

// Signs this device in to the account a guest registration just made.
function sessionFor(user) {
  return user ? { token: signSession({ email: user.email, role: user.role }), user: publicUser(user) } : {};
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

// A runner asks to join a run, or to play the games.
//
// Registering for a run needs no sign-in: the form carries an email instead.
//   - New email: an account without a password is made and this device is
//     signed in to it, so the run pass shows up here after approval.
//   - Email with an account: the registration is filed under it, but nobody is
//     signed in (typing an address doesn't prove it is yours), and the reply is
//     the same whether or not that person had already registered.
export async function POST(request) {
  const session = requireSession(request);
  // A stale token is an expired sign-in, not a guest.
  const guest = !session && !request.headers.get('authorization');
  if (!session && !guest) {
    return NextResponse.json({ success: false, error: 'Sign in to send a request.' }, { status: 401 });
  }
  if (session?.role === 'admin') {
    return NextResponse.json({ success: false, error: 'Admins already have full access.' }, { status: 400 });
  }

  try {
    if (guest) {
      // Generous: many phones share one carrier IP (see api/auth/register).
      const perIp = await rateLimit(`guest-request:${clientIp(request)}`, 60, 600);
      if (perIp) return perIp;
    }

    const body = await request.json();
    const type = body.type === 'games' ? 'games' : 'run';
    if (guest && type !== 'run') {
      return NextResponse.json({ success: false, error: 'Sign in to send a request.' }, { status: 401 });
    }

    const email = normalizeEmail(guest ? body.form?.email : session.email);
    const limited = await rateLimit(`request:${email}`, 20, 3600);
    if (limited) return limited;
    if (guest && isAdminEmail(email)) {
      return NextResponse.json({ success: false, error: 'Please use a different email.', fields: { email: 'Please use a different email.' } }, { status: 400 });
    }

    // For a signed-in runner the profile is always read from the account on
    // the server; nothing about who is asking is taken from the body.
    const user = await getUserByEmail(email);
    if (!user && !guest) {
      return NextResponse.json({ success: false, error: 'Account not found. Please sign in again.' }, { status: 401 });
    }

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
    const sameRequest = (r) => r.email === email && r.type === type && (type === 'games' || r.runId === runId);
    const existing = all.find(sameRequest);
    // A rejected registration can be sent again (e.g. with a clearer payment
    // screenshot); anything else is answered with what is already on file.
    const isOnFile = (r) => Boolean(r) && !(type === 'run' && r.status === 'rejected');
    const onFileReply = (r) => NextResponse.json({
      success: true,
      request: guest ? { type, runId, status: 'pending' } : { id: r.id, type, runId, status: r.status }
    });
    if (isOnFile(existing) && !guest) return onFileReply(existing);

    // Limited-slot runs stop taking registrations once every spot is
    // approved. Pending registrations below that are fine: Club Admin picks
    // who gets in, and approval is capped too (see PATCH).
    const isFull = (list) => type === 'run' && run.spots && approvedForRun(list, runId).length >= run.spots;
    const fullReply = () => NextResponse.json({ success: false, error: 'This run is full.', full: true }, { status: 409 });
    if (isFull(all)) return fullReply();

    const entry = {
      id: newRequestId(),
      type,
      runId,
      email,
      name: user?.name || '',
      phone: user?.phone || '',
      instagram: user?.instagram || '',
      status: 'pending',
      createdAt: new Date().toISOString(),
      decidedAt: null
    };

    // Run registrations carry the on-site registration form (this replaced
    // the Google Form). Everything is validated here, not just in the form.
    if (type === 'run') {
      // With price steps, someone can pay just before the price moves. Keep the
      // step price they were shown and tell Club Admin what it was by then.
      const price = priceNow(run, approvedForRun(all, runId).length);
      const quoted = Number(body.form?.quotedAmount);
      const amount = (run.priceTiers || []).some((t) => t.price === quoted) ? quoted : price;
      const { values, errors } = validateRegistration(body.form || {}, { needsPayment: amount > 0, needsEmail: guest });
      const firstError = Object.values(errors)[0];
      if (firstError) {
        return NextResponse.json({ success: false, error: firstError, fields: errors }, { status: 400 });
      }
      // Chase Club Connect: Track 1 "Just Run & Fun" or Track 2 "Run, Fun &
      // Dating". Track 2 needs a verified Connect profile and its answers.
      let connect = { track: 'run' };
      if (CONNECT_ENABLED && !guest && body.form?.track === 'date') {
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
        hasProof = true;
      }
      // Already registered: the first one stands. Same reply as a new one.
      if (guest && isOnFile(existing)) return onFileReply(existing);
      if (hasProof) await saveBlob(`proof:${entry.id}`, body.form.paymentProof);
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
        ...(amount !== price ? { priceWhenSent: price } : {}),
        hasProof,
        connect
      });
    }

    let created = null;
    // Save on the latest list, one registration at a time, and check again:
    // others may have registered or been approved since it was read above.
    const { replaced, reply } = await withLock(REQUESTS_KEY, async () => {
      const latest = await loadRequests();
      const prior = latest.find(sameRequest);
      if (isOnFile(prior)) return { reply: onFileReply(prior) };
      if (isFull(latest)) return { reply: fullReply() };
      await saveRequests([entry, ...latest.filter((r) => r !== prior)]);
      return { replaced: prior };
    });
    if (reply) {
      if (entry.hasProof) await deleteBlob(`proof:${entry.id}`).catch(() => {});
      return reply;
    }
    // The registration is safe by now; the account is only a convenience, so a
    // hiccup here must not tell the runner that registering failed.
    if (guest && !user) {
      const made = await registerUser({
        name: entry.name, email, phone: entry.phone, password: '', instagram: entry.instagram, answers: { gender: entry.gender }
      }).catch((err) => { console.error('[api/requests] account not created:', err.message); return {}; });
      if (made.success) created = made.user;
    }
    if (replaced?.hasProof) await deleteBlob(`proof:${replaced.id}`).catch(() => {});
    return NextResponse.json({
      success: true,
      request: { ...(guest ? {} : { id: entry.id }), type, runId, status: 'pending' },
      ...sessionFor(created)
    });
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

    const decided = await withLock(REQUESTS_KEY, async () => {
      const all = await loadRequests();
      const target = all.find((r) => r.id === body.id);
      if (!target) {
        return { reply: NextResponse.json({ success: false, error: 'Request not found.' }, { status: 404 }) };
      }

      const wasApproved = target.status === 'approved';
      const run = target.type === 'run' ? (await loadEvents()).find((e) => e.id === target.runId) : null;

      // Never approve more runners than the run has spots.
      if (status === 'approved' && !wasApproved && run?.spots) {
        const taken = approvedForRun(all, run.id).length;
        if (taken >= run.spots) {
          return { reply: NextResponse.json({
            success: false,
            error: `All ${run.spots} spot${run.spots === 1 ? " is" : "s are"} filled. Revoke someone or raise the run's spots to approve more.`
          }, { status: 409 }) };
        }
      }

      const updated = { ...target, status, decidedAt: new Date().toISOString() };
      await saveRequests(all.map((r) => (r.id === updated.id ? updated : r)));
      return { updated, wasApproved, run };
    });
    if (decided.reply) return decided.reply;
    const { updated, wasApproved, run } = decided;
    refreshPublicSnapshot();

    const label = updated.type === 'games' ? 'Games access' : runLabel(run);

    let emailResult = null;
    if (status === 'approved' && !wasApproved) {
      const account = await getUserByEmail(updated.email).catch(() => null);
      emailResult = await sendRequestApprovedEmail(updated.email, updated.name, {
        type: updated.type, runLabel: label, run: run ? withDisplayFields(run) : null, noPassword: Boolean(account && !account.passwordHash)
      }).catch((err) => {
        console.warn('[api/requests] Approval email failed:', err.message);
        return { sent: false, reason: 'send_failed' };
      });
    }

    return NextResponse.json({ success: true, request: { ...updated, label }, email: emailResult });
  } catch (error) {
    return NextResponse.json({ success: false, error: 'Could not update the request.' }, { status: 500 });
  }
}
