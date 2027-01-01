// "שליפת קודקודים" לחפצים קטנים של העיר (סבב 4 · מהירות 45): הרבה סוגי חפצים (גאומטריות שונות) בקריאת ציור אחת.
// כל הגאומטריות של הסוגים נשמרות בטקסטורת נתונים אחת (RGBA32UI, ארוז), מחולקות ל"חתיכות" של PC קודקודים — שורה לחתיכה.
// מופע = חתיכה: המטריצה והצבע של החפץ + הקודקוד הראשון שלה בטקסטורה (aRow). קודקודי ריפוד — אפס (משולש מנוון). כמו הצמחייה (world).
// החומר: חומר הבניינים של העיר (mats.facade — אותו מראה בדיוק: סוגי המשטחים, לילה, שלוליות האור) + השליפה, ועוד:
//   · map — אטלס קטן (לבן + טקסטורות של חפצים, למשל פני תמרור עצור); ה-uv נשמר בקודקוד (ברירת מחדל: הלבן)
//   · צבע המופע צובע רק קודקודים מסוג LAMP (ראש הפנס: נתרן/LED/כבוי) — השאר בצבע הקודקוד
//   · סוג 41 — עדשת רמזור: aPar.y = מקום (0 אדום, 1 צהוב, 2 ירוק), דולקת לפי צבע המופע (r/g/b = אדום/צהוב/ירוק דולק)
// פריסת הקודקוד במערכים (partOf, ‏16 מספרים): מיקום, aFac.x · נורמל, aFac.y · צבע, aPar.x · aPar.y, aPar.z, aPar.w, uv (ארוז).
// ובטקסטורה (r8-bikes — חצי מהזיכרון, 2 טקסלים; packVert): T0 = מיקום (32 ביט מלאים), נורמל (אוקטהדרון 16+16) ·
// T1 = aFac (half×2) · צבע r,g (half×2) · צבע b (half), aPar.x ו-aPar.y (8+8) · uv (24), aPar.z×20 (8). aPar.w — תמיד 0 בחפצים.
import * as THREE from 'three';
import { leanFacade } from './materials.js';
import { DEEP } from './facade_lean.js';

export const K_LENS = 41;
const K_PAINT = 33; // K.CARPAINT — צבע הגוף של מכונית חונה (צבע המופע)
const DECL = /* glsl */`
attribute float aRow;
uniform highp usampler2D uPullTex;
vec3 pPos; vec3 pNrm; vec3 pCol; vec2 pUv; vec2 aFac; vec4 aPar;
`;
const FETCH = /* glsl */`
{
  int pN0 = int(aRow + 0.5) + gl_VertexID, pI = (pN0 & 1023) * 2, pR = pN0 >> 10;
  uvec4 t0 = texelFetch(uPullTex, ivec2(pI, pR), 0), t1 = texelFetch(uPullTex, ivec2(pI + 1, pR), 0);
  pPos = uintBitsToFloat(t0.xyz);
  vec2 pO = unpackSnorm2x16(t0.w); pNrm = vec3(pO, 1.0 - abs(pO.x) - abs(pO.y));
  if (pNrm.z < 0.0) pNrm.xy = (1.0 - abs(pO.yx)) * vec2(pO.x < 0.0 ? -1.0 : 1.0, pO.y < 0.0 ? -1.0 : 1.0);
  pNrm = normalize(pNrm);
  aFac = unpackHalf2x16(t1.x); pCol = vec3(unpackHalf2x16(t1.y), unpackHalf2x16(t1.z & 65535u).x);
  aPar = vec4(float((t1.z >> 16u) & 255u), float(t1.z >> 24u), float(t1.w >> 24u) * 0.05, 0.0);
  pUv = vec2(float((t1.w >> 12u) & 4095u), float(t1.w & 4095u)) / 4095.0;
  #ifdef USE_INSTANCING_COLOR
  // (r8-bikes) aFac.x = 77 — לוחית של כלי חונה: מספר הלוחית ארוז בצבע המופע (b + 2·n), והתאים באטלס 4 בשורה
  if (abs(aFac.x - 77.0) < 0.5) { float pN = floor(instanceColor.z * 0.5); if (pN > 32.5) { pUv = vec2(0.25, 0.5); pCol = vec3(0.035); } else pUv += vec2(mod(pN, 4.0) * 0.25, -floor(pN / 4.0) * 0.03125); aFac = vec2(0.0); }
  #endif
}
`;
const UV_PACK = (u, v) => Math.round(Math.max(0, Math.min(1, u)) * 4095) * 4096 + Math.round(Math.max(0, Math.min(1, v)) * 4095);

