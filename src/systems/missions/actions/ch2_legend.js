// (פרק 2, m10 "האגדה") המלח הזקן מנשה מספר — והסיפור נראה: "הנשר", הסערה, המגדלור שכבה, הסלעים, והספינה ששוקעת.
// סוג שלב חדש: { type:'legend', lines:[…] } — שורה אחת בכל פעם (E.say), ולכל שורה "פעימה" (beat) משלה עם כמה שוטים.
//
// איך זה בנוי:
//  · הבמה — קבוצה אחת (jobs/fx.js sceneGroup) סביב השחקן, בשכבת three משלה (LEGEND_LAYER) דרך render.setInterior: המצלמה רואה
//    רק את הבמה, כך שהעיר המודרנית לא מופיעה ולא מצוירת בכלל. לא נוגעים בשעה, במזג האוויר ובאורות של המשחק.
//  · הכול טהור לפי הזמן: compute(beat, t) → תמונה מלאה (ספינה, ים, אור, מצלמה). לכן דילוג, קפיצה וצילום תמיד נכונים.
//  · הציור זול (Intel HD): חומר מוצק אחד בשיידר קצר משלנו (צבעי קודקודים, ירח/שמש, ארבעה פנסים, ברק), ים (רשת עם גלים בשיידר,
//    אותה נוסחה ב-JS לציפה של הספינה), כיפת שמיים, אלומה, גשם, רסס והילות. ~11 קריאות ציור, בלי אורות חיים ובלי צללים.
//  · החשיפה של המשחק משתנה לפי השעה — מחלקים בה, כך שהסצנה נראית אותו דבר ביום ובלילה, ב-low וב-high.
//  · התזמון — לפי ההקלטות (m10.03–m10.05); כשהשמע כבוי הדיבור קצר יותר, והסצנה מתקצרת איתו (rate).
import * as THREE from 'three';
import { sceneGroup, addFx, removeFx } from '../jobs/fx.js';

export const LEGEND_LAYER = 9; // 7 — הטרמינל, 8 — הקניון והמוסך, 10+ — שכבות הצל
const TAU = Math.PI * 2;
const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const ss = (a, b, t) => { const x = clamp((t - a) / (b - a)); return x * x * (3 - 2 * x); };
// אקראי קבוע (הבמה נראית אותו דבר בכל פעם)
function rngOf(seed) { let s = seed >>> 0; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// ===== הים: אותה נוסחה בשיידר וב-JS (הספינה צפה על מה שרואים) =====
// [אורך גל, גובה, כיוון x, כיוון z, מופע]
const WAVES = [[74, 1.75, 0.35, 0.94, 0], [47, 1.05, -0.5, 0.87, 1.7], [27, 0.55, 0.85, 0.53, 4.1], [13.5, 0.24, -0.2, 0.98, 2.6]]
  .map(([l, a, x, z, p]) => { const n = Math.hypot(x, z); return { k: TAU / l, a, x: x / n, z: z / n, w: Math.sqrt(9.8 * TAU / l) * 0.85, p }; });
function waveH(x, z, t, sea) {
  let h = 0;
  for (const w of WAVES) { const s = 0.5 + 0.5 * Math.sin(w.k * (w.x * x + w.z * z) - w.w * t + w.p); h += w.a * (2 * s * s - 0.75); }
  return h * sea;
}
const F = (v) => { const s = String(Math.round(v * 1e5) / 1e5); return /[.e]/.test(s) ? s : s + '.0'; };
const GLSL_WAVE = `
vec3 wave(vec2 p, float t){
  vec3 r = vec3(0.0); float f, s;
  ${WAVES.map((w) => `f = ${F(w.k)}*(${F(w.x)}*p.x+${F(w.z)}*p.y) - ${F(w.w)}*t + ${F(w.p)}; s = 0.5+0.5*sin(f);
  r.x += ${F(w.a)}*(2.0*s*s-0.75); f = ${F(2 * w.a * w.k)}*s*cos(f); r.y += f*${F(w.x)}; r.z += f*${F(w.z)};`).join('\n  ')}
  return r;
}`;
// השמיים בלי עננים — משמשים גם לערפל ולהשתקפות בים, ולכן אין תפר באופק
const GLSL_SKY = `
uniform float uDawn, uFlash, uDim, uExp;
uniform vec3 uKey, uFlashDir;
vec3 skyBase(vec3 d){
  float h = clamp(d.y, 0.0, 1.0), m = max(dot(d, uKey), 0.0);
  float up = 1.0 - exp(-h*5.0);
  vec3 night = mix(vec3(0.030,0.052,0.082), vec3(0.0035,0.007,0.016), up) + vec3(0.075,0.125,0.165)*(m*m*m*0.35 + pow(m, 24.0)*0.5);
  vec3 dawn = mix(vec3(0.40,0.155,0.060), vec3(0.030,0.034,0.070), 1.0-exp(-h*3.4)) + vec3(1.0,0.42,0.12)*(m*m*m*m*0.28 + pow(m, 60.0)*1.1);
  vec3 c = mix(night, dawn, uDawn) * uDim;
  float fl = max(dot(d, uFlashDir), 0.0);
  return c + uFlash*vec3(0.42,0.55,0.80)*(0.035 + 0.42*fl*fl*fl*fl);
}`;
const OUT = `
  gl_FragColor.rgb *= uExp;
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  gl_FragColor.rgb += (fract(52.9829189*fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5)/200.0;
`; // השורה האחרונה: רעש זעיר — בלי פסים בשמיים הכהים

// טקסטורת רעש אחת (חוזרת על עצמה): R,G — שיפוע (אדוות), B — קצף, A — ענן
function noiseTexture() {
  const N = 256, r = rngOf(9173), out = new Uint8Array(N * N * 4), H = new Float32Array(N * N);
  const oct = (cells) => {
    const g = new Float32Array(cells * cells).map(() => r());
    return (x, y) => {
      const u = (x / N) * cells, v = (y / N) * cells, i = Math.floor(u), j = Math.floor(v);
      const fx = u - i, fy = v - j, a = fx * fx * (3 - 2 * fx), b = fy * fy * (3 - 2 * fy), i1 = (i + 1) % cells, j1 = (j + 1) % cells;
      return lerp(lerp(g[j * cells + i], g[j * cells + i1], a), lerp(g[j1 * cells + i], g[j1 * cells + i1], a), b);
    };
  };
  const O = [oct(4), oct(8), oct(16), oct(32), oct(64)], C = [oct(16), oct(32), oct(64)];
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    let h = 0, a = 0.5;
    for (const o of O) { h += o(x, y) * a; a *= 0.5; }
    H[y * N + x] = h;
    const c = 1 - Math.abs(C[0](x, y) * 2 - 1) * 0.5 - Math.abs(C[1](x, y) * 2 - 1) * 0.32 - Math.abs(C[2](x, y) * 2 - 1) * 0.3;
    const k = (y * N + x) * 4;
    out[k + 2] = clamp(c) * 255; out[k + 3] = clamp((h - 0.2) / 0.58) * 255;
  }
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const k = (y * N + x) * 4;
    out[k] = clamp(0.5 + (H[y * N + ((x + 1) % N)] - H[y * N + ((x + N - 1) % N)]) * 5) * 255;
    out[k + 1] = clamp(0.5 + (H[((y + 1) % N) * N + x] - H[((y + N - 1) % N) * N + x]) * 5) * 255;
  }
  const t = new THREE.DataTexture(out, N, N);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true;
  return t;
}

// ציורי הבד: סמל הנשר (על המפרש), השם, המפה ויומן הספינה — הכול בקוד
function paintAtlas() {
  const cv = document.createElement('canvas');
  cv.width = cv.height = 1024;
  const g = cv.getContext('2d');
  // --- הנשר (512×512): כנפיים פרושות, שבע אברות בכל צד, זנב, ראש שפונה הצידה ---
  g.save(); g.translate(256, 262); g.fillStyle = '#5a1a12'; g.strokeStyle = '#5a1a12';
  g.lineWidth = 9; g.beginPath(); g.arc(0, 0, 238, 0, TAU); g.stroke();
  g.lineWidth = 3; g.beginPath(); g.arc(0, 0, 224, 0, TAU); g.stroke();
  for (const s of [-1, 1]) {
    g.save(); g.scale(s, 1);
    g.beginPath(); g.moveTo(14, -58); g.bezierCurveTo(60, -120, 120, -150, 188, -128); g.bezierCurveTo(150, -110, 118, -70, 96, -26); g.bezierCurveTo(70, 6, 40, 20, 12, 26); g.closePath(); g.fill();
    for (let i = 0; i < 8; i++) {
      const a = -0.36 + i * 0.2, L = 196 - i * 13, x0 = 58 - i * 3, y0 = -66 + i * 7;
      g.save(); g.translate(x0, y0); g.rotate(a); g.beginPath(); g.moveTo(0, -10); g.quadraticCurveTo(L * 0.6, -17, L - 34, 0); g.quadraticCurveTo(L * 0.6, 15, 0, 11); g.closePath(); g.fill(); g.restore();
    }
    for (let i = 0; i < 3; i++) { g.save(); g.translate(6 + i * 7, 60); g.rotate(1.35 - i * 0.24); g.beginPath(); g.ellipse(58, 0, 62, 11, 0, 0, TAU); g.fill(); g.restore(); }
    g.lineWidth = 9; g.beginPath(); g.moveTo(18, 62); g.lineTo(44, 100); g.moveTo(44, 100); g.lineTo(66, 104); g.moveTo(44, 100); g.lineTo(52, 122); g.moveTo(44, 100); g.lineTo(34, 120); g.stroke();
    g.restore();
  }
  g.beginPath(); g.ellipse(0, 0, 33, 82, 0, 0, TAU); g.fill();
  g.beginPath(); g.moveTo(-24, -58); g.bezierCurveTo(-30, -120, -8, -148, 24, -140); g.bezierCurveTo(44, -138, 60, -124, 62, -104); g.bezierCurveTo(48, -112, 38, -110, 30, -100); g.bezierCurveTo(30, -84, 28, -70, 24, -56); g.closePath(); g.fill();
  g.globalCompositeOperation = 'destination-out'; g.beginPath(); g.arc(17, -121, 5.5, 0, TAU); g.fill(); g.globalCompositeOperation = 'source-over';
  g.restore();
  // --- השם (512×128) ---
  g.fillStyle = '#1c120b'; g.fillRect(0, 512, 512, 128);
  g.strokeStyle = '#c8963c'; g.lineWidth = 7; g.strokeRect(10, 522, 492, 108);
  g.fillStyle = '#e2b354'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = 'rtl';
  g.font = 'bold 92px "Frank Ruhl Libre", "David", "Times New Roman", serif'; g.fillText('הנשר', 256, 582);
  // --- המפה (512×384) ---
  const r = rngOf(77);
  g.save(); g.translate(512, 0); g.beginPath(); g.rect(0, 0, 512, 384); g.clip();
  g.fillStyle = '#cda970'; g.fillRect(0, 0, 512, 384);
  for (let i = 0; i < 90; i++) { g.fillStyle = `rgba(${r() < 0.5 ? '96,58,20' : '240,212,150'},${0.03 + r() * 0.05})`; g.beginPath(); g.ellipse(r() * 512, r() * 384, 10 + r() * 60, 6 + r() * 34, r() * 3, 0, TAU); g.fill(); }
  g.strokeStyle = 'rgba(84,48,16,0.28)'; g.lineWidth = 1;
  for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU; g.beginPath(); g.moveTo(128, 268); g.lineTo(128 + Math.cos(a) * 640, 268 + Math.sin(a) * 640); g.stroke(); }
  const coast = [[512, 40], [430, 58], [372, 44], [330, 78], [348, 122], [310, 150], [330, 196], [388, 214], [402, 262], [360, 292], [388, 340], [430, 384]];
  const line = (d) => { g.beginPath(); coast.forEach(([x, y], i) => (i ? g.lineTo(x - d + (r() - 0.5) * 5, y + (r() - 0.5) * 5) : g.moveTo(x, y))); };
  line(0); g.lineTo(512, 384); g.closePath(); g.fillStyle = 'rgba(120,76,30,0.35)'; g.fill();
  g.strokeStyle = '#3c220d'; g.lineWidth = 5; line(0); g.stroke();
  for (const [d, a] of [[9, 0.5], [18, 0.3], [27, 0.16]]) { g.strokeStyle = `rgba(60,34,13,${a})`; g.lineWidth = 2; line(d); g.stroke(); }
  for (const [x, y] of [[440, 110], [468, 150], [432, 170], [462, 300], [440, 250]]) { g.strokeStyle = '#4a2a10'; g.lineWidth = 3; g.beginPath(); g.moveTo(x - 20, y + 12); g.lineTo(x, y - 14); g.lineTo(x + 20, y + 12); g.moveTo(x + 2, y - 12); g.lineTo(x + 6, y + 10); g.stroke(); }
  // שושנת הרוחות (כוכב של 16 קרניים)
  g.save(); g.translate(128, 268); for (let i = 0; i < 16; i++) { const L = i % 4 === 0 ? 64 : i % 2 === 0 ? 46 : 28; g.save(); g.rotate((i / 16) * TAU); g.fillStyle = i % 2 ? '#8a5a24' : '#5a1a12'; g.beginPath(); g.moveTo(0, -L); g.lineTo(6, -9); g.lineTo(-6, -9); g.closePath(); g.fill(); g.restore(); } g.lineWidth = 2; g.strokeStyle = '#3c220d'; g.beginPath(); g.arc(0, 0, 50, 0, TAU); g.stroke(); g.restore();
  g.setLineDash([11, 8]); g.strokeStyle = '#8c1f14'; g.lineWidth = 5; g.beginPath(); g.moveTo(26, 60); g.bezierCurveTo(120, 30, 190, 120, 262, 118); g.bezierCurveTo(300, 116, 300, 180, 276, 206); g.stroke(); g.setLineDash([]);
  g.lineWidth = 8; g.beginPath(); g.moveTo(262, 206); g.lineTo(290, 234); g.moveTo(290, 206); g.lineTo(262, 234); g.stroke();
  g.fillStyle = '#3c220d'; g.fillRect(303, 66, 10, 30); g.beginPath(); g.moveTo(299, 66); g.lineTo(308, 52); g.lineTo(317, 66); g.fill();
  g.font = 'italic bold 30px "David", "Times New Roman", serif'; g.fillText('המפרץ', 226, 164); g.font = 'bold 22px "David", "Times New Roman", serif'; g.fillText('המגדלור', 262, 44); g.fillText('סלעים', 322, 246);
  g.strokeStyle = '#5a3514'; g.lineWidth = 6; g.strokeRect(9, 9, 494, 366); g.lineWidth = 2; g.strokeRect(18, 18, 476, 348);
  const gr = g.createRadialGradient(256, 192, 130, 256, 192, 330); gr.addColorStop(0, 'rgba(40,20,5,0)'); gr.addColorStop(1, 'rgba(40,20,5,0.6)'); g.fillStyle = gr; g.fillRect(0, 0, 512, 384);
  g.restore();
  // --- יומן הספינה (512×256): שני עמודים, שורות בכתב יד ---
  g.save(); g.translate(512, 384); g.fillStyle = '#dcc69a'; g.fillRect(0, 0, 512, 256);
  const g2 = g.createLinearGradient(0, 0, 512, 0); g2.addColorStop(0, 'rgba(70,40,10,0.35)'); g2.addColorStop(0.15, 'rgba(70,40,10,0)'); g2.addColorStop(0.47, 'rgba(50,26,6,0.05)'); g2.addColorStop(0.5, 'rgba(40,20,5,0.75)'); g2.addColorStop(0.53, 'rgba(50,26,6,0.05)'); g2.addColorStop(0.85, 'rgba(70,40,10,0)'); g2.addColorStop(1, 'rgba(70,40,10,0.35)'); g.fillStyle = g2; g.fillRect(0, 0, 512, 256);
  g.fillStyle = '#3a2412'; g.font = 'bold 26px "David", "Times New Roman", serif'; g.fillText('יומן הספינה', 384, 34);
  g.strokeStyle = 'rgba(48,30,16,0.85)'; g.lineWidth = 2.4;
  for (const x0 of [28, 284]) for (let i = 0; i < 8; i++) { const y = 66 + i * 23; if (x0 === 28 && i > 5) break; let x = x0 + 200 - (i % 3) * 14; g.beginPath(); g.moveTo(x, y); while (x > x0 + (i === 5 ? 90 : 0)) { x -= 5 + r() * 5; if (r() < 0.16) { x -= 7; g.moveTo(x, y); } else g.lineTo(x, y - 6 + r() * 11); } g.stroke(); }
  g.restore();
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}
const UV = { eagle: [0, 0, 512, 512], name: [4, 516, 504, 120], map: [512, 0, 512, 384], book: [512, 384, 512, 256] };
const uvOf = (k, u, v) => { const [x, y, w, h] = UV[k]; return [(x + 3 + u * (w - 6)) / 1024, 1 - (y + 3 + (1 - v) * (h - 6)) / 1024]; };

