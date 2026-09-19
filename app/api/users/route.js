import { NextResponse } from 'next/server';
import { serverUsers, normalizeEmail, publicUser, setUserStatus } from '../../../lib/serverStore';
import { sendApprovalEmail } from '../../../lib/mailer';
import { broadcast } from '../../../lib/liveBus';

export async function GET() {
  const users = Array.from(serverUsers.values())
    .map(publicUser)
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  return NextResponse.json({ success: true, users });
}

export async function PATCH(request) {
  try {
    const body = await request.json();
    const email = normalizeEmail(body.email);
    const { status } = body;

    if (!['pending', 'approved', 'denied'].includes(status)) {
      return NextResponse.json({ success: false, error: 'Invalid status.' }, { status: 400 });
    }

    const existing = serverUsers.get(email);
    if (!existing) {
      return NextResponse.json({ success: false, error: 'Runner not found.' }, { status: 404 });
    }

    const wasApproved = existing.status === 'approved';
    const user = setUserStatus(email, status);

    // Only the approval transition gets a follow-up email — never pending or denied.
    let emailResult = null;
    if (status === 'approved' && !wasApproved) {
      emailResult = await sendApprovalEmail(user.email, user.name).catch((err) => {
        console.warn('[api/users] Approval email failed:', err.message);
        return { sent: false, reason: 'send_failed' };
      });
    }

    broadcast('users');
    return NextResponse.json({ success: true, user: publicUser(user), email: emailResult });
  } catch (error) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
