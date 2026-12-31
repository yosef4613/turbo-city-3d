// נמל המכולות — מה שעומד בחצר ומשרת אנשים (r7-port): ביתני השערים, עמדת הדלק, מגרש הרכבים החדשים, המחסן והמשטחים של המלגזות,
// ועמודי התאורה הגבוהים. נקרא מ-portquay.js. הכול באריחי העיר ובגיליון השלטים — 0 קריאות ציור. מה שזז (המוט של המחסום, הרמזור
// שדולק, המלגזות, האנשים) — port/life.js; המקומות — port/life_sim.js ו-port/plan.js.
import * as THREE from 'three';
import { col, mixCol } from './geo.js';
import { K } from './materials.js';
import { FONT } from './brands.js';
import { LAMP_LED } from './lamps.js';
import { addDry } from '../../shared/dry.js';
import { parkedCar } from './growth/yard.js';
import { GATES, SOUTH } from '../port/plan.js';
import { BOOTHS, ARM, RUNS, PALLET_X, LIGHT } from '../port/life_sim.js';

const PM = [K.PLAIN, 0, 3, 0], LAMP = [K.LAMP, 0, 3, 0], IN = [K.INDOOR, 0, 3, 0], CONC = [K.CONCRETE, 0, 3, 0], METAL = [K.METAL, 1, 3, 0], GLS = [K.GLASS, 7611, 3.4, 1];
const C = {
  white: col('#eef0ee'), off: col('#d5d9d9'), navy: col('#1b4f82'), blue: col('#1f6fb0'), yellow: col('#f0b818'), black: col('#1d1f21'), steel: col('#8c9298'), dark: col('#33383c'), red: col('#c8312b'), lamp: col('#fff2d6'), cool: col('#f4f8ff'),
  glass: col('#7fb2c4'), wood: col('#a97f4d'), woodD: col('#7d5b35'), green: col('#2f7d5b'), conc: col('#b4afa5'), concD: col('#8f8b83'), wall: col('#d9dcd8'), roof: col('#6f8794'), crate: col('#c39a63'), wrap: col('#b9cdd6'), teal: col('#2a8a94'), orange: col('#e2661a'),
};
/** עמודי התאורה: [x, z] — בין גושי המכולות ולאורך הרחוב, מחוץ לכל נתיב */
export const MASTS = [[1286.7, 2636], [1287.1, 2738], [1286.7, 2808.5], [1286.7, 2917], [1235.2, 2801.8], [1235.2, 2869.8], [1235.2, 2937.4], [1249.5, 2980.5], [1253.6, 2606.4], [1253.6, 2682.4]];

