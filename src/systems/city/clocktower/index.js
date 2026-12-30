// מגדל השעון בכיכר העיר (r4-fortress). מגדל אבן מרובע: בסיס, גוף, מרפסת מתחת ללוחות השעון, קומת פעמונים עם קשתות וגג נחושת.
// החוץ נכנס לשכבת הקירות של אריח העיר (0 קריאות ציור, רמות הפירוט של העיר), והלוחות — תא אחד באטלס השלטים. קריאה אחת משלנו:
// המחוגים והפעמון (anim.js), רק עד RANGE. הפנים (inside.js: המדרגות והמנגנון) — קובץ נפרד שנטען ונבנה כשמתקרבים.
// השעה — שעון המשחק (ctx.clock). בשעה עגולה: צלצול קצר ורך, רק למי שנמצא בסביבה.
import * as THREE from 'three';
import { Geo, col } from '../geo.js';
import { K } from '../materials.js';
import { FONT } from '../brands.js';
import { Mesher, OUT } from '../mesher.js';
import { AnimMesh } from './anim.js';
import { TOWER as T, towerFrame, towerFloorY, towerVolume, towerW } from '../../../shared/clocktower.js';
import { addVolume, removeVolume } from '../../../shared/volumes.js';

const SEE = 24, RANGE = 520, NEAR = 85, FARR = 150, HEAR = 190;
const C = {
  stone: col('#EED2A0'), stoneL: col('#F6E2B8'), stoneD: col('#D2B382'), trim: col('#FBEFD2'), dark: col('#2B2620'), copper: col('#5E9C88'), copperD: col('#47806F'),
  gold: col('#D9A93A'), iron: col('#2A3134'), glow: col('#FFD592'), hand: col('#182230'), bell: col('#B98A3E'), wood: col('#6B4527'),
};

