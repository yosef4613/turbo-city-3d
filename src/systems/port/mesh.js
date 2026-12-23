// נמל — הדגמים (מכונה 82, r5-port). החוזה: docs/v2/r5-port.md.
// כל פונקציה מחזירה BufferGeometry לא מאונדקסת עם position / normal / color בלבד (צבעי קודקודים, כולל הצללה אפויה), לשכבה
// המשותפת (BatchedMesh אחד). ראשית על הקרקע, חזית ‎-Z, ‏+X ימינה, מטרים.
// geometry.userData.lamps (רשות) — גאומטריה קטנה של הפנסים בלבד, 4 מ"מ לפני הפנס המצויר, למי שרוצה לצייר אותם מוארים בלילה.
// מידות שהציור צריך: RTG_DIM, SPREADER_TOP, TRAILER_DECK, CONT_DECK, STACKER_PIVOT.
import * as THREE from 'three';
import { CARGO_BRANDS } from '../traffic/ships_atlas.js';

export const CONT_W = 2.44, CONT_H = 2.59, LEN40 = 12.19, LEN20 = 6.06;
/** מנוף החצר: h (הפרמטר של rtgFrame) = ראש המסילה של העגלה — מניחים את rtgTrolley ב-y=h. הקורות תופסות h-girder..h */
export const RTG_DIM = { girder: 1.45, wheelbase: 8.4 };
/** גובה נקודות הכבלים מעל ראש המכולה (הקצה התחתון של cable) */
export const SPREADER_TOP = 0.92;
/** נגרר הרציף: ראש המשטח, ומרכז המכולה לאורך (40 רגל, ושני מקומות של 20) ביחס לפין */
export const TRAILER_DECK = { y: 1.25, z: 5.55, z20: [2.48, 8.62] };
/** משאית המכולות לכביש (conttruck ב-vehicles): ראש המשטח ומרכז המכולה ביחס למרכז הרכב (חזית ‎-Z) */
export const CONT_DECK = { y: 1.16, z: 1.02 };
/** ציר הזרוע של מלגזת המכולות (stackerBoom) ביחס לגוף */
export const STACKER_PIVOT = { x: 0, y: 3.0, z: 2.6 };

const C = {
  white: '#e9ecec', off: '#c9cfd2', grey: '#8d969d', steel: '#6c757c', dark: '#30363c', black: '#17191c', tyre: '#1b1d20', rim: '#b9bfc4', rimY: '#e0b02a',
  glass: '#15212b', glassT: '#3d5666', yellow: '#efb310', yellowD: '#c98f0c', blue: '#1f5fa8', red: '#c3271f', orange: '#e2661a', lamp: '#fff3cf', tail: '#b3141a', amber: '#ff9d14', deck: '#5d656b',
};
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

