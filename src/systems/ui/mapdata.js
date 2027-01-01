// המפה של העיר בקנבס — נבנית פעם אחת מ-world.json (world.data()): שכבות Path2D בקואורדינטות העולם, מחולקות
// למשבצות של 250 מ' (כך שהמיני־מפה מציירת רק את מה שנראה), ומצוירות עם טרנספורמציה אחת (הזזה, סיבוב, קנה מידה).
// משמשת את המיני־מפה, המפה המלאה והמפה בטלפון. הצבעים — אסימוני העיצוב ‎--ui-map-*‎ מ-ui.css.

import { heightAt } from '../../shared/terrain.js';
import { railKind } from '../../shared/rail.js';
import { palmDist } from '../../shared/palm.js';
import { MAP8 } from '../../shared/north8.js';
import { CRUISE_QUAY as CQ } from '../port/routes.js';

export const CELL = 250;
const SIZE = 4000;
const N = Math.ceil(SIZE / CELL);
const ROAD_ORDER = ['dirt', 'lane', 'street', 'avenue', 'highway'];
const DEFAULT_CLASSES = { highway: { width: 22 }, avenue: { width: 16 }, street: { width: 11 }, lane: { width: 7 }, dirt: { width: 6 } };

// סוג מקום → אייקון וצבע (אסימון) במפה. מקומות סודיים (האונייה הטבועה) — לא מסומנים.
export const POI_STYLE = {
  air_center: { icon: 'plane', tone: 'gold' }, // טורבו אוויר (r5-air-shop)
  garage_turbo: { icon: 'wrench', tone: 'gold', big: true },
  player_home: { icon: 'home', tone: 'green', big: true }, // בית השחקן — "הבית שלי" (r3-home8; נוסף מ-home אחרי שהמפה נבנית)
  neighbor_home: { icon: 'key', tone: 'sand' }, // בית השכן — הבית של יוסף (r3-home8: כבר לא "הבית שלי")
  air_cargo: { icon: 'crane', tone: 'teal', big: true, short: 'מטען' },  air_maint: { icon: 'wrench', tone: 'teal', big: true, short: 'תחזוקה' }, air_park: { icon: 'plane', tone: 'steel', big: true }, air_park_view: { icon: 'eye', tone: 'green' }, // אזור התובלה וחניון המטוסים (189)
  truck_depot: { icon: 'crane', tone: 'orange' }, bus_depot: { icon: 'car', tone: 'gold' }, bus_platforms: { icon: 'car', tone: 'blue' }, // r9-depots
  air_p1: { icon: 'car', tone: 'blue', short: 'P1' }, air_p2: { icon: 'car', tone: 'green', short: 'P2' }, air_p3: { icon: 'car', tone: 'blue', short: 'P3' }, air_p4: { icon: 'car', tone: 'orange', short: 'P4' }, air_p5: { icon: 'car', tone: 'pink', short: 'P5' }, air_staff: { icon: 'car', tone: 'steel' }, air_buses: { icon: 'car', tone: 'gold' }, air_platforms: { icon: 'car', tone: 'teal' }, air_rent: { icon: 'key', tone: 'orange' }, // החניונים של שדה התעופה (r10-landside)
  mega_motors: { icon: 'garage', tone: 'steel' },
  car_dealer: { icon: 'car', tone: 'orange', big: true }, // סוכנות הרכב (r7-dealer): כאן קונים רכבים
  turbo_branch: { icon: 'wrench', tone: 'gold' }, // הסניף של טורבו (growth, שלב 3)
  sky_tower: { icon: 'skytower', tone: 'gold', big: true }, // מגדל הרקיע ואגם המזרקות (r3-skytower)
  market_shul: { icon: 'shul', tone: 'sand' }, old_shul: { icon: 'shul', tone: 'sand' }, new_shul: { icon: 'shul', tone: 'sand' }, yeshiva: { icon: 'shul', tone: 'gold' }, // בתי הכנסת בשכונות והישיבה (r8-shuls)
  great_synagogue: { icon: 'shul', tone: 'gold', big: true }, // בית הכנסת הגדול (r4-synagogue)
  twin_towers: { icon: 'skytower', tone: 'steel' }, science_museum: { icon: 'civic', tone: 'blue' }, beach_wheel: { icon: 'ferris', tone: 'gold' }, funpark: { icon: 'ferris', tone: 'red', big: true }, // פארק הטיילת (r8-park)
  sail_hotel: { icon: 'anchor', tone: 'teal' }, // בנייני הציון (r3-skytower)
  radio_station: { icon: 'mic', tone: 'orange' },
  city_square: { icon: 'civic', tone: 'sand' },
  city_hall: { icon: 'civic', tone: 'sand' },
  archive: { icon: 'book', tone: 'sand' },
  hospital: { icon: 'cross', tone: 'red', key: true },
  police_hq: { icon: 'badge', tone: 'blue', key: true },
  fire_station: { icon: 'fire', tone: 'orange' },
  mall: { icon: 'shop', tone: 'pink' },
  old_town_market: { icon: 'shop', tone: 'orange' },
  promenade: { icon: 'palm', tone: 'green' },
  beach: { icon: 'palm', tone: 'sand' },
  marina: { icon: 'anchor', tone: 'teal' },
  cruise_terminal: { icon: 'anchor', tone: 'blue' },
  boat_shop: { icon: 'anchor', tone: 'gold', short: 'סירות' }, // r5-boats
  port_gate: { icon: 'crane', tone: 'steel' }, import_lot: { icon: 'car', tone: 'blue' }, import_vans: { icon: 'car', tone: 'blue' }, import_trucks: { icon: 'crane', tone: 'orange' }, import_buses: { icon: 'car', tone: 'gold' }, // מגרש היבוא (r9-import)
  port_containers: { icon: 'crane', tone: 'steel' },
  airport_terminal: { icon: 'plane', tone: 'blue' },
  airport_runway: { icon: 'plane', tone: 'steel' },
  stadium: { icon: 'expo', tone: 'green' }, // היכל התערוכות (המזהה ישן)
  racetrack: { icon: 'flag', tone: 'red' },
  hills_lookout: { icon: 'eye', tone: 'green' },
  island_harbor: { icon: 'anchor', tone: 'teal' },
  // אי הדקל (r4-island)
  palm_island: { icon: 'palm', tone: 'green', big: true }, palm_marina: { icon: 'anchor', tone: 'teal' }, palm_hotel: { icon: 'home', tone: 'sand' },
  bay_light: { icon: 'lighthouse', tone: 'orange' }, red_bridge: { icon: null, tone: 'orange', label: true },
  ferry_city: { icon: 'anchor', tone: 'blue', short: 'מעבורת' }, ferry_island: { icon: 'anchor', tone: 'blue', short: 'מעבורת' }, // המעבורת לאי (r5-port)
  lighthouse: { icon: 'lighthouse', tone: 'gold' },
  cablecar_top: { icon: 'cablecar', tone: 'teal', big: true, short: 'רכבל' }, // הרכבל מההר לעיר (r3-cablecar)
  fortress: { icon: 'fortress', tone: 'sand', big: true, short: 'מבצר' }, // r4-fortress
  turbo_farm: { icon: 'flower', tone: 'green', big: true, short: 'חווה' }, // r5-farm
  north_lake: { icon: 'fish', tone: 'blue', big: true, short: 'אגם' }, north_village: { icon: 'home', tone: 'orange', big: true, short: 'כפר' }, north_lookout: { icon: 'eye', tone: 'green', big: true, short: 'מצפה' }, north_rally: { icon: 'flag', tone: 'red', big: true, short: 'ראלי' }, // r8-north
  turbo_safari: { icon: 'paw', tone: 'orange', big: true, short: 'ספארי' }, // r8-safari
  fortress_top: { icon: 'fortress', tone: 'sand' },
  clock_tower: { icon: 'clocktower', tone: 'sand', big: true, short: 'שעון' }, // r4-fortress
  cablecar_bottom: { icon: 'cablecar', tone: 'teal', big: true, short: 'רכבל' },
};
const HIDDEN_POI = new Set(['shipwreck_site', 'hills_road_top', 'ring_road_north', 'ring_road_south']);

