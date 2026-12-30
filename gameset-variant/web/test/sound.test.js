import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { BOX_LEVELS, LEVELS, PASS, SOUND_COUNT, againSound, answersOf, boxText, checkSound, createSound, guessers, hintsOf, joinSound, judgeSound, keywords, looksRight, nextSound, otherSound, parseBox, played, skipSound, soundOf, soundOrder, soundRound } from '../src/sound.js';
import { MAKERS, SOUNDS } from '../src/soundcards.js';
import { soundPart, wavOf } from '../src/soundplay.js';

const all = Array.from({ length: SOUND_COUNT }, (_, i) => i);
const make = (more) => createSound({ names: ['An', 'Bo', 'Cas'], order: [52, 6, 0, 2, 4], goal: 5, ...more });
const say = (g, o) => Object.fromEntries(Object.entries(o).map(([i, value]) => [i, { round: soundRound(g), value }]));
const wrong = (g) => judgeSound(checkSound(played(g), say(g, { 1: 'een eend' })), []);

test('elk geluid heeft een bestand, maker, antwoord, goede woorden en twee hints die het niet verklappen', () => {
  assert.equal(MAKERS.length, SOUND_COUNT);
  for (const n of all) assert.ok(fs.statSync(new URL(`../public/geluiden/${n}.mp3`, import.meta.url)).size > 3000, n);
  for (const [answer, ok, hints] of SOUNDS) {
    assert.ok(looksRight({ ok }, answer), answer);
    assert.equal(hints.length, 2);
    for (const h of hints) for (const w of ok) assert.ok(!h.toLowerCase().split(/[^a-zë]+/).includes(w), `${answer}: ${w}`);
  }
});

test('volgorde: elke soort eerst één keer, eigen geluiden ertussen, niets dubbel', () => {
  const order = soundOrder(all, 3);
  assert.equal(new Set(order).size, SOUND_COUNT + 3);
  assert.equal(new Set(order.filter((n) => n < SOUND_COUNT).slice(0, 50).map((n) => n >> 1)).size, 50);
  assert.ok(order.slice(0, 6).filter((n) => n >= SOUND_COUNT).length === 3);
  assert.equal(new Set(soundOrder([0, 2], 5)).size, 7);
});

test('de spelleider raadt niet mee en antwoorden tellen pas na het geluid', () => {
  const g = make();
  assert.deepEqual(guessers(g), [1, 2]);
  assert.equal(checkSound(g, say(g, { 1: 'glas' })), g);
  const p = played(g);
  assert.deepEqual(answersOf(p, { ...say(p, { 1: 'glas' }), 2: { round: 'oud', value: 'x' } }), { 1: 'glas' });
});

test('niemand goed: langer stuk, dan hints, dan het antwoord', () => {
  let g = make();
  assert.deepEqual(hintsOf(g), []);
  g = wrong(g);
  assert.deepEqual([g.level, g.phase, g.tried], [1, 'ask', ['een eend']]);
  g = wrong(wrong(g));
  assert.deepEqual([g.level, hintsOf(g).length, g.tried.length], [3, 2, 1]);
  g = wrong(g);
  assert.deepEqual([g.phase, g.revealed, g.points], ['result', true, {}]);
  assert.deepEqual([nextSound(g).turn, nextSound(g).level, nextSound(g).tried], [1, 0, []]);
});

test('iedereen die het goed heeft krijgt de punten van die stap; geen idee telt nooit', () => {
  let g = wrong(make());
  g = judgeSound(checkSound(g, say(g, { 1: 'glas', 2: PASS })), [1, 2]);
  assert.deepEqual(g.players.map((p) => p.score), [0, LEVELS[1].points, 0]);
  assert.equal(judgeSound(g, [1]), g);
});

test('winnen: genoeg punten en als enige bovenaan', () => {
  const g = { ...make(), phase: 'result' };
  const at = (...s) => nextSound({ ...g, players: g.players.map((p, i) => ({ ...p, score: s[i] })) }).winner;
  assert.deepEqual([at(4, 4, 0), at(5, 6, 0), at(6, 6, 0)], [null, 1, null]);
  assert.equal(againSound({ ...g, code: 'ABCD', winner: 1 }).players[1].score, 0);
});

