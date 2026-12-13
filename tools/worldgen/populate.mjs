// אכלוס העיר: בלוקים, מקומות (POI) ובנייני ציון, בניינים לפי הרובע, רכבת, אוטובוסים, מסלולים, חניה ועצים.
import { Grid, pointInPoly, polyArea, polyCentroid, polyBBox, polySegDist, convexOverlap, rectPoly, ellipsePoly, plAt, plLength, pointSeg, catmull, r1, segDist, angNorm } from './geom.mjs';
import { heightAt, isWater, noise2, inSea } from '../../src/shared/terrain.js';
import { districtAt, NO_BUILD_KINDS, POI_ANCHORS, RAIL_CTRL, RAIL_STATIONS, GRID_ANGLE } from './skeleton.mjs';
import { CLASSES, hw as halfW } from './roadgraph.mjs';

const R1 = p => [r1(p[0]), r1(p[1])];
// כיוון (heading) לפי PLAN.md: 0 = צפון (‎-Z), גדל עם כיוון השעון, ברדיאנים [0, 2π).
// בפנים מחשבים זווית מתמטית a = atan2(dz, dx); ההמרה: heading = a + π/2.
const TAU = Math.PI * 2;
export const H = a => { let h = (a + Math.PI / 2) % TAU; if (h < 0) h += TAU; return Math.round(h * 1000) / 1000; };
const rp = poly => poly.map(R1);

// פרמטרים של בניינים לפי סגנון הרובע
const BLD = {
  downtown: { w: [26, 42], d: [26, 36], set: 1, gap: 1.2, prob: 1 },
  oldtown: { w: [7, 13], d: [10, 14], set: 0.3, gap: 0.3, prob: 1 },
  marina: { w: [16, 26], d: [13, 19], set: 4, gap: 5, prob: 0.9 },
  suburbs: { w: [10.5, 14], d: [9.5, 12.5], set: 6, gap: 6, prob: 0.92 },
  hills: { w: [14, 20], d: [12, 16], set: 9, gap: 16, prob: 0.85 },
  port_airport: { w: [34, 58], d: [20, 30], set: 6, gap: 10, prob: 0.85 },
  sports: { w: [24, 38], d: [16, 24], set: 8, gap: 26, prob: 0.4 },
  island: { w: [8, 11.5], d: [8, 11], set: 3, gap: 3, prob: 0.8 },
  rural: { w: [11, 15], d: [9, 12], set: 10, gap: 70, prob: 0.3 },
};
const DT_CENTER = [1995, 1560];

