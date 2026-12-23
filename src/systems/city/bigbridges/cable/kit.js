// גשר המיתרים — כלי הבנייה ושני החומרים (נבנים פעם אחת בטעינה; גם הפירוט הקרוב משתמש בהם — בלי שיידר חדש תוך כדי משחק):
//  · body  — פלדה/בטון לבנים: MeshStandard עם צבע קודקוד, ‏aGlow (שטיפת האור של הלילה, אפויה) ו-aU (דקים של המעבר).
//  · lines — מיתרים, מאחזי יד ופסי לד: סרט שפונה למצלמה, ברוחב של ~1.2 פיקסל לפחות ועם קצה רך בשיידר — קו דק ונקי
//            גם ב-low בלי החלקת קצוות (אין הבהוב). אותה תוכנית מציירת גם לוחות זכוכית (aS.z < 0).
import * as THREE from 'three';
import { U } from '../../materials.js';

export const hex = (h, k = 1) => { const c = new THREE.Color(h); return [c.r * k, c.g * k, c.b * k]; };
export const mix3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
export const PAL = {
  white: hex('#F1F3F4'), white2: hex('#DDE1E4'), shade: hex('#AEB5BB'), slab: hex('#8B9095'), slabD: hex('#6F7479'), rail: hex('#4F545A'),
  wood: hex('#B08A62'), woodD: hex('#94714F'), steel: hex('#AEB6BC'), steelD: hex('#596168'), stone: hex('#D9CDB4'), stoneD: hex('#BFB296'),
  green: hex('#5E7A46'), lampOff: hex('#E9E4D6'), dark: hex('#2B3034'),
  warm: [1.0, 0.80, 0.53], cool: [0.50, 0.72, 1.0], ice: [0.72, 0.86, 1.0], red: [1.0, 0.10, 0.05],
};
const GK = 4; // קנה המידה של aGlow (0..4 בתוך בית אחד)
const Z3 = [0, 0, 0];

