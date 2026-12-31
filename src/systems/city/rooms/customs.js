// אולם המכס מבפנים: אולם קבלה עם הנתיב הירוק והאדום, אולם השיקוף עם שער שמכולה עוברת בו כל הזמן, חדר הבקרה, ומחסן הארגזים שלא נאספו.
// המטרות: משמרת בודק שיקוף (6 מכולות: הצללית מול הרשימה), וארגז סגור במחיר קבוע שפותחים ורואים מה בפנים. הכללים והמספרים: customs_data.js. הצירים: docs/v2/rooms_kit.md
import { cityMap } from './kit_signs.js';
import { m } from './kit_mat.js';
import { sheet, sheetStep } from './civic_build.js';
import { signArt } from './entrance_sign.js';
import * as D from './customs_data.js';

const PI = Math.PI, F = '"Rubik","Assistant","Arial Hebrew",Arial,sans-serif';
const NAVY = m('flat', '#123043', { gloss: 0.4 }), NAVYM = m('metal', '#1d4a66', { gloss: 0.4 }), GOLD = m('metal', '#c39e57', { gloss: 0.75 }), WHITE = m('flat', '#eef1f2', { gloss: 0.35 }), STEEL = m('metal', '#c3c9ce', { gloss: 0.6 }), DARK = m('flat', '#23282e'), BLACK = m('flat', '#15171a'), YEL = m('flat', '#f2b705', { gloss: 0.3 }), RED = m('flat', '#c0392b', { gloss: 0.4 }), GREEN = m('flat', '#1f8a4c', { gloss: 0.4 }), WOOD = m('veneer', '#b98a58'), WOOD2 = m('veneer', '#7d5730'), CARD = m('flat', '#c49a62'), HAZ = m('hazard', '#ffffff'), COPPER = m('metal', '#c8743a', { gloss: 0.85 });
const CYAN = m('flat', '#7fe3ff', { glow: 1 }), GO = m('flat', '#38e07b', { glow: 1 }), STOP = m('flat', '#ff5a4a', { glow: 1 });
const txt = (g, s, x, y, px, c = '#fff', al = 'center', w = 800, max = 0) => { g.direction = 'rtl'; g.textAlign = al; g.textBaseline = 'middle'; g.font = `${w} ${px}px ${F}`; if (max) { const t = g.measureText(s).width; if (t > max) g.font = `${w} ${(px * max) / t}px ${F}`; } g.fillStyle = c; g.fillText(s, x, y); };
const dayOf = (R) => (R.ctx.clock && R.ctx.clock.day) || 1;

const GATE = { x: -2, z: -18.4 }, RUN = { a: -18.5, b: 8.5 }, SCREEN = { x: 21, z: -13, y: 1.5, w: 4.8, h: 1.6 }, OPEN = { x: 17, z: -4.7 }, COLORS = ['#b23b2e', '#2f6f9a', '#d07a24'];
const crate = (g, x, y, z, w, h, d, mt = WOOD) => { g.box(x, y, z, w, h, d, mt, { bev: 0.012 }); for (const s of [-1, 1]) { g.box(x + s * (w / 2 - 0.04), y, z - d / 2 - 0.008, 0.08, h, 0.016, WOOD2); g.box(x, y + (s > 0 ? h - 0.08 : 0), z - d / 2 - 0.008, w, 0.08, 0.016, WOOD2); } g.rod([x - w / 2 + 0.06, y + 0.07, z - d / 2 - 0.014], [x + w / 2 - 0.06, y + h - 0.07, z - d / 2 - 0.014], 0.024, WOOD2, 4); };
/** מכולה לאורך x: open — הצד שפונה אלינו פתוח */
function container(g, color, y = 0, open = false) {
  const c = m('metal', color, { gloss: 0.25 }), rb = m('metal', '#' + [1, 3, 5].map((i) => Math.round(parseInt(color.slice(i, i + 2), 16) * 0.74).toString(16).padStart(2, '0')).join(''), { gloss: 0.2 }), L = 5.8, W = 2.4, H = 2.5; g.box(0, y, 0, L, 0.16, W, DARK, { bottom: true }); g.box(0, y + 0.16, W / 2 - 0.04, L - 0.1, H - 0.28, 0.08, c); g.box(0, y + H - 0.12, 0, L, 0.12, W, c, { bottom: true });
  if (!open) g.box(0, y + 0.16, -W / 2 + 0.04, L - 0.1, H - 0.28, 0.08, c); for (const s of [-1, 1]) g.box(s * (L / 2 - 0.05), y + 0.16, 0, 0.1, H - 0.28, W - 0.1, c);
  for (let i = 0; i < 13; i++) { const x = -L / 2 + 0.36 + i * 0.424; for (const s of open ? [1] : [-1, 1]) g.box(x, y + 0.2, s * (W / 2 + 0.012), 0.17, H - 0.38, 0.035, rb); g.box(x, y + H - 0.005, 0, 0.17, 0.03, W - 0.2, c); }
  for (const x of [-L / 2 + 0.07, L / 2 - 0.07]) for (const z of [-W / 2 + 0.07, W / 2 - 0.07]) g.box(x, y, z, 0.17, H + 0.02, 0.17, DARK);
  for (const s of [-1, 1]) g.box(L / 2 + 0.01, y + 1.1, s * 0.5, 0.03, 0.05, 0.7, STEEL, { bottom: true });
}

// ---------- מסך השיקוף ----------
/** התוכן של מכולה כצללית: k — כמה כבר נסרק (0..1), mark — מה לסמן אחרי תשובה */
function scanArt(g, x, y, w, h, box, k, verdict) {
  g.fillStyle = '#f3efe2'; g.fillRect(x, y, w, h); g.save(); g.beginPath(); g.rect(x, y, w * k, h); g.clip();
  const X = x + w * 0.03, Y = y + h * 0.1, W = w * 0.94, H = h * 0.68, floor = Y + H * 0.95;
  g.strokeStyle = 'rgba(8,32,70,.85)'; g.lineWidth = h * 0.02; g.strokeRect(X, Y, W, H); g.lineWidth = h * 0.006; for (let i = 1; i < 30; i++) { g.strokeStyle = 'rgba(38,112,92,.16)'; g.beginPath(); g.moveTo(X + (W * i) / 30, Y); g.lineTo(X + (W * i) / 30, Y + H); g.stroke(); }
  g.fillStyle = 'rgba(8,32,70,.88)'; g.fillRect(X, Y + H, W, h * 0.035); for (const q of [0.12, 0.22, 0.78, 0.88]) { g.beginPath(); g.arc(x + w * q, Y + H + h * 0.1, h * 0.055, 0, 7); g.fill(); g.fillStyle = '#f3efe2'; g.beginPath(); g.arc(x + w * q, Y + H + h * 0.1, h * 0.022, 0, 7); g.fill(); g.fillStyle = 'rgba(8,32,70,.88)'; }
  const order = [0, 1, 2].map((i) => (i + box.no) % 3); // המקום במכולה לא לפי סדר הרשימה
  order.forEach((q, slot) => {
    const it = box.seen[q], cw = W / 3, cx = X + cw * (slot + 0.5);
    if (it) { const cols = it.n <= 1 ? 1 : it.n <= 4 ? 2 : 3, rows = Math.ceil(it.n / cols), s = Math.min((cw * 0.94) / cols, (H * 0.88) / rows, H * 0.72); for (let i = 0; i < it.n; i++) { const r = Math.floor(i / cols), inRow = Math.min(cols, it.n - r * cols); g.save(); g.translate(cx + ((i % cols) - (inRow - 1) / 2) * s, floor - r * s); g.scale(s * 0.98, s * 0.98); D.GOODS[it.kind].draw(g); g.restore(); } }
    if (verdict && box.bad === q) { g.strokeStyle = '#d6281a'; g.lineWidth = h * 0.016; g.setLineDash([h * 0.04, h * 0.025]); g.strokeRect(cx - cw * 0.47, Y + H * 0.04, cw * 0.94, H * 0.92); g.setLineDash([]); if (!it) txt(g, 'ריק', cx, Y + H * 0.5, h * 0.12, '#d6281a'); }
  });
  g.restore(); if (k < 1) { const l = g.createLinearGradient(x + w * k - w * 0.06, 0, x + w * k, 0); l.addColorStop(0, 'rgba(56,224,123,0)'); l.addColorStop(1, 'rgba(56,224,123,.75)'); g.fillStyle = l; g.fillRect(x + w * k - w * 0.06, y, w * 0.06, h); g.fillStyle = 'rgba(18,48,67,.94)'; g.fillRect(x + w * k, y, w * (1 - k), h); }
}
function mainScreen(g, w, h, t, R) {
  g.fillStyle = '#0b1f2c'; g.fillRect(0, 0, w, h); const S = R && R.cu && R.cu.sh, idle = !S || !S.box, day = R ? dayOf(R) : 1;
  const box = idle ? D.makeBox(4000 + Math.floor(t / 7), 1) : S.box, k = idle ? Math.min(1, (t % 7) / 2.5) : S.phase === 'scan' ? Math.min(1, S.t / 2) : 1, L = w * 0.61;
  scanArt(g, w * 0.008, h * 0.15, L, h * 0.68, box, k, !idle && S.phase === 'show');
  g.fillStyle = '#123043'; g.fillRect(0, 0, w, h * 0.13); txt(g, `עמדת השיקוף · מכולה ${box.no}`, w * 0.99, h * 0.07, h * 0.085, '#f3e6c8', 'right'); if (!idle) txt(g, `${S.n} מתוך ${D.PAY.count}`, w * 0.012, h * 0.07, h * 0.085, '#7fe3ff', 'left');
  g.fillStyle = '#f7f1de'; g.fillRect(w * 0.626, h * 0.15, w * 0.366, h * 0.68); txt(g, 'מה כתוב ברשימה', w * 0.81, h * 0.215, h * 0.08, '#8a6a2a'); g.fillStyle = '#c39e57'; g.fillRect(w * 0.64, h * 0.27, w * 0.338, h * 0.01);
  box.list.forEach((q, i) => { const y = h * (0.375 + i * 0.175), bad = !idle && S.phase === 'show' && box.bad === i; if (bad) { g.fillStyle = 'rgba(214,40,26,.16)'; g.fillRect(w * 0.63, y - h * 0.08, w * 0.358, h * 0.16); } g.fillStyle = bad ? '#d6281a' : '#123043'; g.beginPath(); g.arc(w * 0.966, y, h * 0.058, 0, 7); g.fill(); txt(g, String(i + 1), w * 0.966, y + 1, h * 0.08, '#fff'); txt(g, D.rowText(q), w * 0.94, y, h * 0.115, bad ? '#d6281a' : '#1c2a33', 'right', 800, w * 0.3); });
  const msg = idle ? (D.shiftState(R ? R.mem : {}, day) === 'done' ? 'המשמרת של היום נגמרה. תודה!' : 'העמדה פנויה. מי בודק היום?') : S.phase === 'scan' ? 'סורק…' : S.phase === 'ask' ? 'מה שרואים, זה מה שכתוב?' : S.msg;
  g.fillStyle = !idle && S.phase === 'show' ? (S.right ? '#1f8a4c' : '#a3281c') : '#123043'; g.fillRect(0, h * 0.85, w, h * 0.15); txt(g, msg, w * 0.5, h * 0.928, h * 0.095, '#fff', 'center', 800, w * 0.96);
}
const GALLERY = [
  { t: 'פסנתר, ועליו שישה ברווזים', d: 'הנמען: "תזמורת קטנה". שוחרר.', seen: [{ kind: 'piano', n: 1 }, { kind: 'ducks', n: 6 }, { kind: 'chairs', n: 5 }] },
  { t: 'מכולה שלמה של שעונים. כולם צלצלו', d: 'בשעה 12 בדיוק. הבודק ההוא עבר לדואר.', seen: [{ kind: 'clocks', n: 5 }, { kind: 'clocks', n: 5 }, { kind: 'clocks', n: 5 }] },
  { t: 'כתוב "אופניים". היו אבטיחים', d: 'עגולים, מתגלגלים. לא בדיוק טעות.', seen: [{ kind: 'melons', n: 6 }, { kind: 'melons', n: 6 }, { kind: 'melons', n: 5 }] },
];

