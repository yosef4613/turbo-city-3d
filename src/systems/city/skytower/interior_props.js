// מגדל הרקיע מבפנים — ערכת הבנייה והחפצים (r4-gfx-inside2): הלובי, קומת התצפית ותא המעלית.
// כל הגאומטריה של קומה נכנסת לרשת אחת בחומר של הפנים (src/shared/interior_surf.js): סוג חומר לכל קודקוד, אור וצל מגע אפויים
// במפת תוכנית — מפה לכל קומה. אין אורות חיים. קוד טהור (יכול לרוץ ב-Worker): בלי DOM, בלי כתיבה לפרמטרים, והתוצאה — נתונים
// פשוטים בלבד (מערכים). הרשתות, הטקסטורות והחומרים נוצרים ב-interior_link.js, וציור השלטים — ב-interior_signs.js. הצירים: "מסגרת" (frame) — u קדימה, s ימינה כשמסתכלים לאורך u, ‏y למעלה.
import { Geo, col, hash1 } from '../geo.js';
import { offsetRing } from '../buildings.js';
import { SKY, toWorld, yOutline, wingLengths, tierY, wingDir } from './layout.js';
import { SURF, createBake, buildSorted } from '../../../shared/interior_surf.js';

export const DECK_TIER = 23;          // קומת התצפית — בתוך הנסיגה ה-23 (272 מ')
export const CORE_R = 3.6;            // רדיוס הליבה (המעליות)
export const CAB_H = 2.78, RING = 12; // גובה תא המעלית; המרחק בין טבעות הקומות שחולפות בנסיעה

const ringArea = (r) => { let s = 0; for (let i = 0; i < r.length; i++) { const a = r[i], b = r[(i + 1) % r.length]; s += a[0] * b[1] - b[0] * a[1]; } return s / 2; };

// ---------- התוכנית של קומה (מקומי: ראשית במרכז המגדל, צירים של העולם) ----------
export function makeFloor(kind, G0) {
  const [cx, cz] = toWorld(SKY.T[0], SKY.T[1]);
  const Ls = wingLengths();
  const L = kind === 'deck' ? Ls[DECK_TIER] : Ls[0];
  const y = kind === 'deck' ? G0 + 0.05 + tierY(DECK_TIER) + 0.3 : G0 + 0.2;
  const H = kind === 'deck' ? 5.4 : 10.5;
  // מקומי מ-(dv, ds) יחסית למרכז המגדל
  const P = (dv, ds) => { const w = toWorld(SKY.T[0] + dv, SKY.T[1] + ds); return [w[0] - cx, w[1] - cz]; };
  let outline = yOutline(L).map((p) => { const w = toWorld(p[0], p[1]); return [w[0] - cx, w[1] - cz]; });
  if (ringArea(outline) < 0) outline = outline.reverse();
  const glass = offsetRing(outline, -0.25), walk = offsetRing(outline, -0.6);
  // כיוון כנף i (מקומי של העולם) ונקודה לאורכה
  const wing = (i, u, side = 0) => { const [dv, ds] = wingDir(i); return P(dv * u - ds * side, ds * u + dv * side); };
  const wingYaw = (i) => { const a = wing(i, 1), o = P(0, 0); return Math.atan2(a[0] - o[0], -(a[1] - o[1])); };
  // הליבה: משושה, פאה ישרה פונה דרומה (אל הכניסה)
  const sDir = P(0, 1); const sl = Math.hypot(sDir[0], sDir[1]); const sx = sDir[0] / sl, sz = sDir[1] / sl;
  const core = [];
  for (let k = 0; k < 6; k++) { const a = Math.atan2(sz, sx) + Math.PI / 6 + (k * Math.PI) / 3; core.push([Math.cos(a) * CORE_R, Math.sin(a) * CORE_R]); }
  const ap = CORE_R * Math.cos(Math.PI / 6);
  const liftDoor = [sx * ap, sz * ap], liftOut = [sx * (ap + 1.6), sz * (ap + 1.6)], cab = [sx * (ap - 1.4), sz * (ap - 1.4)];
  const yawSouth = Math.atan2(sx, -sz), yawNorth = yawSouth + Math.PI;
  return { kind, cx, cz, y, H, L, P, outline, glass, walk, wing, wingYaw, core, ap, liftDoor, liftOut, cab, sx, sz, yawSouth, yawNorth,
    entry: P(0, 6.4), exitDoor: P(0, 7.3) };
}

const S = SURF, TAU = Math.PI * 2;
// הפלטה
const C = {
  ivory: '#E6DECF', sand: '#C9B894', dark: '#26302F', gold: '#C79A4B', brass: '#B58A45', walnut: '#5B3A24', ebony: '#3A2517', oak: '#A87C4F',
  teal: '#1F5560', wine: '#6B2333', caramel: '#A5652F', cream: '#E9DFC9', steel: '#B7BDC2', iron: '#2B2F33', white: '#F3EFE6', stone: '#8F8778', water: '#2C7C93',
};
const BANG = SKY.ang, BC = Math.cos(BANG), BS = Math.sin(BANG);
// המפה האפויה והמרצפות — בצירי הגוש (הרשת נוטה 3.2°), כך שקווי הרצפה מקבילים לכנף הצפונית
const toBake = (x, z) => [x * BC - z * BS, x * BS + z * BC];

// BufferGeometry → מערכים בלבד: שם → [מערך, גודל, מנורמל]
function geoData(g) { const o = {}; for (const k of Object.keys(g.attributes)) { const a = g.attributes[k]; o[k] = [a.array, a.itemSize, a.normalized]; } return o; }

