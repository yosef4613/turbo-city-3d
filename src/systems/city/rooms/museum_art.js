// מוזיאון המדע — הציורים בקנבס. חתימה אחת: fn(g, w, h, state). כל ציור מתוכנן במידה קבועה ונמתח לכל גודל.
// בלי three ובלי קובצי תמונה. הגופן — כמו brands.js.
import { TITLE, MOTTO, EXHIBITS, EXHIBIT_IDS, PLANETS, STROKES, CARD, SIGNS, POSTERS } from './museum_text.js';
import { EXHIBIT_PLAN, ORRERY, RADIUS, CENTER, PAL } from './museum_data.js';
import { GEARS, BRIDGE, ELEC, SPECTRUM, pistonX, ENGINE, planetInfo } from './museum_logic.js';

export const FONT = '"Rubik","Assistant","Heebo","Arial Hebrew","Arial","Liberation Sans","DejaVu Sans",sans-serif';
const TAU = Math.PI * 2;
/* צבע לכל תצוגה: השלט, החותמת והמפה */
export const COLORS = { levers: '#c96a2b', gears: '#1f6e8c', electric: '#b8860b', water: '#2a7fb8', bridges: '#6b7a3a', engine: '#b23a2c', light: '#5a3f9a', workshop: '#2f8a55', planets: '#1b2f55' };

/* ---------- עזרים ---------- */
function base(g, w, h, W, H) { g.save(); g.scale(w / W, h / H); g.direction = 'rtl'; g.textBaseline = 'middle'; g.lineCap = 'round'; g.lineJoin = 'round'; }
function rr(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
const box = (g, x, y, w, h, c, r = 0) => { g.fillStyle = c; if (r) { rr(g, x, y, w, h, r); g.fill(); } else g.fillRect(x, y, w, h); };
const frame = (g, x, y, w, h, c, lw = 3, r = 8) => { g.strokeStyle = c; g.lineWidth = lw; rr(g, x, y, w, h, r); g.stroke(); };
const dot = (g, x, y, r, c) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); };
const ring = (g, x, y, r, c, lw = 2, a0 = 0, a1 = TAU) => { g.strokeStyle = c; g.lineWidth = lw; g.beginPath(); g.arc(x, y, r, a0, a1); g.stroke(); };
const line = (g, pts, c, lw = 2) => { g.strokeStyle = c; g.lineWidth = lw; g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); };
const poly = (g, pts, c) => { g.fillStyle = c; g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.fill(); };
function arrow(g, x0, y0, x1, y1, c, lw = 5) { line(g, [[x0, y0], [x1, y1]], c, lw); const a = Math.atan2(y1 - y0, x1 - x0), s = lw * 2.4; poly(g, [[x1 + Math.cos(a) * s * 0.5, y1 + Math.sin(a) * s * 0.5], [x1 - Math.cos(a - 0.6) * s, y1 - Math.sin(a - 0.6) * s], [x1 - Math.cos(a + 0.6) * s, y1 - Math.sin(a + 0.6) * s]], c); }
/** שורה אחת שנכנסת לרוחב max */
function txt(g, s, x, y, size, c, { a = 'center', b = 700, max = 1e4, dir = 'rtl' } = {}) {
  g.direction = dir; g.textAlign = a; g.fillStyle = c;
  do { g.font = `${b} ${size}px ${FONT}`; size--; } while (g.measureText(s).width > max && size > 8);
  g.fillText(s, x, y);
}
/** פסקה: שוברת שורות, ומקטינה את הגופן עד שהכול נכנס. y — ראש הפסקה */
function para(g, s, x, y, max, maxH, size, c, { a = 'right', b = 500, lh = 1.3 } = {}) {
  let L; g.direction = 'rtl';
  for (; ; size--) {
    g.font = `${b} ${size}px ${FONT}`; L = [''];
    for (const word of String(s).split(' ')) { const t = L[L.length - 1] ? L[L.length - 1] + ' ' + word : word; if (g.measureText(t).width > max && L[L.length - 1]) L.push(word); else L[L.length - 1] = t; }
    if (L.length * size * lh <= maxH || size <= 9) break;
  }
  g.textAlign = a; g.fillStyle = c; L.forEach((t, i) => g.fillText(t, x, y + size * (lh * i + lh / 2)));
}
function gearShape(g, x, y, r, n, c, rot = 0, hole = PAL.cream) {
  g.fillStyle = c; g.beginPath(); const t = r * 0.14 + 2;
  for (let k = 0; k < n; k++) for (let j = 0; j < 4; j++) { const a = rot + ((k + [0, 0.18, 0.5, 0.68][j]) * TAU) / n, R = j === 1 || j === 2 ? r + t * 0.6 : r - t * 0.4; const p = [x + Math.cos(a) * R, y + Math.sin(a) * R]; if (!k && !j) g.moveTo(...p); else g.lineTo(...p); }
  g.closePath(); g.fill(); dot(g, x, y, r * 0.24, hole);
}

