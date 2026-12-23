// הטרמינל מבפנים — הגאומטריה הקבועה: האולם (רצפה, תקרה, קירות זכוכית, עמודים, קורות), האזורים, הדלפקים, החנויות, השערים
// והנוף שבחוץ (הרחבה, המסלול, הדשא, בניינים רחוקים). הכול נבנה בכניסה ומשתחרר ביציאה.
// משתמשים בבונה של הבית (src/systems/home/geom.js): צבע לקודקוד + סוג חומר + אור אפוי; רשת אחת לכל חומר = קריאת ציור אחת.
// מחזיר: { main, glass } (BufferGeometry), signs (רשימת שלטים לאטלס), colliders {segs, boxes}, spots (לאנשים), lamps, tris.
import { createBuilder } from '../../../home/geom.js';
import { TK } from './material.js';
import { HALL, ZSEC, LAND_X, ZSHOP, ZWIN, AIRLINES } from './plan.js';
import { rectMinus } from './arrivals/build.js';

const C = {
  floorLand: '#e9e5dd', floorAir: '#e3e0da', carpet: '#4b5866', wall: '#eeece6', wallWarm: '#e6dccd', ceil: '#f4f3ef',
  steel: '#c9ced3', dark: '#2b3036', black: '#17191c', mullion: '#9aa3ab', wood: '#a4774c', woodDark: '#6e4a2c',
  seat: '#2c3440', chrome: '#d6dadd', counter: '#f2f0ea', belt: '#3a3d42', yellow: '#f2c230', green: '#2e9e3e',
  leaf: '#4f7d3a', pot: '#d8d2c6', apron: '#b9b8b2', asphalt: '#4a4c50', grass: '#7a9356', glass: '#bcd3dc',
};