export function populate(R, rng, log) {
  const { nodes, edges, areas } = R;
  // ---------- אינדקסים ----------
  const RS = []; const rg = new Grid(50);
  for (const e of edges) {
    const h = halfW(e.cls);
    for (let i = 1; i < e.pts.length; i++) {
      const a = e.pts[i - 1], b = e.pts[i];
      RS.push({ ax: a[0], az: a[1], bx: b[0], bz: b[1], hw: h, e: e.id });
      rg.insert(RS.length - 1, Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[0], b[0]), Math.max(a[1], b[1]));
    }
  }
  const roadClear = (poly, margin) => {
    const b = polyBBox(poly);
    for (const i of rg.query(b[0] - 20 - margin, b[1] - 20 - margin, b[2] + 20 + margin, b[3] + 20 + margin)) {
      const s = RS[i];
      if (polySegDist(poly, s.ax, s.az, s.bx, s.bz) < s.hw + margin) return false;
    }
    return true;
  };
  const roadDist = (x, z, r = 60) => { // מרחק מקצה הכביש הקרוב
    let best = Infinity, bs = null;
    for (const i of rg.query(x - r, z - r, x + r, z + r)) { const s = RS[i]; const d = segDist(x, z, s.ax, s.az, s.bx, s.bz) - s.hw; if (d < best) { best = d; bs = s; } }
    return { d: best, s: bs };
  };
  const NB = areas.filter(a => NO_BUILD_KINDS.has(a.kind)); const ag = new Grid(100);
  NB.forEach((a, i) => { const b = polyBBox(a.poly); ag.insert(i, b[0], b[1], b[2], b[3]); });
  const inNoBuild = poly => {
    const b = polyBBox(poly);
    for (const i of ag.query(b[0], b[1], b[2], b[3])) {
      const A = NB[i].poly;
      for (const p of poly) if (pointInPoly(p[0], p[1], A)) return true;
      const c = polyCentroid(poly); if (pointInPoly(c[0], c[1], A)) return true;
      for (const p of A) if (pointInPoly(p[0], p[1], poly)) return true;
    }
    return false;
  };
  // הרכבת (מוגבהת) — רצועה בלי בניינים
  const railLoop = catmull(RAIL_CTRL, 15, true);
  const railG = new Grid(60);
  railLoop.forEach((p, i) => { const q = railLoop[(i + 1) % railLoop.length]; railG.insert(i, Math.min(p[0], q[0]), Math.min(p[1], q[1]), Math.max(p[0], q[0]), Math.max(p[1], q[1])); });
  const railClear = (poly, m = 9) => {
    const b = polyBBox(poly);
    for (const i of railG.query(b[0] - m, b[1] - m, b[2] + m, b[3] + m)) { const p = railLoop[i], q = railLoop[(i + 1) % railLoop.length]; if (polySegDist(poly, p[0], p[1], q[0], q[1]) < m) return false; }
    return true;
  };
  const buildings = []; const bg = new Grid(40);
  const overlapsB = (poly, gap) => {
    const b = polyBBox(poly);
    for (const i of bg.query(b[0] - gap, b[1] - gap, b[2] + gap, b[3] + gap)) if (convexOverlap(poly, buildings[i].poly, gap)) return true;
    return false;
  };
  const dryPoly = poly => { for (const p of poly) if (isWater(p[0], p[1]) || heightAt(p[0], p[1]) < 0.6) return false; const c = polyCentroid(poly); return !isWater(c[0], c[1]); };
  const inMap = poly => poly.every(p => p[0] > 30 && p[1] > 30 && p[0] < 3970 && p[1] < 3970);
  const addB = (poly, attrs) => {
    const b = { id: buildings.length, block: null, district: districtAt(...polyCentroid(poly)).id, poly: rp(poly), ...attrs };
    buildings.push(b); const bb = polyBBox(poly); bg.insert(b.id, bb[0], bb[1], bb[2], bb[3]); return b;
  };

  // ---------- בלוקים: פאות של הגרף המישורי ----------
  const blocks = extractBlocks(nodes, edges).map((p, i) => ({ id: i, district: districtAt(...polyCentroid(p)).id, poly: rp(p) }));
  log(`בלוקים: ${blocks.length}`);

  // ---------- מקומות ובנייני ציון ----------
  const roadsById = Object.fromEntries(R.roads.map(r => [r.id, r]));
  const poi = [];
  const nearestEdgePoint = (x, z, filt) => {
    let best = null;
    for (const e of edges) { if (filt && !filt(e)) continue; for (let i = 1; i < e.pts.length; i++) { const p = pointSeg(x, z, e.pts[i - 1][0], e.pts[i - 1][1], e.pts[i][0], e.pts[i][1]); if (!best || p.d < best.d) best = { ...p, e, i, ang: Math.atan2(e.pts[i][1] - e.pts[i - 1][1], e.pts[i][0] - e.pts[i - 1][0]) }; } }
    return best;
  };
  // מיקום בניין ציון ליד כביש: חזית לכביש, בדיקת התנגשויות
  function placeAlongRoad(at, w, d, opts = {}) {
    const cands = [];
    for (const e of edges) {
      if (e.cls === 'highway' || e.bridge || e.tag === 'racetrack') continue;
      if (opts.road && e.name !== opts.road) continue;
      for (let i = 1; i < e.pts.length; i++) { const p = pointSeg(at[0], at[1], e.pts[i - 1][0], e.pts[i - 1][1], e.pts[i][0], e.pts[i][1]); if (p.d < 220) cands.push({ e, p, d: p.d }); }
    }
    cands.sort((a, b) => a.d - b.d);
    const tried = new Set();
    for (const c of cands.slice(0, 40)) {
      if (tried.has(c.e.id)) continue; tried.add(c.e.id);
      const pts = c.e.pts, L = plLength(pts);
      // מיקום s של ההיטל
      let acc = 0, sp = 0, bd = Infinity;
      for (let i = 1; i < pts.length; i++) { const l = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); const p = pointSeg(at[0], at[1], pts[i - 1][0], pts[i - 1][1], pts[i][0], pts[i][1]); if (p.d < bd) { bd = p.d; sp = acc + p.t * l; } acc += l; }
      const h = halfW(c.e.cls);
      for (const ds of [0, 8, -8, 16, -16, 26, -26, 38, -38, 52, -52, 70, -70]) {
        const s = sp + ds; if (s < w / 2 + 6 || s > L - w / 2 - 6) continue;
        const P = plAt(pts, s);
        const sideFirst = ((at[0] - P.x) * -P.tz + (at[1] - P.z) * P.tx) >= 0 ? 1 : -1;
        for (const side of [sideFirst, -sideFirst]) {
          const nx = -P.tz * side, nz = P.tx * side;
          const off = h + (opts.set ?? 4) + d / 2;
          const cx = P.x + nx * off, cz = P.z + nz * off;
          const poly = rectPoly(cx, cz, P.tx, P.tz, w, d);
          if (!inMap(poly) || !dryPoly(poly) || !roadClear(poly, 2) || inNoBuild(poly) || overlapsB(poly, 3) || !railClear(poly)) continue;
          return { poly, front: [P.x + nx * (h + 2), P.z + nz * (h + 2)], heading: Math.atan2(-nz, -nx), roadAng: Math.atan2(P.tz, P.tx), edge: c.e.id };
        }
      }
    }
    return null;
  }
  const kindOf = id => /gas_station/.test(id) ? 'fuel' : /ring_road/.test(id) ? 'road' : id === 'shipwreck_site' ? 'water' : /bridge/.test(id) ? 'bridge' : 'place';
  for (const [id, A] of Object.entries(POI_ANCHORS)) {
    let P = null;
    if (A.bridgeOf) {
      const nm = roadsById[A.bridgeOf].name;
      const bs = edges.filter(e => e.bridge && e.name === nm).sort((a, b) => plLength(b.pts) - plLength(a.pts))[0];
      const L = plLength(bs.pts), m = plAt(bs.pts, L / 2);
      P = { x: m.x, z: m.z, heading: Math.atan2(m.tz, m.tx), edge: bs.id, length: r1(L) };
    } else if (A.road) {
      const nm = roadsById[A.road].name;
      if (A.roadEnd) {
        const ends = edges.filter(e => e.name === nm).flatMap(e => [e.pts[0], e.pts[e.pts.length - 1]]);
        const best = ends.sort((a, b) => Math.hypot(a[0] - A.at[0], a[1] - A.at[1]) - Math.hypot(b[0] - A.at[0], b[1] - A.at[1]))[0];
        const ne = nearestEdgePoint(best[0], best[1], e => e.name === nm);
        P = { x: best[0], z: best[1], heading: ne.ang, edge: ne.e.id };
      } else {
        const ne = nearestEdgePoint(A.at[0], A.at[1], e => e.name === nm);
        P = { x: ne.x, z: ne.z, heading: ne.ang, edge: ne.e.id };
      }
    } else if (A.water) {
      P = { x: A.at[0], z: A.at[1], heading: 0 };
    } else if (A.site) {
      const site = areas.find(a => a.id === A.site);
      const c = polyCentroid(site.poly);
      let poly;
      if (A.style === 'stadium') poly = ellipsePoly(c[0], c[1], 150, 125, 24);
      else { const ang = A.site === 'mall_site' ? GRID_ANGLE - Math.PI / 2 : 0; poly = rectPoly(c[0], c[1], Math.cos(ang), Math.sin(ang), A.fp[0], A.fp[1]); }
      const b = addB(poly, { h: A.h, floors: Math.round(A.h / 4), style: A.style, use: 'landmark', poi: id });
      // הכניסה: הנקודה בשטח האתר הקרובה לכביש
      const ne = nearestEdgePoint(c[0], c[1], e => e.cls !== 'highway' && !e.bridge && e.tag !== 'racetrack');
      const dx = c[0] - ne.x, dz = c[1] - ne.z, l = Math.hypot(dx, dz);
      const hh = halfW(ne.e.cls) + 4;
      P = { x: ne.x + dx / l * hh, z: ne.z + dz / l * hh, heading: Math.atan2(dz, dx), building: b.id };
    } else if (A.area) {
      const ar = areas.find(a => a.id === A.area);
      let [x, z] = A.at;
      if (!pointInPoly(x, z, ar.poly)) [x, z] = polyCentroid(ar.poly);
      const ne = nearestEdgePoint(x, z, e => e.cls !== 'highway' && !e.bridge);
      P = { x, z, heading: A.heading ?? Math.atan2(z - ne.z, x - ne.x) };
    } else if (A.fixed) {
      let poly;
      if (A.round) poly = ellipsePoly(A.at[0], A.at[1], A.round, A.round, 12);
      else poly = rectPoly(A.at[0], A.at[1], 1, 0, A.fp[0], A.fp[1]);
      const b = addB(poly, { h: A.h, floors: Math.max(1, Math.round(A.h / 4.5)), style: A.style, use: 'landmark', poi: id });
      const ne = nearestEdgePoint(A.at[0], A.at[1], e => e.cls !== 'highway' && !e.bridge);
      const dx = A.at[0] - ne.x, dz = A.at[1] - ne.z, l = Math.hypot(dx, dz);
      const hh = halfW(ne.e.cls) + 3;
      P = { x: ne.x + dx / l * hh, z: ne.z + dz / l * hh, heading: Math.atan2(dz, dx), building: b.id };
    } else if (A.fp) {
      const pl = placeAlongRoad(A.at, A.fp[0], A.fp[1], { road: A.near ? roadsById[A.near].name : null, set: /gas/.test(id) ? 6 : 3 });
      if (!pl) { log(`אזהרה: לא נמצא מקום ל-${id}`); continue; }
      const b = addB(pl.poly, { h: A.h, floors: Math.max(1, Math.round(A.h / 4)), style: A.style, use: /gas/.test(id) ? 'commercial' : 'landmark', poi: id, ...(/gas|mega|radio/.test(id) ? { brand: null } : {}) });
      P = { x: pl.front[0], z: pl.front[1], heading: pl.heading, building: b.id, edge: pl.edge };
    }
    poi.push({ id, kind: kindOf(id), name: A.name, x: r1(P.x), z: r1(P.z), heading: H(P.heading), ...(P.building !== undefined ? { building: P.building } : {}), ...(P.edge !== undefined ? { edge: P.edge } : {}), ...(P.length ? { length: P.length } : {}) });
  }
  // בניינים נוספים בשדה התעופה, במגדלור ובנמל
  const extra = [
    [rectPoly(1330, 3445, 1, 0, 70, 48), { h: 17, floors: 1, style: 'hangar', use: 'industrial' }],
    [rectPoly(1440, 3445, 1, 0, 70, 48), { h: 17, floors: 1, style: 'hangar', use: 'industrial' }],
    [rectPoly(2470, 3445, 1, 0, 80, 48), { h: 17, floors: 1, style: 'hangar', use: 'industrial' }],
    [ellipsePoly(2250, 3415, 7, 7, 10), { h: 44, floors: 10, style: 'control_tower', use: 'civic' }],
    [rectPoly(222, 2072, 0, 1, 12, 9), { h: 6, floors: 1, style: 'fisher', use: 'residential' }],
  ];
  for (const [poly, at] of extra) if (roadClear(poly, 1) && !overlapsB(poly, 1)) addB(poly, at);
  // ערימות מכולות בחצרות הנמל
  let nCont = 0;
  for (const a of areas.filter(a => a.kind === 'yard')) {
    const [x0, z0, x1, z1] = polyBBox(a.poly);
    for (let z = z0 + 6; z + 13 < z1 - 4; z += 17) for (let x = x0 + 5; x + 15 < x1 - 3; x += 19) {
      if (rng() < 0.12) continue;
      const poly = [[x, z], [x + 15, z], [x + 15, z + 12.4], [x, z + 12.4]];
      if (!pointInPoly(x + 7, z + 6, a.poly)) continue;
      const k = 1 + Math.floor(rng() * 4);
      if (!roadClear(poly, 1.5)) continue;
      addB(poly, { h: r1(2.6 * k), floors: k, style: 'containers', use: 'industrial', brand: null }); nCont++;
    }
  }

  // ---------- בניינים לאורך הרחובות ----------
  // pass 0: שורה ראשונה מול הרחוב; pass 1: שורה שנייה מאחור (עיר עתיקה, מרכז)
  let nTry = 0;
  for (const pass of [0, 1]) for (const e of edges) {
    if (e.cls === 'highway' || e.bridge || e.tag === 'racetrack') continue;
    const h = halfW(e.cls), pts = e.pts, L = plLength(pts);
    for (const side of [1, -1]) {
      let s = 6 + rng() * 4;
      while (s < L - 6) {
        const P0 = plAt(pts, s);
        // הרובע נקבע לפי הצד של הרחוב שבו עומד הבניין
        const dist = districtAt(P0.x - P0.tz * side * (h + 14), P0.z + P0.tx * side * (h + 14)); const C = BLD[dist.style];
        if (pass === 1 && dist.style !== 'oldtown' && dist.style !== 'downtown') break;
        let w = C.w[0] + rng() * (C.w[1] - C.w[0]);
        let d = C.d[0] + rng() * (C.d[1] - C.d[0]);
        let apt = false;
        if (dist.style === 'suburbs' && e.cls === 'avenue' && rng() < 0.7) { w = 18 + rng() * 10; d = 14 + rng() * 5; apt = true; }
        if (dist.style === 'marina' && e.tag === 'promenade') { w = 22 + rng() * 14; d = 16 + rng() * 6; }
        if (s + w / 2 > L - 5) break;
        const P = plAt(pts, s + w / 2);
        const nx = -P.tz * side, nz = P.tx * side;
        const back = pass ? (dist.style === 'oldtown' ? 15.5 : 37) : 0;
        const off = h + 2 + C.set + back + d / 2;
        const poly = rectPoly(P.x + nx * off, P.z + nz * off, P.tx, P.tz, w, d);
        nTry++;
        let ok = rng() < C.prob;
        if (ok) ok = inMap(poly) && dryPoly(poly) && !inNoBuild(poly) && roadClear(poly, 1.5) && !overlapsB(poly, C.gap) && railClear(poly);
        if (ok) {
          const hs = poly.map(p => heightAt(p[0], p[1]));
          if (Math.max(...hs) - Math.min(...hs) > (dist.style === 'hills' ? 7 : 4)) ok = false;
        }
        if (ok) { addB(poly, attrsFor(dist.style, poly, rng, apt, e)); s += w + C.gap; }
        else s += 3;
      }
    }
  }
  log(`בניינים: ${buildings.length} (מכולות ${nCont}, ניסיונות ${nTry})`);
  // שיוך לבלוק
  const blg = new Grid(100); blocks.forEach((b, i) => { const bb = polyBBox(b.poly); blg.insert(i, bb[0], bb[1], bb[2], bb[3]); });
  const blArea = blocks.map(b => Math.abs(polyArea(b.poly)));
  for (const b of buildings) {
    const c = polyCentroid(b.poly); let best = null;
    for (const i of blg.query(c[0], c[1], c[0], c[1])) if (pointInPoly(c[0], c[1], blocks[i].poly) && (best === null || blArea[i] < blArea[best])) best = i;
    b.block = best;
  }

  // ---------- רכבת ----------
  const loop = railLoop.map(R1);
  const stations = RAIL_STATIONS.map(st => {
    let bi = 0, bd = Infinity; loop.forEach((p, i) => { const d = Math.hypot(p[0] - st.near[0], p[1] - st.near[1]); if (d < bd) { bd = d; bi = i; } });
    const p = loop[bi], q = loop[(bi + 1) % loop.length];
    return { id: st.id, name: st.name, x: p[0], z: p[1], heading: H(Math.atan2(q[1] - p[1], q[0] - p[0])), index: bi };
  });
  const rail = { elevated: true, deckHeight: 9, loop, stations };

  // ---------- אוטובוסים ----------
  const bus = { loops: busLoops(nodes, edges, rng) };

  // ---------- מסלולים ----------
  const paths = {
    planes: [
      { id: 'landing_east', kind: 'landing', pts: [[-3500, 480, 3600], [-1500, 260, 3600], [0, 120, 3600], [800, 25, 3600], [1000, 3, 3600], [1500, 3, 3600], [1900, 3, 3600]] },
      { id: 'takeoff_east', kind: 'takeoff', pts: [[1000, 3, 3600], [1700, 3, 3600], [2300, 35, 3600], [3000, 170, 3570], [4300, 420, 3420], [6500, 800, 3000]] },
      { id: 'taxi_gate', kind: 'taxi', pts: [[1900, 3, 3600], [2615, 3, 3600], [2615, 3, 3515], [1900, 3, 3515], [1900, 3, 3470]] },
      { id: 'city_circuit', kind: 'circuit', loop: true, pts: [[-1500, 600, 3600], [-1500, 650, -600], [4600, 700, -600], [4600, 700, 4600], [-1500, 600, 4600]] },
    ],
    ships: [
      { id: 'cargo_in', kind: 'cargo', pts: [[-3000, 2950], [-600, 2950], [700, 2900], [1000, 2900], [1150, 2850], [1155, 2700]] },
      { id: 'cargo_out', kind: 'cargo', pts: [[1155, 2700], [1150, 2850], [1000, 2930], [700, 2950], [-600, 3000], [-3000, 3050]] },
      { id: 'cruise_pass', kind: 'cruise', pts: [[-3500, -200], [-300, 1000], [-150, 2000], [-300, 3200], [-3500, 4500]] },
      { id: 'fishing', kind: 'fishing', pts: [[560, 1795], [480, 1700], [200, 1620], [-300, 1500], [-1200, 1300]] },
    ],
    ferry: [{ id: 'ferry_island', kind: 'ferry', loop: false, from: 'marina', to: 'island_harbor', pts: [[885, 1222], [790, 1265], [700, 1420], [610, 1600], [575, 1745], [556, 1795]] }],
  };

  // ---------- חניה ונקודת התחלה ----------
  const parked = [];
  for (const e of edges) {
    if (e.cls !== 'street' || e.bridge) continue;
    const dst = districtAt(...e.pts[Math.floor(e.pts.length / 2)]).style;
    const p = { downtown: 0.55, oldtown: 0.3, marina: 0.45, suburbs: 0.18, port_airport: 0.1 }[dst] || 0;
    if (!p) continue;
    const L = plLength(e.pts), h = halfW(e.cls);
    for (let s = 20; s < L - 20; s += 13) {
      for (const side of [1, -1]) {
        if (rng() > p) continue;
        const P = plAt(e.pts, s); const nx = -P.tz * side, nz = P.tx * side;
        const x = P.x + nx * (h - 1.3), z = P.z + nz * (h - 1.3);
        if (isWater(x, z)) continue;
        // נוסע ימינה: בצד הימני הכיוון הוא כיוון הקו, בצד השמאלי — הפוך
        const heading = side === 1 ? Math.atan2(P.tz, P.tx) : Math.atan2(-P.tz, -P.tx);
        parked.push({ x: r1(x), z: r1(z), heading: H(heading) });
      }
    }
  }
  for (const a of areas.filter(a => a.kind === 'parking')) {
    const [x0, z0, x1, z1] = polyBBox(a.poly);
    for (let z = z0 + 6; z < z1 - 4; z += 16) for (let x = x0 + 4; x < x1 - 3; x += 3) if (rng() < 0.55 && pointInPoly(x, z, a.poly)) parked.push({ x: r1(x), z: r1(z), heading: H(rng() < 0.5 ? Math.PI / 2 : -Math.PI / 2) });
  }
  const term = edges.find(e => e.name === 'דרך הטרמינל');
  const sp = nearestEdgePoint(1860, 3345, e => e === term);
  const player = { x: r1(sp.x), z: r1(sp.z + 2.6), heading: H(0), note: 'ליד הטרמינל — המשימה הראשונה' };

  // ---------- עצים, פנסים, שלטי חוצות ----------
  const props = makeProps({ edges, areas, rng, roadDist, buildings, bg, R });
  log(`עצים: ${props.trees.length}, פנסים: ${props.lamps.length}, שלטים: ${props.billboards.length}, רכבים חונים: ${parked.length}`);
  return { blocks, buildings, poi, rail, bus, paths, spawns: { player, parked }, props };
}

