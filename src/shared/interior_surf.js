// פנים — חומר אחד לכל המבנים מבפנים (מוסך, בית, טרמינל, מגדל), ואור אפוי (r4-gfx-inside2).
//
// הרעיון: במחשב החלש כל אור חי וכל צל עולים ביוקר, ולכן בפנים אין אורות חיים בכלל. במקומם:
//  1. מפת תוכנית אפויה (createBake) — טקסטורה קטנה במבט־על, תא לכל ~12 ס"מ: אור המנורות, צל המגע מתחת לרהיטים ובפינות,
//     אור היום שנכנס מדלתות וחלונות, וצורת המנורות (להשתקפות ברצפה מבריקה). הצייר קורא אותה פעם אחת או פעמיים לפיקסל.
//  2. סוג חומר לכל קודקוד (SURF) — בטון, אפוקסי, טיח, עץ, מתכת, אריח, לבנים, בד, שטיח, גומי, זכוכית, שיש, צבע רכב…
//     הדוגמה באה מטקסטורת רעש אחת שנוצרת בקוד (256×256), ולא מחישוב רעש בכל פיקסל.
//  3. שפה מעוגלת לקופסאות — קו אור דק בקצה כל פאה, בלי אף משולש נוסף.
// תוכנית שיידר אחת לכל המבנים (MeshBasic — בלי אורות ובלי צללים), זולה יותר מ-MeshStandard עם 8 נורות.
//
// מאפיינים בגאומטריה: position, normal, color,
//   aPar = (סוג, רוחב הפאה, גובה הפאה, כיוון הסיבים: 0 לאורך u, ‏1 לאורך v) — רוחב/גובה חיוביים: פאה של חפץ (שפה מעוגלת);
//          שליליים: משטח של חדר (קיר/רצפה/תקרה — הצללה בפינות); 0: בלי שניהם.
//   aFac = המרחק במטרים מהפינה של הפאה, לאורך u ולאורך v.
import * as THREE from 'three';
import { plugTexture } from './plug_texture.js';
import { OCC_KEY, OCC_W_UNIFORMS, occBody } from './interior_cam.js';

export const SURF = {
  paint: 0, concrete: 1, epoxy: 2, plaster: 3, wood: 4, metal: 5, tile: 6, brick: 7, fabric: 8, carpet: 9, rubber: 10,
  glass: 11, marble: 12, carpaint: 13, planks: 14, block: 15, rib: 16, leaf: 17, card: 18, peg: 19, glow: 20, stone: 21,
  facade: 22, asphalt: 23, terrazzo: 24, leather: 25, skin: 26, chrome: 27, books: 28, sky: 29, gold: 30, grass: 31, mirror: 32,
  polish: 33, // רצפת אבן מלוטשת בלוחות 1.2×0.6 מ': משתקפים בה המנורות (מהמפה) ושורת החלונות האמיתית (uBkF.z — קו החלון הדרומי; 0 — אין)
  goods: 41, // מוצרים על מדף בצללית אמיתית: aPar.w = סוג + רוחב (0.05–0.49): 1 בקבוקים · 2 צעצועים · 3 קופסאות מוצר · 4 קופסאות ובקבוקונים · 5 מתנות (ספלים, אגרטלים) · 6 מאפים
  packs: 40, // אריזות מוצרים צמודות על מדף (חנויות): aPar.w — רוחב אריזה במטרים (0.05–0.49)
};