function buildOutside(g, Y) {
  const m = new Mesher(towerFrame, g), H = T.H;
  m.set({ mode: OUT, kind: K.MASON, pat: 0 });
  const y = (h) => Y + h;
  const ex = Math.exp;
  // תאורת לילה: זרקורים ברצפת הכיכר ועל המרפסת, אור חם מתוך קומת הפעמונים
  const lowL = (a, yy, b) => 0.95 * ex(-Math.max(0, yy - y(0.5)) / 9) + 0.05, midL = (a, yy) => 0.85 * ex(-Math.max(0, yy - y(T.mech + 0.6)) / 4.5) + 0.1;
  const under = (top, d) => (a, yy) => 1 - 0.42 * ex(-Math.max(0, top - yy) / d); // הצל שמתחת לכרכוב
  const sides = [['a', -1], ['b', -1], ['b', 1], ['a', 1]];
  // קיר בצד (ציר הנורמל, כיוון) במרחק d, לרוחב s0..s1
  const side = ([ax, dir], d, s0, s1, y0, y1, c, o = {}) => (ax === 'a' ? m.wall(dir * d, s0, dir * d, s1, y0, y1, c, { ...o, out: [dir, 0, 0] }) : m.wall(s0, dir * d, s1, dir * d, y0, y1, c, { ...o, out: [0, 0, dir] }));
  const blk = ([ax, dir], d0, d1, s0, s1, y0, y1, c, o) => (ax === 'a' ? m.box(Math.min(dir * d0, dir * d1), y0, s0, Math.max(dir * d0, dir * d1), y1, s1, c, o) : m.box(s0, y0, Math.min(dir * d0, dir * d1), s1, y1, Math.max(dir * d0, dir * d1), c, o));
  // הרחבה המוגבהת
  const P = T.plinth;
  // ראש כטבעת סביב חלל המגדל (לא "רצפה" באמצע הפיר)
  const ringTop = (d, i, yy, c, o) => { m.top(-d, -d, d, -i, yy, c, o); m.top(-d, i, d, d, yy, c, o); m.top(-d, -i, -i, i, yy, c, o); m.top(i, -i, d, i, yy, c, o); };
  m.box(-P, Y - 0.6, -P, P, Y, P, C.stoneL, { pat: 1, light: 0.5, skip: 'Y' }); ringTop(P, T.IN + 0.08, Y, C.stoneL, { pat: 2, light: 0.5 });
  const ringBottom = (d, yy, c, o) => { const i = H - 0.1; m.bottom(-d, -d, d, -i, yy, c, o); m.bottom(-d, i, d, d, yy, c, o); m.bottom(-d, -i, -i, i, yy, c, o); m.bottom(i, -i, d, i, yy, c, o); };
  // הבסיס: אבן גדולה, משופע מעט; פתח הכניסה בצד המזרחי
  const B0 = H + 0.42, B1 = H + 0.22, by = 5;
  for (const s of sides) {
    const o = { light: lowL, tess: 2.6 };
    if (s[0] === 'a' && s[1] === 1) m.arch('a' === s[0] ? 'b' : 'a', B0 - 0.06, -B0, B0, Y, y(by), 0, T.door.w, y(T.door.h - T.door.w / 2), 1, C.stone, { ...o, depth: B0 - 0.06 - T.IN, jamb: C.stoneD, tess: 0, light: 0.75 });
    else if (s[0] === 'a') m.quad([s[1] * B0, Y, -B0], [s[1] * B0, Y, B0], [s[1] * B1, y(by), B1], [s[1] * B1, y(by), -B1], C.stone, { ...o, out: [s[1], 0.05, 0] });
    else m.quad([-B0, Y, s[1] * B0], [B0, Y, s[1] * B0], [B1, y(by), s[1] * B1], [-B1, y(by), s[1] * B1], C.stone, { ...o, out: [0, 0.05, s[1]] });
  }
  const band = (d, y0, h, c = C.trim, o = {}) => { const q = { pat: 0, light: 0.3, ...o }; m.box(-d, y0, -d, d, y0 + h, d, c, { ...q, skip: 'Y' }); ringTop(d, H - 0.1, y0 + h, c, q); ringBottom(d, y0, c, q); };
  band(H + 0.5, y(by), 0.4, C.trim, { light: 0.6 });
  // אבן ראשה וקשת מודגשת סביב הדלת
  for (let i = 0; i < 9; i++) { const t = (Math.PI * (i + 0.5)) / 9, r = T.door.w / 2 + 0.24, cy = y(T.door.h - T.door.w / 2); m.box(B0 - 0.1, cy + Math.sin(t) * r - 0.16, Math.cos(t) * r - 0.16, B0 + 0.1, cy + Math.sin(t) * r + 0.18, Math.cos(t) * r + 0.16, C.trim, { kind: K.FINE, light: 0.8 }); }
  // הגוף: קירות, אבני פינה, חלונות קשת צרים
  const s0 = y(by + 0.4), s1 = y(T.mech - 1.5);
  const winH = [8.2, 13.2, 18.2];
  for (const s of sides) {
    const sh = under(s1, 1.6);
    let yy = s0;
    for (const w of winH) {
      m.arch(s[0] === 'a' ? 'b' : 'a', s[1] * H, -H, H, yy, y(w + 2.6), 0, 0.72, y(w + 1.2), s[1], C.stone, { light: 0.62 * ex(-(w - 5) / 9), shade: sh, depth: 0.45, sill: y(w), seg: 6, jamb: C.stoneD, sillTop: true });
      // הזכוכית: כהה ביום, חמה בלילה
      side(s, H - 0.44, -0.4, 0.4, y(w - 0.1), y(w + 1.7), C.glow, { kind: K.LAMP, pat: 0, light: 0 });
      side(s, H - 0.40, -0.03, 0.03, y(w), y(w + 1.55), C.dark, { kind: K.FINE, light: 0 });
      blk(s, H - 0.05, H + 0.16, -0.6, 0.6, y(w - 0.22), y(w), C.trim, { kind: K.FINE, light: 0.25 });
      yy = y(w + 2.6);
    }
    side(s, H, -H, H, yy, s1, C.stone, { light: 0.16, shade: sh, tess: 1.7 });
  }
  for (const sa of [-1, 1]) for (const sb of [-1, 1]) { // פילסטרים בפינות
    const q = H + 0.16, r = H - 0.85, a0 = Math.min(sa * r, sa * q), a1 = Math.max(sa * r, sa * q), b0 = Math.min(sb * r, sb * q), b1 = Math.max(sb * r, sb * q);
    m.box(a0, s0, b0, a1, s1, b1, C.stoneL, { light: lowL, tess: 3, skip: 'Y' });
    m.box(a0, y(T.mech), b0, a1, y(T.roomTop), b1, C.stoneL, { light: midL, tess: 3, skip: 'Y' });
  }
  band(H + 0.28, y(11.9), 0.32, C.trim, { light: 0.35 });
  // המרפסת: זיזים, רצפה ומעקה עמודונים
  band(H + 0.3, s1, 0.35);
  const M = y(T.mech), B = T.bal;
  for (const s of sides) for (let i = 0; i < 7; i++) { const c = -H + 0.3 + (i * (2 * H - 0.6)) / 6; blk(s, H, B - 0.35, c - 0.2, c + 0.2, s1 + 0.6, M - 0.28, C.trim, { kind: K.FINE, light: 0.2, skip: 'Y', shade: 0 }); blk(s, H, H + 0.8, c - 0.2, c + 0.2, s1 + 0.1, s1 + 0.6, C.trim, { kind: K.FINE, light: 0.2, skip: 'Y' }); }
  for (const s of sides) { // הטבעת (לא מכסה את חדר המנגנון)
    const [ax, d] = s, w = ax === 'a' ? B : H;
    const q = ax === 'a' ? [Math.min(d * H, d * B), -B, Math.max(d * H, d * B), B] : [-w, Math.min(d * H, d * B), w, Math.max(d * H, d * B)];
    m.top(q[0], q[1], q[2], q[3], M, C.stoneL, { pat: 2, light: 0.7 }); m.bottom(q[0], q[1], q[2], q[3], M - 0.28, C.stoneD, { kind: K.FINE, light: 0.12 });
    side(s, B, -B, B, M - 0.28, M, C.trim, { kind: K.FINE, light: 0.3 });
    blk(s, B - 0.24, B, -B, B, M + 0.92, M + 1.08, C.trim, { kind: K.FINE, light: 0.45, skip: '' });
    for (let i = 0; i <= 22; i++) { const c = -B + 0.12 + (i * (2 * B - 0.24)) / 22; blk(s, B - 0.2, B - 0.05, c - 0.075, c + 0.075, M, M + 0.92, C.stoneL, { kind: K.FINE, light: 0.45, skip: 'Y' }); }
  }
  for (const sa of [-1, 1]) for (const sb of [-1, 1]) { const a = sa * (B - 0.15), b = sb * (B - 0.15); m.box(a - 0.22, M, b - 0.22, a + 0.22, M + 1.3, b + 0.22, C.trim, { kind: K.FINE, light: 0.5 }); m.cyl(a, M + 1.3, b, 0.2, 0.02, 0.5, 6, C.trim, { kind: K.FINE, light: 0.4 }); }
  // קומת השעון
  const R1 = y(T.roomTop), shc = under(R1, 1.2);
  for (const s of sides) {
    if (s[0] === 'a' && s[1] === 1) m.arch('b', H, -H, H, M, R1, 0, T.exitDoor.w, y(T.mech + T.exitDoor.h - T.exitDoor.w / 2), 1, C.stone, { light: 0.45, shade: shc, depth: H - T.IN, jamb: C.stoneD, seg: 8 });
    else side(s, H, -H, H, M, R1, C.stone, { light: midL, shade: shc, tess: 1.8 });
    // מסגרת הלוח: טבעת אבן מודגשת ושתים־עשרה אבני שעה
    const N = 28, cy = y(T.dial), r0 = T.dialR - 0.05, r1 = T.dialR + 0.4, d = H + 0.22;
    const pt = (r, t, k) => (s[0] === 'a' ? [s[1] * k, cy + Math.cos(t) * r, Math.sin(t) * r] : [Math.sin(t) * r, cy + Math.cos(t) * r, s[1] * k]);
    const out = s[0] === 'a' ? [s[1], 0, 0] : [0, 0, s[1]];
    for (let i = 0; i < N; i++) {
      const t0 = (i / N) * Math.PI * 2, t1 = ((i + 1) / N) * Math.PI * 2, tm = (t0 + t1) / 2, rd = s[0] === 'a' ? [0, Math.cos(tm), Math.sin(tm)] : [Math.sin(tm), Math.cos(tm), 0];
      m.quad(pt(r0, t0, d), pt(r0, t1, d), pt(r1, t1, d), pt(r1, t0, d), C.trim, { kind: K.FINE, light: 0.55, out });
      m.quad(pt(r1, t0, d), pt(r1, t1, d), pt(r1, t1, H), pt(r1, t0, H), C.trim, { kind: K.FINE, light: 0.35, out: rd });
      m.quad(pt(r0, t0, d), pt(r0, t1, d), pt(r0, t1, H), pt(r0, t0, H), C.stoneD, { kind: K.FINE, light: 0.6, out: rd.map((q) => -q) });
    }
  }
  // כרכוב, קומת הפעמונים
  band(H + 0.45, R1, 0.3); band(H + 0.75, R1 + 0.3, 0.3, C.trim, { light: 0.25 });
  const b0 = R1 + 0.6, b1 = y(T.bells);
  m.top(-H, -H, H, H, b0, C.stoneD, { pat: 2, light: 1.1 });
  for (const s of sides) {
    const ax = s[0] === 'a' ? 'b' : 'a', o = { sill: b0 + 1.05, depth: 0.9, jamb: C.stoneL, light: 0.75, shade: under(b1, 1.4), seg: 12, sillTop: true };
    m.arch(ax, s[1] * H, -H, H, b0, b1, 0, 4.9, b0 + 3.1, s[1], C.stone, o);
    m.arch(ax, s[1] * (H - 0.9), -H + 0.9, H - 0.9, b0, b1, 0, 4.9, b0 + 3.1, -s[1], C.stone, { sill: b0 + 1.05, light: 1.0, seg: 12 });
  }
  m.bottom(-H, -H, H, H, b1, C.wood, { kind: K.FINE, light: 0.9 });
  m.box(-H, b1 - 0.75, -0.12, H, b1 - 0.45, 0.12, C.wood, { kind: K.FINE, light: 0.8, skip: '+y' }); // קורת הפעמון
  band(H + 0.45, b1, 0.3, C.trim, { light: 0.3 }); band(H + 0.8, b1 + 0.3, 0.32, C.trim, { light: 0.2 });
  // גג נחושת: פעמוני מעט, צלעות, כדור ושבשבת
  const prof = [[H + 0.85, b1 + 0.62], [H - 0.5, b1 + 1.8], [2.5, b1 + 4.1], [0.28, y(T.roof)]];
  for (let i = 0; i + 1 < prof.length; i++) for (const s of sides) {
    const [r0, ya] = prof[i], [r1, yb] = prof[i + 1], d = s[1], N = 5;
    for (let k = 0; k < N; k++) { // רצועות פח
      const u0 = -1 + (2 * k) / N, u1 = -1 + (2 * (k + 1)) / N, c = k % 2 ? C.copper : C.copperD;
      if (s[0] === 'a') m.quad([d * r0, ya, u0 * r0], [d * r0, ya, u1 * r0], [d * r1, yb, u1 * r1], [d * r1, yb, u0 * r1], c, { kind: K.FINE, pat: 0, light: 0.12, out: [d, 0.6, 0] });
      else m.quad([u0 * r0, ya, d * r0], [u1 * r0, ya, d * r0], [u1 * r1, yb, d * r1], [u0 * r1, yb, d * r1], c, { kind: K.FINE, pat: 0, light: 0.12, out: [0, 0.6, d] });
    }
  }
  const tp = y(T.roof);
  m.cyl(0, tp - 0.3, 0, 0.34, 0.34, 0.25, 8, C.gold, { kind: K.FINE, pat: 1, light: 0.5, cap: true });
  m.cyl(0, tp, 0, 0.06, 0.04, 2.6, 6, C.gold, { kind: K.FINE, pat: 1, light: 0.4 });
  for (const [h0, r0, h1, r1] of [[0.2, 0.05, 0.45, 0.3], [0.45, 0.3, 0.7, 0.3], [0.7, 0.3, 0.95, 0.05]]) m.cyl(0, tp + h0, 0, r0, r1, h1 - h0, 8, C.gold, { kind: K.FINE, pat: 1, light: 0.5 });
  m.cyl(0, tp + 2.5, 0, 0.13, 0.13, 0.26, 8, C.gold, { kind: K.FINE, pat: 1, light: 0.5, cap: true }); // קצה עגול (בלי מוט רוחבי)
  // שני פנסי קיר ליד הדלת
  for (const b of [-1.75, 1.75]) { m.box(B0 - 0.1, y(2.3), b - 0.06, B0 + 0.28, y(2.38), b + 0.06, C.iron, { kind: K.FINE }); m.box(B0 + 0.1, y(1.95), b - 0.12, B0 + 0.34, y(2.3), b + 0.12, C.glow, { kind: K.LAMP }); }
}

