// Spelregels voor /speel, zonder DOM of React (getest in test/game.test.js).
//   timeline: leg de kaart op de juiste plek in je eigen tijdlijn; bij een fout
//             mag de volgende speler, en pas daarna gaat de kaart open
//   mic:      Flying Mic: een team vangt de microfoon en krijgt een opdracht; bij
//             een fout mag het volgende team, bij goed leg je de kaart op je tijdlijn
//   generations: elk team speelt met de kaarten van zijn eigen tijdperk
//   bingo:    iedereen beantwoordt de vraag van de discobal (zie bingo.js)
//   guess:    raad titel en artiest, één punt per geraden nummer
import { shuffle } from './deck.js';
import { LEVELS, cleanBingo, dealCards, scoreRound } from './bingo.js';

export const MODES = {
  timeline: { name: 'Tijdlijn', text: 'Leg elk nummer op de juiste plek in je eigen tijdlijn.' },
  mic: { name: 'Flying Mic', text: 'Teams vangen de microfoon, doen de opdracht van de kleur en leggen de kaart.' },
  generations: { name: 'Battle of the Generations', text: 'Elk team kiest een tijdperk en krijgt alleen nummers uit die tijd.' },
  bingo: { name: 'Bingo', text: 'De discobal kiest de vraag, iedereen raadt mee. Wie heeft als eerste een volle lijn?' },
  guess: { name: 'Titel en artiest raden', text: 'Eén punt voor elk nummer dat je raadt.' },
  free: { name: 'Alleen kaarten', text: 'Willekeurige kaarten, zonder spelers of score.' },
};
export const MAX_PLAYERS = 10;
export const MAX_TEAMS = 6;

/** Kleuren van de Flying Mic en hun opdracht. */
export const MIC_COLORS = {
  pink: { name: 'Roze', css: '#ff5fa2', task: 'Noem de titel van het nummer.' },
  blue: { name: 'Blauw', css: '#4d9bff', task: 'Noem de artiest of groep.', hint: 'Bij een samenwerking is de hoofdartiest genoeg.' },
  green: { name: 'Groen', css: '#2fd06f', task: 'Is dit een soloartiest of een groep?', hint: 'Meer dan één artiest telt als groep.' },
  yellow: { name: 'Geel', css: '#ffd23f', task: 'Zing een stukje tekst of neurie de melodie.' },
};
export const usesTimeline = (mode) => ['timeline', 'mic', 'generations'].includes(mode);
export const usesTeams = (mode) => mode === 'mic' || mode === 'generations';

/** Tijdperken van Battle of the Generations; from en to tellen mee. */
export const ERAS = {
  vinyl: { name: 'Vinyl Classics', short: 'Vinyl', tag: 'Vinyl', text: 'vóór 1985', from: 0, to: 1984, css: '#ff5fa2' },
  cd: { name: 'Cassette & CD Hits', short: 'Cassette & cd', tag: 'Cd', text: '1985 t/m 2005', from: 1985, to: 2005, css: '#ffd23f' },
  streaming: { name: 'Streaming Era', short: 'Streaming', tag: 'Streaming', text: 'na 2005', from: 2006, to: 9999, css: '#4d9bff' },
};
export const MIN_ERA_CARDS = 20; // minder is te weinig voor een potje

/** Kaartnummers per tijdperk. cards = [{ n, year }]; zonder jaar telt een kaart niet mee. */
export function splitEras(cards) {
  const out = Object.fromEntries(Object.keys(ERAS).map((k) => [k, []]));
  for (const { n, year } of cards) {
    if (!Number.isFinite(year)) continue;
    out[Object.keys(ERAS).find((k) => year >= ERAS[k].from && year <= ERAS[k].to)].push(n);
  }
  return out;
}

