// הבית של יוסף — הפנים (נבנה רק כשנכנסים, ומשוחרר ביציאה):
// רצפות (פרקט/אריחים), תקרות, ליבת הקירות עם הפתחים (טיח), פנלים, משקופים ודלתות פתוחות, חלונות שקופים,
// מדרגות U בין הקומות, שני מטבחים, רהיטים מהתוכנית, מנורות תקרה.
// r4-gfx-inside2: הבונה והחומר של inside.js (interior_surf), ואור אפוי לכל קומה (createBake): המנורה של כל חדר, צל מגע לכל רהיט,
// קירות ואור יום מהחלונות. העיצוב של הבית לא השתנה — רק החומרים, האור והחפצים הקטנים.
// מחזיר גם את נתוני ההליכה: קטעי קיר להתנגשות, רהיטים, משטחים.
import { K, pointIn } from './geom.js';
import { createBake } from '../../shared/interior_surf.js';
import { createInside, bakeFloors, bakeData, S as SK } from './inside.js';
import * as Pr from './props.js';
import { LEVEL, WALL_H } from './plan.js';
import { addFurniture } from './furniture.js';

const C = {
  plaster: 0xebe4d8, ceiling: 0xf2eee6, skirting: 0xd2c8b7, oakFloor: 0xc9a77c, tile: 0xd9d2c5, bathTile: 0xe3ded4,
  frame: 0xb28e65, leaf: 0xe8e2d8, brass: 0xb3a282, marble: 0xe3dfd5, concrete: 0xcfcac0, rail: 0x353a36, sill: 0xe5ddcd,
  winFrame: 0x3a3f3c,
};
const BIG = new Set(['bed', 'sofa', 'table', 'desk', 'wardrobe', 'bookcase', 'cabinet', 'oven', 'fridge', 'washer', 'toilet', 'vanity', 'shower', 'bathtub', 'kitchenRun', 'banquette', 'armchair']);

// הצבע של כל חדר: [החלק התחתון של הקיר, החלק העליון]. הקיר מחולק בגובה 0.95 מ' בפס עץ, כמו בבית אמיתי שצבעו אותו באהבה
const DADO = 0.95;
const PAINT = [
  [/בנים/, 0x9db8c9, 0xe3e9e7], [/בנות/, 0xdcb5a3, 0xf2e4d8], [/הורים/, 0xa3b09b, 0xeae8d9], [/אורחים/, 0xb2a8b8, 0xece5e1],
  [/משחקים/, 0xcf9f7e, 0xf2e2cb], [/פרוזדור|מבוא/, 0xcdb487, 0xf2e7d0], [/סלון/, 0x9bb09f, 0xf0e8d5], [/מחסן/, 0xb7ab97, 0xe6decf],
];
const paint = (rm) => (PAINT.find((p) => p[0].test(rm.label)) || [0, 0x9aa88f, 0xece3cf]);

const isBath = (l) => /שרות|Bathroom|רחצה|כביסה/i.test(l);