// ===== בונה רשתות: הכול נכנס לגאומטריה אחת עם צבע, סוג משטח ו-uv =====
// סוגים: 0 חלק · 1 קרשים · 2 אבן · 3 מפרש · 4 מפרש עם הנשר · 5 ציור (אטלס) · 6 סלע · 7 אור (uv.x — איזה פנס)
const _v = new THREE.Vector3(), _n = new THREE.Vector3(), _c = new THREE.Color(), _m3 = new THREE.Matrix3();
const M4 = (x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), new THREE.Vector3(sx, sy, sz));
class Mesher {
  constructor(q = 1) { this.q = q; this.p = []; this.n = []; this.c = []; this.k = []; this.u = []; this.i = []; }
  add(geo, m, hex, kind = 0, o = {}) {
    const base = this.p.length / 3, P = geo.attributes.position, N = geo.attributes.normal, U = geo.attributes.uv;
    if (m) _m3.getNormalMatrix(m);
    for (let i = 0; i < P.count; i++) {
      _v.fromBufferAttribute(P, i); _n.fromBufferAttribute(N, i);
      if (o.tint) _c.set(o.tint(_v, _n, i) ?? hex); else _c.set(hex);
      if (m) { _v.applyMatrix4(m); _n.applyMatrix3(_m3).normalize(); }
      this.p.push(_v.x, _v.y, _v.z); this.n.push(_n.x, _n.y, _n.z);
      const s = o.shade ? o.shade(_v) : 1;
      this.c.push(_c.r * s, _c.g * s, _c.b * s); this.k.push(kind);
      if (o.uv) this.u.push(...(typeof o.uv === 'function' ? o.uv(U.getX(i), U.getY(i)) : o.uv)); else this.u.push(U ? U.getX(i) : 0, U ? U.getY(i) : 0);
    }
    if (geo.index) for (let i = 0; i < geo.index.count; i++) this.i.push(base + geo.index.getX(i)); else for (let i = 0; i < P.count; i++) this.i.push(base + i);
    geo.dispose();
    return this;
  }
  box(w, h, l, m, hex, kind, o) { return this.add(new THREE.BoxGeometry(w, h, l), m, hex, kind, o); }
  ball(r, m, hex, kind, o = {}) { return this.add(new THREE.SphereGeometry(r, Math.max(4, Math.round((o.a || 10) * this.q)), Math.max(3, Math.round((o.b || 7) * this.q))), m, hex, kind, o); }
  cyl(r0, r1, h, m, hex, kind, o = {}) { return this.add(new THREE.CylinderGeometry(r1, r0, h, o.a || 8, o.b || 1, !!o.open), m, hex, kind, o); }
  lathe(pts, m, hex, kind, o = {}) { return this.add(new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), Math.max(6, Math.round((o.a || 12) * this.q))), m, hex, kind, o); }
  // צינור בין נקודות, עובי לכל נקודה
  tube(pts, rad, hex, o = {}) {
    const seg = Math.max(4, Math.round((o.a || 6) * this.q)), rows = [], R = (i) => (Array.isArray(rad) ? rad[i] : rad), d = new THREE.Vector3(), s = new THREE.Vector3(), t = new THREE.Vector3();
    const V = pts.map((p) => new THREE.Vector3(...p));
    V.forEach((p, i) => {
      d.subVectors(V[Math.min(V.length - 1, i + 1)], V[Math.max(0, i - 1)]).normalize();
      s.set(Math.abs(d.y) > 0.9 ? 1 : 0, Math.abs(d.y) > 0.9 ? 0 : 1, 0).cross(d).normalize(); t.crossVectors(d, s);
      const row = []; for (let j = 0; j <= seg; j++) { const a = (j / seg) * TAU; row.push([p.x + (s.x * Math.cos(a) + t.x * Math.sin(a)) * R(i), p.y + (s.y * Math.cos(a) + t.y * Math.sin(a)) * R(i), p.z + (s.z * Math.cos(a) + t.z * Math.sin(a)) * R(i)]); }
      rows.push(row);
    });
    return this.add(sheet(rows), o.m || null, hex, o.kind || 0, o);
  }
  geometry(line) {
    const g = new THREE.BufferGeometry(), A = (n, a, s) => g.setAttribute(n, new THREE.BufferAttribute(new Float32Array(a), s));
    A('position', this.p, 3); A('normal', this.n, 3); A('color', this.c, 3); A('kind', this.k, 1); A('uv', this.u, 2);
    if (!line) g.setIndex(this.i);
    return g;
  }
}
// משטח משורות של נקודות (הגוף של הספינה, מפרשים, מפה)
function sheet(rows) {
  const p = [], uv = [], idx = [], C = rows[0].length;
  rows.forEach((row, r) => row.forEach((q, c) => { p.push(q[0], q[1], q[2]); uv.push(c / (C - 1), r / (rows.length - 1)); }));
  for (let r = 0; r < rows.length - 1; r++) for (let c = 0; c < C - 1; c++) { const a = r * C + c; idx.push(a, a + 1, a + C, a + 1, a + C + 1, a + C); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}

// ===== הספינה "הנשר" — קדימה +Z, קו המים y=0 =====
const beamAt = (t) => 4.4 * (t < 0.42 ? lerp(0.7, 1, ss(0, 0.42, t)) : Math.pow(Math.max(0, 1 - Math.pow((t - 0.42) / 0.58, 2.3)), 0.72));
const sheerAt = (t) => 3.3 + 2.3 * Math.pow(1 - t, 2.6) + 2.2 * Math.pow(t, 3.2);
const SEC = [[0.95, 1], [1, 0.8], [1.02, 0.6], [1, 0.36], [0.95, 0.1], [0.84, -0.18], [0.6, -0.55], [0.06, -0.95]]; // [רוחב, גובה]
function hullPoint(t, j) {
  const [bx, hy] = SEC[j], s = sheerAt(t), y = hy >= 0 ? hy * s : hy * 3.1;
  const fine = Math.pow(clamp(1 - t), 0.02) * (1 - (1 - clamp((hy + 1) / 2)) * Math.pow(t, 2) * 0.9); // הקרביים צרים בחרטום
  const z = lerp(-16.5, 16.5, t) + ss(0.7, 1, t) * (y * 0.42) - ss(0.25, 0, t) * (y * 0.22);
  return [beamAt(t) * bx * fine, y, z];
}
const deckY = (z) => { const t = clamp((z + 16.5) / 33); return sheerAt(t) - 1.05; };
const QD = 5.0; // סיפון ההגה (גובה הרצפה)
const MASTS = [{ z: 8.6, h: 26, r: 0.3 }, { z: -1.2, h: 29, r: 0.34 }, { z: -8.4, h: 22, r: 0.24 }];

function sail(b, cx, yT, yB, z, wT, wB, belly, kind, hex, seed) {
  const R = 8, C = 9, rows = [], r = rngOf(seed);
  const sag = 0.5 + r() * 0.5;
  for (let i = 0; i <= R; i++) {
    const v = i / R, w = lerp(wT, wB, v), row = [];
    for (let j = 0; j <= C; j++) {
      const u = j / C, x = (u - 0.5) * w, bul = Math.sin(Math.PI * u) * Math.sin(Math.PI * Math.min(1, v * 0.86 + 0.08));
      row.push([cx + x, lerp(yT, yB, v) + (i === R ? Math.sin(Math.PI * u) * sag : 0), z + 0.3 + belly * bul]);
    }
    rows.push(row);
  }
  b.add(sheet(rows), null, hex, kind, { uv: (u, v) => [u, 1 - v] });
}

function buildShip() {
  const b = new Mesher(), T = 26;
  // הגוף: שני צדדים, פס אוקר לאורך שורת החלונות, תחתית מנחושת ישנה
  for (const s of [-1, 1]) {
    const rows = [];
    for (let i = 0; i <= T; i++) { const t = i / T; rows.push(SEC.map((_, j) => { const q = hullPoint(t, j); return [q[0] * s, q[1], q[2]]; })); }
    b.add(sheet(rows), null, 0x2a1a10, 1, { tint: (v, n, i) => { const j = i % SEC.length; return j === 1 || j === 2 ? 0x8a5a24 : j < 1 ? 0x1f130b : j >= 5 ? 0x24453c : 0x24160d; } });
    // קורות הדופן והמעקה
    for (const [j, rad, hex, up] of [[0, 0.13, 0x9a6a30, 0.02], [1, 0.09, 0x3a2412, 0], [3, 0.12, 0x160d07, 0]]) {
      const pts = []; for (let i = 0; i <= 18; i++) { const q = hullPoint(i / 18 * 0.995, j); pts.push([(q[0] + 0.04) * s, q[1] + up, q[2]]); }
      b.tube(pts, rad, hex, { a: 5 });
    }
    // אשנבים מוארים, ולוח השם בחרטום
    for (let i = 0; i < 6; i++) { const q = hullPoint(0.22 + i * 0.085, 2); b.box(0.12, 0.62, 0.66, M4((q[0] + 0.02) * s, q[1] + 0.3, q[2]), 0x1a0f08); b.box(0.13, 0.4, 0.44, M4((q[0] + 0.03) * s, q[1] + 0.3, q[2]), 0xffa040, 7, { uv: [1, 0.55] }); }
    const a = hullPoint(0.8, 0), c = hullPoint(0.9, 0), a1 = hullPoint(0.8, 1), c1 = hullPoint(0.9, 1), P = (q, w, y) => [(lerp(q[0], w[0], y) + 0.13) * s, lerp(q[1], w[1], y), lerp(q[2], w[2], y) + 0.02];
    b.add(sheet([[P(a, a1, 0.12), P(c, c1, 0.12)], [P(a, a1, 0.95), P(c, c1, 0.95)]]), null, 0xffffff, 5, { uv: (u, v) => uvOf('name', s > 0 ? 1 - u : u, 1 - v) });
  }
  // הירכתיים: לוח מעוגל, שורת חלונות של תא הקפטן, והשם
  const st = SEC.map((_, j) => hullPoint(0, j));
  b.add(sheet(st.map((q) => [-1, -0.5, 0, 0.5, 1].map((k) => [q[0] * k, q[1] + (1 - k * k) * 0.25, q[2] - (1 - k * k) * 0.35]))), null, 0x2a1a10, 1);
  for (let i = -2; i <= 2; i++) { const x = i * 0.98; b.box(0.8, 1.0, 0.16, M4(x, 4.05, -17.95 + Math.abs(i) * 0.05, -0.2), 0x9a6a30); b.box(0.6, 0.78, 0.2, M4(x, 4.05, -17.97 + Math.abs(i) * 0.05, -0.2), 0xffa444, 7, { uv: [0, 0.8] }); b.box(0.05, 0.8, 0.24, M4(x, 4.05, -17.98, -0.2), 0x2a1a10); b.box(0.62, 0.05, 0.24, M4(x, 4.05, -17.98, -0.2), 0x2a1a10); }
  b.add(new THREE.PlaneGeometry(3.4, 0.8), M4(0, 2.9, -17.75, 0.22, Math.PI), 0xffffff, 5, { uv: (u, v) => uvOf('name', u, v) });
  // הסיפונים
  const deck = (z0, z1, y, hex) => { const rows = []; for (let i = 0; i <= 8; i++) { const z = lerp(z0, z1, i / 8), t = clamp((z + 16.5) / 33), w = beamAt(t) * 0.96, yy = y ?? deckY(z); rows.push([-1, -0.33, 0.33, 1].map((k) => [k * w, yy + (1 - k * k) * 0.08, z])); } b.add(sheet(rows), null, hex, 1, { uv: (u) => [u, 1] }); };
  deck(-7.4, 11, null, 0x6b4a2c); deck(-17.2, -7.4, QD, 0x74522f); deck(10.6, 17.6, 4.95, 0x6b4a2c);
  // קיר סיפון ההגה (דלת וחלונות) ומדרגות
  b.box(7.9, QD - 2.0, 0.16, M4(0, QD / 2 + 1.0, -7.4), 0x4a2e18, 1); b.box(1.0, 1.75, 0.22, M4(0, 3.45, -7.38), 0x20120a);
  for (const x of [-2.2, 2.2]) { b.box(0.84, 0.74, 0.2, M4(x, 3.75, -7.38), 0x9a6a30); b.box(0.64, 0.54, 0.26, M4(x, 3.75, -7.38), 0xffa040, 7, { uv: [1, 0.8] }); }
  for (const s of [-1, 1]) for (let i = 0; i < 6; i++) b.box(0.95, 0.09, 0.34, M4(s * 3.05, 2.85 + i * 0.4, -5.2 - i * 0.4), 0x7a5630);
  // מעקה סיפון ההגה: עמודים חרוטים וקורה
  const post = (x, y, z) => b.cyl(0.055, 0.05, 0.9, M4(x, y + 0.45, z), 0x8a5f30, 0, { a: 5 });
  for (let i = 0; i <= 10; i++) if (Math.abs(i - 5) < 4) post(-4 + i * 0.8, QD, -7.35);
  b.box(6.2, 0.1, 0.16, M4(0, QD + 0.92, -7.35), 0xa8743a);
  // הגרוטאות על הסיפון: פתח מטען, חביות, חבלים
  b.box(2.6, 0.5, 3.2, M4(0, 2.75, 3.6), 0x5a3c20, 1); b.box(2.3, 0.1, 2.9, M4(0, 3.03, 3.6), 0x2a1a10);
  for (const [x, z] of [[2.9, 1.5], [3.1, 0.6], [-3.0, 5.6]]) { b.lathe([[0, 0], [0.32, 0], [0.42, 0.45], [0.32, 0.9], [0, 0.9]], M4(x, 2.45, z), 0x6a4524, 1, { a: 9 }); }
  for (const [x, z] of [[-2.6, 0.4], [1.6, 11.8]]) b.add(new THREE.TorusGeometry(0.36, 0.09, 5, 12), M4(x, deckY(z) + 0.1, z, Math.PI / 2), 0xa88a58);
  // התרנים, הקורות והמפרשים
  const cloth = [0xb9a27c, 0xc4ae88, 0xad9670];
  MASTS.forEach((m, k) => {
    const y0 = 1.6, top = y0 + m.h;
    b.tube([[0, y0, m.z], [0, y0 + m.h * 0.5, m.z - 0.1], [0, top, m.z - 0.35]], [m.r, m.r * 0.8, 0.07], 0x5a3a1e, { a: 7 });
    b.cyl(0.75, 0.95, 0.16, M4(0, y0 + m.h * 0.46, m.z - 0.05), 0x4a2e18, 0, { a: 9 }); // סל התצפית
    b.ball(0.13, M4(0, top + 0.05, m.z - 0.35), 0xd0a040, 0, { a: 6, b: 5 });
    const Y = [0.27, 0.53, 0.76, 0.94].map((f) => y0 + m.h * f), W = [12.6, 11.2, 8.8, 6].map((w) => w * (k === 2 ? 0.76 : k === 1 ? 1.06 : 1));
    Y.forEach((y, i) => { b.tube([[-W[i] / 2, y, m.z + 0.32], [0, y + 0.05, m.z + 0.32], [W[i] / 2, y, m.z + 0.32]], [0.07, 0.15, 0.07], 0x4a2e18, { a: 5 }); });
    for (let i = 0; i < 3; i++) {
      if (k === 2 && i === 0) continue; // לא מסתיר את ההגה
      const em = k === 0 && i === 1;
      sail(b, 0, Y[i + 1] - 0.15, Y[i] + 0.25, m.z + 0.3, W[i + 1] * 0.92, W[i] * 0.94, 1.7 - i * 0.25, em ? 4 : 3, em ? 0xcdb68e : cloth[(k + i) % 3], 31 * k + i + 5);
    }
  });
  // החרטום: קורת חרטום, מפרשים משולשים, ופסל נשר מוזהב
  b.tube([[0, 4.7, 15.5], [0, 6.9, 20.5], [0, 8.4, 25]], [0.3, 0.2, 0.08], 0x5a3a1e, { a: 7 });
  for (const [za, ya, zb, yb, zc, yc, h] of [[24.4, 8.4, 9.5, 14.2, 13.6, 8.6, 0xb39c76], [20.8, 7.3, 9.2, 10.9, 11.6, 7.6, 0xc0aa82]]) {
    const rows = []; for (let i = 0; i <= 7; i++) { const v = i / 7, row = []; for (let j = 0; j <= 4; j++) { const u = j / 4; const lz = lerp(za, zb, v), ly = lerp(ya, yb, v), rz = lerp(zc, zb, v), ry = lerp(yc, yb, v); row.push([Math.sin(Math.PI * u) * (1 - v) * 1.1, lerp(ly, ry, u), lerp(lz, rz, u)]); } rows.push(row); }
    b.add(sheet(rows), null, h, 3, { uv: (u, v) => [u, 0.35 + v * 0.65] });
  }
  const gold = 0xc08a30;
  b.ball(0.36, M4(0, 4.75, 18.7, 0.5, 0, 0, 0.8, 1.7, 0.9), gold); b.ball(0.26, M4(0, 5.45, 19.05, 0, 0, 0, 0.85, 1, 1.15), gold); b.add(new THREE.ConeGeometry(0.1, 0.36, 6), M4(0, 5.38, 19.42, 1.9), 0xe0b050);
  for (const s of [-1, 1]) for (let i = 0; i < 5; i++) b.ball(0.2, M4(s * (0.42 + i * 0.07), 4.95 - i * 0.2, 18.1 - i * 0.24, 0.5, s * -0.22, s * (0.3 + i * 0.13), 0.42, 0.55, 4.2 - i * 0.35), gold, 0, { a: 6, b: 5 });
  // הפנסים (מתכת, זכוכית, כיפה) — 0 ירכתיים, 1 שולחן הקפטן, 2 התורן הקדמי
  const lantern = (x, y, z, s, id) => {
    b.cyl(0.2 * s, 0.2 * s, 0.07 * s, M4(x, y - 0.3 * s, z), 0x8a6428, 0, { a: 6 }); b.cyl(0.14 * s, 0.17 * s, 0.5 * s, M4(x, y, z), 0xffb454, 7, { a: 6, uv: [id, 1.6] });
    for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; b.box(0.025 * s, 0.54 * s, 0.025 * s, M4(x + Math.cos(a) * 0.18 * s, y, z + Math.sin(a) * 0.18 * s), 0x5a3c14); }
    b.add(new THREE.ConeGeometry(0.25 * s, 0.24 * s, 6), M4(x, y + 0.37 * s, z), 0x8a6428); b.add(new THREE.TorusGeometry(0.07 * s, 0.018 * s, 4, 8), M4(x, y + 0.52 * s, z), 0x8a6428);
  };
  LAN.forEach((l, i) => lantern(l[0], l[1], l[2], l[3], i));
  b.tube([[0, 5.6, -17.4], [0, 6.3, -18.0], [0, 6.55, -17.95]], 0.06, 0x3a2a14, { a: 5 });
  // שולחן המפות: המפה, יומן הספינה, מצפן ומחוגה
  const tx = 1.75, tz = -10.7, ty = QD + 0.92;
  b.box(1.75, 0.08, 1.15, M4(tx, ty, tz), 0x6b4423, 1); for (const [x, z] of [[-0.75, -0.45], [0.75, -0.45], [-0.75, 0.45], [0.75, 0.45]]) b.cyl(0.05, 0.07, 0.9, M4(tx + x, QD + 0.46, tz + z), 0x4a2e18, 0, { a: 6 });
  { const rows = []; for (let i = 0; i <= 6; i++) { const row = []; for (let j = 0; j <= 10; j++) { const u = j / 10, v = i / 6; row.push([tx - 0.28 + (u - 0.5) * 1.02, ty + 0.05 + 0.1 * Math.pow(Math.abs(u - 0.5) * 2, 6) + 0.05 * Math.pow(v, 6), tz + (v - 0.5) * 0.78]); } rows.push(row); } b.add(sheet(rows), null, 0xffffff, 5, { uv: (u, v) => uvOf('map', u, 1 - v) }); }
  { const rows = []; for (let i = 0; i <= 1; i++) { const row = []; for (let j = 0; j <= 10; j++) { const u = (j / 10 - 0.5) * 2; row.push([tx + 0.55 + u * 0.27, ty + 0.055 + 0.045 * Math.sin(Math.min(1, Math.abs(u) * 0.95 + 0.05) * Math.PI) + 0.014, tz + 0.12 + (i - 0.5) * 0.36]); } rows.push(row); } b.add(sheet(rows), M4(), 0xffffff, 5, { uv: (u, v) => uvOf('book', u, 1 - v) }); b.box(0.6, 0.02, 0.41, M4(tx + 0.55, ty + 0.05, tz + 0.12), 0x4a1710); }
  b.cyl(0.1, 0.1, 0.06, M4(tx - 0.62, ty + 0.13, tz + 0.2), 0xb88a34, 0, { a: 12 }); b.cyl(0.085, 0.085, 0.062, M4(tx - 0.62, ty + 0.132, tz + 0.2), 0xe8dcc0, 0, { a: 12 }); b.box(0.012, 0.01, 0.14, M4(tx - 0.62, ty + 0.17, tz + 0.2, 0, 0.6), 0x8c1f14);
  // עמוד ההגה, ומדרגת סורג לרגלי ההגאי
  b.box(1.5, 0.12, 0.9, M4(0, QD + 0.12, -12.05), 0x5a3a1e, 1);
  b.box(0.36, 1.0, 0.34, M4(0, QD + 0.5, -10.95), 0x5a3a1e, 1); b.cyl(0.07, 0.07, 0.5, M4(0, QD + 1.0, -11.2, Math.PI / 2), 0xb88a34);
  return b.geometry();
}
const LAN = [[0, 6.95, -17.9, 1.7, 'stern'], [2.35, QD + 1.27, -10.85, 0.72, 'table'], [0, 6.4, 9.05, 1.15, 'fore']];

