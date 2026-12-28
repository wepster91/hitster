// Verwerkt data/years-research.json tot nagekeken jaartallen in
// verified-years.json. Jaren die daar al door de gebruiker in staan, blijven.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const [input = path.join(root, 'data', 'years-research.json')] = process.argv.slice(2);
const FILE = path.join(root, 'verified-years.json');
const research = JSON.parse(fs.readFileSync(input, 'utf8'));
const verified = Object.fromEntries(Object.entries(JSON.parse(fs.readFileSync(FILE, 'utf8'))).filter(([, v]) => !v.research));

let own = false; // regels onder '# @eigen kennis' zijn nog niet door een bron bevestigd
const overrides = fs
  .readFileSync(path.join(root, 'tools', 'year-overrides.txt'), 'utf8')
  .split(/\r?\n/)
  .map((l) => {
    if (l.startsWith('# @')) own = true;
    if (!l.trim() || l.startsWith('#')) return null;
    const at = l.lastIndexOf(' = ');
    return { key: l.slice(0, at).toLowerCase(), year: Number(l.slice(at + 3)) || null, used: 0, own };
  })
  .filter(Boolean);

export function choose({ wikipedia, musicbrainz, spotify }) {
  const [w, m, s] = [wikipedia?.year, musicbrainz?.year, spotify?.year];
  if (w && w === m) return [w, 'Wikipedia+MusicBrainz'];
  // Een eerder jaar bij MusicBrainz is dan bijna altijd een promo, demo of tv-optreden;
  // de echte uitzonderingen staan in year-overrides.txt.
  if (w && w === s) return [w, 'Wikipedia+Spotify'];
  // Album (MusicBrainz + Spotify) vóór de single van Wikipedia: het album telt.
  if (m && m === s && !(w < m)) return [m, 'MusicBrainz+Spotify'];
  // Single hooguit een jaar vóór het album: de single telt.
  if (w && m && m - w === 1) return [w, 'Wikipedia, album later'];
  // MusicBrainz kent soms alleen latere uitgaven van een oud nummer.
  if (w && m > w && s > w) return [w, 'Wikipedia'];
  if (w && !m) return s && s < w ? [s, 'Spotify, single later'] : [w, 'Wikipedia'];
  return null;
}

/** Nog open: liever een jaar dat misschien niet klopt dan geen jaar. Herkenbaar aan de bron 'Te controleren'. */
export function guess({ wikipedia, musicbrainz, spotify }) {
  const year = wikipedia?.year || Math.min(...[musicbrainz?.year, spotify?.year].filter(Boolean));
  return Number.isFinite(year) ? [year, 'Te controleren'] : null;
}

const count = {};
const open = [];
const check = []; // twee bronnen spreken een eigen keuze tegen
for (const [id, x] of Object.entries(research)) {
  if (verified[id]) continue;
  const name = `${x.artists[0]} - ${x.title}`;
  const o = overrides.filter((v) => name.toLowerCase().startsWith(v.key)).sort((a, b) => b.key.length - a.key.length)[0];
  if (o) o.used++;
  const auto = choose(x.sources);
  if (o?.own && auto && auto[0] !== o.year) check.push(`${name}: ${o.year}, bronnen zeggen ${auto[0]}`);
  // Eigen kennis die nu door bronnen is bevestigd, telt als bevestigd.
  const sure = o && !(o.own && auto?.[0] === o.year) ? o.year && [o.year, o.own ? 'Eigen kennis' : 'Handmatig beoordeeld'] : auto;
  const pick = sure || guess(x.sources);
  const kind = pick ? pick[1] : 'nog open';
  count[kind] = (count[kind] || 0) + 1;
  if (pick) verified[id] = { year: pick[0], source: pick[1], research: true };
  if (!sure) open.push(`${pick ? pick[0] : '????'}  ${name} ` + ' ' + ['wikipedia', 'musicbrainz', 'spotify'].map((k) => `${k[0].toUpperCase()}${x.sources[k]?.year || '-'}`).join(' '));
}
fs.writeFileSync(FILE, JSON.stringify(verified, null, 1));
console.log(count);
console.log('niet gebruikt:', overrides.filter((o) => !o.used).map((o) => o.key));
console.log('nog eens bekijken:', check);
fs.writeFileSync(path.join(path.dirname(input), 'years-open.txt'), open.sort().join('\n'));
