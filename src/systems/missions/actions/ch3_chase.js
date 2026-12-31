// m13 "מישהו עוקב" (docs/v2/ch34_script.md): האפור באמת נוסע מאחור (כבר מהנסיעה למרינה, m12.s4) ועוצר כשעוצרים ·
// Q — מציצים אחורה ומגלים אותו · מרדף במסלול קבוע שתוכנן על רשת הסמטאות (ליד המאפייה והבאר) · סמטה בלי מוצא,
// ארגזים, הנהג בורח · הכרטיס והפתק ביד. הבאר קבועה בעולם (WORLD).
// הרכב האפור נוסע "על מסילה" (מיקום לפי זמן משחק): תמיד אותו מסלול, לא נתקע בקירות, וקל לרדוף אחריו.
import { flightView as FV } from '../../../shared/flight_view.js';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { pointAlong, runLengths, headingOf } from '../roadnet.js';
import { D, clamp, fwdX, fwdZ, rightX, rightZ, wrap, createSeq, createCam, linesOf, npcPath, showMeter, stage, sfx, keyDown, KEY, faceTo, lockPlayer, REAL } from './ch34_kit.js';
import { LOOKS, addFx, removeFx } from '../jobs/fx.js';
import { lineClear } from '../../police/sight.js';

// ---------- המסלול (צומתי רשת הכבישים, data/world) ----------
const NODES = [158, 721, 676, 672, 668, 450, 159, 161, 162, 452, 661, 677, 669, 674, 670, 673, 678, 680, 720, 721, 158, 155, 448, 151, 449, 582, 641, 704, 702, 650, 705, 706];
const AT = { bakery: 668, rightTurn: 162, shortA: 450, shortB: 669, well: 661 };
const MARKET = { x: 1326, z: 1771 }; // תחילת המסלול, ליד השוק
const WELL = { x: 1591, z: 1810.5 };

// ---------- גאומטריה מאוחדת: צבעי קודקוד וחומר אחד ----------
let MAT = null;
export const vcMat = () => MAT || (MAT = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.86, metalness: 0.02 }));
const COL = new THREE.Color();
// part(geo, צבע, x, y, z, ry) — צובע, מזיז ומחזיר; ao — התחתית כהה יותר
export function part(geo, color, x = 0, y = 0, z = 0, ry = 0, ao = 0.25) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  if (g !== geo) geo.dispose();
  if (ry) g.rotateY(ry);
  g.computeBoundingBox();
  const lo = g.boundingBox.min.y, hi = g.boundingBox.max.y, n = g.attributes.position.count, c = new Float32Array(n * 3);
  COL.set(color);
  for (let i = 0; i < n; i++) {
    const k = 1 - ao * (1 - (hi > lo ? (g.attributes.position.getY(i) - lo) / (hi - lo) : 1));
    c[i * 3] = COL.r * k; c[i * 3 + 1] = COL.g * k; c[i * 3 + 2] = COL.b * k;
  }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  g.deleteAttribute('uv');
  g.translate(x, y, z);
  return g;
}
export const bx = (w, h, d, color, x, y, z, ry = 0, ao) => part(new THREE.BoxGeometry(w, h, d), color, x, y + h / 2, z, ry, ao);
export const cy = (rt, rb, h, color, x, y, z, seg = 10, ao) => part(new THREE.CylinderGeometry(rt, rb, h, seg), color, x, y + h / 2, z, 0, ao);
export function merged(parts) {
  const g = mergeGeometries(parts);
  for (const p of parts) p.dispose();
  return new THREE.Mesh(g, vcMat());
}

// תפאורה שנשארת אחרי השלב ונמחקת רק כשמתרחקים (שלא תיעלם מול העיניים)
export function linger(E, st, at, far = 120, onGone) {
  let age = 0;
  const fx = addFx({
    frame: (dt) => {
      age += dt;
      let p = null;
      try { p = E.pos(); } catch { p = null; }
      if (age < 600 && p && Math.hypot(p.x - at.x, p.z - at.z) < far && st.root.parent) return;
      removeFx(fx);
      if (st.root.parent) { st.dispose(); if (onGone) onGone(); }
    },
  });
}

// ---------- רכב "על מסילה" ----------
export function smoothPath(pts, r = 7) {
  const out = [pts[0]];
  for (let i = 1; i < pts.length - 1; i++) {
    const a = pts[i - 1], b = pts[i], c = pts[i + 1];
    const la = Math.hypot(b[0] - a[0], b[1] - a[1]), lc = Math.hypot(c[0] - b[0], c[1] - b[1]);
    const ka = Math.min(r, la * 0.45) / (la || 1), kc = Math.min(r, lc * 0.45) / (lc || 1);
    const p0 = [b[0] + (a[0] - b[0]) * ka, b[1] + (a[1] - b[1]) * ka], p1 = [b[0] + (c[0] - b[0]) * kc, b[1] + (c[1] - b[1]) * kc];
    for (let k = 0; k <= 4; k++) {
      const t = k / 4, u = 1 - t;
      out.push([u * u * p0[0] + 2 * u * t * b[0] + t * t * p1[0], u * u * p0[1] + 2 * u * t * b[1] + t * t * p1[1]]);
    }
  }
  out.push(pts[pts.length - 1]);
  return out.filter((p, i) => !i || Math.hypot(p[0] - out[i - 1][0], p[1] - out[i - 1][1]) > 0.05);
}
export function createRail(E, vid, pts, h0) {
  const lens = runLengths(pts), total = lens[lens.length - 1] || 0;
  const st = { s: 0, v: 0, h: h0, x: pts[0][0], z: pts[0][1], lat: 0 };
  const put = () => E.api('vehicles').teleport(vid, { x: st.x, z: st.z, heading: st.h });
  return {
    st, pts, lens, total,
    done: () => st.s >= total - 0.01,
    // lat — הסטה ימינה (עקיפת עגלה / השחקן); v — מהירות מבוקשת (מתקרבים אליה בהדרגה)
    step(dt, v, lat = 0) {
      // מאטים בפניות
      const a = pointAlong(pts, Math.min(total, st.s + 3)), b = pointAlong(pts, Math.min(total, st.s + 13));
      const turn = Math.abs(wrap(b.heading - a.heading));
      const want = Math.min(v, Math.max(7, 19 - turn * 9));
      st.v += clamp(want - st.v, -22 * dt, 9 * dt);
      if (v <= 0 && st.v < 0.3) st.v = 0;
      st.s = Math.min(total, st.s + st.v * dt);
      const p = pointAlong(pts, st.s), q = pointAlong(pts, Math.min(total, st.s + 3.5));
      const th = Math.hypot(q.x - p.x, q.z - p.z) > 0.3 ? headingOf(q.x - p.x, q.z - p.z) : st.h;
      if (st.v > 0.2) st.h = wrap(st.h + clamp(wrap(th - st.h), -4.2 * dt, 4.2 * dt));
      st.lat += clamp(lat - st.lat, -4 * dt, 4 * dt);
      st.x = p.x + rightX(st.h) * st.lat; st.z = p.z + rightZ(st.h) * st.lat;
      put();
    },
    jump(s) { st.s = clamp(s, 0, total); const p = pointAlong(pts, st.s), q = pointAlong(pts, Math.min(total, st.s + 2)); if (Math.hypot(q.x - p.x, q.z - p.z) > 0.1) st.h = headingOf(q.x - p.x, q.z - p.z); else st.h = p.heading; st.x = p.x; st.z = p.z; put(); },
  };
}

