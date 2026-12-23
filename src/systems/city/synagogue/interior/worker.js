// בית הכנסת מבפנים — הבנייה ברקע: { hi } → { ok, out } (המערכים מועברים, לא מועתקים). אותו קוד בדיוק כמו בחוט הראשי (build.js).
import { buildAll } from './build.js';

self.onmessage = (e) => {
  try {
    const g = buildAll(!!(e.data && e.data.hi)), t0 = performance.now(); let r = g.next(); while (!r.done) r = g.next();
    const out = r.value, tr = [out.tex.buffer]; for (const k in out.geos) for (const a of Object.values(out.geos[k])) if (ArrayBuffer.isView(a)) tr.push(a.buffer);
    self.postMessage({ ok: true, out, ms: Math.round(performance.now() - t0) }, tr);
  } catch (err) { self.postMessage({ ok: false, err: String((err && err.stack) || err) }); }
};
