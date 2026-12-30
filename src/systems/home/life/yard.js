// הגינה והבריכה (r8-homelife), מחוץ לבית השחקן: משקים ערוגה — והפרחים נפתחים; קוטפים מעץ הפרי של העונה — והפירות במטבח;
// ובבתים שיש להם בריכה (מרמה 5) שוחים בה כמה דקות, בחולצה ובמכנסיים ארוכים. הכול ברגל, F ליד הדבר עצמו.
// הציור: רשת אחת (פירות ופרחים) שנראית רק ליד הבית, בחומר של הבית מבחוץ; המשפך, הטיפות והאדווה — רק בזמן הפעולה.
import * as THREE from 'three';
import { createBuilder, K } from '../geom.js';
import { C } from '../house8/parts.js';

const SHOW = 60, DAY = 24;
const FRUIT = { citrus: { name: 'תפוזים', in: ['winter', 'spring'], c: [0xf08a1e, 0xe87a14] }, fig: { name: 'תאנים', in: ['summer', 'autumn'], c: [0x5b2f66, 0x6f8f3a] } };
const SEASON = ['spring', 'summer', 'autumn', 'winter'], SEASON_HE = { spring: 'אביב', summer: 'קיץ', autumn: 'סתיו', winter: 'חורף' };
const hash = (a) => { const s = Math.sin(a * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

/** A: { ctx, call, say, hint, sfx, nowH, clock, pantry, F() } */
export function createYard(A) {
  const { call } = A;
  let L = null, B0 = null, group = null, mat = null, toW = null, Y0 = 0, ground = null, main = null, dirty = true, near = false, seasonNow = '', chk = 0, T = 0, swam = -1e9;
  let S = { n: 0, water: {}, pick: {}, veg: -1e9 }; // שעות משחק: מתי השקו כל ערוגה, מתי קטפו מכל עץ
  let busy = null, key = '', act = false; // act — משימה פעילה: F שייך לה, והגינה מחכה
  // העונה: של מזג האוויר (render.season), ובלעדיה — לפי ימי המשחק, ארבעה ימים לכל עונה
  const season = () => { const q = call('render', 'season'); return q && SEASON.includes(q.id) ? q.id : SEASON[Math.floor((Math.max(1, A.clock().day || 1) - 1) / 4) % 4]; };
  const wet = (i) => A.nowH() - (S.water[i] ?? -1e9) < DAY;
  const ripe = (t) => FRUIT[t.type].in.includes(seasonNow) && A.nowH() - (S.pick[t.i] ?? -1e9) >= DAY;
  const trees = () => (L ? L.trees.map((t, i) => ({ ...t, i })).filter((t) => FRUIT[t.type]) : []);
  const mesh = (fn, name) => { const B = createBuilder(); fn(B); const m = new THREE.Mesh(B.build(), mat); m.name = name; m.castShadow = false; m.receiveShadow = true; m.userData.shadow = false; m.userData.tcShadowSet = true; return m; };
  const kill = (m) => { if (m) { if (m.parent) m.parent.remove(m); m.geometry.dispose(); } };

  function fruitAt(t, k) { const a = k * 2.399 + t.i, r = (1.02 + 0.12 * hash(k + t.i * 9)) * t.s, y = (1.72 + 0.62 * hash(k * 3.1 + t.i)) * t.s; const q = y > 2.35 * t.s ? 0.86 : 1; return [t.x + Math.cos(a) * r * q, ground(t.x, t.z) - 0.05 + y, t.z + Math.sin(a) * r * q]; }
  function rebuild() {
    dirty = false; kill(main); main = null; if (!L) return;
    main = mesh((B) => {
      for (const t of trees()) if (ripe(t)) { const q = FRUIT[t.type]; for (let k = 0; k < 16; k++) { const [x, y, z] = fruitAt(t, k), s = t.type === 'citrus' ? 0.085 : 0.06; B.cyl(s * 0.72, s * 0.7, x, y - s * 0.62, z, q.c[k % 2], K.lacquer, 7, true, s); B.cyl(s, s * 0.7, x, y + s * 0.05, z, q.c[k % 2], K.lacquer, 7, true, s * 0.72); B.box(0.05, 0.012, 0.03, x, y + s * 0.45, z, C.leaf, K.leaf, k); } }
      L.plots.forEach((b, i) => { // הערוגה: מושקית — אדמה כהה ופרחים פתוחים; יבשה — רק ניצנים
        const w = wet(i), y = ground(b.x, b.z) - 0.05; B.at(b.x, y, b.z, b.ry); if (w) B.box(b.w - 0.14, 0.012, b.d - 0.14, 0, 0.236, 0, 0x3a2a1c, K.soil);
        const n = Math.max(3, Math.round(b.w / 0.28)), P = [0xe04a72, 0xf6c93a, 0xfaf6ee, 0xa868d0, 0xf0843c];
        for (let k = 0; k < n; k++) for (const s of [-1, 1]) { const px = -b.w / 2 + 0.2 + (k * (b.w - 0.4)) / (n - 1) + s * 0.05, pz = s * (b.d / 2 - 0.13), hh = (w ? 0.56 : 0.2) + 0.16 * hash(i * 7 + k + s), c = P[(k + i + (s > 0 ? 2 : 0)) % 5]; B.box(0.016, hh, 0.016, px, 0.23 + hh / 2, pz, 0x5a8a3c, K.leaf); if (w) { for (let j = 0; j < 5; j++) { const a = j * 1.2566; B.box(0.1, 0.024, 0.074, px + Math.cos(a) * 0.07, 0.24 + hh, pz + Math.sin(a) * 0.07, c, K.fabric, -a); } B.box(0.06, 0.045, 0.06, px, 0.25 + hh, pz, c === 0xf6c93a ? 0x8a5420 : 0xf2c230, K.fabric); } else B.box(0.032, 0.04, 0.032, px, 0.24 + hh, pz, c, K.fabric, 0.5); }
        B.pop();
      });
      for (const e of L.extras) if (e.tag === 'veg' && A.nowH() - S.veg >= DAY) { const y = ground(e.x, e.z) + 0.2; for (let k = 0; k < 12; k++) { const px = e.x - e.w / 2 + 0.35 + (k % 4) * (e.w - 0.7) / 3, pz = e.z - e.d / 2 + 0.35 + Math.floor(k / 4) * (e.d - 0.7) / 2; B.cyl(0.05, 0.08, px, y + 0.2, pz, k % 3 ? 0xd2402c : 0xe8a02c, K.lacquer, 7, true, 0.04); } }
    }, 'home-yard');
    main.visible = near; group.add(main);
  }

  // ---------- פעולות ----------
  function targets() { // [{ kind, x, z (מקומי), r, label, sub, go }]
    const out = [];
    L.plots.forEach((b, i) => { const rot = Math.abs(b.ry) > 0.1, hw = (rot ? b.d : b.w) / 2, hd = (rot ? b.w : b.d) / 2; out.push({ kind: 'water', i, x: b.x, z: b.z, hw, hd, label: wet(i) ? '' : 'להשקות את הערוגה', go: () => water(b, i) }); });
    for (const t of trees()) if (ripe(t)) out.push({ kind: 'pick', i: t.i, x: t.x, z: t.z, hw: 0.4, hd: 0.4, label: 'לקטוף ' + FRUIT[t.type].name, sub: 'פרי של ' + SEASON_HE[seasonNow], go: () => pick(t) });
    for (const e of L.extras) if (e.tag === 'veg' && A.nowH() - S.veg >= DAY) out.push({ kind: 'veg', x: e.x, z: e.z, hw: e.w / 2, hd: e.d / 2, label: 'לקטוף ירקות מהגינה', go: () => pickVeg(e) });
    if (L.aqua && B0.pool) { const P = L.aqua, m = 1.5; out.push({ kind: 'swim', x: (P.x0 + P.x1) / 2, z: (P.z0 + P.z1) / 2, hw: P.w / 2 + m, hd: P.d / 2 + m, label: 'לשחות בבריכה', go: swim }); }
    return out;
  }
  function nearest(x, z) { let b = null, bd = 1.35; for (const t of targets()) { if (!t.label) continue; const d = Math.hypot(Math.max(0, Math.abs(x - t.x) - t.hw), Math.max(0, Math.abs(z - t.z) - t.hd)); if (d < bd) { bd = d; b = t; } } return b; }
  const lock = (on) => call('player', 'setControlEnabled', !on);
  function faceTo(x, z) { const w = toW(x, z), p = call('player', 'position'); if (!p) return 0; const h = Math.atan2(w.x - p.x, -(w.z - p.z)); call('player', 'guide', { x: p.x, z: p.z, heading: h }); return h; }
  // מבט מהצד על יוסף ועל מה שהוא עושה: הצד שאין בו עץ או קיר
  function side(tx, tz, ty = 1.0, up = 1.75) {
    const p = call('player', 'position'), w = toW(tx, tz), w0 = toW(0, 0); if (!p) return; const dx = w.x - p.x, dz = w.z - p.z, d = Math.hypot(dx, dz) || 1, mx = (p.x + w.x) / 2, mz = (p.z + w.z) / 2;
    const C0 = [[1, 0.15], [-1, 0.15], [0.9, -0.5], [-0.9, -0.5]].map(([a, b]) => [mx - (dz / d) * a * 3.1 + (dx / d) * b * 3.1, mz + (dx / d) * a * 3.1 + (dz / d) * b * 3.1]);
    const bad = ([x, z]) => { const a = x - w0.x, b = z - w0.z; return L.trees.reduce((q, t) => q + (Math.hypot(t.x - a, t.z - b) < 2 * t.s ? 3 : 0), 0) + (B0.tall || []).reduce((q, t) => q + (a > t[0] - 0.4 && a < t[2] + 0.4 && b > t[1] - 0.4 && b < t[3] + 0.4 ? 5 : 0), 0); };
    const c = C0.sort((a, b) => bad(a) - bad(b))[0]; call('player', 'cameraCut', { x: c[0], y: p.y + up, z: c[1], lx: mx, ly: p.y + ty, lz: mz, fov: 48, duration: 60, then: 'back' });
  }
  const unside = () => call('player', 'cameraCut', null);
  const dropMesh = (n, c = 0x8fd0f0) => mesh((B) => { for (let i = 0; i < n; i++) B.box(0.02, 0.05, 0.02, (hash(i) - 0.5) * 0.16, -hash(i + 9) * 0.5, (hash(i + 4) - 0.5) * 0.16, c, K.lacquer); }, 'home-drops');

  function water(b, i) {
    side(b.x, b.z, 0.75); const h = faceTo(b.x, b.z), g = new THREE.Group(); g.name = 'home-can';
    g.add(mesh((B) => { B.cyl(0.095, 0.2, 0, 0.1, 0, 0x3f8f6a, K.metal, 12, true, 0.085); B.rod([0, 0.07, -0.08], [0, 0.2, -0.3], 0.017, 0x3f8f6a, K.metal); B.cyl(0.045, 0.025, 0, 0.205, -0.31, 0xd8dcdf, K.metal, 10, true, 0.03); B.rod([0, 0.2, 0.07], [0, 0.31, 0], 0.011, 0x2f6f52, K.metal); B.rod([0, 0.31, 0], [0, 0.2, -0.07], 0.011, 0x2f6f52, K.metal); }, 'home-can-body'));
    call('player', 'setAction', 'give', { prop: g, dy: -0.06, dz: 0.12 }); const D = [0, 1, 2].map(() => { const m = dropMesh(9); m.visible = false; group.add(m); return m; }); let t = 0, sp = 0;
    return { step(dt) { t += dt; if ((sp -= dt) <= 0 && t > 0.5) { sp = 0.5; A.sfx('splashSmall', 0.14); } if (t < 3.4) return false; S.water[i] = A.nowH(); dirty = true; A.pantry.cheer(1); A.say('הערוגה פורחת', 'home', 2400); A.ctx.emit('home:garden', { act: 'water', i }); return true; },
      frame() { const p = call('player', 'position'); if (!p) return; const x = p.x + Math.sin(h) * 0.83, z = p.z - Math.cos(h) * 0.83, w = toW(0, 0); D.forEach((m, k) => { const q = (t * 1.7 + k / 3) % 1; m.visible = t > 0.5 && t < 3.2; m.position.set(x - w.x + Math.sin(h) * q * 0.12, p.y - Y0 + 1.2 - q * 0.75, z - w.z - Math.cos(h) * q * 0.12); m.rotation.y = k * 2 + h; }); g.rotation.x = -0.35 * Math.min(1, t * 2); },
      stop() { unside(); for (const m of D) kill(m); call('player', 'setAction', null); g.traverse((o) => { if (o.geometry) o.geometry.dispose(); }); } };
  }
  function basket() { const g = new THREE.Group(); g.add(mesh((B) => { B.cyl(0.13, 0.13, 0, 0.065, 0, 0xb97f3e, K.wood, 12, true, 0.17); B.cyl(0.175, 0.02, 0, 0.13, 0, 0x8a5a2a, K.wood, 12, true, 0.175); }, 'home-basket')); return g; }
  function pick(t) {
    side(t.x, t.z, 1.5, 0.95); const h = faceTo(t.x, t.z), q = FRUIT[t.type], g = basket(), all = Array.from({ length: 16 }, (_, k) => fruitAt(t, k)), p = call('player', 'position'), w0 = toW(0, 0), px = p.x - w0.x, pz = p.z - w0.z;
    const order = all.map((a, k) => [Math.hypot(a[0] - px, a[2] - pz), k]).sort((a, b) => a[0] - b[0]).map((a) => a[1]).slice(0, 5); // הקרובים אליו
    const F = order.map((k) => { const m = mesh((B) => { const s = t.type === 'citrus' ? 0.085 : 0.06; B.cyl(s * 0.72, s * 0.7, 0, -s * 0.62, 0, q.c[k % 2], K.lacquer, 8, true, s); B.cyl(s, s * 0.7, 0, s * 0.05, 0, q.c[k % 2], K.lacquer, 8, true, s * 0.72); }, 'home-fruit'); m.position.set(...all[k]); group.add(m); return { m, a: all[k], n: 0 }; });
    call('player', 'setAction', 'carry', { prop: g }); S.pick[t.i] = A.nowH(); dirty = true; let k = 0;
    return { step(dt) { k += dt; if (k < 4.2) return false; A.pantry.add('fruit', 4); A.say(`קטפת ${q.name}. הם מחכים במטבח`, 'home', 2800); A.ctx.emit('home:garden', { act: 'pick', type: t.type }); return true; },
      frame() { const pp = call('player', 'position'), bx = pp.x - w0.x + Math.sin(h) * 0.36, bz = pp.z - w0.z - Math.cos(h) * 0.36, by = pp.y - Y0 + 1.07; F.forEach((f, i) => { const u = Math.max(0, Math.min(1, (k - 0.5 - i * 0.6) / 0.55)); if (u >= 1 && !f.n) { f.n = 1; A.sfx('click', 0.3); } const jx = (hash(i) - 0.5) * 0.16, jz = (hash(i + 5) - 0.5) * 0.16; f.m.position.set(f.a[0] + (bx + jx - f.a[0]) * u, f.a[1] + (by + 0.03 * i * 0.4 - f.a[1]) * u + Math.sin(u * Math.PI) * 0.12, f.a[2] + (bz + jz - f.a[2]) * u); }); },
      stop() { unside(); for (const f of F) kill(f.m); call('player', 'setAction', null); g.traverse((o) => { if (o.geometry) o.geometry.dispose(); }); } };
  }
  function pickVeg(e) { faceTo(e.x, e.z); call('player', 'setAction', 'rummage'); let k = 0; return { step(dt) { k += dt; if (k < 2.6) return false; S.veg = A.nowH(); dirty = true; A.pantry.add('veg', 2); A.say('עגבניות ופלפלים מהגינה, ישר למטבח', 'home', 2600); return true; }, frame() {}, stop() { call('player', 'setAction', null); } }; }

  // ---------- לשחות ----------
  function swim() {
    const P = L.aqua, { dk, yw } = B0.pool, p = call('player', 'position'), w0 = toW(0, 0), sx = p.x - w0.x, sz = p.z - w0.z, sy = p.y - Y0, m = 1.05;
    const cl = (v, a, b) => Math.max(a, Math.min(b, v)), ex = cl(sx, P.x0 + 0.3, P.x1 - 0.3), ez = cl(sz, P.z0 + 0.3, P.z1 - 0.3);
    // הדרך: מסביב למשטח עד המדרגות שבמערב, למעלה, ואל שפת המים. y — גובה הדשא, המדרגות והמשטח
    const M = 1.5, X0 = P.x0 - M, X1 = P.x1 + M, Z0 = P.z0 - M, Z1 = P.z1 + M, zm = (Z0 + Z1) / 2, q = 0.6, wall = Math.max(-1e9, ...(B0.tall || []).filter((r) => r[2] <= X0 && r[1] < zm + 1 && r[3] > zm - 1).map((r) => r[2])), foot = [Math.max(wall + 0.42, X0 - 0.1 - Math.max(0.5, Math.ceil(Math.max(0, dk - ground(X0 - 1.1, zm)) / 0.17) * 0.3)), zm];
    const xw = Math.max(X0 - q, wall + 0.42), NW = [xw, Z0 - q], SW = [xw, Z1 + q], NE = [X1 + q, Z0 - q], SE = [X1 + q, Z1 + q], where = sx < X0 ? 'W' : sx > X1 ? 'E' : sz < (Z0 + Z1) / 2 ? 'N' : 'S';
    const inWall = (a, b) => (B0.tall || []).some((r) => a > r[0] && a < r[2] && b > r[1] && b < r[3]), cost = (R) => { let c = 0; for (let i = 0; i + 1 < R.length; i++) { const l = Math.hypot(R[i + 1][0] - R[i][0], R[i + 1][1] - R[i][1]); c += l; for (let k = 0; k <= 6; k++) if (inWall(R[i][0] + (R[i + 1][0] - R[i][0]) * k / 6, R[i][1] + (R[i + 1][1] - R[i][1]) * k / 6)) c += 20; } return c; };
    const s0 = [sx, sz], R = { W: [[s0, foot]], N: [[s0, [sx, Z0 - q], NW, foot], [s0, NE, SE, SW, foot]], S: [[s0, [sx, Z1 + q], SW, foot], [s0, SE, NE, NW, foot]], E: [[s0, SE, SW, foot], [s0, NE, NW, foot]] }[where].sort((a, b) => cost(a) - cost(b))[0];
    const way = R.map(([a, b]) => [a, b, a === sx && b === sz ? sy : ground(a, b)]).concat([[X0 + 0.25, zm, dk], [P.x0 - 0.25, zm, dk + 0.06]]), len = way.map((_, i) => (i ? Math.hypot(way[i][0] - way[i - 1][0], way[i][1] - way[i - 1][1]) : 0)), total = len.reduce((a, b) => a + b, 0), V = Math.max(1.9, total / 7);
    const side0 = [P.x0, zm, 1, 0], edge = [P.x0 - 0.25, zm], inn = [P.x0 + 1.1, zm];
    const walkAt = (d, back) => { let u = Math.max(0, Math.min(total, back ? total - d : d)), i = 1; while (i < way.length - 1 && u > len[i]) { u -= len[i]; i++; } const A0 = way[i - 1], B1 = way[i], k = len[i] ? Math.min(1, u / len[i]) : 1; o.x = A0[0] + (B1[0] - A0[0]) * k; o.z = A0[1] + (B1[1] - A0[1]) * k; o.y = i < way.length - 2 ? ground(o.x, o.z) : A0[2] + (B1[2] - A0[2]) * k; const h = Math.atan2((B1[0] - A0[0]) * (back ? -1 : 1), -(B1[1] - A0[1]) * (back ? -1 : 1)); o.h += wrap(h - o.h) * 0.16; };
    const o = { x: sx, y: sy, z: sz, h: p.heading || 0, sp: 0 }, cam = { x: 0, y: 0, z: 0, on: false };
    let ph = 'in', t = 0, tot = 0, spl = 0, said = false; const D = dropMesh(16, 0xe4f6fb); D.visible = false; group.add(D);
    call('player', 'swimwear', true); const G = {};
    const put = (act) => { const w = toW(o.x, o.z); G.x = w.x; G.y = Y0 + o.y; G.z = w.z; G.heading = o.h; G.speed = act ? 0 : o.sp; G.run = 0; G.visible = true; G.noShade = act; call('player', 'puppet', G); };
    return {
      step(dt, input) {
        t += dt; const end = () => { ph = 'out'; t = 0; o.fx = o.x; o.fz = o.z; o.fy = o.y; call('player', 'setAction', null); A.sfx('splash', 0.35); };
        if (ph === 'in') { const d = t * V; walkAt(d, false); o.sp = V; if (d >= total) { o.sp = 0; o.h += wrap(Math.atan2(side0[2], -side0[3]) - o.h) * Math.min(1, dt * 9); if (d > total + V * 0.4) { ph = 'jump'; t = 0; call('player', 'setAction', 'swim'); } } put(false); return false; }
        if (ph === 'jump') { const u = Math.min(1, t / 0.75); o.x = edge[0] + (inn[0] - edge[0]) * u; o.z = edge[1] + (inn[1] - edge[1]) * u; o.y = dk + 0.06 + (yw - 1.0 - dk - 0.06) * u * u + Math.sin(u * Math.PI) * 0.32; if (u >= 1) { ph = 'swim'; t = 0; o.sp = 0.8; A.sfx('splashBig', 0.3); spl = 0.7; } put(true); return false; }
        if (ph === 'swim') {
          tot += dt; const f = (input.down('up') ? 1 : 0) - (input.down('down') ? 0.5 : 0), r = (input.down('right') ? 1 : 0) - (input.down('left') ? 1 : 0); o.h += r * 1.7 * dt; o.sp += (0.35 + f * 1.0 - o.sp) * Math.min(1, dt * 2.2);
          let nx = o.x + Math.sin(o.h) * o.sp * dt, nz = o.z - Math.cos(o.h) * o.sp * dt; const ax = cl(nx, P.x0 + m, P.x1 - m), az = cl(nz, P.z0 + m, P.z1 - m);
          if ((ax !== nx || az !== nz) && !r) { const tx = (P.x0 + P.x1) / 2 - o.x, tz = (P.z0 + P.z1) / 2 - o.z; o.h += wrap(Math.atan2(tx, -tz) - o.h) * Math.min(1, dt * 1.5); } // ליד הקיר — פונים לאורך הבריכה
          o.x = ax; o.z = az; o.y = yw - 1.0 + Math.sin(T * 2.1) * 0.025; if ((spl -= dt) < -1.1) { spl = 0.45; A.sfx('splashSmall', 0.1 + 0.1 * Math.max(0, o.sp)); }
          const text = 'חצים — לשחות'; A.hint({ keys: [A.F()], text: 'לצאת מהמים', sub: text, small: true });
          if (!said && tot > 12) { said = true; if (A.nowH() - swam > 5) { swam = A.nowH(); A.pantry.cheer(2); A.say('המים קרירים ונעימים. התרעננת', 'home', 2600); A.ctx.emit('home:swim', {}); } }
          if (t > 0.6 && (input.pressed('action') || input.pressed('use'))) { A.hint(null); end(); }
          put(true); return false;
        }
        // יוצאים: אל השפה, מטפסים, וחוזרים באותה דרך למקום שעמדו בו
        { const u = Math.min(1, t / 1.1); if (u < 1) { o.x = o.fx + (edge[0] - o.fx) * u; o.z = o.fz + (edge[1] - o.fz) * u; o.y = o.fy + (dk + 0.06 - o.fy) * u * u; o.h += wrap(Math.atan2(-side0[2], side0[3]) - o.h) * Math.min(1, dt * 6); o.sp = 0.8; put(false); return false; } const d = (t - 1.1) * V; walkAt(d, true); o.sp = d < total ? V : 0; put(false); return d >= total; }
      },
      frame(dt) {
        D.visible = ph === 'jump' ? false : spl > 0 && ph === 'swim'; if (D.visible) { const u = 1 - spl / 0.7; D.position.set(o.x + Math.sin(o.h) * 0.7, yw + 0.25 + Math.sin(u * Math.PI) * 0.28, o.z - Math.cos(o.h) * 0.7); D.scale.set(1.5 + u * 2.5, 0.7, 1.5 + u * 2.5); }
        // בדרך למים ובחזרה: מעל הבריכה, מהצד הרחוק מהבית; בשחייה — מאחוריו
        const sw = ph === 'swim' || ph === 'jump', pcx = (P.x0 + P.x1) / 2, pcz = (P.z0 + P.z1) / 2, ax = pcx - (L.main.x0 + L.main.x1) / 2, az = pcz - (L.main.z0 + L.main.z1) / 2, al = Math.hypot(ax, az) || 1;
        const tx = sw ? o.x - Math.sin(o.h) * 3 : pcx + (ax / al) * 3.2, tz = sw ? o.z + Math.cos(o.h) * 3 : pcz + (az / al) * 3.2, ty = Math.max(yw, dk) + (sw ? 1.55 : 3.0), k = cam.on ? Math.min(1, dt * 2.6) : 1; cam.on = true; cam.x += (tx - cam.x) * k; cam.z += (tz - cam.z) * k; cam.y += (ty - cam.y) * k;
        const a = toW(cam.x, cam.z), b = toW(o.x + Math.sin(o.h) * 0.5, o.z - Math.cos(o.h) * 0.5); call('render', 'setCameraOverride', { x: a.x, y: Y0 + cam.y, z: a.z, lx: b.x, ly: Y0 + yw + 0.35, lz: b.z, fov: 58 });
      },
      stop() { kill(D); A.hint(null); call('player', 'setAction', null); call('player', 'puppet', null); call('player', 'swimwear', false); call('render', 'setCameraOverride', null); },
    };
  }

  const api = {
    /** הבית נבנה מבחוץ (או עבר רמה): layout, built, הקבוצה והחומר */
    attach(o) { if (busy) api.stop(); kill(main); main = null; L = o.layout; B0 = o.built; group = o.group; mat = o.mat; toW = o.toW; Y0 = o.Y0; ground = o.ground; dirty = true; if (S.n !== L.n) S = { n: L.n, water: {}, pick: {}, veg: -1e9 }; }, // גינה של רמה אחרת — ערוגות ועצים אחרים
    stop() { if (!busy) return; const b = busy; busy = null; b.stop(); lock(false); },
    busy: () => !!busy,
    /** בכל צעד בחוץ. p — השחקן (עולם), foot — ברגל, free — אין הנחיה אחרת ואין משימה שמחזיקה את F */
    step(dt, p, foot, input) {
      if (!L) return false;
      if (busy) { if (call('player', 'mode') !== 'foot') { api.stop(); return false; } if (busy.step(dt, input)) api.stop(); return true; }
      const w0 = toW(0, 0), x = p.x - w0.x, z = p.z - w0.z, d = Math.hypot(x, z), n = d < SHOW;
      if ((chk -= dt) <= 0) { chk = 1; act = !!call('missions', 'active'); const s = season(); if (s !== seasonNow) { seasonNow = s; dirty = true; } if (n) for (const k of ['w', 'f']) { const v = k === 'w' ? L.plots.map((_, i) => (wet(i) ? 1 : 0)).join('') : trees().map((t) => (ripe(t) ? 1 : 0)).join(''); if (api['_' + k] !== v) { api['_' + k] = v; dirty = true; } } }
      if (n !== near) { near = n; if (main) main.visible = n; }
      if (dirty && n) rebuild();
      if (!foot || !n || act || call('player', 'controlEnabled') === false) { if (key) { key = ''; A.hint(null); } return false; }
      const t = nearest(x, z), k = t ? t.kind + (t.i ?? '') : ''; if (k !== key) { key = k; A.hint(t ? { keys: [A.F()], text: t.label, sub: t.sub || '' } : null); }
      if (t && input.pressed('action')) { key = ''; A.hint(null); lock(true); busy = t.go(); return true; }
      return !!t;
    },
    leave() { api.stop(); if (key) { key = ''; A.hint(null); } },
    frame(dt) { T += dt; if (busy) busy.frame(dt); },
    save: () => ({ n: S.n, water: { ...S.water }, pick: { ...S.pick }, veg: S.veg > -1e8 ? S.veg : null }),
    load(s) { const N = (o) => Object.fromEntries(Object.entries(o && typeof o === 'object' ? o : {}).filter(([k, v]) => /^\d+$/.test(k) && Number.isFinite(v)).slice(0, 40)); S = { n: (s && s.n) | 0 || (L ? L.n : 0), water: N(s && s.water), pick: N(s && s.pick), veg: s && Number.isFinite(s.veg) ? s.veg : -1e9 }; dirty = true; },
    info: () => ({ season: seasonNow, busy: !!busy, near, key, targets: L ? targets().map((t) => ({ kind: t.kind, x: t.x + toW(0, 0).x, z: t.z + toW(0, 0).z, hw: t.hw, hd: t.hd, label: t.label })) : [], wet: L ? L.plots.map((_, i) => wet(i)) : [], tris: main ? main.geometry.attributes.position.count / 3 : 0 }),
  };
  return api;
}
