// Cross-instance persistent store.
//
// On Vercel, each API route runs as a stateless, potentially-multi-instance
// serverless function: writes to the local filesystem never reliably
// survive between requests, and in-memory state in one instance is
// invisible to another. When Upstash/Vercel Redis env vars are present we
// use that as the real shared store; otherwise we fall back to the local
// JSON file store, which is fine for a single-process local dev server.
import { Redis } from '@upstash/redis';
import { readJSON, writeJSON, removeJSON } from './fileStore';

const url = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
const token = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;

export const hasRedis = Boolean(url && token);
const redis = hasRedis ? new Redis({ url, token }) : null;

// All keys are namespaced so this app never collides with keys written by
// anything else sharing the same Redis database. A bare key like "users"
// held as a hash/list/set by another app makes GET fail with
// "WRONGTYPE Operation against a key holding the wrong kind of value".
const PREFIX = process.env.STORE_KEY_PREFIX || 'chaseclub:';
const key = (name) => `${PREFIX}${name}`;

function isWrongType(err) {
  return /WRONGTYPE/i.test(String(err?.message || err));
}

const g = globalThis;
if (!g.__chaseFileVersions) g.__chaseFileVersions = new Map();

export async function loadCollection(name, fallback) {
  if (redis) {
    const data = await redis.get(key(name));
    if (data !== null && data !== undefined) return data;

    // One-time migration: earlier versions stored collections under the
    // un-prefixed name. Copy that over if it's a value this app wrote
    // (JSON array/object); skip it if the key belongs to something else.
    try {
      const legacy = await redis.get(name);
      if (legacy !== null && typeof legacy === 'object') {
        await redis.set(key(name), legacy);
        return legacy;
      }
    } catch (err) {
      if (!isWrongType(err)) throw err;
    }
    return fallback;
  }
  return readJSON(`${name}.json`, fallback);
}

export async function saveCollection(name, data) {
  if (redis) {
    await redis.set(key(name), data);
    await redis.incr(key(`${name}:version`));
    return;
  }
  writeJSON(`${name}.json`, data);
  g.__chaseFileVersions.set(name, (g.__chaseFileVersions.get(name) || 0) + 1);
}

// Fixed-window counter: returns true once `bucket` has been hit more than
// `limit` times inside `windowSeconds`. Redis-backed in production so the
// limit holds across every serverless instance.
if (!g.__chaseRateLimits) g.__chaseRateLimits = new Map();
export async function hitRateLimit(bucket, limit, windowSeconds) {
  const k = key(`rl:${bucket}`);
  if (redis) {
    const n = await redis.incr(k);
    if (n === 1) {
      await redis.expire(k, windowSeconds);
    } else if (n > limit && (await redis.ttl(k)) < 0) {
      // The EXPIRE after the first hit never landed (network blip, cold
      // start), so this counter would block that IP forever. Give it a
      // window again so it heals on its own.
      await redis.expire(k, windowSeconds);
    }
    return n > limit;
  }
  const now = Date.now();
  const entry = g.__chaseRateLimits.get(k);
  if (!entry || entry.reset < now) {
    g.__chaseRateLimits.set(k, { n: 1, reset: now + windowSeconds * 1000 });
    return false;
  }
  entry.n += 1;
  return entry.n > limit;
}

// Cheap change-detection used by the polling live-sync endpoint: a number
// per collection that increases every time that collection is saved.
export async function getVersions(names) {
  if (redis) {
    const values = await Promise.all(names.map((n) => redis.get(key(`${n}:version`))));
    return Object.fromEntries(names.map((n, i) => [n, Number(values[i]) || 0]));
  }
  return Object.fromEntries(names.map((n) => [n, g.__chaseFileVersions.get(n) || 0]));
}

// Single large values (run posters) kept under their own key instead of
// inside a collection, so the run list stays small and the live-sync poll
// never re-downloads images. Not versioned: a poster id is never reused.
export async function loadBlob(name) {
  if (redis) return (await redis.get(key(`blob:${name}`))) ?? null;
  return readJSON(`blob-${name.replace(/[^A-Za-z0-9_-]/g, "_")}.json`, null);
}

export async function saveBlob(name, value) {
  if (redis) {
    await redis.set(key(`blob:${name}`), value);
    return;
  }
  writeJSON(`blob-${name.replace(/[^A-Za-z0-9_-]/g, "_")}.json`, value);
}

export async function deleteBlob(name) {
  if (redis) {
    await redis.del(key(`blob:${name}`));
    return;
  }
  removeJSON(`blob-${name.replace(/[^A-Za-z0-9_-]/g, "_")}.json`);
}