/** o: { env, board, y0 — פני הבטון, M, drive, mark, rect, arrow } של portquay.js */
export function buildPortYard({ env, board, y0, M, drive, rect, arrow }) {
  const Y = y0, solid = (minX, maxX, minZ, maxZ, h, id) => env.addCollider({ minX, maxX, minZ, maxZ, h, id: 'port-' + id, y0: Y - 0.2, y1: Y + h }, null);
  const rtl = (c, s, x, y, size, color, w = 900, maxW = 9e9) => { c.direction = 'rtl'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = color; let q = size; do { c.font = `${w} ${q}px ${FONT}`; q -= 2; } while (q > 12 && c.measureText(s).width > maxW); c.fillText(s, x, y); };
  const plate = (cell, w, h, x, y, z, yaw, em = [0.1, 0.9]) => { if (board && cell) board.add(cell, new THREE.PlaneGeometry(w, h), x, y, z, yaw, em); };
  const cell = (w, h, draw, maxW) => (board ? board.cell(w, h, draw, maxW) : null);
  const line = (xa, xb, z, w, c, y = Y + M) => { for (let x = xa; x < xb - 0.01; x += 22) { const e = Math.min(xb, x + 22); rect(env.geo((x + e) / 2, z, 'marks'), x, e, z - w / 2, z + w / 2, y, c); } };
  const vline = (x, za, zb, w, c, y = Y + M) => { for (let z = za; z < zb - 0.01; z += 40) { const e = Math.min(zb, z + 40); rect(env.geo(x, (z + e) / 2, 'marks'), x - w / 2, x + w / 2, z, e, y, c); } };

  // ---------- הלולאה הדרומית: ירידה מהרחוב, נתיב נכנס, פנייה, נתיב יוצא ----------
  const { zin, zout, x0 } = SOUTH;
  for (const [z, d] of [[zin, -1], [zout, 1]]) {
    drive(1288, 1300, z - 3.2, z + 3.2);
    for (const x of [1248.5, 1275]) arrow(x, z, d, 'x');
    line(1281.2, 1281.6, z, 5.2, C.white); // קו העצירה לפני המחסום
  }
  line(x0 + 4, 1287.8, zin - 2.4, 0.14, C.white); line(x0 + 4, 1287.8, zin + 2.4, 0.14, C.white); line(x0 + 4, 1287.8, zout - 2.4, 0.14, C.white); line(x0 + 4, 1287.8, zout + 2.4, 0.14, C.white);
  vline(x0 - 2.4, zin + 2, zout - 2, 0.14, C.white);
  { // הפינות החיצוניות והאי שבאמצע
    const g = env.geo(x0, (zin + zout) / 2, 'marks'), arc = (cx, cz, r, a0) => { for (let i = 0; i < 6; i++) { const P = (k, q) => { const a = a0 + (k / 6) * Math.PI / 2; return [cx + Math.cos(a) * q, Y + M, cz + Math.sin(a) * q]; }; g.quadAuto(P(i + 1, r - 0.07), P(i + 1, r + 0.07), P(i, r + 0.07), P(i, r - 0.07), C.white, PM); } };
    arc(x0 + 4, zin + 4, 6.4, Math.PI); arc(x0 + 4, zout - 4, 6.4, Math.PI / 2);
  }
  // תיבות עצירה: מילוי דלק, והעמסת רכבים
  for (const [p, c] of [[SOUTH.fuel, C.yellow], [SOUTH.cars, C.blue]]) { for (const s of [-1.75, 1.75]) line(p.x - 8, p.x + 8, p.z + s, 0.16, c); for (const s of [-8, 8]) rect(env.geo(p.x + s, p.z, 'marks'), p.x + s - 0.15, p.x + s + 0.15, p.z - 1.75, p.z + 1.75, Y + M, c); }

  // ---------- השערים: ביתנים ----------
  const signIn = cell(640, 192, (c, W, H) => { c.fillStyle = '#1b4f82'; c.fillRect(0, 0, W, H); c.strokeStyle = '#ffffff'; c.lineWidth = 7; c.strokeRect(9, 9, W - 18, H - 18); rtl(c, 'כניסת משאיות', W / 2, H / 2 + 5, 100, '#ffffff', 900, W - 56); }, 512);
  const signOut = cell(640, 192, (c, W, H) => { c.fillStyle = '#c8312b'; c.fillRect(0, 0, W, H); c.strokeStyle = '#ffffff'; c.lineWidth = 7; c.strokeRect(9, 9, W - 18, H - 18); rtl(c, 'יציאה', W / 2, H / 2 + 5, 120, '#ffffff'); }, 512);
  const signNo = cell(640, 192, (c, W, H) => { c.fillStyle = '#f1f2ef'; c.fillRect(0, 0, W, H); c.fillStyle = '#c8312b'; c.beginPath(); c.arc(W - 100, H / 2, 68, 0, 7); c.fill(); c.fillStyle = '#fff'; c.fillRect(W - 146, H / 2 - 14, 92, 28); rtl(c, 'אין כניסה', W / 2 - 80, H / 2 + 5, 104, '#1d1f21', 900, W - 230); }, 512);
  const gateNo = cell(256, 192, (c, W, H) => { c.fillStyle = '#f0b818'; c.fillRect(0, 0, W, H); rtl(c, 'ביקורת', W / 2, 62, 66, '#1d1f21'); rtl(c, 'שער הנמל', W / 2, 134, 50, '#1d1f21', 800); }, 256);
  for (const b of BOOTHS) {
    const { x, z } = b, g = env.geo(x, z, 'walls'), w = 2.5, d = 1.9, t = Y + 0.14;
    g.box(x, Y - 0.1, z, w + 0.5, d + 0.4, 0.24, 0, C.concD, CONC);
    g.box(x, t, z, w, d, 0.95, 0, C.white, PM, { noTop: true }); g.box(x, t + 0.78, z, w + 0.05, d + 0.05, 0.17, 0, C.blue, PM);
    g.box(x, t + 0.95, z, w - 0.08, d - 0.08, 0.42, 0, col('#5d6f73'), IN, { noTop: true }); g.box(x, t + 1.37, z, w - 0.08, d - 0.08, 0.5, 0, col('#93a19a'), IN, { noTop: true }); g.box(x, t + 1.87, z, w - 0.08, d - 0.08, 0.28, 0, col('#e6d3a4'), IN, { noTop: true }); // החלונות: פנים מואר, גם בלילה
    for (const [ax, az, aw, ad] of [[0, d / 2 - 0.02, 0.06, 0.05], [w / 2 - 0.02, 0, 0.05, 0.06], [-w / 2 + 0.02, 0.35, 0.05, 0.06]]) g.box(x + ax, t + 0.95, z + az, aw, ad, 1.2, 0, C.white, PM, { noTop: true });
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.box(x + sx * (w / 2 - 0.06), t + 0.95, z + sz * (d / 2 - 0.06), 0.13, 0.13, 1.22, 0, C.white, PM, { noTop: true });
    g.box(x, t + 2.15, z, w + 0.1, d + 0.1, 0.2, 0, C.white, PM, { noTop: true }); g.box(x, t + 2.35, z, w + 0.8, d + 0.6, 0.16, 0, C.navy, PM, { bottom: true, topCol: C.roof });
    for (const s of [-1, 1]) g.box(x + s * (w / 2 + 0.16), t + 2.29, z, 0.18, 1.3, 0.06, 0, C.lamp, LAMP, { bottom: true });
    g.box(x - w / 2 - 0.03, t, z - 0.3, 0.05, 0.86, 2.0, 0, C.navy, PM); g.box(x - w / 2 - 0.06, t + 1.05, z - 0.3, 0.02, 0.6, 0.75, 0, C.glass, GLS); // הדלת
    g.box(x + 0.5, t + 2.51, z - 0.35, 0.8, 0.6, 0.45, 0, C.off, PM, { topCol: C.steel }); // מזגן
    plate(gateNo, 0.8, 0.6, x + w / 2 + 0.03, t + 0.42, z, Math.PI / 2);
    solid(x - w / 2 - 0.1, x + w / 2 + 0.1, z - d / 2 - 0.1, z + d / 2 + 0.1, 2.6, 'booth-' + b.id);
    if (env.spots) env.spots.push([x, z + 0.8, 9, 0xfff2d6, 0.8, LAMP_LED, 2.6]);
    // השלט: על הגג, אל הרחוב ואל החצר
    const inn = b.id !== 'out', out = b.id !== 'in', sy = t + 3.05;
    for (const s of [-0.9, 0.9]) g.box(x + w / 2 + 0.1, t + 2.5, z + s, 0.07, 0.07, 0.95, 0, C.steel, PM);
    g.box(x + w / 2 + 0.1, sy - 0.43, z, 0.09, 2.62, 0.86, 0, C.steel, PM);
    plate(inn ? signIn : signNo, 2.56, 0.8, x + w / 2 + 0.16, sy, z, Math.PI / 2, [0.12, 0.95]); if (out) plate(signOut, 2.56, 0.8, x + w / 2 + 0.04, sy, z, -Math.PI / 2, [0.12, 0.95]);
  }
  // תיבת המחסום, הרמזור, ואבני שפה צבועות סביב
  for (const q of GATES) {
    const z = ARM.z(q), x = q.x, g = env.geo(x, z, 'walls');
    for (let i = 0; i < 4; i++) g.box(x, Y + i * 0.27, z, 0.46, 0.46, 0.27, 0, i % 2 ? C.white : C.red, PM, { noTop: i < 3 });
    g.box(x, Y - 0.1, z - 0.1, 0.9, 1.1, 0.22, 0, C.yellow, PM);
    const lz = z - LIGHT.dz, lx = x; // הרמזור פונה אל מי שמתקרב
    g.cyl(lx, Y, lz, 0.05, 0.05, LIGHT.y - 0.35, 6, C.steel, PM, { noTop: true }); g.box(lx, Y + LIGHT.y - 0.38, lz, 0.22, 0.3, 0.76, 0, C.black, PM, { bottom: true });
    for (const s of [0.19, -0.19]) { g.box(lx - q.dir * 0.13, Y + LIGHT.y + s - 0.11, lz, 0.05, 0.2, 0.2, 0, C.dark, PM); g.box(lx - q.dir * 0.19, Y + LIGHT.y + s + 0.11, lz, 0.18, 0.24, 0.03, 0, C.black, PM, { bottom: true }); }
    solid(x - 0.3, x + 0.3, lz - 0.1, z + 0.28, 1.2, 'barrier-' + q.id);
  }

  // ---------- עמדת מילוי הדלק: אי צר מצפון לנתיב, גשר עבודה, זרוע טעינה מעל הנתיב, וצינורות מהמכלים ----------
  {
    const { x, z } = SOUTH.fuel, zi = z - 3.35, g = env.geo(x, zi, 'walls'), top = Y + 3.5; // האי: z 2969.9–2971.4
    g.box(x, Y - 0.05, zi, 14, 1.5, 0.23, 0, C.concD, CONC); for (let i = 0; i < 14; i++) g.box(x - 6.5 + i, Y + 0.02, zi + 0.76, 1, 0.03, 0.16, 0, i % 2 ? C.black : C.yellow, PM);
    for (const sx of [-3.4, 0, 3.4]) for (const sz of [-0.55, 0.5]) g.box(x + sx, Y + 0.18, zi + sz, 0.16, 0.16, 6.1, 0, C.steel, PM, { noTop: true });
    g.box(x, top - 0.14, zi, 7.2, 1.25, 0.14, 0, C.steel, PM, { bottom: true }); // המשטח
    for (const h of [0.55, 1.05]) { g.beam(x - 3.5, top + h, zi + 0.6, x - 0.9, top + h, zi + 0.6, 0.06, C.yellow, PM); g.beam(x + 0.9, top + h, zi + 0.6, x + 3.5, top + h, zi + 0.6, 0.06, C.yellow, PM); g.beam(x - 3.5, top + h, zi - 0.6, x + 3.5, top + h, zi - 0.6, 0.06, C.yellow, PM); }
    for (let i = 0; i < 9; i++) g.box(x - 6.35 + i * 0.36, Y + 0.18 + i * 0.36, zi - 0.05, 0.36, 0.85, 0.07, 0, C.steel, PM, { bottom: true }); // המדרגות
    for (const s of [-0.5, 0.42]) { g.beam(x - 6.5, Y + 0.25, zi + s - 0.03, x - 3.3, top - 0.05, zi + s - 0.03, 0.08, C.yellow, PM); g.beam(x - 6.5, Y + 1.2, zi + s, x - 3.3, top + 1.0, zi + s, 0.06, C.yellow, PM); }
    g.box(x, Y + 6.28, zi + 0.15, 8.4, 2.3, 0.2, 0, C.white, PM, { bottom: true, topCol: C.off }); g.box(x, Y + 6.2, zi + 1.31, 8.44, 0.06, 0.42, 0, C.teal, PM); // הגג
    for (const sx of [-2.4, 2.4]) g.box(x + sx, Y + 6.2, zi + 0.2, 1.5, 0.35, 0.08, 0, C.cool, LAMP, { bottom: true });
    // הזרוע: עמוד מסתובב, מוט אל מעל הנתיב, וצינור יורד עם מפרק
    for (const [sx, c] of [[-0.55, C.red], [0.55, C.green]]) {
      const ax = x + sx; g.cyl(ax, Y + 0.18, zi - 0.25, 0.09, 0.09, 4.9, 7, c, PM); g.cyl(ax, Y + 4.7, zi - 0.25, 0.16, 0.16, 0.3, 7, C.steel, PM);
      const ez = z + (sx < 0 ? -0.2 : -1.6); g.beam(ax, Y + 4.95, zi - 0.25, ax, Y + 5.35, ez, 0.15, c, PM); g.beam(ax, Y + 5.35, ez, ax, Y + 4.55, ez + 0.12, 0.13, C.steel, PM); g.beam(ax, Y + 5.95, zi - 0.25, ax, Y + 5.36, ez - 0.4, 0.04, C.dark, PM);
    }
    // הצינורות מהמכלים, ארון הבקרה, לחצן חירום וגלגל הברז
    const zp = 2969.75;
    [[0.28, C.red], [0.5, C.green], [0.72, C.white]].forEach(([h, c], i) => { g.beam(1251.2, Y + h, zp + i * 0.02, x + 0.6 - i * 0.55, Y + h, zp + i * 0.02, 0.13, c, PM); });
    for (let sx = 1252.5; sx < x; sx += 3) g.box(sx, Y, zp + 0.02, 0.12, 0.28, 0.86, 0, C.steel, PM);
    g.box(x + 2.3, Y + 0.18, zi, 0.9, 0.5, 1.5, 0, C.off, PM); g.box(x + 2.3, Y + 1.02, zi + 0.26, 0.6, 0.02, 0.36, 0, C.lamp, LAMP); g.box(x + 1.4, Y + 0.18, zi + 0.3, 0.16, 0.12, 1.2, 0, C.yellow, PM); g.box(x + 1.4, Y + 1.38, zi + 0.36, 0.2, 0.12, 0.2, 0, C.red, PM);
    solid(x - 6.6, x + 7, zi - 0.75, zi + 0.76, 2.2, 'fuel');
    plate(cell(1024, 128, (c, W, H) => { c.fillStyle = '#2a8a94'; c.fillRect(0, 0, W, H); rtl(c, 'עמדת מילוי דלק', W / 2, H / 2 + 4, 88, '#ffffff'); }, 512), 3.3, 0.4, x, Y + 6.41, zi + 1.35, 0, [0.12, 0.95]);
    plate(cell(320, 320, (c, W, H) => { c.fillStyle = '#ffffff'; c.fillRect(0, 0, W, H); c.strokeStyle = '#c8312b'; c.lineWidth = 26; c.beginPath(); c.arc(W / 2, 130, 96, 0, 7); c.stroke(); c.beginPath(); c.moveTo(W / 2 - 66, 64); c.lineTo(W / 2 + 66, 196); c.stroke(); rtl(c, 'אסור לעשן', W / 2, 280, 52, '#1d1f21', 900, W - 24); }, 256), 0.72, 0.72, x + 5, Y + 1.6, zi + 0.44, 0);
    g.box(x + 5, Y + 0.18, zi + 0.38, 0.08, 0.08, 1.8, 0, C.steel, PM);
    if (env.spots) { env.spots.push([x - 2.4, z - 1.5, 15, 0xf4f8ff, 0.8, LAMP_LED, 6.2]); env.spots.push([x + 2.4, z - 1.5, 15, 0xf4f8ff, 0.8, LAMP_LED, 6.2]); }
    // מאצרת המכלים: קיר נמוך, שני מכלים אנכיים וסולם
    const bx0 = 1237, bx1 = 1251.4, bz0 = 2957.6, bz1 = 2968.2, gt = env.geo(1244, 2963, 'walls');
    for (const [a, b, c, d] of [[bx0, bx1, bz0, bz0], [bx0, bx1, bz1, bz1], [bx0, bx0, bz0, bz1], [bx1, bx1, bz0, bz1]]) gt.box((a + b) / 2, Y - 0.1, (c + d) / 2, b - a + 0.3, d - c + 0.3, 1.0, 0, C.conc, CONC, { topCol: C.yellow, topPar: PM });
    for (const [tx, c] of [[1240.9, C.red], [1247.5, C.green]]) {
      gt.cyl(tx, Y, 2962.9, 2.9, 2.9, 6.2, 14, C.white, PM, { noTop: true }); gt.cyl(tx, Y + 6.2, 2962.9, 2.95, 0.4, 0.55, 14, C.off, PM); gt.cyl(tx, Y + 5.0, 2962.9, 2.92, 2.92, 0.5, 14, c, PM, { noTop: true });
      for (const s of [-0.25, 0.25]) gt.box(tx + s, Y, 2965.95, 0.05, 0.05, 7.2, 0, C.yellow, PM); for (let i = 0; i < 9; i++) gt.box(tx, Y + 0.5 + i * 0.72, 2965.95, 0.5, 0.04, 0.05, 0, C.yellow, PM, { noTop: true });
      gt.beam(tx, Y + 0.4, 2965.6, tx, Y + 0.4, zp, 0.14, c, PM); gt.beam(tx, Y + 0.4, zp, 1251.2, Y + (c === C.red ? 0.28 : 0.5), zp, 0.13, c, PM);
    }
    const dz = cell(512, 160, (c, W, H) => { c.fillStyle = '#f0b818'; c.fillRect(0, 0, W, H); rtl(c, 'חומר דליק', W / 2, H / 2 + 4, 96, '#1d1f21'); }, 256);
    plate(dz, 1.9, 0.6, 1244.2, Y + 0.48, bz1 + 0.17, 0);
    solid(bx0 - 0.2, bx1 + 0.2, bz0 - 0.2, bz1 + 0.2, 6.5, 'tanks');
  }

  // ---------- מגרש הרכבים החדשים (מספינת הרכבים): שתי שורות של חמש, מדרום לשער היציאה ----------
  {
    const xa = 1274.2, xb = 1283.8, z0 = 2997.2, st = 2.75, cols = ['#c8312b', '#e9ecec', '#1f5fa8', '#30363c', '#f0b818', '#8e979f', '#2aa6b8', '#e2661a', '#e9ecec', '#1f8a70'], kinds = ['sedan', 'suv', 'hatch', 'minivan', 'sedan', 'hatch', 'suv', 'sedan', 'minivan', 'suv'];
    for (let i = 0; i < 10; i++) {
      const r = i % 2, x = r ? xb : xa, z = z0 + (i >> 1) * st + 0.4;
      parkedCar(env.geo(x, z, 'walls'), kinds[i], cols[i], x, Y, z, r ? Math.PI / 2 : -Math.PI / 2);
      solid(x - 2.25, x + 2.25, z - 0.9, z + 0.9, 1.45, 'newcar' + i);
    }
    for (let i = 0; i <= 5; i++) for (const x of [xa, xb]) line(x - 2.6, x + 2.6, z0 - 1 + i * st + 0.05, 0.1, C.white);
    const x0b = 1271.3, x1b = 1286.7, zb = z0 + 5 * st - 0.2; // גדר שרשרת נמוכה, פתוחה מצפון
    for (const [ax, az, bx, bz] of [[x0b, z0 - 1.2, x0b, zb], [x0b, zb, x1b, zb], [x1b, z0 - 1.2, x1b, zb]]) { const n = 5, g = env.geo((ax + bx) / 2, (az + bz) / 2, 'walls'); for (let i = 0; i <= n; i++) g.box(ax + ((bx - ax) * i) / n, Y, az + ((bz - az) * i) / n, 0.09, 0.09, 0.95, 0, C.yellow, PM); for (const h of [0.5, 0.88]) g.beam(ax, Y + h, az, bx, Y + h, bz, 0.045, C.steel, PM); solid(Math.min(ax, bx) - 0.08, Math.max(ax, bx) + 0.08, Math.min(az, bz) - 0.08, Math.max(az, bz) + 0.08, 1, 'lot' + Math.round(ax + az + bx)); }
    const sx = 1272.6, sz = 2995.4, g = env.geo(sx, sz, 'walls');
    for (const s of [-1.1, 1.1]) g.box(sx + s, Y, sz, 0.09, 0.09, 1.9, 0, C.steel, PM); g.box(sx, Y + 1.05, sz, 2.5, 0.07, 0.86, 0, C.navy, PM);
    const cc = cell(640, 208, (c, W, H) => { c.fillStyle = '#1b4f82'; c.fillRect(0, 0, W, H); rtl(c, 'רכבים חדשים', W / 2, 74, 92, '#ffffff', 900, W - 40); rtl(c, 'מספינת הרכבים', W / 2, 154, 58, '#ffd24a', 700, W - 40); }, 384);
    plate(cc, 2.4, 0.78, sx, Y + 1.48, sz - 0.05, Math.PI); solid(sx - 1.2, sx + 1.2, sz - 0.1, sz + 0.1, 1.9, 'lotsign');
  }

  // ---------- המחסן הפתוח והמשטחים של המלגזות ----------
  const pallet = (x, z, y, k, two) => {
    const g = env.geo(x, z, 'walls'), c = [C.crate, C.wrap, C.teal, C.off][k % 4];
    g.box(x, y, z, 1.2, 1.0, 0.14, 0, C.woodD, PM, { topCol: C.wood }); g.box(x, y + 0.14, z, 1.1, 0.92, two ? 0.96 : 0.9, 0, c, PM, { topCol: mixCol(c, C.white, 0.25) });
    if (k % 4 === 0) g.box(x, y + 0.5, z, 1.13, 0.95, 0.09, 0, C.woodD, PM, { noTop: true });
  };
  let n = 0;
  for (const r of RUNS) for (const side of [r.a, r.b]) {
    for (const [z, y] of side) { if (y > 0.5) pallet(PALLET_X, z, Y, n, true); for (let q = 0; q < 2; q++) { const h = (n * 7 + q * 3) % 3; if (q || h) for (let t = 0; t < Math.max(1, h); t++) pallet(1282.4 + q * 1.5, z, Y + t * 1.12, n + q + t, true); } n++; }
    const a = side[0][0] - 1.1, b = side[2][0] + 1.1; vline(1278.95, a, b, 0.12, C.yellow); line(1278.95, 1285, a, 0.12, C.yellow); line(1278.95, 1285, b, 0.12, C.yellow);
    solid(PALLET_X - 0.55, 1284.6, a + 0.55, b - 0.55, 1.1, 'pallets' + Math.round(a));
  }
  for (const r of RUNS) for (let z = r.a[2][0] + 5; z < r.b[0][0] - 5; z += 6) vline(1271.5, z, z + 3, 0.12, C.yellow);
  {
    const xa = 1281.0, xb = 1287.3, z0 = 2862.2, z1 = 2897.8, h = 5.6, bays = 6, g = env.geo(xb, (z0 + z1) / 2, 'walls');
    addDry('port-shed', [[xa - 1.5, z0 - 0.4], [xb + 0.2, z0 - 0.4], [xb + 0.2, z1 + 0.4], [xa - 1.5, z1 + 0.4]], Y - 1, Y + h);
    for (let i = 0; i <= bays; i++) {
      const z = z0 + ((z1 - z0) * i) / bays;
      g.box(xa, Y, z, 0.26, 0.26, h, 0, C.navy, PM, { noTop: true }); g.beam(xa - 1.4, Y + h + 0.42, z, xb, Y + h - 0.35, z, 0.24, C.navy, PM); solid(xa - 0.15, xa + 0.15, z - 0.15, z + 0.15, h, 'shed' + i);
      for (const [o, c] of [[0.2, C.yellow], [0.5, C.black], [0.8, C.yellow]]) g.box(xa, Y + o, z, 0.29, 0.29, 0.3, 0, c, PM, { noTop: true });
      if (i < bays) { const zb = z0 + ((z1 - z0) * (i + 1)) / bays, zc = (z + zb) / 2; g.box(xb, Y, zc, 0.2, zb - z, h - 0.5, 0, C.wall, METAL, { bays: 0.5 }); g.box(xa + 2.6, Y + h - 0.42, zc, 1.6, 0.3, 0.09, 0, C.cool, LAMP, { bottom: true }); }
    }
    for (const z of [z0, z1]) g.box((xa + 1.8 + xb) / 2, Y, z, xb - xa - 1.8, 0.2, h - 0.45, 0, C.wall, METAL, { bays: 0.5 });
    for (let i = 0; i < 3; i++) { const a = z0 - 0.4 + ((z1 - z0 + 0.8) * i) / 3, b = z0 - 0.4 + ((z1 - z0 + 0.8) * (i + 1)) / 3, gg = env.geo(xb, (a + b) / 2, 'walls'), p = (x, y, z) => [x, Y + y, z]; gg.quadAuto(p(xa - 1.5, h + 0.62, b), p(xb + 0.2, h - 0.2, b), p(xb + 0.2, h - 0.2, a), p(xa - 1.5, h + 0.62, a), C.roof, METAL); gg.quadAuto(p(xa - 1.5, h + 0.5, a), p(xb + 0.2, h - 0.32, a), p(xb + 0.2, h - 0.32, b), p(xa - 1.5, h + 0.5, b), C.off, PM); }
    g.box(xa - 1.52, Y + h + 0.2, (z0 + z1) / 2, 0.12, z1 - z0 + 0.9, 0.85, 0, C.navy, PM, { bottom: true });
    plate(cell(1024, 128, (c, W, H) => { c.fillStyle = '#1b4f82'; c.fillRect(0, 0, W, H); rtl(c, 'מחסן 4 · קבלת סחורה', W / 2, H / 2 + 5, 92, '#ffffff', 900, W - 40); }, 768), 6.4, 0.8, xa - 1.6, Y + h + 0.62, (z0 + z1) / 2, -Math.PI / 2, [0.14, 0.95]);
    solid(xb - 0.15, xb + 0.15, z0, z1, h, 'shed-e'); solid(xa + 1.8, xb, z0 - 0.12, z0 + 0.12, h, 'shed-n'); solid(xa + 1.8, xb, z1 - 0.12, z1 + 0.12, h, 'shed-s');
    // מדפים לאורך הקיר, עם ארגזים; שולחן ופח ליד המחסנאי
    for (const [a, b] of [[2873.6, 2879.4], [2881, 2886.8]]) { const zc = (a + b) / 2, L = b - a; for (const y of [0.1, 1.55, 3.0]) { g.box(1286.5, Y + y, zc, 1.1, L, 0.1, 0, C.orange, PM, { bottom: true }); for (let i = 0; i < 4; i++) { const q = (i * 7 + Math.round(y * 4 + a) * 3 + i * i) % 5; if (q) g.box(1286.5, Y + y + 0.1, a + (L * (i + 0.5)) / 4, 0.85, L / 4 - 0.25, 0.55 + q * 0.14, 0, [C.crate, C.wrap, C.off, C.teal, C.crate][q], PM); } } for (const z of [a, zc, b]) g.box(1285.98, Y, z, 0.09, 0.09, 4.3, 0, C.blue, PM); solid(1285.9, 1287.2, a, b, 4.3, 'rack' + Math.round(a)); }
    if (env.spots) for (const z of [2868, 2880, 2892]) env.spots.push([xa + 1.5, z, 16, 0xf4f8ff, 0.8, LAMP_LED, 5.2]);
  }

  // ---------- עמודי תאורה גבוהים: 27 מ', כתר עם שישה זרקורים ----------
  for (const [x, z] of MASTS) {
    const g = env.geo(x, z, 'walls'), h = 27;
    g.cyl(x, Y - 0.1, z, 0.7, 0.6, 0.75, 8, C.conc, CONC); for (let i = 0; i < 2; i++) g.cyl(x, Y + 0.1 + i * 0.3, z, 0.72, 0.7, 0.15, 8, C.yellow, PM, { noTop: true });
    g.cyl(x, Y + 0.6, z, 0.3, 0.13, h - 0.6, 7, C.off, PM, { noTop: true }); g.box(x + 0.32, Y + 1.0, z, 0.14, 0.34, 0.8, 0, C.steel, PM);
    g.cyl(x, Y + h - 0.35, z, 1.15, 1.15, 0.12, 8, C.steel, PM, { topCol: C.dark }); g.cyl(x, Y + h - 0.23, z, 0.2, 0.05, 1.1, 6, C.off, PM);
    for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2, px = x + Math.cos(a) * 1.25, pz = z + Math.sin(a) * 1.25; g.box(px, Y + h - 0.72, pz, 0.34, 0.72, 0.36, a, C.cool, LAMP, { bottom: true, topCol: C.dark, topPar: PM }); }
    solid(x - 0.65, x + 0.65, z - 0.65, z + 0.65, 3, 'mast' + Math.round(z));
    if (env.spots) env.spots.push([x, z, 46, 0xf4f8ff, 0.8, 0, h]);
  }
  // שביל ההליכה של העובדים לאורך הרציף
  for (let z = 2588; z < 2803; z += 4.5) rect(env.geo(1198, z, 'marks'), 1197.45, 1198.55, z, z + 2.7, Y + M + 0.006, C.green);
}
