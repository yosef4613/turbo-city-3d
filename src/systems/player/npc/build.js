// מחולל דמויות הסיפור — על השלד של יוסף (אותן 18 עצמות ואותם מפרקים; createSolver של animator.js עובד כמו שהוא),
// ועוד 3 עצמות פנים: לסת (דיבור) ושני עפעפיים (מצמוץ). הכול בקוד, לפי data/story/npc_looks.json:
// מבנה גוף (רוחב, כרס, כתפיים, גובה), פנים (גיל, לסת, אף, לחיים, קמטים), שיער (6 תסרוקות), זקן (5 סגנונות), גבות,
// משקפיים, בגדים (8 סוגי לבוש) ואביזרים (acc.js). שתי רמות פירוט: 0 — מלאה (≤ 8 אלף משולשים), 1 — רחוקה (~2 אלף).
// "ריאליזם מסוגנן": פרופורציות אמיתיות, צורות נקיות, צבע לקודקוד, 3 חומרים (בד · עור ושיער · מבריק).
// מרחב הדמות: Y למעלה, מבט אל ‎-Z, ימין = ‎+X, הקרקע ב-0. הגובה — קנה מידה אחיד של root (height / 1.78).
import * as THREE from 'three';
import { DIM, JOINT, PARENT, BONES as BASE_BONES } from '../character.js';
import {
  MAT_CLOTH, MAT_SKIN, MAT_GLOSS, smooth, gauss, clamp01, lin, mixc, mulc,
  Builder, loft, blob, rotM, mirror, chainW, applyM, fixFacing, fixWindingRadial,
} from './mesh.js';
import { addAccessories } from './acc.js';

export const NPC_BONES = [...BASE_BONES, 'jaw', 'lidL', 'lidR'];
export const B = Object.fromEntries(NPC_BONES.map((n, i) => [n, i]));
const HEAD_BONES = new Set([B.head, B.jaw, B.lidL, B.lidR]);
const HEAD_SCALE = 1.04, HEAD_SCALE_C = [0, 1.585, 0.01];
const JAW_PIVOT = [0, 1.652, 0.018];

const JACKETS = new Set(['suit', 'captain_jacket', 'sport_jacket']);

// רמות הפירוט
const QUALITY = [
  { torso: 20, head: [28, 21], collarRows: 2, neck: 14, arm: 9, leg: 9, shoe: 9, hair: [26, 9], beard: [24, 13], eye: 1, hand: 1, detail: true },
  { torso: 12, head: [16, 11], collarRows: 1, neck: 8, arm: 6, leg: 6, shoe: 6, hair: [14, 4], beard: [11, 5], eye: 0, hand: 0, detail: false },
];

// ---------- ברירות מחדל ----------
function normLook(look = {}) {
  const o = look.outfit || {};
  return {
    height: look.height || 1.78,
    age: look.age || 35,
    build: { width: 1, belly: 0, shoulders: 1, ...(look.build || {}) },
    skin: look.skin || '#cf9f80',
    hair: { style: 'short', color: '#2e241d', ...(look.hair || {}) },
    brows: { thick: 0.6, color: (look.hair && look.hair.color) || '#1e1713', ...(look.brows || {}) },
    beard: { style: 'none', color: (look.hair && look.hair.color) || '#2e241d', ...(look.beard || {}) },
    glasses: look.glasses || null,
    face: { jaw: 1, nose: 'straight', cheeks: 0.4, wrinkles: 0, ...(look.face || {}) },
    outfit: { top: 'shirt', shirt: '#f1f0eb', main: '#3a404b', trousers: '#3a404b', trim: '#2a2a2a', shoes: '#1c1512', ...o },
    accessories: new Set(look.accessories || []),
  };
}

// ---------- הדמות ----------
// opts.lods — אילו רמות לבנות (ברירת מחדל [0, 1])
export function buildNpc(lookIn = {}, opts = {}) {
  const L = normLook(lookIn);
  const lodsWanted = opts.lods || [0, 1];
  // opts.geos — הרשתות כבר נבנו (ב-Worker של הפנים: core/interior_jobs.js 'npc.geo' → buildNpcGeometry)
  const geos = opts.geos || lodsWanted.map((lod) => buildGeometry(L, QUALITY[lod]));

  // שלד: 18 העצמות של יוסף + לסת ועפעפיים (ילדים של הראש)
  const bones = {};
  for (const name of NPC_BONES) { const b = new THREE.Bone(); b.name = name; bones[name] = b; }
  for (const name of BASE_BONES) {
    const j = JOINT[name], par = PARENT[name];
    if (par) { const pj = JOINT[par]; bones[name].position.set(j[0] - pj[0], j[1] - pj[1], j[2] - pj[2]); bones[par].add(bones[name]); }
    else bones[name].position.set(j[0], j[1], j[2]);
  }
  const hj = JOINT.head;
  const extra = geos[0].pivots;
  for (const name of ['jaw', 'lidL', 'lidR']) {
    const p = extra[name];
    bones[name].position.set(p[0] - hj[0], p[1] - hj[1], p[2] - hj[2]);
    bones.head.add(bones[name]);
  }
  bones.root.updateMatrixWorld(true); // תנוחת הבסיס במרחב הדמות — ההופכיות של השלד מחושבות ממנה
  const skeleton = new THREE.Skeleton(NPC_BONES.map((n) => bones[n]));

  const mats = sharedMaterials();
  const root = new THREE.Group();
  root.name = 'npc-' + (lookIn.id || 'char');
  const k = L.height / DIM.height;
  root.scale.setScalar(k);
  root.add(bones.root);
  const lods = geos.map((g, i) => {
    const mesh = new THREE.SkinnedMesh(g.geometry, mats);
    mesh.name = root.name + '-lod' + lodsWanted[i];
    mesh.bind(skeleton, new THREE.Matrix4());
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    mesh.visible = i === 0;
    root.add(mesh);
    return mesh;
  });
  let lod = 0;
  const jawRest = bones.jaw.quaternion.clone();
  const xAxis = new THREE.Vector3(1, 0, 0);
  const qTmp = new THREE.Quaternion();
  return {
    root, bones, skeleton, lods, materials: mats,
    triangles: geos.map((g) => g.triangles),
    height: L.height, scale: k,
    build: { ...L.build },
    // נקודות שימושיות במרחב הדמות (לפני קנה המידה של root): העיניים, קצה הראש
    points: { eye: [0, 1.686, -0.09], headTop: [0, geos[0].headTop, 0], mouth: [0, 1.618, -0.1] },
    props: {},
    get lod() { return lod; },
    setLod(i) {
      lod = Math.max(0, Math.min(lods.length - 1, i | 0));
      for (let n = 0; n < lods.length; n++) lods[n].visible = n === lod;
    },
    // פה: 0 סגור … 1 פתוח (סיבוב הלסת עד 0.13 רדיאן)
    setMouth(v) {
      const a = 0.13 * clamp01(v);
      bones.jaw.quaternion.copy(jawRest).multiply(qTmp.setFromAxisAngle(xAxis, a));
    },
    // מצמוץ: 0 פתוח … 1 סגור
    setBlink(v) {
      const a = -1.05 * clamp01(v);
      bones.lidL.rotation.set(a, 0, 0);
      bones.lidR.rotation.set(a, 0, 0);
    },
    dispose() {
      for (const g of geos) g.geometry.dispose();
      skeleton.dispose();
      root.removeFromParent();
    },
  };
}

let MATS = null;
const FILL = { value: 0.04 };
// עוצמת אור המילוי (0 … 0.4) — מעודכנת מ-index.js לפי השעה
export function setNpcFill(v) { FILL.value = Math.max(0, Math.min(0.4, v)); }
function sharedMaterials() {
  if (MATS) return MATS;
  const cloth = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.86, metalness: 0, envMapIntensity: 0.45 });
  const skin = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, metalness: 0, envMapIntensity: 0.4 });
  const gloss = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.32, metalness: 0.08, envMapIntensity: 0.9 });
  cloth.name = 'npc-cloth'; skin.name = 'npc-skin'; gloss.name = 'npc-gloss';
  // "אור מילוי" קולנועי: תוספת קטנה של צבע הקודקוד כזוהר — בערב ובשיחה הפנים לא נבלעים בחושך (בלי אור נוסף בסצנה)
  for (const m of [cloth, skin, gloss]) {
    m.onBeforeCompile = (sh) => {
      sh.uniforms.uNpcFill = FILL;
      sh.fragmentShader = 'uniform float uNpcFill;\n' + sh.fragmentShader.replace('#include <emissivemap_fragment>',
        '#include <emissivemap_fragment>\n  totalEmissiveRadiance += diffuseColor.rgb * uNpcFill;');
    };
    m.customProgramCacheKey = () => 'npc-fill';
  }
  MATS = [cloth, skin, gloss];
  return MATS;
}