const cellKey = (i, j) => i * 64 + j;
const cellOf = (v) => Math.max(0, Math.min(N - 1, Math.floor(v / CELL)));

function ringPath(p, pts) {
  if (!pts || pts.length < 2) return;
  p.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) p.lineTo(pts[i][0], pts[i][1]);
  p.closePath();
}
// מצולע או רשימת מצולעים
function polyPath(p, poly) {
  if (!poly || !poly.length) return;
  if (Array.isArray(poly[0][0])) for (const r of poly) ringPath(p, r);
  else ringPath(p, poly);
}
function linePath(p, pts) {
  p.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) p.lineTo(pts[i][0], pts[i][1]);
}
function inPoly(x, z, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i][0], zi = poly[i][1], xj = poly[j][0], zj = poly[j][1];
    if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi + 1e-12) + xi) inside = !inside;
  }
  return inside;
}
const polyArea = (p) => { let a = 0; if (!Array.isArray(p[0][0])) for (let i = 0; i < p.length; i++) { const q = p[i], r = p[(i + 1) % p.length]; a += q[0] * r[1] - r[0] * q[1]; } return a / 2; };
const bboxOf = (pts) => {
  let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity;
  for (const q of pts) { if (q[0] < a) a = q[0]; if (q[0] > c) c = q[0]; if (q[1] < b) b = q[1]; if (q[1] > d) d = q[1]; }
  return [a, b, c, d];
};

