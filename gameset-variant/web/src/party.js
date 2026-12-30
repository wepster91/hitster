// Spelregels van Alles uit de kast ('party'): teams, speelbord en vijf soorten opdrachten.
// Zonder DOM of React (getest in test/party.test.js).
import { shuffle } from './deck.js';
import { isFree, takeSeat } from './seats.js';
import { CARDS } from './partycards.js';

export const PARTY_SKU = 'party';
export const PARTY_SECONDS = 30;
export const MIN_TEAMS = 2;
export const MAX_TEAMS = 4;
export const CATS = {
  same: { name: 'Samen zeggen', css: '#ffd23f', icon: '=', task: 'Twee teamleden tellen samen tot drie en zeggen dan tegelijk hetzelfde antwoord.', tip: 'Overleggen mag niet. Eén poging.' },
  act: { name: 'Uitbeelden', css: '#35d6c8', icon: '✋', task: 'Eén speler beeldt het uit met gebaren en geluiden. Het team raadt.', tip: 'Praten mag niet, geluiden nadoen wel.' },
  quiz: { name: 'Weetvraag', css: '#ff8a5c', icon: '?', task: 'Eén speler leest de vraag voor. Het team overlegt.', tip: 'Eén antwoord geven, dus kies goed.' },
  draw: { name: 'Tekenen', css: '#9be15d', icon: '✎', task: 'Eén speler tekent. Het team raadt.', tip: 'Geen letters of cijfers, niet praten en geen gebaren.' },
  ban: { name: 'Niet zeggen', css: '#b99bff', icon: '!', task: 'Eén speler omschrijft het woord. Het team raadt.', tip: 'De vier woorden eronder zijn verboden, en ook delen van het woord zelf.' },
};
export const CAT_KEYS = Object.keys(CATS);
/** Bij deze opdrachten mag het eigen team de kaart niet zien. */
export const isSecret = (cat) => ['act', 'draw', 'ban'].includes(cat);

// ---------- speelbord ----------
// 0 = midden, 1-5 hoofdvakjes, 6-10 tussenvakjes, 11-40 de buitenring.
const SECTORS = 5;
const RING = 30;
const ringAt = (i) => 11 + (((i % RING) + RING) % RING);
function makeBoard() {
  const at = (r, deg) => [500 + r * Math.sin((deg * Math.PI) / 180), 500 - r * Math.cos((deg * Math.PI) / 180)].map(Math.round);
  const cat = (s, k) => CAT_KEYS[(s + k) % 5];
  const nodes = [{ kind: 'mid', x: 500, y: 500, next: [1, 2, 3, 4, 5] }];
  for (let s = 0; s < SECTORS; s++) {
    const [x, y] = at(152, s * 72);
    nodes[1 + s] = { kind: 'main', cat: cat(s, 0), x, y, next: [6 + s] };
    const [a, b] = at(292, s * 72);
    nodes[6 + s] = { kind: 'cat', cat: cat(s, 3), x: a, y: b, next: [1 + s, ringAt(s * 6)] };
  }
  for (let i = 0; i < RING; i++) {
    const [s, o] = [Math.floor(i / 6), i % 6];
    const [x, y] = at(432, i * 12);
    const next = [ringAt(i - 1), ringAt(i + 1), ...(o === 0 ? [6 + s] : [])];
    nodes[11 + i] = o === 3 ? { kind: 'dice', x, y, next } : { kind: 'cat', cat: cat(s, [1, 2, 0, 0, 3, 4][o]), x, y, next };
  }
  return nodes;
}
export const BOARD = makeBoard();

/** Vakjes die je met precies zoveel stappen bereikt, zonder terug te lopen of door het midden te gaan. */
export function reachable(from, steps) {
  const ends = new Set();
  const walk = (at, prev, left) => {
    if (!left) return ends.add(at);
    for (const n of BOARD[at].next) if (n !== prev && n !== 0) walk(n, at, left - 1);
    return undefined;
  };
  walk(from, null, steps);
  return [...ends].sort((a, b) => a - b);
}

/** De vakjes waar de pion overheen loopt, met begin en eind erbij. */
export function pathTo(from, to, steps) {
  const walk = (at, prev, left) => {
    if (!left) return at === to ? [at] : null;
    for (const n of BOARD[at].next) {
      const rest = n !== prev && n !== 0 && walk(n, at, left - 1);
      if (rest) return [at, ...rest];
    }
    return null;
  };
  return walk(from, null, steps) || [from, to];
}

// ---------- spel ----------
const clean = { die: null, options: [], task: null, startedAt: null };
const team = { pos: 0, discs: [], score: 0 };

/** Kaarten per soort, met nummers in plaats van tekst zodat de stand klein blijft. */
export const newCards = (order = (n) => shuffle(Array.from({ length: n }, (_, i) => i))) => Object.fromEntries(CAT_KEYS.map((c) => [c, { order: order(CARDS[c].length, c), pos: 0 }]));