// ---------- הבונה: משולשים שטוחים עם צבע והצללה לכל קודקוד ----------
function mk() {
  const P = [], N = [], K = [], LP = [], LN = [], LK = [];
  const cache = new Map();
  const colOf = (c) => { if (typeof c !== 'string') return c; let v = cache.get(c); if (!v) cache.set(c, (v = new THREE.Color(c))); return v; };
  // הצללת קרקע: מתחת ל-0.9 מ' מחשיך עד 0.62, ומה שפונה למטה — חשוך
  const env = (y, ny) => (ny < -0.5 ? 0.5 : 1) * (0.62 + 0.38 * clamp(y / 0.9, 0, 1));
  function tri(a, b, c, color, sm, nn) {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], wx = c[0] - a[0], wy = c[1] - a[1], wz = c[2] - a[2];
    let nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx;
    const l = Math.hypot(nx, ny, nz); if (l < 1e-8) return;
    nx /= l; ny /= l; nz /= l;
    const col = colOf(color);
    [a, b, c].forEach((p, i) => {
      const k = (sm ? sm[i] : 1) * (o.flat ? 1 : env(p[1], ny)), n = nn && nn[i];
      P.push(p[0], p[1], p[2]); K.push(Math.min(1, col.r * k), Math.min(1, col.g * k), Math.min(1, col.b * k));
      if (n) { const q = Math.hypot(n[0], n[1], n[2]); N.push(n[0] / q, n[1] / q, n[2] / q); } else N.push(nx, ny, nz);
    });
  }
  // a b c d — נגד כיוון השעון במבט מבחוץ
  function quad(a, b, c, d, color, sm, nn) {
    tri(a, b, c, color, sm && [sm[0], sm[1], sm[2]], nn && [nn[0], nn[1], nn[2]]);
    tri(a, c, d, color, sm && [sm[0], sm[2], sm[3]], nn && [nn[0], nn[2], nn[3]]);
  }
  const o = {
    flat: false, tri, quad,
    /** קופסה: גבולות. opt.skip — פאות לדילוג (t b l r f k), opt.tx/tzf/tzk — כיווץ הראש לצדדים / קדימה / אחורה */
    box(x0, x1, y0, y1, z0, z1, color, opt = {}) {
      const tx = opt.tx || 0, f = opt.tzf || 0, k = opt.tzk || 0, lo = opt.ao ?? 0.82, s = opt.skip || '', side = [lo, lo, 1, 1];
      const p = [[x0, y0, z0], [x0, y0, z1], [x1, y0, z1], [x1, y0, z0], [x0 + tx, y1, z0 + f], [x0 + tx, y1, z1 - k], [x1 - tx, y1, z1 - k], [x1 - tx, y1, z0 + f]];
      if (!s.includes('t')) quad(p[4], p[5], p[6], p[7], color);
      if (!s.includes('b')) quad(p[3], p[2], p[1], p[0], color);
      if (!s.includes('l')) quad(p[0], p[1], p[5], p[4], color, side);
      if (!s.includes('r')) quad(p[2], p[3], p[7], p[6], color, side);
      if (!s.includes('k')) quad(p[1], p[2], p[6], p[5], color, side);
      if (!s.includes('f')) quad(p[3], p[0], p[4], p[7], color, side);
      return o;
    },
    /** קורה בין שתי נקודות (בלי קצוות): רוחב w (אופקי) וגובה h בחתך */
    beam(a, b, w, h, color, ao = 0.84) {
      const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize();
      const up = Math.abs(d.y) > 0.95 ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(0, 1, 0);
      const r = new THREE.Vector3().crossVectors(d, up).normalize(), u = new THREE.Vector3().crossVectors(r, d);
      const q = (c, sr, su) => [c[0] + (r.x * sr * w + u.x * su * h) / 2, c[1] + (r.y * sr * w + u.y * su * h) / 2, c[2] + (r.z * sr * w + u.z * su * h) / 2];
      const S = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
      for (let i = 0; i < 4; i++) { const p = S[i], s = S[(i + 1) % 4]; quad(q(a, ...p), q(a, ...s), q(b, ...s), q(b, ...p), color, i === 0 ? [ao, ao, ao, ao] : null); }
      return o;
    },
    /** פרופיל צד קמור [[z,y],…] שנמתח על X. edges — צבע לכל צלע (או null לדילוג) */
    prof(pts, x0, x1, color, edges = {}) {
      let ar = 0; for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; ar += a[0] * b[1] - b[0] * a[1]; }
      const n = pts.length, ymin = Math.min(...pts.map((p) => p[1])), ymax = Math.max(...pts.map((p) => p[1]));
      const sh = (p) => 0.8 + 0.2 * ((p[1] - ymin) / (ymax - ymin || 1));
      for (let i = 0; i < n; i++) {
        if (edges[i] === null) continue;
        const a = pts[i], b = pts[(i + 1) % n], c = edges[i] || color, s = [sh(a), sh(b), sh(b), sh(a)];
        if (ar < 0) quad([x0, a[1], a[0]], [x0, b[1], b[0]], [x1, b[1], b[0]], [x1, a[1], a[0]], c, s);
        else quad([x1, a[1], a[0]], [x1, b[1], b[0]], [x0, b[1], b[0]], [x0, a[1], a[0]], c, s);
      }
      // הצדדים: מניפה; הכיוון נבדק מול הנורמל הרצוי
      for (const x of [x0, x1]) for (let i = 1; i + 1 < n; i++) {
        const T = [pts[0], pts[i], pts[i + 1]], flip = (x === x1) === (ar > 0);
        const W = flip ? [T[0], T[2], T[1]] : T;
        tri(...W.map((p) => [x, p[1], p[0]]), color, W.map(sh));
      }
      return o;
    },
    /** גלגל: דריכה, דופן, חישוק שקוע וטבור. הצד החיצוני לפי הסימן של x; both — גם הצד הפנימי */
    wheel(x, y, z, r, w, seg, rim = C.rim, both = false) {
      const s = Math.sign(x) || 1, was = o.flat; o.flat = true;
      const pt = (k, q, X) => { const a = ((k + 0.5) / seg) * Math.PI * 2; return [X, y + Math.cos(a) * q, z + Math.sin(a) * q]; };
      const lit = (k) => 0.62 + 0.5 * Math.max(0, Math.cos(((k + 0.5) / seg) * Math.PI * 2));
      for (const e of both ? [s, -s] : [s]) {
        const X = x + (e * w) / 2, h = [X - e * Math.min(0.12, w * 0.3), y, z], In = x - (s * w) / 2;
        for (let k = 0; k < seg; k++) {
          const a = pt(k, r, X), b = pt(k + 1, r, X), c = pt(k + 1, r * 0.6, X), d = pt(k, r * 0.6, X);
          if (e === s) { const A = pt(k, r, In), B = pt(k + 1, r, In), L0 = lit(k), L1 = lit(k + 1); if (s > 0) quad(A, B, b, a, C.tyre, [L0 * 0.8, L1 * 0.8, L1, L0]); else quad(a, b, B, A, C.tyre, [L0, L1, L1 * 0.8, L0 * 0.8]); }
          if (!both) tri([In, y, z], ...(s > 0 ? [pt(k + 1, r, In), pt(k, r, In)] : [pt(k, r, In), pt(k + 1, r, In)]), C.dark, [0.3, 0.5, 0.5]); // הדופן הפנימית
          if (e > 0) { quad(a, b, c, d, C.tyre, [1, 1, 1.6, 1.6]); tri(h, d, c, rim, [0.4, 1, 1]); } else { quad(d, c, b, a, C.tyre, [1.6, 1.6, 1, 1]); tri(h, c, d, rim, [0.4, 1, 1]); }
        }
      }
      o.flat = was;
      return o;
    },
    /** גליל לאורך x / y / z מנקודת ההתחלה, נורמלים חלקים, עם קצה בסוף */
    cyl(x, y, z, r, len, axis, color, seg = 6) {
      const at = (u, v, t) => (axis === 'y' ? [x + v, y + t, z + u] : axis === 'x' ? [x + t, y + u, z + v] : [x + u, y + v, z + t]);
      const nr = (k) => { const a = (k / seg) * Math.PI * 2, u = Math.cos(a), v = Math.sin(a); return axis === 'y' ? [v, 0, u] : axis === 'x' ? [0, u, v] : [u, v, 0]; };
      const pt = (k, t) => { const a = (k / seg) * Math.PI * 2; return at(Math.cos(a) * r, Math.sin(a) * r, t); };
      const c0 = at(0, 0, len);
      for (let k = 0; k < seg; k++) { quad(pt(k, 0), pt(k + 1, 0), pt(k + 1, len), pt(k, len), color, null, [nr(k), nr(k + 1), nr(k + 1), nr(k)]); tri(c0, pt(k, len), pt(k + 1, len), color, [0.8, 1, 1]); }
      return o;
    },
    /** לוח שטוח (n: 'x+','x-','z+','z-','y+'): a0..a1 לאורך, y0..y1 לגובה (ב-y+ : ‏a=x, ‏y=z) */
    plate(n, at, a0, a1, y0, y1, color, sm = null) {
      if (n === 'x+') quad([at, y0, a1], [at, y0, a0], [at, y1, a0], [at, y1, a1], color, sm);
      else if (n === 'x-') quad([at, y0, a0], [at, y0, a1], [at, y1, a1], [at, y1, a0], color, sm);
      else if (n === 'z+') quad([a0, y0, at], [a1, y0, at], [a1, y1, at], [a0, y1, at], color, sm);
      else if (n === 'z-') quad([a1, y0, at], [a0, y0, at], [a0, y1, at], [a1, y1, at], color, sm);
      else quad([a0, at, y1], [a1, at, y1], [a1, at, y0], [a0, at, y0], color, sm);
      return o;
    },
    /** פנס: לוח בהיר, ועותק ב-userData.lamps */
    lamp(n, at, a0, a1, y0, y1, color) {
      const was = o.flat, i0 = P.length; o.flat = true; o.plate(n, at, a0, a1, y0, y1, color); o.flat = was;
      const e = 0.004, dx = n === 'x+' ? e : n === 'x-' ? -e : 0, dz = n === 'z+' ? e : n === 'z-' ? -e : 0, dy = n === 'y+' ? e : 0;
      for (let i = i0; i < P.length; i += 3) { LP.push(P[i] + dx, P[i + 1] + dy, P[i + 2] + dz); LN.push(N[i], N[i + 1], N[i + 2]); LK.push(K[i], K[i + 1], K[i + 2]); }
      return o;
    },
    /** פסי אזהרה אלכסוניים צהוב־שחור (z± בלבד); k — מספר הפסים */
    hazard(n, at, a0, a1, y0, y1, k = 5) {
      const st = (a1 - a0) / k, was = o.flat, A = at + (n === 'z+' ? 0.006 : -0.006), hw = st * 0.5;
      o.flat = true;
      o.plate(n, at, a0, a1, y0, y1, C.yellow);
      for (let i = 0; i < k; i++) {
        const p = a0 + i * st, V = [[p, y0], [p + hw, y0], [p + st, y1], [p + hw, y1]].map(([a, y]) => [a, y, A]);
        if (n === 'z+') quad(V[0], V[1], V[2], V[3], C.black); else quad(V[3], V[2], V[1], V[0], C.black);
      }
      o.flat = was;
      return o;
    },
    /** חלון צד: מרובע [[z,y]×4] (מלמטה־קדימה, למטה־אחורה, למעלה־אחורה, למעלה־קדימה), עם החזר שמיים למעלה */
    win(x, s, pts, color = C.glass) {
      const v = pts.map(([z, y]) => [x, y, z]), was = o.flat; o.flat = true;
      if (s > 0) quad(v[1], v[0], v[3], v[2], color, [0.8, 0.8, 2, 2]); else quad(v[0], v[1], v[2], v[3], color, [0.8, 0.8, 2, 2]);
      o.flat = was;
      return o;
    },
    /** סולם אנכי על מישור x: שני זקפים ושלבים */
    ladder(x, z0, z1, y0, y1, step, color, nx = 1) {
      const n = nx > 0 ? 'x+' : 'x-';
      for (const z of [z0, z1]) o.plate(n, x, z - 0.04, z + 0.04, y0, y1, color);
      for (let y = y0 + step * 0.5; y < y1; y += step) o.plate(n, x, z0, z1, y - 0.035, y + 0.035, color);
      return o;
    },
    build(name) {
      const g = new THREE.BufferGeometry(), f = (a) => new THREE.Float32BufferAttribute(a, 3);
      g.setAttribute('position', f(P)); g.setAttribute('normal', f(N)); g.setAttribute('color', f(K));
      g.computeBoundingSphere(); g.name = 'port-' + name;
      if (LP.length) { const l = new THREE.BufferGeometry(); l.setAttribute('position', f(LP)); l.setAttribute('normal', f(LN)); l.setAttribute('color', f(LK)); l.computeBoundingSphere(); g.userData.lamps = l; }
      return g;
    },
  };
  return o;
}

