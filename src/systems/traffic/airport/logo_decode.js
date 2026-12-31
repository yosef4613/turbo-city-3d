// הצד של החוט הראשי של מפענח הלוגואים (עותק זהה: src/systems/city/airport/logo_decode.js).
// decodeLogo(part, mode, max) → Promise<{bmp|canvas, w, h}>. ב-Worker כשאפשר; אחרת (בלי Worker / OffscreenCanvas) — בחוט הראשי.
// אחד בכל פעם, עם הפסקה קצרה בין לוגו ללוגו — גם הייבוא של קובץ הנתונים (~1 מ"ב) עולה זמן, ולא רוצים רצף של עצירות.
import { texture } from '../../../../quarry/brands/rects.js';

let W = null, seq = 0;
const waits = new Map();
// נסגר אחרי 4 שנ' בלי עבודה (הזיכרון שלו משתחרר), ונפתח שוב בבקשה הבאה
let idle = 0;
function rest() { clearTimeout(idle); idle = setTimeout(() => { if (waits.size) rest(); else if (W) { W.terminate(); W = null; } }, 4000); }
function worker() {
  if (W !== false) rest();
  if (W !== null) return W;
  try {
    if (typeof Worker !== 'function' || typeof OffscreenCanvas !== 'function') throw new Error('אין Worker');
    W = new Worker(new URL('./logo_worker.js', import.meta.url), { type: 'module' });
    W.onmessage = (e) => { const r = e.data || {}, f = waits.get(r.key); if (!f) return; waits.delete(r.key); if (r.error) f.reject(new Error(r.error)); else f.resolve(r); };
    W.onerror = () => { for (const f of waits.values()) f.reject(new Error('Worker')); waits.clear(); W = false; };
  } catch { W = false; }
  return W;
}
const IN_WORKER = typeof document === 'undefined'; // 'airport.row' (core/interior_jobs.js): כבר ב-Worker — מפענחים כאן, בלי Worker נוסף
function newCanvas(w, h) {
  if (IN_WORKER) return new OffscreenCanvas(w, h);
  const c = document.createElement('canvas'); c.width = w; c.height = h; return c;
}
function mainThread(part, mode, max) {
  const src = texture(part), w = src.width, h = src.height;
  if (mode === 'ink') {
    const c = newCanvas(w, h);
    const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(src, 0, 0);
    const img = g.getImageData(0, 0, w, h), d = img.data;
    for (let i = 0; i < d.length; i += 4) { const dist = 255 - Math.min(d[i], d[i + 1], d[i + 2]); d[i + 3] = Math.round(d[i + 3] * Math.max(0, Math.min(1, (dist - 7) / 48))); }
    g.putImageData(img, 0, 0);
    return { bmp: c, w, h };
  }
  const s = Math.min(1, (max || 1024) / Math.max(w, h));
  const c = newCanvas(Math.round(w * s), Math.round(h * s));
  c.getContext('2d').drawImage(src, 0, 0, c.width, c.height);
  return { bmp: c, w: c.width, h: c.height };
}
export function decodeLogo(part, mode = 'trim', max = 1024) {
  const w = IN_WORKER ? null : worker();
  if (!w) return Promise.resolve().then(() => mainThread(part, mode, max));
  const key = ++seq;
  return new Promise((resolve, reject) => { waits.set(key, { resolve, reject }); w.postMessage({ key, logo: part, mode, max }); })
    .catch(() => mainThread(part, mode, max));
}
/** תור: מייבא ומפענח אחד אחרי השני, עם הפסקה של gap מ"ש ביניהם. job() מחזיר Promise */
let chain = Promise.resolve(), fast = false;
// r8-light: busy() מחזיר true בנסיעה מהירה (מעל 72 קמ"ש) — הלוגו הבא (קובץ של ~1 מ"ב, 50–75 מ"ש בחוט הראשי) מחכה שהשחקן יאט.
// לכל היותר 12 שנ' המתנה לכל הלוגואים יחד: מי שמגיע מהר לטרמינל לא יראה שלטים ריקים
let busy = null, waited = 0;
export function setBusy(fn) { busy = fn; }
export const drivingFast = (ctx) => () => { try { const v = ctx.api('player').vehicle(), g = v && ctx.api('vehicles').get(v); return !!g && Math.abs(g.speed || 0) > 20; } catch { return false; } };
async function calm() { while (waited < 30 && !fast && busy && busy()) { waited++; await new Promise((r) => setTimeout(r, 400)); } }
export function queue(job, gap = 250) {
  const p = chain.then(calm).then(() => job()).catch(() => null);
  chain = p.then(() => (fast ? null : new Promise((r) => setTimeout(r, gap))));
  return p;
}
/** בזמן מסך הטעינה (prewarm) — בלי ההפסקות בין לוגו ללוגו */
export function setFast(v) { fast = !!v; }
