// Flying Mic met eigen telefoons: het team met de microfoon typt zijn antwoord,
// en bij zingen of neuriën stemmen de andere teams of het goed was.
// De spelleider houdt altijd het laatste woord.
import { MIC_COLORS, activePlayer, placeMicCard } from './game.js';
import { checkAnswer } from './bingo.js';

const QUESTIONS = { pink: 'title', blue: 'artist', green: 'solo' };

/** Staat er nu een opdracht open? */
export const micOpen = (g) => g.mode === 'mic' && !!g.mic && !g.placing && !g.revealed && g.winner === null;

/** Kenmerk van deze beurt: bij het volgende team telt een oud antwoord niet meer. */
export const micRound = (g) => `mic-${g.deck.order[g.deck.pos]}-${g.mic.color}-${activePlayer(g)}`;

/** Kaart leggen vanaf de telefoon van het team; alleen als datzelfde team nog aan zet is met deze kaart. */
export const placeFromPhone = (g, round, slot, year) =>
  g.mode === 'mic' && g.mic && g.placing && !g.revealed && g.winner === null && micRound(g) === round ? placeMicCard({ ...g, slot }, year) : g;

/** De vraag zoals het invulveld van Bingo hem kent; null bij zingen of neuriën. */
export const micQuestion = (g) => (QUESTIONS[g.mic.color] ? { key: QUESTIONS[g.mic.color], cat: { name: g.mic.color === 'pink' ? 'Titel' : 'Artiest of groep', css: MIC_COLORS[g.mic.color].css } } : null);

const now = (g, sent, i) => (sent[i]?.round === micRound(g) ? sent[i].value : null);

/** Wat het team met de microfoon heeft ingevuld, of null. */
export const micAnswer = (g, sent = {}) => (micOpen(g) && micQuestion(g) ? now(g, sent, activePlayer(g)) : null);

/** Lijkt het antwoord goed? true, false (alleen bij solo of groep) of null: zelf beoordelen. */
export function micCheck(g, value, song) {
  const { key, cat } = micQuestion(g);
  return checkAnswer(key, cat, value, song)?.right ?? null;
}

/** Stemmen van de andere teams bij zingen of neuriën. */
export function micVotes(g, sent = {}) {
  const votes = { yes: [], no: [] };
  if (!micOpen(g) || micQuestion(g)) return votes;
  g.players.forEach((_, i) => {
    if (i !== activePlayer(g)) votes[now(g, sent, i)]?.push(i);
  });
  return votes;
}
