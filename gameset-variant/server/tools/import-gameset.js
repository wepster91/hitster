// Maakt gamesets/<sku>.json voor een nieuwe editie: kaartnummers en Spotify-id's
// uit de database van Hitster, titel en artiest van de openbare Spotify-pagina's.
// Geen API-sleutel nodig. Na een onderbreking gaat het verder waar het was.
//   node tools/import-gameset.js aaaa0029
import fs from 'node:fs';
import path from 'node:path';
import { fillArtistTypes } from '../src/artists.js';
import { createInterface } from 'node:readline';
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
for (const c of [...(read(target) || []), ...(read(partial) || [])]) if (c.title && c.artists?.length) known.set(c.spotify, { ...known.get(c.spotify), ...c });

const cards = new Map(); // kaartnummer -> kaart
const keep = ({ CardNumber, Spotify }, info) =>
  cards.set(CardNumber, { card_number: CardNumber, spotify: Spotify, album: info.album || '', artists: info.artists, title: info.title, ...(info.youtube ? { youtube: info.youtube } : {}) });
const sorted = () => [...cards.values()].sort((a, b) => a.card_number.localeCompare(b.card_number));

/** Titel en artiest ophalen; geeft de kaarten terug die niet lukten. */
async function fetchCards(todo) {
  const missing = [];
  let misses = 0;
  for (const [i, card] of todo.entries()) {
    let info = known.get(card.Spotify);
    let why = '';
    if (!info) {
      for (let t = 1; t <= 3 && !info; t++) {
        const { meta, log } = await trackMetaWithLog(card.Spotify);
        if (meta?.title && meta.artist) info = { title: meta.title, artists: splitArtists(meta.artist), album: '' };
        else {
          why = log.find((l) => l.error)?.error || 'geen titel of artiest gevonden';
          if (t < 3) await sleep(PAUSE * t);
        }
      }
      if (info) {
        known.set(card.Spotify, info);
        misses = 0;
      } else misses++;
    }
    if (info) keep(card, info);
    else missing.push(card);
    console.log(`${String(i + 1).padStart(3)}/${todo.length}  ${card.CardNumber}  ${info ? `${info.artists.join(', ')} - ${info.title}` : `NIET GELUKT (${why})`}`);
    if ((i + 1) % 10 === 0) write(partial, sorted());
    if (misses >= GIVE_UP) {
      write(partial, sorted());
      fail(`Spotify geeft geen gegevens meer. ${cards.size} kaarten zijn bewaard. Wacht een kwartier en start opnieuw; dan gaat het verder.`);
    }
  }
  write(partial, sorted());
  return missing;
}

const input = createInterface({ input: process.stdin });
const lines = input[Symbol.asyncIterator]();
/** Antwoord van de gebruiker, of null als het venster geen invoer meer geeft. */
async function ask(question) {
  process.stdout.write(question);
  const { value, done } = await lines.next();
  return done ? null : value.trim();
}

let missing = await fetchCards(list);
while (missing.length) {
  const one = missing.length === 1;
  console.log(`\n${cards.size} van ${list.length} kaarten gelukt. Niet gelukt:`);
  for (const c of missing) console.log(`  ${c.CardNumber}  https://open.spotify.com/track/${c.Spotify}`);
  console.log('\nWat wil je doen?');
  console.log(`  1  Opnieuw proberen`);
  console.log(`  2  Editie toevoegen zonder ${one ? 'deze kaart' : 'deze kaarten'}`);
  console.log(`  3  Zelf titel en artiest invullen`);
  console.log(`  4  Editie nu niet toevoegen`);
  const choice = await ask('Kies 1, 2, 3 of 4: ');
  if (choice === '1') {
    console.log('');
    missing = await fetchCards(missing);
  } else if (choice === '2') {
    if (cards.size) break;
    console.log('Er is nog geen enkele kaart gelukt, dus er valt niets toe te voegen.');
  } else if (choice === '3') {
    const left = [];
    console.log('\nOpen de link om te zien welk nummer het is. Laat de titel leeg om een kaart over te slaan.');
    for (const c of missing) {
      const title = await ask(`\n${c.CardNumber}  https://open.spotify.com/track/${c.Spotify}\n  Titel: `);
      const artist = title ? await ask('  Artiest (meer artiesten: komma ertussen): ') : '';
      if (title && artist) {
        const info = { title, artists: splitArtists(artist), album: '' };
        known.set(c.Spotify, info);
        keep(c, info);
      } else left.push(c);
    }
    write(partial, sorted());
    missing = left;
  } else if (choice === '4' || choice === null) {
    fail(`${fs.existsSync(target) ? 'De editie in de app is niet gewijzigd.' : 'De editie is niet toegevoegd.'} Wat gelukt is, blijft bewaard voor een volgende keer.`);
  } else console.log('Typ alleen 1, 2, 3 of 4.');
}
input.close();
const done = sorted();
for (const c of done) { const old = known.get(c.spotify)?.artist_type; if (old) c.artist_type = old; }
fillArtistTypes(done, database); // solo of groep, voor Bingo en Flying Mic
write(target, done);
console.log(`\nKlaar: ${cards.size} van ${list.length} kaarten in ${target}`);
if (missing.length) console.log(`Zonder ${missing.map((c) => c.CardNumber).join(', ')}. Start dit bestand later opnieuw voor dezelfde editie om die alsnog te proberen.`);
console.log('Ververs de speelpagina om de editie te zien. Jaartallen zoek je op met zoek-jaartallen.bat.');
process.exit(0);
