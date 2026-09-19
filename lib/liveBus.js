// In-process pub/sub used to push live updates to connected browsers over
// SSE (see app/api/live/route.js). Lives on globalThis so it survives
// Next.js dev Fast Refresh, same pattern as the other server-side stores.
import { EventEmitter } from 'events';

const g = globalThis;

if (!g.__chaseLiveBus) {
  g.__chaseLiveBus = new EventEmitter();
  g.__chaseLiveBus.setMaxListeners(0);
}

export const liveBus = g.__chaseLiveBus;

// type: 'events' | 'users' | 'settings' | 'registrations'
export function broadcast(type) {
  liveBus.emit('update', { type });
}
