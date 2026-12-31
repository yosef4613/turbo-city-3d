// הצד של החוט הראשי של מפענח המותגים (סבב 4): Worker אחד, תור עם הפסקות, וגיבוי בחוט הראשי כשאין Worker.
// decode(job) → Promise<ImageBitmap | canvas> בגודל job.w × job.h.
import { texture } from '../../../../quarry/brands/rects.js';
import { drawFine } from '../../../../quarry/brands/tcb.js';
import { render, renderCell } from './paint.js';

let W = null, seq = 0, inflight = 0;
const waits = new Map();
// נסגר אחרי 4 שנ' בלי עבודה (הזיכרון שלו משתחרר), ונפתח שוב בבקשה הבאה
let idle = 0;
function rest() { clearTimeout(idle); idle = setTimeout(() => { if (waits.size) rest(); else if (W) { W.terminate(); W = null; } }, 4000); }
function worker() {
  if (W !== false) rest();
  if (W !== null) return W;
  try {
    if (typeof Worker !== 'function' || typeof OffscreenCanvas !== 'function') throw new Error('אין Worker');
    W = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' });
    W.onmessage = (e) => { const r = e.data || {}, f = waits.get(r.key); if (!f) return; waits.delete(r.key); if (r.error) f.reject(new Error(r.error)); else f.resolve(r.bmp); };
    W.onerror = () => { for (const f of waits.values()) f.reject(new Error('Worker')); waits.clear(); W = false; };
  } catch { W = false; }
  return W;
}
const mkMain = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, w); c.height = Math.max(1, h); return c; };
function mainThread(job) {
  if (job.kind === 'cell') return renderCell(job, { drawFine, mk: mkMain });
  const c = mkMain(job.w, job.h);
  render(c.getContext('2d'), job, { texture, drawFine, mk: mkMain });
  return c;
}
function run(job) {
  const w = worker();
  if (!w) return Promise.resolve().then(() => mainThread(job));
  const key = ++seq;
  return new Promise((resolve, reject) => { waits.set(key, { resolve, reject }); w.postMessage({ ...job, key }); })
    .catch(() => mainThread(job));
}
// עד 2 עבודות במקביל ב-Worker; בגיבוי (חוט ראשי) — אחת, עם הפסקה של 120 מ"ש
const Q = [];
function pump() {
  const lim = worker() ? 2 : 1;
  while (inflight < lim && Q.length) {
    Q.sort((a, b) => a.prio - b.prio);
    const it = Q.shift(); inflight++;
    run(it.job).then(it.resolve, it.reject).finally(() => { inflight--; setTimeout(pump, worker() ? 0 : 120); });
  }
}
export function decode(job, prio = 0) {
  return new Promise((resolve, reject) => { Q.push({ job, prio, resolve, reject }); pump(); });
}
// (r4-load) בלי התור: כל העבודות נשלחות מיד ל-Worker (בעליית המשחק החוט הראשי עסוק, והתור היה מתקדם רק בהפסקות)
export const hasWorker = () => !!worker();
export const exact = (job) => run(job);
export const decodeStats = () => ({ worker: !!worker(), queue: Q.length, inflight });
