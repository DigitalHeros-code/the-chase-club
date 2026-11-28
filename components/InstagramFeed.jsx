'use client';

import React from 'react';
import { INSTAGRAM_POSTS } from '../lib/instagramPosts';

// Instagram's own post embeds (captions, photos, playable reels) in a
// sideways-scrolling strip. Frames load lazily as they scroll into view.
export default function InstagramFeed() {
  return (
    <ul className="tc-insta">
      {INSTAGRAM_POSTS.map(({ type, code }) => (
        <li key={code} className="tc-insta-card">
          <iframe
            src={`https://www.instagram.com/${type}/${code}/embed/captioned/`}
            title={`Instagram ${type === 'reel' ? 'reel' : 'post'} from The Chase Club`}
            loading="lazy"
            scrolling="no"
            allowFullScreen
          />
        </li>
      ))}
    </ul>
  );
}
