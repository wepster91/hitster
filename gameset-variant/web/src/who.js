// Spelregels van Wie ben ik? ('who'): iedereen ziet elkaars kaartje maar niet dat van zichzelf, en
// vindt met ja/nee-vragen uit wie of wat hij is. Zonder DOM of React (getest in test/who.test.js).
import { shuffle } from './deck.js';
import { isFree, takeSeat } from './seats.js';
import { WHO, WHO_CATS } from './whocards.js';

export const WHO_SKU = 'who';
export const MIN_WHO = 2;
export const LIB = ['nl', 'world', 'thing']; // vaste soorten; een kaartje is soort x 1000 + nummer
const OWN = 9000; // eigen kaartjes reizen mee in de spelstand
export const POINTS = [3, 2]; // eerste en tweede die het raden; daarna 1
export const MAX_HINTS = 2;
export const MAX_OWN = 60;

export const idsOf = (cat) => WHO[cat].map((_, i) => LIB.indexOf(cat) * 1000 + i);

/** Eigen kaartjes uit een tekstvak: één per regel, dubbele eruit. */
export function parseOwn(text) {
  const seen = new Set();
  return text.split('\n').map((l) => l.trim().replace(/\s+/g, ' ').slice(0, 40)).filter((l) => l && !seen.has(l.toLowerCase()) && seen.add(l.toLowerCase())).slice(0, MAX_OWN);
}

/** Stapel: om de beurt een kaartje van elke gekozen soort. lists = stapels per soort, own = eigen kaartjes. */
export function whoOrder(lists, own = 0, rnd = shuffle) {
  const all = [...lists.map((l) => [...l]), ...(own ? [rnd(Array.from({ length: own }, (_, i) => OWN + i))] : [])];
  const order = [];
  while (all.some((l) => l.length)) for (const l of rnd(all)) if (l.length) order.push(l.shift());
  return order;
}

export function whoCard(g, id) {
  if (id >= OWN) return { cat: 'own', name: g.own[id - OWN], about: '' };
  const cat = LIB[Math.floor(id / 1000)];
  const [name, about] = WHO[cat][id % 1000];
  return { cat, name, about };
}
/** Hints voor de speler zelf: eerst de omschrijving, dan de beginletters. */
export function hintsFor(g, id) {
  const { cat, name, about } = whoCard(g, id);
  const words = name.split(/[\s-]+/).filter((w) => /[\p{L}\d]/u.test(w));
  return [about ? `${WHO_CATS[cat].name}: ${about}` : `Het zijn ${name.replace(/[^\p{L}\d]/gu, '').length} letters`, `Beginletter${words.length > 1 ? 's' : ''}: ${words.map((w) => w[0].toUpperCase()).join(' ')}`];
}

const blank = { hints: 0, asked: 0, place: 0 }; // place: als hoeveelste geraden (0 = nog niet)
const seated = (g) => g.players.flatMap((p, i) => (isFree(p) ? [] : [i]));
/** Wie nog zoekt. */
export const seekers = (g) => seated(g).filter((i) => !g.players[i].place);
export const enoughForWho = (g) => seated(g).length >= MIN_WHO;

export function createWho({ names, rounds = 3, race = null, order, own = [], id = Math.random().toString(36).slice(2, 8) }) {
  return {
    sku: WHO_SKU,
    mode: 'who',
    goal: race ? null : rounds, // aantal rondes, null = zonder einde
    race, // Tijdrace: aantal minuten per speler, of null voor het gewone spel
    id,
    lead: true,
    players: names.map((name, i) => ({ name: name.trim() || `Speler ${i + 1}`, score: 0, card: null, ...blank, raced: false })),
    turn: 0,
    own,
    deck: { order, pos: 0 },
    round: 0,
    startedAt: null,
    done: [], // Tijdrace: kaartjes van deze beurt, [nummer, goed]
    phase: 'lobby', // Tijdrace: lobby -> ready -> race -> raced -> ready; gewoon: lobby -> ask <-> guess -> ... -> result (alle kaartjes open)
    step: 0,
    last: null, // wat er net gebeurde: { player, right | no | skipped }
    winner: null,
    revealed: false,
    slot: null,
    tries: [],
    undo: null,
  };
}

