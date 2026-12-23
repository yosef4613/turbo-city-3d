// המזח של חנות הסירות — הגאומטריה הקבועה (r5-boats): סיפון עץ, אצבעות, עמדות חיבור עם מספר המקום, לוחות מחיר, שער, דלפק ותחנת דלק.
// נבנה בזמן הטעינה בתוך האריחים של העיר (env.geo: 0 קריאות ציור) והשלטים בגיליון השלטים של העיר (env.signBoard). אפשר ללכת על האצבעות (env.addDeck).
import * as THREE from 'three';
import { col } from '../city/geo.js';
import { K } from '../city/materials.js';
import { FONT } from '../city/brands.js';
import { LAMP_SODIUM } from '../city/lamps.js';
import { MOD } from './catalog.js';
import { PIER, BERTHS, SHOW, FINGERS, FINGER_Y, DESK, FUEL } from './berths.js';

const PL = [K.PLAIN, 0, 3, 0], LAMP = [K.LAMP, 0, 3, 0], GLOW = [K.GLOW, 0, 3, 0], AWN = [K.PLAIN, 0, 3, 0];
const C = { wood: col('#b98d5e'), woodD: col('#8a6440'), white: col('#f3f4f1'), navy: col('#12405e'), teal: col('#1e8fa6'), steel: col('#8f9aa0'), dark: col('#2a3036'), pile: col('#6d5a45'), yellow: col('#f2b632'), red: col('#c8372d'), lamp: col('#ffe6b8') };