// מאגר גדל של משולשים: מיקום, נורמל, צבע, זוהר, u
export class Body {
  constructor(cap = 2048) { this.cap = cap; this.n = 0; this.p = new Float32Array(cap * 3); this.m = new Int8Array(cap * 4); this.c = new Uint8Array(cap * 4); this.g = new Uint8Array(cap * 4); this.u = new Float32Array(cap); }
  _grow() {
    const g = (a, T, k) => { const b = new T(this.cap * 2 * k); b.set(a); return b; };
    this.p = g(this.p, Float32Array, 3); this.m = g(this.m, Int8Array, 4); this.c = g(this.c, Uint8Array, 4); this.g = g(this.g, Uint8Array, 4); this.u = g(this.u, Float32Array, 1);
    this.cap *= 2;
  }
  _v(p, nx, ny, nz, c, gl, u) {
    if (this.n >= this.cap) this._grow();
    const i = this.n++, a = i * 3, b = i * 4;
    this.p[a] = p[0]; this.p[a + 1] = p[1]; this.p[a + 2] = p[2];
    this.m[b] = nx * 127; this.m[b + 1] = ny * 127; this.m[b + 2] = nz * 127;
    // הצבע נשמר כשורש (דיוק טוב יותר בכהים); השיידר מעלה בריבוע
    for (let k = 0; k < 3; k++) { this.c[b + k] = Math.min(255, Math.sqrt(Math.max(0, c[k])) * 255); this.g[b + k] = Math.min(255, (Math.max(0, gl[k]) / GK) * 255); }
    this.c[b + 3] = 255; this.g[b + 3] = 255;
    this.u[i] = u;
  }
  // מרובע שפונה לכיוון dir. ‏o: { g: זוהר אחיד | [ga,gb,gc,gd], cs: צבע לכל פינה, u: [ua,ub,uc,ud] }
  quad(a, b, c, d, col, dir, o) {
    const ux = c[0] - a[0], uy = c[1] - a[1], uz = c[2] - a[2], wx = d[0] - b[0], wy = d[1] - b[1], wz = d[2] - b[2];
    let nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx;
    const l = Math.hypot(nx, ny, nz); if (l < 1e-9) return;
    nx /= l; ny /= l; nz /= l;
    const f = nx * dir[0] + ny * dir[1] + nz * dir[2] < 0;
    if (f) { nx = -nx; ny = -ny; nz = -nz; }
    const G = o && o.g, gs = G ? (Array.isArray(G[0]) ? G : [G, G, G, G]) : [Z3, Z3, Z3, Z3];
    const cs = o && o.cs ? o.cs : [col, col, col, col], us = o && o.u ? o.u : [0, 0, 0, 0], V = [a, b, c, d];
    const idx = f ? [0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3];
    for (const i of idx) this._v(V[i], nx, ny, nz, cs[i], gs[i], us[i]);
  }
  tri(a, b, c, col, dir, g = Z3) { this.quad(a, b, c, c, col, dir, { g }); this._drop(); }
  _drop() { this.n -= 3; } // מרובע מנוון: המשולש השני ריק
  // תיבה מסובבת (ang — כיוון הציר הארוך w ב-xz). ‏skip: 't' בלי גג, 'b' בלי תחתית
  box(x, y0, z, w, d, h, ang, col, o = {}) {
    const c = Math.cos(ang), s = Math.sin(ang), W = w / 2, D = d / 2, y1 = y0 + h;
    const P = (a, b, y) => [x + a * c - b * s, y, z + a * s + b * c];
    const g = o.g ? { g: o.g } : undefined;
    this.quad(P(-W, D, y0), P(W, D, y0), P(W, D, y1), P(-W, D, y1), col, [-s, 0, c], g);
    this.quad(P(-W, -D, y0), P(W, -D, y0), P(W, -D, y1), P(-W, -D, y1), col, [s, 0, -c], g);
    this.quad(P(W, -D, y0), P(W, D, y0), P(W, D, y1), P(W, -D, y1), col, [c, 0, s], g);
    this.quad(P(-W, -D, y0), P(-W, D, y0), P(-W, D, y1), P(-W, -D, y1), col, [-c, 0, -s], g);
    if (!o.noTop) this.quad(P(-W, -D, y1), P(W, -D, y1), P(W, D, y1), P(-W, D, y1), o.top || col, [0, 1, 0], o.gt ? { g: o.gt } : g);
    if (!o.noBot) this.quad(P(-W, -D, y0), P(W, -D, y0), P(W, D, y0), P(-W, D, y0), col, [0, -1, 0], g);
  }
  // קורה/מוט בין שתי נקודות: n צלעות, רדיוס בכל קצה
  rod(a, b, r0, r1, n, col, o = {}) {
    let dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2]; const L = Math.hypot(dx, dy, dz) || 1; dx /= L; dy /= L; dz /= L;
    let ux, uy, uz; if (Math.abs(dy) > 0.9) { ux = 1; uy = 0; uz = 0; } else { ux = 0; uy = 1; uz = 0; }
    let vx = dy * uz - dz * uy, vy = dz * ux - dx * uz, vz = dx * uy - dy * ux; const l = Math.hypot(vx, vy, vz) || 1; vx /= l; vy /= l; vz /= l;
    ux = vy * dz - vz * dy; uy = vz * dx - vx * dz; uz = vx * dy - vy * dx;
    const ph = o.ph || 0, sq = o.sq || 1; // sq — פחיסות
    for (let i = 0; i < n; i++) {
      const A = (i / n) * Math.PI * 2 + ph, B = ((i + 1) / n) * Math.PI * 2 + ph, M = (A + B) / 2;
      const q = (p, r, t) => { const c = Math.cos(t) * r, s = Math.sin(t) * r * sq; return [p[0] + ux * c + vx * s, p[1] + uy * c + vy * s, p[2] + uz * c + vz * s]; };
      const c = Math.cos(M), s = Math.sin(M) / sq;
      this.quad(q(a, r0, A), q(a, r0, B), q(b, r1, B), q(b, r1, A), col, [ux * c + vx * s, uy * c + vy * s, uz * c + vz * s], o.g ? { g: [o.g, o.g, o.g1 || o.g, o.g1 || o.g] } : undefined);
      if (o.cap) this.tri(b, q(b, r1, A), q(b, r1, B), col, [dx, dy, dz], o.g1 || o.g || Z3);
    }
  }
  disc(x, y, z, r, n, col, o = {}) { for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2, b = ((i + 1) / n) * Math.PI * 2; this.quad([x, y, z], [x + Math.cos(a) * r, y, z + Math.sin(a) * r], [x + Math.cos(b) * r, y, z + Math.sin(b) * r], [x, y, z], col, [0, 1, 0], { g: [o.g0 || Z3, o.g1 || Z3, o.g1 || Z3, o.g0 || Z3] }); this._drop(); } }
  *steps() {
    const g = new THREE.BufferGeometry(), n = this.n;
    g.setAttribute('position', new THREE.BufferAttribute(this.p.slice(0, n * 3), 3)); yield;
    g.setAttribute('normal', new THREE.BufferAttribute(this.m.slice(0, n * 4), 4, true));
    g.setAttribute('color', new THREE.BufferAttribute(this.c.slice(0, n * 4), 4, true)); yield;
    g.setAttribute('aGlow', new THREE.BufferAttribute(this.g.slice(0, n * 4), 4, true));
    g.setAttribute('aU', new THREE.BufferAttribute(this.u.slice(0, n), 1)); yield;
    g.computeBoundingSphere(); g.computeBoundingBox();
    return g;
  }
  build() { const it = this.steps(); let r = it.next(); while (!r.done) r = it.next(); return r.value; }
}

