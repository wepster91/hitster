// Spotify input parsing, public-page scraping and (optional) Web API access.
import * as cheerio from 'cheerio';
import { createLimiter, fetchWithTimeout, TTLCache } from './util.js';
import { sanitizeName } from './sanitize.js';
import { lookupYear, validYear, appleMusicLink } from './years.js';

const ID = '[A-Za-z0-9]{22}';
const spotifyLimit = createLimiter(250);
const trackCache = new TTLCache(24 * 3600 * 1000);
// Metadata obtained in bulk (Web API) so per-track scraping can be skipped.
const prefill = new TTLCache(3600 * 1000);

export const trackUrl = (id) => `https://open.spotify.com/track/${id}`;

/**
 * Accepts anything pasted from Spotify: https links (with or without
 * intl-xx/ prefix and ?si=), spotify:track:… URIs, one per line or mixed.
 */
export function parseInput(text = '') {
  const tracks = [];
  const collections = [];
  const seen = new Set();
  const re = new RegExp(
    String.raw`(?:open\.spotify\.com/(?:intl-[a-z-]+/)?|spotify:)(track|playlist|album)[/:](${ID})`,
    'gi',
  );
  for (const m of text.matchAll(re)) {
    const type = m[1].toLowerCase();
    const id = m[2];
    const key = `${type}:${id}`;
    if (seen.has(key)) continue;
    seen.add(key);
    if (type === 'track') tracks.push(id);
    else collections.push({ type, id });
  }
  return { tracks, collections };
}

// Spotify serves OpenGraph tags to simple clients/bots, but may serve a bare
// app shell to full browser user agents — so default to the minimal UA the
// original Python tool used.
const UA_SIMPLE = 'Mozilla/5.0';
const UA_BOT = 'facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)';

async function getHtml(url, ua = UA_SIMPLE) {
  const res = await spotifyLimit(() => fetchWithTimeout(url, { headers: { 'User-Agent': ua } }));
  if (!res.ok) {
    const err = new Error(`Spotify antwoordde met HTTP ${res.status}`);
    err.status = res.status;
    throw err;
  }
  return res.text();
}

function idsFromHtml(html) {
  const ids = [];
  const re = new RegExp(String.raw`(?:spotify:track:|open\.spotify\.com/track/|"/track/)(${ID})`, 'g');
  for (const m of html.matchAll(re)) if (!ids.includes(m[1])) ids.push(m[1]);
  return ids;
}

/** Track ids of a public playlist/album without API key (embed page first). */
export async function scrapeCollection(type, id) {
  try {
    const embed = await getHtml(`https://open.spotify.com/embed/${type}/${id}`);
    const ids = idsFromHtml(embed);
    if (ids.length) return ids;
  } catch {
    /* fall through to the regular page */
  }
  const html = await getHtml(`https://open.spotify.com/${type}/${id}`);
  const $ = cheerio.load(html);
  const ids = [];
  const add = (v = '') => {
    const m = v.match(new RegExp(String.raw`/track/(${ID})`));
    if (m && !ids.includes(m[1])) ids.push(m[1]);
  };
  $('meta').each((_, el) => add($(el).attr('content')));
  $('a[href]').each((_, el) => add($(el).attr('href')));
  return ids;
}

/** Track ids + metadata via the Spotify Web API (client-credentials flow). */
export async function apiCollection(type, id, clientId, clientSecret) {
  const tokenRes = await fetchWithTimeout('https://accounts.spotify.com/api/token', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
      Authorization: 'Basic ' + Buffer.from(`${clientId}:${clientSecret}`).toString('base64'),
    },
    body: 'grant_type=client_credentials',
  });
  if (!tokenRes.ok) throw new Error('Spotify API: inloggen met Client ID/Secret mislukt');
  const { access_token } = await tokenRes.json();
  const headers = { Authorization: `Bearer ${access_token}` };

  let next =
    type === 'album'
      ? `https://api.spotify.com/v1/albums/${id}/tracks?limit=50`
      : `https://api.spotify.com/v1/playlists/${id}/tracks?limit=100`;
  let albumMeta = null;
  if (type === 'album') {
    const r = await fetchWithTimeout(`https://api.spotify.com/v1/albums/${id}`, { headers });
    if (r.ok) albumMeta = await r.json();
  }

  const ids = [];
  while (next) {
    const r = await fetchWithTimeout(next, { headers });
    if (!r.ok) throw new Error(`Spotify API: HTTP ${r.status}`);
    const page = await r.json();
    for (const item of page.items || []) {
      const t = type === 'album' ? item : item.track;
      if (!t?.id || t.type === 'episode') continue;
      ids.push(t.id);
      const album = t.album || albumMeta;
      prefill.set(t.id, {
        title: t.name,
        artist: t.artists?.[0]?.name || '',
        spotifyYear: validYear(String(album?.release_date || '').slice(0, 4)),
        image: album?.images?.at(-1)?.url || album?.images?.[0]?.url || null,
      });
    }
    next = page.next;
  }
  return ids;
}

