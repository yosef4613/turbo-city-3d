// גידול רחובות אורגני — ברוח Parish & Müller (תור עדיפויות + אילוצים מקומיים),
// עם שדה כיוונים (tensor field) לכל רובע: רשת, רדיאלי, מעגלי, לאורך החוף, לאורך קווי הגובה.
import { PQ, angNorm, angDiff, pointInPoly, segDist, Grid } from './geom.mjs';
import { heightAt, gradAt, isWater, noise2, SEA_POLY, ISLAND_POLY } from '../../src/shared/terrain.js';
import { districtAt, SUBURB_CENTERS, OLDTOWN_CENTER } from './skeleton.mjs';

// פרמטרים לפי סגנון הרובע
export const GROW = {
  oldtown: { len: [34, 52], dev: 0.45, branch: 0.42, cont: 0.95, cls: 'lane', snap: 17, minDist: 24, maxSlope: 0.16, dens: 1.0, spacing: 55, delay: 2 },
  marina: { len: [50, 70], dev: 0.06, branch: 0.6, cont: 0.95, cls: 'street', snap: 24, minDist: 30, maxSlope: 0.12, dens: 1.0, spacing: 90, delay: 3 },
  suburbs: { len: [42, 58], dev: 0.06, branch: 0.4, cont: 0.98, cls: 'street', snap: 22, minDist: 30, maxSlope: 0.13, dens: 0.85, spacing: 120, delay: 4 },
  hills: { len: [38, 52], dev: 0.12, branch: 0.3, cont: 0.95, cls: 'lane', snap: 22, minDist: 34, maxSlope: 0.19, dens: 0.6, spacing: 140, delay: 4 },
  port_airport: { len: [80, 95], dev: 0, branch: 0.5, cont: 0.9, cls: 'street', snap: 30, minDist: 40, maxSlope: 0.1, dens: 0.55, spacing: 160, delay: 3 },
  sports: { len: [60, 80], dev: 0.1, branch: 0.25, cont: 0.85, cls: 'street', snap: 25, minDist: 40, maxSlope: 0.12, dens: 0.35, spacing: 200, delay: 4 },
  island: { len: [34, 46], dev: 0.25, branch: 0.35, cont: 0.85, cls: 'lane', snap: 16, minDist: 22, maxSlope: 0.16, dens: 0.7, spacing: 80, delay: 3 },
  rural: { len: [70, 95], dev: 0.25, branch: 0.12, cont: 0.85, cls: 'dirt', snap: 30, minDist: 60, maxSlope: 0.15, dens: 0.3, spacing: 260, delay: 6 },
  downtown: null, // רשת ידנית
};

// ---- שדה כיוונים (זווית מודולו π) ----
const coastSegs = [];
for (const P of [SEA_POLY, ISLAND_POLY]) for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length]; if (a[0] > -100 && a[1] > -100 && a[1] < 4100) coastSegs.push([a[0], a[1], b[0], b[1]]); }
const cg = new Grid(100);
coastSegs.forEach((s, i) => cg.insert(i, Math.min(s[0], s[2]), Math.min(s[1], s[3]), Math.max(s[0], s[2]), Math.max(s[1], s[3])));
function coastAngle(x, z) {
  let best = 1e9, ang = 0;
  for (let r = 150; r <= 1200 && best > 1e8; r *= 2) {
    for (const i of cg.query(x - r, z - r, x + r, z + r)) {
      const s = coastSegs[i]; const d = segDist(x, z, s[0], s[1], s[2], s[3]);
      if (d < best) { best = d; ang = Math.atan2(s[3] - s[1], s[2] - s[0]); }
    }
  }
  return ang;
}
function tensorAdd(acc, ang, w) { acc[0] += Math.cos(2 * ang) * w; acc[1] += Math.sin(2 * ang) * w; }
export function fieldAngle(x, z, style) {
  switch (style) {
    case 'oldtown': {
      const r = Math.atan2(z - OLDTOWN_CENTER[1], x - OLDTOWN_CENTER[0]);
      return r + 0.9 * noise2(x / 240 + 7, z / 240 - 3);
    }
    case 'marina': case 'island': return coastAngle(x, z) + 0.15 * noise2(x / 300, z / 300);
    case 'suburbs': {
      const acc = [0, 0];
      for (const c of SUBURB_CENTERS) {
        const dx = x - c[0], dz = z - c[1], d = Math.hypot(dx, dz);
        tensorAdd(acc, Math.atan2(dz, dx) + Math.PI / 2, Math.exp(-((d / 260) ** 2)));
      }
      tensorAdd(acc, 0.6 * noise2(x / 700 + 3, z / 700), 0.08);
      return Math.atan2(acc[1], acc[0]) / 2;
    }
    case 'hills': {
      const g = gradAt(x, z, 6);
      if (Math.hypot(g[0], g[1]) < 0.015) return noise2(x / 400, z / 400) * Math.PI;
      return Math.atan2(g[1], g[0]) + Math.PI / 2;
    }
    case 'port_airport': return Math.PI / 2;
    case 'sports': return Math.atan2(z - 3385, x - 3090);
    default: return noise2(x / 900 + 1, z / 900 + 2) * Math.PI;
  }
}

