import { MAX_PHOTOS, PHOTO_MAX_BYTES } from '../../../../lib/connect';
import { save, newId, ownView, savePhoto, deletePhoto } from '../../../../lib/connectStore';
import { parsePosterDataUrl } from '../../../../lib/posters';
import { member, ok, fail, locked } from '../../../../lib/connectApi';
import { rateLimit } from '../../../../lib/security';

export const dynamic = 'force-dynamic';

// Add a photo (a JPEG/PNG/WebP data URL, already shrunk in the browser).
export const POST = locked(async (request) => {
  const m = await member(request);
  if (m.error) return m.error;
  const limited = await rateLimit(`connect-photo:${m.email}`, 40, 3600);
  if (limited) return limited;

  const me = m.profile;
  if ((me.photos || []).length >= MAX_PHOTOS) return fail(`You can add up to ${MAX_PHOTOS} photos. Remove one first.`);
  const body = await request.json().catch(() => ({}));
  const parsed = parsePosterDataUrl(body.dataUrl);
  if (!parsed) return fail('Upload a JPG, PNG or WebP photo.');
  if (parsed.bytes > PHOTO_MAX_BYTES) return fail('That photo is too large. Try another.', 413);

  const id = newId('cph');
  await savePhoto(id, body.dataUrl);
  me.photos = [...(me.photos || []), id];
  // New photos on a verified profile go back to Club Admin for a look.
  if (me.verification?.status === 'verified') me.verification.photosChangedAt = new Date().toISOString();
  me.updatedAt = new Date().toISOString();
  await save('profiles', m.profiles);
  return ok({ profile: ownView(me) });
});

export const DELETE = locked(async (request) => {
  const m = await member(request);
  if (m.error) return m.error;
  const id = new URL(request.url).searchParams.get('id');
  const me = m.profile;
  if (!(me.photos || []).includes(id)) return fail('Photo not found.', 404);
  me.photos = me.photos.filter((p) => p !== id);
  me.updatedAt = new Date().toISOString();
  await save('profiles', m.profiles);
  await deletePhoto(id);
  return ok({ profile: ownView(me) });
});
