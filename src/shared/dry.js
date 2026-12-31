// איפה לא יורד גשם בתוך העולם עצמו: מתחת לגגות שהולכים ונוסעים תחתם (לובי מלון המפרש, תחנות הרכבל, חופות הדלק, חזית
// שדה התעופה). מי שבונה גג כזה רושם אותו כאן פעם אחת, והגשם (render/weather.js) מדלג על הטיפות והנתזים שבפנים — רואים
// את הגשם סביב, לא מתחת. החדרים הנפרדים (city/rooms) לא צריכים: שם הגשם כבוי ממילא.
//   addDry(id, ring, y0, y1) — ring: מצולע קמור, 3–8 נקודות [x, z] בעולם; y0 — מתחת לרצפה, y1 — התקרה
export const DRY_EDGES = 8, DRY_MAX = 2;
const zones = new Map();
const NEAR = 70; // הגשם מצויר עד 64 מ' מהמצלמה

export function addDry(id, ring, y0, y1) {
  let cx = 0, cz = 0;
  for (const p of ring) { cx += p[0] / ring.length; cz += p[1] / ring.length; }
  const n = ring.length, E = new Float32Array(DRY_EDGES * 3);
  let r = 0;
  for (let i = 0; i < DRY_EDGES; i++) { // פחות מ-8 צלעות — האחרונה חוזרת
    const a = ring[Math.min(i, n - 1)], b = ring[(Math.min(i, n - 1) + 1) % n], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    let nx = (b[1] - a[1]) / l, nz = -(b[0] - a[0]) / l;
    if (nx * (cx - a[0]) + nz * (cz - a[1]) > 0) { nx = -nx; nz = -nz; } // הנורמל החוצה
    E[i * 3] = nx; E[i * 3 + 1] = nz; E[i * 3 + 2] = nx * a[0] + nz * a[1];
    r = Math.max(r, Math.hypot(a[0] - cx, a[1] - cz));
  }
  zones.set(id, { id, cx, cz, r, y0, y1, E });
}
const isIn = (q, x, z) => { for (let i = 0; i < DRY_EDGES * 3; i += 3) if (q.E[i] * x + q.E[i + 1] * z > q.E[i + 2]) return false; return true; };
/** הגג שמעל הנקודה, או null */
export function dryAt(x, y, z, list = zones.values()) { for (const q of list) if (y > q.y0 && y < q.y1 && isIn(q, x, z)) return q; return null; }
/** עד DRY_MAX הקרובים אל (x, z) — לתוך out (מערך שחוזר על עצמו: בלי הקצאה בכל פריים) */
export function dryNear(x, z, out) {
  out.length = 0;
  let d0 = 0;
  for (const q of zones.values()) {
    const d = Math.hypot(q.cx - x, q.cz - z) - q.r;
    if (d > NEAR) continue;
    if (!out.length) { out.push(q); d0 = d; } else if (d < d0) { out[1] = out[0]; out[0] = q; d0 = d; } else if (out.length < 2 || d < Math.hypot(out[1].cx - x, out[1].cz - z) - out[1].r) out[1] = q;
  }
  return out;
}
export const dryZones = () => [...zones.values()];
