// The club's numbers, counted from what the site already stores: the run
// log, approved registrations and sign-up answers. Nothing is typed in by
// hand except a run's headcount, which Club Admin enters after the run.
// A figure is left out (null) until there is enough data for it to mean
// something. Pure functions only.
import { splitRuns } from './runs';

// Below these, a share would describe a handful of people, not the club.
const MIN_FOR_SHARE = 10;
const MIN_SIGNUPS_FOR_SPLIT = 20;

// "Lodi Garden Gate no 7 Delhi", "Nehru Park, Chanakyapuri" → "Lodi Garden", "Nehru Park".
export function placeName(evt) {
  const raw = String(evt?.venue || evt?.location || '').split(',')[0];
  const name = raw.replace(/\bgate\b.*$/i, '').replace(/\s+/g, ' ').trim();
  return name ? name.replace(/\b([a-z])/g, (m) => m.toUpperCase()) : '';
}

function priceNumbers(evt) {
  const nums = String(evt?.priceLabel || '').match(/\d{2,5}/g) || [];
  return [...nums.map(Number), ...(evt?.priceTiers || []).map((t) => t.price), Number(evt?.priceFrom) || 0].filter((n) => n > 0);
}

function split(list, key, options) {
  const counts = new Map();
  list.forEach((x) => { if (x[key]) counts.set(x[key], (counts.get(x[key]) || 0) + 1); });
  const total = [...counts.values()].reduce((a, b) => a + b, 0);
  return options
    .map((o) => ({ value: o.value, label: o.label, count: counts.get(o.value) || 0 }))
    .filter((o) => o.count > 0)
    .map((o) => ({ ...o, pct: Math.round((o.count / total) * 100) }))
    .sort((a, b) => b.count - a.count);
}

export function computeProof({ events = [], requests = [], users = [], now = Date.now(), options = {} }) {
  const { upcoming, past } = splitRuns(events, now);
  const pastIds = new Set(past.map((e) => e.id));
  const approvedPast = requests.filter((r) => r.type === 'run' && r.status === 'approved' && pastIds.has(r.runId));

  const approvedPerRun = new Map();
  approvedPast.forEach((r) => approvedPerRun.set(r.runId, (approvedPerRun.get(r.runId) || 0) + 1));

  // Per past run: the admin's headcount when entered, otherwise how many
  // were approved on the site (runs before on-site registration have none).
  const headcounts = {};
  past.forEach((e) => {
    const n = Number(e.headcount) || approvedPerRun.get(e.id) || 0;
    if (n > 0) headcounts[e.id] = n;
  });
  const countedRuns = Object.keys(headcounts).length;
  const runnersTotal = Object.values(headcounts).reduce((a, b) => a + b, 0);

  // Unique runners and repeat runners, from approved registrations.
  const byEmail = new Map();
  approvedPast.forEach((r) => {
    if (!r.email) return;
    const cur = byEmail.get(r.email) || { runs: new Set(), gender: '' };
    cur.runs.add(r.runId);
    if (r.gender) cur.gender = r.gender;
    byEmail.set(r.email, cur);
  });
  const uniqueRunners = byEmail.size;
  const repeatRunners = [...byEmail.values()].filter((x) => x.runs.size >= 2).length;
  const genders = [...byEmail.values()].map((x) => x.gender).filter((g) => g === 'female' || g === 'male');
  const womenShare = genders.length >= MIN_FOR_SHARE
    ? Math.round((genders.filter((g) => g === 'female').length / genders.length) * 100)
    : null;

  // Places and partners from the run log.
  const places = [];
  past.forEach((e) => {
    const name = placeName(e);
    if (name && !places.some((p) => p.toLowerCase() === name.toLowerCase())) places.push(name);
  });
  const partners = [...new Set(past.map((e) => String(e.partner || '').trim()).filter(Boolean))];
  const prices = past.flatMap(priceNumbers);
  const firstRun = past.length ? past[past.length - 1] : null;

  // Sign-up answers (fix 9): only as shares, and only once enough people answered.
  const answered = users.filter((u) => u.ageRange && u.area);
  const audience = answered.length >= MIN_SIGNUPS_FOR_SPLIT
    ? {
        answered: answered.length,
        age: split(answered, 'ageRange', options.ageRanges || []),
        area: split(answered, 'area', options.areas || []).slice(0, 4),
        gender: split(answered, 'gender', options.genders || [])
      }
    : null;

  return {
    runsHeld: past.length,
    upcoming: upcoming.length,
    places,
    partners,
    firstRunISO: firstRun?.dateISO || null,
    priceMin: prices.length ? Math.min(...prices) : null,
    priceMax: prices.length ? Math.max(...prices) : null,
    headcounts,
    countedRuns,
    runnersTotal: runnersTotal || null,
    biggestRun: countedRuns ? Math.max(...Object.values(headcounts)) : null,
    uniqueRunners: uniqueRunners >= MIN_FOR_SHARE ? uniqueRunners : null,
    repeatRunners: uniqueRunners >= MIN_FOR_SHARE && repeatRunners > 0 ? repeatRunners : null,
    womenShare,
    members: users.length >= MIN_SIGNUPS_FOR_SPLIT ? users.length : null,
    audience
  };
}