// ---------- טקסטורת הרעש (פעם אחת) ----------
let DETAIL = null;
export function detailTexture() {
  if (DETAIL) return DETAIL;
  const N = 256, D = new Uint8Array(N * N * 4);
  let seed = 7331;
  const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  // רעש ערכים מחזורי: סריג nx×ny → שדה N×N
  const field = (nx, ny) => {
    const L = new Float32Array(nx * ny); for (let i = 0; i < L.length; i++) L[i] = rnd();
    const out = new Float32Array(N * N), X0 = new Int32Array(N), X1 = new Int32Array(N), FX = new Float32Array(N);
    for (let x = 0; x < N; x++) { const g = (x / N) * nx, i = Math.floor(g), f = g - i; X0[x] = i; X1[x] = (i + 1) % nx; FX[x] = f * f * (3 - 2 * f); }
    for (let y = 0; y < N; y++) {
      const g = (y / N) * ny, j = Math.floor(g), f0 = g - j, f = f0 * f0 * (3 - 2 * f0), r0 = j * nx, r1 = ((j + 1) % ny) * nx;
      for (let x = 0; x < N; x++) { const a = L[r0 + X0[x]], b = L[r0 + X1[x]], c = L[r1 + X0[x]], d = L[r1 + X1[x]], u = FX[x]; out[y * N + x] = (a + (b - a) * u) * (1 - f) + (c + (d - c) * u) * f; }
    }
    return out;
  };
  const c4 = field(4, 4), c9 = field(9, 9), c19 = field(19, 19), c41 = field(41, 41), g1 = field(128, 128), w1 = field(5, 40), w2 = field(9, 96), s1 = field(24, 24), s2 = field(3, 128);
  for (let i = 0; i < N * N; i++) {
    const cloud = c4[i] * 0.42 + c9[i] * 0.3 + c19[i] * 0.18 + c41[i] * 0.1;
    const fib = w1[i] * 0.55 + w2[i] * 0.45;
    D[i * 4] = Math.max(0, Math.min(255, ((cloud - 0.5) * 1.9 + 0.5) * 255));           // ענן: כתמים גדולים
    D[i * 4 + 1] = (g1[i] * 0.7 + c41[i] * 0.3) * 255;                                     // גרגר
    D[i * 4 + 2] = Math.max(0, Math.min(255, ((fib - 0.5) * 1.6 + 0.5) * 255));           // סיבים לאורך u
    D[i * 4 + 3] = Math.max(0, Math.min(255, (s2[i] * 0.5 + (s1[i] > 0.72 ? (s1[i] - 0.72) * 3.2 : 0)) * 255)); // הברשה + כתמים בודדים
  }
  const t = new THREE.DataTexture(D, N, N, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 2; t.needsUpdate = true;
  DETAIL = t;
  return t;
}

// ---------- מפת התוכנית האפויה ----------
// o: {x0, z0, x1, z1 — תחום (מקומי), floors: [y של כל רצפה, מלמטה למעלה] (עד 10), cell — גודל תא (מ'), max — מספר תאים מרבי לצלע}
export function createBake(o) {
  const pad = 0.5, x0 = o.x0 - pad, z0 = o.z0 - pad, SX = o.x1 - o.x0 + pad * 2, SZ = o.z1 - o.z0 + pad * 2;
  const floors = (o.floors || [0]).slice(0, 10), nf = floors.length;
  const cell = Math.max(o.cell || 0.12, SX / (o.max || 512), SZ / (o.max || 512));
  const W = Math.max(8, Math.ceil(SX / cell)), H = Math.max(8, Math.ceil(SZ / cell)), S = W * H;
  const L = new Float32Array(S * nf), A = new Float32Array(S * nf).fill(1), Dy = new Float32Array(S * nf), E = new Float32Array(S * nf);
  const cx = SX / W, cz = SZ / H;
  const fi = (f) => Math.max(0, Math.min(nf - 1, f | 0));
  // מעבר על כל התאים במלבן (מטרים)
  const each = (ax, az, bx, bz, f, fn) => {
    const i0 = Math.max(0, Math.floor((ax - x0) / cx)), i1 = Math.min(W - 1, Math.ceil((bx - x0) / cx)), j0 = Math.max(0, Math.floor((az - z0) / cz)), j1 = Math.min(H - 1, Math.ceil((bz - z0) / cz)), off = fi(f) * S;
    for (let j = j0; j <= j1; j++) { const z = z0 + (j + 0.5) * cz; for (let i = i0; i <= i1; i++) fn(x0 + (i + 0.5) * cx, z, off + j * W + i); }
  };
  const B = {
    // מנורה: מרכז, מידות w×d, גובה מעל הרצפה h, עוצמה I (1 = אור מלא מתחתיה), רדיוס r, room — המלבן שהאור לא יוצא ממנו (חוץ מדליפה קלה)
    lamp(x, z, { w = 0.3, d = 0.3, h = 2.8, I = 1, r = 6, f = 0, room = null, shape = true } = {}) {
      const hh = Math.max(1.3, Math.min(4.2, h)), hw = w / 2, hd = d / 2;
      each(x - hw - r, z - hd - r, x + hw + r, z + hd + r, f, (px, pz, i) => {
        const qx = Math.max(Math.abs(px - x) - hw, 0), qz = Math.max(Math.abs(pz - z) - hd, 0), d2 = qx * qx + qz * qz;
        if (d2 > r * r) return;
        const e = (hh * hh) / (hh * hh + d2), cut = 1 - d2 / (r * r);
        let v = I * e * Math.sqrt(e) * cut;
        if (room) { const ox = Math.max(room[0] - px, px - room[2], 0), oz = Math.max(room[1] - pz, pz - room[3], 0), od = Math.hypot(ox, oz); if (od > 0.02) v *= 0.35 * Math.exp(-od * 0.9); }
        L[i] += v;
      });
      if (shape) { const s = Math.max(0.12, cell * 0.8); each(x - hw - s * 2, z - hd - s * 2, x + hw + s * 2, z + hd + s * 2, f, (px, pz, i) => { const qx = Math.max(Math.abs(px - x) - hw, 0), qz = Math.max(Math.abs(pz - z) - hd, 0), v = 1 - Math.hypot(qx, qz) / (s * 2); if (v > 0) E[i] = Math.max(E[i], v * v * Math.min(1, 0.35 + I * 0.6)); }); }
      return B;
    },
    // חפץ על הרצפה: צל מגע. k — עוצמה (0..1), soft — רוחב השוליים
    box(x, z, hw, hd, { yaw = 0, k = 0.8, soft = 0.32, f = 0 } = {}) {
      const c = Math.cos(yaw), s = Math.sin(yaw), R = Math.hypot(hw, hd) + soft;
      each(x - R, z - R, x + R, z + R, f, (px, pz, i) => {
        const dx = px - x, dz = pz - z, lx = Math.abs(dx * c - dz * s) - hw, lz = Math.abs(dx * s + dz * c) - hd;
        const out = Math.hypot(Math.max(lx, 0), Math.max(lz, 0));
        if (out >= soft) return;
        const q = 1 - out / soft;
        A[i] *= 1 - k * q * q;
      });
      return B;
    },
    // קיר: הצללה רכה משני הצדדים
    wall(ax, az, bx, bz, { k = 0.42, soft = 0.75, f = 0 } = {}) {
      const dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz || 1e-6;
      each(Math.min(ax, bx) - soft, Math.min(az, bz) - soft, Math.max(ax, bx) + soft, Math.max(az, bz) + soft, f, (px, pz, i) => {
        let t = ((px - ax) * dx + (pz - az) * dz) / L2; t = t < 0 ? 0 : t > 1 ? 1 : t;
        const d = Math.hypot(px - ax - dx * t, pz - az - dz * t);
        if (d < soft) { const q = 1 - d / soft; A[i] *= 1 - k * q * q; }
      });
      return B;
    },
    // אור יום מפתח (דלת/חלון) מ-(ax,az) עד (bx,bz), פנימה לכיוון (nx,nz): אור רך עד depth, ו"כתם שמש" חד מוטה (sun — עוצמה, len — אורך, sill — מתחיל ממרחק)
    day(ax, az, bx, bz, nx, nz, { depth = 4, I = 0.8, sun = 0.8, len = 2.4, sill = 0, skew = 0.35, f = 0 } = {}) {
      const Lw = Math.hypot(bx - ax, bz - az) || 1e-3, ux = (bx - ax) / Lw, uz = (bz - az) / Lw, R = depth * 2.2;
      each(Math.min(ax, bx) - R, Math.min(az, bz) - R, Math.max(ax, bx) + R, Math.max(az, bz) + R, f, (px, pz, i) => {
        const rx = px - ax, rz = pz - az, t = rx * nx + rz * nz, s = rx * ux + rz * uz;
        if (t < -0.12 || t > R) return;
        const tt = Math.max(t, 0), spread = 0.15 + tt * 0.55, out = Math.max(-s, s - Lw, 0);
        const v = I * Math.exp(-tt / depth) * Math.max(0, 1 - out / (spread + 0.4));
        let sv = 0;
        if (sun > 0) { const q = s - skew * tt, e = Math.max(cell, 0.06); const a = Math.min((q - 0.06) / e, (Lw - 0.06 - q) / e, (tt - sill + 0.05) / e, (sill + len - tt) / (e * 1.5)); if (a > 0) sv = sun * Math.min(1, a); }
        Dy[i] += v + sv;
      });
      return B;
    },
    // הכתם עצמו (אור נוסף / שמן / סימון): ל-L בלבד
    size: { W, H, nf, cell },
    build() {
      const out = new Uint8Array(S * nf * 4);
      for (let i = 0; i < S * nf; i++) { out[i * 4] = Math.min(255, L[i] * 127); out[i * 4 + 1] = Math.round((1 - A[i]) * 255); out[i * 4 + 2] = Math.min(255, Dy[i] * 127); out[i * 4 + 3] = Math.min(255, E[i] * 255); }
      const tex = new THREE.DataTexture(out, W, H * nf, THREE.RGBAFormat);
      tex.magFilter = tex.minFilter = THREE.LinearFilter; tex.generateMipmaps = false; tex.needsUpdate = true;
      return {
        tex, x0, z0, SX, SZ, nf, floors,
        // קריאה במעבד (האור על יוסף): {lamp, day, ao}
        sample(x, z, f = 0) {
          const i = Math.max(0, Math.min(W - 1, Math.floor((x - x0) / cx))), j = Math.max(0, Math.min(H - 1, Math.floor((z - z0) / cz))), q = (fi(f) * S + j * W + i) * 4;
          return { lamp: out[q] / 127, ao: out[q + 1] / 255, day: out[q + 2] / 127 };
        },
        dispose() { tex.dispose(); },
      };
    },
  };
  return B;
}

// ---------- החומר ----------
let BLACK = null;
const black = () => { if (!BLACK) { BLACK = new THREE.DataTexture(new Uint8Array([110, 0, 0, 0]), 1, 1, THREE.RGBAFormat); BLACK.needsUpdate = true; } return BLACK; };

// הערכים של מבנה אחד (לכל מבנה אובייקט משלו; החומר עצמו — אותה תוכנית שיידר)
export function createSurfUniforms() {
  return {
    uBk: { value: black() }, uDt: { value: detailTexture() },
    uBkR: { value: new THREE.Vector4(0, 0, 1, 1) }, uBkF: { value: new THREE.Vector4(1, 3, 0, 0) }, // (מספר הקומות, גובה התקרה, -, -)
    uBkY: { value: new Float32Array(10) },
    uInv: { value: new THREE.Matrix4() },                       // עולם → מקומי של המבנה
    uDay: { value: 1 }, uTime: { value: 0 }, uYard: { value: new THREE.Vector3(65, 0, 0) }, // עמודי תאורה בחוץ: מרווח x, קו z, עוצמה (0 — אין)
    uAmb: { value: new THREE.Color(0.55, 0.555, 0.57) },          // אור כללי מלמעלה
    uAmbG: { value: new THREE.Color(0.34, 0.315, 0.285) },         // אור חוזר מהרצפה
    uLampC: { value: new THREE.Color(1.0, 0.86, 0.66) },
    uDayC: { value: new THREE.Color(0.95, 0.97, 1.0) },
    uSkyC: { value: new THREE.Color(0.62, 0.83, 0.94) },
    uGain: { value: 1 },
  };
}
export function applyBake(u, bake, { ceil = 3 } = {}) {
  plugTexture(u.uBk, bake.tex, black());
  u.uBkR.value.set(bake.x0, bake.z0, 1 / bake.SX, 1 / bake.SZ);
  u.uBkF.value.set(bake.nf, ceil, 0, 0);
  for (let i = 0; i < 10; i++) u.uBkY.value[i] = i < bake.nf ? bake.floors[i] : 1e6;
}

const VERT_HEAD = /* glsl */`
attribute vec4 aPar;
attribute vec2 aFac;
uniform mat4 uInv;
uniform float uBkY[10];
varying vec4 vPar;
varying vec2 vFac;
varying vec3 vLoc;
varying vec3 vNl;
varying vec3 vEye;
varying vec3 vOccW;
varying vec2 vFl;
varying vec2 vSc;
`;
const VERT_BODY = /* glsl */`
vPar = aPar; vFac = aFac;
vec4 sWp = modelMatrix * vec4(transformed, 1.0);
vOccW = sWp.xyz;
vLoc = (uInv * sWp).xyz;
vNl = mat3(uInv) * (mat3(modelMatrix) * normal);
vEye = (uInv * vec4(cameraPosition, 1.0)).xyz;
float vk = floor(aPar.x + 0.5);
vSc = vk == 4.0 || vk == 14.0 ? vec2(0.5, 1.7) : vk == 5.0 || vk == 27.0 || vk == 30.0 ? vec2(0.4, 2.0) : vk == 8.0 || vk == 9.0 || vk == 25.0 || vk == 10.0 ? vec2(1.7) : vk == 24.0 ? vec2(1.1) : vec2(0.3);
vFl = vec2(0.0, uBkY[0]);
for (int i = 1; i < 10; i++) { if (vLoc.y > uBkY[i] - 0.35) vFl = vec2(float(i), uBkY[i]); }
`;
const FRAG_HEAD = /* glsl */`
uniform sampler2D uBk;
uniform sampler2D uDt;
uniform vec4 uBkR;
uniform vec4 uBkF;
uniform float uDay;
uniform vec3 uYard;
uniform float uTime;
uniform float uGain;
uniform vec3 uAmb;
uniform vec3 uAmbG;
uniform vec3 uLampC;
uniform vec3 uDayC;
uniform vec3 uSkyC;
uniform vec3 uOccWA;
uniform vec3 uOccWB;
uniform float uOccWR;
varying vec4 vPar;
varying vec2 vFac;
varying vec3 vLoc;
varying vec3 vNl;
varying vec3 vEye;
varying vec3 vOccW;
varying vec2 vFl;
varying vec2 vSc;
float sh1(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
vec4 bk(vec2 q) { vec2 t = clamp((q - uBkR.xy) * uBkR.zw, 0.004, 0.996); return textureLod(uBk, vec2(t.x, (t.y + floor(vFl.x + 0.5)) / uBkF.x), 0.0); }
// קו בין אריחים: 1 על הקו. fw — רוחב פיקסל (מטרים)
float seam(vec2 uv, vec2 s, float w, float fw) { vec2 f = fract(uv / s) * s; vec2 d = min(f, s - f); float m = min(d.x, d.y); float ww = max(w, fw); return (1.0 - smoothstep(ww * 0.4, ww, m)) * min(1.0, w / ww * 1.4); }
`;
const FRAG_BODY = /* glsl */`
float k = floor(vPar.x + 0.5);
vec3 base = diffuseColor.rgb;
vec3 N = normalize(vNl);
vec2 uv = abs(N.y) > 0.6 ? vLoc.xz : vec2(dot(vLoc.xz, normalize(vec2(-N.z, N.x) + 1e-5)), vLoc.y);
if (vPar.w > 0.5) uv = uv.yx;
float px = length(fwidth(uv)) + 1e-5;
float y = vLoc.y - vFl.y;
vec4 ta = texture2D(uDt, uv * vSc); // דגימה אחת לכל פיקסל: ענן, גרגר, סיבים, הברשה — בקנה המידה של החומר
float gl = 0.0;     // ברק (השתקפות)
float mt = 0.0;     // מתכת: ההשתקפות בצבע החומר
vec3 emis = vec3(0.0);
if (k < 0.5) { base *= 0.97 + 0.06 * ta.r; gl = 0.10; }
else if (k < 1.5) { // בטון: כתמים, גרגר, תפרים כל 4 מ'
  base *= 0.72 + 0.5 * ta.r; base *= 0.9 + 0.2 * ta.g; base *= 1.0 - 0.18 * smoothstep(0.55, 0.85, ta.a);
  base *= 1.0 - 0.4 * seam(uv, vec2(4.0), 0.012, px); gl = 0.10 * (0.4 + ta.r);
} else if (k < 2.5) { // אפוקסי מבריק: עננים עדינים, סימני צמיגים
  base *= 0.88 + 0.2 * ta.r; base *= 0.97 + 0.06 * ta.g; float w = smoothstep(0.5, 0.9, ta.b) * ta.r; base *= 1.0 - 0.25 * w; gl = 0.55 - 0.3 * w;
} else if (k < 3.5) { // טיח: גלי יד עדינים, לכלוך למטה
  base *= 0.93 + 0.1 * ta.r + 0.05 * (ta.g - 0.5); base *= 1.0 - 0.16 * exp(-y * 3.2) * (0.4 + ta.r); gl = 0.0;
} else if (k < 4.5) { // עץ (רהיטים)
  float fb = ta.b; base *= 0.7 + 0.5 * fb; base *= 0.94 + 0.12 * ta.b; gl = 0.22;
} else if (k < 5.5) { base *= 0.86 + 0.24 * ta.a; gl = 0.5; mt = 0.75; }
else if (k < 6.5) { // אריחים 30 ס"מ
  base *= 0.93 + 0.12 * sh1(floor(uv / 0.3)); base *= 0.96 + 0.08 * ta.r; base = mix(base, base * 0.62 + 0.04, seam(uv, vec2(0.3), 0.006, px)); gl = 0.42;
} else if (k < 7.5) { // לבנים
  vec2 q = uv; float r = floor(q.y / 0.075); q.x += mod(r, 2.0) * 0.12; base *= 0.72 + 0.45 * sh1(vec2(floor(q.x / 0.24), r)); base *= 0.85 + 0.3 * ta.g; base = mix(base, vec3(0.42, 0.4, 0.37), 0.8 * seam(q, vec2(0.24, 0.075), 0.01, px));
} else if (k < 8.5) { base *= 0.86 + 0.2 * ta.r + 0.14 * (ta.g - 0.5); }
else if (k < 9.5) { base *= 0.78 + 0.3 * ta.r + 0.35 * (ta.g - 0.5); }
else if (k < 10.5) { base *= 0.8 + 0.4 * ta.g; gl = 0.07; }
else if (k < 11.5) { gl = 0.8; }
else if (k < 12.5) { float v = ta.r + 0.35 * (ta.r - 0.5); base *= 0.94 + 0.1 * ta.r; base *= 1.0 - 0.3 * (1.0 - smoothstep(0.0, 0.035, abs(v - 0.52))) - 0.14 * (1.0 - smoothstep(0.0, 0.02, abs(v - 0.36))); base *= 1.0 - 0.25 * seam(uv, vec2(1.2), 0.005, px); gl = 0.6; }
else if (k < 13.5) { gl = 0.7; }
else if (k < 14.5) { // פרקט: לוחות 16 ס"מ
  float r = floor(uv.y / 0.16), s = sh1(vec2(r, 1.7)) * 1.5, c = floor((uv.x + s) / 1.5); base *= 0.78 + 0.34 * sh1(vec2(c, r)); base *= 0.74 + 0.5 * ta.b; base *= 1.0 - 0.5 * seam(vec2(uv.x + s, uv.y), vec2(1.5, 0.16), 0.004, px); gl = 0.34;
} else if (k < 15.5) { // בלוקים צבועים
  vec2 q = uv; float r = floor(q.y / 0.2); q.x += mod(r, 2.0) * 0.2; base *= 0.95 + 0.08 * sh1(vec2(floor(q.x / 0.4), r)) + 0.08 * (ta.g - 0.5); base *= 1.0 - 0.22 * seam(q, vec2(0.4, 0.2), 0.012, px); base *= 0.92 + 0.12 * ta.r; base *= 1.0 - 0.2 * exp(-y * 3.0) * (0.4 + ta.r); gl = 0.05;
} else if (k < 16.5) { float f = fract(uv.y / 0.1); float s = px > 0.05 ? 0.0 : 1.0 - smoothstep(0.02, 0.05, px); base *= mix(0.85, 0.62 + 0.5 * smoothstep(0.0, 0.35, f) * (1.0 - smoothstep(0.75, 1.0, f)), s); base *= 0.92 + 0.14 * ta.r; gl = 0.25; mt = 0.4; }
else if (k < 17.5) { base *= 0.55 + 0.8 * ta.g; }
else if (k < 18.5) { base *= 0.9 + 0.16 * ta.b; base = mix(base, base * 1.22, (1.0 - smoothstep(0.02, 0.028, abs(vFac.x - vPar.y * 0.5))) * step(0.12, vPar.y) * 0.8); }
else if (k < 19.5) { vec2 h = fract(uv / 0.05) - 0.5; float s = 1.0 - smoothstep(0.012, 0.03, px); base *= 1.0 - 0.5 * s * (1.0 - smoothstep(0.14, 0.2, length(h))); base *= 0.92 + 0.14 * ta.r; }
else if (k < 20.5) { emis = base; }
else if (k < 21.5) { // אבן ירושלמית
  float r = floor(uv.y / 0.3), len = 0.45 + 0.3 * sh1(vec2(r, 3.1)), s = sh1(vec2(r, 9.7)) * len; base *= 0.84 + 0.26 * sh1(vec2(floor((uv.x + s) / len), r)); base *= 0.8 + 0.3 * ta.r + 0.14 * ta.g; base *= 1.0 - 0.35 * seam(vec2(uv.x + s, uv.y), vec2(len, 0.3), 0.012, px);
} else if (k < 22.5) { // חזית ממול (מבעד לדלת): חלונות
  vec2 q = uv / vec2(2.6, 3.0), w = fract(q); float win = step(0.28, w.x) * step(w.x, 0.72) * step(0.3, w.y) * step(w.y, 0.78); base *= 0.85 + 0.25 * ta.r; base *= mix(0.12, 1.0, uDay); base = mix(base, vec3(0.13, 0.19, 0.24) * uDay, win); emis = vec3(1.0, 0.75, 0.42) * win * (1.0 - uDay) * step(0.5, sh1(floor(q))) * 0.8 + base * 0.75;
} else if (k < 23.5) { base *= 0.8 + 0.3 * ta.r + 0.25 * (ta.g - 0.5); vec2 yd = vec2(mod(vLoc.x + uYard.x * 0.5, uYard.x) - uYard.x * 0.5, (vLoc.z - uYard.y) * 0.62); vec3 yl = vec3(1.0, 0.8, 0.54) * uYard.z * (1.0 - uDay) / (1.0 + dot(yd, yd) * 0.0045); emis = base * 0.7 * (vec3(mix(0.12, 1.0, uDay)) + yl); base *= mix(0.12, 1.0, uDay); }
else if (k < 24.5) { // טרצו
  float c = ta.g; base *= 0.93 + 0.1 * ta.r; base *= 1.0 - 0.3 * smoothstep(0.62, 0.7, c); base *= 1.0 + 0.14 * smoothstep(0.38, 0.3, c); base *= 1.0 - 0.3 * seam(uv, vec2(1.2), 0.006, px); gl = 0.55;
} else if (k < 25.5) { base *= 0.82 + 0.3 * ta.g; gl = 0.24; }
else if (k < 26.5) { gl = 0.05; }
else if (k < 27.5) { gl = 0.95; mt = 1.0; }
else if (k < 28.5) { // גבי ספרים: רוחב וגוון לכל ספר, פס זהב
  float c = floor(uv.x / 0.045), h = sh1(vec2(c, floor(vLoc.y * 2.0))); base *= 0.55 + 0.9 * h; base = mix(base, base * vec3(1.25, 0.75, 0.6), step(0.7, h)); float f = fract(uv.x / 0.045); base *= 0.55 + 0.6 * sin(f * 3.1416); float b = vPar.z > 0.05 ? vFac.y / vPar.z : 0.5; base = mix(base, vec3(0.62, 0.45, 0.16), (step(0.72, b) * step(b, 0.78) + step(0.2, b) * step(b, 0.24)) * 0.75); gl = 0.12;
} else if (k < 29.5) { emis = mix(vec3(0.02, 0.035, 0.07), uSkyC * (0.75 + 0.35 * clamp(1.0 - vLoc.y / 40.0, 0.0, 1.0)), uDay); }
else if (k < 30.5) { gl = 0.8; mt = 1.0; base *= 0.9 + 0.2 * ta.a; }
else if (k < 31.5) { base *= 0.6 + 0.6 * ta.r + 0.3 * ta.g; base *= mix(0.12, 1.0, uDay); emis = base * 0.6; }
else if (k > 32.5 && k < 33.5) { // אבן מלוטשת: לוחות בחצי הזזה, גוון קל לכל לוח
  float r = floor(uv.y / 0.6), u = uv.x + mod(r, 2.0) * 0.6; base *= 0.95 + 0.09 * sh1(vec2(floor(u / 1.2), r)); base *= 0.95 + 0.1 * ta.r; base *= 1.0 - 0.2 * seam(vec2(u, uv.y), vec2(1.2, 0.6), 0.005, px);
} else if (k > 39.5 && k < 40.5) { // מדף מוצרים: גוון, תווית וגובה לכל אריזה; ביניהן — צל המדף
  float w = max(vPar.w, 0.05), c = floor(uv.x / w), r = floor(vLoc.y * 3.0), h = sh1(vec2(c, r)), h2 = sh1(vec2(floor(c / 3.0), r + 7.0)), f = fract(uv.x / w), v = vPar.z > 0.05 && abs(N.y) < 0.6 ? vFac.y / vPar.z : 0.5, near = 1.0 - smoothstep(0.35, 0.9, px / w);
  base = mix(base, base.brg, step(0.62, h2)); base = mix(base, vec3(0.62, 0.58, 0.5), step(0.82, h2)); base *= 0.75 + 0.5 * h;
  float lab = step(0.16, f) * step(f, 0.84) * step(0.3, v) * step(v, 0.62); base = mix(base, mix(vec3(0.7, 0.67, 0.6), base.gbr * 0.6, step(0.5, h)), lab * 0.75 * near);
  base *= mix(0.85, 0.55 + 0.6 * sin(f * 3.1416), near); base *= mix(1.0, 0.12, max(step(0.78 + 0.24 * h, v), 1.0 - step(0.05, f)) * near); gl = 0.2;
}
else if (k > 40.5) { // מוצרים: לכל תא על המדף צללית, צבע ותווית; סביבם — גב המדף
  float ty = floor(vPar.w + 0.001), w = max(vPar.w - ty, 0.05); vec2 ug = uv.yx; float c = floor(ug.x / w), r = floor(vLoc.y * 3.0), f = fract(ug.x / w) - 0.5, hh = max(vPar.z, 0.06), v = abs(N.y) < 0.6 ? vFac.y / hh : 0.4, h = sh1(vec2(c, r)), h2 = sh1(vec2(c * 1.7 + 3.0, r + 7.0));
  float aa = clamp(px / w, 0.02, 0.5), a = abs(f), y1 = v * hh / w, hw = 0.4, top = 0.55 + 0.35 * h, lab = 0.0, cap = 0.0; vec3 g0 = base;
  g0 = mix(g0, g0.brg, step(0.6, h2)); g0 = mix(g0, g0.gbr, step(0.8, h)); g0 = mix(g0, vec3(0.55, 0.5, 0.4), step(0.86, h2)) * (0.8 + 0.5 * h);
  if (ty < 1.5) { hw = v < top * 0.62 ? 0.36 : v < top * 0.7 ? 0.36 - (v - top * 0.62) / (top * 0.08) * 0.22 : 0.13; cap = step(top * 0.86, v); lab = step(0.12, v) * step(v, top * 0.42); }
  else if (ty < 2.5) { top = 0.92; if (h2 < 0.36) { vec2 b = vec2(f, y1 - 0.34); hw = 0.0; float d = min(length(b) - 0.32, min(length(vec2(a - 0.0, y1 - 0.82)) - 0.22, length(vec2(a - 0.2, y1 - 1.0)) - 0.09)); hw = d < 0.0 ? 1.0 : 0.0; g0 = vec3(0.36, 0.2, 0.09) * (0.8 + 0.5 * h); lab = 1.0 - smoothstep(0.12, 0.17, length(vec2(f, y1 - 0.32))); } else if (h2 < 0.6) { hw = length(vec2(f, y1 - 0.42)) < 0.42 ? 1.0 : 0.0; lab = step(abs(y1 - 0.42 + f * 0.5), 0.1); } else { top = 0.85; hw = 0.45; lab = step(a, 0.3) * step(0.22, v) * step(v, 0.66); } }
  else if (ty < 3.5) { hw = 0.45; top = 0.7 + 0.25 * h; lab = step(a, 0.26) * step(0.3, v) * step(v, 0.58); cap = step(v, 0.12); }
  else if (ty < 4.5) { if (h2 < 0.55) { hw = 0.44; top = 0.5 + 0.4 * h; lab = step(0.34 * top, v) * step(v, 0.66 * top); } else { hw = v < top * 0.7 ? 0.32 : 0.2; cap = step(top * 0.72, v); lab = step(0.14, v) * step(v, top * 0.5); } }
  else if (ty < 5.5) { if (h2 < 0.4) { top = 0.42; hw = a > 0.3 && f > 0.0 ? (abs(v - 0.22) < 0.11 ? 0.42 : 0.3) : 0.3; lab = step(abs(v - 0.2), 0.05); } else if (h2 < 0.7) { top = 0.86; float q = v / top; hw = 0.16 + 0.2 * sin(q * 4.2 + 0.4); } else { hw = length(vec2(f, y1 - 0.55)) < 0.33 ? 1.0 : (y1 < 0.24 ? 0.24 : 0.0); g0 = mix(g0, vec3(0.2, 0.42, 0.6), step(0.24, y1)); lab = step(0.24, y1) * step(0.55, sh1(floor(vec2(f, y1) * 9.0) + c)) * 0.6; } }
  else { top = 0.4 + 0.2 * h; hw = 0.46 * sqrt(max(0.0, 1.0 - pow(v / top, 2.0))); g0 = vec3(0.52, 0.27, 0.1) * (0.75 + 0.5 * h2); lab = step(0.5, fract(f * 7.0 + v * 3.0)) * 0.25; }
  float ins = (1.0 - smoothstep(hw - aa * 0.4, hw + aa * 0.4, a)) * step(v, top), rd = 0.55 + 0.55 * sqrt(max(0.0, 1.0 - pow(min(a / max(hw, 0.05), 1.0), 2.0)));
  g0 = mix(g0, vec3(0.72, 0.68, 0.58), clamp(lab, 0.0, 1.0) * 0.85); g0 = mix(g0, vec3(0.5, 0.36, 0.12), cap); vec3 bk0 = vec3(0.2, 0.15, 0.1) * (0.45 + 0.7 * v);
  float near = 1.0 - smoothstep(0.28, 0.6, px / w); base = mix(mix(bk0, g0, 0.55), mix(bk0, g0 * rd, ins), near); if (N.y > 0.6) base = bk0; gl = 0.12;
}
else { gl = 1.0; mt = 1.0; }

// ---- הצללה ----
float ao = 1.0;
vec2 q = vLoc.xz + N.xz * 0.2;
vec4 b = bk(q);
float up = N.y;
ao *= 1.0 - b.g * (up > 0.5 ? exp(-max(y, 0.0) * 4.2) : up < -0.5 ? 0.25 : exp(-max(y, 0.0) * 1.7) * 0.85);
float ed = 0.0;
if (vPar.y < -0.01) { // משטח של חדר: פינות
  vec2 d = min(vFac, -vPar.yz - vFac);
  ao *= 1.0 - 0.34 * exp(-max(d.x, 0.0) * 2.4); ao *= 1.0 - 0.34 * exp(-max(d.y, 0.0) * 2.6);
} else if (vPar.y > 0.01) { // פאה של חפץ: שפה מעוגלת
  vec2 d = min(vFac, vPar.yz - vFac); float w = clamp(min(vPar.y, vPar.z) * 0.09, 0.004, 0.022), ww = max(w, px * 0.9);
  ed = (1.0 - smoothstep(ww * 0.45, ww, min(d.x, d.y))) * min(1.0, w / ww * 1.5);
  if (up < 0.5) ao *= 1.0 - 0.14 * exp(-max(vFac.y, 0.0) * 5.0);
}
if (up < -0.5) ao *= 0.9;
// אור: כללי (מלמעלה/מהרצפה), מנורות, יום
float hc = clamp(y / uBkF.y, 0.0, 1.2);
float lampK = up > 0.5 ? 1.0 : up < -0.5 ? 0.32 : 0.62 + 0.5 * smoothstep(0.1, 0.7, hc) * (1.0 - smoothstep(0.85, 1.1, hc));
float dayK = up > 0.5 ? exp(-max(y, 0.0) * 0.35) : up < -0.5 ? 0.35 : 0.75 * exp(-max(y, 0.0) * 0.22);
float key = 0.86 + 0.14 * dot(N, vec3(0.45, 0.55, -0.7));
vec3 E = mix(uAmbG, uAmb, 0.5 + 0.5 * up) * (0.72 + 0.28 * uDay) * key;
E += uLampC * b.r * 2.5 * lampK * key;
E += uDayC * b.b * 3.6 * dayK * uDay;
vec3 c = base * E * ao;
c *= 1.0 + 0.5 * ed * (0.35 + max(up, 0.0));
c += ed * 0.02 * E;
// ---- השתקפות: התקרה והמנורות (קרן מוחזרת → נקודה על התקרה → צורת המנורות במפה) ----
if (k > 32.5 && k < 33.5) { // רצפה מלוטשת: הקרן המוחזרת עד התקרה, או עד קיר החלונות
  vec3 V = normalize(vEye - vLoc), R = reflect(-V, N);
  float fr = 1.0 - clamp(dot(N, V), 0.0, 1.0); fr *= fr; fr *= fr;
  float tc = (uBkF.y - y) / max(R.y, 0.02);
  vec4 hb = bk(vLoc.xz + R.xz * tc);
  float lr = hb.a * (1.0 - smoothstep(18.0, 60.0, tc));
  vec3 env = uAmb * (0.5 + 0.9 * hb.r) * (0.75 + 0.35 * uDay);
  if (uBkF.z > 0.0) {
    float so = step(0.0, R.z), tw = (so * uBkF.z - vLoc.z) / (abs(R.z) > 1e-4 ? R.z : 1e-4);
    if (tw > 0.0 && tw < tc) { // שורת החלונות: מוטות כל 3 מ' ושתי קורות רוחב; הקצוות מתרככים עם המרחק
      vec2 h = vec2(vLoc.x + R.x * tw, y + R.y * tw); float air = step(24.5, vLoc.z), sf = 0.08 + tw * 0.014;
      float on = mix(1.0 - air, max(air, step(abs(vLoc.x + R.x * tw * 0.4), 20.0)), so);
      float mb = 1.5 - abs(fract((h.x + mix(150.0, 207.5, so)) / 3.0) - 0.5) * 3.0, hb2 = min(abs(h.y - mix(4.2, 5.2, so)), abs(h.y - mix(8.2, 10.4, so)));
      float bar = 1.0 - smoothstep(0.06, 0.06 + sf, min(mb, hb2)); lr = 0.0;
      on *= 1.0 - smoothstep(-0.4, 0.4, h.y - mix(12.0, 15.4, so));
      env = mix(uAmbG * vec3(0.95, 0.85, 0.7), mix(mix(vec3(0.04, 0.06, 0.1), uSkyC * 1.1, uDay), uAmbG * 0.45, bar * 0.8), on);
    }
  }
  c = mix(c, env, clamp(0.05 + 0.62 * fr, 0.0, 1.0) * (0.55 + 0.45 * ao));
  c += uLampC * lr * (0.07 + 0.5 * fr);
} else if (gl > 0.16) {
  vec3 V = normalize(vEye - vLoc);
  vec3 R = reflect(-V, N);
  float fr = 1.0 - clamp(dot(N, V), 0.0, 1.0); fr *= fr; fr *= fr;
  float F = mt > 0.0 ? mix(0.5, 1.0, fr) : 0.05 + 0.75 * fr;
  vec3 env; float lr = 0.0;
  if (R.y > 0.02) {
    float th = (uBkF.y - y) / R.y; vec2 hit = vLoc.xz + R.xz * min(th, 14.0);
    vec4 hb = bk(hit);
    lr = hb.a * (1.0 - smoothstep(9.0, 14.0, th)); // מעבר ל-14 מ' הפגיעה מקורבת — בלי השתקפות מנורות (אחרת פסים מעוקלים)
    env = uAmb * (0.55 + 0.5 * hb.r * 2.0) * (0.8 + 0.4 * uDay) + uDayC * hb.b * 0.4 * uDay;
    env = mix(uAmb * 0.75, env, smoothstep(0.02, 0.3, R.y));
  } else env = uAmbG * 0.8;
  vec3 tint = mix(vec3(1.0), base * 1.7 + 0.04, mt);
  c = mix(c, env * tint, clamp(F * gl, 0.0, 1.0) * (0.6 + 0.4 * ao));
  c += uLampC * tint * lr * gl * (mt > 0.0 ? 0.9 : 0.22 + 1.1 * fr);
}
if (k > 19.5 && k < 20.5) c = emis * 1.15; else if (k > 28.5 && k < 29.5) c = emis; else c += emis;
diffuseColor.rgb = c * uGain;
`;

export function createSurfMaterial(uniforms, { side = THREE.FrontSide } = {}) {
  const mat = new THREE.MeshBasicMaterial({ vertexColors: true, side });
  mat.fog = false;
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, uniforms, OCC_W_UNIFORMS);
    sh.vertexShader = VERT_HEAD + sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n' + VERT_BODY);
    sh.fragmentShader = FRAG_HEAD + sh.fragmentShader
      .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\n' + occBody('vOccW', 'uOccWA', 'uOccWB', 'uOccWR'))
      .replace('#include <color_fragment>', '#include <color_fragment>\n' + FRAG_BODY);
  };
  mat.customProgramCacheKey = () => 'tc3d-surf-1' + OCC_KEY;
  return mat;
}

