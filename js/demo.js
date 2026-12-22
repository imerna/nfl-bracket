// A stand-in for the database that lives in this browser only. Open any page with ?demo to use it.
import { empty, games, pick } from './engine.js';
import { DEFAULT_KICKOFF, SEASON } from './config.js';
const KEY = 'bracket-demo';
const teams = { AFC: ['Broncos', 'Bills', 'Jaguars', 'Ravens', 'Chargers', 'Patriots', 'Texans'], NFC: ['Rams', 'Eagles', 'Lions', 'Buccaneers', 'Seahawks', 'Packers', 'Bears'] };
const w = (s) => s.split(' ');
const P = {
  Ryan: [44, 'Bills Jaguars Chargers Eagles Packers Seahawks', 'Broncos Bills Rams Seahawks', 'Broncos Seahawks', 'Seahawks'],
  Jackson: [51, 'Bills Jaguars Ravens Eagles Lions Seahawks', 'Broncos Bills Rams Lions', 'Bills Lions', 'Lions'],
  Alfonso: [41, 'Bills Patriots Chargers Eagles Lions Seahawks', 'Patriots Bills Rams Eagles', 'Bills Rams', 'Rams'],
  Jimmy: [47, 'Bills Patriots Chargers Eagles Lions Buccaneers', 'Broncos Bills Rams Lions', 'Bills Rams', 'Bills'],
  Ian: [55, 'Texans Patriots Ravens Bears Lions Seahawks', 'Broncos Ravens Rams Lions', 'Broncos Rams', 'Broncos'],
};
const LATE = {
  Jay: [48, 'Bills Jaguars Ravens Eagles Lions Buccaneers', 'Ravens Bills Rams Eagles', 'Bills Eagles', 'Eagles'],
  Eain: [49, 'Texans Jaguars Chargers Bears Lions Seahawks', 'Broncos Chargers Rams Seahawks', 'Chargers Seahawks', 'Seahawks'],
};
export function seed(kind = 'open') {
  const d = { config: { teams, open: true, opened: true, closesAt: DEFAULT_KICKOFF, won: empty(), sbTotal: null }, entries: [], brackets: {}, admin: false };
  if (kind === 'early') return { config: null, entries: [], brackets: {}, admin: false };
  Object.entries(kind === 'mid' ? { ...P, ...LATE } : P).forEach(([name, [tb, ...r]], i) => { const id = name.toLowerCase(); d.entries.push({ id, name, at: i, tag: 'demo' }); d.brackets[id] = { name, tb, rounds: r.map(w) }; });
  if (kind === 'mid') { d.config.open = false; d.config.won = [w('Bills Patriots Chargers Eagles Lions Seahawks'), w('Broncos Bills Lions Seahawks'), [], []]; }
  return d;
}
export function createStore() {
  const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || seed(); } catch { return seed(); } };
  const subs = new Set();
  const save = (d) => { localStorage.setItem(KEY, JSON.stringify({ ...d, touched: true })); subs.forEach((f) => f()); };
  addEventListener('storage', (e) => { if (e.key === KEY) subs.forEach((f) => f()); });
  // A page brought back from the background or the back button may have missed changes.
  for (const ev of ['pageshow', 'focus']) addEventListener(ev, () => subs.forEach((f) => f()));
  document.addEventListener('visibilitychange', () => { if (!document.hidden) subs.forEach((f) => f()); });
  const kind = new URLSearchParams(location.search).get('demo');
  // ?demo=open never wipes a demo you've changed. "Start over" on the admin page does.
  if (['open', 'early', 'mid'].includes(kind)) { if (kind !== 'open' || !load().touched) localStorage.setItem(KEY, JSON.stringify(seed(kind))); history.replaceState(history.state, '', location.pathname + '?demo' + location.hash); }
  const isOpen = (d) => d.config && d.config.open && Date.now() < new Date(d.config.closesAt).getTime();
  const watch = (pick) => (cb, err) => { const f = () => { try { cb(pick(load())); } catch (e) { if (err) err(e); } }; subs.add(f); setTimeout(f); return () => subs.delete(f); };
  const denied = () => Object.assign(new Error('denied'), { code: 'permission-denied' });
  return {
    kind: 'demo', season: SEASON,
    watchConfig: watch((d) => d.config && { ...d.config, closesAt: new Date(d.config.closesAt) }),
    watchEntries: watch((d) => d.entries),
    watchBrackets: watch((d) => { if (isOpen(d)) throw denied(); return d.brackets; }),
    async submit({ id, name, tb, rounds, tag }) { const d = load(); if (!isOpen(d) || d.brackets[id]) throw denied(); d.entries.push({ id, name, tag, at: Date.now() }); d.brackets[id] = { name, tb, rounds }; save(d); },
    async isAdmin() { return load().admin; },
    async signIn(code) { if (code !== 'demo') throw denied(); save({ ...load(), admin: true }); },
    async saveConfig(p) { const d = load(); d.config = { ...(d.config || {}), ...p }; save(JSON.parse(JSON.stringify(d))); },
    // Demo-only helpers for rehearsing a playoff
    reset() { save({ ...seed('early'), admin: true }); },
    fill() {
      const d = load(), T = d.config.teams;
      ['Ryan', 'Jackson', 'Alfonso', 'Jimmy', 'Ian', 'Jay', 'Eain'].filter((n) => !d.brackets[n.toLowerCase()]).slice(0, Math.max(0, 7 - d.entries.length)).forEach((name, i) => {
        let r = empty();
        for (let k = 0; k < 4; k++) for (const g of games(T, r, k)) r = pick(T, r, k, g, g.teams[Math.random() < 0.6 ? 0 : 1].name);
        const id = name.toLowerCase();
        d.entries.push({ id, name, tag: 'demo', at: Date.now() + i }); d.brackets[id] = { name, tb: 34 + Math.floor(Math.random() * 28), rounds: r };
      });
      save(d);
    },
    async remove(id) { const d = load(); d.entries = d.entries.filter((e) => e.id !== id); delete d.brackets[id]; save(d); },
  };
}
