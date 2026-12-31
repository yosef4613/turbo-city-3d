// הנתונים של ההישגים ושל "כמה עשיתי": כל שם כאן הוא stat ב-data/goals/goals.json. הכול נקרא מה-api של המערכות שכבר סופרות
// (שחקן קיים מקבל מיד את מה שהרוויח), ורק מה שאף אחד לא סופר — מהמונים של goals (S.n) ומהקבוצות (S.seen).
//   createFacts(call, S) → begin() · have(name). begin מנקה את הזיכרון של הסבב: כל api נקרא פעם אחת לכל היותר בסבב בדיקה.
import { belongings } from '../../shared/belongings.js';
import { golds } from './rules.js';

const JOBS = new Set(['delivery', 'taxi', 'ambulance', 'tow', 'ground', 'racing']);
export function createFacts(call, state, album = () => null) {
  let m = {};
  const once = (k, f) => (k in m ? m[k] : (m[k] = f()));
  const list = () => once('list', () => call('missions', 'list') || []);
  const done = () => once('done', () => new Set((call('missions', 'progress') || {}).done || []));
  const side = () => once('side', () => call('missions', 'tally') || {});
  const jobs = () => once('jobs', () => (call('economy', 'jobs') || []).filter((j) => JOBS.has(j.id) || j.id !== 'fishing'));
  const biz = () => once('biz', () => call('economy', 'businesses') || []);
  const cars = () => once('cars', () => call('economy', 'ownedVehicles') || []);
  const ups = () => once('ups', () => call('economy', 'upgrades') || {});
  const home = () => once('home', () => call('home', 'levels') || {});
  const fish = () => once('fish', () => call('fishing', 'journal') || null);
  const sky = () => once('sky', () => { const q = call('sky', 'info'); return q && q.n ? q : { n: {}, medals: {} }; });
  const farm = () => once('farm', () => (call('farm', 'info') || {}).n || {});
  const chapter = (c) => { const L = list().filter((q) => q.chapter === c && /^m\d+$/.test(q.id)); return L.filter((q) => done().has(q.id)).length; };
  const fishStat = (id) => { const j = fish(), a = j && (j.achievements || []).find((q) => q.id === id); return a ? a.have : 0; };
  const F = {
    // הסיפור
    story: () => list().filter((q) => /^m\d+$/.test(q.id) && done().has(q.id)).length,
    side: () => list().filter((q) => !/^m\d+$/.test(q.id) && q.status === 'done').length + (side().gigs || 0),
    pages: () => side().pages || 0, photos: () => side().photos || 0, races: () => side().races || 0, stunts: () => side().stunts || 0,
    // עבודות
    jobs: () => jobs().reduce((a, j) => a + (j.count || 0), 0), jobKinds: () => jobs().filter((j) => j.count > 0).length, topRank: () => jobs().reduce((a, j) => Math.max(a, j.count ? j.rank : 0), 0), gold: () => golds(state()).length,
    // דיג
    fish: () => fishStat('fish-first') && ((fish().counts || {}).total || 0), fishTrophy: () => fishStat('fish-trophy'), fishValue: () => fishStat('fish-valuable'), pondSpecies: () => fishStat('fish-master'), species: () => (fish() ? fish().caught : 0),
    // חווה
    harvested: () => farm().harvested || 0, machine: () => farm().machine || 0, farmSum: () => farm().earned || 0,
    // הגלגל בפארק הטיילת (r8-park): נשמר אצל הפארק
    wheelTop: () => { const K = call('city', 'funpark'), q = K && K.save && K.save(); return q && q.peak ? 1 : 0; },
    // השמיים (r9-sky)
    skyJumps: () => sky().n.jumps || 0, skySoft: () => sky().n.soft || 0, skyRoof: () => sky().n.roof || 0, skyFlights: () => sky().n.flights || 0, skyTours: () => sky().n.tours || 0, skyHelm: () => sky().n.helm || 0, skyGold: () => Object.values(sky().medals || {}).filter((m) => m === 3).length,
    // עסקים, בית, רכבים
    biz: () => biz().filter((b) => b.owned).length, money: () => call('economy', 'money') || 0, growth: () => call('growth', 'stage') || 1,
    homeExt: () => home().ext || 1, homeInt: () => home().int || 1, homeBoth: () => Math.min(home().ext || 1, home().int || 1), homeThings: () => belongings.list('home').length,
    cars: () => cars().length, upgrades: () => { const u = ups(); return ['engine', 'brakes', 'grip', 'nitro'].reduce((a, k) => a + (u[k] || 0), 0); },
    cat: () => (state().seen.animals.includes('cat') ? 1 : 0), dolphin: () => (state().seen.animals.includes('dolphin') ? 1 : 0),
  };
  // אלבומי הצילום: albumPages — כמה עמודים, albumBest — כמה מושלמים, album_<id> — אחוז השלמה (מספר העמודים גדל כשנוספים מינים)
  const alb = (k) => { const A = album(); if (!A) return 0; if (k === 'albumPages' || k === 'albumBest') { const q = A.stat('all'); return k === 'albumBest' ? q.best : q.have; } const q = A.stat(k.slice(6)); return q.n ? Math.floor((q.have / q.n) * 100) : 0; };
  function have(k) {
    if (k.startsWith('album')) return once('f:' + k, () => alb(k));
    if (F[k]) return once('f:' + k, () => Number(F[k]()) || 0);
    if (/^ch\d$/.test(k)) return once('f:' + k, () => chapter(Number(k[2])));
    if (k.startsWith('job_')) { const j = jobs().find((q) => q.id === k.slice(4)); return j ? j.count : 0; }
    const S = state(); return S.seen[k] ? S.seen[k].length : S.n[k] || 0;
  }
  return { begin() { m = {}; }, have, done: (id) => done().has(id), list, side, jobs, biz, cars, fish, home, farm };
}