function createKit() {
  const G = new Geo(32768), gl = new Geo(1024);
  const segs = [], signs = [], actions = [], spots = [], lamps = [], shades = [], walls = [], days = [];
  const cells = []; // השלטים: [רוחב, גובה, שם הציור, …ערכים] — הציור עצמו ב-interior_signs.js
  const cell = (w, h, name, ...args) => cells.push([w, h, name, ...args]) - 1;
  const memo = new Map();
  const cc = (c) => { if (typeof c !== 'string') return c; let v = memo.get(c); if (!v) memo.set(c, v = col(c)); return v; };
  // פאה: ארבע נקודות, נורמל רצוי (הסדר מתוקן לפיו), מידות לשפה המעוגלת (0 — בלי; שלילי — משטח של חדר)
  function face(g, a, b, c, d, n, clr, kind, w = 0, h = 0, dir = 0) {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2];
    const flip = (uy * vz - uz * vy) * n[0] + (uz * vx - ux * vz) * n[1] + (ux * vy - uy * vx) * n[2] < 0;
    const A = Math.abs(w), H = Math.abs(h), par = [kind, w, h, dir];
    if (flip) g.quad(a, d, c, b, n, clr, [0, 0], [0, H], [A, H], [A, 0], par); else g.quad(a, b, c, d, n, clr, [0, 0], [A, 0], [A, H], [0, H], par);
  }
  // פאה עם נורמל לכל קודקוד (משטח עגול)
  function faceN(a, b, c, d, na, nb, nc, nd, cl, kind, uv = null, w = 0, h = 0) {
    const ux = c[0] - a[0], uy = c[1] - a[1], uz = c[2] - a[2], vx = d[0] - b[0], vy = d[1] - b[1], vz = d[2] - b[2];
    const m0 = na[0] + nb[0] + nc[0] + nd[0], m1 = na[1] + nb[1] + nc[1] + nd[1], m2 = na[2] + nb[2] + nc[2] + nd[2];
    const flip = (uy * vz - uz * vy) * m0 + (uz * vx - ux * vz) * m1 + (ux * vy - uy * vx) * m2 < 0;
    const P = [a, b, c, d], N = [na, nb, nc, nd], o = flip ? [0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3];
    for (const i of o) { const p = P[i], n = N[i]; G.v(p[0], p[1], p[2], n[0], n[1], n[2], cl[0], cl[1], cl[2], uv ? uv[i][0] : 0, uv ? uv[i][1] : 0, kind, w, h, 0); }
  }
  // תיבה כללית: מרכז וחצאי־צירים (X, Y, Z ימניים)
  function obox(c, X, Y, Z, clr, kind, skipBottom = false, g = G) {
    const ax = [X, Y, Z], len = ax.map((v) => Math.hypot(v[0], v[1], v[2]));
    for (let k = 0; k < 3; k++) for (const sg of [1, -1]) {
      if (skipBottom && k === 1 && sg < 0) continue;
      const N = ax[k], U = ax[(k + 1) % 3], V = ax[(k + 2) % 3], lu = len[(k + 1) % 3] * 2, lv = len[(k + 2) % 3] * 2;
      const o = [c[0] + N[0] * sg, c[1] + N[1] * sg, c[2] + N[2] * sg], n = [N[0] * sg / len[k], N[1] * sg / len[k], N[2] * sg / len[k]];
      const q = (i, j) => [o[0] + U[0] * i + V[0] * j, o[1] + U[1] * i + V[1] * j, o[2] + U[2] * i + V[2] * j];
      // כיוון הסיבים — לאורך הצלע הארוכה
      const L = lu > lv ? U : V, dir = Math.abs(n[1]) > 0.6 ? (Math.abs(L[2]) > Math.abs(L[0]) ? 1 : 0) : (Math.abs(L[1]) > Math.hypot(L[0], L[2]) ? 1 : 0);
      // aFac: ‏v של הפאה — למעלה, כדי שהצל בתחתית יישב נכון
      if (Math.abs(V[1]) >= Math.abs(U[1])) face(g, q(-1, -1), q(1, -1), q(1, 1), q(-1, 1), n, clr, kind, Math.max(0.011, lu), Math.max(0.011, lv), dir);
      else face(g, q(-1, -1), q(-1, 1), q(1, 1), q(1, -1), n, clr, kind, Math.max(0.011, lv), Math.max(0.011, lu), dir);
    }
  }
  // צינור/חרוט בין שתי נקודות
  function tube(a, b, r0, r1, seg, clr, kind, caps = true) {
    const cl = cc(clr), d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], L = Math.hypot(d[0], d[1], d[2]) || 1; d[0] /= L; d[1] /= L; d[2] /= L;
    const up = Math.abs(d[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
    let u = [d[1] * up[2] - d[2] * up[1], d[2] * up[0] - d[0] * up[2], d[0] * up[1] - d[1] * up[0]]; const ul = Math.hypot(u[0], u[1], u[2]); u = [u[0] / ul, u[1] / ul, u[2] / ul];
    const w = [d[1] * u[2] - d[2] * u[1], d[2] * u[0] - d[0] * u[2], d[0] * u[1] - d[1] * u[0]];
    const nn = (t) => { const c = Math.cos(t), s = Math.sin(t); return [u[0] * c + w[0] * s, u[1] * c + w[1] * s, u[2] * c + w[2] * s]; }, at = (p, n, r) => [p[0] + n[0] * r, p[1] + n[1] * r, p[2] + n[2] * r];
    let n0 = nn(0);
    for (let k = 1; k <= seg; k++) {
      const n1 = nn((k / seg) * TAU), A0 = at(a, n0, r0), A1 = at(a, n1, r0), B0 = at(b, n0, r1), B1 = at(b, n1, r1);
      faceN(A0, A1, B1, B0, n0, n1, n1, n0, cl, kind);
      if (caps) { if (r1 > 0.001) triN(b, B0, B1, d, cl, kind); if (r0 > 0.001) triN(a, A0, A1, [-d[0], -d[1], -d[2]], cl, kind); }
      n0 = n1;
    }
  }
  function triN(a, b, c, n, clr, kind, g = G) {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    const flip = (uy * vz - uz * vy) * n[0] + (uz * vx - ux * vz) * n[1] + (ux * vy - uy * vx) * n[2] < 0;
    g.tri(a, flip ? c : b, flip ? b : c, n, clr, [0, 0], [0, 0], [0, 0], [kind, 0, 0, 0]);
  }
  // מצולע אופקי (נקודות [x,z], כוכבי סביב המרכז)
  function poly(pts, y, clr, kind, up = true, ctr = null) {
    const cl = cc(clr), n = [0, up ? 1 : -1, 0]; let cx = 0, cz = 0; if (ctr) [cx, cz] = ctr; else { for (const p of pts) { cx += p[0]; cz += p[1]; } cx /= pts.length; cz /= pts.length; }
    for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; triN([cx, y, cz], [a[0], y, a[1]], [b[0], y, b[1]], n, cl, kind); }
  }
  // פס בין שתי טבעות (אותו מספר נקודות)
  function band(A, B, y, clr, kind, up = true) { const cl = cc(clr), n = [0, up ? 1 : -1, 0]; for (let i = 0; i < A.length; i++) { const j = (i + 1) % A.length; face(G, [A[i][0], y, A[i][1]], [A[j][0], y, A[j][1]], [B[j][0], y, B[j][1]], [B[i][0], y, B[i][1]], n, cl, kind); } }
  // קיר אנכי לאורך טבעת. out — הנורמל החוצה מהמרכז
  function skin(R, y, h, clr, kind, out = true, ctr = [0, 0]) { const cl = cc(clr); for (let i = 0; i < R.length; i++) { const a = R[i], b = R[(i + 1) % R.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; let nx = (b[1] - a[1]) / l, nz = -(b[0] - a[0]) / l; if ((nx * ((a[0] + b[0]) / 2 - ctr[0]) + nz * ((a[1] + b[1]) / 2 - ctr[1]) < 0) === out) { nx = -nx; nz = -nz; } face(G, [a[0], y, a[1]], [b[0], y, b[1]], [b[0], y + h, b[1]], [a[0], y + h, a[1]], [nx, 0, nz], cl, kind); } }

  function frame(ox, oz, ang) {
    const c = Math.cos(ang), s = Math.sin(ang);
    const pt = (u, v) => [ox + u * c - v * s, oz + u * s + v * c], p3 = (u, y, v) => [ox + u * c - v * s, y, oz + u * s + v * c];
    const yawOf = (du, dv) => Math.atan2(du * c - dv * s, -(du * s + dv * c));
    const shade = (u, v, hu, hv, y, h, rot, k) => { if (y > 1.1 || h < 0.05 || Math.max(hu, hv) < 0.05) return; const p = pt(u, v); shades.push([p[0], p[1], hu, hv, ang + (rot || 0), (k || 0.82) * (1 - y / 1.2) * Math.min(1, 0.35 + h * 1.2)]); };
    const f = {
      ang, pt, p3, yawOf,
      sub: (u, v, rot = 0) => { const p = pt(u, v); return frame(p[0], p[1], ang + rot); },
      // תיבה: מרכז (u, v), תחתית y, מידות du×dv×h
      box(u, y, v, du, dv, h, clr, kind = S.paint, o = {}) {
        const a = ang + (o.rot || 0), ca = Math.cos(a), sa = Math.sin(a), p = pt(u, v), t = o.tilt || 0, ct = Math.cos(t), st = Math.sin(t);
        // tilt — הטיה סביב הציר v: הראש נוטה לכיוון ‎+u
        const X = [ca * ct * du / 2, -st * du / 2, sa * ct * du / 2], Y = [ca * st * h / 2, ct * h / 2, sa * st * h / 2], Z = [-sa * dv / 2, 0, ca * dv / 2];
        obox([p[0], y + h / 2, p[1]], X, Y, Z, cc(clr), kind, !(o.bottom || y > 1.2 || t));
        if (!o.noAO && kind !== S.glow) shade(u, v, du / 2, dv / 2, y, h, o.rot);
        if (o.solid) f.solid(u, v, du, dv, o.rot);
      },
      glass(u, y, v, du, dv, h, clr = '#BFE0EA', o = {}) { const a = ang + (o.rot || 0), ca = Math.cos(a), sa = Math.sin(a), p = pt(u, v); obox([p[0], y + h / 2, p[1]], [ca * du / 2, 0, sa * du / 2], [0, h / 2, 0], [-sa * dv / 2, 0, ca * dv / 2], cc(clr), 0, false, gl); },
      // גוף סיבוב: פרופיל [[r, y, צבע?, סוג?]…]
      lathe(u, y, v, prof, seg, clr, kind = S.paint, o = {}) {
        const q = pt(u, v), base = cc(clr), a0 = o.a0 || 0, a1 = o.a1 == null ? TAU : o.a1;
        for (let i = 0; i + 1 < prof.length; i++) {
          const [r0, h0, c0, k0] = prof[i], [r1, h1] = prof[i + 1], cl = c0 ? cc(c0) : base, kd = k0 == null ? kind : k0, dr = r1 - r0, dh = h1 - h0, l = Math.hypot(dr, dh) || 1, nr = dh / l, ny = -dr / l;
          for (let k = 0; k < seg; k++) {
            const t0 = ang + a0 + ((a1 - a0) * k) / seg, t1 = ang + a0 + ((a1 - a0) * (k + 1)) / seg, C0 = Math.cos(t0), S0 = Math.sin(t0), C1 = Math.cos(t1), S1 = Math.sin(t1);
            const n0 = [C0 * nr, ny, S0 * nr], n1 = [C1 * nr, ny, S1 * nr], A = [q[0] + C0 * r0, y + h0, q[1] + S0 * r0], B = [q[0] + C1 * r0, y + h0, q[1] + S1 * r0], Cc = [q[0] + C1 * r1, y + h1, q[1] + S1 * r1], D = [q[0] + C0 * r1, y + h1, q[1] + S0 * r1];
            if (r0 < 1e-4) triN(A, Cc, D, [(n0[0] + n1[0]) / 2, ny, (n0[2] + n1[2]) / 2], cl, kd); else if (r1 < 1e-4) triN(A, B, D, [(n0[0] + n1[0]) / 2, ny, (n0[2] + n1[2]) / 2], cl, kd);
            else faceN(A, B, Cc, D, n0, n1, n1, n0, cl, kd);
          }
        }
        if (!o.noAO && y < 0.6 && prof[0][0] > 0.05) shade(u, v, prof[0][0] * 0.8, prof[0][0] * 0.8, y, 0.5, 0);
        if (o.solid) f.solid(u, v, o.solid * 2, o.solid * 2);
      },
      // קטע של טבעת מלאה (דלפק מעוגל, גב כורסה, חישוק): רדיוסים r0<r1, זוויות a0..a1 (0 = ‎+u)
      arc(u, y, v, r0, r1, a0, a1, h, seg, clr, kind = S.paint, o = {}) {
        const q = pt(u, v), cl = cc(clr), full = a1 - a0 > TAU - 0.01, Lo = (a1 - a0) * r1, Li = (a1 - a0) * r0, w = o.edge === false ? 0 : 1;
        const P = (r, t, yy) => [q[0] + Math.cos(ang + t) * r, yy, q[1] + Math.sin(ang + t) * r];
        for (let k = 0; k < seg; k++) {
          const t0 = a0 + ((a1 - a0) * k) / seg, t1 = a0 + ((a1 - a0) * (k + 1)) / seg, n0 = [Math.cos(ang + t0), 0, Math.sin(ang + t0)], n1 = [Math.cos(ang + t1), 0, Math.sin(ang + t1)], m0 = [-n0[0], 0, -n0[2]], m1 = [-n1[0], 0, -n1[2]];
          const uo = [(k / seg) * Lo + 0.05, ((k + 1) / seg) * Lo + 0.05], ui = [(k / seg) * Li + 0.05, ((k + 1) / seg) * Li + 0.05];
          faceN(P(r1, t0, y), P(r1, t1, y), P(r1, t1, y + h), P(r1, t0, y + h), n0, n1, n1, n0, cl, kind, [[uo[0], 0], [uo[1], 0], [uo[1], h], [uo[0], h]], w * (Lo + 0.1), h);
          if (!o.noInner) faceN(P(r0, t0, y), P(r0, t1, y), P(r0, t1, y + h), P(r0, t0, y + h), m0, m1, m1, m0, cl, kind, [[ui[0], 0], [ui[1], 0], [ui[1], h], [ui[0], h]], w * (Li + 0.1), h);
          face(G, P(r0, t0, y + h), P(r1, t0, y + h), P(r1, t1, y + h), P(r0, t1, y + h), [0, 1, 0], o.topC ? cc(o.topC) : cl, o.topK == null ? kind : o.topK);
          if (o.bottom) face(G, P(r0, t0, y), P(r1, t0, y), P(r1, t1, y), P(r0, t1, y), [0, -1, 0], cl, kind);
        }
        if (!full) for (const [t, sg] of [[a0, -1], [a1, 1]]) face(G, P(r0, t, y), P(r1, t, y), P(r1, t, y + h), P(r0, t, y + h), [-Math.sin(ang + t) * sg, 0, Math.cos(ang + t) * sg], cl, kind, r1 - r0, h);
        if (!o.noAO && kind !== S.glow && y < 0.5) { const n = full ? 1 : Math.max(2, Math.round(seg / 3)); if (full) shade(u, v, r1 * 0.8, r1 * 0.8, y, h, 0); else for (let k = 0; k < n; k++) { const t = a0 + ((a1 - a0) * (k + 0.5)) / n, r = (r0 + r1) / 2; shade(u + Math.cos(t) * r, v + Math.sin(t) * r, (r1 - r0) / 2, ((a1 - a0) * r) / n / 2, y, h, t, 0.6); } }
      },
      disc(u, y, v, r, seg, clr, kind = S.paint, up = true) { const q = pt(u, v), P = []; for (let k = 0; k < seg; k++) P.push([q[0] + Math.cos((k / seg) * TAU) * r, q[1] + Math.sin((k / seg) * TAU) * r]); poly(P, y, clr, kind, up, q); },
      tube: (u0, y0, v0, u1, y1, v1, r0, r1, seg, clr, kind = S.paint, caps = true) => tube(p3(u0, y0, v0), p3(u1, y1, v1), r0, r1, seg, clr, kind, caps),
      // משטח רצפה דק (שטיח, פס, מעוין)
      flat(u, y, v, du, dv, clr, kind, rot = 0) { const a = rot, ca = Math.cos(a), sa = Math.sin(a), q = (i, j) => pt(u + ca * i * du / 2 - sa * j * dv / 2, v + sa * i * du / 2 + ca * j * dv / 2); const A = q(-1, -1), B = q(1, -1), Cc = q(1, 1), D = q(-1, 1); face(G, [A[0], y, A[1]], [B[0], y, B[1]], [Cc[0], y, Cc[1]], [D[0], y, D[1]], [0, 1, 0], cc(clr), kind); },
      // חסימה להולך: קטע עבה לאורך הצלע הארוכה (מתאים גם לחפץ מסובב)
      solid(u, v, du, dv, rot = 0) { const t = Math.min(du, dv) / 2, l = Math.max(0, Math.max(du, dv) / 2 - t), a = rot + (dv > du ? Math.PI / 2 : 0), A = pt(u - Math.cos(a) * l, v - Math.sin(a) * l), B = pt(u + Math.cos(a) * l, v + Math.sin(a) * l); segs.push([A[0], A[1], B[0], B[1], t]); },
      sign(r, u, y, v, w, h, du, dv, tilt = 0) { const p = pt(u, v); signs.push({ r, x: p[0], z: p[1], y, w, h, yaw: yawOf(du, dv), tilt }); },
      lamp(u, v, o) { const p = pt(u, v); lamps.push([p[0], p[1], o]); },
      spot(kind, u, v, du, dv, o = {}) { const p = pt(u, v); spots.push({ kind, x: p[0], z: p[1], yaw: yawOf(du, dv), ...o }); },
      action(id, u, v, r, text, sub, o = {}) { const p = pt(u, v); actions.push({ id, x: p[0], z: p[1], r, text, sub, ...o }); },
    };
    return f;
  }
  return { G, gl, frame, face, poly, band, skin, tube, segs, cells, cell, signs, actions, spots, lamps, shades, walls, days, cc,
    // האפייה: outline — הזכוכית (מקומי), ceil
    bake(outline, cell) {
      const R = outline.map((p) => toBake(p[0], p[1])), xs = R.map((p) => p[0]), zs = R.map((p) => p[1]);
      const B = createBake({ x0: Math.min(...xs), z0: Math.min(...zs), x1: Math.max(...xs), z1: Math.max(...zs), floors: [0], cell, max: 480 });
      for (const [x, z, o] of lamps) { const p = toBake(x, z); B.lamp(p[0], p[1], o); }
      for (const [x, z, hu, hv, a, k] of shades) { const p = toBake(x, z); B.box(p[0], p[1], hu, hv, { yaw: -(a + BANG), k, soft: 0.3 }); }
      for (const [a, b, k] of walls) { const p = toBake(a[0], a[1]), q = toBake(b[0], b[1]); B.wall(p[0], p[1], q[0], q[1], { k }); }
      for (const [a, b, n, o] of days) { const p = toBake(a[0], a[1]), q = toBake(b[0], b[1]), m = toBake(n[0], n[1]); B.day(p[0], p[1], q[0], q[1], m[0], m[1], o); }
      const b = B.build(), im = b.tex.image; b.tex.dispose(); // רק הנתונים — הטקסטורה נוצרת בחיבור
      return { data: im.data, w: im.width, h: im.height, x0: b.x0, z0: b.z0, SX: b.SX, SZ: b.SZ, nf: b.nf, floors: b.floors };
    },
    build() { return { main: geoData(buildSorted(G)), glass: geoData(gl.build(true)), tris: (G.count + gl.count) / 3 }; },
  };
}

// ================= חפצים =================
const ball = (r, y0 = 0, n = 5, sq = 1) => Array.from({ length: n + 1 }, (_, i) => { const t = -Math.PI / 2 + (Math.PI * i) / n; return [Math.max(0, Math.cos(t) * r), y0 + r * sq + Math.sin(t) * r * sq]; });

