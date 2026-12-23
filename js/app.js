import { html, render, useState, useEffect, useMemo, useRef } from '../vendor/ui.js';
import * as E from './engine.js';
import { store, mode, q, useData, useSeason } from './data.js';
import { DEFAULT_KICKOFF, SEASON } from './config.js';

const mem = { get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }, set(k, v) { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)); } catch {} } };
const MINE = () => `bracket-mine-${store.kind}-${store.season}`, DRAFT = () => `bracket-draft-${store.kind}-${store.season}`;
const DOWNS = ['1st', '2nd', '3rd', '4th'];
const pct = (v) => (v / 30 * 100).toFixed(3) + '%';
// The page is at most 620px wide, so on a wider screen size by 620px instead of the window, or long titles get cut off.
const fit = (text, room, cap, min = 20) => { const v = Math.min(cap, room / (text.length * 0.63 || 1)); return `font-size:clamp(${min}px,min(${v.toFixed(2)}vw,${(v * 6.2).toFixed(1)}px),66px)`; };
const laneFont = (name, lanes) => `font-size:clamp(11px,calc((100vw - 46px - ${lanes * 5}px) / ${(lanes * name.length * 0.51).toFixed(2)}),16px)`;
const day = (d) => d.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
const list = (a) => a.length < 3 ? a.join(' and ') : a.slice(0, -1).join(', ') + ' and ' + a.at(-1);

// The way in for whoever runs the pool: tap the red title five times quickly.
let taps = [];
const knock = (e) => { taps = [...taps.filter((t) => e.timeStamp - t < 2500), e.timeStamp]; if (taps.length >= 5) { taps = []; location.href = 'admin.html' + q; } };
// like: size the title as if it were this text, so two screens' headers match.
const End = ({ title, sub, right, like }) => html`<header class=${'end' + (right ? ' split' : '')} onClick=${knock}>
  <div><h1 style=${fit(like || title, right ? 56 : 90, right ? 8.2 : 13)}>${title}</h1><p>${sub}</p></div>
  ${right && html`<div class="down" aria-live="polite"><b>${right[0]}</b><span>${right[1]}</span></div>`}
</header>`;

function Lineup({ names, me, you }) {
  const lanes = Math.max(7, names.length + (you ? 1 : 0));
  return html`<div class="lineup"><div>${Array.from({ length: lanes }, (_, i) => {
    const n = names[i], open = !n && i === names.length && you;
    return html`<div key=${i}><span class=${'ball ' + (n ? (n === me ? 'in me' : 'in') : open ? 'you' : 'slot')}>${open ? '?' : ''}</span>
      ${(n || open) && html`<span class="name" style=${laneFont(n || 'You?', lanes)}>${n || 'You?'}</span>`}</div>`;
  })}</div></div>`;
}

function Countdown({ to, now, bottom }) {
  const ms = to - now, h = ms / 36e5;
  const days = Math.round((new Date(to).setHours(0, 0, 0, 0) - new Date(now).setHours(0, 0, 0, 0)) / 864e5);
  const [n, unit] = ms <= 0 ? ['0', 'days'] : days >= 1 ? [days, 'day'] : h >= 1 ? [Math.floor(h), 'hour'] : [Math.max(1, Math.floor(ms / 6e4)), 'minute'];
  const label = `${unit === 'days' || n === 1 ? unit : unit + 's'} to kickoff`;
  return html`<div class="painted" style=${`bottom:${bottom}px`}><b data-t=${n}>${n}</b><span>${label}</span></div>`;
}

