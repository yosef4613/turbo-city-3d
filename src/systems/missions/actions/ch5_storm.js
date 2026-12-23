// במות: m21 אזהרת סערה, m22 הצלה בגשם. החתימה — stage.js; הערכה — ch56_kit.js.
// הכלים שכאן ומשמשים גם את התפאורה (ch56_ambient.js): createFlood (משטח מים ברחוב), createSplash (טבעות ונתזים),
// waterDrag (האטה במים), shapes (גאומטריה סטטית ממוזגת בצבע קודקוד), createER (כניסת המיון).
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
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
  WATER = new THREE.MeshStandardMaterial({ map: t, transparent: true, depthWrite: false, roughness: 0.34, metalness: 0, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  WATER.emissive.set(0xaab4bc); WATER.emissiveMap = t; WATER.emissiveIntensity = 0; // בלילה — מעט אור רחוב על המים (createFlood.tick)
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
  const base = groundY(E, P[0][0], P[0][1]), span = Math.max(4, Math.min(W, o.flush ? L * 2 : L) / 2);
  const prof = (s, lat) => smooth((o.flush ? L - s : Math.min(s, L - s)) / ramp) * smooth((W / 2 - Math.abs(lat)) / rampW);
  for (let i = 0, k = 0; i <= nx; i++) {
    const s = (L * i) / nx, q = at(s);
    for (let j = 0; j <= nz; j++, k++) {
      const lat = W * (j / nz - 0.5), x = q.x + Math.cos(q.h) * lat, z = q.z + Math.sin(q.h) * lat;
      const d = Math.min(o.flush ? L - s : Math.min(s, L - s), W / 2 - Math.abs(lat));
      pos[k * 3] = x; pos[k * 3 + 2] = z; nor[k * 3 + 1] = 1;
      G[k] = groundY(E, x, z); K[k] = prof(s, lat); D0[k] = d;
      uv[k * 2] = (s + lat * 0.8) / 9; uv[k * 2 + 1] = clamp(d / span, 0, 1) * 0.985 + 0.005;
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
    tick(t) { const w = waterMat(), h = E.tod ? E.tod() : 12; w.map.offset.x = (t * 0.035) % 1; w.emissiveIntensity = h > 19.5 || h < 5.5 ? 0.7 : h > 17.5 ? 0.25 : 0; mesh.position.y = Math.sin(t * 1.3 + base) * 0.008; },
    dispose() { mesh.removeFromParent(); geo.dispose(); },
  };
  F.set(o.level || 0);
  return F;
}

// הילת אור על הקרקע ועל המים סביב מנורה (בלי אור חי): עיגול מצויר, חיבור. intensity לפי השעה
let POOL = null, POOLG = null;
export function lightPool(E, x, z, r = 5, y) {
  if (!POOL) {
    const cv = document.createElement('canvas'); cv.width = cv.height = 128;
    const g = cv.getContext('2d'), q = g.createRadialGradient(64, 64, 2, 64, 64, 63);
    q.addColorStop(0, 'rgb(215,176,112)'); q.addColorStop(0.35, 'rgb(128,102,62)'); q.addColorStop(0.7, 'rgb(48,38,23)'); q.addColorStop(1, 'rgb(0,0,0)');
    g.fillStyle = q; g.fillRect(0, 0, 128, 128);
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;
    POOL = new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
    POOLG = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
  }
  const o = new THREE.Mesh(POOLG, POOL), h = E.tod ? E.tod() : 12;
  o.position.set(x, (Number.isFinite(y) ? y : groundY(E, x, z)) + 0.05, z); o.scale.set(r, 1, r); o.renderOrder = 5;
  o.visible = h > 17.5 || h < 6;
  return o;
}

// זרקור עבודה על חצובה, פונה אל to: עמוד, ראש זוהר, והילה על מה שהוא מאיר
function workLight(k, S, at, to, r = 9, y) {
  const g = k.ground(at.x, at.z), h = headingOf(to.x - at.x, to.z - at.z);
  for (const a of [0, 2.1, 4.2]) S.cyl(0.025, 0.03, 1.5, 0xe0b020, at.x + fx(a) * 0.32, g + 0.68, at.z + fz(a) * 0.32, -fz(a) * -0.42, 0, -fx(a) * -0.42, 5);
  S.cyl(0.03, 0.03, 1.5, 0x3a3d40, at.x, g + 1.9, at.z);
  const m = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.36, 0.14), mat('#fff6da', { r: 0.4, m: 0, e: 0xfff0c8, ei: 1.6 }));
  m.userData.own = [m.geometry]; m.position.set(at.x, g + 2.75, at.z); m.rotation.set(0, -h, 0); k.add(m);
  k.add(lightPool(k.E, to.x, to.z, r, y));
}

// טבעות ונתזים — שתי קריאות ציור לכל המים שבסביבה (חיבור: הצבע נמוג לשחור במקום שקיפות לכל מופע)
let FOAM = null, RING = null, DROP = null;
export function createSplash(parent) {
  if (!FOAM) { FOAM = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }); FOAM.name = 'ch5-splash'; RING = new THREE.RingGeometry(0.8, 1, 18).rotateX(-Math.PI / 2); DROP = new THREE.OctahedronGeometry(0.028, 0); }
  const NR = 36, ND = 110;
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
      for (const q of D) { const u = q.t / q.life; if (u >= 1) continue; m.makeScale(q.k, q.k * 1.5, q.k).setPosition(q.x, q.y, q.z); drops.setMatrixAt(n, m); drops.setColorAt(n++, c.setScalar(0.32 * (1 - u * 0.7))); }
      drops.count = n; drops.visible = n > 0; if (n) { drops.instanceMatrix.needsUpdate = true; drops.instanceColor.needsUpdate = true; }
    },
    dispose() { rings.dispose(); drops.dispose(); rings.removeFromParent(); drops.removeFromParent(); },
  };
  return S;
}

// השחקן במים: הרכב מאט ומתיז, הולך הרגל מאט ומשאיר טבעות. floods() → רשימה; o.free — רק נתזים, בלי האטה (שלוליות); o.onDeep(d) — נכנסו לעומק שהמנוע לא אוהב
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
      if (P.setPace && !o.free) { const k = !p.vid && d > 0.06 ? 0.55 : 1; if (k !== was) { was = k; P.setPace(k); } } // (player: עוד לא קיים — ראו הדוח)
      deepT = Math.max(0, deepT - dt);
      if (d < 0.05) return;
      const y = groundY(E, p.x, p.z) + d;
      acc += dt;
      if (p.vid) {
        const v = V.get(p.vid);
        if (!v) return;
        const sp = v.speed || 0, a = Math.abs(sp), lim = d > DEEP ? 1.7 : 15 - 8 * clamp((d - 0.08) / 0.24, 0, 1);
        if (a > lim && !o.free) { const k = clamp((a - lim) / 4, 0.12, 0.8); V.setControls(p.vid, { throttle: sp < 0 ? k : 0, brake: sp < 0 ? 0 : k, steer: E.axis ? E.axis('x') : 0, keys: 1 }); }
        if (d > DEEP && !deepT && o.onDeep) { deepT = 6; o.onDeep(d); }
        if (a > 1.2 && acc > 0.05) {
          acc = 0;
          const sd = (V.spec(v.type) || { w: 1.9, len: 4.6 }), h = v.heading, k = clamp(a / 9, 0.3, 1);
          for (const q of [-1, 1]) {
            const x = v.x + Math.cos(h) * q * sd.w * 0.5 + fx(h) * sd.len * 0.3 * Math.sign(sp), z = v.z + Math.sin(h) * q * sd.w * 0.5 + fz(h) * sd.len * 0.3 * Math.sign(sp);
            S.burst(x, y, z, 4, 1.2 + 2.2 * k, 1 + 2.4 * k, 0.9 + k, h + q * 1.35);
          }
          S.ring(v.x - fx(h) * sd.len * 0.45, y, v.z - fz(h) * sd.len * 0.45, 1.3 + k, 0.2 * k + 0.08, 1.1);
        }
      } else if (p.speed > 0.3 ? acc > 0.28 : acc > 0.9) { acc = 0; S.ring(p.x, y, p.z, 0.55 + p.speed * 0.12, 0.3); if (p.speed > 0.8) S.burst(p.x, y, p.z, 3, 1.1, 0.7, 0.6); }
    },
    dispose() { if (P.setPace && !o.free) P.setPace(1); },
  };
}