// ---------- מאפייני הפאות של קופסה ----------
// ממלא aPar/aFac לקודקודים start..end של בונה (Geo של העיר: p, n, f, q) — קופסה שמרכזה (x, y0..y0+h, z), מידות w×d, סיבוב yaw
export function markBox(G, start, x, y0, z, w, d, h, yaw, kind) {
  const c = Math.cos(yaw || 0), s = Math.sin(yaw || 0), p = G.p, n = G.n, f = G.f, q = G.q;
  for (let i = start; i < G.count; i++) {
    const dx = p[i * 3] - x, dz = p[i * 3 + 2] - z, lx = dx * c - dz * s + w / 2, lz = dx * s + dz * c + d / 2, ly = p[i * 3 + 1] - y0;
    const nx = n[i * 3], ny = n[i * 3 + 1], nz = n[i * 3 + 2];
    let U, su, vv = ly, sv = h;
    if (Math.abs(ny) > 0.6) { U = lx; su = w; vv = lz; sv = d; } else if (Math.abs(nx * c - nz * s) > 0.7) { U = lz; su = d; } else { U = lx; su = w; }
    f[i * 2] = U; f[i * 2 + 1] = vv;
    q[i * 4] = kind; q[i * 4 + 1] = Math.max(0.011, su); q[i * 4 + 2] = Math.max(0.011, sv);
    // כיוון הסיבים: לאורך הצלע הארוכה (למעלה, u הוא x ו-v הוא z בעולם — בסיבוב של 90° מתחלפים)
    q[i * 4 + 3] = Math.abs(ny) > 0.6 ? ((Math.abs(c) > 0.7 ? d > w : w > d) ? 1 : 0) : h > su ? 1 : 0;
  }
}
export function markKind(G, start, kind) { for (let i = start; i < G.count; i++) { G.q[i * 4] = kind; G.q[i * 4 + 1] = 0; G.q[i * 4 + 2] = 0; G.q[i * 4 + 3] = 0; } }

