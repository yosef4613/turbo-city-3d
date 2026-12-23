// מגדל הרקיע מבפנים (r3-skytower-in, בקשת הבעלים: "פנים של קומה ראשונה ומעלית לקומת התצפית שגם לה יהיה עיצוב פנים").
// נטען בייבוא דינמי רק בכניסה הראשונה (קבוצה משלו ב-vite.config.js — 'skytower-in').
// הפנים נבנים במקום האמיתי — בתוך המגדל, בגובה האמיתי — ובשכבה הרגילה של העיר: מעטפת המגדל חד־צדדית (פונה החוצה),
// כך שמבפנים רואים את העיר האמיתית מבעד לזכוכית (בקומת התצפית — 272 מ' מעל הקרקע, ברמות הפירוט הרחוקות של העיר).
//   הלובי (קומת הכניסה): תוכנית ה-Y של הבסיס, תקרה של 10.5 מ', דלפק כרטיסים ומודיעין, תערוכה על בניית המגדל (דגם
//   ולוחות), חנות מזכרות, ספסלים, ומבואת המעליות בליבה. אנשים: מבקרים (גברים, בחורים, ילדים), עובדים ומאבטח.
//   המעלית: F ליד הדלת → הדלתות נסגרות, מונה קומות וגובה (12 שנ', F — לדלג), צליל, והדלתות נפתחות למעלה.
//   קומת התצפית: זכוכית מהרצפה עד התקרה מסביב, 3 טלסקופים (F — מבט מוגדל), שלטי כיוון עם מרחקים למקומות אמיתיים,
//   מפת העיר, קפה קטן וספסלים.
// הבנייה (buildTower) — בצעדים ופעם אחת (core/interior_loader.js, הטוען ב-index.js): מתחילה כשמתקרבים לדלת, וביציאה הפנים נשאר
// בזיכרון. מה שמתאפס בכל כניסה — ב-enterTower.
// הכלים: ההולך והאנשים של הטרמינל (city/airport/terminal), מסך המעבר, ומצלמת הפנים המשותפת (רואים את יוסף מאחור).
import * as THREE from 'three';
import { Geo, col } from '../geo.js';
import { K } from '../materials.js';
import { offsetRing } from '../buildings.js';
import { FONT } from '../brands.js';
import { SKY, toWorld, yOutline, wingLengths, tierY, wingDir } from './layout.js';
import { createWalker } from '../airport/terminal/walker.js';
import { peopleSteps } from '../airport/terminal/people.js';
import { showOverlay } from '../../../core/interior_overlay.js';
import { walkDoor, arrive } from '../../../core/walkdoor.js';
import { createInteriorView } from '../../../shared/interior_cam.js';

export const TICKET = 45;            // מחיר הכרטיס לתצפית (₪)
export const DECK_TIER = 23;          // קומת התצפית — בתוך הנסיגה ה-23 (272 מ')
const LIFT_S = 12;                    // משך הנסיעה במעלית
const CORE_R = 3.6;                   // רדיוס הליבה (המעליות)
const POOL = { high: { staff: 4, guard: 1, pax: 12, kid: 4 }, low: { staff: 3, guard: 1, pax: 8, kid: 3 } };

const ringArea = (r) => { let s = 0; for (let i = 0; i < r.length; i++) { const a = r[i], b = r[(i + 1) % r.length]; s += a[0] * b[1] - b[0] * a[1]; } return s / 2; };
function inPoly(x, z, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i][0], zi = poly[i][1], xj = poly[j][0], zj = poly[j][1];
    if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi || 1e-9) + xi) inside = !inside;
  }
  return inside;
}

// ---------- התוכנית של קומה (מקומי: ראשית במרכז המגדל, צירים של העולם) ----------
function makeFloor(kind, G0) {
  const [cx, cz] = toWorld(SKY.T[0], SKY.T[1]);
  const Ls = wingLengths();
  const L = kind === 'deck' ? Ls[DECK_TIER] : Ls[0];
  const y = kind === 'deck' ? G0 + 0.05 + tierY(DECK_TIER) + 0.3 : G0 + 0.2;
  const H = kind === 'deck' ? 5.4 : 10.5;
  // מקומי מ-(dv, ds) יחסית למרכז המגדל
  const P = (dv, ds) => { const w = toWorld(SKY.T[0] + dv, SKY.T[1] + ds); return [w[0] - cx, w[1] - cz]; };
  let outline = yOutline(L).map((p) => { const w = toWorld(p[0], p[1]); return [w[0] - cx, w[1] - cz]; });
  if (ringArea(outline) < 0) outline = outline.reverse();
  const glass = offsetRing(outline, -0.25), walk = offsetRing(outline, -0.6);
  // כיוון כנף i (מקומי של העולם) ונקודה לאורכה
  const wing = (i, u, side = 0) => { const [dv, ds] = wingDir(i); return P(dv * u - ds * side, ds * u + dv * side); };
  const wingYaw = (i) => { const a = wing(i, 1), o = P(0, 0); return Math.atan2(a[0] - o[0], -(a[1] - o[1])); };
  // הליבה: משושה, פאה ישרה פונה דרומה (אל הכניסה)
  const sDir = P(0, 1); const sl = Math.hypot(sDir[0], sDir[1]); const sx = sDir[0] / sl, sz = sDir[1] / sl;
  const core = [];
  for (let k = 0; k < 6; k++) { const a = Math.atan2(sz, sx) + Math.PI / 6 + (k * Math.PI) / 3; core.push([Math.cos(a) * CORE_R, Math.sin(a) * CORE_R]); }
  const ap = CORE_R * Math.cos(Math.PI / 6);
  const liftDoor = [sx * ap, sz * ap], liftOut = [sx * (ap + 1.6), sz * (ap + 1.6)], cab = [sx * (ap - 1.4), sz * (ap - 1.4)];
  const yawSouth = Math.atan2(sx, -sz), yawNorth = yawSouth + Math.PI;
  return { kind, cx, cz, y, H, L, P, outline, glass, walk, wing, wingYaw, core, ap, liftDoor, liftOut, cab, sx, sz, yawSouth, yawNorth,
    exitSill: P(0, 7.0) };
}

// ---------- אטלס השלטים (קנבס אחד) ----------
// cell() רק מזמינה תא; הציור — ב-paintSteps, שלט בכל צעד, ואז ידוע גם הגובה הדרוש (וה-uv של כל תא)
function makeAtlas() {
  const W = 2048, c = document.createElement('canvas'); c.width = W; c.height = 4;
  const cells = [];
  let x = 0, y = 0, rowH = 0;
  const cell = (w, h, draw) => {
    if (x + w > W) { x = 0; y += rowH + 4; rowH = 0; }
    const r = { x, y, w, h, draw, u0: 0, v0: 0, u1: 0, v1: 0 };
    cells.push(r); x += w + 4; rowH = Math.max(rowH, h);
    return r;
  };
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  function* paintSteps() {
    const H = c.height = Math.ceil((y + rowH + 4) / 256) * 256;
    const g = c.getContext('2d', { willReadFrequently: true });
    for (const r of cells) {
      g.save(); g.translate(r.x, r.y); r.draw(g, r.w, r.h); g.restore();
      r.u0 = r.x / W; r.v0 = 1 - (r.y + r.h) / H; r.u1 = (r.x + r.w) / W; r.v1 = 1 - r.y / H;
      yield;
    }
  }
  return { cell, tex, paintSteps };
}
const T = (g, w, h, title, sub, bg = '#0d2233', fg = '#F3F7FA', acc = '#FFD98A') => {
  g.fillStyle = bg; g.fillRect(0, 0, w, h);
  g.strokeStyle = acc; g.lineWidth = 6; g.strokeRect(6, 6, w - 12, h - 12);
  g.direction = 'rtl'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = `900 ${Math.round(h * (sub ? 0.36 : 0.5))}px ${FONT}`; g.fillStyle = fg; g.fillText(title, w / 2, sub ? h * 0.36 : h / 2 + 2);
  if (sub) { g.font = `700 ${Math.round(h * 0.2)}px ${FONT}`; g.fillStyle = acc; g.fillText(sub, w / 2, h * 0.74); }
};

