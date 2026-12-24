// בית הכנסת הגדול — הגוש הפשוט: נכנס לשכבת הקירות של האריח (0 קריאות ציור נוספות), נראה מכל מרחק ומטיל את הצל ב-low.
// כל נפח מכווץ מעט (E) מהחזית המפורטת (exterior.js), כך שכשהיא נטענת היא מכסה אותו בלי הבהוב ובלי החלפה.
// כאן גם: ההתנגשות (קירות, מעקות, עמודוני המחסום) והמדרגות/הרצפות שאפשר ללכת עליהן.
import { col } from '../geo.js';
import { K } from '../materials.js';
import { SYN, F, G0, toWorld } from './layout.js';
import { Kit, ST } from './kit.js';

export const PAL = {
  stone: col('#DEC08C'), stoneL: col('#EBD5A8'), stoneD: col('#CBA972'), plinth: col('#A98858'),
  roof: col('#8E8672'), roofD: col('#6E695C'), gold: col('#E2A936'), wood: col('#7A4A2A'), woodD: col('#55321C'), iron: col('#2B2622'),
  lamp: col('#D98A3A'), green: col('#4E6B35'), earth: col('#6B5237'),
};
const E = 1.1;   // כיווץ הגוש מאחורי החזית
export const BAYS = {
  side: [-22.5, -13.5, -4.5, 4.5, 13.5, 22.5],              // חלונות האולם העליונים (s)
  north: [-16.5, -8.25, 0, 8.25, 16.5],
  wing: [-24.5, -15.5, -6.5, 2.5, 11.5, 19.5],
};

