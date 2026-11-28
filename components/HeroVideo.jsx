'use client';

import React from 'react';

export default function HeroVideo() {
  return (
    <div className="hero-media" aria-hidden="true">
      <video
        className="hero-media-video"
        src="/assets/video/hero-mobile.mp4"
        poster="/assets/video/hero-mobile-poster.jpg"
        autoPlay
        muted
        loop
        playsInline
        preload="metadata"
      />
      <div className="hero-media-scrim" />
    </div>
  );
}
