// הטרמינל מבפנים — חומר אחד לכל המבנה (תוכנית שיידר אחת), באותה שיטה כמו הבית (src/systems/home/material.js):
// צבע לקודקוד + "סוג חומר" (aKind) שמצייר בשיידר את הדוגמה, ואור אפוי (aBake — כתמי האור של המנורות על הרצפה ועל הקירות).
// בלי שום תמונה. הרצפה מבריקה: חספוס נמוך + מפת סביבה שצולמה פעם אחת מתוך האולם (index.js — CubeCamera).
import * as THREE from 'three';
import { patchOccluder, OCC_KEY } from '../../../../shared/interior_cam.js';
import { SURF, createSurfMaterial, createSurfUniforms, applyBake, buildSorted } from '../../../../shared/interior_surf.js';
import { Geo, col } from '../../geo.js';

// (r4-gfx-inside2) הטרמינל עצמו עבר לחומר המשותף של הפנים (shared/interior_surf.js) — החלק השני של הקובץ: createTermMats,
// bakeMap, createSurfBuilder, fixtures. החלק הראשון (TK, createTerminalMaterial, createGlass) נשאר לקניון (city/mall) בדיוק כמו שהיה.

// סוגי החומר (aKind)
export const TK = {
  plain: 0, terrazzo: 1, plaster: 2, wood: 3, tile: 4, carpet: 5, metal: 6, fabric: 7, chrome: 8,
  lamp: 9, screen: 10, asphalt: 11, apron: 12, marble: 13, leaf: 14, skylight: 15, grass: 16, facade: 17, glow: 18, paint: 19,
};

export function createTerminalUniforms() {
  return {
    uNight: { value: 0 },   // 0 ביום … 1 בלילה
    uTime: { value: 0 },
    uSky: { value: new THREE.Color(0.55, 0.72, 0.9) }, // צבע השמיים (לחלונות הגג)
  };
}

const VERT_HEAD = /* glsl */`
attribute float aKind;
attribute float aBake;
varying float vKind;
varying float vBake;
varying vec3 vLoc;
varying vec3 vLocN;
`;
const VERT_BODY = /* glsl */`
vKind = aKind; vBake = aBake; vLoc = position; vLocN = normal;
`;
const FRAG_HEAD = /* glsl */`
uniform float uNight;
uniform float uTime;
uniform vec3 uSky;
varying float vKind;
varying float vBake;
varying vec3 vLoc;
varying vec3 vLocN;
float hh(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hh(i), hh(i + vec2(1, 0)), f.x), mix(hh(i + vec2(0, 1)), hh(i + vec2(1, 1)), f.x), f.y); }
float fb(vec2 p) { return 0.5 * vn(p) + 0.25 * vn(p * 2.03 + 7.1) + 0.125 * vn(p * 4.01 + 3.7); }
vec2 surfUV(vec3 p, vec3 n) {
  if (abs(n.y) > 0.6) return p.xz;
  vec2 t = normalize(vec2(-n.z, n.x) + 1e-5);
  return vec2(dot(p.xz, t), p.y);
}
float grout(vec2 uv, vec2 s, float w) {
  vec2 f = fract(uv / s) * s;
  vec2 d = min(f, s - f);
  return 1.0 - smoothstep(0.0, w, min(d.x, d.y));
}
`;
const FRAG_BODY = /* glsl */`
float hk = floor(vKind + 0.5);
vec3 base = diffuseColor.rgb;
float rough = 0.8;
float metal = 0.0;
vec3 emis = vec3(0.0);
vec2 uv = surfUV(vLoc, vLocN);
float far = smoothstep(30.0, 110.0, length(vViewPosition));
if (hk == 1.0) {
  // טרצו מבריק: לוחות 1.2 מ', גרגרי אבן קטנים, פס כהה כל 7.2 מ'
  vec2 c = floor(uv / 1.2);
  base *= 0.95 + 0.06 * hh(c);
  float chip = step(0.82, vn(uv * 38.0)) * (1.0 - far);
  base = mix(base, base * 0.62, chip * 0.55);
  base = mix(base, base * 1.12, step(0.86, vn(uv * 31.0 + 4.0)) * 0.4 * (1.0 - far));
  float g = grout(uv, vec2(1.2), 0.006);
  base = mix(base, base * 0.8, g * (1.0 - far));
  vec2 band = abs(fract(uv / 7.2 + 0.5) - 0.5) * 7.2;
  base = mix(base, base * vec3(0.55, 0.6, 0.66), (1.0 - smoothstep(0.1, 0.14, min(band.x, band.y))) * 0.8);
  rough = 0.12;
} else if (hk == 2.0) {
  base *= 0.96 + 0.05 * fb(uv * 2.0);
  rough = 0.9;
} else if (hk == 3.0) {
  float r = floor(uv.y / 0.16);
  float plank = floor((uv.x + hh(vec2(r, 1.0)) * 1.2) / 1.2);
  base *= 0.88 + 0.2 * hh(vec2(plank, r));
  base *= 0.92 + 0.14 * vn(vec2(uv.x * 3.0, uv.y * 80.0)) * (1.0 - far);
  rough = 0.5;
} else if (hk == 4.0) {
  float g = grout(uv, vec2(0.3), 0.004);
  base *= 0.96 + 0.06 * hh(floor(uv / 0.3));
  base = mix(base, base * 0.8, g * (1.0 - far));
  rough = 0.3;
} else if (hk == 5.0) {
  // שטיח באזור השערים: דוגמת משבצות עדינה
  base *= 0.9 + 0.12 * vn(uv * 140.0) * (1.0 - far) + 0.05 * fb(uv * 0.7);
  vec2 q = fract(uv / 1.6);
  base *= 1.0 - 0.06 * step(0.5, q.x) * step(0.5, q.y);
  rough = 1.0;
} else if (hk == 6.0) {
  rough = 0.35; metal = 0.6;
} else if (hk == 7.0) {
  base *= 0.92 + 0.1 * vn(uv * 160.0) * (1.0 - far);
  rough = 0.95;
} else if (hk == 8.0) {
  rough = 0.18; metal = 0.9;
} else if (hk == 9.0) {
  // גוף תאורה — דולק תמיד בפנים, חזק יותר בלילה
  emis += diffuseColor.rgb * (1.6 + 1.4 * uNight);
  rough = 0.5;
} else if (hk == 10.0) {
  // מסך כהה (גב של שלט, מסך כבוי)
  rough = 0.55;
} else if (hk == 11.0) {
  base *= 0.85 + 0.2 * fb(uv * 0.6) + 0.08 * (vn(uv * 20.0) - 0.5) * (1.0 - far);
  rough = 0.9;
} else if (hk == 12.0) {
  // בטון הרחבה: לוחות 5 מ'
  float g = grout(uv, vec2(5.0), 0.05);
  base *= 0.9 + 0.1 * hh(floor(uv / 5.0)) + 0.08 * fb(uv * 0.3);
  base = mix(base, base * 0.75, g * (1.0 - far * 0.5));
  rough = 0.85;
} else if (hk == 13.0) {
  float v = fb(uv * 1.8 + vec2(fb(uv * 1.1) * 2.0));
  base *= 0.95 + 0.08 * v;
  base = mix(base, base * 0.8, smoothstep(0.02, 0.0, abs(v - 0.5)) * 0.5 * (1.0 - far));
  rough = 0.18;
} else if (hk == 14.0) {
  base *= 0.75 + 0.45 * vn(uv * 7.0 + vLoc.xz * 1.3);
  rough = 0.85;
} else if (hk == 15.0) {
  // חלון גג: אור שמיים ביום, כהה בלילה
  emis += uSky * (1.2 - 0.95 * uNight);
  base *= 0.2;
  rough = 0.3;
} else if (hk == 16.0) {
  base *= 0.75 + 0.35 * fb(uv * 0.25) + 0.12 * vn(uv * 3.0);
  rough = 1.0;
} else if (hk == 17.0) {
  // חזית בניין רחוק: חלונות שנדלקים בלילה
  vec2 w = fract(uv / vec2(3.2, 3.4));
  float win = step(0.25, w.x) * step(w.x, 0.85) * step(0.3, w.y) * step(w.y, 0.8);
  float on = step(0.45, hh(floor(uv / vec2(3.2, 3.4)))) * uNight;
  base = mix(base, base * 0.5, win * (1.0 - uNight));
  emis += vec3(1.0, 0.8, 0.5) * win * on * 1.2;
  rough = 0.7;
} else if (hk == 18.0) {
  // זוהר (שלטי יציאה, נורות קטנות, מנורות בחוץ): תמיד
  emis += diffuseColor.rgb * (1.2 + 1.0 * uNight);
} else if (hk == 19.0) {
  // צבע סימון על הקרקע (מחזיר אור בלילה)
  rough = 0.6;
  emis += diffuseColor.rgb * 0.08 * uNight;
}
// בחוץ (מעבר לקירות הזכוכית) — חשוך בלילה; בפנים — האור האפוי של המנורות (חם, מתחזק בלילה)
bool outside = OUTSIDE_TEST;
if (outside && hk != 18.0) base *= 1.0 - 0.82 * uNight;
if (hk != 9.0 && hk != 15.0 && hk != 18.0) emis += base * vBake * (outside ? 1.6 * uNight : 0.3 + 0.42 * uNight) * vec3(1.0, 0.88, 0.72);
diffuseColor.rgb = base;
`;