function bench(f, u, v, rot, leather) {
  const b = f.sub(u, v, rot);
  b.box(0, 0.1, 0, 2.0, 0.46, 0.14, C.ebony, S.wood);
  for (const x of [-0.8, 0.8]) for (const z of [-0.2, 0.2]) b.box(x, 0, z, 0.05, 0.05, 0.12, C.gold, S.gold, { noAO: true });
  b.box(0, 0.235, 0, 2.14, 0.58, 0.03, C.gold, S.gold);
  for (const x of [-0.72, 0, 0.72]) { b.box(x, 0.26, 0, 0.7, 0.58, 0.17, leather, S.leather); b.box(x, 0.425, 0, 0.6, 0.48, 0.03, leather, S.leather); }
  b.solid(0, 0, 2.2, 0.6);
}
// כורסת "חבית": גב מעוגל, כרית, בסיס פליז
function tub(f, u, v, rot, clr, k = 1) {
  const b = f.sub(u, v, rot);
  b.lathe(0, 0, 0, [[0.3 * k, 0], [0.3 * k, 0.03], [0.05, 0.05], [0.05, 0.16]], 12, C.gold, S.gold);
  b.arc(0, 0.14, 0, 0.3 * k, 0.43 * k, 0.75, TAU - 0.75, 0.5, 12, clr, S.fabric, { bottom: true });
  b.arc(0, 0.62, 0, 0.29 * k, 0.44 * k, 1.5, TAU - 1.5, 0.14, 8, clr, S.fabric);
  b.lathe(0, 0.14, 0, [[0.3 * k, 0], [0.33 * k, 0.03], [0.33 * k, 0.26], [0.27 * k, 0.31], [0, 0.31]], 12, clr, S.fabric);
  b.solid(0, 0, 0.8 * k, 0.8 * k);
}
function sofa(f, u, v, rot, w, clr) { // מסתכל לכיוון ‎+u
  const b = f.sub(u, v, rot);
  b.box(0, 0.12, 0, 0.92, w, 0.18, clr, S.fabric); b.box(-0.36, 0.12, 0, 0.24, w, 0.72, clr, S.fabric, { tilt: -0.1 });
  for (const q of [-1, 1]) { b.box(0, 0.12, q * (w / 2 - 0.1), 0.94, 0.2, 0.48, clr, S.fabric); for (const x of [-0.36, 0.36]) b.box(x, 0, q * (w / 2 - 0.14), 0.05, 0.05, 0.13, C.gold, S.gold, { noAO: true }); }
  const n = Math.round((w - 0.4) / 0.75), cw = (w - 0.42) / n;
  for (let i = 0; i < n; i++) { const z = -w / 2 + 0.21 + cw * (i + 0.5); b.box(0.09, 0.3, z, 0.72, cw - 0.02, 0.16, clr, S.fabric); b.box(-0.2, 0.46, z, 0.16, cw - 0.04, 0.36, clr, S.fabric, { tilt: -0.18 }); }
  b.box(-0.06, 0.47, -w / 2 + 0.42, 0.13, 0.38, 0.36, C.gold, S.fabric, { tilt: -0.3, noAO: true }); b.box(-0.06, 0.47, w / 2 - 0.42, 0.13, 0.38, 0.36, C.cream, S.fabric, { tilt: -0.3, noAO: true });
  b.solid(0, 0, 0.95, w);
}
function roundTable(f, u, v, r, h, top = C.ivory) {
  f.lathe(u, 0, v, [[r * 0.6, 0], [r * 0.6, 0.02], [0.05, 0.06], [0.035, h * 0.5], [0.06, h - 0.05], [r * 0.4, h - 0.03]], 14, C.gold, S.gold);
  f.lathe(u, h - 0.03, v, [[r * 0.94, 0], [r, 0.015], [r, 0.035], [r * 0.97, 0.045], [0, 0.045]], 20, top, S.marble, { noAO: true });
  f.solid(u, v, r * 1.6, r * 1.6);
}
function cup(f, u, y, v, clr = C.white) { f.lathe(u, y, v, [[0.075, 0.004], [0.028, 0.012], [0.042, 0.07, '#3a2212', S.paint], [0, 0.055]], 6, clr, S.tile, { noAO: true }); }
// עץ בעציץ גדול: גזע מעוקל, צמרת מגושי עלים ועלים בודדים
function tree(K, f, u, v, h, seed, potC = C.dark) {
  f.lathe(u, 0, v, [[0.36, 0, C.gold, S.gold], [0.38, 0.06], [0.5, 0.62, C.gold, S.gold], [0.53, 0.7, C.gold, S.gold], [0.45, 0.68, '#3a2a1c', S.carpet], [0, 0.64]], 14, potC, S.marble);
  f.solid(u, v, 0.95, 0.95);
  const R = (i) => hash1(seed * 131 + i), top = h * 0.62;
  let pu = u, pv = v, py = 0.6;
  for (let i = 1; i <= 4; i++) { const nu = u + (R(i) - 0.5) * 0.22, nv = v + (R(i + 9) - 0.5) * 0.22, ny = 0.6 + ((top - 0.6) * i) / 4; f.tube(pu, py, pv, nu, ny, nv, 0.07 - i * 0.008, 0.062 - i * 0.008, 6, '#6b543c', S.wood, false); pu = nu; pv = nv; py = ny; }
  const blobs = [[0, 0.1, 0, 0.62], [0.42, -0.1, 0.2, 0.44], [-0.36, -0.05, 0.3, 0.42], [-0.05, 0.0, -0.44, 0.45], [0.05, 0.55, 0.02, 0.42]];
  const sc = (h - top) / 1.25, greens = ['#3F7A3A', '#4F8E42', '#2F6433', '#5B9A48'];
  blobs.forEach(([a, b, c, r], i) => {
    const bu = pu + a * sc, by = top + (b + 0.25) * sc, bv = pv + c * sc, rr = r * sc * 0.82;
    f.lathe(bu, by - rr * 0.8, bv, ball(rr, 0, 4, 0.8), 7, greens[i % 3], S.leaf, { noAO: true });
    if (i > 0) f.tube(pu, top * 0.92, pv, bu, by, bv, 0.03, 0.015, 4, '#6b543c', S.wood, false);
    for (let k = 0; k < 10; k++) {
      const t = R(i * 40 + k) * TAU, e = Math.asin(R(i * 40 + k + 20) * 1.7 - 0.7), d = [Math.cos(e) * Math.cos(t), Math.sin(e) * 0.85, Math.cos(e) * Math.sin(t)], L = 0.2 + R(k + i * 7) * 0.12, r0 = rr * 0.9;
      const p = [bu + d[0] * r0, by + d[1] * r0, bv + d[2] * r0], q = [p[0] + d[0] * L, p[1] + d[1] * L - 0.04, p[2] + d[2] * L], sd = [-Math.sin(t) * L * 0.34, (R(k + 3) - 0.5) * 0.12, Math.cos(t) * L * 0.34], m = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2 + 0.04, (p[2] + q[2]) / 2];
      const A = f.p3(p[0], p[1], p[2]), Q = f.p3(q[0], q[1], q[2]), M1 = f.p3(m[0] + sd[0], m[1] + sd[1], m[2] + sd[2]), M2 = f.p3(m[0] - sd[0], m[1] - sd[1], m[2] - sd[2]);
      const cl = K.cc(greens[(k + i) % 4]), nr = [0.2, 0.96, 0.15];
      K.face(K.G, A, M1, Q, M2, nr, cl, S.leaf); K.face(K.G, A, M1, Q, M2, [-0.2, -0.96, -0.15], cl, S.leaf);
    }
  });
}
// דקל פנימי נמוך
function palm(K, f, u, v, h, seed, potC = C.gold) {
  f.lathe(u, 0, v, [[0.26, 0], [0.34, 0.45], [0.36, 0.48], [0.31, 0.48], [0.3, 0.42, '#3a2a1c', S.carpet], [0, 0.44, '#3a2a1c', S.carpet]], 14, potC, S.gold);
  f.solid(u, v, 0.65, 0.65);
  f.tube(u, 0.4, v, u, h * 0.45, v, 0.05, 0.035, 6, '#7a6246', S.wood, false);
  for (let k = 0; k < 13; k++) {
    const t = k * 2.4 + seed, L = h * (0.42 + hash1(seed * 17 + k) * 0.16), e0 = 1.25 - (k / 13) * 0.75, cl = K.cc(['#4F8E42', '#3F7A3A', '#5B9A48'][k % 3]);
    let p = [u, h * 0.42, v], e = e0, w = 0.02;
    for (let i = 0; i < 4; i++) {
      const l = L / 4, n = [p[0] + Math.cos(t) * Math.cos(e) * l, p[1] + Math.sin(e) * l, p[2] + Math.sin(t) * Math.cos(e) * l], w1 = [0.1, 0.13, 0.09, 0.004][i], sx = -Math.sin(t), sz = Math.cos(t);
      const A = f.p3(p[0] + sx * w, p[1], p[2] + sz * w), B = f.p3(p[0] - sx * w, p[1], p[2] - sz * w), D = f.p3(n[0] - sx * w1, n[1], n[2] - sz * w1), E = f.p3(n[0] + sx * w1, n[1], n[2] + sz * w1);
      K.face(K.G, A, B, D, E, [0, 1, 0], cl, S.leaf); K.face(K.G, A, B, D, E, [0, -1, 0], cl, S.leaf);
      p = n; w = w1; e -= 0.5;
    }
  }
}
// נברשת: חישוקי פליז עם מוטות קריסטל מוארים, תלויה בכבלים
function chandelier(f, u, v, y, H, k = 1) {
  const tiers = [[1.5, 0, 22, 0.95], [1.08, 0.75, 16, 0.8], [0.66, 1.4, 10, 0.7]];
  for (const [r0, dy, n, len] of tiers) {
    const r = r0 * k, yy = y + dy * k;
    f.arc(u, yy, v, r - 0.035, r + 0.035, 0, TAU, 0.09, 18, C.gold, S.gold, { bottom: true, edge: false, noAO: true });
    f.arc(u, yy + 0.09, v, r - 0.015, r + 0.05, 0, TAU, 0.025, 18, '#FFE9BE', S.glow, { edge: false, noInner: true });
    for (let i = 0; i < n; i++) { const t = (i / n) * TAU, l = len * k * (0.55 + 0.45 * Math.abs(Math.sin(i * 2.6))); f.box(u + Math.cos(t) * r, yy - l, v + Math.sin(t) * r, 0.034, 0.034, l, i % 3 ? '#FFF3D8' : '#FFDC9A', S.glow, { rot: t }); }
    for (let i = 0; i < 3; i++) { const t = (i / 3) * TAU + dy; f.tube(u + Math.cos(t) * r, yy + 0.09, v + Math.sin(t) * r, u, y + 2.6 * k, v, 0.008, 0.008, 3, C.brass, S.gold, false); }
  }
  f.tube(u, y + 2.55 * k, v, u, H, v, 0.025, 0.025, 6, C.brass, S.gold, false);
  f.lathe(u, H - 0.14, v, [[0, 0], [0.22, 0.02], [0.3, 0.14]], 14, C.gold, S.gold);
}
function pendant(f, u, v, y, H, shade = C.gold) {
  f.tube(u, y + 0.3, v, u, H, v, 0.008, 0.008, 3, C.iron, S.metal, false);
  f.lathe(u, y, v, [[0.2, 0], [0.19, 0.06], [0.1, 0.2], [0.03, 0.26], [0.02, 0.34]], 14, shade, S.gold, { noAO: true });
  f.lathe(u, y - 0.015, v, [[0, 0], [0.12, 0], [0.17, 0.03]], 12, '#FFEBC4', S.glow, { noAO: true });
}
function column(f, u, v, H, base = C.ivory) {
  f.lathe(u, 0, v, [[0.5, 0, C.dark], [0.5, 0.3, C.gold, S.gold], [0.42, 0.37], [0.4, 2.94, C.gold, S.gold], [0.43, 2.96, C.gold, S.gold], [0.43, 3.05], [0.38, 3.07], [0.38, H - 0.62, C.gold, S.gold], [0.45, H - 0.5, C.gold, S.gold], [0.62, H]], 12, base, S.marble);
  f.solid(u, v, 0.86, 0.86);
}
// דגם מדורג של המגדל — מהתוכנית האמיתית (שלוש כנפיים, נסיגות בספירלה, ליבה וצריח)
function towerModel(K, F, cx, cz, y0, sv, sh, { step = 2, wall = '#8FB3CE', kind = S.rib, trim = C.gold, pts = 2 } = {}) {
  const Ls = wingLengths(), ring = (L, k = 1) => yOutline(L).filter((_, i) => { const m = i % 10; return m < 2 || m === 9 || (m - 1) % pts === 0; }).map((p) => { const w = F.P((p[0] - SKY.T[0]) * sh * k, (p[1] - SKY.T[1]) * sh * k); return [cx + w[0], cz + w[1]]; });
  for (let k = 0; k < SKY.tiers; k += step) {
    const R = ring(Ls[Math.min(26, k + step - 1)]), y = y0 + tierY(k) * sv, h = (tierY(Math.min(SKY.tiers, k + step)) - tierY(k)) * sv;
    K.skin(R, y, h - 0.012, wall, kind, true, [cx, cz]); K.skin(R, y + h - 0.012, 0.012, trim, S.gold, true, [cx, cz]); K.poly(R, y + h, C.white, S.paint, true, [cx, cz]);
  }
  const f = K.frame(cx, cz, 0); let y = y0 + SKY.Hb * sv;
  for (const [r, h] of SKY.core) { f.lathe(0, y, 0, [[r * sh, 0], [r * sh, h * sv - 0.015], [r * sh * 0.97, h * sv, trim, S.gold], [0, h * sv]], 12, wall, S.metal, { noAO: true }); y += h * sv; }
  f.lathe(0, y, 0, [[SKY.spire[0] * sh, 0], [SKY.spire[0] * sh * 0.45, SKY.spire[2] * sv * 0.4], [0.004, SKY.spire[2] * sv]], 8, C.steel, S.chrome, { noAO: true });
}
// מוצרים קטנים לחנות
function miniTower(f, u, y, v, h, clr) { f.lathe(u, y, v, [[0.055, 0, C.ebony], [0.05, 0.025], [0.036, h * 0.34], [0.026, h * 0.35], [0.018, h * 0.66], [0.01, h * 0.67], [0, h]], h > 0.6 ? 6 : 4, clr, S.gold, { noAO: true }); }
function mug(f, u, y, v, clr) { f.lathe(u, y, v, [[0.036, 0], [0.04, 0.095], [0.032, 0.09], [0, 0.03]], 6, clr, S.tile, { noAO: true }); f.box(u, y + 0.025, v + 0.05, 0.012, 0.025, 0.05, clr, S.tile, { noAO: true }); }
function capHat(f, u, y, v, clr, dir) { f.lathe(u, y, v, [[0.095, 0], [0.09, 0.05], [0.055, 0.1], [0, 0.115]], 7, clr, S.fabric, { noAO: true }); f.box(u + dir * 0.12, y, v, 0.12, 0.13, 0.012, clr, S.fabric, { noAO: true }); }
function globe(f, u, y, v) { f.lathe(u, y, v, [[0.06, 0], [0.05, 0.035]], 8, C.ebony, S.wood, { noAO: true }); f.lathe(u, y + 0.035, v, ball(0.055, 0, 4), 6, '#9FD0E4', S.glass, { noAO: true }); }

