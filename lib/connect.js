// Chase Club Connect: run partners and dating, the club way.
//
// Shared by the pages and the API routes, so pure functions only (no
// server imports). Three ways to meet people:
//   People: verified members see each other, say hello and chat once the other
//           person accepts (api/connect/people).
//   Flow A: at run registration pick Track 1 "Just Run & Fun" or Track 2
//           "Run, Fun & Dating". Track 2 runners answer a few questions and,
//           once both are approved for the run, get up to 3 suggestions.
//           A match needs both to tap Interested, and opens a chat that
//           closes 48 h after the run.
//   Flow B: open plans. A verified member posts an activity, an area and
//           1–2 spots; members request to join; the host accepts. The exact
//           meet point is shown only to accepted people.
//
// Never asked, stored or matched on: religion, caste, community, income,
// skin colour, height/weight or anything like it.

// Connect itself: the tab, the home section, /connect and the sitemap entry.
export const CONNECT_ENABLED = true;
// Flow A, the "Run, Fun & Dating" track at run registration and its Matches
// tab. Paused since Dec 2026; set to true to bring it back.
export const DATING_ENABLED = false;

export const MIN_AGE = 18;
export const MAX_PHOTOS = 6;
export const MIN_PHOTOS = 2;
export const MAX_SUGGESTIONS = 3;
export const CHAT_OPEN_AFTER_RUN_MS = 48 * 60 * 60 * 1000;
export const PHOTO_MAX_BYTES = 450 * 1024;

export const GENDERS = [
  { value: 'woman', label: 'Woman' },
  { value: 'man', label: 'Man' },
  { value: 'nonbinary', label: 'Non-binary' }
];

export const INTENTS = [
  { value: 'running', label: 'Running buddies', hint: 'People to train and race with' },
  { value: 'friends', label: 'New friends', hint: 'Plans, games, coffee after the run' },
  { value: 'dating', label: 'Dating', hint: 'Open to meeting someone special' },
  { value: 'open', label: 'Open to anything', hint: 'See where it goes' }
];

export const PACES = [
  { value: 'walk', label: 'Walk / run-walk', rank: 0 },
  { value: '7plus', label: '7+ min/km', rank: 1 },
  { value: '6to7', label: '6–7 min/km', rank: 2 },
  { value: '5to6', label: '5–6 min/km', rank: 3 },
  { value: 'sub5', label: 'Under 5 min/km', rank: 4 }
];

export const LIKES = [
  'Coffee', 'Chai', 'Street food', 'Cooking', 'Baking', 'Dogs', 'Cats', 'Live music', 'Concerts', 'Dancing',
  'Books', 'Poetry', 'Movies', 'Stand-up', 'Theatre', 'Gaming', 'Board games', 'Quizzes', 'Travel', 'Road trips',
  'Trekking', 'Cycling', 'Swimming', 'Gym', 'Yoga', 'Football', 'Cricket', 'Badminton', 'Art', 'Photography',
  'Startups', 'Tech', 'Volunteering', 'Gardening', 'Podcasts', 'Early mornings', 'Late nights', 'Museums'
];
export const MAX_LIKES = 8;
export const MAX_DISLIKES = 5;

// The club's own personality labels. Each quiz answer adds a point to one.
export const PERSONALITY = {
  sprinter: { label: 'The Sprinter', blurb: 'All energy, first to say yes, makes every run a party.' },
  pacer: { label: 'The Pacer', blurb: 'Steady, reliable, keeps everyone on plan and on time.' },
  explorer: { label: 'The Trail Scout', blurb: 'Curious and spontaneous, always finding a new route.' },
  sweeper: { label: 'The Sweeper', blurb: 'Warm and caring, makes sure nobody is left behind.' }
};

