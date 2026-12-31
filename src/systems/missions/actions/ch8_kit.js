// ערכת הבימוי של הבית (h1–h3): המקומות בבית לפי הרמה הנוכחית (מהפריסה של house8 — בלי מספרים קבועים), במה אחת למשימה
// (דמויות, חפצים, רכבים — נמחקת לבד כשהמשימה נגמרת, נכשלת או נטענת), מצלמה שלא נכנסת לקירות, והובלה: דלת → מדרגות → המקום.
// הכול בזמן משחק (dt). דמויות: מערכת npc, עם follow — כך הן עומדות והולכות גם בתוך הבית ובמרפסת (y מדויק).
import { isShabbat, SUNSET } from '../../../shared/shabbat.js';
import * as THREE from 'three';
import { ACTIONS } from '../../../core/input.js';
import { REAL } from './real.js';
import { makeProp } from './props.js';
import './ch8_props.js';
import { addFx, removeFx, LOOKS } from '../jobs/fx.js';
import { computeLayout } from '../../home/house8/layout.js';
import { gen } from '../../home/house8/plan8.js';
import { HOME_UNIFORMS } from '../../home/material.js';
import cfg from '../../../../data/home/house8.json' with { type: 'json' }; // with — כדי שגם הבדיקות ב-Node יוכלו לטעון

export const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, k) => a + (b - a) * k;
export const smooth = (k) => { k = clamp(k); return k * k * (3 - 2 * k); };
export const D = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
export const headingOf = (dx, dz) => Math.atan2(dx, -dz);
export const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
export const KEY = () => ((ACTIONS.action && ACTIONS.action[0]) || 'KeyF').replace(/^Key/, '');
export const player = (E) => E.api('player');
export const homeApi = (E) => { try { const H = E.api('home'); return H && H.levels && H.levels() ? H : null; } catch { return null; } };
export const lerpA = (a, b, k) => a + wrap(b - a) * k;