// ---------- בניית המסלול הקבוע ----------
let PATH = null;
function chasePath(E) {
  if (PATH) return PATH;
  const net = E.env().net;
  const num = (id) => Number(String(id).replace(/\D/g, ''));
  const byId = new Map(net.nodes.map((n) => [num(n.id), n]));
  const raw = [], nodes = new Map();
  for (let i = 0; i < NODES.length; i++) {
    const n = byId.get(NODES[i]);
    if (!n) return null;
    if (i) {
      const a = NODES[i - 1], b = NODES[i];
      const e = net.edges.find((q) => (num(q.a) === a && num(q.b) === b) || (num(q.b) === a && num(q.a) === b));
      const pts = e ? (num(e.a) === a ? e.pts : e.pts.slice().reverse()) : [[n.x, n.z]];
      for (const p of pts) { const l = raw[raw.length - 1]; if (!l || Math.hypot(l[0] - p[0], l[1] - p[1]) > 0.6) raw.push([p[0], p[1]]); }
    } else raw.push([n.x, n.z]);
    nodes.set(NODES[i], { x: n.x, z: n.z });
  }
  const pts = smoothPath(raw);
  const lens = runLengths(pts);
  // המרחק לאורך המסלול עד המעבר הראשון ליד הצומת
  const sOf = (id) => { const q = nodes.get(id); let best = 0, bd = 1e9; for (let i = 0; i < pts.length; i++) { const d = Math.hypot(pts[i][0] - q.x, pts[i][1] - q.z); if (d < bd) { bd = d; best = lens[i]; } if (bd < 7 && d > bd + 12) break; } return best; };
  PATH = { pts, lens, total: lens[lens.length - 1], node: (id) => nodes.get(id), sOf };
  return PATH;
}

// ---------- הבאר (קבועה בעולם) ----------
function* wellParts(wx, wy, wz) { // yield — הבנייה מתחלקת בין פריימים (היה 8 מ"ש בבת אחת)
  const parts = [cy(1.3, 1.4, 0.22, '#9d9282', wx, wy, wz, 14)];
  for (let k = 0; k < 14; k++) for (let row = 0; row < 3; row++) {
    const a = ((k + (row % 2) * 0.5) / 14) * Math.PI * 2;
    parts.push(bx(0.42, 0.26, 0.26, ['#cdbf9f', '#b9aa8a', '#d9ccb0'][(k + row) % 3], wx + Math.cos(a) * 0.95, wy + 0.2 + row * 0.27, wz + Math.sin(a) * 0.95, -a + Math.PI / 2));
    if (row === 2) yield;
  }
  parts.push(cy(0.82, 0.82, 0.04, '#2b5f73', wx, wy + 0.7, wz, 14, 0));
  for (const sx of [-1.02, 1.02]) parts.push(bx(0.14, 2.3, 0.14, '#6b472a', wx + sx, wy, wz));
  parts.push(bx(2.3, 0.12, 0.12, '#5a3c23', wx, wy + 1.95, wz));
  for (const sz of [-1, 1]) { const g = new THREE.BoxGeometry(2.6, 0.08, 0.85); g.rotateX(sz * 0.55); parts.push(part(g, '#a8442e', wx, wy + 2.48, wz + sz * 0.34, 0, 0.15)); }
  parts.push(bx(0.03, 0.75, 0.03, '#2e2a26', wx, wy + 1.2, wz), cy(0.2, 0.16, 0.32, '#7d858c', wx, wy + 0.92, wz));
  return parts;
}
let WCTX = null, WELLSC = null, wellAsked = false, wellGen = null;
function buildWell(deadline = Infinity) {
  if (WELLSC || !WCTX) { wellAsked = false; wellGen = null; return false; }
  if (!wellGen) wellGen = wellParts(WELL.x, REAL.groundY({ api: (id) => WCTX.api(id) }, WELL.x, WELL.z), WELL.z);
  let r = wellGen.next(); while (!r.done && performance.now() < deadline) r = wellGen.next();
  if (!r.done) return true;
  wellAsked = false; wellGen = null;
  const E = { api: (id) => WCTX.api(id) };
  const st = stage(E, 'well');
  const y = REAL.groundY(E, WELL.x, WELL.z);
  st.root.add(merged(r.value));
  st.solid({ minX: WELL.x - 1.2, maxX: WELL.x + 1.2, minZ: WELL.z - 1.2, maxZ: WELL.z + 1.2, y0: y, y1: y + 1.1 });
  WELLSC = st;
}
export const WORLD = {
  init(ctx) { WCTX = ctx; },
  tick() {
    if (!WCTX) return;
    let p = null;
    try { p = WCTX.api('player').position(); } catch { return; }
    if (!p) return;
    const d = Math.hypot(p.x - WELL.x, p.z - WELL.z);
    if (d < 400 && !WELLSC && !wellAsked && !FV.fast) { wellAsked = true; if (WCTX.defer) WCTX.defer(buildWell, { key: 'ch3-well' }); else buildWell(); } // r5-fly: חולפים מהר באוויר — לא בונים (בנייה של 8–16 מ"ש)
    else if (d > 600 && WELLSC) { WELLSC.dispose(); WELLSC = null; }
  },
  dispose() { if (WELLSC) WELLSC.dispose(); WELLSC = null; wellAsked = false; wellGen = null; },
};

// ---------- התפאורה של המרדף: ארגזים שמתעופפים (InstancedMesh), עגלה, קיר בקצה ----------
const FRUIT = ['#e08a1e', '#c8312b', '#6f9e2f', '#e3c032'];
function crateGeo() {
  const parts = [part(new THREE.BoxGeometry(0.62, 0.42, 0.48), '#ffffff', 0, 0, 0, 0, 0.3)];
  for (const y of [-0.13, 0.05]) parts.push(part(new THREE.BoxGeometry(0.64, 0.06, 0.5), '#9a7a55', 0, y, 0, 0, 0));
  for (const x of [-0.3, 0.3]) for (const z of [-0.23, 0.23]) parts.push(part(new THREE.BoxGeometry(0.06, 0.44, 0.06), '#7a5c3c', x, 0, z, 0, 0));
  for (let i = 0; i < 6; i++) parts.push(part(new THREE.IcosahedronGeometry(0.085, 0), '#ffffff', -0.19 + (i % 3) * 0.19, 0.22, i < 3 ? -0.1 : 0.1, 0, 0));
  const g = mergeGeometries(parts);
  for (const p of parts) p.dispose();
  return g;
}
const rnd = (i, k) => { const v = Math.sin(i * 91.7 + k * 47.3) * 43758.5453; return v - Math.floor(v); };

