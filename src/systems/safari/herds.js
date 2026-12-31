// חיות הספארי — התנהגות וציור. כל מין קרוב: InstancedMesh אחד (עד NEAR_KINDS מינים בתמונה), וכל השאר — רשת אחת רחוקה, במקום קבוע לכל חיה.
// הולכות, אוכלות, נחות, מסתכלות, ומגיבות לרכב ולאדם: הפיל מרים חדק, ההיפופוטם פותח פה, הטווס פורש זנב, הזברות מתרחקות בריצה קלה.
// אף חיה לא נפגעת: אין אירוע כזה, הן לא נכנסות למסלול (קורות משני צדיו), ומתרחקות ממי שמתקרב.
import * as THREE from 'three';
import { ACACIA, APES, BOUNDS, CLINIC, HERDS, HOLE, PONDS, POOL, ROCKS, SAFARI, SCATTER, hillH, moundH, safL, safW } from '../../shared/safari.js';
import { farShape, hash, RIG } from '../animals/kit.js';
import { animalMesh, pack, put4 } from '../animals/material.js';
import { sharedMaterial, setLook } from '../animals/farm.js';
import { WILD } from '../animals/wild_table.js';
import { prime } from './silhouette.js';
import { offload } from '../../core/interior_offload.js';
import { stepMark } from '../../core/far_region.js';
import { PED_CROWDS } from '../../shared/ped_crowds.js';

export const KINDS = Object.keys(HERDS), NEAR_R = 78;
const NEAR_LOW = 56, SPOTS = 44, SPOT_R = 71; // ב-low המעבר לדגם המלא קרוב יותר: יש הרבה חיות. כתם צל רך מתחת לכל חיה, קרובה או רחוקה, עד 71 מ' (הטווח של render/contact.js)
const NEAR_KINDS = { low: 2, medium: 4, high: 6 }, FAR_R = 620, SPARE = 3; // לכל מין: מקום אחד למשימה, ושניים לחיות שהבעלים מוסיף
// v — הליכה (מ'/ש'), run — ריצה קלה, eat — כמה הראש יורד באכילה, turn — כמה הראש פונה לצד, B — מה התנוחה השנייה ('rest' | 'show'),
// shy — ממה מתרחקים (מ'), see — מאיזה מרחק מסתכלים ומגיבים, spot — רדיוס כתם הצל, bite — קצב הלעיסה
const T = {
  giraffe: { v: 0.9, run: 3.2, eat: 1.15, turn: 0.55, B: null, shy: 7, see: 30, spot: 1.5, bite: 2 },
  zebra: { v: 0.8, run: 4.6, eat: 1.3, turn: 0.7, B: null, shy: 11, see: 26, spot: 0.95, bite: 3 },
  ostrich: { v: 1.0, run: 5.2, eat: 1.9, turn: 0.8, B: 'show', shy: 10, see: 24, spot: 0.75, bite: 5 },
  gazelle: { v: 0.7, run: 5.0, eat: 1.15, turn: 0.8, B: 'rest', shy: 12, see: 28, spot: 0.5, bite: 4 },
  elephant: { v: 0.7, run: 1.6, eat: 0.18, turn: 0.22, B: 'show', shy: 5, see: 34, spot: 2.1, bite: 1.2 },
  hippo: { v: 0.4, run: 1.3, eat: 0.3, turn: 0.3, B: 'show', shy: 5, see: 32, spot: 1.7, bite: 1 },
  rhino: { v: 0.6, run: 2.4, eat: 0.42, turn: 0.3, B: null, shy: 6, see: 26, spot: 1.7, bite: 1.6 },
  camel: { v: 0.7, run: 2.4, eat: 0.9, turn: 0.6, B: 'rest', shy: 5, see: 26, spot: 1.3, bite: 2.4 },
  lion: { v: 0.7, run: 2.2, eat: 0.2, turn: 0.75, B: 'rest', shy: 0, see: 40, spot: 0.95, bite: 1 },
  monkey: { v: 0.6, run: 2.6, eat: 0.5, turn: 0.9, B: 'rest', shy: 5, see: 20, spot: 0.28, bite: 6 },
  ibex: { v: 0.5, run: 2.6, eat: 1.1, turn: 0.8, B: 'rest', shy: 8, see: 26, spot: 0.55, bite: 4 },
  pavo: { v: 0.35, run: 1.5, eat: 1.5, turn: 0.8, B: 'show', shy: 2.6, see: 14, spot: 0.35, bite: 5 },
};
const OBST = [...ACACIA.map((t) => [t[0], t[1], 0.9]), ...ROCKS.map((r) => [r[0], r[1], r[2] * 1.05]), ...SCATTER.map((s) => [s[1], s[2], s[0] === 'log' ? 1.6 * s[3] : 0.7 * s[3]]), [APES.u, APES.v, 3.4]];

