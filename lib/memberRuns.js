// Members grouped by the run they joined for: an account belongs to the
// first run on or after the day it was created (signing up on run day
// counts for that run). Accounts made after the last posted run wait in a
// "next run" group. Pure functions only (used by the admin page).

const runDayEnd = (run) => new Date(`${run.dateISO}T23:59:59.999+05:30`).getTime();

export function groupMembersByRun(members, runs) {
  const dated = (runs || [])
    .filter((r) => /^\d{4}-\d{2}-\d{2}$/.test(r?.dateISO || ''))
    .slice()
    .sort((a, b) => a.dateISO.localeCompare(b.dateISO) || String(a.startTime || '').localeCompare(String(b.startTime || '')));

  const groups = dated.map((run, i) => ({
    key: run.id,
    run,
    from: i > 0 ? dated[i - 1].dateISO : null, // accounts made after this day…
    to: run.dateISO, // …up to and including this day
    end: runDayEnd(run),
    members: []
  }));
  const next = { key: 'next', run: null, from: dated.length ? dated[dated.length - 1].dateISO : null, to: null, members: [] };
  const unknown = { key: 'unknown', run: null, members: [] };

  for (const m of members || []) {
    const t = Date.parse(m?.createdAt);
    if (!Number.isFinite(t)) {
      unknown.members.push(m);
      continue;
    }
    (groups.find((g) => t <= g.end) || next).members.push(m);
  }

  const byNewest = (a, b) => (Date.parse(b.createdAt) || 0) - (Date.parse(a.createdAt) || 0);
  [...groups, next, unknown].forEach((g) => g.members.sort(byNewest));

  // Newest first, so this week's sign-ups are at the top.
  return [
    ...(next.members.length ? [next] : []),
    ...groups.reverse(),
    ...(unknown.members.length ? [unknown] : [])
  ];
}

// The earliest run each member asked to join: { email → request }.
export function firstRunRequests(requests) {
  const out = new Map();
  for (const r of requests || []) {
    if (r?.type !== 'run' || !r.email) continue;
    const prev = out.get(r.email);
    if (!prev || (Date.parse(r.createdAt) || 0) < (Date.parse(prev.createdAt) || 0)) out.set(r.email, r);
  }
  return out;
}
