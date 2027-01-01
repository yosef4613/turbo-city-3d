// מסוף המטען מבפנים (r10-cargo). מצפון לדרום: רציף מוגבה מול המשאיות עם רמפה ומדרגות · שיקוף, משקל, מסוע גלילים ומדפי משטחים ·
// מכלים אוויריים שמחכים לטיסה · השערים אל הרחבה. במזרח — מעבר הולכי רגל ישר מדלת לדלת, ולידו המשרד, חדר הקירור והכלוב.
// הגאומטריה הצפופה בשכבת הפרטים (נבנית רק כשקרובים); הצבעים אפויים (kit.js · bake) — אותו אור ביום ובלילה, בלי אורות חיים.
import { CARGO } from '../../../../shared/airfield_ext.js';
import { LAMP_LED } from '../../lamps.js';
import { stripe, dashed } from '../util.js';
import { S } from './shell.js';
import { C, LIT, PL, addGeometry, bake, cone, hash1, mixCol, netted, pallet, pick, uld } from './kit.js';
import { truckBody, truckForks, truckMast } from '../../../port/life_mesh.js';

const H = CARGO.hall, { x0, x1, z0, z1 } = H, F = 0.1; // F — הרצפה מעל G
/** הפריסה. הבדיקה והחיים (live.js) קוראים מכאן */
export const P = {
  dock: { x0: 1407.5, x1: 1457, z1: 3428, y: F + S.dockY }, ramp: { x0: 1446, x1: 1456, z1: 3431.6, land: 1442.5 }, stair: { x0: 1405.2, x1: 1407.5, z0: 3425, z1: 3427.4 },
  aisle: { x: H.doorN[0], hw: 1.8 }, racks: [[1404.45, 1], [1409.85, 2], [1416.35, 2]], rackZ: [3436.5, 3458.5], bays: 8, levels: [0, 1.95, 3.9, 5.85, 7.8],
  roller: { x0: 1423.6, x1: 1426.6, z0: 3437.5, z1: 3456.5, y: 0.55 }, lane: [1429.7, 1438.3], xray: { x0: 1441.6, x1: 1458, z: 3437.6, m0: 1447.6, m1: 1451.2 }, scale: { x: 1444.4, z: 3447.4 },
  office: { x0: 1468.8, z1: 3431.4, h: 3.1 }, cold: { x0: 1469.6, z0: 3434, z1: 3444.5, h: 4.4 }, cage: { x0: 1469.6, z0: 3447, z1: 3456 }, rest: { z0: 3458.5 },
  forks: [{ x: 1406, z: 3464.4, h: 0 }, { x: 1408.6, z: 3464.4, h: 0 }],
};
const TINT = [C.orange, C.navy, C.green, C.red, C.teal];

