import { requireAdmin } from '../../../../lib/session';
import { loadBlob } from '../../../../lib/store';
import { parsePosterDataUrl } from '../../../../lib/posters';

export const dynamic = 'force-dynamic';

// A runner's payment screenshot. Admin only: it can show their name, UPI
// handle and transaction details, so it is never public like a poster.
// The admin panel fetches it with its token and shows it from a blob URL.
export async function GET(request) {
  if (!requireAdmin(request)) return new Response('Admin sign-in required.', { status: 401 });
  const id = new URL(request.url).searchParams.get('id') || '';
  if (!/^req-[A-Za-z0-9_-]{6,40}$/.test(id)) return new Response('Not found', { status: 404 });

  const parsed = parsePosterDataUrl(await loadBlob(`proof:${id}`));
  if (!parsed) return new Response('Not found', { status: 404 });

  return new Response(Buffer.from(parsed.base64, 'base64'), {
    headers: {
      'Content-Type': parsed.mime,
      'Cache-Control': 'private, no-store',
      'X-Content-Type-Options': 'nosniff'
    }
  });
}
