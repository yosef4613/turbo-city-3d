// בית השחקן — הפנים: נבנה רק כשנכנסים (ומשוחרר ביציאה), לבניין הראשי של רמת החוץ, בעיצוב של רמת הפנים.
// r4-gfx-inside2: הבונה המהיר והחומר של home/inside.js (interior_surf — בלי אורות חיים), ואור אפוי לכל קומה: מנורות, צל מגע לכל
// רהיט, קירות ואור יום מכל חלון (כתם שמש על הרצפה). כל קיר נבנה מהצד של החדר (rooms8.js) — צבע, חיפוי, פנל וכרכוב משלו.
// לכל קומה: רצפות לפי סוג החדר, תקרה ומנורות, קירות ופתחים, חלונות (אותם פתחים של המעטפת, layout.openings) עם מסגרת, אדן ווילון,
// מדרגות, וכל הריהוט של המחולל (plan8.js), ומה שעל הקירות. מחזיר גם את מה שההליכה צריכה: משטחים, קירות (קטעים), רהיטים (מלבנים) ונקודות הפעולה.
import { K } from '../geom.js';
import { createBake } from '../../../shared/interior_surf.js';
import { createInside, bakeFloors, bakeData, freeScratch, S, hex, mul, mix } from '../inside.js';
import { gen, WT, label, EXT_IN } from './plan8.js';
import { placeItem, kitchenStyle } from './furniture8.js';
import { sidesOf, spans, cover, trim, onWall } from './rooms8.js';
import * as Pr from '../props.js';
import { planKeep, clock as keepClock, bread as keepBread } from './keep8.js';
import { WALL_T } from './layout.js';
import { applyMine, planOf } from '../mine/layout.js'; // מה שהשחקן קנה והזיז
import { drawPiece } from '../mine/pieces.js';
import { piece } from '../../../shared/furnish.js';

const TILE_ROOMS = new Set(['wet', 'kitchen', 'storage', 'entry']);
const SB = { bottom: true }, SN = { nz: true }, FR = { nz: true, px: true, nx: true, bottom: true }, VT = { nz: true, top: true, bottom: true };
const TABLE = /^table/;
const rect = (r) => r.t === 'balcony' || r.t === 'terrace';

