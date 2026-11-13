import { NextResponse } from 'next/server';
import { verifyCredentials, publicUser } from '../../../../lib/serverStore';
import { verifyAdminCredentials } from '../../../../lib/adminAuth';
import { signSession } from '../../../../lib/session';
import { clientIp, rateLimit } from '../../../../lib/security';

export async function POST(request) {
  try {
    const limited = await rateLimit(`login:${clientIp(request)}`, 10, 600);
    if (limited) return limited;

    const body = await request.json();
    const { email, password } = body;

    const result = await verifyCredentials(email, password);
    if (result.success) {
      const token = signSession({ email: result.user.email, role: result.user.role });
      return NextResponse.json({ success: true, token, user: publicUser(result.user) });
    }

    // The admin account never lives in the member store, so signing in with
    // it on the regular form used to always fail. Accept it here too.
    const admin = verifyAdminCredentials(email, password);
    if (admin.success) {
      const token = signSession({ email: admin.user.email, role: 'admin' }, 60 * 60 * 24 * 7);
      return NextResponse.json({ success: true, token, user: admin.user });
    }

    return NextResponse.json({ success: false, code: result.code, error: result.error }, { status: 401 });
  } catch (error) {
    return NextResponse.json({ success: false, error: 'Something went wrong. Please try again.' }, { status: 500 });
  }
}
