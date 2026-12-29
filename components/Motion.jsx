'use client';

// The site's movement, in one place. It lives in the root layout and works on
// attributes, so a page only has to mark what should move:
//   data-rise       fades up when it scrolls into view (--wait staggers it)
//   data-parallax   drifts a little as the page scrolls (value = strength)
//   data-magnetic   leans towards the mouse
//   data-count      counts up to the number it already shows
// How far and how fast is decided by the world the page belongs to (theme.css).
// With "reduce motion" switched on, nothing here moves.
import { useEffect } from 'react';

function countUp(el) {
  const text = el.textContent;
  const m = text.match(/^(\d+)(.*)$/);
  if (!m || Number(m[1]) < 5) return;
  const end = Number(m[1]);
  const node = el.firstChild;
  if (el.childNodes.length !== 1 || node.nodeType !== Node.TEXT_NODE) return;
  const t0 = performance.now();
  const tick = (now) => {
    const k = Math.min(1, (now - t0) / 600);
    node.nodeValue = k === 1 ? text : Math.round(end * (1 - (1 - k) ** 3)) + m[2];
    if (k < 1) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

export default function Motion() {
  useEffect(() => {
    const root = document.documentElement;
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let raf = 0;
    let last = window.scrollY;

    const onFrame = () => {
      raf = 0;
      const y = window.scrollY;
      root.toggleAttribute('data-top', y < 24);
      // the header steps aside on the way down and returns on the way up
      if (y !== last) root.toggleAttribute('data-chase-header-up', y > last && y > window.innerHeight * 0.4);
      last = y;
      if (still) return;
      document.querySelectorAll('[data-parallax]').forEach((el) => {
        const box = el.parentElement.getBoundingClientRect();
        if (box.bottom < 0 || box.top > window.innerHeight) return;
        const from = (box.top + box.height / 2 - window.innerHeight / 2) / window.innerHeight;
        el.style.transform = `translate3d(0, ${(-from * Number(el.dataset.parallax || 5)).toFixed(2)}%, 0)`;
      });
    };
    const onScroll = () => { if (!raf) raf = requestAnimationFrame(onFrame); };
    onFrame();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);

    let io;
    let mo;
    if (!still && 'IntersectionObserver' in window) {
      io = new IntersectionObserver((entries) => entries.forEach(({ target, isIntersecting }) => {
        if (!isIntersecting) return;
        io.unobserve(target);
        if (target.hasAttribute('data-rise')) target.classList.add('risen');
        if (target.hasAttribute('data-count')) countUp(target);
      }), { rootMargin: '0px 0px -7% 0px' });
      const seen = new WeakSet();
      const find = () => document.querySelectorAll('[data-rise], [data-count]').forEach((el) => {
        if (!seen.has(el)) { seen.add(el); io.observe(el); }
      });
      // What is already on screen stays put; only what is further down waits.
      document.querySelectorAll('[data-rise]').forEach((el) => {
        if (el.getBoundingClientRect().top < window.innerHeight) el.classList.add('risen');
      });
      find();
      root.classList.add('js-rise');
      // Pages and lists arrive later; look again when elements are added, and
      // move photos to their place on the new page.
      mo = new MutationObserver((list) => {
        if (list.some((m) => [...m.addedNodes].some((n) => n.nodeType === 1))) { find(); onScroll(); }
      });
      mo.observe(document.body, { childList: true, subtree: true });
    }

    let held = null;
    const letGo = () => { if (held) { held.style.transform = ''; held = null; } };
    const onMove = (e) => {
      const el = e.target instanceof Element ? e.target.closest('[data-magnetic]') : null;
      if (held && held !== el) letGo();
      if (!el || e.pointerType !== 'mouse') return;
      const b = el.getBoundingClientRect();
      held = el;
      el.style.transform = `translate(${((e.clientX - b.left) / b.width - 0.5) * 10}px, ${((e.clientY - b.top) / b.height - 0.5) * 8}px) scale(1.025)`;
    };
    if (!still) document.addEventListener('pointermove', onMove, { passive: true });

    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      document.removeEventListener('pointermove', onMove);
      cancelAnimationFrame(raf);
      io?.disconnect();
      mo?.disconnect();
      root.classList.remove('js-rise');
      root.removeAttribute('data-chase-header-up');
    };
  }, []);
  return null;
}