// site — בניין מ-layout, hb — גובה הרצפה (מקומי), t — רמת הפנים, own — כלי הבית שיוסף קנה (מזהים, keep8.js), fishWall — להשאיר קיר לשיאי הדיג
// mine — מה שהשחקן עשה (home/mine): { wins: [{ t — דרגה, p — הדמות, on }] } לארונות הגביעים
export function buildInterior8(site, hb, t, own = [], fishWall = false, deco = null, mine = null) {
  const fh = site.fh, nf = site.nf;
  const toL = (x, y) => [site.x0 + x, site.z0 + y];
  const floors = [], actions = [], seats = [], open = [], meshes = []; // רשת לכל קומה — מציירים רק את הקומה שבה נמצאים (ומה שרואים מבעד למדרגות)
  let tris = 0;
  // מהלכי המדרגות: קומה f → f+1. בבית של 3 קומות המהלך השני במסלול צמוד (מעלה הפוך) — מדרגות "חוזרות"
  const flights = [];
  if (site.st) for (let f = 0; f < nf - 1; f++) {
    const [sx, sy, sw, sl] = site.st, off = f * (sw + 0.12);
    flights.push({ f, x0: sx + off, x1: sx + off + sw, y0: sy, y1: sy + sl, up: f % 2 === 0 ? 'N' : 'S' });
  }
  const Bk = createBake({ x0: site.x0 - 0.5, z0: site.z0 - 0.5, x1: site.x1 + 0.5, z1: site.z1 + 1.8, floors: bakeFloors(floorsY(hb, fh, nf)), cell: 0.15 });
  // פריטים שחוסמים מהלך מדרגות (בבית של 3 קומות) — לא נבנים
  const blocked = (it, f) => flights.some((q) => (q.f === f || q.f === f - 1) && it.x0 < q.x1 && it.x1 > q.x0 && it.y0 < q.y1 + 0.6 && it.y1 > q.y0 - 0.6) && it.k !== 'rug' && it.k !== 'mat';
  const gens = Array.from({ length: nf }, (_, f) => gen(site, t, f, deco));
  const lostMine = applyMine(gens, mine && mine.at, (mine && mine.own) || [], (f) => flights.filter((q) => q.f === f || q.f === f - 1)), KP = planKeep(gens, own, blocked);
  const cups = [], frames = [], CAB = planCups(gens, blocked, (mine && mine.wins) || []); let shelfAt = null; // איפה כל גביע עומד, המסגרות שעל הקירות, והמדף שעל הקיר (בבית בלי ארון גביעים)
  // הבית החי (home/life): איפה חותכים, ואיפה הכיריים, המקרר, השולחנות והסלון — כדי לצייר עליהם את מה שקורה
  const plan = planOf(gens, blocked), spots = [], prep = pickPrep(gens, blocked); if (prep) KP.on.set(prep, { ...(KP.on.get(prep) || {}), prep: true });
  for (let f = 0; f < nf; f++) {
    const B = createInside(90000, true), g = gens[f], P = g.P;
    const y0 = hb + f * fh, yc = y0 + fh - 0.16, ih = yc - y0; // רצפה, תקרה
    const wallC = hex(P.wall), woodC = hex(P.wood), fabC = hex(P.fab), accC = hex(P.acc), metalC = hex(P.metal);
    const trimC = t >= 4 ? 0xf6f3ea : woodC, trimK = t >= 4 ? S.paint : K.wood, rich = t >= 6;
    const hole = flights.find((q) => q.f === f - 1), up = flights.find((q) => q.f === f);
    const roomFloors = [], segs = [], boxes = [], lamps = [];
    const cam = []; // מה שחוסם את המצלמה (cam8.js): {x, z, hw, hd, bot, top}
    const camBox = (x, z, hw, hd, bot, top) => cam.push({ x, z, hw, hd, bot: y0 + bot, top: y0 + top });
    const X = { site, g, f, toL, y0, ih, B, KP, fishWall: fishWall && f === 0, camBox, spots, needPrep: !prep, frames, needShelf: !CAB.size && !shelfAt, wells: [up, hole].filter(Boolean), plan: plan[f] };
    const inR = (q, r) => q && q.x0 >= r.x0 - 0.01 && q.x1 <= r.x1 + 0.01 && q.y0 >= r.y0 - 0.01 && q.y1 <= r.y1 + 0.01;
    const holePoly = (q) => { const [a, b] = toL(q.x0, q.y0), [c, d] = toL(q.x1, q.y1); return [[a, b], [a, d], [c, d], [c, b]]; };
    const kidsRoom = (r) => r === g.kidsRoom;
    // ---- רצפות ותקרות ----
    for (const r of g.rooms) {
      const [ax, az] = toL(r.x0, r.y0), [bx, bz] = toL(r.x1, r.y1), out = rect(r), poly = [[ax, az], [bx, az], [bx, bz], [ax, bz]];
      const holes = inR(hole, r) ? [holePoly(hole)] : [], tile = TILE_ROOMS.has(r.t);
      const kind = out ? K.tile : kidsRoom(r) ? S.planks : tile ? (rich ? K.marble : K.tile) : P.marble ? K.marble : P.plank ? S.planks : t >= 5 ? K.marble : K.tile;
      const col = out ? 0xd9cdb4 : kidsRoom(r) ? 0xc79a62 : mul(hex(tile ? P.tile : P.floor), kind === K.marble ? 0.88 : 0.96);
      B.flat(poly, y0 + 0.012, col, kind, true, holes);
      if (rich && !out && !kidsRoom(r) && r.x1 - r.x0 > 3) inlay(B, ax, az, bx, bz, y0 + 0.0155, r, t, hole && inR(hole, r), P); // פס שיש/עץ כהה מסביב לחדר
      roomFloors.push({ poly, holes, out, t: r.t });
      if (out) continue;
      B.flat(poly, yc, kidsRoom(r) ? 0xeef5f8 : t >= 7 ? 0xf8f3e6 : 0xf6f4ef, K.plaster, false, inR(up, r) ? [holePoly(up)] : [], 0, 0, [ax, az, bx, bz]);
      if (inR(up, r)) { const q = holePoly(up); for (let i = 0; i < 4; i++) { const a = q[i], b = q[(i + 1) % 4], cx = (q[0][0] + q[2][0]) / 2, cz = (q[0][1] + q[1][1]) / 2, nx = Math.sign(cx - (a[0] + b[0]) / 2) * (a[0] === b[0] ? 1 : 0), nz = Math.sign(cz - (a[1] + b[1]) / 2) * (a[1] === b[1] ? 1 : 0); B.wall(a[0], a[1], b[0], b[1], yc, yc + 0.172, nx, nz, trimC, K.plaster, 0, 9, 1, 9); } } // עובי התקרה סביב פתח המדרגות
      // המנורה
      const w = r.x1 - r.x0, d = r.y1 - r.y0, big = w * d > 22, [cx, cz] = toL((r.x0 + r.mW + r.x1 - r.mE) / 2, (r.y0 + r.mN + r.y1 - r.mS) / 2), RM = [ax, az, bx, bz];
      const spots = big && Math.max(w, d) > 5.4 ? (w > d ? [[-w / 4, 0], [w / 4, 0]] : [[0, -d / 4], [0, d / 4]]) : [[0, 0]];
      const stair = inR(up, r) ? up : inR(hole, r) ? hole : null;
      if (g.items.some((it) => it.k === 'chand' && it.room === r.i) || (rich && r.t === 'dining') || (t >= 7 && r.t === 'living')) {
        const hy = Pr.chandelier(B, cx, yc, cz, t, r.t === 'dining' ? Math.min(1.15, ih - 2.0) : Math.min(0.8, ih - 2.35));
        camBox(cx, cz, 0.62, 0.62, hy - y0 - 0.25, 99); Bk.lamp(cx, cz, { w: 1, d: 1, h: hy - y0, I: 0.78, r: 6.5, f, room: RM });
        if (big) for (const s of [-1, 1]) for (const q of [-1, 1]) { const px = cx + s * w * 0.33, pz = cz + q * d * 0.33; B.lathe(px, yc, pz, [[0.055, -0.012], [0.055, 0]], 10, metalC, K.metal); B.lathe(px, yc, pz, [[0, -0.013], [0.045, -0.013]], 10, 0xfff3d8, K.lamp); Bk.lamp(px, pz, { w: 0.1, d: 0.1, h: ih, I: 0.24, r: 4, f, room: RM }); }
      } else for (const [dx, dz] of spots) {
        let px = cx + dx, pz = cz + dz; if (stair) { const q = holePoly(stair); if (px > q[0][0] - 0.4 && px < q[2][0] + 0.4 && pz > q[0][1] - 0.4 && pz < q[1][1] + 0.4) px = q[2][0] + 0.6 < bx - 0.3 ? q[2][0] + 0.6 : q[0][0] - 0.6; }
        const small = w < 1.6 || r.t === 'wet' || r.t === 'closet' || r.t === 'storage', hy = Pr.pendant(B, px, yc, pz, small && t < 5 ? 1 : t, metalC, big);
        camBox(px, pz, 0.27, 0.27, hy - y0 - 0.03, 99); Bk.lamp(px, pz, { w: 0.4, d: 0.4, h: hy - y0, I: big ? 0.7 : small ? 0.62 : 0.74, r: 5.6, f, room: RM });
      }
    }
    // ---- קירות פנימיים: ליבה (העובי בפתחים), והפאות — מצד החדר ----
    for (const w of g.walls) {
      if (w.bal) continue; // הקיר בין חדר למרפסת — הקיר החיצוני של המעטפת
      const [ax, az] = toL(w.x0, w.y0), [bx, bz] = toL(w.x1, w.y1);
      B.segBox(ax, az, bx, bz, y0, yc, WT - 0.008, wallC, K.plaster, { top: true, bottom: true });
      segs.push([ax, az, bx, bz, WT / 2]); Bk.wall(ax, az, bx, bz, { f, k: 0.4 });
    }
    for (const gp of g.gaps) if (!gp.ext && !gp.r.some((r) => r.t === 'balcony')) { doorway(B, gp, toL, y0, yc, { wallC, trimC, trimK, t, metalC, woodC, f }); const [dx, dz] = gp.v ? toL(gp.x, (gp.a + gp.b) / 2) : toL((gp.a + gp.b) / 2, gp.y), h = (gp.b - gp.a) / 2; camBox(dx, dz, gp.v ? WT / 2 : h, gp.v ? h : WT / 2, 2.12, 99); }
    // ---- הצדדים של כל חדר ----
    for (const r of g.rooms) {
      if (rect(r)) continue;
      r.sides = sidesOf(g, site, f, r);
      const st = wallStyle(r, t, P, kidsRoom(r));
      for (const s of r.sides) {
        const c = s.id === st.accent ? st.accentC : st.c, k = st.k || K.plaster;
        cover(X, s, 0, ih, c, k);
        if (st.top != null) { cover(X, s, st.top, ih, st.topC, K.plaster, 0.004); trim(X, s, st.top - 0.02, 0.045, 0.018, st.bandC, st.bandK || S.carpaint, 1); }
        if (st.dado) { // פנל עץ/שיש תחתון עם לוחות ומעקה
          cover(X, s, 0, st.dado, st.dadoC, st.dadoK, 0.012); trim(X, s, st.dado, 0.05, 0.035, st.railC, st.railK, 1);
          for (const [a, b] of spans(s, 0.1, st.dado, 0.05)) { const n = Math.max(1, Math.round((b - a) / 0.62)), cw = (b - a) / n; for (let i = 0; i < n; i++) onWall(X, s, a + (i + 0.5) * cw, 0, () => panelFrame(B, cw - 0.12, st.dado - 0.27, 0.17, st.panelC, st.panelK)); }
        }
        if (st.frames) for (const [a, b] of spans(s, 1.2, ih - 0.4, 0.1)) { const L = b - a; if (L < 0.7) continue; const n = Math.max(1, Math.round(L / 1.6)), cw = L / n; for (let i = 0; i < n; i++) onWall(X, s, a + (i + 0.5) * cw, 0, () => panelFrame(B, cw - 0.2, ih - st.dado - 0.5, st.dado + 0.22, st.panelC2 || st.railC, st.railK, 0.02)); }
        trim(X, s, 0, rich ? 0.13 : 0.09, 0.016, rich ? (t >= 8 ? 0xf0e6d0 : trimC) : trimC, rich ? K.marble : trimK);
        if (t >= 5) { trim(X, s, ih - 0.11, 0.11, 0.05, 0xfbf8f0, S.paint, 2); trim(X, s, ih - 0.17, 0.06, 0.025, t >= 7 ? Pr.GOLD : 0xf6f2e6, t >= 7 ? K.metal : S.paint, 2); }
      }
      windows(X, r, { t, P, trimC, trimK, metalC, Bk, kids: kidsRoom(r) });
    }
    // הארמון, קומת הגג: שולי גג הרעפים של הגוש הצפוני יורדים לתוך החדרים של הגוש המזרחי — קורה לבנה לאורכם
    if (site.type === 'PH8' && f === 2) { const [ax, az] = toL(12.4 + EXT_IN, 7.02), [bx] = toL(site.W - EXT_IN, 7); B.box(bx - ax, 0.24, 0.62, (ax + bx) / 2, yc - 0.12, az + 0.31, trimC, S.paint, 0, { top: true }); }
    // ---- קווי הקירות החיצוניים: התנגשות (חוץ מדלתות המרפסת בקומות העליונות) ----
    outerSegs(site, f, toL, segs);
    for (const w of g.outer) if (w.rail) { const [ax, az] = toL(w.x0, w.y0), [bx, bz] = toL(w.x1, w.y1); segs.push([ax, az, bx, bz, 0.06]); }
    // ---- הריהוט ----
    for (const it of g.items) {
      if (it.k === 'stairs' || it.k === 'chand') continue;
      if (blocked(it, f)) { it.gone = true; continue; }
      if (it.top) { const [x, z] = toL((it.x0 + it.x1) / 2, (it.y0 + it.y1) / 2), R = g.rooms[it.room], [ax, az] = toL(R.x0, R.y0), [bx, bz] = toL(R.x1, R.y1); B.at(x, yc, z, 0); const L = drawPiece(B, piece(it.p)); B.pop(); camBox(x, z, 0.42, 0.42, ih - it.h - 0.05, 99); if (L) Bk.lamp(x, z, { w: 0.9, d: 0.9, h: ih + L[1], I: 0.8, r: 6.2, f, room: [ax, az, bx, bz] }); continue; } // נברשת שקנית
      const r = g.rooms[it.room], [cx, cz] = toL((it.x0 + it.x1) / 2, (it.y0 + it.y1) / 2), hw = (it.x1 - it.x0) / 2, hd = (it.y1 - it.y0) / 2;
      // מדף שעומד על גבול פתוח (בלי קיר מאחוריו) — נמוך ופתוח משני הצדדים
      const back = { N: 'S', S: 'N', E: 'W', W: 'E' }[it.face], sd = r.sides && r.sides.find((q) => q.id === back), u = sd ? (back === 'N' || back === 'S' ? (it.x0 + it.x1) / 2 : (it.y0 + it.y1) / 2) : 0;
      const low = it.k === 'shelf' && sd && sd.holes.some((q) => q.open && u > q.a && u < q.b);
      placeItem(B, it, P, y0 + 0.012, toL, t, { lamps, kids: kidsRoom(r), low, closet: r.t === 'closet', keep: KP.on.get(it), cups: CAB.get(it) || null });
      if (CAB.has(it)) { const n = { N: [0, -1], S: [0, 1], E: [1, 0], W: [-1, 0] }[it.face], a = CAB.get(it), dp = (n[0] ? hw : hd) + 0.012; for (const q of a.at) cups.push({ i: q.i, c: a.n, f, x: cx + n[1] * q.x, y: y0 + 0.012 + q.y, z: cz - n[0] * q.x, nx: n[0], nz: n[1], front: dp, k: q.k }); }
      if (KP.on.has(it) && !KP.on.get(it).top) for (const kind of Object.keys(KP.on.get(it))) if (kind !== 'prep') KP.spots.push({ kind, k: it.k, f, x: cx, z: cz, y: y0 + (TABLE.test(it.k) ? 0.75 : it.h), face: it.face });
      if (LIFE.test(it.k)) { const sd2 = it.face === 'E' || it.face === 'W'; spots.push({ k: it.k, f, x: cx, z: cz, y: y0 + 0.012, h: it.h, w: sd2 ? hd * 2 : hw * 2, d: sd2 ? hw * 2 : hd * 2, ry: { S: 0, N: Math.PI, E: Math.PI / 2, W: -Math.PI / 2 }[it.face || 'S'], room: r.t, prep: it === prep, keep: { ...(KP.on.get(it) || {}) } }); }
      const flatK = it.k === 'rug' || it.k === 'mat' || it.k === 'panel' || it.k === 'swatch' || it.k === 'mirror', chair = it.k === 'chair' || it.k === 'dchair';
      if (!flatK) Bk.box(cx, cz, hw * 0.94, hd * 0.94, { f, k: chair ? 0.42 : /^table|coffee|chess|chairs2|minis|pingpong/.test(it.k) ? 0.5 : it.k === 'plant' || it.k === 'lamp' || it.k === 'coat' ? 0.4 : 0.8, soft: chair ? 0.2 : 0.34 });
      if (it.h > 0.3) camBox(cx, cz, hw, hd, 0, low ? Math.min(it.h, 1.1) : it.h);
      if (!(it.k === 'rug' || it.k === 'mat' || it.k === 'panel' || it.k === 'swatch' || chair || it.k === 'turntable')) boxes.push({ x: cx, z: cz, hw, hd, c: 1, s: 0 });
      if (it.k === 'chair' && it.seat) seats.push({ f, x: cx, z: cz, y: y0, yaw: { N: 0, S: Math.PI, E: Math.PI / 2, W: -Math.PI / 2 }[it.face], table: it.seat.k });
      if (it.act && it.ap && it.k !== 'stairs') { const [px, pz] = toL(it.ap[0], it.ap[1]); actions.push({ f, k: it.k, act: it.act, x: px, z: pz, y: y0, cx, cz, face: it.face, chair: !!it.chair, label: label(it, f) }); }
    }
    for (const r of g.rooms) if (r.t === 'kitchen') kitchen(X, r, t, P, { boxes, Bk, lamps });
    for (const r of g.rooms) if (!rect(r)) for (const q of freeSpans(X, r, 1.1, 2.1, true)) { const p = q.s.pt(q.a), e = q.s.pt(q.b); plan[f].walls = (plan[f].walls || []).concat({ room: r.i, a: { N: 'S', S: 'N', E: 'W', W: 'E' }[q.s.id], x0: p[0] - site.x0, y0: p[1] - site.z0, x1: e[0] - site.x0, y1: e[1] - site.z0 }); } // קירות פנויים לתמונה ולמראה
    hungOnWalls(X, g, lostMine);
    if (X.fishWall) X.fishRoom = pickFishRoom(X);
    if (X.needShelf) shelfAt = X.shelf = pickShelf(X) || pickShelf(X, 0.72) || pickShelf(X, 1, true);
    for (const r of KP.clock ? g.rooms.slice().sort((a, b) => clockAt(a) - clockAt(b)) : g.rooms) if (!rect(r)) decorate(X, r, t, P, kidsRoom(r), lamps);
    for (const L of lamps) Bk.lamp(L[0], L[2], { w: 0.18, d: 0.18, h: 1.3, I: L[3], r: L[4], f, shape: false });
    // השטח הפנוי באמצע הסלון (לעמידת אורחים)
    const liv = g.rooms.find((r) => r.t === 'living'); if (liv) { const rg = g.items.find((q) => q.k === 'rug' && q.room === liv.i); if (rg) { const [x, z] = toL((rg.x0 + rg.x1) / 2, (rg.y0 + rg.y1) / 2); open.push({ f, x, z, y: y0, room: 'living' }); } }
    // ---- המדרגות ----
    if (up) { buildFlight(B, up, y0, fh, toL, P, t, segs); const [a, b] = toL(up.x0, up.y0), [c, d] = toL(up.x1, up.y1); Bk.box((a + c) / 2, (b + d) / 2, (c - a) / 2, (d - b) / 2, { f, k: 0.75, soft: 0.45 }); }
    if (hole) guard(B, hole, y0, toL, P, t);
    tris += B.tris; meshes.push({ f, glass: B.buildGlass(), main: B.build() });
    floors.push({ f, y0, yc, rooms: roomFloors, segs, boxes, cam, hole: hole ? [toL(hole.x0, hole.y0), toL(hole.x1, hole.y1)] : null });
  }
  freeScratch();
  // הכניסה: נקודת העמידה מבפנים מול הדלת
  const [ix, iz] = toL(site.doorX, site.D - 0.75);
  const fl = flights.map((q) => { const [ax, az] = toL(q.x0, q.y0), [bx, bz] = toL(q.x1, q.y1); return { f: q.f, x0: ax, z0: az, x1: bx, z1: bz, up: q.up, y0: hb + q.f * fh, rise: fh }; });
  const fish = site.fishSpot || null; delete site.fishSpot;
  return { meshes, bake: bakeData(Bk), ceil: fh - 0.16, tris, floors, flights: fl, keep: KP.spots, spots, t, actions, seats, open, entry: { x: ix, z: iz, y: hb, yaw: 0 }, fh, nf, hb, fish, cups, frames: sortFrames(frames), shelf: shelfAt && { f: shelfAt.f, room: shelfAt.room, x: shelfAt.x, z: shelfAt.z, nx: shelfAt.nx, nz: shelfAt.nz, w: shelfAt.w, high: shelfAt.high }, plan, lost: lostMine, site: { x0: site.x0, z0: site.z0, W: site.W, D: site.D } };
}
// ארונות הגביעים: הרשימה של השחקן מתחלקת בין הארונות. צפוף — הגביעים קטנים; מעט — גדולים. אין מקום לכולם — קודם מה שהרווחת
export function planCups(gens, gone, wins) {
  const out = new Map(), L = []; gens.forEach((g, f) => { for (const it of g.items) if (it.k === 'trophy' && !gone(it, f) && !(it.act && it.ap)) it.k = 'vitrine'; /* אי אפשר לגשת אליו: ויטרינה של דגמים */ else if (it.k === 'trophy' && !gone(it, f)) L.push({ it, t: g.rooms[it.room].t, f }); });
  if (!L.length) return out; L.sort((a, b) => (b.t === 'trophy') - (a.t === 'trophy') || a.f - b.f);
  const R = 4, wide = (it) => (it.face === 'E' || it.face === 'W' ? it.y1 - it.y0 : it.x1 - it.x0), cap = (it) => R * Math.max(2, Math.floor((wide(it) - 0.12) / 0.17));
  const room = L.reduce((a, q) => a + cap(q.it), 0), all = wins.map((_, i) => i).sort((a, b) => wins[b].on - wins[a].on || wins[b].t - wins[a].t).slice(0, room), per = L.map(() => []);
  for (let i = 0, n = 0, dry = 0; i < all.length && dry < L.length; n = (n + 1) % L.length) { if (per[n].length < cap(L[n].it)) { per[n].push(all[i++]); dry = 0; } else dry++; } // מה שהרווחת מתחלק בין כל הארונות, ובכל ארון הוא בגובה העיניים
  L.forEach(({ it }, n) => {
    const mine = per[n], k = mine.length, ROW = [2, 1, 3, 0];
    const w = wide(it), cols = Math.max(3, Math.ceil(k / R)), step = Math.min(0.34, (w - 0.24) / Math.max(1, cols - 1)), s = Math.max(1.05, Math.min(1.75, step / 0.15)), rowH = (it.h - 0.08) / R, mid = Array.from({ length: cols }, (_, c) => c).sort((a, b) => Math.abs(a - (cols - 1) / 2) - Math.abs(b - (cols - 1) / 2)); // מהאמצע החוצה
    out.set(it, { n, s, wins, at: mine.map((i, j) => { const r = ROW[Math.floor(j / cols)], q = mid[j % cols]; return { i, k: s, x: -((cols - 1) * step) / 2 + (cols - 1 - q) * step, y: 0.08 + r * rowH }; }) });
  });
  return out;
}
const FR_ROOM = { living: 0, entry: 1, hall: 2, dining: 3, lounge: 4, office: 5, library: 6, trophy: 7, master: 8, game: 9, hobby: 10, gym: 11 };
// סדר המסגרות: קודם איפה שרואים אותן הכי הרבה. התמונות של השחקן נתלות לפי הסדר הזה, וכך הן עוברות איתו בכל גודל בית
const sortFrames = (L) => L.sort((a, b) => (a.u ? 1 : 0) - (b.u ? 1 : 0) || a.f - b.f || FR_ROOM[a.room] - FR_ROOM[b.room] || b.w - a.w || a.x - b.x || a.z - b.z);
const LIFE = /^(stove|counter|sink|island|fridge|pantry|table\d+|coffee|sofa3?|arm|cabinet|rug|mat|night|fire|desk)$/;
// המשטח שחותכים עליו: הארון הרחב הקרוב לכיריים
function pickPrep(gens, gone) {
  for (let f = 0; f < gens.length; f++) {
    const L = gens[f].items.filter((it) => !gone(it, f)), sv = L.find((it) => it.k === 'stove'); if (!sv) continue;
    const c = L.filter((it) => it.k === 'counter' && it.room === sv.room && it.face === 'S').sort((a, b) => Math.abs(a.x0 - sv.x0) - Math.abs(b.x0 - sv.x0));
    if (c.length) return c[0];
  }
  return null;
}
const floorsY = (hb, fh, nf) => Array.from({ length: nf }, (_, f) => hb + f * fh);

