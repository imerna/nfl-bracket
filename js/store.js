// Everything that talks to Firestore. js/demo.js has the same shape, with no database.
import { firebaseConfig, SEASON } from './config.js';
import * as F from '../vendor/firebase.js';

export const configured = Boolean(firebaseConfig.projectId);
const connect = () => { const app = F.getApps()[0] || F.initializeApp(firebaseConfig); return { app, db: F.getFirestore(app) }; };

/** Which season the plain link shows. Lives in seasons/site, so admin can change it. */
export const watchSite = (cb, err) => F.onSnapshot(F.doc(connect().db, 'seasons', 'site'), { includeMetadataChanges: true }, (s) => {
  if (s.metadata.fromCache && !s.exists()) return;
  cb({ current: SEASON, all: [SEASON], ...(s.data() || {}) });
}, err);
export const saveSite = (site) => F.setDoc(F.doc(connect().db, 'seasons', 'site'), site);

export function createStore(season = SEASON) {
  const { app, db } = connect(), auth = F.getAuth(app);
  const sRef = F.doc(db, 'seasons', season);
  const eRef = F.collection(sRef, 'entries'), bRef = F.collection(sRef, 'brackets');
  const user = async () => { await auth.authStateReady(); return auth.currentUser || (await F.signInAnonymously(auth)).user; };
  // With no signal, Firestore first reports an empty cache. Don't mistake that for "nothing there".
  const M = { includeMetadataChanges: true };
  return {
    kind: 'live', season,
    watchConfig: (cb, err) => F.onSnapshot(sRef, M, (s) => {
      if (s.metadata.fromCache && !s.exists()) return;
      const d = s.data();
      cb(d ? { ...d, closesAt: d.closesAt.toDate(), won: [d.won.r0, d.won.r1, d.won.r2, d.won.r3] } : null);
    }, err),
    watchEntries: (cb, err) => F.onSnapshot(eRef, M, (s) => (s.metadata.fromCache && s.empty) || cb(s.docs
      .map((d) => ({ id: d.id, ...d.data({ serverTimestamps: 'estimate' }) }))
      .sort((a, b) => a.at.toMillis() - b.at.toMillis() || a.id.localeCompare(b.id))), err),
    watchBrackets: (cb, err) => F.onSnapshot(bRef, M, (s) => (s.metadata.fromCache && s.empty) || cb(Object.fromEntries(s.docs.map((d) => { const x = d.data(); return [d.id, { name: x.name, tb: x.tb, rounds: [x.r0, x.r1, x.r2, x.r3] }]; }))), err),
    async submit({ id, name, tb, rounds, tag }) {
      // Both writes land together or not at all.
      const b = F.writeBatch(db);
      b.set(F.doc(eRef, id), { name, tag, at: F.serverTimestamp() });
      b.set(F.doc(bRef, id), { name, tb, r0: rounds[0], r1: rounds[1], r2: rounds[2], r3: rounds[3] });
      await b.commit();
    },
    async isAdmin() {
      await auth.authStateReady();
      if (!auth.currentUser) return false;
      try { await F.getDoc(F.doc(db, 'admins', auth.currentUser.uid)).then((s) => { if (!s.exists()) throw 0; return F.setDoc(s.ref, s.data()); }); return true; } catch { return false; }
    },
    async signIn(code) { const u = await user(); await F.setDoc(F.doc(db, 'admins', u.uid), { code }); },
    async saveConfig(patch) {
      const p = { ...patch };
      if (p.won) p.won = { r0: p.won[0], r1: p.won[1], r2: p.won[2], r3: p.won[3] };
      if (p.closesAt) p.closesAt = F.Timestamp.fromDate(p.closesAt);
      await F.setDoc(sRef, p, { mergeFields: Object.keys(p) });
    },
    async remove(id) { const b = F.writeBatch(db); b.delete(F.doc(eRef, id)); b.delete(F.doc(bRef, id)); await b.commit(); },
    /** Erase this season: every bracket, the teams and the results. */
    async clear(ids) { const b = F.writeBatch(db); for (const id of ids) { b.delete(F.doc(eRef, id)); b.delete(F.doc(bRef, id)); } b.delete(sRef); await b.commit(); },
    raw: { F, db, sRef, eRef, bRef },
  };
}