export function createParty({ names = ['', ''], quick = false, cards = newCards(), id = Math.random().toString(36).slice(2, 8) }) {
  return {
    sku: PARTY_SKU,
    mode: 'party',
    goal: null,
    id,
    lead: true,
    quick, // elke goede opdracht levert de kleur op, niet alleen op een hoofdvakje
    players: names.map((name, i) => ({ ...team, name: name.trim() || `Speler ${i + 1}` })),
    turn: 0,
    phase: 'lobby', // lobby -> roll -> move -> ready -> run -> roll ..., final = eindopdracht kiezen
    cards,
    ...clean,
    last: null,
    walk: null, // laatste loopje, alleen voor de animatie
    step: 0, // telt elke zet, zodat dubbel tikken niet dubbel telt
    deck: { order: [], pos: 0 },
    winner: null,
    dealt: true,
    revealed: false,
    slot: null,
    tries: [],
    undo: null,
  };
}

export function joinParty(g, name, seat = null) {
  if (seat === null && g.players.length >= MAX_TEAMS) throw new Error(`Er doen al ${MAX_TEAMS} teams mee`);
  return takeSeat(g, name, seat, (s) => [s, { ...team }]);
}

export const teamsOf = (g) => g.players.flatMap((p, i) => (isFree(p) ? [] : [i]));
export const enoughTeams = (g) => teamsOf(g).length >= MIN_TEAMS;
export const cardOf = (task) => (task ? CARDS[task.cat][task.card] : null);
const live = (g, ...phases) => g.winner === null && phases.includes(g.phase);
const step = (g) => ({ ...g, step: g.step + 1 });
const hasAll = (p) => p.discs.length === CAT_KEYS.length;

function nextTeam(g) {
  const list = teamsOf(g);
  return list[(list.indexOf(g.turn) + 1) % list.length] ?? g.turn;
}
/** Begin van een beurt: gooien, of de eindopdracht als het team in het midden staat. */
const begin = (g, turn) => ({ ...g, ...clean, turn, phase: hasAll(g.players[turn]) ? 'final' : 'roll' });

export function startParty(g, rnd = Math.random) {
  if (!live(g, 'lobby') || !enoughTeams(g)) return g;
  const list = teamsOf(g);
  return begin(step(g), list[Math.floor(rnd() * list.length)]);
}

export function roll(g, rnd = Math.random) {
  if (!live(g, 'roll')) return g;
  const die = 1 + Math.floor(rnd() * 6);
  const taken = new Set(teamsOf(g).filter((i) => i !== g.turn).map((i) => g.players[i].pos));
  const options = reachable(g.players[g.turn].pos, die).filter((n) => !taken.has(n));
  if (!options.length) return { ...begin(step(g), nextTeam(g)), last: { team: g.turn, stuck: true, die } };
  return { ...step(g), die, options, phase: 'move', last: null };
}

function draw(g, cat, final = false) {
  let d = g.cards[cat];
  if (d.pos >= d.order.length) d = { order: shuffle(d.order), pos: 0 };
  return { ...g, options: [], phase: 'ready', startedAt: null, cards: { ...g.cards, [cat]: { ...d, pos: d.pos + 1 } }, task: { cat, card: d.order[d.pos], final, key: `${g.id}:${g.step}` } };
}

export function moveTo(g, node) {
  if (!live(g, 'move') || !g.options.includes(node)) return g;
  const next = { ...step(g), walk: { team: g.turn, key: g.step, path: pathTo(g.players[g.turn].pos, node, g.die) }, players: g.players.map((p, i) => (i === g.turn ? { ...p, pos: node } : p)) };
  if (BOARD[node].kind === 'dice') return { ...next, ...clean, phase: 'roll', last: { team: g.turn, again: true } };
  return draw(next, BOARD[node].cat);
}

/** Andere kaart van dezelfde soort, zolang de tijd nog niet loopt. */
export const otherCard = (g) => (live(g, 'ready') ? draw(step(g), g.task.cat, g.task.final) : g);
export const startTask = (g) => (live(g, 'ready') ? { ...step(g), phase: 'run', startedAt: Date.now() } : g);

/** Eindopdracht: de andere teams kiezen de soort. */
export const chooseFinal = (g, cat) => (live(g, 'final') && CATS[cat] ? draw(step(g), cat, true) : g);

/** Oordeel van de tegenstanders. */
export function judge(g, ok) {
  if (!live(g, 'run')) return g;
  const { cat, final } = g.task;
  const p = g.players[g.turn];
  const disc = ok && !final && !p.discs.includes(cat) && (g.quick || BOARD[p.pos].kind === 'main');
  const last = { team: g.turn, ok, cat, card: g.task.card, disc, final };
  if (ok && final) return { ...step(g), ...clean, last, phase: 'done', winner: g.turn };
  const discs = disc ? [...p.discs, cat] : p.discs;
  const done = disc && discs.length === CAT_KEYS.length;
  const next = { ...step(g), last: { ...last, all: done }, players: g.players.map((t, i) => (i === g.turn ? { ...t, discs, score: discs.length, pos: done ? 0 : t.pos } : t)) };
  return begin(next, ok ? g.turn : nextTeam(g));
}

/** Een team reageert niet: de beurt gaat door. */
export const skipParty = (g) => (live(g, 'roll', 'move', 'ready', 'run', 'final') ? { ...begin(step(g), nextTeam(g)), last: { team: g.turn, skipped: true } } : g);

export const againParty = (g) => (g.winner === null ? g : { ...createParty({ names: g.players.map((p) => p.name), quick: g.quick, cards: g.cards }), code: g.code });
