// החווה (מכונה 88, סוכן ג') — ערכת הבנייה של האתר. הכול נבנה במסגרת המקומית של החווה (u מזרחה, v דרומה, y למעלה — בגובה עולם),
// ורק בסוף מועבר לקואורדינטות עולם (toWorld), כי השיידר של העיר קורא את מיקום הקודקוד כמיקום בעולם.
// כל הרשתות בחומרים הקיימים של העיר (facade / ground) ובחומר השלטים — בלי תוכנית שיידר חדשה.
import * as THREE from 'three';
import { Geo, col, mixCol, hash1 } from '../city/geo.js';
import { K } from '../city/materials.js';
import { FARM as F, farmW } from '../../shared/farm.js';

export { Geo, col, mixCol, hash1, K };
export const P0 = [K.PLAIN, 0, 3, 0];       // משטח חלק
export const LAMP = [K.LAMP, 0, 3, 0];      // נורה: כבויה ביום, זוהרת בלילה
export const GLOW = [K.GLOW, 0, 3, 0];
export const RIB = [K.METAL, 0, 3, 0];      // צלעות אנכיות (לוחות עץ של המתבן, פח) — f.x בצלעות
export const SLAT = [K.LOUVER, 0, 3, 0];    // פסים אופקיים
export const SHINGLE = (s = 3) => [K.TILES, s, 3, 0];
export const AWN = [K.AWNING, 0, 3, 0], AWN_IN = [K.AWNING, 0, 3, 1];
export const NIGHT = (k) => [K.PLAIN, 0, 3, k]; // חלק, מואר בלילה בצבע שלו
export const C = {
  red: '#93322a', redD: '#7d1d17', white: '#f3efe4', cream: '#eadfc8', wood: '#9a7650', woodD: '#6b4e33', woodL: '#c0996a', fence: '#a98c66',
  straw: '#dcb75f', strawD: '#b48f3e', steel: '#a9b2b6', dark: '#2c3034', green: '#2f5d34', deep: '#263e17', gold: '#e0ae2a', roof: '#6d6a68', stone: '#a79c88',
  dirt: '#a98a62', gravel: '#c9b48c', concrete: '#aaa59a',
};
const c3 = (c) => (typeof c === 'string' ? col(c) : c);