export function buildInterior(plan) {
  const B = createInside(60000);
  let X0 = 1e9, Z0 = 1e9, X1 = -1e9, Z1 = -1e9;
  for (const F of [plan.floors.basement, plan.floors.ground]) for (const r of F.indoor) for (const p of r.poly) { X0 = Math.min(X0, p[0]); X1 = Math.max(X1, p[0]); Z0 = Math.min(Z0, p[1]); Z1 = Math.max(Z1, p[1]); }
  const Bk = createBake({ x0: X0, z0: Z0, x1: X1, z1: Z1, floors: bakeFloors([LEVEL.basement, LEVEL.ground]), cell: 0.13 });
  const S = plan.stair;
  const colliders = { basement: [], ground: [] }; // קטעים [ax,az,bx,bz,r]
  const boxes = { basement: [], ground: [] };     // רהיטים: {x,z,hw,hd,c,s}
  let lamps = 0;

  for (const F of [plan.floors.basement, plan.floors.ground]) {
    const y0 = F.y0, fi = F.id === 'ground' ? 1 : 0;
    // --- רצפות ותקרות ---
    for (const r of F.rooms) {
      if (!r.indoor && !r.balcony) continue;
      if (r.balcony) continue; // המרפסת — במעטפת
      const holeHere = F.id === 'ground' && S.hole.every((p) => pointIn(p[0], p[1], r.poly));
      const kitchenUp = F.id === 'ground' && /מטבח/.test(r.label);
      const tile = isBath(r.label) || kitchenUp;
      const col = isBath(r.label) ? C.bathTile : tile ? C.tile : C.oakFloor;
      B.flat(r.poly, y0 + 0.002, col, tile ? K.tile : SK.planks, true, holeHere ? [S.hole] : []);
      const ceilHole = F.id === 'basement' && S.hole.every((p) => pointIn(p[0], p[1], r.poly));
      B.flat(r.poly, y0 + WALL_H, C.ceiling, K.plaster, false, ceilHole ? [S.hole] : []);
      // מנורה במרכז החדר
      const [cx, cz] = r.center;
      const xs = r.poly.map((p) => p[0]), zs = r.poly.map((p) => p[1]), bb = [Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)];
      Bk.lamp(cx, cz, { w: 0.4, d: 0.4, h: 2.2, I: 0.5 + Math.min(0.3, r.area * 0.012), r: 6, f: fi, room: bb }); lamps++;
      if (r.area > 40) for (const q of [-0.3, 0.3]) Bk.lamp(cx, cz + (bb[3] - bb[1]) * q, { h: 2.6, I: 0.4, r: 5, f: fi, room: bb, shape: false });
      B.at(cx, y0, cz, 0);
      addFurniture(B, 'ceilingLamp', 0.4, 0.4, WALL_H, { drop: 0.55 });
      B.pop();
    }
    // --- קירות: ליבה עם חורים לפתחים ---
    for (const w of F.walls) {
      if (w.h < 2) {
        if (F.id === 'ground') colliders.ground.push([w.ax, w.az, w.bx, w.bz, w.t / 2]);
        continue;
      }
      const H = WALL_H;
      const holes = w.holes;
      const xs = [0, w.len, ...holes.flatMap((h) => [h.a, h.b])].sort((a, b) => a - b);
      const ys = [0, H, ...holes.flatMap((h) => [h.lo, h.hi])].filter((y) => y >= 0 && y <= H).sort((a, b) => a - b);
      const ry = Math.atan2(-w.uz, w.ux);
      for (let i = 0; i < xs.length - 1; i++) for (let j = 0; j < ys.length - 1; j++) {
        const a = xs[i], b = xs[i + 1], lo = ys[j], hi = ys[j + 1];
        if (b - a < 0.002 || hi - lo < 0.002) continue;
        const xm = (a + b) / 2, ym = (lo + hi) / 2;
        if (holes.some((h) => xm > h.a && xm < h.b && ym > h.lo && ym < h.hi)) continue;
        B.box(b - a + 0.001, hi - lo + 0.001, w.t, w.ax + w.ux * xm, y0 + ym, w.az + w.uz * xm, C.plaster, K.plaster, ry, { bottom: true, pz: true, nz: true });
        for (const q of [-1, 1]) { // שתי הפאות: אריחים בחדרי רחצה, טיח בשאר
          const o = (q * w.t) / 2, nx = w.nx * q, nz = w.nz * q, rm = F.roomAt(w.ax + w.ux * xm + nx * (w.t / 2 + 0.15), w.az + w.uz * xm + nz * (w.t / 2 + 0.15)), bath = rm && rm.indoor && isBath(rm.label);
          const wl = (l, h2, c, kk) => B.wall(w.ax + w.ux * a + w.nx * o, w.az + w.uz * a + w.nz * o, w.ax + w.ux * b + w.nx * o, w.az + w.uz * b + w.nz * o, y0 + l, y0 + h2, nx, nz, c, kk, a, w.len, l, H);
          if (bath || !rm || !rm.indoor) { wl(lo, hi, bath ? C.bathTile : C.plaster, bath ? K.tile : K.plaster); continue; }
          const pc = paint(rm);
          if (lo < DADO) wl(lo, Math.min(hi, DADO), pc[1], K.plaster);
          if (hi > DADO) wl(Math.max(lo, DADO), hi, pc[2], K.plaster);
          if (lo <= DADO && hi > DADO) B.box(b - a, 0.055, 0.022, w.ax + w.ux * xm + nx * (w.t / 2 + 0.011), y0 + DADO, w.az + w.uz * xm + nz * (w.t / 2 + 0.011), C.frame, K.wood, ry);
          if (hi > H - 0.01) B.box(b - a, 0.07, 0.04, w.ax + w.ux * xm + nx * (w.t / 2 + 0.02), y0 + H - 0.035, w.az + w.uz * xm + nz * (w.t / 2 + 0.02), 0xf7f2e8, K.lacquer, ry);
        }
      }
      // פנלים (משני הצדדים), מופסקים בדלתות
      const cuts = [0, w.len, ...holes.filter((h) => h.lo < 0.15).flatMap((h) => [h.a, h.b])].sort((a, b) => a - b);
      for (let i = 0; i < cuts.length - 1; i++) {
        const xm = (cuts[i] + cuts[i + 1]) / 2;
        if (holes.some((h) => h.lo < 0.15 && xm > h.a && xm < h.b)) continue;
        if (cuts[i + 1] - cuts[i] < 0.01) continue;
        B.box(cuts[i + 1] - cuts[i], 0.07, w.t + 0.016, w.ax + w.ux * xm, y0 + 0.035, w.az + w.uz * xm, C.skirting, K.lacquer, ry, { bottom: true });
        // התנגשות: הקטע הזה של הקיר
        const ax = w.ax + w.ux * cuts[i], az = w.az + w.uz * cuts[i], bx = w.ax + w.ux * cuts[i + 1], bz = w.az + w.uz * cuts[i + 1];
        colliders[F.id].push([ax, az, bx, bz, w.t / 2]); Bk.wall(ax, az, bx, bz, { f: fi, k: 0.4 });
      }
      // פתחים
      for (const h of holes) {
        if (h.bay.wall !== w) continue;
        opening(B, w, h, y0, F, Bk, fi);
        // פתח לחלון — גם הוא חוסם (לא עוברים דרך חלון); זכוכית/דלת חוץ — חוסמת
        const exteriorDoor = w.outSide !== 0 && w.outSide !== 2;
        if (h.lo >= 0.15 || exteriorDoor) {
          colliders[F.id].push([w.ax + w.ux * h.a, w.az + w.uz * h.a, w.ax + w.ux * h.b, w.az + w.uz * h.b, w.t / 2]);
        }
      }
    }
    // --- רהיטים מהתוכנית ---
    const seen = new Set();
    for (const it of F.furniture) {
      const [kind, x, ny, zb, ang, w, d, h] = it;
      const z = -ny, key = kind + x.toFixed(2) + ny.toFixed(2);
      if (seen.has(key)) continue; seen.add(key); // פריט כפול במודל
      // המטבח העליון נבנה מחדש (כמו בגרסה 2 של המודל): מוחקים את פריטי המקור באזור
      if (F.id === 'ground' && x > -6.74 && x < -2.25 && z < -5.6 && z > -9.56) continue;
      placeItem(B, boxes[F.id], kind, x, y0 + zb, z, ang, w, d, h, kind === 'art' ? { y: h / 2 + 0.05 } : {});
    }
  }

  // --- המטבחים ---
  const Bm = boxes.basement, Gm = boxes.ground;
  // מרתף: ריצה ראשית לאורך הקיר המערבי (3.7 מ') וחזרה לאורך הקיר הדרומי (3.6 מ'), כמו במודל
  placeItem(B, Bm, 'kitchenRun', -7.478, 0, 5.108, Math.PI / 2, 3.7, 0.6, 0.9, { sink: 0.3, hob: -1.2, upper: false });
  placeItem(B, Bm, 'kitchenRun', -5.378, 0, 6.658, Math.PI, 3.6, 0.6, 0.9, { sink: 0.7, hob: -0.9, upper: false });
  placeItem(B, Bm, 'oven', -4.18 + 0.32, 0, 6.66, Math.PI, 0.62, 0.62, 2.3, {});
  placeItem(B, Bm, 'fridge', -5.3, 0, 4.0, 0, 0.9, 0.7, 1.95, {});
  placeItem(B, Bm, 'table', -5.4, 0, 2.6, 0, 1.8, 0.95, 0.75, {});
  for (const [cx, cz, a] of [[-5.9, 1.95, 0], [-4.9, 1.95, 0], [-5.9, 3.25, Math.PI], [-4.9, 3.25, Math.PI]]) placeItem(B, Bm, 'chair', cx, 0, cz, a, 0.45, 0.5, 0.9, {});
  // קומת הקרקע: מטבח L בפינה הצפונית־מזרחית, מקרר, ספה צפונית ופינת אוכל דרומית
  placeItem(B, Gm, 'kitchenRun', -3.14, LEVEL.ground, -9.19, 0, 1.58, 0.6, 0.9, { hob: -0.5, sink: null, upper: true });
  placeItem(B, Gm, 'kitchenRun', -2.65, LEVEL.ground, -8.12, -Math.PI / 2, 1.42, 0.6, 0.9, { sink: 0.1, hob: null, upper: true });
  placeItem(B, Gm, 'fridge', -2.655, LEVEL.ground, -7.08, -Math.PI / 2, 0.64, 0.62, 2.03, {});
  placeItem(B, Gm, 'sofa', -5.35, LEVEL.ground, -9.12, 0, 2.3, 0.9, 0.8, {});
  placeItem(B, Gm, 'rug', -5.35, LEVEL.ground, -7.9, 0, 2.2, 1.6, 0.01, {});
  placeItem(B, Gm, 'table', -5.35, LEVEL.ground, -7.75, 0, 0.9, 0.55, 0.42, {});
  placeItem(B, Gm, 'table', -4.4, LEVEL.ground, -5.6, 0, 1.6, 0.9, 0.75, {});
  for (const [cx, cz, a] of [[-4.85, -6.2, 0], [-3.95, -6.2, 0], [-4.85, -5.0, Math.PI], [-3.95, -5.0, Math.PI]]) placeItem(B, Gm, 'chair', cx, LEVEL.ground, cz, a, 0.45, 0.5, 0.9, {});
  // שטיחים בסלון ובחדר המשפחה במרתף
  placeItem(B, Bm, 'rug', -3.0, 0, -2.7, 0, 2.6, 1.9, 0.01, {});
  placeItem(B, Bm, 'rug', -2.0, 0, 4.2, 0, 2.4, 1.8, 0.01, {});

  // --- המדרגות הפנימיות ---
  stairs(B, S, colliders);

  // --- החיים בבית: שולחן שבת, כלי מטבח, ספרים, צעצועים ---
  extras(B, Bk);
  wallArt(B, plan, boxes);
  for (const [f, L] of [[0, boxes.basement], [1, boxes.ground]]) for (const b of L) Bk.box(b.x, b.z, b.hw * 0.95, b.hd * 0.95, { yaw: Math.atan2(b.s, b.c), k: /table|desk/.test(b.kind) ? 0.5 : 0.8, soft: 0.34, f });
  Bk.box((S.xLeft + S.xRight) / 2, (S.zN + S.zS) / 2, (S.xRight - S.xLeft) / 2, (S.zS - S.zN) / 2, { k: 0.5, soft: 0.4, f: 0 });

  return {
    tris: B.tris, main: B.build(), glass: B.buildGlass(), bake: bakeData(Bk),
    colliders, boxes, lamps,
  };
}

