// הדגמים של כלי הטיס. החוזה שהמודול הראשי (air/index.js) משתמש בו:
// buildAircraft(info, { color, accent?, logo? }) → { group (הראשית על הקרקע מתחת למרכז, החרטום ב-‎-Z), paint (חומר הצבע: .color),
//   anim({ spool 0..1, dt, t, pitch, roll, yawR, thr, ground, vs, vf, alt, yaw, far }) — רוטור/מדחף, הגאים, שעונים,
//   lights({ on, night, landing, t }), setLook({ color, accent, logo }), cockpit(on) — מבט מבפנים (גם מזוהה לבד לפי מקום המצלמה), dispose() }
// SEATS[type] → { seat: {x, y, z}, eye: {x, y, z}, door: {x, z} } במערכת המקומית
//
// הגאומטריה: mesh_heli.js / mesh_plane.js (פעם אחת לסוג, משותפת לכל המופעים); השעונים וההגה: cockpit_air.js.
// החומרים הם של הרכבים (materials.js) — צבע עם לכה, פרטים, זכוכית והבזקים — ולכן כמעט בלי תוכניות שיידר חדשות. למופע: הצבע, ההבזקים והטשטוש.
// קריאות ציור: צבע, פרטים, זכוכית, כיתובים, הגאים (מטוס), להבים או דיסק, רוטור זנב (מסוק), שעונים (רק מקרוב), פנסים (רק כשדולקים).
import * as THREE from 'three';
import { paintMaterial, detailMaterial, glassMaterial, glowMaterial, flameMaterial } from '../materials.js';
import { buildHeli } from './mesh_heli.js';
import { buildPlane } from './mesh_plane.js';
import { SEATS_SHOP, buildShop } from './models_shop.js'; // ארבעת הדגמים של "טורבו אוויר" (r5-air-shop)
import { dressBase } from './look_base.js';
import { cockpitKit, dialMaterial, decalTexture, decalGeometry } from './cockpit_air.js';

export const SEATS = {
  heli_light: { seat: { x: 0.33, y: 0.52, z: -0.98 }, eye: { x: 0.33, y: 1.62, z: -0.84 }, door: { x: 1.75, z: -0.9 } },
  plane_light: { seat: { x: -0.27, y: 0.68, z: -0.24 }, eye: { x: -0.27, y: 1.73, z: 0.04 }, door: { x: -1.9, z: 0.5 } },
  ...SEATS_SHOP,
};

const clamp = (x, a, b) => (x < a ? a : x > b ? b : x), sm = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const PI2 = Math.PI * 2;

// ---------- משותף לכל המופעים ----------
let glassMat = null, decalMat = null;
const glassShared = () => (glassMat = glassMat || glassMaterial(detailMaterial().envMap));
const decalShared = () => { if (!decalMat) { decalMat = new THREE.MeshStandardMaterial({ map: decalTexture(), transparent: true, depthWrite: false, roughness: 0.4, metalness: 0 }); decalMat.name = 'air-decals'; } return decalMat; };