// ---------- סגנון הקירות של חדר ----------
function wallStyle(r, t, P, kids) {
  const wall = hex(P.wall), wood = hex(P.wood), fab = hex(P.fab), acc = hex(P.acc), white = 0xf8f5ec, gold = t >= 7;
  const o = { c: wall, accent: null };
  const dado = (c, k, rc, rk, pc, h = 0.95) => Object.assign(o, { dado: h, dadoC: c, dadoK: k, railC: rc, railK: rk, panelC: pc, panelK: gold ? K.metal : k });
  if (r.t === 'wet') { // אריחים עד מעל הראש, פס צבעוני, וטיח בהיר למעלה
    const c = [0, 0xe8eef0, 0xe6ecdf, 0xe4dccb, 0xdce8ec, 0xe6eaec, 0xf1ece2, 0xeadfc8, 0xf6f1e6][t]; return { c, k: t >= 6 ? K.marble : K.tile, top: 2.12, topC: mix(wall, 0xffffff, 0.45), bandC: gold ? Pr.GOLD : t >= 5 ? 0x3c454c : mix(acc, 0x3f7fa0, 0.4), bandK: gold ? K.metal : S.carpaint, accent: null };
  }
  if (kids) { o.c = 0xe3eef2; o.accent = 'N'; o.accentC = 0x9cc6d8; return o; }
  if (r.t === 'kitchen' || r.t === 'storage') { o.c = mix(wall, 0xffffff, 0.35); return o; }
  if (r.t === 'master') { o.accent = 'N'; o.accentC = t >= 6 ? mix(fab, 0xf0e8da, 0.45) : mix(fab, 0xf0e8da, 0.5); if (t >= 6) dado(white, S.paint, gold ? Pr.GOLD : white, gold ? K.metal : S.paint, gold ? Pr.GOLD : 0xe6dfd0, 0.85); return o; }
  if (r.t === 'living' || r.t === 'lounge') { o.accent = 'W'; o.accentC = t >= 7 ? mix(fab, 0xefe2c8, 0.7) : mix(acc, 0xf2e8d6, 0.68); if (t >= 7) { dado(white, S.paint, Pr.GOLD, K.metal, Pr.GOLD, 0.9); o.frames = true; } return o; }
  if (r.t === 'dining') { o.accent = 'N'; o.accentC = mix(acc, 0xf2e8d6, t >= 7 ? 0.72 : 0.62); if (t >= 4) dado(t >= 5 ? white : mul(wood, 1.15), t >= 5 ? S.paint : K.wood, gold ? Pr.GOLD : t >= 5 ? white : wood, gold ? K.metal : t >= 5 ? S.paint : K.wood, gold ? Pr.GOLD : t >= 5 ? 0xe6dfd0 : wood); return o; }
  if (r.t === 'library' || r.t === 'office') { if (t >= 3) dado(mul(wood, t >= 7 ? 1.5 : 1.15), K.wood, gold ? Pr.GOLD : wood, gold ? K.metal : K.wood, gold ? Pr.GOLD : mul(wood, 0.8), 1.0); o.c = mix(wall, 0x5a6a4a, 0.18); return o; }
  if (r.t === 'entry' || r.t === 'hall') { if (t >= 2) dado(t >= 7 ? 0xf0e6d2 : t >= 4 ? white : mul(wood, 1.2), t >= 7 ? K.marble : t >= 4 ? S.paint : K.wood, gold ? Pr.GOLD : t >= 4 ? white : wood, gold ? K.metal : t >= 4 ? S.paint : K.wood, gold ? Pr.GOLD : t >= 4 ? 0xe6dfd0 : wood, 0.95); if (t >= 7) o.frames = true; return o; }
  if (r.t === 'game' || r.t === 'gym' || r.t === 'hobby') { o.accent = 'N'; o.accentC = r.t === 'gym' ? 0x5f8f9a : r.t === 'hobby' ? 0xc98f4a : t >= 6 ? mix(fab, 0x8fb0c0, 0.45) : 0x5a8a90; return o; }
  if (r.t === 'trophy' || r.t === 'display') { o.c = mix(fab, 0xf0e6d4, 0.72); if (t >= 5) dado(white, S.paint, gold ? Pr.GOLD : white, gold ? K.metal : S.paint, gold ? Pr.GOLD : 0xe6dfd0, 0.8); return o; }
  return o;
}
// מסגרת לוח (4 פסים) על קיר; מקור — מרכז בתחתית, החזית ל-+Z
function panelFrame(B, w, h, y, c, k, z = 0.018) {
  if (w < 0.16 || h < 0.2) return; const f = 0.022, X = w / 2; B.edge = 0;
  for (const [a, b, d, e] of [[-X, X, y, y + f], [-X, X, y + h - f, y + h], [-X, -X + f, y + f, y + h - f], [X - f, X, y + f, y + h - f]]) B.quad([a, d, z], [b, d, z], [b, e, z], [a, e, z], [0, 0.35, 0.94], c, k);
  B.edge = 1;
}
// פס בשיש כהה סביב הרצפה, ומעוין במרכז (ארמון)
function inlay(B, ax, az, bx, bz, y, r, t, stair, P) {
  const m = 0.55, w = 0.1, c = t >= 8 ? 0x2c3a66 : t === 7 ? mul(hex(P.wood), 0.8) : 0x8a7a64, k = t === 7 ? K.wood : K.marble, x0 = ax + m, x1 = bx - m, z0 = az + m, z1 = bz - m;
  const q = (a, b, d, e, col, kk, yy = y) => { B.edge = 0; B.quad([a, yy, e], [b, yy, e], [b, yy, d], [a, yy, d], [0, 1, 0], col, kk); B.edge = 1; };
  if (stair) return;
  for (const [o, ww, col, kk] of [[0, w, c, k], ...(t >= 7 ? [[w + 0.03, 0.025, Pr.GOLD, K.metal]] : [])]) { q(x0 + o, x1 - o, z0 + o, z0 + o + ww, col, kk); q(x0 + o, x1 - o, z1 - o - ww, z1 - o, col, kk); q(x0 + o, x0 + o + ww, z0 + o + ww, z1 - o - ww, col, kk); q(x1 - o - ww, x1 - o, z0 + o + ww, z1 - o - ww, col, kk); }
  if (t >= 7 && (r.t === 'entry' || r.t === 'trophy' || r.t === 'hall')) { const cx = (ax + bx) / 2, cz = (az + bz) / 2, R = Math.min(bx - ax, bz - az) * 0.24; for (const [f, col, kk, dy] of [[1, c, k, 0.002], [0.86, Pr.GOLD, K.metal, 0.004], [0.8, 0xf4efe4, K.marble, 0.006], [0.5, c, k, 0.008]]) for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.2832, b = ((i + 1) / 8) * 6.2832, rr = (j) => R * f * (j % 2 ? 0.62 : 1); B.tri([cx, y + dy, cz], [cx + Math.cos(b) * rr(i + 1), y + dy, cz + Math.sin(b) * rr(i + 1)], [cx + Math.cos(a) * rr(i), y + dy, cz + Math.sin(a) * rr(i)], [0, 1, 0], col, kk); } }
}
// פתח של דלת פנימית: משקוף דק בעובי הקיר, הלבשה משני הצדדים, ומזוזה
function doorway(B, gp, toL, y0, yc, { wallC, trimC, trimK, t, metalC, woodC }) {
  const a = gp.v ? toL(gp.x, gp.a) : toL(gp.a, gp.y), b = gp.v ? toL(gp.x, gp.b) : toL(gp.b, gp.y), H = 2.16;
  B.segBox(a[0], a[1], b[0], b[1], y0 + H, yc, WT - 0.008, wallC, K.plaster, { top: true });
  B.at((a[0] + b[0]) / 2, y0, (a[1] + b[1]) / 2, gp.v ? Math.PI / 2 : 0); const W = gp.b - gp.a, c = trimC, k = trimK;
  for (const s of [-1, 1]) { B.box(0.03, H, WT + 0.02, s * (W / 2 - 0.015), H / 2, 0, c, k, 0, { bottom: true }); for (const q of [-1, 1]) B.box(0.075, H, 0.022, s * (W / 2 + 0.032), H / 2, q * (WT / 2 + 0.012), c, k, 0, { bottom: true, [q > 0 ? 'nz' : 'pz']: true }); }
  B.box(W - 0.06, 0.03, WT + 0.02, 0, H - 0.015, 0, c, k); for (const q of [-1, 1]) { B.box(W + 0.15, 0.1, 0.026, 0, H + 0.048, q * (WT / 2 + 0.013), c, k, 0, { [q > 0 ? 'nz' : 'pz']: true }); if (t >= 7) B.box(W + 0.21, 0.03, 0.05, 0, H + 0.11, q * (WT / 2 + 0.02), Pr.GOLD, K.metal); }
  B.at(W / 2 + 0.032, 1.55, WT / 2 + 0.024, 0); B.tilt(0, 0, 0, 0.25, 'z'); B.box(0.018, 0.11, 0.014, 0, 0, 0.007, t >= 6 ? Pr.GOLD : t >= 3 ? 0xd9dde0 : woodC, t >= 3 ? K.metal : K.wood, 0, SN); B.pop(); B.pop();
  B.pop();
}
// ---------- חלונות ודלתות חוץ, מבפנים ----------
function windows(X, r, { t, P, trimC, trimK, metalC, Bk, kids }) {
  const { B, y0, ih, f } = X, rich = t >= 6;
  for (const s of r.sides) for (const h of s.holes) {
    if (!h.o || h.b - h.a < 0.3) continue;
    const w = h.b - h.a, lo = h.lo, hi = Math.min(h.hi, ih), H = hi - lo, D = EXT_IN - 0.15, door = h.o.kind === 'door', tall = lo < 0.2, c = trimC, k = trimK;
    onWall(X, s, (h.a + h.b) / 2, 0, () => {
      // דופן הפתח (עובי הקיר), מסגרת סביב, אדן
      B.edge = 0; const Zb = -D;
      B.quad([-w / 2, lo, 0], [-w / 2, lo, Zb], [-w / 2, hi, Zb], [-w / 2, hi, 0], [1, 0, 0], 0xf6f3ea, S.paint); B.quad([w / 2, lo, Zb], [w / 2, lo, 0], [w / 2, hi, 0], [w / 2, hi, Zb], [-1, 0, 0], 0xf6f3ea, S.paint); B.quad([-w / 2, hi, Zb], [w / 2, hi, Zb], [w / 2, hi, 0], [-w / 2, hi, 0], [0, -1, 0], 0xf6f3ea, S.paint); B.quad([-w / 2, lo + 0.002, 0], [w / 2, lo + 0.002, 0], [w / 2, lo + 0.002, Zb], [-w / 2, lo + 0.002, Zb], [0, 1, 0], tall ? 0xcfc6b4 : 0xf2ede4, K.marble); B.edge = 1;
      for (const q of [-1, 1]) B.box(0.07, H + (tall ? 0.07 : 0.1), 0.024, q * (w / 2 + 0.03), lo + (H + (tall ? 0.07 : 0.04)) / 2, 0.012, c, k, 0, VT); B.box(w + 0.13, 0.08, 0.028, 0, hi + 0.035, 0.014, c, k, 0, SN);
      if (!tall) { B.box(w + 0.24, 0.045, 0.16, 0, lo - 0.02, 0.06, rich ? 0xf2ede4 : c, rich ? K.marble : k, 0, SN); B.box(w + 0.12, 0.06, 0.02, 0, lo - 0.07, 0.01, c, k, 0, SN); }
      if (door) { B.box(w, 0.07, 0.07, 0, 1.865, Zb + 0.01, c, k); B.box(w, 0.06, 0.05, 0, hi - 0.03, Zb + 0.01, c, k); B.pane(w, hi - 1.96, 0, (1.9 + hi - 0.06) / 2, Zb, 0.12, 0.2); } // החלון הקטן מעל הדלת
      if (door) return; // הכנף של הדלת הראשית — רשת נפרדת שנפתחת (home/doorleaf.js)
      // כנפיים: מסגרת ואמצע לפני המסגרת של החוץ, ידית וזכוכית
      const fz = Zb + 0.02, fw = 0.05; for (const q of [-1, 1]) B.box(fw, H, 0.045, q * (w / 2 - fw / 2), lo + H / 2, fz, c, k, 0, { nz: true, top: true, bottom: true, px: q > 0, nx: q < 0 }); B.box(w - fw * 2, fw, 0.045, 0, lo + fw / 2, fz, c, k, 0, FR); B.box(w - fw * 2, fw, 0.045, 0, hi - fw / 2, fz, c, k, 0, { ...FR, top: true, bottom: false });
      if (w > 0.8) { B.box(0.055, H - fw * 2, 0.05, 0, lo + H / 2, fz, c, k, 0, VT); B.box(0.016, 0.1, 0.03, 0.012, lo + H * 0.42, fz + 0.035, metalC, K.metal, 0, SN); }
      B.pane(w - fw, H - fw, 0, lo + H / 2, Zb, 0.07, 0.13);
      // וילון: מוט, שני צדדים (בחדר רחצה — וילון קצר)
      if (r.t === 'wet' || r.t === 'storage' || (r.t === 'entry' && r.x1 - r.x0 < 3.3)) return;
      const top = Math.min(hi + 0.16, ih - 0.12), long = tall || ((r.t === 'living' || r.t === 'master' || r.t === 'lounge' || r.t === 'dining') && t >= 3 && !lowItem(X, s, h)), yb = long ? 0.04 : lo - 0.16, cw = Math.min(0.42, w * 0.3), cc = kids ? 0xf0c46a : t >= 7 ? hex(P.fab) : r.t === 'kitchen' ? 0xf4efe2 : mix(hex(t >= 4 ? P.fab : P.acc), 0xf4ead8, t >= 4 ? 0.25 : 0.52);
      const room = Math.min(cw / 2 + 0.05, h.a - s.lo, s.hi - h.b); // לא נכנסים לקיר הסמוך
      for (const q of [-1, 1]) { B.at(q * (w / 2 + Math.max(0, room) - cw / 2 + 0.03), top - 0.02, 0.06, 0); Pr.curtain(B, cw, top - 0.02 - yb, cc, { tie: rich && long, band: rich ? Pr.GOLD : null }); B.pop(); }
      const rl = w / 2 + Math.max(0.02, room); B.rod([-rl, top, 0.08], [rl, top, 0.08], 0.012, rich ? Pr.GOLD : t >= 4 ? metalC : hex(P.wood), rich || t >= 4 ? K.metal : K.wood, 5); for (const q of [-1, 1]) B.ball(0.024, q * rl, top, 0.08, rich ? Pr.GOLD : t >= 4 ? metalC : hex(P.wood), rich || t >= 4 ? K.metal : K.wood, 5, 3);
      if (t >= 7 && long) for (let i = 0; i < 3; i++) { const a = -w / 2 + (w * i) / 3, ww = w / 3, n = 5; B.edge = 0; for (let j = 0; j < n; j++) { const q0 = j / n, q1 = (j + 1) / n, sag = (q) => 0.12 + 0.2 * Math.sin(q * Math.PI); B.quad([a + q0 * ww, top - sag(q0), 0.115], [a + q1 * ww, top - sag(q1), 0.115], [a + q1 * ww, top, 0.1], [a + q0 * ww, top, 0.1], [0, 0, 1], j % 2 ? mul(cc, 0.86) : cc, K.fabric); } B.edge = 1; }
      if (!tall && t <= 6 && (Math.round(h.a * 7) + r.i) % 3 === 0 && !(r.t === 'kitchen')) { B.at(w * 0.24, lo + 0.003, -0.04, 0); Pr.plant(B, 0.3, 0.13, { seed: h.a * 3, kind: 1, pot: 0xd98a5a }); B.pop(); }
    });
    // ---- אור היום: אור רך, ושני כתמי שמש (שתי כנפיים) ----
    const n = s.inward, A = s.pt(h.a), Z = s.pt(h.b), S1 = s.id === 'S' ? 1 : s.id === 'N' ? 0.55 : 0.8, len = Math.min(3.2, H * (s.id === 'N' ? 0.7 : 1.05)), sill = lo * 0.75;
    if (door) continue;
    const P2 = (q) => [A[0] + (Z[0] - A[0]) * q, A[1] + (Z[1] - A[1]) * q];
    Bk.day(A[0], A[1], Z[0], Z[1], n[0], n[1], { f, depth: 1.9, I: Math.min(0.62, 0.22 + w * H * 0.16), sun: 0 });
    for (const [q0, q1] of w > 0.8 ? [[0.03, 0.47], [0.53, 0.97]] : [[0.05, 0.95]]) { const a = P2(q0), b = P2(q1); Bk.day(a[0], a[1], b[0], b[1], n[0], n[1], { f, depth: (sill + len) / 2.1, I: 0, sun: 0.62 * S1, len, sill, skew: s.id === 'W' || s.id === 'N' ? -0.3 : 0.3 }); }
  }
}
const lowItem = (X, s, h) => X.g.items.some((it) => it.room === s.r.i && it.k !== 'rug' && it.k !== 'mat' && it.k !== 'chand' && s.near(it, 0.5) && s.u0(it) < h.b + 0.35 && s.u1(it) > h.a - 0.35);

