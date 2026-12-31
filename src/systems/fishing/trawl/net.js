// דיג ברשת — מה שזז סביב הרשת: הרשת שנפרסת מהתוף אל המים, המצופים, הכבלים ולוחות הפתיחה, השק המלא, הדגים שנשפכים לסיפון,
// הדגים שעל השולחן ובארגזים, והיצורים שחוזרים לים. הכול ב-instancing או ברשת אחת לכל חלק. הדגים — הדגמים של הדיג (models/).
import * as THREE from 'three';
import { Geo, S, uvOf, mesh, netMat, shipMat } from './geo.js';
import { takeGeometry, dropGeometry } from '../models/fish.js';
import { fishInst, setAnim } from '../models/mat.js';
import { DECK, DRUM, GANTRY, WIRE, POUND, TABLE, RAMP, crateGeo } from './ship.js';

const cl = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v), lerp = (a, b, k) => a + (b - a) * k, sm = (k) => { k = cl(k); return k * k * (3 - 2 * k); };
const rnd = (i, k = 0) => { const q = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return q - Math.floor(q); };
const NF = 26, NS = 18, NB = 54, NP = 150, ND = 90;
export const CRATES = [[-2.5, 6.35], [-2.5, 7.0], [-2.5, 7.65], [-2.5, 8.3]];

// ---------- יצורים שחוזרים למים ----------
const CREATURE = {
  turtle(g) { // צב ים: שריון עם לוחות, סנפירים
    g.lathe([0, 0.02, 0], [0, 0.2, 0], [[0, 0.3, '#d9c98f'], [0.25, 0.33, '#6b5a2e'], [0.6, 0.26, '#7d6a38'], [0.85, 0.14, '#8f7a42'], [1, 0.02, '#8f7a42']], '#7d6a38', S.plastic, 10); for (let i = 0; i < 6; i++) { const a = i * 1.047; g.ball(Math.cos(a) * 0.17, 0.155, Math.sin(a) * 0.17, 0.055, '#5c4c26', S.plastic, 6, 0.4); }
    g.ball(0, 0.1, -0.42, 0.085, '#8b9a5a', S.plastic, 8); for (const s of [1, -1]) { g.ball(s * 0.05, 0.13, -0.47, 0.016, '#111418', S.plastic, 5); g.quad([[s * 0.22, 0.06, -0.2], [s * 0.6, 0.03, -0.05], [s * 0.64, 0.03, 0.08], [s * 0.24, 0.05, 0.0]], [0, 1, 0], '#7f8f52', S.plastic); g.quad([[s * 0.2, 0.05, 0.22], [s * 0.38, 0.03, 0.38], [s * 0.32, 0.03, 0.44], [s * 0.12, 0.05, 0.3]], [0, 1, 0], '#7f8f52', S.plastic); }
  },
  star(g) { for (let i = 0; i < 5; i++) { const a = i * 1.2566, c = Math.cos(a), q = Math.sin(a), n = [-q, c]; g.quad([[n[0] * 0.05, 0.05, n[1] * 0.05], [c * 0.2, 0.02, q * 0.2], [c * 0.2, 0.02, q * 0.2], [0, 0.07, 0]], [0, 1, 0], '#e2683a', S.net); g.quad([[-n[0] * 0.05, 0.05, -n[1] * 0.05], [c * 0.2, 0.02, q * 0.2], [c * 0.2, 0.02, q * 0.2], [0, 0.07, 0]], [0, 1, 0], '#c9552c', S.net); } g.ball(0, 0.04, 0, 0.06, '#e2683a', S.net, 8, 0.6); },
  crab(g) { g.ball(0, 0.09, 0, 0.13, '#c9452c', S.plastic, 9, 0.5); for (const s of [1, -1]) { for (let i = 0; i < 4; i++) { const z = -0.07 + i * 0.05; g.rod([s * 0.1, 0.08, z], [s * 0.2, 0.12, z * 1.6], 0.012, '#d9583a', S.plastic, 4); g.rod([s * 0.2, 0.12, z * 1.6], [s * 0.27, 0.0, z * 2], 0.01, '#d9583a', S.plastic, 4); } g.rod([s * 0.09, 0.08, -0.08], [s * 0.17, 0.1, -0.2], 0.018, '#d9583a', S.plastic, 5); g.ball(s * 0.16, 0.11, -0.25, 0.05, '#e2683a', S.plastic, 7, 0.7); g.ball(s * 0.035, 0.17, -0.09, 0.014, '#111418', S.plastic, 5); } },
  octo(g) { g.ball(0, 0.16, 0.05, 0.13, '#b0586a', S.plastic, 10, 1.1); for (const s of [1, -1]) g.ball(s * 0.06, 0.16, -0.07, 0.022, '#f4ead0', S.plastic, 6); for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.283, P = []; for (let k = 0; k <= 5; k++) { const r = 0.06 + k * 0.07, b = a + k * 0.16 * (i % 2 ? 1 : -1); P.push([Math.cos(b) * r, 0.05 - k * 0.006, Math.sin(b) * r]); } g.tube(P, 0.022, '#a44d60', S.plastic, 5); } },
};
export const CREATURE_NAME = { turtle: 'צב ים', star: 'כוכב ים', crab: 'סרטן', octo: 'תמנון' };