const live = (g, phase) => g.winner === null && g.phase === phase;
const go = (g, more) => ({ ...g, step: g.step + 1, ...more });

function draw(deck) {
  const at = deck.pos < deck.order.length ? deck : { order: shuffle(deck.order), pos: 0 };
  return [at.order[at.pos], { ...at, pos: at.pos + 1 }];
}
/** Volgende die nog zoekt, na speler from. */
function after(g, from) {
  const n = g.players.length;
  const open = seekers(g);
  for (let k = 1; k <= n; k++) if (open.includes((from + k) % n)) return (from + k) % n;
  return from;
}

/** Nieuwe ronde: iedereen een nieuw kaartje. */
function deal(g, first) {
  let { deck } = g;
  const players = g.players.map((p) => {
    if (isFree(p)) return { ...p, ...blank, card: null };
    let card;
    [card, deck] = draw(deck);
    return { ...p, ...blank, card };
  });
  const next = go(g, { deck, players, round: g.round + 1, phase: 'ask', last: null, revealed: false });
  return { ...next, turn: isFree(players[first % players.length]) ? after(next, first) : first % players.length };
}
export function startWho(g, rnd = Math.random) {
  if (!live(g, 'lobby') || !enoughForWho(g)) return g;
  const first = seated(g)[Math.floor(rnd() * seated(g).length)];
  return g.race ? go(g, { phase: 'ready', turn: first, round: 1 }) : deal(g, first);
}

// ---------- Tijdrace: zoveel mogelijk kaartjes raden binnen de tijd ----------
const newCard = (g) => {
  const [card, deck] = draw(g.deck);
  return { deck, players: g.players.map((p, i) => ({ ...p, card: i === g.turn ? card : null })) };
};
export const beginRace = (g, now = Date.now()) => (live(g, 'ready') ? go(g, { ...newCard(g), phase: 'race', startedAt: now, done: [], last: null }) : g);
/** Goed of pas: meteen het volgende kaartje. */
export function raceCard(g, ok) {
  if (!live(g, 'race')) return g;
  const scored = { ...g, players: g.players.map((p, i) => (i === g.turn && ok ? { ...p, score: p.score + 1 } : p)) };
  return go(scored, { ...newCard(scored), done: [...g.done, [g.players[g.turn].card, ok]] });
}
/** De tijd is om; het kaartje dat nog open lag telt niet mee. */
export const endRace = (g) => (live(g, 'race') ? go(g, { phase: 'raced', startedAt: null, players: g.players.map((p, i) => (i === g.turn ? { ...p, raced: true, last: g.done.filter(([, ok]) => ok).length } : p)) }) : g);
/** Volgende speler. Iedereen geweest: winnaar, of nog een beurt voor wie gelijk bovenaan staat. */
export function nextRacer(g) {
  if (!live(g, 'raced') && !live(g, 'ready')) return g;
  // Nog niet begonnen en toch verder: deze speler wordt overgeslagen.
  const players = g.players.map((p, i) => ({ ...p, card: null, raced: p.raced || i === g.turn }));
  const n = players.length;
  const find = (list) => {
    for (let k = 1; k <= n; k++) if (list((g.turn + k) % n)) return (g.turn + k) % n;
    return -1;
  };
  const next = find((i) => !isFree(players[i]) && !players[i].raced);
  if (next >= 0) return go(g, { players, phase: 'ready', turn: next, done: [] });
  const top = Math.max(...players.map((p) => p.score));
  const best = players.flatMap((p, i) => (!isFree(p) && p.score === top ? [i] : []));
  if (best.length === 1) return go(g, { players, winner: best[0], done: [] });
  return go(g, { players: players.map((p, i) => ({ ...p, raced: !best.includes(i) })), phase: 'ready', turn: find((i) => best.includes(i)), round: g.round + 1, done: [] });
}

