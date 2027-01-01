// שירותי הקרקע בשדה התעופה — החיבור: הסימולציה (sim.js) + הציור (mesh.js).
//   createGround({ ctx, root, layout }) → { sim, frame(cam, night, t), stats(), dispose() }
// ops.js מקבל את sim (createOps({ …, ground: g.sim })) ומעדכן אותו בכל צעד; frame מצייר בכל פריים.
// הציור: 5 קריאות לכל הרחבה (כלים, חלקים, עובדים, מזוודות, צללים רכים). רק מה שקרוב למצלמה (DETAIL מ')
// ובתוך שדה הראייה מקבל מופע; כשהמצלמה רחוקה מהרחבה — הקבוצה מוסתרת כולה.
import * as THREE from 'three';
import { createGroundSim, BAG_COLORS } from './sim.js';
import { buildKits, setNight, VEH_S } from './mesh.js';
import { VEH } from './plan.js';

const DETAIL = 430;          // מ' מהמצלמה: מעבר לזה — לא מצוירים
const HIDE = 1300;           // מ' מהרחבה: מעבר לזה — הכול מוסתר
const KITS = ['vehS', 'vehL', 'big', 'small', 'people', 'bags', 'shadows'];
const PAX_SHIRTS = ['#f1f0eb', '#dfe8f1', '#2f3540', '#3f5a78', '#1d1f24', '#5b4636', '#ffffff', '#4b5866'];

