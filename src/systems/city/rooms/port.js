// הנמל מבפנים: מחסן המכולות (מנוף גג, מלגזה, משקל, סריקה), המשרד של יעקב, ובקומה השנייה חדר הבקרה.
// למשימות: עוגנים port_office_desk, ‏port_monitor, ו-R.port.monitor(on) — התמונה ממצלמת האבטחה.
import { m } from './kit_mat.js';

const PI = Math.PI;
const STEEL = m('metal', '#c3c9ce', { gloss: 0.6 }), DARK = m('flat', '#23282e'), BLACK = m('flat', '#15171a'), YEL = m('flat', '#f2b705'), WHITE = m('flat', '#f1efe8'), RED = m('flat', '#c0392b'), WOOD = m('veneer', '#b98a58'), CARD = m('flat', '#c49a62'), HAZ = m('hazard', '#ffffff'), PAPER = m('flat', '#f7f3e4');

// מכולה: ‎-z המקומי = הדלתות. open — פתוחה ורואים פנימה. goods(g) מצייר את הסחורה
function container(g, color, o = {}) {
  const c = m('metal', color, { gloss: 0.25 }), d2 = m('metal', o.rib || color, { gloss: 0.15 }), W = 2.4, H = 2.5, L = o.len || 5.8, y = o.y || 0, z0 = -L / 2, z1 = L / 2;
  g.box(0, y, 0, W, 0.16, L, DARK, { bottom: true });
  for (const s of [-1, 1]) g.box(s * (W / 2 - 0.04), y + 0.16, 0, 0.08, H - 0.28, L - 0.1, c);
  g.box(0, y + 0.16, z1 - 0.05, W - 0.1, H - 0.28, 0.1, c);
  g.box(0, y + H - 0.12, 0, W, 0.12, L, c, { bottom: true, top: d2 });
  for (let i = 0, n = Math.floor(L / 0.42); i < n; i++) { const z = z0 + 0.3 + i * 0.42; for (const s of [-1, 1]) g.box(s * (W / 2 + 0.012), y + 0.2, z, 0.035, H - 0.38, 0.17, d2); g.box(0, y + H - 0.005, z, W - 0.2, 0.03, 0.17, d2); }
  for (const x of [-W / 2 + 0.06, W / 2 - 0.06]) for (const z of [z0 + 0.06, z1 - 0.06]) g.box(x, y, z, 0.16, H + 0.02, 0.16, DARK);
  if (o.open) {
    for (const s of [-1, 1]) { const x = s * (W / 2 + 0.07); g.box(x + s * 0.02, y + 0.16, z0 + 0.6, 0.06, H - 0.3, 1.12, c, { bottom: true }); for (const k of [0.3, 0.75]) g.rod([x + s * 0.07, y + 0.2, z0 + k], [x + s * 0.07, y + H - 0.2, z0 + k], 0.018, STEEL, 5); }
    g.flat(-W / 2 + 0.08, z0, W / 2 - 0.08, z1 - 0.1, y + 0.17, m('wood', '#8a6a45'), true);
    if (o.goods) o.goods(g, y + 0.17, z0);
  } else {
    for (const s of [-1, 1]) { g.box(s * 0.56, y + 0.18, z0 + 0.03, 1.08, H - 0.32, 0.07, c, { bottom: true }); for (const k of [0.3, 0.75]) g.rod([s * k, y + 0.25, z0 - 0.03], [s * k, y + H - 0.2, z0 - 0.03], 0.02, STEEL, 5); g.box(s * 0.52, y + 1.05, z0 - 0.05, 0.5, 0.05, 0.04, STEEL, { bottom: true }); }
  }
}
const crate = (g, x, y, z, w, h, d, mt = WOOD) => { g.box(x, y, z, w, h, d, mt, { bev: 0.015 }); const e = m('veneer', '#7d5730'); for (const s of [-1, 1]) { g.box(x + s * (w / 2 - 0.035), y, z - d / 2 - 0.006, 0.07, h, 0.012, e); g.box(x, y + (s > 0 ? h - 0.07 : 0), z - d / 2 - 0.006, w, 0.07, 0.012, e); } g.rod([x - w / 2 + 0.05, y + 0.06, z - d / 2 - 0.012], [x + w / 2 - 0.05, y + h - 0.06, z - d / 2 - 0.012], 0.022, e, 4); };
const duck = (g, x, y, z, s = 1) => { const c = m('flat', '#ffd21f', { gloss: 0.5 }); g.ball(x, y + 0.11 * s, z, 0.13 * s, 0.11 * s, 0.16 * s, c, 8, 6); g.ball(x, y + 0.28 * s, z - 0.07 * s, 0.085 * s, 0.085 * s, 0.085 * s, c, 8, 6); g.box(x, y + 0.25 * s, z - 0.17 * s, 0.07 * s, 0.03 * s, 0.07 * s, m('flat', '#e8761e'), { bottom: true }); };
const goods = {
  crates: (g, y, z0) => { for (let i = 0; i < 3; i++) for (let j = 0; j < 3 - (i % 2); j++) crate(g, -0.55 + i % 2 * 0.1 + (j % 2) * 1.05, y + Math.floor(j / 2) * 0.72, z0 + 1.0 + i * 1.3, 0.95, 0.7, 0.9, i % 2 ? CARD : WOOD); },
  ducks: (g, y, z0) => { for (let r = 0; r < 3; r++) { g.box(0, y, z0 + 0.9 + r * 0.75, 2.1, 0.25 + r * 0.4, 0.6, CARD, { bev: 0.02 }); for (let i = 0; i < 6; i++) duck(g, -0.85 + i * 0.34, y + 0.25 + r * 0.4, z0 + 0.82 + r * 0.75); } },
  sacks: (g, y, z0) => { for (let i = 0; i < 4; i++) for (let k = 0; k < 3; k++) { const s = m('fabric', k === 1 ? '#d9cfae' : '#c2a878'); g.ball(-0.6 + (i % 2) * 1.15, y + 0.2 + k * 0.34, z0 + 0.7 + Math.floor(i / 2) * 1.1, 0.52, 0.21, 0.45, s, 10, 6); } },
  rolls: (g, y, z0) => { const cs = ['#b8453a', '#2f6f9a', '#d8b13c', '#4f8a63', '#7a5aa0', '#e4e0d4']; for (let i = 0; i < 18; i++) { const x = -0.85 + (i % 6) * 0.34, yy = y + 0.16 + Math.floor(i / 6) * 0.3; g.rod([x, yy, z0 + 0.5], [x, yy, z0 + 2.6], 0.15, m('fabric', cs[(i * 5) % 6]), 8); g.ball(x, yy, z0 + 0.49, 0.05, 0.05, 0.02, CARD, 6, 4); } },
};

