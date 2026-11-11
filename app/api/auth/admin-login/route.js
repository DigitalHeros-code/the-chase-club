import { NextResponse } from 'next/server';
import { verifyAdminCredentials } from '../../../../lib/adminAuth';
import { signSession } from '../../../../lib/session';
import { clientIp, rateLimit } from '../../../../lib/security';

export async function POST(request) {
  try {
    const limited = await rateLimit(`admin-login:${clientIp(request)}`, 5, 900);
    if (limited) return limited;

    const body = await request.json();
    const { email, password } = body;

    const result = verifyAdminCredentials(email, password);
    if (!result.success) {
      return NextResponse.json({ success: false, error: result.error }, { status: 401 });
    }

    const token = signSession({ email: result.user.email, role: 'admin' }, 60 * 60 * 24 * 7);
    return NextResponse.json({ success: true, token, user: result.user });
  } catch (error) {
    return NextResponse.json({ success: false, error: 'Something went wrong. Please try again.' }, { status: 500 });
  }
}
