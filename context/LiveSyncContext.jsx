'use client';

import React, { createContext, useContext, useEffect, useState } from 'react';

const LiveSyncContext = createContext(null);

// One shared SSE connection per tab. Any admin change (events, approvals,
// next-run, RSVPs) pushes a { type, ts } message here instantly; consumers
// (AuthContext, EventContext) watch this value and refetch their own data —
// no polling, no full page reload.
export function LiveSyncProvider({ children }) {
  const [event, setEvent] = useState(null);

  useEffect(() => {
    let source;
    let retryTimer;

    function connect() {
      source = new EventSource('/api/live');

      source.onmessage = (e) => {
        if (!e.data) return;
        try {
          const payload = JSON.parse(e.data);
          setEvent({ ...payload, ts: Date.now() });
        } catch (err) {
          // ignore malformed frames
        }
      };

      source.onerror = () => {
        source.close();
        retryTimer = setTimeout(connect, 3000);
      };
    }

    connect();

    return () => {
      if (source) source.close();
      if (retryTimer) clearTimeout(retryTimer);
    };
  }, []);

  return <LiveSyncContext.Provider value={event}>{children}</LiveSyncContext.Provider>;
}

export function useLiveSync() {
  return useContext(LiveSyncContext);
}
