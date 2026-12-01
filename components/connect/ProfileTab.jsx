'use client';

import React, { useMemo, useState } from 'react';
import { Camera, Trash2, Star, BadgeCheck, Clock, ShieldCheck, Pencil } from 'lucide-react';
import {
  GENDERS, ZONES, PACES, INTENTS, LIKES, QUIZ, PERSONALITY, MAX_LIKES, MAX_DISLIKES, MAX_PHOTOS, MIN_PHOTOS, MIN_AGE,
  validateProfile, personalityOf
} from '../../lib/connect';
import { shrinkImage } from '../../lib/shrinkImage';
import { useConnectApi, PersonCard } from './shared';
import styles from '../../app/connect/connect.module.css';

const EMPTY = { name: '', dob: '', gender: '', area: '', bio: '', pace: '', intent: '', likes: [], dislikes: [], quiz: {} };

function latestDob() {
  const d = new Date();
  d.setFullYear(d.getFullYear() - MIN_AGE);
  return d.toISOString().slice(0, 10);
}

function Choices({ list, value, onPick, wrap = true }) {
  return (
    <div className={`choice-row ${wrap ? 'wrap' : ''}`} role="radiogroup">
      {list.map((o) => (
        <button key={o.value} type="button" role="radio" aria-checked={value === o.value} className={`choice ${value === o.value ? 'on' : ''}`} onClick={() => onPick(o.value)}>{o.label}</button>
      ))}
    </div>
  );
}

