// תנועה — האוניות והסירות של הנמל לפי המשחק הקודם (סבב 2 של גרסה 2; סבב 4 — המראה נבנה מחדש).
// המקור: quarry/vehicles/boats.js (BOAT_T — 24 הסוגים של 074b_boats34.js: מידות אמיתיות, צורת הגוף boatOutline, ערכות הצבע lv).
// מה נבנה כאן (ב-three: החרטום ל-‎−Z, Y למעלה, הראשית על קו המים באמצע):
//  · גוף חלק: החרטום נוטה קדימה ונפתח כלפי מעלה (flare), ירכתיים תלויים, בולבוס אדום בקו המים; הדופן מצוירת באטלס
//    (לוחות, פס, צבע תחתית, חלודה, כיתוב גדול) — ships_atlas.js.
//  · מבנה עליון לכל סוג עם קומות שנפרדות בצל, גשר פיקוד עם חלונות גדולים, מעקות שקופים, תרנים, מנופי סיפון, סירות הצלה,
//    מכולות בצלעות (רק הפאות שנראות), ארובה עם הסמל של המשחק, ואורות וחלונות בלילה.
//  · הצללה אפויה (AO) בצבעי הקודקודים: קירות כהים למטה, סיפון כהה ליד המבנה, צל מתחת לגגונים.
// שתי רשתות לכל אונייה: merged — הקרובה, עם האטלס (קריאת ציור אחת); body+glass — הרחוקה והפשוטה, צבעי קודקודים בלבד
// (שכבת farcars, והסירות הקטנות של המרינה — שמצוירות בחומר המתנדנד marinaMat).
import * as THREE from 'three';
import { BOAT_T, boatOutline } from '../../../quarry/vehicles/boats.js';
import { createGB } from './geo.js';
import { CARGO_BRANDS, TRIM_WIN } from './ships_atlas.js';

export { createShipAtlas, CARGO_BRANDS } from './ships_atlas.js';

const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const _c = new THREE.Color();
const CELLS = { bridge: 20 }; // כמה תאי חלון יש ברצועה (קיר מתחיל ונגמר בין חלונות)
// צבעי גוף כמעט שחורים נבלעים בצל: מבהירים מעט (הגוון נשאר)
function lift(hex) {
  const s = _c.set(hex).getHSL({}, THREE.SRGBColorSpace);
  if (s.l < 0.3) _c.setHSL(s.h, Math.min(1, s.s * 1.02), s.l + (0.37 - s.l) * 0.75, THREE.SRGBColorSpace);
  return '#' + _c.getHexString();
}
const lum = (hex) => { _c.set(hex); return _c.r * 0.3 + _c.g * 0.59 + _c.b * 0.11; };

// זכוכית: חלון של תא (מואר בלילה) ושמשה פתוחה (לא מאירה)
const GLASS_LIT = new THREE.Color('#e0a860'), GLASS_DARK = new THREE.Color('#14171a');
// ---------- הבונה: כל פאה נכנסת לרשת הקרובה (UV מהאטלס) ו/או לרחוקה (צבע בלבד) ----------
// o: c צבע · fc צבע ברחוקה · uv ארבע נקודות · s הצללה לכל קודקוד · n נורמלים לכל קודקוד · glass — ברחוקה: זכוכית שזוהרת בלילה
function createSB(atlas) {
  const A = { P: [], N: [], C: [], U: [] }, F = { P: [], N: [], C: [] }, G = { P: [], N: [], C: [] };
  let lvl = 0; // 0 — שתי הרשתות, 1 — רק הקרובה, ‎−1 — רק הרחוקה
  const col = new THREE.Color(), colF = new THREE.Color();
  const WU = atlas ? atlas.whiteUV : [0, 0];
  const S1 = [1, 1, 1, 1];
  // p — ארבע נקודות מסביב; hint — הכיוון החוצה (אם הסדר הפוך — הופכים)
  function f4(p, hint, o) {
    const a = p[0], b = p[1], c = p[2], d = p[3];
    const ux = c[0] - a[0], uy = c[1] - a[1], uz = c[2] - a[2], wx = d[0] - b[0], wy = d[1] - b[1], wz = d[2] - b[2];
    let nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx;
    const l = Math.hypot(nx, ny, nz);
    if (l < 1e-9) return;
    nx /= l; ny /= l; nz /= l;
    let ord = [0, 1, 2, 0, 2, 3];
    if (nx * hint[0] + ny * hint[1] + nz * hint[2] < 0) { ord = [0, 2, 1, 0, 3, 2]; nx = -nx; ny = -ny; nz = -nz; }
    const sh = o.s || S1;
    const near = lvl >= 0, far = lvl <= 0;
    col.set(o.c || '#ffffff');
    if (far) colF.set(o.fc || o.c || '#ffffff');
    for (let t = 0; t < 2; t++) {
      const i0 = ord[t * 3], i1 = ord[t * 3 + 1], i2 = ord[t * 3 + 2];
      const q0 = p[i0], q1 = p[i1], q2 = p[i2];
      // משולש מנוון (קצה החרטום) — מדלגים
      const ax = q1[0] - q0[0], ay = q1[1] - q0[1], az = q1[2] - q0[2], bx = q2[0] - q0[0], by = q2[1] - q0[1], bz = q2[2] - q0[2];
      if (Math.hypot(ay * bz - az * by, az * bx - ax * bz, ax * by - ay * bx) < 1e-6) continue;
      for (const i of [i0, i1, i2]) {
        const v = p[i], n = o.n ? o.n[i] : null, k = sh[i];
        if (near) {
          A.P.push(v[0], v[1], v[2]); if (n) A.N.push(n[0], n[1], n[2]); else A.N.push(nx, ny, nz);
          A.C.push(col.r * k, col.g * k, col.b * k);
          if (o.uv) A.U.push(o.uv[i][0], o.uv[i][1]); else A.U.push(WU[0], WU[1]);
        }
        if (far) {
          const T = o.glass ? G : F;
          T.P.push(v[0], v[1], v[2]); if (n) T.N.push(n[0], n[1], n[2]); else T.N.push(nx, ny, nz);
          if (o.glass) { const w = o.glass === 'dark' ? GLASS_DARK : GLASS_LIT; G.C.push(w.r, w.g, w.b); } else F.C.push(colF.r * k, colF.g * k, colF.b * k);
        }
      }
    }
  }
  const rect = (r) => [[r[0], r[1]], [r[2], r[1]], [r[2], r[3]], [r[0], r[3]]];
  // קיר (a, b — הקצוות למטה, b2, a2 — למעלה), n — החוצה. trim — רצועה מהאטלס; ברחוקה — קיר חלק ועליו פס זכוכית
  function wall(a, b, b2, a2, n, o) {
    const s = o.s || [o.ao == null ? 0.8 : o.ao, o.ao == null ? 0.8 : o.ao, 1, 1];
    if (!o.trim) { f4([a, b, b2, a2], n, { ...o, s }); return; }
    const w = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), t = atlas.trim(o.trim), u0 = o.u0 || 0, u1 = u0 + Math.max(1, Math.round((w / t[2]) * (CELLS[o.trim] || 16))) / (CELLS[o.trim] || 16);
    const L0 = lvl;
    if (L0 >= 0) { lvl = 1; f4([a, b, b2, a2], n, { c: o.c, s, uv: [[u0, t[0]], [u1, t[0]], [u1, t[1]], [u0, t[1]]] }); }
    if (L0 <= 0) {
      lvl = -1; f4([a, b, b2, a2], n, { c: o.c, s });
      const g = TRIM_WIN[o.trim];
      if (g && w > 1.5) {
        const P = (e0, e1, k, t2) => [0, 1, 2].map((i) => lerp(lerp(e0[i], e1[i], k), lerp(e0 === a ? a2[i] : a2[i], b2[i], k), t2) + n[i] * 0.06);
        f4([P(a, b, 0.05, g[0]), P(a, b, 0.95, g[0]), P(a, b, 0.95, g[1]), P(a, b, 0.05, g[1])], n, { glass: true });
      }
    }
    lvl = L0;
  }
  // תיבה: y0 — הבסיס. o: top צבע הגג · tx/tz כיווץ הגג · tf כיווץ מהחזית בלבד · no — פאות לדילוג (t b l r f k) · trim (כל הצדדים) · trimF / trimS / trimK
  function box(cx, y0, cz, sx, sy, sz, color, o = {}) {
    const x0 = cx - sx / 2, x1 = cx + sx / 2, y1 = y0 + sy, z0 = cz - sz / 2, z1 = cz + sz / 2;
    const tx = o.tx || 0, tz = o.tz || 0, tf = o.tf || 0, no = o.no || '';
    const a = [x0, y0, z0], b = [x1, y0, z0], c = [x1, y0, z1], d = [x0, y0, z1];
    const A1 = [x0 + tx, y1, z0 + tz + tf], B1 = [x1 - tx, y1, z0 + tz + tf], C1 = [x1 - tx, y1, z1 - tz], D1 = [x0 + tx, y1, z1 - tz];
    const w = { c: color, ao: o.ao };
    if (!no.includes('t')) f4([A1, B1, C1, D1], [0, 1, 0], { c: o.top || color, uv: o.uvT, s: o.sT });
    if (o.bot) f4([a, b, c, d], [0, -1, 0], { c: color, s: [0.45, 0.45, 0.45, 0.45] });
    if (!no.includes('f')) wall(a, b, B1, A1, [0, 0, -1], { ...w, trim: o.trimF !== undefined ? o.trimF : o.trim, u0: o.u0 });
    if (!no.includes('k')) wall(c, d, D1, C1, [0, 0, 1], { ...w, trim: o.trimK !== undefined ? o.trimK : o.trim, u0: o.u0 });
    if (!no.includes('r')) wall(b, c, C1, B1, [1, 0, 0], { ...w, trim: o.trimS !== undefined ? o.trimS : o.trim, u0: o.u0 });
    if (!no.includes('l')) wall(d, a, A1, D1, [-1, 0, 0], { ...w, trim: o.trimS !== undefined ? o.trimS : o.trim, u0: o.u0 });
  }
  // לוח סיפון שבולט מהקיר: פס צד בהיר ותחתית כהה (צל) — מה שמפריד בין הקומות
  function slab(cx, y, cz, sx, sz, color, top, th = 0.22) { box(cx, y, cz, sx, th, sz, color, { top: top || color, ao: 0.95, bot: true }); }
  // גליל חלק (נורמלים מעוגלים), מכסה עליון/קדמי ואחורי
  function cyl(cx, cy, cz, r, len, axis, color, seg = 8, r2 = r, caps = true) {
    const P = (a, t, rad) => { const u = Math.cos(a) * rad, w = Math.sin(a) * rad, s = (t - 0.5) * len; return axis === 'x' ? [cx + s, cy + u, cz + w] : axis === 'y' ? [cx + u, cy + s, cz + w] : [cx + u, cy + w, cz + s]; };
    const Nn = (a) => { const u = Math.cos(a), w = Math.sin(a); return axis === 'x' ? [0, u, w] : axis === 'y' ? [u, 0, w] : [u, w, 0]; };
    for (let i = 0; i < seg; i++) {
      const a0 = (i / seg) * Math.PI * 2, a1 = ((i + 1) / seg) * Math.PI * 2, n0 = Nn(a0), n1 = Nn(a1);
      const k = (n) => (axis === 'y' ? 1 : 0.8 + 0.2 * n[1]);
      f4([P(a0, 0, r), P(a1, 0, r), P(a1, 1, r2), P(a0, 1, r2)], Nn((a0 + a1) / 2), { c: color, n: [n0, n1, n1, n0], s: axis === 'y' ? [0.8, 0.8, 1, 1] : [k(n0), k(n1), k(n1), k(n0)] });
    }
    if (caps) for (const t of axis === 'y' ? [1] : [0, 1]) {
      const rad = t ? r2 : r, hn = axis === 'x' ? [t ? 1 : -1, 0, 0] : axis === 'y' ? [0, 1, 0] : [0, 0, t ? 1 : -1];
      for (let i = 0; i + 2 < seg; i += 2) f4([P(0, t, rad), P(((i + 1) / seg) * Math.PI * 2, t, rad), P(((i + 2) / seg) * Math.PI * 2, t, rad), P((Math.min(seg - 1, i + 3) / seg) * Math.PI * 2, t, rad)], hn, { c: color });
    }
  }
  // קורה דקה בין שתי נקודות (3 פאות) — תרנים אלכסוניים, זרועות מנוף, חבלים
  function beam(a, b, w, color) {
    const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...d) || 1; d[0] /= l; d[1] /= l; d[2] /= l;
    let s = Math.abs(d[1]) > 0.9 ? [1, 0, 0] : [-d[2], 0, d[0]]; const sl = Math.hypot(...s); s = s.map((x) => x / sl);
    const u = [d[1] * s[2] - d[2] * s[1], d[2] * s[0] - d[0] * s[2], d[0] * s[1] - d[1] * s[0]];
    const pt = (p, k) => { const t = (k * Math.PI * 2) / 3; return [0, 1, 2].map((i) => p[i] + (s[i] * Math.cos(t) + u[i] * Math.sin(t)) * w * 0.62); };
    for (let k = 0; k < 3; k++) { const t = ((k + 0.5) * Math.PI * 2) / 3, h = [0, 1, 2].map((i) => s[i] * Math.cos(t) + u[i] * Math.sin(t)); f4([pt(a, k), pt(b, k), pt(b, k + 1), pt(a, k + 1)], h, { c: color }); }
  }
  // מעקה שקוף (רק בקרובה): משני הצדדים
  function rail(a, b, h = 1.1) {
    if (lvl < 0) return;
    const L0 = lvl; lvl = 1;
    const t = atlas.trim('rail'), u = Math.hypot(b[0] - a[0], b[2] - a[2]) / t[2];
    const a2 = [a[0], a[1] + h, a[2]], b2 = [b[0], b[1] + h, b[2]], n = [a[2] - b[2], 0, b[0] - a[0]];
    const uv = [[0, t[0]], [u, t[0]], [u, t[1]], [0, t[1]]];
    f4([a, b, b2, a2], n, { uv }); f4([a, b, b2, a2], [-n[0], 0, -n[2]], { uv, c: '#d4d9dc' });
    lvl = L0;
  }
  // מדבקה: מרכז, נורמל, up, רוחב × גובה, uv. right = up × n (הטקסט לא הפוך)
  function decal(c, n, up, w, h, uv, o = {}) {
    const L0 = lvl; lvl = 1;
    const rx = [up[1] * n[2] - up[2] * n[1], up[2] * n[0] - up[0] * n[2], up[0] * n[1] - up[1] * n[0]];
    const p = (sx, sy) => [0, 1, 2].map((i) => c[i] + (rx[i] * w * sx + up[i] * h * sy) / 2);
    f4([p(-1, -1), p(1, -1), p(1, 1), p(-1, 1)], n, { uv: rect(uv), c: o.c });
    lvl = L0;
  }
  const lamp = (x, y, z, s, uv) => { for (const n of [[0, 0, 1], [0, 0, -1], [1, 0, 0], [-1, 0, 0]]) decal([x, y, z], n, [0, 1, 0], s, s, uv); };
  const toGeo = (o, withC, withU) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(o.P, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(o.N, 3));
    if (withC) g.setAttribute('color', new THREE.Float32BufferAttribute(o.C, 3));
    if (withU) g.setAttribute('uv', new THREE.Float32BufferAttribute(o.U, 2));
    g.computeBoundingSphere();
    return g;
  };
  return {
    f4, wall, box, slab, cyl, beam, rail, decal, lamp, rect,
    near(fn) { const l = lvl; lvl = 1; fn(); lvl = l; }, far(fn) { const l = lvl; lvl = -1; fn(); lvl = l; },
    build: () => ({ merged: toGeo(A, true, true), body: toGeo(F, true, false), glass: toGeo(G, true, false) }),
  };
}