export function grow(g, ctx) {
  const { rng, noRoad, budget = 9000 } = ctx;
  const q = new PQ();
  let ridN = 1000;
  const isBarrier = s => s.barrier;
  const nodeBarrier = n => n.segs.some(id => g.segs[id].barrier) || n.noSnap;
  const inMap = (x, z) => x > 40 && z > 40 && x < 3960 && z < 3960;
  const blocked = (x, z) => isWater(x, z) || noRoad(x, z);
  const cfgAt = (x, z) => { const d = districtAt(x, z); return { d, c: GROW[d.style] }; };

  // זרעים
  for (const s of ctx.seeds) q.push({ from: s.node, ang: s.ang, rid: ridN++, prio: 0, major: true }, rng() * 2);

  let made = 0;
  while (q.size && made < budget) {
    const it = q.pop();
    const A = g.nodes[it.from];
    if (!A.alive || A.segs.length >= 4) continue;
    const { d, c } = cfgAt(A.x, A.z);
    if (!c) continue;
    // כיוון לפי השדה: הציר הקרוב לכיוון המבוקש
    const fa = fieldAngle(A.x, A.z, d.style);
    let best = it.ang, bd = 9;
    for (let k = 0; k < 4; k++) { const a = fa + k * Math.PI / 2; const dd = angDiff(a, it.ang); if (dd < bd) { bd = dd; best = a; } }
    let ang = best + c.dev * (d.style === 'oldtown' ? noise2(A.x / 60, A.z / 60) * 1.2 + (rng() - 0.5) * 0.5 : (rng() * 2 - 1));
    const len = c.len[0] + rng() * (c.len[1] - c.len[0]);
    // מועמדים: הכיוון, ואז סטיות קטנות (שיפוע/מים)
    let P = null, stop = false;
    for (const da of [0, 0.22, -0.22, 0.45, -0.45]) {
      const a = ang + da;
      if (g.minAngleAt(A.id, a) < 0.75) continue;
      const dx = Math.cos(a), dz = Math.sin(a);
      let L = len, cut = false;
      for (let t = 6; t <= len; t += 6) {
        const x = A.x + dx * t, z = A.z + dz * t;
        if (!inMap(x, z) || blocked(x, z)) { L = t - 10; cut = true; break; }
      }
      if (L < 22) continue;
      const px = A.x + dx * L, pz = A.z + dz * L;
      const slope = Math.abs(heightAt(px, pz) - heightAt(A.x, A.z)) / L;
      if (slope > c.maxSlope) continue;
      P = [px, pz, a]; stop = cut; break;
    }
    if (!P) continue;
    const [px, pz, a] = P;
    const dx = Math.cos(a), dz = Math.sin(a);
    const L0 = Math.hypot(px - A.x, pz - A.z);
    // 1. חיתוך עם קטע קיים (כולל הארכה קצרה קדימה)
    const ext = stop ? 0 : c.snap;
    const hit = g.raycast(A.id, A.x + dx * (L0 + ext), A.z + dz * (L0 + ext));
    if (hit) {
      const hd = hit.t * (L0 + ext);
      if (isBarrier(hit.seg)) {
        if (hd - 14 < 22) continue;
        // נעצר לפני מחסום (כביש מהיר / גשר / מסלול)
        const n = g.addNode(A.x + dx * (hd - 14), A.z + dz * (hd - 14));
        g.addSeg(A.id, n.id, { cls: c.cls, rid: it.rid, organic: true });
        made++; continue;
      }
      const P1 = g.nodes[hit.seg.a], Q1 = g.nodes[hit.seg.b];
      const sang = Math.atan2(Q1.z - P1.z, Q1.x - P1.x);
      const cross = Math.abs(Math.sin(sang - a));
      if (cross < 0.6) continue;
      let n;
      if (Math.hypot(P1.x - hit.x, P1.z - hit.z) < 9) n = P1; else if (Math.hypot(Q1.x - hit.x, Q1.z - hit.z) < 9) n = Q1;
      if (n) { if (n.segs.length >= 4 || nodeBarrier(n) || g.minAngleAt(n.id, Math.atan2(A.z - n.z, A.x - n.x)) < 0.7) continue; }
      else n = g.splitSeg(hit.seg.id, hit.x, hit.z);
      if (Math.hypot(n.x - A.x, n.z - A.z) < 12) continue;
      g.addSeg(A.id, n.id, { cls: c.cls, rid: it.rid, organic: true });
      made++; continue;
    }
    // 2. הצמדה לצומת קרוב
    let snapped = null;
    for (const N of g.nodesNear(px, pz, c.snap)) {
      if (N.id === A.id || N.segs.length >= 4 || nodeBarrier(N)) continue;
      if (N.segs.some(sid => g.other(g.segs[sid], N.id) === A.id)) continue;
      const aa = Math.atan2(N.z - A.z, N.x - A.x);
      if (g.minAngleAt(A.id, aa) < 0.75 || g.minAngleAt(N.id, aa + Math.PI) < 0.75) continue;
      const h2 = g.raycast(A.id, N.x, N.z, s => s.a !== N.id && s.b !== N.id);
      if (h2) continue;
      let wet = false;
      for (let t = 0.1; t < 1; t += 0.1) if (blocked(A.x + (N.x - A.x) * t, A.z + (N.z - A.z) * t)) { wet = true; break; }
      if (wet) continue;
      snapped = N; break;
    }
    if (snapped) { g.addSeg(A.id, snapped.id, { cls: c.cls, rid: it.rid, organic: true }); made++; continue; }
    // 3. קרוב מדי לכביש קיים בלי לחבור אליו — מוותרים
    const near = g.nearestSeg(px, pz, c.minDist, s => s.a !== A.id && s.b !== A.id);
    if (near) continue;
    const mid = g.nearestSeg((px + A.x) / 2, (pz + A.z) / 2, c.minDist * 0.6, s => s.a !== A.id && s.b !== A.id);
    if (mid) continue;
    const n = g.addNode(px, pz);
    g.addSeg(A.id, n.id, { cls: c.cls, rid: it.rid, organic: true });
    made++;
    if (stop) continue;
    // המשך וענפים
    const c2 = cfgAt(px, pz).c || c;
    const dens = c2.dens * (0.75 + 0.25 * noise2(px / 350 + 9, pz / 350 - 4));
    if (rng() < c2.cont * Math.min(1, dens + 0.25)) q.push({ from: n.id, ang: a, rid: it.rid, major: it.major }, it.prio + 1 + rng() * 0.5);
    for (const side of [1, -1]) {
      if (rng() < c2.branch * dens) q.push({ from: n.id, ang: a + side * Math.PI / 2, rid: ridN++, major: false }, it.prio + 1 + c2.delay + rng());
    }
  }
  return made;
}

