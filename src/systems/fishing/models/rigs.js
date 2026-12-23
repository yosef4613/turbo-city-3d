// דיג — מה שבקצה החוט: מצופים, משקולות, פיתיונות מלאכותיים וטבעיים; והציוד שלידו: צידנית, דלי, רשת, גאף, מעמד וסרגל מדידה.
// כל דגם — רשת אחת. המידות אמיתיות; ל-rig יש view(camera) שמגדיל מעט מרחוק, כדי שהמצוף ייראה גם אחרי הטלה ארוכה.
import * as THREE from 'three';
import { MB, SF } from './mb.js';
import { fishInst, setAnim } from './mat.js';

const T = Math.PI * 2;
function hook(m, x, y, z, s, n = 1) { // קרס (n=3 — משולש): עין למעלה, קשת למטה
  m.set('#c9ced2', SF.chrome);
  for (let k = 0; k < n; k++) { const a = (k / n) * T + 0.5, c = Math.cos(a), q = Math.sin(a), P = []; for (const [u, v] of [[0, 1], [0, 0.35], [0.05, 0], [0.24, -0.16], [0.44, -0.02], [0.45, 0.3]]) P.push([x + c * u * s, y + v * s, z + q * u * s]); m.tube(P, [0.045, 0.045, 0.05, 0.05, 0.042, 0].map((r) => r * s), 4); }
}
const wire = (m, a, b, r = 0.0011) => m.set('#d7dbde', SF.chrome).tube([a, b], r, 4);

