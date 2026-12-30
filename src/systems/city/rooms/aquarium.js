// האקווריום הגדול מבפנים (r8-reef). סיבוב אחד: לובי עם חלון ענק אל המכל הגדול ← אולם הים (ימינה) ← גלריה עם שלל האונייה ← מנהרת הזכוכית
// ← בריכת הפינגווינים ← אולם האגם ← הלובי. מה ששוחה: aquarium_life.js; התוכנית והשלטים: aquarium_data.js. נבנה על ערכת החדרים (docs/v2/rooms_kit.md).
// תרומה: דג מהצידנית נכנס למכל של המין שלו, ועל המכל לוחית "נתרם על ידי יוסף". הקנייה והניהול: הנכס co_aqua (economy/assets.js).
import * as THREE from 'three';
import { m } from './kit_mat.js';
import { FONT } from './kit_signs.js';
import { FISH, TANK as T, OCEAN as O, PRIZE } from './aquarium_data.js';
import { createLife } from './aquarium_life.js';
import { PARTS } from '../../sealife/dive/reef_geo.js';
import { reefMaterial } from '../../sealife/dive/reef_mat.js';

const P = Math.PI, HP = P / 2;
const night = m('plaster', '#2f6f8c'), navy = m('plaster', '#1d4f69'), white = m('plaster', '#dfe9ea'), sand = m('terrazzo', '#cfc3a8', { gloss: 0.7 }), slate = m('terrazzo', '#7d9ba6', { gloss: 0.75 }), glowC = m('flat', '#a9f1ff', { glow: 1 }), steel = m('metal', '#aebcc2'), wood = m('veneer', '#a9794c', { gloss: 0.3 }), blk = m('flat', '#0e2634'), rail = m('metal', '#c9d4d8');
const dark = { wall: night, dado: navy, dadoH: 0.62, rail: m('flat', '#49c6dc', { glow: 0.55 }), base: blk, ceil: m('plaster', '#1f4a60'), floor: slate };
const spot = (x, z, o) => ({ x, z, w: 0.22, d: 0.22, round: true, power: 1.15, range: 4.6, color: '#e8fbff', ...o });
const places = new Map(), S = {}; // המקום של כל מכל — ממלאים בריהוט, והדגים קוראים מכאן

