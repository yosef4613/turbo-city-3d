// m40 "הגשר הצף" (פרק 8, מכונה 136): ארבע דוברות שדוחפים בחרטום של סירה, ומכתב סגור בבית עם דלת כחולה.
//   m40_meet — נחום על הגדה, והסירה · m40_push — דוברה אחרי דוברה; בשלישית החבל משתחרר, ויוני מפליג
//   m40_pier — גדעון עובר ראשון את הגשר, ומתיישב ליד ר׳ שמעון · m40_letter — F מחזיקים, והתריס נפתח
// בלי כישלון: דוברה שנתקעה בחוף נסחפת חזרה לאמצע; ומי שמתקשה — הזרם עוזר לו קצת יותר בכל דקה.
import * as THREE from 'three';
import { clamp, dist, headingOf } from './ch56_kit.js';
import { groundY } from '../jobs/fx.js';
import { batch, board, words } from './ch6_deed.js';
import { makeProp, registerProp } from './props.js';
import { logAction } from './real.js';
import { tools, lerp, smooth, seen } from './st7_kit.js';
import { BRIDGE, WATER, PIER, FOUNDER, VILLAGE, edge8 } from '../../../shared/north8.js';
import { N8, hold, sim, loc, bridge, pontoon, clearCars, noCard } from './st8_world.js';

const world = (k) => { let W = N8.get(); if (W && !W.held) W = hold(k); if (W && !N8.ready()) sim(0); return N8.ready() ? W : null; };
const day = (E, h) => { const t = E.tod(); if (t < h - 2.5 || t > h + 3) { try { E.api('core').setTime(h); } catch { /* */ } } };
const PN = 4, PL = (BRIDGE.z0 - BRIDGE.z1) / PN, HW = 2.9, Y = WATER.y, wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const SLOT = [0, 1, 2, 3].map((i) => ({ x: BRIDGE.x, z: BRIDGE.z0 - (i + 0.5) * PL }));
// איפה כל דוברה מחכה, ומאיזה צד דוחפים (side: 1 — ממערב למזרח)
const FROM = [{ x: 1317, z: -819.5, a: 0.1, side: 1 }, { x: 1372, z: -824, a: -0.12, side: -1 }, { x: 1313, z: -837, a: 0.1, side: 1 }, { x: 1375, z: -842, a: -0.08, side: -1 }];
const SHORE = { x: 1337, z: -798.5, h: 0.2 }, BOAT0 = { x: 1326, z: -810.5, h: -1.2 }, ROLE = 'north_boat', TYPE = 'boat_r380', HL = 1.9;
const NAHUM = { x: 1334.4, z: -800.2, h: 2.2 };

registerProp('notebook8', () => { const B = batch(); B.box('#5b3a22', 0.2, 0.035, 0.27, 0, 0.02, 0); B.box('#efe3c4', 0.185, 0.026, 0.255, 0.006, 0.02, 0); B.box('#c9a44a', 0.205, 0.038, 0.02, 0, 0.02, 0.08); const m = B.mesh({ r: 0.8 }), g = new THREE.Group(); g.add(m); return { group: g, size: [0.2, 0.04, 0.27], height: 0.04, dispose() { for (const o of m.userData.own) o.dispose(); } }; });
registerProp('letter8', () => { const B = batch(); B.box('#efe3c4', 0.3, 0.012, 0.2, 0, 0.01, 0); B.cyl('#9c1f1f', 0.06, 0.014, 0.06, 0, 0.02, 0.0); B.box('#d9c79a', 0.29, 0.004, 0.012, 0, 0.018, 0.03); const m = B.mesh({ r: 0.7 }), g = new THREE.Group(); g.add(m); return { group: g, size: [0.3, 0.02, 0.2], height: 0.02, dispose() { for (const o of m.userData.own) o.dispose(); } }; });

