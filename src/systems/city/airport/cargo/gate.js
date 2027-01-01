// השערים של אזור התובלה (r10-cargo): הראשי — אי באמצע עם ביתן השומר, שני נתיבים ושתי זרועות; ושער היציאה מהחצר — שתי זרועות שנפתחות לצדדים.
// הזרועות עצמן זזות ב-systems/depots/live.js (GATE_ARMS, shared/depots.js): נפתחות לרכב ולשחקן. ליד השער הראשי — המשרד (בניין 18).
import { CARGO } from '../../../../shared/airfield_ext.js';
import { LAMP_LED } from '../../lamps.js';
import { C, CUR, IN, LAMP, PL } from './kit.js';

export function buildGates(kit) {
  const { G, walls: g, env, title, safety, plate, solidRing } = kit;
  // מסגרת: u — לאורך הנסיעה פנימה, v — ימינה ממנה
  const frame = (q, h) => { const f = [Math.sin(h), -Math.cos(h)], r = [-f[1], f[0]], P = (u, v) => [q.x + f[0] * u + r[0] * v, q.z + f[1] * u + r[1] * v], a = Math.atan2(f[1], f[0]);
    return { P, yaw: (du, dv) => Math.atan2(f[0] * du + r[0] * dv, f[1] * du + r[1] * dv), box: (u, v, y, w, d, hh, c, par = PL, o) => { const p = P(u, v); g.box(p[0], G + y, p[1], w, d, hh, a, c, par, o); }, solid: (id, u0, u1, v0, v1, y) => solidRing(id, [P(u0, v0), P(u1, v0), P(u1, v1), P(u0, v1)], y), sign: (c, w, h2, u, v, y, du, dv, em = [0.2, 1]) => { const p = P(u, v); plate(c, w, h2, p[0], y, p[1], Math.atan2(f[0] * du + r[0] * dv, f[1] * du + r[1] * dv), em); } }; };
  const post = (F, u, v, h, id) => { F.box(u, v, -0.3, 0.5, 0.5, h + 0.3, C.navy); for (let k = 0; k < 3; k++) F.box(u, v, 0.15 + k * 0.5, 0.54, 0.54, 0.25, C.yellow, PL, { noTop: true }); F.solid(id, u - 0.28, u + 0.28, v - 0.28, v + 0.28, 3); };
  const cabinet = (F, u, v) => { F.box(u, v, 0.1, 0.44, 0.44, 1.0, C.amber); F.box(u, v, 1.1, 0.5, 0.5, 0.08, C.dark); F.box(u, v, 1.18, 0.16, 0.16, 0.14, C.red, LAMP); };

  // ---------- השער הראשי ----------
  { const q = CARGO.gate, F = frame(q, q.h), hw = q.half + 0.5, H = 5.5;
    F.box(0, 0, -0.1, 7.4, 1.7, 0.34, C.conc); for (let i = 0; i < 7; i++) for (const s of [-1, 1]) F.box(-3.18 + i * 1.06, s * 0.86, 0.02, 1.06, 0.03, 0.2, i % 2 ? C.black : C.yellow);
    // הביתן: בסיס לבן, חלונות מסביב, גג רחב; השומר — live.js
    F.box(0, 0, 0.24, 2.6, 1.5, 0.9, C.white); F.box(0, 0, 1.02, 2.64, 1.54, 0.14, C.blue); F.box(0, 0, 1.16, 2.5, 1.4, 1.1, [0.62, 0.53, 0.36], IN, { noTop: true }); for (const a of [-1.25, 0, 1.25]) for (const b of [-0.7, 0.7]) F.box(a, b, 1.14, 0.1, 0.1, 1.2, C.navy, PL, { noTop: true }); F.box(0, 0, 2.28, 3.4, 2.2, 0.2, C.navy, PL, { bottom: true, topCol: C.roof }); F.box(0, 0, 2.22, 1.4, 0.6, 0.06, C.cool, LAMP, { bottom: true }); F.box(-1.33, 0, 0.24, 0.06, 0.8, 1.95, C.navy);
    F.solid('booth', -3.7, 3.7, -0.85, 0.85, 2.5); cabinet(F, -2.6, 0.56); cabinet(F, 2.6, -0.56);
    for (const s of [-1, 1]) post(F, 0, s * hw, H + 1.9, 'gp' + s);
    F.box(0, 0, H, 0.44, hw * 2 + 0.5, 0.3, C.navy, PL, { bottom: true }); F.box(0, 0, H + 0.3, 0.3, 11, 1.6, C.navy); const c = title('שער התובלה', CARGO.name, '#123C6B', '#ffffff', '#F5B700', 1024, 150, 640); for (const e of [-1, 1]) F.sign(c, 10.6, 1.55, e * 0.17, 0, H + 1.1, e, 0);
    for (const v of [-3.3, 3.3]) F.box(0, v, H - 0.1, 0.5, 1.2, 0.1, C.cool, LAMP, { bottom: true }); const s0 = safety('must', 'עוצרים לבדיקה'), s1 = safety('no', 'אין כניסה ברגל'); F.sign(s0, 1.1, 0.55, -0.02 - 1.36, 0, 0.66, -1, 0); void s1; F.sign(safety('warn', 'עד 15 קמ״ש'), 1.3, 0.65, -0.29, hw, 2.6, -1, 0); F.sign(safety('warn', 'מסילה לפניך'), 1.3, 0.65, 0.29, -hw, 2.6, 1, 0);
    if (env.spots) { const a = F.P(0, 3.3), b = F.P(0, -3.3); env.spots.push([a[0], a[1], 13, 0xf4f8ff, 0.8, LAMP_LED, H], [b[0], b[1], 13, 0xf4f8ff, 0.8, LAMP_LED, H]); } }

  // ---------- שער היציאה מהחצר ----------
  { const q = CARGO.yard.out, F = frame(q, 0), hw = q.half + 0.5, H = 5.5; for (const s of [-1, 1]) { post(F, 0, s * hw, H + 1.4, 'ge' + s); cabinet(F, 0, s * (q.half - 0.1)); F.solid('gc' + s, -0.25, 0.25, s * (q.half - 0.1) - 0.25, s * (q.half - 0.1) + 0.25, 1.2); }
    F.box(0, 0, H, 0.44, hw * 2 + 0.5, 0.3, C.navy, PL, { bottom: true }); F.box(0, 0, H + 0.3, 0.3, 7.4, 1.1, C.navy); F.sign(title('יציאת משאיות', '', '#2F7D5B', '#ffffff', '#F5B700', 768, 112, 448), 7.1, 1.04, -0.17, 0, H + 0.86, -1, 0); F.sign(title('אין כניסה', '', '#C8312B', '#ffffff', '#ffffff', 768, 112, 448), 7.1, 1.04, 0.17, 0, H + 0.86, 1, 0);
    F.box(0, 0, H - 0.1, 0.5, 1.6, 0.1, C.cool, LAMP, { bottom: true }); if (env.spots) env.spots.push([q.x, q.z, 14, 0xf4f8ff, 0.8, LAMP_LED, H]); }

  // ---------- העמודים שבהם הגדר נפתחת למסילה ----------
  for (const [x, z] of [[1248.8, 3347], [1238.4, 3345.2]]) { g.box(x, G - 0.3, z, 0.34, 0.34, 3.4, 0.5, C.white, PL); for (let k = 0; k < 4; k++) g.box(x, G + 0.2 + k * 0.75, z, 0.36, 0.36, 0.38, 0.5, C.red, PL, { noTop: true }); }
  // ---------- המשרד שבשער (בניין 18): שתי קומות, הדלת אל הדרך ----------
  { const o = CARGO.office, [[x0], [x1, z0], [, z1]] = o.poly, { bx, solid } = kit, h = o.h, xm = (x0 + x1) / 2, zm = (z0 + z1) / 2, e = 0.06;
    bx(g, x0, x1, -0.2, h, z0, z1, C.white, PL, { topCol: C.roof }); bx(g, x0 - e, x1 + e, -0.2, 0.55, z0 - e, z1 + e, C.concD); bx(g, x0 - 0.12, x1 + 0.12, h - 0.75, h + 0.35, z0 - 0.12, z1 + 0.12, C.navy, PL, { topCol: C.roof, bottom: true }); bx(g, x0 - 0.13, x1 + 0.13, h - 0.87, h - 0.75, z0 - 0.13, z1 + 0.13, C.amber); bx(g, x0 - 0.05, x1 + 0.05, 3.45, 3.6, z0 - 0.05, z1 + 0.05, C.blue);
    // חלונות רצופים בכל צד, ומסגרות לבנות
    for (const y of [1.15, 4.25]) { for (const z of [z0, z1]) { g.box(xm, G + y, z, x1 - x0 - 1.6, 0.12, 1.75, 0, C.glass, CUR(7841, 1.75)); for (let i = 0; i <= 8; i++) { const x = x0 + 0.8 + ((x1 - x0 - 1.6) * i) / 8; bx(g, x - 0.06, x + 0.06, y, y + 1.75, z - 0.1, z + 0.1, C.white); } bx(g, x0 + 0.7, x1 - 0.7, y - 0.1, y, z - 0.16, z + 0.16, C.navy); }
      for (const x of [x0, x1]) { const a = y < 2 && x === x0 ? zm + 0.4 : z0 + 0.8; g.box(x, G + y, (a + z1 - 0.8) / 2, 0.12, z1 - 0.8 - a, 1.75, 0, C.glass, CUR(7843, 1.75)); bx(g, x - 0.16, x + 0.16, y - 0.1, y, a - 0.1, z1 - 0.7, C.navy); } }
    bx(g, x0 - 0.1, x0, 0.05, 2.5, zm - 2.3, zm - 0.9, C.navy); g.box(x0 - 0.1, G + 0.2, zm - 1.6, 0.06, 1.15, 2.1, 0, C.glass, CUR(7845, 2.1)); bx(g, x0 - 1.5, x0, 2.75, 2.93, zm - 2.8, zm - 0.4, C.navy, PL, { bottom: true, topCol: C.roof }); bx(g, x0 - 0.9, x0 - 0.5, 2.7, 2.75, zm - 1.9, zm - 1.3, C.cool, LAMP, { bottom: true }); bx(g, x0 - 1.5, x0, 0, 0.14, zm - 2.8, zm - 0.4, C.conc);
    for (const x of [xm - 4, xm + 2.5]) { bx(g, x - 0.9, x + 0.9, h + 0.3, h + 1.2, zm - 0.7, zm + 0.7, C.off); g.cyl(x, G + h + 1.2, zm, 0.5, 0.5, 0.1, 8, C.dark, PL); } g.cyl(x1 - 1.5, G + h + 0.3, zm, 0.06, 0.03, 4, 6, C.steel, PL); g.box(x1 - 1.5, G + h + 4.2, zm, 0.14, 0.14, 0.16, 0, C.red, LAMP);
    const c = title('משרד השער', 'היתרים ומסמכים', '#123C6B', '#ffffff', '#F5A623', 768, 170, 384); for (const [z, s] of [[z0, -1], [z1, 1]]) plate(c, 4.0, 0.88, xm, h - 0.2, z + s * 0.14, s < 0 ? Math.PI : 0); plate(c, 4.0, 0.88, x0 - 0.14, h - 0.2, zm, -Math.PI / 2);
    for (let i = 0; i < 2; i++) bx(g, x0 - 1.3, x0 - 0.6, 0, 0.5, zm + 1.1 + i * 1.5, zm + 2.2 + i * 1.5, i ? C.green : C.greenL); solid('office', x0 - 0.05, x1 + 0.05, z0 - 0.05, z1 + 0.05, h); if (env.spots) env.spots.push([x0 - 1.5, zm - 1.6, 8, 0xfff2d6, 0.8, LAMP_LED, 2.8], [xm, z1 + 2, 11, 0xf4f8ff, 0.7, LAMP_LED, 5]); }
}
