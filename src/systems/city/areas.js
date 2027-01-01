// שטחים בנויים מ-world.areas: כיכרות ותצפית (אבן), חניונים, רציפים ושובר גלים (במים), מסלול ההמראה, מסלולי ההסעה,
// הרחבה, חצרות המכולות ושטחי בנייני הציון — וגם מסלול המירוצים (אבני שפה אדום־לבן, יציע ושער הזינוק).
// הפוליגונים נחתכים לרשת של 24 מ' כדי שהמשטח ילך לפי הקרקע.
import { planParks } from '../../shared/parks.js';
import * as THREE from 'three';
import earcut from 'earcut';
import { col, mixCol } from './geo.js';
import { K } from './materials.js';
import { normRing, wall } from './buildings.js';
import { FONT } from './brands.js';
import { subtractTri, clipTri } from './roads.js';
import { drain } from '../../shared/slice.js';
import { LIVE_YARD, QUAY_LIFTS } from './portquay.js';

const GRID = 24;
const SURF = {
  plaza: { k: K.STONE, c: '#DCCBA8', lift: 0.13, s: 9 }, // s — דוגמת הריצוף (street/ground_paint.js)
  site: { k: K.PAVERS, c: '#C9C2B4', lift: 0.08, s: 2 },
  parking: { k: K.ASPHALT, c: '#3a3d40', lift: 0.08 },
  dealer: { k: K.ASPHALT, c: '#46494c', lift: 0.08 }, // המגרש של סוכנות הרכב (shared/dealer.js); הסימונים — rooms/dealer_exterior.js
  depot: { k: K.ASPHALT, c: '#43464a', lift: 0.08 }, // חניוני המשאיות והאוטובוסים והרציפים (shared/depots.js); הסימונים — city/depots/exterior.js
  shul: { k: K.STONE, c: '#D3C3A0', lift: 0.1, s: 9 }, // החצרות של בתי הכנסת בשכונות והישיבה (shared/shuls.js)
  runway: { k: K.ASPHALT, c: '#2f3236', lift: 0.08 },
  taxiway: { k: K.ASPHALT, c: '#383b3f', lift: 0.075 },
  apron: { k: K.CONCRETE, c: '#B9B5AD', lift: 0.07 },
  yard: { k: K.CONCRETE, c: '#A9A59D', lift: 0.07 },
  pier: { k: K.CONCRETE, c: '#BDB8AE', fixed: 1.7 },
  breakwater: { k: K.CONCRETE, c: '#8E8A82', fixed: 1.3 },
};

// חיתוך מצולע למלבן (Sutherland–Hodgman)
function clipRect(poly, x0, z0, x1, z1) {
  let out = poly;
  const edges = [[(p) => p[0] >= x0, (a, b) => [x0, a[1] + ((b[1] - a[1]) * (x0 - a[0])) / (b[0] - a[0])]],
    [(p) => p[0] <= x1, (a, b) => [x1, a[1] + ((b[1] - a[1]) * (x1 - a[0])) / (b[0] - a[0])]],
    [(p) => p[1] >= z0, (a, b) => [a[0] + ((b[0] - a[0]) * (z0 - a[1])) / (b[1] - a[1]), z0]],
    [(p) => p[1] <= z1, (a, b) => [a[0] + ((b[0] - a[0]) * (z1 - a[1])) / (b[1] - a[1]), z1]]];
  for (const [inside, cut] of edges) {
    const inp = out; out = [];
    if (!inp.length) break;
    for (let i = 0; i < inp.length; i++) {
      const a = inp[i], b = inp[(i + 1) % inp.length];
      const ia = inside(a), ib = inside(b);
      if (ia) out.push(a);
      if (ia !== ib) out.push(cut(a, b));
    }
  }
  return out;
}

