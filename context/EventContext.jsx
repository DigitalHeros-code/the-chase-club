'use client';

import React, { createContext, useContext, useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { useAuth } from './AuthContext';
import { useLiveSync } from './LiveSyncContext';
import { splitRuns, runStats, startISO, withDisplayFields } from '../lib/runs';

const EventContext = createContext();

// `initialEvents` is the public run list the server rendered the page with
// (app/layout.jsx), so runs are in the HTML before the browser fetches the
// list again for the signed-in person.
export function EventProvider({ children, initialEvents = [] }) {
  // `loading`: the saved sign-in isn't restored yet. Fetching before that asks as a
  // guest, and that reply could land after the signed-in one and replace it (an
  // admin then saw "0 approved" on every run).
  const { user, token, loading: authLoading, startSession } = useAuth();
  const eventsReq = useRef(0); // only the newest /api/events reply is applied
  const liveEvent = useLiveSync();
  const [events, setEvents] = useState(initialEvents);
  const [registrations, setRegistrations] = useState([]);
  const [isLoaded, setIsLoaded] = useState(false);
  // Next run is unset (null) until an admin explicitly configures it — never a fabricated default.
  const [nextRun, setNextRun] = useState({ dateTimeISO: null, location: '' });
  // Payment screen for the run registration form (UPI ID, payee, QR code).
  const [payment, setPayment] = useState(null);

  const isAdmin = user?.role === 'admin';
  const authHeader = token ? { Authorization: `Bearer ${token}` } : {};

  // Events are re-fetched whenever sign-in state or any join request
  // changes. The server works out who is asking from the verified session
  // token and only sends full details for runs that person is approved
  // for — everything else arrives as a locked teaser (theme + date).
  const loadEvents = useCallback(async () => {
    const mine = ++eventsReq.current;
    try {
      const res = await fetch('/api/events', { headers: authHeader });
      if (res.ok) {
        const data = await res.json();
        if (mine === eventsReq.current) setEvents(data.events || []);
      }
    } catch (err) {
      // keep what the page was rendered with
    }
  }, [token]);

  useEffect(() => {
    if (!authLoading) loadEvents();
  }, [user?.email, loadEvents, authLoading]);

  // Only admins see the RSVP roster (it carries every runner's mobile
  // number and Instagram handle), so only admins fetch it.
  const loadRegistrations = useCallback(async () => {
    if (!isAdmin || !token) return;
    try {
      const regRes = await fetch('/api/registrations', { headers: authHeader });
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
  }, [isAdmin, token]);

  const loadSettings = useCallback(async () => {
    try {
      const settingsRes = await fetch('/api/settings', { headers: authHeader });
      if (settingsRes.ok) {
        const settingsData = await settingsRes.json();
        setPayment(settingsData.settings?.payment || null);
        if (settingsData.settings?.nextRun) {
          setNextRun(settingsData.settings.nextRun);
          localStorage.setItem('chase_next_run', JSON.stringify(settingsData.settings.nextRun));
        }
      }
    } catch (err) {
      const localNextRun = localStorage.getItem('chase_next_run');
      if (localNextRun) setNextRun(JSON.parse(localNextRun));
    }
  }, [token]);

  // liveEvent comes from a short poll against a shared version counter
  // (see LiveSyncContext) — when it flags a changed collection, re-fetch
  // just that slice for this tab.
  useEffect(() => {
    if (!liveEvent?.types) return;
    if (liveEvent.types.includes('events') || liveEvent.types.includes('requests')) loadEvents();
    if (liveEvent.types.includes('settings') || liveEvent.types.includes('requests')) loadSettings();
    if (liveEvent.types.includes('registrations')) loadRegistrations();
  }, [liveEvent, loadEvents, loadSettings, loadRegistrations]);

  // Sync registrations + next-run settings on mount
  useEffect(() => {
    if (authLoading) return;
    async function loadData() {
      await loadRegistrations();
      await loadSettings();
      setIsLoaded(true);
    }

    loadData();
  }, [loadRegistrations, loadSettings, authLoading]);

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
        headers: { 'Content-Type': 'application/json', ...authHeader },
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
        headers: { 'Content-Type': 'application/json', ...authHeader },
        body: JSON.stringify({ action: 'clear_next_run' })
      });
    } catch (e) {
      console.warn('Sync clear next run to server failed:', e);
    }
  };

  const addEvent = async (newEvent) => {
    const eventWithId = withDisplayFields({
      ...newEvent,
      id: 'evt-' + Date.now(),
      status: newEvent.status || 'upcoming'
    });

    // Update local state immediately
    setEvents((prev) => [eventWithId, ...prev]);

    // Post to shared server-side API so all other users/devices receive it
    try {
      await fetch('/api/events', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...authHeader },
        body: JSON.stringify(eventWithId)
      });
    } catch (e) {
      console.warn('Sync to server failed:', e);
    }

    return eventWithId;
  };

  const updateEvent = async (id, changes) => {
    setEvents((prev) => prev.map((e) => (e.id === id ? withDisplayFields({ ...e, ...changes, id }) : e)));
    try {
      await fetch('/api/events', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', ...authHeader },
        body: JSON.stringify({ ...changes, id })
      });
    } catch (e) {
      console.warn('Sync update to server failed:', e);
    }
  };

  const removeEvent = async (id) => {
    setEvents((prev) => prev.filter((e) => e.id !== id));

    try {
      await fetch(`/api/events?id=${encodeURIComponent(id)}`, {
        method: 'DELETE',
        headers: authHeader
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
        headers: { 'Content-Type': 'application/json', ...authHeader },
        body: JSON.stringify({ action: 'clear_all' })
      });
    } catch (e) {
      console.warn('Sync clear all to server failed:', e);
    }
  };

  // Upcoming vs. past is worked out from each run's date, so a run moves
  // into the run log on its own once it has happened. Re-evaluated every
  // minute so an open tab rolls over without a refresh.
  const [clock, setClock] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setClock(Date.now()), 60000);
    return () => clearInterval(t);
  }, []);
  const { upcoming: upcomingRuns, past: pastRuns } = useMemo(() => splitRuns(events, clock), [events, clock]);
  const stats = useMemo(() => runStats(events, clock), [events, clock]);

  // The countdown targets the admin's manual "Next Run" setting when one is
  // set; otherwise it follows the earliest upcoming run on the schedule.
  const effectiveNextRun = useMemo(() => {
    if (nextRun?.dateTimeISO && Date.parse(nextRun.dateTimeISO) > clock) return nextRun;
    const next = upcomingRuns.find((e) => e.dateISO);
    if (next) return { dateTimeISO: startISO(next.dateISO, next.startTime), location: next.venue || next.location || '' };
    return { dateTimeISO: null, location: '' };
  }, [nextRun, upcomingRuns, clock]);

  // Admin: save the payment screen shown in the registration form.
  const updatePayment = async (next) => {
    const res = await fetch('/api/settings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...authHeader },
      body: JSON.stringify({ payment: next })
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.success) return { success: false, error: data.error || 'Could not save the payment details.' };
    setPayment(data.settings.payment);
    return { success: true };
  };

  // Register for one upcoming run with the on-site registration form.
  // Club Admin then approves it. Works without signing in: a new email gets
  // an account and this device is signed in to it. Returns
  // { success, signedIn, error, fields }.
  const requestRun = async (runId, form) => {
    try {
      const res = await fetch('/api/requests', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...authHeader },
        body: JSON.stringify({ type: 'run', runId, form })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) return { success: false, error: data.error || 'Could not send your registration.', fields: data.fields };
      setEvents((prev) => prev.map((e) => (e.id === runId && e.locked ? { ...e, request: data.request.status } : e)));
      if (data.token) startSession(data.token, data.user);
      if (data.request.status === 'approved') loadEvents();
      return { success: true, status: data.request.status, signedIn: Boolean(token || data.token) };
    } catch (err) {
      return { success: false, error: 'Network error. Please try again.' };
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
        headers: { 'Content-Type': 'application/json', ...authHeader },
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
      upcomingRuns,
      pastRuns,
      stats,
      registrations,
      isLoaded,
      addEvent,
      updateEvent,
      removeEvent,
      removeAllEvents,
      registerForEvent,
      requestRun,
      nextRun,
      payment,
      updatePayment,
      effectiveNextRun,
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