let SC = null; // התפאורה הפעילה
export function disposeScene() {
  if (!SC) return;
  SC.st.dispose();
  SC = null;
  showMeter('m13', null);
}
function buildScene(E) {
  if (SC) return SC;
  const P = chasePath(E);
  if (!P) return null;
  const st = stage(E, 'm13');
  const gy = (x, z) => REAL.groundY(E, x, z);
  const side = (s, off) => { const p = pointAlong(P.pts, clamp(s, 0, P.total)); return { x: p.x + rightX(p.heading) * off, z: p.z + rightZ(p.heading) * off, heading: p.heading }; };

  // ארגזים: ערמות בצד הסמטה, וערמה גדולה בסוף
  const stacks = [];
  const inst = [];
  const addStack = (cx, cz, h, n, wide) => {
    const sk = { x: cx, z: cz, hit: false, list: [] };
    for (let k = 0; k < n; k++) {
      const row = Math.floor(k / wide), col = k % wide;
      const along = (col - (wide - 1) / 2) * 0.68 + (rnd(inst.length, 1) - 0.5) * 0.06;
      const x = cx + rightX(h) * along, z = cz + rightZ(h) * along;
      const c = { x, z, y: gy(x, z) + 0.22 + row * 0.43, rx: 0, ry: -h + (rnd(inst.length, 2) - 0.5) * 0.3, rz: 0, vx: 0, vy: 0, vz: 0, wx: 0, wz: 0, live: false, i: inst.length, gy: gy(x, z) };
      inst.push(c);
      sk.list.push(c);
    }
    stacks.push(sk);
    return sk;
  };
  for (const [s, off] of [[P.sOf(676) + 24, 2.3], [P.sOf(677) + 24, -2.2], [P.sOf(680) - 14, 2.3], [P.sOf(582) + 2, -2.2], [P.sOf(702), 2.1]]) {
    const q = side(s, off);
    addStack(q.x, q.z, q.heading + Math.PI / 2, 8, 2);
  }
  const end = pointAlong(P.pts, P.total - 0.1), eh = end.heading;
  for (let r = 0; r < 3; r++) addStack(end.x + fwdX(eh) * (1.6 + r * 0.55) + rightX(eh) * (r - 1) * 0.3, end.z + fwdZ(eh) * (1.6 + r * 0.55) + rightZ(eh) * (r - 1) * 0.3, eh, r ? 8 - r * 2 : 8, r ? 3 : 4).end = true;

  const mesh = new THREE.InstancedMesh(crateGeo(), vcMat(), inst.length);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.frustumCulled = false;
  st.root.add(mesh);
  const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), EU = new THREE.Euler(), V = new THREE.Vector3(), ONE = new THREE.Vector3(1, 1, 1);
  const write = (c) => { M4.compose(V.set(c.x, c.y, c.z), Q.setFromEuler(EU.set(c.rx, c.ry, c.rz)), ONE); mesh.setMatrixAt(c.i, M4); };
  const wood = new THREE.Color('#d9b98a');
  for (const c of inst) { write(c); mesh.setColorAt(c.i, COL.set(FRUIT[c.i % FRUIT.length]).lerp(wood, 0.45)); }
  mesh.instanceColor.needsUpdate = true;
  const hit = (sk, h, sp) => {
    if (sk.hit) return;
    sk.hit = true;
    for (const c of sk.list) {
      // בסוף הסמטה — הארגזים עפים לצדדים (יש קיר מלפנים)
      const a = sk.end ? h + (rnd(c.i, 3) < 0.5 ? -1 : 1) * (1.5 + rnd(c.i, 8) * 0.9) : h + (rnd(c.i, 3) - 0.5) * 1.6, v = (sk.end ? 5 : sp) * (0.35 + rnd(c.i, 4) * 0.45);
      c.vx = fwdX(a) * v; c.vz = fwdZ(a) * v; c.vy = 2.5 + rnd(c.i, 5) * 4;
      c.wx = (rnd(c.i, 6) - 0.5) * 12; c.wz = (rnd(c.i, 7) - 0.5) * 12;
      c.live = true;
    }
    sfx(E, 'crash', 0.45);
  };

  // כל השאר — רשת אחת
  const parts = [];
  // עגלה שחוסמת חצי סמטה (669→674): הגלגלים, המשטח, ארגזים ושקים
  const cartS = (P.sOf(669) + P.sOf(674)) / 2;
  const c = side(cartS, 2.1), ch = -c.heading, cg = gy(c.x, c.z);
  const local = (g, ox, oz) => { g.translate(ox, 0, oz); g.rotateY(ch); g.translate(c.x, cg, c.z); return g; };
  parts.push(local(bx(1.5, 0.16, 2.3, '#8a5a32', 0, 0.62, 0), 0, 0));
  for (const x of [-0.72, 0.72]) parts.push(local(bx(0.08, 0.4, 2.3, '#a8713f', 0, 0.78, 0), x, 0));
  for (const x of [-0.84, 0.84]) {
    const w = new THREE.CylinderGeometry(0.46, 0.46, 0.1, 12); w.rotateZ(Math.PI / 2);
    parts.push(local(part(w, '#3b2b1e', 0, 0.46, 0), x, 0.35));
  }
  for (const x of [-0.5, 0.5]) parts.push(local(bx(0.07, 0.07, 1.3, '#6b472a', 0, 0.6, 0), x, -1.7));
  for (let i = 0; i < 7; i++) { const s = new THREE.IcosahedronGeometry(0.33, 0); s.scale(1, 0.8, 1); parts.push(local(part(s, i % 2 ? '#d8c08c' : '#c4a46a', 0, 1.05 + (i > 4 ? 0.35 : 0), 0), (i % 2 ? 0.34 : -0.34), -0.8 + Math.floor(i / 2) * 0.5)); }
  st.solid({ minX: c.x - 0.8, maxX: c.x + 0.8, minZ: c.z - 0.8, maxZ: c.z + 0.8, y0: cg, y1: cg + 1.2 });

  // הקיר בסוף הסמטה, עם פתח צר בצד ימין שדרכו הנהג בורח
  const wallD = 4.8;
  const wc = { x: end.x + fwdX(eh) * wallD, z: end.z + fwdZ(eh) * wallD };
  const wallAt = (off, len) => {
    const x = wc.x + rightX(eh) * off, z = wc.z + rightZ(eh) * off, y = gy(x, z), n = Math.round(len / 0.7);
    for (let row = 0; row < 7; row++) for (let k = 0; k < n; k++) {
      const o = off - len / 2 + 0.35 + k * 0.7 + (row % 2 ? 0.14 : -0.06);
      parts.push(bx(0.66, 0.34, 0.5, ['#c9b592', '#bba784', '#d6c5a3', '#ad9a7a'][(k * 3 + row) % 4], wc.x + rightX(eh) * o, y + row * 0.35, wc.z + rightZ(eh) * o, -eh, 0.1));
    }
    parts.push(bx(len + 0.2, 0.16, 0.66, '#8f7d62', x, y + 2.45, z, -eh));
    const hw = Math.abs(rightX(eh)) * (len / 2) + Math.abs(rightZ(eh)) * 0.3, hd = Math.abs(rightZ(eh)) * (len / 2) + Math.abs(rightX(eh)) * 0.3;
    st.solid({ minX: x - hw, maxX: x + hw, minZ: z - hd, maxZ: z + hd, y0: y, y1: y + 2.6 });
  };
  wallAt(-1.4, 6.3);
  wallAt(4.6, 2.8);
  st.root.add(merged(parts));

  SC = {
    E, st, P, stacks, mesh, cart: { s: cartS }, end: { x: end.x, z: end.z, heading: eh }, wallD,
    tick(dt) {
      let dirty = false;
      for (const k of inst) {
        if (!k.live) continue;
        k.vy -= 12 * dt;
        k.x += k.vx * dt; k.y += k.vy * dt; k.z += k.vz * dt;
        // הקיר בסוף עוצר אותם
        if ((k.x - end.x) * fwdX(eh) + (k.z - end.z) * fwdZ(eh) > 4.1 && Math.abs((k.x - end.x) * rightX(eh) + (k.z - end.z) * rightZ(eh)) < 6) { k.x -= k.vx * dt; k.z -= k.vz * dt; k.vx *= -0.3; k.vz *= -0.3; }
        k.rx += k.wx * dt; k.rz += k.wz * dt;
        if (k.y < k.gy + 0.22) {
          k.y = k.gy + 0.22; k.vy = Math.abs(k.vy) > 1.5 ? -k.vy * 0.35 : 0;
          const f = Math.pow(0.03, dt);
          k.vx *= f; k.vz *= f; k.wx *= f; k.wz *= f;
          if (!k.vy && Math.hypot(k.vx, k.vz) < 0.2) { k.live = false; k.rx = Math.round(k.rx / Math.PI) * Math.PI; k.rz = Math.round(k.rz / Math.PI) * Math.PI; }
        }
        write(k);
        dirty = true;
      }
      if (dirty) mesh.instanceMatrix.needsUpdate = true;
    },
    touch(x, z, h, sp) { for (const sk of stacks) if (!sk.hit && !sk.end && Math.hypot(sk.x - x, sk.z - z) < 3.2 && sp > 3) hit(sk, h, sp); },
    crashEnd() { for (const sk of stacks) if (sk.end) hit(sk, eh, 8); },
  };
  return SC;
}

