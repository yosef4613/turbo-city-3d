// כפר האגם מקרוב (r8-north, סיבוב 2): חצר לכל בית — גדר, שביל, מרפסת כניסה עם מנורה, חלונות מוארים בלילה, ערוגות, ירק, עצי פרי,
// רכב חונה ועגלות; הרחבה סביב הכיכר, דוכן פירות ולוח מודעות; ושולי חצץ ועפר לאורך כל הדרכים.
// הכול לתוך אריחי העיר (env.geo) — אפס קריאות ציור. kit — הכלים של build.js. מחזיר את האנשים של הכפר (people.js מצייר).
import { K } from '../materials.js';
import { ROAD_LIFT } from '../roads.js';
import { LAMP_SODIUM } from '../lamps.js';
import { parkedCar } from '../growth/yard.js';
import { stepMark } from '../../../core/far_region.js';
import { PL, LAMP, C, mul, quadC, triOut, blob, flower, blade, tube, slab } from '../parks/prims.js';
import { NROADS, nroad, pad, HOUSES, yardOf, houseAt, northKind, shopFront, lakeEdge } from '../../../shared/north.js';

const TAU = Math.PI * 2, GRAVEL = [K.DIRT, 0, 3, 0], PAVE = [K.PAVERS, 0, 3, 0];
const h2 = (a, b) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };

// גוש עלים עגול ורך (נורמלים חלקים, כהה למטה): L רצועות, S צלעות
export function puff(g, x, y, z, r, ry, c, seed, S = 7) {
  const L = [-0.95, -0.2, 0.5, 1.05, 1.5708], P = (i, j) => { const a = L[i], b = ((j % S) / S) * TAU + seed, q = 1 + (h2(seed + i * 13, (j % S) * 7) - 0.5) * 0.26, n = [Math.cos(a) * Math.cos(b), Math.sin(a), Math.cos(a) * Math.sin(b)]; return [x + n[0] * r * q, y + n[1] * ry * q, z + n[2] * r * q, n]; };
  const V = (p) => { const n = p[3], s = 0.5 + 0.62 * (n[1] * 0.5 + 0.5); g.v(p[0], p[1], p[2], n[0], n[1], n[2], c[0] * s, c[1] * s, c[2] * s, 0, 0, K.PLAIN, 0, 3, 0); };
  for (let i = 0; i < 4; i++) for (let j = 0; j < S; j++) { const a = P(i, j), b = P(i, j + 1), d = P(i + 1, j), e = P(i + 1, j + 1); V(a); V(e); V(b); if (i < 3) { V(a); V(d); V(e); } }
}

