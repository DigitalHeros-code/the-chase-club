'use client';

// The top and the bottom of the Connect page, and the example people shown
// (blurred) until someone is verified. Styles: app/pill.css.
import React from 'react';
import { RULES } from '../../app/connect/rules';
import GroundRules from '../GroundRules';

/** Two circles that slide in and meet. */
export function Hero({ cta, onCta, busy }) {
  return (
    <section className="cn-hero">
      <div className="cn-circles" aria-hidden="true"><i /><i /></div>
      <div className="cn-words">
        <h1>Find a<br />running buddy.</h1>
        <div><span>18 and over</span><span>Every member verified</span><span>First meets in public</span><button type="button" className="btn btn-accent" onClick={onCta} disabled={busy}>{cta}</button></div>
      </div>
    </section>
  );
}

const PEOPLE = [['Meera', 'South Delhi', 'arch'], ['Kabir', 'Dwarka', 'fountain'], ['Dev', 'Rohini', 'shoe']];
export function SamplePeople({ onHello, label = 'Verify to say hello' }) {
  return (
    <>
      <div className="cn-people">
        {PEOPLE.map(([name, area, photo]) => (
          <div key={name} className="cn-person">
            <div className="photo"><img src={`/assets/partner/${photo}.jpg`} alt="Blurred until you are verified" loading="lazy" /></div>
            <div><h3>{name}</h3><p>{area}. Looking for an easy run.</p><button type="button" className="btn btn-accent" onClick={onHello}>{label}</button></div>
          </div>
        ))}
      </div>
      <p className="cn-small">Sample people, to show how it works.</p>
    </>
  );
}

export function KeptSafe({ site }) {
  return (
    <section className="cn-safe">
      <div>
        <h2>Kept safe.</h2>
        <div className="three">
          <p>Your number and email stay hidden. Chat opens only after the other person accepts.</p>
          <p>Never send money or share an OTP. Blocking is instant and silent.</p>
          <p>One “no” is final. Reports go to Club Admin, who can pause a profile.</p>
        </div>
        <details><summary>All the safety rules</summary><ol>{RULES.map((r) => <li key={r}>{r}</li>)}</ol></details>
        <details><summary>Club ground rules</summary><GroundRules site={site} heading={false} /></details>
      </div>
    </section>
  );
}