// ---------- הקיר החיצוני: התנגשות ----------
function outerSegs(site, f, toL, segs) {
  const ph8 = site.type === 'PH8' && f === 2;
  const outline = ph8 ? [[0, 0], [site.W, 0], [site.W, site.D], [12.4, site.D], [12.4, 7], [0, 7]] : [[0, 0], [site.W, 0], [site.W, site.D], [0, site.D]];
  for (let e = 0; e < outline.length; e++) {
    const a = outline[e], b = outline[(e + 1) % outline.length], [ax, az] = toL(a[0], a[1]), [bx, bz] = toL(b[0], b[1]);
    const L = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / L, uz = (bz - az) / L, nx = uz * WALL_T / 2, nz = -ux * WALL_T / 2;
    // דלתות המרפסת (french) בקומות העליונות — עוברים בהן
    const ex = [];
    if (f > 0 && a[1] === site.D && b[1] === site.D) for (const o of site.openings) if (o.side === 'S' && o.f === f && o.kind === 'french' && a[0] - o.a > 0 && a[0] - o.b < L) ex.push([a[0] - o.b, a[0] - o.a]);
    if (ph8 && a[1] === 7 && b[1] === 7) for (const c of [2.2, 6.2, 10.2]) ex.push([L - c - 0.75, L - c + 0.75]);
    let c0 = 0; for (const [p, q] of ex.sort((m, n) => m[0] - n[0])) { if (p > c0) segs.push([ax + ux * c0 - nx, az + uz * c0 - nz, ax + ux * p - nx, az + uz * p - nz, WALL_T / 2]); c0 = q; }
    segs.push([ax + ux * c0 - nx, az + uz * c0 - nz, bx - nx, bz - nz, WALL_T / 2]);
  }
}