// הבזק ברק עכשיו (render.strike, מכונה 50). far — רק הארה בעננים
const strike = (E, far) => { try { const R = E.api('render'); if (R.strike) R.strike(!far); } catch { /* */ } };
// בנייה בחלקים: פעולה אחת כל שני צעדים, כדי שההתקרבות לא תתקע פריים. done — כשהכול עומד
function spread(k, steps, done) {
  let i = 0, n = 0;
  k.onTick(() => { if (i >= steps.length || n++ % 2) return; steps[i++](); if (i === steps.length && done) done(); });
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

// ---------- מראות (גברים בלבד) ----------
const FIREMAN = { ...LOOKS.worker, outfit: { top: 'vest', shirt: '#c9a227', main: '#1f2a44', trousers: '#1f2a44', trim: '#f4f4d0' }, accessories: ['kippah', 'radio'] };
const TRADER1 = { ...LOOKS.driver, outfit: { top: 'shirt', shirt: '#e7e2d2', main: '#5b4630', trousers: '#3a3733' } };
const DOCTOR = { ...LOOKS.man, age: 48, glasses: { style: 'round', color: '#2a2622' }, outfit: { top: 'suit', shirt: '#dfe9f2', main: '#f3f4f2', trousers: '#39424f' }, accessories: ['kippah', 'watch'] };
const DRIVER2 = { ...LOOKS.youth, age: 27, beard: { style: 'short', color: '#3a2a1c' }, outfit: { top: 'shirt', shirt: '#b8c6d6', main: '#2c3446', trousers: '#2c3446' } };
const TRADER2 = { ...LOOKS.man, build: { width: 1.12, belly: 0.5 }, outfit: { top: 'overalls', shirt: '#d9d4c6', main: '#3f6b4a', trousers: '#3f6b4a' } };

// ---------- m21.s2: שקי החול והקיר בשוק ----------
// הקיר נבנה לרוחב סמטת הנחושת, בין שני הבתים (A—B); דרומה ממנו הסמטה יורדת אל הנהר, ומשם המים עולים
const WALL = { a: [1322.4, 1885.6], b: [1341.7, 1881.8] }, LANE = { x: 1332, z: 1880 };
const VEG = [0xc8402e, 0xe08a2a, 0x5f9a3c, 0xd9b53a, 0x7c3f6e, 0x86a84a];
const merged = (g) => { const m = mergeGeometries(g, false); for (const x of g) x.dispose(); return m; };
function crateGeo() {
  const g = [], w = 0.6, h = 0.3, d = 0.42, t = 0.03;
  const b = (x, y, z, X, Y, Z) => g.push(new THREE.BoxGeometry(x, y, z).translate(X, Y, Z));
  for (const s of [-1, 1]) for (const y of [0.07, 0.2]) { b(w, 0.09, t, 0, y, (s * d) / 2); b(t, 0.09, d, (s * w) / 2, y, 0); }
  for (const x of [-1, 1]) for (const z of [-1, 1]) b(0.05, h, 0.05, (x * (w - 0.06)) / 2, h / 2, (z * (d - 0.06)) / 2);
  b(w - 0.04, 0.14, d - 0.04, 0, 0.09, 0);
  return merged(g);
}
function vegGeo() {
  const g = [], r = rand(3);
  for (let i = 0; i < 8; i++) g.push(new THREE.IcosahedronGeometry(0.085, 0).translate(((i % 4) - 1.5) * 0.13 + (r() - 0.5) * 0.03, 0.2 + r() * 0.04, i < 4 ? -0.09 : 0.09));
  return merged(g);
}
function buildWall(k) {
  const A = WALL.a, B = WALL.b, len = Math.hypot(B[0] - A[0], B[1] - A[1]), along = headingOf(B[0] - A[0], B[1] - A[1]);
  const cols = Math.floor(len / 0.63), rows = 4, extra = 4, max = cols * rows + extra;
  const g1 = crateGeo(), g2 = vegGeo();
  const wood = new THREE.InstancedMesh(g1, mat('#9a7347', { r: 0.9, m: 0 }), max), veg = new THREE.InstancedMesh(g2, mat('#ffffff', { r: 0.7, m: 0 }), max);
  wood.userData.own = [g1, wood]; veg.userData.own = [g2, veg];
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1), zero = new THREE.Vector3(0, 0, 0), c = new THREE.Color(), r = rand(21);
  const bump = [];
  for (let i = 0; i < max; i++) { veg.setColorAt(i, c.set(VEG[Math.floor(r() * VEG.length)])); wood.setColorAt(i, c.setScalar(0.8 + r() * 0.35)); bump.push([(r() - 0.5) * 0.05, (r() - 0.5) * 0.09]); }
  const setAt = (i, x, y, z, ry, rx, on) => { m.compose(p.set(x, y, z), q.setFromEuler(e.set(rx || 0, ry, 0)), on ? one : zero); wood.setMatrixAt(i, m); veg.setMatrixAt(i, m); wood.instanceMatrix.needsUpdate = veg.instanceMatrix.needsUpdate = true; };
  for (let i = 0; i < max; i++) setAt(i, A[0], -50, A[1], 0, 0, false);
  for (const o of [wood, veg]) { o.frustumCulled = false; o.castShadow = o === wood; k.add(o); }
  const dry = { x: Math.sin(along - Math.PI / 2), z: -Math.cos(along - Math.PI / 2) }; // הצד היבש — צפונה (שמאלה מ-A אל B)
  const W = {
    cols, rows, dry, shown: 0, want: 0, extra0: cols * rows, t: 0, drops: [],
    // מקום לאורך הקיר: u ב-0..1, off — כמה מטרים אל הצד היבש; h — פונה אל הקיר
    at(u, off = 0) { return { x: A[0] + (B[0] - A[0]) * u + dry.x * off, z: A[1] + (B[1] - A[1]) * u + dry.z * off, h: headingOf(-dry.x, -dry.z) }; },
    crate(i, dy = 0, off = 0, spin = 0) {
      const row = Math.floor(i / cols), a = W.at(clamp(((i % cols) + 0.5 + (row % 2) * 0.35) / (cols + 0.4), 0, 1), off + bump[i][0]);
      setAt(i, a.x, groundY(k.E, a.x, a.z) + row * 0.3 + dy, a.z, Math.PI / 2 - along + bump[i][1], spin, true);
    },
    hide(i) { setAt(i, 0, -50, 0, 0, 0, false); },
    free: setAt,
    setRows(n, now) { W.want = Math.min(cols * rows, Math.round(n * cols)); if (now) while (W.shown < W.want) W.crate(W.shown++); },
    // הארגזים מונחים אחד אחרי השני, כל אחד נופל קצת למקום
    tick(dt) {
      W.t -= dt;
      if (W.shown < W.want && W.t <= 0) { W.t = 0.09; W.drops.push({ i: W.shown++, y: 0.5 }); }
      for (let j = W.drops.length - 1; j >= 0; j--) { const d = W.drops[j]; d.y = Math.max(0, d.y - dt * 2.6); W.crate(d.i, d.y); if (d.y <= 0) W.drops.splice(j, 1); }
    },
  };
  return W;
}
function buildStalls(k) {
  const S = shapes(), spots = [{ x: 1339.6, z: 1873.2, h: -1.42 }, { x: 1338.9, z: 1877.6, h: -1.42 }, { x: 1316.2, z: 1878.6, h: 0.42 }, { x: 1311.6, z: 1876.4, h: 0.42 }];
  const r = rand(12), cl = [0xb8352c, 0x2f6f9f, 0x3f7f45, 0xc98a1f];
  spots.forEach((s, i) => {
    const y = k.ground(s.x, s.z), c = Math.cos(s.h), n = Math.sin(s.h);
    const at = (lx, ly, lz) => [s.x + c * lx - n * lz, y + ly, s.z + n * lx + c * lz];
    const bx = (w, h, d, col, lx, ly, lz, rx = 0) => S.box(w, h, d, col, ...at(lx, ly, lz), rx, -s.h, 0);
    bx(2.6, 0.08, 1.1, 0x7a5a38, 0, 0.78, 0); bx(2.5, 0.7, 0.05, 0x5f4429, 0, 0.4, -0.5);
    for (const px of [-1.25, 1.25]) for (const pz of [-0.55, 0.55]) bx(0.07, 2.25, 0.07, 0x4c3824, px, 1.12, pz);
    for (let j = 0; j < 6; j++) bx(0.46, 0.05, 1.7, j % 2 ? 0xf0ead8 : cl[i % 4], -1.15 + j * 0.46, 2.27, -0.1);
    for (let j = 0; j < 12; j++) S.blob(0.11, VEG[(j + i) % VEG.length], ...at(-1.05 + (j % 6) * 0.42 + r() * 0.06, 0.92, j < 6 ? -0.25 : 0.2), r() * 6);
    bx(0.12, 0.16, 0.12, 0xffe7a8, 0.6, 2.02, -0.3);
  });
  // עגלת ארגזים — משם הסוחרים לוקחים
  const g = { x: 1326.5, z: 1866.5 }, y = k.ground(g.x, g.z);
  S.box(2.0, 0.12, 1.1, 0x6b5034, g.x, y + 0.52, g.z);
  for (const q of [-0.65, 0.65]) S.cyl(0.26, 0.26, 0.08, 0x2a2624, g.x + q, y + 0.26, g.z + 0.6, Math.PI / 2, 0, 0, 10);
  for (let i = 0; i < 7; i++) S.box(0.58, 0.28, 0.4, i % 2 ? 0x9a7347 : 0x8a6338, g.x - 0.6 + (i % 3) * 0.6, y + 0.72 + Math.floor(i / 3) * 0.29, g.z, 0, r() * 0.2);
  k.add(S.mesh());
  return { cart: g };
}

