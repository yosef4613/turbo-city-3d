// הקניון מבפנים — הגאומטריה הקבועה (נבנית בכניסה ומשתחררת ביציאה), באותה שיטה כמו הטרמינל:
// הבונה של הבית (src/systems/home/geom.js — צבע לקודקוד + סוג חומר + אור אפוי), סוגי החומר של הטרמינל (TK) והאפייה
// של המנורות (bakeLamps). רשת אחת לכל חומר = קריאת ציור אחת.
// מחזיר: { main, glass } (BufferGeometry), signs (לאטלס), colliders {segs, boxes}, spots (לאנשים), doors (דלתות הזזה),
// fountain (המזרקה — המים והסילונים נבנים ב-water.js), tris.
import { createBuilder } from '../../home/geom.js';
import { TK } from '../airport/terminal/material.js';
import { bakeLamps } from '../airport/terminal/build.js';
import { HALL, ATRIUM, STREET, WING_H, FOUNTAIN, DEPT, SUPER, FOOD, SUPER_SHOP, PRD } from './plan.js';

const C = {
  floor: '#ece7de', floorStreet: '#e8e2d6', marbleDark: '#7d8590', wall: '#f1eee8', wallWarm: '#e8dccb', ceil: '#f6f4ef',
  steel: '#c9ced3', dark: '#2b3036', black: '#17191c', mullion: '#8d969e', wood: '#a4774c', woodDark: '#6e4a2c', woodLight: '#c9a678',
  counter: '#f2f0ea', chrome: '#d6dadd', leaf: '#4f7d3a', leaf2: '#5e8f45', pot: '#d8d2c6', glass: '#bcd3dc', stone: '#d9cdb8',
  bench: '#8a6e52', asphalt: '#4a4c50',
};
const PAL = ['#d64541', '#f2c230', '#3aa55d', '#2f80c8', '#8e5bb5', '#e67e22', '#16a085', '#f4f1e8', '#b03a2e', '#7fb33d', '#f39cb5', '#5dade2']; // C2PR (060)

