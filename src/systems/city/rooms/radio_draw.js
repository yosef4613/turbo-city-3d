// "קול טורבו" מבפנים (מכונה 63) — הריהוט: ציור לכל סוג ב-radio_data.js, תוספות לכל חדר וסגנונות. מקומי: הפנים אל ‎-z, y מהרצפה.
import { m } from './civic_mat.js';
import * as D from './radio_data.js';
import * as L from './radio_logic.js';
import * as Art from './radio_art.js';
import { pt, art, M } from './civic_build.js';

const OAK = m('veneer', '#99683c', { gloss: 0.2 }), OAKL = m('veneer', '#b58250', { gloss: 0.22 }), WAL = m('veneer', '#7d5030', { gloss: 0.22 }), WALD = m('veneer', '#5c3820', { gloss: 0.2 });
const TEAL = m('veneer', '#2f7f91', { gloss: 0.25 }), BRASS = M.brass, CHROME = M.chrome, DARK = m('flat', '#353d45'), BLK = m('flat', '#20252a', { gloss: 0.3 }), CREAM = m('flat', '#ddd3bd'), RED = m('flat', '#c9382e', { gloss: 0.3 });
const SKY = m('flat', '#62c8f4', { glow: 1 }), AMBER = m('flat', '#ffc25e', { glow: 1 }), GOLD = m('metal', '#e0b54a', { gloss: 0.8 }), PAPER = M.paper, FOAM = (c) => m('acoustic', c);
const COL = ['#c9382e', '#e2a02c', '#2f8a55', '#1f6f86', '#5a4a9c', '#d9d2c3'].map((c) => m('flat', c));
const hash = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };

const at3 = (K, p, out = 0, dx = 0) => K.pt(p, dx, -out);
/** מוצק רגיל; deco — בלי התנגשות (על שולחן / על קיר) */
const solid = (K, p, f, o) => K.put(p, p.w, p.d, p.h, f, { y: p.y, ...o });
const deco = (K, p, f) => K.put(p, 0, 0, 0, f, { y: p.y });
/** מסך חי: state(R) → ציור. o: {id, y, w, h, out, px, fps, round} */
function live(K, p, o, draw) {
  const c = at3(K, p, o.out ?? p.d / 2 + 0.012, o.dx || 0);
  return K.screen({ id: o.id, x: c.x, z: c.z, y: o.y ?? p.y, w: o.w ?? p.w, h: o.h ?? p.h, yaw: p.yaw, px: o.px || 384, fps: o.fps || 1, round: o.round, draw: (g, w, h, t, R) => { if (o.round) g.clearRect(0, 0, w, h); if (R && R.rad) draw(g, w, h, R); } });
}
const cyl = (g, a, r, y, z, mt, seg = 12) => g.rod([a[0], y, z], [a[1], y, z], r, mt, seg);
const ring = (g, x, y, z, r, th, mt, n = 14) => { for (let i = 0; i < n; i++) { const a = (i / n) * 6.2832, b = ((i + 1) / n) * 6.2832; g.rod([x + Math.cos(a) * r, y + Math.sin(a) * r, z], [x + Math.cos(b) * r, y + Math.sin(b) * r, z], th, mt, 5); } };
const frame = (g, w, h, mt, d = 0.05, b = 0.05) => g.box(0, -b, 0.01, w + b * 2, h + b * 2, d, mt, { bottom: true, bev: 0.012, ao: 1 });
const headset = (g, x, y, z) => { for (let i = 0; i < 8; i++) { const a = (i / 8) * 3.1416, b = ((i + 1) / 8) * 3.1416; g.rod([x + Math.cos(a) * 0.09, y + Math.sin(a) * 0.1, z], [x + Math.cos(b) * 0.09, y + Math.sin(b) * 0.1, z], 0.012, BLK, 5); } for (const s of [-1, 1]) { g.cyl(x + s * 0.092, y - 0.035, z, 0.042, 0.042, 0.075, RED, 10, { bottom: true }); } };
const mic = (g, x, y, z) => { g.cyl(x, y - 0.075, z, 0.035, 0.045, 0.11, m('metal', '#c9ced3', { gloss: 0.8 }), 10, { bottom: true }); g.ball(x, y + 0.045, z, 0.047, 0.047, 0.047, DARK, 10, 7); g.cyl(x, y - 0.025, z, 0.047, 0.047, 0.014, GOLD, 10); };