// ---------- מכולה ----------
/** מכולה בלבן: צלעות אנכיות (לכל צלע נורמל מתעגל וצל בקפל), קורות, עמודי פינה, דלתות עם מוטות נעילה מאחור (‎+Z) */
export function box(len = LEN40) {
  const b = mk(); b.flat = true;
  const W = CONT_W / 2, H = CONT_H, L = len / 2, big = len > 9;
  const w = (v) => new THREE.Color(v, v, v);
  const rail = w(0.5), post = w(0.78), panel = w(0.95), y0 = 0.17, y1 = H - 0.12, p = 0.17;
  const nr = big ? 15 : 8, step = (len - p * 2) / nr;
  for (const s of [1, -1]) {
    // q(z0,z1) — לוח על הצד, z עולה
    const q = (za, zb, ya, yb, c, sm, nn) => { const X = s * W; if (s > 0) b.quad([X, ya, zb], [X, ya, za], [X, yb, za], [X, yb, zb], c, sm && [sm[1], sm[0], sm[3], sm[2]], nn && [nn[1], nn[0], nn[3], nn[2]]); else b.quad([X, ya, za], [X, ya, zb], [X, yb, zb], [X, yb, za], c, sm, nn); };
    q(-L + p, L - p, 0, y0, rail); q(-L + p, L - p, y1, H, post, [0.8, 0.8, 1, 1]);
    for (const e of [-1, 1]) q(e < 0 ? -L : L - p, e < 0 ? -L + p : L, 0, H, post, [0.62, 0.62, 1, 1]);
    for (let i = 0; i < nr; i++) {
      const za = -L + p + i * step, n0 = [s, 0, -0.5], n1 = [s, 0, 0.5];
      q(za, za + step, y0, y1, panel, [0.42, 0.9, 1, 0.5], [n0, n1, n1, n0]);
    }
  }
  // גג: גלים לרוחב
  const nt = big ? 7 : 4, st = len / nt, nb = [0, 1, 0.22], na = [0, 1, -0.22];
  for (let i = 0; i < nt; i++) { const a = -L + i * st, e = a + st; b.quad([-W, H, e], [W, H, e], [W, H, a], [-W, H, a], w(0.86), [0.72, 0.72, 1, 1], [nb, nb, na, na]); }
  b.quad([-W, 0, -L], [W, 0, -L], [W, 0, L], [-W, 0, L], w(0.2));
  // חזית (‎-Z): עמודים ושלוש צלעות
  const fz = (xa, xb, c, sm, nn) => b.quad([xb, 0, -L], [xa, 0, -L], [xa, H, -L], [xb, H, -L], c, sm, nn);
  fz(-W, -W + p, post, [0.62, 0.62, 1, 1]); fz(W - p, W, post, [0.62, 0.62, 1, 1]);
  const fs = (CONT_W - 2 * p) / 3;
  for (let i = 0; i < 3; i++) { const xa = -W + p + i * fs; fz(xa, xa + fs, panel, [0.42, 0.75, 1, 0.55], [[0.45, 0, -1], [-0.45, 0, -1], [-0.45, 0, -1], [0.45, 0, -1]]); }
  // דלתות (‎+Z): שני אגפים, משקוף וסף, ארבעה מוטות
  const dz = (xa, xb, ya, yb, c, sm, z = L) => b.quad([xa, ya, z], [xb, ya, z], [xb, yb, z], [xa, yb, z], c, sm);
  dz(-W, W, 0, y0, rail); dz(-W, W, y1, H, post);
  dz(-W, 0, y0, y1, panel, [0.8, 0.4, 0.5, 1]); dz(0, W, y0, y1, panel, [0.4, 0.8, 1, 0.5]);
  for (const x of [-0.86, -0.3, 0.3, 0.86]) dz(x - 0.035, x + 0.035, 0.06, H - 0.05, w(1), [0.7, 0.7, 1, 1], L + 0.03);
  return b.build(big ? 'box40' : 'box20');
}

