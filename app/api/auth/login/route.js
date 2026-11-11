import { NextResponse } from 'next/server';
import { verifyCredentials, publicUser } from '../../../../lib/serverStore';
import { signSession } from '../../../../lib/session';
import { clientIp, rateLimit } from '../../../../lib/security';

export async function POST(request) {
  try {
    const limited = await rateLimit(`login:${clientIp(request)}`, 10, 600);
    if (limited) return limited;

    const body = await request.json();
    const { email, password } = body;

    const result = await verifyCredentials(email, password);
    if (!result.success) {
      return NextResponse.json({ success: false, code: result.code, error: result.error }, { status: 401 });
    }

    const token = signSession({ email: result.user.email, role: result.user.role });
    return NextResponse.json({ success: true, token, user: publicUser(result.user) });
  } catch (error) {
    return NextResponse.json({ success: false, error: 'Something went wrong. Please try again.' }, { status: 500 });
  }
}
