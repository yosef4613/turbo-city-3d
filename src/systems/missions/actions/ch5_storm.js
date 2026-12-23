// במות: m21 אזהרת סערה, m22 הצלה בגשם. החתימה — stage.js; הערכה — ch56_kit.js.
// הכלים שכאן ומשמשים גם את התפאורה (ch56_ambient.js): createFlood (משטח מים ברחוב), createSplash (טבעות ונתזים),
// waterDrag (האטה במים), shapes (גאומטריה סטטית ממוזגת בצבע קודקוד), createER (כניסת המיון).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { groundY, headingOf, clamp, ease, dist, wrap, fx, fz, rand, LOOKS } from './ch56_kit.js';
import { mat, beam, cyl, sphere, textSign } from '../jobs/fx.js';

const fmtTime = (s) => { s = Math.max(0, Math.ceil(s)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
const smooth = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };

// ---------- גאומטריה סטטית ממוזגת: קריאת ציור אחת לכל התפאורה של מקום ----------
let VCM = null;
const vcMat = () => VCM || (VCM = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, metalness: 0 }));
export function shapes() {
  const list = [], m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), s = new THREE.Vector3(1, 1, 1), c = new THREE.Color();
  const put = (g, color, x, y, z, rx = 0, ry = 0, rz = 0) => {
    if (g.index) g = g.toNonIndexed();
    g.deleteAttribute('uv');
    c.set(color);
    const n = g.attributes.position.count, a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
    g.setAttribute('color', new THREE.BufferAttribute(a, 3));
    g.applyMatrix4(m4.compose(p.set(x, y, z), q.setFromEuler(e.set(rx, ry, rz)), s));
    list.push(g);
    return S;
  };
  const S = {
    box: (w, h, d, color, x, y, z, rx, ry, rz) => put(new THREE.BoxGeometry(w, h, d), color, x, y, z, rx, ry, rz),
    cyl: (r0, r1, h, color, x, y, z, rx, ry, rz, n = 7) => put(new THREE.CylinderGeometry(r0, r1, h, n), color, x, y, z, rx, ry, rz),
    ball: (r, color, x, y, z, sy = 1) => put(new THREE.SphereGeometry(r, 7, 5).scale(1, sy, 1), color, x, y, z),
    blob: (r, color, x, y, z, ry = 0) => put(new THREE.IcosahedronGeometry(r, 0), color, x, y, z, 0.4, ry, 0.2),
    mesh(shadow = true) { const g = mergeGeometries(list, false); for (const x of list) x.dispose(); list.length = 0; const o = new THREE.Mesh(g, vcMat()); o.castShadow = shadow; o.receiveShadow = true; o.userData.free = false; o.userData.own = [g]; return o; },
  };
  return S;
}