export const DRAW = {
  rug(K, p, q) { const P = K.pt(p, 0, 0); K.put(P, 0, 0, 0, (g) => { g.flat(-p.w / 2, -p.d / 2, p.w / 2, p.d / 2, 0.012, m('carpet', q.trim), true); g.flat(-p.w / 2 + 0.14, -p.d / 2 + 0.14, p.w / 2 - 0.14, p.d / 2 - 0.14, 0.015, m('rug', q.color), true); g.flat(-p.w / 2 + 0.34, -p.d / 2 + 0.34, p.w / 2 - 0.34, p.d / 2 - 0.34, 0.017, m('carpet', q.trim), true); g.flat(-p.w / 2 + 0.38, -p.d / 2 + 0.38, p.w / 2 - 0.38, p.d / 2 - 0.38, 0.019, m('rug', q.color), true); }); },
  reception_desk(K, p) {
    solid(K, p, (g) => { g.box(0, 0.1, 0.02, p.w - 0.06, p.h - 0.16, p.d - 0.12, OAK); g.box(0, 0, 0.05, p.w - 0.14, 0.1, p.d - 0.2, DARK); for (let i = 0; i < 22; i++) g.box(-p.w / 2 + 0.1 + i * ((p.w - 0.2) / 21), 0.12, -p.d / 2 + 0.06, 0.07, p.h - 0.24, 0.045, i % 2 ? OAKL : OAK, { bev: 0.015 }); g.box(0, p.h - 0.06, 0, p.w + 0.1, 0.06, p.d + 0.08, m('marble', '#f3eee2'), { bev: 0.018, bottom: true }); g.box(0, p.h - 0.1, -p.d / 2 + 0.03, p.w, 0.028, 0.03, SKY, { bottom: true }); for (const s of [-1, 1]) g.box(s * (p.w / 2 - 0.01), 0, 0, 0.07, p.h - 0.06, p.d - 0.04, TEAL, { bev: 0.015 }); });
    art(K, p, 0.4, 1.5, 0.375, Art.logo, { out: p.d / 2 + 0.01, key: 'logo', px: 512, glow: true });
  },
  office_chair(K, p, q) { K.chair(p, { kind: 'office', color: q.id === 'chair_host' ? '#2f7f91' : '#44525e', noCol: false }); },
  chair(K, p, q) { K.chair(p, { kind: 'wood', color: q.color, tex: 'fabric', wood: '#8a5a33', noCol: !!q.under }); },
  stool(K, p) { K.chair(p, { kind: 'stool', color: '#a06f48', tex: 'leather' }); },
  guest_chair(K, p, q) { const c = m('fabric', q.color); solid(K, p, (g) => { for (const x of [-1, 1]) for (const z of [-1, 1]) g.rod([x * 0.25, 0, z * 0.25], [x * 0.2, 0.3, z * 0.2], 0.022, WAL, 6); g.box(0, 0.28, 0, 0.62, 0.12, 0.6, c, { bev: 0.04, bottom: true }); g.box(0, 0.4, -0.03, 0.46, 0.07, 0.5, c, { bev: 0.03 }); g.box(0, 0.4, 0.28, 0.62, 0.55, 0.13, c, { bev: 0.06, bottom: true }); for (const s of [-1, 1]) { g.box(s * 0.31, 0.3, 0.01, 0.11, 0.33, 0.58, c, { bev: 0.04 }); g.box(s * 0.31, 0.63, 0.01, 0.12, 0.025, 0.5, WAL, { bev: 0.008, bottom: true }); } }); },
  phone(K, p) { deco(K, p, (g) => { g.box(0, 0, 0, p.w, 0.05, p.d, RED, { bev: 0.015 }); g.box(0, 0.06, 0.04, p.w, 0.035, 0.07, RED, { bev: 0.015, bottom: true }); for (const s of [-1, 1]) g.box(s * p.w * 0.38, 0.04, 0.04, 0.05, 0.03, 0.08, RED); for (let i = 0; i < 9; i++) g.box(-0.04 + (i % 3) * 0.04, 0.05, -0.07 + Math.floor(i / 3) * 0.03, 0.022, 0.008, 0.018, CREAM); }); },
  bell(K, p) { deco(K, p, (g) => { g.cyl(0, 0, 0, 0.065, 0.065, 0.015, DARK, 12); g.cyl(0, 0.015, 0, 0.055, 0.015, 0.055, GOLD, 12); g.ball(0, 0.078, 0, 0.012, 0.012, 0.012, GOLD, 8, 6); }); },
  candy_bowl(K, p) { deco(K, p, (g) => { g.cyl(0, 0, 0, 0.07, 0.13, 0.07, m('flat', '#cfe6ee', { gloss: 0.8 }), 14, { noTop: true }); for (let i = 0; i < 11; i++) g.ball(Math.cos(i * 2.4) * (i % 4) * 0.025, 0.07 + (i % 3) * 0.012, Math.sin(i * 2.4) * (i % 4) * 0.025, 0.028, 0.022, 0.028, COL[i % 5], 6, 4); }); },
  pigeonholes(K, p, q) { const [nx, ny] = q.cells; solid(K, p, (g) => { g.box(0, 0, p.d / 2 - 0.015, p.w, p.h, 0.03, WALD); const w = p.w / nx, h = (p.h - 0.08) / ny; for (let i = 0; i <= nx; i++) g.box(-p.w / 2 + i * w, 0, 0, 0.025, p.h, p.d, OAKL); for (let j = 0; j <= ny; j++) g.box(0, j * h, 0, p.w, 0.022, p.d, OAKL, { bottom: true }); g.box(0, p.h - 0.04, 0, p.w + 0.05, 0.04, p.d + 0.04, WAL, { bev: 0.01 }); for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) { const k = hash(i * 13 + j * 7); if (k < 0.7) g.box(-p.w / 2 + (i + 0.5) * w, j * h + 0.022, 0.02, w * 0.7, 0.02 + k * 0.07, p.d * 0.7, k < 0.4 ? PAPER : COL[(i + j) % 6]); } }); },
  sofa(K, p, q) { K.sofa(p, { w: p.w, color: q.color, tex: 'fabric' }); K.put(p, 0, 0, 0, (g) => { for (const s of [-1, 1]) g.box(s * (p.w / 2 - 0.36), 0.46, 0.14, 0.34, 0.32, 0.14, m('fabric', s > 0 ? '#f2a33a' : '#f4ecd8'), { bev: 0.05 }); }); },
  low_table(K, p) { solid(K, p, (g) => { g.box(0, p.h - 0.05, 0, p.w, 0.05, p.d, WAL, { bev: 0.018, bottom: true }); g.box(0, 0.12, 0, p.w - 0.2, 0.03, p.d - 0.2, OAK, { bottom: true }); for (const x of [-1, 1]) for (const z of [-1, 1]) g.rod([x * (p.w / 2 - 0.14), p.h - 0.05, z * (p.d / 2 - 0.14)], [x * (p.w / 2 - 0.08), 0, z * (p.d / 2 - 0.08)], 0.022, BRASS, 6); }); },
  magazines(K, p) { deco(K, p, (g) => { for (let i = 0; i < 4; i++) g.box(i * 0.025 - 0.03, i * 0.012, i * 0.02 - 0.02, p.w * 0.8, 0.012, p.d * 0.9, COL[(i + 1) % 6]); }); },
  showcase(K, p) {
    solid(K, p, (g) => { g.box(0, 0, 0, p.w, 0.62, p.d, WAL, { bev: 0.02 }); g.box(0, 0.62, 0, p.w - 0.04, 0.03, p.d - 0.04, m('fabric', '#8d3b34')); for (const x of [-1, 1]) for (const z of [-1, 1]) g.box(x * (p.w / 2 - 0.02), 0.62, z * (p.d / 2 - 0.02), 0.03, p.h - 0.62, 0.03, BRASS); g.box(0, p.h - 0.05, 0, p.w + 0.03, 0.06, p.d + 0.03, WAL, { bev: 0.015, bottom: true }); g.box(0, p.h - 0.075, 0, p.w - 0.3, 0.02, 0.06, AMBER, { bottom: true });
      g.box(0, 0.65, 0.03, 0.58, 0.34, 0.24, m('veneer', '#b9773f', { gloss: 0.5 }), { bev: 0.09 }); g.box(-0.11, 0.73, -0.095, 0.24, 0.2, 0.012, m('fabric', '#d9b97a')); for (let i = 0; i < 5; i++) g.box(-0.2 + i * 0.045, 0.73, -0.104, 0.012, 0.2, 0.008, WAL); g.box(0.14, 0.82, -0.095, 0.18, 0.1, 0.01, AMBER, { bottom: true }); for (const x of [0.09, 0.19]) ring(g, x, 0.74, -0.1, 0.028, 0.012, CREAM, 8); });
    for (const [o, w, yw] of [[p.d / 2, p.w, 0]]) { const c = at3(K, p, o); K.glass(c.x, 0.65, c.z, w - 0.06, p.h - 0.72, p.yaw + yw); }
  },
  quiz_console(K, p) {
    solid(K, p, (g) => { g.box(0, 0, 0.02, p.w - 0.08, 0.08, p.d - 0.1, DARK); g.box(0, 0.08, 0, p.w, 0.86, p.d - 0.06, TEAL, { bev: 0.025 }); g.box(0, 0.94, 0, p.w + 0.06, 0.07, p.d + 0.04, WAL, { bev: 0.02, bottom: true }); for (let i = 0; i < 4; i++) { const x = -0.34 + i * 0.227; g.cyl(x, 1.01, -0.06, 0.085, 0.085, 0.025, DARK, 14); g.cyl(x, 1.035, -0.06, 0.065, 0.055, 0.045, m('flat', ['#e5533f', '#f2a33a', '#3fa66b', '#3d8fd1'][i], { glow: 0.6 }), 14); } g.box(0, 1.01, 0.2, p.w - 0.2, 0.36, 0.05, BLK, { bev: 0.012 }); g.box(0, 1.37, 0.2, p.w - 0.3, 0.035, 0.07, AMBER, { bottom: true }); for (const s of [-1, 1]) g.box(s * (p.w / 2 - 0.06), 0.14, -p.d / 2 + 0.02, 0.025, 0.74, 0.02, AMBER, { bottom: true }); });
    art(K, p, 0.24, 0.82, 0.6, Art.quizPoster, { out: p.d / 2 - 0.012, key: 'quiz', px: 264, glow: true });
    art(K, p, 1.04, p.w - 0.28, 0.3, (g, w, h) => { g.fillStyle = '#0b2730'; g.fillRect(0, 0, w, h); g.fillStyle = '#FFE08A'; g.font = `900 ${h * 0.6}px ${Art.FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = 'rtl'; g.fillText('חידון קול העיר', w / 2, h / 2, w * 0.94); }, { out: -0.168, key: 'quizTop', px: 300, glow: true });
  },
  plant(K, p) { K.plant(p, { s: p.h / 1.35, pot: '#d8b98a' }); },
  screen(K, p, q) {
    deco(K, p, (g) => { frame(g, p.w, p.h, BLK, 0.06, 0.06); });
    const o = { y: p.y, fps: 4 };
    if (q.id === 'screen_now') live(K, p, { ...o, id: 'now', px: 512 }, (g, w, h, R) => Art.nowScreen(g, w, h, { ...R.rad.view, t: R.t() }));
    else if (q.id === 'wave_booth') live(K, p, { ...o, id: 'rec', px: 512, fps: 10 }, (g, w, h, R) => Art.waveScreen(g, w, h, L.recView(R.rad.st.rec, R.t())));
    else { const kind = q.art[1].kind; live(K, p, { ...o, id: kind === 'list' ? 'now' : kind === 'mast' ? 'onair' : 'vu', px: 256, fps: kind === 'spectrum' ? 5 : 0.4 }, (g, w, h, R) => Art.techScreen(g, w, h, { kind, t: R.t(), live: !!R.rad.lamp?.on, on: !!R.rad.lamp?.on, weather: R.call('render', 'weather') })); }
  },
  monitor(K, p, q) {
    deco(K, p, (g) => { g.cyl(0, 0, 0.04, 0.1, 0.1, 0.015, DARK, 10); g.box(0, 0.01, 0.05, 0.04, 0.12, 0.025, CHROME); g.box(0, 0.08, 0.03, p.w, p.h - 0.06, 0.035, BLK, { bev: 0.008, bottom: true }); });
    const o = { y: p.y + 0.1, w: p.w - 0.05, h: p.h - 0.1, out: -0.001 };
    if (q.id === 'desk_screen') live(K, p, { ...o, id: 'rec', px: 320, fps: 8 }, (g, w, h, R) => Art.waveScreen(g, w, h, L.recView(R.rad.st.rec, R.t())));
    else art(K, p, o.y, o.w, o.h, (g, w, h) => Art.techScreen(g, w, h, { kind: 'list' }), { out: o.out, key: 'pcList', px: 200, glow: true });
  },
  wall_clock(K, p) { deco(K, p, (g) => ring(g, 0, p.h / 2, 0, p.w / 2, 0.035, WAL, 22)); live(K, p, { id: 'clock', w: p.w, h: p.h, fps: 0.5, round: true, px: 192 }, (g, w, h, R) => Art.clockFace(g, w, h, L.clockHands(R.tod()))); },
  studio_clock(K, p) { deco(K, p, (g) => ring(g, 0, p.h / 2, 0, p.w / 2, 0.035, BLK, 22)); live(K, p, { id: 'clock', w: p.w, h: p.h, fps: 1, round: true, px: 192 }, (g, w, h, R) => Art.clockFace(g, w, h, { ...L.clockHands(R.tod()), s: L.secondsHand(R.t()), studio: true })); },
  onair_sign(K, p) {
    deco(K, p, (g) => { g.box(0, -0.05, 0, p.w + 0.12, p.h + 0.1, 0.09, m('metal', '#8f989f', { gloss: 0.6 }), { bev: 0.025, bottom: true }); g.box(0, -0.02, -0.045, p.w + 0.04, p.h + 0.04, 0.012, RED, { bottom: true }); });
    const s = live(K, p, { id: 'onair', out: 0.056, fps: 4, px: 256 }, (g, w, h, R) => { const A = R.rad.lamp; Art.onAirSign(g, w, h, { on: !!(A && A.on) }); }); K.far.push(s);
  },
  led_strip(K, p) { deco(K, p, (g) => { g.box(0, -0.035, 0.01, p.w + 0.1, p.h + 0.07, 0.07, BLK, { bev: 0.015, bottom: true }); }); live(K, p, { id: 'ticker', px: 1024, fps: 8 }, (g, w, h, R) => { const text = L.tickerText(R.rad.sense, R.rad.lamp || { on: false }, R.rad.tune); Art.ticker(g, w, h, { text, x: ((R.t() * 120) % (1024 + text.length * 19)) - 1004 }); }); },
  cabin_wall(K, p, q) {
    const c = TEAL, cap = m('veneer', '#e0b57c'), piece = (g, x, w, y, h) => g.box(x, y, 0, w, h, p.d, c);
    solid(K, p, (g) => {
      if (q.glass) { const [a, b] = q.glass, x0 = -p.w / 2, gw = b - a; piece(g, x0 + a / 2, a, 0, p.h); piece(g, x0 + (b + p.w) / 2, p.w - b, 0, p.h); piece(g, x0 + (a + b) / 2, gw, 0, 1.05); piece(g, x0 + (a + b) / 2, gw, 1.85, p.h - 1.85); for (const y of [1.05, 1.82]) g.box(x0 + (a + b) / 2, y, 0, gw + 0.06, 0.035, p.d + 0.05, cap, { bottom: true }); for (const x of [a, b]) g.box(x0 + x, 1.05, 0, 0.035, 0.8, p.d + 0.05, cap); } else piece(g, 0, p.w, 0, p.h);
      g.box(0, p.h, 0, p.w, 0.07, p.d + 0.06, cap, { bev: 0.02, bottom: true }); g.box(0, 0, 0, p.w, 0.09, p.d + 0.03, DARK);
    });
    if (q.glass) { const c0 = K.pt(p, -p.w / 2 + (q.glass[0] + q.glass[1]) / 2, 0); K.glass(c0.x, 1.08, c0.z, q.glass[1] - q.glass[0], 0.75, p.yaw); }
  },
  cabin_door(K, p) { deco(K, p, (g) => { for (const s of [-1, 1]) g.box(s * (p.w / 2 - 0.02), 0, 0, 0.07, p.h, 0.2, OAKL, { bev: 0.015 }); g.box(0, p.h - 0.05, 0, p.w, 0.09, 0.2, OAKL, { bev: 0.015, bottom: true }); g.box(0, p.h + 0.09, -0.01, 0.34, 0.09, 0.06, AMBER, { bottom: true }); }); },
  acoustic_foam(K, p, q) { deco(K, p, (g) => { const nx = Math.round(p.w / 0.42), ny = Math.max(2, Math.round(p.h / 0.42)), w = p.w / nx, h = p.h / ny; for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) g.box(-p.w / 2 + (i + 0.5) * w, j * h + 0.012, (i + j) % 2 ? 0 : 0.012, w - 0.025, h - 0.025, 0.045, FOAM((i + j) % 2 ? q.color : '#77a7ae'), { bev: 0.018, bottom: true }); }); },
  acoustic_screen(K, p, q) { solid(K, p, (g) => { g.box(0, 0.12, 0, p.w, p.h - 0.12, 0.09, WAL, { bev: 0.025, bottom: true }); for (const s of [-1, 1]) { g.box(0, 0.18, s * 0.05, p.w - 0.14, p.h - 0.26, 0.015, FOAM(q.color), { bottom: true }); g.box(s * (p.w / 2 - 0.2), 0, 0, 0.07, 0.04, p.d + 0.15, DARK); g.box(s * (p.w / 2 - 0.2), 0.04, 0, 0.04, 0.1, 0.04, CHROME); } }); },
  mic_stand(K, p) { solid(K, p, (g) => { g.cyl(0, 0, 0, 0.19, 0.17, 0.035, DARK, 16); g.cyl(0, 0.035, 0, 0.018, 0.018, 1.3, CHROME, 8); g.rod([0, 1.33, 0], [0, 1.44, -0.12], 0.014, CHROME, 6); mic(g, 0, 1.47, -0.13); ring(g, 0, 1.47, -0.24, 0.085, 0.008, DARK, 16); g.rod([0, 1.33, -0.05], [0, 1.39, -0.24], 0.006, DARK, 4); }); },
  music_stand(K, p) {
    solid(K, p, (g) => { for (let i = 0; i < 3; i++) { const a = i * 2.094; g.rod([0, 0.12, 0], [Math.cos(a) * 0.2, 0.02, Math.sin(a) * 0.2], 0.013, DARK, 5); } g.cyl(0, 0.1, 0, 0.015, 0.015, 0.95, CHROME, 8); g.box(0, 0.98, 0.02, 0.5, 0.4, 0.025, DARK, { bev: 0.008, bottom: true }); g.box(0, 0.97, -0.015, 0.5, 0.025, 0.06, DARK, { bottom: true }); });
    live(K, p, { id: 'rec', y: 1.0, w: 0.46, h: 0.36, out: -0.0, px: 256, fps: 2, round: true }, (g, w, h, R) => { const v = L.recView(R.rad.st.rec, R.t()); Art.greetingCard(g, w, h, { text: v.text, words: v.words }); });
  },
  headphones(K, p) { deco(K, p, (g) => { if (p.y > 1.2) g.rod([0, 0.19, 0.07], [0, 0.19, -0.02], 0.012, BRASS, 5); headset(g, 0, p.y > 1.2 ? 0.09 : 0.045, 0); }); },
  rec_desk(K, p) { solid(K, p, (g) => { g.box(0, p.h - 0.05, 0, p.w, 0.05, p.d, OAKL, { bev: 0.015, bottom: true }); g.box(0, 0.16, p.d / 2 - 0.05, p.w - 0.14, 0.52, 0.03, TEAL); for (const s of [-1, 1]) g.box(s * (p.w / 2 - 0.06), 0, 0, 0.06, p.h - 0.05, p.d - 0.08, WAL, { bev: 0.012 }); g.box(-0.55, p.h, -0.05, 0.3, 0.012, 0.22, PAPER); g.box(0.6, p.h, 0.14, 0.18, 0.06, 0.12, BLK, { bev: 0.012 }); for (let i = 0; i < 3; i++) g.cyl(0.55 + i * 0.05, p.h + 0.06, 0.14, 0.016, 0.014, 0.025, i ? GOLD : RED, 8); }); },
  tape_recorder(K, p) {
    deco(K, p, (g) => { g.box(0, 0, 0, p.w, 0.2, p.d, m('metal', '#c3cad0', { gloss: 0.5 }), { bev: 0.025 }); g.box(0, 0.2, 0.02, p.w - 0.04, 0.012, p.d - 0.08, DARK); for (let i = 0; i < 4; i++) g.box(-0.1 + i * 0.065, 0.05, -p.d / 2 - 0.008, 0.045, 0.04, 0.02, i ? CREAM : RED, { bev: 0.006 }); });
    for (const [i, s] of [[0, -1], [1, 1]]) { const c = at3(K, p, p.d / 2 + 0.02, s * 0.12); K.prop('rec' + i, { x: c.x, z: c.z, yaw: p.yaw }, (g) => reel(g, 0.085), { y: p.y + 0.21 }); }
  },
  bench(K, p, q) { solid(K, p, (g) => { for (const s of [-1, 1]) g.box(s * (p.w / 2 - 0.15), 0, 0, 0.07, p.h - 0.08, p.d - 0.08, WAL, { bev: 0.015 }); g.box(0, p.h - 0.1, 0, p.w, 0.05, p.d, OAK, { bev: 0.015, bottom: true }); for (let i = 0; i < 3; i++) g.box(-p.w / 3 + i * p.w / 3, p.h - 0.05, 0, p.w / 3 - 0.02, 0.07, p.d - 0.04, m('fabric', i % 2 ? '#f2a33a' : '#2f7f91'), { bev: 0.03 }); }); },
  water_cooler(K, p) { K.cooler(p); },
  bookcase(K, p) { solid(K, p, (g) => { shelves(g, p, 4, (w, j) => tapesRow(g, p, w, j)); }); },
  pinboard(K, p) { deco(K, p, (g) => frame(g, p.w, p.h, OAK)); live(K, p, { id: 'cards', fps: 0.4, round: true, px: 512 }, (g, w, h, R) => Art.cardsBoard(g, w, h, { sent: R.rad.st.save.sent })); },
  studio_desk(K, p) {
    const W = p.w, curve = (x) => 0.34 * (x / (W / 2)) ** 2, n = 12, back = p.d / 2 + 0.1;
    K.put(p, W - 0.2, p.d, p.h, (g) => {
      for (let i = 0; i < n; i++) { const x = -W / 2 + (W * (i + 0.5)) / n, f = -p.d / 2 + curve(x), sw = W / n + 0.004; g.box(x, p.h - 0.06, (f + back) / 2, sw, 0.06, back - f, WAL); g.box(x, p.h - 0.035, f - 0.012, sw, 0.035, 0.035, GOLD, { bottom: true }); g.box(x, 0.12, f + 0.13, sw, p.h - 0.18, 0.06, i % 2 ? OAK : OAKL); g.box(x, 0.56, f + 0.095, sw, 0.035, 0.012, SKY, { bottom: true }); g.box(x, 0, f + 0.2, sw, 0.12, 0.05, DARK); g.box(x, p.h - 0.075, f + 0.07, sw, 0.012, 0.03, AMBER, { bottom: true }); }
      for (const s of [-1, 1]) g.box(s * (W / 2 - 0.05), 0, 0.2, 0.1, p.h - 0.06, p.d - 0.42, WAL, { bev: 0.02 });
      g.box(0, p.h, -0.02, 1.5, 0.008, 0.55, m('leather', '#2f6674'));
    });
    art(K, p, 0.2, 1.0, 0.25, Art.logo, { out: p.d / 2 - 0.1 + 0.001, key: 'logo', px: 512, glow: true });
  },
  mic_arm(K, p) { deco(K, p, (g) => { g.cyl(0, 0, 0.12, 0.055, 0.045, 0.035, DARK, 10); g.rod([0, 0.03, 0.12], [0, 0.3, 0.08], 0.012, CHROME, 6); g.rod([0, 0.3, 0.08], [0, p.h - 0.02, -0.12], 0.012, CHROME, 6); g.ball(0, 0.3, 0.08, 0.022, 0.022, 0.022, DARK, 8, 6); mic(g, 0, p.h - 0.02, -0.14); }); },
  phone_panel(K, p) {
    deco(K, p, (g) => { g.box(0, 0, 0.05, p.w + 0.1, 0.05, p.d, DARK, { bev: 0.012 }); g.box(0, 0.03, 0.02, p.w + 0.1, 0.33, 0.06, BLK, { bev: 0.02, bottom: true }); });
    live(K, p, { id: 'phones', y: p.y + 0.045, w: p.w + 0.06, h: 0.3, out: 0.012, px: 256, fps: 8 }, (g, w, h, R) => Art.phonePanel(g, w, h, { lamps: [0, 1, 2, 3, 4, 5].map((i) => L.phoneLamp(R.rad.st, i, R.t())) }));
  },
  papers(K, p, q) {
    if (q.live !== 'papers') { deco(K, p, (g) => { for (let i = 0; i < 4; i++) g.box((i % 2) * 0.012, i * 0.007, (i % 3) * 0.008, p.w, 0.006, p.d, i % 3 ? PAPER : CREAM); }); return; }
    const c = pt(q.x + 0.15, q.z + 0.22, q.ry); K.prop('hostPapers', c, (g) => { g.box(0, 0, 0, 0.3, 0.23, 0.022, CREAM, { bottom: true }); for (let i = 0; i < 5; i++) g.box(0.02, 0.05 + i * 0.033, -0.013, 0.2, 0.01, 0.002, DARK); g.box(-0.1, 0.19, -0.013, 0.05, 0.022, 0.002, RED); }, { y: p.y + 0.015 });
  },
  mug(K, p, q) { deco(K, p, (g) => { g.cyl(0, 0, 0, 0.045, 0.05, 0.11, m('flat', q.color, { gloss: 0.5 }), 12, { top: m('flat', '#7a4a20') }); ring(g, 0.065, 0.06, 0, 0.028, 0.009, m('flat', q.color), 8); }); },
  sideboard(K, p) { solid(K, p, (g) => { g.box(0, 0.12, 0, p.w, p.h - 0.16, p.d, WAL, { bev: 0.012 }); g.box(0, p.h - 0.04, 0, p.w + 0.05, 0.04, p.d + 0.04, OAKL, { bev: 0.012, bottom: true }); const n = 4; for (let i = 0; i < n; i++) { const x = -p.w / 2 + (p.w * (i + 0.5)) / n; g.box(x, 0.17, -p.d / 2 - 0.006, p.w / n - 0.05, p.h - 0.28, 0.02, OAK, { bev: 0.008 }); g.box(x + (i % 2 ? -0.12 : 0.12), p.h * 0.5, -p.d / 2 - 0.025, 0.02, 0.1, 0.02, BRASS); } for (const x of [-1, 1]) for (const z of [-1, 1]) g.cyl(x * (p.w / 2 - 0.1), 0, z * (p.d / 2 - 0.08), 0.02, 0.032, 0.12, BRASS, 8); }); },
  kettle(K, p) { deco(K, p, (g) => { g.cyl(0, 0, 0, 0.11, 0.085, 0.2, CHROME, 14); g.ball(0, 0.2, 0, 0.085, 0.035, 0.085, CHROME, 10, 5); g.ball(0, 0.245, 0, 0.022, 0.022, 0.022, BLK, 8, 5); g.rod([0.09, 0.07, 0], [0.19, 0.18, 0], 0.018, CHROME, 6); g.rod([-0.09, 0.04, 0], [-0.15, 0.14, 0], 0.014, BLK, 5); g.rod([-0.15, 0.14, 0], [-0.08, 0.19, 0], 0.014, BLK, 5); for (let i = 0; i < 3; i++) g.cyl(0.35 + i * 0.13, 0, -0.05, 0.035, 0.045, 0.09, m('flat', ['#f4ecd8', '#2f7f91', '#c9382e'][i]), 10); }); },
  record_shelf(K, p, q) { solid(K, p, (g) => { shelves(g, p, 2, (w, j) => sleeves(g, p, w, j)); g.box(0.5, p.h, 0, 0.5, 0.08, 0.34, WALD, { bev: 0.015 }); g.cyl(0.45, p.h + 0.08, 0, 0.14, 0.14, 0.012, BLK, 16); g.cyl(0.45, p.h + 0.092, 0, 0.045, 0.045, 0.004, RED, 10); }); void q; },
  logo_sign(K, p) { deco(K, p, (g) => { g.box(0, -0.09, 0.02, p.w + 0.36, p.h + 0.18, 0.03, SKY, { bevel: 0, bottom: true }); g.box(0, -0.02, 0, p.w + 0.04, p.h + 0.04, 0.07, BLK, { bev: 0.015, bottom: true }); }); art(K, p, p.y, p.w, p.h, Art.logo, { out: p.d / 2 + 0.006, key: 'logoBig', px: 768, glow: true }); },
  framed_rope(K, p) { deco(K, p, (g) => { frame(g, p.w, p.h, GOLD, 0.05, 0.04); g.plane(0, 0, -0.022, p.w, p.h, m('fabric', '#2f5d6c')); const R = m('fabric', '#e8ca90'); ring(g, -0.05, p.h * 0.55, -0.045, 0.13, 0.026, R); ring(g, 0.08, p.h * 0.46, -0.052, 0.11, 0.026, R); g.rod([-0.18, p.h * 0.5, -0.045], [-0.22, 0.06, -0.045], 0.024, R, 6); g.rod([0.19, p.h * 0.46, -0.05], [0.22, 0.08, -0.05], 0.024, R, 6); }); },
  photo_wall(K, p) { const h = 4.4 * 400 / 1584; deco(K, p, (g) => { g.box(0, p.h / 2 + h / 2 + 0.05, -0.01, p.w - 0.2, 0.035, 0.07, AMBER, { bottom: true }); }); live(K, p, { id: 'photos', y: p.y + (p.h - h) / 2, w: p.w, h, px: 1056, fps: 0.2, round: true }, (g, w, hh, R) => { const P = L.photosOn(R.rad.st.save.photos); g.scale(w / 1584, hh / 400); P.forEach((q, i) => { g.save(); g.translate((i % 6) * 264 + 8, Math.floor(i / 6) * 200 + 6); g.scale(248 / 264, 188 / 200); Art.photo(g, 264, 200, { i, on: q.on }); g.restore(); }); }); },
  mix_console(K, p, q) {
    solid(K, p, (g) => { g.box(0, 0, 0.05, p.w - 0.2, 0.68, p.d - 0.25, DARK, { bev: 0.02 }); g.box(0, 0.68, 0, p.w, 0.14, p.d, m('metal', '#8b959d', { gloss: 0.4 }), { bev: 0.03, bottom: true }); for (const s of [-1, 1]) g.box(s * (p.w / 2 + 0.04), 0.66, 0, 0.09, 0.2, p.d + 0.03, WAL, { bev: 0.03 }); g.box(0, 0.82, 0.34, p.w - 0.1, 0.22, 0.14, BLK, { bev: 0.02 });
      const n = q.faders; for (let i = 0; i < n; i++) { const x = -p.w / 2 + 0.12 + (i * (p.w - 0.24)) / (n - 1), k = hash(i * 3.3); g.box(x, 0.82, -0.13, 0.012, 0.004, 0.36, BLK); g.box(x, 0.824, -0.29 + k * 0.28, 0.055, 0.035, 0.035, i % 6 === 5 ? RED : CREAM, { bev: 0.008 }); for (let j = 0; j < 2; j++) g.cyl(x, 0.82, 0.12 + j * 0.09, 0.022, 0.018, 0.035, COL[(i + j) % 5], 8); g.box(x, 0.822, 0.05, 0.02, 0.008, 0.02, k > 0.5 ? m('flat', '#7dffb0', { glow: 1 }) : AMBER); } });
    live(K, p, { id: 'vu', y: 0.85, w: 0.7, h: 0.28, out: -0.265, px: 320, fps: 8 }, (g, w, h, R) => Art.vuPair(g, w, h, { t: R.t(), live: !!R.rad.lamp?.on }));
  },
  equipment_rack(K, p, q) { solid(K, p, (g) => { g.box(0, 0, 0, p.w, p.h, p.d, BLK, { bev: 0.025 }); for (let i = 0; i < 8; i++) { const y = 0.14 + i * 0.235; g.box(0, y, -p.d / 2 - 0.008, p.w - 0.09, 0.2, 0.016, m('metal', i % 3 === 1 ? '#c3cad0' : '#59626b'), { bev: 0.006 }); for (let k = 0; k < 7; k++) g.box(-p.w / 2 + 0.12 + k * 0.075, y + 0.12, -p.d / 2 - 0.02, 0.025, 0.025, 0.008, m('flat', hash(i * 9 + k + p.z) > 0.6 ? '#ffb43d' : '#63ff9d', { glow: 1 })); for (const s of [-1, 1]) g.cyl(s * 0.16, y + 0.03, -p.d / 2 - 0.02, 0.025, 0.025, 0.03, CHROME, 8); } }); void q; },
  reel_machine(K, p) {
    solid(K, p, (g) => { g.box(0, 0, 0, p.w, 0.72, p.d, m('veneer', '#8a5c3a'), { bev: 0.025 }); g.box(0, 0.72, 0.05, p.w, p.h - 0.72, p.d - 0.14, m('metal', '#b9c1c7', { gloss: 0.5 }), { bev: 0.035 }); g.box(0, 0.76, -p.d / 2 + 0.1, p.w - 0.16, 0.16, 0.04, BLK, { bev: 0.01 }); for (let i = 0; i < 4; i++) g.box(-0.18 + i * 0.12, 0.8, -p.d / 2 + 0.07, 0.08, 0.06, 0.03, i ? CREAM : RED, { bev: 0.008 }); });
    for (const [i, s] of [[0, -1], [1, 1]]) { const c = at3(K, p, p.d / 2 - 0.05, s * 0.27); K.prop('reel' + i, { x: c.x, z: c.z, yaw: p.yaw }, (g) => reel(g, 0.23), { y: 1.18 }); }
  },
  workbench(K, p) { solid(K, p, (g) => { g.box(0, p.h - 0.07, 0, p.w, 0.07, p.d, OAKL, { bev: 0.015, bottom: true }); g.box(0, 0.22, 0, p.w - 0.16, 0.035, p.d - 0.12, OAK, { bottom: true }); for (const x of [-1, 1]) for (const z of [-1, 1]) g.box(x * (p.w / 2 - 0.07), 0, z * (p.d / 2 - 0.07), 0.07, p.h - 0.07, 0.07, M.iron); for (let i = 0; i < 3; i++) g.box(-0.7 + i * 0.6, 0.255, 0, 0.42, 0.24, 0.45, COL[i + 1], { bev: 0.015 }); g.box(0, p.h, p.d / 2 - 0.03, p.w, 0.65, 0.04, m('perf', '#c9a57a')); for (let i = 0; i < 8; i++) { g.box(-0.95 + i * 0.27, p.h + 0.25 + (i % 3) * 0.06, p.d / 2 - 0.07, 0.04, 0.26, 0.025, i % 2 ? CHROME : DARK); g.box(-0.95 + i * 0.27, p.h + 0.2 + (i % 3) * 0.06, p.d / 2 - 0.07, 0.07, 0.07, 0.03, COL[i % 5]); } }); },
  open_radio(K, p) { deco(K, p, (g) => { g.box(0, 0, 0.02, p.w, p.h, p.d - 0.1, m('veneer', '#b9773f'), { bev: 0.07 }); g.box(0, 0.04, -0.09, p.w - 0.08, p.h - 0.08, 0.012, m('flat', '#2f7a4f')); for (let i = 0; i < 7; i++) g.cyl(-0.18 + i * 0.06, 0.06 + (i % 3) * 0.06, -0.11, 0.018, 0.018, 0.05, i % 2 ? GOLD : CHROME, 8); }); },
  soldering_iron(K, p) { deco(K, p, (g) => { g.cyl(0, 0, 0, 0.06, 0.05, 0.035, DARK, 10); g.rod([0, 0.03, 0], [0.1, 0.13, 0], 0.012, CHROME, 6); g.rod([0.1, 0.13, 0], [0.19, 0.22, 0], 0.022, RED, 6); g.cyl(-0.14, 0, 0.03, 0.045, 0.045, 0.02, m('metal', '#a9b2b9'), 12); }); },
  mini_fridge(K, p) { solid(K, p, (g) => { g.box(0, 0.04, 0, p.w, p.h - 0.04, p.d, CREAM, { bev: 0.04 }); g.box(0, 0.06, -p.d / 2 - 0.008, p.w - 0.04, p.h - 0.1, 0.02, CREAM, { bev: 0.012 }); g.box(p.w / 2 - 0.09, 0.45, -p.d / 2 - 0.035, 0.03, 0.26, 0.03, CHROME, { bottom: true }); g.box(-0.08, 0.62, -p.d / 2 - 0.022, 0.14, 0.1, 0.006, COL[1]); g.box(0.04, 0.45, -p.d / 2 - 0.022, 0.09, 0.12, 0.006, COL[3]); }); },
  cable_hooks(K, p) { deco(K, p, (g) => { g.box(0, p.h - 0.06, 0.02, p.w, 0.08, 0.04, OAK, { bev: 0.01 }); const n = Math.round(p.w / 0.45); for (let i = 0; i < n; i++) { const x = -p.w / 2 + (p.w * (i + 0.5)) / n, c = COL[(i * 2 + 1) % 5]; g.rod([x, p.h - 0.03, 0.02], [x, p.h - 0.03, -0.09], 0.012, CHROME, 5); for (let k = 0; k < 3; k++) ring(g, x + (k - 1) * 0.012, p.h - 0.3 - k * 0.015, -0.04 - k * 0.015, 0.16 - k * 0.012, 0.012, c, 12); g.rod([x + 0.1, p.h - 0.42, -0.05], [x + 0.08, 0.04, -0.05], 0.011, c, 5); } }); },
  meeting_table(K, p) { solid(K, p, (g) => { g.box(0, p.h - 0.055, 0, p.w, 0.055, p.d, WAL, { bev: 0.022, bottom: true }); g.box(0, p.h, 0, p.w - 0.5, 0.006, p.d - 0.5, m('leather', '#2f6674')); for (const s of [-1, 1]) { g.box(s * (p.w / 2 - 0.55), 0, 0, 0.14, p.h - 0.055, p.d - 0.55, OAK, { bev: 0.03 }); g.box(s * (p.w / 2 - 0.55), 0, 0, 0.55, 0.05, p.d - 0.4, WALD, { bev: 0.015 }); } g.box(0, 0.28, 0, p.w - 1.1, 0.07, 0.07, WALD, { bottom: true }); }); },
  pitcher(K, p) { deco(K, p, (g) => { g.cyl(0, 0, 0, 0.08, 0.065, 0.24, m('flat', '#cfeaf4', { gloss: 0.9, glow: 0.08 }), 14); g.cyl(0, 0.24, 0, 0.068, 0.07, 0.025, CHROME, 14); ring(g, 0.095, 0.14, 0, 0.05, 0.01, CHROME, 8); }); },
  cups(K, p, q) { deco(K, p, (g) => { for (let i = 0; i < q.n; i++) g.cyl(((i % 3) - 1) * 0.16, 0, (Math.floor(i / 3) - 0.5) * 0.22, 0.03, 0.038, 0.09, m('flat', i % 2 ? '#f4ecd8' : '#e8f4f8', { gloss: 0.6 }), 10); }); },
  schedule_board(K, p) { deco(K, p, (g) => frame(g, p.w, p.h, WAL, 0.05, 0.07)); art(K, p, p.y, p.w, p.h, Art.schedule, { out: p.d / 2 + 0.008, key: 'schedule', px: 760 }); },
  whiteboard(K, p) { deco(K, p, (g) => { frame(g, p.w, p.h, m('metal', '#c3cad0'), 0.05, 0.05); g.box(0, -0.09, -0.04, p.w * 0.8, 0.03, 0.09, CHROME, { bottom: true }); for (let i = 0; i < 4; i++) g.box(-0.3 + i * 0.16, -0.06, -0.05, 0.12, 0.025, 0.025, COL[[0, 2, 3, 4][i]]); }); live(K, p, { id: 'ideas', fps: 0.4, round: true, px: 512 }, (g, w, h, R) => Art.whiteboard(g, w, h, { ideas: R.rad.st.save.ideas })); },
  plate(K, p) { deco(K, p, (g) => { g.cyl(0, 0, 0, 0.11, 0.16, 0.02, CREAM, 16); for (let i = 0; i < 7; i++) g.cyl(Math.cos(i) * (i % 3) * 0.045, 0.02 + (i % 2) * 0.018, Math.sin(i * 2) * (i % 3) * 0.045, 0.038, 0.038, 0.018, m('flat', i % 2 ? '#c98a44' : '#e0ab62'), 9); }); },
  record_shelves(K, p, q) {
    solid(K, p, (g) => { const P = q.double ? { ...p, d: p.d / 2 } : p; if (q.double) { for (const s of [-1, 1]) { K.G.at(at3(K, p, s * p.d / 4).x, at3(K, p, s * p.d / 4).z, p.yaw + (s > 0 ? 0 : Math.PI), 0); shelves(g, P, 4, (w, j) => sleeves(g, P, w, j + s)); } } else shelves(g, P, 5, (w, j) => sleeves(g, P, w, j)); });
    art(K, p, p.h + 0.03, 0.9, 0.2, (g, w, h) => Art.shelfLabel(g, w, h, { i: q.label }), { out: p.d / 2 + 0.02, key: 'shelf' + q.label, px: 192 });
  },
  listening_desk(K, p) { solid(K, p, (g) => { g.box(0, p.h - 0.05, 0, p.w, 0.05, p.d, OAKL, { bev: 0.015, bottom: true }); g.box(0, p.h - 0.18, 0, p.w - 0.14, 0.13, p.d - 0.12, WAL, { noTop: true }); for (const x of [-1, 1]) for (const z of [-1, 1]) g.cyl(x * (p.w / 2 - 0.1), 0, z * (p.d / 2 - 0.1), 0.025, 0.045, p.h - 0.05, WAL, 10); g.cyl(0.66, p.h, 0.2, 0.08, 0.08, 0.02, BRASS, 10); g.rod([0.66, p.h, 0.2], [0.6, p.h + 0.34, 0.12], 0.012, BRASS, 5); g.cyl(0.58, p.h + 0.3, 0.1, 0.1, 0.045, 0.09, m('flat', '#2f8a55'), 12); g.cyl(0.58, p.h + 0.295, 0.1, 0.085, 0.085, 0.008, AMBER, 12, { bottom: true }); }); },
  turntable(K, p) {
    deco(K, p, (g) => { g.box(0, 0, 0, p.w, 0.09, p.d, WALD, { bev: 0.02 }); g.cyl(-0.04, 0.09, 0, 0.17, 0.17, 0.015, CHROME, 20); g.cyl(0.18, 0.09, 0.12, 0.025, 0.025, 0.06, CHROME, 8); g.rod([0.18, 0.15, 0.12], [0.07, 0.13, -0.04], 0.008, CHROME, 5); });
    const c = K.pt(p, -0.04, 0); K.prop('disc', { x: c.x, z: c.z, yaw: p.yaw }, (g) => { g.cyl(0, 0, 0, 0.16, 0.16, 0.008, BLK, 22); g.cyl(0, 0.008, 0, 0.055, 0.055, 0.002, RED, 16); g.box(0.035, 0.01, 0, 0.03, 0.001, 0.008, CREAM); g.box(-0.11, 0.009, 0, 0.06, 0.001, 0.006, m('flat', '#6d757c')); }, { y: p.y + 0.106 });
  },
  sort_table(K, p) { solid(K, p, (g) => { g.box(0, p.h - 0.05, 0, p.w, 0.05, p.d, WAL, { bev: 0.015, bottom: true }); g.box(0, 0.2, 0, p.w - 0.2, 0.03, p.d - 0.2, OAK, { bottom: true }); for (const x of [-1, 1]) for (const z of [-1, 1]) g.box(x * (p.w / 2 - 0.09), 0, z * (p.d / 2 - 0.09), 0.07, p.h - 0.05, 0.07, OAK); for (let i = 0; i < 9; i++) g.box(-0.8 + i * 0.2, 0.23, 0, 0.05, 0.3, 0.34, COL[i % 6]); }); },
  record_pile(K, p) { deco(K, p, (g) => { for (let i = 0; i < 9; i++) g.box((hash(i) - 0.5) * 0.04, i * 0.014, (hash(i + 3) - 0.5) * 0.04, 0.31, 0.012, 0.31, COL[i % 6]); g.cyl(0, 0.128, 0, 0.14, 0.14, 0.006, BLK, 18); }); },
  record_bins(K, p, q) { deco(K, p, (g) => { const w = p.w / q.bins; for (let i = 0; i < q.bins; i++) { const x = -p.w / 2 + (i + 0.5) * w; g.box(x, 0, -p.d / 2 + 0.015, w - 0.04, 0.13, 0.03, COL[[0, 3, 1][i]], { bev: 0.008 }); g.box(x, 0, p.d / 2 - 0.015, w - 0.04, 0.2, 0.03, OAK); for (const s of [-1, 1]) g.box(x + s * (w / 2 - 0.035), 0, 0, 0.025, 0.14, p.d - 0.03, OAK); for (let k = 0; k < 4; k++) g.box(x, 0.01, -0.12 + k * 0.07, w - 0.12, 0.2, 0.012, COL[(i + k) % 6]); } }); },
  ladder(K, p) { solid(K, p, (g) => { for (const s of [-1, 1]) g.rod([s * p.w / 2, 0, -p.d / 2], [s * p.w / 2, p.h, p.d / 2], 0.025, OAKL, 6); for (let i = 1; i < 9; i++) { const k = i / 9; g.box(0, k * p.h, -p.d / 2 + k * p.d, p.w, 0.035, 0.09, OAK, { bottom: true }); } }); },
  gramophone(K, p) { solid(K, p, (g) => { g.box(0, 0, 0, 0.6, 0.62, 0.6, WALD, { bev: 0.03 }); g.box(0, 0.62, 0, 0.66, 0.04, 0.66, OAK, { bev: 0.012 }); g.box(0, 0.66, 0, 0.46, 0.14, 0.46, WAL, { bev: 0.03 }); g.cyl(-0.02, 0.8, -0.02, 0.19, 0.19, 0.012, BLK, 20); g.cyl(-0.02, 0.812, -0.02, 0.06, 0.06, 0.003, RED, 12); g.rod([0.14, 0.8, 0.14], [0.14, 1.05, 0.14], 0.025, GOLD, 8); for (let i = 0; i < 6; i++) { const k = i / 6, a = [0.14 - k * 0.14, 1.05 + k * 0.25, 0.14 - k * 0.4], b = [0.14 - (k + 0.17) * 0.14, 1.05 + (k + 0.17) * 0.25, 0.14 - (k + 0.17) * 0.4]; g.rod(a, b, 0.035 + i * i * 0.008, GOLD, 10); } }); },
  station_selector(K, p) { deco(K, p, (g) => { frame(g, p.w, p.h, WAL, 0.1, 0.07); for (const s of [-1, 1]) g.cyl(s * 0.28, p.h * 0.22, -0.07, 0.07, 0.06, 0.04, BRASS, 12); }); live(K, p, { id: 'station', fps: 0.5, px: 440 }, (g, w, h, R) => { const id = R.call('audio', 'station'), s = (R.call('audio', 'stations') || []).find((x) => x.id === id); Art.stationDial(g, w, h, { name: s ? s.name : 'כבוי', freq: parseFloat(s && s.freq) || 101.7 }); }); },
  steel_rack(K, p, q) { K.rackShelf(p, { w: p.w, d: p.d, h: p.h, n: 4, color: '#4a7396', fill: q.fill === 'gear' ? ['#353d45', '#c3cad0', '#e2a02c', '#353d45'] : ['#c99a62', '#b98a58', '#d9b985', '#a87a4a'] }); },
  crate(K, p, q) { const C = m('wood', '#d0a468'), E = m('veneer', '#9a6e42'); solid(K, p, (g) => { g.box(0, 0, 0, p.w - 0.03, p.h - 0.02, p.d - 0.03, C); for (const x of [-1, 1]) for (const z of [-1, 1]) g.box(x * (p.w / 2 - 0.035), 0, z * (p.d / 2 - 0.035), 0.075, p.h, 0.075, E); for (const y of [0.01, p.h - 0.085]) for (const z of [-1, 1]) g.box(0, y, z * (p.d / 2 - 0.008), p.w, 0.075, 0.02, E, { bottom: true }); }, q.on ? { noCol: true } : null); art(K, p, p.y + p.h * 0.2, p.w * 0.7, p.w * 0.35, (g, w, h) => Art.crateLabel(g, w, h, { i: q.art[1].i }), { out: p.d / 2 + 0.008, key: 'crate' + q.art[1].i, px: 192 }); },
  speaker_tall(K, p, q) {
    if (q.choir) { const c = K.pt(p, 0, 0); K.prop(q.id, { x: c.x, z: c.z, yaw: p.yaw }, (g) => { speaker(g, p, m('flat', '#d23b30', { gloss: 0.5 }), m('fabric', '#f4e6c4')); for (const x of [-1, 1]) for (const y of [0.02, p.h - 0.08]) g.box(x * (p.w / 2 - 0.035), y, -p.d / 2 - 0.004, 0.08, 0.08, 0.03, GOLD); for (const y of [0.34, 0.86]) { ring(g, 0, y + 0.1, -p.d / 2 - 0.045, y < 0.5 ? 0.19 : 0.12, 0.02, DARK, 16); g.ball(0, y + 0.1, -p.d / 2 - 0.02, 0.055, 0.055, 0.035, GOLD, 10, 6); } g.box(0, p.h - 0.17, -p.d / 2 - 0.035, p.w * 0.6, 0.08, 0.02, GOLD, { bottom: true }); g.box(0, p.h, 0, 0.26, 0.04, 0.08, DARK, { bev: 0.015 }); }, { solid: [p.w, p.d, p.h] }); return; }
    solid(K, p, (g) => speaker(g, p, DARK, m('fabric', '#59636b'))); const c = at3(K, p, p.d / 2 + 0.03); K.prop('cone', { x: c.x, z: c.z, yaw: p.yaw }, (g) => { ring(g, 0, 0, 0, 0.19, 0.025, CHROME, 18); for (let i = 0; i < 3; i++) ring(g, 0, 0, -0.008 * i, 0.14 - i * 0.04, 0.022, BLK, 14); g.ball(0, 0, -0.02, 0.05, 0.05, 0.035, GOLD, 10, 6); }, { y: 0.42 });
  },
  tripod_stack(K, p) { solid(K, p, (g) => { for (let k = 0; k < 4; k++) { const x = -0.27 + k * 0.18; for (let i = 0; i < 3; i++) g.rod([x + (i - 1) * 0.06, 0, -0.1 + (i % 2) * 0.12], [x, 0.9, 0.12], 0.013, k % 2 ? CHROME : DARK, 5); g.rod([x, 0.9, 0.12], [x, p.h, 0.22], 0.016, k % 2 ? CHROME : DARK, 6); g.cyl(x, p.h - 0.03, 0.22, 0.04, 0.04, 0.06, COL[k], 8); } }); },
  cable_drum(K, p) { solid(K, p, (g) => { for (const s of [-1, 1]) { g.rod([s * 0.3, 0.4, 0], [s * 0.36, 0.4, 0], 0.4, OAK, 18); g.rod([s * 0.36, 0.4, 0], [s * 0.38, 0.4, 0], 0.07, DARK, 10); } g.rod([-0.3, 0.4, 0], [0.3, 0.4, 0], 0.27, BLK, 16); for (let i = 0; i < 6; i++) g.rod([-0.24 + i * 0.09, 0.4, 0], [-0.21 + i * 0.09, 0.4, 0], 0.29, COL[1], 16); }); },
  hand_truck(K, p) { solid(K, p, (g) => { const c = m('flat', '#e2a02c'); for (const s of [-1, 1]) { g.rod([s * 0.2, 0.05, -0.05], [s * 0.2, p.h, 0.2], 0.022, c, 6); g.rod([s * 0.23, 0.12, 0.05], [s * 0.3, 0.12, 0.05], 0.12, BLK, 12); } for (const y of [0.35, 0.75, p.h - 0.04]) g.rod([-0.2, y, -0.05 + (y / p.h) * 0.25], [0.2, y, -0.05 + (y / p.h) * 0.25], 0.018, c, 6); g.box(0, 0.02, -0.22, 0.46, 0.03, 0.34, c, { bottom: true }); }); },
};

function reel(g, r) { const C = m('metal', '#e6eaed', { gloss: 0.8 }); g.rod([0, 0, 0.012], [0, 0, -0.002], r * 0.82, m('flat', '#6a4226'), 18); ring(g, 0, 0, -0.012, r, r * 0.09, C, 20); for (let i = 0; i < 3; i++) { const a = i * 2.094; g.rod([0, 0, -0.014], [Math.cos(a) * r, Math.sin(a) * r, -0.014], r * 0.11, C, 5); } g.rod([0, 0, 0], [0, 0, -0.03], r * 0.24, C, 12); g.rod([0, 0, -0.028], [0, 0, -0.035], r * 0.09, RED, 8); }
function speaker(g, p, body, grille) { g.box(0, 0, 0, p.w, p.h, p.d, body, { bev: 0.05 }); g.box(0, 0.07, -p.d / 2 - 0.006, p.w - 0.11, p.h - 0.14, 0.016, grille, { bev: 0.006 }); }
/** מדפים פתוחים: n מדפים, fill(רוחב, מספר) ממלא כל אחד. y של המדף — fill.y */
function shelves(g, p, n, fill) {
  for (const s of [-1, 1]) g.box(s * (p.w / 2 - 0.025), 0, 0, 0.05, p.h, p.d, WAL, { bev: 0.01 }); g.box(0, 0, p.d / 2 - 0.012, p.w, p.h, 0.024, WALD);
  const sh = (p.h - 0.08) / n; for (let j = 0; j <= n; j++) g.box(0, 0.05 + j * sh - 0.015, 0, p.w - 0.04, 0.03, p.d, OAKL, { bottom: true }); g.box(0, p.h - 0.02, 0, p.w + 0.04, 0.04, p.d + 0.03, OAK, { bev: 0.012 });
  for (let j = 0; j < n; j++) fill({ w: p.w - 0.12, y: 0.065 + j * sh, h: sh - 0.08 }, j);
}
function sleeves(g, p, s, j) { let x = -s.w / 2, i = 0; while (x < s.w / 2 - 0.05) { const k = hash(i * 7.1 + j * 13.3 + p.w + p.x), bw = 0.07 + k * 0.1; if (k > 0.12) g.box(x + bw / 2, s.y, -0.02, Math.min(bw, s.w / 2 - x) - 0.012, Math.min(s.h, 0.34) * (0.86 + 0.14 * k), p.d - 0.1, COL[Math.floor(k * 37 + i) % 6]); x += bw; i++; } }
function tapesRow(g, p, s, j) { let x = -s.w / 2 + 0.02, i = 0; while (x < s.w / 2 - 0.2) { const k = hash(i * 3.7 + j * 5.9), c = COL[(i + j * 2) % 6]; if (k < 0.25) { for (let q = 0; q < 3; q++) g.box(x + 0.11, s.y + q * 0.055, -0.01, 0.2, 0.05, p.d - 0.12, COL[(q + i) % 6], { bev: 0.006 }); } else { g.box(x + 0.11, s.y, 0, 0.21, Math.min(s.h, 0.23), 0.06, c, { bev: 0.008 }); g.box(x + 0.11, s.y + 0.05, -0.034, 0.09, 0.09, 0.004, CREAM); } x += 0.24; i++; } }

/** תקליטים ממוסגרים על קיר: n בשורה, מרכז (x,z), הפנים אל yaw */
function discs(K, x, z, yaw, n, start = 0, y = 1.45) {
  for (let i = 0; i < n; i++) {
    const P = K.pt({ x, z, yaw }, (i - (n - 1) / 2) * 0.72, 0);
    K.put(P, 0, 0, 0, (g) => { g.box(0, y - 0.04, 0.012, 0.6, 0.62, 0.035, WAL, { bev: 0.015, bottom: true }); g.plane(0, y, -0.008, 0.52, 0.54, m('fabric', i % 2 ? '#1f5563' : '#8d3b34')); });
    art(K, P, y + 0.05, 0.44, 0.44, (g, w, h) => Art.recordLabel(g, w, h, { i: (i + start) % 6 }), { out: 0.014, key: 'disc' + ((i + start) % 6), px: 128 });
  }
}
/** מנורות תלויות מהתקרה */
function pendants(K, h, list, color = '#e0b54a') { for (const [x, z] of list) K.put([x, z, 0], 0, 0, 0, (g) => { g.cyl(0, h - 0.62, 0, 0.24, 0.07, 0.18, m('metal', color, { gloss: 0.7 }), 16); g.cyl(0, h - 0.626, 0, 0.2, 0.2, 0.008, m('flat', '#fff0cc', { glow: 1 }), 16, { bottom: true }); g.rod([0, h - 0.44, 0], [0, h, 0], 0.007, DARK, 4); }); }

// ---------- תוספות לכל חדר (צירי הערכה: פנימה = ‎-z) ----------
export const AFTER = {
  lobby(K) {
    // התעודות
    D.CERT_SPOTS.forEach((c, i) => { const P = { ...pt(c.x, c.z, c.ry), w: c.w, h: c.h, d: 0.03, y: c.y }; const back = { x: Math.abs(c.ry) > 3 ? P.x : 14.4 - 0.095, z: Math.abs(c.ry) > 3 ? -9.2 + 0.095 : P.z }; P.x = back.x; P.z = back.z; K.put(P, 0, 0, 0, (g) => frame(g, c.w, c.h, i % 3 ? WAL : GOLD, 0.03, 0.035), { y: c.y }); art(K, P, c.y, c.w, c.h, (g, w, h) => Art.certificate(g, w, h, { i }), { out: 0.022, key: 'cert' + i, px: 270 }); });
    // מסגרת עץ סביב קיר הזכוכית של האולפן, ואדן תכלת
    K.put([0, -9.2, Math.PI], 0, 0, 0, (g) => {
      const G = (x) => -x; // המערכת מסובבת: x מקומי = ‎-x של הקומה
      for (const x of [-3.12, 6.12]) { g.box(G(x), 0, -0.14, 0.24, 2.9, 0.12, WAL, { bev: 0.03 }); g.box(G(x), 0.25, -0.205, 0.05, 2.45, 0.02, SKY, { bottom: true }); }
      g.box(G(1.5), 2.86, -0.14, 9.5, 0.12, 0.16, OAK, { bev: 0.025, bottom: true }); g.box(G(1.5), 2.835, -0.19, 9.2, 0.025, 0.035, AMBER, { bottom: true });
      g.box(G(2.5), 0, -0.13, 7.2, 0.13, 0.14, WAL, { bev: 0.025 });
    });
    // תאורה תלויה: טבעות עץ
    for (const [x, z] of [[0, -3.6], [5.6, -3.6], [11.6, -3.4]]) K.put([x, z, 0], 0, 0, 0, (g) => { g.cyl(0, 3.02, 0, 0.34, 0.26, 0.16, OAKL, 18, { noTop: true }); g.cyl(0, 3.01, 0, 0.25, 0.25, 0.012, m('flat', '#fff0cc', { glow: 1 }), 18, { bottom: true }); g.rod([0, 3.18, 0], [0, 3.6, 0], 0.008, DARK, 4); });
  },
  studio(K) {
    // קיר הגב: לוחות עץ אנכיים, פסי תכלת ואור ענבר
    K.put([0, -18.2, Math.PI], 0, 0, 0, (g) => {
      for (let i = 0; i < 37; i++) g.box(-5.9 + i * 0.328, 0.14, -0.095, 0.13, 3.34, 0.035, i % 3 ? OAK : OAKL, { bev: 0.01 });
      for (const y of [1.44, 3.14]) g.box(0, y, -0.122, 11.9, 0.045, 0.02, SKY, { bottom: true });
      for (const x of [-5.6, 5.6]) g.box(x, 0.3, -0.125, 0.07, 3, 0.02, AMBER, { bottom: true });
      g.box(0, 3.44, -0.14, 12.1, 0.12, 0.14, WALD, { bottom: true });
    });
    for (const s of [-1, 1]) K.put([s * 6.1, -13.7, -s * Math.PI / 2], 0, 0, 0, (g) => { g.box(0, 2.86, -0.02, 8.6, 0.045, 0.02, SKY, { bottom: true }); });
    // מנורות ענבר תלויות מעל השולחן
    for (const x of [-0.9, 0.8, 2.5]) K.put([x, -13.9, 0], 0, 0, 0, (g) => { g.cyl(0, 2.66, 0, 0.2, 0.09, 0.2, m('metal', '#d9a441', { gloss: 0.8 }), 16); g.cyl(0, 2.655, 0, 0.17, 0.17, 0.008, m('flat', '#ffd58a', { glow: 1 }), 16, { bottom: true }); g.rod([0, 2.86, 0], [0, 3.6, 0], 0.008, DARK, 4); });
  },
  store(K) {
    // דלת המשא: פתח אל הרחוב, ומעליו תריס שעולה
    K.put([-8.5, -25 + 0.09, Math.PI], 0, 0, 0, (g) => { g.plane(0, 0, -0.005, 3, 2.8, m('flat', '#bfe3f2', { glow: 0.9 })); g.plane(0, 0, -0.008, 3, 0.9, m('flat', '#9aa0a0', { glow: 0.5 })); for (const s of [-1, 1]) g.box(s * 1.56, 0, -0.08, 0.14, 2.95, 0.18, m('hazard', '#ffffff'), { bev: 0.02 }); g.box(0, 2.82, -0.09, 3.3, 0.3, 0.22, m('metal', '#7d878e'), { bev: 0.04, bottom: true }); });
    K.prop('cargoDoor', { x: -8.5, z: -25 + 0.15, yaw: Math.PI }, (g) => { for (let i = 0; i < 14; i++) g.box(0, i * 0.2, i % 2 ? 0 : 0.012, 3, 0.19, 0.05, m('metal', i % 2 ? '#c3cad0' : '#aab3ba', { gloss: 0.5 }), { bev: 0.012, bottom: true }); g.box(0, 0.12, -0.05, 0.3, 0.05, 0.05, DARK); });
    pendants(K, 3.2, [[-5.1, -23], [-9.5, -21.4]], '#c9382e');
    K.put([-5.1, -23.9, 0], 0, 0, 0, (g) => { g.flat(-1.05, -0.2, 1.05, 0.05, 0.012, m('hazard', '#ffffff'), true); });
  },
  booth(K) {
    K.rug(-7, -4.4, 3.8, 3.6, { tex: 'rug', color: '#c9774a' });
    discs(K, -5.1, -9.2 + 0.09, Math.PI, 3, 0);
    discs(K, -3.2 - 0.09, -1.7, -Math.PI / 2, 2, 3);
    pendants(K, 3.2, [[-6.6, -4.4], [-8.4, -2]], '#2f7f91');
    // גלי קול צבעוניים על קיר החזית
    K.put([-7.4, -0.09, 0], 0, 0, 0, (g) => { for (let i = 0; i < 22; i++) { const h = 0.12 + 0.55 * Math.abs(Math.sin(i * 0.9) * Math.sin(i * 0.37)); g.box(-2.5 + i * 0.24, 1.55 - h / 2, -0.015, 0.11, h, 0.025, i % 5 ? SKY : AMBER, { bottom: true }); } });
  },
  tech(K) {
    K.rug(-9.6, -13.2, 3.4, 4.2, { tex: 'rug', color: '#4f8fa0' });
    pendants(K, 3.6, [[-8.2, -13], [-11.8, -12.4], [-10.2, -16.4]], '#d9a441');
    discs(K, -12.6, -18.2 + 0.09, Math.PI, 3, 2, 1.9);
  },
  library(K) { discs(K, 14.4 - 0.09, -21.4, -Math.PI / 2, 4, 1); K.rug(2, -20.6, 4.6, 2.6, { tex: 'rug', color: '#9a5a44' }); },
  meeting(K) { K.rug(10.4, -13.4, 3.4, 4.8, { tex: 'rug', color: '#7fa6a8' }); },
};

// ---------- סגנון לכל חדר ----------
const pools = (room) => D.POOLS.filter((q) => q.room === room).map((q) => { const p = pt(q.x, q.z); return { x: p.x, z: p.z, w: 0.3, d: 0.3, power: q.k * 1.2, range: q.r * 1.35, hide: true }; });
const panel = (x, z, o = {}) => ({ x, z, w: 1.3, d: 0.22, power: 0.8, range: 3.4, ...o });
export function roomStyles() {
  const oakDado = m('slats', '#99683c'), base = m('veneer', '#5c3820'), white = m('plaster', '#ddd8ca');
  return {
    lobby: { floor: m('terrazzo', '#aaa393', { gloss: 0.18 }), wall: m('plaster', '#d9a866'), walls: { e: m('plaster', '#2f6674') }, dado: oakDado, dadoH: 1.1, rail: OAKL, base, ceil: m('wood', '#b98a5c'), light: 1.12, lamps: [...pools('lobby'), panel(-0.5, -1.6), panel(5.6, -1.6), panel(11.6, -1.6), panel(3.4, -6.8), panel(10, -6.8)] },
    booth: { floor: m('carpet', '#587683'), wall: m('plaster', '#b9cace'), dado: m('slats', '#4f8791'), dadoH: 1.1, rail: OAKL, base: m('veneer', '#235f6e'), ceil: white, light: 1.08, lamps: [...pools('booth'), panel(-6, -2.6), panel(-6, -6.6), panel(-12, -6.8)] },
    studio: { floor: m('wood', '#99683c', { gloss: 0.16 }), wall: m('plaster', '#4f828e'), dado: m('slats', '#7d5030'), dadoH: 1.15, rail: GOLD, base, ceil: m('plaster', '#a89576'), walls: { n: m('plaster', '#8a5a36') }, light: 1.14, lamps: [...pools('studio'), panel(-3.6, -11, { color: '#ffe2ae' }), panel(3.6, -11, { color: '#ffe2ae' })] },
    tech: { floor: m('carpet', '#5b6d79'), wall: m('plaster', '#9fb4bc'), dado: m('slats', '#678590'), dadoH: 1.1, base: m('flat', '#38464e'), ceil: m('plaster', '#cbd0cf'), light: 1.14, lamps: [...pools('tech'), panel(-9, -11.4), panel(-9, -16)] },
    meeting: { floor: m('wood', '#99683c', { gloss: 0.14 }), wall: m('plaster', '#d3c9b2'), dado: oakDado, dadoH: 1.0, rail: OAKL, base, ceil: white, light: 1.06, lamps: [...pools('meeting'), panel(10.4, -12), panel(10.4, -15.2)] },
    library: { floor: m('wood', '#8a5c36', { gloss: 0.14 }), wall: m('plaster', '#cfbc93'), dado: m('slats', '#7d5030'), dadoH: 1.1, base, ceil: m('plaster', '#d8d0bc'), light: 1.11, lamps: [...pools('library'), panel(2, -21.8, { color: '#ffe6b8' }), panel(8, -21.8, { color: '#ffe6b8' })] },
    store: { floor: m('concrete', '#8f8f89'), wall: m('plaster', '#bbbab0'), dado: m('plaster', '#788c8c'), dadoH: 1.1, base: m('hazard', '#ffffff'), ceil: m('plaster', '#bfbfb8'), light: 1.08, lamps: [...pools('store'), panel(-5.5, -21.6), panel(-11, -21.6)] },
  };
}
const sign = (s) => ({ sign: s, signBg: '#1f5563' }), woodDoor = (s) => ({ color: '#8a5a34', frameColor: '#5c3820', ...sign(s) });
export const DOORS = { door_main: { h: 2.5 }, door_studio: sign('האולפן'), door_meeting: woodDoor('חדר ישיבות'), door_booth: woodDoor('עמדת הקלטה'), door_booth_tech: woodDoor('טכנאי'), door_studio_tech: woodDoor('טכנאי'), door_meeting_library: woodDoor('ספרייה'), door_library_store: woodDoor('מחסן'), door_tech_store: woodDoor('מחסן') };