// ---------- המטבח: מילוי בין הארונות, חיפוי, ארונות עליונים וקולט אדים ----------
function kitchen(X, r, t, P, { boxes, Bk, lamps }) {
  const { B, g, y0, ih, toL, f, KP } = X, KS = kitchenStyle(P, t), s = r.sides.find((q) => q.id === 'N'), RUN = new Set(['fridge', 'stove', 'sink', 'counter', 'pantry']);
  const run = g.items.filter((it) => it.room === r.i && RUN.has(it.k) && it.face === 'S').sort((a, b) => a.x0 - b.x0);
  if (!run.length) return;
  const low = (it) => it.k !== 'fridge' && it.k !== 'pantry', add = (a, b, prep) => { // ארון מילוי
    if (b - a < 0.04) return; const it = { k: 'filler', x0: a, x1: b, y0: run[0].y0, y1: run[0].y0 + 0.65, face: 'S', h: 0.92 };
    if (g.items.some((q) => q.room === r.i && q.k !== 'rug' && q.x0 < b - 0.01 && q.x1 > a + 0.01 && q.y0 < it.y1 && q.y1 > it.y0)) return;
    if (g.clear.some((c) => c.x0 < b && c.x1 > a && c.y0 < it.y1 && c.y1 > it.y0)) return;
    const brd = KP.bread && b - a >= (prep ? 0.95 : 0.46); const [cx, cz] = toL((a + b) / 2, (it.y0 + it.y1) / 2);
    placeItem(B, it, P, y0 + 0.012, toL, t, brd || prep ? { keep: { bread: brd, prep } } : {}); if (prep) { X.needPrep = false; X.spots.push({ k: 'filler', f, x: cx, z: cz, y: y0 + 0.012, h: 0.92, w: b - a, d: 0.65, ry: 0, room: 'kitchen', prep: true, keep: { bread: brd } }); } if (brd) { KP.bread = false; KP.spots.push({ kind: 'bread', k: 'filler', f, x: cx, z: cz, y: y0 + 0.92, face: 'S' }); } boxes.push({ x: cx, z: cz, hw: (b - a) / 2, hd: 0.325, c: 1, s: 0 }); Bk.box(cx, cz, (b - a) / 2, 0.32, { f, k: 0.8 }); run.push(it);
  };
  const base = run.slice(), gaps = [];
  for (let i = 0; i + 1 < base.length; i++) { const d = base[i + 1].x0 - base[i].x1; if (d > 0.03 && d < 1.4) gaps.push([base[i].x1, base[i + 1].x0]); }
  if (base[0].x0 - s.lo < 0.7) gaps.push([s.lo + 0.005, base[0].x0]); if (s.hi - base[base.length - 1].x1 < 0.7) gaps.push([base[base.length - 1].x1, s.hi - 0.005]);
  // אין ארון רחב לחתוך עליו — ארון המילוי הרחב ביותר (home/life)
  const cut = X.needPrep ? gaps.filter((q) => q[1] - q[0] > 0.4).sort((a, b) => b[1] - b[0] - (a[1] - a[0]))[0] || null : null;
  for (const q of gaps) add(q[0], q[1], q === cut);
  if (KP.bread && KP.fridge && KP.fridge.f === f) { const q = KP.fridge, [cx, cz] = toL((q.x0 + q.x1) / 2, (q.y0 + q.y1) / 2); KP.bread = false; B.at(cx, y0 + 0.012, cz, 0); keepBread(B, 0, q.h, 0.08); B.pop(); KP.spots.push({ kind: 'bread', k: 'fridge', f, x: cx, z: cz, y: y0 + q.h, face: 'S' }); }
  run.sort((a, b) => a.x0 - b.x0);
  const cnt = run.filter(low), x0 = Math.min(...cnt.map((q) => q.x0)), x1 = Math.max(...cnt.map((q) => q.x1));
  // חיפוי קרמיקה/שיש מעל המשטח
  const sp = { ...s, lo: x0, hi: x1 }; cover(X, sp, 0.92, Math.min(1.46, ih), KS.splash, t >= 6 ? K.marble : K.tile, 0.008);
  // קולט אדים מעל הכיריים
  const sv = run.find((q) => q.k === 'stove'), svWin = sv && s.holes.some((h) => h.o && h.b > sv.x0 + 0.1 && h.a < sv.x1 - 0.1); // חלון מאחורי הכיריים — בלי קולט שעומד מולו
  if (sv && !svWin) onWall(X, s, (sv.x0 + sv.x1) / 2, 0, () => {
    const c = t >= 7 ? KS.front : 0xc3c9cc, k = t >= 7 ? S.carpaint : K.metal, w = sv.x1 - sv.x0; B.box(w, 0.07, 0.48, 0, 1.6, 0.25, c, k, 0, SN); B.box(w - 0.1, 0.006, 0.36, 0, 1.561, 0.25, 0x3a3f42, K.metal); B.box(w * 0.5, 0.008, 0.05, 0, 1.558, 0.38, 0xfff0d0, K.lamp);
    const Y = 1.635, H = 0.24, a = w / 2, b = 0.15; B.edge = 0; B.quad([-a, Y, 0.49], [a, Y, 0.49], [b, Y + H, 0.3], [-b, Y + H, 0.3], [0, 0.5, 0.86], c, k); B.quad([a, Y, 0.49], [a, Y, 0], [b, Y + H, 0], [b, Y + H, 0.3], [0.7, 0.5, 0], c, k); B.quad([-a, Y, 0], [-a, Y, 0.49], [-b, Y + H, 0.3], [-b, Y + H, 0], [-0.7, 0.5, 0], c, k); B.edge = 1; B.box(0.3, ih - Y - H, 0.3, 0, (ih + Y + H) / 2, 0.15, c, k, 0, SN); if (t >= 7) B.box(w + 0.03, 0.025, 0.5, 0, 1.645, 0.25, Pr.GOLD, K.metal, 0, SN);
  });
  { const wy = s.pt(0)[1]; if (sv && !svWin) X.camBox(toL((sv.x0 + sv.x1) / 2, 0)[0], wy + 0.25, (sv.x1 - sv.x0) / 2, 0.25, 1.5, 99); X.camTop = (a, b, top) => X.camBox(toL((a + b) / 2, 0)[0], wy + 0.18, (b - a) / 2, 0.19, 1.46, top); }
  lamps.push([...at3(toL((x0 + x1) / 2, run[0].y0 + 0.5), y0 + 1.4), 0.32, 2.4]);
  // ארונות עליונים בקטעים הפנויים (בלי חלון ובלי הקולט)
  const free = spans({ ...s, lo: s.lo + 0.02, hi: s.hi - 0.02, holes: [...s.holes, ...(sv ? [{ a: sv.x0 - 0.02, b: sv.x1 + 0.02, lo: 0, hi: 9 }] : []), ...run.filter((q) => !low(q)).map((q) => ({ a: q.x0 - 0.03, b: q.x1 + 0.03, lo: 0, hi: 9 }))] }, 1.4, 2.2, 0.2);
  for (const [a, b] of free) {
    const L = b - a; if (L < 0.34 || a > x1 || b < x0) continue; const n = Math.max(1, Math.round(L / 0.48)), cw = L / n, top = Math.min(ih - 0.12, 2.3), h = top - 1.48; X.camTop(a, b, top);
    onWall(X, s, (a + b) / 2, 0, () => {
      B.lacquer = KS.frontK; B.box(L, h, 0.33, 0, 1.48 + h / 2, 0.165, mul(KS.front, 0.95), K.lacquer, 0, SN); B.box(L + 0.03, 0.05, 0.37, 0, top + 0.02, 0.185, mul(KS.front, 0.85), K.lacquer, 0, SN);
      for (let i = 0; i < n; i++) { const x = -L / 2 + (i + 0.5) * cw, glass = (i + r.i) % 3 === 1; B.box(cw - 0.012, h - 0.02, 0.02, x, 1.48 + h / 2, 0.34, glass ? 0x2a3338 : KS.front, glass ? K.glass : K.lacquer, 0, SN); if (glass) { for (const q of [-1, 1]) B.box(0.045, h - 0.02, 0.012, x + q * (cw / 2 - 0.028), 1.48 + h / 2, 0.355, KS.front, K.lacquer, 0, SN); for (const q of [-1, 0, 1]) B.box(cw - 0.1, q ? 0.045 : 0.02, 0.012, x, 1.48 + h / 2 + q * (h / 2 - 0.032), 0.355, KS.front, K.lacquer, 0, SN); } else B.box(cw - 0.13, h - 0.14, 0.008, x, 1.48 + h / 2, 0.353, mul(KS.front, 1.05), K.lacquer, 0, SN); B.box(0.014, 0.12, 0.02, x + (i % 2 ? -1 : 1) * (cw / 2 - 0.035), 1.6, 0.366, KS.handle, K.metal, 0, SN); }
      B.lacquer = null; B.box(L - 0.06, 0.012, 0.04, 0, 1.474, 0.26, 0xfff0d0, K.lamp); if (L > 0.8) Pr.jars(B, -L / 2 + 0.14, top + 0.045, 0.18, 3, 0xd8a86a, 0x6a4326);
    });
  }
}
const at3 = (p, y) => [p[0], y, p[1]];

