// הבית של יוסף — מבחוץ: מעטפת קרובה (עד ~150 מ') ורמת פירוט רחוקה (LOD: רשת אחת, ≤ 5 אלף משולשים).
// המעטפת: חיפוי אבן ירושלמית מבחוץ בלבד (הליבה של הקירות — בפנים, interior.js), חלונות וזכוכית אטומה
// (שמאירה בלילה), מעקות, גג שטוח עם מעקה ודוד שמש, מרפסות, פרגולות, מדרגות החוץ, בסיס אבן (המגרש על מדרון),
// חצרות מרוצפות, גינה, שביל גישה וחניה.
import * as THREE from 'three';
import { createBuilder, K, pointIn } from './geom.js';
import { LEVEL, WALL_H, ROOF_Y, CLAD } from './plan.js';

export const COL = {
  stone: 0xf6e4c2,      // אבן ירושלמית חמה
  stoneLight: 0xf6efe2, // אבני מסגרת, קופינג
  stoneRustic: 0xdccb9f,// בסיס/קירות תומכים
  frame: 0x3a3f3c,      // אלומיניום אנתרציט
  glass: 0x4d5f5d,
  door: 0x7a5a3c,
  paving: 0xd5cbb8,
  pavingDrive: 0xb8ad99,
  grass: 0x7e8a62,
  soil: 0x5a4632,
  roof: 0xbcb6aa,
  metal: 0x353a36,
  oak: 0xb28e65,
  leaf: 0x557545,
  leaf2: 0x809456,
  white: 0xf1ede6,
};