// fr — מסגרת אחרת ({ W(u, v) → [x, z], a, x, z, ca, sa }); ברירת המחדל — החווה (הספארי: shared/safari.js)
const FARM_FR = { W: farmW, a: F.a, x: F.x, z: F.z, ca: F.ca, sa: F.sa };
export function createKit(H, fr = FARM_FR) {
  const HL = (u, v) => { const p = fr.W(u, v); return H(p[0], p[1]); };
  const k = {
    HL, statics: [], g: null,
    walk: [], // להולך הרגל ולמצלמה (shared/volumes.js): ['floor' | 'ramp' | 'wall' | 'ceil', ...] במסגרת המקומית
    walls: new Geo(16384),   // רחוק: מעטפת המבנים, גגות, סילו, שלדת החממות
    ground: new Geo(16384),  // חצר ודרכים (חומר הקרקע)
    detail: new Geo(65536),  // קרוב: גדרות, חצר, פרטים
    inner: new Geo(65536),   // פנים המתבן, החנות ובית האריזה — האור אפוי
    glass: [],
    use(name) { k.g = k[name]; }, // לבנייה בחתיכות: הרשת הפעילה עד ההחלפה הבאה
    on(name, fn) { const o = k.g; k.g = k[name]; fn(); k.g = o; },
    box(u, v, y, w, d, h, c, par = P0, o, ang = 0) { k.g.box(u, y, v, w, d, h, ang, c3(c), par, o); },
    cyl(u, v, y, r0, r1, h, seg, c, par = P0, o) { k.g.cyl(u, y, v, r0, r1, h, seg, c3(c), par, o); },
    beam(a, b, t, c, par = P0) { k.g.beam(a[0], a[1], a[2], b[0], b[1], b[2], t, c3(c), par); }, // נקודות [u, y, v]
    // מרובע [u,y,v]×4 נגד כיוון השעון מהצד הנראה
    quad(a, b, c, d, cc, par = P0, fa, fb, fc, fd) { k.g.quadAuto(a, b, c, d, c3(cc), par, fa, fb, fc, fd); },
    // מרובע שפונה לצד הנתון (dir — כיוון שהנורמל צריך להסכים איתו); F — קואורדינטות חזית לכל פינה
    face(P, dir, cc, par = P0, F = null) {
      const [a, b, c, d] = P, x1 = c[0] - a[0], y1 = c[1] - a[1], z1 = c[2] - a[2], x2 = d[0] - b[0], y2 = d[1] - b[1], z2 = d[2] - b[2];
      const s = (y1 * z2 - z1 * y2) * dir[0] + (z1 * x2 - x1 * z2) * dir[1] + (x1 * y2 - y1 * x2) * dir[2], f = F || [];
      if (s >= 0) k.g.quadAuto(a, b, c, d, c3(cc), par, f[0], f[1], f[2], f[3]); else k.g.quadAuto(a, d, c, b, c3(cc), par, f[0], f[3], f[2], f[1]);
    },
    // קיר דק מ-a אל b (‏[u,v]); הנורמל משמאל להליכה כשמסתכלים מלמעלה עם צפון למעלה: צפון — ממערב למזרח, מזרח — מצפון לדרום.
    // tops: [[s0, y0, s1, y1]…] — קו הראש (גמלון), או מספר. holes: [[s0, s1, y0, y1]…]. yg — גובה הקרקע (f.y=0; מתחתיו מסד אבן)
    wall(a, b, y0, tops, c, par, { holes = [], bays = 0.3, yg = y0, flip = false, step = 0 } = {}) {
      const L = Math.hypot(b[0] - a[0], b[1] - a[1]), dx = (b[0] - a[0]) / L, dz = (b[1] - a[1]) / L, cc = c3(c);
      const T = typeof tops === 'number' ? [[0, tops, L, tops]] : tops;
      const n = flip ? [-dz, 0, dx] : [dz, 0, -dx];
      const P = (s, y) => [a[0] + dx * s, y, a[1] + dz * s], q = (s, y) => [s / bays, y - yg];
      const put = (s0, s1, yb, ya, yc) => {
        if (s1 - s0 < 1e-3 || (ya - yb < 1e-3 && yc - yb < 1e-3)) return;
        const m = step ? Math.max(1, Math.round((s1 - s0) / step)) : 1;
        for (let i = 0; i < m; i++) {
          const x0 = s0 + ((s1 - s0) * i) / m, x1 = s0 + ((s1 - s0) * (i + 1)) / m, t0 = ya + ((yc - ya) * i) / m, t1 = ya + ((yc - ya) * (i + 1)) / m;
          const tint = step ? 0.86 + 0.24 * hash1(Math.round(x0 * 37 + a[0] * 11 + a[1] * 7)) : 1, k3 = step ? [cc[0] * tint, cc[1] * tint, cc[2] * tint] : cc;
          if (flip) k.g.quad(P(x0, yb), P(x1, yb), P(x1, t1), P(x0, t0), n, k3, q(x0, yb), q(x1, yb), q(x1, t1), q(x0, t0), par);
          else k.g.quad(P(x1, yb), P(x0, yb), P(x0, t0), P(x1, t1), n, k3, q(x1, yb), q(x0, yb), q(x0, t0), q(x1, t1), par);
        }
      };
      for (const [s0, t0, s1, t1] of T) {
        const cuts = [s0, s1];
        for (const h of holes) for (const s of [h[0], h[1]]) if (s > s0 && s < s1) cuts.push(s);
        cuts.sort((p, r) => p - r);
        const top = (s) => t0 + ((t1 - t0) * (s - s0)) / (s1 - s0);
        for (let i = 0; i + 1 < cuts.length; i++) {
          const x0 = cuts[i], x1 = cuts[i + 1], m = (x0 + x1) / 2;
          let y = y0;
          for (const h of holes.filter((e) => m > e[0] && m < e[1]).sort((p, r) => p[2] - r[2])) { if (h[2] > y) put(x0, x1, y, h[2], h[2]); y = Math.max(y, h[3]); }
          put(x0, x1, y, top(x0), top(x1));
        }
      }
    },
    // משטח שצמוד לקרקע: תאים של step, צבע לפי (u, v) — לרשת הפעילה
    pad(u0, v0, u1, v1, step, colorAt, par, lift, tile = null) {
      const nu = Math.max(1, Math.round((u1 - u0) / step[0])), nv = Math.max(1, Math.round((v1 - v0) / step[1]));
      const P = (i, j) => { const u = u0 + ((u1 - u0) * i) / nu, v = v0 + ((v1 - v0) * j) / nv; return [u, HL(u, v) + lift, v]; };
      const V = (p, c) => k.g.v(p[0], p[1], p[2], 0, 1, 0, c[0], c[1], c[2], p[0], p[2], par[0], par[1], par[2], par[3]);
      for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
        const a = P(i, j), b = P(i + 1, j), c = P(i + 1, j + 1), d = P(i, j + 1);
        const t = tile ? tile(i, j) : 1, m = (p) => { const q = colorAt(p[0], p[2]); return t === 1 ? q : [q[0] * t, q[1] * t, q[2] * t]; };
        const ca = m(a), cb = m(b), cc = m(c), cd = m(d);
        V(a, ca); V(d, cd); V(c, cc); V(a, ca); V(c, cc); V(b, cb);
      }
    },
    // זכוכית: מרובע דו־צדדי ברשת השקופה (משולשים כפולים — חומר חד־צדדי)
    pane(a, b, c, d) { k.glass.push([a, b, c, d], [d, c, b, a]); },
    // התנגשות: מלבן מקומי דק
    solid(id, u0, v0, u1, v1, h, base) {
      let lo = Infinity, hi = -Infinity;
      for (const [u, v] of [[u0, v0], [u1, v0], [u1, v1], [u0, v1]]) { const y = HL(u, v); lo = Math.min(lo, y); hi = Math.max(hi, y); }
      k.statics.push({ id: (fr.id || 'farm') + ':' + id, pts: [fr.W(u0, v1), fr.W(u1, v1), fr.W(u1, v0), fr.W(u0, v0)], h: base == null ? h + hi - lo : h, base: base == null ? lo : base });
    },
    // (r8-safari) התנגשות לאורך קו בכל כיוון: a, b — [u, v], w — חצי עובי
    line(id, a, b, w, h) {
      const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, x = (-(b[1] - a[1]) / L) * w, z = ((b[0] - a[0]) / L) * w, y0 = HL(a[0], a[1]), y1 = HL(b[0], b[1]);
      k.statics.push({ id: (fr.id || 'farm') + ':' + id, pts: [fr.W(a[0] + x, a[1] + z), fr.W(b[0] + x, b[1] + z), fr.W(b[0] - x, b[1] - z), fr.W(a[0] - x, a[1] - z)], h: h + Math.abs(y1 - y0), base: Math.min(y0, y1), line: [a, b, w] });
    },
    // תקרה למצלמה: מלבן שהגובה שלו משתנה לאורך v (מ-y0 ב-v0 אל y1 ב-v1)
    roof(u0, v0, u1, v1, y0, y1) { const s = (y1 - y0) / (v1 - v0); k.walk.push(['ceil', [[u0, v0], [u1, v0], [u1, v1], [u0, v1]], [y0 - s * v0, 0, s]]); },
    // כדור פשוט (פרי, ירק): חצי עליון + שפה, 3·seg משולשים
    ball(u, v, y, r, c, seg = 6, sq = 1, full = false) {
      const cc = c3(c), lo = [cc[0] * 0.55, cc[1] * 0.55, cc[2] * 0.55], hi = [Math.min(1, cc[0] * 1.15), Math.min(1, cc[1] * 1.15), Math.min(1, cc[2] * 1.15)];
      const R = (a, rr, yy) => [u + Math.cos(a) * rr, y + yy, v + Math.sin(a) * rr], g = k.g;
      const V = (p, q) => { const n = [p[0] - u, (p[1] - y) / sq, p[2] - v], l = Math.hypot(...n) || 1; g.v(p[0], p[1], p[2], n[0] / l, n[1] / l, n[2] / l, q[0], q[1], q[2], 0, 0, 0, 0, 3, 0); };
      const T = [u, y + r * sq, v], B = [u, y - r * sq, v];
      for (let i = 0; i < seg; i++) {
        const a0 = (i / seg) * 6.28319, a1 = ((i + 1) / seg) * 6.28319, p0 = R(a0, r * 0.94, r * sq * 0.3), p1 = R(a1, r * 0.94, r * sq * 0.3), q0 = R(a0, r * 0.72, -r * sq * 0.62), q1 = R(a1, r * 0.72, -r * sq * 0.62);
        V(p0, cc); V(T, hi); V(p1, cc); V(q0, lo); V(p0, cc); V(p1, cc); V(q0, lo); V(p1, cc); V(q1, lo);
        if (full) { V(q0, lo); V(q1, lo); V(B, lo); }
      }
    },
    // גוף מעוגל לאורך ציר: טבעות [x, y, z (מרכז), rx, ry, צבע?] לאורך z (או y כש-up), color(i, j) → צבע לפאה
    loft(rings, seg, c, { up = false, color = null, capA = false, capB = false } = {}) {
      const g = k.g, base = c3(c);
      const at = (r, j) => { const a = (j / seg) * 6.28319; return up ? [r[0] + Math.cos(a) * r[3], r[1], r[2] + Math.sin(a) * r[4]] : [r[0] + Math.cos(a) * r[3], r[1] + Math.sin(a) * r[4], r[2]]; };
      const nr = (r, j) => { const a = (j / seg) * 6.28319, x = Math.cos(a) / (r[3] || 0.01), y = Math.sin(a) / (r[4] || 0.01), l = Math.hypot(x, y) || 1; return up ? [x / l, 0, y / l] : [x / l, y / l, 0]; };
      for (let i = 0; i + 1 < rings.length; i++) for (let j = 0; j < seg; j++) {
        const A = rings[i], B = rings[i + 1], a0 = at(A, j), a1 = at(A, j + 1), b0 = at(B, j), b1 = at(B, j + 1), n0 = nr(A, j), n1 = nr(A, j + 1), m0 = nr(B, j), m1 = nr(B, j + 1);
        const cc = color ? color(i, j) : (A[5] ? c3(A[5]) : base);
        const V = (p, n) => g.v(p[0], p[1], p[2], n[0], n[1], n[2], cc[0], cc[1], cc[2], 0, 0, 0, 0, 3, 0);
        // הכיוון: הפאה החיצונית לפי מכפלה עם הנורמל
        const ex = b0[0] - a0[0], ey = b0[1] - a0[1], ez = b0[2] - a0[2], fx = a1[0] - a0[0], fy = a1[1] - a0[1], fz = a1[2] - a0[2];
        const s = (ey * fz - ez * fy) * n0[0] + (ez * fx - ex * fz) * n0[1] + (ex * fy - ey * fx) * n0[2];
        if (s > 0) { V(a0, n0); V(b0, m0); V(a1, n1); V(a1, n1); V(b0, m0); V(b1, m1); } else { V(a0, n0); V(a1, n1); V(b0, m0); V(a1, n1); V(b1, m1); V(b0, m0); }
      }
      for (const [on, r, s] of [[capA, rings[0], -1], [capB, rings[rings.length - 1], 1]]) if (on) for (let j = 0; j < seg; j++) {
        const o = [r[0], r[1], r[2]], p = at(r, j), q = at(r, j + 1), cc = r[5] ? c3(r[5]) : base, n = up ? [0, s, 0] : [0, 0, s];
        const cr = up ? (p[2] - o[2]) * (q[0] - o[0]) - (p[0] - o[0]) * (q[2] - o[2]) : (p[0] - o[0]) * (q[1] - o[1]) - (p[1] - o[1]) * (q[0] - o[0]);
        const [x, y] = cr * s > 0 ? [p, q] : [q, p];
        g.tri(o, x, y, n, cc, [0, 0], [0, 0], [0, 0], P0);
      }
    },
  };
  // אור אפוי לטווח קודקודים ברשת הפנים: light(u, y, v, nx, ny, nz) → [r, g, b] (1 ≈ מואר היטב). סוג FINE במצב 9 — בלי שמש ובלי לילה
  k.bake = function* (from, light, g = k.inner) {
    for (let i = from; i < g.count; i++) {
      if (i % 2400 === 0) yield;
      const a = i * 3, b = i * 4;
      const glow = g.q[b] === K.GLOW, L = glow ? [1.9, 1.75, 1.4] : light(g.p[a], g.p[a + 1], g.p[a + 2], g.n[a], g.n[a + 1], g.n[a + 2]);
      const m = Math.max(L[0], L[1], L[2], 0.001);
      g.c[a] *= L[0] / m; g.c[a + 1] *= L[1] / m; g.c[a + 2] *= L[2] / m;
      g.q[b] = K.FINE; g.q[b + 1] = 0; g.q[b + 2] = 9; g.q[b + 3] = m;
    }
  };
  return k;
}

