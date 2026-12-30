// כלי רכב — בניית הגאומטריה של הדגמים ב-Worker (r6-cpu).
// buildCar לוקח 40–100 מ"ש לדגם (מלא) ו-4–25 (רחוק). קודם זה קרה בחוט הראשי בפעם הראשונה שכל דגם הופיע בתנועה —
// "תקיעה" של עשרות מ"ש באמצע נסיעה. כאן נבנים כל הדגמים ברקע מיד בעלייה; החוט הראשי רק עוטף את המערכים ב-BufferGeometry.
// אותו קוד בדיוק (mesh_car.js) — אותה גאומטריה. הודעה: {type, lod} → {type, lod, ok, G} (המערכים מועברים, לא מועתקים).
import { packGeo } from './geo_pack.js';
import { forgetCar } from './mesh_car.js';
import { drawnBoat } from './boat_drawn.js';

self.onmessage = (e) => {
  const { type, lod, style, custom, key, drawn } = e.data || {};
  if (drawn) { // r7-villas: הסירות המצוירות במזחים — רשימה, ותשובה לכל אחת כשהיא מוכנה
    for (const q of drawn) {
      try { const G = drawnBoat(q.type, q.custom); self.postMessage({ drawn: q.key, G }, [G.near.buffer, G.far.buffer]); } catch (err) { self.postMessage({ drawn: q.key, G: null, error: String(err && err.message) }); }
    }
    return;
  }
  try {
    const r = packGeo(type, lod, style, custom || null);
    if (!r) { self.postMessage({ type, lod, ok: false }); return; }
    self.postMessage({ type, lod, key, ok: true, G: r.G }, r.tr);
    if (e.data.again) forgetCar(type, lod);
  } catch (err) {
    self.postMessage({ type, lod, key, ok: false, error: String(err && err.message) });
  }
};