// ---------- בניית קומה ----------
function* buildFloor(F, world, atlas, quality) {
  const g = new Geo(16384), gl = new Geo(4096), lit = new Geo(4096);
  const signs = [];
  const segs = [], boxes = [], spots = [], actions = [];
  const box = (x, z, w, d, h, yaw, c, y0 = 0, opts = {}) => g.box(x, y0, z, w, d, h, -yaw, col(c), [K.PLAIN, 0, 3, 0], opts);
  const solid = (x, z, w, d, yaw, h = 1.2) => boxes.push({ x, z, hw: (Math.abs(Math.cos(yaw)) * w + Math.abs(Math.sin(yaw)) * d) / 2, hd: (Math.abs(Math.sin(yaw)) * w + Math.abs(Math.cos(yaw)) * d) / 2, top: h });
  const H = F.H, deck = F.kind === 'deck';
  // רצפה: אבן מלוטשת בשני גוונים (טבעות), ותקרה
  const floorA = col(deck ? '#2B3138' : '#E8E1D3'), floorB = col(deck ? '#3A424B' : '#CFC4AE'), ceil = col(deck ? '#1E2329' : '#F2EFE8');
  for (const [ring, c, yy] of [[F.glass, floorA, 0], [offsetRing(F.glass, -2.2), floorB, 0.012], [offsetRing(F.glass, -2.6), floorA, 0.02]]) {
    for (let i = 0; i < ring.length; i++) { const a = ring[i], b = ring[(i + 1) % ring.length]; g.tri([0, yy, 0], [b[0], yy, b[1]], [a[0], yy, a[1]], [0, 1, 0], c, [0, 0], [0, 0], [0, 0], [K.PLAIN, 0, 3, 0]); }
  }
  for (let i = 0; i < F.glass.length; i++) { const a = F.glass[i], b = F.glass[(i + 1) % F.glass.length]; g.tri([0, H, 0], [a[0], H, a[1]], [b[0], H, b[1]], [0, -1, 0], ceil, [0, 0], [0, 0], [0, 0], [K.PLAIN, 0, 3, 0]); }
  // תאורת תקרה: טבעת אור לאורך הזכוכית ופסים לאורך הכנפיים
  const lr = offsetRing(F.glass, -1.2);
  for (let i = 0; i < lr.length; i++) { const a = lr[i], b = lr[(i + 1) % lr.length]; lit.beam(a[0], H - 0.08, a[1], b[0], H - 0.08, b[1], 0.35, col(deck ? '#9FC7FF' : '#FFF1D6'), [K.PLAIN, 0, 3, 0]); }
  for (let i = 0; i < 3; i++) { const a = F.wing(i, CORE_R + 1), b = F.wing(i, F.L[i] - 4); lit.beam(a[0], H - 0.06, a[1], b[0], H - 0.06, b[1], 0.6, col('#FFF6E4'), [K.PLAIN, 0, 3, 0]); }
  yield;
  // זכוכית מהרצפה עד התקרה + עמודונים (כל 1.55 מ', כמו הסנפירים בחוץ) + אדן
  for (let i = 0; i < F.glass.length; i++) {
    const a = F.glass[i], b = F.glass[(i + 1) % F.glass.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    gl.quadAuto([a[0], 0, a[1]], [b[0], 0, b[1]], [b[0], H, b[1]], [a[0], H, a[1]], col('#BFD8E8'), [K.PLAIN, 0, 3, 0]);
    const n = Math.max(1, Math.round(L / 1.55));
    for (let k = 0; k < n; k++) { const t = k / n, x = a[0] + (b[0] - a[0]) * t, z = a[1] + (b[1] - a[1]) * t; g.box(x, 0, z, 0.09, 0.09, H, 0, col('#C9CED3'), [K.PLAIN, 0, 3, 0]); }
    g.beam(a[0], 0.15, a[1], b[0], 0.15, b[1], 0.3, col('#B9BEC3'), [K.PLAIN, 0, 3, 0]);
    if (!deck) g.beam(a[0], 4.6, a[1], b[0], 4.6, b[1], 0.12, col('#C9CED3'), [K.PLAIN, 0, 3, 0]);
  }
  yield;
  // הליבה (המעליות): קירות אבן כהה, פס אור, ודלת מעלית בפאה הדרומית
  const coreC = col(deck ? '#4A4036' : '#6B5B48');
  for (let k = 0; k < 6; k++) {
    const a = F.core[k], b = F.core[(k + 1) % 6];
    g.quadAuto([b[0], 0, b[1]], [a[0], 0, a[1]], [a[0], H, a[1]], [b[0], H, b[1]], coreC, [K.PLAIN, 0, 3, 0]);
    g.quadAuto([a[0], 0, a[1]], [b[0], 0, b[1]], [b[0], H, b[1]], [a[0], H, a[1]], col('#D9D2C3'), [K.PLAIN, 0, 3, 0]); // בתוך התא
    lit.beam(a[0] * 1.01, 3.2, a[1] * 1.01, b[0] * 1.01, 3.2, b[1] * 1.01, 0.1, col('#FFD98A'), [K.PLAIN, 0, 3, 0]);
  }
  const [dx, dz] = F.liftDoor, yawS = F.yawSouth;
  box(dx * 1.03, dz * 1.03, 2.8, 0.12, 3.0, yawS, '#C9B27A');              // משקוף זהוב
  const disp = atlas.cell(256, 96, (x2, w, h) => { x2.fillStyle = '#0a0f14'; x2.fillRect(0, 0, w, h); x2.font = `800 54px ${FONT}`; x2.fillStyle = '#FFB547'; x2.textAlign = 'center'; x2.textBaseline = 'middle'; x2.direction = 'ltr'; x2.fillText(deck ? '148 ▼' : 'G ▲', w / 2, h / 2 + 3); });
  signs.push({ r: disp, x: dx * 1.08, z: dz * 1.08, y: 3.35, w: 1.1, h: 0.42, yaw: yawS });
  actions.push({ id: 'lift', x: F.liftOut[0], z: F.liftOut[1], r: 2.2, text: deck ? 'מעלית — לרדת ללובי' : 'מעלית מהירה — לעלות לתצפית', sub: deck ? 'קומה 148 → G' : `כרטיס ₪${TICKET} · 12 שניות` });
  // ספסלים: לאורך הכנפיים, ליד הזכוכית
  const bench = (x, z, yaw) => {
    box(x, z, 2.2, 0.6, 0.45, yaw, '#8A6A4A'); solid(x, z, 2.2, 0.6, yaw, 0.45);
    spots.push({ kind: 'sit', x, z, yaw: yaw + Math.PI, tag: 'bench' });
  };
  for (let i = 0; i < 3; i++) {
    const L = F.L[i], u = Math.min(L - 6, deck ? L * 0.55 : 18);
    const [dv, ds] = wingDir(i);
    for (const side of [-1, 1]) { const p = F.wing(i, u, side * (SKY.W / 2 - 1.9)); bench(p[0], p[1], F.wingYaw(i) + Math.PI / 2 * side); }
    void dv; void ds;
  }
  yield;
  if (!deck) buildLobby(F, world, atlas, { g, gl, lit, signs, boxes, spots, actions, box, solid });
  else buildDeck(F, world, atlas, { g, gl, lit, signs, boxes, spots, actions, box, solid });
  yield;
  // מבקרים שעומדים ליד הזכוכית ומשוטטים
  for (let i = 0; i < 3; i++) {
    const L = F.L[i];
    const p = F.wing(i, L - (deck ? 4.2 : 6), 0); spots.push({ kind: 'stand', x: p[0], z: p[1], yaw: F.wingYaw(i) });
    const q = F.wing(i, Math.max(CORE_R + 3, L * 0.45), 1.6); spots.push({ kind: deck ? 'stand' : 'walk', x: q[0], z: q[1], yaw: F.wingYaw(i), sp: 0.9 });
    const k2 = F.wing(i, L - (deck ? 6 : 9), -2); spots.push({ kind: i === 0 ? 'kid' : 'stand', x: k2[0], z: k2[1], yaw: F.wingYaw(i) + 0.6 });
  }
  if (quality === 'low') spots.splice(10);
  // הגאומטריה
  const mainGeo = yield* g.buildSteps(); yield;
  const glassGeo = gl.build(), litGeo = lit.build(); yield;
  return { mainGeo, glassGeo, litGeo, signs, colliders: { segs, boxes }, spots, actions };
}

function buildLobby(F, world, atlas, o) {
  const { g, lit, signs, spots, actions, box, solid } = o;
  // דלפק הכרטיסים והמודיעין — בכנף הדרום־מזרחית, ליד הכניסה
  const dp = F.wing(2, 10.5, 0), dy = F.wingYaw(2);
  box(dp[0], dp[1], 5.2, 1.1, 1.1, dy + Math.PI / 2, '#3B2F25'); box(dp[0], dp[1], 5.4, 1.3, 0.08, dy + Math.PI / 2, '#E8E1D3', 1.1);
  lit.box(dp[0], 1.02, dp[1], 5.0, 1.12, 0.05, -(dy + Math.PI / 2), col('#FFD98A'), [K.PLAIN, 0, 3, 0]);
  solid(dp[0], dp[1], 5.4, 1.4, dy + Math.PI / 2, 1.2);
  const behind = F.wing(2, 11.9, 0);
  spots.push({ kind: 'worker', x: behind[0], z: behind[1], yaw: dy + Math.PI, role: 'staff' });
  const front = F.wing(2, 8.9, 0);
  actions.push({ id: 'desk', x: front[0], z: front[1], r: 2.4, text: 'דלפק כרטיסים ומודיעין', sub: `כרטיס לתצפית ₪${TICKET}` });
  signs.push({ r: atlas.cell(512, 128, (x2, w, h) => T(x2, w, h, 'כרטיסים · מודיעין', 'תצפית קומה 148')), x: behind[0], z: behind[1], y: 3.4, w: 3.2, h: 0.8, yaw: dy + Math.PI });
  // חנות המזכרות — בכנף הדרום־מערבית
  const sp = F.wing(1, 14, 0), sy = F.wingYaw(1);
  for (const side of [-1, 1]) {
    const p = F.wing(1, 16.5, side * 3.6); box(p[0], p[1], 4.5, 0.6, 2.2, sy, '#EDE6D8'); solid(p[0], p[1], 4.5, 0.7, sy, 2.2);
    for (let k = 0; k < 3; k++) { const c = ['#C8312B', '#1F5FD1', '#F5B700', '#2E9E6A'][(k + (side > 0 ? 1 : 0)) % 4]; const q = F.wing(1, 15 + k * 1.4, side * 3.25); box(q[0], q[1], 0.5, 0.25, 0.35, sy, c, 0.75 + k * 0.45); }
  }
  box(sp[0], sp[1], 3.0, 1.0, 1.0, sy + Math.PI / 2, '#F2EFE8'); solid(sp[0], sp[1], 3.0, 1.1, sy + Math.PI / 2, 1.0);
  const sw = F.wing(1, 15.2, 0); spots.push({ kind: 'worker', x: sw[0], z: sw[1], yaw: sy + Math.PI, role: 'staff' });
  const sf = F.wing(1, 12.6, 0);
  actions.push({ id: 'shop', x: sf[0], z: sf[1], r: 2.2, text: 'חנות המזכרות', sub: 'דגמים, גלויות, כובעים' });
  signs.push({ r: atlas.cell(512, 128, (x2, w, h) => T(x2, w, h, 'מזכרות', null, '#5A1A2E', '#FFF', '#FFD98A')), x: sw[0], z: sw[1], y: 3.2, w: 2.6, h: 0.65, yaw: sy + Math.PI });
  // התערוכה — בכנף הצפונית: דגם המגדל על במה עגולה ולוחות מידע
  const mp = F.wing(0, 15, 0), my = F.wingYaw(0);
  g.cyl(mp[0], 0, mp[1], 1.8, 1.8, 0.7, 20, col('#2F3540'), [K.PLAIN, 0, 3, 0], { topCol: col('#E8E1D3') });
  lit.cyl(mp[0], 0.66, mp[1], 1.82, 1.82, 0.06, 20, col('#9FC7FF'), [K.PLAIN, 0, 3, 0], { noTop: true });
  solid(mp[0], mp[1], 3.8, 3.8, 0, 0.7);
  // הדגם: שלושה גלילים לכנפיים בגבהים מדורגים + ליבה וצריח (1:100)
  const s = 0.01, ML = SKY.L0 * s * 3.2;
  for (let i = 0; i < 3; i++) for (let k = 0; k < 6; k++) {
    const [dv, ds] = wingDir(i); const r = ML * (1 - k / 7), hh = (SKY.Hb * s) * 1.0;
    const p = F.P(0, 0), q = F.P(dv * r * 0.5, ds * r * 0.5);
    g.cyl(mp[0] + (q[0] - p[0]), 0.7 + (hh * k) / 6, mp[1] + (q[1] - p[1]), 0.32 * (1 - k / 8), 0.3 * (1 - k / 8), hh / 6, 8, col('#A9C0D3'), [K.PLAIN, 0, 3, 0]);
  }
  g.cyl(mp[0], 0.7, mp[1], 0.45, 0.2, SKY.Hb * s + 0.6, 10, col('#B8CCDC'), [K.PLAIN, 0, 3, 0]);
  g.cyl(mp[0], 0.7 + SKY.Hb * s + 0.6, mp[1], 0.12, 0.01, 1.4, 6, col('#E8ECEF'), [K.PLAIN, 0, 3, 0]);
  const look = F.wing(0, 12.4, 0);
  actions.push({ id: 'model', x: look[0], z: look[1], r: 2.4, text: 'דגם המגדל', sub: '484 מטר · 27 נסיגות' });
  spots.push({ kind: 'kid', x: F.wing(0, 13, 1.8)[0], z: F.wing(0, 13, 1.8)[1], yaw: my + Math.PI + 0.4 }, { kind: 'stand', x: F.wing(0, 13, -2)[0], z: F.wing(0, 13, -2)[1], yaw: my + Math.PI - 0.5 });
  const facts = [['484 מטר', 'הגובה עם הצריח'], ['27 נסיגות', 'בספירלה כלפי מעלה'], ['3 כנפיים', 'סביב ליבה אחת'], ['12 שניות', 'במעלית לקומה 148']];
  facts.forEach(([a, b], k) => {
    const side = k % 2 ? 1 : -1, u = 11 + Math.floor(k / 2) * 6;
    const p = F.wing(0, u, side * (SKY.W / 2 - 1.3)), c0 = F.wing(0, u, 0);
    const fy = Math.atan2(c0[0] - p[0], -(c0[1] - p[1])); // הלוח פונה אל מרכז הכנף (אל המעבר)
    for (const k2 of [-0.8, 0.8]) g.box(p[0] + Math.cos(fy) * k2, 0, p[1] + Math.sin(fy) * k2, 0.08, 0.08, 0.9, 0, col('#2B2F33'), [K.PLAIN, 0, 3, 0]);
    signs.push({ r: atlas.cell(384, 448, (x2, w, h) => { x2.fillStyle = '#12293a'; x2.fillRect(0, 0, w, h); x2.strokeStyle = '#9EC9E8'; x2.lineWidth = 5; x2.strokeRect(6, 6, w - 12, h - 12); x2.direction = 'rtl'; x2.textAlign = 'center'; x2.textBaseline = 'middle'; x2.font = `900 64px ${FONT}`; x2.fillStyle = '#FFE6A6'; x2.fillText(a, w / 2, h * 0.38); x2.font = `700 34px ${FONT}`; x2.fillStyle = '#E8F1F6'; x2.fillText(b, w / 2, h * 0.62); }),
      x: p[0], z: p[1], y: 0.9, w: 1.8, h: 2.1, yaw: fy });
  });
  // מאבטח בכניסה, ושלט גדול מעל המעליות
  const gp = F.P(2.6, 5.4); spots.push({ kind: 'worker', x: gp[0], z: gp[1], yaw: F.yawNorth + 0.5, role: 'guard' });
  signs.push({ r: atlas.cell(768, 160, (x2, w, h) => T(x2, w, h, 'מגדל הרקיע', 'ברוכים הבאים')), x: F.liftDoor[0] * 1.04, z: F.liftDoor[1] * 1.04, y: 6.0, w: 5.2, h: 1.08, yaw: F.yawSouth });
}

function buildDeck(F, world, atlas, o) {
  const { g, lit, signs, spots, actions, box, solid } = o;
  // הטלסקופים — בקצה כל כנף, מול הזכוכית
  const [cx, cz] = [F.cx, F.cz];
  const poi = (id) => (world.poi || []).find((p) => p.id === id);
  for (let i = 0; i < 3; i++) {
    const L = F.L[i], d = SKY.W * SKY.nose, p = F.wing(i, L - d - 0.6, 0), yaw = F.wingYaw(i);
    g.cyl(p[0], 0, p[1], 0.12, 0.08, 1.1, 8, col('#2B2F33'), [K.PLAIN, 0, 3, 0]);
    g.box(p[0] + Math.sin(yaw) * 0.15, 1.1, p[1] - Math.cos(yaw) * 0.15, 0.22, 0.6, 0.22, -yaw, col('#C8A043'), [K.PLAIN, 0, 3, 0]);
    g.cyl(p[0], 0, p[1], 0.4, 0.4, 0.06, 10, col('#2B2F33'), [K.PLAIN, 0, 3, 0]);
    solid(p[0], p[1], 0.6, 0.6, 0, 1.2);
    const st = F.wing(i, L - d - 1.7, 0);
    actions.push({ id: 'scope' + i, x: st[0], z: st[1], r: 1.5, text: 'טלסקופ — מבט מוגדל', sub: 'חצים — לכוון · F — לסיים', yaw });
    // שלט כיוון: המקומות שבגזרה של הכנף, עם המרחק
    const list = [['port_gate', 'הנמל'], ['airport_terminal', 'שדה התעופה'], ['lighthouse', 'המגדלור'], ['mall', 'הקניון'], ['garage_turbo', 'המוסך של טורבו'], ['city_square', 'כיכר העיר'], ['hills_lookout', 'התצפית בגבעות'], ['twin_towers', 'מגדלי התאומים'], ['sail_hotel', 'מלון המפרש'], ['island_harbor', 'נמל הדייגים']];
    const home = (world.poi || []).find((q) => q.id === 'player_home');
    if (home) list.push(['player_home', 'הבית']);
    const mine = [];
    for (const [id, name] of list) {
      const q = id === 'player_home' ? home : poi(id); if (!q) continue;
      const a = Math.atan2(q.x - cx, -(q.z - cz));
      let da = Math.atan2(Math.sin(a - yaw), Math.cos(a - yaw));
      if (Math.abs(da) <= Math.PI / 3 + 1e-6) mine.push([name, Math.hypot(q.x - cx, q.z - cz), da]);
    }
    mine.sort((a, b) => a[2] - b[2]);
    const lines = mine.slice(0, 5);
    const sg = F.wing(i, L - d - 2.4, 0);
    const r = atlas.cell(512, 96 + lines.length * 64, (x2, w, h) => {
      x2.fillStyle = '#0d1b26'; x2.fillRect(0, 0, w, h); x2.fillStyle = '#C8A043'; x2.fillRect(0, 0, w, 10);
      x2.direction = 'rtl'; x2.textBaseline = 'middle';
      x2.font = `800 40px ${FONT}`; x2.fillStyle = '#FFD98A'; x2.textAlign = 'center'; x2.fillText('מה רואים מכאן', w / 2, 52);
      lines.forEach(([n, dist, da], k) => {
        const yy = 116 + k * 64;
        x2.textAlign = 'right'; x2.font = `700 36px ${FONT}`; x2.fillStyle = '#F3F7FA'; x2.fillText((da < -0.15 ? '◄ ' : da > 0.15 ? '► ' : '▲ ') + n, w - 24, yy);
        x2.textAlign = 'left'; x2.fillStyle = '#9EC9E8'; x2.direction = 'ltr'; x2.fillText(dist >= 1000 ? (dist / 1000).toFixed(1) + ' km' : Math.round(dist) + ' m', 24, yy); x2.direction = 'rtl';
      });
    });
    const hh = (96 + lines.length * 64) / 512 * 1.6;
    box(sg[0], sg[1], 0.08, 0.08, 1.35, yaw, '#2B2F33');
    signs.push({ r, x: sg[0] - Math.sin(yaw) * 0.05, z: sg[1] + Math.cos(yaw) * 0.05, y: 1.35, w: 1.6, h: hh, yaw: yaw + Math.PI });
    spots.push({ kind: 'stand', x: F.wing(i, L - d - 2.2, 1.6)[0], z: F.wing(i, L - d - 2.2, 1.6)[1], yaw });
  }
  // מפת העיר — על הפאה הצפונית של הליבה
  const ny = F.yawNorth, nx = -F.sx, nz = -F.sz, mp = [nx * (F.ap + 0.06), nz * (F.ap + 0.06)];
  const mapR = atlas.cell(512, 512, (x2, w, h) => {
    x2.fillStyle = '#0f2230'; x2.fillRect(0, 0, w, h);
    const k = (w - 40) / 4000;
    x2.strokeStyle = '#3b6f8f'; x2.lineWidth = 1.4;
    for (const e of (world.roads && world.roads.edges) || []) { x2.beginPath(); e.pts.forEach((p, j) => { const X = 20 + p[0] * k, Y = 20 + p[1] * k; if (j) x2.lineTo(X, Y); else x2.moveTo(X, Y); }); x2.stroke(); }
    x2.fillStyle = '#FFD98A'; x2.beginPath(); x2.arc(20 + cx * k, 20 + cz * k, 9, 0, 7); x2.fill();
    x2.direction = 'rtl'; x2.textAlign = 'center'; x2.font = `800 28px ${FONT}`; x2.fillStyle = '#F3F7FA'; x2.fillText('אתם כאן', 20 + cx * k, 20 + cz * k - 18);
  });
  signs.push({ r: mapR, x: mp[0], z: mp[1], y: 0.9, w: 2.6, h: 2.6, yaw: ny });
  actions.push({ id: 'map', x: nx * (F.ap + 1.5), z: nz * (F.ap + 1.5), r: 1.8, text: 'מפת העיר', sub: 'מה רואים מקומה 148' });
  // הקפה — דלפק קטן מול הפאה הצפון־מזרחית ושני שולחנות
  const ca = Math.atan2(nz, nx) + Math.PI / 3, cp = [Math.cos(ca) * (F.ap + 1.4), Math.sin(ca) * (F.ap + 1.4)], cy = Math.atan2(Math.cos(ca), -Math.sin(ca));
  box(cp[0], cp[1], 3.0, 0.9, 1.05, cy + Math.PI / 2, '#5A3E2B'); lit.box(cp[0], 1.0, cp[1], 2.8, 0.9, 0.05, -(cy + Math.PI / 2), col('#FFE2A8'), [K.PLAIN, 0, 3, 0]);
  solid(cp[0], cp[1], 3.0, 1.0, cy + Math.PI / 2, 1.1);
  spots.push({ kind: 'worker', x: Math.cos(ca) * (F.ap + 0.5), z: Math.sin(ca) * (F.ap + 0.5), yaw: cy, role: 'staff' });
  actions.push({ id: 'cafe', x: Math.cos(ca) * (F.ap + 2.6), z: Math.sin(ca) * (F.ap + 2.6), r: 1.8, text: 'קפה הרקיע', sub: 'קפה ומאפה' });
  signs.push({ r: atlas.cell(384, 96, (x2, w, h) => T(x2, w, h, 'קפה הרקיע', null, '#3B2A1E', '#FFF', '#FFD98A')), x: Math.cos(ca) * (F.ap + 0.07), z: Math.sin(ca) * (F.ap + 0.07), y: 2.3, w: 1.9, h: 0.48, yaw: cy });
  // שלט הקומה מעל המעלית
  signs.push({ r: atlas.cell(768, 160, (x2, w, h) => T(x2, w, h, 'קומת התצפית · 148', '272 מטר מעל הקרקע')), x: F.liftDoor[0] * 1.04, z: F.liftDoor[1] * 1.04, y: 3.9, w: 4.0, h: 0.83, yaw: F.yawSouth });
  // מעקה נמוך מול הזכוכית (לבטחון — וגם עוצר את ההולך)
  const rr = offsetRing(F.glass, -0.45);
  for (let i = 0; i < rr.length; i++) { const a = rr[i], b = rr[(i + 1) % rr.length]; g.beam(a[0], 1.0, a[1], b[0], 1.0, b[1], 0.07, col('#C8A043'), [K.PLAIN, 0, 3, 0]); }
}

function signsGeometry(list) {
  const P = [], N = [], U = [];
  for (const s of list) {
    const c = Math.cos(s.yaw), sn = Math.sin(s.yaw); // הפנים של השלט פונים לכיוון yaw (קדימה = (sin, ‎-cos))
    const fx = Math.sin(s.yaw), fz = -Math.cos(s.yaw), rx = Math.cos(s.yaw), rz = Math.sin(s.yaw);
    const hw = s.w / 2, x = s.x + fx * 0.02, z = s.z + fz * 0.02;
    // שמאל־ימין במבט מול השלט: ימין המתבונן = ‎-r
    const A = [x + rx * hw, s.y, z + rz * hw], B = [x - rx * hw, s.y, z - rz * hw], C = [x - rx * hw, s.y + s.h, z - rz * hw], D = [x + rx * hw, s.y + s.h, z + rz * hw];
    const r = s.r;
    for (const [p, uv] of [[A, [r.u0, r.v0]], [B, [r.u1, r.v0]], [C, [r.u1, r.v1]], [A, [r.u0, r.v0]], [C, [r.u1, r.v1]], [D, [r.u0, r.v1]]]) { P.push(...p); N.push(fx, 0, fz); U.push(...uv); }
    void c; void sn;
  }
  const gm = new THREE.BufferGeometry();
  gm.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  gm.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  gm.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
  return gm;
}

// ---------- הבקר: כניסה, הליכה, מעלית, טלסקופ, יציאה ----------
let MATS = null;
function materials() {
  if (MATS) return MATS;
  const uSelf = { value: 0.3 };
  const main = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.05 });
  main.onBeforeCompile = (sh) => {
    sh.uniforms.uSelf = uSelf;
    sh.fragmentShader = 'uniform float uSelf;\n' + sh.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n  totalEmissiveRadiance += vColor.rgb * uSelf;');
  };
  main.customProgramCacheKey = () => 'skytower-in-main';
  const glass = new THREE.MeshStandardMaterial({ color: 0xcfe6f2, transparent: true, opacity: 0.12, roughness: 0.05, metalness: 0.2, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true });
  const lit = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  const sign = new THREE.MeshBasicMaterial({ toneMapped: false, side: THREE.DoubleSide });
  MATS = { main, glass, lit, sign, uSelf };
  return MATS;
}

