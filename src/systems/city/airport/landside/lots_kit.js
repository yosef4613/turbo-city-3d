// כלי הבנייה של חניוני צד העיר (r10-landside): קופסאות, קווים, גדרות, שלטים ועמודים שהולכים לפי הקרקע. הכול בגאומטריה של אריחי העיר
// ובאטלס השלטים של העיר (env.signBoard): אפס קריאות ציור. אותה שיטה של depots/exterior.js.
import * as THREE from 'three';
import { col } from '../../geo.js';
import { K } from '../../materials.js';
import { FONT } from '../../brands.js';
import { LAMP_LED } from '../../lamps.js';
import { CURB_H } from '../../roads.js';

export const M = { PL: [K.PLAIN, 0, 3, 0], MARK: [K.MARK, 0, 3, 0], CONC: [K.CONCRETE, 0, 3, 0], METAL: [K.METAL, 1, 3, 0], LAMP: [K.LAMP, 0, 3, 0], PAV: [K.PAVERS, 0, 3, 0], GLOW: [K.GLOW, 0, 3, 0], GRASS: [K.GRASS, 0, 3, 0], ASPH: [K.ASPHALT, 0, 3, 0], GLASS: [K.GLASS, 7613, 3.4, 1], IN: [K.INDOOR, 0, 3, 0] };
export const C = { white: '#eef0ee', off: '#d5d9d9', yellow: '#f0b818', steel: '#8c9298', dark: '#2c3136', ink: '#15202a', conc: '#b4afa5', curb: '#d2ccbf', pav: '#c9c0ae', cool: '#f4f8ff', warm: '#ffe9c4', green: '#4d6b3c', green2: '#64804a', lawn: '#6d8a50', soil: '#6a5138', pv: '#14284a', pv2: '#1c3763', glass: '#8fb9c6', wood: '#a9774a', blue: '#1f6fb0', red: '#c8312b', asph: '#5f6163' };
const cache = new Map(), c3 = (c) => { if (typeof c !== 'string') return c; let v = cache.get(c); if (!v) cache.set(c, v = col(c)); return v; };

