import test from 'node:test';
import assert from 'node:assert/strict';
import * as E from '../js/engine.js';
const teams = { AFC: ['Broncos','Bills','Jaguars','Ravens','Chargers','Patriots','Texans'], NFC: ['Rams','Eagles','Lions','Buccaneers','Seahawks','Packers','Bears'] };
const w = (s) => s.split(' ').filter(Boolean);
const R = (...a) => a.map(w);
const P = [
  { name: 'Ryan', tb: 44, rounds: R('Bills Jaguars Chargers Eagles Packers Seahawks', 'Broncos Bills Rams Seahawks', 'Broncos Seahawks', 'Seahawks') },
  { name: 'Jackson', tb: 51, rounds: R('Bills Jaguars Ravens Eagles Lions Seahawks', 'Broncos Bills Rams Lions', 'Bills Lions', 'Lions') },
  { name: 'Alfonso', tb: 41, rounds: R('Bills Patriots Chargers Eagles Lions Seahawks', 'Patriots Bills Rams Eagles', 'Bills Rams', 'Rams') },
  { name: 'Jimmy', tb: 47, rounds: R('Bills Patriots Chargers Eagles Lions Buccaneers', 'Broncos Bills Rams Lions', 'Bills Rams', 'Bills') },
];
const NOW = R('Bills Patriots Chargers Eagles Lions Seahawks', 'Broncos Bills Lions Seahawks', '', '');
const rnd = (g) => g.teams[Math.random() < .5 ? 0 : 1].name;
function randomBracket(start = E.empty()) { let p = start; for (let r = 0; r < 4; r++) for (const g of E.games(teams, p, r)) if (!E.winnerOf(g, p[r])) p = E.pick(teams, p, r, g, rnd(g)); return p; }

