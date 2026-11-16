import { NextResponse } from 'next/server';
import crypto from 'crypto';
import { requireAdmin } from '../../../lib/session';
import { saveBlob } from '../../../lib/store';
import { parsePosterDataUrl, POSTER_MAX_BYTES } from '../../../lib/posters';

// Club Admin uploads a run poster. The admin panel shrinks the image in the
// browser first (see app/admin/page.jsx), so what arrives here is a small
// JPEG/PNG/WebP data URL. It is stored under its own key and served by
// /api/posters/[id]; the run only keeps the short URL.
export async function POST(request) {
  if (!requireAdmin(request)) {
    return NextResponse.json({ success: false, error: 'Admin sign-in required.' }, { status: 401 });
  }
  try {
    const { dataUrl } = await request.json();
    const parsed = parsePosterDataUrl(dataUrl);
    if (!parsed) {
      return NextResponse.json({ success: false, error: 'Upload a JPG, PNG or WebP image.' }, { status: 400 });
    }
    if (parsed.bytes > POSTER_MAX_BYTES) {
      return NextResponse.json({ success: false, error: 'That poster is too large. Try a smaller image.' }, { status: 413 });
    }
    const id = 'pst-' + crypto.randomBytes(9).toString('base64url');
    await saveBlob(`poster:${id}`, dataUrl);
    return NextResponse.json({ success: true, posterUrl: `/api/posters/${id}` });
  } catch (error) {
    return NextResponse.json({ success: false, error: 'Could not save the poster.' }, { status: 500 });
  }
}