// הקודקודים של BufferGeometry (גם עם אינדקס, גם נורמל/צבע מנורמלים) → מערכים שטוחים; uvFn(x, y, z) → [u, v] או null (לבן)
export function partOf(geometry, uvFn = null, white = [0.25, 0.5]) {
  const g = geometry.index ? geometry.toNonIndexed() : geometry;
  const P = g.attributes.position, N = g.attributes.normal, C = g.attributes.color, F = g.attributes.aFac, Q = g.attributes.aPar;
  const n = P.count, out = new Float32Array(n * 16);
  for (let i = 0; i < n; i++) {
    const o = i * 16, x = P.getX(i), y = P.getY(i), z = P.getZ(i);
    const uv = (uvFn && uvFn(x, y, z)) || white;
    out[o] = x; out[o + 1] = y; out[o + 2] = z; out[o + 3] = F ? F.getX(i) : 0;
    out[o + 4] = N ? N.getX(i) : 0; out[o + 5] = N ? N.getY(i) : 1; out[o + 6] = N ? N.getZ(i) : 0; out[o + 7] = F ? F.getY(i) : 0;
    out[o + 8] = C ? C.getX(i) : 1; out[o + 9] = C ? C.getY(i) : 1; out[o + 10] = C ? C.getZ(i) : 1; out[o + 11] = Q ? Q.getX(i) : 0;
    out[o + 12] = Q ? Q.getY(i) : 0; out[o + 13] = Q ? Q.getZ(i) : 3; out[o + 14] = Q ? Q.getW(i) : 0; out[o + 15] = UV_PACK(uv[0], uv[1]);
  }
  if (g !== geometry) g.dispose();
  return out;
}

// קודקוד אחד מ-partOf (16 מספרים ב-a[o]) → 8 מילים ב-U[i] (F — אותו זיכרון כ-float)
const half = THREE.DataUtils.toHalfFloat, sn16 = (v) => Math.round(Math.max(-1, Math.min(1, v)) * 32767) & 0xffff;
let badPar = false;
function packVert(a, o, U, F, i) {
  F[i] = a[o]; F[i + 1] = a[o + 1]; F[i + 2] = a[o + 2];
  let x = a[o + 4], y = a[o + 5]; const z = a[o + 6], l = Math.abs(x) + Math.abs(y) + Math.abs(z) || 1;
  x /= l; y /= l;
  if (z < 0) { const q = x; x = (1 - Math.abs(y)) * (q < 0 ? -1 : 1); y = (1 - Math.abs(q)) * (y < 0 ? -1 : 1); }
  U[i + 3] = (sn16(x) | (sn16(y) << 16)) >>> 0;
  U[i + 4] = (half(a[o + 3]) | (half(a[o + 7]) << 16)) >>> 0;
  U[i + 5] = (half(a[o + 8]) | (half(a[o + 9]) << 16)) >>> 0;
  const px = Math.round(a[o + 11]), py = Math.round(a[o + 12]), pz = Math.round(a[o + 13] * 20);
  if (!badPar && (px < 0 || px > 255 || Math.abs(py - a[o + 12]) > 1e-3 || py < 0 || py > 255 || pz < 0 || pz > 255 || Math.abs(pz / 20 - a[o + 13]) > 1e-3 || a[o + 14] !== 0)) { badPar = true; console.error('[city] pull.js: aPar שלא נכנס לאריזה: ' + a.slice(o + 11, o + 15).join(', ')); }
  U[i + 6] = (half(a[o + 10]) | (px << 16) | (py << 24)) >>> 0;
  U[i + 7] = ((a[o + 15] & 0xffffff) | (pz << 24)) >>> 0;
}

// kinds: [[part, part, ...], ...] (כל part — מ-partOf); מחזיר את טקסטורת הנתונים ו-[שורה ראשונה, מספר חתיכות] לכל סוג
export function packKinds(kinds, PC) {
  const lay = [];
  let rows = 0;
  for (const parts of kinds) {
    let nv = 0; for (const p of parts) nv += p.length / 16;
    const n = Math.max(1, Math.ceil(nv / PC));
    lay.push({ row: rows, n, verts: nv });
    rows += n;
  }
  // (r9-depots) כתובת רציפה, 1024 קודקודים בשורה: כשכל חתיכה הייתה שורה, הדגמים עברו את גובה הטקסטורה המרבי (8192) ולא צוירו כלל
  const W = 2048, TH = Math.max(1, Math.ceil((rows * PC) / 1024)), data = new Uint32Array(W * TH * 4), F = new Float32Array(data.buffer);
  kinds.forEach((parts, k) => {
    let o = lay[k].row * PC * 8;
    for (const p of parts) for (let v = 0; v < p.length; v += 16, o += 8) packVert(p, v, data, F, o);
  });
  const tex = new THREE.DataTexture(data, W, TH, THREE.RGBAIntegerFormat, THREE.UnsignedIntType);
  tex.internalFormat = 'RGBA32UI';
  tex.minFilter = tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.colorSpace = THREE.NoColorSpace;
  tex.needsUpdate = true;
  return { tex, lay, rows };
}