function placeItem(B, list, kind, x, y, z, ang, w, d, h, opt) {
  B.at(x, y, z, ang);
  addFurniture(B, kind, w, d, h, opt);
  B.pop();
  if (BIG.has(kind)) {
    const pad = kind === 'toilet' || kind === 'vanity' ? 0.0 : 0.02;
    list.push({ x, z, hw: w / 2 + pad, hd: d / 2 + pad, c: Math.cos(ang), s: Math.sin(ang), kind, top: y + h }); // top — למצלמת הפנים
  }
}

// פתח מבפנים: משקוף/מסגרת, דלת פתוחה (פנים) או זכוכית שקופה (חלון/דלת זכוכית), אדן
function opening(B, w, h, y0, F, Bk, fi) {
  const width = h.b - h.a, height = h.hi - h.lo;
  if (width < 0.15 || height < 0.2) return;
  const xm = (h.a + h.b) / 2;
  const ry = Math.atan2(-w.uz, w.ux);
  B.at(w.ax + w.ux * xm, y0 + h.lo, w.az + w.uz * xm, ry);
  const isWin = h.bay.kind === 'window';
  const glassDoor = /technal_34|technal_19|13812/.test(h.bay.id);
  const outer = w.outSide === 1 || w.outSide === -1;
  if (isWin || glassDoor) {
    // אדן פנימי + זכוכית שקופה במקום של המסגרת החיצונית
    if (isWin) B.box(width + 0.04, 0.03, w.t + 0.05, 0, -0.015, 0, C.sill, K.marble);
    for (const sx of [-1, 1]) B.box(0.02, height, w.t + 0.01, sx * (width / 2 - 0.01), height / 2, 0, C.plaster, K.plaster, 0, { top: true, bottom: true });
    B.box(width, 0.02, w.t + 0.01, 0, height - 0.01, 0, C.plaster, K.plaster);
    if (outer) {
      const fo = w.outSide * ((w.t + 0.05) / 2 - 0.09);
      B.pane(width - 0.12, height - 0.12, 0, height / 2, fo, 0.07, 0.13);
      // הכנף מבפנים, וילון, ואור היום
      const qi = -w.outSide, zi = qi * (w.t / 2 + 0.05), top = height + 0.12, ph = h.lo < 0.3 ? height + 0.06 : height + 0.26, cw = Math.min(0.34, width * 0.26);
      for (const sx of [-1, 1]) B.box(0.05, height, 0.04, sx * (width / 2 - 0.04), height / 2, fo + qi * 0.03, C.leaf, K.lacquer); for (const yy of [0.03, height - 0.03]) B.box(width - 0.06, 0.05, 0.04, 0, yy, fo + qi * 0.03, C.leaf, K.lacquer); if (width > 0.8) B.box(0.05, height, 0.045, 0, height / 2, fo + qi * 0.03, C.leaf, K.lacquer);
      const mid = [w.ax + w.ux * xm + w.nx * qi * (w.t / 2 + 0.2), w.az + w.uz * xm + w.nz * qi * (w.t / 2 + 0.2)], rm = F.roomAt(mid[0], mid[1]);
      if (width > 0.7 && y0 + h.lo + top < y0 + WALL_H && !(rm && isBath(rm.label))) { for (const sx of [-1, 1]) { B.at(sx * (width / 2 - cw / 2 + 0.05), top, zi, qi > 0 ? 0 : Math.PI); Pr.curtain(B, cw, ph, 0xe9dfca, {}); B.pop(); } B.rod([-width / 2 - 0.1, top, zi], [width / 2 + 0.1, top, zi], 0.011, C.brass, K.metal, 6, true); }
      const A = [w.ax + w.ux * h.a + w.nx * qi * w.t / 2, w.az + w.uz * h.a + w.nz * qi * w.t / 2], Z = [w.ax + w.ux * h.b + w.nx * qi * w.t / 2, w.az + w.uz * h.b + w.nz * qi * w.t / 2], len = Math.min(3, height * 1.05), sill = h.lo * 0.75;
      Bk.day(A[0], A[1], Z[0], Z[1], w.nx * qi, w.nz * qi, { f: fi, depth: 1.9, I: Math.min(0.6, 0.22 + width * height * 0.15), sun: 0 });
      for (const [q0, q1] of width > 0.8 ? [[0.03, 0.47], [0.53, 0.97]] : [[0.05, 0.95]]) Bk.day(A[0] + (Z[0] - A[0]) * q0, A[1] + (Z[1] - A[1]) * q0, A[0] + (Z[0] - A[0]) * q1, A[1] + (Z[1] - A[1]) * q1, w.nx * qi, w.nz * qi, { f: fi, depth: (sill + len) / 2.1, I: 0, sun: 0.5, len, sill, skew: 0.3 });
      // ידית
      B.box(0.02, 0.14, 0.03, width / 2 - 0.12, Math.min(1.1, height / 2), fo - w.outSide * 0.05, C.winFrame, K.metal);
    } else {
      // חלון פנימי (נדיר) — מסגרת + זכוכית
      for (const sx of [-1, 1]) B.box(0.04, height, 0.06, sx * (width / 2 - 0.02), height / 2, 0, C.winFrame, K.metal);
      B.pane(width - 0.08, height - 0.08, 0, height / 2, 0, 0.07, 0.13);
    }
  } else {
    // דלת: משקוף עץ משני הצדדים, כנף פתוחה (פנים) — דלת חוץ סגורה (במעטפת)
    for (const sx of [-1, 1]) B.box(0.035, height, w.t + 0.03, sx * (width / 2 - 0.0175), height / 2, 0, C.frame, K.wood, 0, { bottom: true });
    B.box(width + 0.035, 0.04, w.t + 0.03, 0, height + 0.0, 0, C.frame, K.wood);
    if (!outer) {
      const side = h.bay.side === -1 ? -1 : 1;
      B.at(side === 1 ? -width / 2 + 0.03 : width / 2 - 0.03, 0, w.t / 2 * 0, -1.2 * side);
      const lw = width - 0.06;
      B.box(lw, height - 0.04, 0.038, side * lw / 2, (height - 0.04) / 2, 0, C.leaf, K.lacquer, 0, { bottom: true });
      B.box(0.11, 0.018, 0.022, side * (lw - 0.08), 1.0, 0.03, C.brass, K.metal);
      B.box(0.11, 0.018, 0.022, side * (lw - 0.08), 1.0, -0.03, C.brass, K.metal);
      B.pop();
    } else {
      // הצד הפנימי של דלת הכניסה: ידית
      const fo = -w.outSide * 0.02;
      B.box(0.12, 0.02, 0.03, width / 2 - 0.15, 1.05, fo, C.brass, K.metal);
    }
  }
  B.pop();
}

