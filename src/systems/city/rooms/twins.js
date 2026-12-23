// מגדלי התאומים מבפנים (r4-inside-towers): לובי עם שערי כרטיס, קומה 29 (משרדים, חדר ישיבות, מטבחון) במגדל המערבי,
// והטרקלין והספרייה במגדל המזרחי. ביניהם גשר השמיים — מקום אמיתי בעולם (twins.deck.js), ולא חדר.
import { m } from './kit_mat.js';

const STEEL = m('metal', '#c9d2da', { gloss: 0.8 }), STEEL_D = m('metal', '#7f8d9b', { gloss: 0.6 }), GLASSY = m('flat', '#8fb6d6', { gloss: 0.9 }),
  DARK = m('flat', '#1f2730'), WHITE = m('flat', '#f4f6f8'), LED = m('flat', '#dcebff', { glow: 1 }), BLUE = m('flat', '#2f6fae'), WOOD = m('veneer', '#b98a58');
const GZ = -9.6, LANES = [-2.2, 0, 2.2]; // שורת השערים בלובי

const TENANTS = [
  ['47', 'ענן בקופסה — אחסון לעננים אמיתיים'], ['41', 'בורג ובניו, ייעוץ לברגים אבודים'], ['36', 'כהן, כהן, לוי ועוד כהן — עורכי דין'],
  ['29', 'דקה ורבע — ייעוץ בזמן קצר'], ['22', 'ועדה לתכנון ועדות (בע״מ)'], ['17', 'חומוס־דאטה: נתונים עם טחינה'],
  ['11', 'מיילים דחופים מאוד'], ['4', 'פקס־פורוורד — עדיין מחכים לפקס'],
];
const SLIDES = [
  ['תוכנית עבודה', 'שלב א׳: לקבוע ישיבה על הישיבה'], ['הגרף עולה!', 'כלומר, החזקנו אותו הפוך'], ['יעדים לרבעון', 'להגיע בזמן. לפחות פעם אחת'],
  ['לקוחות מרוצים', '3 מתוך 3 (שניים מהם קרובי משפחה)'], ['תקציב', 'בורקס: 62%. כל השאר: בדרך'], ['שאלות?', 'רק קצרות. המעלית מחכה'],
];
const WB = [
  ['משימות להיום', ['להתקשר לספק', 'למלא מים במתקן', 'למחוק את הלוח (לא!)']],
  ['רעיון גדול', ['אפליקציה שמזכירה', 'לפתוח את האפליקציה', 'שמזכירה']],
  ['תורנות קפה', ['ראשון — שמעון', 'שני — שמעון', 'שלישי — נו, שמעון']],
];

const title = (g, w, h, a, b, bg, fg) => { g.fillStyle = bg; g.fillRect(0, 0, w, h); g.direction = 'rtl'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = fg; g.font = `800 ${h * 0.2}px Arial`; g.fillText(a, w / 2, h * 0.3, w * 0.92); g.font = `600 ${h * 0.11}px Arial`; g.fillText(b, w / 2, h * 0.58, w * 0.92); };

const slideDraw = (g, w, h, t, R) => {
  const k = (R && R.mem.slide) || 0, s = SLIDES[k % SLIDES.length]; title(g, w, h, s[0], s[1], '#f3f7fb', '#1c3f66');
  g.fillStyle = '#2f6fae'; g.fillRect(0, 0, w, h * 0.07); g.textAlign = 'left'; g.font = `600 ${h * 0.07}px Arial`; g.fillStyle = '#7a8fa6'; g.fillText(`${(k % SLIDES.length) + 1} / ${SLIDES.length}`, w * 0.04, h * 0.92);
  const up = [0.14, 0.22, 0.18, 0.3, 0.26]; for (let i = 0; i < 5; i++) { g.fillStyle = i === k % 5 ? '#e0762c' : '#8fb6d6'; g.fillRect(w * (0.3 + i * 0.09), h * (0.92 - up[(i + k) % 5] * 0.8), w * 0.06, h * up[(i + k) % 5] * 0.8); }
};
const wbDraw = (g, w, h, t, R) => {
  const [head, list] = WB[((R && R.mem.wb) || 0) % WB.length]; g.fillStyle = '#fbfcfc'; g.fillRect(0, 0, w, h); g.direction = 'rtl'; g.textAlign = 'right'; g.textBaseline = 'middle';
  g.fillStyle = '#c0392b'; g.font = `800 ${h * 0.16}px Arial`; g.fillText(head, w * 0.94, h * 0.16, w * 0.88);
  g.strokeStyle = '#c0392b'; g.lineWidth = 4; g.beginPath(); g.moveTo(w * 0.94, h * 0.27); g.lineTo(w * 0.45, h * 0.28); g.stroke();
  g.fillStyle = '#1f4f9a'; g.font = `600 ${h * 0.12}px Arial`; list.forEach((l, i) => g.fillText('• ' + l, w * 0.92, h * (0.44 + i * 0.17), w * 0.86));
  g.strokeStyle = '#2e8b57'; g.beginPath(); g.moveTo(w * 0.05, h * 0.9); g.lineTo(w * 0.14, h * 0.7); g.lineTo(w * 0.22, h * 0.82); g.lineTo(w * 0.33, h * 0.55); g.stroke();
};
const liftDraw = (label) => (g, w, h, t) => { g.fillStyle = '#0b1420'; g.fillRect(0, 0, w, h); g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = 'rtl'; g.fillStyle = '#7fd4ff'; g.font = `800 ${h * 0.55}px Arial`; g.fillText(label || String(1 + (Math.floor(t * 1.3) % 47)), w * 0.62, h * 0.55); g.fillText(Math.floor(t * 0.4) % 2 ? '▼' : '▲', w * 0.2, h * 0.55); };
const cctv = (g, w, h, t) => {
  g.fillStyle = '#0a121a'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 4; i++) { const x = (i % 2) * w / 2 + 4, y = Math.floor(i / 2) * h / 2 + 4, cw = w / 2 - 8, ch = h / 2 - 8; g.fillStyle = ['#23384a', '#2a3d3a', '#33304a', '#3a3a30'][i]; g.fillRect(x, y, cw, ch); g.fillStyle = '#0e1a24'; g.fillRect(x, y + ch * 0.72, cw, ch * 0.28); g.fillStyle = '#cfe6ff'; const px = x + 8 + ((t * (9 + i * 5) + i * 60) % (cw - 20)); g.fillRect(px, y + ch * 0.45, 7, ch * 0.3); g.beginPath(); g.arc(px + 3.5, y + ch * 0.4, 5, 0, 6.3); g.fill(); g.font = `600 ${ch * 0.14}px Arial`; g.textAlign = 'left'; g.fillStyle = '#9ff0c0'; g.fillText('CAM ' + (i + 1), x + 5, y + ch * 0.14); }
};