export const QUIZ = [
  {
    id: 'q1', text: 'The run is over. You are…',
    options: [
      { value: 'sprinter', label: 'Starting the dance circle' },
      { value: 'pacer', label: 'Logging splits and stretching' },
      { value: 'explorer', label: 'Asking who wants to find a new breakfast place' },
      { value: 'sweeper', label: 'Checking the last runner is okay' }
    ]
  },
  {
    id: 'q2', text: 'A free Sunday looks like…',
    options: [
      { value: 'sprinter', label: 'Three plans, all with friends' },
      { value: 'pacer', label: 'Long run, meal prep, early night' },
      { value: 'explorer', label: 'A day trip nobody planned' },
      { value: 'sweeper', label: 'Family lunch and a call with an old friend' }
    ]
  },
  {
    id: 'q3', text: 'In a group game you are the one who…',
    options: [
      { value: 'sprinter', label: 'Goes for it, loudly' },
      { value: 'pacer', label: 'Reads the rules and makes the strategy' },
      { value: 'explorer', label: 'Tries the risky shortcut' },
      { value: 'sweeper', label: 'Keeps the team together' }
    ]
  },
  {
    id: 'q4', text: 'Friends would call you…',
    options: [
      { value: 'sprinter', label: 'The life of the party' },
      { value: 'pacer', label: 'The organised one' },
      { value: 'explorer', label: 'The adventurous one' },
      { value: 'sweeper', label: 'The kind one' }
    ]
  },
  {
    id: 'q5', text: 'Your ideal first hangout…',
    options: [
      { value: 'sprinter', label: 'A gig or a games night' },
      { value: 'pacer', label: 'A planned brunch at a place with good reviews' },
      { value: 'explorer', label: 'Walking somewhere new' },
      { value: 'sweeper', label: 'A long coffee and a long chat' }
    ]
  },
  {
    id: 'q6', text: 'When plans change last minute you…',
    options: [
      { value: 'sprinter', label: 'Already have a backup plan with more people' },
      { value: 'pacer', label: 'Need a minute, then reschedule properly' },
      { value: 'explorer', label: 'Love it, surprise me' },
      { value: 'sweeper', label: 'Check everyone is still okay with it' }
    ]
  }
];

// Which labels get on especially well (both directions are listed).
const GOOD_PAIRS = new Set(['sprinter:explorer', 'pacer:sweeper', 'sweeper:sprinter', 'explorer:pacer']);

export function personalityOf(answers) {
  const count = { sprinter: 0, pacer: 0, explorer: 0, sweeper: 0 };
  for (const q of QUIZ) if (count[answers?.[q.id]] !== undefined) count[answers[q.id]] += 1;
  const best = Object.entries(count).sort((a, b) => b[1] - a[1])[0];
  return best && best[1] > 0 ? best[0] : null;
}

// Track 2 ("Run, Fun & Dating") questions, asked at run registration.
export const TRACK_QUESTIONS = [
  {
    id: 'lookingFor', text: 'What are you looking for?', hard: false,
    options: [
      { value: 'serious', label: 'Something serious' },
      { value: 'dating', label: 'Dating, no pressure' },
      { value: 'open', label: 'Not sure yet' }
    ]
  },
  {
    id: 'interestedIn', text: 'Who would you like to meet?', hard: true,
    options: [
      { value: 'men', label: 'Men' },
      { value: 'women', label: 'Women' },
      { value: 'everyone', label: 'Everyone' }
    ]
  },
  {
    id: 'ageRange', text: 'Age range you are open to', type: 'range', hard: true
  },
  {
    id: 'smoking', text: 'Do you smoke?', lifestyle: true,
    options: [
      { value: 'no', label: 'No' },
      { value: 'sometimes', label: 'Sometimes' },
      { value: 'yes', label: 'Yes' }
    ]
  },
  {
    id: 'smokerOk', text: 'Okay meeting someone who smokes?', hard: true,
    options: [
      { value: 'yes', label: 'Yes' },
      { value: 'no', label: 'No' }
    ]
  },
  {
    id: 'drinking', text: 'Do you drink?', lifestyle: true,
    options: [
      { value: 'no', label: 'No' },
      { value: 'socially', label: 'Socially' },
      { value: 'often', label: 'Often' }
    ]
  },
  {
    id: 'schedule', text: 'You are more of an…', lifestyle: true,
    options: [
      { value: 'early', label: 'Early bird' },
      { value: 'flex', label: 'Either' },
      { value: 'night', label: 'Night owl' }
    ]
  },
  {
    id: 'weekend', text: 'Weekends are for…', lifestyle: true,
    options: [
      { value: 'outdoors', label: 'Outdoors' },
      { value: 'social', label: 'Friends & going out' },
      { value: 'chill', label: 'Slow & cosy' }
    ]
  },
  {
    id: 'fitness', text: 'How often do you work out?', lifestyle: true,
    options: [
      { value: 'daily', label: 'Most days' },
      { value: 'weekly', label: 'A few times a week' },
      { value: 'sometimes', label: 'When I can' }
    ]
  },
  {
    id: 'firstMeet', text: 'Best first meet?',
    options: [
      { value: 'coffee', label: 'Coffee after the run' },
      { value: 'run', label: 'Another run together' },
      { value: 'group', label: 'A group hangout' }
    ]
  }
];

