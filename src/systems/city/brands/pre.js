// הלוגואים והפוסטרים של אטלס השלטים — מצוירים ב-Worker בזמן שהעיר נבנית (r4-load, עליית המשחק).
// הציור הווקטורי (tcb.drawFine: מאות נתיבים ללוגו, בגודל כפול) לקח כשליש מעליית העיר בחוט הראשי. כאן כל מותג מבוקש מראש,
// בדיוק בגודל ובשבר הפיקסל של המקום שלו באטלס — ו-brands.drawBrand מעתיק את התמונה המוכנה 1:1 (אותה תמונה בדיוק).
// בלי Worker / עבודה שנכשלה — drawBrand מצייר בעצמו כמו קודם.
import { exact, hasWorker } from './decode.js';

const DONE = new Map(); // מפתח → ImageBitmap
const PEND = new Map(); // מפתח → Promise
const f4 = (v) => Math.round(v * 1e4) / 1e4;
const keyOf = (id, part, fx, fy, w, h, fit) => `${id}/${part}|${f4(fx)},${f4(fy)},${f4(w)}x${f4(h)}|${fit}`;
const frac = (v) => { const f = f4(v - Math.floor(v)); return f >= 1 ? 0 : f; };

// בקשה מראש: החלק P של המותג יצויר במלבן (x, y, w, h) כלשהו באטלס (רק השבר של x, y משנה)
// keep — נשאר גם אחרי release (שלטים שמצוירים שוב תוך כדי המשחק — שדה התעופה)
const KEEP = new Set();
export function want(id, part, P, x, y, w, h, fit, keep = false) {
  if (!hasWorker()) return;
  const fx = frac(x), fy = frac(y), k = keyOf(id, part, fx, fy, w, h, fit);
  if (keep) KEEP.add(k);
  if (DONE.has(k) || PEND.has(k)) return;
  PEND.set(k, exact({ kind: 'exact', part: P, w: Math.ceil(fx + w), h: Math.ceil(fy + h), x: fx, y: fy, bw: w, bh: h, fit })
    .then((bmp) => { DONE.set(k, bmp); }, () => {}).finally(() => PEND.delete(k)));
}
// ציור תמונה מוכנה; false — אין (המצייר הרגיל)
export function blit(g, id, part, x, y, w, h, fit) {
  if (!DONE.size) return false;
  const b = DONE.get(keyOf(id, part, frac(x), frac(y), w, h, fit));
  if (!b) return false;
  g.drawImage(b, Math.floor(f4(x)), Math.floor(f4(y)));
  return true;
}
// ההמתנה לכל מה שבדרך — עד ms מ"ש (Worker תקוע: השלטים מצוירים בחוט הראשי, כמו קודם)
export const settled = (ms = 8000) => Promise.race([Promise.all([...PEND.values()]), new Promise((r) => setTimeout(r, ms))]);
// האטלס צויר — התמונות משתחררות
export function release() { for (const [k, b] of DONE) if (!KEEP.has(k)) { DONE.delete(k); if (b.close) b.close(); } }

// ---------- ציור בשני מעברים, תוך כדי המשחק (r7-fast) ----------
// שלט בתוך חנות שמתקרבים אליה: לוגו וקטורי אחד היה ~200 מ"ש ברצף בחוט הראשי (האטה 4x). deferred(draw) מריץ את הציור כשכל לוגו כבד
// רק נרשם ונשלח ל-Worker, ומחזיר הבטחה; אחריה ready(draw) מצייר שוב, והלוגו מודבק מוכן — במידה האמיתית בקנבס (כולל הקנה מידה).
// ‏null — אין לוגו כבד (או אין Worker) והציור כבר שלם. לוגו שנכשל מצויר במקום, כמו קודם
const HEAVY = 4000; // תווים של נתיבים: פחות מזה הציור עצמו קצר
const heavy = new WeakMap();
const isHeavy = (P) => { let h = heavy.get(P); if (h === undefined) { let n = 0; for (const [, d] of P.L) n += d ? d.length : 0; heavy.set(P, (h = n > HEAVY)); } return h; };
let mode = 0, waits = null, used = null;
export function deferred(draw) {
  if (!hasWorker()) { draw(); return null; }
  mode = 1; waits = [];
  try { draw(); } finally { mode = 0; }
  const w = waits; waits = null;
  return w.length ? Promise.race([Promise.all(w), new Promise((r) => setTimeout(r, 8000))]) : null;
}
export function ready(draw) {
  mode = 2; used = new Set();
  try { draw(); } finally { mode = 0; for (const k of used) { const b = DONE.get(k); if (b && !KEEP.has(k)) { DONE.delete(k); if (b.close) b.close(); } } used = null; }
}
// בטעינה (3.3.1): לוגו כבד לא מצויר ולא מבוקש, רק נרשם. מחזיר אם היה כזה; השלט מצויר שוב אחרי הכניסה (city/props.js · lateLogos)
let hit = false;
export function skipped(draw) { if (!hasWorker()) { draw(); return false; } mode = 3; hit = false; try { draw(); } finally { mode = 0; } return hit; }
export function inTwo(g, id, part, P, x, y, w, h, fit) {
  if (!mode || !isHeavy(P)) return false;
  if (mode === 3) { hit = true; return true; }
  const T = g.getTransform();
  if (T.b || T.c || !(T.a > 0) || !(T.d > 0)) return false;
  const X = T.a * x + T.e, Y = T.d * y + T.f, W = T.a * w, H = T.d * h, k = keyOf(id, part, frac(X), frac(Y), W, H, fit);
  if (mode === 1) { if (!DONE.has(k)) { want(id, part, P, X, Y, W, H, fit); const p = PEND.get(k); if (p) waits.push(p); } else waits.push(Promise.resolve()); return true; }
  const b = DONE.get(k);
  if (!b) return false;
  used.add(k);
  g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(b, Math.floor(f4(X)), Math.floor(f4(Y))); g.restore();
  return true;
}