// שעון הקיר של יוסף: קודם בסלון, ואם אין שם קיר פנוי — בחדר הבא
const clockAt = (r) => { const i = ['living', 'dining', 'entry', 'hall', 'lounge', 'kitchen', 'master'].indexOf(r.t); return i < 0 ? 9 : i; };
// קטעי קיר פנויים בגובה העיניים: בלי פתחים ובלי רהיטים גבוהים
function freeSpans(X, r, lo = 1.15, hi = 2.05, bare = false) {
  const { g } = X;
  const tall = (it) => it.h > lo && it.k !== 'chand' && it.k !== 'rug' && !it.gone && !(bare && /^(lamp|plant|guitar)$/.test(it.k)); // מנורה או עציץ לפני תמונה — מותר
  const free = [];
  for (const s of r.sides) for (const [a, b] of spans({ ...s, holes: [...(bare ? [] : (g.hung || []).filter((it) => it.room === r.i && it.side === s.id)).map((it) => ({ a: it.at - it.wide / 2 - 0.12, b: it.at + it.wide / 2 + 0.12, lo: 0, hi: 9 })), ...s.holes.map((h) => ({ ...h, a: h.a - (h.o ? 0.34 : 0.12), b: h.b + (h.o ? 0.34 : 0.12) })), ...g.items.filter((it) => it.room === r.i && tall(it) && s.near(it, 0.6)).map((it) => ({ a: s.u0(it) - 0.06, b: s.u1(it) + 0.06, lo: 0, hi: 9 })), ...(g.stairs && s.near(g.stairs, 0.6) ? [{ a: s.id === 'N' || s.id === 'S' ? g.stairs.x0 : g.stairs.y0, b: s.id === 'N' || s.id === 'S' ? g.stairs.x1 : g.stairs.y1, lo: 0, hi: 9 }] : [])] }, lo, hi, 0.45)) free.push({ s, a, b });
  free.sort((p, q) => q.b - q.a - (p.b - p.a));
  return free;
}