// (r3-pedestrians) "יש על הכביש מדרכה": משטח של שטח/בלוק לא נראה על הכביש. כל משולש של המשטח נחתך לפי טביעת הרגל של
// משטחי הכביש (net.FP — רצועות וצמתים) ושל השוליים של כביש מהיר (net.SH), איפה שהוא לא מוסתר מתחת לאספלט, באותו מפלס
// (לא גשר שעובר מעל) — נשארים חלקים קמורים מחוצה לה.
// הגובה של מישור משולש הכביש בנקודה (גם מחוץ לו — המשך המישור)
function planeY(t, x, z) {
  const [a, b, c] = t.p;
  const den = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1]);
  if (Math.abs(den) < 1e-9) return t.ym;
  const w0 = ((b[1] - c[1]) * (x - c[0]) + (c[0] - b[0]) * (z - c[1])) / den;
  const w1 = ((c[1] - a[1]) * (x - c[0]) + (a[0] - c[0]) * (z - c[1])) / den;
  return w0 * t.y[0] + w1 * t.y[1] + (1 - w0 - w1) * t.y[2];
}
function roadCutter(env) {
  const net = env && env.net;
  const grids = [net && net.FP, net && net.SH].filter(Boolean);
  if (!grids.length) return null;
  return (poly, yOf) => {
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    for (const p of poly) { if (p[0] < minX) minX = p[0]; if (p[0] > maxX) maxX = p[0]; if (p[1] < minZ) minZ = p[1]; if (p[1] > maxZ) maxZ = p[1]; }
    let pieces = [poly];
    for (const G of grids) {
      for (const t of G.query(minX, maxX, minZ, maxZ)) {
        const next = [];
        for (const p of pieces) {
          // החלק המשותף: אם אין, או שהכביש במפלס אחר בנקודה הזו (גשר מעל / כביש בתעלה) — לא חותכים
          const rn = clipTri(p, t.p), r = clipTri.out;
          if (rn < 3) { next.push(p); continue; }
          let ar = 0, mx = 0, mz = 0;
          for (let i = 0; i < rn; i++) { const a = i * 2, b = i + 1 === rn ? 0 : a + 2; ar += r[a] * r[b + 1] - r[b] * r[a + 1]; mx += r[a]; mz += r[a + 1]; }
          mx /= rn; mz /= rn;
          if (Math.abs(ar) / 2 < 1e-4) { next.push(p); continue; }
          // d = המשטח פחות הכביש: מוסתר מתחת לאספלט (≥ 4 ס"מ בכל נקודה; הבדיקה סופרת מ-3 ס"מ — מרווח) — לא חותכים (בלי
          // שברים מיותרים = בלי משולשים נוספים); הכביש רחוק מתחת (תעלה) או מעל (גשר) — מפלס אחר, לא חותכים
          let dmax = yOf(mx, mz) - planeY(t, mx, mz), dabs = Math.abs(dmax);
          for (let i = 0; i < rn; i++) { const vx = r[i * 2], vz = r[i * 2 + 1], d = yOf(vx, vz) - planeY(t, vx, vz); if (d > dmax) dmax = d; if (Math.abs(d) < dabs) dabs = Math.abs(d); }
          if (dmax < -0.04 || dabs > 1.5) { next.push(p); continue; }
          for (const o of subtractTri(p, t.p)) next.push(o);
        }
        pieces = next;
        if (!pieces.length) return pieces;
      }
    }
    return pieces;
  };
}
function emitPiece(g, piece, yOf, colr, par) {
  const P = piece.map((p) => [p[0], yOf(p[0], p[1]), p[1]]);
  for (let i = 1; i + 1 < P.length; i++) {
    const A = P[0], B = P[i], C = P[i + 1];
    const ux = B[0] - A[0], uz = B[2] - A[2], wx = C[0] - A[0], wz = C[2] - A[2];
    if (Math.abs(uz * wx - ux * wz) < 1e-6) continue;
    if (uz * wx - ux * wz >= 0) g.triAuto(A, B, C, colr, par); else g.triAuto(A, C, B, colr, par);
  }
}

// משולש שטוח של 24 מ' מעל קרקע קמורה (גדת הנהר) "מרחף" מעל הקרקע — הולכים ושוקעים בו. תא כזה נחתך לתאים של 6 מ'.
function bulges(piece, yOf) {
  const tri = earcut(piece.flat());
  for (let i = 0; i < tri.length; i += 3) {
    const a = piece[tri[i]], b = piece[tri[i + 1]], c = piece[tri[i + 2]];
    const ya = yOf(a[0], a[1]), yb = yOf(b[0], b[1]), yc = yOf(c[0], c[1]);
    for (let u = 0; u <= 4; u++) for (let v = 0; u + v <= 4; v++) {
      const wa = u / 4, wb = v / 4, wc = 1 - wa - wb;
      if (wa * ya + wb * yb + wc * yc - yOf(wa * a[0] + wb * b[0] + wc * c[0], wa * a[1] + wb * b[1] + wc * c[1]) > 0.45) return true;
    }
  }
  return false;
}