// ---- חפצים מיוחדים ----
// זוג דלתות מעלית: מסגרת קבועה, ושתי כנפיים נעות (props)
function lift(K, id, side, u, floor) {
  const p = K.wall(side, u, 0.02);
  K.put([p.x, p.z, p.yaw], 0, 0, 0, (g) => {
    g.box(0, 0, 0.02, 1.9, 2.55, 0.02, DARK); for (const s of [-1, 1]) g.box(s * 1.0, 0, -0.06, 0.16, 2.55, 0.14, STEEL_D, { ao: 1 }); g.box(0, 2.45, -0.06, 2.16, 0.18, 0.14, STEEL_D, { bottom: true, ao: 1 });
    g.box(1.3, 1.05, -0.02, 0.16, 0.3, 0.05, STEEL, { bottom: true }); g.ball(1.3, 1.24, -0.06, 0.03, 0.03, 0.02, LED); g.ball(1.3, 1.14, -0.06, 0.03, 0.03, 0.02, LED);
  });
  const P = (lx) => K.pt([p.x, p.z, p.yaw], lx, -0.07);
  for (const s of [-1, 1]) { const q = P(s * 0.46); K.prop(id + (s < 0 ? 'L' : 'R'), [q.x, q.z, p.yaw], (g) => { g.box(0, 0, 0, 0.92, 2.44, 0.05, STEEL); g.box(-s * 0.4, 0.1, -0.03, 0.02, 2.2, 0.01, DARK); g.box(0, 1.05, -0.03, 0.6, 0.06, 0.01, STEEL_D); }); }
  const d = K.pt([p.x, p.z, p.yaw], 0, -0.14); K.screen({ x: d.x, z: d.z, y: 2.68, w: 0.9, h: 0.3, yaw: p.yaw, px: 256, fps: 1.5, draw: liftDraw(floor) });
}
function openLift(R, id) {
  const L = R.props[id + 'L'], Rr = R.props[id + 'R']; if (!L || !Rr || L.userData.busy) return; L.userData.busy = true;
  const a = { x: L.position.x, z: L.position.z }, b = { x: Rr.position.x, z: Rr.position.z }, dx = (b.x - a.x) * 0.82, dz = (b.z - a.z) * 0.82;
  R.sfx('ding', { volume: 0.5 }); R.slide(L, { x: a.x - dx, z: a.z - dz }, 0.6); R.slide(Rr, { x: b.x + dx, z: b.z + dz }, 0.6);
  R.after(4, () => { R.slide(L, a, 0.6); R.slide(Rr, b, 0.6, () => { L.userData.busy = false; }); });
}
// תוכנית כוכב בקטנה: שני מלבנים מסובבים, בקומות הולכות וצרות
function tower(g, x, y, z, r, h) {
  let yy = y; for (const [fh, f] of [[0.56, 1], [0.1, 0.86], [0.09, 0.72], [0.08, 0.56], [0.06, 0.4]]) { const th = h * fh; g.cyl(x, yy, z, r * f, r * f, th - 0.02, STEEL, 8); if (r > 0.15) for (let q = 0.13; q < th - 0.08; q += 0.13) g.cyl(x, yy + q, z, r * f * 1.015, r * f * 1.015, 0.035, GLASSY, 8, { noTop: true }); g.cyl(x, yy + th - 0.02, z, r * f * 1.04, r * f * 1.04, 0.02, LED, 8); yy += th; }
  for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4 + 0.39; g.rod([x + Math.cos(a) * r, y, z + Math.sin(a) * r], [x + Math.cos(a) * r, y + h * 0.56, z + Math.sin(a) * r], r * 0.07, STEEL_D, 4); }
  g.cyl(x, yy, z, r * 0.14, 0.004, h * 0.18, STEEL, 6);
}
const desk = (K, x, z, north, i) => K.desk([x, z, north ? Math.PI : 0], { w: 1.6, color: '#d9dee2', body: '#8b97a3', chair: ['#24476b', '#2b323b', '#3b5c52'][i % 3], lamp: i % 3 === 0, papers: i % 4 !== 1, pcx: i % 2 ? -0.2 : 0.1 });
const DESKS = [];
for (const [zs, zn] of [[-3.6, -4.42], [-9.6, -10.42]]) for (const x of [-8.3, -6.6, -4.9]) DESKS.push([x, zs, false], [x, zn, true]);
DESKS.push([0.2, -10.42, true], [1.9, -10.42, true]);
const worker = (k, v, extra) => { const [x, z, north] = DESKS[k]; return { id: 'w' + k, role: k % 2 ? 'visitor' : 'clerk', v, room: 'office', do: 'type', at: { x, z: z + (north ? -0.75 : 0.75), yaw: north ? Math.PI : 0, sit: true }, extra }; };