// ---------- מה יוצא מהארגזים: דגם קטן לכל מציאה (הבסיס ב-y=0) ----------
const ITEM = {
  socks: (g) => { const c = ['#c0392b', '#2f6f9a', '#f2b705', '#1f8a4c', '#7a5aa0']; for (let i = 0; i < 9; i++) { const x = -0.28 + (i % 3) * 0.28, z = -0.16 + Math.floor(i / 3) * 0.16, f = m('fabric', c[(i * 3) % 5]); g.box(x, 0, z, 0.09, 0.2, 0.08, f, { bev: 0.02 }); g.box(x + 0.05, 0, z, 0.17, 0.07, 0.08, f, { bev: 0.02 }); } },
  umbrella: (g) => { ['#123043', '#c0392b', '#1f8a4c'].forEach((c, i) => { const x = -0.25 + i * 0.25; g.cyl(x, 0.12, 0, 0.012, 0.075, 0.55, m('fabric', c), 8); g.cyl(x, 0.67, 0, 0.012, 0.012, 0.2, WOOD2, 6); g.rod([x, 0.87, 0], [x + 0.07, 0.87, 0], 0.014, WOOD2, 5); }); },
  books: (g) => { ['#7a2a18', '#2f6f9a', '#1f8a4c', '#c39e57', '#4a535b'].forEach((c, i) => { g.box((i % 2) * 0.03, i * 0.075, 0, 0.42, 0.07, 0.3, m('leather', c), { bev: 0.008 }); g.box((i % 2) * 0.03 + 0.005, i * 0.075 + 0.01, -0.012, 0.4, 0.05, 0.29, WHITE); }); },
  pots: (g) => { for (const [x, r, h] of [[-0.24, 0.2, 0.26], [0.22, 0.15, 0.2]]) { g.cyl(x, 0, 0, r * 0.94, r, h, COPPER, 18); g.cyl(x, h, 0, r * 1.05, r * 0.9, 0.03, COPPER, 18); g.ball(x, h + 0.05, 0, 0.025, 0.025, 0.025, BLACK, 8, 5); for (const s of [-1, 1]) g.box(x + s * (r + 0.035), h * 0.65, 0, 0.07, 0.03, 0.1, COPPER, { bottom: true }); } },
  toys: (g) => { ['#2f7fd1', '#c0392b', '#f2b705'].forEach((c, i) => { const x = -0.3 + i * 0.3, q = m('flat', c, { gloss: 0.8 }); g.box(x, 0.04, 0, 0.17, 0.08, 0.38, q, { bev: 0.02, bottom: true }); g.box(x, 0.12, 0.03, 0.14, 0.08, 0.18, i ? WHITE : q, { bev: 0.02 }); g.box(x, 0.205, 0.03, 0.03, 0.004, 0.18, WHITE); for (const a of [-1, 1]) for (const b of [-0.11, 0.11]) g.rod([x + a * 0.075, 0.04, b], [x + a * 0.1, 0.04, b], 0.04, BLACK, 8); }); },
  clock: (g) => { g.box(0, 0, 0, 0.36, 0.78, 0.16, WOOD2, { bev: 0.03 }); g.box(0, 0.06, -0.085, 0.24, 0.32, 0.01, BLACK); g.rod([0, 0.36, -0.1], [0.05, 0.14, -0.1], 0.008, GOLD, 5); g.ball(0.05, 0.13, -0.1, 0.04, 0.04, 0.012, GOLD, 10, 6); g.ball(0, 0.57, -0.08, 0.14, 0.14, 0.02, WHITE, 18, 8); g.box(0.0, 0.57, -0.104, 0.014, 0.1, 0.006, BLACK, { bottom: true }); g.box(0.035, 0.565, -0.104, 0.08, 0.014, 0.006, BLACK, { bottom: true }); },
  radio: (g) => { g.box(0, 0, 0, 0.62, 0.4, 0.26, WOOD, { bev: 0.05 }); g.box(-0.13, 0.07, -0.135, 0.28, 0.24, 0.01, m('perf', '#d9c69c')); g.box(0.17, 0.2, -0.135, 0.2, 0.11, 0.01, m('flat', '#ffe2a6', { glow: 0.9 })); for (const x of [0.1, 0.24]) g.rod([x, 0.11, -0.13], [x, 0.11, -0.17], 0.03, BLACK, 10); },
  sewing: (g) => { g.box(0, 0, 0, 0.66, 0.08, 0.28, WOOD2, { bev: 0.01 }); g.box(0.2, 0.08, 0, 0.13, 0.34, 0.14, BLACK, { bev: 0.03 }); g.box(-0.02, 0.36, 0, 0.56, 0.12, 0.14, BLACK, { bev: 0.04, bottom: true }); g.box(-0.24, 0.2, 0, 0.08, 0.17, 0.1, BLACK, { bottom: true }); g.rod([-0.24, 0.09, 0], [-0.24, 0.2, 0], 0.008, STEEL, 5); g.box(-0.02, 0.41, -0.072, 0.34, 0.03, 0.004, GOLD, { bottom: true }); g.rod([0.28, 0.4, 0], [0.32, 0.4, 0], 0.11, GOLD, 14); },
  gramophone: (g) => { g.box(0, 0, 0, 0.44, 0.22, 0.44, WOOD2, { bev: 0.02 }); g.cyl(0, 0.22, 0, 0.18, 0.18, 0.02, BLACK, 20); g.cyl(0, 0.241, 0, 0.05, 0.05, 0.003, RED, 12); g.rod([0.16, 0.22, 0.16], [0.16, 0.46, 0.16], 0.018, GOLD, 6); const p = []; for (let i = 0; i <= 6; i++) { const k = i / 6; p.push([[0.16 - k * 0.24, 0.46 + k * 0.24, 0.16 - k * 0.3], 0.02 + k * k * 0.24]); } for (let i = 0; i < 6; i++) { const [a, r] = p[i], [b, r2] = p[i + 1]; for (let j = 0; j < 14; j++) { const u = (j / 14) * 2 * PI, v = ((j + 1) / 14) * 2 * PI, P = (c, q, a2) => [c[0] + Math.cos(a2) * q * 0.75, c[1] + Math.sin(a2) * q, c[2] - Math.cos(a2) * q * 0.6]; const A = P(a, r, u), B = P(a, r, v), C = P(b, r2, v), E = P(b, r2, u), n = [Math.cos(u) * 0.7, Math.sin(u), -Math.cos(u) * 0.6], uv = [[0, 0], [1, 0], [1, 1], [0, 1]]; g.quad(A, B, C, E, n, GOLD, uv); g.quad(E, C, B, A, [-n[0], -n[1], -n[2]], GOLD, uv, 0.8); } } },
  violin: (g) => { g.box(0, 0, 0.12, 0.9, 0.09, 0.34, m('leather', '#3a2418'), { bev: 0.03 }); g.box(0, 0.09, 0.12, 0.84, 0.005, 0.28, m('fabric', '#8a1f2b')); const v = m('veneer', '#b0561f', { gloss: 0.9 }); g.cyl(-0.2, 0.1, 0.12, 0.12, 0.12, 0.05, v, 18); g.cyl(-0.03, 0.1, 0.12, 0.095, 0.095, 0.05, v, 18); g.box(-0.12, 0.1, 0.12, 0.2, 0.049, 0.13, v); g.box(0.2, 0.13, 0.12, 0.36, 0.025, 0.035, BLACK, { bottom: true }); g.ball(0.4, 0.14, 0.12, 0.035, 0.03, 0.03, v, 8, 6); g.rod([-0.35, 0.115, 0.25], [0.38, 0.115, 0.25], 0.008, WOOD, 5); g.box(-0.14, 0.151, 0.12, 0.012, 0.025, 0.07, WOOD); },
};

