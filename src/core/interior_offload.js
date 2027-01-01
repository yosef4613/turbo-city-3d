// הלקוח של ה-Worker של הפנים: offload(job, args) → Promise לתוצאה (אחרי unpack).
// אין Worker / נפל / לא ענה בזמן — אותה עבודה רצה בחוט הראשי (JOBS), כדי שהכניסה תמיד תצליח.
// ה-Worker נוצר בעבודה הראשונה ונסגר אחרי 10 שנ' בלי עבודה (הזיכרון שלו משתחרר); השני, של העלייה — אחרי 2, ולפי העבודות שלו בלבד.
import { unpack } from './interior_pack.js';

const TIMEOUT_MS = 20000, IDLE_MS = [10000, 2000, 15000];
// בעלייה — שלושה (LANE: שורות אטלס המטוסים, ~1.5 שנ', והכבישים, ~1 שנ' — בנפרד ממה שהעיר מחכה לו); אחר כך כמעט תמיד רק הראשון
const Ws = [null, null, null];
const LANE = (job) => (typeof navigator !== 'undefined' && navigator.hardwareConcurrency >= 4 ? (/^airport\./.test(job) ? 1 : /^city\.roads/.test(job) ? 2 : 0) : 0);
let dead = false, seq = 0;
const closeT = [0, 0, 0];
const waiting = new Map(), storing = new Map(); // storing — התוצאה כבר כאן, וה-Worker עוד כותב אותה למטמון (core/boot_cache.js)
export const offloadStats = { jobs: 0, main: 0, ms: 0, last: null, slow: null, slowMs: 0 };

async function onMain(job, args) {
  offloadStats.main++;
  const { JOBS } = await import('./interior_jobs.js');
  const r = await JOBS[job](args);
  return r && r.__raw ? r.__raw : r;   // כמו unpack אחרי ה-Worker; אחרת הכבישים מגיעים עטופים, והעיר לא עולה כשה-Worker לא ענה בזמן
}
function fail(why) {
  if (dead) return;
  dead = true;
  console.warn('[פנים] ה-Worker נפל — בונים בחוט הראשי', why || '');
  close();
  for (const j of [...waiting.values()]) j.main();
}
function close() { for (let i = 0; i < Ws.length; i++) { try { if (Ws[i]) Ws[i].terminate(); } catch { /* */ } Ws[i] = null; } }
function worker(lane) {
  if (dead || typeof Worker === 'undefined') return null;
  let W = Ws[lane];
  if (W) return W;
  try { W = new Worker(new URL('./interior_worker.js', import.meta.url), { type: 'module' }); } catch (e) { dead = true; return null; }
  W.onerror = (e) => fail(e && e.message);
  W.onmessage = (e) => {
    const m = e.data, j = waiting.get(m.id);
    if (m.stored) { const s = storing.get(m.stored); storing.delete(m.stored); if (s && !busy(s.lane)) arm(s.lane, s.job); return; }
    if (!j) return;
    if (!m.ok) { console.warn('[פנים] ' + j.job + ' ב-Worker: ' + m.error); j.main(); return; }
    offloadStats.ms += m.ms; offloadStats.last = j.job;
    if (m.ms > offloadStats.slowMs) { offloadStats.slowMs = m.ms; offloadStats.slow = j.job; }
    j.done(unpack(m.v));
  };
  return (Ws[lane] = W);
}
const busy = (lane) => { for (const j of waiting.values()) if (j.lane === lane) return true; const t = performance.now(); for (const s of storing.values()) if (s.lane === lane && t < s.till) return true; return false; };
function arm(lane, job) {
  clearTimeout(closeT[lane]);
  closeT[lane] = setTimeout(() => { if (busy(lane) || !Ws[lane]) return; try { Ws[lane].terminate(); } catch { /* */ } Ws[lane] = null; }, job === 'city.roads' && lane === 2 ? 0 : IDLE_MS[lane]); // הכבישים — פעם אחת בעלייה: ~100 מ"ב שמשתחררים מיד
}
// keep — איפה ה-Worker ישמור את התוצאה לפתיחה הבאה (core/boot_cache.js), או כלום
export function offload(job, args, keep = null) {
  offloadStats.jobs++;
  const lane = LANE(job), w = worker(lane);
  if (!w) return onMain(job, args);
  clearTimeout(closeT[lane]);
  return new Promise((resolve, reject) => {
    const id = ++seq;
    let over = false;
    const end = () => { over = true; clearTimeout(j.to); waiting.delete(id); if (!busy(lane)) arm(lane, job); };
    const j = {
      job, lane, to: 0,
      done: (v) => { if (over) return; if (keep) { storing.set(id, { lane, job, till: performance.now() + 15000 }); setTimeout(() => { if (storing.delete(id) && !busy(lane)) arm(lane, job); }, 15100); } end(); resolve(v); },
      main: () => { if (over) return; end(); onMain(job, args).then(resolve, reject); },
    };
    waiting.set(id, j);
    // השעון מתחיל כשהתור מתקדם: עבודה שמחכה אחרי אחרות לא "נופלת" סתם — כל תשובה מאריכה את כולן
    const tick = (left) => { j.to = setTimeout(() => { if (over) return; if (offloadStats.ms !== j.seen && left > 0) { j.seen = offloadStats.ms; tick(left - 1); } else fail('בלי תשובה: ' + job); }, TIMEOUT_MS); };
    j.seen = offloadStats.ms; tick(5);
    w.postMessage({ id, job, args, keep });
  });
}
