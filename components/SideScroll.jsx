'use client';

import React, { useRef, useState, useEffect, useCallback } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

// A row that scrolls sideways: swipe it on a phone, or use the arrows on a
// computer. The arrows hide when everything already fits.
// `pages`: only whole cards show, the arrows turn a full page, and a counter
// says where you are ("1–2 of 10"). The card width comes from CSS.
export default function SideScroll({ as: Tag = 'div', label, className = '', pages = false, children }) {
  const total = React.Children.count(children);
  const [seen, setSeen] = useState([1, 1]);
  const ref = useRef(null);
  const [edge, setEdge] = useState({ start: true, end: true });

  const measure = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    const start = el.scrollLeft <= 4;
    const end = el.scrollLeft + el.clientWidth >= el.scrollWidth - 4;
    setEdge((old) => (old.start === start && old.end === end ? old : { start, end }));
    const card = pages && el.firstElementChild;
    if (!card) return;
    const step = card.offsetWidth + (parseFloat(getComputedStyle(el).columnGap) || 0);
    const first = Math.round(el.scrollLeft / step) + 1;
    const last = Math.min(total, first + Math.max(1, Math.round(el.clientWidth / step)) - 1);
    setSeen((old) => (old[0] === first && old[1] === last ? old : [first, last]));
  }, [pages, total]);

  useEffect(() => {
    measure();
    const watch = new ResizeObserver(measure);
    if (ref.current) watch.observe(ref.current);
    return () => watch.disconnect();
  }, [measure, children]);

  const move = (way) => {
    const el = ref.current;
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    el?.scrollBy({ left: way * el.clientWidth * (pages ? 1 : 0.8), behavior: calm ? 'auto' : 'smooth' });
  };

  return (
    <div className={`side${pages ? ' side-pages' : ''}`} role="group" aria-label={label}>
      {!(edge.start && edge.end) && (
        <div className="side-arrows container">
          {pages && <p className="side-count" aria-live="polite">{seen[0] === seen[1] ? seen[0] : `${seen[0]}–${seen[1]}`} of {total}</p>}
          <button type="button" className="side-arrow" onClick={() => move(-1)} disabled={edge.start} aria-label={`${label}: back`}><ChevronLeft size={20} /></button>
          <button type="button" className="side-arrow" onClick={() => move(1)} disabled={edge.end} aria-label={`${label}: more`}><ChevronRight size={20} /></button>
        </div>
      )}
      <Tag className={`side-row ${className}`} ref={ref} onScroll={measure} tabIndex={0} aria-label={label}>{children}</Tag>
    </div>
  );
}
