// Run poster helpers shared by the poster and events API routes (server only).
import { deleteBlob } from './store';

// Decoded size cap. The admin panel resizes posters to about 1350px on the
// long edge before upload, which lands well under this.
export const POSTER_MAX_BYTES = 600 * 1024;

const DATA_URL_RE = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/]+={0,2})$/;
const POSTER_URL_RE = /^\/api\/posters\/(pst-[A-Za-z0-9_-]{6,40})$/;

export function parsePosterDataUrl(dataUrl) {
  const m = typeof dataUrl === 'string' ? dataUrl.match(DATA_URL_RE) : null;
  if (!m) return null;
  const base64 = m[2];
  const bytes = Math.floor((base64.length * 3) / 4) - (base64.endsWith('==') ? 2 : base64.endsWith('=') ? 1 : 0);
  return { mime: m[1], base64, bytes };
}

// Only poster URLs this site issued are accepted on a run.
export function posterIdFromUrl(url) {
  const m = typeof url === 'string' ? url.match(POSTER_URL_RE) : null;
  return m ? m[1] : null;
}

export async function deletePoster(url) {
  const id = posterIdFromUrl(url);
  if (!id) return;
  try {
    await deleteBlob(`poster:${id}`);
  } catch {
    // An orphaned poster is harmless; never fail the run edit over it.
  }
}