// החבלים: קווים דקים (לא משולשים)
function buildRigging() {
  const b = new Mesher(), seg = (a, c, hex = 0x2a2018) => { _c.set(hex); for (const q of [a, c]) { b.p.push(...q); b.n.push(0, 1, 0); b.c.push(_c.r, _c.g, _c.b); b.k.push(0); b.u.push(0, 0); } };
  MASTS.forEach((m, k) => {
    const y0 = 1.6, cr = y0 + m.h * 0.46, t = clamp((m.z + 16.5) / 33);
    for (const s of [-1, 1]) {
      const foot = [], ox = beamAt(t) * 0.98 * s, oy = sheerAt(t);
      for (let i = 0; i < 5; i++) { const f = [ox, oy, m.z - 0.2 - i * 0.62]; foot.push(f); seg(f, [s * 0.5, cr, m.z - 0.1 - i * 0.1]); }
      for (let i = 1; i < 12; i++) { const v = i / 12, A = foot[0], B = foot[4]; seg([lerp(A[0], s * 0.5, v), lerp(oy, cr, v), lerp(A[2], m.z - 0.1, v)], [lerp(B[0], s * 0.5, v), lerp(oy, cr, v), lerp(B[2], m.z - 0.5, v)]); }
      for (let i = 0; i < 2; i++) seg([s * 0.9, cr, m.z - i * 0.3], [0, y0 + m.h * 0.92, m.z - 0.3]);
      for (const f of [0.27, 0.53, 0.76]) { const w = 6 * (k === 2 ? 0.76 : 1) * (1.05 - f * 0.4); seg([s * w, y0 + m.h * f, m.z + 0.3], [s * 0.2, y0 + m.h * (f + 0.2), m.z]); }
    }
    const nx = k ? [0, 1.6 + MASTS[k - 1].h * 0.45, MASTS[k - 1].z] : [0, 8.2, 24.6];
    seg([0, y0 + m.h * 0.9, m.z - 0.3], nx); seg([0, y0 + m.h * 0.5, m.z], k ? [0, 3, MASTS[k - 1].z - 0.5] : [0, 6.9, 20.4]);
  });
  seg([0, 22, -8.7], [0, 5.8, -17.2]);
  return b.geometry(true);
}

// ההגה (מסתובב לבד)
function buildWheel() {
  const b = new Mesher();
  b.add(new THREE.TorusGeometry(0.56, 0.045, 6, 22), M4(), 0x8a5a2a); b.add(new THREE.TorusGeometry(0.4, 0.028, 5, 18), M4(), 0xb88a34); b.cyl(0.12, 0.12, 0.14, M4(0, 0, 0, Math.PI / 2), 0xb88a34, 0, { a: 10 });
  for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU, c = Math.cos(a), s = Math.sin(a); b.tube([[c * 0.1, s * 0.1, 0], [c * 0.55, s * 0.55, 0], [c * 0.64, s * 0.64, 0], [c * 0.72, s * 0.72, 0], [c * 0.8, s * 0.8, 0]], [0.024, 0.03, 0.02, 0.036, 0.018], 0x9a6a34, { a: 6 }); }
  return b.geometry();
}