// ================= הליבה: עץ, פליז ודלתות מעלית =================
function coreFaces(K, F) { // מסגרת לכל פאה: u לאורך הפאה (ימינה למי שעומד מולה), s — החוצה
  const out = [];
  for (let k = 0; k < 6; k++) { const a = F.core[k], b = F.core[(k + 1) % 6], mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2, l = Math.hypot(mx, mz), nx = mx / l, nz = mz / l; const f = K.frame(mx, mz, Math.atan2(-nx, nz)); f.south = nx * F.sx + nz * F.sz; f.side = nx * -F.sz + nz * F.sx; out.push(f); }
  return out.sort((p, q) => q.south - p.south || p.side - q.side); // 0 — דרום (הדלת), 1,2 — דרום־מערב/מזרח, 3,4 — צפון־…, 5 — צפון
}
function liftPortal(f, real, display, deck) {
  const w = 0.75, h = 2.6, st = deck ? '#3A4046' : C.dark;
  for (const q of [-1, 1]) { f.box(q * (w + 0.17), 0, 0.05, 0.34, 0.26, h + 0.42, st, S.marble); f.box(q * (w + 0.015), 0, 0.06, 0.035, 0.28, h, C.gold, S.gold, { noAO: true }); f.box(q * (w + 0.35), 0, 0.05, 0.03, 0.28, h + 0.45, C.gold, S.gold, { noAO: true }); }
  f.box(0, h, 0.05, w * 2, 0.26, 0.42, st, S.marble, { bottom: true }); f.box(0, h - 0.02, 0.06, w * 2, 0.28, 0.035, C.gold, S.gold, { bottom: true }); f.box(0, h + 0.42, 0.05, w * 2 + 0.76, 0.3, 0.05, C.gold, S.gold);
  f.sign(display, 0, h + 0.06, 0.19, 0.86, 0.32, 0, 1);
  if (!real) { for (const q of [-1, 1]) { f.box(q * w / 2, 0.01, 0.03, w - 0.012, 0.04, h - 0.02, '#A98A55', S.metal); f.box(q * w / 2, 0.35, 0.052, w * 0.62, 0.008, h - 0.7, '#C9A968', S.metal, { noAO: true }); } f.box(0, 0, 0.05, 0.012, 0.012, h, C.ebony, S.paint, { noAO: true }); }
  f.box(0, 0.001, 0.16, w * 2, 0.34, 0.012, C.gold, S.metal, { noAO: true });
  f.box(w + 0.17, 1.02, 0.19, 0.12, 0.02, 0.24, C.gold, S.gold); for (const y of [1.09, 1.18]) f.lathe(w + 0.17, y, 0.2, [[0.022, 0], [0.022, 0.03], [0, 0.03]], 8, y > 1.1 ? '#FFC46A' : '#F3EFE6', S.glow, { noAO: true });
}
function coreShell(K, F, o) {
  const { H } = F, deck = F.kind === 'deck', faces = coreFaces(K, F), W = 3.6, wood = deck ? '#4A3020' : C.walnut;
  faces.forEach((f, i) => {
    const zi = -0.1, q = (u0, u1, y0, y1, out = true) => K.face(K.G, f.p3(u0, y0, out ? 0 : zi), f.p3(u1, y0, out ? 0 : zi), f.p3(u1, y1, out ? 0 : zi), f.p3(u0, y1, out ? 0 : zi), out ? [-Math.sin(f.ang), 0, Math.cos(f.ang)] : [Math.sin(f.ang), 0, -Math.cos(f.ang)], K.cc(out ? wood : '#5d6266'), out ? S.wood : S.concrete, out ? 0 : -(u1 - u0), out ? 0 : -(y1 - y0), out ? 1 : 0);
    const portal = o.portals.includes(i), op = i === 0;
    for (const out of [true, false]) if (op) { q(-W / 2, -0.75, 0, H, out); q(0.75, W / 2, 0, H, out); q(-0.75, 0.75, 2.6, H, out); } else q(-W / 2, W / 2, 0, H, out);
    // לוחות עץ, פס רצפה, רצועות פליז וסנפירים בחלק העליון
    if (!op) f.box(0, 0, 0.02, W, 0.06, 0.22, C.dark, S.marble); else for (const s of [-1, 1]) f.box(s * 1.47, 0, 0.02, 0.66, 0.06, 0.22, C.dark, S.marble);
    if (!portal) for (const u of [-1.2, 0, 1.2]) { f.box(u, 0.34, 0.02, 1.08, 0.04, 2.55, wood, S.wood, { noAO: true }); }
    f.box(0, 3.08, 0.03, W, 0.1, 0.07, C.gold, S.gold, { bottom: true, noAO: true });
    f.box(0, 3.15, 0.055, W, 0.05, 0.035, deck ? '#FFC98A' : '#FFE2AC', S.glow);
    const y1 = deck ? H - 0.02 : 6.1;
    for (let k = 0; k < 10; k++) f.box(-W / 2 + (k + 0.5) * (W / 10), 3.22, 0.05, 0.12, 0.1, y1 - 3.22, k % 2 ? wood : C.ebony, S.wood, { bottom: true, noAO: true });
    if (!deck) { f.box(0, 6.1, 0.03, W, 0.14, 0.09, C.gold, S.gold, { bottom: true, noAO: true }); for (const u of [-1.2, 0, 1.2]) f.box(u, 6.3, 0.02, 1.1, 0.05, 3.7, C.ivory, S.marble, { noAO: true }); f.box(0, 10.1, 0.04, W, 0.16, 0.08, C.gold, S.gold, { bottom: true, noAO: true }); }
    // עמוד פליז בפינה, ומנורת קיר
    f.box(-W / 2, 0, 0, 0.12, 0.12, H, C.gold, S.gold, { rot: Math.PI / 6, noAO: true });
    if (portal) { liftPortal(f, op, op ? o.display : o.display2, deck); for (const s of [-1, 1]) { f.box(s * 1.47, 1.35, 0.05, 0.1, 0.08, 1.0, C.gold, S.gold, { bottom: true }); f.box(s * 1.47, 1.42, 0.1, 0.055, 0.05, 0.86, '#FFE7B8', S.glow); } }
    const a = f.pt(-W / 2, 0), b = f.pt(W / 2, 0); K.walls.push([a, b, 0.4]);
    for (const s of [-1, 1]) f.lamp(s * 1.45, 0.35, { w: 0.14, d: 0.14, h: 2.1, I: deck ? 0.22 : 0.3, r: 3.2, shape: false });
  });
  return faces;
}

// ================= המעטפת המשותפת: רצפה, תקרה, זכוכית =================
function shell(K, F) {
  const { H, glass } = F, deck = F.kind === 'deck', o1 = offsetRing;
  // הרצפה: אבן/עץ, רצועה כהה לאורך הזכוכית, ושני קווי פליז
  K.poly(glass, 0, deck ? '#6E4A30' : C.ivory, deck ? S.planks : S.marble, true, [0, 0]);
  const r = deck ? [0, 1.25] : [1.55, 2.25];
  K.band(o1(glass, -r[0]), o1(glass, -r[1]), 0.006, deck ? '#3B4046' : C.dark, S.marble);
  for (const q of deck ? [r[1]] : r) K.band(o1(glass, -(q - 0.03)), o1(glass, -(q + 0.03)), 0.011, C.gold, S.gold);
  const cr = (d) => o1(F.core, d);
  K.band(cr(0.55), cr(0.95), 0.006, deck ? '#3B4046' : C.dark, S.marble); for (const d of [0.52, 0.95]) K.band(cr(d), cr(d + 0.05), 0.011, C.gold, S.gold);
  // התקרה
  K.poly(glass, H, deck ? '#2A2622' : '#EFE9DC', S.plaster, false, [0, 0]);
  if (deck) { K.band(o1(glass, -1.7), o1(glass, -2.6), H - 0.12, '#4A3222', S.planks, false); K.band(o1(glass, -1.66), o1(glass, -1.7), H - 0.1, '#FFC98A', S.glow, false); K.band(o1(glass, -2.6), o1(glass, -2.66), H - 0.1, '#FFC98A', S.glow, false); }
  else { K.band(o1(glass, -0.9), o1(glass, -1.8), H - 0.25, C.walnut, S.planks, false); K.band(o1(glass, -1.8), o1(glass, -1.98), H - 0.22, '#FFF0D2', S.glow, false); K.band(o1(glass, -3.4), o1(glass, -3.48), H - 0.04, C.gold, S.gold, false); }
  // הזכוכית: שמשות, עמודונים, קורות רוחב ואדן
  const g = K.gl, mul = deck ? '#3B4147' : '#8F949A', L0 = o1(glass, -0.12), L1 = o1(glass, -0.34);
  for (let i = 0; i < glass.length; i++) {
    const a = glass[i], b = glass[(i + 1) % glass.length], len = Math.hypot(b[0] - a[0], b[1] - a[1]), ang = Math.atan2(b[1] - a[1], b[0] - a[0]);
    K.face(g, [a[0], 0, a[1]], [b[0], 0, b[1]], [b[0], H, b[1]], [a[0], H, a[1]], [-Math.sin(ang), 0, Math.cos(ang)], K.cc('#BFD8E8'), 0);
    const f = K.frame(a[0], a[1], ang), n = Math.max(1, Math.round(len / 1.55));
    // לאן "פנימה" (המתאר נגד כיוון השעון)
    const m = f.pt(len / 2, 0.5), sg = Math.hypot(m[0], m[1]) < Math.hypot((a[0] + b[0]) / 2, (a[1] + b[1]) / 2) ? 1 : -1;
    for (let k = 0; k < n; k++) f.box((k / n) * len, 0, sg * 0.05, 0.06, 0.14, H, mul, S.metal, { noAO: true });
    for (const y of deck ? [4.7] : [3.4, 6.9]) f.box(len / 2, y, sg * 0.05, len, 0.12, 0.09, mul, S.metal, { bottom: true });
    f.box(len / 2, 0, sg * 0.13, len + 0.05, 0.24, 0.34, deck ? '#4A4F55' : C.dark, S.marble, { noAO: true }); f.box(len / 2, 0.34, sg * 0.13, len + 0.05, 0.28, 0.025, C.gold, S.gold, { noAO: true });
    if (len > 3) { const inw = [Math.cos(ang + Math.PI / 2) * sg, Math.sin(ang + Math.PI / 2) * sg]; K.days.push([a, b, inw, deck ? { depth: 3.4, I: 0.34, sun: 0 } : { depth: 3.6, I: 0.34, sun: 0 }]);
      // כתמי שמש בין העמודונים — רק בצד שמול השמש
      if (inw[1] < -0.2 || deck && inw[1] < 0.1) for (let k = 0; k + 1 < n; k += 2) { const p = f.pt(((k + 0.06) / n) * len, sg * 0.3), q = f.pt(((k + 1.94) / n) * len, sg * 0.3), fw = Math.cos(ang) * Math.cos(ang) > 0; void fw; K.days.push([p, q, inw, { depth: 1.7, I: 0.001, sun: 0.26, len: deck ? 2.2 : 3.4, sill: 0.1, skew: 0.3 }]); } }
  }
  void L0; void L1;
  // אור היום מהאף המעוגל של כל כנף
  for (let i = 0; i < 3; i++) { const a = F.wing(i, F.L[i] - 1.2, -6), b = F.wing(i, F.L[i] - 1.2, 6), t = F.wing(i, 0), u = F.wing(i, -1); K.days.push([a, b, [u[0] - t[0], u[1] - t[1]], { depth: 3.6, I: 0.5, sun: 0 }]); }
}
const wingFrame = (K, F, i) => { const a = F.wing(i, 1), o = F.wing(i, 0); return K.frame(o[0], o[1], Math.atan2(a[1] - o[1], a[0] - o[0])); };