export function createGame({ sku, mode, goal, names, deck, micType = 'virtual', eras, decks, level = 'easy' }) {
  const cards = mode === 'bingo' ? dealCards(names.length, Object.keys(LEVELS[level].cats)) : null;
  return {
    sku,
    mode,
    goal, // aantal kaarten of punten om te winnen, null = geen limiet
    players: names.map((name, i) => ({ name: name.trim() || `${usesTeams(mode) ? 'Team' : 'Speler'} ${i + 1}`, score: 0, timeline: [], ...(eras ? { era: eras[i] } : {}), ...(cards ? { card: cards[i], crosses: [] } : {}) })),
    turn: 0, // wie bij deze kaart als eerste mag
    deck: decks ? decks[eras[0]] : deck, // stapel van de speler aan de beurt
    ...(decks ? { decks } : {}),
    dealt: !usesTimeline(mode), // tijdlijn: iedereen begint met één open kaart
    revealed: false,
    slot: null, // gekozen plek: 0 = vóór de eerste kaart
    tries: [], // foute pogingen bij deze kaart: [{ player, slot }]
    solver: null, // speler die de kaart goed legde
    override: null, // uitslag handmatig aangepast: spelernummer of 'none'
    ...(mode === 'mic' ? { micType, mic: null, placing: false, misplaced: null } : {}),
    ...(cards ? { level, duel: null, ...cleanBingo } : {}),
    winner: null,
    undo: null,
  };
}

export const scoreOf = (game, player) => (usesTimeline(game.mode) ? player.timeline.length : game.mode === 'bingo' ? player.crosses.length : player.score);

/** Past dit jaar op de gekozen plek? Gelijke jaren mogen in elke volgorde. */
export function fits(timeline, slot, year) {
  const before = timeline[slot - 1];
  const after = timeline[slot];
  return (!before || before.year <= year) && (!after || after.year >= year);
}

/** Nieuwe kaart op volgorde; bij gelijke jaren op de gekozen plek als dat kan. */
export function insertCard(timeline, card, slot = null) {
  const at = slot !== null && fits(timeline, slot, card.year) ? slot : timeline.filter((c) => c.year <= card.year).length;
  return [...timeline.slice(0, at), card, ...timeline.slice(at)];
}

/**
 * Wie bij deze kaart mogen proberen, op volgorde. Bij Battle of the Generations
 * alleen teams met hetzelfde tijdperk: voor een ander tijdperk is de plek te makkelijk.
 */
export function contenders(game) {
  const all = game.players.map((_, i) => (game.turn + i) % game.players.length);
  return game.mode === 'generations' ? all.filter((i) => game.players[i].era === game.players[game.turn].era) : all;
}

/** Wie nu mag leggen: eerst de speler aan de beurt, na elke fout de volgende. */
export function activePlayer(game) {
  const list = contenders(game);
  return list[game.tries.length % list.length];
}

/** Gekozen plek controleren. De kaart gaat pas open bij goed, of als iedereen fout zat. */
export function attempt(game, year) {
  const player = activePlayer(game);
  if (fits(game.players[player].timeline, game.slot, year)) return { ...game, revealed: true, solver: player };
  const tries = [...game.tries, { player, slot: game.slot }];
  return { ...game, tries, slot: null, revealed: tries.length >= contenders(game).length };
}

// ---------- Flying Mic ----------
/** Een team heeft de microfoon gevangen en krijgt de opdracht van deze kleur. */
export const catchMic = (game, team, color) => ({ ...game, turn: team, mic: { team, color } });

/** Virtuele microfoon: willekeurig team en willekeurige kleur. */
export function throwMic(game, rnd = Math.random) {
  const colors = Object.keys(MIC_COLORS);
  return { team: Math.floor(rnd() * game.players.length), color: colors[Math.floor(rnd() * colors.length)] };
}

/** Opdracht goed: kaart leggen. Fout: volgende team, tot iedereen is geweest. */
export function judgeTask(game, ok) {
  if (ok) return { ...game, placing: true };
  const tries = [...game.tries, { player: activePlayer(game) }];
  return { ...game, tries, revealed: tries.length >= game.players.length };
}

/** Kaart leggen bij Flying Mic: verkeerd gelegd is weg, zonder tweede kans. */
export function placeMicCard(game, year) {
  const player = activePlayer(game);
  const ok = fits(game.players[player].timeline, game.slot, year);
  return { ...game, revealed: true, solver: ok ? player : null, misplaced: ok ? null : { player, slot: game.slot } };
}

