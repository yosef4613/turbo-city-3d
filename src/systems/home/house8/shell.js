// בית השחקן — הבנייה מבחוץ של רמה אחת: רשת קרובה (חוץ מפורט + זכוכית בנפרד) ורשת רחוקה (LOD, קופסאות וגגות).
// הכול על הבונה של home/geom.js (צבע לקודקוד + סוג חומר), בחומר של home/material.js — קריאת ציור אחת לכל רשת.
// הבסיס של כל בניין: מעל הנקודה הגבוהה של השטח מתחתיו (+35 ס"מ), עם מסד אבן עד השטח ומדרגות מהדלת עד הקרקע.
// השביל, הרחבה, החניות והמוסך — בגובה השטח (הרכבים נוסעים על world.heightAt), הבריכה והמנחת — על משטח מוגבה עם קיר תומך.
import { createBuilder, K, pointIn } from '../geom.js';
import { K8, C, Q, paveGrid, wallHoles, opening, roofGable, roofHip, roofFlat, railing, tree, flowerPlot, bench, lampPost, helicopter, flag, swing, vegPatch, shed, pergola, lounger, umbrella, hash } from './parts.js';
import { WALL_T, STALL_W, STALL_D, inLot } from './layout.js';

const NOCAP = { bottom: true }; // מוטות דקים — בלי הפאה התחתונה
const kindOf = (T) => (T.mat === 'stone' ? K.stone : T.mat === 'glass' ? K.metal : K.plaster);