// הבנייה בצעדים (yield — נשימה, yield 0..1 — גם התקדמות): שתי הקומות, האטלס, דלתות המעלית והדמויות → V
export function* buildTower(S, { ctx, world, G0 }) {
  const R = ctx.api('render'), q = R.quality() === 'low' ? 'low' : 'high';
  const M = materials(), atlas = makeAtlas(), root = new THREE.Group(), floors = {};
  root.name = 'skytower-in';
  S.label('קומות');
  for (const kind of ['lobby', 'deck']) {
    const F = makeFloor(kind, G0);
    const B = yield* buildFloor(F, world, atlas, q);
    const group = new THREE.Group(); group.name = 'skytower-in-' + kind;
    group.position.set(F.cx, F.y, F.cz);
    const main = new THREE.Mesh(B.mainGeo, M.main), glass = new THREE.Mesh(B.glassGeo, M.glass), lit = new THREE.Mesh(B.litGeo, M.lit);
    glass.renderOrder = 4;
    group.add(main, glass, lit); root.add(group);
    F.signList = B.signs; F.group = group; F.B = B;
    // ההולך: בתוך הזכוכית, מחוץ לליבה (חוץ מהתא, כשנוסעים)
    const xs = F.walk.map((p) => p[0]), zs = F.walk.map((p) => p[1]);
    const bounds = { x0: Math.min(...xs) - 1, x1: Math.max(...xs) + 1, z0: Math.min(...zs) - 1, z1: Math.max(...zs) + 1 };
    F.walker = createWalker(B.colliders, [], (x, z) => !inPoly(x, z, F.walk) || inPoly(x, z, F.coreBlock || (F.coreBlock = offsetRing(F.core, 0.35))), bounds);
    floors[kind] = F;
    yield kind === 'lobby' ? 0.2 : 0.35;
  }
  S.label('שלטים');
  yield* atlas.paintSteps();
  M.sign.map = atlas.tex; M.sign.needsUpdate = true;
  yield 0.45;
  // דלתות המעלית: שתי הכנפיים — רשת אחת לכל קומה (קריאת ציור אחת); בכל שינוי — רק המיקומים של הקודקודים (setDoors)
  const doorMat = new THREE.MeshStandardMaterial({ color: 0xc9b27a, metalness: 0.7, roughness: 0.3 });
  const doorBox = new THREE.BoxGeometry(1.05, 2.7, 0.08).toNonIndexed();
  const pv = doorBox.attributes.position.array, pn = doorBox.attributes.normal.array, nvp = pv.length / 3;
  for (const F of Object.values(floors)) {
    const sm = new THREE.Mesh(signsGeometry(F.signList), M.sign); sm.renderOrder = 3; F.group.add(sm);
    const g2 = new THREE.BufferGeometry();
    g2.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pv.length * 2), 3));
    const nn = new Float32Array(pn.length * 2), c = Math.cos(-F.yawSouth), sn = Math.sin(-F.yawSouth);
    for (let k = 0; k < 2; k++) for (let i = 0; i < nvp; i++) { const x = pn[i * 3], z = pn[i * 3 + 2]; nn[(k * nvp + i) * 3] = x * c + z * sn; nn[(k * nvp + i) * 3 + 1] = pn[i * 3 + 1]; nn[(k * nvp + i) * 3 + 2] = -x * sn + z * c; }
    g2.setAttribute('normal', new THREE.BufferAttribute(nn, 3));
    g2.boundingSphere = new THREE.Sphere(new THREE.Vector3(F.liftDoor[0], 1.35, F.liftDoor[1]), 4);
    F.doorMesh = new THREE.Mesh(g2, doorMat); F.group.add(F.doorMesh);
    F.group.traverse((o) => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; o.userData.tcShadowSet = true; o.userData.shadow = false; o.frustumCulled = o === F.doorMesh; } });
    yield;
  }
  // הדמויות: אותן דמויות בשתי הקומות (עוברות עם השחקן — peopleFor); התצפית משתמשת במה שהלובי כבר הזמין
  S.label('דמויות');
  const opts = { quality: q, layer: 0, pool: POOL, workerRole: 'staff' };
  floors.lobby.people = yield* peopleSteps(S, floors.lobby.group, floors.lobby.B.spots, opts);
  floors.deck.people = yield* peopleSteps(S, floors.deck.group, floors.deck.B.spots.slice(0, 6), { ...opts, eager: 0 });
  yield 0.8;
  root.updateMatrixWorld(true);
  S.label('כרטיס');
  yield* S.warm(root, { layer: 0 });
  return { root, floors, atlas, M, doorMat, pv, enter: enterTower };
}
// שחרור מהזיכרון
export function dropTower(V) {
  for (const F of Object.values(V.floors)) {
    try { F.people.detach(); } catch { /* */ }
    F.group.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
  }
  V.atlas.tex.dispose(); V.doorMat.dispose();
}