function drawDial(x, w) {
  const c = w / 2, R = w / 2;
  x.save(); x.translate(c, c);
  const disc = (r, f) => { x.beginPath(); x.arc(0, 0, r, 0, Math.PI * 2); x.fillStyle = f; x.fill(); };
  disc(R, '#1c2b45'); disc(R * 0.965, '#c99a35'); disc(R * 0.94, '#f8f1dc');
  const gr = x.createRadialGradient(0, 0, R * 0.1, 0, 0, R * 0.94); gr.addColorStop(0, 'rgba(255,255,255,.5)'); gr.addColorStop(1, 'rgba(214,188,130,.35)'); disc(R * 0.94, gr);
  x.strokeStyle = '#1c2b45';
  for (let i = 0; i < 60; i++) { x.save(); x.rotate((i * Math.PI) / 30); x.lineWidth = i % 5 ? R * 0.012 : R * 0.035; x.beginPath(); x.moveTo(0, -R * 0.91); x.lineTo(0, -R * (i % 5 ? 0.86 : 0.83)); x.stroke(); x.restore(); }
  x.lineWidth = R * 0.01; x.beginPath(); x.arc(0, 0, R * 0.8, 0, 7); x.stroke();
  x.fillStyle = '#1c2b45'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.direction = 'ltr'; x.font = `800 ${Math.round(R * 0.235)}px ${FONT}`;
  for (let h = 1; h <= 12; h++) { const t = (h * Math.PI) / 6; x.fillText(String(h), Math.sin(t) * R * 0.655, -Math.cos(t) * R * 0.655 + R * 0.015); }
  x.strokeStyle = '#c99a35'; x.lineWidth = R * 0.014; x.beginPath(); x.arc(0, 0, R * 0.45, 0, 7); x.stroke();
  for (let i = 0; i < 12; i++) { x.save(); x.rotate((i * Math.PI) / 6); x.beginPath(); x.moveTo(0, -R * 0.44); x.quadraticCurveTo(R * 0.07, -R * 0.26, 0, -R * 0.12); x.quadraticCurveTo(-R * 0.07, -R * 0.26, 0, -R * 0.44); x.fillStyle = i % 2 ? 'rgba(201,154,53,.55)' : 'rgba(28,43,69,.28)'; x.fill(); x.restore(); }
  x.restore();
}

