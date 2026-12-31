// מרכז הרישוי — המקום עצמו: משרד עם שלט, שער, מגרש אימונים מסומן, רציף, רמפה, תחנה, דוכן הבוחן, דגלים וקונוסים שנופלים באמת.
// הגאומטריה של כל המגרש — 3 רשתות (קירות וחפצים / קרקע וסימונים / שלטים), בחומרים ובשיידרים של העיר; הקונוסים — InstancedMesh אחד.
// נבנה בחתיכות (מחולל) רק כשמתקרבים, ומשתחרר כשמתרחקים (center.js). רחוק — אפס.
import * as THREE from 'three';
import { Geo, col } from '../../city/geo.js';
import { K, makeMaterials } from '../../city/materials.js';
import { StepBoard } from '../../city/growth/board.js';
import { tree, hedge, planter, mast, tires, curb } from '../../city/growth/yard.js';
import { txt } from '../../city/growth/art.js';
import { PADS } from '../../../shared/pads.js';
import { LOT, X, Z, STALLS, RAMP, CURB, STOPLINE, DOCK, TOWBAY, STATION, STRIP, CORRIDOR, CONES_MAX, EXAMINER } from './center_plan.js';

const P0 = [K.PLAIN, 0, 3, 0], GL = [K.GLASS, 0, 3, 0], GLOW = [K.GLOW, 0, 3, 0], LAMP = [K.LAMP, 0, 3, 0], METAL = [K.METAL, 0, 3, 0];
const BLUE = '#1f5fa8', NAVY = '#16324f', WHITE = '#f1f3f2', GOLD = '#F5B700', RED = '#c8202a', DARK = '#23282d', STEEL = '#8f989f', CONC = '#b4b5af';
let MATS = null;
const fr = { cx: LOT.x, cz: LOT.z, h: 0, r: [1, 0], f: [0, 1], p: (u, v) => [LOT.x + u, LOT.z + v] }; // כמו המסגרת של growth, עם v דרומה

