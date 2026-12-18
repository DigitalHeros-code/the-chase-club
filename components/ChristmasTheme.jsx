'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Music, Snowflake } from 'lucide-react';
import { isChristmasSeason } from '../lib/festive';

// Christmas layer for the whole site (lib/festive.js decides the dates):
// falling snow on a canvas that never takes taps, and a carols button.
// The music is Jingle Bells (public domain, 1857) played by the browser's
// own synthesiser, so there is no audio file to download. Browsers only
// allow sound after a tap, so it is off until the visitor turns it on; if
// they turned it on before, it comes back on their first tap.

const MUSIC_KEY = 'tcc_xmas_music';
const SNOW_KEY = 'tcc_xmas_snow';

// ---------- snow ----------
function startSnow(canvas) {
  const ctx = canvas.getContext('2d');
  let w = 0;
  let h = 0;
  let flakes = [];
  let raf = 0;
  let last = performance.now();
  const dpr = Math.min(window.devicePixelRatio || 1, 2);

  const makeFlake = (anywhere) => ({
    x: Math.random() * w,
    y: anywhere ? Math.random() * h : -10,
    r: 1 + Math.random() * 2.6,
    vy: 22 + Math.random() * 38,
    sway: 10 + Math.random() * 22,
    phase: Math.random() * Math.PI * 2,
    spin: 0.4 + Math.random() * 1.1
  });

  const resize = () => {
    w = window.innerWidth;
    h = window.innerHeight;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const want = Math.round(Math.min(110, Math.max(36, w / 11)));
    while (flakes.length < want) flakes.push(makeFlake(true));
    flakes.length = want;
  };

  const frame = (t) => {
    const dt = Math.min(0.05, (t - last) / 1000);
    last = t;
    // White snow vanishes on the white theme, so it turns ice blue there.
    const dark = document.documentElement.dataset.theme === 'dark';
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = dark ? 'rgba(255,255,255,0.85)' : 'rgba(126,160,200,0.55)';
    ctx.beginPath();
    for (const f of flakes) {
      f.phase += f.spin * dt;
      f.y += f.vy * dt;
      const x = f.x + Math.sin(f.phase) * f.sway;
      if (f.y > h + 10) Object.assign(f, makeFlake(false));
      ctx.moveTo(x + f.r, f.y);
      ctx.arc(x, f.y, f.r, 0, Math.PI * 2);
    }
    ctx.fill();
    raf = requestAnimationFrame(frame);
  };

  const onVisible = () => {
    cancelAnimationFrame(raf);
    if (!document.hidden) {
      last = performance.now();
      raf = requestAnimationFrame(frame);
    }
  };

  resize();
  window.addEventListener('resize', resize);
  document.addEventListener('visibilitychange', onVisible);
  raf = requestAnimationFrame(frame);
  return () => {
    cancelAnimationFrame(raf);
    window.removeEventListener('resize', resize);
    document.removeEventListener('visibilitychange', onVisible);
    ctx.clearRect(0, 0, w, h);
  };
}

// ---------- music ----------
const N = { C4: 261.63, D4: 293.66, E4: 329.63, F4: 349.23, G4: 392.0 };
// Jingle Bells, just the chorus everyone knows, twice, then it loops.
// One row per bar of 4 beats: [note, beats].
const BARS = [
  // Jingle bells, jingle bells, jingle all the way,
  [['E4', 1], ['E4', 1], ['E4', 2]], [['E4', 1], ['E4', 1], ['E4', 2]],
  [['E4', 1], ['G4', 1], ['C4', 1.5], ['D4', 0.5]], [['E4', 4]],
  // oh what fun it is to ride in a one-horse open sleigh, hey!
  [['F4', 1], ['F4', 1], ['F4', 1.5], ['F4', 0.5]], [['F4', 1], ['E4', 1], ['E4', 1], ['E4', 0.5], ['E4', 0.5]],
  [['E4', 1], ['D4', 1], ['D4', 1], ['E4', 1]], [['D4', 2], ['G4', 2]],
  // Jingle bells, jingle bells, jingle all the way,
  [['E4', 1], ['E4', 1], ['E4', 2]], [['E4', 1], ['E4', 1], ['E4', 2]],
  [['E4', 1], ['G4', 1], ['C4', 1.5], ['D4', 0.5]], [['E4', 4]],
  // oh what fun it is to ride in a one-horse open sleigh.
  [['F4', 1], ['F4', 1], ['F4', 1.5], ['F4', 0.5]], [['F4', 1], ['E4', 1], ['E4', 1], ['E4', 0.5], ['E4', 0.5]],
  [['G4', 1], ['G4', 1], ['F4', 1], ['D4', 1]], [['C4', 4]]
];
// One quiet bass note per half bar under each melody bar.
const BASS = [
  'C', 'C', 'C', 'C', 'F', 'C', 'D', 'G', 'C', 'C', 'C', 'C', 'F', 'C', 'G', 'C'
];
const BASS_HZ = { C: 130.81, D: 146.83, F: 174.61, G: 98.0 };
const BPM = 160;
const LOOP_BEATS = BARS.length * 4 + 4; // the chorus twice, then a short breath