// ---------- זנב: האפור נוסע בדיוק בשביל של יוסף, gap מטרים מאחור, ועוצר בצד כשיוסף עוצר ----------
const GREY = 'grey_sedan';
function createTail(E, vid, gap) {
  const p = E.pos(), V = E.api('vehicles'), g = V.get(vid);
  const tl = { trail: [[g.x, g.z], [p.x, p.z]], len: Math.hypot(p.x - g.x, p.z - g.z), gs: 0, h: g.heading, side: 0, still: 0 };
  tl.gap = gap;
  tl.update = (dt) => {
    const q = E.pos();
    const last = tl.trail[tl.trail.length - 1];
    const step = Math.hypot(q.x - last[0], q.z - last[1]);
    if (step > 2) {
      tl.trail.push([q.x, q.z]); tl.len += step;
      if (tl.trail.length > 500) { const [a] = tl.trail.splice(0, 1); const n = Math.hypot(tl.trail[0][0] - a[0], tl.trail[0][1] - a[1]); tl.len -= n; tl.gs = Math.max(0, tl.gs - n); }
    }
    tl.still = q.kmh < 4 ? tl.still + dt : 0;
    const v = clamp((tl.len - tl.gap - tl.gs) * 1.1, 0, Math.max(6, q.kmh / 3.6 + 7));
    tl.side = clamp(tl.side + (tl.still > 0.8 ? dt * 1.6 : -dt * 1.6), 0, 1);
    if (v > 0.25 || (tl.side > 0 && tl.side < 1)) {
      tl.gs = Math.min(tl.len, tl.gs + v * dt);
      const a = pointAlong(tl.trail, tl.gs), b = pointAlong(tl.trail, Math.min(tl.len, tl.gs + 3));
      if (Math.hypot(b.x - a.x, b.z - a.z) > 0.3) tl.h = wrap(tl.h + clamp(wrap(headingOf(b.x - a.x, b.z - a.z) - tl.h), -3 * dt, 3 * dt));
      V.teleport(vid, { x: a.x + rightX(tl.h) * tl.side * 2.2, z: a.z + rightZ(tl.h) * tl.side * 2.2, heading: tl.h });
    } else V.setControls(vid, { brake: 1, handbrake: 1 });
  };
  return tl;
}
// נקודה על כביש, dist מטרים מאחורי יוסף
function behindPose(E, dist) {
  const p = E.pos();
  const back = { x: p.x - fwdX(p.heading) * dist, z: p.z - fwdZ(p.heading) * dist };
  const q = E.env().net.nearest(back.x, back.z, { maxDist: 25 });
  const g = q ? { x: q.x, z: q.z } : back;
  return { x: g.x, z: g.z, heading: headingOf(p.x - g.x, p.z - g.z) };
}

// m12.s4 — "נוסע אחריך מזה עשר דקות": בנסיעה למרינה האפור כבר מאחור, בלי סמן ובלי הודעה
let SHADOW = null;
function endShadow() {
  const sh = SHADOW;
  if (!sh) return;
  SHADOW = null;
  if (sh.fx) removeFx(sh.fx);
  sh.E.api('vehicles').despawn(sh.vid);
}
const shadow = {
  enter(M, s, st) { endShadow(); st.shT = 0; },
  tick(M, s, st, E, dt) {
    const p = E.pos();
    if (!SHADOW) {
      st.shT = p.vid && p.kmh > 15 ? st.shT + dt : 0;
      if (st.shT < 6) return; // אחרי שכבר נוסעים (לא צץ מול העיניים)
      const vid = E.api('vehicles').spawn('sedan', behindPose(E, 70), { driver: 'none', color: 0x8a8f96 });
      if (!vid) { st.shT = 0; return; }
      SHADOW = { E, vid, tail: createTail(E, vid, 70), fx: null };
      return;
    }
    const g = E.api('vehicles').get(SHADOW.vid);
    if (!g || D(p, g) > 220) { endShadow(); st.shT = 0; return; }
    SHADOW.tail.update(dt);
  },
  exit(M, s, st, E) {
    const sh = SHADOW;
    if (!sh) return;
    if (!st.tg || D(E.pos(), st.tg) > 80) { endShadow(); return; }
    // הגענו: הוא עומד רחוק, וכשיוסף יוצא מהרכב — ממתין רגע ונוסע לדרכו
    let out = 0, age = 0, rail = null;
    E.api('vehicles').setControls(sh.vid, { brake: 1, handbrake: 1 });
    sh.fx = addFx({
      frame: (dt) => {
        age += dt;
        const p = E.pos(), g = E.api('vehicles').get(sh.vid);
        if (!g || age > 120) { endShadow(); return; }
        if (!p.vid) out += dt;
        if (!rail && (out > 4 || age > 30)) {
          const n = E.env().net;
          const to = { x: g.x - fwdX(g.heading) * 220, z: g.z - fwdZ(g.heading) * 220 };
          const path = n.route({ x: g.x, z: g.z }, to);
          if (!path || path.length < 2) { endShadow(); return; }
          rail = createRail(E, sh.vid, smoothPath(path), wrap(g.heading + Math.PI));
        }
        if (rail) { rail.step(dt, 9); if (rail.done() || D(p, g) > 150) endShadow(); }
      },
    });
  },
};

// הודעה לקרוא בזמן נהיגה — רק כשנוסעים ישר (או עומדים)
export function straight(E, st, dt) {
  const p = E.pos();
  const rate = st.ph == null ? 0 : Math.abs(wrap(p.heading - st.ph)) / Math.max(dt, 1 / 120);
  st.ph = p.heading;
  st.calm = p.kmh < 5 || rate < 0.12 ? (st.calm || 0) + dt : 0;
  return st.calm > 0.6;
}
// ---------- שלב 1: במראה, ואז המרדף ----------
function spawnGrey(E, M, pose) {
  const V = E.api('vehicles');
  if (M.greyVid && V.get(M.greyVid)) return M.greyVid;
  M.greyVid = E.spawnNpc(M, GREY, pose, { driver: 'none' });
  return M.greyVid;
}
const talk = (E, M, s, id, kind) => { const ls = linesOf(s, id); if (ls.length) E.say(M, { kind, lines: ls }); };