export function buildPier({ env, ctx }) {
  const board = env.signBoard, Y = PIER.y;
  const rtl = (g, s, x, y, size, color, w = 800, align = 'center', maxW = 9e9) => {
    g.direction = 'rtl'; g.textAlign = align; g.textBaseline = 'middle'; g.fillStyle = color;
    let q = size; do { g.font = `${w} ${q}px ${FONT}`; q -= 2; } while (q > 10 && g.measureText(s).width > maxW);
    g.fillText(s, x, y);
  };
  const plate = (cell, w, h, x, y, z, yaw, em = [0.12, 0.85]) => { if (board) board.add(cell, new THREE.PlaneGeometry(w, h), x, y, z, yaw, em); };
  const cellOf = (w, h, draw, maxW, near = 3) => (board ? board.cell(w, h, draw, maxW, near) : null);
  const N = Math.PI, S = 0; // לוח שפונה דרומה: 0 · צפונה: π

  // ---------- סיפון עץ על הבטון, והאצבעות ----------
  const w = env.geo(888, 1050, 'walls');
  // לוחות לרוחב, בשלושה גוונים, עם חריץ כהה ביניהם
  const gd = env.geo(888, 1050, 'ground'), DK = [K.MARK, 0, 3, 0]; // בשכבת הקרקע, כמו פני המזח — אחרת הבטון מנצח אותם מרחוק
  const tone = [col('#b08c61'), col('#a68156'), col('#ab865b'), col('#9e7a50')], ty = Y + 0.03, z0 = 1048.2, z1 = 1051.8;
  const strip = (a, b, c) => gd.quadAuto([a, ty, z1], [b, ty, z1], [b, ty, z0], [a, ty, z0], c, DK);
  for (let x = PIER.x0 + 0.6, i = 0; x < 921; x += 0.62, i++) { strip(x, x + 0.58, tone[(i * 7 + (i >> 2)) % 4]); strip(x + 0.58, x + 0.62, C.woodD); }
  for (const f of FINGERS) {
    const cx = (f.x0 + f.x1) / 2, cz = (f.z0 + f.z1) / 2, l = f.z1 - f.z0, out = f.z1 <= PIER.z0 + 0.01 ? f.z0 : f.z1;
    w.box(cx, FINGER_Y - 0.2, cz, f.x1 - f.x0, l, 0.2, 0, C.woodD, PL, { topCol: C.woodD, bottom: true });
    for (const z of l > 7 ? [out + Math.sign(cz - out) * 0.35, cz] : [out + Math.sign(cz - out) * 0.3]) { w.cyl(cx, -3, z, 0.14, 0.14, 4.75, 7, C.pile, PL); w.cyl(cx, 1.73, z, 0.17, 0.04, 0.18, 7, C.white, PL); }
    // לוחות עם חריץ ביניהם, כמו במזח עצמו
    for (let z = f.z0 + 0.02, i = 0; z < f.z1 - 0.05; z += 0.42, i++) { const e = Math.min(f.z1 - 0.02, z + 0.38), y = FINGER_Y + 0.012; gd.quadAuto([f.x0 + 0.02, y, e], [f.x1 - 0.02, y, e], [f.x1 - 0.02, y, z], [f.x0 + 0.02, y, z], tone[(i * 5 + (i >> 1)) % 4], DK); }
    env.addDeck({ ei: -1, ax: cx, az: f.z0, bx: cx, bz: f.z1, ya: FINGER_Y, yb: FINGER_Y, w: (f.x1 - f.x0) / 2 + 0.12, ext: false });
  }

  // ---------- עמדת חיבור (מים וחשמל) עם מספר המקום — הצד שלך ----------
  for (const b of BERTHS) {
    const x = b.finger.x0 + 0.35, z = PIER.z0 + 0.45, g = b.kind === 'guest';
    w.box(x, Y, z, 0.34, 0.26, 1.05, 0, C.white, PL, { topCol: C.navy });
    w.box(x, Y + 1.05, z, 0.24, 0.2, 0.13, 0, C.lamp, LAMP);
    plate(cellOf(128, 128, (c, W, H) => { c.fillStyle = g ? '#1e8fa6' : '#12405e'; c.fillRect(0, 0, W, H); c.fillStyle = '#fff'; c.font = `800 ${g ? 48 : 84}px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.direction = 'rtl'; c.fillText(g ? 'אורח' : String(b.n), W / 2, H / 2 + 4); }, 128), 0.3, 0.3, x, Y + 0.72, z + 0.135, S);
  }

  // ---------- לוחות המחיר — ליד כל סירה למכירה ----------
  for (const b of SHOW) {
    const m = MOD[b.model], x = b.finger.x0 + 0.35, z = PIER.z1 - 0.4;
    w.box(x, Y, z, 0.07, 0.07, 1.0, 0, C.dark, PL);
    w.box(x, Y + 0.95, z, 0.98, 0.06, 0.72, 0, C.navy, PL);
    const cell = cellOf(512, 368, (c, W, H) => {
      c.fillStyle = '#fbfaf5'; c.fillRect(0, 0, W, H); c.fillStyle = '#12405e'; c.fillRect(0, 0, W, 104);
      rtl(c, m.name, W / 2, 56, 66, '#ffffff', 800, 'center', W - 40);
      rtl(c, m.he, W / 2, 142, 34, '#33424d', 600, 'center', W - 30);
      rtl(c, `${String(m.len)} מ׳ · ${m.seats} מקומות`, W / 2, 194, 36, '#33424d', 700, 'center', W - 30);
      c.fillStyle = '#f2b632'; c.fillRect(40, 232, W - 80, 104);
      c.direction = 'ltr'; c.textAlign = 'center'; c.font = `800 76px ${FONT}`; c.fillStyle = '#12405e'; c.fillText('₪ ' + m.price.toLocaleString('en-US'), W / 2, 288);
    }, 512);
    plate(cell, 0.92, 0.66, x, Y + 1.31, z - 0.035, N);
    plate(cell, 0.92, 0.66, x, Y + 1.31, z + 0.035, S);
  }

  // ---------- השער ----------
  {
    const x = 923, z0 = PIER.z0 + 0.35, z1 = PIER.z1 - 0.35;
    for (const z of [z0, z1]) { w.box(x, Y, z, 0.34, 0.34, 3.6, 0, C.white, PL); w.box(x, Y, z, 0.5, 0.5, 0.5, 0, C.navy, PL); }
    w.box(x, Y + 3.3, 1050, 0.3, 5.4, 1.15, 0, C.navy, PL, { bottom: true });
    w.box(x, Y + 4.45, 1050, 0.42, 5.6, 0.12, 0, C.yellow, PL, { bottom: true });
    const cell = cellOf(1024, 224, (c, W, H) => { c.fillStyle = '#12405e'; c.fillRect(0, 0, W, H); rtl(c, 'חנות הסירות', W / 2, 92, 128, '#ffe08a', 800, 'center', W - 60); rtl(c, 'מוכרים · מתקנים · משיטים', W / 2, 184, 46, '#dcebf2', 600); }, 1024, 8);
    plate(cell, 5.0, 1.09, x + 0.16, Y + 3.88, 1050, Math.PI / 2, [0.15, 1]);
    const back = cellOf(1024, 224, (c, W, H) => { c.fillStyle = '#12405e'; c.fillRect(0, 0, W, H); rtl(c, 'שיט נעים!', W / 2, H / 2 + 6, 120, '#ffe08a'); }, 512, 8);
    plate(back, 5.0, 1.09, x - 0.16, Y + 3.88, 1050, -Math.PI / 2, [0.15, 1]);
    for (const z of [z0, z1]) env.addCollider({ minX: x - 0.25, maxX: x + 0.25, minZ: z - 0.25, maxZ: z + 0.25, h: 3.6, id: 'boats-gate', y0: Y, y1: Y + 3.6 }, null);
  }

  // ---------- הדלפק: ביתן פתוח עם גגון פסים ----------
  {
    const x0 = 914.7, x1 = 920.5, zb = PIER.z1 - 0.12, zf = zb - 1.0;
    // הדלפק: לוחות עץ זקופים, מסד כהה, משטח לבן בולט ושלט קטן בחזית
    w.box((x0 + x1) / 2, Y, zf + 0.25, x1 - x0, 0.5, 0.98, 0, C.woodD, PL); w.box((x0 + x1) / 2, Y + 0.98, zf + 0.22, x1 - x0 + 0.16, 0.7, 0.07, 0, C.white, PL, { bottom: true }); w.box((x0 + x1) / 2, Y, zf - 0.02, x1 - x0 + 0.02, 0.06, 0.14, 0, C.navy, PL);
    for (let i = 0, k = 16, d = (x1 - x0) / k; i < k; i++) w.box(x0 + d * (i + 0.5), Y + 0.14, zf - 0.015, d - 0.035, 0.05, 0.82, 0, [C.wood, tone[1], tone[2], tone[0]][(i * 5 + (i >> 1)) % 4], PL, { noTop: true });
    plate(cellOf(512, 128, (c, W, H) => { c.fillStyle = '#12405e'; c.fillRect(0, 0, W, H); c.strokeStyle = '#ffe08a'; c.lineWidth = 6; c.strokeRect(8, 8, W - 16, H - 16); rtl(c, 'ברוכים הבאים לים', W / 2, H / 2 + 4, 62, '#ffffff', 800, 'center', W - 50); }, 512), 2.3, 0.56, (x0 + x1) / 2, Y + 0.58, zf - 0.055, N);
    { const x = x1 - 1.1, z = zf + 0.2; w.box(x, Y + 1.05, z, 0.42, 0.05, 0.3, 0.3, C.dark, PL); w.box(x, Y + 1.05, z, 0.24, 0.2, 0.02, 0.3, C.dark, PL); w.box(x0 + 1.0, Y + 1.05, z, 0.5, 0.32, 0.05, 0.1, C.white, PL); w.cyl(x0 + 1.55, Y + 1.05, z, 0.05, 0.05, 0.13, 8, C.teal, PL); }
    w.box((x0 + x1) / 2, Y, zb, x1 - x0, 0.12, 2.75, 0, C.white, PL);
    for (const x of [x0 + 0.08, x1 - 0.08]) w.box(x, Y, zf - 0.3, 0.12, 0.12, 2.6, 0, C.white, PL);
    const n = 11, dx = (x1 - x0 + 0.5) / n;
    for (let i = 0; i < n; i++) { const a = x0 - 0.25 + i * dx, c = i % 2 ? C.white : C.teal; const p = [[a, Y + 2.85, zb + 0.1], [a + dx, Y + 2.85, zb + 0.1], [a + dx, Y + 2.5, zf - 0.65], [a, Y + 2.5, zf - 0.65]]; w.quadAuto(p[0], p[1], p[2], p[3], c, AWN); w.quadAuto(p[3], p[2], p[1], p[0], c, AWN); const q = p.slice(2).reverse(); w.quadAuto(q[0], q[1], [q[1][0], Y + 2.28, q[1][2]], [q[0][0], Y + 2.28, q[0][2]], c, AWN); w.quadAuto([q[0][0], Y + 2.28, q[0][2]], [q[1][0], Y + 2.28, q[1][2]], q[1], q[0], c, AWN); }
    w.box((x0 + x1) / 2, Y + 2.36, zf + 0.3, x1 - x0 - 1, 0.14, 0.06, 0, C.lamp, LAMP, { bottom: true });
    // על הקיר האחורי: ציוד — חבלים, גלגלי הצלה, אפודים, משוטים
    for (let i = 0; i < 4; i++) { const x = x0 + 0.5 + i * 0.5; w.cyl(x, Y + 1.25, zb - 0.12, 0.17, 0.15, 0.46, 8, [C.red, C.yellow, C.teal, C.red][i], PL); }
    for (const x of [x1 - 0.7, x1 - 1.0]) { w.box(x, Y + 0.6, zb - 0.1, 0.07, 0.05, 1.7, 0, C.woodD, PL); w.box(x, Y + 2.0, zb - 0.1, 0.18, 0.04, 0.5, 0, C.woodD, PL); }
    const cell = cellOf(768, 160, (c, W, H) => { c.fillStyle = '#f3f4f1'; c.fillRect(0, 0, W, H); rtl(c, 'מכירה · ניסיון · שדרוגים', W / 2, H / 2 + 4, 74, '#12405e', 800, 'center', W - 30); }, 512);
    plate(cell, 2.7, 0.56, (x0 + x1) / 2 + 0.35, Y + 2.02, zb - 0.08, N);
    const bk = cellOf(1024, 256, (c, W, H) => { c.fillStyle = '#1e8fa6'; c.fillRect(0, 0, W, H); rtl(c, 'חנות הסירות', W / 2, 104, 128, '#ffffff', 800, 'center', W - 60); rtl(c, 'הסירות למכירה עוגנות כאן, במזח', W / 2, 206, 54, '#e4f5f8', 600, 'center', W - 60); }, 1024, 8);
    plate(bk, 5.6, 1.4, (x0 + x1) / 2, Y + 1.6, zb + 0.075, S);
    env.addCollider({ minX: x0, maxX: x1, minZ: zf, maxZ: zb + 0.1, h: 2.7, id: 'boats-desk', y0: Y, y1: Y + 2.7 }, null);
    void DESK;
  }

  // ---------- השביל מהטיילת אל השער (r4-crit-look): עד סבב 8 הלכו על דשא. ריצוף, אבן שפה, אדניות ועמודוני אור ----------
  {
    const x0 = 918.3, x1 = 969.5, zc = 1050, h = 2.55, PV = [K.PAVERS, 0, 3, 5], CB = [K.CURB, 0, 3, 3], stone = col('#D6CDBA'), curb = col('#C9C2B2'), D = 3;
    const yAt = (x) => (x < 919 ? Y + 0.05 : env.H(x, zc) + 0.07);
    for (let x = x0, xe; x < x1 - 0.01; x = xe) { // הקטע הראשון קצר ותלול: מהסיפון אל גובה היבשה
      xe = Math.min(x1, x === x0 ? 919.5 : x + D); const g = env.geo((x + xe) / 2, zc, 'ground'), v = env.geo((x + xe) / 2, zc, 'walls'), ya = yAt(x), yb = yAt(xe);
      g.quadAuto([x, ya, zc + h], [xe, yb, zc + h], [xe, yb, zc - h], [x, ya, zc - h], stone, PV);
      for (const s of [-1, 1]) v.box((x + xe) / 2, Math.min(ya, yb) - 0.25, zc + s * (h + 0.09), xe - x, 0.18, Math.abs(yb - ya) + 0.31, 0, curb, CB, { topCol: curb });
    }
    for (const x of [927.5, 938, 948.5, 959]) for (const s of [-1, 1]) {
      const y = yAt(x), z = zc + s * (h + 0.75), v = env.geo(x, z, 'walls');
      v.cyl(x + 5, y - 0.05, z - s * 0.25, 0.09, 0.09, 0.72, 8, C.dark, PL); v.cyl(x + 5, y + 0.67, z - s * 0.25, 0.13, 0.13, 0.16, 8, C.lamp, LAMP);
      v.box(x, y - 0.1, z, 2.2, 0.8, 0.55, 0, C.white, PL, { topCol: col('#4a3a2a') }); v.box(x, y + 0.02, z, 2.24, 0.84, 0.1, 0, C.navy, PL, { noTop: true });
      v.box(x, y + 0.42, z, 1.96, 0.56, 0.2, 0, col('#3f7a33'), PL, { noTop: true }); v.box(x, y + 0.62, z, 2.06, 0.66, 0.13, 0, col('#4f9040'), PL, { bottom: true }); v.box(x, y + 0.75, z, 1.8, 0.46, 0.07, 0, col('#62a84c'), PL);
      for (let i = 0; i < 9; i++) v.box(x - 0.86 + i * 0.215, y + 0.73 + ((i * 7) % 3) * 0.03, z + ((i % 3) - 1) * 0.19, 0.1, 0.1, 0.09, i, [C.red, C.white, C.yellow][i % 3], PL);
    }
  }

  // ---------- תחנת הדלק של הסירות, בקצה המזח ----------
  {
    const x = FUEL.x, z = PIER.z0 + 1.0;
    for (const s of [-1.1, 1.1]) { w.box(x + s, Y, z, 0.7, 0.5, 1.55, 0, C.yellow, PL, { topCol: C.dark }); w.box(x + s, Y + 0.95, z - 0.02, 0.5, 0.52, 0.34, 0, C.dark, PL); w.box(x + s, Y + 1.55, z, 0.7, 0.5, 0.16, 0, C.red, GLOW); }
    w.cyl(x, Y, z + 0.9, 0.09, 0.09, 3.6, 8, C.white, PL);
    w.box(x, Y + 3.45, z + 0.3, 4.4, 2.6, 0.2, 0, C.yellow, PL, { bottom: true, topCol: C.white });
    w.box(x, Y + 3.4, z + 0.2, 1.8, 0.5, 0.05, 0, C.lamp, LAMP, { bottom: true });
    const cell = cellOf(768, 160, (c, W, H) => { c.fillStyle = '#c8372d'; c.fillRect(0, 0, W, H); rtl(c, 'דלק לסירות', W / 2, H / 2 + 5, 104, '#ffffff'); }, 512, 8);
    plate(cell, 3.4, 0.7, x, Y + 4.02, z - 0.4, N, [0.15, 1]); plate(cell, 3.4, 0.7, x, Y + 4.02, z - 0.36, S, [0.15, 1]);
    env.addCollider({ minX: x - 1.5, maxX: x + 1.5, minZ: z - 0.3, maxZ: z + 0.3, h: 1.7, id: 'boats-fuel', y0: Y, y1: Y + 1.7 }, null);
  }

  // ---------- עמודי תאורה, ספסל וגלגל הצלה ----------
  for (const [x, z] of [[914.6, PIER.z0 + 0.5], ...[5, 8].map((i) => [BERTHS[i].finger.x0 + 0.35, PIER.z0 + 0.95]), [850.5, PIER.z1 - 0.5]]) {
    w.cyl(x, Y, z, 0.07, 0.05, 3.9, 6, C.dark, PL); w.box(x, Y + 3.9, z, 0.4, 0.4, 0.34, 0, C.lamp, LAMP, { bottom: true }); w.box(x, Y + 4.24, z, 0.52, 0.52, 0.07, 0, C.dark, PL, { bottom: true });
    if (env.spots) env.spots.push([x, z, 11, 0xffe2b0, 0.75, LAMP_SODIUM, Y + 4.05 - env.H(x, z)]);
  }
  { const x = 846.5, z = PIER.z1 - 0.7; w.box(x, Y + 0.42, z, 1.9, 0.5, 0.07, 0, C.wood, PL, { bottom: true }); for (const s of [-0.75, 0.75]) w.box(x + s, Y, z, 0.1, 0.45, 0.42, 0, C.dark, PL); w.box(x, Y + 0.6, z + 0.25, 1.9, 0.06, 0.4, 0, C.wood, PL); }
  void ctx;
  return { fingers: FINGERS.length, signs: board ? BERTHS.length + SHOW.length + 5 : 0 };
}