// סרטים ולוחות (חומר lines)
export class Lines {
  constructor() { this.a = []; this.b = []; this.s = []; this.c = []; this.g = []; }
  _p(a, b, side, t, r, c, g) { this.a.push(a[0], a[1], a[2]); this.b.push(b[0], b[1], b[2]); this.s.push(side, t, r); this.c.push(c[0], c[1], c[2]); this.g.push(g[0], g[1], g[2]); }
  // קו מ-a ל-b ברדיוס r (מ'); ‏g0/g1 — אור הלילה בקצוות
  line(a, b, r, col, g0 = Z3, g1 = g0, seg = 1) {
    for (let i = 0; i < seg; i++) {
      const t0 = i / seg, t1 = (i + 1) / seg, A = mix3(a, b, t0), B = mix3(a, b, t1), G0 = mix3(g0, g1, t0), G1 = mix3(g0, g1, t1);
      const v = [[-1, 0], [1, 0], [1, 1], [-1, 0], [1, 1], [-1, 1]];
      for (const [s, t] of v) this._p(A, B, s, t, r, col, t ? G1 : G0);
    }
  }
  // לוח זכוכית: a,b למטה, c,d למעלה; op — אטימות, אור לילה למטה/למעלה
  panel(a, b, c, d, col, op, gLo = Z3, gHi = Z3) {
    for (const [p, g] of [[a, gLo], [b, gLo], [c, gHi], [a, gLo], [c, gHi], [d, gHi]]) this._p(p, p, 0, 0, -op, col, g);
  }
  get tris() { return this.a.length / 9; }
  build(radiusPad = 0) {
    const g = new THREE.BufferGeometry(), F = (a, n) => new THREE.BufferAttribute(new Float32Array(a), n);
    const U8 = (a, k, sq) => { const n = a.length / 3, o = new Uint8Array(n * 4); for (let i = 0; i < n; i++) { for (let j = 0; j < 3; j++) { const v = Math.max(0, a[i * 3 + j]); o[i * 4 + j] = Math.min(255, (sq ? Math.sqrt(v) : v / k) * 255); } o[i * 4 + 3] = 255; } return new THREE.BufferAttribute(o, 4, true); };
    g.setAttribute('position', F(this.a, 3)); g.setAttribute('aB', F(this.b, 3)); g.setAttribute('aS', F(this.s, 3));
    g.setAttribute('aCol', U8(this.c, 1, true)); g.setAttribute('aGlow', U8(this.g, GK, false));
    g.computeBoundingSphere(); g.boundingSphere.radius += radiusPad;
    return g;
  }
}

