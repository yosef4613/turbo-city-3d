// אזור התובלה (r10-cargo) — מה שעל הקרקע: הדרך מהשער, הדרך הפנימית, חצר המכולות, חצר הרציפים, רחבת ההמתנה שמדרום למסוף, הסימונים,
// מקומות המכולה והמעמיס בעמדות, הציוד שעומד, ועמודי התאורה. הכלים שנוסעים — systems/traffic.
import { CARGO, smoothRoad } from '../../../../shared/airfield_ext.js';
import { SLABS } from '../../../../shared/pads.js';
import { CURB_H } from '../../roads.js';
import { dashed, flatFan, flatRect, paintText, stripe } from '../util.js';
import { ASP, C, CON, LAMP, PL, cone, dolly, netted, pallet, uld } from './kit.js';

const H = CARGO.hall, Y = CARGO.yard, L = CARGO.lane, GT = CARGO.gate, EX = CARGO.exit;
/** הדרך מהכביש דרך השער: קו אמצע מעוגל */
export const driveLine = () => smoothRoad(CARGO.drive);

export function buildCargoGround(kit, lay) {
  const { G, ground: gr, marks: mk, walls: g, yT, yM, env, solid, bx } = kit, hgt = env.H;
  const pave = (x0, z0, x1, z1, c, par, k = 0) => { flatRect(gr, x0, z0, x1, z1, yT + k, c, par, 24); SLABS.push({ x0, z0, x1, z1, y: yT + k }); };
  const line = (ax, az, bxx, bz, w = 0.16, c = C.line, k = 0) => stripe(mk, ax, az, bxx, bz, w, yM + k, c), dash = (ax, az, bxx, bz, w = 0.14, c = C.line, on = 2, off = 2) => dashed(mk, ax, az, bxx, bz, w, yM, c, on, off);
  const box = (x0, z0, x1, z1, w = 0.14, c = C.line) => { line(x0 - w / 2, z0, x1 + w / 2, z0, w, c); line(x0 - w / 2, z1, x1 + w / 2, z1, w, c); line(x0, z0, x0, z1, w, c); line(x1, z0, x1, z1, w, c); };
  const arrow = (x, z, dx, dz, k = 1) => { line(x - dx * 1.7 * k, z - dz * 1.7 * k, x + dx * 0.5 * k, z + dz * 0.5 * k, 0.2 * k); const P = (f, s) => [x + dx * f * k - dz * s * k, z + dz * f * k + dx * s * k]; flatFan(mk, [P(1.9, 0), P(0.4, 0.62), P(0.4, -0.62)], yM, C.line, PL); };
  const word = (s, x, z, h, c = C.line, r = [1, 0], u = [0, -1]) => paintText(mk, s, x, z, h, r[0], r[1], u[0], u[1], yM + 0.004, c);
  const hatch = (x0, z0, x1, z1, c, step = 1.6, w = 0.2) => { const D = z1 - z0; for (let d = x0 - D + step / 2; d < x1; d += step) { let ax = d, az = z0, b = d + D, bz = z1; if (ax < x0) { az += x0 - ax; ax = x0; } if (b > x1) { bz -= b - x1; b = x1; } if (bz - az > 0.4) line(ax, az, b, bz, w, c, -0.004); } };

  // ---------- המשטחים ----------
  const xE = 1266, drv = driveLine();
  pave(Y.x0, Y.z0 + 1.5, Y.x1, Y.z1, C.asph, ASP); pave(EX.x - 6, Y.z0 + 1.5, Y.x0, 3379, C.asph, ASP); // החצר, והדרך אל שער היציאה
  pave(Y.x1, 3366, 1240, Y.z1, C.asph, ASP); pave(1240, 3381, xE, Y.z1, C.asph, ASP);                     // מהחצר אל הדרך הפנימית
  pave(xE, L.z - L.hw - 0.4, L.x1 + 4, L.z + L.hw, C.asph, ASP);                                          // הדרך הפנימית
  pave(1140, Y.z1, H.x0 - 3, 3428.6, C.conc, CON); pave(H.x0 - 3, L.z + L.hw, H.x1 + 3, H.z0, C.concD, CON); pave(H.x1 + 3, L.z + L.hw, L.x1 + 4, 3428.2, C.conc, CON);
  pave(H.x0 - 3, H.z0, H.x0, H.z1, C.conc, CON); pave(H.x1, H.z0, H.x1 + 3, H.z1, C.conc, CON); pave(H.x0 - 3, H.z1, H.x1 + 3, CARGO.staging.z1 + 3, C.conc, CON);
  // רצועה לאורך קו: מהכביש אל השער ואל החצר. על המדרכה הציבורית — אספלט מונמך עם פסים צהובים
  const strip = (pts, hw, s0, s1, walk) => { let s = 0; for (let i = 0; i + 1 < pts.length; i++) { const a = pts[i], b = pts[i + 1], n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 2)), l = Math.hypot(b[0] - a[0], b[1] - a[1]) / n, ux = (b[0] - a[0]) / (l * n), uz = (b[1] - a[1]) / (l * n);
    for (let k = 0; k < n; k++, s += l) { if (s < s0 || s > s1) continue; const on = s < walk, up = (q) => 0.1 + (CURB_H + 0.03) * Math.max(0, Math.min(1, 1 - (s + l * (q - k) - walk) / 2.5)), lay2 = on ? mk : gr, P = (q, e) => { const x = a[0] + ux * l * q - uz * e, z = a[1] + uz * l * q + ux * e; return [x, hgt(x, z) + up(q), z]; }, e0 = k - 0.08, e1 = k + 1.08; lay2.quad(P(e0, hw), P(e1, hw), P(e1, -hw), P(e0, -hw), [0, 1, 0], C.asph, [0, 0], [0, 0], [0, 0], [0, 0], ASP); if (on) for (const e of [-hw + 0.2, hw - 0.2]) { const q = (t, d) => { const p = P(t, d); p[1] += 0.015; return p; }; mk.quad(q(e0, e + 0.12), q(e1, e + 0.12), q(e1, e - 0.12), q(e0, e - 0.12), [0, 1, 0], C.yellow, [0, 0], [0, 0], [0, 0], [0, 0], PL); } } } };
  strip(drv, 6, 5.5, 62, 9.5); strip([[EX.x, 3343.8], [EX.x, Y.z0 + 3]], 6, 5.5, 99, 9.2);

  // ---------- הדרך הפנימית: שני כיוונים ----------
  for (const z of [L.z - L.hw + 0.2, L.z + L.hw - 0.25]) line(xE, z, L.x1, z); for (let x = xE + 2; x < L.x1 - 3; x += 8) line(x, L.z, x + 4, L.z, 0.14);
  for (const x of [1300, 1380, 1500, 1620]) { arrow(x, L.z + 2, 1, 0, 0.8); arrow(x + 12, L.z - 2, -1, 0, 0.8); }
  { const c = CARGO.crane, a = c.x - 8, b = c.x + 8; line(a, L.z - L.hw + 0.3, a, L.z + L.hw - 0.3, 0.3, C.yellow); line(b, L.z - L.hw + 0.3, b, L.z + L.hw - 0.3, 0.3, C.yellow); box(c.x - 6.6, c.drop - 1.6, c.x + 6.6, c.drop + 1.6, 0.16, C.yellow); for (const e of [-1, 1]) hatch(c.x + e * 4.5 - 1.2, c.z + c.legOut - 1.1, c.x + e * 4.5 + 1.2, c.z + c.legOut + 1.1, C.yellow, 0.8, 0.16); } // מתחת לעגורן
  // חצר הרציפים: קווי הכוונה לכל רציף ומספרים
  H.docks.forEach((x, i) => { for (const e of [-1.6, 1.6]) line(x + e, L.z + L.hw + 1.2, x + e, H.z0 - 0.9, 0.14, C.yellow); word(String(i + 1), x, L.z + L.hw + 2.6, 1.5, C.yellow, [-1, 0], [0, 1]); }); hatch(H.docks[5] + 5, L.z + L.hw + 1, H.doorN[0] - 2.2, H.z0 - 1, C.line); // מקום פנוי
  for (let k = 0; k < 6; k++) line(H.doorN[0] - 1.5 + k * 0.6, H.z0 - 7.2, H.doorN[0] - 1.5 + k * 0.6, H.z0 - 2.4, 0.3, C.line);

  // ---------- חצר המכולות ----------
  const nx = Y.slots.length, [r0, r1] = Y.rails;
  for (let r = 0; r < Y.rows.length; r++) for (let s = 0; s < nx; s++) { const x = Y.slots[s], z = Y.rows[r]; box(x - 6.45, z - 1.36, x + 6.45, z + 1.36, 0.1); if (r === 0) word(String(s + 1), x, Y.rows[0] - 2.5, 1.3); }
  Y.rows.forEach((z, r) => { word(String(r + 1), Y.slots[0] - 8.2, z, 1.5, C.yellow, [0, -1], [-1, 0]); word(String(r + 1), Y.slots[nx - 1] + 8.2, z, 1.5, C.yellow, [0, 1], [1, 0]); });
  for (const z of [r0, r1]) { bx(g, Y.railX[0], Y.railX[1], 0.08, 0.2, z - 0.35, z + 0.35, C.concD, PL); bx(g, Y.railX[0], Y.railX[1], 0.2, 0.26, z - 0.06, z + 0.06, C.steel); for (const x of Y.railX) { const e = x === Y.railX[0] ? -1 : 1; bx(g, x + e * 0.3 - 0.3, x + e * 0.3 + 0.3, 0.08, 1.0, z - 0.4, z + 0.4, C.red); solid('stop' + x + z, x + e * 0.3 - 0.3, x + e * 0.3 + 0.3, z - 0.4, z + 0.4, 1); } for (const e of [-1, 1]) line(Y.railX[0], z + e * 0.9, Y.railX[1], z + e * 0.9, 0.12, C.yellow); }
  for (const e of [-1.75, 1.75]) { line(EX.x + 8, Y.truckZ + e, Y.x1 + 2, Y.truckZ + e, 0.12); line(EX.x + 8, Y.tractorZ + e, 1232, Y.tractorZ + e, 0.12, C.yellow); } for (const x of [1210, 1176, 1120, 1070]) { arrow(x, Y.truckZ, -1, 0, 0.85); } for (const x of [1066, 1127, 1183]) arrow(x, Y.tractorZ, 1, 0, 0.85);
  for (const e of [-5, 5]) line(EX.x + e, 3360, EX.x + e, 3354.4, 0.14); line(EX.x - 5, 3357, EX.x + 5, 3357, 0.45); arrow(EX.x, 3362, 0, -1); // לפני שער היציאה עוצרים
  // השער הראשי: קווי הנתיבים והעצירה
  { const f = [Math.sin(GT.h), -Math.cos(GT.h)], r = [-f[1], f[0]], P = (u, v) => [GT.x + r[0] * v + f[0] * u, GT.z + r[1] * v + f[1] * u], ln = (a, b, w, c) => line(...P(...a), ...P(...b), w, c); ln([-7.5, 1], [-7.5, 5.8], 0.45); ln([7.5, -1], [7.5, -5.8], 0.45); ln([-14, 0], [-4.5, 0], 0.16, C.yellow); ln([4.5, 0], [13, 0], 0.16, C.yellow); const A = P(-11, 3.2), B = P(11, -3.2); arrow(A[0], A[1], f[0], f[1]); arrow(B[0], B[1], -f[0], -f[1]); }

  // ---------- עמדות המטען: המקום של המכולה, ואזור המעמיס ----------
  for (const s of lay.stands) { if (!s.box) continue; const { x, z } = s.box, big = s.cls === 'E', hl = big ? 6.5 : 3.4; box(x - 1.7, z - hl, x + 1.7, z + hl, 0.16, C.line); arrow(x, z, 0, s.load === 'nose' ? 1 : -1, 0.8);
    if (s.load === 'nose') { box(x - 3, z + hl + 1, x + 3, s.zNose - 1.5, 0.16, C.red); hatch(x - 3, z + hl + 1, x + 3, s.zNose - 1.5, C.red, 1.5, 0.14); } else { const a = x + 2.3, b = s.x - (big ? 3.6 : 2.2); box(a, z - 2.3, b, z + 2.3, 0.16, C.red); hatch(a, z - 2.3, b, z + 2.3, C.red, 1.5, 0.14); } }

  // ---------- רחבת ההמתנה שמדרום למסוף: משבצות, מכלים, משטחים ועגלות ----------
  const T = CARGO.staging, mid = H.ramps[1], V = (x, z, a, c) => { uld(g, x, yT, z, a, c); solid('su' + Math.round(x * 7 + z), x - 1.2, x + 1.2, z - 0.85, z + 0.85, 1.7); };
  for (const [a, b] of [[T.x0 + 2, mid - 6], [mid + 6, H.doorS[0] - 3]]) { box(a, 3475, b, T.z1, 0.2, C.yellow); const n = Math.round((b - a) / 5); for (let i = 1; i < n; i++) line(a + ((b - a) * i) / n, 3475, a + ((b - a) * i) / n, T.z1, 0.1, C.line); line(a, 3485.5, b, 3485.5, 0.1, C.line); }
  for (const e of [-4.5, 4.5]) line(mid + e, H.z1 + 1.5, mid + e, T.z1, 0.16, C.line); arrow(mid + 2.2, 3484, 0, 1); arrow(mid - 2.2, 3480, 0, -1); for (const e of [-1.5, 1.5]) line(H.doorS[0] + e, H.z1 + 2.4, H.doorS[0] + e, T.z1 - 6, 0.14, C.greenL);
  const TN = [C.orange, C.navy, C.green, C.red, C.teal]; [[1408, 3477.6], [1411, 3477.6], [1414, 3477.6], [1408, 3480.2], [1411, 3480.2], [1443.5, 3477.8], [1446.5, 3477.8], [1449.5, 3477.8], [1456.5, 3480.4]].forEach(([x, z], i) => V(x, z, i % 3 === 1 ? Math.PI : 0, TN[i % 5]));
  for (const [x, z, n] of [[1420.5, 3479, 401], [1425, 3479, 409], [1444, 3489.5, 417]]) { dolly(g, x, yT, z, 0, 3.3); netted(g, x, yT + 0.52, z, 0, n, 1.7); solid('sn' + n, x - 1.7, x + 2.3, z - 1.25, z + 1.25, 2.4); }
  for (const [x, z] of [[1408.5, 3489], [1413.5, 3489], [1418.5, 3489], [1451, 3489.5]]) { dolly(g, x, yT, z, 0, 3.3); solid('sd' + x, x - 1.7, x + 2.3, z - 0.95, z + 0.95, 0.6); }
  for (const [x, z, n] of [[1457.8, 3488, 31], [1459.4, 3488, 33], [1457.8, 3489.6, 37]]) pallet(g, x, yT, z, 0, n, 1.0); solid('sp', 1457.1, 1460.1, 3487.4, 3490.2, 1.2);
  for (const [x, z] of [[mid - 5.4, 3475.4], [mid + 5.4, 3475.4], [mid - 5.4, T.z1 - 0.4], [mid + 5.4, T.z1 - 0.4], [T.x0 + 2.4, T.z1 - 0.4]]) cone(g, x, yT, z);
  // מחסומי בטון נמוכים בקצה הדרך הפנימית
  for (let i = 0; i < 4; i++) { const z = L.z - 3 + i * 2; bx(g, L.x1 + 2.6, L.x1 + 3.1, 0.1, 0.9, z - 0.9, z + 0.9, i % 2 ? C.white : C.red); } solid('end', L.x1 + 2.5, L.x1 + 3.2, L.z - 4, L.z + 4, 1);

  // ---------- עמודי התאורה ----------
  CARGO.masts.forEach(([x, z], i) => { const h = 25; g.cyl(x, G - 0.1, z, 0.75, 0.65, 0.95, 8, C.concD, PL); for (let k = 0; k < 2; k++) g.cyl(x, G + 0.25 + k * 0.3, z, 0.78, 0.76, 0.15, 8, C.yellow, PL, { noTop: true });
    g.cyl(x, G + 0.8, z, 0.3, 0.13, h - 0.8, 7, C.off, PL, { noTop: true }); g.cyl(x, G + h - 0.3, z, 1.1, 1.1, 0.12, 8, C.steel, PL, { topCol: C.dark }); for (let k = 0; k < 6; k++) { const a = (k / 6) * Math.PI * 2; g.box(x + Math.cos(a) * 1.2, G + h - 0.66, z + Math.sin(a) * 1.2, 0.34, 0.72, 0.36, a, C.cool, LAMP, { bottom: true, topCol: C.dark, topPar: PL }); }
    bx(g, x - 0.06, x + 0.06, h - 0.2, h + 0.5, z - 0.06, z + 0.06, C.red, LAMP); solid('mast' + i, x - 0.7, x + 0.7, z - 0.7, z + 0.7, 3); if (env.spots) env.spots.push([x, z, 46, 0xf4f8ff, 0.8, 0, h]); });
}
