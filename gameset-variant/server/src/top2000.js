// Top 2000: de lijst van NPO Radio 2 (top2000.json), gekoppeld aan de kaarten van de eigen
// edities. Alleen nummers waarvan er een kaart is, komen in het spel; de rest telt mee in de stellingen.
// Nieuwe lijst? Vervang top2000.json; het koppelen gaat vanzelf.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { SPOTIFY_ID, knownYear, listGamesets, readGameset, yearsVersion } from './gamesets.js';
import { WEETJES } from './weetjes.js';

export const TOP_SKU = 'top2000';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const FILE = path.join(root, 'top2000.json');
export const EXTRA = process.env.TOP2000_SPOTIFY || path.join(root, 'top2000-spotify.json');
const VERSION = /\b(live|unplugged|acoustic|akoestisch\w*|orchestral|remix|mix|karaoke|instrumental)\b/i;

const plain = (s) => String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ø/g, 'o').replace(/ß/g, 'ss').replace(/&/g, ' and ');
const squash = (s) => s.replace(/\bthe\b/g, '').replace(/[^a-z0-9]/g, '');
export const titleKey = (s) => squash(plain(s).replace(/\s*[([].*?[)\]]/g, '').split(/\s+[-/]\s+/)[0]) || squash(plain(s));
/** Losse artiesten uit een naam; de eerste is de hoofdartiest. */
export const artistKeys = (s) => {
  const parts = plain(s).split(/\s*(?:,|\/(?!dc)|\band\b|\bft\b\.?|\bfeat\b\.?|\bfeaturing\b|\bvs\b\.?|\bmet\b|\ben\b|\bwith\b|\bx\b)\s*/);
  return [...new Set([...parts, plain(s).replace(/ and /g, ' ')].map(squash).filter(Boolean))];
};
// Artiesten in de lijst van 2026 waarvan geen enkele editie het type kent; de rest daarvan is een groep.
const SOLO = new Set("2Pac|Alan Walker|Amanda Marshall|Andrea Bocelli|B.B. King|Barbara Pravi|Barry Ryan|Ben Howard|Bente|Beth Hart|Black|Bonnie Raitt|Carole King|Cat Stevens|Chappell Roan|Chris Stapleton|Chris de Burgh|DJ Paul Elstak|Damien Rice|Daniël Lohues|Danny Vera|Dean Lewis|Djo|Duncan Browne|Eddie Vedder|Ede Staal|Eefje de Visser|Ella Langley|Elvis Costello|Etta James|Eva Cassidy|Fish|Floor Jansen|Frank Ocean|Froukje|Gigi D'agostino|Gilbert Bécaud|Gracie Abrams|Gé Reinders|Harrie Jekkers|Iggy Pop|Jackson Browne|James Taylor|Jamie Miller|Janis Ian|Jason Paige|Jean Michel Jarre|Jeff Buckley|Jim Croce|Joe Jackson|John Farnham|John Hiatt|Jonathan Jeremiah|Joni Mitchell|Julio Iglesias|Karin Bloemen|Kenny Rogers|Kim Wilde|LP|Lee Towers|Leonard Cohen|Lex Uiting|Lisa Lois|Ludovico Einaudi|Luke Combs|Maarten van Roozendaal|Marc Cohn|Marco Borsato|Mark Knopfler|Melanie|Melissa Etheridge|Michael Kiwanuka|Natasha Bedingfield|Nina Hagen|Norah Jones|Olivia Dean|Otis Redding|Paolo Conte|Paolo Nutini|Paul Kalkbrenner|Paul Weller|Rag'n'Bone Man|Ralph McTell|Robert Long|Robert Miles|Rufus Wainwright|Rutger van Barneveld|Sam Fender|Sienna Spiro|Snowy White|Sophie Straat|Spinvis|Stevie Ray Vaughan|Sting|Tanita Tikaram|Tom Petty|Tom Waits|Tori Amos|Typhoon|Vance Joy|Willie Nelson|Xavier Rudd|YUNGBLUD|Yann Tiersen|Zach Bryan|Zucchero|Youp van 't Hek|Frans Halsema|Claudia de Breij|Michel Fugain|Paul de Leeuw|Al Stewart|Coolio|Jaap Reesema|Pommelien Thijs|Hannah Mae|Valensia|Ennio Morricone|Meau|Enya|Henk Westbroek|Art Garfunkel|Herman Brood|Joost|Dermot Kennedy|Chi Coltrane|Sef|Maaike Ouboter|Drs. P|Maan|Dotan|Robert Plant|Roberta Flack|Alain Clark|René Karst|Ronan Keating|Grace Jones|John Miles|Owl City".split('|').map((a) => artistKeys(a).at(-1)));
// Hier spreken de kaarten elkaar tegen of klopt de kaart niet.
const FIXED = new Map(Object.entries({ 'The Beatles': 'group', 'Bon Jovi': 'group', 'The Offspring': 'group', 'Elvis Presley': 'solo', 'Jimi Hendrix': 'solo', 'Alice Cooper': 'solo', '2Pac': 'solo', 'Guus Meeuwis': 'solo', Kyteman: 'solo', Roxette: 'group', Triggerfinger: 'group', Jamiroquai: 'group' }).map(([a, t]) => [artistKeys(a).at(-1), t]));
const cleanTitle = (s) => s.replace(/\s*\((albumversie|album version|single version|singleversie)\)/i, '');

