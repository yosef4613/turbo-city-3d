// ציור ואווירה — מה מרשת המים באמת בתמונה (r4-low, רק ב-low).
// הרשת של water.js מקיפה את המצלמה (128×128 קטעים עד 14 ק"מ — ‎32,768 משולשים) וצוירה במלואה בכל פריים: גם מה
// שמאחורי המצלמה, גם מה שמעבר ל-camera.far (ב-low ברחוב ~1 ק"מ — יותר ממחצית הרשת), וגם כשאין בכלל מים בתמונה.
// כאן, בלי לשנות אף פיקסל:
//  · האינדקס נבנה פעם אחת ל-BINS כיווני מבט: לכל כיוון — רק המשולשים שנוגעים בטריז של ‎±HALF מעלות, ממוינים לפי העומק
//    הקטן ביותר שלהם בכיוון הזה. בציור — drawRange אחד: הטריז של כיוון המבט, עד העומק של camera.far. בלי העלאות בפריים.
//    מבט תלול או שדה ראייה רחב מהטריז — כל הרשת, כמו קודם.
//  · אין מים בטריז הראייה עד camera.far (הרשת הגסה של המסכה, מורחבת בתא) — הרשת לא מצוירת. ההסתרה דרך layers ולא
//    visible: ‏gpuprobe ו-?rdbg=nowater משתמשים ב-visible, ו-world מחפש את הרשת לפי השם.
import { makeWedge, viewWedge } from '../../shared/view_wedge.js';

export const BINS = 24, HALF = 64;
const BIN = (2 * Math.PI) / BINS, HALF_R = (HALF * Math.PI) / 180, SLACK = BIN / 2;
const MAX_FAR = 3400; // camera.far המרבי ב-low (VIEW.far) + מרווח; מעבר לו — הרשת המלאה

// pos — קודקודי הרשת (מסביב לאפס), index — כל המשולשים, spacing — צעד הרשת (המצלמה עד חצי צעד מהמרכז).
// מחזיר { index: [כל הרשת][טריז 0][טריז 1]…, start, keys } — keys: העומק המזערי של כל משולש בטריז, עולה
// (הרשת קבועה לכל רמה — נבנה פעם אחת; water.js בונה את הרשת כמה פעמים בטעינה)
let memo = null;
export function buildSectors(pos, index, spacing) {
  if (memo && memo.full === index.length && memo.spacing === spacing) return memo;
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
      if (k > MAX_FAR) continue;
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
  memo = { index: all, full: index.length, starts, keys, spacing };
  return memo;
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
  if (viewWedge(camera, V) && V.half + SLACK < HALF_R && camera.far <= MAX_FAR - 100) {
    let b = Math.round(V.yaw / BIN) % BINS; if (b < 0) b += BINS;
    // העומק = d·cosP ± Δy·sinP ≤ far → d ≤ (far + |Δy|·sinP) / cosP; ועוד ההיסט של מרכז הרשת והגלים
    const d = (camera.far + (Math.abs(camera.matrixWorld.elements[13]) + 4) * V.sinP) / V.cosP + sec.spacing + 4;
    if (d <= MAX_FAR) { start = sec.starts[b]; count = below(sec.keys[b], d) * 3; }
  }
  const r = geometry.drawRange;
  if (r.start !== start || r.count !== count) geometry.setDrawRange(start, count);
  return count;
}

// האם יש מים בטריז הראייה עד camera.far. waterAt(x, z) — הרשת הגסה (תא cell, ראשית x0/z0); נבדק מחדש רק כשהמצלמה זזה או הסתובבה
// (המרווחים בבדיקה מכסים את התזוזה שמותרת בין הבדיקות). hidden(occl) — לפני הציור עצמו: כל תאי המים שנמצאו מוסתרים
// מאחורי הבניינים (city/occlusion.js — קו האופק של הפריים הזה); במרכז העיר הים בטווח, אבל אף פיקסל שלו לא נראה.
export function createWaterGate(waterAt, cell, x0, z0, level) {
  const MOVE = 12, TURN = Math.cos(0.06), TURN_A = 0.08, CAP = 1500;
  const S = { on: true, x: 1e9, z: 0, fx: 0, fz: 0, far: 0, half: 0, n: 0, all: false };
  const cells = new Float32Array(CAP * 2); // מרכזי תאי המים, מהקרוב לרחוק בערך (טבעות)
  let last = 0; // התא שנראה בפריים הקודם — נבדק ראשון
  function gate(camera) {
    if (!viewWedge(camera, V)) { S.x = 1e9; S.on = true; S.all = false; return true; }
    const e = camera.matrixWorld.elements, px = e[12], pz = e[14];
    const dx0 = px - S.x, dz0 = pz - S.z;
    if (dx0 * dx0 + dz0 * dz0 < MOVE * MOVE && V.fx * S.fx + V.fz * S.fz > TURN && Math.abs(camera.far - S.far) < 60 && V.half < S.half + 0.02) return S.on;
    // רדיוס: פינת חרוט הראייה ב-far (+60 מ' לשינוי far); מרווח: תזוזה + האלכסון של תא (הדגימה במרכזי תאים) + תא
    // (המסכה הגסה מסמנת תא לפי טקסלים שמעל חצי; שפת המים בשיידר חורגת עד טקסל)
    const pad = MOVE + cell * 1.5, D = (camera.far + 60) * V.len + pad, F = camera.far + 60 + pad + Math.abs(e[13]);
    const half = V.half + TURN_A + 0.02, sh = Math.sin(half), ch = Math.cos(half), cT = Math.cos(TURN_A), sT = Math.sin(TURN_A);
    const i0 = Math.floor((px - x0) / cell), j0 = Math.floor((pz - z0) / cell), R = Math.ceil(D / cell) + 1;
    let n = 0;
    for (let r = 0; r <= R && n < CAP; r++) for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i += j === -r || j === r || !r ? 1 : 2 * r) {
      const x = x0 + (i0 + i + 0.5) * cell, z = z0 + (j0 + j + 0.5) * cell, dx = x - px, dz = z - pz;
      const f = dx * V.fx + dz * V.fz, s = Math.abs(dz * V.fx - dx * V.fz);
      // המרחק מהטריז (קודקוד במצלמה) — עד pad; half < 90° כאן. והעומק הקטן ביותר בכל כיוון מותר — עד camera.far
      if (half < 1.55 && (s * ch - f * sh > pad || (f * cT - s * sT) * (V.cosP - 0.03) > F)) continue;
      if (dx * dx + dz * dz > D * D || !waterAt(x, z) || n >= CAP) continue;
      cells[n * 2] = x; cells[n * 2 + 1] = z; n++;
    }
    S.on = n > 0; S.all = n < CAP; S.n = n; last = 0;
    S.x = px; S.z = pz; S.fx = V.fx; S.fz = V.fz; S.far = camera.far; S.half = V.half;
    return S.on;
  }
  function hidden(occl) {
    if (!S.all || !S.n || !occl.active) return false;
    const h = cell / 2 + 6;
    for (let k = -1; k < S.n; k++) {
      const i = k < 0 ? (last < S.n ? last : 0) : k, x = cells[i * 2], z = cells[i * 2 + 1];
      if (occl.seen(x - h, x + h, z - h, z + h, level + 1)) { last = i; return false; }
    }
    return true;
  }
  return { gate, hidden };
}