function stageSacks(k) {
  const { st, s, E, N } = k, P = st.rp, U = 0.52; // U — איפה הפרצה לאורך הקיר
  const LEVELS = [0.14, 0.32, 0.5, 0.68];
  let sta = null, mk = null, building = false, placed = 0, ph = '', t = 0, hold = null, waved = false;
  // --- התחנה: ערימת שקים וכבאי ---
  function station() {
    const f = P.list[0].group.position, l = P.list[P.list.length - 1].group.position, S = shapes(), r = rand(4);
    const rd = E.place(s.pickup, 'road'), h = headingOf(f.x - rd.x, f.z - rd.z), c = { x: (f.x + l.x) / 2 + fx(h) * 1.25, z: (f.z + l.z) / 2 + fz(h) * 1.25 }, y = k.ground(c.x, c.z);
    S.box(2.6, 0.12, 1.2, 0x7d6243, c.x, y + 0.06, c.z, 0, -h);
    [[6, 0], [6, 0], [5, 1], [4, 1], [3, 2], [2, 2]].forEach(([n, row], q) => {
      for (let j = 0; j < n; j++) { const lx = (j - (n - 1) / 2) * 0.42, lz = q % 2 ? 0.24 : -0.24; S.ball(0.24, r() < 0.5 ? 0xb39b6b : 0xa58e60, c.x + Math.cos(h) * lx + fx(h) * lz, y + 0.22 + row * 0.19, c.z + Math.sin(h) * lx + fz(h) * lz, 0.46); }
    });
    k.add(S.mesh());
    const at = { x: c.x + Math.cos(h) * 1.9 - fx(h) * 0.7, z: c.z + Math.sin(h) * 1.9 - fz(h) * 0.7, h: wrap(h + Math.PI) };
    k.npc('m21_fire', at, { look: FIREMAN });
    return {};
  }
  function fireman(p) {
    const g = k.get('m21_fire');
    if (!g || dist(p, g) > 40) return;
    k.look('m21_fire', p);
    const left = P.list.some((q) => q.state === 'shop');
    if (left && !sta.pt) { sta.pt = true; N.point('m21_fire', true); k.after(2.6, () => N.point('m21_fire', false)); }
    if (!left && !sta.bye) { sta.bye = true; N.wave('m21_fire', true); k.after(4, () => N.wave('m21_fire', false)); }
  }
  // --- השוק ---
  function market() {
    const len = Math.hypot(WALL.b[0] - WALL.a[0], WALL.b[1] - WALL.a[1]), o = {};
    building = true;
    spread(k, [
      () => { o.w = water(k); },
      () => { o.wall = buildWall(k); o.wall.setRows(1.4, true); },
      () => { o.cart = buildStalls(k).cart; },
      () => { o.C = k.crowd(24); },
      () => { const D = o.wall.dry, mid = o.wall.at(0.5, -0.12); o.main = o.w.flood({ path: [[mid.x, mid.z], [mid.x - D.x * 9 + 1.5, mid.z - D.z * 9], [1347, 1909], [1350, 1926]], w: len + 5, flat: true, flush: true, ramp: 6, rampW: 2, level: LEVELS[0] }); },
      () => { const mid = o.wall.at(0.5, 0.18); o.spill = o.w.flood({ path: [[mid.x, mid.z], [1328.5, 1874], [1320, 1862.5]], w: 15, flush: true, ramp: 9, rampW: 4, level: 0 }); },
      // יוני ושני סוחרים (דמויות)
      () => k.npc('yoni', o.wall.at(U + 0.13, 1.25)),
      () => k.npc('m21_t1', o.wall.at(U - 0.16, 1.1), { look: TRADER1 }),
      () => k.npc('m21_t2', o.wall.at(0.86, 1.1), { look: TRADER2 }),
    ], () => {
      const { wall, C, cart } = o;
      // ועוד שלושה שמביאים ארגזים מהעגלה (קהל)
      o.haul = [0.2, 0.42, 0.72].map((u, i) => {
        const at = { x: cart.x - 1 + i, z: cart.z + 1.15 }, q = { a: C.add({ ...at, kind: i === 1 ? 'bochur' : 'man' }), u, full: true, stop: false };
        const go = () => C.walk(q.a, [q.full ? wall.at(q.u, 0.95) : at], { speed: 1.5 + i * 0.12, onEnd: () => { if (q.stop) return; q.full = !q.full; q.u = 0.1 + ((q.u * 7.3 + 0.21) % 0.8); go(); } });
        k.after(i * 1.4, () => { if (!q.stop) go(); });
        return q;
      });
      k.onTick((dt) => {
        wall.tick(dt);
        o.haul.forEach((q, i) => { const a = q.a; if (q.full && a.path && !q.stop) wall.free(wall.extra0 + i, a.x + fx(a.h) * 0.38, a.y + 0.86, a.z + fz(a.h) * 0.38, -a.h, 0, true); else wall.hide(wall.extra0 + i); });
      });
      k.every(1.5, () => { try { E.api('traffic').clearArea(LANE.x, LANE.z, 22); } catch { /* */ } }); // אין תנועה בסמטה בזמן הזה
      k.every(3.4, () => { if (!ph) for (const id of ['m21_t1', 'm21_t2']) N.gesture(id, 'brace', 1.6); });
      st.spots = [0, 1, 2].map((i) => { const q = wall.at(U + (i - 1) * 0.055, 0.62); return { x: q.x, z: q.z, h: wrap(q.h + Math.PI) }; });
      mk = o;
    });
  }
  function breach() {
    // שלושה ארגזים ליד הפרצה עפים אל הצד היבש, והמים פורצים
    const W = mk.wall, col = Math.round(U * W.cols), at = W.at(U, 0), S = mk.w.S, y0 = k.ground(at.x, at.z), hd = headingOf(W.dry.x, W.dry.z);
    const br = [2 * W.cols + col, 2 * W.cols + col - 1, 3 * W.cols + col].map((i, j) => ({ i, off: 0, y: 0, v: 3.1 - j * 0.5, vy: 1.6 + j * 0.3, sp: 0 }));
    let open = true, shut = 0;
    k.onTick((dt) => {
      if (!open) return;
      const p = 1 - shut;
      for (const b of br) {
        if (!shut) {
          const floor = -0.3 * Math.floor(b.i / W.cols);
          if (b.y > floor || b.off === 0) { b.off += b.v * dt; b.vy -= 7 * dt; b.y = Math.max(floor, b.y + b.vy * dt); b.sp += dt * 5; } else b.sp = Math.round(b.sp / (Math.PI / 2)) * (Math.PI / 2);
          W.crate(b.i, b.y, b.off, b.sp);
        } else { const e = smooth(shut * 1.15); W.crate(b.i, b.y * (1 - e) + Math.sin(e * Math.PI) * 0.35, b.off * (1 - e), b.sp * (1 - e)); }
      }
      if (p > 0.04) for (let i = 0; i < 6; i++) S.burst(at.x + W.dry.x * 0.2, y0 + 0.55 + Math.random() * 0.25, at.z + W.dry.z * 0.2, 1, 1.4 * p, 3.6 * p, 1.1 + 0.5 * p, hd);
      if (Math.random() < 0.12 * p) S.ring(at.x + W.dry.x * (1.2 + Math.random()), y0 + 0.12, at.z + W.dry.z * (1.2 + Math.random()), 0.9, 0.3);
    });
    mk.w.rise(mk.main, 0.8, 3); mk.w.rise(mk.spill, 0.16, 7);
    strike(E); k.sound('crash'); k.cinema(true); k.after(2.4, () => k.cinema(false));
    E.flash('הקיר נפרץ!', 1800, 'warn');
    N.gesture('yoni', 'brace', 2);
    mk.stand = W.at(U, 1.05);
    hold = k.holdF({ at: mk.stand, r: 2.6, sec: 4, pose: 'pull', label: 'להחזיק את הקיר', onProgress: (q) => { shut = q; }, onDone: () => { open = false; for (const b of br) W.crate(b.i); saved(); } });
    // צילום קצר של המים הפורצים, ומיד חזרה ליוסף
    { const c = W.at(U - 0.3, 5.2), l = W.at(U, 0.4); k.cam({ x: c.x, y: y0 + 3.5, z: c.z, lx: l.x, ly: y0 + 0.25, lz: l.z, fov: 56, sec: 2.2 }); }
    // כולם רצים אל הפרצה
    k.after(0.8, () => { k.walk('yoni', [W.at(U + 0.07, 0.75)], { h: mk.stand.h }); k.walk('m21_t1', [W.at(U - 0.07, 0.75)], { h: mk.stand.h }); });
    mk.haul.forEach((q, i) => { q.stop = true; mk.C.walk(q.a, [W.at(U + [-0.13, 0.19, 0.25][i], 1.3)], { speed: 3.4, onEnd: (a) => { a.face = at; } }); });
    ph = st.phase = 'breach'; st.req = { foot: true };
    k.dirty();
  }
  function saved() {
    ph = st.phase = 'cheer'; t = 0; st.req = null;
    mk.w.rise(mk.spill, 0.03, 5); mk.w.rise(mk.main, 0.7, 4);
    mk.C.cheer = 1; k.sound('cheer'); k.cinema(true);
    for (const id of ['yoni', 'm21_t1', 'm21_t2']) N.wave(id, true);
    const a = mk.wall.at(U, 7.5), b = mk.wall.at(U - 0.12, 5.6), l = mk.wall.at(U, 0), y = k.ground(l.x, l.z);
    k.dolly({ x: a.x, y: y + 3.1, z: a.z, lx: l.x, ly: y + 0.8, lz: l.z, fov: 50 }, { x: b.x, y: y + 2.4, z: b.z, lx: l.x, ly: y + 0.7, lz: l.z, fov: 46 }, 4);
    k.dirty();
  }
  return {
    // הרכב עוצר בפתח הסמטה, ליד הקיר
    enter() {
      st.drop = { ...(st.drop || {}), x: 1327.5, z: 1872.5, poi: undefined };
      // תחנת כיבוי אמיתית (מכונה 62): השקים ליד הדלת שלה
      const D = roomDoor(E, 'fire', 'main') || roomDoor(E, 'fire', 'bay');
      if (D && st.phase === 'go' && st.pick && dist(D, st.pick) < 40) P.list.forEach((q, i) => { if (q.state !== 'shop') return; const a = rel2(D, 3.2 + i * 0.75, 2.4); q.group.position.set(a.x, k.ground(a.x, a.z), a.z); });
    },
    tick(dt) {
      t += dt;
      const p = k.pos();
      if (!sta && P.list.some((q) => q.state === 'shop') && dist(p, P.list[0].group.position) < 170) sta = station();
      if (sta) fireman(p);
      if (!building && dist(p, LANE) < 170) market();
      if (!mk) return undefined;
      if (!waved && dist(p, LANE) < 45) { waved = true; N.wave('yoni', true); k.after(3, () => N.wave('yoni', false)); }
      if (P.placed !== placed) { placed = P.placed; mk.wall.setRows(1.4 + placed * 0.87); mk.w.rise(mk.main, LEVELS[Math.min(3, placed)], 5); if (placed < 3) k.note(placed === 1 ? 'השק תופס — הסוחרים מוסיפים שורה' : 'עוד שורה! נשאר שק אחד'); }
      if (ph === 'wait' && t > 1.6) breach();
      return undefined;
    },
    finish() {
      if (!mk) return !building;
      if (!ph) { ph = st.phase = 'wait'; t = 0; st.req = null; return false; }
      if (ph === 'cheer' && t > 4.6) { k.cam(null); k.cinema(false); return true; }
      return false;
    },
    interact: () => (ph === 'breach' && hold ? hold.press() : false),
    // בנסיעה לתחנה הסמן על הכביש ולא על השקים שליד הקיר: כך לא חונים צמוד לקיר וחוסמים את הדרך אליהם
    target: () => (st.phase === 'go' && st.pick ? { x: st.pick.x, z: st.pick.z, radius: 11, label: 'תחנת הכיבוי' } : ph === 'breach' ? (hold.near() ? null : { x: mk.stand.x, z: mk.stand.z, radius: 1.6, label: 'הפרצה בקיר' }) : ph ? null : undefined),
    objective: (b) => (ph === 'breach' ? hold.objective() || 'רוץ אל הפרצה בקיר!' : ph === 'cheer' ? 'הקיר מחזיק!' : ph === 'wait' ? 'הקיר רועד…' : b),
    timeLeft: () => (ph ? null : undefined),
  };
}


// ---------- בית החולים: כניסת המיון, החלונות, והמסירה ----------
// הקיר הצפוני: z=1275, מ-x=2585 עד 2695, 8 קומות. הדלת מול סוף רחוב המנגו (שם עוצר האמבולנס)
const HOSP = { x: 2672, z: 1275, x0: 2586, x1: 2694, floors: 8, fl: 3.6, stop: { x: 2672.5, z: 1251 } };