// inside (משותף לקניון): מה נחשב "בחוץ" (חשוך בלילה, אור עמודי התאורה) — ביטוי GLSL על vLoc; ברירת המחדל — הטרמינל
const TERMINAL_OUTSIDE = 'vLoc.z > 52.3 || vLoc.z < -0.5';
export function createTerminalMaterial(uniforms, { transparent = false, opacity = 1, outside = TERMINAL_OUTSIDE, key = '' } = {}) {
  const mat = new THREE.MeshStandardMaterial({
    vertexColors: true, roughness: 0.8, metalness: 0, transparent, opacity, depthWrite: !transparent,
  });
  mat.fog = false;
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, uniforms);
    sh.vertexShader = VERT_HEAD + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n' + VERT_BODY);
    sh.fragmentShader = FRAG_HEAD + sh.fragmentShader
      .replace('#include <color_fragment>', '#include <color_fragment>\n' + FRAG_BODY.replace('OUTSIDE_TEST', '(' + outside + ')'))
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = rough;')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = metal;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += emis;');
    patchOccluder(sh); // r3-interior-cam: מה שבין מצלמת הפנים לשחקן — שקוף
  };
  mat.customProgramCacheKey = () => 'tc3d-terminal-1' + OCC_KEY + (transparent ? 't' : '') + key;
  return mat;
}

// זכוכית החלונות הגדולים: כמעט שקופה, עם ברק עדין
export function createGlass() {
  const m = new THREE.MeshStandardMaterial({ color: 0xbfd6e0, roughness: 0.05, metalness: 0.2, transparent: true, opacity: 0.12, depthWrite: false, side: THREE.DoubleSide });
  m.fog = false;
  return m;
}

// לילה לפי השעה (כמו הבית): 0 ביום, 1 בלילה
export function nightFactor(tod) {
  const s = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  return Math.max(1 - s(5.2, 6.8, tod), s(18.3, 19.8, tod));
}

// ================= r4-gfx-inside2: הטרמינל על interior_surf =================
export { SURF };
export const CHUNK = { x0: -208, w: 69.4, n: 6, far: 52 }; // רשתות החפצים הקטנים לאורך האולם (build.js, index.js)
const DUSKC = new THREE.Color(1, 0.62, 0.36);
/** כל החומרים של הטרמינל (נשמרים בין כניסות): שני חומרי מבנה (אולם / מפלס הנחיתות — אותה תוכנית שיידר ואותה מפה, תקרה אחרת
 *  להשתקפות ברצפה), זכוכית זולה בלי אורות, ושלטים בלי אורות (קריאים תמיד; הבהירות לפי השעה — lightTerm) */