// ===== גבר: מעיל ארוך, זקן, כובע. arms — [מרפק, כף יד] לכל צד (x הצידה, y למעלה, z קדימה) =====
function buildMan({ coat = 0x1d2a3a, trim = 0xb88a34, beard = 0x8a8478, skin = 0xb07a55, hat = 'cap', arms, lean = 0, q = 1 }) {
  const b = new Mesher(q), dark = 0x15110d, Z = (y) => lean * y * y;
  for (const s of [-1, 1]) { b.tube([[s * 0.11, 0.86, 0], [s * 0.13, 0.46, 0.02], [s * 0.14, 0.1, -0.02]], [0.1, 0.078, 0.07], dark, { a: 8 }); b.ball(0.085, M4(s * 0.145, 0.06, 0.06, 0, s * 0.2, 0, 0.9, 0.72, 1.7), 0x0d0a08); }
  // המעיל: חצאית מתרחבת, מותן, חזה וכתפיים; אליפסה
  const el = M4(0, 0, 0, 0, 0, 0, 1, 1, 0.68);
  b.lathe([[0.31, 0.36], [0.285, 0.6], [0.25, 0.85], [0.215, 1.0], [0.225, 1.12], [0.255, 1.28], [0.262, 1.38], [0.225, 1.47], [0.12, 1.535], [0.07, 1.56]], el, coat, 0, { a: 16, tint: (v) => (v.y < 0.38 ? 0x0e141c : coat) });
  b.lathe([[0.222, 0.985], [0.228, 1.0], [0.228, 1.05], [0.22, 1.065]], el, 0x2a1a10, 0, { a: 16 });
  b.box(0.07, 0.06, 0.03, M4(0, 1.022, 0.155), trim);
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) b.ball(0.014, M4(s * 0.065, 1.12 + i * 0.09, 0.158 + (i > 0 && i < 3 ? 0.012 : 0)), trim, 0, { a: 5, b: 4 });
  // צווארון מורם וצעיף
  b.add(new THREE.CylinderGeometry(0.128, 0.105, 0.085, 14, 1, true, 0.75, TAU - 1.5), M4(0, 1.55, -0.012, -0.1), coat); b.lathe([[0.09, 1.5], [0.105, 1.54], [0.085, 1.58]], null, 0x6a2018, 0, { a: 10 });
  // הזרועות
  for (const s of [-1, 1]) { const [e, h] = arms[s < 0 ? 0 : 1]; b.ball(0.1, M4(s * 0.235, 1.4, 0), coat, 0, { a: 9, b: 7 }); b.tube([[s * 0.235, 1.41, 0], [lerp(s * 0.235, e[0], 0.55), lerp(1.41, e[1], 0.5), lerp(0, e[2], 0.5)], e, [lerp(e[0], h[0], 0.5), lerp(e[1], h[1], 0.5), lerp(e[2], h[2], 0.5)], h], [0.088, 0.08, 0.068, 0.062, 0.066], coat, { a: 8 }); b.ball(0.05, M4(h[0], h[1], h[2] + 0.04, 0, 0, 0, 0.95, 0.85, 1.2), skin, 0, { a: 8, b: 6 }); }
  // הראש: פנים, אף, זקן, גבות, שיער
  const hy = 1.71, hair = beard;
  b.tube([[0, 1.5, 0], [0, 1.62, 0.01]], 0.058, skin, { a: 8 });
  b.ball(0.105, M4(0, hy, 0.01, 0, 0, 0, 0.9, 1.16, 1.02), skin, 0, { a: 14, b: 10 });
  b.add(new THREE.ConeGeometry(0.02, 0.055, 6), M4(0, hy + 0.0, 0.122, 0.45), skin); b.ball(0.018, M4(0, hy - 0.02, 0.128), skin, 0, { a: 6, b: 5 });
  b.ball(0.1, M4(0, hy - 0.088, 0.045, 0.25, 0, 0, 0.88, 1.08, 0.82), beard, 0, { a: 12, b: 9 }); b.ball(0.055, M4(0, hy - 0.17, 0.075, 0.3, 0, 0, 0.9, 1.35, 0.65), beard, 0, { a: 9, b: 7 });
  for (const s of [-1, 1]) { b.ball(0.03, M4(s * 0.03, hy - 0.042, 0.112, 0, 0, s * -0.35, 1.25, 0.42, 0.55), beard, 0, { a: 7, b: 5 }); b.ball(0.022, M4(s * 0.037, hy + 0.04, 0.1, 0, 0, s * -0.15, 1.25, 0.34, 0.6), beard, 0, { a: 6, b: 4 }); b.ball(0.0105, M4(s * 0.036, hy + 0.018, 0.103), 0x0a0806, 0, { a: 6, b: 5 }); b.ball(0.022, M4(s * 0.094, hy + 0.0, 0.005, 0, 0, 0, 0.5, 1.2, 0.8), skin, 0, { a: 6, b: 5 }); b.ball(0.045, M4(s * 0.076, hy - 0.02, 0.0, 0, 0, 0, 0.55, 1.5, 1.1), hair, 0, { a: 7, b: 6 }); }
  b.ball(0.108, M4(0, hy + 0.02, -0.018, 0, 0, 0, 0.94, 1.08, 0.98), hair, 0, { a: 12, b: 9 });
  if (hat === 'cap') { b.lathe([[0.112, 0], [0.117, 0.036], [0.148, 0.062], [0.142, 0.08], [0, 0.095]], M4(0, hy + 0.055, 0.0, -0.1), 0x11161e, 0, { a: 16 }); b.lathe([[0.1165, 0.004], [0.12, 0.033]], M4(0, hy + 0.055, 0.0, -0.1), trim, 0, { a: 16 }); b.add(new THREE.CylinderGeometry(0.135, 0.125, 0.012, 14, 1, false, -1.15, 2.3), M4(0, hy + 0.05, 0.03, 0.28), 0x0a0c10); b.ball(0.018, M4(0, hy + 0.082, 0.127), trim, 0, { a: 6, b: 5 }); }
  else if (hat === 'brim') { b.lathe([[0.112, 0.0], [0.24, -0.012], [0.245, 0.0], [0.116, 0.014], [0.112, 0.1], [0.095, 0.135], [0, 0.128]], M4(0, hy + 0.065, 0, -0.08), 0x1a1410, 0, { a: 20 }); b.lathe([[0.1175, 0.014], [0.117, 0.045]], M4(0, hy + 0.065, 0, -0.08), 0x5a1a12, 0, { a: 16 }); }
  else b.lathe([[0.108, 0.0], [0.175, -0.03], [0.12, 0.03], [0.1, 0.1], [0, 0.125]], M4(0, hy + 0.055, -0.03, -0.18), 0x6a5a20, 0, { a: 14 });
  if (lean) for (let i = 0; i < b.p.length; i += 3) b.p[i + 2] += Z(b.p[i + 1]);
  return b.geometry();
}

// ===== סלעים והמגדלור העתיק =====
function rockGeo(seed, det = 2) {
  const g = new THREE.IcosahedronGeometry(1, det), P = g.attributes.position, r = rngOf(seed), D = Array.from({ length: 13 }, () => new THREE.Vector3(r() - 0.5, (r() - 0.5) * 0.8, r() - 0.5).normalize());
  const cut = D.map(() => 0.42 + r() * 0.4), taper = 0.26 + r() * 0.26, lx = (r() - 0.5) * 0.5, lz = (r() - 0.5) * 0.4;
  for (let i = 0; i < P.count; i++) { // חותכים את הכדור במישורים — פאות של סלע אמיתי, לא "כדור מקומט"
    _v.fromBufferAttribute(P, i).normalize(); let m = 1; D.forEach((d, k) => { const q = _v.dot(d); if (q > 0.01) m = Math.min(m, cut[k] / q); });
    const up = Math.max(0, _v.y * m), n = 1 - taper * Math.pow(up, 0.8); // מתחדד כלפי מעלה
    P.setXYZ(i, _v.x * m * n + up * lx, _v.y * m * (up > 0 ? 1.2 : 1), _v.z * m * n + up * lz);
  }
  const f = g.index ? g.toNonIndexed() : g; f.computeVertexNormals(); return f;
}
const REEF = [[0, 0, 6.2, 9.5, 5.2, 0.3], [-8.5, 3.5, 4.2, 6.0, 4.4, 1.2], [8.2, 2.2, 4.6, 7.4, 4.0, 2.2], [-15.5, -3, 4.6, 8.2, 4.4, 0.8], [15.5, -2.2, 5.0, 5.4, 4.4, 2.9], [3.8, 8.2, 2.6, 3.2, 2.4, 1.9], [-4.2, 9.5, 2.0, 2.3, 2.2, 0.4], [23, -7, 4.6, 7.2, 4.6, 0.2]]; // x,z,רוחב,גובה,עומק,סיבוב
function buildReef() {
  const b = new Mesher();
  REEF.forEach(([x, z, w, h, d, ry], i) => { b.add(rockGeo(50 + i * 7, 2), M4(x, h * 0.12, z, (i % 3 - 1) * 0.16, ry, (i % 2 ? 1 : -1) * 0.14, w, h, d), 0x232a30, 6); });
  return b.geometry();
}
const LAMP_Y = 38.2;
function buildLighthouse() {
  const b = new Mesher(), stone = [0x8d8574, 0x7d7566, 0x979080];
  for (const [x, y, z, w, h, d, s, ry] of [[0, 0, 0, 15, 9, 13, 3, 0.2], [-12, -1, 5, 9, 6.5, 8, 11, 1], [11, -1.5, 4, 9, 6, 8, 23, 2], [3, -1, 11, 9, 5.4, 6, 31, 0.6], [-20, -1.5, -3, 7, 5, 6, 43, 1.8], [20, -2, -2, 7, 5, 6, 47, 0.3], [-6, -1, 13, 5, 3.6, 4, 59, 0.9], [13, -1, 12, 4, 3.2, 4, 61, 2.4]]) b.add(rockGeo(s, w > 6 ? 2 : 1), M4(x, y, z, 0.08, ry, -0.06, w, h, d), 0x262c30, 6);
  // הבסיס והמגדל: אבן, מתחדד
  const rad = (y) => 3.6 - 1.35 * Math.pow(clamp((y - 8) / 27), 0.8);
  b.lathe([[4.6, 6.5], [4.6, 8.4], [4.2, 8.7], [3.75, 8.8]], null, 0x6f685a, 2, { a: 20, uv: (u, v) => [u * 26, v * 2.2] });
  const rows = []; for (let i = 0; i <= 15; i++) { const y = 8.4 + (i / 15) * 26.4; rows.push([rad(y), y]); }
  b.lathe(rows, null, stone[0], 2, { a: 22, uv: (u, v) => [u * 20, v * 26.4], tint: (v) => stone[Math.floor(Math.abs(Math.sin(v.x * 7 + v.y * 3) * 3)) % 3] });
  // דלת, חלונות קטנים (מוארים כשהמגדלור חי)
  b.box(1.5, 2.7, 0.7, M4(0, 10.0, 3.45), 0x4a4438, 2); b.box(1.1, 2.3, 0.72, M4(0, 9.9, 3.52), 0x2a1a10, 1);
  for (const [a, y] of [[0.35, 16], [-0.45, 21], [0.3, 26], [-0.25, 30.5]]) { const r = rad(y); b.box(1.05, 1.5, 0.5, M4(Math.sin(a) * r, y, Math.cos(a) * r, 0, a), 0x4a4438, 2); b.box(0.62, 1.02, 0.54, M4(Math.sin(a) * r, y, Math.cos(a) * r, 0, a), 0xffa040, 7, { uv: [3, 0.7] }); }
  // המרפסת, המעקה, חדר האור והכיפה
  b.lathe([[2.25, 33.9], [2.9, 34.7], [3.5, 35.2], [3.5, 35.5], [2.1, 35.55]], null, 0x5d574b, 2, { a: 22, uv: (u, v) => [u * 20, v] });
  for (let i = 0; i < 18; i++) { const a = (i / 18) * TAU; b.cyl(0.05, 0.05, 1.15, M4(Math.cos(a) * 3.3, 36.05, Math.sin(a) * 3.3), 0x15181c, 0, { a: 4 }); }
  for (const y of [36.1, 36.62]) b.add(new THREE.TorusGeometry(3.3, 0.055, 4, 26), M4(0, y, 0, Math.PI / 2), 0x15181c);
  b.lathe([[1.9, 35.5], [1.9, 36.5], [1.8, 36.6]], null, 0x4d463a, 2, { a: 12, uv: (u, v) => [u * 10, v] });
  b.lathe([[1.62, 36.6], [1.62, 39.7]], null, 0xffc978, 7, { a: 12, uv: [3, 1.5] });
  for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; b.box(0.1, 3.2, 0.14, M4(Math.cos(a) * 1.68, 38.15, Math.sin(a) * 1.68, 0, -a), 0x12151a); }
  for (const y of [37.6, 38.7]) b.add(new THREE.TorusGeometry(1.68, 0.05, 4, 24), M4(0, y, 0, Math.PI / 2), 0x12151a);
  b.lathe([[2.15, 39.6], [2.15, 39.85], [1.85, 40.4], [1.25, 41.1], [0.45, 41.6], [0.22, 42.0], [0.22, 42.2]], null, 0x2a3a3a, 0, { a: 18 }); b.ball(0.36, M4(0, 42.45, 0), 0x6a5a30); b.cyl(0.04, 0.02, 2.2, M4(0, 43.8, 0), 0x1a1a1a, 0, { a: 4 });
  // בית השומר
  b.box(6.4, 3.3, 4.6, M4(-9.2, 7.6, 3.4, 0, 0.35), 0x7a7262, 2, { uv: (u, v) => [u * 7, v * 3.3] });
  { const g = new THREE.CylinderGeometry(3.3, 3.3, 7.2, 3, 1); b.add(g.toNonIndexed(), M4(-9.2, 10.15, 3.4, 0, 0.35 + Math.PI / 2, 0).multiply(M4(0, 0, 0, Math.PI / 2, 0, 0, 1, 1, 0.62)), 0x2e2620); g.dispose(); }
  b.box(0.8, 2.2, 0.8, M4(-11.2, 12.2, 2.6), 0x5d574b, 2); for (const x of [-1.6, 1.4]) b.box(0.9, 1.0, 0.2, M4(-9.2 + x * 0.94 + 0.8, 7.9, 3.4 - x * 0.34 + 2.18, 0, 0.35), 0xffa040, 7, { uv: [3, 0.6] });
  return b.geometry();
}

