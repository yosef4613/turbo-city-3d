// בית הכנסת הגדול — החזית המפורטת (נטענת רק כשמתקרבים; קובץ נפרד בבנייה). ארבע רשתות בחומר הבניינים של העיר.
// השפה: "מבצר" חם מאבן ירושלמית — קירות תומכים מדורגים, קשתות עמוקות עם ויטראז', כרכוב על זיזים, שיניות מדורגות עם
// כדורים מוזהבים, ארבעה מגדלי פינה, אכסדרה של שלוש קשתות ענק ומעליה חלון עגול וכותרת מדורגת עם זוג לוחות (חלקים, בלי כיתוב).
// הבנייה מתחלקת לשלבים (generator) דרך ctx.defer — בלי פריים ארוך.
import * as THREE from 'three';
import { Geo, col } from '../geo.js';
import { K } from '../materials.js';
import { SYN, F, G0, toWorld } from './layout.js';
import { Kit, ST } from './kit.js';
import { PAL, BAYS, GABLE, towers, spire, bollards } from './massing.js';

const { hall, tower, wing, portico, podium, stairs, plaza, lot } = SYN;
const S = { col: PAL.stone, ex: ST.ashlar, trimCol: PAL.stoneL }, Lt = { col: PAL.stoneL, ex: ST.smooth }, D = { col: PAL.stoneD, ex: ST.ashlar };
const Y1 = F + hall.h, ROSE = col('#9C5F3C');

// קיר תומך (buttress) מדורג על מישור W: u, מ-y0 עד y1; שלוש נסיגות עם ראשים משופעים
function buttress(k, W, u, y0, y1, w = 2.2, p = 1.7) {
  const H = y1 - y0, st = [[0, 0.40, p, w], [0.40, 0.74, p * 0.66, w * 0.86], [0.74, 1, p * 0.36, w * 0.72]];
  k.lump(W, u, y0, w / 2 + 0.25, 1.5, p + 0.3, { col: PAL.plinth, ex: ST.smooth });
  st.forEach(([a, b, d, ww], i) => {
    const ya = y0 + H * a, yb = y0 + H * b, hw = ww / 2, nd = i < 2 ? st[i + 1][2] : 0, sl = i < 2 ? 1.5 : 1.2;
    const Q = (uu, y, dd) => W.P(uu, y, dd);
    k.quad(Q(u - hw, ya, d), Q(u + hw, ya, d), Q(u + hw, yb - sl, d), Q(u - hw, yb - sl, d), { ...S, out: W.n, ao: [0.95, 0.95, 1.05, 1.05] });
    for (const m of [-1, 1]) k.quad(Q(u + m * hw, ya, 0), Q(u + m * hw, ya, d), Q(u + m * hw, yb - sl, d), Q(u + m * hw, yb - sl, 0), { ...S, out: [W.u[0] * m, 0, W.u[2] * m], ao: [0.66, 0.92, 0.95, 0.70] });
    // ראש משופע (אבן מים)
    k.quad(Q(u - hw - 0.08, yb - sl, d + 0.12), Q(u + hw + 0.08, yb - sl, d + 0.12), Q(u + hw + 0.08, yb, nd), Q(u - hw - 0.08, yb, nd), { ...Lt, out: [W.n[0], 1, W.n[2]], ao: 1.1 });
    for (const m of [-1, 1]) k.quad(Q(u + m * (hw + 0.08), yb - sl, 0), Q(u + m * (hw + 0.08), yb - sl, d + 0.12), Q(u + m * (hw + 0.08), yb, nd), Q(u + m * (hw + 0.08), yb, 0), { ...Lt, out: [W.u[0] * m, 0, W.u[2] * m], ao: 0.85 });
    k.quad(Q(u - hw - 0.08, yb - sl, 0), Q(u - hw - 0.08, yb - sl, d + 0.12), Q(u + hw + 0.08, yb - sl, d + 0.12), Q(u + hw + 0.08, yb - sl, 0), { ...Lt, out: [0, -1, 0], ao: 0.5 });
  });
}
// כרכוב על שורת זיזים (קשתות קטנות) לאורך מישור
function corbels(k, ...a) { k.fine(() => corbels_(k, ...a)); }
function corbels_(k, W, y, step = 1.35, u0 = 0, u1 = W.L, p = 0.62) {
  const n = Math.max(1, Math.round((u1 - u0) / step));
  for (let i = 0; i < n; i++) {
    const u = u0 + ((u1 - u0) * (i + 0.5)) / n;
    k.lump(W, u, y - 0.95, 0.24, 0.95, p, Lt); k.lump(W, u, y - 1.45, 0.18, 0.5, p * 0.55, Lt);
  }
  k.panel(W, u0, u1, y - 1.75, y - 1.6, { ...Lt, step: 9 });
}
// רצועת אבן בולטת
const band = (k, W, u0, u1, y, h, p, o = Lt) => k.lump(W, (u0 + u1) / 2, y, (u1 - u0) / 2, h, p, o);

