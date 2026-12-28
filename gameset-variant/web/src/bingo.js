// Spelregels van Bingo voor /speel, zonder DOM of React (getest in test/bingo.test.js).
// Elke ronde bepaalt de discobal een kleur; iedereen beantwoordt dezelfde vraag en
// wie het goed heeft zet een kruisje in een vakje van die kleur. De eerste volle
// lijn (rij, kolom of diagonaal) wint.
import { shuffle } from './deck.js';
import { nextSeat, takeSeat, takesPart } from './seats.js';

export const SECONDS = 25;
export const SIZE = 5;

/** Vragen per niveau. year = heeft een jaartal nodig; bonus = precies goed mag een kruisje wissen. */
export const LEVELS = {
  easy: {
    name: 'Beginner',
    cats: {
      solo: { name: 'Solo of groep', short: 'Solo', css: '#ffd23f', task: 'Is dit een soloartiest of een groep?', hint: 'Een duet of samenwerking telt als groep.' },
      y2000: { name: 'Vóór 2000?', short: '2000', css: '#4d9bff', task: 'Is dit nummer van vóór 2000?', hint: 'Ja of nee. Het jaar 2000 zelf is nee.', year: true },
      year4: { name: '4 jaar ernaast mag', short: '±4', css: '#2fd06f', task: 'Uit welk jaar komt dit nummer?', hint: 'Goed als je er hooguit 4 jaar naast zit.', year: true, margin: 4, bonus: true },
      decade: { name: 'Decennium', short: '80s', css: '#ff5fa2', task: 'Uit welk decennium komt dit nummer?', hint: 'Bijvoorbeeld: jaren 80.', year: true },
      year2: { name: '2 jaar ernaast mag', short: '±2', css: '#ff9640', task: 'Uit welk jaar komt dit nummer?', hint: 'Goed als je er hooguit 2 jaar naast zit.', year: true, margin: 2, bonus: true },
    },
  },
  expert: {
    name: 'Expert',
    cats: {
      title: { name: 'Titel', short: 'Titel', css: '#ffd23f', task: 'Wat is de titel van dit nummer?', hint: 'Bijna goed? De anderen beslissen.' },
      exact: { name: 'Exact jaar', short: '±0', css: '#4d9bff', task: 'Uit welk jaar komt dit nummer precies?', hint: 'Alleen het exacte jaar is goed.', year: true, margin: 0 },
      artist: { name: 'Artiest', short: 'Wie', css: '#2fd06f', task: 'Wie is de artiest of groep?', hint: 'Bij een samenwerking is de hoofdartiest genoeg.' },
      decade: { name: 'Decennium', short: '80s', css: '#ff5fa2', task: 'Uit welk decennium komt dit nummer?', hint: 'Bijvoorbeeld: jaren 80.', year: true },
      year3: { name: '3 jaar ernaast mag', short: '±3', css: '#ff9640', task: 'Uit welk jaar komt dit nummer?', hint: 'Goed als je er hooguit 3 jaar naast zit.', year: true, margin: 3 },
    },
  },
};
export const catsOf = (game) => LEVELS[game.level].cats;

/** 'Soloartiest' of 'Groep'; leeg als het niet bekend is. */
export function artistTypeText(song) {
  if (song.artistType === 'solo') return 'Soloartiest';
  return song.artistType === 'group' || song.artists?.length > 1 ? 'Groep' : '';
}

/** Het goede antwoord bij een vraag, als tekst. */
export function answerText(key, cat, song, year) {
  if (cat.margin === 0) return String(year);
  if (cat.margin) return `${year - cat.margin} t/m ${year + cat.margin}`;
  if (key === 'y2000') return year < 2000 ? 'Ja, vóór 2000' : 'Nee, 2000 of later';
  if (key === 'decade') return `${Math.floor(year / 10) * 10} t/m ${Math.floor(year / 10) * 10 + 9}`;
  if (key === 'title') return song.name;
  if (key === 'solo') return artistTypeText(song) || 'Onbekend: beslis samen';
  return song.artist;
}

/** Alle rijen, kolommen en diagonalen als lijstjes vakjes (0 t/m 24). */
export const LINES = (() => {
  const n = [0, 1, 2, 3, 4];
  return [...n.map((r) => n.map((c) => r * SIZE + c)), ...n.map((c) => n.map((r) => r * SIZE + c)), n.map((i) => i * SIZE + i), n.map((i) => i * SIZE + SIZE - 1 - i)];
})();