function fillPoly(g, ring, yOf, colr, par, cut = null) {
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
  for (const p of ring) { minX = Math.min(minX, p[0]); maxX = Math.max(maxX, p[0]); minZ = Math.min(minZ, p[1]); maxZ = Math.max(maxZ, p[1]); }
  const pieces = [];
  for (let x = Math.floor(minX / GRID) * GRID; x < maxX; x += GRID) {
    for (let z = Math.floor(minZ / GRID) * GRID; z < maxZ; z += GRID) {
      const big = clipRect(ring, x, z, x + GRID, z + GRID);
      if (big.length < 3) continue;
      if (!bulges(big, yOf)) { pieces.push(big); continue; }
      for (let sx = x; sx < x + GRID; sx += 6) for (let sz = z; sz < z + GRID; sz += 6) { const s = clipRect(big, sx, sz, sx + 6, sz + 6); if (s.length >= 3) pieces.push(s); }
    }
  }
  for (const piece of pieces) {
      const flat = [];
      for (const p of piece) flat.push(p[0], p[1]);
      const tri = earcut(flat);
      for (let i = 0; i < tri.length; i += 3) {
        const a = piece[tri[i]], b = piece[tri[i + 1]], c = piece[tri[i + 2]];
        if (cut) {
          // ההחלטה אם לחתוך — לפי המישור של המשולש כמו שהוא מצויר (בלי חיתוך), לא לפי הקרקע בנקודה
          const pa = yOf(a[0], a[1]), pb = yOf(b[0], b[1]), pcY = yOf(c[0], c[1]);
          const den = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1]);
          const yP = Math.abs(den) < 1e-9 ? yOf : (x, z) => {
            const w0 = ((b[1] - c[1]) * (x - c[0]) + (c[0] - b[0]) * (z - c[1])) / den, w1 = ((c[1] - a[1]) * (x - c[0]) + (a[0] - c[0]) * (z - c[1])) / den;
            return w0 * pa + w1 * pb + (1 - w0 - w1) * pcY;
          };
          for (const pc of cut([a, b, c], yP)) emitPiece(g, pc, yP, colr, par); // החלקים — על אותו מישור (רק חורים במקום הכביש)
          continue;
        }
        const A = [a[0], yOf(a[0], a[1]), a[1]], B = [b[0], yOf(b[0], b[1]), b[1]], C = [c[0], yOf(c[0], c[1]), c[1]];
        const ux = B[0] - A[0], uz = B[2] - A[2], wx = C[0] - A[0], wz = C[2] - A[2];
        if (uz * wx - ux * wz >= 0) g.triAuto(A, B, C, colr, par); else g.triAuto(A, C, B, colr, par);
      }
  }
}
// פס סימון ישר (מ-a ל-b ברוחב w)
function stripe(g, ax, az, bx, bz, w, y, colr) {
  const dx = bx - ax, dz = bz - az, L = Math.hypot(dx, dz) || 1;
  const nx = (-dz / L) * (w / 2), nz = (dx / L) * (w / 2);
  const A = [ax - nx, y(ax, az), az - nz], B = [bx - nx, y(bx, bz), bz - nz], C = [bx + nx, y(bx, bz), bz + nz], D = [ax + nx, y(ax, az), az + nz];
  const ux = B[0] - A[0], uz = B[2] - A[2], wx = C[0] - A[0], wz = C[2] - A[2];
  if (uz * wx - ux * wz >= 0) g.quadAuto(A, B, C, D, colr, [K.PLAIN, 0, 3, 0]); else g.quadAuto(A, D, C, B, colr, [K.PLAIN, 0, 3, 0]);
}
// הציר הארוך של מצולע (לפי הצלע הארוכה)
function axisOf(ring) {
  let best = 0, ux = 1, uz = 0;
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length];
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (L > best) { best = L; ux = (b[0] - a[0]) / L; uz = (b[1] - a[1]) / L; }
  }
  let cx = 0, cz = 0;
  for (const p of ring) { cx += p[0]; cz += p[1]; }
  cx /= ring.length; cz /= ring.length;
  let lo = Infinity, hi = -Infinity, wlo = Infinity, whi = -Infinity;
  for (const p of ring) {
    const s = (p[0] - cx) * ux + (p[1] - cz) * uz, t = -(p[0] - cx) * uz + (p[1] - cz) * ux;
    lo = Math.min(lo, s); hi = Math.max(hi, s); wlo = Math.min(wlo, t); whi = Math.max(whi, t);
  }
  return { cx, cz, ux, uz, lo, hi, wlo, whi };
}

