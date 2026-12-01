'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Plus, MapPin, Users, Lock, Share2, Phone, ShieldCheck, Star, Flag, Check, X as XIcon } from 'lucide-react';
import { PLAN_ACTIVITIES, ZONES, validatePlan } from '../../lib/connect';
import { useConnectApi, PersonCard, ReportSheet, Sheet, when } from './shared';
import styles from '../../app/connect/connect.module.css';

function localInputValue(ms) {
  const d = new Date(ms);
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function NewPlanSheet({ isWoman, onClose, onCreated }) {
  const api = useConnectApi();
  const [form, setForm] = useState({ activity: 'run', title: '', zone: '', startsAt: '', spots: 1, meetPoint: '', note: '', questions: [''], womenOnly: false });
  const [errors, setErrors] = useState({});
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k, v) => { setForm((f) => ({ ...f, [k]: v })); setErrors((e) => ({ ...e, [k]: undefined })); };

  const submit = async (e) => {
    e.preventDefault();
    const body = { ...form, startsAt: form.startsAt ? new Date(form.startsAt).toISOString() : '' };
    const { errors: found } = validatePlan(body);
    if (Object.keys(found).length) return setErrors(found);
    setBusy(true);
    const res = await api('/api/connect/plans', { method: 'POST', body });
    setBusy(false);
    if (!res.success) { setError(res.error); if (res.fields) setErrors(res.fields); return; }
    onCreated();
  };
  const err = (k) => (errors[k] ? <p className="field-error" role="alert">{errors[k]}</p> : null);

  return (
    <Sheet title="Post a plan" eyebrow="Open plan" onClose={onClose} busy={busy}>
      <form onSubmit={submit} noValidate>
        <div className="form-group">
          <span className="group-label">Activity</span>
          <div className="choice-row wrap">
            {PLAN_ACTIVITIES.map((a) => (
              <button key={a.value} type="button" className={`choice ${form.activity === a.value ? 'on' : ''}`} onClick={() => set('activity', a.value)}>{a.label}</button>
            ))}
          </div>
          {err('activity')}
        </div>
        <div className="form-group">
          <label htmlFor="pl-title">Title</label>
          <input id="pl-title" className="input-field" maxLength={70} placeholder="Easy 5K, then coffee" value={form.title} onChange={(e) => set('title', e.target.value)} />
          {err('title')}
        </div>
        <div className="form-grid-3">
          <div className="form-group">
            <label htmlFor="pl-zone">Area (public)</label>
            <select id="pl-zone" className="input-field" value={form.zone} onChange={(e) => set('zone', e.target.value)}>
              <option value="">Choose</option>
              {ZONES.map((z) => <option key={z} value={z}>{z}</option>)}
            </select>
            {err('zone')}
          </div>
          <div className="form-group">
            <label htmlFor="pl-when">When</label>
            <input id="pl-when" className="input-field" type="datetime-local" min={localInputValue(Date.now() + 3600000)} value={form.startsAt} onChange={(e) => set('startsAt', e.target.value)} />
            {err('startsAt')}
          </div>
        </div>
        <div className="form-group">
          <span className="group-label">Spots</span>
          <div className="choice-row">
            {[1, 2].map((n) => <button key={n} type="button" className={`choice ${form.spots === n ? 'on' : ''}`} onClick={() => set('spots', n)}>{n} {n === 1 ? 'person' : 'people'}</button>)}
          </div>
        </div>
        <div className="form-group">
          <label htmlFor="pl-meet"><Lock size={12} /> Exact meet point (private)</label>
          <input id="pl-meet" className="input-field" maxLength={160} placeholder="Gate 4, Lodhi Garden, near the café" value={form.meetPoint} onChange={(e) => set('meetPoint', e.target.value)} />
          <span className="field-hint">Shown only to people you accept. Pick a busy, public place.</span>
          {err('meetPoint')}
        </div>
        <div className="form-group">
          <label htmlFor="pl-note">Details <em>(optional)</em></label>
          <textarea id="pl-note" className="input-field" rows={2} maxLength={300} placeholder="Chatty pace, about 6:30/km." value={form.note} onChange={(e) => set('note', e.target.value)} />
        </div>
        <div className="form-group">
          <span className="group-label">Screening questions <em>(up to 3, optional)</em></span>
          {form.questions.map((q, i) => (
            <input key={i} className="input-field" style={{ marginBottom: 8 }} maxLength={120} placeholder={i === 0 ? 'What pace are you comfortable at?' : 'Another question'} value={q} onChange={(e) => set('questions', form.questions.map((x, k) => (k === i ? e.target.value : x)))} />
          ))}
          {form.questions.length < 3 && <button type="button" className="tc-link" onClick={() => set('questions', [...form.questions, ''])}>+ Add a question</button>}
          <span className="field-hint">No questions about religion, caste, community, income or looks.</span>
          {err('questions')}
        </div>
        {isWoman && (
          <label className="check-row"><input type="checkbox" checked={form.womenOnly} onChange={(e) => set('womenOnly', e.target.checked)} /><span>Women only (only women can see and join)</span></label>
        )}
        {error && <p className="ticket-error" role="alert">{error}</p>}
        <button type="submit" className="btn btn-accent btn-block" disabled={busy}>{busy ? 'Posting…' : 'Post plan'}</button>
      </form>
    </Sheet>
  );
}

