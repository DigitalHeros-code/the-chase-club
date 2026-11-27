'use client';

import React, { useEffect, useRef, useState } from 'react';

// A sticky row of section links for the admin portal. Tapping one glides to
// that section; while you scroll, the section you are reading is marked in
// gold. Counts only show when there is something to count.
export default function AdminJumpBar({ items }) {
  const [active, setActive] = useState(items[0]?.id);
  const barRef = useRef(null);
  // While a tapped jump is gliding, keep its link marked instead of
  // following every section the page passes on the way.
  const lockUntil = useRef(0);
  const ids = items.map((i) => i.id).join('|');

  useEffect(() => {
    let raf = 0;
    const update = () => {
      raf = 0;
      if (Date.now() < lockUntil.current) return;
      const bar = barRef.current;
      const line = (bar ? bar.getBoundingClientRect().bottom : 120) + 24;
      let current = items[0]?.id;
      items.forEach(({ id }) => {
        const el = document.getElementById(id);
        if (el && el.getBoundingClientRect().top <= line) current = id;
      });
      // at the very bottom, the last section counts as read
      if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4) {
        const last = [...items].reverse().find(({ id }) => document.getElementById(id));
        if (last) current = last.id;
      }
      setActive(current);
    };
    const onScroll = () => { if (!raf) raf = requestAnimationFrame(update); };
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      if (raf) cancelAnimationFrame(raf);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ids]);

  // Keep the marked link in view inside the row. It moves instantly, and
  // only when it has to: touching another scroller while the page glides
  // makes Chrome stop the page scroll halfway.
  const centerLink = (id) => {
    const btn = barRef.current?.querySelector(`[data-jump="${id}"]`);
    if (!btn) return;
    const row = btn.parentElement;
    const left = Math.max(0, Math.min(row.scrollWidth - row.clientWidth, btn.offsetLeft - row.clientWidth / 2 + btn.clientWidth / 2));
    if (Math.abs(row.scrollLeft - left) > 1) row.scrollLeft = left;
  };
  useEffect(() => {
    if (Date.now() >= lockUntil.current) centerLink(active);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active]);

  const go = (id) => {
    const el = document.getElementById(id);
    if (!el) return;
    // Where the bar will sit once it sticks: under the site header.
    const headerBottom = document.querySelector('.tc-header')?.getBoundingClientRect().bottom || 64;
    const offset = headerBottom + (barRef.current?.offsetHeight || 48) + 12;
    centerLink(id);
    lockUntil.current = Date.now() + 1200;
    window.scrollTo({ top: window.scrollY + el.getBoundingClientRect().top - offset, behavior: 'smooth' });
    setActive(id);
  };

  return (
    <nav className="admin-jump" ref={barRef} aria-label="Admin sections">
      <div className="admin-jump-row">
        {items.map(({ id, label, count, alert }) => (
          <button
            key={id}
            type="button"
            data-jump={id}
            className={`admin-jump-link ${active === id ? 'on' : ''}`}
            aria-current={active === id ? 'true' : undefined}
            onClick={() => go(id)}
          >
            {label}
            {count > 0 && <span className={`admin-jump-count ${alert ? 'alert' : ''}`}>{count}</span>}
          </button>
        ))}
      </div>
    </nav>
  );
}