/* ===================== תרשימים קטנים — מלבן 660×210 ===================== */
const DIAG = {
  levers(g) {
    g.save(); g.translate(330, 128); g.rotate(0.12);
    box(g, -270, -8, 540, 16, PAL.oak, 6); box(g, -262, -80, 100, 72, '#8a5a34', 6); txt(g, '60 ק״ג', -212, -44, 26, '#fff'); box(g, 214, -50, 52, 42, PAL.dark, 6); txt(g, '20', 240, -29, 24, '#fff'); g.restore();
    poly(g, [[190, 112], [152, 180], [228, 180]], COLORS.levers); line(g, [[40, 182], [620, 182]], '#8d8574', 4);
    arrow(g, 200, 196, 120, 196, COLORS.levers, 4); arrow(g, 200, 196, 560, 196, PAL.dark, 4); txt(g, 'קצר', 98, 196, 22, COLORS.levers); txt(g, 'ארוך', 596, 196, 22, PAL.dark);
  },
  gears(g) {
    const big = 84, small = 42; gearShape(g, 250, 106, big, 36, '#f5b700', 0); gearShape(g, 250 + big + small + 6, 106, small, 18, '#d8432f', 0.17);
    ring(g, 250, 106, 50, PAL.ink, 6, -2.2, 0.3); arrow(g, 250 + 50 * Math.cos(0.1), 106 + 50 * Math.sin(0.1), 250 + 50 * Math.cos(0.45), 106 + 50 * Math.sin(0.45), PAL.ink, 6);
    ring(g, 382, 106, 62, PAL.ink, 6, -1.2, 0.8); arrow(g, 382 + 62 * Math.cos(-1.0), 106 + 62 * Math.sin(-1.0), 382 + 62 * Math.cos(-1.35), 106 + 62 * Math.sin(-1.35), PAL.ink, 6);
    txt(g, '36 שיניים', 92, 106, 30, PAL.ink); txt(g, '18 שיניים', 560, 106, 30, PAL.ink);
  },
  electric(g) {
    const bulb = (x, y, on) => { if (on) dot(g, x, y, 26, 'rgba(255,214,60,.45)'); dot(g, x, y, 14, on ? '#ffd23c' : '#b9b4a6'); ring(g, x, y, 14, PAL.ink, 3); };
    const batt = (x, y) => { box(g, x - 20, y - 22, 40, 44, PAL.cream); line(g, [[x - 7, y - 20], [x - 7, y + 20]], PAL.ink, 4); line(g, [[x + 7, y - 11], [x + 7, y + 11]], PAL.ink, 8); };
    frame(g, 360, 42, 270, 130, PAL.ink, 4, 4); [420, 495, 570].forEach((x) => bulb(x, 42, true)); batt(495, 172); txt(g, 'טור', 495, 107, 34, PAL.ink);
    frame(g, 30, 42, 270, 130, PAL.ink, 4, 4); [92, 152].forEach((x, i) => { line(g, [[x, 42], [x, 172]], PAL.ink, 4); bulb(x, 107, i === 0 || true); }); line(g, [[212, 42], [212, 172]], PAL.ink, 4); bulb(212, 107, true); batt(260, 172); txt(g, 'מקביל', 165, 193, 28, PAL.ink);
  },
  water(g) {
    box(g, 60, 70, 500, 100, '#e4f4fb'); g.fillStyle = '#4aa8d8'; g.beginPath(); g.moveTo(60, 170); for (let x = 60; x <= 560; x += 5) g.lineTo(x, 112 + 18 * Math.sin((x - 60) / 26)); g.lineTo(560, 170); g.closePath(); g.fill();
    frame(g, 60, 70, 500, 100, PAL.dark, 4, 2); box(g, 556, 50, 14, 90, PAL.oak, 3); arrow(g, 610, 84, 610, 140, PAL.ink, 4); arrow(g, 610, 140, 610, 84, PAL.ink, 4);
    dot(g, 268, 128, 13, '#c98237'); arrow(g, 260, 108, 260, 56, COLORS.water, 5); arrow(g, 284, 58, 284, 110, COLORS.water, 5);
    const y0 = 196, crest = (k) => 60 + 26 * (Math.PI / 2 + TAU * k); arrow(g, crest(1), y0, crest(2), y0, PAL.ink, 3); arrow(g, crest(2), y0, crest(1), y0, PAL.ink, 3); txt(g, 'אורך גל', crest(2) + 70, y0, 22, PAL.ink);
  },
  bridges(g) {
    const banks = (x) => { box(g, x - 92, 128, 22, 60, '#8d8574'); box(g, x + 70, 128, 22, 60, '#8d8574'); };
    const truck = (x, y) => { box(g, x - 20, y - 24, 30, 18, COLORS.engine, 3); box(g, x + 12, y - 18, 14, 12, PAL.dark, 2); dot(g, x - 11, y - 4, 6, PAL.ink); dot(g, x + 17, y - 4, 6, PAL.ink); };
    let x = 540; banks(x); g.strokeStyle = PAL.oak; g.lineWidth = 10; g.beginPath(); g.moveTo(x - 80, 128); g.quadraticCurveTo(x, 172, x + 80, 128); g.stroke(); truck(x, 148); arrow(g, x - 81, 112, x - 81, 82, PAL.ink, 4); arrow(g, x + 81, 112, x + 81, 82, PAL.ink, 4); txt(g, SIGNS.bridgeNames.beam, x, 40, 30, PAL.ink);
    x = 330; banks(x); g.strokeStyle = '#a5662c'; g.lineWidth = 11; g.beginPath(); g.moveTo(x - 72, 176); g.quadraticCurveTo(x, 90, x + 72, 176); g.stroke(); box(g, x - 80, 125, 160, 10, PAL.oak); truck(x, 126); arrow(g, x - 74, 180, x - 108, 205, COLORS.engine, 4); arrow(g, x + 74, 180, x + 108, 205, COLORS.engine, 4); txt(g, SIGNS.bridgeNames.arch, x, 40, 30, PAL.ink);
    x = 120; banks(x); box(g, x - 80, 130, 160, 9, PAL.oak); for (const d of [-68, 68]) box(g, x + d - 4, 68, 8, 68, PAL.dark); g.strokeStyle = PAL.ink; g.lineWidth = 3; g.beginPath(); g.moveTo(x - 68, 70); g.quadraticCurveTo(x, 178, x + 68, 70); g.stroke(); line(g, [[x - 106, 130], [x - 68, 70]], PAL.ink, 3); line(g, [[x + 106, 130], [x + 68, 70]], PAL.ink, 3); for (const d of [-40, -14, 14, 40]) line(g, [[x + d, 130 - 14 * (1 - Math.abs(d) / 68)], [x + d, 130]], PAL.ink, 2); truck(x, 130); txt(g, SIGNS.bridgeNames.suspension, x, 40, 30, PAL.ink);
  },
  engine(g) {
    STROKES.forEach((s, i) => {
      const cx = 570 - i * 160, deg = [90, 270, 450, 630][i], py = 40 + (ENGINE.r + ENGINE.l - pistonX(deg)) * 62, down = i === 0 || i === 2;
      box(g, cx - 44, 24, 88, 116, ['#cfeaff', '#9cc3ea', '#ffc06a', '#cfcac2'][i]); line(g, [[cx - 46, 140], [cx - 46, 22], [cx + 46, 22], [cx + 46, 140]], PAL.dark, 6);
      box(g, cx - 42, py + 14, 84, 30, PAL.steel, 4); line(g, [[cx, py + 40], [cx, 150]], PAL.dark, 9);
      arrow(g, cx + 62, down ? 50 : 120, cx + 62, down ? 120 : 50, PAL.ink, 4);
      if (i === 0) arrow(g, cx - 66, 10, cx - 26, 34, '#2a7fb8', 6); if (i === 3) arrow(g, cx + 22, 32, cx + 64, 8, '#77706a', 6);
      if (i === 2) poly(g, [[cx, 26], [cx + 7, 44], [cx + 22, 42], [cx + 9, 53], [cx + 16, 68], [cx, 57], [cx - 16, 68], [cx - 9, 53], [cx - 22, 42], [cx - 7, 44]], '#e8261b');
      txt(g, `${i + 1}. ${s.name}`, cx, 184, 30, PAL.ink);
    });
  },
  light(g) {
    g.fillStyle = '#11141a'; rr(g, 340, 6, 300, 200, 14); g.fill();
    g.globalCompositeOperation = 'lighter'; dot(g, 490, 74, 62, '#ff0000'); dot(g, 452, 134, 62, '#00ff00'); dot(g, 528, 134, 62, '#0000ff'); g.globalCompositeOperation = 'source-over';
    g.fillStyle = '#11141a'; rr(g, 20, 6, 300, 200, 14); g.fill(); poly(g, [[170, 46], [112, 150], [228, 150]], 'rgba(200,230,255,.35)'); line(g, [[28, 128], [141, 98], [198, 98]], '#fff', 7);
    SPECTRUM.forEach((c, k) => line(g, [[198, 98], [308, 108 + k * 14]], c.color, 6));
  },
  workshop(g) {
    box(g, 170, 180, 320, 16, PAL.oak, 4); const xs = [0, 0.1, 0.2, 0.4, 0.9];
    xs.forEach((x, i) => box(g, 270 + x * 100 - 50, 148 - i * 32, 100, 30, ['#d8432f', '#f5b700', '#2f9a5a', '#3d7fd1', '#8a5fb0'][i], 4));
    const com = xs.reduce((a, b) => a + b, 0) / xs.length, cx = 270 + com * 100; dot(g, cx, 99, 9, '#fff'); dot(g, cx, 99, 5, PAL.ink); arrow(g, cx, 104, cx, 196, PAL.ink, 3);
    txt(g, 'מרכז הכובד', 100, 99, 28, PAL.ink); line(g, [[176, 99], [cx - 14, 99]], PAL.ink, 2);
  },
  planets(g) {
    box(g, 0, 0, 660, 210, '#0d1830', 14); g.fillStyle = '#ffd23c'; g.beginPath(); g.arc(660, 105, 62, Math.PI / 2, Math.PI * 1.5); g.fill();
    PLANETS.forEach((p, i) => { const x = 552 - i * 71, r = 6 + 26 * Math.sqrt(p.km / 142984); if (p.id === 'saturn') { g.strokeStyle = '#cbb783'; g.lineWidth = 4; g.beginPath(); g.ellipse(x, 90, r * 1.7, r * 0.5, -0.3, 0, TAU); g.stroke(); } dot(g, x, 90, r, p.color); txt(g, p.name, x, i % 2 ? 180 : 150, 20, '#fff', { max: 92 }); });
  },
};