// דג שקופץ: בערך כל שלישי, קפיצה או שתיים גבוהות אחרי הנחיתה, ונרגע
function leap(u, i) { if (rnd(i, 9) > 0.5 || u < 0 || u > 7) return 0; const T = 0.62 + 0.2 * rnd(i, 10), c = (u + rnd(i, 11) * 0.5) / (T * 1.35), n = Math.floor(c), f = (c - n) * 1.35; return f < 1 ? 4 * f * (1 - f) * (0.28 + 0.62 * rnd(i, 12 + n)) * Math.max(0, 1 - u / 7) : 0; }
function foam() { const cv = document.createElement('canvas'); cv.width = cv.height = 256; const q = cv.getContext('2d'); for (let i = 0; i < 520; i++) { const a = rnd(i, 1) * 6.283, r = 122 * Math.pow(rnd(i, 2), 0.42), s = 1.5 + rnd(i, 3) * 6 * (1.1 - r / 128); q.fillStyle = `rgba(255,255,255,${0.10 + 0.32 * rnd(i, 4)})`; q.beginPath(); q.arc(128 + Math.cos(a) * r * 0.96, 128 + Math.sin(a) * r * 0.96, s, 0, 7); q.fill(); } const g = q.createRadialGradient(128, 128, 0, 128, 128, 120); g.addColorStop(0, 'rgba(214,236,246,.5)'); g.addColorStop(0.75, 'rgba(214,236,246,.28)'); g.addColorStop(1, 'rgba(214,236,246,0)'); q.fillStyle = g; q.fillRect(0, 0, 256, 256); const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t; }

function bagGeo() { const g = new Geo(), u = uvOf('net'), pr = [[0, 0.62], [0.12, 0.95], [0.32, 1.12], [0.55, 0.9], [0.75, 0.5], [0.9, 0.2], [1, 0.07]]; g.lathe([0, -1.7, 0], [0, 1.1, 0], pr, '#57b98a', S.net, 14, { caps: false, uv: [u[0], u[1], (u[0] + u[2]) / 2, (u[1] + u[3]) / 2], each: true }); g.lathe([0, 1.05, 0], [0, 1.25, 0], [[0, 0.12], [1, 0.05]], '#d8c79a', S.rope, 8); for (const t of [0.12, 0.32, 0.55, 0.75]) g.ring(0, -1.7 + 2.8 * t, 0, 'y', pr.find((q) => q[0] === t)[1] + 0.015, 0.02, t === 0.32 ? '#ee7a1c' : '#1f5c40', S.rope, 16); g.rod([0, 1.2, 0], [0, 2.2, 0], 0.02, '#3a4046', S.galv, 4); return g.build('codend'); }
function coreGeo() { const g = new Geo(); g.lathe([0, -1.66, 0], [0, 0.75, 0], [[0, 0.5, '#7f949e'], [0.14, 0.86, '#93a8b2'], [0.37, 1.02, '#a5b8c0'], [0.64, 0.8, '#8fa3ad'], [0.86, 0.42, '#7b9099'], [1, 0.1, '#6d828b']], '#8fa3ad', [0.3, 0.35, 0], 14); return g.build('codend-core'); }