export const TRACKS = [
  { value: 'run', label: 'Just Run & Fun', hint: 'Run, play the games, meet the crew. No matching.' },
  { value: 'date', label: 'Run, Fun & Dating', hint: 'Also get up to 3 suggestions from verified Track 2 runners at this run.' }
];

export const PLAN_ACTIVITIES = [
  { value: 'run', label: 'Run' },
  { value: 'walk', label: 'Walk' },
  { value: 'coffee', label: 'Coffee' },
  { value: 'cycle', label: 'Cycle ride' },
  { value: 'game', label: 'Club game' },
  { value: 'sport', label: 'Sport' },
  { value: 'food', label: 'Food' },
  { value: 'other', label: 'Something else' }
];

// Public, broad areas. The exact spot stays private until the host accepts.
export const ZONES = [
  'South Delhi', 'Central Delhi', 'North Delhi', 'West Delhi', 'East Delhi', 'Dwarka', 'Noida', 'Greater Noida',
  'Gurugram', 'Faridabad', 'Ghaziabad'
];

export const REPORT_REASONS = [
  { value: 'fake', label: 'Fake profile or photos' },
  { value: 'underage', label: 'Might be under 18' },
  { value: 'harassment', label: 'Harassment or rude messages' },
  { value: 'unsafe', label: 'Made me feel unsafe' },
  { value: 'noshow', label: 'Did not show up' },
  { value: 'money', label: 'Asked for money or a scam' },
  { value: 'other', label: 'Something else' }
];

// Words that must never appear in a plan's screening question.
const BANNED_SCREENING = /\b(religion|religious|caste|jati|gotra|community|hindu|muslim|sikh|christian|jain|brahmin|dalit|income|salary|fair|skin|complexion|weight|height)\b/i;

export const labelOf = (list, value) => list.find((o) => o.value === value)?.label || '';

export function ageFrom(dob, now = Date.now()) {
  const d = new Date(`${dob}T00:00:00+05:30`);
  if (Number.isNaN(d.getTime())) return null;
  const n = new Date(now);
  let age = n.getFullYear() - d.getFullYear();
  const m = n.getMonth() - d.getMonth();
  if (m < 0 || (m === 0 && n.getDate() < d.getDate())) age -= 1;
  return age;
}

const clean = (v, max) => String(v || '').trim().replace(/\s+/g, ' ').slice(0, max);
const pickList = (list, allowed, max) =>
  Array.from(new Set((Array.isArray(list) ? list : []).filter((x) => allowed.includes(x)))).slice(0, max);

// A profile as sent from the editor. Returns { values, errors }.
export function validateProfile(input, now = Date.now()) {
  const values = {
    name: clean(input?.name, 40),
    dob: String(input?.dob || '').slice(0, 10),
    gender: String(input?.gender || ''),
    area: ZONES.includes(input?.area) ? input.area : '',
    bio: clean(input?.bio, 300),
    pace: PACES.some((p) => p.value === input?.pace) ? input.pace : '',
    intent: INTENTS.some((i) => i.value === input?.intent) ? input.intent : '',
    likes: pickList(input?.likes, LIKES, MAX_LIKES),
    dislikes: pickList(input?.dislikes, LIKES, MAX_DISLIKES),
    quiz: Object.fromEntries(
      QUIZ.map((q) => [q.id, q.options.some((o) => o.value === input?.quiz?.[q.id]) ? input.quiz[q.id] : ''])
    )
  };
  values.dislikes = values.dislikes.filter((d) => !values.likes.includes(d));
  const errors = {};
  if (values.name.length < 2) errors.name = 'Enter your first name.';
  const age = /^\d{4}-\d{2}-\d{2}$/.test(values.dob) ? ageFrom(values.dob, now) : null;
  if (age == null) errors.dob = 'Enter your date of birth.';
  else if (age < MIN_AGE) errors.dob = 'Chase Club Connect is only for people 18 and over.';
  else if (age > 90) errors.dob = 'Check your date of birth.';
  if (!GENDERS.some((g) => g.value === values.gender)) errors.gender = 'Choose one.';
  if (!values.area) errors.area = 'Choose your area.';
  if (!values.pace) errors.pace = 'Choose your usual pace.';
  if (!values.intent) errors.intent = 'Choose what you are here for.';
  if (values.likes.length < 3) errors.likes = 'Pick at least 3 things you like.';
  if (QUIZ.some((q) => !values.quiz[q.id])) errors.quiz = 'Answer all the quiz questions.';
  return { values, errors };
}