export function buildTerminal(P, L, holes = []) {
  const B = createBuilder();   // אטום
  const Gb = createBuilder();  // זכוכית
  const signs = [];            // { cell, x, y, z, w, h, face }
  const segs = [], boxes = [];
  const lamps = [];            // { x, y, z, r, i } — לאור האפוי
  const spots = [];            // { kind:'queue'|'worker'|'sit'|'stand'|'walk', x, z, yaw, tag }
  const H = HALL.h;

  // ---------- עזרים ----------
  const box = (x0, y0, z0, x1, y1, z1, c, k = TK.plain, skip = null, b = 0) => B.box(x1 - x0, y1 - y0, z1 - z0, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, c, k, 0, skip, b);
  const gbox = (x0, y0, z0, x1, y1, z1) => Gb.box(x1 - x0, y1 - y0, z1 - z0, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, C.glass, TK.plain);
  const block = (x0, z0, x1, z1) => boxes.push({ x: (x0 + x1) / 2, z: (z0 + z1) / 2, hw: Math.abs(x1 - x0) / 2, hd: Math.abs(z1 - z0) / 2, c: 1, s: 0 });
  const wallSeg = (ax, az, bx, bz, t = 0.2) => segs.push([ax, az, bx, bz, t / 2]);
  const sign = (cell, x, y, z, w, h, face, glow = 1) => signs.push({ cell, x, y, z, w, h, face, glow });
  const lamp = (x, y, z, r = 9, i = 1) => lamps.push({ x, y, z, r, i });
  // רצפה ברשת (לאור אפוי חלק)
  // holes — הבארות של המדרגות הנעות למפלס הנחיתות (שלב 2): תאים שנחתכים בהן מתפצלים למלבנים שמסביב
  function floorGrid(x0, z0, x1, z1, y, c, k, step = 2) {
    const nx = Math.max(1, Math.round((x1 - x0) / step)), nz = Math.max(1, Math.round((z1 - z0) / step));
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
      const a = x0 + (x1 - x0) * i / nx, b = x0 + (x1 - x0) * (i + 1) / nx, p = z0 + (z1 - z0) * j / nz, q = z0 + (z1 - z0) * (j + 1) / nz;
      let parts = [[a, p, b, q]];
      for (const h of holes) parts = parts.flatMap((r) => rectMinus(r, h));
      for (const [ra, rp, rb, rq] of parts) if (rb - ra > 1e-3 && rq - rp > 1e-3) B.quad([ra, y, rq], [rb, y, rq], [rb, y, rp], [ra, y, rp], [0, 1, 0], c, k);
    }
  }
  // קיר אנכי ברשת (לאור אפוי על הקירות), פונה לכיוון n
  function wallGrid(ax, az, bx, bz, y0, y1, c, k, n, step = 3) {
    const L2 = Math.hypot(bx - ax, bz - az), nu = Math.max(1, Math.round(L2 / step)), nv = Math.max(1, Math.round((y1 - y0) / step));
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
      const t0 = i / nu, t1 = (i + 1) / nu, v0 = y0 + (y1 - y0) * j / nv, v1 = y0 + (y1 - y0) * (j + 1) / nv;
      const p0 = [ax + (bx - ax) * t0, v0, az + (bz - az) * t0], p1 = [ax + (bx - ax) * t1, v0, az + (bz - az) * t1];
      const p2 = [p1[0], v1, p1[2]], p3 = [p0[0], v1, p0[2]];
      // סדר נגד השעון כשמביטים מצד הנורמל
      const cr = (p1[0] - p0[0]) * n[2] - (p1[2] - p0[2]) * n[0];
      if (cr < 0) B.quad(p0, p1, p2, p3, n, c, k); else B.quad(p1, p0, p3, p2, n, c, k);
    }
  }
  // עמציץ עם עץ קטן
  function planter(x, z, s = 1) {
    B.cyl(0.7 * s, 0.8, x, 0.4, z, C.pot, TK.plaster, 14);
    B.cyl(0.62 * s, 0.05, x, 0.82, z, '#5a4430', TK.plain, 14, true);
    B.cyl(0.08, 1.6 * s, x, 0.8 + 0.8 * s, z, C.woodDark, TK.wood, 6);
    for (let i = 0; i < 6; i++) {
      const a = i * 1.047, r = 0.45 * s;
      B.box(0.9 * s, 0.7 * s, 0.9 * s, x + Math.cos(a) * r, 2.3 * s + (i % 2) * 0.3, z + Math.sin(a) * r, i % 2 ? C.leaf : '#5e8f45', TK.leaf, a);
    }
    B.box(1.0 * s, 0.9 * s, 1.0 * s, x, 2.9 * s, z, '#5a8a40', TK.leaf, 0.4);
    block(x - 0.75 * s, z - 0.75 * s, x + 0.75 * s, z + 0.75 * s);
  }
  // כיסא מושב בודד (בשורת מושבים): פונה ל-yaw (0 — דרומה)
  function seatRow(x0, z, n, face, tag) {
    // face: +1 — היושבים מביטים דרומה (‎+z), ‎-1 — צפונה
    const pitch = 0.62, len = n * pitch;
    for (const lx of [x0 + 0.3, x0 + len / 2, x0 + len - 0.3]) { box(lx - 0.03, 0.02, z - 0.03, lx + 0.03, 0.42, z + 0.03, C.dark, TK.metal); box(lx - 0.03, 0, z - 0.22, lx + 0.03, 0.04, z + 0.22, C.dark, TK.metal); }
    box(x0, 0.38, z - 0.06, x0 + len, 0.44, z + 0.06, C.dark, TK.metal);
    for (let i = 0; i < n; i++) {
      const cx = x0 + pitch * (i + 0.5);
      box(cx - 0.27, 0.44, z - 0.24, cx + 0.27, 0.5, z + 0.24, C.seat, TK.fabric);                 // מושב
      const bz = z - face * 0.24;
      box(cx - 0.27, 0.5, bz - 0.035, cx + 0.27, 0.95, bz + 0.035, C.seat, TK.fabric);              // משענת
      box(cx + 0.29, 0.5, z - 0.22, cx + 0.33, 0.66, z + 0.2, C.chrome, TK.chrome);                 // ידית
      spots.push({ kind: 'sit', x: cx, z: z + face * 0.02, yaw: face > 0 ? Math.PI : 0, tag });
    }
    block(x0, z - 0.32, x0 + len, z + 0.32);
  }

  // ================= האולם =================
  // רצפה: צד הנוסעים וצד המטוסים (טרצו מבריק), משרדים מאחורי הקירות — בלי רצפה נראית
  floorGrid(-LAND_X, 0, LAND_X, ZSEC, 0, C.floorLand, TK.terrazzo, 2.5);
  floorGrid(HALL.x0, ZSEC, HALL.x1, ZWIN, 0, C.floorAir, TK.terrazzo, 2.5);
  // תקרה + קורות + חלונות גג
  floorGridDown(HALL.x0, 0, HALL.x1, ZWIN, H, C.ceil);
  function floorGridDown(x0, z0, x1, z1, y, c) {
    const step = 6;
    for (let x = x0; x < x1 - 1e-3; x += step) for (let z = z0; z < z1 - 1e-3; z += step) {
      const b = Math.min(x1, x + step), q = Math.min(z1, z + step);
      B.quad([x, y, z], [b, y, z], [b, y, q], [x, y, q], [0, -1, 0], c, TK.plaster);
    }
  }
  for (const zc of [7, 30, 45]) {
    box(HALL.x0 + 2, H - 0.06, zc - 1.6, HALL.x1 - 2, H - 0.02, zc + 1.6, '#ffffff', TK.skylight);
    box(HALL.x0 + 2, H - 0.5, zc - 1.75, HALL.x1 - 2, H - 0.06, zc - 1.6, C.steel, TK.metal);
    box(HALL.x0 + 2, H - 0.5, zc + 1.6, HALL.x1 - 2, H - 0.06, zc + 1.75, C.steel, TK.metal);
  }
  for (const x of P.columnsX.concat([HALL.x0 + 12, HALL.x1 - 12])) {
    box(x - 0.35, H - 1.6, 0.3, x + 0.35, H - 0.05, ZWIN - 0.3, C.steel, TK.metal, { top: 1 });        // קורה רוחבית
    box(x - 0.1, H - 2.4, 0.3, x + 0.1, H - 1.6, ZWIN - 0.3, C.steel, TK.metal, { top: 1 });
  }
  // מנורות תלויות: שורות לאורך האולם
  for (let x = -198; x <= 198; x += 12) for (const z of [5, 13, 20, 29, 37, 46]) {
    if (z < ZSEC && Math.abs(x) > LAND_X - 4) continue;
    B.rod([x, H - 2.4, z], [x, 11.2, z], 0.02, C.dark, TK.metal, 4);
    B.cyl(0.55, 0.22, x, 11.1, z, C.dark, TK.metal, 12, true);
    B.cyl(0.5, 0.03, x, 10.98, z, '#fff3dc', TK.lamp, 12, true);
    lamp(x, 0, z, 7.5, z > 42 ? 0.7 : 1);
  }

  // ---- הקיר הצפוני (חזית הנוסעים): זכוכית עם הדלתות ----
  const doors = [-9, 0, 9];
  for (let x = -LAND_X; x < LAND_X - 0.01; x += 3) {
    const xm = x + 1.5;
    const inDoor = doors.some((d) => Math.abs(xm - d) < 2.1);
    box(x - 0.06, 0, -0.12, x + 0.06, 12, 0.12, C.mullion, TK.metal);
    if (!inDoor) gbox(x, 0.05, -0.02, x + 3, 12, 0.02);
  }
  box(-LAND_X, 0, -0.15, LAND_X, 0.08, 0.15, C.dark, TK.metal);
  for (const y of [4.2, 8.2]) box(-LAND_X, y - 0.06, -0.12, LAND_X, y + 0.06, 0.12, C.mullion, TK.metal);
  box(-LAND_X, 12, -0.25, LAND_X, H, 0.0, C.wall, TK.plaster, { nz: 0 });
  wallGrid(-LAND_X, 0.02, LAND_X, 0.02, 12, H, C.wall, TK.plaster, [0, 0, 1], 6);
  for (const d of doors) {
    box(d - 2.2, 3.0, -0.3, d + 2.2, 3.4, 0.4, C.dark, TK.metal);                          // משקוף
    gbox(d - 2.0, 0.05, 0.05, d - 0.2, 3.0, 0.09); gbox(d + 0.2, 0.05, 0.05, d + 2.0, 3.0, 0.09);   // כנפי הדלת (פתוחות למחצה)
    box(d - 1.8, 0.0, 0.3, d + 1.8, 0.02, 2.4, '#3b3f44', TK.carpet);                       // שטיח כניסה
    sign('exit', d, 3.75, 0.45, 1.6, 0.5, 's');
  }
  sign('welcome', 0, 6.4, 0.5, 18, 2.2, 's');
  // משרדים מערבית ומזרחית לצד הנוסעים: קיר
  for (const s of [-1, 1]) {
    const x = s * LAND_X;
    wallGrid(x, 0, x, ZSEC, 0, H, C.wallWarm, TK.plaster, [-s, 0, 0], 4);
    wallSeg(x, 0, x, ZSEC, 0.4);
    // קיר הבידוק מעבר לצד הנוסעים — עד הקיר החיצוני (משרדים)
    wallGrid(s * HALL.x1, ZSEC, x, ZSEC, 0, H, C.wallWarm, TK.plaster, [0, 0, 1], 4);
    sign(s < 0 ? 'ad-w' : 'ad-e', x - s * 0.08, 6.5, ZSEC / 2, 14, 5.2, s < 0 ? 'e' : 'w');
  }
  // הקירות החיצוניים מזרח/מערב (צד המטוסים)
  for (const s of [-1, 1]) {
    const x = s * HALL.x1;
    wallGrid(x, ZSEC, x, ZWIN, 0, H, C.wall, TK.plaster, [-s, 0, 0], 4);
    wallSeg(x, ZSEC, x, ZWIN, 0.4);
  }
  wallSeg(-LAND_X, 0, LAND_X, 0, 0.3); // החזית הצפונית (הדלתות — נקודת יציאה; לא עוברים דרכה)

  // ---- הקיר הדרומי: זכוכית ענק מול הרחבה ----
  const doorsS = P.gates.filter((g) => g.rot).map((g) => g.rot.x);
  for (let x = HALL.x0; x < HALL.x1 - 0.01; x += 3) {
    box(x - 0.08, 0, ZWIN - 0.15, x + 0.08, H - 0.4, ZWIN + 0.15, C.mullion, TK.metal);
    gbox(x, 0.05, ZWIN - 0.02, x + 3, H - 0.4, ZWIN + 0.02);
  }
  box(HALL.x0, 0, ZWIN - 0.25, HALL.x1, 0.35, ZWIN + 0.1, C.dark, TK.metal);
  for (const y of [5.2, 10.4]) box(HALL.x0, y - 0.07, ZWIN - 0.15, HALL.x1, y + 0.07, ZWIN + 0.15, C.mullion, TK.metal);
  box(HALL.x0, H - 0.4, ZWIN - 0.3, HALL.x1, H, ZWIN + 0.2, C.wall, TK.plaster);
  wallSeg(HALL.x0, ZWIN - 0.2, HALL.x1, ZWIN - 0.2, 0.3);
  // דלתות העלייה לשרוולים
  for (const x of doorsS) {
    box(x - 1.4, 0, ZWIN - 0.6, x - 1.1, 2.6, ZWIN, C.dark, TK.metal);
    box(x + 1.1, 0, ZWIN - 0.6, x + 1.4, 2.6, ZWIN, C.dark, TK.metal);
    box(x - 1.4, 2.6, ZWIN - 0.6, x + 1.4, 3.0, ZWIN, C.dark, TK.metal);
    box(x - 1.1, 0.01, ZWIN - 3.2, x + 1.1, 0.02, ZWIN - 0.3, '#3b3f44', TK.carpet);
  }

  // ---- עמודים ----
  for (const x of P.columnsX) for (const z of [ZSEC, 37.2]) {
    if (Math.abs(x) < 26) continue;
    B.cyl(0.55, 13.4, x, 6.7, z, '#f6f5f1', TK.plaster, 16);
    B.cyl(0.55, 1.2, x, 13.95, z, '#f6f5f1', TK.plaster, 16, true, 1.4);
    B.cyl(0.62, 0.3, x, 0.15, z, C.steel, TK.metal, 16);
    block(x - 0.6, z - 0.6, x + 0.6, z + 0.6);
  }

  // ================= צד הנוסעים =================
  // ---- מודיעין ----
  {
    const { x, z } = P.counters.info;
    box(x - 3, 0, z - 0.45, x + 3, 1.05, z + 0.45, C.counter, TK.marble);
    box(x - 3.05, 1.05, z - 0.5, x + 3.05, 1.1, z + 0.5, '#14324a', TK.paint);
    box(x - 3, 0.1, z - 0.47, x + 3, 0.9, z - 0.45, C.wood, TK.wood);
    for (const dx of [-1.4, 1.4]) { box(x + dx - 0.28, 1.1, z + 0.05, x + dx + 0.28, 1.48, z + 0.12, C.black, TK.screen); }
    B.cyl(0.1, 5.0, x + 3.4, 2.5, z, C.steel, TK.metal, 8);
    for (const f of ['n', 's']) sign('info', x + 3.4, 5.2, z + (f === 'n' ? -0.2 : 0.2), 1.9, 0.62, f);
    box(x + 2.4, 4.85, z - 0.18, x + 4.4, 5.55, z + 0.18, C.dark, TK.metal);
    block(x - 3, z - 0.45, x + 3, z + 0.45); block(x + 3.25, z - 0.15, x + 3.55, z + 0.15);
    spots.push({ kind: 'worker', x: x - 1.4, z: z + 1.0, yaw: 0, tag: 'info' }, { kind: 'worker', x: x + 1.4, z: z + 1.0, yaw: 0, tag: 'info' });
    planter(-11, 6); planter(11, 6); planter(-24, 3); planter(24, 3);
  }
  // ---- לוח הטיסות הראשי (מושעה מהתקרה, שני צדדים) ----
  {
    const b = P.board;
    box(b.x - b.w / 2 - 0.3, b.y - b.h / 2 - 0.3, b.z - 0.25, b.x + b.w / 2 + 0.3, b.y + b.h / 2 + 0.5, b.z + 0.25, C.black, TK.screen);
    for (const dx of [-b.w / 2 + 1, b.w / 2 - 1]) B.rod([b.x + dx, b.y + b.h / 2 + 0.5, b.z], [b.x + dx, H - 1.6, b.z], 0.04, C.steel, TK.metal, 6);
    signs.push({ cell: 'board', x: b.x, y: b.y, z: b.z - 0.27, w: b.w, h: b.h, face: 'n', glow: 1.4, dynamic: true });
    signs.push({ cell: 'board', x: b.x, y: b.y, z: b.z + 0.27, w: b.w, h: b.h, face: 's', glow: 1.4, dynamic: true });
  }
  // ---- דלפקי הצ'ק-אין ----
  for (const ck of P.checkin) {
    const { x, w } = ck, x0 = x - w / 2, x1 = x + w / 2;
    const col = AIRLINES[ck.airline] ? AIRLINES[ck.airline].color : '#335';
    box(x0, 0, 21.4, x1, 4.6, 22.1, C.wallWarm, TK.plaster);                                  // הקיר שמאחור
    box(x0 - 0.1, 4.6, 21.3, x1 + 0.1, 4.75, 22.2, col, TK.paint);
    sign('ck-' + ck.airline, x, 3.55, 21.33, w - 0.6, 1.8, 'n', 1.2);
    for (let i = 0; i < 3; i++) {
      const dx = x0 + 0.6 + i * 3.8, cx = dx + 1.7;
      box(dx, 0, 19.6, dx + 3.4, 1.05, 20.4, C.counter, TK.marble);                             // הדלפק
      box(dx, 1.05, 19.55, dx + 3.4, 1.1, 20.45, col, TK.paint);
      box(cx - 0.3, 1.1, 20.05, cx + 0.3, 1.5, 20.12, C.black, TK.screen);                      // מסך
      box(cx - 0.3, 1.12, 20.02, cx + 0.3, 1.48, 20.05, '#7fb0d8', TK.glow);
      box(dx + 0.1, 0, 18.9, dx + 1.4, 0.42, 19.55, C.belt, TK.metal);                          // משקל המזוודות
      box(dx + 0.12, 0.42, 18.92, dx + 1.38, 0.45, 19.53, '#55595f', TK.chrome);
      spots.push({ kind: 'worker', x: cx, z: 20.9, yaw: 0, tag: 'ck-' + ck.airline });
      for (let q = 0; q < 4; q++) spots.push({ kind: 'queue', x: cx + (q % 2 ? 0.25 : -0.15), z: 18.3 - q * 1.15, yaw: Math.PI, tag: 'ck-' + ck.airline });
    }
    box(x1 - 0.5, 0, 18.8, x1 - 0.05, 0.6, 21.4, C.belt, TK.metal);                             // מסוע אחורי
    block(x0, 18.85, x1, 22.1);
    // עמודי תור עם סרט (זיגזג)
    for (let r = 0; r < 3; r++) {
      const zr = 16.8 - r * 2.2;
      for (let px = x0 + 0.4; px <= x1 - 0.4 + 1e-3; px += (w - 0.8) / 4) {
        B.cyl(0.03, 0.95, px, 0.475, zr, C.chrome, TK.chrome, 6);
        B.cyl(0.16, 0.04, px, 0.02, zr, C.chrome, TK.chrome, 10);
      }
      const a = r % 2 ? x0 + 0.4 : x0 + 2.5, b = r % 2 ? x1 - 2.5 : x1 - 0.4;
      box(a, 0.86, zr - 0.012, b, 0.92, zr + 0.012, col, TK.fabric);
      block(a, zr - 0.06, b, zr + 0.06);
    }
    lamp(x, 3.6, 20.6, 6, 1.1);
  }
  // ---- קפה הטרמינל (צד הנוסעים, מערב) ----
  {
    const r = P.rooms.cafe;
    box(r.x0, 0, r.z0, r.x1, 4.2, r.z0 + 0.3, '#4a2f1d', TK.wood);
    box(r.x0 + 2, 0, r.z0 + 1.5, r.x0 + 16, 1.05, r.z0 + 2.4, '#6b4529', TK.wood);
    box(r.x0 + 2, 1.05, r.z0 + 1.45, r.x0 + 16, 1.12, r.z0 + 2.45, C.counter, TK.marble);
    box(r.x0 + 2, 2.2, r.z0 + 0.3, r.x0 + 16, 3.1, r.z0 + 0.35, C.black, TK.screen);
    sign('cafe', r.x0 + 9, 3.6, r.z0 + 0.36, 8, 1.1, 's');
    for (let i = 0; i < 5; i++) B.cyl(0.12, 0.3, r.x0 + 4 + i * 2.6, 1.27, r.z0 + 1.9, ['#c49a6c', '#e8d7b9', '#8a5a2b'][i % 3], TK.plain, 10);
    block(r.x0 + 2, r.z0, r.x0 + 16, r.z0 + 2.45);
    spots.push({ kind: 'worker', x: r.x0 + 6, z: r.z0 + 0.95, yaw: Math.PI, tag: 'cafe' });
    cafeTables(r.x0 + 3, r.z0 + 4, r.x1 - 2, r.z1, 'cafe');
    lamp(r.x0 + 9, 3, r.z0 + 3, 8, 1.2);
  }
  function cafeTables(x0, z0, x1, z1, tag) {
    for (let x = x0 + 1.6; x < x1 - 1.2; x += 4.2) for (let z = z0 + 1.4; z < z1 - 1.0; z += 3.6) {
      B.cyl(0.55, 0.04, x, 0.75, z, '#ffffff', TK.marble, 16);
      B.cyl(0.05, 0.74, x, 0.37, z, C.dark, TK.metal, 6);
      B.cyl(0.3, 0.03, x, 0.015, z, C.dark, TK.metal, 10);
      for (const [dx, dz, yaw] of [[-0.95, 0, -Math.PI / 2], [0.95, 0, Math.PI / 2]]) {
        box(x + dx - 0.22, 0.42, z + dz - 0.22, x + dx + 0.22, 0.46, z + dz + 0.22, '#a4774c', TK.wood);
        const bx = x + dx + Math.sign(dx) * 0.22;
        box(bx - 0.03, 0.46, z - 0.22, bx + 0.03, 0.9, z + 0.22, '#a4774c', TK.wood);
        for (const [lx, lz] of [[-0.18, -0.18], [0.18, -0.18], [-0.18, 0.18], [0.18, 0.18]]) box(x + dx + lx - 0.02, 0, z + lz - 0.02, x + dx + lx + 0.02, 0.42, z + lz + 0.02, C.dark, TK.metal);
        spots.push({ kind: 'sit', x: x + dx * 0.98, z, yaw, tag, table: true });
      }
      block(x - 1.3, z - 0.6, x + 1.3, z + 0.6);
    }
  }
  // ---- דלפק מלון השדה ----
  {
    const { x, z, w } = P.counters.hotel;
    box(x - w / 2, 0, z + 1.4, x + w / 2, 4.2, z + 1.8, '#3b2f4a', TK.wood);
    box(x - w / 2 + 0.6, 0, z, x + w / 2 - 0.6, 1.08, z + 0.7, '#e4dccb', TK.marble);
    box(x - w / 2 + 0.6, 1.08, z - 0.03, x + w / 2 - 0.6, 1.13, z + 0.73, '#c9a85a', TK.chrome);
    sign('hotel', x, 2.9, z + 1.38, 4.6, 1.6, 'n');
    block(x - w / 2, z, x + w / 2, z + 1.8);
    spots.push({ kind: 'worker', x, z: z + 1.05, yaw: 0, tag: 'hotel' });
    lamp(x, 2.5, z, 5, 1);
  }
  // ---- השכרת רכב · מוניות + כספומטים + אבידות ----
  {
    const { x, z, w } = P.counters.rental;
    box(x - w / 2, 0, z - 0.6, x + w / 2, 1.05, z + 0.2, '#d8823a', TK.paint);
    box(x - w / 2, 1.05, z - 0.65, x + w / 2, 1.1, z + 0.25, C.counter, TK.marble);
    box(x - w / 2, 0, 0.3, x + w / 2, 4.2, 0.6, '#3a3f45', TK.plaster);
    sign('rental', x, 3.0, 0.62, 8, 1.2, 's');
    block(x - w / 2, 0.3, x + w / 2, z + 0.25);
    spots.push({ kind: 'worker', x: x - 2, z: z - 1.2, yaw: Math.PI, tag: 'rental' }, { kind: 'worker', x: x + 2.5, z: z - 1.2, yaw: Math.PI, tag: 'rental' });
    for (const a of P.counters.atm) {
      box(a.x - 0.5, 0, a.z - 0.4, a.x + 0.5, 1.9, a.z + 0.5, '#2e5c8a', TK.paint);
      box(a.x - 0.32, 1.15, a.z + 0.5, a.x + 0.32, 1.55, a.z + 0.53, '#9fd3ff', TK.glow);
      box(a.x - 0.3, 0.95, a.z + 0.5, a.x + 0.3, 1.05, a.z + 0.7, C.dark, TK.metal);
      block(a.x - 0.5, a.z - 0.4, a.x + 0.5, a.z + 0.7);
    }
    sign('atm', 122.5, 2.4, 1.72, 2.4, 0.5, 's');
    const lf = P.counters.lost;
    box(lf.x - lf.w / 2, 0, lf.z, lf.x + lf.w / 2, 1.05, lf.z + 0.7, '#7d8a96', TK.paint);
    box(lf.x - lf.w / 2, 0, lf.z + 1.4, lf.x + lf.w / 2, 3.6, lf.z + 1.7, '#55606b', TK.plaster);
    sign('lost', lf.x, 2.6, lf.z + 1.38, 4.2, 0.8, 'n');
    block(lf.x - lf.w / 2, lf.z, lf.x + lf.w / 2, lf.z + 1.7);
    spots.push({ kind: 'worker', x: lf.x, z: lf.z + 1.05, yaw: 0, tag: 'lost' });
  }
  // ---- שירותים בצד הנוסעים ----
  room(P.rooms.wcLand, 'wc', 's', { wc: true });
  // ספסלים ועציצים בצד הנוסעים
  for (const x of [-60, -40, 40, 60]) {
    box(x - 2, 0.42, 5.6, x + 2, 0.48, 6.2, C.wood, TK.wood);
    box(x - 1.8, 0, 5.8, x - 1.6, 0.42, 6.0, C.dark, TK.metal); box(x + 1.6, 0, 5.8, x + 1.8, 0.42, 6.0, C.dark, TK.metal);
    block(x - 2, 5.6, x + 2, 6.2);
    for (const dx of [-1.2, 0, 1.2]) spots.push({ kind: 'sit', x: x + dx, z: 5.9, yaw: Math.PI, tag: 'bench', bench: true });
  }
  for (const x of [-96, 96, -120, 120]) planter(x, 3.5, 1.15);

  // ================= הבידוק =================
  {
    // מחיצה: זכוכית חלבית עד 3.2 מ', עם פתח של 4 המסלולים
    for (const s of [-1, 1]) {
      const a = s * 22, b = s * LAND_X;
      box(Math.min(a, b), 0, ZSEC - 0.12, Math.max(a, b), 1.1, ZSEC + 0.12, C.wall, TK.plaster);
      for (let x = Math.min(a, b); x < Math.max(a, b) - 0.01; x += 2.5) box(x - 0.05, 1.1, ZSEC - 0.08, x + 0.05, 3.2, ZSEC + 0.08, C.mullion, TK.metal);
      gbox(Math.min(a, b), 1.1, ZSEC - 0.03, Math.max(a, b), 3.2, ZSEC + 0.03);
      box(Math.min(a, b), 3.2, ZSEC - 0.1, Math.max(a, b), 3.32, ZSEC + 0.1, C.mullion, TK.metal);
      wallSeg(a, ZSEC, b, ZSEC, 0.3);
    }
    box(-22.5, 4.2, ZSEC - 0.3, 22.5, 6.2, ZSEC + 0.3, '#14324a', TK.paint);
    sign('security', 0, 5.2, ZSEC - 0.32, 20, 1.6, 'n');
    sign('dutyfree-in', 0, 5.2, ZSEC + 0.32, 20, 1.6, 's');
    for (const ln of P.lanes) {
      const bx = ln.belt;
      box(bx - 0.5, 0, 19.2, bx + 0.5, 0.75, 29.4, '#5b6168', TK.metal);                        // מסוע
      for (let z = 19.4; z < 29.2; z += 0.3) box(bx - 0.42, 0.75, z, bx + 0.42, 0.78, z + 0.22, '#6d737a', TK.chrome);
      box(bx - 0.75, 0, 23.0, bx + 0.75, 2.0, 26.0, '#c9cfd4', TK.paint);                       // מכונת השיקוף
      box(bx - 0.5, 0.78, 22.95, bx + 0.5, 1.5, 23.0, '#222', TK.plain);
      box(bx - 0.5, 0.78, 26.0, bx + 0.5, 1.5, 26.05, '#222', TK.plain);
      box(bx + 0.6, 1.1, 21.0, bx + 1.0, 1.45, 21.1, C.black, TK.screen);
      for (let k = 0; k < 4; k++) box(bx - 0.3, 0.78 + k * 0.08, 20.0, bx + 0.3, 0.84 + k * 0.08, 20.5, '#7c8590', TK.plain); // מגשים
      const ax = ln.arch;                                                                       // גלאי המתכות
      box(ax - 0.62, 0, 24.3, ax - 0.48, 2.2, 24.8, '#d9dde1', TK.paint);
      box(ax + 0.48, 0, 24.3, ax + 0.62, 2.2, 24.8, '#d9dde1', TK.paint);
      box(ax - 0.62, 2.2, 24.3, ax + 0.62, 2.4, 24.8, '#d9dde1', TK.paint);
      box(ax - 0.45, 2.22, 24.32, ax + 0.45, 2.3, 24.36, '#57d27a', TK.glow);
      block(bx - 0.75, 19.2, bx + 0.5, 29.4);
      block(ax - 0.64, 24.25, ax - 0.46, 24.85); block(ax + 0.46, 24.25, ax + 0.64, 24.85);
      // מחיצת מסלול
      const dx = ln.x + 2.5;
      if (dx < 21) { box(dx - 0.05, 0, 21.5, dx + 0.05, 1.0, 27.5, C.mullion, TK.metal); gbox(dx - 0.02, 0.2, 21.5, dx + 0.02, 1.0, 27.5); block(dx - 0.1, 21.5, dx + 0.1, 27.5); }
      spots.push({ kind: 'worker', x: bx + 1.6, z: 21.2, yaw: Math.PI / 2, tag: 'sec' }, { kind: 'worker', x: ax + 0.1, z: 26.0, yaw: Math.PI, tag: 'sec' });
      for (let q = 0; q < 3; q++) spots.push({ kind: 'queue', x: ax + 0.1, z: 22.6 - q * 1.1, yaw: Math.PI, tag: 'sec' });
    }
    box(-22.3, 0, 21.5, -22.0, 1.0, 27.5, C.mullion, TK.metal); block(-22.4, 21.5, -21.9, 27.5);
    box(22.0, 0, 21.5, 22.3, 1.0, 27.5, C.mullion, TK.metal); block(21.9, 21.5, 22.4, 27.5);
    lamp(0, 3, 22, 10, 1.2); lamp(0, 3, 27, 10, 1.0);
  }

  // ================= צד המטוסים =================
  // ---- החנויות ----
  for (const s of P.shops) {
    const x0 = s.x - s.w / 2, x1 = s.x + s.w / 2, z0 = s.z0, z1 = s.z1;
    if (s.id === 'apt-dutyfree') { dutyFree(s, x0, x1, z0, z1); continue; }
    const hgt = 4.6;
    box(x0, 0.002, z0, x1, 0.012, z1, '#c9b79c', TK.wood);
    for (const xx of [x0, x1]) { box(xx - 0.12, 0, z0, xx + 0.12, hgt + 0.9, z1, C.wall, TK.plaster); wallSeg(xx, z0, xx, z1, 0.3); }
    box(x0, 0, z0, x1, hgt + 0.9, z0 + 0.25, C.wall, TK.plaster);                                // הקיר האחורי
    box(x0, hgt, z0, x1, hgt + 0.15, z1, C.ceil, TK.plaster);                                  // תקרת החנות
    box(x0, hgt + 0.15, z1 - 0.4, x1, hgt + 1.5, z1 + 0.05, '#20252b', TK.paint);              // רצועת השלט
    sign('shop-' + s.id, s.x, hgt + 0.82, z1 + 0.07, Math.min(10, s.w - 2), 1.15, 's', 1.3);
    // חזית זכוכית עם פתח 5 מ' באמצע
    const dg = 2.5;
    for (const [a, b] of [[x0 + 0.12, s.x - dg], [s.x + dg, x1 - 0.12]]) {
      gbox(a, 0.05, z1 - 0.03, b, hgt, z1 + 0.03);
      box(a, 0, z1 - 0.06, b, 0.12, z1 + 0.06, C.dark, TK.metal);
      wallSeg(a, z1, b, z1, 0.15);
    }
    box(s.x - dg - 0.08, 0, z1 - 0.08, s.x - dg + 0.08, hgt, z1 + 0.08, C.dark, TK.metal);
    box(s.x + dg - 0.08, 0, z1 - 0.08, s.x + dg + 0.08, hgt, z1 + 0.08, C.dark, TK.metal);
    shopInterior(s, x0, x1, z0, z1);
    for (let lx = x0 + 3; lx < x1 - 1; lx += 5) { box(lx - 0.8, hgt - 0.04, (z0 + z1) / 2 - 0.8, lx + 0.8, hgt - 0.01, (z0 + z1) / 2 + 0.8, '#fff6e6', TK.lamp); lamp(lx, 0, (z0 + z1) / 2, 6, 1.3); }
  }
  function shopInterior(s, x0, x1, z0, z1) {
    const pal = {
      'apt-books': ['#b03a2e', '#1f5aa6', '#2e8b57', '#d4a017', '#6c3483', '#f0ece2'],
      'apt-toys': ['#e74c3c', '#f1c40f', '#3498db', '#2ecc71', '#e67e22', '#9b59b6'],
      'apt-pharmacy': ['#ffffff', '#2e9e3e', '#e8f5e9', '#5dade2', '#f4f6f6', '#abebc6'],
      'apt-gifts': ['#d4af37', '#c0392b', '#2471a3', '#f5cba7', '#7d3c98', '#17a589'],
      'apt-electronics': ['#1c1f24', '#2c3e50', '#bdc3c7', '#3a3f8f', '#111', '#5d6d7e'],
      'apt-bakery': ['#c49a6c', '#e8d7b9', '#8a5a2b', '#f5e6c8', '#a0522d', '#deb887'],
    }[s.id] || ['#999', '#777', '#bbb'];
    // מדפים לאורך הקיר האחורי והצדדים
    const shelf = (ax, az, bx, bz, nrm) => {
      const L2 = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / L2, uz = (bz - az) / L2;
      const cx = (ax + bx) / 2, cz = (az + bz) / 2, ry = Math.atan2(-uz, ux);
      B.box(L2, 2.4, 0.5, cx, 1.2, cz, '#e9e4da', TK.wood, ry);
      for (let lv = 0; lv < 4; lv++) {
        const y = 0.35 + lv * 0.55;
        for (let t = 0.3; t < L2 - 0.3; t += s.id === 'apt-books' ? 0.09 : 0.32) {
          const k = Math.floor((t * 7.3 + lv * 3.1) % pal.length);
          const hgt2 = s.id === 'apt-books' ? 0.24 + ((t * 13) % 0.08) : 0.18 + ((t * 5 + lv) % 0.2);
          const wdt = s.id === 'apt-books' ? 0.06 : 0.24;
          const px = ax + ux * t + nrm[0] * 0.3, pz = az + uz * t + nrm[1] * 0.3;
          B.box(wdt, hgt2, 0.22, px, y + hgt2 / 2, pz, pal[k], TK.plain, ry);
        }
      }
    };
    shelf(x0 + 0.6, z0 + 0.4, x1 - 0.6, z0 + 0.4, [0, 1]);
    shelf(x0 + 0.4, z0 + 1.2, x0 + 0.4, z1 - 1.5, [1, 0]);
    shelf(x1 - 0.4, z1 - 1.5, x1 - 0.4, z0 + 1.2, [-1, 0]);
    block(x0, z0, x1, z0 + 0.8); block(x0, z0, x0 + 0.8, z1 - 1.4); block(x1 - 0.8, z0, x1, z1 - 1.4);
    // שולחן תצוגה באמצע
    if (s.id === 'apt-bakery') {
      box(s.x - 3, 0, z0 + 3.0, s.x + 3, 0.95, z0 + 4.0, '#6b4529', TK.wood);
      gbox(s.x - 3, 0.95, z0 + 3.0, s.x + 3, 1.4, z0 + 4.0);
      for (let i = 0; i < 12; i++) B.cyl(0.12, 0.08, s.x - 2.6 + i * 0.47, 1.0, z0 + 3.5, pal[i % pal.length], TK.plain, 8);
      block(s.x - 3, z0 + 3.0, s.x + 3, z0 + 4.0);
    } else {
      box(s.x - 2.2, 0, z0 + 3.6, s.x + 2.2, 0.85, z0 + 5.2, '#e9e4da', TK.wood);
      for (let i = 0; i < 10; i++) B.box(0.3, 0.2 + (i % 3) * 0.08, 0.3, s.x - 1.8 + (i % 5) * 0.9, 0.95 + (i % 3) * 0.04, z0 + 4.0 + Math.floor(i / 5) * 0.8, pal[i % pal.length], TK.plain);
      block(s.x - 2.2, z0 + 3.6, s.x + 2.2, z0 + 5.2);
    }
    // קופה ליד הכניסה
    const kx = x0 + 2.4, kz = z1 - 2.6;
    box(kx - 1.2, 0, kz - 0.5, kx + 1.2, 1.0, kz + 0.5, C.counter, TK.marble);
    box(kx - 0.25, 1.0, kz - 0.1, kx + 0.25, 1.35, kz, C.black, TK.screen);
    block(kx - 1.2, kz - 0.5, kx + 1.2, kz + 0.5);
    spots.push({ kind: 'worker', x: kx, z: kz - 1.0, yaw: Math.PI, tag: 'shop-' + s.id });
    spots.push({ kind: 'stand', x: s.x + 1.4, z: z0 + 2.4, yaw: 0, tag: 'shop-' + s.id });
  }
  function dutyFree(s, x0, x1, z0, z1) {
    box(x0, 0.002, z0, x1, 0.012, z1, '#d9cfc0', TK.marble);
    box(x0, 5.4, z1 - 0.4, x1, 6.9, z1 + 0.05, '#13294b', TK.paint);
    sign('shop-' + s.id, s.x, 6.15, z1 + 0.07, 14, 1.3, 's', 1.3);
    for (const xx of [x0, x1]) { box(xx - 0.12, 0, z0, xx + 0.12, 6.9, z1, C.wall, TK.plaster); wallSeg(xx, z0, xx, z1, 0.3); }
    box(x0, 5.4, z0, x1, 5.55, z1, C.ceil, TK.plaster);
    const pal = ['#13294b', '#d4af37', '#8e44ad', '#c0392b', '#f5f5f5', '#1abc9c', '#e67e22'];
    for (const side of [-1, 1]) for (const gx of [5, 9.5, 14, 18.5]) {
      const cx = s.x + side * gx;
      box(cx - 1.1, 0, z0 + 3.0, cx + 1.1, 1.5, z1 - 2.6, '#f1ece2', TK.wood);
      for (let z = z0 + 3.3; z < z1 - 2.8; z += 0.36) for (const sx of [-0.8, -0.25, 0.3, 0.85]) {
        const k = Math.floor((z * 3.7 + sx * 5 + gx) % pal.length + pal.length) % pal.length;
        if ((Math.floor(z * 2.7 + sx * 3) % 3) === 0) B.cyl(0.07, 0.3, cx + sx, 1.65, z, pal[k], TK.chrome, 6);
        else B.box(0.22, 0.2, 0.22, cx + sx, 1.6, z, pal[k], TK.plain);
      }
      block(cx - 1.1, z0 + 3.0, cx + 1.1, z1 - 2.6);
      lamp(cx, 0, (z0 + z1) / 2, 6, 1.2);
    }
    for (const side of [-1, 1]) {
      const kx = s.x + side * 20, kz = z1 - 1.6;
      box(kx - 1, 0, kz - 0.5, kx + 1, 1.0, kz + 0.5, C.counter, TK.marble);
      block(kx - 1, kz - 0.5, kx + 1, kz + 0.5);
      spots.push({ kind: 'worker', x: kx, z: kz - 1.0, yaw: Math.PI, tag: 'shop-apt-dutyfree' });
    }
    for (let lx = x0 + 3; lx < x1 - 1; lx += 6) box(lx - 0.9, 5.36, (z0 + z1) / 2 - 0.9, lx + 0.9, 5.39, (z0 + z1) / 2 + 0.9, '#fff6e6', TK.lamp);
    spots.push({ kind: 'stand', x: s.x - 7.2, z: z0 + 5, yaw: Math.PI / 2, tag: 'shop-apt-dutyfree' }, { kind: 'stand', x: s.x + 11.7, z: z0 + 6, yaw: -Math.PI / 2, tag: 'shop-apt-dutyfree' });
  }
  // ---- מתחם המזון ----
  for (const f of P.food) {
    const x0 = f.x - f.w / 2 + 0.3, x1 = f.x + f.w / 2 - 0.3, z0 = f.z0, z1 = f.z1;
    box(x0, 0, z0, x1, 4.6, z0 + 0.3, '#3a3f45', TK.plaster);
    box(x0, 0, z1 - 1.0, x1, 1.05, z1, f.color, TK.paint);
    box(x0, 1.05, z1 - 1.05, x1, 1.12, z1 + 0.05, C.counter, TK.marble);
    box(x0, 4.0, z1 - 0.5, x1, 5.4, z1, '#1d2126', TK.paint);
    sign('food-' + f.id, f.x, 4.7, z1 + 0.02, f.w - 1.6, 1.15, 's', 1.3);
    box(x0 + 0.5, 2.0, z0 + 0.32, x1 - 0.5, 3.5, z0 + 0.36, C.black, TK.screen);
    sign('menu-' + f.id, f.x, 2.75, z0 + 0.38, f.w - 2, 1.4, 's', 1.1);
    for (const xx of [x0, x1]) { box(xx - 0.1, 0, z0, xx + 0.1, 5.4, z1, '#30353b', TK.plaster); }
    block(x0, z0, x1, z1);
    spots.push({ kind: 'worker', x: f.x - 1.8, z: z1 - 1.7, yaw: Math.PI, tag: 'food-' + f.id }, { kind: 'queue', x: f.x, z: z1 + 0.9, yaw: 0, tag: 'food-' + f.id });
    lamp(f.x, 3, z1, 6, 1.3);
  }
  cafeTables(P.food[0].x - 6, ZSEC + 7.4, P.food[P.food.length - 1].x + 6, ZSEC + 13.4, 'food');
  sign('foodcourt', (P.food[0].x + P.food[P.food.length - 1].x) / 2, 7.4, ZSEC + 0.4, 16, 1.6, 's');
  // ---- פינת ילדים, שירותים, חדר תפילה, טרקלין ----
  {
    const r = P.rooms.kids;
    box(r.x0, 0.004, r.z0, r.x1, 0.03, r.z1, '#5dade2', TK.carpet);
    for (const [a, b, c2, d] of [[r.x0, r.z1, r.x0 + 9, r.z1], [r.x1 - 9, r.z1, r.x1, r.z1], [r.x0, r.z0, r.x0, r.z1], [r.x1, r.z0, r.x1, r.z1]]) {
      box(Math.min(a, c2) - 0.08, 0, Math.min(b, d) - 0.08, Math.max(a, c2) + 0.08, 0.85, Math.max(b, d) + 0.08, '#f39c12', TK.fabric);
      wallSeg(a, b, c2, d, 0.2);
    }
    const soft = ['#e74c3c', '#f1c40f', '#2ecc71', '#3498db', '#9b59b6'];
    for (let i = 0; i < 9; i++) { const x = r.x0 + 2 + (i % 5) * 3.4, z = r.z0 + 2 + Math.floor(i / 5) * 3.2; box(x - 0.5, 0, z - 0.5, x + 0.5, 0.5 + (i % 2) * 0.3, z + 0.5, soft[i % 5], TK.fabric); block(x - 0.5, z - 0.5, x + 0.5, z + 0.5); }
    box(r.x1 - 6, 0, r.z0 + 1, r.x1 - 4, 2.0, r.z0 + 3, '#e74c3c', TK.paint);
    B.push(); B.at(r.x1 - 5, 0, r.z0 + 5.2, 0); B.box(1.2, 0.12, 4.4, 0, 1.0, 0, '#f1c40f', TK.paint); B.pop();
    block(r.x1 - 6, r.z0 + 1, r.x1 - 4, r.z0 + 7.4);
    sign('kids', (r.x0 + r.x1) / 2, 3.4, r.z1 + 0.2, 6, 1.0, 's');
    B.cyl(0.05, 2.6, (r.x0 + r.x1) / 2, 1.3, r.z1 + 0.15, C.steel, TK.metal, 6);
    for (let k = 0; k < 4; k++) spots.push({ kind: 'kid', x: r.x0 + 3 + k * 4.5, z: r.z0 + 6.5 + (k % 2), yaw: k, tag: 'kids' });
    lamp((r.x0 + r.x1) / 2, 0, (r.z0 + r.z1) / 2, 9, 1);
  }
  room(P.rooms.wcAir, 'wc', 's', { wc: true });
  room(P.rooms.prayer, 'prayer', 's', { prayer: true });
  room(P.rooms.lounge, 'lounge', 's', { lounge: true });
  function room(r, cell, face, opt) {
    const hgt = 4.4, dw = 1.4, d = r.door != null ? r.door : (r.x0 + r.x1) / 2;
    const zf = face === 's' ? r.z1 : r.z0;
    const fl = opt.prayer ? ['#b8895a', TK.wood] : opt.lounge ? ['#8a6a4a', TK.wood] : ['#dfe6ea', TK.tile];
    box(r.x0, 0.003, r.z0, r.x1, 0.013, r.z1, fl[0], fl[1]);
    const wc = opt.lounge ? '#2e3a46' : opt.prayer ? '#e8dcc6' : '#dfe3e6';
    for (const xx of [r.x0, r.x1]) { box(xx - 0.12, 0, r.z0, xx + 0.12, hgt, r.z1, wc, TK.plaster); wallSeg(xx, r.z0, xx, r.z1, 0.3); }
    { const zb = face === 's' ? r.z0 : r.z1; box(r.x0, 0, zb - 0.12, r.x1, hgt, zb + 0.12, wc, TK.plaster); wallSeg(r.x0, zb, r.x1, zb, 0.3); }
    for (const [a, b] of [[r.x0, d - dw], [d + dw, r.x1]]) {
      if (opt.lounge) { gbox(a, 0.05, zf - 0.03, b, hgt, zf + 0.03); box(a, 0, zf - 0.06, b, 0.12, zf + 0.06, C.dark, TK.metal); }
      else box(a, 0, zf - 0.12, b, hgt, zf + 0.12, wc, TK.plaster);
      wallSeg(a, zf, b, zf, 0.3);
    }
    box(d - dw, 2.5, zf - 0.12, d + dw, hgt, zf + 0.12, wc, TK.plaster);
    box(r.x0, hgt, r.z0, r.x1, hgt + 0.15, r.z1, C.ceil, TK.plaster);
    box(d - dw - 0.1, 0, zf - 0.16, d - dw + 0.05, 2.5, zf + 0.16, C.dark, TK.metal);
    box(d + dw - 0.05, 0, zf - 0.16, d + dw + 0.1, 2.5, zf + 0.16, C.dark, TK.metal);
    sign(cell, d, 3.3, zf + 0.16, 3.4, 0.9, face, 1.2);
    for (let lx = r.x0 + 3; lx < r.x1 - 1; lx += 5) { box(lx - 0.6, hgt - 0.04, (r.z0 + r.z1) / 2 - 0.6, lx + 0.6, hgt - 0.01, (r.z0 + r.z1) / 2 + 0.6, '#fff6e6', TK.lamp); lamp(lx, 0, (r.z0 + r.z1) / 2, 5, 1.1); }
    if (opt.wc) {
      // קיר פרטיות בתוך הדלת, כיורים ומראה
      box(d - 3, 0, zf - 2.2, d + 3, 2.6, zf - 2.0, wc, TK.tile); block(d - 3, zf - 2.2, d + 3, zf - 2.0);
      for (let i = 0; i < 3; i++) { const x = r.x0 + 1.5 + i * 1.3; box(x - 0.45, 0.8, r.z0 + 0.25, x + 0.45, 0.9, r.z0 + 0.75, '#ffffff', TK.marble); }
      box(r.x0 + 0.8, 1.2, r.z0 + 0.13, r.x0 + 5.2, 2.2, r.z0 + 0.16, '#cfd8dc', TK.chrome);
      block(r.x0 + 0.5, r.z0, r.x0 + 5.5, r.z0 + 0.8);
    }
    if (opt.prayer) {
      // ארון הקודש בקיר הצפוני, פרוכת, בימה, ספסלים, מדף ספרים
      const cx = (r.x0 + r.x1) / 2, zb = r.z0 + 0.3;
      box(cx - 1.6, 0, zb, cx + 1.6, 3.2, zb + 0.7, '#6e4a2c', TK.wood);
      box(cx - 1.25, 0.5, zb + 0.7, cx + 1.25, 2.9, zb + 0.74, '#1d2f5e', TK.fabric);
      box(cx - 1.25, 2.75, zb + 0.74, cx + 1.25, 2.85, zb + 0.76, '#d4af37', TK.chrome);
      box(cx - 1.25, 0.55, zb + 0.74, cx + 1.25, 0.62, zb + 0.76, '#d4af37', TK.chrome);
      box(cx - 0.22, 1.5, zb + 0.75, cx + 0.22, 2.0, zb + 0.77, '#d4af37', TK.chrome);
      box(cx - 0.4, 3.4, zb + 0.2, cx + 0.4, 3.6, zb + 0.6, '#ff8a3d', TK.glow);                    // נר תמיד
      box(cx - 1.6, 0, zb, cx + 1.6, 0.25, zb + 1.4, '#8a6a4a', TK.wood);
      block(cx - 1.6, zb, cx + 1.6, zb + 1.4);
      const bz = r.z0 + 4.2;
      box(cx - 1.0, 0, bz - 0.7, cx + 1.0, 1.15, bz + 0.7, '#7a5232', TK.wood);
      box(cx - 1.05, 1.15, bz - 0.75, cx + 1.05, 1.2, bz + 0.75, '#1d2f5e', TK.fabric);
      block(cx - 1.0, bz - 0.7, cx + 1.0, bz + 0.7);
      for (const side of [-1, 1]) for (let row = 0; row < 3; row++) {
        const z = r.z0 + 3.2 + row * 1.6, xa = cx + side * 2.2, xb = cx + side * 8.6;
        box(Math.min(xa, xb), 0.42, z - 0.22, Math.max(xa, xb), 0.47, z + 0.22, '#8a5a2b', TK.wood);
        box(Math.min(xa, xb), 0.47, z - 0.26, Math.max(xa, xb), 0.95, z - 0.2, '#8a5a2b', TK.wood);
        box(Math.min(xa, xb), 0.85, z + 0.18, Math.max(xa, xb), 0.9, z + 0.34, '#8a5a2b', TK.wood);
        block(Math.min(xa, xb), z - 0.3, Math.max(xa, xb), z + 0.35);
        for (let k = 0; k < 4; k++) spots.push({ kind: 'sit', x: Math.min(xa, xb) + 0.8 + k * 1.6, z, yaw: Math.PI, tag: 'prayer' });
      }
      const sx = r.x1 - 0.5;
      box(sx - 0.4, 0, r.z0 + 1, sx, 2.2, r.z0 + 7, '#6e4a2c', TK.wood);
      for (let lv = 0; lv < 4; lv++) for (let z = r.z0 + 1.2; z < r.z0 + 6.8; z += 0.1) B.box(0.24, 0.26, 0.07, sx - 0.2, 0.3 + lv * 0.5, z, ['#1d2f5e', '#5b2c2c', '#2d3e2d', '#3b2a1a'][Math.floor(z * 10) % 4], TK.plain);
      block(sx - 0.4, r.z0 + 1, sx, r.z0 + 7);
    }
    if (opt.lounge) {
      for (let i = 0; i < 6; i++) {
        const x = r.x0 + 3 + (i % 3) * 7, z = r.z0 + 3 + Math.floor(i / 3) * 4.5;
        for (const dx of [-0.9, 0.9]) {
          box(x + dx - 0.45, 0, z - 0.45, x + dx + 0.45, 0.45, z + 0.45, '#7a3b2e', TK.fabric);
          box(x + dx - 0.45, 0.45, z - 0.45, x + dx + 0.45, 0.95, z - 0.25, '#7a3b2e', TK.fabric);
          spots.push({ kind: 'sit', x: x + dx, z, yaw: Math.PI, tag: 'lounge' });
        }
        B.cyl(0.4, 0.5, x, 0.25, z + 1.0, '#3b2a1a', TK.wood, 12);
        block(x - 1.4, z - 0.5, x + 1.4, z + 1.4);
      }
      box(r.x1 - 3, 0, r.z0 + 1, r.x1 - 0.5, 1.0, r.z1 - 3, '#3b2a1a', TK.wood);
      block(r.x1 - 3, r.z0 + 1, r.x1 - 0.5, r.z1 - 3);
      spots.push({ kind: 'worker', x: r.x1 - 1.5, z: (r.z0 + r.z1) / 2 - 1, yaw: -Math.PI / 2, tag: 'lounge' });
    }
  }

  // ---- השערים ----
  for (const g of P.gates) {
    const rx = g.rot ? g.rot.x : g.x - 12;
    // דלפק השער ליד דלת השרוול
    const dx = rx + 3.6, dz = 49.6;
    box(dx - 1.4, 0, dz - 0.4, dx + 1.4, 1.05, dz + 0.4, C.counter, TK.marble);
    box(dx - 1.4, 1.05, dz - 0.45, dx + 1.4, 1.1, dz + 0.45, AIRLINES[g.airline] ? AIRLINES[g.airline].color : '#335', TK.paint);
    box(dx - 0.3, 1.1, dz + 0.02, dx + 0.3, 1.5, dz + 0.1, C.black, TK.screen);
    block(dx - 1.4, dz - 0.4, dx + 1.4, dz + 0.4);
    spots.push({ kind: 'worker', x: dx, z: dz + 0.95, yaw: 0, tag: 'gate-' + g.gate });
    // שלט השער על עמוד + מסך השער
    B.cyl(0.08, 4.6, dx + 2.4, 2.3, dz, C.steel, TK.metal, 8);
    box(dx + 0.6, 4.0, dz - 0.15, dx + 4.2, 5.4, dz + 0.15, C.black, TK.screen);
    sign('gate-' + g.gate, dx + 2.4, 4.7, dz - 0.17, 3.4, 1.27, 'n', 1.3);
    signs.push({ cell: 'gscreen-' + g.gate, x: dx + 2.4, y: 3.2, z: dz - 0.12, w: 1.8, h: 0.9, face: 'n', glow: 1.4, dynamic: true });
    box(dx + 1.45, 2.7, dz - 0.1, dx + 3.35, 3.7, dz + 0.0, C.black, TK.screen);
    // שטיח ומושבים
    const sx0 = g.x - (g.cls === 'E' ? 8 : 5), sx1 = g.x + (g.cls === 'E' ? 20 : 15);
    box(sx0 - 1, 0.003, 43.0, sx1 + 1, 0.012, 48.9, C.carpet, TK.carpet);
    for (const z of [43.9, 45.6, 47.3]) {
      const n = Math.floor((sx1 - sx0 - 2) / 0.62 / 2);
      seatRow(sx0, z, n, 1, 'gate-' + g.gate);
      seatRow(sx0 + n * 0.62 + 1.6, z, n, 1, 'gate-' + g.gate);
    }
    lamp(g.x + 4, 0, 46, 10, 0.9);
    if (g.gate % 2 === 0) planter(g.x - (g.cls === 'E' ? 11 : 8), 46, 1);
  }
  // שלטי כיוון בצד המטוסים
  sign('to-west', -30, 6.2, 36.5, 10, 1.3, 's'); sign('to-east', 30, 6.2, 36.5, 10, 1.3, 's');
  sign('to-west', -120, 6.2, 36.5, 10, 1.3, 's'); sign('to-east', 120, 6.2, 36.5, 10, 1.3, 's');
  for (const x of [-30, 30, -120, 120]) { box(x - 5.2, 5.5, 36.35, x + 5.2, 6.95, 36.45, C.black, TK.screen); B.rod([x - 4, 6.95, 36.4], [x - 4, H - 1.6, 36.4], 0.03, C.steel); B.rod([x + 4, 6.95, 36.4], [x + 4, H - 1.6, 36.4], 0.03, C.steel); }
  // לוח היציאות בצד המטוסים
  box(-6.3, 6.3, 37.95, 6.3, 12.2, 38.25, C.black, TK.screen);
  signs.push({ cell: 'board', x: 0, y: 9.25, z: 38.27, w: 12, h: 5.6, face: 's', glow: 1.4, dynamic: true });
  for (const dx of [-5, 5]) B.rod([dx, 12.2, 38.1], [dx, H - 1.6, 38.1], 0.04, C.steel, TK.metal, 6);
  // מסועי ההליכה
  for (const w of P.walkways) {
    box(w.x0, 0, w.z0, w.x1, 0.06, w.z1, '#3d4248', TK.metal);
    for (let x = w.x0 + 0.2; x < w.x1; x += 0.25) box(x, 0.06, w.z0 + 0.1, x + 0.1, 0.065, w.z1 - 0.1, '#5a6068', TK.chrome);
    box(w.x0, 0.06, w.z0, w.x1, 0.07, w.z0 + 0.08, C.yellow, TK.paint); box(w.x0, 0.06, w.z1 - 0.08, w.x1, 0.07, w.z1, C.yellow, TK.paint);
    for (const xe of [w.x0, w.x1]) box(xe - 0.6, 0, w.z0 - 0.1, xe + 0.6, 0.075, w.z1 + 0.1, '#9aa3ab', TK.chrome);
  }
  // עציצים בצד המטוסים
  for (const x of [-104, 104, -175, 175]) planter(x, 37.2, 1.1);
  // נוסעים שהולכים לאורך המעבר (מסלולים)
  for (let k = 0; k < 6; k++) spots.push({ kind: 'walk', x: -180 + k * 70, z: 35.6 + (k % 3) * 0.9, yaw: k % 2 ? Math.PI / 2 : -Math.PI / 2, tag: 'walk' });
  for (let k = 0; k < 3; k++) spots.push({ kind: 'walk', x: -60 + k * 60, z: 9 + k * 2.5, yaw: k % 2 ? Math.PI / 2 : -Math.PI / 2, tag: 'walkLand' });

  // ================= בחוץ =================
  outside(B, P, L, lamps);

  const main = B.build();
  bake(main, lamps);
  return { main, glass: Gb.build(), signs, colliders: { segs, boxes }, spots, lamps, tris: B.tris + Gb.tris };
}