// --------- מסכים ---------
const F = '"Rubik","Assistant","Arial Hebrew",Arial,sans-serif';
const txt = (g, s, x, y, px, c = '#fff', al = 'center') => { g.direction = 'rtl'; g.textAlign = al; g.textBaseline = 'middle'; g.font = `800 ${px}px ${F}`; g.fillStyle = c; g.fillText(s, x, y); };
const SHIPS = [{ n: 'יונה', a: 0.5, r: 0.75, v: 0.010 }, { n: 'דולפין', a: 2.2, r: 0.55, v: -0.016 }, { n: 'תמר', a: 3.9, r: 0.85, v: 0.007 }, { n: 'שחף', a: 5.2, r: 0.35, v: 0.022 }];
function radar(g, w, h, t, R) {
  g.fillStyle = '#04140f'; g.fillRect(0, 0, w, h); const cx = w * 0.5, cy = h * 0.5, Rr = h * 0.47;
  g.fillStyle = '#12352b'; g.beginPath(); g.moveTo(w * 0.62, 0); g.lineTo(w * 0.7, h * 0.3); g.lineTo(w * 0.66, h * 0.62); g.lineTo(w * 0.76, h); g.lineTo(w, h); g.lineTo(w, 0); g.fill();
  g.strokeStyle = '#1f7a58'; g.lineWidth = 2; for (const k of [0.33, 0.66, 1]) { g.beginPath(); g.arc(cx, cy, Rr * k, 0, 6.3); g.stroke(); } g.beginPath(); g.moveTo(cx - Rr, cy); g.lineTo(cx + Rr, cy); g.moveTo(cx, cy - Rr); g.lineTo(cx, cy + Rr); g.stroke();
  const sw = t * 1.1; for (let i = 0; i < 14; i++) { g.fillStyle = `rgba(70,255,150,${0.16 * (1 - i / 14)})`; g.beginPath(); g.moveTo(cx, cy); g.arc(cx, cy, Rr, sw - (i + 1) * 0.06, sw - i * 0.06); g.fill(); }
  const talk = R && R.portTalk;
  for (const s of SHIPS) { const a = s.a + t * s.v * 3, x = cx + Math.cos(a) * s.r * Rr, y = cy + Math.sin(a) * s.r * Rr, on = talk === s.n; g.fillStyle = on ? '#ffd84c' : '#8dffc0'; g.save(); g.translate(x, y); g.rotate(a + (s.v > 0 ? PI / 2 : -PI / 2)); g.beginPath(); g.moveTo(11, 0); g.lineTo(-7, 6); g.lineTo(-7, -6); g.fill(); g.restore(); if (on) { g.strokeStyle = '#ffd84c'; g.beginPath(); g.arc(x, y, 16 + Math.sin(t * 6) * 3, 0, 6.3); g.stroke(); } txt(g, s.n, x, y - 20, h * 0.05, on ? '#ffd84c' : '#8dffc0'); }
  txt(g, 'מכ"ם הנמל', w * 0.14, h * 0.07, h * 0.06, '#8dffc0');
}
const osd = (g, w, h, t, name) => { g.fillStyle = 'rgba(0,0,0,.55)'; g.fillRect(0, 0, w, h * 0.11); txt(g, name, w * 0.98, h * 0.055, h * 0.065, '#fff', 'right'); g.fillStyle = Math.floor(t * 2) % 2 ? '#ff3b30' : '#7a1c18'; g.beginPath(); g.arc(w * 0.05, h * 0.055, h * 0.025, 0, 6.3); g.fill(); txt(g, 'REC', w * 0.13, h * 0.058, h * 0.055, '#fff'); g.fillStyle = 'rgba(255,255,255,.05)'; for (let y = (t * 30) % 8; y < h; y += 8) g.fillRect(0, y, w, 2); };
function yardCam(g, w, h, t) {
  g.fillStyle = '#8f969a'; g.fillRect(0, 0, w, h); g.fillStyle = '#b8c4ca'; g.fillRect(0, 0, w, h * 0.3); g.fillStyle = '#4d7f96'; g.fillRect(0, h * 0.24, w, h * 0.09);
  const cs = ['#a83b30', '#2f6f9a', '#4f8a63', '#c8862c']; for (let i = 0; i < 8; i++) { const x = w * (0.02 + (i % 4) * 0.13), y = h * (0.42 - Math.floor(i / 4) * 0.13); g.fillStyle = cs[(i * 3) % 4]; g.fillRect(x, y, w * 0.12, h * 0.12); g.strokeStyle = 'rgba(0,0,0,.35)'; for (let k = 1; k < 7; k++) { g.beginPath(); g.moveTo(x + (k * w * 0.12) / 7, y); g.lineTo(x + (k * w * 0.12) / 7, y + h * 0.12); g.stroke(); } }
  g.strokeStyle = '#e0a21a'; g.lineWidth = w * 0.012; g.beginPath(); g.moveTo(w * 0.7, h * 0.62); g.lineTo(w * 0.7, h * 0.14); g.lineTo(w * 0.94, h * 0.14); g.moveTo(w * 0.83, h * 0.62); g.lineTo(w * 0.83, h * 0.14); g.stroke();
  g.strokeStyle = '#333'; g.lineWidth = 2; const hx = w * (0.82 + Math.sin(t * 0.4) * 0.1); g.beginPath(); g.moveTo(hx, h * 0.14); g.lineTo(hx, h * 0.34); g.stroke(); g.fillStyle = '#a83b30'; g.fillRect(hx - w * 0.05, h * 0.34, w * 0.1, h * 0.07);
  const x = ((t * 0.06) % 1.3) * w - w * 0.2; g.fillStyle = '#e8e6df'; g.fillRect(x, h * 0.7, w * 0.16, h * 0.12); g.fillStyle = '#2f5d8a'; g.fillRect(x + w * 0.16, h * 0.72, w * 0.06, h * 0.1); g.fillStyle = '#111'; for (const k of [0.02, 0.1, 0.19]) { g.beginPath(); g.arc(x + w * k, h * 0.83, h * 0.028, 0, 6.3); g.fill(); }
  osd(g, w, h, t, 'מצלמה 1 · החצר');
}
// התמונה של יעקב: איש בחולצה של מגה־מוטורס, מדבר בטלפון מהמשרד בנמל
function officeBg(g, w, h) {
  g.fillStyle = '#9a9486'; g.fillRect(0, 0, w, h); g.fillStyle = '#6f685c'; g.fillRect(0, h * 0.72, w, h * 0.28);
  g.fillStyle = '#5b6b76'; g.fillRect(w * 0.04, h * 0.17, w * 0.24, h * 0.3); g.strokeStyle = '#d8d2c4'; g.lineWidth = 5; g.strokeRect(w * 0.04, h * 0.17, w * 0.24, h * 0.3); g.beginPath(); g.moveTo(w * 0.16, h * 0.17); g.lineTo(w * 0.16, h * 0.47); g.stroke();
  txt(g, 'משרד הנמל', w * 0.82, h * 0.22, h * 0.07, '#2c2a26');
  g.fillStyle = '#4a3a2a'; g.fillRect(w * 0.02, h * 0.72, w * 0.3, h * 0.05); g.fillRect(w * 0.05, h * 0.77, w * 0.03, h * 0.23);
}
function manCam(g, w, h, t) {
  officeBg(g, w, h);
  const cx = w * 0.56, bob = Math.sin(t * 2.2) * h * 0.006;
  g.fillStyle = '#f4f4f2'; g.beginPath(); g.moveTo(cx - w * 0.2, h); g.lineTo(cx - w * 0.17, h * 0.6); g.quadraticCurveTo(cx - w * 0.14, h * 0.52, cx - w * 0.05, h * 0.5); g.lineTo(cx + w * 0.05, h * 0.5); g.quadraticCurveTo(cx + w * 0.14, h * 0.52, cx + w * 0.17, h * 0.6); g.lineTo(cx + w * 0.2, h); g.fill();
  g.fillStyle = '#c8102e'; g.fillRect(cx - w * 0.185, h * 0.69, w * 0.37, h * 0.15); txt(g, 'מגה־מוטורס', cx, h * 0.765, h * 0.085, '#fff');
  g.fillStyle = '#c79470'; g.fillRect(cx - w * 0.035, h * 0.43 + bob, w * 0.07, h * 0.09); g.beginPath(); g.ellipse(cx, h * 0.33 + bob, w * 0.09, h * 0.14, 0, 0, 6.3); g.fill();
  g.fillStyle = '#2b211b'; g.beginPath(); g.ellipse(cx, h * 0.25 + bob, w * 0.094, h * 0.075, 0, PI, 0); g.fill(); g.beginPath(); g.ellipse(cx, h * 0.415 + bob, w * 0.055, h * 0.045, 0, 0, PI); g.fill();
  g.fillStyle = '#1a1a1a'; for (const s of [-1, 1]) { g.beginPath(); g.arc(cx + s * w * 0.032, h * 0.315 + bob, h * 0.011, 0, 6.3); g.fill(); g.fillRect(cx + s * w * 0.032 - w * 0.024, h * 0.285 + bob, w * 0.048, h * 0.012); }
  g.fillStyle = '#5a2a22'; g.beginPath(); g.ellipse(cx, h * 0.39 + bob, w * 0.022, h * (0.006 + Math.abs(Math.sin(t * 9)) * 0.016), 0, 0, 6.3); g.fill();
  g.strokeStyle = '#f4f4f2'; g.lineWidth = w * 0.055; g.lineCap = 'round'; g.beginPath(); g.moveTo(cx + w * 0.16, h * 0.64); g.lineTo(cx + w * 0.22, h * 0.56); g.lineTo(cx + w * 0.12, h * 0.4); g.stroke();
  g.fillStyle = '#c79470'; g.beginPath(); g.arc(cx + w * 0.11, h * 0.39 + bob, h * 0.04, 0, 6.3); g.fill(); g.fillStyle = '#111'; g.save(); g.translate(cx + w * 0.095, h * 0.34 + bob); g.rotate(-0.35); g.fillRect(-w * 0.018, -h * 0.06, w * 0.036, h * 0.13); g.restore();
  g.fillStyle = '#fff'; g.fillRect(w * 0.64, h * 0.83, w * 0.34, h * 0.13); txt(g, '"תגיעו לנמל..."', w * 0.81, h * 0.895, h * 0.07, '#111');
  g.strokeStyle = '#ffd84c'; g.lineWidth = 3; g.strokeRect(cx - w * 0.13, h * 0.16, w * 0.27, h * 0.33);
  osd(g, w, h, t, 'מצלמה 4 · משרד');
}
// m18: מריצים את ההקלטה ביד עד שרואים מי התקשר. T.p — המקום בהקלטה (0–1), מ-07:00 עד 07:20
export const TAPE = { at: 0.62, r: 0.07 };
function tapeCam(g, w, h, t, T) {
  const p = T.p, min = Math.floor(p * 20), sec = Math.floor((p * 1200) % 60);
  if (Math.abs(p - TAPE.at) < TAPE.r) manCam(g, w, h, t);
  else {
    officeBg(g, w, h);
    if (p > 0.16 && p < 0.38) { // פועל בקסדה חוצה את החדר עם כוס תה
      const x = w * (0.2 + ((p - 0.16) / 0.22) * 0.75), y = h * 0.62;
      g.fillStyle = '#f0c22e'; g.fillRect(x - w * 0.05, y - h * 0.06, w * 0.1, h * 0.24); g.fillStyle = '#2f4a66'; for (const q of [-0.035, 0.008]) g.fillRect(x + w * q, y + h * 0.18, w * 0.028, h * 0.2);
      g.fillStyle = '#c79470'; g.beginPath(); g.arc(x, y - h * 0.12, h * 0.055, 0, 6.3); g.fill(); g.fillStyle = '#f4f4f2'; g.beginPath(); g.arc(x, y - h * 0.14, h * 0.062, PI, 0); g.fill(); g.fillRect(x + w * 0.05, y, w * 0.022, h * 0.05);
    } else if (p > 0.42 && p < 0.52) { // שחף על אדן החלון
      const x = w * 0.2, y = h * 0.42; g.fillStyle = '#ffffff'; g.beginPath(); g.ellipse(x, y, w * 0.035, h * 0.03, 0, 0, 6.3); g.fill(); g.beginPath(); g.arc(x + w * 0.035, y - h * 0.035, h * 0.02, 0, 6.3); g.fill(); g.fillStyle = '#e39a1c'; g.fillRect(x + w * 0.045, y - h * 0.036, w * 0.018, h * 0.01); g.fillRect(x - w * 0.004, y + h * 0.028, w * 0.004, h * 0.025);
    } else if (p > 0.8) { g.fillStyle = 'rgba(8,10,16,.55)'; g.fillRect(0, 0, w, h); }
    osd(g, w, h, t, 'מצלמה 4 · משרד');
  }
  // סרגל ההקלטה: השעה, המקום, והמקשים
  g.fillStyle = 'rgba(0,0,0,.72)'; g.fillRect(0, h * 0.86, w, h * 0.14);
  g.fillStyle = '#55606a'; g.fillRect(w * 0.05, h * 0.885, w * 0.9, h * 0.012); g.fillStyle = '#ffd84c'; g.fillRect(w * 0.05, h * 0.885, w * 0.9 * p, h * 0.012); g.beginPath(); g.arc(w * (0.05 + 0.9 * p), h * 0.891, h * 0.016, 0, 6.3); g.fill();
  txt(g, `07:${String(min).padStart(2, '0')}:${String(sec).padStart(2, '0')}`, w * 0.05, h * 0.95, h * 0.05, '#fff', 'left');
  txt(g, T.tip || 'A / D — הרץ את ההקלטה', w * 0.95, h * 0.95, h * 0.05, '#ffd84c', 'right');
}
const shipPic = (name, sky, hull) => (g, w, h) => {
  g.fillStyle = sky; g.fillRect(0, 0, w, h); g.fillStyle = '#2b6f8f'; g.fillRect(0, h * 0.62, w, h * 0.38);
  g.fillStyle = hull; g.beginPath(); g.moveTo(w * 0.08, h * 0.5); g.lineTo(w * 0.92, h * 0.5); g.lineTo(w * 0.82, h * 0.68); g.lineTo(w * 0.16, h * 0.68); g.fill();
  g.fillStyle = '#eee9dc'; g.fillRect(w * 0.66, h * 0.3, w * 0.16, h * 0.2); g.fillStyle = '#c0392b'; g.fillRect(w * 0.71, h * 0.18, w * 0.06, h * 0.12);
  ['#c8862c', '#4f8a63', '#a83b30', '#2f6f9a'].forEach((c, i) => { g.fillStyle = c; g.fillRect(w * (0.18 + i * 0.115), h * 0.4, w * 0.1, h * 0.1); });
  g.fillStyle = '#f4efdf'; g.fillRect(0, h * 0.82, w, h * 0.18); txt(g, name, w / 2, h * 0.915, h * 0.13, '#2a2420');
};

const CONTENTS = [
  { label: 'מכולה 4471 (האדומה)', r: '12,000 גרביים. כולן שמאליות. הימניות, לפי השטר, "בדרך"' },
  { label: 'מכולה 207 (הפתוחה)', r: 'ברווזי גומי. 3,400 ברווזים. הנמען: "בריכה קטנה מאוד"' },
  { label: 'מכולה 9003 (הירוקה)', r: 'מטריות. ההזמנה יצאה בינואר, ההגעה — באוגוסט' },
  { label: 'הארגז בלי התווית', r: 'ארגז שבתוכו ארגז, שבתוכו ארגז, ובסוף פתק: "שלום ליעקב"' },
];