export function buildMassing(env) {
  const p0 = toWorld(0, 0), g = env.geo(p0[0], p0[1], 'walls'), n0 = g.count;
  const k = new Kit(g);
  k.gold = PAL.gold; k.col = PAL.stone;
  const { hall, attic, tower, wing, portico, podium, stairs } = SYN;
  const S = { col: PAL.stone, ex: ST.ashlar }, Lt = { col: PAL.stoneL, ex: ST.smooth }, yb = G0 - 1.5;
  const roof = { col: PAL.roof, k: K.ROOF, ex: 0, nl: 0 };
  // חלון שטוח על קיר הגוש
  const win = (a, b, list) => { const W = k.plane(a, b); for (const q of list) k.pane(W, { glow: 1, ...q }, 0.06, { col: [1, 1, 1], ex: ST.glass, ao: 1 }, 6); };

  // פודיום ומדרגות
  k.box(-podium.v + 0.3, podium.v - 0.3, podium.s0 + 0.3, podium.s1 - 0.3, yb, F - 0.12, { ...S, col: PAL.stoneD });
  const st = stairs;
  k.quad([-st.v, G0 - 0.8, st.s1], [st.v, G0 - 0.8, st.s1], [st.v, F - 0.8, st.s0], [-st.v, F - 0.8, st.s0], { ...Lt, out: [0, 1, 0.5], ao: 0.9 });
  // האולם
  const Y1 = F + hall.h;
  k.box(-hall.v + E, hall.v - E, hall.s0 + E, hall.s1 - E, F, Y1, { ...S, skip: 'Y' });
  k.quad([-hall.v, Y1 + 0.3, hall.s0], [hall.v, Y1 + 0.3, hall.s0], [hall.v, Y1 + 0.3, hall.s1], [-hall.v, Y1 + 0.3, hall.s1], { ...roof, out: [0, 1, 0] });
  k.skirt([-hall.v, hall.v, hall.s0, hall.s1], [[0.3, Y1 - 1.1, 0.7], [0.75, Y1 - 0.4], [0.75, Y1 + 0.1], [-0.1, Y1 + 0.1]], Lt);
  k.parapet([-hall.v + 0.1, hall.v - 0.1, hall.s0 + 0.1, hall.s1 - 0.1], 0.9, Y1 + 0.1, Y1 + 2.0, S);
  k.merlons([-hall.v + 0.1, hall.v - 0.1, hall.s0 + 0.1, hall.s1 - 0.1], Y1 + 2.0, { far: true, o: S });
  for (const m of [-1, 1]) {
    const a = m > 0 ? [hall.v - E, hall.s1] : [-hall.v + E, hall.s0], b = m > 0 ? [hall.v - E, hall.s0] : [-hall.v + E, hall.s1];
    win(a, b, BAYS.side.map((s) => ({ u: m > 0 ? hall.s1 - s : s - hall.s0, w: 4.0, y0: F + 19.5, ys: F + 25.2 })));
  }
  win([hall.v, hall.s0 + E], [-hall.v, hall.s0 + E], BAYS.north.map((v) => ({ u: hall.v - v, w: 4.4, y0: F + 7, ys: F + 23 })));
  // הגוש המרכזי המורם (חלונות הגג) והכותרת בחזית
  k.box(-15 + 0.5, 14.5, -17.5, 19.5, Y1, F + 40.2, { ...S, skip: 'Y' });
  k.quad([-15, F + 40.3, -18], [15, F + 40.3, -18], [15, F + 40.3, 20], [-15, F + 40.3, 20], { ...roof, out: [0, 1, 0] });
  k.merlons([-15, 15, -18, 20], F + 40.2, { far: true, o: S, w: 2.2, h: 1.4, t: 0.9, gap: 1.5 });
  for (const m of [-1, 1]) win(m > 0 ? [14.5, 20] : [-14.5, -18], m > 0 ? [14.5, -18] : [-14.5, 20], [5.5, 12.2, 18.9, 25.6, 32.3].map((u) => ({ u, w: 2.8, y0: F + 33.4, ys: F + 36.4 })));
  for (const [hw, y0, y1] of GABLE) k.box(-hw + 0.4, hw - 0.4, hall.s1 - 2.0, hall.s1 - 1.15, F + y0, F + y1 - 0.2, S);
  { // החלון העגול (מאחורי הרוזטה של החזית)
    const W = k.plane([-10, hall.s1 - 1.15], [10, hall.s1 - 1.15]), r = 3.6, y = F + 35.4, n = 12;
    for (let i = 0; i < n; i++) { const A = (i / n) * Math.PI * 2, B = ((i + 1) / n) * Math.PI * 2, p = (t, q) => W.P(10 + Math.cos(t) * q, y + Math.sin(t) * q, 0.06), u = (t) => [Math.cos(t) * r, Math.sin(t) * r]; k.quad(p(A, r), p(B, r), p(B, 0), p(A, 0), { col: [1, 1, 1], ex: ST.glass, out: W.n, nl: 1, uv: [u(A), u(B), [0, 0], [0, 0]] }); }
  }
  // מגדלי הפינה
  for (const [tv, ts] of towers()) {
    const h = tower.half - 0.5, yt = F + tower.h;
    k.box(tv - h, tv + h, ts - h, ts + h, F - 0.1, yt, { ...S, skip: 'Y' });
    k.skirt([tv - tower.half, tv + tower.half, ts - tower.half, ts + tower.half], [[0.0, yt - 1.4, 0.7], [0.5, yt - 0.6], [0.5, yt - 0.1], [-0.3, yt - 0.1], [-0.3, yt + 0.9]], Lt);
    k.merlons([tv - tower.half + 0.4, tv + tower.half - 0.4, ts - tower.half + 0.4, ts + tower.half - 0.4], yt + 0.9, { far: true, o: S, w: 1.8, h: 1.3, t: 0.8, gap: 1.2 });
    spire(k, tv, ts, yt, 0.25, true);
    const w = tower.half - 0.5;
    for (const [a, b] of [[[tv - w, ts + w], [tv + w, ts + w]], [[tv + w, ts + w], [tv + w, ts - w]], [[tv - w, ts - w], [tv - w, ts + w]], [[tv + w, ts - w], [tv - w, ts - w]]]) win(a, b, [{ u: w, w: 1.7, y0: F + 32.0, ys: F + 35.0 }]);
  }
  // האגפים
  for (const m of [-1, 1]) {
    const [a, b] = m > 0 ? [wing.v0, wing.v1 - E] : [-wing.v1 + E, -wing.v0], yw = F + wing.h;
    k.box(a, b, wing.s0 + E, wing.s1 - E, F, yw, { ...S, skip: m > 0 ? 'vY' : 'VY' });
    const r = m > 0 ? [wing.v0, wing.v1, wing.s0, wing.s1] : [-wing.v1, -wing.v0, wing.s0, wing.s1], sd = m > 0 ? 'NES' : 'NWS';
    k.quad([r[0], yw + 0.2, r[2]], [r[1], yw + 0.2, r[2]], [r[1], yw + 0.2, r[3]], [r[0], yw + 0.2, r[3]], { ...roof, out: [0, 1, 0] });
    k.skirt(r, [[0.2, yw - 0.9, 0.7], [0.55, yw - 0.3], [0.55, yw], [-0.1, yw], [-0.1, yw + 1.1]], { ...Lt, sides: sd });
    k.merlons([r[0] + 0.1, r[1] - 0.1, r[2] + 0.1, r[3] - 0.1], yw + 1.1, { far: true, o: S, w: 2.0, h: 1.2, t: 0.9, gap: 1.6, sides: sd });
    win(m > 0 ? [wing.v1 - E, wing.s1] : [-wing.v1 + E, wing.s0], m > 0 ? [wing.v1 - E, wing.s0] : [-wing.v1 + E, wing.s1], BAYS.wing.map((s) => ({ u: m > 0 ? wing.s1 - s : s - wing.s0, w: 3.2, y0: F + 3.6, ys: F + 11 })));
  }
  // האכסדרה: מסגרת (עמודים וקורה) — הקשתות פתוחות
  const pv = portico.v, ps = portico.s1, yp = F + portico.h;
  for (const [a, b] of [[-pv + 0.3, -17.7], [-8.3, -5.1], [5.1, 8.3], [17.7, pv - 0.3]]) k.box(a, b, ps - 1.5, ps - 0.35, F, F + 18, S);
  k.box(-pv + 0.3, pv - 0.3, hall.s1 - E, ps - 0.35, F + 17.6, yp, { ...S, skip: 'Ysb' });
  k.quad([-pv, yp + 0.1, hall.s1], [pv, yp + 0.1, hall.s1], [pv, yp + 0.1, ps], [-pv, yp + 0.1, ps], { ...roof, out: [0, 1, 0] });
  k.skirt([-pv, pv, hall.s1, ps], [[0.2, yp - 1, 0.7], [0.6, yp - 0.4], [0.6, yp], [-0.1, yp], [-0.1, yp + 1.2]], { ...Lt, sides: 'EWS' });
  k.merlons([-pv + 0.1, pv - 0.1, hall.s1, ps - 0.1], yp + 1.2, { far: true, o: S, w: 2.2, h: 1.4, t: 0.9, gap: 1.6, sides: 'EWS' });
  for (const m of [-1, 1]) k.box(m > 0 ? pv - 1.4 : -pv + 0.35, m > 0 ? pv - 0.35 : -pv + 1.4, hall.s1, ps - 0.4, F, F + 18.3, S);
  // האולם מאחורי האכסדרה: הדלתות והחלונות שמעליהן (אור חם בלילה)
  win([-hall.v, hall.s1 - E], [hall.v, hall.s1 - E], [-13, 0, 13].map((v) => ({ u: hall.v + v, w: 4.4, y0: F + 9, ys: F + 13.4 })));

  collide(env, k);
  return { massTris: Math.round((g.count - n0) / 3) };
}