// ציורי המבואה לגשר: שני המגדלים, והגשר שנבנה ביניהם שלב אחרי שלב
const skyBack = (g, w, h, a = '#7fb4dc', b = '#f3e7cf') => { const q = g.createLinearGradient(0, 0, 0, h); q.addColorStop(0, a); q.addColorStop(1, b); g.fillStyle = q; g.fillRect(0, 0, w, h); };
const twoTowers = (g, w, h, x0, x1, tw, top) => { for (const x of [x0, x1]) { g.fillStyle = '#4c6a86'; g.fillRect(x - tw / 2, top, tw, h - top); g.fillStyle = 'rgba(255,240,200,.55)'; for (let r = 0; r < 14; r++) for (let c = 0; c < 4; c++) if ((r * 5 + c * 3 + (x > w / 2 ? 1 : 0)) % 4) g.fillRect(x - tw * 0.4 + c * tw * 0.21, top + h * 0.03 + r * h * 0.065, tw * 0.13, h * 0.035); } };
const bridgeStep = (i, title) => (g, w, h) => {
  skyBack(g, w, h, i === 3 ? '#2b4a86' : '#7fb4dc', i === 3 ? '#f2a65a' : '#f3e7cf'); const H = h * 0.82, y = H * 0.46, a = w * 0.3, b = w * 0.7; twoTowers(g, w, H, w * 0.18, w * 0.82, w * 0.24, H * 0.1); g.lineCap = 'round';
  g.strokeStyle = '#2d3e4f'; g.lineWidth = h * 0.012; g.beginPath(); g.moveTo(a, y); g.quadraticCurveTo(w / 2, y + H * (i ? 0.02 : 0.1), b, y); g.stroke();
  if (i > 0) { const n = i === 1 ? 3 : 6; g.fillStyle = '#c96a2a'; for (let k = 0; k < n; k++) g.fillRect(a + (k * (b - a)) / 6, y - H * 0.02, (b - a) / 6 - 2, H * 0.05); if (i === 1) { g.strokeStyle = '#f2b705'; g.beginPath(); g.moveTo(w * 0.56, H * 0.05); g.lineTo(w * 0.56, y - H * 0.02); g.stroke(); g.fillRect(w * 0.51, y - H * 0.02, w * 0.1, H * 0.05); } }
  if (i > 1) { g.fillStyle = '#bfe6f5'; g.fillRect(a, y - H * 0.13, b - a, H * 0.11); g.strokeStyle = '#ffffff'; g.lineWidth = 2; for (let k = 0; k <= 6; k++) { const x = a + (k * (b - a)) / 6; g.beginPath(); g.moveTo(x, y - H * 0.13); g.lineTo(x, y - H * 0.02); g.stroke(); } }
  if (i > 2) { g.fillStyle = '#1b2230'; for (let k = 0; k < 5; k++) { const x = a + ((k + 0.7) * (b - a)) / 5.6; g.fillRect(x - 2, y - H * 0.085, 5, H * 0.065); g.beginPath(); g.arc(x, y - H * 0.1, 3.6, 0, 7); g.fill(); } }
  g.fillStyle = '#f7f3e8'; g.fillRect(0, H, w, h - H); g.fillStyle = '#1d2f42'; g.font = `800 ${h * 0.115}px Rubik, Heebo, Arial`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = 'rtl'; g.fillText(`${i + 1} · ${title}`, w / 2, H + (h - H) * 0.52);
};
const bridgeCut = (g, w, h) => {
  g.fillStyle = '#16324c'; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(160,205,240,.14)'; g.lineWidth = 1; for (let x = 0; x < w; x += h / 8) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); } for (let y = 0; y < h; y += h / 8) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
  g.strokeStyle = '#d7ecfb'; g.lineWidth = 3; const a = w * 0.2, b = w * 0.66, y = h * 0.4; for (const [x, s] of [[a, -1], [b, 1]]) g.strokeRect(s < 0 ? x - w * 0.13 : x, h * 0.12, w * 0.13, h * 0.76); g.strokeRect(a, y, b - a, h * 0.17); for (let k = 0; k < 12; k++) { const x0 = a + (k * (b - a)) / 12, x1 = x0 + (b - a) / 12; g.beginPath(); g.moveTo(x0, k % 2 ? y : y + h * 0.17); g.lineTo(x1, k % 2 ? y + h * 0.17 : y); g.stroke(); }
  g.strokeStyle = g.fillStyle = '#ffc857'; g.lineWidth = 2.5; const m0 = w * 0.43; g.beginPath(); g.moveTo(m0, y + h * 0.19); g.lineTo(m0, h * 0.88); g.stroke(); for (const [yy, d] of [[y + h * 0.19, 1], [h * 0.88, -1]]) { g.beginPath(); g.moveTo(m0, yy); g.lineTo(m0 - 7, yy + d * 12); g.lineTo(m0 + 7, yy + d * 12); g.fill(); }
  g.direction = 'rtl'; g.textBaseline = 'middle'; g.textAlign = 'right'; g.font = `800 ${h * 0.1}px Rubik, Heebo, Arial`; g.fillText('118 מ׳', m0 - w * 0.015, h * 0.73); g.textAlign = 'right'; g.fillStyle = '#ffffff'; g.font = `900 ${h * 0.12}px Rubik, Heebo, Arial`; g.fillText('גשר השמיים', w * 0.975, h * 0.2); g.fillStyle = '#bfe0f5'; g.font = `600 ${h * 0.074}px Rubik, Heebo, Arial`; ['רצפת זכוכית', 'זז 3 ס״מ ברוח', '(זה בסדר)'].forEach((t, i) => g.fillText(t, w * 0.975, h * (0.4 + i * 0.15)));
};
export default {
  id: 'twins', style: 'office',
  storeys: [
    { id: 'g', name: 'לובי', y: 0, h: 3.4, rooms: [
      { id: 'lobby', name: 'לובי המגדלים', r: [-10, -15, 10, 0], h: 5, style: 'lobby', floor: m('marble', '#dfe5ea'), wall: m('plaster', '#e9eef2'), dado: m('stone', '#8695a5'), dadoH: 1.2, rail: STEEL, base: m('metal', '#56636f'), ceil: m('panel', '#eef2f6'), lampStep: 3.6, frameDark: true, windows: [{ side: 's', a: 0.7, b: 7.4, y0: 0.3, y1: 4.2 }, { side: 's', a: 12.6, b: 19.3, y0: 0.3, y1: 4.2 }] },
    ], doors: [{ at: [0, 0], w: 3, h: 2.8, kind: 'slide' }] },
    { id: 'f29', name: 'קומה 29', y: 12, h: 3.1, horizon: 0.22, rooms: [
      { id: 'office', name: 'קומה 29 — המשרדים', r: [-12, -14, 6, 0], floor: m('carpet', '#4f6580'), wall: m('plaster', '#e8edf1'), base: STEEL_D, lamps: 'strip', frameDark: true, windows: [{ side: 'n', n: 6, y0: 0.55, y1: 2.7 }, { side: 's', n: 5, y0: 0.55, y1: 2.7 }] },
      { id: 'meeting', name: 'חדר הישיבות', r: [6, -14, 12, -8.5], floor: m('carpet', '#6a4a55'), wall: m('slats', '#a9774a'), frameDark: true, windows: [{ side: 'e', n: 2, y0: 0.6, y1: 2.6 }], glass: [{ side: 'w', a: 1.9, b: 5.35, y0: 0.08, y1: 2.6 }] },
      { id: 'foyer', name: 'המבואה לגשר', r: [6, -8.5, 12, -5.5], floor: m('marble', '#cfd8e0'), wall: m('plaster', '#dfe6ec'), dado: m('slats', '#8a6238'), dadoH: 1.15, lamps: 'spot' },
      { id: 'kitchen', name: 'המטבחון', r: [6, -5.5, 12, 0], floor: m('tile', '#c4cdd2'), wall: m('plaster', '#f2e6cf'), frameDark: true, windows: [{ side: 's', n: 2 }] },
    ], doors: [
      { at: [6, -9.6], w: 1.2, h: 2.5, kind: 'slide', sign: 'חדר ישיבות' }, { at: [6, -7], w: 3, kind: 'open' }, { at: [6, -2.7], w: 2.6, h: 2.5, kind: 'open' },
    ] },
    { id: 'east', name: 'המגדל המזרחי', y: 22, h: 3.3, horizon: 0.22, rooms: [
      { id: 'lounge', name: 'הטרקלין', r: [-10, -12, 2, 0], style: 'wood', floor: m('herring', '#b08357'), wall: m('plaster', '#eee6d8'), dado: m('slats', '#7a5233'), dadoH: 1.1, frameDark: true, lampStep: 3.4, windows: [{ side: 's', n: 4, y0: 0.55, y1: 2.8 }, { side: 'n', a: 0.6, b: 3.4, y0: 0.55, y1: 2.8 }] },
      { id: 'library', name: 'הספרייה', r: [2, -12, 11, 0], style: 'wood', floor: m('carpet', '#5d3d3a'), wall: m('plaster', '#dccfb8'), dado: m('veneer', '#6e4a2f'), dadoH: 1.1, light: 0.85, lamps: 'spot', windows: [{ side: 'e', n: 3, y0: 0.7, y1: 2.6 }] },
    ], doors: [{ at: [2, -6], w: 4, h: 2.7, kind: 'open', frame: true }] },
  ],

  furnish: {
    lobby(K) {
      // שערי הכרטיסים: עמדות נירוסטה ומעקה מזכוכית עד הקירות
      const posts = [-3.3, -1.1, 1.1, 3.3];
      for (const x of posts) K.put([x, GZ, 0], 0.34, 1.5, 1.05, (g) => { g.box(0, 0, 0, 0.3, 0.98, 1.5, STEEL, { bev: 0.04 }); g.box(0, 0.98, 0, 0.34, 0.05, 1.54, DARK, { bev: 0.015 }); g.box(0, 1.03, 0.5, 0.18, 0.015, 0.24, LED); g.box(0, 0.45, 0.755, 0.06, 0.4, 0.01, LED); });
      for (const [a, b] of [[-9.9, -3.3], [3.3, 9.9]]) K.put([(a + b) / 2, GZ, 0], b - a, 0.12, 1.1, (g) => { const w = b - a; g.box(0, 1.02, 0, w, 0.06, 0.08, STEEL, { bottom: true }); g.box(0, 0.12, 0, w, 0.05, 0.05, STEEL_D, { bottom: true }); for (let i = 0; i <= 6; i++) g.box(-w / 2 + (w * i) / 6, 0, 0, 0.06, 1.04, 0.06, STEEL_D); for (let i = 0; i < 6; i++) g.box(-w / 2 + (w * (i + 0.5)) / 6, 0.2, 0, w / 6 - 0.14, 0.76, 0.02, GLASSY); });
      LANES.forEach((x, i) => K.prop('flap' + i, [x, GZ + 0.4, 0], (g) => { g.box(0, 0.22, 0, 1.86, 0.06, 0.05, BLUE, { bottom: true }); g.box(0, 0.86, 0, 1.86, 0.08, 0.05, BLUE, { bottom: true }); for (const s of [-0.88, -0.3, 0.3, 0.88]) g.box(s, 0.22, 0, 0.05, 0.72, 0.04, STEEL); }));
      K.sign({ text: 'למעליות — בכרטיס מבקר', x: 0, z: GZ, y: 3.11, w: 3.4, h: 0.44, yaw: Math.PI, bg: '#173a5c' });
      K.put([0, GZ, 0], 0, 0, 0, (g) => { for (const s of [-1.6, 1.6]) g.rod([s, 3.5, 0], [s, 5, 0], 0.012, STEEL_D, 4); g.box(0, 3.08, -0.03, 3.5, 0.5, 0.04, DARK, { bottom: true }); });
      // המעליות
      lift(K, 'liftA', 'n', 8, ''); lift(K, 'liftB', 'n', 11.4, '');
      K.sign({ text: 'מגדלי התאומים', x: -0.3, z: -14.9, y: 3.5, w: 6, h: 0.9, yaw: Math.PI, bg: '#132c47', fg: '#e8f2ff', frame: '#8fb6d6' });
      // קיר צמחים מאחורי האבטחה ובקצה הצפוני
      const wall = (side, u, w) => { const p = K.wall(side, u, 0.06); K.put([p.x, p.z, p.yaw], w, 0.3, 1, (g) => { g.box(0, 0.25, 0.04, w, 3.1, 0.06, m('leaf', '#3f7a3c'), { ao: 1 }); g.box(0, 0, -0.02, w + 0.1, 0.3, 0.3, DARK, { bev: 0.03 }); g.box(0, 3.35, 0.02, w + 0.1, 0.08, 0.12, STEEL, { bottom: true }); g.box(0, 3.33, -0.04, w - 0.1, 0.02, 0.05, LED, { bottom: true }); const cs = ['#4f8f3f', '#2f6635', '#7fae46', '#3f7a3c', '#a9c25a'].map((c) => m('leaf', c)); for (let i = 0, n = Math.round(w * 14); i < n; i++) { const x = -w / 2 + 0.2 + ((i * 0.618) % 1) * (w - 0.4), y = 0.45 + ((i * 0.4142) % 1) * 2.7; g.ball(x, y, -0.04, 0.17 + (i % 3) * 0.05, 0.13 + (i % 4) * 0.03, 0.1, cs[i % 5], 7, 5); } for (let i = 0; i < w * 2; i++) g.ball(-w / 2 + 0.3 + ((i * 0.77) % 1) * (w - 0.6), 0.9 + ((i * 0.31) % 1) * 1.8, -0.14, 0.05, 0.05, 0.04, m('flat', i % 2 ? '#f2c14e' : '#e96f5a'), 6, 4); }); };
      wall('e', 9.5, 7); wall('n', 16.8, 4.6); wall('n', 2.6, 3.6);
      // דלפק האבטחה
      K.counter([7.2, -5, -Math.PI / 2], { w: 3.4, n: 2, color: '#56708c', top: '#1f2730', glow: '#bfe0ff' });
      K.put([8.35, -5, -Math.PI / 2], 0, 0, 0, (g) => { g.box(0, 1.25, 0, 0.1, 0.5, 0.1, DARK); });
      K.tv([6.95, -4.2, -Math.PI / 2], { w: 0.7, h: 0.42, y: 1.14, draw: cctv, fps: 2 });
      K.sign({ text: 'אבטחה · כרטיסי מבקר', x: 6.8, z: -5, y: 0.45, w: 2.2, h: 0.32, yaw: -Math.PI / 2, bg: '#132c47' });
      K.prop('card', [6.75, -5.6, -Math.PI / 2], (g) => { g.box(0, 0, 0, 0.16, 0.015, 0.1, WHITE); g.box(0, 0.015, -0.025, 0.14, 0.003, 0.03, BLUE); }, { y: -0.4 });
      // פסל שני המגדלים (מסתובב)
      K.put([-4.6, -4.8, 0], 2.1, 2.1, 0.6, (g) => { g.cyl(0, 0, 0, 1.15, 1.1, 0.12, DARK, 24); g.cyl(0, 0.12, 0, 0.95, 0.9, 0.36, m('marble', '#3b4754'), 24); g.cyl(0, 0.48, 0, 1.0, 1.0, 0.04, STEEL, 24); g.cyl(0, 0.522, 0, 0.82, 0.82, 0.008, LED, 24); });
      K.prop('sculpt', [-4.6, -4.8, 0], (g) => { g.cyl(0, 0, 0, 0.78, 0.78, 0.05, STEEL_D, 24); tower(g, -0.38, 0.05, 0, 0.24, 2.6); tower(g, 0.38, 0.05, 0, 0.24, 2.6); g.box(0, 1.28, 0, 0.4, 0.09, 0.1, STEEL, { bottom: true }); g.box(0, 1.3, 0, 0.3, 0.04, 0.11, LED); g.rod([0, 1.28, 0], [-0.16, 0.85, 0], 0.014, STEEL, 4); g.rod([0, 1.28, 0], [0.16, 0.85, 0], 0.014, STEEL, 4); }, { y: 0.53 });
      K.sign({ text: 'שני מגדלים וגשר\nפלדה, 2.6 מ׳. לא לטפס', x: -4.6, z: -3.62, y: 0.16, w: 1.1, h: 0.28, yaw: Math.PI, bg: '#c9a64a', fg: '#2b2310', fg2: '#2b2310' });
      // לוח הדיירים
      const b = K.wall('w', 9, 0.03);
      K.put([b.x, b.z, b.yaw], 0, 0, 0, (g) => { g.box(0, 0.95, 0, 4.3, 2.75, 0.06, STEEL, { ao: 1, bottom: true }); g.box(0, 3.78, -0.04, 4.3, 0.04, 0.08, LED, { bottom: true }); });
      K.sign({ x: b.x + 0.05, z: b.z, y: 1.02, w: 4.15, h: 2.6, yaw: b.yaw, px: 512, key: 'tenants', draw: (g, w, h) => { g.fillStyle = '#10233a'; g.fillRect(0, 0, w, h); g.direction = 'rtl'; g.textBaseline = 'middle'; g.textAlign = 'right'; g.fillStyle = '#ffd98a'; g.font = `800 ${h * 0.1}px Arial`; g.fillText('דיירי המגדלים', w * 0.95, h * 0.08); TENANTS.forEach(([f, n], i) => { const y = h * (0.21 + i * 0.1); g.fillStyle = i % 2 ? '#162e4a' : '#1b3654'; g.fillRect(w * 0.03, y - h * 0.047, w * 0.94, h * 0.094); g.fillStyle = '#7fd4ff'; g.font = `800 ${h * 0.062}px Arial`; g.textAlign = 'right'; g.fillText(f, w * 0.94, y); g.fillStyle = '#eef4fb'; g.font = `600 ${h * 0.058}px Arial`; g.fillText(n, w * 0.85, y, w * 0.8); }); } });
      // פינת המתנה
      K.rug(-7, -2.2, 4.6, 3.2, { color: '#7f9bc0' });
      K.sofa([-7, -1.1, 0], { w: 2.6, color: '#2c4a68' }); K.table([-7, -2.6, 0], { w: 1.2, d: 0.6, h: 0.42, color: '#d9dee2', metal: true });
      K.put([-7, -2.6, 0], 0, 0, 0, (g) => { g.box(-0.2, 0.42, 0, 0.3, 0.02, 0.4, m('paper', '#ffffff')); g.cyl(0.3, 0.42, 0.05, 0.05, 0.05, 0.1, BLUE, 10); });
      K.sofa([-9.2, -2.6, Math.PI / 2], { w: 1.9, color: '#2c4a68' });
      for (const [x, z] of [[-9.3, -0.8], [-4.4, -0.8], [2.6, -0.7], [-2.6, -0.7], [9.2, -0.8], [-9.3, -8.7], [9.2, -10.6], [-9.3, -14.2]]) K.plant([x, z, 0], { s: 1.35, pot: '#56636f' });
      for (const x of [-6.5, 4.6]) K.column([x, -12.2, 0], { round: true, w: 0.6, color: '#c9d2da' });
      K.bench(K.wall('w', 2.2, 0.35), { n: 3 });
      K.picture(K.wall('e', 1.6), { kind: 'city', w: 1.8, h: 1.1 });
      K.vending([9.45, -12.6, -Math.PI / 2], { color: '#24476b' });
      // שטיח כחול מהדלת אל השערים
      K.rug(0, -4.8, 2.6, 8, { tex: 'carpet', color: '#2f4f74' });
    },
    office(K) {
      DESKS.forEach(([x, z, north], i) => desk(K, x, z, north, i));
      // מחיצות אריג בין הזוגות, עם פתקים
      for (const z of [-4.01, -10.01]) { K.box([-6.6, z, 0], 5.1, 1.18, 0.05, m('fabric', '#2f6fae')); K.put([-6.6, z, 0], 0, 0, 0, (g) => { for (let i = 0; i < 12; i++) for (const s of [-1, 1]) g.box(-2.3 + i * 0.41, 0.86 + (i % 3) * 0.07, s * 0.033, 0.11, 0.12, 0.004, m('flat', ['#ffe66d', '#ff9f8a', '#a8e6a1'][(i + (s > 0 ? 1 : 0)) % 3])); g.box(0, 1.18, 0, 5.14, 0.03, 0.08, STEEL); }); }
      K.box([1.05, -10.01, 0], 3.4, 1.18, 0.05, m('fabric', '#2f6fae'));
      K.put([1.05, -10.01, 0], 0, 0, 0, (g) => { g.box(0, 1.18, 0, 3.44, 0.03, 0.08, STEEL); for (let i = 0; i < 7; i++) g.box(-1.4 + i * 0.46, 0.8 + (i % 3) * 0.09, 0.033, 0.13, 0.14, 0.004, m('flat', ['#ffe66d', '#ff9f8a', '#a8e6a1'][i % 3])); g.box(0.1, 0.55, 0.033, 0.5, 0.34, 0.006, m('paper', '#ffffff')); });
      // פינת צוות: שולחן עגול גבוה עם שרפרפים, ולוח דפדוף
      K.rug(1.8, -5, 3.8, 3.4, { tex: 'carpet', color: '#c98a4a' });
      K.table([1.8, -5, 0], { round: true, w: 1.3, h: 1.02, color: '#b98a58', metal: true });
      for (const [a, b] of [[-0.95, 0], [0.95, 0.2], [0.1, 0.98], [-0.2, -0.95]]) K.chair([1.8 + a, -5 + b, 0], { kind: 'stool', color: '#24476b' });
      K.put([1.8, -5, 0], 0, 0, 0, (g) => { g.box(-0.2, 1.02, -0.1, 0.36, 0.02, 0.26, DARK, { bev: 0.005 }); g.box(-0.2, 1.04, -0.23, 0.36, 0.24, 0.015, DARK); g.box(0.28, 1.02, 0.1, 0.24, 0.008, 0.32, m('paper', '#fff6c8')); g.cyl(0.05, 1.02, 0.3, 0.045, 0.05, 0.11, m('flat', '#c8372d'), 10); g.cyl(0.35, 1.02, -0.28, 0.14, 0.14, 0.012, STEEL, 14); for (let i = 0; i < 3; i++) g.ball(0.29 + i * 0.07, 1.06, -0.28, 0.05, 0.035, 0.05, m('flat', '#c98a3e'), 8, 5); });
      K.put([3.9, -4.2, -1.1], 0.9, 0.5, 1.7, (g) => { for (const s of [-0.38, 0.38]) g.rod([s, 0, 0.15], [s * 0.7, 1.75, 0], 0.016, STEEL, 5); g.rod([0, 0, 0.45], [0, 1.6, 0.03], 0.016, STEEL, 5); g.box(0, 0.85, -0.01, 0.74, 0.95, 0.03, WHITE, { bottom: true }); g.box(0, 1.78, -0.01, 0.78, 0.07, 0.05, STEEL_D); for (let i = 0; i < 4; i++) g.box(0.05, 1.55 - i * 0.16, -0.028, 0.5 - (i % 2) * 0.16, 0.025, 0.004, m('flat', i ? '#1f4f9a' : '#c0392b')); });
      // לוח מחיק, מסך לוח זמנים ומעלית
      const wb = K.wall('w', 7.2, 0.03);
      K.tv([wb.x, wb.z, wb.yaw], { w: 2.4, h: 1.3, y: 0.95, draw: wbDraw, fps: 1, id: 'wb' });
      K.put([wb.x, wb.z, wb.yaw], 0, 0, 0, (g) => { g.box(0, 0.9, -0.08, 2.4, 0.04, 0.1, STEEL, { bottom: true }); for (const [i, c] of ['#c0392b', '#1f4f9a', '#2e8b57'].entries()) g.box(-0.5 + i * 0.22, 0.94, -0.09, 0.14, 0.03, 0.03, m('flat', c)); g.box(0.6, 0.94, -0.09, 0.16, 0.06, 0.06, DARK); });
      lift(K, 'liftC', 'w', 2.2, '29');
      K.sign({ text: 'קומה 29 · דקה ורבע ייעוץ', x: -11.9, z: -12, y: 2.2, w: 3, h: 0.42, yaw: Math.PI / 2, bg: '#132c47' });
      // פינת ההדפסה
      K.put([-1.9, -13.4, Math.PI], 0.9, 0.7, 1.15, (g) => { g.box(0, 0, 0, 0.86, 0.7, 0.66, m('drawers', '#d9dee2', { scale: 0.6 }), { bev: 0.02 }); g.box(0, 0.7, 0, 0.9, 0.3, 0.7, WHITE, { bev: 0.04 }); g.box(0.04, 1.0, 0.08, 0.72, 0.09, 0.46, DARK, { bev: 0.02 }); g.box(-0.26, 0.84, -0.355, 0.22, 0.09, 0.02, m('flat', '#7fe0ff', { glow: 1 })); g.box(0.14, 0.8, -0.355, 0.42, 0.03, 0.02, DARK); g.box(0.14, 0.76, -0.45, 0.44, 0.012, 0.22, STEEL_D); });
      K.prop('paper', [-2.04, -13.12, Math.PI], (g) => { g.box(0, 0, 0, 0.3, 0.006, 0.38, m('paper', '#ffffff')); g.box(0, 0.007, -0.05, 0.22, 0.002, 0.03, DARK); g.box(0, 0.007, 0.05, 0.22, 0.002, 0.16, m('flat', '#2f6fae')); }, { y: 0.79 });
      K.shelf(K.wall('n', 13.3, 0.2), { kind: 'files', w: 1.6, h: 1.4 }); K.shelf(K.wall('n', 15.2, 0.2), { kind: 'cabinet', w: 1.6, h: 1.1, color: '#8b97a3' });
      K.put(K.wall('n', 15.2, 0.2), 0, 0, 0, (g) => { g.box(-0.4, 1.1, 0, 0.34, 0.3, 0.28, m('flat', '#c9a24a')); g.box(0.2, 1.1, 0, 0.4, 0.2, 0.3, m('flat', '#b8453a')); g.box(0.22, 1.3, 0, 0.34, 0.14, 0.26, m('flat', '#d9cbb0')); });
      K.cooler([-3.4, -13.6, Math.PI]); K.bin([-0.9, -13.5, 0]);
      K.shelf(K.wall('s', 1.2, 0.2), { kind: 'shelves', w: 1.8, h: 1.1 }); K.shelf(K.wall('s', 16.4, 0.2), { kind: 'files', w: 1.8, h: 1.2 });
      for (const [x, z] of [[-11.4, -13.4], [5.3, -13.4], [5.3, -0.7], [-11.4, -0.7], [-2.6, -7.2]]) K.plant([x, z, 0], { s: 1.2 });
      K.rug(-6.6, -7, 7, 1.8, { tex: 'carpet', color: '#7d93b0' });
      K.sofa([0.6, -1.0, 0], { w: 2.4, color: '#e0762c', tex: 'fabric' }); K.table([0.6, -2.5, 0], { round: true, w: 0.9, h: 0.45, color: '#e9ecef', metal: true });
      K.picture(K.wall('n', 9), { kind: 'city', w: 0.9, h: 0.6, y: 2.0 });
      K.clock(K.wall('e', 2.6), { y: 2.3 });
      K.tv(K.wall('e', 2.9), { w: 2, y: 1.1, fps: 0.5, draw: (g, w, h, t) => title(g, w, h, 'לוח משמרות', ['היום: ישיבה על הישיבה', 'מחר: בורקס בקומה 29', 'המעלית תקינה. כרגע.'][Math.floor(t / 4) % 3], '#12304f', '#dcebff') });
    },
    meeting(K) {
      K.table([9.1, -11.2, Math.PI / 2], { w: 3, d: 1.25, color: '#5e3f29', chairs: 3, ends: false, chairKind: 'office', chairColor: '#24476b' });
      K.put([9.1, -11.2, 0], 0, 0, 0, (g) => { for (let i = 0; i < 6; i++) { const x = i % 2 ? 0.34 : -0.34, z = -1 + Math.floor(i / 2) * 1; g.box(x, 0.755, z, 0.24, 0.008, 0.32, m('paper', '#ffffff')); g.cyl(x * 0.45, 0.755, z + 0.22, 0.035, 0.035, 0.13, m('flat', '#8fd0ea', { gloss: 0.8 }), 8); } g.box(0, 0.755, 0, 0.26, 0.09, 0.3, DARK, { bev: 0.02 }); g.ball(0, 0.87, -0.05, 0.05, 0.05, 0.05, LED); });
      const s = K.wall('n', 2.8, 0.03); K.tv([s.x, s.z, s.yaw], { w: 2.8, h: 1.55, y: 0.95, draw: slideDraw, fps: 1.5, id: 'slide' });
      K.plant([11.4, -13.4, 0]); K.shelf(K.wall('s', 1, 0.2), { kind: 'cabinet', w: 1.6, h: 0.85, color: '#6e4a2f' });
      K.put(K.wall('s', 1, 0.2), 0, 0, 0, (g) => { g.box(-0.3, 0.85, 0, 0.5, 0.04, 0.3, STEEL); for (let i = 0; i < 6; i++) g.ball(-0.48 + (i % 3) * 0.18, 0.92, -0.07 + Math.floor(i / 3) * 0.14, 0.07, 0.05, 0.06, m('flat', '#d29a4a'), 8, 5); g.cyl(0.45, 0.85, 0, 0.08, 0.09, 0.28, m('flat', '#8fd0ea', { gloss: 0.8 }), 10); });
      K.clock(K.wall('s', 3.6), { y: 2.2 });
    },
    foyer(K) {
      // דלת הגשר: מסגרת פלדה וזכוכית כחולה מוארת
      K.put([11.9, -7, -Math.PI / 2], 0, 0, 0, (g) => { g.box(0, 0, 0, 2.2, 2.55, 0.04, m('flat', '#a9d4f2', { glow: 0.6 })); for (const x of [-1.12, 0, 1.12]) g.box(x, 0, -0.04, 0.08, 2.6, 0.08, STEEL, { ao: 1 }); g.box(0, 2.55, -0.04, 2.32, 0.1, 0.08, STEEL, { bottom: true }); g.box(0, 0.95, -0.05, 2.2, 0.06, 0.04, STEEL_D, { bottom: true }); for (const x of [-0.2, 0.2]) g.box(x, 0.85, -0.09, 0.04, 0.5, 0.04, STEEL); });
      K.sign({ text: 'גשר השמיים ←\nלטרקלין: 17 מ׳, גובה 118', x: 11.78, z: -7, y: 2.66, w: 2.2, h: 0.42, yaw: -Math.PI / 2, bg: '#173a5c' });
      K.plant([11.3, -8.1, 0], { s: 0.9 }); K.plant([11.3, -5.9, 0], { s: 0.9 });
      K.rug(9, -7, 5.4, 1.5, { tex: 'carpet', color: '#2f4f74' });
      // קיר הסיפור של הגשר: ארבעה שלבי בנייה (קיר צפון), ומולו חתך הגשר עם הגובה
      ['הכבל הראשון', 'הקורות עולות', 'רצפת הזכוכית', 'נפתח לקהל'].forEach((t, i) => K.picture(K.wall('n', 0.95 + i * 1.3, 0.02), { w: 1.05, h: 0.78, y: 1.32, frame: '#2d3e4f', kind: 'bridge' + i, draw: bridgeStep(i, t) }));
      K.picture(K.wall('s', 3, 0.02), { w: 3.6, h: 1.05, y: 1.3, frame: '#2d3e4f', kind: 'bridgeCut', draw: bridgeCut });
      K.bench(K.wall('s', 3, 0.35), { n: 2 });
      // פס אור על הרצפה מוביל אל הדלת
      for (const z of [-7.82, -6.18]) K.put([8.9, z, 0], 0, 0, 0, (g) => g.box(0, 0.002, 0, 5.2, 0.014, 0.05, m('flat', '#a9d4f2', { glow: 0.9 })));
    },
    kitchen(K) {
      K.kitchen(K.wall('e', 2.4, 0.33), { w: 3, color: '#3f5f86', top: '#e9ecef' });
      K.fridge(K.wall('e', 4.6, 0.38));
      K.put([11.55, -2.7, -Math.PI / 2], 0, 0, 0, (g) => { g.box(0, 0.91, 0, 0.42, 0.5, 0.36, DARK, { bev: 0.03 }); g.box(0, 1.41, 0, 0.3, 0.12, 0.26, STEEL, { bev: 0.02 }); g.box(0, 1.2, -0.2, 0.12, 0.08, 0.08, STEEL); g.box(0, 0.91, -0.22, 0.34, 0.025, 0.14, STEEL); g.box(0.13, 1.3, -0.185, 0.07, 0.04, 0.01, m('flat', '#7fffb0', { glow: 1 })); });
      K.prop('cup', [11.33, -2.7, -Math.PI / 2], (g) => { g.cyl(0, 0, 0, 0.045, 0.055, 0.11, WHITE, 12, { noTop: true }); g.cyl(0, 0.085, 0, 0.048, 0.048, 0.008, m('flat', '#5a3418'), 12); }, { y: 0.935 });
      K.table([8.4, -2.7, 0], { round: true, w: 1.1, color: '#e9ecef', metal: true, chairs: 3, chairColor: '#e0762c' });
      K.put([8.4, -2.7, 0], 0, 0, 0, (g) => { g.cyl(0, 0.75, 0, 0.22, 0.24, 0.02, STEEL, 16); for (let i = 0; i < 5; i++) g.ball(Math.cos(i * 1.26) * 0.1, 0.8, Math.sin(i * 1.26) * 0.1, 0.06, 0.06, 0.06, m('flat', ['#d8472f', '#e9c04a', '#7fae46'][i % 3]), 8, 6); });
      K.board(K.wall('w', 4.9, 0.03), { w: 0.9, h: 0.8 });
      K.sign({ text: 'מי ששתה — שוטף.\nכן, גם אתה', x: 11.9, z: -2.7, y: 2.2, w: 1.8, h: 0.5, yaw: -Math.PI / 2, bg: '#fff6c8', fg: '#4a3a10', fg2: '#4a3a10' });
      K.vending(K.wall('s', 5.4, 0.42), { color: '#24476b' }); K.bin([6.5, -5.1, 0]);
    },
    lounge(K) {
      // דגם העיר על שולחן
      K.put([-4, -6, 0], 3.2, 2.2, 0.85, (g) => {
        g.box(0, 0, 0, 2.6, 0.72, 1.6, m('veneer', '#6e4a2f'), { bev: 0.02 }); g.box(0, 0.72, 0, 3.2, 0.1, 2.2, m('veneer', '#8a5f3c'), { bev: 0.02, bottom: true });
        g.box(-0.25, 0.82, 0, 2.55, 0.02, 2.05, m('flat', '#8fae8a')); g.box(1.3, 0.82, 0, 0.5, 0.022, 2.05, m('flat', '#3a86b8', { gloss: 0.9 }));
        for (const z of [-0.5, 0.25, 0.75]) g.box(-0.25, 0.84, z, 2.55, 0.004, 0.09, m('flat', '#5a6068')); for (const x of [-1.0, -0.3, 0.55]) g.box(x, 0.84, 0, 0.09, 0.005, 2.05, m('flat', '#5a6068'));
        for (let i = 0; i < 56; i++) { const x = -1.42 + ((i * 0.618) % 1) * 2.3, z = -0.95 + ((i * 0.4142) % 1) * 1.9; if (Math.abs(x - 0.15) < 0.35 && Math.abs(z + 0.1) < 0.25) continue; const h = 0.05 + ((i * 7) % 9) * 0.018; g.box(x, 0.84, z, 0.09 + (i % 3) * 0.03, h, 0.09 + (i % 2) * 0.04, m('flat', ['#e9e4d8', '#d9b98a', '#c9d2da', '#c88a6a'][i % 4])); }
        tower(g, 0.0, 0.84, -0.1, 0.075, 0.62); tower(g, 0.3, 0.84, -0.1, 0.075, 0.62); g.box(0.15, 1.12, -0.1, 0.18, 0.025, 0.03, STEEL, { bottom: true });
        for (const [x, z] of [[1.28, -0.7], [1.3, 0.4]]) { g.box(x, 0.85, z, 0.1, 0.05, 0.24, WHITE, { bev: 0.02 }); }
      });
      K.prop('beacon', [-3.85, -6.1, 0], (g) => { g.ball(0, 0, 0, 0.055, 0.055, 0.055, m('flat', '#ff5a3c', { glow: 1 })); g.rod([0, 0, 0], [0, -0.1, 0], 0.008, DARK, 4); }, { y: 1.02 });
      K.sign({ text: 'העיר שלנו · קנה מידה 1:800', x: -4, z: -4.89, y: 0.74, w: 1.8, h: 0.1, yaw: Math.PI, bg: '#c9a64a', fg: '#2b2310' });
      // דוכן הקפה
      K.counter([-3.6, -10.6, Math.PI], { w: 3.4, n: 2, pcs: 0, color: '#6e4a2f' });
      K.put([-3.6, -10.6, Math.PI], 0, 0, 0, (g) => { g.box(-1.1, 1.08, -0.05, 0.6, 0.42, 0.34, STEEL, { bev: 0.04 }); g.box(-1.1, 1.5, -0.05, 0.5, 0.05, 0.3, DARK); for (let i = 0; i < 4; i++) g.cyl(-1.3 + i * 0.13, 1.55, -0.05, 0.045, 0.035, 0.08, WHITE, 8); for (const x of [0.2, 0.75]) { g.cyl(x, 1.08, -0.1, 0.2, 0.2, 0.02, STEEL, 16); for (let i = 0; i < 6; i++) g.ball(x + Math.cos(i) * 0.1, 1.13, -0.1 + Math.sin(i) * 0.1, 0.08, 0.045, 0.07, m('flat', x < 0.5 ? '#c98a3e' : '#8a5a30'), 8, 5); } g.cyl(1.3, 1.08, -0.05, 0.1, 0.12, 0.3, m('flat', '#8fd0ea', { gloss: 0.8 }), 12); });
      K.prop('mug', [-3.4, -10.25, Math.PI], (g) => { g.cyl(0, 0, 0, 0.05, 0.06, 0.12, m('flat', '#2f6fae'), 12, { noTop: true }); g.cyl(0, 0.095, 0, 0.053, 0.053, 0.008, m('flat', '#5a3418'), 12); }, { y: 1.08 });
      K.shelf(K.wall('n', 6.4, 0.2), { kind: 'glass', w: 2.4, h: 2.1 });
      K.sign({ text: 'קפה ומאפה · כשר למהדרין', x: -3.6, z: -11.9, y: 2.5, w: 3, h: 0.42, yaw: Math.PI, bg: '#4a2f1c', fg: '#ffe2a6' });
      // ישיבה
      K.rug(-7, -3, 4.4, 3.6, { color: '#a9584a' });
      K.sofa([-7, -1.2, 0], { w: 2.4, color: '#7a4a32' }); K.sofa([-7, -4.7, Math.PI], { w: 2.4, color: '#7a4a32' }); K.table([-7, -3, 0], { w: 1.3, d: 0.7, h: 0.42, color: '#5e3f29' });
      K.put([-7, -3, 0], 0, 0, 0, (g) => { g.box(-0.3, 0.42, 0, 0.26, 0.04, 0.34, m('flat', '#8c2f2a')); g.box(-0.28, 0.46, 0.02, 0.24, 0.035, 0.32, m('flat', '#23486e')); g.cyl(0.25, 0.42, 0, 0.05, 0.05, 0.1, WHITE, 10); g.cyl(0.42, 0.42, 0.12, 0.13, 0.13, 0.015, STEEL, 14); });
      for (const x of [-1.2, 0.4]) K.table([x, -2.2, 0], { round: true, w: 0.9, color: '#e7dcc6', chairs: 2, chairColor: '#7a4a32' });
      for (const [x, z] of [[-9.4, -11.4], [-9.4, -0.7], [1.4, -11.4], [1.4, -0.7]]) K.plant([x, z, 0], { s: 1.3 });
      // דלת הגשר
      K.put([-9.9, -7.4, Math.PI / 2], 0, 0, 0, (g) => { g.box(0, 0, 0, 2.2, 2.55, 0.04, m('flat', '#a9d4f2', { glow: 0.6 })); for (const x of [-1.12, 0, 1.12]) g.box(x, 0, -0.04, 0.08, 2.6, 0.08, STEEL, { ao: 1 }); g.box(0, 2.55, -0.04, 2.32, 0.1, 0.08, STEEL, { bottom: true }); for (const x of [-0.2, 0.2]) g.box(x, 0.85, -0.09, 0.04, 0.5, 0.04, STEEL); });
      K.sign({ text: 'גשר השמיים ←\nאל המשרדים, 17 מ׳', x: -9.78, z: -7.4, y: 2.68, w: 2.2, h: 0.46, yaw: Math.PI / 2, bg: '#173a5c' });
      lift(K, 'liftD', 's', 10.3, '29');
      K.picture(K.wall('w', 10, 0.02), { kind: 'hills', w: 1.4, h: 0.9 });
    },
    library(K) {
      for (let i = 0; i < 4; i++) K.shelf(K.wall('n', 1.2 + i * 2.2, 0.2), { kind: 'books', w: 2.1, h: 2.5, gaps: i % 2 === 1 });
      for (let i = 0; i < 3; i++) K.shelf(K.wall('s', 1.2 + i * 2.2, 0.2), { kind: 'books', w: 2.1, h: 2.1 });
      for (const [x, z] of [[4.6, -8], [8.2, -8], [4.6, -4], [8.2, -4]]) {
        K.table([x, z, 0], { w: 1.7, d: 0.85, color: '#6e4a2f' });
        K.chair([x, z + 0.75, 0], { kind: 'wood' }); K.chair([x, z - 0.75, Math.PI], { kind: 'wood' });
        K.put([x, z, 0], 0, 0, 0, (g) => { g.cyl(0.55, 0.75, 0, 0.1, 0.1, 0.02, DARK, 10); g.rod([0.55, 0.77, 0], [0.55, 1.08, 0], 0.012, STEEL, 5); g.cyl(0.55, 1.05, 0, 0.17, 0.09, 0.12, m('flat', '#1f6b4a'), 12); g.cyl(0.55, 1.045, 0, 0.14, 0.14, 0.008, m('flat', '#fff2cf', { glow: 1 }), 12, { bottom: true }); g.box(-0.3, 0.75, 0.08, 0.2, 0.025, 0.28, m('paper', '#ffffff')); g.box(-0.08, 0.75, 0.08, 0.2, 0.025, 0.28, m('paper', '#f4efdc')); g.box(-0.6, 0.75, -0.2, 0.2, 0.09, 0.26, m('flat', '#8c2f2a')); });
      }
      K.rug(6.4, -6, 6.4, 1.6, { color: '#b9a06a' });
      K.sign({ text: 'ששש… קוראים', x: 2.1, z: -10, y: 2.3, w: 1.6, h: 0.36, yaw: Math.PI / 2, bg: '#1f4a35' });
      K.put([10.3, -11.2, -0.8], 0.5, 0.5, 1.2, (g) => { g.cyl(0, 0, 0, 0.22, 0.18, 0.04, DARK, 12); g.cyl(0, 0.04, 0, 0.03, 0.03, 0.9, m('veneer', '#6e4a2f'), 8); g.ball(0, 1.14, 0, 0.22, 0.22, 0.22, m('flat', '#3a86b8', { gloss: 0.7 }), 14, 10); g.ball(0.06, 1.2, -0.14, 0.13, 0.1, 0.11, m('flat', '#c9a24a'), 8, 6); });
      K.plant([2.6, -11.4, 0]); K.plant([10.4, -0.7, 0]);
    },
  },

  people: [
    { id: 'guard', role: 'guard', room: 'lobby', at: [8.1, -4.3, -Math.PI / 2], name: 'שמעיה המאבטח', lines: ['כרטיס מבקר מקבלים פה. בלי כרטיס — רק עד השער.', 'המעלית עושה 118 מטר בעשר שניות. האוזניים פחות אוהבות.', 'הפסל? לא לטפס. כבר ניסו.'] },
    { id: 'deskman', role: 'clerk', v: 1, room: 'lobby', at: [8.1, -5.8, -Math.PI / 2] },
    { role: 'visitor', v: 2, room: 'lobby', roam: [[-1, -3], [-2.4, -7.6], [4, -2.5], [2, -6.5]] },
    { id: 'courier', role: 'worker', v: 1, room: 'lobby', at: [-7.6, -6.6, -Math.PI / 2], name: 'שליח', lines: ['״חומוס־דאטה, קומה 17״. אין לי מושג אם זו חבילה או ארוחת צהריים.'] },
    { role: 'elder', room: 'lobby', at: { x: -7.4, z: -1.15, yaw: 0, sit: true } },
    { role: 'boy', v: 1, room: 'lobby', at: [-3.4, -5.6, -Math.PI / 2], extra: true },
    { role: 'visitor', v: 0, room: 'lobby', roam: [[-6, -12], [6, -12], [2, -13]] },
    worker(0, 0), worker(3, 2), worker(4, 1), worker(7, 0), worker(9, 2), worker(12, 1), worker(5, 3, true), worker(10, 3, true),
    { id: 'boss', role: 'officer', v: 1, room: 'office', name: 'המנהל', roam: [[-9, -7], [-3, -7.2], [3.5, -7], [1, -12.4], [-1.5, -5]], wait: [3, 7], lines: ['(בטלפון) כן… לא… בוא נקבע על זה ישיבה.', 'מדפיסים משהו? רק צד אחד. לא, שני צדדים. אתה יודע מה, אל תדפיס.'] },
    { id: 'presenter', role: 'clerk', v: 2, room: 'meeting', at: [7.6, -13, Math.PI / 2], do: 'point', name: 'המרצה', lines: ['כמו שרואים בגרף — רואים גרף.'] },
    { role: 'visitor', v: 3, room: 'meeting', at: { x: 9.98, z: -11.2, yaw: -Math.PI / 2, sit: true } },
    { role: 'clerk', v: 0, room: 'meeting', at: { x: 8.22, z: -10.2, yaw: Math.PI / 2, sit: true }, extra: true },
    { id: 'shimon', role: 'worker', v: 2, room: 'kitchen', at: [10.6, -1.4, -Math.PI / 4], name: 'שמעון', lines: ['שוב תורנות קפה. שלושה ימים ברצף.', 'המקרר: כל קופסה עם שם. חוץ מהטובות.'] },
    { id: 'barista', role: 'seller', room: 'lounge', at: [-4.4, -11.4, Math.PI], name: 'מוכר הקפה', lines: ['אספרסו, הפוך, או ״משהו שיעיר אותי״?', 'הדגם? בניתי אותו בהפסקות. שבע שנים של הפסקות.'] },
    { role: 'elder', v: 1, room: 'lounge', at: { x: -7.4, z: -1.25, yaw: 0, sit: true }, name: 'דייר ותיק', lines: ['מפה רואים את כל העיר. אני רואה בעיקר את הספה.'] },
    { role: 'boy', v: 2, room: 'lounge', at: [-2.2, -6, -Math.PI / 2], name: 'ילד', lines: ['אבא, הבית שלנו בדגם! זה ה… לא, זה פירור.'] },
    { role: 'visitor', v: 1, room: 'library', at: { x: 4.6, z: -7.25, yaw: 0, sit: true } },
    { role: 'clerk', v: 1, room: 'library', at: { x: 8.2, z: -4.75, yaw: Math.PI, sit: true } },
  ],

  actions: (R) => {
    const bridge = (spot) => R.menu('לצאת אל גשר השמיים?', [{ label: 'לצאת לגשר (גובה 118 מ׳)', run: () => { const api = R.api('city'); R.exit(); setTimeout(() => { const d = api && api.decks(); if (d) d.open('twins_bridge', { spot }); }, 60); } }]);
    const lifts = (id) => { openLift(R, id); R.lift([{ storey: 0, label: 'הלובי', at: { x: -0.3, z: -13, yaw: Math.PI } }, { storey: 1, label: 'קומה 29 — המשרדים (מגדל מערבי)', at: { x: -10.4, z: -2.2, yaw: Math.PI / 2 } }, { storey: 2, label: 'הטרקלין (מגדל מזרחי)', at: { x: -8.3, z: -1.6, yaw: 0 } }]); };
    return [
      { id: 'card', room: 'lobby', at: [5.9, -5], r: 1.6, text: () => (R.mem.card ? 'דלפק האבטחה' : 'לקבל כרטיס מבקר'), run: () => { if (R.mem.card) return 'שמעיה: כבר יש לך כרטיס. אחד לאדם, גם אם הוא נחמד.'; R.mem.card = true; const c = R.props.card; if (c) { c.position.y = 1.09; R.slide(c, { x: c.position.x - 0.3, z: c.position.z }, 0.8); } R.sfx('ding', { volume: 0.5 }); const g = R.people.get('guard'); if (g) R.say(g, 'הנה כרטיס. מחזירים ביציאה. כן, כולם אומרים שיחזירו.'); } },
      { id: 'gate', room: 'lobby', at: [0, GZ + 1.3], r: 1.5, text: 'להעביר כרטיס בשער', run: () => { if (!R.mem.card) { R.sfx('beep', { volume: 0.6 }); return 'ביפ! אין כרטיס. דלפק האבטחה מימין.'; } R.gateT = 4; R.sfx('ding', { volume: 0.5 }); return 'ביפ־ביפ. ברוך הבא, מבקר!'; } },
      { id: 'lift', room: 'lobby', at: [-0.3, -13.6], r: 1.9, text: 'המעלית', sub: '47 קומות, בלי מוזיקה', run: () => lifts('liftA') },
      { id: 'sculpt', room: 'lobby', at: [-4.6, -3.1], r: 1.5, text: 'ללחוץ על הכפתור של הפסל', run: () => { R.mem.spin = !R.mem.spin; return R.mem.spin ? 'הפסל מסתובב. המגדלים האמיתיים, למרבה המזל, לא.' : 'עצרנו את הפסל.'; } },
      { id: 'board', room: 'lobby', at: [-8.5, -6], r: 1.6, text: 'לוח הדיירים', run: () => R.menu('את מי מחפשים?', [{ label: 'ועדה לתכנון ועדות', run: () => 'קומה 22. הם עוד לא החליטו אם לפתוח את הדלת.' }, { label: 'בורג ובניו', run: () => 'קומה 41. אם איבדת בורג — קח מספר.' }, { label: 'ענן בקופסה', run: () => 'קומה 47. הכי קרוב לעננים שיש.' }]) },

      { id: 'lift29', room: 'office', at: [-11, -2.2], r: 1.8, text: 'המעלית', sub: 'קומה 29', run: () => lifts('liftC') },
      { id: 'wb', room: 'office', at: [-10.8, -6.8], r: 1.8, text: 'למחוק ולכתוב בלוח', run: () => { R.mem.wb = ((R.mem.wb || 0) + 1) % WB.length; R.redraw('wb'); return 'מחקת. מישהו יתלונן, ואחר כך יעתיק את הרעיון.'; } },
      { id: 'print', room: 'office', at: [-1.9, -12.4], r: 1.5, text: 'להדפיס', run: () => { const p = R.props.paper; if (!p || p.userData.busy) return 'המדפסת חושבת. אל תלחץ שוב.'; p.userData.busy = true; const z = p.position.z; R.sfx('beep', { volume: 0.4 }); R.work(2.5, 'מדפיס…', () => { R.slide(p, { x: p.position.x, z: z + 0.34 }, 1.2, () => R.after(5, () => { p.position.z = z; p.userData.busy = false; })); R.toast('יצא דף אחד. ביקשת דף אחד — נס!'); }); } },

      { id: 'slide', room: 'meeting', at: [7.7, -12], r: 1.6, text: 'להעביר שקף', run: () => { R.mem.slide = ((R.mem.slide || 0) + 1) % SLIDES.length; R.redraw('slide'); R.sfx('click', { volume: 0.6 }); const p = R.people.get('presenter'); if (p) R.say(p, ['ואז, כמובן…', 'כאן חשוב לעצור ולהנהן.', 'את זה תדלגו, זה סודי.', 'שאלות בסוף. לא, גם לא אז.'][R.mem.slide % 4]); } },
      { id: 'mseat', room: 'meeting', at: [9.1, -9.3], r: 1.3, text: 'לשבת בראש השולחן', run: () => { R.sit({ x: 9.1, z: -9.25, yaw: 0, sit: true }); return 'ישבת. כולם מחכים שתגיד משהו חכם.'; } },

      { id: 'bridge29', room: 'foyer', at: [11, -7], r: 1.6, text: 'אל גשר השמיים', run: () => bridge('west') },
      { id: 'window29', room: 'foyer', at: [7.4, -7], r: 1.4, text: 'להקשיב לרוח', run: () => { R.sfx('wind', { volume: 0.4 }); return 'מעבר לדלת — 118 מטר של אוויר. ורצפת זכוכית.'; } },

      { id: 'coffee', room: 'kitchen', at: [10.7, -2.7], r: 1.4, text: 'להכין קפה', sub: 'חינם לעובדים (ולמבקרים שקטים)', run: () => { const c = R.props.cup; if (!c || c.userData.busy) return 'הכוס כבר בדרך.'; c.userData.busy = true; const x = c.position.x; R.work(2.6, 'המכונה מטפטפת…', () => { R.slide(c, { x: x - 0.45, z: c.position.z }, 0.8, () => R.after(6, () => { c.position.x = x; c.userData.busy = false; })); const s = R.people.get('shimon'); if (s) R.say(s, 'תשטוף אחר כך. אני לא תורן של הכוסות.'); }); } },
      { id: 'fridge', room: 'kitchen', at: [10.7, -0.9], r: 1.2, text: 'להציץ במקרר', run: () => 'קופסה עם פתק: ״של שמעון. גם אם אתה שמעון אחר״.' },

      { id: 'model', room: 'lounge', at: [-4, -4.2], r: 1.5, text: 'להביט בדגם העיר', sub: 'ולהדליק את ״אתה כאן״', run: () => { const b = R.props.beacon; if (b && !b.userData.busy) { b.userData.busy = true; R.slide(b, { x: b.position.x, z: b.position.z, y: 1.75 }, 0.8, () => R.after(2.5, () => R.slide(b, { x: b.position.x, z: b.position.z, y: 1.02 }, 0.8, () => { b.userData.busy = false; }))); } return 'אתה כאן: בטרקלין, במגדל המזרחי, בנקודה האדומה שעולה.'; } },
      { id: 'coffee2', room: 'lounge', at: [-3.6, -9.6], r: 1.5, text: 'קפה ומאפה — ₪14', run: () => { const c = R.props.mug; if (!c || c.userData.busy) return 'רגע, עוד לא סיימת את הקודם.'; if (!R.pay(14, 'coffee')) return; c.userData.busy = true; const z = c.position.z; R.slide(c, { x: c.position.x, z: z + 0.3 }, 0.8, () => R.after(6, () => { c.position.z = z; c.userData.busy = false; })); const s = R.people.get('barista'); if (s) R.say(s, 'בתאבון. המאפה מהבוקר — של היום, אני מדגיש.'); } },
      { id: 'bridgeE', room: 'lounge', at: [-9, -7.4], r: 1.6, text: 'אל גשר השמיים', run: () => bridge('east') },
      { id: 'liftE', room: 'lounge', at: [-8.3, -1], r: 1.5, text: 'המעלית', run: () => lifts('liftD') },

      { id: 'book', room: 'library', at: [5.6, -10.8], r: 1.6, text: 'לקחת ספר מהמדף', run: () => R.menu('איזה ספר?', [{ label: '״איך לנהל ישיבה בחמש דקות״', run: () => 'הספר ריק. זו כנראה הנקודה.' }, { label: '״תולדות הגשר״', run: () => 'עמוד 1: בנו אותו בגובה 118 מ׳ כדי שאף אחד לא יקצר ברגל דרך הגינה.' }, { label: '״מסכת ברגים״ — מאת בורג ובניו', run: () => 'שלוש מאות עמודים. הבורג עדיין לא נמצא.' }]) },
      { id: 'quiet', room: 'library', at: [6.4, -6], r: 1.5, text: 'לשבת ליד שולחן שקט', run: () => { R.sit({ x: 4.6, z: -3.25, yaw: 0, sit: true }); return 'שקט. אפשר לשמוע מעלית מקומה 4.'; } },
    ];
  },

  start(R) { R.gateT = 0; R.prevZ = null; },
  step(R, dt) {
    const s = R.st, m2 = R.mem;
    if (m2.spin && R.props.sculpt) R.props.sculpt.rotation.y += dt * 0.6;
    if (s.si !== 0) { R.prevZ = null; return; }
    // בלי כרטיס לא עוברים את שורת השערים צפונה
    const line = GZ + 0.75;
    if (!m2.card && R.prevZ != null && R.prevZ >= line && s.z < line) { s.z = line; if (!(R.warnT > 0)) { R.warnT = 4; R.sfx('beep', { volume: 0.5 }); R.toast('השער סגור — צריך כרטיס מבקר מדלפק האבטחה', 'badge'); } }
    R.prevZ = s.z; if (R.warnT > 0) R.warnT -= dt; if (R.gateT > 0) R.gateT -= dt;
    LANES.forEach((x, i) => { const f = R.props['flap' + i]; if (!f) return; const open = m2.card && (Math.hypot(s.x - x, s.z - GZ) < 1.8 || (i === 1 && R.gateT > 0)); const to = x + (open ? 1.75 : 0); f.position.x += Math.sign(to - f.position.x) * Math.min(Math.abs(to - f.position.x), dt * 4); f.visible = Math.abs(f.position.x - x) < 1.6; });
  },
};
