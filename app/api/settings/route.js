import { NextResponse } from 'next/server';
import { loadCollection, saveCollection } from '../../../lib/store';
import { getSessionFromRequest, requireAdmin } from '../../../lib/session';
import { getAccess } from '../../../lib/access';
import { deletePoster, posterIdFromUrl } from '../../../lib/posters';
import { cleanSite } from '../../../lib/siteFacts';
import { refreshPublicSnapshot } from '../../../lib/publicData';

const UPI_RE = /^[A-Za-z0-9._-]{2,64}@[A-Za-z0-9.-]{2,40}$/;

// Payment screen shown in the run registration form. Public on purpose:
// runners need the UPI ID and QR code to pay.
function cleanPayment(raw = {}) {
  const upiId = String(raw.upiId || '').trim();
  return {
    upiId: UPI_RE.test(upiId) ? upiId : '',
    payeeName: String(raw.payeeName || '').trim().slice(0, 60),
    qrUrl: posterIdFromUrl(raw.qrUrl) ? raw.qrUrl : '',
    note: String(raw.note || '').trim().slice(0, 300)
  };
}

const SETTINGS_KEY = 'settings';

// nextRun is intentionally null until an admin sets it — no fabricated defaults.
const defaultSettings = { nextRun: { dateTimeISO: null, location: '' } };

// The countdown date is public; the meet point is only sent to the admin
// and to runners who have been approved for a run.
export async function GET(request) {
  const settings = await loadCollection(SETTINGS_KEY, defaultSettings);
  const access = await getAccess(getSessionFromRequest(request));
  const maySeeLocation = access.isAdmin || Array.from(access.runStatus.values()).includes('approved');
  if (maySeeLocation) return NextResponse.json({ success: true, settings });
  return NextResponse.json({
    success: true,
    settings: { ...settings, nextRun: { dateTimeISO: settings.nextRun?.dateTimeISO || null, location: '' } }
  });
}

export async function POST(request) {
  if (!requireAdmin(request)) {
    return NextResponse.json({ success: false, error: 'Admin sign-in required.' }, { status: 401 });
  }

  try {
    const body = await request.json();
    const current = await loadCollection(SETTINGS_KEY, defaultSettings);

    let updated = current;
    if (body.action === 'clear_next_run') {
      updated = { ...current, nextRun: { dateTimeISO: null, location: '' } };
    } else if (body.payment) {
      const payment = cleanPayment(body.payment);
      if (body.payment.upiId && !payment.upiId) {
        return NextResponse.json({ success: false, error: 'That UPI ID does not look right (e.g. chaseclub@okaxis).' }, { status: 400 });
      }
      if (current.payment?.qrUrl && current.payment.qrUrl !== payment.qrUrl) await deletePoster(current.payment.qrUrl);
      updated = { ...current, payment };
    } else if (body.site) {
      // Club facts typed in Control → Site facts (all public).
      updated = { ...current, site: cleanSite(body.site) };
    } else if (body.nextRun) {
      updated = {
        ...current,
        nextRun: {
          dateTimeISO: body.nextRun.dateTimeISO || null,
          location: body.nextRun.location || ''
        }
      };
    }

    await saveCollection(SETTINGS_KEY, updated);
    refreshPublicSnapshot();
    return NextResponse.json({ success: true, settings: updated });
  } catch (error) {
    return NextResponse.json({ success: false, error: 'Something went wrong. Please try again.' }, { status: 500 });
  }
}