test('reseeding: the 1 seed always gets the lowest seed left', () => {
  const g = E.games(teams, R('Texans Jaguars Ravens', '', '', ''), 1);
  assert.deepEqual(g.map((x) => x.teams.map((t) => t.seed)), [[1, 7], [3, 4]]);
  const h = E.games(teams, R('Bills Jaguars Chargers', '', '', ''), 1);
  assert.deepEqual(h.map((x) => x.teams.map((t) => t.seed)), [[1, 5], [2, 3]]);
});
test('no divisional games until the conference finishes wild card', () => assert.equal(E.games(teams, R('Bills Jaguars', '', '', ''), 1).length, 0));
test('1,000 random brackets are legal and complete', () => { for (let i = 0; i < 1000; i++) { const b = randomBracket(); assert.ok(E.isComplete(b)); for (let r = 1; r < 4; r++) for (const n of b[r]) assert.ok(b[r - 1].includes(n) || (r === 1 && (n === 'Broncos' || n === 'Rams'))); } });
test('a perfect bracket is 30 points', () => { const b = randomBracket(); assert.equal(E.total(b, b), 30); });
test('8,192 outcomes from an empty bracket', () => { let n = 0; E.eachOutcome(teams, E.empty(), () => n++); assert.equal(n, 8192); });
test('points count by team, even against a different opponent', () => {
  const picks = R('Texans Jaguars Ravens Eagles Lions Buccaneers', 'Broncos Jaguars Rams Eagles', 'Jaguars Rams', 'Rams'); // Jaguars over Ravens
  const won = R('Bills Jaguars Ravens', 'Jaguars', '', ''); // really Jaguars over Bills
  assert.deepEqual(E.byRound(picks, won), [2, 2, 0, 0]);
});
test('mid-playoffs standings', () => {
  const s = E.standings(teams, NOW, P).players;
  assert.deepEqual(s.map((p) => [p.name, p.pts, p.max, p.out]), [['Ryan', 10, 26, false], ['Jackson', 10, 26, false], ['Alfonso', 8, 12, true], ['Jimmy', 11, 23, false]]);
  assert.equal(s[2].why, 'Jimmy finishes ahead of Alfonso in every remaining outcome.');
  assert.equal(s[0].place, 'Tied for 2nd');
});
test('max is exact when two live picks must meet each other', () => {
  // This player has both the Lions and Seahawks winning in the divisional round, but they now play each other.
  const won = R('Bills Jaguars Ravens Eagles Packers Seahawks', '', '', ''); // NFC: Rams-Packers, Eagles-Seahawks
  const p = { name: 'X', tb: 1, rounds: R('Bills Jaguars Ravens Eagles Bears Seahawks'.replace('Bears', 'Lions'), 'Broncos Bills Eagles Seahawks', 'Bills Eagles', 'Eagles') };
  const simple = 5 + 2 * 4 + 4 * 2 + 8;
  const s = E.standings(teams, won, [p]).players[0];
  assert.equal(s.pts, 5); assert.ok(s.max < simple); assert.equal(s.max, 5 + 6 + 8 + 8);
});
test('elimination agrees with brute force on 60 random pools', () => {
  for (let k = 0; k < 60; k++) {
    const real = randomBracket(); const won = real.map((l, i) => i < 1 ? l : i === 1 ? l.slice(0, 2 + (k % 3)) : []);
    const pool = Array.from({ length: 7 }, (_, i) => ({ name: 'P' + i, tb: i, rounds: randomBracket() }));
    const s = E.standings(teams, won, pool).players;
    const alive = new Set(), max = pool.map(() => 0);
    E.eachOutcome(teams, won, (o) => { const t = pool.map((p) => E.total(p.rounds, o)); const m = Math.max(...t); t.forEach((x, i) => { max[i] = Math.max(max[i], x); if (x === m) alive.add(i); }); });
    s.forEach((p, i) => { assert.equal(p.out, !alive.has(i)); assert.equal(p.max, max[i]); });
    assert.ok(alive.size > 0);
  }
});
test('tiebreaker: closest wins over or under, equal distance shares, missing total waits', () => {
  const b = randomBracket(); const pool = [40, 50, 60].map((tb, i) => ({ name: 'P' + i, tb, rounds: b }));
  assert.deepEqual(E.standings(teams, b, pool, 47).winners, ['P1']);
  assert.deepEqual(E.standings(teams, b, pool, 55).winners, ['P1', 'P2']);
  assert.equal(E.standings(teams, b, pool, null).waiting, true);
});
test('changing a pick keeps later picks only where the matchup survives', () => {
  const b = P[3].rounds; const g = E.games(teams, b, 1).find((x) => x.teams.some((t) => t.name === 'Lions'));
  const n = E.pick(teams, b, 1, g, 'Eagles');
  assert.ok(n[2].includes('Bills')); assert.ok(!n[2].includes('Rams')); assert.equal(n[3].length, 0);
  assert.deepEqual(E.pick(teams, b, 1, g, 'Lions').map((l) => [...l].sort()), b.map((l) => [...l].sort()));
});
test('names', () => { assert.equal(E.nameId(' RYAN  '), 'ryan'); assert.equal(E.nameId('a/b'), 'ab'); assert.equal(E.nameId('..'), ''); });
test('fast enough for a phone', () => { const t = performance.now(); E.standings(teams, E.empty(), Array.from({ length: 8 }, (_, i) => ({ name: 'P' + i, tb: 1, rounds: randomBracket() }))); const ms = performance.now() - t; console.log('full enumeration ms', Math.round(ms)); assert.ok(ms < 1500); });
test('table rows line up between players', () => {
  assert.deepEqual(E.inOrder(teams, P[0].rounds, 0), w('Bills Jaguars Chargers Eagles Packers Seahawks'));
  assert.deepEqual(E.inOrder(teams, R('', 'Rams Bills Eagles Broncos', '', ''), 1), w('Broncos Bills Rams Eagles'));
  assert.equal(new Set(Object.values(E.ABBR)).size, 32);
});

test('a saved draft still matches when the database returns the conferences in the other order', () => {
  assert.equal(E.teamsKey({ NFC: teams.NFC, AFC: teams.AFC }), E.teamsKey(teams));
  assert.notEqual(E.teamsKey({ ...teams, AFC: [...teams.AFC].reverse() }), E.teamsKey(teams));
});