// ---------- הבית: פריסה ומקומות ----------
let HC = null;
export function house(E) {
  const H = homeApi(E); if (!H) return null;
  const lv = H.levels(), info = H.info();
  if (!info || !info.doorIn) return null;
  if (!HC || HC.ext !== lv.ext || HC.int !== lv.int) {
    const L = computeLayout(cfg, lv.ext), m = L.main;
    HC = { ext: lv.ext, int: lv.int, L, m, g: m.floors.map((_, f) => gen(m, lv.int, f)), spots: new Map() };
  }
  HC.H = H; HC.info = info; HC.base = info.doorIn.y;
  return HC;
}
export const lot = (x, z) => ({ x: cfg.origin[0] + x, z: cfg.origin[1] + z });
export const room = (h, f, u, v) => ({ x: cfg.origin[0] + h.m.x0 + u, z: cfg.origin[1] + h.m.z0 + v, y: h.base + f * h.m.fh, f });
const itemOf = (h, re, f = null) => { for (const g of h.g) if (f == null || g.f === f) { const it = g.items.find((q) => re.test(q.k)); if (it) return { f: g.f, it, cu: (it.x0 + it.x1) / 2, cv: (it.y0 + it.y1) / 2, w: it.x1 - it.x0, d: it.y1 - it.y0 }; } return null; };
export const tableOf = (h) => itemOf(h, /^table/, 0);
export const bedOf = (h) => itemOf(h, /^cot/);
export function balconyOf(h) {
  for (const g of h.g) { const r = g.rooms.find((q) => q.t === 'balcony'); if (r) return { f: g.f, x0: r.x0, x1: r.x1, y0: r.y0, y1: r.y1, items: g.items.filter((q) => q.room === r.i && q.k !== 'rug') }; }
  return null;
}
// ---------- לאן אפשר להגיע ברגל בקומה (רשת 0.2 מ' לפי ההולך של הבית) — פעם אחת לכל קומה ----------
const CELL = 0.2;
export function reach(h) {
  const W = h.H.walker && h.H.walker(); if (!W || W.climbing) return null;
  h.reach = h.reach || {};
  const old = h.reach[W.f]; if (old) return old;
  const nx = Math.ceil(h.m.W / CELL) + 2, nz = Math.ceil((h.m.D + 2.2) / CELL) + 2, x0 = cfg.origin[0] + h.m.x0, z0 = cfg.origin[1] + h.m.z0;
  const ok = new Uint8Array(nx * nz), at = (i, j) => [x0 + i * CELL, z0 + j * CELL];
  let s = -1, sd = 1e9;
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const [x, z] = at(i, j); if (W.free(x, z, W.f)) { ok[j * nx + i] = 1; const d = Math.hypot(x - W.x, z - W.z); if (d < sd) { sd = d; s = j * nx + i; } } }
  if (s < 0) return null;
  const R = { nx, nz, ok, at, f: W.f, idx: (x, z) => { const i = Math.round((x - x0) / CELL), j = Math.round((z - z0) / CELL); return i < 0 || j < 0 || i >= nx || j >= nz ? -1 : j * nx + i; } };
  const see = flood(R, s).dist; for (let q = 0; q < ok.length; q++) if (see[q] < 0) ok[q] = 0; // רק מה שמחובר
  h.reach[W.f] = R; h.spots.clear();
  return R;
}
function flood(R, s) {
  const dist = new Int32Array(R.ok.length).fill(-1), prev = new Int32Array(R.ok.length).fill(-1), q = [s]; dist[s] = 0;
  for (let k = 0; k < q.length; k++) { const c = q[k], i = c % R.nx, j = (c / R.nx) | 0; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const x = i + a, z = j + b; if (x < 0 || z < 0 || x >= R.nx || z >= R.nz) continue; const n = z * R.nx + x; if (R.ok[n] && dist[n] < 0) { dist[n] = dist[c] + 1; prev[n] = c; q.push(n); } } }
  return { dist, prev };
}
const nearCell = (R, x, z) => { let b = -1, bd = 1e9; for (let k = 0; k < R.ok.length; k++) if (R.ok[k]) { const [a, c] = R.at(k % R.nx, (k / R.nx) | 0), d = Math.hypot(a - x, c - z); if (d < bd) { bd = d; b = k; } } return b; };
// הדרך בפנים: הנקודה הבאה (~2.4 מ' קדימה על המסלול), כשהמקום עצמו מאחורי קיר — כדי שהחץ יוביל דרך הדלתות
export function crumb(h, m, tg) {
  const R = reach(h); if (!R) return null;
  const a = nearCell(R, m.x, m.z), b = nearCell(R, tg.x, tg.z); if (a < 0 || b < 0) return null;
  const key = a + ':' + b; if (h.crumb && h.crumb.key === key) return h.crumb.p;
  const F = flood(R, b); let p = null;
  if (F.dist[a] * CELL > D(m, tg) * 1.45 + 1.2) { let c = a; for (let k = 0; k < 12 && F.prev[c] >= 0; k++) c = F.prev[c]; const q = R.at(c % R.nx, (c / R.nx) | 0); p = { x: q[0], z: q[1] }; }
  h.crumb = { key, p };
  return p;
}
// חדר שהתוכנית של הבית לא מחברת למדרגות (המרפסת ברמות 6 ו-8, למי שקנה אותן לבד): מעבר קצר וחשוך אליו, ובחזרה אל המדרגות.
// tg — לאן צריך להגיע בקומה הזאת. מחזיר true בזמן המעבר
export function hop(E, tg, dt = 1 / 60) {
  const h = house(E), m = me(E);
  if (!h || !m.in || m.climbing) return false;
  if (h.hopT) { h.hopT -= dt; if (h.hopT <= 0) { h.hopT = 0; E.api('ui').fade(false, 400); } return true; }
  if (!tg || (m.f !== tg.f && !h.hop)) return false;
  const R = reach(h); if (!R) return false;
  const c = nearCell(R, tg.x, tg.z), q = c < 0 ? null : R.at(c % R.nx, (c / R.nx) | 0);
  if (q && Math.hypot(q[0] - tg.x, q[1] - tg.z) < 1.7) return false;
  const b = balconyOf(h), z = tg.z - cfg.origin[1] - h.m.z0, p = b && b.f === m.f && z > b.y0 - 0.1 ? spot(E, 'balconyIn') : tg;
  if (!h.hop) h.hop = { x: m.x, z: m.z, f: m.f, h: 0 }; else if (!(m.f === tg.f && p !== tg)) h.hop = null;
  E.api('ui').fade(true, 1); homeApi(E).walkTo(p.x, p.z, p.h || 0, m.f);
  h.reach[m.f] = null; h.spots.clear(); h.crumb = null; h.hopT = 0.35;
  return true;
}
// המשימה נגמרה כשיוסף בחדר כזה — חזרה אל ראש המדרגות, שלא יישאר כלוא
export function hopBack(E) { const h = HC, p = h && h.hop; if (!p) return; h.hop = null; h.hopT = 0; const m = me(E); if (m.in && m.f === p.f) { homeApi(E).walkTo(p.x, p.z, p.h, p.f); h.reach[p.f] = null; } E.api('ui').fade(false, 300); }
// החלק של המרפסת שמגיעים אליו — [lo, hi] לאורך (מהרשת; לפני שעלו לקומה — הערכה לפי הדלת והרהיטים)
export function balconySeg(h) {
  const b = balconyOf(h); if (!b) return null;
  // מעל הדלת הראשית ברמות 7–8 יש גמלון שמכסה חלק מהמרפסת — לא שם
  const T = h.m.T, ped = T.grand || T.palace ? [h.m.doorX - (T.palace ? 3.1 : 2.4), h.m.doorX + (T.palace ? 3.1 : 2.4)] : null;
  const R = h.reach && h.reach[b.f], runs = [];
  if (R) {
    const row = Math.round((b.y1 - 0.5) / CELL); let run = null;
    for (let i = 0; i <= R.nx; i++) { const u = i * CELL; if (i < R.nx && R.ok[row * R.nx + i] && !(ped && u > ped[0] && u < ped[1])) { run = run || { lo: u }; run.hi = u; } else if (run) { runs.push(run); run = null; } }
  }
  if (!runs.length) {
    const cut = [...b.items.map((q) => [q.x0 - 0.34, q.x1 + 0.34]), ...(ped ? [ped] : [])].sort((p, q) => p[0] - q[0]); let lo = b.x0 + 0.36;
    for (const [p, q] of [...cut, [b.x1 - 0.36, 1e9]]) { if (p > lo + 0.1) runs.push({ lo, hi: p }); lo = Math.max(lo, q); }
  }
  const best = runs.sort((p, q) => (q.hi - q.lo) - (p.hi - p.lo))[0] || { lo: (b.x0 + b.x1) / 2, hi: (b.x0 + b.x1) / 2 };
  return { ...b, ...best };
}
function balconySpot(h, k, back, m = 0) {
  const b = balconySeg(h); if (!b) return null;
  return room(h, b.f, b.hi - b.lo > 2 * m ? lerp(b.lo + m, b.hi - m, k) : (b.lo + b.hi) / 2, b.y1 - back);
}
// שם → {x, z, y, h, f?} ; f קיים — בתוך הבית (מגיעים בדלת ובמדרגות)
export function spot(E, name) {
  const h = house(E);
  if (!h || !name) return null;
  if (typeof name === 'object') return { ...name, y: Number.isFinite(name.y) ? name.y : gY(E, name.x, name.z) };
  if (h.spots.has(name)) return h.spots.get(name);
  const d = h.info.door, o = SPOTS[name] ? SPOTS[name](h, d, E) : null;
  if (o) { if (!Number.isFinite(o.y)) o.y = gY(E, o.x, o.z); h.spots.set(name, o); }
  return o;
}
export const gY = (E, x, z) => { const w = E.api('world'); let g = w.raycastGround ? w.raycastGround(x, z) : NaN; if (!Number.isFinite(g)) g = w.heightAt(x, z); return Number.isFinite(g) ? g : 0; };
const wallZ = (h) => cfg.origin[1] + h.m.z1;
const LIGHT = { x: 207.5, z: 2050 }; // המגדלור (POI lighthouse) — כיוון המבט מהמרפסת
export const toLight = (p) => headingOf(LIGHT.x - p.x, LIGHT.z - p.z);
const SPOTS = {
  door: (h, d) => ({ x: d.x, z: d.z, h: 0 }),
  yard: (h, d) => ({ x: d.x - 0.4, z: d.z + 0.9, h: Math.PI }), // על הדשא מול הדלת, הגב לבית
  park: () => ({ ...lot(-12.6, 0.4), h: Math.PI / 2 }),    // סוף השביל, ליד המוסך של הבית
  drop0: (h, d) => ({ x: d.x + 1.9, z: d.z + 0.3, h: 0 }), drop1: (h, d) => ({ x: d.x + 2.7, z: d.z + 0.5, h: 0 }), drop2: (h, d) => ({ x: d.x + 3.4, z: d.z + 0.2, h: 0 }),
  panel: (h) => ({ x: h.info.doorIn.x - 0.98, z: wallZ(h) + 0.16, y: h.base + 0.75, h: Math.PI }),
  panelStand: (h, d) => ({ x: h.info.doorIn.x - (h.m.T.grand ? 2.2 : 1.45), z: wallZ(h) + 0.95, h: 0 }),
  pile: (h) => ({ ...lot(h.m.x0 - 0.4 + h.m.W * 0.1, h.m.z1 + 5.6), h: 0 }),
  lift: (h) => ({ ...lot(h.m.x0 + h.m.W * 0.26, h.m.z1 + 2.1), h: 0 }),
  entry: (h) => ({ ...room(h, 0, h.m.doorX, h.m.D - 1.5), h: 0 }),
  mat: (h) => ({ ...room(h, 0, h.m.doorX, h.m.D - 0.75), h: Math.PI }),
  bed: (h) => { const b = bedOf(h); return b && { ...room(h, b.f, b.it.ap ? b.it.ap[0] : b.cu, b.it.ap ? b.it.ap[1] : b.it.y1 + 0.42), h: 0 }; },
  bedTop: (h) => { const b = bedOf(h); if (!b) return null; const p = room(h, b.f, b.cu, b.cv + 0.05); return { ...p, y: p.y + 0.5, h: 0 }; },
  table: (h) => { const t = tableOf(h); return t && { ...room(h, 0, t.cu, t.cv), h: 0 }; },
  scope: (h) => { const p = balconySpot(h, 0.12, 0.42); return p && { ...p, h: toLight(p) }; },
  scopeStand: (h) => { const p = balconySpot(h, 0.12, 0.42); if (!p) return null; const a = toLight(p); return { ...p, x: p.x - Math.sin(a) * 0.75, z: p.z + Math.cos(a) * 0.75, h: a }; },
  chair: (h) => { const p = balconySpot(h, 0.6, 0.6, 0.15); return p && { ...p, h: 3.75 }; }, // הפנים החוצה, אל המפרץ (בין המעקה למגדלור)
  balconyIn: (h) => { const b = balconyOf(h); if (!b) return null; const gp = h.g[b.f].gaps.find((q) => q.r.some((r) => r.t === 'balcony')); return { ...room(h, b.f, gp ? (gp.a + gp.b) / 2 : (b.x0 + b.x1) / 2, b.y0 + 0.6), h: Math.PI }; },
  pad: (h, d, E) => { const p = h.L.pad; return p && { ...lot(p.x, p.z), y: padTop(E, p), h: 0, r: p.r }; },
  crate: (h) => { const p = h.L.pad; return p && { ...lot(p.x - p.r - 2.9, p.z + 1.8), h: Math.PI / 2 }; },
};
for (let i = 0; i < 4; i++) SPOTS['lamp' + i] = (h) => { const p = h.L.pad; if (!p) return null; const a = [-2.45, -0.72, 0.72, 2.45][i]; return { ...lot(p.x + Math.cos(a) * (p.r + 0.55), p.z + Math.sin(a) * (p.r + 0.55)), h: 0 }; };
// גובה המנחת — אותו חישוב של shell.js (הנקודה הגבוהה מתחתיו + 25 ס"מ)
function padTop(E, P) {
  const w = E.api('world'); let mx = -1e9;
  for (let x = P.x - P.r; x <= P.x + P.r + 1e-6; x += 1) for (let z = P.z - P.r; z <= P.z + P.r + 1e-6; z += 1) { const q = lot(x, z); mx = Math.max(mx, w.heightAt(q.x, q.z)); }
  return mx + 0.25;
}
// מקום ליד השולחן: side 0–3 (צפון, דרום, מערב, מזרח), k לאורך — מחוץ לכיסאות, ופונה אל השולחן
export function byTable(E, side, k = 0.5, off = 0.78) {
  const h = house(E), t = h && tableOf(h);
  if (!t) return null;
  const { it } = t, W = h.H.walker && h.H.walker();
  const at = (o) => (side === 0 ? [lerp(it.x0, it.x1, k), it.y0 - o] : side === 1 ? [lerp(it.x0, it.x1, k), it.y1 + o] : side === 2 ? [it.x0 - o, lerp(it.y0, it.y1, k)] : [it.x1 + o, lerp(it.y0, it.y1, k)]);
  let p = null;
  for (const o of [off, off + 0.15, off - 0.12, off + 0.3, off + 0.5]) { const [u, v] = at(o); p = room(h, 0, u, v); if (!W || W.free(p.x, p.z, 0)) break; }
  const c = room(h, 0, t.cu, t.cv);
  return { ...p, h: headingOf(c.x - p.x, c.z - p.z) };
}