function RequestSheet({ plan, onClose, onSent }) {
  const api = useConnectApi();
  const [answers, setAnswers] = useState(plan.questions.map(() => ''));
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const send = async () => {
    setBusy(true);
    const res = await api('/api/connect/plans', { method: 'PATCH', body: { id: plan.id, action: 'request', answers } });
    setBusy(false);
    if (!res.success) return setError(res.error);
    onSent();
  };
  return (
    <Sheet title={plan.title} eyebrow={`Ask to join · ${plan.host.name}`} onClose={onClose} busy={busy}>
      {plan.questions.length === 0 && <p className={styles.muted}>{plan.host.name} will see your profile and accept or decline.</p>}
      {plan.questions.map((q, i) => (
        <div key={i} className="form-group">
          <label htmlFor={`rq-${i}`}>{q}</label>
          <input id={`rq-${i}`} className="input-field" maxLength={200} value={answers[i]} onChange={(e) => setAnswers(answers.map((a, k) => (k === i ? e.target.value : a)))} />
        </div>
      ))}
      {error && <p className="ticket-error" role="alert">{error}</p>}
      <button type="button" className="btn btn-accent btn-block" onClick={send} disabled={busy}>{busy ? 'Sending…' : 'Send request'}</button>
    </Sheet>
  );
}

/** For people in a plan: the meet point, share-trip and SOS. */
function SafetyCard({ plan }) {
  const [copied, setCopied] = useState(false);
  const share = async () => {
    let where = '';
    try {
      const pos = await new Promise((res, rej) => navigator.geolocation.getCurrentPosition(res, rej, { timeout: 6000 }));
      where = `\nMy location now: https://maps.google.com/?q=${pos.coords.latitude.toFixed(5)},${pos.coords.longitude.toFixed(5)}`;
    } catch {
      // location off: share the plan without it
    }
    const text = `I'm going to "${plan.title}" with ${plan.host.name} (Chase Club Connect).\nWhen: ${when(plan.startsAt)}\nWhere: ${plan.meetPoint}${where}\nI'll message you when I'm back.`;
    try {
      if (navigator.share) await navigator.share({ title: 'My plan', text });
      else { await navigator.clipboard.writeText(text); setCopied(true); setTimeout(() => setCopied(false), 2000); }
    } catch {
      // share sheet closed
    }
  };
  return (
    <div className={styles.safety}>
      <p className={styles.meet}><MapPin size={15} /><b>{plan.meetPoint}</b></p>
      <ul className={styles.safetyTips}>
        <li>Stay in public places, and get there on your own.</li>
        <li>Tell a friend where you’re going: tap Share trip.</li>
        <li>Never send money or share OTPs.</li>
      </ul>
      <div className={styles.row}>
        <button type="button" className="btn btn-secondary btn-sm" onClick={share}><Share2 size={14} /><span>{copied ? 'Copied' : 'Share trip'}</span></button>
        <a href="tel:112" className={`btn btn-sm ${styles.sos}`}><Phone size={14} /><span>SOS 112</span></a>
      </div>
    </div>
  );
}