function attrsFor(style, poly, rng, apt, e) {
  const c = polyCentroid(poly);
  let floors, fh = 3.2, st = style, use = 'residential';
  switch (style) {
    case 'downtown': {
      const d = Math.hypot(c[0] - DT_CENTER[0], c[1] - DT_CENTER[1]);
      const k = Math.exp(-((d / 420) ** 2));
      floors = Math.round(5 + 34 * k * Math.pow(rng(), 0.8) + 4 * rng());
      if (k > 0.6 && rng() < 0.08) floors += 20;
      fh = 3.7; st = floors > 22 ? 'tower' : floors > 10 ? 'glass' : 'office'; use = floors > 10 ? 'office' : (rng() < 0.6 ? 'commercial' : 'office'); break;
    }
    case 'oldtown': floors = 2 + Math.floor(rng() * 3); st = 'stone'; use = rng() < 0.45 ? 'mixed' : 'residential'; break;
    case 'marina': floors = e.tag === 'promenade' ? 5 + Math.floor(rng() * 8) : 3 + Math.floor(rng() * 4); st = 'white'; use = e.tag === 'promenade' && rng() < 0.5 ? 'hotel' : (rng() < 0.3 ? 'mixed' : 'residential'); break;
    case 'suburbs': if (apt) { floors = 4 + Math.floor(rng() * 4); st = 'apartment'; use = rng() < 0.35 ? 'mixed' : 'residential'; } else { floors = 1 + (rng() < 0.6 ? 1 : 0); st = 'house'; } break;
    case 'hills': floors = 2; st = 'villa'; break;
    case 'port_airport': floors = 1; fh = 10 + rng() * 5; st = 'warehouse'; use = 'industrial'; break;
    case 'sports': floors = 2; fh = 5; st = 'hall'; use = 'commercial'; break;
    case 'island': floors = 1 + (rng() < 0.4 ? 1 : 0); st = 'fisher'; break;
    default: floors = 1 + (rng() < 0.3 ? 1 : 0); st = 'farm'; break;
  }
  const roof = st === 'house' || st === 'villa' || st === 'stone' || st === 'farm' || st === 'fisher' ? 2.2 : 0.8;
  const out = { h: r1(floors * fh + roof), floors, style: st, use };
  if (use === 'commercial' || use === 'mixed' || use === 'hotel') out.brand = null;
  return out;
}

