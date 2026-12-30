// הצלילה — מי ששוחה: להקות של המינים מהמשחק (הדגמים של fishing/models), ושישה מפגשים: צב, קרן ים, מדוזות, תמנון, מורנה וכריש רגוע.
// כולם מגיבים: להקה נפתחת סביב הצולל ונסגרת אחריו; מי שעומד בשקט — דגים מתקרבים אליו; התמנון מחליף צבע ובורח; הכריש שומר מרחק.
import * as THREE from 'three';
import { fishGeometry, metres } from '../../fishing/models/fish.js';
import { fishInst, setAnim } from '../../fishing/models/mat.js';
import { SPECIES, IDS } from '../../fishing/models/species.js';
import { ensureCell } from '../../fishing/models/paint.js';
import { animalMesh, put4, ATTRS } from '../../animals/material.js';
import { sharedMaterial } from '../../animals/farm.js';
import { shark, ray, turtle } from './creatures.js';
import { PROTO, hash2 } from './reef_geo.js';
import { jellyMaterial, reefMaterial } from './reef_mat.js';
import { reefK, WRECK_AT } from './world.js';

const TAU = Math.PI * 2, cl = (v, a, b) => (v < a ? a : v > b ? b : v), wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
// [מין, כמה, גובה מעל הקרקעית, רדיוס הסיבוב, מהירות, אורך במ', פריסה]
const REEF_SET = [['FS-SE-01', 34, 4.2, 15, 1.1, 0.3, 2.3], ['FS-SE-03', 9, 1.6, 9, 0.6, 0.44, 1.7], ['FS-SE-11', 11, 1.2, 7, 0.55, 0.36, 1.5], ['FS-SE-09', 8, 0.5, 11, 0.45, 0.32, 1.3], ['FS-SE-02', 14, 5.2, 22, 1.7, 0.42, 2.2], ['FS-SE-05', 2, 0.9, 6, 0.3, 0.85, 1.6], ['FS-SE-14', 3, 1.4, 5, 0.3, 0.3, 1.2], ['FS-SE-07', 4, 5.5, 26, 1.3, 1.15, 1.8], ['FS-SE-04', 4, 2.4, 17, 0.9, 0.7, 1.6]];
const OPEN_SET = [['FS-SE-01', 26, 3.8, 14, 1.1, 0.3, 2.2], ['FS-SE-10', 8, 1.4, 12, 0.7, 0.5, 1.7], ['FS-SE-09', 6, 0.5, 9, 0.45, 0.32, 1.3], ['FS-SE-13', 3, 0.12, 8, 0.15, 0.42, 2.2], ['FS-SE-02', 10, 5, 20, 1.6, 0.42, 2], ['FS-SE-04', 3, 2.2, 15, 0.9, 0.7, 1.5]];
export const FACTS = {
  turtle: { name: 'צב ים', text: 'עולה לנשום כל כמה דקות, ואוכל עשב ים' }, ray: { name: 'קרן ים', text: 'מרחפת מעל החול בעזרת הכנפיים' }, octopus: { name: 'תמנון', text: 'מחליף צבע ברגע ונעלם בין הסלעים' },
  jelly: { name: 'מדוזה', text: 'כמעט כולה מים. מסתכלים ולא נוגעים' }, moray: { name: 'מורנה', text: 'גרה בחור בסלע ומוציאה רק את הראש' }, shark: { name: 'כריש שונית', text: 'שט לו רחוק, ולא מתעניין בצוללים' },
};