export function createTermMats() {
  const up = createSurfUniforms(), low = createSurfUniforms();
  for (const u of [up, low]) { u.uLampC.value.setRGB(1, 0.905, 0.765); u.uAmbG.value.setRGB(0.36, 0.34, 0.315); } // אור לבן־חם של אולם גדול
  const basic = () => { const m = new THREE.MeshBasicMaterial({ color: 0xffffff }); m.fog = false; return m; };
  const glassMat = new THREE.MeshBasicMaterial({ color: 0xbfdbe6, transparent: true, opacity: 0.085, depthWrite: false, side: THREE.DoubleSide }); glassMat.fog = false;
  glassMat.forceSinglePass = true; // צבע ושקיפות אחידים בלי כתיבת עומק: הסדר לא משנה, ומעבר אחד במקום שניים (אחורי ואז קדמי) נותן אותה תמונה
  return { U: { up, low }, mat: createSurfMaterial(up), matLow: createSurfMaterial(low), glassMat, signMat: basic(), boardMat: basic(), arrSignMat: basic(), beltMat: basic() };
}
/** המפה האפויה: מהנתונים של buildTerminalAll → טקסטורה + sample (האור על הדמויות) */
export function bakeMap(b) {
  const tex = new THREE.DataTexture(b.data, b.w, b.h, THREE.RGBAFormat);
  tex.magFilter = tex.minFilter = THREE.LinearFilter; tex.generateMipmaps = false; tex.needsUpdate = true;
  const H = b.h / b.nf, cl = (v, m) => Math.max(0, Math.min(m, Math.floor(v)));
  return { ...b, tex, dispose() { tex.dispose(); },
    sample(x, z, f = 0) { const q = ((f * H + cl((z - b.z0) / b.SZ * H, H - 1)) * b.w + cl((x - b.x0) / b.SX * b.w, b.w - 1)) * 4; return { lamp: b.data[q] / 127, ao: b.data[q + 1] / 255, day: b.data[q + 2] / 127 }; } };
}
/** בכל כניסה: המפה והמיקום של הבניין → החומרים */
export function bindTerm(U, bake, group) {
  applyBake(U.up, bake, { ceil: 11.4 }); U.up.uYard.value.set(65, 130, 1.5); U.up.uBkF.value.z = 52; // קו החלונות הדרומי: משתקף ברצפה המלוטשת
  applyBake(U.low, bake, { ceil: 5.6 });
  group.updateMatrixWorld(true);
  U.up.uInv.value.copy(group.matrixWorld).invert(); U.low.uInv.value.copy(U.up.uInv.value);
}
/** בכל פריים: יום/לילה של המבנה, והאור על הדמויות לפי המקום של יוסף במפה. o — מצב הטרמינל (index.js), c — skyColors, nf — לילה 0..1 */
export function lightTerm(o, c, nf, t, low) {
  const day = 1 - nf;
  for (const u of [o.U.up, o.U.low]) { u.uDay.value = day; u.uTime.value = t; u.uSkyC.value.copy(c.horizon).lerp(c.zenith, 0.4); u.uDayC.value.setRGB(1, 0.96, 0.89).lerp(DUSKC, c.dusk * 0.6); }
  o.glassMat.color.setRGB(0.52 - 0.46 * nf, 0.7 - 0.62 * nf, 0.78 - 0.66 * nf);
  const st = o.walker.st, q = o.bake.sample(st.x, st.z, low ? 0 : 1), want = Math.min(1.45, 0.62 + q.lamp * 0.5 + q.day * day * 0.45);
  o.lit = (o.lit || want) + (want - (o.lit || want)) * 0.12;
  o.hemi.intensity = 1.05 * o.lit; o.sun.intensity = (0.25 + 0.95 * day) * (1 - 0.8 * (o.under || 0)) * o.lit;
  o.signMat.color.setScalar(0.8 + 0.1 * nf); o.boardMat.color.setScalar(1.15);
  if (o.arrSigns) { o.arrSigns.material.color.setScalar(0.85); o.beltBoards.material.color.setScalar(1.15); }
}

/**
 * בונה הגאומטריה של הטרמינל: קופסאות, גלילים, גופי סיבוב ומוטות, עם סוג חומר (SURF) ומידות פאה (שפה מעוגלת) לכל פאה.
 *   y0 — גובה הרצפה של המפלס (כל ה-y יחסיים אליה) · f — מספר הקומה במפה האפויה · chunks {x0, w, n} — חפצים קטנים (< fine מ')
 *   נאספים לרשתות נפרדות לאורך x, שמוצגות רק מקרוב. כל חפץ שעומד על הרצפה נרשם ב-contacts — צל המגע באפייה.
 */