function makeCarols() {
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return null;
  const ac = new Ctx();
  const master = ac.createGain();
  master.gain.value = 0;
  master.connect(ac.destination);

  // A second of white noise for the sleigh bells.
  const noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
  const data = noise.getChannelData(0);
  for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;

  const bell = (hz, t, len, vol) => {
    const g = ac.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    g.connect(master);
    [[1, 1], [2, 0.22], [3, 0.06]].forEach(([mul, amp]) => {
      const o = ac.createOscillator();
      const og = ac.createGain();
      o.type = 'sine';
      o.frequency.value = hz * mul;
      og.gain.value = amp;
      o.connect(og);
      og.connect(g);
      o.start(t);
      o.stop(t + len + 0.05);
    });
  };

  const bass = (hz, t, len) => {
    const o = ac.createOscillator();
    const g = ac.createGain();
    o.type = 'triangle';
    o.frequency.value = hz;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.07, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    o.connect(g);
    g.connect(master);
    o.start(t);
    o.stop(t + len + 0.05);
  };

  const jingle = (t, vol) => {
    const src = ac.createBufferSource();
    src.buffer = noise;
    src.playbackRate.value = 0.9 + Math.random() * 0.2;
    const hp = ac.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 7000;
    const g = ac.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.12);
    src.connect(hp);
    hp.connect(g);
    g.connect(master);
    src.start(t, Math.random() * 0.8, 0.15);
  };

  // Build the loop as [beat, kind, value, beats] and schedule ahead.
  const events = [];
  let beat = 0;
  for (const bar of BARS) {
    for (const [note, len] of bar) {
      events.push([beat, 'bell', N[note] * 2, len]);
      beat += len;
    }
  }
  BASS.forEach((root, bar) => {
    events.push([bar * 4, 'bass', BASS_HZ[root], 1.8]);
    events.push([bar * 4 + 2, 'bass', BASS_HZ[root] * 1.5, 1.8]);
  });
  // Soft sleigh bells on beats 2 and 4.
  for (let b = 1; b < BARS.length * 4; b += 2) events.push([b, 'jingle', 0.035, 0]);
  events.sort((a, b) => a[0] - b[0]);

  const spb = 60 / BPM;
  let loopStart = 0;
  let idx = 0;
  let timer = 0;

  const pump = () => {
    const until = ac.currentTime + 0.3;
    for (;;) {
      if (idx >= events.length) {
        idx = 0;
        loopStart += LOOP_BEATS * spb;
      }
      const [b, kind, val, len] = events[idx];
      const t = loopStart + b * spb;
      if (t > until) break;
      if (t >= ac.currentTime - 0.02) {
        if (kind === 'bell') bell(val, t, Math.max(0.35, len * spb * 1.15), 0.3);
        else if (kind === 'bass') bass(val, t, len * spb);
        else jingle(t, val);
      }
      idx += 1;
    }
  };

  return {
    async play() {
      if (ac.state !== 'running') await ac.resume();
      master.gain.cancelScheduledValues(ac.currentTime);
      master.gain.setTargetAtTime(0.55, ac.currentTime, 0.3);
      if (!timer) {
        loopStart = ac.currentTime + 0.1;
        idx = 0;
        timer = window.setInterval(pump, 100);
        pump();
      }
    },
    stop() {
      master.gain.cancelScheduledValues(ac.currentTime);
      master.gain.setTargetAtTime(0, ac.currentTime, 0.15);
      window.clearInterval(timer);
      timer = 0;
      window.setTimeout(() => { if (!timer) ac.suspend(); }, 600);
    },
    close() {
      window.clearInterval(timer);
      ac.close();
    }
  };
}