test('eigen geluid, nakijkvoorstel, ander geluid, overnemen en later meedoen', () => {
  const own = [{ id: 'ab', answer: 'De koffiezetmachine', hints: ['Elke ochtend'] }];
  const g = make({ own, order: [SOUND_COUNT, 0] });
  const s = soundOf(g);
  assert.deepEqual([s.url, s.answer, hintsOf({ ...g, level: 3 })], ['/api/sounds/ab.wav', 'De koffiezetmachine', ['Elke ochtend', 'Dat laatste woord begint met KO.']]);
  assert.ok(looksRight(s, 'koffiezetmachine') && !looksRight(s, 'thee') && !looksRight(s, PASS));
  assert.deepEqual(keywords('Het openen van een ritssluiting'), ['ritssluiting']);
  assert.ok(looksRight(soundOf(make()), 'Een Scherven bak') && !looksRight(soundOf(make()), 'hond'));
  assert.equal(soundOf(otherSound(g)).url, '/geluiden/0.mp3');
  assert.deepEqual([skipSound(g).turn, skipSound(g).round], [1, 2]);
  assert.equal(joinSound(g, 'Dé')[0].players.length, 4);
});

test('eigen opname: stilte eraf, niet te lang, geldig wav-bestand', async () => {
  const x = new Float32Array(1000 * 20);
  for (let i = 3000; i < 15000; i++) x[i] = 0.5 * Math.sin(i);
  const [a, b, peak] = soundPart(x, 1000, 8);
  assert.ok(a > 2900 && a <= 3000 && b === a + 8000 && peak > 0.49);
  const w = Buffer.from(await wavOf(new Int16Array(100), 22050).arrayBuffer());
  assert.deepEqual([w.length, w.toString('latin1', 0, 4), w.readUInt32LE(24), w.readUInt32LE(40)], [244, 'RIFF', 22050, 200]);
});

test('thuiseditie: nummer en link, meteen antwoorden, hints van de spelleider en 3-2-1 punten', () => {
  let g = make({ box: true, order: [115, 7] });
  assert.deepEqual([soundOf(g).link, g.plays], ['https://hetgeluidthuiseditie.com/qr/115', 1]);
  g = judgeSound(checkSound(g, say(g, { 1: 'zeep', 2: PASS }), 'Een deur van de schuur'), [], { answer: 'Een deur van de schuur' });
  assert.deepEqual([g.level, hintsOf(g)], [1, ['Het antwoord heeft 4 woorden. Het laatste woord heeft 6 letters.']]);
  assert.ok(looksRight(soundOf(g), 'schuurdeur') && !looksRight(soundOf(g), 'zeep'));
  g = judgeSound(checkSound(g, {}), [], { hint: ' In de tuin ' });
  assert.deepEqual([g.level, hintsOf(g).at(-1)], [2, 'In de tuin']);
  const done = judgeSound(checkSound(g, say(g, { 2: 'schuur' })), [2]);
  assert.deepEqual([done.phase, done.points, done.answer], ['result', { 2: BOX_LEVELS[2].points }, 'Een deur van de schuur']);
  const next = nextSound(done);
  assert.deepEqual([next.answer, next.told, next.plays, soundOf(next).nr], ['', [], 1, 7]);
  assert.equal(looksRight(soundOf(next), 'alles'), false);
});

test('eigen antwoordenlijst: regels lezen, terugschrijven en fouten aanwijzen', () => {
  const { cards, bad } = parseBox('12 | De kliko | Elke week | Hij is groen\n\n7 Een rits\n#200. | De deurbel\n0 | x\n201 | y\n12 | dubbel\nzonder nummer\n9 |');
  assert.deepEqual(cards, { 7: { answer: 'Een rits', hints: [] }, 12: { answer: 'De kliko', hints: ['Elke week', 'Hij is groen'] }, 200: { answer: 'De deurbel', hints: [] } });
  assert.deepEqual(bad, [5, 6, 7, 8, 9]);
  assert.deepEqual(parseBox(boxText(cards)), { cards, bad: [] });
  const noAnswer = { 5: { answer: '', hints: ['Alleen een hint'] } };
  assert.deepEqual(parseBox(boxText(noAnswer)).cards, noAnswer);
});
