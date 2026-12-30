// האקווריום הגדול מבחוץ (r8-reef): חזית מול הים, 54 מ' — גל של לוחות קרמיקה מטורקיז לכחול עמוק, קיר זכוכית מואר, שני חלונות מים עגולים,
// חיות ים גדולות על הקיר, גגון גל מעל הכניסה ושלט. הכול בגאומטריה של אריחי העיר ובאטלס השלטים: אפס קריאות ציור נוספות.
// הצירים: shared/aquarium.js (כאן s = ‎-x, o = ‎-d: החוצה), כמו בסוכנות הרכב.
import * as THREE from 'three';
import { col, mixCol } from '../geo.js';
import { K } from '../materials.js';
import { LAMP_SODIUM } from '../lamps.js';
import { AQUA as D, floorY, toWorld } from '../../../shared/aquarium.js';

const PL = [K.PLAIN, 0, 3, 0], GLOW = [K.GLOW, 0, 3, 0], LAMP = [K.LAMP, 0, 3, 0], FONT = '"Rubik","Assistant","Heebo","Arial Hebrew",Arial,sans-serif';
const top0 = (s) => 11.2 + 1.9 * Math.sin(s * 0.155 + 0.9) + 0.7 * Math.sin(s * 0.41); // קו הגג: גל