// אור של חדר: ambient, מנורות [[u, y, v, עוצמה]…] חמות, פתחים [[u, y, v, nu, nv, עוצמה]…] של אור יום, ותחתית כהה (AO) ליד הרצפה
export function roomLight({ amb = 0.4, lamps = [], days = [], floor = () => 0, reach = 3 }) {
  return (u, y, v, nx, ny, nz) => {
    let w = amb * (0.86 + 0.2 * ny), d = 0;
    for (const [lu, ly, lv, s] of lamps) { const x = lu - u, h = ly - y, z = lv - v, L = Math.hypot(x, h, z) || 0.01, f = Math.max(0, (nx * x + ny * h + nz * z) / L) * 0.8 + 0.2; w += (s * f) / (1 + (L / reach) ** 2); }
    for (const [lu, ly, lv, nu, nv, s, r = 6] of days) { const x = lu - u, h = ly - y, z = lv - v, L = Math.hypot(x, h, z) || 0.01, f = Math.max(0, (nx * x + ny * (h + 0.6 * L) + nz * z) / L) * 0.8 + 0.2, side = Math.max(0.1, -(x * nu + z * nv) < 0 ? 1 : 0.1); d += (s * f * side) / (1 + (L / r) ** 2); }
    const e = Math.max(0, y - floor(u, v)), ao = 0.72 + 0.28 * Math.min(1, e / 0.7);
    const q = ny > 0.7 ? 1 : ao;
    return [(w * 1.02 + d) * q, (w * 0.96 + d) * q, (w * 0.88 + d * 1.0) * q];
  };
}

