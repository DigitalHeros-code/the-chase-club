// Single source of truth for The Chase Club's run data helpers.
// Pure functions only — imported by both API routes (server) and pages
// (client), so nothing here may touch fs, Redis, or the DOM.

export const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

// A run counts as "done" this long after its start time, so it stays in
// the upcoming list (and the countdown) through the morning of the run.
const RUN_WINDOW_MS = 6 * 60 * 60 * 1000;

// Every run date/time is Delhi local time.
export function startISO(dateISO, startTime) {
  if (!dateISO) return null;
  return `${dateISO}T${startTime || '06:30'}:00+05:30`;
}

export function runStartMs(evt) {
  const iso = startISO(evt?.dateISO, evt?.startTime);
  const ms = iso ? Date.parse(iso) : NaN;
  return Number.isNaN(ms) ? null : ms;
}

export function isPastRun(evt, now = Date.now()) {
  if (!evt) return false;
  if (evt.status === 'completed') return true;
  if (evt.status === 'ongoing') return false;
  const start = runStartMs(evt);
  return start !== null && start + RUN_WINDOW_MS < now;
}

export function formatClock(startTime) {
  if (!startTime || !/^\d{1,2}:\d{2}$/.test(startTime)) return startTime || '';
  const [h, m] = startTime.split(':').map(Number);
  const suffix = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${String(m).padStart(2, '0')} ${suffix}`;
}

// Fills the display fields (dateDay, dateMonth, year, time) from the
// canonical dateISO + startTime, so every card renders the same way
// whether the run was seeded here or posted from the admin panel.
export function withDisplayFields(evt) {
  if (!evt?.dateISO) return evt;
  const [y, mo, d] = evt.dateISO.split('-').map(Number);
  const weekday = WEEKDAYS[new Date(Date.UTC(y, mo - 1, d)).getUTCDay()];
  return {
    ...evt,
    dateDay: String(d),
    dateMonth: MONTHS[mo - 1],
    year: String(y),
    time: `${weekday}, ${formatClock(evt.startTime)}`
  };
}

export function sortUpcoming(events) {
  return [...events].sort((a, b) => (runStartMs(a) ?? Infinity) - (runStartMs(b) ?? Infinity));
}

export function sortPast(events) {
  return [...events].sort((a, b) => (runStartMs(b) ?? 0) - (runStartMs(a) ?? 0));
}

export function splitRuns(events, now = Date.now()) {
  const past = [];
  const upcoming = [];
  (events || []).forEach((e) => (isPastRun(e, now) ? past : upcoming).push(e));
  return { upcoming: sortUpcoming(upcoming), past: sortPast(past) };
}

// Figures shown on the site — every number is counted from the run log,
// nothing is typed in by hand.
export function runStats(events, now = Date.now()) {
  const { upcoming, past } = splitRuns(events, now);
  const venues = new Set(past.map((e) => (e.venue || e.location || '').trim().toLowerCase()).filter(Boolean));
  const prices = past.map((e) => Number(e.priceFrom)).filter((n) => n > 0);
  return {
    runsHosted: past.length,
    venues: venues.size,
    upcoming: upcoming.length,
    lowestEntry: prices.length ? Math.min(...prices) : null
  };
}

// Price steps: "the first 25 slots cost ₹299, the next 25 ₹349…". Stored on
// a run as [{ slots, price }]; the admin types one per line, "25 | 299". Any
// line with two numbers works ("First 25 slots: ₹299").
export function parsePriceTiers(input) {
  const rows = Array.isArray(input)
    ? input.map((t) => [Number(t?.slots), Number(t?.price)])
    : String(input || '').split(/\r?\n/).filter((l) => l.trim()).map((l) => (l.replace(/(\d),(?=\d{3})/g, '$1').match(/\d+/g) || []).map(Number));
  return rows
    .filter((r) => r.length === 2 && r[0] >= 1 && r[0] <= 5000 && r[1] >= 0 && r[1] <= 100000)
    .slice(0, 10)
    .map(([slots, price]) => ({ slots: Math.round(slots), price: Math.round(price) }));
}

export const priceTiersToText = (tiers) => parsePriceTiers(tiers || []).map((t) => `${t.slots} | ${t.price}`).join('\n');
export const tierSpots = (tiers) => (tiers || []).reduce((n, t) => n + t.slots, 0);

// The step a run is on once `approved` runners are in:
// { price, slots, taken } or null when the run has no price steps.
export function currentTier(run, approved = 0) {
  const tiers = run?.priceTiers || [];
  let left = approved;
  for (const t of tiers) {
    if (left < t.slots) return { ...t, taken: left };
    left -= t.slots;
  }
  const last = tiers[tiers.length - 1];
  return last ? { ...last, taken: last.slots } : null;
}

// What a new registration costs right now.
export const priceNow = (run, approved = 0) => currentTier(run, approved)?.price ?? (Number(run?.priceFrom) || 0);

export function formatPrice(evt) {
  if (evt?.tier) return evt.tier.price ? `₹${evt.tier.price}` : 'Free';
  if (evt?.priceLabel) return evt.priceLabel;
  if (evt?.priceFrom) return `₹${evt.priceFrom}`;
  return evt?.dateISO ? 'Free' : '';
}

// ---- Details that only approved runners get (see api/events LOCKED_FIELDS) ----

// Accepts "28.5921, 77.1925" (what Google Maps copies on a long-press).
const COORDS_RE = /^\s*(-?\d{1,2}(?:\.\d+)?)\s*,\s*(-?\d{1,3}(?:\.\d+)?)\s*$/;
export function parseCoords(raw) {
  const m = COORDS_RE.exec(String(raw || ''));
  if (!m) return null;
  const lat = Number(m[1]);
  const lng = Number(m[2]);
  if (Math.abs(lat) > 90 || Math.abs(lng) > 180) return null;
  return { lat, lng };
}

// What to search / pin on a map for this run: exact coordinates when the
// admin gave them, otherwise the meet point text.
export function mapQuery(evt) {
  const c = parseCoords(evt?.coords);
  if (c) return `${c.lat},${c.lng}`;
  return [evt?.location, evt?.venue].filter(Boolean)[0] || '';
}

export function mapsOpenLink(evt) {
  if (evt?.mapsUrl) return evt.mapsUrl;
  const q = mapQuery(evt);
  return q ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}` : '';
}

