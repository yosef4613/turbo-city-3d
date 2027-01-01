// העיר מלמעלה, מצוירת (r8-map): משבצת אחת של המפה הצבעונית בקנבס, מנתוני world.data() ומהגגות שהעיר בנתה בפועל
// (city.roofLooks). רץ ב-Worker (worker.js). הסדר: קרקע ומים (ground.js) ← שטחים ← מדרכות וכבישים ← מסילה וגשרים ←
// צללים ← עצים ובניינים מצפון לדרום ← בנייני ציון ← כבלים ← לילה.
// הכול במטרים של העולם; הגובה מצויר כהיסט צפונה (lift), כך שרואים את הגג וקצת מהקיר הדרומי — כמו מאווירון.
// מה שנוסף ל-world.json (כבישים, בניינים, שטחים, עצים, מקומות) מופיע לבד: אין כאן רשימה של מקומות, חוץ מהדמויות ב-minis.js.
import { CARGO as AIR_CARGO, PARK, PARK_STANDS, GA_APRON } from '../../../shared/airfield_ext.js';
import { createGround } from './ground.js';
import { mapTrees } from './outskirts.js';
import { extras } from './extras.js';
import { createKit, css, mixc, rgbOf, TAU } from './kit.js';
import { MINIS, drawSprite } from './minis.js';
import { planParks } from '../../../shared/parks.js';
import { palmPlan, palmXZ } from '../../../shared/palm.js';
import { heightAt } from '../../../shared/terrain.js';
import { railKind } from '../../../shared/rail.js';
import * as farm from '../../../shared/farm.js';
import { TB } from '../../../shared/bigbridges.js';

const hash = (n) => { const x = Math.sin(n * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); };
// כמה הגג זז צפונה: גבוה — פחות לכל מטר, כדי שמגדל לא יכסה רחובות שלמים
export const lift = (h) => (h <= 0 ? h * 0.4 : h < 24 ? h * 0.42 : h < 120 ? 10.1 + (h - 24) * 0.2 : 29.3 + (h - 120) * 0.17);
const SHX = 0.62, SHZ = 0.36; // כיוון הצל (דרום־מזרח)

const STYLE = { // כשאין מידע מהעיר: [צבע קיר, צבע גג, סוג]
  house: ['#efe6d2', '#c0603f', 'hip'], villa: ['#f6f2ea', '#c0603f', 'hip'], stone: ['#dcc08e', '#c0643f', 'hip'], fisher: ['#f4f1ea', '#c98355', 'hip'], farm: ['#a0522d', '#9e4430', 'gable'],
  apartment: ['#eadfc8', '#d5cfc4', 'flat'], white: ['#f4f1ea', '#dfdad0', 'flat'], office: ['#cfcbc4', '#c9c5bc', 'flat'], glass: ['#4a86c2', '#bcc6cf', 'flat'], tower: ['#4681bd', '#c2ccd5', 'flat'],
  warehouse: ['#a9b1b7', '#a9b4bb', 'low'], hall: ['#8fa3b0', '#a7b6c0', 'low'], hangar: ['#b4bdc3', '#c3cbd0', 'arch'], shed: ['#a9b1b7', '#9aa6ad', 'low'],
};
const MARK = { // בנייני ציון בלי דמות משלהם: [קיר, גג, תוספת]
  showroom: ['#7fb2d0', '#e6ecef', 'gear'], radio: ['#d8d3ca', '#c9c5bc', 'mast'], civic: ['#ead9b4', '#e9dcc0', 'court'], hospital: ['#f4f6f7', '#e8ecee', 'star'], firehouse: ['#c23a2c', '#e6e2da', 'gear'],
  mall: ['#efe7da', '#e8e2d6', 'atrium'], marina: ['#f4f1ea', '#3c7fa8', 'plain'], terminal: ['#8fc0da', '#eef2f4', 'waves'], stadium: ['#dfe5e8', '#eff3f5', 'expo'], control_tower: ['#e4e8ea', '#4f6f86', 'control'],
  gas: ['#f3f3f0', '#f2b92c', 'gas'], souk: ['#e6cd9c', '#efdcb4', 'plain'], skylobby: ['#9cc4dc', '#eaf1f5', 'plain'], dealer: ['#8fbcd8', '#eef1f3', 'gear'],
};
const PODIUM = '#d9d3c6';
const BOXES = ['#d13f36', '#3a8bdc', '#2a9b7e', '#ee7a26', '#b9bfc5', '#f7bd15', '#8a2b38', '#34b0c2', '#5a6067', '#efe6d0', '#4a7c9c'];
const TREE = { palm: ['#4f9d3a', '#7cc450', 3.4], plane: ['#5c9a3c', '#83bb52', 4.6], oak: ['#4a8436', '#6fa84a', 4.4], olive: ['#7f9a62', '#a3b883', 3.2], pine: ['#3f7a42', '#5b9a56', 3.8], cypress: ['#386b39', '#4f8a4a', 2.1] };
const ROAD = { dirt: ['#c9a877', '#b18f60', 1], lane: ['#7f838b', '#e6dcc6', 3.4], street: ['#72767f', '#e9dfca', 5], avenue: ['#676b75', '#ece3cf', 6], highway: ['#5b5f6a', '#cfc7b2', 5] };
const ORDER = ['dirt', 'lane', 'street', 'avenue', 'highway'];