// ---------- הגוף ----------
/** גוף מקו הסיפון של BOAT_T. מחזיר { L, B, fb, halfW(z), deckY(z), pt(sd, z, y) — נקודה על הדופן } (z של three: ‎−L/2 חרטום, ‎+L/2 ירכתיים)
    opt: L, B, fb · rake — כמה החרטום נסוג בקו המים (מ') · flare — כמה הוא נפתח כלפי מעלה (0–1) · uv — תא הדופן באטלס ·
    bulb — רדיוס הבולבוס · bulwark — גובה קיר החרטום · rail — מעקה · step — דילול תחנות ברחוקה */
export function hullQ(sb, type, lv, opt = {}) {
  const T = BOAT_T[type];
  const L = opt.L || T.real[0], B = opt.B || T.real[1], fb = opt.fb || T.fb, sheer = opt.sheer == null ? T.shape.sheer : opt.sheer;
  const S = T.shape, bl = L * S.bow, sl = L * S.stern;
  const rake = opt.rake == null ? L * 0.05 : opt.rake, flare = opt.flare == null ? 0.42 : opt.flare;
  const o = boatOutline(type, L, B);
  const all = [...o.stations.map((s) => [s[0], s[1], s[2] * (S.sheer ? sheer / S.sheer : 1)]), [L / 2, 0.02, sheer]];
  const dep = Math.min(1.2, fb * 0.5 + 0.3);
  const bootH = opt.bootH || Math.min(1.1, fb * 0.17), stripeH = opt.stripeH || Math.min(1.2, fb * 0.13);
  const fOf = (x) => clamp((x - (L / 2 - bl)) / bl, 0, 1), aOf = (x) => clamp((-L / 2 + sl - x) / sl, 0, 1);
  // נקודה על הדופן: תחנה (x, חצי רוחב, עלייה) וגובה y
  const P = (st, y, sd) => {
    const [x, w, s] = st, top = fb + s, h = clamp(y / top, -0.4, 1), f = fOf(x), a = aOf(x), k = 1 - h;
    const xx = x - rake * f * f * k + a * L * 0.012 * k;
    const ww = w * (1 - flare * Math.pow(f, 0.8) * k * (0.55 + 0.45 * k)) * (1 - 0.32 * a * a * Math.max(0, k)) * (y < 0 ? 0.97 : 1);
    return [sd * Math.max(0.015, ww), y, -xx];
  };
  const NRM = (st0, st1, ys0, ys1, sd) => { // נורמל מהפרשים (שכנים)
    const a = P(st0, ys0[1], sd), b = P(st1, ys1[1], sd), c = P(st0, ys0[0], sd), d = P(st1, ys1[2], sd);
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], w = [d[0] - c[0], d[1] - c[1], d[2] - c[2]];
    let n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
    const l = Math.hypot(...n) || 1; n = n.map((v) => v / l);
    if (n[0] * sd < 0) n = n.map((v) => -v);
    return n;
  };
  const skin = (sts, levels, colorOf, uv) => {
    const n = sts.length;
    for (const sd of [1, -1]) {
      const nr = sts.map((st, i) => {
        const i0 = Math.max(0, i - 1), i1 = Math.min(n - 1, i + 1);
        return levels.map((_, k) => {
          const y = (q, kk) => { const top = fb + sts[q][2]; return levels[clamp(kk, 0, levels.length - 1)](top); };
          return NRM(sts[i0], sts[i1], [y(i0, k - 1), y(i0, k)], [0, y(i1, k), y(i1, k + 1)], sd);
        });
      });
      for (let i = 0; i + 1 < n; i++) for (let k = 0; k + 1 < levels.length; k++) {
        const ta = fb + sts[i][2], tb = fb + sts[i + 1][2];
        const ya0 = levels[k](ta), ya1 = levels[k + 1](ta), yb0 = levels[k](tb), yb1 = levels[k + 1](tb);
        const p = [P(sts[i], ya0, sd), P(sts[i + 1], yb0, sd), P(sts[i + 1], yb1, sd), P(sts[i], ya1, sd)];
        const U = (x, y, top) => { const f = (x + L / 2) / L; return [lerp(uv[0], uv[2], sd > 0 ? f : 1 - f), lerp(uv[1], uv[3], clamp(y / top, 0, 1))]; };
        const w0 = k === 0 && levels[0](1) < 0 ? 0.7 : 1;
        sb.f4(p, [sd, 0.05, 0], { c: colorOf(k), n: [nr[i][k], nr[i + 1][k], nr[i + 1][k + 1], nr[i][k + 1]], s: [w0, w0, 1, 1], uv: uv ? [U(sts[i][0], ya0, ta), U(sts[i + 1][0], yb0, tb), U(sts[i + 1][0], yb1, tb), U(sts[i][0], ya1, ta)] : null });
      }
    }
    // הטרנסום (המראה האחורית)
    const s0 = sts[0], top = fb + s0[2];
    for (let k = 0; k + 1 < levels.length; k++) {
      const y0 = levels[k](top), y1 = levels[k + 1](top);
      const U = (sx, y) => [lerp(uv[0], uv[2], 0.2 + sx * 0.04), lerp(uv[1], uv[3], clamp(y / top, 0, 1))];
      const w0 = k === 0 ? 0.7 : 1;
      sb.f4([P(s0, y0, -1), P(s0, y0, 1), P(s0, y1, 1), P(s0, y1, -1)], [0, 0, 1], { c: colorOf(k), s: [w0, w0, 1, 1], uv: uv && opt.uvStern !== false ? [U(-1, y0), U(1, y0), U(1, y1), U(-1, y1)] : null });
    }
  };
  const bands = [() => -dep, () => bootH, (t) => t - stripeH, (t) => t];
  const cols = [lift(lv.boot || '#8a2f28'), lv.hull, lv.stripe || lv.hull];
  if (opt.uv) {
    sb.near(() => skin(all, [() => -dep, () => 0, (t) => t * 0.5, (t) => t], () => '#ffffff', opt.uv));
    sb.far(() => skin(all.filter((_, i) => i % (opt.step || 2) === 0 || i === all.length - 1), bands, (k) => cols[k], null));
  } else skin(all, bands, (k) => cols[k], null);
  // הסיפון: כהה באמצע (AO מתחת למטען ולמבנים), בהיר בשפה
  const dk = (sts, uv) => {
    for (let i = 0; i + 1 < sts.length; i++) {
      const [xa, wa, sa] = sts[i], [xb, wb, sbb] = sts[i + 1], ya = fb + sa - 0.04, yb = fb + sbb - 0.04;
      for (const sd of [1, -1]) {
        const t = uv ? sb_trim(uv) : null, ua = t ? xa / t[2] : 0, ub = t ? xb / t[2] : 0;
        sb.f4([[0, ya, -xa], [sd * wa, ya, -xa], [sd * wb, yb, -xb], [0, yb, -xb]], [0, 1, 0], { c: lv.deck, s: [0.62, 1, 1, 0.62], uv: t ? [[ua, t[0]], [ua, t[1]], [ub, t[1]], [ub, t[0]]] : null });
      }
    }
  };
  const sb_trim = (at) => at.trim('deck');
  if (opt.atlas) { sb.near(() => dk(all, opt.atlas)); sb.far(() => dk(all.filter((_, i) => i % 3 === 0 || i === all.length - 1), null)); } else dk(all, null);
  // קיר החרטום (bulwark) ומעקה לאורך שאר הסיפון
  const bw = opt.bulwark || 0;
  for (let i = 0; i + 1 < all.length; i++) {
    const [xa, wa, sa] = all[i], [xb, wb, sbb] = all[i + 1], ya = fb + sa, yb = fb + sbb;
    const front = xa >= L / 2 - bl * 0.86 - 1e-6;
    if (bw && front) {
      const ha = bw * clamp((xa - (L / 2 - bl * 0.86)) / (bl * 0.12), 0, 1), hb = bw;
      for (const sd of [1, -1]) {
        const p = [[sd * wa * 1.004, ya - 0.07, -xa], [sd * wb * 1.004, yb - 0.07, -xb], [sd * (wb + 0.12 * bw), yb + hb, -xb - 0.15 * bw], [sd * (wa + 0.12 * bw), ya + ha, -xa - 0.15 * bw]];
        sb.f4(p, [sd, 0, 0], { c: opt.bwc || lv.stripe });
        sb.f4(p, [-sd, 0, 0], { c: '#c9ced0', s: [0.6, 0.6, 1, 1] });
      }
    } else if (opt.rail && xa < L / 2 - bl * 0.1) for (const sd of [1, -1]) sb.rail([sd * wa * 0.985, ya, -xa], [sd * wb * 0.985, yb, -xb]);
  }
  if (opt.rail) { const [x, w, s] = all[0]; sb.rail([-w * 0.98, fb + s, -x - 0.1], [w * 0.98, fb + s, -x - 0.1]); }
  // הבולבוס: אף אדום מעוגל שמציץ מעל המים לפני החרטום
  if (opt.bulb) sb.near(() => {
    const r = opt.bulb, z0 = -L / 2 + rake * 1.05 + r * 1.2, zt = Math.max(-L / 2 + rake * 0.12, z0 - r * 3.1), yc = 0.55 - r * 0.42;
    const rings = [[0, 0.9], [0.45, 1], [0.8, 0.72], [1, 0.12]], seg = 8, c = lift(lv.boot || '#8a2f28');
    const pt = (q, a) => [Math.cos(a) * r * 0.8 * rings[q][1], yc + Math.sin(a) * r * rings[q][1], lerp(z0, zt, rings[q][0])];
    const nn = (q, a) => { const f = rings[q][0] * rings[q][0]; const v = [Math.cos(a) * (1 - f * 0.9), Math.sin(a) * (1 - f * 0.9), -f]; const l = Math.hypot(...v); return v.map((x) => x / l); };
    for (let q = 0; q + 1 < rings.length; q++) for (let i = 0; i < seg / 2 + 0; i++) {
      const a0 = (i / (seg / 2)) * Math.PI * 1.3 - 0.47, a1 = ((i + 1) / (seg / 2)) * Math.PI * 1.3 - 0.47;
      sb.f4([pt(q, a0), pt(q, a1), pt(q + 1, a1), pt(q + 1, a0)], nn(q, (a0 + a1) / 2), { c, n: [nn(q, a0), nn(q, a1), nn(q + 1, a1), nn(q + 1, a0)] });
    }
  });
  const at = (x) => { for (let i = 0; i + 1 < all.length; i++) if (x >= all[i][0] && x <= all[i + 1][0]) { const t = (x - all[i][0]) / (all[i + 1][0] - all[i][0] || 1); return [x, lerp(all[i][1], all[i + 1][1], t), lerp(all[i][2], all[i + 1][2], t)]; } return x < 0 ? all[0] : all[all.length - 1]; };
  const halfW = (z) => at(-z)[1], deckY = (z) => fb + at(-z)[2];
  // הנקודה על הדופן ב-z ובגובה y (הנסיגה של החרטום תלויה בגובה — מתכנסים בכמה צעדים)
  const pt = (sd, z, y) => { let x = -z; for (let i = 0; i < 4; i++) { const p = P(at(x), y, sd); x += -z - -p[2]; x = clamp(x, -L / 2, L / 2); } return P(at(x), y, sd); };
  return { L, B, fb, halfW, deckY, pt, rake };
}