/* ---------- Before kickoff ---------- */
function Home({ data, mine, draft, go, again }) {
  const { config, entries, phase, now } = data;
  const early = phase === 'early';
  const at = config ? config.closesAt.getTime() : store.season === SEASON || store.kind === 'demo' || mode === 'practice' ? new Date(DEFAULT_KICKOFF).getTime() : 0;
  const to = at > now ? at : 0; // 0 until next season's kickoff is known
  const names = entries.map((e) => e.name);
  const foot = mine ? 192 : 148;
  return html`<${End} title=${mine ? 'You\u2019re in, ' + mine.name : 'Playoff Bracket'} sub=${!to ? 'See you in January' : early ? 'Wild Card weekend starts ' + day(new Date(to)) : 'Entries close ' + day(new Date(to))} />
  <main>
    <div class="stripes" style=${`bottom:${foot}px`}>${[1, 2, 3, 4, 5].map((v) => html`<div class="yard" style=${`bottom:${v / 6 * 100}%`} />`)}</div>
    ${to > 0 && html`<${Countdown} to=${to} now=${now} bottom=${foot + 28} />`}
    <div style="position:absolute;left:0;right:0;bottom:0;padding:0 12px 12px;display:flex;flex-direction:column;gap:9px;text-align:center">
      <div style="margin:0 -12px"><${Lineup} names=${names} me=${mine && mine.name} you=${!early && !mine} /></div>
      <p style="font-size:16px;line-height:1.2">${early ? 'Come back when the 14 playoff teams are set.' : mine ? 'Your picks are locked in. Everyone\u2019s show at kickoff.' : names.length ? `${names.length} ${names.length === 1 ? 'player' : 'players'} in. Picks stay hidden until kickoff.` : 'Be the first one on the field.'}</p>
      <div class="bar">${early ? html`<div class="wait" style="display:flex;align-items:center;justify-content:center">Picks aren\u2019t open yet</div>`
        : html`<button class="go" style="font-size:23px" onClick=${() => go(mine ? 'mine' : 'pick')}>${mine ? 'See your picks' : draft ? 'Finish your picks' : 'Make your picks'}</button>`}</div>
      ${mine && html`<button class="link" onClick=${again}>${draft ? 'Finish your other bracket' : 'Enter another bracket'}</button>`}
    </div>
  </main>`;
}

const Ring = ({ on }) => html`<svg class=${'ring' + (on ? ' on' : '')} aria-hidden="true" viewBox="0 0 200 70" preserveAspectRatio="none" fill="none" stroke="#fff" stroke-linecap="round" stroke-width=${on ? 5 : 2.5} stroke-opacity=${on ? 1 : 0.6} stroke-dasharray=${on ? undefined : '7 7'}>
  ${on ? html`<path vector-effect="non-scaling-stroke" d="M34 13C74 1 152 2 182 17 206 33 186 60 122 65 52 70 2 57 7 35 11 15 54 5 104 6" />` : html`<ellipse vector-effect="non-scaling-stroke" cx="100" cy="35" rx="95" ry="31" />`}</svg>`;
const Cross = ({ size }) => html`<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" style=${`flex:none;align-self:center;width:${size};height:${size}`}><path d="M4 4 20 20M20 4 4 20" /></svg>`;

function Round({ teams, rounds, r, choose }) {
  const all = E.games(teams, rounds, r);
  const next = all.find((g) => !E.winnerOf(g, rounds[r]));
  const stack = r >= 2;
  const size = ['clamp(16px,4.8vw,27px)', 'clamp(19px,5.7vw,30px)', 'clamp(34px,10.5vw,56px)', 'clamp(42px,13vw,72px)'][r];
  const seed = stack ? '24px' : '18px';
  return (r === 3 ? [''] : E.CONFS).map((c, gi) => html`<section class="conf" key=${c} aria-label=${c || 'Super Bowl'} style="flex:1 1 0">
    ${c && html`<i aria-hidden="true"><span>${c}</span></i>`}
    <div>${all.filter((g) => g.conf === c).map((g, mi) => {
      const won = E.winnerOf(g, rounds[r]);
      return html`<div class=${'game' + (stack ? ' stack' : '')} key=${g.teams.map((t) => t.name).join()}>${g.teams.map((t, i) => {
        const on = won === t.name, off = won && !on;
        return html`<button type="button" key=${t.name} class=${'team' + ((gi * 3 + mi + (stack ? i : 0)) % 2 ? ' dk' : '') + (off ? ' off' : '')} aria-pressed=${on} aria-label=${`${t.seed} seed ${t.name}`} onClick=${() => choose(g, t.name)}>
          ${on ? html`<${Ring} on />` : g === next && html`<${Ring} />`}
          <span>${off ? html`<${Cross} size=${seed} />` : html`<b style=${`font-size:${seed}`}>${t.seed}</b>`}<span class="bevan" style=${`font-size:${size}`}>${t.name}</span></span>
        </button>`;
      })}</div>`;
    })}</div></section>`);
}

