// בית השחקן — הפנים: נבנה רק כשנכנסים (ומשוחרר ביציאה), לבניין הראשי של רמת החוץ, בעיצוב של רמת הפנים.
// לכל קומה: רצפות לפי סוג החדר (פרקט / אריחים / שיש), תקרה ומנורות, קירות פנימיים עם פתחי דלתות ומשקופים, ציפוי פנימי
// לקירות החיצוניים (עם החלונות של המעטפת — אותם פתחים בדיוק, layout.openings), זכוכית שקופה, מדרגות בין הקומות, מעקות
// במרפסות, וכל הריהוט של המחולל (plan8.js) — ואור אפוי מהמנורות (aBake), כמו בבית השכן.
// מחזיר גם את מה שההליכה צריכה: משטחים (רצפות, מדרגות, חורים), קירות (קטעים) ורהיטים (מלבנים) לכל קומה, ונקודות הפעולה.
import { createBuilder, K } from '../geom.js';
import { gen, WT, label } from './plan8.js';
import { placeItem, painting } from './furniture8.js';
import { WALL_T } from './layout.js';
import { Q } from './parts.js';

const hex = (s) => (typeof s === 'string' ? parseInt(s.slice(1), 16) : s);
const TILE_ROOMS = new Set(['wet', 'kitchen', 'storage', 'entry']);