export function* dressVillage(env, kit) {
  const { W, G, H, collide, bench, rng, board, sign, fine } = kit, people = [], V = pad('square');
  const wood = C('#A9713F'), woodD = C('#7A4E2B'), woodL = C('#C08A55'), white = C('#F1ECDF'), iron = C('#33403C'), soil = C('#6B4A30'), stone = C('#D8C6A2'), stoneD = C('#B29C78');
  const FLOWERS = ['#E4572E', '#F3C623', '#F4F1E6', '#C75BA0', '#8C6BD1', '#F08A3C'].map(C), LEAF = ['#4F8A34', '#5E9A3A', '#3F7A30'].map(C);

  stepMark.at = 'north edges';
  // ================= שולי הדרכים: חצץ ליד האספלט, עפר, ואז עשב — במקום קו חד =================
  const c0 = C('#8F8370'), c1 = C('#A08C66'), c2 = C('#98944F'), d1 = C('#928259'), d2 = C('#8F9050');
  if (!env.lay) for (const r of NROADS) { // שוליים — רק ציור
    if (r.id.startsWith('n8')) continue; // הדרך הנסתרת לכפר הנשר (פרק 8, r8-ch8): בלי שוליים
    const P = r.pts, n = P.length, dirt = r.cls === 'dirt', st = dirt ? 1 : 0.5, M = Math.round((n - 1) / st);
    const pt = (q) => { const i = Math.min(n - 2, Math.floor(q)), t = q - i, a = P[i], b = P[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, -(b[1] - a[1]) / l, (b[0] - a[0]) / l]; };
    for (const s of [-1, 1]) {
      let prev = null;
      for (let k = 0; k <= M; k++) {
        if (k % 24 === 23) yield;
        const q = k * st, p = pt(Math.min(n - 1.001, q)), f = h2(k + (s > 0 ? 500 : 0), r.id.length * 7 + P[0][0]), f2 = h2(k * 3 + 1, s + P[0][1]);
        const at = (o, up) => { const x = p[0] + p[2] * o * s, z = p[1] + p[3] * o * s; return [x, H(x, z) + up, z]; };
        const t = at(r.hw + 2.1, 0), kd = northKind(t[0], t[2]); let own = null;
        // בצומת, בכיכר וברחבות אין שוליים; ליד המים — רק הצד היבש
        if (kd === 1 || kd === 2 || Math.hypot(t[0] - V.x, t[2] - V.z) < 20.5 || lakeEdge(t[0], t[2]) < 1 || t[2] > -3) { prev = null; continue; }
        const w = 0.15 + 0.85 * f + (dirt ? -0.1 : 0);
        own = dirt ? [at(r.hw - 0.2 - 0.35 * f2, ROAD_LIFT + 0.022), at(r.hw + 0.7 + 0.5 * w, 0.045), at(r.hw + 2.1 + w, -0.3)]
          : [at(r.hw - 0.1 - 0.28 * f2, ROAD_LIFT + 0.02), at(r.hw + 0.72 + 0.35 * f2, ROAD_LIFT - 0.03), at(r.hw + 1.25 + w, 0.03), at(r.hw + 2.6 + w, -0.3)];
        if (prev) {
          const g = G(p[0], p[1]), k0 = 0.9 + 0.2 * f, cs = dirt ? [mul(C('#94805F'), k0), mul(d1, k0), d2] : [mul(c0, k0), mul(c1, k0), mul(c1, 1.05), c2];
          for (let i = 0; i + 1 < own.length; i++) quadC(g, prev.o[i], own[i], own[i + 1], prev.o[i + 1], prev.c[i], cs[i], cs[i + 1], prev.c[i + 1], GRAVEL);
          prev = { o: own, c: cs };
          if (!dirt && f > 0.72) { const a = at(r.hw + 1.1 + f2, 0.02); fine(a[0], a[2], (g2) => blob(g2, a[0], a[1], a[2], 0.1 + 0.16 * f2, 0.12 + 0.1 * f2, 0.12, () => f2, mul(stoneD, 0.8 + 0.4 * f2), 4, 0.6)); }
          else if (f < 0.3) { const a = at(r.hw + 1.7 + w * 0.8, -0.04); fine(a[0], a[2], (g2) => { for (let j = 0; j < 3; j++) blade(g2, a[0] + (j - 1) * 0.12, a[1], a[2] + (h2(j, k) - 0.5) * 0.3, 0.05, 0.28 + 0.2 * h2(k, j), f2 * 6 + j, 0.08, mul(C('#7E9A3E'), 0.85 + 0.3 * f2)); }); }
        } else prev = { o: own, c: dirt ? [C('#94805F'), d1, d2] : [c0, c1, c1, c2] };
      }
    }
  }

  // ================= החצרות =================
  const inShop = (x, z) => HOUSES.some((h) => h.shop && (() => { const y = yardOf(h), c = Math.cos(h.a), s = Math.sin(h.a), u = (x - h.x) * c + (z - h.z) * s, v = (x - h.x) * s - (z - h.z) * c; return Math.abs(u) < y.u - 1 && v > y.v0 && v < y.v1; })());
  // קטע גדר בין שתי נקודות בעולם. kind: ‏0 לוחות לבנים · 1 קורות עץ · 2 קיר אבן
  function fence(a, b, kind, tone) {
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 0.3) return; const n = Math.max(1, Math.round(L / 2.3)), ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L, ang = Math.atan2(uz, ux);
    const at = (d) => { const x = a[0] + ux * d, z = a[1] + uz * d; return [x, H(x, z), z]; };
    for (let i = 0; i < n; i++) {
      const p = at((L * i) / n), q = at((L * (i + 1)) / n), m = at((L * (i + 0.5)) / n); if (inShop(m[0], m[2])) continue; const g = W(m[0], m[2]), top = kind === 2 ? 0.62 : kind ? 1.05 : 0.92;
      if (kind === 2) {
        const y = Math.min(p[1], q[1]) - 0.3, hh = Math.max(p[1], q[1]) + top - y; g.box(m[0], y, m[2], L / n + 0.04, 0.34, hh, ang, mul(stone, 0.86 + 0.16 * h2(m[0], i)), PL, { noTop: true }); g.box(m[0], y + hh, m[2], L / n + 0.06, 0.44, 0.09, ang, C('#EADCBC'), PL);
      } else {
        g.box(p[0], p[1] - 0.25, p[2], 0.12, 0.12, top + 0.33, ang, tone, PL);
        for (const h of kind ? [0.4, 0.86] : [0.24, 0.66]) g.beam(p[0], p[1] + h, p[2], q[0], q[1] + h, q[2], kind ? 0.09 : 0.06, tone, PL);
        if (!kind) fine(m[0], m[2], (g) => { for (let k = 1; k <= 6; k++) { const t = k / 7, x = p[0] + (q[0] - p[0]) * t, y = p[1] + (q[1] - p[1]) * t, z = p[2] + (q[2] - p[2]) * t, w = 0.055; for (const s of [1, -1]) { const nx = -uz * s, nz = ux * s, ox = nx * 0.04, oz = nz * 0.04, A = [x - ux * w + ox, y + 0.08, z - uz * w + oz], B = [x + ux * w + ox, y + 0.08, z + uz * w + oz], Cc = [B[0], y + top - 0.04, B[2]], D = [A[0], y + top - 0.04, A[2]]; triOut(g, A, B, Cc, [x, y, z], tone); triOut(g, A, Cc, D, [x, y, z], tone); } } });
      }
      const y0 = Math.min(p[1], q[1]);
      env.addCollider({ minX: Math.min(p[0], q[0]) - 0.15, maxX: Math.max(p[0], q[0]) + 0.15, minZ: Math.min(p[2], q[2]) - 0.15, maxZ: Math.max(p[2], q[2]) + 0.15, h: top + 0.4, y0: y0 - 0.4, y1: Math.max(p[1], q[1]) + top, id: 'north:fence' + (kit.stat.boxes++), rail: true, seg: [p[0], p[2], q[0], q[2], 0.15, 1, 1] }, null);
    }
    if (kind < 2) { const e = at(L); if (!inShop(e[0], e[2])) W(e[0], e[2]).box(e[0], e[1] - 0.25, e[2], 0.12, 0.12, (kind ? 1.05 : 0.92) + 0.33, ang, tone, PL); }
  }
  const FRUIT = [['#E8862B', '#3F7F33'], ['#D8372B', '#5B8F36'], ['#F0C52E', '#4B8A3A']];
  // שיח פורח: גוש ירוק נמוך ופרחים מעליו
  const bush = (g, x, y, z, r0, hh, leaf, flo, r, n = 6) => { puff(g, x, y + hh * 0.3, z, r0, hh * 0.62, leaf, x * 3 + z, 6); if (flo) for (let i = 0; i < n; i++) { const a = i * 2.4 + z, q = r0 * (0.25 + 0.75 * r()); flower(g, x + Math.cos(a) * q, y + hh * (0.96 - 0.4 * (q / r0) ** 2), z + Math.sin(a) * q, 0.055 + 0.03 * r(), a, 0.35, flo); } };
  function fruitTree(x, z, k, s = 1) {
    const y = H(x, z), g = W(x, z), r = rng(Math.round(x * 13 + z * 7)), [f, l] = FRUIT[k % 3], leaf = C(l), fr = C(f), hh = 1.25 * s;
    tube(g, [x, y - 0.2, z], [x + 0.08, y + hh, z + 0.05], 0.13 * s, 6, woodD);
    const LB = [[0, 0.95, 0, 0.95], [0.62, 0.6, 0.3, 0.72], [-0.6, 0.62, 0.28, 0.74], [0.1, 0.55, -0.66, 0.74], [-0.15, 1.45, 0.05, 0.66], [0.05, 0.45, 0.62, 0.66]]; LB.forEach(([a, b, c, q], i) => puff(g, x + a * s, y + hh + b * s, z + c * s, q * s, q * 0.85 * s, mul(leaf, 0.86 + 0.06 * i), i * 1.7 + x));
    fine(x, z, (g) => { const r = rng(Math.round(x * 17 + z * 3)); for (let i = 0; i < 20; i++) { const [a, b, c, q] = LB[i % 6], t = r() * TAU, e = -0.35 + 0.9 * r(), k = Math.cos(e) * q * 1.02 * s; blob(g, x + a * s + Math.cos(t) * k, y + hh + (b + Math.sin(e) * q * 0.85) * s, z + c * s + Math.sin(t) * k, 0.085, 0.14, 0.085, r, fr, 5, 0.75); } });
    collide(x, z, 0.2, 0.2, y, 2, false);
  }
  const post = (x, y, z, w, hh, a, c) => W(x, z).box(x, y, z, w, w, hh, a, c, PL);

  for (const [k, h] of HOUSES.entries()) {
    if (h.shop) continue; yield;
  stepMark.at = 'north house';
    const Y = yardOf(h), f = h.d / 2, a = h.a, P = (u, v) => houseAt(h, u, v), y3 = (u, v, up = 0) => { const p = P(u, v); return [p[0], H(p[0], p[1]) + up, p[1]]; }, g = W(h.x, h.z), r = rng(900 + k * 17), dr = k % 2 ? 1 : -1, car = k % 4 !== 2;
    const cu = dr * (h.w / 2 + 2.25), kind = k % 3, tone = kind === 0 ? white : k % 2 ? wood : woodD, accent = C(['#2F6F8F', '#8C3B2E', '#3F7A4A', '#B9772A', '#5A5F8C'][k % 5]);
    // הגדר: מהצדדים ומאחור, ובחזית עם פתח לשביל ופתח לחניה
    const seg = (u0, v0, u1, v1, q = kind) => fence(P(u0, v0), P(u1, v1), q, tone);
    seg(-Y.u, Y.v0, Y.u, Y.v0, kind === 2 ? 1 : kind); seg(-Y.u, Y.v0, -Y.u, Y.v1); seg(Y.u, Y.v0, Y.u, Y.v1);
    const gaps = [[-0.95, 0.95]]; if (car) gaps.push([cu - 1.6, Math.min(Y.u, cu + 1.6)].map((q) => Math.max(-Y.u, q))); gaps.sort((p, q) => p[0] - q[0]); let u = -Y.u; for (const [p, q] of gaps) { if (p - u > 0.4) seg(u, Y.v1, p, Y.v1); u = q; } if (Y.u - u > 0.4) seg(u, Y.v1, Y.u, Y.v1);
    for (const s of [-1, 1]) { const q = y3(s * 1.05, Y.v1); post(q[0], q[1] - 0.2, q[2], 0.26, 1.5, a, kind === 2 ? stone : tone); g.box(q[0], q[1] + 1.3, q[2], 0.36, 0.36, 0.1, a, kind === 2 ? C('#EADCBC') : accent, PL); } // עמודי השער
    { const q = y3(1.45, Y.v1 + 0.16, 0.75); g.box(q[0], q[1], q[2], 0.34, 0.26, 0.26, a, accent, PL); } // תיבת דואר
    // השביל: מהדרך, דרך השער, אל המרפסת
    kit.ribbon([P(0, Y.v1 + 2.5), P(0, Y.v1), P(0, (Y.v1 + f) / 2), P(0, f + 1.6)], 0.72, C('#E0CDA4'), C('#C9B384'), PAVE, 0.08);
    if (car) { // חניה עם רכב
      kit.ribbon([P(cu, Y.v1 + 2.6), P(cu, Y.v1), P(cu, f - 0.5), P(cu, f - 4.4)], 1.45, C('#BBA47C'), C('#A58F66'), GRAVEL, 0.06);
      const v = f - 1.6 + 0.7 * r(), q = y3(cu, v, 0.075), T = [['oldpickup', '#4F7F92'], ['hatch', '#C7452F'], ['jeep', '#6C7A3A'], ['sedan', '#D9D4C6'], ['minivan', '#3C6FA5'], ['workpickup', '#E6E2D6'], ['polo', '#E0A020'], ['suv', '#5A4B42']][k % 8];
      parkedCar(W(q[0], q[2]), T[0], T[1], q[0], q[1], q[2], -(a + (k % 3 ? 0 : Math.PI))); const c = Math.abs(Math.cos(a)), s = Math.abs(Math.sin(a)); collide(q[0], q[2], 0.95 * c + 2.3 * s, 0.95 * s + 2.3 * c, q[1], 1.5);
    }
    // המרפסת: מדרגה, שני עמודים, גגון רעפים, דלת ומנורה
    const yb = Math.max(y3(0, f + 0.2)[1], y3(-1, f + 1.4)[1], y3(1, f + 1.4)[1]), R = (u2, v, y, w, d, hh, c, o) => { const q = P(u2, v); g.box(q[0], y, q[1], w, d, hh, a, c, PL, o); };
    R(0, f + 0.75, yb - 0.35, 2.9, 1.6, 0.52, stoneD, { topCol: stone }); R(0, f + 1.75, yb - 0.35, 1.8, 0.45, 0.42, stoneD, { topCol: stone });
    R(0, f + 0.07, yb + 0.17, 1.55, 0.16, 2.42, white); R(0, f + 0.17, yb + 0.17, 1.1, 0.05, 2.16, accent); R(0, f + 0.2, yb + 1.55, 0.5, 0.03, 0.5, C('#BFD8DC')); R(0.4, f + 0.22, yb + 1.12, 0.07, 0.06, 0.07, C('#E2B441'));
    for (const s of [-1, 1]) { R(s * 1.2, f + 1.35, yb + 0.17, 0.15, 0.15, 2.35, wood); const q = P(s * 1.08, f + 0.45); W(q[0], q[1]).cyl(q[0], yb + 0.17, q[1], 0.15, 0.21, 0.32, 8, C('#B5613C'), PL, { topCol: soil }); fine(h.x, h.z, (g) => bush(g, q[0], yb + 0.46, q[1], 0.25, 0.36, LEAF[1], FLOWERS[(k + (s > 0 ? 2 : 0)) % 6], rng(k * 3 + s), 8)); }
    { const Q = (u2, v, y) => { const q = P(u2, v); return [q[0], yb + y, q[1]]; }, t = C(['#B4502F', '#8A5A3C', '#C46A3C'][k % 3]), o = Q(0, f + 0.8, 2.4), A = Q(-1.65, f, 2.55), B = Q(-1.65, f + 1.65, 2.55), D = Q(1.65, f + 1.65, 2.55), E = Q(1.65, f, 2.55), T0 = Q(0, f, 3.3), T1 = Q(0, f + 1.65, 3.3); for (const [p, q, w] of [[A, B, T1], [A, T1, T0], [E, D, T1], [E, T1, T0]]) { triOut(g, p, q, w, o, t); triOut(g, p, q, w, [o[0], yb + 9, o[2]], mul(t, 0.45)); } triOut(g, B, D, T1, o, white); }
    { const q = P(0, f + 0.32); g.box(q[0], yb + 2.62, q[1], 0.2, 0.2, 0.26, a, C('#FFD9A0'), LAMP); const e = P(0, f + 1.6); env.spots.push([e[0], e[1], 7.5, 0xffb35c, 0.62, LAMP_SODIUM, yb + 2.7 - H(e[0], e[1])]); }
    { const c = Math.abs(Math.cos(a)), s = Math.abs(Math.sin(a)); for (const e of [-1.2, 1.2]) { const q = P(e, f + 1.35); collide(q[0], q[1], 0.1, 0.1, yb, 2.4, false); } void c; void s; }
    // חלונות: מסגרת, זכוכית שנדלקת בלילה, תריסים ואדנית
    const win = (u2, y, lit) => {
      R(u2, f + 0.05, y, 1.42, 0.1, 1.34, white); R(u2, f + 0.105, y + 0.09, 1.2, 0.02, 1.14, lit ? C('#9A713E') : C('#39474C'));
      const q = P(u2, f + 0.118); if (lit) g.box(q[0], y + 0.09, q[1], 1.2, 0.012, 1.14, a, C('#A8783F'), LAMP); R(u2, f + 0.135, y + 0.09, 0.05, 0.03, 1.14, white); R(u2, f + 0.135, y + 0.64, 1.2, 0.03, 0.05, white);
      for (const s of [-1, 1]) R(u2 + s * 0.95, f + 0.05, y + 0.02, 0.44, 0.07, 1.3, accent); R(u2, f + 0.26, y - 0.22, 1.3, 0.3, 0.22, woodD);
      fine(h.x, h.z, (g) => { const r = rng(k * 31 + Math.round(u2 * 10)); for (let i = 0; i < 4; i++) { const p = P(u2 - 0.48 + i * 0.32, f + 0.27); bush(g, p[0], y - 0.03, p[1], 0.17, 0.24, LEAF[i % 3], FLOWERS[(k + i) % 6], r, 4); } });
    };
    const wu = h.w / 2 - 1.75; for (const s of [-1, 1]) { win(s * wu, yb + 1.05, k % 4 !== 1 || s > 0); if (h.floors > 1) win(s * wu * 0.62, yb + 4.35, (k + (s > 0 ? 1 : 0)) % 2 === 0); }
    // ערוגה לאורך הקיר
    for (const s of [-1, 1]) { const u0 = s * 1.65, u1 = s * (h.w / 2 - 0.1), m = (u0 + u1) / 2, q = P(m, f + 0.5), y = H(q[0], q[1]); g.box(q[0], y - 0.15, q[1], Math.abs(u1 - u0), 0.72, 0.27, a, stoneD, PL, { topCol: soil }); fine(h.x, h.z, (g) => { const r = rng(k * 7 + s); for (let i = 0; i < 8; i++) { const p = P(u0 + (u1 - u0) * ((i + 0.5) / 8), f + 0.38 + 0.26 * r()); bush(g, p[0], y + 0.08, p[1], 0.27, 0.34 + 0.2 * r(), LEAF[i % 3], i % 3 === 2 ? null : FLOWERS[(k + i) % 6], r); } }); }
    // הצד שמול החניה: גינת ירק או מדשאה עם ספסל ועץ; עצי פרי משני הצדדים ומאחור
    const gs = -dr, gu = gs * (h.w / 4 + 2.5), gv = (f + Y.v1) / 2 + 0.55, depth = Y.v1 - f;
    if (k % 2 === 0) {
      const nr = 4; for (let i = 0; i < nr; i++) { const v = gv - 1.35 + i * 0.95, q = P(gu, v), y = H(q[0], q[1]); if (v > Y.v1 - 0.7) break; g.box(q[0], y - 0.12, q[1], 4.6, 0.58, 0.22, a, soil, PL, { topCol: mul(soil, 1.15) }); fine(h.x, h.z, (g) => { const r = rng(k * 11 + i); for (let j = 0; j < 9; j++) { const p = P(gu - 2.05 + j * 0.51, v), c = [C('#6FA544'), C('#8DBB4E'), C('#4C8B3B'), C('#7C9F3C')][i]; puff(g, p[0], y + (i === 2 ? 0.28 : 0.14), p[1], 0.2, i === 2 ? 0.3 : 0.16, c, j + i, 5); if (i === 2 && j % 2) blob(g, p[0] + 0.12, y + 0.26, p[1], 0.07, 0.1, 0.07, r, C('#D8372B'), 4, 0.7); } }); }
      const q = P(gu - gs * 2.7, gv + 0.2); W(q[0], q[1]).cyl(q[0], H(q[0], q[1]) - 0.1, q[1], 0.32, 0.3, 0.85, 9, C('#4B6E7C'), PL, { topCol: C('#1F4B57') }); collide(q[0], q[1], 0.3, 0.3, H(q[0], q[1]), 0.8, false);
    } else {
      const q = P(gu - gs * 0.3, f + 1.7); bench(q[0], q[1], a); if (depth > 5.4) { const t = P(gu + gs * 1.6, Y.v1 - 1.9); fruitTree(t[0], t[1], k, 0.95); }
      fine(h.x, h.z, (g) => { const r = rng(k * 13); for (let i = 0; i < 26; i++) { const p = P(gu + (r() - 0.5) * 5, gv + (r() - 0.5) * 2.6), y = H(p[0], p[1]); flower(g, p[0], y + 0.16 + r() * 0.1, p[1], 0.07, r() * 6, 0.3, FLOWERS[Math.floor(r() * 6)]); } });
    }
    for (const [u2, v] of [[-Y.u + 2.2, Y.v0 + 2.1], [0.8, Y.v0 + 2.3], [Y.u - 2.2, Y.v0 + 2.2], [gs * (Y.u - 1.7), f - 3.2]]) { const q = P(u2, v); fruitTree(q[0], q[1], k + (u2 > 0 ? 1 : 0), 0.85 + 0.25 * r()); }
    // דברים של חצר: ערימת עצים, מריצה או עגלה, חביות
    { const q = P(gs * (h.w / 2 + 0.5), -0.4), y = H(q[0], q[1]); fine(h.x, h.z, (g) => { for (let i = 0; i < 10; i++) { const row = i < 4 ? 0 : i < 7 ? 1 : 2, j = i - [0, 4, 7][row], v = -0.4 + (j - (3 - row) / 2) * 0.27, A = P(gs * (h.w / 2 + 0.12), v), B = P(gs * (h.w / 2 + 0.98), v); tube(g, [A[0], y + 0.13 + row * 0.22, A[1]], [B[0], y + 0.13 + row * 0.22, B[1]], 0.13, 6, woodD, woodL); } }); collide(q[0], q[1], 0.55, 0.55, y, 0.7, false); }
    if (k % 3 === 0) cart(P(dr * 2.9, Y.v1 - 1.7), a + 0.5 + r(), k);
  }
  yield;

  // עגלת עץ עם שני גלגלים ותבואה
  function cart(p, a, k) {
    const x = p[0], z = p[1], y = H(x, z), g = W(x, z), r = rng(77 + k), c = Math.cos(a), s = Math.sin(a), at = (u, v, h) => [x + c * u - s * v, y + h, z + s * u + c * v];
    slab(g, x, y + 0.52, z, 1.7, 1, 0.08, a, wood); for (const e of [-1, 1]) { const q = at(0, e * 0.5, 0); g.box(q[0], y + 0.58, q[2], 1.7, 0.06, 0.34, a, woodL, PL); const w = at(-0.15, e * 0.62, 0.42), w2 = at(-0.15, e * 0.7, 0.42); tube(g, w, w2, 0.42, 12, woodD, wood); const h0 = at(0.8, e * 0.36, 0.56), h1 = at(1.75, e * 0.3, 0.42); g.beam(h0[0], h0[1], h0[2], h1[0], h1[1], h1[2], 0.06, woodD, PL); }
    for (const e of [-0.85, 0.85]) { const q = at(e, 0, 0); g.box(q[0], y + 0.58, q[2], 0.06, 1, 0.34, a, woodL, PL); }
    const q0 = at(1.7, 0, 0); g.box(q0[0], y - 0.05, q0[2], 0.08, 0.6, 0.48, a, woodD, PL);
    fine(x, z, (g) => { const r = rng(79 + k); for (let i = 0; i < 9; i++) { const q = at(-0.6 + (i % 5) * 0.3, i < 5 ? -0.2 : 0.22, 0.62); blob(g, q[0], q[1], q[2], 0.2, 0.3, 0.2, r, C(k % 2 ? '#E07B28' : i % 2 ? '#7FA83F' : '#D8B53A'), 6, 0.7); } });
    collide(x, z, 0.85, 0.85, y, 1, false);
  }

  stepMark.at = 'north plaza';
  // ================= סביב הכיכר =================
  { // רחבת ריצוף בין הכביש לחנויות, עם עציצים, ספסלים ולוח מודעות
    const n = 72, R0 = 14.35, R1 = 17.5; let open = 0;
    const nearV = NROADS.flatMap((r) => r.pts.filter((q) => Math.hypot(q[0] - V.x, q[1] - V.z) < 30 + r.hw).map((q) => [q[0], q[1], r.hw + 2.1])); // רק נקודות הדרך שליד הכיכר — אותה תשובה
    const ok = (t) => { for (const d of [15.4, 17.5]) for (const e of [-0.09, 0, 0.09]) { const x = V.x + Math.cos(t + e) * d, z = V.z + Math.sin(t + e) * d; if (nearV.some((q) => Math.hypot(q[0] - x, q[1] - z) < q[2])) return false; } return true; };
    for (let i = 0; i < n; i++) {
      if (i % 12 === 11) yield;
      const a = (i / n) * TAU, b = ((i + 1) / n) * TAU, m = (a + b) / 2; if (![-3, -2, -1, 0, 1, 2, 3].some((q) => [0, 1, 2, 3].every((e) => ok(((i + q + e - 1.5 + 0.5) / n) * TAU))) || !ok(m)) continue; open++;
      const p = (t, r, up) => { const x = V.x + Math.cos(t) * r, z = V.z + Math.sin(t) * r; return [x, H(x, z) + up, z]; }, g = G(V.x + Math.cos(m) * 16, V.z + Math.sin(m) * 16), k = i % 2 ? 1 : 0.95, A = mul(C('#C98A5A'), k), B = mul(C('#E4D3AC'), k);
      for (const [r0, r1, c, u0, u1] of [[R0 - 0.7, R0, C('#D9CBAA'), ROAD_LIFT + 0.015, 0.2], [R0, R0 + 0.75, A, 0.2, 0.2], [R0 + 0.75, R1, B, 0.2, 0.17], [R1, R1 + 0.3, stoneD, 0.17, 0.12], [R1 + 0.3, R1 + 0.9, C('#A79A58'), 0.12, -0.3]]) quadC(g, p(a, r0, u0), p(b, r0, u0), p(b, r1, u1), p(a, r1, u1), c, c, c, c, r1 > R1 + 0.5 ? GRAVEL : PAVE);
      if (i % 6 === 3) { const x = V.x + Math.cos(m) * 16.7, z = V.z + Math.sin(m) * 16.7, y = H(x, z) + 0.17, w = W(x, z), r = rng(i * 31); if (HOUSES.some((h) => h.shop && Math.hypot(shopFront(h).road[0] - x, shopFront(h).road[1] - z) < 3.4)) continue; w.cyl(x, y, z, 0.42, 0.5, 0.5, 10, C('#C9B48A'), PL, { topCol: soil }); fine(x, z, (w) => { const r = rng(i * 37); for (let j = 0; j < 4; j++) bush(w, x + Math.cos(j * 1.6) * 0.2, y + 0.42, z + Math.sin(j * 1.6) * 0.2, 0.27, 0.42 + 0.15 * r(), LEAF[j % 3], FLOWERS[(i + j) % 6], r); }); collide(x, z, 0.45, 0.45, y, 0.9); }
    }
    kit.stat.plaza = open;
    yield;
    stepMark.at = 'north stall'; const dirOf = (h) => Math.atan2(h.z - V.z, h.x - V.x), S = HOUSES[0], F = HOUSES[2];
    const ring = (t, r) => [V.x + Math.cos(t) * r, V.z + Math.sin(t) * r], tS = dirOf(S), tF = dirOf(F);
    for (const t of [tS + 0.3, tF - 0.3]) { const p = ring(t, 16.9), y = H(p[0], p[1]) + 0.17; bench(p[0], p[1], Math.atan2(V.x - p[0], -(V.z - p[1])), y); people.push({ x: p[0], z: p[1], y: y + 0.02, sit: true, h: Math.atan2(V.x - p[0], -(V.z - p[1])), kind: 'old', from: 7, to: 20 }); }
    { const p = ring(tS - 0.42, 18.6); sign(p[0], p[1], Math.atan2(V.x - p[0], -(V.z - p[1])), 2.1, 1.3, 0.85, board('לוח הכפר', ['ראלי היער: כל יום, מהזינוק ביער', 'פירות העונה — בדוכן שליד המכולת', 'שביל האגם פתוח להולכי רגל'])); }
    // דוכן הפירות, ליד המכולת
    const P = (u, v) => houseAt(S, u, v), a = S.a, f = S.d / 2, q = P(-S.w / 2 - 0.6, f + 2.7), y = H(q[0], q[1]), g = W(q[0], q[1]), r = rng(5);
    slab(g, q[0], y + 0.72, q[1], 2.9, 1.15, 0.08, a, wood); for (const e of [-1.3, 1.3]) for (const d of [-0.48, 0.48]) { const p = P(-S.w / 2 - 0.6 + e, f + 2.7 + d); g.box(p[0], y - 0.1, p[1], 0.09, 0.09, d > 0 ? 2.15 : 2.5, a, woodD, PL); }
    for (let i = 0; i < 10; i++) { const u0 = -1.65 + i * 0.33, T = (u2, v, up) => { const p = P(-S.w / 2 - 0.6 + u2, f + 2.7 + v); return [p[0], y + up, p[1]]; }, c = i % 2 ? white : C('#C8392B'); quadC(g, T(u0, -0.75, 2.42), T(u0 + 0.33, -0.75, 2.42), T(u0 + 0.33, 1.0, 1.98), T(u0, 1.0, 1.98), c, c, c, c, PL); const e = mul(c, 0.55); triOut(g, T(u0, -0.75, 2.41), T(u0 + 0.33, -0.75, 2.41), T(u0 + 0.33, 1.0, 1.97), [q[0], y + 9, q[1]], e); triOut(g, T(u0, -0.75, 2.41), T(u0 + 0.33, 1.0, 1.97), T(u0, 1.0, 1.97), [q[0], y + 9, q[1]], e); triOut(g, T(u0, 1.0, 1.98), T(u0 + 0.33, 1.0, 1.98), T(u0 + 0.165, 1.02, 1.74), [q[0], y + 1.9, q[1]], c); }
    ['#E8862B', '#D8372B', '#7FA83F', '#F0C52E', '#8A3B62'].forEach((c, i) => { const p = P(-S.w / 2 - 0.6 - 1.15 + i * 0.57, f + 2.7); g.box(p[0], y + 0.8, p[1], 0.5, 0.8, 0.14, a, woodL, PL, { topCol: soil }); fine(q[0], q[1], (g) => { const r = rng(i + 61); for (let j = 0; j < 8; j++) { const e = P(-S.w / 2 - 0.6 - 1.15 + i * 0.57 + ((j % 2) - 0.5) * 0.22, f + 2.42 + Math.floor(j / 2) * 0.19); blob(g, e[0], y + 0.92, e[1], 0.11, 0.17, 0.11, r, C(c), 5, 0.72); } }); });
    collide(q[0], q[1], 1.35, 1.2, y, 1.1, false);
    const say = (p, look, kind, o = {}) => people.push({ x: p[0], z: p[1], y: null, h: Math.atan2(look[0] - p[0], -(look[1] - p[1])), kind, from: 7.5, to: 20.5, ...o });
    say(P(-S.w / 2 - 0.6, f + 1.55), P(-S.w / 2 - 0.6, f + 4), 'man', { apron: true }); say(P(-S.w / 2 - 1.4, f + 4), q, 'man', { bag: true }); say(P(-S.w / 2 + 0.2, f + 4.1), q, 'kid');
    // המכולת: שניים משוחחים ליד הדלת; הקפה: שלושה עומדים
    { const d = shopFront(S).door, A = P(2.6, f + 2.6), B = P(3.6, f + 3.1); void d; say(A, B, 'man', { bag: true }); say(B, A, 'old'); }
    { const Q = (u2, v) => houseAt(F, u2, v), e = F.d / 2, A = Q(-3.4, e + 5.8), B = Q(-2.5, e + 6.4), D = Q(-3.4, e + 6.9); say(A, B, 'man'); say(B, A, 'bochur'); say(D, A, 'man', { to: 22 }); }
    // ילדים משחקים תופסת על הדשא ליד הבית השני, ואחד מנופף
    yield; stepMark.at = 'north lawn'; const lawn = (() => { let b = null, bd = -1; for (let i = 0; i < 48; i++) { const t = (i / 48) * TAU, p = [V.x + Math.cos(t) * 24.5, V.z + Math.sin(t) * 24.5]; let d = 99; for (const h of HOUSES) d = Math.min(d, Math.hypot(p[0] - h.x, p[1] - h.z) - 9); for (const rr of NROADS) for (const c of rr.pts) if (Math.abs(p[0] - c[0]) < 104) d = Math.min(d, Math.hypot(p[0] - c[0], p[1] - c[1]) - 5); if (d > bd) { bd = d; b = p; } } return [b, bd]; })();
    kit.stat.lawn = [Math.round(lawn[0][0]), Math.round(lawn[0][1]), Math.round(lawn[1])];
    for (let i = 0; i < 3; i++) people.push({ x: lawn[0][0], z: lawn[0][1], y: null, h: 0, kind: 'kid', from: 8, to: 19, run: { x: lawn[0][0], z: lawn[0][1], r: Math.min(4.2, 1.6 + lawn[1] * 0.3), a: i * 0.9, v: 2.5 } });
    say([lawn[0][0] + 1.2, lawn[0][1] + 0.6], [V.x, V.z], 'kid', { pose: 4, to: 19 });
    // הולכים על שולי רחוב הכפר, הלוך ושוב; ושכנים ליד השערים שלהם
    const WP = nroad('west').pts, lane = (s, i0, i1, o) => { const L = []; for (let i = i0; i <= i1; i += 2) { const A = WP[i - 1], B = WP[i + 1], l = Math.hypot(B[0] - A[0], B[1] - A[1]); L.push([WP[i][0] - ((B[1] - A[1]) / l) * 4.9 * s, WP[i][1] + ((B[0] - A[0]) / l) * 4.9 * s]); } people.push({ x: L[0][0], z: L[0][1], y: null, h: 0, from: 7, to: 21, walk: L, v: 1.15, ...o }); };
    lane(1, 7, 40, { kind: 'man', at: 30 }); lane(-1, 7, 36, { kind: 'bochur', at: 8 });
    HOUSES.forEach((h, k) => { if (h.shop || k % 3 !== 1) return; const Y = yardOf(h), p = houseAt(h, 1.9, Y.v1 - 1.1), e = houseAt(h, 0.4, Y.v1 + 3); say(p, e, k % 2 ? 'man' : 'old', { pose: k % 2 ? 0 : 4 }); });
    void iron; void TAU;
  }
  return people;
}
