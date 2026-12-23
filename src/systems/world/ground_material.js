// חומר הקרקע — MeshLambertMaterial עם שיידר פרוצדורלי (בלי קובצי תמונה):
// דשא / דשא יבש / חורש (מקי) / אדמה / שדות / סלע לפי שיפוע / חול בחוף / קרקעית הים והנהר / ריצוף ואספלט,
// לפי הגובה, השיפוע, והמסכות של world.json (areas, רובעים, כבישים — masks.js). רעש בשיידר לגיוון בכל קנה מידה,
// ובליטות עדינות (נורמלים מרעש) שנראות בשמש נמוכה. הצבעים — מתנ"ך העיצוב (PLAN.md 15.1).
import * as THREE from 'three';
import { NA, NB, NC, RURAL } from './masks.js';

const C = (hex) => new THREE.Color(hex);

export const GROUND_COLORS = {
  grass: '#8AA452', grassDeep: '#5F7C40', grassCool: '#678A4C', dry: '#D3BA76', dryDeep: '#A48A50', olive: '#8A8E4C',
  maquis: '#46603A', dirt: '#97795A', dirtRed: '#9C7050', clover: '#557845',
  rock: '#CFC3AA', rockDark: '#8E8371', gravel: '#B3A78F', sand: '#EFD8A4', sandWet: '#A98F63', floorSea: '#C9B68C',
  floorDeep: '#5F7570', seagrass: '#4A5A3A', mud: '#6A6146', stone: '#D9C7A3', asphalt: '#3A3D41',
  lawn: '#729A4A', lawn2: '#93B45C',
  wheat: '#DDB65E', crop: '#6B9446', plough: '#94704F', stubble: '#D2B87C', line: '#EDEDE6',
};

// ---------- חלוקת השדות ----------
// מקור אמת אחד לחלוקה: אותם מספרים בשיידר (בלוק "שדות") וב-fieldAt שלמטה. לא לשנות אחד בלי השני —
// הצמחים התלת־ממדיים של השדות מוצבים לפי fieldAt.
const F_ANG = 0.31, F_SX = 150, F_SZ = 95;
const F_SIN = Math.sin(F_ANG), F_COS = Math.cos(F_ANG);
const fr32 = Math.fround;
const fract32 = (v) => fr32(v - Math.floor(v));
// tcHash של השיידר, באותו דיוק (float32) ובאותו סדר פעולות
function hash32(px, py) {
  const m = (v) => fr32(v - 509 * Math.floor(v / 509));
  const x = m(px), y = m(py), K = fr32(0.1031), A = fr32(33.33);
  let q0 = fract32(fr32(x * K)), q1 = fract32(fr32(y * K)), q2 = q0;
  const d = fr32(fr32(fr32(q0 * fr32(q1 + A)) + fr32(q1 * fr32(q2 + A))) + fr32(q2 * fr32(q0 + A)));
  q0 = fr32(q0 + d); q1 = fr32(q1 + d); q2 = fr32(q2 + d);
  return fract32(fr32(fr32(q0 + q1) * q2));
}
/**
 * החלקה שבנקודה (מטרים, צירי העולם). פונקציה טהורה, בלי תלות בטעינה.
 * cx,cz — מספר החלקה; hs — ה-hash שלה (0..1); kind — 'wheat' | 'crop' | 'plough' | 'stubble' | 'orchard';
 * fx,fz — המיקום בתוך החלקה (0..1, כפול 150 / 95 מ'); edge — המרחק מגבול החלקה במטרים;
 * angle — כיוון השורות בעולם: atan2(dz, dx) של הקו שלאורכו השורה נמשכת.
 * שדה מצויר רק איפה שיש "שדות" במסכה (masks.texB ערוץ 1), במדרון מתון ורחוק משולי כביש (texB ערוץ 3).
 */
export function fieldAt(x, z) {
  const px = F_COS * x - F_SIN * z, pz = F_SIN * x + F_COS * z;
  const cx = Math.floor(px / F_SX), cz = Math.floor(pz / F_SZ);
  const fx = px / F_SX - cx, fz = pz / F_SZ - cz;
  const hs = hash32(cx + 7, cz + 7);
  const kind = hs < 0.28 ? 'wheat' : hs < 0.52 ? 'crop' : hs < 0.72 ? 'plough' : hs < 0.9 ? 'stubble' : 'orchard';
  const edge = Math.min(Math.min(fx, 1 - fx) * F_SX, Math.min(fz, 1 - fz) * F_SZ);
  // hs > 0.5: השורות חוזרות לאורך ציר x של החלקה, כלומר נמשכות לאורך ציר z שלה; אחרת — להפך
  const angle = hs > 0.5 ? Math.atan2(F_COS, F_SIN) : Math.atan2(-F_SIN, F_COS);
  return { cx, cz, hs, kind, fx, fz, edge, angle };
}

function dataTex(data, N) {
  const t = new THREE.DataTexture(data, N, N, THREE.RGBAFormat, THREE.UnsignedByteType);
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapNearestFilter; // דגימה ביליניארית אחת (לא טרילינארית) — חצי מהעלות
  t.generateMipmaps = true;
  t.anisotropy = 1; // המסכות חלקות; סינון אניזוטרופי יקר (במיוחד בלי GPU)
  t.colorSpace = THREE.NoColorSpace;
  t.needsUpdate = true;
  return t;
}