export const GABLE = [[13, 31, 37.4], [9.5, 37.4, 41.2], [6, 41.2, 43.8]];   // הכותרת המדורגת מעל החזית: חצי רוחב, מ-, עד-
export function towers() { const o = SYN.hall.v - SYN.tower.half + 1.2, a = SYN.hall.s1 - SYN.tower.half + 1.2; return [[-o, a], [o, a], [-o, -a], [o, -a]]; }
// ראש המגדל: פירמידה מדורגת נמוכה, צווארון וכדור מוזהב גדול
export function spire(k, v, s, y, e = 0, far = false) {
  const R = { col: PAL.stoneL, ex: ST.smooth };
  const steps = [[3.3, 0.5, 2.4], [2.6, 2.4, 3.6], [1.9, 3.6, 4.7], [1.2, 4.7, 5.7]];
  for (const [w, a, b] of steps) k.box(v - w + e, v + w - e, s - w + e, s + w - e, y + a, y + b - e, R);
  if (far) { k.ball(v, y + 6.9, s, 1.0, 6, 4); return; }
  k.cyl(v, s, y + 5.7, y + 6.1, 0.7, 0.45, 10, R);
  k.ball(v, y + 7.0, s, 1.12, 12, 8);
  k.cyl(v, s, y + 8.0, y + 9.4, 0.09, 0.03, 5, { col: PAL.gold, ex: ST.gold, nl: 0.8 });
}