/** Speler die de kaart krijgt, of null. */
export function receiver(game) {
  if (game.override === 'none') return null;
  return game.override ?? game.solver;
}

/** Bewaard spel van vóór de regel "de volgende mag het ook proberen" bijwerken. */
export function upgrade(game) {
  if (!game || Array.isArray(game.tries)) return game;
  return { ...game, tries: [], solver: null, override: null, slot: null, undo: null, revealed: game.mode === 'guess' && game.revealed };
}

const snapshot = (game) => ({ ...game, undo: null });

/** Volgende kaart; is de stapel op, dan opnieuw schudden zonder de kaarten die al op tafel liggen. */
function advance(deck, players, allNumbers) {
  const pos = deck.pos + 1;
  if (pos < deck.order.length) return { ...deck, pos };
  const used = new Set(players.flatMap((p) => p.timeline.map((c) => c.n)));
  const rest = allNumbers.filter((n) => !used.has(n));
  return { order: shuffle(rest.length ? rest : allNumbers), pos: 0 };
}

/** Stapel van deze beurt een kaart verder, en de stapel van de volgende beurt klaarleggen. */
function moveOn(game, players, turn, allNumbers) {
  if (!game.decks) return { deck: advance(game.deck, players, allNumbers) };
  const decks = { ...game.decks, [players[game.turn].era]: advance(game.deck, players, game.deck.order) };
  return { decks, deck: decks[players[turn].era] };
}

/** Battle of the Generations: startkaart per team uit het eigen tijdperk. */
export function dealEras(game, cardOf) {
  const decks = { ...game.decks };
  const players = game.players.map((p) => {
    const { order, pos } = decks[p.era];
    decks[p.era] = { order, pos: pos + 1 };
    return { ...p, timeline: [cardOf(order[pos])] };
  });
  return { ...game, players, decks, deck: decks[players[0].era], dealt: true };
}

const nextQuestion = { revealed: false, slot: null, tries: [], solver: null, override: null };
const clean = (game) => {
  if (game.mode === 'mic') return { ...nextQuestion, mic: null, placing: false, misplaced: null };
  return game.mode === 'bingo' ? { ...nextQuestion, ...cleanBingo } : nextQuestion;
};

/** Kaart afronden. card = {n, year, artist, name}; to = speler die hem krijgt, of null. */
export function finishTurn(game, card, to, allNumbers) {
  const players = game.players.map((p, i) => {
    if (i !== to) return p;
    return usesTimeline(game.mode) ? { ...p, timeline: insertCard(p.timeline, card, to === game.solver ? game.slot : null) } : { ...p, score: p.score + 1 };
  });
  const turn = (game.turn + 1) % players.length;
  const won = to !== null && game.goal !== null && scoreOf(game, players[to]) >= game.goal;
  return {
    ...game,
    ...clean(game),
    players,
    turn,
    winner: won ? to : null,
    ...moveOn(game, players, turn, allNumbers),
    undo: snapshot(game),
  };
}

/** Bingo: ronde afronden met de aangegeven antwoorden, en door naar de volgende speler. */
export function finishBingo(game, allNumbers) {
  const turn = (game.turn + 1) % game.players.length;
  return { ...game, ...clean(game), ...scoreRound(game), turn, ...moveOn(game, game.players, turn, allNumbers), undo: snapshot(game) };
}

/** Andere kaart voor dezelfde speler; bij Bingo blijft de gedraaide kleur staan. */
export function skipCard(game, allNumbers) {
  return { ...game, ...clean(game), ...(game.mode === 'bingo' ? { cat: game.cat } : {}), ...moveOn(game, game.players, game.turn, allNumbers), undo: snapshot(game) };
}

/** Startkaarten uitdelen: cards[i] is voor speler i, deck staat na de uitgedeelde kaarten. */
export function dealStart(game, cards, deck) {
  return { ...game, dealt: true, deck, players: game.players.map((p, i) => ({ ...p, timeline: [cards[i]] })) };
}
