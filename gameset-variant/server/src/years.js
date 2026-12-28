// Release-year lookup: iTunes Search API first, MusicBrainz as fallback,
// Spotify's own (often remaster) year as last resort.
import { createLimiter, fetchWithTimeout, TTLCache, sleep } from './util.js';
import { sanitizeName } from './sanitize.js';

const MIN_YEAR = 1500;
const MAX_YEAR = new Date().getFullYear() + 1;
const MB_UA =
  process.env.MUSICBRAINZ_UA ||
  'hitster-card-app/1.0 (self-hosted; based on github.com/WhiteShunpo/hitster-card-generator)';

const yearCache = new TTLCache(7 * 24 * 3600 * 1000);
const mbLimit = createLimiter(1100); // MusicBrainz: max ~1 req/s
const itunesLimit = createLimiter(350);
let itunesCooldownUntil = 0; // iTunes throttles at ~20 req/min; back off on 403/429

export function validYear(y) {
  const n = Number.parseInt(y, 10);
  return Number.isFinite(n) && n >= MIN_YEAR && n <= MAX_YEAR ? n : null;
}

export const norm = (s = '') =>
  s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

export const JUNK = /karaoke|tribute|instrumental|cover|made famous|in the style of|8-bit|lullaby/i;

function titleMatches(candidate, title) {
  const a = norm(sanitizeName(candidate || ''));
  const b = norm(title);
  return !!a && !!b && (a === b || a.includes(b) || b.includes(a));
}

function artistMatches(candidate, artist) {
  const a = norm(candidate);
  const b = norm(artist);
  return !!a && !!b && (a.includes(b) || b.includes(a));
}

const COUNTRY = (process.env.ITUNES_COUNTRY || 'NL').toUpperCase();
const itunesCache = new TTLCache(7 * 24 * 3600 * 1000);

/**
 * One cached iTunes search per artist+title, shared by the year lookup and the
 * Apple Music link lookup. Returns the result list, or null when iTunes is
 * unavailable (rate limited / error). With wait=true it sits out a rate-limit
 * cooldown instead of giving up (used for the explicit Apple Music lookup).
 */
export async function itunesSearch(title, artist, { wait = false } = {}) {
  const key = `${norm(artist)}|${norm(title)}`;
  const hit = itunesCache.get(key);
  if (hit) return hit;
  for (let attempt = 0; attempt < (wait ? 3 : 1); attempt++) {
    const left = itunesCooldownUntil - Date.now();
    if (left > 0) {
      if (!wait) return null;
      await sleep(left + 250);
    }
    const term = encodeURIComponent(`${artist} ${title}`.trim());
    const url = `https://itunes.apple.com/search?term=${term}&entity=song&limit=15&country=${COUNTRY}`;
    try {
      const res = await itunesLimit(() => fetchWithTimeout(url, {}, 8000));
      if (res.status === 403 || res.status === 429) {
        itunesCooldownUntil = Date.now() + 60_000;
        continue;
      }
      if (!res.ok) return null;
      const results = (await res.json())?.results || [];
      itunesCache.set(key, results);
      return results;
    } catch {
      return null;
    }
  }
  return null;
}

export async function yearFromItunes(title, artist) {
  const results = await itunesSearch(title, artist);
  if (!results) return null;
  // Prefer same artist + same title (no karaoke/tribute); the original took the
  // min over all results, which sometimes picked an unrelated cover version.
  const same = results.filter((r) => artistMatches(r.artistName, artist));
  const exact = same.filter((r) => titleMatches(r.trackName, title) && !JUNK.test(`${r.trackName} ${r.collectionName}`));
  const pool = exact.length ? exact : same.length ? same : results;
  const years = pool.map((r) => validYear(String(r.releaseDate || '').slice(0, 4))).filter(Boolean);
  return years.length ? Math.min(...years) : null;
}


/**
 * Apple Music link for a song: only returned when both artist and title match,
 * so a QR code never points at the wrong song.
 * @returns {Promise<{link: string|null, unavailable?: boolean}>}
 */
export async function appleMusicLink(title, artist, opts = {}) {
  const results = await itunesSearch(title, artist, opts);
  if (!results) return { link: null, unavailable: true };
  const t = norm(title);
  const scored = results
    .filter((r) => r.trackViewUrl && artistMatches(r.artistName, artist))
    .map((r) => {
      const name = norm(sanitizeName(r.trackName || ''));
      const exact = name === t;
      const close = !exact && !!name && (name.includes(t) || t.includes(name));
      const junk = JUNK.test(`${r.trackName} ${r.collectionName}`);
      return { r, score: (exact ? 3 : close ? 1 : -9) + (junk ? -5 : 0) };
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score || String(a.r.releaseDate).localeCompare(String(b.r.releaseDate)));
  if (!scored.length) return { link: null };
  const best = scored[0].r;
  // Drop the album-name slug (music.apple.com/nl/album/<albumId>?i=<songId>):
  // same song, much shorter URL → less dense, easier-to-scan QR code.
  const u = new URL(best.trackViewUrl);
  const cc = u.pathname.split('/')[1] || COUNTRY.toLowerCase();
  if (best.trackId && best.collectionId)
    return { link: `https://music.apple.com/${cc}/album/${best.collectionId}?i=${best.trackId}` };
  u.searchParams.delete('uo');
  return { link: u.toString() };
}

export async function yearFromMusicBrainz(title, artist) {
  const esc = (s) => s.replace(/(["\\])/g, '\\$1');
  const query = artist ? `recording:"${esc(title)}" AND artist:"${esc(artist)}"` : `recording:"${esc(title)}"`;
  const url = `https://musicbrainz.org/ws/2/recording?query=${encodeURIComponent(query)}&fmt=json&limit=5`;
  const call = () =>
    mbLimit(() => fetchWithTimeout(url, { headers: { 'User-Agent': MB_UA, Accept: 'application/json' } }, 10000));
  try {
    let res = await call();
    if (res.status === 429 || res.status === 503) {
      await sleep(2000);
      res = await call();
    }
    if (!res.ok) return null;
    const data = await res.json();
    const years = [];
    for (const rec of data?.recordings || []) {
      for (const rel of rec.releases || []) {
        const y = validYear(String(rel.date || '').slice(0, 4));
        if (y) years.push(y);
      }
    }
    return years.length ? Math.min(...years) : null;
  } catch {
    return null;
  }
}

/**
 * @returns {Promise<{year: number|null, source: string|null}>}
 */
export async function lookupYear(title, artist, spotifyYear = null) {
  const key = `${norm(artist)}|${norm(title)}`;
  const cached = yearCache.get(key);
  let found = cached;

  if (!found) {
    let year = await yearFromItunes(title, artist);
    let source = year ? 'iTunes' : null;
    if (!year) {
      year = await yearFromMusicBrainz(title, artist);
      source = year ? 'MusicBrainz' : null;
    }
    found = { year, source };
    yearCache.set(key, found);
  }

  const sp = validYear(spotifyYear);
  // Wrong years are almost always *too late* (remasters, compilations), so an
  // earlier Spotify year beats a later lookup result.
  if (sp && (!found.year || sp < found.year)) return { year: sp, source: 'Spotify' };
  return found;
}
