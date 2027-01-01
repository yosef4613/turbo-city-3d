// ארבעת ההאנגרים מבחוץ, והמעטפת שלהם מבפנים (r10-cargo): קירות פח, פס חלונות גבוה, גג קשתי עם רצועות אור, דלתות הזזה על מסילות, מספרים
// ושמות. הכול באריח אחד: מהציר, דרך הדלת הפתוחה, רואים את הרצפה, הקירות והמנורות. מה שבתוך — inside.js, רק מקרוב.
import * as THREE from 'three';
import { addDry } from '../../../../shared/dry.js';
import { SLABS } from '../../../../shared/pads.js';
import { LAMP_LED } from '../../lamps.js';
import { flatRect } from '../util.js';
import { C, CUR, F, G, IN, LAMP, LIT, MET, PL, bake } from './kit.js';
import { DOOR, H, T, Z0 } from './plan.js';

const TRACK = (k) => Z0 - 0.3 - k * 0.36; // הקו של כל כנף: ארבע מסילות
/** כנף אחת של דלת הזזה, סביב (0, 0): לוחות פח, שלושה פסי חלונות, פס אזהרה. הפנים לדרום — מוארות */
export function leafGeo(b, w, h, X = 0, Z = 0) {
  const g = b.g, t = 0.13, c0 = g.count; b.bx(X - w / 2, X + w / 2, 0.06, h, Z - t, Z + t, C.shell);
  for (let i = 0; i <= 4; i++) { const x = X - w / 2 + 0.06 + ((w - 0.12) * i) / 4; b.bx(x - 0.06, x + 0.06, 0.06, h, Z - t - 0.05, Z + t + 0.05, C.steelL); }
  for (const y of [0.06, h * 0.33, h * 0.64, h - 0.2]) b.bx(X - w / 2, X + w / 2, y, y + 0.2, Z - t - 0.06, Z + t + 0.06, C.teal);
  for (const y of [h * 0.72, h * 0.72 + 1.5]) for (let i = 0; i < 4; i++) { const x = X - w / 2 + 0.06 + ((w - 0.12) * (i + 0.5)) / 4, q = w / 8 - 0.16; b.bx(x - q, x + q, y, y + 1.2, Z - t - 0.03, Z + t + 0.03, C.glass); }
  const n = Math.round(w / 0.6); for (let i = 0; i < n; i++) b.bx(X - w / 2 + (w * i) / n, X - w / 2 + (w * (i + 1)) / n, 0.3, 0.72, Z - t - 0.02, Z + t + 0.02, i % 2 ? C.black : C.yellow);
  for (let i = c0; i < g.count; i++) if (g.n[i * 3 + 2] > 0.5) { const f = 0.72; g.c[i * 3] *= f; g.c[i * 3 + 1] *= f; g.c[i * 3 + 2] *= f; g.q[i * 4] = IN[0]; g.q[i * 4 + 1] = 1; } // הצד שבתוך האולם
}