// הנוף מבעד לחלונות: הרחבה (בטון בלוחות), קווי ההסעה הצהובים, המסלול, הדשא, ההאנגרים ומגדל הפיקוח, עמודי תאורה;
// מצפון — הכביש, החניה ובניינים רחוקים. הכול פשוט וזול (רואים מרחוק, מבעד לזכוכית).
function outside(B, P, L, lamps) {
  const box = (x0, y0, z0, x1, y1, z1, c, k) => B.box(x1 - x0, y1 - y0, z1 - z0, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, c, k);
  const quadUp = (x0, z0, x1, z1, y, c, k) => B.quad([x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0], [0, 1, 0], c, k);
  const OZ = P.OZ, OX = P.OX;
  const zTaxi = L.taxi.z - OZ, zRw = L.runway.z - OZ, rwW = L.runway.w;
  // הרחבה: רשת (לכתמי האור של עמודי התאורה בלילה)
  const zA1 = zTaxi + L.taxi.w / 2;
  for (let x = -300; x < 300; x += 10) for (let z = ZWIN + 0.3; z < zA1; z += 10) quadUp(x, z, x + 10, Math.min(zA1, z + 10), -0.05, '#bdbcb6', TK.apron);
  quadUp(-900, zA1, 900, zRw - rwW / 2 - 1, -0.06, '#7f9a5c', TK.grass);
  quadUp(-900, zRw - rwW / 2 - 1, 900, zRw + rwW / 2 + 1, -0.05, '#4a4c50', TK.asphalt);
  quadUp(-900, zRw + rwW / 2 + 1, 900, 1500, -0.06, '#7f9a5c', TK.grass);
  quadUp(-900, ZWIN + 0.3, -300, zA1, -0.06, '#7f9a5c', TK.grass);
  quadUp(300, ZWIN + 0.3, 900, zA1, -0.06, '#7f9a5c', TK.grass);
  // מסלול: קו אמצע מקווקו וקווי שוליים
  for (let x = -880; x < 880; x += 60) box(x, -0.04, zRw - 0.45, x + 30, -0.035, zRw + 0.45, '#f2f2f0', TK.paint);
  for (const s of [-1, 1]) box(-880, -0.04, zRw + s * (rwW / 2 - 1.5) - 0.4, 880, -0.035, zRw + s * (rwW / 2 - 1.5) + 0.4, '#f2f2f0', TK.paint);
  // קווי ההסעה הצהובים (מהפריסה של שדה התעופה)
  for (const ln of L.lines) {
    for (let i = 0; i + 1 < ln.length; i++) {
      const ax = ln[i][0] - OX, az = ln[i][1] - OZ, bx = ln[i + 1][0] - OX, bz = ln[i + 1][1] - OZ;
      if (az < ZWIN && bz < ZWIN) continue;
      const len = Math.hypot(bx - ax, bz - az); if (len < 0.01) continue;
      B.box(len, 0.01, 0.3, (ax + bx) / 2, -0.03, (az + bz) / 2, '#f2c230', TK.paint, Math.atan2(-(bz - az), bx - ax));
    }
  }
  // קווי עצירה וחניות
  for (const g of P.gates) box(g.x - 3, -0.03, ZWIN + 6, g.x + 3, -0.025, ZWIN + 6.4, '#f2f2f0', TK.paint);
  // עמודי תאורה ברחבה
  for (let x = -260; x <= 260; x += 65) {
    const z = zTaxi - 16;
    B.cyl(0.25, 24, x, 12, z, '#9aa3ab', TK.metal, 8);
    box(x - 1.6, 23.6, z - 0.5, x + 1.6, 24.4, z + 0.5, '#fff1d0', TK.glow);
    lamps.push({ x, y: 0, z, r: 28, i: 0.55, out: true });
  }
  // ההאנגרים ומגדל הפיקוח (מהפריסה), בניינים רחוקים מצפון
  if (L.tower) {
    const tx = L.tower.x - OX, tz = L.tower.z - OZ, th = L.tower.h || 44;
    B.cyl(2.4, th - 8, tx, (th - 8) / 2, tz, '#f1f1ee', TK.plaster, 12);
    B.cyl(7, 4.2, tx, th - 4, tz, '#4a7a8f', TK.chrome, 12);
    B.cyl(7.6, 1.2, tx, th - 1.4, tz, '#e9e4da', TK.plaster, 12);
    box(tx - 0.3, th + 6.5, tz - 0.3, tx + 0.3, th + 7.1, tz + 0.3, '#ff2a1a', TK.glow);
  }
  for (let i = 0; i < 3; i++) box(-420 - i * 75, 0, 20, -360 - i * 75, 22, 110, '#c9ccd0', TK.metal);
  // צפון: כביש הגישה, מדרכה, חניה ובניינים רחוקים
  quadUp(-900, -400, 900, -0.3, -0.04, '#55585c', TK.asphalt);
  box(-900, -0.04, -7.5, 900, 0.12, -0.3, '#c9c4ba', TK.plaster);
  for (let x = -880; x < 880; x += 12) box(x, -0.03, -16.2, x + 6, -0.025, -15.9, '#f2f2f0', TK.paint);
  for (let i = 0; i < 26; i++) {
    const x = -560 + i * 45 + ((i * 37) % 17), z = -150 - ((i * 53) % 100), w = 26 + ((i * 29) % 22), h = 18 + ((i * 41) % 60);
    box(x - w / 2, 0, z - 12, x + w / 2, h, z + 12, ['#d8d2c4', '#c7cfd6', '#e1d6c2', '#b9c2c9'][i % 4], TK.facade);
  }
  for (let x = -120; x <= 120; x += 40) {
    B.cyl(0.15, 9, x, 4.5, -9, '#7d868e', TK.metal, 6);
    box(x - 0.8, 8.8, -9.4, x + 0.8, 9.1, -8.6, '#fff1d0', TK.glow);
  }
}

