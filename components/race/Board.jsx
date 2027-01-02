'use client';

// The front page of Hybrid: who is looking for a partner, one person at a time.
// Real plans come first. While there are only a few, examples marked "sample"
// show how it works; they can never be asked, only copied into a real plan.
import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { SAFETY_LINE, RULES, TRAIN, whenText, whoFor } from '../../lib/race';
import { Dialog, Err } from './ui';

const SHORT = { hyrox: 'HYROX', yoddha: 'Yoddha', devils: 'Devils Circuit', hyfit: 'HYFIT', bharat: 'Bharat Race', [TRAIN]: 'Training' };
const PHOTOS = { hyrox: 'arch', devils: 'fountain', yoddha: 'shoe', hyfit: 'shoe', bharat: 'fountain', [TRAIN]: 'night' };
const standIn = (series) => `/assets/partner/${PHOTOS[series] || 'arch'}.jpg`;
const ENOUGH = 4; // from this many real plans on, no samples

const SAMPLES = [
  { series: 'hyrox', name: 'Meera', title: 'Meera, 26', want: 'A doubles partner who shows up for training and laughs when it gets hard.', rows: [['Category', 'Doubles'], ['My level', 'First race. 5 km in 30 min'], ['Spots', '1 left']], needs: ['Two training sessions a week until race day', 'Comfortable running 1 km between stations', 'Pay your own half of the entry'] },
  { series: 'devils', name: 'Kabir', title: 'Kabir, 29', want: 'Three people for a team. Speed doesn’t matter, finishing together does.', rows: [['Category', 'Team of 4'], ['My level', 'Raced twice'], ['Spots', '3 left']], needs: ['Travel from Delhi the day before', 'Fine with mud, walls and heights', 'Own race entry'] },
  { series: 'yoddha', name: 'Dev', title: 'Dev, 24', want: 'Someone who will pull me up the last wall. I’ll do the same for you.', rows: [['Category', 'Pair'], ['My level', 'Trains every week'], ['Spots', '1 left']], needs: ['Can run 5 km without stopping', 'One practice run together first'] },
  { series: TRAIN, name: 'Arjun', title: 'Arjun, 27', want: 'Anyone who wants to try race-style training with company first.', rows: [['Session', 'Run, carry, squat, repeat'], ['My level', 'All levels welcome'], ['Spots', '4 left']], needs: ['Running shoes and water'] }
];

function fromPlan(p) {
  const h = p.host;
  const train = p.series === TRAIN;
  const who = whoFor(p.cat);
  return {
    id: p.id, plan: p, series: p.series, race: train ? 'Training' : `${SHORT[p.series] || p.name}, ${p.city}`, when: p.when,
    name: p.club ? 'The Chase Club' : h?.name || 'Club member',
    title: p.club ? 'The Chase Club' : h ? `${h.name}${h.age ? `, ${h.age}` : ''}` : 'Club member',
    sub: p.club ? 'Club session' : h ? `Verified, ${h.area}` : 'Verified. Name and photos open with your Chase ID.',
    tick: !p.club, photos: h?.photos?.length ? h.photos : [standIn(p.series)], real: Boolean(h?.photos?.length),
    want: [p.title, p.note].filter(Boolean).join('. ') || (train ? 'Someone to train with.' : `A partner for ${p.cat}.`),
    rows: [[train ? 'Session' : 'Race', train ? p.cat : p.name], ['When', p.when], ['Where', train ? 'Agreed after you match' : p.where], ...(train ? [] : [['Category', p.cat]]), ['My target', p.target || 'Any'], ...(p.ticket ? [['Has a ticket', p.ticket]] : []), ['Spots', `${p.left} left`]],
    needs: [p.need, p.womenOnly ? 'Women only' : who === 'women' ? 'Women’s category' : who === 'men' ? 'Men’s category' : who === 'mixed' ? 'Mixed category: a man and a woman' : '', !train && 'Your own race ticket', 'A Chase Club ID'].filter(Boolean)
  };
}
function samples(calendar, have) {
  return SAMPLES.filter((s) => !have.includes(s.series)).map((s) => {
    const race = calendar.races.find((r) => r.series === s.series && r.region !== 'abroad' && r.status === 'live');
    if (!race) return null;
    const train = s.series === TRAIN;
    return {
      ...s, id: `sample-${s.series}`, sample: race, when: train ? 'Any day' : race.when, race: `${SHORT[s.series]}, sample`,
      sub: 'Sample, to show how it works', photos: [standIn(s.series)],
      rows: [...(train ? [] : [['Race', race.name], ['When', race.when], ['Where', race.venue || race.city]]), ...s.rows]
    };
  }).filter(Boolean);
}

