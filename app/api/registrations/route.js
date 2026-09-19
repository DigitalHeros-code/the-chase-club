import { NextResponse } from 'next/server';
import { broadcast } from '../../../lib/liveBus';
import { readJSON, writeJSON } from '../../../lib/fileStore';

// Backed by data/registrations.json so it survives a server restart.
let serverRegistrations = readJSON('registrations.json', []);

function persistRegistrations() {
  writeJSON('registrations.json', serverRegistrations);
}

export async function GET() {
  return NextResponse.json({ success: true, registrations: serverRegistrations });
}

export async function POST(request) {
  try {
    const body = await request.json();
    const newReg = {
      ...body,
      id: 'reg-' + Date.now(),
      registeredAt: new Date().toISOString()
    };
    serverRegistrations = [newReg, ...serverRegistrations];
    persistRegistrations();
    broadcast('registrations');
    return NextResponse.json({ success: true, registration: newReg, registrations: serverRegistrations });
  } catch (error) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
