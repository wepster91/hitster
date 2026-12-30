// Vult de Top 2000 aan met Spotify-nummers voor plekken zonder Hitster-kaart.
// Gebruik: node tools/top2000-spotify.js <tekstbestand met Spotify-links in de volgorde van de lijst>
// Van elk nummer wordt titel en artiest opgezocht; alleen wat bij de lijst past, wordt bewaard.
// Stoppen mag: opgezochte namen blijven bewaard en een volgende keer gaat het verder.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { trackMetaWithLog } from '../src/spotify.js';
import { EXTRA, artistKeys, combine, editionCards, matchCards, readList, titleKey } from '../src/top2000.js';
import { sleep } from '../src/util.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const NAMES = path.join(process.env.DATA_DIR || path.join(root, 'data'), 'top2000-namen.json');

/** Alle track-id's in volgorde; dubbele blijven staan, want de regel is ook de plek. */
export const trackIds = (text) => [...text.matchAll(/(?:open\.spotify\.com\/(?:intl-[a-z-]+\/)?|spotify:)track[/:]([A-Za-z0-9]{22})/gi)].map((m) => m[1]);

/** Links aan plekken koppelen: eerst op titel en artiest, daarna op dezelfde plek als minstens één van de twee klopt. */
export function assign(list, ids, names) {
  const tracks = [...new Set(ids)].filter((id) => names[id]).map((id) => ({ spotify: id, title: names[id].title, artists: [names[id].artist] }));
  const out = Object.fromEntries(matchCards(list, tracks).map((s) => [s.pos, s.card.spotify]));
  const used = new Set(Object.values(out));
  for (const s of list) {
    const id = ids[s.pos - 1];
    if (out[s.pos] || !id || used.has(id) || !names[id]) continue;
    const [a, b] = [titleKey(names[id].title), titleKey(s.title)];
    const sameTitle = a === b || (Math.min(a.length, b.length) >= 4 && (a.startsWith(b) || b.startsWith(a)));
    const have = artistKeys(names[id].artist);
    if (!sameTitle && !s.keys.some((k) => have.includes(k))) continue;
    out[s.pos] = id;
    used.add(id);
  }
  return out;
}

const save = (file, value) => {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(`${file}.tmp`, JSON.stringify(value, null, 1));
  fs.renameSync(`${file}.tmp`, file);
};

async function main() {
  let text = '';
  try {
    text = fs.readFileSync(process.argv[2], 'utf8');
  } catch {
    /* melding hieronder */
  }
  const ids = trackIds(text);
  if (ids.length < 100) {
    console.log(`Ik vond ${ids.length} Spotify-links. Kopieer eerst alle nummers van de afspeellijst en probeer het opnieuw.`);
    process.exit(1);
  }
  const { list } = readList();
  const cards = editionCards();
  let names = {};
  try {
    names = JSON.parse(fs.readFileSync(NAMES, 'utf8'));
  } catch {
    /* eerste keer */
  }
  for (const c of cards) names[c.spotify] = { title: c.title, artist: c.artists.join(', ') };
  const todo = [...new Set(ids)].filter((id) => !names[id]);
  console.log(`${ids.length} links gevonden. Van ${todo.length} nummers zoek ik titel en artiest op bij Spotify.`);
  let failed = 0;
  let row = 0; // mislukt op rij
  for (const [i, id] of todo.entries()) {
    const { meta } = await trackMetaWithLog(id);
    if (meta?.title && meta.artist) {
      names[id] = { title: meta.title, artist: meta.artist };
      row = 0;
    } else {
      failed++;
      row++;
      if (row >= 10) {
        console.log('\nSpotify antwoordt nu niet. Wat er is, blijft bewaard. Probeer het over een kwartier opnieuw; dan gaat het verder.');
        break;
      }
      if (row >= 3) await sleep(5000);
    }
    if (i % 25 === 24 || i === todo.length - 1) {
      save(NAMES, names);
      process.stdout.write(`\r${i + 1} van ${todo.length}   `);
    }
  }
  if (todo.length) save(NAMES, names);
  const extra = assign(list, ids, names);
  save(EXTRA, { source: 'Spotify-links bij de Top 2000', ids: extra });
  const songs = combine(list, cards, extra);
  const have = new Set(songs.map((s) => s.pos));
  const missing = list.filter((s) => !have.has(s.pos));
  const hitster = songs.filter((s) => s.card.sku).length;
  console.log(`\n\nKlaar: ${songs.length} van de ${list.length} nummers doen mee.`);
  console.log(`- ${hitster} met een Hitster-code\n- ${songs.length - hitster} met een Spotify-code`);
  if (failed) console.log(`${failed} nummers konden niet worden opgezocht. Draai dit script nog eens om ze opnieuw te proberen.`);
  if (missing.length) {
    console.log(`\nNog niet gevonden (${missing.length}):`);
    for (const s of missing.slice(0, 40)) console.log(`  ${s.pos}. ${s.artist} - ${s.title}`);
    if (missing.length > 40) console.log(`  en nog ${missing.length - 40}`);
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main();