/* ===================== שלט תצוגה ===================== */
export function sign(g, w, h, s = {}) {
  const id = EXHIBITS[s.id] ? s.id : 'levers', E = EXHIBITS[id], c = COLORS[id];
  base(g, w, h, 720, 620); box(g, 0, 0, 720, 620, PAL.cream); box(g, 0, 0, 720, 104, c);
  txt(g, E.name, 692, 40, 30, 'rgba(255,255,255,.85)', { a: 'right', b: 600 }); txt(g, E.title, 692, 78, 42, '#fff', { a: 'right', b: 900, max: 660 });
  para(g, E.body, 690, 118, 660, 150, 34, PAL.ink);
  g.save(); g.translate(30, 276); DIAG[id](g); g.restore();
  box(g, 16, 500, 688, 108, '#ffe58a', 14); box(g, 556, 512, 136, 38, c, 19); txt(g, 'נסו עכשיו', 624, 532, 24, '#fff', { b: 800 });
  g.save(); g.direction = 'rtl'; para(g, E.tryNow, 540, 508, 508, 94, 29, PAL.ink, { b: 700 }); g.restore();
  g.restore();
}

/* ===================== מסכים חיים ===================== */
/** מד זרם: {I, fuse, mode, main} */
export function ammeter(g, w, h, s = {}) {
  base(g, w, h, 384, 256); box(g, 0, 0, 384, 256, PAL.dark); box(g, 10, 10, 364, 236, '#fff3cf', 14);
  const cx = 192, cy = 178, I = s.I || 0, k = Math.max(0, Math.min(1, I / ELEC.fuseA)), ang = Math.PI * (1.15 + 0.7 * k);
  ring(g, cx, cy, 126, '#2f7a4f', 12, Math.PI * 1.15, Math.PI * 1.68); ring(g, cx, cy, 126, '#d23a2c', 12, Math.PI * 1.68, Math.PI * 1.85);
  for (let i = 0; i <= 3; i++) { const a = Math.PI * (1.15 + (0.7 * i) / 3); line(g, [[cx + Math.cos(a) * 116, cy + Math.sin(a) * 116], [cx + Math.cos(a) * 136, cy + Math.sin(a) * 136]], PAL.ink, 4); txt(g, String(i), cx + Math.cos(a) * 154, cy + Math.sin(a) * 154, 24, PAL.ink, { dir: 'ltr' }); }
  line(g, [[cx, cy], [cx + Math.cos(ang) * 118, cy + Math.sin(ang) * 118]], '#1c1c1c', 6); dot(g, cx, cy, 14, '#1c1c1c');
  txt(g, SIGNS.ammeter, 192, 122, 26, '#5a4b2c');
  if (s.fuse === false) { box(g, 40, 196, 304, 42, '#d23a2c', 10); txt(g, 'הנתיך קפץ!', 192, 218, 28, '#fff', { b: 900 }); }
  else txt(g, `${I.toFixed(1)} ${SIGNS.amp}${s.mode ? ' · ' + (s.mode === 'series' ? 'טור' : 'מקביל') : ''}`, 192, 218, 30, PAL.ink, { b: 800 });
  g.restore();
}
/** לוח עומס: {load, broke:{}, off:{}, spread} */
export function loadBoard(g, w, h, s = {}) {
  base(g, w, h, 512, 320); box(g, 0, 0, 512, 320, '#1c2b25'); const load = s.load || 0;
  txt(g, SIGNS.loadBoard, 492, 32, 34, '#ffe58a', { a: 'right', b: 900 }); txt(g, `${load} ${SIGNS.loadUnit}`, 22, 32, 30, '#fff', { a: 'left' });
  BRIDGE.ids.forEach((id, i) => {
    const y = 90 + i * 76, cap = BRIDGE.cap[id], down = !!((s.broke && id in s.broke) || (s.off && s.off[id]));
    txt(g, SIGNS.bridgeNames[id], 492, y, 30, '#fff', { a: 'right' });
    for (let k = 0; k < BRIDGE.maxLoad; k++) box(g, 380 - k * 24, y - 14, 19, 28, k < load ? (down ? '#d8432f' : k < cap ? '#57d08a' : '#d8432f') : k < cap ? '#46584f' : '#2a3a33', 4);
    line(g, [[400 - cap * 24 - 2.5, y - 20], [400 - cap * 24 - 2.5, y + 20]], '#ffb13d', 4);
    txt(g, down ? SIGNS.gave : SIGNS.holds, 70, y, 28, down ? '#ff8a78' : '#9fe8bb');
    txt(g, SIGNS.arrows[id], 399, y + 30, 18, '#b8cfc4', { a: 'right', b: 500 });
  });
  g.restore();
}
/** מסך המנוע: {stroke 0..3 או null} */
export function strokeScreen(g, w, h, s = {}) {
  base(g, w, h, 448, 320); box(g, 0, 0, 448, 320, '#101820'); const k = s.stroke ?? null;
  txt(g, k === null ? SIGNS.off : SIGNS.strokeHead, 424, 28, 24, '#a9c6d3', { a: 'right', b: 500 });
  STROKES.forEach((q, i) => { const x = 334 - i * 108, on = i === k; box(g, x, 52, 102, 52, on ? ['#2a7fb8', '#5a5fb8', '#e8661b', '#6d6d6d'][i] : '#263440', 12); txt(g, q.name, x + 51, 79, 26, on ? '#fff' : '#8ea3b0', { max: 92, b: 800 }); });
  if (k !== null) { txt(g, `${k + 1}. ${STROKES[k].name}`, 424, 144, 40, '#ffe58a', { a: 'right', b: 900 }); para(g, STROKES[k].say, 424, 170, 400, 136, 30, '#fff'); }
  else para(g, EXHIBITS.engine.tryNow, 424, 130, 400, 160, 30, '#fff');
  g.restore();
}
/** לוח כוכבי הלכת: {sel 0..7 או null} */
export function planetScreen(g, w, h, s = {}) {
  base(g, w, h, 448, 320); box(g, 0, 0, 448, 320, '#0d1830'); const i = s.sel ?? null;
  if (i === null) { txt(g, SIGNS.pick, 224, 60, 34, '#ffe58a', { b: 900 }); }
  else {
    const p = planetInfo(i); txt(g, p.name, 424, 44, 44, '#ffe58a', { a: 'right', b: 900, max: 280 });
    const r = 10 + 46 * Math.sqrt(PLANETS[i].km / 142984); if (p.id === 'saturn') { g.strokeStyle = '#cbb783'; g.lineWidth = 7; g.beginPath(); g.ellipse(74, 74, r * 1.45, r * 0.45, -0.3, 0, TAU); g.stroke(); } dot(g, 74, 74, p.id === 'saturn' ? r * 0.8 : r, p.color);
    txt(g, SIGNS.order.replace('{n}', p.order), 424, 92, 28, '#fff', { a: 'right' });
    const t = p.earthYears < 2 ? SIGNS.days.replace('{n}', Math.round(p.days)) : SIGNS.years.replace('{n}', p.earthYears < 20 ? p.earthYears.toFixed(1) : Math.round(p.earthYears));
    txt(g, SIGNS.period.replace('{t}', t), 424, 136, 28, '#fff', { a: 'right' });
    txt(g, SIGNS.size.replace('{k}', 'פי ' + (p.size < 10 ? p.size.toFixed(p.size < 1 ? 2 : 1) : Math.round(p.size))), 424, 176, 28, '#fff', { a: 'right' });
    para(g, p.fact, 424, 196, 400, 60, 24, '#a9c6d3');
  }
  PLANETS.forEach((p, k) => { const x = 368 - k * 48; dot(g, x, 283, 6 + 14 * Math.sqrt(p.km / 142984), p.color); if (k === i) ring(g, x, 283, 24, '#fff', 3); });
  dot(g, 420, 283, 24, '#ffd23c');
  g.restore();
}