// ================= הלובי =================
function buildLobby(F, K, TICKET) {
  const { cell } = K;
  const H = F.H, W = [0, 1, 2].map((i) => wingFrame(K, F, i));
  const T = (w, h, t, s, ...c) => cell(w, h, 'title', t, s, ...c);
  const disp = (t) => cell(192, 72, 'display', t);
  const faces = coreShell(K, F, { portals: [0, 1, 2, 5], display: disp('G ▲'), display2: disp('B ▼') });
  const cards = [0, 1, 2, 3, 4].map((k) => cell(132, 96, 'card', k));
  // לוחות מידע מוארים על שתי הפאות הנותרות
  const dir = cell(384, 448, 'directory');
  for (const f of [faces[3], faces[4]]) { f.box(0, 0.62, 0.05, 1.72, 0.08, 1.98, C.gold, S.gold, { bottom: true }); f.sign(dir, 0, 0.68, 0.1, 1.6, 1.86, 0, 1); f.lamp(0, 0.8, { w: 1.2, d: 0.2, h: 1.6, I: 0.3, r: 3, shape: false }); }
  faces[0].sign(T(768, 160, 'מגדל הרקיע', 'ברוכים הבאים'), 0, 3.24, 0.12, 3.4, 0.7, 0, 1);

  // ---- הכניסה: שטיח, דלתות מסגרת פליז, שערי כניסה ----
  const E = K.frame(0, 0, Math.atan2(F.sz, F.sx)); // u — דרומה
  E.flat(6.55, 0.012, 0, 1.3, 2.5, '#3A3F42', S.rubber); for (const v of [-1.27, 1.27]) E.flat(6.55, 0.014, v, 1.36, 0.05, C.gold, S.gold); for (const u of [5.89, 7.21]) E.flat(u, 0.014, 0, 0.05, 2.58, C.gold, S.gold);
  for (const sd of [-1, 1]) { // שתי דלתות זכוכית משני צדי הפינה הדרומית
    const f = E.sub(7.72, 0, sd * Math.PI / 3); // לאורך הזכוכית, מהפינה והלאה
    for (const u of [0.22, 1.5]) f.box(u, 0, 0, 0.09, 0.12, 2.7, C.gold, S.gold, { noAO: true }); f.box(0.86, 2.62, 0, 1.36, 0.12, 0.1, C.gold, S.gold, { bottom: true }); f.box(0.86, 0.02, 0, 1.2, 0.07, 0.22, C.gold, S.gold, { noAO: true });
    f.tube(1.3, 0.8, sd * 0.09, 1.3, 1.6, sd * 0.09, 0.018, 0.018, 6, C.gold, S.gold);
  }
  E.sign(cell(256, 96, 'exit'), 7.3, 2.75, 0, 0.8, 0.3, -1, 0);
  for (const v of [-2.05, -1.32, 1.32, 2.05]) {
    E.box(4.75, 0, v, 0.95, 0.17, 0.9, '#7F888E', S.metal); E.box(4.75, 0.9, v, 0.99, 0.2, 0.05, C.dark, S.marble); E.box(5.1, 0.951, v, 0.16, 0.12, 0.008, '#59E08A', S.glow); E.box(4.75, 0.42, v, 0.97, 0.18, 0.03, C.gold, S.gold, { noAO: true });
    E.solid(4.75, v, 0.95, 0.2);
  }
  for (const s of [-1, 1]) K.gl && E.glass(4.75, 0.3, s * 1.68, 0.03, 0.5, 0.7, '#9FE0EC');
  E.lamp(5.6, 0, { w: 0.5, d: 0.5, h: 3.2, I: 0.5, r: 5 });

  // ---- דוגמת הרצפה לאורך הכנפיים, מנורות, עמודים ----
  W.forEach((f, i) => {
    for (let u = 7.4; u < 29; u += 2.7) { if (i === 1 && u > 11 && u < 21) continue; if (i === 0 && u > 12 && u < 18) continue; if (i === 2 && (u > 17 && u < 24)) continue; f.flat(u, 0.007, 0, 1.25, 1.25, C.gold, S.gold, Math.PI / 4); f.flat(u, 0.01, 0, 1.13, 1.13, '#7B2F2A', S.marble, Math.PI / 4); f.flat(u, 0.013, 0, 0.5, 0.5, C.sand, S.marble, Math.PI / 4); }
    for (const v of [-2.6, 2.6]) f.flat(17.5, 0.008, v, 22, 0.07, C.gold, S.gold);
    for (let u = 7; u < 31; u += 4) for (const v of [-3.4, 3.4]) { const s = Math.abs(v); if (u > 28 && s > 3) continue; f.lamp(u, v, { w: 0.42, d: 0.42, h: 3.4, I: 0.36, r: 5.2 }); f.disc(u, H - 0.03, v, 0.24, 8, '#FFF4DC', S.glow, false);  }
    for (const v of [-5.45, 5.45]) { column(f, 8.6, v, H); column(f, 23.4, v, H); }
    for (const v of [-1, 1]) bench(f, 18, v * 5.1, 0, i === 1 ? C.wine : C.caramel);
  });

  // ---- כנף 2: קבלה, קיר מים, טרקלין ----
  {
    const f = W[2], a0 = Math.PI - 0.95, a1 = Math.PI + 0.95, cu = 13.6;
    f.arc(cu, 0, 0, 2.72, 3.22, a0, a1, 0.1, 16, C.gold, S.gold); f.arc(cu, 0.1, 0, 2.66, 3.3, a0, a1, 0.92, 18, C.walnut, S.wood);
    f.arc(cu, 1.02, 0, 2.5, 3.46, a0 - 0.04, a1 + 0.04, 0.07, 18, C.ivory, S.marble, { bottom: true }); f.arc(cu, 0.965, 0, 3.3, 3.34, a0, a1, 0.035, 18, '#FFDFA0', S.glow, { edge: false, noInner: true });
    for (let k = 0; k <= 26; k++) { const t = a0 + ((a1 - a0) * k) / 26; f.box(cu + Math.cos(t) * 3.32, 0.12, Math.sin(t) * 3.32, 0.04, 0.05, 0.83, k % 2 ? C.gold : C.ebony, k % 2 ? S.gold : S.wood, { rot: t, noAO: true }); }
    for (let k = 0; k < 7; k++) { const t0 = a0 + ((a1 - a0) * k) / 7, t1 = a0 + ((a1 - a0) * (k + 1)) / 7, A = f.pt(cu + Math.cos(t0) * 2.98, Math.sin(t0) * 2.98), B = f.pt(cu + Math.cos(t1) * 2.98, Math.sin(t1) * 2.98); K.segs.push([A[0], A[1], B[0], B[1], 0.42]); }
    // מסכים, פעמון, עלונים, פרחים
    for (const t of [Math.PI - 0.55, Math.PI, Math.PI + 0.55]) { const g = f.sub(cu + Math.cos(t) * 2.72, Math.sin(t) * 2.72, t); g.lathe(0, 1.09, 0, [[0.11, 0], [0.11, 0.012], [0.02, 0.02], [0.02, 0.14]], 10, C.steel, S.metal, { noAO: true }); g.box(0, 1.2, 0, 0.035, 0.56, 0.34, '#1b2024', S.metal, { tilt: 0.1 }); g.box(-0.021, 1.215, 0, 0.004, 0.52, 0.3, '#5FB4D8', S.glow, { tilt: 0.1 }); g.box(0.019, 1.33, 0, 0.004, 0.12, 0.07, C.gold, S.gold, { tilt: 0.1 }); }
    const on = (t, r = 3.08) => [cu + Math.cos(t) * r, Math.sin(t) * r];
    let p = on(Math.PI + 0.28); f.lathe(p[0], 1.09, p[1], [[0.07, 0], [0.07, 0.015], [0.062, 0.03], [0.045, 0.06], [0, 0.07]], 10, C.gold, S.gold, { noAO: true });
    p = on(Math.PI - 0.28); for (let k = 0; k < 3; k++) f.box(p[0] - 0.02, 1.09, p[1] + (k - 1) * 0.13, 0.1, 0.11, 0.16, ['#C8553D', '#F1C40F', '#2E86C1'][k], S.card, { tilt: 0.2, noAO: true });
    p = on(Math.PI + 0.8, 3.0); f.lathe(p[0], 1.09, p[1], [[0.07, 0], [0.12, 0.16], [0.06, 0.26], [0.075, 0.3]], 10, C.teal, S.tile, { noAO: true }); for (let k = 0; k < 9; k++) { const t = k * 2.4; f.tube(p[0], 1.36, p[1], p[0] + Math.cos(t) * 0.13, 1.6 + (k % 3) * 0.06, p[1] + Math.sin(t) * 0.13, 0.006, 0.004, 3, '#3F7A3A', S.leaf, false); f.lathe(p[0] + Math.cos(t) * 0.13, 1.58 + (k % 3) * 0.06, p[1] + Math.sin(t) * 0.13, ball(0.045, 0, 3), 5, ['#F3E3C3', '#E58F6B', '#F3C14B'][k % 3], S.leaf, { noAO: true }); }
    f.spot('worker', 11.9, 0, -1, 0, { role: 'staff' });
    f.action('desk', 8.9, 0, 2.4, 'דלפק כרטיסים ומודיעין', `כרטיס לתצפית ₪${TICKET}`);
    // קיר מים מאחורי הדלפק: אבן כהה, סילונים מוארים, מסגרת פליז ואגן
    const wu = 14.7, ww = 6.2, wh = 4.3;
    f.box(wu, 0, 0, 0.3, ww, wh, '#2E3B3D', S.stone, { solid: true });
    for (const v of [-ww / 2, ww / 2]) f.box(wu, 0, v, 0.42, 0.22, wh + 0.12, C.gold, S.gold); f.box(wu, wh, 0, 0.42, ww + 0.2, 0.14, C.gold, S.gold, { bottom: true });
    f.box(wu - 0.45, 0, 0, 0.6, ww - 0.2, 0.34, C.dark, S.marble); f.box(wu - 0.45, 0.34, 0, 0.5, ww - 0.32, 0.012, C.water, S.glass, { noAO: true }); f.solid(wu - 0.45, 0, 0.6, ww - 0.2);
    for (let k = 0; k < 30; k++) { const v = -ww / 2 + 0.35 + k * ((ww - 0.7) / 29), t = hash1(k * 7 + 3), on2 = Math.abs(v) < 2.05; f.box(wu - 0.165, 0.34, v, 0.02, 0.05 + t * 0.11, (on2 ? 2.35 : 3.75) + (on2 ? t * 0.18 : 0), t > 0.6 ? '#8FD2E2' : t > 0.3 ? '#4FA3BC' : '#2F7F99', t > 0.6 ? S.glow : S.glass, { noAO: true }); }
    f.box(wu - 0.2, wh - 0.1, 0, 0.1, ww - 0.4, 0.05, '#CFF3FF', S.glow); f.box(wu - 0.24, 0.35, 0, 0.05, ww - 0.4, 0.03, '#9FE6F5', S.glow);
    f.box(wu - 0.19, 2.93, 0, 0.08, 4.12, 1.06, C.gold, S.gold, { bottom: true }); f.sign(T(512, 128, 'כרטיסים · מודיעין', 'תצפית קומה 148'), wu - 0.24, 2.98, 0, 4.0, 0.96, -1, 0);
    f.lamp(wu - 0.9, 0, { w: 0.3, d: 5, h: 2.6, I: 0.3, r: 4, shape: false }); f.lamp(11.6, 0, { w: 1.6, d: 1.6, h: 3, I: 0.5, r: 5 });
    // מאחור: קיר עץ עם תבליט קו הרקיע בפליז
    f.box(wu + 0.17, 0.02, 0, 0.04, ww - 0.24, wh - 0.04, C.walnut, S.planks, { noAO: true });
    for (let k = 0; k < 22; k++) { const v = -2.6 + k * 0.248, h = 0.35 + hash1(k + 40) * 0.8 + (k === 11 ? 1.5 : 0); f.box(wu + 0.21, 1.1, v, 0.05, 0.19, h, k % 3 ? C.brass : C.gold, S.gold, { bottom: true, noAO: true }); } f.box(wu + 0.21, 1.05, 0, 0.07, 5.6, 0.05, C.gold, S.gold, { bottom: true, noAO: true });
    // קיוסקים לקנייה עצמית
    const kio = cell(192, 256, 'kiosk');
    for (const v of [-4.35, 4.35]) { f.box(11.4, 0, v, 0.34, 0.56, 1.0, C.dark, S.marble, { solid: true }); f.box(11.36, 0.98, v, 0.1, 0.56, 0.72, C.gold, S.gold, { tilt: 0.28 }); f.sign(kio, 11.285, 1.03, v, 0.48, 0.62, -1, 0, 0.28); f.box(11.2, 0.72, v, 0.06, 0.2, 0.05, '#59E08A', S.glow); }
    // הטרקלין: שטיח, ספות, כורסאות, שולחן, מנורת עמידה, נברשת
    f.flat(20.2, 0.016, 0, 6.6, 6.0, C.gold, S.gold); f.flat(20.2, 0.02, 0, 6.45, 5.85, C.teal, S.carpet); f.flat(20.2, 0.024, 0, 5.6, 5.0, C.sand, S.carpet); f.flat(20.2, 0.028, 0, 5.45, 4.85, '#2A6470', S.carpet); f.flat(20.2, 0.032, 0, 1.9, 1.9, C.sand, S.carpet, Math.PI / 4); f.flat(20.2, 0.036, 0, 1.6, 1.6, C.teal, S.carpet, Math.PI / 4);
    sofa(f, 20.2, -2.2, Math.PI / 2, 2.6, C.cream); sofa(f, 20.2, 2.2, -Math.PI / 2, 2.6, C.cream);
    for (const v of [-0.75, 0.75]) { tub(f, 17.75, v, 0, C.caramel); tub(f, 22.7, v, Math.PI, C.caramel); }
    f.box(20.2, 0.36, 0, 1.35, 0.8, 0.05, C.ivory, S.marble, { bottom: true, solid: true }); f.box(20.2, 0.12, 0, 1.2, 0.66, 0.02, C.walnut, S.wood); for (const u of [-0.6, 0.6]) for (const v of [-0.33, 0.33]) f.box(20.2 + u, 0, v, 0.04, 0.04, 0.36, C.gold, S.gold, { noAO: true }); f.box(20.2, 0.33, 0, 1.3, 0.74, 0.035, C.gold, S.gold, { bottom: true });
    f.box(19.95, 0.41, 0.12, 0.26, 0.19, 0.03, '#7a2b2b', S.card, { rot: 0.3, noAO: true }); f.box(19.96, 0.44, 0.11, 0.24, 0.17, 0.025, '#22485c', S.card, { rot: 0.1, noAO: true }); cup(f, 20.5, 0.41, -0.15); cup(f, 20.35, 0.41, 0.25); f.lathe(20.68, 0.41, 0.18, [[0.05, 0], [0.1, 0.05], [0.13, 0.06], [0.05, 0.02]], 10, C.gold, S.gold, { noAO: true });
    for (const v of [-2.75, 2.75]) { f.lathe(22.9, 0, v, [[0.17, 0], [0.17, 0.03], [0.015, 0.05], [0.015, 1.5]], 12, C.gold, S.gold); f.lathe(22.9, 1.45, v, [[0.24, 0], [0.16, 0.32]], 14, '#FFE3AE', S.glow, { noAO: true }); f.lamp(22.9, v, { w: 0.2, d: 0.2, h: 1.5, I: 0.4, r: 3.2 }); }
    chandelier(f, 20.2, 0, 4.9, H, 1.15); f.lamp(20.2, 0, { w: 2.6, d: 2.6, h: 4, I: 0.75, r: 8 });
    tree(K, f, 16.2, 5.3, 4.2, 3); tree(K, f, 16.2, -5.3, 3.9, 5); tree(K, f, 28.2, -3.2, 4.4, 7); tree(K, f, 28.2, 3.2, 4.0, 9); palm(K, f, 25.4, 0, 2.4, 2);
    f.spot('sit', 20.2, -2.05, 0, 1, { tag: 'bench' });
  }

  // ---- כנף 1: חנות המזכרות ----
  {
    const f = W[1];
    f.flat(16, 0.014, 0, 9.2, 10.4, C.gold, S.gold); f.flat(16, 0.018, 0, 9.05, 10.25, C.wine, S.carpet); f.flat(16, 0.022, 0, 8.2, 9.4, '#8A4650', S.carpet); f.flat(16, 0.026, 0, 8.05, 9.25, '#7A2C3C', S.carpet);
    // שער החנות
    for (const v of [-4.75, 4.75]) f.box(11.7, 0, v, 0.24, 0.24, 3.4, C.gold, S.gold, { solid: true }); f.box(11.7, 3.4, 0, 0.3, 9.8, 0.42, C.ebony, S.wood, { bottom: true }); f.box(11.7, 3.36, 0, 0.32, 9.8, 0.05, C.gold, S.gold, { bottom: true }); f.box(11.53, 3.48, 0, 0.02, 9.3, 0.03, '#FFE2AC', S.glow);
    f.sign(T(512, 128, 'חנות המזכרות', null, '#5A1A2E', '#FFF6E6'), 11.52, 3.46, 0, 2.2, 0.34, -1, 0);
    for (const v of [-3.2, -1.6, 0, 1.6, 3.2]) pendant(f, 12.9, v, 2.7, 3.6), f.lamp(12.9, v, { w: 0.24, d: 0.24, h: 2.6, I: 0.24, r: 3 });
    f.box(12.9, 3.55, 0, 0.08, 9.4, 0.06, C.iron, S.metal, { bottom: true }); for (const v of [-4.6, 4.6]) f.box(12.3, 3.5, v, 1.3, 0.06, 0.06, C.iron, S.metal, { bottom: true });
    const colors = ['#C8312B', '#1F5FD1', '#F5B700', '#2E9E6A', '#F3EFE6', '#1F5560', '#E07A3F'];
    // פריט על מדף: סוג לפי המדף
    const item = (u, y, v, kind, n, d) => {
      const c = colors[(n * 3 + kind) % 7];
      if (kind === 0) miniTower(f, u, y, v, 0.3 + (n % 3) * 0.05, ['#C79A4B', '#B7BDC2', '#8FB3CE'][n % 3]);
      else if (kind === 1) mug(f, u, y, v, c); else if (kind === 2) globe(f, u, y, v);
      else if (kind === 3) { f.box(u, y, v, 0.16, 0.13, 0.12, c, S.card, { noAO: true }); f.box(u, y + 0.002, v, 0.165, 0.03, 0.123, C.cream, S.fabric, { noAO: true }); }
      else if (kind === 4) capHat(f, u, y, v, c, -1); else f.sign(cards[n % 5], u, y, v, 0.2, 0.146, 0, d, 0.18);
    };
    for (const sd of [-1, 1]) {
      const v0 = sd * 3.6;
      f.box(16.5, 0, v0, 4.5, 0.62, 0.14, C.ebony, S.wood); f.box(16.5, 0.14, v0, 4.44, 0.04, 2.1, C.oak, S.wood, { noAO: true }); f.box(16.5, 2.2, v0, 4.56, 0.5, 0.05, C.gold, S.gold, { bottom: true });
      for (const u of [14.27, 15.76, 17.24, 18.73]) f.box(u, 0.14, v0, 0.05, 0.56, 2.06, C.ebony, S.wood, { noAO: true });
      [0.32, 0.8, 1.26, 1.7].forEach((y, r) => {
        f.box(16.5, y, v0, 4.46, 0.56, 0.03, C.oak, S.wood, { bottom: true }); f.box(16.5, y - 0.012, v0 - sd * 0.285, 4.46, 0.012, 0.045, '#FFE2AC', S.glow);
        const kd = [3, 4, 1, 0][r], dn = [0.27, 0.34, 0.2, 0.22][r];
        for (let k = 0, u = 14.45; u < 18.6; u += dn, k++) { if (Math.abs(u - 15.76) < 0.09 || Math.abs(u - 17.24) < 0.09) continue; const bay = u < 15.76 ? 0 : u < 17.24 ? 1 : 2; let q = kd; if (r === 2 && bay === 1) q = 2; if (r === 3 && bay === 1) q = 5; if (r === 1 && bay === 0 && sd > 0) q = 3; item(u, y + 0.032, v0 - sd * (q === 4 ? 0.16 : 0.13), q, k + r * 5 + (sd > 0 ? 3 : 0), -sd); }
      });
      for (let k = 0; k < 9; k++) f.sign(cards[(k + (sd > 0 ? 2 : 0)) % 5], 14.7 + k * 0.45, 1.35, v0 + sd * 0.03, 0.34, 0.25, 0, sd);
      f.solid(16.5, v0, 4.5, 0.7); f.lamp(16.5, sd * 2.9, { w: 4, d: 0.3, h: 2.4, I: 0.4, r: 3.4, shape: false });
      // מתקן גלויות מסתובב
      const s = f.sub(12.75, sd * 3.4, 0.4 * sd); s.lathe(0, 0, 0, [[0.26, 0], [0.26, 0.03], [0.02, 0.06], [0.02, 1.85], [0.05, 1.88], [0, 1.94]], 12, C.gold, S.gold);
      for (let q = 0; q < 4; q++) { const t = (q * Math.PI) / 2, cu = Math.cos(t), cv = Math.sin(t); s.box(cu * 0.13, 0.62, cv * 0.13, 0.012, 0.25, 1.18, C.iron, S.metal, { rot: t, noAO: true }); for (let r = 0; r < 6; r++) s.sign(cards[(q * 2 + r) % 5], cu * 0.145, 0.66 + r * 0.19, cv * 0.145, 0.23, 0.165, cu, cv, 0.08); }
      s.solid(0, 0, 0.5, 0.5);
    }
    // הדלפק: ויטרינה, קופה, שקיות
    f.box(14, 0, 0, 0.9, 3.0, 0.12, C.ebony, S.wood, { solid: true }); f.box(14, 0.12, 0, 0.94, 3.04, 0.5, C.walnut, S.wood, { noAO: true }); for (let k = 0; k < 12; k++) f.box(13.52, 0.14, -1.42 + k * 0.258, 0.03, 0.05, 0.46, C.gold, S.gold, { noAO: true });
    f.box(14, 0.62, 0, 0.94, 3.04, 0.02, C.cream, S.fabric, { noAO: true }); f.glass(14, 0.64, 0, 0.92, 3.02, 0.36); f.box(14, 1.0, 0, 0.98, 3.08, 0.035, C.gold, S.gold, { bottom: true }); f.box(14.1, 1.035, 0, 0.74, 3.02, 0.012, C.ivory, S.marble, { noAO: true });
    for (let k = 0; k < 13; k++) { const v = -1.32 + k * 0.22; if (k % 3 === 0) globe(f, 13.72, 0.64, v); else if (k % 3 === 1) miniTower(f, 13.72, 0.64, v, 0.28, C.gold); else f.box(13.72, 0.64, v, 0.1, 0.1, 0.06, colors[k % 7], S.leather, { noAO: true }); }
    f.box(14.15, 1.047, 0.9, 0.3, 0.36, 0.09, C.iron, S.paint); f.box(14.2, 1.12, 0.9, 0.04, 0.4, 0.28, '#1b2024', S.metal, { tilt: -0.3 }); f.box(14.03, 1.1, 0.52, 0.12, 0.08, 0.05, C.iron, S.paint); f.box(14.02, 1.151, 0.52, 0.06, 0.06, 0.004, '#8FE0B0', S.glow);
    for (let k = 0; k < 3; k++) { f.box(14.1, 1.047, -0.75 - k * 0.24, 0.12, 0.2, 0.27 - k * 0.03, ['#5A1A2E', '#F3EFE6', '#1F5560'][k], S.card, { rot: 0.15 * k }); f.box(14.035, 1.13, -0.75 - k * 0.24, 0.006, 0.08, 0.08, C.gold, S.gold, { rot: 0.15 * k, noAO: true }); }
    miniTower(f, 13.95, 1.047, -0.2, 0.62, C.gold); miniTower(f, 13.95, 1.047, 0.05, 0.48, '#B7BDC2');
    f.spot('worker', 15.2, 0, -1, 0, { role: 'staff' });
    f.action('shop', 12.6, 0, 2.2, 'חנות המזכרות', 'דגמים, גלויות, כובעים');
    // קיר התצוגה האחורי: כובעים, דגמים גדולים, שלט
    f.box(19.8, 0, 0, 0.16, 6.0, 3.9, C.ebony, S.planks, { solid: true }); f.box(19.7, 3.9, 0, 0.4, 6.2, 0.08, C.gold, S.gold, { bottom: true });
    f.sign(T(512, 128, 'מזכרות מהרקיע', 'דגמים · גלויות · כובעים', '#5A1A2E', '#FFF6E6'), 19.7, 2.92, 0, 3.4, 0.85, -1, 0);
    f.box(19.45, 0, 0, 0.56, 5.6, 0.5, C.walnut, S.wood); f.box(19.45, 0.5, 0, 0.6, 5.64, 0.03, C.gold, S.gold);
    for (let k = 0; k < 7; k++) { const v = -2.4 + k * 0.8; if (k % 2) for (const y of [1.5, 1.95, 2.4]) { f.box(19.66, y - 0.02, v, 0.16, 0.26, 0.02, C.gold, S.gold, { noAO: true }); capHat(f, 19.6, y, v, colors[(k + Math.round(y * 5)) % 7], -1); } else { f.box(19.7, 0.56, v, 0.03, 0.62, 2.1, '#6d4a30', S.wood, { noAO: true }); miniTower(f, 19.45, 0.53, v, 1.35, k === 2 || k === 4 ? C.gold : '#8FB3CE'); f.lathe(19.45, 0.53, v, [[0.16, 0], [0.16, 0.05], [0, 0.05]], 12, C.dark, S.marble, { noAO: true }); } }
    for (let k = 0; k < 6; k++) f.lathe(19.45, 0.53, -2 + k * 0.8, [[0.075, 0], [0.075, 0.24], [0.06, 0.26]], 8, colors[k], S.card, { noAO: true });
    f.lamp(19.1, 0, { w: 0.3, d: 5, h: 2.6, I: 0.55, r: 4, shape: false }); f.lamp(16, 0, { w: 0.8, d: 0.8, h: 3, I: 0.42, r: 5 });
    tree(K, f, 28.2, 0, 4.4, 11); tree(K, f, 24.8, 3.4, 3.8, 13); tree(K, f, 24.8, -3.4, 3.8, 15);
    tub(f, 22.3, -1.2, Math.PI * 0.25, C.teal); tub(f, 22.3, 1.2, -Math.PI * 0.25, C.teal); roundTable(f, 23.2, 0, 0.42, 0.5);
    chandelier(f, 23.4, 0, 5.4, H, 0.9); f.lamp(23.4, 0, { w: 2, d: 2, h: 4, I: 0.55, r: 7 });
  }

  // ---- כנף 0: התערוכה — הדגם באגם, לוחות, ויטרינות ----
  {
    const f = W[0], m = f.pt(15, 0);
    f.lathe(15, 0, 0, [[2.28, 0], [2.28, 0.34], [2.3, 0.35, C.gold, S.gold], [2.3, 0.39, C.gold, S.gold], [2.04, 0.39], [2.04, 0.2]], 28, C.dark, S.marble); f.disc(15, 0.29, 0, 2.06, 28, C.water, S.glass);
    f.arc(15, 0.3, 0, 1.52, 1.56, 0, TAU, 0.02, 28, '#BDF1FF', S.glow, { edge: false }); for (let k = 0; k < 14; k++) { const t = (k / 14) * TAU; f.tube(15 + Math.cos(t) * 1.82, 0.29, Math.sin(t) * 1.82, 15 + Math.cos(t) * 1.76, 0.29 + 0.34 + (k % 2) * 0.16, Math.sin(t) * 1.76, 0.012, 0.02, 4, '#DDF7FF', S.glow, false); }
    f.lathe(15, 0, 0, [[1.5, 0.28], [1.5, 0.62], [1.46, 0.66, C.gold, S.gold], [1.42, 0.68, '#9CB27A', S.leaf], [0, 0.68, '#9CB27A', S.leaf]], 28, C.ivory, S.marble, { noAO: true });
    for (let k = 0; k < 26; k++) { const t = k * 2.4, r = 1.02 + hash1(k) * 0.3, h = 0.08 + hash1(k + 9) * 0.16; f.box(15 + Math.cos(t) * r, 0.68, Math.sin(t) * r, 0.12, 0.1, h, ['#D8D2C4', '#B9C4CC', '#C9B894'][k % 3], S.paint, { rot: t, noAO: true }); }
    towerModel(K, F, m[0], m[1], 0.68, 0.0094, 0.027, { pts: 4 });
    f.solid(15, 0, 4.5, 4.5);
    f.lamp(15, 0, { w: 0.6, d: 0.6, h: 3.6, I: 0.6, r: 6 }); for (const v of [-2.9, 2.9]) f.lamp(15, v, { w: 0.2, d: 0.2, h: 3, I: 0.25, r: 4, shape: false });
    f.action('model', 12.4, 0, 2.4, 'דגם המגדל', '484 מטר · 27 נסיגות');
    f.spot('kid', 12.5, 1.7, 1, -0.4); f.spot('stand', 12.4, -2, 1, 0.5);
    [['484 מטר', 'הגובה עם הצריח'], ['27 נסיגות', 'בספירלה כלפי מעלה'], ['3 כנפיים', 'סביב ליבה אחת'], ['12 שניות', 'במעלית לקומה 148']].forEach(([a, b], k) => {
      const sd = k % 2 ? 1 : -1, u = 11.4 + Math.floor(k / 2) * 9.6, v = sd * 5.35;
      for (const q of [-0.8, 0.8]) f.box(u + q, 0, v, 0.07, 0.12, 0.62, C.gold, S.gold); f.box(u, 0, v, 1.9, 0.5, 0.05, C.dark, S.marble); f.box(u, 0.6, v + sd * 0.03, 1.94, 0.09, 2.22, C.gold, S.gold, { bottom: true, noAO: true }); f.solid(u, v, 1.9, 0.4);
      f.sign(cell(384, 448, 'fact', a, b, k), u, 0.66, v - sd * 0.03, 1.8, 2.1, 0, -sd);
      f.lamp(u, v - sd * 0.9, { w: 1.4, d: 0.2, h: 2, I: 0.32, r: 3, shape: false });
    });
    // לוחות הסבר משופעים ליד האגם
    const exp = cell(256, 160, 'explain');
    for (const v of [-2.35, 2.35]) { const q = f.sub(12.95, v, v > 0 ? -0.72 : 0.72); q.tube(0, 0, 0, 0, 0.92, 0, 0.03, 0.03, 8, C.gold, S.gold); q.lathe(0, 0, 0, [[0.2, 0], [0.2, 0.02], [0.03, 0.04]], 12, C.gold, S.gold); q.box(0.02, 0.78, 0, 0.03, 0.72, 0.46, C.ebony, S.wood, { tilt: 0.9 }); q.sign(exp, -0.17, 0.875, 0, 0.66, 0.41, -1, 0, 0.9); }
    // ויטרינות: קסדת בנייה, מנוף, פיסת זכוכית
    for (const [v, kd] of [[-2.7, 0], [2.7, 1]]) {
      f.box(20.9, 0, v, 0.8, 0.8, 0.86, C.walnut, S.wood, { solid: true }); f.box(20.9, 0, v, 0.84, 0.84, 0.08, C.dark, S.marble); f.box(20.9, 0.86, v, 0.84, 0.84, 0.03, C.gold, S.gold); f.glass(20.9, 0.89, v, 0.76, 0.76, 0.72); f.box(20.9, 1.61, v, 0.8, 0.8, 0.03, C.gold, S.gold, { bottom: true });
      f.lathe(20.9, 0.89, v, [[0.26, 0], [0.26, 0.03], [0, 0.03]], 16, C.cream, S.fabric, { noAO: true });
      if (kd === 0) { f.lathe(20.9, 0.93, v, [[0.2, 0], [0.2, 0.015], [0.155, 0.02], [0.15, 0.1], [0.1, 0.19], [0, 0.22]], 14, '#F5B700', S.carpaint, { noAO: true }); f.box(20.9, 1.13, v, 0.24, 0.03, 0.03, '#F5B700', S.carpaint, { noAO: true }); }
      else { const y = '#E8A93A'; f.box(20.9, 0.92, v, 0.16, 0.16, 0.03, C.iron, S.metal, { noAO: true }); f.box(20.9, 0.95, v, 0.04, 0.04, 0.5, y, S.paint, { noAO: true }); f.box(20.9, 1.41, v + 0.08, 0.03, 0.56, 0.03, y, S.paint, { bottom: true, noAO: true }); f.box(20.9, 1.37, v - 0.17, 0.05, 0.08, 0.06, C.iron, S.metal, { bottom: true, noAO: true }); f.tube(20.9, 1.42, v + 0.28, 20.9, 1.12, v + 0.28, 0.003, 0.003, 3, C.iron, S.metal, false); f.box(20.9, 1.07, v + 0.28, 0.05, 0.14, 0.04, C.steel, S.metal, { bottom: true, noAO: true }); f.box(20.9, 1.45, v, 0.02, 0.02, 0.09, y, S.paint, { noAO: true }); }
      f.lamp(20.9, v, { w: 0.3, d: 0.3, h: 2.2, I: 0.4, r: 3 });
    }
    chandelier(f, 24, 0, 5.0, H, 1.1); f.lamp(24, 0, { w: 2.4, d: 2.4, h: 4, I: 0.7, r: 8 });
    f.flat(24.6, 0.016, 0, 4.4, 4.4, C.gold, S.gold, Math.PI / 4); f.flat(24.6, 0.02, 0, 4.25, 4.25, '#7A2C3C', S.carpet, Math.PI / 4); f.flat(24.6, 0.024, 0, 3.4, 3.4, C.sand, S.carpet, Math.PI / 4); f.flat(24.6, 0.028, 0, 3.25, 3.25, '#6B2333', S.carpet, Math.PI / 4);
    ottoman(K, f, 24.6, 0, C.teal, 21);
    tree(K, f, 28.4, -3, 4.3, 17); tree(K, f, 28.4, 3, 4.1, 19);
    // מבקר שמסתובב סביב התערוכה
    const path = [[8, 4.1], [19, 4.1], [22.5, 4.2], [26.6, 0.2], [26.6, -0.2], [22.5, -4.2], [19, -4.1], [8, -4.1], [6.8, 0], [8, 4.1]].map(([u, v]) => f.pt(u, v));
    K.spots.push({ kind: 'route', x: path[0][0], z: path[0][1], yaw: 0, path });
  }
  { const p = F.P(2.75, 5.3); K.spots.push({ kind: 'worker', x: p[0], z: p[1], yaw: F.yawNorth + 0.5, role: 'guard' }); }
  K.actions.push({ id: 'exit', x: F.exitDoor[0], z: F.exitDoor[1], r: 1.8, text: 'לצאת לכיכר', sub: 'אגם המזרקות', exit: true });
}
// ספה עגולה עם דקל במרכז
function ottoman(K, f, u, v, clr, seed) {
  f.lathe(u, 0, v, [[0.98, 0], [0.98, 0.1], [1.04, 0.1, C.gold, S.gold], [1.04, 0.13, C.gold, S.gold]], 22, C.ebony, S.wood);
  f.lathe(u, 0.13, v, [[1.08, 0], [1.13, 0.05], [1.13, 0.24], [1.07, 0.31], [0.5, 0.33]], 22, clr, S.leather, { noAO: true });
  f.lathe(u, 0.44, v, [[0.55, 0], [0.5, 0.38], [0.45, 0.42], [0.38, 0.42]], 20, clr, S.leather, { noAO: true });
  f.lathe(u, 0.8, v, [[0.4, 0], [0.4, 0.1], [0.36, 0.1], [0.35, 0.05, '#3a2a1c', S.carpet], [0, 0.06, '#3a2a1c', S.carpet]], 18, C.gold, S.gold, { noAO: true });
  for (let k = 0; k < 11; k++) { const t = (k / 11) * TAU; f.box(u + Math.cos(t) * 0.8, 0.44, v + Math.sin(t) * 0.8, 0.56, 0.012, 0.022, C.ebony, S.leather, { rot: t, noAO: true }); }
  for (let k = 0; k < 14; k++) { // עלים
    const t = k * 2.4 + seed, L = 0.75 + hash1(seed + k) * 0.35, cl = K.cc(['#4F8E42', '#3F7A3A', '#5B9A48'][k % 3]); let p = [u, 0.84, v], e = 1.35 - (k / 14) * 0.6, w = 0.02;
    for (let i = 0; i < 3; i++) { const l = L / 3, n = [p[0] + Math.cos(t) * Math.cos(e) * l, p[1] + Math.sin(e) * l, p[2] + Math.sin(t) * Math.cos(e) * l], w1 = [0.07, 0.075, 0.003][i], sx = -Math.sin(t), sz = Math.cos(t), A = f.p3(p[0] + sx * w, p[1], p[2] + sz * w), B = f.p3(p[0] - sx * w, p[1], p[2] - sz * w), D = f.p3(n[0] - sx * w1, n[1], n[2] - sz * w1), E = f.p3(n[0] + sx * w1, n[1], n[2] + sz * w1); K.face(K.G, A, B, D, E, [0, 1, 0], cl, S.leaf); K.face(K.G, A, B, D, E, [0, -1, 0], cl, S.leaf); p = n; w = w1; e -= 0.45; }
  }
  f.solid(u, v, 2.2, 2.2);
}