export function createActors(ctx, W) {
  const A = { root: new THREE.Group(), list: [], ready: false }, o3 = new THREE.Object3D(), o4 = new THREE.Object3D(), geos = new Map(); A.root.name = 'reef-life';
  const c0 = new THREE.Color('#8a7a62'), c1 = new THREE.Color('#e0563a'), cc = new THREE.Color();
  let schools = [], T = [], jelly = null, octo = null, still = 0, me0 = null, big = {};
  const mesh = (m) => { m.frustumCulled = false; m.castShadow = m.receiveShadow = false; m.userData.shadow = false; A.root.add(m); return m; };
  const steps = [
    ...['FS-SE-01', 'FS-SE-02', 'FS-SE-03', 'FS-SE-04', 'FS-SE-05', 'FS-SE-07', 'FS-SE-09', 'FS-SE-10', 'FS-SE-11', 'FS-SE-12', 'FS-SE-13', 'FS-SE-14'].map((id) => () => { ensureCell(SPECIES[id].k); geos.set(id, fishGeometry(id, 1)); }),
    ...[['turtle', turtle, 2], ['ray', ray, 1], ['shark', shark, 1]].map(([k, f, n]) => () => { const g = f(); big[k] = mesh(animalMesh(g, sharedMaterial(), n, 'reef-' + k)); big[k].userData.at = ATTRS.map((a) => g.attributes[a]); big[k].receiveShadow = false; for (let i = 0; i < n; i++) { put4(g.attributes.iA, i, 0, 0, 0, 0.3 + i * 0.4); put4(g.attributes.iB, i, 0, 0, 0, 0); put4(g.attributes.iC, i, 0, 0, 0, 0); } }),
    () => { jelly = mesh(new THREE.InstancedMesh(PROTO.jelly(), jellyMaterial(), 12)); jelly.name = 'reef-jelly'; jelly.renderOrder = 6; const t = ['#ff9fc4', '#b9a4ff', '#9fe4ff', '#ffd2a1']; for (let i = 0; i < 12; i++) jelly.setColorAt(i, cc.set(t[i % 4])); },
    () => { octo = mesh(new THREE.InstancedMesh(PROTO.octopus(), reefMaterial(), 1)); octo.name = 'reef-octopus'; octo.setColorAt(0, c0); A.ready = true; },
  ];
  A.step = () => { const f = steps.shift(); if (f) f(); return steps.length > 0; };

  // ---------- סידור סביב הנקודה ----------
  /** רשתות הדגים נבנות בכל צלילה מחדש (הגאומטריות נשמרות): החומר של הדיג יכול היה להשתחרר בינתיים */
  A.place = () => {
    A.clear(); const k = reefK(W.cx, W.cz), near = k > 0.25 || W.wreck, set = near ? REEF_SET : OPEN_SET;
    set.forEach(([id, n0, up, R, v, len, spread], s) => {
      const n = W.low ? Math.ceil(n0 * 0.8) : n0, m = mesh(fishInst(geos.get(id), n)), F = []; m.name = 'reef-' + id; m.layers.mask = A.root.layers.mask;
      for (let i = 0; i < n; i++) { const r = hash2(i, s, 7), q = Math.cbrt((i + 0.5) / n) * spread, a = i * 2.4, b = Math.acos(1 - 2 * hash2(i, s, 8)); F.push({ ox: Math.cos(a) * Math.sin(b) * q, oy: Math.cos(b) * q * 0.45, oz: Math.sin(a) * Math.sin(b) * q, r, len: metres(len) * (0.82 + 0.36 * hash2(i, s, 9)), x: 0, y: 0, z: 0, h: 0, p: 0, v: v, ph: r * 6, b: 0, set: false }); }
      schools.push({ id, m, F, up, R, v, a: hash2(s, 3) * TAU, dir: s % 2 ? 1 : -1, s, cx: 0, cy: 0, cz: 0, ox: W.cx + (hash2(s, 5) - 0.5) * 22, oz: W.cz + (hash2(s, 6) - 0.5) * 22 });
    });
    // מורנה: בסדק של סלע קרוב, הראש בחוץ
    const rock = W.rocks.find((r) => r.r > 1.1 && Math.hypot(r.x - W.cx, r.z - W.cz) > 7) || W.rocks[0]; T = [];
    if (rock) { const m = mesh(fishInst(geos.get('FS-SE-12'), 1)); m.name = 'reef-moray'; m.layers.mask = A.root.layers.mask; const a = hash2(rock.x * 9, rock.z * 9) * TAU; T.push({ kind: 'moray', m, x: rock.x + Math.cos(a) * rock.r * 1.12, y: rock.y + rock.r * 0.2, z: rock.z + Math.sin(a) * rock.r * 1.12, h: Math.atan2(Math.cos(a), -Math.sin(a)), out: 0.4, ph: 0 }); }
    const deep = -W.ground(W.cx, W.cz);
    [0, 1].forEach((i) => T.push({ kind: 'turtle', i, m: big.turtle, x: W.cx + (i ? -12 : 9), y: -2.5, z: W.cz + (i ? 9 : -12), h: i * 2, a: i * 3, ph: i, p: 0 }));
    T.push({ kind: 'ray', i: 0, m: big.ray, x: W.cx - 14, z: W.cz - 10, y: W.ground(W.cx - 14, W.cz - 10) + 0.7, h: 1, a: 0, ph: 0, p: 0, run: 0 });
    big.shark.visible = deep > 5; if (deep > 5) T.push({ kind: 'shark', i: 0, m: big.shark, a: 1, x: W.cx + 30, y: -deep * 0.55, z: W.cz, h: 0, p: 0, far: 34 });
    A.jell = Array.from({ length: 12 }, (_, i) => { const a = i * 2.4 + 1, r = 7 + i * 2.7, x = W.cx + Math.cos(a) * r, z = W.cz + Math.sin(a) * r; return { x, z, y: Math.max(W.ground(x, z) + 1.6, -deep * (0.18 + 0.4 * hash2(i, 2))), ph: i, s: 0.7 + 0.6 * hash2(i, 4), ok: W.ground(x, z) < -2.6 }; });
    const dens = W.rocks.filter((r) => r.r > 0.7).slice(0, 30); A.dens = dens; if (dens.length) { const d = dens[Math.floor(dens.length * 0.35)]; T.push({ kind: 'octopus', i: 0, m: octo, x: d.x, y: d.top + 0.06, z: d.z, h: 0, k: 0, jet: 0, to: null }); } octo.visible = dens.length > 0;
    if (W.wreck) { const q = schools.find((s) => s.id === 'FS-SE-01'); q.ox = WRECK_AT.x; q.oz = WRECK_AT.z; q.R = 7; q.up = 3.4; } // להקת הסרדינים מקיפה את האונייה
  };
  A.clear = () => { for (const s of schools) { s.m.removeFromParent(); s.m.dispose(); } for (const t of T) if (t.kind === 'moray') { t.m.removeFromParent(); t.m.dispose(); } schools = []; T = []; };

  function putBig(t, bob = 0) { o4.position.set(t.x, t.y + bob, t.z); o4.rotation.set(-(t.p || 0), Math.PI - t.h, t.roll || 0, 'YXZ'); o4.scale.setScalar(t.sc || 1); o4.updateMatrix(); t.m.setMatrixAt(t.i, o4.matrix); t.m.instanceMatrix.needsUpdate = true; t.m.count = Math.max(t.m.count, t.i + 1); }
  const steer = (t, h, k, dt) => { const e = cl(wrap(h - t.h), -1, 1) * k; t.h = wrap(t.h + e * dt); t.roll = (t.roll || 0) + (cl(e * 0.8, -0.5, 0.5) - (t.roll || 0)) * Math.min(1, dt * 2); };
  /** מפגש קרוב: seen(kind) נקרא פעם אחת לכל מין בכל צלילה */
  A.tick = (dt, t, me, seen, bubble) => {
    const mat = sharedMaterial(); mat.userData.time.value = t % 1000; if (mat.userData.glow) mat.userData.glow.value = 0;
    const mv = me0 ? Math.hypot(me.x - me0.x, me.y - me0.y, me.z - me0.z) / Math.max(dt, 1e-3) : 9; me0 = { x: me.x, y: me.y, z: me.z }; still = mv < 0.35 ? still + dt : Math.max(0, still - dt * 3);
    for (const s of schools) {
      const eel = s.id === 'FS-SE-13'; s.a += (s.v / s.R) * s.dir * dt; const w = s.a + 0.4 * Math.sin(s.a * 0.6 + s.s); let cx = s.ox + Math.sin(w) * s.R, cz = s.oz + Math.cos(w * 0.9) * s.R; const gy = W.ground(cx, cz), cy = Math.min(-0.9, gy + s.up + 0.5 * Math.sin(t * 0.2 + s.s));
      if (still > 3.5 && s.up < 5 && Math.hypot(cx - me.x, cz - me.z) < 13) { const k = Math.min(0.8, (still - 3.5) * 0.25); cx += (me.x - cx) * k; cz += (me.z - cz) * k; } // עומדים בשקט — באים להציץ
      if (!s.cx) { s.cx = cx; s.cy = cy; s.cz = cz; } const e = Math.min(1, dt * 1.2); s.cx += (cx - s.cx) * e; s.cy += (cy - s.cy) * e; s.cz += (cz - s.cz) * e;
      for (let i = 0; i < s.F.length; i++) {
        const f = s.F[i], q = t * (0.3 + 0.25 * f.r) + f.r * 20; let tx = s.cx + f.ox * (1 + 0.25 * Math.sin(q)), ty = s.cy + f.oy + 0.15 * Math.sin(q * 1.7), tz = s.cz + f.oz * (1 + 0.25 * Math.cos(q * 0.8)), sp = 1;
        const dx = f.x - me.x, dy = f.y - me.y, dz = f.z - me.z, d = Math.hypot(dx, dy, dz), keep = still > 3.5 ? 1.15 : 2.5; if (f.set && d < keep) { const k = ((keep - d) / keep) * 5; tx = f.x + (dx / (d || 1)) * k; ty = f.y + (dy / (d || 1)) * k * 0.5; tz = f.z + (dz / (d || 1)) * k; sp = 3.2; }
        if (!f.set) { f.x = tx; f.y = ty; f.z = tz; f.set = true; f.h = s.a; }
        const ax = tx - f.x, ay = ty - f.y, az = tz - f.z, L = Math.hypot(ax, az), th = L > 0.06 ? Math.atan2(ax, -az) : f.h, er = wrap(th - f.h), turn = cl(er * 3.4 * sp, -5, 5); f.h = wrap(f.h + turn * dt); f.b += (cl(turn * 0.35, -1, 1) - f.b) * Math.min(1, dt * 7);
        const v = Math.min(s.v * 1.7 * sp, (eel ? 0.05 : 0.18) + L * 1.3) * (Math.abs(er) > 1.3 ? 0.4 : 1); f.v += (v - f.v) * Math.min(1, dt * (sp > 1 ? 8 : 2.6)); f.x += Math.sin(f.h) * f.v * dt; f.z -= Math.cos(f.h) * f.v * dt; const vy = cl(ay * 1.4, -1.2, 1.2); f.y += vy * dt; const g = W.ground(f.x, f.z) + (eel ? 0.06 : 0.22); if (f.y < g) f.y = g; if (f.y > -0.35) f.y = -0.35;
        const small = cl(Math.pow(0.45 / f.len, 0.45), 0.55, 1.6); f.ph += dt * (2.2 + 8 * f.v) * small; if (f.ph > 6283) f.ph -= 6283.185; f.p += (cl(Math.atan2(vy, Math.max(0.4, f.v)), -0.6, 0.6) - f.p) * Math.min(1, dt * 4);
        o3.position.set(f.x, f.y, f.z); o3.rotation.set(f.p, -f.h, -f.b * 0.3, 'YXZ'); o3.scale.setScalar(f.len); o3.updateMatrix(); s.m.setMatrixAt(i, o3.matrix); setAnim(s.m, i, f.ph, 0.3 + 0.35 * Math.min(1.6, f.v), f.b);
      }
      s.m.instanceMatrix.needsUpdate = true;
    }
    for (const c of T) {
      const dx = me.x - c.x, dy = me.y - c.y, dz = me.z - c.z, d = Math.hypot(dx, dy, dz);
      if (c.kind === 'moray') { c.ph += dt * 3; c.out += ((d < 2.2 ? 0.1 : d < 7 ? 0.55 : 0.4) - c.out) * Math.min(1, dt * (d < 2.2 ? 6 : 1)); const L = 1.25, k = (c.out - 0.5) * L; o3.position.set(c.x + Math.sin(c.h) * k, c.y + 0.03 * Math.sin(t * 1.3), c.z - Math.cos(c.h) * k); o3.rotation.set(0.12, -c.h + 0.16 * Math.sin(t * 0.7), 0, 'YXZ'); o3.scale.setScalar(L); o3.updateMatrix(); c.m.setMatrixAt(0, o3.matrix); c.m.instanceMatrix.needsUpdate = true; setAnim(c.m, 0, c.ph, 0.35, 0.3 * Math.sin(t * 0.6)); if (d < 5.5) seen('moray'); } else if (c.kind === 'turtle') {
        const at = c.m.userData.at; c.a += dt * 0.05; const cyc = (t * 0.018 + c.i * 0.5) % 1, up = Math.exp(-(((cyc - 0.5) / 0.09) ** 2)), R = 13 + 5 * Math.sin(c.a * 2), tx = W.cx + Math.sin(c.a * (c.i ? -1 : 1) + c.i * 2.6) * R, tz = W.cz + Math.cos(c.a * (c.i ? -1 : 1) + c.i * 2.6) * R; let h = Math.atan2(tx - c.x, -(tz - c.z)); if (d < 2.4) h = Math.atan2(-dx, dz); steer(c, h, 0.7, dt);
        const v = d < 2.4 ? 1.5 : 0.75; c.x += Math.sin(c.h) * v * dt; c.z -= Math.cos(c.h) * v * dt; const g = W.ground(c.x, c.z) + 0.9, want = Math.max(g, (g * 0.55) * (1 - up) - 0.25 * up), vy = cl((want - c.y) * 0.5, -0.5, 0.5); c.y += vy * dt; c.p = (c.p || 0) + (cl(vy * 0.9, -0.5, 0.5) - (c.p || 0)) * Math.min(1, dt * 2); c.ph += dt * (1.7 + v * 1.4);
        put4(at[0], c.i, c.ph, 0.62, 1, 0.3); put4(at[1], c.i, 0, 0, 0, 0.05); at[0].needsUpdate = at[1].needsUpdate = true; putBig(c); if (up > 0.98 && Math.random() < dt * 2) bubble(c.x, c.y, c.z, 0.06); if (d < 7) seen('turtle');
      } else if (c.kind === 'ray') {
        const at = c.m.userData.at; c.a += dt * 0.09; c.run = Math.max(0, c.run - dt); if (d < 3.2) c.run = 2.5; const tx = W.cx + Math.sin(c.a) * 21, tz = W.cz + Math.cos(c.a * 1.3) * 19, h = c.run > 0 ? Math.atan2(-dx, dz) : Math.atan2(tx - c.x, -(tz - c.z)); steer(c, h, c.run > 0 ? 1.8 : 0.5, dt); const v = c.run > 0 ? 2.6 : 0.95; c.v = (c.v || 0.9) + (v - (c.v || 0.9)) * Math.min(1, dt * 2); c.x += Math.sin(c.h) * c.v * dt; c.z -= Math.cos(c.h) * c.v * dt; const g = Math.min(-0.8, W.ground(c.x, c.z) + 0.75 + (c.run > 0 ? 1 : 0)), y0 = c.y; c.y += (g - c.y) * Math.min(1, dt * 0.9); c.p = cl((c.y - y0) / Math.max(dt, 1e-3) * 0.4, -0.4, 0.4);
        c.ph += dt * (1.8 + c.v * 1.5); put4(at[0], 0, c.ph, 0.2, 0, 0.6); put4(at[1], 0, 0, 0, 0.28, 0); at[0].needsUpdate = at[1].needsUpdate = true; putBig(c); if (d < 7.5) seen('ray');
      } else if (c.kind === 'shark') { // מסלול גדול סביב הצולל; לא מתקרב לעולם מתחת ל-15 מ'
        const at = c.m.userData.at; c.a += dt * 0.036; const R = 27 + 6 * Math.sin(c.a * 2.3), tx = me.x + Math.sin(c.a) * R, tz = me.z + Math.cos(c.a) * R; const h = d < 16 ? Math.atan2(-dx, dz) : Math.atan2(tx - c.x, -(tz - c.z)); steer(c, h, 0.45, dt); const v = 1.35; c.x += Math.sin(c.h) * v * dt; c.z -= Math.cos(c.h) * v * dt;
        const ex = c.x - me.x, ez = c.z - me.z, e = Math.hypot(ex, ez) || 1; if (e < 15) { c.x = me.x + (ex / e) * 15; c.z = me.z + (ez / e) * 15; } const g = Math.min(-1.6, Math.max(W.ground(c.x, c.z) + 1.4, me.y - 1)); c.y += (g - c.y) * Math.min(1, dt * 0.35); put4(at[1], 0, 0, 0, 0.36, 0); at[1].needsUpdate = true; c.sc = 1.12; putBig(c); if (d < 24) seen('shark');
      } else if (c.kind === 'octopus') {
        if (d < 3.4 && !c.to && c.k > 0.7) { const L = A.dens.filter((r) => Math.hypot(r.x - me.x, r.z - me.z) > 6 && Math.hypot(r.x - c.x, r.z - c.z) > 4 && Math.hypot(r.x - c.x, r.z - c.z) < 18); const r = L[Math.floor(hash2(c.x * 10, c.z * 10) * L.length)]; if (r) { c.to = { x: r.x, y: r.top + 0.06, z: r.z }; for (let i = 0; i < 6; i++) bubble(c.x + (i % 3) * 0.1, c.y + 0.2, c.z + i * 0.05, 0.05 + i * 0.012); } }
        c.k += ((d < 5 || c.to ? 1 : 0) - c.k) * Math.min(1, dt * 2.6); let st = 1;
        if (c.to) { const ax = c.to.x - c.x, ay = c.to.y + (Math.hypot(ax, c.to.z - c.z) > 1.5 ? 0.9 : 0) - c.y, az = c.to.z - c.z, L = Math.hypot(ax, ay, az), pulse = 0.55 + 0.45 * Math.sin(t * 6); c.jet = 1; const v = Math.min(3.4, 0.6 + L) * pulse; if (L < 0.25) { c.to = null; c.jet = 0; } else { c.x += (ax / L) * v * dt; c.y += (ay / L) * v * dt; c.z += (az / L) * v * dt; c.h = Math.atan2(-ax, az); } st = 1.35 + 0.2 * pulse; }
        o3.position.set(c.x, c.y - 0.06, c.z); o3.rotation.set(c.to ? -0.8 : 0.05 * Math.sin(t), Math.PI - c.h, 0, 'YXZ'); const b = 1.2 * (1 + 0.03 * Math.sin(t * 1.8)); o3.scale.set(b / Math.sqrt(st), b, b * st); o3.updateMatrix(); octo.setMatrixAt(0, o3.matrix); octo.instanceMatrix.needsUpdate = true; octo.setColorAt(0, cc.copy(c0).lerp(c1, c.k)); octo.instanceColor.needsUpdate = true; if (d < 5) seen('octopus');
      }
    }
    for (let i = 0; i < 12; i++) { const j = A.jell[i], y = j.y + 0.5 * Math.sin(t * 0.25 + i), d = Math.hypot(j.x - me.x, y - me.y, j.z - me.z); if (d < 1.1) { j.x += ((j.x - me.x) / (d || 1)) * dt * 1.4; j.z += ((j.z - me.z) / (d || 1)) * dt * 1.4; } o3.position.set(j.x + 0.8 * Math.sin(t * 0.11 + i), y + 0.12 * Math.sin(t * 2.1 + j.x * 1.7 + j.z), j.z); o3.rotation.set(0.16 * Math.sin(t * 0.4 + i), i, 0.14 * Math.cos(t * 0.33 + i)); o3.scale.setScalar(j.ok ? j.s : 0.0001); o3.updateMatrix(); jelly.setMatrixAt(i, o3.matrix); if (j.ok && d < 4.5) seen('jelly'); } jelly.instanceMatrix.needsUpdate = true;
  };
  A.list = () => ({ fish: schools.map((s) => [s.id, s.F.length]), near: (p, r) => schools.reduce((n, s) => n + s.F.filter((f) => Math.hypot(f.x - p.x, f.y - p.y, f.z - p.z) < r).length, 0), big: T.map((c) => ({ kind: c.kind, x: c.x, y: c.y, z: c.z })) });
  A.dispose = () => { A.clear(); for (const g of geos.values()) g.dispose(); for (const m of [...Object.values(big), jelly, octo]) if (m) { m.geometry.dispose(); m.dispose(); } A.root.removeFromParent(); };
  return A;
}
