// הכיכר בפסטיבל (m26 ואילך): במה, שרשראות נורות ודגלונים מעל הכיכר והרחובות סביבה, דוכנים, ספסל של מנשה — וב-m29 גם הקהל, המקהלה והזיקוקים.
// עצם אחד לכל המשחק (FEST): נבנה רק כשהשחקן קרוב, בפרוסות קטנות (מ"ש בודדים לצעד), ונמחק כשמתרחקים. הבמות של ch6_festival.js רק מפעילות אותו.
// ציור: תפאורה אפויה (צבע + אור בקודקודים, MeshBasic) — 3 רשתות (גוף, אורות, כתמי אור על הרצפה) + שלטים (טקסטורה אחת) + קהל (2) + בלונים (1).
// קואורדינטות הבמה: SQ.p(r, f, y) — r ימינה (דרום), f קדימה מהבמה אל הקהל (מזרח), y מעל הרצפה.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { groundY, clamp } from '../jobs/fx.js';
import { createCrowd, rand, dist, headingOf, isLow } from './ch56_kit.js';
import { createFireworks } from './ch56_fireworks.js';
import { prepareChoir, dropChoir } from './ch56_choir_sound.js';
import { createShow } from './ch56_show.js';

export const SQ = {
  x: 1926.5, z: 1719, h: Math.PI / 2, y: 6.13, W: 16, D: 9, H: 1.1, // הבמה: מרכז, כיוון (אל הקהל), רוחב, עומק, גובה
  cx: 1961, cz: 1720.6, // מרכז הכיכר (המזרקה)
  p: (r, f, y = 0) => ({ x: 1926.5 + f, y: SQ.y + y, z: 1719 + r, h: Math.PI / 2 }),
};
const TAU = Math.PI * 2;
const NEAR = 260, FAR = 360, PEOPLE = 210;
export const SPOTS = {
  mic: SQ.p(1.6, 3.4, SQ.H), host: SQ.p(-2.4, 3.2, SQ.H), conduct: SQ.p(0, 0.9, SQ.H),
  zeev: { ...SQ.p(-6.2, 13), h: -1.2 }, shmuel: { ...SQ.p(8.4, 15.5), h: -1.9 }, yoni: { ...SQ.p(-10.5, 21), h: -1.3 },
  bench: { x: 1944.1, y: SQ.y, z: 1689.9, h: -2.95 }, unload: { x: 1913.6, z: 1727, h: 0 },
  speakerL: SQ.p(-9.4, 4.6), speakerR: SQ.p(9.4, 4.6),
};
const FOUNTAIN_R = 9.4;
// מגדל השעון (מכונה 59): x 1930–1941, z 1735.5–1746.5, והדלת מזרחה. הקהל, השרשראות והדוכנים לא נכנסים לשטח הזה
export const TOWER59 = { x0: 1929, x1: 1945.5, z0: 1734.5, z1: 1747.5 };
export const M4 = (x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), new THREE.Vector3(sx, sy, sz));

// ---------- אפייה ----------
// lit: אור נעים מהבמה ומהנורות (רך, לפי הנורמל); glow — מאיר בעצמו
export function baker(lights) {
  // כותבים ישר למערכים שגדלים (בלי עצם גאומטריה לכל קופסה): מאות חלקים במ"ש בודדים
  let pos = new Float32Array(9000), col = new Float32Array(9000), n = 0;
  const c = new THREE.Color(), nm = new THREE.Matrix3(), src = new Map();
  const grow = (k) => { if (n + k <= pos.length) return; const L = Math.max(n + k, pos.length * 2), a = new Float32Array(L), b = new Float32Array(L); a.set(pos); b.set(col); pos = a; col = b; };
  const raw = (geo) => { let r = src.get(geo); if (!r) { const g = geo.index ? geo.toNonIndexed() : geo; r = { p: g.attributes.position.array, n: g.attributes.normal.array }; src.set(geo, r); if (g !== geo) g.dispose(); } return r; };
  const push = (geo, m, color, glow) => {
    const R = raw(geo), P = R.p, N = R.n, K = P.length, e = m ? m.elements : null;
    grow(K); c.set(color);
    if (m) nm.getNormalMatrix(m);
    const q = nm.elements;
    for (let i = 0; i < K; i += 3) {
      let x = P[i], y = P[i + 1], z = P[i + 2], a = N[i], b = N[i + 1], d = N[i + 2];
      if (e) {
        const X = e[0] * x + e[4] * y + e[8] * z + e[12], Y = e[1] * x + e[5] * y + e[9] * z + e[13], Z = e[2] * x + e[6] * y + e[10] * z + e[14]; x = X; y = Y; z = Z;
        const A = q[0] * a + q[3] * b + q[6] * d, B = q[1] * a + q[4] * b + q[7] * d, D = q[2] * a + q[5] * b + q[8] * d, l = Math.hypot(A, B, D) || 1; a = A / l; b = B / l; d = D / l;
      }
      let r = glow || 0.5 + 0.16 * b + 0.05 * a, wr = 0;
      if (!glow) for (let j = 0; j < lights.length; j++) {
        const L = lights[j], dx = L.x - x, dy = L.y - y, dz = L.z - z, D2 = dx * dx + dy * dy + dz * dz;
        wr += (L.k * Math.max(0.12, (a * dx + b * dy + d * dz) / (Math.sqrt(D2) + 0.01))) / (1 + D2 * 0.02);
      }
      r += wr * 0.55;
      pos[n] = x; pos[n + 1] = y; pos[n + 2] = z;
      col[n] = c.r * r * (1 + wr * 0.12); col[n + 1] = c.g * r; col[n + 2] = c.b * r * (1 - Math.min(0.3, wr * 0.12)); n += 3;
    }
  };
  const BOX = new THREE.BoxGeometry(1, 1, 1), CYL = new THREE.CylinderGeometry(0.5, 0.5, 1, 8), SPH = new THREE.OctahedronGeometry(0.5, 0);
  return {
    push,
    box: (x, y, z, w, h, l, color, o = {}) => push(BOX, M4(x, y, z, o.rx || 0, o.ry || 0, o.rz || 0, w, h, l), color, o.glow),
    cyl: (x, y, z, r, len, color, o = {}) => push(CYL, M4(x, y, z, o.rx || 0, o.ry || 0, o.rz || 0, r * 2, len, r * 2), color, o.glow),
    ball: (x, y, z, r, color, glow) => push(SPH, M4(x, y, z, 0, 0, 0, r * 2, r * 2, r * 2), color, glow),
    rod(a, b, r, color, glow) { const d = new THREE.Vector3(b.x - a.x, b.y - a.y, b.z - a.z), L = d.length(); const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); push(BOX, new THREE.Matrix4().compose(new THREE.Vector3((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2), q, new THREE.Vector3(r * 2, L, r * 2)), color, glow); },
    tri(a, b, d, color, glow) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([...a, ...b, ...d], 3)); g.computeVertexNormals(); push(g, null, color, glow); src.delete(g); g.dispose(); },
