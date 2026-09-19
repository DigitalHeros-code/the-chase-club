import { NextResponse } from 'next/server';
import { verifyCredentials, publicUser } from '../../../../lib/serverStore';

export async function POST(request) {
  try {
    const body = await request.json();
    const { email, password } = body;

    const result = verifyCredentials(email, password);
    if (!result.success) {
      return NextResponse.json({ success: false, code: result.code, error: result.error }, { status: 401 });
    }

    const token = 'chase_session_' + result.user.email + '_' + Date.now();
    return NextResponse.json({ success: true, token, user: publicUser(result.user) });
  } catch (error) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
