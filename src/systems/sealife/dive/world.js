// הצלילה — העולם שמתחת למים: קרקעית לפי העומק האמיתי של המפה, שונית, האונייה הישנה, ומה שאוספים. שכבת ציור משלו (render.setInterior).
// create() בונה את הצורות פעם אחת, בחלקים (step), בזמן שעומדים ליד הים; place(x, z) מסדר אותן סביב נקודת הצלילה מאחורי המסך השחור.
// הסידור לפי המקום בעולם: אותה שונית, אותם סלעים ואותם אלמוגים בכל צלילה.
import * as THREE from 'three';
import { Geo, PROTO, PARTS, wreckGeo, C, rnd, hash2, noise2 } from './reef_geo.js';
import { reefMaterial, domeMaterial, seaTopMaterial, glintMaterial, U, disposeReefMaterials } from './reef_mat.js';

export const DIVE_LAYER2 = 15, RANGE = 46; // כמה רחוק אפשר לשחות מנקודת הכניסה
export const REEF = { x: 676, z: 2045 }, WRECK_AT = { x: 690, z: 2062, h: 0.7 };
const REEFS = [[REEF.x, REEF.z, 40, 1], [762, 1502, 30, 0.85], [648, 1905, 22, 0.7]];
export const reefK = (x, z) => { let k = 0.1; for (const [a, b, r, s] of REEFS) k = Math.max(k, s * Math.exp(-(((x - a) ** 2 + (z - b) ** 2) / (r * r)))); return k; };
const TINTS = ['#ff4f6a', '#ff8a34', '#ffc53a', '#b64fe0', '#4f74f0', '#ff64b4', '#35c7a0', '#f6ead0'].map((h) => new THREE.Color(h)), WHITE = new THREE.Color(1, 1, 1);
const MAX = { rock: 110, brain: 70, branch: 110, table: 46, tubes: 60, fan: 70, anemone: 60, grass: 170, shell: 16, coin: 14 };
const DEEP = 19, N = 72, SPAN = 210; // רשת הקרקעית: N×N תאים, צפופה במרכז

