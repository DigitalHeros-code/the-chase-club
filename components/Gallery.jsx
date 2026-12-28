'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Play, X } from 'lucide-react';

// Short silent loops from the club's own shoots (public/assets/gallery/).
// Tapping a tile opens the same moment full size (`<id>-full.mp4`).
const CLIPS = [
  { id: 'run', caption: 'Sunday run' },
  { id: 'hunt', caption: 'Treasure hunt' },
  { id: 'tug', caption: 'Tug of war' },
  { id: 'sled', caption: 'Sled push' },
  { id: 'pushups', caption: 'Push-up challenge' },
  { id: 'cafe', caption: 'Café after the run' }
];
const REEL = '/assets/video/hero-club.mp4';

function ReelPlayer({ clip, onClose }) {
  const ref = useRef(null);

  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [onClose]);

  const onLoaded = () => {
    const v = ref.current;
    if (!v) return;
    v.play().catch(() => {});
  };

  return createPortal(
    <div className="tc-reel-overlay" onClick={onClose} role="dialog" aria-modal="true" aria-label="Club reel">
      <button type="button" className="tc-reel-close" onClick={onClose} aria-label="Close video">
        <X size={22} />
      </button>
      <video
        ref={ref}
        className="tc-reel-video"
        src={clip ? `/assets/gallery/${clip}-full.mp4` : REEL}
        controls
        loop={Boolean(clip)}
        playsInline
        autoPlay
        onLoadedMetadata={onLoaded}
        onClick={(e) => e.stopPropagation()}
      />
    </div>,
    document.body
  );
}

export default function Gallery() {
  const gridRef = useRef(null);
  // null: closed. '': the full reel. Otherwise a clip's id.
  const [playing, setPlaying] = useState(null);
  const closeReel = useCallback(() => setPlaying(null), []);

  // Tiles only play while on screen (and not at all with reduced motion),
  // so phones don't decode six videos at once.
  useEffect(() => {
    const grid = gridRef.current;
    if (!grid) return undefined;
    const videos = [...grid.querySelectorAll('video')];
    const still = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (still || typeof IntersectionObserver === 'undefined') return undefined;
    const io = new IntersectionObserver((entries) => {
      entries.forEach(({ target, isIntersecting }) => {
        if (isIntersecting) target.play().catch(() => {});
        else target.pause();
      });
    }, { threshold: 0.35 });
    videos.forEach((v) => io.observe(v));
    return () => io.disconnect();
  }, []);

  return (
    <>
      <ul className="tc-clips" ref={gridRef}>
        {CLIPS.map(({ id, caption }) => (
          <li key={id}>
            <button type="button" className="tc-clip zoom" onClick={() => setPlaying(id)} aria-label={`Play: ${caption}`}>
              <video
                src={`/assets/gallery/${id}.mp4`}
                poster={`/assets/gallery/${id}.jpg`}
                muted
                loop
                playsInline
                preload="none"
                aria-hidden="true"
                tabIndex={-1}
              />
              <span className="tc-clip-caption">{caption}</span>
            </button>
          </li>
        ))}
      </ul>

      <button type="button" className="tc-link tc-reel-btn" onClick={() => setPlaying('')}>
        <Play size={14} /> Watch the full reel
      </button>

      {playing !== null && <ReelPlayer clip={playing} onClose={closeReel} />}
    </>
  );
}