// ---------- כל הסוגים ----------
const SMALL = new Set(['motor', 'console', 'sport', 'speed', 'rent', 'cruiser', 'sail', 'jetski', 'yacht', 'yachtL']);
const BIG = { container: 1, tanker: 1, cruise: 1, roro: 1 };
// kind: container | tanker | cruise | ferry | roro | trawl | fish | tug | pilot | tour, והקטנות (SMALL)
// מחזיר { merged — הרשת הקרובה, body + glass — הרחוקה, L, B, fb }
export function buildShipQ(kind, name, atlas, liv = 0) {
  if (SMALL.has(kind)) return smallBoat(kind, liv, atlas);
  const sb = createSB(atlas);
  const type = kind === 'cruise' ? 'tour' : kind;
  const T = BOAT_T[type] || BOAT_T.motor;
  const lv = Object.assign({}, T.lv[liv % T.lv.length]);
  lv.hull = lift(lv.hull);
  const D = { L: T.real[0], B: T.real[1], fb: T.fb };
  if (kind === 'cruise') Object.assign(D, { L: 150, B: 24, fb: 7.5 }); // אוניית הנוסעים הגדולה: אותו קו של tour, בגודל של אוניית שייט
  if (kind === 'container') Object.assign(D, { L: 132, B: 21 });
  const { L, B, fb } = D;
  const sup = lv.sup || '#f2f2ee', funnel = lv.funnel || lv.stripe || '#c43b2f', dark = '#2a2f35', grey = '#aeb6b9';
  const bootH = Math.min(1.1, fb * 0.17), stripeH = Math.min(1.2, fb * 0.13);
  const isDark = lum(lv.hull) < 0.35, fg = isDark ? '#ffffff' : '#17375f';
  // כיתוב גדול על הדופן: חברת המטען / שם האונייה
  const big = (txt, size, col, y0 = 0.56) => (c, x, y, w, h, px, py, FONT) => { c.save(); c.translate(x + w / 2, y + h * y0); c.scale(px / py, 1); c.font = `900 ${size * py}px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = col; if ('letterSpacing' in c) c.letterSpacing = `${size * py * 0.22}px`; c.fillText(txt, 0, 0); c.restore(); };
  const ports = (y1, step, r) => (c, x, y, w, h, px, py, ge) => { // שורת אשנבים עגולים (מוארים חלקית בלילה)
    for (let m = L * 0.24, k = 0; m < L * 0.765; m += step, k++) { c.fillStyle = '#c8d0d4'; c.fillRect(x + m * px - r - 1, y + h * y1 - r - 1, r * 2 + 2, r * 2 + 2); c.fillStyle = '#1d2c3a'; c.fillRect(x + m * px - r, y + h * y1 - r, r * 2, r * 2); if ((k * 7) % 5 < 3 && ge) { ge.fillStyle = '#ffcf90'; ge.fillRect(x + m * px - r, y + h * y1 - r, r * 2, r * 2); } }
  };
  const art = { container: big('BOXLINE', 4.4, '#ffffff'), roro: null, cruise: (c, x, y, w, h) => { const q = [['#1f6fb0', 0.60], ['#f4b62c', 0.70], ['#2f9fd6', 0.76]]; q.forEach(([k, t], i) => { c.fillStyle = k; c.beginPath(); c.moveTo(x, y + h * t); for (let i2 = 0; i2 <= 40; i2++) c.lineTo(x + (w * i2) / 40, y + h * (t + Math.sin((i2 / 40) * Math.PI * 2 + 0.6) * 0.1)); for (let i2 = 40; i2 >= 0; i2--) c.lineTo(x + (w * i2) / 40, y + h * (t + (i === 0 ? 0.075 : 0.035) + Math.sin((i2 / 40) * Math.PI * 2 + 0.6) * 0.1)); c.fill(); }); } }[kind];
  const after = kind === 'cruise' ? (...a) => { ports(0.3, 2.6, 2.4)(...a); } : null;
  const uv = atlas.hull(kind + liv, !!BIG[kind], { L, fb, hull: lv.hull, stripe: lv.stripe || lv.hull, boot: lift(lv.boot || '#7a2a24'), bootH: Math.max(bootH, fb * 0.12), stripeH, art, after, rust: kind === 'cruise' ? 0.15 : kind === 'ferry' || kind === 'pilot' ? 0.4 : kind === 'tanker' ? 1.3 : 1 });
  const hullOpt = {
    container: { rake: 7.5, flare: 0.5, bulb: 1.9, bulwark: 1.5, rail: 1, sheer: 2.6 }, tanker: { rake: 5.5, flare: 0.4, bulb: 1.8, bulwark: 1.3, rail: 1 },
    cruise: { rake: 12, flare: 0.55, bulb: 1.8, bulwark: 1.3, rail: 1, sheer: 1.8 }, roro: { rake: 5, flare: 0.4, bulb: 1.7, bulwark: 1.2 },
    ferry: { rake: 2.2, flare: 0.3, bulwark: 0.9, rail: 1 }, trawl: { rake: 2.6, flare: 0.5, bulwark: 1.1, rail: 1, sheer: 1.6 }, fish: { rake: 1.0, flare: 0.5, bulwark: 0.45, sheer: 0.6 },
    tug: { rake: 1.2, flare: 0.35, bulwark: 1.0, sheer: 1.3 }, pilot: { rake: 1.7, flare: 0.5, bulwark: 0.4 }, tour: { rake: 3, flare: 0.5, bulwark: 0.9, rail: 1 },
  }[kind] || {};
  const H = hullQ(sb, type, lv, { L, B, fb, uv, atlas, bootH, stripeH, ...hullOpt });
  const LU = atlas.lampUV;

  // ---------- חלקים משותפים ----------
  // מגדל מגורים: קומות של 2.8 מ' עם חלונות, ובין הקומות לוח סיפון בולט ומעקה; מעליו הגשר עם כנפיים
  const house = (z0, len, wid, y0, levels, o2 = {}) => {
    const wings = wid * (o2.wings || 1.15);
    for (let k = 0; k < levels; k++) {
      const y = y0 + k * 2.8, zz = z0 + k * (o2.lean || 0), ll = len - k * (o2.lean || 0) * 2;
      sb.box(0, y, zz, wid, 2.8, ll, sup, { trim: 'house', no: 't', u0: (k * 5) / 16, ao: 0.86 });
      sb.near(() => sb.slab(0, y + 2.68, zz + 0.3, wid + 1.5, ll + 1.8, '#dfe3e3', '#7f8f8a'));
      sb.near(() => { for (const sd of [1, -1]) sb.rail([sd * (wid / 2 + 0.72), y + 2.9, zz - ll / 2], [sd * (wid / 2 + 0.72), y + 2.9, zz + ll / 2 + 1.1], 1); });
    }
    const yb = y0 + levels * 2.8 + 0.2, zb = z0 - len * 0.16 + levels * (o2.lean || 0), lb = len * 0.5;
    sb.slab(0, yb - 0.2, zb + 0.2, wings + 0.4, lb + 1.2, '#eef0ee', '#8a979a', 0.35);
    sb.box(0, yb + 0.1, zb, wid * 0.98, 2.9, lb, sup, { trim: 'bridge', top: '#dfe3e2', tf: 0.5 });
    // כנפי הגשר: מעקה אטום נמוך בקצות הלוח
    for (const sd of [1, -1]) sb.box(sd * (wid * 0.49 + (wings - wid * 0.98) / 4), yb + 0.1, zb - lb * 0.12, (wings - wid * 0.98) / 2, 1.15, lb * 0.7, sup, { top: '#b9c1c4' });
    sb.near(() => { sb.slab(0, yb + 3, zb + 0.2, wid * 1.02, lb + 0.7, '#e9ecea', '#8d9a9c'); });
    return { top: yb + 3.2, y: yb, z: zb, wing: wings / 2 };
  };
  // תורן עם מוט רוחב, מכ"ם, כיפת לוויין ופנס
  const mast = (z, y0, h, o2 = {}) => {
    const w = o2.w || Math.max(0.22, h * 0.055);
    sb.box(0, y0, z, w * 2, h, w * 2, '#f0f1ee', { tx: w * 0.55, tz: w * 0.55 });
    sb.near(() => {
      const arm = Math.min(B * 0.45, h * 0.8);
      // שתי זרועות אלכסוניות (V) לאנטנות — לא קורה רוחבית
      for (const sd of [1, -1]) sb.beam([0, y0 + h * 0.48, z], [sd * arm * 0.46, y0 + h * 0.7, z], w * 0.6, '#e4e7e5');
      sb.box(0, y0 + h * 0.8, z - w * 1.4, arm * 0.55, 0.28, 0.32, '#ffffff', { bot: true }); // סורק מכ"ם
      if (h > 3) for (const sd of [1, -1]) sb.beam([sd * w * 3.4, y0, z + w * 3.4], [0, y0 + h * 0.75, z], w * 0.7, '#e4e7e5');
      for (const sd of [1, -1]) sb.beam([sd * arm * 0.46, y0 + h * 0.7, z], [sd * arm * 0.46, y0 + h * 0.95, z], 0.06, '#dfe3e3');
    });
    if (o2.lamp !== false) sb.lamp(0, y0 + h + 0.25, z, o2.s || clamp(h * 0.12, 0.45, 0.95), LU.white);
    return y0 + h;
  };
  const dome = (x, y, z, r) => sb.near(() => { sb.cyl(x, y + r * 0.55, z, r, r * 1.1, 'y', '#f7f8f8', 8, r * 0.92, false); sb.cyl(x, y + r * 1.4, z, r * 0.92, r * 0.6, 'y', '#ffffff', 8, r * 0.35); });
  // ארובה: גוף משופע, פס כהה למעלה, הסמל של המשחק משני הצדדים, וצינורות פליטה
  const stack = (x, y0, z, sx, h, sz, color, em = atlas.emblemUV) => {
    sb.box(x, y0, z, sx, h * 0.8, sz, color, { tx: sx * 0.05, tz: 0, tf: sz * 0.1, no: 't' });
    sb.box(x, y0 + h * 0.8, z + sz * 0.05, sx * 0.9, h * 0.2, sz * 0.9, dark, { tf: sz * 0.04, top: '#15181b' });
    const e = Math.min(sz * 0.62, h * 0.52);
    for (const sd of [1, -1]) sb.decal([x + sd * (sx * 0.475 + 0.06), y0 + h * 0.42, z + sz * 0.06], [sd, 0, 0], [0, 1, 0], e, e, em);
    if (sx > 1.4) sb.near(() => { for (const sd of [1, -1]) sb.cyl(x + sd * sx * 0.2, y0 + h + 0.4, z + sz * 0.12, sx * 0.1, 0.9, 'y', '#3a4046', 6); });
  };
  // סירת הצלה סגורה, כתומה, תלויה על זרועות (davits)
  const lifeboat = (sd, x, y, z, len = 6.6) => {
    const c = '#f06a1c', r = len * 0.17;
    sb.box(sd * x, y, z, r * 2, r * 1.1, len, c, { ao: 0.75, no: 't', bot: true });
    sb.box(sd * x, y + r * 1.1, z, r * 2, r * 0.95, len * 0.98, c, { tx: r * 0.55, tz: len * 0.16, top: '#ffb27a', ao: 1 });
    sb.near(() => {
      sb.box(sd * x, y + r * 0.95, z, r * 2.06, 0.16, len * 1.01, '#ffffff', { no: 'tfk' });
      for (const k of [-0.33, 0.33]) { sb.beam([sd * (x - r * 1.2), y - 0.6, z + len * k], [sd * (x - r * 0.6), y + r * 3.2, z + len * k], 0.2, '#e8ebea'); sb.beam([sd * (x - r * 0.6), y + r * 3.2, z + len * k], [sd * (x + 0.1), y + r * 2.9, z + len * k], 0.2, '#e8ebea'); }
    });
  };
  // מנוף סיפון: עמוד, תא וזרוע
  const crane = (x, y, z, h, reach, ang, color) => {
    sb.cyl(x, y + h * 0.4, z, h * 0.09, h * 0.8, 'y', '#e9ece9', 8, h * 0.075);
    sb.box(x, y + h * 0.78, z, h * 0.26, h * 0.22, h * 0.3, color);
    const dx = Math.sin(ang), dz = -Math.cos(ang), tip = [x + dx * reach, y + h * 1.12, z + dz * reach];
    for (const s of [-1, 1]) sb.beam([x + dz * s * h * 0.07, y + h * 0.9, z - dx * s * h * 0.07], tip, h * 0.045, color);
    sb.near(() => { sb.beam([x, y + h * 1.0, z], [x - dx * 0.4, y + h * 1.45, z - dz * 0.4], h * 0.04, color); sb.beam([x - dx * 0.4, y + h * 1.45, z - dz * 0.4], tip, 0.07, dark); sb.beam(tip, [tip[0], tip[1] - h * 0.5, tip[2]], 0.07, dark); });
  };
  // אורות ניווט צדדיים (ירוק בימין = ‎+X, אדום בשמאל), לבן בירכתיים
  const nav = (z, y, half, s) => {
    for (const sd of [1, -1]) { sb.near(() => sb.box(sd * (half + 0.05), y - s * 0.45, z + s * 0.6, 0.14, s * 0.9, s * 1.1, dark)); sb.lamp(sd * (half + 0.2), y, z - s * 0.2, s, sd > 0 ? LU.green : LU.red); }
    sb.lamp(0, H.deckY(L / 2 - 1) + 2.2, L / 2 - 0.5, s * 0.6, LU.white);
  };
  const flagAt = (y, z, s) => {
    sb.beam([0, y - s * 1.5, z], [0, y + s * 0.62, z + s * 0.3], 0.09 + s * 0.02, '#e2e5e4');
    for (const n of [1, -1]) sb.decal([0, y + s * 0.12, z + s * 0.72], [n, 0, 0], [0, 1, 0], s * 1.1, s * 0.76, atlas.flagUV);
  };
  // השם: עוטף את הדופן ליד החרטום (שישה מקטעים שיושבים על הגוף), וישר על הירכתיים
  const names = (zc, y, size, o2 = {}) => {
    if (!name) return;
    const u = atlas.name(name, o2.fg || fg, lv.hull), w = size * 8, n = 6;
    sb.near(() => {
      for (const sd of [1, -1]) for (let i = 0; i < n; i++) {
        const z0 = zc + sd * (0.5 - i / n) * w, z1 = zc + sd * (0.5 - (i + 1) / n) * w; // הטקסט נקרא משמאל לימין מול הצופה: ימין הצופה = ‎−z בצד ימין
        const q = (z, yy) => { const p = H.pt(sd, z, yy); return [p[0] + sd * (0.06 + size * 0.05), yy, p[2]]; };
        const u0 = lerp(u[0], u[2], i / n), u1 = lerp(u[0], u[2], (i + 1) / n), y0 = y - size / 2, y1 = y + size / 2;
        sb.f4([q(z0, y0), q(z1, y0), q(z1, y1), q(z0, y1)], [sd, 0, 0], { uv: [[u0, u[1]], [u1, u[1]], [u1, u[3]], [u0, u[3]]] });
      }
      const hs = H.halfW(L / 2 - 0.5), sw = Math.min(w, hs * 1.7), ys = fb * 0.6, zt = -(-L / 2 + L * 0.012 * (1 - ys / fb));
      sb.decal([0, ys, zt + 0.12], [0, 0, 1], [0, 1, 0], sw, Math.min(size, hs * 0.24), u);
    });
  };
  // פס גומי שטוח לאורך שפת הסיפון (פאה אחת: קורה עגולה מחזירה אור שמש מלמעלה ונראית אפורה)
  const band = (sd, z0, z1, out, h) => { const q = (z, y) => { const a = H.pt(sd, z, H.deckY(z) - y); return [a[0] + sd * out, a[1], a[2]]; }; sb.f4([q(z0, h + 0.05), q(z1, h + 0.05), q(z1, 0.05), q(z0, 0.05)], [sd, 0, 0], { c: '#15181b', s: [0.6, 0.6, 1.2, 1.2] }); };
  // תריסי אוורור על בית המכונות
  const vents = (x, y, z, w, n) => { for (const sd of [1, -1]) for (let k = 0; k < n; k++) sb.decal([sd * (x + 0.05), y + k * 3.6, z], [sd, 0, 0], [0, 1, 0], w, 1.7, atlas.contUV[0], { c: '#8a969c' }); };
  // עוגן בנקב החרטום, ונזילת חלודה כהה מתחתיו
  const anchor = (s) => sb.near(() => { for (const sd of [1, -1]) { const z = -L / 2 + H.rake * 0.55 + L * 0.045, y = fb * 0.66, p = H.pt(sd, z, y); sb.box(p[0] + sd * 0.1, y - s * 0.2, z, 0.35, s * 1.1, s * 0.4, '#23272b'); sb.box(p[0] + sd * 0.2, y - s * 0.3, z, 0.4, s * 0.35, s * 1.2, '#23272b'); } });
  // כננת עוגן ועמודי קשירה על סיפון החרטום
  const foredeck = (z, s) => sb.near(() => { const y = H.deckY(z); sb.cyl(0, y + s * 0.5, z, s * 0.45, s * 3.4, 'x', '#5d696f', 8); for (const sd of [1, -1]) { sb.box(sd * s * 1.2, y, z, s * 0.35, s * 1.1, s * 1.1, '#3f6b5c'); sb.cyl(sd * s * 2.6, y + s * 0.35, z - s * 2, s * 0.2, s * 0.7, 'y', '#e8c23a', 6); } });

  if (kind === 'container') {
    const zH = L * 0.36; // המגורים מאחור
    const h = house(zH, 11, B * 0.74, fb, 5, { wings: 1.32 });
    stack(0, fb + 14, zH + 9.2, 4.6, 10, 5.2, funnel);
    sb.box(0, fb, zH + 9.2, B * 0.6, 14, 6.4, sup, { ao: 0.72, top: '#8d9a9c' }); // בית המכונות מתחת לארובה
    vents(B * 0.3, fb + 3, zH + 9.2, 4.6, 3);
    mast(zH - 1.4, h.top, 6.5); dome(-3.4, h.top, zH + 0.6, 0.9); dome(3.4, h.top, zH + 0.6, 0.6);
    mast(-L / 2 + 7.5, H.deckY(-L / 2 + 7.5), 9);
    foredeck(-L / 2 + 13, 1.1); anchor(2.2);
    flagAt(H.deckY(L / 2 - 1) + 4.2, L / 2 - 1.6, 2.4);
    nav(h.z, h.y + 1.9, h.wing, 0.95);
    for (const sd of [1, -1]) lifeboat(sd, B * 0.37 + 1.5, fb + 6.2, zH + 0.4, 7);
    crane(-B * 0.33, fb, zH + 14.6, 7, 8, 2.4, '#f2a81c');
    // מכולות: מפרצים של 12.2 מ' מהחרטום עד המגורים. רק הפאות שנראות נבנות (השכנה נמוכה יותר), כל מכולה עם צלעות ומסגרת
    const pal = ['#c93a30', '#3b86cf', '#2f9a7d', '#e47a28', '#efb722', '#8a3040', '#c3c9cd', '#35aabb', '#6a737a', '#efe6d2', '#4f6fb8', '#7d9a3f'];
    const cw = 2.44, ch = 2.59, cl = 12.2, gap = 0.12, y0 = fb + 1.0;
    let sd0 = 97; const rr = () => { sd0 = (sd0 * 16807) % 2147483647; return sd0 / 2147483647; };
    const bays = [];
    for (let z = -L * 0.33; z < zH - 13; z += 13.0) {
      const hw = Math.min(H.halfW(z - 6), H.halfW(z + 6)), nc = Math.min(8, Math.floor((hw * 2 - 1.2) / (cw + 0.1)));
      const base = 3 + Math.floor(rr() * 2.4), hs = [];
      for (let c = 0; c < nc; c++) hs.push(clamp(base - (rr() < 0.32 ? 1 : 0) + (rr() < 0.16 ? 1 : 0), 2, 5));
      bays.push({ z, nc, hs });
    }
    const X = (nc, c) => (c - (nc - 1) / 2) * (cw + gap);
    const hAt = (b, x) => { if (!b) return 0; const c = Math.round(x / (cw + gap) + (b.nc - 1) / 2); return c >= 0 && c < b.nc ? b.hs[c] : 0; };
    bays.forEach((b, bi) => {
      const { z, nc, hs } = b, wB = nc * (cw + gap);
      sb.box(0, fb - 0.05, z, wB + 0.5, 1.05, cl + 0.3, '#66767c', { ao: 0.6, no: 't' }); // דופן פתח הסַפָּן
      // גשר קשירה בין המפרצים: עמודים ומשטח
      sb.near(() => { for (const x of [-wB / 2 - 0.25, wB / 2 + 0.25]) sb.box(x, fb, z - cl / 2 - 0.4, 0.35, 6.4, 0.45, '#8c989d'); sb.box(0, fb + 6.2, z - cl / 2 - 0.4, wB + 0.8, 0.25, 0.6, '#8c989d', { bot: true });
        for (const sd of [1, -1]) sb.decal([sd * (wB / 2 + 0.5), fb + 5.4, z - cl / 2 - 0.4], [sd, 0, 0], [0, 1, 0], 1.1, 1.1, LU.white); }); // פנסי עבודה — שורה לאורך הדופן בלילה
      for (let c = 0; c < nc; c++) for (let y = 0; y < hs[c]; y++) {
        const x = X(nc, c), cy = y0 + y * ch, hL = c > 0 ? hs[c - 1] : 0, hR = c + 1 < nc ? hs[c + 1] : 0;
        const pick = Math.floor(rr() * 11), br = pick < 4 ? CARGO_BRANDS[pick] : null, col = br ? br.c : pal[Math.floor(rr() * pal.length)];
        const v = br ? -1 : Math.floor(rr() * 3), x0 = x - cw / 2, x1 = x + cw / 2, z0 = z - cl / 2, z1 = z + cl / 2, top = cy + ch - 0.05;
        const aoY = y === 0 ? 0.62 : 0.9; // כהה בתחתית הערמה
        if (y === hs[c] - 1) sb.f4([[x0, top, z0], [x0, top, z1], [x1, top, z1], [x1, top, z0]], [0, 1, 0], { c: col, uv: sb.rect(atlas.contUV[3]) });
        for (const sd of [1, -1]) {
          const open = sd > 0 ? hR <= y : hL <= y;
          if (!open) continue;
          const xs = sd > 0 ? x1 : x0, za = sd > 0 ? z1 : z0, zb = sd > 0 ? z0 : z1; // משמאל לימין מול הצופה
          const inner = sd > 0 ? c + 1 < nc : c > 0, k = inner ? 0.7 : 1;
          sb.f4([[xs, cy, za], [xs, cy, zb], [xs, top, zb], [xs, top, za]], [sd, 0, 0], { c: br ? '#ffffff' : col, fc: col, s: [aoY * k, aoY * k, k, k], uv: sb.rect(br ? atlas.brandUV[pick] : atlas.contUV[v]) });
        }
        for (const sd of [1, -1]) { // קצוות: דלתות — רק מעל המפרץ השכן
          if (hAt(bays[bi + sd], x) > y) continue;
          const zz = sd > 0 ? z1 : z0;
          sb.f4([[x0, cy, zz], [x1, cy, zz], [x1, top, zz], [x0, top, zz]], [0, 0, sd], { c: col, s: [aoY, aoY, 1, 1], uv: sb.rect(atlas.doorUV) });
        }
      }
    });
    names(-L / 2 + L * 0.155, fb * 0.8, 1.75);
  } else if (kind === 'tanker') {
    const zH = L * 0.36;
    const h = house(zH, 11, B * 0.72, fb, 4, { wings: 1.36 });
    sb.box(0, fb, zH + 8.6, B * 0.56, 11.2, 6, sup, { ao: 0.72, top: '#8d9a9c' });
    vents(B * 0.28, fb + 2.6, zH + 8.6, 4.2, 2);
    stack(0, fb + 11.2, zH + 8.6, 4.2, 8.5, 4.8, funnel);
    mast(zH - 1.4, h.top, 6); dome(2.8, h.top, zH + 0.5, 0.8);
    mast(-L / 2 + 6.5, H.deckY(-L / 2 + 6.5), 8);
    foredeck(-L / 2 + 11, 1); anchor(2);
    flagAt(H.deckY(L / 2 - 1) + 4, L / 2 - 1.5, 2.2);
    nav(h.z, h.y + 1.9, h.wing, 0.95);
    for (const sd of [1, -1]) lifeboat(sd, B * 0.36 + 1.5, fb + 5.6, zH + 0.4, 6.4);
    // צנרת בצבעים לאורך הסיפון על תמוכות, מעבר מוגבה עם מעקה, מרכז חיבורים לרוחב, מנוף צינורות ופתחי מכלים
    const z0 = -L * 0.37, z1 = zH - 7, zm = (z0 + z1) / 2, len = z1 - z0;
    [[-2.6, 0.34, '#c9cfcd'], [-1.7, 0.34, '#b9c0be'], [2.0, 0.4, '#d8a531'], [3.0, 0.3, '#c9cfcd'], [3.7, 0.22, '#3f8f6a']].forEach(([x, r, c]) => sb.cyl(x, fb + 1.0, zm, r, len, 'z', c, 6, r, false));
    sb.box(0, fb + 2.4, zm, 1.7, 0.16, len, '#aeb8b6', { bot: true });
    for (const sd of [1, -1]) sb.rail([sd * 0.85, fb + 2.55, z0], [sd * 0.85, fb + 2.55, z1]);
    for (let z = z0 + 3; z < z1; z += 9) { sb.box(0.4, fb, z, 7.4, 0.62, 0.35, '#7a4334', { no: 't' }); sb.near(() => { for (const x of [-0.7, 0.7]) sb.box(x, fb, z, 0.16, 2.4, 0.16, '#aeb8b6', { no: 't' }); }); }
    for (let i = -2; i <= 2; i++) { sb.cyl(0, fb + 1.7, i * 2.3 - 4, 0.3, B * 0.8, 'x', i % 2 ? '#d8a531' : '#c9cfcd', 6); sb.near(() => { for (const sd of [1, -1]) { sb.cyl(sd * B * 0.41, fb + 1.7, i * 2.3 - 4, 0.52, 0.18, 'x', '#c43b2f', 8); sb.box(sd * B * 0.36, fb, i * 2.3 - 4, 0.3, 1.6, 0.3, '#7a4334', { no: 't' }); } }); }
    for (const sd of [1, -1]) crane(sd * B * 0.27, fb, 3.4, 10, 11, sd * 0.45 + (sd < 0 ? 0 : 0), '#f2a81c');
    for (let z = z0 + 4; z < z1 - 4; z += 11.5) for (const sd of [1, -1]) { sb.cyl(sd * B * 0.33, fb + 0.45, z, 0.95, 0.9, 'y', '#c9cfcd', 8); sb.near(() => { sb.cyl(sd * B * 0.33, fb + 1.6, z + 2.6, 0.13, 3.2, 'y', '#e6e9e6', 5); sb.box(sd * B * 0.33, fb, z + 4.6, 1.2, 0.5, 1.2, '#8a3a2a'); }); }
    names(-L / 2 + L * 0.16, fb * 0.66, 1.7);
  } else if (kind === 'cruise' || kind === 'tour') {
    const big2 = kind === 'cruise', decks = big2 ? 6 : 2, dh = big2 ? 3 : 2.7;
    const zA = L * 0.40; // הקיר האחורי
    for (let i = 0; i < decks; i++) {
      // החזית משופעת ברציפות: כל קומה קצרה קצת מזו שמתחתיה
      const zf = -L * (big2 ? 0.30 : 0.26) + i * (big2 ? 2.4 : 1.6), zk = zA - Math.max(0, i - 2) * (big2 ? 3.4 : 1), len = zk - zf, zc = (zf + zk) / 2, y = fb + i * dh;
      const promo = i === 0 || (big2 && i === 1), ww = B * (promo ? 0.86 : 0.97);
      sb.box(0, y, zc, ww, dh, len, sup, { trimS: promo ? 'prom' : 'balc', trimF: i === decks - 1 && big2 ? 'prom' : 'house', trimK: promo ? 'prom' : 'balc', no: i === decks - 1 ? '' : 't', top: '#d9b98a', tf: big2 ? 1.8 : 1, u0: (i * 5) / 16, ao: promo ? 0.6 : 0.9 });
      if (i > 0) sb.slab(0, y - 0.14, zc + 0.2, B * 0.99, len + (i > 2 ? 3 : 1.4), '#ffffff', i > 2 ? '#d9b98a' : '#e9ecec', 0.28);
      if (i > 2 || !big2) sb.rail([-B * 0.48, y + 0.14, zk + (big2 ? 3.2 : 0.6)], [B * 0.48, y + 0.14, zk + (big2 ? 3.2 : 0.6)]);
    }
    if (big2) for (const sd of [1, -1]) for (let k = 0; k < 9; k++) lifeboat(sd, B * 0.455, fb + 2.2, -L * 0.2 + k * 9.6, 7.6);
    const yt = fb + decks * dh, zf = -L * (big2 ? 0.30 : 0.26) + decks * (big2 ? 2.4 : 1.6);
    // הסיפון העליון: גשר, בריכה, מגלשה, מיטות שיזוף, שמשות
    const bw = B * (big2 ? 0.72 : 0.6), bl = L * (big2 ? 0.1 : 0.16);
    sb.box(0, yt - dh * (big2 ? 1 : 0), zf + (big2 ? 0.8 : 3), big2 ? B * 1.12 : bw, dh, big2 ? 5 : bl, sup, { trim: 'bridge', top: '#e9ecea', tf: 0.7 });
    if (big2) sb.box(0, yt, zf + 12, bw, 3, 14, sup, { trim: 'prom', top: '#e9ecea' });
    const zs = zf + (big2 ? 20 : bl + 3), ze = zA - (big2 ? 26 : 2);
    for (const sd of [1, -1]) sb.rail([sd * B * 0.47, yt, zf + 4], [sd * B * 0.47, yt, zA - (big2 ? 12 : 2)], 1.3);
    if (big2) sb.near(() => {
      const pz = zs + 16;
      sb.box(0, yt, pz, B * 0.42, 0.7, 17, '#f4f2ea', { top: '#ffffff', ao: 0.7 });
      sb.f4([[-B * 0.17, yt + 0.76, pz - 7.4], [B * 0.17, yt + 0.76, pz - 7.4], [B * 0.17, yt + 0.76, pz + 7.4], [-B * 0.17, yt + 0.76, pz + 7.4]], [0, 1, 0], { c: '#3fc4e0', s: [1, 1, 0.85, 0.85] });
      for (const sd of [1, -1]) for (let k = 0; k < 8; k++) sb.box(sd * B * 0.33, yt + 0.05, pz - 12 + k * 3.2, 2.6, 0.45, 1.3, k % 2 ? '#2f8fd0' : '#f4b62c', { ao: 0.7 });
      // מגלשת מים צהובה ליד הארובה
      const pts = []; for (let k = 0; k <= 9; k++) pts.push([Math.cos(k * 0.9) * 3.6, yt + 7 - k * 0.65, pz + 15 + Math.sin(k * 0.9) * 2.6]);
      for (let k = 0; k < 9; k++) sb.beam(pts[k], pts[k + 1], 0.9, k % 2 ? '#f4b62c' : '#ffcf5a');
      sb.box(3.6, yt, pz + 15, 1.6, 7, 1.6, '#ffffff', { ao: 0.7 });
    });
    const sz = big2 ? 13 : 4.4, zF = L * 0.27;
    sb.box(0, yt, zF, B * 0.5, big2 ? 3 : 1.6, sz * 1.5, sup, { trim: big2 ? 'prom' : null, top: '#d9b98a' });
    stack(0, yt + (big2 ? 3 : 1.6), zF, B * (big2 ? 0.3 : 0.22), big2 ? 9.5 : 3.6, sz, funnel);
    mast(zf + (big2 ? 14 : 4), yt + (big2 ? 3 : dh), big2 ? 8 : 4);
    if (big2) for (const [x, z, r] of [[-5, 10, 1.6], [5, 10, 1.6], [0, 19.5, 1.1]]) dome(x, yt + 3, zf + z, r);
    flagAt(H.deckY(L / 2 - 1) + 4, L / 2 - 1.2, big2 ? 2.6 : 1.4);
    nav(zf + 1, yt - dh * (big2 ? 0.5 : -0.5), big2 ? B * 0.56 : bw / 2, big2 ? 0.95 : 0.6);
    if (big2) { anchor(2); foredeck(-L / 2 + 13, 1); }
    // שרשרת אורות מהתורן לחרטום ולירכתיים
    sb.near(() => { const m = [zf + (big2 ? 14 : 4), yt + (big2 ? 11 : dh + 4)], a = [-L / 2 + 3, H.deckY(-L / 2 + 3) + 2], b = [zF, yt + (big2 ? 13 : 5)]; for (const [p, q, n] of [[m, a, big2 ? 9 : 5], [m, b, big2 ? 8 : 4]]) { const at = (t) => [0, lerp(p[1], q[1], t) - Math.sin(t * Math.PI) * 1.2, lerp(p[0], q[0], t)]; for (let k = 0; k < n; k++) sb.beam(at(k / n), at((k + 1) / n), 0.07, '#59636a'); for (let k = 1; k < n; k++) { const t = k / n; for (const nn of [1, -1]) sb.decal([0, lerp(p[1], q[1], t) - Math.sin(t * Math.PI) * 1.2, lerp(p[0], q[0], t)], [nn, 0, 0], [0, 1, 0], big2 ? 0.75 : 0.45, big2 ? 0.75 : 0.45, LU.amber); } } });
    names(-L / 2 + L * 0.15, fb * 0.76, big2 ? 2.1 : 0.9);
  } else if (kind === 'ferry') {
    // סיפון רכבים פתוח מקדימה (רכבים בפנים), מעליו סלון עם חלונות פנורמה, סיפון שמש, גשר, וארובה כפולה
    const w = B * 0.95, zf = -L * 0.27, zk = L * 0.42, zc = (zf + zk) / 2, len = zk - zf;
    sb.box(0, fb, zc + 4, w, 4.3, len - 8, sup, { trimS: 'prom', trimF: null, trimK: null, no: 't', ao: 0.8 });
    sb.near(() => { // פתח סיפון הרכבים, ושלושה רכבים שמציצים ממנו
      const z = zf + 7.94;
      sb.f4([[-w * 0.4, fb + 0.05, z], [w * 0.4, fb + 0.05, z], [w * 0.4, fb + 3.9, z], [-w * 0.4, fb + 3.9, z]], [0, 0, -1], { c: '#2c343b', s: [0.5, 0.5, 1, 1] });
      [[-3.3, '#c8312b', 0], [0, '#f2f2ee', 1.4], [3.3, '#2f7fd1', -0.8], [-3.3, '#f0b429', -6], [3.2, '#5a636b', -7]].forEach(([x, c, dz]) => { const zz = z - 2.6 + dz; sb.box(x, fb + 0.3, zz, 1.8, 0.7, 4.2, c, { ao: 0.6 }); sb.box(x, fb + 1.0, zz + 0.3, 1.6, 0.55, 2.2, '#2b3a48', { tx: 0.16, tz: 0.4, top: c }); });
    });
    for (const sd of [1, -1]) sb.box(sd * w * 0.47, fb, zf + 4, w * 0.05, 4.3, 8, sup, { ao: 0.75 });
    sb.slab(0, fb + 4.2, zc, w * 1.02, len + 0.6, lv.stripe, '#5f8f9a', 0.4);
    const y2 = fb + 4.6, z2 = zc + 2, l2 = len * 0.62;
    sb.box(0, y2, z2, B * 0.76, 2.8, l2, sup, { trim: 'prom', no: 't', ao: 0.75, tf: 0.6 });
    sb.slab(0, y2 + 2.7, z2 + 1, B * 0.86, l2 + 4, '#ffffff', '#5f8f9a', 0.3);
    for (const sd of [1, -1]) { sb.rail([sd * w * 0.49, y2, zf], [sd * w * 0.49, y2, zk]); sb.rail([sd * B * 0.42, y2 + 3, z2 - l2 / 2], [sd * B * 0.42, y2 + 3, z2 + l2 / 2 + 2.6]); }
    sb.rail([-w * 0.49, y2, zf], [w * 0.49, y2, zf]); sb.rail([-w * 0.49, y2, zk], [w * 0.49, y2, zk]);
    sb.box(0, y2 + 3, z2 - l2 * 0.33, B * 0.62, 2.7, 5, sup, { trim: 'bridge', top: '#dfe3e2', tf: 0.6 });
    sb.near(() => { for (let k = 0; k < 5; k++) for (const sd of [1, -1]) sb.box(sd * B * 0.18, y2 + 3, z2 - 1 + k * 2, B * 0.28, 0.75, 0.6, k % 2 ? '#e0731d' : '#1f6fb0', { ao: 0.6 }); for (const sd of [1, -1]) for (let k = 0; k < 4; k++) sb.cyl(sd * (B * 0.42 - 0.2), y2 + 3.5, z2 + l2 / 2 - 5 + k * 1.7, 0.42, 1.2, 'z', '#ffffff', 6); });
    for (const sd of [1, -1]) stack(sd * B * 0.26, y2 + 3, z2 + l2 * 0.4, 1.3, 4.2, 2.8, funnel, atlas.waveUV);
    // הרמפה הקדמית: לוח מורם מעט מול הפתח
    sb.box(0, H.deckY(-L * 0.36) + 0.15, -L * 0.36, B * 0.5, 0.25, 5.5, '#6b787e', { top: '#7f8c92' });
    for (const sd of [1, -1]) { for (let k = 0; k < 2; k++) sb.decal([sd * (w * 0.5 + 0.08), fb + 1.1, zc - 3 + k * 17], [sd, 0, 0], [0, 1, 0], 1.0, 1.0, atlas.ringUV); }
    mast(z2 - l2 * 0.33, y2 + 5.7, 4);
    flagAt(fb + 7.2, L / 2 - 2, 1.5);
    nav(z2 - l2 * 0.33 - 1.4, y2 + 4.4, B * 0.31, 0.6);
    names(-L / 2 + L * 0.2, fb * 0.62, 0.95);
    for (const sd of [1, -1]) sb.decal([sd * (w * 0.5 + 0.07), fb + 0.72, L * 0.13], [sd, 0, 0], [0, 1, 0], 9.6, 1.2, atlas.name(name, '#1f6fb0', sup));
  } else if (kind === 'roro') {
    // ספינת רכבים: הגוף עצמו עולה לגובה — דפנות שהולכות עם קו הסיפון, חזית מעוגלת, פסי צבע, ורמפה אחורית
    const top = 21, zs = []; for (let k = 0; k <= 12; k++) zs.push(-L * 0.455 + (L * 0.94 * Math.pow(k / 12, 1.5)));
    const W2 = (z) => Math.max(1.2, H.halfW(z) * 0.985), y1 = fb + 0.05, c1 = '#f4f5f1', yb = fb + top;
    const lev = [[0, 5, lv.hull], [5, 5.9, lv.stripe], [5.9, 6.5, '#f4b62c'], [6.5, top, c1]];
    const back = (h) => 0.16 * h * Math.min(1, h / 8);  // החזית נוטה אחורה ככל שעולים
    const px = (i, h, sd) => { const z = zs[i], f = clamp(1 - i / 5, 0, 1); return [sd * W2(z), y1 + h, z + back(h) * f * 2.2]; };
    for (const sd of [1, -1]) for (let i = 0; i + 1 < zs.length; i++) for (const [a, b, c] of lev) { const nz = (H.halfW(zs[i + 1]) - H.halfW(zs[i])) / (zs[i + 1] - zs[i]); sb.f4([px(i, a, sd), px(i + 1, a, sd), px(i + 1, b, sd), px(i, b, sd)], [sd, 0, -Math.max(0, nz)], { c, s: a === 0 ? [0.82, 0.82, 1, 1] : null }); }
    for (const [a, b, c] of lev) { sb.f4([px(0, a, -1), px(0, a, 1), px(0, b, 1), px(0, b, -1)], [0, 0, -1], { c }); const n = zs.length - 1; sb.f4([px(n, a, -1), px(n, a, 1), px(n, b, 1), px(n, b, -1)], [0, 0, 1], { c, s: [0.85, 0.85, 1, 1] }); }
    for (let i = 0; i + 1 < zs.length; i++) sb.f4([px(i, top, -1), px(i, top, 1), px(i + 1, top, 1), px(i + 1, top, -1)], [0, 1, 0], { c: '#7fa08e' });
    // צלעות אנכיות ופתחי אוורור לאורך הדופן
    sb.near(() => {
      for (const sd of [1, -1]) {
        for (let k = 0; k < 13; k++) { const z = -L * 0.24 + k * 5.6; if (H.halfW(z) > B * 0.49) sb.box(sd * (W2(z) + 0.05), y1 + 6.6, z, 0.3, top - 6.8, 0.35, '#e2e5e1', { no: 'tk', ao: 0.9 }); }
        for (let k = 0; k < 10; k++) { const z = -L * 0.2 + k * 6.9; sb.decal([sd * (W2(z) + 0.1), y1 + top - 2.3, z], [sd, 0, 0], [0, 1, 0], 3.4, 1.3, atlas.contUV[0], { c: '#8a969c' }); }
        // השם הגדול, והסמל
        sb.decal([sd * (B * 0.4925 + 0.35), y1 + 13, L * 0.04], [sd, 0, 0], [0, 1, 0], 42, 5.2, atlas.name(name, '#c43b2f', c1));
        sb.decal([sd * (B * 0.4925 + 0.35), y1 + 13, L * 0.04 + sd * -26 * sd], [sd, 0, 0], [0, 1, 0], 6.4, 6.4, atlas.emblemUV);
        sb.rail([sd * (B * 0.48), yb, -L * 0.2], [sd * (B * 0.48), yb, L * 0.46]);
      }
    });
    const zb = -L * 0.3;
    sb.box(0, yb, zb + 2, B * 0.62, 2.8, 12, sup, { trim: 'house', no: 't' });
    sb.slab(0, yb + 2.7, zb, B * 1.0, 6, '#ffffff', '#8d9a9c', 0.35);
    sb.box(0, yb + 3.05, zb, B * 0.8, 2.9, 5, sup, { trim: 'bridge', top: '#e3e7e6', tf: 0.6 });
    for (const sd of [1, -1]) lifeboat(sd, B * 0.42, yb + 0.7, zb + 10.5, 6.4);
    stack(B * 0.22, yb, L * 0.36, 3.6, 7.5, 5, funnel);
    for (let k = 0; k < 5; k++) sb.near(() => { sb.cyl(-B * 0.2, yb + 0.9, -L * 0.1 + k * 9, 1.1, 1.8, 'y', '#e3e7e6', 8); });
    sb.box(0, fb - 0.5, L * 0.485 + 0.5, B * 0.62, 12.5, 0.7, '#7d878c', { ao: 0.7 }); // הרמפה האחורית (מורמת)
    sb.near(() => { for (const x of [-0.24, -0.08, 0.08, 0.24]) sb.box(x * B, fb - 0.3, L * 0.485 + 0.95, 0.35, 12, 0.25, '#66727a'); });
    mast(zb + 1, yb + 6, 5.5); dome(-3, yb + 6, zb + 0.6, 0.8);
    flagAt(yb + 3, L * 0.47, 2.2);
    nav(zb - 0.6, yb + 4.4, B * 0.5, 0.95);
    anchor(1.8);
    names(-L / 2 + L * 0.15, fb * 0.62, 1.3);
  } else if (kind === 'trawl' || kind === 'fish') {
    const big2 = kind === 'trawl', k = big2 ? 1 : 0.42, or = '#ee7a1c';
    // תא ההגה: בקדמת הסיפון, שתי קומות במכמורת; גגון בולט ומשקופים
    const zw = -L * (big2 ? 0.16 : 0.1), wl = L * 0.2, ww = B * 0.62, h1 = big2 ? 2.5 : 1.75, y1 = fb;
    let yt;
    if (big2) {
      sb.box(0, y1, zw, ww, h1, wl, sup, { trimS: 'house', trimF: 'house', trimK: 'house', no: 't' });
      sb.slab(0, y1 + h1 - 0.05, zw + 0.3, ww + 1.4, wl + 1.8, lv.hull, '#8a7a62', 0.25);
      for (const sd of [1, -1]) sb.rail([sd * (ww / 2 + 0.6), y1 + h1 + 0.2, zw - wl / 2], [sd * (ww / 2 + 0.6), y1 + h1 + 0.2, zw + wl / 2 + 1], 0.95);
      sb.box(0, y1 + h1 + 0.2, zw - wl * 0.12, ww * 0.88, 2.4, wl * 0.62, sup, { trim: 'bridge', no: 't', tf: 0.5 });
      sb.slab(0, y1 + h1 + 2.55, zw - wl * 0.12, ww * 1.02, wl * 0.8, lv.hull, '#e9ecea', 0.22);
      yt = y1 + h1 + 2.8;
    } else {
      sb.box(0, y1, zw, ww, 0.95, wl, sup, { no: 't', ao: 0.75 });
      sb.box(0, y1 + 0.95, zw, ww, 0.8, wl, '#ffffff', { no: 't', trim: 'bridge', tf: 0.12 });
      sb.slab(0, y1 + 1.75, zw + 0.15, ww + 0.35, wl + 0.7, lv.hull, '#ffffff', 0.12);
      yt = y1 + 1.87;
    }
    const zg = L * 0.36, gh = big2 ? 7 : 2.7; // קשת הדיג, גלגלות וכבלים
    for (const sd of [1, -1]) { sb.box(sd * B * 0.36, fb, zg, 0.34 * (big2 ? 1 : 0.4), gh, 0.42 * (big2 ? 1 : 0.4), or, { ao: 0.8 }); sb.near(() => { sb.beam([sd * B * 0.36, fb + gh, zg], [sd * B * 0.3, yt - 0.3, zw + wl * 0.4], big2 ? 0.1 : 0.04, '#d6dad8'); sb.cyl(sd * B * 0.22, fb + gh - 0.7 * k, zg, 0.4 * k + 0.05, 0.3 * k, 'x', '#30363c', 8); }); }
    sb.box(0, fb + gh, zg, B * 0.8, 0.42 * (big2 ? 1 : 0.4), 0.5 * (big2 ? 1 : 0.4), or, { bot: true });
    // תוף הרשת: רשת ירוקה מלופפת, צלחות אדומות
    const zd = L * 0.2, r = big2 ? 1.15 : 0.5;
    sb.cyl(0, fb + r + 0.15, zd, r * 0.85, B * 0.44, 'x', '#2f7a57', 10, r * 0.85, false);
    for (const sd of [1, -1]) sb.cyl(sd * B * 0.23, fb + r + 0.15, zd, r * 1.15, 0.12 * (big2 ? 1.5 : 0.7), 'x', '#c43b2f', 10);
    // רשת ערומה עם מצופים כתומים, ארגזי דגים
    sb.box(0, fb, L * 0.29, B * 0.5, 0.55 * (big2 ? 1.2 : 0.5), L * 0.07, '#3a8a66', { tx: B * 0.08, tz: L * 0.015, ao: 0.6 });
    sb.near(() => {
      for (let i = 0; i < 7; i++) sb.cyl((i / 6 - 0.5) * B * 0.42, fb + (big2 ? 0.75 : 0.33), L * (0.275 + (i % 2) * 0.03), big2 ? 0.26 : 0.12, big2 ? 0.42 : 0.2, 'x', or, 6);
      const cs = ['#2f7fd1', '#f2f0e8', '#e2b32c', '#2f7fd1', '#f2f0e8', '#c43b2f'], s = big2 ? 1 : 0.5;
      for (let i = 0; i < 6; i++) sb.box(((i % 3) - 1) * 1.25 * s, fb + (i > 2 ? 0.55 * s : 0), L * 0.075 + (i > 2 ? 0.1 : 0), 1.1 * s, 0.52 * s, 0.8 * s, cs[i], { ao: 0.6 });
    });
    const mh = mast(zw + (big2 ? 0 : 0.1), yt, big2 ? 6.5 : 2.4);
    for (const sd of [1, -1]) sb.beam([0, yt + 0.4, zw + 0.2], [sd * B * 0.78, mh - 0.4, zw + 0.6], big2 ? 0.16 : 0.06, '#e9ece9'); // זרועות
    if (big2) stack(B * 0.2, y1 + h1 + 0.2, zw + wl * 0.42, 0.95, 2.9, 1.2, lv.hull);
    for (const sd of [1, -1]) sb.decal([sd * (ww / 2 + 0.05), fb + (big2 ? 1.1 : 0.5), zw + wl * 0.36], [sd, 0, 0], [0, 1, 0], big2 ? 0.95 : 0.55, big2 ? 0.95 : 0.55, atlas.ringUV);
    if (big2) for (const sd of [1, -1]) for (let i = 0; i < 3; i++) { const z = -L * 0.02 + i * L * 0.13; sb.decal([sd * (H.halfW(z) + 0.12), fb * 0.55, z], [sd, 0, 0], [0, 1, 0], 1.15, 1.15, atlas.tireUV); }
    flagAt(fb + (big2 ? 3.4 : 1.5), L / 2 - (big2 ? 0.7 : 0.25), big2 ? 1.3 : 0.6);
    nav(zw, fb + (big2 ? 4.2 : 1.5), ww / 2, big2 ? 0.55 : 0.28);
    names(-L / 2 + L * 0.21, H.deckY(-L / 2 + L * 0.21) * 0.66, big2 ? 0.75 : 0.36);
  } else if (kind === 'tug') {
    // גוררת: בית נמוך, גשר גבוה עם חלונות מסביב, שתי ארובות, תותחי מים, כננת, וצמיגים לאורך הדופן
    const zh = -L * 0.06;
    sb.box(0, fb, zh, B * 0.64, 2.7, L * 0.4, sup, { trimS: 'house', trimF: 'house', trimK: 'house', no: 't' });
    sb.slab(0, fb + 2.6, zh + 0.3, B * 0.8, L * 0.45, lv.stripe, '#7f8f8a', 0.28);
    for (const sd of [1, -1]) sb.rail([sd * B * 0.39, fb + 2.88, zh - L * 0.21], [sd * B * 0.39, fb + 2.88, zh + L * 0.23], 1);
    sb.box(0, fb + 2.85, -L * 0.13, B * 0.5, 1.2, L * 0.2, sup, { no: 't' });
    sb.box(0, fb + 4.05, -L * 0.13, B * 0.56, 2.6, L * 0.22, sup, { trim: 'bridge', no: 't', tf: 0.35 });
    sb.slab(0, fb + 6.6, -L * 0.13, B * 0.64, L * 0.26, lv.stripe, '#e9ecea', 0.25);
    for (const sd of [1, -1]) stack(sd * B * 0.24, fb + 2.85, L * 0.075, 1.15, 4.4, 1.9, funnel);
    sb.near(() => { for (const sd of [1, -1]) { sb.cyl(sd * B * 0.2, fb + 7.1, -L * 0.2, 0.22, 0.5, 'y', '#c43b2f', 6); sb.beam([sd * B * 0.2, fb + 7.3, -L * 0.2], [sd * B * 0.2, fb + 7.9, -L * 0.2 - 1.3], 0.22, '#c43b2f'); } });
    // כננת גרירה עם כבל, וקשת גרירה
    sb.cyl(0, fb + 1.05, L * 0.245, 0.85, B * 0.3, 'x', '#d9b13a', 10);
    for (const sd of [1, -1]) sb.cyl(sd * B * 0.16, fb + 1.05, L * 0.245, 1.1, 0.2, 'x', '#5d696f', 10);
    for (const sd of [1, -1]) sb.beam([sd * B * 0.36, fb, L * 0.36], [sd * B * 0.3, fb + 2.4, L * 0.36], 0.34, '#f2b21c');
    sb.beam([-B * 0.31, fb + 2.4, L * 0.36], [B * 0.31, fb + 2.4, L * 0.36], 0.34, '#f2b21c');
    // מגן: פס גומי בשפת הסיפון, צמיגים תלויים, וכרית גומי עבה בחרטום
    const n = 8;
    for (let i = 0; i < n; i++) {
      const z = -L / 2 + 3.4 + (i * (L - 5.4)) / (n - 1), z2 = -L / 2 + 3.4 + ((i + 1) * (L - 5.4)) / (n - 1);
      for (const sd of [1, -1]) {
        if (i + 1 < n) band(sd, z, z2, 0.12, 0.5);
        if (i === 1 || i === 2) continue; // כאן השם
        const y = H.deckY(z) * 0.55, p = H.pt(sd, z, y), q = H.pt(sd, z + 0.5, y);
        const nx = sd * (z + 0.5 - z), nz = -sd * (q[0] - p[0]) / 1, l = Math.hypot(nx, nz) || 1;
        sb.decal([p[0] + (nx / l) * 0.32, y, p[2] + (nz / l) * 0.32], [nx / l, 0, nz / l], [0, 1, 0], 1.45, 1.45, atlas.tireUV);
        sb.near(() => sb.beam([p[0] + sd * 0.22, y + 0.6, z], [sd * (H.halfW(z) + 0.1), H.deckY(z), z], 0.07, '#c9b27a'));
      }
    }
    sb.cyl(0, H.deckY(-L / 2 + 1) - 0.35, -L / 2 + 0.5, 0.62, 3.0, 'x', '#121416', 8);
    for (const sd of [1, -1]) for (let k = 0; k < 3; k++) band(sd, -L / 2 + 0.9 + k * 0.85, -L / 2 + 1.75 + k * 0.85, 0.3 - k * 0.06, 0.95 - k * 0.12);
    for (const sd of [1, -1]) sb.decal([sd * (B * 0.32 + 0.06), fb + 1.4, zh + L * 0.15], [sd, 0, 0], [0, 1, 0], 0.95, 0.95, atlas.ringUV);
    mast(-L * 0.1, fb + 6.85, 3.6);
    flagAt(fb + 3.3, L / 2 - 0.9, 1.25);
    nav(-L * 0.15, fb + 5.4, B * 0.29, 0.5);
    names(-L / 2 + L * 0.24, H.deckY(-L / 2 + L * 0.24) * 0.52, 0.78);
  } else { // pilot
    const ww = B * 0.62, zc = -L * 0.02, len = L * 0.36;
    sb.box(0, fb, zc, ww, 1.05, len, sup, { no: 't', ao: 0.72 });
    sb.box(0, fb + 1.05, zc, ww, 1.25, len, sup, { trim: 'bridge', no: 't', tf: 0.75, tx: 0.12 });
    sb.slab(0, fb + 2.28, zc + 0.35, ww * 0.98, len * 0.92, '#ffffff', sup, 0.14);
    for (const sd of [1, -1]) sb.decal([sd * (H.halfW(L * 0.14) * 0.99 + 0.06), fb * 0.56, L * 0.14], [sd, 0, 0], [0, 1, 0], 3.4, 0.82, atlas.pilotUV);
    // מעקה עבודה סביב הסיפון, פגוש גומי, גלגל הצלה
    for (let i = 0; i < 6; i++) { const z0 = -L * 0.46 + i * L * 0.15, z1 = z0 + L * 0.15; for (const sd of [1, -1]) { sb.rail([sd * H.halfW(z0) * 0.9, H.deckY(z0), z0], [sd * H.halfW(z1) * 0.9, H.deckY(z1), z1], 0.95); band(sd, z0 + 0.4, z1 + 0.4, 0.06, 0.22); } }
    for (const sd of [1, -1]) sb.decal([sd * (ww / 2 + 0.05), fb + 0.55, zc + len * 0.42], [sd, 0, 0], [0, 1, 0], 0.62, 0.62, atlas.ringUV);
    sb.box(0, fb, L * 0.32, B * 0.4, 0.5, 1.4, '#6f7c82', { ao: 0.6 });
    const mh = mast(0.4, fb + 2.42, 2.3, { lamp: false });
    sb.lamp(0, mh + 0.3, 0.4, 0.42, LU.white); sb.lamp(0, mh - 0.25, 0.4, 0.42, LU.red); // נתב: לבן מעל אדום
    flagAt(fb + 1.7, L / 2 - 0.4, 0.8);
    nav(zc - 0.6, fb + 1.75, ww / 2, 0.32);
    names(-L / 2 + L * 0.24, H.deckY(-L / 2 + L * 0.24) * 0.66, 0.42);
  }
  const G = sb.build();
  return { ...G, L, B, fb };
}

// ---------- הסירות הקטנות (המרינה): גוף V עם פס צבע, תא פתוח עם רצפה ומושבים, שמשה, מנוע, מעקה ----------
// בלי אטלס: צבעי קודקודים (body) וזכוכית נפרדת (glass) — שני החומרים המתנדנדים של המרינה. ~250–550 משולשים לסירה.
// עם אטלס — גם רשת קרובה אחת (merged) לסירה שמפליגה לבד (transit.js); בלי — רק body+glass למרינה
function smallBoat(t, liv, atlas = null) {
  const sb = createSB(atlas), T = BOAT_T[t], lv = T.lv[liv % T.lv.length];
  const L = T.real[0], B = T.real[1], fb = T.fb, S = T.shape, bl = L * S.bow;
  const hull = lift(lv.hull), seat = lum(lv.stripe) > 0.6 ? '#c43b2f' : lift(lv.stripe), white = '#f7f8f6', cream = '#efe6d3', chrome = '#dfe5e8', teak = '#c79a62';
  const st = boatOutline(t, L, B).stations;
  const at = (x) => { for (let i = 0; i + 1 < st.length; i++) if (x <= st[i + 1][0]) { const k = (x - st[i][0]) / (st[i + 1][0] - st[i][0] || 1); return [lerp(st[i][1], st[i + 1][1], clamp(k, 0, 1)), lerp(st[i][2], st[i + 1][2], clamp(k, 0, 1))]; } const l = st[st.length - 1], k = clamp((x - l[0]) / (L / 2 - l[0]), 0, 1); return [l[1] * (1 - k) + 0.02 * k, lerp(l[2], S.sheer, k)]; };
  const xs = [-0.5, -0.3, -0.08, 0.14, 0.27, 0.37, 0.45, 0.5].map((k) => k * L);
  const pt = (x, y, sd) => { // נקודה על הדופן: חרטום נוטה ונפתח
    const [w, s] = at(x), top = fb + s, k = 1 - clamp(y / top, -0.4, 1), f = clamp((x - (L / 2 - bl)) / bl, 0, 1);
    return [sd * Math.max(0.01, w * (1 - 0.14 * k - 0.42 * f * k)), y, -(x - bl * 0.32 * f * f * k)];
  };
  const lev = [() => -0.18, () => 0.1, (h) => h * 0.55, (h) => h * 0.8, (h) => h * 0.92, (h) => h];
  const cs = [lift(lv.boot), hull, hull, lift(lv.stripe), hull];
  for (const sd of [1, -1]) for (let i = 0; i + 1 < xs.length; i++) {
    const ha = fb + at(xs[i])[1], hb = fb + at(xs[i + 1])[1];
    // נורמל משותף לכל חתך — הדופן נראית חלקה לאורך
    const nr = (x) => { const e = L * 0.04, a = pt(Math.max(-L / 2, x - e), fb * 0.6, sd), b = pt(Math.min(L / 2, x + e), fb * 0.6, sd), nx = sd * Math.abs(b[2] - a[2]), nz = -Math.abs(b[0] - a[0]), l = Math.hypot(nx, nz) || 1; return [nx / l, -0.18, nz / l]; };
    const na = nr(xs[i]), nb = nr(xs[i + 1]);
    for (let k = 0; k < 5; k++) sb.f4([pt(xs[i], lev[k](ha), sd), pt(xs[i + 1], lev[k](hb), sd), pt(xs[i + 1], lev[k + 1](hb), sd), pt(xs[i], lev[k + 1](ha), sd)], [sd, 0, 0], { c: cs[k], n: [na, nb, nb, na], s: k === 1 ? [0.72, 0.72, 0.92, 0.92] : null });
  }
  { const h = fb; for (let k = 0; k < 5; k++) sb.f4([pt(-L / 2, lev[k](h), -1), pt(-L / 2, lev[k](h), 1), pt(-L / 2, lev[k + 1](h), 1), pt(-L / 2, lev[k + 1](h), -1)], [0, 0, 1], { c: cs[k], s: [0.85, 0.85, 1, 1] }); }
  const closed = t === 'cruiser' || t === 'yacht' || t === 'yachtL' || t === 'sail' || t === 'jetski';
  const x0 = -L * 0.45, x1 = closed ? (t === 'sail' ? -L * 0.12 : -L * 0.24) : t === 'rent' ? L * 0.3 : t === 'console' ? L * 0.33 : L * 0.1; // התא הפתוח
  const rim = Math.min(0.24, B * 0.09), yF = Math.max(0.12, fb * 0.36);
  // הסיפון: מהתא קדימה (מקומר), ושפה לבנה סביב התא
  const dx = [x1, ...xs.filter((x) => x > x1 + 0.1)];
  const dc = closed ? (t === 'sail' ? white : lv.deck) : white;
  for (let i = 0; i + 1 < dx.length; i++) { const [wa, sa] = at(dx[i]), [wb, s2] = at(dx[i + 1]), ca = fb + sa, cb = fb + s2, cr = B * 0.035; for (const sd of [1, -1]) sb.f4([[0, ca + cr, -dx[i]], [sd * wa, ca, -dx[i]], [sd * wb, cb, -dx[i + 1]], [0, cb + cr * 0.5, -dx[i + 1]]], [0, 1, 0], { c: dc, s: [0.92, 1, 1, 0.92] }); }
  if (t !== 'jetski') {
    const cx = [-L / 2, x0, ...xs.filter((x) => x > x0 + 0.1 && x < x1 - 0.1), x1];
    for (let i = 0; i + 1 < cx.length; i++) { const a = at(cx[i])[0], b = at(cx[i + 1])[0], za = -cx[i], zb = -cx[i + 1];
      for (const sd of [1, -1]) {
        sb.f4([[sd * a, fb, za], [sd * b, fb, zb], [sd * (b - rim), fb + 0.02, zb], [sd * (a - rim), fb + 0.02, za]], [0, 1, 0], { c: white });
        if (i > 0) sb.f4([[sd * (a - rim), yF, za], [sd * (b - rim), yF, zb], [sd * (b - rim), fb, zb], [sd * (a - rim), fb, za]], [-sd, 0, 0], { c: cream, s: [0.55, 0.55, 0.95, 0.95] });
      }
      if (i > 0) sb.f4([[-(a - rim), yF, za], [a - rim, yF, za], [b - rim, yF, zb], [-(b - rim), yF, zb]], [0, 1, 0], { c: closed ? teak : lv.deck, s: [0.8, 0.8, 0.8, 0.8] });
      else sb.f4([[-a, fb, za], [a, fb, za], [b - rim, fb + 0.02, zb], [-(b - rim), fb + 0.02, zb]], [0, 1, 0], { c: white });
    }
    const wE = at(x0)[0] - rim, wF = at(x1)[0] - rim;
    sb.f4([[-wE, yF, -x0], [wE, yF, -x0], [wE, fb, -x0], [-wE, fb, -x0]], [0, 0, -1], { c: cream, s: [0.55, 0.55, 0.9, 0.9] });
    sb.f4([[-wF, yF, -x1], [wF, yF, -x1], [wF, fb, -x1], [-wF, fb, -x1]], [0, 0, 1], { c: cream, s: [0.5, 0.5, 0.85, 0.85] });
  }
  const glass = (p, h) => { sb.f4(p, h, { glass: true }); };
  const g2 = (p, h) => { sb.far(() => { sb.f4(p, h, { glass: 'dark' }); sb.f4(p, h.map((v) => -v), { glass: 'dark' }); }); };
  // שמשה קדמית משופעת עם שני אגפים ומסגרת כרום. x — הבסיס, w — חצי רוחב, h — גובה
  const screen = (x, w, y, h, lean = 0.55, wing = 0.5) => {
    const zb = -x, zt = -x + h * lean, w2 = w * 0.9;
    g2([[-w, y, zb], [w, y, zb], [w2, y + h, zt], [-w2, y + h, zt]], [0, 0.4, -1]);
    for (const sd of [1, -1]) { g2([[sd * w, y, zb], [sd * (w + 0.06), y, zb + wing], [sd * (w2 + 0.05), y + h * 0.75, zb + wing + 0.1], [sd * w2, y + h, zt]], [sd, 0.2, 0]); sb.beam([sd * w, y, zb], [sd * w2, y + h, zt], 0.05, chrome); sb.beam([sd * w2, y + h, zt], [sd * (w2 + 0.05), y + h * 0.75, zb + wing + 0.1], 0.04, chrome); }
    sb.beam([-w2, y + h, zt], [w2, y + h, zt], 0.055, chrome);
  };
  // מושב: בסיס, כרית בצבע הסירה ומשענת
  const chair = (x, z, w, y = yF) => { sb.box(x, y, z, w * 0.8, 0.34, 0.42, white, { no: 't', ao: 0.6 }); sb.box(x, y + 0.34, z, w, 0.12, 0.5, seat, { ao: 0.85 }); sb.box(x, y + 0.42, z + 0.25, w, 0.5, 0.12, seat, { tx: w * 0.08, ao: 0.8 }); };
  const bench = (z, w, y = yF, back = true) => { sb.box(0, y, z, w, 0.34, 0.5, white, { no: 't', ao: 0.55 }); sb.box(0, y + 0.34, z, w, 0.13, 0.55, seat, { ao: 0.85 }); if (back) sb.box(0, y + 0.44, z + 0.3, w, 0.42, 0.12, seat, { ao: 0.8 }); };
  // מנוע חיצוני: כיפה מעוגלת עם פס, רגל ומדחף
  const engine = (x, s = 1, col = '#2c3238') => {
    const z = L / 2 + 0.16 * s, y = fb;
    sb.box(x, y + 0.06 * s, z, 0.36 * s, 0.2 * s, 0.5 * s, '#e9ecee', { ao: 0.7, no: 't' });
    sb.box(x, y + 0.26 * s, z, 0.38 * s, 0.38 * s, 0.56 * s, col, { tx: 0.07 * s, tz: 0.1 * s, ao: 0.95 });
    sb.box(x, y - 0.75 * s, z + 0.03, 0.14 * s, 0.82 * s, 0.24 * s, '#4a525a', { no: 't', ao: 0.6 });
  };
  // מעקה חרטום מצינור: רגליים וקו עליון
  const bowRail = (f0, h, n = 4) => { const p = []; for (let i = 0; i <= n; i++) { const x = lerp(f0, 0.485, i / n) * L, q = at(x); p.push([Math.max(0.03, q[0] * 0.9), fb + q[1], -x]); } for (const sd of [1, -1]) for (let i = 0; i <= n; i++) { const a = p[i]; if (i % 2 === 0) sb.beam([sd * a[0], a[1], a[2]], [sd * a[0], a[1] + h, a[2]], 0.035, chrome); if (i < n) sb.beam([sd * a[0], a[1] + h, a[2]], [sd * p[i + 1][0], p[i + 1][1] + h, p[i + 1][2]], 0.045, chrome); } };
  // תא עם חלונות: קיר תחתון, פס זכוכית, גג בולט
  const cabin = (zf, zk, w, y, hw, hg, o = {}) => {
    const zc = (zf + zk) / 2, len = zk - zf, tf = o.tf || 0.3;
    sb.box(0, y, zc, w, hw, len, o.c || white, { no: 't', ao: 0.75 });
    sb.box(0, y + hw, zc, w * 0.985, hg, len, '#31424f', { no: 't', tx: w * 0.05, tf: tf, ao: 0.9 }); // מסגרת כהה, ועליה הזכוכית
    sb.far(() => { const z0 = zf + 0.0, x = w * 0.4925 + 0.015; for (const sd of [1, -1]) glass([[sd * x, y + hw + hg * 0.08, z0 + tf * 0.2 + 0.1], [sd * x, y + hw + hg * 0.08, zk - 0.1], [sd * (x - w * 0.045), y + hw + hg * 0.94, zk - 0.1], [sd * (x - w * 0.045), y + hw + hg * 0.94, z0 + tf + 0.1]], [sd, 0, 0]); glass([[-w * 0.46, y + hw + hg * 0.06, z0 + tf * 0.06 - 0.02], [w * 0.46, y + hw + hg * 0.06, z0 + tf * 0.06 - 0.02], [w * 0.42, y + hw + hg * 0.95, z0 + tf * 0.95 - 0.02], [-w * 0.42, y + hw + hg * 0.95, z0 + tf * 0.95 - 0.02]], [0, 0.2, -1]); });
    for (const sd of [1, -1]) for (const k of o.post || [0.5]) sb.box(sd * w * 0.475, y + hw, lerp(zf + tf, zk, k), w * 0.05, hg, 0.12, o.c || white, { no: 'tfk' });
    sb.box(0, y + hw + hg, zc + tf * 0.5 + 0.05, w * (o.roof || 1.02), 0.12, len - tf + 0.35, o.rc || o.c || white, { bot: true, tx: 0.06, tz: 0.06 });
    return y + hw + hg + 0.12;
  };
  const cover = '#2f5f96';

  if (t === 'motor') {
    screen(x1 + 0.1, B * 0.37, fb + 0.04, 0.55); chair(-B * 0.2, -x1 + 0.95, 0.55); chair(B * 0.2, -x1 + 0.95, 0.55); bench(-x0 - 0.45, B * 0.62);
    sb.box(B * 0.2, yF, -x1 + 0.28, 0.6, fb - yF + 0.12, 0.35, '#30383f'); engine(0, 1); bowRail(0.16, 0.42);
    if (liv % 2) { for (const sd of [1, -1]) for (const z of [-x1 + 0.35, -x1 + 1.75]) sb.beam([sd * B * 0.4, fb, z], [sd * B * 0.36, fb + 1.35, z], 0.045, chrome); sb.box(0, fb + 1.33, -x1 + 1.05, B * 0.82, 0.07, 1.9, cover, { bot: true, tx: 0.1 }); } // גגון בד
    else sb.box(0, fb + 0.1, -L * 0.25, B * 0.4, 0.08, L * 0.12, seat, { tx: 0.05, tz: 0.05 });
  } else if (t === 'speed') {
    screen(x1 + 0.35, B * 0.36, fb + 0.05, 0.34, 1.1, 0.7); chair(-B * 0.2, -x1 + 0.8, 0.52); chair(B * 0.2, -x1 + 0.8, 0.52);
    sb.box(0, fb - 0.08, -x0 - 0.35, B * 0.7, 0.22, 1.0, seat, { tx: 0.08, tz: 0.12 }); // משטח שיזוף
    for (const sd of [1, -1]) { sb.f4([[sd * B * 0.06, fb + 0.055, -L * 0.13], [sd * B * 0.2, fb + 0.045, -L * 0.13], [sd * B * 0.1, fb + S.sheer * 0.75 + 0.03, -L * 0.41], [sd * B * 0.03, fb + S.sheer * 0.75 + 0.04, -L * 0.41]], [0, 1, 0], { c: lift(lv.stripe) }); engine(sd * 0.28, 0.85, lift(lv.hull)); }
  } else if (t === 'console') {
    sb.box(0, yF, -L * 0.02, 0.85, 1.05, 0.7, white, { tf: 0.15, ao: 0.6 }); sb.box(0, yF + 0.72, 0.36 - L * 0.02, 0.62, 0.3, 0.03, '#30383f');
    g2([[-0.4, yF + 1.05, -L * 0.02 - 0.2], [0.4, yF + 1.05, -L * 0.02 - 0.2], [0.36, yF + 1.5, -L * 0.02 - 0.02], [-0.36, yF + 1.5, -L * 0.02 - 0.02]], [0, 0.3, -1]);
    for (const sd of [1, -1]) for (const z of [-0.45, 0.95]) sb.beam([sd * 0.55, yF, z], [sd * 0.62, yF + 2.05, z], 0.055, chrome);
    sb.box(0, yF + 2.05, 0.25, 1.6, 0.09, 2.1, liv % 2 ? white : cover, { bot: true, tx: 0.08, tz: 0.08 });
    sb.box(0, yF, 0.95, 0.9, 0.62, 0.42, white, { ao: 0.6 }); sb.box(0, yF + 0.62, 0.95, 0.95, 0.12, 0.46, seat); bench(-L * 0.27, B * 0.42, yF, false); bench(-x0 - 0.2, B * 0.6, yF, false);
    for (const sd of [1, -1]) sb.beam([sd * 0.3, yF + 2.1, 1.25], [sd * 0.75, yF + 3.5, 1.9], 0.03, '#30383f'); // חכות
    engine(-0.24, 0.95, '#e9ecee'); engine(0.24, 0.95, '#e9ecee'); bowRail(0.2, 0.3, 3);
  } else if (t === 'sport') {
    cabin(-L * 0.17, L * 0.08, B * 0.66, fb - 0.02, 0.45, 0.72, { tf: 0.35, roof: 1.1, c: lv.sup }); bench(-x0 - 0.3, B * 0.6); chair(B * 0.18, L * 0.12, 0.5);
    for (const sd of [1, -1]) sb.beam([sd * B * 0.3, fb + 1.25, L * 0.1], [sd * B * 0.42, fb + 2.5, L * 0.22], 0.035, '#30383f');
    sb.box(0, fb + 1.27, -0.1, 0.5, 0.16, 0.16, '#ffffff'); engine(0, 1.1); bowRail(0.12, 0.4);
  } else if (t === 'rent') {
    for (const k of [-0.3, -0.06, 0.18]) sb.box(0, yF + 0.16, -k * L, at(k * L)[0] * 2 - rim * 2, 0.09, 0.36, teak, { bot: true });
    engine(0, 0.7); if (liv % 2) { for (const sd of [1, -1]) for (const z of [-0.5, 1.2]) sb.beam([sd * B * 0.41, fb, z], [sd * B * 0.38, fb + 1.4, z], 0.04, chrome); sb.box(0, fb + 1.38, 0.35, B * 0.86, 0.06, 2.0, white, { bot: true, tx: 0.12 }); }
  } else if (t === 'sail') {
    const h = T.real[2], zm = -L * 0.1;
    const yc = cabin(-L * 0.24, L * 0.1, B * 0.56, fb, 0.22, 0.24, { tf: 0.35, roof: 1.0 });
    sb.cyl(0, yc + (h - yc) / 2, zm, 0.07, h - yc, 'y', '#eef0ee', 6, 0.045, false);
    // מפרש מגולגל על המנור בכיסוי צבעוני, ומפרש חלוץ מגולגל; חבלי התורן
    sb.beam([0, yc + 0.62, zm], [0, yc + 0.55, L * 0.36], 0.07, '#eef0ee'); sb.cyl(0, yc + 0.8, (zm + L * 0.33) / 2, 0.17, L * 0.33 - zm, 'z', lum(lv.stripe) > 0.6 ? cover : lift(lv.stripe), 6, 0.1);
    const tip = [0, h * 0.97, zm]; sb.beam([0, fb + S.sheer, -L * 0.48], tip, 0.09, '#f4f2ea'); sb.beam([0, fb, L * 0.48], tip, 0.02, chrome);
    for (const sd of [1, -1]) { sb.beam([sd * B * 0.44, fb, zm + 0.15], [sd * B * 0.2, h * 0.6, zm], 0.02, chrome); sb.beam([sd * B * 0.2, h * 0.6, zm], tip, 0.02, chrome); }
    sb.beam([-B * 0.2, h * 0.6, zm], [B * 0.2, h * 0.6, zm], 0.04, '#eef0ee');
    for (const sd of [1, -1]) sb.box(sd * (at(-L * 0.28)[0] - rim - 0.16), yF, L * 0.28, 0.32, 0.34, L * 0.26, white, { ao: 0.6, top: teak });
    sb.beam([0, fb + 0.1, L * 0.44], [0, fb + 0.45, L * 0.26], 0.05, teak); bowRail(0.32, 0.45, 2);
  } else if (t === 'jetski') {
    sb.box(0, fb, L * 0.12, B * 0.4, 0.34, L * 0.46, '#2a2f35', { tx: 0.08, tz: 0.12, top: '#3d464e' }); sb.box(0, fb, -L * 0.16, B * 0.52, 0.42, L * 0.3, hull, { tx: 0.12, tf: 0.5, tz: 0.05 });
    sb.beam([-0.4, fb + 0.62, -L * 0.1], [0.4, fb + 0.62, -L * 0.1], 0.07, '#1d1f22'); sb.beam([0, fb + 0.4, -L * 0.14], [0, fb + 0.64, -L * 0.1], 0.09, '#1d1f22');
    g2([[-0.22, fb + 0.4, -L * 0.2], [0.22, fb + 0.4, -L * 0.2], [0.16, fb + 0.68, -L * 0.14], [-0.16, fb + 0.68, -L * 0.14]], [0, 0.3, -1]);
  } else {
    // קרוזר ויאכטות: תא נמוך ומשופע עם חלונות לכל האורך, גשר עליון, קשת מכ"ם, משטח שיזוף ופלטפורמת רחצה
    const lvls = t === 'yachtL' ? 3 : t === 'yacht' ? 2 : 1, k = L / 14;
    let y = fb, zf = -L * 0.2, zk = L * 0.24;
    for (let i = 0; i < lvls; i++) { y = cabin(zf, zk, B * (0.76 - i * 0.12), y, 0.55 * Math.min(1.4, k), 0.72 * Math.min(1.4, k), { tf: 1.5 * Math.min(1.3, k), roof: 1.08, post: [0.33, 0.66] }); zf += L * 0.075; zk -= L * 0.02; }
    screen(-zf - L * 0.03, B * 0.24, y, 0.35, 0.8, 0.8); sb.box(0, y, zf + L * 0.1, B * 0.4, 0.4, 0.6, seat, { ao: 0.7 });
    for (const sd of [1, -1]) sb.beam([sd * B * 0.28, y - 0.1, zk - L * 0.02], [sd * B * 0.24, y + 1.1, zk - L * 0.05], 0.16, white); sb.box(0, y + 1.05, zk - L * 0.05, B * 0.52, 0.14, 0.45, white, { bot: true });
    sb.cyl(0, y + 1.32, zk - L * 0.05, 0.3, 0.22, 'y', '#ffffff', 8, 0.24); sb.beam([0, y + 1.3, zk - L * 0.05], [0, y + 2.3, zk - L * 0.04], 0.04, chrome);
    sb.box(0, fb + S.sheer * 0.2 + 0.05, -L * 0.29, B * 0.42, 0.14, L * 0.11, seat, { tx: 0.08, tz: 0.12 });
    sb.box(0, 0.25, L / 2 + 0.35, B * 0.74, 0.12, 0.9, teak, { bot: true }); bench(-x0 - 0.3, B * 0.6); bowRail(-0.05, 0.75, 6);
  }
  const G = sb.build();
  return { merged: atlas ? G.merged : null, body: G.body, glass: G.glass, L, B, fb };
}
// גרסה פשוטה של סירה למרינה מרחוק: מנסרת גוף מקו הסיפון (~10 נקודות), פס, תא או שמשה כהה — עשרות משולשים
function farBoat(t, liv) {
  const T = BOAT_T[t], lv = T.lv[liv % T.lv.length], L = T.real[0], B = T.real[1];
  const g = createGB();
  const o = boatOutline(t, L, B).P;
  const step = Math.max(1, Math.floor(o.length / 8));
  const poly = []; for (let i = 0; i < o.length; i += step) poly.push([o[i][1], -o[i][0]]);
  g.prism(poly, -0.2, T.fb, lift(lv.hull), t === 'sail' || t.startsWith('yacht') || t === 'cruiser' ? lv.deck : '#f4f4ef');
  if (t === 'sail') { g.box(0, T.fb + T.real[2] / 2, -L * 0.1, 0.13, T.real[2], 0.13, '#eef0ee', { noBottom: true }); g.box(0, T.fb + 0.9, L * 0.12, 0.3, 0.3, L * 0.4, '#2f5f96', { noBottom: true }); } else if (T.real[0] > 7) { g.box(0, T.fb + 0.4, L * 0.02, B * 0.72, 0.8, L * 0.42, '#f7f8f6', { noBottom: true }); g.box(0, T.fb + 1.1, L * 0.03, B * 0.68, 0.6, L * 0.38, '#31424f', { noBottom: true, taperZ: 0.15, top: '#f7f8f6' }); } else { g.box(0, T.fb + 0.02, L * 0.17, B * 0.66, 0.06, L * 0.5, lv.deck, { noBottom: true }); g.box(0, T.fb + 0.3, -L * 0.08, B * 0.7, 0.5, 0.3, '#31424f', { noBottom: true }); }
  return g.build();
}

// ---------- המרינה: סירות קשורות לרציפים ומצופים — רשת אחת לגוף ואחת לחלונות/אורות ----------
// כל קודקוד נושא bob = (מרכז הסירה x, z, פאזה, משרעת): השיידר (marinaMat) מנדנד כל סירה סביב המרכז שלה —
// עלייה וירידה על הגל, גלגול ונטייה קלים. כך עשרות סירות מתנדנדות בשתי קריאות ציור, בלי עדכון קודקודים במעבד.
// הסוגים לפי המעגן של המשחק הקודם (074g_boatshop — אופנועי ים, סירות עד 8 מ', עד 12 מ', יאכטות): BOAT_T.
const MOOR = [['motor', 5], ['console', 4], ['sport', 3], ['speed', 2], ['rent', 2], ['cruiser', 2], ['sail', 4], ['jetski', 2], ['yacht', 1]];
function mergeBob(items) {
  let n = 0;
  for (const it of items) n += it.g.attributes.position.count;
  const P = new Float32Array(n * 3), Nn = new Float32Array(n * 3), C = new Float32Array(n * 3), Bb = new Float32Array(n * 4);
  const v = new THREE.Vector3(), nm = new THREE.Matrix3();
  let o = 0;
  for (const it of items) {
    const g = it.g, p = g.attributes.position, nr = g.attributes.normal, c = g.attributes.color;
    it.from = o; // r6-moored: הקודקודים של הסירה הזאת ברשת המאוחדת — [from, from + count)
    nm.getNormalMatrix(it.m);
    for (let i = 0; i < p.count; i++, o++) {
      v.fromBufferAttribute(p, i).applyMatrix4(it.m); P[o * 3] = v.x; P[o * 3 + 1] = v.y; P[o * 3 + 2] = v.z;
      v.fromBufferAttribute(nr, i).applyMatrix3(nm).normalize(); Nn[o * 3] = v.x; Nn[o * 3 + 1] = v.y; Nn[o * 3 + 2] = v.z;
      if (it.col || !c) { C[o * 3] = it.col.r; C[o * 3 + 1] = it.col.g; C[o * 3 + 2] = it.col.b; } else { C[o * 3] = c.getX(i); C[o * 3 + 1] = c.getY(i); C[o * 3 + 2] = c.getZ(i); }
      Bb[o * 4] = it.bob[0]; Bb[o * 4 + 1] = it.bob[1]; Bb[o * 4 + 2] = it.bob[2]; Bb[o * 4 + 3] = it.bob[3];
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(P, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(Nn, 3));
  g.setAttribute('color', new THREE.BufferAttribute(C, 3));
  g.setAttribute('bob', new THREE.BufferAttribute(Bb, 4));
  g.computeBoundingSphere();
  return g;
}
// piers: [{ a:[x,z], b:[x,z], side normals }] — הרציפים של המרינה (world.areas pier_*); buoys: [[x, z, 'red'|'green'|'yellow']]
// afloat(x, z, כיוון, L, B) — יש שם מים לסירה (r6-moored): המזחים ממשיכים אל החוף, וסירות היו קשורות על החול
// lanes: [[x, z]] — עמדות דיג על המזח, הפנים צפונה: מולן לא קושרים סירה
export function buildMarinaQ(piers, buoys, rng, atlas, afloat = () => true, lanes = []) {
  const cache = new Map();
  const typeGeo = (t, liv) => { const k = t + liv; if (!cache.has(k)) cache.set(k, buildShipQ(t, '', null, liv)); return cache.get(k); };
  const bodyI = [], glassI = [], farI = [];
  const farCache = new Map();
  const farGeo = (t, liv) => { const k = t + liv; if (!farCache.has(k)) farCache.set(k, farBoat(t, liv)); return farCache.get(k); };
  const total = MOOR.reduce((s, m) => s + m[1], 0);
  const pick = (maxL) => {
    for (let k = 0; k < 8; k++) { let r = rng() * total; for (const [t, w] of MOOR) { r -= w; if (r <= 0) { if (BOAT_T[t].real[0] <= maxL) return t; break; } } }
    return 'motor';
  };
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), one = new THREE.Vector3(1, 1, 1);
  const moored = []; // [cx, cz, nx, nz, חצי אורך, חצי רוחב] — מי שמטיל חכה מהרציף לא מטיל לתוך סירה
  const slots = []; // r6-moored: כל סירה — סוג, צבעים, מקום וכיוון, ושלושת החלקים שלה ברשתות (transit.js רושם ב-shared/moorings.js)
  let boats = 0, s2 = 5519;
  const rng2 = () => { s2 = (s2 * 16807) % 2147483647; return s2 / 2147483647; }; // נפרד: סדר הסירות לא משתנה
  for (const p of piers) {
    const dx = p.b[0] - p.a[0], dz = p.b[1] - p.a[1], len = Math.hypot(dx, dz), ux = dx / len, uz = dz / len;
    for (const sd of [1, -1]) {
      const nx = -uz * sd, nz = ux * sd; // מהרציף אל המים
      const maxL = sd === p.short ? 8 : sd === p.wide ? 21 : 15;
      let s = 4;
      while (s < len - 3) {
        const t = pick(maxL), T = BOAT_T[t];
        const L = T.real[0], B = T.real[1];
        if (s + B > len - 2) break;
        if (rng() < 0.3) { s += B + 2.5; continue; } // מקום פנוי
        const liv = Math.floor(rng() * T.lv.length);
        if (!afloat(p.a[0] + ux * (s + B / 2) + nx * (p.hw + 0.8 + L / 2), p.a[1] + uz * (s + B / 2) + nz * (p.hw + 0.8 + L / 2), nx, nz, L, B)) { s += B + 2.2; continue; }
        const cx = p.a[0] + ux * (s + B / 2) + nx * (p.hw + 0.8 + L / 2), cz = p.a[1] + uz * (s + B / 2) + nz * (p.hw + 0.8 + L / 2);
        if (lanes.some(([x, z]) => Math.abs(x - cx) < Math.abs(nz) * B / 2 + Math.abs(nx) * L / 2 + 1.4 && cz < z && cz > z - 14)) { rng(); rng2(); s += B + 2.2; continue; } // שאר הסירות נשארות כמו שהיו
        const geo = typeGeo(t, liv);
        // החרטום אל הרציף: החרטום של המודל ל-‎−Z → מסובבים כך ש-‎−Z יפנה ל-‎(−n)
        const ang = Math.atan2(nx, nz);
        q.setFromAxisAngle(up, ang); m.compose(new THREE.Vector3(cx, 0.05, cz), q, one);
        const bob = [cx, cz, rng() * 6.28, Math.max(0.25, 1.4 - L * 0.06)];
        bodyI.push({ g: geo.body, m: m.clone(), bob });
        farI.push({ g: farGeo(t, liv), m: m.clone(), bob });
        glassI.push({ g: geo.glass, m: m.clone(), bob, col: rng2() < 0.45 ? null : GLASS_DARK }); // רק בחלק מהסירות מישהו על הסיפון
        boats++; moored.push([cx, cz, nx, nz, L / 2, B / 2, true]); // האחרון — הסירה כאן (false: שטים בה)
        slots.push({ t, liv: T.lv[liv], x: cx, z: cz, h: Math.atan2(-nx, nz), L, B, bodyI: bodyI[bodyI.length - 1], glassI: glassI[glassI.length - 1], farI: farI[farI.length - 1] });
        s += B + 2.2;
      }
    }
  }
  // מצופים: גוף בצבע, כובע, ואור בראש (מהבהב בלילה — השיידר)
  for (const [x, z, c] of buoys) {
    const g = createGB(), w = createGB();
    const colr = c === 'red' ? '#d0302a' : c === 'green' ? '#1f9a50' : '#f2c230';
    g.cyl(0, 0.2, 0, 0.9, 1.6, 'y', colr, 10, 0.8);
    g.cyl(0, 1.6, 0, 0.35, 1.6, 'y', colr, 6, 0.18);
    g.box(0, 2.5, 0, 0.6, 0.12, 0.6, '#2a2f35');
    w.box(0, 2.75, 0, 0.32, 0.32, 0.32, '#ffffff');
    m.makeTranslation(x, 0.05, z);
    const bob = [x, z, rng() * 6.28, 1.6];
    const bg = g.build();
    bodyI.push({ g: bg, m: m.clone(), bob });
    farI.push({ g: bg, m: m.clone(), bob });
    glassI.push({ g: w.build(), m: m.clone(), bob: [x, z, bob[2], -1.6], col: new THREE.Color(c === 'red' ? '#ff3020' : c === 'green' ? '#30ff70' : '#ffd040') }); // משרעת שלילית = מהבהב
  }
  let cx = 0, cz = 0; for (const it of bodyI) { cx += it.bob[0]; cz += it.bob[1]; } cx /= Math.max(1, bodyI.length); cz /= Math.max(1, bodyI.length);
  return { body: mergeBob(bodyI), glass: mergeBob(glassI), far: mergeBob(farI), boats, buoys: buoys.length, cx, cz, moored, slots };
}
// החומר המנדנד: stdMat עם bob בשיידר הקודקודים. glow — לחלונות ולאורות: הפליטה בצבע הקודקוד, ואורות המצופים מהבהבים
export function marinaMat(uTime, glow) {
  const m = glow
    ? new THREE.MeshStandardMaterial({ vertexColors: true, color: 0x6b9fd6, emissive: 0xffffff, emissiveIntensity: 0.05, roughness: 0.25, metalness: 0.3 })
    : new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.1 });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = uTime;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 bob;\nuniform float uTime;\nvarying float vBlink;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        float amp = abs(bob.w), ph = bob.z;
        vec2 rel = transformed.xz - bob.xy;
        float heave = sin(uTime * 1.1 + ph) * 0.12 * amp;
        float roll = sin(uTime * 0.83 + ph * 1.7) * 0.035 * amp, pitch = sin(uTime * 0.67 + ph * 2.3) * 0.02 * amp;
        transformed.y += heave + rel.x * roll + rel.y * pitch;
        vBlink = bob.w < 0.0 ? step(0.72, fract(uTime * 0.5 + ph)) : 1.0;`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vBlink;');
    // r3-perf3: אותו שיידר לשני החומרים (תוכנית אחת במקום שתיים): בגוף הפליטה שחורה (ברירת המחדל), כך שהכפל לא משנה כלום
    sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n  totalEmissiveRadiance *= vColor.rgb * vBlink;');
  };
  m.customProgramCacheKey = () => 'marina';
  return m;
}