// ריצוף הבלוקים העירוניים (בין הכבישים) — מרכז העסקים, העתיקה, המרינה והנמל; בשכבה "base" (מאחורי הכבישים)
const BLOCK_SURF = {
  downtown: { k: K.PAVERS, c: '#C8C1B3' }, oldtown: { k: K.STONE, c: '#D6C49F' }, marina: { k: K.PAVERS, c: '#D3CCBD', s: 3 },
  port_airport: { k: K.CONCRETE, c: '#A9A59D' },
};
export function buildBlocks(world, env) { return drain(buildBlocksSteps(world, env)); }
// (r4-load) הבלוקים והשטחים כמחוללים — yield אחרי כל אחד (shared/slice.js)
export function* buildBlocksSteps(world, env) {
  let n = 0;
  const cut = roadCutter(env);
  for (const b of world.blocks || []) {
    const S = BLOCK_SURF[b.district];
    if (!S || !b.poly || b.poly.length < 3) continue;
    const ring = normRing(b.poly);
    let cx = 0, cz = 0;
    for (const p of ring) { cx += p[0]; cz += p[1]; }
    cx /= ring.length; cz /= ring.length;
    fillPoly(env.geo(cx, cz, 'base'), ring, (x, z) => env.H(x, z) + 0.05, col(S.c), [S.k, 0, 3, S.s || 0], cut);
    n++;
    yield;
  }
  return n;
}