// אור אפוי: לכל קודקוד — סכום כתמי האור של המנורות הקרובות (רשת חיפוש של 16 מ'). yHi — מעליו (תקרה) האור חלש יותר
export function bake(g, lamps, yHi = 6) { bakeLamps(g, lamps, (z) => z > 52.2 || z < -0.4, yHi); }
// משותף לקניון (city/mall): isOut(z, x) — האם הקודקוד "בחוץ" (מקבל רק מנורות out)
// r4-stall-doors: רשת צפופה יותר (8 מ'), מערכי Float64 במקום אובייקטים, וקודקודים עם אותה נקודה (פינות משותפות של קופסה,
// למעלה ולמטה) — מחושבים פעם אחת. אותה תוצאה, פי כמה מהר.
export function bakeLamps(g, lamps, isOut = () => false, yHi = 6) {
  const pos = g.attributes.position.array, bk = g.attributes.aBake.array, nor = g.attributes.normal.array;
  const CS = 8, REACH = Math.sqrt(2.6), grid = new Map();
  const key = (i, j) => (i + 4096) * 16384 + (j + 4096);
  lamps.forEach((l, idx) => {
    const r = l.r * REACH;
    for (let i = Math.floor((l.x - r) / CS); i <= Math.floor((l.x + r) / CS); i++) for (let j = Math.floor((l.z - r) / CS); j <= Math.floor((l.z + r) / CS); j++) {
      const k = key(i, j); let a = grid.get(k); if (!a) grid.set(k, a = []); a.push(idx);
    }
  });
  const N = lamps.length, LX = new Float64Array(N), LZ = new Float64Array(N), L2 = new Float64Array(N), LI = new Float64Array(N), LO = new Uint8Array(N);
  lamps.forEach((l, i) => { LX[i] = l.x; LZ[i] = l.z; L2[i] = l.r * l.r; LI[i] = l.i; LO[i] = l.out ? 1 : 0; });
  // סכום האור בנקודה (x, z) — זיכרון קטן לפי הנקודה (קופסה: 4 נקודות שונות ל-36 קודקודים)
  const MEM = 64, mx = new Float64Array(MEM).fill(NaN), mz = new Float64Array(MEM), ms = new Float64Array(MEM); let mi = 0;
  const sumAt = (x, z) => {
    for (let i = 0; i < MEM; i++) if (mx[i] === x && mz[i] === z) return ms[i];
    const list = grid.get(key(Math.floor(x / CS), Math.floor(z / CS)));
    let s = 0;
    if (list) {
      const out = isOut(z, x) ? 1 : 0;
      for (let q = 0; q < list.length; q++) {
        const i = list[q];
        if (LO[i] !== out) continue;
        const dx = x - LX[i], dz = z - LZ[i], d2 = dx * dx + dz * dz, r2 = L2[i];
        if (d2 > r2 * 2.6) continue;
        s += Math.exp(-d2 / r2) * LI[i];
      }
    }
    mx[mi] = x; mz[mi] = z; ms[mi] = s; mi = (mi + 1) % MEM;
    return s;
  };
  for (let v = 0, n = bk.length; v < n; v++) {
    const s = sumAt(pos[v * 3], pos[v * 3 + 2]);
    if (s) bk[v] = Math.min(1.6, s * (nor[v * 3 + 1] > 0.5 ? 1 : 0.55) * (pos[v * 3 + 1] > yHi ? 0.4 : 1)); // בלי מנורה קרובה — נשאר כמו שהיה
    else if (grid.has(key(Math.floor(pos[v * 3] / CS), Math.floor(pos[v * 3 + 2] / CS)))) bk[v] = 0;
  }
  g.attributes.aBake.needsUpdate = true;
}