export function* buildYard(ctx) {
  if (!MATS) MATS = makeMaterials();
  const W = ctx.api('world'), H = (x, z) => { const h = W.heightAt(x, z); return Number.isFinite(h) ? h : 0; };
  const geo = new Geo(32768), gnd = new Geo(16384), board = new StepBoard(), solids = [], pads = [], cells = new Map();
  const statics = []; // growth/yard סופר כאן את המזהים
  const hy = (u, v) => H(X(u), Z(v));
  const k = {
    geo, statics, hy: (_f, u, v) => hy(u, v),
    box(_f, u, v, y, w, d, h, c, par = P0, o) { geo.box(X(u), y, Z(v), w, d, h, 0, typeof c === 'string' ? col(c) : c, par, o); },
    cyl(_f, u, v, y, r0, r1, h, n, c, par = P0) { geo.cyl(X(u), y, Z(v), r0, r1, h, n, col(c), par); },
    solid(_f, id, u0, v0, u1, v1, h, base) { statics.push(id); const b = Number.isFinite(base) ? base : Math.min(hy(u0, v0), hy(u1, v1), hy(u0, v1), hy(u1, v0)); solids.push({ id: 'lic:' + id, minX: X(u0), maxX: X(u1), minZ: Z(v0), maxZ: Z(v1), y0: b - 0.3, y1: b + h }); },
    pad(_f, u0, v0, u1, v1, c, kind, lift, step) { pad(u0, v0, u1, v1, c, kind, lift, step); },
  };
  const box = (u, v, y, w, d, h, c, par, o) => k.box(fr, u, v, y, w, d, h, c, par, o);
  const beam = (a, b, t, c, par = P0) => geo.beam(X(a[0]), a[1], Z(a[2]), X(b[0]), b[1], Z(b[2]), t, col(c), par);
  const solid = (id, u0, v0, u1, v1, h, base) => k.solid(fr, id, u0, v0, u1, v1, h, base);
  const up = (a, b, c, d, cc, par) => { const ny = (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]); if (ny >= 0) gnd.quadAuto(a, b, c, d, cc, par); else gnd.quadAuto(a, d, c, b, cc, par); };
  // משטח שעוטף את הקרקע
  function pad(u0, v0, u1, v1, c, kind = K.ASPHALT, lift = 0.09, step = 5) {
    const nu = Math.max(1, Math.ceil((u1 - u0) / step)), nv = Math.max(1, Math.ceil((v1 - v0) / step)), cc = col(c), par = [kind, 0, 3, 0];
    pads.push({ fr, u0, v0, u1, v1, nu, nv, lift });
    const P = (i, j) => { const u = u0 + ((u1 - u0) * i) / nu, v = v0 + ((v1 - v0) * j) / nv; return [X(u), hy(u, v) + lift, Z(v)]; };
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) up(P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1), cc, par);
  }
  // הגובה המצויר בנקודה: אותם משולשים בדיוק כמו ב-pad — כדי שהסימונים לא ייבלעו באספלט
  function surf(u, v) {
    let best = hy(u, v);
    for (const p of pads) {
      if (u < p.u0 - 0.01 || u > p.u1 + 0.01 || v < p.v0 - 0.01 || v > p.v1 + 0.01) continue;
      const su = (p.u1 - p.u0) / p.nu, sv = (p.v1 - p.v0) / p.nv, i = Math.min(p.nu - 1, Math.max(0, Math.floor((u - p.u0) / su))), j = Math.min(p.nv - 1, Math.max(0, Math.floor((v - p.v0) / sv))), a = (u - p.u0) / su - i, b = (v - p.v0) / sv - j;
      const at = (m, n) => hy(p.u0 + su * m, p.v0 + sv * n), A = at(i, j), D = at(i + 1, j + 1);
      best = Math.max(best, p.lift + (a >= b ? A + (at(i + 1, j) - A) * a + (D - at(i + 1, j)) * b : A + (at(i, j + 1) - A) * b + (D - at(i, j + 1)) * a));
    }
    return best;
  }
  function line(u0, v0, u1, v1, w = 0.14, c = '#f2f2ea', lift = 0.045) {
    const L = Math.hypot(u1 - u0, v1 - v0) || 1, nu = (-(v1 - v0) / L) * w / 2, nv = ((u1 - u0) / L) * w / 2, n = Math.max(1, Math.ceil(L / 1.6)), cc = col(c);
    const q = (u, v) => [X(u), surf(u, v) + lift, Z(v)];
    for (let i = 0; i < n; i++) { const a = i / n, b = (i + 1) / n, ua = u0 + (u1 - u0) * a, va = v0 + (v1 - v0) * a, ub = u0 + (u1 - u0) * b, vb = v0 + (v1 - v0) * b; up(q(ua - nu, va - nv), q(ua + nu, va + nv), q(ub + nu, vb + nv), q(ub - nu, vb - nv), cc, [K.MARK, 0, 3, 0]); }
  }
  const dash = (u0, v0, u1, v1, on = 1.6, off = 1.4, w, c) => { const L = Math.hypot(u1 - u0, v1 - v0), du = (u1 - u0) / L, dv = (v1 - v0) / L; for (let s = 0; s < L; s += on + off) { const e = Math.min(L, s + on); line(u0 + du * s, v0 + dv * s, u0 + du * e, v0 + dv * e, w, c); } };
  const rect = (u0, v0, u1, v1, w, c) => { line(u0, v0, u1, v0, w, c); line(u0, v1, u1, v1, w, c); line(u0, v0, u0, v1, w, c); line(u1, v0, u1, v1, w, c); };
  const cell = (w, h, draw, px) => { let i = cells.get(draw); if (i == null) cells.set(draw, i = board.cell(px, Math.round((px * h) / w), draw, 1024)); return i; };
  // שלט עומד: פונה ל: 0 דרום · π צפון · π/2 מזרח · ‎-π/2 מערב
  const sign = (u, v, y, w, h, draw, rot = 0, px = 512, em = [0.12, 0.9]) => board.add(cell(w, h, draw, px), new THREE.PlaneGeometry(w, h), X(u), y + h / 2, Z(v), rot, em);
  // כיתוב על האספלט, קורא מי שנוסע בכיוון h
  const paint = (u, v, w, h, draw, head = 0, px = 256) => {
    const g = new THREE.PlaneGeometry(w, h, Math.max(1, Math.ceil(w / 1.4)), Math.max(1, Math.ceil(h / 1.4))), p = g.attributes.position, n = g.attributes.normal, c = Math.cos(head), s = Math.sin(head);
    for (let i = 0; i < p.count; i++) { const a = p.getX(i), b = p.getY(i), pu = u + a * c + b * s, pv = v + a * s - b * c; p.setXYZ(i, X(pu), surf(pu, pv) + 0.065, Z(pv)); n.setXYZ(i, 0, 1, 0); }
    board.add(cell(w, h, draw, px), g, 0, 0, 0, 0, [0.1, 0.25]);
  };

  // ---------- קרקע ----------
  pad(12.6, -17.5, 20.8, 0, '#4a4d50'); // כביש הגישה מקצה הרחוב
  pad(9, 0, 24, 18, '#4a4d50'); pad(3, 18, 104.5, 76, '#4a4d50', K.ASPHALT, 0.09, 4);
  pad(24, 1, 55, 15, '#c9c2b2', K.PAVERS, 0.11); pad(55, 1, 104.5, 15, '#4f5254');
  pad(0, 0, 9, 18, '#86a552', K.GRASS, 0.1); pad(0, 18, 3, 78, '#86a552', K.GRASS, 0.1); pad(3, 76, 106, 78, '#86a552', K.GRASS, 0.1); pad(104.5, 0, 106, 76, '#86a552', K.GRASS, 0.1);
  pad(9, 0, 10, 18, '#86a552', K.GRASS, 0.13);
  yield;
  // המדרכה הצפונית (מורמת) ושפת אבן כחולה־לבנה (מותר לעצור בה)
  { const lift = 0.2; pad(26, 15, 89, CURB, '#bdb6a6', K.PAVERS, lift);
    pad(24, 15, 26, 18, '#4a4d50'); pad(89, 15, 104.5, 18, '#4a4d50');
    for (let u = 26; u < 89; u += 1.5) { const y = hy(u + 0.75, CURB); box(u + 0.75, CURB - 0.11, y, 1.5, 0.22, 0.22, Math.round((u - 26) / 1.5) % 2 ? '#2f6fb5' : '#f4f4f0'); }
    for (const [u, w] of [[26, 0.2], [89, 0.2]]) box(u, 17, hy(u, 17), w, 4, 0.2, '#cfcdc4');
  }
  // אי הפרדה: דשא וגדר חיה בין רצועת הסלאלום למרכז
  pad(34, 56.6, 84, 59.2, '#86a552', K.GRASS, 0.2); for (const [a, b, c, d] of [[34, 56.6, 84, 56.6], [84, 56.6, 84, 59.2], [84, 59.2, 34, 59.2], [34, 59.2, 34, 56.6]]) curb(k, fr, a, b, c, d);
  hedge(k, fr, 36, 57.9, 82, 57.9, 0.7, 0.8, 1); solid('median', 36, 57.5, 82, 58.3, 0.8);
  yield;

  // ---------- סימונים ----------
  const Y = '#f3c318', wh = '#f2f2ea';
  rect(4, STRIP.v0, 87, STRIP.v1, 0.14, wh); for (let u = 24; u < 86; u += 2) line(u, STRIP.v, u + 0.5, STRIP.v, 0.1, '#c9cbc6');
  dash(9.5, 19, 9.5, 59, 2, 2); line(21, 19, 21, 59, 0.14); // הנתיב המערבי
  rect(13.6, 20.6, 19.4, 33.6, 0.16, Y);
  rect(12, 38.6, 18, 46, 0.16, '#5fc27a');
  // המסדרון הצהוב
  { const [a0, a1, a2, a3] = CORRIDOR.a, [, b1, b2, b3] = CORRIDOR.b; line(a0, a1, a0, a3, 0.2, Y); line(a0, b3, b2, b3, 0.2, Y); line(a2, a1, a2, b1, 0.2, Y); line(a2, b1, b2, b1, 0.2, Y); }
  // קו העצירה, הנתיב המזרחי
  line(STOPLINE.u0, STOPLINE.v - 0.25, STOPLINE.u1, STOPLINE.v - 0.25, 0.5, '#ffffff'); line(STOPLINE.u0, 46, STOPLINE.u0, 59, 0.14); dash(97, 46, 97, 60, 2, 2);
  // מפרצי הרציף
  DOCK.bays.forEach((v, i) => { for (const d of [-2.4, 2.4]) line(84, v + d, DOCK.u, v + d, 0.14, i === 2 ? '#e2574c' : wh); });
  // בלימת חירום: הקו האדום, ותיבת הבלימה
  line(58, 19.6, 58, 29.6, 0.4, '#d8392f'); dash(36, 19.6, 36, 29.6, 0.8, 0.6, 0.2, '#d8392f');
  // תחנה (זיגזג צהוב) וחנייה במקביל
  for (let u = 65; u < 81; u += 2) { line(u, 21.6, u + 1, 20, 0.12, Y); line(u + 1, 20, u + 2, 21.6, 0.12, Y); }
  dash(34.5, 21.9, 63.5, 21.9, 1, 1); for (const u of [34.5, 63.5]) line(u, 19.2, u, 21.9, 0.12);
  // מפרץ הגרירה
  rect(TOWBAY.u0, TOWBAY.v0, TOWBAY.u1, TOWBAY.v1, 0.22, '#62C8F4');
  for (const u of STALLS) { line(u - 2, 3.2, u - 2, 8.6, 0.12); } line(81, 3.2, 81, 8.6, 0.12); rect(88, 8, 103, 13, 0.12);
  const ink = (t, c = '#f2f2ea') => (g, w, h) => { g.clearRect(0, 0, w, h); txt(g, t, w / 2, h * 0.54, h * 0.8, w * 0.95, c); };
  const arrow = (g, w, h) => { g.clearRect(0, 0, w, h); g.fillStyle = '#f2f2ea'; g.beginPath(); for (const [x, y] of [[0.5, 0.02], [0.95, 0.36], [0.64, 0.36], [0.64, 0.98], [0.36, 0.98], [0.36, 0.36], [0.05, 0.36]]) g.lineTo(x * w, y * h); g.fill(); };
  const E = Math.PI / 2, S = Math.PI, WW = -Math.PI / 2;
  paint(16.5, 36, 4.6, 1.5, ink('זינוק', Y), S); paint(15, 48, 4.6, 1.5, ink('סיום', '#7fdc97'), 0);
  paint(20, 68, 6, 1.7, ink('סלאלום'), E); paint(92.5, 48.5, 5, 1.7, ink('עצור', '#ffffff'), 0);
  for (const [u, v, h] of [[7, 28, 0], [90.5, 64, 0], [92.5, 33, 0], [66, 25.8, WW], [40, 25.8, WW], [12.5, 56, S], [58, 50, E], [48, 37, S]]) paint(u, v, 1.1, 2.8, arrow, h, 64);
  DOCK.bays.forEach((v, i) => paint(87, v, 2.6, 2.6, ink(String(i + 1), i === 2 ? '#ff8f86' : wh), E, 128));
  paint(84.4, 20.6, 4, 1.1, ink('תחנה', Y), WW); paint(46.5, 23.4, 4.4, 1.1, ink('חנייה במקביל'), WW); paint(76.7, 45.9, 6, 1.1, ink('מפרץ גרירה', '#8fd8f8'), E); paint(62, 27.6, 5, 1.2, ink('מעל 40', '#ff8f86'), WW);
  yield;

  // ---------- גדר, שער, דגלים ----------
  const fence = (u0, v0, u1, v1) => {
    const L = Math.hypot(u1 - u0, v1 - v0), n = Math.max(1, Math.round(L / 4)), al = Math.abs(u1 - u0) > Math.abs(v1 - v0);
    for (let i = 0; i <= n; i++) { const u = u0 + ((u1 - u0) * i) / n, v = v0 + ((v1 - v0) * i) / n, y = hy(u, v); box(u, v, y - 0.2, 0.12, 0.12, 1.75, NAVY); box(u, v, y + 1.55, 0.17, 0.17, 0.08, GOLD);
      if (i < n) { const q = i + 1, a = u0 + ((u1 - u0) * q) / n, b = v0 + ((v1 - v0) * q) / n, y2 = hy(a, b); for (const h of [0.35, 0.82, 1.32]) beam([u, y + h, v], [a, y2 + h, b], h > 1.3 ? 0.11 : 0.08, h > 1.3 ? '#dfe5e8' : STEEL); } }
    solid('fence' + solids.length, al ? Math.min(u0, u1) : u0 - 0.1, al ? v0 - 0.1 : Math.min(v0, v1), al ? Math.max(u0, u1) : u0 + 0.1, al ? v0 + 0.1 : Math.max(v0, v1), 6, Math.min(hy(u0, v0), hy(u1, v1)));
  };
  fence(0.2, 0.2, 11.4, 0.2); fence(21.8, 0.2, 105.8, 0.2); fence(105.8, 0.2, 105.8, 77.8); fence(105.8, 77.8, 0.2, 77.8); fence(0.2, 77.8, 0.2, 0.2);
  const gy = Math.max(hy(12, 0), hy(21, 0));
  for (const u of [12, 21.2]) { box(u, 0.2, gy - 0.4, 1, 1, 6.3, WHITE); box(u, 0.2, gy - 0.4, 1.12, 1.12, 0.9, NAVY); box(u, 0.2, gy + 5.9, 1.2, 1.2, 0.16, NAVY); box(u, 0.2, gy + 5.1, 1.03, 1.03, 0.3, GOLD); solid('gate' + u, u - 0.5, -0.3, u + 0.5, 0.7, 6); }
  box(16.6, 0.2, gy + 6.06, 11, 0.5, 1.9, NAVY); box(16.6, 0.2, gy + 7.96, 11.2, 0.7, 0.14, GOLD);
  const big = (g, w, h) => { const q = g.createLinearGradient(0, 0, 0, h); q.addColorStop(0, '#2a74c4'); q.addColorStop(1, '#174a86'); g.fillStyle = q; g.fillRect(0, 0, w, h); g.fillStyle = GOLD; g.fillRect(0, h * 0.93, w, h * 0.07); wheel(g, w - h * 0.62, h * 0.47, h * 0.34); txt(g, 'מרכז הרישוי', (w - h * 1.1) / 2, h * 0.42, h * 0.58, w - h * 1.5, '#ffffff'); txt(g, 'משרד הבחינות של טורבו סיטי', (w - h * 1.1) / 2, h * 0.78, h * 0.2, w - h * 1.6, '#ffe9a8', { b: 700 }); };
  sign(16.6, -0.07, gy + 6.1, 10.6, 1.8, big, Math.PI, 1024, [0.2, 1]); sign(16.6, 0.47, gy + 6.1, 10.6, 1.8, big, 0, 1024, [0.2, 1]);
  // מחסום מורם
  box(22.4, 1.4, hy(22.4, 1.4), 0.35, 0.35, 1.1, GOLD); for (let i = 0; i < 6; i++) { const a = 1.25, y = hy(22.4, 1.4) + 1, f = (t) => [22.4 - Math.cos(a) * t, y + Math.sin(a) * t, 1.4]; beam(f(i * 0.75), f(i * 0.75 + 0.75), 0.1, i % 2 ? RED : '#ffffff'); }
  // דגלים ליד השער (קפואים ברוח — גאומטריה קבועה)
  [[2.2, '#1f5fa8', '#ffffff'], [5, GOLD, NAVY], [7.8, '#ffffff', '#1f5fa8']].forEach(([u, a, b], n) => {
    const v = 1.6, y = hy(u, v); k.cyl(fr, u, v, y - 0.2, 0.09, 0.05, 8.4, 7, '#d9dde0'); geo.cyl(X(u), y + 8.2, Z(v), 0.1, 0.02, 0.18, 6, col(GOLD), P0);
    const P = (i, j) => { const t = i / 7; return [X(u + 0.06 + t * 2.3), y + 8 - j * 0.46 - t * t * 0.18, Z(v + Math.sin(t * 6 + n) * 0.17 * t)]; };
    for (let i = 0; i < 7; i++) for (let j = 0; j < 3; j++) { const c = col(j === 1 ? b : a, 0.86 + 0.14 * Math.cos((i / 7) * 6 + n)), A = P(i, j), B = P(i + 1, j), C = P(i + 1, j + 1), D = P(i, j + 1); geo.quadAuto(A, D, C, B, c, P0); geo.quadAuto(A, B, C, D, c, P0); }
    solid('flag' + n, u - 0.12, v - 0.12, u + 0.12, v + 0.12, 5);
  });
  yield;

  // ---------- המשרד ----------
  {
    const u0 = 30, u1 = 50, v0 = 3, v1 = 12, y = Math.max(hy(u0, v0), hy(u1, v0), hy(u0, v1), hy(u1, v1)) + 0.12, cu = (u0 + u1) / 2, cv = (v0 + v1) / 2, w = u1 - u0, d = v1 - v0, h = 4;
    box(cu, cv, y - 0.9, w + 0.5, d + 0.5, 0.95, '#8d8f8c'); // מסד
    box(cu, cv, y, w, d, h, WHITE); box(cu, cv, y, w + 0.06, d + 0.06, 0.55, BLUE); box(cu, cv, y + 3.35, w + 0.08, d + 0.08, 0.18, GOLD);
    box(cu, cv, y + h, w + 0.9, d + 0.9, 0.32, NAVY, P0, { topCol: col('#9aa0a2'), bottom: true }); box(cu + 6, cv - 1.5, y + h + 0.32, 2.2, 1.4, 0.9, STEEL, METAL); box(cu + 2.5, cv - 2, y + h + 0.32, 1.4, 1.2, 0.7, '#aab0b3', METAL);
    // חלונות: מסגרת, זכוכית ואדן — בכל ארבעת הצדדים
    const win = (u, v, ww, side, yy = y + 0.95, hh = 1.9) => { const n = side === 's' ? [0, 1] : side === 'n' ? [0, -1] : side === 'e' ? [1, 0] : [-1, 0], al = n[1] !== 0; const o = (t, a, b, c, e, f, par) => box(u + n[0] * t, v + n[1] * t, b, al ? a : c, al ? c : a, e, f, par); o(0.03, ww + 0.24, yy - 0.12, 0.1, hh + 0.24, NAVY); o(0.07, ww, yy, 0.1, hh, '#6fa3c4', GL); o(0.14, ww + 0.3, yy - 0.16, 0.26, 0.08, '#dfe3e2'); if (ww > 2) o(0.1, 0.07, yy, 0.1, hh, NAVY); };
    for (const u of [32.6, 36.4]) win(u, v1, 2.8, 's'); for (const u of [45, 48.2]) win(u, v1, 2.4, 's'); for (const u of [32.6, 36.6, 40.6, 44.6, 48]) win(u, v0, 2.6, 'n'); for (const v of [5.4, 9.4]) { win(u1, v, 2.4, 'e'); }
    // דלת זכוכית דרומית עם סוכך
    box(41, v1 + 0.04, y, 3.2, 0.12, 2.75, NAVY); for (const s of [-0.72, 0.72]) { box(41 + s, v1 + 0.1, y + 0.08, 1.34, 0.08, 2.5, '#6fa3c4', GL); box(41 + s * 0.24, v1 + 0.18, y + 1, 0.05, 0.06, 0.5, '#e8ecee'); }
    box(41, v1 + 1.05, y + 3, 4.6, 2.2, 0.16, BLUE, P0, { bottom: true }); for (const s of [-2.1, 2.1]) k.cyl(fr, 41 + s, v1 + 1.95, y - 0.1, 0.07, 0.07, 3.1, 7, '#e8ecee');
    box(41, v1 + 1.1, y - 0.5, 4.6, 2.2, 0.5, '#a9aaa5');
    // אשנב הקבלה במערב, עם סוכך פסים
    box(u0 - 0.05, 7.6, y + 0.9, 0.12, 3.4, 1.9, NAVY); box(u0 - 0.1, 7.6, y + 1.05, 0.08, 3, 1.6, '#fff0c2', GLOW); box(u0 - 0.35, 7.6, y + 0.92, 0.6, 3.4, 0.1, '#d9b27a');
    for (let i = 0; i < 6; i++) geo.quadAuto([X(u0), y + 3.25, Z(5.8 + i * 0.6)], [X(u0 - 1.4), y + 2.75, Z(5.8 + i * 0.6)], [X(u0 - 1.4), y + 2.75, Z(6.4 + i * 0.6)], [X(u0), y + 3.25, Z(6.4 + i * 0.6)], col(i % 2 ? '#ffffff' : BLUE), P0);
    solid('office', u0, v0, u1, v1, h + 0.4, y - 0.4);
    const roof = (g, w2, h2) => { g.clearRect(0, 0, w2, h2); g.fillStyle = '#174a86'; g.beginPath(); g.roundRect(4, 4, w2 - 8, h2 - 8, h2 * 0.16); g.fill(); g.strokeStyle = GOLD; g.lineWidth = h2 * 0.05; g.stroke(); wheel(g, w2 - h2 * 0.68, h2 * 0.5, h2 * 0.32); txt(g, 'מרכז הרישוי', (w2 - h2 * 1.05) / 2, h2 * 0.54, h2 * 0.68, w2 - h2 * 1.5, '#ffffff'); };
    for (const s of [36, 41, 46]) box(s, cv + 1, y + h + 0.3, 0.14, 0.14, 0.6, DARK);
    box(41, cv + 1, y + h + 0.8, 11.4, 0.24, 1.9, NAVY); for (const [r, o] of [[0, 0.13], [Math.PI, -0.13]]) sign(41, cv + 1 + o, y + h + 0.82, 11.2, 1.86, roof, r, 1024, [0.25, 1.1]);
    sign(u0 - 0.13, 7.6, y + 3.4, 3, 0.55, (g, a, b) => { g.fillStyle = NAVY; g.fillRect(0, 0, a, b); txt(g, 'קבלת קהל', a / 2, b * 0.55, b * 0.74, a * 0.9, GOLD); }, -Math.PI / 2, 256);
    sign(41, v1 + 2.17, y + 3.02, 3.4, 0.5, (g, a, b) => { g.fillStyle = BLUE; g.fillRect(0, 0, a, b); txt(g, 'תיאוריה ורישיונות', a / 2, b * 0.55, b * 0.72, a * 0.94, '#ffffff'); }, 0, 256);
    for (const u of [33, 37, 45.5, 49]) planter(k, fr, u, v1 + 1.1, 1.9, 0.8, u % 2);
    // ספסלים ליד המדרכה
    for (const u of [34.5, 46.5]) { const by = hy(u, 14.3) + 0.12; box(u, 14.3, by + 0.42, 2.1, 0.5, 0.08, '#b07a46'); box(u, 14.05, by + 0.62, 2.1, 0.08, 0.4, '#b07a46'); for (const s of [-0.8, 0.8]) box(u + s, 14.3, by, 0.1, 0.45, 0.44, DARK); }
  }
  yield;

  // ---------- לוח המסלול, דוכן הבוחן ----------
  { const u = 26.6, v = 5.6, y = hy(u, v) + 0.1; for (const s of [-1.5, 1.5]) box(u, v + s, y, 0.12, 0.12, 2.9, NAVY); box(u, v, y + 0.7, 0.1, 3.4, 2.3, NAVY); sign(u - 0.07, v, y + 0.78, 3.2, 2.14, mapBoard, -Math.PI / 2, 512, [0.16, 0.8]); solid('map', u - 0.1, v - 1.7, u + 0.1, v + 1.7, 3); }
  { const u = 27, v = 12.6, y = hy(u, v) + 0.1;
    box(u, v, y - 0.2, 2.7, 2.7, 0.3, '#a9aaa5'); box(u, v, y + 0.1, 2.3, 2.3, 1, BLUE); box(u, v, y + 1.1, 2.24, 2.24, 1.05, '#7fb0cd', GL); for (const a of [-1.1, 1.1]) for (const b of [-1.1, 1.1]) box(u + a, v + b, y + 0.1, 0.12, 0.12, 2.3, WHITE);
    box(u, v, y + 2.35, 3.1, 3.1, 0.18, NAVY, P0, { bottom: true }); box(u, v, y + 2.53, 2.2, 2.2, 0.12, GOLD); box(u - 1.24, v, y + 1.02, 0.3, 2.1, 0.08, '#d9b27a');
    const b = (g, w, h) => { g.fillStyle = GOLD; g.fillRect(0, 0, w, h); txt(g, 'הבוחן', w / 2, h * 0.55, h * 0.8, w * 0.9, '#14161a'); };
    sign(u - 1.4, v, y + 2.62, 2.1, 0.62, b, -Math.PI / 2, 256); sign(u, v + 1.4, y + 2.62, 2.1, 0.62, b, 0, 256); box(u, v, y + 2.62, 2.76, 2.76, 0.64, NAVY);
    solid('booth', u - 1.2, v - 1.2, u + 1.2, v + 1.2, 3);
    // שמשייה ושולחן קטן עם לוחות
    k.cyl(fr, 23.6, 14.6, hy(23.6, 14.6), 0.04, 0.04, 2.5, 6, '#e8ecee'); for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.2832, b2 = ((i + 1) / 8) * 6.2832, cy = hy(23.6, 14.6) + 2.65; geo.triAuto([X(23.6), cy, Z(14.6)], [X(23.6 + Math.cos(b2) * 1.5), cy - 0.45, Z(14.6 + Math.sin(b2) * 1.5)], [X(23.6 + Math.cos(a) * 1.5), cy - 0.45, Z(14.6 + Math.sin(a) * 1.5)], col(i % 2 ? '#ffffff' : BLUE), P0); geo.triAuto([X(23.6), cy, Z(14.6)], [X(23.6 + Math.cos(a) * 1.5), cy - 0.45, Z(14.6 + Math.sin(a) * 1.5)], [X(23.6 + Math.cos(b2) * 1.5), cy - 0.45, Z(14.6 + Math.sin(b2) * 1.5)], col(i % 2 ? '#d8dcde' : '#184a84'), P0); }
    void EXAMINER;
  }

  // ---------- הרציף ----------
  {
    const { u: du, v0, v1, h, bays } = DOCK, u1 = 104.4, cu = (du + u1) / 2, cv = (v0 + v1) / 2, y = hy(du, cv), yt = y + h;
    box(cu, cv, y - 0.5, u1 - du, v1 - v0, h + 0.5, CONC, P0, { topCol: col('#c6c7c1') });
    for (let v = v0; v < v1 - 0.01; v += 0.6) box(du - 0.02, v + 0.3, yt - 0.28, 0.06, 0.6, 0.28, Math.round((v - v0) / 0.6) % 2 ? '#1b1d20' : '#f3c318');
    // הקיר האחורי, הסככה, דלתות הגלילה
    box(u1 - 0.2, cv, yt, 0.4, v1 - v0, 3.9, '#d5dadb'); box((du - 1.4 + u1) / 2, cv, yt + 3.9, u1 - du + 1.8, v1 - v0 + 0.6, 0.28, NAVY, P0, { bottom: true }); box(du - 1.52, cv, yt + 3.62, 0.1, v1 - v0 + 0.6, 0.6, GOLD);
    for (const v of [v0 + 0.25, 32.5, 37.5, v1 - 0.25]) box(du + 0.5, v, yt, 0.24, 0.24, 3.9, WHITE);
    bays.forEach((v, i) => {
      box(u1 - 0.42, v, yt, 0.08, 3, 2.9, i === 2 ? '#c8403a' : '#9aa7ae', METAL); for (let q = 1; q < 6; q++) box(u1 - 0.47, v, yt + q * 0.48, 0.05, 3, 0.05, '#7d888d');
      for (const s of [-1, 1]) box(du - 0.09, v + s * 1.05, y + 0.45, 0.18, 0.34, 0.6, '#121315');
      const d = (g, w, h2) => { g.fillStyle = i === 2 ? '#c8202a' : NAVY; g.fillRect(0, 0, w, h2); txt(g, i === 2 ? '3 · מיון' : 'רציף ' + (i + 1), w / 2, h2 * 0.55, h2 * 0.76, w * 0.92, '#ffffff'); };
      sign(du - 1.58, v, yt + 3.66, 2.6, 0.52, d, -Math.PI / 2, 256, [0.3, 1]);
    });
    // ארגזים ומשטחים על הרציף
    for (const [u, v, w, d, hh, c] of [[102.4, 27, 1.1, 1.1, 0.9, '#b98a52'], [102.5, 27.1, 0.8, 0.8, 0.7, '#c99b62'], [102.6, 32.4, 1.2, 1, 1.2, '#a8793f'], [101.2, 26.6, 1, 0.9, 0.7, '#c99b62']]) box(u, v, u > 102.45 && u < 102.55 ? yt + 0.9 : yt, w, d, hh, c);
    solid('dock', du, v0, u1, v1, h + 0.02, y); solid('dockwall', u1 - 0.4, v0, u1, v1, 5.4, y);
  }
  yield;

  // ---------- הרמפה (סיפון אמיתי — center.js מוסיף אותו לעיר) ----------
  const R = RAMP, ry = [hy(R.u, R.v0), (hy(R.u, R.v1) + hy(R.u, R.v2)) / 2 + R.h, hy(R.u, R.v3)];
  {
    const S4 = [[R.v0, ry[0] + 0.06], [R.v1, ry[1]], [R.v2, ry[1]], [R.v3, ry[2] + 0.06]], a = R.u - R.w, b = R.u + R.w;
    for (let i = 0; i < 3; i++) {
      const [va, ya] = S4[i], [vb, yb] = S4[i + 1], n = 4;
      for (let q = 0; q < n; q++) { const t0 = q / n, t1 = (q + 1) / n, z0 = va + (vb - va) * t0, z1 = va + (vb - va) * t1, y0 = ya + (yb - ya) * t0, y1 = ya + (yb - ya) * t1; up([X(a), y0 + 0.02, Z(z0)], [X(b), y0 + 0.02, Z(z0)], [X(b), y1 + 0.02, Z(z1)], [X(a), y1 + 0.02, Z(z1)], col(i === 1 ? '#6a6d70' : '#5c5f63'), [K.CONCRETE, 0, 3, 0]);
        for (const s of [a, b]) { const g0 = hy(s, z0) - 0.2, g1 = hy(s, z1) - 0.2, A = [X(s), g0, Z(z0)], B = [X(s), g1, Z(z1)], C = [X(s), y1, Z(z1)], D = [X(s), y0, Z(z0)]; if (s === a) geo.quadAuto(A, B, C, D, col(CONC), P0); else geo.quadAuto(B, A, D, C, col(CONC), P0); } }
      // מעקות צהוב־שחור
      for (const s of [a + 0.12, b - 0.12]) { const m = Math.round((vb - va) / 1.5); for (let q = 0; q < m; q++) { const t0 = q / m, t1 = (q + 1) / m; beam([s, ya + (yb - ya) * t0 + 0.24, va + (vb - va) * t0], [s, ya + (yb - ya) * t1 + 0.24, va + (vb - va) * t1], 0.2, q % 2 ? '#1b1d20' : '#f3c318'); }
        beam([s, ya + 0.95, va], [s, yb + 0.95, vb], 0.07, STEEL); beam([s, ya, va], [s, ya + 0.95, va], 0.08, STEEL); beam([s, yb, vb], [s, yb + 0.95, vb], 0.08, STEEL); }
    }
    for (const s of [a, b]) solids.push({ id: 'lic:ramp' + s, minX: X(s - 0.1), maxX: X(s + 0.1), minZ: Z(R.v0 + 1.5), maxZ: Z(R.v3 - 1.5), y0: ry[0] - 0.3, y1: ry[1] + 0.9 });
    const yw = ry[1] + 0.04, box4 = (v0, v1) => { const q = (u0, w0, u1, w1) => up([X(u0), yw, Z(w0)], [X(u1), yw, Z(w0)], [X(u1), yw, Z(w1)], [X(u0), yw, Z(w1)], col('#ffffff'), [K.MARK, 0, 3, 0]); q(a + 0.5, v0, b - 0.5, v0 + 0.18); q(a + 0.5, v1, b - 0.5, v1 + 0.18); q(a + 0.5, v0, a + 0.68, v1); q(b - 0.68, v0, b - 0.5, v1); }; box4(34.6, 41.4);
    const g = new THREE.PlaneGeometry(3.4, 1.2); g.rotateX(-Math.PI / 2); board.add(cell(3.4, 1.2, ink('עצור כאן', '#ffffff'), 256), g, X(R.u), yw + 0.02, Z(38), -Math.PI, [0.1, 0.25]);
  }

  // ---------- התחנה, תמרור עצור, תאורה, צמיגים, רכבים ועצים ----------
  { const u = 76.6, v = 16.6, y = hy(u, v) + 0.2; for (const s of [-2, 2]) for (const t of [-0.7, 0.7]) box(u + s, v + t, y, 0.1, 0.1, 2.5, NAVY); box(u, v, y + 2.5, 4.6, 2, 0.14, BLUE, P0, { bottom: true }); box(u, v - 0.72, y + 0.3, 4, 0.06, 2, '#7fb0cd', GL); box(u, v - 0.35, y + 0.42, 3.2, 0.45, 0.08, '#b07a46'); for (const s of [-1.3, 1.3]) box(u + s, v - 0.35, y, 0.1, 0.4, 0.42, DARK); solid('shelter', u - 2.1, v - 0.9, u + 2.1, v - 0.5, 2.6);
    const p = STATION.u, py = hy(p, 18.2) + 0.2; k.cyl(fr, p, 18.2, py, 0.05, 0.05, 2.9, 7, '#e8ecee'); box(p, 18.2, py + 2.2, 0.1, 0.9, 0.95, GOLD); const d = (g, w, h) => { g.fillStyle = GOLD; g.fillRect(0, 0, w, h); g.fillStyle = '#14161a'; g.beginPath(); g.roundRect(w * 0.16, h * 0.12, w * 0.68, h * 0.42, 8); g.fill(); g.fillStyle = '#cfe8f7'; for (let i = 0; i < 3; i++) g.fillRect(w * (0.22 + i * 0.2), h * 0.18, w * 0.16, h * 0.16); g.fillStyle = '#14161a'; g.beginPath(); g.arc(w * 0.32, h * 0.56, h * 0.06, 0, 7); g.arc(w * 0.68, h * 0.56, h * 0.06, 0, 7); g.fill(); txt(g, 'תחנה', w / 2, h * 0.8, h * 0.28, w * 0.9, '#14161a'); }; for (const [o, r] of [[0.06, E], [-0.06, -E]]) sign(p + o, 18.2, py + 2.2, 0.86, 0.92, d, r, 128); }
  { const u = 97.8, v = STOPLINE.v + 0.6, y = hy(u, v); k.cyl(fr, u, v, y, 0.05, 0.05, 2.7, 6, '#d9dde0'); const d = (g, w, h) => { g.clearRect(0, 0, w, h); const o = (r, c) => { g.fillStyle = c; g.beginPath(); for (let i = 0; i < 8; i++) { const a = Math.PI / 8 + (i * Math.PI) / 4; g.lineTo(w / 2 + Math.cos(a) * r, h / 2 + Math.sin(a) * r); } g.fill(); }; o(w * 0.52, '#ffffff'); o(w * 0.47, '#c8202a'); txt(g, 'עצור', w / 2, h * 0.53, h * 0.36, w * 0.8, '#ffffff'); }; sign(u, v + 0.06, y + 1.95, 1, 1, d, 0, 256, [0.2, 0.5]); solid('stop', u - 0.1, v - 0.1, u + 0.1, v + 0.1, 3); }
  for (const [u, v] of [[22.4, 56], [59, 57.9], [101, 22], [101, 58], [5, 72], [87, 16.4]]) mast(k, fr, u, v, 9, 2);
  for (const [u, v, n] of [[101.6, 47.5, 4], [102.4, 48.1, 3], [101.8, 49, 5], [5.4, 58, 4], [6.2, 58.4, 3]]) tires(k, fr, u, v, n);
  // (r9-realcars) הרכבים שביניהם חונים במבחן: הדגמים האמיתיים (city/street/yard_cars.js), וקבועים במקום
  const cars = [[67, 6, 0, 'hatch', '#c8312b'], [75, 6, Math.PI, 'sedan', '#e9ebec']].map(([u, v, heading, type, color]) => { solid('car' + u, u - 0.95, v - 2.4, u + 0.95, v + 2.4, 1.5); return { x: X(u), z: Z(v), heading, type, color, y: hy(u, v) + 0.105 }; });
  yield;
  for (const [u, v, h, s] of [[2.4, 14, 5.5, 1], [6.6, 10.6, 5, 2], [1.4, 30, 5.2, 4], [1.4, 46, 5.8, 5], [1.5, 62, 5, 6], [27.6, 2.4, 4.6, 7], [53, 3.4, 5.2, 8], [53, 11, 4.8, 9]]) tree(k, fr, u, v, h, s);
  hedge(k, fr, 1.4, 4, 8.6, 4, 0.9, 0.9, 1); hedge(k, fr, 24.5, 1.3, 29, 1.3, 0.9, 0.8); hedge(k, fr, 56, 1.1, 82, 1.1, 0.9, 0.8, 1); hedge(k, fr, 6, 77, 100, 77, 0.8, 0.8, 1);
  // שלטים לתרגילים, על הגדר
  const tag = (t, c) => (g, w, h) => { g.fillStyle = c; g.beginPath(); g.roundRect(0, 0, w, h, h * 0.18); g.fill(); txt(g, t, w / 2, h * 0.55, h * 0.66, w * 0.92, '#ffffff'); };
  for (const [u, t, c] of [[24, 'סלאלום', BLUE], [54, 'האט ונשום עמוק', '#2c8a55'], [80, 'במראות!', '#b8541c']]) sign(u, 77.62, hy(u, 77.6) + 1.7, 4.6, 0.95, tag(t, c), Math.PI, 256);
  yield;

  // ---------- הרשתות ----------
  yield* board.paint();
  const group = new THREE.Group(); group.name = 'license-center';
  const mesh = (g, m, name, cast) => { const q = new THREE.Mesh(g, m); q.name = name; q.castShadow = cast; q.receiveShadow = true; q.matrixAutoUpdate = false; q.userData.tcShadowSet = true; if (!cast) q.userData.shadow = false; group.add(q); return q; };
  mesh(geo.build(), MATS.facade, 'license-walls', true); yield;
  mesh(gnd.build(), MATS.ground, 'license-ground', false); yield;
  const signs = board.finish('license-signs'); group.add(signs);
  const cones = makeCones(H); group.add(cones.mesh);
  return {
    group, cones, solids, pads, tris: Math.round((geo.count + gnd.count) / 3),
    decks: [[R.v0, R.v1, ry[0] + 0.06, ry[1]], [R.v1, R.v2, ry[1], ry[1]], [R.v2, R.v3, ry[1], ry[2] + 0.06]].map(([a, b, ya, yb]) => ({ ax: X(R.u), az: Z(a), bx: X(R.u), bz: Z(b), ya, yb, w: R.w })),
    mount() { for (const p of pads) PADS.add(p); const C = ctx.api('city'); if (C.yardCars) C.yardCars('license', cars); },
    dispose() { for (const p of pads) PADS.delete(p); const C = ctx.api('city'); if (C && C.yardCars) C.yardCars('license', []); group.traverse((o) => { if (o.isMesh) o.geometry.dispose(); if (o.isInstancedMesh) o.dispose(); }); if (signs.material.map) signs.material.map.dispose(); signs.material.dispose(); group.removeFromParent(); },
  };
}