function Sheet({ teams, rounds, tb, edit }) {
  return html`<div class="sheet">${E.ROUNDS.map((label, i) => {
    const all = E.games(teams, rounds, i), half = all.length / 2;
    const order = i === 3 ? all : Array.from({ length: half }, (_, k) => [all[k], all[half + k]]).flat();
    return html`<section style=${`flex:${[4, 3, 2, 2][i]} 0 auto`}>
      <header><h2>${label} ${i === 3 ? 'champion' : 'winners'}</h2>${edit && html`<button type="button" aria-label=${`Change ${label} picks`} onClick=${() => edit(i)}>Change</button>`}</header>
      <div class=${'grid' + (i === 3 ? ' champ' : '')}>${order.map((g) => { const w = E.winnerOf(g, rounds[i]); return html`<div><b>${w}</b><span style="white-space:nowrap">beat ${g.teams.find((t) => t.name !== w).name}</span></div>`; })}</div>
    </section>`;
  })}<div class="tb"><span>Tiebreaker: total Super Bowl points</span><b>${tb}</b></div></div>`;
}

/* Steps: 0 name, 1-4 rounds, 5 review */
function Entry({ data, step, setStep, draft, setDraft, done }) {
  const { config, entries } = data, teams = config.teams;
  const { name, tb, rounds } = draft;
  const [over, setOver] = useState(false), [busy, setBusy] = useState(''), [fail, setFail] = useState('');
  const who = name.trim(), id = E.nameId(name), taken = entries.find((e) => e.id === id);
  const set = (p) => setDraft({ ...draft, ...p });
  const nameBad = !who ? 'Add your name' : taken && !busy ? 'Name taken' : '';
  // Never land on a step whose earlier steps aren't finished.
  const ready = nameBad ? 0 : (() => { for (let i = 0; i < 4; i++) if (rounds[i].length < E.NEED[i]) return i + 1; return Number(tb) ? 5 : 4; })();
  useEffect(() => { if (step > ready) setStep(ready, true); }, [step, ready]);
  const at = Math.min(step, ready), r = at - 1;
  const back = () => history.back();

  async function submit() {
    setBusy('Submitting\u2026'); setFail('');
    const slow = setTimeout(() => setBusy('Still trying\u2026'), 6000);
    const tag = Math.random().toString(36).slice(2) + Date.now().toString(36);
    const b = { id, name: who, tb: Number(tb), rounds, tag };
    try { await store.submit(b); done(b); }
    catch (e) { setBusy(''); setFail(e.code === 'permission-denied' ? 'That didn\u2019t go through. Entries may have just closed, or someone took your name.' : 'That didn\u2019t go through. Check your connection and try again.'); }
    finally { clearTimeout(slow); }
  }
  const Btn = (need, label, fn) => need ? html`<button type="button" class="wait" aria-disabled="true">${need}</button>` : html`<button type="button" class="go" onClick=${fn}>${label}</button>`;

  if (at === 0) return html`<${End} title=${who || 'Who\u2019s playing?'} sub=${taken ? 'Already on the field' : who ? 'This is how you\u2019ll look on the field' : 'Claim your lane'} />
    <main class="name-main" style="background:repeating-linear-gradient(to top,var(--turf) 0 16.6667%,var(--lite) 16.6667% 33.3333%);display:flex;flex-direction:column;padding:26px 14px 12px">
      <label for="who" class="bevan" style="font-size:25px;line-height:1.15;margin-bottom:10px">Your name</label>
      <input id="who" class="box" type="text" value=${name} autocomplete="off" autocapitalize="words" spellcheck=${false} enterkeyhint="done" onKeyDown=${(e) => { if (e.key === 'Enter') { e.target.blur(); if (!nameBad) setStep(1); } }}
        onInput=${(e) => { const c = E.cleanName(e.target.value), v = [...c].slice(0, 8).join(''); setOver(c.trim().length > 8); e.target.value = v; set({ name: v }); }} />
      <p aria-live="polite" class=${taken ? 'warn' : ''} style="margin-top:10px;font-size:18px;line-height:1.35">${taken ? `${taken.name} already has a bracket. Add an initial, or ask for the old one to be deleted.` : over ? '8 letters max, so it fits in your lane.' : ''}</p>
      <div class="line-wrap" style="margin:auto -14px 18px"><${Lineup} names=${[...entries.map((e) => e.name), ...(who && !taken ? [who] : [])]} me=${!taken && who} you=${!who || taken} /></div>
      <div class="bar"><button type="button" class="back" onClick=${back}>Back</button>${Btn(nameBad, 'Start picking', () => setStep(1))}</div>
    </main>`;

  if (at === 5) return html`<${End} title=${rounds[3][0] + ' win it all'} sub="Check your picks" />
    <main style="display:flex;flex-direction:column"><${Sheet} teams=${teams} rounds=${rounds} tb=${tb} edit=${busy ? null : (i) => setStep(i + 1)} />
      <div class="foot" style="border-top:5px solid #fff"><p role=${fail ? 'alert' : undefined} class=${fail ? 'warn' : ''} style="font-size:17px;line-height:1.3;text-align:center;margin-bottom:9px">${fail || 'Once you submit, you can\u2019t change it.'}</p>
      <div class="bar">${!busy && html`<button type="button" class="back" onClick=${back}>Back</button>`}${Btn(busy, 'Submit final bracket', submit)}</div></div></main>`;

  const left = E.NEED[r] - rounds[r].length, champ = r === 3 && rounds[3][0];
  const need = left ? `${left} ${left === 1 ? 'pick' : 'picks'} left` : r === 3 && !Number(tb) ? 'Add a tiebreaker' : '';
  return html`<${End} title=${champ || E.ROUNDS[r]} sub=${['Tap each winner', 'Reseeded from your picks', 'Who makes the Super Bowl?', champ ? 'win it all' : 'Tap your champion'][r]}
      right=${left ? [`${DOWNS[r]} & ${left}`, left === 1 ? 'pick to go' : 'picks to go'] : need ? ['Almost', 'tiebreaker to go'] : ['All set', 'move the chains']} />
    <main style="display:flex;flex-direction:column">
      <${Round} teams=${teams} rounds=${rounds} r=${r} choose=${(g, n) => set({ rounds: E.pick(teams, rounds, r, g, n) })} />
      ${r === 3 && html`<div style="flex:none;padding:14px;display:flex;align-items:center;justify-content:space-between;gap:14px">
        <label for="tb" style="font-size:17px;line-height:1.3"><strong style="font-size:19px">Tiebreaker</strong><br />Total points scored by both teams in the Super Bowl</label>
        <input id="tb" class="box bevan" type="text" inputmode="numeric" value=${tb} autocomplete="off" enterkeyhint="done" onKeyDown=${(e) => e.key === 'Enter' && e.target.blur()} style=${`flex:none;width:104px;height:68px;text-align:center;font-size:34px;font-weight:400;padding:0;${Number(tb) ? '' : 'border:4px dashed var(--line)'}`}
          onInput=${(e) => { const v = e.target.value.replace(/\D/g, '').slice(0, 3); e.target.value = v; set({ tb: v }); }} /></div>`}
      <div class="foot"><div class="bar"><button type="button" class="back" onClick=${back}>Back</button>${Btn(need, r === 3 ? 'Review bracket' : 'Next: ' + E.ROUNDS[r + 1], () => setStep(at + 1))}</div></div>
    </main>`;
}