// החדרים האמיתיים (מכונה 62, docs/v2/rooms_kit.md — city.rooms()): כשהמבנה יתחבר, הדלת שלו מחליפה את הכניסה שכאן. אין — הכול כמו עכשיו
function rooms(E) { try { const C = E.api('city'), R = C && typeof C.rooms === 'function' ? C.rooms() : null; return R && typeof R.door === 'function' ? R : null; } catch { return null; } }
// הדלת: נקודה על הקיר, h — החוצה מהבניין
function roomDoor(E, id, door) {
  try {
    const R = rooms(E), d = R && R.door(id, door);
    if (!d || !Number.isFinite(d.x) || !Number.isFinite(d.z)) return null;
    let h = Number.isFinite(d.nx) && Number.isFinite(d.nz) ? headingOf(d.nx, d.nz) : d.heading || 0;
    // "לפני הדלת": הבניין בצד שבו יש קיר
    const C = E.api('city'), wall = (a) => [2, 3, 4].some((q) => (C.collidersNear(d.x + fx(a) * q, d.z + fz(a) * q, 0.3) || []).length > 0);
    if (wall(h) && !wall(h + Math.PI)) h += Math.PI;
    h = wrap(h);
    return { x: d.x - fx(h) * 2, z: d.z - fz(h) * 2, h, real: true };
  } catch { return null; }
}
// כשנכנסים למבנה בהליכה: fn(R). מחזיר פונקציית ביטול (תמיד)
function onRoom(E, id, fn) {
  try { const R = rooms(E), off = R && R.onEnter ? R.onEnter(id, (q) => { try { fn(q); } catch { /* */ } }) : null; return typeof off === 'function' ? off : () => {}; } catch { return () => {}; }
}
const erDoor = (E) => roomDoor(E, 'hospital', 'er') || { x: HOSP.x, z: HOSP.z, h: 0, real: false };

// הכניסה למיון. במערכת מקומית: x ימינה, z שלילי = החוצה. דלת אמיתית — בלי ציור משלנו
export function createER(E) {
  const D = erDoor(E), f0 = rel2(D, 0, 1.5), y = groundY(E, f0.x, f0.z), g = new THREE.Group(), doors = [];
  g.name = 'er-entrance'; g.position.set(D.x, y, D.z); g.rotation.y = -D.h;
  if (!D.real) {
    const S = shapes();
    S.box(8.4, 0.28, 4.4, 0xf2f1ec, 0, 3.35, -2.2); S.box(8.5, 0.3, 0.1, 0xc8312b, 0, 3.35, -4.42);
    for (const q of [-3.9, 3.9]) S.cyl(0.11, 0.11, 3.3, 0xd6d8da, q, 1.65, -4.1);
    S.box(4.4, 2.9, 0.12, 0x39424c, 0, 1.45, -0.06); S.box(7.6, 0.06, 0.12, 0xfff3cf, 0, 3.19, -1.4); S.box(7.6, 0.06, 0.12, 0xfff3cf, 0, 3.19, -3);
    S.box(4.6, 0.05, 3.6, 0x8b9094, 0, 0.03, -1.9);
    for (const q of [-2.9, 2.9]) { S.box(0.9, 0.45, 0.45, 0x6f7f6a, q, 0.22, -0.5); S.blob(0.36, 0x3f6b3c, q, 0.62, -0.5, q); }
    g.add(S.mesh());
    const back = new THREE.Mesh(new THREE.PlaneGeometry(2.5, 2.5).rotateY(Math.PI), mat('#cfe6ee', { r: 0.3, m: 0, e: 0xbfe0ea, ei: 0.75 })); back.position.set(0, 1.27, -0.13); back.userData.own = [back.geometry]; g.add(back);
    for (const q of [-1, 1]) { const d = new THREE.Mesh(new THREE.BoxGeometry(1.24, 2.5, 0.05), mat('#7f98a6', { r: 0.2, m: 0.4 })); d.userData.own = [d.geometry]; d.position.set(q * 0.63, 1.27, -0.2); g.add(d); doors.push(d); }
    const sign = textSign(['מיון', 'כניסת אמבולנסים'], { w: 3.6, h: 1.1, cross: true }); sign.rotation.y = Math.PI; sign.position.set(0, 4.15, -4.3); g.add(sign);
  }
  let k = 0, want = 0;
  return {
    group: g, y, D,
    open(on) { want = on ? 1 : 0; },
    tick(dt) { if (k === want || !doors.length) return; k = clamp(k + Math.sign(want - k) * dt * 1.6, 0, 1); const e = ease(k); doors[0].position.x = -0.63 - e * 1.16; doors[1].position.x = 0.63 + e * 1.16; },
  };
}
function erOn(k) { const er = createER(k.E), p = rel2(er.D, 0, 3.2); k.add(er.group); k.add(lightPool(k.E, p.x, p.z, 8)); k.onTick((dt) => er.tick(dt)); return er; }

// החלונות: רצועה לכל קומה, צבע לכל קומה — חשוך או דלוק. קריאת ציור אחת
function hospitalLights(k) {
  const cv = document.createElement('canvas'), n = 34;
  cv.width = 1024; cv.height = 64;
  const g = cv.getContext('2d'), r = rand(31);
  g.fillStyle = '#000'; g.fillRect(0, 0, 1024, 64);
  for (let i = 0; i < n; i++) { const x = (i * 1024) / n, w = 1024 / n; const v = 150 + r() * 105; g.fillStyle = `rgb(${v},${v * 0.9},${v * 0.7})`; g.fillRect(x + 1.5, 3, w - 3, 58); if (r() < 0.35) { g.fillStyle = 'rgba(60,52,40,.55)'; g.fillRect(x + 1.5, 3, (w - 3) * (0.3 + r() * 0.4), 58); } }
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
  const y0 = k.ground(2640, HOSP.z - 1), F = HOSP.floors, geo = new THREE.BufferGeometry(), pos = [], uv = [], col = new Float32Array(F * 12), idx = [];
  for (let f = 0; f < F; f++) { const a = y0 + f * HOSP.fl + 1.15, b = a + 1.75, z = HOSP.z - 0.12, o = f * 4; pos.push(HOSP.x1, a, z, HOSP.x0, a, z, HOSP.x0, b, z, HOSP.x1, b, z); const s = f * 0.137; uv.push(s, 0, s + 1, 0, s + 1, 1, s, 1); idx.push(o, o + 1, o + 2, o, o + 2, o + 3); }
  tex.wrapS = THREE.RepeatWrapping;
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); geo.setIndex(idx);
  const m = new THREE.MeshBasicMaterial({ map: tex, vertexColors: true }), o = new THREE.Mesh(geo, m);
  o.userData.own = [geo, m, tex]; k.add(o);
  const set = (f, v) => { for (let i = 0; i < 4; i++) { const j = (f * 4 + i) * 3; col[j] = 0.025 + v; col[j + 1] = 0.03 + v * 0.93; col[j + 2] = 0.04 + v * 0.78; } geo.attributes.color.needsUpdate = true; };
  for (let f = 0; f < F; f++) set(f, 0);
  return { set, F };
}

