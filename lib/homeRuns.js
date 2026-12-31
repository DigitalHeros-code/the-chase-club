// Turns the site's runs and counted numbers into the short values the
// homepage (components/chase-home) shows. Wording typed in Control is kept;
// only stray capitals, spaces and the long tail of a distance are tidied.
import { formatPrice, runPosters, runWhen } from './runs';

const clean = (text) => {
  const t = String(text || '').replace(/\s+/g, ' ').trim();
  return t && t === t.toUpperCase() ? t.toLowerCase().replace(/(^|\s)\S/g, (c) => c.toUpperCase()) : t;
};
const placeText = (text) => clean(text).replace(/\b(garden|park|gate|no)\b/g, (w) => w[0].toUpperCase() + w.slice(1));

// "4 km — walk, jog or run" → "4 km"; "3 km | 6 km" → "3 and 6 km"; "3-4km" → "3–4 km".
export function shortDistance(text) {
  const t = String(text || '');
  const nums = t.split(/—|\+/)[0].match(/\d+(?:\.\d+)?/g);
  if (!nums) return clean(t);
  return `${nums.slice(0, 2).join(/\d\s*[-–]\s*\d/.test(t) ? '–' : ' and ')} km`;
}

export function homePastRuns(runs, headcounts = {}) {
  return runs.map((run, i) => ({
    id: run.id,
    number: run.runNumber || runs.length - i,
    title: clean(run.title).replace(/\s+—\s+/g, ', '),
    date: run.dateISO || '',
    place: placeText(run.venue || run.location),
    distance: shortDistance(run.distance) || undefined,
    runners: headcounts[run.id] || undefined,
    poster: runPosters(run)[0]
  }));
}

export function homeNextRun(run) {
  if (!run) return null;
  const { date, time } = runWhen(run);
  return {
    title: clean(run.title).replace(/\s+—\s+/g, ', '),
    dateLabel: date,
    href: '/events',
    time,
    distance: shortDistance(run.distance) || undefined,
    price: formatPrice(run) || undefined,
    poster: runPosters(run)[0]
  };
}

// A number the club does not have yet is left out of the page, not guessed.
export function homeStats(proof) {
  const text = (n, unit = '') => (n ? `${n}${unit}` : '');
  return {
    runners: text(proof?.runnersTotal),
    cameBack: text(proof?.repeatRunners),
    women: text(proof?.womenShare, '%'),
    venues: text(proof?.places?.length)
  };
}