export function buildAreas(world, env) { return drain(buildAreasSteps(world, env)); }
export function* buildAreasSteps(world, env) {
  const white = col('#EDEDE6', 1.05), yellow = col('#F2C230');
  const cut = roadCutter(env);
  for (const a of world.areas || []) {
    yield;
    const S = SURF[a.kind];
    if (!S || !a.poly || a.poly.length < 3) continue;
    const ring = normRing(a.poly);
    const ax = axisOf(ring);
    const g = env.geo(ax.cx, ax.cz, 'ground');
    const yOf = S.fixed != null ? () => S.fixed : (x, z) => env.H(x, z) + S.lift;
    fillPoly(g, ring, yOf, col(a.tone || S.c), [S.k, 0, 3, S.s || 0], S.fixed != null ? null : cut);
    const mg = env.geo(ax.cx, ax.cz, 'marks');
    const yM = (x, z) => yOf(x, z) + 0.012;
    if (S.fixed != null) {
      // דפנות הרציף/שובר הגלים עד מתחת למים
      const wg = env.geo(ax.cx, ax.cz, 'walls');
      const side = mixCol(col(S.c), [0.1, 0.12, 0.12], 0.35);
      for (let i = 0; i < ring.length; i++) wall(wg, ring[i], ring[(i + 1) % ring.length], -3, S.fixed, 0, 1, 1, side, [K.PLAIN, 0, 3, 0]);
      if (a.kind === 'pier') {
        // עמודי קשירה לאורך השפה, על הרציף (r4-crit-look: הסימן היה הפוך, והם והפס ריחפו מעל המים). במזח של חנות הסירות — יש שלו
        let cx = 0, cz = 0; for (const p of ring) { cx += p[0] / ring.length; cz += p[1] / ring.length; }
        const inS = (p, q) => ((cx - p[0]) * (q[1] - p[1]) - (cz - p[1]) * (q[0] - p[0]) > 0 ? 1 : -1);
        for (let i = 0; i < ring.length && a.id !== 'pier_0'; i++) {
          const p = ring[i], q = ring[(i + 1) % ring.length], k = inS(p, q) * 0.5;
          const L = Math.hypot(q[0] - p[0], q[1] - p[1]);
          const ux = (q[0] - p[0]) / L, uz = (q[1] - p[1]) / L;
          for (let s = 6; s < L - 3; s += 18) { const x = p[0] + ux * s + uz * k, z = p[1] + uz * s - ux * k; wg.cyl(x, S.fixed, z, 0.2, 0.16, 0.38, 8, col('#2B2F2C'), [K.PLAIN, 0, 3, 0]); wg.cyl(x, S.fixed + 0.38, z, 0.27, 0.24, 0.14, 8, col('#2B2F2C'), [K.PLAIN, 0, 3, 0]); }
        }
        // פס צהוב בשפה
        for (let i = 0; i < ring.length; i++) {
          const p = ring[i], q = ring[(i + 1) % ring.length];
          const L = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
          const ux = (q[0] - p[0]) / L, uz = (q[1] - p[1]) / L;
          const k = inS(p, q) * 0.2; if (a.id === 'pier_0' && Math.abs(ux) < 0.5) continue; stripe(mg, p[0] + uz * k, p[1] - ux * k, q[0] + uz * k, q[1] - ux * k, 0.16, yM, yellow);
        }
      }
      continue;
    }
    if (a.bare) continue; // חצר שעומד עליה מגרש היבוא (shared/importheavy.js): הסימונים והתאורה שלו
    // תרני תאורה גבוהים בחצרות, ברחבה ובחניונים (אור לבן בלילה)
    if (a.kind === 'yard' || a.kind === 'apron' || a.kind === 'parking') {
      const wg = env.geo(ax.cx, ax.cz, 'walls');
      const P = (s2, t) => [ax.cx + ax.ux * s2 - ax.uz * t, ax.cz + ax.uz * s2 + ax.ux * t];
      const hM = a.kind === 'parking' ? 12 : 24;
      const step = a.kind === 'parking' ? 40 : 70;
      for (let s2 = ax.lo + step / 2; s2 < ax.hi; s2 += step) {
        const [x, z] = P(s2, (ax.wlo + ax.whi) / 2);
        const y = env.H(x, z);
        wg.cyl(x, y - 0.3, z, 0.35, 0.22, hM + 0.3, 8, col('#AEB4BA'), [K.PLAIN, 0, 3, 0]);
        wg.box(x, y + hM, z, 3.2, 1.2, 0.5, Math.atan2(ax.uz, ax.ux), col('#5B6166'), [K.PLAIN, 0, 3, 0]);
        wg.box(x, y + hM - 0.08, z, 3.0, 1.0, 0.1, Math.atan2(ax.uz, ax.ux), col('#F4F8FF'), [K.LAMP, 0, 3, 0], { bottom: true, noTop: true });
        if (env.spots) env.spots.push([x, z, hM * 1.7, 0xe8f0ff, 0.6]);
      }
    }
    if (a.kind === 'runway') {
      const L = ax.hi - ax.lo, W = ax.whi - ax.wlo;
      const P = (s, t) => [ax.cx + ax.ux * s - ax.uz * t, ax.cz + ax.uz * s + ax.ux * t];
      for (let s = ax.lo + 90; s < ax.hi - 90; s += 55) { const A = P(s, 0), B = P(s + 30, 0); stripe(mg, A[0], A[1], B[0], B[1], 0.9, yM, white); }
      for (const sd of [-1, 1]) { const A = P(ax.lo + 5, sd * (W / 2 - 1.5)), B = P(ax.hi - 5, sd * (W / 2 - 1.5)); stripe(mg, A[0], A[1], B[0], B[1], 0.9, yM, white); }
      for (const end of [ax.lo + 8, ax.hi - 38]) {
        for (let k = -6; k <= 6; k++) { if (!k) continue; const t = (k / 6.5) * (W / 2 - 4); const A = P(end, t), B = P(end + 30, t); stripe(mg, A[0], A[1], B[0], B[1], 1.8, yM, white); }
      }
      for (const end of [ax.lo + 160, ax.hi - 205]) for (const sd of [-1, 1]) {
        const A = P(end, sd * 7), B = P(end + 45, sd * 7); stripe(mg, A[0], A[1], B[0], B[1], 5, yM, white);
      }
      void L;
    } else if (a.kind === 'taxiway') {
      const P = (s, t) => [ax.cx + ax.ux * s - ax.uz * t, ax.cz + ax.uz * s + ax.ux * t];
      const A = P(ax.lo + 2, (ax.wlo + ax.whi) / 2), B = P(ax.hi - 2, (ax.wlo + ax.whi) / 2);
      stripe(mg, A[0], A[1], B[0], B[1], 0.3, yM, yellow);
    } else if (a.kind === 'parking') {
      // שורות של מקומות חנייה לאורך הציר
      const P = (s, t) => [ax.cx + ax.ux * s - ax.uz * t, ax.cz + ax.uz * s + ax.ux * t];
      const W = ax.whi - ax.wlo;
      for (let row = ax.wlo + 3; row + 5 < ax.whi - 2; row += 16) {
        for (let s = ax.lo + 3; s < ax.hi - 3; s += 2.6) { const A = P(s, row), B = P(s, row + 5); stripe(mg, A[0], A[1], B[0], B[1], 0.12, yM, white); }
        for (let s = ax.lo + 3; s < ax.hi - 3; s += 2.6) { const A = P(s, row + 6.5 + 0.0), B = P(s, row + 11.5); if (row + 11.5 < ax.whi - 1) stripe(mg, A[0], A[1], B[0], B[1], 0.12, yM, white); }
      }
      void W;
    } else if (a.kind === 'yard') {
      // r3-buildings-gfx: חצר המכולות — נתיבי נסיעה צהובים לאורך, וקווי משבצות לבנים לשורות המכולות (בשכבת הסימונים, בלי קריאות)
      const P = (s, t) => [ax.cx + ax.ux * s - ax.uz * t, ax.cz + ax.uz * s + ax.ux * t];
      // (r5-port) באזור הערימה החיה ולאורך נתיבי הגוררים — הסימונים של portquay.js במקום אלה
      const live = a.id === 'port_yard' ? (p) => p[0] < 1218.5 || (p[0] < LIVE_YARD.x1 && p[1] < 2790) : () => false;
      if (a.id === 'port_yard') { for (const [x, z0] of [[1242, 2790], [1266, 2564]]) stripe(mg, x, z0, x, 3036, 0.22, yM, yellow); }
      else for (let t = ax.wlo + 6; t < ax.whi - 4; t += 24) { const A = P(ax.lo + 4, t), B = P(ax.hi - 4, t); stripe(mg, A[0], A[1], B[0], B[1], 0.22, yM, yellow); }
      for (let s = ax.lo + 8; s < ax.hi - 8; s += 13) for (let t = ax.wlo + 9; t + 12 < ax.whi - 4; t += 24) { const A = P(s, t), B = P(s, t + 12); if (!live(A) && !live(B)) stripe(mg, A[0], A[1], B[0], B[1], 0.12, yM, white); }
    } else if (a.kind === 'apron') {
      const P = (s, t) => [ax.cx + ax.ux * s - ax.uz * t, ax.cz + ax.uz * s + ax.ux * t];
      for (let s = ax.lo + 30; s < ax.hi - 30; s += 60) { const A = P(s, ax.wlo + 4), B = P(s, ax.whi - 4); stripe(mg, A[0], A[1], B[0], B[1], 0.25, yM, yellow); }
    }
  }
  raceTrack(env);
}

