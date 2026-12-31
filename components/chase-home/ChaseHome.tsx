'use client';

import Link from 'next/link';
import { useEffect, useRef } from 'react';
import { faqs, games, IMG, INSTAGRAM, posts, races, rules, steps, strip, wall, WHATSAPP } from './content';
import type { NextRun, PastRun, Stats } from './content';
import { startEffects } from './effects';
import { GameMap } from './GameMap';
import { JoinButton } from './JoinButton';
import type { Join } from './JoinButton';
import s from './ChaseHome.module.css';

const cx = (...names: (string | false | undefined)[]) => names.filter(Boolean).join(' ');

/** 2026-12-20 becomes 20.12. */
function RunDate({ iso }: { iso: string }) {
  const [, month, day] = iso.slice(0, 10).split('-');
  return (
    <time dateTime={iso} className={s.date}>
      {day}<i>.</i>{month}<i>.</i>
    </time>
  );
}

type Props = { nextRun?: NextRun | null; pastRuns: PastRun[]; stats: Stats; join: Join };

export function ChaseHome({ nextRun, pastRuns, stats, join }: Props) {
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => startEffects(root.current!, s), []);

  const numbers: [string, string][] = [
    [stats.runners, 'runners at our runs'],
    [stats.cameBack, 'came back for more'],
    [stats.women, 'of runners are women'],
    [stats.venues, 'places so far'],
  ];
  const stripItems = strip.map((text) => (
    <span key={text}>{text}</span>
  ));

  return (
    <div ref={root} className={s.root} data-chase-home>
      <script dangerouslySetInnerHTML={{ __html: "try{if(sessionStorage.chaseSeen)document.documentElement.dataset.chaseSeen='1'}catch(e){}" }} />
      <div className={cx(s.opening, 'chase-opening')} aria-hidden="true">
        <p><span>THE</span><span>CHASE</span><span>CLUB</span><span>THE CHASE CLUB</span></p>
        <b className={cx(s.script, s.presents)}>presents</b>
      </div>

      <main>
        <section className={s.hero}>
          <video data-hero muted loop playsInline aria-hidden="true" tabIndex={-1} />
          <div className={s.heroIn}>
            <h1 className={s.display}>
              <span className={s.line}><span>Run. Play.</span></span>{' '}
              <span className={s.line}><span>Make friends.</span></span>
            </h1>
            <div className={s.heroBottom}>
              <button type="button" className={s.pause} data-pause>Pause video</button>
              <div className={s.glass} id="upcoming">
                <span className={s.checks} aria-hidden="true" />
                <span className={s.label}>Next run</span>
                {nextRun ? <Link href={nextRun.href}>{nextRun.title}, {nextRun.dateLabel}</Link> : <span>Date coming soon.</span>}
                <JoinButton className={s.btn} join={join} />
              </div>
            </div>
          </div>
        </section>

        <section className={s.pad}>
          <h2 className={cx(s.h1, s.rise)}>Delhi’s Sunday<br />run club.</h2>
          <div className={s.intro}>
            <p className={cx(s.h3, s.rise)}>3 to 6 km at your pace, then games, then coffee.</p>
            <p className={cx(s.script, s.rise)}>Run. Meet. Maybe more.</p>
          </div>
        </section>
        <div className={s.strip}>
          <div><p>{stripItems}</p><p aria-hidden="true">{stripItems}</p></div>
        </div>

        {nextRun?.poster && (
          <section className={s.next} id="next-run">
            <Link className={s.banner} href={nextRun.href}><img src={nextRun.poster} alt={`Banner: ${nextRun.title}`} /></Link>
            <div className={s.nextText}>
              <p className={s.grey}>Next run</p>
              <h2 className={s.h1}>{nextRun.title}</h2>
              <dl className={s.facts}>
                {([['Date', nextRun.dateLabel], ['Time', nextRun.time], ['Distance', nextRun.distance], ['Price', nextRun.price]] as const)
                  .filter(([, value]) => value).map(([label, value]) => <div key={label}><dt>{label}:</dt><dd>{value}</dd></div>)}
              </dl>
              <Link className={s.btn} href={nextRun.href}>See the run</Link>
            </div>
          </section>
        )}

        <section className={s.games} id="games">
          <h2 className={s.hidden}>The games</h2>
          {games.map((game) => (
            <article key={game.key} className={cx(s.game, s.rise)}>
              <GameMap game={game.key} />
              <p className={s.grey}>Club game:</p>
              <h3 className={s.h2}>{game.title}</h3>
              <p className={s.gameText}>{game.text}</p>
              <dl className={s.facts}>
                {game.facts.map(([label, value]) => <div key={label}><dt>{label}:</dt><dd>{value}</dd></div>)}
              </dl>
              <Link className={s.btn} href="/games" aria-label={`How to play ${game.title}`}>How to play</Link>
            </article>
          ))}
          <p className={s.note}>Played on your phone, on a live map.</p>
        </section>

        <section className={s.past} id="previous">
          <img className={s.pastPhoto} src={`${IMG}/forest-runner.jpg`} alt="A member running through the trees in low sun" loading="lazy" />
          <div className={s.pastHead}>
            <h2 className={cx(s.display, s.rise)}>Past runs</h2>
            <hr />
            <div className={s.pastRow}>
              <p className={s.h4}>Parks, roads, malls and more, all over Delhi.<br /><Link href="/events?view=past">See all {pastRuns.length}</Link></p>
              <div className={s.arrows}>
                <button type="button" data-step="-1" aria-label="Previous runs">←</button>
                <button type="button" data-step="1" aria-label="More runs">→</button>
              </div>
            </div>
          </div>
          <ol className={s.cards} data-cards tabIndex={0} aria-label="Past runs">
            {pastRuns.map((run) => (
              <li key={run.id} className={s.card}>
                {run.poster
                  ? <a className={s.banner} href={run.poster} target="_blank" rel="noopener noreferrer"><img src={run.poster} alt={`Banner: ${run.title}`} loading="lazy" decoding="async" /></a>
                  : <div className={cx(s.banner, s.noBanner)} aria-hidden="true"><RunDate iso={run.date} /></div>}
                <div className={s.cardTop}>
                  <div><h3>{run.title}</h3><RunDate iso={run.date} /></div>
                  <span className={s.number}>{String(run.number).padStart(2, '0')}</span>
                </div>
                <dl className={s.facts}>
                  <div><dt>Where:</dt><dd>{run.place}</dd></div>
                  {run.distance ? <div><dt>Distance:</dt><dd>{run.distance}</dd></div> : run.runners ? <div><dt>Runners:</dt><dd>{run.runners}</dd></div> : null}
                </dl>
              </li>
            ))}
          </ol>
        </section>

        <section className={cx(s.pad, s.sunday)} id="sunday">
          <h2 className={cx(s.h3, s.dim)}>Your Sunday</h2>
          <p className={s.fill} data-fill>
            {'Run 3 to 6 km. Walk, jog or run. Play chase games and treasure hunts. Then coffee. Hang out. Done by about 10 AM.'
              .split(' ').map((word, i) => <span key={i}>{word} </span>)}
          </p>
        </section>
        <section className={s.pair}>
          <figure><img data-drift src={`${IMG}/women-running.jpg`} alt="Four members laughing as they run through the park" loading="lazy" /></figure>
          <figure>
            <img data-drift src={`${IMG}/huddle-bw.jpg`} alt="Six members huddled around a phone" loading="lazy" />
            <div className={s.glass}><span>Come alone, leave with friends</span><JoinButton className={s.btn} join={join} /></div>
          </figure>
        </section>

        <section className={s.pad}>
          <h2 className={cx(s.h1, s.rise)}>How to join</h2>
          <ol className={s.steps}>
            {steps.map((step, i) => (
              <li key={step.title}><span className={s.display}>{i + 1}</span><h3 className={s.h4}>{step.title}</h3><p>{step.text}</p></li>
            ))}
          </ol>
        </section>
        <dl className={s.stats} id="numbers">
          {numbers.filter(([value]) => value).map(([value, label]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
        </dl>

        <section className={s.doors} id="connect">
          <div className={s.doorsHead}>
            <h2 className={cx(s.h2, s.rise)}>Find a partner for HYROX, Yoddha and Devils Circuit.</h2>
            <p className={cx(s.script, s.rise)}>Find your pair</p>
          </div>
          <div className={s.doorGrid}>
            <article>
              <img src={`${IMG}/shoe-hands.jpg`} alt="Hands tying an orange running shoe" loading="lazy" />
              <div><h3 className={s.h4}>Hybrid</h3><p>Race partners</p></div>
              <Link className={s.btn} href="/hybrid">See races</Link>
            </article>
            <article>
              <img src={`${IMG}/shoe-back.jpg`} alt="An orange running shoe pushing off the road" loading="lazy" />
              <div><h3 className={s.display}>Connect</h3><p className={s.h4}>Find a running buddy.<br />Verified members, 18+.</p></div>
              <Link className={s.btn} href="/connect">Meet people</Link>
            </article>
          </div>
          <ul className={s.races}>
            {races.map((race) => <li key={race.name}><p>{race.date}</p><h3>{race.name}</h3><p>{race.place}</p></li>)}
          </ul>
        </section>

        <section id="gallery">
          <div className={cx(s.pad, s.headRow)}>
            <h2 className={cx(s.h1, s.rise)}>Gallery</h2>
            <a className={s.btn} href={INSTAGRAM} target="_blank" rel="noopener noreferrer">Watch the full reel</a>
          </div>
          <div className={s.wall}>
            {wall.map((shot) => (
              <figure key={shot.file} className={cx(shot.shape === 'tall' && s.tall, shot.shape === 'wide' && s.wide)}>
                {shot.video
                  ? <video data-clip muted loop playsInline preload="none" poster={`${IMG}/${shot.file}.jpg`} src={`${IMG}/${shot.file}.mp4`} aria-label={shot.alt} />
                  : <img src={`${IMG}/${shot.file}.jpg`} alt={shot.alt} loading="lazy" />}
              </figure>
            ))}
          </div>
        </section>
        <ul className={s.posts} id="instagram">
          {posts.map((post) => (
            <li key={post.path}><a href={`https://www.instagram.com/${post.path}/`} target="_blank" rel="noopener noreferrer"><span>{post.label}</span><span aria-hidden="true">↗</span></a></li>
          ))}
        </ul>

        <section className={cx(s.pad, s.know)} id="rules">
          <div>
            <h2 className={cx(s.h1, s.rise)}>Good<br />to know</h2>
            <h3 className={s.h4}>Club rules</h3>
            <ol className={s.rules}>{rules.map((rule) => <li key={rule}>{rule}</li>)}</ol>
          </div>
          <div>{faqs.map((faq, i) => <details key={faq.q} open={i === 0}><summary>{faq.q}</summary><p>{faq.a}</p></details>)}</div>
        </section>
      </main>

      <footer className={s.footer}>
        <div className={s.closing}>
          <img src={`${IMG}/red-fountain-night.jpg`} alt="" loading="lazy" />
          <h2 className={s.display}><span>See you</span> <span>Sunday?</span></h2>
          <JoinButton className={s.btn} join={join} />
        </div>
        <div className={s.footRow}>
          <p>Sunday runs across Delhi. Started by Ankit.</p>
          <nav aria-label="Footer">
            <a href={INSTAGRAM} target="_blank" rel="noopener noreferrer">Instagram @thechaseeclub</a>
            <a href={WHATSAPP} target="_blank" rel="noopener noreferrer">WhatsApp group</a>
            <Link href="/events?view=past">Past runs</Link>
            <Link href="/partner">Partner with us</Link>
            <Link href="/privacy">Privacy</Link>
            <Link href="/terms">Terms</Link>
          </nav>
        </div>
      </footer>
    </div>
  );
}