// site — בניין מ-layout, hb — גובה הרצפה (מקומי), t — רמת הפנים
export function buildInterior8(site, hb, t) {
  const B = createBuilder(), G = createBuilder();
  const fh = site.fh, nf = site.nf;
  const toL = (x, y) => [site.x0 + x, site.z0 + y];
  const floors = [], lamps = [], actions = [];
  // מהלכי המדרגות: קומה f → f+1. בבית של 3 קומות המהלך השני במסלול צמוד (מעלה הפוך) — מדרגות "חוזרות"
  const flights = [];
  if (site.st) for (let f = 0; f < nf - 1; f++) {
    const [sx, sy, sw, sl] = site.st;
    const off = f * (sw + 0.12);
    flights.push({ f, x0: sx + off, x1: sx + off + sw, y0: sy, y1: sy + sl, up: f % 2 === 0 ? 'N' : 'S' });
  }
  for (let f = 0; f < nf; f++) {
    const g = gen(site, t, f);
    const P = g.P;
    const y0 = hb + f * fh, yc = y0 + fh - 0.16; // רצפה, תקרה
    const wallC = hex(P.wall), woodC = hex(P.wood);
    const hole = flights.find((q) => q.f === f - 1); // החור ברצפה (המהלך שמגיע מלמטה)
    const up = flights.find((q) => q.f === f);       // המהלך שעולה מכאן
    const roomFloors = [];
    // ---- רצפות ----
    for (const r of g.rooms) {
      const [ax, az] = toL(r.x0, r.y0), [bx, bz] = toL(r.x1, r.y1);
      const poly = [[ax, az], [bx, az], [bx, bz], [ax, bz]];
      const holes = [];
      if (hole && hole.x0 >= r.x0 - 0.01 && hole.x1 <= r.x1 + 0.01 && hole.y0 >= r.y0 - 0.01 && hole.y1 <= r.y1 + 0.01) {
        const [hx0, hz0] = toL(hole.x0, hole.y0), [hx1, hz1] = toL(hole.x1, hole.y1);
        holes.push([[hx0, hz0], [hx0, hz1], [hx1, hz1], [hx1, hz0]]);
      }
      const out = r.t === 'balcony' || r.t === 'terrace';
      const tile = TILE_ROOMS.has(r.t) || out;
      const col = out ? 0xd9cdb4 : tile ? hex(P.tile) : hex(P.floor);
      const kind = out ? K.tile : tile ? K.tile : P.marble ? K.marble : P.plank ? K.wood : t >= 5 ? K.marble : K.tile;
      B.flat(poly, y0 + 0.012, col, kind, true, holes, 0, 1.2);
      roomFloors.push({ poly, holes, out, t: r.t });
      if (!out) {
        // תקרה (לא מעל המהלך שעולה)
        const ch = [];
        if (up && up.x0 >= r.x0 - 0.01 && up.x1 <= r.x1 + 0.01 && up.y0 >= r.y0 - 0.01 && up.y1 <= r.y1 + 0.01) { const [hx0, hz0] = toL(up.x0, up.y0), [hx1, hz1] = toL(up.x1, up.y1); ch.push([[hx0, hz0], [hx0, hz1], [hx1, hz1], [hx1, hz0]]); }
        B.flat(poly, yc, t >= 7 ? 0xf6f0e2 : 0xf4f2ee, K.plaster, false, ch, 0, 1.4);
        // מנורת תקרה / נברשת
        const [cx, cz] = toL((r.x0 + r.x1) / 2, (r.y0 + r.y1) / 2);
        const big = (r.x1 - r.x0) * (r.y1 - r.y0) > 22;
        const chand = g.items.some((it) => it.k === 'chand' && it.room === r.i);
        if (chand) {
          B.cyl(0.03, 0.5, cx, yc - 0.25, cz, hex(P.metal), K.metal, 6);
          B.cyl(0.55, 0.12, cx, yc - 0.55, cz, hex(P.metal), K.metal, 14, true, 0.35);
          for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; B.cyl(0.05, 0.14, cx + Math.cos(a) * 0.52, yc - 0.45, cz + Math.sin(a) * 0.52, 0xfff1d0, K.lamp, 6); }
          B.cyl(0.25, 0.3, cx, yc - 0.78, cz, 0xfff1d0, K.lamp, 10, true, 0.1);
          lamps.push([cx, yc - 0.6, cz, 1.3]);
        } else {
          const lr = t >= 5 ? 0.32 : 0.22;
          B.cyl(lr, 0.05, cx, yc - 0.03, cz, 0xfff4e0, K.lamp, 12, true);
          if (t >= 5 && big) { for (const [dx, dz] of [[-1.4, 0], [1.4, 0]]) B.cyl(0.08, 0.02, cx + dx, yc - 0.01, cz + dz, 0xfff4e0, K.lamp, 8); }
          lamps.push([cx, yc - 0.2, cz, big ? 1.1 : 0.9]);
        }
        // פס קרניז בתקרה (רמות 6+)
        if (t >= 6) for (const [p, q] of [[poly[0], poly[1]], [poly[1], poly[2]], [poly[2], poly[3]], [poly[3], poly[0]]]) B.segBox(p[0], p[1], q[0], q[1], yc - 0.1, yc, 0.08, 0xfaf6ee, K.plaster);
      }
    }
    // ---- קירות פנימיים, משקופים ודלתות ----
    const segs = [], boxes = [];
    const ih = yc - y0;
    for (const w of g.walls) {
      const [ax, az] = toL(w.x0, w.y0), [bx, bz] = toL(w.x1, w.y1);
      if (w.bal) continue; // הקיר בין חדר למרפסת — הקיר החיצוני של המעטפת
      B.segBox(ax, az, bx, bz, y0, yc, WT, wallC, K.plaster);
      // פנל תחתון (סוקל)
      B.segBox(ax, az, bx, bz, y0, y0 + 0.09, WT + 0.02, t >= 6 ? 0xf8f4ea : woodC, t >= 6 ? K.marble : K.wood);
      segs.push([ax, az, bx, bz, WT / 2]);
    }
    for (const gp of g.gaps) {
      if (gp.r.some((r) => r.t === 'balcony')) continue;
      const a = gp.v ? toL(gp.x, gp.a) : toL(gp.a, gp.y), b = gp.v ? toL(gp.x, gp.b) : toL(gp.b, gp.y);
      // משקוף מעל הפתח
      B.segBox(a[0], a[1], b[0], b[1], y0 + 2.2, yc, WT, wallC, K.plaster);
      // מסגרת עץ
      const ux = gp.v ? 0 : 1, uz = gp.v ? 1 : 0;
      B.segBox(a[0], a[1], b[0], b[1], y0 + 2.15, y0 + 2.22, WT + 0.06, woodC, K.wood);
      for (const p of [a, b]) B.box(gp.v ? WT + 0.06 : 0.07, 2.2, gp.v ? 0.07 : WT + 0.06, p[0] - ux * 0.0, y0 + 1.1, p[1] - uz * 0.0, woodC, K.wood);
    }
    // ---- הציפוי הפנימי של הקירות החיצוניים (עם החלונות) ----
    const outline = (site.type === 'PH8' && f === 2) ? [[0, 0], [site.W, 0], [site.W, site.D], [12.4, site.D], [12.4, 7], [0, 7]] : [[0, 0], [site.W, 0], [site.W, site.D], [0, site.D]];
    const sideOf = (a, b) => (a[1] === 0 && b[1] === 0 ? 'N' : a[1] === site.D && b[1] === site.D ? 'S' : a[0] === 0 && b[0] === 0 ? 'W' : a[0] === site.W && b[0] === site.W ? 'E' : 'X');
    for (let e = 0; e < outline.length; e++) {
      const a = outline[e], b = outline[(e + 1) % outline.length];
      const side = sideOf(a, b);
      const [ax, az] = toL(a[0], a[1]), [bx, bz] = toL(b[0], b[1]);
      const L = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / L, uz = (bz - az) / L;
      const nx = uz, nz = -ux; // החוצה
      const ins = WALL_T + 0.012;
      const px = -nx * ins, pz = -nz * ins;
      const holes = [];
      if (side !== 'X') {
        for (const o of site.openings) {
          if (o.side !== side || o.f !== f) continue;
          let pa, pb;
          if (side === 'N') { pa = o.a - a[0]; pb = o.b - a[0]; }
          else if (side === 'S') { pa = a[0] - o.b; pb = a[0] - o.a; }
          else if (side === 'E') { pa = o.a - a[1]; pb = o.b - a[1]; }
          else { pa = a[1] - o.b; pb = a[1] - o.a; }
          if (pb <= 0 || pa >= L) continue;
          holes.push({ a: pa, b: pb, lo: o.lo, hi: o.hi, o });
        }
      } else if (site.type === 'PH8' && Math.abs(a[1] - 7) < 0.01 && Math.abs(b[1] - 7) < 0.01) {
        for (const c of [2.2, 6.2, 10.2]) holes.push({ a: L - c - 0.75, b: L - c + 0.75, lo: 0, hi: 2.5, o: { kind: 'french' } });
      }
      // ציפוי עם פתחים (רק עד התקרה)
      const lin = (s0, s1, lo, hi) => { if (s1 - s0 > 0.01 && hi - lo > 0.01) B.segBox(ax + ux * s0 + px, az + uz * s0 + pz, ax + ux * s1 + px, az + uz * s1 + pz, lo, hi, 0.024, wallC, K.plaster); };
      let cur = 0;
      for (const h of holes.slice().sort((p, q) => p.a - q.a)) {
        lin(cur, h.a, y0, yc);
        lin(h.a, h.b, y0, y0 + h.lo);
        lin(h.a, h.b, y0 + Math.min(h.hi, ih), yc);
        // זכוכית שקופה, אדן פנימי, וילון (מרמה 4)
        const mx = ax + ux * (h.a + h.b) / 2 - nx * (WALL_T / 2), mz = az + uz * (h.a + h.b) / 2 - nz * (WALL_T / 2);
        const ry = Math.atan2(-uz, ux);
        if (h.o.kind !== 'door') G.box(h.b - h.a - 0.08, h.hi - h.lo - 0.08, 0.02, mx, y0 + (h.lo + h.hi) / 2, mz, 0xc6ddd2, K.glass, ry);
        if (h.o.kind === 'win' && h.lo > 0.1) B.box(h.b - h.a + 0.1, 0.04, 0.18, mx - nx * 0.12, y0 + h.lo, mz - nz * 0.12, t >= 6 ? 0xf2ede4 : woodC, t >= 6 ? K.marble : K.wood, ry);
        if (t >= 4 && h.o.kind !== 'door') for (const sgn of [-1, 1]) B.box(0.22, Math.min(h.hi + 0.15, ih) - 0.05, 0.06, mx + ux * sgn * ((h.b - h.a) / 2 + 0.14) - nx * 0.2, y0 + (Math.min(h.hi + 0.15, ih)) / 2, mz + uz * sgn * ((h.b - h.a) / 2 + 0.14) - nz * 0.2, hex(P.fab), K.fabric, ry);
        if (h.o.kind === 'door') {
          // הדלת הראשית מבפנים: עלה דלת וידית
          B.box(h.b - h.a - 0.12, 2.1, 0.05, mx - nx * 0.02, y0 + 1.05, mz - nz * 0.02, hex(site.T.door || '#6b4a2e'), K.lacquer, ry);
          B.box(0.04, 0.14, 0.06, mx - nx * 0.06 + ux * ((h.b - h.a) / 2 - 0.15), y0 + 1.0, mz - nz * 0.06 + uz * ((h.b - h.a) / 2 - 0.15), 0xd4af37, K.metal, ry);
        }
        cur = h.b;
      }
      lin(cur, L, y0, yc);
      // התנגשות: הקיר החיצוני — חוץ מדלתות המרפסת (french) בקומות העליונות
      const exitHoles = holes.filter((h) => h.o.kind === 'french' && f > 0).map((h) => [h.a, h.b]).sort((p, q) => p[0] - q[0]);
      let c0 = 0;
      for (const [ha, hb2] of exitHoles) { if (ha > c0) segs.push([ax + ux * c0 - nx * WALL_T / 2, az + uz * c0 - nz * WALL_T / 2, ax + ux * ha - nx * WALL_T / 2, az + uz * ha - nz * WALL_T / 2, WALL_T / 2]); c0 = hb2; }
      segs.push([ax + ux * c0 - nx * WALL_T / 2, az + uz * c0 - nz * WALL_T / 2, bx - nx * WALL_T / 2, bz - nz * WALL_T / 2, WALL_T / 2]);
    }
    // מעקות המרפסת (התנגשות) — הצלעות החיצוניות של חדר המרפסת / מרפסת הגג
    for (const w of g.outer) if (w.rail) { const [ax, az] = toL(w.x0, w.y0), [bx, bz] = toL(w.x1, w.y1); segs.push([ax, az, bx, bz, 0.06]); }
    // ---- הריהוט ----
    for (const it of g.items) {
      if (it.k === 'stairs' || it.k === 'chand') continue;
      // פריטים שחוסמים מהלך מדרגות (בבית של 3 קומות)
      if (flights.some((q) => (q.f === f || q.f === f - 1) && it.x0 < q.x1 && it.x1 > q.x0 && it.y0 < q.y1 + 0.6 && it.y1 > q.y0 - 0.6) && it.k !== 'rug' && it.k !== 'mat') continue;
      placeItem(B, it, P, y0 + 0.012, toL, t);
      const solid = !(it.k === 'rug' || it.k === 'mat' || it.k === 'panel' || it.k === 'chand' || it.k === 'swatch' || it.k === 'chair' || it.k === 'dchair' || it.k === 'turntable');
      if (solid) { const [cx, cz] = toL((it.x0 + it.x1) / 2, (it.y0 + it.y1) / 2); boxes.push({ x: cx, z: cz, hw: (it.x1 - it.x0) / 2, hd: (it.y1 - it.y0) / 2, c: 1, s: 0 }); }
      if (it.act && it.ap && it.k !== 'stairs') { const [px, pz] = toL(it.ap[0], it.ap[1]); const [ix0, iz0] = toL((it.x0 + it.x1) / 2, (it.y0 + it.y1) / 2); actions.push({ f, k: it.k, act: it.act, x: px, z: pz, y: y0, cx: ix0, cz: iz0, face: it.face, chair: !!it.chair, label: label(it, f) }); }
    }
    // ---- תמונות נוף על הקירות הפנימיים (סלון, חדרי שינה, פינת אוכל, חדר עבודה, מבואה, ספרייה) ----
    const ART = new Set(['living', 'master', 'guest', 'dining', 'office', 'entry', 'lounge', 'hall', 'library']);
    let seed = f * 31 + t * 7;
    for (const r of g.rooms) {
      if (!ART.has(r.t)) continue;
      const cx = (r.x0 + r.x1) / 2, cy = (r.y0 + r.y1) / 2;
      let best = null;
      for (const w of g.walls) {
        if (w.bal) continue;
        const vert = Math.abs(w.x1 - w.x0) < 1e-6;
        const onB = vert ? (Math.abs(w.x0 - r.x0) < 1e-6 || Math.abs(w.x0 - r.x1) < 1e-6) && Math.min(w.y0, w.y1) >= r.y0 - 1e-6 && Math.max(w.y0, w.y1) <= r.y1 + 1e-6
          : (Math.abs(w.y0 - r.y0) < 1e-6 || Math.abs(w.y0 - r.y1) < 1e-6) && Math.min(w.x0, w.x1) >= r.x0 - 1e-6 && Math.max(w.x0, w.x1) <= r.x1 + 1e-6;
        if (!onB) continue;
        const len = Math.hypot(w.x1 - w.x0, w.y1 - w.y0);
        if (len < 1.5) continue;
        // לא מעל רהיט גבוה
        const mx = (w.x0 + w.x1) / 2, my = (w.y0 + w.y1) / 2;
        if (g.items.some((it) => it.h > 1.3 && mx > it.x0 - 0.6 && mx < it.x1 + 0.6 && my > it.y0 - 0.6 && my < it.y1 + 0.6)) continue;
        if (!best || len > best.len) best = { w, len, vert, mx, my };
      }
      if (!best) continue;
      const pw = Math.min(1.3, best.len - 0.6), ph = Math.min(0.95, pw * 0.7);
      const dirx = best.vert ? Math.sign(cx - best.mx) : 0, diry = best.vert ? 0 : Math.sign(cy - best.my);
      const [px, pz] = toL(best.mx + dirx * (WT / 2 + 0.025), best.my + diry * (WT / 2 + 0.025));
      const ry = dirx > 0 ? Math.PI / 2 : dirx < 0 ? -Math.PI / 2 : diry > 0 ? 0 : Math.PI;
      B.at(px, y0 + 1.6, pz, ry);
      painting(B, pw, ph, t >= 6 ? 0xc9a24a : woodC, seed++);
      B.pop();
    }
    // ---- המדרגות ----
    if (up) buildFlight(B, up, y0, fh, toL, P, t, segs);
    floors.push({ f, y0, yc, rooms: roomFloors, segs, boxes, hole: hole ? [toL(hole.x0, hole.y0), toL(hole.x1, hole.y1)] : null });
  }
  // הכניסה: נקודת העמידה מבפנים מול הדלת
  const [ix, iz] = toL(site.doorX, site.D - 0.75);
  // ---- אור אפוי ----
  bakeLights(B, lamps, fh);
  const fl = flights.map((q) => { const [ax, az] = toL(q.x0, q.y0), [bx, bz] = toL(q.x1, q.y1); return { f: q.f, x0: ax, z0: az, x1: bx, z1: bz, up: q.up, y0: hb + q.f * fh, rise: fh }; });
  return { main: B.build(), glass: G.build(), tris: B.tris + G.tris, floors, flights: fl, actions, entry: { x: ix, z: iz, y: hb, yaw: 0 }, fh, nf, hb };
}

