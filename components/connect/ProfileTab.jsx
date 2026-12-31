'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowLeft, BadgeCheck, Camera, Clock, EyeOff, Trash2, Star, Pencil } from 'lucide-react';
import FormStage, { StagePage, stepIntoView } from '../FormStage';
import {
  GENDERS, ZONES, PACES, INTENTS, LIKES, QUIZ, PERSONALITY, MAX_LIKES, MAX_DISLIKES, MAX_PHOTOS, MIN_PHOTOS, MIN_AGE,
  validateProfile, personalityOf
} from '../../lib/connect';
import { shrinkImage } from '../../lib/shrinkImage';
import { useConnectApi, PersonCard } from './shared';
import Verification from './Verification';
import { CONSENT_VERSION } from '../../lib/legal';
import styles from '../../app/connect/connect.module.css';

const PHOTO = '/assets/home/two-runners.jpg';
const FACTS = [
  { key: 'who', icon: <BadgeCheck size={20} />, title: 'Verified members', sub: 'Everyone is 18+' },
  { key: 'hide', icon: <EyeOff size={20} />, title: 'Your number stays hidden', sub: 'Your email too' },
  { key: 'time', icon: <Clock size={20} />, title: 'About three minutes', sub: 'Then add photos and get verified' }
];
// Making a profile takes three short steps; changing one shows all of it.
const STEPS = [
  { title: 'About you', keys: ['name', 'dob', 'gender', 'area', 'pace', 'intent'] },
  { title: 'What you like', keys: ['likes'] },
  { title: 'Your running style', keys: ['quiz'] }
];

const EMPTY = { name: '', dob: '', gender: '', area: '', bio: '', pace: '', intent: '', likes: [], dislikes: [], quiz: {} };

function latestDob() {
  const d = new Date();
  d.setFullYear(d.getFullYear() - MIN_AGE);
  return d.toISOString().slice(0, 10);
}

function Choices({ label, list, value, onPick, wrap = true }) {
  return (
    <div className={`choice-row ${wrap ? 'wrap' : ''}`} role="radiogroup" aria-label={label}>
      {list.map((o) => (
        <button key={o.value} type="button" role="radio" aria-checked={value === o.value} className={`choice ${value === o.value ? 'on' : ''}`} onClick={() => onPick(o.value)}>{o.label}</button>
      ))}
    </div>
  );
}