export function joinWho(g, name, seat = null) {
  const [next, i] = takeSeat(g, name, seat, (s) => [s, { card: null, ...blank }]);
  if (next.phase !== 'ask' && next.phase !== 'guess') return [next, i];
  // Het spel loopt al: meteen een kaartje erbij.
  const [card, deck] = draw(next.deck);
  return [{ ...next, deck, turn: g.turn, players: next.players.map((p, k) => (k === i ? { ...p, ...blank, card } : p)) }, i];
}

/** Antwoord op de vraag: ja = nog een vraag, nee = de volgende. */
export function answered(g, yes) {
  if (!live(g, 'ask')) return g;
  const players = g.players.map((p, i) => (i === g.turn ? { ...p, asked: p.asked + 1 } : p));
  return go(g, { players, last: yes ? null : { player: g.turn, no: true }, turn: yes ? g.turn : after(g, g.turn) });
}
export const guessing = (g) => (live(g, 'ask') ? go(g, { phase: 'guess', last: null }) : g);
export const notYet = (g) => (live(g, 'guess') ? go(g, { phase: 'ask' }) : g);

/** De anderen beoordelen de gok. Goed: punten en klaar. Fout: de volgende is aan de beurt. */
export function judgeWho(g, right) {
  if (!live(g, 'guess')) return g;
  const me = g.turn;
  if (!right) return go(g, { phase: 'ask', last: { player: me, right: false }, turn: after(g, me) });
  const place = seated(g).length - seekers(g).length + 1;
  const points = Math.max(1, (POINTS[place - 1] ?? 1) - g.players[me].hints);
  const next = { ...g, players: g.players.map((p, i) => (i === me ? { ...p, place, score: p.score + points } : p)) };
  const last = { player: me, right: true, points };
  // De laatste die overblijft hoeft niet alleen door te zoeken.
  return seekers(next).length <= 1 ? go(next, { phase: 'result', revealed: true, last }) : go(next, { phase: 'ask', last, turn: after(next, me) });
}

export const takeHint = (g, i) => (['ask', 'guess'].includes(g.phase) && g.winner === null && !g.players[i].place && g.players[i].hints < MAX_HINTS ? { ...g, players: g.players.map((p, k) => (k === i ? { ...p, hints: p.hints + 1 } : p)) } : g);
/** Kent niemand deze? Ander kaartje, vragen en hints beginnen opnieuw. */
export function swapCard(g, i) {
  if (g.winner !== null || !['ask', 'guess'].includes(g.phase) || !g.players[i] || g.players[i].card === null || g.players[i].place) return g;
  const [card, deck] = draw(g.deck);
  return go(g, { deck, phase: 'ask', last: null, players: g.players.map((p, k) => (k === i ? { ...p, ...blank, card } : p)) });
}
export const skipWho = (g) => (g.winner === null && ['ask', 'guess'].includes(g.phase) ? go(g, { phase: 'ask', last: { player: g.turn, skipped: true }, turn: after(g, g.turn) }) : g);
/** Iedereen klaar ermee: kaartjes open. */
export const openAll = (g) => (g.winner === null && ['ask', 'guess'].includes(g.phase) ? go(g, { phase: 'result', revealed: true, last: null }) : g);

/** Na een ronde: nieuwe kaartjes, of de winnaar. Bij gelijke stand volgt een extra ronde. */
export function nextWho(g) {
  if (!live(g, 'result')) return g;
  const top = Math.max(...g.players.map((p) => p.score));
  const best = g.players.flatMap((p, i) => (p.score === top ? [i] : []));
  if (g.goal !== null && g.round >= g.goal && best.length === 1) return go(g, { winner: best[0], last: null });
  // De eerste beurt schuift elke ronde een plek op.
  const open = seated(g);
  return deal(g, open[g.round % open.length]);
}
export const lastRound = (g) => nextWho(g).winner !== null;
export const againWho = (g) => (g.winner === null ? g : { ...createWho({ names: g.players.map((p) => p.name), rounds: g.goal, race: g.race, order: g.deck.order, own: g.own }), deck: g.deck, code: g.code });