export function createSurfBuilder({ y0 = 0, f = 0, chunks = null, fine = 0.95, cap = 32768 } = {}) {
  const main = new Geo(cap), parts = new Map(), contacts = [], colors = new Map(), stack = [];
  let ox = 0, oy = y0, oz = 0, yw = 0, c = 1, s = 0, g = main, force = 0, quiet = 0;
  let cr = 1, cg = 1, cb = 1, kd = 0;
  const C = (h) => { if (typeof h !== 'string') return h; let v = colors.get(h); if (!v) { v = col(h); colors.set(h, v); } return v; };
  const paint = (h, k) => { const v = C(h); cr = v[0]; cg = v[1]; cb = v[2]; kd = k; };
  const wx = (x, z) => ox + x * c + z * s, wz = (x, z) => oz - x * s + z * c;
  function pick(x, z, size) {
    if (!chunks || force === 1 || (force !== 2 && size >= fine)) { g = main; return; }
    const i = Math.max(0, Math.min(chunks.n - 1, Math.floor((wx(x, z) - chunks.x0) / chunks.w)));
    g = parts.get(i); if (!g) parts.set(i, g = new Geo(8192));
  }
  const V = (x, y, z, nx, ny, nz, u, v, su, sv, gr) => g.v(ox + x * c + z * s, oy + y, oz - x * s + z * c, nx * c + nz * s, ny, -nx * s + nz * c, cr, cg, cb, u, v, kd, su, sv, gr);
  // פאה: 4 נקודות נגד השעון (מצד הנורמל); su×sv — מידותיה במטרים
  function face(ax, ay, az, bx, by, bz, px, py, pz, dx, dy, dz, nx, ny, nz, su, sv, gr) {
    const U = Math.abs(su), W = Math.abs(sv);
    V(ax, ay, az, nx, ny, nz, 0, 0, su, sv, gr); V(bx, by, bz, nx, ny, nz, U, 0, su, sv, gr); V(px, py, pz, nx, ny, nz, U, W, su, sv, gr);
    V(ax, ay, az, nx, ny, nz, 0, 0, su, sv, gr); V(px, py, pz, nx, ny, nz, U, W, su, sv, gr); V(dx, dy, dz, nx, ny, nz, 0, W, su, sv, gr);
  }
  function contact(x, z, hw, hd, y, h, o) {
    if (quiet || (o && o.ao === 0) || kd === SURF.glow || y > 1.1 || y < -0.3 || h < 0.06 || Math.max(hw, hd) < 0.05 || (hw > 9 && hd > 9)) return;
    const k = (o && o.ao) || 0.8 * (1 - Math.max(0, y) / 1.15) * Math.min(1, 0.35 + h * 1.2);
    contacts.push([wx(x, z), wz(x, z), hw, hd, yw, k, h > 2 ? 0.7 : 0.38, f]);
  }
  const B = {
    main, parts, contacts, f,
    /** קופסה מפינה לפינה (מקומי למסגרת). o: skip 'tbnsew' — פאות שלא צריך; bot — גם תחתית; g — כיוון סיבים; lean/leanX — הטיה של הקצה העליון; ao: 0 — בלי צל; room — משטח חדר */
    box(x0, ya, z0, x1, yb, z1, color, k = SURF.paint, o = null) {
      const w = x1 - x0, h = yb - ya, d = z1 - z0;
      if (w < 0.0005 || h < 0.0005 || d < 0.0005) return;
      paint(color, k); pick((x0 + x1) / 2, (z0 + z1) / 2, Math.max(w, h, d));
      const sk = (o && o.skip) || '', L = (o && o.lean) || 0, X = (o && o.leanX) || 0, m = o && o.room ? -1 : 1, G = o && o.g != null ? o.g : -1;
      const su = Math.max(0.011, w) * m, sv = Math.max(0.011, h) * m, sd = Math.max(0.011, d) * m, gx = G >= 0 ? G : h > w ? 1 : 0, gz = G >= 0 ? G : h > d ? 1 : 0, gt = G >= 0 ? G : ((Math.abs(c) > 0.7 ? d > w : w > d) ? 1 : 0);
      if (!sk.includes('e')) face(x1, ya, z1, x1, ya, z0, x1 + X, yb, z0 + L, x1 + X, yb, z1 + L, 1, 0, 0, sd, sv, gz);
      if (!sk.includes('w')) face(x0, ya, z0, x0, ya, z1, x0 + X, yb, z1 + L, x0 + X, yb, z0 + L, -1, 0, 0, sd, sv, gz);
      if (!sk.includes('t')) face(x0 + X, yb, z1 + L, x1 + X, yb, z1 + L, x1 + X, yb, z0 + L, x0 + X, yb, z0 + L, 0, 1, 0, su, sd, gt);
      if ((o && o.bot) || (ya > 1.25 && !sk.includes('b'))) face(x0, ya, z0, x1, ya, z0, x1, ya, z1, x0, ya, z1, 0, -1, 0, su, sd, gt);
      if (!sk.includes('s')) face(x0, ya, z1, x1, ya, z1, x1 + X, yb, z1 + L, x0 + X, yb, z1 + L, 0, 0, 1, su, sv, gx);
      if (!sk.includes('n')) face(x1, ya, z0, x0, ya, z0, x0 + X, yb, z0 + L, x1 + X, yb, z0 + L, 0, 0, -1, su, sv, gx);
      contact((x0 + x1) / 2, (z0 + z1) / 2, w / 2, d / 2, ya, h, o);
    },
    /** קופסה לפי מרכז ובסיס */
    bx(x, y, z, w, h, d, color, k, o) { B.box(x - w / 2, y, z - d / 2, x + w / 2, y + h, z + d / 2, color, k, o); },
    /** גוף סיבוב: פרופיל [[רדיוס, גובה, צבע?, סוג?]…] מלמטה למעלה */
    lathe(x, y, z, prof, seg, color, k = SURF.paint, o = null) {
      let R = 0; for (const p of prof) R = Math.max(R, p[0]);
      pick(x, z, Math.max(R * 2, prof[prof.length - 1][1] - prof[0][1]));
      for (let i = 0; i + 1 < prof.length; i++) {
        const [r0, h0, c0, k0] = prof[i], [r1, h1] = prof[i + 1]; paint(c0 || color, k0 != null ? k0 : k);
        const dr = r1 - r0, dh = h1 - h0, l = Math.hypot(dr, dh) || 1, ny = -dr / l, nr = dh / l;
        for (let q = 0; q < seg; q++) {
          const a0 = q / seg * 6.283185, a1 = (q + 1) / seg * 6.283185, c0_ = Math.cos(a0), s0 = Math.sin(a0), c1 = Math.cos(a1), s1 = Math.sin(a1);
          const v = (cc, ss, r, hh) => V(x + cc * r, y + hh, z + ss * r, cc * nr, ny, ss * nr, 0, 0, 0, 0, 0);
          if (r0 > 1e-3) { v(c0_, s0, r0, h0); v(c1, s1, r1, h1); v(c1, s1, r0, h0); }
          if (r1 > 1e-3) { v(c0_, s0, r0, h0); v(c0_, s0, r1, h1); v(c1, s1, r1, h1); }
        }
      }
      contact(x, z, prof[0][0] * 0.85, prof[0][0] * 0.85, y, prof[prof.length - 1][1] - prof[0][1], o);
    },
    /** גליל אנכי: בסיס y, גובה h, עם מכסה עליון (ותחתון כשהוא גבוה) */
    cyl(x, y, z, r, h, color, k = SURF.paint, seg = 10, o = null) {
      const p = [[r, 0], [(o && o.r2) || r, h]]; if (!(o && o.open)) p.push([0, h]); if (y > 1.25 || (o && o.bot)) p.unshift([0, 0]);
      B.lathe(x, y, z, p, seg, color, k, o && o.ao != null ? o : p[0][0] === 0 ? { ao: 0 } : o);
    },
    ball(x, y, z, r, color, k = SURF.fabric, seg = 8, sy = 1) { B.lathe(x, y, z, [[0, -r * sy], [r * 0.7, -r * 0.7 * sy], [r, 0], [r * 0.7, r * 0.7 * sy], [0, r * sy]], seg, color, k, { ao: 0 }); },
    /** מוט בין שתי נקודות */
    beam(a, b, t, color, k = SURF.metal) {
      pick(a[0], a[2], Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]));
      const n0 = g.count; g.beam(wx(a[0], a[2]), oy + a[1], wz(a[0], a[2]), wx(b[0], b[2]), oy + b[1], wz(b[0], b[2]), t, C(color), [k, 0, 0, 0]);
      for (let i = n0; i < g.count; i++) { g.f[i * 2] = 0; g.f[i * 2 + 1] = 0; }
    },
    /** מרובע חופשי (שני הצדדים — both) */
    quad(a, b, p, d, n, color, k, o = null) {
      paint(color, k); pick(a[0], a[2], o && o.size != null ? o.size : 9);
      const su = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), sv = Math.hypot(d[0] - a[0], d[1] - a[1], d[2] - a[2]), m = o && o.room ? -1 : o && o.flat ? 0 : 1, gr = (o && o.g) || 0;
      face(a[0], a[1], a[2], b[0], b[1], b[2], p[0], p[1], p[2], d[0], d[1], d[2], n[0], n[1], n[2], su * m, sv * m, gr);
      if (o && o.both) face(b[0], b[1], b[2], a[0], a[1], a[2], d[0], d[1], d[2], p[0], p[1], p[2], -n[0], -n[1], -n[2], su * m, sv * m, gr);
    },
    /** רצפה (up) / תקרה: מלבן אחד */
    flat(x0, z0, x1, z1, y, color, k, up = true, room = false) {
      if (up) B.quad([x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0], [0, 1, 0], color, k, { flat: !room, room });
      else B.quad([x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1], [0, -1, 0], color, k, { room: true });
    },
    /** קיר חד־צדדי מ-a ל-b, פונה ל-n */
    wall(ax, az, bx, bz, ya, yb, color, k, n, o = null) {
      const cr2 = (bx - ax) * n[2] - (bz - az) * n[0], O = { room: true, ...(o || {}) };
      if (cr2 < 0) B.quad([bx, ya, bz], [ax, ya, az], [ax, yb, az], [bx, yb, bz], n, color, k, O); else B.quad([ax, ya, az], [bx, ya, bz], [bx, yb, bz], [ax, yb, az], n, color, k, O);
      if (ya < 0.3 && !quiet) contacts.push([wx((ax + bx) / 2, (az + bz) / 2), wz((ax + bx) / 2, (az + bz) / 2), Math.abs(bx - ax) / 2 + 0.05, Math.abs(bz - az) / 2 + 0.05, yw, 0.45, 0.8, f]);
    },
    /** מסגרת מקומית: מיקום + סיבוב (three: yaw סביב Y) */
    at(x, y, z, yaw, fn) {
      stack.push([ox, oy, oz, yw, c, s]);
      const X = wx(x, z), Z = wz(x, z); ox = X; oz = Z; oy += y; yw += yaw; c = Math.cos(yw); s = Math.sin(yw);
      fn(B); [ox, oy, oz, yw, c, s] = stack.pop();
    },
    fine(fn) { const p = force; force = 2; fn(); force = p; },      // הכול בפנים — לרשתות הקרובות
    solid(fn) { const p = force; force = 1; fn(); force = p; },     // הכול בפנים — לרשת הראשית
    quiet(fn) { quiet++; fn(); quiet--; },                          // בלי צל מגע (מוצרים על מדף)
    get tris() { let n = main.count; for (const p of parts.values()) n += p.count; return Math.round(n / 3); },
    build() { return { main: buildSorted(main), parts: [...parts.entries()].map(([i, p]) => ({ i, geo: p.build() })) }; },
  };
  return B;
}