// דיסק הטשטוש: בסיס שקוף, שני "צללים" רחבים של הלהבים ופס דק בקצה — הכול בצבעי קודקודים (אלפא), בלי טקסטורה. axis: 'y' | 'x' | 'z'
function discGeometry(R, axis, r0, { base, streak, tip }) {
  const NA = 48, rad = [r0, R * 0.35, R * 0.72, R * 0.93, R * 0.965, R], pos = [], col = [], idx = [];
  for (let i = 0; i <= NA; i++) {
    const a = (i / NA) * PI2, w = Math.abs(Math.cos(a)) ** 5; // המקסימום על ציר הלהבים
    rad.forEach((r, k) => {
      const u = Math.cos(a) * r, v = Math.sin(a) * r, q = r / R;
      pos.push(...(axis === 'y' ? [u, 0, v] : axis === 'x' ? [0, u, v] : [v, u, 0]));
      const isTip = k >= 4, al = (base * (1.25 - 0.5 * q) + streak * w * (1 - 0.35 * q)) * (k === 5 ? 0.35 : 1) * (isTip ? tip : 1) * (k === 0 ? 0.6 : 1);
      col.push(...(isTip ? [0.6, 0.45, 0.08] : [0.04, 0.043, 0.05]), al);
    });
  }
  const n = rad.length;
  for (let i = 0; i < NA; i++) for (let k = 0; k < n - 1; k++) { const a = i * n + k, b = a + n; idx.push(a, a + 1, b + 1, a, b + 1, b); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 4)); g.setIndex(idx); g.computeBoundingSphere();
  return g;
}
// פנסים: ההבזקים של הרכבים (glowMaterial) — ריבוע לכל פנס, וקונוס לפנס הנחיתה
function glowGeometry(lamps, beam) {
  const A = { position: [], aCorner: [], aGrp: [], aSize: [], aCol: [], aFlat: [], aDir: [] }, idx = [];
  const quad = (p, grp, size, col, flat, dir, cs) => { const b = A.position.length / 3; for (const c of cs) { A.position.push(...p); A.aCorner.push(...c); A.aGrp.push(grp); A.aSize.push(size); A.aCol.push(...col); A.aFlat.push(flat); A.aDir.push(...dir); } idx.push(b, b + 1, b + 2, b, b + 2, b + 3); };
  for (const [x, y, z, g, s, c, d] of lamps) quad([x, y, z], g, s, c, d ? 0 : 2, d || [0, 0, -1], [[-1, -1], [1, -1], [1, 1], [-1, 1]]);
  quad(beam.p, 5, beam.w, [1, 0.93, 0.78], 1, beam.d, [[-1, 0], [1, 0], [1, 1], [-1, 1]]);
  const g = new THREE.BufferGeometry(), W = { position: 3, aCorner: 2, aGrp: 1, aSize: 1, aCol: 3, aFlat: 1, aDir: 3 };
  for (const k of Object.keys(A)) g.setAttribute(k, new THREE.Float32BufferAttribute(A[k], W[k]));
  g.setIndex(idx); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1.5, 0), 22);
  return g;
}

const KITS = new Map(), WORK = new Map(); // הערכות המוכנות, והבנייה שבאמצע
function* makeKit(air) {
  const heli = air === 'heli', m = yield* (heli ? buildHeli() : buildPlane());
  yield;
  return {
    ...m, dash: cockpitKit(m), decal: decalGeometry(m.decals, m.hullX, heli ? 0 : 1), glow: glowGeometry(m.lamps, m.beam),
    disc: discGeometry(m.R, heli ? 'y' : 'z', heli ? 0.3 : 0.16, heli ? { base: 0.17, streak: 0.4, tip: 1.25 } : { base: 0.12, streak: 0.3, tip: 1.3 }),
    tailDisc: m.tail ? discGeometry(m.tailR, 'x', 0.06, { base: 0.18, streak: 0.36, tip: 1.2 }) : null,
  };
}
// צעד אחד בבנייה (~20 מ"ש); true — מוכן
function work(air) {
  if (KITS.has(air)) return true;
  let g = WORK.get(air); if (!g) WORK.set(air, g = makeKit(air));
  const r = g.next(); if (r.done) { KITS.set(air, r.value); WORK.delete(air); }
  return r.done;
}
function kitOf(air) { while (!work(air)); return KITS.get(air); }
// בונים מראש, חתיכה בכל רגע פנוי — כדי שהמשחק לא ייתקע כשמתקרבים לשדה התעופה
if (typeof window !== 'undefined' && window.setTimeout) {
  const Q = ['heli', 'plane'], idle = window.requestIdleCallback ? (f) => window.requestIdleCallback(f, { timeout: 4000 }) : (f) => setTimeout(f, 120);
  const next = () => { if (work(Q[0])) Q.shift(); if (Q.length) idle(next); else { dialMaterial(); decalShared(); } };
  setTimeout(() => idle(next), 15000);
}