const STAIR = { body: 0xf3ecdf, tread: 0xb98650, rail: 0x7d4f2a, rug: 0x2f5168, trim: 0xc9a35a };
function stairs(B, S, colliders) {
  const { xLeft, xRight, zN, zS, fw, rise, landingAfter, landingX, going1, going2, arrivalX, upper, totalRise } = S;
  // שטיח מדרגות: על השלח ועל הרום, עם פס זהב בשוליים. dir — הכיוון שממנו עולים
  const runner = (x, h, g, z, dir) => {
    for (const [w, c, e] of [[fw * 0.66, STAIR.trim, 0], [fw * 0.56, STAIR.rug, 0.003]]) {
      B.box(g + 0.03, 0.008 + e, w, x + dir * 0.015, h + 0.004 + e / 2, z, c, K.fabric);
      B.box(0.008 + e, rise - 0.02, w, x + dir * (g / 2 + 0.004 + e / 2), h - rise / 2 - 0.02, z, c, K.fabric);
    }
  };
  // המהלך הראשון (צפוני) — מדרגות שיש על גוף בטון מלא
  for (let i = 1; i < landingAfter; i++) {
    const x = xLeft + (i - 0.5) * going1, h = rise * i;
    B.box(going1 + 0.002, h - 0.04, fw, x, (h - 0.04) / 2, zN + fw / 2, STAIR.body, K.lacquer, 0, { bottom: true });
    B.box(going1 + 0.03, 0.04, fw + 0.02, x - 0.015, h - 0.02, zN + fw / 2, STAIR.tread, SK.planks);
    runner(x, h, going1, zN + fw / 2, -1);
  }
  // פודסט
  const lh = rise * landingAfter;
  B.box(xRight - landingX, lh, zS - zN, (landingX + xRight) / 2, lh / 2, (zN + zS) / 2, STAIR.body, K.lacquer, 0, { bottom: true });
  B.box(xRight - landingX, 0.04, zS - zN, (landingX + xRight) / 2, lh - 0.02 + 0.001, (zN + zS) / 2, STAIR.tread, SK.planks);
  B.box((xRight - landingX) * 0.8, 0.012, zS - zN - 0.24, (landingX + xRight) / 2 - 0.02, lh + 0.007, (zN + zS) / 2, STAIR.rug, K.fabric);
  // המהלך החוזר (דרומי) — עולה מערבה; מתחתיו גוף בטון משופע (קופסאות)
  for (let j = 1; j <= upper + 1; j++) {
    const x = landingX - (j - 0.5) * going2, h = rise * (landingAfter + j);
    if (x - going2 / 2 < arrivalX - 0.01) break;
    const bodyLo = Math.max(0, h - 1.0);
    B.box(going2 + 0.002, h - 0.04 - bodyLo, fw, x, bodyLo + (h - 0.04 - bodyLo) / 2, zS - fw / 2, STAIR.body, K.lacquer);
    B.box(going2 + 0.03, 0.04, fw + 0.02, x + 0.015, h - 0.02, zS - fw / 2, STAIR.tread, SK.planks);
    runner(x, h, going2, zS - fw / 2, 1);
  }
  // מעקה: עמודים ומאחז על הצד הפתוח של כל מהלך
  const railH = 0.92;
  const rail = (pts) => { for (let i = 1; i < pts.length; i++) B.rod(pts[i - 1], pts[i], 0.028, STAIR.rail, K.wood, 8); };
  const p1 = [];
  for (let i = 1; i < landingAfter; i += 2) { const x = xLeft + (i - 0.5) * going1, h = rise * i; B.rod([x, h, zN + fw], [x, h + railH, zN + fw], 0.01, C.rail); p1.push([x, h + railH, zN + fw]); }
  rail(p1);
  const p2 = [];
  for (let j = 1; j <= upper; j += 2) { const x = landingX - (j - 0.5) * going2, h = rise * (landingAfter + j); B.rod([x, h, zS - fw], [x, h + railH, zS - fw], 0.01, C.rail); p2.push([x, h + railH, zS - fw]); }
  rail(p2);
  // קצוות התקרה סביב הפתח (2.75 → 2.9)
  const y0 = WALL_H, y1 = LEVEL.ground;
  const hole = S.hole;
  for (let i = 0; i < 4; i++) {
    const a = hole[i], b = hole[(i + 1) % 4];
    B.segBox(a[0], a[1], b[0], b[1], y0, y1, 0.02, C.ceiling, K.plaster);
  }
  // מעקה הפתח בקומת הקרקע (פינה דרום־מערבית פתוחה — היציאה מהמהלך העליון)
  const g = LEVEL.ground, gh = 0.96;
  const guard = (a, b) => {
    B.rod([a[0], g, a[1]], [a[0], g + gh, a[1]], 0.014, C.rail);
    B.rod([b[0], g, b[1]], [b[0], g + gh, b[1]], 0.014, C.rail);
    B.rod([a[0], g + gh, a[1]], [b[0], g + gh, b[1]], 0.028, STAIR.rail, K.wood, 8);
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    for (let t = 0.12; t < len; t += 0.12) { const x = a[0] + (b[0] - a[0]) * t / len, z = a[1] + (b[1] - a[1]) * t / len; B.rod([x, g + 0.05, z], [x, g + gh, z], 0.007, C.rail, K.metal, 4); }
    colliders.ground.push([a[0], a[1], b[0], b[1], 0.03]);
  };
  guard([arrivalX, zN], [xRight, zN]);
  guard([xRight, zN], [xRight, zS]);
  guard([xRight, zS], [arrivalX, zS]);
  guard([arrivalX, zN], [arrivalX, zS - fw - 0.04]);
  // מחיצה בין המהלכים (למעלה לא עוברים מהמהלך החוזר לראשון)
  colliders.basement.push([xLeft, zN + fw + 0.05, landingX - 0.02, zN + fw + 0.05, 0.03]);
  // צד המהלך הראשון מול הקיר הצפוני — הקיר עצמו קיים
  colliders.stairDivider = [xLeft, zN + fw + 0.05, landingX - 0.02, zN + fw + 0.05, 0.03];
}

