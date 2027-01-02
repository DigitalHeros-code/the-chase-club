'use client';

import React, { useEffect, useRef, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { Sled } from './art';

// The move between the club side and Hybrid: a weight sled drags the screen
// to black on the way in, a plain wipe brings the club back on the way out.
// It lives in the root layout, so it survives the page change, and it listens
// for taps on any link instead of asking every link to know about it.
const HYBRID = '/hybrid';
const isHybrid = (path) => path === HYBRID || path.startsWith(`${HYBRID}/`);
const MAX_COVER_MS = 6000; // never leave the screen covered if a page is slow
const MAX_WAIT_MS = 1500; // how long the black screen may wait for the board to load

export default function HybridWipe() {
  const router = useRouter();
  const pathname = usePathname();
  const [dir, setDir] = useState(null); // null | 'in' | 'out'
  const ref = useRef(null);
  const target = useRef(null);
  const covered = useRef(false);

  useEffect(() => {
    const onClick = (e) => {
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = e.target instanceof Element && e.target.closest('a[href]');
      if (!a || a.target === '_blank' || a.hasAttribute('download')) return;
      const url = new URL(a.href, window.location.href);
      if (url.origin !== window.location.origin) return;
      const here = window.location.pathname;
      if (isHybrid(url.pathname) === isHybrid(here)) return;
      if (url.pathname === HYBRID) return; // its own opening does this (components/race/Board.jsx)
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      e.preventDefault(); // next/link then leaves the navigation to us
      if (target.current) return;
      target.current = url.pathname + url.search + url.hash;
      router.prefetch(target.current);
      setDir(isHybrid(url.pathname) ? 'in' : 'out');
    };
    document.addEventListener('click', onClick, true);
    return () => document.removeEventListener('click', onClick, true);
  }, [router]);

  const uncover = () => {
    if (!covered.current) return;
    covered.current = false;
    const done = () => { target.current = null; setDir(null); };
    const fade = ref.current?.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 260, fill: 'forwards' });
    if (fade) fade.finished.then(done, done);
    else done();
  };

  // Slide over, then go.
  useEffect(() => {
    if (!dir) return undefined;
    let timer;
    const frames = dir === 'in'
      ? [{ transform: 'translateX(calc(-100% - 460px))' }, { transform: 'translateX(-62%)', offset: 0.45 }, { transform: 'translateX(0)' }]
      : [{ transform: 'translateX(100%)' }, { transform: 'translateX(0)' }];
    const slide = ref.current.animate(frames, {
      duration: dir === 'in' ? 1050 : 320,
      easing: dir === 'in' ? 'cubic-bezier(.5,0,.3,1)' : 'ease-out',
      fill: 'forwards'
    });
    slide.finished.then(() => {
      covered.current = true;
      router.push(target.current);
      timer = setTimeout(uncover, MAX_COVER_MS);
    }, () => {});
    return () => { clearTimeout(timer); slide.cancel(); };
  }, [dir, router]);

  // The new page is in place. Going in, wait a moment for the board too, so the
  // sled reveals a finished page and not a loading line.
  useEffect(() => {
    if (!covered.current) return undefined;
    const started = Date.now();
    let timer;
    const check = () => {
      if (Date.now() - started < MAX_WAIT_MS && document.querySelector('.hy main[aria-busy="true"]')) timer = setTimeout(check, 50);
      else uncover();
    };
    check();
    return () => clearTimeout(timer);
  }, [pathname]);

  if (!dir) return null;
  return (
    <div ref={ref} className={`hy-wipe ${dir}`} aria-hidden="true">
      {dir === 'in' && <svg viewBox="0 0 262 214"><Sled /></svg>}
    </div>
  );
}