function RateRow({ plan, person, onDone }) {
  const api = useConnectApi();
  const [stars, setStars] = useState(0);
  const [safe, setSafe] = useState(true);
  const [showedUp, setShowedUp] = useState(true);
  const [busy, setBusy] = useState(false);
  const send = async () => {
    setBusy(true);
    const res = await api('/api/connect/plans', { method: 'PATCH', body: { id: plan.id, action: 'rate', profileId: person.id, stars, safe, showedUp } });
    setBusy(false);
    if (res.success) onDone();
  };
  return (
    <div className={styles.rate}>
      <span>How was it with <b>{person.name}</b>?</span>
      <div className={styles.stars}>
        {[1, 2, 3, 4, 5].map((n) => (
          <button key={n} type="button" aria-label={`${n} stars`} className={n <= stars ? styles.starOn : ''} onClick={() => setStars(n)}><Star size={20} /></button>
        ))}
      </div>
      <label className="check-row"><input type="checkbox" checked={showedUp} onChange={(e) => setShowedUp(e.target.checked)} /><span>They showed up</span></label>
      <label className="check-row"><input type="checkbox" checked={safe} onChange={(e) => setSafe(e.target.checked)} /><span>I felt safe</span></label>
      {!safe && <p className={styles.notice}>Club Admin will see this. If you need help now, call 112.</p>}
      <button type="button" className="btn btn-accent btn-sm" disabled={!stars || busy} onClick={send}>Send rating</button>
    </div>
  );
}

function PlanCard({ plan, act, busy, onRequest, onReport, reload }) {
  const me = plan.myRequest;
  return (
    <article className={styles.plan}>
      <div className={styles.planHead}>
        <span className={styles.activity}>{plan.activityLabel}</span>
        {plan.womenOnly && <span className={styles.badge}>Women only</span>}
        {plan.status === 'cancelled' && <span className={styles.badge}>Cancelled</span>}
      </div>
      <h3 className={styles.planTitle}>{plan.title}</h3>
      <p className={styles.personMeta}>
        <span>{when(plan.startsAt)}</span>
        <span><MapPin size={13} />{plan.zone}</span>
        <span><Users size={13} />{plan.spotsLeft ? `${plan.spotsLeft} of ${plan.spots} open` : 'Full'}</span>
      </p>
      {plan.note && <p className={styles.bio}>{plan.note}</p>}

      {!plan.isHost && <PersonCard person={plan.host} compact />}

      {plan.meetPoint && <SafetyCard plan={plan} />}

      {plan.isHost && plan.status === 'open' && (
        <div className={styles.requests}>
          <span className="tc-label">Requests</span>
          {plan.requests.length === 0 && <p className={styles.muted}>No requests yet.</p>}
          {plan.requests.map((r) => (
            <PersonCard key={r.profileId} person={r.person} compact>
              {plan.questions.map((q, i) => <p key={i} className={styles.answer}><span>{q}</span>{r.answers[i]}</p>)}
              {r.status === 'pending' ? (
                <div className={styles.row}>
                  <button type="button" className="btn btn-secondary btn-sm" disabled={busy} onClick={() => act(plan.id, 'decline', { profileId: r.profileId })}><XIcon size={14} /><span>Decline</span></button>
                  <button type="button" className="btn btn-accent btn-sm" disabled={busy || !plan.spotsLeft} onClick={() => act(plan.id, 'accept', { profileId: r.profileId })}><Check size={14} /><span>Accept</span></button>
                </div>
              ) : <p className={styles.muted}>{r.status === 'accepted' ? 'Accepted' : 'Declined'}</p>}
              <button type="button" className={`tc-link tc-link-muted ${styles.reportLink}`} onClick={() => onReport(r.person, plan)}><Flag size={13} /> Report</button>
            </PersonCard>
          ))}
          {!plan.started && <button type="button" className="tc-link tc-link-muted" disabled={busy} onClick={() => act(plan.id, 'cancel')}>Cancel plan</button>}
        </div>
      )}

      {!plan.isHost && plan.status === 'open' && (
        <div className={styles.row}>
          {!me || me.status === 'withdrawn' ? (
            <button type="button" className="btn btn-accent" disabled={!plan.spotsLeft || plan.started} onClick={() => onRequest(plan)}>Ask to join</button>
          ) : me.status === 'pending' ? (
            <>
              <span className={styles.waiting}>Request sent</span>
              <button type="button" className="tc-link tc-link-muted" disabled={busy} onClick={() => act(plan.id, 'withdraw')}>Withdraw</button>
            </>
          ) : me.status === 'accepted' ? <span className={styles.waiting}><ShieldCheck size={14} /> You’re in</span>
            : <span className={styles.muted}>Not this time</span>}
        </div>
      )}
      {!plan.isHost && <button type="button" className={`tc-link tc-link-muted ${styles.reportLink}`} onClick={() => onReport(plan.host, plan)}><Flag size={13} /> Report</button>}

      {plan.toRate.map((p) => <RateRow key={p.id} plan={plan} person={p} onDone={reload} />)}
    </article>
  );
}

