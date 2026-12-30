// Parser voor gameset-JSON van Webster (gamesets/<sku>.json) en voor het
// songs.json-formaat van deze app. Geen DOM, dus los te testen met node --test.
import { sanitizeName } from './sanitize.js';

const SPOTIFY_ID = /^[A-Za-z0-9]{22}$/;

export const GAMESET_NAMES = {
  top2000: 'Top 2000',
  aaaa0001: 'Standaard',
  aaaa0002: 'Standard (Duits)',
  aaaa0006: 'Guilty Pleasures',
  aaaa0011: 'Summer Hits',
  aaaa0012: 'Summer Party (Duits)',
  aaaa0015: 'Guilty Pleasures (Duits)',
  aaaa0020: 'Bingo',
  aaaa0026: 'Movies & TV Soundtracks',
  aaaa0029: '100% NL',
  aaaa0036: 'Rock',
  aaaa0037: 'Kerst',
  aaaa0041: 'Celebration',
  aaaa0054: 'Platinum Edition',
  aaaa0060: 'Urban & Hip-Hop',
  aaaa0062: 'Summer Party (Scandinavië)',
  aaaa0063: 'Battle of the Generations',
  aaaa0069: 'Standaard (vernieuwd)',
  aaaa0078: 'Flying mic',
  aaaa0082: 'Flying mic (België)',
  aaaa0103: 'Bingo (Mexico)',
};

/** "aaaa0078.json" of "aaaa0078 (1).json" -> "aaaa0078" */
export function skuFromFilename(name = '') {
  return name.match(/(?:^|[^a-z0-9])([a-z]{4}\d{4})(?![a-z0-9])/i)?.[1].toLowerCase() ?? null;
}

/** Geldige SKU in kleine letters, anders null. */
export const normalizeSku = (v) => (/^\s*[a-z]{4}\d{4}\s*$/i.test(v || '') ? v.trim().toLowerCase() : null);

/** De link die op een echte kaart staat; null als editie of nummer ontbreekt. */
export function hitsterLink({ sku, cardNumber, hitster }) {
  if (sku === 'top2000') return hitster ? `http://www.hitstergame.com/nl/${hitster}` : null; // geen eigen editie
  if (!sku || !cardNumber) return null;
  return `http://www.hitstergame.com/nl/${sku}/${cardNumber}`;
}

/** Wat de QR-code opent: de echte Hitster-kaart, of anders het nummer in Spotify. */
export function cueCode(song) {
  const link = hitsterLink(song);
  return link ? { kind: 'hitster', link } : { kind: 'spotify', link: song.link };
}

/** Artiest voor opzoekacties: alleen de hoofdartiest, tenzij de tekst is aangepast. */
export function searchArtist(song) {
  return song.artists?.length && song.artist === song.artists.join(', ') ? song.artists[0] : song.artist;
}

const text = (v) => (typeof v === 'string' || typeof v === 'number' ? String(v).trim() : '');
const toYear = (v) => {
  const y = Number.parseInt(v, 10);
  return Number.isFinite(y) ? y : null;
};
const isGamesetCard = (r) => r && typeof r === 'object' && 'spotify' in r && ('card_number' in r || 'artists' in r);

function gamesetSong(r, sku) {
  const m = text(r.spotify).match(/(?:track[/:])?([A-Za-z0-9]{22})(?:\?.*)?$/);
  const spotifyId = m && SPOTIFY_ID.test(m[1]) ? m[1] : null;
  const title = text(r.title);
  if (!spotifyId || !title) return null;
  const nr = text(r.card_number);
  const cardNumber = /^\d{1,5}$/.test(nr) ? nr.padStart(5, '0') : null;
  const artists = (Array.isArray(r.artists) ? r.artists : [r.artists]).map(text).filter(Boolean);
  return {
    id: cardNumber ? `g-${sku || 'x'}-${cardNumber}` : spotifyId,
    spotifyId,
    sku,
    cardNumber,
    ...(/^[a-z]{4}\d{4}\/\d{5}$/.test(r.hitster || '') ? { hitster: r.hitster } : {}),
    link: `https://open.spotify.com/track/${spotifyId}`,
    name: sanitizeName(title) || title,
    originalName: title,
    artist: artists.join(', '),
    artists,
    album: text(r.album) || null,
    youtube: text(r.youtube) || null,
    year: toYear(r.year),
    yearSource: toYear(r.year) ? 'Import' : null,
    status: 'ok',
  };
}

function plainSong(r) {
  if (!r || typeof r !== 'object') return null;
  const link = text(r.link);
  const name = text(r.name) || text(r.title);
  if (!link && !name) return null;
  const spotifyId = link.match(/track[/:]([A-Za-z0-9]{22})/)?.[1] ?? null;
  const sku = text(r.sku) || null;
  const cardNumber = text(r.card_number) || null;
  const year = toYear(r.year);
  return {
    id: cardNumber ? `g-${sku || 'x'}-${cardNumber}` : spotifyId || `m-${Math.random().toString(36).slice(2, 10)}`,
    spotifyId,
    sku,
    cardNumber,
    link,
    name,
    artist: text(r.artist),
    artists: Array.isArray(r.artists) ? r.artists : undefined,
    album: text(r.album) || null,
    youtube: text(r.youtube) || null,
    year,
    yearSource: r.year_source || r.yearSource || (year ? 'Import' : null),
    appleLink: r.apple_link || r.appleLink || null,
    originalName: r.original_name,
    spotifyYear: r.original_year ?? null,
    status: 'ok',
  };
}

/**
 * @param {string} source  inhoud van het bestand, of geplakte tekst
 * @param {string|null} sku editie, meestal uit de bestandsnaam
 * @returns {{kind: 'gameset'|'songs', sku: string|null, songs: object[], skipped: number}}
 */
export function parseSongsJson(source, sku = null) {
  let data;
  try {
    data = JSON.parse(source.replace(/^\uFEFF/, ''));
  } catch (e) {
    throw new Error(`Geen geldige JSON (${e.message})`);
  }
  const list = Array.isArray(data) ? data : [data]; // één losse kaart mag ook
  const kind = list.some(isGamesetCard) ? 'gameset' : 'songs';
  const songs = list.map((r) => (isGamesetCard(r) ? gamesetSong(r, sku) : plainSong(r))).filter(Boolean);
  if (!songs.length) throw new Error('Geen kaarten of nummers gevonden in deze JSON');
  if (kind === 'gameset') songs.sort((a, b) => (a.cardNumber || '').localeCompare(b.cardNumber || ''));
  return { kind, sku: kind === 'gameset' ? sku : null, songs, skipped: list.length - songs.length };
}

/** Voor het tekstvak: lijkt dit op JSON in plaats van op Spotify-links? */
export const looksLikeJson = (t) => /^\s*[[{]/.test(t);