// Track 2 answers from the registration form. Returns { values, errors }.
export function validateTrackAnswers(input) {
  const values = {};
  const errors = {};
  for (const q of TRACK_QUESTIONS) {
    if (q.type === 'range') {
      const min = Math.round(Number(input?.ageRange?.[0]));
      const max = Math.round(Number(input?.ageRange?.[1]));
      if (!(min >= MIN_AGE && max <= 90 && min <= max)) errors[q.id] = 'Choose an age range (18 or over).';
      else values[q.id] = [min, max];
    } else if (q.options.some((o) => o.value === input?.[q.id])) {
      values[q.id] = input[q.id];
    } else {
      errors[q.id] = 'Choose one.';
    }
  }
  return { values, errors };
}

export function validatePlan(input, now = Date.now()) {
  const values = {
    activity: PLAN_ACTIVITIES.some((a) => a.value === input?.activity) ? input.activity : '',
    title: clean(input?.title, 70),
    zone: ZONES.includes(input?.zone) ? input.zone : '',
    startsAt: String(input?.startsAt || ''),
    spots: Math.round(Number(input?.spots)),
    meetPoint: clean(input?.meetPoint, 160),
    note: clean(input?.note, 300),
    questions: (Array.isArray(input?.questions) ? input.questions : []).map((q) => clean(q, 120)).filter(Boolean).slice(0, 3),
    womenOnly: input?.womenOnly === true
  };
  const errors = {};
  if (!values.activity) errors.activity = 'Choose an activity.';
  if (values.title.length < 4) errors.title = 'Give the plan a short title.';
  if (!values.zone) errors.zone = 'Choose the area.';
  const t = Date.parse(values.startsAt);
  if (Number.isNaN(t)) errors.startsAt = 'Choose a date and time.';
  else if (t < now + 30 * 60 * 1000) errors.startsAt = 'Start at least 30 minutes from now.';
  else if (t > now + 30 * 24 * 60 * 60 * 1000) errors.startsAt = 'Plans can be up to 30 days ahead.';
  if (!(values.spots >= 1 && values.spots <= 2)) errors.spots = 'Open 1 or 2 spots.';
  if (values.meetPoint.length < 4) errors.meetPoint = 'Add the exact meet point (only accepted people see it).';
  if (values.questions.some((q) => BANNED_SCREENING.test(q))) {
    errors.questions = 'Screening questions cannot ask about religion, caste, community, income or looks.';
  }
  if (values.title && BANNED_SCREENING.test(values.title + ' ' + values.note)) {
    errors.title = 'Plans cannot screen people by religion, caste, community, income or looks.';
  }
  return { values, errors };
}

// ---------- matching (Flow A) ----------

const wants = (interestedIn, gender) =>
  interestedIn === 'everyone' || (interestedIn === 'men' && gender === 'man') || (interestedIn === 'women' && gender === 'woman');

const inRange = (range, age) => Array.isArray(range) && age != null && age >= range[0] && age <= range[1];

/**
 * Hard filters: both must want each other's gender, fit each other's age
 * range, and pass each other's smoking dealbreaker. Neither can have
 * blocked the other.
 * a, b: { id, gender, age, answers, blocked: Set<id> }
 */
export function passesHardFilters(a, b) {
  if (!a || !b || a.id === b.id) return false;
  if (a.blocked?.has(b.id) || b.blocked?.has(a.id)) return false;
  if (!wants(a.answers.interestedIn, b.gender) || !wants(b.answers.interestedIn, a.gender)) return false;
  if (!inRange(a.answers.ageRange, b.age) || !inRange(b.answers.ageRange, a.age)) return false;
  if (a.answers.smokerOk === 'no' && b.answers.smoking !== 'no') return false;
  if (b.answers.smokerOk === 'no' && a.answers.smoking !== 'no') return false;
  return true;
}