// ================= קומת התצפית =================
function telescope(f, u, v) { // מסתכל לכיוון ‎+u
  f.lathe(u, 0, v, [[0.34, 0], [0.34, 0.05], [0.3, 0.07, C.gold, S.gold], [0.12, 0.12], [0.075, 0.3], [0.06, 0.95], [0.09, 1.02, C.gold, S.gold], [0.09, 1.06, C.gold, S.gold], [0, 1.07]], 16, C.iron, S.metal);
  f.box(u, 1.05, v, 0.12, 0.05, 0.13, C.gold, S.gold, { noAO: true }); for (const q of [-1, 1]) f.box(u, 1.1, v + q * 0.2, 0.1, 0.025, 0.28, C.gold, S.gold, { bottom: true }); f.box(u, 1.1, v, 0.1, 0.42, 0.03, C.gold, S.gold, { bottom: true });
  f.box(u - 0.02, 1.2, v, 0.34, 0.33, 0.2, '#365C66', S.carpaint, { bottom: true }); f.box(u - 0.02, 1.395, v, 0.26, 0.2, 0.05, '#365C66', S.carpaint);
  for (const q of [-0.085, 0.085]) { f.tube(u + 0.12, 1.31, v + q, u + 0.42, 1.31, v + q, 0.062, 0.075, 12, '#365C66', S.carpaint, false); f.tube(u + 0.4, 1.31, v + q, u + 0.45, 1.31, v + q, 0.083, 0.083, 12, C.gold, S.gold, false); f.tube(u + 0.43, 1.31, v + q, u + 0.435, 1.31, v + q, 0.01, 0.075, 12, '#6FB6CF', S.glass); f.tube(u - 0.17, 1.31, v + q, u - 0.27, 1.31, v + q, 0.04, 0.05, 10, C.iron, S.rubber); }
  f.box(u - 0.2, 1.21, v + 0.0, 0.02, 0.1, 0.06, C.gold, S.gold, { bottom: true, noAO: true }); for (const q of [-1, 1]) f.tube(u - 0.1, 1.26, v + q * 0.17, u - 0.3, 1.18, v + q * 0.27, 0.014, 0.018, 6, C.iron, S.rubber);
  f.solid(u, v, 0.6, 0.6);
}
function buildDeck(F, K, pois) {
  const { cell } = K;
  const H = F.H, W = [0, 1, 2].map((i) => wingFrame(K, F, i));
  const disp = (t) => cell(192, 72, 'display', t);
  const faces = coreShell(K, F, { portals: [0], display: disp('148 ▼') });
  faces[0].sign(cell(768, 160, 'title', 'קומת התצפית · 148', '272 מטר מעל הקרקע'), 0, 3.24, 0.12, 3.4, 0.7, 0, 1);
  // מעקה פליז מול הזכוכית: פס עליון, פס תחתון ועמודים
  const rr = offsetRing(F.glass, -0.45);
  for (let i = 0; i < rr.length; i++) { const a = rr[i], b = rr[(i + 1) % rr.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]), f = K.frame(a[0], a[1], Math.atan2(b[1] - a[1], b[0] - a[0])); f.tube(0, 1.03, 0, L, 1.03, 0, 0.035, 0.035, 6, C.gold, S.gold, false); f.tube(0, 0.6, 0, L, 0.6, 0, 0.014, 0.014, 5, C.brass, S.gold, false); const n = Math.max(1, Math.round(L / 1.6)); for (let k = 0; k < n; k++) { f.tube((k / n) * L, 0.02, 0, (k / n) * L, 1.0, 0, 0.018, 0.018, 4, C.brass, S.gold, false); } }
  // מצפן פליז ברצפה סביב הליבה
  W.forEach((f, i) => { const L = F.L[i]; for (const v of [-0.06, 0.06]) f.flat(5.6, 0.012, v * 12, 1.9, 0.035, C.gold, S.gold, v * 6); f.flat(4.9, 0.012, 0, 0.5, 0.5, C.gold, S.gold, Math.PI / 4); f.flat(4.9, 0.016, 0, 0.38, 0.38, '#3B4046', S.marble, Math.PI / 4); f.arc(0, 0.001, 0, 6.5, 6.55, -0.5, 0.5, 0.011, 10, C.gold, S.gold, { noAO: true, edge: false, noInner: true }); void L; });
  // תאורה נמוכה: נקודות אור בתקרה
  W.forEach((f, i) => { for (const u of [6.2, 9.4, 12]) for (const v of u > 11 ? [-1.6, 1.6] : [-4.2, 0, 4.2]) { if (u > F.L[i] - 1.6) continue; f.disc(u, H - 0.02, v, 0.09, 10, '#FFDDA6', S.glow, false); f.lamp(u, v, { w: 0.14, d: 0.14, h: 2.8, I: 0.34, r: 3.6 }); } });
  const CX = F.cx, CZ = F.cz, poi = (id) => pois.find((p) => p.id === id);
  for (let i = 0; i < 3; i++) {
    const f = W[i], L = F.L[i], yaw = F.wingYaw(i);
    telescope(f, L - 1.35, 0);
    f.action('scope' + i, L - 2.15, 0, 1.5, 'טלסקופ — מבט מוגדל', 'חצים — לכוון · F — לסיים', { yaw });
    // לוח כיוון משופע ליד המעקה: המקומות שבגזרה של הכנף, עם המרחק
    const list = [['port_gate', 'הנמל'], ['airport_terminal', 'שדה התעופה'], ['lighthouse', 'המגדלור'], ['mall', 'הקניון'], ['garage_turbo', 'המוסך של טורבו'], ['city_square', 'כיכר העיר'], ['hills_lookout', 'התצפית בגבעות'], ['twin_towers', 'מגדלי התאומים'], ['sail_hotel', 'מלון המפרש'], ['island_harbor', 'נמל הדייגים'], ['science_museum', 'מוזיאון המדע'], ['stadium', 'היכל התערוכות'], ['police_hq', 'מטה המשטרה'], ['mega_motors', 'מגה־מוטורס'], ['hospital', 'בית החולים'], ['player_home', 'הבית']];
    const mine = [];
    for (const [id, name] of list) { const q = poi(id); if (!q) continue; const a = Math.atan2(q.x - CX, -(q.z - CZ)), da = Math.atan2(Math.sin(a - yaw), Math.cos(a - yaw)); if (Math.abs(da) <= Math.PI / 3 + 1e-6) mine.push([name, Math.hypot(q.x - CX, q.z - CZ), da]); }
    mine.sort((a, b) => a[2] - b[2]);
    const lines = mine.slice(0, 5), ch = 96 + Math.max(3, lines.length) * 64;
    const r = cell(512, ch, 'views', lines);
    const hh = (ch / 512) * 1.25, sd = i === 1 ? -1 : 1, q = f.sub(L - 1.75, sd * 2.1, sd * 0.3), t = 0.75;
    for (const v of [-0.5, 0.5]) q.tube(0.12, 0, v, 0.12, 0.98, v, 0.03, 0.03, 8, C.gold, S.gold); q.box(0.12, 0, 0, 0.3, 1.2, 0.03, C.iron, S.metal);
    q.box(0.115, 0.72 + hh * 0.5 * (Math.cos(t) - 1) + 0.0, 0, 0.05, 1.34, hh + 0.09, C.ebony, S.wood, { tilt: t }); q.sign(r, 0.115 - Math.sin(t) * hh / 2 - 0.03 * Math.cos(t), 0.765 + 0.03 * Math.sin(t), 0, 1.25, hh, -1, 0, t); q.solid(0.12, 0, 0.3, 1.2);
    f.spot('stand', L - 2.0, -sd * 2.5, 1, -sd * 0.3);
    if (i !== 1) f.spot(i === 0 ? 'kid' : 'stand', L - 3.3, sd * 1.1, 1, 0.1);
    for (const v of [-1, 1]) bench(f, Math.min(L - 6, L * 0.55), v * 5.1, 0, C.caramel);
    for (const v of [-1, 1]) f.spot('sit', Math.min(L - 6, L * 0.55), v * 5.1, 0, v, { tag: 'bench' });
  }
  // ---- מפת העיר על הפאה הצפונית ----
  const mf = faces[5], mapR = cell(640, 640, 'map', CX, CZ);
  mf.box(0, 0.42, 0.05, 2.6, 0.1, 2.6, C.gold, S.gold, { bottom: true }); mf.sign(mapR, 0, 0.48, 0.11, 2.48, 2.48, 0, 1); mf.box(0, 3.2, 0.32, 1.9, 0.07, 0.06, C.gold, S.gold, { bottom: true }); mf.box(0, 3.19, 0.32, 1.8, 0.05, 0.012, '#FFE7B8', S.glow); for (const u of [-0.7, 0.7]) mf.tube(u, 3.22, 0.05, u, 3.22, 0.3, 0.012, 0.012, 5, C.gold, S.gold, false);
  mf.lamp(0, 0.5, { w: 1.8, d: 0.2, h: 2.4, I: 0.55, r: 3.4 }); mf.action('map', 0, 1.5, 1.8, 'מפת העיר', 'מה רואים מקומה 148');
  // ---- קפה הרקיע ----
  const nd = [-F.sx, -F.sz], ca = Math.atan2(nd[1], nd[0]) + Math.PI / 3, cn = [Math.cos(ca), Math.sin(ca)], c = K.frame(cn[0] * F.ap, cn[1] * F.ap, Math.atan2(-cn[0], cn[1])); // u לאורך הדלפק, s — אל האולם
  {
    c.box(0, 0, 1.4, 2.9, 0.74, 0.1, C.iron, S.metal); c.box(0, 0.1, 1.4, 3.0, 0.82, 0.92, C.walnut, S.wood, { solid: true }); for (let k = 0; k < 21; k++) c.box(-1.44 + k * 0.144, 0.13, 1.83, 0.075, 0.04, 0.84, k % 5 === 2 ? C.gold : C.ebony, k % 5 === 2 ? S.gold : S.wood, { noAO: true });
    c.box(0, 1.02, 1.42, 3.16, 0.98, 0.055, C.ivory, S.marble, { bottom: true }); c.box(0, 0.985, 1.86, 3.0, 0.02, 0.03, '#FFD089', S.glow);
    // מכונת קפה
    const mx = -0.95; c.box(mx, 1.08, 1.3, 0.72, 0.46, 0.05, C.iron, S.metal); c.box(mx, 1.12, 1.18, 0.7, 0.24, 0.36, C.steel, S.chrome); c.box(mx, 1.4, 1.3, 0.74, 0.48, 0.13, '#8A2A22', S.carpaint, { bottom: true }); c.box(mx, 1.53, 1.3, 0.7, 0.44, 0.02, C.steel, S.chrome); for (const q of [-0.18, 0.18]) { c.tube(mx + q, 1.4, 1.42, mx + q, 1.32, 1.42, 0.035, 0.03, 8, C.steel, S.chrome); c.tube(mx + q, 1.33, 1.44, mx + q, 1.31, 1.6, 0.012, 0.014, 5, C.ebony, S.wood); cup(c, mx + q, 1.13, 1.42); } for (let k = 0; k < 6; k++) cup(c, mx - 0.27 + k * 0.108, 1.55, 1.25 + (k % 2) * 0.1);
    c.box(-0.42, 1.08, 1.25, 0.18, 0.24, 0.3, C.iron, S.metal); c.lathe(-0.42, 1.38, 1.25, [[0.05, 0], [0.1, 0.16], [0.1, 0.18], [0, 0.19]], 10, '#8a6a4a', S.glass, { noAO: true });
    // ויטרינת מאפים
    c.box(0.72, 1.08, 1.4, 1.2, 0.56, 0.03, C.gold, S.gold); c.glass(0.72, 1.11, 1.4, 1.16, 0.52, 0.42); c.box(0.72, 1.53, 1.4, 1.2, 0.56, 0.025, C.gold, S.gold, { bottom: true }); c.box(0.72, 1.515, 1.62, 1.1, 0.03, 0.012, '#FFEFCB', S.glow); c.box(0.72, 1.31, 1.34, 1.14, 0.34, 0.012, C.steel, S.glass, { bottom: true });
    for (let k = 0; k < 9; k++) { const u = 0.24 + k * 0.12; c.lathe(u, 1.11, 1.55, [[0.045, 0], [0.05, 0.03], [0.03, 0.055], [0, 0.06]], 7, ['#C98A45', '#A5652F', '#E0B06A'][k % 3], S.fabric, { noAO: true }); if (k % 2) c.box(u, 1.322, 1.36, 0.13, 0.09, 0.05, ['#6b3a22', '#E8C78A'][k % 4 === 1 ? 0 : 1], S.fabric, { noAO: true }); else c.lathe(u, 1.322, 1.36, [[0.04, 0], [0.048, 0.05], [0.02, 0.085], [0, 0.09]], 7, ['#C8553D', '#C98A45'][k % 4 ? 0 : 1], S.fabric, { noAO: true }); }
    // המדף האחורי והתפריט
    for (const y of [1.25, 1.72]) { c.box(0, y, 0.16, 2.9, 0.26, 0.035, C.oak, S.wood, { bottom: true }); c.box(0, y - 0.012, 0.28, 2.86, 0.012, 0.014, '#FFD089', S.glow); for (let k = 0; k < 15; k++) { const u = -1.33 + k * 0.19; if ((k + (y > 1.5 ? 1 : 0)) % 3 === 0) c.lathe(u, y + 0.035, 0.16, [[0.05, 0], [0.05, 0.16], [0.02, 0.22], [0.02, 0.28]], 8, ['#2E6B4A', '#8a5a2a', '#7a2b2b'][k % 3], S.glass, { noAO: true }); else { cup(c, u, y + 0.035, 0.16, k % 2 ? C.white : C.teal);  } } }
    c.box(0, 0, 0.26, 3.1, 0.46, 0.86, C.ebony, S.wood); c.box(0, 0.86, 0.27, 3.14, 0.5, 0.04, C.ivory, S.marble);
    const menu = cell(512, 200, 'menu');
    c.sign(menu, 0, 2.12, 0.1, 2.3, 0.9, 0, 1);
    for (const u of [-1.0, 0, 1.0]) { pendant(c, u, 1.5, 2.25, H, u ? C.gold : '#365C66'); c.lamp(u, 1.7, { w: 0.24, d: 0.24, h: 2.2, I: 0.42, r: 3.4 }); }
    c.spot('worker', 0, 0.72, 0, 1, { role: 'staff' }); c.action('cafe', 0, 2.6, 1.8, 'קפה הרקיע', 'קפה ומאפה');
    for (const q of [-1, 1]) { const u = q * 2.95, v = 2.55; roundTable(c, u, v, 0.4, 0.74); cup(c, u - 0.12, 0.755, v + 0.08); cup(c, u + 0.14, 0.755, v - 0.1, C.teal); c.lathe(u + 0.02, 0.755, v + 0.18, [[0.09, 0], [0.1, 0.01], [0, 0.012]], 10, C.white, S.tile, { noAO: true }); for (const t of [0.6, 0.6 + Math.PI]) tub(c, u + Math.cos(t * q) * 0.82, v + Math.sin(t * q) * 0.82, t * q + Math.PI, C.teal, 0.82); pendant(c, u, v, 2.3, H); c.lamp(u, v, { w: 0.24, d: 0.24, h: 2.2, I: 0.4, r: 3 }); }
  }
  // ---- באמצע הכנפיים: דגם העיר (צפון), ספות עגולות ----
  {
    const f = W[0], u = 8.3, y = 0.7;
    f.lathe(u, 0, 0, [[0.7, 0], [0.7, 0.06, C.gold, S.gold], [0.62, 0.1], [0.62, 0.5], [1.05, 0.64], [1.08, 0.66, C.gold, S.gold], [1.08, 0.7, C.gold, S.gold], [1.0, 0.7]], 26, C.walnut, S.wood); f.disc(u, y, 0, 1.02, 26, '#35506A', S.glass);
    f.solid(u, 0, 2.1, 2.1);
    for (let i = 0; i < 9; i++) for (let j = 0; j < 9; j++) { const a = (i - 4) * 0.2, b = (j - 4) * 0.2, d = Math.hypot(a, b); if (d > 0.9 || d < 0.16) continue; const q = hash1(i * 31 + j), h = Math.max(0.02, (0.04 + q * 0.26) * (1.1 - d)); f.box(u + a, y, b, 0.12 + q * 0.03, 0.13, h, q > 0.8 ? C.gold : q > 0.4 ? '#C9D3DA' : '#93A6B4', q > 0.8 ? S.gold : S.paint, { noAO: true }); if (i % 2 && q > 0.35) f.box(u + a, y + h * 0.6, b, 0.125 + q * 0.03, 0.135, 0.008, '#FFE2AC', S.glow); }
    const m = f.pt(u, 0); towerModel(K, F, m[0], m[1], y, 0.0021, 0.005, { step: 3, pts: 4, wall: '#E8D3A0', kind: S.gold });
    f.lamp(u, 0, { w: 0.6, d: 0.6, h: 2.6, I: 0.45, r: 3.6 });
    ottoman(K, W[1], 7.7, 0, C.wine, 31); ottoman(K, W[2], 7.3, 0, C.teal, 37);
  }
}