// ---------- הסירה: נהיגה משלה (setRig), כי האגם גבוה מהים ורדוד ----------
function boatOf(k, at) {
  const { M, V } = k; let vid = M.vehicles[ROLE]; if (!vid || !V.get(vid)) { vid = V.spawn(TYPE, { x: at.x, z: at.z, heading: at.h }, { driver: 'none', color: '#f3f1ea' }); if (!vid) return null; M.vehicles[ROLE] = vid; }
  return vid;
}
function rig(k, vid, at, S) { // S: { bodies, u, w } — מהירות קדימה ומהירות סיבוב
  const q = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), e = new THREE.Euler(0, 0, 0, 'YXZ'); let t = 0; S.x = at.x; S.z = at.z; S.h = at.h; S.u = 0; S.w = 0; S.sx = 0; S.sz = 0; void UP;
  k.V.setRig(vid, { step(v, dt) {
    t += dt; const c = v.controls || {}, th = v.driver === 'player' && !S.stop ? (c.throttle || 0) - (c.brake || 0) : 0, st = v.driver === 'player' && !S.stop ? c.steer || 0 : 0, boost = c.boost ? 1.25 : 1;
    const top = th > 0 ? 5.6 * boost : 2.4; S.u += (th * 3.4 - S.u * (3.4 / top)) * dt; if (Math.abs(th) < 0.05) S.u *= Math.exp(-0.5 * dt); const wr = st * (0.55 + Math.min(0.75, Math.abs(S.u) * 0.22)) * (S.u < -0.4 ? -1 : 1); S.w += (wr - S.w) * Math.min(1, dt * 3.4); S.h = wrap(S.h + S.w * dt);
    S.sx *= Math.exp(-2.2 * dt); S.sz *= Math.exp(-2.2 * dt); const fx = Math.sin(S.h), fz = -Math.cos(S.h); let vx = fx * S.u + S.sx, vz = fz * S.u + S.sz; S.x += vx * dt; S.z += vz * dt;
    // החוף: לא עולים על היבשה
    const d = edge8(S.x, S.z); if (d > -2.0) { const g = 0.6, nx = (edge8(S.x + g, S.z) - edge8(S.x - g, S.z)) / (2 * g), nz = (edge8(S.x, S.z + g) - edge8(S.x, S.z - g)) / (2 * g), l = Math.hypot(nx, nz) || 1, p = d + 2.0; S.x -= (nx / l) * p; S.z -= (nz / l) * p; S.u *= Math.exp(-3 * dt); }
    if (S.push) S.push(dt);
    v.p.set(S.x, Y + 0.02 + Math.sin(t * 1.3) * 0.03, S.z); e.set(clamp(S.u * 0.022, -0.05, 0.12) + Math.sin(t * 1.1) * 0.012, -S.h, -S.w * 0.09 + Math.sin(t * 0.9) * 0.014); q.setFromEuler(e); v.q.copy(q); v.heading = S.h; v.speed = S.u; v.vel.set(vx, 0, vz); v.w.set(0, -S.w, 0); v.air = false; v.onGround = true; v.inWater = false; v.sleep = false;
  } }); k.onDispose(() => { if (k.V.get(vid)) k.V.setRig(vid, null); });
}
const sit = (k, id, vid, seat = 'passenger') => { if (!k.N) return; const p = k.E.pos(), s = k.V.seat(vid, seat) || { x: 0.35, y: 0.5, z: 0.7 }; if (!k.get(id)) k.npc(id, { x: p.x, z: p.z, h: 0 }, { keep: true }); k.N.follow(id, () => ({ vid, lx: s.x, ly: s.y, lz: s.z, lh: 0 })); };

function meetStage(k) {
  const { E, s, st } = k, T = tools(k); let mode = 'go', built = false; const HERE = { ...loc(NAHUM, -0.5, 2.1), h: NAHUM.h + Math.PI };
  return {
    reopen: true, tick(dt) {
      const W = world(k), p = E.pos(), d = dist(p, SHORE); if (W) sim(dt); if (W && !built) { built = true; day(E, 10.5); FROM.forEach((f, i) => { const g = pontoon(i); g.position.set(f.x, Y + 0.78, f.z); g.rotation.y = -f.a; k.add(g); k.onDispose(() => g.userData.dispose()); }); boatOf(k, BOAT0); const vid = k.M.vehicles[ROLE]; if (vid) rig(k, vid, BOAT0, {}); k.npc('nahum', NAHUM, { keep: true }); k.npc('yoni', { x: 1338.2, z: -801.0, h: 3.9 }, { keep: true }); k.npc('shabtai', { x: 1331.6, z: -798.6, h: 1.6 }, { keep: true }); }
      if (mode === 'go') { st.req = p.vid && d < 22 && p.kmh < 30 ? { foot: true } : null; if (!built || p.vid || dist(p, HERE) > 7 || k.busy()) return 'hold'; st.req = undefined; clearCars(k, SHORE, 9, { x: 1352, z: -789, h: -0.9 }); T.stand(HERE); mode = 'talk'; const y = groundY(E, HERE.x, HERE.z), a = loc(NAHUM, 4.6, 5.2), b = loc(NAHUM, 0, 0.6); k.dialogue(s.lines, { wide: { x: a.x, y: y + 2.1, z: a.z, lx: b.x, ly: y + 1.05, lz: b.z, fov: 48 }, then: () => { mode = 'done'; } }); }
      return mode === 'done' ? 'done' : 'hold';
    },
    target: () => (mode === 'go' ? { x: HERE.x, z: HERE.z, radius: E.pos().vid ? 16 : 4, label: 'נחום, על הגדה' } : null), objective: () => (mode === 'go' ? 'סע אל הגשר השבור, אל נחום' : 'מים מתוקים'), exit() { st.req = undefined; }, debug: () => ({ mode, here: HERE }),
  };
}

