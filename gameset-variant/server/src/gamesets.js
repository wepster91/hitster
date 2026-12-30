// Gamesets (server/gamesets/<sku>.json) en de bijbehorende jaartallen voor de
// mobiele speelpagina. Gevonden en verbeterde jaren staan in data/years.json.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { typesFor } from './artists.js';
import { getTrack } from './spotify.js';
import { lookupYear, validYear } from './years.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const GAMESETS_DIR = process.env.GAMESETS_DIR || path.join(root, 'gamesets');
// Nagekeken jaartallen die met de app meekomen. Alleen een handmatige wijziging
// in de tabel (edited) gaat hierboven; automatisch gevonden jaren niet.
const VERIFIED_FILE = path.join(root, 'verified-years.json');
const YEARS_FILE = path.join(process.env.DATA_DIR || path.join(root, 'data'), 'years.json');

const SKU = /^[a-z]{4}\d{4}$/;
export const SPOTIFY_ID = /^[A-Za-z0-9]{22}$/;

const readJson = (file) => {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch {
    return {}; // nog geen bestand
  }
};
const verified = readJson(VERIFIED_FILE);
const own = readJson(YEARS_FILE); // opgezocht of handmatig verbeterd
const years = { ...own };
for (const [id, v] of Object.entries(verified)) if (!own[id]?.edited) years[id] = v;

let yearsRev = 0; // telt mee in de cache van de Top 2000
export const yearsVersion = () => yearsRev;
/** Bekend jaartal van een Hitster-kaart, ook een zelf verbeterd jaar. */
export const knownYear = (id) => years[id]?.year ?? null;

function setYear(id, entry) {
  yearsRev++;
  own[id] = entry;
  years[id] = entry;
}

function saveYears() {
  try {
    fs.mkdirSync(path.dirname(YEARS_FILE), { recursive: true });
    fs.writeFileSync(`${YEARS_FILE}.tmp`, JSON.stringify(own, null, 1));
    fs.renameSync(`${YEARS_FILE}.tmp`, YEARS_FILE);
  } catch (e) {
    console.error('Jaartallen opslaan mislukt:', e.message);
  }
}

export const readGameset = (sku) => JSON.parse(fs.readFileSync(path.join(GAMESETS_DIR, `${sku}.json`), 'utf8').replace(/^\uFEFF/, ''));

export function listGamesets() {
  const out = [];
  let files = [];
  try {
    files = fs.readdirSync(GAMESETS_DIR).sort();
  } catch {
    /* map ontbreekt */
  }
  for (const f of files) {
    const sku = f.replace(/\.json$/i, '');
    if (sku === f || !SKU.test(sku)) continue;
    try {
      const cards = readGameset(sku);
      if (Array.isArray(cards)) out.push({ sku, count: cards.length });
    } catch (e) {
      console.error(`Gameset ${f} overgeslagen:`, e.message);
    }
  }
  return out;
}

/** Kaart van een van de edities bij dit Spotify-id; null als geen editie hem heeft. */
let cardIndex = new Map();
let indexedAt = 0;
export function cardFor(id) {
  if (!cardIndex.has(id) && Date.now() - indexedAt > 10_000) {
    cardIndex = new Map();
    indexedAt = Date.now();
    for (const { sku } of listGamesets()) for (const c of readGameset(sku)) cardIndex.set(c.spotify, c);
  }
  return cardIndex.get(id) || null;
}

/** Kaarten plus de al bekende jaartallen; null als de editie niet bestaat. */
export function getGameset(sku) {
  if (!SKU.test(sku) || !fs.existsSync(path.join(GAMESETS_DIR, `${sku}.json`))) return null;
  const cards = readGameset(sku);
  const known = {};
  for (const c of cards) if (years[c.spotify]) known[c.spotify] = years[c.spotify].year;
  const all = listGamesets().flatMap((g) => readGameset(g.sku));
  return { sku, cards, years: known, types: typesFor(cards, all) };
}

/** Jaartallen uit de kaartengenerator (dus ook handmatig verbeterde). */
export function storeYears(list) {
  let changed = 0;
  for (const { id, year, source, edited } of Array.isArray(list) ? list : []) {
    const y = validYear(year);
    if (!SPOTIFY_ID.test(id || '') || !y || years[id]?.year === y) continue;
    if (!edited && (verified[id] || years[id]?.edited)) continue;
    setYear(id, { year: y, source: String(source || 'Import').slice(0, 20), ...(edited ? { edited: true } : {}) });
    changed++;
  }
  if (changed) saveYears();
  return changed;
}

/** Bekend jaar, of eenmalig opzoeken en bewaren. */
export async function yearFor(id, title, artist) {
  if (years[id]) return years[id];
  let found = null;
  try {
    const t = await getTrack(id);
    if (t.year) found = { year: t.year, source: t.yearSource };
  } catch {
    /* Spotify niet leesbaar: op artiest + titel zoeken */
  }
  if (!found && title && artist) {
    const r = await lookupYear(title, artist, null);
    if (r.year) found = { year: r.year, source: r.source };
  }
  if (!found) return { year: null, source: null };
  if (!years[id]) {
    setYear(id, found); // intussen handmatig ingevuld jaar gaat voor
    saveYears();
  }
  return years[id];
}