// חפצים קטנים על מה שכבר עומד בבית (המיקומים — לפי הרהיטים שלמעלה)
function extras(B, Bk) {
  const G = LEVEL.ground, at = (x, y, z, ry, fn) => { B.at(x, y, z, ry); fn(); B.pop(); }, wood = 0xa87b4c, brass = C.brass;
  // שולחן השבת: פינת האוכל במרתף ושולחן האוכל למעלה
  at(-2.4, 0, 8.8, 0, () => { Pr.shabbat(B, 2.2, 1.1, 0.75, 5); Pr.flowers(B, 0.85, 0.765, 0, 1.4, 0xd98a5a, 3); });
  at(-4.4, G, -5.6, 0, () => { Pr.shabbat(B, 1.6, 0.9, 0.75, 4); });
  at(-5.4, 0, 2.6, 0, () => { Pr.fruitBowl(B, 0, 0.75, 0, 1.3); Pr.mug(B, 0.5, 0.75, 0.2, 0x3f6fa8); Pr.mug(B, -0.55, 0.75, -0.15, 0xc8653a); });
  // המטבח במרתף: הריצה המערבית (כיריים ב-1.2-, כיור ב-0.3) והדרומית
  at(-7.478, 0, 5.108, Math.PI / 2, () => { Pr.pot(B, -1.33, 0.91, -0.1, 0.11, 0.16, 0xd5d9dc); Pr.pan(B, -1.06, 0.91, 0.06, 0.1, 0.4); Pr.spices(B, -0.62, 0.9, -0.22, 0.42, wood); Pr.cutting(B, 1.05, 0.9, 0.02); Pr.jars(B, 1.35, 0.9, -0.16, 3, 0xf0ebdd, wood); });
  at(-5.378, 0, 6.658, Math.PI, () => { Pr.kettle(B, -1.04, 0.91, -0.1, 0xc9ced2); Pr.pot(B, -0.78, 0.91, 0.06, 0.1, 0.12, 0xb5342a, true, SK.carpaint); Pr.knifeBlock(B, -0.35, 0.9, -0.16); Pr.fruitBowl(B, 0.15, 0.9, -0.05, 1); Pr.mug(B, 1.2, 0.9, 0, 0x3f6fa8); Pr.mug(B, 1.32, 0.9, -0.08, 0xf4f1ea); });
  // המטבח למעלה
  at(-3.14, G, -9.19, 0, () => { Pr.pot(B, -0.62, 0.91, -0.1, 0.1, 0.14, 0xd5d9dc); Pr.kettle(B, -0.36, 0.91, 0.06, 0xc9ced2); Pr.jars(B, 0.15, 0.9, -0.14, 3, 0xf0ebdd, wood); });
  at(-2.65, G, -8.12, -Math.PI / 2, () => { Pr.cutting(B, -0.4, 0.9, 0.02); Pr.spices(B, 0.45, 0.9, -0.22, 0.4, wood); });
  // הסלונים: ספרים ופרחים על השולחן הקטן, מנורה עומדת
  at(-5.35, G, -7.75, 0, () => { B.box(0.25, 0.03, 0.18, -0.2, 0.436, 0, 0x6d3a2a, SK.leather, 0.2); Pr.flowers(B, 0.2, 0.42, 0, 1.2, 0xe0a43a, 5); });
  for (const [x, y, z, f] of [[-0.5, 0, 1.55, 0], [-6.3, G, -8.9, 1]]) { at(x, y, z, 0, () => Pr.floorLamp(B, 1.6, brass)); Bk.lamp(x, z, { w: 0.2, d: 0.2, h: 1.4, I: 0.45, r: 3.2, f, shape: false }); }
  // חדר הבנים: שטיח משחק, רכבת עץ, קוביות וכדור
  at(-5.0, G, 0.8, 0, () => { Pr.rug(B, 1.5, 1.1, 0x4f9a4a, { kids: true }); Pr.toyTrain(B, 0.3, 0.022, 0.1, 0.2, 4); Pr.toyBlocks(B, -0.45, 0.022, -0.25, 4); Pr.toyBall(B, 0.5, 0.022, 0.32, 0.12); });
}


