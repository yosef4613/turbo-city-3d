// (r4-gfx-streets) פרטים שטוחים על המדרכה, בשכבת הסימונים (K.MARK — בלי קריאות ציור נוספות; נעלמים באריחים רחוקים):
//   גומות עצים (aPar.w = 1), פס אזהרה מישושי צהוב (2) והנמכת מדרכה משופעת (3) בכל מעבר חצייה.
// הגובה — מהמדרכה שנבנתה בפועל (net.WK, משולשי המדרכה ליד העצים והמעברים; roads.js emitWalk).
import { hash1, col } from './../geo.js';
import { K } from './../materials.js';

const SOIL = col('#6B4E35'), YEL = col('#D9A51E'), CON = col('#B9B3A8');

export function buildStreetMarks(world, net, env) {
  const st = { pits: 0, tactile: 0, ramps: 0 };
  const WK = net.WK, FP = net.FP;
  if (!WK || !FP) return st;
  const trees = (world.props && world.props.trees) || [];
  const flat = (x, z, o) => { const y = WK.yAt(x, z); return y == null ? null : [x, y + o, z]; };
  trees.forEach((t, i) => {
    const y0 = WK.yAt(t[0], t[1]);
    if (y0 == null) return;
    // הכיוון: לפי המדרכה (המשולש שמתחת) — הגומה מקבילה לאבן השפה
    let a = 0;
    for (const w of WK.query(t[0], t[0], t[1], t[1])) if (w.own != null) { a = w.own; break; }
    const c = Math.cos(a), s = Math.sin(a), r = 0.62;
    const P = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => flat(t[0] + (u * c - v * s) * r, t[1] + (u * s + v * c) * r, 0.014));
    if (P.some((p) => !p || Math.abs(p[1] - y0 - 0.014) > 0.25)) return; // לא בקצה המדרכה
    const g = env.geo(t[0], t[1], 'marks'), par = [K.MARK, Math.floor(hash1(i * 7 + 3) * 8), 3, 1];
    upF(g, P, SOIL, par, [[-1, -1], [1, -1], [1, 1], [-1, 1]]);
    st.pits++;
  });
  for (const X of net.crossings || []) {
    const rx = -X.tz, rz = X.tx; // לרוחב הכביש
    for (const side of [-1, 1]) {
      const at = (off, along) => [X.x + rx * off * side + X.tx * along, X.z + rz * off * side + X.tz * along];
      const W = 1.35;
      // איפה אבן השפה בפועל (ליד הצומת היא כבר מתעקלת): סריקה מהכביש החוצה, בכל אחד משני קצות המעבר
      const curb = (along) => { for (let o = X.hw - 0.4; o < X.hw + 5; o += 0.08) { const p = at(o, along); if (WK.yAt(p[0], p[1]) != null) return o; } return null; };
      const o0 = curb(-W), o1 = curb(W);
      if (o0 == null || o1 == null || Math.abs(o0 - o1) > 1.9) continue;
      const off = (k) => o0 + (o1 - o0) * ((k + W) / (2 * W));
      // המישושי: 60 ס"מ, מתחיל אחרי אבן השפה
      const T = [[-W, 0.24], [-W, 0.84], [W, 0.84], [W, 0.24]].map(([k, d]) => { const p = at(off(k) + d, k); return flat(p[0], p[1], 0.014); });
      if (T.some((p) => !p)) continue;
      const g = env.geo(X.x, X.z, 'marks');
      upF(g, T, YEL, [K.MARK, 0, 3, 2], [[-W, 0], [-W, 0.6], [W, 0.6], [W, 0]]);
      st.tactile++;
      // ההנמכה: מהכביש (52 ס"מ לפני השפה) אל ראש אבן השפה, עם כנפיים משופעות
      const E = W + 0.4;
      const road = (o, k) => { const p = at(o, k), y = FP.yAt(p[0], p[1], X.y, 0.05); return y == null ? null : [p[0], y + 0.02, p[1]]; };
      const lo = [road(off(-W) - 0.52, -W), road(off(W) - 0.52, W)];
      const hi = [-W, W].map((k) => { const p = at(off(k) + 0.1, k); return flat(p[0], p[1], 0.012); });
      const lw = [road(off(-E) - 0.10, -E), road(off(E) - 0.10, E)];
      if ([...lo, ...hi, ...lw].some((p) => !p)) continue;
      const par = [K.MARK, 0, 3, 3];
      upF(g, [lo[0], lo[1], hi[1], hi[0]], CON, par, [[-W, 0], [W, 0], [W, 0.6], [-W, 0.6]]);
      for (const n of [0, 1]) upT(g, lo[n], lw[n], hi[n], CON, par);
      st.ramps++;
    }
  }
  return st;
}
function upT(g, a, b, c, colr, par, fa = [0, 0.3], fb = [0, 0.3], fc = [0, 0.3]) {
  const ny = (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]);
  if (ny >= 0) g.triAuto(a, b, c, colr, par, fa, fb, fc); else g.triAuto(a, c, b, colr, par, fa, fc, fb);
}
function upF(g, P, colr, par, F) { upT(g, P[0], P[1], P[2], colr, par, F[0], F[1], F[2]); upT(g, P[0], P[2], P[3], colr, par, F[0], F[2], F[3]); }