// כמה נשאר עד השוק לאורך הכביש. בקו ישר השוק נראה קרוב כבר מהצד השני של הנהר, ואז המרדף התחיל קילומטר לפני הסמטאות ונמשך 4 דקות
function roadLeft(E, st, p) {
  if (st.rlT != null && st.t0r - st.rlT < 40) { st.t0r++; return st.rl; }
  st.rlT = st.t0r = 0;
  const r = E.env().net.route({ x: p.x, z: p.z }, MARKET); let L = 0;
  if (!r || r.length < 2) return (st.rl = D(p, MARKET));
  const at = (q) => (Array.isArray(q) ? q : [q.x, q.z]);
  for (let i = 1; i < r.length; i++) L += Math.hypot(at(r[i])[0] - at(r[i - 1])[0], at(r[i])[1] - at(r[i - 1])[1]);
  return (st.rl = L);
}
function beginSpy(E, M, s, st) {
  // אותו רכב אפור מהנסיעה למרינה — אם הוא עוד כאן וקרוב, הוא ממשיך (לא צץ רכב חדש)
  if (SHADOW) {
    const g = E.api('vehicles').get(SHADOW.vid);
    if (g && D(E.pos(), g) < 200) {
      if (SHADOW.fx) removeFx(SHADOW.fx);
      M.greyVid = SHADOW.vid;
      M.npcs.push(SHADOW.vid);
      SHADOW = null;
      if (D(E.pos(), g) > 85) E.api('vehicles').teleport(M.greyVid, behindPose(E, 45));
    } else endShadow();
  }
  if (!spawnGrey(E, M, behindPose(E, 45))) return false;
  st.tail = createTail(E, M.greyVid, 42);
  st.t = 0; st.seen = 0;
  try { E.api('vehicles').setLights(M.greyVid, true); } catch { /* */ }
  return true;
}
// איפה יוסף על הדרך של האפור (מטרים מההתחלה), או null כשהוא לא עליה. מחפשים סביב האפור: הדרך חוצה את עצמה
function alongRail(R, p) {
  let best = null, bd = 16;
  for (let k = Math.max(0, R.st.s - 160); k <= Math.min(R.total, R.st.s + 260); k += 4) { const q = pointAlong(R.pts, k), d = Math.hypot(q.x - p.x, q.z - p.z); if (d < bd) { bd = d; best = k; } }
  return best;
}
function beginFlee(E, M, s, st) {
  const sc = buildScene(E);
  const V = E.api('vehicles'), g = V.get(M.greyVid);
  const P = sc.P;
  const c = (g && E.env().net.route({ x: g.x, z: g.z }, { x: P.pts[0][0], z: P.pts[0][1] })) || [];
  const lead = g ? smoothPath([[g.x, g.z], ...c.slice(1, -1), P.pts[0]].filter((q, i, a) => !i || Math.hypot(q[0] - a[i - 1][0], q[1] - a[i - 1][1]) > 2), 5) : [P.pts[0]];
  const pts = [...lead, ...P.pts.slice(1)];
  if (typeof window !== 'undefined' && window.__TC3D) window.__TC3D.m13path = pts; // לבודק במקשים: כל הדרך של האפור, מהמקום שבו עקף (לא על רשת הכבישים)
  st.phase = 'mini_flee';
  try { E.api('traffic').ease(0.35); } catch { /* */ } // הסמטאות צרות: פחות תנועה עד סוף המרדף
  try { V.setLights(M.greyVid, true); } catch { /* */ }
  st.rail = createRail(E, M.greyVid, pts, g ? g.heading : 0);
  st.off = st.rail.total - P.total; // אורך החיבור שלפני המסלול הקבוע
  // האפור היה מאחור. הוא עוקף מאחורי החיתוך של המצלמה, וכשהשליטה חוזרת הוא כבר לפני יוסף.
  // קודם: מי שהמשיך לנסוע ישר התרחק ממנו, האפור עצר "לחכות", והמשימה נכשלה ב"איבדת אותו"
  { const me = alongRail(st.rail, E.pos()); if (me != null && st.rail.st.s < me + 16) st.rail.jump(Math.min(st.rail.total - 40, me + 16)); }
  st.far = 0; st.said = {};
  sfx(E, 'horn', 0.5);
  st.say16 = true;
  if (g) { st.spin = createCam(E); st.spinT = 0; lockPlayer(E, true); }
  E.stepChanged(M);
}
function clearChaseMarks(E, st) {
  if (st.arrow) { st.arrow.dispose(); st.arrow = null; }
  E.api('ui').removeMarker('m13:grey');
  if (st.spin) { st.spin.end(); st.spin = null; lockPlayer(E, false); }
  if (st.look) { st.look.end(); st.look = null; }
}
function beginEnd(E, M, s, st) {
  clearChaseMarks(E, st);
  st.phase = 'mini_end';
  const sc = buildScene(E), V = E.api('vehicles'), vid = M.greyVid;
  if (st.rail) st.rail.jump(st.rail.total);
  sc.crashEnd();
  const g = V.get(vid), h = sc.end.heading;
  const gx = g.x, gz = g.z, y = REAL.groundY(E, gx, gz);
  const rel = (f, r, up) => ({ x: gx + fwdX(h) * f + rightX(h) * r, z: gz + fwdZ(h) * f + rightZ(h) * r, y: y + up });
  const shot = (a, b, fov = 50) => ({ x: a.x, y: a.y, z: a.z, lx: b.x, ly: b.y, lz: b.z, fov });
  const gap = sc.wallD;
  lockPlayer(E, true);
  showMeter('m13', null);
  let man = null;
  const N = REAL.npcOf(E);
  st.seq = createSeq(E, M, [
    { name: 'crash', min: 1.8, cam: (c) => c.go(shot(rel(-9, -2.2, 3.4), rel(1, 0, 0.6)), shot(rel(-6, -2.6, 2.2), rel(1, 0, 0.8)), 1.8), start: () => V.setControls(vid, { brake: 1, handbrake: 1 }) },
    {
      name: 'run', min: 1, max: 9, until: () => !man || man.done(),
      start: () => {
        try { V.setDoor(vid, 'left', 1); } catch { /* */ }
        sfx(E, 'pop', 0.5);
        const from = rel(-0.2, -1.55, 0);
        if (N) {
          N.spawn('grey_driver', { x: from.x, z: from.z, heading: h, look: { ...LOOKS.worker, outfit: { top: 'shirt', shirt: '#c8202a', main: '#2a2d33', trousers: '#2a2d33' }, accessories: ['kippah'] } });
          const p1 = rel(gap - 1.4, -1.7, 0), p2 = rel(gap - 1.3, 2.4, 0), p3 = rel(gap + 1.4, 2.5, 0), p4 = rel(gap + 2.4, -2.5, 0);
          man = npcPath(E, 'grey_driver', [p1, p2, p3, p4], { speed: 4.6 });
        }
      },
      cam: (c) => c.track(() => {
        const m = man ? man.pos() : rel(3, 2, 0);
        return shot(rel(-5.5, -3.4, 2.5), { x: m.x, y: y + 1, z: m.z }, 46);
      }, 4),
      end: () => { if (man) { man.stop(); man = null; } if (N) N.despawn('grey_driver'); },
    },
    { name: 'car', min: 1.4, cam: (c) => c.go(null, shot(rel(-1.2, -4.2, 2), rel(0, -0.5, 0.8), 44), 1.2) },
  ]);
  E.stepChanged(M);
}

