import test from 'node:test';
import assert from 'node:assert/strict';
import { BOARD, CAT_KEYS, againParty, cardOf, chooseFinal, createParty, enoughTeams, joinParty, judge, moveTo, otherCard, reachable, roll, skipParty, startParty, startTask, pathTo } from '../src/party.js';
import { CARDS } from '../src/partycards.js';

const make = (over = {}) => ({ ...startParty(createParty({ names: ['Rood', 'Blauw', 'Groen'] }), () => 0), ...over });
const die = (n) => () => (n - 0.5) / 6;
const put = (g, i, p) => ({ ...g, players: g.players.map((t, k) => (k === i ? { ...t, ...p } : t)) });

test('kaartjes: genoeg, compleet en niets dubbel', () => {
  for (const c of CAT_KEYS) {
    assert.ok(CARDS[c].length >= 60, `${c} ${CARDS[c].length}`);
    const keys = CARDS[c].map((x) => (Array.isArray(x) ? x[0] : x).toLowerCase());
    assert.equal(new Set(keys).size, keys.length, c);
  }
  for (const [q, a] of CARDS.quiz) assert.ok(q.endsWith('?') && a, q);
  // Keuzevraag: drie verschillende keuzes en het antwoord noemt de juiste letter met tekst.
  for (const [q, a, ...c] of CARDS.quiz) if (c.length) assert.ok(new Set(c).size === 3 && c.some((x, i) => a === `${'ABC'[i]}. ${x}`), q);
  for (const [q, a] of CARDS.quiz) if (q.includes('Waar of niet waar')) assert.match(a, /^(Waar|Niet waar)(\.|$)/, q);
  for (const [w, no] of CARDS.ban) assert.ok(no.length === 4 && no.every(Boolean), w);
});

test('bord: wegen lopen heen en terug, elke soort heeft een hoofdvakje', () => {
  assert.equal(BOARD.length, 41);
  BOARD.forEach((n, i) => n.next.forEach((k) => assert.ok(i === 0 || BOARD[k].next.includes(i), `${i}-${k}`)));
  assert.deepEqual(BOARD.filter((n) => n.kind === 'main').map((n) => n.cat).sort(), [...CAT_KEYS].sort());
  // naast elkaar liggende vakjes hebben nooit dezelfde soort
  BOARD.forEach((n, i) => n.next.forEach((k) => i && assert.ok(!n.cat || n.cat !== BOARD[k].cat, `${i}-${k}`)));
});

test('lopen: precies het aantal ogen, niet terug en niet door het midden', () => {
  assert.deepEqual(reachable(0, 1), [1, 2, 3, 4, 5]);
  assert.deepEqual(reachable(1, 1), [6]);
  assert.deepEqual(reachable(1, 3), [12, 40]);
  assert.deepEqual(reachable(11, 2).includes(1), true); // van de ring naar het hoofdvakje
  assert.deepEqual(reachable(12, 2).includes(12), false);
  for (let from = 0; from < 41; from++) for (let n = 1; n <= 6; n++) assert.ok(reachable(from, n).length && !reachable(from, n).includes(0), `${from} ${n}`);
});

test('beginnen kan pas met twee teams', () => {
  const g = createParty({});
  assert.equal(startParty(g), g);
  const [a] = joinParty(g, 'Rood', 0);
  assert.equal(enoughTeams(a), false);
  const [b] = joinParty(a, 'Blauw', 1);
  assert.equal(startParty(b).phase, 'roll');
  assert.throws(() => joinParty(createParty({ names: ['A', 'B', 'C', 'D'] }), 'E'), /al 4 teams/);
});

test('hoofdvakje: goed levert de kleur op en je blijft aan de beurt', () => {
  let g = roll(make(), die(1));
  assert.deepEqual([g.die, g.options, g.phase], [1, [1, 2, 3, 4, 5], 'move']);
  assert.equal(moveTo(g, 12), g);
  g = moveTo(g, 2);
  assert.deepEqual([g.phase, g.task.cat, g.task.final], ['ready', BOARD[2].cat, false]);
  assert.ok(cardOf(g.task));
  assert.notEqual(otherCard(g).task.card, g.task.card);
  assert.equal(judge(g, true), g); // tijd loopt nog niet
  g = judge(startTask(g), true);
  assert.deepEqual([g.turn, g.phase, g.players[0].discs, g.last.disc], [0, 'roll', [BOARD[2].cat], true]);
});

