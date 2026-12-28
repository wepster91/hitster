// Plekken in een spel waarbij iedereen op zijn eigen telefoon speelt (game.lead): wie aan de
// beurt is, bedient de ronde. Zonder DOM, gedeeld door Bingo en Match my Beat.
export const MAX_PLAYERS = 10;

/** Nog geen naam ingevuld: deze plek is vrij voor wie de spelcode scant. */
export const isFree = (p) => /^Speler \d+$/.test(p.name);
/** Doet deze plek mee? Een vrije plek pas als iemand hem op zijn telefoon heeft gekozen. */
export const takesPart = (g, p) => !g.lead || !isFree(p);

/** Wie na deze speler aan de beurt is. */
export function nextSeat(g) {
  const n = g.players.length;
  for (let k = 1; k < n; k++) if (takesPart(g, g.players[(g.turn + k) % n])) return (g.turn + k) % n;
  return g.turn;
}

/**
 * Meedoen vanaf een telefoon: naam geven aan een vrije plek (seat), of achteraan aansluiten als
 * het spel al loopt (seat = null). deal(stand) geeft [stand, nieuwe speler] met kaart of kaartjes.
 * Geeft [spel, spelernummer] of een foutmelding.
 */
export function takeSeat(g, name, seat, deal) {
  const clean = name.trim().slice(0, 20);
  if (!clean) throw new Error('Vul je naam in');
  if (g.winner !== null) throw new Error('Dit spel is al afgelopen');
  if (isFree({ name: clean })) throw new Error('Kies een eigen naam');
  if (g.players.some((p, i) => i !== seat && p.name.toLowerCase() === clean.toLowerCase())) throw new Error('Deze naam is al in gebruik');
  if (seat !== null && !(g.players[seat] && isFree(g.players[seat]))) throw new Error('Deze plek is net bezet');
  if (seat === null && g.players.length >= MAX_PLAYERS) throw new Error(`Er doen al ${MAX_PLAYERS} spelers mee`);
  const add = (s) => {
    // Wie aan de beurt is bedient het spel, dus die plek mag niet leeg zijn.
    const turn = s.lead && isFree(s.players[s.turn]) ? (seat ?? s.players.length) : s.turn;
    if (seat !== null) return { ...s, turn, players: s.players.map((p, i) => (i === seat ? { ...p, name: clean } : p)) };
    const [next, player] = deal(s);
    return { ...next, turn, players: [...next.players, { ...player, name: clean, score: 0 }] };
  };
  // Ook in de vorige stand, anders is de nieuwe speler na Ongedaan weer weg.
  return [{ ...add(g), undo: g.undo && add(g.undo) }, seat ?? g.players.length];
}
