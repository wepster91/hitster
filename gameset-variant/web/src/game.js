// Spelregels voor /speel, zonder DOM of React (getest in test/game.test.js).
//   timeline: Classic, de originele regels met tokens: leg de kaart in je tijdlijn;
//             anderen kunnen HITSTER roepen en hem met een token stelen
//   mic:      Flying Mic: een team vangt de microfoon en krijgt een opdracht; bij
//             een fout mag het volgende team, bij goed leg je de kaart op je tijdlijn
//   generations: elk team speelt met de kaarten van zijn eigen tijdperk; bij een
//             fout mag een team met hetzelfde tijdperk het nog proberen
//   bingo:    iedereen beantwoordt de vraag van de discobal (zie bingo.js)
//   guess:    raad titel en artiest, één punt per geraden nummer
import { shuffle } from './deck.js';
import { MAX_PLAYERS, nextSeat } from './seats.js';
import { LEVELS, cleanBingo, dealCards, scoreRound } from './bingo.js';

export const MODES = {
  timeline: { name: 'Classic', text: 'Het originele spel met tokens: leg elk nummer in je tijdlijn, of steel de kaart van een ander.' },
  mic: { name: 'Flying Mic', text: 'Teams vangen de microfoon, doen de opdracht van de kleur en leggen de kaart.' },
  generations: { name: 'Battle of the Generations', text: 'Elk team kiest een tijdperk en krijgt alleen nummers uit die tijd.' },
  bingo: { name: 'Bingo', text: 'De discobal kiest de vraag, iedereen raadt mee. Wie heeft als eerste een volle lijn?' },
  near: { name: 'Dichtste bij het jaar', text: 'Iedereen vult een jaartal in. Wie er het dichtst bij zit, krijgt het punt.' }, // eigen spellen, zie quiz.js
  buzz: { name: 'Snelste vinger', text: 'Herken je het nummer? Druk als eerste en noem titel en artiest.' },
  guess: { name: 'Titel en artiest raden', text: 'Eén punt voor elk nummer dat je raadt.' },
  top: { name: 'Top 2000', text: 'Raad artiest, titel, decennium en Top 100. En weet jij wat waar is?' }, // eigen spel, zie top.js
  risk: { name: 'Durf jij?', text: 'Elke kaart moet hoger zijn dan je vorige. Speel je op zeker of draai je er een om?' }, // eigen spel zonder muziek, zie risk.js
  party: { name: 'Party & Co', text: 'Teams beelden uit, tekenen en raden op een speelbord. Zet het bord op de tv of een tablet.' }, // eigen versie met eigen kaartjes, zie party.js
  who: { name: 'Wie ben ik?', text: 'Bekende Nederlander, wereldster of voorwerp: vind met ja/nee-vragen uit wie of wat je bent.' }, // eigen spel, zie who.js
  sound: { name: 'Wat hoor je?', text: 'Raad het geluid na één seconde. Lukt het niet, dan komt er een langer stuk en een hint.' }, // eigen spel, zie sound.js
  beat: { name: 'Match my Beat', text: 'Speel het kaartje dat het best bij het nummer past. De jury kiest de winnaar.' }, // eigen spel, zie beat.js
  free: { name: 'Alleen kaarten', text: 'Willekeurige kaarten, zonder spelers of score.' },
};
export { MAX_PLAYERS };
export const MAX_TEAMS = 6;

/** Tokens bij Classic. */
export const START_TOKENS = 2;
export const MAX_TOKENS = 5;
export const CARD_PRICE = 3;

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

/** Classic, per kaart: betting = kaart ligt, anderen mogen HITSTER roepen; named = titel en artiest genoemd. */
const cleanClassic = { betting: false, bets: [], named: false, misplaced: null };

