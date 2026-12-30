// מה שעומד על הדק ולא זז (r8-park): הבסיסים של המתקנים, תעלת המים, רחבת המכוניות, הדוכנים, ספסלים, שולחנות ועציצים.
import * as THREE from 'three';
import { K } from '../materials.js';
import { F, PARK, STALLS, STALL_Z, flumeTrack } from './plan.js';
import { C, PL, LIT, LAMP, GLOW, BULB, HUES, slab } from './parts.js';
import { SHIP_Y } from './rides2.js';

export function buildGrounds({ B, H, crowd }) {
  const { g, box, solid, disc, deck, sign, text, bulbs, fence, sweep, at, lights } = B.tools, TAU = Math.PI * 2, face = Math.PI; void H; void at;
  const north = (t, sub, bg, w, h, x, y, z, px = 512) => sign(text(t, sub, bg), w, h, x, y, z, face, px); // שלט שפונה צפונה
  const ride = (t, sub, bg, x, z, rot) => { // שלט מתקן: לוח על שתי רגליים, 2.4 מ'
    const c = Math.cos(rot), s = Math.sin(rot); for (const o of [-1.25, 1.25]) box(x + c * o, F, z - s * o, 0.12, 0.12, 2.0, C.navy); g.box(x, F + 1.6, z, 3.1, 0.12, 0.98, -rot, C.navy, PL, { bottom: true }); sign(text(t, sub, bg), 3, 0.88, x + s * 0.075, F + 2.09, z + c * 0.075, rot, 512); };

  // ---------- קרוסלה ----------
  { const A = PARK.carousel; g.cyl(A.x, F, A.z, 7.9, 7.7, 0.12, 28, C.navy, PL, { topCol: C.cream });
    const n = 28; for (let k = 0; k < n; k++) { const a = (k / n) * TAU, b = ((k + 1) / n) * TAU, p = (q) => [A.x + Math.cos(q) * 8.6, A.z + Math.sin(q) * 8.6], u = p(a), v = p(b); if (k === 0 || k === n - 1 || k === 13 || k === 14) continue; box(u[0], F, u[1], 0.1, 0.1, 0.95, C.gold, LIT); g.beam(u[0], F + 0.92, u[1], v[0], F + 0.92, v[1], 0.08, C.gold, LIT); slab(g, [u[0], F + 0.1, u[1]], [v[0], F + 0.1, v[1]], [v[0], F + 0.6, v[1]], [u[0], F + 0.6, u[1]], k % 2 ? C.red : C.cream, LIT); }
    disc(A.x, A.z, 8.5, F - 0.4, F + 5, 'carousel', 20); ride('קרוסלת הסוסים', 'לכל המשפחה · ₪10', '#7A4BB5', A.x + 9.6, A.z - 5.2, Math.PI / 2); lights.push({ x: A.x + 10, z: A.z, y: F + 5.5, h: 5.5, sel: 1, r: 13 }, { x: A.x - 10, z: A.z, y: F + 5.5, h: 5.5, sel: 1, r: 13 }); }

  // ---------- מכוניות מתנגשות: רצפת פלדה, סף, עמודים, גג ורשת נורות ----------
  { const A = PARK.bumper, x0 = A.x - A.hx, x1 = A.x + A.hx, z0 = A.z - A.hz, z1 = A.z + A.hz;
    g.quadAuto([x0, F + 0.05, z1], [x1, F + 0.05, z1], [x1, F + 0.05, z0], [x0, F + 0.05, z0], C.steelD, PL);
    for (let i = 0; i < 6; i++) { const x = x0 + 2.1 + i * 4.17; g.quadAuto([x - 0.9, F + 0.056, A.z + 1.6], [x + 0.9, F + 0.056, A.z + 1.6], [x + 0.9, F + 0.056, A.z - 1.6], [x - 0.9, F + 0.056, A.z - 1.6], [C.teal, C.navy][i % 2], PL); }
    for (const [a, b, c, d] of [[x0, z0, x1, z0], [x1, z1, x0, z1], [x0, z1, x0, z0], [x1, z0, x1, z1]]) { const ax = a === c, m = [(a + c) / 2, (b + d) / 2], L = Math.abs(c - a) + Math.abs(d - b); box(m[0], F, m[1], ax ? 0.35 : L + 0.35, ax ? L : 0.35, 0.42, C.red, LIT, { topCol: C.yellow }); solid(m[0] - (ax ? 0.2 : L / 2), m[0] + (ax ? 0.2 : L / 2), m[1] - (ax ? L / 2 : 0.2), m[1] + (ax ? L / 2 : 0.2), F - 0.3, F + 1.2, 'bumper'); }
    for (const x of [x0, A.x, x1]) for (const z of [z0, z1]) g.cyl(x, F, z, 0.22, 0.2, 4.1, 10, C.cream, LIT, { noTop: true });
    // הגג: משטח דק בשיפוע קל לשני הצדדים, שוליים בפסים
    const y = F + 4.1, e = 1.1; for (const s of [-1, 1]) for (let i = 0; i < 10; i++) { const xa = x0 - e + ((x1 - x0 + 2 * e) * i) / 10, xb = x0 - e + ((x1 - x0 + 2 * e) * (i + 1)) / 10, zz = A.z + s * (A.hz + e), c = i % 2 ? C.cream : C.blue; if (s > 0) { g.quadAuto([xa, y, zz], [xb, y, zz], [xb, y + 1.5, A.z], [xa, y + 1.5, A.z], c, LIT); g.quadAuto([xa, y - 0.05, A.z], [xb, y - 0.05, A.z], [xb, y - 0.05, zz], [xa, y - 0.05, zz], C.sky, LIT); } else { g.quadAuto([xa, y + 1.5, A.z], [xb, y + 1.5, A.z], [xb, y, zz], [xa, y, zz], c, LIT); g.quadAuto([xa, y - 0.05, zz], [xb, y - 0.05, zz], [xb, y - 0.05, A.z], [xa, y - 0.05, A.z], C.sky, LIT); } slab(g, [xa, y - 0.6, zz], [xb, y - 0.6, zz], [xb, y + 0.02, zz], [xa, y + 0.02, zz], i % 2 ? C.red : C.yellow, LIT); }
    for (const x of [x0 - e, x1 + e]) { slab(g, [x, y - 0.6, A.z - A.hz - e], [x, y - 0.6, A.z + A.hz + e], [x, y, A.z + A.hz + e], [x, y, A.z - A.hz - e], C.red, LIT); g.triAuto([x, y, A.z - A.hz - e], [x, y, A.z + A.hz + e], [x, y + 1.5, A.z], C.yellow, LIT); g.triAuto([x, y, A.z + A.hz + e], [x, y, A.z - A.hz - e], [x, y + 1.5, A.z], C.yellow, LIT); }
    for (const s of [-1, 1]) bulbs(x0 - e, y - 0.3, A.z + s * (A.hz + e + 0.06), x1 + e, y - 0.3, A.z + s * (A.hz + e + 0.06), 30, 0, 0.17);
    for (let i = 0; i < 4; i++) for (const s of [-1, 1]) box(A.x - 9.6 + i * 6.4, y - 0.2, A.z + s * 3.6, 1.6, 0.3, 0.1, BULB[0], GLOW, { bottom: true });
    sign(text('מכוניות מתנגשות', 'נוהגים בעצמכם · ₪15', '#EF7A1C', '#FFFFFF', '#1E3A70'), 10, 1.5, A.x, y + 1.05, z1 + e + 0.05, 0, 1024); box(A.x, y + 0.25, z1 + e - 0.04, 10.3, 0.12, 1.65, C.navy); lights.push({ x: A.x - 6, z: A.z, y: F + 4, h: 4, sel: 2, r: 12 }, { x: A.x + 6, z: A.z, y: F + 4, h: 4, sel: 2, r: 12 }); }

  // ---------- ספינת הנדנדה: שני שערי Λ, הציר ביניהם ----------
  { const A = PARK.ship, y = SHIP_Y; for (const s of [-1, 1]) { const x = A.x + s * 2.5; for (const z of [-6.4, 6.4]) { g.beam(x + s * 0.5, F, A.z + z, x, y, A.z, 0.55, C.navy, LIT); for (let k = 1; k < 9; k++) { const t = k / 9; box(x + s * (0.5 * (1 - t) + 0.32), F + (y - F) * t, A.z + z * (1 - t), 0.14, 0.18, 0.18, BULB[k % 5], LAMP); } } box(x + s * 0.5, F, A.z, 0.9, 13.6, 0.2, C.redD); g.cyl(x, y - 0.55, A.z, 0.62, 0.62, 1.1, 12, C.gold, LIT); }
    g.beam(A.x - 2.5, y, A.z, A.x + 2.5, y, A.z, 0.36, C.steelD, PL);
    for (const s of [-1, 1]) { const x = A.x + s * 3.6; for (const [a, b] of [[-11, -2.4], [2.4, 11]]) fence(x, A.z + a, x, A.z + b, 'ship', F, C.red); fence(A.x - 3.6, A.z + s * 11, A.x + 3.6, A.z + s * 11, 'ship', F, C.red); }
    solid(A.x - 1.6, A.x + 1.6, A.z - 6, A.z + 6, F - 0.2, F + 2.2, 'ship'); ride('ספינת הסערה', '62 מעלות לכל צד · ₪15', '#9E1F1B', A.x + 5.4, A.z - 5, Math.PI / 2); lights.push({ x: A.x + 6, z: A.z, y: F + 5, h: 5, sel: 1, r: 13 }); }

  // ---------- מגלשת המים ----------
  { const T = flumeTrack(), wall = (a, h, c) => sweep(g, T, a, h, 0.05, 0.36, c, LIT, 1.2);
    wall(-0.98, 0.2, C.blue); wall(0.98, 0.2, C.blue); sweep(g, T, 0, -0.2, 1.0, 0.05, C.sky, PL, 1.2); sweep(g, T, 0, 0.08, 0.93, 0.012, C.water, [K.PLAIN, 0, 3, 0.15], 1.2);
    // הבריכה שבסוף המפל
    const px0 = 803, px1 = 815.5, pz0 = 1434.9, pz1 = 1441.2; for (const [a, b, c, d] of [[px0, pz0, px1, pz0], [px0, pz1, px1, pz1], [px0, pz0, px0, pz1], [px1, pz0, px1, pz1]]) if (!(a === c)) box((a + c) / 2, F, (b + d) / 2, c - a + 0.3, 0.3, 1.0, C.teal, LIT, { topCol: C.cream }); else for (const [e, f] of [[pz0, 1436.9], [1439.2, pz1]]) box(a, F, (e + f) / 2, 0.3, f - e, 1.0, C.teal, LIT, { topCol: C.cream });
    g.quadAuto([px0, F + 0.72, pz1], [px1, F + 0.72, pz1], [px1, F + 0.72, pz0], [px0, F + 0.72, pz0], C.water, [K.PLAIN, 0, 3, 0.15]);
    let last = -9; const low = (x, z, own) => { for (let j = 0; j < T.N; j += 2) { let q = Math.abs(j - own); q = Math.min(q, T.N - q); if (q > 10 && T.y[j] < T.y[own] - 1 && Math.hypot(T.x[j] - x, T.z[j] - z) < 1.5) return true; } return false; };
    for (let i = 0; i < T.N; i++) { const s = i * T.ds, h = T.y[i] - F; if (h < 1.6 || s - last < 3.6) continue; for (const o of [0, 1.7, -1.7]) { const x = T.x[i] + T.r[i * 3] * o, z = T.z[i] + T.r[i * 3 + 2] * o; if (low(x, z, i)) continue; g.cyl(x, F, z, 0.2, 0.17, h - 0.25 - Math.abs(o) * 0.3, 8, C.cream, LIT, { noTop: true }); if (o) g.beam(x, F + h - 0.3 - Math.abs(o) * 0.3, z, T.x[i], F + h - 0.2, T.z[i], 0.2, C.cream, LIT); last = s; break; } }
    for (let i = 0; i < T.N; i += 5) if (T.y[i] - F > 1) for (const a of [-1, 1]) { const p = at(T, i, a * 1.06, 0.5); box(p[0], p[1], p[2], 0.14, 0.14, 0.14, BULB[2], LAMP, { bottom: true }); }
    // הרציף (דרום): עולים במזרח, יורדים במערב
    box(818.7, F, 1458.75, 19, 3.1, 0.35, C.navy, PL, { topCol: C.woodL }); deck(809.2, 828.2, 1457.2, 1460.3, F + 0.35); for (const [a, b] of [[809.4, 813.6], [815.4, 818.2]]) fence(a, 1457.3, b, 1457.3, 'flume', F + 0.35, C.blue);
    solid(798.4, 832.2, 1434.6, 1457.1, F - 0.3, F + 2.2, 'flume'); fence(798.2, 1434.4, 832.4, 1434.4, 'flume', F, C.blue); fence(832.4, 1434.4, 832.4, 1457, 'flume', F, C.blue); fence(798.2, 1434.4, 798.2, 1457, 'flume', F, C.blue);
    ride('מפל הטיילת', 'מגלשת מים בסירה · ₪20', '#1B6FAE', 829.9, 1458.8, 0); lights.push({ x: 820, z: 1460, y: F + 5, h: 4.5, sel: 2, r: 13 }, { x: 809, z: 1439, y: F + 6, h: 6, sel: 2, r: 13 });
    // סלעים ודשא סביב המפל
    for (const [x, z, r] of [[801, 1436.6, 1.2], [816.6, 1435.9, 1], [829.8, 1436.6, 1.3], [826, 1447.8, 1.1], [808, 1454, 1], [830, 1453, 1]]) { g.cyl(x, F, z, r, r * 0.45, r * 0.95, 6, C.steelD, PL, { flat: true }); g.cyl(x + r * 0.9, F, z + 0.4, r * 0.7, r * 0.2, r * 0.8, 7, C.green, PL, { flat: true }); } }

  // ---------- שני המגרשים למתקנים שקונים ----------
  for (const [A, r, id] of [[PARK.chairs, 5.4, 'chairs'], [PARK.tower, 3.7, 'tower']]) {
    const n = 20; g.cyl(A.x, F, A.z, r, r, 0.06, n, C.green, PL); for (let k = 0; k < n; k++) { const a = (k / n) * TAU, b = ((k + 1) / n) * TAU, u = [A.x + Math.cos(a) * r, A.z + Math.sin(a) * r], v = [A.x + Math.cos(b) * r, A.z + Math.sin(b) * r]; slab(g, [u[0], F, u[1]], [v[0], F, v[1]], [v[0], F + 0.55, v[1]], [u[0], F + 0.55, u[1]], k % 2 ? C.yellow : C.cream, LIT); g.beam(u[0], F + 0.6, u[1], v[0], F + 0.6, v[1], 0.1, C.woodL, PL); }
    disc(A.x, A.z, r, F - 0.3, F + 2.4, id, 14); lights.push({ x: A.x, z: A.z + r + 2, y: F + 5, h: 5, sel: 1, r: 12 });
  }
  ride('כיסאות מעופפים', 'מתקן של בעל הפארק', '#129A94', PARK.chairs.x - 4.6, PARK.chairs.z + 6.6, 0); ride('מגדל הנפילה', 'מתקן של בעל הפארק', '#D9342B', PARK.tower.x - 4.8, PARK.tower.z + 4.4, 0);

  // ---------- בית המנוע של רכבת ההרים, ומשגרי הזיקוקים בשפה המערבית ----------
  { const x = 793.2, z = 1403.6; box(x, F, z, 2.2, 1.5, 1.15, C.steelD, PL, { topCol: C.steel }); box(x, F + 1.15, z, 1.5, 0.9, 0.35, C.red, LIT); g.cyl(x + 1.25, F + 0.25, z, 0.12, 0.12, 0.9, 8, C.dark, PL); for (let k = 0; k < 10; k++) { const a = (k / 10) * TAU; g.box(x - 1.14, F + 0.62 + Math.sin(a) * 0.42, z + Math.cos(a) * 0.42, 0.08, 0.14, 0.14, 0, C.yellow, LIT, { bottom: true }); } solid(x - 1.2, x + 1.35, z - 0.8, z + 0.8, F - 0.3, F + 1.5, 'motor'); sign(text('חדר מנוע', 'לצוות בלבד', '#23272E'), 1.3, 0.42, x, F + 0.7, z + 0.77, 0, 256); }
  for (const z of [1425, 1450, 1478]) { box(790.6, F, z, 1.1, 2.0, 0.5, C.navy, LIT); for (let k = 0; k < 5; k++) g.cyl(790.6, F + 0.45, z - 0.76 + k * 0.38, 0.13, 0.13, 0.62, 8, HUES[k], LIT, { topCol: C.dark }); solid(790, 791.2, z - 1, z + 1, F - 0.3, F + 1.2, 'launcher'); }

  // ---------- הדוכנים ----------
  const W = 5.4, z0 = STALL_Z, z1 = z0 + 3.6, hue = (h) => C[h] || C.red;
  STALLS.forEach((s, i) => {
    const x = s.x, c = hue(s.hue), y = F; if (s.id !== 'hammer') {
      box(x, y, z0 + 0.35, W - 0.2, 0.7, 1.0, c, LIT, { topCol: C.woodL }); for (let k = 0; k < 9; k += 2) box(x - W / 2 + 0.42 + k * 0.57, y + 0.08, z0 - 0.012, 0.5, 0.03, 0.84, C.cream, LIT); // דלפק בפסים
      box(x, y, z1 - 0.06, W - 0.2, 0.12, 3.0, C.cream, LIT); for (const q of [-1, 1]) { box(x + q * (W / 2 - 0.12), y, z0 + 1.9, 0.1, 3.4, 3.0, C.cream, LIT); box(x + q * (W / 2 - 0.12), y, z0 + 0.06, 0.16, 0.16, 3.05, c, LIT); }
      const n = 9; for (let k = 0; k < n; k++) { const xa = x - W / 2 + (W * k) / n, xb = xa + W / n, q = k % 2 ? C.cream : c; g.quadAuto([xb, y + 3.0, z0 - 1.0], [xa, y + 3.0, z0 - 1.0], [xa, y + 3.75, z0 + 1.2], [xb, y + 3.75, z0 + 1.2], q, LIT); g.quadAuto([xa, y + 2.97, z0 - 1.0], [xb, y + 2.97, z0 - 1.0], [xb, y + 3.7, z0 + 1.2], [xa, y + 3.7, z0 + 1.2], C.cream, LIT); g.quadAuto([xb, y + 3.75, z0 + 1.2], [xa, y + 3.75, z0 + 1.2], [xa, y + 3.0, z1], [xb, y + 3.0, z1], q, LIT); slab(g, [xa, y + 2.62, z0 - 1.02], [xb, y + 2.62, z0 - 1.02], [xb, y + 3.02, z0 - 1.02], [xa, y + 3.02, z0 - 1.02], k % 2 ? c : C.cream, LIT); }
      box(x, y + 3.35, z0 - 0.2, 4.7, 0.14, 0.98, C.navy, PL, { bottom: true }); north(s.name, s.kind === 'game' ? 'משחק · ₪10' : 'כשר', { green: '#2C6E36', red: '#9E1F1B', orange: '#C75A10', purple: '#5B3690', blue: '#1B5FA8', teal: '#0B6460', yellow: '#B27A08' }[s.hue], 4.55, 0.86, x, y + 3.84, z0 - 0.28);
      bulbs(x - 2.4, y + 4.42, z0 - 0.2, x + 2.4, y + 4.42, z0 - 0.2, 10, 0, 0.15); solid(x - W / 2, x + W / 2, z0, z1, F - 0.3, F + 3, 'stall'); lights.push({ x, z: z0 - 0.7, y: F + 2.9, h: 2.9, sel: 1, r: 8 });
      box(x, y + 2.85, z0 + 1.6, 1.4, 0.2, 0.08, BULB[0], GLOW, { bottom: true });
      crowd.addStand(x + (i % 2 ? 1.5 : -1.5), z0 + 1.5, Math.PI, 'staff');
    }
    const shelf = (yy) => box(x, y + yy, z1 - 0.34, W - 0.6, 0.44, 0.05, C.wood, PL, { bottom: true });
    const bear = (bx, by, bz, h2, k = 1) => { box(bx, by, bz, 0.2 * k, 0.16 * k, 0.24 * k, h2); box(bx, by + 0.24 * k, bz, 0.17 * k, 0.15 * k, 0.16 * k, h2); for (const q of [-1, 1]) { box(bx + q * 0.075 * k, by + 0.39 * k, bz, 0.06 * k, 0.05 * k, 0.05 * k, h2); box(bx + q * 0.07 * k, by, bz - 0.12 * k, 0.07 * k, 0.12 * k, 0.07 * k, h2); } box(bx, by + 0.27 * k, bz - 0.09 * k, 0.08 * k, 0.05 * k, 0.06 * k, C.cream); };
    if (s.kind === 'game' && s.id !== 'hammer') { shelf(1.5); shelf(2.2); for (let k = 0; k < 7; k++) { bear(x - 2.1 + k * 0.7, y + 1.55, z1 - 0.34, HUES[(k + i) % 8]); if (k % 2) bear(x - 2.1 + k * 0.7, y + 2.25, z1 - 0.34, HUES[(k * 3 + i) % 8], 0.9); else { g.cyl(x - 2.1 + k * 0.7, y + 2.25, z1 - 0.34, 0.06, 0.13, 0.26, 8, C.gold, LIT); } } }
    if (s.id === 'hoops') for (const q of [-1.3, 1.3]) { box(x + q, y + 1.72, z1 - 0.72, 0.9, 0.05, 0.62, C.white, LIT); g.beam(x + q, y, z1 - 0.62, x + q, y + 1.8, z1 - 0.62, 0.08, C.steelD, PL); for (let k = 0; k < 10; k++) { const a = (k / 10) * TAU, b = ((k + 1) / 10) * TAU; g.beam(x + q + Math.cos(a) * 0.21, y + 1.8, z1 - 0.98 + Math.sin(a) * 0.21, x + q + Math.cos(b) * 0.21, y + 1.8, z1 - 0.98 + Math.sin(b) * 0.21, 0.035, C.orange, LIT); } }
    if (s.id === 'rings') { box(x, y, z0 + 2.1, 3.6, 1.5, 0.75, C.purple, LIT, { topCol: C.woodL }); for (const [a, b] of RING_PEGS) { g.cyl(x + a, y + 0.75, z0 + 2.1 + b, 0.05, 0.04, 0.38, 8, C.cream, LIT); g.cyl(x + a, y + 0.75, z0 + 2.1 + b, 0.12, 0.12, 0.03, 10, C.red, LIT); } }
    if (s.id === 'ducks') { g.cyl(x, y, z0 + 2.0, 1.45, 1.45, 0.75, 20, C.blue, LIT, { noTop: true }); g.cyl(x, y + 0.75, z0 + 2.0, 1.5, 1.5, 0.05, 20, C.cream, LIT, { topCol: C.water }); }
    if (s.id === 'hammer') { // מגדל הכוח: לוח גובה, פעמון, ובסיס
      box(x, y, z0 + 1.2, 2.2, 2.2, 0.22, C.navy, PL, { topCol: C.wood }); box(x, y + 0.22, z0 + 1.7, 0.95, 0.3, 6.1, C.cream, LIT); for (let k = 0; k < 10; k++) { box(x - 0.36, y + 0.7 + k * 0.55, z0 + 1.53, 0.2, 0.05, 0.4, [C.green, C.yellow, C.orange, C.red][Math.min(3, k >> 1)], LIT); box(x + 0.36, y + 0.82 + k * 0.55, z0 + 1.53, 0.14, 0.05, 0.14, BULB[k % 5], LAMP); }
      box(x, y + 6.3, z0 + 1.7, 1.5, 0.34, 0.75, C.red, LIT); g.cyl(x, y + 5.95, z0 + 1.45, 0.3, 0.12, 0.3, 12, C.gold, LIT); g.cyl(x, y + 0.22, z0 + 0.7, 0.34, 0.3, 0.32, 12, C.dark, PL, { topCol: C.red }); north('פטיש הכוח', 'משחק · ₪10', '#9E1F1B', 2.4, 0.6, x, y + 6.68, z0 + 1.51); box(x, y + 6.33, z0 + 1.58, 2.5, 0.1, 0.7, C.navy); solid(x - 0.6, x + 0.6, z0 + 0.3, z0 + 2.2, F - 0.2, F + 3, 'hammer'); lights.push({ x, z: z0 - 0.5, y: F + 4, h: 4, sel: 1, r: 9 }); crowd.addStand(x + 1.9, z0 + 1.2, Math.PI, 'staff'); }
    if (s.id === 'popcorn') { box(x, y + 1.0, z0 + 0.4, 0.9, 0.55, 0.12, C.red, LIT); for (const [a, b] of [[-0.42, -0.24], [0.42, -0.24], [-0.42, 0.24], [0.42, 0.24]]) box(x + a, y + 1.12, z0 + 0.4 + b, 0.05, 0.05, 0.75, C.gold, LIT); box(x, y + 1.12, z0 + 0.42, 0.78, 0.42, 0.34, C.cream, GLOW); box(x, y + 1.87, z0 + 0.4, 1.0, 0.62, 0.22, C.red, LIT); for (let k = 0; k < 4; k++) g.cyl(x + 1 + k * 0.28, y + 1.0, z0 + 0.35, 0.07, 0.1, 0.24, 6, k % 2 ? C.red : C.cream, LIT); }
    if (s.id === 'falafel') { for (let k = 0; k < 6; k++) { box(x - 1.6 + k * 0.5, y + 1.0, z0 + 0.38, 0.42, 0.44, 0.09, C.steel); box(x - 1.6 + k * 0.5, y + 1.08, z0 + 0.38, 0.36, 0.38, 0.06, [C.woodD, C.red, C.green, C.cream, C.purple, C.yellow][k]); } g.cyl(x + 1.7, y + 1.0, z0 + 0.4, 0.26, 0.26, 0.36, 12, C.steel, PL, { topCol: C.gold }); }
    if (s.id === 'icecream') { for (let k = 0; k < 8; k++) g.cyl(x - 1.5 + (k % 4) * 0.5, y + 1.0, z0 + 0.22 + (k >> 2) * 0.34, 0.17, 0.17, 0.1, 10, C.steel, PL, { topCol: [C.cream, C.pink, C.woodD, C.green, C.yellow, C.sky, C.purple, C.orange][k] }); g.cyl(x + 1.5, y + 1.0, z0 + 0.35, 0.05, 0.2, 0.5, 8, C.woodL, PL); g.cyl(x + 1.5, y + 1.5, z0 + 0.35, 0.24, 0.05, 0.42, 10, C.pink, LIT); }
    if (s.id === 'drinks') for (let k = 0; k < 3; k++) { g.cyl(x - 1.2 + k * 0.9, y + 1.0, z0 + 0.38, 0.22, 0.22, 0.55, 12, [C.orange, C.red, C.green][k], [K.PLAIN, 0, 3, 0.5], { topCol: C.steel }); for (let q = 0; q < 3; q++) g.cyl(x + 1.5 + (q % 2) * 0.24, y + 1.0, z0 + 0.25 + q * 0.13, 0.1, 0.1, 0.18, 7, C.orange, LIT); }
  });

  // ---------- פינת ישיבה, ספסלים ועציצים ----------
  for (const [x, z] of [[806, 1419], [812, 1424], [803, 1427.5], [813, 1416.5]]) { g.cyl(x, F, z, 0.08, 0.08, 0.72, 6, C.steelD, PL, { noTop: true }); g.cyl(x, F + 0.72, z, 0.72, 0.72, 0.06, 12, C.woodL, PL, { topCol: C.woodL }); g.cyl(x, F + 0.72, z, 0.03, 0.03, 1.7, 5, C.steelD, PL, { noTop: true }); const c = HUES[Math.round(x) % 8]; for (let k = 0; k < 8; k++) { const a = (k / 8) * TAU, b = ((k + 1) / 8) * TAU, u = [x + Math.cos(a) * 1.5, F + 2.25, z + Math.sin(a) * 1.5], v = [x + Math.cos(b) * 1.5, F + 2.25, z + Math.sin(b) * 1.5]; slab(g, u, v, [x, F + 2.8, z], [x, F + 2.8, z], k % 2 ? c : C.cream, LIT); }
    for (let k = 0; k < 4; k++) { const a = k * 1.57 + 0.78, sx = x + Math.cos(a) * 1.15, sz = z + Math.sin(a) * 1.15; g.cyl(sx, F, sz, 0.2, 0.22, 0.45, 8, c, LIT); if (k < 3) crowd.addStand(sx, sz, Math.atan2(x - sx, z - sz), k === 0 ? 'man' : 'kid', 1, F + 0.45); } disc(x, z, 0.75, F - 0.2, F + 1, 'table', 8); }
  const bench = (x, z, rot) => { const c = Math.cos(rot), s = Math.sin(rot); g.box(x, F + 0.42, z, 1.9, 0.5, 0.07, rot, C.woodL, PL, { bottom: true }); g.box(x - s * -0.24, F + 0.55, z + c * -0.24, 1.9, 0.06, 0.42, rot, C.woodL, PL); for (const o of [-0.75, 0.75]) g.box(x + c * o, F, z + s * o, 0.09, 0.46, 0.44, rot, C.navy, PL); };
  for (const [x, z, r] of [[831, 1470, -Math.PI / 2], [831, 1480, -Math.PI / 2], [839.6, 1470, Math.PI / 2], [856, 1438, 0], [870.5, 1500.5, Math.PI], [876, 1500.5, Math.PI], [801, 1464.6, 0]]) bench(x, z, r);
  for (const [x, z] of [[869.5, 1487.2], [874, 1487.2], [869.5, 1501.4], [882.5, 1501.4], [839.5, 1484.8], [830.4, 1484.8], [839.5, 1465.2], [858.6, 1468], [858.6, 1484], [796.6, 1487], [869, 1407], [884, 1407]]) { g.cyl(x, F, z, 0.5, 0.62, 0.55, 10, C.cream, LIT, { topCol: C.woodD }); for (let k = 0; k < 7; k++) { const a = k * 2.4, r = k ? 0.32 : 0; g.cyl(x + Math.cos(a) * r, F + 0.5, z + Math.sin(a) * r, 0.2, 0.07, 0.4 + (k % 3) * 0.1, 6, C.green, PL, { flat: true }); g.cyl(x + Math.cos(a) * r, F + 0.9 + (k % 3) * 0.1, z + Math.sin(a) * r, 0.1, 0.05, 0.1, 6, HUES[k % 6], LIT); } disc(x, z, 0.6, F - 0.2, F + 0.9, 'pot', 8); }
  // תורים: אנשים שעומדים ליד המתקנים, פונים אליהם
  const q = (x, z, yaw, n, dx, dz) => { for (let k = 0; k < n; k++) crowd.addStand(x + dx * k + (k % 2) * 0.15, z + dz * k, yaw, k % 3 === 0 ? 'man' : 'kid'); };
  q(861.4, 1480.6, -Math.PI / 2, 3, 0.75, 0.2); q(822, 1486.6, Math.PI, 3, -0.8, 0.1); q(853.4, 1451.6, -Math.PI / 2, 3, 0.7, 0.3); q(826.2, 1462.1, Math.PI, 3, 0.75, 0.15); q(822.8, 1410.6, Math.PI, 5, -0.8, 0); q(815, 1497.5, 0, 2, 0.8, 0); q(808, 1497.4, 0, 2, 0.8, 0.1); q(842, 1497.4, 0, 3, 0.8, 0);
  void THREE;
}
export const RING_PEGS = [[-1.3, -0.35], [-0.45, -0.35], [0.45, -0.35], [1.3, -0.35], [-0.9, 0.3], [0, 0.3], [0.9, 0.3]];