// lit(i) — האם החלון ה-i מואר בלילה (דטרמיניסטי)
const hash = (i) => { let x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

// ---------- מעטפת קרובה ----------
// opt: { plinth: עומק הבסיס מתחת לרצפת המרתף (מ'), drive: { pts:[[x,z]…], h:[…] } — השביל, ground(x,z) — גובה השטח המקומי }
export function buildShell(plan, opt) {
  const B = createBuilder();   // אבן, ריצוף, גג, מסגרות…
  const G = createBuilder();   // זכוכית אטומה של החלונות (מוסתרת כשנמצאים בפנים)
  const P = opt.plinth;
  const Bf = plan.floors.basement, Gf = plan.floors.ground;

  // --- 1. בסיס האבן והחצרות במפלס המרתף ---
  for (const r of Bf.rooms) {
    if (r.atGrade) { if (opt.ground) paveTerrain(B, r.poly, opt.ground, COL.pavingDrive); continue; } // החניה — בגובה השטח
    B.prism(r.poly, -P, -0.02, COL.stoneRustic, K.stone, true, false);
    if (r.ext) {
      const garden = /Garden|גינה/i.test(r.label);
      B.flat(r.poly, 0.0, garden ? COL.grass : COL.paving, garden ? K.grass : K.paving, true, [], 0);
    } else {
      B.flat(r.poly, 0.0, COL.paving, K.paving, true, [], 0); // מתחת לרצפת הפנים (לא נראה)
    }
  }
  // --- 2. מרפסות/חצרות במפלס הקרקע: טרסה מוגבהת על קירות אבן (כמו בגבעה) ---
  for (const r of Gf.rooms) {
    if (!r.ext || r.dropped) continue;
    const overBasement = Bf.rooms.some((b) => b.indoor && pointIn(r.center[0], r.center[1], b.poly));
    if (!overBasement) B.prism(r.poly, -P, LEVEL.ground - 0.02, COL.stoneRustic, K.stone, true, false);
    B.flat(r.poly, LEVEL.ground, COL.paving, K.paving, true, [], 0);
  }

  // --- 3. חיפוי האבן, פתחים, מעקים ---
  let win = 0;
  for (const F of [Bf, Gf]) {
    const y0 = F.y0;
    for (const w of F.walls) {
      if (w.h < 2) { // קיר נמוך (גדר/מעקה): אבן מלאה + קופינג
        if (!w.ext || w.dropped) continue;
        const top = y0 + w.h;
        B.segBox(w.ax, w.az, w.bx, w.bz, y0 - 0.02, top - 0.06, w.t, COL.stone, K.stone);
        B.segBox(w.ax - w.ux * 0.02, w.az - w.uz * 0.02, w.bx + w.ux * 0.02, w.bz + w.uz * 0.02, top - 0.06, top, w.t + 0.06, COL.stoneLight, K.stone);
        continue;
      }
      if (w.outSide === 0) continue;
      if (w.outSide === 2 && !w.ext) continue;
      const sides = w.outSide === 2 ? [1, -1] : [w.outSide];
      // החיפוי עולה עד ראש התקרה של הקומה (המרתף — עד 2.9 כולל קצה התקרה; הקרקע — עד הגג)
      const yTop = F.id === 'basement' ? LEVEL.ground : ROOF_Y;
      for (const s of sides) cladWall(B, w, s, y0, yTop, w.holes);
      // הפתחים: מסגרת, זכוכית/דלת, משקוף אבן
      for (const h of w.holes) {
        if (h.bay.wall !== w) continue;
        openingShell(B, G, w, h, y0, sides[0], win++, opt.door);
      }
    }
  }

  // --- 4. גג: לוח בטון מעל כל חדרי הקרקע, מעקה אבן מסביב, חצץ ---
  for (const r of Gf.indoor) {
    B.prism(r.poly, LEVEL.ground + WALL_H, ROOF_Y, COL.roof, K.roof, false, false);
  }
  for (const w of Gf.walls) {
    if (!w.ext || w.h < 2 || w.outSide === 0) continue;
    const ext = 0.03;
    B.segBox(w.ax - w.ux * ext, w.az - w.uz * ext, w.bx + w.ux * ext, w.bz + w.uz * ext, ROOF_Y - 0.02, ROOF_Y + 0.5, w.t + CLAD * 2, COL.stone, K.stone);
    B.segBox(w.ax - w.ux * 0.06, w.az - w.uz * 0.06, w.bx + w.ux * 0.06, w.bz + w.uz * 0.06, ROOF_Y + 0.5, ROOF_Y + 0.57, w.t + CLAD * 2 + 0.08, COL.stoneLight, K.stone);
  }
  // גג המרתף שלא מתחת לקומת הקרקע — טרסה מרוצפת עם מעקה
  for (const r of Bf.indoor) {
    const covered = Gf.rooms.some((g) => (g.indoor || g.balcony) && pointIn(r.center[0], r.center[1], g.poly));
    if (covered) continue;
    B.flat(r.poly, LEVEL.ground, COL.paving, K.paving, true, [], 0);
  }
  for (const w of Bf.walls) {
    if (!w.ext || w.h < 2 || w.outSide === 0 || w.outSide === 2) continue;
    // מעל הקיר הזה אין קיר של קומת הקרקע → מעקה אבן נמוך
    const above = Gf.walls.some((g) => g.h >= 2 && segDist(w.mx, w.mz, g) < 0.35) || Gf.rooms.some((g) => g.indoor && pointIn(w.mx - w.nx * w.outSide * 0.6, w.mz - w.nz * w.outSide * 0.6, g.poly) && pointIn(w.mx + w.nx * w.outSide * 0.6, w.mz + w.nz * w.outSide * 0.6, g.poly));
    if (above) continue;
    const onGroundExt = Gf.rooms.some((g) => (g.ext || g.balcony) && pointIn(w.mx - w.nx * w.outSide * 0.5, w.mz - w.nz * w.outSide * 0.5, g.poly));
    if (onGroundExt) continue;
    B.segBox(w.ax, w.az, w.bx, w.bz, LEVEL.ground, LEVEL.ground + 0.55, w.t + CLAD * 2, COL.stone, K.stone);
    B.segBox(w.ax - w.ux * 0.03, w.az - w.uz * 0.03, w.bx + w.ux * 0.03, w.bz + w.uz * 0.03, LEVEL.ground + 0.55, LEVEL.ground + 0.61, w.t + CLAD * 2 + 0.07, COL.stoneLight, K.stone);
  }
  // רצפת המרפסת (מעל המרתף או תלויה)
  for (const r of Gf.rooms) if (r.balcony) {
    B.prism(r.poly, LEVEL.ground - 0.25, LEVEL.ground, COL.paving, K.paving, true, true);
  }
  // דוד שמש וקולט על הגג (כמו בכל בית בארץ)
  const gr = Gf.indoor.slice().sort((a, b) => b.area - a.area)[0];
  if (gr) {
    const [cx, cz] = gr.center;
    B.at(cx, ROOF_Y, cz, 0);
    const tilt = new THREE.Matrix4().makeRotationX(0.62);
    for (const sx of [-0.55, 0.55]) {
      B.at(sx, 0.62, 0.35, 0); B.push(tilt);
      B.box(1.0, 0.05, 1.9, 0, 0, 0, 0x2b3a4a, K.metal);
      B.box(0.96, 0.01, 1.86, 0, 0.03, 0, 0x1d2a38, K.glass);
      B.pop(); B.pop();
    }
    for (const sx of [-1.05, 1.05]) { B.rod([sx, 0, 1.15], [sx, 0, -1.1], 0.025, COL.metal); B.rod([sx, 0, -0.6], [sx, 1.2, -0.6], 0.025, COL.metal); B.rod([sx, 0, 1.0], [sx, 0.2, 1.0], 0.025, COL.metal); }
    B.rod([-0.85, 1.38, -0.75], [0.85, 1.38, -0.75], 0.27, 0xe8e6e0, K.lacquer, 12, true);
    B.pop();
  }

  // --- 5. פרגולות (חצר עליונה + חצר תחתונה), מדרגות החוץ, ערוגות, עצים ---
  pergolas(B, plan);
  if (plan.extStair) extStairs(B, plan.extStair);
  garden(B, plan, opt);

  // --- 6. הכניסה: גגון בטון, מנורת קיר, מפתן ---
  const door = opt.door;
  if (door) {
    B.at(door.x, 0, door.z, door.ry);
    B.box(1.7, 0.12, 1.1, 0, 2.55, 0.55, COL.white, K.plaster);
    B.box(1.7, 0.05, 0.08, 0, 2.47, 1.08, COL.frame, K.metal);
    B.box(1.3, 0.08, 0.5, 0, 0.04, 0.25, COL.stoneLight, K.marble);
    // r2-unstuck — סימון הכניסה (במשחק הקודם, 030_B4 houseType: פנס ליד הדלת שנדלק בלילה, גגון, שלט מספר ושביל מרוצף):
    // שני פנסים משני צדי הדלת (זכוכית K.lamp — נדלקת לבד בלילה), נורת תקרה בגגון, ושטיח כניסה על המפתן
    for (const lx of [0.85, -0.85]) {
      B.box(0.2, 0.05, 0.18, lx, 2.13, 0.1, COL.frame, K.metal);          // מכסה
      B.box(0.16, 0.26, 0.14, lx, 1.97, 0.1, 0xfff2d8, K.lamp);            // זכוכית מאירה
      B.box(0.2, 0.04, 0.18, lx, 1.82, 0.1, COL.frame, K.metal);          // בסיס
      B.box(0.06, 0.08, 0.06, lx, 2.19, 0.03, COL.frame, K.metal);        // זרוע לקיר
    }
    B.box(0.34, 0.025, 0.34, 0, 2.48, 0.62, 0xfff6e0, K.lamp);              // נורת תקרה בגגון
    // שטיח כניסה: חום־אדום עם מסגרת כהה ופס בהיר
    B.box(1.05, 0.02, 0.46, 0, 0.09, 0.26, 0x3a2a20, K.fabric);
    B.box(0.93, 0.024, 0.36, 0, 0.09, 0.26, 0x8a3a2a, K.fabric);
    B.box(0.93, 0.026, 0.05, 0, 0.09, 0.26, 0xd9b77a, K.fabric);
    // שלט מספר הבית (מספר 5 — "הנביאים 5"): לוחית קרמיקה — מתחת לפנס השמאלי
    B.box(0.3, 0.22, 0.02, -0.85, 1.5, 0.01, 0xf4efe6, K.lacquer);
    B.box(0.26, 0.04, 0.025, -0.85, 1.5, 0.012, 0x2c5a8a, K.lacquer);
    B.pop();
  }
  // מנורות קיר בחצר
  for (const L of opt.wallLamps || []) {
    B.at(L[0], L[1], L[2], L[3]);
    B.box(0.12, 0.2, 0.1, 0, 0, 0.05, COL.frame, K.metal);
    B.box(0.08, 0.13, 0.05, 0, 0, 0.11, 0xfff2d8, K.lamp);
    B.pop();
  }

  // --- 7. שביל הגישה (בגובה השטח, מרחוב העננים) ומדרגות הכניסה ---
  if (opt.pave && opt.ground) for (const q of opt.pave) paveTerrain(B, [[q.x0, q.z0], [q.x1, q.z0], [q.x1, q.z1], [q.x0, q.z1]], opt.ground, COL.pavingDrive);
  if (opt.entrySteps && opt.entrySteps.n > 0) entrySteps(B, opt.entrySteps, P);

  return { main: B.build(), glass: G.build(), tris: B.tris + G.tris, leaf: (door && door.leaf) || null };
}

function segDist(x, z, w) {
  const t = Math.max(0, Math.min(w.len, (x - w.ax) * w.ux + (z - w.az) * w.uz));
  return Math.hypot(x - (w.ax + w.ux * t), z - (w.az + w.uz * t));
}

// חיפוי אבן על הצד החיצוני של קיר, עם חורים לפתחים. s = 1/-1 — הצד (לאורך הנורמל של הקיר)
function cladWall(B, w, s, y0, yTop, holes) {
  const H = yTop - y0;
  const xs = [-CLAD, w.len + CLAD, ...holes.flatMap((h) => [h.a, h.b])].sort((a, b) => a - b);
  const ys = [0, H, ...holes.flatMap((h) => [h.lo, h.hi])].filter((y) => y >= 0 && y <= H).sort((a, b) => a - b);
  const off = s * (w.t / 2 + CLAD / 2);
  for (let i = 0; i < xs.length - 1; i++) for (let j = 0; j < ys.length - 1; j++) {
    const a = xs[i], b = xs[i + 1], lo = ys[j], hi = ys[j + 1];
    if (b - a < 0.002 || hi - lo < 0.002) continue;
    const xm = (a + b) / 2, ym = (lo + hi) / 2;
    if (holes.some((h) => xm > h.a && xm < h.b && ym > h.lo && ym < h.hi)) continue;
    const cx = w.ax + w.ux * xm + w.nx * off, cz = w.az + w.uz * xm + w.nz * off;
    B.box(b - a + 0.001, hi - lo + 0.001, CLAD, cx, y0 + ym, cz, COL.stone, K.stone, Math.atan2(-w.uz, w.ux), { bottom: true });
  }
  // פס אבן בולט בגובה התקרה (קו הקומה) — מגדיר את החזית
  if (y0 === LEVEL.basement && H > 2.5) {
    const cx = w.mx + w.nx * s * (w.t / 2 + CLAD + 0.025), cz = w.mz + w.nz * s * (w.t / 2 + CLAD + 0.025);
    const hit = holes.some((h) => h.hi > 2.72);
    if (!hit) B.box(w.len + CLAD * 2 + 0.05, 0.16, 0.05, cx, LEVEL.ground - 0.08, cz, COL.stoneLight, K.stone, Math.atan2(-w.uz, w.ux));
  }
}

// פתח בחזית: מסגרת אלומיניום, זכוכית (אטומה — G), דלת עץ, אדן ומשקוף אבן
function openingShell(B, G, w, h, y0, s, idx, mainDoor) {
  const width = h.b - h.a, height = h.hi - h.lo;
  if (width < 0.15 || height < 0.2) return;
  const xm = (h.a + h.b) / 2;
  const ry = Math.atan2(-w.uz, w.ux);
  const cx = w.ax + w.ux * xm, cz = w.az + w.uz * xm;
  const depth = w.t + CLAD; // עומק הפתח (כולל החיפוי)
  const offOut = s > 0 ? 1 : -1;
  const ccx = cx + w.nx * offOut * CLAD / 2, ccz = cz + w.nz * offOut * CLAD / 2;
  B.at(ccx, y0 + h.lo, ccz, ry);
  // מזוזות ומשקוף (אבן בהירה, לכל העומק)
  B.box(0.04, height, depth, -width / 2 + 0.02, height / 2, 0, COL.stoneLight, K.stone, 0, { top: true, bottom: true });
  B.box(0.04, height, depth, width / 2 - 0.02, height / 2, 0, COL.stoneLight, K.stone, 0, { top: true, bottom: true });
  B.box(width, 0.04, depth, 0, height - 0.02, 0, COL.stoneLight, K.stone, 0);
  const isWin = h.bay.kind === 'window';
  const isGlassDoor = /technal_34|technal_19|13812/.test(h.bay.id);
  const fo = offOut * (depth / 2 - 0.09); // המסגרת — קצת פנימה מהחזית
  if (isWin) {
    // אדן אבן בולט
    B.box(width + 0.1, 0.05, depth + 0.06, 0, -0.025, offOut * 0.03, COL.stoneLight, K.stone);
  }
  if (isWin || isGlassDoor) {
    const fw = 0.05;
    B.box(fw, height - 0.04, 0.07, -width / 2 + 0.04 + fw / 2, height / 2, fo, COL.frame, K.metal);
    B.box(fw, height - 0.04, 0.07, width / 2 - 0.04 - fw / 2, height / 2, fo, COL.frame, K.metal);
    B.box(width - 0.08, fw, 0.07, 0, height - 0.04 - fw / 2, fo, COL.frame, K.metal);
    B.box(width - 0.08, fw, 0.07, 0, fw / 2 + 0.005, fo, COL.frame, K.metal);
    const panes = width > 1.25 ? 2 : 1;
    if (panes === 2) B.box(0.05, height - 0.08, 0.07, 0, height / 2, fo, COL.frame, K.metal);
    // תריס גלילה (קופסה עליונה) — רק לחלונות רגילים
    if (isWin && !isGlassDoor) B.box(width - 0.08, 0.16, 0.06, 0, height - 0.12, fo + offOut * 0.05, 0xd9d2c4, K.lacquer);
    const lit = hash(idx * 3.7 + 1) < 0.72 ? 1 : 0.15;
    G.at(ccx, y0 + h.lo, ccz, ry);
    G.box(width - 0.12, height - 0.12, 0.012, 0, height / 2, fo, COL.glass, K.glass, 0, null, lit);
    G.pop();
  } else {
    const c = Math.cos(ry), sn = Math.sin(ry), leaf = { x: ccx + fo * sn, y: y0 + h.lo, z: ccz + fo * c, w: width - 0.06, h: height - 0.04, color: COL.door };
    if (mainDoor && Math.hypot(leaf.x - mainDoor.x, leaf.z - mainDoor.z) < 0.5 && y0 === LEVEL.basement) mainDoor.leaf = leaf; // דלת הכניסה: רשת נפרדת שנפתחת (doorleaf.js)
    else {
      // דלת עץ (סגורה, מבחוץ)
      B.box(leaf.w, leaf.h, 0.05, 0, leaf.h / 2, fo, COL.door, K.wood);
      B.box(0.03, 0.3, 0.04, width / 2 - 0.16, 1.05, fo + offOut * 0.04, 0xb3a282, K.metal);
    }
  }
  B.pop();
}

function pergolas(B, plan) {
  // פרגולה בחצר העליונה (כמו במודל): x ‎-8.35..-6.90, y 3.80..6.90 במודל → z = ‎-y
  const g0 = LEVEL.ground, ph = 2.55;
  const px0 = -8.35, px1 = -6.9, z0 = -6.9, z1 = -3.8;
  for (const x of [px0 + 0.055, px1 - 0.055]) for (const z of [z0 + 0.055, z1 - 0.055]) B.box(0.09, ph, 0.09, x, g0 + ph / 2, z, COL.metal, K.metal, 0, { bottom: true });
  for (const x of [px0 + 0.05, px1 - 0.05]) B.box(0.1, 0.14, z1 - z0, x, g0 + ph - 0.05, (z0 + z1) / 2, COL.metal, K.metal);
  const n = Math.floor((z1 - z0) / 0.14);
  for (let i = 0; i <= n; i++) B.box(px1 - px0, 0.055, 0.055, (px0 + px1) / 2, g0 + ph + 0.02, z0 + 0.04 + (i * (z1 - z0 - 0.08)) / n, COL.oak, K.wood);
  // פרגולה בחצר התחתונה: מקצה הבית (x ‎-7.93) עד הגדר, מ-y ‎-7.0 עד 0
  const pe = -7.93, west = -11.6, roofH = 2.59;
  const corners = [[west, 7.0], [pe, 7.0], [pe, 0.05], [west, 0.05]];
  for (const [x, z] of corners) B.box(0.075, roofH + 1.2, 0.075, x, (roofH - 1.2) / 2, z, COL.metal, K.metal, 0, { bottom: true });
  for (let i = 0; i < 4; i++) { const a = corners[i], b = corners[(i + 1) % 4]; B.rod([a[0], roofH, a[1]], [b[0], roofH, b[1]], 0.045, COL.metal); }
  for (let z = 0.1; z < 7.0; z += 0.16) B.box(pe - west, 0.065, 0.055, (pe + west) / 2, roofH + 0.03, z, COL.oak, K.wood);
}

function extStairs(B, s) {
  B.at(s.x, 0, s.z, s.yaw);
  const n = s.n, h = s.rise, D = s.depth, W = s.width;
  for (let i = 0; i < n; i++) {
    const yy = ((i + 1) * h) / n, zz = -D / 2 + ((i + 0.5) * D) / n;
    // מדרגה מלאה (גוש אבן עד הקרקע) + שלח שיש
    B.box(W, yy, D / n + 0.002, 0, yy / 2, zz, COL.stoneRustic, K.stone, 0, { bottom: true });
    B.box(W + 0.02, 0.04, D / n + 0.03, 0, yy - 0.02, zz + 0.01, COL.stoneLight, K.marble, 0, { bottom: true });
  }
  for (const sx of [-1, 1]) {
    const xx = sx * (W / 2 - 0.04);
    const pts = [];
    for (let i = 0; i < n; i += 3) { const yy = ((i + 1) * h) / n, zz = -D / 2 + ((i + 0.5) * D) / n; B.rod([xx, yy, zz], [xx, yy + 0.94, zz], 0.012, COL.metal); pts.push([xx, yy + 0.94, zz]); }
    for (let i = 1; i < pts.length; i++) B.rod(pts[i - 1], pts[i], 0.02, COL.metal);
  }
  B.pop();
}

// ערוגות לאורך הגדר, עץ זית ועץ לימון בגינה, עציצים בחצר
function garden(B, plan, opt) {
  const g = plan.floors.basement.rooms.find((r) => /Garden/i.test(r.label));
  if (g) {
    const [cx, cz] = g.center;
    tree(B, cx - 2.2, 0, cz + 0.2, 1.0, 'olive');
    tree(B, cx + 2.4, 0, cz - 0.1, 0.8, 'lemon');
  }
  // ערוגה 45 ס"מ לאורך הגדר המערבית (כמו במודל): מ-(‎-13.66, 12.09) עד (‎-11.95, 7.0)
  bed(B, [-13.6, 12.0], [-12.0, 7.05], 0);
  bed(B, [-8.47, -6.96], [-8.07, -9.44], LEVEL.ground);
  // עציצים
  for (const p of opt.pots || []) pot(B, p[0], p[1], p[2], p[3] || 0.9);
}

function bed(B, a, b, y) {
  const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz);
  const ux = dx / L, uz = dz / L, nx = uz, nz = -ux; // הצד הפנימי (מזרחה)
  const o = 0.3;
  const cx = (a[0] + b[0]) / 2 + nx * o, cz = (a[1] + b[1]) / 2 + nz * o;
  const ry = Math.atan2(-dz, dx);
  B.box(L, 0.2, 0.45, cx, y + 0.1, cz, COL.stoneLight, K.stone, ry, { bottom: true });
  B.box(L - 0.06, 0.02, 0.39, cx, y + 0.205, cz, COL.soil, K.soil, ry);
  const n = Math.floor(L / 0.45);
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n - 0.5;
    const x = cx + ux * t * L, z = cz + uz * t * L;
    const hgt = 0.25 + hash(i * 7 + y) * 0.3;
    B.box(0.32, hgt, 0.3, x, y + 0.2 + hgt / 2, z, i % 2 ? COL.leaf : COL.leaf2, K.leaf, i * 0.7);
    if (i % 3 === 0) B.box(0.12, 0.08, 0.12, x, y + 0.24 + hgt, z, i % 2 ? 0xcaa067 : 0xb78477, K.fabric, i);
  }
}

