// Zoekt voor alle kaarten zonder nagekeken jaartal het releasejaar op in
// Wikipedia (en/nl/de), MusicBrainz en Spotify, en bewaart alle uitkomsten in
// data/years-research.json. Past zelf geen jaartallen in de app aan.
// Te onderbreken: een volgende keer gaat het verder waar het was.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createLimiter, fetchWithTimeout, sleep } from '../src/util.js';
import { scrapeTrackMeta } from '../src/spotify.js';
import { baseTitle, decide, isOtherVersion, musicbrainzYear, pageTitles, pagesWithAliases, wikipediaYear } from '../src/research.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const GAMESETS = path.join(root, 'gamesets');
const DATA = process.env.DATA_DIR || path.join(root, 'data');
const OUT = path.join(DATA, 'years-research.json');
const LOG = path.join(DATA, 'years-research.log');
const LIMIT = Number(process.argv[2]) || Infinity; // voor een korte proef
const UA = process.env.MUSICBRAINZ_UA || 'hitster-gameset-app/1.0 (private home use)';

const readJson = (f, fallback) => {
  try {
    return JSON.parse(fs.readFileSync(f, 'utf8'));
  } catch {
    return fallback;
  }
};
const verified = readJson(path.join(root, 'verified-years.json'), {});
const result = readJson(OUT, {});

const todo = new Map();
for (const f of fs.readdirSync(GAMESETS).sort()) {
  if (!f.endsWith('.json')) continue;
  for (const c of readJson(path.join(GAMESETS, f), [])) {
    // jaren uit eerder zoekwerk (research) mogen nog door een tweede bron worden bevestigd
    if (verified[c.spotify] && !verified[c.spotify].research) continue;
    const e = todo.get(c.spotify) || { id: c.spotify, title: c.title, artists: c.artists, album: c.album, cards: [] };
    e.cards.push(`${f.slice(0, 8)}/${c.card_number}`);
    todo.set(c.spotify, e);
  }
}
const songs = [...todo.values()].slice(0, LIMIT);
for (const s of songs) {
  let old = result[s.id];
  // Staan de artiesten er nu anders in, dan opnieuw zoeken; het Spotify-jaar blijft.
  if (old && old.artists?.join() !== s.artists?.join() && old.artists?.length !== s.artists?.length)
    old = { sources: old.sources?.spotify ? { spotify: old.sources.spotify } : {} };
  result[s.id] = { title: s.title, artists: s.artists, album: s.album, cards: s.cards, otherVersion: isOtherVersion(s.title), sources: old?.sources || {}, wikiTitles: old?.wikiTitles || false };
}

function save() {
  fs.mkdirSync(DATA, { recursive: true });
  for (const r of Object.values(result)) Object.assign(r, decide(r.sources));
  fs.writeFileSync(`${OUT}.tmp`, JSON.stringify(result, null, 1));
  fs.renameSync(`${OUT}.tmp`, OUT);
}

fs.mkdirSync(DATA, { recursive: true });
const log = (text) => fs.appendFileSync(LOG, `${new Date().toISOString()} ${text}\n`);

/** JSON ophalen; bij drukte wachten zolang de bron vraagt. */
async function getJson(limit, url, { tries = 6, pause = 5000 } = {}) {
  for (let i = 1; ; i++) {
    let why;
    let wait = pause * i;
    try {
      const res = await limit(() => fetchWithTimeout(url, { headers: { 'User-Agent': UA, Accept: 'application/json' } }, 30000));
      if (res.ok) {
        const body = await res.json();
        if (!body.error) return body;
        why = typeof body.error === 'string' ? body.error : body.error.info;
      } else {
        why = `HTTP ${res.status}`;
        const after = Number(res.headers.get('retry-after'));
        if (after > 0) wait = Math.min(after, 120) * 1000 + 500;
      }
    } catch (e) {
      why = e.name === 'AbortError' ? 'time-out' : e.message;
    }
    log(`${new URL(url).hostname} poging ${i}: ${why}, wacht ${wait} ms`);
    if (i >= tries) throw new Error(why);
    await sleep(wait);
  }
}

const wikiLimit = createLimiter(1000);
const mbLimit = createLimiter(1100);
const q = encodeURIComponent;
const src = (s) => result[s.id].sources;
const GERMAN = /aaaa00(02|12|15)\//;

/** Stap 1: paginanamen raden en tot 48 tegelijk opvragen. */
async function wikipediaByTitle() {
  for (const lang of ['en', 'nl', 'de']) {
    const open = songs.filter((s) => src(s).wikipedia === undefined && !result[s.id].wikiTitles);
    const p = (progress[`wikipedia-${lang}`] = { done: 0, total: open.length, errors: 0, last: '' });
    let group = [];
    let titles = new Set();
    const flush = async () => {
      if (!group.length) return;
      const url = `https://${lang}.wikipedia.org/w/api.php?action=query&titles=${q([...titles].join('|'))}&redirects=1&prop=revisions&rvprop=content&rvslots=main&rvsection=0&format=json&formatversion=2`;
      let next = '';
      const pages = [];
      try {
        do {
          const body = await getJson(wikiLimit, url + next);
          pages.push(...pagesWithAliases(body.query));
          next = body.continue ? `&${new URLSearchParams(body.continue)}` : '';
        } while (next);
        for (const s of group) {
          const hit = wikipediaYear(pages, baseTitle(s.title), s.artists);
          if (hit) src(s).wikipedia = { ...hit, lang };
        }
      } catch (e) {
        p.errors += group.length;
        p.last = e.message;
        for (const s of group) s.failed = true;
      }
      p.done += group.length;
      group = [];
      titles = new Set();
    };
    for (const s of open) {
      const mine = pageTitles(lang, baseTitle(s.title), s.artists[0]);
      if (titles.size + mine.length > 48) await flush();
      mine.forEach((x) => titles.add(x));
      group.push(s);
    }
    await flush();
  }
  for (const s of songs) if (!s.failed) result[s.id].wikiTitles = true;
}

