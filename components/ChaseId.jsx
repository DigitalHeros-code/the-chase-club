'use client';

import React from 'react';
import { useAuth } from '../context/AuthContext';

// The Chase ID as an object: the same card in Runs, Hybrid and Connect,
// coloured by whichever it is standing in (.cid in app/theme.css). A picture
// of the ID, not the ID itself: it shows only the member's own first name.
export default function ChaseId({ line = 'One ID for Hybrid and Connect' }) {
  const { user, isAdmin } = useAuth();
  const name = user && !isAdmin ? user.name?.trim().split(/\s+/)[0] : '';
  return (
    <div className="cid">
      <div className="cid-top"><span>The Chase Club</span></div>
      <div><b>{name || 'Chase ID'}</b><small>{line}</small></div>
    </div>
  );
}