// ---------- איפה יוסף (גם בתוך הבית) ----------
export function me(E) {
  const h = homeApi(E), W = h && h.inside() && h.walker ? h.walker() : null;
  if (W) return { x: W.x, z: W.z, y: W.y, f: W.f, h: W.yaw, in: true, climbing: !!W.climbing };
  const p = E.pos();
  return { x: p.x, z: p.z, y: p.y || gY(E, p.x, p.z), h: p.heading || 0, in: false, vid: p.vid };
}
export const inside = (E) => { const h = homeApi(E); return !!(h && h.inside()); };
// מציבים את יוסף (בחוץ — teleport; בפנים — ההולך של הבית)
export function putYosef(E, p) {
  const m = me(E);
  if (m.in) { if (m.climbing) return; if (D(m, p) > 0.03 || Math.abs(wrap(m.h - (p.h || 0))) > 0.03 || (p.f || 0) !== m.f) homeApi(E).walkTo(p.x, p.z, p.h || 0, p.f || 0); return; }
  const q = E.pos();
  if (q.vid) return;
  if (D(q, p) > 0.05 || Math.abs(wrap((q.heading || 0) - (p.h || 0))) > 0.05) player(E).teleport(p.x, p.z, p.h || 0);
}
export function lock(E, on) { const P = player(E); if (P && P.setControlEnabled && !(inside(E) && !on)) P.setControlEnabled(!on); cine(on); }
// מסך סצנה: פסים שחורים, בלי מפה, מקשים והנחיות (המצב 'cine' של הממשק)
export function cine(on) {
  if (typeof document === 'undefined') return;
  const r = document.querySelector('.tcui'); if (!r) return;
  if (!document.getElementById('tc-ch8-css')) { const s = document.createElement('style'); s.id = 'tc-ch8-css'; s.textContent = ".tcui[data-ch8] .actprompt,.tcui[data-ch8] .helpl,.tcui[data-ch8] .objective{opacity:0!important}.tcui[data-ch8] .subs{bottom:15vh!important}.tcui[data-ch8] .toasts{top:11.5vh!important}"; document.head.appendChild(s); }
  if (on) { if (!r.dataset.hud) { r.dataset.hud = 'cine'; r.dataset.ch8 = '1'; } } else if (r.dataset.ch8) { delete r.dataset.ch8; if (r.dataset.hud === 'cine') r.dataset.hud = ''; }
}