const Mine = ({ teams, mine }) => html`<${End} title=${mine.rounds[3][0] + ' win it all'} sub="Your submitted bracket" />
  <main style="display:flex;flex-direction:column"><${Sheet} teams=${teams} rounds=${mine.rounds} tb=${mine.tb} />
  <div class="foot" style="border-top:5px solid #fff"><p style="font-size:17px;line-height:1.3;text-align:center;margin-bottom:9px">Submitted. Saved on this device, and hidden from everyone else until kickoff.</p>
  <div class="bar"><button type="button" class="back" style="flex:1" onClick=${() => history.back()}>Back to the field</button></div></div></main>`;

/* ---------- After kickoff ---------- */
function upNext(teams, won, over) {
  for (let r = 0; r < 4 && !over; r++) {
    const all = E.games(teams, won, r), todo = all.filter((g) => !E.winnerOf(g, won[r]));
    if (!todo.length && all.length === [6, 4, 2, 1][r]) continue;
    if (todo.length && todo.length <= 2) return 'Next: ' + todo.map((g) => r === 3 ? `${g.teams[0].name} vs. ${g.teams[1].name}` : `${g.teams[1].name} at ${g.teams[0].name}`).join(', ');
    return 'Next: ' + ['Wild Card weekend', 'Divisional round', 'Conference championships', 'Super Bowl'][r];
  }
  return '';
}
const fieldTitle = (S) => !S.over || !S.players.length ? 'Playoff Bracket' : S.waiting ? 'It\u2019s a tie' : S.winners.length > 1 ? S.winners.join(' & ') + ' win' : S.winners[0] + ' wins';
function Field({ config, entries, brackets, all }) {
  const { teams, won, sbTotal } = config;
  const S = useMemo(() => E.standings(teams, won, entries.filter((e) => brackets[e.id]).map((e) => brackets[e.id]), sbTotal ?? null), [config, entries, brackets]);
  const alive = useMemo(() => E.aliveTeams(teams, won), [config]);
  const [open, setOpen] = useState(null), dlg = useRef();
  const ps = S.players, sel = ps.find((p) => p.name === open);
  useEffect(() => { if (sel && dlg.current && !dlg.current.open) dlg.current.showModal(); }, [sel]);
  const started = won[0].length > 0, sb = E.games(teams, won, 3)[0];
  const title = fieldTitle(S);
  const sub = S.over ? (S.waiting ? 'Waiting on the Super Bowl point total' : `The ${won[3][0]} beat the ${sb.teams.find((t) => t.name !== won[3][0]).name} in the Super Bowl`) : upNext(teams, won, S.over);
  return html`<${End} title=${title} sub=${sub} />
  <main>
    <div class="stripes" style="bottom:120px">${Array.from({ length: 30 }, (_, v) => html`<div key=${v} class=${v % 5 ? 'tick' : 'yard'} style=${`bottom:${pct(v)}`} />`)}${[10, 20].map((n) => html`<div aria-hidden="true" class="num" style=${`bottom:${pct(n)}`}>${n}</div>`)}</div>
    <div class="lanes">${ps.map((p) => {
      const gap = p.max - p.pts, far = gap >= 6, win = S.over && !p.out;
      return html`<button type="button" key=${p.name} class=${'lane' + (p.out ? ' out' : '')} onClick=${() => setOpen(p.name)} aria-label=${`${p.name}, ${p.pts} points, max ${p.max}${p.out && !S.over ? ', eliminated' : ''}. Show picks`}><span>
        ${gap > 0 && html`<i class="route" style=${`bottom:calc(${pct(p.pts)} + 21px);height:max(0px,calc(${pct(gap)} - 24px))`} />
          <svg class="tip" aria-hidden="true" width="26" height="16" viewBox="0 0 26 16" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" style=${`bottom:max(calc(${pct(p.max)} - 16px),calc(${pct(p.pts)} + ${p.out ? 8 : 23}px))`}><path d=${p.out ? 'M4 3H22' : 'M4 14 13 4 22 14'} /></svg>
          <span class="max" style=${`bottom:${far ? `calc(${pct(p.max)} - 46px)` : `max(calc(${pct(p.max)} + 4px),calc(${pct(p.pts)} + ${p.out ? 26 : 43}px))`}`}>${p.max}</span>`}
        <span class="token" style=${`top:calc(100% - ${pct(p.pts)} - 20px)`}>
          ${p.out ? html`<svg aria-hidden="true" width="40" height="40" viewBox="0 0 40 40" fill="none" stroke="#fff" stroke-width="6.5" stroke-linecap="round"><path d="M8 8 32 32M32 8 8 32" /></svg>` : html`<span class=${'ball' + (win ? ' won' : '')}>${p.pts}</span>`}
          <span class="name" style=${laneFont(p.name, Math.max(6, ps.length))}>${p.name}</span>
          ${p.out && html`<span class="score">${p.pts}</span>`}
        </span></span></button>`;
    })}</div>
    <div class="legend">${!ps.length ? html`<p>Nobody entered a bracket.</p>` : html`<p>${S.over ? 'Final standings.' : started ? 'O can still win. X is eliminated.' : 'Arrows reach each player\u2019s max.'}<br />Tap a player for picks.</p><button type="button" onClick=${all}>See all picks</button>`}</div>
  </main>
  ${sel && html`<dialog ref=${dlg} aria-label=${sel.name} onClose=${() => setOpen(null)} onClick=${(e) => { if (e.target === dlg.current) dlg.current.close(); }}>
    <div class=${'card-top' + (sel.out && !S.over ? ' out' : '')}><div style="min-width:0"><h2>${sel.name}</h2><p>${started ? sel.place : 'No games played yet'}</p></div><div style="text-align:right;flex:none"><b>${sel.pts}</b><p style="font-size:16px">${S.over ? 'points' : 'max ' + sel.max}</p></div></div>
    <div class="card">${sel.why && html`<p class="why">${sel.why}</p>`}
      ${E.ROUNDS.map((label, i) => {
        const chips = sel.rounds[i].map((t) => ({ t, k: won[i].includes(t) ? 'hit' : won[i].length === E.NEED[i] || !alive.has(t) ? 'miss' : '' }));
        const poss = chips.filter((c) => !c.k).length * E.PTS[i];
        return html`<section><div><h3>${label}</h3><span>${poss ? (sel.by[i] ? `${sel.by[i]} so far, ` : '') + `${poss} possible` : `${sel.by[i]} of ${E.NEED[i] * E.PTS[i]}`}</span></div><div class="chips">${chips.map((c) => html`<span class=${c.k}>${c.t}</span>`)}</div></section>`;
      })}
      <div class="tb"><span>Tiebreaker, total points</span><strong>${sel.tb}</strong></div>
      <button type="button" class="close" onClick=${() => dlg.current.close()}>Back to the field</button></div>
  </dialog>`}`;
}

