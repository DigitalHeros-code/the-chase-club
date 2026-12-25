// Chase Club Hybrid: find a partner for HYROX, Yoddha, training or a run.
// A member posts a call, others request to join, the host accepts. Shared by
// the page and the API, so pure functions only (no server imports).
import { toMobile } from './registration';

export const TYPES = ['HYROX', 'Yoddha', 'Training', 'Run'];
export const FORMATS = {
  HYROX: ['Doubles', 'Mixed doubles', 'Relay team'],
  Yoddha: ['Race together', 'Team'],
  Training: ['Partner workout', 'Station practice', 'Strength day'],
  Run: ['Easy run', 'Intervals', 'Long run']
};
// How many people a format usually needs besides the host.
export const NEED = { Doubles: 1, 'Mixed doubles': 1, 'Relay team': 3 };
export const LEVELS = ['First timer', 'Regular', 'Racing'];
export const CALL_LEVELS = ['Any level', ...LEVELS];
export const GENDERS = ['Woman', 'Man', 'Other'];
export const TIMES = ['Weekday mornings', 'Evenings', 'Weekends'];
export const REPORT_REASONS = ['Made me uncomfortable', 'Fake profile', 'Asked to move off the platform', 'Did not turn up', 'Something else'];

export const MAX_SPOTS = 4; // a member's call
export const MAX_CLUB_SPOTS = 500; // a Chase Club session
export const MAX_OPEN_CALLS = 5; // per member
export const PHOTO_BYTES = 300 * 1024;
export const KEEP_ROOM_DAYS = 7; // team rooms stay open this long after the date

// Race countdowns, from hyrox.com. A race drops off once it has started.
export const RACES = [
  { name: 'HYROX Noida', date: '2027-01-15', label: '15 to 17 Jan' },
  { name: 'HYROX Bengaluru', date: '2027-05-12', label: '12 to 16 May' }
];

// Dates are plain YYYY-MM-DD days in India, wherever the server runs.
export const todayIST = (now = Date.now()) => new Date(now + 5.5 * 3600e3).toISOString().slice(0, 10);
export const daysUntil = (date, now = Date.now()) => Math.round((Date.parse(date) - Date.parse(todayIST(now))) / 864e5);
export const niceDate = (date) =>
  new Date(`${date}T00:00:00Z`).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
export const niceTime = (time) => {
  const [h, m] = String(time).split(':').map(Number);
  return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'am' : 'pm'}`;
};

// Phone numbers, handles and links stay out of everything public.
const CONTACT_RE = /(\+?\d[\s\-.]?){10,}|@[a-z_][\w.]+|https?:|www\.|wa\.me|\.com\b|insta(gram)?\b|whats\s?app|telegram/i;
export const hasContact = (text) => CONTACT_RE.test(text);

const clean = (v, max) => String(v ?? '').trim().replace(/\s+/g, ' ').slice(0, max);
const pick = (list, v, fallback = '') => (list.includes(v) ? v : fallback);
const MOBILE_RE = /^[6-9]\d{9}$/;

// The Chase ID form. Returns { values, error }.
export function validateId(input = {}, { editing = false } = {}) {
  const values = {
    name: clean(input.name, 24),
    gender: pick(GENDERS, input.gender),
    area: clean(input.area, 30),
    level: pick(LEVELS, input.level),
    time: pick(TIMES, input.time),
    races: clean(input.races, 80) || 'None yet',
    strong: clean(input.strong, 80) || 'Finding out',
    goal: clean(input.goal, 80) || 'Not set',
    phone: toMobile(input.phone),
    emergency: toMobile(input.emergency)
  };
  const { name, area, races, strong, goal } = values;
  let error = '';
  if (!name || !area) error = 'Add your first name and area.';
  else if (hasContact([name, area, races, strong, goal].join(' | '))) error = 'Leave phone numbers, handles and links out of your card.';
  else if (!editing && !values.gender) error = 'Choose Woman, Man or Other.';
  else if (!values.level || !values.time) error = 'Choose your level and when you train.';
  else if (!MOBILE_RE.test(values.phone)) error = 'Enter your 10-digit mobile number.';
  else if (!MOBILE_RE.test(values.emergency)) error = 'Enter a 10-digit emergency contact number.';
  else if (values.phone === values.emergency) error = "Use someone else's number as your emergency contact.";
  else if (!editing && input.adult !== true) error = 'You need to be 18 or older and accept the safety rules.';
  return { values, error };
}

// A call, or a club session when `official`. Returns { values, error }.
export function validateCall(input = {}, { official = false, now = Date.now() } = {}) {
  const type = pick(TYPES, input.type);
  const values = {
    type,
    fmt: pick(FORMATS[type] || [], input.fmt),
    title: clean(input.title, 60),
    date: /^\d{4}-\d{2}-\d{2}$/.test(input.date) && !Number.isNaN(Date.parse(input.date)) ? input.date : '',
    time: /^([01]\d|2[0-3]):[0-5]\d$/.test(input.time) ? input.time : '',
    area: clean(input.area, 30),
    venue: clean(input.venue, 120),
    spots: Number(input.spots),
    level: pick(CALL_LEVELS, input.level, 'Any level'),
    note: clean(input.note, 240),
    women: input.women === true
  };
  let error = '';
  if (!values.type || !values.fmt) error = 'Choose what it is for and the format.';
  else if (!values.title || !values.date || !values.area || !values.venue) error = 'Add a title, date, area and meeting point.';
  else if (daysUntil(values.date, now) < 0) error = 'Pick a date from today onwards.';
  else if (daysUntil(values.date, now) > 366) error = 'Pick a date within the next year.';
  else if (hasContact([values.title, values.area, values.note, values.venue].join(' | '))) {
    error = 'Leave out phone numbers, handles and links. You can talk in the team room once you accept someone.';
  } else if (!Number.isInteger(values.spots) || values.spots < 1 || values.spots > (official ? MAX_CLUB_SPOTS : MAX_SPOTS)) {
    error = 'Check the number of places.';
  }
  return { values, error };
}