// סדר ציור בתוך הרשת: חפצים קודם, משטחים גדולים (רצפה, קירות, תקרה) בסוף — פחות פיקסלים שמחושבים פעמיים. מחזיר BufferGeometry
// ריבוע הצלע הארוכה של משולש (כמו ב-city/geo.js; כאן בלי ייבוא — הקובץ הזה בקובץ בנייה משלו, בלי תלות בעיר)
function triMaxEdge2(src, i) {
  const P = src.p, a = i * 3, x0 = P[a], y0 = P[a + 1], z0 = P[a + 2], x1 = P[a + 3], y1 = P[a + 4], z1 = P[a + 5], x2 = P[a + 6], y2 = P[a + 7], z2 = P[a + 8];
  const A = (x1 - x0) ** 2 + (y1 - y0) ** 2 + (z1 - z0) ** 2, B = (x2 - x1) ** 2 + (y2 - y1) ** 2 + (z2 - z1) ** 2, C = (x0 - x2) ** 2 + (y0 - y2) ** 2 + (z0 - z2) ** 2;
  return A > B ? (A > C ? A : C) : B > C ? B : C;
}
export function buildSorted(G, big = 2.6) { const it = buildSortedSteps(G, big); let r; do r = it.next(); while (!r.done); return r.value; }
// אותו דבר בצעדים (core/interior_loader.js): כל מאפיין — צעד
export function* buildSortedSteps(G, big = 2.6) {
  const n = G.count, b2 = big * big, tag = new Uint8Array(n / 3); let nb = 0;
  for (let i = 0, t = 0; i < n; i += 3, t++) if (triMaxEdge2(G, i) > b2) { tag[t] = 1; nb++; }
  yield;
  const b = n - nb * 3;
  const pick = (src, k) => { const o = new Float32Array(n * k), w = k * 3; let x = 0, y = b * k; for (let t = 0, i = 0; t < n / 3; t++) { if (tag[t]) for (let e = 0; e < w; e++) o[y++] = src[i++]; else for (let e = 0; e < w; e++) o[x++] = src[i++]; } return o; };
  for (const [a, k] of [['p', 3], ['n', 3], ['c', 3], ['f', 2], ['q', 4]]) { G[a] = pick(G[a], k); yield; }
  G.cap = n;
  return yield* G.buildSteps();
}