// מה שהשחקן תלה: מסגרות ומראות. חלון או ארון גבוה שעומדים שם עכשיו — הפריט חוזר למחסן
function hungOnWalls(X, g, lost) {
  for (const it of (g.hung || []).slice()) {
    const p = piece(it.p), r = g.rooms[it.room], id = { S: 'N', N: 'S', W: 'E', E: 'W' }[it.face], s = r.sides && r.sides.find((q) => q.id === id), cx = (it.x0 + it.x1) / 2, cy = (it.y0 + it.y1) / 2, u = s ? (s.v ? cy : cx) : 0;
    if (!s || !freeSpans(X, r, 1.1, 2.1, true).some((q) => q.s === s && u - p.w / 2 > q.a - 0.03 && u + p.w / 2 < q.b + 0.03)) { g.hung.splice(g.hung.indexOf(it), 1); lost.push(it.u); continue; }
    it.side = id; it.at = u; it.wide = p.w;
    onWall(X, s, u, it.y, () => { drawPiece(X.B, p); if (p.photo) { const a = X.B.origin(0, 0, 0.028), b = X.B.origin(0, 0, 1.028), m = Math.min(0.06, p.w * 0.06); X.frames.push({ f: X.f, room: r.t, u: it.u, x: a[0], y: a[1], z: a[2], nx: Math.round(b[0] - a[0]), nz: Math.round(b[2] - a[2]), w: p.w - m * 2, h: p.h - m * 2 }); } });
  }
}

// קיר השיאים של הדיג (fishing/life/trophy.js): הקטע הפנוי הרחב ביותר בקומת הכניסה — עם העדפה לסלון ולכניסה
const FISH_ROOMS = { living: 0.5, entry: 0.25, hall: 0.2, dining: 0.15, lounge: 0.15, office: 0 };
function pickFishRoom(X) {
  let best = null, bs = 0;
  for (const r of X.g.rooms) {
    if (!(r.t in FISH_ROOMS)) continue;
    const f = freeSpans(X, r)[0], w = f ? f.b - f.a - 0.12 : 0;
    if (w < 0.85) continue;
    const s = Math.min(w, 1.8) + FISH_ROOMS[r.t];
    if (s > bs) { bs = s; best = r.i; }
  }
  return best;
}

// מדף הגביעים (goals/shelf.js) בבית שאין בו ארון גביעים: קטע קיר פנוי מגובה המותן, עם מקום לעמוד מולו
const SHELF_ROOMS = { living: 0.6, lounge: 0.5, hall: 0.4, entry: 0.35, office: 0.3, dining: 0.2, master: 0, library: 0.3 };
function pickShelf(X, room = 1, high = false) { // high — בית צפוף: המדף גבוה, מעל רהיט נמוך
  let best = null, bs = 0; const { g } = X;
  for (const r of g.rooms) {
    if (!(r.t in SHELF_ROOMS)) continue;
    const top = freeSpans(X, r)[0];
    for (const q of freeSpans(X, r, high ? 1.15 : 0.8, 2.14)) {
      if (r.i === X.fishRoom && top && q.s === top.s) continue; // הקיר של הדגים
      const s = q.s, v = s.id === 'E' || s.id === 'W', n = s.inward, step = 0.1; let from = null; // מול המדף: מטר פנוי מרהיטים
      const clear = (u) => !g.items.some((it) => it.room === r.i && !it.gone && !(high && it.h < 1.15) && it.k !== 'rug' && it.k !== 'mat' && it.k !== 'chand' && it.k !== 'panel' && (v ? it.y0 < u + 0.08 && it.y1 > u - 0.08 : it.x0 < u + 0.08 && it.x1 > u - 0.08) && (() => { const a = v ? it.x0 : it.y0, b = v ? it.x1 : it.y1, c = (n[0] + n[1] > 0 ? a : b) - s.plane; return c * (n[0] + n[1]) < room && c * (n[0] + n[1]) > -0.2; })());
      const end = (u) => { if (from != null) { const w = Math.min(1.6, u - from - 0.1); if (w >= 0.6) { const sc = w + SHELF_ROOMS[r.t]; if (sc > bs) { const m = from + (u - from) / 2, p = s.pt(m), fx = p[0] - X.site.x0 + n[0], fz = p[1] - X.site.z0 + n[1]; if (X.wells.some((q) => Math.max(q.x0 - fx, fx - q.x1, 0) + Math.max(q.y0 - fz, fz - q.y1, 0) < 1.5)) { from = null; return; } // לא ליד המדרגות: F שם הוא לעלות ולרדת
        bs = sc; best = { f: X.f, r: r.i, room: r.t, x: p[0], z: p[1], nx: n[0], nz: n[1], w, s: s.id, u: m, high }; } } } from = null; };
      for (let u = q.a + 0.05; u <= q.b - 0.05; u += step) { if (clear(u)) { if (from == null) from = u; } else end(u); } end(q.b - 0.05);
    }
  }
  return best;
}

// ---------- מה שעל הקירות ובפינות: תמונות, שעון, ציורי ילדים, ווים, מנורות קיר ----------
const ART = new Set(['living', 'master', 'dining', 'office', 'entry', 'lounge', 'hall', 'library', 'game', 'hobby', 'gym', 'trophy']);
function decorate(X, r, t, P, kids, lamps) {
  const { B, g, y0, f, ih } = X, rich = t >= 6, fc = rich ? Pr.GOLD : hex(P.wood), fk = rich ? K.metal : K.wood;
  let free = freeSpans(X, r);
  if (X.shelf && X.shelf.r === r.i) { const S0 = X.shelf, out = []; for (const q of free) { if (q.s.id !== S0.s) { out.push(q); continue; } for (const [a, b] of [[q.a, Math.min(q.b, S0.u - S0.w / 2 - 0.1)], [Math.max(q.a, S0.u + S0.w / 2 + 0.1), q.b]]) if (b - a > 0.4) out.push({ s: q.s, a, b }); } free = out.sort((p, q) => q.b - q.a - (p.b - p.a)); }
  const take = (w, fn, y = 1.58) => { const q = free.find((e) => e.b - e.a >= w + 0.12); if (!q) return false; const u = (q.a + q.b) / 2; onWall(X, q.s, u, y, fn); const { s, a, b } = q; free.splice(free.indexOf(q), 1); for (const [c, d] of [[a, u - w / 2 - 0.12], [u + w / 2 + 0.12, b]]) if (d - c > 0.4) free.push({ s, a: c, b: d }); free.sort((p, o) => o.b - o.a - (p.b - p.a)); return true; };
  const seed = f * 31 + r.i * 5 + t;
  // קיר השיאים של הדיג: בחדר שנבחר (pickFishRoom) — בלי תמונות על הקטע הזה
  if (r.i === X.fishRoom && free.length) {
    const w = Math.min(1.8, free[0].b - free[0].a - 0.12);
    take(w, () => { const a = B.origin(0, 0, 0), b = B.origin(0, 0, 1); X.site.fishSpot = { f, x: a[0], y: y0, z: a[2], nx: b[0] - a[0], nz: b[2] - a[2], w, room: r.t }; }, 1.6);
  }
  if (kids) {
    for (let i = 0; i < 4 + (t >> 1); i++) if (!take(0.32, () => Pr.kidDrawing(B, 0, 0, 0.006, 1, i + r.i, (i % 2 ? -1 : 1) * 0.07), 1.35 + (i % 3) * 0.17)) break;
    const n = r.sides.find((q) => q.id === 'N'); for (const [u, y, k] of [[0.18, 2.12, 1], [0.8, 2.2, 0.8], [0.5, 2.3, 0.6]]) { const uu = n.lo + (n.hi - n.lo) * u; if (!n.holes.some((h) => uu > h.a - 0.45 && uu < h.b + 0.45) && y < ih - 0.15) onWall(X, n, uu, y, () => { for (const [dx, dy, q] of [[-0.15, 0, 0.09], [0, 0.03, 0.13], [0.15, 0, 0.09]]) for (let i = 0; i < 12; i++) { const a = (i / 12) * 6.2832, b = ((i + 1) / 12) * 6.2832; B.tri([dx * k, dy * k, 0.008], [(dx + Math.cos(a) * q) * k, (dy + Math.sin(a) * q) * k, 0.008], [(dx + Math.cos(b) * q) * k, (dy + Math.sin(b) * q) * k, 0.008], [0, 0, 1], 0xf8fbfc); } }); }
    return;
  }
  if (X.KP.clock && clockAt(r) < 9) { let at = null, n = null; if (take(0.42, () => { keepClock(B); at = B.origin(0, 0, 0.05); n = B.origin(0, 0, 1.05); }, 1.78)) { X.KP.clock = false; X.KP.spots.push({ kind: 'clock', k: 'wall', f, x: at[0], z: at[2], y: at[1], room: r.t, face: Math.abs(n[0] - at[0]) > 0.5 ? (n[0] > at[0] ? 'E' : 'W') : n[2] > at[2] ? 'S' : 'N' }); } }
  if (r.t === 'kitchen' || (r.t === 'dining' && t <= 3)) take(0.36, () => Pr.wallClock(B, 0.16, rich ? Pr.GOLD : hex(P.acc), rich ? K.metal : S.carpaint), 1.95);
  if (r.t === 'entry') { take(0.6, () => { B.box(0.6, 0.09, 0.02, 0, 0.1, 0.01, hex(P.wood), K.wood, 0, SN); for (let i = 0; i < 4; i++) { const x = -0.22 + i * 0.147; B.rod([x, 0.09, 0.02], [x, 0.09, 0.07], 0.007, fc, K.metal, 5); B.rod([x, 0.09, 0.07], [x, 0.125, 0.075], 0.007, fc, K.metal, 5); } Pr.hat(B, -0.22, 0.09, 0.14, 0.92); B.lathe(0.074, -0.0, 0.05, [[0.02, 0], [0.02, 0.005]], 8, 0xc9a24a, K.metal); B.rod([0.074, 0.08, 0.05], [0.074, 0, 0.05], 0.004, 0xc9a24a, K.metal, 4); if (t >= 2) Pr.coat(B, 0.22, 0.06, 0.09, 0x2c3a52, 0.72, 0.3); }, 1.62); }
  if (r.t === 'wet' ) { take(0.55, () => { B.rod([-0.26, 0, 0.06], [0.26, 0, 0.06], 0.01, rich ? Pr.GOLD : 0xd5d9dc, K.metal, 6, true); Pr.towel(B, 0.3, 0.5, -0.06, -0.49, 0.075, 0xf6f4ee, hex(P.acc)); }, 1.4); return; }
  if (ART.has(r.t)) { // תמונות נוף — יותר ככל שהבית גדל
    const n = r.t === 'living' || r.t === 'entry' || r.t === 'hall' ? 1 + (t >= 3) + (t >= 6) : 1 + (t >= 5);
    for (let i = 0; i < n; i++) { const e = free[0]; if (!e || e.b - e.a < 0.6) break; const pw = Math.min(i ? 0.8 : 1.35, e.b - e.a - 0.16), ph = Math.min(0.92, pw * 0.68); take(pw, () => { Pr.landscape(B, pw, ph, fc, seed + i * 3, fk); const a = B.origin(0, 0, 0.026), b = B.origin(0, 0, 1.026), m = Math.min(0.06, pw * 0.06); X.frames.push({ f, room: r.t, x: a[0], y: a[1], z: a[2], nx: Math.round(b[0] - a[0]), nz: Math.round(b[2] - a[2]), w: pw - m * 2, h: ph - m * 2 }); }); }
    if (t >= 5) for (let i = 0; i < 2; i++) { const e = free.find((q) => q.b - q.a >= 0.45); if (!e) break; const o = []; take(0.2, () => { Pr.sconce(B, 0, 0.1, 0, rich ? Pr.GOLD : hex(P.metal)); o.push(B.origin(0, 0.3, 0.25)); }, 1.62); if (o[0]) lamps.push([...o[0], 0.24, 2]); }
  }
  // רמה 1–2 בלי חדר ילדים: פינת משחק קטנה וציורים
  if ((r.t === 'living' && t <= 3) && !g.kidsRoom) take(0.62, () => { for (let i = 0; i < 2; i++) Pr.kidDrawing(B, -0.16 + i * 0.32, 0, 0.006, 1, i + t, i ? -0.06 : 0.05); }, 1.45);
  if (r.t === 'master' && !g.kidsRoom && t <= 3) { const rg = g.items.find((q) => q.k === 'rug' && q.room === r.i); if (rg) { const [x, z] = X.toL(rg.x0 + 0.35, rg.y1 - 0.35); Pr.toyBlocks(B, x, y0 + 0.03, z, seed); const [x2, z2] = X.toL(rg.x1 - 0.3, rg.y1 - 0.3); Pr.toyBall(B, x2, y0 + 0.03, z2, 0.11); Pr.toyTrain(B, x + 0.75, y0 + 0.03, z + 0.12, 0.3, 3); } }
}