// `draft` keeps the answers if the form is closed half way.
function Editor({ profile, onSaved, onClose, fallbackName, chase, draft }) {
  const api = useConnectApi();
  const [form, setForm] = useState(() => (profile ? { ...EMPTY, ...profile, quiz: profile.quiz || {} } : draft.current?.form || { ...EMPTY, name: fallbackName || '', dob: chase?.dob || '' }));
  const [step, setStep] = useState(profile ? 0 : draft.current?.step || 0);
  const [errors, setErrors] = useState({});
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const top = useRef(null);
  const needsConsent = profile?.consent?.version !== CONSENT_VERSION;
  const [agreed, setAgreed] = useState(false);
  useEffect(() => { if (!profile) draft.current = { form, step }; }, [profile, draft, form, step]);
  useEffect(() => { top.current?.focus({ preventScroll: true }); stepIntoView(); }, [step]);

  const set = (k, v) => { setForm((f) => ({ ...f, [k]: v })); setErrors((e) => ({ ...e, [k]: undefined })); };
  const toggle = (k, item, max) => {
    const list = form[k] || [];
    if (list.includes(item)) return set(k, list.filter((x) => x !== item));
    if (list.length >= max) return;
    const other = k === 'likes' ? 'dislikes' : 'likes';
    setForm((f) => ({ ...f, [k]: [...list, item], [other]: (f[other] || []).filter((x) => x !== item) }));
    setErrors((e) => ({ ...e, [k]: undefined }));
  };
  const label = personalityOf(form.quiz);
  const last = Boolean(profile) || step === STEPS.length - 1;
  const show = (n) => Boolean(profile) || step === n;
  const flag = (found) => {
    setErrors(found);
    requestAnimationFrame(() => document.querySelector('.stage-card [data-invalid="true"]')?.scrollIntoView({ behavior: 'smooth', block: 'center' }));
  };

  const save = async (e) => {
    e.preventDefault();
    if (busy) return;
    setError('');
    const { errors: found } = validateProfile(form);
    if (!last) {
      const here = Object.fromEntries(Object.entries(found).filter(([k]) => STEPS[step].keys.includes(k)));
      if (Object.keys(here).length) flag(here);
      else setStep(step + 1);
      return;
    }
    if (Object.keys(found).length) { flag(found); return; }
    if (needsConsent && !agreed) { setError('Please tick the box to agree to the Connect rules and Privacy Policy.'); return; }
    setBusy(true);
    const res = await api('/api/connect/profile', { method: 'PUT', body: { ...form, ...(needsConsent ? { consent: true } : {}) } });
    setBusy(false);
    if (!res.success) {
      setError(res.error);
      if (res.fields) {
        setErrors(res.fields);
        const at = STEPS.findIndex((x) => x.keys.some((k) => res.fields[k]));
        if (!profile && at >= 0) setStep(at);
      }
      return;
    }
    onSaved(res.profile);
  };

  const inv = (k) => ({ 'data-invalid': errors[k] ? 'true' : undefined });
  const err = (k) => (errors[k] ? <p className="field-error" role="alert">{errors[k]}</p> : null);
  const section = profile ? 'reg-section' : undefined;

  return createPortal(
    <FormStage label={profile ? 'Edit your Connect profile' : 'Make your Connect profile'} image={PHOTO} onClose={onClose} closeDisabled={busy}>
      <StagePage
        poster={PHOTO}
        title={profile ? 'Edit your profile' : 'Make your Connect profile'}
        facts={profile ? [] : FACTS}
        cardTitle={<><span ref={top} tabIndex={-1} style={{ outline: 'none' }}>{profile ? 'Your details' : STEPS[step].title}</span>{!profile && <span>{step + 1} of {STEPS.length}</span>}</>}
      >
        <form onSubmit={save} noValidate>
          {show(0) && (
            <div>
              <div className="form-group" {...inv('name')}>
                <label htmlFor="cp-name">First name</label>
                <input id="cp-name" className="input-field" maxLength={40} value={form.name} onChange={(e) => set('name', e.target.value)} disabled={Boolean(!profile && chase?.dob)} />
                {err('name')}
              </div>
              <div className="form-group" {...inv('dob')}>
                <label htmlFor="cp-dob">Date of birth</label>
                <input id="cp-dob" className="input-field" type="date" max={latestDob()} value={form.dob} onChange={(e) => set('dob', e.target.value)} disabled={profile?.idCheck?.status === 'verified' || Boolean(!profile && chase?.dob)} />
                <span className="field-hint">{profile?.idCheck?.status === 'verified' ? 'Confirmed by DigiLocker, so it can’t be changed.' : 'Only your age is shown. Connect is for 18+.'}</span>
                {err('dob')}
              </div>
              <div className="form-group" {...inv('gender')}>
                <span className="group-label">I am</span>
                <Choices label="I am" list={GENDERS} value={form.gender} onPick={(v) => set('gender', v)} />
                {err('gender')}
              </div>
              <div className="form-group" {...inv('area')}>
                <label htmlFor="cp-area">Area</label>
                <select id="cp-area" className="input-field" value={form.area} onChange={(e) => set('area', e.target.value)}>
                  <option value="">Pick your area</option>
                  {ZONES.map((z) => <option key={z} value={z}>{z}</option>)}
                </select>
                {err('area')}
              </div>
              <div className="form-group" {...inv('pace')}>
                <span className="group-label">Usual pace</span>
                <Choices label="Usual pace" list={PACES} value={form.pace} onPick={(v) => set('pace', v)} />
                {err('pace')}
              </div>
              <div className="form-group" {...inv('intent')}>
                <span className="group-label">Here for</span>
                <div className="stage-intents">
                  {INTENTS.map((o) => (
                    <button key={o.value} type="button" aria-pressed={form.intent === o.value} className={`choice ${form.intent === o.value ? 'on' : ''}`} onClick={() => set('intent', o.value)}>
                      <b>{o.label}</b><span>{o.hint}</span>
                    </button>
                  ))}
                </div>
                {err('intent')}
              </div>
              <div className="form-group">
                <label htmlFor="cp-bio">A line or two about you (optional)</label>
                <textarea id="cp-bio" className="input-field" rows={3} maxLength={300} placeholder="Sunday long runs, filter coffee, always up for a quiz night." value={form.bio} onChange={(e) => set('bio', e.target.value)} />
                <span className="field-hint">{300 - (form.bio || '').length} characters left. Please keep phone numbers and handles out of it.</span>
              </div>
            </div>
          )}

          {show(1) && (
            <div className={section}>
              <div className="form-group" {...inv('likes')}>
                <span className="group-label">I like <em>{form.likes.length} of {MAX_LIKES}, pick at least 3</em></span>
                <div className="choice-row wrap">
                  {LIKES.map((l) => (
                    <button key={l} type="button" aria-pressed={form.likes.includes(l)} className={`choice ${form.likes.includes(l) ? 'on' : ''}`} onClick={() => toggle('likes', l, MAX_LIKES)}>{l}</button>
                  ))}
                </div>
                {err('likes')}
              </div>
              <div className="form-group">
                <span className="group-label">Not for me <em>{form.dislikes.length} of {MAX_DISLIKES}, optional</em></span>
                <span className="field-hint" style={{ margin: '0 0 10px' }}>Used to avoid clashes. Never shown as a list of dislikes on matches.</span>
                <div className="choice-row wrap">
                  {LIKES.filter((l) => !form.likes.includes(l)).map((l) => (
                    <button key={l} type="button" aria-pressed={form.dislikes.includes(l)} className={`choice ${form.dislikes.includes(l) ? 'off' : ''}`} onClick={() => toggle('dislikes', l, MAX_DISLIKES)}>{l}</button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {show(2) && (
            <div className={section} {...inv('quiz')}>
              {QUIZ.map((q) => (
                <div key={q.id} className="form-group" data-invalid={errors.quiz && !form.quiz[q.id] ? 'true' : undefined}>
                  <span className="group-label">{q.text}</span>
                  <div className="stage-list">
                    {q.options.map((o) => (
                      <button key={o.value} type="button" aria-pressed={form.quiz[q.id] === o.value} className={`choice ${form.quiz[q.id] === o.value ? 'on' : ''}`} onClick={() => set('quiz', { ...form.quiz, [q.id]: o.value })}>{o.label}</button>
                    ))}
                  </div>
                </div>
              ))}
              {err('quiz')}
              {label && <p className="stage-note"><b>You are: {PERSONALITY[label].label}</b><br />{PERSONALITY[label].blurb}</p>}
            </div>
          )}

          {last && needsConsent && (
            <label className="check-row">
              <input type="checkbox" checked={agreed} onChange={(e) => { setAgreed(e.target.checked); setError(''); }} />
              <span>I am 18 or older. I agree to the <a href="/terms#connect" target="_blank" rel="noopener">Connect rules</a> and to my profile, photos and answers being used as the <a href="/privacy" target="_blank" rel="noopener">Privacy Policy</a> explains. I can delete them any time.</span>
            </label>
          )}
          {error && <div className="form-error-banner" role="alert" style={{ margin: '18px 0 0' }}><span>{error}</span></div>}
          <div className={`stage-go ${!profile && step > 0 ? 'stage-two' : ''}`}>
            {!profile && step > 0 && <button type="button" className="btn stage-grey" onClick={() => { setError(''); setErrors({}); setStep(step - 1); }} disabled={busy} aria-label="Back"><ArrowLeft size={18} /></button>}
            <button type="submit" className="btn btn-accent" disabled={busy}>{busy ? 'Saving…' : profile ? 'Save profile' : last ? 'Create profile' : 'Continue'}</button>
          </div>
        </form>
      </StagePage>
    </FormStage>,
    document.body
  );
}

function Photos({ profile, onChange }) {
  const api = useConnectApi();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const photos = profile.photos || [];

  const add = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setBusy(true);
    setError('');
    try {
      const dataUrl = await shrinkImage(file, { maxEdge: 1080, targetBytes: 400 * 1024 });
      const res = await api('/api/connect/photos', { method: 'POST', body: { dataUrl } });
      if (res.success) onChange(res.profile);
      else setError(res.error);
    } catch (err) {
      setError(err.message);
    }
    setBusy(false);
  };
  const remove = async (id) => {
    setBusy(true);
    const res = await api(`/api/connect/photos?id=${encodeURIComponent(id)}`, { method: 'DELETE' });
    setBusy(false);
    if (res.success) onChange(res.profile);
    else setError(res.error);
  };
  const makeMain = async (id) => {
    setBusy(true);
    const order = [id, ...photos.map((p) => p.id).filter((x) => x !== id)];
    const res = await api('/api/connect/profile', { method: 'PUT', body: { ...profile, photoOrder: order } });
    setBusy(false);
    if (res.success) onChange(res.profile);
    else setError(res.error);
  };

  return (
    <section className={styles.block}>
      <h3>Photos <small>{photos.length}/{MAX_PHOTOS} · at least {MIN_PHOTOS}</small></h3>
      <p className={styles.muted}>Clear photos of your face, just you. The first one is your main photo. Only verified members can see them, through private links that expire.</p>
      <div className={styles.photoGrid}>
        {Array.from({ length: MAX_PHOTOS }).map((_, i) => {
          const p = photos[i];
          if (p) {
            return (
              <div key={p.id} className={styles.photoSlot}>
                <img src={p.url} alt={`Your photo ${i + 1}`} />
                {i === 0 ? <span className={styles.mainTag}>Main</span> : (
                  <button type="button" className={styles.photoBtn} style={{ left: 6 }} onClick={() => makeMain(p.id)} disabled={busy} aria-label="Make main photo"><Star size={14} /></button>
                )}
                <button type="button" className={styles.photoBtn} style={{ right: 6 }} onClick={() => remove(p.id)} disabled={busy} aria-label="Remove photo"><Trash2 size={14} /></button>
              </div>
            );
          }
          return i === photos.length ? (
            <label key={`add-${i}`} className={`${styles.photoSlot} ${styles.photoAdd}`}>
              <Camera size={20} /><span>{busy ? 'Uploading…' : 'Add photo'}</span>
              <input type="file" accept="image/*" className="visually-hidden" onChange={add} disabled={busy} />
            </label>
          ) : <div key={`empty-${i}`} className={`${styles.photoSlot} ${styles.photoEmpty}`} />;
        })}
      </div>
      {error && <p className="ticket-error" role="alert">{error}</p>}
    </section>
  );
}

export default function ProfileTab({ profile, setProfile, userName, chase }) {
  const [editing, setEditing] = useState(false);
  const draft = useRef(null);
  const preview = useMemo(() => {
    if (!profile) return null;
    const age = profile.dob ? Math.floor((Date.now() - Date.parse(`${profile.dob}T00:00:00+05:30`)) / 31557600000) : null;
    return {
      ...profile,
      age,
      photos: (profile.photos || []).map((p) => p.url),
      pace: PACES.find((p) => p.value === profile.pace)?.label,
      personality: profile.personality ? PERSONALITY[profile.personality]?.label : null,
      verified: profile.verification?.status === 'verified'
    };
  }, [profile]);

  const editor = editing && (
    <Editor profile={profile} fallbackName={userName?.split(' ')[0]} chase={chase} draft={draft} onSaved={(p) => { draft.current = null; setProfile(p); setEditing(false); }} onClose={() => setEditing(false)} />
  );

  if (!profile) {
    return (
      <div className={styles.empty}>
        <h3>Make your Connect profile</h3>
        <p>Three short steps. Then add photos and get verified.</p>
        <button type="button" className="btn btn-accent" onClick={() => setEditing(true)}>Make my profile</button>
        {editor}
      </div>
    );
  }

  return (
    <>
      <Verification profile={profile} onChange={setProfile} />
      <Photos profile={profile} onChange={setProfile} />
      <section className={styles.block}>
        <div className={styles.blockHead}>
          <h3>How others see you</h3>
          <button type="button" className="tc-link" onClick={() => setEditing(true)}><Pencil size={14} /> Edit</button>
        </div>
        <PersonCard person={preview} />
      </section>
      {editor}
    </>
  );
}