// לאן ללכת עכשיו כדי להגיע ל-tg: הדלת, המדרגות, או המקום עצמו → { x, z, y, label, text, door?, stairs?, here? }
export function guide(E, tg) {
  const m = me(E), h = house(E);
  if (!h || !tg) return { x: tg ? tg.x : m.x, z: tg ? tg.z : m.z, y: tg ? tg.y : m.y, here: true };
  const want = tg.f != null;
  if (want && !m.in) { const d = spot(E, 'door'); return { x: d.x, z: d.z, y: d.y, label: 'הדלת', text: 'היכנס הביתה בדלת', door: true }; }
  if (!want && m.in) {
    if (m.f > 0) return stairs(h, m, 'down');
    const d = spot(E, 'mat'), c = crumb(h, m, d); return { x: d.x, z: d.z, y: d.y, label: 'הדלת', text: 'צא החוצה בדלת', door: true, mx: c ? c.x : undefined, mz: c ? c.z : undefined }; // הסמן — בפתח הבא בדרך אל הדלת, ולא מאחורי הקיר
  }
  if (want && m.f !== tg.f) { reach(h); return stairs(h, m, m.f < tg.f ? 'up' : 'down'); }
  if (want) { const c = crumb(h, m, tg); if (c) return { x: tg.x, z: tg.z, y: tg.y, here: true, mx: c.x, mz: c.z }; }
  return { x: tg.x, z: tg.z, y: tg.y, here: true };
}
function stairs(h, m, dir) {
  const st = h.m.st, f = dir === 'up' ? m.f : m.f - 1;
  if (!st) return { x: m.x, z: m.z, y: m.y, here: true };
  const [sx, sy, sw, sl] = st, up = f % 2 === 0, u = sx + f * (sw + 0.12) + sw / 2; // כמו flights ב-interior8
  const bottom = up ? sy + sl + 0.5 : sy - 0.5, top = up ? sy - 0.5 : sy + sl + 0.5;
  let p = room(h, m.f, u, dir === 'up' ? bottom : top);
  // הנקודה הפנויה הקרובה — אותה ספירלה של walker8.nearestFree (שם מתחילים לטפס)
  const W = h.H.walker && h.H.walker();
  if (W && !W.free(p.x, p.z, m.f)) out: for (let k = 1; k < 20; k++) for (let a = 0; a < 16; a++) { const x = p.x + Math.cos((a / 16) * Math.PI * 2) * k * 0.12, z = p.z + Math.sin((a / 16) * Math.PI * 2) * k * 0.12; if (W.free(x, z, m.f)) { p = { ...p, x, z }; break out; } }
  return { x: p.x, z: p.z, y: p.y, label: 'המדרגות', text: dir === 'up' ? 'עלה במדרגות' : 'רד במדרגות', stairs: true, near: D(m, p) < 1.25 };
}