function hangar(b, S, h) {
  const { g, bx, quad } = b, { x0, x1, z0, z1, cx, cz, W, eave, head, half, big } = h, Y = h.roof, over = 0.7, seg = big ? 24 : 16, Yo = (x) => Y(Math.max(x0, Math.min(x1, x))) - (x < x0 ? (x0 - x) * 0.3 : x > x1 ? (x - x1) * 0.3 : 0);
  // ---------- הקירות מבחוץ ----------
  const hole = (x) => (h.side && Math.abs(h.side[0] - x) < 1 ? h.side[1] : null), w2 = big ? [13.6, 17] : [8.6, 11];
  const X = (s, a, c) => [Math.min(s < 0 ? x0 + a : x1 - a, s < 0 ? x0 + c : x1 - c), Math.max(s < 0 ? x0 + a : x1 - a, s < 0 ? x0 + c : x1 - c)]; // a..c — פנימה מהקיר; שלילי — החוצה
  for (const s of [-1, 1]) {
    const dz = hole(s < 0 ? x0 : x1), [a, c] = X(s, 0, T), parts = dz == null ? [[z0, z1, -0.1, eave]] : [[z0, dz - DOOR.w / 2, -0.1, eave], [dz - DOOR.w / 2, dz + DOOR.w / 2, DOOR.h, eave], [dz + DOOR.w / 2, z1, -0.1, eave]];
    for (const [p, q, y0, y1] of parts) bx(a, c, y0, y1, p, q, C.shell, MET);
    { const [o, e] = X(s, -0.07, 0); for (const [p, q] of dz == null ? [[z0, z1]] : [[z0, dz - 1.3], [dz + 1.3, z1]]) bx(o, e, -0.1, 1.5, p, q, C.tealD); bx(o, e, eave - 1.1, eave, z0, z1, C.teal); bx(o, e, eave - 1.3, eave - 1.1, z0, z1, C.orange); }
    { const [o, e] = X(s, -0.06, 0); bx(o, e, w2[0], w2[1], z0 + 3, z1 - 3, C.glass, CUR(7841, w2[1] - w2[0])); const [o2, e2] = X(s, -0.14, 0); for (let z = z0 + 3; z < z1 - 2.5; z += 4) bx(o2, e2, w2[0], w2[1], z - 0.08, z + 0.08, C.white); bx(o2, e2, w2[0] - 0.14, w2[0], z0 + 3, z1 - 3, C.white); }
    { const [o, e] = X(s, -0.32, 0); for (let z = z0 + 0.4; z <= z1; z += (z1 - z0 - 0.8) / (big ? 7 : 5)) if (dz == null || Math.abs(z - dz) > 1.6) bx(o, e, -0.1, eave - 1.3, z - 0.2, z + 0.2, C.steelL); }
    S.solid('w' + h.id + s + 'a', a, c, z0, dz == null ? z1 : dz - DOOR.w / 2, eave); if (dz != null) { S.solid('w' + h.id + s + 'b', a, c, dz + DOOR.w / 2, z1, eave); S.solid('w' + h.id + s + 'c', a, c, dz - DOOR.w / 2, dz + DOOR.w / 2, eave, DOOR.h); }
  }
  bx(x0, x1, -0.1, eave, z1 - T, z1, C.shell, MET); bx(x0, x1, -0.1, 1.5, z1, z1 + 0.07, C.tealD); bx(x0, x1, eave - 1.1, eave, z1, z1 + 0.07, C.teal); bx(x0, x1, eave - 1.3, eave - 1.1, z1, z1 + 0.07, C.orange);
  bx(x0 + 4, x1 - 4, w2[0], w2[1], z1, z1 + 0.06, C.glass, CUR(7843, w2[1] - w2[0])); for (let x = x0 + 4; x < x1 - 3.5; x += 4) bx(x - 0.08, x + 0.08, w2[0], w2[1], z1, z1 + 0.14, C.white); S.solid('s' + h.id, x0, x1, z1 - T, z1, h.h);
  // החזית: קיר לצד הפתח, והמשקוף עד הקשת
  for (const s of [-1, 1]) { const a = s < 0 ? x0 : cx + half, c = s < 0 ? cx - half : x1; bx(a, c, -0.1, head, z0, z0 + T, C.shell, MET); S.solid('n' + h.id + s, a, c, z0, z0 + T, head); }
  for (const [z, s] of [[z0, -1], [z0 + T, 1], [z1, 1], [z1 - T, -1]]) for (let i = 0; i < seg; i++) { const a = x0 + (W * i) / seg, c = x0 + (W * (i + 1)) / seg, y = z < cz ? head : eave, inner = (z === z0 + T) || (z === z1 - T), P = [[a, y, z], [c, y, z], [c, Y(c), z], [a, Y(a), z]], q = s > 0 ? P : [P[1], P[0], P[3], P[2]], c0 = g.count; g.quadAuto(...q.map((p) => [p[0], G + p[1], p[2]]), inner ? C.wall : C.shell, inner ? IN : MET, [0, 0], [c - a, 0], [c - a, 3], [0, 3]); if (inner) bake(g, c0, true); }
  // ---------- הגג ----------
  const Th = 0.35, zA = z0 - over, zB = z1 + over; for (let i = 0; i < seg; i++) {
    const a = x0 - over + ((W + over * 2) * i) / seg, c = x0 - over + ((W + over * 2) * (i + 1)) / seg, ya = Yo(a) + Th, yc = Yo(c) + Th, sky = i % 4 === 2 && i > 1 && i < seg - 2;
    g.quadAuto([a, G + ya, zB], [c, G + yc, zB], [c, G + yc, zA], [a, G + ya, zA], C.roof, MET, [a, zB], [c, zB], [c, zA], [a, zA]);
    if (sky) for (let k = 0; k < (big ? 5 : 3); k++) { const d = (z1 - z0) / (big ? 5 : 3), p = z0 + d * k + 2, q = z0 + d * (k + 1) - 2, e = (c - a) * 0.3, A = a + e, D = c - e; g.quadAuto([A, G + Yo(A) + Th + 0.06, q], [D, G + Yo(D) + Th + 0.06, q], [D, G + Yo(D) + Th + 0.06, p], [A, G + Yo(A) + Th + 0.06, p], C.glass, [3, 7849, 3, 1]); const u = [[A, G + Y(A) - 0.05, p], [D, G + Y(D) - 0.05, p], [D, G + Y(D) - 0.05, q], [A, G + Y(A) - 0.05, q]]; g.quadAuto(...u, C.sky, LIT); }
    for (const [z, s] of [[zA, -1], [zB, 1]]) { const P = [[a, ya - 0.75, z], [c, yc - 0.75, z], [c, yc + 0.06, z], [a, ya + 0.06, z]]; quad(s > 0 ? P : [P[1], P[0], P[3], P[2]], C.teal); } // שפת הגג
  }
  for (let i = 0; i < seg; i++) { const a = x0 + (W * i) / seg, c = x0 + (W * (i + 1)) / seg, c0 = g.count; g.quadAuto([a, G + Y(a), z0], [c, G + Y(c), z0], [c, G + Y(c), z1], [a, G + Y(a), z1], C.off.map((v) => v * 0.95), IN); bake(g, c0, true); }
  for (const s of [-1, 1]) { const x = s < 0 ? x0 - over : x1 + over, y = Yo(x), P = [[x, y - 0.4, zA], [x, y - 0.4, zB], [x, y + Th, zB], [x, y + Th, zA]]; quad(s < 0 ? P : [P[1], P[0], P[3], P[2]], C.teal); }
  for (let z = z0 + 7; z < z1 - 4; z += big ? 14 : 12) { b.cyl(cx, h.h + Th, z, 0.9, 0.9, 0.9, 10, C.steelL); b.cyl(cx, h.h + Th + 0.9, z, 1.25, 0.5, 0.45, 10, C.steel); } // מפוחים על הרכס
  // ---------- הפנים של הקירות, העמודים, הרצפה והמנורות ----------
  const from = g.count, band = [[F, 2.4, C.tealL], [2.4, 2.55, C.orange], [2.55, eave * 0.55, C.wall], [eave * 0.55, eave + 0.02, C.off]];
  for (const [ya, yb, c] of band) {
    for (const s of [-1, 1]) { const x = s < 0 ? x0 + T + 0.02 : x1 - T - 0.02, dz = hole(s < 0 ? x0 : x1), R = dz == null ? [[z0 + T, z1 - T, ya, yb]] : [[z0 + T, dz - DOOR.w / 2, ya, yb], [dz + DOOR.w / 2, z1 - T, ya, yb], [dz - DOOR.w / 2, dz + DOOR.w / 2, Math.max(ya, DOOR.h), Math.max(yb, DOOR.h)]]; for (const [p, q, y0, y1] of R) { if (y1 - y0 < 0.01) continue; const P = [[x, y0, q], [x, y0, p], [x, y1, p], [x, y1, q]]; quad(s < 0 ? P : [P[1], P[0], P[3], P[2]], c, IN); } }
    { const z = z1 - T - 0.02; quad([[x1 - T, ya, z], [x0 + T, ya, z], [x0 + T, yb, z], [x1 - T, yb, z]], c, IN); }
    for (const s of [-1, 1]) { const a = s < 0 ? x0 + T : cx + half, c2 = s < 0 ? cx - half : x1 - T, z = z0 + T + 0.02; quad([[a, ya, z], [c2, ya, z], [c2, Math.min(yb, head), z], [a, Math.min(yb, head), z]], c, IN); }
  }
  flatRect(g, x0 + T, z0 - 0.02, x1 - T, z1 - T, G + F, C.floor, IN, 12); bake(g, from, true); SLABS.push({ x0, z0: z0 - 0.02, x1, z1, y: G + F });
  const c1 = g.count; for (const s of [-1, 1]) { const [p, q] = X(s, T, T + 0.5); for (let z = z0 + 0.6; z <= z1; z += (z1 - z0 - 1.2) / (big ? 7 : 5)) { bx(p, q, F, eave - 0.2, z - 0.22, z + 0.22, C.steelL); bx(p, q, F, 1.4, z - 0.24, z + 0.24, C.yellow); } const [u, v] = X(s, T + 0.02, T + 0.1); for (const e of [w2]) bx(u, v, e[0], e[1], z0 + 3, z1 - 3, C.sky, LIT); }
  bx(x0 + 4, x1 - 4, w2[0], w2[1], z1 - T - 0.1, z1 - T - 0.02, C.sky, LIT); for (let x = x0 + 4; x < x1 - 3.5; x += 4) bx(x - 0.1, x + 0.1, w2[0], w2[1], z1 - T - 0.16, z1 - T - 0.02, C.off);
  if (!big) for (let z = z0 + 5; z < z1; z += 9.5) for (let i = 0; i < 12; i++) { const a = x0 + T + ((W - 2 * T) * i) / 12, c = x0 + T + ((W - 2 * T) * (i + 1)) / 12; b.beam(a, Y(a) - 0.25, z, c, Y(c) - 0.25, z, 0.22, C.steelL); b.beam(a, Y(a) - 1.1, z, c, Y(c) - 1.1, z, 0.16, C.steelL); b.beam(a, Y(a) - (i % 2 ? 1.1 : 0.25), z, c, Y(c) - (i % 2 ? 0.25 : 1.1), z, 0.1, C.steelL); }
  bake(g, c1);
  const nl = big ? 6 : 4; for (let i = 0; i < nl; i++) for (let j = 0; j < (big ? 6 : 4); j++) { const x = x0 + (W * (i + 0.5)) / nl, z = z0 + ((z1 - z0) * (j + 0.5)) / (big ? 6 : 4), y = Y(x) - 1.9; bx(x - 0.7, x + 0.7, y, y + 0.14, z - 0.7, z + 0.7, C.lamp, LIT, { bottom: true }); if ((i + j) % 2 === 0) S.flood(x, z, y); }
  // ---------- הדלתות הגדולות: קורת המסילות, עמודי הקצה, והמסילות ברצפה ----------
  const o = half + h.leaf + 0.25, zf = TRACK(3) - 0.35; bx(cx - o, cx + o, head, head + 0.95, zf, z0 - 0.02, C.teal, PL, { bottom: true }); bx(cx - o, cx + o, head + 0.3, head + 0.46, zf - 0.04, zf, C.orange); for (const s of [-1, 1]) { const x = cx + s * (o - 0.1); bx(x - 0.28, x + 0.28, -0.1, head, zf, zf + 0.5, C.teal); bx(x - 0.28, x + 0.28, -0.1, head, z0 - 0.45, z0, C.teal); S.solid('pf' + h.id + s, x - 0.28, x + 0.28, zf, zf + 0.5, head); for (let k = 0; k < 6; k++) bx(x - 0.3, x + 0.3, k * 0.35, k * 0.35 + 0.35, zf - 0.03, zf, k % 2 ? C.black : C.yellow); }
  for (let k = 0; k < 4; k++) bx(cx - o, cx + o, 0.1, F + 0.012, TRACK(k) - 0.05, TRACK(k) + 0.05, C.steel); S.solid('hd' + h.id, cx - o, cx + o, zf, z0 + T, h.h, head);
  if (h.enter) for (const s of [-1, 1]) { for (let k = 0; k < 4; k++) leafGeo(b, h.leaf, head - 0.02, cx + s * (half + h.leaf / 2 + 0.06 * k), TRACK(k)); S.solid('lf' + h.id + s, cx + s * (half + h.leaf / 2) - h.leaf / 2, cx + s * (half + h.leaf / 2) + h.leaf / 2 + 0.2, TRACK(3) - 0.2, z0, head); }
  // ---------- תאורת קיר, אורות מכשול ----------
  for (const s of [-1, 0, 1]) { const x = cx + s * half * 0.72, y = head + 1.5; if (y > Y(x) - 0.3) continue; bx(x - 0.9, x + 0.9, y, y + 0.3, zf - 0.5, z0, C.dark); bx(x - 0.8, x + 0.8, y - 0.07, y, zf - 0.45, zf + 0.1, C.cool, LAMP, { bottom: true }); S.spot(x, z0 - 8, big ? 32 : 26, 10); }
  for (const s of [-1, 1]) for (let z = z0 + 20; z < z1; z += 20) { const [p, q] = X(s, -0.7, 0); if (h.side && s * (h.side[0] - cx) > 0 && Math.abs(z - h.side[1]) < 4) continue; bx(p, q, 6.4, 6.65, z - 0.4, z + 0.4, C.dark); bx(p + 0.05, q - 0.05, 6.33, 6.4, z - 0.34, z + 0.34, C.cool, LAMP, { bottom: true }); S.spot(s < 0 ? x0 - 2 : x1 + 2, z, 14, 6.3); }
  for (const z of [z0 + 1, z1 - 1]) { b.cyl(cx, h.h + Th, z, 0.06, 0.06, 1.1, 6, C.steel); b.cyl(cx, h.h + Th + 1.1, z, 0.2, 0.16, 0.34, 8, C.red, LAMP); S.halos.push([cx, G + h.h + Th + 1.35, z, 0xff2010, 2.6]); }
  // ---------- הדלת הקטנה: משקוף, כנף פתוחה, גגון ואור ----------
  if (h.side) { const s = h.side[0] < cx ? -1 : 1, z = h.side[1], w = DOOR.w / 2, [p, q] = X(s, -0.14, T + 0.1); for (const e of [-1, 1]) bx(p, q, 0, DOOR.h + 0.16, z + e * (w + 0.07) - 0.07, z + e * (w + 0.07) + 0.07, C.orange); bx(p, q, DOOR.h, DOOR.h + 0.16, z - w, z + w, C.orange, PL, { bottom: true }); const [o1, o2] = X(s, -2, 0); bx(o1, o2, 2.95, 3.12, z - 1.9, z + 1.9, C.teal, PL, { bottom: true }); bx(o1 + 0.5, o2 - 0.5, 2.9, 2.95, z - 0.6, z + 0.6, C.cool, LAMP, { bottom: true }); const [l1, l2] = X(s, -1.95, -0.02); bx(l1, l2, 0.06, DOOR.h - 0.04, z + w + 0.16, z + w + 0.22, C.teal); bx(l1 + 0.4, l2 - 0.4, 1.3, 2.1, z + w + 0.14, z + w + 0.24, C.glass); S.solid('dl' + h.id, l1, l2, z + w + 0.12, z + w + 0.26, DOOR.h); S.spot(s < 0 ? x0 - 1.4 : x1 + 1.4, z, 9, 2.9);
    S.plate(S.title('כניסת עובדים', h.id, 512, 130, 256), 3.2, 0.8, (s < 0 ? x0 : x1) + s * 0.12, 3.75, z, (s * Math.PI) / 2, [0.25, 1]); }
  // ---------- השמות והמספרים ----------
  const main = S.title(h.name, h.id, big ? 1400 : 1000, 180, big ? 1000 : 640), sw = big ? 32 : 17, sh = (sw * 180) / (big ? 1400 : 1000), sy = head + 1.35 + sh / 2; bx(cx - sw / 2 - 0.25, cx + sw / 2 + 0.25, sy - sh / 2 - 0.2, sy + sh / 2 + 0.2, zA - 0.3, z0, C.tealD); S.plate(main, sw, sh, cx, sy, zA - 0.33, Math.PI, [0.25, 1]);
  const num = S.num(h.id); bx(cx - 11.3, cx + 11.3, eave * 0.42 - 1.7, eave * 0.42 + 1.7, z1 + 0.07, z1 + 0.24, C.tealD); S.plate(main, 22, big ? 2.83 : 3.1, cx, eave * 0.42, z1 + 0.27, 0, [0.22, 1]);
  if (h.enter) for (const s of [-1, 1]) S.plate(num, 7, 7, cx + s * (half + h.leaf / 2 + 0.18), 10.2, TRACK(3) - 0.24, Math.PI, [0.12, 0.6]);
  { const q = new THREE.PlaneGeometry(big ? 13 : 8, big ? 13 : 8); q.rotateX(-Math.PI / 2); q.rotateY(Math.PI); S.geo(num, q, cx, h.h + Th + (big ? 0.3 : 0.2), cz + (big ? 4 : 3), [0.05, 0.25]); } // על הגג, למי שרואה מהאוויר
  addDry('maint-' + h.id, [[x0, z0], [x1, z0], [x1, z1], [x0, z1]], G - 1, G + eave);
  // ---------- משולשי התנגשות לקרן: כלי טיס ומצלמה ----------
  const t = [], q4 = (a, c, d, e) => t.push(a, c, d, a, d, e), N = 10; for (let i = 0; i < N; i++) { const a = x0 + (W * i) / N, c = x0 + (W * (i + 1)) / N; q4([a, G + Y(a) + Th, z0], [c, G + Y(c) + Th, z0], [c, G + Y(c) + Th, z1], [a, G + Y(a) + Th, z1]); }
  const wall = (ax, az, bxx, bz, y0, y1) => q4([ax, G + y0, az], [bxx, G + y0, bz], [bxx, G + y1, bz], [ax, G + y1, az]); for (const x of [x0, x1]) { const d = hole(x); if (d == null) wall(x, z0, x, z1, 0, eave); else { wall(x, z0, x, d - DOOR.w / 2, 0, eave); wall(x, d + DOOR.w / 2, x, z1, 0, eave); wall(x, d - DOOR.w / 2, x, d + DOOR.w / 2, DOOR.h, eave); } } wall(x0, z1, x1, z1, 0, h.h); wall(x0, z0, x1, z0, head, h.h); wall(x0, z0, cx - half, z0, 0, head); wall(cx + half, z0, x1, z0, 0, head); S.tris(t.flat());
}
export { TRACK };

export function buildShell(b, S) { for (const h of Object.values(H)) hangar(b, S, h); }