// ground(x, z) — גובה השטח במקומי (מטרים, יחסית ל-Y0 של הקבוצה)
export function buildHouse8(layout, cfg, ground, opt = {}) {
  const B = createBuilder(), G = createBuilder();
  const tall = []; // המבנים הגבוהים (לחסימת המצלמה מבחוץ)
  let heli = null, padTop = 0; // המסוק על המנחת — רשת נפרדת, כדי שמשימה תוכל לפנות את המנחת (house8.padClear)
  const blocks = [], bases = {}, doors = [];
  const gstat = (x0, z0, x1, z1, step = 1.0) => {
    let mx = -1e9, mn = 1e9;
    for (let x = x0; x <= x1 + 1e-6; x += Math.max(0.2, Math.min(step, (x1 - x0) / 2 || step))) for (let z = z0; z <= z1 + 1e-6; z += Math.max(0.2, Math.min(step, (z1 - z0) / 2 || step))) {
      const h = ground(x, z); if (h > mx) mx = h; if (h < mn) mn = h;
    }
    return { mx, mn };
  };
  const rectPoly = (x0, z0, x1, z1) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
  const n = layout.n;

  // ---------- הדשא והשבילים ----------
  const covered = [];
  for (const s of layout.sites) covered.push([s.x0 + 0.2, s.z0 + 0.2, s.x1 - 0.2, s.z1 - 0.2]);
  for (const g of [layout.garage.north, layout.garage.south]) if (g) covered.push([g.x0 + 0.3, g.z0 + 0.3, g.x1 - 0.3, g.z1 - 0.3]);
  if (layout.aqua) covered.push([layout.aqua.x0, layout.aqua.z0, layout.aqua.x1, layout.aqua.z1]);
  const isCov = (x, z) => covered.some((r) => x > r[0] && x < r[2] && z > r[1] && z < r[3]);
  const lot = cfg.lot;
  paveGrid(B, lot.x0, lot.z0, lot.x1, lot.z1, ground, C.grass, K.grass, 0.08, 0.8, (x, z) => isCov(x, z) || !inLot(cfg, x, z), C.grass2);
  if (n >= 7) for (const e of cfg.ext || []) paveGrid(B, e[0], e[1], e[2], e[3], ground, C.grass, K.grass, 0.08, 0.8, (x, z) => isCov(x, z), C.grass2);
  // השביל מהרחוב והרחבה מול הבית
  const D = layout.drive;
  const drvCol = n >= 5 ? 0x8f8a82 : n >= 3 ? 0xb0a794 : 0x9d9688;
  paveGrid(B, D.x0, D.z0, D.x1, D.z1, ground, drvCol, K.paving, 0.12, 0.9, null, null, D.edge);
  const ct = layout.court;
  paveGrid(B, ct.x0, ct.z0, ct.x1, ct.z1, ground, drvCol, K.paving, 0.12, 0.9);
  for (const z of [D.z0 - 0.12, D.z1 + 0.12]) paveGrid(B, D.x0, z - 0.12, D.x1, z + 0.12, ground, C.stoneLight, K.stone, 0.14, 0.9, null, null, D.edge);
  // שביל להולכי רגל
  const W = layout.walk;
  for (let i = 1; i < W.length; i++) {
    const [ax, az] = W[i - 1], [bx, bz] = W[i];
    const x0 = Math.min(ax, bx) - 0.7, x1 = Math.max(ax, bx) + 0.7, z0 = Math.min(az, bz) - 0.7, z1 = Math.max(az, bz) + 0.7;
    paveGrid(B, x0, z0, x1, z1, ground, C.paving, K.paving, 0.13, 0.9);
  }

  // ---------- המוסך ----------
  const stallsY = [];
  for (const row of [layout.garage.north, layout.garage.south]) if (row) buildGarageRow(row, row === layout.garage.north ? 1 : -1);
  for (const s of layout.stalls) stallsY.push(ground(s.x, s.z));
  function buildGarageRow(R, face) {
    // face=1 — הפתח בצד הדרומי (z1); face=-1 — בצד הצפוני (z0)
    const st = gstat(R.x0, R.z0, R.x1, R.z1, 0.8);
    const y0 = st.mn - 0.35, top = st.mx + (R.kind === 'garage' ? 3.15 : 2.65);
    const mainT = layout.main.T;
    const wallCol = mainT.mat === 'glass' ? 0xe9e6df : mainT.wall, wallK = kindOf(mainT);
    const openZ = face > 0 ? R.z1 : R.z0, backZ = face > 0 ? R.z0 : R.z1;
    // רצפה (בטון) לפי השטח וקווי החניות
    paveGrid(B, R.x0 + 0.15, R.z0 + 0.15, R.x1 - 0.15, R.z1 - 0.15, ground, C.concrete, K.paving, 0.1, 0.9);
    for (let i = 0; i <= R.n; i++) {
      const x = R.x1 - 0.2 - STALL_W * i;
      for (let k = 0; k < 4; k++) { const z = R.z0 + 0.5 + k * ((R.z1 - R.z0 - 1) / 4) + 0.6; B.box(0.08, 0.02, (R.z1 - R.z0 - 1) / 4, x, ground(x, z) + 0.115, z, C.white, K.lacquer); }
    }
    if (R.kind === 'carport') {
      // סככה: עמודי עץ, קורות וגג רעפים שטוח
      const ex = [R.x0 + 0.1, R.x1 - 0.1];
      for (let i = 0; i <= R.n; i++) {
        const x = i === 0 ? ex[1] : i === R.n ? ex[0] : R.x1 - 0.2 - STALL_W * i;
        if (i !== 0 && i !== R.n && R.n > 1) continue;
        for (const z of [R.z0 + 0.15, R.z1 - 0.15]) { const g = ground(x, z); B.box(0.16, top - g, 0.16, x, (top + g) / 2, z, C.wood, K.wood); }
      }
      for (const z of [R.z0 + 0.15, R.z1 - 0.15]) B.box(R.x1 - R.x0 + 0.3, 0.2, 0.14, (R.x0 + R.x1) / 2, top - 0.05, z, C.wood, K.wood);
      for (let x = R.x0; x <= R.x1 + 0.01; x += 0.6) B.box(0.08, 0.14, R.z1 - R.z0 + 0.4, x, top + 0.1, (R.z0 + R.z1) / 2, C.wood, K.wood);
      Q(B, [R.x0 - 0.3, top + 0.28, backZ - face * 0.3], [R.x1 + 0.3, top + 0.28, backZ - face * 0.3], [R.x1 + 0.3, top + 0.12, openZ + face * 0.4], [R.x0 - 0.3, top + 0.12, openZ + face * 0.4], [0, 1, 0], layout.main.T.roof || 0x8a5a40, K8.tiles);
      Q(B, [R.x0 - 0.3, top + 0.27, backZ - face * 0.3], [R.x1 + 0.3, top + 0.27, backZ - face * 0.3], [R.x1 + 0.3, top + 0.11, openZ + face * 0.4], [R.x0 - 0.3, top + 0.11, openZ + face * 0.4], [0, -1, 0], C.wood, K.wood);
      // פנס בסככה
      B.box(0.5, 0.06, 0.2, (R.x0 + R.x1) / 2, top - 0.18, (R.z0 + R.z1) / 2, C.lamp, K.lamp);
      return;
    }
    // מבנה מוסך: קיר אחורי, קירות צד, עמודים בין הפתחים, גג שטוח, קופסת דלת גלילה מורמת
    const t = 0.25;
    B.segBox(R.x0, backZ, R.x1, backZ, y0, top, t, wallCol, wallK);
    for (const x of [R.x0 + t / 2, R.x1 - t / 2]) B.segBox(x, R.z0, x, R.z1, y0, top, t, wallCol, wallK);
    blocks.push(rectPoly(R.x0 - 0.1, backZ - 0.2, R.x1 + 0.1, backZ + 0.2));
    blocks.push(rectPoly(R.x0 - 0.1, R.z0, R.x0 + 0.35, R.z1));
    blocks.push(rectPoly(R.x1 - 0.35, R.z0, R.x1 + 0.1, R.z1));
    const doorTop = st.mx + 2.45;
    for (let i = 0; i <= R.n; i++) {
      const x = R.x1 - 0.2 - STALL_W * i;
      if (i > 0 && i < R.n) { B.box(0.36, top - y0, 0.4, x, (top + y0) / 2, openZ - face * 0.2, wallCol, wallK); blocks.push(rectPoly(x - 0.22, openZ - face * 0.45 - 0.05, x + 0.22, openZ + 0.05)); }
      if (i < R.n) {
        const cx = x - STALL_W / 2;
        // קופסת הדלת הגלילה (פתוחה)
        B.box(STALL_W - 0.36, 0.36, 0.34, cx, doorTop + 0.18, openZ - face * 0.25, 0xd9d6cf, K.metal);
        B.box(STALL_W - 0.36, 0.06, 0.06, cx, doorTop + 0.02, openZ - face * 0.1, 0x9aa0a4, K.metal);
        // תאורה בתקרה
        B.box(1.2, 0.05, 0.16, cx, top - 0.32, (R.z0 + R.z1) / 2, C.lamp, K.lamp);
        // מדף כלים / ארון בקיר האחורי (רמה 3: "וציוד")
        if (n >= 3 && i % 2 === 0) { B.box(1.6, 1.8, 0.4, cx, st.mx + 0.95, backZ + face * 0.38, 0x8e939a, K.metal); for (let k = 0; k < 3; k++) B.box(1.5, 0.03, 0.36, cx, st.mx + 0.4 + k * 0.6, backZ + face * 0.4, 0x6d7278, K.metal); }
      }
    }
    // הקיר שמעל הפתחים
    B.segBox(R.x0, openZ - face * 0.2, R.x1, openZ - face * 0.2, doorTop + 0.36, top, 0.4, wallCol, wallK);
    // גג שטוח עם מעקה
    roofFlat(B, R.x0 - 0.05, R.z0 - 0.05, R.x1 + 0.05, R.z1 + 0.05, top, wallCol, wallK, 0.35);
    // תקרה מבפנים
    B.flat(rectPoly(R.x0, R.z0, R.x1, R.z1), top - 0.25, 0xe8e6e0, K.plaster, false);
    // פנס מעל הפתח
    for (let i = 0; i < R.n; i += 2) B.box(0.3, 0.2, 0.14, R.x1 - 0.2 - STALL_W * (i + 0.5), doorTop + 0.55, openZ + face * 0.08, C.lamp, K.lamp);
  }

  // ---------- הבניינים ----------
  for (const s of layout.sites) buildSite(s);
  function buildSite(s) {
    const T = s.T, fh = s.fh;
    const st = gstat(s.x0 - 0.5, s.z0 - 0.5, s.x1 + 0.5, s.z1 + 0.5, 1.0);
    const hb = st.mx + (T.palace ? 0.75 : T.grand ? 0.6 : 0.4);
    bases[s.b] = hb;
    const wallCol = T.wall, wk = kindOf(T);
    const plinthCol = T.plinth || C.stoneRustic;
    // מסד
    B.box(s.W + 0.12, hb - (st.mn - 0.4), s.D + 0.12, (s.x0 + s.x1) / 2, (hb + st.mn - 0.4) / 2, (s.z0 + s.z1) / 2, plinthCol, K.stone, 0, { bottom: true, top: true });
    B.box(s.W + 0.2, 0.06, s.D + 0.2, (s.x0 + s.x1) / 2, hb - 0.03, (s.z0 + s.z1) / 2, C.stoneLight, K.stone, 0, { bottom: true });
    blocks.push(rectPoly(s.x0 - 0.1, s.z0 - 0.1, s.x1 + 0.1, s.z1 + 0.1)); tall.push([s.x0 - 0.1, s.z0 - 0.1, s.x1 + 0.1, s.z1 + 0.1]);
    const nfWalls = s.nf;
    const outline = (f) => {
      if (s.type === 'PH8' && f === 2) return [[0, 0], [s.W, 0], [s.W, s.D], [12.4, s.D], [12.4, 7], [0, 7]];
      return [[0, 0], [s.W, 0], [s.W, s.D], [0, s.D]];
    };
    const sideOf = (a, b) => (a[1] === 0 && b[1] === 0 ? 'N' : a[1] === s.D && b[1] === s.D ? 'S' : a[0] === 0 && b[0] === 0 ? 'W' : a[0] === s.W && b[0] === s.W ? 'E' : 'X');
    const lit = (i) => hash(i * 3.7 + n * 11.3) < 0.72;
    let wi = 0;
    for (let f = 0; f < nfWalls; f++) {
      const y0 = hb + f * fh, y1 = y0 + fh;
      const poly = outline(f);
      for (let e = 0; e < poly.length; e++) {
        const a = poly[e], b = poly[(e + 1) % poly.length];
        const side = sideOf(a, b);
        // הקיר: קו המרכז פנימה מהקצה בחצי עובי. כיוון: עם כיוון השעון במבט מלמעלה (x מזרחה, z דרומה) → הנורמל החוצה = (-uz, ux)·(-1)
        const ax = s.x0 + a[0], az = s.z0 + a[1], bx = s.x0 + b[0], bz = s.z0 + b[1];
        const L = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / L, uz = (bz - az) / L;
        const nx = uz * -1 * -1, nz = -ux; // החוצה (פוליגון עם כיוון השעון במסך)
        const ox = -nx * WALL_T / 2, oz = -nz * WALL_T / 2;
        // הפתחים בצד הזה: a/b לאורך הצד מ-x0 (N/S) או מ-z0 (E/W); מומרים למרחק מתחילת הקטע
        const holes = [];
        if (side !== 'X') {
          for (const o of s.openings) {
            if (o.side !== side || o.f !== f) continue;
            let pa, pb;
            if (side === 'N') { pa = o.a - a[0]; pb = o.b - a[0]; }
            else if (side === 'S') { pa = a[0] - o.b; pb = a[0] - o.a; }
            else if (side === 'E') { pa = o.a - a[1]; pb = o.b - a[1]; }
            else { pa = a[1] - o.b; pb = a[1] - o.a; }
            if (pb <= 0 || pa >= L) continue;
            holes.push({ a: pa, b: pb, lo: o.lo, hi: o.hi, o });
          }
        } else if (s.type === 'PH8' && Math.abs(a[1] - 7) < 0.01 && Math.abs(b[1] - 7) < 0.01) {
          for (const c of [2.2, 6.2, 10.2]) holes.push({ a: L - c - 0.75, b: L - c + 0.75, lo: 0, hi: 2.5, o: { kind: 'french' } });
        }
        if (T.studio) {
          // ביתן זכוכית: מסגרות אנכיות וזכוכית מלאה
          B.segBox(ax + ox, az + oz, bx + ox, bz + oz, y0, y0 + 0.12, WALL_T, 0x2b2f36, K.metal);
          B.segBox(ax + ox, az + oz, bx + ox, bz + oz, y1 - 0.35, y1, WALL_T, 0x2b2f36, K.metal);
          const cnt = Math.max(2, Math.round(L / 1.6));
          for (let i = 0; i <= cnt; i++) { const t = (i / cnt) * L; B.box(0.08, fh - 0.35, 0.14, ax + ux * t + ox, y0 + (fh - 0.35) / 2, az + uz * t + oz, 0x2b2f36, K.metal, Math.atan2(-uz, ux)); }
          G.segBox(ax + ox * 0.6, az + oz * 0.6, bx + ox * 0.6, bz + oz * 0.6, y0 + 0.12, y1 - 0.35, 0.03, 0x5b7480, K.glass, null, lit(wi++) ? 1 : 0);
          // דלת הסטודיו
          if (side === 'S') B.box(1.2, 2.2, 0.06, s.x0 + s.doorX, y0 + 1.1, s.z1 - 0.02, 0x2b2f36, K.metal);
          continue;
        }
        wallHoles(B, ax + ox, az + oz, bx + ox, bz + oz, y0, y1, WALL_T, holes, wallCol, wk, WALL_T / 2);
        for (const h of holes) {
          const o = h.o;
          const isDoor = o.kind === 'door';
          opening(B, G, ax + ox, az + oz, ux, uz, nx, nz, h.a, h.b, y0, h.lo, h.hi, WALL_T, {
            noLeaf: isDoor && s.main, kind: o.kind, frame: isDoor ? T.frame : T.frame, door: T.door, sill: C.stoneLight, shut: T.shut, modern: !!T.modern, grand: !!T.grand || !!T.palace, stone: T.mat === 'stone', lit: lit(wi++),
          });
        }
        // פס אבן בין הקומות / קרניז
        if ((T.stoneBand || T.palace || T.grand) && f > 0) B.segBox(ax - ux * 0.05, az - uz * 0.05, bx + ux * 0.05, bz + uz * 0.05, y0 - 0.1, y0 + 0.12, WALL_T + 0.1, T.palace ? 0xf8f2e4 : C.stoneLight, K.stone);
      }
      // פינות מסותתות (אחוזה וארמון)
      if (T.grand || T.palace) for (const [px, pz] of [[0, 0], [s.W, 0], [s.W, s.D], [0, s.D]]) {
        if (s.type === 'PH8' && f === 2 && pz === s.D && px === 0) continue;
        for (let k = 0; k < Math.floor(fh / 0.6); k++) {
          const big = k % 2 === 0;
          B.box(big ? 0.62 : 0.4, 0.28, big ? 0.4 : 0.62, s.x0 + px + (px ? -0.17 : 0.17), y0 + 0.3 + k * 0.6, s.z0 + pz + (pz ? -0.17 : 0.17), T.palace ? 0xfbf6ea : C.stoneLight, K.stone);
        }
      }
    }
    const wallTop = hb + nfWalls * fh;
    // קרניז עליון
    if (T.roofType !== 'flat') for (const [a, b] of [[[s.x0, s.z0], [s.x1, s.z0]], [[s.x1, s.z0], [s.x1, s.z1]], [[s.x1, s.z1], [s.x0, s.z1]], [[s.x0, s.z1], [s.x0, s.z0]]]) {
      if (s.type === 'PH8') continue;
      B.segBox(a[0], a[1], b[0], b[1], wallTop - 0.18, wallTop, WALL_T + 0.12, T.grand ? C.stoneLight : 0xf3efe6, K.stone);
    }
    // ---- הגג ----
    let ridge = wallTop;
    if (s.type === 'PH8') {
      const yTop2 = hb + 2 * fh;
      const y3 = hb + 3 * fh;
      // מרפסת הגג (מעל הקומה השנייה) — רצפה ומעקה עמודונים
      B.flat(rectPoly(s.x0, s.z0 + 7, s.x0 + 12.4, s.z1), yTop2 + 0.06, 0xe8dcc4, K.marble, true);
      B.segBox(s.x0, s.z0 + 7, s.x0, s.z1, yTop2 - 0.25, yTop2 + 0.05, WALL_T + 0.14, 0xf8f2e4, K.stone);
      B.segBox(s.x0, s.z1, s.x0 + 12.4, s.z1, yTop2 - 0.25, yTop2 + 0.05, WALL_T + 0.14, 0xf8f2e4, K.stone);
      railing(B, G, s.x0 + 0.15, s.z0 + 7.15, s.x0 + 0.15, s.z1 - 0.15, yTop2 + 0.05, 'spindle');
      railing(B, G, s.x0 + 0.15, s.z1 - 0.15, s.x0 + 12.3, s.z1 - 0.15, yTop2 + 0.05, 'spindle');
      // גג רעפים על הגוש הצפוני, גג שטוח עם מעקה על הגוש המזרחי
      for (const [a, b] of [[[s.x0, s.z0], [s.x1, s.z0]], [[s.x1, s.z0], [s.x1, s.z1]], [[s.x0, s.z0], [s.x0, s.z0 + 7]]]) B.segBox(a[0], a[1], b[0], b[1], y3 - 0.2, y3, WALL_T + 0.14, 0xf8f2e4, K.stone);
      ridge = roofHip(B, s.x0, s.z0, s.x1, s.z0 + 7, y3, T.roof, 0.55, 0.55);
      roofFlat(B, s.x0 + 12.4, s.z0 + 7, s.x1, s.z1, y3, wallCol, wk, 0.7, 0xf8f2e4);
      // כיפה קטנה מעל אולם הכניסה
      B.cyl(1.1, 0.5, s.x0 + 15.2, y3 + 0.95, s.z0 + 10, 0xf8f2e4, K.stone, 14);
      B.cyl(1.0, 1.0, s.x0 + 15.2, y3 + 1.65, s.z0 + 10, 0x5d7f8a, K.metal, 14, true, 0.15);
      B.cyl(0.05, 0.6, s.x0 + 15.2, y3 + 2.4, s.z0 + 10, C.gold, K.metal, 6);
    } else if (T.roofType === 'gable') ridge = roofGable(B, s.x0, s.z0, s.x1, s.z1, wallTop, T.roof, wallCol, wk, 0.45, 0.6);
    else if (T.roofType === 'hip') ridge = roofHip(B, s.x0, s.z0, s.x1, s.z1, wallTop, T.slate ? 0x5f5a56 : T.roof, 0.5, T.slate ? 0.5 : 0.55, T.slate ? K.roof : K8.tiles);
    else if (T.studio) {
      // גג שטוח דק עם שוליים בולטים
      B.box(s.W + 1.2, 0.3, s.D + 1.2, (s.x0 + s.x1) / 2, wallTop + 0.1, (s.z0 + s.z1) / 2, 0x2f343a, K.metal);
      B.flat(rectPoly(s.x0 - 0.6, s.z0 - 0.6, s.x1 + 0.6, s.z1 + 0.6), wallTop - 0.06, 0xe7e9ea, K.plaster, false);
    } else {
      roofFlat(B, s.x0, s.z0, s.x1, s.z1, wallTop, wallCol, wk, 0.6);
      // מודרני: שוליים בולטים מעל הקומה העליונה + דוד שמש וקולטים
      B.box(s.W + 0.9, 0.18, s.D + 0.9, (s.x0 + s.x1) / 2, wallTop - 0.015, /* התחתית מעל התקרה של הפנים (0.16 מתחת לקצה הקיר) — נמוך מזה כיסה אותה בשחור */ (s.z0 + s.z1) / 2, T.porch || 0x3b4248, K.lacquer, 0, { top: true });
      for (let k = 0; k < 2; k++) {
        const px = s.x0 + 2 + k * 2.4, pz = s.z0 + 1.5;
        Q(B, [px, wallTop + 0.3, pz + 1.2], [px + 2, wallTop + 0.3, pz + 1.2], [px + 2, wallTop + 1.1, pz], [px, wallTop + 1.1, pz], [0, 1, 1], 0x24324a, K.glass);
        B.cyl(0.28, 1.6, px + 1, wallTop + 1.35, pz - 0.4, 0xe9e9e6, K.metal, 10, true);
      }
    }
    // ארובה (גגות רעפים)
    if (T.roofType !== 'flat' && !T.studio) {
      const cx = s.x0 + s.W * 0.28, cz = s.z0 + s.D * 0.35;
      B.box(0.7, ridge - wallTop + 0.8, 0.7, cx, (wallTop + ridge + 0.8) / 2, cz, T.mat === 'stone' ? T.wall : 0xc9bba4, T.mat === 'stone' ? K.stone : K.plaster);
      B.box(0.86, 0.1, 0.86, cx, ridge + 0.85, cz, C.stoneLight, K.stone);
    }
    // לוחות סולאריים (רמה 4): על השיפוע הדרומי
    if (T.pv) {
      const ye = wallTop - 0.5 * Math.tan(0.5), half = (s.D + 1) / 2, yr = ye + half * Math.tan(0.5);
      for (let k = 0; k < 6; k++) {
        const x0 = s.x0 + 1.6 + k * 1.6, x1 = x0 + 1.45;
        const zA = s.z1 + 0.5 - 0.8, zB = s.z1 + 0.5 - half + 1.2;
        const yA = ye + (0.8) * Math.tan(0.5) + 0.06, yB = ye + (half - 1.2) * Math.tan(0.5) + 0.06;
        if (yB > yr) continue;
        Q(G, [x0, yA, zA], [x1, yA, zA], [x1, yB, zB], [x0, yB, zB], [0, 1, 1], 0x1e2c48, K.glass);
      }
    }
    // ---- מרפסות ----
    for (const b of s.balconies) {
      const y = hb + b.f * fh;
      B.box(b.x1 - b.x0, 0.22, b.z1 - b.z0 + 0.15, (b.x0 + b.x1) / 2, y - 0.11, (b.z0 + b.z1) / 2 - 0.07, T.modern ? 0xf4f2ec : C.stoneLight, K.stone);
      B.flat(rectPoly(b.x0, b.z0, b.x1, b.z1), y + 0.005, T.modern ? 0xcfcac0 : 0xd9cdb4, K.tile, true);
      const type = T.modern ? 'glass' : T.palace || T.grand ? 'spindle' : 'iron';
      railing(B, G, b.x0 + 0.05, b.z1 - 0.05, b.x1 - 0.05, b.z1 - 0.05, y, type);
      railing(B, G, b.x0 + 0.05, b.z0, b.x0 + 0.05, b.z1 - 0.05, y, type);
      railing(B, G, b.x1 - 0.05, b.z0, b.x1 - 0.05, b.z1 - 0.05, y, type);
      // קונזולות מתחת
      if (!T.modern) for (let x = b.x0 + 0.5; x < b.x1; x += 1.6) B.box(0.16, 0.36, b.z1 - b.z0, x, y - 0.4, (b.z0 + b.z1) / 2, C.stoneLight, K.stone);
      // עציצים במרפסת
      B.cyl(0.18, 0.36, b.x1 - 0.4, y + 0.18, b.z1 - 0.4, 0xb7774f, K.plain, 8, true, 0.22);
      B.cyl(0.3, 0.45, b.x1 - 0.4, y + 0.6, b.z1 - 0.4, C.leaf, K.leaf, 8, true, 0.12);
    }
    // ---- הכניסה: חופה / סטיו, מדרגות, פנסים ----
    const dx = s.x0 + s.doorX, dz = s.z1;
    const stepW = T.palace ? 4.2 : T.grand ? 3.2 : s.main ? 2.0 : 1.6;
    const g0 = ground(dx, dz + 2);
    const drop = Math.max(0, hb - g0);
    // אגף שהדלת שלו מול הבריכה (רמות 6, 7): מרפסת קטנה עם מעקה, בלי מדרגות — הן ירדו לתוך המים
    const A = layout.aqua, over = !s.main && A && dx > A.x0 - 1.5 && dx < A.x1 + 1.5 && dz < A.z0 && dz + (T.grand || T.palace ? 2.0 : 1.3) + Math.ceil(drop / 0.16) * 0.32 > A.z0;
    const nst = over ? 0 : Math.max(1, Math.ceil(drop / 0.16)), rise = drop / (nst || 1), run = 0.32;
    const porch = over ? Math.min(0.9, A.z0 - 0.4 - dz) : T.grand || T.palace ? 2.0 : 1.3;
    if (over) for (const [a, b, c, d] of [[-1, porch - 0.06, 1, porch - 0.06], [-1, 0.05, -1, porch - 0.06], [1, 0.05, 1, porch - 0.06]]) railing(B, G, dx + a * (stepW / 2 + 0.12), dz + b, dx + c * (stepW / 2 + 0.12), dz + d, hb, T.modern ? 'glass' : 'iron');
    B.box(stepW + 0.4, hb - (g0 - 0.3), porch, dx, (hb + g0 - 0.3) / 2, dz + porch / 2, C.stoneRustic, K.stone, 0, { bottom: true, top: true });
    B.box(stepW + 0.44, 0.05, porch + 0.04, dx, hb - 0.02, dz + porch / 2, C.stoneLight, K.marble);
    for (let i = 1; i <= nst; i++) {
      const top = hb - i * rise, z = dz + porch + (i - 0.5) * run;
      const gb = ground(dx, z) - 0.3;
      if (top - gb < 0.02) break;
      B.box(stepW, top - gb, run + 0.01, dx, (top + gb) / 2, z, C.stoneRustic, K.stone, 0, { bottom: true });
      B.box(stepW + 0.04, 0.04, run + 0.04, dx, top - 0.02, z - 0.015, C.stoneLight, K.marble);
    }
    const outZ = dz + porch + nst * run + 0.7;
    blocks.push(rectPoly(dx - stepW / 2 - 0.2, dz, dx + stepW / 2 + 0.2, dz + porch + nst * run * 0.6));
    // sill — קו הסף של הכניסה בהליכה (core/walkdoor.js): לרגלי המדרגות, ולא פחות מ-0.3 מ' לפני המקום שבו הקיר עוצר (blocks + 0.25)
    const sill = { x: dx, z: dz + porch + Math.max(nst * run + 0.1, nst * run * 0.6 + 0.55), halfW: stepW / 2 };
    doors.push({ site: s.b, x: dx, z: dz, y: hb, out: { x: dx, z: outZ }, main: s.main, sill, leaf: { x: dx, y: hb, z: dz - 0.12, w: 0.98, h: 1.83, color: T.door } });
    // חופה
    if (T.palace || T.grand) {
      // סטיו עם עמודים וגמלון (פדימנט)
      const cols = T.palace ? 4 : 2, pw = T.palace ? 5.2 : 3.6, ph = T.palace ? fh * 1.0 - 0.1 : fh - 0.2;
      for (let i = 0; i < cols; i++) {
        const x = dx - pw / 2 + 0.3 + (i * (pw - 0.6)) / (cols - 1);
        B.cyl(0.2, ph - 0.4, x, hb + (ph - 0.4) / 2 + 0.2, dz + porch - 0.3, 0xfbf6ea, K.stone, 12, false, 0.17);
        B.box(0.5, 0.2, 0.5, x, hb + 0.1, dz + porch - 0.3, 0xfbf6ea, K.stone);
        B.box(0.5, 0.2, 0.5, x, hb + ph - 0.1, dz + porch - 0.3, 0xfbf6ea, K.stone);
      }
      B.box(pw + 0.4, 0.4, porch + 0.2, dx, hb + ph + 0.2, dz + porch / 2, 0xfbf6ea, K.stone);
      const yy = hb + ph + 0.4, zf = dz + porch + 0.1;
      Q(B, [dx - pw / 2 - 0.2, yy, zf], [dx + pw / 2 + 0.2, yy, zf], [dx, yy + 1.1, zf], [dx, yy + 1.1, zf], [0, 0, 1], 0xfbf6ea, K.stone);
      Q(B, [dx - pw / 2 - 0.2, yy, zf], [dx, yy + 1.1, zf], [dx, yy + 1.1, dz], [dx - pw / 2 - 0.2, yy, dz], [-1, 1, 0], T.roof, K8.tiles);
      Q(B, [dx + pw / 2 + 0.2, yy, zf], [dx, yy + 1.1, zf], [dx, yy + 1.1, dz], [dx + pw / 2 + 0.2, yy, dz], [1, 1, 0], T.roof, K8.tiles);
      for (const sx of [-1, 1]) B.box(0.34, 0.5, 0.34, dx + sx * (pw / 2 - 0.1), hb + ph - 0.6, dz + 0.25, C.lamp, K.lamp);
    } else if (T.modern || T.studio) {
      B.box(stepW + 1.4, 0.18, porch + 0.5, dx, hb + 2.75, dz + (porch + 0.5) / 2, T.porch || 0x3b4248, K.lacquer);
      B.box(1.2, 0.04, 0.3, dx, hb + 2.64, dz + porch / 2, C.lamp, K.lamp);
    } else {
      // גגון רעפים על זיזים
      const cw = stepW + 0.6, y = hb + 2.55;
      Q(B, [dx - cw / 2, y + 0.55, dz], [dx + cw / 2, y + 0.55, dz], [dx + cw / 2, y, dz + 1.05], [dx - cw / 2, y, dz + 1.05], [0, 1, 1], T.roof || 0x8a4a32, K8.tiles);
      Q(B, [dx - cw / 2, y + 0.53, dz], [dx + cw / 2, y + 0.53, dz], [dx + cw / 2, y - 0.02, dz + 1.05], [dx - cw / 2, y - 0.02, dz + 1.05], [0, -1, 0], C.wood, K.wood);
      for (const sx of [-1, 1]) B.rod([dx + sx * (cw / 2 - 0.15), y - 0.55, dz + 0.02], [dx + sx * (cw / 2 - 0.15), y, dz + 0.95], 0.04, C.woodDark, K.wood);
      for (const sx of [-1, 1]) B.box(0.18, 0.3, 0.18, dx + sx * 0.9, hb + 2.05, dz + 0.12, C.lamp, K.lamp);
    }
    // מספר בית / לוחית
    if (s.main) B.box(0.36, 0.24, 0.03, dx + 1.0, hb + 1.65, dz + 0.02, 0x2c5a8a, K.lacquer);
    // עציצים משני צדי הדלת
    for (const sx of [-1, 1]) {
      const px = dx + sx * (stepW / 2 + 0.05);
      B.cyl(0.22, 0.5, px, hb + 0.25, dz + 0.4, T.modern ? 0x3b4248 : 0xb7774f, K.plain, 10, true, 0.28);
      if (T.modern) B.box(0.34, 0.9, 0.34, px, hb + 0.95, dz + 0.4, C.leaf, K.leaf);
      else B.cyl(0.34, 0.7, px, hb + 0.85, dz + 0.4, C.leaf, K.leaf, 8, true, 0.12);
    }
  }

  // ---------- הבריכה ----------
  let pool = null; // גובה המשטח שמסביב לבריכה (dk) וגובה המים (yw) — לשחייה (home/life/yard.js)
  if (layout.aqua) {
    const P = layout.aqua, m = 1.5;
    const st = gstat(P.x0 - m, P.z0 - m, P.x1 + m, P.z1 + m, 1);
    const dk = st.mx + 0.18;
    const X0 = P.x0 - m, X1 = P.x1 + m, Z0 = P.z0 - m, Z1 = P.z1 + m;
    const yb = st.mn - 0.4;
    // קיר תומך + משטח סביב (4 חלקים סביב הבור)
    for (const [a, b, c, d] of [[X0, Z0, X1, P.z0], [X0, P.z1, X1, Z1], [X0, P.z0, P.x0, P.z1], [P.x1, P.z0, X1, P.z1]]) {
      B.box(c - a, dk - yb, d - b, (a + c) / 2, (dk + yb) / 2, (b + d) / 2, C.stoneRustic, K.stone, 0, { bottom: true, top: true });
      B.flat(rectPoly(a, b, c, d), dk, n >= 6 ? 0xece4d6 : C.paving, n >= 6 ? K.marble : K.paving, true);
    }
    // שפה (קופינג)
    for (const [a, b, c, d] of [[P.x0 - 0.35, P.z0 - 0.35, P.x1 + 0.35, P.z0], [P.x0 - 0.35, P.z1, P.x1 + 0.35, P.z1 + 0.35], [P.x0 - 0.35, P.z0, P.x0, P.z1], [P.x1, P.z0, P.x1 + 0.35, P.z1]]) B.box(c - a, 0.06, d - b, (a + c) / 2, dk + 0.03, (b + d) / 2, C.white, K.marble);
    // הבור: קירות פנימיים ומים
    const yw = dk - 0.14, yf = dk - 1.5; pool = { dk, yw };
    Q(B, [P.x0, yf, P.z0], [P.x1, yf, P.z0], [P.x1, dk, P.z0], [P.x0, dk, P.z0], [0, 0, 1], C.tileBlue, K.tile);
    Q(B, [P.x0, yf, P.z1], [P.x1, yf, P.z1], [P.x1, dk, P.z1], [P.x0, dk, P.z1], [0, 0, -1], C.tileBlue, K.tile);
    Q(B, [P.x0, yf, P.z0], [P.x0, yf, P.z1], [P.x0, dk, P.z1], [P.x0, dk, P.z0], [1, 0, 0], C.tileBlue, K.tile);
    Q(B, [P.x1, yf, P.z0], [P.x1, yf, P.z1], [P.x1, dk, P.z1], [P.x1, dk, P.z0], [-1, 0, 0], C.tileBlue, K.tile);
    B.flat(rectPoly(P.x0, P.z0, P.x1, P.z1), yw, C.water, K8.water, true, [], 0);
    // סולם
    for (const sx of [-0.25, 0.25]) B.rod([P.x0 + 1 + sx, dk - 0.6, P.z0 + 0.12], [P.x0 + 1 + sx, dk + 0.8, P.z0 - 0.15], 0.03, 0xd8dcdf, K.metal);
    blocks.push(rectPoly(X0, Z0, X1, Z1));
    layout.loungers.forEach((l, i) => lounger(B, l.x, dk, l.z, l.ry, i));
    if (layout.loungers.length) umbrella(B, P.x0 + 1 + layout.loungers.length * 1.4, dk, P.z0 - 1.2);
    // מדרגות מהקרקע אל המשטח (צד מערב)
    stairsTo(X0 - 0.1, (Z0 + Z1) / 2, dk, -1, 0, 1.4);
  }
  // מדרגות קטנות ממשטח מוגבה אל הקרקע (כיוון dx/dz)
  function stairsTo(x, z, top, dx, dz, w) {
    const g = ground(x + dx * 1, z + dz * 1);
    const drop = top - g;
    if (drop < 0.2) return;
    const nn = Math.ceil(drop / 0.17), r = drop / nn;
    for (let i = 1; i <= nn; i++) {
      const tt = top - i * r, cx = x + dx * (i - 0.5) * 0.3, cz = z + dz * (i - 0.5) * 0.3;
      const gb = ground(cx, cz) - 0.3;
      if (tt - gb < 0.02) break;
      B.box(dx ? 0.31 : w, tt - gb, dz ? 0.31 : w, cx, (tt + gb) / 2, cz, C.stoneRustic, K.stone, 0, { bottom: true });
      B.box(dx ? 0.33 : w + 0.04, 0.04, dz ? 0.33 : w + 0.04, cx, tt - 0.02, cz, C.stoneLight, K.marble);
    }
  }

  // ---------- המנחת והמסוק ----------
  if (layout.pad) {
    const P = layout.pad;
    const st = gstat(P.x - P.r, P.z - P.r, P.x + P.r, P.z + P.r, 1);
    const top = st.mx + 0.25, yb = st.mn - 0.4;
    const N = 20, poly = [];
    for (let i = 0; i < N; i++) { const a = (i / N) * Math.PI * 2; poly.push([P.x + Math.cos(a) * P.r, P.z + Math.sin(a) * P.r]); }
    B.prism(poly, yb, top, 0x9a968e, K.paving, true, false);
    // טבעת לבנה ו-H
    const ring = [], ringIn = [];
    for (let i = 0; i < N; i++) { const a = (i / N) * Math.PI * 2; ring.push([P.x + Math.cos(a) * (P.r - 0.5), P.z + Math.sin(a) * (P.r - 0.5)]); ringIn.push([P.x + Math.cos(a) * (P.r - 0.85), P.z + Math.sin(a) * (P.r - 0.85)]); }
    B.flat(ring, top + 0.008, C.white, K.lacquer, true, [ringIn.slice().reverse()]);
    B.box(0.4, 0.01, 3.0, P.x - 1.0, top + 0.01, P.z, C.white, K.lacquer);
    B.box(0.4, 0.01, 3.0, P.x + 1.0, top + 0.01, P.z, C.white, K.lacquer);
    B.box(1.6, 0.01, 0.4, P.x, top + 0.01, P.z, C.white, K.lacquer);
    for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; B.box(0.18, 0.12, 0.18, P.x + Math.cos(a) * (P.r - 0.2), top + 0.06, P.z + Math.sin(a) * (P.r - 0.2), 0x9fd36a, K.lamp); }
    { const HB = createBuilder(); helicopter(HB, HB, P.x + 0.3, top, P.z - 0.2, 0.35); heli = HB.build(); padTop = top; }
    blocks.push(poly);
    // המדרגות בצד הצפון-מערבי (שם השטח גבוה — מעט מדרגות)
    stairsTo(P.x - Math.sqrt(P.r * P.r - 9) - 0.1, P.z - 3, top, -1, 0, 1.6);
    // שרוול רוח
    B.cyl(0.04, 3.2, P.x + P.r - 0.6, top + 1.6, P.z + P.r * 0.55, 0xd8dcdf, K.metal, 6, false);
    B.cyl(0.18, 0.9, P.x + P.r - 0.15, top + 3.0, P.z + P.r * 0.55, 0xe86a2a, K.fabric, 8, false, 0.1);
  }

  // ---------- המזרקה ----------
  if (layout.fountain) {
    const F = layout.fountain;
    const g = gstat(F.x - F.r, F.z - F.r, F.x + F.r, F.z + F.r, 0.8);
    const y = g.mx;
    B.cyl(F.r, 0.55 + (g.mx - g.mn), F.x, y + 0.275 - (g.mx - g.mn) / 2, F.z, C.stoneLight, K.stone, 18, true);
    B.cyl(F.r - 0.2, 0.02, F.x, y + 0.5, F.z, C.water, K8.water, 18, true);
    B.cyl(0.25, 1.2, F.x, y + 1.0, F.z, C.stoneLight, K.stone, 10, true);
    B.cyl(0.85, 0.25, F.x, y + 1.6, F.z, C.stoneLight, K.stone, 14, true, 0.35);
    B.cyl(0.7, 0.03, F.x, y + 1.73, F.z, C.water, K8.water, 14, true);
    B.cyl(0.12, 0.6, F.x, y + 2.0, F.z, C.stoneLight, K.stone, 8, true, 0.06);
    B.cyl(0.08, 0.5, F.x, y + 2.5, F.z, 0xbfe6f0, K8.water, 8, true, 0.02);
    blocks.push(rectPoly(F.x - F.r, F.z - F.r, F.x + F.r, F.z + F.r));
  }
  // ---------- דגלים ----------
  for (const f of layout.flags) flag(B, f.x, ground(f.x, f.z), f.z, 0.3);

  // ---------- הגינה ----------
  for (const t of layout.trees) tree(B, t.x, ground(t.x, t.z) - 0.05, t.z, t.s, t.type);
  layout.plots.forEach((b, i) => flowerPlot(B, b.x, ground(b.x, b.z) - 0.05, b.z, b.w, b.d, b.ry, i * 7 + n));
  for (const b of layout.benches) bench(B, b.x, ground(b.x, b.z), b.z, b.ry);
  for (const e of layout.extras) {
    const y = ground(e.x, e.z) - 0.03;
    if (e.tag === 'veg') vegPatch(B, e.x, y, e.z, e.w, e.d);
    else if (e.tag === 'shed') { shed(B, e.x, y, e.z, e.w, e.d); blocks.push(rectPoly(e.x - e.w / 2, e.z - e.d / 2, e.x + e.w / 2, e.z + e.d / 2)); }
    else if (e.tag === 'pergola') pergola(B, e.x, y, e.z, e.w, e.d);
    else if (e.tag === 'swing') swing(B, e.x, y, e.z, 0);
  }
  // פנסים לאורך השביל
  for (const l of layout.lamps) lampPost(B, l.x, ground(l.x, l.z), l.z, n >= 7 ? 3.6 : 3.0, n >= 7);

  // ---------- הגדר והשער ----------
  buildFence();
  function buildFence() {
    const type = layout.gate.type;
    const gz0 = layout.gate.z0, gz1 = layout.gate.z1, gx = layout.gate.x;
    const x0 = lot.x0 - 0.3, x1 = lot.x1 + 0.3, z0 = lot.z0 - 0.25, z1 = lot.z1 + 0.25;
    const segs = [];
    const cut = (cfg.lot.cut || [])[0];
    // צפון ומזרח (עם הפינה החתוכה)
    if (cut) { segs.push([x0, z0, cut[0], z0], [cut[0], z0, cut[0], cut[3]], [cut[0], cut[3], x1, cut[3]], [x1, cut[3], x1, z1]); }
    else segs.push([x0, z0, x1, z0], [x1, z0, x1, z1]);
    // דרום (ברמה 8 — סביב הטרסה של הבריכה)
    if (n >= 7 && cfg.ext && cfg.ext[0]) {
      const e = cfg.ext[0];
      segs.push([x1, z1, e[2] + 0.25, z1], [e[2] + 0.25, z1, e[2] + 0.25, e[3] + 0.25], [e[2] + 0.25, e[3] + 0.25, e[0] - 0.25, e[3] + 0.25], [e[0] - 0.25, e[3] + 0.25, e[0] - 0.25, z1], [e[0] - 0.25, z1, x0, z1]);
    } else segs.push([x1, z1, x0, z1]);
    // מערב, עם השער
    segs.push([x0, z1, gx, gz1], [gx, gz0, x0, z0]);
    for (const [ax, az, bx, bz] of segs) fenceSeg(ax, az, bx, bz, type);
    // השער: עמודים, כנפיים פתוחות, פנסים
    const grand = layout.gate.grand;
    const ph = grand ? 2.4 : type === 'picket' || type === 'hedge' ? 1.2 : 1.6;
    for (const z of [gz0, gz1]) {
      const g = ground(gx, z);
      B.box(grand ? 0.7 : 0.45, ph + 0.3, grand ? 0.7 : 0.45, gx, g + (ph + 0.3) / 2 - 0.15, z, grand ? C.stoneLight : n >= 3 ? C.stoneRustic : C.white, n >= 3 ? K.stone : K.lacquer);
      B.box(grand ? 0.85 : 0.55, 0.08, grand ? 0.85 : 0.55, gx, g + ph + 0.18, z, C.stoneLight, K.stone);
      if (n >= 3) B.box(0.26, 0.36, 0.26, gx, g + ph + 0.4, z, C.lamp, K.lamp);
      // כנף פתוחה (פונה פנימה)
      if (n >= 3) {
        const leafL = (gz1 - gz0) / 2 - 0.3;
        const dir = z === gz0 ? 1 : -1;
        const lx = gx + 0.35 + leafL * 0.5 * 0.7, lz = z + dir * leafL * 0.5 * 0.7;
        B.at(lx, g, lz, dir > 0 ? -Math.PI / 4 : Math.PI / 4);
        B.box(leafL, 0.05, 0.05, 0, (grand ? 2.0 : 1.4), 0, C.iron, K.metal);
        B.box(leafL, 0.05, 0.05, 0, 0.15, 0, C.iron, K.metal);
        for (let k = 0; k <= Math.floor(leafL / 0.14); k++) B.box(0.025, grand ? 1.9 : 1.3, 0.025, -leafL / 2 + k * 0.14, grand ? 1.07 : 0.77, 0, C.iron, K.metal);
        if (grand) for (let k = 0; k <= Math.floor(leafL / 0.14); k += 2) B.box(0.05, 0.12, 0.05, -leafL / 2 + k * 0.14, 2.1, 0, C.gold, K.metal);
        B.pop();
      }
    }
  }
  function fenceSeg(ax, az, bx, bz, type) {
    const L = Math.hypot(bx - ax, bz - az);
    if (L < 0.2) return;
    const ux = (bx - ax) / L, uz = (bz - az) / L;
    const nseg = Math.max(1, Math.round(L / 2));
    for (let i = 0; i < nseg; i++) {
      const s0 = (i / nseg) * L, s1 = ((i + 1) / nseg) * L;
      const pa = [ax + ux * s0, az + uz * s0], pb = [ax + ux * s1, az + uz * s1];
      const g = Math.min(ground(pa[0], pa[1]), ground(pb[0], pb[1])) - 0.1;
      if (type === 'hedge') { B.segBox(pa[0], pa[1], pb[0], pb[1], g, g + 1.25, 0.7, C.hedge, K.leaf); continue; }
      if (type === 'picket') {
        B.segBox(pa[0], pa[1], pb[0], pb[1], g + 0.35, g + 0.42, 0.04, C.white, K.lacquer);
        B.segBox(pa[0], pa[1], pb[0], pb[1], g + 0.75, g + 0.82, 0.04, C.white, K.lacquer);
        const m = Math.floor((s1 - s0) / 0.22);
        for (let k = 0; k < m; k++) { const t = s0 + (k + 0.5) * ((s1 - s0) / m); B.box(0.08, 0.95, 0.025, ax + ux * t, g + 0.47, az + uz * t, C.white, K.lacquer, Math.atan2(-uz, ux), NOCAP); }
        continue;
      }
      if (type === 'stone') {
        B.segBox(pa[0], pa[1], pb[0], pb[1], g - 0.2, g + 0.85, 0.42, C.stoneRustic, K.stone);
        B.segBox(pa[0], pa[1], pb[0], pb[1], g + 0.85, g + 0.93, 0.5, C.stoneLight, K.stone);
        continue;
      }
      if (type === 'slats') {
        B.segBox(pa[0], pa[1], pb[0], pb[1], g - 0.2, g + 0.5, 0.3, 0xe8e4dc, K.plaster);
        for (let k = 0; k < 6; k++) B.segBox(pa[0], pa[1], pb[0], pb[1], g + 0.6 + k * 0.17, g + 0.7 + k * 0.17, 0.05, 0x4a4038, K.wood);
        B.box(0.1, 1.6, 0.1, pa[0], g + 0.8, pa[1], 0x2f3236, K.metal);
        continue;
      }
      // iron: בסיס אבן, סורג, עמודי אבן כל 4 מ'
      B.segBox(pa[0], pa[1], pb[0], pb[1], g - 0.2, g + 0.55, 0.45, C.stoneLight, K.stone);
      B.segBox(pa[0], pa[1], pb[0], pb[1], g + 1.75, g + 1.8, 0.04, C.iron, K.metal);
      const m = Math.floor((s1 - s0) / 0.24);
      for (let k = 0; k < m; k++) { const t = s0 + (k + 0.5) * ((s1 - s0) / m); B.box(0.025, 1.25, 0.025, ax + ux * t, g + 1.17, az + uz * t, C.iron, K.metal, 0, NOCAP); }
      if (i % 2 === 0) { B.box(0.5, 2.1, 0.5, pa[0], g + 0.95, pa[1], C.stoneLight, K.stone); B.box(0.6, 0.08, 0.6, pa[0], g + 2.04, pa[1], 0xf8f2e4, K.stone); }
    }
  }

  return { main: B.build(), glass: G.build(), heli, padTop, pool, tall, tris: B.tris + G.tris, blocks, bases, doors, stallsY };
}

