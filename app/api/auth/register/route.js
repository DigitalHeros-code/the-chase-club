import { NextResponse } from 'next/server';
import { registerUser, publicUser, normalizeEmail, normalizePhone } from '../../../../lib/serverStore';
import { signSession } from '../../../../lib/session';
import { clientIp, rateLimit } from '../../../../lib/security';
import { validateSignupAnswers } from '../../../../lib/siteFacts';

export async function POST(request) {
  try {
    const limited = await rateLimit(`register:${clientIp(request)}`, 5, 3600);
    if (limited) return limited;

    const body = await request.json();
    const clip = (v, max) => String(v ?? '').trim().slice(0, max);
    const name = clip(body.name, 80);
    const email = clip(body.email, 160);
    const phone = clip(body.phone, 20);
    const password = String(body.password ?? '').slice(0, 200);
    const instagram = clip(body.instagram, 60);
    const pace = clip(body.pace, 40);
    const preferredEvent = clip(body.preferredEvent, 120);

    if (!name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizeEmail(email)) || normalizePhone(phone).length !== 10 || !password || password.length < 6) {
      return NextResponse.json(
        { success: false, error: 'Enter your name, a valid Gmail address, a 10-digit mobile number, and a password of at least 6 characters.' },
        { status: 400 }
      );
    }

    const { values: answers, error: answerError } = validateSignupAnswers(body.answers || {});
    if (answerError) {
      return NextResponse.json({ success: false, error: answerError }, { status: 400 });
    }

    const result = await registerUser({ name, email, phone, password, instagram, pace, preferredEvent, answers });
    if (!result.success) {
      return NextResponse.json({ success: false, error: result.error }, { status: 409 });
    }

    const token = signSession({ email: result.user.email, role: result.user.role });
    return NextResponse.json({ success: true, token, user: publicUser(result.user) });
  } catch (error) {
    return NextResponse.json({ success: false, error: 'Something went wrong. Please try again.' }, { status: 500 });
  }
}