// ---------- מנוף חצר (RTG) ----------
/** מסגרת: מפתח span על X, ‏h = ראש המסילה של העגלה. הנסיעה לאורך Z. התא תלוי בין הרגליים בצד ‎-X, מחוץ למסלול המכולות */
export function rtgFrame(span = 26, h = 19) {
  const b = mk(), X = span / 2, B = RTG_DIM.wheelbase / 2, gy = h - RTG_DIM.girder, Y = C.yellow, sill = 1.75;
  for (const s of [-1, 1]) {
    const x = s * X;
    b.box(x - 0.42, x + 0.42, sill, sill + 0.85, -B - 1.0, B + 1.0, Y, { ao: 0.7 }); // קורת רצפה
    for (const e of [-1, 1]) {
      const z0 = e * B, n = e > 0 ? 'z+' : 'z-';
      // הרגל: אנכית ברובה, ובראש מתקרבת לקורה הראשית
      b.box(x - 0.4, x + 0.4, sill + 0.85, gy - 2.6, z0 - 0.42, z0 + 0.42, Y, { skip: 'tb', ao: 0.8 });
      b.beam([x, gy - 2.75, z0], [x, gy + 0.2, e * 2.95], 0.8, 0.8, Y);
      // בוגי: שני גלגלים בכל פינה, מזלג, פס אזהרה ופנס
      b.box(x - 0.3, x + 0.3, 0.85, sill, z0 - 0.75, z0 + 0.75, C.dark, { tzf: 0.3, tzk: 0.3, skip: 't' });
      for (const o of [-0.82, 0.82]) b.wheel(x + s * 0.02, 0.78, z0 + o, 0.78, 0.6, 9, C.rimY);
      b.hazard(n, e * (B + 1.01), x - 0.42, x + 0.42, sill, sill + 0.85, 3);
      b.lamp(n, e * (B + 0.44), x - 0.3, x + 0.3, sill + 1.1, sill + 1.4, C.lamp);
    }
    b.box(x - 0.36, x + 0.36, gy - 0.1, gy + 0.7, -3.3, 3.3, Y, { ao: 0.75 });
  }
  // שתי הקורות הראשיות, מסילה, שלט, פסי אזהרה בקצוות, מעקה וזרקורים
  for (const e of [-1, 1]) {
    const z = e * 2.95, n = e > 0 ? 'z+' : 'z-', at = z + e * 0.43;
    b.box(-X - 1.1, X + 1.1, gy, h - 0.08, z - 0.42, z + 0.42, Y, { ao: 0.72 });
    b.box(-X - 1.1, X + 1.1, h - 0.08, h, z - 0.1, z + 0.1, C.steel, { skip: 'b' });
    b.plate(n, at, -4.2, 4.2, gy + 0.3, h - 0.35, C.blue); b.plate(n, at + e * 0.01, -3.8, 3.8, gy + 0.62, h - 0.66, C.white);
    b.hazard(n, at, -X - 1.1, -X + 0.6, gy + 0.05, h - 0.15, 4); b.hazard(n, at, X - 0.6, X + 1.1, gy + 0.05, h - 0.15, 4);
    for (const y of [0.55, 1.05]) b.beam([-X - 1, h + y, z + e * 0.4], [X + 1, h + y, z + e * 0.4], 0.06, 0.06, C.off);
    for (let i = 0; i <= 8; i++) { const x = -X - 1 + (i / 8) * (span + 2); b.beam([x, h - 0.1, z + e * 0.4], [x, h + 1.05, z + e * 0.4], 0.06, 0.06, C.off); }
    for (const x of [-7, 0, 7]) { b.box(x - 0.35, x + 0.35, gy - 0.28, gy, z - 0.2, z + 0.2, C.dark, { skip: 't' }); b.lamp(n, z + e * 0.21, x - 0.3, x + 0.3, gy - 0.25, gy - 0.05, C.lamp); }
  }
  for (const s of [-1, 1]) b.box(s * (X + 0.9) - 0.2, s * (X + 0.9) + 0.2, gy + 0.2, h - 0.2, -2.55, 2.55, Y, { ao: 0.75 });
  // תא המפעיל: זכוכית כהה פנימה ולצדדים, גג, מתלים ומרפסת
  const cx = -X, cy = gy - 4.6, gl = [0.8, 0.8, 2, 2];
  b.box(cx - 0.75, cx + 1.45, cy, cy + 2.2, -1.05, 1.05, C.white, { ao: 0.8 });
  b.plate('x+', cx + 1.46, -0.95, 0.95, cy + 0.12, cy + 1.95, C.glass, gl);
  for (const e of [-1, 1]) b.plate(e > 0 ? 'z+' : 'z-', e * 1.06, cx - 0.1, cx + 1.38, cy + 0.5, cy + 1.95, C.glass, gl);
  b.box(cx - 0.75, cx + 1.6, cy + 2.2, cy + 2.32, -1.15, 1.15, C.off);
  for (const e of [-1, 1]) b.beam([cx, cy + 2.3, e * 0.9], [cx, gy, e * 0.9], 0.18, 0.18, C.yellowD);
  b.box(cx - 1.6, cx - 0.4, cy - 0.12, cy, -B + 0.4, B - 0.4, C.steel);
  for (const y of [0.55, 1.05]) b.beam([cx - 1.58, cy + y, -B + 0.4], [cx - 1.58, cy + y, B - 0.4], 0.06, 0.06, C.off);
  b.ladder(cx - 1.05, B - 1.3, B - 0.75, 1.1, cy, 0.62, C.off, -1);
  // ארון חשמל וגנרטור על קורת הרצפה בצד השני
  b.box(X + 0.45, X + 1.55, sill, sill + 2.3, -2.6, 0.8, C.white, { ao: 0.75 });
  for (let i = 0; i < 4; i++) b.plate('x+', X + 1.56, -2.4 + i * 0.8, -1.8 + i * 0.8, sill + 0.4, sill + 1.9, C.grey, [0.6, 0.6, 1, 1]);
  b.box(X + 0.45, X + 1.45, sill, sill + 1.7, 1.2, 3.4, C.yellowD, { ao: 0.75 });
  b.cyl(X + 0.95, sill + 1.7, 2.9, 0.12, 1.1, 'y', C.dark, 5);
  return b.build('rtg-frame');
}

/** העגלה: תחתית הגלגלים y=0 (מניחים ב-y=h). בית מכונות, תוף כבלים, רצפה */
export function rtgTrolley() {
  const b = mk(); b.flat = true;
  b.box(-1.7, 1.7, 0.22, 0.5, -3.35, 3.35, C.dark);
  for (const e of [-1, 1]) for (const x of [-1.3, 1.3]) b.box(x - 0.24, x + 0.24, 0, 0.24, e * 2.95 - 0.1, e * 2.95 + 0.1, C.steel, { skip: 't' });
  b.box(-1.35, 1.35, 0.5, 2.2, -1.9, 0.9, C.white, { ao: 0.72, skip: 'b' });
  b.box(-1.5, 1.5, 2.2, 2.32, -2.05, 1.05, C.off);
  for (const s of [-1, 1]) for (const z of [-1.5, -0.4]) b.plate(s > 0 ? 'x+' : 'x-', s * 1.36, z, z + 0.8, 0.95, 1.75, C.steel, [0.6, 0.6, 1, 1]);
  b.cyl(-1.1, 1.0, 1.95, 0.45, 2.2, 'x', C.steel, 8);
  b.hazard('z+', 3.36, -1.7, 1.7, 0.22, 0.5, 8); b.hazard('z-', -3.36, -1.7, 1.7, 0.22, 0.5, 8);
  b.lamp('z-', -1.91, -0.2, 0.2, 1.85, 2.05, C.amber);
  return b.build('rtg-trolley');
}

/** התופסן: y=0 = ראש המכולה. קורה ראשית, זרועות נמשכות, קורות קצה עם מכווני פינה, וראש גלגלות לכבלים (עד SPREADER_TOP) */
export function spreader(len = LEN40) {
  const b = mk(); b.flat = true;
  const L = len / 2, W = CONT_W / 2, Y = C.yellow, m = Math.min(2.6, L - 0.5);
  b.box(-0.62, 0.62, 0.16, 0.56, -m, m, Y, { ao: 0.7 });
  for (const s of [-1, 1]) b.box(s * 0.36 - 0.14, s * 0.36 + 0.14, 0.2, 0.46, -L + 0.2, L - 0.2, C.yellowD, { ao: 0.7, skip: 'fk' });
  for (const e of [-1, 1]) {
    const z = e * (L - 0.14);
    b.box(-W, W, 0.06, 0.42, z - 0.17, z + 0.17, Y, { ao: 0.7 });
    b.hazard(e > 0 ? 'z+' : 'z-', e * (L + 0.035), -W, W, 0.06, 0.42, 6);
    for (const s of [-1, 1]) b.box(s * (W + 0.05) - 0.05, s * (W + 0.05) + 0.05, -0.32, 0.36, z - 0.16, z + 0.16, C.dark, { skip: 't' });
  }
  b.box(-1.05, 1.05, 0.56, 0.72, -1.75, 1.75, C.dark, { ao: 0.8, skip: 'b' });
  for (const s of [-1, 1]) for (const e of [-1, 1]) b.box(s * 0.9 - 0.12, s * 0.9 + 0.12, 0.72, SPREADER_TOP, e * 1.55 - 0.18, e * 1.55 + 0.18, C.red, { skip: 'b' });
  return b.build(len > 9 ? 'spreader40' : 'spreader20');
}