/** Z — של הצד של העיר; env0 — ה-env של העיר עצמו (רשימות האורות נשמרות עליו) */
export function createKit(Z, env0) {
  // הגובה נשאל אלפי פעמים על אותן שורות: נשמר לכל 6 מ' לאורך x ו-25 ס"מ לאורך z (הקרקע כאן משתנה רק לאורך z)
  const mem = new Map(), H = (x, z) => { const k = Math.round(x / 6) * 65536 + Math.round(z * 4); let y = mem.get(k); if (y === undefined) mem.set(k, y = env0.H(Math.round(x / 6) * 6, Math.round(z * 4) / 4)); return y; };
  const env = Z.env, board = env0.signBoard, Y = (x, z) => H(x, z) + 0.08;
  const geo = (x, z, l = 'walls') => env.geo(x, z, l);
  const box = (x, z, y, w, d, h, c, par = M.PL, o) => geo(x, z).box(x, y, z, w, d, h, 0, c3(c), par, o && o.topCol ? { ...o, topCol: c3(o.topCol) } : o);
  // נמוך ודק (גדרות חיות, איים, שיחים, גדר רשת): שכבה שלא מטילה צל — חצי מהמשולשים
  const low = (x, z, y, w, d, h, c, par = M.PL, o) => geo(x, z, 'marks').box(x, y, z, w, d, h, 0, c3(c), par, o && o.topCol ? { ...o, topCol: c3(o.topCol) } : o);
  const rbox = (x, z, y, w, d, h, ang, c, par = M.PL, o) => geo(x, z).box(x, y, z, w, d, h, ang, c3(c), par, o);
  const cyl = (x, z, y, r0, r1, h, c, n = 8, par = M.PL, o) => geo(x, z).cyl(x, y, z, r0, r1, h, n, c3(c), par, o);
  const rod = (a, b, t, c, par = M.PL) => geo((a[0] + b[0]) / 2, (a[2] + b[2]) / 2).beam(a[0], a[1], a[2], b[0], b[1], b[2], t, c3(c), par);
  // מלבן מונח על הקרקע, k מעל האספלט; נחתך כל cut מ' כדי ללכת לפי השיפוע
  const rect = (x0, z0, x1, z1, c, k = 0.025, par = M.MARK, layer = 'marks', cut = 8) => {
    const nx = Math.max(1, Math.round((x1 - x0) / 24)), nz = Math.max(1, Math.round((z1 - z0) / cut));
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { const a = x0 + ((x1 - x0) * i) / nx, b = x0 + ((x1 - x0) * (i + 1)) / nx, e = z0 + ((z1 - z0) * j) / nz, f = z0 + ((z1 - z0) * (j + 1)) / nz; geo((a + b) / 2, (e + f) / 2, layer).quadAuto([a, Y(a, e) + k, e], [a, Y(a, f) + k, f], [b, Y(b, f) + k, f], [b, Y(b, e) + k, e], c3(c), par); }
  };
  const lineX = (x0, x1, z, w, c = C.white, k) => rect(x0, z - w / 2, x1, z + w / 2, c, k), lineZ = (x, z0, z1, w, c = C.white, k) => rect(x - w / 2, z0, x + w / 2, z1, c, k);
  // חץ על האספלט: u — כיוון הנסיעה [dx, dz]
  const arrow = (x, z, dx, dz, c = C.white) => { const k = 0.028, P = (u, v) => { const px = x + dx * u - dz * v, pz = z + dz * u + dx * v; return [px, Y(px, pz) + k, pz]; }, g = geo(x, z, 'marks'); g.quadAuto(P(-1.5, -0.1), P(-1.5, 0.1), P(0.5, 0.1), P(0.5, -0.1), c3(c), M.MARK); g.triAuto(P(0.4, -0.5), P(0.4, 0.5), P(1.6, 0), c3(c), M.MARK); };
  const zebra = (x0, z0, x1, z1, alongX) => { const L = alongX ? x1 - x0 : z1 - z0, n = Math.max(2, Math.round(L / 1)); for (let i = 0; i < n; i += 1) { const a = (L * (i + 0.2)) / n, b = (L * (i + 0.72)) / n; if (alongX) rect(x0 + a, z0, x0 + b, z1, C.white, 0.027); else rect(x0, z0 + a, x1, z0 + b, C.white, 0.027); } };
  const solid = (x0, z0, x1, z1, h, id) => { const y = Math.min(H(x0, z0), H(x1, z1)); Z.colliders.push({ minX: x0, maxX: x1, minZ: z0, maxZ: z1, h: h + 0.3, id: 'll-' + id, y0: y - 0.3, y1: y + h }); };
  const spot = (x, z, r, h, c = 0xf2f6ff, k = 0.85) => { if (env0.spots) env0.spots.push([x, z, r, c, k, LAMP_LED, h]); };
  const flood = (x, z, r = 24, h = 9) => { (env0.flood || (env0.flood = [])).push({ x, z, y: H(x, z) + h, h, sel: LAMP_LED, r, noHalo: true }); };
  // עמוד תאורה: בסיס בטון, תורן לבן דק וארבע זרועות עם פנס שטוח
  const mast = (x, z, h = 12) => {
    const y = H(x, z); cyl(x, z, y - 0.2, 0.36, 0.34, 0.85, C.conc, 10, M.CONC); cyl(x, z, y + 0.6, 0.15, 0.085, h - 0.6, C.off, 8, M.PL, { noTop: true });
    for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { rod([x, y + h - 0.35, z], [x + a * 1.1, y + h, z + b * 1.1], 0.07, C.off); box(x + a * 1.35, z + b * 1.35, y + h - 0.03, a ? 0.95 : 0.36, b ? 0.95 : 0.36, 0.09, C.cool, M.LAMP, { bottom: true, topCol: C.dark, topPar: M.PL }); }
    solid(x - 0.36, z - 0.36, x + 0.36, z + 0.36, 3, 'mast'); spot(x, z, 30, h); Z.halos.push([x, y + h - 0.1, z, 0xeaf2ff, 2.2]);
  };
  // שיח עגול: שתי מדרגות, עם הטיה קטנה, שלא ייראו כולם אותו דבר
  const bush = (x, z, y, r, i = 0) => { const g = geo(x, z, 'marks'), a = c3(i % 3 ? C.green : C.green2), b = c3(i % 3 ? C.green2 : C.lawn), h = r * 1.25; g.cyl(x, y, z, r * 0.85, r, h * 0.42, 6, a, M.PL, { noTop: true }); g.cyl(x, y + h * 0.42, z, r, r * 0.3, h * 0.5, 6, b, M.PL, { noTop: true }); g.cyl(x, y + h * 0.91, z, r * 0.3, 0.02, h * 0.06, 4, b, M.PL, { noTop: true }); };
  // עוצר גלגלים: גג קטן משופע לשני הצדדים (4 משולשים — יש יותר מאלף)
  const stop = (x, z, w, c) => { const y = Y(x, z), g = geo(x, z), a = x - w / 2, b = x + w / 2; g.quadAuto([a, y, z + 0.13], [b, y, z + 0.13], [b, y + 0.13, z], [a, y + 0.13, z], c3(c), M.CONC); g.quadAuto([b, y, z - 0.13], [a, y, z - 0.13], [a, y + 0.13, z], [b, y + 0.13, z], c3(c), M.CONC); };
  // גדר חיה בתוך אדנית נמוכה; הולכת לאורך x או z
  const hedge = (x0, z0, x1, z1, h = 0.75, step = 8) => {
    const al = x1 - x0 > z1 - z0; if (al) step = 16; const L = al ? x1 - x0 : z1 - z0, n = Math.max(1, Math.round(L / step));
    for (let i = 0; i < n; i++) { const t = (i + 0.5) / n, x = al ? x0 + L * t : (x0 + x1) / 2, z = al ? (z0 + z1) / 2 : z0 + L * t, y = H(x, z), w = al ? L / n : x1 - x0, d = al ? z1 - z0 : L / n; low(x, z, y - 0.3, w, d, 0.52, C.curb, M.CONC, { topCol: C.soil, topPar: M.PL }); const hh = h * (0.92 + ((i * 7) % 5) * 0.04), ww = al ? w - 0.1 : w * 0.7, dd = al ? d * 0.7 : d - 0.1; low(x, z, y + 0.2, ww, dd, hh, C.green, M.PL, { topCol: i % 2 ? C.lawn : C.green2 }); }
    solid(x0, z0, x1, z1, 0.9, 'hedge');
  };
  // גדר רשת דקה
  const fence = (ax, az, bx, bz, h = 1.9, tone = C.steel) => {
    const L = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(L / 6.5)), al = Math.abs(bx - ax) > Math.abs(bz - az);
    for (let k = 0; k < n; k++) { const x = ax + ((bx - ax) * k) / n, z = az + ((bz - az) * k) / n, X = ax + ((bx - ax) * (k + 1)) / n, Q = az + ((bz - az) * (k + 1)) / n, y = H(x, z), y2 = H(X, Q); low(x, z, y - 0.2, 0.08, 0.08, h + 0.25, tone, M.PL, { noTop: true }); for (const q of [h * 0.5, h]) geo((x + X) / 2, (z + Q) / 2, 'marks').beam(x, y + q, z, X, y2 + q, Q, q === h ? 0.06 : 0.035, c3(tone), M.PL); if (k === n - 1) low(X, Q, y2 - 0.2, 0.08, 0.08, h + 0.25, tone, M.PL, { noTop: true }); }
    const e = 0.1; solid(Math.min(ax, bx) - (al ? 0 : e), Math.min(az, bz) - (al ? e : 0), Math.max(ax, bx) + (al ? 0 : e), Math.max(az, bz) + (al ? e : 0), h, 'fence');
  };
  // ---------- שלטים ----------
  const txt = (g, s, x, y, size, c, w = 900, max = 1e9, align = 'center') => { g.direction = 'rtl'; g.textAlign = align; g.textBaseline = 'middle'; g.fillStyle = c; let q = size; do { g.font = `${w} ${q}px ${FONT}`; q -= 2; } while (q > 10 && g.measureText(s).width > max); g.fillText(s, x, y); };
  const cell = (w, h, draw, max) => (board ? board.cell(w, h, draw, max) : null);
  const sign = (cl, w, h, x, y, z, nx, nz, em = [0.14, 0.95]) => { if (board && cl != null) board.add(cl, new THREE.PlaneGeometry(w, h), x + nx * 0.015, y, z + nz * 0.015, Math.atan2(nx, nz), em); };
  // ציור ששוכב על האספלט, נקרא למי שנוסע בכיוון (dx, dz)
  const floor = (cl, w, h, x, z, dx, dz, em = [0.06, 0.3]) => { if (!board || cl == null) return; const g = new THREE.PlaneGeometry(w, h); g.rotateX(-Math.PI / 2); g.rotateY(Math.atan2(-dx, -dz)); const p = g.attributes.position, y = Y(x, z); for (let i = 0; i < p.count; i++) p.setY(i, Y(x + p.getX(i), z + p.getZ(i)) - y); board.add(cl, g, x, y + 0.04, z, 0, em); };
  const letters = new Map(), letter = (t, bg, fg = '#ffffff', px = 192) => { const k = t + bg + fg; if (!letters.has(k)) letters.set(k, cell(px, px, (g, W, Q) => { g.fillStyle = bg; g.fillRect(0, 0, W, Q); g.strokeStyle = fg; g.lineWidth = W * 0.035; g.strokeRect(W * 0.05, Q * 0.05, W * 0.9, Q * 0.9); txt(g, t, W / 2, Q / 2 + Q * 0.04, Q * 0.72, fg, 900, W * 0.8); }, px)); return letters.get(k); };
  /** הכניסה לרכב חוצה את המדרכה: אספלט מונמך בין הכביש למגרש, ושני פסים צהובים בצדדים. הנסיעה לאורך z */
  const cross = (x0, x1, z0, z1) => { const k = CURB_H + 0.045; rect(x0, z0, x1, z1, C.asph, k, M.ASPH, 'marks', 2); for (const x of [x0 + 0.16, x1 - 0.16]) rect(x - 0.1, z0, x + 0.1, z1, C.yellow, k + 0.012, M.MARK, 'marks', 2); };
  return { low, bush, stop, Z, env, env0, H, Y, board, box, rbox, cyl, rod, rect, lineX, lineZ, arrow, zebra, solid, spot, flood, mast, hedge, fence, txt, cell, sign, floor, letter, cross, geo, c3 };
}
