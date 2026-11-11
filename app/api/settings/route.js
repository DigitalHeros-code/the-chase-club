import { NextResponse } from 'next/server';
import { loadCollection, saveCollection } from '../../../lib/store';
import { getSessionFromRequest, requireAdmin } from '../../../lib/session';
import { getAccess } from '../../../lib/access';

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
    return NextResponse.json({ success: true, settings: updated });
  } catch (error) {
    return NextResponse.json({ success: false, error: 'Something went wrong. Please try again.' }, { status: 500 });
  }
}