mesh(m, name) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos.slice(0, n), 3)); g.setAttribute('color', new THREE.BufferAttribute(col.slice(0, n), 3)); for (const x of [BOX, CYL, SPH]) x.dispose(); src.clear(); const o = new THREE.Mesh(g, m); o.name = name; return o; },
  };
}

// זר לאורך האדנית: שיחים עגולים, ומעליהם פרחים בני חמישה עלי כותרת סביב לב צהוב. כמה מאות משולשים לאדנית
let PETAL = null, HEART = null, BUSH = null;
function flowers(B, r0) {
  if (!PETAL) {
    const p = []; for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU, at = (d, w, y) => [Math.cos(a) * d - Math.sin(a) * w, y, Math.sin(a) * d + Math.cos(a) * w], c = [at(0.05, 0, 0), at(0.5, 0.36, 0.13), at(0.86, 0.36, 0.15), at(1.06, 0, 0.12), at(0.86, -0.36, 0.15), at(0.5, -0.36, 0.13)]; for (let k = 1; k < 5; k++) p.push(...c[0], ...c[k], ...c[k + 1]); }
    PETAL = new THREE.BufferGeometry(); PETAL.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); PETAL.setAttribute('normal', new THREE.Float32BufferAttribute(p.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
    HEART = new THREE.OctahedronGeometry(0.26, 0); BUSH = new THREE.SphereGeometry(1, 8, 4, 0, TAU, 0, Math.PI / 2);
  }
  const rnd = rand(Math.round(r0 * 100) + 900), C = ['#ff5a4d', '#fff2f6', '#ffc53a', '#ff8fb4', '#f7f3ff'];
  for (let i = 0; i < 6; i++) { const q = SQ.p(r0 - 1.42 + i * 0.568, -0.9, SQ.H + 0.47); B.push(BUSH, M4(q.x, q.y, q.z, 0, i, 0, 0.47, 0.2 + (i % 2) * 0.05, 0.36), i % 2 ? '#1d5a30' : '#26693a'); }
  for (let i = 0; i < 23; i++) {
    const u = -1.57 + i * 0.143, w = ((i * 2) % 3 - 1) * 0.27 + (rnd() - 0.5) * 0.08, y = 0.22 + 0.06 * rnd() - Math.abs(w) * 0.22, q = SQ.p(r0 + u, -0.9 + w, SQ.H + 0.47 + y), s = 0.1 + rnd() * 0.03;
    // נוטים קצת אל המצלמות: קדימה ולצד שלהם
    const m = M4(q.x, q.y, q.z, (rnd() - 0.5) * 0.5, rnd() * 6, -0.45 - w * 0.9, s, s, s); B.push(PETAL, m, C[i % 5]); B.push(HEART, M4(q.x, q.y + 0.012, q.z, 0, 0, 0, s, s, s), i % 5 === 2 ? '#a8571c' : '#ffc23a');
  }
}

// ---------- השלטים: טקסטורה אחת לכולם ----------
const FONT = '"Rubik","Assistant","Heebo","Arial Hebrew","Arial",sans-serif';
const SIGNS = [
  { t: 'פסטיבל טורבו סיטי', bg: '#16244f', fg: '#ffd76a', w: 8.6, h: 1.25 },
  { t: 'תירס חם', bg: '#c33d2b', fg: '#fff7e2' }, { t: 'מיץ רימונים', bg: '#8c1d3f', fg: '#ffe9d6' }, { t: 'בלונים', bg: '#1f6fb0', fg: '#fff' },
  { t: 'ופלים חמים', bg: '#9a5a1c', fg: '#fff3d8' }, { t: 'שתייה קרה', bg: '#14766b', fg: '#eafff8' }, { t: 'פיתות מהטאבון', bg: '#6b4a1f', fg: '#ffeec4' },
];
function signSheet() {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 512;
  const g = c.getContext('2d'); g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = 'rtl';
  const cell = (i) => (i === 0 ? [0, 0, 1024, 150] : [((i - 1) % 3) * 341, 160 + Math.floor((i - 1) / 3) * 176, 341, 168]);
  SIGNS.forEach((s, i) => {
    const [x, y, w, h] = cell(i);
    g.fillStyle = s.bg; g.fillRect(x, y, w, h);
    g.strokeStyle = s.fg; g.lineWidth = i ? 6 : 5; g.strokeRect(x + 9, y + 9, w - 18, h - 18);
    g.fillStyle = s.fg;
    let px = i ? 62 : 96; g.font = `800 ${px}px ${FONT}`;
    while (g.measureText(s.t).width > w - 60 && px > 20) { px -= 3; g.font = `800 ${px}px ${FONT}`; }
    g.fillText(s.t, x + w / 2, y + h / 2 + 4);
  });
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  return { tex, uv: (i) => { const [x, y, w, h] = cell(i); return [x / 1024, 1 - (y + h) / 512, (x + w) / 1024, 1 - y / 512]; } };
}

