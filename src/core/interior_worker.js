// ה-Worker של בניית הפנים (r4-stall-doors): מקבל { id, job, args }, מחזיר { id, ok, v } — ראו interior_jobs.js.
// keep — לשמור את התוצאה לפתיחה הבאה (core/boot_cache.js): ההעתקה נעשית כאן, לפני שהמערכים עוברים לחוט הראשי.
import { JOBS } from './interior_jobs.js';
import { pack } from './interior_pack.js';

let dbP = null;
const open = (name) => dbP || (dbP = new Promise((ok) => { const r = indexedDB.open(name, 1); r.onupgradeneeded = () => { r.result.createObjectStore('k'); }; r.onsuccess = () => { r.result.onversionchange = () => r.result.close(); ok(r.result); }; r.onerror = r.onblocked = () => ok(null); }).catch(() => null));
async function store(k, v, id) {
  const db = await open(k.db);
  if (!db) return;
  const t = db.transaction('k', 'readwrite');
  t.onerror = (e) => e.preventDefault();
  t.oncomplete = t.onabort = () => self.postMessage({ stored: id }); // עד אז ה-Worker לא נסגר (interior_offload.js)
  t.objectStore('k').put({ code: k.code, data: k.data, value: slim(v) }, k.name);
}
// הגאומטריה של הכבישים יושבת במערכים עם מקום לגדול (city/geo.js): שומרים רק את מה שמלא
function slim(v) {
  if (!v || !v.__raw || !Array.isArray(v.__raw.geos)) return v;
  const cut = (g) => (g.count ? { ...g, cap: g.count, p: g.p.slice(0, g.count * 3), n: g.n.slice(0, g.count * 3), c: g.c.slice(0, g.count * 3), f: g.f.slice(0, g.count * 2), q: g.q.slice(0, g.count * 4) } : g);
  return { __raw: { ...v.__raw, geos: v.__raw.geos.map(cut) } };
}

self.onmessage = async (e) => {
  const { id, job, args, keep } = e.data;
  try {
    const f = JOBS[job];
    if (!f) throw new Error('עבודה לא מוכרת: ' + job);
    const t0 = performance.now();
    const { v, tr } = pack(await f(args));
    if (keep) { try { await store(keep, v, id); } catch { /* אין מקום או חסום: בפתיחה הבאה מחשבים */ } }
    self.postMessage({ id, ok: true, v, ms: performance.now() - t0 }, tr);
  } catch (err) {
    self.postMessage({ id, ok: false, error: String((err && err.message) || err) });
  }
};