// כל הדגמים תלויים בנקודת הקשירה (0,0,0) ונמשכים למטה (‎-y) או אחורה (‎+z, פיתיונות ששוחים)
const RIGS = {
  float(m) { // מצוף: גוף שמן אדום־לבן, אנטנה צהובה. הראשית — קו המים
    m.set('#e8432e', SF.gloss).lathe([0, -0.05, 0], [0, 0.05, 0], [[0, 0, '#f4f2ea'], [0.12, 0.011, '#f4f2ea'], [0.42, 0.0225, '#f4f2ea'], [0.47, 0.0232, '#1b1d20'], [0.53, 0.0232, '#1b1d20'], [0.56, 0.0228, '#ff3b1f'], [0.8, 0.0145, '#ff3b1f'], [1, 0.0045, '#ff3b1f']], 10);
    m.set('#ffe11c', SF.paint).lathe([0, 0.048, 0], [0, 0.125, 0], [[0, 0.0032, '#ffe11c'], [0.55, 0.003, '#ffe11c'], [0.56, 0.0034, '#ff3b1f'], [1, 0.0032, '#ff3b1f']], 6);
    m.set('#c49a5a', SF.wood).lathe([0, -0.05, 0], [0, -0.1, 0], [[0, 0.0028], [1, 0.0018]], 5);
  },
  waggler(m) { // מצוף ארוך של חכת המצוף
    m.set('#23272c', SF.gloss).lathe([0, -0.13, 0], [0, 0.03, 0], [[0, 0.0032], [0.08, 0.0085, '#23272c'], [0.32, 0.0095, '#c98a2a'], [0.36, 0.0042, '#23272c'], [1, 0.0036, '#23272c']], 8);
    m.lathe([0, 0.03, 0], [0, 0.105, 0], [[0, 0.0042, '#ff4a1c'], [0.5, 0.0042, '#ff4a1c'], [0.51, 0.0042, '#d8ff2e'], [1, 0.0036, '#d8ff2e']], 7);
  },
  sinker(m) { wire(m, [0, 0, 0], [0, -0.012, 0]); m.set('#7d838a', SF.alu).lathe([0, -0.01, 0], [0, -0.062, 0], [[0, 0.0025], [0.2, 0.007], [0.65, 0.0125], [0.9, 0.0105], [1, 0.004]], 8); },
  pyramid(m) { wire(m, [0, 0, 0], [0, -0.014, 0]); m.set('#7d838a', SF.alu).lathe([0, -0.012, 0], [0, -0.07, 0], [[0, 0.02], [0.08, 0.021], [1, 0.002]], 4, { hard: true }); },
  w150: (m) => bomb(m, 0.075, 0.0135), w300: (m) => bomb(m, 0.095, 0.017), w600: (m) => bomb(m, 0.12, 0.0215),
  spinner(m) { // נצנץ: להב סגלגל שמסתובב סביב התיל, חרוזים וקרס משולש
    wire(m, [0, 0, 0], [0, 0, 0.062]); m.set('#c79a35', SF.metal).lathe([0, 0, 0.024], [0, 0, 0.044], [[0, 0.002], [0.25, 0.0042], [0.8, 0.0042], [1, 0.002]], 7);
    m.set('#d23a3a', SF.gloss).lathe([0, 0, 0.017], [0, 0, 0.024], [[0, 0.001], [0.5, 0.0032], [1, 0.001]], 7);
    m.move = () => [1, 0, 0, 4]; m.set('#eef1f2', SF.chrome); const a = []; for (let i = 0; i <= 8; i++) { const t = i / 8, w = 0.0095 * Math.sin(Math.PI * Math.pow(t, 0.75)), z = 0.012 + t * 0.03, y = 0.004 + 0.011 * Math.sin(t * 1.7); a.push([m.v(-w, y, z), m.v(0, y + 0.003, z), m.v(w, y, z)]); } for (let i = 0; i < 8; i++) { m.q(a[i][0], a[i][1], a[i + 1][1], a[i + 1][0]); m.q(a[i][1], a[i][2], a[i + 1][2], a[i + 1][1]); } m.move = null;
    trebleBack(m, 0.062, 0.018);
  },
  spoon(m) { // כפית: פח קעור כסוף־אדום
    m.set('#eef1f2', SF.chrome); const a = []; for (let i = 0; i <= 10; i++) { const t = i / 10, w = 0.0135 * Math.pow(Math.sin(Math.PI * Math.min(1, 0.04 + t * 0.93)), 0.8), z = 0.006 + t * 0.062, y = 0.0045 * Math.sin((t - 0.2) * 5), c = t < 0.52 ? '#eef1f2' : '#d8322b'; m.set(c, SF.chrome); a.push([m.v(-w, y, z), m.v(0, y - 0.0042, z), m.v(w, y, z)]); } for (let i = 0; i < 10; i++) { m.q(a[i][0], a[i][1], a[i + 1][1], a[i + 1][0]); m.q(a[i][1], a[i][2], a[i + 1][2], a[i + 1][1]); }
    trebleBack(m, 0.07, 0.02);
  },
  plug: (m) => plug(m, 1), rapala: (m) => plug(m, 1.55),
  jig(m) { // ג׳יג מתכת: גוף דג מוארך, גב כחול, בטן כסופה, קרס עילי
    const n = 9, N = 8, R = []; for (let i = 0; i <= n; i++) { const t = i / n, h = 0.0125 * Math.pow(Math.sin(Math.PI * Math.min(0.985, 0.05 + t * 0.92)), 0.7), w = h * 0.55, r = []; for (let j = 0; j < N; j++) { const g = (j / N) * T, y = Math.sin(g), c = y > 0.3 ? '#1c63b8' : y > -0.2 ? '#e9eef0' : '#cfd6da'; m.set(c, SF.chrome); r.push(m.v(Math.cos(g) * w, -0.008 - t * 0.13, y * h + 0.004 * Math.sin(t * 6))); } R.push(r); }
    for (let i = 0; i < n; i++) for (let j = 0; j < N; j++) { const q = (j + 1) % N; m.q(R[i][j], R[i][q], R[i + 1][q], R[i + 1][j]); }
    wire(m, [0, 0.002, 0], [0, -0.012, 0], 0.0016); eye(m, 0.0055, -0.024, 0.003, 0.0032); eye(m, -0.0055, -0.024, 0.003, 0.0032);
    m.set('#f2f2ee', SF.net).tube([[0, 0, 0], [0.004, -0.015, 0.012], [0.002, -0.03, 0.018]], 0.0014, 4); hook(m, 0.002, -0.055, 0.018, 0.026);
  },
  hook: (m) => hook(m, 0, -0.02, 0, 0.018),
  bread(m) { hook(m, 0, -0.018, 0, 0.016); m.set('#ead9ae', SF.foam).lathe([0, -0.036, 0.004], [0, -0.012, 0.004], [[0, 0], [0.2, 0.0085], [0.55, 0.0115], [0.85, 0.0075], [1, 0]], 6); },
  dough(m) { hook(m, 0, -0.018, 0, 0.018); m.set('#d9a04e', SF.foam).lathe([0, -0.038, 0.004], [0, -0.012, 0.004], [[0, 0], [0.2, 0.0095], [0.6, 0.0115], [0.9, 0.006], [1, 0]], 7); },
  worm(m) { hook(m, 0, -0.018, 0, 0.018); m.move = (x, y, z) => [0.005 * Math.max(0, (-y - 0.012) / 0.05), -y * 60, 0, 1]; m.set('#b5585a', SF.skin); const P = []; for (let i = 0; i <= 12; i++) { const t = i / 12; P.push([0.012 * Math.sin(t * 9), -0.01 - 0.055 * t, 0.004 + 0.009 * Math.cos(t * 7)]); } m.tube(P, P.map((_, i) => (i === 0 || i === 12 ? 0.0012 : i > 3 && i < 6 ? 0.0036 : 0.0028)), 5); m.move = null; },
  corn(m) { hook(m, 0, -0.018, 0, 0.016); m.set('#f4c22e', SF.paint); for (let i = 0; i < 3; i++) m.lathe([0.002 * (i - 1), -0.03 + i * 0.0085, 0.005 - i * 0.003], [0.002 * (i - 1), -0.021 + i * 0.0085, 0.005 - i * 0.003], [[0, 0.002, '#f7e9b0'], [0.4, 0.0052], [1, 0.0032]], 6); },
  insect(m) { hook(m, 0, -0.018, 0, 0.016); m.set('#6f8f35', SF.skin).lathe([0, -0.026, 0.0], [0, -0.024, 0.03], [[0, 0.001], [0.15, 0.0042], [0.6, 0.0046], [1, 0.0012]], 6); m.set('#a9b96a', SF.net); for (const s of [1, -1]) { m.tube([[s * 0.004, -0.025, 0.014], [s * 0.01, -0.012, 0.022], [s * 0.009, -0.032, 0.034]], [0.0013, 0.0011, 0.0004], 3); m.tube([[s * 0.002, -0.022, 0.002], [s * 0.004, -0.014, -0.012]], [0.0005, 0.0002], 3); } },
  minnow: (m) => minnow(m, 0.075, '#dfe5e4', '#4b6a5e'), livebait: (m) => minnow(m, 0.13, '#d7dfe0', '#35606a'), sardine: (m) => minnow(m, 0.15, '#dbe1e2', '#2c5a6b'),
  silicone(m) { hook(m, 0, -0.018, 0, 0.022); m.move = (x, y, z) => [0.013 * Math.pow(Math.max(0, z) / 0.085, 1.5), Math.max(0, z) * 48, 0, 1]; m.set('#e77aa0', SF.gloss); const P = []; for (let i = 0; i <= 10; i++) { const t = i / 10; P.push([0, -0.022 - 0.01 * Math.sin(t * 3), t * 0.085]); } m.tube(P, P.map((_, i) => 0.0055 * (1 - Math.pow(i / 10, 1.3) * 0.75)), 6); m.move = null; eye(m, 0.004, -0.02, 0.004, 0.0022); eye(m, -0.004, -0.02, 0.004, 0.0022); },
  strips(m) { hook(m, 0, -0.018, 0, 0.024); for (const s of [1, -1, 0.2]) { const a = []; for (let i = 0; i <= 5; i++) { const t = i / 5; m.set(i % 2 ? '#e9d2c4' : '#2f7f86', [0.25, 0.3, 0, 0]); a.push([m.v(s * 0.006 - 0.0055, -0.02 - t * 0.05, 0.006 + s * 0.012 * t + 0.004 * Math.sin(t * 7)), m.v(s * 0.006 + 0.0055 * (1 - 0.6 * t), -0.02 - t * 0.05, 0.004 + s * 0.012 * t + 0.004 * Math.sin(t * 7))]); } for (let i = 0; i < 5; i++) m.q(a[i][0], a[i][1], a[i + 1][1], a[i + 1][0]); } },
  chunk(m) { hook(m, 0, -0.022, 0, 0.03); // נתח: פרוסה משולשת מעוגלת, עור כחול בצד הרחב ופסים בהירים בבשר
    const N = 9, S = [-0.013, -0.0125, -0.004, 0.004, 0.0125, 0.013], P = []; for (let k = 0; k < 6; k++) { const o = [], e = k === 0 || k === 5 ? 0.86 : 1; for (let j = 0; j < N; j++) { const a = (j / N) * T, c = Math.cos(a), q = Math.sin(a), r = 0.0165 * (1 + 0.32 * c) * (1 - 0.16 * Math.cos(3 * a)) * e, skin = c > 0.62; m.set(skin ? '#24405c' : k === 0 || k === 5 ? (j % 2 ? '#c4606a' : '#a23a46') : k % 2 ? '#b34a56' : '#97323e', skin ? [0.2, 0.4, 0, 0] : SF.skin); o.push(m.v(S[k], -0.043 + c * r * 1.05, 0.008 + q * r * 1.15)); } P.push(o); }
    for (let k = 0; k < 5; k++) for (let j = 0; j < N; j++) { const q = (j + 1) % N; m.q(P[k][j], P[k][q], P[k + 1][q], P[k + 1][j]); }
    m.set('#b04b57', SF.skin); for (const [k, x] of [[0, -0.0135], [5, 0.0135]]) { const c = m.v(x, -0.043, 0.008); for (let j = 0; j < N; j++) m.t(c, P[k][j], P[k][(j + 1) % N]); } },
};
function bomb(m, h, r) { wire(m, [0, 0, 0], [0, -0.014, 0], 0.0018); m.set('#858b91', SF.alu).lathe([0, -0.012, 0], [0, -0.012 - h, 0], [[0, r * 0.25], [0.12, r * 0.55], [0.6, r], [0.88, r * 0.92], [1, r * 0.35]], 9); }
function eye(m, x, y, z, r) { const s = Math.sign(x) || 1; m.set('#f3d23a', SF.eye).lathe([x, y, z], [x + s * r * 0.35, y, z], [[0, r], [1, r * 0.72]], 7, { caps: true }); m.set('#08090a', SF.eye).lathe([x + s * r * 0.35, y, z], [x + s * r * 0.45, y, z], [[0, r * 0.5], [1, r * 0.35]], 6); }
function trebleBack(m, z, s) { const t = new MB(); hook(t, 0, 0, 0, s, 3); m.add(t, new THREE.Matrix4().makeRotationX(-Math.PI / 2).setPosition(0, 0, z + s)); }
function plug(m, k) { // דמוי דגיג: גוף, עיניים, שפת צלילה שקופה, שני קרסים משולשים
  const n = 9, N = 8, R = [], L = 0.082 * k; for (let i = 0; i <= n; i++) { const t = i / n, h = 0.0115 * k * Math.pow(Math.sin(Math.PI * Math.min(0.97, 0.08 + t * 0.86)), 0.75), w = h * 0.72, r = []; for (let j = 0; j < N; j++) { const g = (j / N) * T, y = Math.sin(g), c = y > 0.45 ? '#1d3f63' : y > -0.3 ? (i % 2 && y > 0 ? '#5f8296' : '#dfe8ea') : i < 4 ? '#e2562c' : '#f3efe2'; m.set(c, SF.gloss); r.push(m.v(Math.cos(g) * w, y * h, 0.004 + t * L)); } R.push(r); }
  for (let i = 0; i < n; i++) for (let j = 0; j < N; j++) { const q = (j + 1) % N; m.q(R[i][j], R[i + 1][j], R[i + 1][q], R[i][q]); }
  for (const s of [0, n]) { const z = 0.004 + (s / n) * L, c = m.v(0, 0, z + (s ? 0.002 : -0.003)); for (let j = 0; j < N; j++) m.t(c, R[s][j], R[s][(j + 1) % N]); }
  eye(m, 0.0062 * k, 0.003 * k, 0.018 * k, 0.0034 * k); eye(m, -0.0062 * k, 0.003 * k, 0.018 * k, 0.0034 * k);
  m.set('#cfe4ea', SF.ice); { const a = m.v(-0.005 * k, -0.004 * k, 0.008), b = m.v(0.005 * k, -0.004 * k, 0.008), c = m.v(0.0078 * k, -0.017 * k, -0.011), d = m.v(-0.0078 * k, -0.017 * k, -0.011); m.q(a, b, c, d); }
  wire(m, [0, 0, -0.002], [0, 0, 0.006], 0.0012); const t = new MB(); hook(t, 0, -0.012 * k, L * 0.42, 0.013 * k, 3); m.add(t, new THREE.Matrix4().makeTranslation(0, -0.008 * k, 0)); trebleBack(m, L + 0.004, 0.013 * k);
}
function minnow(m, L, side, back) { // דגיג על קרס — מתנועע
  hook(m, 0, -0.012, 0.0, L * 0.24); const n = 9, N = 6, R = [], y0 = -0.02 - L * 0.08; 
  const mv = (z) => [Math.max(0, z / L) * 0.07 * L, 5.5 * (z / L), 0, 1];
  for (let i = 0; i <= n; i++) { const t = i / n, h = L * 0.105 * Math.pow(Math.sin(Math.PI * Math.min(0.95, 0.06 + t * 0.86)), 0.8), r = []; for (let j = 0; j < N; j++) { const g = (j / N) * T + 0.5, y = Math.sin(g), z = t * L * 0.84; m.set(y > 0.4 ? back : side, [0.22, y > 0.4 ? 0.2 : 0.75, 0, 0]); r.push(m.v(Math.cos(g) * h * 0.5, y0 + y * h, z, undefined, m.col, m.surf, mv(z))); } R.push(r); }
  for (let i = 0; i < n; i++) for (let j = 0; j < N; j++) { const q = (j + 1) % N; m.q(R[i][j], R[i + 1][j], R[i + 1][q], R[i][q]); }
  { const c = m.v(0, y0, -L * 0.03, undefined, m.col, m.surf, mv(0)); for (let j = 0; j < N; j++) m.t(c, R[0][j], R[0][(j + 1) % N]); }
  m.set('#8b958f', [0.5, 0, 0, 1]); const z0 = L * 0.82, a = m.v(0, y0, z0, undefined, m.col, m.surf, mv(z0)), z1 = L * 1.02, u = m.v(0, y0 + L * 0.11, z1, undefined, m.col, m.surf, mv(z1)), d = m.v(0, y0 - L * 0.11, z1, undefined, m.col, m.surf, mv(z1)), c = m.v(0, y0, L * 0.9, undefined, m.col, m.surf, mv(L * 0.9)); m.t(a, u, c); m.t(a, c, d);
  m.move = null; eye(m, L * 0.024, y0 + L * 0.018, L * 0.09, L * 0.018); eye(m, -L * 0.024, y0 + L * 0.018, L * 0.09, L * 0.018);
}
export const RIG_KINDS = Object.keys(RIGS);
// השמות מטבלאות הציוד (פיתיונות ומשקולות) → הדגם
const ALIAS = {
  'bait-bread': 'bread', 'bait-worm': 'worm', 'bait-corn': 'corn', 'bait-insect': 'insect', 'bait-minnow': 'minnow', 'lure-spinner': 'spinner', 'lure-spoon': 'spoon',
  'bait-sea-worm': 'worm', 'bait-shrimp': 'silicone', 'bait-silicone': 'silicone', 'bait-shellfish': 'dough', 'bait-dough': 'dough', 'bait-squid': 'strips', 'bait-strips': 'strips', 'bait-sea-chunk': 'strips', 'lure-coast-plug': 'plug',
  'bait-paste': 'dough', 'bait-mackerel': 'strips', 'sea-mackerel': 'strips', 'sea-jig': 'jig', 'sea-plug': 'rapala', 'sea-squid': 'silicone', 'sea-silicone': 'silicone', 'sea-sardine': 'sardine', 'sea-live': 'livebait', 'sea-chunk': 'chunk',
};
export function rigGeometry(kind) { const k = RIGS[kind] ? kind : ALIAS[kind] || 'hook', m = new MB(); RIGS[k](m); const g = m.build('rig-' + k); g.userData = { tris: m.tris, kind: k }; return g; }