// ---------- הטקסטורות שנוצרות בקוד (512², מחזוריות, עם מיפמפים) ----------
// tNoise — "גוונים": 4 רעשים רב־אוקטביים (6 אוקטבות: מ-1/8 מהאריח עד טקסל). נדגמת בשלושה קני מידה: 2400 מ' (בשיידר
//   הקודקודים), 420 מ' ו-61 מ' (בפיקסל) — רצף שלם של פרטים מ-300 מ' ועד רבע מטר, ולא רק כתמים חלקים.
//   R, G — כתמים; B — כתמים עגולים (שיחים, טרשים, גושי עשב); A — רכסים דקים (סדקים, ערוצים, שבילי עפר).
// tDetail — הפרט הקרוב (אריח של 4.2 מ', 0.8 ס"מ לטקסל), בכל ערוץ גובה: R — גבעולי דשא, G — חול ואדמה מגורענים,
//   B — חצץ ואבנים, A — עלים רחבים (ירק, תלתן, חורש).
// tBumpN — הנגזרות של R (ב-RG) ושל B (ב-BA), לנורמלים של medium/high.
// כל הערוצים מנורמלים לממוצע 0.5: במיפמפים הרחוקים הפרט דועך לבד לגוון הממוצע, בלי שינוי צבע ובלי הבהוב.
const NT = 512;
function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
// מוסיף ל-out אוקטבה אחת של value noise חלק ומחזורי
function addNoise(out, seed, cells, amp) {
  const rnd = rng(seed), g = new Float32Array(cells * cells);
  for (let i = 0; i < g.length; i++) g[i] = rnd() - 0.5;
  const st = NT / cells, X0 = new Int32Array(NT), X1 = new Int32Array(NT), F = new Float32Array(NT);
  for (let i = 0; i < NT; i++) { const x = i / st, x0 = Math.floor(x), f = x - x0; X0[i] = x0; X1[i] = (x0 + 1) % cells; F[i] = f * f * (3 - 2 * f); }
  for (let j = 0; j < NT; j++) {
    const r0 = X0[j] * cells, r1 = X1[j] * cells, fy = F[j], o = j * NT;
    for (let i = 0; i < NT; i++) {
      const a = X0[i], b = X1[i], fx = F[i];
      const u = g[r0 + a] + (g[r0 + b] - g[r0 + a]) * fx, v = g[r1 + a] + (g[r1 + b] - g[r1 + a]) * fx;
      out[o + i] += (u + (v - u) * fy) * amp;
    }
  }
  return out;
}
function fbmField(seed, cells, gain) {
  const out = new Float32Array(NT * NT);
  let amp = 1;
  for (let c = cells, k = 0; c <= NT / 2; c *= 2, k++) { addNoise(out, seed + k * 131, c, amp); amp *= gain; }
  return out;
}
// תאים (Worley): קורא fn(k, מרחק לקרוב 0.., מרחק לשני, מספר התא) לכל טקסל
function cells(seed, n, fn) {
  const rnd = rng(seed), px = new Float32Array(n * n), py = new Float32Array(n * n), st = n / NT;
  for (let i = 0; i < n * n; i++) { px[i] = 0.03 + rnd() * 0.94; py[i] = 0.03 + rnd() * 0.94; }
  for (let j = 0; j < NT; j++) for (let i = 0; i < NT; i++) {
    const x = i * st, y = j * st, xi = Math.floor(x), yi = Math.floor(y);
    let d1 = 9, d2 = 9, id = 0;
    for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) {
      const q = ((yi + b + n) % n) * n + ((xi + a + n) % n);
      const dx = xi + a + px[q] - x, dy = yi + b + py[q] - y, d = dx * dx + dy * dy;
      if (d < d1) { d2 = d1; d1 = d; id = q; } else if (d < d2) d2 = d;
    }
    fn(j * NT + i, Math.sqrt(d1), Math.sqrt(d2), id);
  }
}
// ממוצע 0.5 וסטיית תקן sd
function norm(f, sd) {
  let m = 0, v = 0;
  for (let i = 0; i < f.length; i++) m += f[i];
  m /= f.length;
  for (let i = 0; i < f.length; i++) v += (f[i] - m) * (f[i] - m);
  const k = sd / Math.sqrt(v / f.length || 1);
  for (let i = 0; i < f.length; i++) f[i] = Math.min(1, Math.max(0, 0.5 + (f[i] - m) * k));
  return f;
}
const W = NT - 1;
function grassField() {
  const f = new Float32Array(NT * NT), dir = fbmField(31, 8, 0.5), rnd = rng(77);
  // גבעולים זה על זה: כהה בשורש, בהיר בקצה; הכיוון משתנה בגושים
  for (let n = 0; n < 15000; n++) {
    let x = rnd() * NT, y = rnd() * NT;
    let a = dir[(y | 0) * NT + (x | 0)] * 9 + (rnd() - 0.5) * 2.4;
    const L = 9 + rnd() * 15, top = 0.45 + rnd() * 0.55 * (0.4 + 0.6 * (n / 15000)), bend = (rnd() - 0.5) * 0.09;
    for (let s = 0; s < L; s++) {
      const t = s / L, v = top * (0.25 + 0.75 * t), i = x | 0, j = y | 0;
      f[(j & W) * NT + (i & W)] = v;
      if (t < 0.7) f[(j & W) * NT + ((i + 1) & W)] = v * 0.86;
      if (t < 0.45) f[((j + 1) & W) * NT + (i & W)] = v * 0.72;
      x += Math.cos(a); y += Math.sin(a); a += bend;
    }
  }
  return norm(f, 0.21);
}
function soilField() {
  const f = fbmField(501, 32, 0.8), rnd = rng(55);
  for (let i = 0; i < f.length; i++) f[i] += (rnd() - 0.5) * 0.55;
  // חלוקים וצדפים: גבשושית בהירה עם צל קטן לצידה
  for (let n = 0; n < 420; n++) {
    const cx = (rnd() * NT) | 0, cy = (rnd() * NT) | 0, r = 1.5 + rnd() * rnd() * 5, e = 0.7 + rnd() * 0.5, hi = 0.5 + rnd() * 0.7;
    const R = Math.ceil(r) + 2;
    for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) {
      const d = Math.hypot(i * e, j) / r, k = ((cy + j) & W) * NT + ((cx + i) & W);
      if (d < 1) f[k] = hi * (1 - d * d * 0.6); else if (d < 1.5 && i + j > 0) f[k] -= 0.55 * (1.5 - d) * 2;
    }
  }
  return norm(f, 0.17);
}
function stoneField() {
  const f = new Float32Array(NT * NT), t1 = rng(9), tone = new Float32Array(64 * 64), t2 = new Float32Array(20 * 20);
  for (let i = 0; i < tone.length; i++) tone[i] = t1();
  for (let i = 0; i < t2.length; i++) t2[i] = t1();
  cells(811, 60, (k, a, b, id) => { f[k] = Math.min(1, (b - a) * 3) * (0.35 + 0.5 * tone[id]) * (1 - a * 0.45); });
  // אבנים גדולות יותר, רק בחלק מהתאים
  cells(823, 20, (k, a, b, id) => { const v = t2[id]; if (v > 0.55) { const e = Math.min(1, (b - a) * 3.4), d = 1 - a * 1.35; if (d > 0.35) f[k] = e * (0.55 + 0.6 * (v - 0.55)) * (0.55 + d * 0.65); else if (d > 0.2) f[k] *= 0.45; } });
  addNoise(f, 65, 128, 0.16); addNoise(f, 66, 256, 0.14);
  return norm(f, 0.21);
}
function leafField() {
  const f = new Float32Array(NT * NT), rnd = rng(1234);
  for (let n = 0; n < 5200; n++) {
    const cx = rnd() * NT, cy = rnd() * NT, a = rnd() * 6.283, ca = Math.cos(a), sa = Math.sin(a);
    const r = 4.5 + rnd() * 7, w = 0.42 + rnd() * 0.25, top = 0.35 + rnd() * 0.65;
    const R = Math.ceil(r);
    for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) {
      const u = (i * ca + j * sa) / r, v = (j * ca - i * sa) / (r * w), d = u * u + v * v;
      if (d < 1) f[(((cy | 0) + j) & W) * NT + (((cx | 0) + i) & W)] = top * (0.45 + 0.4 * (u * 0.5 + 0.5) + 0.25 * Math.min(1, Math.abs(v) * 2)) * (d > 0.72 ? 0.7 : 1);
    }
  }
  return norm(f, 0.2);
}
// הפיקסלים בלבד — חישוב טהור: רץ ב-Worker מתחילת הטעינה (core/prebuild.js, ‏'world.ground')
export function groundPixels() {
  const n = NT * NT, d = new Uint8Array(n * 4), e = new Uint8Array(n * 4), b = new Uint8Array(n * 4);
  const blobs = fbmField(907, 16, 0.6);
  cells(919, 30, (k, a) => { blobs[k] = blobs[k] * 0.55 + Math.max(0, 0.75 - a); });
  const ridge = fbmField(1409, 6, 0.55);
  for (let i = 0; i < n; i++) ridge[i] = 0.5 - Math.sqrt(Math.abs(ridge[i])); // 1 על קו האפס — רכסים דקים
  const put = (arr, c, f) => { for (let i = 0; i < n; i++) arr[i * 4 + c] = Math.round(255 * f[i]); };
  put(d, 0, norm(fbmField(101, 8, 0.6), 0.19)); put(d, 1, norm(fbmField(211, 6, 0.62), 0.19));
  put(d, 2, norm(blobs, 0.19)); put(d, 3, norm(ridge, 0.19));
  const gr = grassField(), st = stoneField();
  put(e, 0, gr); put(e, 1, soilField()); put(e, 2, st); put(e, 3, leafField());
  const der = (f, c) => {
    for (let j = 0; j < NT; j++) for (let i = 0; i < NT; i++) {
      const k = j * NT + i;
      b[k * 4 + c] = 127.5 + 255 * 0.5 * (f[j * NT + ((i + 1) & W)] - f[j * NT + ((i - 1) & W)]);
      b[k * 4 + c + 1] = 127.5 + 255 * 0.5 * (f[((j + 1) & W) * NT + i] - f[((j - 1) & W) * NT + i]);
    }
  };
  der(gr, 0); der(st, 2);
  return { d, e, b };
}
function buildTextures({ d, e, b }) {
  const mk = (data) => {
    const t = new THREE.DataTexture(data, NT, NT, THREE.RGBAFormat, THREE.UnsignedByteType);
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapNearestFilter;
    t.generateMipmaps = true; t.colorSpace = THREE.NoColorSpace; t.needsUpdate = true;
    return t;
  };
  return { noise: mk(d), detail: mk(e), bump: mk(b) };
}

