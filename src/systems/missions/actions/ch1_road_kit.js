// ערכה לאירועי הדרך (ch1_road_shows.js): שלד של אירוע, מקום מתאים על המסלול, רכב שנוסע בנתיב, להקה (רשת אחת שזזה), התחמקות מרכבים, שלט.
// מטרים, Y למעלה, heading: קדימה = (sin h, -cos h), ימינה = (cos h, sin h).
import * as THREE from 'three';
import { addFx, removeFx, sceneGroup, groundY, headingOf, clamp } from '../jobs/fx.js';
import { runLengths, progressOn } from '../roadnet.js';
import { PED_CROWDS } from '../../../shared/ped_crowds.js';
import { makePedMeshes, pedBody, putPed, PED_ATTRS, F } from '../../peds/mesh.js';
import { along } from './ch7_kit.js';

export { groundY, headingOf, clamp, along, runLengths };
export function rand(seed) { let s = seed >>> 0 || 1; return () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
export const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
export const D = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
export const rel = (at, r, f) => ({ x: at.x + Math.cos(at.h) * r + Math.sin(at.h) * f, z: at.z + Math.sin(at.h) * r - Math.cos(at.h) * f, h: at.h });
export const smooth = (k) => { k = clamp(k, 0, 1); return k * k * (3 - 2 * k); };
export const sound = (E, id, at, volume = 0.8) => { try { E.api('audio').play(id, at ? { x: at.x, z: at.z, y: 1, volume } : { volume }); } catch { /* */ } };
export const night = (E) => { const h = E.tod(); return h >= 19 || h < 5.5 ? 1 : h > 17.5 ? (h - 17.5) / 1.5 : h < 6.5 ? 6.5 - h : 0; };

// ---------- השלד ----------
// d: { at() → {x,z}, step(dt, info) → true כשנגמר, draw(real)?, passed()?, gone()?, dispose()? }.
// בזמן משימה tick נקרא בכל צעד; אחריה המנוע קורא פעם בחצי שנייה — ואז הצעדים רצים מהפריים, לפי שעון המשחק (עצירה עוצרת גם אותם)
export function makeShow(E, d) {
  let coarse = false, last = 0, dead = false, info = {};
  const step = (dt) => { try { if (d.step(dt, info)) S.over = true; } catch (e) { S.over = S.broken = true; console.warn('road show', e); } };
  const fx = addFx({ frame(real) {
    if (coarse && !S.broken) { const t = E.time(), dt = Math.min(0.1, t - last); last = t; if (dt > 0) step(dt); }
    if (d.draw) d.draw(real);
  } });
  const S = {
    at: d.at, over: false, broken: false, leave: false,
    tick(dt, i) { info = i || {}; coarse = dt > 0.12; last = E.time(); if (!coarse && !S.broken) step(dt); return S.broken || (d.gone && d.gone()) ? 'gone' : S.over; },
    dispose() { if (dead) return; dead = true; removeFx(fx); if (d.dispose) d.dispose(); },
  };
  if (d.passed) S.passed = d.passed;
  S.dead = () => dead;
  if (globalThis.__TC3D) globalThis.__TC3D.roadShow = S; // רק ב-?test (tests/missions/road_shows.mjs)
  return S;
}

// ---------- הכביש ----------
const DEG = new WeakMap(); // כמה רחובות נפגשים בכל צומת
function junctions(net) {
  let l = DEG.get(net); if (l) return l;
  const n = new Map(); for (const e of net.edges) if (e.a !== e.b) for (const k of [e.a, e.b]) n.set(k, (n.get(k) || 0) + 1);
  DEG.set(net, l = net.nodes.filter((q) => (n.get(q.id) || 0) > 2 && Number.isFinite(q.x)));
  return l;
}
export const nearJunction = (net, x, z, r) => junctions(net).some((q) => Math.abs(q.x - x) < r && Math.abs(q.z - z) < r && Math.hypot(q.x - x, q.z - z) < r);
export function roadAt(E, x, z) {
  const net = E.env().net, q = net.count ? net.nearest(x, z, { maxDist: 16 }) : null; if (!q) return null;
  const c = net.classes[q.cls] || {}, hw = (c.width || 10) / 2, n = c.lanes || 1;
  return { cls: q.cls, bridge: q.bridge, hw, n, lane: n === 1 ? hw * 0.44 : hw - (hw * 0.92) / n / 2 - 0.3, inner: n === 1 ? hw * 0.44 : (hw / n) * 0.55 }; // lane — מרכז הנתיב הימני, inner — הפנימי
}
function inRing(ring, x, z) { let c = false; for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) { const a = ring[i], b = ring[j]; if ((a[1] > z) !== (b[1] > z) && x < ((b[0] - a[0]) * (z - a[1])) / (b[1] - a[1]) + a[0]) c = !c; } return c; }
/** אין שם מים, בניין, קיר או גובה אחר מ-y0 */
export function free(E, x, z, r = 0.6, y0 = null) {
  if (E.isWater(x, z)) return false;
  const C = E.api('city');
  try {
    if (C.polysNear) for (const p of C.polysNear(x, z, r)) { if (inRing(p.ring, x, z)) return false; for (let a = 0; a < 6.2; a += 1.05) if (inRing(p.ring, x + Math.cos(a) * r, z + Math.sin(a) * r)) return false; }
    if (C.collidersNear && C.collidersNear(x, z, r).length) return false;
  } catch { /* */ }
  return y0 == null || Math.abs(E.api('world').heightAt(x, z) - y0) < 1.3;
}
/** מקום על המסלול: ישר (גם הדרך אליו), לא גשר, לא מים, לא בצומת, ופנוי עד side מ' מאבן השפה בצדדים sides. בודק מ-from עד to מטרים לפני השחקן; כביש מהיר — רק אם אין אחר */
export function spot(ctx, o) {
  const { E } = ctx, net = E.env().net, W = E.api('world'), C = E.api('city');
  for (const [sight, fast] of o.highway === false ? [[64, false], [34, false]] : [[64, false], [34, false], [64, true]]) for (let m = o.from; m <= o.to; m += 9) {
    const q = ctx.ahead(m, 0), a = ctx.ahead(m - 14, 0), b = ctx.ahead(m + 14, 0); if (!q || !a || !b) break;
    if (Math.abs(wrap(a.h - b.h)) > (o.bend || 0.22)) continue;
    // רואים אותו מרחוק: הדרך אליו ישרה (sight מטרים), לא מיד אחרי פנייה
    const e = ctx.ahead(m - sight, 0), c = ctx.ahead(m - sight / 2, 0); if (Math.abs(wrap(e.h - q.h)) > 0.3 || Math.abs(wrap(c.h - q.h)) > 0.3) continue;
    const R = roadAt(E, q.x, q.z); if (!R || R.bridge || (R.cls === 'highway') !== fast || R.hw * 2 < (o.minW || 0)) continue;
    if (nearJunction(net, q.x, q.z, o.junction || 24)) continue;
    const y = W.heightAt(q.x, q.z); { let hid = false; for (const back of [30, 50]) { const v = ctx.ahead(m - back, 0), yv = W.heightAt(v.x, v.z) + 3.2; for (const f of [0.25, 0.5, 0.75]) { const c2 = ctx.ahead(m - back * (1 - f), 0); if (W.heightAt(c2.x, c2.z) > yv + (y + 0.8 - yv) * f) hid = true; } } if (hid) continue; } // לא מאחורי ראש של עלייה
    const up = C.heightOnRoad ? C.heightOnRoad(q.x, q.z) : null;
    if (E.isWater(q.x, q.z) || (up != null && Math.abs(up - y) > 0.8)) continue;
    const ok = (s) => { for (let r = R.hw + 0.8; r <= R.hw + (o.side || 3); r += 1.1) for (const f of o.along || [0]) { const p = rel(q, s * r, f); if (!free(E, p.x, p.z, 0.45, y)) return false; } return true; };
    const sides = [1, -1].filter(ok);
    if (o.both ? sides.length < 2 : !sides.length) continue;
    if (C.parkedClear) { const l = []; for (let f = -8; f <= 8; f += 4) for (const s of [1, -1]) l.push(rel(q, s * (R.hw - 1), f)); try { C.parkedClear(l, 3.5); } catch { /* */ } }
    return { ...q, ...R, h: q.h, y, side: sides[0], sides, m };
  }
  return null;
}

