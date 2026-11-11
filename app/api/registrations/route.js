import { NextResponse } from 'next/server';
import { loadCollection, saveCollection } from '../../../lib/store';
import { requireAdmin, requireSession } from '../../../lib/session';

const REGISTRATIONS_KEY = 'registrations';

// RSVPs contain each runner's mobile number and Instagram handle — only the
// admin dashboard gets to list them.
export async function GET(request) {
  if (!requireAdmin(request)) {
    return NextResponse.json({ success: false, error: 'Admin sign-in required.' }, { status: 401 });
  }
  const registrations = await loadCollection(REGISTRATIONS_KEY, []);
  return NextResponse.json({ success: true, registrations });
}

export async function POST(request) {
  if (!requireSession(request)) {
    return NextResponse.json({ success: false, error: 'Sign-in required.' }, { status: 401 });
  }

  try {
    const body = await request.json();
    const registrations = await loadCollection(REGISTRATIONS_KEY, []);
    const clip = (v, max) => String(v ?? '').trim().slice(0, max);
    const newReg = {
      firstName: clip(body.firstName, 60),
      lastName: clip(body.lastName, 60),
      mobile: clip(body.mobile, 20),
      instagram: clip(body.instagram, 60),
      pace: clip(body.pace, 40),
      selectedEvent: clip(body.selectedEvent, 160),
      id: 'reg-' + Date.now(),
      registeredAt: new Date().toISOString()
    };
    const updated = [newReg, ...registrations];
    await saveCollection(REGISTRATIONS_KEY, updated);
    return NextResponse.json({ success: true, registration: newReg });
  } catch (error) {
    return NextResponse.json({ success: false, error: 'Something went wrong. Please try again.' }, { status: 500 });
  }
}
