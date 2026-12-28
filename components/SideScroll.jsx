'use client';

import React, { useRef, useState, useEffect, useCallback } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

// A row that scrolls sideways: swipe it on a phone, or use the arrows on a
// computer. The arrows hide when everything already fits.
export default function SideScroll({ as: Tag = 'div', label, className = '', children }) {
  const ref = useRef(null);
  const [edge, setEdge] = useState({ start: true, end: true });

  const measure = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    const start = el.scrollLeft <= 4;
    const end = el.scrollLeft + el.clientWidth >= el.scrollWidth - 4;
    setEdge((old) => (old.start === start && old.end === end ? old : { start, end }));
  }, []);

  useEffect(() => {
    measure();
    const watch = new ResizeObserver(measure);
    if (ref.current) watch.observe(ref.current);
    return () => watch.disconnect();
  }, [measure, children]);

  const move = (way) => {
    const el = ref.current;
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    el?.scrollBy({ left: way * el.clientWidth * 0.8, behavior: calm ? 'auto' : 'smooth' });
  };

  return (
    <div className="side" role="group" aria-label={label}>
      {!(edge.start && edge.end) && (
        <div className="side-arrows container">
          <button type="button" className="side-arrow" onClick={() => move(-1)} disabled={edge.start} aria-label={`${label}: back`}><ChevronLeft size={20} /></button>
          <button type="button" className="side-arrow" onClick={() => move(1)} disabled={edge.end} aria-label={`${label}: more`}><ChevronRight size={20} /></button>
        </div>
      )}
      <Tag className={`side-row ${className}`} ref={ref} onScroll={measure} tabIndex={0} aria-label={label}>{children}</Tag>
    </div>
  );
}
