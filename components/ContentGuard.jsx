'use client';

import { useEffect } from 'react';
import { usePathname } from 'next/navigation';

// A deterrent, not a lock: on the public pages it turns off right-click,
// text selection/copy, image dragging and the save / view-source / print /
// devtools shortcuts. A determined person can still get at anything their
// browser was sent — which is why the real protection is on the server
// (locked run details and game links are never sent to unapproved people).
// Form fields keep working normally, and the admin panel is left alone so
// Club Admin can copy phone numbers and emails.
export default function ContentGuard() {
  const pathname = usePathname();
  const active = !pathname?.startsWith('/admin');

  useEffect(() => {
    if (!active) return undefined;

    const isField = (el) => el instanceof Element && Boolean(el.closest('input, textarea, select, [contenteditable="true"]'));
    const block = (e) => { if (!isField(e.target)) e.preventDefault(); };
    const blockDrag = (e) => { if (e.target instanceof Element && e.target.closest('img, video, a')) e.preventDefault(); };
    const onKey = (e) => {
      const k = (e.key || '').toLowerCase();
      const mod = e.ctrlKey || e.metaKey;
      const blocked =
        k === 'f12' ||
        (mod && ['s', 'u', 'p'].includes(k)) ||
        (mod && e.shiftKey && ['i', 'j', 'c'].includes(k)) ||
        (mod && ['c', 'x', 'a'].includes(k) && !isField(e.target));
      if (blocked) e.preventDefault();
    };

    document.body.classList.add('guarded');
    document.addEventListener('contextmenu', block);
    document.addEventListener('copy', block);
    document.addEventListener('cut', block);
    document.addEventListener('dragstart', blockDrag);
    document.addEventListener('keydown', onKey);
    return () => {
      document.body.classList.remove('guarded');
      document.removeEventListener('contextmenu', block);
      document.removeEventListener('copy', block);
      document.removeEventListener('cut', block);
      document.removeEventListener('dragstart', blockDrag);
      document.removeEventListener('keydown', onKey);
    };
  }, [active]);

  return null;
}
