// הטרמינל מבפנים — שלב 2: הגאומטריה הקבועה של צד הנחיתה. נבנה בכניסה לטרמינל ומשתחרר ביציאה (כמו האולם).
//   lower — מפלס הנחיתות (רצפה, תקרה, קירות, ביקורת גבולות, אולם הכבודה (הגוף של 3 הסרטים, ההזנות, העגלות), המכס, אולם היוצאים,
//           חדר הצוות וחדר העובדים) · esc — המדרגות הנעות ושולי הבארות (נראות משני המפלסים)
//   colliders עם מפלס (lv 1 — מפלס הנחיתות; lv 0 — מעקות הבארות באולם) · spots עם y ו-lv · signs (אטלס צד הנחיתה) · dyn (לוחות חיים)
// הכול בבונה של הבית (src/systems/home/geom.js): צבע לקודקוד + סוג חומר (TK) + אור אפוי.
import * as THREE from 'three';
import { createBuilder } from '../../../../home/geom.js';
import { TK } from '../material.js';
import { LOW, ZB, XBC, XCUS, XCDIV, ZPRE, LOWER_Y } from './plan.js';

const C = {
  floor: '#e6e2da', floorBag: '#d9d6cf', wall: '#ebe8e1', wallWarm: '#e3d9c8', ceil: '#f1f0ec', steel: '#c9ced3', dark: '#2b3036',
  black: '#17191c', chrome: '#d6dadd', counter: '#f2f0ea', belt: '#33363b', rubber: '#1e2023', glass: '#bcd3dc', mullion: '#9aa3ab',
  seat: '#2c3440', wood: '#a4774c', woodDark: '#6e4a2c', carpet: '#41506a', green: '#1e7a34', red: '#a3161b', yellow: '#f2c230',
  locker: '#8d98a3', booth: '#24384f',
};

/** מלבן פחות חור (מלבן) → עד 4 מלבנים [x0,z0,x1,z1] */
export function rectMinus(r, h) {
  const [x0, z0, x1, z1] = r;
  if (h.x1 <= x0 || h.x0 >= x1 || h.z1 <= z0 || h.z0 >= z1) return [r];
  const out = [];
  if (h.z0 > z0) out.push([x0, z0, x1, h.z0]);
  if (h.z1 < z1) out.push([x0, h.z1, x1, z1]);
  const za = Math.max(z0, h.z0), zb = Math.min(z1, h.z1);
  if (h.x0 > x0) out.push([x0, za, h.x0, zb]);
  if (h.x1 < x1) out.push([h.x1, za, x1, zb]);
  return out;
}
const minusAll = (r, holes) => { let L = [r]; for (const h of holes) L = L.flatMap((q) => rectMinus(q, h)); return L.filter((q) => q[2] - q[0] > 1e-3 && q[3] - q[1] > 1e-3); };