function furnishWarehouse(K, R) {
  const stripe = (x0, z0, x1, z1) => K.G.flat(x0, z0, x1, z1, 0.014, HAZ, true);
  // שורת המכולות בצפון: שלוש פתוחות, ומעליהן עוד קומה
  const row = [[3, '#b23b2e', '4471'], [6.3, '#2f6f9a', '207', goods.ducks], [9.6, '#4f8a63', '9003'], [12.9, '#d07a24', '518', goods.sacks], [16.2, '#1f7f80', '660', goods.rolls]];
  row.forEach(([x, c, num, gd]) => {
    K.put([x, -17.9, PI], 2.55, 5.8, 2.6, (g) => container(g, c, { open: !!gd, goods: gd }));
    if (gd) K.sign({ text: num, x, z: -14.95, y: 2.55, w: 1.1, h: 0.36, yaw: PI, bg: '#f4efdf', fg: '#23282e' });
    else K.sign({ text: num, x, z: -14.9, y: 1.55, w: 1.2, h: 0.42, yaw: PI, bg: c, fg: '#ffffff' });
  });
  [[3.2, '#7a5a3a', '81'], [9.4, '#e0b52c', '330'], [16.1, '#8a2f4f', '12']].forEach(([x, c, num]) => { K.put([x, -18.1, PI], 0, 0, 0, (g) => container(g, c, { y: 2.62 })); K.sign({ text: num, x, z: -15.1, y: 4.1, w: 1.1, h: 0.44, yaw: PI, bg: c, fg: '#ffffff' }); });
  // מדפים גבוהים עם ארגזים ומשטחים
  const tall = (p, len) => K.put(p, len, 1.0, 6, (g) => {
    const up = m('metal', '#2f5d94'), bm = m('metal', '#e07a24'), n = Math.round(len / 2.6);
    for (let i = 0; i <= n; i++) { const x = -len / 2 + (len * i) / n; for (const z of [-0.45, 0.45]) g.box(x, 0, z, 0.09, 6, 0.09, up); g.rod([x, 0.2, -0.45], [x, 2, 0.45], 0.018, up, 4); g.rod([x, 2, 0.45], [x, 4, -0.45], 0.018, up, 4); }
    for (const y of [0.12, 1.75, 3.35, 4.95]) { for (const z of [-0.45, 0.45]) g.box(0, y, z, len, 0.11, 0.06, bm, { bottom: true }); for (let i = 0; i < n * 2; i++) { const x = -len / 2 + (len * (i + 0.5)) / (n * 2), k = Math.round(i * 7 + y * 3); if (k % 6 === 0) continue; g.box(x, y + 0.11, 0, len / (n * 2) - 0.12, 0.1, 0.9, WOOD); const h = 0.55 + (k % 4) * 0.2; if (k % 3 === 0) crate(g, x, y + 0.21, 0, 1.0, h, 0.8); else if (k % 3 === 1) { for (const s of [-1, 1]) g.box(x + s * 0.27, y + 0.21, 0, 0.5, h, 0.78, CARD, { bev: 0.02 }); g.box(x, y + 0.21 + h * 0.4, -0.4, 0.3, 0.16, 0.01, WHITE); } else for (let j = -1; j <= 1; j++) g.cyl(x + j * 0.36, y + 0.21, 0, 0.17, 0.17, h, m('metal', k % 2 ? '#3f7a5a' : '#b23b2e'), 10); } }
  });
  tall([23.4, -20.4, PI], 10.4); tall([36.35, -10.6, -PI / 2], 13);
  K.sign({ text: 'אזור ב׳ · יבוא', x: 23.4, z: -19.8, y: 6.25, w: 3.4, h: 0.6, yaw: PI, bg: '#e07a24' });
  K.sign({ text: 'אזור ג׳ · ממתין למכס', x: 35.7, z: -10.6, y: 6.25, w: 3.8, h: 0.6, yaw: -PI / 2, bg: '#2f5d94' });
  // משקל רצפה עם עמוד תצוגה
  K.G.at(0, 0, 0, 0); K.G.box(21, 0, -4.4, 2.6, 0.05, 2.4, m('perf', '#9aa1a8', { gloss: 0.5 }), { ao: 1 });
  stripe(19.55, -5.75, 22.45, -5.6); stripe(19.55, -3.2, 22.45, -3.05); stripe(19.55, -5.6, 19.7, -3.2); stripe(22.3, -5.6, 22.45, -3.2);
  K.put([22.85, -5.4, PI], 0.3, 0.3, 1.4, (g) => { g.box(0, 0, 0, 0.14, 1.35, 0.14, STEEL); g.box(0, 0, 0, 0.4, 0.04, 0.4, DARK); });
  K.tv([22.85, -5.3, PI], { w: 0.85, h: 0.48, y: 1.35, id: 'scale', fps: 4, draw: (g, w, h, t, Rr) => { g.fillStyle = '#07130c'; g.fillRect(0, 0, w, h); txt(g, 'משקל רצפה', w / 2, h * 0.18, h * 0.16, '#9fd8b4'); txt(g, `${((Rr && Rr.portKg) || 0).toFixed(1)} ק"ג`, w / 2, h * 0.6, h * 0.38, '#5dff8f'); } });
  K.sign({ text: 'עד 2 טון', x: 21, z: -3.0, y: 0.001, w: 1.4, h: 0.35, yaw: PI, flat: true, bg: '#f2b705', fg: '#23282e' });
  // עמדת סריקה: קשת, שולחן גלילים ומסך
  K.put([12, -5.2, 0], 2.6, 1.0, 0.8, (g) => { g.box(0, 0.62, 0, 2.6, 0.08, 1.0, DARK, { bottom: true }); for (let i = 0; i < 12; i++) g.rod([-1.18 + i * 0.215, 0.73, -0.46], [-1.18 + i * 0.215, 0.73, 0.46], 0.045, STEEL, 8); for (const x of [-1.2, 1.2]) for (const z of [-0.4, 0.4]) g.box(x, 0, z, 0.08, 0.64, 0.08, DARK); });
  K.put([12, -5.2, 0], 0, 0, 0, (g) => { const c = m('flat', '#d8dde0', { gloss: 0.4 }); for (const z of [-0.66, 0.66]) g.box(0, 0, z, 0.5, 2.0, 0.22, c, { bev: 0.04 }); g.box(0, 2.0, 0, 0.55, 0.3, 1.55, c, { bev: 0.05, bottom: true }); g.box(0, 1.975, 0, 0.14, 0.025, 1.0, m('flat', '#ff4a3a', { glow: 1 }), { bottom: true }); g.cyl(0, 2.3, 0.4, 0.08, 0.06, 0.16, m('flat', '#ffb020', { glow: 0.8 }), 8); });
  K.prop('scanbox', [11.2, -5.2, 0], (g) => crate(g, 0, 0, 0, 0.7, 0.55, 0.65, CARD)); K.S.props[K.S.props.length - 1].y = 0.78;
  K.put([14.2, -5.9, PI], 0.3, 0.3, 1.2, (g) => { g.box(0, 0, 0, 0.12, 1.25, 0.12, STEEL); g.box(0, 0, 0, 0.45, 0.04, 0.45, DARK); });
  K.tv([14.2, -5.82, PI], { w: 1.3, h: 0.8, y: 1.25, id: 'scan', fps: 4, draw: (g, w, h, t, Rr) => { g.fillStyle = '#0a1c2a'; g.fillRect(0, 0, w, h); txt(g, 'סורק מכולות', w / 2, h * 0.13, h * 0.17, '#8fd0ea'); const q = Rr && Rr.portScan; if (q === 'busy') { g.fillStyle = '#5dff8f'; g.fillRect(w * 0.1, h * 0.55, w * 0.8 * ((t * 0.6) % 1), h * 0.1); txt(g, 'סורק…', w / 2, h * 0.4, h * 0.16); } else if (q != null) { const c = CONTENTS[q]; txt(g, c.label, w / 2, h * 0.34, h * 0.11, '#ffd84c'); const words = c.r.split(' '); let l = '', y = h * 0.52; g.font = `800 ${h * 0.11}px ${F}`; for (const wd of words) { if (g.measureText(l + ' ' + wd).width > w * 0.9) { txt(g, l, w / 2, y, h * 0.11); y += h * 0.14; l = wd; } else l = l ? l + ' ' + wd : wd; } txt(g, l, w / 2, y, h * 0.11); } else { txt(g, 'מוכן לסריקה', w / 2, h * 0.45, h * 0.19, '#cfe'); txt(g, 'מה בפנים?', w / 2, h * 0.74, h * 0.19, '#ffd84c'); }; } });
  K.sign({ text: 'עמדת סריקה', x: 12, z: -4.4, y: 2.04, w: 0.5, h: 0.22, yaw: PI, bg: '#1f3f6b' });
  // עמדת הפעלה של המנוף
  K.put([15.2, -8, PI / 2], 0.5, 0.5, 1.2, (g) => { g.box(0, 0, 0, 0.16, 1.0, 0.16, YEL); g.box(0, 0, 0, 0.5, 0.04, 0.5, DARK); g.box(0, 0.98, 0, 0.42, 0.34, 0.24, YEL, { bev: 0.03 }); g.cyl(-0.1, 1.32, 0, 0.05, 0.05, 0.05, m('flat', '#2ecc71', { glow: 0.7 }), 10); g.cyl(0.1, 1.32, 0, 0.05, 0.05, 0.05, m('flat', '#e74c3c', { glow: 0.7 }), 10); });
  // מסילות המנוף
  K.G.at(0, 0, 0, 0); for (const z of [-13.8, -7.4]) { void z; } for (const z of [-20.75, -0.45]) { K.G.box(18.5, 8.35, z, 36.6, 0.3, 0.22, YEL, { bottom: true }); for (let x = 2; x < 36; x += 6.6) K.G.box(x, 8.65, z, 0.14, 1.35, 0.14, DARK); }
  // החלקים הנעים
  K.prop('bridge', [20, -10.6, 0], (g) => { for (const x of [-0.35, 0.35]) g.box(x, 8.05, 0, 0.22, 0.42, 20.4, YEL, { bottom: true }); for (const z of [-10.15, 10.15]) g.box(0, 8.0, z, 1.3, 0.5, 0.4, DARK, { bottom: true }); for (let z = -9; z <= 9; z += 3) g.box(0, 8.3, z, 0.7, 0.08, 0.12, DARK); g.box(-0.47, 8.12, 0, 0.02, 0.26, 3.2, HAZ); });
  K.prop('trolley', [20, -11, 0], (g) => { g.box(0, 7.62, 0, 1.1, 0.42, 0.8, m('flat', '#e07a24'), { bev: 0.05, bottom: true }); g.cyl(0, 7.45, 0, 0.16, 0.16, 0.18, DARK, 10, { bottom: true }); g.ball(0.4, 7.6, 0.3, 0.09, 0.09, 0.09, m('flat', '#ffb020', { glow: 1 }), 8, 6); });
  K.prop('cable', [20, -11, 0], (g) => { for (const x of [-0.07, 0.07]) g.rod([x, 0, 0], [x, 1, 0], 0.016, DARK, 4); });
  K.prop('hook', [20, -11, 0], (g) => { g.box(0, 0.45, 0, 0.42, 0.42, 0.26, YEL, { bev: 0.06, bottom: true }); g.box(0, 0.52, -0.135, 0.36, 0.12, 0.01, HAZ); g.rod([0, 0.45, 0], [0, 0.22, 0], 0.045, STEEL, 6); g.rod([0, 0.22, 0], [0.14, 0.08, 0], 0.045, STEEL, 6); g.rod([0.14, 0.08, 0], [0.02, 0, 0], 0.04, STEEL, 6); g.rod([0.02, 0, 0], [-0.12, 0.1, 0], 0.035, STEEL, 6); });
  K.prop('cargo', [20, -11, -PI / 2], (g) => { container(g, '#2a8fb0', { len: 4.6 }); for (const s of [-1, 1]) for (const z of [-2.1, 2.1]) g.rod([s * 1.1, 2.5, z], [0, 3.45, 0], 0.022, DARK, 4); g.box(0, 3.36, 0, 0.3, 0.14, 0.3, YEL, { bottom: true }); for (const s of [-1, 1]) { g.box(s * 1.235, 1.0, 0, 0.02, 0.7, 2.6, WHITE); g.box(s * 1.248, 1.12, 0, 0.015, 0.14, 2.3, RED); g.box(s * 1.248, 1.42, 0, 0.015, 0.14, 1.8, DARK); } });
  // פסי אזהרה סביב שני המקומות של המנוף
  for (const cx of [20, 27]) { stripe(cx - 2.7, -12.7, cx + 2.7, -12.52); stripe(cx - 2.7, -9.48, cx + 2.7, -9.3); stripe(cx - 2.7, -12.52, cx - 2.52, -9.48); stripe(cx + 2.52, -12.52, cx + 2.7, -9.48); }
  K.sign({ text: 'לא עומדים מתחת למטען!', x: 23.5, z: -8.9, y: 0.001, w: 4.2, h: 0.5, yaw: PI, flat: true, bg: '#f2b705', fg: '#23282e' });
  // מסלול המלגזה
  stripe(29.6, -16, 29.75, -2.2); stripe(35.0, -16, 35.15, -2.2); for (let z = -15; z < -3; z += 2.4) K.G.flat(32.3, z, 32.45, z + 1.2, 0.013, YEL, true);
  K.sign({ text: 'זהירות! מלגזה', x: 32.4, z: -1.7, y: 0.001, w: 2.6, h: 0.55, yaw: PI, flat: true, bg: '#c0392b' });
  K.prop('fork', [31, -16, 0], (g) => {
    const y = m('flat', '#f2a705', { gloss: 0.4 });
    g.box(0, 0.22, 0.25, 1.2, 0.55, 1.7, y, { bev: 0.1, bottom: true }); g.box(0, 0.5, 1.0, 1.22, 0.55, 0.45, y, { bev: 0.12 }); g.box(0, 0.62, 1.225, 1.0, 0.18, 0.02, HAZ);
    for (const s of [-1, 1]) { for (const z of [-0.35, 0.82]) { g.ball(s * 0.62, 0.28, z, 0.13, 0.28, 0.28, BLACK, 14, 10); g.ball(s * 0.72, 0.28, z, 0.05, 0.12, 0.12, STEEL, 10, 6); } for (const z of [-0.3, 0.72]) g.rod([s * 0.52, 0.75, z], [s * 0.52, 2.15, z], 0.035, DARK, 5); g.rod([s * 0.4, 0.1, -0.68], [s * 0.4, 2.5, -0.68], 0.05, DARK, 6); }
    g.box(0, 2.14, 0.2, 1.16, 0.07, 1.14, DARK, { bottom: true }); g.cyl(0, 2.21, 0.5, 0.08, 0.06, 0.12, m('flat', '#ffb020', { glow: 1 }), 8);
    g.box(0, 0.77, 0.55, 0.5, 0.12, 0.45, DARK, { bev: 0.03 }); g.box(0, 0.89, 0.76, 0.5, 0.5, 0.1, DARK, { bev: 0.04 }); g.rod([0, 0.77, -0.15], [0, 1.15, 0.02], 0.03, DARK, 6); g.ball(0, 1.17, 0.03, 0.19, 0.025, 0.19, BLACK, 10, 4);
    for (const s of [-1, 1]) g.box(s * 0.35, 0.78, -0.58, 0.14, 0.1, 0.02, m('flat', '#fff4c4', { glow: 1 }), { bottom: true });
  });
  K.prop('forks', [31, -16, 0], (g) => { g.box(0, 0.12, -0.76, 1.0, 0.6, 0.06, DARK); for (const s of [-1, 1]) { g.box(s * 0.28, 0.04, -1.36, 0.14, 0.07, 1.18, STEEL, { bottom: true }); g.box(s * 0.28, 0.04, -0.8, 0.14, 0.7, 0.06, STEEL); } });
  K.prop('pallet', [31, -17.36, 0], (g) => { for (const x of [-0.5, 0, 0.5]) g.box(x, 0, 0, 0.14, 0.11, 1.0, WOOD); for (let i = 0; i < 5; i++) g.box(0, 0.11, -0.42 + i * 0.21, 1.16, 0.035, 0.16, WOOD, { bottom: true }); crate(g, 0, 0.145, 0, 0.95, 0.72, 0.82); g.box(0.18, 0.42, -0.425, 0.3, 0.2, 0.008, WHITE); });
  // שלטים וקישוט
  K.sign({ text: 'מחסן 228 · נמל', x: 18.5, z: -20.9, y: 7.0, w: 8, h: 1.1, yaw: PI, bg: '#1f4f6b', frame: '#ffffff' });
  K.sign({ text: 'בטיחות: קסדה, אפוד, ולא לשבת על המלגזה', x: 10, z: -0.12, y: 2.9, w: 6.4, h: 0.55, yaw: 0, bg: '#f2b705', fg: '#23282e' });
  K.sign({ text: 'יציאה', x: 4, z: -0.12, y: 3.4, w: 1.2, h: 0.36, yaw: 0, bg: '#1f7a4a' });
  K.sign({ text: '← המשרד של יעקב', x: 0.12, z: -1.6, y: 2.45, w: 2.0, h: 0.34, yaw: PI / 2, bg: '#1f3f6b' });
  K.sign({ text: 'לחדר הבקרה ↑', x: 0.12, z: -9, y: 2.75, w: 2.0, h: 0.34, yaw: PI / 2, bg: '#1f3f6b' });
  for (const [x, z] of [[1, -13], [28.5, -1], [28.5, -19.6], [36, -1]]) K.put([x, z, 0], 0.5, 0.5, 1, (g) => { g.cyl(0, 0, 0, 0.28, 0.28, 0.9, m('metal', '#2f6f9a'), 14, { top: DARK }); for (const y of [0.25, 0.62]) g.cyl(0, y, 0, 0.295, 0.295, 0.05, STEEL, 14, { noTop: true }); });
  K.put([8, -1.2, 0], 1.2, 0.9, 0.9, (g) => { for (const x of [-0.5, 0, 0.5]) g.box(x, 0, 0, 0.14, 0.11, 0.9, WOOD); crate(g, -0.15, 0.11, 0, 0.8, 0.7, 0.75); crate(g, 0.45, 0.11, 0, 0.35, 0.4, 0.5, CARD); });
  K.put([26.2, -1.3, 0], 2.2, 1.0, 1.2, (g) => { for (let i = 0; i < 3; i++) crate(g, -0.7 + i * 0.72, 0, 0, 0.68, 0.6, 0.7, i % 2 ? CARD : WOOD); crate(g, -0.34, 0.6, 0, 0.62, 0.55, 0.6, CARD); });
  K.rope([[29.2, -2], [29.2, -0.9]], { color: '#c0392b' });
  // שביל הולכי רגל צבוע, מהכניסה אל אמצע המחסן
  for (const x of [2.7, 5.2]) K.G.flat(x, -12.4, x + 0.12, -0.3, 0.013, m('flat', '#2e9e5b'), true);
  for (let z = -11.6; z < -1; z += 1.4) K.G.flat(3.7, z, 4.3, z + 0.5, 0.013, WHITE, true);
  // ארגז מנוע גדול, חבילה תחת ברזנט ועגלת משטחים ידנית
  K.put([25.3, -16.2, 0.2], 2.2, 1.5, 1.6, (g) => { for (const x of [-0.9, 0, 0.9]) g.box(x, 0, 0, 0.2, 0.14, 1.5, WOOD); crate(g, 0, 0.14, 0, 2.1, 1.35, 1.4); g.box(-0.35, 0.75, -0.72, 0.8, 0.34, 0.008, WHITE); g.box(-0.35, 0.86, -0.727, 0.6, 0.07, 0.004, RED); });
  K.put([7.8, -10.6, -0.3], 2.0, 1.2, 1.3, (g) => { const t = m('fabric', '#4f6b3f'); g.box(0, 0, 0, 1.9, 0.85, 1.15, t, { bev: 0.2 }); g.ball(-0.3, 0.85, 0, 0.6, 0.35, 0.5, t, 10, 6); for (const x of [-0.6, 0.5]) g.box(x, 0, 0, 0.05, 0.9, 1.18, m('fabric', '#d8b13c')); });
  K.put([9.6, -9.2, 0.9], 0.6, 1.3, 1.1, (g) => { const c = m('flat', '#c0392b', { gloss: 0.4 }); for (const x of [-0.2, 0.2]) g.box(x, 0.05, -0.2, 0.14, 0.08, 1.0, c, { bev: 0.02 }); g.box(0, 0.05, 0.36, 0.56, 0.4, 0.2, c, { bev: 0.03 }); g.rod([0, 0.4, 0.4], [0, 1.1, 0.62], 0.028, DARK, 6); g.rod([-0.16, 1.1, 0.62], [0.16, 1.1, 0.62], 0.025, BLACK, 6); });
  // קיר הכניסה: צמיגים, מטפים, ארון עזרה ראשונה ולוח כלים
  for (const [x, n] of [[14.5, 4], [15.6, 3]]) K.put([x, -0.75, 0], 0.95, 0.95, n * 0.3, (g) => { for (let i = 0; i < n; i++) { g.cyl(0, i * 0.3, 0, 0.45, 0.45, 0.27, BLACK, 16, { top: m('flat', '#2b2f33') }); g.cyl(0, i * 0.3 + 0.27, 0, 0.19, 0.19, 0.012, STEEL, 12); } });
  for (const x of [1.4, 7, 18.4]) K.put([x, -0.3, 0], 0.3, 0.3, 1.1, (g) => { g.cyl(0, 0.25, 0, 0.12, 0.12, 0.55, m('flat', '#d02a1e', { gloss: 0.6 }), 12); g.cyl(0, 0.8, 0, 0.04, 0.03, 0.1, DARK, 8); g.rod([0, 0.86, 0], [0.14, 0.7, -0.06], 0.014, BLACK, 4); g.box(0, 1.15, 0.2, 0.36, 0.36, 0.02, RED, { bottom: true }); });
  K.board(K.wall('s', 26, 0.02), { w: 2.6, h: 1.2, y: 0.95 });
  K.sign({ text: 'לוח הכלים של המחסן\nמי שלקח את הפטיש — שיחזיר\nזה אתה, מנשה', x: 11, z: -0.16, y: 1.06, w: 2.4, h: 1.0, yaw: 0, bg: '#f7f3e4', fg: '#23282e' });
  K.shelf(K.wall('s', 16.5, 0.25), { kind: 'lockers', w: 3.2, h: 2.0, d: 0.45 });
  K.sign({ text: '228', x: 0.12, z: -14.5, y: 4.4, w: 4.2, h: 2.0, yaw: PI / 2, bg: '#1f4f6b', frame: '#f2b705', fg: '#ffffff' });
  void R;
}