/** בונה את המפה מ-world.json. בלי נתונים — מפה ריקה (רק ים במערב), שעדיין עובדת. */
export function buildMap(world) {
  const t0 = performance.now();
  const M = {
    ok: !!world,
    cells: new Map(),
    classes: (world && world.roads && world.roads.classes) || DEFAULT_CLASSES,
    sea: new Path2D(), river: new Path2D(), island: new Path2D(), coast: null,
    districts: [], areas: {}, rail: new Path2D(), railGround: new Path2D(), freight: new Path2D(), railStations: [], pois: [], edges: [], nodes: [], cable: null,
    segCells: new Map(),
    bounds: [0, 0, SIZE, SIZE], // גבולות המפה: העיר, ועוד מה שכבישים חדשים מוסיפים מחוץ לה (r8-map)
  };
  const cell = (i, j) => {
    const k = cellKey(i, j);
    let c = M.cells.get(k);
    if (!c) { c = { bld: new Path2D(), nb: 0, roads: {}, bridges: new Path2D() }; M.cells.set(k, c); }
    return c;
  };
  if (!world) {
    ringPath(M.sea, [[-4000, -4000], [300, -4000], [300, 8000], [-4000, 8000]]);
    return M;
  }
  const w = world.water || {};
  polyPath(M.sea, w.sea);
  polyPath(M.river, w.river);
  polyPath(M.river, w.north); // אגם הצפון (r8-north)
  if (w.north8) { M.w8 = new Path2D(); polyPath(M.w8, w.north8); }
  polyPath(M.island, w.island);
  if (Array.isArray(w.palm)) { M.palm = new Path2D(); for (const p of w.palm) ringPath(M.palm, p); } // אי הדקל (r4-island) — איחוד, nonzero

  // הרובעים: נתיב, וגם נקודה לתווית (ממוצע הדגימות ששייכות לרובע, ואז הדגימה הקרובה לממוצע)
  const ds = world.districts || [];
  const samples = ds.map(() => []);
  for (const d of ds) for (const q of d.poly ? (Array.isArray(d.poly[0][0]) ? d.poly.flat() : d.poly) : []) { const b = M.bounds; if (q[0] < b[0]) b[0] = q[0]; if (q[1] < b[1]) b[1] = q[1]; if (q[0] > b[2]) b[2] = q[0]; if (q[1] > b[3]) b[3] = q[1]; }
  const B0 = M.bounds.slice();
  for (let x = B0[0] + 40; x < B0[2]; x += 80) for (let z = B0[1] + 40; z < B0[3]; z += 80) {
    if (w.sea && Array.isArray(w.sea[0]) && !Array.isArray(w.sea[0][0]) && inPoly(x, z, w.sea) && !(w.island && inPoly(x, z, w.island)) && !(w.palm && palmDist(x, z) > 0)) continue;
    for (let i = 0; i < ds.length; i++) if (ds[i].poly && inPoly(x, z, ds[i].poly)) { samples[i].push([x, z]); break; }
  }
  ds.forEach((d, i) => {
    const p = new Path2D();
    polyPath(p, d.poly);
    let lx = 2000, lz = 2000;
    const s = samples[i];
    if (s.length) {
      let ax = 0, az = 0;
      for (const q of s) { ax += q[0]; az += q[1]; }
      ax /= s.length; az /= s.length;
      let best = s[0], bd = Infinity;
      for (const q of s) { const dd = (q[0] - ax) ** 2 + (q[1] - az) ** 2; if (dd < bd) { bd = dd; best = q; } }
      lx = best[0]; lz = best[1];
    }
    M.districts.push({ id: d.id, name: d.name, style: d.style, path: p, lx, lz, n: s.length, fill: d.style === 'rural' && !!d.poly && Math.abs(polyArea(d.poly)) > SIZE * SIZE * 0.9 });
  });

  for (const a of world.areas || []) {
    const k = a.kind === 'dealer' ? 'parking' : a.kind === 'shul' ? 'plaza' : a.kind || 'site';
    if (!M.areas[k]) M.areas[k] = new Path2D();
    polyPath(M.areas[k], a.poly);
  }

  if ((world.poi || []).some((p) => p.id === 'cruise_terminal')) polyPath(M.areas.pier || (M.areas.pier = new Path2D()), [[CQ.face, CQ.z0], [CQ.x1, CQ.z0], [CQ.x1, CQ.plaza.z0], [CQ.plaza.x1, CQ.plaza.z0], [CQ.plaza.x1, CQ.plaza.z1], [CQ.x1, CQ.plaza.z1], [CQ.x1, CQ.z1], [CQ.face, CQ.z1]]); // רציף הנוסעים

  for (const b of world.buildings || []) {
    if (!b.poly || b.poly.length < 3) continue;
    let cx = 0, cz = 0;
    for (const q of b.poly) { cx += q[0]; cz += q[1]; }
    cx /= b.poly.length; cz /= b.poly.length;
    const c = cell(cellOf(cx), cellOf(cz));
    ringPath(c.bld, b.poly);
    c.nb++;
  }

  const roads = world.roads || {};
  M.nodes = roads.nodes || [];
  M.edges = roads.edges || [];
  for (const e of M.edges) {
    if (!e.pts || e.pts.length < 2) continue;
    const [x0, z0, x1, z1] = bboxOf(e.pts), Bn = M.bounds;
    if (x0 - 40 < Bn[0]) Bn[0] = x0 - 40; if (z0 - 40 < Bn[1]) Bn[1] = z0 - 40; if (x1 + 40 > Bn[2]) Bn[2] = x1 + 40; if (z1 + 40 > Bn[3]) Bn[3] = z1 + 40;
    if (e.story) { if (e.name) linePath(M.story || (M.story = new Path2D()), e.pts); continue; } // הדרך לכפר הנשר: במפה רק אחרי m37 (r8-ch8)
    for (let i = cellOf(x0); i <= cellOf(x1); i++) for (let j = cellOf(z0); j <= cellOf(z1); j++) {
      const c = cell(i, j);
      const cls = e.cls || 'street';
      if (!c.roads[cls]) c.roads[cls] = new Path2D();
      linePath(c.roads[cls], e.pts);
      if (e.bridge) linePath(c.bridges, e.pts);
    }
    if ((e.north && e.cls === 'lane') || (world.north && e.name === 'דרך החורש' && e.cls === 'lane')) linePath(M.north || (M.north = new Path2D()), e.pts);
    // קטעים לחיפוש "הכביש הקרוב" (GPS)
    for (let s = 0; s < e.pts.length - 1; s++) {
      const a = e.pts[s], b = e.pts[s + 1];
      const k = cellKey(cellOf((a[0] + b[0]) / 2), cellOf((a[1] + b[1]) / 2));
      let arr = M.segCells.get(k);
      if (!arr) { arr = []; M.segCells.set(k, arr); }
      arr.push(e.id, s);
    }
  }
  if (world.rail && world.rail.loop && world.rail.loop.length > 2) {
    ringPath(M.rail, world.rail.loop);
    // (r3-rail) הקטעים שעל הקרקע/הסוללה — קו מלא (השאר: גשר, מקווקו); נקודת היעד של תחנה — הכניסה מהמדרכה
    const L = world.rail.loop, Y = world.rail.y;
    if (Array.isArray(Y) && Y.length === L.length) {
      let open = false;
      for (let i = 0; i <= L.length; i++) {
        const a = L[i % L.length];
        const g = railKind(Y[i % L.length], heightAt(a[0], a[1])) !== 'v';
        if (g) { if (!open) { M.railGround.moveTo(a[0], a[1]); open = true; } else M.railGround.lineTo(a[0], a[1]); }
        else open = false;
      }
    }
    // רכבת המשא (נמל ↔ שדה התעופה) — קו מלא דק
    const F = world.rail.freight;
    if (F && Array.isArray(F.pts) && F.pts.length > 1) { M.freight.moveTo(F.pts[0][0], F.pts[0][1]); for (let i = 1; i < F.pts.length; i++) M.freight.lineTo(F.pts[i][0], F.pts[i][1]); }
    M.railStations = (world.rail.stations || []).map((s) => {
      const e = s.exit || null, w = e && e.walk;
      return { id: s.id, name: s.name, x: s.x, z: s.z, gx: w ? w[0] : e ? e.x : s.x, gz: w ? w[1] : e ? e.z : s.z };
    });
  }
  if (world.cablecar && world.cablecar.line && world.cablecar.line.length > 1) { M.cable = new Path2D(); linePath(M.cable, world.cablecar.line); } // קו הרכבל (r3-cablecar)
  for (const p of world.poi || []) {
    if (HIDDEN_POI.has(p.id) || p.kind === 'water') continue;
    let st = POI_STYLE[p.id];
    if (!st && /^gas_station/.test(p.id)) st = { icon: 'fuel', tone: 'gold' };
    if (!st && p.kind === 'bridge') st = { icon: null, tone: 'steel', label: true };
    if (!st) st = { icon: 'pin', tone: 'steel' };
    M.pois.push({ id: p.id, name: p.name, x: p.x, z: p.z, ...st });
  }
  M.pois.push({ id: 'control_tower', name: 'מגדל הפיקוח', x: 2250, z: 3394, icon: 'eye', tone: 'teal', big: true, short: 'מגדל' }); // missions/jobs/careers/tower.js
  M.pois.push({ id: 'license_center', name: 'מרכז הרישוי', x: 2522.5, z: 2776, icon: 'card', tone: 'gold' }); // r5c-d: missions/licenses/center_plan.js
  M.buildMs = Math.round(performance.now() - t0);
  return M;
}

