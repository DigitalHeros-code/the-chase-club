// Member photos, server side: every upload is decoded and written again as a
// plain JPEG, which proves it is an image and drops the location and camera
// data. The small picture hash spots a photo already used on another Chase ID.
import sharp from 'sharp';

const DATA_URL = /^data:image\/[a-z+.-]+;base64,([A-Za-z0-9+/]+={0,2})$/;
const MAX_BYTES = 10 * 1024 * 1024;
const TARGET = 420 * 1024;

export async function cleanPhoto(dataUrl) {
  const m = typeof dataUrl === 'string' ? dataUrl.match(DATA_URL) : null;
  if (!m || m[1].length * 0.75 > MAX_BYTES) return null;
  try {
    const src = Buffer.from(m[1], 'base64');
    const base = sharp(src, { limitInputPixels: 60e6 }).rotate();
    let out;
    for (const [edge, quality] of [[1600, 82], [1400, 74], [1100, 70], [900, 62]]) {
      out = await base.clone().resize(edge, edge, { fit: 'inside', withoutEnlargement: true }).flatten({ background: '#fff' }).jpeg({ quality }).toBuffer();
      if (out.length <= TARGET) break;
    }
    const px = await sharp(out).greyscale().resize(9, 8, { fit: 'fill' }).raw().toBuffer();
    let hash = '';
    for (let y = 0; y < 8; y += 1) for (let x = 0; x < 8; x += 1) hash += px[y * 9 + x] > px[y * 9 + x + 1] ? '1' : '0';
    return { dataUrl: `data:image/jpeg;base64,${out.toString('base64')}`, hash };
  } catch {
    return null;
  }
}

/** Nearly the same picture? (at most 4 of 64 points differ) */
export const samePhoto = (a, b) => {
  if (!a || !b) return false;
  let d = 0;
  for (let i = 0; i < 64; i += 1) if (a[i] !== b[i]) d += 1;
  return d <= 4;
};