/** הרהיטים המשותפים לשני המפלסים. בכולם: החזית המקומית היא ‎+z (yaw 0 — פונה דרומה, π — צפונה) */
export const BAGS = ['#a5303a', '#2a5f8f', '#2f6b45', '#c99a2e', '#5f4a78', '#b5672a', '#33373d', '#27706f'];
export function fixtures(B) {
  const S = SURF, STEEL = '#a9b0b5', DARK = '#2a2e33';
  const F = {
    // מזוודה קשיחה עומדת / שוכבת
    suitcase(x, y, z, yaw, color, s = 1, lie = false) {
      B.at(x, y, z, yaw, () => {
        if (lie) { B.bx(0, 0, 0, 0.66 * s, 0.25 * s, 0.44 * s, color, S.rib, { g: 0 }); B.bx(0, 0.09 * s, 0.225 * s, 0.18 * s, 0.05 * s, 0.03, DARK, S.rubber, { ao: 0 }); return; }
        B.bx(0, 0.06, 0, 0.42 * s, 0.6 * s, 0.25 * s, color, S.rib, { g: 1 }); B.bx(0, 0.06 + 0.6 * s, -0.03, 0.16, 0.035, 0.03, DARK, S.rubber, { ao: 0 });
        for (const e of [-1, 1]) B.bx(e * 0.09, 0.06 + 0.6 * s, -0.09, 0.018, 0.34, 0.018, STEEL, S.chrome, { ao: 0, skip: 't' });
        B.bx(0, 0.4 + 0.6 * s, -0.09, 0.24, 0.03, 0.03, DARK, S.rubber, { ao: 0 });
        for (const e of [-1, 1]) B.bx(e * 0.15 * s, 0, 0, 0.05, 0.06, 0.2 * s, '#17181a', S.rubber, { ao: 0, skip: 't' });
      });
    },
    // מסך שולחני על רגלית (החזית ‎+z — למי שמסתכל עליו)
    monitor(x, y, z, yaw, w = 0.52, h = 0.32, glow = '#7fb4dd') {
      B.at(x, y, z, yaw, () => {
        B.bx(0, 0, -0.03, 0.2, 0.015, 0.15, DARK, S.metal, { ao: 0 }); B.bx(0, 0.015, -0.05, 0.04, 0.13, 0.03, DARK, S.metal, { ao: 0, skip: 'tb' });
        B.bx(0, 0.12, 0, w, h, 0.03, '#15171a', S.paint, { ao: 0, lean: -0.05 });
        B.box(-w / 2 + 0.02, 0.14, 0.012, w / 2 - 0.02, 0.1 + h, 0.018, glow, S.glow, { ao: 0, lean: -0.044, skip: 'tnew' });
      });
    },
    // דלפק: בסיס שקוע, גוף, לוחות חיפוי, פס אור מתחת למשטח, משטח אבן. החזית ‎+z
    desk(x, z, w, d, yaw, { h = 1.05, body = '#d9d3c6', panel = '#9a6c42', pk = S.wood, top = '#3a3733', tk = S.marble, glow = '#ffdca0', n = 0, y = 0 } = {}) {
      B.at(x, y, z, yaw, () => {
        const W = w / 2, D = d / 2;
        B.box(-W + 0.05, 0, -D + 0.04, W - 0.05, 0.1, D - 0.06, '#1d1f22', S.metal, { skip: 't', ao: 0.85 });
        B.box(-W, 0.1, -D, W, h - 0.05, D - 0.03, body, S.paint, { skip: 't', ao: 0.5 });
        const N = n || Math.max(1, Math.round(w / 0.85)), pw = (w - 0.04) / N;
        for (let i = 0; i < N; i++) B.box(-W + 0.02 + i * pw + 0.01, 0.13, D - 0.03, -W + 0.02 + (i + 1) * pw - 0.01, h - 0.16, D, panel, pk, { skip: 'n', g: 1, ao: 0 });
        if (glow) B.box(-W + 0.02, h - 0.12, D - 0.03, W - 0.02, h - 0.08, D - 0.012, glow, S.glow, { skip: 'ntew' });
        B.box(-W - 0.04, h - 0.05, -D - 0.03, W + 0.04, h, D + 0.05, top, tk, { bot: true, ao: 0 });
      });
    },
    // כיסא (גב ב-‎-z)
    chair(x, z, yaw, seat = '#9c6b3f', k = S.wood, y = 0) {
      B.at(x, y, z, yaw, () => {
        B.bx(0, 0.43, 0, 0.44, 0.045, 0.44, seat, k, { ao: 0.45, bot: true });
        for (const e of [-1, 1]) { B.box(e * 0.2 - 0.018, 0, 0.17, e * 0.2 + 0.018, 0.43, 0.206, DARK, S.metal, { skip: 'tb' }); B.box(e * 0.2 - 0.018, 0, -0.21, e * 0.2 + 0.018, 0.86, -0.174, DARK, S.metal, { skip: 'b', lean: -0.05 }); }
        B.box(-0.2, 0.62, -0.225, 0.2, 0.88, -0.195, seat, k, { ao: 0, lean: -0.03 });
      });
    },
    // שולחן עגול של בית קפה
    roundTable(x, z, r = 0.55, top = '#7d5734', k = S.wood, h = 0.75) {
      B.lathe(x, 0, z, [[r * 0.55, 0, DARK, S.metal], [r * 0.5, 0.03, DARK, S.metal], [0.045, 0.06, DARK, S.metal], [0.045, h - 0.04, DARK, S.metal], [r * 0.96, h - 0.04], [r, h - 0.02], [r, h], [0, h]], 14, top, k, { ao: 0.65 });
    },
    // שורת מושבים של שדה תעופה: קורת פלדה, רגליים, מושב וגב מרופדים, משענות יד. face ‎+1 — מביטים דרומה (‎+z), ‎-1 — צפונה
    seats(x0, z, n, face, { seat = '#2b4a5e', alt = '#24303a', pitch = 0.62 } = {}) {
      const len = n * pitch;
      B.at(x0 + len / 2, 0, z, face > 0 ? 0 : Math.PI, () => {
        const X = -len / 2;
        B.box(X, 0.33, -0.05, X + len, 0.4, 0.05, '#4a5056', S.metal, { bot: true, ao: 0.5 });
        for (const lx of n > 9 ? [X + 0.35, 0, X + len - 0.35] : [X + 0.35, X + len - 0.35]) { B.bx(lx, 0.05, 0, 0.07, 0.28, 0.07, STEEL, S.chrome, { skip: 'tb', ao: 0 }); B.bx(lx, 0, 0, 0.08, 0.05, 0.56, STEEL, S.chrome); }
        for (let i = 0; i < n; i++) {
          const cx = X + pitch * (i + 0.5), cc = i % 5 === 3 ? alt : seat;
          B.box(cx - 0.265, 0.4, -0.23, cx + 0.265, 0.48, 0.25, cc, S.leather, { bot: true, ao: 0 });
          B.box(cx - 0.265, 0.5, -0.27, cx + 0.265, 0.94, -0.2, cc, S.leather, { ao: 0, lean: -0.1 });
        }
        for (let i = 0; i <= n; i += 1) { const ax = X + pitch * i; B.box(ax - 0.022, 0.64, -0.24, ax + 0.022, 0.67, 0.2, '#1c1e21', S.rubber, { ao: 0, bot: true }); B.box(ax - 0.012, 0.36, 0.1, ax + 0.012, 0.64, 0.13, STEEL, S.chrome, { ao: 0, skip: 'tb' }); }
      });
    },
    // עציץ גדול עם דקל ארקה: אגרטל, אדמה, כפות עלים מקושתות
    palm(x, z, s = 1, pot = '#4a4d50') {
      B.lathe(x, 0, z, [[0.36 * s, 0], [0.55 * s, 0.1], [0.62 * s, 0.62], [0.65 * s, 0.7], [0.58 * s, 0.7], [0.55 * s, 0.6, '#3a2c20', S.fabric], [0, 0.62]], 14, pot, S.stone, { ao: 0.85 });
      const rnd = (i) => { const q = Math.sin(i * 12.9898 + x * 3.1 + z) * 43758.5; return q - Math.floor(q); };
      for (let i = 0; i < 4; i++) { const a = i * 1.6 + 0.4, r = 0.12 * s; B.beam([x + Math.cos(a) * r, 0.6, z + Math.sin(a) * r], [x + Math.cos(a) * r * 2.4, (1.5 + rnd(i) * 0.5) * s, z + Math.sin(a) * r * 2.4], 0.045, '#6f7a3e', S.leaf); }
      for (let i = 0; i < 13; i++) {
        const a = i * 2.4 + rnd(i) * 0.6, up = 0.55 + rnd(i + 20) * 0.9, L = (0.95 + rnd(i + 40) * 0.5) * s, ca = Math.cos(a), sa = Math.sin(a), y0 = (1.35 + rnd(i + 7) * 0.5) * s, G = i % 3 === 0 ? '#5c8a3f' : i % 3 === 1 ? '#3f7034' : '#4d7d3a';
        const P = [0, 0.4, 0.75, 1].map((t) => [x + ca * L * t * (0.75 + 0.25 * (1 - up / 1.6)), y0 + up * s * t * (1.55 - t * 1.15), z + sa * L * t]);
        const Wd = [0.05, 0.2, 0.17, 0.015].map((w) => w * s);
        for (let q = 0; q < 3; q++) for (const e of [-1, 1]) {
          const p = P[q], r = P[q + 1], o0 = [p[0] - sa * e * Wd[q], p[1] - Wd[q] * 0.55, p[2] + ca * e * Wd[q]], o1 = [r[0] - sa * e * Wd[q + 1], r[1] - Wd[q + 1] * 0.55, r[2] + ca * e * Wd[q + 1]];
          const n = [ca * -0.3 - sa * e * 0.4, 0.85, sa * -0.3 + ca * e * 0.4];
          if (e > 0) B.quad(p, r, o1, o0, n, G, S.leaf, { both: true, flat: true, size: 0.5 }); else B.quad(o0, o1, r, p, n, G, S.leaf, { both: true, flat: true, size: 0.5 });
        }
      }
    },
    // שרך (kind 0: עלים צרים מקושתים) / צמח עלים רחבים (kind 1): כל עלה — שלושה קטעים מקופלים לאורך האמצע. בלי עציץ
    fern(x, y, z, s = 1, seed = 0, kind = 0) {
      const rnd = (i) => { const q = Math.sin(i * 12.9898 + seed * 37.7) * 43758.5; return q - Math.floor(q); }, N = kind ? 9 : 11;
      for (let i = 0; i < N; i++) {
        const a = i * 2.4 + rnd(i) * 0.5, L = (kind ? 0.5 : 0.62) * (0.75 + rnd(i + 20) * 0.5) * s, up = (kind ? 1.15 : 0.95) * (0.65 + rnd(i + 40) * 0.6), ca = Math.cos(a), sa = Math.sin(a), G = kind ? ['#1d4522', '#285428', '#173a1e'][i % 3] : ['#244d24', '#365f2e', '#1d4020'][i % 3];
        const P = [0, 0.4, 0.75, 1].map((t) => [x + ca * L * t, y + s * up * (t * 1.25 - t * t * (kind ? 0.7 : 1.0)), z + sa * L * t]), W = (kind ? [0.02, 0.13, 0.11, 0.008] : [0.02, 0.07, 0.055, 0.006]).map((w) => w * s);
        for (let q = 0; q < 3; q++) for (const e of [-1, 1]) {
          const p = P[q], r = P[q + 1], o0 = [p[0] - sa * e * W[q], p[1] + W[q] * 0.35, p[2] + ca * e * W[q]], o1 = [r[0] - sa * e * W[q + 1], r[1] + W[q + 1] * 0.35, r[2] + ca * e * W[q + 1]], n = [ca * -0.4 + sa * e * 0.35, 0.82, sa * -0.4 - ca * e * 0.35];
          if (e > 0) B.quad(p, r, o1, o0, n, G, S.leaf, { both: true, flat: true, size: 0.5 }); else B.quad(o0, o1, r, p, n, G, S.leaf, { both: true, flat: true, size: 0.5 });
        }
      }
    },
    // מכונת שתייה / חטיפים: גוף צבעוני, חלון מואר עם שורות מוצרים, לוח מקשים ופתח. pal — צבעי המוצרים
    vending(x, z, yaw, { body = '#1f4f86', pal = ['#c2333a', '#2e9e3e', '#e8b92b', '#2f7fbf'], pw = 0.09, y = 0 } = {}) {
      B.at(x, y, z, yaw, () => {
        B.box(-0.52, 0.06, -0.42, 0.52, 1.95, 0.36, body, S.carpaint, { ao: 0.9 }); B.box(-0.48, 0, -0.38, 0.48, 0.06, 0.32, '#17181a', S.metal);
        B.box(-0.46, 0.62, 0.36, 0.2, 1.84, 0.37, '#f4ead2', S.glow, { ao: 0, skip: 'n' });
        B.quiet(() => { for (let i = 0; i < 5; i++) { B.box(-0.45, 0.63 + i * 0.24, 0.37, 0.19, 0.645 + i * 0.24, 0.44, '#8d959b', S.metal, { bot: true }); B.box(-0.43, 0.645 + i * 0.24, 0.375, 0.17, 0.815 + i * 0.24, 0.43, pal[i % pal.length], S.packs, { g: pw, skip: 'nb' }); } });
        for (const e of [-0.48, 0.2]) B.box(e - 0.02, 0.6, 0.36, e + 0.02, 1.88, 0.46, '#22262b', S.metal, { ao: 0 }); B.box(-0.5, 1.84, 0.36, 0.22, 1.9, 0.46, '#22262b', S.metal, { ao: 0, bot: true }); B.box(-0.5, 0.58, 0.36, 0.22, 0.62, 0.46, '#22262b', S.metal, { ao: 0 });
        B.box(-0.4, 0.2, 0.36, 0.14, 0.46, 0.375, '#0c0d0f', S.rubber, { ao: 0 }); B.box(0.28, 1.1, 0.36, 0.46, 1.5, 0.375, '#15181c', S.glass, { ao: 0 }); B.box(0.3, 1.38, 0.375, 0.44, 1.47, 0.38, '#7be08f', S.glow, { ao: 0 }); B.box(0.31, 0.98, 0.36, 0.43, 1.03, 0.38, '#c9ced3', S.chrome, { ao: 0 });
      });
    },
    // ספה: בסיס, מושבים וגב מרופדים, משענות, רגלי עץ. החזית ‎+z
    sofa(x, z, yaw, w = 2.2, c = '#3f5a5f') {
      B.at(x, 0, z, yaw, () => {
        const W = w / 2, n = Math.max(1, Math.round((w - 0.4) / 0.75)), q = (w - 0.4) / n;
        B.box(-W, 0.12, -0.42, W, 0.32, 0.42, c, S.fabric, { bot: true, ao: 0.8 }); B.box(-W, 0.32, -0.45, W, 0.84, -0.22, c, S.fabric, { ao: 0, lean: -0.05 });
        for (let i = 0; i < n; i++) { const X = -W + 0.2 + i * q; B.box(X + 0.01, 0.32, -0.24, X + q - 0.01, 0.46, 0.44, c, S.fabric, { ao: 0 }); B.box(X + 0.03, 0.46, -0.26, X + q - 0.03, 0.8, -0.12, c, S.fabric, { ao: 0, lean: -0.05 }); }
        for (const e of [-1, 1]) { B.box(e * (W - 0.1) - 0.1, 0.12, -0.43, e * (W - 0.1) + 0.1, 0.62, 0.43, c, S.fabric, { ao: 0 }); for (const ez of [-0.34, 0.34]) B.bx(e * (W - 0.12), 0, ez, 0.05, 0.12, 0.05, '#8a5a34', S.wood); }
      });
    },
    // דוכן פרחים: מדרגות עץ עם דליים, זרים בכל הצבעים
    flowers(x, z, yaw) {
      B.at(x, 0, z, yaw, () => {
        const K = ['#d8433f', '#f2c43a', '#f4f0e6', '#c25a9a', '#e8823a', '#7a5ac2'];
        for (let r = 0; r < 3; r++) B.box(-1.5, 0, -0.75 + r * 0.42, 1.5, 0.78 - r * 0.28, -0.33 + r * 0.42, '#8a6242', S.planks, { ao: r === 2 ? 0.9 : 0 });
        B.quiet(() => { for (let r = 0; r < 3; r++) for (let i = 0; i < 6; i++) { const X = -1.24 + i * 0.5, Y = 0.78 - r * 0.28, Z = -0.54 + r * 0.42, c = K[(i * 2 + r) % 6]; B.lathe(X, Y, Z, [[0.09, 0], [0.13, 0.24], [0.11, 0.24, '#2c4a2a', S.leaf], [0, 0.25]], 8, '#aeb7bd', S.metal, { ao: 0 }); for (let q = 0; q < 7; q++) { const a = q * 2.4, R = q ? 0.12 : 0; B.ball(X + Math.cos(a) * R, Y + 0.42 + (q % 3) * 0.04, Z + Math.sin(a) * R, 0.062, c, S.fabric, 6); } B.lathe(X, Y + 0.24, Z, [[0.05, 0], [0.16, 0.16]], 7, '#2f5f2c', S.leaf, { ao: 0 }); } });
        for (const e of [-1.5, 1.5]) B.beam([e, 0, -0.7], [e, 2.5, -0.7], 0.06, '#5d3f28', S.wood);
        for (let i = 0; i < 6; i++) B.quad([-1.6 + i * 0.534, 2.25, 0.75], [-1.066 + i * 0.534, 2.25, 0.75], [-1.066 + i * 0.534, 2.55, -0.75], [-1.6 + i * 0.534, 2.55, -0.75], [0, 0.98, 0.2], i % 2 ? '#efe6d2' : '#3f8a5a', S.fabric, { both: true, flat: true });
      });
    },
    // מנורה תלויה: כבל ואהיל. top — גובה התקרה
    pendant(x, y, z, top, c = '#1f2226', r = 0.26) { B.beam([x, y + r, z], [x, top, z], 0.016, DARK, S.metal); B.lathe(x, y, z, [[0, 0.03, '#ffe2ae', S.glow], [r * 0.86, 0.03, '#ffe2ae', S.glow], [r, 0, c], [r * 0.7, r * 0.7, c], [0.05, r, c], [0, r * 1.02, c]], 14, c, S.carpaint, { ao: 0 }); },
    // מתקן מים קרים
    cooler(x, z, yaw) { B.at(x, 0, z, yaw, () => { B.box(-0.17, 0, -0.17, 0.17, 1.0, 0.17, '#dfe3e5', S.carpaint, { ao: 0.9 }); B.box(-0.11, 0.62, 0.17, 0.11, 0.86, 0.175, '#2a2e33', S.rubber, { ao: 0 }); for (const [e, c] of [[-0.05, '#2f7fbf'], [0.05, '#c2333a']]) B.bx(e, 0.78, 0.19, 0.03, 0.05, 0.04, c, S.paint); B.lathe(0, 1.0, 0, [[0.06, 0], [0.14, 0.08], [0.14, 0.38], [0, 0.42]], 12, '#7fb8d8', S.glass, { ao: 0 }); }); },
    // עמדת מיחזור: שלושה פתחים צבעוניים
    bin(x, z, yaw = 0) {
      B.at(x, 0, z, yaw, () => {
        B.box(-0.6, 0.05, -0.2, 0.6, 0.95, 0.2, '#767d83', S.metal); B.box(-0.62, 0.95, -0.22, 0.62, 1.0, 0.22, '#23272b', S.metal, { ao: 0 });
        [['#2f6f9e'], ['#3f8a4a'], ['#c08a24']].forEach(([cc], i) => { const X = -0.4 + i * 0.4; B.box(X - 0.17, 0.12, 0.2, X + 0.17, 0.62, 0.215, cc, S.carpaint, { ao: 0, skip: 'n' }); B.box(X - 0.13, 0.7, 0.2, X + 0.13, 0.85, 0.212, '#0e0f10', S.rubber, { ao: 0, skip: 'n' }); });
      });
    },
    // עגלת מזוודות: סל שטוח, מסגרת צינורות, ידית אדומה, גלגלים
    trolley(x, z, yaw = 0, y = 0) {
      B.at(x, y, z, yaw, () => {
        B.box(-0.27, 0.17, -0.42, 0.27, 0.2, 0.36, '#8f979d', S.metal, { bot: true, ao: 0.55 }); B.box(-0.27, 0.2, 0.33, 0.27, 0.34, 0.36, STEEL, S.chrome, { ao: 0 });
        for (const e of [-0.26, 0.26]) { B.beam([e, 0.18, -0.4], [e, 1.0, -0.54], 0.03, STEEL, S.chrome); B.bx(e, 0, 0.26, 0.04, 0.13, 0.13, '#17181a', S.rubber, { ao: 0 }); B.bx(e, 0, -0.32, 0.04, 0.13, 0.13, '#17181a', S.rubber, { ao: 0 }); }
        B.box(-0.29, 0.98, -0.57, 0.29, 1.03, -0.52, '#b02a2a', S.rubber, { bot: true, ao: 0 }); B.box(-0.25, 0.6, -0.5, 0.25, 0.82, -0.475, '#24507a', S.paint, { ao: 0 });
      });
    },
    // עמוד תור
    post(x, z) { B.lathe(x, 0, z, [[0.17, 0], [0.16, 0.035], [0.028, 0.06], [0.028, 0.9], [0.042, 0.91], [0.042, 0.97], [0, 0.98]], 8, STEEL, S.chrome); },
    // מתלה מדפים עם מוצרים: רוחב w לאורך x, גב ב-‎-z. rows: [[צבע, רוחב אריזה, גובה]…] לכל מדף
    rack(x, z, w, yaw, { d = 0.42, h = 2.3, lv = 4, frame = '#6b4a2e', k = S.wood, rows = null, pal = ['#a33', '#357', '#383', '#c93'], pw = 0.16, kind = S.packs, back = '#4a3526', light = true, y = 0, seg = 1.3, ph = 0.72 } = {}) {
      B.at(x, y, z, yaw, () => {
        const W = w / 2, st = (h - 0.3) / lv;
        B.box(-W, 0, -d / 2, W, 0.14, d / 2, '#24211e', S.wood, { skip: 'nt', ao: 0.9 });
        B.box(-W, 0.14, -d / 2, W, h, -d / 2 + 0.03, back, k, { skip: 'nt', ao: 0 });
        for (const e of [-1, 1]) B.box(e * W - (e > 0 ? 0.04 : 0), 0, -d / 2, e * W + (e > 0 ? 0 : 0.04), h, d / 2, frame, k, { ao: 0 });
        B.box(-W, h, -d / 2, W, h + 0.06, d / 2, frame, k, { ao: 0, bot: true });
        B.quiet(() => {
          for (let l = 0; l < lv; l++) {
            const yy = 0.16 + l * st;
            B.box(-W + 0.04, yy, -d / 2 + 0.03, W - 0.04, yy + 0.03, d / 2, frame, k, { skip: 'new', bot: yy > 1.2 });
            B.box(-W + 0.04, yy - 0.012, d / 2, W - 0.04, yy + 0.035, d / 2 + 0.008, '#e9e2d2', S.paint, { skip: 'new' });
            const N = Math.max(1, Math.round((w - 0.1) / seg)), sw = (w - 0.12) / N;
            for (let i = 0; i < N; i++) { const r = rows ? rows[(i + l * 2) % rows.length] : [pal[(i * 3 + l * 5) % pal.length], pw, ph]; const X = -W + 0.06 + i * sw; B.box(X + 0.01, yy + 0.03, -d / 2 + 0.05, X + sw - 0.01, yy + 0.03 + st * (r[2] || ph), d / 2 - 0.05, r[0], kind, { g: r[1] || pw, skip: 'new' }); }
          }
          if (light) B.box(-W + 0.05, h - 0.03, d / 2 - 0.05, W - 0.05, h - 0.005, d / 2 - 0.02, '#ffe6b8', S.glow, { bot: true, skip: 'new' });
        });
      });
    },
  };
  return F;
}