// ברק: קו שבור עם ענפים (פסים דקים במישור אחד)
function buildBolt() {
  const r = rngOf(2024), p = [], a = [], idx = [];
  const strip = (x, y, len, w, dx, depth) => {
    const n = Math.max(3, Math.round(len / 7)); let px = x, py = y;
    for (let i = 0; i < n; i++) {
      const nx = px + dx * (len / n) + (r() - 0.5) * 11, ny = py - len / n, b = p.length / 3, w0 = w * (1 - (i / n) * 0.7), w1 = w * (1 - ((i + 1) / n) * 0.7);
      p.push(px - w0, py, 0, px + w0, py, 0, nx - w1, ny, 0, nx + w1, ny, 0); a.push(1, 1, 1, 1); idx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
      if (depth < 2 && r() < 0.42) strip(nx, ny, len * (0.22 + r() * 0.25), w1 * 0.55, (r() - 0.5) * 2.4, depth + 1);
      px = nx; py = ny;
    }
  };
  strip(0, 190, 190, 1.0, 0.08, 0);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(idx); return g;
}

// ===== החומרים =====
function materials(U) {
  const V = (o) => new THREE.ShaderMaterial({ fog: false, ...o });
  const solid = V({
    name: 'legend-solid', side: THREE.DoubleSide, uniforms: U.solid,
    vertexShader: `attribute float kind; attribute vec3 color; uniform float uT; uniform vec3 uO; varying vec3 vW, vN, vC, vL; varying vec2 vUv; varying float vK;
      void main(){ vec3 p = position; vK = kind; vUv = uv; vC = color; vL = position; vN = normalize(mat3(modelMatrix)*normal);
        if (kind > 2.5 && kind < 4.5) p.z += sin(uT*5.2 + uv.x*5.0 + p.y*0.8)*0.13*(1.0-uv.y) + sin(uT*2.3 + p.y*0.4)*0.10;
        vec4 w = modelMatrix*vec4(p,1.0); vW = w.xyz - uO; gl_Position = projectionMatrix*viewMatrix*w; }`,
    fragmentShader: `${GLSL_SKY}
      uniform vec3 uO; uniform sampler2D uNoise, uAtlas; uniform vec4 uL[4]; uniform vec4 uGlow; uniform vec3 uKeyC; uniform float uFog, uTear;
      varying vec3 vW, vN, vC, vL; varying vec2 vUv; varying float vK;
      void main(){
        vec3 V = cameraPosition - uO - vW; float dist = length(V); V /= dist;
        vec3 N = normalize(vN); float back = dot(N, V); if (back < 0.0) N = -N;
        vec3 alb = vC; float gloss = 0.25, thin = 0.0; int k = int(vK + 0.5);
        if (k == 7) { float g = vUv.x < 0.5 ? uGlow.x : vUv.x < 1.5 ? uGlow.y : vUv.x < 2.5 ? uGlow.z : uGlow.w; alb *= 0.12; vec3 e = vC*g*vUv.y*2.2; gl_FragColor = vec4(mix(e + alb*0.1, skyBase(-V), 1.0-exp(-dist*uFog*0.6)), 1.0); ${OUT} return; }
        if (k == 1) { float pl = fract(vL.y*2.6 + (abs(vN.y) > 0.8 ? vL.x*2.2 : 0.0)); vec4 n = texture2D(uNoise, vec2(vL.z*0.045, vL.y*0.55 + vL.x*0.4)); alb *= (0.62 + 0.62*n.a)*(smoothstep(0.0,0.10,pl)*0.55+0.45); gloss = 0.5; }
        else if (k == 2) { float row = floor(vUv.y*1.5); vec2 q = vec2(vUv.x + mod(row,2.0)*0.5, vUv.y*1.5); vec2 f = abs(fract(q)-0.5); float mo = smoothstep(0.5,0.43,f.x)*smoothstep(0.5,0.40,f.y); vec4 n = texture2D(uNoise, floor(q)*0.137); alb *= (0.55 + 0.75*n.a)*(0.5+0.5*mo)*(0.75+0.4*texture2D(uNoise, vUv*0.06).a); }
        else if (k == 6) { vec4 n = texture2D(uNoise, vW.xz*0.06 + vW.y*0.045); alb *= 0.45 + 1.1*n.a; N = normalize(N + vec3(n.r-0.5, n.b-0.6, n.g-0.5)*0.9); gloss = 0.9; alb = mix(alb*0.45, alb, smoothstep(0.3, 3.0, vW.y)); }
        else if (k == 5) { alb = texture2D(uAtlas, vUv).rgb; gloss = 0.05; }
        else if (k >= 3) {
          vec4 n = texture2D(uNoise, vUv*vec2(0.55,0.42) + vC.rg*3.0), n2 = texture2D(uNoise, vUv*1.7);
          float edge = min(min(vUv.x, 1.0-vUv.x)*1.6, vUv.y*1.1); // קרעים: בעיקר בשוליים ולמטה
          if (n.a*0.85 + n2.b*0.25 < uTear*(1.0 - smoothstep(0.0, 0.42, edge)) + uTear*0.36) discard;
          float seam = smoothstep(0.03, 0.0, abs(fract(vUv.x*6.0)-0.5)); alb *= (0.72 + 0.45*n2.a)*(1.0 - 0.22*seam); thin = 1.0; gloss = 0.0;
          if (k == 4) { vec2 e = (vUv - vec2(0.5, 0.52))*vec2(1.34, 1.02) + 0.5; if (e.x > 0.0 && e.x < 1.0 && e.y > 0.0 && e.y < 1.0) { vec4 a = texture2D(uAtlas, vec2(e.x*0.5, 0.5 + e.y*0.5)); float w = a.a*(0.78+0.3*n2.a); alb = mix(alb, a.rgb*0.9, w); thin *= 1.0 - 0.86*w; } }
        }
        float kd = dot(N, uKey);
        vec3 c = alb*(mix(vec3(0.55,0.62,0.70), vec3(1.0), N.y*0.5+0.5)*mix(vec3(0.050,0.078,0.115), vec3(0.16,0.12,0.13), uDawn)*uDim + uKeyC*(max(kd, 0.0) + thin*0.85*max(-kd, 0.0)));
        float fr = pow(1.0 - max(dot(N, V), 0.0), 4.0); vec3 R = reflect(-V, N);
        c += skyBase(vec3(R.x, abs(R.y), R.z))*fr*gloss;
        for (int i = 0; i < 4; i++) { vec3 l = uL[i].xyz - vW; float d2 = dot(l, l); l *= inversesqrt(d2); float nl = dot(N, l); float s = pow(max(dot(R, l), 0.0), 24.0)*gloss;
          c += vec3(1.0,0.50,0.17)*uL[i].w/(1.0 + d2*0.55)*(alb*(max(nl*0.8+0.2, 0.0) + thin*0.5) + s*0.6); }
        c += uFlash*vec3(0.55,0.70,1.0)*(alb*(0.35 + 1.5*max(dot(N, uFlashDir), 0.0) + thin*0.5) + gloss*0.10*pow(max(dot(R, uFlashDir), 0.0), 8.0));
        c = mix(c, skyBase(-V), 1.0 - exp(-pow(dist*uFog, 1.4)));
        gl_FragColor = vec4(c, 1.0); ${OUT}
      }`,
  });
  const sea = V({
    name: 'legend-sea', side: THREE.DoubleSide, uniforms: U.sea,
    vertexShader: `${GLSL_WAVE} uniform float uT, uSea; uniform vec3 uO; uniform vec4 uShip, uGrid; uniform float uHull; varying vec3 vW; varying float vH;
      void main(){ vec2 g = mat2(uGrid.w, -uGrid.z, uGrid.z, uGrid.w)*position.xz + uGrid.xy; vec3 w = wave(g, uT); vH = w.x; float y = w.x*uSea;
        vec2 r = g - uShip.xy; vec2 q = vec2(r.x*uShip.w - r.y*uShip.z, r.x*uShip.z + r.y*uShip.w); float e = length(q/vec2(4.6, 17.5));
        y -= (1.0 - smoothstep(0.62, 0.98, e))*3.2*uHull; vW = vec3(g.x, y, g.y); gl_Position = projectionMatrix*viewMatrix*vec4(vW + uO, 1.0); }`,
    fragmentShader: `${GLSL_SKY} ${GLSL_WAVE}
      uniform vec3 uO; uniform float uT, uSea, uHull, uFog; uniform sampler2D uNoise; uniform vec4 uShip, uL[4], uReef[8], uIsle; uniform float uWake; varying vec3 vW; varying float vH;
      void main(){
        vec3 V = cameraPosition - uO - vW; float dist = length(V); V /= dist;
        vec3 w = wave(vW.xz, uT); vec2 dr = vec2(uT*0.03, uT*0.021);
        vec4 n1 = texture2D(uNoise, vW.xz*0.085 + dr), n2 = texture2D(uNoise, vW.zx*0.021 - dr*0.6);
        float far = 1.0/(1.0 + dist*0.012);
        vec2 sl = w.yz*uSea + ((n1.rg-0.5)*0.85*far + (n2.rg-0.5)*0.55)*(0.35+0.65*uSea);
        vec3 N = normalize(vec3(-sl.x, 1.0, -sl.y)); float nv = max(dot(N, V), 0.02);
        float fr = 0.03 + 0.97*pow(1.0 - nv, 5.0); vec3 R = reflect(-V, N); R.y = abs(R.y) + 0.02; R = normalize(R);
        vec3 body = mix(vec3(0.0045,0.013,0.019), vec3(0.020,0.020,0.028), uDawn)*uDim;
        float crest = clamp(vH*0.34 + 0.1, 0.0, 1.0);
        body += mix(vec3(0.010,0.036,0.044), vec3(0.11,0.045,0.018), uDawn)*crest*crest*uDim*uSea;
        vec3 c = mix(body, skyBase(R)*0.92, fr);
        for (int i = 0; i < 4; i++) { vec3 l = uL[i].xyz - vW; float d2 = dot(l, l); l *= inversesqrt(d2); float s = max(dot(R, l), 0.0); c += vec3(1.0,0.50,0.16)*uL[i].w*(pow(s, 70.0)*1.4 + max(dot(N,l),0.0)*0.05)/(1.0 + d2*0.0035 + sqrt(d2)*0.05); }
        // קצף: פסגות, סביב הגוף, שובל, סלעים
        float fn = n1.b*0.62 + texture2D(uNoise, vW.xz*0.031 - dr*1.4).b*0.55;
        float foam = smoothstep(0.62, 1.25, vH*0.31*uSea + fn*0.62)*smoothstep(0.35, 0.9, uSea);
        vec2 r = vW.xz - uShip.xy; vec2 q = vec2(r.x*uShip.w - r.y*uShip.z, r.x*uShip.z + r.y*uShip.w); float e = length(q/vec2(4.5, 17.8));
        foam = max(foam, uWake*(smoothstep(1.42, 1.0, e)*smoothstep(0.42, 0.85, fn + 0.12)*0.9 + smoothstep(7.0, 0.0, abs(q.x) + 1.5)*smoothstep(-14.0, -20.0, q.y)*smoothstep(-75.0, -18.0, q.y)*smoothstep(0.55, 0.95, fn)*0.8));
        for (int i = 0; i < 8; i++) { float d = length(vW.xz - uReef[i].xy)/uReef[i].z; float puls = 0.18*sin(uT*1.3 + float(i)*2.1); foam = max(foam, smoothstep(1.75 + puls, 0.95, d)*smoothstep(0.40, 0.80, fn)); }
        { float d = length((vW.xz - uIsle.xy)/vec2(1.55, 1.15))/uIsle.z; foam = max(foam, smoothstep(1.35 + 0.06*sin(uT*1.1), 1.0, d)*smoothstep(0.40, 0.80, fn)); }
        vec3 lit = mix(vec3(0.085,0.125,0.165), vec3(0.42,0.24,0.16), uDawn)*uDim + uFlash*vec3(0.6,0.75,1.0);
        for (int i = 0; i < 4; i++) { vec3 l = uL[i].xyz - vW; lit += vec3(1.0,0.5,0.17)*uL[i].w*0.5/(1.0 + dot(l,l)*0.05); }
        c = mix(c, lit, clamp(foam, 0.0, 1.0)*0.85);
        c += uFlash*vec3(0.5,0.65,1.0)*0.5*pow(max(dot(R, uFlashDir), 0.0), 10.0);
        c = mix(c, skyBase(normalize(vec3(-V.x, 0.0, -V.z))), 1.0 - exp(-pow(dist*uFog, 1.5)));
        gl_FragColor = vec4(c, 1.0); ${OUT}
      }`,
  });
  const dome = V({
    name: 'legend-sky', side: THREE.BackSide, depthWrite: false, uniforms: U.sky,
    vertexShader: 'varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix*viewMatrix*vec4(position*820.0 + cameraPosition, 1.0); }',
    fragmentShader: `${GLSL_SKY} uniform sampler2D uNoise; uniform float uT, uHills; varying vec3 vD;
      void main(){ vec3 d = normalize(vD); vec3 c = skyBase(d); float h = max(d.y, 0.0);
        vec2 p = d.xz/(h + 0.16); float t = uT*0.006; float a = texture2D(uNoise, p*0.055 + vec2(t, t*0.4)).a, b = texture2D(uNoise, p*0.17 - vec2(t*0.7, -t)).a;
        float cl = smoothstep(0.34, 0.86, a*0.68 + b*0.42); float m = max(dot(d, uKey), 0.0);
        vec3 dark = mix(vec3(0.0035,0.006,0.012), vec3(0.055,0.036,0.052), uDawn)*uDim, rim = mix(vec3(0.050,0.078,0.105)*(0.25 + m*m*1.6), vec3(0.85,0.33,0.13)*(0.10 + m*m*0.8), uDawn)*uDim;
        float edge = cl*(1.0 - cl)*3.2; float fl = max(dot(d, uFlashDir), 0.0);
        vec3 cc = mix(dark, rim, clamp(edge*0.75 + b*0.25, 0.0, 1.0)) + uFlash*vec3(0.5,0.62,0.9)*(0.06 + (0.2+0.8*edge)*fl*fl*0.95);
        c = mix(c, cc, cl*smoothstep(0.015, 0.22, h)*0.92);
        float az = atan(d.x, -d.z); float hh = (0.006 + (0.034*texture2D(uNoise, vec2(az*0.16 + 0.31, 0.37)).a + 0.010*texture2D(uNoise, vec2(az*0.9, 0.71)).a)*smoothstep(1.3, 0.2, abs(az - 0.45)))*uHills;
        c = mix(c, mix(skyBase(vec3(d.x, 0.0, d.z))*0.34, c, 0.12), smoothstep(hh, hh - 0.004, d.y)*step(0.001, uHills));
        gl_FragColor = vec4(c, 1.0); ${OUT} }`,
  });
  const add = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending };
  const beam = V({
    name: 'legend-beam', side: THREE.DoubleSide, ...add, uniforms: U.beam,
    vertexShader: 'varying vec3 vN, vW; varying float vA; void main(){ vec4 w = modelMatrix*vec4(position,1.0); vW = w.xyz; vA = uv.y; vN = normalize(mat3(modelMatrix)*normal); gl_Position = projectionMatrix*viewMatrix*w; }',
    fragmentShader: `uniform float uExp, uBeam; varying vec3 vN, vW; varying float vA; void main(){ float e = abs(dot(normalize(vN), normalize(cameraPosition - vW))); float f = (1.0 - vA); gl_FragColor = vec4(vec3(1.0,0.72,0.38)*uBeam*e*e*(f*f*0.13 + f*f*f*f*f*f*0.30), 1.0); ${OUT} }`,
  });
  const bolt = V({ name: 'legend-bolt', side: THREE.DoubleSide, ...add, uniforms: U.bolt, vertexShader: 'void main(){ gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }', fragmentShader: `uniform float uExp, uBolt; void main(){ gl_FragColor = vec4(vec3(0.75,0.86,1.0)*uBolt*3.0, 1.0); ${OUT} }` });
  // הילות (פנסים, המגדלור) ורסס — נקודות
  const glow = V({
    name: 'legend-glow', ...add, uniforms: U.glow,
    vertexShader: 'attribute vec4 g; uniform vec3 uO; uniform float uPx; varying float vI; varying float vHot; void main(){ vI = abs(g.y); vHot = g.z; vec4 m = viewMatrix*vec4(position + uO,1.0); m.xyz *= 1.0 - min(0.5, 1.2/max(1.0,length(m.xyz))); gl_PointSize = vI > 0.001 ? min(900.0, g.x*uPx/max(0.5,-m.z)) : 0.0; gl_Position = projectionMatrix*m; }',
    fragmentShader: `uniform float uExp; varying float vI, vHot; void main(){ float r = length(gl_PointCoord - 0.5)*2.0; if (r > 1.0) discard; float a = 1.0 - r; vec3 c = mix(vec3(1.0,0.42,0.12), vec3(1.0,0.78,0.45), vHot)*(a*a*a*0.30) + vec3(1.0,0.80,0.52)*pow(a, 14.0)*1.6; gl_FragColor = vec4(c*vI, 1.0); ${OUT} }`,
  });
  const spray = V({
    name: 'legend-spray', transparent: true, depthWrite: false, uniforms: U.spray,
    vertexShader: `attribute vec4 g; uniform vec3 uO; uniform vec4 uE, uD; uniform float uPx, uT; varying float vA; varying vec2 vO;
      void main(){ vO = g.xy*7.0; float life = 1.1 + g.w*0.9; float tau = uE.w >= 0.0 ? uE.w - g.w*0.22 : fract(g.x*7.31 + uT/life)*life; float on = step(0.0, tau)*step(tau, life);
        vec3 v = vec3((g.x-0.5)*uD.x, (0.35 + g.y*0.65)*uD.y, (g.z-0.5)*uD.x); v.xz += vec2(uD.z, uD.w);
        vec3 p = uE.xyz + vec3(g.z-0.5, 0.0, g.y-0.5)*3.2 + v*tau; p.y -= 4.9*tau*tau; vA = on*(1.0 - tau/life)*(1.0 - tau/life)*1.4*smoothstep(0.0, 0.08, tau); vec4 m = viewMatrix*vec4(p + uO, 1.0);
        gl_PointSize = min(240.0, (0.25 + g.w*g.w*1.0 + tau*0.7)*uPx/max(1.0,-m.z))*step(0.001, vA); gl_Position = projectionMatrix*m; }`,
    fragmentShader: `uniform float uExp, uFlash, uDim, uAmt; uniform sampler2D uNoise; varying float vA; varying vec2 vO; void main(){ float r = length(gl_PointCoord - 0.5)*2.0; float a = max(0.0, 1.0 - r); a *= smoothstep(0.52, 0.86, texture2D(uNoise, gl_PointCoord*0.16 + vO).b)*1.5; gl_FragColor = vec4(vec3(0.17,0.225,0.28)*uDim + uFlash*vec3(0.6,0.75,1.0), a*vA*0.7*uAmt); ${OUT} }`,
  });
  const rain = V({
    name: 'legend-rain', transparent: true, depthWrite: false, uniforms: U.rain,
    vertexShader: 'attribute vec4 g; uniform float uT; varying float vA; void main(){ vec3 b = vec3(34.0,20.0,34.0); vec3 v = vec3(-7.0,-26.0,3.0); vec3 p = mod(g.xyz*b + v*uT*(0.85+0.3*g.x) - cameraPosition, b) - b*0.5; float d = length(p); p += cameraPosition + v*0.026*g.w; vA = smoothstep(17.0, 6.0, d)*smoothstep(1.0, 3.0, d)*(1.0 - g.w*0.8); gl_Position = projectionMatrix*viewMatrix*vec4(p,1.0); }',
    fragmentShader: `uniform float uExp, uFlash, uRain, uDim; varying float vA; void main(){ gl_FragColor = vec4(vec3(0.20,0.28,0.36)*(0.4+0.6*uDim) + uFlash*vec3(0.5,0.6,0.8), vA*uRain*0.42); ${OUT} }`,
  });
  return { solid, sea, dome, beam, bolt, glow, spray, rain };
}

