// Runs the security rules against the real database, in a season called "check".
import { configured, createStore } from './store.js';
import { firebaseConfig } from './config.js';
import { empty } from './engine.js';
const out = document.getElementById('out'), form = document.getElementById('f');
const say = (ok, t) => { const p = document.createElement('p'); p.className = ok ? 'pass' : 'failed'; p.textContent = (ok ? 'Pass: ' : 'FAIL: ') + t; out.append(p); };
const w = (s) => s.split(' ');
const teams = { AFC: w('Broncos Bills Jaguars Ravens Chargers Patriots Texans'), NFC: w('Rams Eagles Lions Buccaneers Seahawks Packers Bears') };
const good = [w('Bills Jaguars Chargers Eagles Packers Seahawks'), w('Broncos Bills Rams Seahawks'), w('Broncos Seahawks'), ['Seahawks']];
const entry = (name, rounds = good, tb = 44) => ({ id: name.toLowerCase(), name, tb, rounds, tag: 'check' });

form.onsubmit = async (ev) => {
  ev.preventDefault(); out.hidden = false; out.replaceChildren();
  if (!configured) return say(false, 'js/config.js has no Firebase values yet.');
  let bad = 0;
  const step = async (label, want, fn) => {
    let got = 'allowed', why = '';
    try { await Promise.race([fn(), new Promise((_, no) => setTimeout(() => no({ code: 'no answer after 15 seconds' }), 15000))]); }
    catch (e) { got = e.code === 'permission-denied' ? 'refused' : 'error'; why = e.code || e.message; }
    const ok = got === want; if (!ok) bad++;
    say(ok, label + (ok ? '' : ` (expected ${want}, got ${got}${why ? ': ' + why : ''})`)); return ok;
  };
  const st = createStore('check'), { F, db, sRef, eRef, bRef } = st.raw;
  const other = F.getFirestore(F.getApps().find((a) => a.name === 'stranger') || F.initializeApp(firebaseConfig, 'stranger'));
  const at = (min) => new Date(Date.now() + min * 6e4);
  const cfg = (p) => st.saveConfig({ teams, won: empty(), sbTotal: null, opened: true, open: true, closesAt: at(30), ...p });
  if (!await step('your admin code is accepted', 'allowed', () => st.signIn(document.getElementById('code').value.trim()))) { say(false, 'Stopped. Check the code, that Anonymous sign-in is on, and that the rules are published.'); return; }
  await step('a wrong admin code is refused', 'refused', () => st.signIn('definitely-not-it'));
  await step('nobody can read the admin code', 'refused', () => F.getDoc(F.doc(db, 'secrets', 'admin')));
  await step('admin can set up a season', 'allowed', () => cfg({}));
  for (const n of ['ann', 'bob', 'cat', 'dan']) await st.remove(n).catch(() => {});
  await step('a stranger can\u2019t change results', 'refused', () => F.setDoc(F.doc(other, 'seasons', 'check'), { open: false }, { merge: true }));
  await step('a bracket can be submitted', 'allowed', () => st.submit(entry('Ann')));
  await step('the same name can\u2019t be used twice', 'refused', () => st.submit(entry('Ann')));
  await step('a submitted bracket can\u2019t be changed', 'refused', () => F.setDoc(F.doc(bRef, 'ann'), { tb: 50 }, { merge: true }));
  await step('an impossible bracket is refused', 'refused', () => st.submit(entry('Bob', [good[0], good[1], w('Broncos Lions'), ['Lions']])));
  await step('a name over 8 letters is refused', 'refused', () => st.submit(entry('Christopher')));
  await step('a stranger can\u2019t delete a bracket', 'refused', () => F.deleteDoc(F.doc(other, 'seasons', 'check', 'brackets', 'ann')));
  await step('everyone can see who entered', 'allowed', () => F.getDocs(F.collection(other, 'seasons', 'check', 'entries')));
  await step('picks are hidden while entries are open', 'refused', () => F.getDocs(F.collection(other, 'seasons', 'check', 'brackets')));
  await cfg({ closesAt: at(-1) });
  await step('after kickoff, nobody can enter', 'refused', () => st.submit(entry('Cat')));
  await step('after kickoff, picks show', 'allowed', () => F.getDocs(F.collection(other, 'seasons', 'check', 'brackets')));
  await cfg({ open: false });
  await step('closing early stops entries', 'refused', () => st.submit(entry('Dan')));
  await step('admin can delete a bracket', 'allowed', () => st.remove('ann'));
  await step('admin can clear a season', 'allowed', () => st.clear([]));
  say(!bad, bad ? `${bad} ${bad === 1 ? 'check' : 'checks'} failed. Send Claude a screenshot.` : 'everything works. You\u2019re ready.');
};