// ---------- פאות הגרף המישורי ----------
function extractBlocks(nodes, edges) {
  const out = new Map(); // node -> [{ang, he}]
  const HE = [];
  const dirAng = (pts) => { let k = 1; while (k < pts.length - 1 && Math.hypot(pts[k][0] - pts[0][0], pts[k][1] - pts[0][1]) < 3) k++; return Math.atan2(pts[k][1] - pts[0][1], pts[k][0] - pts[0][0]); };
  for (const e of edges) {
    if (e.a === e.b) continue;
    const f = { from: e.a, to: e.b, pts: e.pts, e: e.id }, b = { from: e.b, to: e.a, pts: e.pts.slice().reverse(), e: e.id };
    f.twin = b; b.twin = f; HE.push(f, b);
    for (const h of [f, b]) { h.ang = dirAng(h.pts); if (!out.has(h.from)) out.set(h.from, []); out.get(h.from).push(h); }
  }
  for (const l of out.values()) { l.sort((a, b) => a.ang - b.ang); l.forEach((h, i) => h.idx = i); }
  const seen = new Set(), faces = [];
  for (const h0 of HE) {
    if (seen.has(h0)) continue;
    const poly = []; let h = h0, guard = 0;
    while (!seen.has(h) && guard++ < 5000) {
      seen.add(h);
      for (let i = 0; i < h.pts.length - 1; i++) poly.push(h.pts[i]);
      const l = out.get(h.to); const t = h.twin;
      h = l[(t.idx - 1 + l.length) % l.length];
    }
    if (h !== h0 || poly.length < 3) continue;
    const a = polyArea(poly);
    faces.push([a, poly]);
  }
  // הפאה החיצונית: השטח הגדול ביותר בסימן ההפוך
  const pos = faces.filter(f => f[0] > 0).length, neg = faces.length - pos;
  const sign = pos >= neg ? 1 : -1;
  return faces.filter(f => f[0] * sign > 400 && f[0] * sign < 700000).map(f => f[1]);
}