// ---------- m21.s3: עץ שנפל בדרך, והחלונות החשוכים ----------
const TREE = { x: 2330, z: 1573 };
export function fallenTree(E, at, o = {}) {
  // גזע לרוחב הנתיב, צמרת אל מרכז הכביש, שורשים על המדרכה. at.h — כיוון הגזע (מהשורש אל הצמרת)
  const S = shapes(), r = rand(o.seed || 8), L = o.len || 6.5, c = fx(at.h), n = fz(at.h), y = groundY(E, at.x, at.z);
  const p = (d, side = 0) => [at.x + c * d - n * side, at.z + n * d + c * side];
  S.cyl(0.2, 0.32, L, 0x5a4532, p(L / 2)[0], y + 0.34, p(L / 2)[1], 0, Math.PI / 2 - at.h, -Math.PI / 2, 8);
  for (let i = 0; i < 7; i++) { const q = p(-0.2 + r() * 0.3, (r() - 0.5) * 1.2); S.cyl(0.02, 0.09, 0.9, 0x4a3828, q[0], y + 0.3 + r() * 0.7, q[1], r() * 3, r() * 3, r() * 3, 5); }
  for (let i = 0; i < 5; i++) { const d = L * (0.55 + i * 0.09), q = p(d, (i % 2 ? 1 : -1) * 0.8); S.cyl(0.05, 0.1, 1.9, 0x5a4532, q[0], y + 0.6, q[1], (i % 2 ? 1 : -1) * 0.9, -at.h, 0.4, 5); }
  for (let i = 0; i < 15; i++) { const q = p(L * (0.62 + r() * 0.5), (r() - 0.5) * 3); S.blob(0.55 + r() * 0.65, [0x2f5a2c, 0x3b6a33, 0x28502a][i % 3], q[0], y + 0.5 + r() * 0.9, q[1], r() * 6); }
  for (let i = 0; i < 16; i++) { const q = p(L * (0.3 + r() * 1.1), (r() - 0.5) * 6); S.box(0.22, 0.02, 0.14, 0x4b7a3a, q[0], y + 0.05, q[1], 0, r() * 6); }
  return S.mesh();
}
function stagePower(k) {
  const { st, s, E, N } = k;
  let er = null, lit = null, tree = false, ph = '', t = 0, dark = false, room = false;
  // מבפנים (מכונה 62, אם קיים): חשוך; נכנסים בהליכה בדלת המיון, ומחברים את הגנרטור במפרץ. בחוץ — אפשר תמיד, ליד הדלת
  function inside(R) {
    if (R.power) R.power(!!ph);
    if (ph || !R.addAction) return;
    R.addAction({
      id: 'm21_gen', room: 'bay', at: [24.5, -10.6], r: 1.8, text: 'לחבר את הגנרטור', when: () => !ph && st.rp && st.rp.list.some((q) => q.state === 'carry'),
      run: () => R.work(4, 'מחבר את הגנרטור…', () => {
        if (k.dead || ph) return;
        for (const q of st.rp.list) { q.state = 'placed'; q.group.visible = false; }
        k.P.setAction(null, { prop: null });
        st.installed = true; room = true;
        if (R.power) R.power(true);
        if (R.toast) R.toast('האור חזר. מלמעלה, ממחלקת הילדים, שומעים מחיאות כפיים');
      }),
    });
  }
  return {
    enter() {
      const D = erDoor(E), y = { ...rel2(D, 5.4, 3.6), h: D.h };
      st.spotBase = y; st.spots = [y];
      st.drop = { ...(st.drop || {}), ...HOSP.stop, poi: undefined };
      driveLines(k, () => (st.phase === 'go' ? st.pick : null), 'go');
      driveLines(k, () => (st.phase === 'drop' ? HOSP.stop : null), 'drop');
      texts(k, () => (st.phase === 'drop' ? HOSP : null));
    },
    tick(dt) {
      t += dt;
      const p = k.pos(), dh = dist(p, HOSP);
      if (!tree && st.phase === 'drop' && dist(p, TREE) < 200) {
        tree = true;
        const q = E.env().net.nearest(TREE.x, TREE.z, { maxDist: 40 });
        if (q) {
          let h = q.heading; if (fx(h) < 0) h = wrap(h + Math.PI);
          const c = { x: q.x, z: q.z, h }, root = rel2(c, 7.2, 0);
          spread(k, [
            () => k.add(fallenTree(E, { x: root.x, z: root.z, h: wrap(h - Math.PI / 2) })),
            // הניידת לפני העץ — חוסמת את הנתיב באמת
            () => { const v = k.car('police_block', { ...rel2(c, 3, -9), h }); if (v) { try { k.V.setSiren(v, true); k.V.setLights(v, true); } catch { /* */ } } },
            () => { const S = shapes(); for (const [r, f] of [[1, -13], [2.6, -14], [4.2, -15]]) { const w = rel2(c, r, f), y = k.ground(w.x, w.z); S.cyl(0.03, 0.2, 0.62, 0xe8651d, w.x, y + 0.33, w.z, 0, 0, 0, 8); S.box(0.42, 0.04, 0.42, 0x222222, w.x, y + 0.03, w.z); S.cyl(0.09, 0.13, 0.14, 0xf4f4f0, w.x, y + 0.4, w.z, 0, 0, 0, 8); } k.add(S.mesh()); },
          ]);
        }
      }
      if (tree && !tree.warn && dist(p, TREE) < 130) { tree = { warn: true }; k.warn('עץ נפל בכביש — עוקפים משמאל, לאט'); }
      if (!lit && dh < 280) lit = hospitalLights(k);
      else if (lit && !er && dh < 260) { er = erOn(k); k.onDispose(onRoom(E, 'hospital', inside)); }
      if (er && !dark && dh < 130 && st.phase === 'drop') { dark = true; strike(E); k.warn('בית החולים חשוך לגמרי'); k.npc('shmuel', { ...rel2(er.D, -2.6, 3.4), h: er.D.h }); N.wave('shmuel', true); }
      if (dark && !dark.done && dh < 26) { dark = { done: true }; N.wave('shmuel', false); }
      return undefined;
    },
    finish() {
      if (!lit || !er) return true;
      if (room) { ph = 'lights'; for (let f = 0; f < lit.F; f++) lit.set(f, 1); return true; } // חיברו מבפנים — בלי צילום מבחוץ
      if (!ph) {
        ph = st.phase = 'lights'; t = 0; st.req = null; k.lock(true); k.cinema(true);
        const y = er.y;
        k.dolly({ x: 2680, y: y + 2.2, z: 1252, lx: 2668, ly: y + 6, lz: 1275, fov: 58 }, { x: 2673, y: y + 10, z: 1226, lx: 2654, ly: y + 13.5, lz: 1275, fov: 60 }, 5.2);
        for (let f = 0; f < lit.F; f++) { k.after(0.7 + f * 0.42, () => { lit.set(f, 0.45); k.sound('click'); }); k.after(0.78 + f * 0.42, () => lit.set(f, 0.1)); k.after(0.88 + f * 0.42, () => lit.set(f, 1)); }
        k.after(2, () => { er.open(true); N.wave('shmuel', true); });
        k.dirty();
        return false;
      }
      if (t > 6) { k.cam(null); k.cinema(false); k.lock(false); return true; }
      return false;
    },
    objective: (b) => (ph === 'lights' ? 'האור חוזר, קומה אחרי קומה' : b),
    target: () => (ph ? null : undefined),
    timeLeft: () => (ph ? null : undefined),
  };
}
function rel2(at, r, f) { return { x: at.x + Math.cos(at.h) * r + fx(at.h) * f, z: at.z + Math.sin(at.h) * r + fz(at.h) * f }; }

// ---------- m22: משמרת האמבולנס ----------
const WHO = { m22_elder: LOOKS.elder, m22_driver: DRIVER2, m22_father: { ...LOOKS.man, age: 34 } };
const NIGHT = (k) => { if (!k.E.isPhase('night')) k.E.setTimeOfDay('night'); };
const amb = (k) => k.E.roleVehicle(k.M, 'ambulance');
export const CREW = { on: false, forget: (id) => BACK.delete(id), off: [], ids: ['shmuel', 'm22_elder', 'm22_driver', 'm22_father'] };
// הצוות והמטופלים שכבר באמבולנס (גם אחרי טעינה / "נסה שוב"): מי שלא יושב — מושב מיד. מחזיר true כשכולם בפנים
function aboard(k, ids) {
  let ok = false;
  return () => {
    if (ok) return true;
    const v = amb(k);
    if (!v || !k.N) return !k.N;
    CREW.on = true;
    for (const id of ['shmuel', ...ids]) {
      const r = riding(k, id);
      if (r && r.vid === v.id && r.phase === 'in') continue;
      if (r) unride(k, id);
      k.npc(id, { x: v.x + 2.6, z: v.z, h: v.heading }, { look: WHO[id], keep: true });
      seatIn(k, id, v.id, true);
    }
    ok = true;
    return true;
  };
}
// לאמבולנס יש במערכת הנוסעים רק מושב קדמי (לשמואל). המטופלים יושבים בתא האחורי: הולכים אל הדלתות מאחור, עולים, ויושבים על הספסל.
const BACK = new Map(); // id → { phase: 'walk'|'step'|'in'|'out', slot, t }
function backIn(k, id, vid, instant) {
  const V = k.V, v0 = V.get(vid), n = k.N.get(id);
  if (!v0 || !n) return;
  const used = new Set([...BACK.values()].filter((q) => q.id !== id && k.N.get(q.id)).map((q) => q.slot));
  const o = { id, vid, slot: used.has(0) ? 1 : 0, phase: instant ? 'in' : 'walk', t: 0, x: n.x, z: n.z, y: n.y, h: n.heading };
  BACK.set(id, o);
  const sp = V.spec(v0.type) || { len: 6, w: 2.1 }, L = sp.len / 2, seat = V.seat(vid, 'passenger'), fl = clamp(seat ? seat.y - 0.05 : 0.7, 0.35, 1) + 0.03;
  const lx = o.slot ? -0.5 : 0.5, lz = L - 1.5, sitting = { vid, lx, ly: fl, lz, lh: o.slot ? Math.PI / 2 : -Math.PI / 2, state: 'sit', belt: false }, spd = id === 'm22_elder' ? 1.1 : id === 'm22_driver' ? 2.4 : 1.6;
  let way = null;
  k.N.follow(id, () => {
    const v = V.get(vid);
    if (!v) return null;
    if (o.phase === 'in') return sitting;
    const at = { x: v.x, z: v.z, h: v.heading }, rear = rel2(at, 0, -L - 0.75);
    o.t += 1 / 60;
    if (o.phase === 'walk') {
      if (!way) { const dx = o.x - v.x, dz = o.z - v.z, f = dx * fx(v.heading) + dz * fz(v.heading), r = dx * Math.cos(v.heading) + dz * Math.sin(v.heading); way = f > -L ? [rel2(at, Math.sign(r || 1) * (sp.w / 2 + 0.8), -L - 0.3)] : []; }
      const q = way[0] || rear, d = Math.hypot(q.x - o.x, q.z - o.z);
      if (d < 0.25) { if (way.length) way.shift(); else { o.phase = 'step'; o.t = 0; } } else { const h = headingOf(q.x - o.x, q.z - o.z), s = Math.min(d, spd / 60); o.h += wrap(h - o.h) * 0.16; o.x += fx(h) * s; o.z += fz(h) * s; }
      if (Math.abs(v.speed || 0) > 1.5) { way = null; }
      return { x: o.x, z: o.z, heading: o.h, state: 'walk', speed: spd };
    }
    // עולים / יורדים מאחור
    const out = o.phase === 'out', e = smooth(o.t / 1.1), m = out ? 1 - e : e, c = rel2(at, lx * m, -L - 0.75 + (0.75 + 1.5) * m), gy = k.ground(c.x, c.z);
    o.x = c.x; o.z = c.z; o.h = out ? wrap(v.heading + Math.PI) : v.heading;
    if (e >= 1) { if (out) { o.phase = 'stood'; return { x: c.x, z: c.z, heading: o.h, state: 'stand' }; } if (o.phase === 'step') { o.phase = 'in'; return sitting; } }
    return { x: c.x, y: gy + smooth(m * 1.6) * 0.62, z: c.z, heading: o.h, state: 'walk', speed: 1 };
  });
}
function backOut(k, id) { const o = BACK.get(id); if (o && o.phase === 'in') { o.phase = 'out'; o.t = 0; } }
const seatIn = (k, id, vid, instant) => (id === 'shmuel' ? k.N.board(id, { vid, instant, seat: ['front'] }) : backIn(k, id, vid, instant));
// איפה הדמות: null — לא ברכב · {vid, phase}
const riding = (k, id) => { if (id === 'shmuel') return k.N.riding(id); const o = BACK.get(id); return o && k.N.get(id) ? o : null; };
const unride = (k, id) => { if (id === 'shmuel') k.N.unride(id); else { BACK.delete(id); k.N.follow(id, null); } };
// העלאה לאמבולנס עם גיבוי: זזו באמצע / נתקע — מנסים שוב, ואחרי 14 שניות יושבים
function boarding(k, ids) {
  let t = 0;
  return (dt) => {
    const v = amb(k);
    if (!v || !k.N) return !k.N;
    t += dt;
    let all = true;
    for (const id of ids) {
      let r = riding(k, id);
      if (r && r.phase === 'in') continue;
      if (r && r.phase === 'stood') { unride(k, id); r = null; } // עמד ליד הרכב אחרי ירידה — עולה מחדש
      all = false;
      if (!k.N.get(id)) k.npc(id, { x: v.x + 3, z: v.z, h: v.heading }, { look: WHO[id], keep: true });
      k.keep(id);
      if (t > 14) { if (r) unride(k, id); seatIn(k, id, v.id, true); } else if (!r && Math.abs(v.speed || 0) < 0.6) seatIn(k, id, v.id, false);
    }
    return all;
  };
}
// דמות שהולכת צמוד ליוסף (במים — לאט, עם טבעות)
function escort(k, id, w, speed = 2.3) {
  const g = k.get(id), o = { x: g.x, z: g.z, h: g.heading, y: g.y, on: true };
  let ring = 0;
  k.N.follow(id, () => {
    const p = k.pos(), h = p.heading, tx = p.x - fx(h) * 0.75 + Math.cos(h) * 0.7, tz = p.z - fz(h) * 0.75 + Math.sin(h) * 0.7, d = Math.hypot(tx - o.x, tz - o.z);
    const v = d > 0.45 ? Math.min(speed * (d > 3 ? 1.6 : 1), d * 2.4) : 0, gy = k.ground(o.x, o.z);
    if (v > 0.15) { const a = headingOf(tx - o.x, tz - o.z); o.h += wrap(a - o.h) * 0.14; o.x += fx(a) * v / 60; o.z += fz(a) * v / 60; }
    o.y += (gy - o.y) * 0.12;
    if (w && v > 0.4 && (ring += 1 / 60) > 0.32) { ring = 0; const dd = w.depthAt(o.x, o.z); if (dd > 0.04) w.S.ring(o.x, gy + dd, o.z, 0.7, 0.26); }
    return { x: o.x, y: o.y, z: o.z, heading: o.h, state: v > 0.15 ? 'walk' : 'stand', speed: Math.max(0.7, v) };
  });
  return o;
}
// הודעות טקסט בדרך (בלי הקלטה): s.texts — [{ at: 0..1, char, text }], לפי ההתקדמות אל to
function texts(k, to) {
  const L = (k.s.texts || []).slice(); let d0 = 0;
  k.onTick(() => { const q0 = L.length && to(); if (!q0) return; const d = dist(k.pos(), q0); if (!d0) d0 = Math.max(60, d); if (1 - d / d0 < L[0].at || k.busy()) return; const q = L.shift(); try { k.E.api('ui').phoneMessage(q.char, q.text, { app: 'messages', name: k.E.charName(q.char) }); } catch { /* */ } });
}
// שורות מוקלטות לאורך הנסיעה: s.drive — [{ at, kind, lines, leg? }]
const driveLines = (k, to, leg) => { const L = (k.s.drive || []).filter((q) => q.leg === leg); if (L.length) k.driveTalk(L, to); };
const stopped = (k, at, r) => { const p = k.pos(), v = amb(k); return !!v && p.vid === v.id && dist(p, at) <= r && p.kmh < 7; };
const F_KEY = 'F — ';

