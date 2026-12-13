// הבית של יוסף — הפנים (נבנה רק כשנכנסים, ומשוחרר ביציאה):
// רצפות (פרקט/אריחים), תקרות, ליבת הקירות עם הפתחים (טיח), פנלים, משקופים ודלתות פתוחות, חלונות שקופים,
// מדרגות U בין הקומות, שני מטבחים, רהיטים מהתוכנית, מנורות תקרה — ואור חם אפוי לכל קודקוד (חדר ← מנורה).
// מחזיר גם את נתוני ההליכה: קטעי קיר להתנגשות, רהיטים, משטחים.
import { createBuilder, K, pointIn } from './geom.js';
import { LEVEL, WALL_H } from './plan.js';
import { addFurniture } from './furniture.js';

const C = {
  plaster: 0xebe4d8, ceiling: 0xf2eee6, skirting: 0xd2c8b7, oakFloor: 0xc9a77c, tile: 0xd9d2c5, bathTile: 0xe3ded4,
  frame: 0xb28e65, leaf: 0xe8e2d8, brass: 0xb3a282, marble: 0xe3dfd5, concrete: 0xcfcac0, rail: 0x353a36, sill: 0xe5ddcd,
  winFrame: 0x3a3f3c,
};
const BIG = new Set(['bed', 'sofa', 'table', 'desk', 'wardrobe', 'bookcase', 'cabinet', 'oven', 'fridge', 'washer', 'toilet', 'vanity', 'shower', 'bathtub', 'kitchenRun', 'banquette', 'armchair']);

const isBath = (l) => /שרות|Bathroom|רחצה|כביסה/i.test(l);