// ---------- רמת פירוט רחוקה: קופסאות, גגות, הבריכה והמנחת, עצים פשוטים ----------
export function buildHouse8Far(layout, cfg, ground, bases) {
  const B = createBuilder();
  const n = layout.n;
  const g = (x, z) => ground(x, z);
  for (const s of layout.sites) {
    const T = s.T, hb = bases[s.b] ?? g(s.x0, s.z0) + 0.4;
    const top = hb + s.nf * s.fh;
    const gmin = Math.min(g(s.x0, s.z0), g(s.x1, s.z0), g(s.x0, s.z1), g(s.x1, s.z1)) - 0.4;
    B.box(s.W, hb - gmin, s.D, (s.x0 + s.x1) / 2, (hb + gmin) / 2, (s.z0 + s.z1) / 2, T.plinth || C.stoneRustic, K.stone, 0, { bottom: true, top: true });
    B.box(s.W, top - hb, s.D, (s.x0 + s.x1) / 2, (hb + top) / 2, (s.z0 + s.z1) / 2, T.studio ? 0x5b7480 : T.wall, T.studio ? K.glass : K.plaster, 0, { bottom: true });
    // פסי חלונות (מאירים בלילה)
    if (!T.studio) for (let f = 0; f < s.nf; f++) for (const z of [s.z0 - 0.02, s.z1 + 0.02]) {
      const yy = hb + f * s.fh + 1.0;
      for (let x = s.x0 + 1; x < s.x1 - 1; x += 2.4) B.box(1.1, 1.2, 0.04, x + 0.55, yy + 0.6, z, C.glass, K.glass, 0, null, hash(x * 3 + f + z) < 0.7 ? 1 : 0);
    }
    if (s.type === 'PH8') roofHip(B, s.x0, s.z0, s.x1, s.z1, top, T.roof, 0.4, 0.5);
    else if (T.roofType === 'gable') roofGable(B, s.x0, s.z0, s.x1, s.z1, top, T.roof, T.wall, K.plaster, 0.4, 0.6);
    else if (T.roofType === 'hip') roofHip(B, s.x0, s.z0, s.x1, s.z1, top, T.slate ? 0x5f5a56 : T.roof, 0.4, 0.55);
    else B.box(s.W + 0.4, 0.3, s.D + 0.4, (s.x0 + s.x1) / 2, top + 0.15, (s.z0 + s.z1) / 2, 0x3b4248, K.lacquer);
  }
  for (const R of [layout.garage.north, layout.garage.south]) if (R) {
    const y0 = Math.min(g(R.x0, R.z0), g(R.x1, R.z1)) - 0.3, top = Math.max(g(R.x0, R.z0), g(R.x1, R.z1)) + (R.kind === 'garage' ? 3.1 : 2.6);
    B.box(R.x1 - R.x0, top - y0, R.z1 - R.z0, (R.x0 + R.x1) / 2, (top + y0) / 2, (R.z0 + R.z1) / 2, R.kind === 'garage' ? layout.main.T.wall : C.wood, K.plaster, 0, { bottom: true });
  }
  if (layout.aqua) {
    const P = layout.aqua, y = Math.max(g(P.x0, P.z0), g(P.x1, P.z1)) + 0.05;
    B.box(P.w + 3, 0.8, P.d + 3, (P.x0 + P.x1) / 2, y - 0.4 + 0.12, (P.z0 + P.z1) / 2, C.paving, K.paving);
    B.box(P.w, 0.02, P.d, (P.x0 + P.x1) / 2, y + 0.04, (P.z0 + P.z1) / 2, C.water, K8.water);
  }
  if (layout.pad) { const P = layout.pad; B.cyl(P.r, 1.2, P.x, g(P.x, P.z) - 0.3, P.z, 0x9a968e, K.paving, 12, true); }
  for (const t of layout.trees) { const y = g(t.x, t.z); B.cyl(0.12 * t.s, 1.6 * t.s, t.x, y + 0.8 * t.s, t.z, C.trunk, K.wood, 4, false); B.cyl(1.2 * t.s, 1.7 * t.s, t.x, y + 2.4 * t.s, t.z, t.type === 'olive' ? C.olive : C.leaf, K.leaf, 6, true, 0.5 * t.s); }
  // הדשא והשביל (רשת גסה)
  paveGrid(B, cfg.lot.x0, cfg.lot.z0, cfg.lot.x1, cfg.lot.z1, ground, C.grass, K.grass, 0.04, 5.5, (x, z) => !inLot(cfg, x, z, -1));
  paveGrid(B, layout.drive.x0, layout.drive.z0, layout.drive.x1, layout.drive.z1, ground, 0x9d9688, K.paving, 0.08, 4, null, null, layout.drive.edge);
  return { main: B.build(), tris: B.tris };
}
