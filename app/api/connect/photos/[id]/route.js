import { isPhotoId, photoLinkValid, loadPhoto } from '../../../../../lib/connectStore';
import { parsePosterDataUrl } from '../../../../../lib/posters';

export const dynamic = 'force-dynamic';

// Serves a Connect photo only with a valid, short-lived signed link (handed
// out by the profile, runs and plans APIs to people allowed to see it).
export async function GET(request, { params }) {
  const id = String(params?.id || '');
  const t = new URL(request.url).searchParams.get('t');
  if (!isPhotoId(id) || !photoLinkValid(id, t)) return new Response('Not found', { status: 404 });

  const parsed = parsePosterDataUrl(await loadPhoto(id));
  if (!parsed) return new Response('Not found', { status: 404 });

  return new Response(Buffer.from(parsed.base64, 'base64'), {
    headers: {
      'Content-Type': parsed.mime,
      'Cache-Control': 'private, max-age=3600',
      'X-Content-Type-Options': 'nosniff'
    }
  });
}
