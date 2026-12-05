// Facts about the club that only Club Admin knows (founder story, member
// quotes, hunt prize, contact details, ground rules). They are typed in
// the admin portal (Control → Site facts) and stored in settings.site.
// Nothing here is invented: a section whose fact is blank simply hides.
// Pure functions only, so both the server and the browser can import it.

// The ground rules shown on the home page and on Connect. Club Admin can
// rewrite them in the portal; these are the starting text.
export const DEFAULT_CONDUCT = [
  'Every runner is approved by Club Admin before the meet point is shared.',
  'Respect people’s space. No unwanted touching, comments or follow-up messages. One “no” is final.',
  'Dating is opt-in, through Connect. Everyone else is here to run and play, and is left alone.',
  'Break a rule and you are removed from the club. Tell a run lead, or Club Admin on WhatsApp.'
];

export const DEFAULT_PHOTO_RULE =
  'We film and photograph runs for Instagram. Tell a run lead “no photos” at the start and we keep your face out of what we post. Ask us to take a post down and we will.';

const MAX_TESTIMONIALS = 6;

const clip = (v, max) => String(v ?? '').trim().slice(0, max);
const lines = (v, maxLines, maxLen) => (Array.isArray(v) ? v : String(v ?? '').split(/\r?\n/))
  .map((l) => clip(l, maxLen))
  .filter(Boolean)
  .slice(0, maxLines);

export const EMPTY_SITE = {
  founderStory: '',
  founderName: 'Ankit',
  testimonials: [],
  huntPrize: '',
  huntEntry: '',
  whatsappNumber: '',
  email: '',
  area: '',
  conduct: [],
  photoRule: ''
};

// Cleans what the admin form sends. Testimonials need a quote, a name and
// the member's consent, or they are dropped.
export function cleanSite(raw = {}) {
  const phone = String(raw.whatsappNumber ?? '').replace(/\D/g, '').slice(-10);
  const email = clip(raw.email, 120);
  return {
    founderStory: clip(raw.founderStory, 900),
    founderName: clip(raw.founderName, 40) || 'Ankit',
    testimonials: (Array.isArray(raw.testimonials) ? raw.testimonials : [])
      .map((t) => ({
        quote: clip(t?.quote, 320),
        name: clip(t?.name, 60),
        label: clip(t?.label, 60),
        consent: t?.consent === true
      }))
      .filter((t) => t.quote && t.name && t.consent)
      .slice(0, MAX_TESTIMONIALS),
    huntPrize: clip(raw.huntPrize, 60),
    huntEntry: clip(raw.huntEntry, 60),
    whatsappNumber: /^[6-9]\d{9}$/.test(phone) ? phone : '',
    email: /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email : '',
    area: clip(raw.area, 80),
    conduct: lines(raw.conduct, 8, 220),
    photoRule: clip(raw.photoRule, 400)
  };
}

// What the site shows: the admin's text, or the starting text for the
// ground rules when the admin has not written their own.
export function siteView(stored) {
  const s = { ...EMPTY_SITE, ...(stored || {}) };
  return {
    ...s,
    conduct: s.conduct?.length ? s.conduct : DEFAULT_CONDUCT,
    photoRule: s.photoRule || DEFAULT_PHOTO_RULE,
    whatsappLink: s.whatsappNumber ? `https://wa.me/91${s.whatsappNumber}` : ''
  };
}

// ---- Sign-up questions (fix 9 of the website audit) ----
// The answers are only ever shown to Club Admin one by one, and on the
// site as totals once enough people have answered.

export const AGE_RANGES = [
  { value: 'u18', label: 'Under 18' },
  { value: '18-21', label: '18–21' },
  { value: '22-25', label: '22–25' },
  { value: '26-30', label: '26–30' },
  { value: '31-35', label: '31–35' },
  { value: '36+', label: '36+' }
];

export const SIGNUP_GENDERS = [
  { value: 'female', label: 'Woman' },
  { value: 'male', label: 'Man' },
  { value: 'other', label: 'Prefer not to say' }
];

export const AREAS = [
  { value: 'west', label: 'West Delhi (Janakpuri, Rajouri, Tilak Nagar…)' },
  { value: 'dwarka', label: 'Dwarka' },
  { value: 'south', label: 'South Delhi' },
  { value: 'central', label: 'Central Delhi' },
  { value: 'north', label: 'North Delhi' },
  { value: 'east', label: 'East Delhi' },
  { value: 'gurugram', label: 'Gurugram' },
  { value: 'noida', label: 'Noida' },
  { value: 'other', label: 'Somewhere else' }
];

export const REASONS = [
  { value: 'friends', label: 'Meet new people' },
  { value: 'fitness', label: 'Get fit' },
  { value: 'games', label: 'The games & hunt' },
  { value: 'running', label: 'Serious running' },
  { value: 'dating', label: 'Dating' },
  { value: 'content', label: 'Content / reels' }
];

const pick = (list, v) => (list.some((o) => o.value === v) ? v : '');

// Returns { values, error }.
export function validateSignupAnswers(input = {}) {
  const values = {
    ageRange: pick(AGE_RANGES, input.ageRange),
    gender: pick(SIGNUP_GENDERS, input.gender),
    area: pick(AREAS, input.area),
    reason: pick(REASONS, input.reason)
  };
  if (!values.ageRange) return { values, error: 'Pick your age group.' };
  if (!values.gender) return { values, error: 'Pick a gender option.' };
  if (!values.area) return { values, error: 'Pick the area you live in.' };
  if (!values.reason) return { values, error: 'Tell us why you’re coming.' };
  return { values, error: '' };
}

export const optionLabel = (list, value) => list.find((o) => o.value === value)?.label || '';