// ---------- רכב של אירוע: נוסע לאורך קו, off מטרים ימינה ממנו ----------
const LIST = [];
export const cars = (E) => { const V = E.api('vehicles'); return V.listInto ? V.listInto(LIST) || LIST : V.list(); };
export function roadCar(E, type, pts, s0, off, o = {}) {
  const V = E.api('vehicles'), L = runLengths(pts), p = along(pts, L, s0), h = p.heading;
  const vid = V.spawn(type, { x: p.x + Math.cos(h) * off, z: p.z + Math.sin(h) * off, heading: h }, { driver: 'ai', color: o.color, livery: o.livery });
  if (!vid) return null;
  if (V.setLights) V.setLights(vid, true);
  if (o.speed && V.push) for (let i = 0; i < o.speed; i++) V.push(vid, Math.sin(h), -Math.cos(h));
  return pilot(E, vid, pts, L, s0, off);
}
/** הנהג עצמו: רכב קיים, על הקו pts */
export function pilot(E, vid, pts, L, s0, off) {
  const V = E.api('vehicles'), total = L[L.length - 1];
  let i = 1, stuck = 0, back = 0;
  const c = {
    vid, s: s0, off, total, pts, L, v: V.get(vid), end: false,
    get: () => V.get(vid),
    drive(dt, want, to = c.off, side = 2.2) {
      const v = V.get(vid); if (!v) { c.end = true; return; }
      c.v = v;
      const pr = progressOn(pts, L, v.x, v.z, i, 24); i = pr.i; c.s = Math.max(c.s, pr.s);
      c.off += clamp(to - c.off, -side * dt, side * dt);
      const sp = Math.abs(v.speed), t = along(pts, L, Math.min(total, c.s + 7 + sp * 0.55)), tx = t.x + Math.cos(t.heading) * c.off, tz = t.z + Math.sin(t.heading) * c.off;
      const err = wrap(headingOf(tx - v.x, tz - v.z) - v.heading), a = along(pts, L, c.s + 10), b = along(pts, L, c.s + 24 + sp * 1.1);
      const turn = Math.abs(wrap(b.heading - a.heading));
      want = Math.min(want, Math.max(7, want * (1 - turn * 0.75)));
      if (c.s > total - 6) { c.end = true; want = 0; }
      // לא נוסעים לתוך מי שלפנינו
      const fx = Math.sin(v.heading), fz = -Math.cos(v.heading);
      for (const q of cars(E)) { if (q.id === vid) continue; const dx = q.x - v.x, dz = q.z - v.z, f = dx * fx + dz * fz; if (f < 1 || f > 9 + sp * 1.6 || Math.abs(-dx * fz + dz * fx) > 1.9) continue; const va = Math.max(0, q.speed * Math.cos(q.heading - v.heading)); want = Math.min(want, va + Math.max(0, f - 7.5) * 0.7); }
      const k = { steer: clamp(err * 2.2, -1, 1), throttle: 0, brake: 0, handbrake: 0 };
      if (want < 0.4) { k.brake = 1; k.handbrake = sp < 1 ? 1 : 0; } else if (sp < want - 0.4) k.throttle = clamp((want - sp) / 4 + 0.35, 0, 1); else if (sp > want + 1.2) k.brake = clamp((sp - want) / 6, 0, 1);
      // נתקע בפינה או בעמוד: קצת אחורה עם הגה הפוך; מחוץ לתמונה — פשוט ממשיך קדימה על הקו
      if (back > 0) { back -= dt; k.throttle = 0; k.brake = 0; k.handbrake = 0; k.reverse = 0.8; k.steer = -k.steer; }
      V.setControls(vid, k);
      stuck = k.throttle > 0 && sp < 0.6 ? stuck + dt : Math.max(0, stuck - dt * 2);
      if (stuck > 2.2) { stuck = 0; if (inView(E, v.x, v.z)) back = 1.3; else { const n = along(pts, L, Math.min(total, c.s + 12)); V.teleport(vid, { x: n.x + Math.cos(n.heading) * c.off, z: n.z + Math.sin(n.heading) * c.off, heading: n.heading }); c.s += 12; } }
    },
    horn(volume = 0.9) { const v = V.get(vid); if (v) sound(E, 'horn', v, volume); },
    dispose() { const v = V.get(vid); if (v && v.driver !== 'player' && E.pos().vid !== vid) V.despawn(vid); },
  };
  return c;
}