// ---------- דוחפים ----------
function pushStage(k) {
  const { E, st, V } = k, T = tools(k), D = st.stgData; let W = null, vid = null, n = D ? D.n | 0 : 0, mode = 'go', t = 0, on = 0, snap = null, runaway = D ? !!D.run : false, drift = 0, off = 0, ghost = null, hit = 0, stuck = 0, hint = '';
  const S = {}, P = [];
  function begin() {
    day(E, 10.8); FROM.forEach((f, i) => { const g = pontoon(i), b = { i, g, x: f.x, z: f.z, a: f.a, vx: 0, vz: 0, w: 0, done: i < n, side: f.side, t: i }; if (b.done) { b.x = SLOT[i].x; b.z = SLOT[i].z; b.a = 0; } k.add(g); k.onDispose(() => g.userData.dispose()); P.push(b); });
    const f = FROM[n], at = { x: f.x - f.side * 12, z: f.z, h: f.side * Math.PI / 2 }; vid = boatOf(k, at); if (!vid) return; rig(k, vid, at, S); S.push = push;
    const gm = new THREE.MeshBasicMaterial({ color: 0x7dff9f, transparent: true, opacity: 0.3, depthWrite: false }); ghost = new THREE.Mesh(new THREE.BoxGeometry(HW * 2, 0.5, PL - 0.2), gm); ghost.userData.free = true; k.add(ghost);
    T.blink(() => { if (E.pos().vid) k.P.exit(true); k.P.enter(vid, true); sit(k, 'nahum', vid); place(); mode = 'push'; st.phase = 'n' + n; k.dirty(); if (!D) T.say('start'); }, 250); mode = 'in'; draw(0);
  }
  // יוני: על הגדה, ואחרי כל דוברה שננעלת — עליה. כשהשלישית בורחת, הוא מפליג איתה
  function place() { const N = k.N; if (!N) return; if (!k.get('yoni')) k.npc('yoni', { x: 1338.2, z: -801.0, h: 0 }, { keep: true }); if (!k.get('shabtai')) k.npc('shabtai', { x: 1331.6, z: -798.6, h: 0.4 }, { keep: true }); const b = off ? P[2] : n > 0 ? P[Math.min(3, n - 1)] : null; if (!b) { N.follow('yoni', null); return; } N.follow('yoni', () => { const c = Math.cos(b.a), s = Math.sin(b.a), r = b.i === 3 ? 0.4 : -0.6, f = off ? 0 : PL * 0.28, h = off ? headingOf(S.x - b.x, S.z - b.z) : headingOf(P[Math.min(3, n)].x - b.x, P[Math.min(3, n)].z - b.z); return { x: b.x + c * r + s * f, z: b.z + s * r - c * f, y: b.g.position.y + 0.21, heading: h, state: 'stand' }; }); }
  function draw(dt) { for (const b of P) { b.t += dt; const m = b.done ? 1 : 0; b.g.position.set(b.x, Y + 0.78 + Math.sin(b.t * 1.2) * 0.03 - (b.dip || 0) * m, b.z); b.g.rotation.set(Math.sin(b.t) * 0.006, -b.a, Math.sin(b.t * 0.9) * 0.008 + clamp(b.w * 0.05, -0.03, 0.03)); } if (ghost && P[n]) { ghost.visible = mode === 'push' && !P[n].done; ghost.position.set(SLOT[n].x, Y + 0.95, SLOT[n].z); ghost.material.opacity = 0.2 + 0.14 * Math.sin(t * 4); } }
  // הסירה מול דוברה: שלושה עיגולים לאורך הסירה, מול מלבן. הדוברה כבדה פי ארבעה
  function push(dt) {
    on = Math.max(0, on - dt); const fx = Math.sin(S.h), fz = -Math.cos(S.h);
    for (const b of P) for (const [f, r] of [[HL - 0.62, 0.62], [0, 0.85], [-HL + 0.7, 0.7]]) {
      const cx = S.x + fx * f, cz = S.z + fz * f, c = Math.cos(b.a), s = Math.sin(b.a), dx = cx - b.x, dz = cz - b.z, lx = dx * c + dz * s, lz = -dx * s + dz * c, hx = HW, hz = PL / 2, qx = clamp(lx, -hx, hx), qz = clamp(lz, -hz, hz); let nx = lx - qx, nz = lz - qz, d = Math.hypot(nx, nz), pen;
      if (d > 1e-5) { if (d >= r) continue; nx /= d; nz /= d; pen = r - d; } else { const ex = hx - Math.abs(lx), ez = hz - Math.abs(lz); if (ex < ez) { nx = Math.sign(lx) || 1; nz = 0; pen = ex + r; } else { nx = 0; nz = Math.sign(lz) || 1; pen = ez + r; } }
      const wx = nx * c - nz * s, wz = nx * s + nz * c; S.x += wx * pen; S.z += wz * pen; const px = cx - b.x, pz = cz - b.z, bvx = b.done ? 0 : b.vx - b.w * pz, bvz = b.done ? 0 : b.vz + b.w * px, rel = (fx * S.u + S.sx - bvx) * wx + (fz * S.u + S.sz - bvz) * wz; if (rel >= 0) continue;
      const Mb = 1, Mp = 4, I = Mp * (PL * PL + 34) / 12, arm = px * wz - pz * wx, inv = 1 / Mb + (b.done ? 0 : 1 / Mp + (arm * arm) / I), j = -rel / inv; if (-rel > 1.3 && hit <= 0) { hit = 0.6; k.sound('bump'); if (-rel > 3.4) T.say('hard', null, 25); }
      const ix = wx * j, iz = wz * j, al = ix * fx + iz * fz; S.u += al; S.sx += (ix - al * fx) * 0.6; S.sz += (iz - al * fz) * 0.6; if (!b.done) { b.vx -= ix / Mp; b.vz -= iz / Mp; b.w -= (arm * j) / I; on = 0.3; }
    }
  }
  function float(dt) { // הדוברות במים: חיכוך, זרם קל שמיישר, והחוף
    const help = 1 + Math.min(3, Math.max(0, t - 40) / 30);
    for (const b of P) {
      if (b.done) continue; const cur = b.i === n && !drift, q = SLOT[b.i], dx = q.x - b.x, near = clamp(1 - Math.abs(dx) / 34);
      b.vx *= Math.exp(-0.42 * dt); b.vz *= Math.exp(-0.8 * dt); b.w *= Math.exp(-1.3 * dt); b.w += -b.a * (0.12 + 0.35 * near) * help * dt; if (cur) { b.vz += clamp(clampZ(b, q) - b.z, -3, 3) * 0.1 * help * dt * (0.5 + near); if (on > 0 || near > 0.75) b.vx += Math.sign(dx) * 0.05 * help * dt; if (on <= 0 && (Math.abs(dx) > 34 || dx * b.side < 0)) b.vx += Math.sign(dx) * 0.4 * dt; if (Math.abs(dx) > 42) { b.vx += Math.sign(dx) * 1.5 * dt; T.say('back', null, 40); } /* נדחפה רחוק מדי, או עברה את המקום: הזרם מחזיר אותה */ }
      if (drift > 0 && b.i === 2) { b.vx = lerp(b.vx, -2.6, Math.min(1, dt * 1.5)); b.vz = lerp(b.vz, 0.25, dt); b.w += 0.05 * dt; }
      b.x += b.vx * dt; b.z += b.vz * dt; b.a = wrap(b.a + b.w * dt); const e = edge8(b.x, b.z), lim = -6.4; if (e > lim) { const g = 1, nx = (edge8(b.x + g, b.z) - edge8(b.x - g, b.z)) / 2, nz = (edge8(b.x, b.z + g) - edge8(b.x, b.z - g)) / 2, l = Math.hypot(nx, nz) || 1; b.x -= (nx / l) * (e - lim) * Math.min(1, dt * 3); b.z -= (nz / l) * (e - lim) * Math.min(1, dt * 3); b.vx *= 0.96; b.vz *= 0.96; }
      for (const o of P) if (o !== b) { const zz = PL - Math.abs(o.z - b.z), xx = HW * 2 - Math.abs(o.x - b.x); if (zz > 0.4 && xx > 0) { const s = Math.sign(b.x - o.x) || -1; if (zz < 3.5) { b.z += Math.sign(b.z - o.z) * Math.min(zz - 0.4, dt * 1.5); } else { b.x += s * xx * 0.5; b.vx = s * Math.max(0, s * b.vx); } } }
    }
  }
  const clampZ = (b, q) => clamp(q.z, -842, -819);
  function ready(b) { const q = SLOT[b.i]; if (b.i === 3) return Math.abs(b.x - q.x) < 9.2 && Math.abs(b.z - q.z) < 14 && Math.abs(b.a) < 0.55; /* האחרונה: צמודה לשלישית, והחבל מושך אותה צפונה ואז למקום */ return Math.abs(b.x - q.x) < 3 + Math.min(2.5, t / 60) && Math.abs(b.z - q.z) < 9.5 && Math.abs(b.a) < 0.5; }
  function lock(b) { snap = { b, u: 0, x: b.x, z: b.z, a: b.a }; mode = 'snap'; k.sound('clank'); S.stop = true; T.hint([], null); k.dirty(); }
  function locked(b) { b.done = true; b.x = SLOT[b.i].x; b.z = SLOT[b.i].z; b.a = 0; b.vx = b.vz = b.w = 0; snap = null; S.stop = false; n = b.i + 1; t = 0; off = 0; k.sound('ding'); logAction(k.M, k.s, E, 'lock', 'pontoon'); st.phase = 'n' + n; if (n < 4) { mode = 'push'; place(); T.say('lock' + n); } else { mode = 'end'; place(); T.say('all'); } k.dirty(); }
  const behind = () => { const b = P[n], s = b.side; return { x: b.x - s * (HW + HL + 1.6), z: b.z, ok: (S.x - b.x) * -s > HW - 0.3 && Math.abs(S.z - b.z) < PL * 0.62 }; };
  return {
    reopen: true, tick(dt) {
      W = world(k); if (!W) return 'hold'; sim(dt); if (mode === 'go') { begin(); return 'hold'; } if (mode === 'in') { draw(dt); return 'hold'; } t += dt; hit -= dt; noCard(k, dt); st.req = null; const p = E.pos();
      if (p.vid !== vid) { if ((stuck += dt) > 1.2) { stuck = -3; T.blink(() => { k.P.enter(vid, true); sit(k, 'nahum', vid); }); } } else stuck = Math.max(0, stuck);
      float(dt); draw(dt); const b = P[n];
      if (mode === 'push') {
        // הרגע שמשתבש: השלישית כמעט במקום, החבל משתחרר, והיא בורחת עם יוני
        if (b.i === 2 && !runaway && Math.abs(b.x - SLOT[2].x) < 13) { runaway = true; drift = 7.5; off = 1; place(); k.sound('whoosh'); T.say('away'); t = 0; k.dirty(); }
        if (drift > 0) { drift -= dt; if (drift <= 0 || b.x < 1299) { drift = 0; T.say('shabtai'); k.dirty(); } }
        if (!drift && ready(b)) { lock(b); return 'hold'; }
        const q = behind(), far = Math.hypot(S.x - q.x, S.z - q.z); const g = drift ? 'היא נסחפת, ויוני עליה! חכה שתירגע' : on > 0 ? (!q.ok ? 'לא משם. S — אחורה, והקף אותה' : Math.abs(b.a) > 0.3 ? 'דחוף קרוב לאמצע, שתתיישר' : 'ככה. ישר אל הסימון הירוק') : q.ok ? 'W — דחוף אותה אל הסימון הירוק' : 'הקף אותה, ודחוף מהצד השני'; if (g !== hint) { hint = g; } T.hint(q.ok ? ['W'] : on > 0 ? ['S'] : ['W', 'A', 'D'], hint, `דוברה ${n + 1} מתוך 4`); if (far < 9 && !T.said('side')) T.say('side'); if (t > 55) T.say('slow', null, 60);
      } else if (mode === 'snap') { const l = snap.b.i === 3; snap.u = Math.min(1, snap.u + dt / (l ? 2.6 : 1.5)); const e = smooth(l ? (snap.u - 0.45) / 0.55 : snap.u), ez = smooth(l ? snap.u / 0.55 : snap.u), q = SLOT[snap.b.i]; snap.b.x = lerp(snap.x, q.x, e); snap.b.z = lerp(snap.z, q.z, ez); snap.b.a = lerp(snap.a, 0, e); if (snap.u >= 1) locked(snap.b); }
      else if (mode === 'end') { if (t > 1.5 && !k.busy()) { E.setFlag('north_bridge', true); return 'done'; } }
      return 'hold';
    },
    target() { if (mode !== 'push' || !P[n]) return null; const q = behind(), b = P[n]; return q.ok ? { x: SLOT[n].x, z: SLOT[n].z, y: Y + 1, radius: 3, label: 'המקום של הדוברה' } : drift ? { x: b.x, z: b.z, y: Y + 1, radius: 4, label: 'יוני' } : { x: q.x, z: q.z, y: Y + 0.2, radius: 3, label: 'מכאן דוחפים' }; },
    objective: () => (mode === 'end' ? 'הגשר עומד' : off ? 'החזר את הדוברה עם יוני, לאט' : `דחוף את הדוברות אל הגשר · ${Math.min(n, 4)} מתוך 4`),
    save: () => (mode === 'go' ? D || null : { n, run: runaway && n === 2 }), exit() { T.hint([], null); st.req = undefined; S.stop = true; for (const id of ['yoni', 'nahum']) if (k.N) k.N.follow(id, null); k.gone('nahum'); k.gone('yoni'); /* מהסירה יורדים רק ליבשה: קודם היא עולה על החוף */ if (vid && V.get(vid)) { V.setRig(vid, null); V.teleport(vid, { x: 1352, z: -866, heading: 0 }); } if (vid && E.pos().vid === vid) { k.P.exit(true); k.P.teleport(1349, -868, 0); } if (vid && V.get(vid)) { V.despawn(vid); delete k.M.vehicles[ROLE]; } },
    debug: () => ({ mode, n, on: on > 0, drift: +drift.toFixed(1), S: { x: S.x, z: S.z, h: S.h, u: S.u }, b: P[n] && { x: P[n].x, z: P[n].z, a: P[n].a }, side: P[n] && P[n].side, behind: P[n] && behind(), slot: SLOT[n], vid }),
  };
}

