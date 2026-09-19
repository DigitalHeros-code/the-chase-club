'use client';

import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { useAuth } from './AuthContext';
import { useLiveSync } from './LiveSyncContext';

const EventContext = createContext();

const initialDefaultEvents = [
  {
    id: 'evt-1',
    title: 'Sunday Long Run — Lodhi Garden Loop',
    dateDay: '21',
    dateMonth: 'Sep',
    time: 'Sun, 5:45 AM',
    location: 'Lodhi Garden Gate 2, Delhi',
    distance: '10K & 5K',
    category: 'Sunday Long Run',
    status: 'upcoming',
    pacers: ['4:45/km', '5:30/km', '6:15/km', '7:00 Run-Walk'],
    description: 'Delhi’s flagship morning community loop with pacers and hydration bag drop.'
  },
  {
    id: 'evt-2',
    title: 'Track Tuesdays — Speed & VO2 Max Intervals',
    dateDay: '24',
    dateMonth: 'Sep',
    time: 'Tue, 6:00 AM',
    location: 'Yamuna Sports Complex',
    distance: 'Intervals (400m–1600m)',
    category: 'Track & Intervals',
    status: 'upcoming',
    pacers: ['A-Pack: 6x800m', 'B-Pack: 8x400m', 'Intro Track'],
    description: 'Interval ladders under morning lights. Cadence drills, hip mobility, and coached splits.'
  },
  {
    id: 'evt-3',
    title: 'The Chase 10K — Season Opener Race',
    dateDay: '12',
    dateMonth: 'Oct',
    time: 'Sun, 6:00 AM',
    location: 'India Gate Circuit, Kartavya Path',
    distance: '10K Official',
    category: 'Official Race',
    status: 'upcoming',
    pacers: ['RFID Chip Timed', 'Finisher Medals', 'Post-Race Brunch'],
    description: 'Official timed road race with finisher medals, recovery brunch, and timing certificates.'
  },
  {
    id: 'evt-4',
    title: 'Sunrise Recovery & Guided Mobility Flow',
    dateDay: '15',
    dateMonth: 'Oct',
    time: 'Wed, 6:15 AM',
    location: 'Nehru Park Chanakyapuri',
    distance: '5K Easy Shakeout',
    category: 'Recovery & Mobility',
    status: 'ongoing',
    pacers: ['Conversational Zone 2', 'Guided Hip Mobility', 'All Levels'],
    description: 'Easy conversational 5K shakeout followed by 25-minute runner mobility flow.'
  }
];