/**
 * Een verschillende kaart per speler. Op elke rij, kolom en diagonaal staat elke
 * kleur precies één keer, dus geen kaart is makkelijker dan een andere.
 */
export function dealCards(count, keys, rnd = Math.random) {
  const seen = new Set();
  const cards = [];
  while (cards.length < count) {
    const colors = shuffle(keys, rnd);
    const step = rnd() < 0.5 ? 2 : 3;
    const card = Array.from({ length: SIZE * SIZE }, (_, i) => colors[(Math.floor(i / SIZE) * step + (i % SIZE)) % SIZE]);
    const id = card.join();
    if (seen.has(id)) continue;
    seen.add(id);
    cards.push(card);
  }
  return cards;
}

export const lineOf = (crosses) => LINES.find((l) => l.every((i) => crosses.includes(i))) || null;

/** Vakje dat een speler het verst helpt, of null als er geen vakje van die kleur vrij is. */
export function bestCell(player, cat) {
  let best = null;
  let top = -1;
  player.card.forEach((c, i) => {
    if (c !== cat || player.crosses.includes(i)) return;
    const value = LINES.filter((l) => l.includes(i)).reduce((sum, l) => sum + 10 ** l.filter((x) => player.crosses.includes(x)).length, 0);
    if (value > top) [best, top] = [i, value];
  });
  return best;
}

export const cleanBingo = { cat: null, startedAt: null, typed: {}, right: {}, exact: [], erase: {} };

/** Wie meedoet: iedereen, of alleen de spelers in de beslissingsronde. */
export const answering = (game) => game.duel ?? game.players.flatMap((p, i) => (takesPart(game, p) ? [i] : []));

/** Meedoen vanaf een telefoon; een nieuwe speler krijgt een eigen, andere bingokaart. */
export const joinBingo = (g, name, seat = null) =>
  takeSeat(g, name, seat, (s) => {
    let card;
    do [card] = dealCards(1, Object.keys(catsOf(s)));
    while (s.players.some((p) => p.card.join() === card.join()));
    return [s, { card, crosses: [], timeline: [] }];
  });

/** Wie draait reageert niet: de volgende neemt het over, met dezelfde kaart. */
export const skipSpinner = (g) => (g.winner === null && !g.revealed ? { ...g, ...cleanBingo, turn: nextSeat(g), undo: { ...g, undo: null } } : g);

export function spin(game, rnd = Math.random) {
  const keys = Object.keys(catsOf(game));
  return keys[Math.floor(rnd() * keys.length)];
}

// ---------- ingevulde antwoorden ----------
/** De 25 seconden laten lopen; doet niets als ze al lopen of er geen vraag open staat. */
export const startClock = (g) => (g.mode === 'bingo' && g.winner === null && g.cat && !g.revealed && !g.startedAt ? { ...g, startedAt: Date.now() } : g);

/** Kenmerk van deze ronde, zodat een laat antwoord niet bij de volgende vraag terechtkomt. */
export const roundOf = (game) => `${game.deck.order[game.deck.pos]}-${game.cat}-${game.turn}`;

/** Antwoorden per speler: op het toestel van de spelleider ingevuld, of van een eigen telefoon. */
export function answersOf(game, sent = {}) {
  const round = roundOf(game);
  const out = {};
  for (const i of answering(game)) {
    const value = game.typed?.[i] ?? (sent[i]?.round === round ? sent[i].value : undefined);
    if (value) out[i] = value;
  }
  return out;
}

/** Hoe je een vraag beantwoordt: 'year', 'decade', 'choice' of 'text'. */
export function inputOf(key, cat) {
  if (cat.margin !== undefined) return 'year';
  if (key === 'decade') return 'decade';
  return CHOICES[key] ? 'choice' : 'text';
}
export const CHOICES = { solo: { solo: 'Solo', group: 'Groep' }, y2000: { yes: 'Ja', no: 'Nee' } };
export const DECADES = Array.from({ length: 11 }, (_, i) => 1920 + i * 10);
export const showAnswer = (key, value) => CHOICES[key]?.[value] ?? (key === 'decade' ? `${value} t/m ${Number(value) + 9}` : value);
export const validAnswer = (key, cat, value) => (inputOf(key, cat) === 'year' ? /^(19|20)\d\d$/.test(value.trim()) : !!value.trim());