// תמונות, שעון ופמוטי קיר: על כל קטע קיר פנוי (בלי פתח, בלי רהיט גבוה לפניו ובלי מדרגות). הבחירה קבועה לפי מספר הקיר
const TALL = /wardrobe|bookcase|fridge|oven|kitchenRun|shower|cabinet/;
function wallArt(B, plan, boxes) {
  const S = plan.stair, used = [];
  let n = 0;
  for (const F of [plan.floors.basement, plan.floors.ground]) {
    const base = F.id === 'basement';
    for (const f of F.furniture) if (f[0] === 'art') used.push([f[1], -f[2], F.id]);
    const free = (x, z) => !boxes[F.id].some((b) => { if (!TALL.test(b.kind)) return false; const dx = x - b.x, dz = z - b.z; return Math.abs(dx * b.c - dz * b.s) < b.hw + 0.08 && Math.abs(dx * b.s + dz * b.c) < b.hd + 0.08; })
      && !(base && x > S.xLeft - 0.2 && x < S.xRight + 0.2 && z > S.zN - 0.2 && z < S.zS + 0.2);
    for (const w of F.walls) {
      if (w.h < 2) continue;
      const cut = [0, w.len, ...w.holes.filter((h) => h.hi > 1).flatMap((h) => [h.a - 0.15, h.b + 0.15])].sort((a, b) => a - b);
      for (let i = 0; i < cut.length - 1; i++) {
        const L = cut[i + 1] - cut[i], cm = (cut[i] + cut[i + 1]) / 2;
        if (L < 0.9 || w.holes.some((h) => h.hi > 1 && cm > h.a && cm < h.b)) continue;
        const k = Math.max(1, Math.floor(L / 2.4));
        for (let j = 0; j < k; j++) for (const q of [-1, 1]) {
          const s = cut[i] + (L * (j + 0.5)) / k, W = Math.min(1.25, L / k - 0.3), nx = w.nx * q, nz = w.nz * q;
          const P = (u, o) => [w.ax + w.ux * u + nx * (w.t / 2 + o), w.az + w.uz * u + nz * (w.t / 2 + o)];
          const rm = F.roomAt(...P(s, 0.25));
          if (!rm || !rm.indoor || isBath(rm.label) || /מחסן/.test(rm.label)) continue;
          if (![-1, 0, 1].every((e) => { const p = P(s + e * (W / 2 + 0.05), 0.25); return F.roomAt(...p) === rm && free(...p); })) continue;
          const [x, z] = P(s, 0.003);
          if (used.some((u) => u[2] === F.id && Math.hypot(u[0] - x, u[1] - z) < 1)) continue;
          used.push([x, z, F.id]); n++;
          B.at(x, F.y0 + 1.6, z, Math.atan2(nx, nz));
          if (/בנים|בנות|משחקים/.test(rm.label) && n % 2) for (let e = 0; e < 3; e++) Pr.kidDrawing(B, (e - 1) * Math.min(0.42, W / 3), 0.16 - (e % 2) * 0.1, 0.002, Math.min(1.25, W), n + e, (e - 1) * 0.05);
          else if (n % 6 === 4) Pr.wallClock(B, 0.2, C.frame);
          else if (n % 3 === 2 && W > 0.9) for (let e = 0; e < 3; e++) { B.at((e - 1) * W * 0.35, 0, 0, 0); Pr.landscape(B, W * 0.29, W * 0.4, e % 2 ? 0x7d4f2a : 0xb48f42, n * 1.7 + e); B.pop(); }
          else { Pr.landscape(B, W, W * 0.62, n % 2 ? 0x7d4f2a : 0xb48f42, n * 1.3 + 0.5); if (W > 1.1 && L / k > 2) for (const e of [-1, 1]) Pr.sconce(B, e * (W / 2 + 0.2), 0, 0, C.brass); }
          B.pop();
        }
      }
    }
  }
  // חדר המדרגות: שתי תמונות שעולות עם המהלך הראשון, ונברשת מעל הפתח
  for (const [i, sd] of [[3, 2.4], [7, 5.1]]) { B.at(S.xLeft + (i - 0.5) * S.going1, S.rise * i + 1.4, S.zN + 0.012, 0); Pr.landscape(B, 0.62, 0.46, 0xb48f42, sd); B.pop(); }
}