function pot(B, x, y, z, s) {
  B.cyl(0.24 * s, 0.5 * s, x, y + 0.25 * s, z, 0xb7774f, K.plain, 10, true, 0.3 * s);
  B.cyl(0.36 * s, 0.6 * s, x, y + 0.75 * s, z, COL.leaf, K.leaf, 8, true, 0.18 * s);
}

function tree(B, x, y, z, s, type) {
  B.cyl(0.12 * s, 1.6 * s, x, y + 0.8 * s, z, 0x6b5640, K.wood, 7, false, 0.08 * s);
  const c = type === 'olive' ? 0x8a9a6a : 0x4f7a3e;
  B.cyl(1.25 * s, 1.0 * s, x, y + 2.0 * s, z, c, K.leaf, 9, true, 0.9 * s);
  B.cyl(0.95 * s, 0.8 * s, x + 0.2 * s, y + 2.75 * s, z - 0.1 * s, c, K.leaf, 9, true, 0.35 * s);
  if (type === 'lemon') for (let i = 0; i < 6; i++) { const a = i * 1.05; B.box(0.1, 0.1, 0.1, x + Math.cos(a) * 1.1 * s, y + (1.9 + (i % 2) * 0.5) * s, z + Math.sin(a) * 1.1 * s, 0xe8c547, K.lacquer, a); }
}

