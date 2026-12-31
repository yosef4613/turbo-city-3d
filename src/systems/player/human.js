// בונה הדמויות של המשחק — יוסף, דמויות הסיפור, הנוסעים והאנשים שבתוך המבנים: רשת אחת, חומר אחד, קריאת ציור אחת לדמות.
// גוף: לופטים עם פרופורציות אמיתיות (כתפיים משופעות שהשרוול יוצא מהן, מותן, אגן, מכנס עם נפילה על הנעל), מיפוי לטקסטורת הקפלים
// המשותפת (cloth_tex.js), בגדים כשכבות אמיתיות (ז'קט פתוח עם דש, אפודה, סרבל, מדים), צווארון מתקפל, ידיים עם חמש עצמות אצבע.
// הראש — head.js. האביזרים — npc/acc.js. מרחב הדמות: Y למעלה, מבט אל ‎-Z, ימין = ‎+X, הקרקע ב-0.
import { BOLT_PTS } from '../../shared/turbo_logo.js';
import * as THREE from 'three';
import { DIM, JOINT, PARENT, BONES, FACE_BONES, HAND_BONES, ALL_BONES, B } from './rig.js';
import {
  MAT_CLOTH, MAT_SKIN, MAT_GLOSS, SEL, Builder, loft, blob, grid, tube, mirror, chainW, flip, smooth, gauss, clamp01, lin, mix, mixc, mulc,
  fixWindingFn, fixFacing, fixWindingRadial, computeNormals,
} from './npc/mesh.js';
import { clothUv } from './cloth_data.js';
import { HEAD_GRIDS, FACE_S } from './human_prep.js';
import { buildHead, headTextureSteps, headPixels, releaseHeadTexture, HEAD_O } from './head.js';
import { takeMaterial, giveMaterial } from './human_mat.js';
import { addAccessories, headset } from './npc/acc.js';

const TAU = Math.PI * 2;
// רמות הפירוט: 0 — קרוב (עד ~14 מ'), 1 — רחוק, 'y' — יוסף (הראש צפוף יותר)
export const QUALITY = {
  y: { torso: 26, arm: 12, leg: 12, head: HEAD_GRIDS.y, eye: true, hand: 2, detail: true, S: FACE_S, shoe: 8, neck: 12, phones: true },
  0: { torso: 20, arm: 10, leg: 10, head: HEAD_GRIDS[0], eye: true, hand: 1, detail: true, S: FACE_S, shoe: 6, neck: 10 },
  1: { torso: 14, arm: 7, leg: 7, head: HEAD_GRIDS[1], eye: false, hand: 0, detail: false, S: FACE_S, shoe: 6, neck: 8 },
  2: { torso: 8, arm: 5, leg: 5, head: [12, 9, false], eye: false, hand: 0, detail: false, S: FACE_S, shoe: 4, neck: 6, far: true }, // רק לחדרים פנימיים, מ-8 מ' והלאה (rooms/kit_people.js)
};
const JACKETS = new Set(['suit', 'captain_jacket', 'sport_jacket']);

export function normLook(look = {}) {
  const o = look.outfit || {};
  const hair = { style: 'short', color: '#2e241d', ...(look.hair || {}) };
  const age = look.age || 35, height = look.height || 1.78;
  return {
    height, age, child: clamp01((1.62 - height) / 0.4) * (age < 17 ? 1 : 0),
    build: { width: 1, belly: 0, shoulders: 1, ...(look.build || {}) },
    skin: look.skin || '#cf9f80', hair,
    brows: { thick: 0.6, color: hair.color || '#1e1713', ...(look.brows || {}) },
    beard: { style: 'none', color: hair.color || '#2e241d', length: 1, ...(look.beard || {}) },
    glasses: look.glasses || null,
    face: { jaw: 1, nose: 'straight', cheeks: 0.4, wrinkles: 0, ...(look.face || {}) },
    outfit: { top: 'shirt', shirt: '#f1f0eb', main: '#3a404b', trousers: '#3a404b', trim: '#2a2a2a', shoes: '#1c1512', ...o },
    accessories: new Set(look.accessories || []),
  };
}

// ---------- הדמות: שלד + רשתות ----------
export function buildHuman(look, opts) {
  const g = buildHumanSteps(look, opts);
  for (;;) { const r = g.next(); if (r.done) return r.value; }
}
// אותה בנייה בחלקים קטנים (yield כל ~1–4 מ"ש): לקהל שנבנה ברקע. הערך המוחזר — הדמות.
// for (const g = buildHumanSteps(look); !(r = g.next()).done;) … ; דמות שננטשה באמצע לא משאירה כלום על הכרטיס
// opts.geos — הרשתות כבר נבנו ב-Worker (core/interior_jobs.js 'npc.geo'); opts.facePx — גם פיקסלי הפנים ('npc.all')
// opts.late — הדמות חוזרת מיד, מוכנה לתנועה ולמיקום, בלי גוף; fill({geos, facePx}) מלביש אותה כשהרשתות מגיעות מה-Worker (npc/pool.js)
export function* buildHumanSteps(lookIn = {}, { lods = [0, 1], geos = null, facePx = null, late = false, name = 'npc-' + (lookIn.id || 'char') } = {}) {
  const L = normLook(lookIn);
  const F = faceOf(L);
  if (late) geos = lods.map(emptyGeo);
  if (!geos) { geos = []; for (const lod of lods) { geos.push(yield* buildGeometry(L, F, QUALITY[lod])); yield; } }
  const bones = {};
  for (const n of ALL_BONES) { const b = new THREE.Bone(); b.name = n; bones[n] = b; }
  for (const n of BONES) {
    const j = JOINT[n], par = PARENT[n];
    if (par) { const pj = JOINT[par]; bones[n].position.set(j[0] - pj[0], j[1] - pj[1], j[2] - pj[2]); bones[par].add(bones[n]); }
    else bones[n].position.set(j[0], j[1], j[2]);
  }
  bones.root.add(bones.shade);
  const hj = JOINT.head;
  const placeFace = (pv) => { for (const n of FACE_BONES) { const p = pv[n] || HEAD_O; bones[n].position.set(p[0] - hj[0], p[1] - hj[1], p[2] - hj[2]); } };
  placeFace(geos[0].pivots);
  for (const n of FACE_BONES) bones.head.add(bones[n]);
  for (const sd of ['L', 'R']) {
    const wj = JOINT['hand' + sd], sx = sd === 'L' ? 1 : -1; // הציר מחושב לשמאל; ימין — שיקוף
    const at = (n) => { const p = HAND_PIV[n]; return [p[0] * sx, p[1], p[2]]; };
    for (const n of HAND_BONES) {
      const b = bones[n + sd], par = n === 'idx2' ? 'idx1' : n === 'fin2' ? 'fin1' : null, q = at(n);
      if (par) { const o = at(par); b.position.set(q[0] - o[0], q[1] - o[1], q[2] - o[2]); bones[par + sd].add(b); } else { b.position.set(q[0], q[1], q[2]); bones['hand' + sd].add(b); }
    }
    void wj;
  }
  bones.root.updateMatrixWorld(true);
  const skeleton = new THREE.Skeleton(ALL_BONES.map((n) => bones[n]));
  const S = QUALITY[lods[0]].S;
  let face = late ? null : yield* headTextureSteps(F, S, facePx);
  const material = takeMaterial(face);
  const root = new THREE.Group();
  root.name = name;
  const k = L.height / DIM.height;
  root.scale.setScalar(k);
  root.add(bones.root);
  const bind = new THREE.Matrix4();
  const meshes = geos.map((g, i) => {
    const mesh = new THREE.SkinnedMesh(g.geometry, material);
    mesh.name = name + '-lod' + lods[i];
    mesh.bind(skeleton, bind);
    mesh.castShadow = true; mesh.receiveShadow = true; mesh.frustumCulled = false;
    mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.95, 0), 1.3); // רק לסדר הציור. בלי זה three מחשב אותו בפריים הראשון, קודקוד־קודקוד דרך השלד
    mesh.visible = i === 0;
    root.add(mesh);
    return mesh;
  });
  let lod = 0, dead = false, bare = late;
  if (late) for (const m of meshes) m.visible = false;
  const rig = faceRig(bones);
  return {
    root, bones, skeleton, lods: meshes, material, materials: [material], single: true,
    triangles: geos.map((g) => g.geometry.index.count / 3),
    parts: geos.map((g) => g.parts), height: L.height, scale: k, build: { ...L.build },
    points: { eye: [0, HEAD_O[1] + 0.0005, -0.09], headTop: [0, geos[0].headTop, 0], mouth: [0, 1.608, -0.1] },
    props: {},
    get lod() { return lod; },
    setLod(i) { lod = Math.max(0, Math.min(meshes.length - 1, i | 0)); for (let n = 0; n < meshes.length; n++) meshes[n].visible = !bare && n === lod; },
    get bare() { return bare; },
    // מה שהגיע מה-Worker נכנס לדמות שכבר עומדת וזזה. עצמות הפנים עוברות למקומן, והמנוחה שלהן בשלד — איתן (במנוחה אין סיבובים: רק הזזה)
    fill(all) {
      if (dead || !bare) return;
      const it = headTextureSteps(F, S, all.facePx || null); let r; do r = it.next(); while (!r.done);
      face = r.value; material.map = face;
      all.geos.forEach((g, i) => { const old = geos[i]; geos[i] = g; meshes[i].geometry = g.geometry; old.geometry.dispose(); this.triangles[i] = g.geometry.index.count / 3; this.parts[i] = g.parts; });
      const pv = geos[0].pivots;
      placeFace(pv); rig.rebase();
      for (const n of FACE_BONES) { const p = pv[n] || HEAD_O; skeleton.boneInverses[skeleton.bones.indexOf(bones[n])].makeTranslation(-p[0], -p[1], -p[2]); }
      this.points.headTop[1] = geos[0].headTop;
      bare = false; this.setLod(lod);
    },
    ...rig,
    dispose() {
      if (dead) return;
      dead = true;
      for (const g of geos) g.geometry.dispose();
      skeleton.dispose(); root.removeFromParent();
      giveMaterial(material); if (face) releaseHeadTexture(face);
    },
  };
}

