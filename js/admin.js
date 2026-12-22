import { html, render, useState, useEffect } from '../vendor/ui.js';
import * as E from './engine.js';
import { store, mode, q, useData, useSeason } from './data.js';
import { saveSite } from './store.js';
import { DEFAULT_KICKOFF } from './config.js';
const NFL = {
  AFC: ['Bengals', 'Bills', 'Broncos', 'Browns', 'Chargers', 'Chiefs', 'Colts', 'Dolphins', 'Jaguars', 'Jets', 'Patriots', 'Raiders', 'Ravens', 'Steelers', 'Texans', 'Titans'],
  NFC: ['49ers', 'Bears', 'Buccaneers', 'Cardinals', 'Commanders', 'Cowboys', 'Eagles', 'Falcons', 'Giants', 'Lions', 'Packers', 'Panthers', 'Rams', 'Saints', 'Seahawks', 'Vikings'],
};
const local = (d) => new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 16);
const when = (d) => d.toLocaleString('en-US', { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', timeZoneName: 'short' });

function Gate({ ok }) {
  const [code, setCode] = useState(''), [msg, setMsg] = useState('');
  const go = async (e) => { e.preventDefault(); setMsg('Checking\u2026'); try { await store.signIn(code.trim()); ok(); } catch (x) { setMsg(x.code === 'permission-denied' ? 'That code isn\u2019t right.' : 'Couldn\u2019t check the code: ' + (x.code || x.message)); } };
  return html`<form class="card" onSubmit=${go}><label for="code">Admin code</label><input id="code" type="text" autocomplete="off" autocapitalize="none" value=${code} onInput=${(e) => setCode(e.target.value)} /><button class="main">Continue</button><p role="status">${msg}</p>${store.kind === 'demo' && html`<p>In the demo, the code is demo.</p>`}</form>`;
}

function Teams({ config, locked, save }) {
  const [t, setT] = useState(() => config && config.teams ? config.teams : { AFC: Array(7).fill(''), NFC: Array(7).fill('') });
  const [edit, setEdit] = useState(!config || !config.teams);
  const all = [...t.AFC, ...t.NFC], full = all.every(Boolean) && new Set(all).size === 14;
  if (!edit) return html`<section class="card"><h2>Teams and seeds</h2><div class="two">${E.CONFS.map((c) => html`<ol><b>${c}</b>${config.teams[c].map((n) => html`<li>${n}</li>`)}</ol>`)}</div>
    ${locked ? html`<p>Locked, because brackets are already in.</p>` : html`<button onClick=${() => setEdit(true)}>Edit teams</button>`}</section>`;
  return html`<section class="card"><h2>Teams and seeds</h2><p>Seed 1 in each conference gets the bye.</p>
    <div class="two">${E.CONFS.map((c) => html`<div><b>${c}</b>${t[c].map((v, i) => html`<label class="seed">${i + 1}<select aria-label=${`${c} seed ${i + 1}`} value=${v} onChange=${(e) => setT({ ...t, [c]: t[c].map((x, k) => k === i ? e.target.value : x) })}>
      <option value="">Pick a team</option>${NFL[c].map((n) => html`<option value=${n} selected=${n === v} disabled=${n !== v && t[c].includes(n)}>${n}</option>`)}</select></label>`)}</div>`)}</div>
    <button class="main" disabled=${!full} onClick=${async () => { if (await save({ teams: t, won: E.empty(), sbTotal: null, open: Boolean(config && config.open), opened: Boolean(config && config.opened), closesAt: config ? config.closesAt : new Date(DEFAULT_KICKOFF) })) setEdit(false); }}>${full ? 'Save teams' : 'Pick all 14 teams'}</button></section>`;
}

function Seasons({ site, setMsg }) {
  const [ask, setAsk] = useState(null);
  if (!site) return null;
  const next = String(Math.max(...site.all.map(Number)) + 1);
  const go = async (year) => {
    if (ask !== year) return setAsk(year);
    setAsk(null); setMsg('Saving\u2026');
    try { await saveSite({ current: year, all: [...new Set([...site.all, year])].sort() }); setMsg(`The main link now shows ${year}.`); } catch (e) { setMsg('Not saved: ' + (e.code || e.message)); }
  };
  return html`<section class="card"><h2>Seasons</h2><p>The main link shows <b>${site.current}</b>. Older seasons are kept.</p>
    ${site.all.filter((y) => y !== site.current).map((y) => html`<div class="row"><span>${y}</span><span><a class="btn" href=${'index.html?season=' + y}>View</a><button onClick=${() => go(y)}>${ask === y ? 'Tap again to switch' : 'Make current'}</button></span></div>`)}
    <button onClick=${() => go(next)}>${ask === next ? `Tap again: everyone\u2019s link will show ${next}` : `Start the ${next} season`}</button></section>`;
}
function Clear({ entries, setMsg }) {
  const [text, setText] = useState(''), practice = mode === 'practice', word = practice ? 'clear' : store.season;
  const go = async () => { setText(''); setMsg('Clearing\u2026'); try { await store.clear(entries.map((e) => e.id)); setMsg('Cleared. It\u2019s a fresh start.'); } catch (e) { setMsg('Not cleared: ' + (e.code || e.message)); } };
  return html`<section class="card"><h2>${practice ? 'Clear the practice round' : `Clear the ${store.season} season`}</h2>
    <p>Erases ${entries.length === 1 ? '1 bracket' : entries.length + ' brackets'}, the teams and all results${practice ? ', so you can practice again.' : '. This is the real season, and it can\u2019t be undone.'}</p>
    <label for="cl">Type ${word} to confirm</label><input id="cl" type="text" autocomplete="off" autocapitalize="none" value=${text} onInput=${(e) => setText(e.target.value)} />
    <button class="del" disabled=${text.trim().toLowerCase() !== word} onClick=${go}>${practice ? 'Clear practice round' : 'Clear this season'}</button></section>`;
}
function Panel({ site }) {
  const { config, entries, phase, now, error, slow } = useData();
  const [msg, setMsg] = useState(''), [ask, setAsk] = useState(''), [time, setTime] = useState(''), [sb, setSb] = useState('');
  useEffect(() => { if (config) { setTime(local(config.closesAt)); setSb(config.sbTotal ?? ''); } }, [config && config.closesAt.getTime(), config && config.sbTotal]);
  if (phase === 'loading') return html`<p class="card">${error ? 'Can\u2019t load: ' + error : slow ? 'Still connecting. Check your connection.' : 'Loading\u2026'}</p>`;
  const save = async (p) => { setMsg('Saving\u2026'); try { await store.saveConfig(p); setMsg('Saved.'); return true; } catch (e) { setMsg('Not saved: ' + (e.code || e.message)); return false; } };
  const open = phase === 'open', picked = time ? new Date(time) : null, late = !picked || isNaN(picked) || picked <= now;
  const over = config && config.teams && E.isComplete(config.won);
  const demo = store.kind === 'demo' && html`<section class="card demo"><h2>Demo</h2><p>${!config || !config.teams ? 'Step 1: set the teams below.' : !config.opened ? 'Step 2: open entries below.' : open ? 'Step 3: add brackets, then close entries below.' : over ? 'That\u2019s a full playoff. Start over any time.' : 'Step 4: tap winners below, and check the bracket as you go.'}</p>
    ${open && entries.length < 7 && html`<button onClick=${() => { store.fill(); setMsg('Sample brackets added.'); }}>Add sample brackets</button>`}
    <div class="two"><a class="btn" href="index.html?demo">See the bracket</a><button onClick=${() => { store.reset(); setMsg('Demo cleared.'); }}>Start over</button></div></section>`;
  const share = async () => { const url = new URL('index.html?practice', location.href).href; try { await navigator.clipboard.writeText(url); setMsg('Practice link copied.'); } catch { setMsg(url); } };
  const banner = mode === 'practice' ? html`<section class="card demo"><h2>Practice round</h2><p>Works just like the real thing, on everyone\u2019s phones, but kept apart from the real bracket.</p><button onClick=${share}>Copy the practice link</button><div class="two"><a class="btn" href="index.html?practice">See the bracket</a><a class="btn" href="admin.html">Real admin</a></div></section>`
    : mode === 'live' && html`<section class="card"><h2>${store.season} season</h2><p>This is the real bracket.</p><div class="two"><a class="btn" href=${'index.html' + q}>See the bracket</a><a class="btn" href="admin.html?practice">Practice round</a></div></section>`;
  return html`<p class="status" role="status">${msg}</p>${demo}${banner}
  <${Teams} key=${config && config.teams ? 'set' : 'new' + (config === null)} config=${config} locked=${entries.length > 0} save=${save} />
  ${config && config.teams && html`
  <section class="card"><h2>Entries are ${open ? 'open' : 'closed'}</h2>
    <p>${open ? `They close by themselves ${when(config.closesAt)}. Picks stay hidden until then.` : config.opened ? 'Everyone can see all the picks.' : 'Open them when the teams are right.'}</p>
    <label for="t">First kickoff, in your time zone</label><input id="t" type="datetime-local" value=${time} onInput=${(e) => setTime(e.target.value)} />
    ${open ? html`<button disabled=${late || picked.getTime() === config.closesAt.getTime()} onClick=${() => save({ closesAt: picked })}>Save new time</button><button onClick=${() => save({ open: false })}>Close entries now and show picks</button>`
      : html`${late && html`<p>Set a time in the future to open entries.</p>`}<button class=${config.opened ? '' : 'main'} disabled=${late} onClick=${() => save({ open: true, opened: true, closesAt: picked })}>${config.opened ? 'Reopen entries and hide picks' : 'Open entries'}</button>`}
  </section>
  <section class="card"><h2>Results</h2>${phase !== 'closed' ? html`<p>You can enter results once entries close.</p>` : html`<p>Tap the winner. Tap again to undo. Changing a result clears any later game it affects.</p>
    ${E.ROUNDS.map((label, r) => { const g = E.games(config.teams, config.won, r); return html`<h3>${label}</h3>${!g.length && html`<p>Waiting on the round before.</p>`}${g.map((m) => { const w = E.winnerOf(m, config.won[r]); return html`<div class="two game">${m.teams.map((t) => html`<button aria-pressed=${w === t.name} class=${w === t.name ? 'on' : ''} onClick=${() => save({ won: w === t.name ? E.unpick(config.teams, config.won, r, m) : E.pick(config.teams, config.won, r, m, t.name), ...(r < 4 && over ? { sbTotal: null } : {}) })}>${t.seed} ${t.name}</button>`)}</div>`; })}`; })}
    ${over && html`<label for="sb">Total points in the Super Bowl, both teams</label><div class="two"><input id="sb" type="text" inputmode="numeric" value=${sb} onInput=${(e) => setSb(e.target.value.replace(/\D/g, '').slice(0, 3))} /><button class="main" disabled=${!Number(sb)} onClick=${() => save({ sbTotal: Number(sb) })}>Save total</button></div>`}`}
  </section>`}
  ${config && config.teams && html`<section class="card"><h2>All-picks table</h2><p>${config.allPicks === false ? 'Hidden. The link isn\u2019t on the standings page.' : 'Shown. The standings page links to a table of everyone\u2019s picks.'}</p><button onClick=${() => save({ allPicks: config.allPicks === false })}>${config.allPicks === false ? 'Show the table' : 'Hide the table'}</button></section>`}
  <section class="card"><h2>Brackets (${entries.length})</h2>${!entries.length && html`<p>None yet.</p>`}${entries.map((e) => html`<div class="row"><span>${ask === e.id ? `Delete ${e.name}\u2019s bracket for good?` : e.name}</span><span>${ask === e.id && html`<button onClick=${() => setAsk('')}>Keep</button>`}<button class="del" aria-label=${(ask === e.id ? 'Confirm delete ' : 'Delete ') + e.name} onClick=${async () => { if (ask !== e.id) return setAsk(e.id); setAsk(''); setMsg('Deleting\u2026'); try { await store.remove(e.id); setMsg(e.name + ' deleted.'); } catch (x) { setMsg('Not deleted: ' + (x.code || x.message)); } }}>Delete</button></span></div>`)}</section>
  ${mode === 'live' && html`<${Seasons} site=${site} setMsg=${setMsg} />`}
  ${mode !== 'demo' && html`<${Clear} entries=${entries} setMsg=${setMsg} />`}
  ${mode !== 'demo' && html`<p class="foot"><a href="check.html">Test the database</a></p>`}`;
}
function Admin() {
  const { season, site, slow } = useSeason();
  const [ok, setOk] = useState(null);
  useEffect(() => { if (season) store.isAdmin().then(setOk); }, [season]);
  if (!season) return html`<h1>Bracket admin</h1><p class="card">${slow ? 'Still connecting. Check your connection.' : 'Loading\u2026'}</p>`;
  return html`<h1>Bracket admin</h1>${ok === null ? html`<p class="card">Loading\u2026</p>` : ok ? html`<${Panel} key=${season} site=${site} />` : html`<${Gate} ok=${() => setOk(true)} />`}`;
}
render(mode !== 'none' ? html`<${Admin} />` : html`<h1>Bracket admin</h1><p class="card">Paste your Firebase values into js/config.js first. <a href="?demo=open">Try the demo</a></p>`, document.getElementById('app'));
