// Shared server-side user store. Reads/writes go through lib/store.js,
// which uses Redis when configured (required for correctness on Vercel's
// stateless, multi-instance serverless functions) and falls back to the
// local JSON file store for single-process local dev.

import bcrypt from 'bcryptjs';
import { loadCollection, saveCollection, withLock } from './store';

const USERS_KEY = 'users';

async function loadUsers() {
  const saved = await loadCollection(USERS_KEY, []);
  return new Map(saved.map((u) => [u.email, u]));
}

async function saveUsers(usersMap) {
  await saveCollection(USERS_KEY, Array.from(usersMap.values()));
}

// Applies one change to one account on the latest list. Null if not found.
function changeUser(rawEmail, change) {
  return withLock(USERS_KEY, async () => {
    const users = await loadUsers();
    const user = users.get(normalizeEmail(rawEmail));
    if (!user) return null;
    change(user);
    await saveUsers(users);
    return user;
  });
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

export async function registerUser({ name, email, phone, password, instagram, pace, preferredEvent, answers = {} }) {
  const normalizedEmail = normalizeEmail(email);
  const normalizedPhone = normalizePhone(phone);
  const passwordHash = password ? hashPassword(password) : '';

  return withLock(USERS_KEY, async () => {
    const users = await loadUsers();
    if (users.has(normalizedEmail)) {
      return { success: false, error: 'An account with this email already exists. Sign in, or tap Forgot password to set a new password.' };
    }

    const user = {
      id: 'user-' + Date.now(),
      name: name || 'Runner',
      email: normalizedEmail,
      phone: normalizedPhone,
      // Empty for accounts made by a run registration without signing up: no
      // password works until they set one with Forgot password.
      passwordHash,
      instagram: instagram || '',
      pace: pace || '',
      preferredEvent: preferredEvent || '',
      // Sign-up questions (lib/siteFacts.js): age group, gender, area, reason.
      ageRange: answers.ageRange || '',
      gender: answers.gender || '',
      area: answers.area || '',
      reason: answers.reason || '',
      role: 'member',
      // Accounts are active straight away — nothing to approve. Club Admin
      // only approves requests to join a run or play the games (lib/access.js).
      status: 'active',
      createdAt: new Date().toISOString(),
      lastLoginAt: new Date().toISOString()
    };

    users.set(normalizedEmail, user);
    await saveUsers(users);
    return { success: true, user };
  });
}

export async function verifyCredentials(email, password) {
  const users = await loadUsers();
  const normalizedEmail = normalizeEmail(email);
  const user = users.get(normalizedEmail);

  // Same answer whether the email is unknown or the password is wrong, so
  // nobody can use the sign-in form to check who is a member.
  if (!user || !comparePassword(password, user.passwordHash)) {
    return { success: false, code: 'bad_credentials', error: 'Incorrect email or password.' };
  }

  const updated = await changeUser(normalizedEmail, (u) => { u.lastLoginAt = new Date().toISOString(); });
  return { success: true, user: updated || user };
}

// Forgot-password flow: the caller has already checked the emailed code.
export async function setUserPassword(rawEmail, password) {
  const passwordHash = hashPassword(password);
  return changeUser(rawEmail, (user) => {
    user.passwordHash = passwordHash;
    user.passwordChangedAt = new Date().toISOString();
    user.lastLoginAt = user.passwordChangedAt;
  });
}

export async function setUserStatus(rawEmail, status) {
  return changeUser(rawEmail, (user) => { user.status = status; });
}

export async function getAllUsers() {
  const users = await loadUsers();
  return Array.from(users.values());
}

export async function getUserByEmail(rawEmail) {
  const users = await loadUsers();
  return users.get(normalizeEmail(rawEmail)) || null;
}

// The configured admin address (see lib/adminAuth.js) always has full
// access to run details — it never lives in the users store, so it needs
// its own check here rather than a status lookup.
export async function isApprovedEmail(rawEmail) {
  const email = normalizeEmail(rawEmail);
  if (!email) return false;
  if (process.env.ADMIN_EMAIL && email === normalizeEmail(process.env.ADMIN_EMAIL)) return true;
  const user = await getUserByEmail(email);
  return Boolean(user && user.status === 'approved');
}

export function publicUser(user) {
  if (!user) return null;
  const { id, name, email, phone, instagram, pace, preferredEvent, ageRange, gender, area, reason, role, status, createdAt, lastLoginAt } = user;
  return { id, name, email, phone, instagram, pace, preferredEvent, ageRange, gender, area, reason, role, status, createdAt, lastLoginAt };
}
