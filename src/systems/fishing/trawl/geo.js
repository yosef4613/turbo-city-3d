// דיג ברשת — הבונה והאטלס של ספינת הדיג: פאות עם צבע לקודקוד (הצללה אפויה), UV לאטלס אחד שמצויר בקנבס, וחומר אחד לכל הספינה.
// aS = (חספוס, מתכתיות, זוהר בלילה). המערכת: ‎+X ימין הספינה, ‎−Z חרטום, Y=0 קו המים.
import * as THREE from 'three';
import { FONT } from '../../city/brands.js';

export const AW = 2048, AH = 1024;
// תאים באטלס: [x, y, w, h] בפיקסלים
export const CELL = {
  white: [4, 4, 8, 8], hull: [0, 16, 2048, 256], deck: [0, 272, 1024, 384], wall: [1024, 272, 512, 256], steel: [1536, 272, 256, 256], net: [1792, 272, 256, 256],
  name: [0, 656, 768, 144], stern: [768, 656, 640, 144], radar: [1408, 528, 160, 160], sonar: [1568, 528, 224, 160], gauge: [1792, 528, 256, 128], chart: [1024, 528, 256, 128], crate: [1280, 528, 128, 64], reg: [1408, 688, 256, 80], door: [0, 800, 128, 224], sign: [128, 800, 640, 96], hatch: [1280, 592, 128, 64], rope: [1664, 688, 128, 96],
};
export const uvOf = (id, a = 0, b = 0, c = 1, d = 1) => { const [x, y, w, h] = CELL[id]; return [(x + 1 + a * (w - 2)) / AW, 1 - (y + 1 + d * (h - 2)) / AH, (x + 1 + c * (w - 2)) / AW, 1 - (y + 1 + b * (h - 2)) / AH]; }; // u0, v0 (למטה), u1, v1 (למעלה)
const W0 = uvOf('white', 0.5, 0.5, 0.5, 0.5), WUV = [[W0[0], W0[1]], [W0[0], W0[1]], [W0[0], W0[1]], [W0[0], W0[1]]];
export const S = { paint: [0.42, 0.05, 0], wood: [0.78, 0, 0], steel: [0.4, 0.75, 0], galv: [0.5, 0.6, 0], rubber: [0.85, 0, 0], rope: [0.92, 0, 0], plastic: [0.35, 0, 0], net: [0.9, 0, 0], lamp: [0.4, 0, 1], win: [0.12, 0.2, 0.5], ice: [0.12, 0, 0.02] };
const _c = new Map();
export const lin = (h) => { if (Array.isArray(h)) return h; let c = _c.get(h); if (!c) { const t = new THREE.Color(h); _c.set(h, (c = [t.r, t.g, t.b])); } return c; };