export function makeBody() {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.46, metalness: 0.0 });
  m.name = 'cable-body';
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uNight = U.uNight; sh.uniforms.uSkyHorC = U.uSkyHor;
    sh.vertexShader = 'attribute vec4 aGlow; attribute float aU; varying vec3 vGl; varying float vU;\n' + sh.vertexShader
      .replace('#include <color_vertex>', '#include <color_vertex>\nvColor.rgb *= vColor.rgb; vGl = aGlow.rgb * 4.0; vU = aU;');
    sh.fragmentShader = 'uniform float uNight; uniform vec3 uSkyHorC; varying vec3 vGl; varying float vU;\n' + sh.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
        if (vU > 0.0) { // דק: לוחות של 16 ס"מ (נמוגים לממוצע כשהם קטנים מפיקסל)
          float pu = vU / 0.16, aw = fwidth(pu), f = abs(fract(pu) - 0.5);
          float gap = smoothstep(0.44 - aw, 0.44 + aw, f), k = 1.0 - smoothstep(0.35, 0.9, aw);
          float tone = 0.9 + 0.2 * fract(sin(floor(pu) * 12.9898) * 43758.5453);
          diffuseColor.rgb *= mix(0.94, tone * (1.0 - 0.55 * gap), k);
        }`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        totalEmissiveRadiance += vGl * uNight + diffuseColor.rgb * (uNight * vec3(0.030, 0.036, 0.055) + (1.0 - uNight) * mix(vec3(dot(uSkyHorC, vec3(0.333))), uSkyHorC, 0.35) * 0.27); // פלדה לבנה: גם הצד המוצל נשאר בהיר (אור מוחזר מהמים ומהשמיים)`);
  };
  m.customProgramCacheKey = () => 'tc3d-cable-body';
  return m;
}

