// האקווריום הגדול — כל מה ששוחה: הדגים במכלים ובעמוד, המכל הגדול (כרישים, קרניים, צבים, טונות, להקות, שונית) והפינגווינים.
// הדגים — הדגמים של הדיג (fishing/models), החיות והאלמוגים — של הצלילה (sealife/dive). הכול בצירי הפנים; נוסף ב-start ויורד לבד ביציאה.
import * as THREE from 'three';
import * as F3 from '../../fishing/models/index.js';
import { fishInst, setAnim } from '../../fishing/models/mat.js';
import { Geo, PROTO, C, hash2, noise2 } from '../../sealife/dive/reef_geo.js';
import { reefMaterial, tankWaterMaterial, tankTopMaterial, tunnelMaterial, U } from '../../sealife/dive/reef_mat.js';
import { shark, ray, turtle } from '../../sealife/dive/creatures.js';
import { penguin } from './aquarium_penguin.js';
import { animalMesh, put4, ATTRS } from '../../animals/material.js';
import { sharedMaterial } from '../../animals/farm.js';
import { FISH, TANK, OCEAN as O, stock } from './aquarium_data.js';

const TAU = Math.PI * 2, cl = (v, a, b) => (v < a ? a : v > b ? b : v), wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), sm = (a, b, x) => { const t = cl((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const o3 = new THREE.Object3D(), TINTS = ['#ff4f6a', '#ff8a34', '#ffc53a', '#b64fe0', '#4f74f0', '#ff64b4', '#35c7a0', '#f6ead0'].map((h) => new THREE.Color(h));

/** מאחד עותקים מוכנים לרשת אחת (position, normal, color × גוון, aSway) */
function weld(L) {
  let nv = 0, ni = 0; for (const [g] of L) { nv += g.attributes.position.count; ni += g.index.count; } const P = new Float32Array(nv * 3), N = new Float32Array(nv * 3), K = new Float32Array(nv * 3), W = new Float32Array(nv), I = new Uint32Array(ni), v = new THREE.Vector3(), q = new THREE.Matrix3(); let a = 0, b = 0;
  for (const [g, m, c] of L) { const p = g.attributes.position, n = g.attributes.normal, k = g.attributes.color, w = g.attributes.aSway, d = g.index, t = c ? [c.r, c.g, c.b] : [1, 1, 1]; q.getNormalMatrix(m); for (let i = 0; i < p.count; i++) { const o = (a + i) * 3; v.fromBufferAttribute(p, i).applyMatrix4(m); P[o] = v.x; P[o + 1] = v.y; P[o + 2] = v.z; v.fromBufferAttribute(n, i).applyMatrix3(q).normalize(); N[o] = v.x; N[o + 1] = v.y; N[o + 2] = v.z; K[o] = k.getX(i) * t[0]; K[o + 1] = k.getY(i) * t[1]; K[o + 2] = k.getZ(i) * t[2]; W[a + i] = w ? w.getX(i) : 0; } for (let i = 0; i < d.count; i++) I[b + i] = a + d.getX(i); a += p.count; b += d.count; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('color', new THREE.BufferAttribute(K, 3)); g.setAttribute('aSway', new THREE.BufferAttribute(W, 1)); g.setIndex(new THREE.BufferAttribute(I, 1)); return g;
}

/** places — המכלים: Map(id → {x, z, yaw, w}) מ-aquarium.js; bases — האורך הבסיסי לכל מין */
export async function createLife(R, places, bases) {
  const own = [], tanks = [], swims = [], L = { ready: false, feed: 0, pfeed: 0, puff: 0 }, keep = (g) => { own.push(g); return g; };
  await F3.setup(R.ctx); if (R.dead) return null;
  const pend = [], add = (o, room) => { o.frustumCulled = false; o.visible = false; pend.push(o); R.add(o, { x: 0, y: 0, z: 0, ...(room ? { room } : {}) }); return o; };
  const donated = () => R.mem.donated || (R.mem.donated = {});
  // ---------- המכלים ----------
  for (const f of FISH) {
    if (f.hall === 'ocean') continue; const s = stock(bases[f.id]), n = f.hall === 'column' ? 46 : s.n, m = fishInst(keep(F3.fishGeometry(f.id, f.hall === 'column' || s.len < 0.5 ? 1 : 0)), n + 1), t = { f, m, n, len: f.hall === 'column' ? 0.24 : s.len, F: [], p: places.get(f.id) }; m.name = 'aqua-' + f.id; m.count = n;
    for (let i = 0; i <= n; i++) t.F.push({ r: hash2(i, n, 3), q: hash2(i, n, 4), a: hash2(i, n, 5) * TAU, ph: i, h: null, v: 0 }); add(m, f.hall === 'lake' ? 'lake' : 'sea'); tanks.push(t);
  }
  { const c = TANK.col, g0 = keep(new THREE.CylinderGeometry(c.r, c.r, c.y1 - c.y0, 32, 1, true)), m0 = new THREE.Mesh(g0, keep(tunnelMaterial())); m0.renderOrder = 9; add(m0, 'sea'); m0.position.set(c.x, (c.y0 + c.y1) / 2, c.z); }
  // לוחית הזהב: "נתרם על ידי יוסף"
  const cv = document.createElement('canvas'); cv.width = 384; cv.height = 64; const g = cv.getContext('2d'), gd = g.createLinearGradient(0, 0, 0, 64); gd.addColorStop(0, '#ffe9a8'); gd.addColorStop(0.5, '#e2b13c'); gd.addColorStop(1, '#b27f1c'); g.fillStyle = gd; g.fillRect(0, 0, 384, 64); g.strokeStyle = '#7a5410'; g.lineWidth = 4; g.strokeRect(5, 5, 374, 54); g.fillStyle = '#3a2606'; g.font = '800 34px "Rubik","Assistant","Heebo","Arial Hebrew",Arial,sans-serif'; g.direction = 'rtl'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('נתרם על ידי יוסף', 192, 34);
  const ptex = keep(new THREE.CanvasTexture(cv)); ptex.colorSpace = THREE.SRGBColorSpace; const pm = keep(new THREE.MeshBasicMaterial({ map: ptex })); pm.fog = false; const plaque = {};
  for (const room of ['lake', 'sea', 'bend']) { const m = new THREE.InstancedMesh(keep(new THREE.PlaneGeometry(0.98, 0.165)), pm, 12); m.count = 0; m.name = 'aqua-plaque'; plaque[room] = add(m, room); }
  function plaques() {
    const D = donated(), n = { lake: 0, sea: 0, bend: 0 };
    for (const f of FISH) { if (!D[f.id]) continue; const p = places.get(f.id), room = f.hall === 'lake' ? 'lake' : f.hall === 'ocean' ? 'bend' : 'sea', q = p.plaque; o3.position.set(q.x, q.y, q.z); o3.rotation.set(0, Math.PI - q.yaw, 0); o3.scale.set(1, 1, 1); o3.updateMatrix(); plaque[room].setMatrixAt(n[room]++, o3.matrix); }
    for (const k of Object.keys(n)) { plaque[k].count = n[k]; plaque[k].instanceMatrix.needsUpdate = true; }
    for (const t of tanks) t.m.count = t.n + (D[t.f.id] ? 1 : 0); for (const s of swims) if (s.f) s.m.count = s.n + (D[s.f.id] ? 1 : 0);
  }
  // בתוך מכל על הקיר: אליפסה ארוכה, פנייה בקצוות; שטוחים שוכבים על החול, ומורנה בסדק
  function swimTank(t, dt, time) {
    const p = t.p, c = Math.cos(p.yaw), s = Math.sin(p.yaw), flat = t.f.id === 'FS-SE-13', eel = t.f.id === 'FS-SE-12' || t.f.id === 'FS-LK-06', D = donated()[t.f.id], H = TANK.y1 - TANK.y0;
    for (let i = 0; i < t.m.count; i++) {
      const f = t.F[i], len = i === t.n && D ? cl(D.len / 100, t.len * 1.15, 1.3) : t.len * (0.84 + 0.32 * f.q), ax = Math.max(0.2, p.w / 2 - 0.22 - len * 0.52), sp = (0.12 + 0.13 * f.r) * (len < 0.35 ? 1.5 : 1) * (1 + L.feed * (t.f.hall === 'lake' ? 1.4 : 0)); let lx, ly, lz, h, amp = 0.42, pitch = 0;
      if (t.f.id === 'FS-SE-12') { lx = (i - 0.5) * p.w * 0.36; ly = TANK.y0 + 0.36 + 0.3 * (i % 2); lz = 0.12; h = (i % 2 ? 1 : -1) * (0.5 + 0.12 * Math.sin(time * 0.5 + i)); f.ph += dt * 2.4; amp = 0.3; } else if (flat) { lx = ((i + 0.5) / t.m.count - 0.5) * p.w * 0.72; ly = TANK.y0 + 0.07; lz = -0.05 + 0.12 * Math.sin(i * 3); h = i * 1.7 + 0.15 * Math.sin(time * 0.2 + i); f.ph += dt; amp = 0.06; } else {
        f.a += (sp / Math.max(0.35, ax)) * dt * (i % 3 === 2 ? -1 : 1) * 2.2; lx = Math.cos(f.a) * ax; const dir = -Math.sin(f.a) * (i % 3 === 2 ? -1 : 1); lz = Math.sin(f.a) * 0.24 + (f.q - 0.5) * 0.12; ly = TANK.y0 + (eel ? 0.18 + 0.4 * f.r : 0.28 + (H - 0.55) * f.r) + 0.05 * Math.sin(time * 0.6 + i * 2); if (L.feed > 0 && t.f.hall === 'lake') ly += (TANK.y1 - 0.24 - ly) * 0.7 * Math.min(1, L.feed);
        const vz = Math.cos(f.a) * 0.24 * (i % 3 === 2 ? -1 : 1), want = Math.atan2(dir * ax, -vz * 1.4); f.hd = f.hd == null ? want : f.hd + wrap(want - f.hd) * Math.min(1, dt * 3.5); h = f.hd; f.ph += dt * (3 + 9 * sp / Math.sqrt(Math.max(0.2, len))); }
      o3.position.set(p.x + c * lx - s * lz, ly, p.z + s * lx + c * lz); o3.rotation.set(pitch, -(h + p.yaw), 0, 'YXZ'); { const k = t.f.id === 'FS-SE-14' ? 0.62 * sm(0, 0.8, L.puff) : 0; o3.scale.set(len * (1 + k), len * (1 + k * 0.9), len * (1 - k * 0.08)); } o3.updateMatrix(); t.m.setMatrixAt(i, o3.matrix); setAnim(t.m, i, f.ph, amp, 0);
    }
    t.m.instanceMatrix.needsUpdate = true;
  }
  function swimColumn(t, dt, time) { // להקה מסתחררת
    const c = TANK.col, k = L.feed; for (let i = 0; i < t.m.count; i++) { const f = t.F[i], R0 = c.r - 0.22 - 0.75 * f.q * f.q, w = (0.55 + 0.1 * Math.sin(time * 0.3)) * (1 + k); f.a += (w / R0) * dt; const y = c.y0 + 0.35 + (c.y1 - c.y0 - 0.7) * (f.r * (1 - 0.6 * k) + 0.6 * k) + 0.12 * Math.sin(f.a * 2 + time * 0.5), len = i === t.n ? 0.36 : t.len * (0.85 + 0.3 * f.q); f.ph += dt * 11; o3.position.set(c.x + Math.sin(f.a) * R0, y, c.z - Math.cos(f.a) * R0); o3.rotation.set(0.12 * Math.cos(f.a * 2), -(f.a + Math.PI / 2), 0.15, 'YXZ'); o3.scale.setScalar(len); o3.updateMatrix(); t.m.setMatrixAt(i, o3.matrix); setAnim(t.m, i, f.ph, 0.5, 0.35); } t.m.instanceMatrix.needsUpdate = true;
  }

  // ---------- המכל הגדול ----------
  const sea = new THREE.Group(), inSea = (o, order = 0) => { o.frustumCulled = false; o.renderOrder = order; sea.add(o); return o; }, W0 = O.x1 - O.x0, D0 = O.z1 - O.z0, mx = (O.x0 + O.x1) / 2, mz = (O.z0 + O.z1) / 2; sea.name = 'aqua-ocean'; const still = []; // כל מה שלא זז במכל הגדול — רשת אחת בסוף: [גאומטריה, מטריצה, גוון]
  const floor = (x, z) => { const t = sm(2.35, 4.4, Math.abs(z - O.tz)); return -0.06 + t * (0.32 + 0.5 * noise2(x * 0.35 + 4, z * 0.35)); };
  { const b = keep(new THREE.BoxGeometry(W0, O.y1 + 0.4, D0)), m = inSea(new THREE.Mesh(b, keep(tankWaterMaterial())), -5); m.position.set(mx, O.y1 / 2 - 0.2, mz);
    const n = 44, k = 30, G = keep(new THREE.PlaneGeometry(W0, D0, n, k)); G.rotateX(-Math.PI / 2); G.translate(mx, 0, mz); const P = G.attributes.position, c = [], s = new Float32Array(P.count), a = C('#ecd9a8'), d = C('#bda57a'); for (let i = 0; i < P.count; i++) { P.setY(i, floor(P.getX(i), P.getZ(i))); const q = noise2(P.getX(i) * 0.6, P.getZ(i) * 0.6); for (let e = 0; e < 3; e++) c.push(a[e] + (d[e] - a[e]) * q); } G.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); G.setAttribute('aSway', new THREE.BufferAttribute(s, 1)); G.computeVertexNormals(); G.deleteAttribute('uv'); still.push([G, new THREE.Matrix4(), null]);
    const top = keep(new THREE.PlaneGeometry(W0, D0, 1, 1)); top.rotateX(Math.PI / 2); const tm = inSea(new THREE.Mesh(top, keep(tankTopMaterial())), -4); tm.position.set(mx, O.y1 - 0.25, mz); }
  { // שונית: סלעים בשני הצדדים של המנהרה, ואלמוגים עליהם
    const cnt = {}, M = {}, N = { rock: 26, branch: 26, brain: 16, fan: 18, tubes: 14, table: 12, anemone: 18, grass: 34 }; for (const k of Object.keys(N)) { M[k] = keep(PROTO[k]()); cnt[k] = 0; }
    const put = (k, x, y, z, s, ry, tint, sy = s) => { if (cnt[k] >= N[k]) return; o3.position.set(x, y, z); o3.rotation.set(0, ry, 0); o3.scale.set(s, sy, s); o3.updateMatrix(); cnt[k]++; still.push([M[k], o3.matrix.clone(), tint || TINTS[7]]); }, white = new THREE.Color(1, 1, 1);
    for (let i = 0; i < 26; i++) { const h = (q) => hash2(i, q, 21), side = i % 2 ? 1 : -1, x = O.x0 + 2 + ((i + 0.5) / 26) * (W0 - 4), z = O.tz + side * (4.3 + 4.6 * h(1)), s = 0.55 + 0.95 * h(2) * (Math.abs(z - O.tz) > 6 ? 1.35 : 0.8), y = floor(x, z), hs = s * (0.8 + 0.7 * h(3)); put('rock', x, y, z, s, h(4) * 6, white, hs);
      for (let q = 0; q < 5; q++) { const a = h(10 + q) * TAU, r = s * (0.2 + 0.9 * h(16 + q)), px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r; if (Math.abs(pz - O.tz) < 3.2) continue; const py = r < s * 0.8 ? y + hs * 0.72 * Math.sqrt(Math.max(0, 1 - (r / s) ** 2)) - 0.08 : floor(px, pz), k = ['branch', 'brain', 'fan', 'tubes', 'table', 'anemone'][Math.floor(h(22 + q) * 6)]; put(k, px, py, pz, 0.6 + 0.6 * h(28 + q), h(34 + q) * 6, TINTS[Math.floor(h(40 + q) * 8)]); } }
    for (let i = 0; i < 34; i++) { const x = O.x0 + 1.4 + hash2(i, 60) * (W0 - 2.8), z = O.tz + (i % 2 ? 1 : -1) * (3.5 + hash2(i, 61) * 6); put('grass', x, floor(x, z), z, 0.9 + hash2(i, 62), i, white); }
  }
  { // קשת הזכוכית של המנהרה וטבעות הפלדה
    const n = 24, P = [], N2 = [], I = [], len = O.x1 - O.x0 + 0.4; for (let i = 0; i <= n; i++) { const a = (i / n) * Math.PI, z = Math.cos(a) * O.tr, y = Math.sin(a) ** 0.8 * O.th; for (const x of [O.x0 - 0.2, O.x0 - 0.2 + len]) { P.push(x, y, O.tz + z); N2.push(0, Math.sin(a), Math.cos(a)); } if (i < n) { const q = i * 2; I.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); } } const g2 = keep(new THREE.BufferGeometry()); g2.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g2.setAttribute('normal', new THREE.Float32BufferAttribute(N2, 3)); g2.setIndex(I); inSea(new THREE.Mesh(g2, keep(tunnelMaterial())), 9).name = 'aqua-tunnel';
    const G = new Geo(), st = C('#c9d4d8'); for (let k = 0; k <= 6; k++) { const x = O.x0 + 0.1 + (k / 6) * (W0 - 0.2); let q = null; for (let i = 0; i <= 16; i++) { const a = (i / 16) * Math.PI, w = [x, Math.sin(a) ** 0.8 * (O.th + 0.02), O.tz + Math.cos(a) * (O.tr + 0.02)]; if (q) G.rod(q, w, 0.045, 0.045, st, 6); q = w; } } for (const s of [-1, 1]) G.rod([O.x0, 0.06, O.tz + s * O.tr], [O.x1, 0.06, O.tz + s * O.tr], 0.08, 0.08, st, 6); still.push([keep(G.build()), new THREE.Matrix4(), null]); }
  inSea(new THREE.Mesh(keep(weld(still)), reefMaterial())).name = 'aqua-reef';
  // מסלולים: מעגל מוארך סביב המנהרה; בקצוות עוברים מעליה
  const school = (f) => { const n = f.n, m = inSea(fishInst(keep(F3.fishGeometry(f.id, n > 20 ? 1 : 0)), n + 1)); m.name = 'aqua-' + f.id; m.count = n; swims.push({ f, m, n, F: Array.from({ length: n + 1 }, (_, i) => ({ r: hash2(i, 71), q: hash2(i, 72), s: hash2(i, 73), ph: i })) }); };
  for (const f of FISH) if (f.hall === 'ocean') school(f);
  const path = (a, ax, az, y, out) => { const sn = Math.sin(a), dz = sn * az, over = 1 - sm(2.7, 4.2, Math.abs(dz)); out.x = mx + Math.cos(a) * ax; out.z = O.tz + dz; out.y = Math.max(floor(out.x, out.z) + 0.55, y + (Math.max(4.35, y) - y) * over); return out; }, A = {}, B = {};
  const SPEC = { 'FS-SE-02': [1.0, 10.2, 7.4, 3.4, 2.6], 'FS-SE-06': [1.7, 11.2, 7.9, 3.3, 5.4], 'FS-SE-07': [0.75, 9.4, 6.2, 5.0, 3.4], 'FS-SE-08': [1.3, 10.6, 7.2, 4.6, 0] }; // מהירות, רדיוסים, גובה, פריסה לאורך
  function swimSea(dt, time) {
    for (const s of swims) { const [v, ax, az, y, spread] = SPEC[s.f.id], D = donated()[s.f.id]; s.a = (s.a ?? hash2(s.n, 5) * 6) + (v / ((ax + az) / 2)) * dt;
      for (let i = 0; i < s.m.count; i++) { const f = s.F[i], big = s.f.len > 1, off = big ? (i / s.n) * spread + 0.08 * Math.sin(time * 0.3 + i * 2) : (f.r - 0.5) * spread * 0.4, a = s.a - off, k = 1 + (f.q - 0.5) * (big ? 0.1 : 0.24), yy = y + (f.s - 0.5) * (big ? 1.4 : 1.7) + 0.2 * Math.sin(time * 0.5 + i); path(a, ax * k, az * k, yy, A); path(a + 0.03, ax * k, az * k, yy, B); const h = Math.atan2(B.x - A.x, -(B.z - A.z)), p = cl(Math.atan2(B.y - A.y, Math.hypot(B.x - A.x, B.z - A.z)), -0.6, 0.6), len = i === s.n && D ? cl(D.len / 100, s.f.len * 1.08, s.f.len * 1.35) : s.f.len * (0.88 + 0.24 * f.q); f.ph += dt * (2 + 7 * v) * Math.pow(0.45 / len, 0.45); o3.position.set(A.x, Math.min(O.y1 - 0.7, A.y), A.z); o3.rotation.set(p, -h, -0.12, 'YXZ'); o3.scale.setScalar(len); o3.updateMatrix(); s.m.setMatrixAt(i, o3.matrix); setAnim(s.m, i, f.ph, 0.45, 0.12); } s.m.instanceMatrix.needsUpdate = true; }
    for (const c of big) { c.a += c.dir * (c.v / ((c.ax + c.az) / 2)) * dt; path(c.a, c.ax, c.az, c.y + 0.4 * Math.sin(time * 0.17 + c.i * 2), A); path(c.a + 0.03 * c.dir, c.ax, c.az, c.y + 0.4 * Math.sin(time * 0.17 + c.i * 2), B); const h = Math.atan2(B.x - A.x, -(B.z - A.z)), p = cl(Math.atan2(B.y - A.y, Math.hypot(B.x - A.x, B.z - A.z)), -0.5, 0.5); c.ph += dt * c.w; o3.position.set(A.x, Math.min(O.y1 - 0.8, A.y), A.z); o3.rotation.set(-p, Math.PI - h, -0.14 * c.dir, 'YXZ'); o3.scale.setScalar(c.s); o3.updateMatrix(); c.m.setMatrixAt(c.i, o3.matrix); const at = c.m.userData.at; if (c.k === 'turtle') { put4(at[0], c.i, c.ph, 0.6, 1, 0.3); put4(at[1], c.i, 0, 0, 0, 0.05); } else if (c.k === 'ray') { put4(at[0], c.i, c.ph, 0.2, 0, 0.3); put4(at[1], c.i, 0, 0, 0.25, 0); } else put4(at[1], c.i, 0, 0, 0.34, 0); at[0].needsUpdate = at[1].needsUpdate = true; c.m.instanceMatrix.needsUpdate = true; }
  }
  const mat = sharedMaterial(), big = []; for (const [k, f, L2] of [['shark', shark, [[1.05, 10.4, 6.6, 2.6, 1.2, 1], [0.9, 8.6, 7.6, 5.4, 1.05, -1]]], ['ray', ray, [[0.8, 9.6, 5.4, 1.5, 1.25, -1], [0.75, 7.8, 6.8, 5.0, 1.1, 1]]], ['turtle', turtle, [[0.6, 9.0, 6.4, 4.0, 1.05, 1], [0.55, 10.6, 7.6, 2.0, 0.9, -1]]]]) { const g3 = keep(f()), m = inSea(animalMesh(g3, mat, L2.length, 'aqua-' + k)); m.receiveShadow = false; m.count = L2.length; m.userData.at = ATTRS.map((a) => g3.attributes[a]); L2.forEach(([v, ax, az, y, s, dir], i) => { put4(g3.attributes.iA, i, 0, 0, 0, 0.3 * i + 0.2); put4(g3.attributes.iB, i, 0, 0, 0, 0); put4(g3.attributes.iC, i, 0, 0, 0, 0); big.push({ k, m, i, v, ax, az, y, s, dir, a: i * 2.6 + k.length, ph: i, w: k === 'turtle' ? 2.1 : 2.6 }); }); }
  add(sea);

  // ---------- הפינגווינים ----------
  const pg = keep(penguin()), pen = animalMesh(pg, mat, 11, 'aqua-penguin'); pen.count = 11; pen.receiveShadow = false; const pat = ATTRS.map((a) => pg.attributes[a]); add(pen, 'penguin');
  const LAND = [[-17.6, -23], [-15.6, -22.2], [-13.6, -23.6], [-14.4, -26.4], [-16.6, -27.4], [-13.4, -28.6], [-15.4, -30.6], [-17.4, -30.2], [-13.5, -31]], ICE = 1.62, Q = Array.from({ length: 11 }, (_, i) => ({ i, st: i < 7 ? 'land' : 'swim', x: LAND[i % 9][0], z: LAND[i % 9][1], y: ICE, h: i, t: 1 + i * 0.7, to: null, a: i * 1.6, ph: i, wait: hash2(i, 3) * 4 })); for (let i = 0; i < 11; i++) { put4(pat[2], i, 0, 0, 0, 0); }
  function penguins(dt, time) {
    for (const p of Q) {
      let roll = 0, pitch = 0, flap = 0.05, base = 0.05, legs = 0, look = 0;
      if (p.st === 'land') {
        if (L.pfeed > 0 && !p.fed) { p.fed = true; p.to = [-17.6 + (p.i % 4) * 1.15, -20.75 - Math.floor(p.i / 4) * 0.8]; }
        if (p.to) { const dx = p.to[0] - p.x, dz = p.to[1] - p.z, d = Math.hypot(dx, dz), v = L.pfeed > 0 ? 0.95 : 0.42; if (d < 0.12) { p.to = null; p.wait = 2 + hash2(p.i, Math.floor(time)) * 6; } else { p.h += wrap(Math.atan2(dx, -dz) - p.h) * Math.min(1, dt * 4); p.x += (dx / d) * v * dt; p.z += (dz / d) * v * dt; p.ph += dt * v * 15; roll = 0.13 * Math.sin(p.ph); legs = 0.05; flap = 0.12; base = 0.35; } }
        else { p.wait -= dt; look = 0.5 * Math.sin(time * 0.5 + p.i * 2); if (L.pfeed > 0) { base = 0.7 + 0.4 * Math.sin(time * 9 + p.i); p.h += wrap(Math.PI - p.h) * Math.min(1, dt * 3); } else if (p.wait <= 0) { const k = Math.floor(hash2(p.i, Math.floor(time * 3)) * 9); if (!Q.some((q) => q !== p && q.st === 'land' && Math.hypot((q.to || [q.x, q.z])[0] - LAND[k][0], (q.to || [q.x, q.z])[1] - LAND[k][1]) < 0.7)) p.to = LAND[k]; p.wait = 1; } }
        p.y = ICE;
      } else { // סיבובים בבריכה, עם קפיצה קטנה מעל המים
        p.a += dt * (0.55 + 0.08 * p.i % 0.3); const k = (p.a * 0.45 + p.i * 0.37) % 1, up = Math.exp(-(((k - 0.5) / 0.055) ** 2)), nx = -22.9 + Math.cos(p.a) * (2.7 + 0.25 * (p.i - 8)), nz = -26.6 + Math.sin(p.a) * (5.2 - 0.4 * (p.i - 8)), ny = 0.75 + 0.3 * Math.sin(p.a * 1.7 + p.i) + up * 1.05, dx = nx - p.x, dz = nz - p.z; p.h = Math.atan2(dx, -dz); pitch = -1.35 + cl((ny - p.y) / Math.max(dt, 1e-3) * 0.25, -0.5, 0.5); p.x = nx; p.z = nz; p.y = ny; p.ph += dt * 7; flap = 0.5; base = 0.55; roll = -0.2; }
      o3.position.set(p.x, p.y - (p.st === 'swim' ? 0.05 : 0), p.z); o3.rotation.set(-pitch, Math.PI - p.h, roll, 'YXZ'); o3.scale.setScalar(p.i % 5 === 4 ? 0.72 : 1); o3.updateMatrix(); pen.setMatrixAt(p.i, o3.matrix); put4(pat[0], p.i, p.ph, p.st === 'swim' ? flap : legs, p.st === 'swim' ? 1 : 0, p.i * 0.09); put4(pat[1], p.i, 0, look, 0, base);
    }
    if (L.pfeed <= 0) for (const p of Q) p.fed = false; pen.instanceMatrix.needsUpdate = pat[0].needsUpdate = pat[1].needsUpdate = true;
  }

  // השיידרים מתקמפלים לפני שמשהו מצויר: בלי עצירה כשהלובי כבר על המסך
  { const RM = R.api('city').rooms(), rd = R.api('render'); for (const o of pend) { try { if (rd.prepare) await rd.prepare(o, { layer: RM.layer }); } catch { /* יתקמפל בציור הראשון */ } if (R.dead) break; o.visible = true; } }
  const dens = U.uDens.value, torch = U.uTorch.value; let time = 0; plaques(); L.ready = true;
  L.step = (dt) => {
    time += dt; const S = new Set(R.see()), on = S.has('lobby') || S.has('tunnel') || S.has('bend'); U.uT.value = time; U.uDay.value += ((R.hasPower() ? 1 : 0.16) - U.uDay.value) * Math.min(1, dt * 1.4); /* r9: בלי חשמל גם המים חשוכים */ U.uTorch.value = 0; U.uDens.value = 0.026; mat.userData.time.value = time % 1000; mat.userData.glow.value = 0.05;
    if (L.feed > 0) L.feed = Math.max(0, L.feed - dt * 0.14); if (L.pfeed > 0) L.pfeed -= dt; if (L.puff > 0) L.puff -= dt; sea.visible = on; if (on) swimSea(dt, time);
    for (const t of tanks) if (S.has(t.f.hall === 'lake' ? 'lake' : 'sea')) { if (t.f.hall === 'column') swimColumn(t, dt, time); else swimTank(t, dt, time); } if (S.has('penguin')) penguins(dt, time);
  };
  L.plaques = plaques; L.stats = () => ({ tanks: tanks.length, ocean: swims.length, big: big.length, penguins: Q.map((p) => p.st), species: new Set([...tanks.map((t) => t.f.id), ...swims.map((s) => s.f.id)]).size, donated: Object.keys(donated()).length });
  L.dispose = () => { U.uDens.value = dens; U.uTorch.value = torch; for (const o of own) if (o.dispose) o.dispose(); for (const t of [...tanks, ...swims]) t.m.dispose(); };
  return L;
}