// ---------- המצלמה ----------
function wallsAt(h, f) { const g = h.g[f]; if (!g) return []; if (!g._seg) { const ox = cfg.origin[0] + h.m.x0, oz = cfg.origin[1] + h.m.z0; g._seg = [...g.walls.filter((w) => !w.bal), ...g.outer.filter((w) => !w.rail && w.room !== 'balcony')].map((w) => [ox + w.x0, oz + w.y0, ox + w.x1, oz + w.y1]); if (f > 0) { const b = g.rooms.find((r) => r.t === 'balcony'); if (b) { /* הקיר בין הבית למרפסת — נחשב קיר (הדלת צרה) */ g._seg.push([ox + b.x0, oz + b.y0, ox + b.x1, oz + b.y0]); } } } return g._seg; }
function cutK(ax, az, bx, bz, s) { // חיתוך של קטע המבט עם קיר: k בין 0 ל-1 (מ-a), או 1
  const rx = bx - ax, rz = bz - az, sx = s[2] - s[0], sz = s[3] - s[1], den = rx * sz - rz * sx;
  if (Math.abs(den) < 1e-9) return 1;
  const t = ((s[0] - ax) * sz - (s[1] - az) * sx) / den, u = ((s[0] - ax) * rz - (s[1] - az) * rx) / den;
  return t > 0 && t < 1 && u >= -0.02 && u <= 1.02 ? t : 1;
}
// מקרב את המצלמה עד לפני הקיר. in: קומה (בפנים) או null (בחוץ: בניינים + הבית עצמו)
export function fit(E, c, f) {
  const h = house(E), L = Math.hypot(c.x - c.lx, c.z - c.lz, c.y - c.ly);
  let k = 1;
  if (f != null && h) for (const s of wallsAt(h, f)) k = Math.min(k, cutK(c.lx, c.lz, c.x, c.z, s));
  else {
    if (h) for (const s of h.L.sites) {
      if (Math.min(c.y, c.ly) > h.base + s.nf * s.fh) continue;
      const [x0, z0, x1, z1] = [cfg.origin[0] + s.x0, cfg.origin[1] + s.z0, cfg.origin[0] + s.x1, cfg.origin[1] + s.z1];
      if (c.lx > x0 && c.lx < x1 && c.lz > z0 && c.lz < z1) continue; // מסתכלים על הבית עצמו
      for (const q of [[x0, z0, x1, z0], [x1, z0, x1, z1], [x1, z1, x0, z1], [x0, z1, x0, z0]]) k = Math.min(k, cutK(c.lx, c.lz, c.x, c.z, q));
    }
    try { const C = E.api('city'), r = C.raycast({ x: c.lx, y: c.ly, z: c.lz }, { x: (c.x - c.lx) / L, y: (c.y - c.ly) / L, z: (c.z - c.lz) / L }, L); if (r && r.point) k = Math.min(k, Math.hypot(r.point.x - c.lx, r.point.y - c.ly, r.point.z - c.lz) / L); } catch { /* */ }
  }
  if (k >= 1) return { ...c, k: 1 };
  const kk = Math.max(0.25, k - 0.3 / L);
  return { ...c, x: lerp(c.lx, c.x, kk), y: lerp(c.ly, c.y, kk), z: lerp(c.lz, c.z, kk), fov: clamp((c.fov || 45) / Math.max(0.55, kk), 20, 74), k };
}
// מצלמה בפינת החדר (בפנים): הפינה שממנה רואים הכי טוב את הנקודה p — לא בתוך ארון ולא דרך קיר
export function roomCam(E, p, o = {}) {
  const h = house(E), g = h && h.g[p.f]; if (!g) return null;
  const u = p.x - cfg.origin[0] - h.m.x0, v = p.z - cfg.origin[1] - h.m.z0, r = g.rooms.find((q) => u > q.x0 && u < q.x1 && v > q.y0 && v < q.y1);
  if (!r) return null;
  const tall = g.items.filter((q) => q.h > 1.2 && q.k !== 'stairs'), inT = (a, b, m) => tall.some((q) => a > q.x0 - m && a < q.x1 + m && b > q.y0 - m && b < q.y1 + m);
  let best = null;
  for (const [cu, cv] of [[r.x0, r.y0], [r.x1, r.y0], [r.x1, r.y1], [r.x0, r.y1]]) for (const s of [0.45, 0.9]) {
    const a = cu + (cu === r.x0 ? s : -s), b = cv + (cv === r.y0 ? s : -s), d = Math.hypot(a - u, b - v);
    if (inT(a, b, 0.25)) continue;
    let bad = 0; for (let k = 0.1; k < 0.95; k += 0.1) if (inT(lerp(a, u, k), lerp(b, v, k), 0.1)) bad++;
    const sc = Math.min(d, 3.6) - bad * 1.5 - s * 0.2; if (!best || sc > best.sc) best = { sc, a, b };
  }
  if (!best) return null;
  return { x: cfg.origin[0] + h.m.x0 + best.a, z: cfg.origin[1] + h.m.z0 + best.b, y: p.y + (o.up || 1.75), lx: p.x, ly: p.y + (o.ly || 0.95), lz: p.z, fov: o.fov || 60 };
}
const CK = ['x', 'y', 'z', 'lx', 'ly', 'lz', 'fov'];
export function camera(E) {
  let a = null, b = null, t = 0, T = 0, on = false, fn = null;
  const put = (s) => { on = true; player(E).cameraCut({ x: s.x, y: s.y, z: s.z, lx: s.lx, ly: s.ly, lz: s.lz, fov: s.fov || 48, duration: 1e6, then: 'hold', hard: true }); };
  const now = () => { if (fn) return fn(T ? clamp(t / T) : t, t); if (!b) return a; const k = smooth(t / T), o = {}; for (const q of CK) o[q] = lerp(a[q] ?? 48, b[q] ?? a[q] ?? 48, k); return o; };
  return {
    hold(s) { a = s; b = fn = null; t = 0; put(a); },
    go(s1, s2, sec) { a = s1; b = s2; fn = null; t = 0; T = Math.max(0.05, sec); put(now()); },
    track(f, sec) { fn = f; a = b = null; t = 0; T = sec || 0; put(now()); },
    tick(dt) { if (!on || (!b && !fn)) return; t += dt; put(now()); },
    end() { if (!on) return; on = false; a = b = fn = null; try { player(E).cameraCut(null); } catch { /* */ } },
    on: () => on,
  };
}