// החומר: חומר הבניינים (onBeforeCompile שלו קודם) + השליפה; customProgramCacheKey קבוע
// סוגי המשטח של שתי הרשתות (הראשית / deep) — קבועים, כדי ש-core/slow_shaders.js יגיש את אותן תוכניות כבר בתחילת הטעינה, לפני שהחפצים
// קיימים. חפץ עם סוג שלא כאן — עדיין מצויר נכון (finish מוסיף אותו), אבל עם אזהרה: להוסיף אותו לרשימה. הבדיקה: tests/city/lean_pull.mjs
export const SURF = { main: [0, 5, 8, 9, 19, 33, 34, 41], deep: [0, 2, 9, 11, 13] };
export function pullMaterial(base, texU, map, key, kinds = null) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: base.roughness ?? 1, metalness: base.metalness ?? 0, map: map || null });
  m.name = 'city-pull-' + key;
  const baseObc = kinds ? leanFacade(kinds) : base.onBeforeCompile; // kinds — בלי הענפים של קירות, חלונות וחנויות (facade_lean.js)
  m.onBeforeCompile = function (sh, r) {
    if (typeof baseObc === 'function') baseObc.call(this, sh, r);
    sh.uniforms.uPullTex = texU;
    let vs = sh.vertexShader;
    // aFac/aPar של חומר הבניינים — מהשליפה (משתנים גלובליים במקום תכונות)
    vs = vs.replace(/attribute\s+vec2\s+aFac\s*;/, '').replace(/attribute\s+vec4\s+aPar\s*;/, '');
    sh.vertexShader = DECL + 'varying vec3 vTint;\n' + vs
      .replace('#include <uv_vertex>', FETCH + '\n#ifdef USE_MAP\nvMapUv = pUv;\n#endif')
      .replace('#include <color_vertex>', `vTint = vec3(1.0);
#ifdef USE_INSTANCING_COLOR
vTint = vec3(instanceColor.xy, aPar.x > 32.5 && aPar.x < 33.5 ? mod(instanceColor.z, 2.0) : instanceColor.z);
#endif
vColor = vec4(pCol * (abs(aPar.x - 9.0) < 0.5 || abs(aPar.x - ${K_PAINT}.0) < 0.5 ? vTint : vec3(1.0)), 1.0);`)
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = pNrm;')
      .replace('#include <begin_vertex>', 'vec3 transformed = pPos;');
    sh.fragmentShader = 'varying vec3 vTint;\n' + sh.fragmentShader
      .replace('#include <alphamap_fragment>', `vec3 pEmis = vec3(0.0);
if (abs(vPar.x - ${K_LENS}.0) < 0.5) {
  float pSlot = floor(vPar.y + 0.5);
  float pOn = pSlot < 0.5 ? vTint.r : (pSlot < 1.5 ? vTint.g : vTint.b);
  pEmis = vColor.rgb * 3.2 * pOn;
  diffuseColor.rgb = mix(vec3(0.010, 0.011, 0.012), vColor.rgb * 0.15, pOn);
}
#include <alphamap_fragment>`)
      .replace('#include <aomap_fragment>', 'totalEmissiveRadiance += pEmis;\n#include <aomap_fragment>');
  };
  m.customProgramCacheKey = () => 'tc3d-pull-' + key + (kinds ? '-' + kinds.join('.') : '');
  return m;
}
export function pullDepthMaterial(texU, key) {
  const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uPullTex = texU;
    sh.vertexShader = DECL + sh.vertexShader.replace('#include <begin_vertex>', FETCH + 'vec3 transformed = pPos;');
  };
  m.customProgramCacheKey = () => 'tc3d-pull-depth-' + key;
  return m;
}