// מהלך מדרגות ישר: מהצד הדרומי (או הצפוני) עד הקומה הבאה; מעקה ועמודים
function buildFlight(B, q, y0, fh, toL, P, t, segs) {
  const n = Math.max(12, Math.round(fh / 0.18));
  const rise = fh / n, len = q.y1 - q.y0, run = len / n;
  const woodC = hex(P.wood), stepC = t >= 6 ? 0xf2ede4 : hex(P.floor);
  for (let i = 0; i < n; i++) {
    const top = y0 + (i + 1) * rise;
    // i=0 — המדרגה הראשונה בצד שמתחילים ממנו
    const yy = q.up === 'N' ? q.y1 - (i + 0.5) * run : q.y0 + (i + 0.5) * run;
    const [cx, cz] = toL((q.x0 + q.x1) / 2, yy);
    B.box(q.x1 - q.x0, top - y0, run + 0.005, cx, (top + y0) / 2, cz, i % 2 ? woodC : stepC, i % 2 ? K.wood : t >= 6 ? K.marble : K.wood, 0, { bottom: true });
  }
  // מעקה בצד הפתוח (מערב) וקורת יד
  const [ax, az] = toL(q.x0 - 0.02, q.y0), [bx, bz] = toL(q.x0 - 0.02, q.y1);
  const ya = q.up === 'N' ? y0 + fh : y0, yb = q.up === 'N' ? y0 : y0 + fh;
  const N = 8;
  for (let i = 0; i <= N; i++) { const k = i / N; const x = ax + (bx - ax) * k, z = az + (bz - az) * k, yy = ya + (yb - ya) * k; B.box(0.04, 0.9, 0.04, x, yy + 0.45, z, t >= 7 ? 0xd4af37 : 0x3a3f44, K.metal); }
  B.rod([ax, ya + 0.92, az], [bx, yb + 0.92, bz], 0.03, woodC, K.wood, 6, true);
  segs.push([ax, az, bx, bz, 0.04, 'rail']);
}

// אור אפוי לכל קודקוד: סכום המנורות בקומה (דעיכה עם המרחק), כמו interior.js של בית השכן
function bakeLights(B, lamps, fh) {
  const { pos, bake, kind } = B.arrays;
  for (let i = 0, v = 0; i < pos.length; i += 3, v++) {
    if (kind[v] === K.glass || kind[v] === K.lamp) { bake[v] = 1; continue; }
    const x = pos[i], y = pos[i + 1], z = pos[i + 2];
    let s = 0;
    for (const L of lamps) {
      if (Math.abs(y - L[1]) > fh * 0.9) continue;
      const d = Math.hypot(x - L[0], (y - L[1]) * 0.7, z - L[2]);
      s += L[3] * Math.max(0, 1 - d / 5.5) ** 1.5;
    }
    bake[v] = Math.min(0.7, 0.06 + s * 0.42);
  }
}

// לבדיקות ולצילומים: המרכז של החדר הראשון מסוג type בקומה f
export function roomCenter(site, type, f = 0) {
  const r = (site.floors[f] || []).find((q) => q[0] === type);
  if (!r) return null;
  return { x: site.x0 + (r[1] + r[3]) / 2, z: site.z0 + (r[2] + r[4]) / 2 };
}
