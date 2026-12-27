// Maakt gamesets/<sku>.json voor een nieuwe editie: kaartnummers en Spotify-id's
// uit de database van Hitster, titel en artiest van de openbare Spotify-pagina's.
// Geen API-sleutel nodig. Na een onderbreking gaat het verder waar het was.
//   node tools/import-gameset.js aaaa0029
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { fetchWithTimeout, sleep } from '../src/util.js';
import { trackMetaWithLog } from '../src/spotify.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const GAMESETS = process.env.GAMESETS_DIR || path.join(root, 'gamesets');
const DATA = process.env.DATA_DIR || path.join(root, 'data');
const DATABASE = 'https://hitster.jumboplay.com/hitster-assets/gameset_database.json';
const PAUSE = Number(process.env.IMPORT_PAUSE_MS ?? 5000);
const GIVE_UP = 8; // zoveel mislukte nummers achter elkaar: Spotify blokkeert

function fail(text) {
  console.error(`\n${text}`);
  process.exit(1);
}
function write(file, value) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(`${file}.tmp`, JSON.stringify(value, null, 4));
  fs.renameSync(`${file}.tmp`, file);
}
// Spotify noemt samenwerkingen als "A, B, C"; sommige namen hebben zelf een komma.
const COMMA_NAMES = ['Earth, Wind & Fire', 'Crosby, Stills, Nash & Young', 'Crosby, Stills & Nash', 'Blood, Sweat & Tears', 'Tyler, The Creator', 'Emerson, Lake & Palmer', 'Peter, Paul & Mary'];
function splitArtists(text) {
  const kept = [];
  const safe = COMMA_NAMES.reduce((t, name) => (t.includes(name) ? t.replace(name, () => `\u0000${kept.push(name) - 1}`) : t), text);
  return safe.split(/,\s+/).map((a) => a.replace(/\u0000(\d+)/, (_, i) => kept[i]).trim()).filter(Boolean);
}
const read = (file) => (fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : null);

const sku = String(process.argv[2] || '').trim().toLowerCase();
if (!/^[a-z]{4}\d{4}$/.test(sku)) fail('Geef een editie op, bijvoorbeeld: aaaa0029');

console.log('Database van Hitster ophalen...');
let database;
try {
  const res = await fetchWithTimeout(DATABASE, {}, 90_000);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  database = await res.json();
} catch (e) {
  fail(`De database is niet opgehaald: ${e.message}`);
}
const set = database.gamesets?.find((g) => g.sku === sku)?.gameset_data;
if (!set) fail(`Editie ${sku} staat niet in de database van Hitster.`);
const list = set.cards.filter((c) => /^\d{5}$/.test(c.CardNumber) && /^[A-Za-z0-9]{22}$/.test(c.Spotify)).sort((a, b) => a.CardNumber.localeCompare(b.CardNumber));
console.log(`${set.gameset_name} (${String(set.gameset_language).trim()}): ${list.length} kaarten`);
if (list.length < set.cards.length) console.log(`Let op: ${set.cards.length - list.length} kaarten hebben geen Spotify-code en doen niet mee.`);

const target = path.join(GAMESETS, `${sku}.json`);
const partial = path.join(DATA, `import-${sku}.json`);
// Eerder opgehaalde gegevens hergebruiken zolang het om hetzelfde nummer gaat.
const known = new Map();
for (const c of [...(read(target) || []), ...(read(partial) || [])]) if (c.title && c.artists?.length) known.set(c.spotify, c);

const cards = [];
const missing = [];
let misses = 0;
for (const [i, { CardNumber, Spotify }] of list.entries()) {
  let info = known.get(Spotify);
  if (!info) {
    for (let t = 1; t <= 3 && !info; t++) {
      const { meta } = await trackMetaWithLog(Spotify);
      if (meta?.title && meta.artist) info = { title: meta.title, artists: splitArtists(meta.artist), album: '' };
      else if (t < 3) await sleep(PAUSE * t);
    }
    if (info) {
      known.set(Spotify, info);
      misses = 0;
    } else misses++;
  }
  if (info) cards.push({ card_number: CardNumber, spotify: Spotify, album: info.album || '', artists: info.artists, title: info.title, ...(info.youtube ? { youtube: info.youtube } : {}) });
  else missing.push(CardNumber);
  console.log(`${String(i + 1).padStart(3)}/${list.length}  ${CardNumber}  ${info ? `${info.artists.join(', ')} - ${info.title}` : 'niet gelukt'}`);
  if ((i + 1) % 10 === 0) write(partial, cards);
  if (misses >= GIVE_UP) {
    write(partial, cards);
    fail(`Spotify geeft geen gegevens meer. ${cards.length} kaarten zijn bewaard. Wacht een kwartier en start opnieuw; dan gaat het verder.`);
  }
}
write(partial, cards);
if (missing.length) {
  fail(`${cards.length} van ${list.length} kaarten gelukt. Nog niet: ${missing.join(', ')}.\nStart opnieuw om alleen die nog te proberen. De editie staat pas in de app als alles er is.`);
}
write(target, cards);
console.log(`\nKlaar: ${cards.length} kaarten in ${target}`);
console.log('Ververs de speelpagina om de editie te zien. Jaartallen zoek je op met zoek-jaartallen.bat.');
