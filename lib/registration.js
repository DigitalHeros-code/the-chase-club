// Run registration form: options, waiver text and validation shared by the
// form (components/RunRegisterModal.jsx) and the server (api/requests).
// Pure functions only, so it is safe to import on both sides.

export const GENDERS = [
  { value: 'male', label: 'Male' },
  { value: 'female', label: 'Female' }
];

export const SOURCES = [
  { value: 'instagram', label: 'Instagram' },
  { value: 'whatsapp', label: 'WhatsApp community' },
  { value: 'friend', label: 'Through a friend' }
];

// Bump the version whenever the wording changes, so every registration
// records exactly which text the runner agreed to.
export const WAIVER_VERSION = 1;
export const WAIVER_POINTS = [
  'I am taking part of my own free will and at my own risk.',
  'I am medically fit to run and to take part in the games and activities, and I will stop if I feel unwell.',
  'The Chase Club, its organisers, volunteers and partners are not responsible for any injury, illness, loss or damage to me or my belongings before, during or after the event.',
  'In an emergency, the organisers may call my emergency contact and arrange first aid or medical help for me.'
];

export const digitsOnly = (raw) => String(raw || '').replace(/\D/g, '');
export const toMobile = (raw) => digitsOnly(raw).slice(-10);
export const cleanInstagram = (raw) => String(raw || '').trim().replace(/^@+/, '').replace(/^https?:\/\/(www\.)?instagram\.com\//i, '').replace(/\/.*$/, '');

const MOBILE_RE = /^[6-9]\d{9}$/;
const INSTAGRAM_RE = /^[A-Za-z0-9._]{1,30}$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
// The run pass goes to this address, so catch the usual Gmail slips.
const GMAIL_TYPO_RE = /@(?!gmail\.com$)(gmail|gmial|gmai|gmal|gamil|gnail|gmaill)\.(com|co|con|cm|om|in)$/;

// Returns { values, errors }. `errors` maps field -> message; empty when valid.
// `needsPayment` is true when the run has a price; `needsEmail` when the
// person is not signed in, so the form has to ask for it.
export function validateRegistration(input, { needsPayment, needsEmail = false }) {
  const values = {
    email: String(input?.email || '').trim().toLowerCase().slice(0, 160),
    name: String(input?.name || '').trim().replace(/\s+/g, ' ').slice(0, 80),
    whatsapp: toMobile(input?.whatsapp),
    instagram: cleanInstagram(input?.instagram),
    emergencyPhone: toMobile(input?.emergencyPhone),
    gender: String(input?.gender || ''),
    source: String(input?.source || ''),
    waiver: input?.waiver === true
  };
  const errors = {};

  if (values.name.length < 2) errors.name = 'Enter your full name.';
  if (needsEmail) {
    if (!EMAIL_RE.test(values.email)) errors.email = 'Enter your email address.';
    else if (GMAIL_TYPO_RE.test(values.email)) errors.email = 'Check the spelling. Did you mean @gmail.com?';
  }
  if (!MOBILE_RE.test(values.whatsapp)) errors.whatsapp = 'Enter a 10-digit WhatsApp number.';
  if (!INSTAGRAM_RE.test(values.instagram)) errors.instagram = 'Enter your Instagram username.';
  if (!MOBILE_RE.test(values.emergencyPhone)) {
    errors.emergencyPhone = 'Enter a 10-digit emergency number.';
  } else if (values.emergencyPhone === values.whatsapp) {
    errors.emergencyPhone = "Use someone else's number (a family member or friend).";
  }
  if (!GENDERS.some((g) => g.value === values.gender)) errors.gender = 'Choose your gender.';
  if (values.source && !SOURCES.some((s) => s.value === values.source)) values.source = '';
  if (!values.waiver) errors.waiver = 'Please read and accept this to register.';
  if (needsPayment && !input?.paymentProof) errors.paymentProof = 'Upload your payment screenshot.';

  return { values, errors };
}

export const labelOf = (list, value) => list.find((o) => o.value === value)?.label || '';