// ---------- המים ----------
// טקסטורה מצוירת: u לאורך הזרם (חוזר), v מהשפה (0) פנימה (1): שקוף ← קצף ← מים עכורים עם קווי גלים
let WATER = null;
function waterMat() {
  if (WATER) return WATER;
  const S = 256, cv = document.createElement('canvas');
  cv.width = cv.height = S;
  const g = cv.getContext('2d'), r = rand(77);
  const gr = g.createLinearGradient(0, S, 0, 0);
  gr.addColorStop(0, 'rgba(112,104,84,0)'); gr.addColorStop(0.09, 'rgba(112,104,84,0.6)'); gr.addColorStop(0.3, 'rgba(92,88,72,0.86)'); gr.addColorStop(1, 'rgba(74,74,64,0.93)');
  g.fillStyle = gr; g.fillRect(0, 0, S, S);
  const wrapDraw = (f) => { f(0); f(-S); f(S); };
  // גלים קטנים: זוגות של קו בהיר וקו כהה
  for (let i = 0; i < 120; i++) {
    const x = r() * S, y = r() * S * 0.86, w = 14 + r() * 40, a = 0.1 + r() * 0.2, b = 2 + r() * 4;
    wrapDraw((o) => {
      g.lineWidth = 1 + r() * 1.4;
      g.strokeStyle = `rgba(205,208,196,${a})`; g.beginPath(); g.moveTo(x + o - w / 2, y); g.quadraticCurveTo(x + o, y - b, x + o + w / 2, y); g.stroke();
      g.strokeStyle = `rgba(34,34,30,${a * 0.9})`; g.beginPath(); g.moveTo(x + o - w / 2, y + 2.5); g.quadraticCurveTo(x + o, y - b + 2.5, x + o + w / 2, y + 2.5); g.stroke();
    });
  }
  // קצף בשפה
  for (let i = 0; i < 190; i++) {
    const x = r() * S, y = S - S * (0.05 + Math.pow(r(), 1.6) * 0.15), q = 1 + r() * 4;
    wrapDraw((o) => { g.fillStyle = `rgba(232,232,222,${0.18 + r() * 0.34})`; g.beginPath(); g.ellipse(x + o, y, q * 1.7, q * 0.7, 0, 0, 7); g.fill(); });
  }
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.ClampToEdgeWrapping;
  WATER = new THREE.MeshStandardMaterial({ map: t, transparent: true, depthWrite: false, roughness: 0.16, metalness: 0.05, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  WATER.name = 'ch5-flood';
  return WATER;
}
// o: { path: [[x,z],...], w: רוחב, level: מטרים, ramp: כמה מטרים מהקצה עד העומק המלא (לאורך), rampW: כנ"ל לרוחב,
//      flat: מפלס ישר (level מעל הגובה באמצע תחילת המסלול) במקום צמוד לקרקע, flush: הקצה הראשון חתוך (קיר), step }
// → { mesh, level, set(level), depthAt(x,z), tick(t), dispose() }
export function createFlood(E, o) {
  const P = o.path, step = o.step || 1.6, W = o.w, seg = [0];
  for (let i = 1; i < P.length; i++) seg.push(seg[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
  const L = seg[seg.length - 1], ramp = o.ramp || 5, rampW = o.rampW || Math.min(3, W / 3);
  const at = (s) => {
    let i = 1; while (i < P.length - 1 && seg[i] < s) i++;
    const a = P[i - 1], b = P[i], l = seg[i] - seg[i - 1] || 1, t = clamp((s - seg[i - 1]) / l, 0, 1);
    // הניצב — ממוצע חלק ליד הפינות
    const dir = (k) => { const u = P[Math.max(0, Math.min(P.length - 2, k))], v = P[Math.max(1, Math.min(P.length - 1, k + 1))]; return headingOf(v[0] - u[0], v[1] - u[1]); };
    const h0 = dir(i - 1), near = 7, hp = seg[i] - s < near && i < P.length - 1 ? h0 + wrap(dir(i) - h0) * 0.5 * (1 - (seg[i] - s) / near) : s - seg[i - 1] < near && i > 1 ? h0 + wrap(dir(i - 2) - h0) * 0.5 * (1 - (s - seg[i - 1]) / near) : h0;
    return { x: a[0] + (b[0] - a[0]) * t, z: a[1] + (b[1] - a[1]) * t, h: hp };
  };
  const nx = Math.max(2, Math.round(L / step)), nz = Math.max(4, Math.round(W / step));
  const N = (nx + 1) * (nz + 1), pos = new Float32Array(N * 3), uv = new Float32Array(N * 2), nor = new Float32Array(N * 3), G = new Float32Array(N), K = new Float32Array(N), D0 = new Float32Array(N), idx = [];
  const base = groundY(E, P[0][0], P[0][1]);
  const prof = (s, lat) => smooth((o.flush ? L - s : Math.min(s, L - s)) / ramp) * smooth((W / 2 - Math.abs(lat)) / rampW);
  for (let i = 0, k = 0; i <= nx; i++) {
    const s = (L * i) / nx, q = at(s);
    for (let j = 0; j <= nz; j++, k++) {
      const lat = W * (j / nz - 0.5), x = q.x + Math.cos(q.h) * lat, z = q.z + Math.sin(q.h) * lat;
      const d = Math.min(o.flush ? L - s : Math.min(s, L - s), W / 2 - Math.abs(lat));
      pos[k * 3] = x; pos[k * 3 + 2] = z; nor[k * 3 + 1] = 1;
      G[k] = groundY(E, x, z); K[k] = prof(s, lat); D0[k] = d;
      uv[k * 2] = (s + lat * 0.8) / 9; uv[k * 2 + 1] = clamp(d / 5, 0, 1) * 0.985 + 0.005;
      if (i < nx && j < nz) idx.push(k, k + 1, k + nz + 1, k + 1, k + nz + 2, k + nz + 1);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  geo.setIndex(idx);
  const mesh = new THREE.Mesh(geo, waterMat());
  mesh.name = 'flood'; mesh.receiveShadow = true; mesh.renderOrder = 3;
  const F = {
    mesh, level: -1, L,
    set(v) {
      if (Math.abs(v - F.level) < 0.004) return;
      F.level = v;
      mesh.visible = v > 0.012;
      for (let k = 0; k < N; k++) pos[k * 3 + 1] = o.flat ? base + v : G[k] + v * K[k] + 0.02 - 0.05 * (1 - Math.min(1, D0[k] / 0.8));
      geo.attributes.position.needsUpdate = true;
      geo.computeBoundingSphere();
    },
    depthAt(x, z) {
      if (F.level <= 0.012) return 0;
      let best = 1e9, s = 0, lat = 0;
      for (let i = 1; i < P.length; i++) {
        const ax = P[i - 1][0], az = P[i - 1][1], dx = P[i][0] - ax, dz = P[i][1] - az, l = seg[i] - seg[i - 1] || 1, t = clamp(((x - ax) * dx + (z - az) * dz) / (l * l), 0, 1);
        const ex = x - ax - dx * t, ez = z - az - dz * t, d = Math.hypot(ex, ez);
        if (d < best) { best = d; s = seg[i - 1] + l * t; lat = d; }
      }
      if (lat > W / 2) return 0;
      if (o.flat) { const u = headingOf(P[1][0] - P[0][0], P[1][1] - P[0][1]); if (o.flush && (x - P[0][0]) * fx(u) + (z - P[0][1]) * fz(u) < 0) return 0; return Math.max(0, base + F.level - groundY(E, x, z)); }
      return F.level * prof(s, lat);
    },
    tick(t) { waterMat().map.offset.x = (t * 0.035) % 1; mesh.position.y = Math.sin(t * 1.3 + base) * 0.008; },
    dispose() { mesh.removeFromParent(); geo.dispose(); },
  };
  F.set(o.level || 0);
  return F;
}

// טבעות ונתזים — שתי קריאות ציור לכל המים שבסביבה (חיבור: הצבע נמוג לשחור במקום שקיפות לכל מופע)
let FOAM = null, RING = null, DROP = null;
export function createSplash(parent) {
  if (!FOAM) { FOAM = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }); FOAM.name = 'ch5-splash'; RING = new THREE.RingGeometry(0.8, 1, 18).rotateX(-Math.PI / 2); DROP = new THREE.OctahedronGeometry(0.05, 0); }
  const NR = 36, ND = 60;
  const rings = new THREE.InstancedMesh(RING, FOAM, NR), drops = new THREE.InstancedMesh(DROP, FOAM, ND);
  const R = Array.from({ length: NR }, () => ({ t: 9, life: 1, x: 0, y: 0, z: 0, r: 1, a: 0.3 })), D = Array.from({ length: ND }, () => ({ t: 9, life: 1, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, k: 1 }));
  const m = new THREE.Matrix4(), c = new THREE.Color();
  for (const o of [rings, drops]) { o.frustumCulled = false; o.renderOrder = 4; o.count = 0; o.setColorAt(0, c.set(0)); parent.add(o); }
  let ri = 0, di = 0, seed = rand(5);
  const S = {
    ring(x, y, z, r = 0.6, a = 0.28, life = 0.9) { const q = R[ri = (ri + 1) % NR]; q.t = 0; q.life = life; q.x = x; q.y = y + 0.015; q.z = z; q.r = r; q.a = a; },
    burst(x, y, z, n, up = 2.2, out = 1.4, k = 1, h) {
      for (let i = 0; i < n; i++) { const q = D[di = (di + 1) % ND], a = h == null ? seed() * 6.28 : h + (seed() - 0.5) * 1.1, v = out * (0.4 + seed()); q.t = 0; q.life = 0.35 + seed() * 0.4; q.x = x; q.y = y; q.z = z; q.vx = fx(a) * v; q.vz = fz(a) * v; q.vy = up * (0.5 + seed() * 0.7); q.k = k * (0.6 + seed()); }
    },
    tick(dt) { for (const q of R) q.t += dt; for (const q of D) if (q.t < q.life) { q.t += dt; q.vy -= 9 * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; } },
    frame() {
      let n = 0;
      for (const q of R) { const u = q.t / q.life; if (u >= 1) continue; const k = q.r * (0.2 + 0.8 * Math.sqrt(u)); m.makeScale(k, 1, k).setPosition(q.x, q.y, q.z); rings.setMatrixAt(n, m); rings.setColorAt(n++, c.setScalar(q.a * (1 - u))); }
      rings.count = n; rings.visible = n > 0; if (n) { rings.instanceMatrix.needsUpdate = true; rings.instanceColor.needsUpdate = true; }
      n = 0;
      for (const q of D) { const u = q.t / q.life; if (u >= 1) continue; m.makeScale(q.k, q.k * 1.5, q.k).setPosition(q.x, q.y, q.z); drops.setMatrixAt(n, m); drops.setColorAt(n++, c.setScalar(0.42 * (1 - u * 0.7))); }
      drops.count = n; drops.visible = n > 0; if (n) { drops.instanceMatrix.needsUpdate = true; drops.instanceColor.needsUpdate = true; }
    },
    dispose() { rings.dispose(); drops.dispose(); rings.removeFromParent(); drops.removeFromParent(); },
  };
  return S;
}

// השחקן במים: הרכב מאט ומתיז, הולך הרגל מאט ומשאיר טבעות. floods() → רשימה; o.onDeep(d) — נכנסו לעומק שהמנוע לא אוהב
const DEEP = 0.45;
export function waterDrag(E, floods, S, o = {}) {
  let acc = 0, was = 0, deepT = 0;
  const P = E.api('player'), V = E.api('vehicles');
  return {
    depth: 0,
    tick(dt) {
      const p = E.pos();
      let d = 0;
      for (const f of floods()) d = Math.max(d, f.depthAt(p.x, p.z));
      this.depth = d;
      if (P.setPace) { const k = !p.vid && d > 0.06 ? 0.55 : 1; if (k !== was) { was = k; P.setPace(k); } } // (player: עוד לא קיים — ראו הדוח)
      deepT = Math.max(0, deepT - dt);
      if (d < 0.05) return;
      const y = groundY(E, p.x, p.z) + d;
      acc += dt;
      if (p.vid) {
        const v = V.get(p.vid);
        if (!v) return;
        const sp = v.speed || 0, a = Math.abs(sp), lim = d > DEEP ? 1.7 : 15 - 8 * clamp((d - 0.08) / 0.24, 0, 1);
        if (a > lim) { const k = clamp((a - lim) / 4, 0.12, 0.8); V.setControls(p.vid, { throttle: sp < 0 ? k : 0, brake: sp < 0 ? 0 : k, steer: E.axis ? E.axis('x') : 0, keys: 1 }); }
        if (d > DEEP && !deepT && o.onDeep) { deepT = 6; o.onDeep(d); }
        if (a > 1.2 && acc > 0.05) {
          acc = 0;
          const sd = (V.spec(v.type) || { w: 1.9, len: 4.6 }), h = v.heading, k = clamp(a / 9, 0.3, 1);
          for (const q of [-1, 1]) {
            const x = v.x + Math.cos(h) * q * sd.w * 0.5 + fx(h) * sd.len * 0.3 * Math.sign(sp), z = v.z + Math.sin(h) * q * sd.w * 0.5 + fz(h) * sd.len * 0.3 * Math.sign(sp);
            S.burst(x, y, z, 2, 1.2 + 2.2 * k, 1 + 2.4 * k, 0.9 + k, h + q * 1.35);
          }
          S.ring(v.x - fx(h) * sd.len * 0.45, y, v.z - fz(h) * sd.len * 0.45, 1.3 + k, 0.2 * k + 0.08, 1.1);
        }
      } else if (p.speed > 0.3 ? acc > 0.28 : acc > 0.9) { acc = 0; S.ring(p.x, y, p.z, 0.55 + p.speed * 0.12, 0.3); if (p.speed > 0.8) S.burst(p.x, y, p.z, 3, 1.1, 0.7, 0.6); }
    },
    dispose() { if (P.setPace) P.setPace(1); },
  };
}

// המים של במה אחת: k.water(...) — משטחים + נתזים + האטה, והכול נמחק בסוף
function water(k, o = {}) {
  const list = [], S = createSplash(k.group()), drag = waterDrag(k.E, () => list, S, o);
  const rnd = rand(9), goal = new Map();
  k.onTick((dt) => {
    for (const [f, g] of goal) { const d = g.to - f.level; if (Math.abs(d) < 0.005) { f.set(g.to); goal.delete(f); } else f.set(f.level + Math.sign(d) * Math.min(Math.abs(d), g.v * dt)); }
    drag.tick(dt); S.tick(dt);
    // טיפות גשם על המים, רק ליד השחקן
    const p = k.pos();
    for (let i = 0; i < 1; i++) { if (rnd() > 0.35) break; const x = p.x + (rnd() - 0.5) * 26, z = p.z + (rnd() - 0.5) * 26; for (const f of list) { const d = f.depthAt(x, z); if (d > 0.04) { S.ring(x, k.ground(x, z) + d, z, 0.16 + rnd() * 0.16, 0.22, 0.5); break; } } }
  });
  k.onFrame((dt, t) => { for (const f of list) f.tick(t); S.frame(); });
  k.onDispose(() => { drag.dispose(); S.dispose(); for (const f of list) f.dispose(); });
  return {
    S, list, get depth() { return drag.depth; },
    flood(q) { const f = createFlood(k.E, q); list.push(f); k.add(f.mesh); return f; },
    // המפלס עולה/יורד אל to תוך sec שניות
    rise(f, to, sec = 4) { goal.set(f, { to, v: Math.max(0.01, Math.abs(to - f.level) / sec) }); },
    depthAt(x, z) { let d = 0; for (const f of list) d = Math.max(d, f.depthAt(x, z)); return d; },
  };
}
