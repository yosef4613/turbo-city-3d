// היכל התערוכות (מכונה 63) — ציורי הקנבס. חתימה אחת: draw(g, w, h, state). הציור ממלא את המלבן (0,0,w,h), בכל גודל.
// אין קובצי תמונה. SHEET() — כל הציורים לגיליון התצוגה ולבדיקה · atlasPlan() — איפה כל שלט קבוע יושב באטלס (עד 2048).
import { FONT } from './archive_font.js';
import { THEMES, BOOTHS, HALL, UI, SPEC, TECH, CAFE, PRIZE } from './expo_text.js';
import { PAL, ZONES, SLOTS, FURNITURE, STAGE } from './expo_data.js';
import { specOf, specRows, compare, cylinder, CAFE_MENU } from './expo_logic.js';

const TAU = Math.PI * 2;
const font = (g, s, w = 700) => { g.font = `${w} ${Math.max(6, s).toFixed(1)}px ${FONT}`; };
function T(g, s, x, y, size, o = {}) { // טקסט בעברית; maxW — מקטין עד שנכנס
  g.save(); g.direction = o.ltr ? 'ltr' : 'rtl'; g.textAlign = o.align || 'center'; g.textBaseline = o.base || 'middle'; g.fillStyle = o.color || PAL.ink;
  font(g, size, o.weight); if (o.maxW) { const m = g.measureText(s).width; if (m > o.maxW) font(g, size * o.maxW / m, o.weight); }
  g.fillText(s, x, y); g.restore();
}
function wrap(g, text, maxW) { const out = []; let cur = ''; for (const w of String(text).split(' ')) { const n = cur ? cur + ' ' + w : w; if (cur && g.measureText(n).width > maxW) { out.push(cur); cur = w; } else cur = n; } if (cur) out.push(cur); return out; }
// פסקאות מיושרות לימין בתוך מלבן — הגודל הגדול ביותר שנכנס
function block(g, paras, x, y, w, h, o = {}) {
  let size = o.max || 30, lines;
  for (; size > (o.min || 8); size -= 0.5) { font(g, size, o.weight || 500); lines = paras.map((p) => wrap(g, p, w)); if (lines.reduce((a, l) => a + l.length, 0) * size * 1.36 + (paras.length - 1) * size * 0.5 <= h) break; }
  let cy = y + size * 0.7;
  for (const l of lines) { for (const s of l) { T(g, s, o.center ? x + w / 2 : x + w, cy, size, { align: o.center ? 'center' : 'right', weight: o.weight || 500, color: o.color }); cy += size * 1.36; } cy += size * 0.5; }
  return cy;
}
const fill = (g, x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
function round(g, x, y, w, h, r, c) { g.beginPath(); g.moveTo(x + r, y); g.lineTo(x + w - r, y); g.quadraticCurveTo(x + w, y, x + w, y + r); g.lineTo(x + w, y + h - r); g.quadraticCurveTo(x + w, y + h, x + w - r, y + h); g.lineTo(x + r, y + h); g.quadraticCurveTo(x, y + h, x, y + h - r); g.lineTo(x, y + r); g.quadraticCurveTo(x, y, x + r, y); g.closePath(); if (c) { g.fillStyle = c; g.fill(); } }
const circle = (g, x, y, r, c) => { g.beginPath(); g.arc(x, y, r, 0, TAU); g.fillStyle = c; g.fill(); };
const poly = (g, pts, c) => { g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.fillStyle = c; g.fill(); };

/* ---------- סמלי היצרנים (מצוירים): מרכז (cx,cy), רדיוס r ---------- */
export function emblem(g, kind, cx, cy, r, c, bg) {
  g.save(); g.translate(cx, cy);
  circle(g, 0, 0, r, c); circle(g, 0, 0, r * 0.86, bg);
  g.strokeStyle = c; g.lineWidth = r * 0.14; g.lineCap = 'round'; g.lineJoin = 'round';
  const P = (p) => poly(g, p.map(([x, y]) => [x * r, y * r]), c);
  if (kind === 'bolt') P([[0.12, -0.68], [-0.36, 0.08], [-0.02, 0.08], [-0.14, 0.68], [0.38, -0.12], [0.04, -0.12]]);
  else if (kind === 'crown') { P([[-0.58, 0.3], [-0.62, -0.36], [-0.28, -0.02], [0, -0.55], [0.28, -0.02], [0.62, -0.36], [0.58, 0.3]]); fill(g, -r * 0.56, r * 0.38, r * 1.12, r * 0.15, c); }
  else if (kind === 'battery') { g.strokeRect(-r * 0.46, -r * 0.3, r * 0.84, r * 0.6); fill(g, r * 0.4, -r * 0.13, r * 0.14, r * 0.26, c); P([[0.06, -0.2], [-0.24, 0.05], [-0.04, 0.05], [-0.1, 0.2], [0.2, -0.05], [0, -0.05]]); }
  else if (kind === 'sunrise') { g.beginPath(); g.arc(0, r * 0.18, r * 0.32, Math.PI, TAU); g.fillStyle = c; g.fill(); for (let i = 0; i < 5; i++) { const a = Math.PI + (i + 0.5) * Math.PI / 5; g.beginPath(); g.moveTo(Math.cos(a) * r * 0.44, r * 0.18 + Math.sin(a) * r * 0.44); g.lineTo(Math.cos(a) * r * 0.66, r * 0.18 + Math.sin(a) * r * 0.66); g.stroke(); } fill(g, -r * 0.62, r * 0.28, r * 1.24, r * 0.12, c); }
  else if (kind === 'wind') for (const [y, a, b] of [[-0.28, -0.5, 0.28], [0.02, -0.6, 0.46], [0.32, -0.4, 0.18]]) { g.beginPath(); g.moveTo(a * r, y * r); g.lineTo(b * r, y * r); g.quadraticCurveTo((b + 0.24) * r, y * r, (b + 0.14) * r, (y - 0.18) * r); g.stroke(); }
  else P([[0, -0.66], [0.5, 0], [0.19, -0.03], [0.19, 0.58], [-0.19, 0.58], [-0.19, -0.03], [-0.5, 0]]); // arrow
  g.restore();
}
export function logo(g, w, h, s = {}) { const B = BOOTHS[s.i || 0]; fill(g, 0, 0, w, h, B.bg); emblem(g, B.emblem, w / 2, h / 2, Math.min(w, h) * 0.42, B.fg, B.bg); }
export function boothSign(g, w, h, s = {}) {
  const B = BOOTHS[s.i || 0]; fill(g, 0, 0, w, h, B.bg); fill(g, 0, h * 0.92, w, h * 0.08, B.fg);
  emblem(g, B.emblem, w - h * 0.52, h * 0.47, h * 0.36, B.fg, B.bg);
  const cx = (w - h) / 2 + h * 0.05, mw = w - h * 1.2;
  T(g, B.name, cx, h * 0.38, h * 0.44, { color: B.fg, weight: 900, maxW: mw });
  T(g, B.slogan, cx, h * 0.73, h * 0.17, { color: B.fg, weight: 600, maxW: mw });
}

/* ---------- שלט התערוכה המתחלף ---------- */
export function themeSign(g, w, h, s = {}) {
  const t = THEMES[s.theme || 0]; fill(g, 0, 0, w, h, PAL.night); fill(g, 0, 0, w, h * 0.06, t.color); fill(g, 0, h * 0.94, w, h * 0.06, t.color);
  for (const [x0, d] of [[0, 1], [w, -1]]) for (let i = 0; i < 3; i++) poly(g, [[x0 + d * w * (0.02 + i * 0.035), h * 0.2], [x0 + d * w * (0.045 + i * 0.035), h * 0.2], [x0 + d * w * (0.085 + i * 0.035), h * 0.5], [x0 + d * w * (0.045 + i * 0.035), h * 0.8], [x0 + d * w * (0.02 + i * 0.035), h * 0.8], [x0 + d * w * (0.06 + i * 0.035), h * 0.5]], t.color);
  T(g, t.title, w / 2, h * 0.42, h * 0.44, { color: PAL.gold, weight: 900, maxW: w * 0.66 });
  T(g, t.sub, w / 2, h * 0.75, h * 0.17, { color: '#e8f1f6', weight: 600, maxW: w * 0.66 });
}

/* ---------- עמוד המפרט ליד כל רכב ---------- */
export function specPost(g, w, h, s = {}) {
  const t = THEMES[s.theme || 0], c = t.cars[1 + (s.slot || 0)], sp = specOf(c.id);
  fill(g, 0, 0, w, h, '#d5cfbf'); fill(g, 0, 0, w, h * 0.2, t.color);
  block(g, [sp.name], w * 0.07, h * 0.015, w * 0.86, h * 0.175, { max: h * 0.085, weight: 900, center: true, color: t.ink });
  const rows = specRows(c.id), pick = [rows[0], rows[1], rows[2], rows[3]];
  pick.forEach(([k, v], i) => { const y = h * (0.27 + i * 0.15); T(g, k, w * 0.93, y, h * 0.042, { align: 'right', color: '#41525e', weight: 700, maxW: w * 0.86 }); T(g, v, w * 0.93, y + h * 0.065, h * 0.07, { align: 'right', weight: 900, maxW: w * 0.86 }); if (i < 3) fill(g, w * 0.07, y + h * 0.11, w * 0.86, 2, '#d5cdb8'); });
  round(g, w * 0.07, h * 0.875, w * 0.86, h * 0.095, h * 0.02, PAL.night);
  T(g, 'F — לבחון מקרוב', w / 2, h * 0.925, h * 0.045, { color: PAL.gold, weight: 700, maxW: w * 0.8 });
}

/* ---------- דף על המסך: מפרט מלא ושני משפטים ---------- */
export function specSheet(g, w, h, s = {}) {
  const c = THEMES.flatMap((t) => t.cars).find((q) => q.id === s.id), sp = specOf(s.id);
  fill(g, 0, 0, w, h, PAL.cream); fill(g, 0, 0, w, h * 0.14, PAL.night); fill(g, 0, h * 0.14, w, h * 0.012, c ? c.color : PAL.sky);
  T(g, sp.name, w * 0.96, h * 0.072, h * 0.075, { align: 'right', color: PAL.gold, weight: 900, maxW: w * 0.68 });
  T(g, UI.card, w * 0.04, h * 0.072, h * 0.038, { align: 'left', color: PAL.sky, weight: 700 });
  specRows(s.id, s.catalog).forEach(([k, v], i) => {
    const y = h * (0.215 + i * 0.094); if (i % 2 === 0) fill(g, w * 0.52, y - h * 0.043, w * 0.45, h * 0.09, '#ebe4d2');
    T(g, k, w * 0.955, y, h * 0.035, { align: 'right', color: '#5a6b78', weight: 600, maxW: w * 0.18 });
    T(g, v, w * 0.535, y, h * 0.043, { align: 'left', weight: 800, maxW: w * 0.24 });
  });
  block(g, c ? c.facts : [UI.factory], w * 0.04, h * 0.2, w * 0.43, h * 0.7, { max: h * 0.048 });
  T(g, UI.factory, w * 0.04, h * 0.955, h * 0.028, { align: 'left', color: '#7b7565' });
}
export function compareSheet(g, w, h, s = {}) {
  const C = compare(s.id, s.mine, s.catalog);
  fill(g, 0, 0, w, h, PAL.cream); fill(g, 0, 0, w, h * 0.14, PAL.night);
  T(g, UI.compare, w / 2, h * 0.072, h * 0.065, { color: PAL.gold, weight: 900 });
  const xa = w * 0.57, xb = w * 0.23, col = (x, name, tag) => { T(g, tag, x, h * 0.195, h * 0.03, { color: '#7b7565', weight: 600 }); T(g, name, x, h * 0.25, h * 0.045, { weight: 900, maxW: w * 0.3 }); };
  col(xa, C.a.name, UI.this); col(xb, C.b.name, UI.yours);
  C.rows.forEach((r, i) => {
    const y = h * (0.34 + i * 0.09); if (i % 2 === 0) fill(g, w * 0.03, y - h * 0.042, w * 0.94, h * 0.086, '#ebe4d2');
    T(g, r.label, w * 0.945, y, h * 0.036, { align: 'right', color: '#5a6b78', weight: 600, maxW: w * 0.16 });
    for (const [x, v, win] of [[xa, r.a, r.win], [xb, r.b, -r.win]]) { if (win > 0) round(g, x - w * 0.13, y - h * 0.034, w * 0.26, h * 0.068, h * 0.03, '#bfe6cf'); T(g, v, x, y, h * 0.042, { weight: win > 0 ? 900 : 600, maxW: w * 0.24 }); }
  });
  T(g, C.verdict, w / 2, h * 0.925, h * 0.045, { color: '#8a3a12', weight: 800, maxW: w * 0.92 });
}

/* ---------- מסך הבמה (חי) ---------- state: {theme, car 0..8, t} */
export function stageScreen(g, w, h, s = {}) {
  const t = THEMES[s.theme || 0], c = t.cars[s.car || 0], sp = specOf(c.id), now = s.t || 0;
  fill(g, 0, 0, w, h, PAL.night);
  for (let i = 0; i < 9; i++) { const x = ((i * w / 8 + now * w * 0.06) % (w * 1.12)) - w * 0.1; poly(g, [[x, h], [x + w * 0.04, h], [x + w * 0.16, 0], [x + w * 0.12, 0]], 'rgba(98,200,244,0.07)'); }
  fill(g, 0, 0, w, h * 0.04, t.color); fill(g, 0, h * 0.96, w, h * 0.04, t.color);
  T(g, s.car ? 'על הבמה' : 'רכב הדגל', w * 0.95, h * 0.14, h * 0.085, { align: 'right', color: PAL.sky, weight: 700 });
  T(g, t.title, w * 0.05, h * 0.14, h * 0.085, { align: 'left', color: '#cfe0ea', weight: 600, maxW: w * 0.45 });
  T(g, sp.name, w / 2, h * 0.37, h * 0.22, { color: PAL.gold, weight: 900, maxW: w * 0.9 });
  [[SPEC.vmax, String(sp.kmh), SPEC.kmh], [sp.pedal ? SPEC.power : SPEC.power, sp.pedal ? SPEC.pedal : String(sp.hp), sp.pedal ? '' : SPEC.hp], [SPEC.seats, String(sp.seats), '']].forEach(([k, v, u], i) => {
    const x = w * (0.82 - i * 0.32);
    T(g, v, x, h * 0.66, h * 0.19, { color: '#fff', weight: 900, maxW: w * 0.28 });
    T(g, u ? `${k} · ${u}` : k, x, h * 0.85, h * 0.075, { color: PAL.sky, maxW: w * 0.28 });
  });
}

/* ---------- מפת ההיכל: כמו שרואים מהדלת (פנימה למעלה, +x בצד שמאל) ---------- */
export function hallMap(g, w, h, s = {}) {
  fill(g, 0, 0, w, h, PAL.night);
  T(g, HALL.mapTitle, w / 2, h * 0.07, h * 0.075, { color: PAL.gold, weight: 900 });
  const X = (x) => w * 0.5 - x * (w * 0.94 / 84), Y = (z) => h * 0.95 - z * (h * 0.81 / 58), sx = w * 0.94 / 84, sz = h * 0.81 / 58;
  round(g, X(42), Y(58), 84 * sx, 57.5 * sz, w * 0.02, '#e9eef1');
  const tint = { foyer: '#d9e2e8', stage: '#f7dfa3', cars: '#cfe6f4', tech: '#d8ecd9', booths: '#f2d2d0', cafe: '#f1dcc0' };
  for (const id of ['cars', 'foyer', 'stage', 'tech', 'booths', 'cafe']) { const z = ZONES.find((q) => q.id === id); fill(g, X(z.x1), Y(z.z1), (z.x1 - z.x0) * sx, (z.z1 - z.z0) * sz, tint[id]); }
  for (const p of SLOTS) { g.save(); g.translate(X(p.x), Y(p.z)); g.rotate(p.ry); round(g, -2.3 * sx, -5 * sz, 4.6 * sx, 10 * sz, 4, '#fff'); round(g, -1.2 * sx, -3 * sz, 2.4 * sx, 6 * sz, 5, '#2f7fd1'); g.restore(); T(g, String(p.i + 1), X(p.x), Y(p.z), h * 0.03, { color: '#fff', weight: 900, ltr: true }); }
  circle(g, X(STAGE.x), Y(STAGE.z), STAGE.r * sx, '#c8312b'); circle(g, X(STAGE.x), Y(STAGE.z), STAGE.r * sx * 0.55, '#f7dfa3');
  FURNITURE.filter((f) => f.kind === 'booth_counter').forEach((f, i) => { const B = BOOTHS[i]; emblem(g, B.emblem, X(-38.5), Y(f.z - 0.5), h * 0.024, B.fg, B.bg); });
  FURNITURE.filter((f) => ['engine_cut', 'chassis', 'gearbox_stand', 'susp_rig'].includes(f.kind)).forEach((f) => { round(g, X(f.x) - 1.5 * sx, Y(f.z) - 1.8 * sz, 3 * sx, 3.6 * sz, 3, '#3d5266'); circle(g, X(f.x), Y(f.z), 0.8 * sx, '#f2b92c'); });
  for (const f of FURNITURE.filter((q) => q.kind === 'cafe_table')) circle(g, X(f.x), Y(f.z), 0.55 * sx, '#8a5a33');
  const label = (text, x, z, size = 0.036) => { font(g, h * size, 800); const tw = g.measureText(text).width + h * 0.02; round(g, X(x) - tw / 2, Y(z) - h * size * 0.75, tw, h * size * 1.5, h * 0.012, 'rgba(255,255,255,0.92)'); T(g, text, X(x), Y(z), h * size, { weight: 800 }); };
  label(HALL.zones.stage, 0, 42.4); label(HALL.zones.cars, 0, 13); label(HALL.zones.tech, 29, 5.5); label(HALL.zones.booths, -29, 5.5); label(HALL.zones.cafe, 0, 56.2);
  circle(g, X(-8.2), Y(5), h * 0.016, '#c8312b'); T(g, HALL.youAreHere, X(-8.2) + w * 0.025, Y(5), h * 0.032, { align: 'left', weight: 800, color: '#c8312b' });
  T(g, 'כניסה', X(0), h * 0.976, h * 0.032, { color: '#fff', weight: 700 });
}

/* ---------- עלון יצרן ---------- */
export function leaflet(g, w, h, s = {}) {
  const B = BOOTHS[s.i || 0], L = B.leaflet;
  fill(g, 0, 0, w, h, '#fbf9f3'); fill(g, 0, 0, w, h * 0.24, B.bg); fill(g, 0, h * 0.24, w, h * 0.012, B.fg === '#FFFFFF' ? '#17222c' : B.fg);
  emblem(g, B.emblem, w / 2, h * 0.085, h * 0.062, B.fg, B.bg);
  T(g, B.name, w / 2, h * 0.185, h * 0.055, { color: B.fg, weight: 900 });
  T(g, L.title, w / 2, h * 0.31, h * 0.052, { weight: 900, maxW: w * 0.9 });
  L.points.forEach((p, i) => { const y = h * (0.37 + i * 0.13); circle(g, w * 0.91, y + h * 0.033, w * 0.034, B.bg === '#F2F2EE' ? B.fg : B.bg); T(g, String(i + 1), w * 0.91, y + h * 0.034, w * 0.038, { color: '#fff', weight: 900, ltr: true }); block(g, [p], w * 0.07, y, w * 0.77, h * 0.12, { max: h * 0.033 }); });
  fill(g, w * 0.07, h * 0.9, w * 0.86, 2, '#cfc8b4');
  T(g, B.slogan, w / 2, h * 0.942, h * 0.032, { color: '#5a6b78', weight: 700, maxW: w * 0.86 });
}

/* ---------- כרטיס כניסה, שלט הדלפק, קפה, לוחות טכניקה ---------- */
export function ticket(g, w, h, s = {}) {
  const t = THEMES[s.theme || 0];
  fill(g, 0, 0, w, h, PAL.cream); fill(g, w * 0.76, 0, w * 0.24, h, t.color);
  g.fillStyle = PAL.night; for (let y = h * 0.04; y < h; y += h * 0.09) g.fillRect(w * 0.752, y, 3, h * 0.05);
  T(g, HALL.name, w * 0.38, h * 0.2, h * 0.16, { weight: 900, maxW: w * 0.68 });
  T(g, HALL.ticketTitle, w * 0.38, h * 0.4, h * 0.11, { color: PAL.red, weight: 800 });
  T(g, t.title, w * 0.38, h * 0.57, h * 0.1, { weight: 700, maxW: w * 0.68 });
  T(g, `${HALL.ticketFree} · יום ${s.day || 1}`, w * 0.38, h * 0.72, h * 0.08, { color: '#5a6b78', maxW: w * 0.68 });
  T(g, HALL.ticketNote, w * 0.38, h * 0.87, h * 0.065, { color: '#7b7565', maxW: w * 0.68 });
  g.save(); g.translate(w * 0.88, h / 2); g.rotate(-Math.PI / 2); T(g, 'כניסה', 0, 0, h * 0.17, { color: t.ink, weight: 900 }); g.restore();
}
export function ticketsSign(g, w, h) { fill(g, 0, 0, w, h, PAL.night); fill(g, 0, h * 0.86, w, h * 0.14, PAL.sky); T(g, 'כרטיסים · כניסה חופשית', w / 2, h * 0.45, h * 0.48, { color: PAL.gold, weight: 900, maxW: w * 0.92 }); }
function cup(g, cx, cy, r, c) { g.fillStyle = c; round(g, cx - r * 0.6, cy - r * 0.25, r * 1.1, r * 0.9, r * 0.25, c); g.strokeStyle = c; g.lineWidth = r * 0.14; g.beginPath(); g.arc(cx + r * 0.56, cy + r * 0.12, r * 0.24, -Math.PI / 2, Math.PI / 2); g.stroke(); for (const d of [-0.28, 0.12]) { g.beginPath(); g.moveTo(cx + r * d, cy - r * 0.38); g.quadraticCurveTo(cx + r * (d + 0.22), cy - r * 0.55, cx + r * d, cy - r * 0.72); g.quadraticCurveTo(cx + r * (d - 0.2), cy - r * 0.86, cx + r * d, cy - r * 0.98); g.stroke(); } }
export function cafeSign(g, w, h) { fill(g, 0, 0, w, h, '#4a2c1a'); fill(g, 0, h * 0.9, w, h * 0.1, PAL.cafe); cup(g, w * 0.89, h * 0.52, h * 0.34, PAL.cafe); cup(g, w * 0.11, h * 0.52, h * 0.34, PAL.cafe); T(g, CAFE.name, w / 2, h * 0.4, h * 0.5, { color: '#ffe9c8', weight: 900, maxW: w * 0.64 }); T(g, CAFE.sub, w / 2, h * 0.76, h * 0.18, { color: PAL.cafe, weight: 700, maxW: w * 0.64 }); }
export function cafeMenu(g, w, h) {
  fill(g, 0, 0, w, h, '#22312c'); g.strokeStyle = PAL.oak; g.lineWidth = h * 0.05; g.strokeRect(h * 0.025, h * 0.025, w - h * 0.05, h * 0.95);
  T(g, 'התפריט', w / 2, h * 0.16, h * 0.13, { color: PAL.cafe, weight: 900 });
  CAFE_MENU.forEach((it, i) => { const y = h * (0.35 + i * 0.16); T(g, it.name, w * 0.92, y, h * 0.095, { align: 'right', color: '#f5f1e8', maxW: w * 0.62 }); T(g, '₪' + it.price, w * 0.08, y, h * 0.1, { align: 'left', color: PAL.gold, weight: 800, ltr: true }); g.fillStyle = 'rgba(255,255,255,0.14)'; g.fillRect(w * 0.08, y + h * 0.072, w * 0.84, 2); });
}
export function techBoard(g, w, h, s = {}) {
  const t = TECH[s.tech || 'engine'];
  fill(g, 0, 0, w, h, PAL.night); fill(g, 0, 0, w, h * 0.22, PAL.wallLow); fill(g, 0, h * 0.22, w, h * 0.018, PAL.sky);
  T(g, t.title, w / 2, h * 0.115, h * 0.14, { color: PAL.gold, weight: 900, maxW: w * 0.9 });
  block(g, t.lines, w * 0.05, h * 0.29, w * 0.9, h * 0.68, { max: h * 0.115, weight: 700, color: '#e8f1f6' });
}

/* ---------- לוח הפעימות של המנוע (חי) ---------- state: {theta, speed} */
const STROKE_C = { power: '#c8312b', exhaust: '#6b7785', intake: '#2f7fd1', compression: '#e08a1a' };
export function engineScreen(g, w, h, s = {}) {
  fill(g, 0, 0, w, h, PAL.night);
  T(g, TECH.engine.title, w / 2, h * 0.11, h * 0.13, { color: PAL.gold, weight: 900, maxW: w * 0.94 });
  T(g, 'סדר הצתה: 1-8-4-3-6-5-7-2 · ' + TECH.engine.speeds[s.speed || 0], w / 2, h * 0.25, h * 0.07, { color: '#cfe0ea', maxW: w * 0.94 });
  for (let c = 1; c <= 8; c++) {
    const col = (c - 1) >> 1, row = (c - 1) % 2, cw = w * 0.235, x = w * 0.985 - (col + 1) * w * 0.245, y = h * (0.33 + row * 0.33), q = cylinder(c, s.theta || 0);
    round(g, x, y, cw, h * 0.29, h * 0.03, STROKE_C[q.stroke]);
    T(g, `גליל ${c}`, x + cw / 2, y + h * 0.075, h * 0.07, { color: '#fff', weight: 600, maxW: cw * 0.9 });
    T(g, TECH.engine.strokes[q.stroke], x + cw / 2, y + h * 0.19, h * 0.11, { color: '#fff', weight: 900, maxW: cw * 0.9 });
    if (q.spark > 0) circle(g, x + cw * 0.9, y + h * 0.05, h * 0.03, '#ffe66b');
  }
}

/* ---------- האטלס והגיליון ---------- */
const STATIC = () => [
  ['themeSign', themeSign, 1024, 222, { theme: 0 }], ['hallMap', hallMap, 640, 520, {}], ['cafeSign', cafeSign, 768, 134, {}], ['cafeMenu', cafeMenu, 512, 240, {}], ['tickets', ticketsSign, 512, 120, {}],
  ...SLOTS.map((p) => ['specPost_' + p.i, specPost, 192, 320, { theme: 0, slot: p.i }]),
  ...BOOTHS.map((b, i) => ['booth_' + i, boothSign, 480, 130, { i }]),
  ...Object.keys(TECH).map((k) => ['tech_' + k, techBoard, 480, 216, { tech: k }]),
];
/** אריזה פשוטה בשורות: מהגבוה לנמוך */
export function atlasPlan() {
  const items = STATIC().sort((a, b) => b[3] - a[3]), W = 2048, rects = {}; let x = 0, y = 0, rowH = 0;
  for (const [name, , w, h] of items) { if (x + w > W) { x = 0; y += rowH + 2; rowH = 0; } rects[name] = { x, y, w, h }; x += w + 2; rowH = Math.max(rowH, h); }
  return { w: W, h: y + rowH, rects };
}
export function SHEET(catalog = []) {
  const it = (name, draw, w, h, state = {}) => ({ name, draw, w, h, state });
  return [
    ...THEMES.map((t, i) => it('שלט ' + i, themeSign, 1024, 222, { theme: i })),
    ...THEMES.flatMap((t, i) => SLOTS.map((p) => it(`עמוד ${i}.${p.i + 1}`, specPost, 192, 320, { theme: i, slot: p.i }))),
    ...THEMES.map((t, i) => it('מסך ' + i, stageScreen, 660, 276, { theme: i, car: i ? i : 0, t: 3 })),
    it('מסך אופניים', stageScreen, 660, 276, { theme: 2, car: 2, t: 1 }),
    ...BOOTHS.map((b, i) => it('דוכן ' + i, boothSign, 480, 130, { i })),
    ...BOOTHS.map((b, i) => it('סמל ' + i, logo, 120, 120, { i })),
    ...BOOTHS.map((b, i) => it('עלון ' + i, leaflet, 420, 580, { i })),
    ...THEMES.flatMap((t) => t.cars).map((c) => it('מפרט ' + c.id, specSheet, 760, 500, { id: c.id, catalog })),
    it('השוואה', compareSheet, 760, 500, { id: 'comet', mine: 'oldpickup', catalog }), it('השוואה אופניים', compareSheet, 760, 500, { id: 'bicycle', mine: 'sedan' }), it('השוואה כבאית', compareSheet, 760, 500, { id: 'firetruck', mine: 'firetruck' }),
    it('מפה', hallMap, 640, 520), it('כרטיס', ticket, 560, 250, { theme: 1, day: 6 }), it('דלפק', ticketsSign, 512, 120), it('שלט קפה', cafeSign, 768, 134), it('תפריט', cafeMenu, 512, 240),
    ...Object.keys(TECH).map((k) => it('טכניקה ' + k, techBoard, 480, 216, { tech: k })),
    it('לוח פעימות', engineScreen, 640, 420, { theta: 45, speed: 2 }),
  ];
}