// ---------- המזח: גדעון ור׳ שמעון ----------
function pierStage(k) {
  const { E, s, st, V } = k, T = tools(k); let mode = 'go', W = null, vid = null, t = 0, u = 0, book = null; const B0 = { x: PIER.x - 0.62, z: PIER.z + 9.8 }, B1 = { x: PIER.x + 0.62, z: PIER.z + 9.8 }, OUT = Math.PI, dy = () => (W && W.lake !== undefined ? W.lake : groundY(E, PIER.x, PIER.z) - 0.35) + 0.76;
  const PATH = [[1343, -790], [1343, -803], [1343, -861], [1342, -876]], LEN = 86; const at = (d) => { let i = 0; while (i < PATH.length - 2) { const l = Math.hypot(PATH[i + 1][0] - PATH[i][0], PATH[i + 1][1] - PATH[i][1]); if (d <= l) break; d -= l; i++; } const a = PATH[i], b = PATH[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]); return { x: lerp(a[0], b[0], Math.min(1, d / l)), z: lerp(a[1], b[1], Math.min(1, d / l)), heading: headingOf(b[0] - a[0], b[1] - a[1]) }; };
  function begin() { bridge(true); day(E, 11.5); k.lock(true); k.cinema(true); if (E.pos().vid) k.P.exit(true); k.P.teleport(1372.5, -866, 2.6); vid = V.spawn('sedan', { ...at(0) }, { driver: 'none', color: '#1c1f26' }); k.npc('gideon', { x: 1343, z: -790, h: 0 }, { keep: true }); if (k.N) k.N.board('gideon', { vid, seat: 'driver', instant: true, priority: 1 }); k.npc('shimon', { ...B0, y: dy(), h: OUT }, { keep: true, state: 'sit' }); bench(); T.hold({ x: 1357, y: Y + 3.6, z: -858, lx: 1343, ly: Y + 1.4, lz: -834, fov: 50 }); T.fade(false, 500); mode = 'cross'; st.phase = 'cross'; T.say('first'); k.dirty(); }
  function bench() { const B = batch(), y = dy(); B.box('#a87a49', 2.6, 0.07, 0.46, PIER.x, y + 0.43, B0.z - 0.12); for (const x of [-1.1, 1.1]) B.box('#6b4a2b', 0.09, 0.42, 0.42, PIER.x + x, y + 0.2, B0.z - 0.12); const m = B.mesh({ r: 0.85 }); k.add(m); k.onDispose(() => { for (const o of m.userData.own) o.dispose(); }); }
  function talk() { T.blink(() => { mode = 'talk'; if (vid) { V.carry(vid, null); V.teleport(vid, { x: 1352, z: -871, heading: 1.2 }); } if (k.N) { k.N.alight && k.N.alight('gideon', { instant: true }); k.N.unride && k.N.unride('gideon'); } k.gone('gideon'); k.npc('gideon', { ...B1, y: dy(), h: OUT }, { keep: true, state: 'sit' }); book = makeProp('notebook8', {}); k.add(book.group); k.onDispose(() => book.dispose()); hand(0); const y = dy(), w = { x: PIER.x + 2.9, y: y + 1.35, z: B0.z + 3.9, lx: PIER.x, ly: y + 0.92, lz: B0.z, fov: 40 }; T.hold(w); k.dialogue(s.lines, { wide: w, shots: Object.fromEntries(s.lines.map((l) => [l.id, 'wide'])), onLine: (id) => { if (id === (s.pass || '')) mode = 'pass'; }, then: () => { mode = 'done'; } }); }); mode = 'x'; }
  const hand = (e) => { const y = dy() + 0.62 + Math.sin(e * Math.PI) * 0.1; book.group.position.set(lerp(B1.x - 0.12, B0.x + 0.08, e), y, B0.z + 0.42); book.group.rotation.set(0.25, 0, 0); };
  return {
    reopen: true, tick(dt) { W = world(k); if (!W) return 'hold'; if (mode === 'go') { T.fade(true, 1); begin(); return 'hold'; } W.wantOpen = 1; t += dt; if ((k._al = (k._al || 0) + dt) > 4) { k._al = 0; k.alive(); }
      if (mode === 'cross') { u += dt * 7.2; const q = at(u); V.carry(vid, { ...q, speed: 7.2 }, dt); W.loadBy = true; W.load = [{ x: q.x, z: q.z, m: 0.16 }]; T.hold({ x: 1357, y: Y + 3.6, z: -858, lx: 1343, ly: Y + 1.4, lz: lerp(-822, -856, clamp(u / LEN)), fov: 50 }); if (u > LEN || (u > 60 && !k.busy())) talk(); }
      if (mode === 'pass') { k.pk = Math.min(1, (k.pk || 0) + dt / 1.1); hand(smooth(k.pk)); } sim(dt); return mode === 'done' ? 'done' : 'hold'; },
    target: () => null, objective: () => 'שניים על המזח', save: () => null, exit() { if (W) { W.loadBy = false; } if (vid && V.get(vid)) V.carry(vid, null); k.gone('gideon'); k.gone('shimon'); if (mode === 'done') k.P.teleport(1334, -935, -0.5); if (vid) k.onGone(() => { if (V.get(vid) && E.pos().vid !== vid) V.despawn(vid); }); }, debug: () => ({ mode, u: +u.toFixed(1) }),
  };
}

