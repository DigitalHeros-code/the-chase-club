import { NextResponse } from 'next/server';
import { verifyAdminCredentials } from '../../../../lib/adminAuth';
import { signSession } from '../../../../lib/session';
import { clientIp, rateLimit } from '../../../../lib/security';

export async function POST(request) {
  try {
    // v2: fresh buckets, so anyone stuck behind an old never-expiring
    // counter can sign in again straight after this deploy.
    const limited = await rateLimit(`admin-login:v2:${clientIp(request)}`, 10, 900);
    if (limited) return limited;

    const body = await request.json();
    const { email, password } = body;

    const result = await verifyAdminCredentials(email, password);
    if (!result.success) {
      return NextResponse.json({ success: false, error: result.error }, { status: 401 });
    }

    const token = signSession({ email: result.user.email, role: 'admin' }, 60 * 60 * 24 * 7);
    return NextResponse.json({ success: true, token, user: result.user });
  } catch (error) {
    return NextResponse.json({ success: false, error: 'Something went wrong. Please try again.' }, { status: 500 });
  }
}