// ---------- הרשת ----------
// רק הרשתות (קוד טהור, רץ גם ב-Worker): [{geometry, triangles, pivots, headTop}] לכל רמת פירוט
export function buildNpcGeometry(lookIn = {}, lods = [0, 1]) {
  const L = normLook(lookIn);
  return lods.map((lod) => buildGeometry(L, QUALITY[lod]));
}
function buildGeometry(L, q) {
  const O = L.outfit, top = O.top;
  const acc = L.accessories;
  const age = clamp01((L.age - 20) / 55);
  const C = {
    shirt: lin(O.shirt), main: lin(O.main), trousers: lin(O.trousers), trim: lin(O.trim),
    shoe: lin(O.shoes), sole: lin(O.sole || (O.shoes && lin(O.shoes)[0] > 0.6 ? '#d9d6cf' : '#100d0c')),
    belt: lin(O.belt || '#2a1c14'), buckle: lin('#b9b4a6'),
    skin: lin(L.skin), hair: lin(L.hair.color), brow: lin(L.brows.color), beard: lin(L.beard.color),
    sclera: lin('#e4dfd6'), iris: lin(L.age > 55 ? '#4a3a2c' : '#3a2a1f'), kippah: lin('#1b1d24'),
  };
  C.lip = mixc(mulc(C.skin, 0.78), lin('#a8645a'), 0.55);
  C.skin = mixc(C.skin, mulc(C.skin, 0.94), age * 0.5); // עור מבוגר — מעט פחות רווי
  C.shirtShade = mulc(C.shirt, 0.9);
  const bld = new Builder();

  // ===== פלג גוף עליון =====
  // [y, rx, rf, rb, zc, nf, nb, תג] — הטבלה של יוסף, עם מבנה הגוף
  const T0 = [
    [0.80, 0.075, 0.07, 0.075, 0.008, 2.2, 2.2, 'tr'],
    [0.835, 0.140, 0.102, 0.11, 0.006, 2.2, 2.2, 'tr'],
    [0.880, 0.166, 0.112, 0.122, 0.004, 2.3, 2.3, 'tr'],
    [0.935, 0.172, 0.112, 0.125, 0.004, 2.4, 2.4, 'tr'],
    [0.985, 0.168, 0.108, 0.118, 0.006, 2.4, 2.4, 'tr'],
    [1.018, 0.162, 0.104, 0.110, 0.008, 2.4, 2.4, 'tr'],
    [1.018, 0.166, 0.108, 0.113, 0.008, 2.4, 2.4, 'belt'],
    [1.052, 0.163, 0.106, 0.110, 0.008, 2.4, 2.4, 'belt'],
    [1.052, 0.159, 0.103, 0.106, 0.008, 2.4, 2.4, 'sh'],
    [1.075, 0.163, 0.108, 0.107, 0.008, 2.4, 2.4, 'sh'],
    [1.120, 0.161, 0.110, 0.104, 0.006, 2.4, 2.4, 'sh'],
    [1.190, 0.166, 0.116, 0.106, 0.004, 2.4, 2.5, 'sh'],
    [1.260, 0.176, 0.124, 0.112, 0.002, 2.4, 2.6, 'sh'],
    [1.320, 0.182, 0.126, 0.116, 0.002, 2.4, 2.6, 'sh'],
    [1.380, 0.186, 0.118, 0.116, 0.006, 2.4, 2.6, 'sh'],
    [1.425, 0.192, 0.104, 0.110, 0.010, 2.6, 2.6, 'sh'],
    [1.456, 0.188, 0.090, 0.100, 0.012, 2.8, 2.6, 'sh'],
    [1.486, 0.152, 0.077, 0.088, 0.014, 2.5, 2.4, 'sh'],
    [1.510, 0.108, 0.068, 0.076, 0.015, 2.2, 2.2, 'sh'],
    [1.528, 0.071, 0.063, 0.067, 0.016, 2, 2, 'sh'],
  ];
  const { width, belly, shoulders } = L.build;
  const jacket = JACKETS.has(top);
  // אזורי הצבע לאורך הגוף (גבולות אופקיים — חדים, בזכות טבעות כפולות בכל גבול)
  const ZONES = {
    overalls: [[1.018, 'main'], [1.052, 'mainBelt'], [9, 'main']],
    suit: [[0.86, 'tr'], [9, 'jacket']],
    captain_jacket: [[0.86, 'tr'], [9, 'jacket']],
    sport_jacket: [[1.0, 'tr'], [1.04, 'rib'], [9, 'jacket']],
    vest: [[1.0, 'tr'], [1.425, 'vest'], [9, 'top']],
    shirt_sweater: [[1.018, 'tr'], [1.052, 'belt'], [1.09, 'rib'], [1.425, 'vest'], [9, 'top']],
  }[top] || [[1.018, 'tr'], [1.052, 'belt'], [9, 'top']];
  const zoneAt = (y) => { for (const [y1, z] of ZONES) if (y < y1) return z; return ZONES[ZONES.length - 1][1]; };
  // טבלת הטבעות + טבעות כפולות בגבולות
  const T1 = T0.map((r) => r.slice(0, 7));
  for (const [yc] of ZONES) {
    if (yc > 1.6 || T1.filter((r) => Math.abs(r[0] - yc) < 1e-6).length > 1) continue;
    const ex = T1.findIndex((r) => Math.abs(r[0] - yc) < 1e-6);
    if (ex >= 0) { T1.splice(ex, 0, T1[ex].slice()); continue; }
    let k = 0; while (k < T1.length - 1 && T1[k + 1][0] < yc) k++;
    const a = T1[k], b = T1[k + 1], t = (yc - a[0]) / (b[0] - a[0]);
    const r = a.map((v, n) => (n === 0 ? yc : v + (b[n] - v) * t));
    T1.splice(k + 1, 0, r, r.slice());
  }
  const T = T1.map((r, i) => {
    const t = r.slice();
    const y = t[0];
    const dupBelow = i + 1 < T1.length && Math.abs(T1[i + 1][0] - y) < 1e-6; // הראשונה בזוג — שייכת לאזור שמתחת
    t[7] = zoneAt(y + (dupBelow ? -1e-4 : 1e-4));
    const core = smooth(1.5, 1.46, y);
    const wx = 1 + (width - 1) * 0.55 * core + (shoulders - 1) * 0.9 * gauss(y - 1.43, 0.045);
    t[1] *= wx;
    t[2] *= 1 + (width - 1) * 0.5 * core;
    t[3] *= 1 + (width - 1) * 0.5 * core;
    t[2] += belly * 0.052 * gauss(y - 1.1, 0.11);
    t[1] += belly * 0.01 * gauss(y - 1.06, 0.12);
    t[3] += belly * 0.008 * gauss(y - 1.06, 0.12);
    const cover = jacket || top === 'overalls' || top === 'vest' || top === 'shirt_sweater';
    if (cover && y < 1.47 && y > 0.82 && t[7] !== 'tr' && t[7] !== 'top') {
      const th = top === 'sport_jacket' ? 0.0095 : jacket ? 0.0065 : 0.0035;
      t[1] += th; t[2] += th; t[3] += th;
      if (jacket && y < 1.03 && top !== 'sport_jacket') { t[1] += 0.006 * smooth(1.03, 0.88, y); t[2] += 0.004; t[3] += 0.008 * smooth(1.03, 0.88, y); }
    }
    if (cover && y >= 1.425 && y < 1.47 && t[7] === 'top') { t[1] += 0.002; t[2] += 0.002; t[3] += 0.002; }
    return t;
  });
  const torsoAt = (y) => {
    let k = 0;
    while (k < T.length - 2 && T[k + 1][0] < y) k++;
    const a = T[k], b = T[k + 1];
    const t = Math.min(1, Math.max(0, (y - a[0]) / Math.max(1e-6, b[0] - a[0])));
    return [a, b, t];
  };
  const torsoFront = (x, y) => {
    const [a, b, t] = torsoAt(y);
    const rx = a[1] + (b[1] - a[1]) * t, rf = a[2] + (b[2] - a[2]) * t, zc = a[4] + (b[4] - a[4]) * t, nf = a[5] + (b[5] - a[5]) * t;
    const u = Math.min(0.999, Math.abs(x) / rx);
    return zc - rf * Math.pow(1 - Math.pow(u, nf), 1 / nf);
  };
  const torsoBack = (x, y) => {
    const [a, b, t] = torsoAt(y);
    const rx = a[1] + (b[1] - a[1]) * t, rb = a[3] + (b[3] - a[3]) * t, zc = a[4] + (b[4] - a[4]) * t, nb = a[6] + (b[6] - a[6]) * t;
    const u = Math.min(0.999, Math.abs(x) / rx);
    return zc + rb * Math.pow(1 - Math.pow(u, nb), 1 / nb);
  };
  const torsoW = chainW([[B.neck, 9], [B.chest, DIM.neckY - 0.01], [B.spine, DIM.chestY - 0.02], [B.hips, DIM.spineY - 0.04]], 0.05);
  const bodyW = (x, y) => {
    const ws = torsoW(y);
    const f = smooth(0.1, 0.055, Math.abs(x));
    for (const e of ws) if (e[0] === B.neck) { ws.push([B.chest, e[1] * (1 - f)]); e[1] *= f; break; }
    return ws;
  };
  const tw = chainW([[B.chest, 9], [B.spine, DIM.chestY - 0.02], [B.hips, DIM.spineY - 0.04]], 0.05);

  // הצווארון הפתוח (V) — נבנה כשכבה דקה של חולצה מעל הבגד העליון
  const vNeck = {
    suit: { yB: 1.14, x0: 0.07, lapel: 0.034 },
    captain_jacket: { yB: 1.27, x0: 0.062, lapel: 0.03 },
    vest: { yB: 1.2, x0: 0.078, lapel: 0 },
    shirt_sweater: { yB: 1.28, x0: 0.074, lapel: 0 },
    sport_jacket: { yB: 1.405, x0: 0.05, lapel: 0 },
  }[top] || null;
  const vHalf = (y) => (vNeck && y > vNeck.yB ? vNeck.x0 * Math.pow((y - vNeck.yB) / (1.47 - vNeck.yB), 0.9) : 0);
  const hasTie = acc.has('tie');

  const torsoColor = (tag, x, y, z) => {
    let ao = 1;
    const ax = Math.abs(x);
    ao *= 1 - 0.12 * smooth(0.12, 0.17, ax) * smooth(1.25, 1.36, y) * (1 - smooth(1.40, 1.45, y));
    ao *= 1 - 0.05 * smooth(0.0, 0.1, z);
    switch (tag) {
      case 'tr': return mulc(C.trousers, ao * (0.92 + 0.08 * smooth(0.84, 0.95, y)));
      case 'belt': return top === 'police_uniform' ? lin('#141518') : C.belt;
      case 'main': return mulc(C.main, ao * (y < 0.84 ? 0.92 : 1));
      case 'mainBelt': return mulc(C.main, ao * 0.84);
      case 'jacket': return mulc(C.main, ao * (y < 0.9 ? 0.93 : 1));
      case 'rib': return mulc(top === 'shirt_sweater' ? C.trim : C.main, ao * 0.8);
      case 'vest': return mulc(C.main, ao);
      default: return mulc(top === 'police_uniform' || top === 'colorful_shirt' ? (top === 'police_uniform' ? C.main : C.shirt) : C.shirt, ao * (1 - 0.16 * gauss(y - 1.065, 0.022)));
    }
  };
  {
    const seg = q.torso;
    const rings = T.map((t) => ({ c: [0, t[0], t[4]], rx: t[1], rf: t[2], rb: t[3], nf: t[5], nb: t[6], col: t[7] }));
    const part = loft(rings, seg, { capStart: true, capEnd: false });
    const cols = [];
    for (const r of rings) for (let k = 0; k < seg; k++) cols.push(r.col);
    cols.push(rings[0].col);
    let vi = 0;
    bld.add({ p: part.p, i: part.i, mat: MAT_CLOTH, color: (x, y, z) => torsoColor(cols[vi++], x, y, z), w: bodyW });
  }

  // ===== פרטי החזית =====
  // רצועה דקה על פני הגוף: מסלול של נקודות [x,y] ורוחב → משולשים צמודים לחזית (או לגב)
  const strip = (path, half, { lift = 0.0028, back = false, color, mat = MAT_CLOTH, w = (x, y) => tw(y) } = {}) => {
    const p = [], idx = [];
    for (let j = 0; j < path.length; j++) {
      const [x, y] = path[j];
      const nx = j < path.length - 1 ? path[j + 1] : path[j], px = j > 0 ? path[j - 1] : path[j];
      let dx = nx[0] - px[0], dy = nx[1] - px[1];
      const l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l;
      for (const s of [-1, 0, 1]) {
        const xx = x - dy * half * s, yy = y + dx * half * s;
        const zz = back ? torsoBack(xx, yy) + lift : torsoFront(xx, yy) - lift - (s === 0 ? 0.0006 : 0);
        p.push(xx, yy, zz);
      }
    }
    for (let j = 0; j < path.length - 1; j++) for (let k = 0; k < 2; k++) {
      const a = j * 3 + k, b = a + 1, c = a + 3, d = a + 4;
      idx.push(a, b, c, b, d, c);
    }
    fixFacing(p, idx, [0, 0, back ? 1 : -1]);
    bld.add({ p, i: idx, mat, color, w });
  };
  const patch = (x0, x1, y0, y1, color, n = 4) => {
    const pp = [], ii = [];
    for (let j = 0; j <= n; j++) for (let k = 0; k <= n; k++) {
      const x = x0 + ((x1 - x0) * k) / n, y = y0 + ((y1 - y0) * j) / n;
      pp.push(x, y, torsoFront(x, y) - 0.0026);
    }
    for (let j = 0; j < n; j++) for (let k = 0; k < n; k++) {
      const a = j * (n + 1) + k, b = a + 1, c = a + n + 1, d = c + 1;
      ii.push(a, b, c, b, d, c);
    }
    fixFacing(pp, ii, [0, 0, -1]);
    bld.add({ p: pp, i: ii, mat: MAT_CLOTH, w: () => [[B.chest, 1]], color: (x, y) => color(x, y, Math.min(x - x0, x1 - x, y - y0, y1 - y)) });
  };
  const button = (x, y, col, r = 0.0052) => {
    const z = torsoFront(x, y) - 0.0042;
    const btn = blob({ c: [x, y, z], r: [r, r, 0.0018], seg: [6, 3] });
    bld.add({ ...btn, mat: MAT_GLOSS, color: col, w: () => tw(y) });
  };
  // שכבת ה-V: חולצה (ועניבה) בפתח הבגד העליון
  if (vNeck) {
    const p = [], idx = [];
    const NY = q.detail ? 8 : 4, NX = q.detail ? 6 : 4;
    const y0 = vNeck.yB, y1 = 1.505;
    for (let j = 0; j <= NY; j++) {
      const y = y0 + ((y1 - y0) * j) / NY;
      const hx = Math.max(0.004, vHalf(Math.min(y, 1.47)) + 0.004);
      for (let k = 0; k <= NX; k++) {
        const x = -hx + (2 * hx * k) / NX;
        p.push(x, y, torsoFront(x, y) - (q.detail ? 0.0015 : 0.0045));
      }
    }
    for (let j = 0; j < NY; j++) for (let k = 0; k < NX; k++) {
      const a = j * (NX + 1) + k, b = a + 1, c = a + NX + 1, d = c + 1;
      idx.push(a, b, c, b, d, c);
    }
    fixFacing(p, idx, [0, 0, -1]);
    bld.add({ p, i: idx, mat: MAT_CLOTH, w: (x, y) => tw(y), color: (x, y) => mulc(C.shirt, 0.97 - 0.12 * smooth(1.46, 1.5, y)) });
    if (hasTie) {
      const path = []; for (let y = Math.max(vNeck.yB - 0.06, 1.07); y <= 1.48; y += 0.03) path.push([0, y]);
      strip(path, 0.016, { lift: q.detail ? 0.0034 : 0.0065, color: (x, y) => mulc(C.trim, (0.95 + 0.05 * Math.sin(y * 400)) * (1 - 0.25 * smooth(0.012, 0.016, Math.abs(x)))) });
    }
  }
  if (q.detail) {
    // פס כפתורים של חולצה (חולצות גלויות)
    if (top === 'shirt' || top === 'colorful_shirt' || top === 'police_uniform') {
      const ys = []; for (let y = 1.06; y <= 1.452; y += 0.035) ys.push([0, y]);
      const pc = top === 'police_uniform' ? mulc(C.main, 0.88) : top === 'colorful_shirt' ? C.trim : C.shirtShade;
      strip(ys, 0.0135, { color: pc });
      for (const y of [1.418, 1.335, 1.252, 1.169, 1.086]) button(0, y, top === 'colorful_shirt' ? lin('#f1f1ee') : mulc(C.shirt, 0.95));
    }
    if (top === 'vest') for (const y of [1.17, 1.115, 1.06]) button(0, y, lin('#2a1d14'), 0.0058);
    if (top === 'suit') { button(0, vNeck.yB - 0.012, mulc(C.main, 0.6), 0.0068); button(0, vNeck.yB - 0.1, mulc(C.main, 0.6), 0.0068); }
    if (top === 'captain_jacket') for (const y of [1.24, 1.15, 1.06]) for (const x of [-0.058, 0.058]) button(x, y, lin('#d9b24c'), 0.0068);
    if (top === 'suit') patch(-0.125, -0.06, 1.33, 1.338, () => mulc(C.main, 0.7), 2); // כיס עליון
  }
  // דשי הז'קט
  if (vNeck && vNeck.lapel) for (const sx of [-1, 1]) {
    const path = [];
    for (let y = vNeck.yB + 0.005; y <= 1.468; y += 0.03) path.push([sx * (vHalf(y) + vNeck.lapel * 0.5 * smooth(vNeck.yB, vNeck.yB + 0.12, y)), y]);
    strip(path, vNeck.lapel * 0.5 * (q.detail ? 1 : 1.2), { lift: q.detail ? 0.0032 : 0.006, color: (x, y) => mulc(C.main, 0.8 + 0.06 * smooth(0, 0.02, Math.abs(x) - vHalf(y))) });
  }
  // רוכסן / פסים
  if (top === 'overalls' || top === 'sport_jacket') {
    const path = []; for (let y = top === 'overalls' ? 1.03 : 1.04; y <= (top === 'overalls' ? 1.47 : vNeck.yB); y += 0.04) path.push([0, y]);
    strip(path, top === 'overalls' ? 0.0045 : 0.006, { lift: 0.0026, color: top === 'overalls' ? mulc(C.trim, 0.9) : C.trim });
  }
  if (top === 'colorful_shirt') {
    for (const xs of [-0.105, -0.055, 0.055, 0.105]) {
      const path = []; for (let y = 1.058; y <= 1.45; y += 0.04) path.push([xs * (1 + 0.15 * smooth(1.25, 1.42, y) * 0), y]);
      strip(path, 0.013, { lift: 0.0022, color: C.main });
      const bp = []; for (let y = 1.058; y <= 1.47; y += 0.04) bp.push([xs, y]);
      strip(bp, 0.013, { lift: 0.0022, back: true, color: C.main });
    }
  }
  if (q.detail) {
    if (top === 'overalls') {
      patch(-0.115, -0.04, 1.27, 1.35, (x, y, e) => mulc(C.main, e < 0.004 ? 0.72 : 0.95)); // כיס חזה
      patch(0.045, 0.11, 1.31, 1.34, (x, y, e) => (e < 0.003 ? mulc(C.trim, 0.9) : lin('#ece8df'))); // תג שם
    }
    if (top === 'police_uniform') {
      for (const sx of [-1, 1]) patch(sx < 0 ? -0.125 : 0.04, sx < 0 ? -0.04 : 0.125, 1.26, 1.345, (x, y, e) => mulc(C.main, (e < 0.0035 ? 0.78 : 0.96) * (y > 1.325 ? 0.88 : 1)));
      patch(0.05, 0.11, 1.36, 1.38, () => lin('#1c2230'), 2); // תג שם
    }
  }

  // ===== צווארון =====
  {
    const seg = q.detail ? 18 : 10, open = 0.42;
    const mk = (r0, r1, y0, y1, frontDrop, rows) => {
      const p = [], idx = [];
      for (let j = 0; j <= rows; j++) {
        const t = j / rows;
        for (let k = 0; k <= seg; k++) {
          const a = -Math.PI + open / 2 + ((Math.PI * 2 - open) * k) / seg;
          const front = Math.pow(Math.max(0, -Math.cos(a)), 3);
          const rr = r0 + (r1 - r0) * t;
          const y = y0 + (y1 - y0) * t - frontDrop * front * (1 - t);
          p.push(Math.sin(a) * rr * 1.05, y, 0.014 + Math.cos(a) * rr);
        }
      }
      for (let j = 0; j < rows; j++) for (let k = 0; k < seg; k++) {
        const a = j * (seg + 1) + k, b = a + 1, c = a + seg + 1, d = c + 1;
        idx.push(a, b, c, b, d, c);
      }
      return { p, i: idx };
    };
    const cw = chainW([[B.neck, 9], [B.chest, DIM.neckY + 0.03]], 0.04);
    const collarCol = top === 'overalls' ? C.main : top === 'sport_jacket' ? C.main : top === 'colorful_shirt' ? C.trim : C.shirt;
    const parts = top === 'sport_jacket'
      ? [mk(0.082, 0.078, 1.488, 1.552, 0.0, q.collarRows)]
      : [mk(0.07, 0.066, 1.505, 1.556, 0.0, q.collarRows), mk(0.083, 0.071, 1.496, 1.56, 0.042, q.collarRows)];
    parts.forEach((part, n) => {
      const back = { p: part.p.slice(), i: part.i.slice() };
      for (let k = 0; k < back.i.length; k += 3) { const t = back.i[k + 1]; back.i[k + 1] = back.i[k + 2]; back.i[k + 2] = t; }
      bld.add({ ...part, mat: MAT_CLOTH, color: mulc(collarCol, n === 0 && parts.length > 1 ? 0.9 : 1), w: (x, y) => cw(y) });
      bld.add({ ...back, mat: MAT_CLOTH, color: mulc(collarCol, 0.82), w: (x, y) => cw(y) });
    });
  }

  // ===== צוואר =====
  {
    const rings = [];
    const nk = 1 + (width - 1) * 0.5 + age * 0.03;
    for (const [y, rx, rz, z] of [[1.47, 0.062, 0.064, 0.016], [1.52, 0.058, 0.06, 0.016], [1.56, 0.056, 0.058, 0.014], [1.60, 0.057, 0.058, 0.012], [1.64, 0.058, 0.058, 0.014]]) {
      rings.push({ c: [0, y, z], rx: rx * nk, rf: rz * nk, rb: rz * nk, n: 2 });
    }
    const part = loft(rings, q.neck);
    const nw = chainW([[B.head, 9], [B.neck, DIM.headY + 0.015], [B.chest, DIM.neckY - 0.01]], 0.03);
    const neckC = L.beard.style === 'full' || L.beard.style === 'short' ? mixc(C.skin, C.beard, 0.25) : C.skin;
    bld.add({ ...part, mat: MAT_SKIN, color: (x, y, z) => mulc(neckC, 0.84 + 0.16 * smooth(1.5, 1.575, y) - 0.1 * gauss(y - 1.585, 0.02) * (z < 0 ? 1 : 0)), w: (x, y) => nw(y) });
  }

  // ===== ראש =====
  const F = L.face;
  const HC = [0, 1.676, 0.0], HR = [0.0775 * (0.97 + 0.06 * (width - 0.9)), 0.112, 0.099];
  const noseType = F.nose;
  const noseK = noseType === 'big' ? 1.28 : noseType === 'round' ? 1.08 : 1;
  const tipK = noseType === 'round' ? 1.55 : noseType === 'big' ? 1.3 : 1;
  const noseP = (X, v) => {
    const vb = 0.2, vt = noseType === 'big' ? -0.27 : -0.25;
    let P = 0;
    if (v < vb + 0.06) {
      const t = clamp01((vb - v) / (vb - vt));
      const sig = (0.0058 + 0.0042 * t) * (noseType === 'big' ? 1.15 : 1);
      const ridge = (0.0018 + 0.0165 * Math.pow(t, 1.7)) * noseK * smooth(vb + 0.06, vb - 0.04, v) * (1 - smooth(vt, vt - 0.085, v));
      P += ridge * Math.exp(-((X / sig) ** 2));
    }
    P += 0.0052 * tipK * gauss(v - vt + 0.012, 0.05 * Math.sqrt(tipK)) * Math.exp(-((X / (0.0092 * Math.sqrt(tipK))) ** 2));
    P += 0.0062 * noseK * gauss(v + 0.295, 0.042) * (gauss(Math.abs(X) - 0.0128 * Math.sqrt(noseK), 0.0062));
    return P;
  };
  const jawK = F.jaw, cheekK = F.cheeks, wr = F.wrinkles;
  const headDeform = (x, y, z, u, v, w) => {
    let X = x, Y = y, Z = z;
    const wf = -w;
    if (wf > 0.5) Z = -(0.5 + (wf - 0.5) * 0.7) * HR[2];
    const jaw = smooth(-0.25, -1.0, v);
    const box = (0.28 + 0.25 * (jawK - 1)) * smooth(-0.25, -0.85, v);
    const cmax = Math.sqrt(Math.max(1e-6, 1 - v * v));
    X *= 1 + box * (1 - Math.min(1, (u / cmax) ** 2));
    X *= 1 - 0.2 * jaw;
    X *= 1 + (0.22 + 0.4 * (jawK - 1)) * smooth(-0.3, -0.75, v);
    X *= 1 + 0.07 * gauss(v + 0.58, 0.16) * gauss(w - 0.05, 0.42);
    if (w > 0) Z *= 1 - 0.4 * smooth(-0.1, -0.95, v); else Z *= 1 - 0.05 * jaw;
    if (v < -0.6 && w < 0) Z -= (0.0065 + 0.004 * (jawK - 1)) * smooth(-0.6, -0.92, v) * gauss(u, 0.42);
    if (v < -0.85) Y -= 0.006 * smooth(-0.85, -1, v) * (w < 0 ? 1 : 0.3);
    X *= 1 + (0.035 + 0.045 * cheekK) * gauss(v + 0.1, 0.25) * (w < 0 ? 1 : 0.35);
    X *= 1 - 0.03 * gauss(v - 0.32, 0.18) * gauss(w + 0.3, 0.5);
    if (w > 0 && v > -0.2) Z *= 1.035;
    if (w < -0.35) {
      const fr = smooth(-0.35, -0.6, w);
      Z -= (0.005 + 0.0015 * age) * gauss(v - 0.27, 0.08) * gauss(u, 0.6) * fr;
      Z += (0.0062 + 0.0012 * age) * gauss(v - 0.125, 0.075) * gauss(Math.abs(u) - 0.39, 0.16) * fr;
      Z -= 0.003 * gauss(v + 0.08, 0.1) * gauss(Math.abs(u) - 0.5, 0.16) * fr;
      Z -= 0.0025 * cheekK * gauss(v + 0.22, 0.14) * gauss(Math.abs(u) - 0.45, 0.2) * fr; // לחיים מלאות
      Z -= noseP(X, v) * fr;
      Z -= 0.0042 * gauss(v + 0.475, 0.05) * gauss(X, 0.018) * fr;
      Z -= 0.0046 * gauss(v + 0.6, 0.048) * gauss(X, 0.016) * fr;
      Z += 0.0022 * gauss(v + 0.537, 0.022) * gauss(X, 0.021) * fr;
      Z += 0.003 * gauss(v + 0.7, 0.05) * gauss(X, 0.02) * fr;
      // קפל האף־שפה (גיל)
      const nl = Math.abs(Math.abs(X) - (0.022 + (-0.3 - v) * 0.03));
      Z += 0.0016 * wr * gauss(nl, 0.004) * smooth(-0.26, -0.32, v) * (1 - smooth(-0.52, -0.58, v)) * fr;
    }
    return [X, Y, Z];
  };
  const headPoint = (az, el) => {
    const u = Math.cos(el) * Math.sin(az), v = Math.sin(el), w = Math.cos(el) * Math.cos(az);
    const qq = headDeform(u * HR[0], v * HR[1], w * HR[2], u, v, w);
    return [HC[0] + qq[0], HC[1] + qq[1], HC[2] + qq[2]];
  };
  const faceZ = (x, y) => {
    let best = null, bd = Infinity;
    let az0 = Math.PI, el0 = 0, span = 1.2;
    for (let pass = 0; pass < 5; pass++) {
      for (let a = -6; a <= 6; a++) for (let e = -6; e <= 6; e++) {
        const az = az0 + (a / 6) * span, el = el0 + (e / 6) * span;
        const pp = headPoint(az, el);
        const d = (pp[0] - x) ** 2 + (pp[1] - y) ** 2;
        if (d < bd) { bd = d; best = [az, el, pp[2]]; }
      }
      az0 = best[0]; el0 = best[1]; span /= 4;
    }
    return best[2];
  };
  // משקל הלסת: החלק שמתחת לקו הפה, בחזית
  const jawW = (v, w) => smooth(-0.545, -0.63, v) * (1 - smooth(-0.2, 0.35, w));
  const headJW = (v, w) => { const j = jawW(v, w); return j > 0.001 ? [[B.head, 1 - j], [B.jaw, j]] : [[B.head, 1]]; };
  const headW = () => [[B.head, 1]];
  // מסכת הזקן על הכדור (u,v,w): 0..1
  const bs = L.beard.style;
  const beardMask = (u, v, w) => {
    if (bs === 'none' || bs === 'stubble') return 0;
    const au = Math.abs(u);
    const front = 1 - smooth(-0.05, 0.45, w);
    const mouth = gauss(v + 0.535, 0.055) * gauss(au, 0.2); // הפה פתוח
    const musY = -0.43 - 0.07 * smooth(0.1, 0.26, au); // השפם יורד לזוויות הפה
    const mus = gauss(v - musY, 0.042) * smooth(0.3, 0.22, au) * front; // שפם
    if (bs === 'mustache') return clamp01(mus * 1.3 - mouth * 0.3);
    const chin = smooth(-0.6, -0.72, v) * smooth(0.42, 0.2, au) * front;
    if (bs === 'goatee') return clamp01(Math.max(mus * 1.2, chin * 1.2) - mouth);
    // מלא / קצר: מהפאות, באלכסון לאורך הלחי אל זוויות הפה, לסת, סנטר ושפם
    const cheekLine = -0.47 + 0.42 * smooth(0.22, 0.8, au); // הגבול העליון בלחי
    const jawArea = smooth(cheekLine + 0.02, cheekLine - 0.07, v) * (1 - smooth(0.2, 0.55, w));
    const sideburn = smooth(0.0, 0.25, w) * smooth(0.55, 0.4, w) * smooth(0.25, 0.05, v) * smooth(-0.5, -0.25, v);
    let m = Math.max(jawArea, mus, sideburn);
    // הפה ומתחת לשפה התחתונה נשארים גלויים (רק שפם מעל וזקן מתחת)
    m *= 1 - clamp01(gauss(v + 0.545, 0.05) * smooth(0.24, 0.15, au) * 1.6);
    m *= 1 - smooth(-0.37, -0.3, v) * smooth(0.3, 0.2, au); // מתחת לאף
    return clamp01(m * 1.1);
  };
  const beardThick = bs === 'full' ? 0.012 : bs === 'short' ? 0.0055 : 0.0045;
  const stubbleK = bs === 'stubble' ? 0.32 : 0;
  const pivots = {};
  let headTop = 1.79;
  {
    const [NA, NE] = q.head;
    const EL0 = -0.22;
    const p = [], idx = [], uvw = [];
    for (let j = 0; j <= NE; j++) {
      const t = -1 + (2 * j) / NE;
      const el = t >= 0 ? EL0 + (Math.PI / 2 - EL0) * Math.pow(t, 1.35) : EL0 - (Math.PI / 2 + EL0) * Math.pow(-t, 1.35);
      for (let k = 0; k < NA; k++) {
        const sv = -1 + (2 * k) / NA;
        const az = Math.PI + Math.PI * Math.sign(sv) * Math.pow(Math.abs(sv), 1.45);
        const pp = headPoint(az, el);
        p.push(pp[0], pp[1], pp[2]);
        uvw.push([Math.cos(el) * Math.sin(az), Math.sin(el), Math.cos(el) * Math.cos(az)]);
      }
    }
    for (let j = 0; j < NE; j++) for (let k = 0; k < NA; k++) {
      const a = j * NA + k, b2 = j * NA + ((k + 1) % NA), c = (j + 1) * NA + k, d = (j + 1) * NA + ((k + 1) % NA);
      idx.push(a, b2, c, b2, d, c);
    }
    fixWindingRadial(p, idx, HC);
    let vi = 0, wi = 0;
    bld.add({
      p, i: idx, mat: MAT_SKIN,
      w: () => { const [, v, w] = uvw[wi++]; return headJW(v, w); },
      color: (x, y, z, nx, ny, nz) => {
        const [u, ly, lw] = uvw[vi++];
        let c = C.skin;
        const front = z < -0.05 ? 1 : 0;
        // צל זקן / זיפים: לפי המסכה (הזקן עצמו — רשת נפרדת; כאן העור מתחתיו מתכהה כדי שלא יהיו חורים)
        const bm = beardMask(u, ly, lw);
        if (bm > 0.6 && bs !== 'mustache') c = mixc(c, mulc(C.beard, 0.9), 0.7 * smooth(0.6, 0.95, bm));
        if (stubbleK || bs === 'none') {
          const jaw = smooth(-0.45, -0.7, ly) * (1 - smooth(0.0, 0.05, z)) * (1 - gauss(x, 0.012) * gauss(ly + 0.53, 0.06));
          const lipUp = gauss(ly + 0.42, 0.04) * gauss(x, 0.02) * front;
          c = mixc(c, mixc(C.skin, C.beard, 0.5), (stubbleK || 0.08) * Math.min(1, jaw + lipUp * 0.6));
        }
        let ao = 1 - (0.1 + 0.08 * age) * gauss(ly - 0.12, 0.08) * gauss(Math.abs(x) - 0.03, 0.02) * front;
        ao *= 1 - 0.14 * smooth(-0.75, -0.98, ly) * (z > -0.05 ? 1 : 0.4);
        ao *= 1 - 0.18 * gauss(ly + 0.31, 0.03) * gauss(Math.abs(x) - 0.007, 0.006) * (ny < -0.2 ? 1 : 0) * front;
        // קמטים: מצח, זוויות העיניים, קפל האף־שפה
        if (wr > 0 && front) {
          const fh = Math.max(gauss(ly - 0.43, 0.012), gauss(ly - 0.5, 0.012), gauss(ly - 0.57, 0.012) * 0.7) * gauss(u, 0.35);
          const crow = gauss(Math.abs(u) - 0.63, 0.04) * Math.max(gauss(ly - 0.14, 0.015), gauss(ly - 0.09, 0.015)) * 0.8;
          const nl = gauss(Math.abs(Math.abs(x) - (0.022 + (-0.3 - ly) * 0.03)), 0.0035) * smooth(-0.27, -0.32, ly) * (1 - smooth(-0.52, -0.58, ly));
          ao *= 1 - wr * (0.1 * fh + 0.09 * crow + 0.12 * nl);
        }
        c = mulc(c, ao);
        const lipU = gauss(ly + 0.475, 0.03) * gauss(x, 0.016), lipL = gauss(ly + 0.59, 0.035) * gauss(x, 0.014);
        c = mixc(c, C.lip, Math.min(0.85, 0.8 * lipU + 0.9 * lipL) * front * (1 - Math.min(1, bm * 1.5) * 0.6));
        c = mulc(c, 1 - 0.5 * gauss(ly + 0.537, 0.02) * gauss(x, 0.019) * front);
        c = mixc(c, C.lip, (0.08 + 0.06 * cheekK) * gauss(ly + 0.12, 0.18) * gauss(Math.abs(x) - 0.045, 0.025) * front);
        return c;
      },
    });

    // הפה: פנים כהים (נראים כשהלסת נפתחת), שפתיים
    const yU = 1.6215, yL = 1.6105, yM = 1.6162;
    if (q.detail) {
      const inside = blob({ c: [0, yM - 0.002, faceZ(0, yM) + 0.009], r: [0.019, 0.0085, 0.008], seg: [8, 4] });
      bld.add({ ...inside, mat: MAT_SKIN, w: headW, color: lin('#3a1e1a') });
      const up = blob({ c: [0, yU, faceZ(0, yU) + 0.0031], r: [0.0185, 0.0036, 0.0036], seg: [10, 3],
        deform: (x, y, z) => [x, y - 0.0016 * (x / 0.0185) ** 2, z + 0.0034 * (x / 0.0185) ** 2] });
      bld.add({ ...up, mat: MAT_SKIN, w: headW, color: mixc(C.skin, C.lip, 0.55) });
      const lo = blob({ c: [0, yL, faceZ(0, yL) + 0.0032], r: [0.0165, 0.0043, 0.0041], seg: [10, 3],
        deform: (x, y, z) => [x, y + 0.0012 * (x / 0.0165) ** 2, z + 0.0034 * (x / 0.0165) ** 2] });
      bld.add({ ...lo, mat: MAT_SKIN, w: () => [[B.jaw, 1]], color: mixc(C.skin, C.lip, 0.62) });
      const line = blob({ c: [0, yM, faceZ(0, yM) + 0.0016], r: [0.0205, 0.0009, 0.0028], seg: [10, 2],
        deform: (x, y, z) => [x, y + 0.0011 * (x / 0.0205) ** 2, z + 0.0036 * (x / 0.0205) ** 2] });
      bld.add({ ...line, mat: MAT_SKIN, w: headW, color: mulc(C.lip, 0.45) });
    }
    pivots.jaw = JAW_PIVOT.slice();

    // עיניים, עפעפיים, גבות, אוזניים
    const browT = L.brows.thick;
    for (const sx of [-1, 1]) {
      const ex = sx * 0.0315, ey = 1.6855;
      const ez = faceZ(ex, ey) + 0.0042;
      const lidBone = sx < 0 ? B.lidL : B.lidR;
      pivots[sx < 0 ? 'lidL' : 'lidR'] = [ex, ey, ez];
      if (q.eye) {
        const scl = blob({ c: [ex, ey, ez], r: [0.0125, 0.0078, 0.0072], seg: [10, 6] });
        bld.add({ ...scl, mat: MAT_GLOSS, w: headW, color: mulc(C.sclera, 1 - 0.06 * age) });
        const iris = blob({ c: [ex - sx * 0.0004, ey + 0.0004, ez - 0.006], r: [0.0059, 0.0059, 0.0021], seg: [8, 3] });
        bld.add({ ...iris, mat: MAT_GLOSS, w: headW, color: C.iris });
        const pupil = blob({ c: [ex - sx * 0.0004, ey + 0.0004, ez - 0.0079], r: [0.0024, 0.0024, 0.0007], seg: [6, 2] });
        bld.add({ ...pupil, mat: MAT_GLOSS, w: headW, color: [0.008, 0.008, 0.008] });
        // עפעף עליון: קליפה מעל הגלגל (עצם העפעף מסובבת אותה מטה במצמוץ)
        {
          const pp = [], ii = [];
          const NAz = 10, NEl = 4;
          for (let j = 0; j <= NEl; j++) for (let k = 0; k <= NAz; k++) {
            const el = 0.6 + (1.3 - 0.6) * (j / NEl) - 0.1 * age * (1 - j / NEl);
            const az = Math.PI - 1.45 + (2.9 * k) / NAz;
            const cx = Math.cos(el) * Math.sin(az), cy = Math.sin(el), cz = Math.cos(el) * Math.cos(az);
            pp.push(ex + cx * 0.0136, ey + cy * 0.0088 + 0.0004, ez + cz * 0.0083);
          }
          for (let j = 0; j < NEl; j++) for (let k = 0; k < NAz; k++) {
            const a = j * (NAz + 1) + k, b = a + 1, c = a + NAz + 1, d = c + 1;
            ii.push(a, b, c, b, d, c);
          }
          fixWindingRadial(pp, ii, [ex, ey, ez]);
          let li = 0;
          bld.add({ p: pp, i: ii, mat: MAT_SKIN, w: () => [[lidBone, 1]], color: () => { const j = Math.floor(li++ / (NAz + 1)); return j === 0 ? mulc(C.brow, 0.7) : mulc(C.skin, 0.93 - 0.03 * age); } });
        }
        const low = blob({ c: [ex, ey - 0.0075, ez - 0.003], r: [0.012, 0.0018 + 0.001 * age, 0.0042], seg: [8, 2],
          deform: (x, y, z) => [x, y + 0.002 * (x / 0.012) ** 2, z + 0.0015 * (x / 0.012) ** 2] });
        bld.add({ ...low, mat: MAT_SKIN, w: headW, color: mulc(C.skin, 0.88 - 0.05 * age) });
      } else {
        const dot = blob({ c: [ex, ey, ez - 0.004], r: [0.0115, 0.0068, 0.005], seg: [6, 3] });
        bld.add({ ...dot, mat: MAT_GLOSS, w: headW, color: mixc(C.sclera, C.iris, 0.55) });
      }
      const bx = sx * 0.0345, by = 1.7045 + 0.001 * (browT - 0.6);
      const br = [0.0188 * (0.95 + 0.1 * browT), 0.0024 + 0.0024 * browT, 0.0032 + 0.0016 * browT];
      const brow = blob({ c: [bx, by, faceZ(bx, by) - 0.0004], r: br, seg: q.eye ? [8, 3] : [6, 2], m: rotM(0, sx * 0.22, sx * -0.06),
        deform: (x, y, z) => [x, y - 0.0026 * (x / br[0]) ** 2 + (sx * x > 0 ? -0.0016 * (x / br[0]) ** 2 : 0.0006), z + 0.003 * (x / br[0]) ** 2] });
      bld.add({ ...brow, mat: MAT_SKIN, w: headW, color: C.brow });
      const ear = blob({ c: [sx * (HR[0] - 0.001), 1.674, 0.012], r: [0.0085, 0.028 + 0.003 * age, 0.0175], seg: q.eye ? [8, 6] : [5, 3], m: rotM(-0.14, sx * 0.14, 0),
        deform: (x, y, z) => [x * (1 - 0.35 * (y < 0 ? -y / 0.028 : 0)), y, z * (1 - 0.25 * (y < -0.01 ? 1 : 0))] });
      bld.add({ ...ear, mat: MAT_SKIN, w: headW, color: (x) => mulc(C.skin, Math.abs(x) > HR[0] + 0.004 ? 0.97 : 0.8) });
    }

    // ===== שיער =====
    const hs = L.hair.style;
    const covered = acc.has('captain_hat') || acc.has('police_cap');
    {
      const [su, sv] = q.hair;
      const pp = [], ii = [], tt = [], azs = [];
      const recede = hs === 'receding' ? 1 : 0;
      const hairline = (az) => {
        const f = Math.cos(az);
        const side = Math.abs(Math.sin(az));
        let front = 0.46 + 0.07 * gauss(side - 0.5, 0.17) - 0.015 * gauss(Math.sin(az), 0.12);
        if (recede) front = 0.58 + 0.17 * gauss(side - 0.42, 0.2) - 0.04 * gauss(Math.sin(az), 0.15);
        if (hs === 'curly') front -= 0.03;
        const temple = 0.26 + 0.04 * recede;
        const back = -0.42;
        if (f < 0) return front + (temple - front) * Math.pow(side, 2.2);
        const aboveEar = 0.2 - 0.05 * side;
        return aboveEar + (back - aboveEar) * Math.pow(f, 1.3);
      };
      // הגבול העליון (קרחת): למעלה מזה — עור
      const bald = hs === 'bald_ring';
      const topEl = (az) => (bald ? Math.asin(Math.min(0.42, 0.42 - 0.6 * smooth(0.1, 0.55, -Math.cos(az)))) : Math.PI / 2);
      const hairlineB = (az) => (bald ? Math.min(hairline(az), 0.42 - 0.6 * smooth(0.1, 0.55, -Math.cos(az)) - 0.0001) : hairline(az));
      for (let j = 0; j <= sv; j++) {
        for (let k = 0; k < su; k++) {
          const az = (k / su) * Math.PI * 2;
          const elMin = Math.asin(Math.max(-1, Math.min(1, hairlineB(az))));
          const elMax = topEl(az);
          const t = j / sv;
          const el = elMax - (elMax - elMin) * Math.pow(t, 0.9);
          const pt = headPoint(az, el);
          const dx = pt[0] - HC[0], dy = pt[1] - HC[1], dz = pt[2] - HC[2];
          const Lh = Math.hypot(dx, dy, dz);
          const topS = Math.sin(el);
          let thick;
          if (hs === 'curly') thick = (0.009 + 0.016 * smooth(0.0, 0.8, topS) + 0.003 * Math.sin(az * 9) * Math.sin(el * 11)) * (1 - smooth(0.8, 1.0, t)) + 0.0012;
          else if (hs === 'slick') thick = (0.003 + 0.0065 * smooth(0.1, 0.9, topS)) * (1 - smooth(0.75, 1.0, t)) + 0.0008;
          else if (recede) thick = (0.003 + 0.005 * smooth(0.1, 0.9, topS)) * (1 - smooth(0.7, 1.0, t)) + 0.0008;
          else if (bald) thick = (0.0045 * (1 - smooth(0.75, 1, t)) + 0.0008) * smooth(0.0, 0.25, t);
          else thick = (0.004 + 0.0105 * smooth(0.1, 0.9, topS) + 0.002 * (Math.cos(az) > 0 ? 1 : 0)) * (1 - smooth(0.72, 1.0, t)) + 0.0009;
          if (hs === 'side') thick += 0.004 * smooth(0.3, 0.9, topS) * (Math.sin(az) > -0.25 ? 1 : 0.4);
          if (covered) thick *= 0.6;
          const frontD = Math.cos(az) < 0 ? -Math.cos(az) : 0;
          const lift = (hs === 'slick' ? 0.001 : 0.003) * frontD * smooth(0.6, 0.9, t) * (1 - smooth(0.95, 1, t));
          const s = (Lh + thick + lift) / Lh;
          pp.push(HC[0] + dx * s, HC[1] + dy * s, HC[2] + dz * s);
          tt.push(t); azs.push([az, el]);
          if (!bald) headTop = Math.max(headTop, HC[1] + dy * s);
        }
      }
      for (let j = 0; j < sv; j++) for (let k = 0; k < su; k++) {
        const a = j * su + k, b = j * su + ((k + 1) % su), c = (j + 1) * su + k, d = (j + 1) * su + ((k + 1) % su);
        ii.push(a, b, c, b, d, c);
      }
      fixWindingRadial(pp, ii, HC);
      let vi = 0;
      const hairC = C.hair;
      bld.add({
        p: pp, i: ii, mat: hs === 'slick' ? MAT_GLOSS : MAT_SKIN, w: headW,
        color: (x, y, z) => {
          const t = tt[vi], [az, el] = azs[vi]; vi++;
          let c = hairC;
          if (hs === 'curly') c = mulc(c, 0.82 + 0.3 * Math.max(0, Math.sin(az * 9 + 1.3) * Math.sin(el * 11 + 0.7)));
          else if (hs === 'slick') c = mulc(c, 0.9 + 0.12 * Math.sin(az * 26));
          else c = mulc(c, 0.94 + 0.08 * Math.sin(az * 17 + el * 9));
          if (hs === 'side' && Math.abs(x + 0.03) < 0.004 && y > HC[1] + 0.06 && z < 0.02) c = mulc(c, 0.55); // שביל
          const edge = bald ? Math.max(smooth(0.8, 1.0, t), smooth(0.2, 0.0, t)) : smooth(0.8, 1.0, t);
          return mixc(c, mixc(C.skin, hairC, 0.45), edge);
        },
      });
      if (!bald && !covered) headTop += 0.0; else headTop = HC[1] + HR[1] * HEAD_SCALE + 0.01;
    }

    // ===== זקן ושפם: קליפה מעל הפנים לפי המסכה =====
    if (bs !== 'none' && bs !== 'stubble') {
      const [NA2, NE2] = q.beard;
      const pp = [], ii = [], mm = [], uv = [];
      const az0 = Math.PI - (bs === 'mustache' || bs === 'goatee' ? 0.9 : 1.75), az1 = 2 * Math.PI - az0, el0 = bs === 'mustache' ? -0.75 : -1.5, el1 = bs === 'mustache' ? -0.3 : 0.05;
      for (let j = 0; j <= NE2; j++) for (let k = 0; k <= NA2; k++) {
        const az = az0 + ((az1 - az0) * k) / NA2;
        const tj = j / NE2;
        let el, m;
        if (bs === 'full' || bs === 'short') {
          // הרשת עצמה עוקבת אחרי קו הלחי (בלי "מדרגות"): לכל זווית — מתחת לסנטר עד הגבול העליון
          const sa = Math.abs(Math.sin(az));
          const vTop = -0.45 + 0.47 * smooth(0.25, 0.92, sa);
          el = el0 + (Math.asin(vTop) - el0) * Math.pow(tj, 0.8);
          const u = Math.cos(el) * Math.sin(az), v = Math.sin(el), w = Math.cos(el) * Math.cos(az);
          const au = Math.abs(u);
          const musY = -0.43 - 0.07 * smooth(0.1, 0.26, au);
          m = smooth(1.0, 0.72, tj) * (1 - smooth(0.25, 0.6, w));
          m = Math.max(m, gauss(v - musY, 0.042) * smooth(0.3, 0.22, au));
          m *= 1 - clamp01(gauss(v + 0.545, 0.05) * smooth(0.24, 0.15, au) * 1.6);
          m *= 1 - smooth(-0.37, -0.3, v) * smooth(0.3, 0.2, au);
          m = clamp01(m * 1.1);
        } else {
          el = el0 + (el1 - el0) * Math.pow(tj, 0.85);
          m = beardMask(Math.cos(el) * Math.sin(az), Math.sin(el), Math.cos(el) * Math.cos(az));
        }
        const u = Math.cos(el) * Math.sin(az), v = Math.sin(el), w = Math.cos(el) * Math.cos(az);
        const pt = headPoint(az, el);
        const dx = pt[0] - HC[0], dy = pt[1] - HC[1], dz = pt[2] - HC[2];
        const Lb = Math.hypot(dx, dy, dz);
        let th = beardThick * smooth(0.0, 0.7, m) + 0.0016;
        if (bs === 'full') th *= 1 + 0.5 * smooth(-0.55, -0.95, v); // נפח בסנטר
        const s = (Lb + th) / Lb;
        let X = HC[0] + dx * s, Y = HC[1] + dy * s, Z = HC[2] + dz * s;
        if (bs === 'full' || bs === 'short') { // הזקן נופל מעט מתחת לסנטר
          const hang = (bs === 'full' ? 0.026 : 0.008) * m * smooth(-0.7, -1, v) * (1 - smooth(-0.2, 0.3, w));
          Y -= hang; Z -= hang * 0.35;
        }
        pp.push(X, Y, Z); mm.push(m); uv.push([v, w, az, el]);
      }
      for (let j = 0; j < NE2; j++) for (let k = 0; k < NA2; k++) {
        const a = j * (NA2 + 1) + k, b = a + 1, c = a + NA2 + 1, d = c + 1;
        if (Math.max(mm[a], mm[b], mm[c]) > 0.04) ii.push(a, b, c);
        if (Math.max(mm[b], mm[d], mm[c]) > 0.04) ii.push(b, d, c);
      }
      fixWindingRadial(pp, ii, HC);
      let vi = 0, wi = 0;
      bld.add({
        p: pp, i: ii, mat: MAT_SKIN,
        w: () => { const [v, w] = uv[wi++]; return headJW(v, w); },
        color: () => {
          const m = mm[vi]; const [, , az, el] = uv[vi]; vi++;
          const c = mulc(C.beard, 0.86 + 0.16 * Math.sin(az * 23 + el * 7) * Math.sin(el * 19));
          return mixc(mixc(C.skin, C.beard, 0.12), c, smooth(0.06, 0.45, m));
        },
      });
    }

    addAccessories({ bld, B, C, L, q, acc, HC, HR, headPoint, faceZ, torsoFront, torsoBack, tw, strip, patch, age, headW });
  }

  // ===== ידיים =====
  const sleeve = { suit: 'jacket', captain_jacket: 'captain', sport_jacket: 'sport', overalls: 'rolled', police_uniform: 'police', colorful_shirt: 'shirtMain' }[top] || 'shirt';
  const armPart = (sx) => {
    const x = sx * DIM.shoulderX, z0 = 0.01;
    const thick = sleeve === 'jacket' || sleeve === 'captain' ? 0.006 : sleeve === 'sport' ? 0.008 : 0;
    const prof = [
      [1.452, 0.012, 0.012, 'sh'], [1.446, 0.040, 0.044, 'sh'], [1.432, 0.055, 0.057, 'sh'], [1.41, 0.059, 0.06, 'sh'],
      [1.390, 0.056, 0.058, 'sh'], [1.320, 0.050, 0.053, 'sh'], [1.240, 0.047, 0.049, 'sh'], [1.175, 0.044, 0.046, 'sh'],
      [1.120, 0.045, 0.047, 'sh'], [1.050, 0.042, 0.043, 'sh'], [0.985, 0.038, 0.037, 'sh'], [0.958, 0.036, 0.034, 'sh'],
      [0.958, 0.038, 0.036, 'cuff'], [0.912, 0.036, 0.034, 'cuff'], [0.912, 0.024, 0.022, 'cuffIn'],
      [0.918, 0.0265, 0.0235, 'skin'], [0.895, 0.0255, 0.021, 'skin'], [0.875, 0.024, 0.02, 'skin'],
    ].map((r) => {
      const t = r.slice();
      const k = 1 + (width - 1) * 0.7 + belly * 0.04 * (t[0] > 1.15 ? 1 : 0);
      if (t[3] !== 'skin' && t[3] !== 'cuffIn') { t[1] = t[1] * k + thick * (t[0] < 1.44 ? 1 : 0.5); t[2] = t[2] * k + thick * (t[0] < 1.44 ? 1 : 0.5); }
      if (t[3] === 'skin') { t[1] *= 1 + (width - 1) * 0.5; t[2] *= 1 + (width - 1) * 0.5; }
      return t;
    });
    if (sleeve === 'rolled') {
      for (const r of prof) if (r[0] < 1.12 && r[3] !== 'skin') { r[3] = r[0] > 1.075 ? 'cuff' : 'skin'; if (r[3] === 'skin') { r[1] *= 0.9; r[2] *= 0.9; } }
    }
    if (sleeve === 'jacket' || sleeve === 'captain') {
      // שרוול הז'קט נגמר מעל חפת החולצה
      for (const r of prof) if (r[3] === 'cuff' || (r[3] === 'sh' && r[0] < 0.96)) { r[3] = r[0] > 0.94 ? 'sh' : 'shirtCuff'; }
    }
    const rings = prof.map(([y, rx, rz, col]) => ({ c: [x, y, z0], rx, rf: rz, rb: rz, n: 2, col }));
    const seg = q.arm;
    const part = loft(rings, seg);
    const cols = [];
    for (const r of rings) for (let k = 0; k < seg; k++) cols.push(r.col);
    const ua = sx < 0 ? B.upperArmL : B.upperArmR, fa = sx < 0 ? B.foreArmL : B.foreArmR, hd = sx < 0 ? B.handL : B.handR;
    const aw = chainW([[ua, 9], [fa, DIM.elbowY], [hd, DIM.wristY - 0.01]], 0.035);
    const sleeveC = sleeve === 'shirt' ? C.shirt : C.main;
    let vi = 0;
    bld.add({
      ...part, mat: MAT_CLOTH,
      color: (px, py, pz) => {
        const tag = cols[vi++];
        if (tag === 'skin') return C.skin;
        if (tag === 'cuffIn') return mulc(sleeve === 'jacket' || sleeve === 'captain' ? C.shirt : sleeveC, 0.6);
        if (tag === 'shirtCuff') return mulc(C.shirt, 0.97);
        const inner = (px - x) * -sx;
        const outer = (px - x) * sx;
        let ao = 1 - 0.1 * smooth(0.0, 0.04, inner) * smooth(1.42, 1.3, py);
        if (tag === 'cuff') ao *= 0.97;
        ao *= 1 - 0.1 * gauss(py - 0.958, 0.006);
        ao *= 1 - 0.06 * gauss(py - DIM.elbowY, 0.03) * (pz > z0 ? 1 : 0);
        let c = mulc(sleeveC, ao);
        if (sleeve === 'sport') {
          if (tag === 'cuff') c = mulc(C.main, 0.78);
        }
        if (sleeve === 'captain' && (gauss(py - 0.975, 0.004) > 0.5 || gauss(py - 0.995, 0.004) > 0.5)) c = lin('#d6b25a');
        if (sleeve === 'rolled' && tag === 'cuff') c = mulc(C.main, 0.85);
        return c;
      },
      w: (px, py) => {
        const ws = aw(py);
        if (py > 1.40) ws.push([B.chest, 0.6 * smooth(1.40, 1.475, py)]);
        return ws;
      },
    });
  };
  armPart(-1); armPart(1);
  // פס לאורך השרוול החיצוני (ז'קט ספורט): רצועה דקה מעל השרוול
  if (sleeve === 'sport') for (const sx of [-1, 1]) {
    const x = sx * DIM.shoulderX, z0 = 0.01;
    const rows = [[1.44, 0.047], [1.41, 0.068], [1.39, 0.066], [1.32, 0.06], [1.24, 0.057], [1.175, 0.054], [1.12, 0.055], [1.05, 0.052], [0.99, 0.048]];
    const p = [], idx = [];
    const k = 1 + (width - 1) * 0.7;
    for (const [y, r] of rows) for (const a of [-0.2, 0, 0.2]) {
      const rr = r * k + 0.0022;
      p.push(x + sx * Math.cos(a) * rr, y, z0 + Math.sin(a) * rr);
    }
    for (let j = 0; j < rows.length - 1; j++) for (let n = 0; n < 2; n++) { const a = j * 3 + n; idx.push(a, a + 1, a + 3, a + 1, a + 4, a + 3); }
    fixFacing(p, idx, [sx, 0, 0]);
    const ua = sx < 0 ? B.upperArmL : B.upperArmR, fa = sx < 0 ? B.foreArmL : B.foreArmR, hd = sx < 0 ? B.handL : B.handR;
    const aw = chainW([[ua, 9], [fa, DIM.elbowY], [hd, DIM.wristY - 0.01]], 0.035);
    bld.add({ p, i: idx, mat: MAT_CLOTH, color: C.trim, w: (px, py) => { const ws = aw(py); if (py > 1.40) ws.push([B.chest, 0.6 * smooth(1.40, 1.475, py)]); return ws; } });
  }

  // כפות ידיים
  const handParts = () => {
    const parts = [];
    const ox = -DIM.shoulderX, oy = DIM.wristY, oz = 0.01;
    const hk = 1 + (width - 1) * 0.5;
    if (!q.hand) {
      parts.push(blob({ c: [ox + 0.002, oy - 0.07, oz], r: [0.017 * hk, 0.07, 0.042 * hk], n: 2.4, seg: [6, 4] }));
      return parts;
    }
    const palm = blob({ c: [ox + 0.002, oy - 0.052, oz], r: [0.0155 * hk, 0.05, 0.041 * hk], n: 2.8, seg: [8, 5],
      deform: (x, y, z) => [x * (1 - 0.25 * smooth(0.02, -0.05, y)), y, z * (1 + 0.08 * smooth(0.02, -0.04, y))] });
    parts.push(palm);
    const fingers = [[-0.0255, 0.074, 0.0095], [-0.0085, 0.081, 0.0098], [0.0085, 0.077, 0.0095], [0.0245, 0.063, 0.0087]];
    for (const [fz, flen, fr0] of fingers) {
      const fr = fr0 * hk;
      const L1 = flen * 0.55, L2 = flen * 0.45;
      const base = [ox + 0.003, oy - 0.096, oz + fz * hk];
      const c1 = 0.3, c2 = 0.58;
      const m1 = rotM(0, 0, c1);
      const seg1 = blob({ c: [0, 0, 0], r: [fr, L1 / 2 + fr * 0.5, fr * 1.05], seg: [5, 3], n: 2.3 });
      const t1 = new THREE.Matrix4().makeTranslation(base[0], base[1], base[2]).multiply(m1).multiply(new THREE.Matrix4().makeTranslation(0, -L1 / 2, 0));
      parts.push(applyM(seg1, t1));
      const tip = new THREE.Vector3(0, -L1, 0).applyMatrix4(new THREE.Matrix4().makeTranslation(base[0], base[1], base[2]).multiply(m1));
      const seg2 = blob({ c: [0, 0, 0], r: [fr * 0.92, L2 / 2 + fr * 0.4, fr * 0.97], seg: [5, 3], n: 2.3 });
      const t2 = new THREE.Matrix4().makeTranslation(tip.x, tip.y, tip.z).multiply(rotM(0, 0, c1 + c2)).multiply(new THREE.Matrix4().makeTranslation(0, -L2 / 2, 0));
      parts.push(applyM(seg2, t2));
    }
    const th1 = blob({ c: [0, 0, 0], r: [0.0115 * hk, 0.022, 0.0115 * hk], seg: [5, 3], n: 2.2 });
    const tm = new THREE.Matrix4().makeTranslation(ox + 0.004, oy - 0.03, oz - 0.034).multiply(rotM(0.42, 0, 0.26)).multiply(new THREE.Matrix4().makeTranslation(0, -0.02, 0));
    parts.push(applyM(th1, tm));
    const th2 = blob({ c: [0, 0, 0], r: [0.0102 * hk, 0.019, 0.0102 * hk], seg: [5, 3], n: 2.2 });
    const tm2 = new THREE.Matrix4().makeTranslation(ox + 0.004, oy - 0.03, oz - 0.034).multiply(rotM(0.42, 0, 0.26)).multiply(new THREE.Matrix4().makeTranslation(0, -0.042, 0)).multiply(rotM(0.1, 0, 0.3)).multiply(new THREE.Matrix4().makeTranslation(0, -0.017, 0));
    parts.push(applyM(th2, tm2));
    return parts;
  };
  const handC = mulc(C.skin, 0.97);
  for (const part of handParts()) {
    bld.add({ ...part, mat: MAT_SKIN, w: () => [[B.handL, 1]], color: (x) => mulc(handC, x > -DIM.shoulderX + 0.008 ? 0.93 : 1) });
    bld.add({ ...mirror(part), mat: MAT_SKIN, w: () => [[B.handR, 1]], color: (x) => mulc(handC, x < DIM.shoulderX - 0.008 ? 0.93 : 1) });
  }

  // ===== רגליים =====
  const legPart = (sx) => {
    const x = sx * DIM.legX;
    const lk = 1 + (width - 1) * 0.6;
    const prof = [
      [1.0, 0.07, 0.075, 0.0], [0.95, 0.089, 0.093, 0.0], [0.88, 0.086, 0.09, -0.002], [0.78, 0.079, 0.083, -0.003],
      [0.66, 0.071, 0.075, -0.003], [0.56, 0.063, 0.067, -0.003], [0.505, 0.061, 0.065, -0.004], [0.45, 0.06, 0.064, -0.002],
      [0.36, 0.059, 0.063, 0.0], [0.26, 0.057, 0.061, 0.0], [0.16, 0.056, 0.06, 0.0], [0.085, 0.057, 0.061, 0.0],
      [0.04, 0.058, 0.063, 0.002], [0.04, 0.05, 0.054, 0.002], [0.07, 0.042, 0.045, 0.004],
    ];
    const rings = prof.map(([y, rx, rz, z]) => ({ c: [x, y, z], rx: rx * lk * (y > 0.7 ? 1 + belly * 0.05 : 1), rf: rz * lk, rb: rz * lk, n: 2.1 }));
    const part = loft(rings, q.leg);
    const th = sx < 0 ? B.thighL : B.thighR, sh = sx < 0 ? B.shinL : B.shinR;
    const lw = chainW([[B.hips, 9], [th, DIM.thighY + 0.02], [sh, DIM.kneeY]], 0.045);
    const legC = top === 'overalls' ? C.main : C.trousers;
    bld.add({
      ...part, mat: MAT_CLOTH,
      color: (px, py, pz) => {
        const inner = (px - x) * -sx;
        let ao = 1 - 0.18 * smooth(0.0, 0.06, inner) * smooth(0.7, 0.88, py);
        ao *= 1 + 0.06 * gauss(px - x, 0.012) * (pz < 0 ? 1 : 0) * (py < 0.85 ? 1 : 0);
        ao *= 1 - 0.08 * gauss(py - 0.47, 0.03) * (pz > 0 ? 1 : 0);
        if (py < 0.045) ao *= 0.7;
        let c = mulc(legC, ao);
        if (top === 'police_uniform' && (px - x) * sx > 0.05 && Math.abs(pz) < 0.012 && py > 0.1) c = lin('#c9a64a'); // פס צד
        return c;
      },
      w: (px, py) => lw(py),
    });
  };
  legPart(-1); legPart(1);

  // ===== נעליים =====
  const sneaker = C.shoe[0] > 0.6 && C.shoe[1] > 0.6;
  const shoePart = (sx) => {
    const x = sx * DIM.legX;
    const prof = [
      [0.072, 0.012, 0.075, 0.0], [0.066, 0.034, 0.098, 0.0], [0.045, 0.042, 0.105, 0.0], [0.01, 0.044, 0.1, 0.0],
      [-0.04, 0.046, 0.085, 0.0], [-0.09, 0.05, 0.068, 0.0], [-0.14, 0.05, 0.056, 0.0], [-0.18, 0.045, 0.047, 0.0],
      [-0.205, 0.034, 0.038, 0.0], [-0.218, 0.018, 0.03, 0.0], [-0.222, 0.004, 0.024, 0.0],
    ];
    const rings = prof.map(([z, rx, tp, bot]) => {
      const cy = (tp + bot) / 2, hh = (tp - bot) / 2;
      return { c: [x + sx * 0.004 * (-z / 0.22), cy, z], a: [1, 0, 0], b: [0, 1, 0], rx: rx * (sneaker ? 1.06 : 1), rf: hh * (sneaker ? 1.06 : 1), rb: hh, nf: 5, nb: 2.2 };
    });
    const part = loft(rings, q.shoe, { capStart: true, capEnd: true });
    const ft = sx < 0 ? B.footL : B.footR;
    bld.add({
      ...part, mat: sneaker ? MAT_CLOTH : MAT_GLOSS,
      color: (px, py, pz) => {
        if (py < (sneaker ? 0.026 : 0.017)) return C.sole;
        let c = C.shoe;
        if (py > 0.09 && pz > -0.03) c = mulc(c, 0.75);
        c = mulc(c, 1 - 0.3 * gauss(pz + 0.1, 0.004) * smooth(0.05, 0.07, py));
        if (sneaker && Math.abs(Math.abs(px - x) - 0.045) < 0.006 && py > 0.03 && py < 0.07 && pz > -0.12 && pz < 0.0) c = C.trousers; // פס צד
        return c;
      },
      w: () => [[ft, 1]],
    });
  };
  shoePart(-1); shoePart(1);

  // ראש מוגדל מעט (כמו ביוסף), כולל הלסת, העפעפיים והאביזרים שעל הראש
  scaleHead(bld, pivots);
  const geometry = bld.build();
  return { geometry, triangles: geometry.index.count / 3, pivots, headTop: HEAD_SCALE_C[1] + (headTop - HEAD_SCALE_C[1]) * HEAD_SCALE };
}

function scaleHead(bld, pivots) {
  const c = HEAD_SCALE_C, k = HEAD_SCALE;
  const n = bld.pos.length / 3;
  for (let v = 0; v < n; v++) {
    let s = 0;
    for (let j = 0; j < 4; j++) if (HEAD_BONES.has(bld.si[v * 4 + j])) s += bld.sw[v * 4 + j];
    if (s < 0.999) continue;
    for (let a = 0; a < 3; a++) bld.pos[v * 3 + a] = c[a] + (bld.pos[v * 3 + a] - c[a]) * k;
  }
  for (const key of Object.keys(pivots)) pivots[key] = pivots[key].map((x, a) => c[a] + (x - c[a]) * k);
}
