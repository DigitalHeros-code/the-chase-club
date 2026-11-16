import { loadBlob } from '../../../../lib/store';
import { parsePosterDataUrl } from '../../../../lib/posters';

// Serves a run poster as a real image. Poster ids are never reused (a new
// upload gets a new id), so the response can be cached for good.
export async function GET(_request, { params }) {
  const id = String(params?.id || '');
  if (!/^pst-[A-Za-z0-9_-]{6,40}$/.test(id)) return new Response('Not found', { status: 404 });

  const parsed = parsePosterDataUrl(await loadBlob(`poster:${id}`));
  if (!parsed) return new Response('Not found', { status: 404 });

  return new Response(Buffer.from(parsed.base64, 'base64'), {
    headers: {
      'Content-Type': parsed.mime,
      'Cache-Control': 'public, max-age=31536000, immutable',
      'X-Content-Type-Options': 'nosniff'
    }
  });
}