let TRIES = 0; // ניסיונות שלא הצליחו: אחרי שניים המרדף קל יותר
const alley_chase = {
  enter(M, s, st) {
    disposeScene();
    st.easy = TRIES++ >= 2;
    st.phase = 'mini_spy';
    st.req = { vehicle: true };
  },
  tick(M, s, st, E, dt) {
    const p = E.pos();
    const V = E.api('vehicles');
    const calm = straight(E, st, dt);
    if (st.phase === 'mini_spy') {
      if (!st.tail && !beginSpy(E, M, s, st)) return null;
      const g = V.get(M.greyVid);
      if (!g) { M.greyVid = null; st.tail = null; return null; }
      // כבר הציצו: האפור משחק איתו — נצמד, נשאר מאחור, ושוב מתקרב — עד השוק
      if (st.peek > 0) st.peek += dt;
      st.tail.gap = st.peek > 0 ? (st.peek < 9 ? 15 : st.peek < 20 ? 62 : st.peek < 31 ? 20 : st.peek < 44 ? 50 : 26) : st.hint ? 28 : 42;
      st.tail.update(dt);
      const d = D(p, g);
      if (d > 170) { V.teleport(M.greyVid, behindPose(E, 45)); st.tail = createTail(E, M.greyVid, 42); return null; }
      if (!st.sc && D(p, { x: 1400, z: 1800 }) < 500) { st.sc = true; buildScene(E); }
      // "תציץ" — אחרי 36 שניות בדרך, גם ברמזור, כששבתאי סיים (road.json: "נשאר 42 מטר אחריך"); או בשוק, מה שקודם; המרדף עצמו — רק בעיר העתיקה, כי הסמטאות שם
      const market = D(p, MARKET) < 320 && (D(p, MARKET) < 110 || roadLeft(E, st, p) < 360);
      if (p.vid && (st.drove || p.kmh > 15)) st.drove = (st.drove || 0) + dt;
      if (!st.hint && calm && !E.busy(M) && (market || st.drove > 36)) { st.hint = true; talk(E, M, s, 'm13.14', 'msg'); E.stepChanged(M); }
      if (!st.hint) return null;
      if (market && calm && !E.busy(M)) st.at = true; // הגיעו: מכאן הוא מבין שראו אותו
      if (st.at && !E.busy(M)) st.t += dt;
      const behind = (g.x - p.x) * fwdX(p.heading) + (g.z - p.z) * fwdZ(p.heading) < 0;
      const look = !st.peek && !E.busy(M) && keyDown(E, 'lookBack') && behind && d < 90;
      st.seen = clamp(st.seen + (look ? dt : -dt * 2), 0, 1);
      if (look) {
        if (!st.look) { st.look = createCam(E, { hud: true }); E.api('traffic').clearArea((p.x + g.x) / 2, (p.z + g.z) / 2, 14); }
        const bx0 = p.x - fwdX(p.heading) * 2.4, bz0 = p.z - fwdZ(p.heading) * 2.4, y = REAL.groundY(E, p.x, p.z);
        st.look.hold({ x: bx0, y: y + 2.1, z: bz0, lx: g.x, ly: REAL.groundY(E, g.x, g.z) + 0.9, lz: g.z, fov: 30 });
      } else if (st.look) { st.look.end(); st.look = null; }
      if (st.seen > 0) showMeter('m13', { label: 'במראה', k: st.seen, color: '#4cd17b', hint: 'תחזיק עוד רגע' });
      else showMeter('m13', null);
      // ראה אותו — או שעבר זמן: הוא מבין שמאחר, עוקף ונחשף לבד
      if (st.seen >= 0.9 && !st.peek) { st.peek = 0.01; st.seen = 0; showMeter('m13', null); if (st.look) { st.look.end(); st.look = null; } if (!st.at) talk(E, M, s, 'm13.17', 'msg'); E.stepChanged(M); }
      if (st.at && ((st.peek > 0 && st.t > 0.6) || st.t > 25)) { showMeter('m13', null); if (st.look) { st.look.end(); st.look = null; } beginFlee(E, M, s, st); }
      return null;
    }
    const sc = buildScene(E);
    sc.tick(dt);
    if (st.phase === 'mini_end') {
      if (st.seq.tick(dt)) { lockPlayer(E, false); st.done = true; return 'done'; }
      return null;
    }
    if (st.spin) {
      const c = V.get(M.greyVid);
      st.spinT += dt;
      if (p.vid) V.setControls(p.vid, { brake: 1 });
      if (c && st.spinT < 1.5) {
        const y = REAL.groundY(E, c.x, c.z), dx = p.x - c.x, dz = p.z - c.z, L = Math.hypot(dx, dz) || 1;
        st.spin.hold({ x: c.x + (dx / L) * 7 - (dz / L) * 3.5, y: y + 1.9, z: c.z + (dz / L) * 7 + (dx / L) * 3.5, lx: c.x, ly: y + 0.8, lz: c.z, fov: 44 });
      } else { st.spin.end(); st.spin = null; lockPlayer(E, false); }
    }
    if (st.say16 && calm && !st.spin) { st.say16 = false; talk(E, M, s, 'm13.16', 'msg'); }
    // האפור מפנה את הדרך: 80 מ' לפני השחקן (מעבר לעיקול) אין מכונית שחוסמת סמטה ברוחב 7 מ'
    if (st.phase === 'mini_flee' && (st.clr = (st.clr || 0) - dt) <= 0) { st.clr = 1.2; const me = alongRail(st.rail, p); if (me != null) { const q = pointAlong(st.rail.pts, Math.min(st.rail.total, me + 80)); E.api('traffic').clearArea(q.x ?? q[0], q.z ?? q[1], 14); } }
    const g = V.get(M.greyVid);
    if (!g) { // הרכב נעלם (ניקוי) — חוזר לאותה נקודה במסלול
      const s0 = st.rail.st.s, q = pointAlong(st.rail.pts, s0);
      M.greyVid = null;
      if (spawnGrey(E, M, { x: q.x, z: q.z, heading: q.heading })) { st.rail = createRail(E, M.greyVid, st.rail.pts, q.heading); st.rail.jump(s0); }
      return null;
    }
    const d = D(p, g), R = st.rail, s0 = R.st.s - st.off, P = sc.P;
    // הגומייה: קרוב — בורח מהר; רחוק — מאט ומחכה
    let v = d < 18 ? 18 : d < 28 ? 14 : d < 40 ? 11 : d < 55 ? 7 : d < 80 ? 4 : 0;
    // נעלם מעבר לפינה? מחכה שיוסף יראה אותו שוב (שהאפור תמיד בתמונה)
    if (d > 24 && !lineClear(E.api('city'), p.x, p.z, g.x, g.z)) v = Math.min(v, 4);
    if (st.easy) v *= 0.75;
    // יוסף לפניו על אותה דרך (עקף, או קיצר): הוא לא מחכה אלא ממהר לעבור, ומרחוק ובלי שרואים — הוא כבר בפנייה הבאה
    if ((st.meT = (st.meT || 0) - dt) <= 0) { st.meT = 0.3; const me = alongRail(R, p); st.ahead = me != null && me > R.st.s + 2 ? me - R.st.s : 0; }
    if (st.ahead > 0) { v = 19; if (st.ahead > 45 && !lineClear(E.api('city'), p.x, p.z, g.x, g.z)) { R.jump(Math.min(R.total - 10, R.st.s + st.ahead + 40)); st.ahead = 0; } }
    if (!p.vid) v = d < 120 ? 4 : 0;
    // עוקף את העגלה, ולא נכנס ברכב של יוסף
    let lat = Math.abs(s0 - sc.cart.s) < 10 ? -1.7 * clamp((10 - Math.abs(s0 - sc.cart.s)) / 4, 0, 1) : 0;
    const ahead = (p.x - g.x) * fwdX(g.heading) + (p.z - g.z) * fwdZ(g.heading), sd = (p.x - g.x) * rightX(g.heading) + (p.z - g.z) * rightZ(g.heading);
    if (ahead > -3 && ahead < 14 && Math.abs(sd) < 2.4) { lat = sd >= 0 ? -2.4 : 2.4; if (ahead > 0 && ahead < 6 && Math.abs(sd) < 1.2) v = Math.min(v, 3); }
    R.step(dt, st.spin && st.spinT < 0.4 ? 3 : v, lat);
    // חץ קטן מעל האפור (בלי עמוד אור), ונקודה במפה
    if (!st.arrow) {
      st.arrow = stage(E, 'm13-arrow');
      const geo = new THREE.ConeGeometry(0.32, 0.6, 4), mat = new THREE.MeshBasicMaterial({ color: '#ffd34a', depthTest: false, transparent: true });
      geo.rotateX(Math.PI);
      const m = new THREE.Mesh(geo, mat);
      m.userData.own = [mat];
      st.arrow.root.add(m);
    }
    // גדל עם המרחק ונראה גם מאחורי עלים — שתמיד רואים אחרי מי רודפים
    { const m = st.arrow.root.children[0], k = clamp(d / 24, 1, 5); m.scale.setScalar(k); m.renderOrder = 20; m.position.set(R.st.x, REAL.groundY(E, R.st.x, R.st.z) + 2.2 + 0.45 * k, R.st.z); m.rotation.y += dt * 3; }
    st.mk = (st.mk || 0) - dt;
    if (st.mk <= 0) { st.mk = 0.25; E.api('ui').setMarker('m13:grey', { x: R.st.x, z: R.st.z, kind: 'target', label: 'הרכב האפור', color: '#f2c14e' }); }
    sc.touch(R.st.x, R.st.z, R.st.h, R.st.v);
    sc.touch(p.x, p.z, p.heading, p.kmh / 3.6);
    if (R.done()) sc.crashEnd();
    // השורות — לפי המקום שבו יוסף נמצא (לא לפי זמן): ליד המאפייה, ולפני הפנייה ימינה אל הבאר
    if (!st.said.bakery && s0 > P.sOf(AT.bakery) - 70 && D(p, P.node(AT.bakery)) < 50) { st.said.bakery = true; talk(E, M, s, 'm13.04', 'call'); }
    if (!st.said.right && calm && s0 > P.sOf(AT.rightTurn) - 40 && D(p, P.node(AT.rightTurn)) < 55) { st.said.right = true; talk(E, M, s, 'm13.05', 'msg'); }
    if (!st.said.short) {
      const a = P.node(AT.shortA), b = P.node(AT.shortB);
      if (D(p, { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 }) < 8 && s0 > P.sOf(AT.shortA) && s0 < P.sOf(AT.shortB)) { st.said.short = true; E.notify('קיצור הדרך של שוקי — עקפת חצי רובע!', { kind: 'ok', urgent: true }); }
    }
    showMeter('m13', { label: `האפור · ${Math.round(d)} מ'`, k: clamp(1 - d / 220), color: d < 60 ? '#4cd17b' : d < 140 ? '#f2b33a' : '#e5533d' });
    st.far = d > (st.easy ? 320 : 230) && !(st.ahead > 0) ? st.far + dt : 0;
    if (st.far > 9) return { fail: 'lost' };
    if (R.done()) TRIES = 0;
    if (R.done() && d < 45) beginEnd(E, M, s, st);
    return null;
  },
  // שמירה באמצע: רק איפה במסלול (מטרים) ומה כבר נאמר
  save(st) {
    if (!st.rail) return { ph: 'spy' };
    return { ph: 'flee', s: st.phase === 'mini_end' ? 1e5 : Math.max(0, Math.round(st.rail.st.s - st.off)), said: { ...st.said } };
  },
  restore(M, s, st, E, data) {
    if (!data || data.ph !== 'flee') return;
    const sc = buildScene(E), P = sc.P, p = E.pos();
    let s0 = Math.min(P.total, Number(data.s) || 0);
    if (s0 < P.total) {
      // האפור ממשיך 60 מ' לפני יוסף: המקום של יוסף על המסלול (הקרוב לנקודה שנשמרה)
      let best = null, bd = 40;
      for (let k = 0; k <= P.total; k += 5) { const q = pointAlong(P.pts, k), d = Math.hypot(q.x - p.x, q.z - p.z) + Math.abs(k - s0) * 0.02; if (d < bd) { bd = d; best = k; } }
      if (best != null) s0 = Math.min(P.total - 5, best + 60);
      else {
        // יוסף לא על המסלול ("נסה שוב" מחזיר לתחילת השלב, או שחולץ מהמים): האפור היה מתחיל מאות מטרים ממנו, והמשימה נכשלה
        // שוב תוך 9 שניות. ממשיכים מאותו מקום במרדף — יוסף על הדרך, 55 מ' מאחוריו
        const a = pointAlong(P.pts, Math.max(0, s0 - 55));
        if (Math.hypot(a.x - p.x, a.z - p.z) > 60) E.travelTo({ x: a.x, z: a.z, heading: a.heading });
        s0 = Math.min(P.total - 5, Math.max(0, s0 - 55) + 60);
      }
    }
    const q = pointAlong(P.pts, s0);
    M.greyVid = null;
    if (!spawnGrey(E, M, { x: q.x, z: q.z, heading: q.heading })) return;
    st.rail = createRail(E, M.greyVid, P.pts, q.heading);
    st.rail.jump(s0);
    st.phase = 'mini_flee'; st.off = 0; st.far = 0; st.said = { ...(data.said || {}) };
    st.tail = null;
  },
  manual(M, s, st, E, name) {
    if (name !== 'solve') return false;
    if (st.phase === 'mini_spy') { if (!st.tail && !beginSpy(E, M, s, st)) return false; showMeter('m13', null); beginFlee(E, M, s, st); return true; }
    if (st.phase === 'mini_flee') { beginEnd(E, M, s, st); return true; }
    if (st.seq) { st.seq.stop(); st.seq = { tick: () => true, stop() {} }; return true; }
    return false;
  },
  target(M, s, st, E) {
    return st.phase === 'mini_spy' && !st.at ? { x: MARKET.x, z: MARKET.z, radius: 40, label: 'השוק' } : null;
  },
  // מי שעומד או איבד אותו: איפה האפור עכשיו (אין עמוד אור, והוא מחכה מעבר לפינה)
  guideAt(M, s, st) { return st.phase === 'mini_flee' && st.rail && !st.spin ? { x: st.rail.st.x, z: st.rail.st.z, label: 'הרכב האפור', far: true } : null; },
  help(M, s, st) { return st.phase === 'mini_flee' ? 'סע אחרי הרכב האפור. מעליו חץ צהוב' : ''; },
  objective(M, s, st) {
    if (st.phase === 'mini_spy') return st.hint && !st.peek ? `תציץ אחורה — החזק ${KEY('lookBack')}` : 'סע לשוק בעיר העתיקה';
    if (st.phase === 'mini_flee') return 'רדוף אחרי הרכב האפור';
    return 'הוא נתקע!';
  },
  exit(M, s, st, E) {
    showMeter('m13', null);
    try { E.api('traffic').ease(1); } catch { /* */ }
    clearChaseMarks(E, st);
    if (st.seq) { st.seq.stop(); lockPlayer(E, false); }
    const N = REAL.npcOf(E);
    if (N) N.despawn('grey_driver');
    if (!st.done) disposeScene();
  },
};