function furnishOffice(K) {
  const d = K.desk([-3.9, -3.1, PI / 2], { w: 2.3, d: 0.95, chair: null, pc: false, papers: false, color: '#8a5a33' });
  // על השולחן: יומן המשמרת פתוח, ערמות, חותמת, טלפון
  K.put([-3.9, -3.1, PI / 2], 0, 0, 0, (g) => {
    g.box(0, 0.76, -0.14, 0.72, 0.025, 0.46, m('leather', '#6b2f24'), { bev: 0.008 }); for (const s of [-1, 1]) { g.box(s * 0.17, 0.785, -0.14, 0.32, 0.018, 0.42, PAPER, { bev: 0.004 }); for (let i = 0; i < 7; i++) g.box(s * 0.17 + (i % 3) * 0.01, 0.804, -0.29 + i * 0.05, 0.25 - (i % 3) * 0.04, 0.001, 0.008, m('flat', '#31477a')); } g.box(0, 0.79, -0.14, 0.012, 0.02, 0.42, DARK);
    for (const [x, z, n, c] of [[-0.86, 0.1, 7, '#e9e2cc'], [0.82, -0.12, 5, '#d8b45a'], [0.92, 0.22, 9, '#e9e2cc']]) for (let i = 0; i < n; i++) g.box(x + ((i * 7) % 3 - 1) * 0.015, 0.76 + i * 0.022, z, 0.26, 0.02, 0.33, m('flat', i % 4 === 3 ? '#9fc0d8' : c));
    g.box(-0.55, 0.76, -0.24, 0.1, 0.05, 0.07, DARK); g.cyl(-0.55, 0.81, -0.24, 0.022, 0.03, 0.09, m('veneer', '#7a5233'), 8);
    g.box(0.52, 0.76, 0.14, 0.24, 0.07, 0.2, BLACK, { bev: 0.02 }); g.box(0.52, 0.83, 0.14, 0.27, 0.05, 0.07, BLACK, { bev: 0.02, bottom: true });
    g.cyl(0.48, 0.76, -0.3, 0.045, 0.04, 0.11, m('flat', '#2f6f9a'), 10); for (let i = 0; i < 4; i++) g.rod([0.48, 0.8, -0.3], [0.45 + i * 0.022, 0.98, -0.32 + (i % 2) * 0.03], 0.006, i % 2 ? RED : DARK, 4);
  });
  K.prop('sig', [-3.71, -2.92, PI / 2], (g) => { let p = [-0.1, 0, 0]; for (let i = 1; i <= 12; i++) { const q = [-0.1 + i * 0.017, 0, Math.sin(i * 1.9) * 0.022 - (i > 9 ? 0.02 : 0)]; g.rod(p, q, 0.0045, m('flat', '#1537a0'), 3); p = q; } }); K.S.props[K.S.props.length - 1].y = 0.808;
  K.chair([-5.9, -3.1, PI / 2], { kind: 'office', color: '#3a4a3a' });
  K.chair([-2.0, -4.6, -0.7], { kind: 'wood' });
  // שולחן הקפה: קומקום, כוסות, סוכר ועוגיות
  K.put([-5.4, -5.55, PI], 2.0, 0.6, 0.9, (g) => {
    g.box(0, 0, 0, 2.0, 0.86, 0.56, m('veneer', '#7a5233'), { front: m('drawers', '#9a6b42', { scale: 0.6 }) }); g.box(0, 0.86, 0, 2.06, 0.05, 0.6, m('marble', '#d9d4c8'), { bev: 0.01 });
    g.cyl(-0.65, 0.91, 0, 0.14, 0.11, 0.26, m('metal', '#d8dee2', { gloss: 0.9 }), 14); g.ball(-0.65, 1.18, 0, 0.1, 0.05, 0.1, DARK, 10, 5); g.rod([-0.52, 1.0, 0], [-0.38, 1.14, 0], 0.025, STEEL, 6); g.rod([-0.78, 1.14, 0], [-0.8, 0.98, 0], 0.022, BLACK, 6);
    ['#c0392b', '#2f6f9a', '#f1efe8', '#4f8a63', '#d8b13c', '#7a5aa0', '#e07a24'].forEach((c, i) => g.cyl(-0.2 + (i % 4) * 0.14, 0.91, -0.1 + Math.floor(i / 4) * 0.18, 0.042, 0.048, 0.1, m('flat', c, { gloss: 0.6 }), 10, { top: m('flat', '#3a2618') }));
    g.cyl(0.55, 0.91, 0.02, 0.08, 0.08, 0.18, m('flat', '#e9eef0', { gloss: 0.8 }), 10, { top: RED }); g.cyl(0.82, 0.91, 0, 0.16, 0.14, 0.04, m('flat', '#f1efe8'), 14); for (let i = 0; i < 7; i++) g.cyl(0.82 + Math.cos(i * 0.9) * 0.08 * (i < 6 ? 1 : 0), 0.95 + (i === 6 ? 0.025 : 0), Math.sin(i * 0.9) * 0.08 * (i < 6 ? 1 : 0), 0.045, 0.045, 0.025, m('flat', '#c98f4a'), 8);
  });
  K.prop('cup', [-4.7, -5.3, 0], (g) => { g.cyl(0, 0, 0, 0.042, 0.05, 0.11, m('flat', '#f1efe8', { gloss: 0.6 }), 12, { top: m('flat', '#4a2f1c') }); g.rod([0.045, 0.085, 0], [0.08, 0.06, 0], 0.01, WHITE, 4); g.rod([0.08, 0.06, 0], [0.045, 0.03, 0], 0.01, WHITE, 4); }); K.S.props[K.S.props.length - 1].y = 0.91;
  K.sign({ text: 'קפה — אצל יעקב. רכילות — חינם', x: -5.4, z: -5.9, y: 1.45, w: 1.8, h: 0.34, yaw: PI, bg: '#6b4a30', fg: '#fff2d8' });
  // לוח מפתחות
  K.put(K.wall('n', 4.4, 0.02), 0, 0, 0, (g) => { g.box(0, 1.15, 0, 1.2, 0.8, 0.05, WOOD, { bottom: true, ao: 1 }); for (let i = 0; i < 15; i++) { const x = -0.44 + (i % 5) * 0.22, y = 1.72 - Math.floor(i / 5) * 0.24; g.box(x, y, -0.035, 0.02, 0.02, 0.04, DARK); if (i === 7) continue; g.box(x, y - 0.1, -0.04, 0.012, 0.1, 0.006, STEEL); g.box(x, y - 0.17, -0.04, 0.08, 0.07, 0.012, m('flat', ['#c0392b', '#2f6f9a', '#f2b705', '#4f8a63', '#e9e6de'][(i * 3) % 5])); } });
  K.sign({ text: 'מפתחות — לחתום!', x: -2.52, z: -5.9, y: 1.98, w: 1.2, h: 0.24, yaw: PI, bg: '#23282e' });
  K.prop('key', [-2.52, -5.86, 0], (g) => { g.box(0, -0.1, 0, 0.014, 0.1, 0.008, STEEL, { bottom: true }); g.box(0, -0.17, 0, 0.08, 0.07, 0.014, m('flat', '#f2b705'), { bottom: true }); }); K.S.props[K.S.props.length - 1].y = 1.48;
  // קיר התמונות של האוניות, מעל המסך בקיר המערבי
  [['שחף · 1994', '#bfe0f0', '#23323d'], ['יונה · בסערה', '#8d9aa6', '#7a2f2a'], ['תמר · הפלגת בכורה', '#f2d3a0', '#1f4f6b']].forEach(([n, sky, hull], i) => K.picture(K.wall('w', 0.85 + i * 1.3, 0.02), { w: 1.0, h: 0.66, y: 2.25, draw: shipPic(n, sky, hull), kind: 'ship' + i }));
  [['דולפין · הגדולה', '#cfe8d8', '#3a4a3a'], ['אילה · 2003', '#e8c9c0', '#5a2a22']].forEach(([n, sky, hull], i) => K.picture(K.wall('w', 4.45, 0.02), { w: 0.9, h: 0.6, y: 1.05 + i * 0.85, draw: shipPic(n, sky, hull), kind: 'ship' + (3 + i) }));
  K.tv(K.wall('w', 1.55, 0.03), { w: 1.7, h: 1.05, y: 1.08, id: 'portmon', fps: 6, px: 640, draw: (g, w, h, t, R) => (R && R.portTape ? tapeCam(g, w, h, t, R.portTape) : ((R && R.portMon) ? manCam : yardCam)(g, w, h, t)) });
  K.shelf(K.wall('s', 1.3, 0.2), { kind: 'files', w: 1.6, h: 1.5 }); K.shelf(K.wall('s', 3.1, 0.2), { kind: 'books', w: 1.4, h: 2.0 });
  K.clock(K.wall('e', 2.0, 0.02), { y: 2.35 });
  // אפוד וקסדה על קולב
  K.put(K.wall('s', 5.6, 0.1), 0, 0, 0, (g) => { g.box(0, 1.75, 0, 0.9, 0.06, 0.04, WOOD); g.box(-0.2, 1.1, -0.04, 0.4, 0.62, 0.06, m('fabric', '#f2b705'), { bev: 0.03, bottom: true }); g.box(-0.2, 1.3, -0.075, 0.41, 0.05, 0.005, STEEL); g.ball(0.25, 1.72, -0.1, 0.16, 0.12, 0.17, m('flat', '#e9e6de', { gloss: 0.6 }), 10, 6); });
  K.plant([-0.55, -5.5, 0], { s: 0.9 });
  K.rug(-3.6, -3.1, 3.6, 2.8, { color: '#b98a6a' });
  K.S.deskSpots = d;
}