/** רכבי התנועה שמגיעים למכשול שחוסם את הצד s של הכביש ב-q: עוברים לנהג שלנו, עוקפים בחצי הפנוי כשאין מי שבא ממול,
 *  וממשיכים עד שהם רחוקים או מחוץ לתמונה (גם אחרי שהאירוע נמחק). path — מסלול השחקן; at — כמה מטרים לאורכו */
export function detour(E, path, at, s, W) {
  const V = E.api('vehicles'), Tr = E.api('traffic'), pts = s > 0 ? path.slice() : path.slice().reverse(), L = runLengths(pts), S = s > 0 ? at : L[L.length - 1] - at, q = along(pts, L, S), l = new Map(); let last = E.time(), off = false;
  const fx = Math.sin(q.heading), fz = -Math.cos(q.heading);
  const loop = addFx({ frame() {
    const t = E.time(), dt = Math.min(0.1, t - last), me = E.pos(); last = t; if (dt <= 0) return;
    if (!off) for (const v of cars(E)) { // עדיין של התנועה, בצד החסום, 5–34 מ' לפני המכשול
      if (l.has(v.id) || !Tr.isAi(v.id) || Math.cos(v.heading - q.heading) < 0.7) continue;
      const f = (q.x - v.x) * fx + (q.z - v.z) * fz, r = -(v.x - q.x) * fz + (v.z - q.z) * fx; if (f < 5 || f > 34 || r < -0.5 || r > W.hw + 0.5) continue;
      Tr.release(v.id); V.setDriver(v.id, 'ai'); l.set(v.id, pilot(E, v.id, pts, L, Math.max(0, S - f), r));
    }
    for (const [id, c] of l) {
      const v = V.get(id); if (!v) { l.delete(id); continue; }
      const left = S - c.s, near = left < 24 && left > -9; let want = 11, to = W.lane;
      if (near) {
        to = -W.inner; want = 6;
        const busy = [...cars(E), { ...me, id: 'me' }].some((o) => { if (o.id === id || o.id === me.vid) return false; const d = -((o.x - q.x) * fx + (o.z - q.z) * fz), r = -(o.x - q.x) * fz + (o.z - q.z) * fx; return r < 0.6 && r > -W.hw && d < 9 && d > -42 && (Math.cos((o.heading || 0) - q.heading) < 0 || (o.id === 'me' && d > -9)); });
        if (busy && left > 9 && c.off > 0) { to = W.lane; want = left < 15 ? 0 : 4; }
      }
      c.drive(dt, want, to, 3);
      const d = Math.hypot(v.x - me.x, v.z - me.z); if (d > 190 || (d > 60 && !inView(E, v.x, v.z)) || (c.end && !inView(E, v.x, v.z))) { c.dispose(); l.delete(id); }
    }
    if (off && !l.size) removeFx(loop);
  } });
  return { count: () => l.size, dispose() { off = true; } };
}