// ניקוי: קטעים מבוי סתום קצרים, וזוויות חדות
export function cleanup(g) {
  let removed = 0;
  const len = s => { const A = g.nodes[s.a], B = g.nodes[s.b]; return Math.hypot(A.x - B.x, A.z - B.z); };
  for (let pass = 0; pass < 3; pass++) {
    // מבוי סתום קצר: שרשרת מצומת בדרגה 1 עד צומת בדרגה ≥3, באורך < 40
    for (const n of g.nodes) {
      if (!n.alive || n.segs.length !== 1) continue;
      let cur = n, path = [], total = 0, prevSeg = null;
      while (cur.segs.length <= 2) {
        const sid = cur.segs.find(i => i !== prevSeg); if (sid === undefined) break;
        const s = g.segs[sid]; if (!s.organic) { path = null; break; }
        path.push(sid); total += len(s); prevSeg = sid; cur = g.nodes[g.other(s, cur.id)];
        if (total > 55) break;
      }
      if (path && path.length && total < 55 && cur.segs.length >= 3) { for (const sid of path) g.removeSeg(sid); removed += path.length; }
    }
    // זוויות חדות בצומת
    for (const n of g.nodes) {
      if (!n.alive || n.segs.length < 2) continue;
      const S = n.segs.map(i => g.segs[i]);
      for (let i = 0; i < S.length; i++) for (let j = i + 1; j < S.length; j++) {
        if (!S[i].alive || !S[j].alive) continue;
        if (angDiff(g.segAngle(S[i], n.id), g.segAngle(S[j], n.id)) < 0.5) {
          const victim = [S[i], S[j]].filter(s => s.organic).sort((a, b) => len(a) - len(b))[0];
          if (victim) { g.removeSeg(victim.id); removed++; }
        }
      }
    }
  }
  return removed;
}
