import { NextResponse } from 'next/server';
import { registerUser, publicUser, normalizeEmail, normalizePhone } from '../../../../lib/serverStore';
import { broadcast } from '../../../../lib/liveBus';

export async function POST(request) {
  try {
    const body = await request.json();
    const { name, email, phone, password, instagram, pace, preferredEvent } = body;

    if (!name || !normalizeEmail(email) || normalizePhone(phone).length !== 10 || !password || password.length < 6) {
      return NextResponse.json(
        { success: false, error: 'Enter your name, a valid Gmail address, a 10-digit mobile number, and a password of at least 6 characters.' },
        { status: 400 }
      );
    }

    const result = registerUser({ name, email, phone, password, instagram, pace, preferredEvent });
    if (!result.success) {
      return NextResponse.json({ success: false, error: result.error }, { status: 409 });
    }

    broadcast('users');
    const token = 'chase_session_' + result.user.email + '_' + Date.now();
    return NextResponse.json({ success: true, token, user: publicUser(result.user) });
  } catch (error) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