export function EventProvider({ children }) {
  const { user } = useAuth();
  const liveEvent = useLiveSync();
  const [events, setEvents] = useState([]);
  const [registrations, setRegistrations] = useState([]);
  const [isLoaded, setIsLoaded] = useState(false);
  // Next run is unset (null) until an admin explicitly configures it — never a fabricated default.
  const [nextRun, setNextRun] = useState({ dateTimeISO: null, location: '' });

  const isApproved = user?.status === 'approved';

  // Events are re-fetched whenever sign-in/approval state changes. Unapproved
  // viewers are never sent full event details — the server itself only
  // returns a theme name for them — so there is nothing sensitive cached
  // client-side either.
  const loadEvents = useCallback(async (email) => {
    try {
      const res = await fetch(`/api/events${email ? `?email=${encodeURIComponent(email)}` : ''}`);
      if (res.ok) {
        const data = await res.json();
        setEvents(data.events || []);
      }
    } catch (err) {
      setEvents([]);
    }
  }, []);

  useEffect(() => {
    loadEvents(user?.email);
  }, [user?.email, isApproved, loadEvents]);

  const loadRegistrations = useCallback(async () => {
    try {
      const regRes = await fetch('/api/registrations');
      if (regRes.ok) {
        const regData = await regRes.json();
        if (regData.registrations) {
          setRegistrations(regData.registrations);
          localStorage.setItem('chase_event_registrations', JSON.stringify(regData.registrations));
        }
      }
    } catch (err) {
      const localReg = localStorage.getItem('chase_event_registrations');
      if (localReg) setRegistrations(JSON.parse(localReg));
    }
  }, []);

  const loadSettings = useCallback(async () => {
    try {
      const settingsRes = await fetch('/api/settings');
      if (settingsRes.ok) {
        const settingsData = await settingsRes.json();
        if (settingsData.settings?.nextRun) {
          setNextRun(settingsData.settings.nextRun);
          localStorage.setItem('chase_next_run', JSON.stringify(settingsData.settings.nextRun));
        }
      }
    } catch (err) {
      const localNextRun = localStorage.getItem('chase_next_run');
      if (localNextRun) setNextRun(JSON.parse(localNextRun));
    }
  }, []);

  // Live-pushed updates: an admin action instantly re-fetches just the
  // affected slice for every connected tab — no polling.
  useEffect(() => {
    if (!liveEvent) return;
    if (liveEvent.type === 'events') loadEvents(user?.email);
    if (liveEvent.type === 'settings') loadSettings();
    if (liveEvent.type === 'registrations') loadRegistrations();
  }, [liveEvent, loadEvents, loadSettings, loadRegistrations, user?.email]);

  // Sync registrations + next-run settings on mount
  useEffect(() => {
    async function loadData() {
      await loadRegistrations();
      await loadSettings();
      setIsLoaded(true);
    }

    loadData();
  }, [loadRegistrations, loadSettings]);

  const updateNextRun = async (nextRunData) => {
    const payload = {
      dateTimeISO: nextRunData.dateTimeISO || null,
      location: nextRunData.location || ''
    };
    setNextRun(payload);
    localStorage.setItem('chase_next_run', JSON.stringify(payload));

    try {
      await fetch('/api/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ nextRun: payload })
      });
    } catch (e) {
      console.warn('Sync next run to server failed:', e);
    }
  };

  const clearNextRun = async () => {
    const payload = { dateTimeISO: null, location: '' };
    setNextRun(payload);
    localStorage.setItem('chase_next_run', JSON.stringify(payload));

    try {
      await fetch('/api/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'clear_next_run' })
      });
    } catch (e) {
      console.warn('Sync clear next run to server failed:', e);
    }
  };

  const addEvent = async (newEvent) => {
    const eventWithId = {
      ...newEvent,
      id: 'evt-' + Date.now(),
      status: newEvent.status || 'upcoming'
    };
    
    // Update local state immediately
    const updated = [eventWithId, ...events];
    setEvents(updated);

    // Post to shared server-side API so all other users/devices receive it
    try {
      await fetch('/api/events', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(eventWithId)
      });
    } catch (e) {
      console.warn('Sync to server failed:', e);
    }

    return eventWithId;
  };

  const removeEvent = async (id) => {
    const updated = events.filter(e => e.id !== id);
    setEvents(updated);

    try {
      await fetch(`/api/events?id=${encodeURIComponent(id)}`, {
        method: 'DELETE'
      });
    } catch (e) {
      console.warn('Sync delete to server failed:', e);
    }
  };

  const removeAllEvents = async () => {
    setEvents([]);

    try {
      await fetch('/api/events', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'clear_all' })
      });
    } catch (e) {
      console.warn('Sync clear all to server failed:', e);
    }
  };

  const resetDefaultEvents = async () => {
    setEvents(initialDefaultEvents);
    try {
      await fetch('/api/events', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'reset' })
      });
    } catch (e) {
      console.warn('Sync reset to server failed:', e);
    }
  };

  const registerForEvent = async (registrationData) => {
    const newReg = {
      id: 'reg-' + Date.now(),
      ...registrationData,
      registeredAt: new Date().toISOString()
    };
    const updated = [newReg, ...registrations];
    setRegistrations(updated);
    localStorage.setItem('chase_event_registrations', JSON.stringify(updated));

    try {
      await fetch('/api/registrations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newReg)
      });
    } catch (e) {
      console.warn('Sync registration to server failed:', e);
    }

    return newReg;
  };

  return (
    <EventContext.Provider value={{
      events,
      registrations,
      isLoaded,
      addEvent,
      removeEvent,
      removeAllEvents,
      resetDefaultEvents,
      registerForEvent,
      nextRun,
      updateNextRun,
      clearNextRun
    }}>
      {children}
    </EventContext.Provider>
  );
}

export function useEvents() {
  return useContext(EventContext);
}
