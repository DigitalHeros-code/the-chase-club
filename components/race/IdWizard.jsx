'use client';

// Making (or renewing) a Chase ID, on the same full screen as joining the club
// (components/FormStage.jsx): sign in, name and birthday, race basics,
// two photos, one live selfie, favourite races. Every answer is saved as it is
// given, so a person can stop and carry on later.
import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import { ArrowLeft, IdCard, ScanFace, Ticket } from 'lucide-react';
import FormStage, { StagePage, stepIntoView } from '../FormStage';
import LiveCheck from '../connect/LiveCheck';
import { shrinkImage } from '../../lib/shrinkImage';
import { face } from '../../lib/raceArt';
import { ageOn, todayIST } from '../../lib/race';
import { Tick } from './ui';

export const WANT = 'hy_want'; // the page to come back to once approved
const PHOTO = '/assets/home/shoe-hands.jpg';
const FACTS = [
  { key: 'one', icon: <IdCard size={20} />, title: 'One ID', sub: 'For Hybrid and Connect' },
  { key: 'check', icon: <ScanFace size={20} />, title: 'Two photos and a selfie', sub: 'Checked by the club' },
  { key: 'price', icon: <Ticket size={20} />, title: 'Free', sub: 'For club members, 18+' }
];
const EXAMPLE = face({ look: { k: 1, st: 'short', bg: '#a32a17', top: '#141414', pose: 'sled' } });

/** For phones that cannot run the face tracker: the front camera and a button.
 *  Still a live picture; there is no way to pick one from the gallery. */