const plain = (t) =>
  String(t || '')
    .normalize('NFD')
    .toLowerCase()
    .replace(/&/g, 'en')
    .replace(/\band\b/g, 'en')
    .replace(/^the /, '')
    .replace(/[^a-z0-9]/g, '');

/** Antwoord nakijken: { right, exact }, of null als de spelers dat zelf moeten beslissen. */
export function checkAnswer(key, cat, value, song, year) {
  const kind = inputOf(key, cat);
  if (kind === 'year') return { right: Math.abs(Number(value) - year) <= cat.margin, exact: Number(value) === year };
  if (kind === 'decade') return { right: Number(value) === Math.floor(year / 10) * 10, exact: false };
  if (key === 'y2000') return { right: (value === 'yes') === year < 2000, exact: false };
  if (key === 'solo') {
    const type = artistTypeText(song);
    return type ? { right: (value === 'solo') === (type === 'Soloartiest'), exact: false } : null;
  }
  const names = key === 'title' ? [song.name, song.name.replace(/\s*[([].*$/, ''), song.name.split(' - ')[0]] : song.artists?.length ? song.artists : [song.artist];
  return names.some((n) => plain(n) && plain(n) === plain(value)) ? { right: true, exact: false } : null;
}

/** Kaart open: ingevulde antwoorden worden meteen nagekeken; de spelleider kan het aanpassen. */
export function reveal(game, answers, song, year) {
  const cat = catsOf(game)[game.cat];
  let next = { ...game, revealed: true };
  for (const [i, value] of Object.entries(answers)) {
    const result = checkAnswer(game.cat, cat, value, song, year);
    if (!result?.right || Number(i) in next.right) continue;
    next = toggleRight(next, Number(i));
    if (result.exact && cat.bonus && !game.duel && game.players.length > 1) next = toggleExact(next, Number(i));
  }
  return next;
}

const without = (obj, key) => Object.fromEntries(Object.entries(obj).filter(([k]) => Number(k) !== key));

/** Antwoord van een speler goed of niet goed rekenen; het beste vakje wordt alvast gekozen. */
export function toggleRight(game, i) {
  if (i in game.right) return { ...game, right: without(game.right, i), exact: game.exact.filter((x) => x !== i), erase: without(game.erase, i) };
  return { ...game, right: { ...game.right, [i]: bestCell(game.players[i], game.cat) } };
}
export function toggleExact(game, i) {
  if (game.exact.includes(i)) return { ...game, exact: game.exact.filter((x) => x !== i), erase: without(game.erase, i) };
  return { ...game, exact: [...game.exact, i] };
}
export const chooseCell = (game, i, cell) => ({ ...game, right: { ...game.right, [i]: cell } });
/** Kruisje van een ander wissen; nog eens tikken maakt de keuze ongedaan. */
export function chooseErase(game, i, target, cell) {
  const old = game.erase[i];
  if (old?.target === target && old.cell === cell) return { ...game, erase: without(game.erase, i) };
  return { ...game, erase: { ...game.erase, [i]: { target, cell } } };
}

/**
 * Uitslag van de ronde. Eerst gaan de gewiste kruisjes weg, dan komen de nieuwe erbij.
 * Meer spelers tegelijk een volle lijn: dan een beslissingsronde tussen hen, tot er
 * maar één het goede antwoord heeft.
 */
export function scoreRound(game) {
  if (game.duel) {
    const right = game.duel.filter((i) => i in game.right);
    if (right.length === 1) return { players: game.players, duel: null, winner: right[0] };
    return { players: game.players, duel: right.length ? right : game.duel, winner: null };
  }
  const gone = Object.values(game.erase);
  const players = game.players.map((p, i) => {
    const crosses = p.crosses.filter((c) => !gone.some((g) => g.target === i && g.cell === c));
    const cell = game.right[i] ?? null;
    return { ...p, crosses: cell === null ? crosses : [...crosses, cell] };
  });
  const full = game.goal === null ? [] : players.flatMap((p, i) => (lineOf(p.crosses) ? [i] : []));
  return { players, duel: full.length > 1 ? full : null, winner: full.length === 1 ? full[0] : null };
}
