// סוכנות הרכב מבחוץ (r7-dealer): אולם זכוכית פתוח לרחוב עם רכבים אמיתיים, גג עץ חם עם גמלון מעל הכניסה, סככת מסירה, סדנה, ומגרש עם שורות רכבים.
// הכול בגאומטריה של אריחי העיר, הרכבים ברשת התפאורה המשותפת (street/parked.js) והשלטים באטלס של העיר: קריאת ציור נוספת אחת בלבד — הזכוכית.
// קובץ משלו (room-dealer): city/index.js טוען אותו לפני הבנייה (env.dealer), ו-landmarks.js קורא לו. המידות והצירים: shared/dealer.js (כאן s = ‎-x, o = ‎-d: החוצה).
import * as THREE from 'three';
import { col, mixCol } from '../geo.js';
import { K } from '../materials.js';
import { PADS } from '../../../shared/pads.js';
import { CURB_H } from '../roads.js';
import { LAMP_LED, LAMP_SODIUM } from '../lamps.js';
import { DEALER as D, floorY, toWorld, headingOf, LOT_CARS, LOT_ROWS, GUEST, SPOTS, LINEUPS, lineup } from '../../../shared/dealer.js';
import { brandLogo } from './entrance_sign.js';

export const PAL = { navy: '#07355f', deep: '#141d24', cream: '#f0e7d8', stone: '#ddd9d3', oak: '#b9814b', oakD: '#8a5a33', amber: '#f2a33a', leaf: '#4d7f42' };
const PL = [K.PLAIN, 0, 3, 0], GLOW = [K.GLOW, 0, 3, 0], LAMP = [K.LAMP, 0, 3, 0], IN = [K.INDOOR, 0, 3, 0], PAV = [K.STONE, 0, 3, 9];
const DEEP = D.deep, H = 5.2; // גובה הזכוכית
const FONT = '"Rubik","Assistant","Heebo","Arial Hebrew",Arial,sans-serif';

const signDraw = (logo) => (g, w, h) => {
  const c = g.createLinearGradient(0, 0, 0, h); c.addColorStop(0, '#0b426f'); c.addColorStop(1, PAL.navy); g.fillStyle = c; g.fillRect(0, 0, w, h); g.fillStyle = PAL.amber; g.fillRect(0, h * 0.92, w, h * 0.08);
  const lw = h * 1.22; g.fillStyle = '#f6f1e7'; g.beginPath(); g.roundRect(w - lw - h * 0.08, h * 0.08, lw, h * 0.76, h * 0.08); g.fill(); logo(g, w - lw - h * 0.03, h * 0.11, lw - h * 0.1, h * 0.7);
  g.direction = 'rtl'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff7e6'; let fs = h * 0.56; const max = (w - lw - h * 0.2) * 0.94; g.font = `900 ${fs}px ${FONT}`; const t = g.measureText(D.name).width; if (t > max) { fs *= max / t; g.font = `900 ${fs}px ${FONT}`; } g.fillText(D.name, (w - lw - h * 0.08) / 2, h * 0.48);
};
const pylonDraw = (logo) => (g, w, h) => {
  g.fillStyle = '#f6f1e7'; g.fillRect(0, 0, w, h); g.fillStyle = PAL.navy; g.fillRect(0, h * 0.62, w, h * 0.38); g.fillStyle = PAL.amber; g.fillRect(0, h * 0.6, w, h * 0.025); logo(g, w * 0.05, h * 0.02, w * 0.9, h * 0.57);
  g.direction = 'rtl'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff7e6'; g.font = `800 ${h * 0.12}px ${FONT}`; g.fillText('רכבים חדשים', w / 2, h * 0.74); g.font = `600 ${h * 0.085}px ${FONT}`; g.fillStyle = '#ffd89a'; g.fillText('נסיעת מבחן · קפה עלינו', w / 2, h * 0.89);
};