/* Everyone's picks in one table. */
function AllPicks({ config, entries, brackets }) {
  const { teams, won } = config;
  const ps = entries.filter((e) => brackets[e.id]).map((e) => brackets[e.id]);
  const title = useMemo(() => fieldTitle(E.standings(teams, won, ps, config.sbTotal ?? null)), [config, entries, brackets]);
  const alive = useMemo(() => E.aliveTeams(teams, won), [config]);
  const rows = ps.map((p) => E.ROUNDS.map((_, r) => E.inOrder(teams, p.rounds, r)));
  const state = (t, r) => won[r].includes(t) ? 'hit' : won[r].length === E.NEED[r] || !alive.has(t) ? 'miss' : 'todo';
  return html`<${End} title="All picks" like=${title} sub="Everyone, round by round" />
  <main style="display:flex;flex-direction:column">
    <div class="allp"><table style=${`min-width:${ps.length * 42}px`}>
      <thead><tr>${ps.map((p) => html`<th scope="col" key=${p.name}><span style=${laneFont(p.name, Math.max(6, ps.length))}>${p.name}</span><b>${E.total(p.rounds, won)}</b></th>`)}</tr></thead>
      ${E.ROUNDS.map((label, r) => html`<tbody key=${label}><tr><th scope="rowgroup" colspan=${ps.length}>${label}</th></tr>
        ${Array.from({ length: E.NEED[r] }, (_, i) => html`<tr key=${i}>${rows.map((x) => { const t = x[r][i], k = state(t, r); return html`<td class=${k}><span aria-hidden="true">${E.ABBR[t] || t}</span><span class="sr">${t}, ${{ hit: 'correct', miss: 'wrong', todo: 'still to play' }[k]}</span></td>`; })}</tr>`)}</tbody>`)}
      <tbody><tr><th scope="rowgroup" colspan=${ps.length}>Tiebreaker</th></tr><tr>${ps.map((p) => html`<td>${p.tb}</td>`)}</tr></tbody>
    </table></div>
    <div class="foot" style="border-top:5px solid #fff"><div class="bar"><button type="button" class="back" style="flex:1" onClick=${() => history.back()}>Back to the field</button></div></div>
  </main>`;
}