// ---------- התנגשות ורצפות ----------
function collide(env, k) {
  const id = 'synagogue', tris = [];
  // קיר ישר (v0,s0)→(v1,s1): קופסאות קטנות (הקיר נטוי ~3.4° לצירי העולם) + משטח לקרן המצלמה
  const wallC = (v0, s0, v1, s1, t, y0, y1, extra = {}) => {
    const L = Math.hypot(v1 - v0, s1 - s0), n = Math.max(1, Math.ceil(L / 1.6)), hw = t / 2;
    const uv = (v1 - v0) / (L || 1), us = (s1 - s0) / (L || 1);
    for (let i = 0; i < n; i++) {
      const a = [v0 + ((v1 - v0) * i) / n, s0 + ((s1 - s0) * i) / n], b = [v0 + ((v1 - v0) * (i + 1)) / n, s0 + ((s1 - s0) * (i + 1)) / n];
      const q = [toWorld(a[0] - us * hw, a[1] + uv * hw), toWorld(a[0] + us * hw, a[1] - uv * hw), toWorld(b[0] - us * hw, b[1] + uv * hw), toWorld(b[0] + us * hw, b[1] - uv * hw)];
      const xs = q.map((p) => p[0]), zs = q.map((p) => p[1]);
      env.addCollider({ minX: Math.min(...xs), maxX: Math.max(...xs), minZ: Math.min(...zs), maxZ: Math.max(...zs), h: Math.max(3, y1 - y0), id: extra.rail ? undefined : id, y0, y1, ...extra });
    }
    const A = toWorld(v0, s0), B = toWorld(v1, s1);
    tris.push(A[0], y0, A[1], B[0], y0, B[1], B[0], y1, B[1], A[0], y0, A[1], B[0], y1, B[1], A[0], y1, A[1]);
  };
  const rect = (r, t, y0, y1, extra) => { const [a, b, c, d] = r; wallC(a, c, b, c, t, y0, y1, extra); wallC(b, c, b, d, t, y0, y1, extra); wallC(b, d, a, d, t, y0, y1, extra); wallC(a, d, a, c, t, y0, y1, extra); };
  const { hall, wing, portico, podium, stairs, lot, tower } = SYN, yb = G0 - 1;
  // המזהים של ארבעת הבניינים מנתוני העולם — כך העיר סופרת אותם והולכי הרגל יודעים שיש כאן בניין
  rect([-hall.v, hall.v, hall.s0, hall.s1], 1.6, F - 1, F + hall.h + 4, { id: SYN.ids.hall });
  rect([-hall.v + 1.4, hall.v - 1.4, hall.s0 + 1.4, hall.s1 - 1.4], 1.6, F - 1, F + 4);
  for (const [tv, ts] of towers()) rect([tv - tower.half, tv + tower.half, ts - tower.half, ts + tower.half], 1.2, F - 1, F + tower.h);
  for (const m of [-1, 1]) {
    const wid = { id: m > 0 ? SYN.ids.wingE : SYN.ids.wingW };
    wallC(m * wing.v1, wing.s0, m * wing.v1, wing.s1, 1.6, F - 1, F + wing.h, wid);
    wallC(m * wing.v0, wing.s0, m * wing.v1, wing.s0, 1.6, F - 1, F + wing.h);
    wallC(m * wing.v0, wing.s1, m * wing.v1, wing.s1, 1.6, F - 1, F + wing.h);
    // האכסדרה: קירות הצד והעמודים
    wallC(m * (portico.v - 0.7), portico.s0, m * (portico.v - 0.7), portico.s1, 1.6, F - 1, F + portico.h);
    wallC(m * 17.6, portico.s1 - 0.8, m * portico.v, portico.s1 - 0.8, 2.0, F - 1, F + portico.h, { id: SYN.ids.portico });
    wallC(m * 5.0, portico.s1 - 0.8, m * 8.4, portico.s1 - 0.8, 2.0, F - 1, F + portico.h);
    // מעקה הפודיום ולחיי המדרגות
    wallC(m * podium.v, podium.s0, m * podium.v, podium.s1, 0.7, yb, F + 1.0);
    wallC(m * stairs.v, podium.s1, m * podium.v, podium.s1, 0.7, yb, F + 1.0);
    wallC(m * (stairs.v + 0.4), stairs.s0, m * (stairs.v + 0.4), stairs.s1 + 0.6, 1.2, yb, F + 1.0);
  }
  wallC(-podium.v, podium.s0, podium.v, podium.s0, 0.7, yb, F + 1.0);
  // הגבול: חומה נמוכה סביב הגן, ועמודוני מחסום בצד הרחוב (ברגל עוברים ביניהם — רכב לא). rail — גם רכבים מתנגשים
  const R = { rail: true }, yl = G0 - 1.2, yh = G0 + 3.2;
  wallC(-lot.v, lot.s0, lot.v, lot.s0, 0.6, yl, yh, R);
  for (const m of [-1, 1]) {
    wallC(m * lot.v, lot.s0, m * lot.v, lot.sMid, 0.6, yl, yh, R);
    wallC(m * lot.v, lot.sMid, m * lot.vFront, lot.sMid, 0.6, yl, yh, R);
    wallC(m * lot.vFront, lot.sMid, m * lot.vFront, lot.s1, 0.6, yl, yh, R);
  }
  for (const v of bollards()) { const [x, z] = toWorld(v, lot.s1); env.addCollider({ minX: x - 0.24, maxX: x + 0.24, minZ: z - 0.24, maxZ: z + 0.24, h: 3, y0: yl, y1: yh, rail: true }); }
  env.addColliderTris(tris, id);

  // רצפות ("סיפונים"): הרחבה, המדרגות (שני גרמים ומשטח ביניים), הפודיום מסביב לבניין והאכסדרה
  const deck = (v0, s0, v1, s1, ya, yb2, w) => { const a = toWorld(v0, s0), b = toWorld(v1, s1); env.addDeck({ ei: -1, ax: a[0], az: a[1], bx: b[0], bz: b[1], ya, yb: yb2, w, ext: false, synagogue: true }); };
  const HD = (v, s) => { const p = toWorld(v, s); return env.H(p[0], p[1]) + 0.13; };
  const w = 3.3, [l0, l1] = stairs.landing, ym = (F + G0) / 2;
  for (let v = -stairs.v + w; v <= stairs.v - w + 0.01; v += (2 * (stairs.v - w)) / 8) {
    deck(v, stairs.s1, v, l1, G0, ym, w); deck(v, l1, v, l0, ym, ym, w); deck(v, l0, v, stairs.s0, ym, F, w);
  }
  // כל הריצוף עד הקירות והמעקה, בלי פסים פתוחים ביניהם: מי שדורך בפס כזה נופל 6 מ' (tests/world/synagogue_floor.mjs)
  for (const s of [47.6, 50.4, 53.7]) deck(-podium.v + 1, s, podium.v - 1, s, F, F, 2);
  deck(-19, 41, 19, 41, F, F, 5.2);
  for (const m of [-1, 1]) { deck(m * 45.7, podium.s0 + 2, m * 45.7, 48, F, F, 4.5); deck(m * 35.6, 25, m * 35.6, 48, F, F, 6.4); deck(m * 35.6, -40, m * 35.6, -31, F, F, 6.4); deck(m * 25, 38, m * 25, 47, F, F, 4.3); }
  deck(-46, -40, 46, -40, F, F, 4.2);
  for (let v = -42; v <= 42; v += 6) deck(v, 95, v, stairs.s1 + 4.2, HD(v, 95), HD(v, stairs.s1 + 4.2), 4.2);
}
export function bollards() { const out = [], n = 54; for (let i = 0; i <= n; i++) out.push(-SYN.lot.vFront + (2 * SYN.lot.vFront * i) / n); return out; }