function single(geo, name, extra = {}) {
  const mesh = fishInst(geo), group = new THREE.Group(); group.name = name; group.add(mesh); let gone = false;
  return Object.assign({ group, mesh, tris: geo.userData.tris, dispose() { if (gone) return; gone = true; group.removeFromParent(); mesh.dispose(); geo.dispose(); } }, extra);
}
const _w = new THREE.Vector3();
export function rig(kind = 'float') {
  const geo = rigGeometry(kind), k = geo.userData.kind, M = single(geo, 'rig-' + k), isF = k === 'float' || k === 'waggler';
  M.kind = k;
  // המצוף: t — שעון, pull ‏0–1 — כמה הדג מושך אותו למטה; הקורא מציב את group.position על קו המים
  M.bob = (t, pull = 0, wind = 0.4) => { if (!isF) return; const y = Math.sin(t * 2.1) * 0.006 + Math.sin(t * 3.7 + 1) * 0.004; M.mesh.position.y = y - pull * 0.16 * M.mesh.scale.x; M.mesh.rotation.set(Math.sin(t * 1.7) * 0.1 * (1 - pull) + 0.12 * wind, 0, Math.cos(t * 1.3) * 0.1 * (1 - pull) + pull * 0.35); };
  // הנצנץ מסתובב, הדגיג והתולעת מתנועעים
  M.spin = (t, speed = 1) => setAnim(M.mesh, 0, t * (k === 'spinner' ? 26 : 9) * speed, 1, 0);
  M.view = (cam) => { M.group.getWorldPosition(_w); const d = _w.distanceTo(cam.position), s = Math.min(isF ? 3.4 : 2.2, Math.max(1, d / (isF ? 5 : 4))); M.mesh.scale.setScalar(s); return s; };
  M.spin(0); return M;
}