// הסמל: הגה
function wheel(g, x, y, r) {
  g.strokeStyle = GOLD; g.lineWidth = r * 0.26; g.beginPath(); g.arc(x, y, r * 0.86, 0, 7); g.stroke();
  g.lineWidth = r * 0.22; for (const a of [Math.PI / 2, Math.PI * 1.17, Math.PI * 1.83]) { g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * r * 0.8, y + Math.sin(a) * r * 0.8); g.stroke(); }
  g.fillStyle = GOLD; g.beginPath(); g.arc(x, y, r * 0.28, 0, 7); g.fill();
}
// לוח המסלול ליד הכניסה: המגרש מלמעלה, עם המספרים של התרגילים
function mapBoard(g, w, h) {
  g.fillStyle = '#12263a'; g.fillRect(0, 0, w, h); txt(g, 'מסלול הבחינה', w / 2, h * 0.09, h * 0.12, w * 0.9, GOLD);
  const s = (w * 0.92) / 106, X0 = w * 0.04, Y0 = h * 0.17, P = (u, v) => [X0 + u * s, Y0 + v * s];
  g.fillStyle = '#4b5a66'; g.fillRect(X0, Y0, 106 * s, 78 * s); g.strokeStyle = '#f3c318'; g.lineWidth = 3;
  const poly = (L) => { g.beginPath(); for (const q of L) g.lineTo(...P(...q)); g.stroke(); };
  poly([[43, 33], [43, 55], [70, 55]]); poly([[53, 33], [53, 45], [70, 45]]); g.strokeStyle = '#ffffff'; poly([[4, 60], [87, 60], [87, 75], [4, 75], [4, 60]]); poly([[88, 44], [97, 44]]);
  g.fillStyle = '#c6c7c1'; g.fillRect(...P(98, 25), 7 * s, 18 * s); g.fillRect(...P(24, 24), 6 * s, 28 * s); g.fillStyle = '#e8ecee'; g.fillRect(...P(30, 3), 20 * s, 9 * s);
  g.fillStyle = '#ff7a1a'; for (const u of [30, 41, 52, 63, 74]) { g.beginPath(); g.arc(...P(u, 68), 4, 0, 7); g.fill(); }
  [[14, 68], [92, 52], [48, 42], [73, 22], [48, 21], [27, 38], [90, 34]].forEach(([u, v], i) => { const [x, y] = P(u, v); g.fillStyle = GOLD; g.beginPath(); g.arc(x, y, 13, 0, 7); g.fill(); txt(g, String(i + 1), x, y + 1, 18, 24, '#14161a'); });
}