const ORDERED = {
  smoking: ['no', 'sometimes', 'yes'],
  drinking: ['no', 'socially', 'often'],
  schedule: ['early', 'flex', 'night'],
  fitness: ['daily', 'weekly', 'sometimes']
};

function lifestyleScore(a, b) {
  const parts = ['smoking', 'drinking', 'schedule', 'fitness'].map((k) => {
    const i = ORDERED[k].indexOf(a[k]);
    const j = ORDERED[k].indexOf(b[k]);
    return i < 0 || j < 0 ? 0.5 : 1 - Math.abs(i - j) / 2;
  });
  parts.push(a.weekend === b.weekend ? 1 : 0.4);
  return parts.reduce((s, x) => s + x, 0) / parts.length;
}

function paceScore(pa, pb) {
  const ra = PACES.find((p) => p.value === pa)?.rank;
  const rb = PACES.find((p) => p.value === pb)?.rank;
  if (ra == null || rb == null) return 0.5;
  return Math.max(0, 1 - Math.abs(ra - rb) / 3);
}

function personalityScore(pa, pb) {
  if (!pa || !pb) return 0.5;
  if (pa === pb) return 0.8;
  return GOOD_PAIRS.has(`${pa}:${pb}`) || GOOD_PAIRS.has(`${pb}:${pa}`) ? 1 : 0.55;
}

function likesScore(la = [], lb = []) {
  const shared = la.filter((x) => lb.includes(x)).length;
  return Math.min(1, shared / 3);
}

function clashScore(a, b) {
  const clashes = a.likes.filter((x) => b.dislikes.includes(x)).length + b.likes.filter((x) => a.dislikes.includes(x)).length;
  return Math.max(0, 1 - clashes / 3);
}

/**
 * Weighted 0–100: lifestyle 30%, pace 25%, personality 20%, shared likes
 * 15%, few clashes 10%. a, b: { answers, pace, personality, likes, dislikes }
 */
export function matchScore(a, b) {
  const s =
    0.3 * lifestyleScore(a.answers, b.answers) +
    0.25 * paceScore(a.pace, b.pace) +
    0.2 * personalityScore(a.personality, b.personality) +
    0.15 * likesScore(a.likes, b.likes) +
    0.1 * clashScore(a, b);
  return Math.round(s * 100);
}

/** Why two people were suggested, in a few words each. */
export function matchReasons(a, b) {
  const out = [];
  const shared = a.likes.filter((x) => b.likes.includes(x));
  if (shared.length) out.push(`Both like ${shared.slice(0, 3).join(', ')}`);
  if (paceScore(a.pace, b.pace) >= 0.66) out.push('Similar pace');
  if (a.answers.weekend === b.answers.weekend) out.push(`Weekends ${labelOf(TRACK_QUESTIONS.find((q) => q.id === 'weekend').options, a.answers.weekend).toLowerCase()}`);
  if (a.answers.firstMeet === b.answers.firstMeet) out.push(`Both prefer ${labelOf(TRACK_QUESTIONS.find((q) => q.id === 'firstMeet').options, a.answers.firstMeet).toLowerCase()}`);
  return out.slice(0, 3);
}

/**
 * Up to `max` suggestions for `me` among `others`. Fair: each person is
 * suggested to at most `max` people per run, best pairs first, so nobody
 * hogs everyone's list.
 */
export function suggestionsFor(meId, people, max = MAX_SUGGESTIONS) {
  const pairs = [];
  for (let i = 0; i < people.length; i += 1) {
    for (let j = i + 1; j < people.length; j += 1) {
      const a = people[i];
      const b = people[j];
      if (passesHardFilters(a, b)) pairs.push({ a: a.id, b: b.id, score: matchScore(a, b) });
    }
  }
  pairs.sort((x, y) => y.score - x.score || (x.a + x.b).localeCompare(y.a + y.b));
  const load = new Map();
  const picked = new Map();
  for (const p of pairs) {
    if ((load.get(p.a) || 0) >= max || (load.get(p.b) || 0) >= max) continue;
    load.set(p.a, (load.get(p.a) || 0) + 1);
    load.set(p.b, (load.get(p.b) || 0) + 1);
    if (p.a === meId) picked.set(p.b, p.score);
    if (p.b === meId) picked.set(p.a, p.score);
  }
  return [...picked.entries()].map(([id, score]) => ({ id, score })).sort((x, y) => y.score - x.score);
}