function raceTrack(env) {
  const E = (env.net && env.net.E) || [];
  const race = E.filter((q) => q.race && q.samples && q.samples.length > 2);
  if (!race.length) return;
  const red = col('#C8312B'), wht = col('#EDEDE6');
  for (const q of race) {
    const S = q.samples;
    const g = env.geo(S[S.length >> 1].x, S[S.length >> 1].z, 'ground');
    for (let i = 1; i + 1 < S.length; i++) {
      const a = S[i], b = S[i + 1];
      const turn = a.tx * b.tz - a.tz * b.tx; // עקמומיות
      const ds = b.s - a.s || 1;
      if (Math.abs(turn) / ds < 1 / 260) continue;
      const side = turn > 0 ? 1 : -1; // הצד הפנימי של הפנייה
      for (const sd of [side, -side]) {
        const o0 = q.hw - 0.1, o1 = q.hw + 1.3;
        const ra = [-a.tz, a.tx], rb = [-b.tz, b.tx];
        const A = [a.x + ra[0] * o0 * sd, a.z + ra[1] * o0 * sd], B = [b.x + rb[0] * o0 * sd, b.z + rb[1] * o0 * sd];
        const C = [b.x + rb[0] * o1 * sd, b.z + rb[1] * o1 * sd], D = [a.x + ra[0] * o1 * sd, a.z + ra[1] * o1 * sd];
        const y = (p) => env.H(p[0], p[1]) + 0.14;
        const P = [[A[0], y(A), A[1]], [B[0], y(B), B[1]], [C[0], y(C) + 0.04, C[1]], [D[0], y(D) + 0.04, D[1]]];
        const ux = P[1][0] - P[0][0], uz = P[1][2] - P[0][2], wx = P[2][0] - P[0][0], wz = P[2][2] - P[0][2];
        const par = [K.KERB, 0, 3, 0];
        if (uz * wx - ux * wz >= 0) g.quadAuto(P[0], P[1], P[2], P[3], wht, par, [a.s, 0], [b.s, 0], [b.s, 0], [a.s, 0]);
        else g.quadAuto(P[0], P[3], P[2], P[1], wht, par, [a.s, 0], [a.s, 0], [b.s, 0], [b.s, 0]);
        void red;
      }
    }
  }
  // שער הזינוק והיציע ליד המקום "racetrack"
  const poi = env.poi && env.poi('racetrack');
  if (!poi) return;
  // (r7-roads) השער והיציע לא עומדים על רחוב אחר: הנקודה הקרובה ל"racetrack" שבה שניהם פנויים (קודם היציע כיסה את הרחוב שממערב)
  const other = E.filter((q) => !q.race);
  // r8-fast: רק כבישים שהמלבן שלהם (עם הרוחב) מכסה את הנקודה. תאים של 64 מ' (קודם כל נקודה מול כל קטע כביש בעיר: 0.8 שנ' בטעינה)
  const GR = new Map(), ck = (i, j) => i * 4096 + j, cl = (v) => Math.floor(v / 64);
  for (const q of other) {
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; const r = q.hw + (q.sw || 0) + 0.5;
    for (const p of q.pts) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); z0 = Math.min(z0, p[1]); z1 = Math.max(z1, p[1]); }
    for (let i = cl(x0 - r); i <= cl(x1 + r); i++) for (let j = cl(z0 - r); j <= cl(z1 + r); j++) { const k = ck(i, j), l = GR.get(k); if (l) l.push(q); else GR.set(k, [q]); }
  }
  const clear = (x, z) => (GR.get(ck(cl(x), cl(z))) || []).every((q) => {
    const P = q.pts;
    for (let i = 0; i + 1 < P.length; i++) {
      const dx = P[i + 1][0] - P[i][0], dz = P[i + 1][1] - P[i][1], t = Math.max(0, Math.min(1, ((x - P[i][0]) * dx + (z - P[i][1]) * dz) / (dx * dx + dz * dz || 1)));
      if (Math.hypot(P[i][0] + dx * t - x, P[i][1] + dz * t - z) < q.hw + (q.sw || 0) + 0.5) return false;
    }
    return true;
  });
  const fits = (s, q) => {
    const rx = -s.tz, rz = s.tx, w = q.hw + 1.8, at = (o, k) => clear(s.x + rx * o + s.tx * k, s.z + rz * o + s.tz * k);
    if (!at(w, 0) || !at(-w, 0)) return false;
    for (let k = -36; k <= 36; k += 4) for (let o = q.hw + 11; o <= q.hw + 22; o += 2.75) if (!at(-o, k)) return false;
    return true;
  };
  let best = null;
  for (const q of race) for (const s of q.samples) {
    const d = Math.hypot(s.x - poi.x, s.z - poi.z);
    if ((!best || d < best.d) && fits(s, q)) best = { d, s, q };
  }
  if (!best) return;
  const { s, q } = best;
  const g = env.geo(s.x, s.z, 'walls');
  const rx = -s.tz, rz = s.tx;
  const y = env.H(s.x, s.z) + 0.1;
  const w = q.hw + 1.8;
  const ang = Math.atan2(s.tz, s.tx);
  const steel = col('#D9DCDE');
  for (const sd of [-1, 1]) g.box(s.x + rx * w * sd, y, s.z + rz * w * sd, 0.8, 0.8, 8.5, ang, steel, [K.PLAIN, 0, 3, 0]);
  g.box(s.x, y + 7.2, s.z, 1.2, w * 2 + 0.8, 1.6, ang, steel, [K.PLAIN, 0, 3, 0]);
  // הכרזה: משבצות שחמט + "טורבו סיטי"
  const c = document.createElement('canvas'); c.width = 1024; c.height = 128;
  const x = c.getContext('2d');
  for (let i = 0; i < 64; i++) for (let j = 0; j < 8; j++) { x.fillStyle = (i + j) % 2 ? '#111' : '#f4f4f0'; x.fillRect(i * 16, j * 16, 16, 16); }
  x.fillStyle = '#0a141d'; x.fillRect(300, 0, 424, 128);
  x.direction = 'rtl'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = `900 76px ${FONT}`; x.fillStyle = '#FFE08A';
  x.fillText('טורבו סיטי', 512, 68);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.MeshStandardMaterial({ map: tex, emissiveMap: tex, emissive: 0xffffff, emissiveIntensity: 0.15, side: THREE.DoubleSide });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w * 2, 1.5), mat);
  m.position.set(s.x - s.tx * 0.62, y + 7.2 + 0.8, s.z - s.tz * 0.62);
  m.rotation.y = Math.atan2(-s.tx, -s.tz);
  env.extra.push(m);
  // קו הזינוק על המסלול
  const mg = env.geo(s.x, s.z, 'marks');
  for (let k = 0; k < Math.floor((q.hw * 2) / 1); k++) {
    for (let r = 0; r < 2; r++) {
      if ((k + r) % 2) continue;
      const o = -q.hw + k + 0.5;
      const A = [s.x + rx * o + s.tx * r, s.z + rz * o + s.tz * r];
      stripe(mg, A[0] - rx * 0.5, A[1] - rz * 0.5, A[0] + rx * 0.5, A[1] + rz * 0.5, 1, (xx, zz) => env.H(xx, zz) + 0.125, col('#EDEDE6'));
    }
  }
  // יציע מקורה מחוץ למסלול (בצד שמאל), 70 מ'
  const sd = -1;
  const off = q.hw + 12;
  const gx = s.x + rx * off * sd, gz = s.z + rz * off * sd;
  for (let r = 0; r < 8; r++) {
    g.box(gx + rx * sd * r * 1.1, y + r * 0.6, gz + rz * sd * r * 1.1, 70, 1.1, 0.6, ang, col(r % 2 ? '#2F7FD1' : '#AEB4BA'), [K.PLAIN, 0, 3, 0]);
  }
  g.box(gx + rx * sd * 4, y, gz + rz * sd * 4, 70, 9.5, 0.1, ang, col('#8E9499'), [K.PLAIN, 0, 3, 0]);
  for (let k = -30; k <= 30; k += 15) g.cyl(gx + s.tx * k + rx * sd * 8.6, y, gz + s.tz * k + rz * sd * 8.6, 0.2, 0.2, 9, 6, steel, [K.PLAIN, 0, 3, 0]);
  g.box(gx + rx * sd * 4.5, y + 9, gz + rz * sd * 4.5, 72, 11, 0.35, ang, col('#F4F4F0'), [K.PLAIN, 0, 3, 0]);
}