export default function ChristmasTheme() {
  const [season, setSeason] = useState(false);
  const [snow, setSnow] = useState(true);
  const [music, setMusic] = useState(false);
  const canvasRef = useRef(null);
  const carolsRef = useRef(null);

  useEffect(() => {
    const on = isChristmasSeason();
    setSeason(on);
    // Lets the stylesheet put the Santa hat on the wordmark.
    document.documentElement.classList.toggle('xmas', on);
    try {
      if (localStorage.getItem(SNOW_KEY) === 'off') setSnow(false);
    } catch {}
  }, []);

  const reduceMotion = typeof window !== 'undefined'
    && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

  useEffect(() => {
    if (!season || !snow || reduceMotion || !canvasRef.current) return undefined;
    return startSnow(canvasRef.current);
  }, [season, snow, reduceMotion]);

  // Visitors who turned the carols on before get them back on their first tap.
  useEffect(() => {
    if (!season) return undefined;
    let wanted = false;
    try { wanted = localStorage.getItem(MUSIC_KEY) === 'on'; } catch {}
    if (!wanted) return undefined;
    const onFirst = (e) => {
      if (e.target?.closest?.('.tc-xmas-controls')) return;
      setMusicOn(true);
    };
    window.addEventListener('pointerdown', onFirst, { once: true });
    return () => window.removeEventListener('pointerdown', onFirst);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [season]);

  useEffect(() => () => carolsRef.current?.close(), []);

  function setMusicOn(on) {
    if (on) {
      if (!carolsRef.current) carolsRef.current = makeCarols();
      if (!carolsRef.current) return;
      carolsRef.current.play().catch(() => setMusic(false));
    } else {
      carolsRef.current?.stop();
    }
    setMusic(on);
    try { localStorage.setItem(MUSIC_KEY, on ? 'on' : 'off'); } catch {}
  }

  function toggleSnow() {
    const next = !snow;
    setSnow(next);
    try { localStorage.setItem(SNOW_KEY, next ? 'on' : 'off'); } catch {}
  }

  if (!season) return null;
  return (
    <>
      {snow && !reduceMotion && <canvas ref={canvasRef} className="tc-snow" aria-hidden="true" />}
      <div className="tc-xmas-controls">
        <button
          type="button"
          className={`tc-xmas-btn${music ? ' on' : ''}`}
          onClick={() => setMusicOn(!music)}
          aria-pressed={music}
          aria-label={music ? 'Stop Christmas music' : 'Play Christmas music'}
        >
          <Music size={16} />
          <span>{music ? 'Carols on' : 'Play carols'}</span>
          {music && <span className="tc-xmas-eq" aria-hidden="true"><i /><i /><i /></span>}
        </button>
        {!reduceMotion && (
          <button
            type="button"
            className={`tc-xmas-btn icon${snow ? ' on' : ''}`}
            onClick={toggleSnow}
            aria-pressed={snow}
            aria-label={snow ? 'Stop the snow' : 'Let it snow'}
            title={snow ? 'Stop the snow' : 'Let it snow'}
          >
            <Snowflake size={16} />
          </button>
        )}
      </div>
    </>
  );
}

// String of twinkling lights hung under the header.
export function ChristmasLights() {
  const [season, setSeason] = useState(false);
  useEffect(() => setSeason(isChristmasSeason()), []);
  if (!season) return null;
  return (
    <div className="tc-lights" aria-hidden="true">
      {Array.from({ length: 36 }, (_, i) => <i key={i} />)}
    </div>
  );
}