// ---------- track metadata: several strategies, first complete one wins ----------

function ogMeta(html) {
  const $ = cheerio.load(html);
  const meta = (k) =>
    $(`meta[property="${k}"]`).attr('content') || $(`meta[name="${k}"]`).attr('content') || '';
  const title = meta('og:title');
  const desc = meta('og:description'); // "Artist · Album · Song · 1987"
  if (!title || !desc) return null;
  const parts = desc.split(' · ').map((p) => p.trim());
  const artist = meta('music:musician_description') || parts[0] || '';
  const yearFromDesc = [...parts].reverse().find((p) => /^\d{4}$/.test(p));
  return {
    title,
    artist,
    spotifyYear: validYear(String(meta('music:release_date')).slice(0, 4)) || validYear(yearFromDesc),
    image: meta('og:image') || null,
  };
}

/** Find the track entity in the embed page's __NEXT_DATA__ JSON. */
function embedMeta(html) {
  const m = html.match(/<script[^>]*id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/);
  if (!m) return null;
  let data;
  try {
    data = JSON.parse(m[1]);
  } catch {
    return null;
  }
  let found = null;
  const walk = (o, depth = 0) => {
    if (found || !o || typeof o !== 'object' || depth > 12) return;
    const name = o.name || o.title;
    const artists = Array.isArray(o.artists) ? o.artists.map((a) => a?.name).filter(Boolean) : [];
    if (typeof name === 'string' && (artists.length || typeof o.subtitle === 'string') && (o.type === 'track' || o.uri?.includes(':track:') || o.releaseDate)) {
      const date = o.releaseDate?.isoString || o.releaseDate?.date || o.release_date || o.releaseDate || '';
      const img = o.visualIdentity?.image?.[0]?.url || o.coverArt?.sources?.[0]?.url || null;
      found = {
        title: name,
        artist: artists[0] || String(o.subtitle).split(/,\s*/)[0],
        spotifyYear: validYear(String(date).slice(0, 4)),
        image: img,
      };
      return;
    }
    for (const v of Object.values(o)) walk(v, depth + 1);
  };
  walk(data);
  return found;
}

async function oembedMeta(id) {
  const res = await spotifyLimit(() =>
    fetchWithTimeout(`https://open.spotify.com/oembed?url=${encodeURIComponent(trackUrl(id))}`),
  );
  if (!res.ok) return null;
  const j = await res.json();
  return j?.title ? { title: j.title, artist: '', spotifyYear: null, image: j.thumbnail_url || null } : null;
}

const STRATEGIES = [
  ['pagina', async (id) => ogMeta(await getHtml(trackUrl(id)))],
  ['embed', async (id) => embedMeta(await getHtml(`https://open.spotify.com/embed/track/${id}`))],
  ['pagina (bot-UA)', async (id) => ogMeta(await getHtml(trackUrl(id), UA_BOT))],
  ['oEmbed', oembedMeta],
];

/** Try each strategy; returns metadata plus a per-strategy log (for /api/debug). */
export async function trackMetaWithLog(id) {
  const log = [];
  let partial = null;
  for (const [name, fn] of STRATEGIES) {
    try {
      const meta = await fn(id);
      log.push({ strategy: name, ok: !!meta, meta });
      if (meta?.title && meta.artist) return { meta, log };
      if (meta?.title && !partial) partial = meta;
    } catch (e) {
      log.push({ strategy: name, ok: false, error: e.message });
    }
  }
  return { meta: partial, log };
}

export async function scrapeTrackMeta(id) {
  const { meta, log } = await trackMetaWithLog(id);
  if (!meta) {
    const why = log.map((l) => `${l.strategy}: ${l.error || 'geen data'}`).join('; ');
    throw new Error(`Geen metadata gevonden (${why})`);
  }
  return meta;
}

/** Full song record as used by the frontend. */
export async function getTrack(id) {
  const cached = trackCache.get(id);
  if (cached) return cached;

  const meta = prefill.get(id) || (await scrapeTrackMeta(id));
  const name = sanitizeName(meta.title) || meta.title;
  const { year, source } = await lookupYear(name, meta.artist, meta.spotifyYear);
  // Reuses the cached iTunes search from the year lookup — no extra request.
  const apple = meta.artist ? await appleMusicLink(name, meta.artist) : { link: null };
  const song = {
    id,
    link: trackUrl(id),
    name,
    originalName: meta.title,
    artist: meta.artist,
    year,
    yearSource: source,
    spotifyYear: meta.spotifyYear,
    image: meta.image,
    appleLink: apple.link,
  };
  trackCache.set(id, song);
  return song;
}