// גוף ריק עד שה-Worker עונה — עם אותן תכונות כמו הגוף האמיתי (npc/mesh.js): three בוחר תוכנית גם לפי normal ו-color, ובלעדיהן הודרה
// תוכנית אחרת, שהתחלפה בפריים שבו הגוף הגיע (עצירה בתחילת שיחה, no_compiles ‏npc)
const EMPTY_ATTRS = [['position', Float32Array, 3, false], ['normal', Int8Array, 4, true], ['color', Uint16Array, 4, true], ['uv', Float32Array, 2, false], ['aK', Uint8Array, 4, false], ['skinIndex', Uint8Array, 4, false], ['skinWeight', Uint16Array, 4, true]];
const emptyGeo = () => { const geometry = new THREE.BufferGeometry(); for (const [n, A, size, norm] of EMPTY_ATTRS) geometry.setAttribute(n, new THREE.BufferAttribute(new A(0), size, norm)); geometry.setIndex([]); return { geometry, pivots: {}, headTop: 1.8, parts: [] }; };

// רק הרשתות (קוד טהור, רץ גם ב-Worker)
export function buildHumanGeometry(look = {}, lods = [0, 1]) {
  const L = normLook(look), F = faceOf(L);
  return lods.map((lod) => { const g = buildGeometry(L, F, QUALITY[lod]); for (;;) { const r = g.next(); if (r.done) return { geometry: r.value.geometry, triangles: r.value.geometry.index.count / 3, pivots: r.value.pivots, headTop: r.value.headTop }; } });
}

// פיקסלי הפנים (קוד טהור, רץ גם ב-Worker)
export function buildHumanFace(look = {}, lods = [0, 1]) {
  const g = headPixels(faceOf(normLook(look)), QUALITY[lods[0]].S);
  for (;;) { const r = g.next(); if (r.done) return r.value; }
}

// הפעלת עצמות הפנים והאצבעות (בלי הקצאות)
export function faceRig(b) {
  let rest = b.brow.position.y;
  const api = {
    rebase() { rest = b.brow.position.y; }, // עצמות הפנים זזו למקומן (fill)
    // צל המגע מתחת לנעליים: 1 עומד על הקרקע … 0 באוויר / יושב ברכב
    setShade(k) { b.shade.scale.setScalar(k > 0.02 ? k : 0.0001); },
    // פה: 0 סגור … 1 פתוח
    setMouth(v) { b.jaw.rotation.x = -0.13 * clamp01(v); }, // הסנטר יורד (הציר מאחור)
    // מצמוץ: 0 פתוח … 1 סגור
    setBlink(v) { const a = -0.78 * clamp01(v); b.lidL.rotation.x = b.lidR.rotation.x = a; const e = 1 - 0.1 * clamp01(v); b.eyeL.scale.setScalar(e); b.eyeR.scale.setScalar(e); },
    // מבט העיניים ביחס לראש (רדיאנים): yaw חיובי — שמאלה (כמו סיבוב הראש ב-animator.js), pitch חיובי — למעלה
    setGaze(yaw, pitch) {
      const y = yaw < -0.45 ? -0.45 : yaw > 0.45 ? 0.45 : yaw, p = pitch < -0.25 ? -0.25 : pitch > 0.25 ? 0.25 : pitch;
      b.eyeL.rotation.set(p, y, 0); b.eyeR.rotation.set(p, y, 0);
    },
    setBrow(v) { b.brow.position.y = rest + 0.0042 * (v < -1 ? -1 : v > 1 ? 1 : v); },
    // אצבעות: curl 0 פרוסות … 1 אגרוף; thumb 0..1; point — האצבע המורה נשארת ישרה
    setHand(side, curl, thumb = curl, point = 0) {
      const s = side === 'L' ? 1 : -1;
      const c = curl - 0.3, ci = mix(curl, 0.02, point) - 0.3;
      b['fin1' + side].rotation.z = s * c * 1.75; b['fin2' + side].rotation.z = s * c * 2.1;
      b['idx1' + side].rotation.z = s * ci * 1.6; b['idx2' + side].rotation.z = s * ci * 2.1;
      const t = thumb - 0.3;
      b['thumb' + side].rotation.set(-t * 0.5, s * t * -0.9, s * t * 0.9);
    },
  };
  return api;
}

function faceOf(L) {
  // הצבעים נכתבו לתאורה הישנה: באור הצהריים של המשחק (שמש מלמעלה, ACES) הפנים בצל — מבהירים ומחממים מעט
  const up = (c, k, w = 0) => { const v = lin(c); return [Math.min(0.92, v[0] * k * (1 + w) + 0.004), Math.min(0.9, v[1] * k + 0.003), Math.min(0.9, v[2] * k * (1 - w) + 0.002)]; };
  const age = clamp01((L.age - 20) / 55), skin0 = up(L.skin, 1.22, 0.02), acc = L.accessories;
  return {
    skin: mixc(skin0, [skin0[0] * 0.96, skin0[1] * 0.93, skin0[2] * 0.92], age * 0.6),
    hairC: up(L.hair.color, 1.35), browC: up(L.brows.color, 1.1), beardC: up(L.beard.color, 1.2),
    iris: lin(L.eyes || (L.age > 60 ? '#5a4632' : ['#4a3220', '#3d2a1c', '#5b4a2c', '#46525a'][(L.height * 1000 | 0) % 4])), sclera: lin(L.age > 60 ? '#d9d2c4' : '#e6e2da'),
    hair: L.hair.style, beard: L.beard.style, brow: L.brows.thick, age, wrinkles: Math.max(L.face.wrinkles || 0, age * 0.55),
    width: 1 + (L.build.width - 1) * 0.7 + (L.build.belly || 0) * 0.05, jaw: L.face.jaw, nose: L.face.nose, cheeks: L.face.cheeks, smile: L.face.smile || 0, long: L.face.long, chin: L.face.chin,
    child: L.child, beardLen: 0.042 * (L.beard.length || 1),
    covered: acc.has('captain_hat') || acc.has('police_cap') || acc.has('hat') || acc.has('cap'),
    peyot: L.peyot === false ? 0 : acc.has('peyot') ? 0.062 : 0,
  };
}

// ---------- הידיים ----------
// מפרקים ביחס לשורש כף היד (יד שמאל, כף אל ‎+X, אגודל קדימה ‎-Z)
const HAND_PIV = { idx1: [0.002, -0.083, -0.0275], idx2: [0.012, -0.121, -0.0305], fin1: [0.002, -0.083, 0.008], fin2: [0.013, -0.122, 0.01], thumb: [0.008, -0.026, -0.024] };