const NOISE_GLSL = /* glsl */ `
float tcHash(vec2 p) { p = mod(p, 509.0); vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
uniform sampler2D tNoise; uniform sampler2D tDetail; uniform sampler2D tBumpN;
// מעבר לפי גובה הפרט: w — כמה מהשכבה (0..1), k — הגובה (0..1, ממוצע 0.5). 0 ו-1 נשארים מלאים
float tcHB(float w, float k) { return smoothstep(0.34, 0.66, w + (k - 0.5) * 0.68); }
`;

// px — groundPixels() שכבר חושב, או null: מחושב כאן
export function createGroundMaterial(masks, px = null) {
  const texA = masks ? dataTex(masks.texA, NA) : null;
  const texB = masks ? dataTex(masks.texB, NB) : null;
  const texC = masks ? dataTex(masks.texC, NC) : null;
  const nt = buildTextures(px || groundPixels());
  let rw = new THREE.Vector4(-1, -1, -1, -1);
  if (masks && masks.runway) {
    let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
    for (const [x, z] of masks.runway) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
    rw = new THREE.Vector4(x0, z0, x1, z1);
  }
  const uniforms = {
    tMaskA: { value: texA }, tMaskB: { value: texB }, tMaskC: { value: texC },
    uHasMask: { value: masks ? 1 : 0 },
    tNoise: { value: nt.noise }, tDetail: { value: nt.detail }, tBumpN: { value: nt.bump },
    uRunway: { value: rw },
    uField: { value: new THREE.Vector4(...((masks && masks.field) || [1e9, 1e9, 1e9, 1e9])) }, // שדה התעופה: מדשאה מכוסחת בפסים לאורך המסלול
    // מחוץ למלבן הזה ערוץ r של tMaskA הוא צל העצים ולא חול (masks.sandBox, addTreeShade)
    uSandBox: { value: new THREE.Vector4(...((masks && masks.sandBox) || [-1e9, -1e9, 1e9, 1e9])) },
    uRural: { value: new THREE.Vector3(RURAL[0], RURAL[1] * 0.0, RURAL[2]) },
  };
  for (const [k, v] of Object.entries(GROUND_COLORS)) uniforms['c_' + k] = { value: C(v) };
  const mat = groundVariant(uniforms, false, false);
  mat.userData.uniforms = uniforms;
  // גרסה "קלה" (TC_LITE) לאריחים בפירוט בינוני: בלי פרטים קרובים (רעש עדין, בליטות, תלמים, מרצפות, סימוני מסלול)
  mat.userData.lite = groundVariant(uniforms, false, true);
  // גרסה לרשת המאוחדת של האריחים הרחוקים: aTile + uHide[66] — אריח שמצויר בפירוט גבוה "מתקפל" לנקודה
  // (0–63 — אריחי העיר, 64 — הטבעת החיצונית, 65 — האריחים המפורטים של low, אף פעם לא מוסתרים).
  // full = false — קלה (TC_LITE); full = true — כמו החומר המלא, והפרטים הקרובים דועכים עם המרחק עד לגרסה הקלה
  // (TC_FADE; מעבר ל-320 מ' — זהה לקלה) — ל-far ולרשת האחת של כל השטח באיכות low (סבב 4).
  // hide — מערך ההסתרה המשותף ({value: [...]}) או חדש
  mat.userData.merged = (full = false, hide = null) => groundVariant(uniforms, true, !full, hide);
  return mat;
}