// ===== התסריט: כל פעימה — אורך, סוף הדיבור, צלילים, ופונקציית תמונה =====
// תנוחה מצפה: גובה, עלרוד וגלגול לפי הגלים
function floatPose(x, z, h, t, sea, k = 0.8) {
  const s = Math.sin(h), c = Math.cos(h), at = (a, b) => waveH(x + s * b + c * a, z + c * b - s * a, t, sea);
  const f = at(0, 13), m = at(0, 0), r = at(0, -13), p = at(4, 0), q = at(-4, 0);
  return { x, z, h, y: ((f + m * 1.4 + r) / 3.4) * k, pitch: Math.atan2(r - f, 26) * k, roll: Math.atan2(p - q, 8) * 0.55 * k + Math.sin(t * 0.8) * 0.05 * sea };
}
const BLANK = () => ({ dawn: 0, sea: 1, dim: 1, flash: 0, flashDir: [0.3, 0.35, -0.9], bolt: null, key: [0.18, 0.2, -1], keyC: [0.05, 0.085, 0.12], fog: 0.0062, rain: 1, hills: 0, tear: 0.3,
  ship: null, hull: 1, wake: 1, lan: [1, 1, 1], house: null, lamp: 0, beam: 0, reef: null, crew: 'captain', near: false, wheel: 0, em: null, cam: null });
// ברק: [רגע, עוצמה] — הבזק כפול שדועך
const flashAt = (t, list) => { let f = 0; for (const [a, k] of list) { const d = t - a; if (d >= 0 && d < 1.1) f = Math.max(f, k * (Math.exp(-d * 5.5) * (d > 0.07 && d < 0.13 ? 0.25 : 1) + (d > 0.13 ? Math.exp(-(d - 0.13) * 7) * 0.5 : 0))); } return f; };
// נקודה על הסיפון → עולם
const _sm = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _one = new THREE.Vector3(1, 1, 1);
const shipMatrix = (s, out = _sm) => out.compose(_v.set(s.x, s.y, s.z), _q.setFromEuler(_e.set(s.pitch, s.h, s.roll, 'YXZ')), _one);
const onShip = (s, p) => { const v = new THREE.Vector3(...p).applyMatrix4(shipMatrix(s)); return [v.x, v.y, v.z]; };
// מצלמה על הסיפון: "נושמת" עם הספינה, אבל פחות ממנה (כמו מצלמה ביד)
const deckCam = (s, at, look, fov, k = 0.6) => { const soft = { ...s, pitch: s.pitch * k, roll: s.roll * k }; return cam(onShip(s, at), onShip(soft, look), fov); };
const cam = (p, l, fov) => ({ x: p[0], y: p[1], z: p[2], lx: l[0], ly: l[1], lz: l[2], fov });
const mix3 = (a, b, k) => a.map((v, i) => lerp(v, b[i], k));