// הרשת: InstancedMesh אחד (קריאת ציור אחת) עם cap מופעים; הגאומטריה — PC קודקודים ריקים (רק המספר)
function pullMesh(PC, cap, mat, depth, name) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(PC * 3), 3));
  g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(PC * 3), 3));
  const row = new THREE.InstancedBufferAttribute(new Float32Array(cap), 1);
  row.setUsage(THREE.DynamicDrawUsage);
  g.setAttribute('aRow', row);
  // כדור מקומי לחפץ (עד ~10 מ' מהבסיס) — render/shadows.js מאחד אותו לכל המופעים (בדיקת מטילי הצל)
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 4, 0), 10);
  const mesh = new THREE.InstancedMesh(g, mat, cap);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.setColorAt(0, new THREE.Color(1, 1, 1));
  mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
  mesh.count = 0; mesh.visible = false;
  mesh.frustumCulled = false;
  mesh.customDepthMaterial = depth;
  mesh.userData.tcShadowSet = true;
  mesh.name = name;
  return { mesh, row };
}
// העלאה חלקית: טווח אחד ממוזג לכל תכונה עד ההעלאה הבאה (three מנקה את updateRanges אחרי ההעלאה) — עשרות עדכונים
// קטנים בפריים (רמזורים, עגורנים) = bufferSubData אחד, לא עשרות
const pend = new WeakMap();
// אובייקט הטווח עצמו נשמר לכל תכונה ונכנס שוב ל-updateRanges (addUpdateRange יוצר אובייקט חדש בכל קריאה)
function mark(a, lo, hi) {
  let r = pend.get(a);
  if (!r) pend.set(a, (r = { lo: 0, hi: 0, range: { start: 0, count: 0 } }));
  const U = a.updateRanges;
  if (U.length === 1 && U[0] === r.range) { if (lo < r.lo) r.lo = lo; if (hi > r.hi) r.hi = hi; }
  else {
    if (U.length) { for (let i = 0; i < U.length; i++) { const q = U[i]; if (q.start < lo) lo = q.start; if (q.start + q.count > hi) hi = q.start + q.count; } }
    r.lo = lo; r.hi = hi;
  }
  r.range.start = r.lo; r.range.count = r.hi - r.lo;
  U.length = 0; U.push(r.range);
  a.needsUpdate = true;
}
const _white = (() => { let t = null; return () => { if (!t) { t = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); t.needsUpdate = true; } return t; }; })();

