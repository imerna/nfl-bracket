// Pure bracket logic: reseeding, scoring, max possible, elimination, tiebreaker.
// A "rounds" value is four lists of winning team names: [wild card, divisional, conference, super bowl].
export const PTS = [1, 2, 4, 8];
export const NEED = [6, 4, 2, 1];
export const ROUNDS = ['Wild Card', 'Divisional', 'Conference', 'Super Bowl'];
export const CONFS = ['AFC', 'NFC'];
export const empty = () => [[], [], [], []];

export const ABBR = {
  Bengals: 'CIN', Bills: 'BUF', Broncos: 'DEN', Browns: 'CLE', Chargers: 'LAC', Chiefs: 'KC', Colts: 'IND', Dolphins: 'MIA', Jaguars: 'JAX', Jets: 'NYJ', Patriots: 'NE', Raiders: 'LV', Ravens: 'BAL', Steelers: 'PIT', Texans: 'HOU', Titans: 'TEN',
  '49ers': 'SF', Bears: 'CHI', Buccaneers: 'TB', Cardinals: 'ARI', Commanders: 'WAS', Cowboys: 'DAL', Eagles: 'PHI', Falcons: 'ATL', Giants: 'NYG', Lions: 'DET', Packers: 'GB', Panthers: 'CAR', Rams: 'LAR', Saints: 'NO', Seahawks: 'SEA', Vikings: 'MIN',
};
/** One round of picks in a fixed order, so rows line up between players. Wild card goes game by game, later rounds by conference and seed. */
export const inOrder = (teams, rounds, r) => r === 0 ? games(teams, rounds, 0).map((g) => winnerOf(g, rounds[0])) : CONFS.flatMap((c) => winnersIn(teams, rounds[r], c));

const seedOf = (teams, c, name) => teams[c].indexOf(name) + 1;
const winnersIn = (teams, list, c) => list.filter((n) => teams[c].includes(n)).sort((a, b) => seedOf(teams, c, a) - seedOf(teams, c, b));

/** Games in round r. A conference's games appear only once its previous round is finished. */
export function games(teams, rounds, r) {
  if (r === 3) {
    const sides = CONFS.map((c) => winnersIn(teams, rounds[2], c)[0]);
    return sides.every(Boolean) ? [{ key: 'SB', conf: '', teams: CONFS.map((c, i) => ({ name: sides[i], seed: seedOf(teams, c, sides[i]) })) }] : [];
  }
  return CONFS.flatMap((c) => {
    const T = teams[c];
    let pairs;
    if (r === 0) pairs = [[T[1], T[6]], [T[2], T[5]], [T[3], T[4]]];
    else {
      const w = winnersIn(teams, rounds[r - 1], c);
      if (w.length < [3, 2][r - 1]) return [];
      pairs = r === 1 ? [[T[0], w[2]], [w[0], w[1]]] : [w];
    }
    return pairs.map((p, i) => ({ key: c + i, conf: c, teams: p.map((name) => ({ name, seed: seedOf(teams, c, name) })) }));
  });
}
export const winnerOf = (game, list) => (game.teams.find((t) => list.includes(t.name)) || {}).name;
export const isComplete = (rounds) => rounds.every((l, i) => l.length === NEED[i]);

/** Pick a winner. Later picks survive only if that exact matchup still exists. */
export function pick(teams, rounds, r, game, name) {
  const next = rounds.map((l) => [...l]);
  const names = game.teams.map((t) => t.name);
  next[r] = [...next[r].filter((n) => !names.includes(n)), name];
  return carry(teams, rounds, next, r);
}
/** Clear a winner (admin undo). */
export function unpick(teams, rounds, r, game) {
  const next = rounds.map((l) => [...l]);
  const names = game.teams.map((t) => t.name);
  next[r] = next[r].filter((n) => !names.includes(n));
  return carry(teams, rounds, next, r);
}
function carry(teams, old, next, r) {
  for (let i = r + 1; i < 4; i++) {
    const was = games(teams, old, i);
    next[i] = games(teams, next, i).flatMap((g) => {
      const same = was.find((w) => w.teams.every((a, k) => a.name === g.teams[k].name));
      const won = same && winnerOf(same, old[i]);
      return won ? [won] : [];
    });
  }
  return next;
}