const Mark = () => (
  <svg width="20" height="20" viewBox="0 0 20 20" role="img" aria-label="Verified"><circle cx="10" cy="10" r="9" fill="#b4432f" /><path d="M6 10.300l2.700 2.700 5.300-5.600" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
);

/** The two red halves with the page's name, parting as you arrive. */
export const Opening = () => (
  <div className="hb-open" aria-hidden="true"><div className="a"><span>Hybrid</span></div><div className="b"><span>Hybrid</span></div></div>
);

export function useBoard(api, token, tick, first) {
  const [plans, setPlans] = useState(first || []);
  const load = useCallback(async () => {
    const r = await api('board');
    if (!r.error) setPlans(r.plans);
  }, [api]);
  useEffect(() => { load(); }, [load, token, tick]);
  return plans;
}

export default function Board({ calendar, plans, ctx }) {
  const { me, need, setSheet, decide } = ctx;
  const [kind, setKind] = useState('');
  const [sel, setSel] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const real = plans.map(fromPlan);
  const all = [...real, ...(real.length < ENOUGH ? samples(calendar, real.map((p) => p.series)).slice(0, ENOUGH - real.length) : [])];
  const list = all.filter((p) => !kind || p.series === kind);
  const cur = list.find((p) => p.id === sel) || list[0];
  const p = cur?.plan;
  const pick = (id) => { setSel(id); setError(''); };
  const skip = () => { pick(list[(list.indexOf(cur) + 1) % list.length].id); window.scrollTo({ top: 0, behavior: 'instant' }); };
  const post = (race) => need(() => setSheet({ kind: 'plan', race }), '/hybrid');
  const waiting = p?.mine ? me?.plans?.find((x) => x.id === p.id)?.waiting || [] : [];
  const answer = async (id, what) => { setBusy(true); setError((await decide(id, what)) || ''); setBusy(false); };

  let act = null; // [words on the red button, what it does]
  if (cur?.sample) act = ['Post one like this', () => post(cur.sample)];
  else if (p?.asked) act = [{ accepted: 'Open chat', pending: 'Request sent', over: 'This plan has moved on' }[p.asked.st], p.asked.st === 'accepted' ? () => ctx.go(`/hybrid/chats/${p.id}`) : null];
  else if (p?.bar || p?.full) act = [p.bar || 'This plan is full', null];
  else if (p) act = [p.club ? 'Join' : 'Ask to join', () => need(() => setSheet({ kind: 'ask', item: cur }), '/hybrid')];

  return (
    <div className="hb">
      <div className="hb-cols">
        <div className="hb-left">
          <h1>Race with<br />someone.</h1>
          <p className="hb-more hb-intro">These people are looking for a partner. Open a profile, see what they need and ask to join.</p>
          <div className="hb-kinds" role="group" aria-label="Show">
            {[['', 'All'], ...calendar.series.map((s) => [s.slug, SHORT[s.slug] || s.name])].map(([k, name]) => <button key={k} type="button" aria-pressed={kind === k} onClick={() => { setKind(k); setError(''); }}>{name}</button>)}
          </div>
          <div className="hb-people">
            {list.map((x) => (
              <button key={x.id} type="button" className="hb-person" aria-current={x === cur ? 'true' : undefined} onClick={() => pick(x.id)}>
                <span className="ring"><img src={x.photos[0]} alt="" /></span>
                <span className="who"><b>{x.name}</b><span>{x.race}</span></span>
                <span className="hb-more date">{x.when}</span>
              </button>
            ))}
          </div>
          {list.some((x) => x.sample) && <p className="hb-small">{real.length ? 'The ones marked “sample” show how it works.' : 'Sample people, to show how it works.'}</p>}
        </div>

        {cur ? (
          <article className="hb-one" aria-label={cur.name} key={cur.id}>
            <div className="hb-photo">
              <img src={cur.photos[0]} alt={cur.real ? cur.name : ''} />
              <div><h2>{cur.title}</h2><p>{cur.tick && <Mark />}{cur.sub}</p></div>
            </div>
            <div className="hb-want"><p>I’m looking for</p><p>{cur.want}</p></div>
            <dl className="hb-rows">
              {cur.rows.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}
              <div className="needs"><dt>To join, you need</dt><dd><ul>{cur.needs.map((n) => <li key={n}>{n}</li>)}</ul></dd></div>
            </dl>
            {cur.photos[1] && <div className="hb-photo second"><img src={cur.photos[1]} alt={`${cur.name}, second photo`} loading="lazy" /></div>}
            {p?.mine ? (
              <div className="hb-asks">
                <h3>Requests</h3>
                {waiting.map((r) => (
                  <div key={r.id} className="ask">
                    <img src={r.person.photos[0]} alt="" />
                    <p><b>{r.person.name}{r.person.age ? `, ${r.person.age}` : ''}, {r.person.area}.</b> Verified. {r.note}</p>
                    <div><button type="button" className="bt p" disabled={busy} onClick={() => answer(r.id, 'accept')}>Accept</button><button type="button" className="bt" disabled={busy} onClick={() => answer(r.id, 'decline')}>Decline</button></div>
                  </div>
                ))}
                {!waiting.length && <p>No requests waiting.</p>}
                <Err>{error}</Err>
                <Link href="/hybrid/plans" className="bt">Open my plans</Link>
              </div>
            ) : (
              <>
                <div className="hb-acts">
                  {list.length > 1 && <button type="button" className="skip" aria-label="Skip to the next person" onClick={skip}><svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round"><path d="M3 3l14 14M17 3L3 17" /></svg></button>}
                  <button type="button" className="go" disabled={!act[1]} onClick={act[1] || undefined}>{act[0]}</button>
                </div>
                {p?.host && !p.club && <button type="button" className="hb-report" onClick={() => setSheet({ kind: 'report', person: p.host, plan: p.id })}>Report or block</button>}
              </>
            )}
          </article>
        ) : (
          <div className="hb-none"><h2>Nobody here yet.</h2><p>Be the first to post for this one.</p><button type="button" className="bt p" onClick={() => post(calendar.races.find((r) => r.series === kind && r.region !== 'abroad' && r.status === 'live'))}>Post a run or race</button></div>
        )}
      </div>

      <section className="hb-dates" aria-label="Race dates">
        <h2>Race dates</h2>
        {calendar.series.map((s) => {
          const next = calendar.races.find((r) => r.series === s.slug && r.region !== 'abroad' && r.status === 'live');
          return <Link key={s.slug} href={`/hybrid/${s.slug}`}><b>{SHORT[s.slug] || s.name}</b><span>{s.slug === TRAIN ? 'Gym and run partners, any day' : next ? `Next: ${next.city}, ${next.when}` : 'New dates soon'}</span></Link>;
        })}
      </section>
    </div>
  );
}

export function AskSheet({ item, ctx }) {
  const { api, act, close, go } = ctx;
  const p = item.plan;
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const send = async (e) => {
    e.preventDefault();
    setBusy(true);
    const r = await api(`plans/${p.id}/requests`, 'POST', { note });
    setBusy(false);
    if (r.error) return setError(r.error.message);
    await act(p.club ? 'You are in' : `Request sent to ${item.name}`);
    if (r.chat) go(`/hybrid/chats/${r.chat}`);
    return undefined;
  };
  return (
    <Dialog label={`Ask to join ${item.name}`} onClose={close}>
      <form className="b top" onSubmit={send}>
        <div><h2>{p.club ? 'Join' : 'Ask to join'} {item.name}</h2><p className="mut">{item.race}, {p.date ? whenText(p.date) : item.when}. {p.club ? '' : 'They see your photos, age and area, not your number. '}{SAFETY_LINE}</p></div>
        {!p.club && <label className="f">Add a note<textarea className="inp" rows={3} maxLength={RULES.noteMax} placeholder="When you can train, and why you’d be a good partner" value={note} onChange={(e) => { setNote(e.target.value); setError(''); }} /></label>}
        <Err>{error}</Err>
        <button type="submit" className="bt p" disabled={busy}>{busy ? 'Sending…' : p.club ? 'Join this session' : 'Send request'}</button>
      </form>
    </Dialog>
  );
}
