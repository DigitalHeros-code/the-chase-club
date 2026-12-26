// Hybrid race partners: the rules shared by the page and the API. Pure
// functions only (no server imports). The race list itself is lib/races.json,
// which stays on the server; pages get it from /api/hybrid/races.
import { todayIST, daysUntil, hasContact as hasContactBasic } from './hybrid';

export { todayIST, daysUntil };

// Suggested defaults from the developer spec ("Proposed"). Change them here.
export const RULES = {
  requestDays: 3, // an unanswered request closes by itself
  maxPending: 5, // waiting requests per person per race
  plansPerRace: 1, // open plans per person per race
  plansTraining: 3, // same, on the Train together board
  trainingDays: 30, // a training plan without a date stays up this long
  soloMax: 4, // people a solo racer can look for
  clubMax: 500, // places in a club session
  noteMax: 140,
  messageMax: 400,
  regularAt: 3, // confirmed races or sessions for "Club regular"
  chatOpenDays: 7, // the chat can be written in this long after the race
  chatKeepDays: 30, // then it is deleted within this many days
  changeSoonDays: 14, // a date change this close to the race waits for admin
  changeBigDays: 60, // so does a date that moves further than this
  addWithinMonths: 18,
  missingNights: 3,
  maxChangedShare: 0.3
};

export const TRAIN = 'train';
export const TRAIN_SERIES = {
  slug: TRAIN,
  name: 'TRAIN TOGETHER',
  summary: 'No race. Find someone for a gym or run session',
  stations: [],
  officialUrl: '',
  categories: [
    { slug: 'gym', name: 'Gym session', teamSize: 1 },
    { slug: 'run', name: 'Running session', teamSize: 1 },
    { slug: 'practice', name: 'Race practice', teamSize: 1 }
  ]
};
export const TICKETS = ['Yes', 'Not yet'];
export const TARGETS = ['Just finish', 'Good time', 'Podium'];
export const REPORT_REASONS = ['Fake photos', 'Rude or unsafe', 'Asked for money', 'Not here for sport'];
export const FILTERS = ['All', 'Regulars', 'Solo', 'Doubles', 'Team'];

// ---------- dates (plain YYYY-MM-DD days in India) ----------

const MONTHS = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ');
export const isDay = (d) => /^\d{4}-\d{2}-\d{2}$/.test(d || '') && !Number.isNaN(Date.parse(d)) && new Date(Date.parse(d)).toISOString().slice(0, 10) === d;
export const addDays = (d, n) => new Date(Date.parse(d) + n * 864e5).toISOString().slice(0, 10);
const short = (d) => `${Number(d.slice(8))} ${MONTHS[Number(d.slice(5, 7)) - 1]}`;
/** "16 to 17 Jan", "28 Mar to 2 Apr" */
export function whenText(start, end = start) {
  if (!start) return 'Any day';
  if (start === end) return short(start);
  return `${start.slice(0, 7) === end.slice(0, 7) ? Number(start.slice(8)) : short(start)} to ${short(end)}`;
}
export function ageOn(dob, today = todayIST()) {
  if (!isDay(dob)) return null;
  return Number(today.slice(0, 4)) - Number(dob.slice(0, 4)) - (today.slice(5) < dob.slice(5) ? 1 : 0);
}

// ---------- categories ----------

/** Who a category is for, from its name: women, men, mixed or any. */
export function whoFor(name) {
  if (/\bmixed\b/i.test(name)) return 'mixed';
  if (/\b(women|female)\b/i.test(name)) return 'women';
  if (/\b(men|male)\b/i.test(name)) return 'men';
  return 'any';
}
export const kindOf = (size) => (size > 2 ? 'Team' : size === 2 ? 'Doubles' : 'Solo');
export const sizeText = (size) => (size === 1 ? 'Solo' : size === 2 ? '2 people' : `Team of ${size}`);
export const canRace = (cat, raceAs) => { const w = whoFor(cat.name); return w === 'any' || w === 'mixed' || w === raceAs; };
export const placesFor = (cat) => (cat.teamSize === 1 ? RULES.soloMax : cat.teamSize - 1);
export const needText = (size, left) => (size === 1 ? `Wants up to ${left} for company` : `Needs ${left} more`);

/** Why this person cannot join the plan: { code, message } or null. */
export function barFor({ cat, womenOnly, hostAs }, raceAs) {
  if (womenOnly && raceAs !== 'women') return { code: 'WOMEN_ONLY', message: 'This plan is for women only.' };
  if (cat.teamSize < 2) return null;
  const w = whoFor(cat.name);
  if (w === 'mixed' && cat.teamSize === 2 && hostAs === raceAs) return { code: 'WRONG_CATEGORY', message: 'Mixed doubles needs one man and one woman.' };
  if ((w === 'women' || w === 'men') && w !== raceAs) return { code: 'WRONG_CATEGORY', message: `This is a ${w}’s category.` };
  return null;
}

// Phone numbers, handles, emails and links stay out of anything read before a match.
export const hasContact = (t) => hasContactBasic(t) || /\b[a-z0-9-]+\.(com|in|net|org|me|io|co|app|link|ly)\b/i.test(t) || /@\s*\w/.test(t);
export const CONTACT_MESSAGE = 'Take out phone numbers, handles and links. You can type them in the chat after you match, if you want.';

export const cleanText = (v, max) => String(v ?? '').trim().replace(/\s+/g, ' ').slice(0, max);
export const SAFETY_LINE = 'Meet in a public place first. Never pay anyone here for a race ticket.';
