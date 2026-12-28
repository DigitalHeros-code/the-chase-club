'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Play, X } from 'lucide-react';

// Short slow-motion loops cut from the club reel (public/assets/gallery/).
// `at` is where that scene starts in the full reel, so tapping a tile
// plays the reel, with sound, from that moment.
const CLIPS = [
  { id: 'group', caption: 'The crew', at: 14.9 },
  { id: 'warmup', caption: 'Dawn warm-up', at: 19.1 },
  { id: 'games', caption: 'Park games', at: 24.3 },
  { id: 'pushups', caption: 'Push-up challenge', at: 25.75 },
  { id: 'hunt', caption: 'Treasure hunt', at: 28.3 },
  { id: 'cafe', caption: 'Café after the run', at: 40.0 }
];
const REEL = '/assets/video/hero-club.mp4';

function ReelPlayer({ start, onClose }) {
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
    v.currentTime = start;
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
        src={REEL}
        controls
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
  const [playingAt, setPlayingAt] = useState(null);
  const closeReel = useCallback(() => setPlayingAt(null), []);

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
        {CLIPS.map(({ id, caption, at }) => (
          <li key={id}>
            <button type="button" className="tc-clip zoom" onClick={() => setPlayingAt(at)} aria-label={`Play: ${caption}`}>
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

      <button type="button" className="tc-link tc-reel-btn" onClick={() => setPlayingAt(0)}>
        <Play size={14} /> Watch the full reel
      </button>

      {playingAt !== null && <ReelPlayer start={playingAt} onClose={closeReel} />}
    </>
  );
}
