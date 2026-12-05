'use client';

// "Get verified": phone code and DigiLocker age check (each only when it is
// switched on), then the live selfie that Club Admin reviews. A photo-pose
// selfie stays as the fallback for phones that cannot run the live check.
import React, { useEffect, useState } from 'react';
import { Camera, BadgeCheck, Clock, ShieldCheck, Smartphone, FileCheck, ScanFace } from 'lucide-react';
import { MIN_PHOTOS } from '../../lib/connect';
import { shrinkImage } from '../../lib/shrinkImage';
import { useConnectApi } from './shared';
import LiveCheck from './LiveCheck';
import styles from '../../app/connect/connect.module.css';

const AGE_RESULT = {
  ok: { good: true, text: 'DigiLocker confirmed you are 18+. Only your birth date was kept.' },
  corrected: { good: true, text: 'DigiLocker confirmed you are 18+. We updated your birth date to match it.' },
  cancelled: { good: false, text: 'The DigiLocker check was cancelled. You can try again.' },
  expired: { good: false, text: 'That DigiLocker link expired. Please start again.' },
  used: { good: false, text: 'That DigiLocker account already confirmed another Connect profile.' },
  nodob: { good: false, text: 'DigiLocker did not share a birth date. Please try again.' },
  failed: { good: false, text: 'DigiLocker did not answer. Please try again in a few minutes.' },
  under18: { good: false, text: 'Chase Club Connect is only for people 18 and over.' }
};

/** Reads ?age=… once after DigiLocker sends the person back, then clears it. */
export function useAgeResult() {
  const [result, setResult] = useState(null);
  useEffect(() => {
    const r = new URLSearchParams(window.location.search).get('age');
    if (r && AGE_RESULT[r]) {
      setResult(AGE_RESULT[r]);
      const u = new URL(window.location.href);
      u.searchParams.delete('age');
      window.history.replaceState(null, '', u);
    }
  }, []);
  return result;
}

function PhoneStep({ profile, onChange }) {
  const api = useConnectApi();
  const [phone, setPhone] = useState('');
  const [code, setCode] = useState('');
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  if (profile.phone) return <li className={styles.checkDone}><BadgeCheck size={16} /> Phone checked (ends in {profile.phone.last2})</li>;
  const call = async (body) => {
    setBusy(true);
    setError('');
    const res = await api('/api/connect/phone', { method: 'POST', body });
    setBusy(false);
    if (!res.success) return setError(res.error);
    onChange(res.profile);
    if (body.action === 'send') setSent(true);
  };
  return (
    <li>
      <b><Smartphone size={16} /> Your mobile number</b>
      <span className={styles.muted}>We text you a code. Other members never see your number, and we keep only its last two digits.</span>
      <div className={styles.inlineForm}>
        <input className="input-field" type="tel" inputMode="numeric" autoComplete="tel-national" placeholder="10-digit mobile" maxLength={14} value={phone} onChange={(e) => setPhone(e.target.value)} aria-label="Mobile number" />
        <button type="button" className="btn btn-secondary btn-sm" disabled={busy || !phone} onClick={() => call({ action: 'send', phone })}>{sent ? 'Resend' : 'Send code'}</button>
      </div>
      {sent && (
        <div className={styles.inlineForm}>
          <input className="input-field" inputMode="numeric" autoComplete="one-time-code" placeholder="6-digit code" maxLength={8} value={code} onChange={(e) => setCode(e.target.value)} aria-label="Code from the SMS" />
          <button type="button" className="btn btn-accent btn-sm" disabled={busy || !code} onClick={() => call({ action: 'check', phone, code })}>Check</button>
        </div>
      )}
      {error && <p className="ticket-error" role="alert">{error}</p>}
    </li>
  );
}

function AgeStep({ profile }) {
  const api = useConnectApi();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  if (profile.idCheck?.status === 'verified') return <li className={styles.checkDone}><BadgeCheck size={16} /> Age 18+ confirmed with DigiLocker</li>;
  const go = async () => {
    setBusy(true);
    const res = await api('/api/connect/digilocker', { method: 'POST' });
    if (res.success) window.location.assign(res.url);
    else { setBusy(false); setError(res.error); }
  };
  return (
    <li>
      <b><FileCheck size={16} /> Confirm you are 18+</b>
      <span className={styles.muted}>DigiLocker is the Government of India’s document app. You sign in there and agree to share your birth date. We keep only the birth date: no Aadhaar number, no document, no copy.</span>
      <button type="button" className="btn btn-secondary btn-sm" onClick={go} disabled={busy}>{busy ? 'Opening DigiLocker…' : 'Confirm with DigiLocker'}</button>
      {error && <p className="ticket-error" role="alert">{error}</p>}
    </li>
  );
}