function* build(g, small) {
  const k = new Kit(g);
  k.small = small;
  k.gold = PAL.gold; k.col = PAL.stone;
  const R4 = [-hall.v, hall.v, hall.s0, hall.s1];
  const tw = tower.half, TT = towers();

  // ---------- 1. האולם: קירות הצד (מעל האגפים) והצפון ----------
  for (const m of [-1, 1]) {
    const a = m > 0 ? [hall.v, hall.s1] : [-hall.v, hall.s0], b = m > 0 ? [hall.v, hall.s0] : [-hall.v, hall.s1], U = (s) => (m > 0 ? hall.s1 - s : s - hall.s0);
    const W = k.wall(a, b, F, Y1, BAYS.side.map((s) => ({ u: U(s), w: 4.0, y0: F + 19.5, ys: F + 25.2, d: 0.85, trim: 0.5, mull: 1, bars: [F + 22.4, F + 25.2] })), S);
    yield;
    for (const s of [-18, -9, 0, 9, 18]) buttress(k, W, U(s), F + wing.h + 0.2, F + 29.6, 1.9, 1.5);
    yield;
    corbels(k, W, Y1 - 0.4);
    yield;
  }
  {
    const W = k.wall([hall.v, hall.s0], [-hall.v, hall.s0], F, Y1, BAYS.north.map((v) => ({ u: hall.v - v, w: 4.4, y0: F + 7, ys: F + 23, d: 0.9, trim: 0.6, mull: 1, bars: [F + 12, F + 17.5, F + 23], fill: v === 0 ? 'blind' : 'glass' })), S);
    for (const v of [-20.4, -12.4, -4.1, 4.1, 12.4, 20.4]) buttress(k, W, hall.v - v, F, F + 29, 2.1, 1.8);
    yield;
    corbels(k, W, Y1 - 0.4);
    yield;
  }
  // ---------- 2. החזית: מאחורי האכסדרה — דלתות ענק וחלונות; ומעליה — החלון העגול והכותרת ----------
  {
    const doors = [-13, 0, 13].flatMap((v) => [
      { u: hall.v + v, w: 4.4, y0: F, ys: F + 5.6, d: 1.0, trim: 0.7, fill: 'none', noSill: true, glow: 0.8, seg: 14 },
      { u: hall.v + v, w: 4.4, y0: F + 9.6, ys: F + 13.4, d: 0.9, trim: 0.45, mull: 1, bars: [F + 13.4] }]);
    const W = k.wall([-hall.v, hall.s1], [hall.v, hall.s1], F, F + 27, doors, { ...S });
    yield;
    for (const v of [-13, 0, 13]) door(k, W, hall.v + v, F, 4.4, 5.6, -0.95);
    // מעל האכסדרה: החלון העגול הגדול בתוך הכותרת המדורגת (גבוה — שיראו אותו מעל השיניות של האכסדרה)
    const Rr = 3.7, yr = F + 35.4, hh = 5.2, c = hall.v;
    k.panel(W, 8, W.L - 8, F + 27, yr - hh, S);
    k.rose(W, c, yr, Rr, hh, 1.0, S, 1.05);
    for (const m of [-1, 1]) {
      const X = (a, b) => (m > 0 ? [c + a, c + b] : [c - b, c - a]);
      k.panel(W, ...X(hh, 22), yr - hh, Y1, S); k.panel(W, ...X(hh, 13), Y1, F + GABLE[0][2], S); k.panel(W, ...X(hh, 9.5), F + GABLE[0][2], yr + hh, S);
    }
    k.panel(W, c - 9.5, c + 9.5, yr + hh, F + GABLE[1][2], S); k.panel(W, c - 6, c + 6, F + GABLE[1][2], F + GABLE[2][2], S);
    yield;
    const t = 2.2;
    for (const [hw, y0, y1] of GABLE) {
      for (const m of [-1, 1]) k.quad([m * hw, F + y0, hall.s1], [m * hw, F + y0, hall.s1 - t], [m * hw, F + y1, hall.s1 - t], [m * hw, F + y1, hall.s1], { ...S, out: [m, 0, 0], ao: [0.9, 0.8, 0.95, 1.05] });
      k.quad([-hw, F + y0, hall.s1 - t], [hw, F + y0, hall.s1 - t], [hw, F + y1, hall.s1 - t], [-hw, F + y1, hall.s1 - t], { ...S, out: [0, 0, -1] });
      k.box(-hw - 0.4, hw + 0.4, hall.s1 - t - 0.3, hall.s1 + 0.45, F + y1, F + y1 + 0.55, Lt);
    }
    for (const [v, y] of [[12.2, GABLE[0][2] + 0.55], [8.6, GABLE[1][2] + 0.55], [5.1, GABLE[2][2] + 0.55]]) for (const m of [-1, 1]) {
      k.box(m * v - 0.75, m * v + 0.75, hall.s1 - 1.7, hall.s1 - 0.2, F + y, F + y + 0.9, Lt);
      k.box(m * v - 0.45, m * v + 0.45, hall.s1 - 1.4, hall.s1 - 0.5, F + y + 0.9, F + y + 1.3, Lt);
      k.ball(m * v, F + y + 1.95, hall.s1 - 0.95, 0.72, 12, 7);
    }
    tablets(k, F + GABLE[2][2] + 0.55, hall.s1 - 0.85);
    band(k, W, 8, c - 13, F + 30.2, 0.5, 0.5); band(k, W, c + 13, W.L - 8, F + 30.2, 0.5, 0.5);
    yield;
  }
  // ---------- 3. הכרכוב, המעקה והשיניות של האולם ----------
  k.skirt(R4, [[0.0, Y1 - 0.45, 0.6], [0.8, Y1 - 0.4, 0.62], [0.8, Y1 - 0.05, 1.05], [0.95, Y1 + 0.02, 1.1], [0.95, Y1 + 0.25, 1.1], [-0.05, Y1 + 0.35, 1.08]], Lt);
  k.parapet([-hall.v, hall.v, hall.s0, hall.s1], 1.2, Y1 + 0.3, Y1 + 2.05, S);
  k.skirt(R4, [[0.0, Y1 + 1.7, 0.8], [0.18, Y1 + 1.78, 1.05], [0.18, Y1 + 2.05, 1.1], [-1.3, Y1 + 2.06, 1.0]], Lt);
  k.merlons([-hall.v, hall.v, hall.s0, hall.s1], Y1 + 2.05, { w: 2.5, h: 1.7, t: 1.1, gap: 1.7, ball: 0.44, o: { ...S, ex: ST.smooth }, sides: 'NEW' });
  yield;
  k.merlons([-hall.v, -13.6, hall.s1 - 4, hall.s1], Y1 + 2.05, { w: 2.5, ball: 0.44, o: { ...S, ex: ST.smooth }, sides: 'S' });
  k.merlons([13.6, hall.v, hall.s1 - 4, hall.s1], Y1 + 2.05, { w: 2.5, ball: 0.44, o: { ...S, ex: ST.smooth }, sides: 'S' });
  yield;
  // הגוש המרכזי המורם
  {
    const r = [-15, 15, -18, 20], y0 = Y1 + 0.3, y1 = F + 40.2;
    for (const m of [-1, 1]) {
      const W = k.wall(m > 0 ? [15, 20] : [-15, -18], m > 0 ? [15, -18] : [-15, 20], y0, y1, [5.5, 12.2, 18.9, 25.6, 32.3].map((u) => ({ u, w: 2.8, y0: F + 33.4, ys: F + 36.4, d: 0.42, trim: 0.35, seg: 8, noSill: true })), S);
      corbels(k, W, y1 - 0.2, 1.6, 0, W.L, 0.4);
    }
    for (const [a, b] of [[[-15, 20], [15, 20]], [[15, -18], [-15, -18]]]) k.wall(a, b, y0, y1, [6, 15, 24].map((u) => ({ u, w: 2.8, y0: F + 33.4, ys: F + 36.4, d: 0.42, trim: 0.35, seg: 8, noSill: true })), S);
    k.skirt(r, [[0, y1 - 0.4, 0.65], [0.6, y1 - 0.3, 0.8], [0.6, y1 + 0.1, 1.08], [-0.1, y1 + 0.2, 1.08]], Lt);
    k.parapet(r, 1.0, y1 + 0.1, y1 + 0.9, S);
    yield;
    k.merlons(r, y1 + 0.9, { w: 2.2, h: 1.3, t: 0.95, gap: 1.6, ball: 0.36, o: { ...S, ex: ST.smooth } });
    yield;
  }
  // ---------- 4. מגדלי הפינה ----------
  for (const [tv, ts] of TT) {
    const yt = F + tower.h, r = [tv - tw, tv + tw, ts - tw, ts + tw], front = ts > 0;
    const faces = [[[r[0], r[3]], [r[1], r[3]], front], [[r[1], r[3]], [r[1], r[2]], tv > 0], [[r[1], r[2]], [r[0], r[2]], !front], [[r[0], r[2]], [r[0], r[3]], tv < 0]];
    for (const [a, b, outer] of faces) {
      const ops = [{ u: tw, w: 1.9, y0: F + 32.0, ys: F + 35.0, d: 0.6, trim: 0.4, seg: 10 }];
      if (outer) ops.push({ u: tw, w: 1.7, y0: F + 7, ys: F + 13, d: 0.6, trim: 0.42, seg: 10 }, { u: tw, w: 1.7, y0: F + 18.5, ys: F + 25, d: 0.6, trim: 0.42, seg: 10 });
      const W = k.wall(a, b, outer ? F : F + 24, yt, ops, S);
      if (outer) {
        // אומנות בפינות, בסיס כבד ורצועות
        for (const u of [0.85, W.L - 0.85]) { k.lump(W, u, F, 0.85, 30, 0.34, S); }
        band(k, W, 0, W.L, F, 1.7, 0.75, { col: PAL.plinth, ex: ST.smooth }); band(k, W, 0, W.L, F + 1.7, 0.3, 0.55);
        band(k, W, 0, W.L, F + 15.9, 0.5, 0.45); band(k, W, 0, W.L, F + 29.6, 0.6, 0.55);
      }
      corbels(k, W, yt - 0.55, 1.15, 0.3, W.L - 0.3, 0.45);
      yield;
    }
    k.skirt(r, [[0, yt - 0.6, 0.6], [0.6, yt - 0.55, 0.62], [0.6, yt - 0.1, 1.06], [0.72, yt, 1.1], [0.72, yt + 0.18, 1.1], [-0.05, yt + 0.25, 1.06]], Lt);
    k.parapet(r, 0.9, yt + 0.2, yt + 1.0, S);
    k.quad([r[0], yt + 0.4, r[2]], [r[1], yt + 0.4, r[2]], [r[1], yt + 0.4, r[3]], [r[0], yt + 0.4, r[3]], { col: PAL.roof, k: K.ROOF, ex: 0, nl: 0, out: [0, 1, 0], ao: 0.8 });
    k.merlons(r, yt + 1.0, { w: 1.8, h: 1.25, t: 0.85, gap: 1.3, ball: 0.36, o: { ...S, ex: ST.smooth } });
    spire(k, tv, ts, yt);
    yield;
  }
  // ---------- 5. האגפים ----------
  for (const m of [-1, 1]) {
    const yw = F + wing.h, o = wing.v1, U = (s) => (m > 0 ? wing.s1 - s : s - wing.s0);
    const W = k.wall(m > 0 ? [o, wing.s1] : [-o, wing.s0], m > 0 ? [o, wing.s0] : [-o, wing.s1], F, yw, BAYS.wing.map((s) => ({ u: U(s), w: 3.2, y0: F + 3.6, ys: F + 11, d: 0.85, trim: 0.5, mull: 1, bars: [F + 7.4, F + 11] })), S);
    yield;
    for (const s of [-28.9, -20, -11, -2, 7, 15.5, 23]) buttress(k, W, U(s), F, F + 15.6, 1.8, 1.5);
    yield;
    for (const [a, b] of [[m > 0 ? [wing.v0, wing.s1] : [-o, wing.s1], m > 0 ? [o, wing.s1] : [-wing.v0, wing.s1]], [m > 0 ? [o, wing.s0] : [-wing.v0, wing.s0], m > 0 ? [wing.v0, wing.s0] : [-o, wing.s0]]]) {
      const W2 = k.wall(a, b, F, yw, [{ u: 6, w: 3.8, y0: F + 3.6, ys: F + 11, d: 0.9, trim: 0.55, mull: 1, bars: [F + 7.4, F + 11] }], S);
      corbels(k, W2, yw - 0.35, 1.35); band(k, W2, 0, W2.L, F, 1.4, 0.4, { col: PAL.plinth, ex: ST.smooth });
      for (const u of [1.1, 10.9]) buttress(k, W2, u, F, F + 15.6, 1.8, 1.2);
      yield;
    }
    yield;
    corbels(k, W, yw - 0.35); band(k, W, 0, W.L, F, 1.4, 0.4, { col: PAL.plinth, ex: ST.smooth });
    const r = m > 0 ? [wing.v0, o, wing.s0, wing.s1] : [-o, -wing.v0, wing.s0, wing.s1], sd = m > 0 ? 'NES' : 'NWS';
    k.skirt(r, [[0, yw - 0.4, 0.6], [0.7, yw - 0.35, 0.62], [0.7, yw, 1.06], [0.82, yw + 0.08, 1.1], [0.82, yw + 0.26, 1.1], [-0.05, yw + 0.34, 1.06]], { ...Lt, sides: sd });
    k.parapet(r, 0.9, yw + 0.3, yw + 1.15, S);
    yield;
    k.merlons(r, yw + 1.15, { w: 2.0, h: 1.25, t: 0.9, gap: 1.7, ball: 0.36, o: { ...S, ex: ST.smooth }, sides: sd });
    yield;
  }
  // ---------- 6. האכסדרה ----------
  {
    const yp = F + portico.h, v = portico.v, s1 = portico.s1, T = 1.7, arch = (u) => ({ u, w: 8.6, y0: F, ys: F + 11.6, d: T, trim: 0.9, trimOut: 0.36, fill: 'none', noSill: true, seg: 20 });
    const W = k.wall([-v, s1], [v, s1], F, yp, [v - 13, v, v + 13].map(arch), S);
    // הצד הפנימי של קיר הקשתות
    k.wall([v, s1 - T], [-v, s1 - T], F, F + 18.4, [v - 13, v, v + 13].map((u) => ({ ...arch(u), d: 0, trim: 0 })), { ...S, nl: 0.75 });
    for (const m of [-1, 1]) {
      const a = m > 0 ? [v, s1] : [-v, hall.s1], b = m > 0 ? [v, hall.s1] : [-v, s1], ou = { u: 5, w: 5, y0: F + 5, ys: F + 11.6, d: 0.9, trim: 0.55, fill: 'none', seg: 14 };
      k.wall(a, b, F, yp, [ou], S);
      k.wall([m * (v - 0.9), m > 0 ? hall.s1 : s1], [m * (v - 0.9), m > 0 ? s1 : hall.s1], F, F + 18.4, [{ ...ou, d: 0, trim: 0 }], { ...S, nl: 0.75 });
    }
    yield;
    // תקרת קסטות, קורות ורצפת אבן
    const yc = F + 18.4, ce = { col: PAL.stoneL, ex: ST.smooth, nl: 0.62 };
    k.quad([-v, yc, hall.s1], [v, yc, hall.s1], [v, yc, s1 - T], [-v, yc, s1 - T], { ...ce, col: PAL.stoneD, out: [0, -1, 0], ao: 0.7 });
    for (let i = -6; i <= 6; i++) k.box(i * 3.25 - 0.22, i * 3.25 + 0.22, hall.s1, s1 - T, yc - 0.55, yc, { ...ce, skip: 'YSsb' });
    for (const s of [38.2, 41.1, 43.9]) k.box(-v, v, s - 0.2, s + 0.2, yc - 0.5, yc, { ...ce, skip: 'YvVb' });
    // עמודים צמודים לעמודי הקשתות: בסיס, גוף וכותרת
    for (const c of [-18.9, -7.4, -5.6, 5.6, 7.4, 18.9]) {
      k.box(c - 0.85, c + 0.85, s1 + 0.0, s1 + 1.5, F, F + 1.1, { col: PAL.plinth, ex: ST.smooth });
      k.cyl(c, s1 + 0.72, F + 1.1, F + 1.5, 0.78, 0.66, 14, { ...Lt });
      k.cyl(c, s1 + 0.72, F + 1.5, F + 10.4, 0.62, 0.54, 14, { ...Lt });
      k.cyl(c, s1 + 0.72, F + 10.4, F + 10.6, 0.7, 0.7, 14, { col: PAL.gold, ex: ST.gold, nl: 0.7 });
      k.cyl(c, s1 + 0.72, F + 10.6, F + 11.5, 0.56, 0.86, 14, Lt);
      k.box(c - 0.95, c + 0.95, s1, s1 + 1.62, F + 11.5, F + 12.0, Lt);
      // מעליו: אומנה דקה עד הכרכוב
      k.box(c - 0.42, c + 0.42, s1, s1 + 0.75, F + 12.0, yp - 1.5, { ...Lt, skip: 'sY' });
      k.box(c - 0.62, c + 0.62, s1, s1 + 0.95, yp - 2.0, yp - 1.5, Lt);
    }
    yield;
    // אפריז: עיגולים ומעוינים מגולפים (עיטור בלבד)
    band(k, W, 0, W.L, F + 17.3, 0.4, 0.42); band(k, W, 0, W.L, F + 20.0, 0.35, 0.4);
    for (let i = 0; i < 15; i++) { const u = v - 18.2 + i * 2.6; if (Math.abs(Math.abs(u - v) - 18.9) < 1.1 || Math.abs(Math.abs(u - v) - 7.4) < 0.9 || Math.abs(Math.abs(u - v) - 5.6) < 0.9) continue; rosette(k, W, u, F + 18.85, 0.85); }
    corbels(k, W, yp - 0.4, 1.3, 0, W.L, 0.6);
    const r = [-v, v, hall.s1, s1];
    k.skirt(r, [[0, yp - 0.45, 0.6], [0.85, yp - 0.4, 0.62], [0.85, yp, 1.06], [1.0, yp + 0.08, 1.1], [1.0, yp + 0.3, 1.1], [-0.05, yp + 0.4, 1.06]], { ...Lt, sides: 'EWS' });
    k.parapet(r, 1.0, yp + 0.3, yp + 1.25, S);
    yield;
    k.merlons(r, yp + 1.25, { w: 2.2, h: 1.45, t: 0.95, gap: 1.75, ball: 0.42, o: { ...S, ex: ST.smooth }, sides: 'EWS' });
    // פנסי ענק תלויים בקשתות
    for (const c of [-13, 0, 13]) lantern(k, c, F + 12.2, 41, 1.25, yc);
    // סף
    for (const c of [-13, 0, 13]) k.box(c - 2.9, c + 2.9, hall.s1 + 0.0, hall.s1 + 1.0, F + 0.0, F + 0.02, { ...Lt, col: PAL.plinth, skip: 'sSvV' });
    yield;
  }
  // ---------- 7. הפודיום והמדרגות ----------
  yield* terrace(k);
  yield* square(k);
}

