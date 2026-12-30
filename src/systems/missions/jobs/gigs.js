// משימות צד קצרות (data/jobs/gigs.json) — על המשלוחים (jobs/delivery.js) והמונית (jobs/taxi.js) האמיתיים, עם דמויות
// קיימות מהעיר (שמואל, שבתאי, מרדכי, קפטן נחום; ריבי — רק בהודעה). לא נוגעות בסיפור הראשי.
// (הסעה וספסלים אל בית הכנסת הגדול — r4-synagogue: מנשה, ובערב הסבא של שמואל; לא בשבת.)
// נפתחות אחת אחת, לפי הסדר בקובץ: כשהעבודה פתוחה והדרגה בה (economy.jobs ‏rank) הגיעה ל-rank של המשימה.
// side.js מוסיף את המשימה הפתוחה להצעות (מזהה 'gig:<id>', ‏kind 'job' — כדי שהשכר וה-XP יעברו כמו בעבודה רגילה).
// המצב (אילו הושלמו, על אילו כבר הודיעו) — בתוך המצב של side.js (S.gigs), כדי שיישמר איתו.
import { makeTaxiJob, RIDES } from './taxi.js';
import { closedNow } from '../../city/synagogue/rides.js';

export function createGigs(E, data, h) {
  const list = ((data && data.gigs) || []).filter((g) => g && g.id && (g.job === 'delivery' || g.job === 'taxi'));
  if (!list.length) return null;
  const S = () => { const s = h.state(); if (!s.gigs) s.gigs = { done: [], told: [] }; return s.gigs; };
  const cache = new Map(); // id → def (יציב עד שמסיימים / נכשלים)

  const rankOf = (job) => {
    try { const j = (E.api('economy').jobs() || []).find((x) => x.id === job); return (j && j.rank) || 1; } catch { return 1; }
  };
  // when — רק בשעות האלה ('evening'); יעד בבית הכנסת הגדול — לא בשבת
  const dests = (g) => (g.ride ? [g.ride.dest] : (g.to || []).flat());
  const inTime = (g) => (!g.when || E.isPhase(g.when)) && !dests(g).some((d) => closedNow(E, d));
  const isOpen = (g) => !S().done.includes(g.id) && h.jobUnlocked(g.job) && rankOf(g.job) >= (g.rank || 1) && inTime(g);
  // הבאה בתור: הראשונה שלא הושלמה; פתוחה רק אם הדרגה מספיקה (לא מדלגים קדימה)
  const next = () => list.find((g) => !S().done.includes(g.id)) || null;

  // זרם אקראיות משלה לכל משימה (לפי המזהה): בניית ההצעה לא צורכת מזרם 'jobs' המשותף,
  // כדי שלא תזיז את המקומות של העבודות האחרות (האמבולנס, הגרר…) — tests/jobs/ambulance.mjs
  function ownRng(id) {
    let a = 0x9e3779b9;
    for (let i = 0; i < id.length; i++) a = Math.imul(a ^ id.charCodeAt(i), 0x85ebca6b) >>> 0;
    return { next() { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; } };
  }
  function build(g) {
    const saved = E.rng;
    const r = ownRng(g.id);
    E.rng = () => r;
    try { return buildRaw(g); } finally { E.rng = saved; }
  }
  function buildRaw(g) {
    const force = { gig: g.id, title: g.title, giver: g.giver, kind: g.kind || 'call', intro: g.intro, done: g.done, bad: g.bad || null, rough: g.rough || null, summary: g.summary || '' };
    if (g.job === 'delivery') {
      const dlv = h.dlv();
      if (!dlv) return null;
      return dlv.makeJob(E.pos(), { ...force, shop: g.shop, types: g.types, to: g.to });
    }
    const j = h.jobs.taxi || {};
    const base = { id: 'job:taxi', kind: 'job', job: 'taxi', title: g.title, giver: g.giver, chapter: 0, start: {}, reward: { money: 0 } };
    return makeTaxiJob(E, j, { here: E.pos(), choosePoi: h.choosePoi, poiName: h.poiName, heb: h.heb, base, variants: j.variants }, { ...force, ride: g.ride, pickup: g.pickup, isle: g.isle || null });
  }
  function defOf(id) {
    const g = list.find((x) => x.id === id);
    if (!g) return null;
    if (!cache.has(id)) { let d = null; try { d = build(g); } catch (e) { console.warn('משימת צד:', id, e); } if (d) cache.set(id, d); }
    return cache.get(id) || null;
  }

  const api = {
    list,
    // ההצעה הפתוחה (לכל היותר אחת), בצורה של side.offers
    offer() {
      const g = next();
      if (!g || !isOpen(g)) return null;
      const s = S();
      if (!s.told.includes(g.id)) {
        s.told.push(g.id);
        try { E.api('ui').phoneMessage(g.giver, `"${g.title}" — משימה חדשה בטלפון, "צוות טורבו". לחץ G כשתגיע.`, { app: 'messages', mission: 'gig:' + g.id, name: E.charName ? E.charName(g.giver) : g.giver }); } catch { /* בלי טלפון */ }
      }
      return { id: 'gig:' + g.id, kind: 'job', job: g.job, gig: g.id, def: () => defOf(g.id) };
    },
    def: defOf,
    completed(def) { const s = S(); if (def && def.gig && !s.done.includes(def.gig)) s.done.push(def.gig); if (def) cache.delete(def.gig); },
    failed(def) { if (def && def.gig) cache.delete(def.gig); },
    status: () => list.map((g) => ({ id: g.id, job: g.job, rank: g.rank || 1, title: g.title, done: S().done.includes(g.id), open: isOpen(g) && next() === g })),
    // לבדיקות: נסיעת מונית מסוג מסוים (מזהה ב-RIDES), דרך אותו בנאי
    taxiDef(rideId, pickup) {
      const isle = /^isle\./.test(rideId) ? rideId : null; // נסיעה מסוימת אל אי הדקל או ממנו (taxi.js, ISLE_RIDES)
      const ride = isle ? RIDES[0] : RIDES.find((r) => r.id === rideId);
      if (!ride) return null;
      const d = build({ id: 't_' + rideId, job: 'taxi', title: 'מונית', giver: 'chani', kind: 'msg', ride, pickup, isle });
      if (d) { d.id = 'job:taxi'; d.gig = null; }
      return d;
    },
  };
  // ?test — חשיפה לבדיקות (tests/jobs/gigs.mjs, tests/jobs/taxi.mjs)
  if (typeof window !== 'undefined' && typeof location !== 'undefined' && /[?&]test\b/.test(location.search)) window.__TC3D_GIGS = api;
  return api;
}