// ---------- ציור: רקע המים, והשלטים ----------
const backdrop = (kind) => (g, w, h) => {
  const lake = kind === 'lake', c = g.createLinearGradient(0, 0, 0, h); for (const [k, q] of lake ? [[0, '#c9efb4'], [0.3, '#6fb79a'], [1, '#1d5a5c']] : [[0, '#a5f3f0'], [0.35, '#3fb4d0'], [1, '#0e4f7c']]) c.addColorStop(k, q); g.fillStyle = c; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 7; i++) { g.fillStyle = `rgba(240,255,250,${0.07 + 0.03 * (i % 3)})`; g.beginPath(); const x = w * (0.05 + i * 0.15); g.moveTo(x, 0); g.lineTo(x + w * 0.05, 0); g.lineTo(x + w * 0.14, h); g.lineTo(x + w * 0.02, h); g.fill(); }
  g.fillStyle = lake ? 'rgba(20,70,62,.55)' : 'rgba(9,62,98,.5)'; g.beginPath(); g.moveTo(0, h); for (let x = 0; x <= w; x += 6) g.lineTo(x, h * (0.74 + 0.09 * Math.sin(x * 0.02) * Math.sin(x * 0.051 + 1))); g.lineTo(w, h); g.fill();
  if (lake) for (let i = 0; i < 26; i++) { const x = w * ((i * 0.618) % 1), H = h * (0.3 + 0.35 * ((i * 0.37) % 1)); g.strokeStyle = i % 2 ? '#3f8f4e' : '#2f7a55'; g.lineWidth = w * 0.007; g.beginPath(); g.moveTo(x, h); g.quadraticCurveTo(x + w * 0.02 * Math.sin(i), h - H * 0.5, x + w * 0.03 * Math.sin(i * 2), h - H); g.stroke(); }
};
const wrapText = (g, t, max) => { const out = ['']; for (const w of t.split(' ')) { const q = (out[out.length - 1] + ' ' + w).trim(); if (g.measureText(q).width > max && out[out.length - 1]) out.push(w); else out[out.length - 1] = q; } return out; };
const plate = (f) => (g, w, h) => {
  g.fillStyle = f.hall === 'lake' ? '#14463f' : '#0c3a57'; g.fillRect(0, 0, w, h); g.fillStyle = f.hall === 'lake' ? '#8fe0a0' : '#6fe3f4'; g.fillRect(0, h * 0.95, w, h * 0.05); g.direction = 'rtl'; g.textAlign = 'right'; g.textBaseline = 'middle';
  g.fillStyle = '#ffffff'; let s = h * 0.44; g.font = `900 ${s}px ${FONT}`; const tw = g.measureText(f.name).width; if (tw > w * 0.92) { s *= (w * 0.92) / tw; g.font = `900 ${s}px ${FONT}`; } g.fillText(f.name, w * 0.96, h * 0.29);
  let k = h * 0.215; g.fillStyle = '#d6f3f7'; g.font = `600 ${k}px ${FONT}`; let L = wrapText(g, f.text, w * 0.92); if (L.length > 1) { k = h * 0.175; g.font = `600 ${k}px ${FONT}`; L = wrapText(g, f.text, w * 0.92); } L.slice(0, 2).forEach((l, i) => g.fillText(l, w * 0.96, h * (L.length > 1 ? 0.6 : 0.7) + i * k * 1.2));
};
const title = (a, b, c = '#0c3a57') => (g, w, h) => { g.fillStyle = c; g.fillRect(0, 0, w, h); g.direction = 'rtl'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff'; let s = h * (b ? 0.46 : 0.62); g.font = `900 ${s}px ${FONT}`; const t = g.measureText(a).width; if (t > w * 0.92) { s *= (w * 0.92) / t; g.font = `900 ${s}px ${FONT}`; } g.fillText(a, w / 2, h * (b ? 0.36 : 0.52)); if (b) { let q = h * 0.24; g.font = `600 ${q}px ${FONT}`; const u = g.measureText(b).width; if (u > w * 0.92) { q *= (w * 0.92) / u; g.font = `600 ${q}px ${FONT}`; } g.fillStyle = '#9defff'; g.fillText(b, w / 2, h * 0.76); } };

const mural = (g, w, h) => {
  const c = g.createLinearGradient(0, 0, 0, h); c.addColorStop(0, '#bff1f2'); c.addColorStop(0.5, '#4fb9d2'); c.addColorStop(1, '#1a6f9a'); g.fillStyle = c; g.fillRect(0, 0, w, h); for (let k = 0; k < 4; k++) { g.fillStyle = `rgba(255,255,255,${0.1 + k * 0.03})`; g.beginPath(); g.moveTo(0, h); for (let x = 0; x <= w; x += 6) g.lineTo(x, h * (0.45 + k * 0.14 + 0.08 * Math.sin(x * 0.018 + k * 1.7))); g.lineTo(w, h); g.fill(); }
  const fish = (x, y, s, a, d = 1) => { g.fillStyle = a; g.beginPath(); g.ellipse(x, y, s, s * 0.42, 0, 0, 6.3); g.fill(); g.beginPath(); g.moveTo(x + d * s * 0.8, y); g.lineTo(x + d * s * 1.5, y - s * 0.42); g.lineTo(x + d * s * 1.5, y + s * 0.42); g.fill(); g.fillStyle = '#0c2a3a'; g.beginPath(); g.arc(x - d * s * 0.6, y - s * 0.08, s * 0.08, 0, 6.3); g.fill(); }; for (let i = 0; i < 17; i++) fish(w * (0.05 + ((i * 0.618) % 1) * 0.9), h * (0.2 + ((i * 0.37) % 1) * 0.6), w * (0.012 + 0.014 * ((i * 0.71) % 1)), ['#ffb03a', '#ff6f61', '#f7f3e2', '#ffd84d', '#e9fbff'][i % 5], i % 3 ? 1 : -1);
};

// ---------- מכל על הקיר ----------
function tank(K, f, [side, u]) {
  const w = f.w || 2.95, p = K.wall(side, u, T.d / 2), lake = f.hall === 'lake', c = Math.cos(p.yaw), s = Math.sin(p.yaw), at = (x, z) => ({ x: p.x + c * x - s * z, z: p.z + s * x + c * z }), f0 = at(0, -T.d / 2 - 0.035);
  K.put([p.x, p.z, p.yaw], w + 0.3, T.d, T.y1 + 0.75, (g) => {
    g.box(0, 0, 0, w + 0.3, T.y0 - 0.06, T.d, lake ? m('slats', '#3d6b57') : m('slats', '#1f5570'), { bev: 0.02 }); g.box(0, T.y0 - 0.08, 0, w + 0.36, 0.08, T.d + 0.06, steel); g.box(0, T.y1, 0, w + 0.36, 0.72, T.d + 0.04, lake ? m('plaster', '#23564a') : m('plaster', '#12405c'), { bottom: true, bev: 0.02 });
    for (const e of [-1, 1]) g.box(e * (w / 2 + 0.09), T.y0, 0, 0.18, T.y1 - T.y0, T.d, blk); g.box(0, T.y1 - 0.03, -T.d / 2 + 0.16, w, 0.04, 0.1, glowC, { bottom: true });
    const n = 12, h0 = (i) => T.y0 + 0.04 + 0.05 * Math.sin(i * 1.3 + u) + 0.03 * Math.sin(i * 2.9), sd = lake ? m('plaster', '#a58a5c', { glow: 0.3 }) : m('plaster', '#f0dca8', { glow: 0.36 }); for (let i = 0; i < n; i++) { const a = -w / 2 + (i * w) / n, b = a + w / n; g.quad([a, h0(i), -T.d / 2 + 0.03], [b, h0(i + 1), -T.d / 2 + 0.03], [b, h0(i + 1) + 0.1, T.d / 2], [a, h0(i) + 0.1, T.d / 2], [0, 1, -0.1], sd, [[a, 0], [b, 0], [b, 1], [a, 1]]); }
    const r = (i) => { const v = Math.sin(i * 91.7 + u * 13 + (lake ? 5 : 0)) * 43758.5; return v - Math.floor(v); }, rk = lake ? m('stone', '#6f7462', { glow: 0.16 }) : m('stone', '#8a7f8e', { glow: 0.2 }), moray = f.id === 'FS-SE-12';
    for (let i = 0; i < (moray ? 7 : 4); i++) { const q = 0.16 + 0.2 * r(i) + (moray ? 0.14 : 0); g.ball((r(i + 9) - 0.5) * (w - 0.7), T.y0 + q * 0.35, 0.22 + 0.2 * r(i + 4), q, q * 0.8, q * 0.75, rk, 10, 7); }
    if (lake) for (let i = 0; i < 16; i++) { const x = (r(i + 20) - 0.5) * (w - 0.3), z = 0.05 + 0.45 * r(i + 50), H = 0.45 + 0.95 * r(i + 70), mt = m('flat', i % 2 ? '#4aa35a' : '#7cc265', { glow: 0.3 }); let a = [x, T.y0 + 0.06, z]; for (let k = 1; k <= 4; k++) { const b = [x + 0.07 * Math.sin(k * 1.3 + i), T.y0 + 0.06 + (H * k) / 4, z]; g.rod(a, b, 0.017 - k * 0.0025, mt, 4); a = b; } }
    else { const tint = ['#ff5f74', '#ffb03a', '#c062e6', '#ff8a4a', '#46cfa6', '#5f86f2']; for (let i = 0; i < 6; i++) { const x = (r(i + 20) - 0.5) * (w - 0.6), z = 0.12 + 0.35 * r(i + 50), mt = m('flat', tint[(i + Math.floor(u)) % 6], { glow: 0.42 }), H = 0.24 + 0.34 * r(i + 70); for (let k = 0; k < 6; k++) { const a = k * 1.05 + i, q = [x + Math.cos(a) * H * 0.3, T.y0 + 0.08 + H * 0.6, z + Math.sin(a) * H * 0.2]; g.rod([x, T.y0 + 0.05, z], q, 0.026, mt, 5); g.rod(q, [q[0] + Math.cos(a) * H * 0.24, q[1] + H * 0.45, q[2]], 0.019, mt, 5); } } }
  }, { a: 0.5 });
  const b = at(0, T.d / 2 - 0.03), F = at(0, -T.d / 2 + 0.02), s1 = at(0, -T.d / 2 - 0.03); K.sign({ x: b.x, z: b.z, y: T.y0, w, h: T.y1 - T.y0, yaw: p.yaw, glow: 1, px: 560, key: 'aqua-' + f.hall, draw: backdrop(f.hall) }); K.glass(F.x, T.y0, F.z, w, T.y1 - T.y0, p.yaw);
  K.sign({ x: s1.x, z: s1.z, y: T.y1 + 0.07, w: Math.min(w, 2.75), h: 0.58, yaw: p.yaw, glow: 0.4, px: 470, draw: plate(f) });
  places.set(f.id, { x: p.x, z: p.z, yaw: p.yaw, w, plaque: { x: f0.x, y: T.y0 - 0.22, z: f0.z, yaw: p.yaw }, front: at(0, -T.d / 2 - 0.9) });
}
const hall = (K, id) => { for (const f of FISH) if (f.hall === id) tank(K, f, f.at); };

const plan = [{ id: 'g', name: 'קומת הים', y: 0, h: 4.2, rooms: [
  { id: 'lobby', name: 'הלובי', r: [-9, -14, 9, 0], h: 7, wall: white, dado: m('slats', '#2a7f96'), dadoH: 1.05, rail: steel, base: blk, ceil: m('plaster', '#c9dde0'), floor: sand, light: 0.8, noWall: ['n'], lamps: [...[-6.6, -2.2, 2.2, 6.6].flatMap((x) => [-2.4, -6.4].map((z) => ({ x, z, w: 0.7, d: 0.7, y: 5.4, round: true, power: 1.05, range: 5, color: '#f3fbff' }))), { x: 0, z: -11, w: 8, d: 1, hide: true, power: 0.9, range: 5.5, color: '#8fe8ff' }] },
  { id: 'lake', name: 'אולם האגם', r: [-27, -14, -9, 0], h: 4.2, ...dark, wall: m('plaster', '#3c7d6c'), dado: m('plaster', '#28594d'), rail: m('flat', '#7fd99a', { glow: 0.5 }), floor: m('terrazzo', '#8fa892', { gloss: 0.7 }), light: 1, lamps: [-22, -17.6, -13].flatMap((x) => [-3.6, -7, -10.4].map((z) => spot(x, z))) },
  { id: 'sea', name: 'אולם הים', r: [9, -14, 27, 0], h: 4.2, ...dark, light: 1, lamps: [12.6, 18, 23.2].flatMap((x) => [-3.6, -10.4].map((z) => spot(x, z))).concat([spot(14.4, -7), spot(21.6, -7)]) },
  { id: 'bend', name: 'הגלריה', r: [19, -27, 27, -14], h: 4, ...dark, light: 1, glass: [{ side: 'w', a: 0.9, b: 7.2, y0: 0.7, y1: 3.4 }], lamps: [[25.3, -16.6], [25.3, -20], [25.3, -23.4], [21.6, -24]].map(([x, z]) => spot(x, z)) },
  { id: 'tunnel', name: 'המנהרה', r: [-9, -26.4, 19, -21.6], h: 3.2, noWall: ['n', 's'], sky: true, ceil: null, floor: m('terrazzo', '#5f8596', { gloss: 0.85 }), wall: night, base: null, light: 0.75, lamps: [-5, 0, 5, 10, 15].map((x) => ({ x, z: -24, w: 1, d: 1, hide: true, power: 0.8, range: 4.4, color: '#7fdcf2' })) },
  { id: 'penguin', name: 'הפינגווינים', r: [-27, -34, -9, -14], h: 5.6, ...dark, wall: m('plaster', '#a5d6e6'), dado: null, base: m('flat', '#7fa9b6'), ceil: m('plaster', '#b9d4dc'), floor: m('terrazzo', '#8fa9b3', { gloss: 0.6 }), light: 1.1, lamps: [-24, -18, -12].flatMap((x) => [-16.8, -24, -30].map((z) => ({ x, z, w: 1.4, d: 0.5, power: 1.0, range: 5.4, color: '#f2fcff' }))) },
], doors: [
  { at: [0, 0], w: 3, h: 2.8, kind: 'slide' }, { at: [9, -7], w: 3.6, h: 3, kind: 'open', frame: true, frameM: steel }, { at: [-9, -7], w: 3.6, h: 3, kind: 'open', frame: true, frameM: steel },
  { at: [23, -14], w: 3, h: 2.9, kind: 'open', frame: true, frameM: steel }, { at: [19, -24], w: 3.4, h: 2.7, kind: 'open', frame: true, frameM: steel }, { at: [-9, -24], w: 3.4, h: 2.7, kind: 'open', frame: true, frameM: steel }, { at: [-14.2, -14], w: 3, h: 2.9, kind: 'open', frame: true, frameM: steel },
] }];

const furnish = {
  lobby(K) {
    // החלון הענק אל המכל הגדול: מסגרת פלדה, אדן לשבת עליו, וקשת אור
    K.put([0, -14, 0], 0, 0, 0, (g) => { const f = m('plaster', '#12405c'); for (const e of [-1, 1]) g.box(e * 8.25, 0, -0.02, 1.5, 7, 0.32, f); g.box(0, 6.1, -0.02, 15.2, 0.9, 0.32, f, { bottom: true }); g.box(0, 0, 0.12, 15.2, 0.46, 0.7, wood, { bev: 0.03 }); g.box(0, 0.46, 0.12, 15.2, 0.05, 0.74, steel); g.box(0, 6.04, 0.1, 15, 0.06, 0.1, glowC, { bottom: true }); for (const e of [-1, 1]) g.box(e * 7.5, 0.5, 0.1, 0.1, 5.6, 0.16, steel); });
    K.solid(0, -13.95, 18, 0.9, 0, 6.8, { noShadow: true }); K.glass(0, 0.5, -13.98, 14.9, 5.6, P);
    K.sign({ x: 0, z: -13.76, y: 6.2, w: 7.4, h: 0.68, yaw: P, px: 900, glow: 0.6, draw: title('הים של טורבו סיטי', '') });
    for (const e of [-1, 1]) K.sign({ x: e * 8.87, z: -7, y: 4.25, w: 13.4, h: 2.35, yaw: -e * HP, px: 700, glow: 0.35, key: 'mural', draw: mural }); // ציור קיר מעל הפתחים
    // הקופה והתרומות
    S.desk = K.counter([-5.4, -4.2, HP], { w: 4.2 }); S.donate = K.put([5.2, -4.4, -HP], 2.6, 0.95, 1.05, (g) => { g.box(0, 0, 0, 2.6, 0.98, 0.9, m('slats', '#1f7f98'), { bev: 0.03 }); g.box(0, 0.98, 0, 2.72, 0.07, 1.0, m('marble', '#e9f3f3', { gloss: 0.8 }), { bev: 0.02 }); g.box(0.7, 1.05, 0, 0.72, 0.42, 0.46, m('flat', '#bfeff7', { gloss: 0.9 }), { bev: 0.02 }); g.box(0.7, 1.47, 0, 0.78, 0.04, 0.52, steel); g.box(-0.6, 1.05, 0.05, 0.5, 0.03, 0.36, m('paper', '#ffffff')); });
    K.sign({ x: 8.86, z: -4.4, y: 2.2, w: 3.3, h: 0.95, yaw: -HP, px: 620, glow: 0.5, draw: title('דגת? תרום לאקווריום', 'הדג ישחה במכל, עם השם שלך על הלוחית') }); K.sign({ x: -8.86, z: -4.2, y: 2.2, w: 3.3, h: 0.95, yaw: HP, px: 620, glow: 0.5, draw: title('קופה והנהלה', 'הכניסה חופשית, גם בלי דג') });
    K.sign({ x: 8.86, z: -7, y: 3.3, w: 3.4, h: 0.62, yaw: -HP, px: 460, glow: 0.7, draw: title('דגי הים · מנהרת הזכוכית', '') }); K.sign({ x: -8.86, z: -7, y: 3.3, w: 3.4, h: 0.62, yaw: HP, px: 460, glow: 0.7, draw: title('דגי האגם · הפינגווינים', '', '#14463f') });
    for (const x of [-3.4, 3.4]) K.bench([x, -11.3, 0], { n: 4 }); K.plant([-7.9, -1.1, 0]); K.plant([7.9, -1.1, 0]); K.plant([-7.9, -12.2, 0]); K.plant([7.9, -12.2, 0]);
    K.put([0, -7, 0], 0, 0, 0, (g) => { const t = m('flat', '#7fd0dc', { gloss: 0.8 }), d = m('flat', '#2b86a0', { gloss: 0.8 }); g.cyl(0, 0.004, 0, 2.7, 2.7, 0.008, d, 40); g.cyl(0, 0.008, 0, 2.45, 2.45, 0.008, t, 40); for (let i = 0; i < 12; i++) { const a = (i / 12) * 2 * P; g.ball(Math.cos(a) * 1.7, 0.012, Math.sin(a) * 1.7, 0.42, 0.006, 0.2, d, 12, 4); } });
  },
  lake(K) { hall(K, 'lake'); K.sign({ x: -9.14, z: -11.6, y: 2.4, w: 3.2, h: 0.8, yaw: -HP, px: 520, glow: 0.5, draw: title('דגי האגם', 'תשעה מינים מבריכת הדיג', '#14463f') }); K.bench([-21, -6.2, 0], { n: 4 }); K.bench([-21, -7.4, P], { n: 4 }); S.feed = { x: -18, z: -10.6 }; },
  sea(K) {
    hall(K, 'sea'); const c = T.col; places.set('FS-SE-01', { x: c.x, z: c.z, yaw: 0, w: 2, plaque: { x: c.x, y: 0.2, z: c.z + c.r + 0.21, yaw: P } });
    K.put([c.x, c.z, 0], 0, 0, 0, (g) => { const b = m('slats', '#1f5570'); g.cyl(0, 0, 0, c.r + 0.18, c.r + 0.18, c.y0, b, 32); g.cyl(0, c.y0 - 0.06, 0, c.r + 0.24, c.r + 0.24, 0.07, steel, 32); g.cyl(0, c.y1, 0, c.r + 0.24, c.r + 0.24, 4.2 - c.y1, m('plaster', '#12405c'), 32, { bottom: true }); g.cyl(0, c.y1 - 0.05, 0, c.r * 0.7, c.r * 0.7, 0.05, glowC, 24, { bottom: true, noTop: true }); g.cyl(0, c.y0, 0, c.r, c.r, 0.02, m('plaster', '#f0dca8', { glow: 0.35 }), 28); g.cyl(0, c.y0, 0, 0.34, 0.2, 1.1, m('stone', '#8a7f8e', { glow: 0.2 }), 9); g.cyl(0.05, c.y0 + 1.0, 0, 0.2, 0.08, 0.9, m('stone', '#8a7f8e', { glow: 0.24 }), 8); });
    K.solid(c.x, c.z, 3.3, 3.3, 0, 1.4); K.sign({ x: c.x, z: c.z + c.r + 0.26, y: c.y1 + 0.06, w: 2.2, h: 0.56, yaw: P, glow: 0.5, px: 440, draw: plate(FISH.find((f) => f.id === 'FS-SE-01')) }); K.sign({ x: c.x, z: c.z - c.r - 0.26, y: c.y1 + 0.06, w: 2.2, h: 0.56, yaw: 0, glow: 0.5, px: 440, key: 'sardine2', draw: plate(FISH.find((f) => f.id === 'FS-SE-01')) });
    K.sign({ x: 16.2, z: -13.86, y: 2.3, w: 5, h: 0.95, yaw: P, px: 700, glow: 0.6, draw: title('מנהרת הזכוכית · הפתח מימין', 'כרישים, קרני ים, צבים וטונות') }); for (const x of [13, 16.6]) K.bench([x, -12.9, P], { n: 3 });
  },
  bend(K) {
    // ארבעת הדגים של המכל הגדול — שלטים על הקיר המזרחי; ושלל האונייה "כוכב הצפון" על עמודונים
    FISH.filter((f) => f.hall === 'ocean').forEach((f, i) => { const p = K.wall('e', 1.9 + i * 3.05, 0.03); K.sign({ x: p.x, z: p.z, y: 1.75, w: 2.7, h: 0.66, yaw: p.yaw, glow: 0.5, px: 480, draw: plate(f) }); places.set(f.id, { x: p.x, z: p.z, yaw: p.yaw, w: 2, plaque: { x: p.x - 0.03, y: 1.52, z: p.z, yaw: p.yaw } }); });
    K.sign({ x: 23, z: -26.86, y: 2.55, w: 5.6, h: 0.86, yaw: P, px: 700, glow: 0.6, draw: title('האונייה "כוכב הצפון"', 'מה שצוללים מוצאים בשונית של האי', '#3a2a16') });
    S.parts = PARTS.map((q, i) => { const x = 20.4 + i * 1.05, z = -26.1; K.put([x, z, P], 0.62, 0.62, 0.85, (g) => { g.box(0, 0, 0, 0.6, 0.82, 0.6, m('veneer', '#5a3d25', { gloss: 0.3 }), { bev: 0.02 }); g.box(0, 0.82, 0, 0.66, 0.04, 0.66, m('metal', '#c79a45')); }); K.sign({ x, z: z + 0.32, y: 0.36, w: 0.56, h: 0.2, yaw: P, px: 190, draw: title(q.name.replace(/ "כוכב הצפון"/, ''), '', '#2a1c0f') }); return { id: q.id, x, z, geo: q.geo }; });
    K.bench([22, -16.4, 0], { n: 3 });
  },
  tunnel(K) { for (const s of [-1, 1]) { K.solid(5, -24 + s * 2.32, 28, 0.3, 0, 1.2, { noShadow: true }); K.put([5, -24 + s * 2.02, 0], 0, 0, 0, (g) => { g.rod([-13.6, 0.95, 0], [13.6, 0.95, 0], 0.028, rail, 8); for (let i = 0; i < 9; i++) g.rod([-13.6 + i * 3.4, 0, 0], [-13.6 + i * 3.4, 0.95, 0], 0.02, rail, 6); g.box(0, 0.015, 0.1 * s, 27.6, 0.02, 0.06, glowC); }); } },
  penguin(K) {
    // המתחם: זכוכית בחזית, בריכה עמוקה משמאל, אי קרח מימין
    const wz = -20, x0 = -26.8, x1 = -12.5, xi = -19, ice = m('plaster', '#dff3fa', { glow: 0.2, gloss: 0.5 }), ice2 = m('plaster', '#eaf8fd', { glow: 0.2, gloss: 0.4 }), pool = m('tile', '#5fc3d8', { glow: 0.28 }), rk = m('stone', '#9fb0b6');
    K.put([0, 0, 0], 0, 0, 0, (g) => {
      g.box((x0 + x1) / 2, 0, wz, x1 - x0, 0.32, 0.36, m('plaster', '#5f8f9f')); g.box((x0 + x1) / 2, 0.32, wz, x1 - x0, 0.05, 0.4, steel); g.box((x0 + x1) / 2, 2.36, wz, x1 - x0, 0.07, 0.12, steel, { bottom: true }); for (const x of [x0, xi, x1]) g.box(x, 0.3, wz, 0.1, 2.1, 0.14, steel); { const z = (wz - 33.9) / 2; g.box(x1, 0, z, 0.36, 0.32, 13.9, m('plaster', '#5f8f9f')); g.box(x1, 0.32, z, 0.4, 0.05, 13.9, steel); g.box(x1, 2.36, z, 0.12, 0.07, 13.9, steel, { bottom: true }); for (const q of [-24.6, -29.2, -33.7]) g.box(x1, 0.3, q, 0.14, 2.1, 0.1, steel); }
      g.flat(x0, -33.9, xi, wz, 0.1, pool, true); g.quad([x0, 0.1, -33.85], [xi, 0.1, -33.85], [xi, 1.5, -33.85], [x0, 1.5, -33.85], [0, 0, 1], pool, [[x0, 0], [xi, 0], [xi, 1.4], [x0, 1.4]]); g.quad([x0 + 0.05, 0.1, wz], [x0 + 0.05, 0.1, -33.9], [x0 + 0.05, 1.5, -33.9], [x0 + 0.05, 1.5, wz], [1, 0, 0], pool, [[0, 0], [14, 0], [14, 1.4], [0, 1.4]]);
      g.box((xi + x1) / 2, 0.05, (wz - 33.9) / 2 - 0.1, x1 - xi, 1.55, 13.6, ice, { bev: 0.06 }); for (const [x, z, r, h] of [[-14, -32.8, 1.4, 1.5], [-16, -33.2, 1.5, 1.1], [-18, -33, 1.0, 0.7], [-18.7, -21.4, 0.7, 0.5], [-18.6, -24.2, 0.6, 0.55], [-18.8, -28.4, 0.9, 0.7], [-18.7, -31.2, 0.9, 0.9], [-24.8, -33.4, 1.4, 2.0], [-22.6, -33.6, 1.1, 1.5]]) g.ball(x, x < xi ? 0.8 : 1.55, z, r, h, r * 0.8, ice2, 12, 8);
      for (const [x, z, r] of [[-17.6, -25.6, 0.34], [-15.0, -28.8, 0.3], [-13.2, -25, 0.36]]) g.ball(x, 1.62, z, r, r * 0.55, r, rk, 10, 6);
    }); K.solid((x0 + x1) / 2, wz - 7, x1 - x0, 14.3, 0, 2.3, { noShadow: true }); K.glass((x0 + xi) / 2, 0.36, wz + 0.02, xi - x0 - 0.1, 2.0, P); K.glass((xi + x1) / 2, 0.36, wz + 0.02, x1 - xi - 0.1, 2.0, P); K.glass(x1 + 0.02, 0.36, (wz - 33.9) / 2, 13.7, 2.0, HP);
    K.sign({ x: -21, z: -33.7, y: 3.5, w: 7.2, h: 1.2, yaw: P, px: 800, glow: 0.4, draw: title('הפינגווינים', 'שוחים מהר מכל דג במכל, והולכים לאט מכל אחד', '#0f5f7c') });
     K.put([-17.4, -19.2, 0], 0.9, 0.5, 0.9, (g) => { g.box(0, 0, 0, 0.9, 0.8, 0.5, steel, { bev: 0.02 }); for (const x of [-0.22, 0.22]) g.cyl(x, 0.8, 0, 0.17, 0.2, 0.24, m('flat', x < 0 ? '#e2603a' : '#2f86c0'), 14); }); K.bench([-22.5, -15.3, 0], { n: 4 });
  },
};

// ---------- תרומה ----------
const nameOf = (id) => FISH.find((f) => f.id === id).name;
function give(R, id, len) {
  const D = R.mem.donated || (R.mem.donated = {}); D[id] = { len: Math.round(len || 0), day: R.ctx.clock.day }; const n = Object.keys(D).length; R.earn(PRIZE.fish, 'תרומת דג'); if (S.life) S.life.plaques(); R.sfx('splash', { volume: 0.5 }); R.emit('aquarium:donated', { id, n });
  R.toast(`${nameOf(id)} שוחה עכשיו במכל · "נתרם על ידי יוסף" · ₪${PRIZE.fish}`, 'ok', 5200);
  if (n === 12) { R.earn(PRIZE.half, 'חצי מהאוסף'); R.toast(`12 מינים מתנה ממך! ₪${PRIZE.half}`, 'ok', 5200); } if (n === FISH.length) { R.earn(PRIZE.all, 'כל האוסף'); R.toast(`כל 24 המינים באקווריום הם ממך. ₪${PRIZE.all}`, 'ok', 6500); }
}
function donate(R, list = false) {
  const F = R.api('fishing'), D = R.mem.donated || {}; if (!F || !F.creel) return 'אין כרגע מי שיקבל דגים'; const best = new Map(); for (const c of F.creel()) if (!D[c.id] && (!best.has(c.id) || best.get(c.id).len < c.len)) best.set(c.id, c);
  const O2 = [...best.values()].map((c) => ({ label: `${c.name} · ${Math.round(c.len)} ס"מ`, item: { name: c.name, note: `${Math.round(c.len)} ס"מ · אין עוד ${c.name} על שמך`, verb: 'לתרום' }, run: () => { if (F.take(c.id, 'aquarium', 0)) give(R, c.id, c.len); } }));
  // מינים של "תפוס ושחרר" לא נשמרים בצידנית: מי שכבר תפס אחד — צוות האקווריום מביא אותו
  const log = F.log().species; for (const f of FISH) { const q = log[f.id]; if (q && !D[f.id] && !best.has(f.id) && F.engine().species(f.id).keep === false) { const len = q.best ? q.best.len : 60; O2.push({ label: `${f.name} · הצוות יביא את מי ששחררת`, item: { name: f.name, note: 'שחררת אותו לים. הצוות שלנו מביא אחד בזהירות', verb: 'לתרום' }, run: () => give(R, f.id, len) }); } }
  if (!O2.length) { const n = Object.keys(D).length; return n ? `תרמת ${n} מתוך 24. תביא דג ממין חדש, ונקבל אותו בשמחה` : 'אין לך דג בצידנית. דגים במזח שמעבר לכביש, ומביאים לכאן'; }
  if (list) return O2;
  R.menu('איזה דג לתרום לאקווריום?', O2, 'side');
}

export default {
  id: 'aquarium', style: 'lobby', keep: false, ambience: [{ id: 'crowd', volume: 0.03 }], storeys: plan, furnish,
  people: () => [
    { id: 'guide', role: 'clerk', v: 2, room: 'lobby', at: [-6.6, -4.2, HP], name: 'אבנר', title: 'מנהל האקווריום', lines: ['ברוך הבא! מתחילים מימין: דגי הים, ואז המנהרה.', 'הכריש? שבע תמיד. הוא מקבל ארוחה לפני שפותחים.', 'כל דג שתביא יקבל לוחית עם השם שלך.'] },
    { id: 'keeper', role: 'worker', v: 1, room: 'penguin', at: [-16.2, -18.9, P], name: 'שלומי', title: 'המטפל בפינגווינים', lines: ['אחד עשר פינגווינים, ולכל אחד יש אופי.', 'הם מזהים את הדלי שלי מהצד השני של האולם.'] },
    { id: 'diver', role: 'tech', v: 3, room: 'bend', at: [21.2, -24.9, P - 0.4], name: 'רועי', title: 'צוללן', lines: ['ליד האי יש שונית, ולידה שוכבת אונייה ישנה. צוללים מכל סירה, או מהחוף.', 'מצאת חלק מ"כוכב הצפון"? הוא יופיע כאן על העמוד.'] },
    { id: 'v1', role: 'visitor', v: 1, room: 'sea', at: [14.6, -3.4, HP], roam: [[14.6, -3.4, HP], [23.2, -5.2, HP], [23.2, -9, HP], [14, -9.6, HP]] }, { id: 'b1', role: 'boy', v: 1, room: 'sea', at: [15.6, -4.6, HP], roam: [[15.4, -5, HP], [22.8, -3.6, HP], [20.6, -10.6, 0]] },
    { id: 'v2', role: 'elder', v: 1, room: 'lobby', at: [-1.6, -12.4, 0], extra: true }, { id: 'b2', role: 'boy', v: 2, room: 'lobby', at: [1.2, -12.5, 0.1], do: 'point' },
    { id: 'v3', role: 'visitor', v: 3, room: 'penguin', at: [-20.6, -18.7, 0], roam: [[-20.6, -18.7, 0], [-23.6, -18.7, 0], [-18.4, -17.6, 0]] }, { id: 'b3', role: 'boy', v: 1, room: 'penguin', at: [-13.6, -18.7, 0], do: 'point', extra: true }, { id: 'v4', role: 'visitor', v: 2, room: 'lake', at: [-21.6, -10.8, -HP], roam: [[-22.6, -9, -HP], [-22.6, -3.6, -HP], [-13, -3.4, P]], extra: true },
  ],
  actions: [
    { id: 'donate', room: 'lobby', at: [3.9, -4.4], r: 1.7, text: 'לתרום דג לאקווריום', sub: (R) => `תרמת ${Object.keys(R.mem.donated || {}).length} מתוך ${FISH.length}`, run: (R) => donate(R) },
    { id: 'deal', room: 'lobby', at: [-3.9, -5.6], r: 1.5, text: 'האקווריום — לקנות או לנהל', run: (R) => { R.api('ui').openPhone('bizinfo', { id: 'co_aqua', title: 'האקווריום הגדול' }); } },
    { id: 'feedlake', room: 'lake', at: [-18, -10.4], r: 1.8, text: 'להאכיל את דגי האגם', when: () => !!S.life && S.life.feed <= 0, run: (R) => { S.life.feed = 1; R.sfx('plop', { volume: 0.5 }); return 'כולם עולים למעלה בבת אחת'; } },
    { id: 'feedcol', room: 'sea', at: [18, -4.4], r: 1.6, text: 'להאכיל את הסרדינים', when: () => !!S.life && S.life.feed <= 0, run: (R) => { S.life.feed = 1; R.sfx('plop', { volume: 0.5 }); return 'הלהקה מסתחררת סביב האוכל'; } },
    { id: 'feedpen', room: 'penguin', at: [-15.2, -18.7], r: 1.7, text: 'להאכיל את הפינגווינים', sub: 'דלי סרדינים', when: () => !!S.life && S.life.pfeed <= 0, run: (R) => { S.life.pfeed = 14; R.sfx('splashSmall', { volume: 0.4 }); R.emit('aquarium:fed', {}); return 'שלומי מרים את הדלי, וכולם באים בריצה'; } },
    // רגעים להביט: המצלמה מתקרבת אל המים וחוזרת
    { id: 'look_tunnel', room: 'tunnel', at: [5, -24], r: 2.6, text: 'לעצור ולהביט למעלה', run: (R) => { const p = R.pos(); R.shot({ x: p.x - 2.4, y: 1.35, z: -24, fov: 74, }, { x: p.x + 1.4, y: 4.4, z: -24 }, 6.5); } },
    { id: 'look_big', room: 'bend', at: [20.6, -17.8], r: 1.6, text: 'להביט במכל הגדול', run: (R) => { R.shot({ x: 18.3, y: 2.3, z: -18, fov: 66 }, { x: 8, y: 3.4, z: -21.5 }, 7); } },
    { id: 'look_lake', room: 'lake', at: [-22.8, -11.2], r: 1.5, text: 'להתקרב לחדקן', run: (R) => { R.shot({ x: -22.8, y: 1.75, z: -11.6, fov: 58 }, { x: -22.8, y: 1.6, z: -13.6 }, 5.5); return 'הפה שלו מתחת לראש, ואין לו אפילו שן אחת'; } },
    { id: 'puff', room: 'sea', at: [16.8, -2.2], r: 1.5, text: 'להתקרב לדג הנפוח', when: () => !!S.life && !(S.life.puff > 0), run: () => { S.life.puff = 6; return 'נבהל, והתמלא במים. תכף הוא נרגע'; } },
    { id: 'look_pen', room: 'penguin', at: [-22.8, -18.8], r: 1.6, text: 'להציץ מתחת למים', run: (R) => { R.shot({ x: -22.9, y: 0.95, z: -20.6, fov: 70 }, { x: -22.9, y: 0.9, z: -27 }, 7); } },
    { id: 'wreck', room: 'bend', at: [23, -24.9], r: 1.6, text: 'החלקים של "כוכב הצפון"', run: (R) => { const n = (R.api('sealife') && R.api('sealife').log().parts.length) || 0; return n ? `כבר הבאת ${n} מתוך ${PARTS.length}` : 'העמודים ריקים. צוללים ליד האי, ומביאים'; } },
  ],
  start(R) {
    S.life = null; S.R = R; R.dead = false; const token = (S.token = {}); const bases = Object.fromEntries(FISH.map((f) => [f.id, 60])); try { const E = R.api('fishing').engine(); for (const f of FISH) bases[f.id] = E.species(f.id).base; } catch { /* הדיג בגיבוי — מידות ברירת מחדל */ }
    createLife(R, places, bases).then((L) => { if (!L) return; if (S.token !== token || R.dead) { L.dispose(); return; } S.life = L; if (R.ctx.test && typeof window !== 'undefined') window.__AQ = { R, stats: L.stats, life: L, donate: () => donate(R, true) }; }).catch((e) => R.ctx.warn('האקווריום — הדגים: ' + (e && (e.stack || e.message))));
    const has = new Set((R.api('sealife') && R.api('sealife').log().parts) || []); S.show = []; for (const p of S.parts || []) if (has.has(p.id)) { const me = new THREE.Mesh(p.geo(), reefMaterial()); me.scale.setScalar(p.id === 'plate' ? 0.7 : 0.9); R.add(me, { x: p.x, y: p.id === 'wheel' ? 1.34 : 0.92, z: p.z, yaw: P, room: 'bend' }); if (p.id === 'wheel' || p.id === 'plate') me.position.y = p.id === 'wheel' ? 1.34 : 1.08; S.show.push(me); }
  },
  step(R, dt) { if (S.life) S.life.step(dt); },
  stop(R) { R.dead = true; S.token = null; if (S.life) S.life.dispose(); S.life = null; for (const m0 of S.show || []) m0.geometry.dispose(); S.show = []; },
  probe: () => (S.life ? S.life.stats() : null), life: () => S.life,
};
