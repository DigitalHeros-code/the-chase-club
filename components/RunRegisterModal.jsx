'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { X, Check, Copy, Upload, ShieldAlert, IndianRupee, Smartphone, CalendarDays, Users, Ticket, Heart } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useEvents } from '../context/EventContext';
import { formatPrice, slotsText } from '../lib/runs';
import { shrinkImage } from '../lib/shrinkImage';
import {
  GENDERS, SOURCES, WAIVER_POINTS, validateRegistration, toMobile, cleanInstagram
} from '../lib/registration';
import { TRACKS, validateTrackAnswers, CONNECT_ENABLED } from '../lib/connect';
import { TrackQuestions } from './connect/shared';

// On-site run registration (replaces the Google Form). Opens from Register on
// a run or from the link Club Admin shares. No sign-in needed: guests fill in
// their email too and get an account in the background. `onSignIn` (optional)
// lets an existing member sign in first. Everything is required
// except "where did you hear about us"; a payment screenshot is required
// whenever the run has a price.
export default function RunRegisterModal({ run, onClose, onSignIn }) {
  const { user, token } = useAuth();
  const { requestRun, payment } = useEvents();
  // Fixed when the form opens: the price can step up while someone is paying.
  const [{ amount, priceText }] = useState(() => ({ amount: Number(run?.priceFrom) || 0, priceText: formatPrice(run) }));
  const needsPayment = amount > 0;
  const guest = !user;

  const [form, setForm] = useState(() => ({
    name: user?.name || '',
    email: '',
    whatsapp: toMobile(user?.phone),
    instagram: cleanInstagram(user?.instagram),
    emergencyPhone: '',
    gender: '',
    source: '',
    waiver: false,
    paymentProof: '',
    track: 'run',
    trackAnswers: {}
  }));
  // Chase Club Connect: Track 2 needs a verified Connect profile.
  const [connectStatus, setConnectStatus] = useState(null);
  useEffect(() => {
    if (!token || !CONNECT_ENABLED) return;
    fetch('/api/connect/profile', { headers: { Authorization: `Bearer ${token}` }, cache: 'no-store' })
      .then((r) => r.json())
      .then((d) => setConnectStatus(d.success ? (d.profile ? d.profile.verification?.status || 'none' : 'missing') : 'missing'))
      .catch(() => setConnectStatus('missing'));
  }, [token]);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [proofBusy, setProofBusy] = useState(false);
  const [sending, setSending] = useState(false);
  const [done, setDone] = useState(null); // { email, signedIn } once sent
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape' && !sending) onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose, sending]);

  const set = (k, v) => {
    setForm((prev) => ({ ...prev, [k]: v }));
    setErrors((prev) => (prev[k] ? { ...prev, [k]: undefined } : prev));
  };

  const pickProof = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setProofBusy(true);
    try {
      // Screenshots are tall; keep enough height that the UTR stays readable.
      set('paymentProof', await shrinkImage(file, { maxEdge: 1600, targetBytes: 450 * 1024 }));
    } catch (err) {
      setErrors((prev) => ({ ...prev, paymentProof: err.message }));
    }
    setProofBusy(false);
  };

  const copyUpi = async () => {
    try {
      await navigator.clipboard.writeText(payment.upiId);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // clipboard blocked: the ID is on screen to type
    }
  };

  const submit = async (e) => {
    e.preventDefault();
    if (sending || proofBusy) return;
    setFormError('');
    const { errors: found } = validateRegistration(form, { needsPayment, needsEmail: guest });
    if (CONNECT_ENABLED && form.track === 'date') {
      if (connectStatus !== 'verified') found.track = 'Verify your Connect profile first, or pick Just Run & Fun.';
      else Object.entries(validateTrackAnswers(form.trackAnswers).errors).forEach(([k, v]) => { found[`track_${k}`] = v; });
    }
    const clean = Object.fromEntries(Object.entries(found).filter(([, v]) => v));
    if (Object.keys(clean).length) {
      setErrors(clean);
      requestAnimationFrame(() => {
        document.querySelector('.reg-sheet [data-invalid="true"]')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      });
      return;
    }
    setSending(true);
    const res = await requestRun(run.id, { ...form, quotedAmount: amount });
    setSending(false);
    if (res?.success) {
      setDone({ email: user?.email || form.email.trim(), signedIn: res.signedIn });
    } else {
      if (res?.fields) setErrors(res.fields);
      setFormError(res?.error || 'Could not send your registration. Please try again.');
    }
  };

  const upiLink = payment?.upiId
    ? `upi://pay?pa=${encodeURIComponent(payment.upiId)}&pn=${encodeURIComponent(payment.payeeName || 'The Chase Club')}&am=${amount}&cu=INR&tn=${encodeURIComponent((run.title || 'Chase Club run').slice(0, 40))}`
    : '';

  const fieldProps = (k) => ({ 'data-invalid': errors[k] ? 'true' : undefined });
  const err = (k) => (errors[k] ? <p className="field-error" role="alert">{errors[k]}</p> : null);

  return (
    <div className="sheet-overlay" onClick={() => !sending && onClose()}>
      <div className="sheet reg-sheet" role="dialog" aria-modal="true" aria-labelledby="reg-title" onClick={(e) => e.stopPropagation()}>
        <div className="sheet-grabber" />
        <button type="button" className="icon-btn sheet-close" onClick={onClose} disabled={sending} aria-label="Close">
          <X size={18} />
        </button>

        {done ? (
          <div className="reg-done">
            <div className="badge-ink badge-accent"><Check size={24} /></div>
            <h2>You&apos;re registered!</h2>
            <p>
              Spots are limited, so Club Admin checks every registration{needsPayment ? ' and payment' : ''}. Once you are approved, we email
              your run pass (timings, meet point, map and the activity plan) to <strong className="reg-done-email">{done.email}</strong>.
              Nothing is emailed unless you are approved.
            </p>
            <p>
              {done.signedIn
                ? 'It also unlocks on the run card on this device. Nothing else to do.'
                : 'This email already has a Chase Club account, so sign in any time to see your run card. If you had already registered for this run, your first registration stands.'}
            </p>
            <button type="button" className="btn btn-accent btn-block" onClick={onClose}>Done</button>
          </div>
        ) : (
          <form onSubmit={submit} noValidate>
            <span className="eyebrow">Register for a run</span>
            <h2 id="reg-title" className="reg-title">{run.title || run.category || 'Club Run'}</h2>
            <div className="reg-run-meta">
              {run.time && <span><CalendarDays size={14} />{run.dateDay} {run.dateMonth} · {run.time}</span>}
              {priceText && <span>{needsPayment ? <IndianRupee size={14} /> : <Ticket size={14} />}{needsPayment ? priceText : 'Free run'}</span>}
              {slotsText(run) && <span><Users size={14} />{slotsText(run)}</span>}
            </div>

            <div className="reg-section">
              <h3>Your details</h3>
              {guest && (
                <p className="field-hint reg-guest">
                  No account or password needed.
                  {onSignIn && <> Already a member? <button type="button" className="text-link" onClick={onSignIn}>Sign in</button></>}
                </p>
              )}
              <div className="form-group" {...fieldProps('name')}>
                <label htmlFor="reg-name">Full name *</label>
                <input id="reg-name" className="input-field" autoComplete="name" value={form.name} onChange={(e) => set('name', e.target.value)} />
                {err('name')}
              </div>
              {guest && (
                <div className="form-group" {...fieldProps('email')}>
                  <label htmlFor="reg-email">Email *</label>
                  <input id="reg-email" className="input-field" type="email" inputMode="email" autoComplete="email" autoCapitalize="none" autoCorrect="off" spellCheck={false} placeholder="you@gmail.com" value={form.email} onChange={(e) => set('email', e.target.value)} />
                  {errors.email ? err('email') : <span className="field-hint">Your run pass is sent here once you are approved.</span>}
                </div>
              )}
              <div className="form-group" {...fieldProps('whatsapp')}>
                <label htmlFor="reg-wa">WhatsApp number *</label>
                <div className="phone-field">
                  <span>+91</span>
                  <input id="reg-wa" className="input-field" type="tel" inputMode="numeric" autoComplete="tel-national" maxLength={14} placeholder="98765 43210" value={form.whatsapp} onChange={(e) => set('whatsapp', e.target.value.replace(/[^\d ]/g, ''))} />
                </div>
                {err('whatsapp')}
              </div>
              <div className="form-group" {...fieldProps('instagram')}>
                <label htmlFor="reg-ig">Instagram ID *</label>
                <div className="phone-field">
                  <span>@</span>
                  <input id="reg-ig" className="input-field" autoCapitalize="none" autoCorrect="off" spellCheck={false} placeholder="yourhandle" value={form.instagram} onChange={(e) => set('instagram', e.target.value)} />
                </div>
                {err('instagram')}
              </div>
              <div className="form-group" {...fieldProps('emergencyPhone')}>
                <label htmlFor="reg-em">Emergency contact number *</label>
                <div className="phone-field">
                  <span>+91</span>
                  <input id="reg-em" className="input-field" type="tel" inputMode="numeric" maxLength={14} placeholder="A family member or friend" value={form.emergencyPhone} onChange={(e) => set('emergencyPhone', e.target.value.replace(/[^\d ]/g, ''))} />
                </div>
                {err('emergencyPhone')}
              </div>
              <div className="form-group" {...fieldProps('gender')}>
                <span className="group-label" id="reg-gender">Gender *</span>
                <div className="choice-row" role="radiogroup" aria-labelledby="reg-gender">
                  {GENDERS.map((g) => (
                    <button key={g.value} type="button" role="radio" aria-checked={form.gender === g.value} className={`choice ${form.gender === g.value ? 'on' : ''}`} onClick={() => set('gender', g.value)}>
                      {g.label}
                    </button>
                  ))}
                </div>
                {err('gender')}
              </div>
              <div className="form-group">
                <span className="group-label" id="reg-source">Where did you hear about us? <em>(optional)</em></span>
                <div className="choice-row wrap" role="radiogroup" aria-labelledby="reg-source">
                  {SOURCES.map((s) => (
                    <button key={s.value} type="button" role="radio" aria-checked={form.source === s.value} className={`choice ${form.source === s.value ? 'on' : ''}`} onClick={() => set('source', form.source === s.value ? '' : s.value)}>
                      {s.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {CONNECT_ENABLED && (
            <div className="reg-section">
              <h3>Your track</h3>
              <div className="form-group" {...fieldProps('track')}>
                <div className="choice-row" role="radiogroup" aria-label="Track">
                  {TRACKS.map((t) => (
                    <button key={t.value} type="button" role="radio" aria-checked={form.track === t.value} className={`choice ${form.track === t.value ? 'on' : ''}`} onClick={() => set('track', t.value)}>
                      {t.value === 'date' && <Heart size={14} />} {t.label}
                    </button>
                  ))}
                </div>
                <span className="field-hint">{TRACKS.find((t) => t.value === form.track)?.hint}</span>
                {err('track')}
              </div>
              {form.track === 'date' && (connectStatus === 'verified' ? (
                <>
                  <p className="field-hint" style={{ marginBottom: 12 }}>A few questions for matching. Nobody sees your answers.</p>
                  <TrackQuestions
                    value={form.trackAnswers}
                    onChange={(v) => { set('trackAnswers', v); setErrors((prev) => Object.fromEntries(Object.entries(prev).filter(([k]) => !k.startsWith('track_')))); }}
                    errors={Object.fromEntries(Object.entries(errors).filter(([k, v]) => k.startsWith('track_') && v).map(([k, v]) => [k.slice(6), v]))}
                  />
                </>
              ) : (
                <p className="form-subhead">
                  <Heart size={16} />
                  <span>
                    {connectStatus === 'pending'
                      ? 'Your Connect selfie is with Club Admin. Register on Just Run & Fun now and switch to Track 2 from Connect once you are verified.'
                      : <>Track 2 is for verified Chase Club Connect members. <Link href="/connect" className="text-link">Set up your profile</Link>, then switch this run to Track 2 from Connect.</>}
                  </span>
                </p>
              ))}
            </div>
            )}

            {needsPayment && (
              <div className="reg-section">
                <h3>Payment</h3>
                <div className="pay-card">
                  <div className="pay-amount">
                    <span>Amount to pay</span>
                    <strong>₹{amount}</strong>
                  </div>
                  {payment?.qrUrl && (
                    <div className="pay-qr"><img src={payment.qrUrl} alt="UPI QR code to pay The Chase Club" /></div>
                  )}
                  {payment?.upiId ? (
                    <>
                      <div className="pay-upi">
                        <div>
                          <span>UPI ID</span>
                          <strong>{payment.upiId}</strong>
                          {payment.payeeName && <small>{payment.payeeName}</small>}
                        </div>
                        <button type="button" className="btn btn-secondary btn-sm" onClick={copyUpi}>
                          {copied ? <Check size={14} /> : <Copy size={14} />}<span>{copied ? 'Copied' : 'Copy'}</span>
                        </button>
                      </div>
                      <a href={upiLink} className="btn btn-accent btn-block pay-app-btn"><Smartphone size={16} /><span>Pay ₹{amount} with a UPI app</span></a>
                    </>
                  ) : !payment?.qrUrl && (
                    <p className="pay-note">Payment details will be added here shortly. Please check back, or ask in the WhatsApp community.</p>
                  )}
                  {payment?.note && <p className="pay-note">{payment.note}</p>}
                </div>

                <div className="form-group" {...fieldProps('paymentProof')} style={{ marginTop: 14 }}>
                  <span className="group-label">Payment screenshot *</span>
                  {form.paymentProof ? (
                    <div className="proof-preview">
                      <img src={form.paymentProof} alt="Your payment screenshot" />
                      <label htmlFor="reg-proof" className="btn btn-secondary btn-sm"><Upload size={14} /><span>Change</span></label>
                    </div>
                  ) : (
                    <label htmlFor="reg-proof" className="proof-drop">
                      <Upload size={20} />
                      <span>{proofBusy ? 'Preparing…' : 'Upload the screenshot of your payment'}</span>
                      <small>It should show the amount and transaction ID</small>
                    </label>
                  )}
                  <input id="reg-proof" type="file" accept="image/*" className="visually-hidden" onChange={pickProof} disabled={proofBusy} />
                  {err('paymentProof')}
                </div>
              </div>
            )}

            <div className="reg-section">
              <h3>Consent</h3>
              <div className="waiver-box" {...fieldProps('waiver')}>
                <div className="waiver-head"><ShieldAlert size={16} /><span>Participation &amp; liability waiver</span></div>
                <ul>
                  {WAIVER_POINTS.map((t) => <li key={t}>{t}</li>)}
                </ul>
                <label className="check-row">
                  <input type="checkbox" checked={form.waiver} onChange={(e) => set('waiver', e.target.checked)} />
                  <span>I have read this and I agree. *</span>
                </label>
              </div>
              {err('waiver')}
            </div>

            {formError && <p className="ticket-error" role="alert" style={{ marginBottom: 12 }}>{formError}</p>}

            <button type="submit" className="btn btn-accent btn-block" disabled={sending || proofBusy}>
              {sending ? 'Sending…' : 'Submit registration'}
            </button>
            <p className="reg-fineprint">* Required. Club Admin approves every registration.{guest && <> Registering also makes you a free club account, under our <a href="/terms" className="text-link" target="_blank" rel="noopener">Terms</a> and <a href="/privacy" className="text-link" target="_blank" rel="noopener">Privacy Policy</a>.</>}</p>
          </form>
        )}
      </div>
    </div>
  );
}