// ---------- קווי אוטובוס ----------
function busLoops(nodes, edges, rng) {
  const adj = nodes.map(() => []);
  const F = { highway: 1.05, avenue: 1, street: 1.3, lane: 3, dirt: 6 };
  for (const e of edges) { if (e.tag === 'racetrack') continue; const L = plLength(e.pts) * F[e.cls]; adj[e.a].push([e.b, L, e.id, 1]); adj[e.b].push([e.a, L, e.id, -1]); }
  const nearNode = (x, z) => { let b = null, bd = Infinity; for (const n of nodes) { if (adj[n.id].length < 2) continue; if (!adj[n.id].some(a => edges[a[2]].cls === 'avenue' || edges[a[2]].cls === 'street')) continue; const d = Math.hypot(n.x - x, n.z - z); if (d < bd) { bd = d; b = n.id; } } return b; };
  function path(s, t) {
    const dist = new Float64Array(nodes.length).fill(Infinity), prev = new Array(nodes.length);
    dist[s] = 0; const open = [[0, s]];
    while (open.length) {
      open.sort((a, b) => b[0] - a[0]); const [d, u] = open.pop();
      if (u === t) break; if (d > dist[u]) continue;
      for (const [v, w, eid, dir] of adj[u]) if (d + w < dist[v]) { dist[v] = d + w; prev[v] = [u, eid, dir]; open.push([d + w, v]); }
    }
    const seq = []; let c = t; while (c !== s) { const p = prev[c]; if (!p) return null; seq.push([p[1], p[2]]); c = p[0]; }
    return seq.reverse();
  }
  const LINES = [
    { id: 'bus_1', name: 'קו 1 — המרכז, השוק והטיילת', wp: [[1990, 1700], [1640, 1850], [1330, 1792], [1110, 1842], [905, 1650], [975, 1180], [1350, 1497], [1990, 1500]] },
    { id: 'bus_2', name: 'קו 2 — הגשר התלוי והטרמינל', wp: [[1985, 1300], [2050, 2250], [2170, 2950], [1900, 3345], [1400, 2802], [1500, 2405], [2015, 1850]] },
    { id: 'bus_3', name: 'קו 3 — הפרברים והיכל התערוכות', wp: [[2885, 1446], [2905, 1100], [3250, 1450], [3255, 1700], [3200, 2160], [3150, 2500], [3300, 3150], [2725, 2500], [2760, 2140], [2500, 1452]] },
  ];
  const out = [];
  for (const Ln of LINES) {
    const ws = Ln.wp.map(p => nearNode(p[0], p[1]));
    const seq = [];
    for (let i = 0; i < ws.length; i++) { const p = path(ws[i], ws[(i + 1) % ws.length]); if (p) seq.push(...p); }
    // קו הנסיעה המלא
    const line = [];
    for (const [eid, dir] of seq) { const pts = dir > 0 ? edges[eid].pts : edges[eid].pts.slice().reverse(); for (const p of (line.length ? pts.slice(1) : pts)) line.push(p); }
    const stops = []; const L = plLength(line); let k = 1;
    for (let s = 150; s < L - 100; s += 430) {
      const P = plAt(line, s); const e = edges[seq[Math.min(seq.length - 1, stopEdge(seq, edges, s))][0]];
      const h = halfW(e.cls) + 1.5;
      stops.push({ id: `${Ln.id}_s${k}`, name: `תחנה ${k} — ${e.name}`, x: r1(P.x - P.tz * h), z: r1(P.z + P.tx * h), heading: H(Math.atan2(P.tz, P.tx)) });
      k++;
    }
    out.push({ id: Ln.id, name: Ln.name, edges: seq.map(s => s[0]), dirs: seq.map(s => s[1]), stops, length: Math.round(L) });
  }
  return out;
}
function stopEdge(seq, edges, s) { let acc = 0; for (let i = 0; i < seq.length; i++) { acc += plLength(edges[seq[i][0]].pts); if (acc >= s) return i; } return seq.length - 1; }