// ================= תא המעלית =================
// תא זכוכית משושה בגודל הליבה: רצפת עץ, מאחז פליז, לוח כפתורים, תקרה מוארת. הראשית — מרכז הליבה, רצפת התא ב-y=0
function cabParts(F) {
  const K = createKit(), { cell } = K, R = offsetRing(F.core, -0.22), H = 2.78;
  K.poly(R, 0.012, C.oak, S.planks, true, [0, 0]); K.band(R, offsetRing(R, -0.16), 0.018, C.dark, S.marble); K.band(offsetRing(R, -0.16), offsetRing(R, -0.2), 0.022, C.gold, S.gold);
  K.poly(R, H, '#3A2A1E', S.wood, false, [0, 0]); K.skin(R, H, 0.14, C.gold, S.gold); K.poly(R, H + 0.14, C.iron, S.metal, true, [0, 0]);
  for (const [d, w] of [[0.5, 0.09], [1.5, 0.06]]) K.band(offsetRing(R, -d), offsetRing(R, -d - w), H - 0.012, '#FFE7B8', S.glow, false);
  for (let k = 0; k < 6; k++) K.frame(0, 0, (k * Math.PI) / 3 + 0.3).disc(1.55, H - 0.014, 0, 0.09, 10, '#FFF4DC', S.glow, false);
  const faces = coreFaces(K, F), w = 3.35;
  faces.forEach((f, i) => {
    const s = -0.22; // מישור הזכוכית
    f.box(-w / 2, 0, s, 0.09, 0.09, H, C.gold, S.gold, { rot: Math.PI / 6, noAO: true });
    f.box(0, H - 0.1, s, w, 0.07, 0.1, C.gold, S.gold, { bottom: true });
    const side = i === 0 ? [[-1.27, 0.8], [1.27, 0.8]] : [[0, w - 0.1]];
    for (const [u, l] of side) {
      f.box(u, 0, s, l, 0.06, 0.16, C.steel, S.metal, { noAO: true }); f.glass(u, 0.16, s, l, 0.012, H - 0.26, '#CFE9F2');
      f.tube(u - l / 2 + 0.05, 0.98, s - 0.1, u + l / 2 - 0.05, 0.98, s - 0.1, 0.03, 0.03, 8, C.gold, S.gold); for (let q = -1; q <= 1; q += i === 0 ? 2 : 1) f.tube(u + q * (l / 2 - 0.2), 0.98, s - 0.1, u + q * (l / 2 - 0.2), 0.9, s, 0.012, 0.012, 5, C.gold, S.gold, false);
    }
    if (i === 0) for (const u of [-0.82, 0.82]) f.box(u, 0, s, 0.08, 0.09, H - 0.1, C.gold, S.gold, { noAO: true });
  });
  // לוח הכפתורים — מימין לדלת
  const f = faces[0], pan = cell(128, 288, 'panel');
  f.box(-1.24, 0.95, -0.36, 0.34, 0.06, 0.76, C.gold, S.gold, { bottom: true }); f.sign(pan, -1.24, 0.98, -0.395, 0.31, 0.7, 0, -1);
  K.lamps.push([0, 0, { w: 2.6, d: 2.6, h: 2.6, I: 0.55, r: 5 }]);
  return { K, R };
}
// טבעות הקומות שחולפות בנסיעה: מדף אפור ופס אור לאורך החזית, כל step מטרים (הרשת זזה בצעדים, כך שתמיד יש כמה מסביב)
function shaftParts(F, step, n) {
  const K = createKit(), R = offsetRing(F.outline, -0.35);
  for (let k = 0; k < n; k++) for (let i = 0; i < R.length; i++) {
    const a = R[i], b = R[(i + 1) % R.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]), f = K.frame(a[0], a[1], Math.atan2(b[1] - a[1], b[0] - a[0])), y = (k - (n - 1) / 2) * step;
    f.box(L / 2, y, 0, L, 0.3, 0.32, '#8d949b', S.metal, { bottom: true, noAO: true }); f.box(L / 2, y - 0.05, 0, L, 0.12, 0.05, '#FFE2AC', S.glow, { bottom: true });
  }
  return K;
}