// ---------- הבהוב אורות שרואים גם ביום: שני כתמי אור על הרכב (קריאת ציור אחת, חומר משותף) ----------
let FLARE = null;
function flareMat() {
  if (FLARE) return FLARE;
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.22, 'rgba(255,255,255,0.95)'); r.addColorStop(0.42, 'rgba(255,255,255,0.32)'); r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r; g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return FLARE = new THREE.MeshBasicMaterial({ map: t, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, side: THREE.DoubleSide });
}
/** back — אורות החירום הכתומים מאחור (וגם מלפנים); 'cop' — כחול ואדום על הגג, set(כחול, אדום); אחרת — הפנסים הראשיים. set(0..1) */
export function flashers(E, vid, back = false) {
  if (back === 'cop') { const a = roofFlash(E, vid, -1, [0.12, 0.35, 1]), b = roofFlash(E, vid, 1, [1, 0.1, 0.08]); return { set(k, r) { a.set(k); b.set(r); }, dispose() { a.dispose(); b.dispose(); } }; }
  const V = E.api('vehicles'), v = V.get(vid), sp = v && V.spec(v.type), o = v && V.object3d(vid); if (!o || !sp) return { set() {}, dispose() {} };
  const p = [], uv = [], col = [], y = Math.min(0.95, sp.h * (back ? 0.56 : 0.5)), x = sp.w * 0.37, C = back ? [1, 0.42, 0.04] : [1, 0.97, 0.88], r = back ? 0.42 : 0.62;
  for (const z of back ? [sp.len / 2 + 0.06, -sp.len / 2 - 0.06] : [-sp.len / 2 - 0.08]) for (const s of [1, -1]) for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) { p.push(s * x + a * r, y + b * r, z); uv.push((a + 1) / 2, (b + 1) / 2); col.push(...C); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  const m = new THREE.Mesh(g, flareMat()); m.visible = false; m.name = 'road-flash'; m.renderOrder = 5; o.add(m);
  return { set(k) { m.visible = k > 0.02; }, dispose() { m.removeFromParent(); g.dispose(); } };
}