test('gewoon vakje: goed houdt alleen de beurt, fout geeft hem door; korte versie geeft wel de kleur', () => {
  const at = (over) => startTask(moveTo(roll(make(over), die(2)), 6));
  assert.deepEqual([judge(at(), true).players[0].discs, judge(at(), true).turn], [[], 0]);
  assert.deepEqual([judge(at(), false).turn, judge(at(), false).phase], [1, 'roll']);
  assert.deepEqual(judge(at({ quick: true }), true).players[0].discs, [BOARD[6].cat]);
});

test('dobbelsteenvakje: nog een keer gooien; bezet vakje mag niet', () => {
  const dice = BOARD.findIndex((n) => n.kind === 'dice');
  let g = put(make(), 0, { pos: BOARD[dice].next[0] });
  g = moveTo(roll(g, die(1)), dice);
  assert.deepEqual([g.phase, g.turn, g.players[0].pos], ['roll', 0, dice]);
  g = roll(put(put(make(), 0, { pos: 1 }), 1, { pos: 6 }), die(1)); // enige uitweg bezet
  assert.deepEqual([g.turn, g.phase, g.last.stuck], [1, 'roll', true]);
});

test('alle kleuren: naar het midden, eindopdracht en winnen', () => {
  let g = put(make(), 0, { discs: CAT_KEYS.filter((c) => c !== BOARD[1].cat) });
  g = judge(startTask(moveTo(roll(g, die(1)), 1)), true);
  assert.deepEqual([g.phase, g.turn, g.players[0].pos, g.last.all], ['final', 0, 0, true]);
  assert.equal(roll(g), g);
  const lost = judge(startTask(chooseFinal(g, 'draw')), false);
  assert.deepEqual([lost.turn, lost.phase, lost.winner], [1, 'roll', null]);
  assert.equal(skipParty(skipParty(lost)).phase, 'final'); // later opnieuw proberen
  const won = judge(startTask(chooseFinal(g, 'quiz')), true);
  assert.equal(won.winner, 0);
  assert.deepEqual([againParty(won).phase, againParty(won).players[0].discs], ['lobby', []]);
});

test('willekeurige spellen komen altijd tot een winnaar', () => {
  for (const quick of [true, false]) {
    let total = 0;
    for (let k = 0; k < 60; k++) {
      let g = startParty(createParty({ names: ['A', 'B', 'C', 'D'].slice(0, 2 + (k % 3)), quick }));
      let n = 0;
      for (; g.winner === null; n++) {
        assert.ok(n < 20000);
        if (g.phase === 'roll') g = roll(g);
        else if (g.phase === 'move') g = moveTo(g, g.options.find((o) => BOARD[o].kind === 'main' && !g.players[g.turn].discs.includes(BOARD[o].cat)) ?? g.options[Math.floor(Math.random() * g.options.length)]);
        else if (g.phase === 'final') g = chooseFinal(g, CAT_KEYS[k % 5]);
        else if (g.phase === 'ready') g = startTask(g);
        else { g = judge(g, Math.random() < 0.6); total++; }
      }
    }
    console.log(quick ? 'kort' : 'normaal', 'gemiddeld opdrachten per spel', Math.round(total / 60));
  }
});

test('loopje: elke zet heeft een route van precies zoveel stappen langs verbonden vakjes', () => {
  for (let from = 0; from < BOARD.length; from++)
    for (let die = 1; die <= 6; die++)
      for (const to of reachable(from, die)) {
        const path = pathTo(from, to, die);
        assert.equal(path.length, die + 1);
        assert.deepEqual([path[0], path.at(-1)], [from, to]);
        for (let i = 1; i < path.length; i++) assert.ok(BOARD[path[i - 1]].next.includes(path[i]) && path[i] !== 0 && path[i] !== path[i - 2]);
      }
});