// ---------- שלב 2: הכרטיס והפתק ----------
function canvasCard(kind) {
  const c = document.createElement('canvas');
  c.width = 512; c.height = kind === 'card' ? 300 : 512;
  const g = c.getContext('2d'), w = c.width, h = c.height;
  const FONT = '"Rubik","Assistant","Heebo","Arial Hebrew","Arial",sans-serif';
  const t = (s, y, size, color, weight = 800) => { g.direction = 'rtl'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = color; g.font = `${weight} ${size}px ${FONT}`; g.fillText(s, w / 2, y); };
  if (kind === 'card') {
    g.fillStyle = '#f7f6f1'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#c8202a'; g.fillRect(0, 0, w, 76); g.fillRect(0, h - 18, w, 18);
    t('מגה־מוטורס', 40, 48, '#fff', 900); t('גדעון ברק', 150, 68, '#1d1f24'); t('מנכ"ל', 218, 38, '#5a5f66', 600);
  } else {
    g.fillStyle = '#ffef9a'; g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(0,0,0,.07)'; g.fillRect(0, 0, w, 60);
    t('הבוס רוצה', 160, 66, '#1f3380', 700); t('את שלושת הרמזים.', 260, 52, '#1f3380', 700); t('לפני הצוות.', 370, 72, '#1f3380', 900);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}
// נייר / שלט עם טקסטורה — אותה הגדרת חומר של חפצי הבדיקה (props: card_note), כדי שלא יתקמפל שיידר חדש; מואר מעצמו
export function litMat(tex, k = 0.55) { return new THREE.MeshStandardMaterial({ map: tex, roughness: 0.75, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: k }); }
export function paperMesh(tex, w, h) {
  const mat = litMat(tex);
  const geo = new THREE.PlaneGeometry(w, h);
  const m = new THREE.Mesh(geo, mat);
  m.userData.own = [tex, mat, geo];
  return m;
}
const car_clue = {
  wantsInteract: (M, s, st) => st.phase === 'walk' && st.near,
  enter(M, s, st, E) {
    st.phase = 'walk';
    st.req = { foot: true };
    const sc = buildScene(E);
    const V = E.api('vehicles');
    if (!M.greyVid || !V.get(M.greyVid)) {
      M.greyVid = null;
      spawnGrey(E, M, { x: sc.end.x, z: sc.end.z, heading: sc.end.heading });
      sc.crashEnd();
    }
    st.stage = stage(E, 'm13-card');
    st.card = paperMesh(canvasCard('card'), 0.21, 0.124);
    st.note = paperMesh(canvasCard('note'), 0.17, 0.17);
    const v = V.get(M.greyVid), h = v.heading;
    // ליד הדלת הפתוחה של הנהג; הכרטיס והפתק על המושב
    st.door = { x: v.x - rightX(h) * 1.6 - fwdX(h) * 0.2, z: v.z - rightZ(h) * 1.6 - fwdZ(h) * 0.2 };
    try { V.setDoor(M.greyVid, 'left', 1); V.setControls(M.greyVid, { brake: 1, handbrake: 1 }); } catch { /* */ }
    const obj = V.object3d ? V.object3d(M.greyVid) : null;
    const seat = V.seat ? V.seat(M.greyVid, 'driver') : null;
    if (obj) for (const [m, dx, rz] of [[st.card, -0.07, 0.3], [st.note, 0.11, -0.2]]) { obj.add(m); m.position.set((seat ? seat.x : -0.4) + dx, (seat ? seat.y : 0.55) + 0.05, seat ? seat.z : 0); m.rotation.set(-Math.PI / 2, 0, rz); }
  },
  tick(M, s, st, E, dt) {
    if (SC) SC.tick(dt);
    const p = E.pos();
    if (st.phase === 'walk') { st.near = !p.vid && D(p, st.door) < 2.4; if (st.car !== !!p.vid) { st.car = !!p.vid; M.dirty = true; } return null; }
    if (st.seq.tick(dt)) { st.done = true; return 'done'; }
    return null;
  },
  interact(M, s, st, E) {
    if (st.phase !== 'walk' || !st.near) return false;
    st.phase = 'look';
    // יוני לא עומד בין המצלמה לדלת
    try { const N = REAL.npcOf(E), c = N && N.companion && N.companion(); if (c && c.mode === 'with') { st.pal = true; N.companion({ with: false }); N.despawn('yoni'); } } catch { /* */ }
    const v = E.api('vehicles').get(M.greyVid);
    const p = E.pos();
    const at = v || st.door;
    faceTo(E, at.x, at.z);
    lockPlayer(E, true);
    const h = headingOf(at.x - p.x, at.z - p.z);
    const y = REAL.groundY(E, p.x, p.z);
    const hold = { x: p.x + fwdX(h) * 0.5, y: y + 1.2, z: p.z + fwdZ(h) * 0.5 };
    const eye = { x: p.x + fwdX(h) * 0.08 + rightX(h) * 0.2, y: y + 1.52, z: p.z + fwdZ(h) * 0.08 + rightZ(h) * 0.2 };
    const shot = (k, fov) => ({ x: eye.x, y: eye.y, z: eye.z, lx: hold.x, ly: hold.y - k, lz: hold.z, fov });
    const lift = (m) => {
      m.removeFromParent();
      st.stage.root.add(m);
      m.position.set(hold.x, hold.y, hold.z);
      m.lookAt(eye.x, eye.y, eye.z);
    };
    // בלי יד: הנייר מונח על ריפוד המושב, והמצלמה מתקרבת
    const seatPad = merged([part(new THREE.BoxGeometry(0.62, 0.5, 0.05), '#2a2f37', 0, 0, 0, 0, 0.1), ...[-0.17, 0, 0.17].map((x) => part(new THREE.BoxGeometry(0.012, 0.5, 0.012), '#3d4450', x, 0, 0.027, 0, 0))]);
    seatPad.userData.own = [seatPad.geometry];
    st.pad = seatPad;
    const grip = (m) => {
      st.stage.root.add(seatPad);
      seatPad.position.copy(m.position); seatPad.quaternion.copy(m.quaternion);
      seatPad.translateZ(-0.045);
    };
    const rise = () => () => {};
    st.seq = createSeq(E, M, [
      { name: 'card', kind: 'scene', min: 2.6, lines: linesOf(s, 'm13.07'), cam: (c) => c.go(shot(0.08, 36), shot(0, 22), 0.9), start: () => { lift(st.card); grip(st.card); sfx(E, 'pickup', 0.5); REAL.act(M, s, E, 'inspect', { kind: 'card_note' }); }, tick: rise(st.card) },
      { name: 'note', kind: 'scene', min: 3, lines: linesOf(s, 'm13.08'), cam: (c) => c.go(shot(0, 32), shot(0, 27), 1.4), start: () => { st.card.visible = false; lift(st.note); grip(st.note); sfx(E, 'pickup', 0.5); }, tick: rise(st.note) },
      {
        name: 'think', kind: 'scene', min: 2, lines: linesOf(s, 'm13.09'), start: () => { st.note.visible = false; st.pad.visible = false; },
        cam: (c) => c.go(null, { x: p.x - fwdX(h) * 2.2 + rightX(h) * 1.8, y: y + 1.9, z: p.z - fwdZ(h) * 2.2 + rightZ(h) * 1.8, lx: p.x + fwdX(h) * 0.8, ly: y + 1, lz: p.z + fwdZ(h) * 0.8, fov: 48 }, 1.4),
      },
    ]);
    E.stepChanged(M);
    return true;
  },
  target(M, s, st) { return st.phase === 'walk' && st.door && !st.near ? { x: st.door.x, z: st.door.z, radius: 1.6, label: 'הרכב האפור' } : null; },
  objective(M, s, st) { return st.phase !== 'walk' ? 'כרטיס ופתק' : st.near ? 'F — בדוק את המושב' : (st.car ? 'צא מהרכב וגש' : 'גש') + ' לדלת הפתוחה של הרכב האפור'; },
  exit(M, s, st, E) {
    if (st.seq) st.seq.stop();
    if (st.phase === 'look') lockPlayer(E, false);
    if (st.pal) { st.pal = false; try { REAL.npcOf(E).companion({ with: true }); } catch { /* */ } }
    for (const m of [st.card, st.note, st.pad]) if (m) { m.removeFromParent(); for (const q of m.userData.own) q.dispose(); }
    if (st.stage) st.stage.dispose();
    if (!st.done) disposeScene();
  },
};

// ---------- שלב 3: השיחה עם אלון — ניידת עוברת לאט ----------
const patrol = {
  enter(M, s, st, E) {
    const p = E.pos();
    const net = E.env().net;
    const h = p.heading;
    const a = net.nearest(p.x - fwdX(h) * 55, p.z - fwdZ(h) * 55, { maxDist: 60 }), b = net.nearest(p.x + fwdX(h) * 70, p.z + fwdZ(h) * 70, { maxDist: 60 });
    const here = net.nearest(p.x, p.z, { maxDist: 40 });
    if (!a || !b || !here) return;
    const pts = [...(net.route(a, here) || []), ...(net.route(here, b) || []).slice(1)];
    if (pts.length < 2) return;
    const hd = headingOf(pts[1][0] - pts[0][0], pts[1][1] - pts[0][1]);
    const vid = E.spawnNpc(M, 'police', { x: pts[0][0], z: pts[0][1], heading: hd }, { driver: 'none' });
    if (!vid) return;
    st.cop = createRail(E, vid, smoothPath(pts), hd);
    st.copVid = vid;
  },
  tick(M, s, st, E, dt) {
    if (SC) SC.tick(dt);
    if (!st.cop) return;
    const g = E.api('vehicles').get(st.copVid);
    if (!g) return;
    const d = D(E.pos(), g);
    st.cop.step(dt, st.cop.done() ? 0 : d < 14 ? 2.6 : 6, d < 9 ? -2.2 : 0);
  },
  exit(M, s, st, E) { if (SC) { const sc = SC; SC = null; linger(E, sc.st, sc.end, 110); } },
};

export const HANDLERS = { alley_chase, car_clue };
export const HOOKS = { 'm12.s4': shadow, 'm13.s3': patrol };