// דלת כפולה מעץ בתוך פתח מקושת. הכנפיים — ל-Geo נפרד (LEAF): נפתחות החוצה כשמתקרבים (swing). מאחוריהן — אור האולם
const LEAF = { g: null, list: [] };
function door(k, W, u, y0, w, h, d) {
  const r = w / 2, n = 7, glow = { col: [0.026, 0.014, 0.008], k: K.GLOW, ex: 0, nl: 0 };
  k.pane(W, { u, w, y0, ys: y0 + h, glow: 0 }, d - 0.04, { ...glow, ao: 1 }, 14);
  // רמז לפנים (מצויר בפרספקטיבה, מאחורי הכנפיים): רצפה, קירות, קשת האולם מוארת בקצה ונברשת
  const q4 = (p, c, dd) => k.quad(...p.map((e) => W.P(u + e[0], y0 + e[1], d + dd)), { ...glow, col: c, out: W.n });
  const far = 0.78, fy = 1.05, fh = 1.75;
  q4([[-r, 0], [r, 0], [far, fy], [-far, fy]], [0.10, 0.066, 0.036], -0.03);
  for (const m of [-1, 1]) q4([[m * r, 0], [m * far, fy], [m * far, fy + fh + 0.5], [m * r, h * 0.98]], [0.05, 0.026, 0.012], -0.03);
  k.pane(W, { u, w: far * 2, y0: y0 + fy, ys: y0 + fy + fh, glow: 0 }, d - 0.02, { ...glow, col: [0.22, 0.125, 0.05], ao: 1 }, 12);
  q4([[-0.2, fy], [0.2, fy], [0.2, fy + 1.25], [-0.2, fy + 1.25]], [0.085, 0.028, 0.012], -0.01);
  for (const [x, y, q] of [[0, 1.9, 0.1], [-0.17, 1.82, 0.06], [0.17, 1.82, 0.06], [-0.3, 1.92, 0.045], [0.3, 1.92, 0.045], [0, 2.15, 0.05]]) q4([[x, fy + y - q], [x + q * 0.7, fy + y], [x, fy + y + q], [x - q * 0.7, fy + y]], [0.8, 0.55, 0.25], -0.005);
  const was = k.g; k.g = LEAF.g;
  const wd = { col: PAL.wood, ex: 0, k: K.PLAIN, nl: 0.1 }, dk = { col: PAL.woodD, ex: 0, k: K.PLAIN, nl: 0.1 }, li = { ...wd, col: [PAL.wood[0] * 1.35, PAL.wood[1] * 1.3, PAL.wood[2] * 1.2] };
  for (const m of [-1, 1]) {
    const from = k.g.count, D = d + 0.02, U = (x) => u + m * x, mid = [-W.n[0], 0, -W.n[2]];
    // לוח הכנף: מלבן ורבע עיגול, מלפנים ומאחור
    for (const [dd, out] of [[D + 0.09, W.n], [D, mid]]) {
      k.quad(W.P(U(0.01), y0, dd), W.P(U(r - 0.02), y0, dd), W.P(U(r - 0.02), y0 + h, dd), W.P(U(0.01), y0 + h, dd), { ...dk, out });
      for (let i = 0; i < n; i++) { const a = (Math.PI / 2) * (i / n), b = (Math.PI / 2) * ((i + 1) / n), R = r - 0.02; k.quad(W.P(U(0.01), y0 + h, dd), W.P(U(Math.cos(a) * R), y0 + h + Math.sin(a) * R, dd), W.P(U(Math.max(0.01, Math.cos(b) * R)), y0 + h + Math.sin(b) * R, dd), W.P(U(Math.max(0.01, Math.cos(b) * R)), y0 + h + Math.sin(b) * R, dd), { ...dk, out }); }
    }
    k.quad(W.P(U(0.01), y0, D), W.P(U(0.01), y0, D + 0.09), W.P(U(0.01), y0 + h + r - 0.05, D + 0.09), W.P(U(0.01), y0 + h + r - 0.05, D), { ...dk, out: [-W.u[0] * m, 0, -W.u[2] * m] });
    for (const [a, b] of [[0.25, 1.75], [2.0, 3.5], [3.75, 5.4]]) {
      k.lump(W, U(r / 2), y0 + a, r / 2 - 0.2, b - a, D + 0.15, wd, D + 0.09);
      k.lump(W, U(r / 2), y0 + a + 0.25, r / 2 - 0.48, b - a - 0.5, D + 0.21, li, D + 0.15);
    }
    k.lump(W, U(r / 2), y0 + h - 0.1, r / 2 - 0.03, 0.2, D + 0.19, wd, D + 0.09);
    for (let i = 1; i < 4; i++) { const t = (Math.PI / 2) * (i / 4); k.bar(W, U(0.05), y0 + h + 0.1, U(Math.cos(t) * (r - 0.1)), y0 + h + Math.sin(t) * (r - 0.1), 0.07, D + 0.15, D + 0.09, wd); }
    k.lump(W, U(0.28), y0 + 1.55, 0.06, 1.0, D + 0.34, { col: PAL.gold, ex: ST.gold, nl: 0.8 }, D + 0.09);
    const H = W.P(U(r), 0, D), hw = toWorld(H[0], H[2]);
    LEAF.list.push({ from, to: k.g.count, x: hw[0], z: hw[1], sg: m, door: LEAF.list.length >> 1 });
  }
  k.g = was;
}
// סיבוב הכנפיים סביב הציר — רק כשהפתיחה משתנה (מאות קודקודים; בלי קריאות ציור ובלי תוכניות שיידר נוספות)
function swingDoors(mesh, base, amounts, last) {
  let ch = false;
  const P = mesh.geometry.attributes.position, N = mesh.geometry.attributes.normal;
  for (const L of LEAF.list) {
    const a = amounts[L.door] || 0;
    if (Math.abs(a - (last[L.door + (L.sg > 0 ? 3 : 0)] ?? -1)) < 0.004) continue;
    last[L.door + (L.sg > 0 ? 3 : 0)] = a; ch = true;
    const e = a * a * (3 - 2 * a), t = -L.sg * e * 1.5, c = Math.cos(t), s = Math.sin(t);
    for (let i = L.from; i < L.to; i++) {
      const o = i * 3, dx = base.p[o] - L.x, dz = base.p[o + 2] - L.z, nx = base.n[o], nz = base.n[o + 2];
      P.array[o] = L.x + dx * c - dz * s; P.array[o + 2] = L.z + dx * s + dz * c;
      N.array[o] = Math.round((nx * c - nz * s) * 127); N.array[o + 2] = Math.round((nx * s + nz * c) * 127);
    }
  }
  if (ch) { P.needsUpdate = true; N.needsUpdate = true; }
}
// זוג לוחות אבן חלקים (בלי כיתוב) על ראש הכותרת, עם מסגרת מוזהבת
function tablets(k, y, s) {
  const o = { col: PAL.stoneL, ex: ST.smooth, nl: 0.6 };
  k.box(-3.6, 3.6, s - 0.8, s + 0.7, y, y + 0.7, Lt);
  for (const m of [-1, 1]) for (const [gr, dp, c] of [[0.18, 0.36, { col: PAL.gold, ex: ST.gold, nl: 0.8 }], [0, 0.46, o]]) {
    const W = k.plane([-10, s], [10, s]), u = 10 + m * 1.55, r = 1.35 + gr, yb = y + 0.7, ys = yb + 3.0, n = 10;
    const pt = (i) => { const t = (Math.PI * i) / n; return [u + Math.cos(t) * r, ys + Math.sin(t) * r]; };
    for (const f of [1, -1]) {
      const out = [0, 0, f];
      k.quad(W.P(u - r, yb, dp * f), W.P(u + r, yb, dp * f), W.P(u + r, ys, dp * f), W.P(u - r, ys, dp * f), { ...c, out });
      for (let i = 0; i < n; i++) { const A = pt(i), B = pt(i + 1); k.quad(W.P(u, ys, dp * f), W.P(A[0], A[1], dp * f), W.P(B[0], B[1], dp * f), W.P(B[0], B[1], dp * f), { ...c, out }); }
    }
    for (const q of [-1, 1]) k.quad(W.P(u + q * r, yb, -dp), W.P(u + q * r, yb, dp), W.P(u + q * r, ys, dp), W.P(u + q * r, ys, -dp), { ...c, out: [q, 0, 0] });
    for (let i = 0; i < n; i++) { const A = pt(i), B = pt(i + 1); k.quad(W.P(A[0], A[1], -dp), W.P(A[0], A[1], dp), W.P(B[0], B[1], dp), W.P(B[0], B[1], -dp), { ...c, out: [A[0] + B[0] - 2 * u, A[1] + B[1] - 2 * ys, 0] }); }
  }
}
function rosette(k, ...a) { k.fine(() => rosette_(k, ...a)); }
function rosette_(k, W, u, y, r) {
  k.ring(W, u, y, r * 0.78, r, 0.16, 0, Lt, 12);
  for (let i = 0; i < 6; i++) { const t = (i * Math.PI) / 3; k.bar(W, u, y, u + Math.cos(t) * r * 0.76, y + Math.sin(t) * r * 0.76, 0.1, 0.12, 0, Lt); }
  k.lump(W, u, y - 0.16, 0.16, 0.32, 0.2, { col: PAL.gold, ex: ST.gold, nl: 0.6 });
}
// פנס תלוי/עומד: גוף זכוכית מוארת במסגרת ברזל
function lantern(k, ...a) { k.fine(() => lantern_(k, ...a)); }
function lantern_(k, v, y, s, r, top = null) {
  const ir = { col: PAL.iron, k: K.PLAIN, ex: 0, nl: 0 }, gl = { col: PAL.lamp, k: K.LAMP, ex: 0, nl: 0 };
  k.cyl(v, s, y, y + r * 1.5, r * 0.42, r * 0.6, 6, gl);
  k.cyl(v, s, y - r * 0.2, y, r * 0.2, r * 0.5, 6, ir);
  k.cyl(v, s, y + r * 1.5, y + r * 2.1, r * 0.74, r * 0.08, 6, ir);
  k.quad([v - r * 0.5, y, s - r * 0.5], [v + r * 0.5, y, s - r * 0.5], [v + r * 0.5, y, s + r * 0.5], [v - r * 0.5, y, s + r * 0.5], { ...gl, out: [0, -1, 0] });
  for (let i = 0; i < 6; i++) { const a = (i * Math.PI) / 3; const c = Math.cos(a), q = Math.sin(a); k.quad([v + c * r * 0.42 - q * 0.05, y, s + q * r * 0.42 + c * 0.05], [v + c * r * 0.42 + q * 0.05, y, s + q * r * 0.42 - c * 0.05], [v + c * r * 0.63 + q * 0.05, y + r * 1.5, s + q * r * 0.63 - c * 0.05], [v + c * r * 0.63 - q * 0.05, y + r * 1.5, s + q * r * 0.63 + c * 0.05], { ...ir, out: [c, 0, q] }); }
  if (top != null) k.cyl(v, s, y + r * 2.0, top, 0.05, 0.05, 4, ir);
}
// עמוד פנס על המעקה / ברחבה
function lampPost(k, ...a) { k.fine(() => lampPost_(k, ...a)); }
function lampPost_(k, v, s, y, h = 3.4, r = 0.55) {
  k.cyl(v, s, y, y + 0.35, 0.34, 0.24, 8, { col: PAL.iron, k: K.PLAIN, ex: 0, nl: 0 });
  k.cyl(v, s, y + 0.35, y + h, 0.1, 0.07, 6, { col: PAL.iron, k: K.PLAIN, ex: 0, nl: 0 });
  lantern(k, v, y + h + 0.1, s, r);
}
// מעקה אבן: עמודונים, אדן ומאחזים, בין שתי נקודות
function balustrade(k, ...a) { k.fine(() => balustrade_(k, ...a)); }
function balustrade_(k, a, b, y, o = {}) {
  const W = k.plane(a, b), n = Math.max(1, Math.round(W.L / 4.6)), w2 = 0.16;
  const slab = (y0, y1, h) => { for (const f of [1, -1]) k.quad(W.P(0, y0, h * f), W.P(W.L, y0, h * f), W.P(W.L, y1, h * f), W.P(0, y1, h * f), { ...Lt, out: [W.n[0] * f, 0, W.n[2] * f], ao: [0.85, 0.85, 1, 1] }); k.quad(W.P(0, y1, h), W.P(W.L, y1, h), W.P(W.L, y1, -h), W.P(0, y1, -h), { ...Lt, out: [0, 1, 0], ao: 1.08 }); };
  slab(y, y + 0.22, 0.3); slab(y + 0.86, y + 1.06, 0.26);
  for (let i = 0; i <= n; i++) { const u = (W.L * i) / n, p = W.P(u, y); k.box(p[0] - 0.36, p[0] + 0.36, p[2] - 0.36, p[2] + 0.36, y, y + 1.22, Lt); if (o.balls && i % o.balls === 0) k.ball(p[0], y + 1.22 + 0.3, p[2], 0.3, 8, 5, { col: PAL.stoneL, ex: 1, nl: 0.3 }); }
  for (let i = 0; i < n; i++) for (let j = 1; j < 8; j++) {
    const u = (W.L * (i + j / 8)) / n;
    for (const f of [1, -1]) { k.quad(W.P(u - w2, y + 0.22, 0.13 * f), W.P(u + w2, y + 0.22, 0.13 * f), W.P(u + w2 * 0.7, y + 0.86, 0.1 * f), W.P(u - w2 * 0.7, y + 0.86, 0.1 * f), { ...Lt, out: [W.n[0] * f, 0, W.n[2] * f], ao: 0.92 }); }
    for (const f of [1, -1]) k.quad(W.P(u + w2 * f, y + 0.22, -0.13), W.P(u + w2 * f, y + 0.22, 0.13), W.P(u + w2 * 0.7 * f, y + 0.86, 0.1), W.P(u + w2 * 0.7 * f, y + 0.86, -0.1), { ...Lt, out: [W.u[0] * f, 0, W.u[2] * f], ao: 0.7 });
  }
}

