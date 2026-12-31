// r9-cars-c (צ'אט 173) — הסבב השני: ספורט, יוקרה והמיוחדים. כל דגם לבד, לפי רכב אמיתי ומודרני אחד (הרכב רשום ליד כל דגם; בלי שמות וסמלים של יצרנים במשחק).
// הקובץ הזה רק מחבר: הדגמים עצמם ב-looks_c_1..6.js. בכל אחד מהם —
//   LOOKS — { מזהה: { t: { tyre, doors … }, d: { המידות }, ds: { העיצוב: nu, face, back, lamp, feat, rim … } } } לדגם שכבר קיים (מה שלא רשום — נשאר);
//   NEW — { מזהה: הגדרה מלאה, כמו ב-specs.js } לדגמים החדשים · PARTS — { מזהה: (h) => … } פרטים שנבנים בקוד (trim.js, כל הרמות: h.lod) ·
//   RIMS — (M, FIN) => ({ סגנון: … }) חישוקים (mesh_wheel.js · ST).
// השדות החדשים של nu (body.js), כולם במטרים מהחרטום: top — [[d, y, 1?]] קו המרכז העליון, במפורש (1 — פינה חדה) · sh — [[d, y, 1?]] קו הכתף / תחתית החלונות ·
//   wid — [[d, k]] מכפיל לחצי הרוחב (ירכיים, מותן) · fr / bk — [[חלק מהגובה 0..1, נסיגה]] צורת החזית / האחור מהצד · crown — [מכסה, גג, תא מטען] ·
//   hard — פאות שטוחות (קווים חדים) · stx — תחנות נוספות · ax — [d…] הסרנים, כשיש יותר משניים
import * as c1 from './looks_c_1.js';
import * as c2 from './looks_c_2.js';
import * as c3 from './looks_c_3.js';
import * as c4 from './looks_c_4.js';
import * as c5 from './looks_c_5.js';
import * as c6 from './looks_c_6.js';
import { FIX, drawFix } from './looks_c_fix.js';
const ALL = [c1, c2, c3, c4, c5, c6];
const PARTS = Object.assign({}, ...ALL.map((c) => c.PARTS));
/** מחיל את המראה על הטבלה של specs.js (אחרי applyBodies) */
export function applyLooksC(T) {
  for (const c of ALL) {
    for (const [id, t] of Object.entries(c.NEW || {})) T[id] = t;
    for (const [id, q] of Object.entries(c.LOOKS || {})) {
      const t = T[id], d = { ...t.d, ...q.d }; d.trunk = Math.round((d.L - d.hood - d.ws - d.roof - d.rw) * 1000) / 1000;
      T[id] = { ...t, ...q.t, d, ds: { ...t.ds, ...q.ds } };
    }
  }
  for (const [id, o] of Object.entries(FIX)) if (T[id]) { const ds = { ...T[id].ds }; if (o.tips) ds.tips = 1; if (o.spare) ds.spareOwn = 1; if (o.nu) ds.nu = { ...ds.nu, ...o.nu }; if (o.old) { ds.gr = 'none'; ds.hoodD = o.old.hood; } if (o.pr) ds.lamp = { ...ds.lamp, pr: o.pr }; if (o.oval && ds.face) ds.face = { ...ds.face, logo: 0, ...(ds.face.g ? { g: { ...ds.face.g, logo: 0 } } : {}) }; T[id] = { ...T[id], ds }; } // looks_c_fix.js
}
/** הפרטים של הדגם, או null */
const WITH = Object.fromEntries(Object.keys(FIX).map((id) => [id, (h) => { if (PARTS[id]) PARTS[id](h); drawFix(h); }]));
export const partsOf = (info) => WITH[info.id] || WITH[info.base || info.id] || PARTS[info.base || info.id] || null;
/** החישוקים של כל הדגמים */
export const rimsC = (M, FIN) => Object.assign({}, ...ALL.map((c) => (c.RIMS ? c.RIMS(M, FIN) : {})));