// ---------- החדרים ----------
function furnishReception(K, place) {
  const G = K.G;
  // דלפק הקבלה מול הכניסה, ומאחוריו החלון אל שער השיקוף
  K.counter([2.7, -6.7, PI], { w: 7.4, n: 3, color: '#1d4a66', body: '#dfe5e6', top: '#e9dcc0', glow: '#ffdf9a', tex: 'veneer' });
  K.sign({ x: 2.7, z: -8.87, y: 3.2, w: 6.2, h: 1.35, yaw: PI, px: 960, key: 'customs-logo', draw: signArt({ logo: place.logo, text: 'אולם המכס', sub: 'רואים הכול. שומרים בסוד', bg: '#123043', fg: '#f3e6c8', fg2: '#e5cc99', ac: '#c39e57' }) });
  ['שטרי מטען', 'אישורים', 'ארגזים אבודים'].forEach((s, i) => K.sign({ text: s, x: 5.17 - i * 2.47, z: -6.3, y: 0.42, w: 1.7, h: 0.32, yaw: PI, bg: '#123043', fg: '#f3e6c8' }));
  K.rope([[0.4, -4.9], [0.4, -3.4], [5.0, -3.4], [5.0, -4.9]], { color: '#123043' });
  K.rug(0, -1.7, 3.2, 2.0, { tex: 'carpet', color: '#1d4a66' });
  // ===== הנתיב הירוק והנתיב האדום =====
  for (const [x, c, l, s, id] of [[-11.9, GREEN, GO, 'אין מה להצהיר', 'g'], [-8.5, RED, STOP, 'יש מה להצהיר', 'r']]) {
    K.put([x, -3.4, 0], 0, 0, 0, (g) => { for (const q of [-1, 1]) g.box(q * 1.3, 0, 0, 0.26, 2.75, 0.4, c, { bev: 0.03 }); g.box(0, 2.6, 0, 2.86, 0.72, 0.42, c, { bev: 0.03, bottom: true }); for (const q of [-1, 1]) g.box(q * 1.16, 0.2, 0, 0.02, 2.3, 0.1, l); });
    for (const q of [-1, 1]) K.solid(x + q * 1.3, -3.4, 0.28, 0.42, 0, 1.2);
    K.sign({ text: s, x, z: -3.17, y: 2.68, w: 2.6, h: 0.56, yaw: PI, bg: id === 'g' ? '#1f8a4c' : '#c0392b' });
    G.at(0, 0, 0, 0); G.flat(x - 1.1, -7.0, x + 1.1, -1.2, 0.012, m('vinyl', id === 'g' ? '#7fc79b' : '#e09a90'), true); for (let z = -6.2; z < -1.4; z += 1.4) for (const q of [-1, 1]) G.quad([x, 0.02, z - 0.45], [x + q * 0.5, 0.02, z + 0.1], [x + q * 0.5, 0.02, z + 0.32], [x, 0.02, z - 0.23], [0, 1, 0], WHITE, [[0, 0], [1, 0], [1, 1], [0, 1]]);
  }
  K.put([-10.2, -4.6, 0], 0.12, 4.2, 1.1, (g) => { g.box(0, 0, 0, 0.1, 0.12, 4.2, DARK); g.rod([0, 1.05, -2.05], [0, 1.05, 2.05], 0.03, STEEL, 6); for (const z of [-2.05, 0, 2.05]) g.rod([0, 0.1, z], [0, 1.05, z], 0.025, STEEL, 6); }); K.glass(-10.2, 0.14, -4.6, 4.0, 0.85, PI / 2);
  // מכונת שיקוף קטנה לתיקים, בסוף הנתיב האדום, ומסך
  K.put([-10.8, -8.0, PI], 4.6, 0.95, 1.5, (g) => { g.box(0, 0.15, 0, 4.6, 0.5, 0.8, NAVYM); g.box(0, 0.65, 0, 4.6, 0.06, 0.7, BLACK); for (const s of [-1, 1]) g.box(0, 0.65, s * 0.38, 4.6, 0.12, 0.05, STEEL); g.box(0, 0.6, 0, 1.5, 0.95, 0.95, WHITE, { bev: 0.06 }); for (const s of [-1, 1]) g.box(s * 0.755, 0.72, 0, 0.012, 0.5, 0.62, BLACK); g.box(0, 1.3, -0.48, 1.2, 0.1, 0.012, m('flat', '#1d4a66')); g.cyl(0.55, 1.55, 0.2, 0.05, 0.05, 0.12, GO, 8); });
  K.prop('tray', [-9.0, -8.0, 0], (g) => { g.box(0, 0, 0, 0.55, 0.05, 0.42, m('flat', '#9fb3bf'), { bottom: true }); for (const s of [-1, 1]) { g.box(s * 0.26, 0.03, 0, 0.03, 0.09, 0.42, m('flat', '#9fb3bf')); g.box(0, 0.03, s * 0.2, 0.5, 0.09, 0.03, m('flat', '#9fb3bf')); } g.box(-0.08, 0.05, 0, 0.2, 0.06, 0.14, m('leather', '#7a4a26')); g.box(0.14, 0.05, 0.05, 0.08, 0.02, 0.16, BLACK); }, { y: 0.72 });
  K.put([-13.3, -6.6, PI / 2], 0.3, 0.3, 1.4, (g) => { g.box(0, 0, 0, 0.1, 1.2, 0.1, DARK); g.box(0, 0, 0, 0.4, 0.04, 0.4, DARK); }); K.tv([-13.24, -6.6, PI / 2], { w: 1.0, h: 0.62, y: 1.2, id: 'bagTv', fps: 4, draw: (g, w, h, t, R) => { g.fillStyle = '#f3efe2'; g.fillRect(0, 0, w, h); const b = R && R.cu && R.cu.bag; if (!b || b < 0) { txt(g, 'לשים כאן את הכיסים', w / 2, h * 0.5, h * 0.12, '#123043'); return; } g.fillStyle = 'rgba(176,92,24,.6)'; g.fillRect(w * 0.18, h * 0.4, w * 0.24, h * 0.24); g.fillStyle = 'rgba(8,32,70,.9)'; g.fillRect(w * 0.5, h * 0.36, w * 0.11, h * 0.32); g.strokeStyle = 'rgba(8,32,70,.9)'; g.lineWidth = h * 0.03; g.beginPath(); g.arc(w * 0.72, h * 0.42, h * 0.07, 0, 7); g.moveTo(w * 0.72, h * 0.49); g.lineTo(w * 0.72, h * 0.72); g.lineTo(w * 0.76, h * 0.72); g.stroke(); g.fillStyle = 'rgba(214,142,60,.7)'; g.beginPath(); g.arc(w * 0.84, h * 0.55, h * 0.1, 0, 7); g.fill(); txt(g, 'ארנק · טלפון · מפתח · סוכרייה', w / 2, h * 0.87, h * 0.1, '#123043'); } });
  // ספסלים, עציצים, לוח ותמונות
  for (const z of [-1.2]) K.bench([4.6, z, 0], { n: 4, color: '#1d4a66' }); K.bench([-4.6, -0.7, 0], { n: 3, color: '#1d4a66' }); K.plant([8.3, -0.8, 0], { s: 1.3 }); K.plant([-6.4, -0.8, 0], { s: 1.2 }); K.plant([-2.0, -8.3, 0], { s: 1.1 }); K.cooler([8.6, -7.6, -PI / 2]);
  K.sign({ text: 'ארגזים שלא נאספו →', x: 8.87, z: -4.5, y: 3.25, w: 3.0, h: 0.5, yaw: -PI / 2, bg: '#c39e57', fg: '#123043' });
  K.sign({ x: -13.87, z: -3.2, y: 1.2, w: 2.6, h: 1.6, yaw: PI / 2, key: 'cu-rules', px: 420, draw: (g, w, h) => { g.fillStyle = '#f7f1de'; g.fillRect(0, 0, w, h); g.fillStyle = '#123043'; g.fillRect(0, 0, w, h * 0.2); txt(g, 'מה מצהירים?', w / 2, h * 0.105, h * 0.125, '#f3e6c8'); ['שטיח שלא נכנס מתחת למיטה', 'יותר משלושה שעוני קיר', 'פסנתר (גם קטן)', 'ברווזי גומי: עד מאה פטור'].forEach((s, i) => txt(g, '• ' + s, w * 0.94, h * (0.32 + i * 0.165), h * 0.092, '#1c2a33', 'right', 700, w * 0.88)); } });
  K.clock(K.wall('s', 4.4, 0.03), { y: 3.0 });
  K.sign({ text: 'אולם השיקוף', x: -4, z: -8.87, y: 3.62, w: 2.8, h: 0.5, yaw: PI, bg: '#1d4a66', fg: '#f3e6c8' });
  // עגלת מזוודות ומשקל ליד הנתיב הירוק, ושולחן טפסים באמצע האולם
  K.put([-6.7, -2.4, 0.5], 1.5, 0.8, 1.3, (g) => { g.box(0, 0.16, 0, 1.4, 0.08, 0.75, STEEL, { bottom: true }); for (const a of [-1, 1]) for (const b of [-1, 1]) g.cyl(a * 0.55, 0, b * 0.28, 0.08, 0.08, 0.16, BLACK, 8); g.box(-0.3, 0.24, 0, 0.6, 0.42, 0.6, m('leather', '#7a4a26'), { bev: 0.04 }); g.box(0.36, 0.24, 0, 0.5, 0.62, 0.55, RED, { bev: 0.05 }); g.box(-0.3, 0.66, 0, 0.5, 0.26, 0.45, m('fabric', '#2f6f9a'), { bev: 0.04 }); for (const s of [-1, 1]) g.rod([0.68, 0.2, s * 0.32], [0.72, 1.1, s * 0.32], 0.022, STEEL, 6); g.rod([0.72, 1.1, -0.32], [0.72, 1.1, 0.32], 0.025, DARK, 6); });
  K.put([-2.2, -4.0, 0], 1.7, 0.75, 1.1, (g) => { g.box(0, 0, 0, 0.5, 0.95, 0.4, NAVYM); g.box(0, 0.95, 0, 1.7, 0.06, 0.75, m('veneer', '#e9dcc0'), { bottom: true, bev: 0.01 }); for (let i = 0; i < 4; i++) g.box(-0.6 + i * 0.4, 1.01, (i % 2) * 0.12 - 0.05, 0.24, 0.012 + i * 0.01, 0.32, [WHITE, m('paper', '#f6e6a8'), WHITE, m('paper', '#bcd9ea')][i]); });
}
function furnishXray(K) {
  const G = K.G; G.at(0, 0, 0, 0);
  // המסילה, ושני בתי המנהרה שמהם יוצאת ונכנסת המכולה
  for (const s of [-1, 1]) { G.box(-5, 0, GATE.z + s * 0.72, 34, 0.09, 0.12, STEEL); G.flat(-22, GATE.z + s * 1.75 - 0.09, 12, GATE.z + s * 1.75 + 0.09, 0.014, HAZ, true); } for (let x = -21.5; x < 12; x += 1.1) G.box(x, 0, GATE.z, 0.24, 0.05, 2.2, WOOD2);
  for (const [x, o, s] of [[-18.5, 1, 'מהנמל'], [8.5, -1, 'אל העיר']]) {
    K.put([x, GATE.z, 0], 0, 0, 0, (g) => { for (const q of [-1, 1]) g.box(0, 0, q * 1.75, 6.9, 3.7, 0.16, NAVYM); g.box(0, 3.7, 0, 6.9, 0.16, 3.66, NAVYM, { bottom: true }); g.box(o * 3.36, 3.05, 0, 0.12, 0.65, 3.4, YEL, { bottom: true }); for (let i = 0; i < 13; i++) g.box(o * (3.32 + (i % 2) * 0.03), 0.35, -1.56 + i * 0.26, 0.02, 2.75, 0.23, m('flat', '#c39e57', { gloss: 0.5 }), { bottom: true }); });
    for (const q of [-1, 1]) K.solid(x, GATE.z + q * 1.75, 6.9, 0.2, 0, 3.7); K.solid(x, GATE.z, 6.9, 3.5, 0, 3.7, { noShadow: true });
    K.sign({ text: s, x: x, z: GATE.z + 1.84, y: 2.1, w: 3.2, h: 0.8, yaw: PI, bg: '#1d4a66', fg: '#f3e6c8' });
  }
  // ===== שער השיקוף =====
  K.put([GATE.x, GATE.z, 0], 0, 0, 0, (g) => { for (const q of [-1, 1]) { g.box(0, 0, q * 2.55, 1.9, 5.1, 1.2, WHITE, { bev: 0.08 }); g.box(0, 0, q * 2.55, 2.0, 0.5, 1.3, NAVY); g.box(0, 0.6, q * 1.945, 0.3, 3.6, 0.02, CYAN); for (const s of [-1, 1]) g.box(s * 0.7, 0.6, q * 1.945, 0.08, 3.6, 0.02, NAVY); } g.box(0, 5.1, 0, 1.9, 1.15, 6.3, WHITE, { bev: 0.08, bottom: true }); g.box(0, 5.09, 0, 0.3, 0.02, 3.4, CYAN, { bottom: true }); for (const s of [-1, 1]) for (const q of [-1, 1]) g.cyl(s * 0.6, 6.25, q * 2.5, 0.13, 0.1, 0.24, YEL, 10); });
  for (const q of [-1, 1]) K.solid(GATE.x, GATE.z + q * 2.55, 2.0, 1.3, 0, 5);
  K.sign({ x: GATE.x, z: GATE.z + 3.18, y: 5.2, w: 1.8, h: 0.92, yaw: PI, key: 'cu-gate', px: 300, draw: (g, w, h) => { g.fillStyle = '#f2b705'; g.fillRect(0, 0, w, h); g.fillStyle = '#15171a'; for (let i = 0; i < 3; i++) { const a = -PI / 2 + PI / 6 + (i * 2 * PI) / 3; g.beginPath(); g.moveTo(w * 0.24, h * 0.5); g.arc(w * 0.24, h * 0.5, h * 0.36, a, a + PI / 3); g.fill(); } g.fillStyle = '#f2b705'; g.beginPath(); g.arc(w * 0.24, h * 0.5, h * 0.12, 0, 7); g.fill(); g.fillStyle = '#15171a'; g.beginPath(); g.arc(w * 0.24, h * 0.5, h * 0.07, 0, 7); g.fill(); txt(g, 'שיקוף', w * 0.7, h * 0.52, h * 0.44, '#15171a'); } });
  COLORS.forEach((c, i) => K.prop('box' + i, [RUN.a, GATE.z, 0], (g) => { g.box(0, 0.2, 0, 5.4, 0.22, 1.9, YEL, { bottom: true }); for (const x of [-2, -1.3, 1.3, 2]) for (const q of [-1, 1]) g.rod([x, 0.24, q * 0.62], [x, 0.24, q * 0.82], 0.15, DARK, 10); container(g, c, 0.42); }));
  K.prop('beam', [GATE.x, GATE.z, 0], (g) => { for (let i = 0; i < 9; i++) { g.box(0, 0.55 + i * 0.5, -1.28, 0.05, 0.03, 0.03, CYAN, { bottom: true }); } for (const q of [-1.24, 1.24]) g.box(0, 0.3, q, 0.06, 2.75, 0.012, CYAN); g.box(0, 2.98, 0, 0.06, 0.02, 2.4, CYAN); });
  // מעקה עם רמזור לפני המסילה
  for (const [a, b] of [[-14.95, -3.05], [-0.95, 4.95]]) { K.put([(a + b) / 2, -15.9, 0], b - a, 0.12, 1.0, (g) => { const L = b - a; for (const y of [0.5, 0.95]) g.rod([-L / 2, y, 0], [L / 2, y, 0], 0.03, YEL, 6); for (let x = -L / 2; x <= L / 2 + 0.01; x += L / Math.round(L / 1.8)) g.rod([x, 0, 0], [x, 0.95, 0], 0.03, YEL, 6); }); }
  // בדיקה ידנית: מכולה פתוחה עם שטיחים ואופניים
  K.put([-17.4, -11.2, PI], 5.9, 2.5, 2.6, (g) => { container(g, '#4f8a63', 0, true); const cs = ['#b8453a', '#2f6f9a', '#d8b13c', '#7a5aa0', '#e4e0d4']; for (let i = 0; i < 12; i++) { const j = Math.floor(i / 4), z = -0.75 + (i % 4) * 0.42 + (j % 2) * 0.2, y = 0.36 + j * 0.36; g.rod([-2.6, y, z], [-0.2, y, z], 0.18, m('fabric', cs[(i * 3) % 5]), 9); } for (let i = 0; i < 3; i++) crate(g, 1.1 + (i % 2) * 0.95, 0.17 + (i > 1 ? 0.72 : 0), 0.1, 0.9, 0.7, 0.9, i % 2 ? CARD : WOOD); });
  K.sign({ text: 'בדיקה ידנית', x: -17.4, z: -9.13, y: 3.2, w: 3.4, h: 0.6, yaw: 0, bg: '#123043', fg: '#f3e6c8' });
  K.put([-12.4, -11.0, PI / 2], 1.8, 0.8, 0.95, (g) => { g.box(0, 0.86, 0, 1.8, 0.06, 0.8, STEEL, { bottom: true }); for (const a of [-1, 1]) for (const b of [-1, 1]) g.box(a * 0.82, 0, b * 0.33, 0.07, 0.86, 0.07, DARK); g.box(-0.5, 0.92, 0, 0.4, 0.05, 0.3, WHITE); g.box(0.3, 0.92, 0.05, 0.35, 0.16, 0.25, m('leather', '#7a4a26'), { bev: 0.02 }); g.cyl(0.65, 0.92, -0.2, 0.09, 0.09, 0.02, STEEL, 14); });
  // עמוד ההזמנה: לקרוא למכולה הבאה
  K.put([0.2, -14.6, PI], 0.5, 0.45, 1.2, (g) => { g.box(0, 0, 0, 0.16, 0.95, 0.16, NAVY); g.box(0, 0, 0, 0.45, 0.04, 0.4, DARK); g.box(0, 0.93, 0, 0.5, 0.28, 0.3, NAVY, { bev: 0.03 }); g.cyl(0, 1.21, 0, 0.1, 0.1, 0.07, GO, 14); });
  // ארגזים וקרונית ליד הקיר
  K.put([8.2, -10.0, PI], 4.6, 1.2, 2.1, (g) => { for (let i = 0; i < 4; i++) crate(g, -1.7 + i * 1.12, 0, 0, 1.0, 0.85, 0.95, i % 2 ? CARD : WOOD); for (let i = 0; i < 2; i++) crate(g, -1.1 + i * 1.15, 0.85, 0, 0.95, 0.8, 0.9, i ? WOOD : CARD); crate(g, 1.5, 0.85, 0, 0.6, 0.5, 0.6); });
  K.sign({ x: 0, z: -21.87, y: 5.9, w: 15, h: 1.3, yaw: PI, key: 'cu-line', px: 1000, draw: (g, w, h) => { g.fillStyle = '#123043'; g.fillRect(0, 0, w, h); g.fillStyle = '#c39e57'; g.fillRect(0, h * 0.9, w, h * 0.1); txt(g, 'שער השיקוף · מכולה נכנסת סגורה ויוצאת סגורה', w / 2, h * 0.47, h * 0.5, '#f3e6c8', 'center', 800, w * 0.95); } });
}
function furnishControl(K) {
  K.tv([SCREEN.x - 0.12, SCREEN.z, -PI / 2], { w: SCREEN.w, h: SCREEN.h, y: SCREEN.y, id: 'scan', px: 1280, fps: 8, draw: mainScreen });
  K.desk([19.2, -13, PI / 2], { w: 3.2, color: '#3d4654', body: '#1d3a4e', chair: null, pc: false, papers: true });
  K.desk([15.6, -15.9, 0], { w: 1.8, color: '#3d4654', body: '#1d3a4e', chair: '#1d4a66' });
  K.shelf(K.wall('n', 7.4, 0.25), { kind: 'rack', w: 1.6, h: 2.1 }); K.shelf(K.wall('s', 1.4, 0.2), { kind: 'files', w: 1.8, h: 1.35 }); K.plant([12.8, -16.4, 0], { s: 1.0 });
  GALLERY.forEach((q, i) => K.sign({ x: 13.2 + i * 1.55 + 0.9, z: -16.87, y: 1.5, w: 1.4, h: 0.8, yaw: PI, px: 260, key: 'cu-gal' + i, draw: (g, w, h) => scanArt(g, 0, 0, w, h, { no: 3, seen: q.seen, bad: -1 }, 1) }));
  // הקיר הדרומי: מפת העיר החיה עם הנמל מסומן, ופינת קפה
  K.tv(K.wall('s', 5.0, 0.05), { w: 3.0, h: 1.7, y: 1.2, id: 'cuMap', fps: 1, draw: cityMap({ title: 'מכולות בדרך לעיר', marks: () => [{ x: 1430, z: 2829, color: '#ffb24a', r: 9, label: 'המכס', blink: true }, { x: 1250, z: 2800, color: '#7fe0ff', r: 6, label: 'הרציף' }] }) });
  K.sofa(K.wall('s', 5.0, 0.5), { w: 2.1, color: '#c39e57' }); K.rug(16.9, -11.0, 2.9, 1.7, { color: '#b98d44' }); K.table([17.0, -11.0, 0], { w: 0.8, round: true, h: 0.42, color: '#e8dfcd', chairs: 0 });
  K.sign({ text: 'התפיסות המוזרות של השנה', x: 15.65, z: -16.87, y: 2.45, w: 4.2, h: 0.36, yaw: PI, bg: '#c39e57', fg: '#123043' });
  K.put([12.9, -13.4, PI / 2], 1.6, 0.6, 1.0, (g) => { g.box(0, 0, 0, 1.6, 0.85, 0.6, m('veneer', '#1d3a4e'), { bev: 0.02 }); g.box(0, 0.85, 0, 1.6, 0.05, 0.6, DARK); g.rod([0.4, 0.9, 0], [0.4, 1.15, -0.1], 0.012, STEEL, 5); g.ball(0.4, 1.17, -0.11, 0.04, 0.05, 0.04, BLACK, 8, 6); for (let i = 0; i < 6; i++) g.cyl(-0.55 + i * 0.13, 0.9, 0, 0.035, 0.035, 0.03, [GO, CYAN, STOP][i % 3], 8); });
}
function furnishStore(K) {
  const rack = (p, len) => K.put(p, len, 1.0, 4.2, (g) => { const up = m('metal', '#1d4a66'), bm = m('metal', '#c39e57'), n = Math.round(len / 2.1); for (let i = 0; i <= n; i++) for (const z of [-0.45, 0.45]) g.box(-len / 2 + (len * i) / n, 0, z, 0.08, 4.2, 0.08, up); for (const y of [0.1, 1.45, 2.8]) { for (const z of [-0.45, 0.45]) g.box(0, y, z, len, 0.1, 0.06, bm, { bottom: true }); g.box(0, y + 0.06, 0, len, 0.04, 0.86, WOOD2, { bottom: true }); for (let i = 0; i < n * 2; i++) { const k = i * 7 + Math.round(y * 5), x = -len / 2 + (len * (i + 0.5)) / (n * 2), q = 0.55 + (k % 4) * 0.13; if (k % 9 === 0) continue; crate(g, x, y + 0.1, 0, Math.min(0.94, (len / (n * 2)) * 0.9), q, 0.8, k % 3 === 1 ? CARD : k % 5 === 2 ? m('veneer', '#8f6a45') : WOOD); if (k % 3 === 0) g.box(x, y + 0.28, -0.42, 0.24, 0.16, 0.008, WHITE); } } });
  rack([16.6, -8.3, PI], 5.2); rack([24.3, -4.4, -PI / 2], 8.2); rack([16.4, -0.75, 0], 8.4);
  // שולחן הפתיחה עם מנורה מעל, והארגז של השחקן
  K.put([OPEN.x, OPEN.z, 0], 2.0, 1.2, 0.72, (g) => { g.box(0, 0.62, 0, 2.0, 0.1, 1.2, WOOD2, { bottom: true, bev: 0.01 }); for (const a of [-1, 1]) for (const b of [-1, 1]) g.box(a * 0.88, 0, b * 0.48, 0.12, 0.62, 0.12, WOOD2); g.rod([-0.82, 0.74, -0.3], [-0.5, 0.74, -0.42], 0.018, RED, 6); });
  K.prop('crate', [OPEN.x, OPEN.z, PI], (g) => { const w = 1.05, h = 0.6, d = 0.75; g.box(0, 0, 0, w, 0.05, d, WOOD); for (const s of [-1, 1]) { g.box(s * (w / 2 - 0.02), 0, 0, 0.04, h, d, WOOD); g.box(0, 0, s * (d / 2 - 0.02), w, h, 0.04, WOOD); for (const q of [-1, 1]) g.box(q * (w / 2 - 0.05), 0, s * (d / 2 + 0.008), 0.1, h, 0.016, WOOD2); } g.flat(-w / 2 + 0.05, -d / 2 + 0.05, w / 2 - 0.05, d / 2 - 0.05, 0.3, m('fabric', '#d8c07a'), true); g.box(0.15, 0.2, -d / 2 - 0.02, 0.36, 0.22, 0.008, WHITE); }, { y: 0.72 });
  K.prop('lid', [OPEN.x, OPEN.z, PI], (g) => { g.box(0, 0, 0, 1.09, 0.045, 0.79, WOOD, { bottom: true }); for (const s of [-1, 0, 1]) g.box(s * 0.42, 0.045, 0, 0.09, 0.02, 0.79, WOOD2); }, { y: 1.32 });
  for (const id in ITEM) K.prop('it_' + id, [OPEN.x, OPEN.z, PI], ITEM[id], { y: 1.02 });
  // שלושת הארגזים של היום
  for (let i = 0; i < 3; i++) K.prop('today' + i, [9.75, -8.36 + i * 1.02, PI / 2], (g) => { crate(g, 0, 0, 0, 0.98, 0.64, 0.8, i === 1 ? CARD : WOOD); g.box(0, 0.22, -0.42, 0.3, 0.2, 0.008, WHITE); }, { solid: [1.0, 0.85, 0.66] });
  K.sign({ text: `ארגז סגור · ₪${D.CRATE.price}`, x: 9.13, z: -7.3, y: 2.0, w: 2.6, h: 0.55, yaw: PI / 2, bg: '#c39e57', fg: '#123043' }); K.sign({ text: 'מה שבפנים — שלך', x: 9.13, z: -7.3, y: 1.55, w: 2.6, h: 0.36, yaw: PI / 2, bg: '#123043', fg: '#f3e6c8' });
  K.tv([21.2, -8.86, PI], { w: 2.9, h: 1.65, y: 1.25, id: 'finds', fps: 0.5, draw: (g, w, h, t, R) => { g.fillStyle = '#123043'; g.fillRect(0, 0, w, h); txt(g, 'מה כבר מצאת בארגזים', w / 2, h * 0.1, h * 0.095, '#f3e6c8'); const f = (R && R.mem.found) || {}; D.FINDS.forEach((q, i) => { const x = w * (0.98 - Math.floor(i / 5) * 0.49), y = h * (0.26 + (i % 5) * 0.145), on = f[q[0]]; g.fillStyle = on ? '#1d5a78' : '#0d2432'; g.fillRect(x - w * 0.47, y - h * 0.062, w * 0.47, h * 0.124); txt(g, on ? q[1] : '? ? ?', x - w * 0.015, y, h * 0.062, on ? '#fff' : '#5d7a8a', 'right', 700, w * 0.33); if (on) txt(g, `₪${q[2]}`, x - w * 0.455, y, h * 0.066, '#ffd27a', 'left'); }); } });
  K.put([20.6, -5.2, -PI / 2], 1.4, 0.7, 0.95, (g) => { g.box(0, 0.5, 0, 1.4, 0.07, 0.7, GREEN, { bottom: true }); for (const s of [-1, 1]) { g.rod([s * 0.5, 0.22, -0.3], [s * 0.5, 0.22, 0.3], 0.2, BLACK, 12); g.rod([s * 0.68, 0.55, 0.3], [s * 0.68, 0.95, 0.7], 0.022, STEEL, 5); } g.box(-0.3, 0.57, 0, 0.45, 0.3, 0.4, CARD, { bev: 0.02 }); g.cyl(0.3, 0.57, 0, 0.12, 0.15, 0.3, COPPER, 12); });
}

