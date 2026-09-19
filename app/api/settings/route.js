import { NextResponse } from 'next/server';
import { broadcast } from '../../../lib/liveBus';
import { readJSON, writeJSON } from '../../../lib/fileStore';

// Backed by data/settings.json so it survives a server restart.
// nextRun is intentionally null until an admin sets it — no fabricated defaults.
const defaultSettings = { nextRun: { dateTimeISO: null, location: '' } };

let serverSettings = readJSON('settings.json', defaultSettings);

function persistSettings() {
  writeJSON('settings.json', serverSettings);
}

export async function GET() {
  return NextResponse.json({ success: true, settings: serverSettings });
}

export async function POST(request) {
  try {
    const body = await request.json();

    if (body.action === 'clear_next_run') {
      serverSettings = { ...serverSettings, nextRun: { dateTimeISO: null, location: '' } };
      persistSettings();
      broadcast('settings');
      return NextResponse.json({ success: true, settings: serverSettings });
    }

    if (body.nextRun) {
      serverSettings = {
        ...serverSettings,
        nextRun: {
          dateTimeISO: body.nextRun.dateTimeISO || null,
          location: body.nextRun.location || ''
        }
      };
      persistSettings();
      broadcast('settings');
    }

    return NextResponse.json({ success: true, settings: serverSettings });
  } catch (error) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