function furnishStairs(K) {
  K.sign({ text: 'חדר בקרה — קומה 2', x: -3.5, z: -20.9, y: 2.3, w: 2.6, h: 0.45, yaw: PI, bg: '#1f3f6b' });
  K.shelf(K.wall('w', 3, 0.28), { kind: 'lockers', w: 3.2, h: 1.9, d: 0.5 });
  K.bench(K.wall('w', 8, 0.35), { n: 4, color: '#2f5d7c' });
  K.vending(K.wall('w', 12, 0.42), { color: '#1f5f8a' });
  K.board(K.wall('n', 2.2, 0.02), { w: 2.0, h: 1.0, y: 0.95 });
  K.sign({ text: 'סידור משמרות\nבוקר: יעקב · צהריים: יעקב\nלילה: מי שאיחר', x: -4.8, z: -20.85, y: 0.99, w: 1.9, h: 0.92, yaw: PI, bg: '#f7f3e4', fg: '#23282e' });
  // קיר האפודים, ועליו קסדות לפי צבע; ופינת קפה של המשמרת
  K.put(K.wall('w', 5.9, 0.12), 0, 0, 0, (g) => { g.box(0, 1.82, 0, 2.0, 0.1, 0.05, WOOD, { bottom: true }); ['#f2b705', '#e8622a', '#f2b705', '#7fc241'].forEach((c, i) => { const x = -0.75 + i * 0.5; g.box(x, 1.12, -0.05, 0.38, 0.62, 0.08, m('fabric', c), { bev: 0.03, bottom: true }); for (const y of [1.28, 1.46]) g.box(x, y, -0.094, 0.385, 0.05, 0.006, m('flat', '#eef2f4', { gloss: 0.7 })); g.ball(x, 2.0, -0.02, 0.15, 0.11, 0.16, m('flat', ['#e9e6de', '#f2b705', '#2f6f9f', '#d9502d'][i], { gloss: 0.6 }), 10, 6); }); });
  K.cooler(K.wall('e', 14, 0.3));
  K.put([-6.3, -7, 0], 0.7, 0.5, 0.6, (g) => { g.ball(0.2, 0.52, 0, 0.17, 0.13, 0.18, m('flat', '#e9e6de', { gloss: 0.5 }), 10, 6); g.box(0, 0, 0, 0.7, 0.44, 0.45, WOOD, { bev: 0.02 }); });
  K.prop('helmet', [-6.48, -7, 0], (g) => { const c = m('flat', '#f2b705', { gloss: 0.6 }); g.ball(0, 0.08, 0, 0.17, 0.13, 0.18, c, 10, 6); g.cyl(0, 0.04, 0, 0.21, 0.21, 0.02, c, 12); }); K.S.props[K.S.props.length - 1].y = 0.44;
  K.prop('can', [-6.14, -18, 0], (g) => { g.cyl(0, 0, 0, 0.05, 0.05, 0.16, m('metal', '#e07a24', { gloss: 0.8 }), 10, { top: STEEL }); }); K.S.props[K.S.props.length - 1].y = 0.3;
  K.sign({ text: 'קסדות — לא לקחת הביתה', x: -6.9, z: -7, y: 1.25, w: 1.4, h: 0.26, yaw: PI / 2, bg: '#f2b705', fg: '#23282e' });
}