export function buildArrivals(P, A) {
  const B = createBuilder();   // מפלס הנחיתות — אטום
  const Gb = createBuilder();  // מפלס הנחיתות — זכוכית
  const E = createBuilder();   // המדרגות הנעות ושולי הבארות
  const Eg = createBuilder();  // זכוכית המעקות
  const Y = LOWER_Y, HC = LOW.h, YC = Y + HC;
  const signs = [], dyn = [], segs = [], boxes = [], lamps = [], spots = [];

  // ---------- עזרים (מקומי; y יחסית לרצפת המפלס) ----------
  const box = (x0, y0, z0, x1, y1, z1, c, k = TK.plain, skip = null) => B.box(x1 - x0, y1 - y0, z1 - z0, (x0 + x1) / 2, Y + (y0 + y1) / 2, (z0 + z1) / 2, c, k, 0, skip);
  const gbox = (x0, y0, z0, x1, y1, z1) => Gb.box(x1 - x0, y1 - y0, z1 - z0, (x0 + x1) / 2, Y + (y0 + y1) / 2, (z0 + z1) / 2, C.glass, TK.plain);
  const cyl = (r, h, x, y, z, c, k, seg = 10, caps = true) => B.cyl(r, h, x, Y + y, z, c, k, seg, caps);
  const block = (x0, z0, x1, z1, lv = 1) => boxes.push({ x: (x0 + x1) / 2, z: (z0 + z1) / 2, hw: Math.abs(x1 - x0) / 2, hd: Math.abs(z1 - z0) / 2, lv });
  const wallSeg = (ax, az, bx, bz, t = 0.2, lv = 1) => segs.push([ax, az, bx, bz, t / 2, lv]);
  const sign = (cell, x, y, z, w, h, face, glow = 1) => signs.push({ cell, x, y: Y + y, z, w, h, face, glow });
  const lamp = (x, z, r = 7, i = 1) => lamps.push({ x, y: Y, z, r, i });
  const spot = (kind, x, z, yaw, tag, extra = {}) => spots.push({ kind, x, z, yaw, tag, y: Y, lv: 1, ...extra });
  // שלט תלוי מהתקרה (שני צדדים או צד אחד), עם לוח אחורי ומוטות
  const hang = (cell, x, y, z, w, h, faces = ['n', 's'], axis = 'x') => {
    const t = 0.12;
    if (axis === 'x') box(x - w / 2 - 0.08, y - h / 2 - 0.08, z - t, x + w / 2 + 0.08, y + h / 2 + 0.08, z + t, C.black, TK.screen);
    else box(x - t, y - h / 2 - 0.08, z - w / 2 - 0.08, x + t, y + h / 2 + 0.08, z + w / 2 + 0.08, C.black, TK.screen);
    for (const f of faces) {
      const o = t + 0.015;
      if (f === 'n') sign(cell, x, y, z - o, w, h, 'n'); else if (f === 's') sign(cell, x, y, z + o, w, h, 's');
      else if (f === 'e') sign(cell, x + o, y, z, w, h, 'e'); else sign(cell, x - o, y, z, w, h, 'w');
    }
    for (const d of [-w / 2 + 0.3, w / 2 - 0.3]) {
      const px = axis === 'x' ? x + d : x, pz = axis === 'x' ? z : z + d;
      B.rod([px, Y + y + h / 2 + 0.08, pz], [px, YC, pz], 0.02, C.steel, TK.metal, 4);
    }
  };
  function floorRect(x0, z0, x1, z1, c, k, step = 2.5, y = 0) {
    const nx = Math.max(1, Math.round((x1 - x0) / step)), nz = Math.max(1, Math.round((z1 - z0) / step));
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
      const a = x0 + (x1 - x0) * i / nx, b = x0 + (x1 - x0) * (i + 1) / nx, p = z0 + (z1 - z0) * j / nz, q = z0 + (z1 - z0) * (j + 1) / nz;
      B.quad([a, Y + y, q], [b, Y + y, q], [b, Y + y, p], [a, Y + y, p], [0, 1, 0], c, k);
    }
  }
  function ceilRect(x0, z0, x1, z1, c) {
    const step = 6;
    for (let x = x0; x < x1 - 1e-3; x += step) for (let z = z0; z < z1 - 1e-3; z += step) {
      const b = Math.min(x1, x + step), q = Math.min(z1, z + step);
      B.quad([x, YC, z], [b, YC, z], [b, YC, q], [x, YC, q], [0, -1, 0], c, TK.plaster);
    }
  }
  // קיר אנכי ברשת (לאור האפוי), פונה ל-n — מ-y0 עד y1 (יחסית לרצפה)
  function wallGrid(ax, az, bx, bz, y0, y1, c, k, n, step = 3) {
    const L2 = Math.hypot(bx - ax, bz - az), nu = Math.max(1, Math.round(L2 / step)), nv = Math.max(1, Math.round((y1 - y0) / step));
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
      const t0 = i / nu, t1 = (i + 1) / nu, v0 = Y + y0 + (y1 - y0) * j / nv, v1 = Y + y0 + (y1 - y0) * (j + 1) / nv;
      const p0 = [ax + (bx - ax) * t0, v0, az + (bz - az) * t0], p1 = [ax + (bx - ax) * t1, v0, az + (bz - az) * t1];
      const p2 = [p1[0], v1, p1[2]], p3 = [p0[0], v1, p0[2]];
      const cr = (p1[0] - p0[0]) * n[2] - (p1[2] - p0[2]) * n[0];
      if (cr < 0) B.quad(p0, p1, p2, p3, n, c, k); else B.quad(p1, p0, p3, p2, n, c, k);
    }
  }
  // קיר עבה (קופסה) לכל הגובה, עם התנגשות
  const wall = (x0, z0, x1, z1, c = C.wall, h = HC) => { box(x0, 0, z0, x1, h, z1, c, TK.plaster); block(x0, z0, x1, z1); };
  // קיר לאורך x בגובה z עם פתחים [[a,b]…] (בפתח — משקוף מעל 2.6 מ')
  function wallX(z, xa, xb, gaps, c = C.wall, t = 0.24) {
    let x = xa;
    for (const [a, b] of gaps.slice().sort((p, q) => p[0] - q[0]).concat([[xb, xb]])) {
      if (a > x + 1e-3) wall(x, z - t / 2, a, z + t / 2, c);
      if (b > a) box(a, 2.7, z - t / 2, b, HC, z + t / 2, c, TK.plaster);
      x = Math.max(x, b);
    }
  }
  function wallZ(x, za, zb, gaps, c = C.wall, t = 0.24) {
    let z = za;
    for (const [a, b] of gaps.slice().sort((p, q) => p[0] - q[0]).concat([[zb, zb]])) {
      if (a > z + 1e-3) wall(x - t / 2, z, x + t / 2, a, c);
      if (b > a) box(x - t / 2, 2.7, a, x + t / 2, HC, b, c, TK.plaster);
      z = Math.max(z, b);
    }
  }
  function planter(x, z, s = 1) {
    cyl(0.6 * s, 0.7, x, 0.35, z, '#d8d2c6', TK.plaster, 12);
    cyl(0.07, 1.3 * s, x, 0.7 + 0.65 * s, z, C.woodDark, TK.wood, 6);
    for (let i = 0; i < 5; i++) { const a = i * 1.257; B.box(0.8 * s, 0.6 * s, 0.8 * s, x + Math.cos(a) * 0.4 * s, Y + 2.0 * s + (i % 2) * 0.25, z + Math.sin(a) * 0.4 * s, i % 2 ? '#4f7d3a' : '#5e8f45', TK.leaf, a); }
    block(x - 0.65 * s, z - 0.65 * s, x + 0.65 * s, z + 0.65 * s);
  }
  // שורת מושבים לאורך x; face +1 — היושבים מביטים דרומה, ‎-1 — צפונה
  function seatRow(x0, z, n, face, tag) {
    const pitch = 0.62, len = n * pitch;
    box(x0, 0.38, z - 0.06, x0 + len, 0.44, z + 0.06, C.dark, TK.metal);
    for (const lx of [x0 + 0.3, x0 + len - 0.3]) box(lx - 0.03, 0, z - 0.2, lx + 0.03, 0.42, z + 0.2, C.dark, TK.metal);
    for (let i = 0; i < n; i++) {
      const cx = x0 + pitch * (i + 0.5);
      box(cx - 0.27, 0.44, z - 0.24, cx + 0.27, 0.5, z + 0.24, C.seat, TK.fabric);
      const bz = z - face * 0.24;
      box(cx - 0.27, 0.5, bz - 0.035, cx + 0.27, 0.95, bz + 0.035, C.seat, TK.fabric);
      spot('sit', cx, z + face * 0.02, face > 0 ? Math.PI : 0, tag);
    }
    block(x0, z - 0.32, x0 + len, z + 0.32);
  }
  function chair(x, z, yaw, c = C.seat) {
    B.push(); B.at(x, Y, z, yaw);
    B.box(0.46, 0.06, 0.46, 0, 0.45, 0, c, TK.fabric);
    B.box(0.46, 0.45, 0.06, 0, 0.72, 0.22, c, TK.fabric);
    for (const [lx, lz] of [[-0.19, -0.19], [0.19, -0.19], [-0.19, 0.19], [0.19, 0.19]]) B.box(0.04, 0.44, 0.04, lx, 0.22, lz, C.dark, TK.metal);
    B.pop();
  }
  // עגלת מזוודות (נסגרות זו בתוך זו במתקן): אורך לאורך z
  function trolley(x, z, rot = 0) {
    B.push(); B.at(x, Y, z, rot);
    B.box(0.56, 0.04, 0.86, 0, 0.26, 0, '#9aa3ab', TK.chrome);
    B.box(0.56, 0.7, 0.04, 0, 0.62, 0.42, '#9aa3ab', TK.chrome);
    B.box(0.6, 0.05, 0.05, 0, 1.02, 0.5, '#c8282c', TK.paint);
    for (const lx of [-0.26, 0.26]) { B.box(0.03, 0.8, 0.03, lx, 0.62, 0.46, '#9aa3ab', TK.chrome); B.box(0.04, 0.1, 0.1, lx, 0.06, -0.36, C.rubber, TK.plain); B.box(0.04, 0.1, 0.1, lx, 0.06, 0.36, C.rubber, TK.plain); }
    B.pop();
  }

  // ================= רצפה, תקרה, קירות חיצוניים =================
  floorRect(LOW.x0, ZB, LOW.x1, LOW.z1, C.floorBag, TK.terrazzo);
  floorRect(68, LOW.z0, LOW.x1, ZB, C.floor, TK.terrazzo);
  floorRect(LOW.x0, LOW.z0, 68, 5.4, C.floor, TK.tile);                      // מסדרון הצוות
  const ceilHoles = Object.values(A.wells);
  for (const r of minusAll([LOW.x0, LOW.z0, LOW.x1, LOW.z1], ceilHoles)) ceilRect(r[0], r[1], r[2], r[3], C.ceil);
  wallGrid(LOW.x0, LOW.z1, LOW.x1, LOW.z1, 0, HC, C.wall, TK.plaster, [0, 0, -1], 4);
  wallGrid(LOW.x0, LOW.z0, LOW.x0, LOW.z1, 0, HC, C.wallWarm, TK.plaster, [1, 0, 0], 4);
  wallGrid(LOW.x1, LOW.z0, LOW.x1, LOW.z1, 0, HC, C.wallWarm, TK.plaster, [-1, 0, 0], 4);
  const ex = A.exitTaxi;
  wallGrid(LOW.x0, LOW.z0, ex.x - ex.w / 2, LOW.z0, 0, HC, C.wall, TK.plaster, [0, 0, 1], 4);
  wallGrid(ex.x + ex.w / 2, LOW.z0, LOW.x1, LOW.z0, 0, HC, C.wall, TK.plaster, [0, 0, 1], 4);
  wallGrid(ex.x - ex.w / 2, LOW.z0, ex.x + ex.w / 2, LOW.z0, 3.2, HC, C.wall, TK.plaster, [0, 0, 1], 4);
  box(LOW.x0, 0, LOW.z1 - 0.12, LOW.x1, 0.12, LOW.z1, C.dark, TK.metal);    // פס תחתון
  // מנורות שקועות בתקרה (פנלים) — רשת של 8 מ'
  for (let x = 24; x <= 172; x += 8) for (let z = 6; z <= 48; z += 7) {
    if (ceilHoles.some((h) => x > h.x0 - 1 && x < h.x1 + 1 && z > h.z0 - 1 && z < h.z1 + 1)) continue;
    box(x - 0.7, HC - 0.03, z - 0.7, x + 0.7, HC - 0.005, z + 0.7, '#fff6e6', TK.lamp);
    lamp(x, z, 6.5, 0.85);
  }

  // ================= אזור הנחיתה (מתחתית מדרגות A) וביקורת גבולות =================
  wallX(ZB, LOW.x0, LOW.x1, [A.customs.doorsG, A.customs.doorsR]);
  // שלט ברוכים הבאים על הקיר הצפוני של אזור הנחיתה
  box(32, 2.3, ZB + 0.12, 54, 4.7, ZB + 0.22, '#0d2f37', TK.paint);
  sign('arr-welcome', 43, 3.5, ZB + 0.24, 21, 2.2, 's', 1.2);
  planter(24, 22); planter(24, 47); planter(48, 48.5);
  // הקו: תאים (4 מ' ביניהם) ושערים אוטומטיים; קירות בין הפתחים
  const bx0 = XBC - 1.1, bx1 = XBC + 1.5;
  let zc = ZB + 0.12;
  const closeTo = (z) => { if (z > zc + 0.05) { box(bx0 + 0.4, 0, zc, bx1 - 0.4, 2.4, z, C.wallWarm, TK.plaster); box(bx0 + 0.38, 2.4, zc, bx1 - 0.38, 2.5, z, C.dark, TK.metal); block(bx0 + 0.4, zc, bx1 - 0.4, z); wallSeg(XBC, zc, XBC, z, 0.4); } };
  for (const b of A.booths) {
    const z0 = b.z - 1.1, z1 = b.z + 1.1;
    closeTo(z0);
    // התא: זכוכית סביב, דלפק, מחשב, מספר
    box(bx0, 0, z0, bx1, 1.15, z1, C.booth, TK.paint);
    box(bx0 - 0.05, 1.15, z0 - 0.05, bx1 + 0.05, 1.2, z1 + 0.05, C.counter, TK.marble);
    gbox(bx0, 1.2, z0, bx0 + 0.04, 2.3, z1); gbox(bx0, 1.2, z1 - 0.04, bx1, 2.3, z1); gbox(bx0, 1.2, z0, bx1, 2.3, z0 + 0.04);
    box(bx0 - 0.05, 2.3, z0 - 0.05, bx1 + 0.05, 2.5, z1 + 0.05, C.dark, TK.metal);
    box(bx0 + 0.3, 1.2, b.z - 0.25, bx0 + 0.36, 1.55, b.z + 0.25, C.black, TK.screen);
    box(bx0 - 0.4, 0.95, z1 + 0.2, bx0 - 0.05, 1.12, z1 + 1.0, C.counter, TK.marble);        // מדף לדרכון בנתיב
    sign(b.crew ? 'bc-crew' : 'bc-' + (b.i + 1), XBC + 0.2, 2.75, z0 - 0.06, 1.8, 0.42, 'n', 1.2);
    block(bx0, z0, bx1, z1); wallSeg(XBC, z0, XBC, z1, 0.6);
    spot('worker', XBC + 0.8, b.z, -Math.PI / 2, 'bc');
    for (let q = 0; q < 3; q++) spot('queue', XBC - 1.6 - q * 1.1, z1 + 0.6, Math.PI / 2, 'bc');
    zc = z1 + 1.25;  // הנתיב
    lamp(XBC, b.z, 4, 0.8);
  }
  for (const e of A.egates) {
    const zl = 40.6 + e.i * 2.2;           // תחילת הנתיב
    closeTo(zl);
    // ארונית השער (אחרי הנתיב) — מסך וקורא דרכונים
    const za = zl + 1.0, zb = za + 1.2;
    box(XBC - 1.2, 0, za, XBC + 1.2, 1.05, zb, '#dfe3e6', TK.paint);
    box(XBC - 1.1, 1.05, za + 0.15, XBC - 0.7, 1.4, za + 0.25, C.black, TK.screen);
    box(XBC - 1.15, 1.06, za + 0.2, XBC - 0.75, 1.36, za + 0.22, '#7fd0ff', TK.glow);
    box(XBC + 0.9, 1.05, za + 0.4, XBC + 1.1, 1.6, zb - 0.4, '#57d27a', TK.glow);
    block(XBC - 1.2, za, XBC + 1.2, zb); wallSeg(XBC - 1.2, za, XBC + 1.2, za, 0.1); wallSeg(XBC - 1.2, zb, XBC + 1.2, zb, 0.1);
    zc = zb;
  }
  if (zc < LOW.z1) { closeTo(LOW.z1); }
  // ארונית לפני השער הראשון (מימין לנתיב 1)
  box(XBC - 1.2, 0, 39.4, XBC + 1.2, 1.05, 40.6, '#dfe3e6', TK.paint);
  sign('bc-egates', XBC - 1.25, 2.8, 44.4, 4.6, 0.6, 'w', 1.2);
  box(XBC - 1.24, 2.45, 42.0, XBC - 1.2, 3.15, 46.8, C.dark, TK.metal);
  hang('ops:S15J-WAY-12', XBC - 6, 3.7, 30, 6.8, 1.0, ['w', 'e'], 'z');
  // תור מתפתל לתאים (סרטים בין עמודים)
  for (let r = 0; r < 5; r++) {
    const z = 22.5 + r * 3, a = r % 2 ? 46 : 48.4, b = r % 2 ? 58.6 : 61;
    for (let x = a; x <= b + 1e-3; x += (b - a) / 4) { cyl(0.03, 0.95, x, 0.475, z, C.chrome, TK.chrome, 6); cyl(0.16, 0.04, x, 0.02, z, C.chrome, TK.chrome, 10); }
    box(a, 0.86, z - 0.012, b, 0.92, z + 0.012, '#1f5aa6', TK.fabric);
    block(a, z - 0.06, b, z + 0.06);
  }
  for (let k = 0; k < 8; k++) spot('queue', 50 + (k % 4) * 2.6, 24 + Math.floor(k / 4) * 3 + 1.5, k % 2 ? Math.PI / 2 : -Math.PI / 2, 'bcq');
  hang('ops:S15-PLATE-TERMINAL-BAGS', 45, 3.6, 39, 5.4, 0.8, ['w'], 'z');

  // ================= אולם הכבודה =================
  // עגלות במתקנים
  for (const t of A.trolleys.slice(0, 2)) {
    for (let z = t.z0; z <= t.z1; z += 0.34) trolley(t.x, z, 0);
    box(t.x - 0.4, 0, t.z0 - 0.6, t.x + 0.4, 1.1, t.z0 - 0.5, '#c8282c', TK.paint);
    block(t.x - 0.35, t.z0 - 0.6, t.x + 0.35, t.z1 + 0.5);
  }
  sign('arr-trolley', A.trolleys[0].x + 0.42, 1.55, A.trolleys[0].z0 - 0.4, 1.6, 0.42, 'e', 1.1);
  // הסרטים: הגוף (בסיס, אי באמצע, שפה), ההזנה מהקיר הדרומי (פתח עם וילון גומי), הלוח מעל הקצה הצפוני
  for (const c of A.carousels) {
    const { x, z0, z1, r } = c, R0 = r - 0.62, R1 = r + 0.62, seg = 12;
    const ring = (rad, yb, yt, col, k) => {
      for (const s of [-1, 1]) box(x + s * rad - 0.07, yb, z0, x + s * rad + 0.07, yt, z1, col, k);
      for (const [zc0, sg] of [[z0, -1], [z1, 1]]) for (let i = 0; i < seg; i++) {
        const a = (i + 0.5) / seg * Math.PI, l = rad * Math.PI / seg + 0.03;
        B.box(0.14, yt - yb, l, x + Math.cos(a) * rad, Y + (yb + yt) / 2, zc0 + sg * Math.sin(a) * rad, col, k, sg < 0 ? a + Math.PI : -a);
      }
    };
    // שפה חיצונית (נירוסטה) ופנימית
    ring(R1 + 0.05, 0, 0.48, '#b9c0c6', TK.chrome);
    ring(R0 - 0.05, 0, 0.62, '#b9c0c6', TK.chrome);
    // האי באמצע: משטח משופע כהה
    box(x - R0 + 0.05, 0, z0, x + R0 - 0.05, 0.72, z1, '#4a4f56', TK.metal);
    for (const zc0 of [z0, z1]) cyl(R0 - 0.05, 0.72, x, 0.36, zc0, '#4a4f56', TK.metal, 16);
    // תחתית מסלול הלוחות (בין השפות)
    for (const s of [-1, 1]) box(x + s * r - 0.62, 0.0, z0, x + s * r + 0.62, 0.36, z1, C.rubber, TK.plain);
    for (const zc0 of [z0, z1]) cyl(R1, 0.36, x, 0.18, zc0, C.rubber, TK.plain, 20);
    block(x - R1 - 0.1, z0 - R1 - 0.1, x + R1 + 0.1, z1 + R1 + 0.1);
    // ההזנה: מסוע משופע מהפתח בקיר (z=50, גובה 2.1) עד הקצה הדרומי
    const fz0 = z1 + R1 - 0.2, fz1 = LOW.z1 - 0.1, fy0 = 0.72, fy1 = 2.1;
    // (המסוע עצמו — במערכת הדינמית; כאן הדפנות והתמיכות)
    for (const s of [-1, 1]) {
      for (let i = 0; i < 6; i++) {
        const t0 = i / 6, t1 = (i + 1) / 6;
        const za = fz0 + (fz1 - fz0) * t0, zb2 = fz0 + (fz1 - fz0) * t1, ya = fy0 + (fy1 - fy0) * t0, yb = fy0 + (fy1 - fy0) * t1;
        B.quad([x + s * 0.62, Y + ya - 0.35, za], [x + s * 0.62, Y + yb - 0.35, zb2], [x + s * 0.62, Y + yb + 0.18, zb2], [x + s * 0.62, Y + ya + 0.18, za], [s, 0, 0], '#b9c0c6', TK.chrome);
        if (s > 0) B.quad([x - 0.62, Y + ya - 0.35, za], [x + 0.62, Y + ya - 0.35, za], [x + 0.62, Y + yb - 0.35, zb2], [x - 0.62, Y + yb - 0.35, zb2], [0, -1, 0], '#8d959c', TK.metal);
      }
    }
    for (const t of [0.35, 0.75]) { const zz = fz0 + (fz1 - fz0) * t, yy = fy0 + (fy1 - fy0) * t; for (const s of [-1, 1]) box(x + s * 0.5 - 0.05, 0, zz - 0.05, x + s * 0.5 + 0.05, yy - 0.35, zz + 0.05, C.steel, TK.metal); }
    block(x - 0.7, fz0, x + 0.7, fz1);
    // הפתח בקיר: מסגרת, וילון גומי (רצועות)
    box(x - 0.95, fy1 - 0.55, LOW.z1 - 0.18, x + 0.95, fy1 + 0.95, LOW.z1 - 0.12, C.dark, TK.metal, { pz: 1 });
    for (let i = 0; i < 8; i++) box(x - 0.6 + i * 0.15, fy1 - 0.3, LOW.z1 - 0.2, x - 0.48 + i * 0.15, fy1 + 0.7, LOW.z1 - 0.18, C.rubber, TK.plain);
    box(x - 1.3, fy1 + 1.05, LOW.z1 - 0.16, x + 1.3, fy1 + 1.6, LOW.z1 - 0.1, '#14324a', TK.paint);
    sign('arr-beltno-' + c.n, x, fy1 + 1.33, LOW.z1 - 0.18, 2.4, 0.5, 'n', 1.2);
    // הלוח מעל הקצה הצפוני (חי)
    const bz = z0 - R1 - 0.9;
    box(x - 1.5, 2.6, bz - 0.1, x + 1.5, 4.1, bz + 0.1, C.black, TK.screen);
    for (const d of [-1.2, 1.2]) B.rod([x + d, Y + 4.1, bz], [x + d, YC, bz], 0.02, C.steel, TK.metal, 4);
    dyn.push({ cell: 'belt-' + c.n, x, y: Y + 3.35, z: bz - 0.115, w: 2.86, h: 1.36, face: 'n', glow: 1.4, dynamic: true });
    dyn.push({ cell: 'belt-' + c.n, x, y: Y + 3.35, z: bz + 0.115, w: 2.86, h: 1.36, face: 's', glow: 1.4, dynamic: true });
    // נוסעים שמחכים למזוודה לאורך הסרט (חלק עם עגלה)
    let k = 0;
    for (let z = z0 + 0.6; z <= z1 - 0.4; z += 2.1) for (const s of [-1, 1]) {
      spot('bagwait', x + s * (R1 + 0.75), z + (s > 0 ? 0.9 : 0), s > 0 ? -Math.PI / 2 : Math.PI / 2, 'belt-' + c.n, { belt: c.n, carry: (k++ % 4 === 1) ? 'trolley' : null });
    }
    lamp(x, (z0 + z1) / 2, 9, 1.0);
  }
  hang('ops:S15J-WAY-23', 70.5, 3.6, 34, 6.4, 0.9, ['w', 'e'], 'z');
  // עמודים באולם הכבודה
  for (const x of [98, 120]) for (const z of [26, 40]) { cyl(0.42, HC, x, HC / 2, z, '#f6f5f1', TK.plaster, 14); block(x - 0.45, z - 0.45, x + 0.45, z + 0.45); }
  // אבידות ומציאות / דיווח על כבודה (בקצה הסרטים)
  {
    const d = A.lostBag;
    box(d.x - d.w / 2, 0, d.z - 0.45, d.x + d.w / 2, 1.05, d.z + 0.2, '#55606b', TK.paint);
    box(d.x - d.w / 2 - 0.05, 1.05, d.z - 0.5, d.x + d.w / 2 + 0.05, 1.1, d.z + 0.25, C.counter, TK.marble);
    box(d.x - d.w / 2, 2.2, LOW.z1 - 0.2, d.x + d.w / 2, 3.0, LOW.z1 - 0.12, '#14324a', TK.paint);
    sign('ops:S15J-COUNTER-2', d.x, 2.6, LOW.z1 - 0.22, d.w - 0.3, 0.6, 'n', 1.2);
    block(d.x - d.w / 2, d.z - 0.45, d.x + d.w / 2, d.z + 0.2);
    spot('worker', d.x, d.z + 0.75, 0, 'lostbag');
  }
  // שירותים בקצה אולם הכבודה
  room(A.rooms.wcBag, 'w', { wc: true });
  hang('ops:S15J-WAY-10', A.rooms.wcBag.x0 - 2.5, 3.5, 21.2, 3.0, 0.75, ['w', 'e'], 'z');

  // ================= המכס =================
  wallZ(XCUS, ZB, LOW.z1, [[ZPRE, LOW.z1]]);
  box(XCUS - 0.14, 2.6, 26, XCUS - 0.12, 4.4, 38, '#0e2a1c', TK.paint);
  sign('arr-customs', XCUS - 0.15, 3.5, 32, 11.4, 1.6, 'w', 1.2);
  // המחיצה בין הנתיבים (עד גובה 2.6, זכוכית מעליה)
  box(XCDIV - 0.1, 0, ZB, XCDIV + 0.1, 2.6, ZPRE, C.wallWarm, TK.plaster); gbox(XCDIV - 0.03, 2.6, ZB, XCDIV + 0.03, HC - 0.3, ZPRE);
  block(XCDIV - 0.1, ZB, XCDIV + 0.1, ZPRE); wallSeg(XCDIV, ZB, XCDIV, ZPRE, 0.2);
  // פסי צבע על הרצפה ושלטים מעל הכניסות
  box(152, 0.003, ZB + 0.4, 154, 0.012, ZPRE + 2, C.green, TK.paint);
  box(165, 0.003, ZB + 0.4, 167, 0.012, ZPRE + 2, C.red, TK.paint);
  hang('ops:S15J-WAY-14', 156.5, 3.4, ZPRE, 6.0, 1.0, ['s', 'n']);
  hang('ops:S15J-WAY-15', 169.5, 3.4, ZPRE, 6.0, 1.0, ['s', 'n']);
  // הנתיב האדום: שולחן בדיקה עם מזוודה פתוחה, שני שוטרי מכס, נוסע שנעצר
  {
    const t = A.customs.table;
    box(t.x - 1.0, 0, t.z0, t.x + 1.0, 0.86, t.z1, '#aeb5bb', TK.chrome);
    box(t.x - 1.05, 0.86, t.z0 - 0.05, t.x + 1.05, 0.9, t.z1 + 0.05, '#e9ecef', TK.chrome);
    const sz = (t.z0 + t.z1) / 2;
    box(t.x - 0.32, 0.9, sz - 0.42, t.x + 0.32, 1.12, sz + 0.42, '#2f7fbf', TK.fabric);                // מזוודה פתוחה
    box(t.x - 0.28, 1.12, sz - 0.38, t.x + 0.28, 1.13, sz + 0.38, '#e8e1d2', TK.fabric);
    B.push(); B.at(t.x + 0.36, Y + 1.32, sz, 0); B.box(0.06, 0.42, 0.84, 0, 0, 0, '#2f7fbf', TK.fabric); B.pop();
    for (let i = 0; i < 4; i++) box(t.x - 0.2 + i * 0.1, 1.13, sz - 0.2 + (i % 2) * 0.15, t.x - 0.12 + i * 0.1, 1.2, sz - 0.05 + (i % 2) * 0.15, ['#c2333a', '#f4f4f0', '#3b3f46', '#e8b92b'][i], TK.fabric);
    box(t.x + 1.4, 0, t.z0 + 1, t.x + 2.4, 1.0, t.z0 + 2.4, '#5b6168', TK.metal);                     // מכונת שיקוף קטנה
    block(t.x - 1.0, t.z0, t.x + 1.0, t.z1); block(t.x + 1.4, t.z0 + 1, t.x + 2.4, t.z0 + 2.4);
    spot('worker', t.x + 1.7, sz - 2.2, -Math.PI / 2, 'cus'); spot('worker', t.x + 1.7, sz + 2.0, -Math.PI / 2, 'cus');
    spot('stand', t.x - 1.5, sz, Math.PI / 2, 'cusred');
    lamp(t.x, sz, 6, 1.2);
  }
  spot('worker', XCDIV - 1.4, 30, -Math.PI / 2, 'cus');
  // דלתות המכס (זכוכית חלבית, הזזה — פתוחות למחצה)
  for (const [a, b] of [A.customs.doorsG, A.customs.doorsR]) {
    const m = (a + b) / 2;
    box(a - 0.15, 0, ZB - 0.2, a, 2.7, ZB + 0.2, C.dark, TK.metal); box(b, 0, ZB - 0.2, b + 0.15, 2.7, ZB + 0.2, C.dark, TK.metal);
    box(a - 0.15, 2.7, ZB - 0.25, b + 0.15, 3.0, ZB + 0.25, C.dark, TK.metal);
    gbox(a, 0.05, ZB - 0.12, a + (m - a) * 0.45, 2.65, ZB - 0.08); gbox(m + (b - m) * 0.55, 0.05, ZB + 0.08, b, 2.65, ZB + 0.12);
    box(a + 0.3, 0.002, ZB - 1.2, b - 0.3, 0.012, ZB + 1.2, '#3b3f44', TK.carpet);
    sign('arr-exitdoor', m, 3.35, ZB - 0.27, 3.2, 0.5, 'n', 1.2);
  }

  // ================= אולם היוצאים =================
  // מעקה מקבלי הפנים
  {
    const rl = A.greet.rail;
    for (let i = 0; i + 1 < rl.length; i++) {
      const [ax, az] = rl[i], [bx2, bz2] = rl[i + 1];
      const L2 = Math.hypot(bx2 - ax, bz2 - az), n = Math.ceil(L2 / 1.5);
      for (let k = 0; k <= n; k++) { const t = k / n; cyl(0.04, 1.0, ax + (bx2 - ax) * t, 0.5, az + (bz2 - az) * t, C.chrome, TK.chrome, 6); }
      B.rod([ax, Y + 1.0, az], [bx2, Y + 1.0, bz2], 0.035, C.chrome, TK.chrome, 6);
      Gb.box(Math.abs(bx2 - ax) + 0.04, 0.7, Math.abs(bz2 - az) + 0.04, (ax + bx2) / 2, Y + 0.5, (az + bz2) / 2, C.glass, TK.plain);
      wallSeg(ax, az, bx2, bz2, 0.12);
    }
    // מקבלי הפנים: לאורך המעקה המזרחי (מביטים מזרחה אל דלתות המכס) ולאורך המעקה הצפוני (מביטים צפונה)
    let k = 0;
    for (let z = 10.9; z <= 17; z += 1.15) { const kid = k % 4 === 2; spot(kid ? 'kidgreet' : 'greet', 149.25, z, Math.PI / 2, 'greet', { carry: kid ? null : 'sign', sign: k++ }); }
    for (let x = 123; x <= 148.5; x += 1.25) { const kid = k % 4 === 2; spot(kid ? 'kidgreet' : 'greet', x, 11.25, 0, 'greet', { carry: kid ? null : 'sign', sign: k++ }); }
  }
  // לוח הנחיתות (הלוח החי של האולם — גם כאן)
  {
    const b = A.board;
    box(b.x - b.w / 2 - 0.2, 3.6 - b.h / 2 - 0.2 + 0, b.z - 0.18, b.x + b.w / 2 + 0.2, 3.6 + b.h / 2 + 0.3, b.z + 0.18, C.black, TK.screen);
    for (const d of [-b.w / 2 + 0.6, b.w / 2 - 0.6]) B.rod([b.x + d, Y + 3.6 + b.h / 2 + 0.3, b.z], [b.x + d, YC, b.z], 0.03, C.steel, TK.metal, 6);
    dyn.push({ cell: 'board', x: b.x, y: Y + 3.6, z: b.z - 0.2, w: b.w, h: b.h, face: 'n', glow: 1.4, dynamic: true });
    dyn.push({ cell: 'board', x: b.x, y: Y + 3.6, z: b.z + 0.2, w: b.w, h: b.h, face: 's', glow: 1.4, dynamic: true });
    box(b.x - 2.6, 3.6 + b.h / 2 + 0.32, b.z - 0.12, b.x + 2.6, 3.6 + b.h / 2 + 0.9, b.z + 0.12, '#10161e', TK.screen);
    sign('ops:S15J-FIDS-09', b.x, 3.6 + b.h / 2 + 0.61, b.z - 0.135, 5.0, 0.52, 'n', 1.3);
    sign('ops:S15J-FIDS-09', b.x, 3.6 + b.h / 2 + 0.61, b.z + 0.135, 5.0, 0.52, 's', 1.3);
  }
  // יציאה לתחנת המוניות: דלתות זכוכית בקיר הצפוני, ומאחוריהן אור היום של המדרכה
  {
    const x0 = ex.x - ex.w / 2, x1 = ex.x + ex.w / 2, z = LOW.z0;
    box(x0 - 0.2, 0, z - 0.3, x0, 3.2, z + 0.15, C.dark, TK.metal); box(x1, 0, z - 0.3, x1 + 0.2, 3.2, z + 0.15, C.dark, TK.metal);
    box(x0 - 0.2, 3.0, z - 0.3, x1 + 0.2, 3.3, z + 0.15, C.dark, TK.metal);
    for (let i = 0; i < 4; i++) { const a = x0 + i * ex.w / 4; gbox(a + 0.05 + (i % 2 ? 0.6 : 0), 0.05, z + 0.02, a + ex.w / 4 - 0.05 + (i % 2 ? 0.6 : 0), 2.95, z + 0.06); }
    box(x0 - 0.4, 0, z - 2.6, x1 + 0.4, 6.0, z - 2.5, '#e9f2f8', TK.glow);            // אור היום בחוץ
    box(x0 - 0.4, 0, z - 2.6, x1 + 0.4, 0.02, z, '#bdbcb6', TK.apron);
    box(x0 + 0.3, 0.002, z + 0.2, x1 - 0.3, 0.012, z + 2.6, '#3b3f44', TK.carpet);
    hang('ops:S15J-WAY-07', ex.x, 3.65, z + 1.6, 7.6, 0.85, ['s', 'n']);
    wallSeg(x0, z + 0.05, x1, z + 0.05, 0.2);
  }
  // דלפק השכרת רכב · מוניות, כספומט
  {
    const r = A.rental;
    box(r.x - r.w / 2, 0, r.z, r.x + r.w / 2, 1.05, r.z + 0.8, '#d8823a', TK.paint);
    box(r.x - r.w / 2 - 0.05, 1.05, r.z - 0.05, r.x + r.w / 2 + 0.05, 1.1, r.z + 0.85, C.counter, TK.marble);
    box(r.x - r.w / 2, 2.0, LOW.z0 + 0.12, r.x + r.w / 2, 3.0, LOW.z0 + 0.2, '#14324a', TK.paint);
    sign('ops:S15J-COUNTER-1', r.x, 2.5, LOW.z0 + 0.22, r.w - 0.4, 0.8, 's', 1.2);
    block(r.x - r.w / 2, LOW.z0, r.x + r.w / 2, r.z + 0.8);
    spot('worker', r.x - 1.5, LOW.z0 + 0.6, Math.PI, 'rental2'); spot('worker', r.x + 1.8, LOW.z0 + 0.6, Math.PI, 'rental2');
    const ax = 147;
    box(ax - 0.5, 0, LOW.z0 + 0.1, ax + 0.5, 1.9, LOW.z0 + 0.9, '#2e5c8a', TK.paint);
    box(ax - 0.32, 1.15, LOW.z0 + 0.9, ax + 0.32, 1.55, LOW.z0 + 0.93, '#9fd3ff', TK.glow);
    block(ax - 0.5, LOW.z0, ax + 0.5, LOW.z0 + 1.0);
    sign('arr-atm', ax, 2.3, LOW.z0 + 0.95, 1.6, 0.36, 's', 1.1);
  }
  // קפה הנחיתות: דלפק לאורך הקיר הדרומי של האולם, שולחנות לפניו
  {
    const cx0 = 98, cx1 = 112, z = ZB - 0.12;
    box(cx0, 0, z - 0.3, cx1, 4.2, z, '#4a2f1d', TK.wood);
    box(cx0 + 1, 0, z - 2.1, cx1 - 1, 1.05, z - 1.3, '#6b4529', TK.wood);
    box(cx0 + 1, 1.05, z - 2.15, cx1 - 1, 1.12, z - 1.25, C.counter, TK.marble);
    box(cx0 + 1, 2.1, z - 0.36, cx1 - 1, 3.0, z - 0.31, C.black, TK.screen);
    sign('arr-cafe', (cx0 + cx1) / 2, 3.55, z - 0.32, 7, 1.0, 'n', 1.2);
    for (let i = 0; i < 5; i++) cyl(0.12, 0.3, cx0 + 3 + i * 2, 1.27, z - 1.7, ['#c49a6c', '#e8d7b9', '#8a5a2b'][i % 3], TK.plain, 10);
    block(cx0, z - 2.15, cx1, z);
    spot('worker', cx0 + 5, z - 0.8, 0, 'arrcafe');
    for (let x = 97.5; x < 114; x += 4.2) {
      const tz = 13.0;
      cyl(0.55, 0.04, x, 0.75, tz, '#ffffff', TK.marble, 16); cyl(0.05, 0.74, x, 0.37, tz, C.dark, TK.metal, 6);
      for (const [dx, yaw] of [[-0.95, -Math.PI / 2], [0.95, Math.PI / 2]]) { chair(x + dx, tz, yaw + Math.PI / 2, '#a4774c'); spot('sit', x + dx * 0.98, tz, yaw, 'arrcafe', { table: true }); }
      block(x - 1.3, tz - 0.6, x + 1.3, tz + 0.6);
    }
    lamp(105, 14, 7, 1.1);
  }
  // מושבי המתנה ליד הלוח
  seatRow(116.5, 15.4, 16, -1, 'arrseat');
  seatRow(116.5, 16.9, 16, 1, 'arrseat');
  planter(114.5, 4.2); planter(134, 7); planter(71.5, 15.5);
  hang('ops:S15J-WAY-19', 96, 3.7, 6.2, 7.2, 0.85, ['n', 's']);
  hang('ops:S15J-WAY-16', 70.5, 3.6, 3.7, 3.6, 0.8, ['e', 'w'], 'z');
  hang('ops:S15J-WAY-13', 80, 3.6, 7.8, 3.0, 0.75, ['n', 's']);
  hang('ops:S15J-WAY-17', 150, 3.7, 4.6, 3.0, 0.75, ['w', 'e'], 'z');
  room(A.rooms.wcArr, 's', { wc: true });

  // ================= חדר הצוות וחדר העובדים =================
  wallX(5.4, LOW.x0, 68, [[A.rooms.crew.door - 0.8, A.rooms.crew.door + 0.8], [A.rooms.staff.door - 0.8, A.rooms.staff.door + 0.8]], C.wallWarm);
  wallZ(44.3, 5.4, ZB, [], C.wallWarm);
  wallZ(68, 5.4, ZB, [], C.wallWarm);
  for (const rk of ['crew', 'staff']) { const r = A.rooms[rk]; sign('arr-door-' + rk, r.door, 3.0, 5.4 - 0.14, 2.4, 0.42, 'n', 1.1); }
  {
    const r = A.rooms.crew;
    box(r.x0 + 0.12, 0.003, 5.52, r.x1 - 0.12, 0.013, ZB - 0.12, C.carpet, TK.carpet);
    // שולחן התדריך האליפטי (כמו בקוד הישן), 10 כיסאות
    const cx = (r.x0 + r.x1) / 2, cz = 11.8, rx = 4.4, rz = 1.7;
    const ell = []; for (let i = 0; i < 28; i++) { const a = i / 28 * Math.PI * 2; ell.push([cx + Math.cos(a) * rx, cz + Math.sin(a) * rz]); }
    B.push(); B.at(0, Y, 0, 0); B.prism(ell, 0.72, 0.78, C.woodDark, TK.wood, true, true); B.pop();
    box(cx - 2.6, 0, cz - 0.25, cx + 2.6, 0.72, cz + 0.25, C.dark, TK.metal);
    block(cx - rx, cz - rz, cx + rx, cz + rz);
    for (let i = 0; i < 10; i++) {
      const a = (i + 0.5) / 10 * Math.PI * 2, px = cx + Math.cos(a) * (rx + 0.55), pz = cz + Math.sin(a) * (rz + 0.5);
      const yaw = Math.atan2(cx - px, -(cz - pz));
      chair(px, pz, -yaw + Math.PI, '#2a3a52');
      spot(i % 3 === 0 ? 'crewsit' : 'sitx', px, pz, yaw, 'crew', { table: true });
    }
    // לוח התדריך על הקיר המערבי: מפה ציורית + "מזג אוויר · נתיבים · NOTAM"
    box(r.x0 + 0.12, 1.1, cz - 2.6, r.x0 + 0.2, 3.3, cz + 2.6, C.black, TK.screen);
    sign('arr-crewmap', r.x0 + 0.22, 2.15, cz, 5.0, 2.0, 'e', 1.3);
    sign('ops:S15J-CREW-BRIEFING', r.x0 + 0.22, 3.05, cz, 4.4, 0.42, 'e', 1.3);
    // לוקרים לאורך הקיר הדרומי
    for (let x = r.x0 + 1; x < r.x1 - 1; x += 0.62) {
      box(x, 0, ZB - 0.62, x + 0.58, 2.0, ZB - 0.14, C.locker, TK.metal);
      for (let k = 0; k < 3; k++) box(x + 0.12, 1.55 + k * 0.08, ZB - 0.625, x + 0.46, 1.58 + k * 0.08, ZB - 0.62, '#5c6670', TK.metal);
    }
    block(r.x0, ZB - 0.65, r.x1, ZB);
    box(r.x1 - 2.2, 0, 6.0, r.x1 - 0.5, 0.95, 6.8, C.counter, TK.marble);                         // מכונת קפה
    box(r.x1 - 1.6, 0.95, 6.15, r.x1 - 1.0, 1.55, 6.65, '#1c1f24', TK.metal);
    block(r.x1 - 2.2, 5.6, r.x1 - 0.5, 6.8);
    lamp(cx, cz, 8, 1.2);
  }
  {
    const r = A.rooms.staff;
    box(r.x0 + 0.12, 0.003, 5.52, r.x1 - 0.12, 0.013, ZB - 0.12, '#dfe6ea', TK.tile);
    // 3 שולחנות × 4 כיסאות (12 מושבים, כמו בקוד הישן)
    [49, 55.5, 62].forEach((tx, ti) => {
      const tz = 12.6;
      box(tx - 0.8, 0.72, tz - 0.8, tx + 0.8, 0.77, tz + 0.8, '#e9e4da', TK.wood);
      box(tx - 0.06, 0, tz - 0.06, tx + 0.06, 0.72, tz + 0.06, C.dark, TK.metal);
      block(tx - 0.8, tz - 0.8, tx + 0.8, tz + 0.8);
      [[0, -1.25, 0], [0, 1.25, Math.PI], [-1.25, 0, -Math.PI / 2], [1.25, 0, Math.PI / 2]].forEach(([dx, dz, yaw], k) => {
        chair(tx + dx, tz + dz, -yaw, '#c0392b');
        spot((ti + k) % 3 === 0 ? 'staffsit' : 'sitx', tx + dx, tz + dz, yaw + Math.PI, 'staff', { table: true });
      });
    });
    // מטבחון לאורך הקיר המזרחי, 5 לוקרים
    box(r.x1 - 0.8, 0, 7.2, r.x1 - 0.12, 0.92, 15.8, '#f4f1ea', TK.wood);
    box(r.x1 - 0.85, 0.92, 7.15, r.x1 - 0.12, 0.97, 15.85, '#3b3f44', TK.marble);
    box(r.x1 - 0.7, 0.97, 9.0, r.x1 - 0.2, 1.3, 9.6, '#d6dadd', TK.chrome);                        // מיקרוגל
    box(r.x1 - 0.85, 0, 16.0, r.x1 - 0.12, 1.9, 16.9, '#e9ecef', TK.chrome);                     // מקרר
    box(r.x1 - 0.14, 2.0, 9.5, r.x1 - 0.12, 2.6, 13.5, '#14324a', TK.paint);
    sign('ops:S15J-COUNTER-3', r.x1 - 0.15, 2.3, 11.5, 3.6, 0.54, 'w', 1.2);
    block(r.x1 - 0.85, 7.15, r.x1, 16.9);
    for (let i = 0; i < 5; i++) box(r.x0 + 0.6 + i * 0.62, 0, ZB - 0.62, r.x0 + 1.18 + i * 0.62, 2.0, ZB - 0.14, C.locker, TK.metal);
    block(r.x0 + 0.5, ZB - 0.65, r.x0 + 3.8, ZB);
    spot('worker', r.x1 - 1.4, 11.5, Math.PI / 2, 'staffk');
    lamp(55.5, 11.5, 8, 1.2);
  }

  // ================= חדרים קטנים (שירותים) =================
  function room(r, face, opt) {
    const hgt = 3.4, dw = 0.9, d = r.door;
    box(r.x0, 0.003, r.z0, r.x1, 0.013, r.z1, '#dfe6ea', TK.tile);
    const walls = { n: [r.x0, r.z0, r.x1, r.z0], s: [r.x0, r.z1, r.x1, r.z1], w: [r.x0, r.z0, r.x0, r.z1], e: [r.x1, r.z0, r.x1, r.z1] };
    for (const f of Object.keys(walls)) {
      const [ax, az, bx2, bz2] = walls[f];
      const along = ax === bx2 ? 'z' : 'x';
      const gaps = f === face ? [[d - dw, d + dw]] : [];
      if (along === 'x') { if ((f === 'n' && r.z0 <= LOW.z0 + 0.2) || (f === 's' && r.z1 >= LOW.z1 - 0.2)) continue; wallX(az, ax, bx2, gaps, '#dfe3e6', 0.2); }
      else { if (f === 'e' && r.x1 >= XCUS - 0.5) continue; wallZ(ax, az, bz2, gaps, '#dfe3e6', 0.2); }
    }
    const fz = face === 's' ? r.z1 : face === 'n' ? r.z0 : null;
    if (fz != null) sign('wc', d, 3.0, fz + (face === 's' ? 0.13 : -0.13), 2.2, 0.55, face, 1.2);
    else sign('wc', r.x0 - 0.13, 3.0, d, 2.2, 0.55, 'w', 1.2);
    if (opt.wc) for (let i = 0; i < 3; i++) { const x = r.x0 + 1.5 + i * 1.3; box(x - 0.45, 0.8, (face === 's' ? r.z0 : r.z1) + (face === 's' ? 0.25 : -0.75), x + 0.45, 0.9, (face === 's' ? r.z0 : r.z1) + (face === 's' ? 0.75 : -0.25), '#ffffff', TK.marble); }
    void hgt;
  }

  // ================= המדרגות הנעות והבארות =================
  for (const w of Object.values(A.wells)) {
    // שולי הבאר בין המפלסים (קירות פנימיים מ-YC עד 0), ומעקה זכוכית באולם (צדדים + הקצה התחתון)
    const t = 0.25;
    for (const [ax, az, bx2, bz2, n] of [[w.x0, w.z0, w.x1, w.z0, [0, 0, 1]], [w.x1, w.z1, w.x0, w.z1, [0, 0, -1]], [w.x0, w.z1, w.x0, w.z0, [1, 0, 0]], [w.x1, w.z0, w.x1, w.z1, [-1, 0, 0]]]) {
      const p = [[ax, YC, az], [bx2, YC, bz2], [bx2, 0, bz2], [ax, 0, az]];
      const cr = (p[1][0] - p[0][0]) * n[2] - (p[1][2] - p[0][2]) * n[0];
      if (cr < 0) E.quad(p[0], p[1], p[2], p[3], n, '#d9d6cf', TK.plaster); else E.quad(p[1], p[0], p[3], p[2], n, '#d9d6cf', TK.plaster);
    }
    // מעקה זכוכית באולם: לאורך הצדדים ובקצה המזרחי (התחתון); בקצה המערבי — הכניסה
    for (const [ax, az, bx2, bz2] of [[w.x0, w.z0 - t / 2, w.x1, w.z0 - t / 2], [w.x0, w.z1 + t / 2, w.x1, w.z1 + t / 2], [w.x1 + t / 2, w.z0, w.x1 + t / 2, w.z1]]) {
      Eg.box(Math.abs(bx2 - ax) + 0.02, 1.0, Math.abs(bz2 - az) + 0.02, (ax + bx2) / 2, 0.55, (az + bz2) / 2, C.glass, TK.plain);
      E.box(Math.abs(bx2 - ax) + 0.08, 0.06, Math.abs(bz2 - az) + 0.08, (ax + bx2) / 2, 1.08, (az + bz2) / 2, C.chrome, TK.chrome);
      E.box(Math.abs(bx2 - ax) + 0.08, 0.06, Math.abs(bz2 - az) + 0.08, (ax + bx2) / 2, 0.03, (az + bz2) / 2, C.dark, TK.metal);
      boxes.push({ x: (ax + bx2) / 2, z: (az + bz2) / 2, hw: Math.abs(bx2 - ax) / 2 + 0.06, hd: Math.abs(bz2 - az) / 2 + 0.06, lv: 0 });
    }
    // במפלס הנחיתות: הקצה המערבי סגור (גוף המדרגות)
    boxes.push({ x: w.x0 - 0.1, z: (w.z0 + w.z1) / 2, hw: 0.12, hd: (w.z1 - w.z0) / 2, lv: 1 });
  }
  for (const r of A.ramps) {
    const xa = r.x0 + r.land, xb = r.x1 - r.land;
    const pts = [[r.x0, r.yA], [xa, r.yA], [xb, r.yB], [r.x1, r.yB]];
    const zi0 = r.z0 + 0.12, zi1 = r.z1 - 0.12;
    // המדרך: משטחים לאורך הקו השבור, ופסי מדרגות על השיפוע
    for (let i = 0; i < 3; i++) {
      const [x0, y0] = pts[i], [x1, y1] = pts[i + 1];
      const L2 = Math.hypot(x1 - x0, y1 - y0), dx = (x1 - x0) / L2, dy = (y1 - y0) / L2;
      E.quad([x0, y0, zi1], [x1, y1, zi1], [x1, y1, zi0], [x0, y0, zi0], [-dy, dx, 0], i === 1 ? '#3a3d42' : '#b9c0c6', i === 1 ? TK.metal : TK.chrome);
      // תחתית (נראית ממפלס הנחיתות)
      E.quad([x0, y0 - 0.6, zi0 - 0.12], [x1, y1 - 0.6, zi0 - 0.12], [x1, y1 - 0.6, zi1 + 0.12], [x0, y0 - 0.6, zi1 + 0.12], [dy, -dx, 0], '#9aa3ab', TK.metal);
    }
    const n = Math.floor((xb - xa) / 0.4);
    for (let k = 1; k < n; k++) { const x = xa + k * (xb - xa) / n, y = rampAt(r, x); E.box(0.05, 0.012, zi1 - zi0 - 0.08, x, y + 0.006, (zi0 + zi1) / 2, '#f2c230', TK.paint); }
    for (const x of [xa, xb]) E.box(0.12, 0.015, zi1 - zi0, x, rampAt(r, x) + 0.008, (zi0 + zi1) / 2, '#f2c230', TK.paint);
    // דפנות: חיפוי מהמדרך מטה (עד רצפת המפלס התחתון לאורך השיפוע), זכוכית מעקה ומאחז יד שחור
    for (const zs of [r.z0, r.z1]) {
      const nz = zs === r.z0 ? -1 : 1;
      for (let i = 0; i < 3; i++) {
        const [x0, y0] = pts[i], [x1, y1] = pts[i + 1];
        const lo0 = i === 0 ? y0 - 0.6 : Math.max(LOWER_Y, y0 - 0.6), lo1 = i === 2 ? y1 - 0.6 : Math.max(LOWER_Y, y1 - 0.6);
        const bot0 = i === 1 ? LOWER_Y : lo0, bot1 = i === 1 ? LOWER_Y : lo1;
        const q = [[x0, bot0, zs], [x1, bot1, zs], [x1, y1 + 0.12, zs], [x0, y0 + 0.12, zs]];
        if (nz > 0) E.quad(q[0], q[1], q[2], q[3], [0, 0, 1], '#c3c9ce', TK.metal); else E.quad(q[1], q[0], q[3], q[2], [0, 0, -1], '#c3c9ce', TK.metal);
        // זכוכית (קופסה דקה מסובבת לאורך הקטע)
        const L2 = Math.hypot(x1 - x0, y1 - y0), ang = Math.atan2(y1 - y0, x1 - x0);
        Eg.push(); Eg.at((x0 + x1) / 2, (y0 + y1) / 2 + 0.58, zs - nz * 0.06, 0); Eg.push(rotZ(ang)); Eg.box(L2, 0.86, 0.03, 0, 0, 0, C.glass, TK.plain); Eg.pop(); Eg.pop();
        E.push(); E.at((x0 + x1) / 2, (y0 + y1) / 2 + 1.04, zs - nz * 0.06, 0); E.push(rotZ(ang)); E.box(L2 + 0.04, 0.07, 0.09, 0, 0, 0, '#141518', TK.plain); E.pop(); E.pop();
      }
      // הגוף מתחת לשיפוע במפלס התחתון: חיפוי מ-LOWER_Y (נעשה למעלה בקטע 1); במשטח העליון — דופן עד תקרת המפלס
    }
    // בחלל שמתחת לשיפוע — חוסם במפלס הנחיתות (מלבד המשטח התחתון)
    boxes.push({ x: (r.x0 + xb) / 2 - 0.3, z: (r.z0 + r.z1) / 2, hw: (xb - r.x0) / 2 - 0.3, hd: (r.z1 - r.z0) / 2 + 0.1, lv: 1 });
  }
  // הרצועות שבין המדרגות שבכל באר — חסומות בשני המפלסים, עם כיסוי נירוסטה
  for (const wk of Object.keys(A.wells)) {
    const w = A.wells[wk], rs = A.ramps.filter((r) => r.well === wk).sort((a, b) => a.z0 - b.z0);
    const cuts = [w.z0].concat(...rs.map((r) => [r.z0, r.z1]), [w.z1]);
    for (let i = 0; i + 1 < cuts.length; i += 2) {
      const za = cuts[i], zb = cuts[i + 1];
      if (zb - za < 0.02) continue;
      for (const lv of [0, 1]) boxes.push({ x: (w.x0 + w.x1) / 2, z: (za + zb) / 2, hw: (w.x1 - w.x0) / 2, hd: (zb - za) / 2 + 0.05, lv });
      const r0 = rs[0];
      const pts = [[w.x0, 0], [w.x0 + r0.land, 0], [w.x1 - r0.land, LOWER_Y], [w.x1, LOWER_Y]];
      for (let k = 0; k < 3; k++) {
        const [x0, y0] = pts[k], [x1, y1] = pts[k + 1];
        E.quad([x0, y0 + 0.12, zb], [x1, y1 + 0.12, zb], [x1, y1 + 0.12, za], [x0, y0 + 0.12, za], [0, 1, 0], '#b9c0c6', TK.chrome);
      }
    }
  }

  // ================= שלטי התפעול מהקטלוג באולם (מפלס 0) — במדרגות, בצ'ק-אין, בצד המטוסים, בשערים =================
  // hangE — שלט תלוי (y מוחלט) עם לוח אחורי ומוטות עד הקורות; plateE — לוחית צמודה. כולם ברשת E (נראית משני המפלסים).
  const sgnE = (cell, x, y, z, w, h, face, glow = 1.2) => signs.push({ cell, x, y, z, w, h, face, glow });
  function hangE(cell, x, y, z, w, h, faces = ['n', 's'], axis = 'x', top = 14.4) {
    const t = 0.1;
    if (axis === 'x') E.box(w + 0.16, h + 0.16, 2 * t, x, y, z, C.black, TK.screen); else E.box(2 * t, h + 0.16, w + 0.16, x, y, z, C.black, TK.screen);
    for (const f of faces) { const o = t + 0.015; sgnE(cell, x + (f === 'e' ? o : f === 'w' ? -o : 0), y, z + (f === 's' ? o : f === 'n' ? -o : 0), w, h, f); }
    for (const d of [-w / 2 + 0.3, w / 2 - 0.3]) { const px = axis === 'x' ? x + d : x, pz = axis === 'x' ? z : z + d; E.rod([px, y + h / 2 + 0.08, pz], [px, top, pz], 0.02, C.steel, TK.metal, 4); }
  }
  const OPS_UP = [
    ['S15J-WAY-11', A.wells.A.x0 - 1.2, 4.6, (A.wells.A.z0 + A.wells.A.z1) / 2, 7.4, 1.0, ['w', 'e'], 'z'],
    ['S15-PLATE-TERMINAL-ARR', A.wells.B.x0 - 1.2, 4.4, (A.wells.B.z0 + A.wells.B.z1) / 2, 4.6, 1.2, ['w', 'e'], 'z'],
    ['S15J-WAY-01', 139, 4.4, 14.2, 3.0, 0.75],
    ['S15J-WAY-02', -71.5, 6.4, 13.0, 4.2, 1.1], ['S15J-WAY-03', -41.5, 6.4, 13.0, 4.2, 1.1], ['S15J-WAY-04', 41.5, 6.4, 13.0, 4.2, 1.1],
    ['S15J-WAY-05', 0, 4.5, 10.8, 3.0, 1.0],
    ['S15J-WAY-06', 0, 7.7, 21.6, 9.6, 1.0, ['n']],
    ['S15-PLATE-TERMINAL-CHECKIN', 0, 4.4, 4.2, 5.2, 1.1],
    ['S15J-WAY-09', 150, 6.2, 36.3, 6.6, 1.0],
    ['S15J-WAY-17', -139, 4.5, 36.2, 3.0, 0.75], ['S15J-WAY-18', -163, 4.5, 36.2, 3.6, 0.9],
    ['S15J-WAY-20', 0, 7.6, 35.4, 9.0, 1.0],
    ['S15J-WAY-21', 75, 6.2, 36.3, 9.0, 1.0], ['S15J-WAY-22', 112, 6.2, 36.3, 7.4, 1.0],
    ['S15J-WAY-24', 186, 4.8, 39.6, 4.4, 1.0],
  ];
  for (const [id, x, y, z, w, h, faces, axis] of OPS_UP) hangE('ops:' + id, x, y, z, w, h, faces || ['n', 's'], axis || 'x');
  // מעל הלוח הגדול ומעל לוח היציאות בצד המטוסים — כותרות FIDS מהקטלוג
  E.box(6.4, 0.95, 0.2, P.board.x, P.board.y + P.board.h / 2 + 1.05, P.board.z, C.black, TK.screen);
  sgnE('ops:S15J-FIDS-01', P.board.x, P.board.y + P.board.h / 2 + 1.05, P.board.z - 0.115, 6.0, 0.8, 'n', 1.4);
  sgnE('ops:S15J-FIDS-01', P.board.x, P.board.y + P.board.h / 2 + 1.05, P.board.z + 0.115, 6.0, 0.8, 's', 1.4);
  E.box(5.4, 0.8, 0.3, 0, 12.75, 38.1, C.black, TK.screen);
  sgnE('ops:S15J-FIDS-10', 0, 12.75, 38.27, 5.0, 0.66, 's', 1.4); sgnE('ops:S15J-FIDS-11', 0, 12.75, 37.93, 5.0, 0.66, 'n', 1.4);
  // אגף השערים — לוחית מעל מחיצת הבידוק (מצד הנוסעים)
  E.box(9.4, 1.0, 0.1, 0, 6.85, 24.5 - 0.36, C.black, TK.screen);
  sgnE('ops:S15-PLATE-GATE-WING', 0, 6.85, 24.5 - 0.42, 9.0, 0.9, 'n', 1.3);
  // השערים: "שער N" מעל דלת השרוול (מסכי השרוול מהקטלוג) ובחזית דלפק השער (לוחות FIDS של השערים)
  for (const g of P.gates) {
    if (!g.rot) continue;
    const zw = 52 - 0.62;
    E.box(2.0, 0.55, 0.06, g.rot.x, 3.38, zw + 0.03, C.black, TK.screen);
    sgnE(g.gate <= 6 ? 'ops:S15GR-BRIDGE-0' + g.gate : 'opsx:bridge-' + g.gate, g.rot.x, 3.38, zw - 0.005, 1.86, 0.46, 'n', 1.4);
    if (g.gate <= 5) sgnE('ops:S15J-FIDS-0' + (g.gate + 1), g.rot.x + 3.6, 0.62, 49.6 - 0.405, 1.5, 0.4, 'n', 1.3);
  }
  // שער ההסעות לחניות המרוחקות (R1–R3) בקיר המזרחי
  E.box(0.12, 3.0, 2.6, 207.4, 1.5, 45, C.dark, TK.metal);
  E.box(0.1, 0.7, 2.2, 207.3, 3.45, 45, C.black, TK.screen);
  sgnE('ops:S15J-FIDS-08', 207.24, 3.45, 45, 2.0, 0.6, 'w', 1.4);
  // סרט 1: כותרת "סרט 1" מהקטלוג מעל הלוח (ובאותו סגנון לסרטים 2–3)
  for (const c of A.carousels) {
    const bz = c.z0 - (c.r + 0.62) - 0.9;
    box(c.x - 0.9, 4.15, bz - 0.08, c.x + 0.9, 4.75, bz + 0.08, C.black, TK.screen);
    for (const f of ['n', 's']) sign(c.n === 1 ? 'ops:S15J-FIDS-07' : 'opsx:belt-' + c.n, c.x, 4.45, bz + (f === 'n' ? -0.095 : 0.095), 1.7, 0.5, f, 1.4);
  }

  const lower = B.build(), lowerGlass = Gb.build(), esc = E.build(), escGlass = Eg.build();
  return { lower, lowerGlass, esc, escGlass, signs, dyn, colliders: { segs, boxes }, spots, lamps, tris: B.tris + Gb.tris + E.tris + Eg.tris };
}

const rampAt = (r, x) => { const a = r.x0 + r.land, b = r.x1 - r.land; const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return r.yA + (r.yB - r.yA) * t; };
const rotZ = (a) => new THREE.Matrix4().makeRotationZ(a);