// ---------- סימון עדין לפעולות (F): טבעת זהב דקה על הרצפה, שנושמת לאט ומתבהרת כשקרובים ----------
export function createActionMarks(actions, { layer = 0, y = 0.02 } = {}) {
  const list = actions.filter((a) => !a.exit && a.mark !== false);
  if (!list.length) return null;
  const g = new THREE.RingGeometry(0.3, 0.36, 28); g.rotateX(-Math.PI / 2);
  const m = new THREE.MeshBasicMaterial({ color: 0xffc64a, transparent: true, opacity: 0.4, depthWrite: false, toneMapped: false, fog: false });
  const mesh = new THREE.InstancedMesh(g, m, list.length);
  mesh.name = 'interior-action-marks'; mesh.renderOrder = 2; mesh.frustumCulled = false; mesh.castShadow = false; mesh.userData.shadow = false; mesh.userData.tcShadowSet = true;
  const M4 = new THREE.Matrix4(), S = new THREE.Vector3(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), C = new THREE.Color();
  if (layer) mesh.layers.set(layer);
  let near = -2;
  const set = (id) => { if (id === near) return; near = id; list.forEach((a, i) => { const on = i === id; mesh.setColorAt(i, C.setRGB(on ? 1.5 : 0.8, on ? 1.15 : 0.62, on ? 0.45 : 0.26)); }); mesh.instanceColor.needsUpdate = true; };
  list.forEach((a, i) => { P.set(a.x, (Number.isFinite(a.y) ? a.y : 0) + y, a.z); S.setScalar(1); mesh.setMatrixAt(i, M4.compose(P, Q, S)); });
  m.color.set(0xffffff); set(-1);
  return { mesh, update(t, nearest) { m.opacity = 0.34 + 0.16 * Math.sin(t * 2.2); set(nearest ? list.indexOf(nearest) : -1); }, dispose() { g.dispose(); m.dispose(); mesh.dispose(); } };
}

// ---------- יוסף בלילה, במקום שמצויר בשכבה של העיר (הבתים, מגדל הרקיע) ----------
// החומר שלו (player/onepass.js) מקבל שם רק את אור השמיים — כחול וכהה. מגבירים את המילוי החם ומחלישים את החזר השמיים. nf — לילה 0..1
let HM = null, hmT = 0, HW = null;
export function lightHero(scene, nf) {
  if (!scene) return;
  if (!(HM && HM.parent && HM.material && HM.material.name === 'yosef-onepass') && ++hmT % 6 === 1) { HM = null; scene.traverse((o) => { if (!HM && o.isMesh && o.material && o.material.name === 'yosef-onepass') HM = o; }); } // חיפוש נדיר
  const m = HM && HM.parent ? HM.material : null, f = m && m.userData.fill;
  if (!f) return;
  if (!HW || HW.m !== m) HW = { m, fill: f.value, env: m.envMapIntensity };
  f.value = HW.fill + 0.3 * nf; m.envMapIntensity = HW.env * (1 - 0.75 * nf);
}
export function heroBack() { if (HW) { HW.m.userData.fill.value = HW.fill; HW.m.envMapIntensity = HW.env; HW = null; } } // ביציאה — כמו שהיה