const boxOf = (p, m = 0) => { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (const q of p) { if (q[0] < a) a = q[0]; if (q[0] > c) c = q[0]; if (q[1] < b) b = q[1]; if (q[1] > d) d = q[1]; } return [a - m, b - m, c + m, d + m]; };
const hit = (b, q) => b[2] >= q[0] && b[0] <= q[2] && b[3] >= q[1] && b[1] <= q[3];
const area = (p) => { let a = 0; for (let i = 0; i < p.length; i++) { const q = p[i], r = p[(i + 1) % p.length]; a += q[0] * r[1] - r[0] * q[1]; } return a / 2; };
const path = (g, p, close = true) => { g.moveTo(p[0][0], p[0][1]); for (let i = 1; i < p.length; i++) g.lineTo(p[i][0], p[i][1]); if (close) g.closePath(); };
const offset = (p, d) => p.map((q, i) => { const a = p[Math.max(0, i - 1)], b = p[Math.min(p.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [q[0] - ((b[1] - a[1]) / l) * d, q[1] + ((b[0] - a[0]) / l) * d]; });

export function* createPainter(world, looks, makeCanvas, region = [-1024, -1024, 5120, 5120], bounds = [0, 0, 4000, 4000]) {
  const trees = mapTrees(world), ground = yield* createGround(world, makeCanvas, region, bounds, trees);
  const parks = (() => { try { return planParks(world); } catch (e) { return { parks: [], prom: [] }; } })();
  yield;
  // ---- הכנה: תיבות, מיון ומצב ----
  const styleDeck = (b) => MINI_AT.some((m) => b.style === m[0] && Math.hypot(b.cx - m[1], b.cz - m[2]) < 40);
  const poi = new Map((world.poi || []).map((p) => [p.id, p]));
  const minis = [];
  for (const [id, m] of Object.entries(MINIS)) {
    const p = poi.get(id);
    if (!p || m.only) continue;
    const at = m.at ? m.at() : [p.x, p.z];
    let [x, z] = at;
    const b = p.building != null && (world.buildings || [])[p.building];
    if (b && !m.at) { x = b.poly.reduce((s, q) => s + q[0], 0) / b.poly.length; z = b.poly.reduce((s, q) => s + q[1], 0) / b.poly.length; }
    if (id === 'player_home') continue;
    minis.push({ id, m, x, z, box: [x - m.r - 6, z - m.r - lift(m.h) - 6, x + m.r + 40, z + (m.south || m.r) + 8] });
  }
  const MINI_AT = [['garage', 1415, 2195], ['skytower', 2160, 1802], ['twin', 1650, 1316], ['dome', 2715, 1566], ['wheel', 880, 1452], ['lighthouse', 207, 2050]];
  const synAt = minis.find((m) => m.id === 'great_synagogue');
  const B = [];
  for (const b of world.buildings || []) {
    if (!b.poly || b.poly.length < 3) continue;
    const ring = area(b.poly) < 0 ? b.poly.slice().reverse() : b.poly;
    const r = { id: b.id, style: b.style, ring, h: Math.max(2.5, b.h || 4), poi: b.poi };
    r.cx = ring.reduce((s, q) => s + q[0], 0) / ring.length; r.cz = ring.reduce((s, q) => s + q[1], 0) / ring.length;
    if (styleDeck(r)) continue;
    if (synAt && Math.hypot(r.cx - synAt.x, r.cz - synAt.z) < 46) continue; // הבניין שמצויר כדמות
    const L = looks && looks.get ? looks.get(b.id) : null, S = STYLE[b.style] || STYLE.apartment;
    r.wall = L ? L.wall : S[0]; r.roof = L ? L.roof : S[1]; r.kind = L ? L.kind : S[2]; r.m = L ? L.m : null;
    if (L) r.h = Math.max(2.5, L.m[L.m.length - 1][1]);
    if (b.style === 'tower' || b.style === 'glass') r.roof = mixc(r.roof, r.wall, 0.16);
    const v = 0.96 + 0.08 * hash(b.id); r.wall = rgbOf(r.wall).map((q) => q * v);
    if (b.style === 'tower' || b.style === 'glass') r.glass = true;
    if (r.glass && r.wall[2] - r.wall[0] > 60) r.wall = mixc(r.wall, '#a9cbe6', 0.46); // זכוכית משקפת שמיים — בהירה מצבע החומר
    const bx = boxOf(ring), hh = lift(r.h) + 4;
    r.box = [bx[0] - 1, bx[1] - hh, bx[2] + Math.min(r.h, 24 + r.h * 0.18) * SHX + 1, bx[3] + Math.min(r.h, 24 + r.h * 0.18) * SHZ + 1];
    r.z = bx[3];
    B.push(r);
  }
  try { // וילות אי הדקל — לא ב-world.buildings (city/island בונה אותן מאותה תוכנית)
    if (world.water && world.water.palm) for (const v of palmPlan().lots) {
      const n = [-v.dir[1], v.dir[0]], ring = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, d]) => palmXZ(v.s + n[0] * a * v.w / 2 + v.dir[0] * d * v.d / 2, v.l + n[1] * a * v.w / 2 + v.dir[1] * d * v.d / 2));
      const rg = area(ring) < 0 ? ring.reverse() : ring, bx = boxOf(rg), cx = (bx[0] + bx[2]) / 2, cz = (bx[1] + bx[3]) / 2;
      B.push({ id: 90000 + v.id, style: 'villa', ring: rg, h: v.tip ? 9 : 7.5, cx, cz, wall: rgbOf(['#f8f4ec', '#f3e3c6', '#fbf8f1'][v.id % 3]), roof: ['#c65a3c', '#e8e2d6', '#d07a4c', '#b9523a', '#dfe6ea', '#cf6a45', '#c65a3c'][v.type], kind: v.type === 1 || v.type === 4 ? 'flat' : 'hip', box: [bx[0] - 1, bx[1] - 6, bx[2] + 6, bx[3] + 4], z: bx[3] });
    }
  } catch (e) { /* בלי וילות */ }
  B.sort((a, b) => a.z - b.z);
  const EXTRA = extras(world, poi, path);
  const T = [];
  for (const t of trees) if (!EXTRA.some((x) => x.clear && t[0] > x.clear[0] && t[0] < x.clear[2] && t[1] > x.clear[1] && t[1] < x.clear[3]) && !(poi.has('turbo_farm') && farm.inFarm(t[0], t[1], 2))) T.push([t[0], t[1], TREE[t[2]] ? t[2] : 'oak', 0.82 + 0.4 * hash(t[0] * 3.1 + t[1])]);
  try { if (world.water && world.water.palm) for (const t of palmPlan().trees) { const p = palmXZ(t[0], t[1]); T.push([p[0], p[1], 'palm', 1]); } } catch (e) { /* */ }
  for (const x of EXTRA) for (const t of x.trees || []) T.push([t[0], t[1], TREE[t[2]] ? t[2] : 'oak', t[3] || 1]);
  T.sort((a, b) => a[1] - b[1]);
  const lamps = ((world.props && world.props.lamps) || []).map((l) => [l[0], l[1]]);
  try { if (world.water && world.water.palm) for (const l of palmPlan().lamps) lamps.push(palmXZ(l[0], l[1])); } catch (e) { /* */ }
  const roads = world.roads || {}, cls = roads.classes || {}, nodes = roads.nodes || [], byNode = new Map(nodes.map((n) => [n.id, n]));
  const wOf = (e) => (cls[e.cls] && cls[e.cls].width) || 10;
  const E = (roads.edges || []).filter((e) => e.pts && e.pts.length > 1).map((e) => ({ e, w: wOf(e), cls: ROAD[e.cls] ? e.cls : 'street', box: boxOf(e.pts, 24) }));
  // הצמתים: רוחב הזרועות, ומעברי חציה
  const arms = new Map();
  for (const q of E) for (const [id, p, r] of [[q.e.a, q.e.pts[0], q.e.pts], [q.e.b, q.e.pts[q.e.pts.length - 1], q.e.pts.slice().reverse()]]) {
    let k = 1, d = 0; for (; k < r.length - 1 && d < 12; k++) d += Math.hypot(r[k][0] - r[k - 1][0], r[k][1] - r[k - 1][1]);
    const l = Math.hypot(r[k][0] - p[0], r[k][1] - p[1]) || 1;
    const a = arms.get(id) || []; a.push({ q, dx: (r[k][0] - p[0]) / l, dz: (r[k][1] - p[1]) / l }); arms.set(id, a);
  }
  const J = [];
  for (const [id, a] of arms) { const n = byNode.get(id); if (!n || a.length < 3 || n.kind === 'roundabout') continue; const w = Math.max(...a.map((s) => s.q.w)); J.push({ x: n.x, z: n.z, w, a, zebra: n.signal || a.filter((s) => s.q.cls !== 'lane').length > 2, dirt: a.every((s) => s.q.cls === 'dirt') }); }
  const AR = (world.areas || []).filter((a) => Array.isArray(a.poly) && a.poly.length > 2).map((a) => ({ a, box: boxOf(a.poly, 6) }));
  const rail = world.rail || {}, loop = rail.loop || [], elev = new Uint8Array(loop.length + 1);
  if (Array.isArray(rail.y)) loop.forEach((p, i) => { elev[i] = railKind(rail.y[i], heightAt(p[0], p[1])) === 'v' ? 1 : 0; });
  yield;

  // ================= הציור =================
  function areas(g, S, q) {
    const s = S.s, fill = (p, c) => { g.fillStyle = c; g.beginPath(); path(g, p); g.fill(); };
    const long = (p) => { const l1 = Math.hypot(p[1][0] - p[0][0], p[1][1] - p[0][1]), l2 = Math.hypot(p[2][0] - p[1][0], p[2][1] - p[1][1]); const [a, b, c, d] = l1 >= l2 ? [p[0], p[1], p[2], p[3]] : [p[1], p[2], p[3], p[0]]; return { a, b, c, d, L: Math.max(l1, l2), W: Math.min(l1, l2) }; };
    const lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
    const quad = (r, u0, u1, v0, v1) => { const P = (u, v) => lerp(lerp(r.a, r.b, u), lerp(r.d, r.c, u), v); return [P(u0, v0), P(u1, v0), P(u1, v1), P(u0, v1)]; };
    for (const { a, box } of AR) {
      if (!hit(box, q)) continue;
      const p = a.poly;
      if (a.kind === 'plaza') {
        fill(p, '#ecdcb6');
        if (s >= 1) { // ריצוף: ריבועים בשני גוונים
          g.save(); g.beginPath(); path(g, p); g.clip(); g.strokeStyle = 'rgba(190,160,105,.4)'; g.lineWidth = 0.7; g.beginPath();
          const [x0, z0, x1, z1] = box; for (let x = Math.ceil(x0 / 7) * 7; x < x1; x += 7) { g.moveTo(x, z0); g.lineTo(x, z1); } for (let z = Math.ceil(z0 / 7) * 7; z < z1; z += 7) { g.moveTo(x0, z); g.lineTo(x1, z); } g.stroke(); g.restore();
        }
        if (a.id === 'city_square') { const cx = (box[0] + box[2]) / 2, cz = (box[1] + box[3]) / 2; for (const [r, c] of [[11, '#d8c596'], [9, '#4cc4de'], [4.5, '#9ee6f2'], [2, '#ffffff']]) { g.fillStyle = c; g.beginPath(); g.arc(cx, cz, r, 0, TAU); g.fill(); } }
      } else if (a.kind === 'site') fill(p, '#dfd8c8');
      else if (a.kind === 'yard') { fill(p, '#c3beb2'); }
      else if (a.kind === 'dealer') fill(p, '#c9cdd1');
      else if (a.kind === 'apron') { fill(p, '#c5c9cc'); }
      else if (a.kind === 'taxiway') { fill(p, '#7b8089'); if (p.length === 4 && s >= 0.5) { const r = long(p); g.strokeStyle = '#f3c84a'; g.lineWidth = Math.max(1, 0.9 / s); g.beginPath(); path(g, quad(r, 0, 1, 0.5, 0.5).slice(0, 2), false); g.stroke(); } }
      else if (a.kind === 'runway') {
        fill(p, '#5c606a');
        if (p.length === 4) {
          const r = long(p), L = r.L, W = r.W, wh = '#f6f6f0';
          fill(quad(r, 0, 1, 0.03, 0.05), wh); fill(quad(r, 0, 1, 0.95, 0.97), wh);
          for (let m = 90; m < L - 90; m += 60) fill(quad(r, m / L, (m + 32) / L, 0.5 - 0.8 / W, 0.5 + 0.8 / W), wh);
          for (const e of [0, 1]) { const at = (m) => (e ? 1 - m / L : m / L); for (let k = 0; k < 8; k++) { const v = 0.1 + k * 0.1 + (k > 3 ? 0.06 : 0); fill(quad(r, at(8), at(38), v, v + 0.055), wh); } for (const m of [120, 170, 220]) for (const v of [0.24, 0.66]) fill(quad(r, at(m), at(m + 22), v, v + 0.1), wh); }
        }
      } else if (a.kind === 'parking') {
        fill(p, '#878b93');
        if (p.length === 4 && s >= 0.5) { const r = long(p), rows = Math.max(1, Math.floor(r.W / 17)); g.strokeStyle = 'rgba(255,255,255,.75)'; g.lineWidth = 0.35; g.beginPath(); for (let k = 0; k < rows; k++) for (let m = 4; m < r.L - 4; m += 2.8) { const w = quad(r, m / r.L, m / r.L, (k + 0.18) / rows, (k + 0.82) / rows); path(g, [w[0], w[3]], false); } g.stroke(); cars(g, S, r, rows, quad); }
      } else if (a.kind === 'pier') {
        g.fillStyle = 'rgba(8,40,70,.35)'; g.beginPath(); path(g, p.map((v) => [v[0] + 3, v[1] + 3])); g.fill();
        const port = box[0] > 1000 && box[1] > 2200; fill(p, port ? '#c9c5b9' : '#cfa371');
        if (s >= 1 && !port) { const r = long(p); g.strokeStyle = 'rgba(120,78,40,.45)'; g.lineWidth = 0.3; g.beginPath(); for (let m = 2; m < r.L; m += 2) { const w = quad(r, m / r.L, m / r.L, 0, 1); path(g, [w[0], w[3]], false); } g.stroke(); }
      } else if (a.kind === 'breakwater') { fill(p, '#b5ad9c'); const [x0, z0, x1, z1] = box; g.save(); g.beginPath(); path(g, p); g.clip(); if (s >= 0.5) for (let x = x0; x < x1; x += 4) for (let z = z0; z < z1; z += 4) { const k = hash(x * 7 + z * 13); g.fillStyle = k > 0.5 ? '#cdc6b5' : '#948b7b'; g.beginPath(); g.arc(x + k * 3, z + k * 2, 1.5 + k, 0, TAU); g.fill(); } g.restore(); }
    }
  }
  const CAR = ['#e8463c', '#f4f4f2', '#2f7fd1', '#22262c', '#f2b92c', '#9aa3ab', '#3aa57c', '#ffffff'];
  function cars(g, S, r, rows, quad) {
    if (S.s < 1) return;
    for (let k = 0; k < rows; k++) for (let m = 5.4, i = 0; m < r.L - 6; m += 2.8, i++) for (const side of [0, 1]) { const h = hash(k * 97 + i * 13 + side * 7); if (h > 0.45) continue; const v0 = (k + (side ? 0.54 : 0.2)) / rows, w = quad(r, (m - 0.9) / r.L, (m + 0.9) / r.L, v0, v0 + 0.26 / rows); g.fillStyle = CAR[Math.floor(h * 17) % 8]; g.beginPath(); path(g, w); g.fill(); }
  }
  // אזור התובלה וחניון המטוסים (189): הריצוף מצויר ישר מ-shared/airfield_ext.js — לא מ-world.areas (שם הוא היה נצבע גם בקרקע של העולם)
  const AIR = (world.poi || []).some((p) => p.id === AIR_CARGO.id);
  function airfieldBits(g, S, q) {
    if (!AIR || !hit([AIR_CARGO.yard.x0 - 100, AIR_CARGO.yard.z0 - 20, 2660, PARK.box.z1 + 20], q)) return;
    const box = (x0, z0, x1, z1, c) => { g.fillStyle = c; g.fillRect(x0, z0, x1 - x0, z1 - z0); }, apron = '#c5c9cc', taxi = '#7b8089', Y = AIR_CARGO.yard, H = AIR_CARGO.hall, B = PARK.box, hw = PARK.w / 2, rs = 3600;
    box(1140, 3428, 1400, 3511, apron); box(1400, H.z1, 1481, 3511, apron); box(GA_APRON.x0, GA_APRON.z0, 1140, GA_APRON.z1, apron);
    for (const x of [PARK.westX, PARK.eastX]) box(x - hw, rs, x + hw, PARK.lane + hw, taxi);
    box(PARK.westX - hw, PARK.lane - hw, PARK.eastX + hw, PARK.lane + hw, taxi); box(B.x0, B.z0, B.x1, B.z1, apron); box(B.x0, PARK.lane - hw, B.x1, PARK.lane + hw, '#a9adb3');
    box(Y.x0, Y.z0, Y.x1, AIR_CARGO.drive[0][1] + 63, '#b9b3a6'); box(AIR_CARGO.lane.x0, AIR_CARGO.lane.z - AIR_CARGO.lane.hw, AIR_CARGO.lane.x1, AIR_CARGO.lane.z + AIR_CARGO.lane.hw, '#8a8f97');
    box(H.x0, H.z0 - 9, H.x1, H.z0, '#9ba0a6'); // רחבת הרציפים של מסוף המטען
    if (S.s < 0.5) return;
    const C = ['#c0392b', '#2471a3', '#1e8449', '#d68910', '#7d3c98', '#566573'];
    Y.rows.forEach((z, k) => Y.slots.forEach((x, i) => box(x - 5.5, z - 1.2, x + 5.5, z + 1.2, C[(i * 5 + k * 7) % 6])));
    g.strokeStyle = '#f3c84a'; g.lineWidth = Math.max(0.8, 0.8 / S.s); g.beginPath();
    for (const x of [PARK.westX, PARK.eastX]) path(g, [[x, rs], [x, PARK.lane]], false);
    path(g, [[PARK.westX, PARK.lane], [PARK.eastX, PARK.lane]], false);
    for (const s of PARK_STANDS) { const c = Math.cos(s.h); path(g, [[s.x, PARK.lane - c * (hw + 1)], [s.x, s.zNose + c * 8]], false); }
    g.stroke();
  }
  function parkBits(g, S, q) {
    for (const p of [...parks.parks, ...parks.prom]) {
      const b = p.box ? [p.box[0], p.box[2], p.box[1], p.box[3]] : boxOf(p.poly, 20);
      if (!p.box && !hit(b, q)) continue;
      const col = p.surf === 'dirt' ? '#dcbf8c' : '#f0e2bd';
      g.lineJoin = g.lineCap = 'round'; g.strokeStyle = col;
      for (const w of p.paths || [p]) { const pts = w.pts || w; if (!Array.isArray(pts) || pts.length < 2) continue; g.lineWidth = Math.max(w.w || 3, 1.3 / S.s); g.beginPath(); path(g, pts, false); g.stroke(); }
      if (p.plaza) { g.fillStyle = col; g.beginPath(); g.arc(p.plaza.x, p.plaza.z, p.plaza.r, 0, TAU); g.fill(); if (p.plaza.fountain) for (const [r, c] of [[6, '#cdb98a'], [5, '#4cc4de'], [2, '#dff8fc']]) { g.fillStyle = c; g.beginPath(); g.arc(p.plaza.x, p.plaza.z, r, 0, TAU); g.fill(); } }
      if (p.lake && p.lake.ring) { lake(g, p.lake.ring); }
      if (p.play) { g.fillStyle = '#e9a65a'; g.beginPath(); g.arc(p.play.x, p.play.z, p.play.r, 0, TAU); g.fill(); for (let i = 0; i < 5; i++) { g.fillStyle = ['#e5483d', '#2f9fd8', '#f2c12c', '#3bb273', '#9a63c9'][i]; const a = i * 1.26; g.fillRect(p.play.x + Math.cos(a) * 6 - 1.6, p.play.z + Math.sin(a) * 6 - 1.6, 3.2, 3.2); } }
      if (S.s >= 1) for (const f of p.beds || []) { const x = f.x ?? f[0], z = f.z ?? f[1]; if (!Number.isFinite(x)) continue; for (let i = 0; i < 6; i++) { g.fillStyle = ['#ef5b6e', '#ffd23f', '#ffffff', '#c878d8'][i % 4]; g.beginPath(); g.arc(x + Math.cos(i) * 1.4, z + Math.sin(i) * 1.4, 0.7, 0, TAU); g.fill(); } }
    }
    for (const r of LAKES) if (hit(boxOf(r, 20), q)) lake(g, r);
  }
  function lake(g, r) {
    g.lineJoin = 'round'; g.beginPath(); path(g, r); g.strokeStyle = '#efe0b2'; g.lineWidth = 3.4; g.stroke(); g.fillStyle = '#37b3cf'; g.fill();
    const b = boxOf(r), w = Math.min(b[2] - b[0], b[3] - b[1]);
    g.save(); g.clip(); if (w > 90) { g.fillStyle = '#1f7fb0'; g.fill(); for (const [k, c] of [[0.5, '#2690bb'], [0.32, '#2fa3c6'], [0.16, '#45bfd2']]) { g.strokeStyle = c; g.lineWidth = w * k; g.stroke(); } } g.strokeStyle = 'rgba(190,245,240,.85)'; g.lineWidth = 3; g.stroke(); g.restore();
  }
  // כל גוף מים ב-world.water שאינו הים, הנהר או האיים: lakes, וגם מה שאזור חדש מוסיף (למשל water.north)
  const LAKES = [];
  for (const [k, v] of Object.entries(world.water || {})) {
    if (['sea', 'river', 'island', 'palm'].includes(k) || !Array.isArray(v) || !v.length) continue;
    const isRing = (r) => Array.isArray(r) && r.length > 2 && Array.isArray(r[0]) && typeof r[0][0] === 'number';
    for (const r of isRing(v) ? [v] : v) { const p = isRing(r) ? r : r && (r.poly || r.ring) ? r.poly || r.ring : Array.isArray(r) && isRing(r[0]) ? r[0] : null; if (p) LAKES.push(p); }
  }
  // חוות טורבו — החלקות והדרכים של shared/farm.js, בצבע הגידול
  const CROP = { wheat: ['#ecc552', '#d6a93a'], tomato: ['#5b9d3e', '#e0463a'], sunflower: ['#6ba03c', '#ffcf25'], cucumber: ['#4c9a44', '#8fc96a'], pepper: ['#4f9d45', '#ee8a2c'], strawberry: ['#58a548', '#e84a5c'], corn: ['#79b13f', '#e9d04c'], veg: ['#62a845', '#a6d86a'], melon: ['#86b84a', '#e6e08a'], onion: ['#9cc070', '#efe4ee'], potato: ['#8a6a44', '#6fa045'] };
  function farmBits(g, S, q) {
    const R = (u0, v0, u1, v1) => [farm.farmW(u0, v0), farm.farmW(u1, v0), farm.farmW(u1, v1), farm.farmW(u0, v1)], b = farm.BOUNDS;
    if (!poi.has('turbo_farm') || !hit(boxOf(R(b.u0, b.v0, b.u1, b.v1), 20), q)) return;
    const fill = (p, c) => { g.fillStyle = c; g.beginPath(); path(g, p); g.fill(); };
    fill(R(b.u0, b.v0, b.u1, b.v1), '#a9cd66');
    const y = farm.YARD; fill(R(y.u0, y.v0, y.u1, y.v1), '#dcc69a');
    g.strokeStyle = '#d8b98a'; g.lineCap = 'butt'; for (const t of farm.TRACKS) { g.lineWidth = t.w; g.beginPath(); path(g, t.pts.map((p) => farm.farmW(p[0], p[1])), false); g.stroke(); }
    for (const p of farm.PLOTS) {
      if (p.gh) continue;
      const [c0, c1] = CROP[p.def] || CROP.veg; fill(R(p.u0, p.v0, p.u1, p.v1), '#96693f');
      g.lineWidth = 1.7; g.strokeStyle = c0; g.beginPath(); for (let v = p.v0 + 1.6; v < p.v1; v += 2.6) path(g, [farm.farmW(p.u0 + 0.8, v), farm.farmW(p.u1 - 0.8, v)], false); g.stroke();
      g.strokeStyle = c1; g.lineWidth = 0.9; g.setLineDash([1.1, 1.9]); g.stroke(); g.setLineDash([]);
    }
    const o = farm.ORCHARD; for (let i = 0; i < o.cols; i++) for (let j = 0; j < o.rows; j++) { const p = farm.farmW(o.u0 + 5 + (i * (o.u1 - o.u0 - 10)) / (o.cols - 1), o.v0 + 5 + (j * (o.v1 - o.v0 - 10)) / (o.rows - 1)); g.fillStyle = 'rgba(40,60,20,.3)'; g.beginPath(); g.arc(p[0] + 1.4, p[1] + 1, 3.4, 0, TAU); g.fill(); g.fillStyle = '#4f9a3c'; g.beginPath(); g.arc(p[0], p[1], 3.3, 0, TAU); g.fill(); g.fillStyle = '#e5483d'; for (let k = 0; k < 4; k++) g.fillRect(p[0] + Math.cos(k * 1.7) * 1.8, p[1] + Math.sin(k * 1.7) * 1.8, 0.9, 0.9); }
    const d = farm.PADDOCK; g.strokeStyle = '#f3ead6'; g.lineWidth = 0.7; g.beginPath(); path(g, R(d.u0, d.v0, d.u1, d.v1)); g.stroke();
    const K = kit(g, S), a = -farm.farmRotY;
    for (const [k, e] of Object.entries(farm.BUILD)) {
      const p = farm.farmW(e.u, e.v);
      if (e.r) { if (k === 'windmill') continue; K.cyl(p[0], p[1], e.r, e.r, 0, e.h, k === 'silo' ? '#cdd4d8' : '#b9c3c9', '#eef2f4', 10); continue; }
      const gh = k.startsWith('gh'), red = k === 'barn';
      K.box(p[0], p[1], e.w, e.d, 0, e.h, gh ? '#d2ecef' : red ? '#b8402f' : '#efe2c6', null, a);
      if (e.w >= e.d) K.roof(p[0], p[1], e.w + 1, e.d + 1, e.h, e.top - e.h, gh ? '#c5ecec' : red ? '#8c3a2b' : '#c0603f', a, true); else K.roof(p[0], p[1], e.d + 1, e.w + 1, e.h, e.top - e.h, gh ? '#c5ecec' : red ? '#8c3a2b' : '#c0603f', a + Math.PI / 2, true);
    }
    K.flush(S.night2);
  }

  function roadsPass(g, S, q, bridges) {
    const s = S.s, px = 1 / s, L = E.filter((r) => !!r.e.bridge === bridges && hit(r.box, q));
    const wd = (r) => Math.max(r.w, { dirt: 1.2, lane: 1.3, street: 1.7, avenue: 2.6, highway: 3.6 }[r.cls] * px);
    const stroke = (r, w, c, dx = 0, dz = 0) => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); path(g, dx || dz ? r.e.pts.map((p) => [p[0] + dx, p[1] + dz]) : r.e.pts, false); g.stroke(); };
    g.lineJoin = 'round'; g.setLineDash([]);
    if (bridges) { g.lineCap = 'butt'; for (const r of L) stroke(r, r.w + 5, 'rgba(6,34,62,.34)', 7, 8); for (const r of L) { stroke(r, wd(r) + Math.max(4.6, 2.4 * px), r.e.bridgeType === 'golden' ? '#d8452e' : '#f4efe4'); } } else {
      g.lineCap = 'round';
      for (const c of ORDER) for (const r of L) if (r.cls === c) stroke(r, wd(r) + Math.max(ROAD[c][2], (c === 'dirt' ? 0.5 : 1.8) * px), ROAD[c][1]);
      for (const n of nodes) if (n.kind === 'roundabout' && n.r && n.x > q[0] - 60 && n.x < q[2] + 60 && n.z > q[1] - 60 && n.z < q[3] + 60) { g.fillStyle = ROAD.street[1]; g.beginPath(); g.arc(n.x, n.z, n.r + 11, 0, TAU); g.fill(); }
    }
    for (const c of ORDER) for (const r of L) if (r.cls === c) stroke(r, wd(r), ROAD[c][0]);
    if (!bridges) for (const n of nodes) if (n.kind === 'roundabout' && n.r && n.x > q[0] - 60 && n.x < q[2] + 60 && n.z > q[1] - 60 && n.z < q[3] + 60) {
      g.fillStyle = ROAD.street[0]; g.beginPath(); g.arc(n.x, n.z, n.r + 8, 0, TAU); g.fill();
      g.fillStyle = '#efe6d2'; g.beginPath(); g.arc(n.x, n.z, n.r + 0.8, 0, TAU); g.fill(); g.fillStyle = '#8fca55'; g.beginPath(); g.arc(n.x, n.z, Math.max(1, n.r - 0.6), 0, TAU); g.fill();
      g.fillStyle = '#f2647a'; g.beginPath(); g.arc(n.x, n.z, Math.max(0.6, n.r * 0.4), 0, TAU); g.fill();
    }
    // הקו באמצע: בזום רחוק — רק בכביש הטבעת ובשדרות; מקרוב — קווי הפרדה, נתיבים ומעברי חציה
    g.lineCap = 'butt';
    if (s < 1) { for (const r of L) if (r.cls === 'highway') stroke(r, Math.max(2.4, (s < 0.4 ? 1.7 : 1.3) * px), '#ffcf4d'); else if (r.cls === 'avenue' && s >= 0.25) stroke(r, Math.max(1, 0.8 * px), '#f2ecdc'); return; }
    for (const r of L) {
      if (r.cls === 'dirt' || r.cls === 'lane') continue;
      const lw = r.w / ((r.e.lanesF || 1) + (r.e.lanesB || 1));
      if (r.cls === 'street') { g.setLineDash([3.4, 4]); stroke(r, 0.42, '#fbf8ee'); g.setLineDash([]); continue; }
      const mid = ((r.e.lanesB || 0) - (r.e.lanesF || 0)) * lw / 2, line = (d, w, c, dash) => { g.setLineDash(dash || []); g.strokeStyle = c; g.lineWidth = w; g.beginPath(); path(g, offset(r.e.pts, d), false); g.stroke(); };
      if (r.cls === 'avenue') { line(mid, 1.7, '#8cc452'); line(mid + 1, 0.25, '#fbf8ee'); line(mid - 1, 0.25, '#fbf8ee'); } else { line(mid + 0.4, 0.35, '#ffd45a'); line(mid - 0.4, 0.35, '#ffd45a'); }
      for (let k = 1; k < (r.e.lanesF || 1); k++) line(mid + k * lw, 0.3, '#fbf8ee', [3.5, 5]);
      for (let k = 1; k < (r.e.lanesB || 1); k++) line(mid - k * lw, 0.3, '#fbf8ee', [3.5, 5]);
      for (const d of [r.w / 2 - 0.8, -r.w / 2 + 0.8]) line(d, 0.28, 'rgba(255,255,255,.75)');
      g.setLineDash([]);
    }
    if (bridges) return;
    for (const j of J) {
      if (j.dirt || j.x < q[0] - 30 || j.x > q[2] + 30 || j.z < q[1] - 30 || j.z > q[3] + 30) continue;
      g.fillStyle = ROAD[j.a.some((a) => a.q.cls === 'avenue' || a.q.cls === 'highway') ? 'avenue' : 'street'][0];
      g.beginPath(); g.arc(j.x, j.z, j.w * 0.53, 0, TAU); g.fill();
      if (!j.zebra) continue;
      for (const a of j.a) {
        if (a.q.cls === 'highway' || a.q.cls === 'dirt') continue;
        let o = 0; for (const b of j.a) if (b !== a) { const c = Math.abs(a.dx * b.dz - a.dz * b.dx); if (c > 0.4) o = Math.max(o, b.q.w / 2 / c); }
        const d = Math.min(20, Math.max(6, o + 2.2)), w = a.q.w - 1.2, n = Math.max(3, Math.round(w / 1.5));
        g.strokeStyle = ROAD[a.q.cls][0]; g.lineWidth = a.q.w - 0.4; g.beginPath(); g.moveTo(j.x + a.dx * (d - 0.6), j.z + a.dz * (d - 0.6)); g.lineTo(j.x + a.dx * (d + 4.4), j.z + a.dz * (d + 4.4)); g.stroke();
        g.strokeStyle = '#fdfbf4'; g.lineWidth = 0.75; g.beginPath();
        for (let k = 0; k < n; k++) { const t = -w / 2 + ((k + 0.5) * w) / n, x = j.x - a.dz * t, z = j.z + a.dx * t; g.moveTo(x + a.dx * d, z + a.dz * d); g.lineTo(x + a.dx * (d + 3.2), z + a.dz * (d + 3.2)); }
        g.stroke();
      }
    }
  }

  function railPass(g, S, q, up) {
    const s = S.s, px = 1 / s, seg = [];
    let cur = null;
    for (let i = 0; i < loop.length; i++) { const a = loop[i], b = loop[(i + 1) % loop.length]; if (!!elev[i] !== up || !hit([Math.min(a[0], b[0]) - 9, Math.min(a[1], b[1]) - 9, Math.max(a[0], b[0]) + 9, Math.max(a[1], b[1]) + 9], q)) { cur = null; continue; } if (!cur) seg.push((cur = [a])); cur.push(b); }
    const F = !up && rail.freight && Array.isArray(rail.freight.pts) ? [rail.freight.pts.map((p) => [p[0], p[1]])] : [];
    const st = (list, w, c, dash, dx = 0, dz = 0) => { g.strokeStyle = S.night2 && c[0] === '#' ? nightC(c) : c; g.lineWidth = w; g.setLineDash(dash || []); g.beginPath(); for (const p of list) path(g, dx ? p.map((v) => [v[0] + dx, v[1] + dz]) : p, false); g.stroke(); g.setLineDash([]); };
    g.lineJoin = 'round'; g.lineCap = 'butt';
    if (up) st(seg, 8, 'rgba(20,30,40,.28)', null, 6, 5);
    if (up) st(seg, Math.max(8, 3 * px), '#d9d4c8'); else { st(seg, Math.max(7.6, 2.8 * px), '#b9a98f'); st(F, Math.max(4.6, 2.2 * px), '#b9a98f'); }
    st(seg, Math.max(5.6, 2 * px), '#7d6c58', s >= 0.5 ? [Math.max(0.8, 1.1 * px), Math.max(1.4, 1.6 * px)] : null); st(F, Math.max(3, 1.2 * px), '#7d6c58', s >= 0.5 ? [Math.max(0.8, 1.1 * px), Math.max(1.4, 1.6 * px)] : null);
    if (s >= 1) for (const p of seg) for (const d of [-2.2, -0.9, 0.9, 2.2]) { g.strokeStyle = '#dfe4e8'; g.lineWidth = 0.32; g.beginPath(); path(g, offset(p, d), false); g.stroke(); }
    if (!up) for (const t of rail.stations || []) if (hit([t.x - 60, t.z - 60, t.x + 60, t.z + 60], q)) { const h = t.heading || 0, a = h - Math.PI / 2, K = kit(g, S); for (const d of [-7.6, 7.6]) K.box(t.x - Math.sin(a) * d, t.z + Math.cos(a) * d, 58, 4, 0, 1, '#e9e2d2', '#f3eddf', a); K.box(t.x + Math.sin(a) * 9, t.z - Math.cos(a) * 9, 42, 6, 4, 5, '#dfe6ea', '#e2574a', a, { bias: 6 }); K.flush(S.night2); }
  }

  const kit = (g, S, ox = 0, oz = 0) => { const p = (x, y, z) => [ox + x, oz + z - lift(y)]; p.s = 1; p.z = 1; return createKit(g, p, 0.7 / S.s); };

  function shadows(g, S, list, tl) {
    // הצל: איחוד הטביעה, ההעתק המוסט ומה שביניהם. נתיב קטן לכל קבוצה (מילוי של נתיב ענק איטי), על שכבה אחת אטומה — בלי כהות כפולה
    const far = S.s < 0.4, c = far ? g : (shCv || (shCv = makeCanvas(S.W, S.W))).getContext('2d');
    if (!far) { c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, S.W, S.W); c.setTransform(g.getTransform()); }
    c.fillStyle = far ? 'rgba(24,34,66,.28)' : '#182242';
    for (const b of list) {
      const m = b.m && b.m.length > 1 ? b.m[1][0] : b.ring, h = Math.min(b.h, 24 + b.h * 0.18), dx = h * SHX, dz = h * SHZ, r = m;
      c.beginPath(); path(c, r.map((p) => [p[0] + dx, p[1] + dz]));
      if (!far) for (let i = 0; i < r.length; i++) { const a = r[i], d = r[(i + 1) % r.length], w = [a, d, [d[0] + dx, d[1] + dz], [a[0] + dx, a[1] + dz]]; path(c, area(w) < 0 ? w.reverse() : w); }
      c.fill('nonzero');
    }
    if (!far) { g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 0.27; g.drawImage(shCv, 0, 0); g.restore(); }
    g.fillStyle = 'rgba(24,40,40,.26)'; g.beginPath();
    for (const t of tl) { const r = TREE[t[2]][2] * t[3]; if (S.s >= 0.5) { g.moveTo(t[0] + r * 1.75, t[1] + r * 0.4); g.arc(t[0] + r * 0.75, t[1] + r * 0.4, r, 0, TAU); } }
    g.fill();
  }

  function treesDraw(g, S, tl) {
    const by = {};
    for (const t of tl) (by[t[2]] || (by[t[2]] = [])).push(t);
    for (const k of Object.keys(by)) {
      const [c0, c1, R] = TREE[k];
      if (S.s < 0.5) { g.fillStyle = c0; for (const t of by[k]) { const r = Math.max(R * t[3], 0.9 / S.s); g.beginPath(); g.arc(t[0], t[1], r, 0, TAU); g.fill(); } continue; }
      if (k === 'palm' && S.s >= 2) { g.lineCap = 'round'; g.lineWidth = 1.15; for (const [c, o] of [[c0, 0.4], [c1, 0]]) { g.strokeStyle = c; g.beginPath(); for (const t of by[k]) for (let i = 0; i < 7; i++) { const a = i * 0.9 + t[3] * 9 + o * 0.6, r = R * t[3]; g.moveTo(t[0], t[1] - 1.5); g.quadraticCurveTo(t[0] + Math.cos(a) * r * 0.6, t[1] - 2.3 + Math.sin(a) * r * 0.6, t[0] + Math.cos(a) * r, t[1] - 0.8 + Math.sin(a) * r); } g.stroke(); } continue; }
      g.fillStyle = c0; g.beginPath(); for (const t of by[k]) { const r = R * t[3], y = t[1] - 1.2; g.moveTo(t[0] + r, y); g.arc(t[0], y, r, 0, TAU); if (S.s >= 2 && k !== 'cypress') for (let i = 0; i < 5; i++) { const a = i * 1.256 + t[3] * 7, x = t[0] + Math.cos(a) * r * 0.62, z = y + Math.sin(a) * r * 0.62; g.moveTo(x + r * 0.55, z); g.arc(x, z, r * 0.55, 0, TAU); } } g.fill();
      g.fillStyle = c1; g.beginPath(); for (const t of by[k]) { const r = R * t[3] * 0.56, x = t[0] - r * 0.42, y = t[1] - 1.2 - r * 0.5; g.moveTo(x + r, y); g.arc(x, y, r, 0, TAU); } g.fill();
    }
  }

  // ---- בניין אחד ----
  const shade = (nx, nz) => 0.8 + 0.2 * Math.max(-1, Math.min(1, -(nx * 0.72 + nz * 0.55)));
  function walls(g, S, r, y0, y1, c, b) {
    const s = S.s, l0 = lift(y0), l1 = lift(y1);
    if ((l1 - l0) * s < 0.6) return;
    for (let i = 0; i < r.length; i++) {
      const a = r[i], d = r[(i + 1) % r.length], L = Math.hypot(d[0] - a[0], d[1] - a[1]) || 1, nx = (d[1] - a[1]) / L, nz = -(d[0] - a[0]) / L;
      if (nz < 0.04) continue;
      const f = 0.7 + 0.16 * Math.max(0, -nx) - 0.12 * Math.max(0, nx);
      g.fillStyle = S.night ? css(mixc(rgbOf(c).map((v, k) => v * f * [0.5, 0.52, 0.74][k]), '#2a3670', 0.12)) : css(c, f);
      g.beginPath(); g.moveTo(a[0], a[1] - l0); g.lineTo(d[0], d[1] - l0); g.lineTo(d[0], d[1] - l1); g.lineTo(a[0], a[1] - l1); g.closePath(); g.fill();
      if (s < 1 || y1 - y0 < 3 || L < 4) { if (S.night && s < 1 && hash(b.id * 3 + i) < 0.8) { g.fillStyle = 'rgba(255,214,130,.95)'; const t = 0.2 + 0.6 * hash(b.id + i), m = (l0 + l1) / 2, w = Math.max(1.4, 1.35 / s); g.fillRect(a[0] + (d[0] - a[0]) * t - w / 2, a[1] + (d[1] - a[1]) * t - m - w / 2, w, w); } continue; }
      // חלונות: קומות ומפתחים — אבל לא צפוף מפיקסל וחצי
      const fl = Math.max(1, Math.round((y1 - y0) / Math.max(3.2, ((y1 - y0) * 2.6) / ((l1 - l0) * s)))), nb = Math.max(1, Math.round(L / Math.max(3.4, 3.4 / s)));
      const dy = (l1 - l0) / fl, wx = (d[0] - a[0]) / nb, wz = (d[1] - a[1]) / nb;
      g.fillStyle = b.glass ? 'rgba(20,45,90,.34)' : 'rgba(40,62,92,.5)'; const lit = [];
      g.beginPath();
      for (let k = 0; k < fl; k++) for (let m = 0; m < nb; m++) {
        const x = a[0] + wx * (m + 0.26), z = a[1] + wz * (m + 0.26) - l0 - dy * (k + 0.78), X = x + wx * 0.48, Z = z + wz * 0.48, p = [x, z, X, Z];
        if (S.night && hash(b.id * 17 + k * 31 + m * 7 + i) < 0.58) { lit.push(p); continue; }
        g.moveTo(x, z); g.lineTo(X, Z); g.lineTo(X, Z + dy * 0.52); g.lineTo(x, z + dy * 0.52); g.closePath();
      }
      if (!S.night) g.fill(); else { g.fillStyle = 'rgba(12,18,44,.6)'; g.fill(); g.fillStyle = '#ffd587'; g.beginPath(); for (const p of lit) { g.moveTo(p[0], p[1]); g.lineTo(p[2], p[3]); g.lineTo(p[2], p[3] + dy * 0.52); g.lineTo(p[0], p[1] + dy * 0.52); g.closePath(); } g.fill(); }
    }
  }
  const nightC = (c, f = 1) => css(mixc(rgbOf(c).map((v, k) => v * f * [0.52, 0.56, 0.82][k]), '#2a3670', 0.1));
  function roofOf(g, S, r, y, b, kind, col) {
    const s = S.s, l = lift(y), C = S.night ? nightC : css, up = (p) => [p[0], p[1] - l], P = r.map(up);
    const poly = (p, c) => { g.fillStyle = c; g.beginPath(); path(g, p); g.fill(); };
    if (r.length === 4 && kind !== 'flat' && s >= 0.5) {
      const L1 = Math.hypot(P[1][0] - P[0][0], P[1][1] - P[0][1]), L2 = Math.hypot(P[2][0] - P[1][0], P[2][1] - P[1][1]);
      const Q = L1 >= L2 ? P : [P[1], P[2], P[3], P[0]], L = Math.max(L1, L2), W = Math.min(L1, L2), rh = Math.min(3.2, W * 0.28) * 0.42;
      const m0 = [(Q[0][0] + Q[3][0]) / 2, (Q[0][1] + Q[3][1]) / 2], m1 = [(Q[1][0] + Q[2][0]) / 2, (Q[1][1] + Q[2][1]) / 2], t = kind === 'hip' ? Math.min(0.42, (W * 0.46) / L) : kind === 'low' ? 0.08 : 0;
      const R0 = [m0[0] + (m1[0] - m0[0]) * t, m0[1] + (m1[1] - m0[1]) * t - rh], R1 = [m1[0] + (m0[0] - m1[0]) * t, m1[1] + (m0[1] - m1[1]) * t - rh];
      const nrm = (a, c) => { const q = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1; return [(c[1] - a[1]) / q, -(c[0] - a[0]) / q]; };
      const F = [[Q[0], Q[1], R1, R0], [Q[1], Q[2], R1], [Q[2], Q[3], R0, R1], [Q[3], Q[0], R0]];
      for (const f of F) { const n = nrm(f[0], f[1]); poly(f, C(col, shade(n[0], n[1]) * 1.12 * (kind === 'hip' || kind === 'gable' ? 1 : 1.02))); }
      g.strokeStyle = C(col, 0.8); g.lineWidth = Math.max(0.25, 0.5 / s); g.beginPath(); path(g, P); g.stroke();
      g.strokeStyle = C(col, 1.28); g.lineWidth = Math.max(0.35, 0.7 / s); g.beginPath(); g.moveTo(R0[0], R0[1]); g.lineTo(R1[0], R1[1]); g.stroke();
      if (kind === 'arch' && s >= 1) { g.strokeStyle = C(col, 0.88); g.lineWidth = 0.4; g.beginPath(); for (let k = 1; k < 10; k++) { const u = k / 10, a = [Q[0][0] + (Q[1][0] - Q[0][0]) * u, Q[0][1] + (Q[1][1] - Q[0][1]) * u], c = [Q[3][0] + (Q[2][0] - Q[3][0]) * u, Q[3][1] + (Q[2][1] - Q[3][1]) * u]; g.moveTo(a[0], a[1]); g.lineTo(c[0], c[1]); } g.stroke(); }
      return;
    }
    poly(P, C(col, 1.04));
    if (s < 0.5) return;
    g.lineJoin = 'miter'; g.strokeStyle = C(mixc(col, '#ffffff', 0.5)); g.lineWidth = Math.max(0.7, 0.8 / s); g.beginPath(); path(g, P); g.stroke();
    if (kind !== 'flat' || s < 1 || b.plain) return;
    // ציוד על הגג: חדר יציאה, קולטים ודודים
    const cx = P.reduce((a, p) => a + p[0], 0) / P.length, cz = P.reduce((a, p) => a + p[1], 0) / P.length, h1 = hash(b.id * 5 + 1), h2 = hash(b.id * 7 + 2);
    const a = P[0], d = P[1], L = Math.hypot(d[0] - a[0], d[1] - a[1]) || 1, ux = (d[0] - a[0]) / L, uz = (d[1] - a[1]) / L, W = Math.hypot(P[2][0] - d[0], P[2][1] - d[1]);
    const box = (u, v, w, e, hh, c) => { const o = [cx + ux * u - uz * v, cz + uz * u + ux * v], q = [[-w, -e], [w, -e], [w, e], [-w, e]].map(([i, j]) => [o[0] + (ux * i - uz * j) / 2, o[1] + (uz * i + ux * j) / 2]); g.fillStyle = 'rgba(30,40,70,.25)'; g.beginPath(); path(g, q.map((p) => [p[0] + hh * 0.5, p[1] + hh * 0.3])); g.fill(); poly(q, C(c, 0.72)); poly(q.map((p) => [p[0], p[1] - hh * 0.42]), C(c, 1.05)); };
    if (Math.min(L, W) > 8) box((h1 - 0.5) * L * 0.4, (h2 - 0.5) * W * 0.4, Math.min(5, L * 0.3), Math.min(4, W * 0.3), 2.6, mixc(col, '#ffffff', 0.25));
    if (s >= 2 && L > 9 && W > 8 && !b.glass) for (let k = 0; k < 3; k++) box((k - 1) * 3 - (h1 - 0.5) * L * 0.25, -(h2 - 0.5) * W * 0.5 + 2.4, 2, 1.3, 0.8, k % 2 ? '#e9eef0' : '#35608c');
    if (b.glass && s >= 1 && Math.min(L, W) > 14) box(-(h1 - 0.5) * L * 0.4, -(h2 - 0.5) * W * 0.3, 6, 3, 3, '#aeb8c0');
  }
  function building(g, S, b) {
    if (b.style === 'containers') return b.gone ? undefined : stacks(g, S, b);
    const M = MARK[b.style];
    if (M) return landmark(g, S, b, M);
    const m = b.m || (b.style === 'tower' ? [[b.ring, b.h - 12], [b.ring.map((p) => [b.cx + (p[0] - b.cx) * 0.66, b.cz + (p[1] - b.cz) * 0.66]), b.h]] : [[b.ring, b.h]]);
    if (S.s < 0.4 && m.length > 2) { roofOf(g, S, m[1][0], b.h, b, 'flat', b.roof); return; }
    let y = 0;
    for (let i = 0; i < m.length; i++) {
      const last = i === m.length - 1, [r, h] = m[i];
      walls(g, S, r, y, h, i === 0 && m.length > 2 ? PODIUM : b.wall, i === 0 && m.length > 2 ? { id: b.id } : b);
      if (last) roofOf(g, S, r, h, b, b.kind, b.roof); else roofOf(g, S, r, h, { ...b, plain: true }, 'flat', b.kind === 'flat' ? mixc(b.roof, '#ffffff', 0.12) : '#d5cfc4');
      y = h;
    }
  }
  function stacks(g, S, b) {
    const r = b.ring, L1 = Math.hypot(r[1][0] - r[0][0], r[1][1] - r[0][1]), L2 = Math.hypot(r[2][0] - r[1][0], r[2][1] - r[1][1]), [A, Bb, D] = L1 >= L2 ? [r[0], r[1], r[3]] : [r[1], r[2], r[0]], L = Math.max(L1, L2), W = Math.min(L1, L2);
    const nL = Math.max(1, Math.floor(L / 12.5)), nW = Math.max(1, Math.floor(W / 2.6)), ux = (Bb[0] - A[0]) / nL, uz = (Bb[1] - A[1]) / nL, vx = (D[0] - A[0]) / nW, vz = (D[1] - A[1]) / nW, rows = [];
    for (let i = 0; i < nL; i++) for (let j = 0; j < nW; j++) { const h = Math.max(1, Math.round(b.h / 2.6) - (hash(b.id * 7 + i * 3 + j) < 0.35 ? 1 : 0)), o = [A[0] + ux * i + vx * j, A[1] + uz * i + vz * j]; rows.push([o[1], [[o[0] + ux * 0.02, o[1] + uz * 0.02], [o[0] + ux * 0.98 + vx * 0.04, o[1] + uz * 0.98 + vz * 0.04], [o[0] + ux * 0.98 + vx * 0.94, o[1] + uz * 0.98 + vz * 0.94], [o[0] + vx * 0.94, o[1] + vz * 0.94]], h * 2.6, BOXES[Math.floor(hash(b.id * 13 + i * 5 + j * 11) * BOXES.length)]]); }
    rows.sort((p, q) => p[0] - q[0]);
    for (const [, q, h, c] of rows) { const p = area(q) < 0 ? q.reverse() : q; walls(g, S, p, 0, h, c, { id: 1e6 }); g.fillStyle = S.night ? nightC(c) : css(c, 1.08); g.beginPath(); path(g, p.map((v) => [v[0], v[1] - lift(h)])); g.fill(); if (S.s >= 1) { g.strokeStyle = 'rgba(20,20,30,.35)'; g.lineWidth = 0.25; g.stroke(); } }
  }
  function landmark(g, S, b, [wall, roof, extra]) {
    const l = lift(b.h), up = (f, dy = 0) => b.ring.map((p) => [b.cx + (p[0] - b.cx) * f, b.cz + (p[1] - b.cz) * f - l - dy]), C = S.night ? nightC : css;
    const poly = (p, c) => { g.fillStyle = c; g.beginPath(); path(g, p); g.fill(); };
    if (extra === 'control') { const K = kit(g, S, b.cx, b.cz); K.cyl(0, 0, 4, 3.4, 0, b.h - 9, '#e9edef', null, 12); K.cyl(0, 0, 5, 8, b.h - 9, b.h - 5, '#cfd8dd', null, 14, { bias: 6 }); K.cyl(0, 0, 7.6, 8.4, b.h - 5, b.h, '#4f8fb5', '#f3f6f7', 14, { bias: 9, glow: '#9fe0ff' }); K.cyl(0, 0, 0.5, 0.2, b.h, b.h + 9, '#e2574a', null, 6, { bias: 12 }); return K.flush(S.night2); }
    if (extra === 'gas') { // הגגון של התחנה — מורם מעל המשאבות
      walls(g, S, b.ring, 3.6, b.h, '#f7f4ec', b); poly(up(1), C(roof)); poly(up(0.86), C('#fff7dd')); return undefined;
    }
    walls(g, S, b.ring, 0, b.h, rgbOf(wall), b); roofOf(g, S, b.ring, b.h, { ...b, plain: extra !== 'gear', glass: false }, 'flat', roof);
    if (S.s < 0.5) return undefined;
    if (extra === 'court') { poly(up(0.62), C(wall, 0.72)); poly(up(0.54), C('#8fca55')); } // חצר פנימית
    if (extra === 'atrium') { poly(up(0.5), C('#bfe4ef')); g.strokeStyle = 'rgba(255,255,255,.8)'; g.lineWidth = 0.6; g.beginPath(); const q = up(0.5); for (let k = 1; k < 8; k++) { const t = k / 8; g.moveTo(q[0][0] + (q[1][0] - q[0][0]) * t, q[0][1] + (q[1][1] - q[0][1]) * t); g.lineTo(q[3][0] + (q[2][0] - q[3][0]) * t, q[3][1] + (q[2][1] - q[3][1]) * t); } g.stroke(); }
    if (extra === 'waves') { const q = up(1); for (let k = 0; k < 14; k++) { const t0 = k / 14, t1 = (k + 0.5) / 14, P = (t, v) => [q[0][0] + (q[1][0] - q[0][0]) * t + (q[3][0] - q[0][0]) * v, q[0][1] + (q[1][1] - q[0][1]) * t + (q[3][1] - q[0][1]) * v]; poly([P(t0, 0), P(t1, 0), P(t1, 1), P(t0, 1)], C('#d3dde3')); poly([P(t1, 0.2), P(t1 + 0.012, 0.2), P(t1 + 0.012, 0.8), P(t1, 0.8)], C('#7fbbd8')); } }
    if (extra === 'expo') { poly(up(0.8), C('#cfe3ec')); for (let k = 0; k < b.ring.length; k += 2) { const q = up(0.98)[k], o = up(0.3)[k]; g.strokeStyle = C('#ffffff'); g.lineWidth = 1.6; g.beginPath(); g.moveTo(q[0], q[1]); g.lineTo(o[0], o[1]); g.stroke(); } poly(up(0.3), C('#f2b92c')); }
    if (extra === 'star') star(g, b.cx, b.cz - l, 17, S); // מגן דוד אדום על לבן
    if (extra === 'mast') { const K = kit(g, S, b.cx, b.cz); for (const [x, z] of [[-3, -3], [3, -3], [3, 3], [-3, 3]]) K.line([x, b.h, z], [0, b.h + 44, 0], 0.9, '#e2574a'); K.line([0, b.h + 30, 0], [0, b.h + 58, 0], 0.8, '#ffffff', { glow: '#ff7a6a' }); K.flush(S.night2); }
    return undefined;
  }
  function star(g, x, z, r, S) { g.fillStyle = S.night ? '#8a93b0' : '#ffffff'; g.beginPath(); g.arc(x, z, r * 1.25, 0, TAU); g.fill(); g.strokeStyle = S.night ? '#ff6a5e' : '#e0302a'; g.lineWidth = r * 0.2; g.lineJoin = 'miter'; for (const o of [0, Math.PI]) { g.beginPath(); for (let i = 0; i < 3; i++) { const a = o - Math.PI / 2 + (i / 3) * TAU; g[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * r, z + Math.sin(a) * r); } g.closePath(); g.stroke(); } }

  // ---- על המים ובאוויר: אוניות, סירות, עגורנים, גשרים תלויים, רכבל ----
  function hull(g, x, z, h, L, W, c, deck) {
    const f = [Math.sin(h), -Math.cos(h)], n = [-f[1], f[0]], P = (a, b) => [x + f[0] * a + n[0] * b, z + f[1] * a + n[1] * b];
    const s = [P(L / 2, 0), P(L * 0.3, W / 2), P(-L * 0.46, W / 2), P(-L / 2, W * 0.36), P(-L / 2, -W * 0.36), P(-L * 0.46, -W / 2), P(L * 0.3, -W / 2)];
    g.fillStyle = 'rgba(6,34,62,.3)'; g.beginPath(); path(g, s.map((p) => [p[0] + W * 0.22, p[1] + W * 0.25])); g.fill();
    g.fillStyle = c; g.beginPath(); path(g, s); g.fill(); g.fillStyle = deck; g.beginPath(); path(g, s.map((p) => [x + (p[0] - x) * 0.86, z + (p[1] - z) * 0.86])); g.fill();
    return P;
  }
  const nc = (S, c) => (S.night ? nightC(c) : c);
  function boats(g, S, q) {
    if (S.s < 0.5) return;
    for (const { a, box } of AR) {
      if (a.kind !== 'pier' || !hit(box, q) || (box[0] > 1000 && box[1] > 2200)) continue; // סירות קשורות לרציפי המרינה
      const p = a.poly; if (p.length !== 4) continue;
      const l1 = Math.hypot(p[1][0] - p[0][0], p[1][1] - p[0][1]), l2 = Math.hypot(p[2][0] - p[1][0], p[2][1] - p[1][1]), [A, C, D] = l1 >= l2 ? [p[0], p[1], p[3]] : [p[1], p[2], p[0]], L = Math.max(l1, l2), W = Math.min(l1, l2);
      const ux = (C[0] - A[0]) / L, uz = (C[1] - A[1]) / L, vx = (D[0] - A[0]) / W, vz = (D[1] - A[1]) / W;
      for (let m = 12, i = 0; m < L - 8; m += 13, i++) for (const sd of [0, 1]) { const k = hash(i * 5 + sd + box[1]); if (k < 0.2) continue; const o = sd ? W + 6.4 : -6.4, x = A[0] + ux * m + vx * o, z = A[1] + uz * m + vz * o; if (!ground.water(x, z)) continue; hull(g, x, z, Math.atan2(vx * (sd ? 1 : -1), -vz * (sd ? 1 : -1)), 8 + k * 5, 3.4, nc(S, '#ffffff'), nc(S, ['#d9b07c', '#f3efe6', '#4f9fd0', '#e8d9b8'][Math.floor(k * 9) % 4])); }
    }
    try { if (world.water && world.water.palm) for (const d of palmPlan().docks) { const a = palmXZ(d.a[0], d.a[1]), b = palmXZ(d.b[0], d.b[1]); if (!hit([Math.min(a[0], b[0]) - 20, Math.min(a[1], b[1]) - 20, Math.max(a[0], b[0]) + 20, Math.max(a[1], b[1]) + 20], q)) continue; g.strokeStyle = nc(S, '#c99b68'); g.lineWidth = 2; g.lineCap = 'butt'; g.beginPath(); path(g, [a, b], false); g.stroke(); if (d.boat) { const h = Math.atan2(b[0] - a[0], -(b[1] - a[1])), n = [Math.cos(h) * 4, Math.sin(h) * 4]; hull(g, (a[0] + b[0]) / 2 + n[0] + Math.sin(h) * 5, (a[1] + b[1]) / 2 + n[1] - Math.cos(h) * 5, h, 9 + d.boat * 1.6, 3.5, nc(S, '#ffffff'), nc(S, '#7cc3e0')); } } } catch (e) { /* */ }
  }
  const ship = (() => { const s = ((world.paths && world.paths.ships) || []).find((x) => x.kind === 'cargo' && /in/.test(x.id)); if (!s) return null; const n = s.pts.length, B1 = s.pts[n - 1]; let best = null; for (let k = 0; k < 16; k++) { const a = (k / 16) * TAU, dx = Math.cos(a), dz = Math.sin(a); for (let d = 2; d < 160; d += 2) if (!ground.water(B1[0] + dx * d, B1[1] + dz * d)) { if (!best || d < best.d) best = { d, dx, dz }; break; } } return best ? { x: B1[0], z: B1[1], ...best } : null; })();
  function port(g, S, q) {
    if (!ship || !hit([ship.x - 200, ship.z - 200, ship.x + 200, ship.z + 200], q)) return;
    const h = Math.atan2(-ship.dz, -ship.dx), f = [Math.sin(h), -Math.cos(h)], n = [-f[1], f[0]], W = 28, L = 172, x = ship.x + ship.dx * (ship.d - W / 2 - 4), z = ship.z + ship.dz * (ship.d - W / 2 - 4);
    hull(g, x, z, h, L, W, nc(S, '#b8352c'), nc(S, '#6d7782'));
    const K = kit(g, S), a = Math.atan2(f[1], f[0]);
    for (let i = -5; i <= 4; i++) for (let j = -3; j <= 3; j++) { const k = hash(i * 13 + j * 7 + 3), px = x + f[0] * (i * 13 + 6) + n[0] * j * 3.3, pz = z + f[1] * (i * 13 + 6) + n[1] * j * 3.3; K.box(px, pz, 12.4, 3, 0, 5 + Math.floor(k * 4) * 2.6, BOXES[Math.floor(k * 47) % BOXES.length], undefined, a); }
    { const px = x - f[0] * 74, pz = z - f[1] * 74; K.box(px, pz, 11, 22, 0, 22, '#f8f8f5', '#ffffff', a, { glow: '#ffe2a0', bias: 4 }); }
    // עגורני החוף — כתום וכחול, הזרוע מעל האונייה
    [-75, -25, 25, 75].forEach((o, i) => { const c = i % 2 ? '#f07a24' : '#3a8bdc', bx = ship.x + ship.dx * (ship.d + 13) + f[0] * o, bz = ship.z + ship.dz * (ship.d + 13) + f[1] * o, P = (u, v, y) => [bx + f[0] * u - ship.dx * v, y, bz + f[1] * u - ship.dz * v]; for (const u of [-8, 8]) for (const v of [-9, 9]) K.line(P(u, v, 0), P(u, v, 40), 1.7, c, { bias: 20 }); for (const v of [-9, 9]) K.line(P(-8, v, 26), P(8, v, 26), 1.4, c, { bias: 22 }); for (const u of [-3, 3]) { K.line(P(u, -26, 42), P(u, 48, 42), 1.8, c, { bias: 40 }); K.line(P(0, 4, 62), P(u, 44, 42), 0.7, c, { bias: 42 }); K.line(P(0, 4, 62), P(u, -24, 42), 0.7, c, { bias: 42 }); } K.line(P(0, 4, 42), P(0, 4, 62), 1.5, c, { bias: 41 }); });
    K.flush(S.night2);
  }
  function bridges(g, S, q) {
    for (const r of E) {
      const e = r.e; if (!e.bridge || !hit(r.box, q) || S.s < 0.25) continue;
      const p = e.pts, n = p.length, K = kit(g, S);
      if (e.bridgeType === 'suspension' || e.bridgeType === 'golden') {
        const cum = [0]; for (let i = 1; i < n; i++) cum.push(cum[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]));
        const L = cum[n - 1], red = e.bridgeType === 'golden', c = red ? '#e2492f' : '#f2ede2', H = red ? 46 : 34, at = (t) => { const d = t * L; let i = 1; while (i < n - 1 && cum[i] < d) i++; const k = (d - cum[i - 1]) / (cum[i] - cum[i - 1] || 1), ax = p[i][0] - p[i - 1][0], az = p[i][1] - p[i - 1][1], l = Math.hypot(ax, az) || 1; return [p[i - 1][0] + ax * k, p[i - 1][1] + az * k, -az / l, ax / l]; };
        for (const sd of [-1, 1]) {
          const w = sd * (r.w / 2 + 1.6), V = (t, y) => { const v = at(t); return [v[0] + v[2] * w, y, v[1] + v[3] * w]; };
          for (const t of [0.24, 0.76]) K.line(V(t, 0), V(t, H), 2.6, c, { bias: 8 });
          const cable = (t) => (t < 0.24 ? 2 + (H - 2) * Math.pow(t / 0.24, 1.5) : t > 0.76 ? 2 + (H - 2) * Math.pow((1 - t) / 0.24, 1.5) : 4 + (H - 4) * Math.pow(Math.abs(t - 0.5) / 0.26, 2));
          for (let i = 0; i < 40; i++) K.line(V(i / 40, cable(i / 40)), V((i + 1) / 40, cable((i + 1) / 40)), 0.9, c, { bias: 9, glow: '#ffdf9a' });
          if (S.s >= 1) for (let i = 1; i < 30; i++) K.line(V(i / 30, 0), V(i / 30, cable(i / 30)), 0.3, c, { bias: 8.5 });
        }
        for (const t of [0.24, 0.76]) { const v = at(t), w = r.w / 2 + 1.6; for (const y of [H * 0.62, H - 1]) K.line([v[0] - v[2] * w, y, v[1] - v[3] * w], [v[0] + v[2] * w, y, v[1] + v[3] * w], 2, c, { bias: 10 }); }
      }
      K.flush(S.night2);
    }
    if (world.bigbridges && hit([TB.x - 60, TB.z0 - 60, TB.x + 60, TB.z1 + 40], q)) { // גשר המגדלים
      const K = kit(g, S); for (const z of [TB.towerN, TB.towerS]) { K.box(TB.x, z, 24, TB.pier, 0, TB.top - 14, '#dcc79c', '#efe0bd', 0, { bias: 6, glow: '#8d7a55' }); for (const [a, b] of [[-9, -6], [9, -6], [9, 6], [-9, 6]]) K.prism(K.rect(TB.x + a, z + b, 6, 6), TB.top - 14, TB.top, '#4f7f9c', null, { top: K.rect(TB.x + a, z + b, 0.3, 0.3), bias: 10 }); }
      for (const x of [-5, 5]) K.line([TB.x + x, 45, TB.towerN], [TB.x + x, 45, TB.towerS], 2.4, '#6fb2d6', { bias: 20, glow: '#a7dcff' }); K.flush(S.night2);
    }
  }
  function cable(g, S, q) {
    const l = world.cablecar && world.cablecar.line; if (!l || l.length < 2) return;
    const a = l[0], b = l[l.length - 1]; if (!hit([Math.min(a[0], b[0]) - 40, Math.min(a[1], b[1]) - 60, Math.max(a[0], b[0]) + 40, Math.max(a[1], b[1]) + 20], q)) return;
    const w = Math.max(0.5, 1 / S.s), up = 9; g.setLineDash([]); g.lineCap = 'round'; g.strokeStyle = 'rgba(20,30,50,.25)'; g.lineWidth = w * 1.5; g.beginPath(); path(g, l.map((p) => [p[0] + 6, p[1] + 5]), false); g.stroke();
    g.strokeStyle = nc(S, '#39434d'); g.lineWidth = w; for (const d of S.s >= 1 ? [-3, 3] : [0]) { g.beginPath(); path(g, offset(l, d).map((p) => [p[0], p[1] - up]), false); g.stroke(); }
    const sz = Math.max(3, 5 / S.s);
    for (let i = 0; i < 9; i++) { const t = (i + 0.5) / 9, x = a[0] + (b[0] - a[0]) * t + (i % 2 ? 3 : -3), z = a[1] + (b[1] - a[1]) * t - up; g.fillStyle = S.night ? '#ffd587' : i % 2 ? '#0fa59a' : '#f07a24'; g.beginPath(); g.roundRect(x - sz / 2, z, sz, sz * 1.05, sz * 0.25); g.fill(); g.fillStyle = S.night ? '#fff3cf' : '#e6fbff'; g.fillRect(x - sz * 0.32, z + sz * 0.22, sz * 0.64, sz * 0.34); }
  }
  const PLANES = [[1700, 3360], [1790, 3360], [1880, 3360], [1970, 3360], [2060, 3360]].map(([x]) => { const a = (world.areas || []).find((v) => v.kind === 'apron'); return a ? [x + 20, boxOf(a.poly)[1] + 46, Math.PI] : null; }).filter(Boolean);
  function planes(g, S, q) {
    if (S.s < 0.5) return;
    PLANES.forEach(([x, z, h], i) => {
      if (!hit([x - 40, z - 40, x + 40, z + 40], q)) return;
      const c = ['#2f7fd1', '#e5483d', '#f2b92c', '#1f9a86', '#7a4fb0'][i];
      const draw = (ox, oz, body, wing, tail) => { g.save(); g.translate(x + ox, z + oz); g.rotate(h); g.lineCap = 'round'; g.fillStyle = wing; g.beginPath(); path(g, [[0, -7], [21, 7], [21, 10], [0, 4], [-21, 10], [-21, 7]]); g.fill(); g.fillStyle = tail; g.beginPath(); path(g, [[0, 14], [8, 20], [8, 22], [0, 20], [-8, 22], [-8, 20]]); g.fill(); g.strokeStyle = body; g.lineWidth = 4.6; g.beginPath(); g.moveTo(0, -18); g.lineTo(0, 18); g.stroke(); g.restore(); };
      const sh = 'rgba(24,34,66,.3)'; draw(6, 4, sh, sh, sh); draw(0, 0, nc(S, '#ffffff'), nc(S, '#dfe5ea'), nc(S, c));
    });
  }

  // ---- לילה: הקרקע מוחשכת לכחול, ועליה אור חם של פנסים ורחובות ----
  let glowCv = null, shCv = null;
  function nightGround(g, S, q) {
    g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'multiply'; g.fillStyle = '#6a78b8'; g.fillRect(0, 0, S.W, S.W); g.globalCompositeOperation = 'source-over'; g.fillStyle = 'rgba(20,28,72,.14)'; g.fillRect(0, 0, S.W, S.W); g.restore();
    g.save(); g.globalCompositeOperation = 'lighter'; g.lineCap = g.lineJoin = 'round';
    // נתיב אחד לכל סוג כביש — כדי שהאור לא יוכפל בצמתים
    for (const [c, k] of [['lane', 0.5], ['street', 0.8], ['avenue', 0.92], ['highway', 0.95]]) {
      const L = E.filter((r) => r.cls === c && hit(r.box, q)); if (!L.length) continue;
      g.lineCap = c === 'lane' ? 'butt' : 'round'; g.beginPath(); for (const r of L) path(g, r.e.pts, false);
      for (const [w, a] of [[L[0].w + 26, 0.05], [L[0].w + 12, 0.09], [Math.max(L[0].w, 1.7 / S.s), 0.36]]) { g.strokeStyle = `rgba(255,176,92,${a * k})`; g.lineWidth = w; g.stroke(); }
    }
    if (!glowCv) { glowCv = makeCanvas(32, 32); const c = glowCv.getContext('2d'), gr = c.createRadialGradient(16, 16, 0, 16, 16, 16); gr.addColorStop(0, 'rgba(255,222,150,.62)'); gr.addColorStop(0.3, 'rgba(255,184,96,.24)'); gr.addColorStop(1, 'rgba(255,160,70,0)'); c.fillStyle = gr; c.fillRect(0, 0, 32, 32); }
    if (S.s >= 0.5) for (const l of lamps) if (l[0] > q[0] - 14 && l[0] < q[2] + 14 && l[1] > q[1] - 14 && l[1] < q[3] + 14) g.drawImage(glowCv, l[0] - 15, l[1] - 15, 30, 30);
    g.restore();
  }

  let img = null, gcv = null, gg = null;
  /** מצייר משבצת: g — הקנבס (W×W), הפינה (x0,z0), s — פיקסלים למטר */
  function paint(g, W, x0, z0, s, night) {
    const S = { s, W, night, night2: night };
    const q = [x0 - 2 / s, z0 - 2 / s, x0 + (W + 2) / s, z0 + (W + 2) / s];
    const half = s > 1 ? 2 : 1, n = Math.ceil(W / half) + (half > 1 ? 2 : 0); // מקרוב — הקרקע בחצי רזולוציה, ומוגדלת בהחלקה
    if (!gcv || gcv.width !== n) { gcv = makeCanvas(n, n); gg = gcv.getContext('2d', { willReadFrequently: true }); img = gg.createImageData(n, n); }
    ground.fill(img.data, n, x0 - (half > 1 ? half / s : 0), z0 - (half > 1 ? half / s : 0), half / s);
    gg.putImageData(img, 0, 0);
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-over'; g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
    if (half > 1) g.drawImage(gcv, -half, -half, n * half, n * half); else g.drawImage(gcv, 0, 0);
    g.setTransform(s, 0, 0, s, -x0 * s, -z0 * s);
    S.night2 = false; // עד ההחשכה — צבעי יום
    areas(g, S, q); airfieldBits(g, S, q); parkBits(g, S, q); farmBits(g, S, q); for (const x of EXTRA) if (x.flat && hit(x.box, q)) x.flat(g, S);
    railPass(g, S, q, false); roadsPass(g, S, q, false); roadsPass(g, S, q, true); planes(g, { ...S, night: false }, q);
    const bl = B.filter((b) => hit(b.box, q)), m = 12, tl = T.filter((t) => t[0] > q[0] - m && t[0] < q[2] + m && t[1] > q[1] - m && t[1] < q[3] + m);
    shadows(g, S, bl, tl);
    for (const M of minis) if (hit(M.box, q)) { const r = Math.min(M.m.r, 34), h = Math.min(M.m.h, 90); g.fillStyle = 'rgba(24,34,66,.26)'; g.beginPath(); g.ellipse(M.x + h * SHX * 0.5, M.z + h * SHZ * 0.5, r + h * 0.34, r * 0.6 + h * 0.1, Math.atan2(SHZ, SHX), 0, TAU); g.fill(); }
    if (night) nightGround(g, S, q);
    S.night2 = night;
    boats(g, S, q); port(g, S, q);
    // העצים (בלילה — כהים), ואז הבניינים מצפון לדרום
    if (night) { const c = TREE_N; for (const k in TREE) { c[k] = TREE[k]; TREE[k] = [nightC(TREE[k][0]), nightC(TREE[k][1]), TREE[k][2]]; } }
    treesDraw(g, S, tl);
    if (night) for (const k in TREE_N) TREE[k] = TREE_N[k];
    const ml = minis.filter((M) => hit(M.box, q)).sort((a, b) => a.z - b.z); let mi = 0;
    const mini = (M) => { const K = kit(g, S, M.x, M.z); if (M.m.under) M.m.under(K, g, night); M.m.fn(K, {}, g, world, night); if (M.m.over && s >= 1) M.m.over(K); K.flush(night); };
    for (const b of bl) { while (mi < ml.length && ml[mi].z < b.z) mini(ml[mi++]); building(g, S, b); }
    while (mi < ml.length) mini(ml[mi++]);
    railPass(g, { ...S, night2: night }, q, true);
    for (const x of EXTRA) if (x.solid && hit(x.box, q)) { const K = kit(g, S); x.solid(K, S); K.flush(night); }
    bridges(g, S, q); cable(g, S, q);
  }
  const TREE_N = {};
  return { paint, sprite: (id, H, night) => drawSprite(id, world, H, night, makeCanvas), ids: Object.keys(MINIS).filter((id) => poi.has(id) || id === 'player_home') };
}