/** ארבעה כבלים באורך 1 מ' כלפי מטה; scale.y = האורך. מתאים לראש הגלגלות של spreader */
export function cable() {
  const b = mk(); b.flat = true;
  for (const s of [-1, 1]) for (const e of [-1, 1]) b.beam([s * 0.9, 0, e * 1.55], [s * 0.9, -1, e * 1.55], 0.06, 0.06, C.black);
  return b.build('cable');
}

// ---------- גורר רציף ונגרר ----------
/** גורר רציף: תא יחיד משמאל, מכסה מנוע מימין, צלחת גרירה בראשית. חזית z=-4.35, סוף השלדה z=0.95 */
export function ttractor() {
  const b = mk(), x0 = -1.18, x1 = 0.12, gl = [0.8, 0.8, 2, 2];
  b.box(-0.45, 0.45, 0.5, 0.82, -4.1, 0.95, C.dark, { ao: 0.7 });
  b.box(-1.22, 1.22, 0.42, 0.86, -4.35, -4.05, C.yellow, { ao: 0.75 });
  b.hazard('z-', -4.355, -1.22, 1.22, 0.46, 0.84, 7);
  b.box(-1.22, 1.22, 0.86, 1.02, -4.2, -2.0, C.steel, { ao: 0.75 });
  // התא: שמשה גבוהה משופעת, גג כתום, חלונות מכל צד
  b.prof([[-4.12, 1.02], [-4.12, 1.72], [-3.86, 2.95], [-2.42, 2.95], [-2.3, 1.02]], x0, x1, C.white, { 1: C.glassT, 4: null });
  b.box(x0 - 0.05, x1 + 0.05, 2.95, 3.05, -3.98, -2.34, C.orange, { ao: 0.9 });
  const v = [[-3.98, 1.78], [-2.5, 1.78], [-2.55, 2.8], [-3.76, 2.8]];
  b.win(x0 - 0.012, -1, v); b.win(x1 + 0.012, 1, v);
  b.plate('z+', -2.29, x0 + 0.15, x1 - 0.15, 1.8, 2.75, C.glass, gl);
  b.plate('x-', x0 - 0.012, -3.3, -3.25, 1.08, 1.74, C.steel);
  // מכסה מנוע: יורד קדימה, סבכה
  b.prof([[-4.12, 1.02], [-4.12, 1.42], [-3.9, 1.62], [-2.3, 1.68], [-2.3, 1.02]], 0.2, 1.18, C.orange, { 4: null });
  b.plate('z-', -4.13, 0.34, 1.04, 1.1, 1.38, C.black);
  b.plate('x+', 1.19, -3.7, -2.6, 1.15, 1.5, C.dark);
  b.cyl(0.95, 1.6, -2.18, 0.09, 1.75, 'y', C.grey, 5);
  b.box(-1.1, 1.1, 0.82, 0.9, -2.0, -0.9, C.deck, { ao: 0.8 });
  b.box(-0.5, 0.5, 0.82, 0.95, -0.55, 0.6, C.black, { tzk: 0.15, tx: 0.08 }); // צלחת הגרירה
  for (const s of [-1, 1]) {
    b.box(s > 0 ? 0.55 : -1.25, s > 0 ? 1.25 : -0.55, 1.02, 1.07, -0.5, 0.85, C.dark, { skip: 'lr' });
    b.wheel(s * 0.98, 0.5, -3.1, 0.5, 0.34, 9); b.wheel(s * 0.92, 0.5, 0.18, 0.5, 0.6, 9);
    b.lamp('z-', -4.365, s - 0.16, s + 0.16, 0.9, 1.08, C.lamp); b.lamp('z+', 0.96, s * 0.6 - 0.14, s * 0.6 + 0.14, 0.62, 0.78, C.tail);
  }
  b.cyl(-0.5, 3.05, -2.7, 0.11, 0.2, 'y', C.amber, 6);
  b.lamp('z-', -2.82, -0.6, -0.4, 3.07, 3.24, C.amber);
  return b.build('ttractor');
}

/** שלדת נגרר 12.5 מ', ראש המשטח y=1.25: שתי קורות, קורות רוחב, מכווני פינה משופעים, רגלי תמיכה, שני סרנים כפולים */
export function ttrailer() {
  const b = mk(), z0 = -0.7, z1 = 11.8, T = TRAILER_DECK.y, Y = C.yellow;
  for (const s of [-1, 1]) b.box(s * 0.5 - 0.11, s * 0.5 + 0.11, 0.97, T - 0.02, z0 + 0.1, z1 - 0.1, Y, { ao: 0.6, skip: 'fk' });
  for (const z of [z0 + 0.15, 5.42, 5.68, z1 - 0.15]) b.box(-1.24, 1.24, T - 0.2, T, z - 0.13, z + 0.13, z > 5 && z < 6 ? C.dark : Y, { ao: 0.7 });
  // מכווני פינה נפתחים החוצה
  for (const s of [-1, 1]) for (const z of [z0 + 0.15, z1 - 0.15]) { const x = s * 1.25, a = z - 0.22, c = z + 0.22, v = [[x, T - 0.1, a], [x, T - 0.1, c], [x + s * 0.16, T + 0.34, c], [x + s * 0.16, T + 0.34, a]]; b.quad(v[0], v[1], v[2], v[3], C.red); b.quad(v[3], v[2], v[1], v[0], C.red); }
  for (const s of [-1, 1]) b.box(s * 0.75 - 0.07, s * 0.75 + 0.07, 0.3, 1.05, 2.2, 2.36, C.steel, { skip: 't' });
  b.box(-0.6, 0.6, 0.52, 0.98, 8.9, 11.0, C.dark, { ao: 0.6, skip: 't' });
  for (const z of [9.3, 10.6]) for (const s of [-1, 1]) b.wheel(s * 0.93, 0.5, z, 0.5, 0.58, 8, C.rim);
  b.hazard('z+', z1 - 0.01, -1.24, 1.24, T - 0.2, T - 0.01, 6);
  for (const s of [-1, 1]) b.lamp('z+', z1, s * 0.85 - 0.18, s * 0.85 + 0.18, 0.86, 1.02, C.tail);
  return b.build('ttrailer');
}