export function directionsLink(query) {
  return query ? `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(query)}` : '';
}

// Keyless Google Maps embed (allowed by frame-src in next.config.mjs).
export function mapEmbedSrc(query, zoom = 16) {
  return query ? `https://www.google.com/maps?q=${encodeURIComponent(query)}&z=${zoom}&output=embed` : '';
}

// Activity plan: the admin types one line per step, "06:15 | Warm-up".
export function parseSchedule(text) {
  return String(text || '')
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .slice(0, 20)
    .map((line) => {
      const bar = line.indexOf('|');
      if (bar > 0 && bar <= 20) return { time: line.slice(0, bar).trim(), title: line.slice(bar + 1).trim().slice(0, 140) };
      // Also accept "06:15 Warm-up" / "6:15 AM - Warm-up" without the bar.
      const m = /^(\d{1,2}[:.]\d{2}(?:\s*[ap]\.?m\.?)?)\s*[-–—]?\s+(.+)$/i.exec(line);
      return m ? { time: m[1].trim(), title: m[2].trim().slice(0, 140) } : { time: '', title: line.slice(0, 140) };
    })
    .filter((s) => s.title);
}

export function scheduleToText(schedule) {
  return (Array.isArray(schedule) ? schedule : [])
    .map((s) => (s.time ? `${s.time} | ${s.title}` : s.title))
    .join('\n');
}

// Slot counts, which the server only sends to Club Admin (lib/publicData.js).
// Empty for everyone else.
export function slotsText(evt) {
  if (!evt?.spots) return '';
  if (evt.full) return `All ${evt.spots} spots taken`;
  if (typeof evt.spotsLeft === 'number') return `${evt.spotsLeft} of ${evt.spots} spots left`;
  return `${evt.spots} spots`;
}