export class Geo {
  constructor() { this.P = []; this.N = []; this.C = []; this.U = []; this.S = []; this.I = []; this.m = null; }
  get tris() { return this.I.length / 3; }
  vert(p, n, c, k, uv, s) { const i = this.P.length / 3; this.P.push(p[0], p[1], p[2]); this.N.push(n[0], n[1], n[2]); this.C.push(c[0] * k, c[1] * k, c[2] * k); this.U.push(uv[0], uv[1]); this.S.push(s[0], s[1], s[2]); return i; }
  // מרובע: ארבע נקודות מסביב; out — בערך לאן הפאה פונה. o: ao [4], uv [u0,v0,u1,v1], n נורמלים [4]
  quad(p, out, col, sf = S.paint, o = {}) {
    const [a, b, c, d] = p, u = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], w = [d[0] - b[0], d[1] - b[1], d[2] - b[2]];
    let n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]]; const l = Math.hypot(...n); if (l < 1e-8) return this; n = n.map((q) => q / l);
    const flip = n[0] * out[0] + n[1] * out[1] + n[2] * out[2] < 0; if (flip) n = n.map((q) => -q);
    const C = lin(col), ao = o.ao || [1, 1, 1, 1], r = o.uv, uv = r ? [[r[0], r[1]], [r[2], r[1]], [r[2], r[3]], [r[0], r[3]]] : o.uvs || WUV, i = p.map((q, k) => this.vert(q, o.n ? o.n[k] : n, C, ao[k], uv[k], sf));
    if (flip) this.I.push(i[0], i[2], i[1], i[0], i[3], i[2]); else this.I.push(i[0], i[1], i[2], i[0], i[2], i[3]);
    return this;
  }
  // תיבה: מרכז x, z ובסיס y. o: no פאות לדילוג (t b l r f k) · uv {f: cell…} · ao הצללה למטה · top צבע הגג · ry סיבוב · ch קיטום הגג
  box(x, y, z, w, h, d, col, sf = S.paint, o = {}) {
    const c = Math.cos(o.ry || 0), s = Math.sin(o.ry || 0), ch = o.ch || 0, P = (a, b, e) => { const lx = (a * w) / 2 - (b ? Math.sign(a) * ch : 0), lz = (e * d) / 2 - (b ? Math.sign(e) * ch : 0); return [x + lx * c + lz * s, y + b * h, z - lx * s + lz * c]; };
    const D = (a, e) => [a * c + e * s, 0, -a * s + e * c], no = o.no || '', k = o.ao ?? 0.72, A = [k, k, 1, 1], uv = o.uv || {};
    if (!no.includes('t')) this.quad([P(-1, 1, 1), P(1, 1, 1), P(1, 1, -1), P(-1, 1, -1)], [0, 1, 0], o.top || col, sf, { uv: uv.t });
    if (o.bot) this.quad([P(-1, 0, 1), P(1, 0, 1), P(1, 0, -1), P(-1, 0, -1)], [0, -1, 0], col, sf, { ao: [0.5, 0.5, 0.5, 0.5] });
    if (!no.includes('f')) this.quad([P(1, 0, -1), P(-1, 0, -1), P(-1, 1, -1), P(1, 1, -1)], D(0, -1), col, sf, { ao: A, uv: uv.f });
    if (!no.includes('k')) this.quad([P(-1, 0, 1), P(1, 0, 1), P(1, 1, 1), P(-1, 1, 1)], D(0, 1), col, sf, { ao: A, uv: uv.k });
    if (!no.includes('r')) this.quad([P(1, 0, 1), P(1, 0, -1), P(1, 1, -1), P(1, 1, 1)], D(1, 0), col, sf, { ao: A, uv: uv.r });
    if (!no.includes('l')) this.quad([P(-1, 0, -1), P(-1, 0, 1), P(-1, 1, 1), P(-1, 1, -1)], D(-1, 0), col, sf, { ao: A, uv: uv.l });
    return this;
  }
  // גוף סיבוב מ-a ל-b; prof [[t, רדיוס, צבע?]…], n צלעות, caps
  lathe(a, b, prof, col, sf = S.paint, n = 10, o = {}) {
    const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], L = Math.hypot(...d) || 1, D = d.map((q) => q / L), up = Math.abs(D[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
    let X = [D[1] * up[2] - D[2] * up[1], D[2] * up[0] - D[0] * up[2], D[0] * up[1] - D[1] * up[0]]; const l = Math.hypot(...X); X = X.map((q) => q / l);
    const Y = [X[1] * D[2] - X[2] * D[1], X[2] * D[0] - X[0] * D[2], X[0] * D[1] - X[1] * D[0]], dir = (i) => { const g = (i / n) * Math.PI * 2 + (o.rot || 0), c = Math.cos(g), s = Math.sin(g); return [0, 1, 2].map((q) => X[q] * c + Y[q] * s); }, at = (t, r, v) => [0, 1, 2].map((q) => a[q] + d[q] * t + v[q] * r);
    for (let k = 0; k + 1 < prof.length; k++) { const [t0, r0, c0] = prof[k], [t1, r1] = prof[k + 1]; for (let i = 0; i < n; i++) { const v0 = dir(i), v1 = dir(i + 1), m = [0, 1, 2].map((q) => v0[q] + v1[q] + (Math.abs(t1 - t0) < 1e-4 ? D[q] * (r1 < r0 ? 9 : -9) * (o.inv ? -1 : 1) : 0)), sh = (v) => 0.78 + 0.22 * Math.max(-1, Math.min(1, v[1])) + (Math.abs(D[1]) > 0.9 ? 0.2 : 0), r = o.uv;
      this.quad([at(t0, r0, v0), at(t0, r0, v1), at(t1, r1, v1), at(t1, r1, v0)], m, c0 || col, sf, { ao: [sh(v0), sh(v1), sh(v1), sh(v0)], n: Math.abs(t1 - t0) < 1e-4 || o.flat ? null : [v0, v1, v1, v0], uv: r ? (o.each ? r : [r[0] + ((r[2] - r[0]) * i) / n, r[1], r[0] + ((r[2] - r[0]) * (i + 1)) / n, r[3]]) : null }); } }
    if (o.caps !== false) for (const [t, r, sg, c] of [[prof[0][0], prof[0][1], -1, prof[0][2]], [prof[prof.length - 1][0], prof[prof.length - 1][1], 1, prof[prof.length - 1][2]]]) if (r > 0.01) for (let i = 0; i < n; i++) { const p0 = at(t, 0, D), q = at(t, r, dir(i)), w = at(t, r, dir(i + 1)); this.tri(p0, q, w, D.map((e) => e * sg), c || col, sf); }
    return this;
  }
  tri(a, b, c, out, col, sf, k = 1) { const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], w = [c[0] - a[0], c[1] - a[1], c[2] - a[2]]; let n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]]; const l = Math.hypot(...n); if (l < 1e-9) return this; n = n.map((q) => q / l); const f = n[0] * out[0] + n[1] * out[1] + n[2] * out[2] < 0; if (f) n = n.map((q) => -q); const C = lin(col), i = [a, b, c].map((q) => this.vert(q, n, C, k, WUV[0], sf)); if (f) this.I.push(i[0], i[2], i[1]); else this.I.push(i[0], i[1], i[2]); return this; }
  rod(a, b, r, col, sf = S.paint, n = 6, r2 = r) { return this.lathe(a, b, [[0, r], [1, r2]], col, sf, n); }
  tube(P, r, col, sf = S.rope, n = 5) { for (let i = 0; i + 1 < P.length; i++) this.lathe(P[i], P[i + 1], [[0, r], [1, r]], col, sf, n, { caps: i === 0 || i === P.length - 2 }); return this; }
  ball(x, y, z, r, col, sf = S.plastic, n = 8, q = 1) { const p = []; for (let i = 0; i <= 4; i++) { const g = (i / 4) * Math.PI; p.push([0.5 - Math.cos(g) / 2, Math.sin(g) * r]); } return this.lathe([x, y - r * q, z], [x, y + r * q, z], p, col, sf, n, { caps: false }); }
  // טבעת (גלגל הצלה, צמיג) סביב הציר n
  ring(x, y, z, ax, R, r, col, sf = S.plastic, n = 16, col2 = null) { const A = ax === 'x' ? (g) => [0, Math.sin(g), Math.cos(g)] : ax === 'y' ? (g) => [Math.cos(g), 0, Math.sin(g)] : (g) => [Math.cos(g), Math.sin(g), 0], X = ax === 'x' ? [1, 0, 0] : ax === 'y' ? [0, 1, 0] : [0, 0, 1], m = 6; const at = (g, b) => { const v = A(g), k = R + Math.cos(b) * r, h = Math.sin(b) * r; return { p: [x + v[0] * k + X[0] * h, y + v[1] * k + X[1] * h, z + v[2] * k + X[2] * h], n: v.map((q, i) => q * Math.cos(b) + X[i] * Math.sin(b)) }; };
    for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const g0 = (i / n) * 6.28319, g1 = ((i + 1) / n) * 6.28319, b0 = (j / m) * 6.28319, b1 = ((j + 1) / m) * 6.28319, q = [at(g0, b0), at(g1, b0), at(g1, b1), at(g0, b1)]; this.quad(q.map((e) => e.p), q[0].n.map((e, k) => e + q[2].n[k]), col2 && i % 4 === 0 ? col2 : col, sf, { n: q.map((e) => e.n) }); } return this; }
  build(name) {
    const g = new THREE.BufferGeometry(), F = (a, k) => new THREE.BufferAttribute(new Float32Array(a), k); g.name = name;
    g.setAttribute('position', F(this.P, 3)); g.setAttribute('normal', F(this.N, 3)); g.setAttribute('color', F(this.C, 3)); g.setAttribute('uv', F(this.U, 2)); g.setAttribute('aS', F(this.S, 3));
    g.setIndex(this.P.length / 3 > 65535 ? new THREE.BufferAttribute(new Uint32Array(this.I), 1) : new THREE.BufferAttribute(new Uint16Array(this.I), 1)); g.computeBoundingSphere(); g.userData.tris = this.tris; return g;
  }
}

