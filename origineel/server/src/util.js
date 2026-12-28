// Small helpers: rate limiter, TTL cache, fetch with timeout.

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/**
 * Serialises calls and guarantees at least `minIntervalMs` between the start
 * of consecutive calls. Shared across all requests, so the server as a whole
 * respects e.g. MusicBrainz' 1 req/s rule, no matter how many users.
 */
export function createLimiter(minIntervalMs) {
  let chain = Promise.resolve();
  let last = 0;
  return function limit(fn) {
    const run = chain.then(async () => {
      const wait = last + minIntervalMs - Date.now();
      if (wait > 0) await sleep(wait);
      last = Date.now();
      return fn();
    });
    // keep the chain alive even if fn throws
    chain = run.catch(() => {});
    return run;
  };
}

export class TTLCache {
  constructor(ttlMs, max = 5000) {
    this.ttl = ttlMs;
    this.max = max;
    this.map = new Map();
  }
  get(key) {
    const hit = this.map.get(key);
    if (!hit) return undefined;
    if (hit.expires < Date.now()) {
      this.map.delete(key);
      return undefined;
    }
    return hit.value;
  }
  set(key, value) {
    if (this.map.size >= this.max) {
      // drop oldest entry
      this.map.delete(this.map.keys().next().value);
    }
    this.map.set(key, { value, expires: Date.now() + this.ttl });
  }
}

const UA =
  'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36';

export async function fetchWithTimeout(url, opts = {}, timeoutMs = 10000) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    return await fetch(url, {
      ...opts,
      headers: { 'User-Agent': UA, 'Accept-Language': 'en', ...(opts.headers || {}) },
      signal: ctrl.signal,
    });
  } finally {
    clearTimeout(t);
  }
}
