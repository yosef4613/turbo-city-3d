// r7-villas: הסירה המצוירת במזח — נגזרת מהגאומטריה של הסירה האמיתית (mesh_boat.js), כך שכשעולים עליה לא רואים חילוף.
// בלי הפרטים הזעירים (מעקות, ידיות) ובלי מה שמתחת למים. נבנה ב-Worker (geo_worker.js), ובבדיקות דטרמיניסטיות בחוט הראשי.
//   drawnBoat(type, custom) → { near, far } — מערכי Float32, ‏10 מספרים לקודקוד: x,y,z (ציר הסירה: ‎-z לחרטום, 0 = קו המים),
//   נורמל, צבע לינארי, ו-paint (1 = צבע הגוף: הצבע הוא צבע הגוף כפול המספר שב-r).
// near — מקרוב. far — צללית קלה (גוף מקו הסיפון ומבנים גדולים), לענפים הרחוקים.
import { lin } from './geo.js';
import { mkInfo, baseOf } from './specs.js';
import { buildBoat } from './mesh_boat.js';
import { boatOutline } from './mesh_boat_kit.js';

export const STRIDE = 10;

export function drawnBoat(type, custom = null) {
  const info = mkInfo(baseOf(type));
  const G = buildBoat(info, custom);
  const small = info.b.L < 12, near = [], far = [], glass = lin('#22313B');
  const off = G.sail ? G.sail.pivot : [0, 0, 0];
  // g — גאומטריה; kind: 'shell' | 'glass' | 'detail'; min — שטח משולש קטן מזה לא מצויר; farMin — מכאן הוא גם בצללית
  const take = (g, kind, min, farMin, at = [0, 0, 0]) => {
    if (!g) return;
    const P = g.attributes.position.array, N = g.attributes.normal.array;
    const paint = kind === 'shell' ? g.attributes.aPaint.array : null, ao = kind === 'shell' ? g.attributes.aAO.array : null;
    const col = g.attributes.color ? g.attributes.color.array : null;
    for (let i = 0; i + 9 <= P.length; i += 9) {
      const y = Math.max(P[i + 1], P[i + 4], P[i + 7]) + at[1];
      if (y < -0.1) continue; // מתחת למים
      const ax = P[i + 3] - P[i], ay = P[i + 4] - P[i + 1], az = P[i + 5] - P[i + 2], bx = P[i + 6] - P[i], by = P[i + 7] - P[i + 1], bz = P[i + 8] - P[i + 2];
      const area = 0.5 * Math.hypot(ay * bz - az * by, az * bx - ax * bz, ax * by - ay * bx);
      // מאחורי הירכתיים (מנוע חיצוני: מכסה, רגל ותושבת) לא מסננים לפי גודל — אחרת מכסה המנוע נשאר תלוי באוויר
      const aft = Math.min(P[i + 2], P[i + 5], P[i + 8]) > info.b.L / 2 - 0.05;
      if (area < (aft ? 0.006 : min)) continue;
      const big = area >= farMin && y > info.b.fb * 0.6;
      for (let k = 0; k < 3; k++) {
        const j = i / 3 + k, p = i + k * 3;
        let r, gr, b, m = 0;
        if (paint) {
          const a = ao[j];
          if (paint[j * 4 + 3] > 0.5) { m = 1; r = gr = b = a; } else { r = paint[j * 4] * a; gr = paint[j * 4 + 1] * a; b = paint[j * 4 + 2] * a; }
        } else if (col) { r = col[p]; gr = col[p + 1]; b = col[p + 2]; } else { r = glass[0]; gr = glass[1]; b = glass[2]; }
        const v = [P[p] + at[0], P[p + 1] + at[1], P[p + 2] + at[2], N[p], N[p + 1], N[p + 2], r, gr, b, m];
        near.push(...v);
        if (big) far.push(...v);
      }
    }
  };
  take(G.shell, 'shell', small ? 0.002 : 0.006, Infinity);
  take(G.glass, 'glass', 0.01, small ? 0.2 : 0.8);
  take(G.detail, 'detail', small ? 0.03 : 0.1, small ? 0.45 : 1.3);
  if (G.sail) take(G.sail.geo, 'detail', 0.02, 0.5, off);
  farHull(info, far);
  for (const g of [G.shell, G.glass, G.detail, G.lights, G.sail && G.sail.geo]) if (g) g.dispose();
  return { near: new Float32Array(near), far: new Float32Array(far) };
}

// הגוף של הצללית: דפנות, סיפון וירכתיים לפי קו הסיפון (boatOutline), בצבע הגוף
function farHull(info, out) {
  const b = info.b, lift = info.lift || 0, all = boatOutline(b);
  const S = [0, 0.2, 0.45, 0.65, 0.82, 0.93, 1].map((t) => all[Math.round(t * (all.length - 1))]);
  const deck = lin(b.lv.deck || '#d8c9a8');
  const tri = (a, c, d, hint, col, m) => {
    let nx = (c[1] - a[1]) * (d[2] - a[2]) - (c[2] - a[2]) * (d[1] - a[1]), ny = (c[2] - a[2]) * (d[0] - a[0]) - (c[0] - a[0]) * (d[2] - a[2]), nz = (c[0] - a[0]) * (d[1] - a[1]) - (c[1] - a[1]) * (d[0] - a[0]);
    const l = Math.hypot(nx, ny, nz); if (l < 1e-7) return;
    nx /= l; ny /= l; nz /= l;
    let q = [a, c, d];
    if (nx * hint[0] + ny * hint[1] + nz * hint[2] < 0) { q = [a, d, c]; nx = -nx; ny = -ny; nz = -nz; }
    for (const p of q) out.push(p[0], p[1], p[2], nx, ny, nz, col[0], col[1], col[2], m);
  };
  const quad = (a, c, d, e, hint, col, m) => { tri(a, c, d, hint, col, m); tri(a, d, e, hint, col, m); };
  const P = (i, sd, y, k = 1) => [sd * S[i][1] * k, y + lift, -S[i][0]], top = (i) => b.fb + S[i][2], paint = [0.9, 0.9, 0.9];
  for (const sd of [1, -1]) for (let i = 0; i + 1 < S.length; i++) quad(P(i, sd, -0.05, 0.85), P(i + 1, sd, -0.05, 0.85), P(i + 1, sd, top(i + 1)), P(i, sd, top(i)), [sd, 0, 0], paint, 1);
  for (let i = 0; i + 1 < S.length; i++) quad(P(i, -1, top(i)), P(i, 1, top(i)), P(i + 1, 1, top(i + 1)), P(i + 1, -1, top(i + 1)), [0, 1, 0], deck, 0);
  quad(P(0, -1, -0.05, 0.85), P(0, 1, -0.05, 0.85), P(0, 1, top(0)), P(0, -1, top(0)), [0, 0, 1], paint, 1);
}