export function createGame({ sku, mode, goal, names, deck, micType = 'virtual', eras, decks, level = 'easy', lead = false, turn = 0 }) {
  const cards = mode === 'bingo' ? dealCards(names.length, Object.keys(LEVELS[level].cats)) : null;
  return {
    sku,
    mode,
    goal, // aantal kaarten of punten om te winnen, null = geen limiet
    players: names.map((name, i) => ({ name: name.trim() || `${usesTeams(mode) ? 'Team' : 'Speler'} ${i + 1}`, score: 0, timeline: [], ...(eras ? { era: eras[i] } : {}), ...(cards ? { card: cards[i], crosses: [] } : {}), ...(mode === 'timeline' ? { tokens: START_TOKENS } : {}) })),
    turn, // wie bij deze kaart als eerste mag
    deck: decks ? decks[eras[0]] : deck, // stapel van de speler aan de beurt
    ...(decks ? { decks } : {}),
    dealt: !usesTimeline(mode), // tijdlijn: iedereen begint met één open kaart
    revealed: false,
    slot: null, // gekozen plek: 0 = vóór de eerste kaart
    tries: [], // foute pogingen bij deze kaart: [{ player, slot }]
    solver: null, // speler die de kaart goed legde
    override: null, // uitslag handmatig aangepast: spelernummer of 'none'
    ...(mode === 'mic' ? { micType, mic: null, placing: false, misplaced: null } : {}),
    ...(mode === 'timeline' ? cleanClassic : {}),
    ...(cards ? { level, lead, duel: null, ...cleanBingo } : {}),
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

/**
 * Plekken die je kunt kiezen. Tussen twee kaarten uit hetzelfde jaar niet: daar past alleen
 * datzelfde jaar, en dan zijn de plek ervoor en erna ook goed.
 */
export const openSlots = (timeline) => Array.from({ length: timeline.length + 1 }, (_, i) => i).filter((i) => i === 0 || i === timeline.length || timeline[i - 1].year !== timeline[i].year);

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

// ---------- Classic: tokens ----------
const payTokens = (game, player, n) => game.players.map((p, i) => (i === player ? { ...p, tokens: p.tokens - n } : p));

/** Wie nog HITSTER kan roepen bij deze kaart. */
export const canBet = (game) => game.players.flatMap((p, i) => (i !== game.turn && p.tokens > 0 && !game.bets.some((b) => b.player === i) ? [i] : []));

/** HITSTER! Token op een vrije plek in de tijdlijn van de speler aan de beurt. */
export function placeBet(game, player, slot) {
  if (!game.betting || !canBet(game).includes(player) || slot === game.slot || game.bets.some((b) => b.slot === slot)) return game;
  return { ...game, players: payTokens(game, player, 1), bets: [...game.bets, { player, slot }] };
}
export function removeBet(game, player) {
  if (!game.bets.some((b) => b.player === player)) return game;
  return { ...game, players: payTokens(game, player, -1), bets: game.bets.filter((b) => b.player !== player) };
}
/** Toch nog verschuiven: ingezette tokens gaan terug. */
export const reopen = (game) => ({ ...game.bets.reduce((g, b) => removeBet(g, b.player), game), betting: false });

/** Kaart omdraaien. Lag hij fout, dan krijgt wie hem met een token goed legde de kaart. */
export function flip(game, year) {
  const line = game.players[game.turn].timeline;
  if (fits(line, game.slot, year)) return { ...game, betting: false, revealed: true, solver: game.turn };
  const thief = game.bets.find((b) => fits(line, b.slot, year));
  return { ...game, betting: false, revealed: true, solver: thief ? thief.player : null, misplaced: { player: game.turn, slot: game.slot } };
}

/** Stapel met zeker nog één kaart na de huidige. */
export function withNext(game, allNumbers) {
  const { order, pos } = game.deck;
  if (pos + 1 < order.length) return game.deck;
  const used = new Set([order[pos], ...game.players.flatMap((p) => p.timeline.map((c) => c.n))]);
  const rest = allNumbers.filter((n) => !used.has(n));
  return { order: [order[pos], ...shuffle(rest.length ? rest : allNumbers.filter((n) => n !== order[pos]))], pos: 0 };
}
/** Kaart na de huidige uit de stapel halen. */
export const dropNext = (deck) => ({ ...deck, order: deck.order.filter((_, i) => i !== deck.pos + 1) });

/** Kaart kopen voor 3 tokens. Het is de volgende van de stapel, die niemand nog heeft gehoord. */
export function buyCard(game, player, card, deck) {
  if (game.revealed || game.betting || game.players[player].tokens < CARD_PRICE) return game;
  const skip = game.players.length > 1;
  const players = payTokens(game, player, CARD_PRICE).map((p, i) => (i === player ? { ...p, timeline: insertCard(p.timeline, card), ...(skip ? { skips: true } : {}) } : p));
  const won = game.goal !== null && players[player].timeline.length >= game.goal;
  return { ...game, players, deck, slot: player === game.turn ? null : game.slot, winner: won ? player : null, undo: snapshot(game) };
}

/** Volgende speler; wie een kaart kocht, slaat één beurt over. */
function passTurn(players, turn) {
  const next = [...players];
  let i = turn;
  do {
    i = (i + 1) % next.length;
    if (!next[i].skips) return { players: next, turn: i };
    const { skips, ...rest } = next[i];
    next[i] = rest;
  } while (true);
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
  if (game?.mode === 'timeline' && game.players.some((p) => p.tokens === undefined))
    return { ...game, ...cleanClassic, ...nextQuestion, undo: null, players: game.players.map((p) => ({ tokens: START_TOKENS, ...p })) };
  if (!game || Array.isArray(game.tries)) return game;
  return { ...game, tries: [], solver: null, override: null, slot: null, undo: null, revealed: game.mode === 'guess' && game.revealed };
}

/** Loopt dit spel nog? Niet als iemand won of het spel is beëindigd. */
export const running = (game) => !!game && game.winner === null && !game.ended;
export const wasEnded = (game) => !!game.ended && game.winner === null;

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
  if (game.mode === 'timeline') return { ...nextQuestion, ...cleanClassic };
  return game.mode === 'bingo' ? { ...nextQuestion, ...cleanBingo } : nextQuestion;
};

/** Kaart afronden. card = {n, year, artist, name}; to = speler die hem krijgt, of null. */
export function finishTurn(game, card, to, allNumbers) {
  const classic = game.mode === 'timeline';
  // De gekozen plek geldt alleen in de tijdlijn waar de kaart gelegd is, niet voor wie hem steelt.
  const slot = to === game.solver && (!classic || to === game.turn) ? game.slot : null;
  let players = game.players.map((p, i) => {
    if (classic && game.named && i === game.turn) p = { ...p, tokens: Math.min(MAX_TOKENS, p.tokens + 1) };
    if (i !== to) return p;
    return usesTimeline(game.mode) ? { ...p, timeline: insertCard(p.timeline, card, slot) } : { ...p, score: p.score + 1 };
  });
  let turn = (game.turn + 1) % players.length;
  if (classic) ({ players, turn } = passTurn(players, game.turn));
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
  const turn = nextSeat(game);
  return { ...game, ...clean(game), ...scoreRound(game), turn, ...moveOn(game, game.players, turn, allNumbers), undo: snapshot(game) };
}

/** Bingo: nog een potje met dezelfde spelers en instellingen, op nieuwe kaarten. */
export const againBingo = (game) =>
  game.winner === null ? game : { ...createGame({ sku: game.sku, mode: 'bingo', goal: 1, names: game.players.map((p) => p.name), deck: game.deck, level: game.level, lead: game.lead, turn: game.turn }), code: game.code };

/** Andere kaart voor dezelfde speler; bij Classic kost dat een token (pay). Bij Bingo blijft de gedraaide kleur staan. */
export function skipCard(game, allNumbers, pay = false) {
  return { ...game, ...clean(game), ...(pay ? { players: payTokens(game, game.turn, 1) } : {}), ...(game.mode === 'bingo' ? { cat: game.cat } : {}), ...moveOn(game, game.players, game.turn, allNumbers), undo: snapshot(game) };
}

/** Startkaarten uitdelen: cards[i] is voor speler i, deck staat na de uitgedeelde kaarten. */
export function dealStart(game, cards, deck) {
  return { ...game, dealt: true, deck, players: game.players.map((p, i) => ({ ...p, timeline: [cards[i]] })) };
}