export default function PlansTab({ verified, profile, goTo }) {
  const api = useConnectApi();
  const [plans, setPlans] = useState(null);
  const [zone, setZone] = useState('');
  const [creating, setCreating] = useState(false);
  const [requesting, setRequesting] = useState(null);
  const [report, setReport] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    const res = await api('/api/connect/plans');
    if (res.success) setPlans(res.plans);
    else setError(res.error);
  }, [api]);
  useEffect(() => { load(); }, [load]);

  const act = async (id, action, extra = {}) => {
    setBusy(true);
    const res = await api('/api/connect/plans', { method: 'PATCH', body: { id, action, ...extra } });
    setBusy(false);
    if (!res.success) setError(res.error);
    else setError('');
    load();
  };

  if (!verified) {
    return (
      <div className={styles.empty}>
        <ShieldCheck size={26} />
        <h3>Open plans are for verified members</h3>
        <p>Post a run, walk or coffee with 1–2 open spots, or join someone else’s. Get verified first so everyone knows who they are meeting.</p>
        <button type="button" className="btn btn-accent" onClick={() => goTo('profile')}>Get verified</button>
      </div>
    );
  }
  if (!plans) return <p className={styles.muted}>{error || 'Loading…'}</p>;

  const mine = plans.filter((p) => p.isHost);
  const joined = plans.filter((p) => !p.isHost && p.myRequest && p.myRequest.status !== 'withdrawn');
  const open = plans.filter((p) => !p.isHost && !(p.myRequest && p.myRequest.status !== 'withdrawn') && (!zone || p.zone === zone));
  const card = (p) => (
    <PlanCard key={p.id} plan={p} act={act} busy={busy} onRequest={setRequesting} onReport={(person, plan) => setReport({ person, context: `Plan: ${plan.title}` })} reload={load} />
  );

  return (
    <>
      <button type="button" className={`btn btn-accent btn-block ${styles.newPlan}`} onClick={() => setCreating(true)}><Plus size={16} /><span>Post a plan</span></button>
      {error && <p className="ticket-error" role="alert">{error}</p>}

      {mine.length > 0 && <section className={styles.block}><span className="tc-label">Hosting</span>{mine.map(card)}</section>}
      {joined.length > 0 && <section className={styles.block}><span className="tc-label">Your requests</span>{joined.map(card)}</section>}

      <section className={styles.block}>
        <div className={styles.blockHead}>
          <span className="tc-label">Open plans</span>
          <select className={`input-field ${styles.zoneFilter}`} value={zone} onChange={(e) => setZone(e.target.value)} aria-label="Filter by area">
            <option value="">All areas</option>
            {ZONES.map((z) => <option key={z} value={z}>{z}</option>)}
          </select>
        </div>
        {open.length === 0 ? <p className={styles.muted}>Nothing open{zone ? ` in ${zone}` : ''} right now. Post the first one.</p> : open.map(card)}
      </section>

      {creating && <NewPlanSheet isWoman={profile?.gender === 'woman'} onClose={() => setCreating(false)} onCreated={() => { setCreating(false); load(); }} />}
      {requesting && <RequestSheet plan={requesting} onClose={() => setRequesting(null)} onSent={() => { setRequesting(null); load(); }} />}
      {report && <ReportSheet person={report.person} context={report.context} onClose={() => { setReport(null); load(); }} />}
    </>
  );
}