// ---------- העצם ----------
const DAY = new THREE.Color(1.25, 1.22, 1.16);
let F = null;
export const fest = () => F;

function make(E) {
  const R = E.api('render');
  const root = new THREE.Group(); root.name = 'ch56-festival';
  if (R && R.add) R.add(root);
  SQ.y = groundY(E, SQ.x + 12, SQ.z);
  for (const [k, s] of Object.entries(SPOTS)) if (Number.isFinite(s.y)) s.y = SQ.y + (k === 'mic' || k === 'host' || k === 'conduct' ? SQ.H : 0);
  const own = [], rnd = rand(2912);
  const f = { E, root, ready: false, crowd: null, choir: [], homes: [], riders: [], sounds: [], fw: null, t: 0, cheerTo: 0, cheerT: 0, people: false, cast: false, job: null, balloons: null, show: null, npcs: new Set() };
  const Y = SQ.y;
  let solidM = null, litM = null, poolM = null, signM = null;

  function* build() {
    // כל האורות שמאירים את התפאורה
    const LG = [{ x: SQ.x + 2, y: Y + 6.2, z: SQ.z - 5, k: 2.2 }, { x: SQ.x + 2, y: Y + 6.2, z: SQ.z + 5, k: 2.2 }];
    for (const [x, z] of [[1938, 1693], [1955, 1693], [1972, 1693], [1989, 1693], [1951, 1747], [1962, 1747], [1975, 1747], [1989, 1747]]) LG.push({ x, y: Y + 6, z, k: 1.3 });
    const B = baker(LG), L = baker([]);
    const ST = '#4a5260', NAVY = '#1b2b5c', GOLD = '#d9a93c', WOOD = '#7d6248';
    const bx = (r, fw, y, w, h, l, c, o) => { const p = SQ.p(r, fw, y); B.box(p.x, p.y, p.z, l, h, w, c, o); }; // w לאורך r, l לאורך f
    // רצפת הבמה, חצאית, פס זהב, מדרגות בשני הצדדים
    bx(0, 0, SQ.H - 0.06, SQ.W, 0.12, SQ.D, WOOD);
    for (let i = 0; i < 16; i++) bx(-SQ.W / 2 + 0.5 + i, SQ.D / 2 - 0.02, (SQ.H - 0.12) / 2, 0.98, SQ.H - 0.12, 0.06 + (i % 2) * 0.05, i % 2 ? NAVY : '#223468');
    for (const s of [-1, 1]) bx(s * (SQ.W / 2 - 0.03), 0, (SQ.H - 0.12) / 2, 0.06, SQ.H - 0.12, SQ.D, NAVY);
    bx(0, SQ.D / 2 + 0.05, SQ.H - 0.08, SQ.W, 0.1, 0.05, GOLD);
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) bx(s * (SQ.W / 2 + 0.2 + i * 0.34), 2.6, (SQ.H - 0.22 * (i + 1)) / 2 + 0.05, 0.34, SQ.H - 0.22 * (i + 1) + 0.05, 1.7, '#6d747f');
    // שלוש מדרגות של המקהלה
    for (let i = 0; i < 3; i++) bx(0, -3.65 + i * 0.95, SQ.H + 0.45 * (3 - i) * 0.5, 11.2, 0.45 * (3 - i), 0.95, i % 2 ? '#5e1f2a' : '#6b2631');
    // המסגרת: ארבעה עמודי מסבך וקורות
    const TOP = 6.3;
    for (const r of [-7.7, 7.7]) for (const fw of [-4.2, 4.2]) {
      for (const [a, b] of [[-0.16, -0.16], [0.16, -0.16], [-0.16, 0.16], [0.16, 0.16]]) { const p = SQ.p(r + a, fw + b, (TOP + 0) / 2); B.box(p.x, p.y, p.z, 0.06, TOP, 0.06, ST); }
      for (let y = 0.5; y < TOP; y += 0.8) { const a = SQ.p(r - 0.16, fw + 0.16, y), b = SQ.p(r + 0.16, fw + 0.16, y + 0.4); B.rod(a, b, 0.018, ST); const c = SQ.p(r + 0.16, fw - 0.16, y), d = SQ.p(r + 0.16, fw + 0.16, y + 0.4); B.rod(c, d, 0.018, ST); }
    }
    yield;
    for (const fw of [-4.2, 4.2]) { bx(0, fw, TOP, 15.8, 0.09, 0.09, ST); bx(0, fw, TOP + 0.42, 15.8, 0.09, 0.09, ST); for (let r = -7.6; r < 7.6; r += 0.8) B.rod(SQ.p(r, fw, TOP), SQ.p(r + 0.4, fw, TOP + 0.42), 0.02, ST); }
    for (const r of [-7.7, 7.7]) { bx(r, 0, TOP, 0.09, 0.09, 8.4, ST); bx(r, 0, TOP + 0.42, 0.09, 0.09, 8.4, ST); }
    // מסך אחורי: כחול לילה עם קרני זהב, וגג
    bx(0, -4.35, 3.75, 15.2, 5.1, 0.08, '#14204a');
    for (let i = 0; i < 9; i++) { const a = (i - 4) * 0.33, c = SQ.p(0, -4.29, 1.4); B.box(c.x, c.y + Math.cos(a) * 2.5, c.z + Math.sin(a) * 2.9, 0.02, 3.1, 0.24, i % 2 ? '#c98f2c' : '#2c4390', { rx: a }); }
    bx(0, 0, TOP + 0.55, 16.2, 0.08, 9.2, '#0f1830');
    // פנסי במה בקורה הקדמית ואלומה רכה — נורה וגוף
    for (let i = 0; i < 9; i++) { const r = -6.8 + i * 1.7, p = SQ.p(r, 4.1, TOP - 0.25); B.box(p.x, p.y, p.z, 0.32, 0.26, 0.26, '#15181d', { rz: 0.5 }); const q = SQ.p(r, 3.93, TOP - 0.34); L.ball(q.x, q.y, q.z, 0.13, i % 3 === 1 ? '#ffd9a0' : '#fff2d8', 1.5); }
    // שני פנסי עבודה מאחורי הבמה, מעל הפריקה
    for (const r of [-6, 6.6]) { const p = SQ.p(r, -4.55, 4.6); B.box(p.x - 0.12, p.y + 0.16, p.z, 0.34, 0.08, 0.6, '#2c3138'); L.box(p.x - 0.14, p.y + 0.08, p.z, 0.26, 0.08, 0.5, '#fff0d0', { glow: 1.6 }); }
    // המיקרופון
    for (const m of ['mic', 'host']) { const s = SPOTS[m]; B.cyl(s.x + 0.42, s.y + 0.72, s.z, 0.016, 1.44, '#20242a'); B.cyl(s.x + 0.42, s.y + 0.02, s.z, 0.16, 0.03, '#20242a'); B.ball(s.x + 0.38, s.y + 1.46, s.z, 0.055, '#5d646d'); }
    // שני אדניות פרחים משני צידי המנצח (הדרומית מכסה אדנית קבועה של הכיכר שבולטת ברצפת הבמה)
    for (const r of [-3.7, 3.7]) { bx(r, -0.9, SQ.H + 0.24, 3.4, 0.48, 1.0, NAVY); bx(r, -0.9, SQ.H + 0.46, 3.5, 0.06, 1.08, GOLD); flowers(B, r); }
    // עמדת המנצח
    { const s = SPOTS.conduct; B.box(s.x, s.y + 0.08, s.z, 1.1, 0.16, 1.1, '#43202a'); B.cyl(s.x - 0.75, s.y + 0.55, s.z, 0.02, 1.1, '#20242a'); B.box(s.x - 0.75, s.y + 1.12, s.z, 0.05, 0.36, 0.55, '#efe8d4', { rz: 0.9 }); }
    yield;
    // הספסל של מנשה, בקצה הכיכר
    { const s = SPOTS.bench, c = Math.cos(s.h), n = Math.sin(s.h), at = (r, q, y) => [s.x + c * r + n * q, Y + y, s.z + n * r - c * q]; const ry = -s.h;
      for (const q of [-0.14, 0, 0.14]) { const a = at(0, q, 0.44); B.box(a[0], a[1], a[2], 1.8, 0.05, 0.12, '#5f432b', { ry }); }
      for (const y of [0.66, 0.84]) { const a = at(0, -0.3, y); B.box(a[0], a[1], a[2], 1.8, 0.13, 0.04, '#5f432b', { ry }); }
      for (const r of [-0.78, 0.78]) { const a = at(r, -0.06, 0.22); B.box(a[0], a[1], a[2], 0.06, 0.44, 0.44, '#2d3238', { ry }); const b = at(r, -0.3, 0.66); B.box(b[0], b[1], b[2], 0.05, 0.5, 0.05, '#2d3238', { ry }); } }
    // הדוכנים: צפון ודרום של הכיכר
    const signs = [];
    const stalls = [[1950, 1690.5, 1], [1966, 1689.6, 2], [1982, 1688.8, 4], [1964, 1753.2, 3], [1978, 1752.4, 5], [1991, 1751.7, 6]];
    const STR = ['#e9e2d0', '#c33d2b', '#e9e2d0', '#1f6fb0', '#e9e2d0', '#14766b'];
    f.vendors = [];
    stalls.forEach(([x, z, sg], n) => {
      const d = z < SQ.cz ? 1 : -1, C2 = STR[1 + (n % 3) * 2];
      B.box(x, Y + 0.5, z + d * 0.7, 3.2, 1.0, 0.7, '#7a5330'); B.box(x, Y + 1.03, z + d * 0.72, 3.4, 0.06, 0.86, '#c9a878');
      for (const sx of [-1.6, 1.6]) for (const sz of [-1, 1.1]) B.box(x + sx, Y + 1.25, z + d * sz, 0.07, 2.5, 0.07, '#e4ddcc');
      for (let i = 0; i < 8; i++) B.box(x - 1.54 + i * 0.44, Y + 2.62, z + d * 0.1, 0.44, 0.05, 2.7, i % 2 ? C2 : '#efe8d8', { rx: d * 0.16 });
      for (let i = 0; i < 8; i++) B.box(x - 1.54 + i * 0.44, Y + 2.28, z + d * 1.42, 0.44, 0.26, 0.03, i % 2 ? C2 : '#efe8d8');
      for (let i = 0; i < 7; i++) { const gx = x - 1.3 + i * 0.43; if (sg === 5 || sg === 2) B.cyl(gx, Y + 1.2, z + d * (0.6 + (i % 2) * 0.22), 0.07, 0.28, ['#a01f3c', '#d8812b', '#2f7d4f'][i % 3]); else B.box(gx, Y + 1.13, z + d * (0.62 + (i % 2) * 0.2), 0.28, 0.14, 0.22, ['#e0b23f', '#c98a4a', '#e6d1a2'][i % 3]); }
      L.ball(x - 0.9, Y + 2.2, z + d * 0.6, 0.11, '#ffcf8a', 1.5); L.ball(x + 0.9, Y + 2.2, z + d * 0.6, 0.11, '#ffcf8a', 1.5);
      signs.push([sg, x, Y + 3.02, z + d * 1.3, 2.5, 0.74, d > 0 ? 0 : Math.PI]);
      f.vendors.push({ x, z: z - d * 0.25, h: d > 0 ? Math.PI : 0 });
    });
    yield;
    // ---- שרשראות: נורות ודגלונים ----
    const BULB = ['#ffd58a', '#ffe9b8', '#ffd58a', '#ff9d6b', '#ffe9b8', '#8fd0ff'], FL = ['#e2453a', '#f3b52f', '#2f8fdc', '#37b36b', '#f1efe6'];
    const post = (x, z, h) => { B.cyl(x, Y + h / 2, z, 0.07, h, '#39414c'); B.cyl(x, Y + 0.2, z, 0.2, 0.4, '#2c323b'); B.ball(x, Y + h + 0.08, z, 0.14, GOLD); };
    let q = 0;
    const string = (a, b, sag, step) => {
      const Ln = Math.hypot(b.x - a.x, b.z - a.z), n = Math.max(4, Math.round(Ln / step)), P = (i) => { const u = i / n; return { x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u - sag * 4 * u * (1 - u), z: a.z + (b.z - a.z) * u }; };
      const tx = (b.x - a.x) / Ln, tz = (b.z - a.z) / Ln;
      for (let i = 0; i < n; i++) {
        const p0 = P(i), p1 = P(i + 1); B.rod(p0, p1, 0.012, '#22262c');
        if (i) { if (i % 2) L.ball(p0.x, p0.y - 0.1, p0.z, 0.12, BULB[q++ % BULB.length], 1.35); }
        const mx = (p0.x + p1.x) / 2, my = (p0.y + p1.y) / 2, mz = (p0.z + p1.z) / 2, w = Math.min(0.26, step * 0.36);
        L.tri([mx - tx * w, my, mz - tz * w], [mx + tx * w, my, mz + tz * w], [mx, my - 0.5, mz], FL[(q + i) % FL.length], 0.62);
      }
    };
    const NX = [1934, 1950, 1966, 1982, 1996], H = 8.4;
    const N = NX.map((x) => ({ x, y: Y + H, z: 1687 - (x - 1920) * 0.055 })), S = [1922, 1952, 1966, 1982, 1996].map((x) => ({ x, y: Y + H, z: 1758 - (x - 1920) * 0.055 }));
    for (const p of [...N, ...S]) post(p.x, p.z, H);
    yield;
    // הראשונה באלכסון, מזרחית למגדל השעון
    for (let i = 0; i < 5; i++) { string(N[i], S[Math.max(1, i)], 2.3, 0.95); yield; }
    // מהמסגרת של הבמה אל העמודים
    for (const s of [-1, 1]) string(SQ.p(s * 7.7, 4.2, TOP + 0.5), s < 0 ? N[1] : S[0], 1.2, 0.95);
    yield;
    // מעל ארבעת הרחובות שסביב הכיכר (גבוה — משאיות עוברות)
    const HS = 7.2, cross = (x0, z0, x1, z1) => { post(x0, z0, HS); post(x1, z1, HS); string({ x: x0, y: Y + HS, z: z0 }, { x: x1, y: Y + HS, z: z1 }, 0.7, 0.95); };
    for (const z of [1694, 1712, 1730, 1748]) { cross(1906.2 + (z - 1683) * 0.06, z, 1920.6 + (z - 1683) * 0.06, z + 3); yield; }
    for (const x of [1928, 1946, 1964, 1982]) cross(x, 1671.4 - (x - 1925) * 0.055, x + 3, 1684.6 - (x - 1925) * 0.055);
    yield;
    for (const x of [1932, 1950, 1968, 1986]) cross(x, 1772.8 - (x - 1925) * 0.055, x + 3, 1759.6 - (x - 1925) * 0.055);
    yield;
    solidM = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide });
    root.add(B.mesh(solidM, 'fest-solid'));
    yield;
    litM = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide });
    root.add(L.mesh(litM, 'fest-lights'));
    yield;
    // כתמי אור חמים על הריצוף (רק בערב)
    { const pos = [], col = []; const disc = (x, z, rr, c) => { for (let i = 0; i < 20; i++) { const a = (i / 20) * TAU, b = ((i + 1) / 20) * TAU; pos.push(x, Y + 0.03, z, x + Math.cos(b) * rr, Y + 0.03, z + Math.sin(b) * rr, x + Math.cos(a) * rr, Y + 0.03, z + Math.sin(a) * rr); col.push(...c, 0, 0, 0, 0, 0, 0); } };
      const W = [0.36, 0.23, 0.115], W2 = [0.24, 0.16, 0.085];
      disc(1938, 1719, 14, [0.5, 0.35, 0.19]); disc(1935, 1708, 9, W2); disc(1935, 1730, 9, W2);
      for (const [x, z] of [[1943, 1697], [1960, 1697], [1976, 1697], [1991, 1697], [1953, 1743], [1965, 1743], [1977, 1743], [1991, 1743]]) disc(x, z, 13, W);
      disc(1917, 1729, 8.5, W); disc(1917, 1710, 7, W2); disc(1978, 1720, 12, W);
      // ומאחורי הבמה — הפריקה
      disc(1945, 1707, 11, W); disc(1945, 1731, 11, W);
      for (const [x, z] of stalls) disc(x, z + (z < SQ.cz ? 2.4 : -2.4), 4.2, [0.4, 0.24, 0.1]);
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
      poolM = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, fog: false });
      f.pools = new THREE.Mesh(g, poolM); f.pools.name = 'fest-pools'; f.pools.renderOrder = 2; root.add(f.pools); }
    // השלטים
    { const sh = signSheet(), G = []; const add = (i, x, y, z, w, h, ry) => { const g = new THREE.PlaneGeometry(w, h), u = sh.uv(i), U = g.attributes.uv; for (let k = 0; k < 4; k++) U.setXY(k, U.getX(k) ? u[2] : u[0], U.getY(k) ? u[3] : u[1]); g.applyMatrix4(M4(x, y, z, 0, ry, 0)); G.push(g); };
      const b = SQ.p(0, 4.62, TOP + 0.95); add(0, b.x, b.y, b.z, 9.6, 1.4, Math.PI / 2);
      const b2 = SQ.p(0, -4.62, TOP + 0.95); add(0, b2.x, b2.y, b2.z, 9.6, 1.4, -Math.PI / 2);
      for (const s of signs) add(...s);
      const g = mergeGeometries(G, false); for (const x of G) x.dispose();
      signM = new THREE.MeshBasicMaterial({ map: sh.tex }); own.push(sh.tex);
      const o = new THREE.Mesh(g, signM); o.name = 'fest-signs'; root.add(o); }
    f.ready = true;
  }

  // ---- הקהל, המקהלה והבלונים (m29) ----
  function* fill() {
    const C = (f.crowd = createCrowd(E, 290));
    C.autoGlow = false;
    const face = SQ.p(0, 2, 1.6);
    C.face = null;
    const clear = [SPOTS.zeev, SPOTS.shmuel, SPOTS.yoni, SPOTS.bench];
    const ok = (x, z, s) => {
      if (Math.hypot(x - SQ.cx, z - SQ.cz) < FOUNTAIN_R) return false;
      if (Math.abs(z - SQ.z) < 1.9 && x < SQ.cx) return false; // המעבר הראשי
      if (Math.abs(x - 1951.5) < 1.3 && Math.abs(z - SQ.z) > 8) return false; // המעבר לרוחב, אל הספסל והדוכנים
      if (x > TOWER59.x0 - 0.4 && x < TOWER59.x1 + 0.3 && z > TOWER59.z0 - 0.4 && z < TOWER59.z1 + 0.4) return false;
      for (const c of clear) if (Math.hypot(x - c.x, z - c.z) < 2.7) return false;
      for (const a of C.list) if (a.y < Y + 0.5 && Math.hypot(x - a.x, z - a.z) < s) return false;
      return true;
    };
    let n = 0, tries = 0;
    while (n < (isLow(E) ? 212 : 226) && tries++ < 7000) {
      const u = rnd(), fw = 7 + (n < 175 ? u * 15 : 14 + u * 34), w = Math.min(25, n < 175 ? 7 + fw * 0.5 : 8.5 + fw * 0.6), r = (rnd() * 2 - 1) * w, p = SQ.p(r, fw);
      if (!ok(p.x, p.z, n < 175 ? 0.8 : 1.1)) continue;
      const front = fw < 10.2, a = C.add({ x: p.x, z: p.z, y: Y, h: headingOf(face.x - p.x, face.z - p.z) + (rnd() - 0.5) * 0.35, kind: front && rnd() < 0.8 ? 'kid' : undefined });
      if (!a) break;
      n++;
      if (n % 10 === 0) yield;
    }
    // סוחרים בדוכנים, ושני אנשים שקונים בכל אחד
    for (const v of f.vendors || []) { C.add({ x: v.x, z: v.z, y: Y, h: v.h, kind: 'man' }); const d = v.h ? 1 : -1; for (const dx of [-0.7, 0.8]) C.add({ x: v.x + dx, z: v.z + d * (2.1 + rnd() * 0.5), y: Y, h: v.h ? 0 : Math.PI, kind: dx < 0 ? 'kid' : 'man' }); }
    // ארבעה ילדים על הכתפיים של אבא
    { const dads = C.list.filter((a) => a.kind === 'man' && Math.hypot(a.x - SQ.x, a.z - SQ.z) < 24 && Math.hypot(a.x - SQ.x, a.z - SQ.z) > 11).slice(0, 5);
      for (const d of dads) { const c = C.add({ x: d.x, z: d.z, y: Y + 0.95, h: d.h, kind: 'kid', pose: 1, scale: 0.6 }); if (c) { d.sty = 2; f.riders.push({ c, d }); } } }
    for (const a of C.list) if (!f.riders.some((q) => q.c === a)) { f.homes.push({ a, x: a.x, z: a.z }); a.face = null; }
    yield;
    // בלונים לילדים שבקהל
    const kids = C.list.filter((a) => a.kind === 'kid' && a.y < Y + 0.5).slice(0, 14), B = baker([]), BC = ['#e2453a', '#f3b52f', '#2f8fdc', '#37b36b', '#c264d6'], S = new THREE.SphereGeometry(0.19, 10, 8);
    kids.forEach((a, i) => { const x = a.x + 0.22, z = a.z + 0.1, y = Y + 1.75 + (i % 3) * 0.16; B.push(S, M4(x, y, z, 0, 0, 0, 1, 1.18, 1), BC[i % 5], 0.8); B.push(S, M4(x + 0.06, y + 0.09, z + 0.06, 0, 0, 0, 0.72, 0.8, 0.72), BC[i % 5], 1.05); B.rod({ x, y: y - 0.2, z }, { x: a.x + 0.12, y: Y + 0.85, z: a.z }, 0.005, '#d8d8d8', 0.6); a.still = true; });
    S.dispose();
    f.balloons = B.mesh(litM, 'fest-balloons'); root.add(f.balloons);
    yield;
    // המקהלה: 31 בנים בשלוש שורות, עומדים בקשת קלה אל המנצח
    for (let row = 0; row < 3; row++) for (let i = 0; i < (row === 2 ? 10 : row ? 11 : 10); i++) {
      const n = row === 1 ? 11 : 10, r = (i - (n - 1) / 2) * 1.0, p = SQ.p(r, -3.65 + row * 0.95 + Math.abs(r) * 0.03, SQ.H + 0.45 * (3 - row));
      const a = C.add({ x: p.x, z: p.z, y: p.y, h: SQ.h, kind: 'choir' });
      if (a) f.choir.push({ a, x: p.x, y: p.y, z: p.z, r, row });
    }
    yield;
    { const B2 = baker([{ x: SQ.x + 2, y: Y + 6.2, z: SQ.z, k: 2.4 }]); f.show = createShow(E, f, SQ, B2); const m = B2.mesh(solidM, 'fest-rig'); f.show.root.add(m); root.add(f.show.root); f.show.rig = m; }
    try { const r = R.renderer(); if (r && r.compileAsync) r.compileAsync(f.show.root, R.camera(), R.scene()).catch(() => {}); } catch { /* */ }
    yield;
    f.fw = createFireworks(E, { max: isLow(E) ? 5200 : 8000 });
    f.fw.warm();
    f.people = true;
    try { if (E.api('audio').placeBuffer) prepareChoir(); } catch { /* */ } // הקולות מתרנדרים ברקע, דקות לפני השיר
    // המיית הקהל: שני מקורות קול בכיכר
    try { const A = E.api('audio'); for (const [x, z] of [[1942, 1712], [1966, 1734]]) { const h = A.play('crowd', { loop: true, x, y: Y + 1.6, z, volume: 0.55 }); if (h) f.sounds.push(h); } } catch { /* */ }
  }

  Object.assign(f, {
    startBuild() { if (!f.job && !f.ready) f.job = build(); },
    // הולכי הרגל של העיר לא מכירים את הבמה וחוצים אותה: בערב הפתיחה כולם כבר בכיכר, אז בסביבה אין עוברי אורח
    walkers(on) { try { const P = E.api('peds'); if (!on && f.dens == null) { f.dens = P.density(); P.setDensity(0); } else if (on && f.dens != null) { P.setDensity(f.dens); f.dens = null; } } catch { /* */ } },
    startPeople() { if (!f.job && f.ready && !f.crowd) { f.job = fill(); f.walkers(false); } },
    // בלי פרוסות — כששלב מתחיל ישר כאן (טעינה, "נסה שוב") וצריך את הכיכר עכשיו
    cheer(v, sec = 3) { f.cheerTo = v; f.cheerT = sec; },
    // דמויות הסיפור בכיכר
    npc(id, at, state) { const N = E.api('npc'); if (!N || !N.spawn) return; N.spawn(id, { x: at.x, z: at.z, y: at.y, heading: at.h || 0, state }); f.npcs.add(id); },
    // דמות אחת בכל כמה צעדים (בניית דמות — כ-20 מ"ש)
    castUp() {
      if (f.cast || (f.castT = (f.castT || 0) + 1) % 8) return;
      const Q = [['mordechai', SPOTS.host], ['zeev', { ...SPOTS.zeev, y: Y }], ['shmuel', { ...SPOTS.shmuel, y: Y }], ['yoni', { ...SPOTS.yoni, y: Y }], ['mayor', SQ.p(4.6, 1.8, SQ.H)], ['menashe', { ...SPOTS.bench, y: Y }, 'sit']].find((q) => !f.npcs.has(q[0]) && (!f.weekly || q[0] === 'mordechai')); // בהופעה השבועית — רק המנצח: שאר הצוות עסוק בעיר
      if (Q) f.npc(...Q); else f.cast = true;
    },
    castDown() { f.cast = false; const N = E.api('npc'); for (const id of f.npcs) { try { N.despawn(id); } catch { /* */ } } f.npcs.clear(); },
    peopleDown() { f.castDown(); f.walkers(true); try { for (const h of f.sounds.splice(0)) E.api('audio').stop(h); } catch { /* */ } if (f.crowd) { f.crowd.dispose(); f.crowd = null; } if (f.fw) { f.fw.dispose(); f.fw = null; } if (f.show) { f.show.dispose(); f.show.rig.geometry.dispose(); f.show = null; } if (f.balloons) { root.remove(f.balloons); f.balloons.geometry.dispose(); f.balloons = null; } f.choir.length = f.homes.length = f.riders.length = 0; f.people = false; dropChoir(); },
    step(dt, pos) {
      f.t += dt;
      if (f.job) { const t0 = performance.now(), r = f.job.next(), ms = performance.now() - t0; f.steps = (f.steps || 0) + 1; if (ms > (f.worst || [0])[0]) f.worst = [Math.round(ms * 10) / 10, f.steps, f.ready]; if (r.done) f.job = null; }
      const C = f.crowd;
      if (C) {
        if (f.cheerT > 0) f.cheerT -= dt; else f.cheerTo = Math.max(0, f.cheerTo - dt * 0.5);
        C.cheer += clamp(f.cheerTo - C.cheer, -dt * 0.8, dt * 2.2);
        C.tick(dt);
        dodge(dt, pos);
        for (const q of f.riders) { const h = q.d.h; q.c.x = q.d.x + Math.sin(h) * -0.06; q.c.z = q.d.z + Math.cos(h) * 0.06; q.c.h = h; q.d.pose = q.d.pose === 2 ? 0 : q.d.pose; }
        if (f.show) f.show.step(dt);
      }
      if (f.fw) f.fw.tick(dt);
    },
    frame() {
      const tod = E.tod(), dark = tod < 5.5 || tod > 20 ? 1 : tod > 17 ? (tod - 17) / 3 : tod < 7.5 ? (7.5 - tod) / 2 : 0;
      if (solidM) { const v = 1.0 - dark * 0.18; solidM.color.copy(DAY).multiplyScalar(v * (dark > 0.5 ? 0.66 : 1)); }
      if (litM) litM.color.setScalar(0.9 + dark * 0.35);
      if (signM) signM.color.setScalar(1 - dark * 0.12);
      if (f.pools) { f.pools.visible = dark > 0.08; poolM.color.setScalar(dark * 0.42); }
      const fl = f.fw ? f.fw.flash : 0;
      if (f.crowd) { f.crowd.glow(dark * (0.36 + (f.show && f.show.on ? 0.1 : 0)) + fl * 0.3); f.crowd.frame(); }
      if (f.show) f.show.frame(dark);
    },
    dispose() { f.peopleDown(); f.job = null; for (const o of root.children) if (o.geometry) o.geometry.dispose(); for (const m of [solidM, litM, poolM, signM]) if (m) m.dispose(); for (const x of own) x.dispose(); if (R && R.remove) R.remove(root); root.removeFromParent(); },
  });

  // הקהל זז מהדרך: לא נדרס אף פעם. רכב — רחב ולפי המהירות, הולך רגל — צעד הצידה. כשהוא עבר — חוזרים למקום
  function dodge(dt, p) {
    if (!p || Math.hypot(p.x - SQ.cx, p.z - SQ.cz) > 75) return;
    const v = p.vid ? E.vehicle(p.vid) : null, sp = v ? Math.abs(v.speed || 0) : 0, R0 = v ? 3.1 + sp * 0.35 : 0.85;
    const hx = Math.sin(p.heading || 0), hz = -Math.cos(p.heading || 0), ox = p.x + hx * (v ? 1.2 + sp * 0.4 : 0), oz = p.z + hz * (v ? 1.2 + sp * 0.4 : 0);
    for (const h of f.homes) {
      const a = h.a, dx = a.x - ox, dz = a.z - oz, d = Math.hypot(dx, dz);
      if (d < R0) {
        const side = dx * -hz + dz * hx >= 0 ? 1 : -1, k = Math.min(R0 - d, dt * (v ? 5 + sp : 2.2));
        const ux = (d > 0.05 ? dx / d : 0) * 0.5 - hz * side * 0.9, uz = (d > 0.05 ? dz / d : 0) * 0.5 + hx * side * 0.9, L = Math.hypot(ux, uz) || 1;
        a.x += (ux / L) * k; a.z += (uz / L) * k; const go = R0 - d > 0.08; a.amp = go ? 0.8 : 0; if (go) a.ph += dt * 7; h.off = 1.2;
      } else if (h.off) {
        if (h.off > 0) { h.off -= dt; a.amp = 0; if (h.off <= 0) h.off = -1; } else {
          const bx = h.x - a.x, bz = h.z - a.z, L = Math.hypot(bx, bz);
          if (L < 0.05 || Math.hypot(h.x - ox, h.z - oz) < R0 + 0.3) { a.amp = 0; if (L < 0.05) h.off = 0; } else { const m = Math.min(L, dt * 1.1); a.x += (bx / L) * m; a.z += (bz / L) * m; a.ph += dt * 5; a.amp = 0.6; }
        }
      }
    }
  }
  return f;
}