/** הכביש הקרוב לנקודה: {edge, seg, t, x, z, d} או null */
export function nearestRoad(M, x, z, maxD = 400) {
  let best = null;
  const ci = cellOf(x), cj = cellOf(z);
  for (let r = 0; r <= 2; r++) {
    for (let i = ci - r; i <= ci + r; i++) for (let j = cj - r; j <= cj + r; j++) {
      if (Math.max(Math.abs(i - ci), Math.abs(j - cj)) !== r) continue;
      const arr = M.segCells.get(cellKey(i, j));
      if (!arr) continue;
      for (let k = 0; k < arr.length; k += 2) {
        const e = M.edges[arr[k]], s = arr[k + 1];
        const a = e.pts[s], b = e.pts[s + 1];
        const dx = b[0] - a[0], dz = b[1] - a[1];
        const L = dx * dx + dz * dz || 1;
        let t = ((x - a[0]) * dx + (z - a[1]) * dz) / L;
        t = t < 0 ? 0 : t > 1 ? 1 : t;
        const px = a[0] + dx * t, pz = a[1] + dz * t;
        const d = Math.hypot(x - px, z - pz);
        if (!best || d < best.d) best = { edge: e, seg: s, t, x: px, z: pz, d };
      }
    }
    if (best && best.d < r * CELL) break;
  }
  return best && best.d <= maxD ? best : null;
}