export function createNet(F, ship, root) {
  const group = ship.group, M4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), e3 = new THREE.Euler(), v3 = new THREE.Vector3(), s3 = new THREE.Vector3(), V = new THREE.Vector3(), all = [];
  const mats = [], own2 = (o) => { mats.push(o); return o; }, own = (o) => { all.push(o); return o; }, inst = (geo, n, name, mat) => { const m = new THREE.InstancedMesh(geo, mat || shipMat(), n); m.name = name; m.castShadow = m.receiveShadow = false; m.frustumCulled = false; m.userData.tcShadowSet = true; m.visible = false; return own(m); };
  const put = (m, i, x, y, z, rx, ry, rz, s) => { M4.compose(v3.set(x, y, z), q4.setFromEuler(e3.set(rx, ry, rz, 'YXZ')), s3.setScalar(s)); m.setMatrixAt(i, M4); };
  // המצופים, הרשת שעל המים, הכבלים
  const fl = new Geo(); fl.ball(0, 0, 0, 0.24, '#ee7a1c', S.plastic, 8); fl.lathe([-0.02, 0, 0], [0.02, 0, 0], [[0, 0.25], [1, 0.25]], '#f6efe0', S.plastic, 8, { caps: false }); const floats = inst(fl.build('net-float'), NF, 'trawl-floats'); root.add(floats);
  const sg = new THREE.BufferGeometry(); { const n = (NS + 1) * 5, P = new Float32Array(n * 3), N = new Float32Array(n * 3), C = new Float32Array(n * 3), U = new Float32Array(n * 2), A = new Float32Array(n * 3), I = [], u = uvOf('net'); for (let i = 0; i <= NS; i++) for (let k = 0; k < 5; k++) { const j = i * 5 + k; N[j * 3 + 1] = 1; C.set([0.1, 0.42, 0.27], j * 3); U.set([k % 2 ? u[2] : u[0], i % 2 ? u[3] : u[1]], j * 2); A.set([0.9, 0, 0], j * 3); if (i < NS && k < 4) I.push(j, j + 6, j + 1, j, j + 5, j + 6); } const at = (a, k) => new THREE.BufferAttribute(a, k); sg.setAttribute('position', at(P, 3).setUsage(THREE.DynamicDrawUsage)); sg.setAttribute('normal', at(N, 3)); sg.setAttribute('color', at(C, 3)); sg.setAttribute('uv', at(U, 2)); sg.setAttribute('aS', at(A, 3)); sg.setIndex(I); }
  const strip = own(mesh(sg, 'trawl-strip', netMat())); strip.frustumCulled = false; strip.visible = false; root.add(strip);
  const wg = new Geo(); wg.rod([0, 0, 0], [0, 1, 0], 0.028, '#59636a', S.galv, 5); const wires = inst(wg.build('warp'), 2, 'trawl-warps'); root.add(wires);
  // השק
  const bag = own(mesh(bagGeo(), 'trawl-bag', netMat())), core = own(mesh(coreGeo(), 'trawl-core')), hang = new THREE.Group(); hang.add(bag, core); hang.visible = false; group.add(hang);
  // המים: טיפות מוארכות שנופלות מהשק, ושלולית קצף שמתפשטת על הסיפון. קריאה אחת לכל אחד
  const wMat = own2(new THREE.MeshBasicMaterial({ color: '#e4f4fb', transparent: true, opacity: 0.66, depthWrite: false })), drops = inst(new THREE.SphereGeometry(1, 6, 5), ND, 'trawl-drops', wMat); drops.renderOrder = 5; group.add(drops);
  const pool = own(new THREE.Mesh(new THREE.PlaneGeometry(1, 1), own2(new THREE.MeshBasicMaterial({ map: own2(foam()), transparent: true, opacity: 0, depthWrite: false })))); pool.name = 'trawl-pool'; pool.rotation.x = -Math.PI / 2; pool.renderOrder = 3; pool.visible = false; pool.userData.tcShadowSet = true; group.add(pool);
  let kinds = [], bagFish = [], pile = [];
  const crate = [], cg = [crateGeo('#2f7fd1').build('crate-b'), crateGeo('#e2b32c').build('crate-y')]; const ice = (() => { const g = new Geo(); for (let i = 0; i < 46; i++) g.box((rnd(i, 1) - 0.5) * 0.7, 0.13 + rnd(i, 2) * 0.06, (rnd(i, 3) - 0.5) * 0.38, 0.05 + rnd(i, 4) * 0.05, 0.04, 0.05 + rnd(i, 5) * 0.04, i % 3 ? '#f3fafd' : '#c4e0ec', S.ice, { ry: rnd(i, 6) * 3, ao: 0.9 }); return g.build('ice'); })();
  CRATES.forEach(([x, z], i) => { const c = own(mesh(cg[i % 2], 'trawl-crate')), k = own(mesh(ice, 'trawl-ice')); c.position.set(x, DECK, z); c.rotation.y = 0.03 * (i % 3 - 1); k.position.copy(c.position); c.visible = k.visible = false; group.add(c, k); crate.push({ c, k }); });
  const cr = {}; for (const id of Object.keys(CREATURE)) { const g = new Geo(); CREATURE[id](g); const o = own(mesh(g.build('sea-' + id), 'trawl-' + id)); o.visible = false; group.add(o); cr[id] = o; }
  let item = null, kept = [];

  const N = {
    crates: crate, hang, floats, strip,
    // הדגים של ההפלגה: [[מין, אורך ס"מ]…] עד 4 מינים
    stock(list) {
      N.drop(); kinds = list.slice(0, 4).map(([id, len]) => { if (F.warmSpecies) F.warmSpecies(id); const g = takeGeometry(id, 1); return { id, len: len / 100, geo: g }; });
      const make = (n, name, par) => kinds.map((k) => { const m = fishInst(k.geo, n); m.name = name; m.visible = false; m.userData.tcShadowSet = true; par.add(m); return m; });
      bagFish = make(Math.ceil(NB / kinds.length), 'bag-fish', hang); pile = make(Math.ceil(NP / kinds.length), 'deck-fish', group);
      bagFish.forEach((m, k) => { for (let i = 0; i < m.count; i++) { const a = rnd(i, k) * 6.283, y = -1.45 + rnd(i, k + 5) * 1.75, r = 1.07 * Math.sqrt(Math.max(0.1, 1 - ((y + 0.85) / 1.35) ** 2)) * 0.98; put(m, i, Math.cos(a) * r, y, Math.sin(a) * r, (rnd(i, k + 7) - 0.5) * 1.6, -a, 1.4, kinds[k].len * 1.1); setAnim(m, i, rnd(i, 3) * 6, 0.1, 0); } });
      P.t = -1;
    },
    drop() { for (const m of [...bagFish, ...pile]) { m.removeFromParent(); m.dispose(); } for (const k of kinds) dropGeometry(k.id, 1); bagFish = []; pile = []; kinds = []; if (item) { item.o.dispose && item.o.dispose(); item = null; } for (const k of kept) k.dispose(); kept = []; for (const o of Object.values(cr)) o.visible = false; for (const { c, k } of crate) c.visible = k.visible = false; hang.visible = false; },
    // הרשת שמאחור: out ‏0–1 כמה ממנה במים, sink ‏0–1 כמה שקעה, wire — מ' של כבל, door ‏0–1 הלוחות במים. trail(d) → נקודה בעולם d מ' מאחורי הירכתיים · wy(x, z) — פני המים
    trail(o, trail, wy, t) {
      const live = o.out > 0.01 && o.sink < 0.995; strip.visible = floats.visible = live;
      ship.parts.roll.scale.set(1, lerp(1, 0.32, o.out), lerp(1, 0.32, o.out)); ship.parts.roll.rotation.x = ship.parts.drum.rotation.x = o.turn || 0;
      const toW = (x, y, z) => V.set(x, y, z).applyMatrix4(group.matrixWorld);
      if (live) {
        const P = sg.attributes.position.array, R = 1 - 0.68 * o.out, D = o.out * 27, pts = [[0, DRUM.y + R * 0.9, DRUM.z + 0.15, 1.4], [0, 2.55, 10.9, 1.35], [0, DECK + 0.24, 12.0, 1.25], [0, 0.5, 13.1, 1.35]];
        for (let i = 0; i <= NS; i++) { let a, b; if (i < 4) { const [x, y, z, w] = pts[i]; a = toW(x - w, y, z).clone(); b = toW(x + w, y, z).clone(); } else { const d = 1.6 + ((i - 4) / (NS - 4)) * D, c = trail(d), w = (1.3 + 2.4 * Math.sin(Math.min(1, d / 27) * 2.6)) * (0.4 + 0.6 * o.out), y = wy(c.x, c.z) + 0.05 - o.sink * (0.5 + d * 0.16) + 0.05 * Math.sin(t * 1.7 + d); a = new THREE.Vector3(c.x - Math.cos(c.h) * w, y, c.z - Math.sin(c.h) * w); b = new THREE.Vector3(c.x + Math.cos(c.h) * w, y, c.z + Math.sin(c.h) * w); }
          for (let k = 0; k < 5; k++) { const j = (i * 5 + k) * 3, f = k / 4; P[j] = lerp(a.x, b.x, f); P[j + 1] = lerp(a.y, b.y, f) + (k % 2 ? 0.03 : -0.03); P[j + 2] = lerp(a.z, b.z, f); } }
        sg.attributes.position.needsUpdate = true;
        for (let i = 0; i < NF; i++) { const s = i % 2 ? 1 : -1, d = 2 + (Math.floor(i / 2) / (NF / 2)) * D, c = trail(d), w = (1.4 + 2.5 * Math.sin(Math.min(1, d / 27) * 2.6)) * (0.4 + 0.6 * o.out), x = c.x + Math.cos(c.h) * w * s, z = c.z + Math.sin(c.h) * w * s; put(floats, i, x, wy(x, z) + 0.04 - Math.max(0, o.sink * 1.5 - 0.3) * (0.4 + d * 0.05), z, 0, i, 0, 1); } floats.instanceMatrix.needsUpdate = true;
      }
      // לוחות הפתיחה והכבלים
      const k = sm(o.door || 0); for (const [id, s] of [['doorR', 1], ['doorL', -1]]) { const p = ship.parts[id]; p.position.set(s * (GANTRY.x + 0.45 + k * 0.9), lerp(GANTRY.y - 2.35, -1.6, Math.min(1, k * 1.15)), GANTRY.z + 0.75 + k * k * 4.5); p.rotation.set(0.1 * k * Math.sin(t * 3 + s), s * k * 0.35, k * s * 0.12); p.visible = k < 0.96; }
      wires.visible = (o.door || 0) > 0.02; o.enter = null;
      if (wires.visible) { const L = o.wire || 0, back = 13.5 + 3 * k + Math.min(11, L * 0.09); o.enter = []; [1, -1].forEach((s, i) => { const a = toW(s * GANTRY.x, GANTRY.y - 0.62, GANTRY.z + 0.12).clone(); let b; if (k < 0.96) b = toW(ship.parts[s > 0 ? 'doorR' : 'doorL'].position.x, ship.parts.doorR.position.y + 0.05, ship.parts.doorR.position.z).clone(); else { const c = trail(back - 12), w = GANTRY.x + 1.2 + L * 0.02; b = new THREE.Vector3(c.x + Math.cos(c.h) * w * s, 0, c.z + Math.sin(c.h) * w * s); b.y = wy(b.x, b.z) - 0.2; o.enter.push(b); } const d = b.clone().sub(a), l = d.length(); M4.compose(a, q4.setFromUnitVectors(s3.set(0, 1, 0), d.divideScalar(l)), new THREE.Vector3(1, l, 1)); wires.setMatrixAt(i, M4); }); wires.instanceMatrix.needsUpdate = true; }
    },
    // השק: k ‏0 במים מאחור · 0.4 על המגלש · 0.7 תלוי בזרוע · 1 מעל הסיפון. full ‏0–1. מחזיר את התחתית במערכת הספינה
    bag(k, full, t, sway = 0, empty = false) {
      hang.visible = k != null; if (k == null) return null; const A = [[0, -0.6, 17], [0, 0.9, 13.4], [0, 3.1, 12.1], [0, 4.45, GANTRY.z - 0.2], [0, 4.5, WIRE.z]], u = cl(k) * 4, i = Math.min(3, Math.floor(u)), f = sm(u - i), p = [0, 1, 2].map((q) => lerp(A[i][q], A[i + 1][q], f)), w = lerp(0.62, 1.08, full), lay = cl(1 - u / 2.3); // בהתחלה שוכב ונגרר, אחר כך תלוי
      hang.position.set(p[0] + Math.sin(t * 1.1) * 0.1 * sway, p[1], p[2]); hang.rotation.set(-lay * 1.25 + Math.sin(t * 1.3) * 0.05 * sway, t * 0.02, Math.sin(t * 1.1 + 1) * 0.07 * sway); if (empty) hang.scale.set(lerp(hang.scale.x, 0.4, 0.12), 1, lerp(hang.scale.z, 0.4, 0.12)); else hang.scale.set(w, lerp(0.8, 1, full), w); core.visible = !empty; for (const m of bagFish) m.visible = !empty; bag.visible = true; return { x: hang.position.x, y: p[1] - 1.7, z: p[2] };
    },
    // הדגים נשפכים: t — שניות מאז שנפתח; from — גובה השק; share — איזה חלק מהם (שלל קטן — ערמה קטנה). left ‏0–1 — כמה נשארו בערמה אחרי המיון
    pour(t, share = 1, left = 1, time = 0) {
      let idx = 0; for (const [k, m] of pile.entries()) { m.visible = t >= 0; if (t < 0) continue; for (let i = 0; i < m.count; i++, idx++) {
        const n = idx / NP, on = n < share * left, dl = rnd(idx, 1) * 0.9, u = t - dl, a = rnd(idx, 2) * 6.283, r = Math.sqrt(rnd(idx, 3)), X = Math.cos(a) * r * (POUND.x - 0.28) * (0.62 + 0.38 * share), Z = (POUND.z0 + POUND.z1) / 2 + Math.sin(a) * r * 0.82 * (0.62 + 0.38 * share), h = (1 - r) * 0.55 * share * (0.35 + 0.65 * left), Y0 = DECK + 0.07 + h * rnd(idx, 4), drop = 1.9, T = Math.sqrt((2 * drop) / 9.8);
        if (!on || u < 0) { put(m, i, 0, -50, 0, 0, 0, 0, 0.001); continue; } const f = cl(u / T), y = f < 1 ? DECK + 0.1 + drop * (1 - f * f) : Y0, sc = Math.max(0.3, kinds[k].len) * 1.18; const calm = Math.max(0, 1 - (u - T) / 14), hop = f >= 1 ? Math.max(0, Math.sin(time * (7 + 3 * rnd(idx, 6)) + idx)) * 0.05 * calm * (rnd(idx, 7) > 0.55 ? 1 : 0.2) + leap(u - T, idx) : 0;
        put(m, i, X * sm(f + 0.15), y + hop, lerp(WIRE.z, Z, sm(f + 0.15)), f < 1 ? f * 4 : 0, rnd(idx, 5) * 6.28, 1.45 + (rnd(idx, 8) - 0.5) * 0.5, sc); setAnim(m, i, time * 9 + idx, 0.12 + 0.4 * calm * Math.min(1, hop * 10), Math.min(1.2, hop * 14) * (idx % 2 ? 1 : -1)); } m.instanceMatrix.needsUpdate = true; }
    },
    // t — שניות מאז שהשק נפתח; ‎-1 — עוד סגור ומטפטף; null — אין. lum — בהירות (לילה)
    water(t, time, lum = 1) {
      const on = t != null && t < 5.6; drops.visible = on && t < 3.4; pool.visible = on && t >= 0; if (!on) return; wMat.color.setRGB(0.9 * lum, 0.96 * lum, lum);
      if (drops.visible) { const b = hang.position, open = t >= 0, flow = open ? cl(1.15 - t / 2.9) : 0.3; for (let i = 0; i < ND; i++) { const T = 0.55 + 0.25 * rnd(i, 1), c = open ? t - rnd(i, 2) * 0.6 : time + rnd(i, 2) * 5, n = Math.floor(c / T), f = c / T - n; if (c < 0 || rnd(i, n % 37 + 3) > flow) { put(drops, i, 0, -60, 0, 0, 0, 0, 0.001); continue; } const a = rnd(i, 4) * 6.283, r = Math.sqrt(rnd(i, 5)) * (open ? 0.34 + 0.9 * f * rnd(i, 6) : 0.75), y0 = b.y - 1.25 - 0.4 * rnd(i, 7), y = lerp(y0, DECK + 0.05, f * f), w = (open ? 0.026 : 0.012) * (0.7 + rnd(i, 8)); M4.makeScale(w, w * (3 + 9 * f), w).setPosition(b.x + Math.cos(a) * r, y, b.z + Math.sin(a) * r); drops.setMatrixAt(i, M4); } drops.instanceMatrix.needsUpdate = true; }
      if (pool.visible) { const k = sm(t / 2.2); pool.position.set(0, DECK + 0.022, (POUND.z0 + POUND.z1) / 2); pool.scale.set(1.6 + 4.2 * k, 1.4 + 3.6 * k, 1); pool.material.opacity = 0.95 * sm(t / 0.5) * cl((5.6 - t) / 2.6); pool.material.color.setScalar(lum); }
    },
    // הפריט שעל השולחן. it = { fish: id, len } | { sea: 'turtle' } ; u ‏0–1 נכנס, 1–2 יוצא; to ‎-1 לארגז, 1 לים, slot — הארגז
    show(it) { if (item) { if (item.fish && item.keep) kept.push(item.o); else if (item.fish) item.o.dispose(); else item.o.visible = false; item = null; } if (!it) return; if (it.fish) { const o = F.fishMesh(it.fish, Math.max(it.len, 46), { lod: 0 }); o.mesh.userData.tcShadowSet = true; group.add(o.group); item = { fish: 1, o, g: o.group, L: o.len }; } else { const o = cr[it.sea]; o.visible = true; item = { o, g: o, L: 0.6 }; } },
    move(u, to, slot, t) {
      if (!item) return; const g = item.g, tx = (TABLE.x0 + TABLE.x1) / 2, ty = DECK + TABLE.y + (item.fish ? 0.06 : 0.01), tz = 4.45; let x = tx, y = ty, z = tz, rz = item.fish ? Math.PI / 2 : 0, ry = item.fish ? 0.5 : -1.3;
      if (u < 1) { const k = sm(u); x = lerp(-1.2, tx, k); z = lerp(6.4, tz, k); y = lerp(DECK + 0.5, ty, k) + Math.sin(k * Math.PI) * 0.55; ry += (1 - k) * 2; if (item.fish) item.o.flop(t, 0.8 * k); }
      else { const k = sm(u - 1); if (to > 0) { z = lerp(tz, TABLE.z0 - 0.9, Math.min(1, k * 1.5)); x = lerp(tx, -4.7, Math.max(0, k * 1.7 - 0.7)); y = ty - Math.max(0, k * 1.5 - 0.62) ** 2 * 4.2; ry += k * 1.4; } else { const [cx, cz] = CRATES[slot % 4], n = kept.length % 5; x = lerp(tx, cx + (n - 2) * 0.05, k); z = lerp(tz, cz + (n % 2 ? 0.07 : -0.07), k); y = lerp(ty, DECK + 0.24 + n * 0.03, k) + Math.sin(k * Math.PI) * 0.5; ry = lerp(ry, 1.45 + n * 0.1, k); if (k >= 1) item.keep = true; } if (item.fish) item.o.flop(t, 0.5 * (1 - k)); }
      g.position.set(x, y, z); g.rotation.set(0, ry, rz, 'YXZ'); return { x, y, z };
    },
    crates3(n) { crate.forEach(({ c, k }, i) => { c.visible = k.visible = i < n; }); },
    clearKept() { for (const k of kept) k.dispose(); kept = []; },
    count: () => ({ pile: pile.length, kept: kept.length }),
    dispose() { N.drop(); for (const o of all) { if (o.geometry) o.geometry.dispose(); o.removeFromParent(); if (o.isInstancedMesh) o.dispose(); } for (const m of mats) m.dispose(); },
  };
  const P = { t: -1 }; void RAMP;
  return N;
}