/* ===================== כרטיס החוקר, מפה ושלטים ===================== */
function stampMark(g, x, y, r, id) {
  g.save(); g.translate(x, y); g.rotate(((EXHIBIT_IDS.indexOf(id) % 3) - 1) * 0.16); ring(g, 0, 0, r, COLORS[id], 5); ring(g, 0, 0, r - 9, COLORS[id], 2);
  line(g, [[-r * 0.34, -r * 0.14], [-r * 0.08, r * 0.14], [r * 0.4, -r * 0.34]], COLORS[id], 8); txt(g, CARD.stamp, 0, r * 0.45, r * 0.34, COLORS[id], { b: 900 }); g.restore();
}
/** כרטיס החוקר: {stamps:{}} */
export function researcherCard(g, w, h, s = {}) {
  base(g, w, h, 600, 760); const got = s.stamps || {}, n = EXHIBIT_IDS.filter((i) => got[i]).length;
  box(g, 0, 0, 600, 760, '#fbf3da'); frame(g, 12, 12, 576, 736, PAL.teal, 8, 22);
  txt(g, CARD.title, 300, 62, 54, PAL.teal, { b: 900 }); txt(g, CARD.sub, 300, 110, 23, PAL.ink, { b: 500, max: 540 });
  EXHIBIT_IDS.forEach((id, i) => {
    const x = 482 - (i % 3) * 182, y = 204 + Math.floor(i / 3) * 176;
    g.setLineDash([9, 8]); ring(g, x, y, 62, got[id] ? 'rgba(0,0,0,0)' : '#b7ac8d', 4); g.setLineDash([]);
    if (got[id]) stampMark(g, x, y, 64, id); else txt(g, CARD.empty, x, y, 22, '#a89d80', { b: 500 });
    txt(g, EXHIBITS[id].name, x, y + 84, 24, got[id] ? COLORS[id] : PAL.ink, { max: 170 });
  });
  box(g, 150, 694, 300, 42, n === EXHIBIT_IDS.length ? PAL.gold : PAL.teal, 21); txt(g, CARD.count.replace('{n}', n).replace('{of}', EXHIBIT_IDS.length), 300, 716, 28, '#fff', { b: 900 });
  g.restore();
}
/** מפה: כמו שרואים מהכניסה (למטה), ‎+x בשמאל */
export const mapXY = (x, z, k = 9.8) => [320 - x * k, 640 - 45 - (z - (CENTER.z - RADIUS)) * k];
export function museumMap(g, w, h) {
  base(g, w, h, 640, 700); box(g, 0, 0, 640, 700, PAL.cream); box(g, 0, 0, 640, 70, PAL.teal); txt(g, SIGNS.mapTitle, 320, 37, 40, '#fff', { b: 900 });
  g.save(); g.translate(0, 45);
  const [cx, cy] = mapXY(0, CENTER.z); dot(g, cx, cy, RADIUS * 9.8, '#e7dfc8'); ring(g, cx, cy, RADIUS * 9.8, PAL.dark, 6);
  dot(g, cx, cy, 45, '#0d1830'); dot(g, cx, cy, 11, '#ffd23c'); for (const r of [22, 34]) ring(g, cx, cy, r, '#6f86b8', 2);
  txt(g, EXHIBITS.planets.name, cx, cy + 66, 25, PAL.ink, { max: 170 });
  EXHIBIT_IDS.filter((id) => id !== 'planets').forEach((id, i) => {
    const b = EXHIBIT_PLAN[id].box, [x, y] = mapXY(b.x, b.z);
    g.save(); g.translate(x, y); g.rotate(-b.ry); box(g, (-b.w * 9.8) / 2, -13, b.w * 9.8, 26, COLORS[id], 6); g.restore();
    const [lx0, ly] = mapXY(b.x * 0.62, CENTER.z + (b.z - CENTER.z) * 0.62), lx = id === 'water' || id === 'bridges' ? 320 + Math.sign(lx0 - 320) * 78 : lx0;
    box(g, lx - 70, ly - 17, 140, 34, '#fff', 8); frame(g, lx - 70, ly - 17, 140, 34, COLORS[id], 3); txt(g, `${EXHIBITS[id].name}`, lx, ly + 1, 21, PAL.ink, { max: 130 });
    dot(g, x, y, 13, '#fff'); txt(g, String(i + 1), x, y + 1, 18, COLORS[id], { b: 900, dir: 'ltr' });
  });
  const [ex, ey] = mapXY(0, CENTER.z - RADIUS); box(g, ex - 26, ey - 6, 52, 12, PAL.cream); arrow(g, ex, ey + 30, ex, ey - 12, PAL.red, 7); txt(g, SIGNS.here, ex + 90, ey + 24, 26, PAL.red, { b: 900 });
  const [tx, ty] = mapXY(-7, 7); box(g, tx - 30, ty - 12, 60, 24, PAL.teal, 6); txt(g, SIGNS.ticket, tx, ty + 1, 18, '#fff');
  const [px, py] = mapXY(0, CENTER.z + 22); box(g, px - 62, py - 14, 124, 28, PAL.gold, 8); txt(g, SIGNS.prizeDesk, px, py + 1, 20, PAL.ink, { max: 116 });
  g.restore(); g.restore();
}
export function entranceSign(g, w, h) {
  base(g, w, h, 1024, 220); box(g, 0, 0, 1024, 220, PAL.night); box(g, 0, 200, 1024, 10, PAL.gold);
  gearShape(g, 926, 98, 58, 14, PAL.gold, 0.1, PAL.night); gearShape(g, 848, 148, 26, 8, PAL.sky, 0.3, PAL.night);
  dot(g, 108, 104, 30, '#ffd23c'); ring(g, 108, 104, 52, '#6f86b8', 3); ring(g, 108, 104, 76, '#6f86b8', 3); dot(g, 160, 104, 9, PAL.sky); dot(g, 56, 48, 13, '#c8603a');
  txt(g, TITLE, 490, 82, 96, '#fff', { b: 900, max: 590 }); txt(g, `${SIGNS.entrance} · ${MOTTO}`, 490, 162, 40, PAL.gold, { max: 590 });
  g.restore();
}
function plate(g, w, h, head, sub, c) { base(g, w, h, 384, 128); box(g, 0, 0, 384, 128, c, 14); frame(g, 8, 8, 368, 112, '#fff', 3, 10); txt(g, head, 192, sub ? 50 : 66, 52, '#fff', { b: 900, max: 344 }); if (sub) txt(g, sub, 192, 96, 24, '#fff', { b: 500, max: 344 }); g.restore(); }
export const ticketSign = (g, w, h) => plate(g, w, h, SIGNS.ticket, SIGNS.ticketSub, PAL.teal);
export const prizeSign = (g, w, h) => plate(g, w, h, SIGNS.prizeDesk, CARD.sub, '#8a5a14');
/** תעודה על הקיר: {prize} */
export function certificate(g, w, h, s = {}) {
  base(g, w, h, 640, 480); box(g, 0, 0, 640, 480, '#fbf3da'); frame(g, 16, 16, 608, 448, PAL.gold, 12, 10); frame(g, 36, 36, 568, 408, PAL.teal, 3, 6);
  txt(g, CARD.certificate, 320, 100, 52, PAL.teal, { b: 900, max: 540 }); txt(g, TITLE, 320, 152, 30, PAL.ink, { b: 600 });
  para(g, CARD.certText, 320, 184, 480, 130, 32, PAL.ink, { a: 'center' });
  EXHIBIT_IDS.forEach((id, i) => dot(g, 512 - i * 48, 346, 17, s.prize ? COLORS[id] : '#d8d0b8'));
  gearShape(g, 320, 408, 26, 12, s.prize ? PAL.gold : '#c9c0a6', 0, '#fbf3da');
  g.restore();
}
const POSTER_ART = [
  (g) => { [0, 0.12, 0.3, 0.62].forEach((x, i) => box(g, 110 + x * 90, 190 - i * 36, 96, 32, ['#d8432f', '#f5b700', '#2f9a5a', '#3d7fd1'][i], 5)); box(g, 70, 224, 220, 12, PAL.oak, 4); },
  (g) => { dot(g, 180, 130, 62, '#ffd23c'); box(g, 156, 184, 48, 38, PAL.steel, 6); for (let i = 0; i < 9; i++) { const a = Math.PI * (0.95 + i * 0.1375); line(g, [[180 + Math.cos(a) * 76, 130 + Math.sin(a) * 76], [180 + Math.cos(a) * 100, 130 + Math.sin(a) * 100]], '#f5b700', 8); } line(g, [[164, 150], [174, 116], [186, 150], [196, 116]], '#a5662c', 4); },
  (g) => { gearShape(g, 140, 140, 70, 18, '#1f6e8c'); gearShape(g, 246, 178, 40, 10, '#d8432f', 0.2); },
];
export function poster(g, w, h, s = {}) {
  const i = (s.i || 0) % POSTERS.length, p = POSTERS[i], c = [COLORS.workshop, COLORS.light, COLORS.gears][i];
  base(g, w, h, 360, 512); box(g, 0, 0, 360, 512, PAL.cream); box(g, 0, 0, 360, 74, c); txt(g, p.head, 180, 39, 38, '#fff', { b: 900, max: 330 });
  g.save(); g.translate(0, 56); POSTER_ART[i](g); g.restore();
  p.lines.forEach((t, k) => txt(g, t, 180, 316 + k * 40, 30, PAL.ink, { max: 320, b: 600 }));
  box(g, 0, 466, 360, 46, c); txt(g, p.foot, 180, 490, 26, '#fff', { max: 330 });
  g.restore();
}