function roofFlash(E, vid, side, C) {
  const V = E.api('vehicles'), v = V.get(vid), sp = v && V.spec(v.type), o = v && V.object3d(vid); if (!o || !sp) return { set() {}, dispose() {} };
  const p = [], uv = [], col = []; for (const t of [0, 1]) for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) { p.push(side * 0.42 + (t ? 0 : a * 0.7), sp.h + 0.12 + b * 0.55, 0.1 + (t ? a * 0.7 : 0)); uv.push((a + 1) / 2, (b + 1) / 2); col.push(...C); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  const m = new THREE.Mesh(g, flareMat()); m.visible = false; m.name = 'road-flash'; m.renderOrder = 5; o.add(m);
  return { set(k) { m.visible = k > 0.02; }, dispose() { m.removeFromParent(); g.dispose(); } };
}

// ---------- להקה: הרבה חלקים שזזים, ברשת אחת ובקריאת ציור אחת ----------
let VC = null;
const vcMat = () => VC || (VC = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.86, metalness: 0, emissive: 0x0b0b0a }));
const _c = new THREE.Color(), _m = new THREE.Matrix4(), _n = new THREE.Matrix3(), _q = new THREE.Quaternion(), _e = new THREE.Euler(0, 0, 0, 'YXZ'), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _v = new THREE.Vector3();
/** תבנית של חלק: part().add(גאומטריה, צבע, [x,y,z], [rx,ry,rz], [sx,sy,sz], כמה כהה למטה) */
export function part() {
  const T = { p: [], n: [], c: [], i: [] };
  T.add = (g, color, at = [0, 0, 0], rot = [0, 0, 0], sc = [1, 1, 1], ao = 0.3) => {
    const k = T.p.length / 3, P = g.attributes.position, N = g.attributes.normal, r = _c.set(color).r, gg = _c.g, b = _c.b;
    _m.compose(_p.set(...at), _q.setFromEuler(_e.set(...rot)), _s.set(...sc)); _n.getNormalMatrix(_m);
    for (let i = 0; i < P.count; i++) {
      _v.fromBufferAttribute(P, i).applyMatrix4(_m); T.p.push(_v.x, _v.y, _v.z);
      _v.fromBufferAttribute(N, i).applyMatrix3(_n).normalize(); T.n.push(_v.x, _v.y, _v.z);
      const f = 1 - ao * (0.5 - _v.y * 0.5); T.c.push(r * f, gg * f, b * f);
    }
    if (g.index) for (const q of g.index.array) T.i.push(k + q); else for (let i = 0; i < P.count; i++) T.i.push(k + i);
    g.dispose(); return T;
  };
  return T;
}
export const G = {
  ball: (r = 1, w = 8, h = 6) => new THREE.SphereGeometry(r, w, h),
  lump: (r = 1, d = 1, jag = 0.12, seed = 3) => { const g = new THREE.SphereGeometry(r, 10, 7), P = g.attributes.position; for (let i = 0; i < P.count; i++) { _v.fromBufferAttribute(P, i); const k = 1 + jag * Math.sin(_v.x * 7 * d + seed) * Math.sin(_v.y * 8 * d + seed * 2) * Math.sin(_v.z * 7.5 * d + 1); P.setXYZ(i, _v.x * k, _v.y * k, _v.z * k); } g.computeVertexNormals(); return g; },
  cyl: (a, b, h, n = 7) => new THREE.CylinderGeometry(a, b, h, n),
  cone: (r, h, n = 6) => new THREE.ConeGeometry(r, h, n),
  box: (w, h, d) => new THREE.BoxGeometry(w, h, d),
  tri: (r) => new THREE.CylinderGeometry(r, r, 0.05, 3).rotateX(Math.PI / 2).rotateZ(Math.PI), // משולש אזהרה, פונה אל +z
};
/** lit — מאיר מעצמו (בלוני לד בערב). list: תבניות, אחת לכל חלק. set(i, x,y,z, rx,ry,rz, sx,sy?,sz?) במטרים יחסית ל-at · commit() — פעם בפריים. blobs — כמה כתמי צל על הקרקע */
export function flock(E, name, at, list, blobs = 0, lit = 0) {
  const root = sceneGroup(E, name), y0 = groundY(E, at.x, at.z); root.position.set(at.x, y0, at.z);
  let nv = 0, ni = 0; const off = list.map((T) => { const o = nv; nv += T.p.length / 3; ni += T.i.length; return o; });
  const P = new Float32Array(nv * 3), N = new Float32Array(nv * 3), C = new Float32Array(nv * 3), I = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni);
  let k = 0; list.forEach((T, j) => { C.set(T.c, off[j] * 3); for (const q of T.i) I[k++] = q + off[j]; });
  const g = new THREE.BufferGeometry(), aP = new THREE.BufferAttribute(P, 3).setUsage(THREE.DynamicDrawUsage), aN = new THREE.BufferAttribute(N, 3).setUsage(THREE.DynamicDrawUsage), aC = new THREE.BufferAttribute(C, 3);
  g.setAttribute('position', aP); g.setAttribute('normal', aN); g.setAttribute('color', aC); g.setIndex(new THREE.BufferAttribute(I, 1));
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 45);
  const mat = lit ? new THREE.MeshBasicMaterial({ vertexColors: true, color: new THREE.Color().setScalar(lit) }) : null, mesh = new THREE.Mesh(g, mat || vcMat()); mesh.name = name;
  mesh.castShadow = true; mesh.receiveShadow = true; root.add(mesh);
  // צל מגע רך (render/contact.js): רשת שלא מצוירת, רק המקומות שלה
  let shade = null; if (blobs) { shade = new THREE.InstancedMesh(g, vcMat(), blobs); shade.count = 0; new THREE.Group().add(shade); PED_CROWDS.add(shade); }
  return {
    root, mesh, y0, at,
    lift: (x, z) => groundY(E, x, z) - y0,
    set(j, x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) {
      _m.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz)), _s.set(sx, sy, sz)); const m = _m.elements, T = list[j], p = T.p, n = T.n; let o = off[j] * 3;
      const ix = 1 / (sx || 1), iy = 1 / (sy || 1), iz = 1 / (sz || 1);
      for (let i = 0; i < p.length; i += 3, o += 3) {
        const a = p[i], b = p[i + 1], c = p[i + 2], u = n[i] * ix * ix, v = n[i + 1] * iy * iy, w = n[i + 2] * iz * iz;
        P[o] = m[0] * a + m[4] * b + m[8] * c + m[12]; P[o + 1] = m[1] * a + m[5] * b + m[9] * c + m[13]; P[o + 2] = m[2] * a + m[6] * b + m[10] * c + m[14];
        N[o] = m[0] * u + m[4] * v + m[8] * w; N[o + 1] = m[1] * u + m[5] * v + m[9] * w; N[o + 2] = m[2] * u + m[6] * v + m[10] * w;
      }
    },
    hide(j) { P.fill(0, off[j] * 3, off[j] * 3 + list[j].p.length); },
    blob(j, x, y, z, k) { if (shade && j < blobs) { shade.setMatrixAt(j, _m.compose(_p.set(at.x + x, y0 + y, at.z + z), _q.identity(), _s.setScalar(k))); if (shade.count <= j) shade.count = j + 1; } },
    commit() { aP.needsUpdate = true; aN.needsUpdate = true; },
    dispose() { if (shade) { PED_CROWDS.delete(shade); shade.dispose(); } root.userData.dispose(); g.dispose(); if (mat) mat.dispose(); },
  };
}
/** רשת קבועה מתבנית אחת (שלט, עמודים): קריאת ציור אחת */
export function solid(T, map = null) {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(T.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(T.n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(T.c, 3)); g.setIndex(T.i);
  const o = new THREE.Mesh(g, map || vcMat()); o.castShadow = true; o.receiveShadow = true; o.userData.own = [g]; return o;
}

// ---------- אנשים: גברים, בחורים וילדים בלבד. קריאת ציור אחת (הגאומטריה והשיידר של הולכי הרגל) ----------
// (לא createCrowd של ch56_kit: הקבצים של פרקים 5–6 נטענים בעצלות, וייבוא שלהם מכאן מושך את כולם לקובץ הראשי ושובר את סדר הטעינה)
const lin = (c) => c.map((v) => v * v);
const SHIRT = [[0.95, 0.95, 0.92], [0.55, 0.72, 0.92], [0.92, 0.94, 0.97], [0.95, 0.83, 0.5], [0.6, 0.8, 0.66]], PANTS = [[0.1, 0.1, 0.13], [0.14, 0.16, 0.24], [0.24, 0.22, 0.19]], SKIN = [[0.93, 0.75, 0.61], [0.95, 0.79, 0.66], [0.86, 0.66, 0.52]];
export function people(E, max) {
  const M = makePedMeshes(max, 1, 'road-people'), mesh = M.near, root = sceneGroup(E, 'road-people'), list = [], r = rand(max * 71 + Math.round(E.pos().x));
  M.far.geometry.dispose(); root.add(mesh); PED_CROWDS.add(mesh);
  let t = 0;
  const pick = (l) => lin(l[Math.floor(r() * l.length)]);
  const C = {
    list, cheer: 0, face: null,
    // kind: man | bochur | kid | elder · pose/base: 0 עומד, 2 ידיים למעלה, 3 ידיים קדימה, 4 מנופף · face — לאן מסתכל · cheerK 0 — לא משתולל
    add(o) {
      const kind = o.kind || 'man', kid = kind === 'kid', old = kind === 'elder', k = kid ? 0.68 + r() * 0.13 : 0.98 + r() * 0.07;
      const shirt = kind === 'bochur' ? lin(SHIRT[0]) : pick(SHIRT), pants = pick(PANTS);
      const flags = kid || kind === 'bochur' ? F.KIPPAH : (r() < 0.55 ? F.HAT : F.KIPPAH) | F.BEARD | (r() < 0.6 ? F.JACKET : 0);
      const L = pedBody({ kind: old ? 'old' : kind, h: k * 1.765, shirt, pants, coat: pants, skin: pick(SKIN), hair: old ? 0.9 : r() * 0.08, acc: lin([0.1, 0.12, 0.2]), flags, style: 0 });
      const a = { x: o.x, z: o.z, y: Number.isFinite(o.y) ? o.y : groundY(E, o.x, o.z), h: o.h || 0, k, kind, L, ph: r() * 6.3, amp: 0, pose: o.pose || 0, base: o.pose || 0, yaw: 0, hop: 0, off: r() * 6.3, cheerK: 0.35 + r() * 0.65, sty: r(), face: null };
      list.push(a); return a;
    },
  };
  return {
    C, root,
    step(dt) {
      t += dt;
      for (const a of list) {
        const ch = clamp(C.cheer * a.cheerK * 1.5 + 0.35 * Math.sin(t * 0.7 + a.off) * C.cheer, 0, 1), w = (a.sty + Math.floor(t * 0.4 + a.off) * 0.381) % 1;
        if (!a.amp) a.ph += dt * (1 + ch * 2);
        a.pose = ch < 0.4 ? a.base : w < 0.35 ? 2 : w < 0.8 ? 4 : Math.sin(t * 11 + a.off) > -0.2 ? 3 : 0;
        a.hop = ch > 0.55 && (a.kind === 'kid' || a.cheerK > 0.8) ? Math.abs(Math.sin(t * 6 + a.off)) * 0.24 * ch : 0;
        const f = a.face || C.face; if (f) { const d = wrap(headingOf(f.x - a.x, f.z - a.z) - a.h); if (Math.abs(d) > 0.8) a.h += d * Math.min(1, dt * 2.5); a.yaw = clamp(-d, -1.1, 1.1); } else a.yaw = 0;
      }
    },
    draw() {
      const cam = E.api('render').camera().position; let n = 0;
      for (const a of list) {
        if ((a.x - cam.x) ** 2 + (a.z - cam.z) ** 2 > 250 * 250) continue;
        mesh.setMatrixAt(n, _m.compose(_p.set(a.x, a.y + a.hop, a.z), _q.setFromEuler(_e.set(0, Math.PI - a.h, 0)), _s.setScalar(a.k))); putPed(mesh.geometry.attributes, n++, a.L, a.ph, a.amp, a.pose, a.yaw);
      }
      mesh.count = n; mesh.visible = n > 0; if (!n) return;
      mesh.instanceMatrix.needsUpdate = true; for (const k of PED_ATTRS) mesh.geometry.attributes[k].needsUpdate = true;
      M.material.userData.glow.value = 0.32 * night(E); M.material.userData.time.value = t;
    },
    dispose() { PED_CROWDS.delete(mesh); root.userData.dispose(); mesh.geometry.dispose(); mesh.dispose(); M.material.dispose(); },
  };
}

// ---------- התחמקות: מי שברכב לא פוגע בו לעולם ----------
/** a: {x, z, r} (עולם). מחזיר {x, z, near} — לאן לברוח (וקטור יחידה הצידה מהרכב), או null. כשהרכב כבר נוגע — מזיז את a מיד החוצה */
export function dodge(E, a, list) {
  for (const v of list) {
    const fx = Math.sin(v.heading), fz = -Math.cos(v.heading), dx = a.x - v.x, dz = a.z - v.z, f = dx * fx + dz * fz, r = -dx * fz + dz * fx, sp = Math.abs(v.speed), dir = v.speed < -0.3 ? -1 : 1;
    const hw = (v.hw || 1.05) + a.r, hl = (v.hl || 2.6) + a.r, look = hl + Math.max(sp > 0.4 ? 1.6 : 0.3, sp * 1.5);
    if (Math.abs(r) > hw + 0.75 || f * dir > look || f * dir < -hl) continue;
    const side = Math.abs(r) < 0.05 ? (a.lean || 1) : Math.sign(r);
    if (Math.abs(r) < hw && Math.abs(f) < hl) { const k = side * hw - r; a.x += -fz * k; a.z += fx * k; } // הרכב כבר כאן — מחוץ לו, תמיד
    return { x: -fz * side, z: fx * side, near: clamp(1 - (f * dir - hl) / Math.max(1, look - hl), 0, 1), gap: Math.abs(r) - hw };
  }
  return null;
}
/** הרכבים שליד at, עם חצאי המידות שלהם */
export function threats(E, at, r = 45) {
  const V = E.api('vehicles'), out = [];
  for (const v of cars(E)) if (Math.abs(v.x - at.x) < r && Math.abs(v.z - at.z) < r) { const sp = V.spec(v.type) || {}; out.push({ x: v.x, z: v.z, heading: v.heading, speed: v.speed, hw: (sp.w || 2) / 2 + 0.15, hl: (sp.len || 4.6) / 2 + 0.2 }); }
  return out;
}

// ---------- רשת מצוירת: לוחות עם טקסט ועמודים, קנבס אחד וקריאת ציור אחת ----------
/** draw(g, W, H) מצייר את הקנבס; המשבצת השמאלית התחתונה (8%) היא swatch — הצבע של מה שלא לוח. quad(a,b,c,d, [u0,v0,u1,v1]) נגד כיוון השעון; box — בצבע ה-swatch */
export function painted(W, H, draw, swatch, glow = 0.12) {
  const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); draw(g, W, H);
  g.fillStyle = swatch; g.fillRect(0, H - H * 0.06, W * 0.06, H * 0.06);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  const mat = new THREE.MeshStandardMaterial({ map: t, roughness: 0.7, metalness: 0, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: glow }), p = [], n = [], uv = [], ix = [];
  const S = {
    quad(a, b, cc, d, u = [0.02, 0.02, 0.03, 0.03]) {
      const k = p.length / 3, ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2], N = new THREE.Vector3(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx).normalize();
      for (const q of [a, b, cc, d]) { p.push(...q); n.push(N.x, N.y, N.z); } uv.push(u[0], u[1], u[2], u[1], u[2], u[3], u[0], u[3]); ix.push(k, k + 1, k + 2, k, k + 2, k + 3); return S;
    },
    box(w, h, d, x, y, z) {
      const A = x - w / 2, B = x + w / 2, a = y - h / 2, b = y + h / 2, f = z - d / 2, k = z + d / 2;
      S.quad([A, a, k], [B, a, k], [B, b, k], [A, b, k]).quad([B, a, f], [A, a, f], [A, b, f], [B, b, f]).quad([B, a, k], [B, a, f], [B, b, f], [B, b, k]).quad([A, a, f], [A, a, k], [A, b, k], [A, b, f]).quad([A, b, k], [B, b, k], [B, b, f], [A, b, f]);
      return S;
    },
    mesh() { const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); q.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); q.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); q.setIndex(ix); const o = new THREE.Mesh(q, mat); o.castShadow = true; o.userData.own = [q, mat, t]; return o; },
  };
  return S;
}
/** רואים את הנקודה עכשיו? (מול המצלמה, עם שוליים) */
export function inView(E, x, z) {
  const cam = E.api('render').camera(); if (!cam) return true;
  const e = cam.matrixWorld.elements, dx = x - e[12], dz = z - e[14], L = Math.hypot(dx, dz) || 1, l = Math.hypot(e[8], e[10]) || 1;
  return (-dx * e[8] - dz * e[10]) / L / l > 0.45;
}