// ---------- הקונוסים: עומדים, ונופלים באמת כשנוגעים בהם ----------
const CR = 0.2, CH = 0.72;
function makeCones(H) {
  const g = new Geo(512), o = col('#ff6a13'), w = col('#f6f6f2'), b = col('#1c1d1f');
  g.box(0, 0, 0, 0.44, 0.44, 0.05, 0, b, P0);
  const r = (y) => 0.17 - (y / CH) * 0.135, ring = (y0, y1, c) => g.cyl(0, y0, 0, r(y0), r(y1), y1 - y0, 9, c, P0, { noTop: y1 < CH - 0.01 });
  ring(0.05, 0.22, o); ring(0.22, 0.36, w); ring(0.36, 0.48, o); ring(0.48, 0.58, w); ring(0.58, CH, o);
  const mesh = new THREE.InstancedMesh(g.build(), MATS.facade, CONES_MAX);
  mesh.name = 'license-cones'; mesh.castShadow = false; mesh.receiveShadow = true; mesh.frustumCulled = false; mesh.count = 0; mesh.userData.tcShadowSet = true; mesh.userData.shadow = false;
  const list = [], M = new THREE.Matrix4(), P = new THREE.Vector3(), Q = new THREE.Quaternion(), S1 = new THREE.Vector3(1, 1, 1), ax = new THREE.Vector3(), dq = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), cu = new THREE.Vector3();
  let dirty = false;
  function put(i) { const c = list[i]; P.set(c.x, c.y, c.z); Q.set(c.q[0], c.q[1], c.q[2], c.q[3]); mesh.setMatrixAt(i, M.compose(P, Q, S1)); dirty = true; }
  return {
    mesh, list, tris: g.count / 3,
    // סידור חדש: [[u, v], …]
    set(L) {
      list.length = 0;
      for (const [u, v] of L.slice(0, CONES_MAX)) { const x = X(u), z = Z(v), y = H(x, z) + 0.1; list.push({ u, v, x, y, z, g: y, vx: 0, vy: 0, vz: 0, w: [0, 0, 0], q: [0, 0, 0, 1], down: false, live: false, t: 0 }); }
      mesh.count = list.length; for (let i = 0; i < list.length; i++) put(i);
    },
    standing: () => list.reduce((n, c) => n + (c.down ? 0 : 1), 0),
    // cars: [{x, z, heading, v (מ/ש), hl, hw}] · מחזיר כמה קונוסים נפלו עכשיו
    step(dt, cars, onHit) {
      let n = 0;
      for (let i = 0; i < list.length; i++) {
        const c = list[i];
        for (let j = 0; j < cars.length; j++) {
          const v = cars[j], dx = c.x - v.x, dz = c.z - v.z;
          if (dx * dx + dz * dz > 70) continue;
          const s = Math.sin(v.heading), k = Math.cos(v.heading), f = dx * s - dz * k, r = dx * k + dz * s; // קדימה, ימינה
          if (Math.abs(f) > v.hl + CR || Math.abs(r) > v.hw + CR || c.y > c.g + 1) continue;
          const sp = v.v || 0, side = r >= 0 ? 1 : -1, a = Math.max(0.8, Math.abs(sp));
          if (!c.down || c.t > 0.25) {
            if (!c.down) { c.down = true; n++; if (onHit) onHit(c, i); }
            c.t = 0; c.live = true;
            c.vx = s * sp * 1.05 + k * side * a * 0.45; c.vz = -k * sp * 1.05 + s * side * a * 0.45; c.vy = Math.min(4.2, 0.7 + a * 0.32);
            c.w = [c.vz * 1.7, (i % 3) - 1, -c.vx * 1.7];
          }
        }
        if (!c.live) continue;
        c.t += dt; c.vy -= 9.8 * dt; c.x += c.vx * dt; c.y += c.vy * dt; c.z += c.vz * dt;
        Q.set(c.q[0], c.q[1], c.q[2], c.q[3]);
        const wl = Math.hypot(c.w[0], c.w[1], c.w[2]);
        if (wl > 0.01) { ax.set(c.w[0] / wl, c.w[1] / wl, c.w[2] / wl); dq.setFromAxisAngle(ax, wl * dt); Q.premultiply(dq); }
        cu.copy(UP).applyQuaternion(Q);
        const gy = H(c.x, c.z) + 0.1, rest = gy + 0.2 * (1 - Math.abs(cu.y)); // שוכב — הבסיס על צידו
        if (c.y <= rest) {
          c.y = rest; if (c.vy < 0) c.vy = -c.vy * 0.28; if (c.vy < 0.5) c.vy = 0;
          const f = Math.max(0, 1 - dt * 3.2); c.vx *= f; c.vz *= f; for (let q = 0; q < 3; q++) c.w[q] *= Math.max(0, 1 - dt * 4);
          // נשכב על הצד
          const tl = Math.hypot(cu.x, cu.z) || 1e-3; if (cu.y > -0.02 || cu.y < -0.3) { ax.set(cu.z / tl, 0, -cu.x / tl); const e = Math.acos(Math.max(-1, Math.min(1, cu.y))) - 1.72; dq.setFromAxisAngle(ax, -e * Math.min(1, dt * 7)); Q.premultiply(dq); }
          if (Math.hypot(c.vx, c.vz) < 0.12 && c.t > 1.2) c.live = false;
        }
        Q.normalize(); c.q[0] = Q.x; c.q[1] = Q.y; c.q[2] = Q.z; c.q[3] = Q.w;
        put(i);
      }
      return n;
    },
    frame() { if (dirty) { dirty = false; mesh.instanceMatrix.needsUpdate = true; } },
  };
}