export default function Verification({ profile, onChange }) {
  const api = useConnectApi();
  const v = profile.verification || { status: 'none' };
  const checks = profile.checks || { phone: false, age: false, pending: [] };
  const ageResult = useAgeResult();
  const [mode, setMode] = useState('live'); // live | photo
  const [running, setRunning] = useState(false);
  const [runKey, setRunKey] = useState(0);
  const [selfie, setSelfie] = useState('');
  const [is18, setIs18] = useState(false);
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const enoughPhotos = (profile.photos || []).length >= MIN_PHOTOS;

  const challenge = async (m) => {
    setBusy(true);
    setError('');
    const res = await api('/api/connect/verify', { method: 'POST', body: { action: 'challenge', mode: m } });
    setBusy(false);
    if (!res.success) { setError(res.error); return null; }
    onChange(res.profile);
    return res.profile;
  };
  const startLive = async () => {
    if (!is18 || !consent) return setError('Please tick both boxes first.');
    if (await challenge('live')) { setRunKey((k) => k + 1); setRunning(true); }
  };
  const sendLive = async (frames) => {
    setBusy(true);
    const res = await api('/api/connect/verify', { method: 'POST', body: { mode: 'live', frames, confirm18: is18, consent } });
    setBusy(false);
    setRunning(false);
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
  const sendPhoto = async () => {
    if (!selfie) return setError('Take your selfie first.');
    if (!is18 || !consent) return setError('Please tick both boxes.');
    setBusy(true);
    const res = await api('/api/connect/verify', { method: 'POST', body: { mode: 'photo', selfie, confirm18: is18, consent } });
    setBusy(false);
    if (res.success) { setSelfie(''); onChange(res.profile); } else setError(res.error);
  };

  const ageNote = ageResult && <p className={ageResult.good ? styles.goodNote : styles.notice} role="status">{ageResult.text}</p>;

  if (v.status === 'verified') {
    return (
      <>
        {ageNote}
        <section className={`${styles.block} ${styles.verifiedBox}`}>
          <BadgeCheck size={22} />
          <div><b>Verified</b><span>Club Admin matched your selfie to your photos{profile.idCheck?.status === 'verified' ? ', and DigiLocker confirmed you are 18+' : ''}. You can use run matching and open plans.</span></div>
        </section>
      </>
    );
  }
  if (v.status === 'pending') {
    return (
      <section className={`${styles.block} ${styles.pendingBox}`}>
        <Clock size={20} />
        <div><b>Selfie sent</b><span>Club Admin will check it, usually within a day. The pictures are deleted right after.</span></div>
      </section>
    );
  }

  const outsideDone = !checks.pending?.length;
  const ticks = (
    <>
      <label className="check-row"><input type="checkbox" checked={is18} onChange={(e) => setIs18(e.target.checked)} /><span>I am 18 or older, and the birth date on my profile is true.</span></label>
      <label className="check-row"><input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} /><span>Club Admin may look at these pictures to verify me. They are deleted after the check. (<a href="/privacy" className="tc-link" target="_blank" rel="noopener">Privacy</a>)</span></label>
    </>
  );

  return (
    <section className={styles.block}>
      <h3><ShieldCheck size={18} /> Get verified</h3>
      <p className={styles.muted}>Everyone on run matching and open plans is verified, so you know people are real and who their photos say. We never ask you to upload Aadhaar or any ID.</p>
      {ageNote}
      {v.note && (v.status === 'rejected' || v.status === 'none') && <p className={styles.notice}>{v.note}</p>}
      {(checks.phone || checks.age) && (
        <ol className={styles.checkList}>
          {checks.phone && <PhoneStep profile={profile} onChange={onChange} />}
          {checks.age && <AgeStep profile={profile} />}
        </ol>
      )}
      {!enoughPhotos ? (
        <p className={styles.notice}>Add at least {MIN_PHOTOS} photos first.</p>
      ) : !outsideDone ? (
        <p className={styles.muted}>Then you do a short live selfie.</p>
      ) : mode === 'live' ? (
        <div className={styles.verifySteps}>
          {running && v.liveSteps?.length ? (
            <LiveCheck key={runKey} steps={v.liveSteps.map((s) => s.id)} onDone={sendLive} onFail={(msg) => { setRunning(false); setError(msg); }} />
          ) : (
            <>
              <div className={styles.pose}>
                <span className="tc-label">Live selfie · about 20 seconds</span>
                <b>Hold your phone at eye level in good light. We’ll ask for three quick moves, like turning your head or blinking. Your face is tracked on your phone; only a still from each move is sent.</b>
              </div>
              {ticks}
              <button type="button" className="btn btn-accent" onClick={startLive} disabled={busy}><ScanFace size={16} /><span>{busy ? 'One sec…' : 'Start the live selfie'}</span></button>
            </>
          )}
          {!running && <button type="button" className="tc-link" onClick={() => { setMode('photo'); setError(''); }}>Camera check not working? Send a photo instead</button>}
        </div>
      ) : !v.challenge ? (
        <div className={styles.verifySteps}>
          <p className={styles.muted}>You copy a pose in one selfie. Club Admin checks it by eye, so this can take longer than the live selfie.</p>
          <button type="button" className="btn btn-accent" onClick={() => challenge('photo')} disabled={busy}>{busy ? 'One sec…' : 'Get my pose'}</button>
          <button type="button" className="tc-link" onClick={() => setMode('live')}>Back to the live selfie</button>
        </div>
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
          {ticks}
          <button type="button" className="btn btn-accent" onClick={sendPhoto} disabled={busy}>{busy ? 'Sending…' : 'Send for verification'}</button>
          <button type="button" className="tc-link" onClick={() => setMode('live')}>Back to the live selfie</button>
        </div>
      )}
      {error && <p className="ticket-error" role="alert">{error}</p>}
    </section>
  );
}