// ---------- הבמה: אחת למשימה, נמחקת לבד כשהמשימה נגמרת (גם בכישלון, הפסקה וטעינה) ----------
let ST = null;
export const stageNow = () => ST;
export function stage(E, M) {
  const c = REAL.rt(E);
  if (ST && ST.id === M.id && ST.rt === c) return ST;
  if (ST) ST.dispose();
  const root = new THREE.Group(); root.name = 'ch8';
  E.api('render').add(root);
  const s = {
    id: M.id, E, M, rt: c, root, actors: new Map(), props: new Map(), undo: new Map(), cars: new Map(), t: 0, data: {}, loops: new Map(),
    cam: camera(E),
    // דמות: id — מזהה הסיפור (yoni) · o: {x,z,y,h,state,npc,look}
    actor(id, o = {}) { let a = s.actors.get(id); if (!a) { a = makeActor(s, id, o); if (a) s.actors.set(id, a); } else if (o.x != null) a.place(o); return a; },
    drop(id) { const a = s.actors.get(id); if (a) { s.actors.delete(id); a.dispose(); } },
    clear(keep = []) { for (const id of [...s.actors.keys()]) if (!keep.includes(id)) s.drop(id); },
    // חפץ של הבמה (תפאורה — לא מה שיוסף סוחב): נשאר עד סוף המשימה
    prop(name, kind, opts, p) { let q = s.props.get(name); if (!q) { q = makeProp(kind, opts || {}); s.props.set(name, q); root.add(q.group); } if (p) { q.group.position.set(p.x, Number.isFinite(p.y) ? p.y : gY(E, p.x, p.z), p.z); q.group.rotation.set(0, -(p.h || 0), 0); } return q; },
    unprop(name) { const q = s.props.get(name); if (q) { s.props.delete(name); q.dispose(); } },
    on(name, undo) { if (!s.undo.has(name)) s.undo.set(name, undo); },
    off(name) { const f = s.undo.get(name); if (f) { s.undo.delete(name); f(); } },
    loop(name, id, vol = 0.6, p) { if (s.loops.has(name)) return; try { s.loops.set(name, E.api('audio').play(id, { loop: true, volume: vol, ...(p || {}) }) || 0); } catch { /* */ } },
    unloop(name) { const h2 = s.loops.get(name); s.loops.delete(name); if (h2) { try { E.api('audio').stop(h2); } catch { /* */ } } },
    tick(dt) { s.t += dt; for (const a of s.actors.values()) a.step(dt); s.cam.tick(dt); },
    dispose() {
      if (ST === s) ST = null;
      removeFx(s.fx);
      s.cam.end(); cine(false); hopBack(E);
      for (const f of s.undo.values()) { try { f(); } catch { /* */ } }
      s.undo.clear();
      for (const n of [...s.loops.keys()]) s.unloop(n);
      s.clear();
      for (const q of s.props.values()) q.dispose();
      s.props.clear();
      for (const v of s.cars.values()) { try { if (E.api('player').vehicle() !== v) E.api('vehicles').despawn(v); } catch { /* */ } }
      E.api('render').remove(root); root.removeFromParent();
      overlay(null);
    },
  };
  { const N = REAL.npcOf(E); try { const q = N && N.companion && N.companion(); if (q && q.want === false) N.companion({ with: true }); } catch { /* */ } } // שמירה באמצע סצנה
  s.fx = addFx({ frame: () => { if (REAL.cur() !== s.rt) s.dispose(); else for (const a of s.actors.values()) a.frame(); } });
  ST = s;
  return s;
}

