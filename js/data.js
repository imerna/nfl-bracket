// Live data for the pages: the season, who's in, and (once entries close) everyone's picks.
import { useState, useEffect } from '../vendor/ui.js';
import { configured, createStore as live } from './store.js';
import { createStore as demo } from './demo.js';
const isDemo = new URLSearchParams(location.search).has('demo');
export const store = isDemo ? demo() : configured ? live() : null;
export const q = isDemo ? '?demo' : '';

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