/** Stap 2: wat niet gevonden is, via de zoekfunctie. */
async function wikipedia(s) {
  const title = baseTitle(s.title);
  const second = s.cards.some((c) => GERMAN.test(c)) ? ['de', 'Lied'] : ['nl', 'single'];
  for (const [lang, word] of [['en', 'song'], second]) {
    const search = `"${title.replace(/"/g, '')}" ${s.artists[0]} ${word}`;
    const url = `https://${lang}.wikipedia.org/w/api.php?action=query&generator=search&gsrsearch=${q(search)}&gsrlimit=3&prop=revisions&rvprop=content&rvslots=main&format=json&formatversion=2`;
    const hit = wikipediaYear((await getJson(wikiLimit, url)).query?.pages, title, s.artists);
    if (hit) return { ...hit, lang };
  }
  return null;
}

async function musicbrainz(s) {
  const title = baseTitle(s.title);
  const esc = (t) => t.replace(/(["\\])/g, '\\$1');
  const query = `recording:"${esc(title)}" AND artist:"${esc(s.artists[0])}"`;
  // MusicBrainz is vaak heel even te druk; kort wachten helpt dan het best.
  const body = await getJson(mbLimit, `https://musicbrainz.org/ws/2/recording?query=${q(query)}&fmt=json&limit=100`, { tries: 15, pause: 700 });
  return musicbrainzYear(body.recordings, title, s.artists);
}
/** Eerst de nummers waarvoor MusicBrainz de tweede bron moet zijn. */
const mbRank = (s) => {
  const { wikipedia: w, spotify: sp } = src(s);
  if (w && sp && w.year === sp.year) return 2; // al twee bronnen
  return w || result[s.id].wikiTitles ? 0 : 1;
};

async function spotify(s) {
  const { spotifyYear } = await scrapeTrackMeta(s.id);
  return spotifyYear ? { year: spotifyYear } : null;
}

const progress = {};
async function run(name, lookup, rank) {
  const list = songs.filter((s) => src(s)[name] === undefined);
  const p = (progress[name] = { done: 0, total: list.length, errors: 0, last: '' });
  let row = 0;
  while (list.length) {
    let at = 0;
    if (rank) list.forEach((x, i) => { if (rank(x) < rank(list[at])) at = i; });
    const [s] = list.splice(at, 1);
    try {
      result[s.id].sources[name] = await lookup(s); // null = gezocht, niets gevonden
      row = 0;
    } catch (e) {
      p.errors++; // blijft leeg, dus volgende keer opnieuw
      p.last = e.message;
      if (++row >= 8) {
        p.last += ' - gestopt';
        break;
      }
    }
    p.done++;
  }
}

console.log(`${songs.length} nummers zonder nagekeken jaartal.`);
console.log('Dit duurt een tot enkele uren, afhankelijk van de drukte bij MusicBrainz.');
console.log('Je mag het venster sluiten en later verdergaan.\n');
const show = () => {
  const line = Object.entries(progress).map(([n, p]) => `${n} ${p.done}/${p.total}${p.errors ? ` (${p.errors} mislukt)` : ''}`);
  if (process.stdout.isTTY) console.clear();
  console.log(`Bezig (${new Date().toLocaleTimeString('nl-NL')}):\n  ${line.join('\n  ')}\n\nJe mag dit venster sluiten en later verdergaan.`);
};
const timer = setInterval(() => {
  show();
  save();
}, 5000);
await Promise.all([wikipediaByTitle().then(() => run('wikipedia', wikipedia)), run('musicbrainz', musicbrainz, mbRank), run('spotify', spotify)]);
clearInterval(timer);
show();
save();

const count = {};
for (const s of songs) count[result[s.id].status] = (count[result[s.id].status] || 0) + 1;
console.log('\n\nKlaar. Resultaat:');
const label = { eens: 'twee bronnen gelijk', bijna: 'een jaar verschil', verschil: 'groter verschil', 'een-bron': 'maar een bron', geen: 'niets gevonden' };
for (const [k, text] of Object.entries(label)) console.log(`  ${String(count[k] || 0).padStart(5)}  ${text}`);
const failed = Object.entries(progress).filter(([, p]) => p.errors);
for (const [n, p] of failed) console.log(`\n${n}: ${p.errors} mislukt (${p.last}). Start het bestand nog eens om die opnieuw te proberen.`);
console.log(`\nOpgeslagen in ${OUT}`);
