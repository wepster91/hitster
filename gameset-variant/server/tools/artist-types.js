// Zet bij alle edities per kaart of het een soloartiest of groep is (artist_type),
// uit de database van Hitster. Eén keer draaien is genoeg: daarna staat het lokaal,
// en voeg-editie-toe.bat vult het bij nieuwe edities zelf in.
//   node tools/artist-types.js [al gedownloade gameset_database.json]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { fillArtistTypes, typesFor } from '../src/artists.js';
import { fetchWithTimeout } from '../src/util.js';

const DATABASE = 'https://hitster.jumboplay.com/hitster-assets/gameset_database.json';
const DIR = process.env.GAMESETS_DIR || path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'gamesets');

let database;
try {
  if (process.argv[2]) database = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
  else {
    console.log('Database van Hitster ophalen...');
    const res = await fetchWithTimeout(DATABASE, {}, 90_000);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    database = await res.json();
  }
} catch (e) {
  console.error(`De database is niet opgehaald: ${e.message}\nEr is niets gewijzigd.`);
  process.exit(1);
}

const sets = fs
  .readdirSync(DIR)
  .filter((f) => /^[a-z]{4}\d{4}\.json$/.test(f))
  .sort()
  .map((f) => ({ f, cards: JSON.parse(fs.readFileSync(path.join(DIR, f), 'utf8').replace(/^\uFEFF/, '')) }));
for (const { f, cards } of sets) {
  if (!fillArtistTypes(cards, database)) continue;
  const file = path.join(DIR, f);
  fs.writeFileSync(`${file}.tmp`, JSON.stringify(cards, null, 4));
  fs.renameSync(`${file}.tmp`, file);
}
const all = sets.flatMap((s) => s.cards);
console.log('\nEditie      kaarten   uit database   samen met afgeleid');
for (const { f, cards } of sets)
  console.log(`${f.slice(0, -5).padEnd(12)}${String(cards.length).padEnd(10)}${String(cards.filter((c) => c.artist_type).length).padEnd(15)}${Object.keys(typesFor(cards, all)).length}`);
console.log('\nKlaar. Solo of groep staat nu in de editiebestanden op deze pc.');