// שמואל מחכה ליד האמבולנס, ועולה אחרי שיוסף נכנס
function stageMeet(k) {
  let up = null, here = false;
  return {
    enter() { NIGHT(k); },
    tick() {
      const v = amb(k);
      if (!here && v && k.N && dist(k.pos(), v) < 160) { here = true; CREW.on = true; const q = rel2({ x: v.x, z: v.z, h: v.heading }, 2.2, 1); k.npc('shmuel', { ...q, h: wrap(v.heading + Math.PI / 2) }, { keep: true }); k.N.wave('shmuel', true); try { k.V.setLights(v.id, true); } catch { /* */ } }
      if (here && !up) k.look('shmuel', k.pos());
    },
    finish() { if (!here) return true; if (!up) { k.N.wave('shmuel', false); up = boarding(k, ['shmuel']); k.st.phase = 'board'; } return up(1 / 60); },
    objective: (b) => (up ? 'שמואל עולה — רגע אחד' : b),
  };
}

// קריאה 1: רחוב מוצף בפרברים, והזקן על השולחן בחצר
const C1 = { flood: [[2618, 2505.2], [2638.5, 2500], [2668, 2492.6]], stop: { x: 2629, z: 2502.4 }, table: { x: 2643.2, z: 2488.2, h: 2.9 } };
function stageCall1(k) {
  const { st, s, E, N } = k, L = (id) => s.lines.filter((l) => id.includes(l.id));
  const inside = aboard(k, []);
  let ph = 'drive', w = null, building = false, t = 0, nose = null, up = null, said = false;
  const go = (p) => { ph = st.phase = p; t = 0; if (p === 'wade' || p === 'escort') st.req = { foot: true }; else if (p === 'board' || p === 'hand') st.req = null; else delete st.req; k.dirty(); };
  const T = C1.table;
  function build() {
    let q0 = null;
    building = true;
    spread(k, [() => { q0 = water(k); }, () => q0.flood({ path: C1.flood, w: 34, level: 0.27, ramp: 8, rampW: 5, step: 2 }), props1, elder1], () => { w = q0; });
  }
  function props1() {
    const S = shapes(), y = k.ground(T.x, T.z), r = rand(6);
    S.box(1.5, 0.07, 0.95, 0x8a6a45, T.x, y + 0.72, T.z, 0, -T.h); for (const a of [-0.62, 0.62]) for (const b of [-0.36, 0.36]) { const q = rel2(T, a, b); S.box(0.07, 0.7, 0.07, 0x6b5034, q.x, y + 0.35, q.z, 0, -T.h); }
    // חפצים שצפים: כיסא הפוך, ארגז, דלי
    const c = rel2(T, 2.4, 1.6); S.box(0.5, 0.06, 0.5, 0xd7d2c4, c.x, y + 0.36, c.z, 0.3, 0.6); for (const a of [-0.2, 0.2]) S.box(0.05, 0.4, 0.05, 0xd7d2c4, c.x + a, y + 0.5, c.z + a, 0.3, 0.6);
    for (let i = 0; i < 5; i++) { const q = rel2(T, -4 + i * 3.1, 5 + r() * 5); S.box(0.4 + r() * 0.3, 0.22, 0.34, [0x9a7347, 0x3f7fae, 0xb5482f][i % 3], q.x, k.ground(q.x, q.z) + 0.27, q.z, 0.12, r() * 6); }
    workLight(k, S, rel2(T, -3.4, 0.6), rel2(T, 0, 2.5), 8, y + 0.3);
    // פנס רוח על השולחן — הזקן נראה גם בלילה
    S.cyl(0.07, 0.08, 0.2, 0xffd98a, rel2(T, 0.55, 0.25).x, y + 0.86, rel2(T, 0.55, 0.25).z);
    k.add(S.mesh());
  }
  function elder1() {
    const y = k.ground(T.x, T.z);
    k.add(lightPool(E, T.x, T.z, 6.5, y + 0.3)); k.add(lightPool(E, T.x, T.z, 0.7, y + 0.72));
    k.npc('m22_elder', { x: T.x, z: T.z, y: y + 0.755, h: T.h }, { look: WHO.m22_elder, keep: true });
    N.wave('m22_elder', true);
  }
  function float() {
    if (nose) return;
    const a = rel2(C1.table, 0.6, 7), y = k.ground(a.x, a.z) + 0.27;
    nose = sphere(0.09, mat('#ff2a2a', { r: 0.35, m: 0, e: 0xff1010, ei: 0.5 }));
    k.add(nose);
    k.onFrame((dt, tt) => { nose.position.set(a.x + Math.sin(tt * 0.4) * 0.7, y + Math.sin(tt * 2.2) * 0.03, a.z + Math.cos(tt * 0.33) * 0.5); });
  }
  return {
    enter() { NIGHT(k); st.phase = 'drive'; texts(k, () => C1.stop); driveLines(k, () => (ph === 'drive' ? C1.stop : null)); },
    tick(dt) {
      t += dt;
      inside();
      const p = k.pos();
      if (!building && dist(p, C1.stop) < 180) build();
      if (!w) return 'hold';
      if (ph === 'drive') { if (stopped(k, C1.stop, 13)) { go('wade'); N.alight('shmuel', { stay: true }); } }
      else if (ph === 'wade') {
        if (dist(p, C1.stop) > 90) { go('drive'); return 'hold'; } // נסע משם — חוזרים להתחלה של הקריאה
        if (!said && !p.vid && dist(p, C1.table) < 14) { said = true; k.say(L(['m22.04']), 'scene'); N.wave('m22_elder', false); }
        k.look('m22_elder', p);
      } else if (ph === 'hand') { if (t > 1.1) { k.pose(null); k.lock(false); escort(k, 'm22_elder', w, 2); go('escort'); k.say(L(['m22.05']), 'scene'); k.after(2.2, float); } }
      else if (ph === 'escort') {
        const v = amb(k), g = k.get('m22_elder');
        if (v && g && dist(g, v) < 5.2 && dist(p, v) < 6) { N.follow('m22_elder', null); up = boarding(k, ['m22_elder', 'shmuel']); go('board'); }
      } else if (ph === 'board' && up(dt)) return 'done';
      return 'hold';
    },
    interact() {
      if (ph !== 'wade' || k.pos().vid || dist(k.pos(), C1.table) > 2.7) return false;
      go('hand'); k.lock(true); k.pose('give'); N.gesture('m22_elder', 'thanks', 1.2);
      return true;
    },
    target() {
      if (ph === 'drive') return { ...C1.stop, radius: 13, label: 'הרחוב המוצף' };
      if (ph === 'wade') return dist(k.pos(), C1.table) <= 2.4 ? null : { x: C1.table.x, z: C1.table.z, radius: 2, label: 'הזקן על השולחן' };
      if (ph === 'escort') { const v = amb(k); if (!v) return null; const q = rel2({ x: v.x, z: v.z, h: v.heading }, 1.9, -0.6); return { x: q.x, z: q.z, radius: 2.4, label: 'האמבולנס' }; }
      return null;
    },
    objective() {
      if (ph === 'drive') return s.objective + (dist(k.pos(), C1.stop) < 60 ? ' · עצור בקצה המים' : '');
      if (ph === 'wade') return dist(k.pos(), C1.table) <= 2.7 ? F_KEY + 'תן לו יד' : 'לך במים אל הזקן שעל השולחן';
      if (ph === 'hand') return 'יורדים לאט…';
      if (ph === 'escort') return 'לאט לאט — ללוות אותו לאמבולנס';
      return k.pos().vid ? 'עולים לאמבולנס — רגע אחד' : 'הם עולים — היכנס לאמבולנס (E)';
    },
  };
}