// כניסה: V — מה ש-buildTower בנתה; t0 — מתי לחצו; onExit — אחרי היציאה
function enterTower({ ctx, V, start = 'lobby', t0, onExit }) {
  const api = (id) => { try { return ctx.api(id); } catch { return null; } };
  const call = (id, fn, ...a) => { const s = api(id); try { return s && typeof s[fn] === 'function' ? s[fn](...a) : undefined; } catch { return undefined; } };
  const toast = (text, icon = 'info', ms = 3600) => call('ui', 'toast', text, { icon, ms });
  const { root, floors, M, pv } = V, nvp = pv.length / 3;
  for (const F of Object.values(floors)) setDoors(F, 0);
  call('render', 'add', root);
  function setDoors(F, k) {
    F.open = k;
    const rx = Math.cos(F.yawSouth), rz = Math.sin(F.yawSouth), c = Math.cos(-F.yawSouth), sn = Math.sin(-F.yawSouth);
    const P = F.doorMesh.geometry.attributes.position, A = P.array;
    [-1, 1].forEach((side, kk) => {
      const off = side * (0.53 + k * 1.0), ox = F.liftDoor[0] * 1.01 + rx * off, oz = F.liftDoor[1] * 1.01 + rz * off;
      for (let i = 0; i < nvp; i++) { const x = pv[i * 3], y = pv[i * 3 + 1], z = pv[i * 3 + 2], o = (kk * nvp + i) * 3; A[o] = ox + x * c + z * sn; A[o + 1] = 1.35 + y; A[o + 2] = oz - x * sn + z * c; }
    });
    P.needsUpdate = true;
  }
  let floor = floors[start === 'deck' ? 'deck' : 'lobby'];
  let people = null;
  function peopleFor(F) {
    try { if (people) people.detach(); people = F.people; people.attach(); people.place(F.walker.st.x, F.walker.st.z); } catch (e) { ctx.warn('מגדל הרקיע: האנשים — ' + (e && e.message)); people = null; }
  }
  const cam = call('render', 'camera');
  const savedNear = cam ? cam.near : null;
  if (cam) { cam.near = 0.08; cam.updateProjectionMatrix(); }
  // המצלמה (רואים את יוסף מאחור): במרחב המקומי של הקומה הנוכחית
  const view = createInteriorView(ctx, {
    toWorld: (x, y, z, out) => out.set(floor.cx + x, floor.y + y, floor.cz + z),
    block: (x, z) => (S.mode === 'lift' ? !inPoly(x, z, offsetRing(floor.core, -0.3)) : (!inPoly(x, z, floor.glass) || inPoly(x, z, floor.core))),
    ceiling: () => floor.H - 0.2,
    layer: 0,
  });
  const S = { mode: 'walk', ticket: false, lift: null, scope: null, menu: null, hintKey: '', bought: 0 };
  function placeAt(F, where) {
    if (where === 'cab') F.walker.place(F.cab[0], F.cab[1], F.yawSouth);
    else if (where === 'liftOut') F.walker.place(F.liftOut[0], F.liftOut[1], F.yawSouth);
    else { const a = arrive(F.exitSill, [F.sx, F.sz], 'enter'); F.walker.place(a.x, a.z, F.yawNorth); }
  }
  placeAt(floor, start === 'deck' ? 'liftOut' : 'entry');
  if (start === 'deck') S.ticket = true;
  peopleFor(floor);
  const buildMs = Math.round(performance.now() - t0);
  setTimeout(() => toast(start === 'deck' ? 'קומת התצפית · F ליד טלסקופ — מבט מוגדל' : 'ברוכים הבאים למגדל הרקיע · F ליד הדלפק — כרטיס לתצפית, ליד המעלית — לעלות', 'info', 5200), 900);
  ctx.emit('skytower:entered', { floor: floor.kind, ms: buildMs });

  // ---------- פאנל המעלית (DOM) ----------
  let panel = null;
  function showPanel(text) {
    if (typeof document === 'undefined') return;
    if (!panel) {
      panel = document.createElement('div');
      panel.dataset.skytowerLift = '1';
      panel.style.cssText = 'position:fixed;top:12%;left:50%;transform:translateX(-50%);z-index:55;padding:14px 26px;border-radius:14px;background:rgba(8,14,20,.82);color:#FFB547;font:800 30px Rubik,Assistant,Arial,sans-serif;direction:rtl;text-align:center;box-shadow:0 6px 30px rgba(0,0,0,.5);pointer-events:none';
      document.body.appendChild(panel);
    }
    panel.innerHTML = text;
  }
  function hidePanel() { if (panel) { panel.remove(); panel = null; } }
  function hint(h) {
    const key = h ? (h.keys || []).join('|') + h.text + (h.sub || '') : '';
    if (key === S.hintKey) return;
    S.hintKey = key; call('ui', 'prompt', h || null);
  }

  // ---------- פעולות ----------
  function nearest() {
    const st = floor.walker.st; let best = null, bd = 1e9;
    for (const a of floor.B.actions) { const d = Math.hypot(st.x - a.x, st.z - a.z); if (d < a.r && d < bd) { bd = d; best = a; } }
    return best;
  }
  function openMenu(id, title, opts) {
    S.menu = { id: 'skytower:' + id + ':' + Math.random().toString(36).slice(2, 6), opts };
    call('ui', 'choice', S.menu.id, title, opts.map((o, i) => ({ id: i, label: o.label })).concat([{ id: -1, label: 'לסגור' }]));
  }
  const offChoice = ctx.on('ui:choice', (e) => {
    if (!S.menu || !e || e.id !== S.menu.id) return;
    const m = S.menu; S.menu = null;
    const o = m.opts[e.choice]; if (o) { try { o.run(); } catch (err) { ctx.warn('מגדל הרקיע: ' + (err && err.message)); } }
  });
  function buyTicket() {
    if (S.ticket) { toast('יש לך כבר כרטיס — המעלית מחכה', 'info'); return true; }
    const ok = call('economy', 'spend', TICKET, 'skytower:ticket');
    if (ok === false) { toast(`אין מספיק כסף — הכרטיס עולה ₪${TICKET}`, 'coin'); return false; }
    S.ticket = true; toast(`כרטיס לתצפית · ₪${TICKET} — המעלית בליבה`, 'coin'); ctx.emit('skytower:ticket', { price: TICKET });
    return true;
  }
  function act(a) {
    if (a.id === 'desk') { openMenu('desk', 'מגדל הרקיע — כרטיסים ומודיעין', [{ label: S.ticket ? 'כבר יש לך כרטיס לתצפית' : `כרטיס לתצפית, קומה 148 · ₪${TICKET}`, run: () => buyTicket() }, { label: 'מתי מופע המזרקות?', run: () => toast('כל כמה דקות, באגם שמול הכניסה — מהתצפית רואים אותו מלמעלה', 'info', 5000) }]); return; }
    if (a.id === 'shop') { openMenu('shop', 'חנות המזכרות', [['דגם קטן של המגדל', 39], ['גלויה מהתצפית', 5], ['כובע מגדל הרקיע', 29]].map(([n, p]) => ({ label: `${n} · ₪${p}`, run: () => { if (call('economy', 'spend', p, 'skytower:shop') === false) toast(`אין מספיק כסף — ₪${p}`, 'coin'); else { S.bought++; toast(`קנית ${n} · ₪${p}`, 'shop'); } } }))); return; }
    if (a.id === 'cafe') { openMenu('cafe', 'קפה הרקיע', [['קפה', 12], ['מאפה', 14], ['מיץ תפוזים', 11]].map(([n, p]) => ({ label: `${n} · ₪${p}`, run: () => { if (call('economy', 'spend', p, 'skytower:cafe') === false) toast(`אין מספיק כסף — ₪${p}`, 'coin'); else toast(`${n} — בתיאבון, עם נוף של כל העיר`, 'shop'); } }))); return; }
    if (a.id === 'model') { toast('המגדל: 484 מטר, 27 נסיגות בספירלה, שלוש כנפיים סביב ליבה אחת', 'info', 5000); return; }
    if (a.id === 'map') { toast('מקומה 148 רואים את כל טורבו סיטי — מהנמל ועד הגבעות', 'map', 5000); return; }
    if (a.id === 'lift') { if (floor.kind === 'lobby' && !S.ticket) { openMenu('lift', 'המעלית לתצפית', [{ label: `לקנות כרטיס · ₪${TICKET} ולעלות`, run: () => { if (buyTicket()) startLift(); } }]); return; } startLift(); return; }
    if (a.id.startsWith('scope')) { startScope(a); return; }
  }
  // ---------- המעלית ----------
  function startLift() {
    if (S.mode !== 'walk') return;
    const from = floor, to = floor.kind === 'lobby' ? floors.deck : floors.lobby;
    S.mode = 'lift'; hint(null);
    placeAt(from, 'cab');
    from.walker.st.yaw = from.yawSouth;
    S.lift = { from, to, t: -0.9, phase: 'close', ding: false };
    call('audio', 'play', 'click', { volume: 0.5 });
    ctx.emit('skytower:lift', { from: from.kind, to: to.kind });
  }
  function stepLift(dt, skip) {
    const L = S.lift;
    L.t += dt;
    if (L.phase === 'close') { setDoors(L.from, Math.max(0, 1 - (L.t + 0.9) / 0.9) * L.from.open); if (L.t >= 0) { setDoors(L.from, 0); L.phase = 'ride'; L.t = 0; } return; }
    if (L.phase === 'ride') {
      const up = L.to.kind === 'deck', k = Math.min(1, L.t / LIFT_S), e = k * k * (3 - 2 * k);
      const h = up ? e * (L.to.y - L.from.y) : (1 - e) * (L.from.y - L.to.y);
      const fl = Math.round((h / (floors.deck.y - floors.lobby.y)) * 148);
      showPanel(`מעלית מהירה ${up ? '▲' : '▼'}<br><span style="font-size:52px;color:#FFE6A6">${fl === 0 ? 'G' : fl}</span><br><span style="font-size:20px;color:#9EC9E8">${Math.round(h)} מ' מעל הקרקע · F — לדלג</span>`);
      if (skip || k >= 1) {
        hidePanel();
        floor.group.visible = true;
        floor = L.to;
        placeAt(floor, 'cab'); floor.walker.st.yaw = floor.yawSouth;
        setDoors(floor, 0);
        L.phase = 'open'; L.t = 0;
        call('audio', 'play', 'ding', { volume: 0.7 });
        peopleFor(floor);
      }
      return;
    }
    if (L.phase === 'open') {
      setDoors(floor, Math.min(1, L.t / 0.8));
      if (L.t >= 0.8) {
        placeAt(floor, 'liftOut');
        S.mode = 'walk'; S.lift = null;
        toast(floor.kind === 'deck' ? 'קומת התצפית · 272 מטר — F ליד טלסקופ' : 'הלובי — היציאה לכיכר מאחוריך', 'info', 4200);
        ctx.emit('skytower:arrived', { floor: floor.kind });
      }
    }
  }
  // ---------- הטלסקופ ----------
  function startScope(a) {
    S.mode = 'scope'; hint({ keys: ['←', '→', '↑', '↓'], text: 'טלסקופ — לכוון', sub: 'F — לסיים' });
    S.scope = { yaw0: a.yaw, yaw: a.yaw, pitch: -0.1, x: a.x, z: a.z };
    ctx.emit('skytower:scope', { on: true });
  }
  function stepScope(dt) {
    const sc = S.scope, I = ctx.input;
    sc.yaw += ((I.down('right') ? 1 : 0) - (I.down('left') ? 1 : 0)) * 0.6 * dt;
    sc.yaw = sc.yaw0 + Math.max(-1.0, Math.min(1.0, sc.yaw - sc.yaw0));
    sc.pitch = Math.max(-0.7, Math.min(0.15, sc.pitch + ((I.down('up') ? 1 : 0) - (I.down('down') ? 1 : 0)) * 0.4 * dt));
  }
  function frameScope() {
    const sc = S.scope, x = floor.cx + sc.x, z = floor.cz + sc.z, y = floor.y + 1.55;
    const cp = Math.cos(sc.pitch);
    call('render', 'setCameraOverride', { x, y, z, lx: x + Math.sin(sc.yaw) * cp * 10, ly: y + Math.sin(sc.pitch) * 10, lz: z - Math.cos(sc.yaw) * cp * 10, fov: 16 });
    call('player', 'puppet', { x, y: floor.y, z, heading: sc.yaw, speed: 0, run: 0, seat: 0, seatH: 0.46, climb: 0, layer: 0, visible: false });
  }
  // ---------- הדלת: יוצאים בהליכה (core/walkdoor.js), בפינה שבין שתי הכנפיים הדרומיות ----------
  const L0 = floors.lobby, door = walkDoor(ctx, { id: 'skytower-exit', at: L0.exitSill, out: [L0.sx, L0.sz], halfW: 1.3, side: 'exit', go: () => { exit({ smooth: true }); } });
  // ---------- צעד ופריים ----------
  function step(dt) {
    if (S.closed) return;
    const I = ctx.input;
    view.step();
    if (S.mode === 'lift') { const skip = I.pressed('action'); if (skip) I.consume('action'); stepLift(dt, skip && S.lift.phase === 'ride'); return; }
    if (S.mode === 'scope') { if (I.pressed('action') || I.pressed('use')) { I.consume('action'); I.consume('use'); S.mode = 'walk'; S.scope = null; hint(null); ctx.emit('skytower:scope', { on: false }); return; } stepScope(dt); return; }
    const W = floor.walker;
    const fwd = (I.down('up') ? 1 : 0) - (I.down('down') ? 1 : 0), turn = (I.down('right') ? 1 : 0) - (I.down('left') ? 1 : 0);
    W.step(fwd, 0, I.down('boost') ? 1 : 0, turn * 2.2 * dt, dt);
    door.step(dt, floor === L0 ? W.st : null);
    if (S.closed) return;
    if (people) people.update(dt, W.st.x, W.st.z, Math.sin(W.st.yaw), -Math.cos(W.st.yaw));
    if (S.menu) { hint(null); return; }
    const a = nearest();
    if (a) {
      hint({ keys: ['F'], text: a.text, sub: a.sub || '' });
      if (I.pressed('action')) { I.consume('action'); act(a); }
    } else hint(null);
  }
  let lastT = performance.now();
  function frame(night) {
    if (S.closed) return;
    const now = performance.now(), dt = Math.min(0.1, (now - lastT) / 1000); lastT = now;
    M.uSelf.value = 0.22 + 0.4 * (night || 0);
    for (const F of Object.values(floors)) F.group.visible = F === floor || !!(S.lift && S.lift.phase !== 'open' && F === S.lift.from);
    if (S.mode === 'scope') { frameScope(); return; }
    const m = ctx.input.mouse ? ctx.input.mouse() : null, W = floor.walker;
    if (m && (m.dx || m.dy)) W.look(m.dx * 0.0025, -m.dy * 0.0022);
    const st = W.st;
    view.frame({ x: st.x, z: st.z, y: 0, eyeY: st.eyeY, yaw: st.yaw, pitch: st.pitch, speed: st.speed, run: ctx.input.down('boost') && st.speed > 0.1 ? 1 : 0, seated: st.seated }, dt);
    if (people) people.frame();
  }
  // smooth — הדלת: קודם המסך נסגר ורק אז מחליפים מקום; בלי — מיד (קפיצה במפה, משימה)
  let leaving = null;
  function exit({ smooth = false } = {}) {
    if (leaving && !smooth) { swapOut(leaving); return true; }
    if (S.closed) return false;
    S.closed = true;
    hint(null); hidePanel();
    if (S.menu) { call('ui', 'closeChoice', S.menu.id); S.menu = null; }
    const ov2 = showOverlay('מגדל הרקיע', 'יוצאים לכיכר…', 0, { quick: !ctx.sync, engine: ctx.engine, row: ['להתראות'], icon: '🏙', bg: 'radial-gradient(ellipse at 50% 40%,#1d4a6e 0%,#0c2539 55%,#06131f 100%)' });
    if (smooth && !ctx.sync) { leaving = ov2; ov2.shown.then(() => { if (leaving === ov2) swapOut(ov2); }); return true; }
    swapOut(ov2);
    return true;
  }
  function swapOut(ov2) {
    leaving = null;
    try { view.release(); } catch { /* */ }
    call('render', 'setCameraOverride', null);
    if (cam && savedNear != null) { cam.near = savedNear; cam.updateProjectionMatrix(); }
    try { if (people) people.detach(); } catch { /* */ }
    call('render', 'remove', root); // הפנים נשאר בזיכרון לכניסה הבאה (dropTower משחרר)
    try { offChoice && offChoice(); } catch { /* */ }
    ov2.close(450);
    ctx.emit('skytower:exited', {});
    if (onExit) onExit();
  }
  return {
    step, frame, exit,
    floor: () => floor.kind,
    doorAmount: () => door.amount,
    exitSill: () => ({ at: L0.exitSill.slice(), out: [L0.sx, L0.sz] }),
    mode: () => S.mode,
    ticket: () => S.ticket,
    pos: () => ({ x: floor.walker.st.x, z: floor.walker.st.z, yaw: floor.walker.st.yaw, floor: floor.kind, y: floor.y }),
    actions: () => floor.B.actions.map((a) => ({ id: a.id, x: a.x, z: a.z, r: a.r, text: a.text })),
    nearAction: () => { const a = nearest(); return a ? a.id : null; },
    walkTo(x, z, yaw) { floor.walker.place(x, z, Number.isFinite(yaw) ? yaw : floor.walker.st.yaw); return true; },
    goAction(id) { const a = floor.B.actions.find((q) => q.id === id); if (!a) return false; floor.walker.place(a.x, a.z, Number.isFinite(a.yaw) ? a.yaw : floor.walker.st.yaw); return true; },
    act(id) { const a = floor.B.actions.find((q) => q.id === id); if (!a) return false; act(a); return true; },
    buyTicket, startLift,
    lift: () => (S.lift ? { phase: S.lift.phase, t: +S.lift.t.toFixed(2), to: S.lift.to.kind } : null),
    scope: () => (S.scope ? { yaw: S.scope.yaw, pitch: S.scope.pitch } : null),
    people: () => (people ? people.count() : null),
    view: () => view.debug(),
    stats: () => ({ floor: floor.kind, buildMs, tris: Object.values(floors).reduce((n, F) => n + (F.B.mainGeo.attributes.position.count + F.B.glassGeo.attributes.position.count + F.B.litGeo.attributes.position.count) / 3, 0) | 0, signs: Object.values(floors).reduce((n, F) => n + F.signList.length, 0) }),
  };
}
