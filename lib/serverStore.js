// Shared in-memory server-side store for the demo backend, backed by a
// JSON file (see lib/fileStore.js) so it survives a dev server restart.

import bcrypt from 'bcryptjs';
import { readJSON, writeJSON } from './fileStore';

const g = globalThis;

if (!g.__chaseUsers) {
  const saved = readJSON('users.json', []);
  g.__chaseUsers = new Map(saved.map((u) => [u.email, u]));
}

export const serverUsers = g.__chaseUsers;

function persistUsers() {
  writeJSON('users.json', Array.from(serverUsers.values()));
}

export function normalizeEmail(raw) {
  return String(raw || '').trim().toLowerCase();
}

export function normalizePhone(raw) {
  return String(raw || '').replace(/\D/g, '').slice(-10);
}

export function hashPassword(plain) {
  return bcrypt.hashSync(String(plain), 10);
}

export function comparePassword(plain, hash) {
  if (!hash) return false;
  return bcrypt.compareSync(String(plain), hash);
}

export function registerUser({ name, email, phone, password, instagram, pace, preferredEvent }) {
  const normalizedEmail = normalizeEmail(email);
  const normalizedPhone = normalizePhone(phone);

  if (serverUsers.has(normalizedEmail)) {
    return { success: false, error: 'An account with this email already exists. Sign in instead.' };
  }

  const user = {
    id: 'user-' + Date.now(),
    name: name || 'Runner',
    email: normalizedEmail,
    phone: normalizedPhone,
    passwordHash: hashPassword(password),
    instagram: instagram || '',
    pace: pace || '',
    preferredEvent: preferredEvent || '',
    role: 'member',
    status: 'pending',
    createdAt: new Date().toISOString(),
    lastLoginAt: new Date().toISOString()
  };

  serverUsers.set(normalizedEmail, user);
  persistUsers();
  return { success: true, user };
}

export function verifyCredentials(email, password) {
  const normalizedEmail = normalizeEmail(email);
  const user = serverUsers.get(normalizedEmail);

  if (!user) {
    return { success: false, code: 'no_account', error: 'No account found for this email.' };
  }
  if (!comparePassword(password, user.passwordHash)) {
    return { success: false, code: 'bad_password', error: 'Incorrect email or password.' };
  }

  user.lastLoginAt = new Date().toISOString();
  persistUsers();
  return { success: true, user };
}

export function setUserStatus(rawEmail, status) {
  const email = normalizeEmail(rawEmail);
  const user = serverUsers.get(email);
  if (!user) return null;
  user.status = status;
  serverUsers.set(email, user);
  persistUsers();
  return user;
}

// The configured admin address (see lib/adminAuth.js) always has full
// access to run details — it never lives in serverUsers, so it needs its
// own check here rather than a status lookup.
export function isApprovedEmail(rawEmail) {
  const email = normalizeEmail(rawEmail);
  if (!email) return false;
  if (process.env.ADMIN_EMAIL && email === normalizeEmail(process.env.ADMIN_EMAIL)) return true;
  const user = serverUsers.get(email);
  return Boolean(user && user.status === 'approved');
}

export function publicUser(user) {
  if (!user) return null;
  const { id, name, email, phone, instagram, pace, preferredEvent, role, status, createdAt, lastLoginAt } = user;
  return { id, name, email, phone, instagram, pace, preferredEvent, role, status, createdAt, lastLoginAt };
}
