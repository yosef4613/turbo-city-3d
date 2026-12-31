// מה שעובר בחלונות של אקספרס חצות: יער, נהר מעל גשר, העיר, הגבעות ולפנות בוקר — הכול בלילה, זז לאחור במהירות הרכבת.
// כל נוף הוא רצועה באורך T שחוזרת על עצמה (שלושה עותקים של אותה רשת), ומאחוריה שמיים וקו רכס שעומדים. חומר אחד ואטלס אחד, כמו rail_ride.js — בלי שיידר חדש.
// הצירים כמו בקרון: ‎+x קדימה, z ימינה; y=0 — רצפת הקרון.
import * as THREE from 'three';
import { expMat, FONT } from './kit_signs.js';

const T = 360, GY = -1.55, N = 1024, PI = Math.PI;
const rng = (s) => () => (s = (s * 16807) % 2147483647) / 2147483647;
const CELL = { white: [8, 8, 40, 40], pine0: [0, 64, 150, 320], pine1: [152, 64, 150, 320], pine2: [304, 64, 150, 320], tree: [456, 64, 190, 300], lamp: [764, 64, 60, 300], fac0: [0, 400, 128, 256], fac1: [130, 400, 128, 256], fac2: [260, 400, 128, 256], fac3: [390, 400, 128, 256], house: [520, 400, 240, 150], tower: [764, 400, 110, 300], moon: [880, 64, 140, 140], sun: [880, 210, 140, 140], sign: [0, 664, 640, 110], ridge: [0, 780, 1024, 110], sky: [0, 894, 1024, 126] };
function atlas(name) {
  const cv = document.createElement('canvas'); cv.width = cv.height = N; const g = cv.getContext('2d'), R = rng(77);
  const cell = (id, f) => { const [x, y, w, h] = CELL[id]; g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.translate(x, y); f(w, h); g.restore(); };
  g.fillStyle = '#fff'; g.fillRect(0, 0, 56, 56);
  for (let k = 0; k < 3; k++) cell('pine' + k, (w, h) => { // אורן: קומות של ענפים, והירח מאיר אותו מצד אחד
    g.fillStyle = '#1b1712'; g.fillRect(w / 2 - 5, h * 0.86, 10, h * 0.14); const n = 7 + k;
    for (let i = n; i >= 0; i--) { const y = h * (0.02 + (0.86 * i) / n), hw = (0.1 + (0.4 * (i + 0.6)) / n) * w, th = h * 0.17; for (const [c, sx] of [['#0f2620', -1], ['#1d4236', 1]]) { g.fillStyle = c; g.beginPath(); g.moveTo(w / 2, y - th * 0.35); for (let j = 0; j <= 5; j++) { const u = j / 5; g.lineTo(w / 2 + sx * hw * u, y + th * (0.25 + 0.6 * u) + (j % 2 ? 7 : -3)); } g.lineTo(w / 2, y + th * 0.62); g.fill(); } g.strokeStyle = 'rgba(150,190,220,.5)'; g.lineWidth = 2; g.beginPath(); g.moveTo(w / 2, y - th * 0.3); g.lineTo(w / 2 + hw * 0.92, y + th * 0.72); g.stroke(); }
  });
  cell('tree', (w, h) => { g.fillStyle = '#241c14'; g.fillRect(w / 2 - 7, h * 0.55, 14, h * 0.45); for (let i = 0; i < 46; i++) { const a = R() * 6.3, r = Math.sqrt(R()) * w * 0.36, x = w / 2 + Math.cos(a) * r, y = h * 0.36 + Math.sin(a) * r * 1.05; g.fillStyle = x > w / 2 && y < h * 0.4 ? '#31523f' : '#182c24'; g.beginPath(); g.arc(x, y, 13 + R() * 13, 0, 7); g.fill(); } });
  cell('lamp', (w, h) => { g.fillStyle = '#22262c'; g.fillRect(w / 2 - 4, 40, 8, h); g.fillStyle = '#ffd890'; g.beginPath(); g.arc(w / 2, 26, 19, 0, 7); g.fill(); g.fillStyle = '#fff6da'; g.beginPath(); g.arc(w / 2, 26, 11, 0, 7); g.fill(); });
  [['#2a3040', '#ffd98a'], ['#3a2f3a', '#ffc873'], ['#26343c', '#ffe7b0'], ['#40362e', '#ffd07a']].forEach(([c, lit], k) => cell('fac' + k, (w, h) => { g.fillStyle = c; g.fillRect(0, 0, w, h); for (let y = 0; y < 8; y++) for (let x = 0; x < 4; x++) { const on = R() < 0.36; g.fillStyle = on ? lit : '#11151d'; g.fillRect(8 + x * 30, 10 + y * 31, 20, 19); if (on) { g.fillStyle = 'rgba(120,60,10,.35)'; g.fillRect(8 + x * 30, 10 + y * 31, 20, 6); } } }));
  cell('house', (w, h) => { g.fillStyle = '#4a2622'; g.beginPath(); g.moveTo(4, 62); g.lineTo(w * 0.24, 8); g.lineTo(w * 0.76, 8); g.lineTo(w - 4, 62); g.fill(); g.fillStyle = '#5d5548'; g.fillRect(16, 62, w - 32, h - 62); g.fillStyle = '#ffd079'; g.fillRect(44, 84, 34, 32); g.fillRect(162, 84, 34, 32); g.fillStyle = '#2a1a12'; g.fillRect(106, 88, 30, 62); g.fillStyle = '#4a4238'; g.fillRect(180, 0, 20, 40); });
  cell('tower', (w, h) => { g.fillStyle = '#3b3340'; g.fillRect(18, 60, w - 36, h); g.beginPath(); g.moveTo(8, 62); g.lineTo(w / 2, 4); g.lineTo(w - 8, 62); g.fill(); g.fillStyle = '#ffe9b4'; g.beginPath(); g.arc(w / 2, 104, 24, 0, 7); g.fill(); g.strokeStyle = '#2a1a12'; g.lineWidth = 4; g.beginPath(); g.moveTo(w / 2, 104); g.lineTo(w / 2, 86); g.moveTo(w / 2, 104); g.lineTo(w / 2 + 3, 90); g.stroke(); });
  cell('moon', (w) => { g.fillStyle = '#fff3d2'; g.beginPath(); g.arc(w / 2, w / 2, w * 0.45, 0, 7); g.fill(); g.fillStyle = '#e5d6ae'; for (const [x, y, r] of [[50, 46, 13], [84, 70, 18], [60, 94, 10], [94, 40, 7]]) { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); } });
  cell('sun', (w) => { g.fillStyle = '#ffcf7a'; g.beginPath(); g.arc(w / 2, w / 2, w * 0.49, 0, 7); g.fill(); g.fillStyle = '#fff2c4'; g.beginPath(); g.arc(w / 2, w / 2, w * 0.4, 0, 7); g.fill(); });
  cell('sign', (w, h) => { g.fillStyle = '#6d1620'; g.fillRect(0, 0, w, h); g.strokeStyle = '#f3ead4'; g.lineWidth = 6; g.strokeRect(9, 9, w - 18, h - 18); g.direction = 'rtl'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#f8efda'; g.font = `900 66px ${FONT}`; g.fillText(name, w / 2, h / 2 + 4, w - 60); });
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
const LOOK = { // [למעלה, אמצע, אופק], הרכס, עוצמת הכוכבים, הקרקע, הגוון של מה שרחוק
  forest: { sky: ['#050a1a', '#0f1c3c', '#24365f'], ridge: '#121d35', stars: 1, ground: '#16241f', haze: '#1c2c4c' }, river: { sky: ['#060d22', '#14264e', '#2f4880'], ridge: '#1a2a50', stars: 1, ground: '#122445', haze: '#24396a' },
  city: { sky: ['#0c0920', '#28204a', '#6a4263'], ridge: '#241a3a', stars: 0.4, ground: '#1d1e28', haze: '#3a2b4c' }, hills: { sky: ['#040818', '#0e1a3a', '#223462'], ridge: '#14203e', stars: 1.5, ground: '#1b2a26', haze: '#1c2b4e' },
  dawn: { sky: ['#1d2a5c', '#b0607a', '#ffb56a'], ridge: '#5a3d5c', stars: 0.15, ground: '#3c3a38', haze: '#c07f74' },
};
function skyTex(L, seed) {
  const cv = document.createElement('canvas'); cv.width = 2048; cv.height = 512; const g = cv.getContext('2d'), R = rng(seed), l = g.createLinearGradient(0, 0, 0, 430); L.sky.forEach((c, i) => l.addColorStop([0, 0.62, 1][i], c)); g.fillStyle = l; g.fillRect(0, 0, 2048, 512);
  for (let i = 0; i < 620 * L.stars; i++) { const y = R() * 330, r = 0.6 + R() * 1.5; g.globalAlpha = (0.3 + R() * 0.7) * (1 - y / 400); g.fillStyle = R() < 0.15 ? '#ffe6b0' : '#eaf0ff'; g.beginPath(); g.arc(R() * 2048, y, r, 0, 7); g.fill(); } g.globalAlpha = 1;
  for (const [y, a, k, al] of [[372, 46, 5, 0.55], [410, 34, 9, 1]]) { g.globalAlpha = al; g.fillStyle = L.ridge; g.beginPath(); g.moveTo(0, 512); for (let x = 0; x <= 2048; x += 8) { const u = (x / 2048) * PI * 2; g.lineTo(x, y - a * (0.5 + 0.32 * Math.sin(u * k + y) + 0.24 * Math.sin(u * (k * 2 + 1)) + 0.1 * Math.sin(u * 23))); } g.lineTo(2048, 512); g.fill(); } g.globalAlpha = 1;
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; return t;
}
class Geo {
  constructor(haze) { this.p = []; this.u = []; this.c = []; this.i = []; this.h = new THREE.Color(haze); this.k = new THREE.Color(); }
  quad(a, b, c, d, cell, col = '#ffffff', far = 0, m = 1) { const [x, y, w, h] = CELL[cell], n = this.p.length / 3, u0 = (x + 1) / N, u1 = (x + w - 1) / N, v0 = 1 - (y + h - 1) / N, v1 = 1 - (y + 1) / N; this.p.push(...a, ...b, ...c, ...d); this.u.push(u0, v0, u1, v0, u1, v1, u0, v1); this.k.set(col).multiplyScalar(m).lerp(this.h, Math.min(0.8, Math.max(0, far))); for (let q = 0; q < 4; q++) this.c.push(this.k.r, this.k.g, this.k.b); this.i.push(n, n + 1, n + 2, n, n + 2, n + 3); }
  /** ציור עומד במקביל לרכבת (x), ואם cross — גם לרוחבה */
  card(x, y, z, w, h, cell, col, far, cross) { this.quad([x - w / 2, y, z], [x + w / 2, y, z], [x + w / 2, y + h, z], [x - w / 2, y + h, z], cell, col, far); if (cross) this.quad([x, y, z - w / 2], [x, y, z + w / 2], [x, y + h, z + w / 2], [x, y + h, z - w / 2], cell, col, far); }
  box(x0, y0, z0, x1, y1, z1, col, far = 0, side = 'white', m = 1) { const Q = (a, b, c, d, k, ce) => this.quad(a, b, c, d, ce, col, far, k * m); Q([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], 1, side); Q([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], 1, side); Q([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], 0.72, side); Q([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], 0.72, side); Q([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], 0.9, 'white'); }
  flat(x0, z0, x1, z1, y, col, far = 0) { this.quad([x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0], 'white', col, far); }
  build() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.setIndex(this.i); g.computeBoundingSphere(); return g; }
}
function strip(kind) {
  const L = LOOK[kind], g = new Geo(L.haze), R = rng({ forest: 5, river: 9, city: 21, hills: 33, dawn: 41 }[kind]), hz = (d) => d / 150, front = kind === 'dawn', wave = (x, d) => (kind === 'hills' || kind === 'dawn' ? Math.min(1, Math.max(0, (d - 12) / 40)) * (3.4 * Math.sin((x / T) * PI * 4 + d * 0.05) + 2.2 * Math.sin((x / T) * PI * 10 + 1)) : 0);
  const D = [2.4, 6, 12, 22, 38, 62, 100, 150], sides = [-1, 1], tone = (k) => '#' + new THREE.Color(L.ground).multiplyScalar(k).getHexString();
  if (kind !== 'river') { for (let x = 0; x < T; x += 20) for (const s of sides) for (let i = 1; i < D.length; i++) { const a = D[i - 1], b = D[i], P = (xx, d) => [xx, GY + wave(xx, d), s * d]; g.quad(P(x, a), P(x + 20, a), P(x + 20, b), P(x, b), 'white', tone(0.85 + ((x / 20 + i * 3) % 4) * 0.1), hz(b) * 0.7); } g.flat(0, -2.4, T, 2.4, GY + 0.02, '#4a453f'); } else {
    for (let x = 0; x < T; x += 40) for (const s of sides) for (let i = 1; i < 8; i++) { const a = [3, 14, 30, 50, 80, 120, 170, 260][i - 1], b = [3, 14, 30, 50, 80, 120, 170, 260][i]; g.flat(x, s * a, x + 40, s * b, -13, tone(0.9 + ((x / 40 + i) % 3) * 0.12), hz(a) * 0.5); }
    for (let i = 0; i < 260; i++) { const s = i % 2 ? 1 : -1, d = 12 + R() * 130, w = 2 + R() * 9; g.flat(R() * T, s * d, R() * T, s * d, -12.9, '#7f9fe0'); const x = R() * (T - 12); g.flat(x, s * d, x + w, s * (d + 0.22 + d * 0.004), -12.9, '#8fb0ee', hz(d) * 0.3); }
    for (let x = 0; x < T; x += 12) for (const s of sides) { const z = s * 3.1, q = (a, b, w) => g.quad([a[0] - w, a[1], z], [a[0] + w, a[1], z], [b[0] + w, b[1], z], [b[0] - w, b[1], z], 'white', '#39465c'); q([x, GY], [x, 3.6], 0.12); q([x, GY], [x + 6, 3.6], 0.08); q([x + 12, GY], [x + 6, 3.6], 0.08); g.box(x, 3.55, z - 0.12, x + 12, 3.85, z + 0.12, '#46546c'); g.box(x, GY - 0.2, z - 0.2, x + 12, GY + 0.45, z + 0.2, '#3c485e'); if (x % 60 === 0) g.box(x - 1, -13, z - 0.9, x + 1, GY, z + 0.9, '#5c5a62'); }
    g.flat(0, -3, T, 3, GY, '#38342f'); for (let i = 0; i < 90; i++) { const s = i % 2 ? 1 : -1, d = 170 + R() * 40; g.card(R() * T, -13, s * d, 9, 14 + R() * 8, 'pine' + (i % 3), '#8fa8d8', 0.35); } for (let i = 0; i < 9; i++) { const s = i % 2 ? 1 : -1, x = R() * T, d = 40 + R() * 70; g.box(x - 2.4, -13, s * d - 0.8, x + 2.4, -12.2, s * d + 0.8, '#5a4632'); g.card(x + 1.5, -12.6, s * d, 0.7, 3.4, 'lamp', '#ffffff'); }
  }
  const tree = (x, d, s, h, cell, far) => g.card(x, GY + wave(x, d) - 0.2, s * d, h * (cell === 'tree' ? 0.66 : 0.47), h, cell, '#ffffff', far ?? hz(d) * 0.75, front);
  // בלי עמוד שבולט מעל קורה אחת (נראה כמו צלב): שתי קורות רצופות לכל האורך, והעליונה יושבת על ראשי העמודים
  const fence = (s) => { const z = s * 8, Y = (x) => GY + wave(x, 8), c = '#6a5a44'; for (let x = 0; x < T; x += 4) { const y = Y(x), y1 = Y(x + 4); g.box(x - 0.06, y, z - 0.06, x + 0.06, y + 1.0, z + 0.06, c, 0, 'white', 0.8); for (const [h, t, w] of [[0.94, 0.13, 0.09], [0.46, 0.11, 0.075]]) { for (const q of [-w, w]) g.quad([x, y + h, z + q], [x + 4, y1 + h, z + q], [x + 4, y1 + h + t, z + q], [x, y + h + t, z + q], 'white', c); g.quad([x, y + h + t, z + w], [x + 4, y1 + h + t, z + w], [x + 4, y1 + h + t, z - w], [x, y + h + t, z - w], 'white', c, 0, 1.15); } } };
  if (kind === 'forest') for (const s of sides) for (let i = 0; i < 330; i++) { const d = 6.5 + 74 * (R() ** 1.7); tree(R() * T, d, s, 6.5 + R() * 8, 'pine' + (i % 3)); }
  if (kind === 'hills' || kind === 'dawn') for (const s of sides) { for (let i = 0; i < 74; i++) tree(R() * T, 9 + 90 * R() ** 1.3, s, 4 + R() * 5, i % 3 ? 'tree' : 'pine' + (i % 3)); for (let i = 0; i < 5; i++) { const x = 30 + i * 68 + R() * 20, d = 34 + R() * 40; g.card(x, GY + wave(x, d) - 0.1, s * d, 9, 5.6, 'house', '#ffffff', hz(d) * 0.4); } fence(s); }
  if (kind === 'city') for (const s of sides) {
    for (let r = 0; r < 4; r++) for (let x = 0; x < T - 6;) { const w = 9 + R() * 13, d = [19, 36, 58, 88][r] + R() * 5, h = [8, 14, 22, 32][r] * (0.6 + R() * 0.8); if (R() > 0.14) { const f = 'fac' + ((R() * 4) | 0), fl = Math.max(1, Math.round(h / 13)); for (let k = 0; k < fl; k++) g.box(x, GY + (h * k) / fl, s * d - 5, Math.min(T, x + w), GY + (h * (k + 1)) / fl, s * d + 5, '#ffffff', hz(d) * 0.55, f); } x += w + 1 + R() * 5; }
    for (let x = 12; x < T; x += 24) g.card(x, GY, s * 10, 1.0, 5.6, 'lamp', '#ffffff', 0, true); g.box(0, GY, s * 13 - 0.1, T, GY + 1.0, s * 13 + 0.1, '#5a5462'); g.flat(0, s * 14, T, s * 18, GY + 0.03, '#33343e'); for (let x = 0; x < T; x += 9) g.flat(x, s * 15.9, x + 4, s * 16.1, GY + 0.05, '#b8b09a'); g.card(150 + s * 60, GY, s * 46, 13, 36, 'tower', '#ffffff', 0.12);
    for (let i = 0; i < 26; i++) tree(R() * T, 12 + R() * 1.5, s, 3.6 + R(), 'tree', 0);
  }
  for (let x = 20; x < T; x += 40) for (const s of kind === 'river' ? [] : [1]) { const z = s * 4.9, c = '#2a251f'; for (const q of [-0.95, 0.95]) { g.box(x - 0.08, GY, z + q - 0.08, x + 0.08, GY + 6.3, z + q + 0.08, c); g.box(x - 0.05, GY + 6.42, z + q - 0.05, x + 0.05, GY + 6.56, z + q + 0.05, '#7f98a8'); } g.box(x - 0.1, GY + 6.3, z - 1.1, x + 0.1, GY + 6.42, z + 1.1, c); } /* עמודי חשמל: שני עמודים וקורה על ראשם, שום דבר לא חוצה */ if (kind !== 'river') for (let x = 20; x < T + 20; x += 40) for (const dz of [-0.95, 0.95]) for (let j = 0; j < 4; j++) { const Y = (u) => GY + 6.55 - 0.9 * 4 * u * (1 - u), a = j / 4, b = (j + 1) / 4; g.quad([x + 40 * a, Y(a), 4.9 + dz], [x + 40 * b, Y(b), 4.9 + dz], [x + 40 * b, Y(b) + 0.035, 4.9 + dz], [x + 40 * a, Y(a) + 0.035, 4.9 + dz], 'white', '#20242c'); }
  if (front) { for (let x = 0; x < T; x += 0.8) g.flat(x, -1.35, x + 0.26, 1.35, GY + 0.06, '#5a4734'); for (const z of [-0.72, 0.72]) g.box(0, GY + 0.06, z - 0.045, T, GY + 0.2, z + 0.045, '#b9b2b0'); }
  return g.build();
}
function platform() { // הרציף של התחנה שבה עוצרים
  const g = new Geo('#c07f74'), L = 64; for (const s of [1, -1]) { const a = s * 2.35, b = s * 7.2, z0 = Math.min(a, b), z1 = Math.max(a, b); g.box(-L, GY, z0, L, -0.06, z1, '#c9bba4'); g.flat(-L, s * 2.4, L, s * 2.75, -0.05, '#f2c230'); g.box(-L, -0.06, s * 7.1 - 0.12, L, 3.1, s * 7.1 + 0.12, '#8a4a40'); for (let x = -L + 4; x < L; x += 9) { g.box(x - 0.13, -0.06, s * 5.6 - 0.13, x + 0.13, 3.5, s * 5.6 + 0.13, '#5a1620'); g.card(x + 4.5, -0.06, s * 5.2, 0.7, 3.0, 'lamp', '#ffffff', 0, true); } g.box(-L, 3.5, Math.min(s * 3.4, s * 7.4), L, 3.75, Math.max(s * 3.4, s * 7.4), '#7a2a30'); for (let x = -L + 14; x < L; x += 26) { const z = s * 6.95, d = s > 0 ? -1 : 1; g.quad([x + d * -3.4, 1.4, z], [x + d * 3.4, 1.4, z], [x + d * 3.4, 2.55, z], [x + d * -3.4, 2.55, z], 'sign'); g.box(x + 6, -0.06, s * 6.2 - 0.25, x + 8.4, 0.42, s * 6.2 + 0.25, '#8a5a33'); } }
  return g.build();
}

/** U — האחידים של המבנה (חשיפה) · name — שם התחנה שבה עוצרים בסוף */
export async function createExpressView(U, name, pause = async () => {}) {
  const mk = (map) => { const m = new THREE.MeshBasicMaterial({ map, vertexColors: true, alphaTest: 0.4, side: THREE.DoubleSide }); m.fog = false; m.name = 'rail-ride'; expMat(m, U); return m; };
  const mat = mk(atlas(name)), group = new THREE.Group(), K = {}, free = [mat]; group.name = 'express-view'; await pause();
  for (const kind of Object.keys(LOOK)) {
    const g = new THREE.Group(), geo = strip(kind); g.name = 'view-' + kind; g.visible = false; const mv = new THREE.Group(); for (let i = -1; i < 2; i++) { const q = new THREE.Mesh(geo, mat); q.position.x = i * T; mv.add(q); } g.add(mv); free.push(geo); await pause();
    const cyl = new THREE.CylinderGeometry(300, 300, 170, 48, 1, true); cyl.setAttribute('color', new THREE.Float32BufferAttribute(new Array(cyl.attributes.position.count * 3).fill(1), 3)); const ms = mk(skyTex(LOOK[kind], kind.length * 31 + 7)), sky = new THREE.Mesh(cyl, ms); sky.position.y = 50; sky.rotation.y = 1.2; sky.renderOrder = -3; sky.frustumCulled = false; g.add(sky); free.push(cyl, ms);
    const e = new Geo('#000000'); if (kind === 'dawn') e.quad([285, -4, -78], [285, -4, -24], [285, 50, -24], [285, 50, -78], 'sun'); else { const s = kind === 'city' ? 1 : -1, x = kind === 'river' ? 30 : 60; e.quad([x - 13, 66, s * 270], [x + 13, 66, s * 270], [x + 13, 92, s * 270], [x - 13, 92, s * 270], 'moon'); if (kind === 'river') for (let i = 0; i < 44; i++) { const d = 12 + i * 4.6, w = 1.2 + (i % 5) * 0.9 + d * 0.02, x0 = 6 + d * 0.1 + Math.sin(i * 2.1) * 2; e.flat(x0 - w, s * d, x0 + w, s * (d + 1.5), -12.8, i % 2 ? '#dfe6ff' : '#a9bdf0'); } }
    const eg = e.build(), em = new THREE.Mesh(eg, mat); em.renderOrder = -2; g.add(em); free.push(eg); K[kind] = { g, mv }; group.add(g); await pause();
  }
  const pg = platform(), plat = new THREE.Mesh(pg, mat); plat.visible = false; group.add(plat); free.push(pg);
  const V = { group, kind: '', s: 0, v: 24, want: 24, t: 0, stopAt: null,
    set(kind) { if (V.kind === kind) return; V.kind = kind; for (const k in K) K[k].g.visible = k === kind; },
    /** עצירה: הרציף נכנס מלפנים ונעצר ליד x (צירי הרכבת). מחזיר כמה שניות */
    brake(x, sec = 7.5) { V.stopAt = { t: 0, sec, v0: V.v, x }; plat.visible = true; return sec; },
    update(dt) {
      V.t += dt; let v = V.v; if (V.stopAt) { const q = V.stopAt; q.t = Math.min(q.sec, q.t + dt); const u = 1 - q.t / q.sec; v = V.v = q.v0 * u; plat.position.x = q.x + q.v0 * q.sec * 0.5 * u * u; } else v = V.v += (V.want - V.v) * Math.min(1, dt);
      V.s += v * dt; const x = -(V.s % T), k = Math.min(1, v / 12); if (K[V.kind]) K[V.kind].mv.position.x = x;
      group.rotation.x = (Math.sin(V.t * 1.9) * 0.0045 + Math.sin(V.t * 4.7) * 0.0016) * k; group.position.y = Math.sin(V.t * 5.3) * 0.012 * k; // הקרון מתנדנד: מבפנים רואים את העולם נוטה
    },
    tris: () => Object.values(K).reduce((n, q) => n + q.mv.children[0].geometry.index.count / 3, 0),
    dispose() { group.removeFromParent(); for (const f of free) { if (f.map) f.map.dispose(); f.dispose(); } },
  };
  return V;
}