function buildHands(bld, C, L, q) {
  const W = [-DIM.shoulderX, DIM.wristY, 0.01];
  const hk = (1 + (L.build.width - 1) * 0.5) * (1 - 0.14 * L.child);
  const skinC = [C.skin[0] * 0.92, C.skin[1] * 0.86, C.skin[2] * 0.82], palm = [Math.min(1, C.skin[0] * 1.05), C.skin[1] * 0.9, C.skin[2] * 0.86], nail = mixc(C.skin, [0.8, 0.56, 0.5], 0.5), kn = [C.skin[0] * 0.92, C.skin[1] * 0.78, C.skin[2] * 0.74];
  const out = [];
  const bL = (n) => B[n + 'L'];
  const push = (part, color, w) => {
    const cols = []; for (let k = 0, v = 0; k < part.p.length; k += 3, v++) { const c = color(part.p[k] - W[0], part.p[k + 1] - W[1], part.p[k + 2] - W[2], v); cols.push(c[0], c[1], c[2]); }
    out.push({ ...part, cols, w });
  };
  const at = (x, y, z) => [W[0] + x * hk, W[1] + y * hk, W[2] + z * hk];
  if (!q.hand) {
    const m = tube([[0.0, 0.02, 0, 0.019, 0.023], [0.001, -0.03, -0.002, 0.016, 0.034], [0.003, -0.085, -0.001, 0.0135, 0.039], [0.013, -0.13, -0.001, 0.0115, 0.034], [0.03, -0.165, -0.001, 0.0095, 0.026]].filter((_, n) => !q.far || n % 2 === 0).map(([x, y, z, a, b]) => ({ c: at(x, y, z), rs: a * hk, ru: b * hk })), q.far ? 4 : 6, [1, 0, 0], { bulge: 0.3 });
    push(m, (x) => (x > 0.012 ? palm : skinC), (x, y) => { const t = smooth(W[1] - 0.075, W[1] - 0.1, y); return [[B.handL, 1 - t], [bL('fin1'), t]]; });
    if (!q.far) { // האגודל: מרחוק לא רואים
      const th = tube([[0.006, -0.02, -0.022, 0.012, 0.013], [0.012, -0.052, -0.041, 0.0105, 0.0115], [0.022, -0.088, -0.05, 0.0085, 0.009]].map(([x, y, z, a, b]) => ({ c: at(x, y, z), rs: a * hk, ru: b * hk })), 5, [1, 0, 0.3], { bulge: 0.7 });
      push(th, () => skinC, [[bL('thumb'), 1]]);
    }
  } else {
    const sg = q.hand === 2 ? 11 : 8, fs = q.hand === 2 ? 6 : 5;
    // כף: שורש צר, תפיחת האגודל, שורת הפרקים
    const P = [[0, 0.046, 0.0, 0.0205, 0.0245], [0, 0.0, -0.0005, 0.0175, 0.0255], [0.001, -0.024, -0.0035, 0.0178, 0.0335], [0.001, -0.05, -0.002, 0.0155, 0.0392], [0.0008, -0.072, 0.0005, 0.0122, 0.0402], [0.0018, -0.087, 0.001, 0.0082, 0.0365]];
    const pm = tube(P.map(([x, y, z, a, b]) => ({ c: at(x, y, z), rs: a * hk, ru: b * hk })), sg, [1, 0, 0], { bulge: 0.2, n: 2.35 });
    push(pm, (x, y) => mulc(mixc(skinC, palm, smooth(0.002, 0.012, x) * smooth(0.0, -0.03, y)), 1 - 0.3 * smooth(0.012, 0.035, y)), (x, y) => { const t = smooth(DIM.wristY + 0.03, DIM.wristY - 0.012, y); return [[B.foreArmL, 1 - t], [B.handL, t]]; });
    // תפיחות
    const mound = blob({ c: at(0.009, -0.034, -0.018), r: [0.0115 * hk, 0.026 * hk, 0.0165 * hk], seg: [6, 4] });
    push(mound, (x) => (x > 0.006 ? palm : skinC), [[B.handL, 0.6], [bL('thumb'), 0.4]]);
    // אצבעות: [z, y בסיס, אורכים, רדיוס, פיזור, כיפוף, עצמות]
    const Fg = [
      [-0.0275, -0.08, [0.039, 0.024, 0.02], 0.0087, -0.06, 0.0, 'idx'],
      [-0.009, -0.084, [0.043, 0.027, 0.021], 0.009, -0.015, 0.05, 'fin'],
      [0.0095, -0.082, [0.04, 0.025, 0.02], 0.0086, 0.03, 0.1, 'fin'],
      [0.0265, -0.075, [0.031, 0.019, 0.018], 0.0076, 0.08, 0.15, 'fin'],
    ];
    for (const [fz, fy, len, r, spread, ex, bn] of Fg) {
      const cl = [0.2 + ex, 0.36 + ex, 0.24 + ex * 0.5];
      const pts = [];
      let cx = 0.0005, cy = fy + 0.012, cz = fz, ang = 0;
      const add = (k, tag) => pts.push({ c: at(cx, cy, cz), rs: r * k * hk, ru: r * k * 1.05 * hk, tag });
      add(0.8, 0); cy = fy; add(1.04, 0);
      const kr = [[0.97, 0.94], [0.92, 0.86], [0.83, 0.62]];
      for (let s = 0; s < 3; s++) {
        ang += cl[s];
        const dx = Math.sin(ang), dy = -Math.cos(ang) * Math.cos(spread), dz = -Math.cos(ang) * Math.sin(spread);
        const l = len[s];
        cx += dx * l * 0.5; cy += dy * l * 0.5; cz += dz * l * 0.5; add(kr[s][0], s);
        cx += dx * l * (s === 2 ? 0.38 : 0.5); cy += dy * l * (s === 2 ? 0.38 : 0.5); cz += dz * l * (s === 2 ? 0.38 : 0.5); add(s === 2 ? 0.72 : kr[s][1] * 1.05, s === 2 ? 3 : s + 0.5);
      }
      const part = tube(pts, fs, [1, 0, 0], { bulge: 0.75, n: 2.1 });
      const b1 = bL(bn + '1'), b2 = bL(bn + '2');
      push(part, (x, y, z, v) => {
        const ring = Math.min(pts.length - 1, v / fs | 0), k = v % fs, tp = pts[ring].tag;
        const bk = Math.cos((k / fs) * TAU); // 1 = צד כף היד
        if (tp >= 2.4 && bk < -0.3) return nail;
        if ((tp === 0.5 || tp === 1.5) && bk < 0) return kn;
        return bk > 0.4 ? palm : skinC;
      }, (x, y, z, v) => { const ring = v / fs | 0; return ring <= 1 ? [[B.handL, 0.7], [b1, 0.3]] : ring <= 2 ? [[b1, 1]] : ring === 3 ? [[b1, 0.5], [b2, 0.5]] : [[b2, 1]]; });
    }
    const T = [[0.006, -0.016, -0.017, 0.0125, 0.0145], [0.0095, -0.036, -0.031, 0.0118, 0.0128], [0.0135, -0.055, -0.0415, 0.0098, 0.0108], [0.0185, -0.073, -0.0475, 0.0096, 0.0104], [0.0245, -0.092, -0.052, 0.0072, 0.0086]];
    const tp = tube(T.map(([x, y, z, a, b]) => ({ c: at(x, y, z), rs: a * hk, ru: b * hk })), fs, [1, 0, 0.35], { bulge: 0.7 });
    push(tp, (x, y, z, v) => { const ring = v / fs | 0, bk = Math.cos(((v % fs) / fs) * TAU); return ring >= 4 && bk < -0.2 ? nail : bk > 0.4 ? palm : skinC; }, (x, y, z, v) => ((v / fs | 0) === 0 ? [[B.handL, 0.6], [bL('thumb'), 0.4]] : [[bL('thumb'), 1]]));
  }
  const RM = new Map(HAND_BONES.map((n) => [B[n + 'L'], B[n + 'R']])); RM.set(B.handL, B.handR); RM.set(B.foreArmL, B.foreArmR);
  const mw = (ws) => ws.map(([b, w]) => [RM.get(b) ?? b, w]);
  for (const o of out) {
    bld.add({ p: o.p, i: o.i, cols: o.cols, mat: MAT_SKIN, rough: 0.55, w: o.w });
    const m = mirror(o), wf = o.w;
    bld.add({ p: m.p, i: m.i, cols: o.cols, mat: MAT_SKIN, rough: 0.55, w: Array.isArray(wf) ? mw(wf) : (x, y, z, v) => mw(wf(x, y, z, v)) });
  }
}

// ---------- הרשת ----------
// [y, רוחב, קדימה, אחורה, z מרכז, nf, nb] — הגוף (גבר בחולצה)
const TORSO = [
  [1.018, 0.157, 0.104, 0.106, 0.010, 2.3, 2.4], [1.034, 0.160, 0.107, 0.109, 0.010, 2.3, 2.3], [1.05, 0.166, 0.115, 0.114, 0.010, 2.3, 2.3], [1.074, 0.171, 0.121, 0.116, 0.010, 2.3, 2.3],
  [1.115, 0.168, 0.120, 0.110, 0.008, 2.3, 2.3], [1.175, 0.166, 0.120, 0.108, 0.005, 2.35, 2.4], [1.240, 0.172, 0.124, 0.113, 0.002, 2.4, 2.5], [1.300, 0.178, 0.127, 0.119, 0.002, 2.4, 2.6],
  [1.355, 0.180, 0.123, 0.121, 0.005, 2.4, 2.6], [1.400, 0.181, 0.112, 0.118, 0.009, 2.5, 2.6], [1.434, 0.178, 0.098, 0.110, 0.013, 2.5, 2.5], [1.462, 0.163, 0.085, 0.099, 0.016, 2.5, 2.5],
  [1.484, 0.131, 0.074, 0.087, 0.018, 2.2, 2.3], [1.504, 0.090, 0.066, 0.076, 0.019, 2.1, 2.2], [1.523, 0.068, 0.060, 0.067, 0.019, 2, 2],
];
const PELVIS = [
  [1.036, 0.158, 0.105, 0.107, 0.010, 2.3, 2.3], [1.0, 0.165, 0.110, 0.115, 0.009, 2.35, 2.3], [0.96, 0.173, 0.105, 0.121, 0.007, 2.4, 2.3], [0.92, 0.174, 0.1, 0.117, 0.006, 2.4, 2.4],
  [0.885, 0.160, 0.095, 0.106, 0.006, 2.4, 2.4], [0.855, 0.120, 0.084, 0.082, 0.006, 2.3, 2.3], [0.832, 0.085, 0.062, 0.062, 0.006, 2, 2],
];