// ---------- דמות ----------
const RATE = 5.5; // רד'/ש — סיבוב הגוף
function makeActor(s, id, o) {
  const E = s.E, N = REAL.npcOf(E);
  if (!N) return null;
  const npc = o.npc || id;
  // יוני הוא גם "החבר לדרך" (companion.js) — בזמן הסצנה אנחנו מובילים אותו, ובסוף הוא חוזר ללכת עם יוסף
  if (npc === 'yoni') { const g = N.get('yoni'); if (g && o.x == null) o = { ...o, x: g.x, z: g.z, h: g.heading }; try { N.despawn('yoni'); N.companion({ with: false }); N.despawn('yoni'); } catch { /* */ } }
  const p = { x: o.x, z: o.z, y: o.y, h: o.h || 0 };
  if (!N.spawn(npc, { x: p.x, z: p.z, y: Number.isFinite(p.y) ? p.y : undefined, heading: p.h, state: o.state === 'sit' ? 'sit' : 'stand', look: o.look })) return null;
  const q = { x: p.x, z: p.z, y: p.y, heading: p.h, state: o.state || 'stand', speed: 1.3 };
  let path = null, i = 0, want = p.h, done = null, sit = o.state === 'sit', gT = 0, gK = null, look = null, hold = null, hz = 0.34, hy = 1.0;
  const fy = Number.isFinite(p.y);
  N.follow(npc, () => q);
  const a = {
    id, npc, q, sit: () => sit,
    place(z) { if (z.state) sit = z.state === 'sit'; q.x = z.x; q.z = z.z; if (Number.isFinite(z.y)) q.y = z.y; want = q.heading = z.h || 0; path = null; q.state = sit ? 'sit' : 'stand'; },
    // pts: [{x,z,y?}] · face — לאן פונים בסוף
    walk(pts, w = {}) { path = pts.slice(); i = 0; q.speed = w.speed || 1.35; done = { face: w.face, then: w.then }; q.state = 'walk'; sit = false; },
    walking: () => !!path,
    face(h2) { want = h2; },
    faceTo(p2) { want = headingOf(p2.x - q.x, p2.z - q.z); },
    lookAt(p2) { look = p2; if (p2) N.lookAt(npc, p2.x, p2.y, p2.z); else N.lookAt(npc, null); },
    talk(on) { N.talk(npc, on); },
    gesture(k, sec = 1.8) {
      gT = sec; gK = k;
      if (k === 'point' || k === 'give') N.point(npc, true); else if (k === 'wave' || k === 'welcome') N.wave(npc, true); else if (k === 'watch') N.gesture(npc, 'watch', sec); else if (k === 'brace') N.gesture(npc, 'brace', sec); else N.gesture(npc, 'thanks', Math.min(sec, 1.4));
    },
    hold(prop, o2 = {}) { hold = prop; hz = o2.z ?? 0.36; hy = o2.y ?? 1.0; if (prop) s.root.add(prop.group); },
    held: () => hold,
    head() { return { x: q.x + Math.sin(q.heading) * 0.06, z: q.z - Math.cos(q.heading) * 0.06, y: (Number.isFinite(q.y) ? q.y : gY(E, q.x, q.z)) + (sit ? 1.16 : 1.6) }; },
    step(dt) {
      if (gT > 0 && (gT -= dt) <= 0) { if (gK === 'point' || gK === 'give') N.point(npc, false); if (gK === 'wave' || gK === 'welcome') N.wave(npc, false); gK = null; }
      if (path) {
        let st = q.speed * dt;
        while (path && st > 0) {
          const w = path[i], dx = w.x - q.x, dz = w.z - q.z, d = Math.hypot(dx, dz);
          if (d > 0.02) want = headingOf(dx, dz);
          if (d <= st) { q.x = w.x; q.z = w.z; if (Number.isFinite(w.y)) q.y = w.y; st -= d; if (++i >= path.length) { path = null; q.state = 'stand'; if (done.face != null) want = done.face; if (done.then) done.then(a); } }
          else { q.x += (dx / d) * st; q.z += (dz / d) * st; if (Number.isFinite(w.y) && Number.isFinite(q.y)) q.y += (w.y - q.y) * (st / d); st = 0; }
        }
      }
      const e = wrap(want - q.heading), r = (path ? RATE : RATE * 0.55) * dt;
      q.heading = wrap(q.heading + clamp(e, -r, r));
      if (!fy) q.y = undefined;
    },
    frame() {
      if (!hold) return;
      const g = N.get(npc); if (!g) return;
      hold.group.position.set(g.x + Math.sin(g.heading) * hz, g.y + hy, g.z - Math.cos(g.heading) * hz);
      hold.group.rotation.set(0, -g.heading, 0);
    },
    dispose() { try { N.follow(npc, null); N.wave(npc, false); N.point(npc, false); N.lookAt(npc, null); if (npc === 'yoni' && !fy) { N.companion({ with: true }); return; } N.despawn(npc); if (npc === 'yoni') N.companion({ with: true }); } catch { /* */ } },
  };
  if (look) a.lookAt(look);
  return a;
}
export { LOOKS, REAL };