// העברה מהמסגרת המקומית לעולם
export function toWorld(g, F = FARM_FR) {
  const p = g.p, n = g.n;
  for (let i = 0, e = g.count * 3; i < e; i += 3) {
    const u = p[i], v = p[i + 2], a = n[i], b = n[i + 2];
    p[i] = F.x + u * F.ca + v * F.sa; p[i + 2] = F.z - u * F.sa + v * F.ca;
    n[i] = a * F.ca + b * F.sa; n[i + 2] = -a * F.sa + b * F.ca;
  }
  return g;
}

// ---------- שלטים: הלוח של העיר במסגרת המקומית. face: 's' (אל ‎+v), 'n', 'e', 'w' או זווית ----------
const FACE = { s: 0, e: Math.PI / 2, n: Math.PI, w: -Math.PI / 2 };
export function signKit(board, F = FARM_FR) {
  return {
    board,
    live: [], // תאים שתלויים בנתונים שנטענים (לוגו, מחירים) — מצוירים שוב אם הגיעו אחרי הבנייה
    cell: (w, h, draw, max = 1024) => board.cell(w, h, draw, max),
    liveCell(w, h, draw, max) { const c = this.cell(w, h, draw, max); this.live.push(c); return c; },
    // y — תחתית השלט
    put(cell, u, v, y, w, h, face, em = [0.12, 0.9], tilt = 0) {
      const [x, z] = F.W(u, v), a = typeof face === 'number' ? face : FACE[face], g = new THREE.PlaneGeometry(w, h);
      if (tilt) g.rotateX(tilt);
      return board.add(cell, g, x, y + h / 2, z, a + F.a, em);
    },
  };
}