// ---------- התנגשות עם הבמה והדוכנים: city.collidersNear מקבל כמה קופסאות נוספות, רק כשהכיכר בנויה ----------
let wrapped = null;
const BOXES = [];
function solids(E, on) {
  BOXES.length = 0;
  if (!on) return;
  const b = (x0, x1, z0, z1, h) => { for (const rail of [false, true]) BOXES.push({ minX: x0, maxX: x1, minZ: z0, maxZ: z1, h, y0: SQ.y, y1: SQ.y + h, id: 'festival', ...(rail ? { rail: true, type: 'rail' } : {}) }); };
  b(SQ.x - SQ.D / 2, SQ.x + SQ.D / 2 + 0.1, SQ.z - SQ.W / 2, SQ.z + SQ.W / 2, 1.1);
  for (const [x, z] of [[1950, 1691.2], [1966, 1690.3], [1982, 1689.5], [1964, 1752.5], [1978, 1751.7], [1991, 1751]]) b(x - 1.7, x + 1.7, z - 0.8, z + 0.8, 1.1);
  const C = E.api('city');
  if (!C || !C.collidersNear || wrapped === C.collidersNear) return;
  const orig = C.collidersNear;
  const w = function (x, z, r = 10, only) {
    const out = orig.call(C, x, z, r, only);
    if (BOXES.length && x > 1900 && x < 2020 && z > 1670 && z < 1775 && Array.isArray(out)) for (const q of BOXES) if (!!q.rail === (only === 'rail') && !(q.maxX < x - r || q.minX > x + r || q.maxZ < z - r || q.minZ > z + r)) out.push(q);
    return out;
  };
  try { C.collidersNear = w; if (C.collidersNear === w) wrapped = w; } catch { /* החזית קפואה — בלי התנגשות */ }
}

// נקרא בכל צעד מ-festivalAmbient. on — הפסטיבל בעיצומו; crowd — ערב הפתיחה (m29)
let fxo = null;
export function festStep(E, dt, on, crowd, fxAdd, fxRemove, other) {
  const p = E.pos(), d = Math.hypot(p.x - SQ.cx, p.z - SQ.cz);
  if (!F) {
    if (!on || d > NEAR) return;
    F = make(E); F.startBuild(); solids(E, true);
    fxo = fxAdd({ frame: () => { if (F) F.frame(); } });
  }
  if (!on || d > FAR) { festDrop(E, fxRemove); return; }
  if (crowd && d < PEOPLE) { F.startPeople(); if (F.people) F.castUp(); } else if (F.crowd && !F.job && !crowd && (d > 120 || other)) F.peopleDown(); // משימה אחרת התחילה — הקהל של הפתיחה מפנה את הכיכר
  F.step(dt, p);
}
export function festDrop(E, fxRemove) { if (!F) return; if (fxo) fxRemove(fxo); fxo = null; F.dispose(); F = null; solids(E, false); }
export const distSq = (p) => dist(p, { x: SQ.cx, z: SQ.cz });