// ---------- שכבה על המסך: עדשת הטלסקופ, אור כחול בחלונות ----------
let ov = null;
export function overlay(kind, k = 1) {
  if (typeof document === 'undefined') return;
  if (!kind) { if (ov) ov.style.display = 'none'; return; }
  if (!ov) { ov = document.createElement('div'); ov.className = 'tc-ch8'; ov.style.cssText = 'position:absolute;inset:0;pointer-events:none;z-index:0'; const r = document.querySelector('.tcui'); if (r) r.prepend(ov); else document.body.appendChild(ov); } // מתחת לכתוביות
  ov.style.display = '';
  const key = kind + Math.round(k * 24);
  if (ov.dataset.k === key) return;
  ov.dataset.k = key;
  if (kind === 'scope') ov.style.background = `radial-gradient(circle at 50% 50%, rgba(120,160,190,.05) 0, rgba(0,0,0,0) ${26 * k}vmin, rgba(0,0,0,.55) ${39 * k}vmin, #020304 ${41 * k}vmin)`;
  else if (kind === 'blue') ov.style.background = `linear-gradient(90deg, rgba(40,90,255,${0.46 * k}) 0, rgba(40,90,255,${0.05 * k}) 34%, rgba(40,90,255,${0.05 * k}) 66%, rgba(40,90,255,${0.46 * k}) 100%)`;
  else if (kind === 'warm') ov.style.background = `radial-gradient(ellipse at 24% 42%, rgba(255,176,92,${0.3 * k}) 0, rgba(255,150,70,${0.12 * k}) 38%, rgba(255,150,70,0) 68%)`;
  else if (kind === 'black') ov.style.background = `rgba(2,3,4,${k})`;
}

// ---------- עזרים לעולם ----------
export function setTod(E, h, next = false) { const C = E.api('core'), t = C.time(); C.setTime(h, next || h < t.tod - 0.01 ? t.day + 1 : t.day); }
// מאותו רגע אל הערב של אותו יום: רק קדימה, ובלי להיכנס לשבת (ביום שישי הערב נעצר לפני השקיעה)
export function eveSpan(t, [a, b]) { const lim = isShabbat(t.day, 23) ? SUNSET - 1.5 : 23.5, b1 = Math.max(t.tod, Math.min(b, lim)); return [Math.max(t.tod, Math.min(a, b1 - (b - a))), b1]; }
// שעון איטי בזמן נסיעה ארוכה (שהערב לא יהפוך לחצות) — חוזר בסוף
export function slowClock(s, k) { const C = s.E.api('core'); try { C.setTimeScale(k); s.on('clock', () => C.setTimeScale(1)); } catch { /* */ } }
// חלונות הבית חשוכים / נדלקים: עוטף את המדים של חומר הבית (home כותב בהם בכל פריים)
export function houseDark(s, k) {
  const U = HOME_UNIFORMS.uWindowGlow;
  if (s.data.dark == null) {
    let base = U.value;
    Object.defineProperty(U, 'value', { configurable: true, enumerable: true, get: () => base * (s.data.dark ?? 1), set: (v) => { base = v; } });
    s.on('dark', () => { delete U.value; U.value = base; Object.defineProperty(U, 'value', { value: base, writable: true, configurable: true, enumerable: true }); s.data.dark = null; });
  }
  s.data.dark = k;
}
// ערפל סמיך סביב הבית: צפיפות הערפל של הסצנה (render כותב אותה לפני כל ציור), ושמיים אפורים
export function thickFog(s, k) {
  const R = s.E.api('render'), fog = R.scene().fog;
  if (!fog) return;
  if (s.data.fog == null) {
    let base = fog.density;
    s.data.fog = 0;
    Object.defineProperty(fog, 'density', { configurable: true, enumerable: true, get: () => (s.data.fogAbs != null ? s.data.fogAbs : base + (s.data.fog || 0)), set: (v) => { base = v; } });
    R.setWeather('fog', 6);
    try { s.E.api('missions').setFlag('home_fog', true); } catch { /* */ }
    s.on('fog', () => { Object.defineProperty(fog, 'density', { value: base, writable: true, configurable: true, enumerable: true }); s.data.fog = s.data.fogAbs = null; R.setWeather('clear', 5); try { s.E.api('missions').setFlag('home_fog', false); } catch { /* */ } });
  }
  s.data.fog = k;
}
export const house8Mesh = (E, name) => { const g = E.api('render').scene().getObjectByName('house8'); return g ? g.getObjectByName(name) : null; };
export { cfg as CFG };