// קריאה 2: המעבר התחתון מתחת למסילה (רחוב הדליה). עוצרים למעלה, קושרים כבל, ומושכים בנסיעה לאחור
const C2 = { flood: [[2482, 1309.7], [2508, 1289.6], [2523, 1264.4]], stop: { x: 2477, z: 1313.6 }, car: { x: 2499.5, z: 1296.2 }, back: { x: 2459.5, z: 1326.5 } };
const underWater = (w, k) => w.flood({ path: C2.flood, w: 19, level: 0.86, ramp: 15, rampW: 4, step: 1.8 });
const slow = (k, vid, lim) => { const v = k.V.get(vid), sp = v ? v.speed || 0 : 0, a = Math.abs(sp); if (a > lim) { const q = clamp((a - lim) / 3, 0.1, 0.9); k.V.setControls(vid, { throttle: sp < 0 ? q : 0, brake: sp < 0 ? 0 : q, steer: k.E.axis ? k.E.axis('x') : 0, keys: 1 }); } };
const OUT = 0.33; // עומק שבו המכונית כבר "בחוץ"
function stageCall2(k) {
  const { st, s, E, N } = k, L = (id) => s.lines.filter((l) => id.includes(l.id));
  const inside = aboard(k, ['m22_elder']);
  const hd = headingOf(C2.car.x - C2.stop.x, C2.car.z - C2.stop.z);
  let ph = 'drive', w = null, building = false, t = 0, car = null, C = null, hold = null, rope = null, Lc = 0, fly = 0, up = null, d0 = 0, end = 1;
  const go = (p) => { ph = st.phase = p; t = 0; if (p === 'cable') st.req = { foot: true }; else if (p === 'throw' || p === 'board') st.req = null; else delete st.req; k.dirty(); };
  const half = (v) => ((k.V.spec(v.type) || {}).len || 5) / 2;
  const bumper = () => { const v = amb(k); return { ...rel2({ x: v.x, z: v.z, h: v.heading }, 0, end * (half(v) + 0.05)), y: (v.y || k.ground(v.x, v.z)) + 0.55 }; };
  const hook = () => ({ ...rel2({ ...C, h: C.h }, 0, -2.15), y: k.ground(C.x, C.z) + 0.6 });
  function build() {
    let q0 = null;
    building = true;
    C = { x: C2.car.x, z: C2.car.z, h: hd };
    spread(k, [
      () => { q0 = water(k, { onDeep: () => k.warn('עמוק מדי — המנוע בולע מים. לאחור!') }); },
      () => underWater(q0, k),
      () => { car = k.car('broken_car', { ...C }, { color: 0x9a3b2b }); if (car) { try { k.V.setLights(car, true); } catch { /* */ } } },
      () => {
        k.npc('m22_driver', { x: C.x, z: C.z, h: wrap(hd + Math.PI) }, { look: DRIVER2, keep: true });
        const roof = ((car && k.V.spec(k.V.get(car).type)) || {}).h || 1.45;
        N.follow('m22_driver', () => { const b = rel2(C, 0, -0.35); return { x: b.x, y: k.ground(C.x, C.z) + roof - 0.02, z: b.z, heading: wrap(C.h + Math.PI), state: 'stand' }; });
        N.wave('m22_driver', true);
      },
      signs2,
    ], () => { w = q0; });
  }
  function signs2() {
    const S = shapes(), cw = { x: C2.car.x, z: C2.car.z, h: hd }, wy = k.ground(cw.x, cw.z) + 0.88;
    workLight(k, S, rel2({ ...C2.stop, h: hd }, -5, 5), cw, 11, wy);
    workLight(k, S, rel2({ ...C2.stop, h: hd }, 5.4, -1), rel2({ ...C2.stop, h: hd }, 0, 4), 8);
    // שני חרוטים לפני המים
    for (const [r, f] of [[4.6, 3], [-4.6, 3]]) { const q = rel2({ ...C2.stop, h: hd }, r, f), y = k.ground(q.x, q.z); S.cyl(0.03, 0.2, 0.62, 0xe8651d, q.x, y + 0.33, q.z, 0, 0, 0, 8); S.cyl(0.09, 0.13, 0.14, 0xf4f4f0, q.x, y + 0.4, q.z, 0, 0, 0, 8); }
    k.add(S.mesh());
    rope = cyl(0.03, 1, mat('#d9c89a', { r: 0.9, m: 0 })); rope.visible = false; k.add(rope);
    k.onFrame(() => {
      if (!rope.visible || !amb(k)) return;
      const a = bumper(), b = hook();
      if (fly < 1) { const e = clamp(fly, 0.02, 1); b.x = a.x + (b.x - a.x) * e; b.z = a.z + (b.z - a.z) * e; b.y = a.y + (b.y - a.y) * e + Math.sin(e * Math.PI) * 3; }
      beam(rope, a, b, 0.05);
    });
  }
  return {
    enter() { NIGHT(k); st.phase = 'drive'; driveLines(k, () => (ph === 'drive' ? C2.stop : null)); texts(k, () => C2.stop); },
    tick(dt) {
      t += dt;
      inside();
      const p = k.pos(), v = amb(k);
      if (!building && dist(p, C2.stop) < 190) build();
      if (!w || !v) return 'hold';
      if (car && ph !== 'pull') { const c = k.V.get(car); if (c && dist(c, C) > 0.6) k.V.teleport(car, { x: C.x, z: C.z, heading: C.h }); }
      if (ph === 'drive') {
        if (stopped(k, C2.stop, 11)) {
          end = Math.abs(wrap(headingOf(C.x - v.x, C.z - v.z) - v.heading)) < Math.PI / 2 ? 1 : -1; // הפגוש שקרוב למכונית
          go('cable');
          const b = bumper(), at = rel2({ x: b.x, z: b.z, h: headingOf(C.x - v.x, C.z - v.z) }, 0, 0.7);
          hold = k.holdF({ at, r: 2.6, sec: 2.5, pose: 'work', label: 'לקשור את הכבל לאמבולנס', onDone: () => { go('throw'); rope.visible = true; fly = 0; k.pose('pull'); k.lock(true); N.wave('m22_driver', false); } });
          hold.at = at;
        }
      } else if (ph === 'cable') { if (dist(p, C2.stop) > 60) { go('drive'); hold = null; } }
      else if (ph === 'throw') { fly = clamp(t / 1.1, 0, 1); if (t > 1.2 && !st.caught) { st.caught = true; N.gesture('m22_driver', 'brace', 2); k.note('הנהג תפס וקשר. עכשיו לאחור — לאט!'); } if (t > 2.2) { k.pose(null); k.lock(false); const a = bumper(), b = hook(); Lc = Math.hypot(a.x - b.x, a.z - b.z) + 0.4; d0 = w.depthAt(C.x, C.z); go('pull'); } }
      else if (ph === 'pull') {
        const a = bumper(), b = hook(), d = Math.hypot(a.x - b.x, a.z - b.z);
        if (p.vid === v.id) slow(k, v.id, d > Lc - 0.3 ? 3 : 6);
        if (d > Lc) {
          const m = Math.min(d - Lc, 0.12), ux = (a.x - b.x) / d, uz = (a.z - b.z) / d, x0 = C.x, z0 = C.z;
          C.x += ux * m; C.z += uz * m; C.h += wrap(headingOf(-ux, -uz) - C.h) * 0.02;
          k.V.teleport(car, { x: C.x, z: C.z, heading: C.h });
          if ((st.wk = (st.wk || 0) + dt) > 0.07 && dist(C, { x: x0, z: z0 }) > 0.005) { st.wk = 0; const y = k.ground(C.x, C.z) + w.depthAt(C.x, C.z); w.S.burst(C.x + ux * 1.9, y, C.z + uz * 1.9, 3, 1.8, 2, 1.6, headingOf(ux, uz)); w.S.ring(C.x, y, C.z, 2.2, 0.25, 1.2); }
        }
        st.pct = Math.round(clamp(1 - (w.depthAt(C.x, C.z) - OUT) / Math.max(0.1, d0 - OUT), 0, 1) * 100);
        if (w.depthAt(C.x, C.z) < OUT + 0.01) {
          rope.visible = false; k.sound('cheer');
          const q = rel2(C, 1.7, -0.4);
          N.follow('m22_driver', null); k.npc('m22_driver', { x: q.x, z: q.z, h: wrap(C.h + Math.PI) }, { look: DRIVER2, keep: true });
          k.say(L(['m22.08', 'm22.09']), 'scene');
          up = boarding(k, ['m22_driver']); go('board');
        }
      } else if (ph === 'board' && up(dt)) return 'done';
      return 'hold';
    },
    interact: () => (ph === 'cable' && hold ? hold.press() : false),
    target() {
      if (ph === 'drive') return { ...C2.stop, radius: 11, label: 'לפני המעבר התחתון' };
      if (ph === 'cable') return hold && !hold.near() ? { x: hold.at.x, z: hold.at.z, radius: 1.6, label: 'וו הגרירה של האמבולנס' } : null;
      if (ph === 'pull') return { ...C2.back, radius: 5, label: 'לאחור, החוצה מהמים' };
      return null;
    },
    objective() {
      if (ph === 'drive') return s.objective + (dist(k.pos(), C2.stop) < 70 ? ' · עצור לפני המים, לא להיכנס' : '');
      if (ph === 'cable') return hold.objective() || 'לך אל וו הגרירה של האמבולנס';
      if (ph === 'throw') return 'זורקים את הכבל לנהג…';
      if (ph === 'pull') return `סע לאחור (חץ למטה) ומשוך את המכונית החוצה · ${st.pct || 0}%`;
      return 'הנהג עולה — רגע אחד';
    },
  };
}

