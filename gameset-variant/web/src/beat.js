// Spelregels van Match my Beat, zonder DOM of React (getest in test/beat.test.js).
// Iedereen heeft 7 kaartjes met een uitspraak over muziek. Eén speler is de jury:
// de rest speelt het kaartje dat het best bij het nummer past, de jury kiest de winnaar.
import { shuffle } from './deck.js';
import { BEAT_CARDS, NEW_YEAR } from './beat-cards.js';
import { isFree, nextSeat, takeSeat } from './seats.js';

export { isFree };

export const OWN = 'own'; // geen editie, maar je eigen afspeellijst
export const HAND = 7;
export const MIN_BEAT = 3;

export function createBeat({ sku, goal, names, deck, newYear = true, lead = false, turn = 0, id = Math.random().toString(36).slice(2, 8) }) {
  const order = shuffle(BEAT_CARDS.flatMap(([cat], i) => (newYear || cat !== NEW_YEAR ? [i] : [])));
  return {
    lead, // true: iedereen speelt op zijn eigen telefoon en de jury bedient het spel
    newYear,
    id, // houdt antwoorden van een vorig spel met dezelfde code uit elkaar
    sku,
    mode: 'beat',
    goal,
    players: names.map((name, i) => ({ name: name.trim() || `Speler ${i + 1}`, score: 0, hand: order.slice(i * HAND, (i + 1) * HAND) })),
    turn, // de jury
    deck, // stapel met nummers
    pile: { order, pos: names.length * HAND }, // stapel met kaartjes
    round: 1,
    phase: 'choose', // choose -> judge -> result
    picks: {}, // speler -> kaartje
    shown: [], // spelers in de geschudde volgorde waarin de jury de kaartjes ziet
    solver: null, // wie de ronde wint
    winner: null,
    dealt: true,
    revealed: false,
    slot: null,
    tries: [],
    undo: null,
  };
}

/** Antwoorden van telefoons gelden alleen voor precies deze stap van deze ronde. */
export const beatRound = (g) => `${g.id}:${g.round}:${g.phase}:${g.deck.order[g.deck.pos]}`;
/** Wie er een kaartje spelen. Zonder gedeeld toestel doet een vrije plek (nog) niet mee. */
export const pickers = (g) => g.players.flatMap((p, i) => (i === g.turn || (g.lead && isFree(p)) ? [] : [i]));

/** Gespeelde kaartjes: op dit toestel gekozen, en anders vanaf de eigen telefoon. */
export function picksOf(g, sent = {}) {
  if (g.phase !== 'choose') return g.picks;
  const out = {};
  for (const i of pickers(g)) {
    const a = sent[i];
    const card = a?.round === beatRound(g) ? Number(a.value) : g.picks[i];
    if (g.players[i].hand.includes(card)) out[i] = card;
  }
  return out;
}
export const setPick = (g, i, card) => (g.phase === 'choose' && i !== g.turn && g.players[i]?.hand.includes(card) ? { ...g, picks: { ...g.picks, [i]: card } } : g);

const snapshot = (g) => ({ ...g, undo: null });

/** Alle kaartjes open, geschud zodat de jury niet ziet van wie ze zijn. */
export function showCards(g, sent) {
  const picks = picksOf(g, sent);
  if (g.phase !== 'choose' || !Object.keys(picks).length) return g;
  return { ...g, picks, shown: shuffle(Object.keys(picks).map(Number)), phase: 'judge', undo: snapshot(g) };
}

/** Keuze die de jury op de eigen telefoon maakte, of null. */
export function judged(g, sent = {}) {
  const a = sent[g.turn];
  if (g.phase !== 'judge' || a?.round !== beatRound(g)) return null;
  return g.shown.includes(Number(a.value)) ? Number(a.value) : null;
}
export const chooseBest = (g, i) => (g.phase !== 'choose' && g.shown.includes(i) ? { ...g, phase: 'result', revealed: true, solver: i } : g);

/** Kaartje van de stapel; is die op, dan komen de gespeelde kaartjes terug. held = kaartjes in handen. */
function draw(pile, held) {
  if (pile.pos >= pile.order.length) {
    const taken = new Set(held);
    pile = { order: [...pile.order.filter((c) => taken.has(c)), ...shuffle(pile.order.filter((c) => !taken.has(c)))], pos: taken.size };
  }
  return [pile.order[pile.pos], { ...pile, pos: pile.pos + 1 }];
}

/** Meedoen vanaf een telefoon; een nieuwe speler krijgt 7 kaartjes van de stapel. */
export const joinBeat = (g, name, seat = null) =>
  takeSeat(g, name, seat, (s) => {
    const hand = [];
    let pile = s.pile;
    for (let i = 0; i < HAND; i++) {
      const [card, rest] = draw(pile, [...s.players.flatMap((p) => p.hand), ...hand]);
      hand.push(card);
      pile = rest;
    }
    return [{ ...s, pile }, { hand }];
  });

/** Volgend nummer van de stapel; is die op, dan opnieuw schudden. */
function nextSong({ order, pos }) {
  return pos + 1 < order.length ? { order, pos: pos + 1 } : { order: shuffle(order), pos: 0 };
}
const cleanRound = { phase: 'choose', picks: {}, shown: [], solver: null, revealed: false };

/** Punt geven, gespeelde kaartjes aanvullen en de volgende speler jury maken. */
export function nextRound(g) {
  if (g.phase !== 'result') return g;
  let pile = g.pile;
  const left = g.players.map((p, i) => p.hand.filter((c) => c !== g.picks[i]));
  for (const hand of left)
    while (hand.length < HAND) {
      const [card, rest] = draw(pile, left.flat());
      hand.push(card);
      pile = rest;
    }
  const players = g.players.map((p, i) => ({ ...p, hand: left[i], score: p.score + (i === g.solver ? 1 : 0) }));
  const won = g.goal !== null && players[g.solver].score >= g.goal;
  return { ...g, ...cleanRound, players, pile, deck: nextSong(g.deck), round: g.round + 1, turn: nextSeat(g), winner: won ? g.solver : null, undo: snapshot(g) };
}

/** De jury reageert niet: de volgende neemt het over, met hetzelfde nummer. */
export const skipJury = (g) => (g.winner === null && g.phase !== 'result' ? { ...g, ...cleanRound, round: g.round + 1, turn: nextSeat(g), undo: snapshot(g) } : g);

/** Nog een potje met dezelfde spelers, muziek en instellingen. */
export const again = (g) => (g.winner === null ? g : { ...createBeat({ sku: g.sku, goal: g.goal, names: g.players.map((p) => p.name), deck: g.deck, newYear: g.newYear, lead: g.lead, turn: g.turn }), code: g.code });

/** Ander nummer in dezelfde ronde; wie al koos, kiest opnieuw. */
export const otherSong = (g) => (g.phase === 'choose' ? { ...g, ...cleanRound, deck: nextSong(g.deck), undo: snapshot(g) } : g);