const signDraw = (g, w, h) => {
  const c = g.createLinearGradient(0, 0, 0, h); c.addColorStop(0, '#0d5f86'); c.addColorStop(1, '#063a57'); g.fillStyle = c; g.fillRect(0, 0, w, h); g.strokeStyle = '#7fe6f0'; g.lineWidth = h * 0.035; g.beginPath(); for (let x = 0; x <= w; x += 8) g.lineTo(x, h * (0.86 + 0.05 * Math.sin(x * 0.035))); g.stroke();
  g.direction = 'rtl'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#ffffff'; let f = h * 0.5; g.font = `900 ${f}px ${FONT}`; const t = 'האקווריום הגדול', m = g.measureText(t).width; if (m > w * 0.9) { f *= (w * 0.9) / m; g.font = `900 ${f}px ${FONT}`; } g.fillText(t, w / 2, h * 0.36); g.fillStyle = '#ffd98a'; g.font = `700 ${h * 0.17}px ${FONT}`; g.fillText('טורבו סיטי · מנהרת זכוכית · פינגווינים', w / 2, h * 0.69);
};
// חלון עגול אל המים: כחול מואר, אלומות אור, אלמוגים ודגים
const portDraw = (g, w, h) => {
  g.clearRect(0, 0, w, h); const r = w / 2; g.save(); g.beginPath(); g.arc(r, r, r * 0.97, 0, 6.3); g.fillStyle = '#e9d3a0'; g.fill(); g.beginPath(); g.arc(r, r, r * 0.87, 0, 6.3); g.clip(); const c = g.createLinearGradient(0, 0, 0, h); c.addColorStop(0, '#8df0ee'); c.addColorStop(0.35, '#2fb0c8'); c.addColorStop(1, '#0b4a72'); g.fillStyle = c; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 5; i++) { g.fillStyle = 'rgba(235,255,255,.16)'; g.beginPath(); g.moveTo(w * (0.1 + i * 0.18), 0); g.lineTo(w * (0.18 + i * 0.18), 0); g.lineTo(w * (0.3 + i * 0.18), h); g.lineTo(w * (0.12 + i * 0.18), h); g.fill(); }
  g.fillStyle = '#e8cf95'; g.beginPath(); g.ellipse(r, h * 0.98, w * 0.6, h * 0.16, 0, 0, 6.3); g.fill(); const T = ['#ff5d73', '#ffb03a', '#c062e6', '#ff8a4a', '#48d0a8']; for (let i = 0; i < 9; i++) { const x = w * (0.14 + i * 0.09), y = h * (0.86 - (i % 3) * 0.02); g.strokeStyle = T[i % 5]; g.lineWidth = w * 0.022; g.lineCap = 'round'; for (let k = -1; k <= 1; k++) { g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + k * w * 0.02, y - h * 0.08, x + k * w * 0.05, y - h * (0.13 + (i % 2) * 0.05)); g.stroke(); } }
  const fish = (x, y, s, a, b) => { g.fillStyle = a; g.beginPath(); g.ellipse(x, y, s, s * 0.46, 0, 0, 6.3); g.fill(); g.beginPath(); g.moveTo(x + s * 0.8, y); g.lineTo(x + s * 1.5, y - s * 0.45); g.lineTo(x + s * 1.5, y + s * 0.45); g.fill(); g.fillStyle = b; g.fillRect(x - s * 0.25, y - s * 0.42, s * 0.22, s * 0.84); g.fillStyle = '#10222b'; g.beginPath(); g.arc(x - s * 0.6, y - s * 0.08, s * 0.09, 0, 6.3); g.fill(); };
  fish(w * 0.36, h * 0.34, w * 0.085, '#ffa62b', '#fff'); fish(w * 0.62, h * 0.47, w * 0.075, '#ffd84d', '#2b6fb3'); fish(w * 0.44, h * 0.6, w * 0.065, '#ff6f61', '#fff'); fish(w * 0.7, h * 0.27, w * 0.05, '#e9f6fb', '#4b8fb5'); g.restore();
};
// צללית גדולה על הלוחות: צב, קרן, כריש ודולפין
const decal = (kind) => (g, w, h) => {
  g.clearRect(0, 0, w, h); g.fillStyle = '#e8fbff'; g.save(); g.translate(w / 2, h / 2); const s = w / 200; g.scale(s, s); const P = (d) => g.fill(new Path2D(d));
  if (kind === 'turtle') { P('M-30 0C-28 -34 20 -40 40 -14C58 -20 78 -14 78 -2C78 10 58 14 42 10C22 36 -26 32 -30 0Z'); P('M20 -28C26 -52 48 -64 66 -62C58 -48 46 -34 34 -22Z'); P('M18 26C22 48 40 60 58 60C52 46 42 34 32 22Z'); P('M-24 -18C-40 -30 -56 -32 -62 -26C-52 -18 -40 -10 -28 -6Z'); P('M-24 16C-40 28 -56 30 -62 24C-52 16 -40 8 -28 4Z'); g.fillStyle = '#1a86a8'; for (const [x, y] of [[-8, -10], [12, -12], [28, -4], [-8, 10], [12, 12], [2, 0]]) { g.beginPath(); g.ellipse(x, y, 7.5, 6, 0, 0, 6.3); g.fill(); } }
  else if (kind === 'ray') { P('M62 0C44 -14 24 -26 4 -58C-6 -40 -20 -18 -36 -4L-96 2L-36 6C-20 20 -6 42 4 60C24 28 44 14 62 0Z'); g.fillStyle = '#1a86a8'; for (const y of [-7, 7]) { g.beginPath(); g.arc(42, y, 3.4, 0, 6.3); g.fill(); } }
  else { P('M88 4C70 -14 36 -22 8 -22L-6 -48C-14 -40 -18 -30 -20 -20C-42 -14 -60 -6 -70 -2L-94 -26C-94 -12 -90 -2 -84 6C-90 14 -92 24 -90 32L-68 12C-50 16 -34 18 -20 18L-24 38C-12 36 0 28 8 18C42 18 74 14 88 4Z'); g.fillStyle = '#1a86a8'; g.beginPath(); g.arc(64, -3, 3.2, 0, 6.3); g.fill(); g.lineWidth = 2.4; g.strokeStyle = '#1a86a8'; for (let i = 0; i < 4; i++) { g.beginPath(); g.moveTo(40 - i * 6, -9); g.lineTo(37 - i * 6, 7); g.stroke(); } }
  g.restore();
};

