// פנים — ערכת החלקים המשותפת לקניון ולכל עסק בעיר. חדר חדש = פונקציה אחת שקוראת לחלקים האלה (rooms/*.js) — זול ומהיר.
//
// מערכת הצירים בחדר: החזית (הדלת) ב-z=0, פנימה = ‎+z, ‏x=0 באמצע, y למעלה. כל רהיט "פונה" ל-‎-z (אל הדלת): הגב שלו ב-z=0 של עצמו.
// הצבה: K.at(x, z, rot, fn) — rot: ‏0 = פונה לדלת, Math.PI/2 = פונה שמאלה (‎-x) · ‎-Math.PI/2 = פונה ימינה (‎+x) · Math.PI = גב לדלת.
// קיצורים: K.back(x, fn) — צמוד לקיר האחורי · K.left(z, fn) / K.right(z, fn) — צמוד לקיר שמאל/ימין (פונה פנימה).
// כל חלק דואג לבד להתנגשות, לצל המגע על הרצפה ולהצללה. ראו docs/v2/gfx_inside1.md — "איך מוסיפים עסק".
import { S } from './material.js';
import { goodsUV, ROW_LEN, ROW_H, ROW_W, rng, singles } from './goods.js';
import { shade, rgb, mixc } from './geom.js';
export { S, shade, mixc, rng };

const WHITE = '#ffffff';
export const COL = {
  dark: '#2a2e33', black: '#16181b', chrome: '#cfd4d8', steel: '#9aa2a9', white: '#f1eee6', cream: '#e9dfcc', wood: '#a06a3c', woodDark: '#5b3a22', woodLight: '#c99a63', oak: '#b58550',
  counter: '#ece8df', brass: '#c79a45', green: '#3f7a45', price: '#f6f2e4', led: '#ffe2b0',
};
const ROW_M = 0.375; // גובה שורת סחורה במטרים (96 פיקסל)