// הרישום המשותף של העיר (env.pull): כל מי שיש לו חפצים קטנים או חלקים נעים בחומר הבניינים (התפאורה, העגורנים בנמל,
// השרוולים בשדה התעופה) רושם סוגים ופריטים בזמן הבנייה; props.js קורא ל-finish (בונה את הטקסטורה והרשת) ול-refresh
// בכל פריים. פריט: סוג, מטריצה, צבע (ראש פנס / מצב רמזור), מחלקת מרחק ודגל צל. ה-refresh בונה את רשימת המופעים —
// קודם מטילי הצל הקרובים (count זמני במעבר הצל), אחר כך השאר בטווח של המחלקה; עדכון פריט (מטריצה/צבע) — במקום,
// בהעלאה חלקית (רק הטווח שלו), בלי בנייה מחדש.
// (r4-gfx-streets) עם ריהוט הרחוב יש ~15 אלף פריטים: ה-refresh עובר רק על תאי הרשת (GC מ') שבטווח — לא על כל העיר; הפריטים
// הנעים (מחלקות 2–4: עגורנים, שרוולים) — ברשימה נפרדת. הקיבולת של הרשת — החסם העליון של מה שיכול להיות בטווח, לא הסכום.
const GC = 64, VIP = 9, FULL = 5;
const RCAP = [520, 320, 0, 0, 0, 260, 90, 200, 430]; // הרדיוס הגדול ביותר של כל מחלקה (props.js frame, איכות high); 0 — תמיד ברשימה
// סוגים עם חלונות (תחנות אוטובוס, השרוולים בשדה — ~50 פריטים מתוך 15 אלף) — ברשת נפרדת (deep): חישוב החדרים שמאחורי הזכוכית הוא
// 80% מהשיידר הרזה (facade_lean.js), וכך כל השאר לא מחכים לו. אותו חומר, אותם פריטים, עוד קריאת ציור אחת כשהם בטווח
const surfacesOf = (parts, out = new Set()) => { for (const p of parts) for (let o = 11; o < p.length; o += 16) out.add(Math.floor(p[o] + 0.5)); return out; };
export class PullSet {
  constructor(deep = false) {
    this.spare = 0; // חתיכות למה שנוסף אחרי finish
    this.deep = deep ? null : new PullSet(true); this.toDeep = []; this.deepItem = []; // סוג / פריט כאן → שם
    this.kinds = []; this.kindKey = new Map();
    this.n = 0; this.kind = []; this.M = []; this.tint = []; this.cls = []; this.sh = []; this.x = []; this.z = []; this.slot = [];
    this.mesh = null; this.row = null; this.lay = null; this.cap = 0; this.PC = 0;
    this.cx = 1e9; this.cz = 1e9; this.dirty = true; this.count = 0; this.shadowCount = 0;
    this.radii = [500, 300, 1500, 1500, 1500, 260, 90, 200, 430]; this.grid = null; this.gridN = -1; this.free = []; this.cand = []; this.placed = []; this.lod = []; this.act = []; this.lodR = []; this.off = []; this.near = []; this.cut = []; this.shadowR = 120; this.fine = []; this.watch = []; this.tick = 0; this.crowd = []; this.vip = new Map(); /* פריט ← 0 הדגם עם כל הפרטים, 1 הדגם המלא */ this._vi = new Int32Array(VIP); this._vd = new Float64Array(VIP); this.fx = 0; this.fz = 0; this.anyNear = false;
  }
  // סוג לפי מפתח: mk() → [part, ...] (partOf) — נבנה פעם אחת
  kindOf(key, mk) {
    if (!this.kindKey.has(key)) {
      const k = this.kinds.length, parts = mk();
      this.kindKey.set(key, k);
      if (this.deep && [...surfacesOf(parts)].some((s) => DEEP.has(s))) { this.toDeep[k] = this.deep.kindOf(key, () => parts); this.kinds.push([]); } else this.kinds.push(parts);
    }
    return this.kindKey.get(key);
  }
  add(kind, M, tint, cls, shadow) {
    const i = this.n++;
    const e = Float32Array.from(M.elements || M);
    this.kind.push(kind); this.M.push(e); this.tint.push(tint ? [tint[0], tint[1], tint[2]] : [1, 1, 1]);
    this.cls.push(cls); this.sh.push(shadow === 'near' ? 2 : shadow ? 1 : 0); /* near — מטיל צל רק עד 14 מ' (אופניים: מרחוק הצל הוא קווים דקים מפיקסל) */ this.x.push(e[12]); this.z.push(e[14]); this.slot.push(-1);
    this.dirty = true;
    if (this.toDeep[kind] != null) this.deepItem[i] = this.deep.add(this.toDeep[kind], e, tint, cls, shadow);
    return i;
  }
  // (r9-realcars) פריט שכבר לא צריך (setOff) מקבל סוג, מקום וצבע חדשים — גם אחרי finish, כל עוד הסוג נרשם לפניו (חצרות מוסך טורבו, שגדלות באמצע המשחק)
  reuse(i, kind, M, tint, cls, shadow) {
    const e = Float32Array.from(M.elements || M);
    this.kind[i] = kind; this.M[i] = e; this.tint[i] = [tint[0], tint[1], tint[2]]; this.cls[i] = cls; this.sh[i] = shadow ? 1 : 0; this.x[i] = e[12]; this.z[i] = e[14]; this.off[i] = false;
    this.gridN = -1; this.dirty = true;
  }
  // אחרי כל הרישום: PC (קודקודים לחתיכה) שממזער את הריפוד, הטקסטורה, החומר והרשת
  finish(base, map, name) {
    if (this.mesh) return this.mesh;
    const use = new Float64Array(this.kinds.length);
    // המשקל — כמה מהפריטים נראים (השטח של הטווח): פנס נראה עד 520 מ', ספסל עד 90
    for (let i = 0; i < this.n; i++) { const r = (RCAP[this.cls[i]] || 520) / 520; let k = this.kind[i]; for (; this.lod[k] != null; k = this.lod[k]) use[k] += this.fine[k] ? 0.01 : 0.05; use[k] += r * r; }
    let PC = 96, best = Infinity;
    for (const pc of [36, 48, 60, 72, 96, 120, 144]) {
      let cost = 0;
      this.kinds.forEach((parts, k) => { let nv = 0; for (const p of parts) nv += p.length / 16; const n = Math.ceil(nv / pc); cost += use[k] * (n * pc + n * 4); });
      if (cost < best) { best = cost; PC = pc; }
    }
    const packed = packKinds(this.kinds, PC);
    this.PC = PC; this.lay = packed.lay; this.rows = packed.rows; this.tex = packed.tex; // לא משתנה אחרי הבנייה: props.js מוציא את העותק מהזיכרון אחרי ההעלאה (render.keepTexture)
    this.cap = Math.max(1, this._capacity()) + this.spare;
    const texU = { value: packed.tex };
    const surf = new Set(); // סוגי המשטח שבאמת קיימים בחפצים (aPar.x)
    for (const parts of this.kinds) surfacesOf(parts, surf);
    if (!(typeof location !== 'undefined' && new URLSearchParams(location.search).has('keepkinds'))) this.kinds.fill(null); // ‏?keepkinds — לבדיקה parked_same בלבד; נארזו לטקסטורה; עותק המקור (עשרות מ"ב) כבר לא נחוץ — נשאר רק המספור
    const known = this.deep ? SURF.main : SURF.deep;
    this.extra = [...surf].filter((s) => !known.includes(s));
    if (this.extra.length) console.warn('[city] pull.js: סוגי משטח שלא ב-SURF: ' + this.extra.join(', '));
    this.surfaces = [...known, ...this.extra].sort((a, b) => a - b);
    const full = typeof location !== 'undefined' && new URLSearchParams(location.search).get('leanpull') === '0'; // ‏?leanpull=0 — השיידר המלא (להשוואה)
    this.material = pullMaterial(base, texU, map || _white(), 'city', full ? null : this.surfaces);
    this.fullMaterial = () => pullMaterial(base, texU, map || _white(), 'city'); // לבדיקה: השיידר המלא על אותה רשת
    const p = pullMesh(PC, this.cap, this.material, pullDepthMaterial(texU, 'city'), name || 'city-pull');
    this.mesh = p.mesh; this.row = p.row;
    Object.defineProperty(this.mesh.userData, 'pull', { value: this, enumerable: false }); // לבדיקות ולצילומים (מציאת פריטים לפי סוג; לא נכנס ל-JSON)
    const self = this;
    this.mesh.onBeforeShadow = function () { this.count = self.shadowCount; };
    this.mesh.onAfterShadow = function () { this.count = self.count; };
    this.dirty = true;
    if (this.deep && this.deep.n) {
      const d = this.deep.finish(base, map, 'props-deep');
      d.castShadow = d.receiveShadow = true; d.userData.shadowMaxDist = 50; // כמו props.js לרשת הראשית
      this.mesh.add(d);
    }
    return this.mesh;
  }
  // חסם עליון למספר החתיכות שיכולות להיות בטווח בבת אחת (סכומים מצטברים על רשת של GC מ', ריבוע במקום עיגול)
  _capacity() {
    // (r8-bikes) הדגם המלא (fine) מוצג רק עד ~20 מ': נספר לפי הרמה שאחריו, ועוד מקום לכמה עשרות צמודים
    const rows = (i) => { let k = this.kind[i]; while (this.fine[k]) k = this.lod[k]; return this.lay[k].n; };
    let total = 0, extra = 0, fixed = 0, x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
    for (let i = 0; i < this.n; i++) {
      const c = rows(i); total += c; extra += this.lay[this.kind[i]].n - c;
      if (!RCAP[this.cls[i]]) { fixed += c; continue; }
      x0 = Math.min(x0, this.x[i]); x1 = Math.max(x1, this.x[i]); z0 = Math.min(z0, this.z[i]); z1 = Math.max(z1, this.z[i]);
    }
    if (total === fixed) return total;
    extra = Math.min(extra, 4500);
    const nx = Math.floor((x1 - x0) / GC) + 1, nz = Math.floor((z1 - z0) / GC) + 1, W = nx + 1, best = new Float64Array(nx * nz);
    for (let c = 0; c < RCAP.length; c++) {
      if (!RCAP[c]) continue;
      const S = new Float64Array(W * (nz + 1));
      for (let i = 0; i < this.n; i++) if (this.cls[i] === c) S[(Math.floor((this.z[i] - z0) / GC) + 1) * W + Math.floor((this.x[i] - x0) / GC) + 1] += rows(i);
      for (let j = 1; j <= nz; j++) for (let i = 1; i <= nx; i++) S[j * W + i] += S[(j - 1) * W + i] + S[j * W + i - 1] - S[(j - 1) * W + i - 1];
      const r = Math.ceil(RCAP[c] / GC);
      for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
        const a = Math.max(0, i - r), b = Math.min(nx, i + r + 1), d = Math.max(0, j - r), e = Math.min(nz, j + r + 1);
        best[j * nx + i] += S[e * W + b] - S[d * W + b] - S[e * W + a] + S[d * W + a];
      }
    }
    let m = 0; for (const v of best) if (v > m) m = v;
    return Math.min(total, fixed + m) + extra;
  }
  _index() {
    this.grid = new Map(); this.free = []; this.gridN = this.n;
    for (let i = 0; i < this.n; i++) {
      if (!RCAP[this.cls[i]]) { this.free.push(i); continue; }
      const k = Math.floor(this.x[i] / GC) * 4096 + Math.floor(this.z[i] / GC);
      const l = this.grid.get(k); if (l) l.push(i); else this.grid.set(k, [i]);
    }
  }
  // (r4-gfx-streets) גרסה פשוטה לסוג, מ-lodR מ' והלאה (פנסים ורמזורים: מ-90 מ' הטבעות והכובעים קטנים מפיקסל)
  // fine — הדגם המלא של כלי חונה: המעבר לפי המקום המדויק של המצלמה (tiers), ולא לפי מרכז הרשימה (שמפגר עד 30 מ')
  setLod(kind, far, r = 90, fine = false) { this.lod[kind] = far; this.lodR[kind] = r * r; if (fine) this.fine[kind] = true; }
  // near[i] — פריט במגרש צפוף (עשרות רכבים צמודים, r9-import): הרמות המפורטות רק מקרוב יותר (המרחק בריבוע מוכפל), וגם טווח הציור קצר יותר
  // (r9-import-heavy) במגרש צפוף הדגם המלא — רק ל-VIP הרכבים הקרובים ביותר למצלמה (ומה שלפניה קודם), וכל השאר מתחילים מהרמה שאחריו
  _tier(i, d2) { let k = this.kind[i]; if (this.near[i]) { const a = this.lod[k], b = a != null ? this.lod[a] : null; if (b != null && this.lod[b] != null) { const r = this.vip.get(i); if (r === 0) return k; if (r === 1) return a; k = b; } else if (b != null) { if (this.vip.has(i)) return k; k = a; } d2 *= this.near[i]; } while (this.lod[k] != null && d2 > this.lodR[k]) k = this.lod[k]; return k; }
  _pickVip(cx, cz) {
    const C = this.crowd, V = this.vip, I = this._vi, D = this._vd; let n = 0;
    for (let q = 0; q < C.length; q++) {
      const i = C[q], dx = this.x[i] - cx, dz = this.z[i] - cz; let d = dx * dx + dz * dz; if (this.near[i] >= 9) d *= 3; /* מאחורי כלי אחר, פגוש לפגוש: קודם השורה שבחזית */ if (d > 256 || this.off[i]) continue;
      if (dx * this.fx + dz * this.fz < -1.5) continue; if (V.has(i)) d *= V.get(i) ? 0.85 : 0.72; // מאחורי המצלמה — לא; ומי שכבר נבחר נשאר, בלי הלוך ושוב
      if (n === VIP && d >= D[n - 1]) continue;
      let k = n < VIP ? n++ : n - 1; while (k > 0 && D[k - 1] > d) { D[k] = D[k - 1]; I[k] = I[k - 1]; k--; } D[k] = d; I[k] = i;
    }
    let same = n === V.size; for (let k = 0; same && k < n; k++) same = V.get(I[k]) === (k < FULL ? 0 : 1);
    if (same) return false; V.clear(); for (let k = 0; k < n; k++) V.set(I[k], k < FULL ? 0 : 1); return true;
  }
  // (r8-bikes) פעם ב-8 פריימים: כלי חונה קרוב שהרמה שלו כבר לא מתאימה למרחק (עם מרווח של ~6%) — הרשימה נבנית שוב (0.2–0.4 מ"ש)
  tiers(cx, cz) {
    if (this.dirty || ++this.tick % 8) return;
    if (this.crowd.length && this._pickVip(cx, cz)) { this.dirty = true; return; }
    const W = this.watch;
    for (let q = 0; q < W.length; q++) {
      const i = W[q], dx = this.x[i] - cx, dz = this.z[i] - cz, d2 = dx * dx + dz * dz, a = this.act[i];
      if (a !== this._tier(i, d2 * 0.88) && a !== this._tier(i, d2 * 1.13)) { this.dirty = true; return; }
    }
  }
  // הסתרת פריט (מכונית חונה שנסעה) — הרשימה נבנית מחדש בפריים הבא, ורק אם הפריט בטווח
  setOff(i, off) { if (this.deepItem[i] != null) this.deep.setOff(this.deepItem[i], off); if (!!this.off[i] !== off) { this.off[i] = off; const r = RCAP[this.cls[i]] + 40; if (Math.abs(this.x[i] - this.cx) < r && Math.abs(this.z[i] - this.cz) < r) this.dirty = true; } }
  setMatrix(i, e) {
    if (this.deepItem[i] != null) this.deep.setMatrix(this.deepItem[i], e);
    const M = this.M[i];
    for (let k = 0; k < 16; k++) M[k] = e[k];
    this.x[i] = M[12]; this.z[i] = M[14];
    const s = this.slot[i];
    if (s < 0 || !this.mesh) return;
    const a = this.mesh.instanceMatrix, A = a.array, n = this.lay[this.act[i]].n;
    for (let c = 0; c < n; c++) A.set(M, (s + c) * 16);
    mark(a, s * 16, (s + n) * 16);
  }
  setTint(i, r, g, b) {
    if (this.deepItem[i] != null) this.deep.setTint(this.deepItem[i], r, g, b);
    const t = this.tint[i];
    if (t[0] === r && t[1] === g && t[2] === b) return;
    t[0] = r; t[1] = g; t[2] = b;
    const s = this.slot[i];
    if (s < 0 || !this.mesh) return;
    const a = this.mesh.instanceColor, C = a.array, n = this.lay[this.act[i]].n;
    for (let c = 0; c < n; c++) { const o = (s + c) * 3; C[o] = r; C[o + 1] = g; C[o + 2] = b; }
    mark(a, s * 3, (s + n) * 3);
  }
  _put(i, k, d2 = 0) {
    const a = this._tier(i, d2), lay = this.lay[a];
    if (this.fine[this.kind[i]] && d2 < 6400) this.watch.push(i);
    this.act[i] = a;
    if (k + lay.n > this.cap) return k;
    const A = this.mesh.instanceMatrix.array, C = this.mesh.instanceColor.array, R = this.row.array, M = this.M[i], t = this.tint[i];
    this.slot[i] = k;
    for (let c = 0; c < lay.n; c++, k++) {
      A.set(M, k * 16);
      C[k * 3] = t[0]; C[k * 3 + 1] = t[1]; C[k * 3 + 2] = t[2];
      R[k] = (lay.row + c) * this.PC;
    }
    return k;
  }
  // radii[cls] — מרחק התצוגה לכל מחלקה; בונה מחדש כשזזנו 30 מ' או כשהשתנה משהו (dirty)
  // slack, camera (r4-low, רק ב-low; view_wedge.js) — ומה שלא מטיל צל ומחוץ לטריז הראייה לא נכנס: הרשת מקיפה את המצלמה,
  // ושני שלישים ממנה היו מאחוריה. הטריז עם מרווח, ובונים מחדש לפני שהמצלמה עוברת אותו — אותה תמונה
  refresh(cx, cz, slack = null, camera = null) {
    if (!this.mesh) return;
    if (!this.dirty && (slack ? !slack.stale(camera) : Math.abs(cx - this.cx) + Math.abs(cz - this.cz) < 30)) return;
    if (slack) slack.take(camera);
    this.dirty = false; this.cx = cx; this.cz = cz;
    if (this.gridN !== this.n) this._index();
    const S2 = this.shadowR * this.shadowR, P = this.placed, L = this.cand;
    for (let q = 0; q < P.length; q++) this.slot[P[q]] = -1;
    P.length = 0; L.length = 0; this.watch.length = 0; this.crowd.length = 0;
    // המועמדים: התאים שבטווח של המחלקה הרחוקה ביותר, והפריטים הנעים
    let Rm = this.shadowR;
    for (let c = 0; c < RCAP.length; c++) if (RCAP[c] && this.radii[c] > Rm) Rm = this.radii[c];
    Rm += 4;
    for (let gx = Math.floor((cx - Rm) / GC); gx <= Math.floor((cx + Rm) / GC); gx++) for (let gz = Math.floor((cz - Rm) / GC); gz <= Math.floor((cz + Rm) / GC); gz++) {
      const l = this.grid.get(gx * 4096 + gz);
      if (l) for (let q = 0; q < l.length; q++) if (!this.off[l[q]]) L.push(l[q]);
    }
    for (let q = 0; q < this.free.length; q++) if (!this.off[this.free[q]]) L.push(this.free[q]);
    if (this.anyNear) { for (let q = 0; q < L.length; q++) { const i = L[q]; if (this.near[i] && Math.abs(this.x[i] - cx) < 60 && Math.abs(this.z[i] - cz) < 60) this.crowd.push(i); } this._pickVip(cx, cz); }
    let k = 0;
    for (let q = 0; q < L.length; q++) {
      const i = L[q];
      if (!this.sh[i] || this.vip.has(i)) continue; // הדגמים המלאים במגרש היבוא לא מצוירים שוב לצל: הצל הרך שמתחתם בקרקע
      const dx = this.x[i] - cx, dz = this.z[i] - cz;
      const d2 = dx * dx + dz * dz;
      if (d2 <= S2 && (this.sh[i] !== 2 || d2 < 196)) { k = this._put(i, k, d2); P.push(i); }
    }
    this.shadowCount = k;
    for (let q = 0; q < L.length; q++) {
      const i = L[q];
      if (this.slot[i] >= 0) continue;
      const R = this.radii[this.cls[i]], dx = this.x[i] - cx, dz = this.z[i] - cz;
      const d2 = dx * dx + dz * dz;
      if (d2 > R * R || (this.near[i] && d2 * (this.cut[i] || this.near[i]) > R * R)) continue;
      if (slack && slack.out(this.x[i], this.z[i], this.cls[i] >= 2 ? 60 : 12)) continue; // cls 2+ — חלקי עגורנים ושרוולים (ארוכים)
      k = this._put(i, k, d2); P.push(i);
    }
    this.count = k;
    this.mesh.count = k;
    this.mesh.visible = k > 0;
    const up = (a, n) => { a.updateRanges.length = 0; mark(a, 0, Math.max(1, n)); };
    up(this.mesh.instanceMatrix, k * 16); up(this.mesh.instanceColor, k * 3); up(this.row, k);
    const D = this.deep; // אותם גבולות, באותו רגע
    if (D && D.mesh) { D.radii = this.radii; D.shadowR = this.shadowR; D.dirty = true; D.refresh(cx, cz, slack, camera); }
  }
}