export function buildMall(P) {
  const B = createBuilder();   // אטום
  const Gb = createBuilder();  // זכוכית
  const signs = [], segs = [], boxes = [], lamps = [], spots = [], doors = [];
  let fridgeRy = 0; // המקרר הנוכחי: לאן פונים המוצרים
  const tm = {}; let lastT = 0; const mark = (k) => { tm[k] = B.tris - lastT; lastT = B.tris; };

  // ---------- עזרים ----------
  const box = (x0, y0, z0, x1, y1, z1, c, k = TK.plain, skip = null) => {
    if (x0 > x1) [x0, x1] = [x1, x0]; if (z0 > z1) [z0, z1] = [z1, z0];
    B.box(x1 - x0, y1 - y0, z1 - z0, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, c, k, 0, skip);
  };
  const gbox = (x0, y0, z0, x1, y1, z1) => { if (x0 > x1) [x0, x1] = [x1, x0]; if (z0 > z1) [z0, z1] = [z1, z0]; Gb.box(x1 - x0, y1 - y0, z1 - z0, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, C.glass, TK.plain); };
  const block = (x0, z0, x1, z1) => boxes.push({ x: (x0 + x1) / 2, z: (z0 + z1) / 2, hw: Math.abs(x1 - x0) / 2, hd: Math.abs(z1 - z0) / 2 });
  const wallSeg = (ax, az, bx, bz, t = 0.2) => segs.push([ax, az, bx, bz, t / 2]);
  const sign = (cell, x, y, z, w, h, face, glow = 1) => signs.push({ cell, x, y, z, w, h, face, glow });
  const lamp = (x, z, r = 7, i = 1) => lamps.push({ x, y: 0, z, r, i });
  function floorGrid(x0, z0, x1, z1, y, c, k, step = 2.5) {
    const nx = Math.max(1, Math.round((x1 - x0) / step)), nz = Math.max(1, Math.round((z1 - z0) / step));
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
      const a = x0 + (x1 - x0) * i / nx, b = x0 + (x1 - x0) * (i + 1) / nx, p = z0 + (z1 - z0) * j / nz, q = z0 + (z1 - z0) * (j + 1) / nz;
      B.quad([a, y, q], [b, y, q], [b, y, p], [a, y, p], [0, 1, 0], c, k);
    }
  }
  function ceilGrid(x0, z0, x1, z1, y, c, k = TK.plaster, step = 5) {
    for (let x = x0; x < x1 - 1e-3; x += step) for (let z = z0; z < z1 - 1e-3; z += step) {
      const b = Math.min(x1, x + step), q = Math.min(z1, z + step);
      B.quad([x, y, z], [b, y, z], [b, y, q], [x, y, q], [0, -1, 0], c, k);
    }
  }
  // קיר אנכי ברשת (לאור אפוי), פונה לכיוון n
  function wallGrid(ax, az, bx, bz, y0, y1, c, k, n, step = 3) {
    const L2 = Math.hypot(bx - ax, bz - az), nu = Math.max(1, Math.round(L2 / step)), nv = Math.max(1, Math.round((y1 - y0) / step));
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
      const t0 = i / nu, t1 = (i + 1) / nu, v0 = y0 + (y1 - y0) * j / nv, v1 = y0 + (y1 - y0) * (j + 1) / nv;
      const p0 = [ax + (bx - ax) * t0, v0, az + (bz - az) * t0], p1 = [ax + (bx - ax) * t1, v0, az + (bz - az) * t1];
      const p2 = [p1[0], v1, p1[2]], p3 = [p0[0], v1, p0[2]];
      const cr = (p1[0] - p0[0]) * n[2] - (p1[2] - p0[2]) * n[0];
      if (cr < 0) B.quad(p0, p1, p2, p3, n, c, k); else B.quad(p1, p0, p3, p2, n, c, k);
    }
  }
  // קיר דו־צדדי עם התנגשות
  function wall2(ax, az, bx, bz, y1, c, k = TK.plaster, t = 0.24, col = true) {
    B.segBox(ax, az, bx, bz, 0, y1, t, c, k);
    if (col) wallSeg(ax, az, bx, bz, t);
  }
  function planter(x, z, s = 1) {
    B.cyl(0.75 * s, 0.85, x, 0.425, z, C.pot, TK.plaster, 14);
    B.cyl(0.66 * s, 0.05, x, 0.86, z, '#5a4430', TK.plain, 14, true);
    B.cyl(0.08, 1.6 * s, x, 0.85 + 0.8 * s, z, C.woodDark, TK.wood, 6);
    for (let i = 0; i < 6; i++) {
      const a = i * 1.047, r = 0.45 * s;
      B.box(0.9 * s, 0.7 * s, 0.9 * s, x + Math.cos(a) * r, 2.3 * s + (i % 2) * 0.3, z + Math.sin(a) * r, i % 2 ? C.leaf : C.leaf2, TK.leaf, a);
    }
    B.box(1.0 * s, 0.9 * s, 1.0 * s, x, 2.9 * s, z, '#5a8a40', TK.leaf, 0.4);
    block(x - 0.8 * s, z - 0.8 * s, x + 0.8 * s, z + 0.8 * s);
  }
  // ספסל עץ (אורך L לאורך x או z), יושבים משני הצדדים או מצד אחד
  function bench(x, z, L = 2.4, alongX = true, sides = [1, -1], tag = 'bench') {
    const hw = alongX ? L / 2 : 0.3, hd = alongX ? 0.3 : L / 2;
    box(x - hw, 0.42, z - hd, x + hw, 0.48, z + hd, C.bench, TK.wood);
    for (const s of [-1, 1]) {
      const lx = alongX ? x + s * (L / 2 - 0.2) : x, lz = alongX ? z : z + s * (L / 2 - 0.2);
      box(lx - (alongX ? 0.05 : 0.28), 0, lz - (alongX ? 0.28 : 0.05), lx + (alongX ? 0.05 : 0.28), 0.42, lz + (alongX ? 0.28 : 0.05), C.dark, TK.metal);
    }
    block(x - hw, z - hd, x + hw, z + hd);
    for (const sd of sides) for (const t of [-L / 4, L / 4]) {
      if (alongX) spots.push({ kind: 'sit', x: x + t, z: z + sd * 0.12, yaw: sd > 0 ? Math.PI : 0, tag });
      else spots.push({ kind: 'sit', x: x + sd * 0.12, z: z + t, yaw: sd > 0 ? -Math.PI / 2 : Math.PI / 2, tag });
    }
  }
  // שולחן עם 4 כיסאות (מתחם המזון, בית קפה)
  function table4(x, z, tag, kidSeat = -1) {
    B.cyl(0.55, 0.04, x, 0.76, z, '#f4f1e8', TK.marble, 16);
    B.cyl(0.05, 0.74, x, 0.37, z, C.dark, TK.metal, 6);
    B.cyl(0.3, 0.03, x, 0.015, z, C.dark, TK.metal, 10);
    const seats = [[0, 0.85, Math.PI], [0, -0.85, 0], [0.85, 0, -Math.PI / 2], [-0.85, 0, Math.PI / 2]];
    seats.forEach(([dx, dz, yaw], i) => {
      const cx = x + dx, cz = z + dz;
      box(cx - 0.22, 0.44, cz - 0.22, cx + 0.22, 0.48, cz + 0.22, C.bench, TK.wood);
      const bx = cx + Math.sin(yaw) * 0.0 + (dx ? Math.sign(dx) * 0.21 : 0), bz = cz + (dz ? Math.sign(dz) * 0.21 : 0);
      if (dx) box(bx - 0.03, 0.48, cz - 0.22, bx + 0.03, 0.9, cz + 0.22, '#6b5440', TK.wood); else box(cx - 0.22, 0.48, bz - 0.03, cx + 0.22, 0.9, bz + 0.03, '#6b5440', TK.wood);
      for (const [lx, lz] of [[-0.18, -0.18], [0.18, -0.18], [-0.18, 0.18], [0.18, 0.18]]) box(cx + lx - 0.02, 0, cz + lz - 0.02, cx + lx + 0.02, 0.44, cz + lz + 0.02, C.dark, TK.metal);
      spots.push({ kind: 'sit', x: cx, z: cz, yaw: yaw === Math.PI ? 0 : yaw === 0 ? Math.PI : yaw, tag, ...(i === kidSeat ? { role: 'kid' } : {}) });
    });
    // מגש עם אוכל
    box(x - 0.18, 0.78, z - 0.12, x + 0.18, 0.8, z + 0.12, '#c8653a', TK.plain);
    B.cyl(0.08, 0.06, x - 0.06, 0.83, z, '#e0a43a', TK.plain, 8);
    block(x - 1.1, z - 1.1, x + 1.1, z + 1.1);
  }
  // מנורה תלויה (גוף תאורה זוהר) + נקודת אור אפוי
  function pendant(x, z, yTop, y, r = 0.45, i = 1, rr = 7) {
    B.rod([x, yTop, z], [x, y + 0.2, z], 0.015, C.dark, TK.metal, 4);
    B.cyl(r, 0.22, x, y + 0.1, z, C.dark, TK.metal, 12, true, r * 0.6);
    B.cyl(r * 0.92, 0.02, x, y - 0.01, z, '#fff3dc', TK.lamp, 12, true);
    lamp(x, z, rr, i);
  }
  // דלת הזזה מזכוכית (הכנפיים — InstancedMesh ב-index.js): axis 'x' — הקיר לאורך x (הכנפיים זזות ב-x)
  function slider(x, z, w, h, axis, id) {
    doors.push({ x, z, w, h, axis, id });
    // מסילה עליונה וסף
    if (axis === 'x') { box(x - w / 2 - 0.1, h, z - 0.12, x + w / 2 + 0.1, h + 0.25, z + 0.12, C.dark, TK.metal); box(x - w / 2, 0, z - 0.1, x + w / 2, 0.012, z + 0.1, C.chrome, TK.chrome); }
    else { box(x - 0.12, h, z - w / 2 - 0.1, x + 0.12, h + 0.25, z + w / 2 + 0.1, C.dark, TK.metal); box(x - 0.1, 0, z - w / 2, x + 0.1, 0.012, z + w / 2, C.chrome, TK.chrome); }
  }
  // חזית ראווה (זכוכית) לאורך x בקו z, מ-x0 עד x1, עם פתח דלת באמצע (dx — חצי רוחב הפתח)
  function storefrontX(x0, x1, z, h, doorX, dw, id) {
    const parts = [[x0, doorX - dw / 2], [doorX + dw / 2, x1]];
    for (const [a, b] of parts) {
      if (b - a < 0.05) continue;
      gbox(a, 0.12, z - 0.03, b, h, z + 0.03);
      box(a, 0, z - 0.08, b, 0.12, z + 0.08, C.dark, TK.metal);
      for (let mx = a; mx <= b + 1e-3; mx += Math.max(1.2, (b - a) / Math.max(1, Math.round((b - a) / 2.2)))) box(mx - 0.04, 0, z - 0.06, mx + 0.04, h, z + 0.06, C.mullion, TK.metal);
      wallSeg(a, z, b, z, 0.16);
    }
    box(x0, h, z - 0.1, x1, h + 0.15, z + 0.1, C.dark, TK.metal);
    slider(doorX, z, dw, Math.min(3.0, h - 0.1), 'x', id);
  }
  function storefrontZ(z0, z1, x, h, doorZ, dw, id) {
    for (const [a, b] of [[z0, doorZ - dw / 2], [doorZ + dw / 2, z1]]) {
      if (b - a < 0.05) continue;
      gbox(x - 0.03, 0.12, a, x + 0.03, h, b);
      box(x - 0.08, 0, a, x + 0.08, 0.12, b, C.dark, TK.metal);
      for (let mz = a; mz <= b + 1e-3; mz += Math.max(1.2, (b - a) / Math.max(1, Math.round((b - a) / 2.2)))) box(x - 0.06, 0, mz - 0.04, x + 0.06, h, mz + 0.04, C.mullion, TK.metal);
      wallSeg(x, a, x, b, 0.16);
    }
    box(x - 0.1, h, z0, x + 0.1, h + 0.15, z1, C.dark, TK.metal);
    slider(x, doorZ, dw, Math.min(3.2, h - 0.1), 'z', id);
  }

  // ================= הרצפה, התקרות והגגות =================
  // אטריום ורחוב: שיש מבריק (טרצו) עם פסים כהים; אגפים וחנויות — רצפות משלהם
  floorGrid(ATRIUM.x0, 0, ATRIUM.x1, ATRIUM.z1, 0, '#efe6d3', TK.terrazzo);       // אטריום #efe6d3 (060)
  floorGrid(STREET.x0, STREET.z0, STREET.x1, STREET.z1, 0, '#f4f1ea', TK.terrazzo); // רחוב פנימי #f4f1ea (060)
  floorGrid(FOOD.x0, FOOD.z0, FOOD.x1, FOOD.z1, 0, '#eadfce', TK.terrazzo);
  // פס שיש כהה לאורך הרחוב ומעגל סביב המזרקה
  box(STREET.x0, 0.002, 31.7, STREET.x1, 0.006, 32.3, C.marbleDark, TK.marble);
  box(-0.3, 0.002, 26, 0.3, 0.006, FOUNTAIN.z + FOUNTAIN.r + 1, C.marbleDark, TK.marble);

  // --- גג הזכוכית של הרחוב: גמלון זכוכית (8.6 → 11 מ'), צלעות פלדה כל 4 מ' (אור יום נכנס; בלילה — המנורות) ---
  const RE = 8.6, RT = 11.2, ZC = (STREET.z0 + STREET.z1) / 2;
  for (let x = STREET.x0; x < STREET.x1 - 1e-3; x += 4) {
    const x1 = Math.min(STREET.x1, x + 4);
    for (const [za, zb] of [[STREET.z0, ZC], [ZC, STREET.z1]]) {
      const ya = za === STREET.z0 ? RE : RT, yb = za === STREET.z0 ? RT : RE;
      const n = [0, za === STREET.z0 ? -(RT - RE) : (RT - RE), za === STREET.z0 ? 0 : 0];
      // פונה למטה (פנימה)
      B.quad([x, ya, za], [x, yb, zb], [x1, yb, zb], [x1, ya, za], [0, -1, 0], '#ffffff', TK.skylight);
      void n;
    }
    // צלע
    B.rod([x, RE, STREET.z0], [x, RT, ZC], 0.07, C.steel, TK.metal, 5);
    B.rod([x, RT, ZC], [x, RE, STREET.z1], 0.07, C.steel, TK.metal, 5);
    B.rod([x, RE - 0.1, STREET.z0 + 0.2], [x, RE - 0.1, STREET.z1 - 0.2], 0.04, C.steel, TK.metal, 4);
  }
  box(STREET.x0, RT - 0.12, ZC - 0.15, STREET.x1, RT, ZC + 0.15, C.steel, TK.metal);
  for (const z of [STREET.z0, STREET.z1]) box(STREET.x0, RE - 0.35, z - 0.2, STREET.x1, RE, z + 0.2, C.steel, TK.metal);
  // מנורות תלויות לאורך הרחוב (הלילה)
  for (let x = -44; x <= 44; x += 8) { if (Math.abs(x) < 9) continue; pendant(x, 29.2, RE, 6.4, 0.5, 1.1, 8); pendant(x, 34.8, RE, 6.4, 0.5, 1.1, 8); }

  // --- האטריום: תקרה גבוהה (14 מ') עם צוהר זכוכית גדול ונברשת טבעת ---
  ceilGrid(ATRIUM.x0, 0, ATRIUM.x1, 3, ATRIUM.h, C.ceil);
  ceilGrid(ATRIUM.x0, 3, -8, 23, ATRIUM.h, C.ceil, TK.plaster, 4); ceilGrid(8, 3, ATRIUM.x1, 23, ATRIUM.h, C.ceil, TK.plaster, 4);
  ceilGrid(ATRIUM.x0, 23, ATRIUM.x1, 26, ATRIUM.h, C.ceil);
  for (let x = -8; x < 8 - 1e-3; x += 4) for (let z = 3; z < 23 - 1e-3; z += 4) {
    B.quad([x, ATRIUM.h - 0.05, z], [x + 4, ATRIUM.h - 0.05, z], [x + 4, ATRIUM.h - 0.05, z + 4], [x, ATRIUM.h - 0.05, z + 4], [0, -1, 0], '#ffffff', TK.skylight);
  }
  for (let x = -8; x <= 8; x += 4) box(x - 0.08, ATRIUM.h - 0.5, 3, x + 0.08, ATRIUM.h - 0.05, 23, C.steel, TK.metal);
  for (let z = 3; z <= 23; z += 4) box(-8, ATRIUM.h - 0.5, z - 0.08, 8, ATRIUM.h - 0.05, z + 0.08, C.steel, TK.metal);
  // נברשת טבעת מעל המזרקה
  for (let i = 0; i < 24; i++) {
    const a0 = (i / 24) * Math.PI * 2, a1 = ((i + 1) / 24) * Math.PI * 2, r = 4.2;
    B.rod([FOUNTAIN.x + Math.cos(a0) * r, 9.2, FOUNTAIN.z + Math.sin(a0) * r], [FOUNTAIN.x + Math.cos(a1) * r, 9.2, FOUNTAIN.z + Math.sin(a1) * r], 0.09, '#fff3dc', TK.lamp, 5);
  }
  for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + 0.4; B.rod([FOUNTAIN.x + Math.cos(a) * 4.2, 9.2, FOUNTAIN.z + Math.sin(a) * 4.2], [FOUNTAIN.x + Math.cos(a) * 4.2, ATRIUM.h, FOUNTAIN.z + Math.sin(a) * 4.2], 0.015, C.dark, TK.metal, 4); }
  lamp(FOUNTAIN.x, FOUNTAIN.z, 10, 1.4);

  // --- החזית הצפונית של האטריום: קיר זכוכית עם הדלתות הראשיות (מבחוץ — החניה) ---
  for (let x = ATRIUM.x0; x < ATRIUM.x1 - 0.01; x += 3) {
    const xm = x + 1.5;
    box(x - 0.07, 0, -0.12, x + 0.07, ATRIUM.h, 0.12, C.mullion, TK.metal);
    if (Math.abs(xm) < 2.9) { gbox(x, 3.6, -0.02, x + 3, ATRIUM.h, 0.02); gbox(xm < 0 ? x : x + 2.2, 0.08, -0.02, xm < 0 ? x + 0.8 : x + 3, 3.6, 0.02); continue; }
    gbox(x, 0.08, -0.02, x + 3, ATRIUM.h, 0.02);
  }
  for (const y of [3.6, 7.6, 11]) box(ATRIUM.x0, y - 0.06, -0.12, ATRIUM.x1, y + 0.06, 0.12, C.mullion, TK.metal);
  box(ATRIUM.x0, 0, -0.15, ATRIUM.x1, 0.08, 0.15, C.dark, TK.metal);
  slider(0, 0.05, 4.4, 3.2, 'x', 'main');
  box(-2.4, 0.0, 0.3, 2.4, 0.02, 2.6, '#3b3f44', TK.carpet);                 // שטיח כניסה
  sign('exit', 0, 3.85, 0.3, 1.6, 0.42, 's');
  wallSeg(ATRIUM.x0, 0, ATRIUM.x1, 0, 0.3);
  // קירות האטריום (מזרח/מערב) — עד 14 מ'; מעל החנויות
  for (const s of [-1, 1]) {
    const x = s * ATRIUM.x1;
    wallGrid(x, 0, x, ATRIUM.z1, 0, ATRIUM.h, C.wall, TK.plaster, [-s, 0, 0], 3.5);
    wallSeg(x, 0, x, 12, 0.3);
    // באנר מותג גבוה
    sign(s < 0 ? 'banner-w' : 'banner-e', x - s * 0.06, 9.6, 13, 6.5, 5.2, s < 0 ? 'e' : 'w');
  }
  // הקורה מעל הכניסה לרחוב (z=26): מ-8.6 עד 14
  box(ATRIUM.x0, RE, ATRIUM.z1 - 0.2, ATRIUM.x1, ATRIUM.h, ATRIUM.z1 + 0.2, C.wall, TK.plaster);
  sign('welcome', 0, 10.4, ATRIUM.z1 - 0.23, 16, 2.6, 'n');
  sign('welcome', 0, 9.9, ATRIUM.z1 + 0.23, 11, 1.8, 's');

  // --- המזרקה (C2B.atrium — מזרקה במרכז, הבעלים: האנשים לא עוברים בתוכה): אגן אבן, קערה עליונה; המים — water.js ---
  {
    const { x, z, r } = FOUNTAIN;
    B.cyl(r + 0.35, 0.55, x, 0.275, z, C.stone, TK.marble, 40, false);
    B.cyl(r, 0.5, x, 0.27, z, '#c9c2b3', TK.marble, 40, false); // דופן פנימית (נראית מבפנים — נורמל החוצה, מספיק)
    // שפת האגן (טבעת)
    for (let i = 0; i < 40; i++) {
      const a0 = (i / 40) * Math.PI * 2, a1 = ((i + 1) / 40) * Math.PI * 2;
      const p = (a, rr) => [x + Math.cos(a) * rr, 0.56, z + Math.sin(a) * rr];
      B.quad(p(a1, r), p(a1, r + 0.35), p(a0, r + 0.35), p(a0, r), [0, 1, 0], '#e4dccb', TK.marble);
    }
    B.cyl(r - 0.05, 0.02, x, 0.06, z, '#3f6f86', TK.tile, 40, true);   // קרקעית
    B.cyl(0.45, 1.6, x, 0.8, z, C.stone, TK.marble, 16);
    B.cyl(1.35, 0.25, x, 1.62, z, C.stone, TK.marble, 24, true, 1.5);
    B.cyl(0.18, 0.9, x, 2.1, z, C.stone, TK.marble, 10);
    block(x - r - 0.3, z - r - 0.3, x + r + 0.3, z + r + 0.3);
    // ספסלים סביב (C2B: 2 ספסלי עץ ליד המזרקה) — 4 כאן
    bench(x - 6.6, z, 2.6, false, [-1], 'atrium'); bench(x + 6.6, z, 2.6, false, [1], 'atrium');
    bench(x, z - 6.2, 2.6, true, [-1], 'atrium');
    planter(-9.5, 3.2, 1.1); planter(9.5, 3.2, 1.1); planter(-9.5, 22.5, 1.0); planter(9.5, 22.5, 1.0);
    // ילדים מסתכלים על המים
    spots.push({ kind: 'kid', x: x + 1.6, z: z + r + 0.75, yaw: 0, tag: 'fountain' }, { kind: 'kid', x: x - 2.4, z: z + r + 0.55, yaw: 0.4, tag: 'fountain' });
    spots.push({ kind: 'stand', x: x - 3.3, z: z + r + 1.2, yaw: 0.3, tag: 'fountain' });
  }
  // לוח המדריך (מפת הקניון) ומאבטח ליד הכניסה
  {
    const dx = 5.6, dz = 3.4;
    box(dx - 0.9, 0, dz - 0.15, dx + 0.9, 2.3, dz + 0.15, C.dark, TK.metal);
    sign('directory', dx, 1.35, dz + 0.17, 1.6, 1.8, 's', 1.2);
    block(dx - 0.9, dz - 0.15, dx + 0.9, dz + 0.15);
    spots.push({ kind: 'worker', role: 'guard', x: -4.2, z: 3.0, yaw: Math.PI, tag: 'guard' });
  }

  mark('atrium');
  // ================= הרחוב הפנימי — הקירות מעל החנויות, עציצים וספסלים =================
  for (const [a, b] of [[STREET.x0, ATRIUM.x0], [ATRIUM.x1, STREET.x1]]) wallGrid(a, STREET.z0, b, STREET.z0, WING_H, RE, C.wall, TK.plaster, [0, 0, 1], 3);
  for (const [a, b] of [[STREET.x0, FOOD.x0], [FOOD.x1, STREET.x1]]) wallGrid(a, STREET.z1, b, STREET.z1, WING_H, RE, C.wall, TK.plaster, [0, 0, -1], 3);
  wallGrid(FOOD.x0, STREET.z1, FOOD.x1, STREET.z1, 7.4, RE, C.wall, TK.plaster, [0, 0, -1], 3);
  // עציצים (060: 4 עציצים ב-x ‏2925/3000/3130/3200 → כאן לאורך הרחוב) וספסלים בקו האמצע
  for (const x of [-40, -28, -16, 16, 28, 40]) planter(x, 32, 1.0);
  for (const x of [-34, -22, 22, 34]) bench(x, 32, 2.6, true, [1, -1], 'street');
  // קיוסק קטן ברחוב — אין; עמודי תאורה נמוכים? — המנורות התלויות מספיקות

  mark('street');
  // ================= החנויות (12) =================
  for (const s of P.shops) shop(s);
  function shop(s) {
    const N = s.side === 'N', sg = N ? -1 : 1, front = s.front, back = N ? s.z0 : s.z1;
    const zz = (d) => front + sg * d;           // עומק מהחזית פנימה → z
    const D = s.z1 - s.z0, x0 = s.x0, x1 = s.x1, xc = (x0 + x1) / 2, W = x1 - x0;
    const faceOut = N ? 's' : 'n', faceIn = N ? 'n' : 's';
    const yawStreet = N ? Math.PI : 0;          // פונה לרחוב
    const floorC = { books: '#efe1d0', phones: '#e6e7ef', gadgets: '#e9e4f0', shoes: '#e6e7ef', optics: '#eef0f3', fishing: '#e3ece9', post: '#f1ece2', bank: '#e7ebf0', pharmacy: '#f2f5f2', flowers: '#f2e6ea', barber: '#ece8e2', cellar: '#eadfe2' }[s.type] || '#eee';
    floorGrid(x0, Math.min(front, back), x1, Math.max(front, back), 0.004, floorC, s.type === 'cellar' || s.type === 'books' ? TK.wood : TK.tile, 2);
    ceilGrid(x0, Math.min(front, back), x1, Math.max(front, back), WING_H, C.ceil, TK.plaster, 3);
    // קירות: צדדים ואחורי
    wall2(x0, front, x0, back, WING_H, C.wall); wall2(x1, front, x1, back, WING_H, C.wall);
    wall2(x0, back, x1, back, WING_H, C.wall);
    // חזית: זכוכית 0–4.2, רצועת שלט 4.2–WING_H (ומעליה קיר הרחוב)
    storefrontX(x0 + 0.12, x1 - 0.12, front, 4.2, xc, 2.4, 'shop-' + s.id);
    box(x0, 4.35, front - 0.14, x1, WING_H, front + 0.14, '#20252b', TK.paint);
    sign('shop-' + s.id, xc, 5.25, front - sg * 0.16, Math.min(9.4, W - 1.2), 1.25, faceOut, 1.3);
    // מנורות תקרה
    for (const dx of [-W / 4, W / 4]) for (const d of [D * 0.3, D * 0.72]) {
      box(xc + dx - 0.6, WING_H - 0.04, zz(d) - 0.6, xc + dx + 0.6, WING_H - 0.01, zz(d) + 0.6, '#fff6e6', TK.lamp);
      lamp(xc + dx, zz(d), 5.5, 1.15);
    }
    // הדלפק והמוכר (בעומק — מול הדלת)
    const cd = D - 2.4;
    const cx = xc + (s.type === 'barber' || s.type === 'bank' ? 0 : W * 0.18);
    if (s.type !== 'bank' && s.type !== 'barber') {
      box(cx - 1.5, 0, zz(cd) - 0.45, cx + 1.5, 1.02, zz(cd) + 0.45, C.counter, TK.marble);
      box(cx - 1.55, 1.02, zz(cd) - 0.5, cx + 1.55, 1.07, zz(cd) + 0.5, colorOf(s), TK.paint);
      box(cx + 0.5, 1.07, zz(cd) - 0.12, cx + 0.95, 1.4, zz(cd) - 0.06, C.black, TK.screen);   // קופה
      block(cx - 1.5, zz(cd) - 0.45, cx + 1.5, zz(cd) + 0.45);
      spots.push({ kind: 'worker', x: cx, z: zz(cd + 1.0), yaw: yawStreet, tag: 'shop-' + s.id });
    }
    s.counter = { x: cx, z: zz(cd - 1.25) };
    // חלונות הראווה (שני צדי הדלת): במה נמוכה עם מוצרים מאחורי הזכוכית
    for (const side of [-1, 1]) {
      const wx0 = side < 0 ? x0 + 0.4 : xc + 1.6, wx1 = side < 0 ? xc - 1.6 : x1 - 0.4;
      box(wx0, 0, zz(0.25), wx1, 0.35, zz(1.35), '#f4f1e8', TK.wood);
      block(wx0, Math.min(zz(0.2), zz(1.4)), wx1, Math.max(zz(0.2), zz(1.4)));
      windowDisplay(s, wx0, wx1, zz(0.8), sg);
    }
    // פוסטר מבצע על הזכוכית (מבפנים)
    sign('sale', x0 + 1.4, 3.4, front + sg * 0.05, 1.6, 0.7, faceOut, 1.0);
    // הפנים לפי סוג החנות
    interior(s, { x0, x1, xc, W, D, zz, sg, faceIn, faceOut, yawStreet, cx, cd });
    // קונים: אחד בפנים, אחד מול חלון הראווה ברחוב
    spots.push({ kind: 'stand', x: x0 + 1.4, z: zz(D * 0.55), yaw: -Math.PI / 2, tag: 'shop-' + s.id });
    spots.push({ kind: 'stand', x: xc - W * 0.28, z: front - sg * 1.3, yaw: N ? 0 : Math.PI, tag: 'window' });
  }
  function colorOf(s) { return { books: '#3c0812', phones: '#032a6b', gadgets: '#25083f', shoes: '#141619', optics: '#04214f', fishing: '#03294a', post: '#a31f1f', bank: '#1a4785', pharmacy: '#07582c', flowers: '#0b3d12', barber: '#1d1d1f', cellar: '#5a1a2e' }[s.type] || '#333'; }

  // ---------- מוצר אחד (צורה לפי סוג החנות) בתא שרוחבו cw ----------
  function product(type, x, y, z, k, ry = 0) {
    const c = PAL[k % PAL.length];
    switch (type) {
      case 'books': { const h = 0.22 + (k % 4) * 0.025; B.box(0.075, h, 0.2, x, y + h / 2, z, ['#b03a2e', '#1f5aa6', '#2e8b57', '#d4a017', '#6c3483', '#f0ece2', '#3c0812'][k % 7], TK.plain, ry, { bottom: 1, nz: 1 }); break; }
      case 'shoes': {
        const sc = ['#f2f2ee', '#1f2328', '#2f6fd0', '#6b4a2e', '#c8392b', '#3f2e22', '#ee7d2d'][k % 7];
        B.box(0.13, 0.04, 0.3, x, y + 0.02, z, '#f4f1e8', TK.plain, ry, { bottom: 1 });
        B.box(0.12, 0.1, 0.2, x - Math.sin(ry) * 0.04, y + 0.09, z - Math.cos(ry) * 0.04, sc, TK.fabric, ry, { bottom: 1 });
        break;
      }
      case 'phones': B.box(0.09, 0.03, 0.16, x, y + 0.015, z, '#15171a', TK.screen, ry, { bottom: 1 }); B.box(0.08, 0.004, 0.14, x, y + 0.032, z, '#5aa9e6', TK.glow, ry, { bottom: 1 }); break;
      case 'gadgets': {
        if (k % 3 === 0) { // תרמיל
          const bc = ['#1f2a44', '#1f2328', '#c8392b', '#6b7340', '#ee7d2d', '#7a7f87'][k % 6];
          B.box(0.3, 0.4, 0.16, x, y + 0.2, z, bc, TK.fabric, ry, { bottom: 1, nz: 1 }); B.box(0.22, 0.16, 0.06, x + Math.sin(ry) * 0.1, y + 0.12, z + Math.cos(ry) * 0.1, '#2a2a2a', TK.fabric, ry, { bottom: 1, nz: 1 });
        } else B.box(0.22, 0.14 + (k % 2) * 0.1, 0.16, x, y + 0.07 + (k % 2) * 0.05, z, k % 2 ? '#25083f' : '#f2c230', TK.plain, ry, { bottom: 1, nz: 1 });
        break;
      }
      case 'optics': B.box(0.15, 0.045, 0.012, x, y, z, ['#1f2328', '#6b4a2e', '#b9c0c7', '#2f6fd0', '#c8392b'][k % 5], TK.metal, ry, { bottom: 1, nz: 1 }); break;
      case 'fishing': {
        if (k % 2) B.box(0.34, 0.16, 0.2, x, y + 0.08, z, ['#2f80c8', '#16a085', '#e67e22', '#3a3f45'][k % 4], TK.plain, ry, { bottom: 1, nz: 1 });
        else B.cyl(0.07, 0.07, x, y + 0.08, z, '#9aa3ab', TK.chrome, 6);
        break;
      }
      case 'pharmacy': B.box(0.14, 0.17, 0.1, x, y + 0.085, z, ['#ffffff', '#e8f5e9', '#2e9e3e', '#5dade2', '#f4f6f6', '#abebc6'][k % 6], TK.plain, ry, { bottom: 1, nz: 1 }); break;
      case 'post': B.box(0.32, 0.22 + (k % 3) * 0.06, 0.26, x, y + 0.11 + (k % 3) * 0.03, z, '#c9a26a', TK.plain, ry, { bottom: 1 }); break;
      case 'cellar': B.cyl(0.04, 0.3, x, y + 0.15, z, ['#5a1a2e', '#2f4f2f', '#e9d38a', '#7a1f2b', '#3a2a18'][k % 5], TK.chrome, 5, false, 0.025); break;
      default: B.box(0.22, 0.2, 0.18, x, y + 0.1, z, c, TK.plain, ry, { bottom: 1, nz: 1 });
    }
  }
  // שורת מוצרים על מדף: מ-(ax,az) עד (bx,bz) בגובה y
  function shelfRow(type, ax, az, bx, bz, y, step, kk = 0, ry = 0) {
    const L = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.floor(L / step));
    for (let i = 0; i < n; i++) { const t = (i + 0.5) / n; product(type, ax + (bx - ax) * t, y, az + (bz - az) * t, i * 7 + kk * 3 + Math.floor(i / 3), ry); }
  }
  // יחידת מדפים לאורך קיר (מ-a עד b), עומק 0.5, n מדפים; nrm — כיוון אל החנות
  function wallShelves(type, ax, az, bx, bz, nrm, levels = 4, step = 0.3, color = '#e9e4da', h = 2.4) {
    const L = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / L, uz = (bz - az) / L;
    const cx = (ax + bx) / 2 + nrm[0] * 0.25, cz = (az + bz) / 2 + nrm[1] * 0.25, ry = Math.atan2(-uz, ux);
    B.box(L, h, 0.06, cx - nrm[0] * 0.22, h / 2, cz - nrm[1] * 0.22, color, TK.wood, ry);
    for (let lv = 0; lv < levels; lv++) {
      const y = 0.3 + lv * (h - 0.4) / levels;
      B.box(L, 0.03, 0.5, cx, y, cz, color, TK.wood, ry);
      shelfRow(type, ax + nrm[0] * 0.28, az + nrm[1] * 0.28, bx + nrm[0] * 0.28, bz + nrm[1] * 0.28, y + 0.015, step, lv, Math.atan2(nrm[0], nrm[1]));
    }
    const minx = Math.min(ax, bx, ax + nrm[0] * 0.55, bx + nrm[0] * 0.55), maxx = Math.max(ax, bx, ax + nrm[0] * 0.55, bx + nrm[0] * 0.55);
    const minz = Math.min(az, bz, az + nrm[1] * 0.55, bz + nrm[1] * 0.55), maxz = Math.max(az, bz, az + nrm[1] * 0.55, bz + nrm[1] * 0.55);
    block(minx, minz, maxx, maxz);
  }
  // חלון ראווה: מה שמונח על הבמה, לפי סוג החנות
  function windowDisplay(s, wx0, wx1, z, sg) {
    const t = s.type, yb = 0.35, n = Math.max(1, Math.floor((wx1 - wx0) / 0.7));
    for (let i = 0; i < n; i++) {
      const x = wx0 + (i + 0.5) * (wx1 - wx0) / n;
      if (t === 'books') { for (let j = 0; j < 5; j++) product('books', x - 0.12 + j * 0.06, yb, z, i * 5 + j); B.box(0.18, 0.26, 0.02, x + 0.2, yb + 0.13, z, PAL[i % 12], TK.plain, 0.3); }
      else if (t === 'shoes') { box(x - 0.18, yb, z - 0.18, x + 0.18, yb + 0.3 + (i % 2) * 0.2, z + 0.18, '#ffffff', TK.marble); product('shoes', x, yb + 0.3 + (i % 2) * 0.2, z, i, sg > 0 ? Math.PI : 0); }
      else if (t === 'phones' || t === 'gadgets' || t === 'optics') { box(x - 0.15, yb, z - 0.15, x + 0.15, yb + 0.5 + (i % 2) * 0.3, z + 0.15, '#ffffff', TK.marble); product(t, x, yb + 0.52 + (i % 2) * 0.3, z, i); }
      else if (t === 'fishing') { B.rod([x - 0.2, yb, z], [x + 0.25, yb + 2.4, z + 0.1 * sg], 0.012, ['#1f2328', '#2f80c8', '#c8392b'][i % 3], TK.metal, 4); product('fishing', x + 0.1, yb, z - 0.1 * sg, i); }
      else if (t === 'flowers') flowerBucket(x, yb, z, i);
      else if (t === 'cellar') { for (let j = 0; j < 3; j++) product('cellar', x - 0.1 + j * 0.1, yb, z, i * 3 + j); B.box(0.3, 0.2, 0.2, x + 0.25, yb + 0.1, z, '#a0704a', TK.wood); }
      else if (t === 'pharmacy') { for (let j = 0; j < 3; j++) product('pharmacy', x - 0.15 + j * 0.15, yb, z, i + j); }
      else if (t === 'post') product('post', x, yb, z, i);
      else if (t === 'bank') { if (i % 2 === 0) { box(x - 0.25, yb, z - 0.05, x + 0.25, yb + 1.4, z + 0.05, '#1a4785', TK.paint); box(x - 0.2, yb + 0.9, z - 0.06 * sg, x + 0.2, yb + 1.25, z - 0.07 * sg, '#e8c25a', TK.glow); } }
      else if (t === 'barber') { if (i % 2 === 0) B.cyl(0.18, 0.5, x, yb + 0.25, z, '#ffffff', TK.chrome, 10); }
    }
  }
  function flowerBucket(x, y, z, k) {
    B.cyl(0.18, 0.32, x, y + 0.16, z, '#9aa3ab', TK.metal, 10, true, 0.22);
    const fc = ['#c8392b', '#f2c230', '#f39cb5', '#ffffff', '#8e5bb5', '#ee7d2d'][k % 6];
    for (let j = 0; j < 7; j++) {
      const a = j * 0.9 + k, r = 0.1 + (j % 3) * 0.04;
      const fx = x + Math.cos(a) * r, fz = z + Math.sin(a) * r, fy = y + 0.55 + (j % 3) * 0.08;
      B.rod([x, y + 0.3, z], [fx, fy, fz], 0.008, '#4f7d3a', TK.leaf, 3);
      B.box(0.09, 0.07, 0.09, fx, fy + 0.03, fz, k % 4 === 3 && j % 2 ? '#f2c230' : fc, TK.fabric, a);
    }
  }

  // ---------- הפנים של כל חנות ----------
  function interior(s, o) {
    const { x0, x1, xc, W, D, zz, sg, yawStreet, cx, cd } = o;
    const t = s.type;
    const zb = zz(D - 0.3);                 // קרוב לקיר האחורי
    const zf = zz(1.8), zbk = zz(D - 0.6);  // תחום לאורך הצדדים
    const sideL = [x0 + 0.3, zf, x0 + 0.3, zbk], sideR = [x1 - 0.3, zbk, x1 - 0.3, zf];
    if (t === 'books' || t === 'pharmacy' || t === 'shoes' || t === 'gadgets' || t === 'phones' || t === 'cellar' || t === 'fishing') {
      const step = { books: 0.085, pharmacy: 0.2, shoes: 0.36, gadgets: 0.4, phones: 0.26, cellar: 0.13, fishing: 0.42 }[t];
      const lv = t === 'cellar' ? 6 : t === 'books' ? 5 : 4;
      const col = t === 'cellar' ? '#6e4a2c' : t === 'pharmacy' ? '#f4f6f6' : t === 'books' ? '#8a5a35' : '#e9e4da';
      wallShelves(t, sideL[0], sideL[1], sideL[2], sideL[3], [1, 0], lv, step, col);
      wallShelves(t, sideR[0], sideR[1], sideR[2], sideR[3], [-1, 0], lv, step, col);
      // הקיר האחורי — מאחורי הדלפק: מדף גבוה (חוץ מבחנות הדיג — חכות על הקיר)
      if (t === 'fishing') {
        for (let i = 0; i < 14; i++) { const x = x0 + 1.0 + i * (W - 2) / 13; B.rod([x, 0.1, zb - sg * 0.15], [x + 0.05, 3.2, zb], 0.014, ['#1f2328', '#2f80c8', '#c8392b', '#16a085', '#e9e4da'][i % 5], TK.metal, 4); B.cyl(0.05, 0.05, x, 0.9, zb - sg * 0.2, '#9aa3ab', TK.chrome, 8); }
      } else wallShelves(t, x0 + 1.0, zb, x1 - 1.0, zb, [0, -sg], lv, step, col, 2.6);
      // שולחן תצוגה באמצע
      const tz = zz(D * 0.45);
      if (t === 'cellar') {
        for (const dx of [-1.6, 0, 1.6]) { B.cyl(0.45, 0.9, xc - W * 0.15 + dx, 0.45, tz, '#8a5a35', TK.wood, 14); B.cyl(0.47, 0.06, xc - W * 0.15 + dx, 0.3, tz, '#3a3f45', TK.metal, 14); B.cyl(0.47, 0.06, xc - W * 0.15 + dx, 0.62, tz, '#3a3f45', TK.metal, 14); }
        block(xc - W * 0.15 - 2.2, tz - 0.5, xc - W * 0.15 + 2.2, tz + 0.5);
        box(xc + W * 0.33 - 0.4, 0, tz - 0.3, xc + W * 0.33 + 0.4, 0.5, tz + 0.3, '#a0704a', TK.wood); block(xc + W * 0.33 - 0.4, tz - 0.3, xc + W * 0.33 + 0.4, tz + 0.3); // סל מתנה
      } else {
        const tw = 1.6, td = 0.9, tx = xc - W * 0.12;
        box(tx - tw, 0, tz - td, tx + tw, 0.85, tz + td, t === 'phones' ? '#f4f4f4' : '#e9e4da', t === 'phones' ? TK.marble : TK.wood);
        block(tx - tw, tz - td, tx + tw, tz + td);
        const n = t === 'books' ? 14 : 8;
        for (let i = 0; i < n; i++) {
          const px = tx - tw + 0.3 + (i % (n / 2)) * (2 * tw - 0.6) / (n / 2 - 1), pz = tz + (i < n / 2 ? -td / 2 : td / 2);
          if (t === 'books') B.box(0.18, 0.04 + (i % 3) * 0.03, 0.26, px, 0.87 + (i % 3) * 0.015, pz, PAL[i % 12], TK.plain, 0.1 * (i % 3));
          else product(t, px, 0.85, pz, i);
        }
      }
      if (t === 'shoes') { // ספסלי מדידה (060: ‏2 ספסלי ניסיון #3f4a8a)
        const bxs = xc - W * 0.17, bzs = zz(D * 0.72);
        box(bxs - 0.9, 0.0, bzs - 0.25, bxs + 0.9, 0.45, bzs + 0.25, '#3f4a8a', TK.fabric);
        block(bxs - 0.9, bzs - 0.25, bxs + 0.9, bzs + 0.25);
        spots.push({ kind: 'sit', x: bxs, z: bzs, yaw: yawStreet + Math.PI, tag: 'shop-' + s.id });
      }
    } else if (t === 'optics') {
      // קירות משקפיים: לוחות לבנים עם עשרות מסגרות, מראות
      for (const [ax, nx] of [[x0 + 0.25, 1], [x1 - 0.25, -1]]) {
        const z0 = Math.min(zf, zbk), z1 = Math.max(zf, zbk);
        box(ax - 0.05, 0.9, z0, ax + 0.05, 2.6, z1, '#ffffff', TK.marble);
        for (let y = 1.1; y < 2.5; y += 0.24) for (let z = z0 + 0.2; z < z1 - 0.1; z += 0.3) product('optics', ax + nx * 0.07, y, z, Math.round(y * 9 + z * 3), nx > 0 ? Math.PI / 2 : -Math.PI / 2);
        box(ax - 0.25 * nx, 0, z0, ax + 0.05 * nx, 0.9, z1, '#e9e4da', TK.wood);
        block(Math.min(ax, ax + nx * 0.3), z0, Math.max(ax, ax + nx * 0.3), z1);
      }
      const tz = zz(D * 0.45);
      box(xc - 1.4, 0, tz - 0.5, xc + 1.4, 0.95, tz + 0.5, '#ffffff', TK.marble);
      gbox(xc - 1.4, 0.95, tz - 0.5, xc + 1.4, 1.25, tz + 0.5);
      for (let i = 0; i < 8; i++) product('optics', xc - 1.1 + i * 0.32, 1.0, tz, i);
      block(xc - 1.4, tz - 0.5, xc + 1.4, tz + 0.5);
      box(xc - 0.4, 1.3, zb - sg * 0.02, xc + 0.4, 2.3, zb - sg * 0.04, '#cfe3f2', TK.chrome);  // מראה
    } else if (t === 'post') {
      // קיר תאי דואר (מתכת), ערימות חבילות, דלפק עם משקל
      const z0 = Math.min(zf, zbk), z1 = Math.max(zf, zbk);
      box(x0 + 0.2, 0, z0, x0 + 0.5, 2.6, z1, '#b9c0c7', TK.metal);
      for (let y = 0.3; y < 2.5; y += 0.32) for (let z = z0 + 0.15; z < z1 - 0.1; z += 0.4) box(x0 + 0.5, y, z, x0 + 0.52, y + 0.26, z + 0.34, '#8f98a1', TK.chrome);
      block(x0 + 0.2, z0, x0 + 0.55, z1);
      wallShelves('post', x1 - 0.3, zbk, x1 - 0.3, zf, [-1, 0], 4, 0.4, '#e9e4da');
      for (let i = 0; i < 6; i++) product('post', xc - 1.6 + (i % 3) * 0.45, (i < 3 ? 0 : 0.3), zz(D * 0.45), i);
      block(xc - 1.9, zz(D * 0.45) - 0.3, xc - 0.6, zz(D * 0.45) + 0.3);
      spots.push({ kind: 'queue', x: cx, z: zz(cd - 1.5), yaw: yawStreet + Math.PI, tag: 'shop-' + s.id });
    } else if (t === 'bank') {
      // דלפק כחול ארוך עם 3 עמדות וזכוכית, 2 שורות כיסאות, 2 כספומטים
      const z = zz(cd);
      box(x0 + 1, 0, z - 0.45, x1 - 1, 1.1, z + 0.45, '#1a4785', TK.paint);
      box(x0 + 1, 1.1, z - 0.5, x1 - 1, 1.15, z + 0.5, '#f4f1e8', TK.marble);
      gbox(x0 + 1, 1.15, z - 0.03, x1 - 1, 2.1, z + 0.03);
      for (let i = 0; i < 3; i++) { const tx = x0 + 2.4 + i * (W - 4.8) / 2; box(tx - 0.25, 1.15, z - 0.1, tx + 0.25, 1.45, z, C.black, TK.screen); spots.push({ kind: 'worker', x: tx, z: zz(cd + 1.0), yaw: yawStreet, tag: 'shop-' + s.id }); }
      block(x0 + 1, z - 0.45, x1 - 1, z + 0.45);
      s.counter = { x: xc, z: zz(cd - 1.25) };
      for (const d of [D * 0.38, D * 0.25]) for (let i = 0; i < 4; i++) {
        const sx = xc + 0.9 + i * 1.0, sz = zz(d);
        box(sx - 0.25, 0.42, sz - 0.25, sx + 0.25, 0.47, sz + 0.25, '#2c3440', TK.fabric);
        box(sx - 0.25, 0.47, sz + sg * 0.22 - 0.03, sx + 0.25, 0.9, sz + sg * 0.22 + 0.03, '#2c3440', TK.fabric);
        box(sx - 0.03, 0, sz - 0.03, sx + 0.03, 0.42, sz + 0.03, C.dark, TK.metal);
        if (i % 2 === 0) spots.push({ kind: 'sit', x: sx, z: sz, yaw: yawStreet + Math.PI, tag: 'shop-' + s.id });
      }
      block(xc + 0.6, Math.min(zz(D * 0.38), zz(D * 0.25)) - 0.3, xc + 4.2, Math.max(zz(D * 0.38), zz(D * 0.25)) + 0.3);
      for (const ax of [x0 + 0.6, x0 + 1.5]) {
        box(ax - 0.4, 0, zz(2.6) - 0.35, ax + 0.4, 1.8, zz(2.6) + 0.35, '#3a3f45', TK.metal);
        box(ax - 0.25, 1.1, zz(2.6) - sg * 0.36, ax + 0.25, 1.45, zz(2.6) - sg * 0.37, '#2fbf71', TK.glow);
      }
      block(x0 + 0.2, zz(2.6) - 0.35, x0 + 1.9, zz(2.6) + 0.35);
    } else if (t === 'flowers') {
      // 4×4 עציצים ודליים (060), מקרר פרחים עם דלת זכוכית בקיר
      for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) {
        const fx = x0 + 1.4 + i * 1.1, fz = zz(2.6 + j * 2.6);
        box(fx - 0.45, 0, fz - 0.45, fx + 0.45, 0.4, fz + 0.45, '#8a6e52', TK.wood);
        flowerBucket(fx, 0.4, fz, i * 3 + j);
      }
      block(x0 + 0.9, Math.min(zz(2.1), zz(8.3)), x0 + 4.1, Math.max(zz(2.1), zz(8.3)));
      const fz0 = Math.min(zf, zbk), fz1 = Math.max(zf, zbk);
      box(x1 - 1.0, 0, fz0, x1 - 0.25, 2.3, fz1, '#e9eef0', TK.metal);
      gbox(x1 - 1.02, 0.2, fz0 + 0.1, x1 - 1.0, 2.1, fz1 - 0.1);
      for (let z = fz0 + 0.4; z < fz1 - 0.3; z += 0.7) for (const y of [0.25, 1.15]) flowerBucket(x1 - 0.6, y, z, Math.round(z * 3 + y * 5));
      box(x1 - 1.0, 0, fz0, x1 - 0.25, 0.1, fz1, '#c8e6f5', TK.glow);
      block(x1 - 1.05, fz0, x1 - 0.2, fz1);
    } else if (t === 'barber') {
      // 3 כיסאות ספר מול מראות, כיורים, ספסל המתנה, עמוד ספר
      const zw = zz(D - 0.4);
      for (let i = 0; i < 3; i++) {
        const bx = x0 + 2.2 + i * (W - 4.4) / 2, bz = zz(D - 2.0);
        box(bx - 0.6, 1.0, zw - 0.02, bx + 0.6, 2.2, zw + 0.02, '#cfe3f2', TK.chrome);       // מראה
        box(bx - 0.5, 0.8, zw - sg * 0.3, bx + 0.5, 0.88, zw - sg * 0.02, '#f4f1e8', TK.marble); // מדף
        B.cyl(0.25, 0.05, bx, 0.02, bz, '#9aa3ab', TK.chrome, 12);
        B.cyl(0.07, 0.45, bx, 0.25, bz, '#9aa3ab', TK.chrome, 8);
        box(bx - 0.3, 0.48, bz - 0.3, bx + 0.3, 0.6, bz + 0.3, '#1d1d1f', TK.fabric);
        box(bx - 0.3, 0.6, bz + sg * 0.27 - 0.05, bx + 0.3, 1.25, bz + sg * 0.27 + 0.05, '#1d1d1f', TK.fabric);
        block(bx - 0.4, bz - 0.4, bx + 0.4, bz + 0.4);
        spots.push({ kind: 'worker', x: bx + 0.6, z: bz - sg * 0.2, yaw: -Math.PI / 2, tag: 'shop-' + s.id });
        spots.push({ kind: 'sit', x: bx, z: bz, yaw: yawStreet + Math.PI, tag: 'barber-chair' });
      }
      box(x1 - 0.5, 0, zz(1.6), x1 - 0.3, 2.2, zz(1.6) + 0.01, '#e8473e', TK.glow); // עמוד ספר (מבפנים)
      bench(x0 + 1.2, zz(D * 0.45), 2.4, false, [1], 'shop-' + s.id);
      // אין דלפק רגיל — הקופה ליד הכניסה
      const rx = x1 - 1.6;
      box(rx - 0.8, 0, zz(3.4) - 0.35, rx + 0.8, 1.0, zz(3.4) + 0.35, C.counter, TK.marble);
      box(rx - 0.2, 1.0, zz(3.4) - 0.1, rx + 0.2, 1.3, zz(3.4), C.black, TK.screen);
      block(rx - 0.8, zz(3.4) - 0.35, rx + 0.8, zz(3.4) + 0.35);
      s.counter = { x: rx - 1.6, z: zz(3.4) };
    }
  }

  mark('shops');
  // ================= מתחם המזון =================
  {
    const { x0, x1, z0, z1 } = FOOD, H2 = 7.4;
    ceilGrid(x0, z0, x1, z1, H2, C.ceil, TK.plaster, 4);
    for (let x = -10; x < 10 - 1e-3; x += 4) for (let z = 42; z < 54 - 1e-3; z += 4) B.quad([x, H2 - 0.05, z], [x + 4, H2 - 0.05, z], [x + 4, H2 - 0.05, z + 4], [x, H2 - 0.05, z + 4], [0, -1, 0], '#ffffff', TK.skylight);
    wall2(x0, 52, x0, z1, H2, C.wallWarm); wall2(x1, 52, x1, z1, H2, C.wallWarm);
    wallGrid(x0, z1, x1, z1, 0, H2, C.wallWarm, TK.plaster, [0, 0, -1], 3);
    wallSeg(x0, z1 - 0.1, x1, z1 - 0.1, 0.3);
    // הקירות שבין החנויות לבין המתחם (x=±14, ‏z ‏38–52) — מצד המתחם עד 7.4 מ'
    for (const s of [-1, 1]) wallGrid(s * 14, 38, s * 14, 52, WING_H, H2, C.wall, TK.plaster, [-s, 0, 0], 3);
    sign('foodcourt', 0, 6.7, z0 + 0.25, 10, 1.1, 'n', 1.2);
    for (const f of P.foods) {
      const fx = f.x, w = 7.6;
      // דוכן: דלפק, ויטרינה, קיר אחורי עם שלט ותפריט מחירים
      box(fx - w / 2, 0, 56.0, fx + w / 2, 1.05, 56.9, '#f4f1e8', TK.marble);
      box(fx - w / 2 - 0.05, 1.05, 55.95, fx + w / 2 + 0.05, 1.1, 56.95, ({ table: '#7b1e2e', cafe: '#5a3a24', icecream: '#d4567f' })[f.id], TK.paint);
      block(fx - w / 2, 56.0, fx + w / 2, 56.9);
      box(fx - w / 2, 3.2, 57.0, fx + w / 2, 4.4, 57.6, '#20252b', TK.paint);
      sign('food-' + f.id, fx, 3.8, 56.98, w - 0.6, 1.0, 'n', 1.3);
      sign('menu-' + f.id, fx, 2.3, 59.84, 4.6, 1.15, 'n', 1.2);
      for (const dx of [-w / 2 + 0.05, w / 2 - 0.05]) box(fx + dx - 0.05, 0, 56, fx + dx + 0.05, 4.4, 59.9, '#d8d2c6', TK.plaster);
      spots.push({ kind: 'worker', x: fx - 1.2, z: 57.8, yaw: 0, tag: 'food-' + f.id });
      spots.push({ kind: 'queue', x: fx + 0.6, z: 55.0, yaw: Math.PI, tag: 'food-' + f.id });
      // תצוגה לפי הדוכן
      if (f.id === 'icecream') { gbox(fx - 2.6, 1.1, 56.1, fx + 2.6, 1.45, 56.8); for (let i = 0; i < 8; i++) box(fx - 2.4 + i * 0.6, 1.08, 56.25, fx - 1.95 + i * 0.6, 1.16, 56.65, ['#f4c7a0', '#8f1e30', '#f6eef0', '#7fb33d', '#f2c230', '#5d3a1a', '#f39cb5', '#ffffff'][i], TK.plain); }
      else if (f.id === 'cafe') { box(fx + 1.0, 1.1, 58.9, fx + 2.6, 1.9, 59.6, '#3a3f45', TK.chrome); for (let i = 0; i < 5; i++) B.cyl(0.13, 0.08, fx - 2.4 + i * 0.4, 1.14, 56.45, '#d9a441', TK.plain, 10); }
      else { for (let i = 0; i < 4; i++) { box(fx - 2.6 + i * 0.9, 1.1, 56.2, fx - 2.0 + i * 0.9, 1.14, 56.7, '#9aa3ab', TK.chrome); B.cyl(0.18, 0.05, fx - 2.3 + i * 0.9, 1.17, 56.45, ['#c8653a', '#e0a43a', '#b5652a', '#e07a9a'][i], TK.plain, 10); } }
      for (const dx of [-w / 4, w / 4]) { box(fx + dx - 0.5, 4.36, 57.8, fx + dx + 0.5, 4.4, 58.8, '#fff6e6', TK.lamp); lamp(fx + dx, 56, 6, 1.2); }
    }
    // שולחנות (C2SEAT inside: 6 שולחנות; כאן 3×3), משפחות עם ילדים
    let k = 0;
    for (const z of [42, 46.5, 51]) for (const x of [-8.5, 0, 8.5]) { table4(x, z, 'food', k % 2 === 0 ? 3 : -1); k++; }
    for (const x of [-8, 0, 8]) for (const z of [43, 50]) pendant(x, z, H2, 4.6, 0.4, 1.0, 7);
  }

  mark('food');
  // ================= כלבו השדרה (מערב) =================
  {
    const { x0, x1, z0, z1 } = DEPT;
    floorGrid(x0, z0, x1, z1, 0, '#ebe5d8', TK.tile, 2.5);               // #ebe5d8 (060)
    ceilGrid(x0, z0, x1, z1, WING_H, C.ceil, TK.plaster, 4);
    wall2(x0, z0, x1, z0, WING_H, C.wall); wall2(x0, z1, x1, z1, WING_H, C.wall); wall2(x0, z0, x0, z1, WING_H, C.wall);
    // הקיר המזרחי (מול הרחוב): זכוכית ראווה עם דלת הזזה רחבה
    wall2(x1, z0, x1, STREET.z0, WING_H, C.wall); wall2(x1, STREET.z1, x1, z1, WING_H, C.wall);
    storefrontZ(STREET.z0, STREET.z1, x1, 4.4, 32, 3.2, 'dept');
    box(x1 - 0.2, 4.55, STREET.z0, x1 + 0.2, RE, STREET.z1, '#2c0a3c', TK.paint);
    sign('dept', x1 + 0.22, 6.4, 32, 10, 2.2, 'e', 1.3);
    for (let x = x0 + 3; x < x1 - 1; x += 5) for (let z = z0 + 3; z < z1 - 1; z += 5) { box(x - 0.7, WING_H - 0.04, z - 0.7, x + 0.7, WING_H - 0.01, z + 0.7, '#fff6e6', TK.lamp); lamp(x, z, 6, 1.05); }
    // שלטי מחלקות
    sign('dept-wear', -61, 4.6, 8.2, 6, 0.9, 's', 1.0);
    sign('dept-home', -54, 4.6, 54.0, 5, 0.9, 'n', 1.0);
    // מחלקת הביגוד: 4×3 מתלים עגולים לפי 4 פלטות צבע (060: כחולים, אדומים, ירוקים, לבנים/אפורים)
    const PALS = [['#1f4e8c', '#2f80c8', '#5dade2'], ['#8e1b1b', '#c0392b', '#e57373'], ['#1e6b3a', '#3aa55d', '#7fb33d'], ['#f4f1e8', '#d5d8dc', '#aab7b8']];
    for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) {
      const rx = x0 + 4 + i * 4.6, rz = z0 + 6 + j * 5.2, pal = PALS[i];
      B.cyl(0.05, 1.5, rx, 0.75, rz, C.chrome, TK.chrome, 6);
      B.cyl(0.6, 0.03, rx, 1.48, rz, C.chrome, TK.chrome, 16, false);
      for (let h2 = 0; h2 < 14; h2++) { const a = h2 / 14 * Math.PI * 2; B.box(0.42, 0.75, 0.05, rx + Math.cos(a) * 0.58, 1.08, rz + Math.sin(a) * 0.58, pal[h2 % 3], TK.fabric, -a + Math.PI / 2); }
      B.cyl(0.3, 0.03, rx, 0.02, rz, C.dark, TK.metal, 10);
      block(rx - 0.75, rz - 0.75, rx + 0.75, rz + 0.75);
    }
    // 4 מתלי מוט (060 crail): חולצות ומכנסיים
    const RAILS = [['#1f2a44', '#8dbfe8'], ['#ffffff', '#f2f2ee'], ['#1f2328', '#7a7f87'], ['#6b4a2e', '#b9864f']];
    RAILS.forEach((pc, i) => {
      const rz = z0 + 23 + i * 2.2, ra = x0 + 3, rb = x0 + 14;
      for (const x of [ra, rb]) B.cyl(0.03, 1.7, x, 0.85, rz, C.chrome, TK.chrome, 6);
      B.rod([ra, 1.7, rz], [rb, 1.7, rz], 0.02, C.chrome, TK.chrome, 6);
      for (let x = ra + 0.3; x < rb - 0.2; x += 0.22) B.box(0.05, 0.8, 0.45, x, 1.25, rz, pc[Math.floor(x * 4.5) % 2], TK.fabric);
      block(ra, rz - 0.3, rb, rz + 0.3);
    });
    // קיר חולצות מקופלות לאורך הקיר המערבי
    wallShelves('default', x0 + 0.3, z0 + 20, x0 + 0.3, z0 + 34, [1, 0], 4, 0.4, '#e9e4da');
    // בובות תצוגה (חליפה וכובע, גברים) בחלון הראווה
    for (const mz of [STREET.z0 + 1.6, STREET.z1 - 1.6]) {
      const mx = x1 - 1.2;
      box(mx - 0.4, 0, mz - 0.4, mx + 0.4, 0.15, mz + 0.4, '#f4f1e8', TK.marble);
      B.cyl(0.03, 0.9, mx, 0.6, mz, C.chrome, TK.chrome, 6);
      box(mx - 0.2, 0.95, mz - 0.13, mx + 0.2, 1.6, mz + 0.13, mz < 32 ? '#1f2a44' : '#2b2f36', TK.fabric);   // ז'קט
      box(mx - 0.07, 1.25, mz - 0.135, mx + 0.07, 1.58, mz - 0.13, '#ffffff', TK.fabric);
      box(mx - 0.22, 1.5, mz - 0.14, mx + 0.22, 1.62, mz + 0.14, mz < 32 ? '#1f2a44' : '#2b2f36', TK.fabric);
      B.cyl(0.11, 0.24, mx, 1.76, mz, '#e9e4da', TK.plaster, 10);
      B.cyl(0.18, 0.02, mx, 1.9, mz, '#1f2328', TK.fabric, 12); B.cyl(0.11, 0.14, mx, 1.97, mz, '#1f2328', TK.fabric, 12); // כובע
      block(mx - 0.45, mz - 0.45, mx + 0.45, mz + 0.45);
    }
    // מחלקת הבית: 4 גונדולות (צלחות, סירים, ספלים, כוסות)
    const HOME = [['צלחות', 'סירים'], ['ספלים', 'כוסות'], ['צלחות', 'ספלים'], ['סירים', 'כוסות']];
    HOME.forEach((pair, i) => {
      const gz = z0 + 34 + i * 3.6, ga = x0 + 5, gb = x0 + 17;
      box(ga, 0, gz - 0.1, gb, 1.75, gz + 0.1, '#e9e4da', TK.wood);                 // גב הגונדולה
      box(ga, 0, gz - 0.45, gb, 0.12, gz + 0.45, '#d8d2c6', TK.wood);
      block(ga, gz - 0.45, gb, gz + 0.45);
      for (const [side, kind] of [[-1, pair[0]], [1, pair[1]]]) for (const y of [0.45, 0.95, 1.45]) {
        const z = gz + side * 0.3;
        box(ga, y - 0.03, Math.min(z, gz + side * 0.45), gb, y, Math.max(z, gz + side * 0.1), '#e9e4da', TK.wood);
        for (let x = ga + 0.3; x < gb - 0.2; x += 0.55) {
          if (kind === 'צלחות') B.cyl(0.14, 0.09, x, y + 0.045, z, Math.floor(x * 2) % 2 ? '#fdfefe' : '#eaeded', TK.marble, 10);
          else if (kind === 'סירים') { B.cyl(0.14, 0.13, x, y + 0.065, z, Math.floor(x) % 2 ? '#95a5a6' : '#7f8c8d', TK.chrome, 8, false); B.cyl(0.15, 0.02, x, y + 0.14, z, '#2b2f36', TK.metal, 8); }
          else if (kind === 'ספלים') { for (const dx of [-0.12, 0.12]) B.cyl(0.05, 0.09, x + dx, y + 0.045, z, ['#c0392b', '#2980b9', '#f1c40f'][Math.floor((x + dx) * 5) % 3], TK.marble, 6); }
          else { for (const dx of [-0.12, 0.12]) B.cyl(0.04, 0.13, x + dx, y + 0.065, z, '#d6eaf8', TK.chrome, 6); }
        }
      }
    });
    // 3 תאי מדידה (060: קיר חום #8c6d4f, וילון #b0466b → כאן וילון כחול)
    for (let k = 0; k < 3; k++) {
      const fz = z0 + 0.4 + k * 2.2, fx0 = x1 - 7.6, fx1 = x1 - 5.4;
      wall2(fx0, fz, fx0, fz + 2.0, 2.4, '#8c6d4f', TK.wood, 0.1);
      wall2(fx1, fz, fx1, fz + 2.0, 2.4, '#8c6d4f', TK.wood, 0.1);
      if (k === 2) wall2(fx0, fz + 2.0, fx1, fz + 2.0, 2.4, '#8c6d4f', TK.wood, 0.1);
      box(fx0, 0.1, fz, fx1, 2.3, fz + 0.04, '#2f4f7a', TK.fabric);
      block(fx0, fz, fx1, fz + 2.0);
    }
    sign('fitting', x1 - 6.5, 2.75, z0 + 0.35 + 0.02, 2.2, 0.4, 's', 0.9);
    // 2 קופות (060 till): ביגוד והבית — ליד הכניסה
    for (const [kz, id] of [[22.5, 'clothes'], [41.5, 'home']]) {
      const kx = x1 - 4.2;
      box(kx - 1.6, 0, kz - 0.5, kx + 1.6, 1.0, kz + 0.5, C.counter, TK.marble);
      box(kx - 1.65, 1.0, kz - 0.55, kx + 1.65, 1.05, kz + 0.55, '#2c0a3c', TK.paint);
      box(kx - 0.25, 1.05, kz - 0.1, kx + 0.25, 1.4, kz, C.black, TK.screen);
      block(kx - 1.6, kz - 0.5, kx + 1.6, kz + 0.5);
      spots.push({ kind: 'worker', x: kx, z: kz + (id === 'clothes' ? -1.0 : 1.0), yaw: id === 'clothes' ? Math.PI : 0, tag: 'dept-' + id });
      spots.push({ kind: 'queue', x: kx + 0.4, z: kz + (id === 'clothes' ? 1.3 : -1.3), yaw: id === 'clothes' ? 0 : Math.PI, tag: 'dept-' + id });
      sign(id === 'clothes' ? 'till-clothes' : 'till-home', kx, 2.9, kz, 2.6, 0.55, id === 'clothes' ? 's' : 'n', 1.0);
      box(kx - 0.02, 3.2, kz - 0.02, kx + 0.02, WING_H, kz + 0.02, C.dark, TK.metal);
    }
    // שולחנות חולצות מקופלות (לפי צבעים) בין הכניסה למתלים, וקיר תיקים וכובעים לאורך הקיר המזרחי
    const FOLD = ['#1f2a44', '#8dbfe8', '#ffffff', '#2f6fd0', '#7a7f87', '#c8392b', '#2e8b57', '#d9c9a3', '#1f2328', '#6b4a2e'];
    for (const [k, tz] of [26.5, 30.5, 34.5, 38.5].entries()) {
      const tx = -56.5;
      box(tx - 0.8, 0, tz - 0.45, tx + 0.8, 0.78, tz + 0.45, '#c9a678', TK.wood);
      block(tx - 0.8, tz - 0.45, tx + 0.8, tz + 0.45);
      for (let i = 0; i < 10; i++) {
        const sx = tx - 0.6 + (i % 5) * 0.3, sz = tz + (i < 5 ? -0.2 : 0.2), h = 0.12 + ((i * 7 + k) % 4) * 0.04;
        B.box(0.26, h, 0.3, sx, 0.78 + h / 2, sz, FOLD[(i + k * 3) % FOLD.length], TK.fabric, 0, { bottom: 1 });
      }
    }
    wallShelves('gadgets', x1 - 0.3, z0 + 2, x1 - 0.3, z0 + 13, [-1, 0], 4, 0.42, '#e9e4da');
    sign('dept-bags', x1 - 0.32, 3.0, z0 + 7.5, 3.4, 0.6, 'w', 1.0);
    // קונים במחלקות
    spots.push({ kind: 'stand', x: x0 + 6.3, z: z0 + 8.6, yaw: -0.6, tag: 'dept' }, { kind: 'stand', x: x0 + 12, z: z0 + 13.6, yaw: 0.8, tag: 'dept' });
    spots.push({ kind: 'stand', x: x0 + 9, z: z0 + 35.8, yaw: 0, tag: 'dept' }, { kind: 'kid', x: x0 + 7, z: z0 + 9.2, yaw: -0.2, tag: 'dept' });
  }

  mark('dept');
  // ================= שיבולת (מזרח) =================
  {
    const { x0, x1, z0, z1 } = SUPER;
    floorGrid(x0, z0, x1, z1, 0, '#f1ece2', TK.tile, 2.5);               // #f1ece2 (060)
    ceilGrid(x0, z0, x1, z1, WING_H, C.ceil, TK.plaster, 4);
    wall2(x0, z0, x1, z0, WING_H, C.wall); wall2(x0, z1, x1, z1, WING_H, C.wall); wall2(x1, z0, x1, z1, WING_H, C.wall);
    wall2(x0, z0, x0, STREET.z0, WING_H, C.wall); wall2(x0, STREET.z1, x0, z1, WING_H, C.wall);
    storefrontZ(STREET.z0, STREET.z1, x0, 4.4, 32, 3.2, 'super');
    box(x0 - 0.2, 4.55, STREET.z0, x0 + 0.2, RE, STREET.z1, '#0f3a14', TK.paint);
    sign('super', x0 - 0.22, 6.4, 32, 10, 2.2, 'w', 1.3);
    for (let x = x0 + 3; x < x1 - 1; x += 4.5) for (let z = z0 + 2.5; z < z1 - 1; z += 4.4) { box(x - 1.2, WING_H - 0.04, z - 0.2, x + 1.2, WING_H - 0.01, z + 0.2, '#f8fbff', TK.lamp); lamp(x, z, 5.5, 1.1); }
    // 9 שורות מדפים (מאפים … נייר), כל אחת עם 4 מוצרים מטבלת PRD — שני צדדים, 5 מדפים
    const ax0 = 57, ax1 = 71;
    SUPER_SHOP.aisles.forEach((name, i) => {
      const gz = 9.6 + i * 3.25;
      box(ax0, 0, gz - 0.08, ax1, 1.95, gz + 0.08, '#eef0f2', TK.metal);              // גב
      box(ax0, 0, gz - 0.45, ax1, 0.1, gz + 0.45, '#d5d8dc', TK.metal);               // בסיס
      for (const ex of [ax0, ax1]) box(ex - 0.03, 0, gz - 0.45, ex + 0.03, 1.95, gz + 0.45, '#d5d8dc', TK.metal);
      block(ax0, gz - 0.45, ax1, gz + 0.45);
      const prods = PRD[name] || [];
      for (const side of [-1, 1]) for (let lv = 0; lv < 4; lv++) {
        const y = 0.1 + lv * 0.45, z = gz + side * 0.27;
        if (lv) box(ax0, y - 0.025, gz + side * 0.08, ax1, y, gz + side * 0.45, '#d5d8dc', TK.metal);
        let x = ax0 + 0.15, k = 0;
        while (x < ax1 - 0.15) {
          const pr = prods[(Math.floor((x - ax0) / 3.5) + lv + (side > 0 ? 2 : 0)) % Math.max(1, prods.length)] || ['#ccc', 'box'];
          const w = superItem(pr, x, y, z, side, k++);
          x += w;
        }
      }
      // שלט מעבר (תלוי)
      sign('aisle-' + i, ax0 - 0.05, 3.0, gz, 2.2, 0.6, 'w', 1.0);
      sign('aisle-' + i, ax1 + 0.05, 3.0, gz, 2.2, 0.6, 'e', 1.0);
      box(ax0 - 0.04, 3.32, gz - 0.02, ax0 - 0.02, WING_H, gz + 0.02, C.dark, TK.metal);
    });
    // 3 שורות קצרות (ממתקים, תבלינים ושמן, ממרחים)
    SUPER_SHOP.short.forEach((name, i) => {
      const gz = 40.2 + i * 3.2, a = 63, b = 71;
      box(a, 0, gz - 0.08, b, 1.4, gz + 0.08, '#eef0f2', TK.metal);
      box(a, 0, gz - 0.4, b, 0.1, gz + 0.4, '#d5d8dc', TK.metal);
      block(a, gz - 0.4, b, gz + 0.4);
      const prods = PRD[name] || [];
      for (const side of [-1, 1]) for (let lv = 0; lv < 3; lv++) {
        const y = 0.1 + lv * 0.42, z = gz + side * 0.25;
        if (lv) box(a, y - 0.025, gz + side * 0.08, b, y, gz + side * 0.4, '#d5d8dc', TK.metal);
        let x = a + 0.15, k = 0;
        while (x < b - 0.15) { x += superItem(prods[(k + lv) % Math.max(1, prods.length)] || ['#ccc', 'box'], x, y, z, side, k); k++; }
      }
      sign('short-' + i, a - 0.05, 2.4, gz, 2.2, 0.55, 'w', 1.0);
    });
    // מקררים: קיר צפוני (חלב, גבינות, יוגורט, מיצים) וקיר מזרחי (חלב, ביצים) — מוארים, עם דלתות זכוכית
    const fridge = (ax, az, bx, bz, nx, nz, list) => {
      fridgeRy = Math.atan2(nx, nz);
      const L = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / L, uz = (bz - az) / L;
      const minx = Math.min(ax, bx, ax + nx * 0.8, bx + nx * 0.8), maxx = Math.max(ax, bx, ax + nx * 0.8, bx + nx * 0.8);
      const minz = Math.min(az, bz, az + nz * 0.8, bz + nz * 0.8), maxz = Math.max(az, bz, az + nz * 0.8, bz + nz * 0.8);
      box(minx, 0, minz, maxx, 2.3, maxz, '#e9eef0', TK.metal);
      box(minx, 2.3, minz, maxx, 2.7, maxz, '#2f80c8', TK.paint);
      block(minx, minz, maxx, maxz);
      for (let i = 0; i < list.length; i++) {
        const t0 = i / list.length, t1 = (i + 1) / list.length, prods = PRD[list[i]] || [['#fff', 'carton']];
        for (let lv = 0; lv < 4; lv++) {
          const y = 0.2 + lv * 0.5;
          for (let t = t0 + 0.012; t < t1 - 0.01; t += 0.16 / L) {
            const x = ax + (bx - ax) * t + nx * 0.81, z = az + (bz - az) * t + nz * 0.81;
            superItem(prods[Math.floor(t * 40) % prods.length], x - (Math.abs(nz) > 0.5 ? 0.12 : 0), y, z - (Math.abs(nx) > 0.5 ? 0.12 : 0), 0, Math.floor(t * 97), true);
          }
        }
        const mx = ax + (bx - ax) * (t0 + t1) / 2 + nx * 0.82, mz = az + (bz - az) * (t0 + t1) / 2 + nz * 0.82;
        signs.push({ cell: 'fr-' + list[i], x: mx, y: 2.5, z: mz, w: Math.min(3, L / list.length - 0.4), h: 0.36, face: nx > 0 ? 'e' : nx < 0 ? 'w' : nz > 0 ? 's' : 'n', glow: 1.1 });
      }
      // דלתות הזכוכית ופס אור
      const gx0 = Math.min(ax + nx * 0.82, bx + nx * 0.82), gx1 = Math.max(ax + nx * 0.82, bx + nx * 0.82), gz0 = Math.min(az + nz * 0.82, bz + nz * 0.82), gz1 = Math.max(az + nz * 0.82, bz + nz * 0.82);
      gbox(gx0 - Math.abs(nx) * 0.01, 0.1, gz0 - Math.abs(nz) * 0.01, gx1 + Math.abs(nx) * 0.01 + Math.abs(nz) * 0.0, 2.25, gz1 + Math.abs(nz) * 0.01);
      for (let t = 0; t <= 1.001; t += 1 / Math.round(L / 1.2)) { const x = ax + (bx - ax) * t + nx * 0.83, z = az + (bz - az) * t + nz * 0.83; box(x - 0.03 - Math.abs(nz) * 0.0, 0.1, z - 0.03, x + 0.03, 2.25, z + 0.03, '#b9c0c7', TK.chrome); }
      box(gx0, 2.22, gz0, gx1 + 0.001, 2.26, gz1 + 0.001, '#f8fbff', TK.glow);
      void ux; void uz;
    };
    fridge(56, z0 + 0.05, 72.4, z0 + 0.05, 0, 1, SUPER_SHOP.fridges.slice(0, 4));
    fridge(x1 - 0.05, z0 + 2, x1 - 0.05, 30, -1, 0, ['חלב', 'ביצים']);
    fridge(x1 - 0.05, 30, x1 - 0.05, 54, -1, 0, ['מיצים', 'יוגורט']);
    // ירקות ופירות: דוכן 4×3 ארגזים (VEG), שלט ירוק
    const VEG = ['#3aa55d', '#d64541', '#e67e22', '#f2c230', '#7fb33d', '#8e5bb5', '#b03a2e', '#2e7d32', '#f39c12', '#c0392b', '#9acd32', '#f4d03f'];
    {
      const vx0 = 51.5, vz0 = 41, cw = 1.9, cdp = 1.5;
      box(vx0 - 0.2, 0, vz0 - 0.2, vx0 + 4 * cw + 0.2, 0.55, vz0 + 3 * cdp + 0.2, '#8a6e52', TK.wood);
      block(vx0 - 0.2, vz0 - 0.2, vx0 + 4 * cw + 0.2, vz0 + 3 * cdp + 0.2);
      for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) {
        const cxx = vx0 + (i + 0.5) * cw, czz = vz0 + (j + 0.5) * cdp, y = 0.55 + (2 - j) * 0.18;
        box(cxx - cw / 2 + 0.06, 0.55, czz - cdp / 2 + 0.06, cxx + cw / 2 - 0.06, y + 0.16, czz + cdp / 2 - 0.06, '#b07a43', TK.wood);
        for (let a = 0; a < 4; a++) for (let b2 = 0; b2 < 3; b2++) B.cyl(0.13, 0.17, cxx - 0.6 + a * 0.4, y + 0.22, czz - 0.4 + b2 * 0.4, VEG[(i * 3 + j) % 12], TK.plain, 7, true, 0.09);
      }
      sign('veg', vx0 + 2 * cw, 3.0, vz0 - 0.25, 4.2, 0.7, 'n', 1.1);
    }
    // 4 קופות (060: ‏till ×4) — סרט נע, צג, קופאי
    for (let i = 0; i < 4; i++) {
      const kz = 9.5 + i * 4.2, kx = 52.6;
      box(kx - 0.45, 0, kz - 1.3, kx + 0.45, 0.9, kz + 1.3, '#3a3f45', TK.metal);
      box(kx - 0.4, 0.9, kz - 1.25, kx + 0.4, 0.92, kz + 0.6, '#1f2328', TK.plain);
      box(kx + 0.55, 0, kz + 0.2, kx + 1.1, 1.0, kz + 0.9, C.counter, TK.marble);
      box(kx + 0.7, 1.0, kz + 0.5, kx + 0.95, 1.3, kz + 0.55, C.black, TK.screen);
      block(kx - 0.45, kz - 1.3, kx + 1.1, kz + 1.3);
      B.cyl(0.05, 2.4, kx - 0.35, 1.2, kz + 1.25, C.chrome, TK.chrome, 6);
      box(kx - 0.6, 2.4, kz + 1.0, kx - 0.1, 2.8, kz + 1.5, '#b5441f', TK.paint);
      sign('till-' + (i + 1), kx - 0.35, 2.6, kz + 1.0 - 0.02, 0.45, 0.35, 'n', 1.1);
      spots.push({ kind: 'worker', x: kx + 1.4, z: kz + 0.5, yaw: -Math.PI / 2, tag: 'super-till' });
      if (i % 2 === 0) spots.push({ kind: 'queue', x: kx - 0.85, z: kz - 0.2, yaw: Math.PI / 2, tag: 'super-till' });
    }
    // עגלות: שורה ליד הכניסה ועגלות במעברים
    const cart = (x, z, yaw) => {
      const c = Math.cos(yaw), s2 = Math.sin(yaw);
      const P2 = (dx, dz) => [x + dx * c - dz * s2, z + dx * s2 + dz * c];
      for (const [dx, dz] of [[-0.25, -0.4], [0.25, -0.4], [-0.25, 0.4], [0.25, 0.4]]) { const [px, pz] = P2(dx, dz); B.cyl(0.05, 0.04, px, 0.06, pz, '#1f2328', TK.plain, 6); }
      const [bx2, bz2] = P2(0, 0);
      B.box(0.55, 0.45, 0.85, bx2, 0.7, bz2, '#b9c0c7', TK.chrome, -yaw, { top: 1 });
      B.box(0.5, 0.02, 0.8, bx2, 0.3, bz2, '#9aa3ab', TK.chrome, -yaw);
      const [hx, hz] = P2(0, 0.5);
      B.box(0.55, 0.04, 0.04, hx, 1.0, hz, '#b5441f', TK.plain, -yaw);
      return [bx2, bz2];
    };
    for (let i = 0; i < 5; i++) cart(50.2, 50.6 + i * 0.45, Math.PI / 2);
    block(49.6, 50.0, 50.9, 52.8);
    for (const [x, z, yaw] of [[60.5, 11.2, Math.PI / 2], [66, 20.9, -Math.PI / 2], [59, 30.6, Math.PI / 2]]) {
      const [bx2, bz2] = cart(x, z, yaw);
      for (let q = 0; q < 4; q++) box(bx2 - 0.15 + (q % 2) * 0.22, 0.5, bz2 - 0.2 + Math.floor(q / 2) * 0.3, bx2 - 0.0 + (q % 2) * 0.22, 0.7, bz2 - 0.05 + Math.floor(q / 2) * 0.3, PAL[(q + x) % 12 | 0], TK.plain);
      block(bx2 - 0.45, bz2 - 0.45, bx2 + 0.45, bz2 + 0.45);
      spots.push({ kind: 'stand', x: x + (yaw > 0 ? -0.9 : 0.9), z, yaw: yaw > 0 ? Math.PI / 2 : -Math.PI / 2, tag: 'super' });
    }
    spots.push({ kind: 'stand', x: 64, z: 14.4, yaw: Math.PI, tag: 'super' }, { kind: 'kid', x: 65, z: 14.5, yaw: Math.PI, tag: 'super' }, { kind: 'stand', x: 55.6, z: 45, yaw: Math.PI / 2, tag: 'super' });
  }

  mark('super');
  // ================= אנשים שהולכים ברחוב (משפחות: אבא וילד באותו קצב) =================
  spots.push({ kind: 'walk', x: -20, z: 29.0, yaw: Math.PI / 2, span: 24, tag: 'street' });
  spots.push({ kind: 'walk', x: 20, z: 35.0, yaw: -Math.PI / 2, span: 24, tag: 'street' });
  spots.push({ kind: 'walk', x: -24, z: 34.6, yaw: -Math.PI / 2, span: 20, sp: 1.05, tag: 'street' }, { kind: 'walk', role: 'kid', x: -24, z: 35.4, yaw: -Math.PI / 2, span: 20, sp: 1.05, tag: 'street' });
  spots.push({ kind: 'walk', x: 24, z: 29.4, yaw: Math.PI / 2, span: 20, sp: 1.1, tag: 'street' }, { kind: 'walk', role: 'kid', x: 24, z: 28.6, yaw: Math.PI / 2, span: 20, sp: 1.1, tag: 'street' });
  spots.push({ kind: 'walk', x: 0, z: 30.2, yaw: Math.PI / 2, span: 40, tag: 'street' });
  spots.push({ kind: 'walk', x: 0, z: 33.8, yaw: -Math.PI / 2, span: 40, tag: 'street' });

  // ================= בחוץ (מבעד לחזית הזכוכית): החניה, עמודי תאורה, בניינים =================
  outside(B, lamps);

  mark('outside');
  const main = B.build();
  bakeLamps(main, lamps, (z) => z < -0.4);
  return { main, glass: Gb.build(), signs, colliders: { segs, boxes }, spots, doors, lamps, tris: B.tris + Gb.tris, trisBy: tm };

  // מוצר בסופר לפי PRD [צבעים…, צורה]; מחזיר רוחב
  function superItem(pr, x, y, z, side, k, fridge = false) {
    const shape = pr[pr.length - 1], cols = pr.slice(0, -1), c = cols[k % cols.length] || '#ccc';
    // פונה אל המעבר: side ‎+1 — הפנים ב-‎+z (ry=0), ‎-1 — ב-‎-z (ry=π); במקרר — לפי הקיר (side=0: פנים ב-‎+z/‎-x — סובב בחוץ)
    const ry = side < 0 ? Math.PI : fridge ? fridgeRy : 0, sk = { bottom: 1, nz: 1 };
    const W2 = { bottle: 0.08, jug: 0.13, can: 0.09, jar: 0.1, bag: 0.17, sack: 0.24, tp: 0.26, carton: 0.09, egg: 0.3, cup: 0.09, loaf: 0.26, roll: 0.2, bar: 0.15, block: 0.16, pack: 0.14 }[shape] || 0.16;
    const H2 = { bottle: 0.28, jug: 0.28, can: 0.12, jar: 0.13, bag: 0.24, sack: 0.27, tp: 0.26, carton: 0.21, egg: 0.08, cup: 0.08, loaf: 0.13, roll: 0.09, bar: 0.05, block: 0.09, pack: 0.19 }[shape] || 0.24;
    const D2 = shape === 'egg' ? 0.12 : 0.1;
    // פַקינג של 2–3 יחידות זהות בקופסה אחת (מבט מהמעבר — רואים "פייסינג" צבעוני), עם פס עליון בצבע השני
    const n = shape === 'egg' || shape === 'tp' || shape === 'sack' ? 1 : 3, w = W2 * n;
    B.box(w - 0.01, H2, D2, x + w / 2, y + H2 / 2, z, c, shape === 'bottle' || shape === 'can' || shape === 'jug' ? TK.chrome : shape === 'bag' || shape === 'tp' ? TK.fabric : TK.plain, ry, sk);
    if (cols[1] && H2 > 0.1) B.box(w - 0.008, H2 * 0.25, D2 + 0.004, x + w / 2, y + H2 * 0.7, z, cols[1], TK.plain, ry, { bottom: 1, top: 1, nz: 1 });
    return w + 0.02;
  }
}