function* terrace(k) {
  const p = podium, st = stairs, yb = G0 - 1.4, fl = { col: PAL.stoneL, ex: ST.smooth };
  // קירות הפודיום: קשתות עיוורות וקירות תומכים
  const seg = function* (a, b, n) {
    const W0 = k.plane(a, b), ops = [];
    for (let i = 0; i < n; i++) ops.push({ u: (W0.L * (i + 0.5)) / n, w: Math.min(4.2, W0.L / n - 2.2), y0: G0 + 0.7, ys: G0 + 2.5, d: 0.5, trim: 0.38, trimOut: 0.16, fill: 'blind', seg: 10, noSill: true });
    yield;
    const W = k.wall(a, b, yb, F - 0.35, ops, D);
    yield;
    for (let i = 0; i <= n; i++) { const u = Math.min(W.L - 0.7, Math.max(0.7, (W.L * i) / n)); k.lump(W, u, yb, 0.7, F - 0.35 - yb, 0.5, D); }
    band(k, W, 0, W.L, yb, 1.9, 0.62, { col: PAL.plinth, ex: ST.smooth });
    band(k, W, 0, W.L, F - 0.4, 0.4, 0.55);
  };
  for (const m of [-1, 1]) {
    yield* seg(m > 0 ? [st.v + 1, p.s1] : [-p.v, p.s1], m > 0 ? [p.v, p.s1] : [-st.v - 1, p.s1], 4);
    yield;
    yield* seg(m > 0 ? [p.v, p.s1] : [-p.v, p.s0], m > 0 ? [p.v, p.s0] : [-p.v, p.s1], 14);
    yield;
    balustrade(k, m > 0 ? [st.v + 1.3, p.s1 - 0.1] : [-p.v + 0.1, p.s1 - 0.1], m > 0 ? [p.v - 0.1, p.s1 - 0.1] : [-st.v - 1.3, p.s1 - 0.1], F, { balls: 1 });
    yield;
    balustrade(k, m > 0 ? [p.v - 0.1, p.s1 - 0.1] : [-p.v + 0.1, p.s0], m > 0 ? [p.v - 0.1, p.s0] : [-p.v + 0.1, p.s1 - 0.1], F, { balls: 2 });
    yield;
  }
  yield* seg([p.v, p.s0], [-p.v, p.s0], 12); balustrade(k, [p.v, p.s0 + 0.1], [-p.v, p.s0 + 0.1], F, { balls: 2 });
  yield;
  // רצפת הפודיום: שדות אבן בהירה ורצועות כהות (מחולק — לאור האפוי)
  const fq = (v0, v1, s0, s1, c = PAL.stoneL, y = F, nl = null) => { const nv = Math.max(1, Math.round((v1 - v0) / 12)), ns = Math.max(1, Math.round((s1 - s0) / 12)); for (let i = 0; i < nv; i++) for (let j = 0; j < ns; j++) { const a = v0 + ((v1 - v0) * i) / nv, b = v0 + ((v1 - v0) * (i + 1)) / nv, c0 = s0 + ((s1 - s0) * j) / ns, d = s0 + ((s1 - s0) * (j + 1)) / ns; k.quad([a, y, c0], [b, y, c0], [b, y, d], [a, y, d], { ...fl, col: c, ex: ST.smooth, out: [0, 1, 0], ao: 0.92, ...(nl != null ? { nl } : { nl: 0.34 }) }); } };
  fq(-p.v, p.v, portico.s1, p.s1); fq(-p.v, -portico.v, wing.s1, portico.s1); fq(portico.v, p.v, wing.s1, portico.s1); fq(-p.v, -wing.v1, p.s0, wing.s1); fq(wing.v1, p.v, p.s0, wing.s1); fq(-wing.v1, wing.v1, p.s0, wing.s0);
  fq(-portico.v, portico.v, hall.s1 - 1.3, portico.s1, [PAL.stoneL[0] * 0.95, PAL.stoneL[1] * 0.93, PAL.stoneL[2] * 0.88], F + 0.005, 0.62);
  for (const [v0, v1, s0, s1] of [[-p.v + 1.5, p.v - 1.5, 54.0, 54.5], [-p.v + 1.5, p.v - 1.5, 47.4, 47.9], [-14, -13.4, 47.9, 54], [13.4, 14, 47.9, 54], [-3.6, -3.1, 47.9, 54], [3.1, 3.6, 47.9, 54]]) fq(v0, v1, s0, s1, PAL.plinth, F + 0.02);
  // מדרגות: שני גרמים ומשטח
  const riser = { col: PAL.stoneD, ex: ST.smooth }, tread = { col: PAL.stoneD.map((x) => x * 1.16), ex: ST.smooth }, N = 18, [l0, l1] = st.landing;
  const flight = (sA, sB, yA) => {
    const h = p.h / 2 / N, t = (sA - sB) / N;
    for (let i = 0; i < N; i++) {
      const y = yA + i * h, s = sA - i * t;
      for (const [a, b] of [[-st.v, -st.v / 3], [-st.v / 3, st.v / 3], [st.v / 3, st.v]]) {
        k.quad([a, y, s], [b, y, s], [b, y + h, s], [a, y + h, s], { ...riser, out: [0, 0, 1], ao: [0.72, 0.72, 0.95, 0.95], nl: 0.3 });
        k.quad([a, y + h, s], [b, y + h, s], [b, y + h, s - t], [a, y + h, s - t], { ...tread, out: [0, 1, 0], ao: [1.04, 1.04, 0.86, 0.86], nl: 0.26 });
      }
    }
  };
  flight(st.s1, l1, G0); fq(-st.v, st.v, l0, l1, PAL.stoneL, G0 + 3); flight(l0, st.s0, G0 + 3);
  yield;
  // מאחזי יד מפליז באמצע המדרגות
  for (const v of [-st.v / 3, st.v / 3]) for (const [sa, sb, y] of [[st.s1, l1, G0], [l1, l0, G0 + 3], [l0, st.s0, G0 + 3]]) {
    const y2 = sa === l1 ? y : y + 3, W = k.plane([v, sa], [v, sb]), c = { col: PAL.gold, ex: ST.gold, nl: 0.6 };
    for (const f of [1, -1]) k.quad(W.P(0, y + 0.95, 0.04 * f), W.P(W.L, y2 + 0.95, 0.04 * f), W.P(W.L, y2 + 1.04, 0.04 * f), W.P(0, y + 1.04, 0.04 * f), { ...c, out: [W.n[0] * f, 0, W.n[2] * f] });
    k.quad(W.P(0, y + 1.04, 0.05), W.P(W.L, y2 + 1.04, 0.05), W.P(W.L, y2 + 1.04, -0.05), W.P(0, y + 1.04, -0.05), { ...c, out: [0, 1, 0] });
    for (let i = 0; i <= 3; i++) { const u = (W.L * i) / 3, yy = y + ((y2 - y) * i) / 3; k.cyl(v, sa + (sb - sa) * (i / 3), yy, yy + 1.0, 0.035, 0.035, 4, c); void u; }
  }
  // לחיי המדרגות: קיר מדורג עם פנסים
  for (const m of [-1, 1]) {
    const v0 = m > 0 ? st.v : -st.v - 1.3, v1 = v0 + 1.3;
    k.box(v0, v1, l1 - 0.1, st.s1 + 1.2, yb, G0 + 1.3, D); k.box(v0 - 0.15, v1 + 0.15, l1 - 0.1, st.s1 + 1.35, G0 + 1.3, G0 + 1.6, Lt);
    k.box(v0, v1, st.s0 - 0.8, l1 - 0.1, yb, G0 + 4.1, D); k.box(v0 - 0.15, v1 + 0.15, st.s0 - 0.8, l1 + 0.05, G0 + 4.1, G0 + 4.4, Lt);
    k.box(v0 - 0.1, v1 + 0.1, st.s0 - 1.4, st.s0 + 0.6, yb, F + 1.25, D); k.box(v0 - 0.3, v1 + 0.3, st.s0 - 1.6, st.s0 + 0.8, F + 1.25, F + 1.6, Lt);
    lampPost(k, (v0 + v1) / 2, st.s0 - 0.4, F + 1.6, 2.6, 0.7); lampPost(k, (v0 + v1) / 2, l1 + 0.7, G0 + 4.4 - 0.0, 2.4, 0.6); lampPost(k, (v0 + v1) / 2, st.s1 + 0.6, G0 + 1.6, 2.4, 0.6);
    // אדניות אבן עם שיחים על הפודיום, מול האגפים
    for (const v of [28.5, 36, 43.5]) planter(k, m * v, 50.4, F, 1.5);
  }
  yield;
}
function bush(k, v, y, s, r, c = PAL.green) { k.ball(v, y, s, r, 8, 5, { col: c, ex: 0, nl: 0.1 }); }
function planter(k, ...a) { k.fine(() => planter_(k, ...a)); }
function planter_(k, v, s, y, r) {
  k.box(v - r, v + r, s - r, s + r, y, y + 0.75, Lt); k.box(v - r - 0.12, v + r + 0.12, s - r - 0.12, s + r + 0.12, y + 0.75, y + 0.95, Lt);
  k.quad([v - r + 0.1, y + 0.97, s - r + 0.1], [v + r - 0.1, y + 0.97, s - r + 0.1], [v + r - 0.1, y + 0.97, s + r - 0.1], [v - r + 0.1, y + 0.97, s + r - 0.1], { col: PAL.earth, k: K.PLAIN, ex: 0, out: [0, 1, 0], nl: 0.1 });
  for (const [a, b, q] of [[0, 0, 0.95], [-0.6, 0.5, 0.6], [0.6, -0.45, 0.62], [0.55, 0.6, 0.5], [-0.55, -0.6, 0.55]]) bush(k, v + a * r, y + 1.05 + q * 0.45, s + b * r, q * r * 0.72, [PAL.green[0] * (0.8 + q * 0.3), PAL.green[1] * (0.8 + q * 0.3), PAL.green[2]]);
}