/** Lijst en kaarten koppelen: zelfde titel, de hoofdartiest doet mee en geen live- of remixversie door elkaar. */
export function matchCards(list, cards) {
  const byTitle = new Map();
  for (const c of cards) byTitle.set(titleKey(c.title), [...(byTitle.get(titleKey(c.title)) || []), c]);
  const taken = new Set();
  const out = [];
  for (const s of list) {
    const want = artistKeys(s.artist);
    const best = (byTitle.get(titleKey(s.title)) || [])
      .filter((c) => !taken.has(c.spotify) && VERSION.test(c.title) === VERSION.test(s.title))
      .map((c) => {
        const have = new Set(c.artists.flatMap(artistKeys));
        const same = want.filter((a) => have.has(a)).length;
        return { c, first: want.some((a, i) => i === 0 && have.has(a)) || have.has(want.at(-1)), score: same / (want.length + have.size - same) };
      })
      .filter((m) => m.first)
      .sort((a, b) => b.score - a.score)[0];
    if (!best) continue;
    taken.add(best.c.spotify);
    out.push({ ...s, card: best.c });
  }
  return out;
}

/** Spotify-nummers voor plekken zonder Hitster-kaart, gemaakt door tools/top2000-spotify.js: plek -> id. */
export function readExtra(file = EXTRA) {
  try {
    const { ids } = JSON.parse(fs.readFileSync(file, 'utf8'));
    return Object.fromEntries(Object.entries(ids || {}).filter(([pos, id]) => /^\d{1,4}$/.test(pos) && SPOTIFY_ID.test(id)));
  } catch {
    return {}; // nog niet aangevuld
  }
}

export function readList() {
  const raw = JSON.parse(fs.readFileSync(FILE, 'utf8'));
  return { year: raw.year, list: raw.list.map(([pos, title, artist, year]) => ({ pos, title: cleanTitle(title), artist, year, keys: artistKeys(artist) })) };
}
/** Alle kaarten van de edities, elk Spotify-nummer één keer. */
export const editionCards = () => [...new Map(listGamesets().flatMap(({ sku }) => readGameset(sku).map((c) => [c.spotify, { ...c, sku }]))).values()];

/** Lijst + kaarten + aanvulling. Een nummer met een Hitster-kaart houdt altijd die kaart. */
export function combine(list, cards, extra) {
  const matched = new Map(matchCards(list, cards).map((s) => [s.pos, s]));
  const byId = new Map(cards.map((c) => [c.spotify, c]));
  const used = new Set([...matched.values()].map((s) => s.card.spotify));
  return list.flatMap((s) => {
    if (matched.has(s.pos)) return [matched.get(s.pos)];
    const id = extra[s.pos];
    if (!id || used.has(id)) return [];
    used.add(id);
    return [{ ...s, card: byId.get(id) || { spotify: id, title: s.title, artists: [s.artist] } }];
  });
}

/** Solo of groep bij artiesten zonder kaart; null = niet zeker, dan beoordelen de spelers het zelf. */
function typeOf(song, known, year) {
  if (song.keys.length > 2) return 'group'; // samenwerking
  const key = song.keys.at(-1);
  if (FIXED.has(key)) return FIXED.get(key);
  if (song.card.artist_type) return song.card.artist_type;
  if (known.has(key)) return known.get(key);
  if (SOLO.has(key)) return 'solo';
  return year === 2026 ? 'group' : null; // voor deze lijst zijn alle namen nagelopen
}

let cache = null;
const stamp = (file) => {
  try {
    return fs.statSync(file).mtimeMs;
  } catch {
    return 0;
  }
};
function data() {
  const key = [yearsVersion(), stamp(FILE), stamp(EXTRA), ...listGamesets().map((g) => `${g.sku}:${g.count}`)].join();
  if (cache?.key === key) return cache;
  const { year, list } = readList();
  const cards = editionCards();
  const known = new Map();
  for (const c of cards) if (c.artist_type && c.artists?.length === 1) known.set(artistKeys(c.artists[0]).at(-1), c.artist_type);
  // Heeft een nummer een Hitster-kaart, dan is het jaartal daarvan leidend.
  const songs = combine(list, cards, readExtra()).map((s) => ({ ...s, year: (s.card.sku && knownYear(s.card.spotify)) || s.year, type: typeOf(s, known, year) }));
  cache = { key, year, list, songs, byId: new Map(songs.map((s) => [s.card.spotify, s])) };
  return cache;
}