/** מה שעוצר רכב (vehicles.addStatic): מצולעים מדויקים. הבניינים עצמם כבר ברשימה של vehicles. נרשם ב-dealer.place.js */
export const STATICS = [];
export function buildDealer(world, T) {
  STATICS.length = 0;
  const { env: env0, board, wall, bump, mass, pane, upQ, at3, group } = T, env = { ...env0, addCollider(b, ring) { env0.addCollider(b, ring); if (typeof b.id !== 'number') STATICS.push({ id: b.id + ':' + STATICS.length, h: b.h, base: b.y0, pts: ring || [[b.minX, b.minZ], [b.maxX, b.minZ], [b.maxX, b.maxZ], [b.minX, b.maxZ]] }); } }, gh = env.H, [cx, cz] = toWorld(0, 0), Y = floorY(gh);
  const F = { g: env.geo(cx, cz, 'walls'), y0: Y, L: D.hall.x1 - D.hall.x0, P: (s, o) => toWorld(-s, -o) }; { const a = F.P(0, 0), b = F.P(1, 0); F.ang = Math.atan2(b[1] - a[1], b[0] - a[0]); }
  const g = F.g, gr = env.geo(cx, cz, 'ground'), mk = env.geo(cx, cz, 'marks'), L = F.L / 2, top = Y + D.hall.h, logo = brandLogo(env, D.brand);
  const p3 = (s, o, y) => at3(F.P(s, o), y), on = (s, o, k) => { const p = F.P(s, o); return [p[0], gh(p[0], p[1]) + k, p[1]]; };
  const flat = (G, s0, s1, o0, o1, y, c, par, dir = 1) => upQ(G, p3(s0, o0, y), p3(s1, o0, y), p3(s1, o1, y), p3(s0, o1, y), typeof c === 'string' ? col(c) : c, par, dir);
  const lay = (G, s0, s1, o0, o1, k, c, par, st = 2.5) => { const n = Math.max(1, Math.round((s1 - s0) / st)), m = Math.max(1, Math.round((o1 - o0) / st)); for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const a = s0 + ((s1 - s0) * i) / n, b = s0 + ((s1 - s0) * (i + 1)) / n, e = o0 + ((o1 - o0) * j) / m, f = o0 + ((o1 - o0) * (j + 1)) / m; upQ(G, on(a, e, k), on(b, e, k), on(b, f, k), on(a, f, k), col(c), par, 1); } };
  const box = (s, o, y, w, dp, h, c, par = PL, opt) => { const p = F.P(s, o); g.box(p[0], y, p[1], w, dp, h, F.ang, col(c), par, opt); };
  const face = (s0, o0, s1, o1, y0, y1, c, par = IN) => wall(g, F.P(s0, o0), F.P(s1, o1), y0, y1, 0, y1 - y0, 1, col(c), par);
  const low = Math.min(...[[-L, 0], [L, 0], [-L, -D.hall.d], [L, -D.hall.d]].map(([s, o]) => gh(...F.P(s, o)))) - 0.6;

  // ---------- האולם: רצפת עץ ואבן, קיר אחורי עם השם, תקרת עץ עם מנורות ----------
  const n = 9; for (let i = 0; i < n; i++) { const a = -L + 0.3 + ((2 * L - 0.6) * i) / n, b = -L + 0.3 + ((2 * L - 0.6) * (i + 1)) / n; for (let j = 0; j < 3; j++) { const o1 = -(DEEP * j) / 3, o0 = -(DEEP * (j + 1)) / 3, k = 1 - j * 0.09 - (((i + j) % 2) * 0.035); flat(g, a, b, o0, o1, Y + 0.015, mixCol([0, 0, 0], col('#d3c2a6'), k), IN); } }
  flat(g, -L, L, -DEEP, 0, Y + H, '#a67748', IN, -1); for (let i = 0; i < 12; i++) { const s = -L + 1.5 + (i * (2 * L - 3)) / 11; box(s, -DEEP / 2, Y + H - 0.2, 0.16, DEEP - 0.2, 0.2, '#7f5530', IN, { noTop: true, bottom: true }); }
  for (const s of [-13.5, -8, 0, 8, 13.5]) for (const o of [-3.6, -8.6]) { const p = F.P(s, o); g.cyl(p[0], Y + H - 0.98, p[1], 0.44, 0.12, 0.34, 10, col('#0c3d69'), IN, { noTop: true }); flat(g, s - 0.3, s + 0.3, o - 0.3, o + 0.3, Y + H - 0.96, [1, 0.93, 0.76], IN, -1); box(s, o, Y + H - 0.64, 0.03, 0.03, 0.64, '#22262a', IN, { noTop: true }); }
  for (const [a, b, c] of [[0, 1.0, PAL.oak], [1.0, 1.1, '#d98f2f'], [1.1, 4.2, '#d9cfbd'], [4.2, H, PAL.navy]]) face(-L + 0.2, -DEEP, L - 0.2, -DEEP, Y + a, Y + b, c); // פונה אל הרחוב
  for (const e of [-1, 1]) for (const [a, b, c] of [[0, 1.0, '#96673a'], [1.0, H, '#c6bca9']]) { if (e < 0) face(-L + 0.2, -DEEP, -L + 0.2, 0, Y + a, Y + b, c); else face(L - 0.2, 0, L - 0.2, -DEEP, Y + a, Y + b, c); }
  const cell = board && board.cell(1024, 170, signDraw(logo), 1024);
  const sign = (c, w, h, s, o, y, em, back) => { const p = F.P(s, o), q = F.P(s, o + (back ? -1 : 1)); board.add(c, new THREE.PlaneGeometry(w, h), p[0], y + h / 2, p[1], Math.atan2(q[0] - p[0], q[1] - p[1]), em); };
  if (board) sign(cell, 9, 1.5, 0, -DEEP + 0.06, Y + 2.3, [0.45, 0.3]);
  // דלפק ובמה, שרואים מהרחוב
  box(6.5, -DEEP + 1.2, Y, 4.6, 0.8, 1.05, PAL.oakD, IN, { topCol: col('#efe6d6') }); box(-9, -DEEP + 0.35, Y + 1.3, 5, 0.3, 1.6, '#7c4f2b', IN); for (let i = 0; i < 12; i++) box(-11.2 + i * 0.4, -DEEP + 0.55, Y + 1.36 + (i % 2) * 0.78, 0.26, 0.2, 0.46, ['#c8312b', '#2f7fd1', '#f2a33a', '#3f8f4a'][i % 4], IN);
  { const h = SPOTS.find((q) => q.id === 'hero').at, p = toWorld(h[0], -h[1]); g.cyl(p[0], Y, p[1], 3.15, 3.05, 0.24, 24, col(PAL.navy), IN, { topCol: col('#d9d2c4') }); g.cyl(p[0], Y + 0.24, p[1], 3.02, 3.02, 0.03, 24, col(PAL.amber), IN, { topCol: col('#cfc7b7') }); }

  // ---------- המעטפת ----------
  const cream = col(PAL.cream), W = (s0, o0, s1, o1, y0 = low, y1 = top) => wall(g, F.P(s0, o0), F.P(s1, o1), y0, y1, y0 - Y, y1 - Y, 1, cream, PL), B = -D.hall.d;
  W(L, 0, L, B); W(L, B, -L, B); W(-L, B, -L, 0); face(-L, 0, L, 0, low, Y, '#8f887b', PL); face(-L, 0, L, 0, Y + H, top, PAL.cream, PL);
  // מאחורי מה שרואים: קיר אטום, כמו בחלונות של מגה־מוטורס — שהעיר שמאחור לא תצויר לשווא (occlusion.js)
  wall(g, F.P(-L, -DEEP - 0.05), F.P(L, -DEEP - 0.05), low, top, 0, 1, 1, col('#59616a'), PL);
  flat(g, -L, L, B, 0, top, '#b9ad99', [K.ROOF, D.ids.hall, 3, 0]);
  env.addCollider({ ...bounds([F.P(-L, 0), F.P(L, 0), F.P(L, B), F.P(-L, B)]), h: top - low, id: D.ids.hall, y0: low, y1: top, exact: true }, [F.P(-L, 0), F.P(L, 0), F.P(L, B), F.P(-L, B)]);
  for (const s of [-15, -5, 5, 15]) for (const o of [B]) bump(F, s - 1.6, s + 1.6, o, o - 0.12, Y + 2.2, Y + 4.4, '#7FA3BC', PL);
  // הגג: לוח עץ שבולט קדימה, מצח כחול עם פס ענבר, ותאורה חמה מתחת
  mass(F, -L - 0.7, L + 0.7, B - 0.5, 2.5, Y + H + 0.02, Y + H + 0.62, PAL.oak, PL, { cap: PAL.navy, out: 0.16, ch: 0.5, bot: [PL, '#c48d55'], roof: '#c9bfae' });
  pane(F, -L - 0.86, L + 0.86, 2.7, Y + H + 0.36, Y + H + 0.46, PAL.amber, GLOW);
  for (let s = -L + 2; s <= L - 2; s += 3.2) flat(g, s - 0.45, s + 0.45, 1.1, 1.5, Y + H, '#ffe2b0', LAMP, -1);
  for (const s of [-L - 0.35, -9.2, 9.2, L + 0.35]) { const c = F.P(s, 2.1), y = gh(c[0], c[1]) - 0.3; g.cyl(c[0], y, c[1], 0.17, 0.15, Y + H - y, 10, col(PAL.oakD), PL, { noTop: true }); env.addCollider({ minX: c[0] - 0.17, maxX: c[0] + 0.17, minZ: c[1] - 0.17, maxZ: c[1] + 0.17, h: H, id: 'dealer:post', y0: y, y1: Y + H }); }
  // הגמלון מעל הכניסה: מסגרת עץ, קיר שמנת, והשלט הגדול לאורך הגג
  const gy = Y + H + 0.62, G0 = 4.4, GH = 3.1, tri = (o, dir, c, k) => { const a = p3(-G0 * k, o, gy), b = p3(G0 * k, o, gy), t = p3(0, o, gy + GH * k); if (dir > 0) g.triAuto(b, a, t, col(c), PL); else g.triAuto(a, b, t, col(c), PL); };
  tri(2.62, 1, PAL.oak, 1); tri(2.66, 1, '#f7efe0', 0.82); tri(-7, -1, PAL.oak, 1);
  for (const e of [-1, 1]) { const a = p3(e * (G0 + 0.5), 3.0, gy - 0.35), b = p3(0, 3.0, gy + GH + 0.02), c = p3(0, -7.2, gy + GH + 0.02), d = p3(e * (G0 + 0.5), -7.2, gy - 0.35); upQ(g, a, b, c, d, col('#2b4a63'), [K.LOUVER, 0, 3, 0], 1); upQ(g, a, b, c, d, col('#c48d55'), PL, -1); }
  { const c = F.P(0, 2.7); g.cyl(c[0], gy + 0.55, c[1], 0.02, 0.02, 0.01, 4, col(PAL.navy), PL); }
  if (board) { const c2 = board.cell(512, 387, (q, w, h) => { q.clearRect(0, 0, w, h); logo(q, 0, 0, w, h); }, 384); sign(c2, 2.7, 2.04, 0, 2.72, gy + 0.16, [0.12, 0.6]); for (const e of [-1, 1]) { sign(cell, 11.6, 1.93, e * 11, 1.9, gy + 0.32, [0.12, 0.85]); bump(F, e * 11 - 5.9, e * 11 + 5.9, 1.55, 1.86, gy + 0.22, gy + 2.35, PAL.deep, PL, { back: true }); for (const q of [-4, 0, 4]) box(e * 11 + q, 1.3, gy, 0.12, 0.5, 1.2, '#3a4148'); } }
  // החזית: עמודוני עץ, משקוף ומסד. הדלת באמצע (2×1.5 מ' נעים)
  const DW = 2.6; for (let s = -L; s <= L + 0.01; s += (L - DW) / 4) { if (s > -DW + 0.01 && s < DW - 0.01) { s = DW; } box(s, 0, Y, 0.14, 0.2, H, PAL.oakD); }
  for (const [a, b] of [[-L, -DW], [DW, L]]) { bump(F, a, b, -0.06, 0.1, Y, Y + 0.16, PAL.navy); bump(F, a, b, -0.05, 0.07, Y + 3.15, Y + 3.24, PAL.oakD); } bump(F, -DW, DW, -0.08, 0.14, Y + 2.7, Y + 2.92, PAL.navy);
  if (board) { const c3 = board.cell(512, 64, (q, w, h) => { q.fillStyle = PAL.navy; q.fillRect(0, 0, w, h); q.fillStyle = '#ffe2a6'; q.direction = 'rtl'; q.textAlign = 'center'; q.textBaseline = 'middle'; q.font = `800 ${h * 0.68}px ${FONT}`; q.fillText('ברוכים הבאים', w / 2, h * 0.52); }, 384); sign(c3, 2.6, 0.33, 0, 0.17, Y + 2.98, [0.5, 0.6]); }
  // הזכוכית — הרשת הנוספת היחידה: שקופה כמעט לגמרי
  { const P = [], N = [], I = [], q = F.P(0, 1), z = F.P(0, 0), nx = q[0] - z[0], nz = q[1] - z[1]; for (const [a, b, y0, y1] of [[-L, -DW, 0.16, H], [DW, L, 0.16, H], [-DW, DW, 2.92, H]]) { const i = P.length / 3; for (const [s, y] of [[a, y0], [b, y0], [b, y1], [a, y1]]) { P.push(...p3(s, 0.02, Y + y)); N.push(nx, 0, nz); } I.push(i, i + 1, i + 2, i, i + 2, i + 3); }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); geo.setIndex(I); geo.computeBoundingSphere();
    const m = new THREE.MeshStandardMaterial({ color: 0xbfd8e4, roughness: 0.06, metalness: 0.35, transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true }); m.name = 'dealer-glass'; const me = new THREE.Mesh(geo, m); me.name = 'dealer-glass'; me.castShadow = me.receiveShadow = false; me.userData.shadow = false; me.userData.tcShadowSet = true; me.renderOrder = 3; me.matrixAutoUpdate = false; group.add(me); }

  // ---------- הסדנה והמשרדים מימין, סככת המסירה משמאל ----------
  { const A = D.annex, s0 = -A.x1, s1 = -A.x0, o0 = -A.d1, o1 = -A.d0, y1 = Y + A.h; mass(F, s0, s1, o0, o1, low, y1, '#e4d9c6', PL, { cap: PAL.navy, out: 0.25, ch: 0.5 }); bump(F, s0, s1, o1, o1 + 0.06, Y, Y + 0.9, PAL.oak, PL, { noTop: true });
    pane(F, s0 + 0.7, s0 + 3.1, o1 + 0.07, Y + 1.1, Y + 2.9, '#7FA3BC', [K.CURTAIN, 9, 1.8, 20], 2); bump(F, s1 - 3.9, s1 - 0.6, o1, o1 + 0.1, Y, Y + 3.1, '#c9d2d8', [K.LOUVER, 0, 3, 0]); const R = [F.P(s0, o1), F.P(s1, o1), F.P(s1, o0), F.P(s0, o0)]; env.addCollider({ ...bounds(R), h: y1 - low, id: D.ids.annex, y0: low, y1, exact: true }, R); }
  { const B2 = D.bay, s0 = -B2.x1, s1 = -B2.x0, o0 = -B2.d1, o1 = -B2.d0, yb = Y + B2.h; mass(F, s0, s1, o0, o1 + 0.6, yb, yb + 0.45, PAL.oak, PL, { cap: PAL.navy, out: 0.14, ch: 0.4, bot: [PL, '#c48d55'], roof: '#c9bfae' }); pane(F, s0 - 0.14, s1 + 0.14, o1 + 0.78, yb + 0.16, yb + 0.26, PAL.amber, GLOW);
    for (const s of [s0 + 2.2, s1 - 2.2]) for (const o of [o1 - 2, o1 - 7]) flat(g, s - 0.7, s + 0.7, o - 0.2, o + 0.2, yb - 0.02, '#ffe2b0', LAMP, -1);
    for (const [s, o] of [[s0 + 0.2, o1 + 0.3], [s1 - 0.2, o1 + 0.3], [s1 - 0.2, o0 + 0.3], [s0 + 0.2, o0 + 0.3]]) { const c = F.P(s, o), y = gh(c[0], c[1]) - 0.3; g.cyl(c[0], y, c[1], 0.15, 0.15, yb - y, 10, col(PAL.oakD), PL, { noTop: true }); env.addCollider({ minX: c[0] - 0.15, maxX: c[0] + 0.15, minZ: c[1] - 0.15, maxZ: c[1] + 0.15, h: 4, id: 'dealer:post', y0: y, y1: yb }); }
    lay(gr, s0, s1, o0, o1 + 0.8, 0.1, '#cbb796', PAV); if (board) { const c = board.cell(768, 96, (q, w, h) => { q.fillStyle = PAL.navy; q.fillRect(0, 0, w, h); q.fillStyle = '#ffe2a6'; q.direction = 'rtl'; q.textAlign = 'center'; q.textBaseline = 'middle'; q.font = `800 ${h * 0.62}px ${FONT}`; q.fillText('מסירת רכב חדש — מזל טוב!', w / 2, h * 0.52); }, 512); sign(c, 6.4, 0.8, (s0 + s1) / 2, o1 + 0.84, yb - 0.72, [0.25, 0.8]); }
    if (env.spots) for (const [p, y] of [[F.P((s0 + s1) / 2, o1 - 4), 4.1], [F.P(0, 2), H - 0.1], [F.P(-11, 2), H - 0.1], [F.P(11, 2), H - 0.1]]) env.spots.push([p[0], p[1], 11, 0xffe2b0, 0.6, LAMP_SODIUM, y]); }

  // ---------- המגרש: האספלט עצמו ב-areas.js (kind 'dealer') ----------
  const o9 = -D.lot.d0, sA = -D.lot.x1, sB = -D.lot.x0, dh = D.drive.half, ds = -D.drive.x;
  lay(gr, -L - 0.4, L + 0.4, 2.4, -D.apron, 0.1, '#d8c9ad', PAV); lay(gr, -2.2, 2.2, 0, -D.apron, 0.115, '#c3a57a', PAV);
  flat(g, -L - 0.4, L + 0.4, 0, 2.4, Y - 0.005, '#dccfb6', PAV); face(-L - 0.4, 2.4, L + 0.4, 2.4, Y - 0.7, Y, '#b7a88c', PL); for (const e of [-1, 1]) { const s = e * (L + 0.4); if (e > 0) face(s, 2.4, s, 0, Y - 0.7, Y, '#b7a88c', PL); else face(s, 0, s, 2.4, Y - 0.7, Y, '#b7a88c', PL); }
  { const fr = (() => { const c = F.P(0, 0), r = F.P(1, 0), f = F.P(0, 1); return { cx: c[0], cz: c[1], r: [r[0] - c[0], r[1] - c[1]], f: [f[0] - c[0], f[1] - c[1]], p: (u, v) => F.P(u, v) }; })(); PADS.add({ fr, u0: -L - 0.4, v0: 0, u1: L + 0.4, v1: 2.4, nu: 1, nv: 1, lift: 0, y: Y }); PADS.add({ fr, u0: -L - 0.4, v0: 2.4, u1: L + 0.4, v1: -D.apron, nu: 14, nv: 2, lift: 0.1 }); }
  const line = (s0, o0, s1, o1, w = 0.1, c = '#f1ede2') => { const l = Math.hypot(s1 - s0, o1 - o0), a = (-(o1 - o0) / l) * w / 2, b = ((s1 - s0) / l) * w / 2, k = Math.max(1, Math.round(l / 3)); for (let i = 0; i < k; i++) { const t0 = i / k, t1 = (i + 1) / k, S = (t) => s0 + (s1 - s0) * t, O = (t) => o0 + (o1 - o0) * t; upQ(mk, on(S(t0) + a, O(t0) + b, 0.1), on(S(t1) + a, O(t1) + b, 0.1), on(S(t1) - a, O(t1) - b, 0.1), on(S(t0) - a, O(t0) - b, 0.1), col(c), PL, 1); } };
  // קווי המקומות: שורות הרכבים, וחניית הלקוחות בכחול
  const stalls = (list, w, c) => { for (const q of list) for (const e of [-1, 1]) if (e > 0 || q === list[0]) line(-(q.x + (e * w) / 2), -(q.d - 2.6), -(q.x + (e * w) / 2), -(q.d + 2.6), 0.1, c); };
  for (const r of LOT_ROWS) stalls(r, 3.15); stalls(GUEST, 3.4, '#5aa9e6');
  for (const q of GUEST) { line(-q.x - 0.35, -q.d + 0.8, -q.x - 0.35, -q.d - 0.8, 0.16, '#5aa9e6'); line(-q.x - 0.35, -q.d + 0.75, -q.x + 0.35, -q.d + 0.75, 0.16, '#5aa9e6'); line(-q.x + 0.35, -q.d + 0.75, -q.x + 0.35, -q.d, 0.16, '#5aa9e6'); line(-q.x + 0.35, -q.d, -q.x - 0.35, -q.d, 0.16, '#5aa9e6'); }
  for (const e of [-1, 1]) line(ds + e * dh, o9 - 0.3, ds + e * dh, -D.aisle + 0.6, 0.12, PAL.amber); line(ds, o9 - 0.5, ds, -D.aisle + 1, 0.1);
  // הכניסה לרכב חוצה את המדרכה
  { const o0 = o9 - 0.1, o1 = o9 + 3.3, m = 3; for (let i = 0; i < 4; i++) for (let j = 0; j < m; j++) { const a = ds - dh + (2 * dh * i) / 4, b = ds - dh + (2 * dh * (i + 1)) / 4, e = o0 + ((o1 - o0) * j) / m, f = o0 + ((o1 - o0) * (j + 1)) / m, k = 0.1 + CURB_H + 0.02; upQ(mk, on(a, e, k), on(b, e, k), on(b, f, k), on(a, f, k), col('#55585b'), PL, 1); } }
  // גדר חיה נמוכה סביב, עם פתח לכניסה; עציצים ליד הדלת
  const hedge = (s0, o0, s1, o1) => { const l = Math.hypot(s1 - s0, o1 - o0), k = Math.max(1, Math.round(l / 6)), ang = F.ang + Math.atan2(-(o1 - o0), s1 - s0); for (let i = 0; i < k; i++) { const s = s0 + ((s1 - s0) * (i + 0.5)) / k, o = o0 + ((o1 - o0) * (i + 0.5)) / k, p = F.P(s, o), y = gh(p[0], p[1]); g.box(p[0], y - 0.3, p[1], l / k + 0.02, 0.62, 0.46, ang, col('#d8cfbf'), PL); g.box(p[0], y + 0.16, p[1], l / k - 0.06, 0.5, 0.5, ang, col(i % 2 ? '#4a7a3f' : '#54863f'), PL, { topCol: col('#6a9c50') }); }
    const q = [[s0, o0], [s1, o1]].map(([s, o]) => F.P(s, o)), nx = -(q[1][1] - q[0][1]) / l * 0.3, nz = (q[1][0] - q[0][0]) / l * 0.3, R = [[q[0][0] + nx, q[0][1] + nz], [q[1][0] + nx, q[1][1] + nz], [q[1][0] - nx, q[1][1] - nz], [q[0][0] - nx, q[0][1] - nz]], y = gh(...q[0]); env.addCollider({ ...bounds(R), h: 0.7, id: 'dealer:hedge', y0: y - 1, y1: y + 0.75, exact: true }, R); };
  hedge(sA + 0.3, o9 - 0.35, ds - dh - 0.7, o9 - 0.35); hedge(ds + dh + 0.7, o9 - 0.35, sB - 0.3, o9 - 0.35); hedge(sA + 0.3, 3, sA + 0.3, o9 - 0.7); hedge(sB - 0.3, 3, sB - 0.3, o9 - 0.7);
  for (const s of [-3.7, 3.7]) { const p = F.P(s, 1.5); g.cyl(p[0], Y, p[1], 0.34, 0.44, 0.62, 12, col(PAL.navy), PL, { topCol: col('#4a3626') }); g.cyl(p[0], Y + 0.6, p[1], 0.44, 0.06, 1.35, 9, col('#4a7a3f'), PL); }
  // עמוד השלט ליד הכניסה מהשדרה, ושרשרת דגלונים בין עמודים נמוכים — כולם בתוך המגרש
  { const s = ds - dh - 1.5, o = o9 - 1.6, p = F.P(s, o), y = gh(p[0], p[1]); for (const e of [-0.9, 0.9]) { const q = F.P(s + e, o); g.box(q[0], y - 0.3, q[1], 0.18, 0.18, 3.6, F.ang, col(PAL.oakD), PL); } box(s, o, y + 3.2, 2.5, 0.3, 2.9, PAL.navy); if (board) { const c = board.cell(384, 432, pylonDraw(logo), 384); sign(c, 2.4, 2.7, s, o + 0.17, y + 3.3, [0.15, 0.8]); sign(c, 2.4, 2.7, s, o - 0.17, y + 3.3, [0.15, 0.8], true); } env.addCollider({ minX: p[0] - 1, maxX: p[0] + 1, minZ: p[1] - 0.6, maxZ: p[1] + 0.6, h: 3, id: 'dealer:pylon', y0: y - 0.3, y1: y + 6 }); }
  const mast = (s, o) => { const p = F.P(s, o), y = gh(p[0], p[1]); g.cyl(p[0], y - 0.3, p[1], 0.09, 0.06, 5.3, 8, col('#e9e4da'), PL); env.addCollider({ minX: p[0] - 0.12, maxX: p[0] + 0.12, minZ: p[1] - 0.12, maxZ: p[1] + 0.12, h: 5, id: 'dealer:mast', y0: y - 0.3, y1: y + 5 }); if (env.spots) env.spots.push([p[0], p[1], 13, 0xffe9c8, 0.55, LAMP_LED, 4.9]); box(s, o, y + 4.98, 0.5, 0.5, 0.1, '#fff2d6', LAMP, { bottom: true }); return [p[0], y + 4.85, p[1]]; };
  const FLAG = [PAL.amber, '#f6f1e7', '#2f7fd1', '#c8312b'], str = (a, b) => { const l = Math.hypot(b[0] - a[0], b[2] - a[2]), k = Math.round(l / 1.1), at = (t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - 0.9 * 4 * t * (1 - t) * Math.min(1, l / 18), a[2] + (b[2] - a[2]) * t]; for (let i = 0; i < k; i++) { const p = at(i / k), q = at((i + 1) / k), m = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2 - 0.42, (p[2] + q[2]) / 2]; g.beam(...p, ...q, 0.025, col('#d9d4c8'), PL); g.triAuto(p, q, m, col(FLAG[i % 4]), PL); g.triAuto(q, p, m, col(FLAG[i % 4]), PL); } };
  { const o = 22.3, A = [mast(-26.2, o), mast(-9.4, o), mast(ds - dh - 1.4, o)], B2 = [mast(ds + dh + 0.6, o), mast(26.8, o)]; str(A[0], A[1]); str(A[1], A[2]); str(B2[0], B2[1]); str(A[0], mast(-26.2, 12.8)); str(B2[1], mast(26.8, 12.8)); }

  // ---------- הרכבים ----------
  const cars = env0.showCars = env0.showCars || [], put = (x, d, yaw, type, hex, y, o) => { const p = toWorld(x, d); cars.push({ type, hex, x: p[0], z: p[1], y: y ?? gh(p[0], p[1]) + 0.1, h: headingOf(yaw), ...o }); };
  for (const q of LOT_CARS) { const p = toWorld(q.x, q.d); put(q.x, q.d, q.yaw, q.type, q.color, undefined, { lot: true });
    const R = [[-0.95, -2.35], [0.95, -2.35], [0.95, 2.35], [-0.95, 2.35]].map(([a, b]) => toWorld(q.x + a, q.d + b)), y = gh(p[0], p[1]); env.addCollider({ ...bounds(R), h: 1.5, id: 'dealer:car', y0: y - 0.3, y1: y + 1.45, exact: true }, R); }
  for (let n0 = 0; n0 < LINEUPS; n0++) for (const s of lineup(n0)) if (s.zone === 'window' || s.zone === 'hero') put(s.at[0], -s.at[1], s.at[2], s.type, s.color, Y + (s.zone === 'hero' ? 0.27 : 0.02), { day: n0 });
  return { Y };
}
function bounds(R) { const xs = R.map((p) => p[0]), zs = R.map((p) => p[1]); return { minX: Math.min(...xs), maxX: Math.max(...xs), minZ: Math.min(...zs), maxZ: Math.max(...zs) }; }
