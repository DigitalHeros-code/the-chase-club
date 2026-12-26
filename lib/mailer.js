import nodemailer from 'nodemailer';
import { formatClock, mapsOpenLink } from './runs';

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

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

const SITE_URL = (process.env.SITE_URL || 'https://thechaseclub.in').replace(/\/$/, '');

// The approved-runner details of one run, as plain-text lines and as HTML
// rows. Only ever called for people who are approved for that run.
function runDetails(run) {
  if (!run) return { text: '', html: '' };
  const rows = [];
  const date = run.dateDay ? `${run.time ? run.time.split(',')[0] + ', ' : ''}${run.dateDay} ${run.dateMonth} ${run.year || ''}`.trim() : '';
  if (date) rows.push(['Date', date]);
  if (run.reportingTime) rows.push(['Reach by', formatClock(run.reportingTime)]);
  if (run.startTime) rows.push(['Run starts', formatClock(run.startTime)]);
  if (run.location || run.venue) rows.push(['Meet point', [run.location, run.venue && !String(run.location || '').includes(run.venue) ? run.venue : ''].filter(Boolean).join(' · ')]);
  if (run.distance) rows.push(['Distance', run.distance]);
  if (run.contactName || run.contactPhone) rows.push(['On-ground contact', [run.contactName, run.contactPhone ? `+91 ${run.contactPhone}` : ''].filter(Boolean).join(' · ')]);
  const map = mapsOpenLink(run);
  const plan = Array.isArray(run.schedule) ? run.schedule : [];

  const text = [
    ...rows.map(([k, v]) => `${k}: ${v}`),
    map ? `Map: ${map}` : '',
    plan.length ? `\nActivity plan:\n${plan.map((p) => `  ${p.time ? formatClock(p.time) + '  ' : ''}${p.title}`).join('\n')}` : '',
    run.privateNote ? `\nNote: ${run.privateNote}` : ''
  ].filter(Boolean).join('\n');

  const cell = 'padding: 7px 0; vertical-align: top; font-size: 14px; line-height: 1.5;';
  const html = `
    <table role="presentation" style="width: 100%; border-collapse: collapse; margin: 18px 0 8px; border-top: 1px solid #e5e5ea;">
      ${rows.map(([k, v]) => `<tr><td style="${cell} color: #6e6e73; width: 130px; padding-right: 12px;">${escapeHtml(k)}</td><td style="${cell} color: #1d1d1f; font-weight: 600;">${escapeHtml(v)}</td></tr>`).join('')}
    </table>
    ${map ? `<p style="margin: 14px 0;"><a href="${escapeHtml(map)}" style="display: inline-block; background: #0e1117; color: #fff; text-decoration: none; padding: 11px 18px; border-radius: 12px; font-weight: 700; font-size: 14px;">Open the meet point in Google Maps</a></p>` : ''}
    ${plan.length ? `
      <h3 style="font-size: 15px; margin: 22px 0 6px;">Activity plan</h3>
      <table role="presentation" style="width: 100%; border-collapse: collapse;">
        ${plan.map((p) => `<tr><td style="${cell} color: #6e6e73; width: 80px; font-family: ui-monospace, Menlo, monospace;">${escapeHtml(p.time ? formatClock(p.time) : '')}</td><td style="${cell} color: #1d1d1f;">${escapeHtml(p.title)}</td></tr>`).join('')}
      </table>` : ''}
    ${run.privateNote ? `<p style="color: #1d1d1f; font-size: 14px; line-height: 1.6; background: #f5f5f7; padding: 12px 14px; border-radius: 12px; margin-top: 18px;">${escapeHtml(run.privateNote)}</p>` : ''}
  `;
  return { text, html };
}

function wrapHtml(heading, intro, body, outro) {
  return `
    <div style="font-family: -apple-system, Helvetica, Arial, sans-serif; max-width: 520px; margin: 0 auto; color: #1d1d1f;">
      <h2 style="letter-spacing: -0.02em;">${escapeHtml(heading)}</h2>
      <p style="color: #6e6e73; font-size: 15px; line-height: 1.6;">${escapeHtml(intro)}</p>
      ${body}
      <p style="color: #6e6e73; font-size: 14px; line-height: 1.6; margin-top: 20px;">${outro}</p>
      <p style="color: #1d1d1f; font-weight: 700; margin-top: 24px;">— The Chase Club</p>
    </div>
  `;
}

// Sent when Club Admin approves a request to join a run or to play the games.
// For a run it carries the full run pass: timings, meet point, map and plan.
// `noPassword`: they registered without signing up, so say how to sign in.
export async function sendRequestApprovedEmail(toEmail, name, { type, runLabel, run, noPassword = false }) {
  const client = getTransporter();
  if (!client || !toEmail) {
    return { sent: false, reason: !client ? 'not_configured' : 'no_recipient' };
  }

  const firstName = (name || 'Runner').split(' ')[0];
  const line = type === 'games'
    ? 'Your request to play the club games has been approved. Sign in and open the Games page to play.'
    : `Your registration for ${runLabel || 'the run'} is approved. Here is everything you need for the day. The same details, the live map and any updates are on your run card at ${SITE_URL}/events${noPassword ? ', already open on the phone you registered with. On another device, tap Sign in, then Forgot password, and set a password with this email address' : ' once you sign in'}.`;
  const details = type === 'games' ? { text: '', html: '' } : runDetails(run);
  const outro = type === 'games'
    ? 'See you at the start line.'
    : `Can't make it any more? Please tell us so someone on the waitlist gets your spot. See you at the start line.`;

  await client.sendMail({
    from: `"The Chase Club" <${SENDER_EMAIL}>`,
    to: toEmail,
    subject: type === 'games' ? "You're in — The Chase Club" : `You're in: ${runLabel || 'Chase Club run'}`,
    text: `Hi ${firstName},

${line}

${details.text}

${outro}

— The Chase Club`,
    html: wrapHtml(`You're in, ${firstName}.`, line, details.html, escapeHtml(outro))
  });

  return { sent: true };
}