// קריאה 3: אבא וילדה עטופה בשמיכה בפתח הסמטה, ליד הנהר. כשהם עולים המים סוגרים את הדרך
const C3 = { a: [[2044, 2023.4], [2070, 2021], [2096, 2019.4]], b: [[2097, 2019.4], [2121.2, 2017.9], [2119, 1981]], stop: { x: 2070, z: 2020.6 }, dad: { x: 2067.4, z: 2012.9, h: 3 } };
function bundle(k) {
  const g = new THREE.Group(), S = shapes();
  S.ball(0.24, 0x8fb7d9, 0, 0, 0, 0.72); S.ball(0.17, 0x9cc3e2, -0.27, 0.05, 0, 0.8); S.ball(0.18, 0x86add0, 0.27, -0.03, 0, 0.75); S.box(0.5, 0.03, 0.34, 0xf0f3f5, 0.02, 0.13, 0.02, 0.1, 0.2);
  g.add(S.mesh()); k.add(g);
  k.onFrame(() => { const n = k.get('m22_father'); g.visible = !!n && n.visible !== false; if (!n) return; const h = n.heading, sit = n.state === 'sit'; g.position.set(n.x + fx(h) * 0.3, n.y + (sit ? 0.86 : 1.12), n.z + fz(h) * 0.3); g.rotation.set(0, -h, 0); });
  return g;
}
function call3Water(k, w, lv) { return [w.flood({ path: C3.a, w: 18, level: 0.2, ramp: 6, rampW: 4 }), w.flood({ path: C3.b, w: 18, level: lv, ramp: 9, rampW: 4 })]; }
function stageCall3(k) {
  const { st, s, E, N } = k;
  const inside = aboard(k, []);
  let ph = 'drive', w = null, building = false, f = null, up = null, t = 0;
  const go = (p) => { ph = st.phase = p; t = 0; k.dirty(); };
  return {
    enter() { NIGHT(k); st.phase = 'drive'; texts(k, () => C3.stop); driveLines(k, () => (ph === 'drive' ? C3.stop : null)); },
    tick(dt) {
      t += dt;
      inside();
      const p = k.pos();
      if (!building && dist(p, C3.stop) < 180) {
        let q0 = null;
        building = true;
        spread(k, [
          () => { q0 = water(k, { onDeep: () => k.warn('עמוק מדי — חזור!') }); },
          () => { f = call3Water(k, q0, 0.06); },
          () => k.npc('m22_father', C3.dad, { look: WHO.m22_father, keep: true }),
          () => { bundle(k); k.add(lightPool(E, C3.dad.x, C3.dad.z, 6)); k.add(lightPool(E, 2110, 2018, 12, k.ground(2110, 2018) + 0.5)); },
        ], () => { w = q0; });
      }
      if (!w) return 'hold';
      if (ph === 'drive') { k.look('m22_father', p); if (stopped(k, C3.stop, 13)) { up = boarding(k, ['m22_father']); go('board'); k.say(s.lines, 'scene'); w.rise(f[1], 0.72, 14); } }
      else if (ph === 'board' && up(dt) && t > 3) { k.warn('המים סגרו את הדרך חזרה — ממשיכים ישר, מסביב'); return 'done'; }
      return 'hold';
    },
    target: () => (ph === 'drive' ? { ...C3.stop, radius: 13, label: 'האבא והילדה' } : null),
    objective: () => (ph === 'drive' ? s.objective + (dist(k.pos(), C3.stop) < 60 ? ' · עצור לידם' : '') : 'הם עולים — רגע אחד'),
  };
}

// למיון. s.riders — מי באמבולנס, s.via — נקודה בדרך היבשה (הדרך הקצרה מוצפת), s.time — שניות
// enterER — הנקודה היחידה שבה מטופל נכנס למיון: הולכים פנימה דרך הדלת. כשיש חדרים אמיתיים (מכונה 62), זו הדלת שלהם,
// ומי שנכנס אחריהם בהליכה מוצא את המטופלים בפנים
// מיטה 6 במיון (מערכת הצירים של rooms/hospital.js): הזקן שוכב, האחרים לידו
const BED6 = { m22_elder: { x: 29.85, z: -27.47, y: 0.56, yaw: Math.PI, lie: true }, m22_driver: { x: 27.6, z: -25.4, yaw: 0 }, m22_father: { x: 28.8, z: -25.9, yaw: Math.PI } };
export function enterER(k, er, ids, then) {
  const { N } = k, D = er.D, doc = 'm22_doc', bed = ids.includes('m22_elder') ? 'm22_elder' : null, inward = wrap(D.h + Math.PI);
  const G = { ...rel2(D, -1.6, 6.5), h: D.h, go: 0 };
  // האלונקה
  const S = shapes(), g = new THREE.Group();
  S.box(0.64, 0.06, 1.95, 0xc3c7cb, 0, 0.62, 0); S.box(0.6, 0.1, 1.86, 0xe8742a, 0, 0.7, 0); S.box(0.52, 0.1, 0.36, 0xf4f4f0, 0, 0.79, 0.72);
  for (const a of [-0.27, 0.27]) for (const b of [-0.8, 0.8]) { S.box(0.04, 0.55, 0.04, 0xa9aeb3, a, 0.34, b); S.cyl(0.07, 0.07, 0.05, 0x1b1b1b, a, 0.07, b, 0, 0, Math.PI / 2, 8); }
  g.add(S.mesh()); k.add(g);
  k.npc(doc, rel2(G, 0, -1.3), { look: DOCTOR });
  const path = [rel2(D, -1.6, 6.5), rel2(D, -0.4, 4), rel2(D, 0, 0.6)], side = rel2(D, -0.7, 6.8);
  let ph = 'wait', t = 0, i = 0;
  const pose = () => { const y = k.ground(G.x, G.z); g.position.set(G.x, y, G.z); g.rotation.y = -G.h; return y; };
  pose();
  // הרופא דוחף מאחור (ובהמתנה — עומד בין האלונקה לדלת)
  N.follow(doc, () => { const b = rel2(G, 0, G.go ? -1.35 : -1.3); return { x: b.x, z: b.z, heading: G.h, state: G.go ? 'walk' : 'stand', speed: 1.3 }; });
  const T = {
    start() {
      ph = 'out'; t = 0;
      ids.forEach((id, j) => k.after(j * 0.7, () => { backOut(k, id); k.keep(id); }));
    },
    get done() { return ph === 'done'; },
    tick(dt) {
      t += dt;
      if (ph === 'out') {
        const okOut = ids.every((id) => { const r = riding(k, id); return !r || r.phase === 'stood'; });
        if ((t > 2 && okOut) || t > 9) {
          ph = 'load'; t = 0;
          for (const id of ids) { unride(k, id); if (id !== bed) { const q = ids.indexOf(id); k.walk(id, [rel2(D, 1.4 + q * 0.5, 5.5), rel2(D, 0.6, 2)]); } }
          if (bed) k.walk(bed, [side]);
          er.open(true);
        }
      } else if (ph === 'load') {
        if (t > (bed ? 6 : 1.5) || (bed && dist(k.get(bed) || G, side) < 0.6)) {
          ph = 'roll'; t = 0; G.go = 1; G.h = inward;
          if (bed) N.follow(bed, () => ({ x: G.x, y: k.ground(G.x, G.z) + 0.34, z: G.z, heading: G.h, state: 'sit' }));
        }
      } else if (ph === 'roll') {
        const q = path[i], d = dist(G, q);
        if (d < 0.15) { if (++i >= path.length) { ph = 'done'; CREW.off.push(onRoom(k.E, 'hospital', (R) => ids.forEach((id) => R.addPerson({ id, role: id === 'm22_elder' ? 'elder' : 'visitor', look: WHO[id], room: 'er', at: BED6[id], lines: ['תודה, צוות טורבו.'] })))); for (const id of [...ids, doc]) { BACK.delete(id); N.follow(id, null); k.gone(id); } g.visible = false; er.open(false); if (then) then(); } }
        else { const h = headingOf(q.x - G.x, q.z - G.z), v = Math.min(d, 1.35 * dt); G.h += wrap(h - G.h) * Math.min(1, dt * 5); G.x += fx(h) * v; G.z += fz(h) * v; }
        pose();
      }
    },
  };
  return T;
}
function stageER(k) {
  const { st, s, N } = k, ids = s.riders || [];
  const inside = aboard(k, ids);
  let ph = 'drive', w = null, er = null, T = null, via = s.via || null, t = 0, left = s.time || 0, bun = null;
  const go = (p) => { ph = st.phase = p; t = 0; if (p !== 'drive') st.req = null; k.dirty(); };
  return {
    enter() { NIGHT(k); st.phase = 'drive'; if (ids.includes('m22_father')) bun = bundle(k); driveLines(k, () => (ph === 'drive' ? HOSP : null)); texts(k, () => HOSP); },
    tick(dt) {
      t += dt;
      const p = k.pos();
      inside();
      if (!w && s.flood && dist(p, s.flood === 'under' ? C2.car : C3.stop) < 200) {
        w = water(k, { onDeep: () => { left -= 12; k.warn('עמוק מדי — המנוע נחנק! 12 שניות אבדו. חזור לדרך היבשה'); } });
        if (s.flood === 'under') underWater(w, k); else call3Water(k, w, 0.72);
      }
      if (ph === 'drive') {
        left -= dt;
        if (s.time && left <= 0) return { fail: 'time' };
        if (via && (dist(p, via) < (via.r || 25) || dist(p, HOSP) < 160)) { via = null; k.dirty(); }
        if (!er && dist(p, HOSP) < 190) { er = erOn(k); k.after(0.1, () => { T = enterER(k, er, ids, () => { if (bun) bun.visible = false; }); }); }
        if (T && stopped(k, HOSP.stop, 11)) { T.start(); go('enter'); }
        return 'hold';
      }
      T.tick(dt);
      if (T.done && ph === 'enter') {
        go('bye'); k.note(s.done || 'המטופלים אצל הרופא');
        if (s.last) N.alight('shmuel', { stay: true });
      }
      if (ph === 'bye' && t > (s.last ? 2.6 : 1.2)) { if (s.last) { N.wave('shmuel', true); } return 'done'; }
      return 'hold';
    },
    target() {
      if (ph !== 'drive') return null;
      return via ? { x: via.x, z: via.z, radius: via.r || 25, label: 'הדרך היבשה' } : { ...HOSP.stop, radius: 11, label: 'כניסת המיון' };
    },
    objective() {
      if (ph === 'drive') return `${via && s.viaText ? s.viaText : s.objective}${s.time ? ' · ' + fmtTime(left) : ''}${dist(k.pos(), HOSP) < 60 ? ' · עצור מול הכניסה' : ''}`;
      return ph === 'enter' ? 'הרופא לוקח אותם פנימה' : 'נמסרו למיון';
    },
    timeLeft: () => (ph === 'drive' && s.time ? Math.max(0, left) : null),
  };
}

export const STAGES = {
  'm21.sacks': stageSacks,
  'm21.power': stagePower,
  'm22.meet': stageMeet,
  'm22.call1': stageCall1,
  'm22.call2': stageCall2,
  'm22.call3': stageCall3,
  'm22.er': stageER,
};
