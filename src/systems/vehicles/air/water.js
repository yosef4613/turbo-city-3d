// r9-planes: מטוס ים (amph בסוג) על המים — מה שקורה בנגיעה, בגלישה, ליד מזח ובירידה לחוף. כלי שאין לו amph לא עובר כאן בכלל.
// v.p.y הוא תחתית הגלגלים; על המים היא שקועה amph.wl מתחת לפני המים המצוירים, ובגלישה מהירה (A.skim) הגוף עולה amph.lift.
import { inRiver, RIVER_LEVEL } from '../../../shared/terrain.js';
const SEA_UP = 0.25; // פני הים המצוירים מעל המפלס (render/water.js, SEA_Y)
const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);

/** גובה פני המים המצוירים בנקודה, או null כשאין שם מים */
export function waterTop(w, x, z) { return !w.isWater(x, z) ? null : inRiver(x, z) ? RIVER_LEVEL : z < 0 ? w.waterLevel(x, z) || 0 : SEA_UP; }
/** גובה תחתית הגלגלים כשצפים כאן (null — אין מים) */
export function floatY(w, v, x, z) { const t = waterTop(w, x, z), a = v.info.amph; return t == null ? null : t - a.wl + a.lift * v.A.skim; }

// הגוף (לא הכנף, היא מעל הרציפים) מול חוף תלול, קיר או מזח נמוך, בכיוון התנועה. חוף משופע — עוברים, ועולים עליו על הגלגלים
export function blocked(w, v, dir) {
  const s = Math.sin(v.A.yaw) * dir, c = -Math.cos(v.A.yaw) * dir, L = v.info.len / 2 + 0.3;
  for (const [f, l] of [[L, 0], [L * 0.55, 1.35], [L * 0.55, -1.35], [L * 0.2, 0]]) {
    const x = v.p.x + s * f - c * l, z = v.p.z + c * f + s * l, up = Math.max(w.heightAt(x, z), Math.min(w.raycastGround(x, z), v.p.y + 9)) - v.p.y;
    if (up > 1.35 && up < 4) return true; // סיפון גבוה מ-4 מ' — גשר: עוברים מתחתיו
  }
  return false;
}
/** החוף או המזח הקרוב לדופן, עד 6 מ' בערך ממרכז הגוף: { x, z, y } או null */
export function shoreSpot(w, v) {
  const top = waterTop(w, v.p.x, v.p.z); if (top == null) return null;
  const dry = (x, z) => { const g = w.raycastGround(x, z); return Number.isFinite(g) && g > top + 0.12 && g < top + 2.6 ? g : null; };
  for (let r = 1.8; r <= v.info.len / 2 + 2.9; r += 0.5) for (let k = 0; k < 28; k++) {
    const a = v.A.yaw + (k / 28) * Math.PI * 2, sx = Math.sin(a), cz = -Math.cos(a), x = v.p.x + sx * r, z = v.p.z + cz * r; if (dry(x, z) == null) continue;
    for (const m of [1, 0.6, 0]) { const y = dry(x + sx * m, z + cz * m); if (y != null) return { x: x + sx * m, z: z + cz * m, y }; }
  }
  return null;
}

/** התנגדות המים, המצוף והאף — במקום הבלמים והחיכוך של הקרקע. מחזיר את המהירות החדשה */
export function skimStep(v, A, V, dt, { thrust, f, u, on }) {
  const vmax = v.ph.vmax, acc = v.ph.feel.acc, s = Math.abs(V), hump = Math.exp(-(((s - 7.5) / 4) ** 2));
  if (on && f < 0 && A.revOk && V < 0.4 && A.thr < 0.03) V = Math.max(-2.4, V - 1.6 * dt); // S בעמידה: המדחף הפוך, מתרחקים מהמזח
  else {
    const slow = (on && (u < 0 || (f < 0 && A.thr < 0.03))) || !on ? 1.6 : 0; // הגה מים והאף למטה
    V += (thrust - acc * (V / vmax) * Math.abs(V / vmax)) * dt;
    const drag = 0.22 + 1.5 * hump + 0.045 * s * (1 - 0.8 * A.thr) + slow; V = V > 0 ? Math.max(0, V - drag * dt) : Math.min(0, V + drag * dt);
  }
  A.skim += (clamp((s - 6) / 9, 0, 1) - A.skim) * (1 - Math.exp(-1.6 * dt));
  A.nose = 0.085 * hump * (thrust > 1 ? 1 : 0.5) + 0.03 * A.skim; // האף עולה עד שעולים על המדרגה, ואז מתיישר
  return V;
}

/** התנודה המצוירת עם הגל (בלי לגעת בפיזיקה): { y, p, r } — אותו גל שרואים */
const B = { y: 0, p: 0, r: 0 };
export function bob(R, v, near) {
  B.y = B.p = B.r = 0; if (!R || !R.surfaceAt || !near) return B;
  const s = Math.sin(v.A.yaw), c = -Math.cos(v.A.yaw), x = v.p.x, z = v.p.z, h = (f, l) => R.surfaceAt(x + s * f - c * l, z + c * f + s * l) || 0, k = 1 - 0.55 * v.A.skim;
  const a = h(2.4, 0), b = h(-2.4, 0), l = h(0, -2), r = h(0, 2);
  B.y = ((a + b + l + r) / 4) * k; B.p = clamp(((a - b) / 4.8) * 0.8 * k, -0.09, 0.09); B.r = clamp(((r - l) / 4) * 0.7 * k, -0.08, 0.08); return B;
}