// ריצוף שצמוד לשטח (החניה והשביל): רשת תאים של 0.75 מ', כל פינה בגובה השטח + 4 ס"מ
function paveTerrain(B, poly, ground, color) {
  const xs = poly.map((p) => p[0]), zs = poly.map((p) => p[1]);
  const g = 0.75;
  const x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs);
  const nx = Math.max(1, Math.round((x1 - x0) / g)), nz = Math.max(1, Math.round((z1 - z0) / g));
  const dx = (x1 - x0) / nx, dz = (z1 - z0) / nz;
  const H = [];
  for (let j = 0; j <= nz; j++) { const row = []; for (let i = 0; i <= nx; i++) row.push(ground(x0 + i * dx, z0 + j * dz) + 0.05); H.push(row); }
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const cx = x0 + (i + 0.5) * dx, cz = z0 + (j + 0.5) * dz;
    if (!pointIn(cx, cz, poly)) continue;
    const a = [x0 + i * dx, H[j][i], z0 + j * dz], b = [x0 + (i + 1) * dx, H[j][i + 1], z0 + j * dz];
    const c = [x0 + (i + 1) * dx, H[j + 1][i + 1], z0 + (j + 1) * dz], d = [x0 + i * dx, H[j + 1][i], z0 + (j + 1) * dz];
    B.quad(a, d, c, b, [0, 1, 0], color, K.paving);
  }
}