// כמה המשטח המצויר (רחבה, חניה, גוש…) גבוה מהקרקע בנקודה — city.standLift. רשת תאים, כל מצולע עם התיבה שלו.
export function surfaceLift(world) {
  const C = 60, grid = new Map();
  const add = (poly, lift) => {
    if (!poly || poly.length < 3 || !(lift > 0)) return;
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (const p of poly) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); z0 = Math.min(z0, p[1]); z1 = Math.max(z1, p[1]); }
    const it = { poly, lift, x0, x1, z0, z1 };
    for (let a = Math.floor(x0 / C); a <= Math.floor(x1 / C); a++) for (let b = Math.floor(z0 / C); b <= Math.floor(z1 / C); b++) {
      const k = a * 1000 + b;
      if (!grid.has(k)) grid.set(k, []);
      grid.get(k).push(it);
    }
  };
  for (const a of world.areas || []) { const S = SURF[a.kind]; if (S && S.lift) add(a.poly, S.lift); }
  for (const b of world.blocks || []) if (BLOCK_SURF[b.district]) add(b.poly, 0.05);
  for (const q of QUAY_LIFTS) add(q.poly, q.lift); // הרציף ודרכי הגוררים (portquay.js)
  // שבילי הפארקים והרחבות שלהם (parks/build.js: LOOK.lift, רחבה 0.13)
  try {
    const plan = planParks(world), ring = (c) => Array.from({ length: 20 }, (_, i) => [c.x + Math.cos((i / 20) * Math.PI * 2) * c.r, c.z + Math.sin((i / 20) * Math.PI * 2) * c.r]);
    const path = (q, lift) => { const hw = q.w / 2; for (let i = 0; i + 1 < q.pts.length; i++) { const a = q.pts[i], b = q.pts[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, tx = ((b[0] - a[0]) / L) * hw, tz = ((b[1] - a[1]) / L) * hw, e = 0.3; add([[a[0] - tz - tx * e, a[1] + tx - tz * e], [b[0] - tz + tx * e, b[1] + tx + tz * e], [b[0] + tz + tx * e, b[1] - tx + tz * e], [a[0] + tz - tx * e, a[1] - tx - tz * e]], lift); } };
    for (const p of plan.parks) { p.paths.forEach((q, i) => path(q, 0.082 + i * 0.0016)); add(ring(p.plaza), 0.13); }
    for (const q of plan.prom) path(q, 0.07);
  } catch { /* בלי פארקים — הקרקע כמו שהיא */ }
  return (x, z) => {
    let best = 0;
    for (const q of grid.get(Math.floor(x / C) * 1000 + Math.floor(z / C)) || []) {
      if (q.lift <= best || x < q.x0 || x > q.x1 || z < q.z0 || z > q.z1) continue;
      let inside = false;
      const P = q.poly;
      for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
        if ((P[i][1] > z) !== (P[j][1] > z) && x < ((P[j][0] - P[i][0]) * (z - P[i][1])) / (P[j][1] - P[i][1]) + P[i][0]) inside = !inside;
      }
      if (inside) best = q.lift;
    }
    return best;
  };
}
