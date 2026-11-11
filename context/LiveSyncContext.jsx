'use client';

import React, { createContext, useContext, useEffect, useRef, useState } from 'react';

const LiveSyncContext = createContext(null);
const POLL_MS = 4000;

// Vercel serverless functions are stateless and multi-instance, so a
// long-lived SSE push from one instance can never reach a browser tab
// whose connection landed on another instance. Polling a cheap version
// endpoint works identically in dev and in production: any admin change
// (events, approvals, next-run, RSVPs) bumps a counter server-side, and
// every tab notices within one poll interval and refetches just that slice.
export function LiveSyncProvider({ children }) {
  const [event, setEvent] = useState(null);
  const versionsRef = useRef(null);

  useEffect(() => {
    let cancelled = false;
    let timer;

    async function poll() {
      try {
        const res = await fetch('/api/live', { cache: 'no-store' });
        const data = await res.json();
        if (!cancelled && data.success) {
          const next = data.versions;
          const prev = versionsRef.current;
          if (prev) {
            const changed = Object.keys(next).filter((key) => next[key] !== prev[key]);
            if (changed.length > 0) setEvent({ types: changed, ts: Date.now() });
          }
          versionsRef.current = next;
        }
      } catch (err) {
        // silent — retried on the next tick
      } finally {
        if (!cancelled) timer = setTimeout(poll, POLL_MS);
      }
    }

    poll();

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, []);

  return <LiveSyncContext.Provider value={event}>{children}</LiveSyncContext.Provider>;
}

export function useLiveSync() {
  return useContext(LiveSyncContext);
}