/* ---------- Which screen ---------- */
const fresh = (teams) => ({ name: '', tb: '', rounds: E.empty(), teams: E.teamsKey(teams) });
function App() {
  const data = useData();
  const { config, entries, brackets, phase, error } = data;
  const [view, setView] = useState({ at: 'home', step: 0 });
  const [draft, setDraftState] = useState(() => mem.get(DRAFT()));
  const [mine, setMine] = useState(() => mem.get(MINE()));
  const [another, setAnother] = useState(false);
  const setDraft = (d) => { mem.set(DRAFT(), d); setDraftState(d); };
  useEffect(() => { // the phone's own back button moves one step, instead of leaving with your picks
    history.replaceState({ at: 'home', step: 0 }, '');
    const pop = (e) => { setView(e.state && e.state.at ? e.state : { at: 'home', step: 0 }); if (!e.state || e.state.at === 'home') setAnother(false); };
    addEventListener('popstate', pop); return () => removeEventListener('popstate', pop);
  }, []);
  const show = (v, replace) => { history[replace ? 'replaceState' : 'pushState'](v, ''); setView(v); };
  // If the admin deleted this device's bracket, let them enter again.
  const real = mine && entries && entries.some((e) => e.id === mine.id && e.tag === mine.tag) ? mine : null;
  useEffect(() => { if (mine && entries && !real && navigator.onLine) { const t = setTimeout(() => { mem.set(MINE(), null); setMine(null); }, 3000); return () => clearTimeout(t); } }, [mine, entries, real]);

  const box = (title, sub, body) => html`<${End} title=${title} sub=${sub} /><main class="note">${body}</main>`;
  if (error && phase === 'loading') return box('Playoff Bracket', 'Can\u2019t load right now', 'Check your connection, then reload the page.');
  if (phase === 'loading') return data.slow ? box('Playoff Bracket', 'Still connecting', 'This is taking longer than usual. Check your connection. The page will load by itself once it gets through.') : html`<${End} title="Playoff Bracket" sub=${'\u00a0'} /><main />`;
  if (phase === 'closed' && brackets && view.at === 'all') return html`<${AllPicks} config=${config} entries=${entries} brackets=${brackets} />`;
  if (phase === 'closed') return brackets ? html`<${Field} config=${config} entries=${entries} brackets=${brackets} all=${() => show({ at: 'all', step: 0 })} />` : box('Playoff Bracket', 'Entries are closed', 'Loading everyone\u2019s picks\u2026');
  if (phase === 'open' && view.at === 'mine' && real) return html`<${Mine} teams=${config.teams} mine=${real} />`;
  if (phase === 'open' && view.at === 'pick' && (!real || another)) {
    const d = draft && draft.teams === E.teamsKey(config.teams) ? draft : fresh(config.teams);
    return html`<${Entry} data=${data} step=${view.step} setStep=${(step, rep) => show({ at: 'pick', step }, rep)} draft=${d} setDraft=${setDraft}
      done=${(b) => { mem.set(MINE(), b); setMine(b); setDraft(null); setAnother(false); show({ at: 'home', step: 0 }, true); }} />`;
  }
  return html`<${Home} data=${data} mine=${real} draft=${draft && config && draft.teams === E.teamsKey(config.teams) && ((draft.name || '').trim() !== '' || draft.rounds[0].length > 0)} go=${(at) => show({ at, step: 0 })} again=${() => { setAnother(true); show({ at: 'pick', step: 0 }); }} />`;
}
function Root() {
  const { season, slow } = useSeason();
  if (season) return html`<${App} key=${season} />`;
  return html`<${End} title="Playoff Bracket" sub=${slow ? 'Still connecting' : '\u00a0'} /><main class="note">${slow ? 'This is taking longer than usual. Check your connection. The page will load by itself once it gets through.' : ''}</main>`;
}
// Fit the page into the space above the phone's keyboard, so the main button stays in reach.
const vv = window.visualViewport, tallest = {};
const fitKeyboard = () => {
  const h = vv.height, w = Math.round(vv.width), el = document.documentElement;
  tallest[w] = Math.max(tallest[w] || 0, h);
  // Once open, stay put until the keyboard is really gone. Reshaping mid-tap would move the button out from under the finger.
  const typing = el.classList.contains('kb') || Boolean(document.activeElement && document.activeElement.matches('input'));
  const kb = typing && h < tallest[w] - 120 && vv.scale < 1.05;
  el.classList.toggle('kb', kb); el.classList.toggle('tight', kb && h < 430);
  // Use the measured height everywhere: some browsers get 100dvh wrong when the address bar is at the bottom.
  if (vv.scale < 1.05) el.style.setProperty('--h', Math.min(h, innerHeight) + 'px');
  if (kb) scrollTo(0, 0);
};
if (vv) { fitKeyboard(); vv.addEventListener('resize', fitKeyboard); vv.addEventListener('scroll', fitKeyboard); addEventListener('focusin', fitKeyboard); addEventListener('focusout', () => setTimeout(fitKeyboard, 50)); }
const root = document.getElementById('app');
render(html`<div class="app">${mode === 'demo' ? html`<a class="demo" href="admin.html?demo">Demo admin</a>` : mode === 'practice' && html`<div class="demo">Practice</div>`}${mode !== 'none' ? html`<${Root} />`
  : html`<${End} title="Playoff Bracket" sub="Not connected yet" /><main class="note"><p>Paste your Firebase values into js/config.js to turn this on.</p><p style="margin-top:14px"><a style="color:#fff" href="?demo=open">Try the demo</a></p></main>`}</div>`, root);