export function buildAquarium(world, T) {
  const { env, board, bump, mass, pane, upQ, at3, wall } = T, gh = env.H, [cx, cz] = toWorld(0, 0), Y = floorY(gh), F = { g: env.geo(cx, cz, 'walls'), y0: Y, L: D.x1 - D.x0, P: (s, o) => toWorld(-s, -o) }; { const a = F.P(0, 0), b = F.P(1, 0); F.ang = Math.atan2(b[1] - a[1], b[0] - a[0]); }
  const g = F.g, L = D.x1, B = -D.d, p3 = (s, o, y) => at3(F.P(s, o), y), low = Math.min(...[[-L, 0], [L, 0], [-L, B], [L, B]].map(([s, o]) => gh(...F.P(s, o)))) - 0.6;
  const box = (s, o, y, w, dp, h, c, par = PL, opt) => { const p = F.P(s, o); g.box(p[0], y, p[1], w, dp, h, F.ang, col(c), par, opt); }, flat = (s0, s1, o0, o1, y, c, par = PL, dir = 1) => upQ(g, p3(s0, o0, y), p3(s1, o0, y), p3(s1, o1, y), p3(s0, o1, y), typeof c === 'string' ? col(c) : c, par, dir);
  const teal = col('#3fd0cf'), deep = col('#0b4f86'), GH = 4.6, DW = 3; // GH — גובה קיר הזכוכית, DW — חצי רוחב הכניסה

  // ---------- החזית: לוחות בגל, מטורקיז למעלה לכחול עמוק למטה, כל לוח בגוון מעט אחר ----------
  const n = 36, sw = (2 * L) / n, rows = 6;
  wall(g, F.P(-L, 0), F.P(L, 0), low, Y + 0.5, 0, 1, 1, col('#c9bfae'), PL);
  for (let i = 0; i < n; i++) {
    const s0 = -L + i * sw, s1 = s0 + sw, mid = (s0 + s1) / 2, door = Math.abs(mid) < DW + 0.2, y0 = Y + GH, t0 = Y + top0(s0), t1 = Y + top0(s1);
    if (!door) wall(g, F.P(s0, 0.02), F.P(s1, 0.02), Y + 0.5, y0, 0, GH - 0.5, 1, col('#7fb7c9'), [K.CURTAIN, 605 + i * 0.13, GH - 0.5, 14]);
    for (let r = 0; r < rows; r++) { const k0 = r / rows, k1 = (r + 1) / rows, q = Math.sin(i * 12.9898 + r * 78.233) * 43758.5453, v = q - Math.floor(q), c = mixCol(mixCol(deep, teal, (k0 + k1) / 2), [1, 1, 1], v * 0.22), a0 = y0 + (t0 - y0) * k0, a1 = y0 + (t1 - y0) * k0, b0 = y0 + (t0 - y0) * k1, b1 = y0 + (t1 - y0) * k1, o = 0.06; g.quadAuto(p3(s1, o, a1), p3(s0, o, a0), p3(s0, o, b0), p3(s1, o, b1), c, PL); }
    upQ(g, p3(s0, 0.34, t0), p3(s1, 0.34, t1), p3(s1, -0.5, t1), p3(s0, -0.5, t0), col('#f4f8f6'), PL, 1); g.quadAuto(p3(s1, 0.34, t1 - 0.42), p3(s0, 0.34, t0 - 0.42), p3(s0, 0.34, t0), p3(s1, 0.34, t1), col('#f4f8f6'), PL);
    g.quadAuto(p3(s0, -0.5, Y + 9), p3(s1, -0.5, Y + 9), p3(s1, -0.5, t1), p3(s0, -0.5, t0), col('#9fb6bd'), PL); // הגב של הגל, מעל הגג
  }
  pane(F, -L, -DW - 0.3, 0.2, Y + GH - 0.16, Y + GH, '#bff6ff', GLOW); pane(F, DW + 0.3, L, 0.2, Y + GH - 0.16, Y + GH, '#bff6ff', GLOW); bump(F, -L, -DW - 0.3, 0, 0.18, Y + 0.38, Y + 0.56, '#f4f8f6'); bump(F, DW + 0.3, L, 0, 0.18, Y + 0.38, Y + 0.56, '#f4f8f6');
  // הצדדים, הגב והגג
  const W = (s0, o0, s1, o1, c = '#dfe7e6') => { wall(g, F.P(s0, o0), F.P(s1, o1), low, Y + 9.4, low - Y, 9.4, 1, col(c), PL); wall(g, F.P(s0, o0), F.P(s1, o1), Y + 9.0, Y + 9.5, 0, 0.5, 1, col('#0f7f9c'), PL); };
  W(L, 0, L, B); W(L, B, -L, B, '#cfd9d8'); W(-L, B, -L, 0); flat(-L, L, B, 0, Y + 9, '#b9c2c0', [K.ROOF, D.ids.a, 3, 0]);
  for (const e of [-1, 1]) for (let i = 0; i < 4; i++) { const o = -3 - i * 4.4; for (const [a, b, c] of [[0.8, 3.6, '#7fa9b8'], [5, 7.6, '#7fa9b8']]) { const P0 = F.P(e * (L + 0.05), e > 0 ? o : o - 2.6), P1 = F.P(e * (L + 0.05), e > 0 ? o - 2.6 : o); wall(g, P0, P1, Y + a, Y + b, 0, b - a, 1, col(c), [K.PUNCHED, 606 + i, b - a, 0.2]); } }
  mass(F, -20, -8, -15, -6, Y + 9, Y + 11, '#c3cfcd', [K.LOUVER, 0, 3, 0], { cap: '#e8efee' }); for (const s of [4, 10, 16]) { const p = F.P(s, -10); g.cyl(p[0], Y + 9, p[1], 1.7, 1.7, 1.5, 16, col('#6fb4c8'), PL, { topCol: col('#a9dbe6') }); } // מכלי המים שעל הגג
  for (const [s0, s1, id] of [[-9, L, D.ids.a], [-L, -9, D.ids.b]]) { const R = [F.P(s0, 0), F.P(s1, 0), F.P(s1, B), F.P(s0, B)], xs = R.map((p) => p[0]), zs = R.map((p) => p[1]); env.addCollider({ minX: Math.min(...xs), maxX: Math.max(...xs), minZ: Math.min(...zs), maxZ: Math.max(...zs), h: Y + 9.5 - low, id, y0: low, y1: Y + 9.5, exact: true }, R); }

  // ---------- הכניסה: מסגרת, גגון גל ושביל מואר ----------
  for (const e of [-1, 1]) { bump(F, e * (DW + 0.45) - 0.45, e * (DW + 0.45) + 0.45, 0, 0.75, low, Y + GH + 1.5, '#f4f8f6'); pane(F, e * (DW + 0.45) - 0.09, e * (DW + 0.45) + 0.09, 0.77, Y + 0.3, Y + GH + 1.2, '#8ff2ff', GLOW); }
  { const m = 12, cy = (s) => Y + GH + 0.62 + 0.3 * Math.sin(s * 0.62 + 1.4); for (let i = 0; i < m; i++) { const a = -5.4 + (10.8 * i) / m, b = -5.4 + (10.8 * (i + 1)) / m, y0 = cy(a), y1 = cy(b), O = 1.45; upQ(g, p3(a, 0, y0 + 0.2), p3(b, 0, y1 + 0.2), p3(b, O, y1 + 0.2), p3(a, O, y0 + 0.2), col('#19a7b8'), PL, 1); upQ(g, p3(a, 0, y0), p3(b, 0, y1), p3(b, O, y1), p3(a, O, y0), col('#e9fbff'), LAMP, -1); g.quadAuto(p3(b, O, y1), p3(a, O, y0), p3(a, O, y0 + 0.2), p3(b, O, y1 + 0.2), col('#f4f8f6'), PL); } for (const s of [-5.4, 5.4]) { const o = s < 0 ? [0, 1.45] : [1.45, 0]; g.quadAuto(p3(s, o[0], cy(s)), p3(s, o[1], cy(s)), p3(s, o[1], cy(s) + 0.2), p3(s, o[0], cy(s) + 0.2), col('#f4f8f6'), PL); } }
  flat(-DW, DW, 0, 1.6, Y - 0.01, '#bcd6d8', [K.STONE, 0, 3, 9]); if (env.spots) for (const s of [-15, 0, 15]) { const p = F.P(s, 2.4); env.spots.push([p[0], p[1], 13, 0xc9f4ff, 0.6, LAMP_SODIUM, 5]); }
  for (const s of [-4.6, 4.6]) { const p = F.P(s, 1.0), y = gh(...p); g.cyl(p[0], y - 0.2, p[1], 0.42, 0.52, 0.85, 14, col('#f4f8f6'), PL, { topCol: col('#4a3a2a') }); g.cyl(p[0], y + 0.6, p[1], 0.5, 0.1, 0.9, 9, col('#3f8a5a'), PL); }

  // ---------- השלט, חלונות המים וחיות הים ----------
  if (!board) return { Y };
  const sign = (c, w, h, s, o, y, em) => { const p = F.P(s, o), q = F.P(s, o + 1); board.add(c, new THREE.PlaneGeometry(w, h), p[0], y + h / 2, p[1], Math.atan2(q[0] - p[0], q[1] - p[1]), em); };
  bump(F, -6.6, 6.6, 0.1, 0.42, Y + 6.1, Y + 9.3, '#063a57', PL, { back: true }); sign(board.cell(1024, 246, signDraw, 1024), 12.9, 3.05, 0, 0.45, Y + 6.18, [0.16, 0.95]);
  const port = board.cell(512, 512, portDraw, 512); for (const s of [-12.2, 12.2]) { const p = F.P(s, 0.2); void p; sign(port, 4.9, 4.9, s, 0.3, Y + 5.2, [0.22, 0.95]); }
  sign(board.cell(384, 288, decal('turtle'), 384), 6.2, 4.65, -20.6, 0.28, Y + 5.3, [0.05, 0.35]); sign(board.cell(384, 288, decal('ray'), 384), 5.6, 4.2, 20.2, 0.28, Y + 5.6, [0.05, 0.35]);
  return { Y };
}