export function createGround({ ctx, root, layout }) {
  const L = layout;
  const rng = ctx && ctx.rng ? ctx.rng('airport-ground') : null;
  const sim = createGroundSim({ layout, rng: rng || mulberry(31), emit: (t, p) => { try { ctx.emit(t, p); } catch { /* מתעלמים */ } } });
  const group = new THREE.Group();
  group.name = 'airport-ground';
  root.add(group);
  const K = buildKits();
  for (const k of KITS) group.add(K[k].mesh);
  const gY = L.ground + 0.07;
  const ax = (L.apron.x0 + L.apron.x1) / 2, az = (L.apron.z0 + L.apron.z1) / 2;
  const _m = new THREE.Matrix4(), _m2 = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(0, 0, 0, 'YXZ');
  const _p = new THREE.Vector3(), _s = new THREE.Vector3(1, 1, 1), _a = new THREE.Vector3(), _b = new THREE.Vector3(), _up = new THREE.Vector3(0, 1, 0), _mid = new THREE.Vector3(), _x = new THREE.Vector3(1, 0, 0);
  const _fr = new THREE.Frustum(), _pm = new THREE.Matrix4(), _sph = new THREE.Sphere(new THREE.Vector3(), 9);
  // z — גם אולם המיון שבטרמינל (52 מ' צפונה מהחזית): הרכבות נוסעות לתוכו (bags.js)
  const _box = new THREE.Box3(new THREE.Vector3(L.apron.x0 - 120, L.ground - 2, L.apron.z0 - 54), new THREE.Vector3(L.apron.x1 + 20, L.ground + 20, L.apron.z1 + 30));
  let cam = null, useFr = false, testCam = null, last = {};

  // T(x,y,z) · Ry(-h) · Rx(pitch) · S
  function mat(x, y, z, h, pitch = 0, sx = 1, sy = 1, sz = 1, roll = 0) {
    _e.set(pitch, -h, roll, 'YXZ'); _q.setFromEuler(_e);
    _p.set(x, y, z); _s.set(sx, sy, sz);
    return _m.compose(_p, _q, _s);
  }
  // מקומי (lx, ly, lz) של דבר בכיוון h → עולם
  function loc(x, z, h, lx, lz) { const c = Math.cos(h), s = Math.sin(h); return [x + lx * c - lz * s, z + lx * s + lz * c]; }
  const near = (x, z) => {
    if (!cam) return true;
    if (Math.hypot(x - cam.x, z - cam.z) > DETAIL) return false;
    if (useFr) { _sph.center.set(x, gY + 2, z); return _fr.intersectsSphere(_sph); }
    return true;
  };
  function shadow(x, z, h, w, l) { K.shadows.add(mat(x, gY + 0.02, z, h, 0, w, 1, l)); }

  function drawVeh(d) {
    const { kind, x, z, h } = d;
    if (!near(x, z)) return;
    const sc = d.scale || 1, A = d.anim;
    (VEH_S.includes(kind) ? K.vehS : K.vehL).add(kind, mat(x, gY, z, h, 0, 1, 1, sc));
    const V = VEH[kind] || VEH.tug;
    shadow(x, z, h, V.W + 0.9, V.L * sc + 1.2);
    if (kind === 'belt') {
      const v = d.v, ang = v ? sim.rampAngle(v) * (A ? A.ramp : 0) : 0;
      const [fx, fz] = loc(x, z, h, 0, V.L / 2 - 0.2);
      K.big.add('ramp', mat(fx, gY + 0.95, fz, h, ang + 0.04));
    } else if (kind === 'cater') {
      const lift = d.v ? sim.liftY(d.v) : 0;
      const [bx, bz] = loc(x, z, h, 0, d.v ? sim.boxZ(d.v) : 0.95);
      K.big.add('box', mat(bx, gY + 1.15 + lift, bz, h));
      if (lift > 0.05) for (const sd of [-1, 1]) for (const dir of [-1, 1]) {
        const dz = 2.6, dy = lift + 0.05, len = Math.hypot(dz, dy), th = Math.atan2(dir * dz, dy);
        const [sx, sz] = loc(x, z, h, sd * 0.95, 0.6 - dir * dz / 2);
        K.small.add('scissor', mat(sx, gY + 1.1, sz, h, th, 1, len, 1));
      }
    } else if (kind === 'stairs') {
      const v = d.v, top = v && v.sv ? v.sv.top : 2.6, k = A ? A.lift : 0;
      const yTop = 0.6 + (Math.max(1.2, top - 0.05) - 0.6) * (0.35 + 0.65 * k);
      const sy = (yTop - 0.45) / 0.94, sz = (V.L - 0.1) / 5.85;
      const [fx, fz] = loc(x, z, h, 0, V.L / 2 - 0.4);
      K.big.add('flight', mat(fx, gY + 0.45, fz, h, 0, 1, sy, sz));
    }
  }
  function drawHose(d) {
    if (!near(d.a.x, d.a.z)) return;
    const k = d.k;
    _a.set(d.a.x, gY + d.a.y, d.a.z);
    _b.set(d.a.x + (d.b.x - d.a.x) * k, gY + d.a.y + (d.b.y - d.a.y) * k, d.a.z + (d.b.z - d.a.z) * k);
    // שני חלקים: ירידה לקרקע ועלייה אל הפתח (צינור תלוי)
    const mid = _mid.lerpVectors(_a, _b, 0.45); mid.y = Math.min(_a.y, _b.y) - d.sag;
    mid.y = Math.max(gY + 0.08, mid.y);
    seg(_a, mid); seg(mid, _b);
  }
  function seg(a, b) {
    const len = a.distanceTo(b); if (len < 0.02) return;
    _m2.lookAt(a, b, Math.abs(b.y - a.y) > len * 0.98 ? _x : _up);
    _m2.scale(_s.set(1, 1, len)); _m2.setPosition(a);
    K.small.add('hose', _m2);
  }
  function drawCart(d) {
    if (!near(d.x, d.z)) return;
    K.big.add('cart', mat(d.x, gY, d.z, d.h));
    shadow(d.x, d.z, d.h, VEH.cart.W + 0.6, VEH.cart.L + 0.8);
    const n = Math.min(12, d.load | 0);
    for (let i = 0; i < n; i++) {
      const col = i % 2, row = (i >> 1) % 3, lay = Math.floor(i / 6);
      const [bx, bz] = loc(d.x, d.z, d.h, col ? 0.34 : -0.34, (row - 1) * 0.85);
      K.bags.add('bag', mat(bx, gY + 0.56 + lay * 0.36, bz, d.h + (i % 3) * 0.1), BAG_COLORS[(i * 5 + 3) % BAG_COLORS.length]);
    }
  }
  function drawItem(it) {
    if (!near(it.x, it.z)) return;
    K.small.add(it.k, mat(it.x, gY, it.z, it.h || 0));
  }
  function drawBag(b) {
    if (b.y < -10 || !near(b.x, b.z)) return;
    K.bags.add('bag', mat(b.x, gY + b.y - 0.17, b.z, b.h || 0), b.c === 8 ? '#ff5a24' : BAG_COLORS[b.c % BAG_COLORS.length]);   // 8 — המזוודה של השחקן
  }
  function drawWorker(w) {
    if (!near(w.x, w.z)) return;
    const pax = w.role === 'pax';
    const t = w.t;
    let bob = 0, pitch = 0, aL = 0, aR = 0, fL = 0, fR = 0; // aL/aR — הרמה הצידה (סביב Z), fL/fR — קדימה (סביב X)
    switch (w.pose) {
      case 'walk': bob = Math.abs(Math.sin(t * 6)) * 0.04; fL = Math.sin(t * 6) * 0.5; fR = -fL; break;
      case 'wave': aL = aR = 2.45 + Math.sin(t * 4.2) * 0.45; break;                      // "קדימה": שתי הידיים למעלה ומנופפות
      case 'slow': aL = aR = 0.9 + Math.sin(t * 5) * 0.35; break;                         // "לאט": ידיים לצדדים, טפיחה למטה
      case 'stop': aL = aR = 3.35; break;                                                  // "עצור": מוצלבות מעל הראש
      case 'bend': pitch = 0.55; fL = fR = 0.6; break;
      default: fL = Math.sin(t * 0.7) * 0.05; fR = -fL;
    }
    const y = gY + (w.y || 0) + bob;
    const shirt = pax ? PAX_SHIRTS[w.look % PAX_SHIRTS.length] : null;
    K.people.add(pax ? 'pax' : 'body', mat(w.x, y, w.z, w.h, pitch), shirt);
    shadow(w.x, w.z, 0, 0.8, 0.8);
    // הזרועות (ציר בכתף)
    const sh = 1.38 * Math.cos(pitch);
    for (const sd of [-1, 1]) {
      const side = sd < 0 ? aL : aR, fw = sd < 0 ? fL : fR;
      const [px, pz] = loc(w.x, w.z, w.h, sd * 0.28, -Math.sin(pitch) * 1.38);
      _e.set(-fw + pitch, -w.h, sd * side, 'YXZ'); _q.setFromEuler(_e);
      _p.set(px, y + sh, pz); _s.set(1, 1, 1);
      _m.compose(_p, _q, _s);
      K.people.add(pax ? 'paxarm' : 'arm', _m, shirt);
      if (w.role === 'marshal') { _m2.makeTranslation(0, -0.72, 0); _m.multiply(_m2); K.small.add('wand', _m); }
    }
  }

  function frame(camPos, night, t) {
    void t; setNight(night > 0 ? Math.min(1, +night) : 0);
    cam = testCam || camPos;
    // רחוק מהרחבה — מוסתר
    const d = cam ? Math.hypot(Math.max(0, Math.abs(cam.x - ax) - (L.apron.x1 - L.apron.x0) / 2 - 120), Math.max(0, Math.abs(cam.z - az) - 60), Math.max(0, (cam.y || 0) - 300)) : 0;
    let vis = d < HIDE;
    useFr = false;
    try {
      const R = ctx.api('render'), c3 = R && R.camera ? R.camera() : null;
      if (vis && c3 && c3.isCamera && !testCam) {
        c3.updateMatrixWorld(); _pm.multiplyMatrices(c3.projectionMatrix, c3.matrixWorldInverse); _fr.setFromProjectionMatrix(_pm, c3.coordinateSystem, c3.reversedDepth);
        vis = _fr.intersectsBox(_box); useFr = true;
      }
    } catch { useFr = false; }
    group.visible = vis;
    if (!vis) return;
    for (const k of KITS) K[k].begin();
    sim.visit((type, o) => {
      if (type === 'veh') drawVeh(o);
      else if (type === 'cart') drawCart(o);
      else if (type === 'item') drawItem(o);
      else if (type === 'worker') drawWorker(o);
      else if (type === 'bag') drawBag(o);
      else if (type === 'hose') drawHose(o);
    });
    for (const k of KITS) last[k] = K[k].end();
  }

  const api = {
    sim, frame, group,
    /** לבדיקות ולצילומים: מצלמה קבועה (setCameraOverride של render חל רק בציור — המצלמה שהמערכות רואות היא של השחקן) */
    setTestCamera(p) { testCam = p ? { x: p.x, y: p.y, z: p.z } : null; },
    stats() {
      let tris = 0; for (const k of ['vehS', 'vehL', 'big', 'small', 'people', 'bags']) tris += K[k].tris();
      return { instances: { ...last }, tris: Math.round(tris + last.shadows * 2), visible: group.visible };
    },
    /** משולשים בדגם של כל כלי, וכמה הכרטיס מעבד לכל מופע (tests/airport/ground.mjs) */
    detail: () => ({ kinds: { ...K.vehS.kindTris(), ...K.vehL.kindTris() }, per: { vehS: K.vehS.perInstance, vehL: K.vehL.perInstance, big: K.big.perInstance } }),
    dispose() {
      root.remove(group);
      const mats = new Set(); for (const k of KITS) { const m = K[k].mesh; m.geometry.dispose(); mats.add(m.material); } for (const m of mats) { if (m.map) m.map.dispose(); m.dispose(); }
      for (const k of KITS) { const u = K[k].mesh.geometry.userData; if (u.tex) u.tex.dispose(); }
    },
  };
  group.userData.ground = api; // לבדיקות (מוצאים בסצנה לפי השם)
  return api;
}

function mulberry(a) { return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