export default (place) => ({
  id: place.id, style: 'lobby',
  storeys: [{ id: 'g', y: 0, h: 4.8, rooms: [
    { id: 'reception', name: 'אולם הקבלה', r: [-14, -9, 9, 0], h: 4.9, floor: m('terrazzo', '#c9c6ba'), wall: m('plaster', '#e9e6da'), dado: m('veneer', '#2a5a78'), dadoH: 1.05, rail: m('metal', '#c39e57'), base: m('flat', '#123043'), ceil: m('panel', '#f8f8f3'), light: 1.25, lamps: [-11.9, -8.5, -4, 0, 4, 7.4].flatMap((x) => [-6.6, -2.2].map((z) => ({ x, z, w: 1.5, d: 0.35, y: 4.8, power: 1.5, range: 5.5 }))), glass: [{ side: 'n', a: 12.4, b: 21, y0: 0.95, y1: 3.0 }, { side: 'n', a: 1.0, b: 7.4, y0: 1.75, y1: 3.6 }], windows: [{ side: 's', a: 1.2, b: 6.2, y0: 0.9, y1: 3.4 }, { side: 's', a: 11.6, b: 15.4, y0: 1.6, y1: 3.4 }] },
    { id: 'xray', name: 'אולם השיקוף', r: [-22, -22, 12, -9], h: 8.4, light: 1.25, floor: m('epoxy', '#bcc3c4', { gloss: 0.5 }), wall: m('panel', '#e3eaec'), dado: m('concrete', '#6f94a8'), dadoH: 1.5, rail: m('hazard', '#ffffff'), base: null, ceil: m('metal', '#77848b'), lamps: [-18, -11, -4, 3, 9].flatMap((x) => [-18.4, -12.2].map((z) => ({ x, z, w: 0.9, d: 0.9, y: 7.6, round: true, power: 2.3, range: 7.5 }))), windows: [{ side: 'n', n: 7, w: 2.8, y0: 5.4, y1: 7.2 }].map((q) => ({ ...q, y0: 7.35, y1: 8.05 })) },
    { id: 'control', name: 'חדר הבקרה', r: [12, -17, 21, -9], h: 3.7, style: 'tech', floor: m('carpet', '#4a6a7e'), wall: m('plaster', '#a9bec9'), dado: m('veneer', '#1d3a4e'), dadoH: 0.9, lamps: 'spot', light: 1.2, glass: [{ side: 'w', a: 3.2, b: 7.6, y0: 1.0, y1: 2.6 }] },
    { id: 'store', name: 'ארגזים שלא נאספו', r: [9, -9, 25, 0], h: 5, floor: m('wood', '#8a6a45'), wall: m('brick', '#d9cbb2'), dado: m('plaster', '#1d4a66'), dadoH: 1.1, base: null, ceil: m('concrete', '#b9b2a4'), lamps: [{ x: OPEN.x, z: OPEN.z, w: 1.4, d: 0.3, y: 3.0, power: 1.6, range: 5 }, { x: 11.4, z: -4.5, w: 1.6, d: 0.25, y: 4.2, power: 1.4, range: 5 }, { x: 21.6, z: -4.5, w: 0.25, d: 2, y: 4.2, power: 1.5, range: 5 }, { x: 21, z: -8, w: 1.6, d: 0.2, y: 3.8, power: 0.8 }] },
  ], doors: [
    { at: [0, 0], w: 2.8, h: 2.8, kind: 'slide' }, { at: [-4, -9], w: 3.6, h: 3.4, kind: 'open' }, { at: [9, -4.5], w: 2.6, h: 3, kind: 'open' }, { at: [12, -10.9], w: 1.2, sign: 'בקרה', color: '#1d4a66' }, { at: [13.2, -9], w: 1.2, sign: 'בקרה', color: '#1d4a66' },
  ] }],
  furnish: { reception: (K) => furnishReception(K, place), xray: furnishXray, control: furnishControl, store: furnishStore },
  anchors: { customs_gate: { room: 'xray', x: GATE.x, z: -14.2, yaw: 0 }, customs_screen: { room: 'control', x: 17.2, z: -13, yaw: PI / 2 } },
  people: [
    { id: 'clerk1', role: 'clerk', v: 1, room: 'reception', at: [2.7, -7.75, PI], do: 'talk', name: 'פקיד השטרות', lines: ['שטר מטען בשלושה עותקים. הרביעי בשבילי, למזכרת.', 'חותמת? יש לי שתים-עשרה. הכחולה לימים טובים.'] },
    { id: 'clerk2', role: 'clerk', v: 3, room: 'reception', at: [5.2, -7.75, PI], extra: true },
    { id: 'red', role: 'officer', v: 2, room: 'reception', at: [-7.4, -6.3, -PI / 2], name: 'קצין הנתיב האדום', lines: ['ביקשת להצהיר? תצהיר לאט, אני כותב ביד.', 'פעם מישהו הצהיר על געגועים. עברו בלי מכס.'] },
    { id: 'inspector', role: 'officer', v: 3, room: 'xray', name: 'מפקח השער', lines: ['לא עומדים על המסילה. גם לא בשביל תמונה.', 'השער רואה הכול. חוץ ממה ששכחתי בבית.'], roam: [[-6.4, -13.9, 0], [2.6, -13.6, -PI / 4], [-9.6, -13.2, 0]], wait: [5, 11] },
    { id: 'hand', role: 'worker', v: 4, room: 'xray', at: [-15.4, -13.6, PI], name: 'הבודק הידני', lines: ['פותח, סופר, סוגר. אתמול ספרתי שטיחים ונרדמתי.', 'בפנים שנים-עשר שטיחים. ארגז אחד. ופתק: "לא לדרוך".'] },
    { id: 'tech', role: 'tech', v: 2, room: 'control', at: { x: 15.6, z: -15.15, yaw: 0, sit: true }, do: 'type', name: 'דביר, ראש המשמרת', lines: ['כחול זה מתכת, כתום זה עץ ובד. ירוק זה מה שבאמצע.', 'סופרים, מסתכלים ברשימה, ואז עוד פעם סופרים.', 'מצאת ברווז? אז חפש עוד אחד. הם אף פעם לא לבד.'] },
    { id: 'keeper', role: 'worker', v: 2, room: 'store', at: [15.2, -6.2, PI * 0.7], name: 'מחסנאי הארגזים', lines: ['שלושים יום מחכים לבעלים. ביום השלושים ואחת מחכים לך.', 'אני לא יודע מה בפנים. ואם הייתי יודע, לא הייתי מוכר.'] },
    { id: 'dealer', role: 'elder', v: 1, room: 'store', at: [19.4, -5.4, -PI / 2], name: 'הסוחר', lines: ['אני קונה הכול. גרביים? קונה. סיפורים? קונה בחצי מחיר.', 'כינור אחד מצאתי בחיים. מאז אני בא כל יום.'] },
    { id: 'wait1', role: 'visitor', v: 3, room: 'reception', at: [2.0, -4.6, 0] },
    { id: 'wait2', role: 'visitor', v: 3, room: 'reception', at: [3.4, -4.4, 0.3], extra: true },
    { id: 'clerk3', role: 'clerk', v: 1, room: 'reception', at: [0.3, -7.75, PI], do: 'type', extra: true },
    { id: 'green', role: 'officer', v: 2, room: 'reception', name: 'קצין הנתיב הירוק', roam: [[-11.9, -7.2, PI], [-6.2, -4.6, PI / 2], [-11.6, -1.6, 0]], wait: [4, 9], lines: ['ירוק? ישר, ותודה. ככה אני אוהב את העבודה שלי.', 'הנתיב הזה קצר. הסיפורים של האנשים ארוכים.'] },
    { id: 'guide', role: 'officer', v: 3, room: 'xray', at: [-5.6, -14.6, 0], do: 'point', name: 'מכוון המכולות', lines: ['עוד קצת, עוד קצת... עצור! מושלם. שוב.', 'המכולה לא שומעת אותי. אבל היא תמיד מקשיבה.'] },
    { id: 'loader', role: 'worker', v: 4, room: 'xray', extra: true, roam: [[5.9, -12.2, PI / 2], [-1.6, -11.4, -PI / 2], [-11.0, -12.4, -PI / 2]], wait: [3, 7] },
  ],
  actions: [
    { id: 'declare', room: 'reception', at: [-8.5, -5.4], r: 1.3, text: 'להצהיר', sub: 'הנתיב האדום', run: (R) => R.menu('על מה מצהירים?', [['סוכרייה אחת, חצי אכולה', 'רשמתי: חצי סוכרייה. פטור. החצי השני שלך.'], ['שלושה ברווזי גומי', 'עד מאה — פטור. אבל שיעמדו בתור.'], ['מצב רוח טוב', 'על זה אין מכס. תעביר הלאה.']].map(([label, r]) => ({ label, run: () => { R.mem.declared = (R.mem.declared || 0) + 1; R.sfx('ding'); R.say('red', r, 5); } }))) },
    { id: 'bag', room: 'reception', at: [-9.4, -7.0], r: 1.3, text: 'להעביר את הכיסים במכונה', when: (R) => R.cu.bag < 0 && !R.cu.bagT, run: (R) => { const o = R.props.tray; R.cu.bagT = true; o.position.set(-9.0, 0.72, -8.0); R.sfx('whoosh', { volume: 0.3 }); R.slide(o, { x: -10.8, z: -8.0 }, 1.6, () => { R.cu.bag = 1; R.redraw('bagTv'); R.sfx('ding'); R.slide(o, { x: -12.6, z: -8.0 }, 1.6, () => { R.toast('ארנק, טלפון, מפתח וסוכרייה. "הסוכרייה נקייה", אמר הקצין', 'check', 4600); R.after(5, () => { R.cu.bag = -1; R.cu.bagT = false; o.position.set(-9.0, 0.72, -8.0); R.redraw('bagTv'); }); }); }); } },
    { id: 'stamp', room: 'reception', at: [2.7, -5.7], r: 1.1, text: 'לקבל חותמת', run: (R) => R.work(1.2, 'חותמים…', () => { R.mem.stamps = (R.mem.stamps || 0) + 1; R.sfx('clank', { volume: 0.4 }); R.say('clerk1', R.mem.stamps === 1 ? 'הכחולה. היום יום טוב.' : `חותמת מספר ${R.mem.stamps}. יש אנשים שאוספים בולים.`); }) },
    { id: 'next', room: 'xray', at: [0.2, -13.7], r: 1.3, text: 'לקרוא למכולה הבאה', run: (R) => { const T = R.cu.train; if (T.x > RUN.a + 1 && T.x < RUN.b - 1) return 'רגע, אחת כבר על המסילה.'; T.wait = 0; T.fast = true; R.sfx('horn', { volume: 0.3 }); R.say('inspector', 'זזה! כולם מאחורי הצהוב!'); } },
    { id: 'count', room: 'xray', at: [-17.0, -13.3], r: 1.4, text: 'לעזור בבדיקה הידנית', run: (R) => R.work(2.6, 'סופרים שטיחים…', () => { R.mem.counted = (R.mem.counted || 0) + 1; R.sfx('ding'); R.say('hand', R.mem.counted % 2 ? 'שנים-עשר? גם לי יצא. סוגרים!' : 'שלושה-עשר?! מההתחלה…'); }) },
    { id: 'shift', room: 'control', at: [17.6, -13], r: 1.6, text: (R) => ({ new: 'משמרת בודק שיקוף', open: `להמשיך במשמרת — מכולה ${(R.mem.shift || {}).i + 1} מתוך ${D.PAY.count}`, done: 'המשמרת של היום נגמרה' })[D.shiftState(R.mem, dayOf(R))], sub: (R) => (D.shiftState(R.mem, dayOf(R)) === 'done' ? 'חוזרים מחר' : `₪${D.PAY.right} לתשובה נכונה`), when: (R) => !R.cu.sh, run: (R) => R.cu.begin() },
    { id: 'gallery', room: 'control', at: [15.2, -14.6], r: 1.1, text: 'לראות את התפיסות המוזרות', run: (R) => { const q = GALLERY[(R.mem.gal = ((R.mem.gal ?? -1) + 1) % GALLERY.length)]; sheet(R, { w: 1000, h: 600, draw: (g, w, h) => { g.fillStyle = '#0b1f2c'; g.fillRect(0, 0, w, h); scanArt(g, w * 0.02, h * 0.03, w * 0.96, h * 0.74, { no: 3, seen: q.seen, bad: -1 }, 1); txt(g, q.t, w / 2, h * 0.84, h * 0.075, '#f3e6c8', 'center', 800, w * 0.94); txt(g, q.d, w / 2, h * 0.93, h * 0.05, '#9fc4d6', 'center', 600, w * 0.94); } }); } },
    { id: 'mic', room: 'control', at: [13.8, -13.4], r: 1.0, text: 'לכרוז באולם השיקוף', run: (R) => { R.sfx('ding', { volume: 0.6 }); R.say('inspector', ['שמעתי, שמעתי! מי השאיר רמקול דלוק?', 'המכולה הכתומה בסדר. אתה קצת חזק.', 'כאן השער. גם לך יום טוב!'][(R.cu.mic = (R.cu.mic || 0) + 1) % 3]); } },
    { id: 'crate', room: 'store', at: [OPEN.x, OPEN.z - 1.25], r: 1.7, text: (R) => (D.cratesLeft(R.mem, dayOf(R)) ? `לקנות ארגז סגור — ₪${D.CRATE.price}` : 'הארגזים של היום נגמרו'), sub: (R) => { const n = D.cratesLeft(R.mem, dayOf(R)); return n ? `נשארו היום: ${n}` : 'מחר יגיעו עוד'; }, when: (R) => !R.cu.op, run: (R) => R.cu.buy() },
    { id: 'finds', room: 'store', at: [21.2, -7.4], r: 1.3, text: 'לראות מה כבר מצאת', run: (R) => { R.redraw('finds'); R.shot({ x: 21.2, y: 2.0, z: -6.2, fov: 46 }, { x: 21.2, y: 2.05, z: -8.86 }, 3.5); const n = Object.keys(R.mem.found || {}).length; return n ? `מצאת ${n} מתוך ${D.FINDS.length} סוגים` : 'עוד לא פתחת ארגז. הלוח מחכה'; } },
    { id: 'dealer', room: 'store', at: [18.7, -6.6], r: 0.9, text: 'לשאול את הסוחר מה הכי שווה', run: (R) => R.say('dealer', 'כינור: 450. גרמופון: 320. גרביים? תביא, תביא, נסתדר.', 5) },
  ],
  start(R) {
    const P = R.props, hide = (id, h) => { const o = P[id]; if (o) { o.hidden = h; if (h) o.visible = false; } }, C = (R.cu = { sh: null, bag: -1, bagT: false, train: { x: RUN.a + 6, i: 0, ph: 'go', wait: 0, scan: 0 }, op: null, lane: 0 });
    C.hide = hide; hide('beam', true); hide('crate', true); hide('lid', true); for (const id in ITEM) hide('it_' + id, true); for (let i = 1; i < COLORS.length; i++) hide('box' + i, true);
    C.today = () => { const n = D.cratesLeft(R.mem, dayOf(R)); C.dayN = dayOf(R) * 10 + n; for (let i = 0; i < 3; i++) { const o = P['today' + i]; o.scale.setScalar(i < n ? 1 : 0.001); } }; C.today();
    // קטעו באמצע פתיחה של ארגז (משימה, טעינה): הכסף של מה שהיה בפנים לא הולך לאיבוד
    if (!R.mem.pend) R.mem.pend = 0; else { const v = R.mem.pend; R.mem.pend = 0; R.earn(v, 'crate'); R.after(1.5, () => R.toast(`הסוחר חיכה לך: ₪${v} על הארגז מהפעם הקודמת`, 'coin', 5200)); }
    // ---------- משמרת השיקוף ----------
    // המסך ברצועה הפנויה: בין לוחות הצד, מתחת לשורת המשימה ומעל חלון הבחירה
    const cy = SCREEN.y + SCREEN.h / 2 - 1.12, cam = { x: 17.35, y: cy, z: SCREEN.z, fov: 66 }, look = { x: SCREEN.x, y: cy, z: SCREEN.z };
    const next = () => { const s = R.mem.shift; C.sh = { phase: 'scan', t: 0, box: D.makeBox(s.day, s.i), n: s.i + 1 }; const T = C.train; T.x = GATE.x - 7; T.ph = 'go'; T.i = s.i % COLORS.length; T.fast = true; R.redraw('scan'); R.sfx('beep', { volume: 0.3 }); };
    const ask = () => { const S = C.sh; S.phase = 'ask'; R.redraw('scan'); /* בצד: מסתכלים על המסך של הסורק */ R.menu('הצללית תואמת לרשימה?', [{ label: 'הכול תואם', run: () => reply(-1) }, ...S.box.list.map((q, i) => ({ label: `לא תואם: ${i + 1}. ${D.GOODS[q.kind].name}`, run: () => reply(i) }))], 'side'); };
    const reply = (i) => { const S = C.sh; if (!S || S.phase !== 'ask') return; const a = D.answer(R.mem, i); S.phase = 'show'; S.t = 0; S.last = a.last; S.right = a.right; S.msg = (a.right ? 'נכון! ' : 'פספסנו. ') + a.box.why + (a.right ? ` · ₪${a.pay}` : ''); if (a.pay + a.bonus > 0) R.earn(a.pay + a.bonus, 'xray'); R.sfx(a.right ? 'coin' : 'clank', { volume: 0.5 }); R.redraw('scan'); };
    C.begin = () => {
      const st = D.shiftState(R.mem, dayOf(R)); if (st === 'done') { R.say('tech', `${R.mem.shift.ok} מתוך ${D.PAY.count} היום. מחר יש מכולות חדשות.`); return; }
      const go = () => { D.startShift(R.mem, dayOf(R)); R.move({ x: 16.5, z: SCREEN.z, yaw: PI / 2 }); next(); R.after(0.2, () => { if (C.sh) R.shot(cam, look, 1e6); }); };
      if (st === 'open') go(); else R.menu(`${D.PAY.count} מכולות. על המסך צללית, ולידה הרשימה. משהו לא תואם — מסמנים. ₪${D.PAY.right} לכל תשובה נכונה, ועוד ₪${D.PAY.bonus} על משמרת בלי טעות`, [{ label: 'להתחיל את המשמרת', run: go }]);
    };
    C.pause = (msg) => { C.sh = null; R.shot(null, null, 0); R.redraw('scan'); if (msg) R.toast(msg, 'info', 4600); };
    C.shiftStep = (dt) => {
      const S = C.sh; if (!S) return; S.t += dt; if (S.phase === 'scan' && S.t > 2.2) ask();
      else if (S.phase === 'show' && S.t > 2.8) { if (!S.last) next(); else { const s = R.mem.shift, all = s.ok === D.PAY.count; C.pause(); R.sfx(all ? 'level' : 'ding'); R.say('tech', all ? `שש מתוך שש! ועוד ₪${D.PAY.bonus} בונוס. עין של נץ!` : `${s.ok} מתוך ${D.PAY.count}. ${s.ok > 3 ? 'עבודה יפה.' : 'מחר נספור לאט יותר.'} הרווחת ₪${s.ok * D.PAY.right}.`, 6); } }
    };
    // החלון נסגר בלי תשובה: המכולה מחכה, וממשיכים מאותו מקום
    C.off = R.ctx.on('ui:choice', (e) => { if (C.sh && C.sh.phase === 'ask' && e && !(Number.isInteger(e.choice) && e.choice >= 0)) C.pause('המכולה מחכה במסך. ממשיכים מתי שנוח'); });
    // ---------- הארגזים ----------
    C.buy = () => {
      const day = dayOf(R); if (!D.cratesLeft(R.mem, day)) { R.say('keeper', 'שלושה ביום, וזהו. מחר מגיעים חדשים.'); return; }
      R.menu(`ארגז סגור ב-₪${D.CRATE.price}. לא יודעים מה בפנים. הסוחר קונה ממך כל דבר, לפי מה שיוצא`, [{ label: `לקנות ולפתוח — ₪${D.CRATE.price}`, run: () => {
        if (C.op || !D.cratesLeft(R.mem, dayOf(R)) || !R.pay(D.CRATE.price, 'crate')) return; const it = D.openCrate(R.mem, dayOf(R)); R.mem.pend = it.value; C.op = { t: 0, n: 0, it, paid: false }; C.today();
        for (const id in ITEM) hide('it_' + id, true); P.crate.position.set(OPEN.x, 0.72, OPEN.z); P.lid.position.set(OPEN.x, 1.32, OPEN.z); P.lid.rotation.set(0, -PI, 0); hide('crate', false); hide('lid', false); P.crate.visible = P.lid.visible = true;
        R.move({ x: OPEN.x - 1.75, z: OPEN.z + 0.15, yaw: PI / 2 }); R.after(0.2, () => R.shot({ x: OPEN.x + 0.5, y: 2.15, z: OPEN.z - 2.6, fov: 46 }, { x: OPEN.x, y: 1.25, z: OPEN.z }, 6.2));
      } }]);
    };
    C.openStep = (dt) => {
      const O = C.op; if (!O) return; O.t += dt; const L = P.lid, I = P['it_' + O.it.id];
      if (O.t < 1.8) { const n = Math.floor(O.t / 0.55); if (n > O.n) { O.n = n; R.sfx('clank', { volume: 0.4, rate: 1 + n * 0.1 }); } L.position.y = 1.32 + Math.abs(Math.sin(O.t * 5.7)) * 0.03 * (1 + O.n); L.rotation.z = Math.sin(O.t * 11) * 0.03; return; }
      const k = Math.min(1, (O.t - 1.8) / 0.8), e = k * k * (3 - 2 * k); L.position.set(OPEN.x + e * 0.95, 1.32 + Math.sin(k * PI) * 0.35 - e * 0.35, OPEN.z + e * 0.2); L.rotation.z = -e * 1.15;
      if (O.t > 2.2) { if (I.hidden) { I.hidden = false; I.visible = true; R.sfx('whoosh', { volume: 0.4 }); } const q = Math.min(1, (O.t - 2.2) / 1.1), u = q * (2 - q); I.position.y = 1.02 + u * 0.42; I.rotation.y = -PI + (1 - u) * 2.4 + Math.max(0, O.t - 3.4) * 0.35; }
      if (O.t > 3.4 && !O.paid) { O.paid = true; R.mem.pend = 0; R.earn(O.it.value, 'crate'); R.redraw('finds'); const d = O.it.value - D.CRATE.price; R.sfx(d > 0 ? 'level' : 'coin', { volume: 0.5 }); R.toast(`${O.it.name}! ${O.it.line} הסוחר נתן ₪${O.it.value} ${d >= 0 ? `(רווח ₪${d})` : `(פחות ₪${-d} ממה ששילמת)`}`, 'coin', 6500); }
      if (O.t > 7.5) { C.op = null; for (const id of ['crate', 'lid', 'it_' + O.it.id]) hide(id, true); }
    };
  },
  step(R, dt) {
    const C = R.cu, P = R.props; if (!C || !P.box0) return; sheetStep(R, false); C.shiftStep(dt); C.openStep(dt);
    if (dayOf(R) * 10 + D.cratesLeft(R.mem, dayOf(R)) !== C.dayN) C.today();
    // המכולה: יוצאת מהמנהרה, עוצרת בשער, נסרקת, ונכנסת למנהרה השנייה
    const T = C.train; if (T.wait > 0) T.wait -= dt; else if (T.ph === 'scan') { T.scan += dt; if (T.scan > 2.6) { T.ph = 'go'; T.done = true; } } else { T.x += dt * (T.fast ? 2.6 : 1.5); if (!T.done && T.x >= GATE.x) { T.x = GATE.x; T.ph = 'scan'; T.scan = 0; } if (T.x >= RUN.b) { T.x = RUN.a; T.i = (T.i + 1) % COLORS.length; T.done = false; T.fast = false; T.wait = 2; } }
    for (let i = 0; i < COLORS.length; i++) { const o = P['box' + i], on = i === T.i; if (o.hidden === on) { o.hidden = !on; o.visible = on; } if (on) o.position.x = T.x; }
    const sc = T.ph === 'scan'; if (P.beam.hidden === sc) C.hide('beam', !sc); if (sc) { P.beam.visible = P['box' + T.i].visible; P.beam.position.x = GATE.x - 2.7 + ((T.scan / 2.6) * 5.4); P.beam.position.y = 0.42; }
    // שערי הנתיבים: עוברים בירוק — צליל קטן, בלי כפתור
    const p = R.st, lane = R.room() === 'reception' && Math.abs(p.z + 3.4) < 0.5 ? (Math.abs(p.x + 11.9) < 1.1 ? 1 : Math.abs(p.x + 8.5) < 1.1 ? 2 : 0) : 0; if (lane && lane !== C.lane) { R.sfx(lane === 1 ? 'ding' : 'beep', { volume: 0.5 }); R.toast(lane === 1 ? 'ירוק: אין מה להצהיר. דרך צלחה!' : 'אדום: יש מה להצהיר? הקצין כבר עם העט', 'info', 2600); } C.lane = lane;
  },
  stop(R) { const C = R.cu; if (!C) return; if (typeof C.off === 'function') C.off(); if (R._sheet) R._sheet.close(true); },
});