export function buildInterior(plan) {
  const B = createBuilder();     // הכול חוץ מזכוכית
  const G = createBuilder();     // זכוכית שקופה
  const S = plan.stair;
  const colliders = { basement: [], ground: [] }; // קטעים [ax,az,bx,bz,r]
  const boxes = { basement: [], ground: [] };     // רהיטים: {x,z,hw,hd,c,s}
  const lamps = [];

  for (const F of [plan.floors.basement, plan.floors.ground]) {
    const y0 = F.y0;
    // --- רצפות ותקרות ---
    for (const r of F.rooms) {
      if (!r.indoor && !r.balcony) continue;
      if (r.balcony) continue; // המרפסת — במעטפת
      const holeHere = F.id === 'ground' && S.hole.every((p) => pointIn(p[0], p[1], r.poly));
      const kitchenUp = F.id === 'ground' && /מטבח/.test(r.label);
      const tile = isBath(r.label) || kitchenUp;
      const col = isBath(r.label) ? C.bathTile : tile ? C.tile : C.oakFloor;
      B.flat(r.poly, y0 + 0.002, col, tile ? K.tile : K.wood, true, holeHere ? [S.hole] : [], 0, 0.6);
      const ceilHole = F.id === 'basement' && S.hole.every((p) => pointIn(p[0], p[1], r.poly));
      B.flat(r.poly, y0 + WALL_H, C.ceiling, K.plaster, false, ceilHole ? [S.hole] : [], 0.25, 0.6);
      // מנורה במרכז החדר
      const [cx, cz] = r.center;
      lamps.push({ x: cx, y: y0 + 2.42, z: cz, floor: F.id, room: r, I: 0.5 + Math.min(1.0, r.area * 0.025) });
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
        B.box(b - a + 0.001, hi - lo + 0.001, w.t, w.ax + w.ux * xm, y0 + ym, w.az + w.uz * xm, C.plaster, K.plaster, ry, { bottom: true });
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
        colliders[F.id].push([ax, az, bx, bz, w.t / 2]);
      }
      // פתחים
      for (const h of holes) {
        if (h.bay.wall !== w) continue;
        opening(B, G, w, h, y0);
        // פתח לחלון — גם הוא חוסם (לא עוברים דרך חלון); זכוכית/דלת חוץ — חוסמת
        const exteriorDoor = w.outSide !== 0 && w.outSide !== 2;
        if (h.lo >= 0.15 || exteriorDoor) {
          colliders[F.id].push([w.ax + w.ux * h.a, w.az + w.uz * h.a, w.ax + w.ux * h.b, w.az + w.uz * h.b, w.t / 2]);
        }
      }
    }
    // --- רהיטים מהתוכנית ---
    for (const it of F.furniture) {
      const [kind, x, ny, zb, ang, w, d, h] = it;
      const z = -ny;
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

  // --- אור אפוי ---
  bake(B.arrays, lamps, plan);
  bake(G.arrays, lamps, plan);

  return {
    main: B.build(), glass: G.build(), tris: B.tris + G.tris,
    colliders, boxes, lamps: lamps.length,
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
function opening(B, G, w, h, y0) {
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
      G.at(w.ax + w.ux * xm, y0 + h.lo, w.az + w.uz * xm, ry);
      G.box(width - 0.12, height - 0.12, 0.01, 0, height / 2, fo, 0xc6ddd2, K.glass, 0, null, 0);
      G.pop();
      // ידית
      B.box(0.02, 0.14, 0.03, width / 2 - 0.12, Math.min(1.1, height / 2), fo - w.outSide * 0.05, C.winFrame, K.metal);
    } else {
      // חלון פנימי (נדיר) — מסגרת + זכוכית
      for (const sx of [-1, 1]) B.box(0.04, height, 0.06, sx * (width / 2 - 0.02), height / 2, 0, C.winFrame, K.metal);
      G.at(w.ax + w.ux * xm, y0 + h.lo, w.az + w.uz * xm, ry);
      G.box(width - 0.08, height - 0.08, 0.01, 0, height / 2, 0, 0xc6ddd2, K.glass);
      G.pop();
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

function stairs(B, S, colliders) {
  const { xLeft, xRight, zN, zS, fw, rise, landingAfter, landingX, going1, going2, arrivalX, upper, totalRise } = S;
  // המהלך הראשון (צפוני) — מדרגות שיש על גוף בטון מלא
  for (let i = 1; i < landingAfter; i++) {
    const x = xLeft + (i - 0.5) * going1, h = rise * i;
    B.box(going1 + 0.002, h - 0.04, fw, x, (h - 0.04) / 2, zN + fw / 2, C.concrete, K.plaster, 0, { bottom: true });
    B.box(going1 + 0.025, 0.04, fw, x + 0.0125, h - 0.02, zN + fw / 2, C.marble, K.marble);
  }
  // פודסט
  const lh = rise * landingAfter;
  B.box(xRight - landingX, lh, zS - zN, (landingX + xRight) / 2, lh / 2, (zN + zS) / 2, C.concrete, K.plaster, 0, { bottom: true });
  B.box(xRight - landingX, 0.04, zS - zN, (landingX + xRight) / 2, lh - 0.02 + 0.001, (zN + zS) / 2, C.marble, K.marble);
  // המהלך החוזר (דרומי) — עולה מערבה; מתחתיו גוף בטון משופע (קופסאות)
  for (let j = 1; j <= upper + 1; j++) {
    const x = landingX - (j - 0.5) * going2, h = rise * (landingAfter + j);
    if (x - going2 / 2 < arrivalX - 0.01) break;
    const bodyLo = Math.max(0, h - 1.0);
    B.box(going2 + 0.002, h - 0.04 - bodyLo, fw, x, bodyLo + (h - 0.04 - bodyLo) / 2, zS - fw / 2, C.concrete, K.plaster);
    B.box(going2 + 0.025, 0.04, fw, x - 0.0125, h - 0.02, zS - fw / 2, C.marble, K.marble);
  }
  // מעקה: עמודים ומאחז על הצד הפתוח של כל מהלך
  const railH = 0.92;
  const rail = (pts) => { for (let i = 1; i < pts.length; i++) B.rod(pts[i - 1], pts[i], 0.02, C.rail); };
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
    B.rod([a[0], g + gh, a[1]], [b[0], g + gh, b[1]], 0.02, C.rail);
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

// אור אפוי לכל קודקוד: לפי החדר שהקודקוד שייך אליו (במרחק קטן לאורך הנורמל), המנורה של החדר + אור סביבה
function bake(A, lamps, plan) {
  const { pos, nor, bake: out } = A;
  const n = pos.length / 3;
  const byRoom = new Map();
  for (const L of lamps) { if (!byRoom.has(L.room)) byRoom.set(L.room, []); byRoom.get(L.room).push(L); }
  for (let i = 0; i < n; i++) {
    const x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2];
    const nx = nor[i * 3], ny = nor[i * 3 + 1], nz = nor[i * 3 + 2];
    const fl = y < LEVEL.ground - 0.08 ? plan.floors.basement : plan.floors.ground;
    const px = x + nx * 0.12, pz = z + nz * 0.12;
    let room = fl.indoor.find((r) => pointIn(px, pz, r.poly)) || null;
    if (!room) { // אולי בצד השני (הליבה) — נסה בכיוון ההפוך
      room = fl.indoor.find((r) => pointIn(x - nx * 0.12, z - nz * 0.12, r.poly)) || null;
    }
    let v = 0.16;
    const Ls = room ? byRoom.get(room) || [] : [];
    for (const L of Ls) {
      const dx = L.x - x, dy = L.y - y, dz = L.z - z;
      const d2 = dx * dx + dy * dy + dz * dz;
      const d = Math.sqrt(d2) || 1;
      const lam = (dx * nx + dy * ny + dz * nz) / d;
      v += L.I * (0.3 + 0.7 * Math.max(0, lam)) / (1 + 0.22 * d2);
    }
    // פינות וקרבה לרצפה — מעט כהה יותר (רמז לחסימת סביבה)
    const hy = y - fl.y0;
    v *= 0.82 + 0.18 * Math.min(1, hy / 0.6 + 0.3);
    out[i] = Math.min(1.5, v);
  }
}