function PlainCamera({ onDone, onFail }) {
  const video = useRef(null);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let stream;
    let off = false;
    navigator.mediaDevices?.getUserMedia({ video: { facingMode: 'user' }, audio: false }).then(async (s) => {
      stream = s;
      if (off) return s.getTracks().forEach((t) => t.stop());
      video.current.srcObject = s;
      await video.current.play().catch(() => {});
      setReady(true);
    }).catch(() => onFail('We could not open your camera. Allow camera access for this site and try again.'));
    return () => { off = true; stream?.getTracks().forEach((t) => t.stop()); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const snap = () => {
    const v = video.current;
    const k = Math.min(1, 720 / Math.max(v.videoWidth, v.videoHeight));
    const c = document.createElement('canvas');
    c.width = Math.round(v.videoWidth * k);
    c.height = Math.round(v.videoHeight * k);
    c.getContext('2d').drawImage(v, 0, 0, c.width, c.height);
    onDone([{ step: 'front', image: c.toDataURL('image/jpeg', 0.8) }]);
  };
  return (
    <>
      <video ref={video} className="stage-cam" playsInline muted aria-label="Your camera" />
      <button type="button" className="btn btn-accent btn-block" onClick={snap} disabled={!ready}>Take selfie</button>
    </>
  );
}

export default function IdWizard({ me, user, prefill, series, api, reload, onSignIn, onClose }) {
  const id = me; // null until the first save
  const first = !user ? 0 : !id?.dob || !id?.name ? 1 : !id.raceAs || !id.area ? 2 : !id.photos.every(Boolean) || (id.st !== 'draft' && !id.changing) ? 3 : !id.selfie ? 4 : 5;
  const [step, setStep] = useState(first);
  const [f, setF] = useState({ name: id?.name || prefill?.name || '', dob: id?.dob || '', raceAs: id?.raceAs || '', area: id?.area || '', consent: Boolean(id?.dob), favourites: id?.favourites || [] });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [selfieOk, setSelfieOk] = useState(false);
  const [cam, setCam] = useState(null); // null | { steps } | { plain: true }
  const top = useRef(null);
  useEffect(() => { if (user) setStep((s) => (s === 0 ? first : s)); }, [user, first]);
  useEffect(() => { if (prefill?.name) setF((x) => ({ ...x, name: x.name || prefill.name })); }, [prefill]);
  useEffect(() => { top.current?.focus({ preventScroll: true }); stepIntoView(); }, [step]);

  const set = (k) => (e) => { const v = e?.target ? (e.target.type === 'checkbox' ? e.target.checked : e.target.value) : e; setF((x) => ({ ...x, [k]: v })); setError(''); };
  const run = async (path, method, body) => {
    setBusy(true);
    setError('');
    const r = await api(path, method, body);
    if (r.error) setError(r.error.message);
    else await reload();
    setBusy(false);
    return !r.error;
  };
  const fixed = Boolean(id?.fixed);

  const next = async () => {
    if (step === 1) {
      if (!f.name.trim()) return setError('Add your first name.');
      const age = ageOn(f.dob);
      if (age === null) return setError('Add your date of birth.');
      if (age < 18) return setError('You must be 18 or older for Hybrid.');
      if (!f.consent) return setError('Please tick the box to agree.');
      let want;
      try { want = sessionStorage.getItem(WANT) || undefined; } catch { /* storage blocked */ }
      if (await run('id', 'PATCH', { name: f.name, dob: f.dob, consent: f.consent, want })) setStep(2);
    } else if (step === 2) {
      if (!f.raceAs || f.area.trim().length < 2) return setError('Pick a category and add your area.');
      if (await run('id', 'PATCH', { raceAs: f.raceAs, area: f.area })) setStep(3);
    } else if (step === 3) {
      if (!id?.photos.every(Boolean)) return setError('Add both photos to go on.');
      if (id.st === 'approved' && !id.changing) return setError('Change a photo first, or go back to My ID.');
      setStep(4);
    } else if (step === 5) {
      if (await run('id', 'PATCH', { favourites: f.favourites })) await run('id/submit', 'POST', {});
    }
    return undefined;
  };
  const pick = (slot) => async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setBusy(true);
    setError('');
    try {
      const image = await shrinkImage(file, { maxEdge: 1600, targetBytes: 1200 * 1024 });
      await run('id/photos', 'POST', { slot, image });
    } catch (err) { setError(err.message); }
    setBusy(false);
  };
  const openCamera = async (plain) => {
    if (!selfieOk) return setError('Please tick the box before the camera opens.');
    setBusy(true);
    setError('');
    const r = await api('id/selfie', 'POST', { start: true, consent: true });
    setBusy(false);
    if (r.error) return setError(r.error.message);
    return setCam(plain ? { plain: true } : { steps: r.steps });
  };
  const sendSelfie = async (frames) => {
    const plain = Boolean(cam?.plain);
    if (await run('id/selfie', 'POST', { frames, mode: plain ? 'plain' : 'live' })) setStep(5);
    setCam(null);
  };
  const camFailed = (message) => { setCam(null); setError(message.replace(', or use the photo option below', '').replace('Use the photo option below.', 'Use the simple camera below.')); setNoTracker(true); };
  const [noTracker, setNoTracker] = useState(false);

  const titles = ['Let’s get you in', 'Who are you?', 'Race basics', 'Add two photos', 'Take a selfie', 'Which races?'];
  const changing = id && id.st !== 'draft';
  const submit = (e) => { e.preventDefault(); if (!busy && !cam && step !== 4) next(); };
  return createPortal(
    <FormStage label={changing ? 'Change your Chase ID photos' : 'Make your Chase ID'} image={PHOTO} onClose={onClose} closeDisabled={busy}>
      <StagePage
        poster={PHOTO}
        title={changing ? 'Change your photos' : 'Make your Chase ID'}
        facts={FACTS}
        cardTitle={<><span ref={top} tabIndex={-1} style={{ outline: 'none' }}>{titles[step]}</span><span>{step + 1} of 6</span></>}
      >
        {error && <div className="form-error-banner" role="alert"><span>{error}</span></div>}
        <form onSubmit={submit} noValidate aria-busy={busy}>
          {step === 0 && (
            <>
              <p className="stage-lead">Your Chase ID sits on your club account. Making one is free.</p>
              <button type="button" className="btn btn-accent btn-block" onClick={() => onSignIn('register')}>Create my account</button>
              <button type="button" className="btn btn-block stage-grey" style={{ marginTop: 8 }} onClick={() => onSignIn('login')}>I have an account</button>
            </>
          )}
          {step === 1 && (
            <>
              <div className="form-group">
                <label htmlFor="id-name">First name</label>
                <input id="id-name" className="input-field" maxLength={20} autoComplete="given-name" value={f.name} onChange={set('name')} disabled={fixed} />
              </div>
              <div className="form-group">
                <label htmlFor="id-dob">Date of birth</label>
                <input id="id-dob" className="input-field" type="date" max={todayIST()} value={f.dob} onChange={set('dob')} disabled={fixed} />
                <span className="field-hint">People see your age, never your birthday. You must be 18 or older.</span>
              </div>
              {!fixed && <label className="check-row"><input type="checkbox" checked={f.consent} onChange={set('consent')} /><span>I am 18 or older, these details are mine, and I agree to the <Link href="/privacy" target="_blank">Privacy Policy</Link> and <Link href="/terms#hybrid" target="_blank">Hybrid rules</Link>.</span></label>}
            </>
          )}
          {step === 2 && (
            <>
              <div className="form-group">
                <span className="group-label" id="as">I race in the</span>
                <div className="choice-row" role="group" aria-labelledby="as">
                  {[['women', 'Women’s category'], ['men', 'Men’s category']].map(([v, t]) => <button key={v} type="button" className={`choice ${f.raceAs === v ? 'on' : ''}`} aria-pressed={f.raceAs === v} onClick={() => set('raceAs')(v)} disabled={fixed}>{t}</button>)}
                </div>
              </div>
              <div className="form-group">
                <label htmlFor="id-area">Your area</label>
                <input id="id-area" className="input-field" maxLength={30} placeholder="Janakpuri" value={f.area} onChange={set('area')} />
                <span className="field-hint">Only the area is shown, never your address.</span>
              </div>
            </>
          )}
          {step === 3 && (
            <>
              {id?.st === 'needs_photos' && id.reason && <p className="stage-note">{id.reason}</p>}
              {id?.fixed && id.st === 'approved' && <p className="stage-note">New photos need a new selfie and a club check. Until then you cannot post, ask or chat. Your current photos stay up.</p>}
              <p className="stage-lead">First one: your face, clear, no sunglasses. Second: you training, running or racing.</p>
              <div className="stage-photos">
                {[0, 1].map((i) => (
                  <label key={i} className={`stage-photo ${id?.photos[i] ? 'full' : ''}`}>
                    {id?.photos[i] ? <><img src={id.photos[i]} alt={`Your photo ${i + 1}`} /><span>Change photo</span></> : <span>{i ? 'Add a full photo' : 'Add a face photo'}</span>}
                    <input type="file" accept="image/*" aria-label={`Photo ${i + 1}`} onChange={pick(i)} disabled={busy} />
                  </label>
                ))}
              </div>
              <span className="field-hint">Location data is removed from your photos.</span>
            </>
          )}
          {step === 4 && (
            cam ? (
              cam.plain ? <PlainCamera onDone={sendSelfie} onFail={camFailed} /> : <LiveCheck steps={cam.steps} onDone={sendSelfie} onFail={camFailed} />
            ) : (
              <>
                <div className="stage-selfie">
                  <i aria-hidden="true" dangerouslySetInnerHTML={{ __html: EXAMPLE }} />
                  <div>
                    <p>Take one live selfie. We match it with your photos, then delete it.</p>
                    <p className="stage-tick"><Tick /><b>You get the blue tick</b></p>
                    <p className="field-hint">Everyone here has done this. Members never see your selfie.</p>
                  </div>
                </div>
                <label className="check-row"><input type="checkbox" checked={selfieOk} onChange={(e) => { setSelfieOk(e.target.checked); setError(''); }} /><span>I agree that Club Admin compares this selfie with my photos. It is deleted once they decide.</span></label>
                {noTracker && <button type="button" className="btn btn-block stage-grey" style={{ marginTop: 14 }} onClick={() => openCamera(true)} disabled={busy}>Use the simple camera</button>}
              </>
            )
          )}
          {step === 5 && (
            <>
              <p className="stage-lead">Tap any you want. We put them first for you. You can skip this.</p>
              <div className="choice-row wrap">
                {series.map((s) => { const on = f.favourites.includes(s.slug); return <button key={s.slug} type="button" className={`choice ${on ? 'on' : ''}`} aria-pressed={on} onClick={() => set('favourites')(on ? f.favourites.filter((x) => x !== s.slug) : [...f.favourites, s.slug])}>{s.name}</button>; })}
              </div>
            </>
          )}
          {!cam && step > 0 && (
            <div className={`stage-go ${step > 1 ? 'stage-two' : ''}`}>
              {step > 1 && <button type="button" className="btn stage-grey" onClick={() => { setError(''); setStep(step - 1); }} disabled={busy} aria-label="Back"><ArrowLeft size={18} /></button>}
              {step === 4
                ? <button type="button" className="btn btn-accent" onClick={() => openCamera(false)} disabled={busy}>Take selfie</button>
                : <button type="submit" className="btn btn-accent" disabled={busy}>{busy ? 'One moment…' : step === 5 ? 'Send for approval' : 'Continue'}</button>}
            </div>
          )}
        </form>
      </StagePage>
    </FormStage>,
    document.body
  );
}
