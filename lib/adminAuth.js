// Admin access is intentionally separate from the runner signup/login system:
// no admin record ever lives in serverUsers, and no admin exists unless
// these two env vars are set. Configure them in .env.local — never commit
// real values.

import crypto from 'crypto';

function safeEqual(a, b) {
  const ha = crypto.createHash('sha256').update(String(a)).digest();
  const hb = crypto.createHash('sha256').update(String(b)).digest();
  return crypto.timingSafeEqual(ha, hb);
}

export function verifyAdminCredentials(email, password) {
  const adminEmail = process.env.ADMIN_EMAIL;
  const adminPassword = process.env.ADMIN_PASSWORD;

  if (!adminEmail || !adminPassword) {
    return { success: false, error: 'Admin access is not configured on this server. Set ADMIN_EMAIL and ADMIN_PASSWORD — in .env.local for local dev, or in your hosting provider\'s project environment variables (e.g. Vercel Project Settings → Environment Variables) for the deployed site.' };
  }

  const emailMatches = safeEqual(String(email || '').trim().toLowerCase(), adminEmail.trim().toLowerCase());
  const passwordMatches = safeEqual(String(password || ''), adminPassword);

  if (!emailMatches || !passwordMatches) {
    return { success: false, error: 'Incorrect admin ID or password.' };
  }

  return {
    success: true,
    user: {
      id: 'admin',
      name: process.env.ADMIN_NAME || 'Club Admin',
      email: adminEmail,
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