// The club's real run history (as announced on the booking forms).
// Seeded once into the store (see app/api/events/route.js); after that the
// admin panel owns the list — edits and deletions are never overwritten.
export const CLUB_RUNS = [
  {
    // From the club's Instagram announcement (posted 22 Sept 2026).
    id: 'run-2026-09-27-janakpuri',
    runNumber: 1,
    title: 'The Chase Club × Train High Gym — Run + Rave',
    dateISO: '2026-09-27',
    startTime: '06:30',
    venue: 'Train High Gym, Janakpuri',
    location: 'Janakpuri, Delhi',
    area: 'Janakpuri, West Delhi',
    distance: '3–4 km run',
    category: 'Run + Rave',
    partner: 'Train High Gym',
    spots: 70,
    status: 'completed',
    included: 'Run, gym activities, a morning rave and coffee with the crew',
    pacers: ['Group warm-up', '3–4 km run', 'Cool-down session', 'Fun & gym challenges', 'Morning rave', 'Coffee at Third Wave'],
    schedule: [
      { time: '6:30 AM', title: 'Assemble' },
      { time: '7:00 AM', title: 'Warm-up' },
      { time: '7:15 AM', title: 'Run: 3–4 km, about 15–20 minutes' },
      { time: '7:45 AM', title: 'Cool-down session' },
      { time: 'Gym time', title: 'Fun & gym challenges at Train High Gym' },
      { time: '9:00 AM', title: 'Rave, till 10:00–10:30 AM' },
      { time: '10:30 AM', title: 'Coffee & community at Third Wave' }
    ],
    description: "The Chase Club's first community run, with Train High Gym in Janakpuri. We assembled at 6:30 AM, warmed up at 7, ran 3–4 km at 7:15 and cooled down at 7:45. Then came fun and gym challenges at Train High Gym, a morning rave from 9 till about 10:30, and coffee with the crew at Third Wave. 70 spots, first come, first served. Run. Sweat. Connect. Belong."
  },
  {
    id: 'run-2026-10-11-skyball',
    runNumber: 2,
    title: 'The Chase Club × Sky Ball — Run + Rave',
    dateISO: '2026-10-11',
    startTime: '06:30',
    venue: 'Sky Ball, NSP',
    location: 'Sky Ball, NSP, Delhi',
    mapsUrl: 'https://maps.app.goo.gl/6anG3QXxNrfrXKt4A',
    distance: '4 km — walk, jog or run',
    category: 'Run + Rave',
    partner: 'Sky Ball',
    priceFrom: 199,
    priceLabel: '₹199',
    spots: 70,
    status: 'completed',
    pacers: ['Group warm-up', '4 km Chase Run', 'Cool-down', 'Games at Sky Ball', 'Ice bath', 'Morning rave till ~10 AM'],
    description: "The Chase Club's 2nd community run, with Sky Ball. Sunrise miles, games, an ice bath for the brave, a morning rave, and coffee with your new crew."
  },
  {
    id: 'run-2026-10-25-paramount',
    runNumber: 3,
    title: 'Run + Compete + Win',
    dateISO: '2026-10-25',
    startTime: '06:30',
    venue: 'Paramount Turf, Dwarka',
    location: 'Paramount Turf, Dwarka, Delhi',
    distance: '4 km run + fitness challenges',
    category: 'Run + Compete',
    priceFrom: 200,
    priceLabel: '₹299 solo · ₹200 each with a friend',
    status: 'completed',
    pacers: ['4 km run', 'Sprint', 'Squats', 'Push-ups', 'Circuit drills', 'Cash prizes — men & women'],
    description: 'A 4 km run followed by sprint, squat, push-up and circuit-drill challenges, with cash prizes for men and women. Bring-a-friend offer: ₹100 off for both of you.'
  },
  {
    id: 'run-2026-11-01-nehru-park',
    runNumber: 4,
    title: 'Sunday Run @ Nehru Park',
    dateISO: '2026-11-01',
    startTime: '06:30',
    venue: 'Nehru Park, Chanakyapuri',
    location: 'Nehru Park, Chanakyapuri, New Delhi',
    distance: '3 km | 6 km',
    category: 'Sunday Run',
    priceFrom: 99,
    priceLabel: '₹99',
    spots: 100,
    status: 'completed',
    pacers: ['Pick 3K or 6K', 'Games & activities after', 'Cafe Coffee Day hangout'],
    description: 'A Sunday morning run at Nehru Park. Pick your distance, 3K or 6K, then head to Cafe Coffee Day for games and activities after the run.'
  },
  {
    id: 'run-2026-11-07-nehru-evening',
    runNumber: 5,
    title: 'Nehru Park Evening Run + Zombie Run',
    dateISO: '2026-11-07',
    startTime: '18:30',
    venue: 'Nehru Park, Chanakyapuri',
    location: 'Gate No. 4, Nehru Park, Chanakyapuri, New Delhi',
    distance: '3 km',
    category: 'Evening Run',
    priceFrom: 99,
    priceLabel: '₹99',
    spots: 70,
    status: 'completed',
    pacers: ['3 km run', 'Zombie Run game', 'Cafe Coffee Day hangout'],
    description: 'An evening run at Nehru Park: 3 km, then the Zombie Run game, then hanging out at Cafe Coffee Day.'
  }
].map(withDisplayFields);

