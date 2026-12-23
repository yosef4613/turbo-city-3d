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
