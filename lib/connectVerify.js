// Chase Club Connect: the outside checks that sit next to the admin-reviewed
// live selfie. Each one switches on only when its keys are set in the
// environment, so the site keeps working while a provider is being set up.
//
//   Phone OTP   Twilio Verify   TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_VERIFY_SID
//   Age (18+)   DigiLocker      DIGILOCKER_CLIENT_ID, DIGILOCKER_CLIENT_SECRET
//                               (optional DIGILOCKER_REDIRECT_URI, default
//                               https://thechaseclub.in/api/connect/digilocker)
//
// What we keep: a keyed fingerprint of the phone number (to stop one number
// running many profiles) and its last two digits; from DigiLocker only the
// birth date and a fingerprint of the DigiLocker id. Never the document,
// the Aadhaar number, the DigiLocker name, gender, photo or access token.
import crypto from 'crypto';
import { keyedHash } from './session';
import { loadBlob, saveBlob, deleteBlob } from './store';

// ---------- phone OTP (Twilio Verify) ----------

const twilio = () => {
  const sid = process.env.TWILIO_ACCOUNT_SID;
  const token = process.env.TWILIO_AUTH_TOKEN;
  const service = process.env.TWILIO_VERIFY_SID;
  return sid && token && service ? { sid, token, service } : null;
};

export const phoneCheckOn = () => Boolean(twilio());

/** Indian mobile numbers only: returns "+91XXXXXXXXXX" or null. */
export function normalizePhone(raw) {
  let d = String(raw || '').replace(/[^\d]/g, '');
  if (d.length === 12 && d.startsWith('91')) d = d.slice(2);
  if (d.length === 11 && d.startsWith('0')) d = d.slice(1);
  return /^[6-9]\d{9}$/.test(d) ? `+91${d}` : null;
}

export const phoneFingerprint = (e164) => keyedHash(e164, 'phone');

async function twilioPost(path, form) {
  const t = twilio();
  const res = await fetch(`https://verify.twilio.com/v2/Services/${t.service}/${path}`, {
    method: 'POST',
    headers: {
      Authorization: `Basic ${Buffer.from(`${t.sid}:${t.token}`).toString('base64')}`,
      'Content-Type': 'application/x-www-form-urlencoded'
    },
    body: new URLSearchParams(form),
    cache: 'no-store'
  });
  const data = await res.json().catch(() => ({}));
  return { status: res.status, data };
}

/** Sends a 6-digit code by SMS. Returns { ok } or { error }. */
export async function sendPhoneCode(e164) {
  const { status, data } = await twilioPost('Verifications', { To: e164, Channel: 'sms' });
  if (status < 300) return { ok: true };
  console.warn('[connect] OTP send failed', status, data?.code);
  if (data?.code === 60203) return { error: 'Too many codes sent to this number. Try again later.' };
  if (data?.code === 60200 || data?.code === 21211) return { error: 'That number does not look right.' };
  return { error: 'Could not send the code right now. Please try again in a minute.' };
}

/** True when the code is right. Twilio expires codes after 10 minutes. */
export async function checkPhoneCode(e164, code) {
  if (!/^\d{4,10}$/.test(String(code || ''))) return false;
  const { status, data } = await twilioPost('VerificationCheck', { To: e164, Code: String(code) });
  return status < 300 && data?.status === 'approved';
}

// ---------- age check (DigiLocker, Meri Pehchaan OAuth 2.0 + PKCE) ----------
// Spec: "Requester - Meri Pehchaan API Specification" v2.4 (NeGD, Sep 2026).

const DL_BASE = 'https://digilocker.meripehchaan.gov.in/public/oauth2/1';
const DL_STATE_TTL_MS = 15 * 60 * 1000;

const digilocker = () => {
  const id = process.env.DIGILOCKER_CLIENT_ID;
  const secret = process.env.DIGILOCKER_CLIENT_SECRET;
  if (!id || !secret) return null;
  return { id, secret, redirect: process.env.DIGILOCKER_REDIRECT_URI || 'https://thechaseclub.in/api/connect/digilocker' };
};

export const ageCheckOn = () => Boolean(digilocker());

/** Starts the consent flow for a profile; returns the DigiLocker URL to open. */
export async function digilockerStart(profileId) {
  const c = digilocker();
  const state = crypto.randomBytes(24).toString('base64url');
  const verifier = crypto.randomBytes(48).toString('base64url'); // 64 chars, spec allows 43–128
  const challenge = crypto.createHash('sha256').update(verifier).digest('base64url');
  await saveBlob(`cdl:${state}`, { profileId, verifier, exp: Date.now() + DL_STATE_TTL_MS });
  const q = new URLSearchParams({
    response_type: 'code',
    client_id: c.id,
    redirect_uri: c.redirect,
    state,
    code_challenge: challenge,
    code_challenge_method: 'S256',
    // Shown to the person on DigiLocker's consent screen (letters, digits, spaces, underscores only).
    purpose: 'Age verification',
    service_name: 'Chase Club Connect'
  });
  return `${DL_BASE}/authorize?${q}`;
}

/** Takes back a state once (it is deleted on read). */
export async function digilockerTakeState(state) {
  if (!/^[A-Za-z0-9_-]{20,64}$/.test(String(state || ''))) return null;
  const s = await loadBlob(`cdl:${state}`);
  await deleteBlob(`cdl:${state}`).catch(() => {});
  if (!s || s.exp < Date.now()) return null;
  return s;
}

/** "31121970" → "1970-12-31" (null if it is not a real date). */
export function dobFromDigilocker(raw) {
  const m = /^(\d{2})(\d{2})(\d{4})$/.exec(String(raw || ''));
  if (!m) return null;
  const iso = `${m[3]}-${m[2]}-${m[1]}`;
  const d = new Date(`${iso}T00:00:00Z`);
  return Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== iso ? null : iso;
}

/** Swaps the code for the token response and keeps only dob + a fingerprint. */
export async function digilockerFinish(code, verifier) {
  const c = digilocker();
  const res = await fetch(`${DL_BASE}/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      code: String(code),
      grant_type: 'authorization_code',
      client_id: c.id,
      client_secret: c.secret,
      redirect_uri: c.redirect,
      code_verifier: verifier
    }),
    cache: 'no-store'
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    console.warn('[connect] DigiLocker token failed', res.status, data?.error);
    return { error: 'token' };
  }
  const dob = dobFromDigilocker(data.dob);
  if (!dob || !data.digilockerid) return { error: 'nodob' };
  return { dob, fingerprint: keyedHash(String(data.digilockerid), 'digilocker') };
}

// ---------- live selfie (liveness) ----------

export const LIVENESS_STEPS = {
  left: 'Turn your head to your left',
  right: 'Turn your head to your right',
  blink: 'Blink both eyes',
  smile: 'Give a big smile',
  mouth: 'Open your mouth wide'
};

/** Three different moves in a random order, picked by the server. */
export function newLivenessSteps() {
  const pool = Object.keys(LIVENESS_STEPS);
  const out = [];
  while (out.length < 3) out.push(pool.splice(crypto.randomInt(pool.length), 1)[0]);
  return out;
}

/** Which outside checks a member still needs before the selfie can go in. */
export function pendingChecks(profile) {
  const need = [];
  if (phoneCheckOn() && !profile?.phone?.verifiedAt) need.push('phone');
  if (ageCheckOn() && profile?.idCheck?.status !== 'verified') need.push('age');
  return need;
}
