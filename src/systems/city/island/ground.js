// אי הדקל — רשת הקרקע: פסים לאורך כל חלק (גזע, צוואר, ענפים, טבעת, רחבות) לפי נקודות הפרופיל של shared/palm.js.
// הגובה הוא פונקציה עולה של המרחק מהחוף, ולכן כל חלק נבנה לבד והאיחוד נוצר מעצמו: המשטח הגבוה מנצח בבדיקת העומק.
// אותם פסים בדיוק כמו heightAt — הרכב והשחקן עומדים על מה שמצויר.
import { col } from '../geo.js';
import { K } from '../materials.js';
import { PALM, FRONDS, PALM_DISCS, PALM_PROFILE, palmProfile, palmXZ, ringPts, palmResample } from '../../../shared/palm.js';

const DEG = Math.PI / 180;
const C = {
  deep: col('#7FA79A'), under: col('#B9B58C'), wet: col('#C2A878'), sand: col('#EBD9B0'), sand2: col('#F2E4C2'), lawn: col('#7DAA4F'), lawn2: col('#7DAA4F'), pave: col('#D9CDB8'),
};
const SAND = [K.DIRT, 0, 3, 0], LAWN = [K.GRASS, 0, 3, 0];
// החתך מהים פנימה: [מרחק מהחוף, צבע בנקודה]
const PROF = PALM_PROFILE.map(([d]) => d);
const PC = [C.deep, C.wet, C.sand, C.sand2, C.sand2];