// מדרגות הכניסה: מהסף (גובה 0) מערבה עד השטח
function entrySteps(B, s, P) {
  const r = s.drop / s.n, run = 0.3, W = 1.7;
  B.at(s.x, 0, s.z, 0);
  // פודסט מול הדלת
  B.box(0.4, P, W + 0.2, -0.2 - 0.05, -P / 2, 0, COL.stoneRustic, K.stone, 0, { bottom: true });
  B.box(0.42, 0.04, W + 0.22, -0.25, -0.02, 0, COL.stoneLight, K.marble);
  for (let i = 1; i < s.n; i++) {
    const top = -i * r, x = -0.45 - (i - 0.5) * run;
    B.box(run + 0.002, top + P, W, x, (top - P) / 2, 0, COL.stoneRustic, K.stone, 0, { bottom: true });
    B.box(run + 0.03, 0.04, W + 0.02, x - 0.015, top - 0.02, 0, COL.stoneLight, K.marble);
  }
  B.pop();
}

// ---------- רמת פירוט רחוקה: רשת אחת, קופסאות פשוטות, חלונות כמשטחים ----------
export function buildFar(plan, opt) {
  const B = createBuilder();
  const P = opt.plinth;
  const Bf = plan.floors.basement, Gf = plan.floors.ground;
  for (const r of Bf.rooms) {
    if (r.atGrade) continue;
    const garden = /Garden/i.test(r.label);
    if (r.indoor) B.prism(r.poly, -P, LEVEL.ground, COL.stone, K.stone, true, false);
    else B.prism(r.poly, -P, 0, COL.stoneRustic, K.stone, true, false);
    if (!r.indoor) B.flat(r.poly, 0.001, garden ? COL.grass : COL.paving, garden ? K.grass : K.paving, true, [], 0);
  }
  for (const r of Gf.rooms) {
    if (r.indoor) B.prism(r.poly, LEVEL.ground, ROOF_Y + 0.5, COL.stone, K.stone, true, false);
    else if (r.dropped) continue;
    else if (!r.balcony) {
      const overBasement = Bf.rooms.some((b) => b.indoor && pointIn(r.center[0], r.center[1], b.poly));
      B.prism(r.poly, overBasement ? LEVEL.ground - 0.1 : -P, LEVEL.ground, COL.stoneRustic, K.stone, !overBasement, false);
    } else B.prism(r.poly, LEVEL.ground - 0.25, LEVEL.ground + 1.0, COL.stone, K.stone, true, false);
  }
  // החלונות: משטח זכוכית קצת מחוץ לחזית
  let i = 0;
  for (const F of [Bf, Gf]) for (const w of F.walls) {
    if (w.h < 2 || w.outSide === 0 || w.outSide === 2) continue;
    for (const h of w.holes) {
      if (h.bay.wall !== w) continue;
      const xm = (h.a + h.b) / 2;
      const o = w.outSide * (w.t / 2 + 0.03);
      const lit = hash(i++ * 3.7 + 1) < 0.72 ? 1 : 0.15;
      const iswood = h.bay.kind !== 'window' && !/technal_34|technal_19|13812/.test(h.bay.id);
      B.box(h.b - h.a - 0.1, h.hi - h.lo - 0.08, 0.02, w.ax + w.ux * xm + w.nx * o, F.y0 + (h.lo + h.hi) / 2, w.az + w.uz * xm + w.nz * o,
        iswood ? COL.door : COL.glass, iswood ? K.wood : K.glass, Math.atan2(-w.uz, w.ux), { top: true, bottom: true, px: true, nx: true }, iswood ? 0 : lit);
    }
  }
  return { main: B.build(), tris: B.tris };
}