const _v = new THREE.Vector3(), _a = new THREE.Vector3(), _b = new THREE.Vector3(), _q = new THREE.Quaternion();

export function buildAircraft(info, { color, accent, logo }) {
  const shop = buildShop(info, { color, accent, logo }); if (shop) { if (shop.flameWith) shop.flameWith(flameMaterial()); return shop; }
  const heli = info.air === 'heli', K = kitOf(info.air), group = new THREE.Group();
  const det = detailMaterial(), paint = paintMaterial(color, det.envMap, 'motorboat'); // ג'לקוט מבריק; תוכנית השיידר של הרכבים
  paint.userData.type = null; // בלי החלפת רמת הפירוט של הסירות (look.js)
  { const U = paint.userData.U; if (U.uGap) { K.gaps.slice(0, 16).forEach((g, i) => U.uGap.value[i].set(...g)); U.uGapN.value.set(Math.min(16, K.gaps.length), 0); } } // קווי הדלתות
  if (paint.userData.U.uOcc) paint.userData.U.uOcc.value = 0;
  const blur = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true }); blur.name = 'air-blur';
  const lightU = { uL: { value: new Float32Array(8) } }, glowMat = glowMaterial(lightU), L = lightU.uL.value;
  const mesh = (g, m, name, shadow, parent = group) => { const o = new THREE.Mesh(g, m); o.name = 'air-' + name; o.castShadow = !!shadow; o.receiveShadow = !!shadow; parent.add(o); return o; };

  const skin = mesh(K.P, paint, 'paint', true), body = mesh(K.D, det, 'detail', true);
  const glass = mesh(K.G, glassShared(), 'glass'), decal = mesh(K.decal, decalShared(), 'decal'); decal.receiveShadow = true; decal.renderOrder = 1; glass.renderOrder = 2;
  // הרוטור: קבוצה שנוטה עם הדיסק, ובה הלהבים (מסתובבים מהר) והטשטוש (מסתובב לאט — בלי ריצוד בקצב פריימים נמוך)
  const head = new THREE.Group(); head.position.set(...K.rotorAt); group.add(head);
  const blades = mesh(K.rotor, det, 'rotor', true, head), disc = mesh(K.disc, blur, 'disc', false, head); disc.renderOrder = 4; disc.visible = false;
  if (!heli) disc.position.z = -0.07;
  let tail = null, tailDisc = null;
  if (heli) { tail = mesh(K.tail, det, 'tail', true); tail.position.set(...K.tailAt); tailDisc = mesh(K.tailDisc, blur, 'tail-disc'); tailDisc.position.set(...K.tailAt); tailDisc.renderOrder = 3; tailDisc.visible = false; }
  // ההגאים של המטוס: מקומות ונורמלים של המופע, השאר משותף
  let ctrl = null, ctrlG = null; const defl = {};
  if (K.ctrl) { ctrlG = K.ctrl.clone(); for (const k of Object.keys(K.ctrl.attributes)) if (k !== 'position' && k !== 'normal') ctrlG.setAttribute(k, K.ctrl.attributes[k]); ctrl = mesh(ctrlG, paint, 'ctrl', true); }
  const dash = K.dash.make(), dashMesh = mesh(dash.g, dialMaterial(), 'dash');
  const glow = mesh(K.glow, glowMat, 'glow'); glow.renderOrder = 6; glow.visible = false;

  // מבט מבפנים: הזכוכית לא מצוירת (מבפנים היא רק מחשיכה את הנוף). הגאומטריה משותפת — קובעים לפני כל ציור
  let camD = 0, inside = false, force = null; const eye = SEATS[info.id] ? SEATS[info.id].eye : SEATS[heli ? 'heli_light' : 'plane_light'].eye;
  body.onBeforeRender = (r, sc, cam) => { camD = _v.setFromMatrixPosition(group.matrixWorld).distanceTo(cam.position); };
  glass.onBeforeRender = (r, sc, cam) => {
    group.worldToLocal(_v.copy(cam.position)); inside = force != null ? force : Math.abs(_v.x) < 0.62 && _v.y > 0.7 && _v.y < 2.1 && Math.abs(_v.z - eye.z) < 1.0;
    K.G.setDrawRange(0, inside ? 0 : Infinity);
  };

  // הטיית קודקודי הגה סביב הציר שלו (רק כשהזווית השתנתה)
  function deflect(id, ang) {
    if (Math.abs((defl[id] || 0) - ang) < 0.004) return; defl[id] = ang;
    const P0 = K.ctrl.attributes.position.array, N0 = K.ctrl.attributes.normal.array, pA = ctrlG.attributes.position, nA = ctrlG.attributes.normal;
    for (const p of K.parts) if (p.id === id) {
      _q.setFromAxisAngle(_a.set(...p.a), ang); _b.set(...p.p);
      for (let i = p.n0 * 3; i < p.n1 * 3; i += 3) { _v.set(P0[i], P0[i + 1], P0[i + 2]).sub(_b).applyQuaternion(_q).add(_b); pA.array[i] = _v.x; pA.array[i + 1] = _v.y; pA.array[i + 2] = _v.z; _v.set(N0[i], N0[i + 1], N0[i + 2]).applyQuaternion(_q); nA.array[i] = _v.x; nA.array[i + 1] = _v.y; nA.array[i + 2] = _v.z; }
    }
    pA.needsUpdate = nA.needsUpdate = true;
  }

  let ang = 0, tang = 0, pP = null, pR = 0, rateP = 0, rateR = 0, fl = 0;
  const dampK = (a, b, l, dt) => a + (b - a) * (1 - Math.exp(-l * dt));
  function anim(s) {
    const dt = Math.min(0.1, s.dt || 0), spool = s.spool || 0;
    if (paint.envMapIntensity !== det.envMapIntensity) paint.envMapIntensity = det.envMapIntensity;
    // קצבי ההטיה → מה שההגאים והידיים עושים
    if (pP == null) { pP = s.pitch || 0; pR = s.roll || 0; }
    if (dt > 0) { rateP = dampK(rateP, clamp(((s.pitch || 0) - pP) / dt, -2, 2), 8, dt); rateR = dampK(rateR, clamp(((s.roll || 0) - pR) / dt, -2, 2), 8, dt); pP = s.pitch || 0; pR = s.roll || 0; }

    // --- להבים ↔ טשטוש ---
    const w = heli ? spool * spool * 34 : spool * spool * (26 + 30 * (s.thr || 0));
    ang = (ang + w * dt) % PI2; tang = (tang + w * 4.4 * dt) % PI2;
    const k = sm(0.3, 0.68, spool), thin = 1 - 0.88 * sm(0.45, 0.72, spool), bl = spool < 0.72;
    blades.visible = heli ? bl : true;
    if (heli) { blades.rotation.y = ang; blades.scale.z = thin; if (tail) { tail.visible = spool < 0.6; tail.rotation.x = -tang; } } else {
      // המדחף: החרטום (החרוטון) תמיד מצויר, הלהבים — עד הטשטוש
      blades.rotation.z = -ang;
      bladesOn = bl;
    }
    disc.visible = k > 0.01; blur.opacity = k * (heli ? 1 : 0.75 + 0.25 * (s.thr || 0));
    if (disc.visible) { const slow = (s.t || 0) * 2.1; if (heli) { disc.rotation.y = slow % PI2; tailDisc.rotation.x = (-slow * 1.7) % PI2; } else disc.rotation.z = (-slow * 1.3) % PI2; }
    if (tailDisc) tailDisc.visible = disc.visible;
    if (heli) { // הדיסק נוטה מעט לכיוון הפיקוד, ומתרומם (קונוס) כשיש עומס
      head.rotation.x = dampK(head.rotation.x, clamp((s.pitch || 0) * 0.22 + rateP * 0.05, -0.085, 0.07), 6, dt); head.rotation.z = dampK(head.rotation.z, clamp((s.roll || 0) * 0.14 + rateR * 0.05, -0.07, 0.07), 6, dt);
    }

    // --- הגאי המטוס ---
    if (ctrl && !s.far) {
      const fly = !s.ground, v = s.vf || 0;
      const ail = clamp(rateR * 0.55, -0.38, 0.38), el = clamp(rateP * 0.6 + (s.pitch || 0) * 0.35, -0.42, 0.42) * (fly || v > 8 ? 1 : 0.4);
      fl = dampK(fl, fly && v < 41 ? 0.55 * sm(41, 30, v) : spool > 0.3 && !fly && v > 6 ? 0.18 : 0, 1.2, dt);
      deflect('flap', fl); deflect('ailR', -ail); deflect('ailL', ail); deflect('elev', -el); deflect('rud', clamp(-(s.yawR || 0) * 0.55, -0.4, 0.4));
    }

    // --- התא (רק כשרואים אותו) ---
    dashMesh.visible = !s.far && camD < 12;
    if (dashMesh.visible) {
      s = Object.assign(_st, s); s.stickP = clamp(heli ? -(s.pitch || 0) * -2.4 + rateP * 0.6 : (s.pitch || 0) * 1.5 + rateP * 0.8, -1, 1); s.stickR = clamp(-rateR * 0.8 - (s.roll || 0) * 0.7, -1, 1);
      dash.update(s);
    }
  }
  const _st = {}; let bladesOn = true;
  // המדחף: מעל סף הטשטוש מציירים רק את החרוטון (טווח ציור — הגאומטריה משותפת, ולכן לפני כל ציור)
  if (!heli) blades.onBeforeRender = blades.onBeforeShadow = () => { K.rotor.setDrawRange(0, bladesOn ? Infinity : K.spin); };

  function lights({ on, night, landing, t }) {
    blur.color.setScalar(1 - 0.85 * clamp(night || 0, 0, 1)); // הדיסק לא מואר — בלילה מחשיכים אותו
    glow.visible = !!on; if (!on) return;
    const n = clamp(night || 0, 0, 1), T = (t || 0) % 60;
    glowMat.uniforms.uNight.value = n;
    L[0] = L[1] = 0.55 + 0.65 * n; L[2] = 0.45 + 0.55 * n;
    const b = Math.max(0, Math.sin(T * PI2 * 0.85)); L[3] = (0.8 + 0.9 * n) * b * b * b; // המהבהב האדום — כמעט פעם בשנייה, בלי קפיצות
    const p = T % 1.35; L[4] = p < 0.09 || (p > 0.2 && p < 0.29) ? 1.3 + 0.9 * n : 0; // סטרוב כפול
    L[5] = landing ? 0.8 + 0.6 * n : 0; glowMat.uniforms.uBeam.value = landing ? 0.8 : 0;
  }
  return dressBase({
    group, paint, anim, lights,
    cockpit(on) { force = on == null ? null : !!on; },
    dispose() {
      // רק מה ששייך למופע. התכונות המשותפות (צבע, uv…) יוצאות מהגאומטריה קודם — אחרת three מוחק את המאגרים שלהן גם לשאר המופעים
      const own = (g, keep) => { for (const k of Object.keys(g.attributes)) if (!keep.includes(k)) g.deleteAttribute(k); g.dispose(); };
      own(dash.g, ['position']); if (ctrlG) own(ctrlG, ctrlG.userData.own ? ['position', 'normal', 'aPaint'] : ['position', 'normal']);
      paint.dispose(); blur.dispose(); glowMat.dispose();
    },
  }, info.air, { body: skin, ctrl }, { accent, logo });
}
