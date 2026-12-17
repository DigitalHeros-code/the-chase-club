// Join requests: the only thing Club Admin approves or rejects.
//
// Signing up is free and instant. After that a runner can:
//   - request to join a specific upcoming run (type "run") — once approved,
//     that run's full details (title, meet point, map, price…) unlock for
//     them, and they also get access to the club games;
//   - request games access on its own (type "games") from the Games page.
//
// Everything here is server-only (it reads the shared store).
import crypto from 'crypto';
import { loadCollection, saveCollection } from './store';
import { getUserByEmail, normalizeEmail } from './serverStore';

export const REQUESTS_KEY = 'requests';
export const REQUEST_STATUSES = ['pending', 'approved', 'rejected'];

export async function loadRequests() {
  const list = await loadCollection(REQUESTS_KEY, []);
  return Array.isArray(list) ? list : [];
}

// Load, change and save inside withLock(REQUESTS_KEY, …) (lib/store.js).
export async function saveRequests(list) {
  await saveCollection(REQUESTS_KEY, list);
}

export function isAdminEmail(rawEmail) {
  const email = normalizeEmail(rawEmail);
  return Boolean(email && process.env.ADMIN_EMAIL && email === normalizeEmail(process.env.ADMIN_EMAIL));
}

// Everything the server needs to decide what one person may see.
export async function getAccess(session) {
  const email = normalizeEmail(session?.email);
  if (!email) return { email: null, isAdmin: false, runStatus: new Map(), gamesStatus: null, gamesAccess: false };

  if (session.role === 'admin' && isAdminEmail(email)) {
    return { email, isAdmin: true, runStatus: new Map(), gamesStatus: 'approved', gamesAccess: true };
  }

  const mine = (await loadRequests()).filter((r) => r.email === email);
  const runStatus = new Map();
  mine.filter((r) => r.type === 'run').forEach((r) => runStatus.set(r.runId, r.status));
  const gamesReq = mine.find((r) => r.type === 'games');
  const approvedForAnyRun = mine.some((r) => r.type === 'run' && r.status === 'approved');

  // Runners approved under the old account-wide approval keep games access.
  const user = await getUserByEmail(email);
  const legacyApproved = user?.status === 'approved';

  const gamesAccess = approvedForAnyRun || gamesReq?.status === 'approved' || legacyApproved;
  const gamesStatus = gamesAccess ? 'approved' : gamesReq?.status || null;

  return { email, isAdmin: false, runStatus, gamesStatus, gamesAccess };
}

// Approved / pending registrations per run id. A run's spots cap how many
// can be approved; pending ones beyond that are a waitlist.
export function slotCounts(requests) {
  const counts = new Map();
  (requests || []).forEach((r) => {
    if (r.type !== 'run' || !r.runId) return;
    const c = counts.get(r.runId) || { approved: 0, pending: 0 };
    if (r.status === 'approved') c.approved += 1;
    else if (r.status === 'pending') c.pending += 1;
    counts.set(r.runId, c);
  });
  return counts;
}

export function approvedForRun(requests, runId) {
  return (requests || []).filter((r) => r.type === 'run' && r.runId === runId && r.status === 'approved');
}

export function newRequestId() {
  return 'req-' + crypto.randomBytes(9).toString('base64url');
}