// ---------- מלגזת מכולות (reach stacker) ----------
/** הגוף: סרן קדמי כפול וגדול, משקולת אחורית, תא משמאל (הזרוע עוברת לידו), מגדלון ציר ב-STACKER_PIVOT */
export function stackerBody() {
  const b = mk(), Y = C.yellow, x0 = -1.85, x1 = -0.55;
  b.prof([[-3.9, 0.85], [-3.9, 1.35], [-2.0, 1.75], [2.2, 1.75], [2.2, 0.85]], -1.05, 1.05, Y, { 3: null });
  b.prof([[2.0, 0.75], [2.0, 2.15], [3.9, 2.15], [4.35, 1.85], [4.35, 0.95], [4.1, 0.75]], -1.5, 1.5, Y); // משקולת
  b.hazard('z+', 4.36, -1.5, 1.5, 1.0, 1.4, 7);
  // מכסה מנוע מימין, מדרכות
  b.box(0.55, 1.75, 1.75, 2.35, -0.6, 1.9, Y, { ao: 0.75, tzf: 0.25 });
  for (let i = 0; i < 3; i++) b.plate('x+', 1.76, -0.2 + i * 0.68, 0.32 + i * 0.68, 1.88, 2.22, C.dark);
  // מגדלון הציר: שתי לחיים וגליל
  for (const s of [-1, 1]) b.prof([[1.7, 2.1], [2.35, 3.35], [2.85, 3.35], [3.5, 2.1]], s * 0.62 - 0.13, s * 0.62 + 0.13, Y, { 3: null });
  b.cyl(-0.8, 3.0, 2.6, 0.2, 1.6, 'x', C.steel, 8);
  // תא הנהג (שמאל)
  b.prof([[-1.5, 1.75], [-1.62, 2.4], [-1.25, 3.55], [0.35, 3.55], [0.45, 1.75]], x0, x1, C.white, { 0: C.glassT, 1: C.glassT, 4: null });
  b.box(x0 - 0.05, x1 + 0.05, 3.55, 3.66, -1.38, 0.42, C.off, { ao: 0.9 });
  const v = [[-1.5, 2.35], [0.28, 2.35], [0.24, 3.42], [-1.18, 3.42]];
  b.win(x0 - 0.012, -1, v); b.win(x1 + 0.012, 1, v);
  b.plate('z+', 0.46, x0 + 0.12, x1 - 0.12, 2.5, 3.4, C.glass, [0.8, 0.8, 2, 2]);
  b.plate('x-', x0 - 0.013, -0.62, -0.56, 1.8, 2.35, C.steel);
  b.ladder(-1.87, 0.75, 1.25, 0.55, 1.7, 0.36, C.off, -1);
  b.beam([-1.8, 2.75, 0.55], [-1.8, 2.75, 1.9], 0.05, 0.05, C.off); b.beam([-1.8, 1.75, 1.9], [-1.8, 2.75, 1.9], 0.05, 0.05, C.off);
  b.box(-1.2, 1.2, 0.65, 1.05, -3.2, -2.5, C.dark, { skip: 'lr' });
  for (const s of [-1, 1]) {
    const a = s > 0 ? 1.08 : -2.15, c = s > 0 ? 2.15 : -1.08;
    b.box(s > 0 ? 1.05 : -1.85, s > 0 ? 1.85 : -1.05, 1.55, 1.75, -1.4, 2.0, C.dark, { ao: 0.7 });
    b.wheel(s * 1.62, 0.92, -2.85, 0.92, 1.12, 12, C.rimY); b.wheel(s * 1.42, 0.86, 3.05, 0.86, 0.62, 12, C.rimY);
    b.box(a, c, 1.92, 2.0, -3.7, -2.0, Y, { ao: 0.9 }); b.hazard('z-', -3.71, a, c, 1.76, 2.0, 4); // כנף ופס אזהרה
    b.lamp('z-', -3.92, s * 0.8 - 0.17, s * 0.8 + 0.17, 1.0, 1.24, C.lamp); b.lamp('z+', 4.36, s * 1.2 - 0.18, s * 1.2 + 0.18, 1.52, 1.74, C.tail);
  }
  b.cyl(1.45, 2.35, 1.5, 0.11, 1.2, 'y', C.grey, 6);
  b.cyl(-1.2, 3.66, 0.1, 0.12, 0.2, 'y', C.amber, 6); b.lamp('z+', 0.23, -1.3, -1.1, 3.68, 3.85, C.amber);
  return b.build('stacker-body');
}

/** הזרוע הטלסקופית: 1 מ' לכיוון ‎-Z ‏(scale.z = האורך): קנה עבה, שלב פנימי בהיר, בוכנות הרמה וקצה כהה */
export function stackerBoom() {
  const b = mk(); b.flat = true;
  b.box(-0.42, 0.42, -0.42, 0.46, -0.62, 0.05, C.yellow, { ao: 0.62 });
  b.box(-0.33, 0.33, -0.32, 0.36, -0.95, -0.6, C.off, { ao: 0.62, skip: 'k' });
  b.box(-0.45, 0.45, -0.45, 0.49, -0.64, -0.61, C.dark);
  b.box(-0.55, 0.55, -0.55, 0.4, -1, -0.93, C.dark);
  for (const s of [-1, 1]) { b.plate(s > 0 ? 'x+' : 'x-', s * 0.43, -0.5, -0.12, -0.16, 0.2, C.blue); b.beam([s * 0.52, -0.3, -0.05], [s * 0.52, -0.38, -0.45], 0.16, 0.16, C.steel); }
  return b.build('stacker-boom');
}

// ---------- מלגזה 3 טון ----------
/** הגוף: משקולת מעוגלת מאחור, מושב, הגה, גג מגן. מ-z=-1.05 עד סוף המשקולת z=1.35 */
export function forklift() {
  const b = mk(), O = C.orange;
  b.prof([[-1.05, 0.28], [-1.05, 0.62], [-0.55, 0.72], [-0.2, 0.62], [-0.2, 0.28]], -0.52, 0.52, O, { 3: null });
  b.box(-0.52, 0.52, 0.28, 0.6, -0.25, 0.4, C.dark, { ao: 0.7 });
  b.prof([[0.3, 0.3], [0.05, 0.62], [0.05, 1.02], [0.85, 1.08], [1.22, 1.0], [1.35, 0.78], [1.35, 0.42], [1.2, 0.3]], -0.58, 0.58, O);
  b.hazard('z+', 1.36, -0.5, 0.5, 0.46, 0.64, 6);
  // לוח מכשירים, הגה, מושב
  b.prof([[-0.92, 0.66], [-0.82, 1.16], [-0.66, 1.18], [-0.6, 0.66]], -0.42, 0.42, C.dark, { 3: null });
  b.beam([0, 1.1, -0.72], [0, 1.24, -0.52], 0.05, 0.05, C.black); b.box(-0.17, 0.17, 1.22, 1.26, -0.62, -0.32, C.black);
  b.box(-0.25, 0.25, 1.02, 1.16, 0.1, 0.6, C.black); b.box(-0.24, 0.24, 1.16, 1.68, 0.5, 0.64, C.black, { tzf: 0.08 });
  // גג מגן: ארבעה עמודים, מסגרת ופסים
  for (let i = 0; i < 6; i++) { const z = -0.7 + i * 0.27; b.box(-0.45, 0.45, 2.1, 2.14, z, z + 0.09, C.dark, { skip: 'lr' }); }
  for (const s of [-1, 1]) {
    b.beam([s * 0.5, 0.7, -0.92], [s * 0.46, 2.1, -0.6], 0.07, 0.08, C.dark); b.beam([s * 0.52, 1.04, 1.0], [s * 0.46, 2.1, 0.62], 0.07, 0.08, C.dark);
    b.box(s * 0.47 - 0.04, s * 0.47 + 0.04, 2.08, 2.16, -0.72, 0.75, C.dark);
    b.wheel(s * 0.5, 0.35, -0.78, 0.35, 0.26, 10, C.off); b.wheel(s * 0.53, 0.28, 0.86, 0.28, 0.26, 10, C.off);
    b.box(s * 0.4 - 0.09, s * 0.4 + 0.09, 1.92, 2.06, -0.8, -0.7, C.dark); b.lamp('z-', -0.805, s * 0.4 - 0.07, s * 0.4 + 0.07, 1.94, 2.04, C.lamp);
    b.lamp('z+', 1.36, s * 0.45 - 0.08, s * 0.45 + 0.08, 0.67, 0.77, C.tail);
  }
  b.cyl(0.3, 2.16, 0.55, 0.07, 0.13, 'y', C.amber, 6); b.lamp('z+', 0.625, 0.24, 0.36, 2.18, 2.27, C.amber);
  return b.build('forklift');
}
/** התורן: שתי מסילות, קורות רוחב ובוכנת הרמה. קבוע לגוף, אותו מרכז (הקצה העליון y=2.35) */
export function forkliftMast() {
  const b = mk();
  for (const s of [-1, 1]) { b.box(s * 0.33 - 0.05, s * 0.33 + 0.05, 0.1, 2.35, -1.3, -1.12, C.dark, { ao: 0.8 }); b.box(s * 0.22 - 0.035, s * 0.22 + 0.035, 0.12, 2.28, -1.29, -1.17, C.steel, { ao: 0.8, skip: 'b' }); }
  for (const y of [0.22, 1.25, 2.24]) b.box(-0.38, 0.38, y - 0.06, y + 0.06, -1.17, -1.09, C.dark);
  b.cyl(0, 0.2, -1.2, 0.045, 1.95, 'y', C.off, 5);
  return b.build('forklift-mast');
}
/** השיניים והמרכב: y=0 = תחתית השיניים; אותו מרכז x,z כמו הגוף (השיניים z ‎-1.42 עד ‎-2.55) */
export function forks() {
  const b = mk(); b.flat = true;
  for (const s of [-1, 1]) {
    b.box(s * 0.24 - 0.06, s * 0.24 + 0.06, 0, 0.05, -2.55, -1.36, C.steel, { tzf: 0.02 });
    b.box(s * 0.24 - 0.06, s * 0.24 + 0.06, 0.05, 0.6, -1.42, -1.36, C.steel);
  }
  for (const y of [0.14, 0.5, 1.14]) b.box(-0.5, 0.5, y - 0.05, y + 0.05, -1.36, -1.3, C.black);
  for (let i = 0; i < 5; i++) { const x = -0.46 + i * 0.23; b.box(x - 0.02, x + 0.02, 0.55, 1.1, -1.36, -1.32, C.black, { skip: 'tb' }); }
  return b.build('forks');
}