const BEATS = [
  { // m10.03 — "אליקים בן־ארי, המייסד. הוא הגיע עם ספינה אחת, הנשר, ועם חלום" (זריחה, זיכרון חם)
    dur: 13.4, talk: 13.15, sounds: [[2.6, 'gull', 0.35], [7.4, 'gull', 0.3], [9.0, 'splash', 0.4]],
    at(t) {
      const o = BLANK(), T = t + 40;
      Object.assign(o, { dawn: 1, sea: 0.3, seaT: T, key: [0.16, 0.085, -1], keyC: [1.05, 0.46, 0.17], fog: 0.0036, rain: 0, tear: 0.1, hills: 1, lan: [0.7, 0.5, 0.7], crew: 'founder', wake: 0.7, hull: 0.3 });
      if (t < 6.0) { // הספינה נכנסת למפרץ מול השמש
        const u = t / 6; o.ship = floatPose(lerp(-15, 7, u), -66, Math.PI / 2 - 0.42, T, o.sea);
        o.cam = cam([lerp(-3, 1, u), lerp(2.2, 3.0, u), 8], [lerp(-6, 5, u), lerp(10.5, 9.5, u), -62], lerp(36, 32, ss(0, 1, u)));
      } else if (t < 9.0) { // המייסד בחרטום, מביט אל החוף
        const u = (t - 6) / 3; o.ship = floatPose(0, lerp(0, -9, u), Math.PI - 0.16, T, o.sea);
        o.cam = deckCam(o.ship, [lerp(-2.35, -1.85, u), 6.55, lerp(9.7, 10.4, u)], [lerp(0.7, 0.45, u), 6.45, 15.0], 40);
      } else { // הנשר על המפרש, השמש מאחוריו
        const u = ss(0, 1, (t - 9) / 4.6); o.ship = floatPose(0, lerp(-40, -34, (t - 9) / 4.4), -0.1, T, o.sea);
        o.cam = cam([lerp(-10.5, -6.5, u), lerp(2.6, 9.5, u), lerp(4.5, 3.5, u)], [lerp(0.5, 0, u), lerp(8.5, 14.6, u), -25], lerp(46, 38, u));
      }
      return o;
    },
  },
  { // m10.04 — "בלילה של סערה, הנשר חזרה למפרץ. על הסיפון — הקפטן, יומן הספינה, ומפה"
    dur: 18.2, talk: 17.5, sounds: [[0.25, 'thunder', 0.9], [2.55, 'thunder', 0.8], [5.9, 'splashBig', 0.6], [6.35, 'thunder', 0.7], [10.2, 'splash', 0.5], [12.3, 'thunder', 0.45]],
    at(t) {
      const o = BLANK(), T = t + 11; o.seaT = T; o.rain = ss(0, 0.8, t);
      const spin = t * 0.95;
      if (t < 4.9) { // הים הסוער, המגדלור חי, והספינה נגלית באור הברק
        o.flash = flashAt(t, [[0.12, 0.5], [2.42, 1]]); o.flashDir = [-0.42, 0.26, -0.87]; o.bolt = t > 2.3 ? [-150, -330, 1.0] : null;
        o.house = [46, -128, 0]; o.lamp = 1; o.beam = 1; o.spin = spin + 2.2;
        o.ship = floatPose(lerp(-42, -36, t / 5), lerp(-112, -106, t / 5), 0.75, T, 1);
        o.cam = cam([lerp(-2, 1, t / 5), lerp(6.4, 5.2, t / 5), 6], [lerp(-1, 4, t / 5), 12.5, -110], 44);
      } else if (t < 8.35) { // "הנשר חזרה למפרץ" — עולה על הגל אל המצלמה
        const u = (t - 4.9) / 3.45; o.flash = flashAt(t, [[6.0, 0.95]]); o.flashDir = [-0.3, 0.3, -0.9]; o.bolt = t > 5.9 ? [-120, -330, 0.9] : null;
        o.house = [70, -190, 0]; o.lamp = 1; o.beam = 1; o.spin = spin + 0.7;
        o.ship = floatPose(lerp(-13, -8.5, u), lerp(-62, -40, u), 0.27, T, 1); o.ship.pitch *= 1.25;
        o.cam = cam([5.5, 2.6 + waveH(5.5, 0, T, 1) * 0.45, 0], [lerp(-7, -4.5, u), lerp(8.6, 9.6, u), lerp(-48, -30, u)], 50);
        const e = onShip(o.ship, [0, 0.4, 17]); o.em = { p: e, tau: -1, d: [17, 7.5, 1, 3], amt: 1 };
      } else { // על הסיפון
        o.ship = floatPose(0, 0, 2.6, T, 0.8); o.key = [-0.2, 0.2, 1]; o.wheel = Math.sin(t * 1.15) * 0.5; o.near = true; o.sea = 0.8;
        if (t < 11.15) { // הקפטן אל ההגה
          const u = (t - 8.35) / 2.8; o.lan = [1, 2.2, 1];
          o.cam = deckCam(o.ship, [lerp(0.55, 0.95, u), QD + lerp(1.72, 1.86, u), lerp(-9.0, -9.5, u)], [lerp(0.5, 0.36, u), QD + 1.66, -12.0], lerp(40, 34, u));
        } else { // יומן הספינה — ואז המפה
          const u = ss(11.2, 17.2, t), v = ss(12.4, 14.0, t); o.lan = [1, 1.1, 1]; o.flash = flashAt(t, [[12.0, 0.35]]);
          o.cam = deckCam(o.ship, mix3([2.15, QD + 1.85, -9.62], [1.5, QD + 1.78 - u * 0.14, -10.0], v), mix3([2.2, QD + 0.95, -10.62], [1.52, QD + 0.95, -10.68], v), lerp(44, 38, u), 1);
        }
      }
      return o;
    },
  },
  { // m10.05 — "והמגדלור? באותו לילה הוא כבה. פשוט כבה. הספינה לא ראתה את הסלעים… ושקעה. מאז הוא לא נדלק"
    dur: 18.4, talk: 12.4, sounds: [[3.75, 'clank', 0.35], [6.75, 'thunder', 0.9], [8.35, 'thunder', 0.8], [9.4, 'crash', 1], [9.45, 'splashBig', 0.9], [9.75, 'boom', 0.55], [11.0, 'thunder', 0.7], [13.6, 'splashBig', 0.45], [16.0, 'splash', 0.35]],
    at(t) {
      const o = BLANK(), off = 3.75, dark = ss(off, off + 0.35, t) * (1 - ss(6.55, 6.8, t)); // שתי שניות של שקט: הים מאט, הגשם נעלם
      const T = 60 + (t < off ? t : t < 6.7 ? off + (t - off) * 0.35 : off + 2.95 * 0.35 + (t - 6.7)); o.seaT = T;
      if (t < 6.6) {
        // המגדלור מקרוב. מהבהב — וכבה
        const fl = t < 3.0 ? 1 : t < off ? (Math.sin(t * 43) * Math.sin(t * 17) > -0.15 ? 0.85 - (t - 3) * 0.35 : 0.08) : 0;
        o.lamp = fl; o.beam = fl; o.spin = 1.95 + Math.min(t, off) * 0.95; o.house = [4, -62, 0]; o.lan = [0, 0, 0]; o.ship = null; o.key = [0.5, 0.22, -0.9];
        o.rain = 1 - dark; o.dim = lerp(1, 0.42, dark);
        o.cam = cam([lerp(-19, -15, ss(0, 6.6, t)), lerp(5.2, 6.2, ss(0, 6.6, t)), -8], [lerp(1.5, 2.6, ss(0, 5, t)), lerp(25, 27, ss(0, 5, t)), -62], lerp(46, 42, ss(0, 6.6, t)));
        o.em = { p: [-2, 1.5, -45], tau: ((t * 0.42) % 1) * 2.4, d: [8, 9, 0, 1], amt: 0.7 * (1 - dark) };
        return o;
      }
      o.dim = 0.62; o.reef = [0, -100]; o.lan = [1, 1, 1];
      if (t < 9.3) { // מהחרטום: חושך, ברק — והסלעים כבר כאן
        const u = (t - 6.6) / 2.7, z = lerp(-34, -70, u * u * 0.55 + u * 0.45); o.flash = flashAt(t, [[6.85, 1], [8.3, 1]]); o.flashDir = [0.25, 0.32, -0.9]; o.bolt = t > 8.2 ? [95, -340, 1] : t > 6.75 ? [-60, -350, 0.8] : null;
        o.ship = floatPose(0.5, z, Math.PI, T, 1); o.key = [0.1, 0.16, -1];
        o.cam = deckCam(o.ship, [-1.0, 7.0, 11.2], [0.5, 5.3, 26], 54, 0.75);
        o.em = { p: [0, 0.5, -91], tau: ((t * 0.5) % 1) * 2, d: [11, 12, 0, 2], amt: 1 };
        return o;
      }
      const hit = t - 9.3, jolt = Math.exp(-hit * 3.2) * Math.sin(hit * 24);
      if (t < 11.4) { // ההתנגשות, מהצד
        const run = 1 - Math.exp(-hit * 2.6); o.ship = floatPose(0.5, -73.5 - run * 3.2, Math.PI, T, 0.75);
        o.ship.y += run * 1.5; o.ship.pitch -= run * 0.17 - jolt * 0.03; o.ship.roll += run * 0.16 + jolt * 0.05;
        o.flash = flashAt(t, [[9.3, 0.9], [10.7, 0.85]]); o.flashDir = [-0.75, 0.3, -0.6]; o.key = [-0.8, 0.2, -0.65]; o.lan = [1, 1, hit < 0.5 ? 1 : 0.15];
        const sh = Math.exp(-hit * 2.2) * 0.5; o.cam = cam([29 + Math.sin(hit * 41) * sh, 4.4 + Math.sin(hit * 37) * sh, -66], [2, 8.8 + Math.sin(hit * 31) * sh, -84], 50);
        o.em = { p: [1.5, 1.5, -92], tau: hit, d: [13, 19, 3, 5], amt: 2.2 };
        return o;
      }
      // שוקעת: נוטה, הפנסים כבים אחד אחד, ומאחור — המגדלור הכבוי
      const s = t - 11.4, u = clamp(s / 6.6), k = u * u * (1.5 - 0.5 * u);
      o.ship = floatPose(0.5, -76.7, Math.PI, T, 0.6 * (1 - u)); o.ship.y += 1.2 - k * 9 - k * k * 17; o.ship.pitch += -0.15 + k * 1.05; o.ship.roll += 0.2 + k * 0.55; o.hull = 1 - ss(0.0, 0.8, s); o.wake = 1;
      o.lan = [s < 4.3 ? 1 : Math.max(0, 0.8 - (s - 4.3) * 1.1), s < 2.3 ? 1 : 0, 0]; o.house = [-44, -178, 0]; o.lamp = 0; o.key = [-0.32, 0.14, -1]; o.rain = 1 - ss(3.5, 6.5, s) * 0.75;
      o.flash = flashAt(t, [[12.4, 0.75], [15.0, 0.4]]); o.flashDir = [-0.3, 0.3, -0.9]; o.bolt = t > 12.3 && t < 14 ? [-190, -340, 0.9] : null; o.sea = lerp(1, 0.6, u); o.dim = lerp(0.8, 0.6, ss(4, 7, s));
      o.cam = cam([lerp(25, 29, s / 7), lerp(5.4, 8.5, ss(0, 7, s)), lerp(-36, -28, s / 7)], [lerp(-3, -8, ss(0, 7, s)), lerp(8.5, 6.0, ss(0, 6, s)), -86], lerp(50, 46, s / 7));
      o.em = { p: [1, 0.4, -84], tau: -1, d: [9, 7, 0, 0], amt: 0.9 * (1 - ss(4.6, 6.2, s)) };
      return o;
    },
  },
];

