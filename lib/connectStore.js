// Chase Club Connect, server side: profiles, decisions, matches, chats,
// open plans and reports in the shared store (Redis in production).
//
// Privacy rules kept here, not in the pages:
//   - other members never see an email, phone or date of birth (only age);
//   - photos are served only through short-lived signed links handed out
//     by these APIs, never by a guessable public URL;
//   - the verification selfie is seen only by Club Admin and is deleted as
//     soon as it is approved or rejected;
//   - no ID document (Aadhaar, PAN…) is ever uploaded or stored here.
import crypto from 'crypto';
import { loadCollection, saveCollection, loadBlob, saveBlob, deleteBlob } from './store';
import { normalizeEmail } from './serverStore';
import { signSession, verifySession } from './session';
import { ageFrom, labelOf, PACES, INTENTS, PERSONALITY, GENDERS } from './connect';

export const KEYS = {
  profiles: 'connect-profiles',
  decisions: 'connect-decisions',
  matches: 'connect-matches',
  plans: 'connect-plans',
  reports: 'connect-reports'
};

export const newId = (prefix) => `${prefix}-${crypto.randomBytes(9).toString('base64url')}`;

export async function load(name) {
  const list = await loadCollection(KEYS[name], []);
  return Array.isArray(list) ? list : [];
}

export async function save(name, list) {
  await saveCollection(KEYS[name], list);
}

export async function profileByEmail(rawEmail) {
  const email = normalizeEmail(rawEmail);
  return (await load('profiles')).find((p) => p.email === email) || null;
}

export const isVerified = (p) => Boolean(p && p.verification?.status === 'verified' && !p.suspended);

// ---------- photos ----------

const PHOTO_ID_RE = /^cph-[A-Za-z0-9_-]{6,40}$/;
export const PHOTO_LINK_TTL = 60 * 60 * 2;

export const isPhotoId = (id) => PHOTO_ID_RE.test(String(id || ''));

export function photoUrl(id) {
  const t = signSession({ kind: 'cphoto', id }, PHOTO_LINK_TTL);
  return `/api/connect/photos/${id}?t=${encodeURIComponent(t)}`;
}

export function photoLinkValid(id, token) {
  const p = verifySession(token);
  return Boolean(p && p.kind === 'cphoto' && p.id === id);
}

export const savePhoto = (id, dataUrl) => saveBlob(`cphoto:${id}`, dataUrl);
export const loadPhoto = (id) => loadBlob(`cphoto:${id}`);
export const deletePhoto = (id) => deleteBlob(`cphoto:${id}`).catch(() => {});

// ---------- what other people see ----------

/** A member as another member sees them: no email, phone or birth date. */
export function card(p, now = Date.now()) {
  if (!p) return null;
  return {
    id: p.id,
    name: p.name,
    age: ageFrom(p.dob, now),
    gender: labelOf(GENDERS, p.gender),
    area: p.area,
    bio: p.bio,
    pace: labelOf(PACES, p.pace),
    intent: labelOf(INTENTS, p.intent),
    likes: p.likes || [],
    dislikes: p.dislikes || [],
    personality: p.personality ? PERSONALITY[p.personality]?.label : null,
    photos: (p.photos || []).map(photoUrl),
    verified: isVerified(p)
  };
}

/** The owner's own profile, with everything they entered. */
export function ownView(p) {
  if (!p) return null;
  const { email, verification, blocked, ...rest } = p;
  return {
    ...rest,
    photos: (p.photos || []).map((id) => ({ id, url: photoUrl(id) })),
    verification: {
      status: verification?.status || 'none',
      challenge: verification?.challenge || null,
      note: verification?.note || '',
      submittedAt: verification?.submittedAt || null
    },
    blockedCount: (blocked || []).length
  };
}

// ---------- chats ----------

export const loadChat = async (matchId) => {
  const c = await loadBlob(`cchat:${matchId}`);
  return Array.isArray(c) ? c : [];
};
export const saveChat = (matchId, list) => saveBlob(`cchat:${matchId}`, list);
export const deleteChat = (matchId) => deleteBlob(`cchat:${matchId}`).catch(() => {});

// ---------- verification selfie ----------

export const saveSelfie = (profileId, dataUrl) => saveBlob(`cverify:${profileId}`, dataUrl);
export const loadSelfie = (profileId) => loadBlob(`cverify:${profileId}`);
export const deleteSelfie = (profileId) => deleteBlob(`cverify:${profileId}`).catch(() => {});

// Liveness-lite: the selfie must show a pose picked by the server, so an
// old photo from the internet cannot pass. A KYC provider with real face
// liveness can replace this later without changing the flow.
const POSES = [
  'Hold up three fingers next to your face',
  'Touch your left ear with your right hand',
  'Give a thumbs-up with your left hand',
  'Make a peace sign over one eye',
  'Hold your palm flat under your chin',
  'Point at the camera with both hands'
];
export function newChallenge() {
  const pose = POSES[crypto.randomInt(POSES.length)];
  const code = String(crypto.randomInt(100, 1000));
  return `${pose}, and write "${code} CHASE" on a piece of paper in the photo.`;
}