// ================= הכניסה לקובץ: נתונים בלבד =================
const result = (K, ring, cellSize) => { const g = K.build(); return { main: g.main, glass: g.glass, tris: g.tris, bake: K.bake(ring, cellSize), cells: K.cells, signs: K.signs }; };
// קומה (lobby | deck): הרשתות, המפה האפויה, השלטים, החסימות, האנשים והפעולות
export function buildFloorData(kind, { pois = [], ticket = 0, quality = 'high' } = {}) {
  const F = makeFloor(kind, 0), K = createKit(), deck = kind === 'deck';
  shell(K, F);
  K.actions.push({ id: 'lift', x: F.liftOut[0], z: F.liftOut[1], r: 2.2, text: deck ? 'מעלית — לרדת ללובי' : 'מעלית מהירה — לעלות לתצפית', sub: deck ? 'קומה 148 → G' : `כרטיס ₪${ticket} · 12 שניות` });
  if (deck) buildDeck(F, K, pois); else buildLobby(F, K, ticket);
  // מי שחשוב קודם: עובדים, מי שהולך, ילדים ועומדים, ואז היושבים (ב-low — עד 10)
  const pri = { worker: 0, route: 1, kid: 2, stand: 3, sit: 4 };
  const spots = K.spots.slice().sort((a, b) => pri[a.kind] - pri[b.kind]);
  return { ...result(K, F.glass, deck ? 0.14 : 0.19), colliders: { segs: K.segs, boxes: [] }, spots: quality === 'low' ? spots.slice(0, 10) : spots, actions: K.actions };
}
// תא המעלית, וטבעות הקומות שחולפות סביבו
export function buildCabData() {
  const c = cabParts(makeFloor('lobby', 0)), sh = shaftParts(makeFloor('deck', 0), RING, 6);
  return { ...result(c.K, c.R, 0.12), shaft: sh.build().main };
}