export function createKit({ geo, glass, map, labels, y2 = 0 }) {
  const segs = [], boxes = [], spots = [], doors = [], services = [], blobs = [], counters = [], steams = [];
  const st = []; let F = { W: 10, D: 10, H: 4, lv: 0, clip: null, tag: 'room', seed: 1 };
  let R = rng(7);
  const rect = (x0, z0, x1, z1) => { const p = [geo.pt(x0, z0), geo.pt(x1, z0), geo.pt(x1, z1), geo.pt(x0, z1)]; const xs = p.map((q) => q[0]), zs = p.map((q) => q[1]); return [Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)]; };

  const K = {
    geo, glass, map, labels, segs, boxes, spots, doors, services, counters, steams, S, COL,
    get F() { return F; }, get W() { return F.W; }, get D() { return F.D; }, get H() { return F.H; }, rnd: () => R(),
    // ---------- מסגרות ----------
    /** מסגרת של חדר: מקור באמצע הדלת. o: {W, D, H, lv, tag, y, clip:false} */
    frame(x, z, rot, o, fn) {
      st.push([F, R]); geo.push(x, o.y || 0, z, rot); glass.push(x, o.y || 0, z, rot);
      F = { ...F, ...o }; if (o.clip !== false) F.clip = rect(-F.W / 2, 0, F.W / 2, F.D);
      R = rng((o.seed || 1) * 7919 + 13);
      try { fn(K); } finally { geo.pop(); glass.pop(); [F, R] = st.pop(); }
    },
    /** אותו דבר בצעדים: gen — generator (או פונקציה שמחזירה אחד), עם yield בין החלקים — שום צעד לא חוסם את המסך */
    * frameSteps(x, z, rot, o, gen) {
      st.push([F, R]); geo.push(x, o.y || 0, z, rot); glass.push(x, o.y || 0, z, rot);
      F = { ...F, ...o }; if (o.clip !== false) F.clip = rect(-F.W / 2, 0, F.W / 2, F.D);
      R = rng((o.seed || 1) * 7919 + 13);
      try { yield* gen(K); } finally { geo.pop(); glass.pop(); [F, R] = st.pop(); }
    },
    at(x, z, rot, fn, y = 0) { geo.push(x, y, z, rot); glass.push(x, y, z, rot); try { fn(K); } finally { geo.pop(); glass.pop(); } },
    back(x, fn, off = 0.06) { K.at(x, F.D - off, 0, fn); },
    left(z, fn, off = 0.06) { K.at(-F.W / 2 + off, z, -Math.PI / 2, fn); },
    right(z, fn, off = 0.06) { K.at(F.W / 2 - off, z, Math.PI / 2, fn); },
    // ---------- יסודות ----------
    box: geo.box, cyl: geo.cyl, rod: geo.rod, ball: geo.ball, torus: geo.torus,
    /** התנגשות + צל מגע על הרצפה */
    solid(x0, z0, x1, z1, h = 1) { const r = rect(x0, z0, x1, z1); boxes.push({ x: (r[0] + r[2]) / 2, z: (r[1] + r[3]) / 2, hw: (r[2] - r[0]) / 2, hd: (r[3] - r[1]) / 2, lv: F.lv, top: h }); map.box(r[0], r[1], r[2], r[3], h, F.lv); },
    shadow(x0, z0, x1, z1, h = 1) { const r = rect(x0, z0, x1, z1); map.box(r[0], r[1], r[2], r[3], h, F.lv); },
    seg(ax, az, bx, bz, t = 0.2) { const a = geo.pt(ax, az), b = geo.pt(bx, bz); segs.push([a[0], a[1], b[0], b[1], t / 2, F.lv]); },
    /** לוח שטוח שפונה ל-‎-z: מרכז תחתון (x, y, z), רוחב w, גובה h, uv */
    panel(x, y, z, w, h, c, k, o = {}) { const a = o.ao == null ? 1 : o.ao; geo.quad([x + w / 2, y, z], [x - w / 2, y, z], [x - w / 2, y + h, z], [x + w / 2, y + h, z], [0, 0, -1], c, k, [a * (o.aoB || 1), a * (o.aoB || 1), a, a], o); },
    /** תא מאטלס הסחורה. glow 0..1 — מואר מבפנים */
    card(name, x, y, z, w, h, o = {}) { K.panel(x, y, z, w, h, o.tint || WHITE, o.glow != null ? S.cardGlow : S.card, { uv: goodsUV(name, o.u0 || 0, o.u1 == null ? 1 : o.u1), e: o.glow != null ? o.glow * 255 : 0, ao: o.ao == null ? 1 : o.ao, aoB: o.aoB || 1 }); },
    /** שלט מאטלס השלטים (תא שנוצר ב-K.label). e — זוהר 0..1. y — תחתית */
    sign(name, x, y, z, w, h, e = 0.6) { const uv = labels.uv(name); if (uv) K.panel(x, y, z, w, h, WHITE, S.sign, { uv, e: e * 255 }); },
    label: (name, w, h, draw) => labels.cell(name, w, h, draw),
    // ---------- מעטפת ----------
    /** רצפה (עם מפת האור) — k אחד מ-S.stone/parquet/tile/checker/concrete/carpet */
    floor(x0, z0, x1, z1, c, k = S.tile, p = 40, H = F.H, y = 0) { const a = H / 16; geo.quad([x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0], [0, 1, 0], c, k, a, { p }); },
    rug(x0, z0, x1, z1, c, c2) { K.floor(x0, z0, x1, z1, c, S.carpet, 0, F.H, 0.012); if (c2) K.floor(x0 + 0.18, z0 + 0.18, x1 - 0.18, z1 - 0.18, c2, S.carpet, 0, F.H, 0.016); },
    /** תקרה עם הצללה בפינות */
    ceil(x0, z0, x1, z1, y, c, k = S.plaster, o = {}) {
      const m = Math.min(1.2, (x1 - x0) / 3, (z1 - z0) / 3), X = [x0, x0 + m, x1 - m, x1], Z = [z0, z0 + m, z1 - m, z1], e = o.edge == null ? 0.66 : o.edge;
      const ao = (i, j) => (i === 0 || i === 3 ? e : 1) * (j === 0 || j === 3 ? e : 1);
      for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) geo.quad([X[i], y, Z[j]], [X[i + 1], y, Z[j]], [X[i + 1], y, Z[j + 1]], [X[i], y, Z[j + 1]], [0, -1, 0], c, k, [ao(i, j), ao(i + 1, j), ao(i + 1, j + 1), ao(i, j + 1)], o);
    },
    /** קיר פנימי שפונה פנימה, מ-(ax,az) ל-(bx,bz) (הפנים משמאל להולך מ-a ל-b כשמביטים מלמעלה… ראו walls) עם AO בפינות, למטה ולמעלה */
    wall(ax, az, bx, bz, y0, y1, c, k = S.plaster, o = {}) {
      const L = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / L, uz = (bz - az) / L, n = [-uz, 0, ux];
      const m = Math.min(0.9, L / 3), v = Math.min(0.6, (y1 - y0) / 3), T = [0, m, L - m, L], Y = [y0, y0 + v, y1 - v, y1], eg = o.edge == null ? 0.72 : o.edge;
      const ao = (i, j) => (i === 0 || i === 3 ? eg : 1) * (j === 0 ? 0.68 : j === 3 ? 0.80 : 1);
      const P = (t, y) => [ax + ux * t, y, az + uz * t];
      for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) geo.quad(P(T[i], Y[j]), P(T[i + 1], Y[j]), P(T[i + 1], Y[j + 1]), P(T[i], Y[j + 1]), n, c, k, [ao(i, j), ao(i + 1, j), ao(i + 1, j + 1), ao(i, j + 1)], o);
    },
    /** שלושת קירות החדר (שמאל, אחורה, ימין): צבע, פנל תחתון אופציונלי (wains: {h, c, k}), פס עליון (trim), והתנגשות */
    walls({ c = '#e9e2d4', k = S.plaster, back = null, wains = null, trim = null, kb = null } = {}) {
      const w = F.W / 2, d = F.D, h = F.H;
      const L = [[-w, 0, -w, d, c, k], [-w, d, w, d, back || c, kb || k], [w, d, w, 0, c, k]];
      for (const [ax, az, bx, bz, cc, kk] of L) {
        // הנורמל פנימה: הקיר נבנה מ-b ל-a כדי שיפנה לחדר
        if (wains) { K.wall(bx, bz, ax, az, 0, wains.h, wains.c, wains.k == null ? S.wood : wains.k); K.wall(bx, bz, ax, az, wains.h, h, cc, kk); } else K.wall(bx, bz, ax, az, 0, h, cc, kk);
        K.seg(ax, az, bx, bz, 0.24); K.shadow(Math.min(ax, bx) - 0.05, Math.min(az, bz) - 0.05, Math.max(ax, bx) + 0.05, Math.max(az, bz) + 0.05, 0.5);
      }
      const base = trim || shade(wains ? wains.c : c, 0.6);
      geo.box(-w, 0, 0, -w + 0.03, 0.12, d, base, S.gloss); geo.box(w - 0.03, 0, 0, w, 0.12, d, base, S.gloss); geo.box(-w, 0, d - 0.03, w, 0.12, d, base, S.gloss);
      if (wains) { const y = wains.h, t = shade(wains.c, 1.2); geo.box(-w, y, 0, -w + 0.05, y + 0.05, d, t, S.wood); geo.box(w - 0.05, y, 0, w, y + 0.05, d, t, S.wood); geo.box(-w, y, d - 0.05, w, y + 0.05, d, t, S.wood); }
    },
    // ---------- תאורה ----------
    /** אור בלבד (כתם על הרצפה והקירות) */
    light(x, z, r = 3, i = 0.8, c = null, w = 0, d = 0, vis = false) { const p = geo.pt(x, z), q = Math.abs(Math.sin(geo.rot())) > 0.7; map.lamp({ x: p[0], z: p[1], r, i, c: c || undefined, w: q ? d : w, d: q ? w : d, vis, lv: F.lv, clip: F.clip }); }, // vis — גוף תאורה אמיתי (משתקף ברצפה); אחרת רק אור
    /** פנל תקרה מואר w×d */
    lampPanel(x, z, w = 1.2, d = 0.3, o = {}) { const y = o.y || F.H; geo.box(x - w / 2 - 0.04, y - 0.05, z - d / 2 - 0.04, x + w / 2 + 0.04, y, z + d / 2 + 0.04, o.frame || '#d9d5cc', S.metal, { skip: 't', aoB: 1 }); geo.quad([x - w / 2, y - 0.055, z - d / 2], [x + w / 2, y - 0.055, z - d / 2], [x + w / 2, y - 0.055, z + d / 2], [x - w / 2, y - 0.055, z + d / 2], [0, -1, 0], o.color || '#fff0d8', S.lamp); K.light(x, z, o.r || 2.6, o.i || 0.75, o.c, w, d, true); },
    /** מנורה תלויה: style ‏'dome' | 'globe' | 'cone' | 'cage' */
    pendant(x, z, y, o = {}) {
      const r = o.r || 0.24, top = o.top || F.H, c = o.color || COL.dark;
      geo.rod([x, y + r * 0.8, z], [x, top, z], 0.012, COL.black, S.plain, { seg: 3 });
      if (o.style === 'globe') geo.ball(x, y, z, r * 0.8, '#fff0d0', S.lamp, { seg: 8 });
      else if (o.style === 'cone') { geo.cyl(x, y, z, r, r * 1.1, c, S.gloss, { r2: 0.04, caps: '' , seg: 12 }); geo.ball(x, y + 0.03, z, r * 0.42, '#fff0d0', S.lamp, { seg: 6 }); }
      else { geo.cyl(x, y, z, r, r * 0.55, c, S.gloss, { r2: r * 0.35, seg: 12 }); geo.cyl(x, y - 0.012, z, r * 0.9, 0.01, '#fff0d0', S.lamp, { caps: 'b', seg: 12 }); }
      K.light(x, z, o.lr || 2.0, o.i || 0.8, o.c || [1, 0.82, 0.58], r, r, true);
    },
    /** מסילה עם ספוטים לאורך x (או z): מאירה מדפים */
    track(x0, x1, z, n = 4, o = {}) { const y = (o.y || F.H) - 0.12; geo.box(x0, y + 0.08, z - 0.03, x1, y + 0.12, z + 0.03, COL.black, S.metal); for (let i = 0; i < n; i++) { const x = x0 + (x1 - x0) * (i + 0.5) / n; geo.cyl(x, y - 0.12, z, 0.06, 0.18, o.color || COL.black, S.gloss, { seg: 7, r2: 0.045 }); geo.cyl(x, y - 0.13, z, 0.052, 0.01, '#fff0d8', S.lamp, { caps: 'b', seg: 7 }); K.light(x, z + (o.aim || 0), o.r || 1.5, o.i || 0.7, o.c, 0.14, 0.14, true); } },
    /** פס לד זוהר (מתחת למדף, מאחורי דלפק) */
    led(x0, y, z, x1, c = COL.led, e = 0.8) { geo.box(x0, y, z - 0.012, x1, y + 0.025, z + 0.012, c, S.glow, { e: e * 255 }); },
    // ---------- סחורה ----------
    /** שורת סחורה על מדף: מ-x0 עד x1, על גובה y, החזית ב-z (פונה ל-‎-z); עומק ד = גוף מאחור. sc — קנה מידה.
     *  '@school|cleankit' — מוצרים בודדים (goods.js · SINGLE) זה ליד זה, בקבוצות לפי הסדר */
    row(name, x0, x1, y, z, o = {}) {
      const sc = o.sc || 1, hM = ROW_M * sc, L = x1 - x0; if (L < 0.08) return;
      if (typeof name === 'string' && name[0] === '@') { singles(K, name.slice(1).split('|'), x0, x1, y, z, sc, { glow: o.glow, tint: o.tint, ao: 1 }); return; }
      const len = ROW_LEN * sc; let x = x1, u = o.u == null ? R() * 0.5 : o.u;
      const names = Array.isArray(name) ? name : [name];
      while (x > x0 + 0.02) {
        const w = Math.min(x - x0, len * (1 - u)), nm = names.length === 1 ? names[0] : names[Math.floor(R() * names.length)];
        const u1 = u + w / len, jz = o.jit === 0 ? 0 : (R() - 0.5) * 0.03;
        K.card(nm, x - w / 2, y, z + jz, w, hM, { u0: u, u1, glow: o.glow, tint: o.tint, ao: o.ao || 0.96, aoB: 0.80 });
        if (o.deep !== 0) K.card(nm, x - w / 2, y, z + 0.13 + jz, w, hM * 0.97, { u0: Math.max(0, u - 0.05), u1: Math.max(0, u - 0.05) + w / len, glow: o.glow != null ? o.glow * 0.5 : undefined, tint: '#8d8780', ao: 0.7, aoB: 0.75 });
        x -= w; u = R() * 0.4;
      }
    },
    /** יחידת מדפים לקיר (גב ב-z=0, פונה ל-‎-z). goods: שם או רשימה לפי מדף (מלמטה למעלה); o: {h, n, d, c, k, side, top, base, price, led, sc, glow} */
    shelf(L, goods, o = {}) {
      const h = o.h || 2.2, n = o.n || 4, d = o.d || 0.42, c = o.c || COL.oak, k = o.k == null ? S.wood : o.k, y0 = o.y0 == null ? 0.16 : o.y0, x0 = -L / 2, x1 = L / 2;
      geo.box(x0, 0, -0.04, x1, h, 0, o.backC || shade(c, 0.62), k, { skip: 'k', aoB: 0.7 });
      for (const x of [x0, x1 - 0.04]) geo.box(x, 0, -d, x + 0.04, h, 0, c, k);
      if (L > 3.2) { const m = Math.round(L / 2.2); for (let i = 1; i < m; i++) { const x = x0 + L * i / m; geo.box(x - 0.015, 0, -d + 0.02, x + 0.015, h, 0, shade(c, 0.86), k, { skip: 'kb' }); } }
      if (y0 > 0.05) geo.box(x0, 0, -d + 0.04, x1, y0 - 0.03, -0.04, shade(c, 0.55), k);
      const st2 = (h - y0 - (o.top === 0 ? 0 : 0.06)) / n;
      for (let i = 0; i < n; i++) {
        const y = y0 + i * st2, gn = Array.isArray(goods) ? goods[i % goods.length] : goods;
        geo.box(x0 + 0.03, y - 0.03, -d, x1 - 0.03, y, -0.03, c, k, { aoB: 0.62, aoT: 0.86 });
        if (o.price !== 0) geo.box(x0 + 0.04, y - 0.045, -d - 0.012, x1 - 0.04, y - 0.002, -d, o.price || COL.price, S.plain, { skip: 'ktlr' });
        if (gn) K.row(gn, x0 + 0.06, x1 - 0.06, y, -d + 0.07, { sc: Math.min(o.sc || 1, (st2 - 0.05) / ROW_M), glow: o.glow, tint: o.tint });
        if (o.led) K.led(x0 + 0.06, y + st2 - 0.06, -d + 0.05, x1 - 0.06, o.led, 0.7);
      }
      if (o.top !== 0) geo.box(x0 - 0.02, h - 0.05, -d - 0.03, x1 + 0.02, h + 0.03, 0, o.topC || shade(c, 1.12), k);
      if (o.led) K.light(0, -d - 0.35, 0.9, 0.35, [1, 0.86, 0.62], L * 0.8, 0);
      if (o.solid !== 0) K.solid(x0, -d - 0.02, x1, 0.05, h);
    },
    /** גונדולה דו־צדדית במרכז החדר (לאורך x). goods — צד קדמי, goods2 — צד אחורי */
    gondola(L, goods, goods2, o = {}) {
      const g2 = goods2 || goods, d = o.d || 0.42, oo = { c: '#dedbd2', k: S.metal, h: 1.7, n: 4, ...o, solid: 0 };
      K.at(0, 0, 0, () => K.shelf(L, goods, oo)); K.at(0, 0, Math.PI, () => K.shelf(L, g2, oo));
      if (o.ends !== 0) for (const s of [-1, 1]) K.at(s * (L / 2 + 0.02), 0, s > 0 ? -Math.PI / 2 : Math.PI / 2, () => { K.shelf(d * 1.9, o.endGoods || goods, { ...oo, d: 0.3 }); });
      K.solid(-L / 2 - (o.ends === 0 ? 0 : 0.34), -d - 0.02, L / 2 + (o.ends === 0 ? 0 : 0.34), d + 0.02, oo.h);
    },
    /** שולחן תצוגה עם סחורה: שורות בשתי קומות */
    table(w, d, goods, o = {}) {
      const h = o.h || 0.78, c = o.c || COL.woodLight, k = o.k == null ? S.wood : o.k;
      geo.box(-w / 2, h - 0.06, -d / 2, w / 2, h, d / 2, c, k, { aoB: 0.7 });
      if (o.legs) for (const x of [-1, 1]) for (const z of [-1, 1]) geo.box(x * (w / 2 - 0.08) - 0.03, 0, z * (d / 2 - 0.08) - 0.03, x * (w / 2 - 0.08) + 0.03, h - 0.06, z * (d / 2 - 0.08) + 0.03, o.legC || shade(c, 0.6), k);
      else geo.box(-w / 2 + 0.06, 0, -d / 2 + 0.06, w / 2 - 0.06, h - 0.06, d / 2 - 0.06, shade(c, 0.72), k);
      if (goods) { const gs = Array.isArray(goods) ? goods : [goods]; K.row(gs[0], -w / 2 + 0.08, w / 2 - 0.08, h, -d / 2 + 0.12, { sc: o.sc || 0.8 }); if (d > 0.7) { geo.box(-w / 2 + 0.1, h, -0.04, w / 2 - 0.1, h + 0.16, 0.28 * d, shade(c, 0.9), k); K.row(gs[1] || gs[0], -w / 2 + 0.12, w / 2 - 0.12, h + 0.16, 0.02, { sc: o.sc || 0.8 }); K.at(0, 0, Math.PI, () => K.row(gs[2] || gs[0], -w / 2 + 0.08, w / 2 - 0.08, h, -d / 2 + 0.1, { sc: o.sc || 0.8 })); } }
      K.solid(-w / 2, -d / 2, w / 2, d / 2, h);
    },
    // ---------- דלפק ----------
    /** דלפק עם משטח, פס לד, קופה ומוכר מאחוריו (המוכר ב-‎+z, הלקוח ב-‎-z). service: פעולת F */
    counter(w, o = {}) {
      const d = o.d || 0.7, h = o.h || 1.02, c = o.c || COL.oak, k = o.k == null ? S.wood : o.k;
      geo.box(-w / 2, 0.08, -d / 2, w / 2, h, d / 2, c, k); geo.box(-w / 2 + 0.04, 0, -d / 2 + 0.05, w / 2 - 0.04, 0.08, d / 2, COL.black, S.plain);
      geo.box(-w / 2 - 0.05, h, -d / 2 - 0.06, w / 2 + 0.05, h + 0.05, d / 2 + 0.03, o.top || '#e6e1d6', o.topK == null ? S.marble : o.topK);
      if (o.led !== 0) K.led(-w / 2 + 0.03, h - 0.05, -d / 2 - 0.015, w / 2 - 0.03, o.led || COL.led, 0.8);
      if (o.accent) geo.box(-w / 2 - 0.004, h * 0.2, -d / 2 - 0.008, w / 2 + 0.004, h * 0.26, -d / 2, o.accent, S.gloss, { skip: 'k' });
      if (o.logo) { const q = labels.ratio(o.logo), lw = Math.min(w * 0.82, 0.5 * q); K.sign(o.logo, 0, h * 0.68 - lw / q / 2 - 0.06, -d / 2 - 0.012, lw, lw / q, 0.4); }
      if (o.till !== 0) K.till(o.till == null ? w * 0.28 : o.till, h + 0.05, 0.02);
      K.solid(-w / 2 - 0.04, -d / 2 - 0.05, w / 2 + 0.04, d / 2 + 0.03, h);
      if (o.worker !== 0) K.person(o.wx || 0, d / 2 + 0.42, { kind: 'worker', act: 'serve' });
      K.service(0, -d / 2 - 0.75, o.r || Math.max(2.2, w * 0.6 + 0.6), null, [0, 0]); { const p = geo.pt(0, 0); counters.push({ x: p[0], z: p[1], rot: geo.rot(), w, d }); }
    },
    /** אדים עולים (קומקום, סיר, קיטור): owner.js. big — מתחזק בזמן פעולה */
    steam(x, y, z, s = 0.1, big = false) { const p = geo.pt(x, z); steams.push({ x: p[0], y: geo.y0() + y, z: p[1], s, big }); },
    till(x, y, z = 0) { geo.box(x - 0.17, y, z - 0.13, x + 0.17, y + 0.09, z + 0.15, COL.dark, S.gloss); geo.box(x - 0.16, y + 0.13, z - 0.02, x + 0.16, y + 0.36, z + 0.01, COL.black, S.gloss); K.at(x, z + 0.012, Math.PI, () => K.card('screen', 0, y + 0.145, 0, 0.29, 0.2, { glow: 0.6 })); geo.box(x - 0.02, y + 0.08, z - 0.03, x + 0.02, y + 0.14, z + 0.02, COL.steel, S.metal); geo.box(x - 0.36, y, z - 0.18, x - 0.27, y + 0.03, z - 0.02, COL.black, S.gloss); },
    /** נקודת שירות ("F — …"): ממערכת החדר לעולם */
    service(x, z, r = 2.4, id = null, counter = null) { const p = geo.pt(x, z), c = counter && geo.pt(counter[0], counter[1]); services.push({ x: p[0], z: p[1], r, id: id || F.tag, tag: F.tag, lv: F.lv, cx: c ? c[0] : null, cz: c ? c[1] : null }); },
    /** ויטרינה/מקרר דלפק עם זכוכית: goods בפנים (מואר) */
    display(w, goods, o = {}) {
      const d = o.d || 0.75, h = o.h || 1.25, c = o.c || COL.cream, k = o.k == null ? S.gloss : o.k, gs = Array.isArray(goods) ? goods : [goods];
      geo.box(-w / 2, 0.06, -d / 2, w / 2, 0.42, d / 2, c, k); geo.box(-w / 2 + 0.03, 0, -d / 2 + 0.04, w / 2 - 0.03, 0.06, d / 2, COL.black);
      geo.box(-w / 2, 0.42, d / 2 - 0.05, w / 2, h, d / 2, '#e9e5da', S.plain, { aoB: 0.9 }); for (const s of [-1, 1]) geo.box(s * (w / 2) - 0.02, 0.42, -d / 2, s * (w / 2) + 0.02, h, d / 2, COL.chrome, S.chrome);
      const n = gs.length > 1 ? 2 : (o.n || 2);
      for (let i = 0; i < n; i++) { const y = 0.45 + i * (h - 0.5) / n, z = -d / 2 + 0.16 + i * 0.16; geo.box(-w / 2 + 0.03, y - 0.02, z - 0.04, w / 2 - 0.03, y, d / 2 - 0.06, '#dfe6e8', S.gloss, { aoB: 0.85 }); K.row(gs[i % gs.length], -w / 2 + 0.06, w / 2 - 0.06, y, z, { sc: Math.min(o.sc || 0.85, ((h - 0.5) / n - 0.06) / ROW_M), glow: 0.35 }); }
      geo.box(-w / 2 - 0.02, h, -d / 2 + 0.12, w / 2 + 0.02, h + 0.04, d / 2 + 0.02, o.top || COL.counter, S.marble); K.led(-w / 2 + 0.04, h - 0.035, -d / 2 + 0.16, w / 2 - 0.04, '#fff1d0', 1);
      glass.box(-w / 2, 0.42, -d / 2 - 0.004, w / 2, h, -d / 2 + 0.004, WHITE);
      K.solid(-w / 2, -d / 2, w / 2, d / 2, h); K.light(0, -d / 2 - 0.3, 0.8, 0.3, [1, 0.92, 0.76], w * 0.7, 0);
    },
    /** מקרר קיר עם דלתות זכוכית ותאורה פנימית (גב ב-z=0) */
    fridge(L, goods, o = {}) {
      const h = o.h || 2.15, d = o.d || 0.7, n = o.n || 4, gs = Array.isArray(goods) ? goods : [goods], x0 = -L / 2, x1 = L / 2, c = o.c || '#d9dee1';
      geo.box(x0, 0, -0.04, x1, h, 0, '#cfd9dd', S.plain, { skip: 'k', aoB: 0.95 }); for (const x of [x0, x1 - 0.06]) geo.box(x, 0, -d, x + 0.06, h, 0, c, S.metal);
      geo.box(x0, 0, -d, x1, 0.18, 0, COL.dark, S.metal); geo.box(x0, h - 0.02, -d - 0.02, x1, h + 0.32, 0, o.head || '#1f5a8a', S.gloss, { aoB: 1 });
      const m = Math.max(1, Math.round(L / 0.95)), sH = (h - 0.24) / n;
      for (let i = 0; i < n; i++) { const y = 0.22 + i * sH; geo.box(x0 + 0.05, y - 0.02, -d + 0.14, x1 - 0.05, y, -0.04, '#e4ecef', S.metal, { aoB: 0.9 }); for (let j = 0; j < m; j++) { const a = x0 + 0.06 + (L - 0.12) * j / m, b = x0 + 0.06 + (L - 0.12) * (j + 1) / m; K.row(gs[(o.byShelf ? i : j) % gs.length], a, b, y, -d + 0.2, { sc: Math.min(1, (sH - 0.05) / ROW_M), glow: 0.42 }); } }
      for (let j = 0; j <= m; j++) { const x = x0 + 0.03 + (L - 0.06) * j / m; geo.box(x - 0.022, 0.18, -d - 0.012, x + 0.022, h, -d + 0.03, COL.dark, S.metal, { skip: 'kbt' }); if (j < m) geo.box(x + 0.06, 0.95, -d - 0.05, x + 0.085, 1.4, -d - 0.025, COL.chrome, S.chrome); }
      K.led(x0 + 0.06, h - 0.06, -d + 0.08, x1 - 0.06, '#eaf6ff', 1); glass.box(x0, 0.18, -d - 0.004, x1, h, -d + 0.004, WHITE);
      if (o.sign) K.sign(o.sign, 0, h + 0.03, -d - 0.03, Math.min(L - 0.2, 0.25 * labels.ratio(o.sign)), 0.25, 0.9);
      K.solid(x0, -d - 0.02, x1, 0.05, h); K.light(0, -d - 0.5, 0.95, 0.42, [0.84, 0.94, 1], L * 0.8, 0);
    },
    // ---------- ישיבה ----------
    chair(o = {}) { const c = o.c || COL.oak, k = o.k == null ? S.wood : o.k, f = o.frame || COL.dark; geo.box(-0.21, 0.43, -0.21, 0.21, 0.48, 0.21, c, k, { aoB: 0.7 }); geo.box(-0.21, 0.6, 0.18, 0.21, 0.92, 0.22, c, k); for (const x of [-0.18, 0.18]) { geo.box(x - 0.018, 0, -0.19, x + 0.018, 0.43, -0.15, f, S.metal); geo.box(x - 0.018, 0, 0.17, x + 0.018, 0.9, 0.205, f, S.metal); } K.shadow(-0.2, -0.2, 0.2, 0.22, 0.3); if (o.sit !== 0) K.person(0, 0, { kind: 'sit', act: o.act || 'chat', ...(o.kid ? { role: 'kid' } : {}) }); },
    /** שולחן בית קפה עגול/מרובע עם n כיסאות (2 או 4) */
    cafeTable(o = {}) {
      const r = o.r || 0.42, n = o.n || 4, c = o.c || '#ece6da';
      if (o.square) geo.box(-r, 0.72, -r, r, 0.76, r, c, o.k == null ? S.wood : o.k, { aoB: 0.6 }); else geo.cyl(0, 0.72, 0, r, 0.04, c, o.k == null ? S.marble : o.k, { seg: 16, aoB: 0.6 });
      geo.cyl(0, 0.02, 0, 0.035, 0.7, COL.dark, S.metal, { seg: 6, caps: '' }); geo.cyl(0, 0, 0, 0.24, 0.03, COL.dark, S.metal, { seg: 10 });
      for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2 + (o.rot || 0); K.at(Math.sin(a) * (r + 0.32), Math.cos(a) * (r + 0.32), a, () => K.chair({ c: o.chair || COL.oak, k: o.chairK, sit: o.sit, act: 'eat', kid: o.kid === i })); }
      if (o.food !== 0) { geo.cyl(-0.12, 0.76, -0.08, 0.11, 0.012, '#f7f5ee', S.gloss, { seg: 10 }); geo.cyl(-0.12, 0.772, -0.08, 0.07, 0.035, o.foodC || '#b8702f', S.plain, { seg: 8, r2: 0.045 }); geo.cyl(0.14, 0.76, 0.06, 0.034, 0.085, '#f7f5ee', S.gloss, { seg: 8 }); geo.cyl(0.14, 0.838, 0.06, 0.029, 0.008, '#4a2c1a', S.plain, { seg: 8 }); }
      K.solid(-r * 0.8, -r * 0.8, r * 0.8, r * 0.8, 0.7);
    },
    /** ספסל עץ לאורך x; יושבים פונים ל-‎-z */
    bench(L = 2.2, o = {}) { const c = o.c || COL.oak; for (let i = 0; i < 3; i++) geo.box(-L / 2, 0.42, -0.2 + i * 0.145, L / 2, 0.47, -0.08 + i * 0.145, c, S.wood, { aoB: 0.6 }); if (o.back !== 0) for (let i = 0; i < 2; i++) geo.box(-L / 2, 0.58 + i * 0.17, 0.2, L / 2, 0.7 + i * 0.17, 0.235, c, S.wood); for (const s of [-1, 1]) { const x = s * (L / 2 - 0.25); geo.box(x - 0.03, 0, -0.19, x + 0.03, 0.42, 0.22, COL.dark, S.metal); if (o.back !== 0) geo.box(x - 0.03, 0.42, 0.18, x + 0.03, 0.88, 0.22, COL.dark, S.metal); } K.solid(-L / 2, -0.2, L / 2, 0.23, 0.45); const n = o.n == null ? Math.floor(L / 0.9) : o.n; for (let i = 0; i < n; i++) K.person(-L / 2 + L * (i + 0.5) / n, -0.02, { kind: 'sit', act: o.act || 'chat', tag: o.tag }); },
    sofa(L = 1.8, c = '#6b4a3a', o = {}) { const k = o.k == null ? S.fabric : o.k; geo.box(-L / 2, 0.1, -0.42, L / 2, 0.44, 0.4, c, k); geo.box(-L / 2, 0.44, 0.16, L / 2, 0.86, 0.42, c, k); for (const s of [-1, 1]) geo.box(s * L / 2 - 0.1, 0.1, -0.44, s * L / 2 + 0.1, 0.62, 0.42, shade(c, 0.88), k); const n = Math.max(1, Math.round(L / 0.8)); for (let i = 0; i < n; i++) geo.box(-L / 2 + 0.12 + (L - 0.24) * i / n, 0.44, -0.4, -L / 2 + 0.1 + (L - 0.24) * (i + 1) / n - 0.02, 0.5, 0.16, shade(c, 1.12), k); K.solid(-L / 2 - 0.1, -0.44, L / 2 + 0.1, 0.42, 0.7); if (o.sit !== 0) K.person(-L / 4, -0.08, { kind: 'sit', act: 'chat' }); },
    // ---------- קישוט ----------
    /** עציץ: kind ‏'palm' | 'bush' | 'tree' */
    plant(o = {}) {
      const s = o.s || 1, kind = o.kind || 'palm', pot = o.pot || '#8a5a3f';
      geo.cyl(0, 0, 0, 0.2 * s, 0.4 * s, pot, S.gloss, { seg: 10, r2: 0.27 * s, top: '#3a2a1c' });
      const y = 0.38 * s;
      if (kind === 'tree') { geo.cyl(0, y, 0, 0.045 * s, 1.35 * s, '#6b4a2e', S.wood, { seg: 6 }); for (const [dx, dy, dz, r] of [[0, 1.75, 0, 0.62], [0.32, 1.5, 0.1, 0.46], [-0.3, 1.55, -0.16, 0.48], [0.02, 1.45, -0.34, 0.42]]) geo.ball(dx * s, y + dy * s, dz * s, r * s, '#4f8a3a', S.leaf, { seg: 8, rings: 5, sy: 0.86 }); for (let i = 0; i < 3; i++) K.leafCard('leaf', 0, y + 0.95 * s, 0, 1.75 * s, 1.6 * s, i * Math.PI / 3 + 0.3); }
      else if (kind === 'bush') { geo.ball(0, y + 0.3 * s, 0, 0.36 * s, '#4a7f36', S.leaf, { seg: 8 }); for (let i = 0; i < 3; i++) K.leafCard('leaf', 0, y - 0.08 * s, 0, 0.98 * s, 0.86 * s, i * Math.PI / 3); }
      else for (let i = 0; i < 4; i++) K.leafCard('palm', 0, y - 0.03, 0, 1.55 * s, 1.4 * s, i * Math.PI / 4 + 0.2, '#e4f0d4');
      if (o.solid !== 0) K.solid(-0.26 * s, -0.26 * s, 0.26 * s, 0.26 * s, 0.8);
    },
    leafCard(name, x, y, z, w, h, a, tint = WHITE) { K.at(x, z, a, () => { K.card(name, 0, y, 0, w, h, { tint, aoB: 0.75 }); K.at(0, 0, Math.PI, () => K.card(name, 0, y, 0, w, h, { tint, aoB: 0.75 })); }); },
    /** תמונה/שעון/מסך על הקיר (בתוך back/left/right): y — מרכז */
    picture(name, y, w, h, z = -0.02) { geo.box(-w / 2 - 0.02, y - h / 2 - 0.02, z - 0.02, w / 2 + 0.02, y + h / 2 + 0.02, 0.04, COL.woodDark, S.wood, { skip: 'k' }); K.card(name, 0, y - h / 2, z - 0.024, w, h); },
    clock(y = 2.6, r = 0.24) { K.card('clock', 0, y - r, -0.03, r * 2, r * 2); },
    mat(x, z, w = 1.8, d = 0.9, c = '#2f3338') { K.floor(x - w / 2, z - d / 2, x + w / 2, z + d / 2, c, S.carpet, 0, F.H, 0.014); },
    /** סל/ארגז עם סחורה */
    crate(w, d, h, goods, c = COL.oak) { geo.box(-w / 2, 0, -d / 2, w / 2, h, d / 2, c, S.wood, { top: shade(c, 0.4) }); if (goods) for (let i = 0; i < Math.max(1, Math.round(d / 0.22)); i++) K.row(goods, -w / 2 + 0.03, w / 2 - 0.03, h - 0.09, -d / 2 + 0.05 + i * 0.2, { sc: 0.62, deep: 0 }); K.solid(-w / 2, -d / 2, w / 2, d / 2, h); },
    // ---------- אנשים ----------
    /** kind: worker | stand | sit | queue | walk | kid; act: serve | browse | chat | eat | phone | stock | wave. yaw: ‏0 = פונה ל-‎-z */
    person(x, z, o = {}) { const p = geo.pt(x, z); spots.push({ kind: 'stand', tag: F.tag, act: 'browse', ...o, tag2: o.tag, x: p[0], z: p[1], yaw: (o.yaw || 0) - geo.rot(), lv: F.lv, y: geo.y0(), tag: o.tag || F.tag }); },
    /** דלת הזזה מזכוכית לאורך x (הכנפיים זזות — doors.js) */
    door(x, z, w, h, id) { const p = geo.pt(x, z), q = Math.abs(Math.sin(geo.rot())) > 0.7; doors.push({ x: p[0], z: p[1], w, h, axis: q ? 'z' : 'x', id, y: geo.y0(), lv: F.lv }); geo.box(x - w / 2 - 0.08, h, z - 0.09, x + w / 2 + 0.08, h + 0.16, z + 0.09, COL.dark, S.metal); geo.box(x - w / 2, 0, z - 0.08, x + w / 2, 0.012, z + 0.08, COL.chrome, S.chrome); },
    /** חזית זכוכית לאורך x עם פתח דלת במרכז: קטעים, מסגרות, אדן */
    storefront(o = {}) {
      const w = F.W / 2 - 0.1, h = o.h || 3.0, dw = o.dw || 2.2, dx = o.dx || 0, c = o.c || COL.dark, sill = o.sill || 0.12;
      for (const [a, b] of [[-w, dx - dw / 2], [dx + dw / 2, w]]) { if (b - a < 0.1) continue; glass.box(a, sill, -0.02, b, h, 0.02, WHITE); geo.box(a, 0, -0.07, b, sill, 0.07, c, S.metal); const n = Math.max(1, Math.round((b - a) / 2.4)); for (let i = 0; i <= n; i++) { const x = a + (b - a) * i / n; geo.box(x - 0.03, 0, -0.05, x + 0.03, h, 0.05, c, S.metal); } K.seg(a, 0, b, 0, 0.16); K.shadow(a, -0.1, b, 0.1, 0.3); }
      geo.box(-w, h, -0.08, w, h + 0.12, 0.08, c, S.metal); if (o.door !== 0) K.door(dx, 0, dw, Math.min(2.6, h - 0.1), F.tag);
    },
  };
  void ROW_H; void ROW_W; void rgb; void blobs; void y2;
  return K;
}