// ---------- מדרגות ----------
// מהלך מדרגות ישר: מהצד הדרומי (או הצפוני) עד הקומה הבאה; שלחים עם אף, רומים לבנים, שטיח בארמון, מעקה ועמודונים
function buildFlight(B, q, y0, fh, toL, P, t, segs) {
  const n = Math.max(12, Math.round(fh / 0.18)), rise = fh / n, len = q.y1 - q.y0, run = len / n, w = q.x1 - q.x0;
  const woodC = hex(P.wood), rich = t >= 6, tread = rich ? 0xf4efe4 : t === 5 ? 0xe6e0d4 : mul(woodC, 1.15), tk = t >= 5 ? K.marble : K.wood, riser = rich ? 0xe8dfcc : 0xf4f1e8, carpet = t >= 8 ? 0x24305c : t === 7 ? 0x7a2430 : 0;
  for (let i = 0; i < n; i++) {
    const top = y0 + (i + 1) * rise, sg = q.up === 'N' ? 1 : -1, yy = q.up === 'N' ? q.y1 - (i + 0.5) * run : q.y0 + (i + 0.5) * run, [cx, cz] = toL((q.x0 + q.x1) / 2, yy);
    const lo = Math.max(y0, top - rise * 2.2); // גוף המדרגה (מתחתיו — הדופן המשופעת)
    B.box(w, top - 0.03 - lo, run + 0.004, cx, (top - 0.03 + lo) / 2, cz, riser, S.paint, 0, i ? null : SB); B.box(w + 0.03, 0.032, run + 0.03, cx, top - 0.016, cz + sg * 0.013, tread, tk);
    if (carpet) { const e = sg > 0 ? { bottom: true, nz: true } : { bottom: true, pz: true }; B.box(w * 0.56, 0.006, run + 0.03, cx, top + 0.003, cz + sg * 0.014, carpet, K.fabric, 0, e); B.box(w * 0.56, rise - 0.03, 0.006, cx, top - rise / 2 - 0.012, cz + sg * (run / 2 + 0.006), carpet, K.fabric, 0, { top: true, bottom: true, nz: sg > 0, pz: sg < 0 }); B.box(w * 0.62, 0.012, 0.012, cx, top - rise + 0.012, cz + sg * (run / 2 + 0.012), Pr.GOLD, K.metal, 0, { nz: sg > 0, pz: sg < 0 }); }
  }
  // דפנות משופעות + הסגירה שמתחת למדרגות
  const [ax, az] = toL(q.x0, q.y0), [bx, bz] = toL(q.x1, q.y1), zl = q.up === 'N' ? bz : az, zh = q.up === 'N' ? az : bz, sc = rich ? 0xf0e8d8 : t >= 4 ? 0xf4f1e8 : mul(woodC, 1.05), sk = rich ? K.marble : t >= 4 ? S.paint : K.wood;
  for (const [x, nx] of [[ax - 0.005, -1], [bx + 0.005, 1]]) { const A = [x, y0, zl], C = [x, y0, zh], D = [x, y0 + fh - rise * 0.4, zh], E = [x, y0 + rise * 0.6, zl]; const f = (zh - zl) * nx < 0; B.edge = 0; if (f) B.quad(A, C, D, E, [nx, 0, 0], sc, sk); else B.quad(C, A, E, D, [nx, 0, 0], sc, sk); B.edge = 1; }
  { const [cx] = toL((q.x0 + q.x1) / 2, 0), nz = zh < zl ? -1 : 1; B.box(w, fh - rise, 0.02, cx, y0 + (fh - rise) / 2, zh + nz * 0.005, sc, sk, 0, SB); }
  // מעקה בצד הפתוח (מערב) וקורת יד
  const xr = ax - 0.02, ya = q.up === 'N' ? y0 + fh : y0, yb = q.up === 'N' ? y0 : y0 + fh, N = n, bal = rich ? Pr.GOLD : t >= 4 ? 0x2f3438 : mul(woodC, 1.1), bk = t >= 4 ? K.metal : K.wood;
  for (let i = 0; i < N; i++) { const k = (i + 0.5) / N, z = az + (bz - az) * k, y = ya + (yb - ya) * k; if (t >= 7) B.lathe(xr, y, z, [[0.016, 0], [0.028, 0.28], [0.014, 0.45], [0.016, 0.85]], 5, bal, bk); else B.box(0.022, 0.85, 0.022, xr, y + 0.42, z, bal, bk, 0, { top: true, bottom: true }); }
  B.rod([xr, ya + 0.87, az], [xr, yb + 0.87, bz], 0.03, t >= 8 ? 0x3a2416 : woodC, K.wood, 8, true);
  for (const [z, y] of [[az, ya], [bz, yb]]) { B.box(0.085, 1.0, 0.085, xr, y + 0.5, z, t >= 7 ? 0xf4efe4 : woodC, t >= 7 ? K.marble : K.wood, 0, SB); B.ball(0.055, xr, y + 1.05, z, t >= 6 ? Pr.GOLD : woodC, t >= 6 ? K.metal : K.wood, 9, 5); }
  segs.push([xr, az, xr, bz, 0.04, 'rail']);
}
// מעקה סביב פתח המדרגות בקומה העליונה (הצד שמגיעים אליו — פתוח)
function guard(B, q, y0, toL, P, t) {
  const [ax, az] = toL(q.x0, q.y0), [bx, bz] = toL(q.x1, q.y1), rich = t >= 6, c = rich ? Pr.GOLD : t >= 4 ? 0x2f3438 : mul(hex(P.wood), 1.1), k = t >= 4 ? K.metal : K.wood, wd = t >= 8 ? 0x3a2416 : hex(P.wood), low = q.up === 'N' ? bz : az;
  for (const [x0, z0, x1, z1] of [[ax, az, ax, bz], [bx, az, bx, bz], [ax, low, bx, low]]) {
    const L = Math.hypot(x1 - x0, z1 - z0), n = Math.round(L / 0.16); for (let i = 0; i <= n; i++) { const u = i / n; B.box(0.02, 0.9, 0.02, x0 + (x1 - x0) * u, y0 + 0.45, z0 + (z1 - z0) * u, c, k, 0, { top: true, bottom: true }); }
    B.rod([x0, y0 + 0.92, z0], [x1, y0 + 0.92, z1], 0.028, wd, K.wood, 7, true); B.segBox(x0, z0, x1, z1, y0 + 0.012, y0 + 0.06, 0.05, wd, K.wood, SB);
  }
}

// לבדיקות ולצילומים: המרכז של החדר הראשון מסוג type בקומה f
export function roomCenter(site, type, f = 0) {
  const r = (site.floors[f] || []).find((q) => q[0] === type);
  if (!r) return null;
  return { x: site.x0 + (r[1] + r[3]) / 2, z: site.z0 + (r[2] + r[4]) / 2 };
}
