// Muziekfragment van ongeveer 30 seconden bij een kaart, via de openbare Deezer-API.
// De links verlopen, dus alleen het Deezer-nummer wordt onthouden, nooit de link of het geluid.
import { createLimiter, fetchWithTimeout, sleep, TTLCache } from './util.js';
import { sanitizeName } from './sanitize.js';
import { JUNK, norm } from './years.js';

const API = 'https://api.deezer.com';
const limit = createLimiter(150); // Deezer staat 50 verzoeken per 5 seconden toe
const found = new TTLCache(7 * 24 * 3600 * 1000); // spotify-id -> deezer-id, of null als er geen fragment is

async function get(path) {
  for (let attempt = 0; ; attempt++) {
    const res = await limit(() => fetchWithTimeout(`${API}${path}`, {}, 8000));
    if (!res.ok) throw new Error(`Deezer antwoordde met HTTP ${res.status}`);
    const body = await res.json();
    if (!body?.error) return body;
    if (body.error.code === 800) return null; // bestaat niet
    if (body.error.code !== 4 || attempt) throw new Error(`Deezer: ${body.error.message || 'onbekende fout'}`);
    await sleep(2000); // even te druk
  }
}

const usable = (url) => {
  try {
    const u = new URL(url);
    return u.protocol === 'https:' && /(^|\.)(dzcdn\.net|deezer\.com)$/.test(u.hostname);
  } catch {
    return false;
  }
};

const bare = (s = '') => norm(sanitizeName(s).replace(/\s*[([].*$/, ''));

/** Beste treffer met dezelfde artiest en titel; liever geen fragment dan een verkeerd nummer. */
export function bestMatch(results, title, artists) {
  const full = norm(sanitizeName(title));
  const short = bare(title);
  const who = artists.map(norm).filter(Boolean);
  let best = null;
  for (const r of results || []) {
    const by = norm(r.artist?.name);
    if (!usable(r.preview) || !by || !who.some((a) => a === by || a.includes(by) || by.includes(a))) continue;
    const t = norm(sanitizeName(r.title || ''));
    let score = t === full ? 4 : short && bare(r.title) === short ? 2 : 0;
    if (!score) continue;
    const extra = `${r.title} ${r.title_version || ''} ${r.album?.title || ''}`;
    if (JUNK.test(extra) && !JUNK.test(title)) score -= 3;
    if (/\b(live|remix|mix)\b/i.test(extra) && !/\b(live|remix|mix)\b/i.test(title)) score -= 1;
    if (score > 0 && (!best || score > best.score)) best = { score, r };
  }
  return best?.r ?? null;
}

/** @returns {Promise<string|null>} verse link naar het fragment, of null als er geen is */
export async function previewFor({ spotify, title, artists = [] }) {
  const id = found.get(spotify);
  if (id === null) return null;
  if (id) {
    const track = await get(`/track/${id}`);
    if (usable(track?.preview)) return track.preview;
  }
  const quote = (s) => String(s).replace(/"/g, ' ');
  const queries = [`artist:"${quote(artists[0] || '')}" track:"${quote(sanitizeName(title))}"`, `${artists[0] || ''} ${sanitizeName(title).replace(/\s*[([].*$/, '')}`];
  for (const q of queries) {
    const hit = bestMatch((await get(`/search?q=${encodeURIComponent(q.trim())}&limit=25`))?.data, title, artists);
    if (hit) {
      found.set(spotify, hit.id);
      return hit.preview;
    }
  }
  found.set(spotify, null);
  return null;
}