// ---------- מספרים ומותגים ----------
// InstancedMesh אחד: כל מופע — כל הכיתובים של מכולה אחת, מצוירים ישר על הצלעות (שקוף, כמו צבע מותז): מספר, לוגו ושם בשני
// הצדדים (בקצוות בלבד), מספר ולוגו בדלתות, מספר בחזית, מספר ולוגו בגג. האטלס 1024×1024: רבע — 4 החברות, השאר — מספרים (עד 216).
const FONT = "'Heebo','Arial Hebrew','Noto Sans Hebrew',Arial,sans-serif";
const AT = 1024, BRH = 256;
const GRIDS = [[4, 32], [5, 26], [6, 21]]; // [טורים, גובה שורה] — לפי כמה מקומות ביקשו
const LOGO_SRC = {
  boxline: () => import('../../../quarry/brands/data/hq_boxline.js'),
  crateway: () => import('../../../quarry/brands/data/hq_crateway.js'),
  pelicarga: () => import('../../../quarry/brands/data/hq_pelicarga.js'),
  swiftpak: () => import('../../../quarry/brands/data/hq_swiftpak.js'),
};
// aK לכל קודקוד: [סוג (0 מספר, 1 לוגו, 2 שם), הקצה (±1 × חצי האורך), y של ציר ההגדלה]. position.z — היחסי לקצה
function numbersGeo() {
  const P = [], N = [], U = [], A = [], UV = [[0, 0], [1, 0], [1, 1], [0, 1]];
  const quad = (v, n, kind, end, py = 0) => { for (const i of [0, 1, 2, 0, 2, 3]) { P.push(...v[i]); N.push(...n); U.push(...UV[i]); A.push(kind, end, py); } };
  const W = CONT_W / 2 + 0.02, Lz = 0.034, Y = CONT_H + 0.02;
  for (const s of [1, -1]) {
    const r = -s; // ימין הצופה: בצד ‎+x זה ‎-z, בצד ‎-x זה ‎+z. ‏a — לאורך ימין הצופה, יחסית לקצה (end: ‏1 הימני, ‎-1 השמאלי)
    const side = (end, a0, a1, y0, y1, kind, py) => quad([[s * W, y0, r * a0], [s * W, y0, r * a1], [s * W, y1, r * a1], [s * W, y1, r * a0]], [s, 0, 0], kind, end * r, py);
    side(1, -2.95, -0.25, 1.98, 2.34, 0, 2.34);
    side(-1, 0.28, 1.18, 0.72, 1.62, 1, 0.72);
    side(-1, 1.26, 3.66, 0.77, 1.57, 2, 0.72);
  }
  quad([[-0.98, 1.3, Lz], [-0.18, 1.3, Lz], [-0.18, 2.1, Lz], [-0.98, 2.1, Lz]], [0, 0, 1], 1, 1);
  quad([[-0.06, 2.18, Lz], [1.16, 2.18, Lz], [1.16, 2.42, Lz], [-0.06, 2.42, Lz]], [0, 0, 1], 0, 1);
  quad([[1.02, 1.98, -0.02], [-1.02, 1.98, -0.02], [-1.02, 2.27, -0.02], [1.02, 2.27, -0.02]], [0, 0, -1], 0, -1);
  quad([[-1.1, Y, -0.3], [1.1, Y, -0.3], [1.1, Y, -0.62], [-1.1, Y, -0.62]], [0, 1, 0], 0, 1);
  quad([[0.75, Y, 0.5], [-0.75, Y, 0.5], [-0.75, Y, 2.0], [0.75, Y, 2.0]], [0, 1, 0], 1, -1);
  const g = new THREE.BufferGeometry(), f = (a, n) => new THREE.Float32BufferAttribute(a, n);
  g.setAttribute('position', f(P, 3)); g.setAttribute('normal', f(N, 3)); g.setAttribute('uv', f(U, 2)); g.setAttribute('aK', f(A, 3));
  return g;
}

/**
 * כיתובי המכולות. max — מספר המקומות (slot) וגם המופעים. setSlot — פעם אחת לכל מכולה (מצייר לאטלס; ההעלאה לכרטיס אחת, ב-end);
 * brandIdx < 0 — בלי מותג. בפריים: begin, ‏put(המטריצה של המכולה, len, slot) לכל מכולה קרובה, end.
 */