// ---------- ציוד ----------
// הצידנית: 0.62×0.36×0.36 מ'. open(k) — המכסה (ציר אחורי); setFish(list) — דגים על קרח, מיד
export function cooler(makePile) {
  const m = new MB(), w = 0.31, d = 0.18, h = 0.31, hy = h, hz = -d;
  const B = (x, y, z, a, b, c, s) => m.box(x, y - hy, z - hz, a, b, c, s);
  m.set('#1f6fb2', SF.paint); B(0, h / 2, d - 0.012, w, h / 2, 0.012); B(0, h / 2, -d + 0.012, w, h / 2, 0.012); B(w - 0.012, h / 2, 0, 0.012, h / 2, d); B(-w + 0.012, h / 2, 0, 0.012, h / 2, d); B(0, 0.012, 0, w, 0.012, d);
  m.set('#e9eef0', SF.paint); B(0, h - 0.012, d + 0.002, w + 0.004, 0.012, 0.004); B(0, 0.05, d + 0.002, w * 0.96, 0.012, 0.003); for (const s of [1, -1]) { B(s * (w + 0.012), h * 0.72, 0, 0.012, 0.014, 0.07); }
  m.set('#aebcc4', SF.paint); B(w - 0.026, h * 0.52, 0, 0.003, h * 0.46, d - 0.024); B(-w + 0.026, h * 0.52, 0, 0.003, h * 0.46, d - 0.024); B(0, h * 0.52, d - 0.026, w - 0.024, h * 0.46, 0.003); B(0, h * 0.52, -d + 0.026, w - 0.024, h * 0.46, 0.003);
  ice(m, 0, h * 0.62 - hy, -hz, w - 0.03, d - 0.03, 46, 0.034);
  // המכסה — סביב הציר (הראשית): מצב 5
  m.move = () => [-1, 0, 0, 5]; m.set('#f1f4f5', SF.paint).box(0, 0.03, d, w + 0.008, 0.026, d + 0.008); m.set('#dfe5e8', SF.paint).box(0, 0.058, d, w * 0.86, 0.006, d * 0.8); m.set('#1f6fb2', SF.paint).box(0, 0.02, d * 2 + 0.012, 0.05, 0.02, 0.006); m.move = null;
  const g = m.build('cooler'); g.userData = { tris: m.tris };
  const M = single(g, 'cooler'); M.mesh.position.set(0, hy, hz);
  let pile = null;
  M.open = (k) => setAnim(M.mesh, 0, Math.max(0, Math.min(1, k)) * 1.9, 0, 0);
  M.setFish = (list) => { if (pile) pile.dispose(); pile = list && list.length ? makePile(list, { w: 0.54, d: 0.28, y: h * 0.64, max: 8 }) : null; if (pile) M.group.add(pile.group); return pile ? pile.count : 0; };
  const d0 = M.dispose; M.dispose = () => { if (pile) pile.dispose(); pile = null; d0(); };
  M.top = new THREE.Vector3(0, h * 0.7, 0); M.open(0); return M;
}
// קוביות קרח בערימה שטוחה: מישור לבן־כחלחל וגבישים מעליו
export function ice(m, x, y, z, hw, hd, n, s) {
  m.set('#9fc3d4', SF.ice).box(x, y - 0.01, z, hw, 0.01, hd); const f = (i, k) => { const q = Math.sin(i * 91.7 + k * 37.3) * 4375.5; return q - Math.floor(q); };
  for (let i = 0; i < n; i++) { const X = x + (f(i, 1) * 2 - 1) * (hw - s * 0.6), Z = z + (f(i, 2) * 2 - 1) * (hd - s * 0.6), a = f(i, 3) * T, r = s * (0.6 + 0.6 * f(i, 4)), b = f(i, 5) > 0.5 ? '#eef7fb' : '#a9cddd'; m.set(b, SF.ice); const P = [0, 1, 2, 3].map((k) => m.v(X + Math.cos(a + k * 1.57) * r * 0.62, y - 0.002, Z + Math.sin(a + k * 1.57) * r * 0.62)), Q = [0, 1, 2, 3].map((k) => m.v(X + Math.cos(a + 0.3 + k * 1.57) * r * 0.45, y + r * (0.5 + 0.25 * f(i, 6 + k)), Z + Math.sin(a + 0.3 + k * 1.57) * r * 0.45)); for (let k = 0; k < 4; k++) m.q(P[k], Q[k], Q[(k + 1) % 4], P[(k + 1) % 4]); m.q(Q[0], Q[3], Q[2], Q[1]); }
}
// רשת הרמה: מוט, חישוק וכיס רשת. הראשית — האחיזה; ‎-z אל החישוק. sag ‏0–1: כמה הכיס מתוח (דג בפנים)
export function landingNet(big = false) {
  const m = new MB(), L = big ? 1.5 : 1.05, R = big ? 0.34 : 0.25, D = big ? 0.5 : 0.36, zc = -L - R;
  m.set('#1b1d21', SF.foam).lathe([0, 0, 0.16], [0, 0, -0.1], [[0, 0.016], [0.1, 0.019], [0.9, 0.018], [1, 0.014]], 8); m.set('#2f6f9e', SF.alu).lathe([0, 0, -0.1], [0, 0, -L], [[0, 0.012], [1, 0.011]], 7);
  const N = 18, hoop = []; for (let i = 0; i <= N; i++) { const a = (i / N) * T + Math.PI / 2; hoop.push([Math.cos(a) * R, 0, zc + Math.sin(a) * R]); } m.set('#c9ced2', SF.alu).tube(hoop, 0.0075, 5);
  // הכיס: סרטים דקים (מצב 7) — חוטי אורך וטבעות
  const P = (a, t) => { const r = R * (t < 0.05 ? 1 : Math.pow(1 - t, 0.42) * 0.98 + 0.02), y = -D * Math.pow(t, 0.85); return [Math.cos(a) * r, y, zc + Math.sin(a) * r]; };
  m.set('#e8e4d2', SF.net); const M1 = 14, K = 5;
  const seg = (a, b) => ribbon(m, a, b, 0.0013);
  for (let i = 0; i < M1; i++) for (let k = 0; k < K; k++) { const a = ((i + (k % 2) * 0.5) / M1) * T, da = (0.5 / M1) * T; seg(P(a, k / K), P(a + da, (k + 1) / K)); seg(P(a, k / K), P(a - da, (k + 1) / K)); }
  const g = m.build('net'); g.userData = { tris: m.tris }; const M = single(g, 'net'); M.centre = new THREE.Vector3(0, -D * 0.55, zc); M.radius = R; M.len = L + R * 2; return M;
}
// קטע חוט דק: מרובע שפונה למצלמה בשיידר; הנורמל — כיוון החוט
export function ribbon(m, a, b, hw) {
  const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], L = Math.hypot(...d) || 1; (m.dir || (m.dir = [])).push([m.p.length / 3, d.map((q) => q / L)]);
  const q = [[a, 1], [a, -1], [b, -1], [b, 1]].map(([p, s]) => m.v(p[0], p[1], p[2], undefined, m.col, m.surf, [s, hw, 0, 7])); m.q(q[0], q[1], q[2], q[3]);
}
const build0 = MB.prototype.build;
MB.prototype.build = function (name) { const g = build0.call(this, name); if (this.dir) { const N = g.attributes.normal; for (const [i, d] of this.dir) for (let k = 0; k < 4; k++) N.setXYZ(i + k, d[0], d[1], d[2]); } return g; };
// גאף: מוט אלומיניום, ידית קצף ואונקל פלדה
export function gaff() {
  const m = new MB(), L = 1.25; m.set('#1b1d21', SF.foam).lathe([0, 0, 0.18], [0, 0, -0.12], [[0, 0.017], [0.1, 0.02], [0.9, 0.019], [1, 0.015]], 8); m.set('#d9a02c', SF.alu).lathe([0, 0, -0.12], [0, 0, -L], [[0, 0.0125], [1, 0.0115]], 7); m.set('#1b1d21', SF.rubber).lathe([0, 0, -L + 0.12], [0, 0, -L - 0.01], [[0, 0.0145], [1, 0.0145]], 7);
  const P = []; P.push([0, 0, -L]); for (let i = 0; i <= 9; i++) { const a = -0.4 + (i / 9) * 3.5; P.push([0, -0.055 + Math.cos(a) * 0.055, -L - 0.06 - Math.sin(a) * 0.055]); } P.push([0, -0.085, -L + 0.0]); m.set('#dfe3e6', SF.chrome).tube(P, P.map((_, i) => (i === P.length - 1 ? 0 : i > P.length - 4 ? 0.003 : 0.0046)), 6);
  const g = m.build('gaff'); g.userData = { tris: m.tris }; const M = single(g, 'gaff'); M.point = new THREE.Vector3(0, -0.085, -L); return M;
}
// דלי עם מים, מעמד לחכה, וקרש מדידה (len במ') — למדידה לפני שחרור
export function bucket() { const m = new MB(); m.set('#e9b521', SF.paint).lathe([0, 0, 0], [0, 0.28, 0], [[0, 0.105], [0.94, 0.138], [0.95, 0.146], [1, 0.146]], 12, { caps: false }); m.lathe([0, 0.275, 0], [0, 0.02, 0], [[0, 0.134, '#c8991a'], [1, 0.102, '#c8991a']], 12, { caps: false }); m.set('#3f7f8c', SF.gloss).lathe([0, 0.19, 0], [0, 0.2, 0], [[0, 0.12], [1, 0.12]], 12); m.set('#c9ced2', SF.metal).tube([0, 1, 2, 3, 4, 5, 6].map((i) => { const a = (i / 6) * Math.PI; return [Math.cos(a) * 0.146, 0.262 + Math.sin(a) * 0.06, Math.sin(a) * 0.13]; }), 0.0028, 4); const g = m.build('bucket'); g.userData = { tris: m.tris }; return single(g, 'bucket'); }
export function rodStand() { const m = new MB(); m.set('#5b6168', SF.alu).lathe([0, -0.2, 0], [0, 0.62, 0], [[0, 0.004], [0.2, 0.013], [1, 0.013]], 7); m.set('#22252a', SF.rubber).tube([[-0.045, 0.72, 0], [-0.04, 0.66, 0], [0, 0.625, 0], [0.04, 0.66, 0], [0.045, 0.72, 0]], 0.0085, 5); const g = m.build('stand'); g.userData = { tris: m.tris }; const M = single(g, 'stand'); M.cradle = new THREE.Vector3(0, 0.645, 0); return M; }
export function measureBoard(len = 1.2) {
  const m = new MB(), L = len / 2; m.set('#f3f1e6', SF.paint).box(0, 0.008, 0, L + 0.03, 0.008, 0.12); m.set('#1f6fb2', SF.paint).box(-L - 0.02, 0.05, 0, 0.01, 0.05, 0.12);
  const n = Math.round(len * 20); for (let i = 0; i <= n; i++) { const big = i % 2 === 0, x = -L + i * 0.05; m.set(i % 20 === 0 && i ? '#d23a3a' : '#15171a', SF.paint).box(x, 0.0165, 0.12 - (big ? 0.03 : 0.018), i % 20 === 0 ? 0.004 : 0.0016, 0.0006, big ? 0.028 : 0.016, 'b'); }
  const g = m.build('ruler'); g.userData = { tris: m.tris }; const M = single(g, 'ruler'); M.zero = new THREE.Vector3(-L, 0.016, 0); return M; // החרטום בקיר הכחול, הזנב לכיוון ‎+x
}