function* square(k) {
  // עיטור הריצוף: שדרת הכניסה, מסגרת ומדליון גיאומטרי של 12 קרניים (על הקרקע: 7 ס"מ מעל הריצוף של העיר)
  const Hh = (v, s) => { const p = toWorld(v, s); return k.H(p[0], p[1]) + 0.2; };
  const strip = (v0, v1, s0, s1, c) => { const nv = Math.max(1, Math.ceil((v1 - v0) / 8)), ns = Math.max(1, Math.ceil((s1 - s0) / 8)); for (let i = 0; i < nv; i++) for (let j = 0; j < ns; j++) { const a = v0 + ((v1 - v0) * i) / nv, b = v0 + ((v1 - v0) * (i + 1)) / nv, q = s0 + ((s1 - s0) * j) / ns, d = s0 + ((s1 - s0) * (j + 1)) / ns; k.quad([a, Hh(a, q), q], [b, Hh(b, q), q], [b, Hh(b, d), d], [a, Hh(a, d), d], { col: c, ex: ST.smooth, out: [0, 1, 0], nl: 0.1, ao: 0.95 }); } };
  const A = plaza.s1 - 1.6, B = stairs.s1 + 0.4;
  for (const m of [-1, 1]) { strip(m * 9.3 - 0.35, m * 9.3 + 0.35, B, A, PAL.plinth); strip(m * 26 - 0.3, m * 26 + 0.3, B + 1.6, A, PAL.plinth); strip(m * 40 - 0.25, m * 40 + 0.25, B, A, PAL.plinth); }
  for (const s of [B + 1.4, A]) for (const [a, b] of [[-40, -9.65], [9.65, 40]]) strip(a, b, s - 0.3, s + 0.3, PAL.plinth);
  const cs = (A + B) / 2 + 0.5, n = 48, W = (r, t) => { const v = Math.cos(t) * r, s = cs + Math.sin(t) * r; return [v, Hh(v, s), s]; };
  for (const [r0, r1, c] of [[8.2, 8.8, ROSE], [5.0, 5.3, PAL.plinth], [1.4, 1.8, ROSE]]) for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2, b = ((i + 1) / n) * Math.PI * 2; k.quad(W(r0, a), W(r0, b), W(r1, b), W(r1, a), { col: c, ex: ST.smooth, out: [0, 1, 0], nl: 0.1, ao: 0.95 }); }
  for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2, h = Math.PI / 24; k.quad(W(1.8, a), W(4.6, a - h), W(8.2, a), W(4.6, a + h), { col: i % 2 ? PAL.stoneL : ROSE, ex: ST.smooth, out: [0, 1, 0], nl: 0.1, ao: 1 }); }
  yield;
  yield;
  // עמודוני המחסום, החומה הנמוכה, עמודי שער
  for (const v of bollards()) { const y = Hh(v, lot.s1) - 0.2; k.cyl(v, lot.s1, y, y + 0.85, 0.19, 0.16, 8, Lt); k.ball(v, y + 0.92, lot.s1, 0.2, 6, 4, { col: PAL.stoneL, ex: 1, nl: 0.2 }); }
  const low = (a, b) => {
    const W0 = k.plane(a, b), m = Math.max(1, Math.round(W0.L / 9));
    for (let i = 0; i < m; i++) {
      const u0 = (W0.L * i) / m, u1 = (W0.L * (i + 1)) / m, p0 = W0.P(u0, 0), p1 = W0.P(u1, 0), y0 = Hh(p0[0], p0[2]), y1 = Hh(p1[0], p1[2]);
      for (const f of [1, -1]) k.quad(W0.P(u0, y0 - 0.8, 0.3 * f), W0.P(u1, y1 - 0.8, 0.3 * f), W0.P(u1, y1 + 1.0, 0.3 * f), W0.P(u0, y0 + 1.0, 0.3 * f), { ...D, out: [W0.n[0] * f, 0, W0.n[2] * f], ao: [0.75, 0.75, 1, 1] });
      k.quad(W0.P(u0, y0 + 1.0, 0.4), W0.P(u1, y1 + 1.0, 0.4), W0.P(u1, y1 + 1.0, -0.4), W0.P(u0, y0 + 1.0, -0.4), { ...Lt, out: [0, 1, 0], ao: 1.05 });
      k.box(p0[0] - 0.45, p0[0] + 0.45, p0[2] - 0.45, p0[2] + 0.45, y0 - 0.8, y0 + 1.4, Lt); k.ball(p0[0], y0 + 1.7, p0[2], 0.32, 8, 5, { col: PAL.stoneL, ex: 1, nl: 0.25 });
    }
  };
  yield;
  low([lot.v, lot.s0], [-lot.v, lot.s0]);
  for (const m of [-1, 1]) {
    const P = m > 0 ? [[lot.vFront, lot.s1], [lot.vFront, lot.sMid], [lot.v, lot.sMid], [lot.v, lot.s0]] : [[-lot.v, lot.s0], [-lot.v, lot.sMid], [-lot.vFront, lot.sMid], [-lot.vFront, lot.s1]];
    for (let i = 0; i < 3; i++) low(P[i], P[i + 1]);
    const y = Hh(m * lot.vFront, lot.s1);
    k.box(m * lot.vFront - 1, m * lot.vFront + 1, lot.s1 - 1, lot.s1 + 1, y - 0.8, y + 2.6, D); k.box(m * lot.vFront - 1.2, m * lot.vFront + 1.2, lot.s1 - 1.2, lot.s1 + 1.2, y + 2.6, y + 3.0, Lt); k.ball(m * lot.vFront, y + 3.7, lot.s1, 0.75, 12, 7);
    yield;
    // ערוגות עצי הזית, ספסלים ופנסים
    for (const s of [75.5, 84, 92.5]) {
      const yy = Hh(m * 36.5, s) - 0.1, r = 1.7;
      k.box(m * 36.5 - r, m * 36.5 + r, s - r, s + r, yy - 0.2, yy + 0.5, Lt);
      k.quad([m * 36.5 - r + 0.3, yy + 0.52, s - r + 0.3], [m * 36.5 + r - 0.3, yy + 0.52, s - r + 0.3], [m * 36.5 + r - 0.3, yy + 0.52, s + r - 0.3], [m * 36.5 - r + 0.3, yy + 0.52, s + r - 0.3], { col: PAL.earth, k: K.PLAIN, ex: 0, out: [0, 1, 0], nl: 0.05 });
      if (s < 90) bench(k, m * 32.2, s + 4.2, Hh(m * 32.2, s + 4.2) - 0.03, m);
    }
    for (const s of [79.7, 96.5]) lampPost(k, m * 14, s, Hh(m * 14, s) - 0.05, 4.2, 0.62);
  }
  yield;
}
function bench(k, ...a) { k.fine(() => bench_(k, ...a)); }
function bench_(k, v, s, y, m) {
  const w = { col: PAL.wood, k: K.PLAIN, ex: 0, nl: 0.1 };
  for (const q of [-0.85, 0.85]) k.box(v - 0.28, v + 0.28, s + q - 0.09, s + q + 0.09, y, y + 0.42, Lt);
  for (const q of [-0.18, 0.02, 0.22]) k.box(v + q - 0.08, v + q + 0.08, s - 1.1, s + 1.1, y + 0.42, y + 0.48, w);
  for (const q of [0.62, 0.84]) k.box(v + m * 0.32 - 0.03, v + m * 0.32 + 0.03, s - 1.1, s + 1.1, y + q, y + q + 0.14, w);
}