// החלון הגדול אל המזחים: עגורנים, אוניות ומכולות, לפי שעת המשחק
function pierView(g, w, h, t, R) {
  const tod = R && R.tod ? R.tod() : 12, night = tod < 5.6 || tod > 19.2;
  const sky = g.createLinearGradient(0, 0, 0, h * 0.5); sky.addColorStop(0, night ? '#0a1230' : '#5f9fd6'); sky.addColorStop(1, night ? '#26305a' : '#dcecf4'); g.fillStyle = sky; g.fillRect(0, 0, w, h * 0.5);
  g.fillStyle = night ? '#0d2233' : '#2f7493'; g.fillRect(0, h * 0.46, w, h * 0.54);
  g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 2; for (let i = 0; i < 26; i++) { const y = h * (0.5 + ((i * 37) % 30) / 100), x = (i * 131 + t * 9) % w; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 24, y); g.stroke(); }
  const ship = (x, y, k, hull) => { g.fillStyle = hull; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 260 * k, y); g.lineTo(x + 232 * k, y + 36 * k); g.lineTo(x + 24 * k, y + 36 * k); g.fill(); g.fillStyle = '#eee9dc'; g.fillRect(x + 200 * k, y - 40 * k, 40 * k, 40 * k); g.fillStyle = '#c0392b'; g.fillRect(x + 212 * k, y - 62 * k, 14 * k, 22 * k); ['#c8862c', '#4f8a63', '#a83b30', '#2f6f9a', '#d8b13c'].forEach((c, i) => { g.fillStyle = c; g.fillRect(x + (24 + i * 34) * k, y - (18 + (i % 2) * 16) * k, 32 * k, (18 + (i % 2) * 16) * k); }); };
  ship(((t * 7) % (w + 300)) - 280, h * 0.5, 0.55, '#23323d'); ship(w * 0.5, h * 0.64, 1.0, '#7a2f2a');
  // המזח, ערמות מכולות ועגורנים
  g.fillStyle = night ? '#2a2f34' : '#8d9296'; g.fillRect(0, h * 0.8, w, h * 0.2); g.fillStyle = '#f2b705'; g.fillRect(0, h * 0.8, w, h * 0.018);
  const cs = ['#a83b30', '#2f6f9a', '#4f8a63', '#c8862c', '#1f7f80']; for (let i = 0; i < 16; i++) { const x = w * 0.02 + (i % 8) * w * 0.052, y = h * (0.9 - Math.floor(i / 8) * 0.085); g.fillStyle = cs[(i * 3) % 5]; g.fillRect(x, y, w * 0.049, h * 0.08); }
  for (const [x, s] of [[0.56, 1], [0.8, 0.85]]) { const X = w * x, top = h * (0.8 - 0.66 * s); g.strokeStyle = '#e0a21a'; g.lineWidth = 9 * s; g.beginPath(); g.moveTo(X, h * 0.82); g.lineTo(X + 14, top); g.moveTo(X + 70 * s, h * 0.82); g.lineTo(X + 56 * s, top); g.moveTo(X - 120 * s, top); g.lineTo(X + 130 * s, top); g.stroke(); const hx = X - 60 * s + Math.sin(t * 0.3 + x * 9) * 40 * s; g.strokeStyle = '#222'; g.lineWidth = 2; g.beginPath(); g.moveTo(hx, top); g.lineTo(hx, top + 90 * s); g.stroke(); g.fillStyle = '#2f6f9a'; g.fillRect(hx - 24 * s, top + 90 * s, 48 * s, 24 * s); if (night) { g.fillStyle = '#ffd98a'; g.fillRect(X + 10, top - 8, 8, 8); } }
  g.strokeStyle = '#eef'; g.lineWidth = 2; for (let i = 0; i < 5; i++) { const x = (i * 197 + t * 24) % w, y = h * (0.1 + (i % 3) * 0.07) + Math.sin(t * 2 + i) * 4; g.beginPath(); g.moveTo(x - 9, y - 4); g.lineTo(x, y); g.lineTo(x + 9, y - 4); g.stroke(); }
}
function furnishControl(K) {
  K.screen({ x: -9.9, z: -17.5, y: 0.95, w: 6.2, h: 1.95, yaw: PI / 2, id: 'piers', fps: 5, px: 1024, draw: pierView });
  K.put([-9.9, -17.5, PI / 2], 0, 0, 0, (g) => { const f = m('flat', '#e8e6df'); for (let i = 0; i <= 4; i++) g.box(-3.1 + i * 1.55, 0.95, -0.02, 0.08, 1.95, 0.09, f); for (const y of [0.89, 2.88]) g.box(0, y, -0.03, 6.32, 0.09, 0.14, f, { bottom: true }); });
  // שולחן מסכים מעוקל מול החלון המערבי
  const seg = (x, z, yaw, i) => K.put([x, z, yaw], 1.8, 0.8, 0.95, (g) => {
    const c = m('flat', '#3a4756', { gloss: 0.3 }); g.box(0, 0.06, -0.1, 1.7, 0.66, 0.5, c, { bev: 0.02 }); g.box(0, 0.72, 0, 1.85, 0.06, 0.85, m('flat', '#1d252e', { gloss: 0.5 }), { bev: 0.015, bottom: true }); g.box(0, 0.78, -0.3, 1.8, 0.04, 0.14, c);
    for (const s of [-1, 1]) { g.box(s * 0.42, 0.82, -0.25, 0.05, 0.1, 0.05, DARK); g.box(s * 0.42, 0.9, -0.25, 0.72, 0.42, 0.04, BLACK, { back: m('screen', s > 0 ? '#9fe0ff' : '#b8ffcf', { glow: 0.8 }) }); }
    g.box(-0.2, 0.78, 0.18, 0.5, 0.02, 0.17, DARK, { top: m('keys', '#c9ced3') }); for (let k = 0; k < 8; k++) g.cyl(0.35 + (k % 4) * 0.1, 0.78, 0.08 + Math.floor(k / 4) * 0.12, 0.028, 0.028, 0.025, m('flat', ['#ff5a4a', '#5dff8f', '#ffd84c', '#6fc8ff'][(k + i) % 4], { glow: 0.8 }), 8);
  });
  seg(-8.3, -19.2, -PI / 2 + 0.42, 0); seg(-8.7, -17.45, -PI / 2, 1); seg(-8.3, -15.7, -PI / 2 - 0.42, 2);
  K.chair([-7.55, -17.45, -PI / 2], { kind: 'office' }); K.chair([-7.25, -19.0, -PI / 2 + 0.4], { kind: 'office' });
  // מכשיר הקשר
  K.put([-5.2, -20.45, PI], 1.5, 0.65, 0.8, (g) => { g.box(0, 0.7, 0, 1.5, 0.05, 0.65, WOOD, { bev: 0.01, bottom: true }); for (const x of [-0.68, 0.68]) g.box(x, 0, 0, 0.06, 0.7, 0.55, DARK); g.box(-0.2, 0.75, 0.08, 0.62, 0.3, 0.3, m('metal', '#4b5a48'), { bev: 0.02 }); for (let i = 0; i < 6; i++) g.box(-0.42 + i * 0.03, 0.82, -0.075, 0.012, 0.16, 0.005, BLACK); g.box(-0.02, 0.9, -0.075, 0.16, 0.07, 0.006, m('flat', '#ffcf66', { glow: 1 })); for (const x of [-0.08, 0.04]) g.cyl(x, 0.79, -0.09, 0.028, 0.028, 0.03, STEEL, 8); g.rod([0.06, 1.05, 0.18], [0.18, 1.8, 0.18], 0.008, STEEL, 4); g.rod([0.4, 0.75, -0.05], [0.4, 0.9, -0.05], 0.012, DARK, 5); g.ball(0.4, 0.94, -0.05, 0.05, 0.07, 0.05, BLACK, 8, 6); g.cyl(0.4, 0.75, -0.05, 0.08, 0.08, 0.02, DARK, 10); });
  K.sign({ text: 'ערוץ 12 — לדבר לאט וברור', x: -5.2, z: -20.9, y: 1.95, w: 1.9, h: 0.3, yaw: PI, bg: '#23282e' });
  // מכ"ם ומצלמת עגורן
  K.tv(K.wall('s', 3.4, 0.03), { w: 2.4, h: 1.5, y: 0.95, id: 'radar', fps: 12, px: 640, draw: radar });
  K.tv(K.wall('s', 6.2, 0.03), { w: 1.8, h: 1.15, y: 1.15, id: 'crane', fps: 10, draw: (g, w, h, t, R) => {
    const k = (R && R.portLever && R.portLever.k) || 0;
    g.fillStyle = '#a9c4d4'; g.fillRect(0, 0, w, h); g.fillStyle = '#2f7090'; g.fillRect(0, h * 0.66, w, h * 0.34); g.fillStyle = '#7d8286'; g.fillRect(0, h * 0.62, w * 0.45, h * 0.38);
    g.fillStyle = '#7a2f2a'; g.beginPath(); g.moveTo(w * 0.5, h * 0.64); g.lineTo(w, h * 0.64); g.lineTo(w * 0.96, h * 0.82); g.lineTo(w * 0.55, h * 0.82); g.fill();
    g.strokeStyle = '#e0a21a'; g.lineWidth = w * 0.015; g.beginPath(); for (const x of [0.22, 0.36]) { g.moveTo(w * x, h * 0.66); g.lineTo(w * x, h * 0.18); } g.moveTo(w * 0.08, h * 0.2); g.lineTo(w * 0.9, h * 0.2); g.stroke();
    const x = w * (0.2 + k * 0.52), y = h * (0.5 - Math.sin(k * PI) * 0.2); g.strokeStyle = '#222'; g.lineWidth = 2; g.beginPath(); g.moveTo(x, h * 0.2); g.lineTo(x, y); g.stroke(); g.fillStyle = '#4f8a63'; g.fillRect(x - w * 0.08, y, w * 0.16, h * 0.12); osd(g, w, h, t, 'עגורן 3 · מזח');
  } });
  // ידיות העגורן
  K.put([-4.6, -14.7, 0], 1.3, 0.6, 1.0, (g) => { g.box(0, 0, 0, 1.3, 0.85, 0.55, m('metal', '#56646e'), { bev: 0.03 }); g.box(0, 0.85, 0, 1.36, 0.06, 0.6, YEL, { bev: 0.015 }); for (const x of [-0.3, 0.3]) g.cyl(x, 0.91, 0.02, 0.11, 0.09, 0.07, BLACK, 12); g.cyl(0, 0.91, -0.15, 0.05, 0.05, 0.04, m('flat', '#ff4a3a', { glow: 0.8 }), 10); });
  for (const [id, x] of [['lever0', -4.9], ['lever1', -4.3]]) { K.prop(id, [x, -14.68, 0], (g) => { g.rod([0, 0, 0], [0, 0.3, 0], 0.022, STEEL, 6); g.ball(0, 0.33, 0, 0.06, 0.06, 0.06, id === 'lever0' ? RED : m('flat', '#2e7d32'), 10, 8); }); K.S.props[K.S.props.length - 1].y = 0.95; }
  // לוח רציפים, פינת קפה, ארון ותמונה
  K.sign({ text: 'לוח רציפים\nרציף 1 — יונה · 14:00\nרציף 2 — דולפין · ממתינה\nרציף 3 — תמר · פורקת תפוזים', x: -8.2, z: -14.1, y: 0.9, w: 2.2, h: 1.4, yaw: 0, bg: '#12303f', fg: '#ffd84c', fg2: '#e8f4f8' });
  K.kitchen(K.wall('n', 8.6, 0.32), { w: 2.0, upper: false, color: '#7f8f99' });
  K.shelf(K.wall('n', 0.9, 0.2), { kind: 'files', w: 1.4, h: 1.4 });
  K.put([-5.6, -17.5, 0], 0, 0, 0, (g) => g.flat(-1.4, -1.8, 1.4, 1.8, 0.012, m('carpet', '#27415a'), true));
  K.put([-9.4, -14.5, 0], 0.3, 0.3, 1.2, (g) => { g.cyl(0, 0, 0, 0.12, 0.14, 0.05, DARK, 10); g.rod([0, 0.05, 0], [0, 1.1, 0], 0.02, STEEL, 6); g.rod([0, 1.1, 0], [0.2, 1.22, 0], 0.07, m('metal', '#b88a3a'), 10); });
  // מעקה סביב פתח המדרגות
  K.put([0, 0, 0], 0, 0, 0, (g) => { for (let z = -20; z <= -14; z += 1.2) g.rod([-2.02, 0, z], [-2.02, 1.0, z], 0.025, STEEL, 6); for (const y of [0.55, 1.0]) g.rod([-2.02, y, -20], [-2.02, y, -14], 0.028, YEL, 6); });
  K.solid(-2.02, -17, 0.1, 6, 0, 1, { noShadow: true });
}