export function createNumbers(max = 96) {
  const [cols, rowH] = GRIDS.find(([c, h]) => c * Math.floor((AT - BRH) / h) >= max) || GRIDS[GRIDS.length - 1];
  const cap = cols * Math.floor((AT - BRH) / rowH), cw = Math.floor(AT / cols);
  const cv = document.createElement('canvas'); cv.width = cv.height = AT;
  const g = cv.getContext('2d');
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  // רקע לבן כמעט שקוף: שהמיפמאפ לא ישחיר את שולי האותיות
  const wipe = (x, y, w, h) => { g.clearRect(x, y, w, h); g.fillStyle = 'rgba(255,255,255,0.012)'; g.fillRect(x, y, w, h); };
  wipe(0, 0, AT, AT);
  // חברה i: תא 512×128 — ריבוע הלוגו 128, והשם 384
  function paintBrand(i, img = null) {
    const b = CARGO_BRANDS[i], x = (i % 2) * 512, y = Math.floor(i / 2) * 128;
    wipe(x, y, 512, 128);
    g.fillStyle = '#ffffff'; g.fillRect(x + 5, y + 5, 118, 118);
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = 'ltr';
    if (img) { const k = Math.min(106 / img.w, 106 / img.h), w = img.w * k, h = img.h * k; g.drawImage(img.bmp, x + 64 - w / 2, y + 64 - h / 2, w, h); } else {
      g.fillStyle = b.c; g.fillRect(x + 13, y + 13, 102, 102); g.fillStyle = '#ffffff'; g.font = `900 84px ${FONT}`; g.fillText(b.en[0], x + 64, y + 70);
    }
    g.fillStyle = '#ffffff';
    g.font = `900 76px ${FONT}`; g.fillText(b.en, x + 320, y + 48, 366);
    g.font = `800 36px ${FONT}`; g.direction = 'rtl'; g.fillText(b.he, x + 320, y + 104, 366); g.direction = 'ltr';
  }
  CARGO_BRANDS.forEach((_, i) => paintBrand(i));

  const U = { uNight: { value: 0 } };
  const mat = new THREE.MeshLambertMaterial({ map: tex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
  mat.name = 'port-numbers';
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U);
    // iA: ‏[u0, v0, אורך המכולה, מותג] · iInk: צבע הדיו (לבן, או כהה על מכולה בהירה; הלוגו — בצבעיו)
    sh.vertexShader = 'attribute vec3 aK;\nattribute vec4 iA;\nattribute vec3 iInk;\nvarying vec3 vInk;\n' + sh.vertexShader
      .replace('#include <uv_vertex>', `#include <uv_vertex>
      vec2 c0 = iA.xy, cs = vec2( ${(cw / AT).toFixed(6)}, ${(rowH / AT).toFixed(6)} );
      if ( aK.x > 0.5 ) {
        c0 = vec2( mod( iA.w, 2.0 ) * 0.5, 1.0 - ( floor( iA.w * 0.5 ) + 1.0 ) * 0.125 ); cs = vec2( 0.125 );
        if ( aK.x > 1.5 ) { c0.x += 0.125; cs.x = 0.375; }
      }
      vMapUv = c0 + ( uv * 0.99 + 0.005 ) * cs;
      vInk = ( aK.x > 0.5 && aK.x < 1.5 ) ? vec3( 1.0 ) : iInk;`)
      // הכיתוב בצדדים של מכולת 40 — גדול פי 1.35 סביב הפינה שלו
      .replace('#include <begin_vertex>', `vec3 transformed = position;
      if ( abs( normal.x ) > 0.5 && iA.z > 9.0 ) { transformed.z *= 1.35; transformed.y = aK.z + ( position.y - aK.z ) * 1.35; }
      transformed.z += aK.y * iA.z * 0.5;
      if ( aK.x > 0.5 && iA.w < -0.5 ) transformed = vec3( 0.0 );`);
    sh.fragmentShader = 'uniform float uNight;\nvarying vec3 vInk;\n' + sh.fragmentShader
      .replace('#include <map_fragment>', '#include <map_fragment>\n diffuseColor.rgb *= vInk;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += diffuseColor.rgb * uNight;');
  };
  mat.customProgramCacheKey = () => 'port-numbers-' + cols;
  const geo = numbersGeo();
  const aA = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4), aI = new THREE.InstancedBufferAttribute(new Float32Array(max * 3).fill(1), 3);
  aA.setUsage(THREE.DynamicDrawUsage); aI.setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('iA', aA); geo.setAttribute('iInk', aI);
  const mesh = new THREE.InstancedMesh(geo, mat, max);
  mesh.name = 'port-numbers'; mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.frustumCulled = false; mesh.count = 0; mesh.visible = false; mesh.matrixAutoUpdate = false;

  const slots = []; // { text, bi, ink:[r,g,b], u, v }
  let used = 0, dirty = true, logos = 0;
  const _c = new THREE.Color();
  function setSlot(i, text, brandIdx = 0, hex = '#888888') {
    if (!(i >= 0 && i < cap)) return false;
    _c.set(hex);
    const dark = _c.r * 0.2126 + _c.g * 0.7152 + _c.b * 0.0722 > 0.4; // מכולה בהירה — דיו כהה
    const s = slots[i] || (slots[i] = { text: null, bi: 0, ink: [1, 1, 1], u: 0, v: 0 });
    s.bi = brandIdx < 0 ? -1 : brandIdx % CARGO_BRANDS.length;
    s.ink[0] = dark ? 0.018 : 1; s.ink[1] = dark ? 0.024 : 1; s.ink[2] = dark ? 0.034 : 1;
    if (s.text === text) return true;
    s.text = text;
    const x = (i % cols) * cw, y = BRH + Math.floor(i / cols) * rowH;
    s.u = x / AT; s.v = 1 - (y + rowH) / AT;
    wipe(x, y, cw, rowH);
    g.fillStyle = '#ffffff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = 'ltr';
    g.font = `800 ${Math.round(rowH * 1.06)}px ${FONT}`;
    g.fillText(text, x + cw / 2, y + rowH * 0.55, cw - 6);
    dirty = true;
    return true;
  }
  // הלוגואים האמיתיים (quarry/brands) — פעם אחת, כשמציירים מכולה ראשונה; פענוח ב-Worker, אחד אחרי השני
  function loadLogos() {
    if (logos) return; logos = 1;
    import('../traffic/airport/logo_decode.js').then(({ decodeLogo, queue }) => Promise.all(CARGO_BRANDS.map((b, i) => queue(() => LOGO_SRC[b.id]().then((m) => {
      const d = m.default || {};
      return d.logo ? decodeLogo(d.logo, 'trim', 256).then((r) => paintBrand(i, r)) : null;
    }), 400)))).then(() => { logos = 2; dirty = true; }).catch(() => { logos = 3; });
  }
  return {
    mesh, capacity: Math.min(cap, max), setSlot,
    begin() { used = 0; },
    put(m, len, slot) {
      const s = slots[slot]; if (!s || used >= max) return false;
      const k = used++;
      mesh.setMatrixAt(k, m); aA.setXYZW(k, s.u, s.v, len, s.bi); aI.setXYZ(k, s.ink[0], s.ink[1], s.ink[2]);
      return true;
    },
    end() {
      mesh.count = used; mesh.visible = used > 0;
      if (!used) return;
      loadLogos();
      if (dirty) { dirty = false; tex.needsUpdate = true; }
      for (const [a, n] of [[mesh.instanceMatrix, 16], [aA, 4], [aI, 3]]) { a.clearUpdateRanges(); a.addUpdateRange(0, used * n); a.needsUpdate = true; }
    },
    night(n) { U.uNight.value = n ? 0.16 : 0; },
    dispose() { geo.dispose(); mat.dispose(); tex.dispose(); mesh.dispose(); },
  };
}
