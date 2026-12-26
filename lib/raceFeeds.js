// Automatic race updates. Each platform that has given permission gets one
// feed address in the environment, and must answer with a JSON list in the
// races.json format (or { races: [...] }):
//
//   RACE_FEEDS={"hyfit":"https://example.org/races.json"}
//
// No web page is ever read or scraped here: HYROX, Yoddha and Devils Circuit
// forbid it. Only facts are taken (city, dates, venue, cancelled); never
// photos, prices or long text. A feed that fails changes nothing.
import { RULES, todayIST, daysUntil, addDays, isDay, whenText, cleanText } from './race';
import { allRaces, allSeries, findRace, raceName, tellRace, tellAdmin, newId } from './raceStore';

export function feedList() {
  try { return Object.entries(JSON.parse(process.env.RACE_FEEDS || '{}')).filter(([, url]) => /^https?:\/\//.test(url)); }
  catch { console.warn('[races] RACE_FEEDS is not valid JSON'); return []; }
}

async function read(url) {
  try {
    const res = await fetch(url, { cache: 'no-store', signal: AbortSignal.timeout(8000), headers: { 'User-Agent': 'race-calendar/1.0', Accept: 'application/json' } });
    if (!res.ok) return { error: `answered ${res.status}` };
    const data = await res.json();
    const rows = Array.isArray(data) ? data : data?.races;
    return Array.isArray(rows) && rows.length ? { rows } : { error: 'sent an empty list' };
  } catch (err) {
    return { error: err.name === 'TimeoutError' ? 'did not answer in time' : 'could not be read' };
  }
}

const tidy = (r) => ({
  sourceId: cleanText(r?.sourceId || r?.id || r?.slug, 80),
  city: cleanText(r?.city, 60),
  venue: cleanText(r?.venue, 160),
  startDate: isDay(r?.startDate) ? r.startDate : '',
  endDate: isDay(r?.endDate) ? r.endDate : isDay(r?.startDate) ? r.startDate : '',
  cancelled: r?.cancelled === true || r?.status === 'cancelled',
  region: r?.region === 'abroad' ? 'abroad' : 'india'
});
const patch = (s, slug, values) => { s.races[slug] = { ...(s.races[slug] || {}), slug, ...values }; };
const record = (s, race, field, oldValue, newValue, state, why = '') => {
  // A decision already waiting for admin is not asked again every night.
  if (state === 'waiting' && s.changes.some((c) => c.race === race && c.field === field && ['waiting', 'dismissed'].includes(c.state) && JSON.stringify(c.newValue) === JSON.stringify(newValue))) return false;
  s.changes.unshift({ id: newId('rc'), race, field, oldValue, newValue, state, why, at: new Date().toISOString() });
  return true;
};

export function setDates(s, out, race, startDate, endDate) {
  const old = whenText(race.startDate, race.endDate);
  patch(s, race.slug, { startDate, endDate });
  tellRace(s, out, race, `${raceName(s, race)} moved from ${old} to ${whenText(startDate, endDate)}. Your plan stays open, and you can leave it if the new date does not suit you.`);
}

/** One platform's list against the saved races. Returns the run's summary. */
export function applyFeed(s, out, series, rawRows) {
  const run = { series, at: new Date().toISOString(), rows: rawRows.length, added: 0, changed: 0, waiting: 0, error: '' };
  const rows = rawRows.map(tidy).filter((r) => r.city && r.startDate && r.endDate >= r.startDate);
  const today = todayIST();
  const mine = allRaces(s).filter((r) => r.series === series && r.endDate >= today && r.status !== 'hidden');
  const hidden = allRaces(s).filter((r) => r.series === series && r.status === 'hidden');
  const taken = new Set();
  const pairs = rows.map((row) => {
    const free = mine.filter((r) => !taken.has(r.slug));
    // The platform's own number first; then the same city in the same season,
    // nearest date first, because a city can host two races in a year.
    const hit = free.find((r) => r.sourceId && r.sourceId === row.sourceId) ||
      free.filter((r) => !r.sourceId && r.city.toLowerCase() === row.city.toLowerCase() && Math.abs(Date.parse(r.startDate) - Date.parse(row.startDate)) < 183 * 864e5)
        .sort((a, b) => Math.abs(Date.parse(a.startDate) - Date.parse(row.startDate)) - Math.abs(Date.parse(b.startDate) - Date.parse(row.startDate)))[0] || null;
    if (hit) taken.add(hit.slug);
    return { row, hit };
  });
  const differs = ({ row, hit }) => hit && (hit.startDate !== row.startDate || hit.endDate !== row.endDate || (row.venue && row.venue !== (hit.venue || '')) || row.cancelled);
  const missing = mine.filter((r) => !taken.has(r.slug));
  if (!rows.length) return { ...run, error: 'sent no usable races' };
  // One race moving on a short list is normal; a third of a list is a broken page.
  // What is already known (waiting for admin, or missing since earlier) does not count again.
  const waiting = (slug) => s.changes.some((c) => c.race === slug && c.state === 'waiting');
  const known = s.feeds[series]?.missing || {};
  const odd = pairs.filter((x) => differs(x) && !waiting(x.hit.slug)).length + missing.filter((r) => !known[r.slug]).length;
  if (mine.length && odd > Math.max(1, mine.length * RULES.maxChangedShare)) return { ...run, error: `${odd} of ${mine.length} races look different` };

  const feed = s.feeds[series] || (s.feeds[series] = {});
  feed.missing = Object.fromEntries(missing.map((r) => [r.slug, (feed.missing?.[r.slug] || 0) + 1]));
  for (const r of missing) {
    if (feed.missing[r.slug] === RULES.missingNights && record(s, r.slug, 'missing', '', '', 'waiting', `Not in the feed for ${RULES.missingNights} nights`)) run.waiting += 1;
  }

  for (const { row, hit } of pairs) {
    if (!hit) {
      const last = addDays(today, Math.round(RULES.addWithinMonths * 30.5));
      if (row.cancelled || row.startDate <= today || row.startDate > last) continue;
      // A race the club took off the list does not come back by itself.
      if (hidden.some((r) => (r.sourceId && r.sourceId === row.sourceId) || (r.city.toLowerCase() === row.city.toLowerCase() && r.startDate === row.startDate))) continue;
      let slug = `${series}-${row.city.toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}-${row.startDate.slice(0, 7)}`;
      while (findRace(s, slug)) slug += '-2';
      patch(s, slug, { series, city: row.city, venue: row.venue || undefined, startDate: row.startDate, endDate: row.endDate, region: row.region, source: 'feed', sourceId: row.sourceId, status: 'live', lastChecked: today });
      record(s, slug, 'added', '', whenText(row.startDate, row.endDate), 'live');
      run.added += 1;
      continue;
    }
    const locked = (f) => hit.lockedFields.includes('all') || hit.lockedFields.includes(f);
    patch(s, hit.slug, { lastChecked: today, ...(row.sourceId ? { sourceId: row.sourceId } : {}) });
    if (row.cancelled && hit.status === 'live' && !locked('status')) {
      patch(s, hit.slug, { status: 'paused' });
      if (record(s, hit.slug, 'cancelled', 'live', 'cancelled', 'waiting', 'The platform marked it cancelled. New plans are paused.')) run.waiting += 1;
    }
    if ((hit.startDate !== row.startDate || hit.endDate !== row.endDate) && !locked('startDate')) {
      const oldV = [hit.startDate, hit.endDate];
      const newV = [row.startDate, row.endDate];
      const soon = daysUntil(hit.startDate) <= RULES.changeSoonDays || daysUntil(row.startDate) <= RULES.changeSoonDays;
      const big = Math.abs(Date.parse(hit.startDate) - Date.parse(row.startDate)) > RULES.changeBigDays * 864e5;
      if (soon || big) {
        if (record(s, hit.slug, 'dates', oldV, newV, 'waiting', soon ? 'The race is within 14 days' : 'The date moves by more than 60 days')) run.waiting += 1;
      } else {
        setDates(s, out, hit, ...newV);
        record(s, hit.slug, 'dates', oldV, newV, 'live');
        run.changed += 1;
      }
    }
    if (row.venue && row.venue !== (hit.venue || '') && !locked('venue')) {
      if (daysUntil(hit.startDate) <= RULES.changeSoonDays) {
        if (record(s, hit.slug, 'venue', hit.venue || '', row.venue, 'waiting', 'The race is within 14 days')) run.waiting += 1;
      } else {
        patch(s, hit.slug, { venue: row.venue });
        if (hit.venue) tellRace(s, out, hit, `${raceName(s, hit)} has a new venue: ${row.venue}.`);
        record(s, hit.slug, 'venue', hit.venue || '', row.venue, 'live');
        run.changed += 1;
      }
    }
  }
  return run;
}

/** Admin's answer to a change: approve, dismiss (keep as it is) or undo. */
export function decideChange(s, out, id, action) {
  const c = s.changes.find((x) => x.id === id);
  const race = c && findRace(s, c.race);
  if (!race) return { error: 'That change is no longer there.', code: 'NOT_FOUND', status: 404 };
  const put = (value) => {
    if (c.field === 'dates') setDates(s, out, race, ...value);
    if (c.field === 'venue') { patch(s, race.slug, { venue: value }); tellRace(s, out, race, `${raceName(s, race)} has a new venue: ${value || 'to be announced'}.`); }
    if (c.field === 'cancelled') {
      patch(s, race.slug, { status: value });
      if (value === 'cancelled') tellRace(s, out, race, `${raceName(s, race)} is cancelled.`);
    }
  };
  if (action === 'approve' && c.state === 'waiting') {
    if (c.field === 'missing') { tellRace(s, out, race, `${raceName(s, race)} is cancelled.`); patch(s, race.slug, { status: 'cancelled' }); } else put(c.newValue);
    c.state = 'live';
  } else if (action === 'dismiss' && c.state === 'waiting') {
    if (c.field === 'cancelled') patch(s, race.slug, { status: 'live' });
    c.state = 'dismissed';
  } else if (action === 'undo' && c.state === 'live') {
    if (c.field === 'added') patch(s, race.slug, { status: 'hidden' });
    else if (c.field === 'missing') patch(s, race.slug, { status: 'live' });
    else put(c.oldValue);
    c.state = 'undone';
    // So the next night does not simply make the same change again.
    patch(s, race.slug, { lockedFields: [...new Set([...race.lockedFields, c.field === 'dates' ? 'startDate' : c.field === 'cancelled' ? 'status' : c.field])] });
  } else return { error: 'That is already decided.', code: 'NOT_FOUND', status: 409 };
  return {};
}

/** Every feed, fetched before the store is locked. */
export const readFeeds = () => Promise.all(feedList().map(async ([series, url]) => ({ series, ...(await read(url)) })));

/** The nightly job: the feeds, then reminders to Club Admin. */
export function applyFeeds(s, out, results) {
  const today = todayIST();
  for (const { series, rows, error } of results) {
    const run = error ? { series, at: new Date().toISOString(), rows: 0, added: 0, changed: 0, waiting: 0, error } : applyFeed(s, out, series, rows);
    const feed = s.feeds[series] || (s.feeds[series] = {});
    s.runs.unshift(run);
    const name = allSeries(s).find((x) => x.slug === series)?.name || series;
    if (run.error) {
      feed.badSince = feed.badSince || today;
      if (feed.badSince === today || daysUntil(feed.badSince) === -7) tellAdmin(out, `The ${name} race feed ${run.error}. No race was changed.`);
    } else {
      feed.badSince = null;
      feed.lastOk = today;
      if (run.waiting) tellAdmin(out, `${run.waiting} ${name} race ${run.waiting === 1 ? 'change needs' : 'changes need'} your decision.`);
    }
  }
  const late = s.ids.filter((u) => u.st === 'pending' && Date.parse(u.submittedAt) < Date.now() - 3600e3).length;
  if (late && s.lateMailed !== today) { s.lateMailed = today; tellAdmin(out, `${late} Chase ${late === 1 ? 'ID has' : 'IDs have'} been waiting for more than an hour.`); }
  const monday = new Date(`${today}T00:00:00Z`).getUTCDay() === 1;
  if (monday && s.mondayMailed !== today) {
    const fed = new Set(results.map((r) => r.series));
    const byHand = allSeries(s).filter((x) => x.officialUrl && !fed.has(x.slug)).map((x) => x.name);
    s.mondayMailed = today;
    if (byHand.length) tellAdmin(out, `Weekly check: look for new or changed dates on the official sites of ${byHand.join(', ')}.`);
  }
}
