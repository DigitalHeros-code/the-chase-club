// Admin access is intentionally separate from the runner signup/login system:
// no admin record ever lives in serverUsers, and no admin exists unless
// these two env vars are set. Configure them in .env.local — never commit
// real values.
//
// Forgot password: once the admin resets it with an emailed code, a bcrypt
// hash of the new password is kept in the store ("admin-password" blob) and
// replaces ADMIN_PASSWORD. Delete that blob to go back to the env password.

import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import { loadBlob, saveBlob } from './store';

const OVERRIDE_BLOB = 'admin-password';

function safeEqual(a, b) {
  const ha = crypto.createHash('sha256').update(String(a)).digest();
  const hb = crypto.createHash('sha256').update(String(b)).digest();
  return crypto.timingSafeEqual(ha, hb);
}

export function adminEmail() {
  return String(process.env.ADMIN_EMAIL || '').trim().toLowerCase();
}

// The admin ID (e.g. admin@thechaseclub.in) has no mailbox, so reset codes go
// to ADMIN_RECOVERY_EMAIL, or else the club Gmail that sends the site's mail.
export function adminRecoveryEmail() {
  return String(process.env.ADMIN_RECOVERY_EMAIL || process.env.GMAIL_USER || '').trim();
}

export async function setAdminPassword(password) {
  await saveBlob(OVERRIDE_BLOB, { hash: bcrypt.hashSync(String(password), 10), changedAt: new Date().toISOString() });
}

export async function verifyAdminCredentials(email, password) {
  const configuredEmail = adminEmail();
  const envPassword = process.env.ADMIN_PASSWORD;

  if (!configuredEmail || !envPassword) {
    return { success: false, error: 'Admin access is not configured on this server. Set ADMIN_EMAIL and ADMIN_PASSWORD — in .env.local for local dev, or in your hosting provider\'s project environment variables (e.g. Vercel Project Settings → Environment Variables) for the deployed site.' };
  }

  const emailMatches = safeEqual(String(email || '').trim().toLowerCase(), configuredEmail);
  let passwordMatches = false;
  const override = emailMatches ? await loadBlob(OVERRIDE_BLOB).catch(() => null) : null;
  if (override?.hash) {
    passwordMatches = bcrypt.compareSync(String(password || ''), override.hash);
  } else {
    passwordMatches = safeEqual(String(password || ''), envPassword);
  }

  if (!emailMatches || !passwordMatches) {
    return { success: false, error: 'Incorrect admin ID or password.' };
  }

  return {
    success: true,
    user: {
      id: 'admin',
      name: process.env.ADMIN_NAME || 'Club Admin',
      email: process.env.ADMIN_EMAIL,
      phone: '',
      instagram: '',
      pace: '',
      role: 'admin',
      status: 'approved',
      createdAt: null,
      lastLoginAt: new Date().toISOString()
    }
  };
}
