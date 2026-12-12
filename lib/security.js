// Small server-side guards shared by the API routes: per-IP / per-account
// rate limits (stops password guessing and bulk scraping) and a helper to
// build the standard "slow down" response.
import { NextResponse } from 'next/server';
import { hitRateLimit } from './store';

export function clientIp(request) {
  const fwd = request.headers.get('x-forwarded-for');
  if (fwd) return fwd.split(',')[0].trim();
  return request.headers.get('x-real-ip') || 'local';
}

// Returns a 429 response when the bucket is over its limit, otherwise null.
export async function rateLimit(bucket, limit, windowSeconds) {
  try {
    if (await hitRateLimit(bucket, limit, windowSeconds)) {
      return NextResponse.json(
        {
          success: false,
          error: `Too many attempts. Please wait ${windowSeconds >= 3600 ? 'an hour' : `${Math.ceil(windowSeconds / 60)} minutes`} and try again.`,
        },
        { status: 429, headers: { 'Retry-After': String(windowSeconds) } }
      );
    }
  } catch (err) {
    // Never lock everyone out because the limiter store hiccuped.
    console.warn('[security] rate limit check failed:', err.message);
  }
  return null;
}
