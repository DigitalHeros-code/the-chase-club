import { NextResponse } from 'next/server';
import { getUserByEmail, setUserPassword, publicUser, normalizeEmail } from '../../../../lib/serverStore';
import { signSession } from '../../../../lib/session';
import { clientIp, rateLimit } from '../../../../lib/security';
import { createResetCode, checkResetCode } from '../../../../lib/passwordReset';
import { sendPasswordResetCode } from '../../../../lib/mailer';
import { adminEmail, adminRecoveryEmail, setAdminPassword, verifyAdminCredentials } from '../../../../lib/adminAuth';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const fail = (error, status = 400) => NextResponse.json({ success: false, error }, { status });

// POST { action: 'send', email }                     → emails a 6-digit code
// POST { action: 'reset', email, code, password }    → sets the new password and signs in
// The admin ID works too: its code goes to the admin recovery inbox (see
// lib/adminAuth.js) and the new password replaces ADMIN_PASSWORD.
const maskEmail = (e) => e.replace(/^(.)(.*)(.@.*)$/, (_, a, mid, b) => a + '*'.repeat(Math.min(mid.length, 6)) + b);
export async function POST(request) {
  try {
    const limited = await rateLimit(`forgot:${clientIp(request)}`, 40, 600);
    if (limited) return limited;

    const body = await request.json();
    const email = normalizeEmail(String(body.email ?? '').slice(0, 160));
    if (!EMAIL_RE.test(email)) return fail('Enter the Gmail address you registered with.');

    if (body.action === 'send') {
      const perEmail = await rateLimit(`forgot-send:${email}`, 4, 900);
      if (perEmail) return perEmail;

      if (adminEmail() && email === normalizeEmail(adminEmail())) {
        const inbox = adminRecoveryEmail();
        if (!inbox) return fail('No recovery inbox is set for the admin account. Set ADMIN_RECOVERY_EMAIL in the site settings.', 503);
        const code = await createResetCode(email);
        const mail = await sendPasswordResetCode(inbox, 'Club Admin', code, { admin: true }).catch((err) => {
          console.error('[forgot] admin email failed:', err.message);
          return { sent: false };
        });
        if (!mail.sent) return fail('We couldn’t send the email just now. Please try again in a minute.', 503);
        return NextResponse.json({ success: true, sentTo: maskEmail(inbox) });
      }

      // Asked from the admin sign-in: a member account is no use there.
      if (body.admin === true) return fail('This is not the Club Admin ID. Check the spelling.', 404);

      const user = await getUserByEmail(email);
      if (!user) {
        return fail('No account uses this email. Check the spelling, or register instead.', 404);
      }

      const code = await createResetCode(email);
      const mail = await sendPasswordResetCode(user.email, user.name, code).catch((err) => {
        console.error('[forgot] email failed:', err.message);
        return { sent: false };
      });
      if (!mail.sent) return fail('We couldn’t send the email just now. Please try again in a minute.', 503);
      return NextResponse.json({ success: true, sentTo: user.email });
    }

    if (body.action === 'reset') {
      const perEmail = await rateLimit(`forgot-check:${email}`, 15, 900);
      if (perEmail) return perEmail;

      const password = String(body.password ?? '').slice(0, 200);
      if (password.length < 6) return fail('New password must be at least 6 characters.');

      const check = await checkResetCode(email, body.code);
      if (!check.ok) return fail(check.error);

      if (adminEmail() && email === normalizeEmail(adminEmail())) {
        await setAdminPassword(password);
        const admin = await verifyAdminCredentials(email, password);
        if (!admin.success) return fail(admin.error, 500);
        const token = signSession({ email: admin.user.email, role: 'admin' }, 60 * 60 * 24 * 7);
        return NextResponse.json({ success: true, token, user: admin.user });
      }

      const user = await setUserPassword(email, password);
      if (!user) return fail('No account uses this email.', 404);

      const token = signSession({ email: user.email, role: user.role });
      return NextResponse.json({ success: true, token, user: publicUser(user) });
    }

    return fail('Unknown action.');
  } catch (error) {
    return fail('Something went wrong. Please try again.', 500);
  }
}
