// Live data for the pages: the season, who's in, and (once entries close) everyone's picks.
import { useState, useEffect } from '../vendor/ui.js';
import { configured, createStore as live, watchSite } from './store.js';
import { createStore as demo } from './demo.js';
// The address picks the season: ?demo, ?practice, ?season=2026, or the current one.
const args = new URLSearchParams(location.search);
const asked = (args.get('season') || '').match(/^\d{4}$/);
export const mode = args.has('demo') ? 'demo' : !configured ? 'none' : args.has('practice') ? 'practice' : 'live';
export const q = mode === 'demo' ? '?demo' : mode === 'practice' ? '?practice' : asked ? '?season=' + asked[0] : '';
const fixed = mode === 'practice' ? 'practice' : asked && asked[0];
export let store = mode === 'demo' ? demo() : mode === 'none' ? null : fixed ? live(fixed) : null;

/** Waits for the current season, then follows it if admin starts a new one. */
export function useSeason() {
  const [season, setSeason] = useState(store && store.season), [site, setSite] = useState(null), [slow, setSlow] = useState(false);
  useEffect(() => {
    if (mode === 'demo' || mode === 'none') return;
    const t = setTimeout(() => setSlow(true), 6000);
    const stop = watchSite((s) => {
      setSite(s);
      if (!fixed && (!store || store.season !== s.current)) { store = live(s.current); setSeason(s.current); }
    }, () => setSlow(true));
    return () => { stop(); clearTimeout(t); };
  }, []);
  return { season, site, slow };
}

export function useData() {
  const [config, setConfig] = useState(undefined);
  const [entries, setEntries] = useState(undefined);
  const [brackets, setBrackets] = useState(null);
  const [error, setError] = useState('');
  const [now, setNow] = useState(Date.now());
  const [tries, retry] = useState(0);
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    const bad = (e) => setError(e.code || String(e));
    const a = store.watchConfig((c) => { setConfig(c); setError(''); }, bad), b = store.watchEntries(setEntries, bad);
    const t = setInterval(() => setNow(Date.now()), 15000), z = setTimeout(() => setSlow(true), 6000);
    return () => { a(); b(); clearInterval(t); clearTimeout(z); };
  }, []);
  useEffect(() => { // phones pause timers in the background, so check the clock again on return
    const f = () => setNow(Date.now());
    addEventListener('pageshow', f); document.addEventListener('visibilitychange', f);
    return () => { removeEventListener('pageshow', f); document.removeEventListener('visibilitychange', f); };
  }, []);
  const closes = config ? config.closesAt.getTime() : 0;
  const isOpen = Boolean(config && config.open && now < closes);
  const phase = config === undefined || entries === undefined ? 'loading' : !config || !config.opened ? 'early' : isOpen ? 'open' : 'closed';
  useEffect(() => { // flip to the standings right at kickoff
    const ms = closes - Date.now();
    if (!isOpen || ms > 2 ** 31 - 1) return;
    const t = setTimeout(() => setNow(Date.now()), Math.max(0, ms) + 300);
    return () => clearTimeout(t);
  }, [closes, isOpen]);
  useEffect(() => {
    if (phase !== 'closed') { setBrackets(null); return; }
    let t; // a phone clock running fast asks too early, so ask again
    const stop = store.watchBrackets(setBrackets, () => { t = setTimeout(() => retry((n) => n + 1), 4000); });
    return () => { stop(); clearTimeout(t); };
  }, [phase, tries]);
  return { config, entries, brackets, phase, error, now, slow };
}