function* buildGeometry(L, F, q) {
  const O = L.outfit, top = O.top, acc = L.accessories;
  const { width, belly, shoulders } = L.build;
  const age = F.age, kid = L.child;
  const C = {
    shirt: lin(O.shirt), main: lin(O.main), trousers: lin(top === 'overalls' ? O.main : O.trousers), trim: lin(O.trim),
    shoe: lin(O.shoes), sole: lin(O.sole || (lin(O.shoes)[0] > 0.5 ? '#d9d6cf' : '#0e0c0b')),
    belt: lin(O.belt || (top === 'police_uniform' ? '#141518' : '#1d1410')), buckle: lin('#b9b4a6'),
    skin: F.skin, hair: F.hairC, brow: F.browC, beard: F.beardC, kippah: lin(O.kippah || '#101218'),
  };
  C.shirtShade = mulc(C.shirt, 0.9);
  C.lip = [C.skin[0] * 0.8, C.skin[1] * 0.55, C.skin[2] * 0.52];
  const bld = new Builder();
  let last = 0; const parts = [];
  const mark = (n) => { parts.push([n, (bld.idx.length - last) / 3]); last = bld.idx.length; };
  const D = q.detail;
  const wearsJacket = JACKETS.has(top), vest = top === 'vest', sweater = top === 'shirt_sweater', coverall = top === 'overalls', uniform = top === 'police_uniform';
  const topC = coverall || uniform ? C.main : C.shirt;

  // ===== מידות הגוף =====
  const wK = (y) => 1 + (width - 1) * 0.6 * smooth(1.5, 1.44, y) + (shoulders - 1) * 0.85 * gauss(y - 1.4, 0.07) - kid * 0.06 * gauss(y - 1.4, 0.1);
  const shape = (t) => {
    const y = t[0], k = wK(y), core = smooth(1.49, 1.44, y);
    const bl = belly * gauss(y - 1.1, 0.12), kc = 1 + (width - 1) * 0.5 * core;
    return [y, t[1] * k + bl * 0.012, t[2] * kc + bl * 0.056 + kid * 0.004 * gauss(y - 1.1, 0.1), t[3] * kc + bl * 0.006, t[4], t[5], t[6]];
  };
  const T = TORSO.map(shape), PV = PELVIS.map(shape);
  const at = (tab, y) => {
    const up = tab[0][0] < tab[tab.length - 1][0];
    let k = 0; while (k < tab.length - 2 && (up ? tab[k + 1][0] < y : tab[k + 1][0] > y)) k++;
    const a = tab[k], b = tab[k + 1], t = clamp01((y - a[0]) / (b[0] - a[0]));
    return a.map((v, n) => v + (b[n] - v) * t);
  };
  // נקודה על היקף הגוף: th — ‏0 = חזית, π/2 = ימין (‎+X), π = גב; off — מרחק החוצה
  const ringAt = (r, th, off = 0) => {
    const s = Math.sin(th), c = Math.cos(th), front = c >= 0, n = front ? r[5] : r[6], e = 2 / n;
    const x = (r[1] + off) * Math.sign(s) * Math.pow(Math.abs(s), e), z = r[4] - Math.sign(c) * ((front ? r[2] : r[3]) + off) * Math.pow(Math.abs(c), e);
    return [x, z];
  };
  const bodyAt = (y) => (y < 1.01 ? at(PV, y) : at(T, y));
  // עובי הבגד העליון (מעל החולצה)
  const shell = wearsJacket ? (top === 'sport_jacket' ? 0.011 : 0.0095) : vest ? 0.006 : sweater ? 0.0065 : 0;
  const frontZ = (x, y, off) => { const r = bodyAt(y), rx = r[1] + off, u = Math.min(0.999, Math.abs(x) / rx); return r[4] - (r[2] + off) * Math.pow(1 - Math.pow(u, r[5]), 1 / r[5]); };
  const backZ = (x, y, off) => { const r = bodyAt(y), rx = r[1] + off, u = Math.min(0.999, Math.abs(x) / rx); return r[4] + (r[3] + off) * Math.pow(1 - Math.pow(u, r[6]), 1 / r[6]); };
  // אפודה וסוודר: הכתף כמעט אופקית, ולכן שם הבד גם מורם (LIFT) ולא רק רחב יותר. מה שמונח עליו (רצועה, כיס, שפה) — באותו משטח
  const LIFT = vest || sweater ? 0.008 : 0, armOff = (y) => (LIFT ? 0.005 * smooth(1.26, 1.38, y) : 0), low = (y) => y - LIFT * smooth(1.36, 1.45, y);
  const torsoFront = (x, y) => frontZ(x, low(y), shell && y < 1.47 ? shell + armOff(y) : 0);
  const torsoBack = (x, y) => backZ(x, low(y), shell && y < 1.47 ? shell + armOff(y) : 0);

  const torsoW = chainW([[B.neck, 9], [B.chest, DIM.neckY + 0.005, 0.02], [B.spine, DIM.chestY - 0.03], [B.hips, DIM.spineY - 0.04]], 0.06);
  const bodyW = (x, y) => {
    const ws = torsoW(y);
    if (y > 1.45) { const f = smooth(0.1, 0.055, Math.abs(x)); for (const e of ws) if (e[0] === B.neck) { ws.push([B.chest, e[1] * (1 - f)]); e[1] *= f; break; } }
    // הכתף נעה מעט עם הזרוע
    const sh = 0.22 * smooth(0.12, 0.175, Math.abs(x)) * smooth(1.3, 1.4, y);
    if (sh > 0.01) { for (const e of ws) e[1] *= 1 - sh; ws.push([x < 0 ? B.upperArmL : B.upperArmR, sh]); }
    return ws;
  };
  const tw = chainW([[B.chest, 9], [B.spine, DIM.chestY - 0.03], [B.hips, DIM.spineY - 0.04]], 0.06);

  const P0 = vest || sweater; // בגד בלי שרוולים: אזור הכתפיים של החולצה גלוי
  // ===== פלג הגוף העליון (חולצה / סרבל / מדים) =====
  const aoBody = (x, y, z) => (1 - 0.3 * smooth(0.12, 0.175, Math.abs(x)) * smooth(1.18, 1.34, y) * (1 - smooth(1.38, 1.42, y))) * (1 - 0.13 * gauss(y - 1.046, 0.014)) * (1 - 0.2 * smooth(1.49, 1.515, y));
  {
    const seg = q.torso, rows = D ? T : T.filter((_, n) => n % 2 === 0 || n === T.length - 1);
    const g = grid(rows.length - 1, seg, (j, k) => { const r = rows[j], th = (k / seg) * TAU, p = ringAt(r, th); return [p[0], r[0], p[1]]; }, (j, k) => clothUv('shirt', k / seg, rows[j][0]), (x, y) => [0, y, 0.01]);
    // כשיש בגד מעל — מציירים רק את מה שנראה (החזית)
    if (shell) { // מתחת לבגד עליון רואים רק את החזית: בלי הגב
      const keep = []; const cut = Math.round(seg * 0.2);
      for (let k = 0; k < g.i.length; k += 3) {
        const a = Math.min(g.i[k], g.i[k + 1], g.i[k + 2]), m = a % (seg + 1), y = rows[a / (seg + 1) | 0][0];
        const c = y > 1.42 && wearsJacket && y < 1.47 ? cut >> 1 : cut; // בגובה הכתפיים — רק הפתח עצמו
        if (m < c || m >= seg - c || y > (wearsJacket ? 1.475 : 1.42) || (P0 && y > 1.33)) keep.push(g.i[k], g.i[k + 1], g.i[k + 2]);
      }
      g.n = computeNormals(g.p, g.i); g.i = keep;
    }
    bld.add({ ...g, mat: MAT_CLOTH, w: bodyW, color: (x, y, z) => mulc(top === 'sport_jacket' && y > 1.47 ? C.main : topC, aoBody(x, y, z)) });
  }
  mark('גו'); yield;
  // ===== אגן =====
  {
    const seg = D ? q.torso - 4 : q.torso;
    const PR = wearsJacket && top !== 'sport_jacket' ? PV.slice(2) : PV; // מתחת לז'קט המותן מוסתרת
    const g = grid(PR.length - 1, seg, (j, k) => { const r = PR[j], p = ringAt(r, (k / seg) * TAU); return [p[0], r[0], p[1]]; }, (j, k) => [0.75 + 0.02 * Math.cos((k / seg) * TAU), 0.9 + 0.02 * j / PV.length], (x, y) => [0, y, 0.01]);
    const pc = C.trousers, gn = g.n || computeNormals(g.p, g.i);
    // הנורמלים בתחתית מיושרים קדימה/אחורה — בלי משולש כהה בין הרגליים
    for (let k = 0; k < gn.length; k += 3) { const f = smooth(0.96, 0.9, g.p[k + 1]); if (gn[k + 1] < 0) gn[k + 1] *= 1 - 0.85 * f; const l = Math.hypot(gn[k], gn[k + 1], gn[k + 2]) || 1; gn[k] /= l; gn[k + 1] /= l; gn[k + 2] /= l; }
    bld.add({ p: g.p, i: g.i, n: gn, mat: MAT_CLOTH, rough: 0.9, color: (x, y, z) => mulc(pc, (1 - 0.16 * smooth(0.88, 0.835, y)) * (1 - 0.12 * gauss(x, 0.01) * smooth(1.0, 0.9, y))),
      w: (x, y) => { const lw = 0.55 * smooth(0.95, 0.86, y); const r = smooth(-0.05, 0.05, x); return [[B.hips, 1 - lw], [B.thighL, lw * (1 - r)], [B.thighR, lw * r]]; } });
  }
  mark('אגן'); yield;
  // ===== חגורה =====
  if (!coverall && !vest && !sweater && top !== 'sport_jacket') {
    const seg = D ? q.torso : q.far ? 8 : 10, H = [1.012, 1.013, 1.045, 1.046], off = [0.001, 0.0048, 0.0048, 0.001];
    const g = grid(3, seg, (j, k) => { const r = bodyAt(H[j]); const p = ringAt(r, (k / seg) * TAU, off[j]); return [p[0], H[j], p[1]]; }, null, (x, y) => [0, y, 0.01]);
    if (!(wearsJacket && !D)) bld.add({ p: g.p, i: g.i, mat: MAT_CLOTH, rough: 0.5, color: C.belt, w: [[B.hips, 1]] });
    if (D && !wearsJacket) {
      const bz = frontZ(0, 1.029, 0.0055);
      const bk = blob({ c: [0, 1.029, bz], r: [0.019, 0.0155, 0.003], n: 4, seg: [8, 4] });
      bld.add({ ...bk, mat: MAT_GLOSS, color: C.buckle, w: [[B.hips, 1]] });
      const bi = blob({ c: [0.003, 1.029, bz - 0.0014], r: [0.0125, 0.0095, 0.0025], n: 4, seg: [8, 4] });
      bld.add({ ...bi, mat: MAT_CLOTH, rough: 0.5, color: mulc(C.belt, 0.9), w: [[B.hips, 1]] });
    }
  }

  // ===== עזרים לפרטים (גם לאביזרים) =====
  const strip = (path, half, { lift = 0.0028, back = false, color, mat = MAT_CLOTH, rough, w = (x, y) => tw(y) } = {}) => {
    const p = [], idx = [];
    for (let j = 0; j < path.length; j++) {
      const [x, y] = path[j], nx = path[Math.min(path.length - 1, j + 1)], px = path[Math.max(0, j - 1)];
      let dx = nx[0] - px[0], dy = nx[1] - px[1]; const l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l;
      for (const s of [-1, 0, 1]) { const xx = x - dy * half * s, yy = y + dx * half * s; p.push(xx, yy, back ? torsoBack(xx, yy) + lift : torsoFront(xx, yy) - lift - (s === 0 ? 0.0005 : 0)); }
    }
    for (let j = 0; j < path.length - 1; j++) for (let k = 0; k < 2; k++) { const a = j * 3 + k; idx.push(a, a + 1, a + 3, a + 1, a + 4, a + 3); }
    fixFacing(p, idx, [0, 0, back ? 1 : -1]);
    bld.add({ p, i: idx, mat, rough, color, w });
  };
  const patch = (x0, x1, y0, y1, color, n = 4) => {
    const g = grid(n, n, (j, k) => { const x = x0 + ((x1 - x0) * k) / n, y = y0 + ((y1 - y0) * j) / n; return [x, y, torsoFront(x, y) - 0.0026]; });
    fixFacing(g.p, g.i, [0, 0, -1]);
    bld.add({ p: g.p, i: g.i, mat: MAT_CLOTH, w: [[B.chest, 1]], color: (x, y) => color(x, y, Math.min(x - x0, x1 - x, y - y0, y1 - y)) });
  };
  const button = (x, y, col, r = 0.0052, off = 0.0016) => {
    const g = grid(1, 6, (j, k) => { const a = (k / 6) * TAU, rr = j ? r * 0.72 : r; return [x + Math.cos(a) * rr, y + Math.sin(a) * rr, torsoFront(x, y) - off - (j ? 0.0016 : 0)]; });
    const ci = g.p.length / 3; g.p.push(x, y, torsoFront(x, y) - off - 0.0012);
    for (let k = 0; k < 6; k++) g.i.push(7 + k, 8 + k, ci);
    fixFacing(g.p, g.i, [0, 0, -1]);
    bld.add({ p: g.p, i: g.i, mat: MAT_GLOSS, rough: 0.35, color: col, w: () => tw(y) });
  };
  // תג הזהב של צוות טורבו (goals: השלמת המשימה המיוחדת של דרגה 5 במקצוע): מגן זהב על רקע כחול עם כוכב, ונקודת זהב לכל מקצוע נוסף
  const fan = (pts, cx, cy, off, col, rough) => {
    const p = [cx, cy, torsoFront(cx, cy) - off], i = []; for (const [x, y] of pts) p.push(cx + x, cy + y, torsoFront(cx + x, cy + y) - off);
    for (let k = 0; k < pts.length; k++) i.push(0, 1 + k, 1 + ((k + 1) % pts.length));
    fixFacing(p, i, [0, 0, -1]); bld.add({ p, i, mat: MAT_GLOSS, rough, color: col, w: [[B.chest, 1]] });
  };
  if (O.emblem && !q.far) { // הסמל של טורבו על חולצת הצוות (מול תג הזהב)
    const x = 0.082, y = 1.3, disc = (r) => Array.from({ length: 12 }, (_, k) => [Math.cos(k * 0.5236) * r, Math.sin(k * 0.5236) * r]);
    fan(disc(0.033), x, y, 0.0032, lin('#15161a'), 0.4); fan(disc(0.03), x, y, 0.0042, lin('#d6d9de'), 0.25); fan(disc(0.0245), x, y, 0.005, lin('#e07f0a'), 0.3);
    fan(BOLT_PTS.map(([a, b]) => [-a * 0.031, b * 0.031]), x, y, 0.006, lin('#fff6c8'), 0.3);
  }
  if (O.crewBadge > 0 && !q.far && top === 'shirt') {
    const bx = -0.082, by = 1.3, sh = (k) => [[-0.029, 0.031], [0, 0.038], [0.029, 0.031], [0.029, -0.004], [0.018, -0.026], [0, -0.038], [-0.018, -0.026], [-0.029, -0.004]].map(([x, y]) => [x * k, y * k]);
    fan(sh(1.12), bx, by, 0.0032, lin('#1c2f55'), 0.4); fan(sh(0.94), bx, by, 0.0046, lin('#f0b21c'), 0.22); fan(sh(0.72), bx, by, 0.0052, lin('#ffd257'), 0.2);
    fan(Array.from({ length: 10 }, (_, k) => { const a = (k * Math.PI) / 5, r = k % 2 ? 0.0078 : 0.018; return [Math.sin(a) * r, Math.cos(a) * r]; }), bx, by + 0.002, 0.0062, lin('#fffbe6'), 0.25);
    for (let k = 1; k < Math.min(6, O.crewBadge); k++) { const x = bx - 0.026 + (k - 1) * 0.013; button(x, by - 0.055, lin('#1c2f55'), 0.0068, 0.0024); button(x, by - 0.055, lin('#ffd257'), 0.0046, 0.0044); }
  }
  if (top === 'colorful_shirt') for (const [x0, c, w] of [[0.045, C.main, 0.015], [0.105, C.trim, 0.013]]) for (const sx of [-1, 1]) for (const back of [false, true]) {
    const pth = []; for (let y = 1.064; y <= 1.455; y += D ? 0.055 : 0.1) pth.push([sx * x0, Math.min(y, x0 > 0.1 ? 1.43 : 1.455)]);
    strip(pth, w, { lift: 0.003, back, color: (x, y, z) => mulc(c, aoBody(x, y, z)) });
  }
  if (D) {
    if (top === 'shirt' || top === 'colorful_shirt' || uniform) for (const y of [1.418, 1.335, 1.252, 1.169, 1.086]) button(0, y, uniform ? lin('#c9ced6') : top === 'colorful_shirt' ? lin('#f1f1ee') : mulc(C.shirt, 0.86));
    if (vest || sweater || wearsJacket) for (const y of F.beard === 'full' || acc.has('scarf') ? [1.28] : [1.44, 1.36, 1.28]) { const z = frontZ(0, y, 0) - 0.0016; const b = blob({ c: [0, y, z], r: [0.0048, 0.0048, 0.0014], seg: [6, 2] }); if (!acc.has('tie')) bld.add({ ...b, mat: MAT_GLOSS, rough: 0.35, color: mulc(C.shirt, 0.84), w: () => tw(y) }); }
  }

  mark('חגורה ופרטים'); yield;
  // ===== בגד עליון: ז'קט / אפודה / סוודר — מעטפת אמיתית עם פתח, עובי ודש =====
  if (shell) {
    const P = {
      suit: { hem: O.long ? 0.56 : 0.815, yB: 1.15, x0: 0.074, over: 0.012, cut: 0.05, flare: O.long ? 0.05 : 0.026, lapel: 0.052 },
      captain_jacket: { hem: 0.83, yB: 1.27, x0: 0.066, over: 0.03, cut: 0.0, flare: 0.022, lapel: 0.046 },
      sport_jacket: { hem: 1.0, yB: 1.4, x0: 0.05, over: 0.002, cut: 0, flare: -0.004, lapel: 0 },
      vest: { hem: 1.0, yB: 1.2, x0: 0.078, over: 0.008, cut: 0.03, flare: 0.002, lapel: 0, arm: true },
      shirt_sweater: { hem: 1.01, yB: 1.3, x0: 0.07, over: 0.0, cut: 0, flare: -0.004, lapel: 0, arm: true },
    }[top];
    const yTop = top === 'sport_jacket' ? 1.512 : 1.497, bk = wearsJacket ? 0.024 : 0.006;
    const hipR = at(PV, 0.92), wR = at(T, 1.075);
    // היקף הבגד: מהמותן יורד חלק אל הירכיים (בלי "תפר" במותן)
    const bodySh = (y) => { if (y >= 1.075) return at(T, y); const t = smooth(1.09, 0.9, y); return wR.map((v, n) => (n ? Math.max(mix(v, hipR[n], t), n === 2 ? v * 0.97 : 0) : y)); };
    // חצי פתח החזית לפי y (מטרים מהמרכז; שלילי = חופף)
    const edge = (y) => {
      if (y > P.yB) return P.x0 * Math.pow((y - P.yB) / (yTop - P.yB), 0.82) - P.over * (1 - smooth(P.yB, P.yB + 0.03, y));
      return -P.over + P.cut * Math.pow(smooth(P.yB - 0.06, P.hem, y), 1.6);
    };
    const ys = [];
    const NR = D ? 14 : 7;
    for (let j = 0; j <= NR; j++) ys.push(P.hem + (yTop - P.hem) * Math.pow(j / NR, 0.96));
    const seg = D ? q.torso : q.far ? 8 : 12;
    const off = (y) => shell + armOff(y) + (P.flare > 0 ? P.flare * Math.pow(smooth(1.04, P.hem, y), 1.2) : P.flare * smooth(1.05, 1.01, y)) + (top === 'sport_jacket' ? 0.012 * gauss(y - 1.075, 0.03) : 0);
    const surf = (y, th, o2) => {
      const r = bodySh(y);
      const p = ringAt(r, th, off(y) + o2);
      return [p[0], y + bk * smooth(1.43, yTop, y) * (0.5 - 0.5 * Math.cos(th)), p[1]];
    };
    // הזווית שבה x = e בחזית
    const thOf = (y, e) => { const r = bodySh(y); const u = Math.min(0.98, Math.abs(e) / (r[1] + off(y))); return Math.sign(e) * Math.asin(Math.pow(u, r[5] / 2)); };
    const lay = (side, o2, back) => {
      // מהשפה הקדמית של צד אחד, סביב הגב, אל השפה השנייה (th: ‏e … 2π−e)
      const g = grid(NR, seg, (j, k) => {
        const y = ys[j], a0 = thOf(y, edge(y)), t = k / seg, tt = t + 0.35 * Math.sin(TAU * t) / TAU * -1;
        const th = a0 + (TAU - 2 * a0) * tt;
        const yy = y; // קו הצוואר: מאחור גבוה
        const q2 = surf(yy, th, o2 + (k === 0 ? 0.0012 : k === seg ? -0.0006 : 0));
        if (P.arm && y > 1.29) { // פתח השרוול של האפודה: הכתפיים נעצרות לפני הזרוע
          // הבד נגמר על פני הגוף עצמו: מה שמעבר לקו מתקפל אל השפה, קדימה או אחורה — ולא נכנס מתחת לחולצה
          const lim = mix(0.19, 0.15, smooth(1.29, 1.4, y)) * wK(y), r = bodySh(y); if (Math.abs(q2[0]) > lim) { q2[2] = (q2[2] < r[4] ? frontZ : backZ)(lim, y, off(y) + o2); q2[0] = Math.sign(q2[0]) * lim; }
          q2[1] += LIFT * smooth(1.36, 1.45, y);
        }
        return q2;
      }, (j, k) => clothUv('jacket', k / seg, ys[j]), (x, y) => [0, y, 0.01]);
      if (back) g.i = flip(g.i);
      return g;
    };
    const jc = C.main;
    const jw = (x, y) => {
      const ws = bodyW(x, y);
      const lw = 0.62 * smooth(0.98, 0.8, y); // שולי הז'קט הולכים עם הירכיים
      if (lw > 0.01) { for (const e of ws) e[1] *= 1 - lw; const r = smooth(-0.09, 0.09, x); ws.push([B.thighL, lw * (1 - r)], [B.thighR, lw * r]); }
      return ws;
    };
    const outC = (x, y, z) => mulc(jc, aoBody(x, y, z) * (top === 'sport_jacket' && y < 1.04 ? 0.78 : 1) * (sweater && y < 1.045 ? 0.8 : 1));
    bld.add({ ...lay(1, 0), mat: MAT_CLOTH, rough: wearsJacket ? 0.82 : 0.9, w: jw, color: outC });
    // הצד הפנימי (נראה בפתח ובשוליים) — דק יותר
    if (D) { const inn = lay(1, -0.0035, true); const fr = 4; { const kp = []; for (let k = 0; k < inn.i.length; k += 3) { const m = Math.min(inn.i[k], inn.i[k + 1], inn.i[k + 2]), c0 = m % (seg + 1), r0 = m / (seg + 1) | 0; if (c0 < fr || c0 >= seg - fr || r0 < 2) kp.push(inn.i[k], inn.i[k + 1], inn.i[k + 2]); } inn.i = kp; } bld.add({ p: inn.p, i: inn.i, mat: MAT_CLOTH, w: jw, color: mulc(jc, 0.55) }); }
    // שפת הפתח (עובי)
    if (D) for (const s of [1, -1]) {
      const g = grid(NR, 1, (j, k) => { const y = ys[j], a = s * thOf(y, edge(y)); return surf(y, s > 0 ? a : TAU + a, (k ? -0.0035 : (s > 0 ? 0.0012 : -0.0006))); });
      fixWindingFn(g.p, g.i, (x, y, z) => [x + s * 0.03, y, z + 0.004]);
      bld.add({ p: g.p, i: g.i, mat: MAT_CLOTH, w: jw, color: mulc(jc, 0.85) });
    }
    // דש: רצועה מתקפלת לאורך הפתח, עם חריץ (נוץ')
    if (P.lapel) for (const s of [1, -1]) {
      const NL = D ? 10 : 5, y0 = P.yB + 0.004, y1 = 1.487;
      const wd = (t) => P.lapel * (t < 0.72 ? 0.12 + 1.0 * Math.pow(t / 0.72, 0.75) : t < 0.76 ? 0.72 : 0.95 - 0.35 * (t - 0.76) / 0.24);
      const g = grid(NL, 2, (j, k) => {
        const t = j / NL, y = y0 + (y1 - y0) * t, e = edge(y), x = e + wd(t) * (k / 2);
        const yy = y + (k / 2) * 0.012 * smooth(0.5, 0.74, t);
        const a = thOf(yy, x), r = surf(yy, s > 0 ? a : TAU - a, 0.0016 + 0.0042 * Math.sin((k / 2) * 2.2) + 0.002);
        return r;
      });
      fixFacing(g.p, g.i, [0, 0, -1]);
      bld.add({ p: g.p, i: g.i, mat: MAT_CLOTH, rough: 0.72, w: jw, color: (x, y, z) => mulc(jc, 1.12) });
      if (D) { // הצל שמתחת לדש
        const g2 = grid(NL, 1, (j, k) => { const t = j / NL, y = y0 + (y1 - y0) * t, x = edge(y) + wd(t) + k * 0.006 - 0.001, yy = y + 0.012 * smooth(0.5, 0.74, t), a = thOf(yy, x); return surf(yy, s > 0 ? a : TAU - a, 0.0008); });
        fixFacing(g2.p, g2.i, [0, 0, -1]);
        bld.add({ p: g2.p, i: g2.i, mat: MAT_CLOTH, w: jw, color: mulc(jc, 0.55) });
      }
    }
    if (D) {
      if (top === 'suit') { button(0.004, P.yB - 0.012, mulc(jc, 0.45), 0.0072, 0.003); button(0.004, P.yB - 0.1, mulc(jc, 0.45), 0.0072, 0.003); }
      if (top === 'captain_jacket') for (const y of [1.24, 1.15, 1.06]) for (const x of [-0.052, 0.052]) button(x, y, lin('#d9b24c'), 0.0085, 0.002);
      if (vest) for (const y of [1.175, 1.125, 1.075, 1.03]) button(0.002, y, mulc(jc, 0.4), 0.0058, 0.0024);
      if (top === 'suit' || vest) patch(-0.125, -0.07, 1.332, 1.341, () => mulc(jc, 0.72), 2);
      if (sweater) { const e = []; for (let j = 0; j <= 9; j++) { const y = 1.3 + 0.19 * j / 9; e.push([edge(y) + 0.004, y]); } for (const s of [1, -1]) strip(e.map(([x, y]) => [s * x, y]), 0.0055, { lift: 0.0015, color: C.trim }); }
      if (top === 'sport_jacket') {
        const pth = []; for (let y = 1.02; y <= 1.4; y += 0.04) pth.push([0, y]);
        strip(pth, 0.005, { lift: 0.002, color: lin('#c9ccd0'), mat: MAT_GLOSS });
        for (const s of [1, -1]) strip([[s * 0.06, 1.12], [s * 0.095, 1.07]], 0.004, { lift: 0.002, color: mulc(jc, 0.6) });
      }
    }
  }
  mark('מעטפת'); yield;
  if (coverall && D) {
    const pth = []; for (let y = 0.95; y <= 1.47; y += 0.04) pth.push([0, y]);
    strip(pth, 0.004, { lift: 0.0022, color: lin('#8d9196'), mat: MAT_GLOSS });
    patch(-0.12, -0.045, 1.265, 1.35, (x, y, e) => mulc(C.main, e < 0.004 ? 0.7 : y > 1.33 ? 0.86 : 0.97));
    patch(0.045, 0.11, 1.31, 1.34, (x, y, e) => (e < 0.003 ? mulc(C.trim, 0.9) : lin('#ece8df')));
  }
  if (uniform && D) {
    for (const s of [-1, 1]) patch(s < 0 ? -0.125 : 0.04, s < 0 ? -0.04 : 0.125, 1.26, 1.345, (x, y, e) => mulc(C.main, (e < 0.0035 ? 0.74 : 0.97) * (y > 1.325 ? 0.86 : 1)));
    patch(0.05, 0.11, 1.36, 1.38, () => lin('#1c2230'), 2);
  }
  if (coverall) { // חגורת בד
    const seg = D ? q.torso : q.far ? 8 : 10, H = [1.015, 1.016, 1.05, 1.051], of = [0.001, 0.0045, 0.0045, 0.001];
    const g = grid(3, seg, (j, k) => { const p = ringAt(bodyAt(H[j]), (k / seg) * TAU, of[j]); return [p[0], H[j], p[1]]; }, null, (x, y) => [0, y, 0.01]);
    bld.add({ p: g.p, i: g.i, mat: MAT_CLOTH, color: mulc(C.main, 0.86), w: [[B.hips, 1]] });
  }
  // עניבה
  if (acc.has('tie')) {
    const y1 = 1.482, y0 = 1.09, N = D ? 9 : 4;
    const g = grid(N, 2, (j, k) => { const t = j / N, y = y1 + (y0 - y1) * t, w = 0.0115 + 0.021 * Math.pow(t, 0.8) * (t > 0.96 ? 0.35 : 1), x = (k - 1) * w; return [x, y, frontZ(x * 0.6, y, 0) - 0.0052 - (k === 1 ? 0.0028 : 0)]; });
    fixFacing(g.p, g.i, [0, 0, -1]);
    bld.add({ p: g.p, i: g.i, mat: MAT_CLOTH, rough: 0.5, w: (x, y) => tw(y), color: (x, y) => mulc(C.trim, 0.9 + 0.18 * (Math.sin((x + y) * 420) > 0.4 ? 1 : 0)) });
  }

  mark('פרטים2'); yield;
  // ===== צווארון: פס עומד + עלה מתקפל עם חודים =====
  {
    const seg = D ? (q.hand === 2 ? 20 : 16) : q.far ? 6 : 10, col = coverall || uniform || top === 'sport_jacket' ? C.main : top === 'colorful_shirt' ? C.trim : C.shirt;
    const stand = top === 'sport_jacket';
    const gap = acc.has('tie') ? 0.13 : 0.2; // הפתח מלפנים (רדיאנים מכל צד)
    // מסלול סביב הצוואר: a = ‎-1..1 (0 = עורף)
    const ringP = (a, r, y) => { const th = Math.PI + a * (Math.PI - gap); return [Math.sin(th) * r * 1.0, y, 0.0165 - Math.cos(th) * r * (Math.cos(th) > 0 ? 0.98 : 1.0)]; };
    const yTop = (a) => 1.566 - 0.036 * Math.pow(Math.abs(a), 1.7), yBot = (a) => 1.522 - 0.036 * Math.pow(Math.abs(a), 1.6);
    const cw = (x, y, z) => { const t = smooth(1.5, 1.555, y) * 0.75; return [[B.neck, t], [B.chest, 1 - t]]; };
    const lay = [];
    lay.push([(j, k) => { const a = -1 + (2 * k) / seg, t = j / 1; return ringP(a, 0.0665 - 0.004 * t, yBot(a) + (yTop(a) - yBot(a)) * t); }, 1, 0.8, true]); // פנים העומד
    if (stand) lay.push([(j, k) => { const a = -1 + (2 * k) / seg, t = j / 1; return ringP(a, 0.0735 - 0.004 * t, yBot(a) - 0.014 + (yTop(a) - yBot(a) + 0.016) * t); }, 1, 1, false]);
    else lay.push([(j, k) => {
      // העלה: מהקפל למעלה, החוצה ולמטה; בחזית — חודים
      const a = -1 + (2 * k) / seg, t = j / 3, tip = Math.pow(smooth(0.52, 1, Math.abs(a)), 1.5);
      const y = yTop(a) + 0.0015 - t * (0.046 + 0.034 * tip) + 0.004 * Math.sin(t * Math.PI);
      const r = 0.0645 + 0.0085 * Math.sin(Math.min(1, t * 1.6) * Math.PI / 2) + t * (0.012 + 0.012 * tip);
      const p = ringP(a, r, y);
      const s = Math.sign(a) || 1, k2 = tip * t;
      p[0] = mix(p[0], -s * -1 * 0.034 * -1, 0) + s * -0 + (p[0] >= 0 ? 1 : -1) * k2 * 0.026; // החודים נפתחים לצדדים
      if (tip > 0.05) p[2] = Math.min(p[2], frontZ(p[0], Math.min(p[1], 1.5), shell && y < 1.47 && Math.abs(p[0]) > 0.06 ? 0 : 0) - 0.006);
      return p;
    }, 3, 1, false]);
    for (const [fn, R, k0, inner] of lay) {
      const g = grid(R, seg, fn, null, (x, y) => [0, y, 0.0165]);
      if (inner) g.i = flip(g.i);
      bld.add({ p: g.p, i: g.i, mat: MAT_CLOTH, w: cw, color: (x, y) => mulc(col, k0 * (inner ? 1 : 0.93 + 0.07 * smooth(1.5, 1.54, y))) });
      if (!inner && D) bld.add({ p: g.p.slice(), i: flip(g.i), mat: MAT_CLOTH, w: cw, color: mulc(col, 0.7) });
    }
  }

  mark('צווארון'); yield;
  // ===== צוואר =====
  {
    const nk = (1 + (width - 1) * 0.55 + belly * 0.04) * (1 - 0.16 * kid);
    const N = [[1.462, 0.060, 0.056, 0.060, 0.022], [1.505, 0.0555, 0.054, 0.057, 0.0195], [1.545, 0.0535, 0.053, 0.056, 0.016], [1.585, 0.0535, 0.054, 0.062, 0.012], [1.622, 0.054, 0.05, 0.062, 0.013], [1.652, 0.052, 0.045, 0.06, 0.016]];
    const part = loft(N.map(([y, rx, rf, rb, z]) => ({ c: [0, y, z], rx: rx * nk, rf: rf * nk, rb: rb * nk, n: 2 })), q.neck);
    const nw = chainW([[B.head, 9], [B.neck, DIM.headY + 0.015], [B.chest, DIM.neckY - 0.01]], 0.03);
    const nc = F.beard === 'full' || F.beard === 'short' ? mixc(C.skin, C.beard, 0.12) : C.skin;
    bld.add({ ...part, mat: MAT_SKIN, w: (x, y) => nw(y), color: (x, y, z) => { const a = (0.62 + 0.38 * smooth(1.6, 1.54, y)) * (0.7 + 0.3 * smooth(1.5, 1.535, y)); const f = z < 0.01 ? a : 0.55 + 0.45 * a; return [nc[0] * f, nc[1] * f * (0.9 + 0.1 * f), nc[2] * f * (0.88 + 0.12 * f)]; } });
  }

  mark('צוואר'); yield;
  // ===== ראש =====
  const head = yield* buildHead(bld, F, q);

  mark('ראש'); yield;
  // ===== שרוולים: יוצאים מתוך הכתף ומתכופפים מטה =====
  const sleeveC = wearsJacket ? C.main : coverall || uniform ? C.main : top === 'colorful_shirt' ? C.main : C.shirt;
  const rolled = coverall || O.sleeves === 'rolled';
  {
    const sg = q.arm, sxk = DIM.shoulderX, wo = sxk * (wK(1.4) - 1) * 0.8;
    const thick = (wearsJacket ? shell * 0.75 : 0), ak = 1 + (width - 1) * 0.75 + belly * 0.04 - kid * 0.06;
    // [מרכז x, y, z, כיוון (זווית מהאנכי: π/2 = הצידה), רדיוס רוחב, רדיוס עומק, משקל הזרוע]
    const A = [
      [0.112, 1.434, 0.014, 1.45, 0.045, 0.052, 0], [0.142, 1.4195, 0.0135, 1.25, 0.0485, 0.0605, 0.12], [0.168, 1.4015, 0.0125, 0.98, 0.0525, 0.062, 0.45],
      [0.187, 1.372, 0.011, 0.55, 0.0525, 0.0605, 0.8], [0.189, 1.338, 0.0105, 0.16, 0.0525, 0.058, 1], [0.1885, 1.285, 0.01, 0, 0.0505, 0.055, 1],
      [0.187, 1.225, 0.01, 0, 0.048, 0.051, 1], [0.185, 1.178, 0.01, 0, 0.0465, 0.049, 1], [0.185, 1.138, 0.01, 0, 0.0445, 0.0465, 1], [0.185, 1.09, 0.01, 0, 0.0425, 0.0435, 1],
      [0.185, 1.03, 0.01, 0, 0.0395, 0.0405, 1], [0.185, 0.978, 0.01, 0, 0.038, 0.038, 1], [0.185, 0.957, 0.01, 0, 0.0365, 0.036, 1],
    ];
    if (shell > 0) { A[0][1] -= vest ? 0.036 : 0.026; A[1][1] -= vest ? 0.017 : 0.011; } // מתחת לז'קט / אפודה: ראש השרוול לא מציץ ליד הצווארון
    const cuffTop = 0.957, cuffBot = 0.913;
    const rows = D ? A : (q.far ? [0, 3, 5, 9, 12] : [0, 2, 3, 4, 6, 8, 10, 12]).map((n) => A[n]);
    const use = rolled ? rows.filter((r) => r[1] > 1.06) : rows;
    for (const sx of [-1, 1]) {
      const ua = sx < 0 ? B.upperArmL : B.upperArmR, fa = sx < 0 ? B.foreArmL : B.foreArmR, hd = sx < 0 ? B.handL : B.handR;
      const ring = (r, k, add = 0) => {
        const th = (k / sg) * TAU; // 0 = צד חיצוני, π/2 = אחורה, π = פנימה, 3π/2 = קדימה
        const rw = (r[4] * ak + thick + add), rd = (r[5] * ak + thick + add), ca = Math.cos(r[3]), sa = Math.sin(r[3]);
        const u = Math.cos(th) * rw, v = Math.sin(th) * rd;
        return [sx * (r[0] + wo * smooth(0.11, 0.18, r[0]) + u * ca), r[1] + u * sa, r[2] + v];
      };
      const wf = (lvl, y) => { // lvl — משקל הזרוע בשורש הכתף
        const e = smooth(DIM.elbowY + 0.042, DIM.elbowY - 0.042, y);
        return lvl < 1 ? [[B.chest, 1 - lvl], [ua, lvl]] : [[ua, 1 - e], [fa, e]];
      };
      const R = use.length - 1;
      const g = grid(R, sg, (j, k) => ring(use[j], k), (j, k) => clothUv('sleeve', k / sg, use[j][1] + (j < 4 ? 0.012 * (3 - j) : 0)), (x, y, z) => { const r = use.reduce((a, b) => (Math.abs(b[1] - y) + Math.abs(b[0] - Math.abs(x)) < Math.abs(a[1] - y) + Math.abs(a[0] - Math.abs(x)) ? b : a)); return [sx * r[0], r[1], r[2]]; });
      const lvls = []; for (const r of use) for (let k = 0; k <= sg; k++) lvls.push(r[6]);
      // התפר עם הכתף: הנורמלים של ראש השרוול נמזגים אל אלה של הגוף, כך שהאור עובר בלי מדרגה
      g.n = computeNormals(g.p, g.i);
      for (let v = 0, q = 0; v < lvls.length; v++, q += 3) {
        const kb = 1 - smooth(0.1, 0.85, lvls[v]); if (kb <= 0) continue;
        const x = g.p[q], y = g.p[q + 1], z = g.p[q + 2], t = bodyAt(y), u = bodyAt(y + 0.012), front = z < t[4], e = front ? t[5] : t[6], rz = front ? t[2] : t[3];
        const ax = Math.min(1, Math.abs(x) / t[1]), az = Math.min(1, Math.abs(z - t[4]) / rz);
        let nx = Math.sign(x) * Math.pow(ax, e - 1) / t[1], nz = Math.sign(z - t[4]) * Math.pow(az, e - 1) / rz, ny = (Math.pow(ax, e) * (t[1] - u[1]) / t[1] + Math.pow(az, e) * (rz - (front ? u[2] : u[3])) / rz) / 0.012;
        const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
        const mx = g.n[q] + (nx - g.n[q]) * kb, my = g.n[q + 1] + (ny - g.n[q + 1]) * kb, mz = g.n[q + 2] + (nz - g.n[q + 2]) * kb, m = Math.hypot(mx, my, mz) || 1;
        g.n[q] = mx / m; g.n[q + 1] = my / m; g.n[q + 2] = mz / m;
      }
      const stripe = top === 'sport_jacket' ? C.trim : null;
      bld.add({ ...g, mat: MAT_CLOTH, rough: wearsJacket ? 0.82 : 0.88, w: (x, y, z, v) => wf(lvls[v], y),
        color: (x, y, z, v) => {
          const k = v % (sg + 1), inner = Math.max(0, -Math.cos((k / sg) * TAU));
          let ao = 1 - 0.32 * inner * smooth(1.25, 1.37, y);
          if (stripe && (k <= 1 || k >= sg - 1) && y < 1.42) return mulc(stripe, ao);
          return mulc(sleeveC, ao);
        } });
      // חפת
      const cu = wearsJacket ? C.main : sleeveC;
      const bandY = rolled ? [1.118, 1.12, 1.085, 1.086] : [cuffTop + 0.002, cuffTop, cuffBot, cuffBot + 0.006], rr = rolled ? 0.0475 : 0.0365;
      const bandR = rolled ? [rr - 0.003, rr + 0.0015, rr + 0.001, rr - 0.008] : wearsJacket ? [0.0355, 0.0365, 0.0355, 0.027] : [0.0355, 0.0372, 0.0362, 0.028];
      const cg = grid(3, sg, (j, k) => ring([0.185, bandY[j], 0.01, 0, bandR[j], bandR[j] * 0.97, 1], k), null, (x, y) => [sx * 0.185, y, 0.01]);
      const gold = top === 'captain_jacket';
      bld.add({ p: cg.p, i: cg.i, mat: MAT_CLOTH, color: (x, y, z, v, nx, ny) => mulc(cu, ny < -0.5 ? 0.5 : top === 'sport_jacket' ? 0.8 : 1.02), w: (x, y) => { const t = smooth(0.94, 0.9, y) * 0.35; return [[fa, 1 - t], [hd, t]]; } });
      if (gold && D) for (const y of [0.968, 0.985]) { const gg = grid(1, sg, (j, k) => ring([0.185, y + j * 0.008, 0.01, 0, 0.0402, 0.04, 1], k), null, (x, yy) => [sx * 0.185, yy, 0.01]); bld.add({ p: gg.p, i: gg.i, mat: MAT_GLOSS, color: lin('#d6b25a'), w: [[fa, 1]] }); }
      if (wearsJacket) { // חפת החולצה מציץ
        const sg2 = grid(1, sg, (j, k) => { const r = 0.0318 - 0.001 * j, th = (k / sg) * TAU; return [sx * (0.185 + Math.cos(th) * r), 0.918 - 0.018 * j, 0.01 + Math.sin(th) * r * 0.95]; }, null, (x, y) => [sx * 0.185, y, 0.01]);
        bld.add({ p: sg2.p, i: sg2.i, mat: MAT_CLOTH, color: mulc(C.shirt, 0.97), w: [[fa, 0.7], [hd, 0.3]] });
      }
      // שורש כף היד / אמה חשופה (בלי ×thick)
      const ar = rolled ? [[1.1, 0.0405, 0.0415], [1.03, 0.0365, 0.037], [0.965, 0.0295, 0.0285], [0.93, 0.0245, 0.0205], [0.89, 0.019, 0.015]] : null;
      if (ar) { const ag = loft(ar.map(([y, rz, rx]) => ({ c: [sx * 0.185, y, 0.01], rx: rx * (1 + (width - 1) * 0.5), rf: rz * (1 + (width - 1) * 0.5), rb: rz * (1 + (width - 1) * 0.5), n: 2 })), Math.max(6, sg - 2));
      bld.add({ ...ag, mat: MAT_SKIN, color: (x, y) => mulc(C.skin, rolled ? 0.72 + 0.26 * smooth(1.1, 1.06, y) : 0.78), w: (x, y) => { const t = smooth(0.93, 0.89, y); return [[fa, 1 - t], [hd, t]]; } }); }
    }
  }
  mark('שרוולים'); yield;
  buildHands(bld, C, L, q);

  mark('ידיים'); yield;
  // ===== מכנסיים =====
  {
    const lk = 1 + (width - 1) * 0.6, sg = q.leg, X = DIM.legX;
    // [y, רוחב, קדימה, אחורה, z, x נוסף]
    const G = [
      [0.975, 0.07, 0.1025, 0.112, 0.007, -0.004], [0.925, 0.0845, 0.1045, 0.121, 0.005, -0.002], [0.87, 0.0865, 0.1, 0.112, 0.003, 0], [0.81, 0.085, 0.096, 0.1, 0.001, 0], [0.73, 0.0795, 0.09, 0.09, -0.001, 0],
      [0.64, 0.0725, 0.082, 0.08, -0.002, 0], [0.56, 0.0675, 0.0755, 0.073, -0.002, 0], [0.505, 0.066, 0.074, 0.071, -0.003, 0], [0.45, 0.0645, 0.07, 0.0725, 0.0, 0], [0.37, 0.063, 0.0675, 0.0745, 0.002, 0],
      [0.26, 0.061, 0.0675, 0.071, 0.002, 0], [0.15, 0.06, 0.0695, 0.068, 0.0, 0], [0.085, 0.061, 0.0745, 0.067, -0.003, 0], [0.034, 0.062, 0.081, 0.068, -0.006, 0],
    ];
    const rows = D ? G : [0, 2, 4, 6, 7, 9, 11, 13].map((n) => G[n]);
    for (const sx of [-1, 1]) {
      const th = sx < 0 ? B.thighL : B.thighR, sh = sx < 0 ? B.shinL : B.shinR, ft = sx < 0 ? B.footL : B.footR;
      const R = rows.length - 1;
      const ring = (r, k, add = 0) => { const a = (k / sg) * TAU, c = Math.cos(a), s = Math.sin(a); return [sx * (X + r[5] + c * (r[1] * lk + add)), r[0], r[4] + (s > 0 ? s * (r[3] * lk + add) : s * (r[2] * lk * (1 + belly * 0.06 * smooth(0.8, 0.95, r[0])) + add))]; };
      const g = grid(R, sg, (j, k) => { const p = ring(rows[j], k); if (j === R) p[1] = 0.034 + 0.02 * Math.max(0, Math.sin((k / sg) * TAU + Math.PI)) * 0.9; return p; }, (j, k) => clothUv('leg', k / sg, rows[j][0]), (x, y) => [sx * X, y, 0]);
      const lw = chainW([[B.hips, 9], [th, DIM.thighY + 0.0, 0.05], [sh, DIM.kneeY, 0.055]], 0.05);
      const pc = C.trousers, gold = uniform ? lin('#c9a64a') : null;
      bld.add({ ...g, mat: MAT_CLOTH, rough: 0.88, w: (x, y) => { const ws = lw(y); if (y < 0.07) ws.push([ft, 0.3 * smooth(0.07, 0.03, y)]); return ws; },
        color: (x, y, z, v) => {
          const k = v % (sg + 1);
          if (gold && (k === 0 || k === sg)) return gold;
          const inner = Math.max(0, -Math.cos((k / sg) * TAU));
          return mulc(pc, (1 - 0.42 * inner * smooth(0.55, 0.85, y)) * (1 - 0.16 * inner * smooth(0.6, 0.2, y)) * (1 - 0.15 * smooth(0.08, 0.03, y)));
        } });
      // פנים המכפלת
      const hg = grid(1, sg, (j, k) => { const p = ring(rows[R], k, j ? -0.012 : -0.0005); p[1] = j ? 0.075 : 0.034 + 0.02 * Math.max(0, Math.sin((k / sg) * TAU + Math.PI)) * 0.9; return p; }, null, (x, y) => [sx * X, y, 0]);
      bld.add({ p: hg.p, i: flip(hg.i), mat: MAT_CLOTH, color: mulc(pc, 0.4), w: [[sh, 0.7], [ft, 0.3]] });
    }
  }

  mark('מכנסיים'); yield;
  // ===== נעליים: סוליה עם שפה, גפה, שרוכים =====
  {
    const sneaker = C.shoe[0] > 0.45 || O.sneakers;
    const n = q.shoe, X = DIM.legX;
    // קו מתאר הסוליה: z לאורך, חצי רוחב, היסט פנימי
    const OUT = [[0.074, 0.0], [0.068, 0.022], [0.045, 0.034], [0.01, 0.0345], [-0.04, 0.034], [-0.09, 0.0415], [-0.13, 0.0445], [-0.165, 0.042], [-0.192, 0.0335], [-0.21, 0.02], [-0.217, 0.0]];
    const TOPY = [0.07, 0.098, 0.112, 0.112, 0.1, 0.08, 0.066, 0.058, 0.05, 0.04, 0.03];
    const sm = sneaker ? 1.08 : 1, solH = sneaker ? 0.028 : 0.018;
    for (const sx of [-1, 1]) {
      const ft = sx < 0 ? B.footL : B.footR;
      const cx = (z) => sx * (X + 0.006 * (-z / 0.22) - 0.003 * smooth(-0.1, -0.2, z));
      const few = q.far ? [0, 2, 5, 8, 10] : [0, 1, 2, 4, 6, 8, 9, 10], rows = D ? OUT : few.map((k) => OUT[k]), tops = D ? TOPY : few.map((k) => TOPY[k]);
      const R = rows.length - 1;
      // גפה: קשת מעל קו המתאר
      const up = grid(R, n, (j, k) => {
        const a = Math.PI * (k / n), [z, w] = rows[j], ww = w * sm * 0.965, t = tops[j];
        const c = Math.cos(a), s = Math.sin(a);
        return [cx(z) + ww * Math.sign(c) * Math.pow(Math.abs(c), 0.8), solH - 0.002 + (t - solH) * Math.pow(s, 0.75), z * (1 - 0.01)];
      }, null, (x, y, z) => [cx(z), 0.02, z]);
      bld.add({ p: up.p, i: up.i, mat: sneaker ? MAT_CLOTH : MAT_GLOSS, rough: sneaker ? 0.7 : 0.3, w: [[ft, 1]],
        color: (x, y, z) => { let c = C.shoe; if (z > -0.045 && y > 0.085) c = mulc(c, 0.6); c = mulc(c, 1 - 0.32 * gauss(z + 0.128, 0.006)); if (y < solH + 0.006) c = mulc(c, 0.75); if (sneaker && z < -0.03 && z > -0.1 && Math.abs(x - cx(z)) > 0.024) c = mixc(c, C.trousers, 0.6); return c; } });
      // סוליה: דופן + תחתית
      const so = grid(2, 2 * R, (j, k) => { const rr = k <= R ? k : 2 * R - k, s = k <= R ? 1 : -1, [z, w] = rows[rr]; const f = j === 0 ? 0.97 : 1.03; return [cx(z) + s * w * sm * f, j === 2 ? solH : j === 1 ? solH * 0.35 : 0, z * (j === 0 ? 0.985 : 1.015)]; }, null, (x, y, z) => [cx(z), 0.01, z * 0.5]);
      bld.add({ p: so.p, i: so.i, mat: MAT_CLOTH, rough: 0.6, color: C.sole, w: [[ft, 1]] });
      const bp = [], bi = []; for (let j = 0; j <= R; j++) { const [z, w] = rows[j]; bp.push(cx(z) - w * sm, 0.0005, z, cx(z) + w * sm, 0.0005, z); if (j) bi.push(j * 2 - 2, j * 2, j * 2 - 1, j * 2 - 1, j * 2, j * 2 + 1); }
      fixFacing(bp, bi, [0, -1, 0]);
      bld.add({ p: bp, i: bi, mat: MAT_CLOTH, rough: 0.8, color: mulc(C.sole, 0.7), w: [[ft, 1]] });
      if (D) for (let k = 0; k < 2; k++) { // שרוכים
        const z = -0.052 - k * 0.018, y = mix(0.1, 0.078, (k + 0.6) / 3);
        const lc = blob({ c: [cx(z), y + 0.0015, z], r: [0.017 - 0.002 * k, 0.0028, 0.003], seg: [6, 2], n: 2.4, deform: (x, yy, zz) => [x, yy - 9 * x * x, zz + 0.12 * x] });
        bld.add({ ...lc, mat: MAT_CLOTH, color: sneaker ? [0.75, 0.75, 0.73] : mulc(C.shoe, 0.55), w: [[ft, 1]] });
      }
    }
  }

  mark('נעליים'); yield;
  // ===== צל מגע: עיגול כהה שדועך החוצה (בשיידר — נקודות, בלי שקיפות) =====
  {
    const n = 8, p = [0, 0.012, -0.02], i = [], al = [0.8];
    for (const [r, a] of [[0.18, 0.62], [0.38, 0]]) for (let k = 0; k < n; k++) { const t = (k / n) * TAU; p.push(Math.sin(t) * r, 0.012, -0.03 + Math.cos(t) * r * 0.86); al.push(a); }
    for (let k = 0; k < n; k++) { const a = 1 + k, b2 = 1 + ((k + 1) % n); i.push(0, a, b2, a, a + n, b2, b2, a + n, b2 + n); }
    fixFacing(p, i, [0, 1, 0]);
    const base = bld.add({ p, i, mat: MAT_CLOTH, sel: SEL.SHADE, color: [0.07, 0.068, 0.07], w: [[B.shade, 1]] });
    for (let k = 0; k < al.length; k++) bld.k[(base + k) * 2] = al[k];
  }
  // ===== אביזרים =====
  addAccessories({ bld, B, C, L, F, q, acc, head, torsoFront, torsoBack, frontZ, ringAt, bodyAt, tw, strip, patch, age, shell });

  mark('אביזרים'); yield;
  if (kid) scaleHead(bld, head, 1 + 0.24 * kid);
  // האוזניות של יוסף (מכונה 92) — אחרונות באינדקס: מוצגות ומוסתרות ב-setDrawRange (character.js), בלי קריאת ציור, חומר או הידור
  const bare = bld.idx.length;
  if (q.phones) headset({ bld, B, C, q, head }, { behind: true, accent: lin('#f5b700') });
  const pivots = head.pivots;
  const geometry = bld.build();
  if (q.phones) { geometry.userData.bare = bare; geometry.setDrawRange(0, bare); }
  return { geometry, pivots, headTop: head.top, parts };
}

// ילד: ראש גדול יותר ביחס לגוף
function scaleHead(bld, head, k) {
  const c = [0, 1.585, 0.01];
  const HB = new Set([B.head, ...FACE_BONES.map((n) => B[n])]);
  const n = bld.pos.length / 3;
  for (let v = 0; v < n; v++) {
    let s = 0;
    for (let j = 0; j < 4; j++) if (HB.has(bld.si[v * 4 + j])) s += bld.sw[v * 4 + j];
    if (s < 0.05) continue;
    const kk = 1 + (k - 1) * s;
    for (let a = 0; a < 3; a++) bld.pos[v * 3 + a] = c[a] + (bld.pos[v * 3 + a] - c[a]) * kk;
  }
  for (const key of Object.keys(head.pivots)) head.pivots[key] = head.pivots[key].map((x, a) => c[a] + (x - c[a]) * k);
  head.top = c[1] + (head.top - c[1]) * k;
}
export { computeNormals, fixWindingRadial, SEL };