/** המצלמה של המפה: {x, z, s (פיקסלים למטר), rot, cx, cy, w, h} */
export function toScreen(cam, x, z) {
  const dx = (x - cam.x) * cam.s, dz = (z - cam.z) * cam.s;
  const c = Math.cos(cam.rot || 0), s = Math.sin(cam.rot || 0);
  return [cam.cx + dx * c - dz * s, cam.cy + dx * s + dz * c];
}
export function toWorld(cam, sx, sy) {
  const dx = sx - cam.cx, dy = sy - cam.cy;
  const c = Math.cos(-(cam.rot || 0)), s = Math.sin(-(cam.rot || 0));
  return [cam.x + (dx * c - dy * s) / cam.s, cam.z + (dx * s + dy * c) / cam.s];
}

/**
 * מצייר את בסיס המפה (בלי סמנים ותוויות): קרקע, רובעים, ים ונהר, האי, שטחים, בניינים, כבישים, מסילה.
 * pal — הצבעים (אסימונים). opts: {detail: 0..1, casing: bool, dpr}
 */
// r6-cpu: אותו ציור בשלבים (מחולל) — המיני־מפה מציירת את הבסיס בקנבס אחורי כמה שכבות בכל פריים, ומחליפה בסוף
// (קודם: הכול בפריים אחד — קפיצה של כמה מ"ש בכל ציור מחדש). drawBase — כל השלבים ברצף, כמו קודם.
export function drawBase(g, M, cam, pal, opts = {}) {
  const it = drawBaseSteps(g, M, cam, pal, opts);
  while (!it.next().done) { /* */ }
}
// הצבעים של המפה הצבעונית לציור הווקטורי (לפני שהמשבצות מוכנות) ולמקרא: יום, ולילה לקווים בלבד
export const COLOR_PAL = {
  land: '#a3c862', island: '#b9c26c', sea: '#1c5ea4', shallow: '#5fd0cc', river: '#36a09a', bld: '#d9b08c', bldEdge: '#b98f6e', casing: '#e9dfca', bridge: '#ffffff', rail: '#8a7862',
  r_highway: '#5b5f6a', r_avenue: '#676b75', r_street: '#72767f', r_lane: '#7f838b', r_dirt: '#c9a877', gps: '#1565ff', gpsMission: '#ff6a00', halo: 'rgba(255,255,255,.95)',
  d_downtown: '#e0d6c0', d_oldtown: '#e2d2b0', d_marina: '#e3d8c0', d_port_airport: '#cfc07c', d_sports: '#a3c862', d_hills: '#d3bd76', d_suburbs: '#a3c862', d_island: '#bcc46e',
  a_park: '#8cc452', a_plaza: '#ecdcb6', a_sand: '#f3e0ae', a_airfield: '#97cb5a', a_runway: '#5c606a', a_taxiway: '#7b8089', a_apron: '#c5c9cc', a_yard: '#c3beb2', a_site: '#dfd8c8', a_infield: '#8cc452', a_parking: '#878b93', a_pier: '#cfa371', a_breakwater: '#b5ad9c',
};
export const COLOR_NIGHT = { land: '#1c2b3c', sea: '#0d2350', shallow: '#1a4a78', river: '#123c58', gps: '#4db4ff', gpsMission: '#ffb02e', halo: 'rgba(4,10,30,.92)', rail: '#8d9ac0', casing: '#3b3a4c', bld: '#33415f', bldEdge: '#46557a', r_highway: '#b58a5c', r_avenue: '#a17f5e', r_street: '#84705e', r_lane: '#6d6158', r_dirt: '#5e5448',
  d_downtown: '#2a3350', d_oldtown: '#2e3148', d_marina: '#2b344c', d_port_airport: '#2a3140', d_sports: '#1f3340', d_hills: '#2d3340', d_suburbs: '#1f3340', d_island: '#263a44', island: '#263a44',
  a_park: '#1e4038', a_plaza: '#46455a', a_sand: '#494658', a_airfield: '#1f3a40', a_runway: '#33384c', a_taxiway: '#3a4056', a_apron: '#454b62', a_yard: '#3e4358', a_site: '#3e4358', a_infield: '#1e4038', a_parking: '#383e54', a_pier: '#4a4650', a_breakwater: '#444a5c' };
