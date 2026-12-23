// ה-Worker של בניית הפנים (r4-stall-doors): מקבל { id, job, args }, מחזיר { id, ok, v } — ראו interior_jobs.js.
import { JOBS } from './interior_jobs.js';
import { pack } from './interior_pack.js';

self.onmessage = async (e) => {
  const { id, job, args } = e.data;
  try {
    const f = JOBS[job];
    if (!f) throw new Error('עבודה לא מוכרת: ' + job);
    const t0 = performance.now();
    const { v, tr } = pack(await f(args));
    self.postMessage({ id, ok: true, v, ms: performance.now() - t0 }, tr);
  } catch (err) {
    self.postMessage({ id, ok: false, error: String((err && err.message) || err) });
  }
};