/** H(x, z) — גובה הקרקע; y — גבהים מהאתר ({ deck, pool, hole }) */
export function createHerds({ H, quality, sound, keep = null }) {
  const group = new THREE.Group(); group.name = 'safari-herds'; group.visible = false;
  const mat = sharedMaterial(), list = [], by = {}, near = {}, spots = { n: 0, a: new Float32Array(SPOTS * 4) }; let far = null, seed = 7, poolY = null, tick = 0, cursor = 0;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const lin = new THREE.Color(), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), U = new THREE.Vector3(0, 1, 0), P = new THREE.Vector3(), S = new THREE.Vector3(), cp = new THREE.Vector3(), cd = new THREE.Vector3();

  function add(kind, s, extra = false) {
    const f = hash(list.length * 3.7 + 5), [x, z] = safW(s.u, s.v), a = { id: `${kind}-${by[kind].length}`, kind, T: T[kind], hx: x, hz: z, x, z, y: 0, yaw: s.yaw ?? f * 6.28, r: s.r ?? 6, k: (s.k || 1) * (0.96 + 0.08 * hash(list.length + 9)), mane: s.mane ? 1 : 0, wet: !!s.wet, up: s.up || 0, fix: s.fix || null, rest: !!s.rest, look: Math.floor(f * WILD[kind].looks.length), f, st: 0, t: 2 + f * 6, tx: x, tz: z, sp: 0, ph: f * 6, amp: 0, eat: 0, head: 0, B: s.rest ? 1 : 0, wantB: s.rest ? 1 : 0, react: 0, cool: f * 6, hop: 0, extra, off: extra, near: false, dirty: true, goal: null, dist: 1e9 };
    list.push(a); by[kind].push(a); return a;
  }
  const lookOf = (a) => a.skin || WILD[a.kind].looks[a.look % WILD[a.kind].looks.length];
  const waterDepth = (a) => (a.kind === 'hippo' ? 0.88 : 0) * a.k;
  function ground(a) {
    if (a.fix) return a.fix.y; const h = H(a.x, a.z), [u, v] = safL(a.x, a.z);
    if (a.wet && poolY) return Math.min(h, poolY.pool - waterDepth(a)); // בבריכה: רואים את הגב והראש
    if (a.kind === 'ibex') return h + hillH(u, v); return h + moundH(u, v) + a.up;
  }
  // ---------- הנתונים — מיד, בטעינה (קלים): המשימות, השמירה והטלפון עובדים גם לפני שיש רשתות ----------
  let base = 0;
  function data() {
    for (const kind of KINDS) { by[kind] = []; for (const s of HERDS[kind]) add(kind, s); }
    add('gazelle', { u: CLINIC.bed[0], v: CLINIC.bed[1], r: 0, k: 0.72, rest: true, yaw: Math.PI / 2, fix: { y: 0, clinic: true } }).patient = true;
    base = list.length; for (let i = 0; i < SPARE; i++) for (const kind of KINDS) add(kind, { u: 0, v: -900, r: 0, k: 0.55 }, true).slot = i; // המקומות השמורים בסוף — הרשת הרחוקה מציירת רק עד האחרון שבשימוש
  }
  // ---------- הרשתות — כשמתקרבים (core/far_region.js). השיידר כבר בשימוש, אז אין הידור נוסף ----------
  // sync — בדיקות דטרמיניסטיות: הדגמים נבנים כאן; במשחק — ב-Worker, וכאן רק מעתיקים מערכים
  function* build(sync = true) {
    const shapes = {}; let nv = 0, ni = 0;
    for (const kind of KINDS) {
      stepMark.at = 'near ' + kind; const Q = sync ? null : yield offload('safari.kind', { kind }), geo = Q ? Q.near : WILD[kind].make(), L = by[kind], m = animalMesh(geo, mat, L.length, 'safari-' + kind); m.visible = false; group.add(m); near[kind] = { m, at: geo.attributes, n: 0, d: 1e9, on: false }; yield;
      stepMark.at = 'far ' + kind; const g = Q ? Q.far : farShape(WILD[kind].make); prime(kind, g); shapes[kind] = { P: g.attributes.position.array, PB: g.attributes.aPosB.array, N: g.attributes.aNor.array, C: g.attributes.aCol.array, R: g.attributes.aRig.array, V: g.attributes.aPiv.array, I: g.index.array, n: g.attributes.position.count }; nv += shapes[kind].n * L.length; ni += shapes[kind].I.length * L.length; yield;
    }
    stepMark.at = 'far mesh';
    // הרשת הרחוקה: לכל חיה מקום קבוע. position ו-aNor בעולם (מתעדכנים במעבד), aPosB — המקום המקומי לדגם העור; iA.z = -1 אומר לשיידר לקרוא משם
    const g = new THREE.BufferGeometry(), F = (n, k) => new THREE.BufferAttribute(new Float32Array(n * k), k), pos = F(nv, 3), nor = F(nv, 3), pb = F(nv, 3), aN = new THREE.BufferAttribute(new Int16Array(nv * 4), 4, true), aC = new THREE.BufferAttribute(new Uint8Array(nv * 4), 4, true), rig = F(nv, 4), piv = F(nv, 4), iC = F(nv, 4), idx = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni); let v = 0, q = 0, n5 = 0; yield;
    for (const a of list) { const s = shapes[a.kind], L = WILD[a.kind].looks[a.look % WILD[a.kind].looks.length]; a.s = s; a.v0 = v; lin.set(L[0]); const c0 = pack(lin.r, lin.g, lin.b); lin.set(L[2]); const c1 = pack(lin.r, lin.g, lin.b), w = L[3] + (a.f - 0.5) * 0.12;
      pb.array.set(s.P, v * 3); aC.array.set(s.C, v * 4); a.bald = false; for (let i = 0; i < s.n; i++) { put4(iC, v + i, c0, L[1], c1, w); if (s.R[i * 4] === RIG.mane && !a.mane) a.bald = true; } for (let i = 0; i < s.I.length; i++) idx[q++] = s.I[i] + v; v += s.n; a.iEnd = q; if ((n5 = (n5 + 1) % 12) === 0) yield; }
    void base;
    for (const [n, at] of [['position', pos], ['normal', nor], ['aPosB', pb], ['aNor', aN], ['aCol', aC], ['aRig', rig], ['aPiv', piv], ['iC', iC]]) g.setAttribute(n, at);
    const one = (x, y, z, w) => new THREE.InstancedBufferAttribute(new Float32Array([x, y, z, w]), 4); g.setAttribute('iA', one(0, 0, -1, 0)); g.setAttribute('iB', one(0, 0, 0, 0)); g.setIndex(new THREE.BufferAttribute(idx, 1)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(SAFARI.x - 52, 8, SAFARI.z + 205), 260);
    pos.setUsage(THREE.DynamicDrawUsage); aN.setUsage(THREE.DynamicDrawUsage);
    stepMark.at = 'far end'; far = new THREE.InstancedMesh(g, mat, 1); far.setMatrixAt(0, M.identity()); far.name = 'safari-far'; far.castShadow = false; far.receiveShadow = true; far.userData.shadow = false; far.frustumCulled = false; far.userData.pos = pos; far.userData.nor = aN; group.add(far); yield;
    for (const kind of KINDS) by[kind].forEach((a, i) => { a.i = i; setLook(near[kind].at, i, WILD[kind].looks[a.look % WILD[kind].looks.length], a.f); });
    group.userData.contacts = spots; PED_CROWDS.add(group);
    if (keep) { for (const kind of KINDS) { const G = near[kind].m.geometry; G.computeBoundingSphere(); keep(G); } keep({ attributes: { aPosB: pb, aCol: aC, aRig: rig, aPiv: piv, iC }, index: g.index }); } // אחרי ההעלאה לכרטיס — לא נחוץ בזיכרון (render/keep.js)
  }
  // כתיבת חיה אחת לרשת הרחוקה (כ-250 קודקודים); off — מקופלת לנקודה
  const range = () => { if (!far) return; let e = 0; for (const a of list) if (!a.off && a.iEnd > e) e = a.iEnd; far.geometry.setDrawRange(0, e); };
  function bake(a, off) {
    if (!far) { a.dirty = true; return; } // עוד לא נבנה: setWater כותב את כולן בסוף הבנייה
    const s = a.s, X = far.userData.pos.array, N = far.userData.nor.array, src = a.B > 0.5 ? s.PB : s.P, c = Math.cos(a.yaw) * a.k, w = Math.sin(a.yaw) * a.k, c1 = Math.cos(a.yaw), w1 = Math.sin(a.yaw), o = a.B > 0.5 ? 2 : 0;
    for (let i = 0, j = a.v0 * 3, q = a.v0 * 4; i < s.n; i++, j += 3, q += 4) {
      if (off || (a.bald && s.R[i * 4] === RIG.mane)) { X[j] = a.x; X[j + 1] = off ? -500 : a.y + (o ? 0.5 : 0.95) * a.k; X[j + 2] = a.z; continue; }
      const x = src[i * 3], y = src[i * 3 + 1], z = src[i * 3 + 2]; X[j] = a.x + x * c + z * w; X[j + 1] = a.y + y * a.k; X[j + 2] = a.z - x * w + z * c;
      let ex = s.N[i * 4 + o] / 32767, ey = s.N[i * 4 + o + 1] / 32767, nz = 1 - Math.abs(ex) - Math.abs(ey); if (nz < 0) { const t = (1 - Math.abs(ey)) * (ex >= 0 ? 1 : -1); ey = (1 - Math.abs(ex)) * (ey >= 0 ? 1 : -1); ex = t; } // פענוח → סיבוב → קידוד
      const nx = ex * c1 + nz * w1; nz = -ex * w1 + nz * c1; const l = Math.abs(nx) + Math.abs(ey) + Math.abs(nz) || 1; let p = nx / l, r = ey / l; if (nz < 0) { const t = (1 - Math.abs(r)) * (p >= 0 ? 1 : -1); r = (1 - Math.abs(p)) * (r >= 0 ? 1 : -1); p = t; } N[q] = N[q + 2] = p * 32767; N[q + 1] = N[q + 3] = r * 32767;
    }
    far.userData.pos.addUpdateRange(a.v0 * 3, s.n * 3); far.userData.nor.addUpdateRange(a.v0 * 4, s.n * 4); far.userData.pos.needsUpdate = true; far.userData.nor.needsUpdate = true; a.dirty = false;
  }

  // ---------- התנהגות: צעד קבוע. who — השחקן: { x, z, foot, kmh } או null ----------
  const wrap = (w) => w - Math.round(w / 6.28318) * 6.28318;
  const inside = (P, u, v, m) => ((u - P.u) / (P.a * m)) ** 2 + ((v - P.v) / (P.b * m)) ** 2 < 1;
  const free = (a, x, z) => { const [u, v] = safL(x, z); if (a.wet) return inside(POOL, u, v, 0.8); for (const p of PONDS) if (inside(p, u, v, 1.15)) return false; if (a.kind !== 'elephant' && (inside(POOL, u, v, 1.12) || inside(HOLE, u, v, 1.15))) return false; if (a.kind === 'elephant' && (inside(POOL, u, v, 1.12) || inside(HOLE, u, v, 0.8))) return false; if (a.kind === 'monkey') return Math.hypot(u - APES.u, v - APES.v) > 4.2; for (const o of OBST) if ((o[0] - u) ** 2 + (o[1] - v) ** 2 < (o[2] + 0.7) ** 2) return false; return true; };
  const clear = (a, x, z) => { for (let i = 1; i <= 4; i++) if (!free(a, a.x + ((x - a.x) * i) / 4, a.z + ((z - a.z) * i) / 4)) return false; return true; };
  function roam(a, run) { for (let i = 0; i < 6; i++) { const w = rnd() * 6.283, r = a.r * Math.sqrt(rnd()), x = a.hx + Math.sin(w) * r, z = a.hz + Math.cos(w) * r; if (!clear(a, x, z)) continue; if (Math.hypot(x - a.x, z - a.z) < 1.5) continue; a.tx = x; a.tz = z; a.st = run ? 2 : 1; a.t = 14; return true; } a.st = 0; a.t = 3; return false; }
  function step(dt, who, night) {
    tick++;
    for (const a of list) {
      if (a.off || a.fix) continue; const k = a.T; a.t -= dt; a.cool -= dt; if (a.react > 0) a.react -= dt;
      let d = 1e9, ax = 0, az = 0; if (who) { ax = who.x - a.x; az = who.z - a.z; d = Math.hypot(ax, az); } a.pd = d;
      if (a.goal) { drive(a, dt); continue; }
      const shy = k.shy * (who && who.foot ? 0.75 : 1), fast = who && (who.foot || who.kmh > 4);
      if (d < shy && fast && a.st !== 2 && a.r > 0) { // מתרחקים מהשחקן, בתוך האזור שלהם
        let best = null, bd = -1; for (let i = 0; i < 6; i++) { const w = Math.atan2(-ax, -az) + (i % 2 ? 1 : -1) * i * 0.35, r = 4 + a.r * 0.7; let x = a.x + Math.sin(w) * r, z = a.z + Math.cos(w) * r; const e = Math.hypot(x - a.hx, z - a.hz), lim = a.r + 1.5; if (e > lim) { x = a.hx + ((x - a.hx) / e) * lim; z = a.hz + ((z - a.hz) / e) * lim; } if (!clear(a, x, z)) continue; const q = Math.hypot(x - who.x, z - who.z); if (q > bd) { bd = q; best = [x, z]; } }
        if (best && bd > d + 0.6) { a.tx = best[0]; a.tz = best[1]; a.st = 2; a.t = 5; a.react = 0; if (k.B === 'rest') a.wantB = 0; }
      } else if (d < k.see && a.cool <= 0 && a.st !== 2 && (!night || a.kind === 'lion')) { // רואים את השחקן: מסתכלים ומגיבים
        a.cool = 13 + rnd() * 14; a.react = 3.4; if (a.st === 1) a.st = 0; a.t = Math.max(a.t, 3.6);
        if (k.B === 'show') a.wantB = 1; if (a.kind === 'lion' && a.mane && a.B > 0.5) { a.wantB = 0; a.t = 9; } if (a.kind === 'monkey') a.hop = 0.0001; if (sound) sound(a.kind, a, d);
      }
      if (k.B === 'show' && a.react <= 0) a.wantB = 0;
      if (a.t <= 0 && a.st !== 2) {
        const h = rnd(); if (k.B === 'rest' && (a.wantB ? h < 0.75 : h < (night ? 0.8 : a.kind === 'monkey' ? 0.45 : a.kind === 'lion' ? 0.4 : 0.16))) { a.wantB = 1; a.st = 0; a.t = 14 + h * 40; } else { a.wantB = k.B === 'rest' ? 0 : a.wantB; if (h < (night ? 0.15 : 0.5)) roam(a, false); else { a.st = 0; a.t = 5 + h * 9; a.grazing = !night && h > 0.62; } }
      }
      a.sp = 0; if (a.st && a.B < 0.15 && !a.wantB) { const ex = a.tx - a.x, ez = a.tz - a.z, e = Math.hypot(ex, ez); if (e < 0.35 || a.t <= -8) { a.st = 0; a.t = 4 + rnd() * 6; a.grazing = !night; } else walk(a, dt, ex, ez, e, a.st === 2 ? k.run : k.v); }
      finish(a, dt, ax, az, d);
    }
    // לא עומדות זו בתוך זו
    if (tick % 4 === 0) for (const kind of KINDS) { const L = by[kind]; for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) { const a = L[i], b = L[j]; if (a.off || b.off || a.fix || b.fix) continue; const dx = b.x - a.x, dz = b.z - a.z, m = WILD[kind].len * 0.55 * (a.k + b.k) * 0.6, d = Math.hypot(dx, dz); if (d < m && d > 0.01) { const q = ((m - d) / d) * 0.12, x = b.x + dx * q, z = b.z + dz * q; if (free(b, x, z)) { b.x = x; b.z = z; b.dirty = true; } } } }
  }
  function walk(a, dt, ex, ez, e, v) { const w = wrap(Math.atan2(ex, ez) - a.yaw), m = (v > 2 ? 2.6 : 1.1) * (a.kind === 'elephant' || a.kind === 'giraffe' || a.kind === 'rhino' ? 0.7 : 1); a.yaw += Math.max(-m * dt, Math.min(m * dt, w)); a.sp = v * Math.max(0.12, Math.cos(w)) * Math.min(1, 0.35 + e / 2); a.x += Math.sin(a.yaw) * a.sp * dt; a.z += Math.cos(a.yaw) * a.sp * dt; a.dirty = true; }
  // משימה מובילה את החיה: goal = { x, z, v, r?, done? }
  function drive(a, dt) { const g = a.goal, ex = g.x - a.x, ez = g.z - a.z, e = Math.hypot(ex, ez); a.wantB = g.B ? 1 : 0; a.sp = 0; if (e > (g.r || 0.4) && a.B < 0.2) walk(a, dt, ex, ez, e, g.v || a.T.v); else { if (g.yaw != null) a.yaw += Math.max(-dt * 1.4, Math.min(dt * 1.4, wrap(g.yaw - a.yaw))); if (g.done) { const f = g.done; g.done = null; f(); } } a.grazing = !!g.eat; finish(a, dt, 0, 0, g.face ? 0 : 1e9, g.face); }
  function finish(a, dt, ax, az, d, face) {
    const k = a.T, q = Math.min(1, dt * 4), st = WILD[a.kind].step * a.k; a.y = ground(a);
    a.amp += ((a.sp > 0.05 ? Math.min(1.5, 0.55 + a.sp / (k.v * 2.2)) * WILD[a.kind].step : 0) - a.amp) * q; if (a.sp > 0.05) a.ph += (dt * a.sp) / Math.max(0.05, st * 0.95);
    const b0 = a.B; a.B += Math.max(-dt * 0.9, Math.min(dt * 0.9, a.wantB - a.B)); if (Math.abs(b0 - a.B) > 1e-4) a.dirty = true;
    a.eat += ((a.sp < 0.05 && a.grazing && a.react <= 0 && !(k.B === 'show' && a.wantB) ? (a.B > 0.5 ? 0.25 : 1) : 0) - a.eat) * q * 0.45;
    let h = 0; if (face != null) h = wrap(face - a.yaw); else if (a.react > 0 && d < k.see * 1.2) h = wrap(Math.atan2(ax, az) - a.yaw); if (Math.abs(h) > 2.2) h *= 0.4; a.head += (Math.max(-k.turn, Math.min(k.turn, h)) - a.head) * q * 0.7;
    if (a.hop > 0) { a.hop += dt * 2.6; if (a.hop >= 3) a.hop = 0; }
  }

  // ---------- פריים ----------
  function spot(a) { if (spots.n >= SPOTS || a.wet || a.up) return; const o = spots.n++ * 4; spots.a[o] = a.x; spots.a[o + 1] = a.y; spots.a[o + 2] = a.z; spots.a[o + 3] = a.T.spot * a.k; }
  function frame(t, dt, cam, extra = 0, animate = true) {
    if (warm > 0) { warming(); return; }
    cam.getWorldPosition(cp); cam.getWorldDirection(cd); const [u, v] = safL(cp.x, cp.z), gap = Math.hypot(Math.max(BOUNDS.u0 - u, 0, u - BOUNDS.u1), Math.max(BOUNDS.v0 - v, 0, v - BOUNDS.v1)), on = gap < FAR_R; if (group.visible !== on) group.visible = on; if (!on || !far) return; mat.userData.time.value = t % 1000;
    for (const k of KINDS) { near[k].d = 1e9; near[k].n = 0; } spots.n = 0;
    const lvl = quality ? quality() : 'low', nr = lvl === 'low' ? NEAR_LOW : NEAR_R;
    for (const a of list) { if (a.off) continue; const dx = a.x - cp.x, dz = a.z - cp.z, d = Math.hypot(dx, dz); a.dist = d; const ahead = dx * cd.x + dz * cd.z > -4 || d < 9, N = near[a.kind]; if (d < (a.patient ? 13 : nr) && ahead && d < N.d) N.d = d; if (ahead && d < 34) spot(a); }
    for (const a of list) if (!a.off && a.dist >= 34 && a.dist < SPOT_R && spots.n < SPOTS && (a.x - cp.x) * cd.x + (a.z - cp.z) * cd.z > 0) spot(a);
    const cap = lvl === 'low' ? Math.max(1, Math.min(2, 3 - extra)) : NEAR_KINDS[lvl] || 2, /* ב-low: עד 8 קריאות ציור לכל הפארק */ pick = KINDS.filter((k) => near[k].d < nr).sort((p, q) => near[p].d - near[q].d).slice(0, cap);
    for (const kind of KINDS) {
      const N = near[kind], on2 = pick.includes(kind);
      for (const a of by[kind]) {
        const inN = on2 && !a.off && a.dist < (a.patient ? 13 : nr) + (a.near ? 6 : 0);
        if (inN !== a.near) { a.near = inN; bake(a, inN || a.off); } else if (a.off && !a.gone) { a.gone = true; bake(a, true); }
        if (!inN) continue; const i = N.n++, hop = a.hop > 0 ? Math.abs(Math.sin(a.hop * Math.PI)) * 0.38 : 0, nib = 0.93 + 0.07 * Math.sin(t * a.T.bite + a.f * 30), bird = a.kind === 'ostrich' || a.kind === 'pavo';
        setLook(N.at, i, lookOf(a), a.f); put4(N.at.iA, i, a.ph % 628.318, a.amp, a.B, a.f);
        put4(N.at.iB, i, (a.feedT ? a.feedT * 0.34 : a.eat * a.T.eat) * (bird ? 0.6 + 0.4 * Math.sin(t * a.T.bite + a.f * 30) : nib) + 0.03 * Math.sin(t * 0.7 + a.f * 9), a.head + 0.12 * a.T.turn * Math.sin(t * 0.37 + a.f * 20), a.kind === 'pavo' ? 0.004 * a.B : 0.05, kind === 'elephant' ? a.B * 0.5 + 0.15 : a.mane);
        M.compose(P.set(a.x, a.y + hop, a.z), Q.setFromAxisAngle(U, a.yaw), S.set(a.k, a.k, a.k)); M.toArray(N.m.instanceMatrix.array, i * 16);
      }
      if (N.m.visible !== N.n > 0) N.m.visible = N.n > 0; N.m.count = N.n; if (N.n) { N.m.instanceMatrix.needsUpdate = true; for (const n of ['iA', 'iB', 'iC']) N.at[n].needsUpdate = true; }
    }
    // הרחוקות: עד 5 עדכונים לפריים, לפי התור
    if (animate) for (let i = 0, n = 0; i < list.length && n < 5; i++) { cursor = (cursor + 1) % list.length; const a = list[cursor]; if (!a.near && !a.off && a.dirty) { bake(a, false); n++; } }
  }
  // במסך הטעינה: כל מין מצויר פעם אחת בגודל אפס — הרשתות עולות לכרטיס
  let warm = 0;
  function warming() { if (warm === 3) { group.visible = true; for (const k of KINDS) { const m = near[k].m; M.makeScale(0, 0, 0); m.setMatrixAt(0, M); m.count = 1; m.visible = true; } } else if (warm === 1) { for (const k of KINDS) { near[k].m.visible = false; near[k].m.count = 0; } group.visible = false; } warm--; }
  const pub = (a) => ({ id: a.id, kind: a.kind, x: a.x, y: a.y, z: a.z, yaw: a.yaw, B: a.B, sp: a.sp, st: a.st, react: a.react > 0, near: a.near, k: a.k, off: a.off, h: a.T.spot });
  return {
    group, list, by, data, build, /** אחרי ההעלאה לכרטיס: לא לשלוח שוב את כל החיות */ fresh() { far.userData.pos.clearUpdateRanges(); far.userData.nor.clearUpdateRanges(); }, warmUp() { warm = 3; }, step, frame, near, spots,
    *waterSteps(y, clinicY) { poolY = y; let n = 0; for (const a of list) { if (a.fix && a.fix.clinic) a.fix.y = clinicY; a.y = a.fix ? a.fix.y : ground(a); a.dirty = true; if (!a.near) bake(a, a.off); if (++n % 8 === 0) yield; } range(); },
    /** חיה נוספת למשימה או לבעלים (מהמקומות השמורים): spare('elephant', { u, v, r, k }) */
    spare(kind, s, keep = false) { const a = by[kind].find((q) => q.off && q.extra && (keep ? q.slot > 0 : q.slot === 0)) || null; if (!a) return null; const [x, z] = safW(s.u, s.v); Object.assign(a, { x, z, hx: x, hz: z, tx: x, tz: z, r: s.r ?? 6, k: s.k || 1, yaw: s.yaw || 0, off: false, gone: false, B: 0, wantB: 0, st: 0, t: 3, goal: null, skin: null, feedT: 0, mane: 0 }); if (s.wet) a.wet = true; a.y = ground(a); a.near = false; bake(a, false); range(); return a; },
    release(a) { if (!a) return; a.off = true; a.gone = false; a.goal = null; range(); },
    info: () => ({ n: list.filter((a) => !a.off).length, near: KINDS.filter((k) => near[k] && near[k].n).map((k) => [k, near[k].n]), farTris: far ? far.geometry.index.count / 3 : 0, farVerts: far ? far.userData.pos.count : 0 }),
    pub, snapshot: () => list.filter((a) => !a.off).map(pub),
    dispose() { PED_CROWDS.delete(group); group.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); if (o.dispose) o.dispose(); } }); group.removeFromParent(); },
  };
}