const LV = /* glsl */`
#include <common>
#include <fog_pars_vertex>
#include <logdepthbuf_pars_vertex>
attribute vec3 aB; attribute vec3 aS; attribute vec4 aCol; attribute vec4 aGlow;
uniform vec2 uRes; uniform vec3 uSun;
varying vec3 vC; varying vec3 vG; varying vec3 vW; // vW: (מרחק מהציר, חצי רוחב, כיסוי) — בפיקסלים
varying float vL;
void main() {
  vC = aCol.rgb * aCol.rgb; vG = aGlow.rgb * 4.0;
  vec3 dir = aB - position; float dl = length(dir);
  float ds = dl > 1e-4 ? dot(dir / dl, normalize(uSun)) : 0.3;
  vL = sqrt(max(0.0, 1.0 - ds * ds));
  vec4 a = modelViewMatrix * vec4(position, 1.0), b = modelViewMatrix * vec4(aB, 1.0);
  vec4 mvPosition;
  if (aS.z < 0.0) { // לוח
    mvPosition = a; gl_Position = projectionMatrix * a; vW = vec3(0.0, -1.0, -aS.z);
  } else {
    const float N = -0.45;
    if (a.z > N && b.z > N) { mvPosition = vec4(0.0, 0.0, -1.0, 1.0); gl_Position = vec4(3.0, 3.0, 0.5, 1.0); vW = vec3(0.0); }
    else {
      if (a.z > N) a = mix(a, b, (a.z - N) / (a.z - b.z)); else if (b.z > N) b = mix(b, a, (b.z - N) / (b.z - a.z));
      vec4 ca = projectionMatrix * a, cb = projectionMatrix * b;
      vec2 d = (cb.xy / cb.w - ca.xy / ca.w) * uRes; float l = length(d); d = l > 1e-4 ? d / l : vec2(1.0, 0.0);
      mvPosition = aS.y > 0.5 ? b : a; gl_Position = aS.y > 0.5 ? cb : ca;
      float hp = aS.z * projectionMatrix[1][1] * uRes.y * 0.5 / max(0.1, -mvPosition.z);
      float hw = max(hp, 0.62), ex = hw + 0.75;
      vW = vec3(aS.x * ex, hw, 0.10 + 0.90 * pow(clamp(hp / 0.62, 0.0, 1.0), 0.7)); // מיתר דק מפיקסל — דהוי לפי הכיסוי האמיתי: מרחוק המניפה היא צעיף עדין ולא משולש מלא
      gl_Position.xy += vec2(-d.y, d.x) * aS.x * ex * 2.0 / uRes * gl_Position.w;
    }
  }
  #include <logdepthbuf_vertex>
  #include <fog_vertex>
}`;
const LF = /* glsl */`
#include <common>
#include <fog_pars_fragment>
#include <logdepthbuf_pars_fragment>
uniform float uNight; uniform vec3 uSunCol; uniform vec3 uSkyHor; uniform vec3 uSkyTop; uniform vec3 uSun;
varying vec3 vC; varying vec3 vG; varying vec3 vW; varying float vL;
void main() {
  #include <logdepthbuf_fragment>
  float a; vec3 c;
  float day = (1.0 - uNight) * smoothstep(-0.05, 0.25, uSun.y);
  vec3 amb = mix(uSkyHor, uSkyTop, 0.5) * mix(0.78, 0.10, uNight);
  if (vW.y < 0.0) { a = vW.z; c = vC * (amb + uSunCol * 0.35 * day) + vG * uNight; a = clamp(a + max(vG.r, vG.b) * uNight * 0.28, 0.0, 0.85); }
  else { a = clamp(vW.y + 0.5 - abs(vW.x), 0.0, 1.0) * vW.z; c = vC * (amb + uSunCol * vL * 0.9 * day) + vG * uNight;
    float th = day * (1.0 - smoothstep(0.9, 2.6, vW.y)); c *= mix(vec3(1.0), vec3(0.20, 0.24, 0.31), th); a = min(1.0, a * (1.0 + 0.45 * th)); // מיתר דק מרחוק ביום: כהה מהשמיים, אחרת הוא נעלם מולם
    float rr = clamp(vW.x / max(vW.y, 0.01), -1.0, 1.0); c *= mix(1.0, 0.70 + 0.42 * sqrt(max(0.0, 1.0 - (rr - 0.35) * (rr - 0.35) * 0.55)), smoothstep(1.5, 4.0, vW.y)); } // קרוב — עגול
  if (a < 0.004) discard;
  gl_FragColor = vec4(c, a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}`;
const _vp = new THREE.Vector4();
export function makeLines() {
  const uRes = { value: new THREE.Vector2(1280, 720) };
  const m = new THREE.ShaderMaterial({
    uniforms: { ...THREE.UniformsUtils.merge([THREE.UniformsLib.fog]), uRes, uNight: U.uNight, uSun: U.uSun, uSunCol: U.uSunCol, uSkyHor: U.uSkyHor, uSkyTop: U.uSkyTop },
    vertexShader: LV, fragmentShader: LF, transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true, fog: true,
  });
  m.name = 'cable-lines';
  m.userData.before = (r) => { r.getCurrentViewport(_vp); if (_vp.z > 0) uRes.value.set(_vp.z, _vp.w); m.uniformsNeedUpdate = true; };
  return m;
}
export function mesh(geo, mat, name, shadow = false) {
  const o = new THREE.Mesh(geo, mat);
  o.name = name; o.matrixAutoUpdate = false; o.castShadow = shadow; o.receiveShadow = shadow;
  o.userData.tcShadowSet = true;
  if (mat.userData.before) { o.onBeforeRender = mat.userData.before; o.renderOrder = 6; }
  return o;
}