/* ---------- מידות. n — כמה תאים באטלס; live — קנבס קטן נפרד שמצויר מחדש בזמן אמת ---------- */
export const SIZES = {
  sign: { fn: sign, w: 508, h: 437, n: 9 }, museumMap: { fn: museumMap, w: 512, h: 560, n: 1 }, entranceSign: { fn: entranceSign, w: 768, h: 165, n: 1 },
  ticketSign: { fn: ticketSign, w: 256, h: 86, n: 1 }, prizeSign: { fn: prizeSign, w: 256, h: 86, n: 1 }, poster: { fn: poster, w: 270, h: 384, n: 3 },
  researcherCard: { fn: researcherCard, w: 360, h: 456, live: 'card' }, certificate: { fn: certificate, w: 384, h: 288, live: 'card' },
  ammeter: { fn: ammeter, w: 256, h: 171, live: 'electric' }, loadBoard: { fn: loadBoard, w: 384, h: 240, live: 'bridges' }, strokeScreen: { fn: strokeScreen, w: 320, h: 229, live: 'engine' }, planetScreen: { fn: planetScreen, w: 320, h: 229, live: 'planets' },
};
export const atlasKey = (name, state) => (name === 'sign' ? 'sign:' + state.id : name === 'poster' ? 'poster:' + state.i : name);
/** אטלס אחד: סידור בשורות. מחזיר {w, h, rects: {key: {x,y,w,h,name,state}}} */
export function atlasPlan() {
  const list = [];
  for (const [name, z] of Object.entries(SIZES)) { if (!z.n) continue; const states = name === 'sign' ? EXHIBIT_IDS.map((id) => ({ id })) : name === 'poster' ? POSTERS.map((_, i) => ({ i })) : [{}]; for (const state of states) list.push({ key: atlasKey(name, state), name, state, w: z.w, h: z.h }); }
  list.sort((a, b) => b.h - a.h || a.key.localeCompare(b.key));
  const rects = {}, W = 2048, pad = 4; let x = 0, y = 0, row = 0;
  for (const it of list) { if (x + it.w > W) { x = 0; y += row + pad; row = 0; } rects[it.key] = { x, y, w: it.w, h: it.h, name: it.name, state: it.state }; x += it.w + pad; row = Math.max(row, it.h); }
  return { w: W, h: y + row, rects };
}
/** כל הציורים בכל המצבים — לגיליון התצוגה ולבדיקה */
export const SHEET = () => [
  ...EXHIBIT_IDS.map((id) => ({ name: 'sign ' + id, w: 508, h: 437, draw: sign, state: { id } })),
  { name: 'museumMap', w: 512, h: 560, draw: museumMap, state: {} }, { name: 'entranceSign', w: 768, h: 165, draw: entranceSign, state: {} }, { name: 'ticketSign', w: 256, h: 86, draw: ticketSign, state: {} }, { name: 'prizeSign', w: 256, h: 86, draw: prizeSign, state: {} },
  ...POSTERS.map((_, i) => ({ name: 'poster ' + i, w: 270, h: 384, draw: poster, state: { i } })),
  { name: 'card empty', w: 360, h: 456, draw: researcherCard, state: { stamps: {} } }, { name: 'card some', w: 360, h: 456, draw: researcherCard, state: { stamps: { levers: true, gears: true, light: true, planets: true } } }, { name: 'card full', w: 360, h: 456, draw: researcherCard, state: { stamps: Object.fromEntries(EXHIBIT_IDS.map((i) => [i, true])) } },
  { name: 'certificate', w: 384, h: 288, draw: certificate, state: { prize: true } },
  { name: 'ammeter', w: 256, h: 171, draw: ammeter, state: { I: 1.5, mode: 'parallel', fuse: true } }, { name: 'ammeter fuse', w: 256, h: 171, draw: ammeter, state: { I: 0, fuse: false } },
  { name: 'loadBoard 5', w: 384, h: 240, draw: loadBoard, state: { load: 5 } }, { name: 'loadBoard 9', w: 384, h: 240, draw: loadBoard, state: { load: 9, broke: { beam: 1 }, off: { suspension: true } } },
  { name: 'stroke off', w: 320, h: 229, draw: strokeScreen, state: {} }, ...STROKES.map((_, k) => ({ name: 'stroke ' + k, w: 320, h: 229, draw: strokeScreen, state: { stroke: k } })),
  { name: 'planet none', w: 320, h: 229, draw: planetScreen, state: {} }, ...PLANETS.map((_, i) => ({ name: 'planet ' + i, w: 320, h: 229, draw: planetScreen, state: { sel: i } })),
];