const FINE = 95; // מ' משפת הבניין: מעבר לזה הפרטים הקטנים (זיזים, עמודוני מעקה, פנסים, ספסלים) לא מצוירים
export async function createExterior({ env, ctx, api, call, doorAmount }) {
  const g = new Geo(1 << 17), small = new Geo(1 << 16);
  LEAF.g = new Geo(4096); LEAF.list = [];
  const t0 = performance.now();
  let work = 0, maxSlice = 0;
  // הבנייה בפרוסות — עד המועד של כל פריים (core/idle.js); ואז המאפיינים (buildSteps) באותה דרך
  const drain = (it) => new Promise((res, rej) => {
    const fn = (deadline) => {
      try {
        const a = performance.now();
        let r;
        do { r = it.next(); } while (!r.done && performance.now() < deadline);
        const ms = performance.now() - a; work += ms; if (ms > maxSlice) maxSlice = ms;
        if (r.done) { res(r.value); return false; }
        return true;
      } catch (e) { rej(e); return false; }
    };
    if (ctx.defer) ctx.defer(fn, { key: 'synagogue-ext', maxWaitMs: 60 }); else while (fn(Infinity)) { /* */ }
  });
  Kit.prototype.H = env.H;
  await drain(build(g, small));
  // ארבע רשתות (שני חצאים, הפרטים הקטנים וכנפי הדלתות), אחת בכל פריים — שההעלאה לכרטיס (~10 מ"ב) לא תהיה בפריים אחד
  const meshes = [], view = (src, a, b) => ({ p: src.p.subarray(a * 3, b * 3), n: src.n.subarray(a * 3, b * 3), c: src.c.subarray(a * 3, b * 3), f: src.f.subarray(a * 2, b * 2), q: src.q.subarray(a * 4, b * 4), count: b - a });
  const leaf = LEAF.g, half = Math.round(g.count / 6) * 3;
  for (const v of [view(g, 0, half), view(g, half, g.count), view(small, 0, small.count), view(leaf, 0, leaf.count)]) {
    const m = new THREE.Mesh(await drain(Geo.prototype.buildSteps.call(v)), env.mats.facade);
    m.name = 'synagogue-exterior-' + meshes.length;
    m.matrixAutoUpdate = false;
    m.castShadow = false; m.receiveShadow = true; m.userData.tcShadowSet = true;
    call('render', 'add', m); meshes.push(m); // render.add סורק את הרשת (צללים, גרסאות חומר) — לכן רק כשהיא מוכנה
    await new Promise((r) => setTimeout(r, 0));
  }
  const syncShadow = () => { const on = call('render', 'quality') !== 'low'; meshes[0].castShadow = meshes[1].castShadow = on; };
  syncShadow();
  const tris = Math.round((g.count + small.count) / 3), mainTris = Math.round(g.count / 3), builtMs = Math.round(performance.now() - t0);
  let crowd = null, dead = false;
  import('./crowd.js').then((c) => { if (!dead) crowd = c.createCrowd({ ctx, call, env }); }).catch(() => { /* בלי קהל */ });
  // הדלתות: השחקן (walkDoor) או מתפלל שמתקרב. נפתחות החוצה
  const am = [0, 0, 0], last = [], base = { p: leaf.p.slice(0, leaf.count * 3), n: leaf.n.slice(0, leaf.count * 3) };
  const EASE = 2.6;
  let n = 0, full0 = null;
  return {
    step(dt) {
      if (crowd) crowd.step(dt);
      const pl = doorAmount ? doorAmount() : null;
      for (let i = 0; i < 3; i++) { const w = Math.max(pl ? pl[i] : 0, crowd && crowd.nearDoor(i) ? 1 : 0); am[i] += Math.max(-EASE * dt, Math.min(EASE * dt, w - am[i])); }
    },
    frame(night, t, cam, dt) {
      if (++n % 60 === 0) syncShadow();
      const d = Math.hypot(cam.x - SYN.C[0], cam.z - SYN.C[1]) - 60, full = d < (full0 ? FINE + 10 : FINE);
      if (full !== full0) { full0 = full; meshes[2].visible = meshes[3].visible = full; }
      if (full) swingDoors(meshes[3], base, am, last); if (crowd) crowd.frame(night, t, cam, dt); },
    stats: () => ({ tris, mainTris, fine: full0, builtMs, workMs: Math.round(work), maxSlice: Math.round(maxSlice * 10) / 10, crowd: crowd ? crowd.stats() : null }),
    crowd: () => crowd,
    dispose() { dead = true; if (crowd) crowd.dispose(); for (const m of meshes) { call('render', 'remove', m); m.geometry.dispose(); } },
  };
}
