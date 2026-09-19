import nodemailer from 'nodemailer';

const SENDER_EMAIL = process.env.GMAIL_USER || 'immluciferortal@gmail.com';
const SENDER_PASSWORD = process.env.GMAIL_APP_PASSWORD;

let transporter = null;

function getTransporter() {
  if (!SENDER_PASSWORD) return null;
  if (!transporter) {
    transporter = nodemailer.createTransport({
      service: 'gmail',
      auth: { user: SENDER_EMAIL, pass: SENDER_PASSWORD }
    });
  }
  return transporter;
}

export function isMailerConfigured() {
  return Boolean(SENDER_PASSWORD);
}

export async function sendApprovalEmail(toEmail, name) {
  const client = getTransporter();
  if (!client || !toEmail) {
    console.warn('[mailer] Skipped approval email — Gmail not configured or no recipient email.', { toEmail, configured: Boolean(client) });
    return { sent: false, reason: !client ? 'not_configured' : 'no_recipient' };
  }

  const firstName = (name || 'Runner').split(' ')[0];

  await client.sendMail({
    from: `"The Chase Club" <${SENDER_EMAIL}>`,
    to: toEmail,
    subject: "You're approved — The Chase Club",
    text: `Hi ${firstName},\n\nYour access request to The Chase Club has been approved! Sign back in with your mobile number to see full run details — dates, meet points, distances, and pacers — and reserve your spot.\n\nSee you at the start line.\n\n— The Chase Club`,
    html: `
      <div style="font-family: -apple-system, Helvetica, Arial, sans-serif; max-width: 480px; margin: 0 auto; color: #1d1d1f;">
        <h2 style="letter-spacing: -0.02em;">You're approved, ${firstName}.</h2>
        <p style="color: #6e6e73; font-size: 15px; line-height: 1.6;">
          Your access request to <strong>The Chase Club</strong> has been approved. Sign back in with your mobile number to see full run details — dates, meet points, distances, and pacers — and reserve your spot.
        </p>
        <p style="color: #6e6e73; font-size: 15px; line-height: 1.6;">See you at the start line.</p>
        <p style="color: #1d1d1f; font-weight: 700; margin-top: 24px;">— The Chase Club</p>
      </div>
    `
  });

  return { sent: true };
}
