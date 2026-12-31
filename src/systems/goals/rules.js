// הישגים — החישוב הטהור (בלי three, בלי DOM, בלי מערכות): מה נשמר, מתי הישג מושלם, מה הכי קרוב, ודרגות המקצוע.
// have(stat) → מספר: הנתון מהמשחק (facts.js). בדיקה ב-Node: tests/goals/rules.mjs
import { freshAlbum, restoreAlbum } from './album/state.js';
const num = (v, d = 0) => (Number.isFinite(v) ? v : d);
const isObj = (o) => !!o && typeof o === 'object' && !Array.isArray(o);

export const SETS = ['places', 'districts', 'animals', 'types', 'shops']; // קבוצות של דברים שונים (כל אחד נספר פעם אחת)
export const fresh = () => ({
  v: 1,
  got: {},      // הישג → היום במשחק שבו הושלם
  tell: [],     // הושלמו ועוד לא סופר עליהם
  n: {},        // מונים שהמערכת הזאת סופרת (מרחקים, שינה, רכבת…)
  seen: Object.fromEntries(SETS.map((k) => [k, []])),
  sp: {},       // משימות מיוחדות שהושלמו: מקצוע → [דרגות]
  arm: null,    // המשימה המיוחדת שהתקבלה: { job, rank }
  album: freshAlbum(), // מצלמת הטלפון: עמודי האלבום, הפרסים שכבר ניתנו, המשחק שהתמונות שייכות לו, ומה תלוי בבית
});
export function restore(s) {
  const d = fresh(); if (!isObj(s)) return d;
  if (isObj(s.got)) for (const [k, v] of Object.entries(s.got)) d.got[k] = num(v, 1);
  if (Array.isArray(s.tell)) d.tell = s.tell.filter((x) => typeof x === 'string');
  if (isObj(s.n)) for (const [k, v] of Object.entries(s.n)) if (Number.isFinite(v)) d.n[k] = v;
  if (isObj(s.seen)) for (const k of SETS) if (Array.isArray(s.seen[k])) d.seen[k] = [...new Set(s.seen[k].filter((x) => typeof x === 'string'))];
  if (isObj(s.sp)) for (const [k, v] of Object.entries(s.sp)) if (Array.isArray(v)) d.sp[k] = v.filter((r) => r >= 2 && r <= 5);
  if (isObj(s.arm) && typeof s.arm.job === 'string' && s.arm.rank >= 2) d.arm = { job: s.arm.job, rank: s.arm.rank | 0 };
  d.album = restoreAlbum(s.album); return d;
}

/** הישגים שהושלמו עכשיו: נרשמים ב-got ומוחזרים. מי שכבר הושלם לא נבדק שוב ולא נעלם (גם אם מכרו את הרכב) */
export function unlock(S, defs, have, day) {
  const out = [];
  for (const d of defs) if (S.got[d.id] == null && num(have(d.stat)) >= d.n) { S.got[d.id] = day; out.push(d); }
  return out;
}

/** שורה למסך: { …ההישג, on, day, have, k 0–1, wait — עוד לא נפתח בסיפור } */
export function row(S, d, have, done) {
  const on = S.got[d.id] != null, v = on ? d.n : Math.max(0, Math.min(d.n, num(have(d.stat))));
  return { ...d, on, day: on ? S.got[d.id] : null, have: v, k: on ? 1 : Math.max(0, (v - (d.from || 0)) / (d.n - (d.from || 0))), wait: !on && !!d.after && !done(d.after) };
}

/** הכי קרוב להשלים: לפי החלק שכבר נעשה; הישג של פעולה אחת — כמו שליש דרך (עוד דבר אחד וזהו). עד שניים מאותו תחום */
export function nearest(rows, n = 4) {
  const score = (r) => (r.n - (r.from || 0) === 1 ? 0.34 : r.k) - r.tier * 0.01, by = {}, out = [];
  for (const r of rows.filter((q) => !q.on && !q.hidden && !q.wait).sort((a, b) => score(b) - score(a))) {
    if ((by[r.area] = (by[r.area] || 0) + 1) > 2) continue;
    out.push(r); if (out.length >= n) break;
  }
  return out;
}

// ---------- דרגות מקצוע ומשימה מיוחדת (במשחק הקודם: 074v_econ ‏ECON_PRO, ‏econSpecialFor / econOnPay) ----------
export const MAX_RANK = 5, SPECIAL_MUL = 2;
/** הדרגה הבאה שמחכה לה משימה מיוחדת במקצוע, או null: הנמוכה ביותר שהגעת אליה ועוד לא השלמת */
export function openSpecial(S, job, rank) {
  const did = S.sp[job] || [];
  for (let r = 2; r <= Math.min(MAX_RANK, rank); r++) if (!did.includes(r)) return r;
  return null;
}
export const isGold = (S, job) => (S.sp[job] || []).includes(MAX_RANK);
export const golds = (S) => Object.keys(S.sp).filter((j) => isGold(S, j));
/** עבודה הסתיימה בזמן שמשימה מיוחדת פתוחה. clean — בלי פגיעה. מחזיר null | { ok:false } | { ok:true, rank, bonus } */
export function specialDone(S, job, pay, clean) {
  const a = S.arm; if (!a || a.job !== job) return null;
  if (!clean) return { ok: false, rank: a.rank };
  S.arm = null; const L = S.sp[job] || (S.sp[job] = []); if (!L.includes(a.rank)) L.push(a.rank);
  return { ok: true, rank: a.rank, bonus: Math.max(0, Math.round(num(pay) * (SPECIAL_MUL - 1))) };
}

/** אחוז כולל של מסך הסיכום: ממוצע התחומים (כל תחום שווה) */
export const percent = (areas) => (areas.length ? Math.floor((areas.reduce((a, q) => a + Math.min(1, q.n ? q.have / q.n : 0), 0) / areas.length) * 100) : 0);