// A run can carry several posters. Runs saved before that only have
// `posterUrl`; `posterUrls` (first = cover) wins when present.
export const MAX_POSTERS = 8;

export function runPosters(evt) {
  if (Array.isArray(evt?.posterUrls)) return evt.posterUrls.filter(Boolean);
  return evt?.posterUrl ? [evt.posterUrl] : [];
}

// Short date and time for one-line run rows: { date: 'Sun 15 Nov', time: '6:30 AM' }.
export function runWhen(evt) {
  if (!evt?.dateISO) return { date: '', time: evt?.startTime ? formatClock(evt.startTime) : '' };
  const [y, mo, d] = evt.dateISO.split('-').map(Number);
  const weekday = WEEKDAYS[new Date(Date.UTC(y, mo - 1, d)).getUTCDay()];
  return { date: `${weekday} ${d} ${MONTHS[mo - 1]}`, time: formatClock(evt.startTime || '06:30') };
}

export function isTreasureHunt(evt) {
  return /treasure|hunt/i.test(`${evt?.category || ''} ${evt?.title || ''}`);
}

// Pulls a run-day plan out of a free-text description, so the admin's own
// lines become timeline steps:
//   "⏰ 7:30 AM | Assemble: Be on time"  → { time: '7:30 AM', title: 'Assemble', detail: 'Be on time' }
//   "🏃 3–4 KM Run → Kickstart your morning" → { title: '3–4 KM Run', detail: 'Kickstart your morning' }
// Returns { steps, rest }: `rest` is the description without the step lines
// (and without an intro line like "Here's what's in store:" right before
// them). With fewer than two steps the description is returned untouched.
export function planFromDescription(description = '') {
  const lines = String(description || '').split(/\r?\n/);
  const strip = (s) => s.replace(/^[^\p{L}\p{N}]+/u, '').trim();
  const parsed = lines.map((raw) => {
    const line = strip(raw);
    let m = line.match(/^(\d{1,2}[:.]\d{2}\s*(?:AM|PM)?)\s*[|–—-]\s*(.+)$/i);
    if (m) {
      const [, time, text] = m;
      const c = text.indexOf(':');
      return c > 0 && c < 48
        ? { time: time.toUpperCase(), title: text.slice(0, c).trim(), detail: text.slice(c + 1).trim() }
        : { time: time.toUpperCase(), title: text.trim(), detail: '' };
    }
    m = line.match(/^(.{2,60}?)\s*(?:→|->)\s*(.+)$/);
    if (m) return { time: '', title: m[1].trim(), detail: m[2].trim() };
    return null;
  });
  const steps = parsed.filter(Boolean);
  if (steps.length < 2) return { steps: [], rest: String(description || '').trim() };

  const keep = lines.map((_, i) => !parsed[i]);
  lines.forEach((raw, i) => {
    if (!keep[i] || !/:\s*$/.test(raw.trim())) return;
    let j = i + 1;
    while (j < lines.length && !lines[j].trim()) j += 1;
    if (j < lines.length && parsed[j]) keep[i] = false;
  });
  const rest = lines.filter((_, i) => keep[i]).join('\n').replace(/\n{3,}/g, '\n\n').trim();
  return { steps, rest };
}