/** Zelfde vorm als een editie: het kaartnummer is de plek in de lijst. hitster = echte kaart (editie/nummer). */
export function topGameset() {
  const { year, songs } = data();
  return {
    sku: TOP_SKU,
    list: year,
    cards: songs.map((s) => ({ card_number: String(s.pos).padStart(5, '0'), spotify: s.card.spotify, title: s.title, artists: [s.artist], ...(s.card.sku ? { hitster: `${s.card.sku}/${String(s.card.card_number).padStart(5, '0')}` } : {}) })),
    years: Object.fromEntries(songs.map((s) => [s.card.spotify, s.year])),
    types: Object.fromEntries(songs.filter((s) => s.type).map((s) => [s.card.spotify, s.type])),
  };
}

/** Voor de lijst met edities: hoeveel nummers, en hoeveel daarvan een echte Hitster-code hebben. */
export function topSummary() {
  const { songs, year } = data();
  return { sku: TOP_SKU, count: songs.length, hitster: songs.filter((s) => s.card.sku).length, list: year };
}

/** Kaart bij een Spotify-nummer dat alleen in de Top 2000 zit. */
export function topCard(id) {
  const s = data().byId.get(id);
  return s ? { spotify: id, title: s.title, artists: [s.artist], year: s.year } : null;
}

const pick = (list, rnd) => list[Math.floor(rnd() * list.length)];

/** Alle stellingen die bij dit nummer gemaakt kunnen worden, met of ze waar zijn. */
export function factsFor(song, list, songs, year, rnd = Math.random) {
  const facts = [];
  const add = (text, truth) => facts.push({ text, truth });
  const own = WEETJES.filter(([artist]) => song.keys.includes(artistKeys(artist).at(-1))).map(([, text, truth]) => ({ text, truth, own: true }));
  const exact = list.filter((s) => s.artist === song.artist);
  const wide = list.filter((s) => s.keys.some((k) => song.keys.includes(k)));
  // Samenwerkingen maken tellen dubbelzinnig: alleen aantallen die hoe dan ook kloppen.
  // Steeds het dichtstbijzijnde aantal, anders is het te makkelijk.
  const steps = [3, 5, 8, 10, 15, 20, 25];
  const enough = (n) => `${song.artist} heeft dit jaar minstens ${n} nummers in de Top 2000.`;
  const yes = steps.filter((n) => exact.length >= n).at(-1);
  const no = steps.find((n) => wide.length < n);
  if (yes) add(enough(yes), true);
  if (no) add(enough(no), false);
  if (exact.length > 1) {
    if (wide.every((s) => s.pos >= song.pos)) add(`Dit is het hoogst genoteerde nummer van ${song.artist}.`, true);
    else if (exact.some((s) => s.pos < song.pos)) add(`Dit is het hoogst genoteerde nummer van ${song.artist}.`, false);
  }
  if (song.pos > 100) add('Dit nummer staat in de bovenste helft van de lijst.', song.pos <= 1000);
  for (const truth of [true, false]) {
    const other = pick(songs.filter((s) => (truth ? s.pos - song.pos : song.pos - s.pos) >= 50), rnd);
    if (other) add(`Dit nummer staat hoger dan ${other.title} van ${other.artist}.`, truth);
    const age = pick(songs.filter((s) => (truth ? s.year - song.year : song.year - s.year) >= 3 && s.pos <= 1000), rnd);
    if (age) add(`Dit nummer is ouder dan ${age.title} van ${age.artist}.`, truth);
  }
  return [...own, ...facts];
}

/** Eén stelling; waar en niet waar komen even vaak voor. */
export function topFact(pos, rnd = Math.random) {
  const { list, songs, year } = data();
  const song = songs.find((s) => s.pos === pos);
  if (!song) return null;
  const want = rnd() < 0.5;
  const facts = factsFor(song, list, songs, year, rnd);
  const all = facts.some((f) => f.truth === want) ? facts.filter((f) => f.truth === want) : facts; // bovenaan de lijst kan soms maar één van de twee
  const [own, other] = [all.filter((f) => f.own), all.filter((f) => !f.own)];
  const { text, truth } = pick(own.length && (!other.length || rnd() < 0.7) ? own : other, rnd);
  return { text: text.replace(/\.\.$/, '.'), truth };
}
