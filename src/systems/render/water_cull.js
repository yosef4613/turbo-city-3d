// ציור ואווירה — רשת המים: רק מה שבתמונה (r4-low, כל הרמות).
// הרשת של water.js מקיפה את המצלמה עד האופק וצוירה במלואה בכל פריים — גם מה שמאחורי המצלמה, וב-low גם מה שמעבר ל-camera.far
// (ברחוב ~1 ק"מ). כאן, בלי לשנות אף פיקסל: האינדקס נבנה פעם אחת ל-BINS כיווני מבט — לכל כיוון רק המשולשים שנוגעים בטריז
// של ‎±HALF מעלות, ממוינים לפי העומק הקטן ביותר שלהם בכיוון הזה. בציור — drawRange אחד: הטריז של כיוון המבט, עד camera.far,
// בלי העלאות בפריים. מבט תלול או שדה ראייה רחב מהטריז — כל הרשת. (האם בכלל רואים מים — seen.js.)
import { makeWedge, viewWedge } from '../../shared/view_wedge.js';

export const BINS = 20, HALF = 68;
const BIN = (2 * Math.PI) / BINS, HALF_R = (HALF * Math.PI) / 180, SLACK = BIN / 2;

// pos — קודקודי הרשת (מסביב לאפס), index — כל המשולשים, spacing — צעד הרשת (המצלמה עד חצי צעד מהמרכז).
// מחזיר { index: [כל הרשת][טריז 0][טריז 1]…, start, keys } — keys: העומק המזערי של כל משולש בטריז, עולה
// (הרשת קבועה לכל רמה — נבנה פעם אחת; water.js בונה את הרשת כמה פעמים בטעינה)
const memo = new Map();
export function buildSectors(pos, index, spacing) {
  const old = memo.get(index.length);
  if (old && old.spacing === spacing) return old;
  const nT = index.length / 3, nV = pos.length / 3;
  const ang = new Float32Array(nV), rad = new Float32Array(nV);
  for (let i = 0; i < nV; i++) { ang[i] = Math.atan2(pos[i * 3 + 2], pos[i * 3]); rad[i] = Math.hypot(pos[i * 3], pos[i * 3 + 2]); }
  // קודקוד הטריז נסוג לאחור, כך שהוא מכיל את הטריז של כל מצלמה במרחק off מהמרכז (וגם את תזוזת הגלים)
  const off = spacing + 2, back = off / Math.sin(HALF_R), nx = Math.sin(HALF_R), ny = Math.cos(HALF_R);
  const starts = [], keys = [], parts = [index];
  let at = index.length;
  const sel = new Uint32Array(nT), key = new Float32Array(nT), ord = new Float64Array(nT);
  // הזווית והכיוון לכל קודקוד — פעם אחת לטריז (ולא לכל אחד מ-6 המשולשים שלו)
  const vf = new Uint8Array(nV), vk = new Float32Array(nV);
  for (let b = 0; b < BINS; b++) {
    const a = b * BIN, dx = Math.cos(a), dz = Math.sin(a);
    for (let i = 0; i < nV; i++) {
      const x = pos[i * 3], z = pos[i * 3 + 2], f = (x * dx + z * dz + back) * nx, s = (z * dx - x * dz) * ny; // קדימה, הצידה
      vf[i] = s > f ? 1 : -s > f ? 2 : 0;
      let da = Math.abs(ang[i] - a) % (2 * Math.PI);
      if (da > Math.PI) da = 2 * Math.PI - da;
      vk[i] = rad[i] * Math.cos(Math.min(Math.PI, da + SLACK)); // העומק הקטן ביותר לכל כיוון מבט בתא
    }
    let n = 0;
    for (let t = 0; t < nT; t++) {
      const p = index[t * 3], q = index[t * 3 + 1], r = index[t * 3 + 2];
      if (vf[p] & vf[q] & vf[r]) continue; // כולו מחוץ לאותה דופן
      const k = Math.min(vk[p], vk[q], vk[r]);
      key[n] = k; sel[n] = t;
      ord[n] = Math.round((k + 1e5) * 256) * 65536 + n; // מיון מספרי מהיר: המפתח ואז המקום (n < 65536)
      n++;
    }
    ord.subarray(0, n).sort();
    const I = new Uint32Array(n * 3), K = new Float32Array(n);
    let top = -Infinity;
    for (let j = 0; j < n; j++) {
      const o = ord[j] % 65536, t = sel[o];
      K[j] = top = Math.max(top, key[o]); // עולה גם אחרי העיגול של המיון
      I[j * 3] = index[t * 3]; I[j * 3 + 1] = index[t * 3 + 1]; I[j * 3 + 2] = index[t * 3 + 2];
    }
    starts.push(at); keys.push(K); parts.push(I);
    at += n * 3;
  }
  const all = nV > 65535 ? new Uint32Array(at) : new Uint16Array(at);
  let o = 0;
  for (const p of parts) { all.set(p, o); o += p.length; }
  const sec = { index: all, full: index.length, starts, keys, spacing };
  memo.set(index.length, sec);
  return sec;
}

// כמה מהערכים קטנים מ-v (מערך עולה)
function below(K, v) {
  let lo = 0, hi = K.length;
  while (lo < hi) { const m = (lo + hi) >> 1; if (K[m] <= v) lo = m + 1; else hi = m; }
  return lo;
}

const V = makeWedge();

// קובע את ה-drawRange לפי המצלמה; מחזיר את מספר האינדקסים
export function sectorRange(sec, geometry, camera) {
  let start = 0, count = sec.full;
  if (viewWedge(camera, V) && V.half + SLACK < HALF_R) {
    let b = Math.round(V.yaw / BIN) % BINS; if (b < 0) b += BINS;
    // העומק = d·cosP ± Δy·sinP ≤ far → d ≤ (far + |Δy|·sinP) / cosP; ועוד ההיסט של מרכז הרשת והגלים
    const d = (camera.far + (Math.abs(camera.matrixWorld.elements[13]) + 4) * V.sinP) / V.cosP + sec.spacing + 4;
    start = sec.starts[b]; count = below(sec.keys[b], d) * 3;
  }
  const r = geometry.drawRange;
  if (r.start !== start || r.count !== count) geometry.setDrawRange(start, count);
  return count;
}