// ===== הבמה =====
export function createLegend(E) {
  const st = { on: false, i: 0, t: 0, disp: 0, rate: 1, next: null, said: 0, loops: [], err: null, hud: null, near: null };
  let S = null, vig = null, job = null;
  const R = () => E.api('render'), P = () => E.api('player'), A = () => E.api('audio');

  function build() {
    const g = sceneGroup(E, 'mission:legend');
    const noise = noiseTexture(), atlas = paintAtlas(), u = (value) => ({ value });
    const sh = { uDawn: u(0), uFlash: u(0), uDim: u(1), uExp: u(1), uKey: u(new THREE.Vector3()), uFlashDir: u(new THREE.Vector3(0, 1, 0)), uT: u(0), uNoise: u(noise), uFog: u(0.006), uSea: u(1), uPx: u(600),
      uL: u([0, 1, 2, 3].map(() => new THREE.Vector4(0, -500, 0, 0))), uShip: u(new THREE.Vector4(0, 0, 0, 1)), uHull: u(1), uWake: u(1), uGrid: u(new THREE.Vector4(0, 0, 0, 1)), uO: u(new THREE.Vector3()) };
    const pick = (...k) => Object.fromEntries(k.map((n) => [n, sh[n]])), sky = ['uDawn', 'uFlash', 'uDim', 'uExp', 'uKey', 'uFlashDir'];
    const U = {
      solid: { ...pick(...sky, 'uT', 'uNoise', 'uFog', 'uL', 'uO'), uAtlas: u(atlas), uGlow: u(new THREE.Vector4(1, 1, 1, 0)), uKeyC: u(new THREE.Vector3()), uTear: u(0.3) },
      sea: { ...pick(...sky, 'uT', 'uNoise', 'uFog', 'uL', 'uSea', 'uShip', 'uHull', 'uWake', 'uGrid', 'uO'), uReef: u(REEF.map(() => new THREE.Vector4(0, -9999, 1, 0))), uIsle: u(new THREE.Vector4(0, -9999, 1, 0)) },
      sky: { ...pick(...sky, 'uT', 'uNoise'), uHills: u(0) },
      beam: { ...pick('uExp'), uBeam: u(0) }, bolt: { ...pick('uExp'), uBolt: u(0) }, glow: pick('uExp', 'uPx', 'uO'),
      spray: { ...pick('uExp', 'uPx', 'uT', 'uFlash', 'uDim', 'uO', 'uNoise'), uE: u(new THREE.Vector4()), uD: u(new THREE.Vector4()), uAmt: u(0) },
      rain: { ...pick('uExp', 'uT', 'uFlash', 'uDim'), uRain: u(1) },
    };
    const M = materials(U), mesh = (geo, m, parent = g, K = THREE.Mesh) => { const o = new K(geo, m); o.frustumCulled = false; o.userData.own = [geo]; parent.add(o); return o; };
    const ship = new THREE.Group(); g.add(ship);
    const hull = mesh(buildShip(), M.solid, ship); mesh(buildRigging(), M.solid, ship, THREE.LineSegments);
    const wheel = mesh(buildWheel(), M.solid, ship); wheel.position.set(0, QD + 1.0, -11.42); wheel.scale.setScalar(0.8);
    const captain = mesh(buildMan({ arms: [[[-0.44, 1.14, 0.2], [-0.42, 1.12, 0.5]], [[0.45, 1.08, 0.18], [0.4, 0.86, 0.49]]], lean: 0.03, q: 0.85 }), M.solid, ship); captain.position.set(0, QD + 0.2, -12.0);
    const founder = mesh(buildMan({ coat: 0x3a2a1e, beard: 0x3a2a1c, hat: 'brim', q: 0.85, arms: [[[-0.4, 1.16, 0.12], [-0.3, 1.14, 0.42]], [[0.43, 1.14, -0.02], [0.3, 1.0, 0.22]]] }), M.solid, ship); founder.position.set(0.35, 4.98, 14.4); founder.rotation.y = -0.1;
    const sailor = buildMan({ coat: 0x4a4420, beard: 0x4a3420, hat: 'sou', q: 0.6, arms: [[[-0.36, 1.3, 0.26], [-0.12, 1.42, 0.46]], [[0.38, 1.42, 0.24], [0.1, 1.62, 0.42]]], lean: -0.05 });
    const crew = [[-3.0, 3.4, 1.35], [3.1, 6.2, -1.7]].map(([x, z, ry], i) => { const o = i ? new THREE.Mesh(sailor, M.solid) : mesh(sailor, M.solid, ship); o.frustumCulled = false; ship.add(o); o.position.set(x, deckY(z) + 0.05, z); o.rotation.y = ry; return o; });
    const house = mesh(buildLighthouse(), M.solid), reef = mesh(buildReef(), M.solid);
    // האלומה: שני חרוטים מנוגדים
    const beam = new THREE.Group(); { const c = new THREE.CylinderGeometry(1.1, 17, 190, 18, 6, true); c.translate(0, -95, 0); c.rotateX(-Math.PI / 2); const uv = c.attributes.uv, ps = c.attributes.position; for (let i = 0; i < uv.count; i++) uv.setY(i, Math.abs(ps.getZ(i)) / 190); const a = mesh(c, M.beam, beam), b = new THREE.Mesh(c, M.beam); b.frustumCulled = false; b.rotation.y = Math.PI; beam.add(b); a.rotation.x = b.rotation.x = 0; g.add(beam); }
    const bolt = mesh(buildBolt(), M.bolt);
    // הים: גזרה סביב המצלמה, צפופה מקרוב
    { const RN = 62, SN = 64, p = [], idx = []; for (let i = 0; i <= RN; i++) { const r = 1.6 * Math.exp((i / RN) * Math.log(520)); for (let j = 0; j <= SN; j++) { const a = (j / SN - 0.5) * 2.75; p.push(Math.sin(a) * r, 0, Math.cos(a) * r); } } for (let i = 0; i < RN; i++) for (let j = 0; j < SN; j++) { const a = i * (SN + 1) + j; idx.push(a, a + SN + 1, a + 1, a + 1, a + SN + 1, a + SN + 2); } const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); q.setIndex(idx); mesh(q, M.sea).renderOrder = 1; }
    mesh(new THREE.SphereGeometry(1, 24, 14), M.dome).renderOrder = -5;
    const rnd = rngOf(5), pts = (n, m, K, pair) => { const q = new THREE.BufferGeometry(), a = new Float32Array(n * 4 * (pair ? 2 : 1)); for (let i = 0; i < n; i++) { const s = [rnd(), rnd(), rnd(), rnd()]; if (pair) { a.set([s[0], s[1], s[2], 0, s[0], s[1], s[2], 1], i * 8); } else a.set(s, i * 4); } q.setAttribute('position', new THREE.BufferAttribute(new Float32Array(a.length / 4 * 3), 3)); q.setAttribute('g', new THREE.BufferAttribute(a, 4)); return mesh(q, m, g, K); };
    const rain = pts(1100, M.rain, THREE.LineSegments, true), spray = pts(520, M.spray, THREE.Points), glow = pts(4, M.glow, THREE.Points);
    rain.renderOrder = 8; spray.renderOrder = 6; glow.renderOrder = 7; beam.children.forEach((o) => { o.renderOrder = 5; }); bolt.renderOrder = 4;
    hull.userData.own.push(noise, atlas, ...Object.values(M));
    g.traverse((o) => { o.layers.set(LEGEND_LAYER); o.castShadow = o.receiveShadow = false; o.userData.shadow = false; o.userData.tcShadowSet = true; });
    let tris = 0; g.traverse((o) => { if (o.isMesh) tris += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3; });
    return { g, U, sh, ship, wheel, captain, founder, crew, house, reef, beam, bolt, rain, spray, glow, tris: Math.round(tris) };
  }

  // מצב העולם לפי תמונה מחושבת. O — הראשית של הבמה (מקום השחקן): הכול יחסית אליה, גם בשיידרים (uO) — דיוק ולא תלוי במקום
  const O = new THREE.Vector3();
  function apply(o) {
    const { sh, U } = S, rn = R().renderer && R().renderer(), T = o.seaT;
    // החשיפה של המשחק לא משפיעה על הזיכרון
    sh.uExp.value = 1.0 / Math.max(0.05, (rn && rn.toneMappingExposure) || 1);
    sh.uO.value.copy(O); sh.uDawn.value = o.dawn; sh.uFlash.value = o.flash; sh.uDim.value = o.dim; sh.uKey.value.set(...o.key).normalize(); sh.uFlashDir.value.set(...o.flashDir).normalize();
    sh.uT.value = T; sh.uSea.value = o.sea; sh.uFog.value = o.fog; U.sky.uHills.value = o.hills; U.solid.uKeyC.value.set(...o.keyC).multiplyScalar(o.dim); U.solid.uTear.value = o.tear;
    const fl = (i) => 0.92 + 0.08 * Math.sin(T * (9 + i * 2.3)) * Math.sin(T * (5.1 + i));
    S.ship.visible = !!o.ship;
    const G = S.glow.geometry, gp = G.attributes.position, gg = G.attributes.g, L = sh.uL.value;
    if (o.ship) {
      shipMatrix(o.ship, S.ship.matrix); S.ship.matrix.decompose(S.ship.position, S.ship.quaternion, S.ship.scale);
      sh.uShip.value.set(o.ship.x, o.ship.z, Math.sin(o.ship.h), Math.cos(o.ship.h));
    } else sh.uShip.value.set(0, 9000, 0, 1);
    sh.uHull.value = o.ship ? o.hull : 0; sh.uWake.value = o.ship ? o.wake : 0;
    LAN.forEach((l, i) => {
      const k = o.ship ? o.lan[i] * fl(i) : 0, p = o.ship ? onShip(o.ship, l) : [0, -500, 0];
      L[i].set(p[0], p[1], p[2], k * [2.6, 1.5, 2.4][i]); gp.setXYZ(i, p[0], p[1], p[2]); gg.setXYZW(i, [7, 1.5, 5][i], k * [1, 0.3, 0.9][i], 0.3, 0);
    });
    U.solid.uGlow.value.set(o.lan[0] * fl(0), o.lan[1] * fl(1), o.lan[2] * fl(2), o.lamp);
    S.wheel.rotation.z = o.wheel; S.wheel.visible = o.near; S.crew.forEach((c) => { c.visible = o.near || o.dawn > 0; }); S.captain.visible = o.crew === 'captain'; S.founder.visible = o.crew === 'founder'; S.crew.forEach((c, i) => { c.rotation.x = Math.sin(T * 1.7 + i * 2) * 0.07; }); S.captain.rotation.set(0, Math.sin(T * 0.5) * 0.06, o.ship ? -o.ship.roll * 0.45 : 0);
    // המגדלור
    S.house.visible = !!o.house; S.beam.visible = o.beam > 0.01 && !!o.house;
    if (o.house) {
      const [x, z] = o.house; S.house.position.set(x, 0, z); S.beam.position.set(x, LAMP_Y, z); S.beam.rotation.set(0, o.spin || 0, 0); U.beam.uBeam.value = o.beam; U.sea.uIsle.value.set(x, z + 3, 15.5, 0);
      const c = o.cam, a = Math.atan2(c.x - x, c.z - z), face = Math.pow(Math.abs(Math.cos((o.spin || 0) - a)), 40); // האלומה פונה אלינו
      L[3].set(x, LAMP_Y, z, o.lamp * (6 + face * 26)); gp.setXYZ(3, x, LAMP_Y, z); gg.setXYZW(3, 26 + face * 44, o.lamp * (0.75 + face * 0.75), 1, 0);
    } else { L[3].set(0, -500, 0, 0); gg.setXYZW(3, 1, 0, 0, 0); U.sea.uIsle.value.set(0, -99999, 1, 0); }
    gp.needsUpdate = gg.needsUpdate = true;
    S.reef.visible = !!o.reef; if (o.reef) S.reef.position.set(o.reef[0], 0, o.reef[1]);
    U.sea.uReef.value.forEach((v, i) => { const q = REEF[i]; if (o.reef) v.set(q[0] + o.reef[0], q[1] + o.reef[1], (q[2] + q[4]) / 2, 0); else v.set(0, -99999, 1, 0); });
    S.bolt.visible = !!o.bolt && o.flash > 0.12; if (o.bolt) { S.bolt.position.set(o.bolt[0], 0, o.bolt[1]); S.bolt.scale.set(o.bolt[2] * (o.bolt[0] > 0 ? -1 : 1), o.bolt[2], 1); S.bolt.rotation.y = Math.atan2(o.cam.x - o.bolt[0], o.cam.z - o.bolt[1]); U.bolt.uBolt.value = o.flash; }
    S.rain.visible = o.rain > 0.02; U.rain.uRain.value = o.rain;
    S.spray.visible = !!o.em && o.em.amt > 0.02; if (o.em) { U.spray.uE.value.set(o.em.p[0], o.em.p[1], o.em.p[2], o.em.tau); U.spray.uD.value.set(...o.em.d); U.spray.uAmt.value = o.em.amt; }
    // רשת הים פונה לכיוון המבט, ומתחילה קצת מאחורי המצלמה
    const c = o.cam, d = Math.hypot(c.lx - c.x, c.lz - c.z) || 1, dx = (c.lx - c.x) / d, dz = (c.lz - c.z) / d; sh.uGrid.value.set(c.x - dx * 7, c.z - dz * 7, dx, dz);
    const dom = rn && rn.domElement; sh.uPx.value = (dom ? dom.height : 720) / (2 * Math.tan((c.fov * Math.PI) / 360));
  }
  const camera = (c) => P().cameraCut({ x: c.x + O.x, y: c.y + O.y, z: c.z + O.z, lx: c.lx + O.x, ly: c.ly + O.y, lz: c.lz + O.z, fov: c.fov, duration: 9999, then: 'hold' });

  // בכל פריים: מציגים את מה שהמצלמה כבר קיבלה בפריים הקודם (player רץ לפנינו), ומכינים את הבא — בלי "קפיצה" בחיתוך
  function frame(dt) {
    if (!st.on || st.err) return;
    try {
      const d = st.t - st.disp; st.disp = Math.abs(d) > 0.3 ? st.t : st.disp + clamp(dt * st.rate + (d - dt * st.rate) * 0.2, 0, 0.3);
      if (st.next) apply(st.next);
      st.next = BEATS[st.i].at(Math.min(st.disp, BEATS[st.i].dur + 0.6)); camera(st.next.cam);
      if (st.hud && st.hud.dataset.hud === '') st.hud.dataset.hud = 'cine'; // חזרו מהשהיה
    } catch (e) { st.err = String((e && e.message) || e); console.warn('[legend] ' + st.err); L.dispose(); }
  }

  const L = {
    active: () => st.on,
    start() {
      if (st.on) return true;
      const r = R();
      if (!r || !r.setInterior || !r.renderer || !r.renderer()) return false; // בלי ציור — רק שומעים
      try {
        const p = E.pos(); O.set(p.x, Number.isFinite(p.y) ? p.y : 0, p.z);
        S = build(); S.g.position.copy(O); S.g.updateMatrixWorld(true); S.g.userData.legend = L;
        st.on = true; st.disp = st.t; st.err = null;
        st.next = BEATS[st.i].at(st.t); apply(st.next); camera(st.next.cam);
        r.setInterior(LEGEND_LAYER);
        st.hud = document.querySelector('.tcui'); if (st.hud) st.hud.dataset.hud = 'cine';
        const cv = r.canvas && r.canvas();
        if (cv && cv.parentNode) { vig = document.createElement('div'); vig.className = 'tc-legend-vig'; vig.style.cssText = 'position:absolute;inset:0;pointer-events:none;z-index:1;background:radial-gradient(ellipse farthest-corner at 50% 48%,rgba(20,10,0,0) 42%,rgba(14,8,2,0.30) 74%,rgba(6,3,0,0.72) 100%)'; vig.innerHTML = '<style>.tcui[data-hud="cine"] :is(.hud,.helpl>:not(.helpscr)){opacity:0!important}</style>'; cv.after(vig); }
        job = addFx({ frame }); loops(); return true;
      } catch (e) { console.warn('[legend] ' + ((e && e.message) || e)); st.err = String((e && e.message) || e); L.dispose(); return false; }
    },
    beat(i, rate = 1) { st.i = clamp(i, 0, BEATS.length - 1); st.t = st.disp = 0; st.said = 0; st.rate = rate; if (st.on) loops(); },
    // צעד סימולציה: הזמן, הצלילים. dt=0 בהשהיה — הסצנה עומדת
    tick(dt) {
      const B = BEATS[st.i]; st.t += dt * st.rate;
      while (st.said < B.sounds.length && st.t >= B.sounds[st.said][0]) { const [at, id, v] = B.sounds[st.said++]; if (st.on && st.t - at < 0.6) try { A().play(id, { volume: v }); } catch { /* בלי שמע */ } }
      if (st.i === 2) { if (st.t > 3.75 && st.t < 6.6) hush(); else if (st.t >= 6.6 && !st.loops.length && st.on) loops(); }
    },
    setTime(t) { st.t = st.disp = t; st.next = BEATS[st.i].at(t); }, // לבדיקות ולצילומים
    sync(sec) { const B = BEATS[st.i]; st.rate = clamp(B.talk / Math.max(1, sec), 1, 2.4); if (st.t < 1) st.t = st.disp = 0; },
    rush() { const B = BEATS[st.i]; if (st.t < B.talk - 1.2) st.rate = Math.max(st.rate, 2.4); else if (st.t >= B.talk - 1.2) st.rate = 1; },
    time: () => st.t, ended: () => st.t >= BEATS[st.i].dur,
    info: () => ({ on: st.on, i: st.i, t: Math.round(st.t * 100) / 100, rate: st.rate, tris: S ? S.tris : 0, err: st.err }),
    dispose() {
      const was = st.on || !!S; st.on = false; st.next = null; hush();
      if (job) { removeFx(job); job = null; }
      if (vig) { vig.remove(); vig = null; }
      if (st.hud) { if (st.hud.dataset.hud === 'cine') st.hud.dataset.hud = ''; st.hud = null; }
      if (!was) return;
      try { R().setInterior(0); } catch { /* */ }
      if (S) { S.g.userData.dispose(); S = null; }
      try { P().cameraCut(null); } catch { /* */ }
    },
  };
  function hush() { for (const h of st.loops) try { A().stop(h); } catch { /* */ } st.loops = []; }
  function loops() {
    hush(); const storm = st.i > 0;
    for (const [id, v] of storm ? [['wind', 0.55], ['waves', 0.5], ['rain', 0.4]] : [['waves', 0.35], ['wind', 0.12]]) try { const h = A().play(id, { volume: v, loop: true }); if (h) st.loops.push(h); } catch { /* */ }
  }
  return L;
}

// ===== סוג השלב =====
const FADE_AT = 1.35, OPEN_AT = 2.1; // "שב, שב" — עוד בבית החולים; ואז המסך נפתח על הזיכרון
const ui = (E) => E.api('ui');
const legend = {
  enter(M, s, st, E) {
    st.ph = 'wait'; st.k = -1; st.L = createLegend(E);
    try { E.api('audio').preload((s.lines || []).map((l) => l.id)); } catch { /* */ }
  },
  say(M, s, st, E) {
    st.k++; st.lineDone = false; st.skipped = false; st.L.beat(Math.min(st.k, BEATS.length - 1));
    const k = st.k; E.say(M, { kind: 'scene', lines: [s.lines[k]] }, () => { if (st.k === k) st.lineDone = true; });
  },
  open(st, E) { if (st.opened) return; st.opened = true; st.L.start(); ui(E).fade(false, 1100); },
  tick(M, s, st, E, dt) {
    const L = st.L, n = (s.lines || []).length;
    if (!n) return 'done';
    if (st.ph === 'wait') {
      if (E.busy(M)) return null; // שורות של השלב הקודם עוד נשמעות
      st.ph = 'play'; st.locked = true; E.api('player').setControlEnabled(false); legend.say(M, s, st, E); return null;
    }
    if (st.ph === 'out') { st.out += dt; if (st.out < 0.7) return null; legend.close(st, E); return 'done'; }
    L.tick(dt);
    if (!st.opened) {
      if (!st.faded && L.time() >= FADE_AT) { st.faded = true; ui(E).fade(true, 650); }
      if (st.faded && L.time() >= OPEN_AT) legend.open(st, E);
    }
    if (st.lineDone) {
      if (!st.skipped && !L.ended() && M.stepT < 80) { L.rush(); return null; } // השורה נגמרה, התמונה עוד לא
      if (st.k + 1 < n) { legend.say(M, s, st, E); if (!st.opened) { ui(E).fade(true, 0); legend.open(st, E); } return null; }
      st.ph = 'out'; st.out = 0; ui(E).fade(true, 550); M.dirty = true;
    }
    return null;
  },
  close(st, E) { // חזרה לעולם: מאחורי מסך שחור, כי המצלמה "טסה" חזרה אל השחקן
    if (st.closed) return;
    st.closed = true; st.L.dispose();
    if (st.locked) { st.locked = false; E.api('player').setControlEnabled(true); }
    if (st.faded || st.opened) { ui(E).fade(true, 0); ui(E).fade(false, 1000); }
  },
  exit(M, s, st, E) { if (st.L) legend.close(st, E); },
  event(M, s, st, E, type, e) { if (type === 'audio:voice-start' && st.ph === 'play' && s.lines[st.k] && e.lineId === s.lines[st.k].id && Number(e.duration) > 0) st.L.sync(Number(e.duration)); },
  // F — השורה הבאה; אחרי השורה האחרונה (הספינה עוד שוקעת) — סוף
  wantsInteract: (M, s, st) => st.ph === 'play',
  interact(M, s, st, E) { if (st.ph !== 'play') return false; const c = E.speaking(); if (st.lineDone || (c && c.id === s.lines[st.k].id)) st.skipped = true; return st.lineDone; },
  objective: (M, s) => (s.objective ? s.objective + ' · F — לדלג' : 'F — לדלג'),
  target: () => null,
};
export const HANDLERS = { legend };
// ההקלטות מוכנות עוד לפני שמגיעים לבית החולים — שהסיפור לא יתחיל בשקט
export const HOOKS = { 'm10.s1': { enter(M, s, st, E) { try { E.api('audio').preload(['m10.03', 'm10.04', 'm10.05']); } catch { /* */ } } } };