export function buildInside(kit) {
  const { G, env, bx, solid, deck, plate, title, safety, num, cell, txt } = kit, yF = G + F, D = P.dock, R = P.ramp, T = S.T, xe = x1 - T, A = P.aisle;
  const jobs = []; const add = (fn, lit) => jobs.push([fn, lit]);
  // ---------- הרציף המוגבה ----------
  add((g) => {
    bx(g, D.x0, D.x1, F, D.y, z0 + T, D.z1, C.conc); bx(g, R.land, R.x0, F, D.y, D.z1, R.z1, C.conc);
    g.quadAuto([R.x0, G + D.y, R.z1], [R.x1, yF, R.z1], [R.x1, yF, D.z1], [R.x0, G + D.y, D.z1], C.concD, PL); g.triAuto([R.x0, yF, R.z1], [R.x1, yF, R.z1], [R.x0, G + D.y, R.z1], C.conc, PL);
    for (let k = 1; k < 9; k++) { const x = R.x0 + k * 1.11, y = D.y - (S.dockY * (x - R.x0)) / (R.x1 - R.x0); g.quadAuto([x, G + y + 0.006, R.z1 - 0.3], [x + 0.14, G + y - 0.01, R.z1 - 0.3], [x + 0.14, G + y - 0.01, D.z1 + 0.3], [x, G + y + 0.006, D.z1 + 0.3], C.yellow, PL); }
    for (let i = 0; i < 46; i++) bx(g, D.x0 + i * 1.076, D.x0 + (i + 1) * 1.076, D.y - 0.16, D.y + 0.005, D.z1, D.z1 + 0.02, i % 2 ? C.black : C.yellow); // השפה
    const n = 7, W = D.x0 - P.stair.x0; for (let i = 0; i < n; i++) bx(g, P.stair.x0 + (W * i) / n, D.x0, F + (S.dockY * i) / n, F + (S.dockY * (i + 1)) / n, P.stair.z0, P.stair.z1, i % 2 ? C.conc : C.concD);
    H.docks.forEach((x, i) => { const dk = S.docked.includes(i), ow = S.dockOW / 2, z = z0 + T;
      bx(g, x - 1.1, x + 1.1, D.y, D.y + 0.02, z, z + 2.4, C.steel); for (const e of [-1, 1]) { bx(g, x + e * 1.2 - 0.06, x + e * 1.2 + 0.06, D.y, D.y + 0.022, z, z + 2.4, C.yellow); bx(g, x + e * (ow + 0.16) - 0.14, x + e * (ow + 0.16) + 0.14, D.y, D.y + S.dockOH + 0.2, z, z + 0.14, C.yellow); }
      if (!dk) { bx(g, x - ow, x + ow, D.y, D.y + S.dockOH, z, z + 0.08, C.white); for (let k = 1; k < 5; k++) bx(g, x - ow, x + ow, D.y + k * 0.68 - 0.02, D.y + k * 0.68 + 0.02, z + 0.08, z + 0.1, C.steel); }
      else { for (const y of [0.55, 1.0]) bx(g, x - ow, x + ow, D.y + y, D.y + y + 0.07, z - 0.16, z - 0.1, C.red); bx(g, x - ow, x + ow, D.y + S.dockOH, D.y + S.dockOH + 0.5, z, z + 0.5, C.steelL, PL, { bottom: true }); } // שרשרת בטיחות ותוף הדלת
      bx(g, x - ow, x + ow, D.y + S.dockOH + 0.06, D.y + S.dockOH + 0.2, z, z + 0.12, C.steel); });
    for (const [x, n2] of [[1415.2, 3], [1423, 5], [1431, 7], [1439.2, 11], [1447.3, 13], [1454.8, 4]]) { pallet(g, x, G + D.y, 3424.9 + hash1(n2) * 0.8, 0.05, n2, 0.9 + hash1(n2 + 4) * 0.7); if (n2 % 2) pallet(g, x + 1.45, G + D.y, 3425.1, 0, n2 + 20, 0.7); }
    for (let i = 0; i < 6; i++) bx(g, 1452.2, 1453.4, D.y + i * 0.15, D.y + i * 0.15 + 0.12, 3421.9, 3422.9, i % 2 ? C.wood : C.woodD); // ערימת משטחים ריקים
  });
  // המעקות
  const rail = (g, ax, az, bxx, bz, ya, yb) => { const L = Math.hypot(bxx - ax, bz - az), n = Math.max(1, Math.round(L / 1.7)); for (let i = 0; i <= n; i++) { const t = i / n, y = G + ya + (yb - ya) * t, x = ax + (bxx - ax) * t, z = az + (bz - az) * t; g.box(x, y, z, 0.07, 0.07, 1.05, 0, C.yellow, PL); } for (const h of [0.55, 1.05]) g.beam(ax, G + ya + h, az, bxx, G + yb + h, bz, 0.06, C.yellow, PL); };
  add((g) => { rail(g, D.x0, D.z1 - 0.06, R.land, D.z1 - 0.06, D.y, D.y); rail(g, R.x0, D.z1 - 0.06, D.x1, D.z1 - 0.06, D.y, D.y); rail(g, D.x1 - 0.05, z0 + T, D.x1 - 0.05, D.z1, D.y, D.y); rail(g, R.land, D.z1, R.land, R.z1, D.y, D.y); rail(g, R.land, R.z1, R.x0, R.z1, D.y, D.y); rail(g, R.x0, R.z1, R.x1, R.z1, D.y, F); rail(g, P.stair.x0, P.stair.z0, D.x0, P.stair.z0, F, D.y); rail(g, P.stair.x0, P.stair.z1, D.x0, P.stair.z1, F, D.y); rail(g, D.x0, z0 + T, D.x0, P.stair.z0, D.y, D.y); });
  for (const z of [3422.15, 3423.8, 3425.5, 3427.15]) deck(D.x0 + 0.85, z, D.x1 - 0.85, z, D.y, D.y, 0.87);
  for (const z of [3428.85, 3430.75]) { deck(R.land + 0.95, z, R.x0, z, D.y, D.y, 0.97); deck(R.x0, z, R.x1, z, D.y, F, 0.97); }
  deck(P.stair.x0, 3426.2, D.x0 + 0.1, 3426.2, F, D.y, 1.2);
  const rs = (id, a, b, c, d, y1 = D.y + 1.1) => solid('rail-' + id, a, b, c, d, y1); rs(1, D.x0, R.land, D.z1 - 0.1, D.z1 + 0.02); rs(2, R.x0, D.x1, D.z1 - 0.1, D.z1 + 0.02); rs(3, D.x1 - 0.1, D.x1, z0, D.z1); rs(4, R.land - 0.06, R.land + 0.04, D.z1, R.z1); rs(5, R.land, R.x1, R.z1 - 0.06, R.z1 + 0.06); rs(6, P.stair.x0, D.x0, P.stair.z0 - 0.08, P.stair.z0 + 0.04); rs(7, P.stair.x0, D.x0, P.stair.z1 - 0.04, P.stair.z1 + 0.08); rs(8, D.x0 - 0.06, D.x0 + 0.06, z0, P.stair.z0); rs(9, D.x0 - 0.06, D.x0 + 0.06, P.stair.z1, D.z1);

  // ---------- מדפי המשטחים: חמישה טורים, חמש קומות ----------
  const [rz0, rz1] = P.rackZ, bay = (rz1 - rz0) / P.bays;
  P.racks.forEach(([x, two], r) => {
    add((g) => { for (let s = 0; s < two; s++) {
      const c = x + s * 1.45;
      for (let i = 0; i <= P.bays; i++) for (const e of [-0.48, 0.48]) { bx(g, c + e - 0.05, c + e + 0.05, F, 9.0, rz0 + i * bay - 0.05, rz0 + i * bay + 0.05, C.blue, PL, { noTop: true }); if (i === 0 || i === P.bays) bx(g, c + e - 0.1, c + e + 0.1, F, 1.1, rz0 + i * bay - 0.12, rz0 + i * bay + 0.12, C.yellow); }
      for (let l = 0; l < P.levels.length; l++) { const y = P.levels[l]; if (l) for (const e of [-0.48, 0.48]) bx(g, c + e - 0.03, c + e + 0.03, F + y - 0.13, F + y, rz0, rz1, C.orange, PL, { bottom: true });
        for (let i = 0; i < P.bays; i++) for (const e of [-0.66, 0.66]) { const n = r * 977 + s * 311 + l * 53 + i * 7 + (e > 0 ? 3 : 0), h = hash1(n); if (h < 0.2) continue; const k = pick(n + 5), hh = 0.75 + hash1(n + 9) * 0.75, z = rz0 + (i + 0.5) * bay + e; bx(g, c - 0.5, c + 0.5, F + y, F + y + 0.14, z - 0.6, z + 0.6, C.wood, PL, { noTop: true }); bx(g, c - 0.47, c + 0.47, F + y + 0.14, F + y + 0.14 + hh, z - 0.55, z + 0.55, k, PL, { topCol: mixCol(k, C.white, 0.2) }); } }
    } });
    solid('rack' + r, x - 0.58, x + (two - 1) * 1.45 + 0.58, rz0 - 0.15, rz1 + 0.15, 9);
    const cx = x + (two - 1) * 0.725; plate(num('אבג'[r], '#1F6FB0'), 0.9, 0.9, cx, 3.2, rz1 + 0.16, 0, [0.7, 0.1]); plate(num('אבג'[r], '#1F6FB0'), 0.9, 0.9, cx, 3.2, rz0 - 0.16, Math.PI, [0.7, 0.1]); add((g) => { for (const z of [rz0 - 0.1, rz1 + 0.1]) bx(g, cx - 0.5, cx + 0.5, 2.7, 3.7, z - 0.04, z + 0.04, C.navy); });
  });

  // ---------- מסוע הגלילים: בונים עליו משטחים לטיסה ----------
  { const q = P.roller, xm = (q.x0 + q.x1) / 2; add((g) => {
      for (const x of [q.x0, q.x1]) { bx(g, x - 0.08, x + 0.08, F + 0.3, F + q.y + 0.06, q.z0, q.z1, C.yellow); } bx(g, q.x0 + 0.08, q.x1 - 0.08, F + 0.28, F + q.y - 0.06, q.z0, q.z1, C.dark); for (let z = q.z0 + 0.25; z < q.z1; z += 0.5) bx(g, q.x0 + 0.1, q.x1 - 0.1, F + q.y - 0.06, F + q.y, z - 0.08, z + 0.08, C.steelL); for (let z = q.z0 + 0.5; z <= q.z1; z += 3.6) for (const x of [q.x0, q.x1]) bx(g, x - 0.07, x + 0.07, F, F + 0.3, z - 0.07, z + 0.07, C.steel);
      for (const [z, n] of [[3440.2, 31], [3447.6, 44]]) netted(g, xm, yF + q.y, z, Math.PI / 2, n, 1.7); uld(g, xm, yF + q.y, 3443.9, Math.PI / 2, C.orange); uld(g, xm, yF + q.y, 3451.6, Math.PI / 2, C.navy);
      bx(g, xm - 1.24, xm + 1.24, F + q.y, F + q.y + 0.05, 3453.2, 3456.2, C.alu); for (const [u, v, n] of [[-0.6, 3454, 61], [0.55, 3453.9, 62], [-0.5, 3455.3, 63]]) bx(g, xm + u - 0.5, xm + u + 0.5, F + q.y + 0.05, F + q.y + 0.55 + hash1(n) * 0.4, v - 0.5, v + 0.5, pick(n)); // משטח בבנייה
    }); solid('roller', q.x0 - 0.1, q.x1 + 0.1, q.z0, q.z1, 2.4); }

  // ---------- שיקוף: מסוע, מנהרה עם וילון, ועמדת המפעיל ----------
  { const q = P.xray, z = q.z, y = 0.72; add((g) => {
      for (const e of [-0.62, 0.62]) bx(g, q.x0, q.x1, F + y - 0.14, F + y + 0.03, z + e - 0.05, z + e + 0.05, C.steel); bx(g, q.x0, q.x1, F + y - 0.1, F + y, z - 0.57, z + 0.57, C.black); for (let x = q.x0 + 0.4; x < q.x1; x += 1.9) for (const e of [-0.55, 0.55]) bx(g, x - 0.06, x + 0.06, F, F + y - 0.1, z + e - 0.06, z + e + 0.06, C.steelL);
      bx(g, q.m0, q.m1, F, F + 0.55, z - 1.05, z + 1.05, C.navy); for (const e of [-1, 1]) bx(g, q.m0, q.m1, F + 0.55, F + 2.5, z + e * 0.875 - 0.175, z + e * 0.875 + 0.175, C.off); bx(g, q.m0, q.m1, F + 2.1, F + 2.5, z - 0.7, z + 0.7, C.off, PL, { bottom: true }); bx(g, q.m0 + 0.2, q.m1 - 0.2, F + 2.5, F + 2.62, z - 0.8, z + 0.8, C.navy);
      for (const x of [q.m0 + 0.03, q.m1 - 0.03]) for (let k = 0; k < 9; k++) bx(g, x - 0.02, x + 0.02, F + y + 0.06 + (k % 2) * 0.04, F + 2.1, z - 0.7 + k * 0.1556 + 0.01, z - 0.7 + (k + 1) * 0.1556 - 0.01, k % 2 ? C.dark : C.black); // הווילון
      for (const [x, n, h] of [[1443, 71, 0.55], [1444.9, 72, 0.8], [1446.4, 73, 0.4], [1453, 74, 0.7], [1455.6, 75, 0.5]]) bx(g, x - 0.42, x + 0.42, F + y, F + y + h, z - 0.36, z + 0.36, pick(n));
      bx(g, 1448.3, 1450.5, F, F + 0.78, 3440.3, 3441.0, C.off); bx(g, 1448.2, 1450.6, F + 0.78, F + 0.84, 3440.2, 3441.1, C.wood); for (const x of [1448.9, 1449.9]) { bx(g, x - 0.42, x + 0.42, F + 1.06, F + 1.62, 3440.38, 3440.44, C.black); bx(g, x - 0.05, x + 0.05, F + 0.84, F + 1.08, 3440.36, 3440.42, C.dark); } bx(g, 1449.1, 1449.7, F + 0.84, F + 0.87, 3440.75, 3441.0, C.dark);
      g.cyl(q.m1 - 0.2, yF + 2.62, z + 0.8, 0.07, 0.07, 0.16, 7, C.amber, LIT);
    });
    const scan = cell(256, 168, (g, w, h) => { g.fillStyle = '#f4f7f2'; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(232,140,40,.75)'; g.fillRect(28, 46, 120, 92); g.fillStyle = 'rgba(70,150,70,.6)'; g.beginPath(); g.ellipse(70, 96, 26, 32, 0, 0, 7); g.fill(); g.fillStyle = 'rgba(40,80,170,.75)'; g.fillRect(104, 66, 30, 60); g.fillRect(40, 52, 80, 7); g.fillStyle = 'rgba(232,140,40,.55)'; g.fillRect(166, 70, 66, 68); g.strokeStyle = 'rgba(40,80,170,.8)'; g.lineWidth = 5; g.strokeRect(176, 82, 44, 44); g.fillStyle = '#123C6B'; g.fillRect(0, 0, w, 24); txt(g, 'שיקוף · תקין', w / 2, 13, 18, '#ffffff'); }, 192);
    for (const x of [1448.9, 1449.9]) plate(scan, 0.78, 0.5, x, F + 1.34, 3440.46, 0, [0.95, 0]); plate(title('שיקוף מטען', '', '#123C6B', '#ffffff', '#F5A623', 512, 110, 256), 2.6, 0.5, (q.m0 + q.m1) / 2, F + 2.25, z + 1.06, 0, [0.7, 0.1]);
    solid('xray', q.x0, q.x1, z - 0.7, z + 0.7, 1.4); solid('xraym', q.m0, q.m1, z - 1.05, z + 1.05, 2.6); solid('xrayd', 1448.2, 1450.6, 3440.2, 3441.1, 1.7); }

  // ---------- משקל הרצפה ----------
  { const { x, z } = P.scale; add((g) => { bx(g, x - 1.75, x + 1.75, F, F + 0.035, z - 1.5, z + 1.5, C.yellow); bx(g, x - 1.6, x + 1.6, F + 0.03, F + 0.05, z - 1.35, z + 1.35, C.steel); netted(g, x - 0.1, yF + 0.05, z, 0, 88, 1.35); bx(g, x + 2.0, x + 2.16, F, F + 1.35, z - 0.08, z + 0.08, C.steelL); bx(g, x + 1.88, x + 2.02, F + 1.3, F + 1.85, z - 0.5, z + 0.5, C.black); });
    plate(cell(256, 128, (g, w, h) => { g.fillStyle = '#07140c'; g.fillRect(0, 0, w, h); txt(g, '1,240 ק״ג', w / 2, h * 0.42, 62, '#6DFF9A', 900, w - 20); txt(g, 'מאושר לטיסה', w / 2, h * 0.8, 30, '#F5B700'); }, 192), 0.92, 0.46, x + 1.87, F + 1.58, z, -Math.PI / 2, [0.95, 0]); solid('scale', x - 1.6, x + 1.5, z - 1.3, z + 1.3, 1.9); solid('scalep', x + 1.86, x + 2.18, z - 0.5, z + 0.5, 1.9); }

  // ---------- מכלים ומשטחים שמחכים לטיסה ----------
  add((g) => { let n = 0; for (const z of [3453.6, 3456.1]) for (let i = 0; i < 6; i++) { const x = 1442.4 + i * 2.45; uld(g, x - 0.2, yF, z, n % 3 === 1 ? Math.PI : 0, TINT[n % 5]); n++; } for (const [x, s] of [[1443.6, 101], [1447.4, 109], [1458.4, 113]]) netted(g, x, yF, 3459.4, 0, s, 1.5 + hash1(s) * 0.4); });
  solid('ulds', 1441.2, 1456.1, 3452.7, 3457, 1.8); for (const x of [1443.6, 1447.4, 1458.4]) solid('net' + x, x - 1.6, x + 1.6, 3458.2, 3460.6, 2);

  // ---------- המשרד: דלפק אל המעבר, ושני שולחנות ----------
  { const o = P.office, zb = o.z1, zn = z0 + T, h = o.h, wall = (g, a, b, c, d) => { bx(g, a, b, F, F + 1.05, c, d, C.white); bx(g, a, b, F + 1.0, F + 1.1, c, d, C.navy); bx(g, a, b, F + h - 0.4, F + h, c, d, C.navy); };
    add((g) => {
      wall(g, o.x0 - 0.06, o.x0 + 0.06, zn, 3424.4); wall(g, o.x0 - 0.06, o.x0 + 0.06, 3428, zb); wall(g, o.x0, 1473.4, zb - 0.06, zb + 0.06); wall(g, 1474.9, xe, zb - 0.06, zb + 0.06); bx(g, o.x0 - 0.06, o.x0 + 0.06, F + h - 0.4, F + h, 3424.4, 3428, C.navy); bx(g, 1473.4, 1474.9, F + h - 0.4, F + h, zb - 0.06, zb + 0.06, C.navy);
      for (const z of [zn + 0.05, 3424.4, 3428, zb]) bx(g, o.x0 - 0.09, o.x0 + 0.09, F, F + h, z - 0.09, z + 0.09, C.navy); for (const x of [1471.1, 1473.4, 1474.9, xe - 0.1]) bx(g, x - 0.09, x + 0.09, F, F + h, zb - 0.09, zb + 0.09, C.navy);
      bx(g, o.x0 - 0.1, xe, F + h, F + h + 0.14, zn, zb + 0.1, C.off, PL, { bottom: true, topCol: C.roof }); bx(g, 1470.5, 1475.6, F + h - 0.05, F + h, 3423.6, 3423.9, C.cool, LIT, { bottom: true }); bx(g, 1470.5, 1475.6, F + h - 0.05, F + h, 3428.4, 3428.7, C.cool, LIT, { bottom: true });
      bx(g, o.x0 - 0.35, o.x0 + 0.35, F, F + 1.05, 3424.5, 3427.9, C.blue); bx(g, o.x0 - 0.42, o.x0 + 0.42, F + 1.05, F + 1.12, 3424.45, 3427.95, C.wood); bx(g, o.x0 - 0.2, o.x0 + 0.15, F + 1.12, F + 1.15, 3425, 3425.5, C.white); bx(g, o.x0 + 0.05, o.x0 + 0.1, F + 1.14, F + 1.5, 3426.9, 3427.5, C.black); // הדלפק
      for (const z of [3423.2, 3429.2]) { bx(g, 1474.6, 1475.9, F + 0.7, F + 0.76, z - 0.9, z + 0.9, C.wood); for (const e of [-0.8, 0.8]) bx(g, 1474.7, 1475.8, F, F + 0.7, z + e - 0.03, z + e + 0.03, C.steel); bx(g, 1475.55, 1475.6, F + 0.9, F + 1.3, z - 0.35, z + 0.35, C.black); bx(g, 1473.7, 1474.2, F + 0.4, F + 0.48, z - 0.25, z + 0.25, C.dark); bx(g, 1473.64, 1473.7, F + 0.45, F + 1.0, z - 0.25, z + 0.25, C.dark); bx(g, 1473.9, 1474, F, F + 0.4, z - 0.05, z + 0.05, C.steel); }
      bx(g, 1469.4, 1471.8, F, F + 1.9, zn + 0.02, zn + 0.5, C.steelL); for (let i = 1; i < 5; i++) bx(g, 1469.4, 1471.8, F + i * 0.38, F + i * 0.38 + 0.02, zn + 0.5, zn + 0.52, C.dark); for (let i = 0; i < 8; i++) bx(g, 1472.3 + i * 0.1, 1472.38 + i * 0.1, F + 1.5, F + 1.82, zn + 0.05, zn + 0.32, pick(i + 200)); bx(g, 1472.2, 1473.2, F + 1.46, F + 1.5, zn, zn + 0.36, C.wood);
    });
    plate(title('קבלת מטען · מסמכים', '', '#123C6B', '#ffffff', '#F5A623', 768, 90, 384), 3.3, 0.38, o.x0 - 0.12, F + h - 0.2, 3426.2, -Math.PI / 2, [0.75, 0.1]);
    const board = cell(384, 224, (g, w, h2) => { g.fillStyle = '#0a1622'; g.fillRect(0, 0, w, h2); g.fillStyle = '#123C6B'; g.fillRect(0, 0, w, 42); txt(g, 'טיסות המטען היום', w / 2, 23, 28, '#ffffff'); [['בוקסליין', 'K1', 'בהעמסה'], ['קרייטווי', 'K3', 'ממתין'], ['פליקרגו', 'K4', 'נחת'], ['סוויפטפאק', 'K6', 'בדרך']].forEach(([a, b, c], i) => { const y = 66 + i * 42; if (i % 2) { g.fillStyle = '#10212f'; g.fillRect(0, y - 20, w, 40); } txt(g, a, w - 84, y, 25, '#FFD34D', 800, 150); txt(g, b, w * 0.46, y, 25, '#ffffff', 800); txt(g, c, 66, y, 23, '#7FE0A0', 700); }); }, 288);
    add((g) => bx(g, xe - 0.08, xe - 0.02, F + 1.5, F + 2.6, 3425, 3427.1, C.black)); plate(board, 1.9, 1.02, xe - 0.1, F + 2.05, 3426.05, -Math.PI / 2, [0.9, 0]);
    solid('off1', o.x0 - 0.1, o.x0 + 0.1, zn, zb, h); solid('desk', o.x0 - 0.42, o.x0 + 0.42, 3424.45, 3427.95, 1.2); solid('off2', o.x0, 1473.4, zb - 0.1, zb + 0.1, h); solid('off3', 1474.9, xe, zb - 0.1, zb + 0.1, h); for (const z of [3423.2, 3429.2]) solid('od' + z, 1474.55, 1475.95, z - 0.95, z + 0.95, 1.2); solid('ocab', 1469.3, 1471.9, zn, zn + 0.55, 2); }

  // ---------- חדר קירור, וכלוב למשלוחים יקרים ----------
  { const c = P.cold, q = P.cage; add((g) => {
      bx(g, c.x0, xe, F, F + c.h, c.z0, c.z1, C.white, PL, { topCol: C.off }); for (let z = c.z0 + 1.3; z < c.z1; z += 1.3) bx(g, c.x0 - 0.02, c.x0, F, F + c.h, z - 0.02, z + 0.02, C.steelL); bx(g, c.x0 - 0.05, c.x0, F, F + 0.25, c.z0, c.z1, C.navy);
      bx(g, c.x0 - 0.14, c.x0, F + 0.05, F + 2.9, 3437.6, 3440.6, C.alu); bx(g, c.x0 - 0.2, c.x0 - 0.14, F + 1.1, F + 1.2, 3437.9, 3438.5, C.dark); bx(g, c.x0 - 0.18, c.x0, F + 3.0, F + 3.14, 3437.2, 3444.0, C.steel); for (const z of [3435.5, 3443]) { bx(g, c.x0 - 0.06, c.x0, F + 3.4, F + 4, z - 0.6, z + 0.6, C.off); }
      for (const z of [q.z0, q.z1]) for (let i = 0; i < 16; i++) { const x = q.x0 + ((xe - q.x0) * i) / 15; bx(g, x - 0.02, x + 0.02, F, F + 3, z - 0.02, z + 0.02, C.steelL, PL, { noTop: true }); } for (let i = 0; i <= 20; i++) { const z = q.z0 + ((q.z1 - q.z0) * i) / 20; bx(g, q.x0 - 0.02, q.x0 + 0.02, F, F + 3, z - 0.02, z + 0.02, C.steelL, PL, { noTop: true }); }
      for (const y of [0.05, 1.5, 2.95]) { bx(g, q.x0 - 0.04, q.x0 + 0.04, F + y, F + y + 0.07, q.z0, q.z1, C.yellow); for (const z of [q.z0, q.z1]) bx(g, q.x0, xe, F + y, F + y + 0.07, z - 0.04, z + 0.04, C.yellow); } bx(g, q.x0 - 0.07, q.x0 - 0.03, F + 0.9, F + 1.25, 3451.3, 3451.55, C.dark);
      for (const [x, z, n] of [[1471.2, 3448.6, 301], [1473, 3448.5, 302], [1475.3, 3448.6, 303], [1475.3, 3450.6, 304], [1475.2, 3453.2, 305], [1473.1, 3454.7, 306], [1471, 3454.6, 307]]) { const k = [C.navy, C.red, C.dark, C.teal][n % 4], hh = 0.7 + hash1(n) * 0.8; bx(g, x - 0.55, x + 0.55, F + 0.12, F + 0.12 + hh, z - 0.45, z + 0.45, k); bx(g, x - 0.57, x + 0.57, F + 0.3, F + 0.36, z - 0.47, z + 0.47, C.steel); }
    });
    plate(title('חדר קירור', 'תרופות ופרחים · ‎2–8 מעלות', '#62B5E5', '#0F2A44', '#ffffff', 640, 170, 256), 2.7, 0.72, c.x0 - 0.08, F + 3.72, 3439.1, -Math.PI / 2, [0.75, 0.1]); plate(title('משלוחים יקרים', 'כניסה למורשים', '#1C1E20', '#F0B818', '#C8312B', 640, 170, 256), 2.4, 0.64, q.x0 - 0.08, F + 2.3, 3451.5, -Math.PI / 2, [0.75, 0.1]); add((g) => bx(g, q.x0 - 0.07, q.x0 - 0.04, F + 1.95, F + 2.65, 3450.25, 3452.75, C.black));
    solid('cold', c.x0 - 0.1, xe, c.z0, c.z1, c.h); solid('cage', q.x0 - 0.06, xe, q.z0 - 0.06, q.z1 + 0.06, 3); }

  // ---------- פינת העובדים: ארוניות, ספסל, מים, ציוד כיבוי ועזרה ראשונה ----------
  add((g) => { for (let i = 0; i < 9; i++) { const z = 3459.4 + i * 0.5; bx(g, xe - 0.55, xe, F, F + 1.9, z, z + 0.48, i % 2 ? C.blue : C.sky); bx(g, xe - 0.57, xe - 0.55, F + 1.0, F + 1.12, z + 0.36, z + 0.4, C.dark); } bx(g, 1474.2, 1474.7, F + 0.42, F + 0.48, 3459.6, 3463.4, C.wood); for (const z of [3460, 3463]) bx(g, 1474.3, 1474.6, F, F + 0.42, z - 0.04, z + 0.04, C.steel);
    bx(g, 1475.6, xe, F, F + 1.85, 3464.6, 3465.6, C.red); bx(g, 1475.57, 1475.6, F + 0.8, F + 1.6, 3464.75, 3465.45, C.cool, LIT); bx(g, 1475.8, xe, F, F + 1.1, 3466.2, 3466.7, C.white); g.cyl(1476.3, yF + 1.1, 3466.45, 0.14, 0.14, 0.4, 8, C.sky, PL);
    for (const [x, z] of [[1468.2, 3468.3], [1462, 3421.7], [1404, 3460.4]]) { g.cyl(x, yF + 0.2, z, 0.1, 0.1, 0.55, 8, C.red, PL); g.cyl(x, yF + 0.75, z, 0.04, 0.04, 0.14, 6, C.black, PL); bx(g, x - 0.2, x + 0.2, F, F + 0.2, z - 0.15, z + 0.15, C.dark); } });
  solid('lock', xe - 0.6, xe, 3459.3, 3464, 2); solid('bench', 1474.15, 1474.75, 3459.6, 3463.4, 0.6); solid('vend', 1475.55, xe, 3464.6, 3466.75, 1.9);

  // ---------- המלגזות שעומדות בטעינה ----------
  add((g) => { const parts = [truckBody(), truckMast(), truckForks()]; for (const f of P.forks) parts.forEach((q, i) => addGeometry(g, q, f.x, yF + (i === 2 ? 0.06 : 0), f.z, f.h)); for (const q of parts) q.dispose(); for (const f of P.forks) { bx(g, f.x - 0.45, f.x + 0.45, F, F + 1.5, z1 - T - 0.5, z1 - T - 0.02, C.navy); bx(g, f.x - 0.2, f.x + 0.2, F + 1.1, F + 1.3, z1 - T - 0.52, z1 - T - 0.5, C.greenL, LIT); g.beam(f.x + 0.3, yF + 1.0, z1 - T - 0.5, f.x + 0.2, yF + 0.9, f.z + 1.9, 0.05, C.black, PL); } });
  for (const [i, f] of P.forks.entries()) solid('fork' + i, f.x - 0.62, f.x + 0.62, f.z - 1.6, z1 - T, 2.1); plate(title('עמדת טעינה', '', '#2F7D5B', '#ffffff', '#F5B700', 384, 90, 224), 2.1, 0.5, 1407.3, F + 2.5, z1 - T - 0.05, Math.PI, [0.7, 0.1]);

  // ---------- המבנה: מסבכים, קורה ראשית ועמודים, ומנורות ----------
  add((g) => { for (let i = 1; i <= 7; i++) { const x = x0 + i * 9.25; for (const [a, b] of [[z0 + T, 3445], [3445, z1 - T]]) { g.beam(x, G + 11.95, a, x, G + 11.95, b, 0.2, C.off, PL); g.beam(x, G + 10.75, a, x, G + 10.75, b, 0.16, C.off, PL); const n = 6; for (let k = 0; k < n; k++) { const p = a + ((b - a) * k) / n, q = a + ((b - a) * (k + 1)) / n; g.beam(x, G + (k % 2 ? 10.75 : 11.95), p, x, G + (k % 2 ? 11.95 : 10.75), q, 0.09, C.steelL, PL); } } }
    bx(g, x0 + T, x1 - T, 10.7, 12, 3444.85, 3445.15, C.blue, PL, { bottom: true }); for (const x of [1421.5, 1440, 1460.6]) { bx(g, x - 0.24, x + 0.24, F, 10.7, 3444.76, 3445.24, C.blue, PL, { noTop: true }); for (let k = 0; k < 4; k++) bx(g, x - 0.3, x + 0.3, F + k * 0.3, F + k * 0.3 + 0.3, 3444.7, 3445.3, k % 2 ? C.black : C.yellow, PL); }
    for (let i = 0; i < 8; i++) for (const z of [3426.5, 3435.5, 3451, 3462]) { const x = x0 + 4.6 + i * 9.25; g.cyl(x, G + 10.12, z, 0.5, 0.2, 0.32, 8, C.steel, PL); g.cyl(x, G + 9.98, z, 0.36, 0.5, 0.14, 8, C.lamp, LIT); g.box(x, G + 9.96, z, 0.66, 0.66, 0.03, 0.4, C.lamp, LIT, { bottom: true }); } });
  for (const x of [1421.5, 1440, 1460.6]) solid('col' + x, x - 0.32, x + 0.32, 3444.68, 3445.32, 10);
  for (const [x, z] of [[1416.9, 3435.5], [1435.4, 3435.5], [1453.9, 3435.5], [1416.9, 3462], [1435.4, 3462], [1453.9, 3462], [1435.4, 3451], [1472.4, 3451]]) (env.flood || (env.flood = [])).push({ x, z, y: G + 9.9, h: 9.9, sel: LAMP_LED, r: 15, noHalo: true }); // בלילה: אור על האנשים ועל המלגזה

  // ---------- סימוני הרצפה: מעבר הולכי רגל מדלת לדלת, נתיב המלגזות, אזורים ----------
  add((g) => { const y = yF + 0.02, L = (a, b, c, d, w, k) => stripe(g, a, b, c, d, w, y, k), E = (c, r) => { L(r[0], r[1], r[2], r[1], 0.12, c); L(r[2], r[1], r[2], r[3], 0.12, c); L(r[2], r[3], r[0], r[3], 0.12, c); L(r[0], r[3], r[0], r[1], 0.12, c); };
    const a = A.x - A.hw, b = A.x + A.hw; for (let z = z0 + T; z < z1 - T - 0.1; z += 7.9) stripe(g, A.x, z, A.x, Math.min(z1 - T, z + 7.9), A.hw * 2, y - 0.006, C.green); for (const x of [a, b]) L(x, z0 + T, x, z1 - T, 0.14, C.white);
    for (const z of [3433.5, 3446, 3463.5]) { for (const e of [-0.55, 0.55]) { stripe(g, A.x + e * 0.6, z + e, A.x + e * 0.6, z + e + 0.55, 0.26, y + 0.004, C.white); } } // עקבות
    for (const z of [3433.4, 3461.8]) for (let k = 0; k < 7; k++) stripe(g, a + 0.3 + k * 0.5, z - 1, a + 0.3 + k * 0.5, z + 1, 0.26, y + 0.006, C.white); // מעברי חצייה
    for (const x of P.lane) L(x, 3433.2, x, z1 - T, 0.14, C.yellow); dashed(g, 1434, 3434, 1434, z1 - T - 0.5, 0.12, y, C.yellow, 1.4, 1.4); L(1404.2, 3433.4, a, 3433.4, 0.14, C.yellow); L(1404.2, 3461.4, P.lane[0], 3461.4, 0.14, C.yellow); L(P.lane[1], 3461.4, a, 3461.4, 0.14, C.yellow);
    E(C.yellow, [1441, 3452.4, 1456.4, 3457.3]); E(C.blue, [1441.5, 3445.5, 1447.3, 3449.3]); E(C.yellow, [1422.8, 3436.8, 1427.4, 3457.2]); E(C.greenL, [1404.5, 3462.2, 1410.2, 3468.4]); });
  // שלטים תלויים ושלטי בטיחות
  const hang = (c, w, h, x, y, z) => { add((g) => { bx(g, x - w / 2 - 0.05, x + w / 2 + 0.05, y - h / 2 - 0.05, y + h / 2 + 0.05, z - 0.04, z + 0.04, C.navy, PL, { bottom: true }); for (const e of [-1, 1]) g.beam(x + e * w * 0.4, G + y + h / 2, z, x + e * w * 0.4, G + 10.7, z, 0.03, C.steel, PL); }); plate(c, w, h, x, y, z + 0.06, 0, [0.75, 0.1]); plate(c, w, h, x, y, z - 0.06, Math.PI, [0.75, 0.1]); };
  hang(title('יצוא · בניית משטחים', '', '#123C6B', '#ffffff', '#F5A623', 768, 130, 384), 4.6, 0.78, 1425.1, 5.2, 3436); hang(title('מחסן המשטחים', '', '#123C6B', '#ffffff', '#62B5E5', 768, 130, 320), 4.4, 0.75, 1413, 10.0, 3460); hang(title('ממתין לטיסה', '', '#123C6B', '#ffffff', '#F5A623', 768, 130, 320), 4.2, 0.72, 1448.6, 5.0, 3458);
  const fork = safety('warn', 'זהירות, מלגזות'), helm = safety('must', 'חובה קסדה ואפוד'), walk = safety('exit', 'יציאה'), smoke = safety('no', 'אסור לעשן');
  const Q = (c, x, y, z, yaw, w = 1.3) => plate(c, w, w / 2, x, y, z, yaw, [0.75, 0.1]);
  Q(fork, 1461.4, 2.0, z0 + T + 0.05, 0); Q(helm, 1459.9, 2.0, z0 + T + 0.05, 0); Q(walk, H.doorN[0], 3.25, z0 + T + 0.05, 0, 1.5); Q(walk, H.doorS[0], 3.25, z1 - T - 0.05, Math.PI, 1.5); Q(smoke, 1461.6, 2.0, z1 - T - 0.05, Math.PI); Q(fork, 1441, 2.4, z1 - T - 0.05, Math.PI); Q(helm, 1426.6, 2.4, z1 - T - 0.05, Math.PI); Q(fork, x0 + T + 0.05, 2.4, 3434.4, Math.PI / 2);
  H.docks.forEach((x, i) => plate(num(i + 1), 0.9, 0.9, x, D.y + S.dockOH + 0.85, z0 + T + 0.05, 0, [0.75, 0.1])); H.ramps.forEach((x, i) => plate(num(i + 1), 1.2, 1.2, x, S.gateH + 1.1, z1 - T - 0.05, Math.PI, [0.75, 0.1]));
  // השערים הסגורים מבפנים
  add((g) => H.ramps.forEach((x, i) => { if (i === S.open) { for (const e of [-1, 1]) for (let k = 0; k < 4; k++) bx(g, x + e * (S.gateW / 2 + 0.2) - 0.16, x + e * (S.gateW / 2 + 0.2) + 0.16, k * 0.35 + F, k * 0.35 + 0.35 + F, z1 - T - 0.2, z1 - T - 0.02, k % 2 ? C.black : C.yellow); return; } const w = S.gateW / 2, z = z1 - T; bx(g, x - w, x + w, F, S.gateH, z - 0.06, z, C.white); for (let k = 1; k < 8; k++) bx(g, x - w, x + w, k * 0.8 - 0.025, k * 0.8 + 0.025, z - 0.08, z - 0.06, C.steel); for (const e of [-1, 1]) bx(g, x + e * w - 0.12, x + e * w + 0.12, F, S.gateH + 0.3, z - 0.2, z, C.navy); bx(g, x - w, x + w, S.gateH, S.gateH + 0.5, z - 0.5, z, C.steelL, PL, { bottom: true }); for (const e of [-1.3, 1.3]) cone(g, x + e * 2, yF, z - 1); }));

  // הרישום: הצפוף בשכבת הפרטים. מהרחבה, מעבר לטווח שלה, נראית דרך השער הפתוח הרצפה עם הקירות המוארים
  for (const [fn] of jobs) env.detail(1440, 3445, (g) => { const c0 = g.count; fn(g); bake(g, c0, G); }, true);
}