export function handAngles(tod) { return { m: (tod % 1) * Math.PI * 2, h: ((tod % 12) / 12) * Math.PI * 2 }; }

export function withClocktower(lm, { env, ctx }) {
  if (!lm) return lm;
  const Y = towerFloorY(), warn = (t) => { try { ctx.warn('מגדל השעון: ' + t); } catch { /* */ } };
  const done = lm.done || (lm.done = new Set());
  try { buildOutside(env.geo(T.x, T.z, 'walls'), Y); } catch (e) { done.add('!clocktower'); warn(e && e.message); return lm; }
  done.add('clocktower');
  addVolume(towerVolume());
  { // רכבים, הולכי רגל של העיר ומצלמת הנסיעה: קופסה של כל המגדל (הולך הרגל של השחקן — volumes)
    const r = [towerW(-T.plinth + 0.4, -T.plinth + 0.4), towerW(T.plinth - 0.4, -T.plinth + 0.4), towerW(T.plinth - 0.4, T.plinth - 0.4), towerW(-T.plinth + 0.4, T.plinth - 0.4)];
    const xs = r.map((p) => p[0]), zs = r.map((p) => p[1]);
    env.addCollider({ minX: Math.min(...xs), maxX: Math.max(...xs), minZ: Math.min(...zs), maxZ: Math.max(...zs), h: T.roof, id: 'vol:clocktower', y0: Y - 0.6, y1: Y + T.roof }, r);
  }
  // הלוחות והשלט — באטלס השלטים של העיר
  const board = env.signBoard, dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  const wdir = ([a, b]) => [T.ax * a - T.az * b, T.az * a + T.ax * b];
  try {
    const cell = board.cell(512, 512, (x, w) => drawDial(x, w), 400);
    for (const d of dirs) { const [nx, nz] = wdir(d), p = towerW(d[0] * (T.H + 0.1), d[1] * (T.H + 0.1)); board.add(cell, new THREE.CircleGeometry(T.dialR, 40), p[0], Y + T.dial, p[1], Math.atan2(nx, nz), [0.06, 0.95]); }
    const pl = board.cell(512, 300, (x, w, h) => {
      x.fillStyle = '#23364a'; x.fillRect(0, 0, w, h); x.strokeStyle = '#d9a93a'; x.lineWidth = 8; x.strokeRect(10, 10, w - 20, h - 20);
      x.direction = 'rtl'; x.textAlign = 'center'; x.textBaseline = 'middle';
      x.fillStyle = '#ffe6a6'; x.font = `900 62px ${FONT}`; x.fillText(T.name, w / 2, 78);
      x.fillStyle = '#eef3f6'; x.font = `600 34px ${FONT}`; x.fillText('מנגנון גלגלי שיניים, עובד בלי הפסקה', w / 2, 156); x.fillText('130 מדרגות אל חדר המנגנון והמרפסת', w / 2, 214);
    }, 320);
    const [nx, nz] = wdir([1, 0]), p = towerW(T.H + 0.46, -2.9);
    board.add(pl, new THREE.PlaneGeometry(1.7, 1.0), p[0], Y + 1.75, p[1], Math.atan2(nx, nz), [0.05, 0.7]);
  } catch (e) { warn('השלטים — ' + (e && e.message)); }
  // המחוגים, הפעמון, ו"פקק" כהה בדלת עד שהפנים מוכנים
  const g = new Geo(1024), hm = new Mesher(towerFrame, g), parts = [];
  hm.set({ mode: OUT, kind: K.FINE, pat: 0, light: 0.1 });
  const part = (p, axis, fn) => { const s = g.count; fn(); const w = towerW(p[0], p[2]); parts.push({ start: s, end: g.count, p: [w[0], p[1], w[1]], axis }); };
  for (const d of dirs) {
    const [nx, nz] = wdir(d);
    for (const kind of ['h', 'm']) {
      const L = kind === 'h' ? 1.35 : 2.0, w = kind === 'h' ? 0.23 : 0.16, off = T.H + (kind === 'h' ? 0.2 : 0.27), cy = Y + T.dial;
      part([d[0] * off, cy, d[1] * off], [nx, 0, nz], () => {
        const pt = (u, v, k) => (d[0] ? [d[0] * (off + k), cy + v, u] : [u, cy + v, d[1] * (off + k)]), out = [d[0], 0, d[1]];
        const poly = [[-w * 0.6, -0.45], [w * 0.6, -0.45], [w, L * 0.55], [0, L], [-w, L * 0.55]];
        hm.quad(pt(...poly[0], 0.03), pt(...poly[1], 0.03), pt(...poly[2], 0.03), pt(...poly[4], 0.03), C.hand, { out }); hm.tri(pt(...poly[4], 0.03), pt(...poly[2], 0.03), pt(...poly[3], 0.03), C.gold, { out });
        const nut = kind === 'm' ? 0.17 : 0.24;
        for (let i = 0; i < 8; i++) { const t0 = (i * Math.PI) / 4, t1 = ((i + 1) * Math.PI) / 4; hm.tri(pt(0, 0, 0.05), pt(Math.cos(t0) * nut, Math.sin(t0) * nut, 0.05), pt(Math.cos(t1) * nut, Math.sin(t1) * nut, 0.05), C.gold, { out }); }
      });
    }
  }
  const by = Y + T.bells - 0.6;
  part([0, by, 0], [T.ax, 0, T.az], () => { // הפעמון (מתנדנד)
    const pr = [[0.15, -0.1], [0.55, -0.35], [0.68, -1.2], [0.85, -1.75], [1.1, -2.05]];
    for (let i = 0; i + 1 < pr.length; i++) hm.cyl(0, by + pr[i + 1][1], 0, pr[i + 1][0], pr[i][0], pr[i][1] - pr[i + 1][1], 14, C.bell, { pat: 1, light: 0.9 });
    hm.cyl(0, by - 2.05, 0, 1.06, 0.5, 1.6, 14, C.wood, { inside: true, light: 0.4 });
    hm.cyl(0, by - 2.2, 0, 0.13, 0.08, 1.7, 6, C.iron, { light: 0.4 });
  });
  part([0, Y, 0], [0, 1, 0], () => { hm.quad([T.IN + 0.02, Y, -1.2], [T.IN + 0.02, Y, 1.2], [T.IN + 0.02, Y + 3.4, 1.2], [T.IN + 0.02, Y + 3.4, -1.2], C.dark, { out: [1, 0, 0], light: 0 }); hm.quad([T.IN + 0.02, Y + T.mech, -0.9], [T.IN + 0.02, Y + T.mech, 0.9], [T.IN + 0.02, Y + T.mech + 2.6, 0.9], [T.IN + 0.02, Y + T.mech + 2.6, -0.9], C.dark, { out: [1, 0, 0], light: 0 }); });
  const BELL = 8, PLUG = 9;
  const hands = new AnimMesh(g, parts, env.mats.facade, 'clocktower-hands');
  hands.mesh.visible = false;
  env.extra.push(hands.mesh);

  // ---------------- הפנים: נטען כשמתקרבים, נבנה בעבודה דחויה ----------------
  const IN = { state: 'none', ctl: null, d: 1e9, t: 0 };
  function loadInside() {
    if (IN.state !== 'none') return;
    IN.state = 'loading';
    import('./inside.js').then((m) => m.createInside({ ctx, env, Y })).then((ctl) => {
      IN.ctl = ctl; IN.state = 'ready'; ctl.group.visible = false;
      ctx.api('render').add(ctl.group);
    }).catch((e) => { IN.state = 'failed'; warn('הפנים — ' + (e && e.message)); });
  }
  // הפנים מצוירים רק כשהמצלמה ליד הדלת או בפנים (SEE); מרחוק הפתח פשוט כהה — בלי קריאות ציור נוספות בכיכר
  let plugged = true;
  function plug(on) { if (on === plugged) return; plugged = on; if (on) hands.showPart(PLUG); else hands.hidePart(PLUG); hands.flush(); }
  function dropInside() {
    if (IN.state !== 'ready') return;
    ctx.api('render').remove(IN.ctl.group); IN.ctl.dispose(); IN.ctl = null; IN.state = 'none'; plug(true);
  }
  // ---------------- צלצול ----------------
  const S = { chimeT: -99, chimes: 0, lastHour: Math.floor(ctx.clock.tod), pos: {} };
  const playAt = (id, vol) => { try { return ctx.api('audio').play(id, { x: T.x, z: T.z, y: Y + 34, volume: vol }); } catch { return null; } };
  const QUIET = ['m29', 'm30']; // הטקס בכיכר והמרוץ של הסיום: בלי צלצול באמצע הדיבור והמקהלה (תיאום עם מכונה 67)
  function chime() {
    let a = null; try { a = ctx.api('missions').active(); } catch { /* */ }
    if (a && QUIET.includes(a.id)) return;
    S.chimeT = ctx.clock.t;
    const p = playerPos(); if (!p || Math.hypot(p.x - T.x, p.z - T.z) > HEAR) return;
    S.chimes++; playAt('towerChime', 0.5);
  }
  let pl = null;
  const playerPos = () => { try { pl = pl || ctx.api('player'); return pl.positionInto ? pl.positionInto(S.pos) : pl.position(); } catch { return null; } };
  // האיחור של השעון בדקות (סיפור הצד "השעון שמאחר", missions/sidestories/act_clock.js → setLate): המחוגים, המנגנון והצלצול — יחד
  let late = 0;
  const shown = () => (late ? (ctx.clock.tod - late / 60 + 24) % 24 : ctx.clock.tod);
  try { ctx.on('clock:hour', () => { if (!late) chime(); }); } catch { /* */ }

  const prevFrame = lm.frame, prevStep = lm.step;
  lm.step = function (dt) {
    if (prevStep) prevStep.call(lm, dt);
    if (IN.ctl && IN.d < 9 && (S.tick = (S.tick || 0) - dt) <= 0) { S.tick = 1; const p = playerPos(); if (p && p.y > Y + 12) { try { ctx.api('audio').play('clockTick', { x: T.x, z: T.z, y: Y + T.mech + 3, volume: 0.35 }); } catch { /* */ } } }
    if ((IN.t -= dt) > 0) return;
    IN.t = 0.4;
    { const h = Math.floor(shown()); if (h !== S.lastHour) { if (late && h === (S.lastHour + 1) % 24) chime(); S.lastHour = h; } } // מאחר — מצלצל כשהמחוגים מגיעים לשעה
    const p = playerPos(); if (!p) return;
    IN.d = Math.hypot(p.x - T.x, p.z - T.z);
    if (IN.d < NEAR) loadInside(); else if (IN.d > FARR) dropInside();
  };
  lm.frame = function (night, t, cam, ...rest) {
    if (prevFrame) prevFrame.call(lm, night, t, cam, ...rest);
    const d = cam ? Math.hypot(cam.x - T.x, cam.z - T.z) : 0;
    hands.mesh.visible = d < RANGE;
    if (d < RANGE) {
      const A = handAngles(shown());
      const eps = Math.max(1e-4, Math.min(0.02, d * 1.5e-4)); // קצה המחוג (~3 מ') זז אז פחות מחצי פיקסל
      for (let i = 0; i < 4; i++) { hands.turn(i * 2, -A.h, 0, eps); hands.turn(i * 2 + 1, -A.m, 0, eps); }
      const u = t - S.chimeT;
      hands.turn(BELL, u >= 0 && u < 9 ? Math.sin(u * 3.2) * 0.42 * Math.exp(-u * 0.38) : 0);
      hands.flush();
    }
    if (IN.ctl) { const see = d < SEE; if (IN.ctl.group.visible !== see) { IN.ctl.group.visible = see; plug(!see); } if (see) IN.ctl.frame(t, shown(), d, cam); }
  };
  lm.clocktower = {
    info: () => ({ x: T.x, z: T.z, floor: Y, mech: Y + T.mech, top: Y + T.roof, door: { x: towerW(T.H + 2.2, 0)[0], z: towerW(T.H + 2.2, 0)[1], heading: Math.atan2(-T.ax, T.az) + Math.PI * 2 }, inside: IN.state, chimes: S.chimes, handsVisible: hands.mesh.visible }),
    angles: () => ({ h: -hands.parts[0].ang, m: -hands.parts[1].ang }),
    late: () => late, setLate(min) { late = Number.isFinite(min) ? min : 0; }, // דקות איחור
    chime, inside: () => IN.ctl, load: loadInside,
    local: (a, b) => { const p = towerW(a, b); return { x: p[0], z: p[1] }; },
    dispose() { removeVolume('clocktower'); },
  };
  return lm;
}