const CHUNK = 10; // משבצות בין עצירה לעצירה (כבישים, בניינים)
// הדרך לכפר הנשר מעל המשבצות הצבעוניות, רק אחרי m37 (r8-ch8)
function storyOver(g, M, cam, pal, opts) {
  if (!MAP8.open || !M.story || opts.roads === false) return; const dpr = opts.dpr || 1;
  g.save(); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.translate(cam.cx, cam.cy); g.rotate(cam.rot || 0); g.scale(cam.s, cam.s); g.translate(-cam.x, -cam.z);
  if (M.w8) { g.fillStyle = opts.tiles.night ? '#1c55a0' : '#2b97c4'; g.fill(M.w8); } g.lineCap = g.lineJoin = 'round'; g.strokeStyle = pal.r_dirt || pal.r_lane || pal.r_street; g.lineWidth = Math.max(2 / cam.s, 7); g.stroke(M.story); g.restore();
}
// r8-map: opts.tiles — המפה הצבעונית: הבסיס ממשבצות מוכנות (map/tiles.js). עד שהן מוכנות — הציור הווקטורי, בצבעי COLOR_PAL
export function* drawBaseSteps(g, M, cam, pal, opts = {}) {
  cam.miss = 0;
  if (opts.tiles && opts.tiles.usable) { yield* opts.tiles.paintSteps(g, cam, opts.dpr || 1, opts); storyOver(g, M, cam, pal, opts); return; }
  if (opts.tiles) cam.miss = 1;
  const dpr = opts.dpr || 1;
  const s = cam.s;
  g.save();
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.fillStyle = pal.land;
  g.fillRect(0, 0, cam.w, cam.h);
  g.translate(cam.cx, cam.cy);
  g.rotate(cam.rot || 0);
  g.scale(s, s);
  g.translate(-cam.x, -cam.z);
  const px = 1 / s; // פיקסל אחד ביחידות העולם

  for (const d of M.districts) {
    if (d.style === 'island' || d.style === 'rural') continue;
    const tint = pal['d_' + d.style];
    if (!tint) continue;
    g.fillStyle = tint;
    g.fill(d.path, 'evenodd');
    yield; // r3-perf3: שלב לכל רובע (מילוי מצולע של כל העיר — עד כמה מ"ש בקנבס בתוכנה)
  }
  // ים: גוף, ואז קו חוף בהיר (רדוד) — r3-perf3: כל מילוי/קו גדול בשלב משלו (קודם — שלב אחד של 4–7 מ"ש)
  g.fillStyle = pal.sea;
  g.fill(M.sea, 'evenodd');
  yield;
  g.lineJoin = 'round';
  g.lineCap = 'round';
  g.strokeStyle = pal.shallow;
  g.lineWidth = Math.max(10, 3 * px);
  g.stroke(M.sea);
  yield;
  g.fillStyle = pal.island;
  g.fill(M.island);
  const isl = M.districts.find((d) => d.style === 'island');
  if (isl && pal.d_island) { g.fillStyle = pal.d_island; g.fill(M.island); }
  if (M.palm) { g.fillStyle = pal.shallow; g.strokeStyle = pal.shallow; g.lineWidth = Math.max(14, 3 * px); g.stroke(M.palm); g.fillStyle = pal.d_island || pal.island; g.fill(M.palm); }
  g.fillStyle = pal.river;
  g.fill(M.river);
  yield;

  let na = 0;
  for (const [k, p] of Object.entries(M.areas)) {
    const col = pal['a_' + k];
    if (!col) continue;
    g.fillStyle = col;
    g.fill(p);
    if (++na % 3 === 0) yield;
  }
  yield;

  // המשבצות שנראות
  const R = Math.hypot(cam.w, cam.h) / 2 / s + CELL;
  const i0 = cellOf(cam.x - R), i1 = cellOf(cam.x + R), j0 = cellOf(cam.z - R), j1 = cellOf(cam.z + R);
  const vis = [];
  for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) { const c = M.cells.get(cellKey(i, j)); if (c) vis.push(c); }

  if (s > 0.16 && opts.buildings !== false) {
    g.fillStyle = pal.bld;
    let nb = 0;
    for (const c of vis) if (c.nb) { g.fill(c.bld); if (++nb % CHUNK === 0) yield; }
    if (s > 0.7) {
      g.strokeStyle = pal.bldEdge;
      g.lineWidth = px;
      for (const c of vis) if (c.nb) g.stroke(c.bld);
    }
  }
  yield;

  const minW = { dirt: 1.1, lane: 1.1, street: 1.4, avenue: 2, highway: 2.8 };
  const widthOf = (cls) => Math.max(((M.classes[cls] && M.classes[cls].width) || 8) * (opts.roadScale || 0.85), (minW[cls] || 1.2) * px);
  const ROADS = opts.roads === false ? [] : ROAD_ORDER; // ‎roads: false — מפת הים (carnav.js)
  if (opts.casing !== false) {
    for (const cls of ROADS) {
      if (s < 0.12 && (cls === 'lane' || cls === 'dirt')) continue;
      g.strokeStyle = pal.casing;
      g.lineWidth = widthOf(cls) + 2.2 * px;
      let nc = 0;
      for (const c of vis) if (c.roads[cls]) { g.stroke(c.roads[cls]); if (++nc % CHUNK === 0) yield; }
      yield;
    }
  }
  for (const cls of ROADS) {
    if (s < 0.12 && (cls === 'lane' || cls === 'dirt')) continue;
    g.strokeStyle = pal['r_' + cls] || pal.r_street;
    g.lineWidth = widthOf(cls);
    let nr = 0;
    for (const c of vis) if (c.roads[cls]) { g.stroke(c.roads[cls]); if (++nr % CHUNK === 0) yield; }
    yield;
  }
  if (s < 0.12 && M.north && opts.roads !== false) { g.strokeStyle = pal.r_lane || pal.r_street; g.lineWidth = 1.5 * px; g.stroke(M.north); } // הדרך לצפון — גם כשרואים את כל המפה (r8-north)
  if (MAP8.open && M.story && opts.roads !== false) { if (M.w8) { g.fillStyle = pal.river; g.fill(M.w8); } g.strokeStyle = pal.r_dirt || pal.r_lane || pal.r_street; g.lineWidth = Math.max(1.5 * px, widthOf('dirt')); g.stroke(M.story); }
  // גשרים — קו בהיר באמצע
  g.strokeStyle = pal.bridge;
  g.lineWidth = Math.max(2 * px, 4);
  for (const c of vis) g.stroke(c.bridges);

  // קו הרכבל (r3-cablecar): קו רציף בצבע הרכבל עם נקודות בעמודים
  if (M.cable) {
    g.strokeStyle = pal.cable || '#0e8f86';
    g.lineWidth = Math.max(1.8 * px, 3.2);
    g.lineJoin = 'round';
    g.stroke(M.cable);
  }
  // המסילה המוגבהת
  g.strokeStyle = pal.rail;
  g.lineWidth = Math.max(1.6 * px, 3);
  g.setLineDash([Math.max(6 * px, 14), Math.max(4 * px, 9)]);
  g.stroke(M.rail);
  g.setLineDash([]);
  // (r3-rail) על הקרקע — קו מלא; התחנות — ריבוע קטן (בכל המפות: מיני־מפה, טלפון, מפה מלאה)
  g.lineWidth = Math.max(2 * px, 3.6);
  g.stroke(M.railGround);
  g.lineWidth = Math.max(1.4 * px, 2.4);
  g.stroke(M.freight);
  if (s > 0.08) {
    const r = Math.max(3.2 * px, 5.5);
    for (const st of M.railStations) {
      g.fillStyle = pal.rail; g.fillRect(st.x - r, st.z - r, 2 * r, 2 * r);
      g.fillStyle = pal.land; g.fillRect(st.x - r * 0.45, st.z - r * 0.45, r * 0.9, r * 0.9);
    }
  }
  g.restore();
}

/** מסלול (GPS) על המפה: קו עם הילה */
export function drawRoute(g, cam, pts, color, opts = {}) {
  if (!pts || pts.length < 2) return;
  const dpr = opts.dpr || 1;
  g.save();
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.translate(cam.cx, cam.cy);
  g.rotate(cam.rot || 0);
  g.scale(cam.s, cam.s);
  g.translate(-cam.x, -cam.z);
  const p = new Path2D();
  linePath(p, pts);
  const px = 1 / cam.s;
  g.lineJoin = 'round';
  g.lineCap = 'round';
  g.strokeStyle = opts.halo || 'rgba(0,0,0,.55)';
  g.lineWidth = (opts.width || 5) * px + 3 * px;
  g.stroke(p);
  g.strokeStyle = color;
  g.lineWidth = (opts.width || 5) * px;
  g.stroke(p);
  if (opts.dash) {
    g.strokeStyle = 'rgba(255,255,255,.75)';
    g.lineWidth = 1.4 * px;
    g.setLineDash([6 * px, 10 * px]);
    g.lineDashOffset = -(opts.dashOffset || 0) * px;
    g.stroke(p);
  }
  g.restore();
}