export const byRound = (picks, won) => picks.map((l, i) => l.filter((n) => won[i].includes(n)).length * PTS[i]);
export const total = (picks, won) => byRound(picks, won).reduce((a, b) => a + b, 0);

/** Teams that can still win a game, given real results. */
export function aliveTeams(teams, won) {
  const alive = new Set(CONFS.flatMap((c) => teams[c]));
  for (let r = 0; r < 4; r++) for (const g of games(teams, won, r)) {
    const w = winnerOf(g, won[r]);
    if (w) for (const t of g.teams) if (t.name !== w) alive.delete(t.name);
  }
  return alive;
}

/** Visit every way the remaining games can finish (at most 2^13 = 8,192). */
export function eachOutcome(teams, won, visit) {
  const cur = won.map((l) => [...l]);
  const step = (r) => {
    for (; r < 4; r++) {
      const g = games(teams, cur, r).find((x) => !winnerOf(x, cur[r]));
      if (!g) continue;
      for (const t of g.teams) { cur[r].push(t.name); step(r); cur[r].pop(); }
      return;
    }
    visit(cur);
  };
  step(0);
}

const ORD = (n) => n + (['th', 'st', 'nd', 'rd'][n % 100 > 10 && n % 100 < 14 ? 0 : n % 10] || 'th');

/**
 * players: [{ name, rounds, tb }]. Order in is order out: a player's lane never moves.
 * sbTotal: real combined Super Bowl points, or null.
 */
export function standings(teams, won, players, sbTotal = null) {
  const ps = players.map((p) => ({ ...p, by: byRound(p.rounds, won), pts: total(p.rounds, won) }));
  const n = ps.length;
  const max = ps.map((p) => p.pts), canWin = ps.map(() => false);
  const beats = ps.map(() => ps.map(() => true)); // beats[a][b]: a finishes ahead of b in every outcome
  eachOutcome(teams, won, (o) => {
    const s = ps.map((p) => total(p.rounds, o));
    const top = Math.max(...s);
    for (let a = 0; a < n; a++) {
      if (s[a] > max[a]) max[a] = s[a];
      if (s[a] === top) canWin[a] = true; // a possible tie counts as alive
      for (let b = 0; b < n; b++) if (!(s[a] > s[b])) beats[a][b] = false;
    }
  });
  const over = isComplete(won);
  let winners = [], waiting = false;
  if (over && n) {
    const top = Math.max(...ps.map((p) => p.pts));
    winners = ps.filter((p) => p.pts === top);
    if (winners.length > 1) {
      if (sbTotal == null) waiting = true;
      else {
        const best = Math.min(...winners.map((p) => Math.abs(p.tb - sbTotal)));
        winners = winners.filter((p) => Math.abs(p.tb - sbTotal) === best);
      }
    }
  }
  const names = winners.map((p) => p.name);
  ps.forEach((p, i) => {
    p.max = max[i];
    p.out = over ? !names.includes(p.name) : !canWin[i];
    const boss = ps.filter((_, k) => k !== i && beats[k][i]).sort((a, b) => b.pts - a.pts)[0];
    p.why = over || !p.out ? '' : boss ? `${boss.name} finishes ahead of ${p.name} in every remaining outcome.` : `No remaining set of results gets ${p.name} to first.`;
    const rank = 1 + ps.filter((q) => q.pts > p.pts).length;
    const tied = ps.filter((q) => q.pts === p.pts).length > 1;
    p.place = over && names.includes(p.name) && !waiting ? (names.length > 1 ? 'Shared win' : 'Winner') : (tied ? 'Tied for ' : '') + ORD(rank) + (p.out && !over ? ', eliminated' : '');
  });
  return { players: ps, over, waiting, winners: names };
}

/** The teams as one string, for telling whether a saved draft is for these teams. Built from the lists, not the whole object, so the order Firestore returns the AFC and NFC keys in can't break the match. */
export const teamsKey = (t) => JSON.stringify(t ? [t.AFC, t.NFC] : null);

export const cleanName = (s) => s.replace(/[^\p{L}\p{N} .'-]/gu, '').replace(/\s+/g, ' ').replace(/^[ .'-]+/, '');
export const nameId = (s) => cleanName(s).trim().toLowerCase();