const DESK_JACOB = [-4.95, -3.1, PI / 2];
// יעקב נטען עם המראה שלו מהסיפור (data/story/npc_looks.json)
const JACOB = { id: 'yaakov', room: 'office', at: DESK_JACOB, name: 'יעקב', lines: ['קפה? אל תגיד לא, כבר מזגתי.', 'הפקיד מהמכס מחביא בייגלה במגירה השלישית. לא שמעת ממני.', 'אני לא מרכל. אני מעדכן.', 'ביומן שלי כתוב הכול. גם מי לא החזיר לי כוס.'] };
const FORK = { A: [31, -16, 0], B: [33.6, -3.2, PI], path: [[31, -13], [32.4, -10], [33.6, -7.5]] };
const CRANE = { x: [20, 27], z: -11, lift: 3.0 };

export default {
  id: 'port', style: 'yard',
  storeys: [
    { id: 'g', name: 'המחסן', y: 0, h: 3.2, rooms: [
      { id: 'warehouse', name: 'מחסן המכולות', r: [0, -21, 37, 0], h: 10, floor: m('concrete', '#8f9498'), wall: m('panel', '#b9c4ca'), dado: m('concrete', '#7d868c'), dadoH: 1.2, rail: m('hazard', '#ffffff'), base: null, ceil: m('metal', '#6d7880'), lampStep: 5.5,
        lamps: [4, 11, 18, 25, 32].flatMap((x) => [-16, -6].map((z) => ({ x, z, w: 0.9, d: 0.9, y: 9.1, round: true, power: 1.6, range: 7 }))), windows: [{ side: 'n', n: 6, w: 2.8, y0: 6.6, y1: 8.2 }, { side: 'e', n: 3, w: 2.8, y0: 6.6, y1: 8.2 }, { side: 's', a: 8, b: 26, y0: 4.4, y1: 6 }] },
      { id: 'office', name: 'המשרד של יעקב', r: [-7, -6, 0, 0], h: 3.2, style: 'wood', glass: [{ side: 'e', a: 0.5, b: 3.2, y0: 1.0, y1: 2.4 }], windows: [{ side: 's', a: 4.2, b: 4.9, y0: 2.2, y1: 2.7 }], lamps: [{ x: -4.6, z: -3.1, w: 0.5, d: 0.5, y: 2.6, round: true, power: 1.2 }, { x: -1.5, z: -3, w: 1.2, d: 0.3, power: 0.8 }] },
      { id: 'stairs', name: 'מבוא המדרגות', r: [-7, -21, 0, -6], h: 3.6, floor: m('terrazzo', '#a9b0b4'), wall: m('plaster', '#dfe5e8'), dado: m('plaster', '#2f5d7c'), dadoH: 1.2, ceil: m('panel', '#e6e9ea'), ceilHole: [-1.9, -20, -0.15, -14], link: 'control', lamps: 'strip' },
    ], doors: [
      { at: [4, 0], w: 3, h: 3.0, kind: 'slide' },
      { at: [0, -1.6], w: 1.3, color: '#2f5d7c' },
      { at: [0, -9], w: 2.2, h: 2.6, kind: 'open' },
    ], stairs: [{ r: [-1.9, -20, -0.15, -14], dir: 'n', rise: 3.6, room: 'stairs' }] },
    { id: 'up', name: 'קומה 2', y: 3.6, h: 3.2, horizon: 10, rooms: [
      { id: 'control', name: 'חדר הבקרה', r: [-10, -21, 0, -14], h: 3.3, style: 'tech', floor: m('carpet', '#34485c'), wall: m('plaster', '#8fa3b5'), dado: m('veneer', '#5a4030'), dadoH: 0.8, ceil: m('panel', '#b9c2c9'), floorHole: [-1.9, -20, -0.15, -14], link: 'stairs', windows: [{ side: 'n', a: 0.6, b: 3.2, y0: 0.95, y1: 2.6 }], lamps: 'spot' },
    ], doors: [] },
  ],
  furnish: { warehouse: furnishWarehouse, office: furnishOffice, stairs: furnishStairs, control: furnishControl },
  anchors: {
    port_office_desk: { room: 'office', at: [-2.85, -3.1], yaw: -PI / 2 },
    port_yaakov: { room: 'office', at: [DESK_JACOB[0], DESK_JACOB[1]], yaw: PI / 2 },
    port_monitor: { room: 'office', at: [-5.6, -1.55], yaw: -PI / 2 },
  },
  people: [
    { id: 'driver', role: 'worker', v: 3, room: 'warehouse', at: { x: 31, z: -15.5, yaw: 0, sit: true, seatH: 0.86 }, name: 'המלגזן' },
    { id: 'scanman', role: 'clerk', v: 1, room: 'warehouse', at: [12, -6.6, PI], name: 'פקיד המכס', lines: ['אצלי כל מכולה מספרת את האמת. אחרי סריקה.', 'בייגלה? איזה בייגלה? מי אמר לך?'] },
    { id: 'loader', role: 'worker', v: 1, room: 'warehouse', roam: [[5, -12.8], [13, -12.8], [17, -14], [9, -9]], name: 'הסבל', lines: ['ארגז שכתוב עליו "שביר" — תמיד הכי כבד.', 'המנוף עושה את העבודה. אני עושה את הפרצוף.'] },
    { id: 'foreman', role: 'worker', v: 2, room: 'warehouse', at: [17.2, -9.6, PI / 2], do: 'point', name: 'מנהל העבודה', lines: ['עוד קצת ימינה… לא ההוא ימינה, הימינה שלי!'] },
    { id: 'trucker', role: 'visitor', v: 2, room: 'warehouse', at: [23.6, -3.4, -PI / 2], name: 'נהג המשאית', lines: ['אני מחכה פה מאתמול. יעקב כבר הגיש לי שבעה קפה.'] },
    { id: 'tech', role: 'tech', v: 1, room: 'control', at: { x: -7.55, z: -17.45, yaw: -PI / 2, sit: true }, do: 'type', name: 'טכנאי המכ"ם', lines: ['הנקודה הקטנה הזאת? או אונייה, או פירור על המסך.'] },
    { id: 'officer', role: 'officer', v: 2, room: 'control', at: [-5, -19.4, 0], name: 'קצין הנמל', lines: ['אונייה לא חונים. אונייה מעגנים. ובסבלנות.'] },
  ],
  actions: [
    { id: 'crane', room: 'warehouse', at: [15.9, -8], r: 1.5, text: 'להפעיל את המנוף', sub: 'להעביר את המכולה', when: (R) => !R.portCrane.busy, run: (R) => R.portCrane.move() },
    { id: 'scan', room: 'warehouse', at: [13.3, -4.2], r: 1.7, text: 'לסרוק מכולה — מה בפנים?', run: (R) => R.menu('מה בפנים?', CONTENTS.map((c, i) => ({ label: c.label, item: { verb: 'לסרוק', art: [{ kind: 'container', c: '#c8452f', t: '4471' }, { kind: 'container', c: '#2f7fc4', t: '207' }, { kind: 'container', c: '#3f8f4a', t: '9003' }, { kind: 'crate2' }][i] }, run: () => R.portDoScan(i) }))) },
    { id: 'weigh', room: 'warehouse', at: [20.8, -4.3], r: 1.7, text: 'לשקול', run: (R) => R.menu('על המשקל', [{ label: 'את עצמי', item: { verb: 'לשקול', art: { kind: 'person' } }, run: () => R.portWeigh(72.4, 'המשקל אומר 72.4. יעקב אומר: "לפני הקפה"') }, { label: 'את הארגז שכתוב עליו "נוצות"', item: { name: 'הארגז "נוצות"', verb: 'לשקול', art: { kind: 'crate2' } }, run: () => R.portWeigh(340, '340 ק"ג נוצות. מישהו פה לא אומר את כל האמת') }, { label: 'ברווז גומי אחד', item: { verb: 'לשקול', art: { kind: 'ducks' } }, run: () => R.portWeigh(0.1, '100 גרם. כפול 3,400 ברווזים — תעשה לבד') }]) },
    { id: 'forkhorn', room: 'warehouse', at: [28.6, -8], r: 1.8, text: 'לצפצף למלגזן', run: (R) => R.portHonk() },
    { id: 'helmet', room: 'stairs', at: [-5.6, -7], r: 1.2, text: (R) => (R.portHelmet ? 'להחזיר את הקסדה' : 'לקחת קסדה'), run: (R) => R.portHat() },
    { id: 'drink', room: 'stairs', at: [-5.6, -18], r: 1.2, text: 'מכונת השתייה — תפוזים קר', sub: '₪6', run: (R) => R.portDrink() },
    { id: 'deal', room: 'warehouse', at: [2.2, -3.2], r: 1.5, text: 'מסוף הנמל — לקנות או לנהל', run: (R) => { R.ctx.api('ui').openPhone('bizinfo', { id: 'co_port', title: 'מסוף הנמל' }); } },
    { id: 'sign', room: 'office', at: [-2.85, -3.1], r: 1.0, text: 'לחתום ביומן המשמרת', run: (R) => R.portSign() },
    { id: 'coffee', room: 'office', at: [-3.6, -4.7], r: 1.3, text: 'קפה עם יעקב', sub: 'חינם, כולל רכילות', run: (R) => R.portCoffee() },
    { id: 'key', room: 'office', at: [-2.4, -5.0], r: 1.0, text: (R) => (R.portKeyOut ? 'להחזיר את המפתח' : 'לקחת מפתח מהלוח'), run: (R) => R.portKey() },
    { id: 'radio', room: 'control', at: [-5.0, -19.8], r: 1.5, text: 'לדבר בקשר עם אונייה', run: (R) => R.menu('למי קוראים?', [{ label: 'האונייה "יונה"', run: () => R.portRadio('יונה', 'כאן יונה. אנחנו בדרך, רק מחכים שהטבח יסיים את הצ׳ולנט') }, { label: 'האונייה "דולפין"', run: () => R.portRadio('דולפין', 'כאן דולפין. איזה רציף? השלישי משמאל? שלכם או שלנו?') }, { label: 'הסירה "שחף"', run: () => R.portRadio('שחף', 'כאן שחף. תפסנו דג. גדול. לא, יותר קטן מזה') }]) },
    { id: 'lever', room: 'control', at: [-4.6, -15.6], r: 1.4, text: 'להזיז את ידית העגורן', run: (R) => R.portPull() },
    { id: 'radarlook', room: 'control', at: [-6.6, -15.3], r: 1.2, text: 'להביט במכ"ם', run: (R) => { R.redraw('radar'); return `ארבעה כלי שיט במפרץ. ${R.portTalk ? '"' + R.portTalk + '" עונה בקשר' : 'ואחד מהם מסתובב במעגלים כבר שעה'}`; } },
  ],
  async start(R) {
    const looks = await R.ctx.data.json('story/npc_looks.json').catch(() => null), lk = looks && looks.characters && looks.characters.yaakov;
    await R.addPerson(lk ? { ...JACOB, look: { ...lk, id: 'yaakov' } } : { ...JACOB, role: 'worker', v: 4 });
    R.portMon = false; R.portTalk = null; R.portKg = 0; R.portScan = null; R.portKeyOut = false; R.portLever = { on: false, k: 0 };
    R.portTape = null;
    R.port = { monitor(on = true, tape = null) { R.portMon = !!on; R.portTape = tape; R.redraw('portmon'); }, redraw() { R.redraw('portmon'); }, tape: TAPE };
    const P = R.props, T = R.t;
    if (P.sig) P.sig.scale.setScalar(R.mem.signed ? 1 : 0.001);
    // המנוף: מוריד את הוו, מרים, מזיז ומניח
    const C = (R.portCrane = { x: CRANE.x[0], z: CRANE.z, hy: 6.2, at: 0, busy: false, q: [] });
    C.move = () => {
      if (C.busy) return; C.busy = true; R.sfx('ding', { volume: 0.5 });
      const from = CRANE.x[C.at], to = CRANE.x[1 - C.at];
      C.q = [{ x: from, hy: 3.45, s: 2 }, { hy: 3.45 + CRANE.lift, s: 2.2, grab: true }, { x: to, s: 3.5 }, { hy: 3.45, s: 2.2 }, { hy: 6.2, s: 2, drop: true }];
      C.i = 0; C.t = 0; C.from = null; R.toast('המנוף יוצא לדרך. זוזו, זוזו!', 'info', 2600);
    };
    R.portDoScan = (i) => {
      R.portScan = 'busy'; R.redraw('scan'); R.sfx('ding', { volume: 0.4 });
      if (P.scanbox) { P.scanbox.position.x = 11.2; R.slide('scanbox', { x: 12.8, z: -5.2 }, 2.4); }
      R.after(2.5, () => { R.portScan = i; R.redraw('scan'); R.sfx('ding', { volume: 0.7 }); R.toast(CONTENTS[i].r, 'info', 5200); });
    };
    R.portWeigh = (kg, line) => {
      const t0 = T(); const stop = R.every(0.12, () => { const k = Math.min(1, (T() - t0) / 1.6); R.portKg = kg * k + (k < 1 ? Math.sin(k * 30) * kg * 0.08 * (1 - k) : 0); R.redraw('scale'); if (k >= 1) { stop(); R.toast(line, 'info', 5200); } });
    };
    R.portSign = () => {
      if (R.mem.signed) return 'כבר חתמת. יעקב: "פעמיים זה כבר ספר"';
      R.work(1.6, 'חותם ביומן…', () => { R.mem.signed = 1; if (P.sig) P.sig.scale.setScalar(1); R.say('yaakov', 'יפה. כתב ברור! פעם ראשונה השנה.'); });
    };
    R.portCoffee = () => {
      const J = R.people.get('yaakov'); if (!J || R.portBrew) return 'רגע, הקומקום עוד עובד';
      R.portBrew = true; R.say(J, 'שב, שב. כלומר תעמוד. אני מוזג.');
      R.people.go(J, [-5.4, -4.75, 0], () => { J.anim.point(true); R.sfx('ding', { volume: 0.3 }); R.after(1.6, () => { J.anim.point(false); if (P.cup) { P.cup.position.set(-4.7, 0.91, -5.3); R.slide('cup', { x: -3.45, y: 0.76, z: -2.45 }, 1.6); } R.people.go(J, DESK_JACOB, () => { R.portBrew = false; const g = ['שמעת? הקצין למעלה מדבר עם שחף. עם הציפור, לא עם הסירה.', 'המלגזן החנה פעם בתוך מכולה. הגיע עד קפריסין.', 'זאב? עובר פה כל שישי. שותה, שואל שאלה אחת, והולך.', 'אל תספר לאף אחד: נהג המשאית בעצם לא מחכה לשום דבר. הוא אוהב את הקפה.']; R.mem.cups = (R.mem.cups || 0) + 1; R.say(J, g[(R.mem.cups - 1) % g.length], 5.5); }); }); });
    };
    R.portHelmet = false;
    R.portHat = () => {
      R.portHelmet = !R.portHelmet; R.sfx('ding', { volume: 0.3 });
      if (R.portHelmet) { R.carry('helmet'); return 'קסדה צהובה. מתאימה לך. יעקב יבקש אותה בחזרה'; }
      R.carry(null, { at: { x: -6.48, y: 0.44, z: -7 } }); return 'הקסדה חזרה למקום';
    };
    R.portDrink = () => {
      if (!R.pay(6, 'drink')) return; R.sfx('ding', { volume: 0.5 }); const c = R.props.can; c.scale.setScalar(1); c.position.set(-6.4, 1.1, -18);
      R.slide('can', { x: -6.05, y: 0.3, z: -18 }, 0.7, () => R.toast('בום! פחית תפוזים. קרה כמו המחסן בינואר', 'info', 4200));
    };
    if (R.props.can) R.props.can.scale.setScalar(0.001);
    R.portKey = () => {
      R.portKeyOut = !R.portKeyOut; if (P.key) P.key.scale.setScalar(R.portKeyOut ? 0.001 : 1); R.sfx('ding', { volume: 0.3 });
      R.say('yaakov', R.portKeyOut ? 'מפתח 8? הוא לא פותח כלום. אבל תחתום.' : 'החזרת! אתה הראשון מאז חנוכה.');
    };
    R.portRadio = (name, line) => { R.portTalk = name; R.redraw('radar'); R.sfx('ding', { volume: 0.5 }); const O = R.people.get('officer'); if (O) { O.anim.talk(true); O.talkT = 3; } R.after(0.8, () => R.toast('קשר: ' + line, 'talk', 5600)); R.after(9, () => { if (R.portTalk === name) R.portTalk = null; }); };
    R.portPull = () => {
      const L = R.portLever; L.on = !L.on; R.sfx('ding', { volume: 0.4 }); R.redraw('crane');
      return L.on ? 'עגורן 3 מעביר את המכולה אל האונייה. תסתכל במסך' : 'המכולה חוזרת למזח. "שכחו משהו", אמר הקצין';
    };
    // המלגזה: מצב הנסיעה
    R.portFork = { at: 'A', phase: 'lift', t: 0, x: FORK.A[0], z: FORK.A[1], yaw: 0, up: 0, i: 0, path: null, honk: 0 };
    R.portHonk = () => { R.portFork.honk = 2.5; R.sfx('ding', { volume: 0.8 }); R.say('driver', 'ביפ ביפ לך גם!', 2.5); };
  },
  step(R, dt) {
    const P = R.props; if (!P.fork) return;
    // ---- מנוף ----
    const C = R.portCrane;
    if (C.busy) {
      const q = C.q[C.i];
      if (!C.from) { C.from = { x: C.x, hy: C.hy }; C.t = 0; }
      C.t += dt; const k = Math.min(1, C.t / q.s), e = k * k * (3 - 2 * k);
      if (q.x != null) C.x = C.from.x + (q.x - C.from.x) * e; if (q.hy != null) C.hy = C.from.hy + (q.hy - C.from.hy) * e;
      if (k >= 1) { if (q.grab) C.carry = true; C.from = null; C.i++; if (C.i === 3) C.carry = true; if (C.i === 4) { C.carry = false; C.at = 1 - C.at; R.sfx('ding', { volume: 0.6 }); } if (C.i >= C.q.length) { C.busy = false; C.carry = false; } }
      // המכולה תלויה מרגע שהוו ירד אליה ועד שהונחה
      if (C.i >= 1 && C.i <= 3) C.carry = true;
    }
    P.bridge.position.x = C.x; P.trolley.position.set(C.x, 0, C.z); P.hook.position.set(C.x, C.hy, C.z);
    P.cable.position.set(C.x, C.hy + 0.85, C.z); P.cable.scale.y = Math.max(0.05, 7.5 - C.hy - 0.85);
    if (C.carry) P.cargo.position.set(C.x, Math.max(0, C.hy - 3.45), C.z); else P.cargo.position.set(CRANE.x[C.at], 0, CRANE.z);
    // ---- מלגזה ----
    const L = R.portFork; L.t += dt;
    const me = R.st;
    const turnTo = (w, sp = 2.2) => { let d = ((w - L.yaw + PI * 3) % (PI * 2)) - PI; L.yaw += Math.max(-sp * dt, Math.min(sp * dt, d)); return Math.abs(d) < 0.05; };
    const toward = (x, z, back) => { const dx = x - L.x, dz = z - L.z, d = Math.hypot(dx, dz); if (d < 0.05) return true; const head = Math.atan2(dx, -dz) + (back ? PI : 0); if (!turnTo(head, 2.6) && !back) return false; const s = Math.min(d, (back ? 1.1 : 2.0) * dt); L.x += (dx / d) * s; L.z += (dz / d) * s; return false; };
    const blockedByYosef = me.si === 0 && Math.hypot(me.x - L.x, me.z - L.z) < 2.3;
    if (L.honk > 0) L.honk -= dt;
    else if (!blockedByYosef) {
      const st = FORK[L.at], fx = Math.sin(st[2]), fz = -Math.cos(st[2]);
      if (L.phase === 'lift') { L.up = Math.min(1, L.up + dt * 0.5); if (L.up >= 1) { L.phase = 'back'; L.has = true; } }
      else if (L.phase === 'back') { if (toward(st[0] - fx * 1.4, st[1] - fz * 1.4, true)) { L.at = L.at === 'A' ? 'B' : 'A'; L.path = (L.at === 'B' ? FORK.path : FORK.path.slice().reverse()).concat([[FORK[L.at][0] - Math.sin(FORK[L.at][2]) * 1.4, FORK[L.at][1] + Math.cos(FORK[L.at][2]) * 1.4]]); L.i = 0; L.phase = 'drive'; } }
      else if (L.phase === 'drive') { if (toward(L.path[L.i][0], L.path[L.i][1]) && ++L.i >= L.path.length) L.phase = 'face'; }
      else if (L.phase === 'face') { if (turnTo(st[2])) L.phase = 'in'; }
      else if (L.phase === 'in') { if (toward(st[0], st[1])) L.phase = 'lower'; }
      else if (L.phase === 'lower') { L.up = Math.max(0, L.up - dt * 0.5); if (L.up <= 0) { L.has = false; L.phase = 'out'; L.t = 0; } }
      else if (L.phase === 'out') { if (L.t > 2.5) L.phase = 'lift'; }
    }
    if (L.has === undefined) L.has = false;
    const h = 0.04 + L.up * 1.0;
    P.fork.position.set(L.x, 0, L.z); P.fork.rotation.y = -L.yaw; P.forks.position.set(L.x, h - 0.04, L.z); P.forks.rotation.y = -L.yaw;
    const carried = L.phase === 'lift' || L.phase === 'back' || L.phase === 'drive' || L.phase === 'face' || L.phase === 'in' || L.phase === 'lower';
    if (carried) { P.pallet.position.set(L.x + Math.sin(L.yaw) * 1.36, Math.max(0, h - 0.11), L.z - Math.cos(L.yaw) * 1.36); P.pallet.rotation.y = -L.yaw; }
    const D = R.people.get('driver'); if (D) { D.x = L.x - Math.sin(L.yaw) * 0.55; D.z = L.z + Math.cos(L.yaw) * 0.55; D.yaw = L.yaw; D.y = 0.42; }
    // ---- ידיות העגורן ----
    const V = R.portLever; V.k = Math.max(0, Math.min(1, V.k + (V.on ? dt : -dt) * 0.25));
    const tilt = V.on ? -0.55 : 0.35; for (const [i, id] of [[0, 'lever0'], [1, 'lever1']]) if (P[id]) P[id].rotation.x += ((i ? -tilt : tilt) - P[id].rotation.x) * Math.min(1, dt * 5);
  },
};