// ---------- האטלס ----------
let tex = null;
export function atlas() {
  if (tex) return tex;
  const cv = document.createElement('canvas'); cv.width = AW; cv.height = AH; const g = cv.getContext('2d'); let q = 7; const R = () => { q = (q * 16807) % 2147483647; return q / 2147483647; };
  g.fillStyle = '#fff'; g.fillRect(0, 0, AW, 16);
  const cell = (id, fn) => { const [x, y, w, h] = CELL[id]; g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.translate(x, y); fn(w, h); g.restore(); };
  const rust = (x, y, len, w, a) => { const k = g.createLinearGradient(0, y, 0, y + len); k.addColorStop(0, `rgba(134,72,30,${a})`); k.addColorStop(0.3, `rgba(150,86,40,${a * 0.6})`); k.addColorStop(1, 'rgba(150,86,40,0)'); g.fillStyle = k; g.fillRect(x - w / 2, y, w, len); };
  const grime = (w, h, n, a) => { for (let i = 0; i < n; i++) { const r = 6 + R() * 46, x = R() * w, y = R() * h, k = g.createRadialGradient(x, y, 0, x, y, r); k.addColorStop(0, `rgba(40,36,30,${a * R()})`); k.addColorStop(1, 'rgba(40,36,30,0)'); g.fillStyle = k; g.fillRect(x - r, y - r, r * 2, r * 2); } };
  const text = (t, x, y, px, col, max = 1e9, wt = 900) => { g.direction = 'rtl'; g.textAlign = 'center'; g.textBaseline = 'middle'; let s = px; do { g.font = `${wt} ${s}px ${FONT}`; s -= 2; } while (s > 8 && g.measureText(t).width > max); g.fillStyle = col; g.fillText(t, x, y); };
  // הדופן: למעלה כחול, פס לבן, קו מים וצבע תחתית אדום; לוחות, מסמרות, חלודה מפתחי הניקוז
  cell('hull', (w, h) => {
    g.fillStyle = '#1c5c9c'; g.fillRect(0, 0, w, h); const k = g.createLinearGradient(0, 0, 0, h); k.addColorStop(0, 'rgba(255,255,255,.1)'); k.addColorStop(0.6, 'rgba(0,0,0,.05)'); k.addColorStop(1, 'rgba(0,0,0,.2)'); g.fillStyle = k; g.fillRect(0, 0, w, h);
    g.fillStyle = '#f1f0e8'; g.fillRect(0, h * 0.2, w, h * 0.055); g.fillStyle = '#ee8a2a'; g.fillRect(0, h * 0.265, w, h * 0.018);
    g.fillStyle = '#e9e6da'; g.fillRect(0, h * 0.655, w, h * 0.022); g.fillStyle = '#8d2f25'; g.fillRect(0, h * 0.677, w, h * 0.33);
    for (let x = 40; x < w; x += 128) { g.fillStyle = 'rgba(0,0,0,.2)'; g.fillRect(x, 0, 1.5, h); g.fillStyle = 'rgba(255,255,255,.12)'; g.fillRect(x + 2, 0, 1, h); for (let y = 8; y < h * 0.65; y += 9) { g.fillStyle = 'rgba(255,255,255,.13)'; g.fillRect(x + 6, y, 2, 2); } }
    g.fillStyle = 'rgba(0,0,0,.16)'; g.fillRect(0, h * 0.44, w, 1.5);
    for (let i = 0; i < 34; i++) { const x = 90 + R() * (w - 130); rust(x, h * (0.24 + R() * 0.12), 26 + R() * 70, 2 + R() * 6, 0.2 + R() * 0.4); } for (let i = 0; i < 9; i++) rust(260 + i * 190, h * 0.245, 78, 12, 0.5);
    const m = g.createLinearGradient(0, h * 0.6, 0, h * 0.72); m.addColorStop(0, 'rgba(60,90,50,0)'); m.addColorStop(1, 'rgba(46,70,44,.5)'); g.fillStyle = m; g.fillRect(0, h * 0.6, w, h * 0.12); grime(w, h, 90, 0.16);
  });
  cell('deck', (w, h) => {
    const n = 34, ph = h / n; for (let i = 0; i < n; i++) { let x = -R() * 260; while (x < w) { const L = 180 + R() * 190, v = 0.86 + R() * 0.24; g.fillStyle = `rgb(${(156 * v) | 0},${(128 * v) | 0},${(96 * v) | 0})`; g.fillRect(x, i * ph, L, ph); for (let j = 0; j < 7; j++) { g.fillStyle = `rgba(70,48,28,${0.05 + R() * 0.1})`; g.fillRect(x, i * ph + R() * ph, L, 0.8); } g.fillStyle = '#4b3a2a'; g.fillRect(x, i * ph, 1.6, ph); g.fillStyle = 'rgba(60,50,40,.7)'; g.fillRect(x + 5, i * ph + ph / 2 - 1, 2, 2); x += L; } g.fillStyle = '#40322a'; g.fillRect(0, i * ph, w, 1.5); }
    grime(w, h, 130, 0.3); for (let i = 0; i < 26; i++) { g.fillStyle = `rgba(210,225,228,${R() * 0.1})`; g.beginPath(); g.ellipse(R() * w, h * (0.2 + 0.6 * R()), 20 + R() * 60, 6 + R() * 22, 0, 0, 7); g.fill(); }
  });
  cell('wall', (w, h) => { g.fillStyle = '#f3f2ec'; g.fillRect(0, 0, w, h); for (let x = 0; x < w; x += 64) { g.fillStyle = 'rgba(60,60,60,.16)'; g.fillRect(x, 0, 1.4, h); for (let y = 6; y < h; y += 10) { g.fillStyle = 'rgba(60,60,60,.13)'; g.fillRect(x + 4, y, 2, 2); } } g.fillStyle = 'rgba(30,60,100,.85)'; g.fillRect(0, h * 0.93, w, h * 0.07); for (let i = 0; i < 16; i++) rust(R() * w, R() * h * 0.6, 20 + R() * 80, 2 + R() * 4, 0.16 + R() * 0.28); grime(w, h, 40, 0.12); });
  cell('steel', (w, h) => { g.fillStyle = '#c9ced0'; g.fillRect(0, 0, w, h); for (let i = 0; i < 500; i++) { g.fillStyle = `rgba(${R() > 0.5 ? '255,255,255' : '40,46,50'},.09)`; g.fillRect(0, R() * h, w, 1); } for (let i = 0; i < 14; i++) rust(R() * w, R() * h, 24 + R() * 60, 3 + R() * 9, 0.2 + R() * 0.3); grime(w, h, 24, 0.25); });
  // הרשת: מעוינים. שקוף בין החוטים (alphaTest בחומר הרשת; על התוף מאחוריה יש צבע)
  cell('net', (w, h) => { g.clearRect(0, 0, w, h); g.lineWidth = 7; g.strokeStyle = '#ffffff'; const d = 32; for (let k = -w; k < w * 2; k += d) { g.beginPath(); g.moveTo(k, 0); g.lineTo(k + h, h); g.stroke(); g.beginPath(); g.moveTo(k + h, 0); g.lineTo(k, h); g.stroke(); } });
  cell('name', (w, h) => { g.fillStyle = '#1c5c9c'; g.fillRect(0, 0, w, h); text('אורות הים', w / 2, h / 2 + 4, 118, '#ffffff', w - 30); });
  cell('stern', (w, h) => { g.fillStyle = '#1c5c9c'; g.fillRect(0, 0, w, h); text('אורות הים', w / 2, 52, 84, '#ffffff', w - 30); text('נמל הדייגים', w / 2, 114, 40, '#ffd27a', w - 60, 700); });
  cell('reg', (w, h) => { g.fillStyle = '#1c5c9c'; g.fillRect(0, 0, w, h); text('ד־182', w / 2, h / 2 + 3, 66, '#ffffff', w - 10); });
  cell('radar', (w, h) => { g.fillStyle = '#03140c'; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(80,255,150,.5)'; for (const r of [22, 44, 66]) { g.beginPath(); g.arc(80, 80, r, 0, 7); g.stroke(); } const k = g.createConicGradient ? g.createConicGradient(0.6, 80, 80) : null; if (k) { k.addColorStop(0, 'rgba(90,255,160,.75)'); k.addColorStop(0.18, 'rgba(90,255,160,0)'); k.addColorStop(1, 'rgba(90,255,160,0)'); g.fillStyle = k; g.beginPath(); g.arc(80, 80, 72, 0, 7); g.fill(); } g.fillStyle = '#b8ffd2'; for (const [x, y, r] of [[104, 52, 4], [118, 58, 3], [44, 100, 3], [60, 40, 5]]) { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); } });
  cell('sonar', (w, h) => { const k = g.createLinearGradient(0, 0, 0, h); k.addColorStop(0, '#0f5fa6'); k.addColorStop(1, '#04203f'); g.fillStyle = k; g.fillRect(0, 0, w, h); g.fillStyle = '#ff9b2a'; for (let x = 0; x < w; x++) g.fillRect(x, h * 0.8 + Math.sin(x * 0.05) * 6 + R() * 3, 1, 9); g.fillStyle = '#ffb52e'; for (let i = 0; i < 26; i++) { const x = 30 + R() * 160, y = h * (0.35 + 0.3 * R()); g.fillRect(x, y, 9, 2); g.fillRect(x + 2, y - 2, 5, 2); } });
  cell('gauge', (w, h) => { g.fillStyle = '#262c31'; g.fillRect(0, 0, w, h); for (let i = 0; i < 6; i++) { const x = 24 + i * 42; g.fillStyle = '#f2f0e6'; g.beginPath(); g.arc(x, 34, 17, 0, 7); g.fill(); g.strokeStyle = '#c4342a'; g.lineWidth = 2; g.beginPath(); g.moveTo(x, 34); g.lineTo(x + Math.cos(i * 1.3 + 3.4) * 13, 34 + Math.sin(i * 1.3 + 3.4) * 13); g.stroke(); } for (let i = 0; i < 12; i++) { g.fillStyle = ['#3ecf7a', '#ffb52e', '#e2453a', '#58c6e8'][i % 4]; g.fillRect(14 + i * 20, 72, 11, 9); g.fillStyle = '#8b969c'; g.fillRect(16 + i * 20, 92, 7, 20); } });
  cell('chart', (w, h) => { g.fillStyle = '#e8e2c8'; g.fillRect(0, 0, w, h); g.fillStyle = '#d9c48c'; g.beginPath(); g.moveTo(w, 0); g.lineTo(w * 0.7, 0); g.quadraticCurveTo(w * 0.62, h * 0.4, w * 0.8, h * 0.6); g.quadraticCurveTo(w * 0.7, h, w, h); g.fill(); g.strokeStyle = 'rgba(40,90,140,.6)'; for (let i = 0; i < 5; i++) { g.beginPath(); g.moveTo(w * (0.6 - i * 0.12), 0); g.quadraticCurveTo(w * (0.45 - i * 0.1), h * 0.5, w * (0.62 - i * 0.12), h); g.stroke(); } g.strokeStyle = '#c4342a'; g.setLineDash([6, 4]); g.beginPath(); g.moveTo(w * 0.74, h * 0.6); g.lineTo(w * 0.2, h * 0.32); g.stroke(); });
  cell('crate', (w, h) => { g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(0,0,0,.2)'; for (let i = 0; i < 9; i++) g.fillRect(10 + i * 13, 16, 5, 34); g.fillStyle = 'rgba(0,0,0,.14)'; g.fillRect(0, 8, w, 3); g.fillRect(0, 55, w, 3); });
  cell('hatch', (w, h) => { g.fillStyle = '#e8902e'; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = 3; g.strokeRect(4, 4, w - 8, h - 8); g.beginPath(); g.moveTo(w / 2, 4); g.lineTo(w / 2, h - 4); g.stroke(); grime(w, h, 16, 0.35); });
  cell('rope', (w, h) => { g.fillStyle = '#d8c79a'; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(80,60,30,.5)'; g.lineWidth = 3; for (let x = -h; x < w; x += 10) { g.beginPath(); g.moveTo(x, h); g.lineTo(x + h * 0.4, 0); g.stroke(); } });
  cell('door', (w, h) => { g.fillStyle = '#1f5f9e'; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = 4; g.strokeRect(6, 6, w - 12, h - 12); g.fillStyle = '#c9d4da'; g.beginPath(); g.arc(w / 2, h * 0.28, 24, 0, 7); g.fill(); g.fillStyle = '#24465e'; g.beginPath(); g.arc(w / 2, h * 0.28, 18, 0, 7); g.fill(); g.fillStyle = '#dfe5e8'; g.fillRect(16, h * 0.55, 26, 7); });
  cell('sign', (w, h) => { g.fillStyle = '#155e63'; g.fillRect(0, 0, w, h); g.strokeStyle = '#f3e6c2'; g.lineWidth = 4; g.strokeRect(6, 6, w - 12, h - 12); text('שוק הדגים של הנמל', w / 2, h / 2 + 3, 58, '#fff3d0', w - 40); });
  tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4; tex.generateMipmaps = true; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.name = 'trawl-atlas';
  return tex;
}

// ---------- החומרים ----------
export const NIGHT = { value: 0 }; // כמה הפנסים, החלונות והמסכים דולקים
let mat = null, matNet = null;
function patch(m, key) {
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uTrNight = NIGHT;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aS; varying vec3 vTrS;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvTrS = aS;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vTrS; uniform float uTrNight;')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vTrS.x;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vTrS.y;')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += diffuseColor.rgb * vTrS.z * ( 0.12 + 2.6 * uTrNight );');
  };
  m.customProgramCacheKey = () => key;
  return m;
}
export function shipMat() { return mat || (mat = patch(Object.assign(new THREE.MeshStandardMaterial({ map: atlas(), vertexColors: true }), { name: 'trawl-ship' }), 'trawl-1')); }
export function netMat() { return matNet || (matNet = patch(Object.assign(new THREE.MeshStandardMaterial({ map: atlas(), vertexColors: true, alphaTest: 0.35, side: THREE.DoubleSide }), { name: 'trawl-net' }), 'trawl-1')); }
export function freeMats() { if (mat) mat.dispose(); if (matNet) matNet.dispose(); if (tex) tex.dispose(); mat = matNet = tex = null; }
export function mesh(geo, name, m = shipMat(), shadow = false) { const o = new THREE.Mesh(geo, m); o.name = name; o.castShadow = shadow; o.receiveShadow = true; o.userData.tcShadowSet = true; return o; }