// החניה מול הקניון: אספלט עם קווי חניה, מכוניות חונות, עמודי תאורה, בניינים רחוקים
function outside(B, lamps) {
  const box = (x0, y0, z0, x1, y1, z1, c, k = TK.plain) => B.box(x1 - x0, y1 - y0, z1 - z0, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, c, k);
  const quadUp = (x0, z0, x1, z1, y, c, k) => B.quad([x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0], [0, 1, 0], c, k);
  for (let x = -120; x < 120; x += 20) for (let z = -90; z < -6; z += 14) quadUp(x, z, x + 20, Math.min(-6, z + 14), -0.15, '#55585c', TK.asphalt);
  box(-120, -0.15, -6, 120, 0.0, -0.3, '#c9c4ba', TK.plaster);           // מדרכה
  // חופה מעל הכניסה
  box(-7, 4.4, -4.2, 7, 4.8, 0, '#1b2a4a', TK.paint);
  for (const x of [-6.6, 6.6]) B.cyl(0.14, 4.4, x, 2.2, -3.8, '#c9ced3', TK.metal, 8);
  box(-6.8, 4.38, -4.0, 6.8, 4.4, -0.2, '#fff6e6', TK.lamp);
  lamps.push({ x: 0, y: 0, z: -2.5, r: 7, i: 1.0, out: true });
  // קווי חניה ומכוניות
  const CAR = ['#c8392b', '#f2f2ee', '#1f2328', '#2f6fd0', '#7a7f87', '#b9c0c7', '#1f2a44', '#6b7340'];
  for (const zr of [-20, -34, -52, -66]) {
    for (let x = -100; x <= 100; x += 2.8) box(x - 0.05, -0.149, zr - 2.6, x + 0.05, -0.145, zr + 2.6, '#f2f2f0', TK.paint);
    for (let i = 0; i < 64; i++) {
      const x = -98.6 + i * 2.8;
      if (((i * 37 + zr * 7) % 10 + 10) % 10 < 4) continue;
      const c = CAR[(i * 5 + Math.abs(zr)) % CAR.length], zz = zr + ((i % 2) ? 0.2 : -0.2);
      box(x - 0.85, 0.15, zz - 2.1, x + 0.85, 0.85, zz + 2.1, c, TK.chrome);
      box(x - 0.75, 0.85, zz - 1.1, x + 0.75, 1.35, zz + 0.9, '#2a3440', TK.chrome);
      for (const [dx, dz] of [[-0.8, -1.4], [0.8, -1.4], [-0.8, 1.4], [0.8, 1.4]]) B.cyl(0.32, 0.22, x + dx, 0.17, zz + dz, '#141414', TK.plain, 8);
    }
  }
  for (let x = -90; x <= 90; x += 30) for (const z of [-27, -59]) {
    B.cyl(0.13, 8, x, 4, z, '#7d868e', TK.metal, 6);
    box(x - 0.8, 7.8, z - 0.3, x + 0.8, 8.1, z + 0.3, '#fff1d0', TK.glow);
    lamps.push({ x, y: 0, z, r: 14, i: 0.6, out: true });
  }
  for (let i = 0; i < 18; i++) {
    const x = -260 + i * 32 + ((i * 37) % 11), z = -130 - ((i * 53) % 70), w = 22 + ((i * 29) % 18), h = 14 + ((i * 41) % 46);
    box(x - w / 2, -0.2, z - 10, x + w / 2, h, z + 10, ['#d8d2c4', '#c7cfd6', '#e1d6c2', '#b9c2c9'][i % 4], TK.facade);
  }
  // הבניין עצמו מבחוץ (החזית מעל הזכוכית, לכיוון צדדים) — שלא ייראה חור
  box(-75, 0, -0.6, -12.2, 20, -0.25, '#efe6d2', TK.facade);
  box(12.2, 0, -0.6, 75, 20, -0.25, '#efe6d2', TK.facade);
  box(-12.2, 14, -0.6, 12.2, 20, -0.25, '#efe6d2', TK.plaster);
}