// Club Admin's update/reminder for one run. Goes ONLY to the approved
// runners passed in (the caller filters), in BCC batches so nobody sees
// anyone else's address.
export async function sendRunUpdateEmail(recipients, { run, runLabel, message }) {
  const client = getTransporter();
  const to = [...new Set((recipients || []).filter(Boolean))];
  if (!client || !to.length) {
    return { sent: 0, reason: !client ? 'not_configured' : 'no_recipients' };
  }

  const intro = message
    ? message
    : `A reminder for ${runLabel || 'your run'}. Here are the latest details.`;
  const details = runDetails(run);
  const outro = `Live map and updates: <a href="${SITE_URL}/events" style="color: #1d1d1f;">${SITE_URL.replace(/^https?:\/\//, '')}/events</a> (sign in to see your run card).`;

  let sent = 0;
  for (let i = 0; i < to.length; i += 50) {
    const batch = to.slice(i, i + 50);
    await client.sendMail({
      from: `"The Chase Club" <${SENDER_EMAIL}>`,
      to: `"The Chase Club" <${SENDER_EMAIL}>`,
      bcc: batch,
      subject: `Update: ${runLabel || 'Chase Club run'}`,
      text: `Hi runner,

${intro}

${details.text}

Live map and updates: ${SITE_URL}/events

— The Chase Club`,
      html: wrapHtml('Run update', intro, details.html, outro)
    });
    sent += batch.length;
  }
  return { sent };
}

// Forgot password: the 6-digit code from lib/passwordReset.js.
export async function sendPasswordResetCode(toEmail, name, code, { admin = false } = {}) {
  const client = getTransporter();
  if (!client || !toEmail) {
    return { sent: false, reason: !client ? 'not_configured' : 'no_recipient' };
  }
  const firstName = admin ? 'Admin' : (name || 'Runner').split(' ')[0];
  const intro = admin
    ? 'Someone (hopefully you) asked to reset the Club Admin password for the Control Centre. Enter this code on the site to choose a new admin password. It works for 10 minutes.'
    : 'Someone (hopefully you) asked to reset the password for your Chase Club account. Enter this code on the site to choose a new password. It works for 10 minutes.';
  const outro = "Didn't ask for this? Ignore this email. Your password stays the same, and nobody can change it without this code.";

  await client.sendMail({
    from: `"The Chase Club" <${SENDER_EMAIL}>`,
    to: toEmail,
    subject: admin ? `${code} is your Chase Club ADMIN password reset code` : `${code} is your Chase Club password reset code`,
    text: `Hi ${firstName},

${intro}

Your code: ${code}

${outro}

— The Chase Club`,
    html: wrapHtml(
      `Hi ${firstName}, here's your code.`,
      intro,
      `<p style="font-size: 34px; font-weight: 800; letter-spacing: 0.32em; font-family: ui-monospace, Menlo, monospace; background: #f5f5f7; border-radius: 14px; padding: 18px 0; text-align: center; margin: 20px 0; color: #1d1d1f;">${escapeHtml(code)}</p>`,
      escapeHtml(outro)
    )
  });
  return { sent: true };
}

// Hybrid: one short line and a button (an ID decision, a request, a changed
// date). Never chat text, notes or photos. to: an email address, or 'admin'.
export async function sendNotice({ to, name, text, path }) {
  const client = getTransporter();
  const email = to === 'admin' ? process.env.ADMIN_ALERT_EMAIL || process.env.ADMIN_RECOVERY_EMAIL || SENDER_EMAIL : to;
  if (!client || !email) return { sent: false };
  const url = `${SITE_URL}${path || '/hybrid'}`;
  const hi = to === 'admin' ? 'Club Admin' : name || 'there';
  await client.sendMail({
    from: `"The Chase Club" <${SENDER_EMAIL}>`,
    to: email,
    subject: `Hybrid: ${text.length > 70 ? `${text.slice(0, 67)}...` : text}`,
    text: `Hi ${hi},\n\n${text}\n\n${url}\n\nThe Chase Club`,
    html: wrapHtml(`Hi ${hi},`, text, `<p><a href="${escapeHtml(url)}" style="display: inline-block; background: #f0341c; color: #fff; text-decoration: none; padding: 12px 20px; font-weight: 700;">Open Hybrid</a></p>`, 'You get this because you have a Chase ID.')
  });
  return { sent: true };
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
    text: `Hi ${firstName},\n\nYour access request to The Chase Club has been approved! Sign back in with your mobile number to see full run details — dates, meet points and distances — and reserve your spot.\n\nSee you at the start line.\n\n— The Chase Club`,
    html: `
      <div style="font-family: -apple-system, Helvetica, Arial, sans-serif; max-width: 480px; margin: 0 auto; color: #1d1d1f;">
        <h2 style="letter-spacing: -0.02em;">You're approved, ${firstName}.</h2>
        <p style="color: #6e6e73; font-size: 15px; line-height: 1.6;">
          Your access request to <strong>The Chase Club</strong> has been approved. Sign back in with your mobile number to see full run details — dates, meet points and distances — and reserve your spot.
        </p>
        <p style="color: #6e6e73; font-size: 15px; line-height: 1.6;">See you at the start line.</p>
        <p style="color: #1d1d1f; font-weight: 700; margin-top: 24px;">— The Chase Club</p>
      </div>
    `
  });

  return { sent: true };
}
