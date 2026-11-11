import { NextResponse } from 'next/server';
import { getAllUsers, normalizeEmail, publicUser, setUserStatus } from '../../../lib/serverStore';
import { sendApprovalEmail } from '../../../lib/mailer';
import { requireAdmin, requireSession } from '../../../lib/session';

// Admins get the full runner list; a signed-in runner only ever gets their
// own record back (so their tab can notice its own approval instantly)
// without being able to enumerate every other runner's PII.
export async function GET(request) {
  const session = requireSession(request);
  if (!session) {
    return NextResponse.json({ success: false, error: 'Sign-in required.' }, { status: 401 });
  }

  const users = (await getAllUsers()).map(publicUser);

  if (session.role === 'admin') {
    const sorted = users.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    return NextResponse.json({ success: true, users: sorted });
  }

  const own = users.filter((u) => normalizeEmail(u.email) === normalizeEmail(session.email));
  return NextResponse.json({ success: true, users: own });
}

export async function PATCH(request) {
  if (!requireAdmin(request)) {
    return NextResponse.json({ success: false, error: 'Admin sign-in required.' }, { status: 401 });
  }

  try {
    const body = await request.json();
    const email = normalizeEmail(body.email);
    const { status } = body;

    if (!['pending', 'approved', 'denied'].includes(status)) {
      return NextResponse.json({ success: false, error: 'Invalid status.' }, { status: 400 });
    }

    const existing = (await getAllUsers()).find((u) => normalizeEmail(u.email) === email);
    if (!existing) {
      return NextResponse.json({ success: false, error: 'Runner not found.' }, { status: 404 });
    }

    const wasApproved = existing.status === 'approved';
    const user = await setUserStatus(email, status);

    // Only the approval transition gets a follow-up email — never pending or denied.
    let emailResult = null;
    if (status === 'approved' && !wasApproved) {
      emailResult = await sendApprovalEmail(user.email, user.name).catch((err) => {
        console.warn('[api/users] Approval email failed:', err.message);
        return { sent: false, reason: 'send_failed' };
      });
    }

    return NextResponse.json({ success: true, user: publicUser(user), email: emailResult });
  } catch (error) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