function groundVariant(uniforms, merged, lite, sharedHide = null) {
  // Lambert (לא Standard): הקרקע מחוספסת ממילא, והחישוב זול בהרבה — הקרקע ממלאת את רוב המסך
  const mat = new THREE.MeshLambertMaterial({ color: 0xffffff });
  mat.name = merged ? (lite ? 'world-ground-far-lite' : 'world-ground-far') : lite ? 'world-ground-mid' : 'world-ground';
  if (lite) mat.defines = { TC_LITE: '' };
  else if (merged) mat.defines = { TC_FADE: '' };
  const hide = merged ? (sharedHide || { value: new Array(66).fill(0) }) : null;
  if (merged) mat.userData.hide = hide;
  mat.customProgramCacheKey = () => (merged ? (lite ? 'tc-ground-far-lite-4' : 'tc-ground-far-6') : lite ? 'tc-ground-mid-4' : 'tc-ground-4');
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    if (merged) shader.uniforms.uHide = hide;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vTcWorld;\nvarying vec3 vTcNormal;\nvarying vec3 vTcMac;\nuniform sampler2D tNoise;' + (merged ? '\nattribute float aTile;\nuniform float uHide[66];' : ''))
      .replace('#include <begin_vertex>', '#include <begin_vertex>' + (merged ? '\nif (uHide[int(aTile + 0.5)] > 0.5) transformed = vec3(0.0, -20000.0, 0.0);' : ''))
      // vTcMac — הגוון של כל האזור (כתמים של כ-300 מטר): דגימה לקודקוד ולא לפיקסל
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvTcWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;\nvTcNormal = normalize(mat3(modelMatrix) * objectNormal);\nvTcMac = textureLod(tNoise, vTcWorld.xz * (1.0 / 2400.0), 3.0).rgb;');
    const decl = Object.keys(GROUND_COLORS).map((k) => `uniform vec3 c_${k};`).join('\n');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
varying vec3 vTcWorld;
varying vec3 vTcNormal;
varying vec3 vTcMac;
uniform sampler2D tMaskA; uniform sampler2D tMaskB; uniform sampler2D tMaskC;
uniform float uHasMask; uniform vec4 uRunway; uniform vec4 uField; uniform vec4 uSandBox; uniform vec3 uRural;
${decl}
${NOISE_GLSL}
float tcRough;
float tcBump;
float tcStone; // 0 — הבליטות של הדשא, 1 — של האבן
vec2 tcDuv;
`)
      .replace('#include <color_fragment>', /* glsl */ `#include <color_fragment>
{
  vec3 wp = vTcWorld;
  vec3 wn = normalize(vTcNormal);
  vec3 tcV = cameraPosition - wp;
  float camD = length(tcV);
  // גודל הפיקסל על הקרקע (מטרים) — רמת המיפמפ מחושבת פעם אחת לכל הדגימות של הגוונים והפרט. ממוצע בין הציר הקצר לארוך:
  // בזווית נמוכה (גובה עיניים) הפרט נשאר חד יותר מבסינון הרגיל, בלי סינון אניזוטרופי. דגימה עם רמה מפורשת
  // גם מותרת בתוך תנאי (בלי נגזרות), כך שמחוץ לטווח הקרוב הדגימה של הפרט באמת נחסכת.
  vec3 tcX = dFdx(wp), tcY = dFdy(wp);
  float px2 = dot(tcX, tcX) + 1e-9, py2 = dot(tcY, tcY) + 1e-9;
  float lodP = 0.3 * log2(max(px2, py2)) + 0.2 * log2(min(px2, py2));
#ifdef TC_FADE
  float near = 1.0 - smoothstep(35.0, 100.0, camD);
#else
  float near = 1.0 - smoothstep(60.0, 220.0, camD);
#endif
  vec2 muv = wp.xz / 4000.0;
  vec2 ed = min(muv, 1.0 - muv) * 4000.0;
  float fadeIn = clamp(min(ed.x, ed.y) / 80.0 + 0.5, 0.0, 1.0) * uHasMask;
  vec4 mA = texture2D(tMaskA, muv) * fadeIn;
  // ערוץ החול: בתוך מלבן החול — חול; מחוצה לו — צל רך מתחת לעצים
  float isSand = step(uSandBox.x, wp.x) * step(wp.x, uSandBox.z) * step(uSandBox.y, wp.z) * step(wp.z, uSandBox.w);
  float treeS = mA.r * (1.0 - isSand); mA.r *= isSand;
  vec4 mB = mix(vec4(uRural, 0.0), texture2D(tMaskB, muv), fadeIn);
  vec4 mC = uHasMask > 0.5 ? texture2D(tMaskC, clamp(muv, 0.0, 1.0)) : vec4(0.0);
  float h = wp.y;
  float grad = sqrt(max(0.0, 1.0 / max(wn.y * wn.y, 1e-4) - 1.0)); // שיפוע במטר למטר
  // גוונים: אזור (2400 מ', מהקודקודים), כתמים (420 מ'), גושים (61 מ')
  vec3 nA = vTcMac;
  vec4 nS = textureLod(tNoise, vec2(wp.x * 0.96 + wp.z * 0.28, wp.z * 0.96 - wp.x * 0.28) * (1.0 / 420.0) + 0.61, lodP + 0.3);
  vec4 nB = textureLod(tNoise, vec2(wp.x * 0.87 - wp.z * 0.5, wp.z * 0.87 + wp.x * 0.5) * (1.0 / 61.0) + 0.37, lodP + 3.1);
  // הפרט הקרוב: R דשא, G אדמה וחול, B אבנים, A עלים. העיוות הקל לפי הגושים שובר את החזרתיות
  vec4 nC = vec4(0.5);
#ifndef TC_LITE
  tcDuv = vec2(wp.x * 0.8 - wp.z * 0.6, wp.z * 0.8 + wp.x * 0.6) * (1.0 / 4.2) + (nS.rg - 0.5) * 0.6;
  if (near > 0.0) nC = mix(nC, textureLod(tDetail, tcDuv, lodP + 6.3), near);
#endif
  tcRough = 0.96; tcBump = 0.5; tcStone = 0.0;

  // --- דשא: חם/קר, גושים, תלתן ---
  float tuft = nB.r * 0.6 + nS.g * 0.4;
  float cav = 0.4 + 0.9 * nC.r + 0.3 * nB.r;                    // הצללה זולה מגובה הפרט (ממוצע 1)
  vec3 grass = mix(c_grassDeep, mix(c_grassCool, c_grass, smoothstep(0.35, 0.65, nA.g * 0.5 + nS.r * 0.5)), smoothstep(0.2, 0.7, tuft));
  float dry = clamp(mB.r + (h - 35.0) * 0.00235 + (nA.r - 0.5) * 0.35 + (nS.r - 0.5) * 0.5, 0.0, 1.0);
  // עשב יבש: זהוב, עם ירקרק בכתמים
  vec3 dryg = mix(c_dryDeep, c_dry, smoothstep(0.2, 0.75, tuft));
  dryg = mix(dryg, c_olive, smoothstep(0.5, 0.72, nS.g * 0.55 + nB.g * 0.45) * 0.75);
  vec3 col = mix(grass, dryg, tcHB(smoothstep(0.24, 0.7, dry), nB.g * 0.6 + nC.r * 0.4)) * cav;
  // --- עפר חשוף (ערוצים וכתמים), עם אבנים ---
  vec3 soil = mix(c_dirt, c_dirtRed, smoothstep(0.4, 0.65, nA.b * 0.5 + nS.g * 0.5)) * (0.45 + 0.8 * nC.g + 0.3 * nB.r);
  soil = mix(soil, c_gravel * (0.5 + nC.b), smoothstep(0.62, 0.78, nC.b));
  float bare = smoothstep(0.56, 0.74, nS.a * 0.5 + nB.g * 0.5) * (0.25 + 0.6 * dry);
  col = mix(col, soil, tcHB(bare, 1.0 - nC.r));
  // --- חורש נמוך: כתמים עגולים כהים באזורים היבשים ---
  if (dry > 0.42 && mB.g < 1.0) {
    float scrub = smoothstep(0.55, 0.61, nB.b * 0.62 + nS.b * 0.38) * smoothstep(0.42, 0.75, dry) * (1.0 - mB.g);
    col = mix(col, mix(c_maquis, c_olive, nB.r * 0.5) * (0.4 + 0.7 * nC.a + 0.5 * nB.g), scrub * 0.85);
  }

  // --- שדות: לכל חלקה זהות. החלוקה — כמו fieldAt() למעלה; לא לשנות בלי לשנות שם ---
  if (mB.g > 0.01) {
    const mat2 fr = mat2(${F_COS.toFixed(8)}, ${F_SIN.toFixed(8)}, ${(-F_SIN).toFixed(8)}, ${F_COS.toFixed(8)});
    vec2 fp = fr * wp.xz;
    vec2 sz = vec2(${F_SX.toFixed(1)}, ${F_SZ.toFixed(1)});
    vec2 cell = floor(fp / sz);
    float hs = tcHash(cell + 7.0);
    vec2 f = fract(fp / sz);
    vec2 fw2 = abs(fr * tcX.xz) + abs(fr * tcY.xz);               // רוחב הפיקסל בצירי החלקה
    float rc = hs > 0.5 ? fp.x : fp.y, fw = hs > 0.5 ? fw2.x : fw2.y;
    float tone = tcHash(cell + 1.3);
    vec3 crop;
    float P, lo = 0.5;                                             // P — המרחק בין השורות
    vec3 between;                                                  // הצבע שבין השורות
    if (hs < 0.28) {          // חיטה: שורות צפופות, גלי רוח, ושני פסי גלגלים כל 18 מ'
      P = 1.3; crop = mix(c_wheat, c_dry, tone * 0.5) * (0.5 + 0.55 * nC.r + 0.45 * nB.r) * (0.8 + 0.4 * nS.g);
      between = crop * 0.72;
      float tl = abs(abs(fract(rc / 18.0) - 0.5) * 18.0 - 0.95);
      crop = mix(crop, soil, (1.0 - smoothstep(0.22, 0.34 + fw, tl)) * 0.7 * min(1.0, 0.6 / fw));
    } else if (hs < 0.52) {   // ירק: ערוגות ירוקות ועפר ביניהן
      P = 1.7; crop = mix(c_crop, tone > 0.5 ? c_lawn2 : c_grassCool, 0.65) * (0.3 + 1.0 * nC.a + 0.4 * nB.r) * (0.85 + 0.3 * nS.g);
      between = soil * 0.92;
    } else if (hs < 0.72) {   // חרוש: תלמים, רגבים
      P = 1.1; crop = mix(c_plough, c_dirtRed, tone * 0.6) * (0.35 + 0.6 * nC.g + 0.45 * nC.b + 0.25 * nB.r) * (0.85 + 0.3 * nS.g);
      between = crop * 0.55;
    } else if (hs < 0.9) {    // שלף: פסי קציר בהירים וכהים
      P = 5.0; crop = mix(c_stubble, c_dry, tone * 0.6) * (0.6 + 0.5 * nC.r + 0.3 * nB.r) * (0.85 + 0.3 * nS.g);
      between = crop * 0.86;
    } else {                  // מטע או כרם: רצועת עשב ורצועת עפר מעובד
      P = 6.0; crop = mix(grass, c_olive, 0.35) * cav; between = soil; lo = 0.62;
    }
    // השורה: צורה מרוככת לפי גודל הפיקסל; כשהשורה קטנה מפיקסל — נשאר הממוצע, בלי הבהוב
    float rd = abs(fract(rc / P + (nB.g - 0.5) * 0.12) - 0.5) * 2.0, rw = 0.16 + fw / P * 1.5;
    float row = mix(smoothstep(lo - rw, lo + rw, rd), 1.0 - lo, smoothstep(0.35, 0.9, fw / P));
    vec2 eg = min(f, 1.0 - f) * sz;
    float edgeD = min(eg.x, eg.y);
    row *= smoothstep(3.0, 5.0, edgeD);                            // רצועת הסיבוב בקצה — בלי שורות
    crop = mix(crop, between, row);
    // שביל עפר בין החלקות, ותעלה דקה לצידו
    float ew = fw2.x + fw2.y;
    crop = mix(crop, soil * 0.6, (1.0 - smoothstep(0.25, 0.4 + ew, abs(min(f.x * sz.x, f.y * sz.y) - 3.0))) * 0.75 * min(1.0, 0.7 / ew));
    vec3 path = mix(c_dirt, c_dry, 0.45) * (0.6 + 0.5 * nC.g + 0.3 * nB.r);
    path = mix(path, dryg * cav, (1.0 - smoothstep(0.2, 0.5, edgeD)) * 0.5);  // עשב באמצע השביל
    crop = mix(crop, path, 1.0 - smoothstep(1.7, 2.1 + ew, edgeD + (nB.g - 0.5) * 1.2));
    float fieldW = mB.g * (1.0 - smoothstep(0.12, 0.22, grad)) * (1.0 - smoothstep(0.12, 0.45, mB.a));
    col = mix(col, crop, tcHB(fieldW, nB.g * 0.6 + nC.r * 0.4));
  }
  // --- שולי הכביש והבלאי העירוני: חצץ ועפר ליד הכביש, ועשב דליל שנכנס לתוכם ---
  if (mB.a > 0.02) {
    float verge = mB.a * (0.95 - 0.5 * mB.b) + ((nB.g - 0.5) * 0.7 + (nS.r - 0.5) * 0.4) * min(1.0, mB.a * 5.0);
    vec3 vergeC = mix(soil, c_gravel * (0.4 + 0.9 * nC.b + 0.3 * nB.r), smoothstep(0.4, 0.75, mB.a + (nB.r - 0.5) * 0.6));
    col = mix(col, vergeC, tcHB(smoothstep(0.35, 0.75, verge) * 0.85, nC.b * 0.5 + 0.5 - nC.r * 0.5));
  }
  // --- מדשאות ופארקים: ירוק מושקה; תלתן, כתמים יבשים, ורמז בלבד לפסי כיסוח ---
  // בשדה התעופה: פסים רחבים וישרים לאורך המסלול, שרואים גם מרחוק, בלי כתמים יבשים; השוליים דועכים לתוך השדה
  float fldD = min(min(wp.x - uField.x, uField.z - wp.x), min(wp.z - uField.y + 40.0, uField.w - wp.z));
  float fld = smoothstep(-2.0, 12.0, fldD + (nB.g - 0.5) * 16.0) * step(uField.x, wp.x);
  mA.g = max(mA.g, fld);
  if (mA.g > 0.0) {
    float stripe = abs(fract((wp.x * 0.8 + wp.z * 0.6) / 9.0) - 0.5) * 4.0 - 1.0;
    float lt = nS.g * 0.45 + nB.r * 0.45 + 0.05 + clamp(stripe * 3.0, -1.0, 1.0) * 0.035 * near;
    float mow = clamp((abs(fract(wp.z / 22.0) - 0.5) * 4.0 - 1.0) * 5.0, -1.0, 1.0);
    lt = mix(lt, 0.5 + mow * 0.24 + (nB.r - 0.5) * 0.25, fld);
    vec3 lawnC = mix(c_lawn, c_lawn2, smoothstep(0.25, 0.75, lt));
    lawnC = mix(lawnC, c_grassCool, smoothstep(0.45, 0.7, nA.g * 0.3 + nS.r * 0.7) * 0.4 * (1.0 - fld));
    lawnC *= mix(vec3(1.0), vec3(0.93, 0.84, 0.9) * (1.0 + mow * 0.07), fld);
    lawnC *= 0.32 + 1.06 * nC.r + 0.3 * nB.r;
    float clv = smoothstep(0.5, 0.66, nB.b * 0.6 + nS.b * 0.4) * (1.0 - 0.8 * fld);
    lawnC = mix(lawnC, c_clover * (0.45 + 0.9 * nC.a + 0.2 * nB.g), clv * 0.45);
    lawnC = mix(lawnC, mix(c_olive, c_dry, 0.3) * cav, tcHB(smoothstep(0.58, 0.82, nS.a * 0.4 + nB.g * 0.6) * 0.65, 1.0 - nC.r) * (0.8 - 0.7 * fld));
#ifndef TC_LITE
    // חרציות: נקודות לבנות־צהובות בכתמי התלתן
    lawnC = mix(lawnC, vec3(0.86, 0.84, 0.66), step(0.985, nC.a) * clv * near * 0.8);
#endif
    col = mix(col, lawnC, mA.g);
  }
  // --- גדות הנהר: ירוק יותר, קנים כהים ---
  float rv = mC.g;
  if (rv > 0.0) col = mix(col, mix(c_grassDeep, c_olive, nB.b * 0.7) * cav, rv * (0.35 + 0.4 * nB.g) * (1.0 - mA.b) * (1.0 - 0.6 * mA.g));
  // --- סלע גיר: מדרון חד, ודרגשים (קווי גובה) בגבעות היבשות ---
  float rk = 0.0;
  if (grad > 0.05) {                                               // רוב העיר שטוחה — כל הבלוק נחסך
  rk = smoothstep(0.3, 0.5, grad + ((nB.g - 0.5) * 0.45 + (nS.r - 0.5) * 0.15) * smoothstep(0.05, 0.2, grad));
  float hill = smoothstep(0.5, 0.8, mB.r + (nS.r - 0.5) * 0.2) * (1.0 - mB.g) * smoothstep(0.05, 0.13, grad);
  float hw = abs(tcX.y) + abs(tcY.y);                              // גובה הפיקסל — להחלקת השכבות מרחוק
  float ls = h * 0.26 + (nS.g - 0.5) * 1.5 + (nB.g - 0.5) * 0.35;  // דרגש כל ~4 מ' גובה
  float lf = fract(ls);
  float ledge = smoothstep(0.62, 0.7, lf) * (1.0 - smoothstep(0.93, 0.99, lf));
  ledge = mix(ledge, 0.28, smoothstep(0.12, 0.4, hw * 0.26));
  float outc = hill * ledge * smoothstep(0.4, 0.56, nS.a * 0.35 + nB.a * 0.25 + nS.b * 0.4);
  // טרשים: אבנים בודדות וגושים בתוך העשב
  outc = max(outc, hill * smoothstep(0.62, 0.7, nB.b * 0.5 + nB.a * 0.5) * 0.9);
  rk = max(rk, outc);
  if (rk > 0.0) {
    // שכבות אופקיות: לכל שכבה גוון, מדף מואר למעלה וסדק כהה מתחתיו; הסדקים האנכיים — מהרכסים של הרעש
    float st = h * 0.62 + (nS.g - 0.5) * 1.6 + (nB.r - 0.5) * 0.5, sf = fract(st), sk = 1.0 - smoothstep(0.25, 0.7, hw * 0.62);
    float lay = fract(floor(st) * 0.618);
    float crack = (1.0 - smoothstep(0.02, 0.16, sf)) * sk;
    vec3 rockC = mix(c_rockDark, c_rock, clamp(0.35 + 0.5 * lay * sk + (nB.g - 0.5) * 0.9 + (nC.g - 0.5) * 0.7, 0.0, 1.0));
    rockC = mix(rockC, c_dirt, 0.25 * smoothstep(0.5, 0.75, nS.r));  // כתמי ברזל
    rockC *= (0.86 + 0.2 * sf * sk) * (1.0 - 0.4 * crack) * (1.0 - 0.45 * smoothstep(0.66, 0.8, nB.a)) * (0.55 + 0.6 * nC.g + 0.3 * nC.b);
    float rw = tcHB(rk, nC.b * 0.5 + nB.b * 0.5);
    col = mix(col, rockC, rw);
    tcBump = mix(tcBump, 1.0, rw); tcStone = rw;
  }
  }
  // --- חוף: חול יבש → חול רטוב כהה בקו מפותל, קו סחף, אדוות ---
  float shoreW = mA.r;
  if (mC.r < 0.82 && h < 2.6)
    shoreW = max((1.0 - smoothstep(0.5, 0.82, mC.r)) * (1.0 - smoothstep(0.9, 2.0, h + (nB.g - 0.5) * 1.1)) * (1.0 - rv) * (1.0 - rk), mA.r);
  float tcWet = 0.0;
  if (shoreW > 0.0) {
    float cd = (mC.r - 0.5) * 300.0;                               // מטרים מקו המים
    float wl = cd + (nS.r - 0.5) * 9.0 + (nB.g - 0.5) * 3.0;       // קו הגלים המפותל
    vec3 sandC = c_sand * (0.56 + 0.5 * nC.g + 0.16 * nB.r + 0.2 * nS.g);
    float tcNearS = 1.0 - smoothstep(25.0, 140.0, camD);
    float rip = sin(dot(wp.xz, vec2(0.83, 0.56)) * 5.2 + nB.g * 11.0 + nS.g * 20.0);
    sandC *= 1.0 + rip * 0.1 * tcNearS * smoothstep(0.35, 0.6, nS.b);
    // סחף: אצות, זרדים וצדפים בשני קווים
    float wr = min(abs(wl - 11.0), abs(wl - 15.5) + 0.35);
    float wrack = (1.0 - smoothstep(0.2, 1.5, wr)) * smoothstep(0.4, 0.62, nB.b * 0.5 + nC.a * 0.5);
    sandC = mix(sandC, c_mud * (0.5 + nC.a), wrack * 0.7);
    tcWet = max(1.0 - smoothstep(6.0, 7.6, wl), 1.0 - smoothstep(0.1, 0.55, h));
    vec3 wetC = c_sandWet * (0.7 + 0.3 * nC.g + 0.3 * nB.r);
    // החול הרטוב מחזיר מעט שמיים בזווית נמוכה (בלי ברק אמיתי: Lambert)
    float gr = 1.0 - clamp(tcV.y / max(camD, 0.01), 0.0, 1.0);
    wetC = mix(wetC, vec3(0.46, 0.52, 0.55), gr * gr * gr * 0.3);
    sandC = mix(sandC, wetC, tcWet * 0.9);
    sandC = mix(sandC, vec3(0.86, 0.86, 0.82), (1.0 - smoothstep(0.1, 0.55, abs(wl - 6.6))) * 0.45 * smoothstep(0.35, 0.6, nB.r)); // שארית קצף
    // המעבר לאדמה ולעשב שמאחור — לפי גושים ופרט
    float sw = tcHB(shoreW, 0.5 + (nB.g - 0.5) * 0.7 - (nC.r - 0.5) * 0.5);
    col = mix(col, sandC, sw);
    tcRough = mix(tcRough, mix(0.9, 0.5, tcWet), sw);
    tcBump = mix(tcBump, 0.12, sw);
  }
  // בוץ בשפת הנהר
  if (rv > 0.0) col = mix(col, c_mud * (0.5 + 0.7 * nC.g + 0.3 * nB.r), rv * (1.0 - smoothstep(0.35, 1.3, h + (nB.g - 0.5) * 0.5)));
  float under = 1.0 - smoothstep(-0.6, 0.05, h);
  // --- מתחת לעצים: מחטים ועלים יבשים (כתם שבור, לא עיגול), והכהיה — עדינה מקרוב (יש צל אמיתי), חזקה מרחוק ---
  if (treeS > 0.0) {
  float litter = smoothstep(0.2, 0.8, treeS + (nB.g - 0.5) * 0.7 + (nC.a - 0.5) * 0.3) * min(1.0, treeS * 4.0);
  col = mix(col, mix(c_dirt, c_dryDeep, nB.r) * (0.4 + 0.7 * nC.a + 0.5 * nB.g), litter * 0.35 * (1.0 - rk));
  col *= 1.0 - treeS * mix(0.22, 0.5, smoothstep(50.0, 110.0, camD)) * (1.0 - under);
  }
  // מתחת למים: קרקעית חולית שמכהה עם העומק, כתמי פוסידוניה; בנהר — בוץ
  if (under > 0.0) {
  float depth = max(0.0, -h);
  vec3 floorC = mix(c_floorSea, c_floorDeep, smoothstep(0.5, 16.0, depth));
  float pg = 0.0;
#ifndef TC_LITE
  pg = smoothstep(0.55, 0.7, nB.g * 0.7 + nC.a * 0.3) * smoothstep(3.0, 7.0, depth);
#endif
#ifdef TC_FADE
  pg *= near;
#endif
  floorC = mix(floorC, c_seagrass, pg * 0.7);
  floorC = mix(floorC, c_mud * 0.8, rv);
  col = mix(col, floorC * (0.8 + 0.4 * nB.r), under);
  }
  // ריצוף (כיכרות, אתרים) ואספלט/בטון (מסלולים, חניות, חצרות)
  float pvW = max(mA.b, mA.a);
  if (pvW > 0.01) {
#ifdef TC_LITE
    float grout = 0.0;
#else
    vec2 tg = abs(fract(wp.xz / 1.6) - 0.5);
    float grout = smoothstep(0.45, 0.49, max(tg.x, tg.y)) * near;
#endif
    vec3 stoneC = c_stone * (0.84 + 0.2 * nC.g + 0.12 * nB.r) * (0.95 + 0.09 * tcHash(floor(wp.xz / 1.6))) * (1.0 - grout * 0.14);
    vec3 asph = c_asphalt * (0.6 + 0.4 * nC.g + 0.4 * nB.r);
    vec3 pv = mix(stoneC, asph, clamp(mA.a / max(pvW, 0.001), 0.0, 1.0));
    // סימוני המסלול
#ifndef TC_LITE
    if (wp.x > uRunway.x && wp.x < uRunway.z && wp.z > uRunway.y && wp.z < uRunway.w) {
      bool alongX = (uRunway.z - uRunway.x) > (uRunway.w - uRunway.y);
      float u = alongX ? wp.x - uRunway.x : wp.z - uRunway.y;
      float L = alongX ? uRunway.z - uRunway.x : uRunway.w - uRunway.y;
      float v = alongX ? wp.z - (uRunway.y + uRunway.w) * 0.5 : wp.x - (uRunway.x + uRunway.z) * 0.5;
      float W = (alongX ? uRunway.w - uRunway.y : uRunway.z - uRunway.x) * 0.5;
      float m = 0.0;
      m += step(abs(v), 0.45) * step(fract(u / 50.0), 0.6) * step(80.0, u) * step(u, L - 80.0);
      m += step(W - 2.5, abs(v)) * step(abs(v), W - 1.5);
      float thr = step(u, 40.0) + step(L - 40.0, u);
      m += thr * step(10.0, u) * step(u, L - 10.0) * step(fract(v / 3.6), 0.5) * step(abs(v), W - 4.0);
#ifdef TC_FADE
      m *= near;
#endif
      pv = mix(pv, c_line, clamp(m, 0.0, 1.0) * 0.85);
    }
#endif
    col = mix(col, pv, pvW);
    tcRough = mix(tcRough, 0.85, pvW);
    tcBump = mix(tcBump, 0.08, pvW);
  }
  diffuseColor.rgb *= col;
}
`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = tcRough;')
      .replace('#include <normal_fragment_maps>', /* glsl */ `#include <normal_fragment_maps>
// הבליטות — לא בגרסה הקלה, ולא ב-TC_FADE: ב-medium/high זו רק הטבעת הרחוקה (שם k = 0 ממילא), וב-low (הרשת האחת של
// כל השטח) — דגימת טקסטורה ונרמול פחות בכל פיקסל של קרקע עד 220 מ' (r6-gpu, ‏HD 620)
#if !defined( TC_LITE ) && !defined( TC_FADE )
{
  vec3 wp = vTcWorld;
  float camD = length(cameraPosition - wp);
  float k = tcBump * (1.0 - smoothstep(25.0, 220.0, camD));
  if (k > 0.001) {
    vec4 t = texture2D(tBumpN, tcDuv) - 0.5;
    vec2 g = mix(t.rg, t.ba, tcStone);
    // tcDuv מסובב ביחס לעולם — מחזירים את הנגזרת לצירי העולם
    g = vec2(0.8 * g.x + 0.6 * g.y, -0.6 * g.x + 0.8 * g.y) * 4.0;
    vec3 wn = normalize(vTcNormal);
    vec3 pn = normalize(wn + vec3(-g.x, 0.0, -g.y) * k);
    normal = normalize((viewMatrix * vec4(pn, 0.0)).xyz);
  }
}
#endif
`);
  };
  return mat;
}