// ---------- הבית עם הדלת הכחולה: התריס, והמכתב ----------
function room(x, w, h) { // מה שרואים מהחלון: מיטה, שולחן, ומפה של העיר בעיפרון
  const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#8a6a44'); g.addColorStop(1, '#5a4228'); x.fillStyle = g; x.fillRect(0, 0, w, h); x.fillStyle = '#c9b48a'; x.fillRect(w * 0.12, h * 0.06, w * 0.76, h * 0.62); x.fillStyle = '#a98f63'; x.beginPath(); x.moveTo(0, 0); x.lineTo(w * 0.12, h * 0.06); x.lineTo(w * 0.12, h * 0.68); x.lineTo(0, h * 0.86); x.fill(); x.fillStyle = '#93794f'; x.beginPath(); x.moveTo(w, 0); x.lineTo(w * 0.88, h * 0.06); x.lineTo(w * 0.88, h * 0.68); x.lineTo(w, h * 0.86); x.fill(); x.fillStyle = '#6b4a2b'; x.beginPath(); x.moveTo(w * 0.12, h * 0.68); x.lineTo(w * 0.88, h * 0.68); x.lineTo(w, h * 0.86); x.lineTo(w, h); x.lineTo(0, h); x.lineTo(0, h * 0.86); x.fill(); x.strokeStyle = 'rgba(40,24,10,.4)'; x.lineWidth = 2; for (let i = 1; i < 9; i++) { x.beginPath(); x.moveTo(w * (0.12 + i * 0.084), h * 0.68); x.lineTo(w * (i / 9 * 1.5 - 0.25), h); x.stroke(); }
  // המפה
  x.fillStyle = '#efe3c4'; x.fillRect(w * 0.42, h * 0.1, w * 0.4, h * 0.42); x.strokeStyle = '#6d6250'; x.lineWidth = 2; x.strokeRect(w * 0.42, h * 0.1, w * 0.4, h * 0.42); x.strokeStyle = '#5a5a5e'; x.lineWidth = 2.2; const P = (a, b) => [w * (0.42 + a * 0.4), h * (0.1 + b * 0.42)]; for (const L of [[[0.1, 0.2], [0.35, 0.3], [0.6, 0.22], [0.9, 0.35]], [[0.35, 0.3], [0.3, 0.6], [0.42, 0.9]], [[0.6, 0.22], [0.62, 0.55], [0.8, 0.85]], [[0.3, 0.6], [0.62, 0.55], [0.9, 0.6]]]) { x.beginPath(); L.forEach((q, i) => { const p = P(q[0], q[1]); i ? x.lineTo(...p) : x.moveTo(...p); }); x.stroke(); } for (const [a, b] of [[0.18, 0.8], [0.86, 0.12]]) { const p = P(a, b); x.fillStyle = '#e8a02a'; x.beginPath(); x.arc(p[0], p[1], w * 0.014, 0, 7); x.fill(); } 
  // מיטה, שולחן, כיסא, מנורה ומקל
  x.fillStyle = '#4a3018'; x.fillRect(w * 0.06, h * 0.62, w * 0.36, h * 0.05); x.fillRect(w * 0.06, h * 0.46, w * 0.035, h * 0.36); x.fillRect(w * 0.39, h * 0.56, w * 0.03, h * 0.24); x.fillStyle = '#e9e2d0'; x.fillRect(w * 0.09, h * 0.55, w * 0.31, h * 0.09); x.fillStyle = '#5b7f9e'; x.fillRect(w * 0.18, h * 0.54, w * 0.22, h * 0.13); x.fillStyle = '#f6f1e2'; x.fillRect(w * 0.1, h * 0.51, w * 0.08, h * 0.06);
  x.fillStyle = '#7a5330'; x.fillRect(w * 0.52, h * 0.6, w * 0.32, h * 0.035); x.fillRect(w * 0.54, h * 0.63, w * 0.02, h * 0.22); x.fillRect(w * 0.8, h * 0.63, w * 0.02, h * 0.22); x.fillStyle = '#c9a44a'; x.fillRect(w * 0.76, h * 0.53, w * 0.03, h * 0.07); const l = x.createRadialGradient(w * 0.775, h * 0.5, 2, w * 0.775, h * 0.5, w * 0.32); l.addColorStop(0, 'rgba(255,226,150,.95)'); l.addColorStop(0.12, 'rgba(255,214,130,.5)'); l.addColorStop(1, 'rgba(255,200,110,0)'); x.fillStyle = l; x.fillRect(0, 0, w, h); x.strokeStyle = '#3a2614'; x.lineWidth = 6; x.beginPath(); x.moveTo(w * 0.9, h * 0.86); x.lineTo(w * 0.875, h * 0.36); x.stroke(); x.fillStyle = '#efe3c4'; x.fillRect(w * 0.6, h * 0.57, w * 0.09, h * 0.032);
}
function letterStage(k) {
  const { E, s, st } = k, T = tools(k), H = FOUNDER, L = (r, f) => loc(H, r, f), WR = H.w * 0.32; let mode = 'go', W = null, hf = null, open = 0, leaf = [], paper = null; const SPOT = { ...L(WR, H.d / 2 + 1.35), h: H.a + Math.PI };
  function build() {
    const y = groundY(E, L(0, H.d / 2 + 1).x, L(0, H.d / 2 + 1).z), yy = (H.y ?? y) + 1.7, c = L(WR, H.d / 2 + 0.1), b = board(1.34, 1.24, room, 768); b.position.set(c.x, yy, c.z); b.rotation.y = Math.PI - H.a; b.material.emissive && b.material.emissive.set(0x4a3a20); k.add(b); k.onDispose(() => { for (const o of b.userData.own) o.dispose(); });
    const F = batch(), f2 = L(WR, H.d / 2 + 0.14); for (const [w, h, r, u] of [[1.6, 0.13, 0, 0.68], [1.6, 0.13, 0, -0.68], [0.13, 1.36, -0.73, 0], [0.13, 1.36, 0.73, 0]]) { const p = L(WR + r, H.d / 2 + 0.14); F.box('#efe8d8', w, h, 0.12, p.x, yy + u, p.z, -H.a); } void f2; const fm = F.mesh({ r: 0.8 }); k.add(fm); k.onDispose(() => { for (const o of fm.userData.own) o.dispose(); });
    for (const sd of [-1, 1]) { const g = new THREE.Group(), B = batch(); for (let i = 0; i < 4; i++) B.box(i % 2 ? '#3a78b8' : '#2f6fb0', 0.17, 1.24, 0.05, -sd * (0.09 + i * 0.168), 0, 0); for (const u of [-0.4, 0.4]) B.box('#23476e', 0.66, 0.09, 0.07, -sd * 0.34, u, 0.01); const m = B.mesh({ r: 0.8 }); g.add(m); const p = L(WR + -sd * 0.68, H.d / 2 + 0.22); g.position.set(p.x, yy, p.z); g.rotation.y = Math.PI - H.a; k.add(g); k.onDispose(() => { for (const o of m.userData.own) o.dispose(); }); leaf.push({ g, s: sd, r: g.rotation.y }); }
    const sh = { ...L(-0.7, H.d / 2 + 1.7), h: H.a - 0.5 }, el = { ...L(2.9, H.d / 2 + 1.6), h: H.a + 0.9 }; k.npc('shimon', sh, { keep: true }); k.npc('elyakim', el, { keep: true });
    hf = k.holdF({ at: SPOT, r: 1.9, sec: 2.4, label: 'פתח את התריס', pose: 'work', onProgress: (u) => { open = u; }, onDone: () => { open = 1; k.sound('door'); talk(); } }); mode = 'walk'; k.dirty();
  }
  function talk() { mode = 'talk'; T.stand({ ...L(1.0, H.d / 2 + 2.4), h: H.a + Math.PI - 0.35 }); const y = groundY(E, SPOT.x, SPOT.z), a = L(3.1, H.d / 2 + 4.6), b = L(0.5, H.d / 2 + 0.4), a2 = L(WR + 0.1, H.d / 2 + 1.9), b2 = L(WR, H.d / 2), wide = { x: a.x, y: y + 1.75, z: a.z, lx: b.x, ly: y + 1.35, lz: b.z, fov: 46 }, win = { x: a2.x, y: y + 1.72, z: a2.z, lx: b2.x, ly: y + 1.66, lz: b2.z, fov: 46 }, shots = {}; for (const id of s.win || []) shots[id] = win; for (const id of s.wide || []) shots[id] = 'wide'; k.dialogue(s.lines, { wide, shots, onLine: (id) => { if (id === s.give && !paper) { paper = makeProp('letter8', {}); k.onDispose(() => paper.dispose()); if (k.N && k.N.hold) k.N.hold('shimon', paper.group); if (k.N && k.N.gesture) k.N.gesture('shimon', 'open', 1.5); } }, then: () => { mode = 'done'; } }); }
  return {
    reopen: true, tick(dt) { W = world(k); if (!W) return 'hold'; bridge(true); W.wantOpen = 1; sim(dt); day(E, 12); if (mode === 'go') build(); for (const q of leaf) q.g.rotation.y = q.r + q.s * -2.5 * smooth(open); st.req = E.pos().vid ? { foot: true } : null; return mode === 'done' ? 'done' : 'hold'; },
    interact: () => (mode === 'walk' && hf ? hf.press() : false), target: () => (mode === 'walk' ? { x: SPOT.x, z: SPOT.z, radius: 1.4, label: 'הבית עם הדלת הכחולה' } : null), objective: () => (mode === 'walk' ? (hf && hf.objective()) || 'לך אל הבית הקטן, עם הדלת הכחולה' : 'מכתב סגור'), save: () => null, exit() { st.req = undefined; if (k.N && k.N.hold && paper) k.N.hold('shimon', null); }, debug: () => ({ mode, spot: SPOT, open }),
  };
}
export const STAGES = { m40_meet: seen(meetStage), m40_push: seen(pushStage), m40_pier: seen(pierStage), m40_letter: seen(letterStage) };
void words; void VILLAGE; void dist;