export function createDiveWorld(ctx) {
  const call = (id, fn, ...a) => { const A = ctx.api(id); return A && typeof A[fn] === 'function' ? A[fn](...a) : undefined; };
  const W = { root: new THREE.Group(), ready: false, cx: 0, cz: 0, rocks: [], items: [], wreck: false, low: true }; W.root.name = 'reef-dive'; W.root.visible = false;
  const own = [], M = {}, put = (o, order = 0) => { o.renderOrder = order; o.frustumCulled = false; o.castShadow = o.receiveShadow = false; o.userData.shadow = false; W.root.add(o); return o; };
  const keep = (g) => { own.push(g); return g; }, o3 = new THREE.Object3D(), col = new THREE.Color();
  const inst = (key, geo, max) => { const m = put(new THREE.InstancedMesh(keep(geo), reefMaterial(), max)); m.name = 'reef-' + key; m.count = 0; m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(max * 3).fill(1), 3); M[key] = m; };
  // ---------- הקרקעית ----------
  const raw = (x, z) => -(call('world', 'heightAt', x, z) || 0);
  /** גובה הקרקעית (שלילי): העומק של המפה, עם גבעות של שונית וגלי חול */
  function ground(x, z) { const d = Math.min(DEEP, raw(x, z)), k = reefK(x, z), b = Math.min(1, Math.max(0, d) / 5); return -d + b * (0.35 * (noise2(x * 0.13, z * 0.13) - 0.5) + 0.09 * Math.sin(x * 0.9 + 2 * noise2(x * 0.2, z * 0.2)) + 2.8 * k * Math.max(0, noise2(x * 0.075 + 5, z * 0.075) - 0.42) * 1.6); }
  let bed = null; const step1 = (i) => { const t = (i / N) * 2 - 1; return SPAN / 2 * (0.45 * t + 0.55 * t * t * t); };
  function bedGeo() { const n = (N + 1) ** 2, g = new THREE.BufferGeometry(), I = []; for (const [k, s] of [['position', 3], ['normal', 3], ['color', 3], ['aSway', 1]]) g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(n * s), s)); for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) { const a = i * (N + 1) + j, b = a + 1, c = a + N + 1, d = c + 1; I.push(a, b, c, b, d, c); } g.setIndex(I); return g; }
  function layBed() {
    const P = bed.geometry.attributes.position.array, Q = bed.geometry.attributes.color.array, sa = C('#e2cf9c'), sb = C('#b9a273'), rk = C('#6d7a5a'), R = N + 1;
    for (let i = 0; i <= N; i++) for (let j = 0; j <= N; j++) { const o = (i * R + j) * 3, x = W.cx + step1(i), z = W.cz + step1(j), y = ground(x, z), n = noise2(x * 0.21 + 3, z * 0.21), m = Math.min(1, reefK(x, z) * 1.3) * Math.min(1, Math.max(0, (noise2(x * 0.09 + 40, z * 0.09) - 0.45) * 5)); P[o] = x; P[o + 1] = y; P[o + 2] = z; for (let e = 0; e < 3; e++) Q[o + e] = (sa[e] + (sb[e] - sa[e]) * n) * (1 - m) + rk[e] * m; }
    bed.geometry.computeVertexNormals(); for (const k of ['position', 'normal', 'color']) bed.geometry.attributes[k].needsUpdate = true;
  }
  // ---------- הבנייה, בחלקים ----------
  const steps = [
    ...Object.keys(PROTO).filter((k) => MAX[k]).map((k) => () => inst(k, PROTO[k](), MAX[k])),
    () => { bed = put(new THREE.Mesh(keep(bedGeo()), reefMaterial())); bed.name = 'reef-bed'; },
    () => { M.wreck = put(new THREE.Mesh(keep(wreckGeo()), reefMaterial())); M.wreck.name = 'reef-wreck'; M.wreck.visible = false; },
    ...PARTS.map((p) => () => { const m = put(new THREE.Mesh(keep(p.geo()), reefMaterial())); m.name = 'part-' + p.id; m.visible = false; M['part:' + p.id] = m; }),
    () => { // דגיגי שונית: דגמון קטן אחד בצבעים, חיים ליד האלמוגים
      const G = new Geo(), w = [1, 1, 1], g = new THREE.SphereGeometry(0.5, 8, 6); G.add(g, { s: [0.17, 0.42, 0.72] }, (x, y, z) => (Math.abs(z - 0.12) < 0.09 ? [1.6, 1.6, 1.6] : Math.abs(z + 0.42) < 0.05 && Math.abs(y) < 0.2 ? [0.05, 0.05, 0.05] : w)); for (const s of [1, -1]) { const t = new THREE.BufferGeometry(); t.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0.3, 0, 0.2 * s, 0.56, 0, 0, 0.44], 3)); t.setIndex([0, 1, 2]); t.computeVertexNormals(); G.add(t, {}, [1.2, 1.2, 1.2]); }
      inst('tiny', G.build(), 48);
    },
    () => { M.dome = put(new THREE.Mesh(keep(new THREE.SphereGeometry(140, 24, 16)), domeMaterial()), -5); M.dome.name = 'reef-dome'; const g = keep(new THREE.PlaneGeometry(260, 260, 40, 40)); g.rotateX(Math.PI / 2); M.top = put(new THREE.Mesh(g, seaTopMaterial()), -4); M.top.name = 'reef-top'; },
    () => { M.glint = put(new THREE.InstancedMesh(keep(new THREE.PlaneGeometry(1, 1)), glintMaterial(), 96), 8); M.glint.name = 'reef-glint'; M.glint.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(96 * 3), 3); M.glint.count = 96; },
    () => { M.hemi = new THREE.HemisphereLight(0xbdf4f2, 0x2a6470, 2.4); M.sun = new THREE.DirectionalLight(0xe6fff6, 1.6); W.root.add(M.hemi, M.sun, M.sun.target); W.ready = true; },
  ];
  W.step = () => { const f = steps.shift(); if (f) f(); return steps.length > 0; }; W.M = M; W.left = () => steps.length;
  W.layer = (o) => o.traverse((q) => q.layers.set(DIVE_LAYER2));

  // ---------- הסידור סביב נקודת הצלילה ----------
  const cnt = {}; const reset = (k) => { cnt[k] = 0; };
  function set(k, x, y, z, s, ry, tint, sy = s, tilt = 0) { const m = M[k], i = cnt[k]; if (i >= MAX[k]) return false; cnt[k]++; o3.position.set(x, y, z); o3.rotation.set(tilt, ry, tilt * 0.6, 'YXZ'); o3.scale.set(s, sy, s); o3.updateMatrix(); m.setMatrixAt(i, o3.matrix); m.setColorAt(i, tint || WHITE); return true; }
  /** day — מה שנאסף היום לא מופיע שוב; taken — Set של מזהים; parts — החלקים שכבר בידיים */
  W.place = (x0, z0, { day = 1, taken = new Set(), parts = new Set() } = {}) => {
    W.cx = Math.round(x0 / 2) * 2; W.cz = Math.round(z0 / 2) * 2; W.rocks.length = 0; W.items.length = 0; Object.keys(MAX).forEach(reset); layBed();
    W.wreck = Math.hypot(WRECK_AT.x - W.cx, WRECK_AT.z - W.cz) < 95; M.wreck.visible = W.wreck; const wy = ground(WRECK_AT.x, WRECK_AT.z); if (W.wreck) { M.wreck.position.set(WRECK_AT.x, wy - 0.25, WRECK_AT.z); M.wreck.rotation.set(0.03, WRECK_AT.h, -0.1); }
    const inWreck = (x, z) => W.wreck && Math.hypot(x - WRECK_AT.x, z - WRECK_AT.z) < 9.5, thin = W.low ? 0.72 : 1, S = 3.4, n = Math.ceil(62 / S), I0 = Math.round(W.cx / S), J0 = Math.round(W.cz / S), cells = [];
    for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) { const d = Math.hypot(i, j) * S; if (d < 62) cells.push([d, I0 + i, J0 + j]); } cells.sort((a, b) => a[0] - b[0]);
    for (const [, i, j] of cells) {
      const h = (s) => hash2(i, j, s), x = (i + h(1) * 0.9) * S, z = (j + h(2) * 0.9) * S, k = reefK(x, z), dp = raw(x, z); if (dp < 1.6 || inWreck(x, z)) continue; const y = ground(x, z), p = h(3) / thin;
      if (p < 0.1 + 0.42 * k && dp > 2.4) { // סלע עם אלמוגים עליו וסביבו
        const s = 0.6 + h(4) * (0.7 + 1.3 * k), hs = s * (0.7 + 0.5 * h(5)); if (!set('rock', x, y + hs * 0.1, z, s, h(6) * 6.3, null, hs)) continue; W.rocks.push({ x, y: y + hs * 0.1, z, r: s * 0.95, top: y + hs * 0.86 });
        const m = Math.round((1 + 5 * k) * (0.6 + 0.6 * h(7)));
        for (let q = 0; q < m; q++) { const a = h(20 + q) * 6.283, r = s * (0.25 + 0.95 * h(30 + q)), px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r, on = r < s * 0.8, py = Math.max(ground(px, pz), on ? y + hs * 0.1 + hs * 0.72 * Math.sqrt(Math.max(0, 1 - (r / s) ** 2)) - 0.1 : -99), T = TINTS[Math.floor(h(40 + q) * 8)], w = h(50 + q), g = 0.6 + 0.7 * h(60 + q);
          if (w < 0.3) set('branch', px, py, pz, g * 1.05, h(70 + q) * 6.3, T); else if (w < 0.46) set('brain', px, py, pz, g * 1.0, h(70 + q) * 6.3, T); else if (w < 0.6) set('fan', px, py, pz, g * 1.0, h(70 + q) * 6.3, T); else if (w < 0.74) set('tubes', px, py, pz, g * 0.95, h(70 + q) * 6.3, T); else if (w < 0.86) set('table', px, py, pz, g * 1.05, h(70 + q) * 6.3, T); else set('anemone', px, py, pz, g * 0.9, h(70 + q) * 6.3, T); }
      } else if (p < 0.34 + 0.3 * k) { for (let q = 0; q < 2; q++) { const px = x + (h(80 + q) - 0.5) * 2.4, pz = z + (h(82 + q) - 0.5) * 2.4; set('grass', px, ground(px, pz), pz, 0.8 + 0.8 * h(84 + q), h(86 + q) * 6.3); } }
      // צדפים ומטבעות על החול: מתחלפים כל יום
      const f = hash2(i * 7 + day * 131, j * 5 + day * 17, 3), id = `${i}:${j}`; if (p >= 0.1 + 0.42 * k && f < 0.05 && !taken.has(id) && Math.hypot(x - W.cx, z - W.cz) < RANGE - 2 && dp > 2.2) { const coin = f < 0.018 + (W.wreck ? 0.006 : 0), key = coin ? 'coin' : 'shell'; if (cnt[key] < MAX[key]) { W.items.push({ kind: key, id, x, y, z, i: cnt[key] }); set(key, x, y + 0.02, z, coin ? 1.5 : 1.35, h(9) * 6.3); } }
    }
    // חלקי האונייה: סביב השלד ובשונית שלידו
    PARTS.forEach((p, q) => { const m = M['part:' + p.id]; m.visible = false; if (!W.wreck || parts.has(p.id)) return; const a = WRECK_AT.h + [0.12, 1.6, 2.9, 4.1, 5.2, 0.95][q], r = [4, 6.8, 11.5, 8.2, 13.5, 17][q], at = { x: WRECK_AT.x + Math.sin(a) * r, y: 0, z: WRECK_AT.z - Math.cos(a) * r }; for (let k = 0; k < 4; k++) for (const o of W.rocks) { const e = Math.hypot(at.x - o.x, at.z - o.z) || 0.01, n = o.r + 1; if (e < n) { at.x = o.x + ((at.x - o.x) / e) * n; at.z = o.z + ((at.z - o.z) / e) * n; } } // לא בתוך סלע
      const { x, z } = at, y = ground(x, z) + p.y + (q ? 0 : 0.35); m.visible = true; m.position.set(x, y, z); m.rotation.set(p.tilt[0], a + p.tilt[1], p.tilt[2], 'YXZ'); m.scale.setScalar(1.25); W.items.push({ kind: 'part', id: p.id, name: p.name, x, y, z, i: -1 }); });
    for (const k of Object.keys(MAX)) { M[k].count = cnt[k]; M[k].instanceMatrix.needsUpdate = true; M[k].instanceColor.needsUpdate = true; }
    // דגיגי שונית: ליד הסלעים הצבעוניים
    W.tiny = []; const R = W.rocks.slice(0, 26); for (let i = 0; i < 48 && R.length; i++) { const r = R[(i * 5) % R.length]; W.tiny.push({ r, a: i * 2.4, d: r.r + 0.35 + 0.5 * hash2(i, 3), h: 0.35 + 0.8 * hash2(i, 4), x: r.x, y: r.y + 1, z: r.z, hd: 0, k: 1, s: 0.17 + 0.1 * hash2(i, 5) }); M.tiny.setColorAt(i, col.copy(TINTS[[1, 2, 4, 0, 3, 1][i % 6]])); } M.tiny.count = W.tiny.length; M.tiny.instanceColor.needsUpdate = true;
    U.uDay.value = 1; W.rays = Array.from({ length: 9 }, (_, i) => { const a = i * 2.4, r = 8 + i * 4.2; return { x: W.cx + Math.cos(a) * r, z: W.cz + Math.sin(a) * r, s: i }; });
    W.root.updateMatrixWorld(true);
  };
  W.take = (it) => { W.items.splice(W.items.indexOf(it), 1); if (it.kind === 'part') { M['part:' + it.id].visible = false; return; } o3.position.set(0, -500, 0); o3.scale.setScalar(0.001); o3.updateMatrix(); M[it.kind].setMatrixAt(it.i, o3.matrix); M[it.kind].instanceMatrix.needsUpdate = true; };

  // ---------- גבולות: קרקעית, סלעים, השלד ----------
  const WH = Math.sin(WRECK_AT.h), WC = Math.cos(WRECK_AT.h);
  W.ground = ground;
  W.collide = (p, r) => {
    const dx = p.x - W.cx, dz = p.z - W.cz, d = Math.hypot(dx, dz); if (d > RANGE && !(W.wreck && Math.hypot(p.x - WRECK_AT.x, p.z - WRECK_AT.z) < 26)) { /* סביב האונייה תמיד מותר */ p.x = W.cx + (dx / d) * RANGE; p.z = W.cz + (dz / d) * RANGE; }
    for (const q of W.rocks) { const ax = p.x - q.x, ay = (p.y - q.y) * 1.3, az = p.z - q.z, m = q.r + r, e = ax * ax + ay * ay + az * az; if (e < m * m && e > 1e-6) { const k = m / Math.sqrt(e); p.x = q.x + ax * k; p.y = q.y + (ay * k) / 1.3; p.z = q.z + az * k; } }
    if (W.wreck) { // דופן השלד: שני קירות עקומים ברוחב הצלעות; מלמעלה ומהקצוות נכנסים
      const ax = p.x - WRECK_AT.x, az = p.z - WRECK_AT.z, lz = ax * WH + az * WC, lx = ax * WC - az * WH, t = lz / 17 + 0.5, y0 = ground(WRECK_AT.x, WRECK_AT.z) - 0.25; if (t > 0.04 && t < 0.96) { const w = 2.6 * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(t * 2 - 0.9), 2.6)), 0.6), h = lx < 0 ? 2.5 : 1.3; if (p.y < y0 + h + r) { const s = Math.abs(lx), side = Math.sign(lx) || 1; if (Math.abs(s - w) < r + 0.2) { const to = s < w ? w - r - 0.2 : w + r + 0.2, k = side * Math.max(0, to) - lx; p.x += k * WC; p.z -= k * WH; } } }
    }
    const g = ground(p.x, p.z) + r + 0.12; if (p.y < g) p.y = g; if (p.y > -0.42) p.y = -0.42; return p;
  };

  const tint = new THREE.Color();
  /** me — הצולל; cam — העין; day 0–1 — אור היום */
  W.tick = (dt, t, me, day) => {
    U.uT.value = t % 3600; U.uMe.value.set(me.x, me.y, me.z); U.uDay.value = 0.2 + 0.8 * day; U.uTorch.value = 0.42 + 0.75 * (1 - day); M.dome.position.set(me.x, me.y * 0.5, me.z); M.top.position.set(Math.round(me.x / 6.5) * 6.5, 0.05, Math.round(me.z / 6.5) * 6.5);
    M.hemi.intensity = 0.75 + 1.75 * day; M.sun.intensity = 0.25 + 1.4 * day; M.sun.position.set(me.x + 6, me.y + 20, me.z - 5); M.sun.target.position.set(me.x, me.y, me.z);
    // דגיגים: מרחפים ליד האלמוג, ומתחבאים צמוד אליו כשמתקרבים
    for (let i = 0; i < W.tiny.length; i++) { const f = W.tiny[i], d = Math.hypot(f.x - me.x, f.y - me.y, f.z - me.z), near = d < 2.6; f.k += ((near ? 0.25 : 1) - f.k) * Math.min(1, dt * (near ? 7 : 0.8)); const a = f.a + 0.5 * Math.sin(t * 0.5 + i) + t * 0.1, tx = f.r.x + Math.cos(a) * f.d * (0.75 + 0.25 * f.k), ty = f.r.y + 0.35 + f.h * f.k + 0.1 * Math.sin(t * 1.7 + i * 2), tz = f.r.z + Math.sin(a) * f.d * (0.75 + 0.25 * f.k), px = f.x, pz = f.z; f.x += (tx - f.x) * Math.min(1, dt * (near ? 6 : 1.6)); f.y += (ty - f.y) * Math.min(1, dt * (near ? 6 : 1.6)); f.z += (tz - f.z) * Math.min(1, dt * (near ? 6 : 1.6)); const vx = f.x - px, vz = f.z - pz; if (vx * vx + vz * vz > 1e-6) { const h = Math.atan2(-vx, -vz), e = Math.atan2(Math.sin(h - f.hd), Math.cos(h - f.hd)); f.hd += e * Math.min(1, dt * 5); } o3.position.set(f.x, f.y, f.z); o3.rotation.set(0, f.hd + 0.25 * Math.sin(t * 9 + i * 1.7), 0, 'YXZ'); o3.scale.setScalar(f.s); o3.updateMatrix(); M.tiny.setMatrixAt(i, o3.matrix); } M.tiny.instanceMatrix.needsUpdate = true;
  };
  // נצנוצים (0–39), קרני אור (40–48), בועות (49–95)
  const bub = Array.from({ length: 47 }, () => ({ y: 9, x: 0, z: 0, s: 0 })); let bi = 0;
  W.bubble = (x, y, z, s) => { const b = bub[bi]; bi = (bi + 1) % bub.length; b.x = x; b.y = y; b.z = z; b.s = s; };
  W.sprites = (dt, t, me) => {
    const A = M.glint.instanceColor.array, q = (i, x, y, z, sx, sy, k, seed, a) => { o3.position.set(x, y, z); o3.rotation.set(0, 0, 0); o3.scale.set(sx, sy, 1); o3.updateMatrix(); M.glint.setMatrixAt(i, o3.matrix); A[i * 3] = k; A[i * 3 + 1] = seed; A[i * 3 + 2] = a; };
    let n = 0; for (const it of W.items) { if (n >= 40) break; q(n++, it.x, it.y + 0.22, it.z, it.kind === 'part' ? 1.5 : 0.7, it.kind === 'part' ? 1.5 : 0.7, 0, (n % 9) / 9, 0.85); } while (n < 40) q(n++, 0, -900, 0, 0.001, 0.001, 0, 0, 0);
    for (const r of W.rays) { const y = Math.max(-15, ground(r.x, r.z)); q(n++, r.x, y / 2, r.z, 2.4 + (r.s % 3), -y + 1, 2, r.s / 9, 0.17 * U.uDay.value); }
    for (const b of bub) { if (b.y < -0.05) { b.y += dt * (0.8 + b.s * 5); b.x += Math.sin(t * 5 + b.s * 90) * dt * 0.22; q(n++, b.x, b.y, b.z, b.s, b.s, 1, 0, 0.9); } else q(n++, 0, -900, 0, 0.001, 0.001, 1, 0, 0); }
    M.glint.instanceMatrix.needsUpdate = M.glint.instanceColor.needsUpdate = true;
  };
  W.dispose = () => { call('render', 'remove', W.root); for (const g of own) g.dispose(); for (const o of Object.values(M)) if (o && o.isInstancedMesh) o.dispose(); disposeReefMaterials(); };
  return W;
}