function Editor({ profile, onSaved, onCancel, fallbackName }) {
  const api = useConnectApi();
  const [form, setForm] = useState(() => (profile ? { ...EMPTY, ...profile, quiz: profile.quiz || {} } : { ...EMPTY, name: fallbackName || '' }));
  const [errors, setErrors] = useState({});
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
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

  const save = async (e) => {
    e.preventDefault();
    const { errors: found } = validateProfile(form);
    if (Object.keys(found).length) {
      setErrors(found);
      requestAnimationFrame(() => document.querySelector(`.${styles.editor} [data-invalid="true"]`)?.scrollIntoView({ behavior: 'smooth', block: 'center' }));
      return;
    }
    setBusy(true);
    const res = await api('/api/connect/profile', { method: 'PUT', body: form });
    setBusy(false);
    if (!res.success) { setError(res.error); if (res.fields) setErrors(res.fields); return; }
    onSaved(res.profile);
  };

  const inv = (k) => ({ 'data-invalid': errors[k] ? 'true' : undefined });
  const err = (k) => (errors[k] ? <p className="field-error" role="alert">{errors[k]}</p> : null);

  return (
    <form className={styles.editor} onSubmit={save} noValidate>
      <section className={styles.block}>
        <h3>About you</h3>
        <div className="form-group" {...inv('name')}>
          <label htmlFor="cp-name">First name *</label>
          <input id="cp-name" className="input-field" maxLength={40} value={form.name} onChange={(e) => set('name', e.target.value)} />
          {err('name')}
        </div>
        <div className="form-group" {...inv('dob')}>
          <label htmlFor="cp-dob">Date of birth *</label>
          <input id="cp-dob" className="input-field" type="date" max={latestDob()} value={form.dob} onChange={(e) => set('dob', e.target.value)} />
          <span className="field-hint">Only your age is shown. Connect is for 18+.</span>
          {err('dob')}
        </div>
        <div className="form-group" {...inv('gender')}>
          <span className="group-label">I am *</span>
          <Choices list={GENDERS} value={form.gender} onPick={(v) => set('gender', v)} />
          {err('gender')}
        </div>
        <div className="form-group" {...inv('area')}>
          <label htmlFor="cp-area">Area *</label>
          <select id="cp-area" className="input-field" value={form.area} onChange={(e) => set('area', e.target.value)}>
            <option value="">Choose</option>
            {ZONES.map((z) => <option key={z} value={z}>{z}</option>)}
          </select>
          {err('area')}
        </div>
        <div className="form-group" {...inv('pace')}>
          <span className="group-label">Usual pace *</span>
          <Choices list={PACES} value={form.pace} onPick={(v) => set('pace', v)} />
          {err('pace')}
        </div>
        <div className="form-group" {...inv('intent')}>
          <span className="group-label">Here for *</span>
          <div className={styles.intentGrid}>
            {INTENTS.map((o) => (
              <button key={o.value} type="button" aria-pressed={form.intent === o.value} className={`${styles.intent} ${form.intent === o.value ? styles.on : ''}`} onClick={() => set('intent', o.value)}>
                <b>{o.label}</b><span>{o.hint}</span>
              </button>
            ))}
          </div>
          {err('intent')}
        </div>
        <div className="form-group">
          <label htmlFor="cp-bio">A line or two about you</label>
          <textarea id="cp-bio" className="input-field" rows={3} maxLength={300} placeholder="Sunday long runs, filter coffee, always up for a quiz night." value={form.bio} onChange={(e) => set('bio', e.target.value)} />
          <span className="field-hint">{300 - (form.bio || '').length} characters left. Please keep phone numbers and handles out of it.</span>
        </div>
      </section>

      <section className={styles.block} {...inv('likes')}>
        <h3>Likes <small>{form.likes.length}/{MAX_LIKES}</small></h3>
        <div className={styles.tagPicker}>
          {LIKES.map((l) => (
            <button key={l} type="button" aria-pressed={form.likes.includes(l)} className={form.likes.includes(l) ? styles.tagOn : ''} onClick={() => toggle('likes', l, MAX_LIKES)}>{l}</button>
          ))}
        </div>
        {err('likes')}
        <h3 style={{ marginTop: 18 }}>Not for me <small>{form.dislikes.length}/{MAX_DISLIKES}</small></h3>
        <p className={styles.muted}>Used to avoid clashes. Never shown as a list of dislikes on matches.</p>
        <div className={styles.tagPicker}>
          {LIKES.filter((l) => !form.likes.includes(l)).map((l) => (
            <button key={l} type="button" aria-pressed={form.dislikes.includes(l)} className={form.dislikes.includes(l) ? styles.tagOff : ''} onClick={() => toggle('dislikes', l, MAX_DISLIKES)}>{l}</button>
          ))}
        </div>
      </section>

      <section className={styles.block} {...inv('quiz')}>
        <h3>Runner personality quiz</h3>
        {QUIZ.map((q, n) => (
          <div key={q.id} className="form-group">
            <span className="group-label">{n + 1}. {q.text}</span>
            <div className={styles.choiceList}>
              {q.options.map((o) => (
                <button key={o.value} type="button" className={`choice ${form.quiz[q.id] === o.value ? 'on' : ''}`} onClick={() => set('quiz', { ...form.quiz, [q.id]: o.value })}>{o.label}</button>
              ))}
            </div>
          </div>
        ))}
        {err('quiz')}
        {label && (
          <div className={styles.persona}>
            <span className="tc-label">You are</span>
            <b>{PERSONALITY[label].label}</b>
            <span>{PERSONALITY[label].blurb}</span>
          </div>
        )}
      </section>

      {error && <p className="ticket-error" role="alert">{error}</p>}
      <div className={styles.row}>
        {onCancel && <button type="button" className="btn btn-secondary" onClick={onCancel} disabled={busy}>Cancel</button>}
        <button type="submit" className="btn btn-accent" disabled={busy}>{busy ? 'Saving…' : profile ? 'Save profile' : 'Create profile'}</button>
      </div>
    </form>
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

function Verification({ profile, onChange }) {
  const api = useConnectApi();
  const v = profile.verification || { status: 'none' };
  const [selfie, setSelfie] = useState('');
  const [is18, setIs18] = useState(false);
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const enoughPhotos = (profile.photos || []).length >= MIN_PHOTOS;

  const getPose = async () => {
    setBusy(true);
    const res = await api('/api/connect/verify', { method: 'POST', body: { action: 'challenge' } });
    setBusy(false);
    if (res.success) onChange(res.profile);
    else setError(res.error);
  };
  const pick = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      setSelfie(await shrinkImage(file, { maxEdge: 1080, targetBytes: 400 * 1024 }));
      setError('');
    } catch (err) {
      setError(err.message);
    }
  };
  const send = async () => {
    if (!selfie) return setError('Take your selfie first.');
    if (!is18 || !consent) return setError('Please tick both boxes.');
    setBusy(true);
    const res = await api('/api/connect/verify', { method: 'POST', body: { selfie, confirm18: is18, consent } });
    setBusy(false);
    if (res.success) { setSelfie(''); onChange(res.profile); } else setError(res.error);
  };

  if (v.status === 'verified') {
    return (
      <section className={`${styles.block} ${styles.verifiedBox}`}>
        <BadgeCheck size={22} />
        <div><b>Verified</b><span>Club Admin matched your selfie to your photos. You can use run matching and open plans.</span></div>
      </section>
    );
  }
  if (v.status === 'pending') {
    return (
      <section className={`${styles.block} ${styles.pendingBox}`}>
        <Clock size={20} />
        <div><b>Selfie sent</b><span>Club Admin will check it, usually within a day. It is deleted right after.</span></div>
      </section>
    );
  }
  return (
    <section className={styles.block}>
      <h3><ShieldCheck size={18} /> Get verified</h3>
      <p className={styles.muted}>Everyone on run matching and open plans is verified, so you know people are who their photos say. You copy a pose in a live selfie; Club Admin compares it with your photos, then deletes it. We never ask for Aadhaar or any ID here.</p>
      {v.status === 'rejected' && v.note && <p className={styles.notice}>{v.note}</p>}
      {v.status === 'none' && v.note && <p className={styles.notice}>{v.note}</p>}
      {!enoughPhotos ? (
        <p className={styles.notice}>Add at least {MIN_PHOTOS} photos first.</p>
      ) : !v.challenge ? (
        <button type="button" className="btn btn-accent" onClick={getPose} disabled={busy}>{busy ? 'One sec…' : 'Start verification'}</button>
      ) : (
        <div className={styles.verifySteps}>
          <div className={styles.pose}><span className="tc-label">Your pose</span><b>{v.challenge}</b></div>
          {selfie ? (
            <div className={styles.selfiePreview}>
              <img src={selfie} alt="Your verification selfie" />
              <label className="btn btn-secondary btn-sm">Retake<input type="file" accept="image/*" capture="user" className="visually-hidden" onChange={pick} /></label>
            </div>
          ) : (
            <label className={`btn btn-secondary ${styles.fullBtn}`}>
              <Camera size={16} /><span>Take the selfie</span>
              <input type="file" accept="image/*" capture="user" className="visually-hidden" onChange={pick} />
            </label>
          )}
          <label className="check-row"><input type="checkbox" checked={is18} onChange={(e) => setIs18(e.target.checked)} /><span>I am 18 or older, and the birth date on my profile is true.</span></label>
          <label className="check-row"><input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} /><span>Club Admin may look at this selfie to verify me. It is deleted after the check.</span></label>
          <button type="button" className="btn btn-accent" onClick={send} disabled={busy}>{busy ? 'Sending…' : 'Send for verification'}</button>
        </div>
      )}
      {error && <p className="ticket-error" role="alert">{error}</p>}
    </section>
  );
}

export default function ProfileTab({ profile, setProfile, userName }) {
  const [editing, setEditing] = useState(!profile);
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

  if (editing || !profile) {
    return (
      <>
        {!profile && (
          <div className={styles.intro}>
            <h2>Make your Connect profile</h2>
            <p>Takes about three minutes. Then add photos and get verified.</p>
          </div>
        )}
        <Editor profile={profile} fallbackName={userName?.split(' ')[0]} onSaved={(p) => { setProfile(p); setEditing(false); }} onCancel={profile ? () => setEditing(false) : null} />
      </>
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
    </>
  );
}