// ---------- עצים, פנסים, שלטים ----------
function makeProps({ edges, areas, rng, roadDist, buildings, bg }) {
  const trees = [], lamps = [], billboards = [];
  const tg = new Grid(20);
  const NOTREE = new Set(['runway', 'taxiway', 'apron', 'plaza', 'yard', 'sand', 'parking', 'site', 'pier', 'breakwater']);
  const nt = areas.filter(a => NOTREE.has(a.kind)); const ntg = new Grid(100); nt.forEach((a, i) => { const b = polyBBox(a.poly); ntg.insert(i, b[0], b[1], b[2], b[3]); });
  const inBuilding = (x, z, m = 1.5) => { for (const i of bg.query(x - m, z - m, x + m, z + m)) { const P = buildings[i].poly; if (pointInPoly(x, z, P)) return true; for (let k = 0; k < P.length; k++) { const a = P[k], b = P[(k + 1) % P.length]; if (segDist(x, z, a[0], a[1], b[0], b[1]) < m) return true; } } return false; };
  const okSpot = (x, z, rm = 1.5, sp = 4) => {
    if (x < 20 || z < 20 || x > 3980 || z > 3980) return false;
    if (isWater(x, z) || heightAt(x, z) < 0.4) return false;
    if (roadDist(x, z, 30).d < rm) return false;
    for (const i of ntg.query(x, z, x, z)) if (pointInPoly(x, z, nt[i].poly)) return false;
    if (inBuilding(x, z)) return false;
    for (const i of tg.query(x - sp, z - sp, x + sp, z + sp)) { const t = trees[i]; if (Math.hypot(t[0] - x, t[1] - z) < sp) return false; }
    return true;
  };
  const addT = (x, z, type) => { trees.push([r1(x), r1(z), type]); tg.insert(trees.length - 1, x, z, x, z); };
  // שדרות: דקלים בטיילת, עצי שדרה באבניו
  for (const e of edges) {
    if (e.bridge || e.cls === 'highway' || e.cls === 'dirt') continue;
    const prom = e.tag === 'promenade', av = e.cls === 'avenue' && e.tag !== 'racetrack';
    const dst = districtAt(...e.pts[0]).style;
    const street = e.cls === 'street' && (dst === 'suburbs' || dst === 'downtown' || dst === 'marina');
    if (!prom && !av && !street) continue;
    const step = prom ? 11 : av ? 17 : 24, L = plLength(e.pts), h = halfW(e.cls);
    for (let s = 10; s < L - 10; s += step) {
      const P = plAt(e.pts, s);
      for (const side of [1, -1]) {
        if (street && rng() < 0.45) continue;
        const off = h + (prom ? 2.5 : 2);
        const x = P.x - P.tz * side * off, z = P.z + P.tx * side * off;
        if (okSpot(x, z, 1.2, 6)) addT(x, z, prom ? 'palm' : dst === 'downtown' ? 'plane' : av ? (e.name === 'שדרות העצמאות' ? 'palm' : 'plane') : (rng() < 0.5 ? 'olive' : 'oak'));
      }
    }
  }
  // פארקים
  for (const a of areas.filter(a => a.kind === 'park' || a.kind === 'infield')) {
    const [x0, z0, x1, z1] = polyBBox(a.poly);
    const sp = a.kind === 'infield' ? 30 : 11;
    for (let z = z0; z < z1; z += sp) for (let x = x0; x < x1; x += sp) {
      const jx = x + (rng() - 0.5) * sp * 0.8, jz = z + (rng() - 0.5) * sp * 0.8;
      if (!pointInPoly(jx, jz, a.poly)) continue;
      if (noise2(jx / 90, jz / 90) < -0.35) continue; // קרחות דשא
      if (a.kind === 'infield' && rng() < 0.7) continue;
      if (okSpot(jx, jz, 3, 7)) addT(jx, jz, /river/.test(a.id) ? (rng() < 0.5 ? 'cypress' : 'plane') : ['oak', 'pine', 'olive', 'plane'][Math.floor(rng() * 4)]);
    }
  }
  // חורש בגבעות, בשטחים הכפריים ובאי; עצי חצר בפרברים
  for (let z = 30; z < 3970; z += 16) for (let x = 30; x < 3970; x += 16) {
    const jx = x + (rng() - 0.5) * 12, jz = z + (rng() - 0.5) * 12;
    const d = districtAt(jx, jz).style;
    const n = noise2(jx / 260 + 40, jz / 260 - 17);
    let p = 0, type = 'pine';
    if (d === 'hills') { p = n > -0.1 ? 0.55 : 0.12; type = rng() < 0.7 ? 'pine' : 'cypress'; }
    else if (d === 'rural') { p = n > 0.25 ? 0.5 : 0.04; type = n > 0.45 ? 'pine' : 'olive'; }
    else if (d === 'island') { p = 0.3; type = 'pine'; }
    else if (d === 'suburbs') { p = 0.16; type = rng() < 0.5 ? 'oak' : 'olive'; }
    else if (d === 'marina') { p = 0.1; type = 'palm'; }
    else if (d === 'sports') { p = 0.12; type = 'oak'; }
    else if (d === 'port_airport') { p = 0.03; type = 'olive'; }
    if (rng() < p && okSpot(jx, jz, 3, 6)) addT(jx, jz, type);
  }
  // פנסים
  for (const e of edges) {
    if (e.cls === 'dirt') continue;
    const dst = districtAt(...e.pts[0]).style;
    if ((e.cls === 'lane' && dst !== 'oldtown' && dst !== 'island') || (e.cls === 'street' && !['downtown', 'marina', 'oldtown', 'port_airport'].includes(dst) && e.tag !== 'serpentine')) {
      if (!(e.cls === 'street' && rng() < 0.5)) continue;
    }
    const step = e.cls === 'highway' ? 40 : e.tag === 'promenade' ? 24 : 32, L = plLength(e.pts), h = halfW(e.cls);
    let side = 1;
    for (let s = 8; s < L - 8; s += step) {
      const P = plAt(e.pts, s);
      const sides = e.cls === 'highway' || e.cls === 'avenue' || e.bridge ? [1, -1] : [side];
      for (const sd of sides) {
        const off = h + (e.bridge ? -0.6 : 1);
        const x = P.x - P.tz * sd * off, z = P.z + P.tx * sd * off;
        if (!e.bridge && (isWater(x, z))) continue;
        lamps.push([r1(x), r1(z), H(Math.atan2(-P.tx * sd, P.tz * sd))]); // הפנס פונה אל הכביש
      }
      side = -side;
    }
  }
  // שלטי חוצות: לאורך הטבעת (בצד החיצוני) ובאבניו
  for (const e of edges) {
    if (e.bridge || (e.cls !== 'highway' && e.cls !== 'avenue') || e.tag === 'racetrack') continue;
    const L = plLength(e.pts), h = halfW(e.cls), step = e.cls === 'highway' ? 220 : 300;
    for (let s = step / 2; s < L - 40; s += step) {
      const P = plAt(e.pts, s);
      for (const sd of [1, -1]) {
        const off = h + 9;
        const x = P.x - P.tz * sd * off, z = P.z + P.tx * sd * off;
        if (!okSpot(x, z, 5, 5)) continue;
        if (billboards.some(b => Math.hypot(b.x - x, b.z - z) < 160)) continue;
        // השלט פונה אל הכביש
        billboards.push({ id: 'bb' + billboards.length, x: r1(x), z: r1(z), heading: H(Math.atan2(-P.tx * sd, P.tz * sd)), size: e.cls === 'highway' ? 'large' : 'medium', brand: null });
        break;
      }
    }
  }
  return { trees, lamps, billboards };
}
