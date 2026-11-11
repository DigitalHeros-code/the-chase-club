import { NextResponse } from 'next/server';
import { getVersions } from '../../../lib/store';

// A single Vercel serverless invocation can't hold an SSE connection open
// and push to other invocations' connections — there is no shared memory
// between them. Instead, every save bumps a per-collection version counter
// in the shared store (Redis in production), and clients cheaply poll this
// endpoint to detect which collection changed and refetch just that slice.
export const dynamic = 'force-dynamic';

const COLLECTIONS = ['events', 'users', 'settings', 'registrations', 'requests'];

export async function GET() {
  const versions = await getVersions(COLLECTIONS);
  return NextResponse.json({ success: true, versions });
}
