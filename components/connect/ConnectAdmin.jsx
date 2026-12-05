'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { BadgeCheck, X, Check, Heart, RefreshCw } from 'lucide-react';
import { useConnectApi } from './shared';
import styles from '../../app/connect/connect.module.css';

// Admin portal section: Connect verification queue, reports and members.
export default function ConnectAdmin() {
  const api = useConnectApi();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [notes, setNotes] = useState({});
  const [showMembers, setShowMembers] = useState(false);

  const load = useCallback(async () => {
    const res = await api('/api/connect/admin');
    if (res.success) { setData(res); setError(''); } else setError(res.error);
  }, [api]);
  useEffect(() => { load(); }, [load]);

  const act = async (body) => {
    setBusy(true);
    const res = await api('/api/connect/admin', { method: 'PATCH', body });
    setBusy(false);
    if (!res.success) setError(res.error);
    load();
  };

  return (
    <section className="admin-card neu-card" id="connect">
      <div className={styles.blockHead}>
        <div>
          <span className="tc-label">Chase Club Connect</span>
          <h2 className="section-title" style={{ fontSize: 28 }}>Verify &amp; keep it safe</h2>
        </div>
        <button type="button" className="icon-btn" onClick={load} aria-label="Refresh"><RefreshCw size={16} /></button>
      </div>
      {error && <p className="ticket-error" role="alert">{error}</p>}
      {!data ? <p className={styles.muted}>Loading…</p> : (
        <>
          <div className={styles.stats}>
            <div><b>{data.stats.profiles}</b>profiles</div>
            <div><b>{data.stats.verified}</b>verified</div>
            <div><b>{data.stats.plans}</b>open plans</div>
            <div><b>{data.stats.matches}</b>matches</div>
          </div>

          <h3 className={styles.blockHead}>Selfies to check ({data.queue.length})</h3>
          {data.queue.length === 0 && <p className={styles.muted}>Nothing waiting.</p>}
          <div className={styles.adminGrid}>
            {data.queue.map((p) => (
              <article key={p.id} className={styles.reviewCard}>
                <b>{p.name}, {p.age}</b> <span className={styles.muted}>· {p.gender} · {p.area} · born {p.dob} · {p.email}</span>
                <p className={styles.checkBadges}>
                  <span className={p.method === 'live' ? styles.badgeOk : styles.badgeWarn}>{p.method === 'live' ? 'Live camera check passed' : 'Photo pose (no live check)'}</span>
                  <span className={p.phoneVerified ? styles.badgeOk : styles.badgeOff}>{p.phoneVerified ? `Phone ✓ ··${p.phoneLast2}` : 'Phone not checked'}</span>
                  <span className={p.idCheck === 'verified' ? styles.badgeOk : styles.badgeOff}>{p.idCheck === 'verified' ? 'DigiLocker 18+ ✓' : 'Age not checked'}</span>
                </p>
                <p className={styles.muted}>Asked to: <b>{p.method === 'live' ? p.liveSteps.join(' → ') : p.challenge}</b></p>
                <div className={styles.reviewPhotos}>
                  {p.frames.map((f, i) => (
                    <figure key={i} className={styles.selfieFig}>
                      <img src={f.image} alt={`${p.name}'s verification picture ${i + 1}`} />
                      <figcaption>{f.step === 'front' ? 'Live: face front' : f.step === 'pose' ? 'Selfie' : `Live: ${f.step}`}</figcaption>
                    </figure>
                  ))}
                  {p.photos.map((u, i) => <figure key={u}><img src={u} alt={`${p.name}'s photo ${i + 1}`} /><figcaption>Photo {i + 1}</figcaption></figure>)}
                </div>
                <p className={styles.muted}>Check: the same person in every live picture and in the profile photos{p.method === 'live' ? '' : ', the pose and the code are right'}, and they look 18+. {p.idCheck === 'verified' ? 'DigiLocker has confirmed 18+.' : 'Age is only declared: if unsure, reject and ask them to come to a run.'}</p>
                <input className="input-field" placeholder="Note if rejecting (they will see it)" value={notes[p.id] || ''} onChange={(e) => setNotes({ ...notes, [p.id]: e.target.value })} />
                <div className={styles.row}>
                  <button type="button" className="btn btn-secondary btn-sm" disabled={busy} onClick={() => act({ action: 'reject', profileId: p.id, note: notes[p.id] })}><X size={14} /><span>Reject</span></button>
                  <button type="button" className="btn btn-accent btn-sm" disabled={busy} onClick={() => act({ action: 'verify', profileId: p.id })}><BadgeCheck size={14} /><span>Verify</span></button>
                </div>
              </article>
            ))}
          </div>

          {data.photoChanges.length > 0 && (
            <>
              <h3 className={styles.blockHead} style={{ marginTop: 18 }}>New photos on verified profiles</h3>
              {data.photoChanges.map((p) => (
                <article key={p.id} className={styles.reviewCard}>
                  <b>{p.name}, {p.age}</b>
                  <div className={styles.reviewPhotos}>{p.photos.map((u, i) => <figure key={u}><img src={u} alt={`${p.name}'s photo ${i + 1}`} /></figure>)}</div>
                  <div className={styles.row}>
                    <button type="button" className="btn btn-secondary btn-sm" disabled={busy} onClick={() => act({ action: 'suspend', profileId: p.id })}>Pause profile</button>
                    <button type="button" className="btn btn-accent btn-sm" disabled={busy} onClick={() => act({ action: 'seen-photos', profileId: p.id })}><Check size={14} /><span>Looks fine</span></button>
                  </div>
                </article>
              ))}
            </>
          )}

          <h3 className={styles.blockHead} style={{ marginTop: 18 }}>Reports ({data.reports.length})</h3>
          {data.reports.length === 0 && <p className={styles.muted}>No open reports.</p>}
          {data.reports.map((r) => (
            <article key={r.id} className={styles.reviewCard}>
              <b>{r.reasonLabel}</b> <span className={styles.muted}>· {new Date(r.at).toLocaleString('en-IN')}{r.context ? ` · ${r.context}` : ''}</span>
              <p className={styles.muted}>
                About <b>{r.target?.name || 'deleted profile'}</b>{r.target ? ` (${r.target.email})` : ''}{r.againstCount > 1 ? ` · ${r.againstCount} reports in total` : ''}{r.target?.suspended ? ' · paused' : ''}
                <br />From {r.from ? `${r.from.name} (${r.from.email})` : 'a deleted profile'}
              </p>
              {r.note && <p className={styles.bio}>“{r.note}”</p>}
              <input className="input-field" placeholder="Admin note (private)" value={notes[r.id] || ''} onChange={(e) => setNotes({ ...notes, [r.id]: e.target.value })} />
              <div className={styles.row}>
                {r.target && (
                  <button type="button" className="btn btn-secondary btn-sm" disabled={busy} onClick={() => act({ action: r.target.suspended ? 'unsuspend' : 'suspend', profileId: r.target.id })}>
                    {r.target.suspended ? 'Unpause' : 'Pause their profile'}
                  </button>
                )}
                <button type="button" className="btn btn-accent btn-sm" disabled={busy} onClick={() => act({ action: 'resolve', reportId: r.id, note: notes[r.id] })}><Check size={14} /><span>Resolve</span></button>
              </div>
            </article>
          ))}

          <button type="button" className="tc-link" style={{ marginTop: 12 }} onClick={() => setShowMembers(!showMembers)}>
            <Heart size={14} /> {showMembers ? 'Hide' : 'Show'} all Connect members ({data.members.length})
          </button>
          {showMembers && data.members.map((m) => (
            <div key={m.id} className={styles.memberRow}>
              {m.photo ? <img src={m.photo} alt="" /> : <span className="avatar" />}
              <div>
                <b>{m.name}{m.age ? `, ${m.age}` : ''}</b>
                <small>{m.email} · {m.verification}{m.phoneVerified ? ' · phone ✓' : ''}{m.idCheck === 'verified' ? ' · 18+ ✓' : m.idCheck === 'under18' ? ' · UNDER 18' : ''}{m.suspended ? ' · paused' : ''}{m.reports ? ` · ${m.reports} report${m.reports === 1 ? '' : 's'}` : ''}</small>
              </div>
              <button type="button" className="btn btn-secondary btn-sm" disabled={busy} onClick={() => act({ action: m.suspended ? 'unsuspend' : 'suspend', profileId: m.id })}>{m.suspended ? 'Unpause' : 'Pause'}</button>
            </div>
          ))}
        </>
      )}
    </section>
  );
}