/** opt: { dy — הזזה אנכית, sink — שקיעה מתחת לכביש, roadW — חצי רוחב הרצועה השקועה } */
export function buildGround(g, opt) { for (const _ of groundSteps(g, opt)) void _; }
/** אותה בנייה בפרוסות (yield אחרי כל חלק) — לבנייה תוך כדי נסיעה */
export function* groundSteps(g, { dy = 0, sink = 0.3 } = {}) {
  const V = (s, l, y) => { const p = palmXZ(s, l); return [p[0], y + dy, p[1]]; };
  // מרובע שפונה למעלה עם צבע לכל קודקוד
  const quad = (a, b, c, d, ca, cb, cc, cd, par) => {
    const n = g.count;
    let q = [a, b, c, d], k = [ca, cb, cc, cd];
    const ux = c[0] - a[0], uz = c[2] - a[2], wx = d[0] - b[0], wz = d[2] - b[2];
    if (uz * wx - ux * wz < 0) { q = [a, d, c, b]; k = [ca, cd, cc, cb]; }
    g.quadAuto(q[0], q[1], q[2], q[3], k[0], par);
    const ord = [0, 1, 2, 0, 2, 3];
    for (let i = 0; i < 6; i++) { const w = k[ord[i]], o = (n + i) * 3; g.c[o] = w[0]; g.c[o + 1] = w[1]; g.c[o + 2] = w[2]; }
  };
  // חתך של צד אחד: [היסט מקו האמצע, גובה, צבע, חומר הפס שמתחיל כאן]
  const cross = (w, road) => {
    const o = PROF.map((d, i) => [w - d, palmProfile(d), PC[i], SAND]);
    o[o.length - 1][3] = LAWN;
    o[o.length - 1].lawn = 1;
    const ry = sink;
    if (road > 0 && ry > 0) { o.push([road + 0.4, PALM.Y, C.lawn2, LAWN], [road, PALM.Y - ry, C.lawn2, LAWN]); }
    o.push([0, PALM.Y - (road > 0 ? ry : 0), C.lawn2, LAWN]);
    return o;
  };
  const colAt = (p, start) => (p.lawn && start ? C.lawn : p[2]);
  // רצועה לאורך קו [s,l] עם כיוונים; side ±1
  // cs2 — חתך אחר (אותו מספר נקודות) מהנקודה i2 והלאה
  const strip = (pts, nrm, cs, side, cs2 = null, i2 = 1e9) => {
    for (let i = 0; i + 1 < pts.length; i++) {
      const S = i >= i2 ? cs2 : cs, E = i + 1 >= i2 ? cs2 : cs;
      const a = pts[i], b = pts[i + 1], na = nrm[i], nb = nrm[i + 1];
      for (let k = 0; k + 1 < cs.length; k++) {
        const p = S[k], q = S[k + 1], p2 = E[k], q2 = E[k + 1];
        const P = (c, n, m) => V(c[0] + n[0] * m[0] * side, c[1] + n[1] * m[0] * side, m[1]);
        quad(P(a, na, p), P(b, nb, p2), P(b, nb, q2), P(a, na, q), colAt(p, 1), colAt(p, 1), q[2], q[2], p[3]);
      }
    }
  };
  const normals = (pts) => pts.map((_, i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l]; });
  // כיפה בקצה (חצי עיגול), או עיגול שלם
  const fan = (c, a0, a1, n, cs) => {
    const pts = [], nr = [];
    for (let i = 0; i <= n; i++) { const a = a0 + ((a1 - a0) * i) / n; pts.push(c); nr.push([Math.cos(a), Math.sin(a)]); }
    strip(pts, nr, cs, 1);
  };
  const flat = (w) => cross(w, 0);
  // הגזע והצוואר
  const T = PALM.trunk, N = PALM.neck;
  { const pts = palmResample([[T.s0, 0], [T.s1, 0]], 44), nr = normals(pts), cs = cross(T.w, 12.2); strip(pts, nr, cs, 1); strip(pts, nr, cs, -1); fan([T.s0, 0], Math.PI / 2, 1.5 * Math.PI, 12, flat(T.w)); fan([T.s1, 0], -Math.PI / 2, Math.PI / 2, 10, flat(T.w)); }
  yield;
  { const pts = palmResample([[T.s1, 0], [N.s1, 0]], 60), nr = normals(pts), cs = cross(N.w, 0); strip(pts, nr, cs, 1); strip(pts, nr, cs, -1); }
  // הענפים — מתחילים מחוץ לכביש הגזע
  for (const fr of FRONDS) {
    const full = palmResample(fr.pts, 3), i0 = full.findIndex((p) => Math.abs(p[1]) > 13.5);
    // הכביש נגמר 10 מ' לפני הקצה: משם הרצועה השקועה חוזרת לגובה הרמה (החצר של וילת הקצה)
    const seg = full.slice(Math.max(0, i0)), pts = palmResample(seg, 20, 8.6), i2 = pts.length, e0 = seg[seg.length - 1], l0 = pts[i2 - 1], cs = cross(PALM.FW, 5.4);
    pts.push([l0[0] + (e0[0] - l0[0]) * 0.18, l0[1] + (e0[1] - l0[1]) * 0.18], e0);
    const nr = normals(pts), lift = cs.map((c, i) => (sink > 0 && i > PROF.length - 1 ? [c[0], PALM.Y, c[2], c[3]] : c));
    yield;
    strip(pts, nr, cs, 1, lift, i2);
    yield;
    strip(pts, nr, cs, -1, lift, i2);
    yield;
    const e = pts[pts.length - 1], m = nr[nr.length - 1], a = Math.atan2(m[1], m[0]);
    fan(e, a - Math.PI, a, 12, flat(PALM.FW));
    yield;
  }
  // הטבעת
  { const pts = ringPts(17), nr = pts.map((p) => [p[0] / PALM.R, p[1] / PALM.R]), cs = cross(PALM.RW, 8.6); for (let i = 0; i + 1 < pts.length; i += 16) { strip(pts.slice(i, i + 17), nr.slice(i, i + 17), cs, 1); strip(pts.slice(i, i + 17), nr.slice(i, i + 17), cs, -1); yield; } }
  for (const d of PALM_DISCS) { fan([d.s, d.l], 0, 2 * Math.PI, 26, flat(d.r)); yield; }
}
