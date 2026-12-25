// Small helpers shared by the /api/connect routes.
import { NextResponse } from 'next/server';
import { requireSession } from './session';
import { normalizeEmail } from './serverStore';
import { load } from './connectStore';
import { withLock } from './store';

export const ok = (data = {}) => NextResponse.json({ success: true, ...data });
export const fail = (error, status = 400, extra = {}) => NextResponse.json({ success: false, error, ...extra }, { status });

/**
 * The signed-in member (never the admin account) and their Connect profile.
 * Returns { error } as a ready response when they cannot use Connect.
 */
export async function member(request, { needProfile = true } = {}) {
  const session = requireSession(request);
  if (!session) return { error: fail('Sign in to use Chase Club Connect.', 401) };
  if (session.role === 'admin') return { error: fail('Use a member account for Connect. Club Admin manages it from the admin portal.', 403) };
  const email = normalizeEmail(session.email);
  const profiles = await load('profiles');
  const profile = profiles.find((p) => p.email === email) || null;
  if (needProfile && !profile) return { error: fail('Set up your Connect profile first.', 404, { code: 'no_profile' }) };
  if (profile?.idCheck?.status === 'under18') return { error: fail('Chase Club Connect is only for people 18 and over.', 403, { code: 'under18' }) };
  if (profile?.suspended) return { error: fail('Your Connect profile is paused by Club Admin. Message the club on WhatsApp if you think this is a mistake.', 403, { code: 'suspended' }) };
  return { session, email, profile, profiles };
}

/**
 * Wraps a handler that changes Connect data. The lists are saved whole, so
 * two changes at the same moment would lose one of them; this runs them one at
 * a time. The body is read first so a slow upload never holds the lock.
 */
export const locked = (handler) => async (request, ctx) => {
  const text = await request.text();
  const ready = new Request(request.url, { method: request.method, headers: request.headers, ...(text ? { body: text } : {}) });
  return withLock('connect', () => handler(ready, ctx));
};
