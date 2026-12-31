// r9-cars: הסטיישן של הבעלים (wagon) — נמדד מרכב אמיתי אחד. כל הנקודות במטרים: x מהאמצע, y מהקרקע, d מהחרטום.
// הקווים (פנסים, סבכה, חלונות, פגוש) הם נקודות על הפח עצמו, ו-ruled מותח משטח בין שני קווים ומצמיד אותו לפח.
import { A85, RIMS85 } from './looks_c_7.js';
const lerp = (a, b, t) => a + (b - a) * t;
const SX = [-1, 1];
// נקודה על קו שבור לפי האורך
function run(P) {
  const s = [0]; for (let i = 1; i < P.length; i++) s.push(s[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1], P[i][2] - P[i - 1][2]) + 1e-6);
  const L = s[s.length - 1];
  return (u) => { const q = u * L; let i = 1; while (i < P.length - 1 && s[i] < q) i++; const t = Math.min(1, Math.max(0, (q - s[i - 1]) / (s[i] - s[i - 1]))); return [0, 1, 2].map((k) => lerp(P[i - 1][k], P[i][k], t)); };
}
const K = {
  // פנס ראשי: שפה תחתונה ועליונה, מהקצה הפנימי אל הכנף
  headLo: [[0.442, 0.684, 0.092], [0.47, 0.659, 0.096], [0.505, 0.643, 0.11], [0.562, 0.644, 0.134], [0.639, 0.659, 0.182], [0.733, 0.678, 0.27], [0.797, 0.7, 0.358], [0.843, 0.737, 0.435], [0.847, 0.776, 0.505], [0.837, 0.817, 0.566], [0.825, 0.85, 0.61]],
  headHi: [[0.443, 0.689, 0.093], [0.454, 0.709, 0.109], [0.471, 0.726, 0.123], [0.521, 0.777, 0.168], [0.582, 0.811, 0.23], [0.674, 0.836, 0.323], [0.749, 0.85, 0.435], [0.825, 0.855, 0.608]],
  hMainHi: [[0.584, 0.748, 0.15], [0.668, 0.782, 0.233], [0.753, 0.816, 0.315], [0.788, 0.822, 0.407]], hMainLo: [[0.589, 0.744, 0.151], [0.688, 0.745, 0.21], [0.72, 0.72, 0.223], [0.76, 0.721, 0.26], [0.806, 0.737, 0.325]],
  hDipHi: [[0.49, 0.705, 0.108], [0.57, 0.709, 0.126], [0.636, 0.701, 0.165]], hDipLo: [[0.536, 0.673, 0.105], [0.58, 0.674, 0.128], [0.639, 0.68, 0.162]],
  hWedHi: [[0.498, 0.722, 0.119], [0.598, 0.738, 0.15], [0.668, 0.732, 0.185], [0.727, 0.714, 0.22]], hWedLo: [[0.503, 0.718, 0.119], [0.58, 0.723, 0.151], [0.641, 0.71, 0.172], [0.688, 0.698, 0.198], [0.727, 0.711, 0.22]],
  hStripHi: [[0.496, 0.738, 0.13], [0.569, 0.8, 0.196], [0.668, 0.827, 0.29], [0.74, 0.845, 0.4], [0.815, 0.848, 0.575]], hStripLo: [[0.518, 0.736, 0.13], [0.603, 0.79, 0.205], [0.688, 0.811, 0.29], [0.778, 0.832, 0.42], [0.815, 0.842, 0.565]],
  hAmbHi: [[0.797, 0.828, 0.445], [0.822, 0.843, 0.565]], hAmbLo: [[0.814, 0.812, 0.445], [0.833, 0.822, 0.538], [0.826, 0.838, 0.568]],
  // פנס אחורי: בומרנג מהדלת האחורית אל צד הרכב
  tailHi: [[0.373, 0.903, 4.4], [0.446, 0.957, 4.374], [0.549, 1.013, 4.323], [0.635, 1.042, 4.243], [0.71, 1.048, 4.182], [0.785, 1.026, 4.003], [0.829, 1.01, 3.888]],
  tailLo: [[0.37, 0.897, 4.4], [0.404, 0.882, 4.4], [0.465, 0.865, 4.396], [0.667, 0.868, 4.333], [0.742, 0.862, 4.237], [0.795, 0.854, 4.101], [0.808, 0.907, 4.074], [0.818, 0.941, 4.045], [0.836, 0.964, 3.966], [0.839, 0.98, 3.917], [0.831, 1.0, 3.886]],
  // הדלת האחורית: התפר מהשמשה, דרך הפנס, אל הפגוש
  seamR: [[0.635, 1.038, 4.243], [0.667, 0.872, 4.333], [0.628, 0.749, 4.362], [0.624, 0.652, 4.39], [0.607, 0.594, 4.427], [0.601, 0.538, 4.447]],
  // שפת הפגוש השחור, מאמצע האחור אל קשת הגלגל
  bs: [[0.784, 0.851, 4.165], [0.781, 0.772, 4.163], [0.785, 0.71, 4.144], [0.809, 0.682, 4.041], [0.842, 0.655, 3.907], [0.868, 0.635, 3.8]],
  bump: [[-0.06, 0.537, 4.524], [0.322, 0.534, 4.503], [0.601, 0.535, 4.447], [0.692, 0.526, 4.387], [0.725, 0.505, 4.351], [0.751, 0.469, 4.295], [0.768, 0.417, 4.242], [0.776, 0.391, 4.198], [0.788, 0.378, 4.141], [0.83, 0.362, 4.0], [0.86, 0.347, 3.9]],
};

export const OWN_A = {
  ...A85,
  wagon: {
    d: { L: 4.556, W: 1.823, H: 1.465, wb: 2.648, of: 0.9, hood: 1.05, ws: 0.9, roof: 2.0, rw: 0.31, nose: 0.775, belt: 0.97, tail: 1.0, gc: 0.17, wd: 0.632 },
    doors: [[4.556 - 2.44, 4.556 - 1.32], [4.556 - 3.4, 4.556 - 2.446]], // [קדמית, אחורית], מהזנב
    colors: ['#0B0B0B', '#F1F1EE', '#AEB4BA', '#4A4F55', '#2F7FD1'],
    ds: {
      tumble: 0.175, rim: 'a_wagon', feat: [], tailgate: 1, hatch: { y: 0.535, x: 0.625, ym: 0.88, m: -0.2 }, door: { line: [[3.05, 0.335], [3.45, 0.95]] },
      privacy: 2.45, noHead: 1, noTail: 1, noThird: 1, noPipe: 1, ownMirror: 1, own: { first: 1, mono: 0.9, L: 4.556, H: 1.465, seams: 1, handle: 1, back: 1, plate: 1, lip: 1 },
      bands: [[0, 0.262, '#17191b', 0, -1.5, 1.6], [0, 0.34, '#17191b', 0, 1.6, 9]],
    },
    nu: {
      top: [[0, 0.74], [0.06, 0.775], [0.2, 0.835], [0.5, 0.915], [0.8, 0.965], [1.05, 1.0, 1], [1.5, 1.215], [1.95, 1.4], [2.25, 1.45], [2.7, 1.462], [3.3, 1.455], [3.8, 1.44], [3.95, 1.43, 1], [4.0, 1.345], [4.26, 1.06, 1], [4.33, 1.0], [4.41, 0.975], [4.556, 0.9]],
      sh: [[0, 0.72], [0.2, 0.8], [0.6, 0.875], [1.16, 0.9], [2.41, 0.98], [3.4, 1.06], [3.9, 1.1], [4.2, 1.07], [4.4, 0.99], [4.556, 0.9]],
      fr: [[0.2, 0.05], [0.26, 0], [0.34, 0.004], [0.5, 0.01], [0.6, 0.022], [0.71, 0.036], [0.775, 0.062]],
      rr: [[0.2, 0.09], [0.29, 0.03], [0.42, 0], [0.53, 0.03], [0.8, 0.13], [0.93, 0.143], [1.02, 0.17]],
      wid: [[0, 0.98], [0.6, 0.985], [1.1, 1], [3.55, 1], [3.86, 0.945], [4.08, 0.89], [4.34, 0.82], [4.556, 0.76]],
      zf: 0.66, pf: 2.55, zr: 0.25, pr: 3, liftF: 0.022, liftR: 0.12, tuck: 0.09, waist: 0.012, rC: 0.07, bow: 0.16, bowR: 0.11, ridge: 0.3, ridgeW: 0.16, dlo: 3.93, mid: 1, fit: 1, gap1: 0.075, gap2: 0.17,
      side: { lo: [0.15, 0.22], hi: [0.8, 0.84], a: 0.012, haunch: 0.0 }, crease: 0.3, smooth: 1, less: [9, 0, 0],
    },
    lamp: { hf: 0.92, tf: 1.0, pr: 0.765 },
    face: { plate: 0.455, logo: 0 }, back: { bar: 'none', seam: false, low: 0.02 },
    draw: own,
  },
};

function own(h) {
  const { markDoor, nowAt, B, S, info, W, A, fixed, paint, patch, disc, lod, lin, LG } = h, near = !lod, hL = S.L / 2;
  // כל המידות כאן מוחלטות; ברכב שעוצב מחדש (מידות אחרות) הן נמתחות איתו
  const base = info.ds.own, kl = S.L / base.L, kh = info.d.H / base.H, F = (x, y) => h.F(x, y * kh), R = (x, y) => h.R(x, y * kh), SD = (d, y, sx) => h.SD(d * kl, y * kh, sx), T = (d, x) => h.T(d * kl, x), z = (d) => h.z(d * kl), topAt = (d) => S.ytop(d * kl);
  const LAMP = { head: { c: lin('#f7f2e6'), mr: [0.2, 0.22], g: LG.head }, tail: { c: lin('#7a070d'), mr: [0, 0.1], g: LG.tail }, stop: { c: lin('#d8262e'), mr: [0, 0.22], g: LG.tail }, rev: { c: lin('#ecebea'), mr: [0.2, 0.15], g: LG.rev } };
  const amber = (sx) => ({ c: lin('#e08a1a'), mr: [0.1, 0.2], g: sx < 0 ? LG.indL : LG.indR });
  const FAR = { gloss: '#0a0b0d', black: '#101214', trim: '#17191b', grille: '#08090a', chrome: '#c9ced3', silver: '#c9ced3', lens: '#aeb4b8', reflector: '#aeb4b8' };
  const REF = { c: lin('#38393a'), mr: [0.1, 0.35] }, RIM = { c: lin('#d9dad8'), mr: [0, 0.35] }, CLEAR = '#c2c4c4';
  const SEAM = { ...paint, c: [0.42, 0.43, 0.44] }, CUP = { ...paint, c: [0.74, 0.75, 0.76] }, PLASTIC = { c: lin('#25272a'), mr: [0, 0.92] }; // חריץ ושקע: גוון כהה של צבע הרכב, בכל צבע; פגוש: פלסטיק מט
  const MATTE = { c: lin('#070809'), mr: [0, 1] };
  const SLAT = { c: lin('#34373b'), mr: [0.1, 0.6] };
  const LENS = fixed('#74787a'), BAR = { c: lin('#b2b3b5'), mr: [0.1, 0.3] }; // LENS על הפח: אותה לכה מבריקה וניטרלית
  const mat = (m) => { if (typeof m !== 'string') return [m.m ? B.shell : near && m.g == null ? B.detail : B.lights, m]; if (m === 'paint') return [B.shell, paint]; if (m === 'glass') return [B.glass, { t: 2 }]; if (LAMP[m]) return [B.lights, LAMP[m]]; if (m[0] === '#') return [B.shell, fixed(m)]; return near ? m === 'lens' ? [B.shell, LENS] : [B.detail, A[m]] : [B.shell, fixed(FAR[m] || '#101214')]; };
  const up = lod === 2 ? 0.03 : lod ? 0.014 : 0; // מרחוק הרשת גסה: מעט יותר החוצה
  // הנקודה הכי קרובה על הפח: מהצד, מלפנים או מאחור
  const snap = (p, sx) => {
    const zz = p[2] * kl - hL, c = [SD(p[2], p[1], sx), (p[2] < 2 ? F : R)(sx * p[0], p[1])]; let b = null, m = 1e9;
    for (const q of c) if (q) { const e = Math.hypot(q[0] - sx * p[0], q[2] - zz); if (e < m) { m = e; b = q; } }
    return b || [sx * p[0], p[1] * kh, zz];
  };
  const ruled = (m, lo, hi, nu, nv, off, sx, want, uvf = null) => { const a = run(lo), b = run(hi), [t, at] = mat(m); return patch(t, (u, v) => { const p = a(u), q = b(u); return snap([0, 1, 2].map((k) => lerp(p[k], q[k], v)), sx); }, nu, nv, off + up, at, want, uvf); };
  const line = (m, P, w, nu, off, sx, want) => { const a = run(P), [t, at] = mat(m); patch(t, (u, v) => { const p = a(u), q = a(Math.min(1, u + 0.02)), r = a(Math.max(0, u - 0.02)), dy = q[1] - r[1], dh = Math.hypot(q[0] - r[0], q[2] - r[2]), l = Math.hypot(dy, dh) || 1, s = (v - 0.5) * w; return snap([p[0], p[1] + (s * dh) / l, p[2] + ((q[2] - r[2] >= 0 ? -1 : 1) * s * dy) / l], sx); }, nu, 1, off + up, at, want); };
  const nF = [0, 0, -1], nR = [0, 0, 1], n1 = (sx) => [sx * 0.6, 0.1, -0.8], n2 = (sx) => [sx * 0.6, 0.1, 0.8], side = (sx) => [sx, 0, 0];
  const front = (m, f, nu, nv, off) => { const [t, at] = mat(m); patch(t, (u, v) => { const [x, y] = f(u, v); return F(x, y); }, nu, nv, off + up, at, nF); };
  const rear = (m, f, nu, nv, off, uvf) => { const [t, at] = mat(m); patch(t, (u, v) => { const [x, y] = f(u, v); return R(x, y); }, nu, nv, off + up, at, nR, uvf); };

  if (near) { // הדופן שמתחת לפנסים האחוריים: נורמלים חלקים, כדי שההשתקפות לא תישבר על הרשת
    const M = B.shell, P = M._pos, N = M._nor, ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
    for (let i = 0; i < M.n; i++) {
      const x = P[i * 3], y = P[i * 3 + 1] / kh, d = (P[i * 3 + 2] + hL) / kl, a = Math.abs(x);
      if (!M._msk[i] || d < 4.2 || y < 0.42 || y > 0.94 || N[i * 3 + 2] < 0.2) continue;
      const w = (1 - ss(0.88, 0.94, y)) * (1 - ss(0.64, 0.72, a)), n = [x * 0.85, 0.3, 0.92], l = Math.hypot(...n), q = n.map((v, k) => lerp(N[i * 3 + k], v / l, w)), m = Math.hypot(...q) || 1;
      for (let k = 0; k < 3; k++) N[i * 3 + k] = q[k] / m;
    }
  }
  // ---------- חזית ----------
  // סבכה עליונה: חריץ שחור דק לכל רוחב החזית, ובו פס כרום אחד; סמל — אליפסה כהה עם שפת כרום, בלי שם
  const gT = (x) => lerp(0.742, 0.724, Math.abs(x) / 0.385), gB = (x) => lerp(0.69, 0.668, Math.min(1, Math.abs(x) / 0.34)), gx = (u, v) => (u - 0.5) * 2 * lerp(0.35, 0.385, v);
  front('gloss', (u, v) => { const x = gx(u, v); return [x, lerp(gB(x), gT(x), v)]; }, near ? 14 : 4, near ? 2 : 1, 0.005);
  if (lod < 2) for (const sx of SX) front(near ? BAR : 'silver', (u, v) => { const x = sx * lerp(0.07, 0.35, u); return [x, lerp(0.7, 0.688, u) + (v - 0.5) * lerp(0.021, 0.015, u)]; }, near ? 6 : 2, 1, 0.013);
  const oval = (fn, y, rx, ry, off, seg) => { const p0 = fn(0, y), s = fn === F ? -1 : 1, at = (m, k, o) => { const [t, a] = mat(m); patch(t, (u, v) => { const q = -Math.cos(u * Math.PI); return [q * rx * k, y + (v * 2 - 1) * Math.sqrt(Math.max(0.004, 1 - q * q)) * ry * k, p0[2] + s * (o - Math.abs(q) * 0.006)]; }, seg, 1, 0, a, fn === F ? nF : nR); }; at('chrome', 1, off); at('#10161f', 0.85, off + 0.003); };
  if (near) oval(F, 0.697, 0.09, 0.04, 0.022, 12);
  // פתח תחתון: טרפז רחב באמצע, ומשני צדיו משולשים כהים; ביניהם עמודים אלכסוניים בצבע הרכב
  const lT = 0.578, lB = 0.292, lw = (v) => lerp(0.203, 0.258, v);
  front('gloss', (u, v) => [(u - 0.5) * 2 * lw(v), lerp(lB, lT, v)], near ? 10 : 3, near ? 3 : 1, 0.004);
  if (near) for (const y of [0.318, 0.348, 0.378, 0.408]) front(SLAT, (u, v) => [(u - 0.5) * 1.8 * lw((y - lB) / (lT - lB)), y + (v - 0.5) * 0.011], 8, 1, 0.011);
  const tri = { lo: [[0.28, 0.296, 0.026], [0.566, 0.332, 0.115]], hi: [[0.326, 0.56, 0.042], [0.373, 0.543, 0.052], [0.447, 0.488, 0.066], [0.52, 0.419, 0.091], [0.576, 0.35, 0.118]] };
  for (const sx of SX) {
    const q = (e) => (u, v) => { const t = u, a = [lerp(0.283, 0.572, t), lerp(0.297, 0.338, t)], b = run(tri.hi)(t), p = [lerp(a[0], b[0], v), lerp(a[1], b[1], v)]; return [sx * p[0], p[1] + e]; };
    front('gloss', q(0), near ? 7 : 2, near ? 3 : 1, 0.004);
    if (near) for (const k of [0.16, 0.32, 0.48, 0.64, 0.8]) front(SLAT, (u, v) => { const y = lerp(0.31, 0.545, k), xi = lerp(0.305, 0.335, k), xo = lerp(0.556, 0.36, k); return [sx * lerp(xi, xo, u), y + (v - 0.5) * 0.009]; }, 4, 1, 0.011);
    // פנס ערפל עגול בתוך שקע כהה
    if (lod < 2) { const f = (rx, ry, m, off, n) => { const [t, a] = mat(m); patch(t, (u, v) => { const q = -Math.cos(u * Math.PI), y = (v * 2 - 1) * Math.sqrt(Math.max(0.004, 1 - q * q)); return snap([0.752 + q * rx * 0.62, 0.411 + y * ry, 0.272 + q * rx * 0.78], sx); }, n, 1, off + up, a, n1(sx)); }; f(0.07, 0.049, near ? '#050505' : 'gloss', 0.004, near ? 10 : 4); if (near) { f(0.036, 0.034, '#141517', 0.01, 8); f(0.018, 0.017, '#5a5f64', 0.014, 6); } }
    // חריץ דק בשפה התחתונה
  }
  if (near) { // שפה לבנה בולטת בתחתית ומעליה חריץ, ושני עמודים מעוגלים בין הפתחים; תפר מכסה המנוע מהסבכה אל הפנס
    front('gloss', (u, v) => [(u - 0.5) * 2 * 0.2, 0.264 + v * 0.013], 6, 1, 0.006);
    const lip = [-0.5, -0.24, 0, 0.24, 0.5].map((x) => { const p = F(x, 0.243); return [p[0], p[1], p[2] + (Math.abs(x) > 0.4 ? 0.012 : -0.004)]; }); B.shell.sweep(lip, lip.map((_, i) => [i % 4 ? 0.013 : 0.004, i % 4 ? 0.022 : 0.006, 3]), paint, { seg: 6, ref: [0, 1, 0] });
    for (const sx of SX) {
      const q = [[0.232, 0.3], [0.253, 0.44], [0.292, 0.57]].map(([x, y]) => { const p = F(sx * x, y); return [p[0], p[1], p[2] + 0.004]; }); B.shell.sweep(q, [[0.02, 0.016, 3], [0.019, 0.017, 3], [0.024, 0.012, 3]], paint, { seg: 6, ref: [1, 0, 0] });
      front('gloss', (u, v) => [sx * lerp(0.375, 0.452, u), lerp(0.726, 0.713, u) + v * 0.005], 2, 1, 0.004);
      B.detail.box(sx * 0.27, T(0.775, 0.27)[1] + 0.006, z(0.775), 0.035, 0.012, 0.02, A.black); // מתזי המגבים
    }
  }
  // ---------- פנסים ראשיים: עדשה שקופה גדולה, מחזיר כרום, שתי נורות ----------
  for (const sx of SX) {
    const n = n1(sx), lo = run(K.headLo), hi = run(K.headHi), at = (u, v) => { const p = lo(u), q = hi(u); return [0, 1, 2].map((k) => lerp(p[k], q[k], v)); };
    if (!near) { ruled({ c: lin('#4d5257'), mr: [0.3, 0.1], g: LG.head }, K.headLo, K.headHi, lod === 2 ? 2 : 5, 1, 0.004, sx, n); continue; }
    { const [t, a] = mat('gloss'), P = run(K.headLo); patch(t, (u, v) => { const p = P(u); return snap([p[0], p[1] - lerp(0.006 * Math.min(1, 6 * u, 6 * (1 - u)) + 0.001, -0.003, v), p[2]], sx); }, 11, 1, 0.007, a, n); } ruled('lens', K.headLo, K.headHi, 14, 2, 0.009, sx, n); line(RIM, K.headHi.map(([x, y, d]) => [x, y - 0.008, d]), 0.005, 8, 0.015, sx, n); line(RIM, K.headLo.map(([x, y, d]) => [x, y + 0.007, d]), 0.005, 8, 0.015, sx, n); line('#060606', K.headHi, 0.007, 8, 0.013, sx, n);
    
    // שכבות, מלמטה למעלה: בית כהה לנורה הראשית ולאיתות, שפה בהירה מעליהם, להב כרום ביניהם, ונורות
    ruled(REF, K.hMainLo, K.hMainHi, 6, 2, 0.022, sx, n); ruled(REF, K.hDipLo, K.hDipHi, 3, 1, 0.022, sx, n);
    ruled(BAR, K.hWedLo, K.hWedHi, 5, 1, 0.025, sx, n);
    ruled({ ...amber(sx), c: lin('#7d5a35') }, K.hAmbLo, K.hAmbHi, 3, 1, 0.018, sx, n); line('#34373a', [[0.798, 0.815, 0.41], [0.815, 0.78, 0.365], [0.811, 0.742, 0.338]], 0.009, 3, 0.026, sx, n);
    const lampAt = (c, r, m, off, seg) => { const p = snap(c, sx), [t, a] = mat(m), q = [n[0], 0.05, n[2]], l = Math.hypot(...q); disc(t, p.map((x, i) => x + (q[i] / l) * off), q, r, a, seg); };
    lampAt(K_MAIN, 0.05, BAR, 0.038, 12); lampAt(K_MAIN, 0.04, '#2b2d30', 0.04, 12); lampAt(K_MAIN, 0.033, 'head', 0.043, 12);
    const p = snap(K_MAIN, sx); h.glows.push({ p: [p[0] + n[0] * 0.03, p[1], p[2] + n[2] * 0.03], n: nF, size: 0.4, g: LG.head, col: '#fff3dc' });
  }
  if (near) for (const sx of SX) line('gloss', [[0.852, 0.752, 0.46], [0.88, 0.677, 0.565], [0.886, 0.6, 0.65]], 0.005, 5, 0.003, sx, side(sx)); // תפר הפגוש אל הקשת
  if (near) for (const sx of SX) line(SEAM, [[0.826, 0.862, 0.615], [0.845, 0.885, 0.79], [0.835, 0.908, 0.985]], 0.005, 6, 0.006, sx, side(sx)); // קו מכסה המנוע, מהפנס אל השמשה

  // קפלים: שתי פאות שנפגשות בקו חד. P — הקו, lo/hi — כמה הפאה יורדת ועולה ממנו, o — הבליטה
  const fold = (P, lo, hi, o, nu, dn, up2, dir) => { const a = run(P), at = (u, e, k) => { const p = a(u), f = Math.max(0.05, Math.min(1, u * 4, (1 - u) * 4)), q = dir(p, e * f); return q(k * f); }; const c = [dn, up2].map((m) => ({ ...paint, c: [m, m, m] }));
    for (const [e, i] of [[-lo, 0], [hi, 1]]) for (const sx of SX) patch(B.shell, (u, v) => at(u, e * (1 - v), v * o)(sx), nu, 1, 0.0015, c[i], P[0][3] ? [0, 1, 0] : side(sx)); };
  if (near) {
    const sideDir = (p, e) => (k) => (sx) => { const q = SD(p[2], p[1] + e, sx); return [q[0] + sx * k, q[1], q[2]]; };
    fold([[0, 0.808, 1.02], [0, 0.878, 2.2], [0, 0.94, 3.2], [0, 0.972, 3.8]], 0.055, 0.028, 0.02, 11, 0.84, 1, sideDir);
    fold([[0, 0.352, 1.36], [0, 0.378, 2.2], [0, 0.44, 3.02]], 0.014, 0.05, 0.017, 9, 0.82, 0.97, sideDir);
    fold([[0.46, 0, 0.2, 1], [0.55, 0, 0.55, 1], [0.64, 0, 0.98, 1]], 0.03, 0.05, 0.007, 7, 0.96, 1, (p, e) => (k) => (sx) => { const q = T(p[2], sx * (p[0] + e)); return [q[0], q[1] + k, q[2]]; });
  }
  // ---------- חלונות הצד: הקצה האחורי נסגר בקשת ----------
  const arc = [[0.77, 1.092, 3.7], [0.738, 1.112, 3.86], [0.729, 1.124, 3.95], [0.712, 1.145, 3.985], [0.705, 1.17, 3.99], [0.701, 1.195, 3.976], [0.698, 1.24, 3.92], [0.692, 1.296, 3.832], [0.691, 1.325, 3.76], [0.695, 1.35, 3.6], [0.68, 1.375, 3.3], [0.64, 1.388, 2.73], [0.628, 1.382, 2.3], [0.63, 1.345, 1.97]];
  const out = [[0.76, 1.066, 3.7], [0.75, 1.07, 3.86], [0.74, 1.075, 3.98], [0.72, 1.095, 4.035], [0.7, 1.17, 4.035], [0.7, 1.21, 4.03], [0.68, 1.28, 3.99], [0.64, 1.365, 3.97], [0.63, 1.405, 3.935], [0.62, 1.395, 3.62], [0.62, 1.408, 3.3], [0.62, 1.41, 2.73], [0.62, 1.405, 2.3], [0.62, 1.38, 1.97]];
  for (const sx of SX) {
    const [t, a] = mat('paint'), p0 = arc.map((p) => p), q0 = out, L0 = run2(p0), H0 = run2(q0);
    patch(t, (u, v) => { const p = L0(u), q = H0(u); return SD(lerp(p[2], q[2], v), lerp(p[1], q[1], v), sx); }, near ? 14 : lod === 1 ? 6 : 3, near ? 2 : 1, 0.005 + up, a, side(sx));
    if (lod < 2) { const [g, b] = mat('gloss'), t0 = [[3.915, 1.12], [3.95, 1.128], [3.985, 1.148], [3.99, 1.17], [3.976, 1.195], [3.94, 1.225], [3.915, 1.25]], Q = run(t0.map(([d, y]) => [0, y, d])); patch(g, (u, v) => { const q = Q(u); return SD(lerp(3.915, q[2], v), q[1], sx); }, near ? 6 : 3, 1, 0.003 + up, b, side(sx)); } // קצה החלון
    if (near) { const [g, b] = mat(MATTE); patch(g, (u, v) => { const w0 = lerp(0.07, 1, u), p = L0(w0), q = H0(w0), l = Math.hypot(q[2] - p[2], q[1] - p[1]) || 1, w = -0.02 * v; return SD(p[2] + ((q[2] - p[2]) / l) * w, p[1] + ((q[1] - p[1]) / l) * w, sx); }, 12, 1, 0.0055, b, side(sx)); }
  }
  // עמודים שחורים בין החלונות (נחתכים בקו הדלתות ונפתחים איתן)
  if (lod < 2) for (const sx of SX) { const [t, a] = mat(near ? MATTE : 'trim'); for (const [b0, b1, t0, t1, y0, yT] of [[2.395, 2.495, 2.4, 2.49, 0.985, 1.372], [3.4, 3.475, 3.545, 3.6, 1.064, 1.345]]) patch(t, (u, v) => SD(lerp(lerp(b0, t0, v), lerp(b1, t1, v), u), lerp(y0, yT, v), sx), 1, near ? 3 : 1, 0.011 + up, a, side(sx)); }
  // ---------- אחור ----------
  if (near) { const y = topAt(3.8), P = [[0, y - 0.005, z(3.79)], [0, y + 0.014, z(3.805)], [0, y + 0.165, z(3.905)]]; B.detail.sweep(P, [[0.014, 0.018, 3], [0.005, 0.005, 3], [0.0035, 0.0035, 3]], A.black, { seg: 5, ref: [0, 0, 1] }); } // אנטנת מוט קצרה
  const lid = h.onLid || ((f) => f());
  lid(() => {
    // השמשה הרחבה: זכוכית כהה עד הצדדים, ומסגרת
    const gT2 = 1.35, side2 = (v) => lerp(0.61, 0.512, v);
    const edge = [[0, 1.036, 4.414], [0.371, 1.038, 4.358], [0.467, 1.062, 4.334], [0.55, 1.092, 4.28], [0.572, 1.13, 4.235]], top = [[0, 1.35, 4.23], [0.2, 1.35, 4.22], [0.36, 1.348, 4.2], [0.46, 1.342, 4.06], [0.53, 1.31, 4.0]];
    const E = run2(edge), P = run2(top), [t, a] = mat('#070707'); void gT2; void side2;
    patch(t, (u, v) => { const w = Math.abs(u - 0.5) * 2, sx = u < 0.5 ? -1 : 1, p = E(w), q = P(w), bulge = Math.sin(Math.PI * v) * 0.004 * w, x = lerp(p[0], q[0], v) + bulge, y = lerp(p[1], q[1], v); return w > 0.72 ? snap([x, y, lerp(p[2], q[2], v)], sx) : R(sx * x, y); }, near ? 12 : 4, near ? 3 : 1, 0.012 + up, a, nR);
    if (!near) return;
    // ספוילר הגג בצבע הרכב, ובו פנס הבלימה השלישי
    const sp = (u) => (u - 0.5) * 2, X = 0.565, top3 = (x) => 1.418 * kh - 0.045 * Math.abs(x / X) ** 3, zE = (x) => 4.2 - 0.19 * (x / X) ** 2, D0 = 3.9, TX = (x) => T(D0, Math.max(-0.52, Math.min(0.52, x)));
    const [ps, pa] = mat('paint');
    patch(ps, (u, v) => { const x = sp(u) * X, a0 = TX(x), y = top3(x); return [x, lerp(a0[1] + 0.004, y, v * v), lerp(z(D0), z(zE(x)), v)]; }, 10, 3, 0, pa, [0, 1, 0]);
    patch(ps, (u, v) => { const x = sp(u) * X, y = top3(x); return [x, lerp(y, y - 0.05, v), z(zE(x)) - v * 0.008]; }, 12, 1, 0, pa, nR);
    patch(B.detail, (u, v) => { const x = sp(u) * X, y = top3(x); return [x, y - 0.05 + v * 0.004, z(zE(x)) - 0.008 - v * 0.08]; }, 8, 1, 0, A.black, [0, -1, 0]);
    for (const sx of SX) patch(ps, (u, v) => { const x = sx * X, y0 = lerp(TX(x)[1], top3(X), u); return [x, y0 - v * lerp(0.05, 0.055, u), lerp(z(D0), z(zE(X)), u)]; }, 2, 1, 0, pa, side(sx));
    patch(B.detail, (u, v) => { const x = sp(u) * lerp(0.178, 0.168, v), y = lerp(1.35, 1.402, v); return [x, y + 0.006 * (1 - (2 * u - 1) ** 6), z(zE(x)) + 0.006 - v * 0.004]; }, 6, 1, 0, A.gloss, nR);
    patch(B.lights, (u, v) => { const x = sp(u) * 0.14, y = lerp(1.37, 1.396, v); return [x, y, z(zE(x)) + 0.0085]; }, 6, 1, 0, LAMP.stop, nR);
    // אנטנה קטנה בקצה הגג, ומגב
    const w0 = R(0.01, 1.08), w1 = R(0.35, 1.098); B.detail.sweep([[w0[0], w0[1], w0[2] + 0.03], [0.14, 1.103, R(0.14, 1.103)[2] + 0.03], [w1[0], w1[1], w1[2] + 0.02]], [[0.018, 0.012, 3], [0.013, 0.01, 3], [0.006, 0.006, 3]], A.black, { seg: 6 });
    // סמל וקו עדין מעליה
    { const P = (x, y) => [x, y * kh, z(4.442 - (y - 0.765) * 0.041)], q = (x0, x1, y0, y1) => patch(B.detail, (u, v) => P(lerp(x0, x1, u), lerp(y0, y1, v)), 1, 1, 0, A.black, nR); q(-0.276, 0.276, 0.752, 0.766); q(-0.276, 0.276, 0.874, 0.888); q(-0.276, -0.259, 0.766, 0.874); q(0.259, 0.276, 0.766, 0.874); }
    oval(R, 0.942, 0.078, 0.031, 0.037, 12);
    { const X0 = 0.27, b = R(0, 0.952)[2] - R(X0, 0.952)[2]; patch(B.shell, (u, v) => { const x = (u - 0.5) * 0.84, y = lerp(0.955, 1.03, v), a = Math.abs(x), q = R(Math.max(a, X0), y); return [x, q[1], q[2] + b * Math.max(0, 1 - (a / X0) ** 2)]; }, 8, 2, 0.007, paint, nR); } // הפח שבין השמשה לסמל: חלק, בלי השקע של הרשת
    // שקע הלוחית: שפה בולטת מעליה, ודפנות מוצלות סביבה
    { const q = (sh, x0, x1, X0, X1, y0, y1, o0, o1, w) => patch(B.shell, (u, v) => { const x = lerp(lerp(x0, X0, v), lerp(x1, X1, v), u), y = lerp(y0, y1, v), r = R(x, y); return [r[0], r[1], r[2] + lerp(o0, o1, v)]; }, 6, 1, 0.003, sh, w), dk = { ...paint, c: [0.7, 0.7, 0.71] }, md = { ...paint, c: [0.86, 0.86, 0.87] };
      q(dk, -0.3, 0.3, -0.34, 0.34, 0.888, 0.903, 0.004, 0.022, nR); q(paint, -0.34, 0.34, -0.36, 0.36, 0.903, 0.93, 0.022, 0, nR);
      // דפנות ותחתית: משטח אחד ישר מהמסגרת אל הפח
      const zf = (y) => z(4.44 - (y - 0.765) * 0.041), out = (x, y) => { const r = R(x, y); return [r[0], r[1], r[2] + 0.003]; }, flat = (a, b, c, d, w) => patch(B.shell, (u, v) => [0, 1, 2].map((k) => lerp(lerp(a[k], b[k], u), lerp(c[k], d[k], u), v)), 1, 1, 0, md, w);
      for (const sx of SX) flat([sx * 0.274, 0.752 * kh, zf(0.752)], out(sx * 0.335, 0.735), [sx * 0.274, 0.888 * kh, zf(0.888)], out(sx * 0.32, 0.895), nR);
      flat(out(-0.335, 0.735), out(0.335, 0.735), [-0.274, 0.752 * kh, zf(0.752)], [0.274, 0.752 * kh, zf(0.752)], nR); }
  });
  // פנס אחורי: אדום מסביב, פס בהיר באמצע
  const WI = [[0.452, 0.957, 4.373], [0.548, 0.994, 4.336], [0.621, 1.006, 4.28]], WIb = [[0.452, 0.953, 4.373], [0.548, 0.958, 4.336], [0.636, 0.964, 4.302]], WO = [[0.632, 1.011, 4.269], [0.701, 1.026, 4.216], [0.765, 1.012, 4.105]], WOb = [[0.658, 0.962, 4.292], [0.74, 0.968, 4.211], [0.77, 0.985, 4.13]];
  const TLa = [[0.392, 0.904, 4.4], [0.46, 0.94, 4.37], [0.66, 0.95, 4.3], [0.745, 0.955, 4.215], [0.786, 0.95, 4.11]], TLb = [[0.39, 0.898, 4.4], [0.465, 0.874, 4.394], [0.667, 0.877, 4.333], [0.74, 0.871, 4.239], [0.786, 0.866, 4.12]];
  for (const sx of SX) {
    const n = n2(sx);
    ruled('tail', K.tailLo, K.tailHi, near ? 12 : lod === 1 ? 6 : 3, near ? 2 : 1, 0.014, sx, n);
    if (lod < 2) { ruled(near ? CLEAR : 'rev', WIb, WI, near ? 5 : 1, 1, 0.02, sx, n); ruled(near ? CLEAR : 'rev', WOb, WO, near ? 5 : 1, 1, 0.02, sx, n); }
    if (near) {
      const bulb = (c0, r, m, n, o = 0.036) => { const c = snap(c0, sx), [t, a] = mat(m); disc(t, [c[0] + n[0] * o, c[1], c[2] + n[2] * o], n, r, a, 8); }; bulb([0.55, 0.975, 4.33], 0.02, 'rev', n);
      ruled({ c: lin('#8e0a11'), mr: [0, 0.1], g: LG.tail }, TLb, TLa, 10, 1, 0.026, sx, n); // החדר התחתון, כהה יותר
      line('gloss', K.seamR.slice(0, 2), 0.008, 3, 0.031, sx, n);
      { const Q = run(K.seamR.slice(1)); rear(SEAM, (u, v) => { const p = Q(u); return [sx * (p[0] + (v - 0.5) * 0.006), p[1]]; }, 6, 1, 0.006); } line(SEAM, K.bs, 0.005, 7, 0.004, sx, side(sx));
      const p = snap([0.7, 0.94, 4.25], sx); h.glows.push({ p: [p[0] + sx * 0.02, p[1], p[2] + 0.03], n: nR, size: 0.32, g: LG.tail, col: '#ff2a20' });
    }
    // פגוש תחתון שחור, לא צבוע, ובו מחזיר אור נמוך
    const top0 = near ? K.bump : [[-0.12, 0.537, 4.52], ...K.bump.slice(1)], bot = top0.map(([x, , d]) => [Math.min(x, 0.84), Math.max(S.yb(Math.min(d, 4.5)) - 0.012, 0.25), d]);
    if (!near) ruled('trim', bot, top0, lod === 1 ? 6 : 4, 1, 0.05, sx, n);
    else { // השפה העליונה צמודה לפח, והבליטה גדלה כלפי מטה
      const lo = run(bot), hi = run(top0), at = (u, v) => { const p = lo(u), q = hi(u); return snap([0, 1, 2].map((k) => lerp(p[k], q[k], v)), sx); };
      patch(B.detail, (u, v) => { const s = at(u, v), a = at(Math.max(0, u - 0.04), v), b = at(Math.min(1, u + 0.04), v), tx = sx * (b[0] - a[0]), td = b[2] - a[2], l = Math.hypot(tx, td) || 1, o = 0.026 * (1 - v ** 3); return [s[0] - (sx * td * o) / l, s[1], s[2] + (tx * o) / l]; }, 11, 3, 0.004, PLASTIC, n);
    }
    if (near) { ruled({ c: lin('#a3141a'), mr: [0.2, 0.25], g: 0, refl: 1 }.refl ? '#c4161e' : 'tail', [[0.64, 0.352, 4.45], [0.728, 0.336, 4.33]], [[0.63, 0.393, 4.465], [0.69, 0.388, 4.41], [0.731, 0.346, 4.335]], 2, 1, 0.052, sx, n); }
    if (near) { // מדרגה בפגוש: מדף צר שתופס אור, ומתחתיו פאה כהה
      const P = run([[-0.03, 0.452, 4.53], [0.4, 0.452, 4.5], [0.6, 0.448, 4.43], [0.7, 0.44, 4.36]]), pt = (u, dy, o) => { const p = P(u), q = P(Math.min(1, u + 0.03)), r0 = P(Math.max(0, u - 0.03)), tx = q[0] - r0[0], td = q[2] - r0[2], l = Math.hypot(tx, td) || 1, s = snap([p[0], p[1] + dy, p[2]], sx), f = 0.008 + (o + 0.02) * Math.min(1, (1 - u) * 6); return [s[0] - (sx * td * f) / l, s[1], s[2] + (tx * f) / l]; };
      patch(B.detail, (u, v) => pt(u, 0.02 * (1 - v), 0.02 * v), 9, 1, 0, { c: lin('#292b2e'), mr: [0, 0.9] }, [0, 0.7, 0.7]); patch(B.detail, (u, v) => pt(u, -0.028 * v, 0.02 * (1 - v)), 9, 1, 0, A.black, n);
    }
    // סף שחור בין הגלגלים: עולה מעט לאחור
    { const [t, a] = mat('trim'); patch(t, (u, v) => { const d = lerp(1.27, 3.15, u); return SD(d, lerp(S.yb(d) + 0.006, lerp(0.247, 0.335, u), v), sx); }, near ? 8 : 2, 1, 0.005 + up, a, side(sx)); }
    if (!near) continue;
    // מכסה דלק עגול (ימין)
    if (sx > 0) { const [t, a] = mat(SEAM); patch(t, (u, v) => { const g = u * Math.PI * 2, r = 0.083 + v * 0.004; return SD(3.828 + Math.cos(g) * r * 0.86, 0.871 + Math.sin(g) * r, 1); }, 24, 1, 0.003, a, side(1)); }
    // ידיות בצבע הרכב, עם שקע
    for (const [d, y, code] of [[2.235, 0.842, 1], [3.195, 0.902, 4]]) {
      const from = nowAt(B), f = (w, t, o) => (u, v) => SD(d + (u - 0.5) * w, y + o + (v - 0.5) * t, sx);
      patch(B.shell, f(0.1, 0.06, -0.008), 3, 2, 0.003, CUP, side(sx));
      const a = SD(d - 0.09, y, sx), b = SD(d + 0.085, y + 0.004, sx); B.shell.sweep([[a[0] + sx * 0.012, a[1], a[2]], [(a[0] + b[0]) / 2 + sx * 0.03, y + 0.004, (a[2] + b[2]) / 2], [b[0] + sx * 0.014, b[1], b[2]]], [[0.011, 0.011, 3], [0.015, 0.012, 3], [0.013, 0.012, 3]], paint, { seg: 8, cap0: true, cap1: true });
      markDoor(B, from, code + (sx > 0 ? 1 : 0));
    }
    // מראה: כיפה מעוגלת בצבע הרכב, בסיס שחור
    {
      const from = nowAt(B), p = SD(1.45, 0.96, sx), y = 1.03, x0 = p[0] + sx * 0.05, c = z(1.515);
      B.shell.sweep([[x0, y - 0.004, c], [x0 + sx * 0.05, y, c], [x0 + sx * 0.14, y + 0.002, c + 0.01], [x0 + sx * 0.18, y, c + 0.024]], [[0.052, 0.062, 3], [0.063, 0.074, 3], [0.06, 0.07, 3], [0.05, 0.056, 3]], paint, { seg: 12, cap0: 'flat', cap1: true, ref: [0, 1, 0] });
      B.detail.sweep([[p[0] - sx * 0.02, 0.955, c + 0.02], [x0 + sx * 0.04, 0.985, c + 0.015], [x0 + sx * 0.15, 0.984, c + 0.02]], [[0.03, 0.085, 3], [0.022, 0.06, 3], [0.012, 0.045, 3]], A.black, { seg: 6, ref: [0, 1, 0] });
      const q = (u, v) => [x0 + sx * (0.006 + u * 0.166), y - 0.05 + v * 0.1, c + 0.072 + u * 0.012]; patch(B.detail, q, 1, 1, 0.004, { c: lin('#2c343b'), mr: [0.4, 0.08] }, nR);
      markDoor(B, from, sx < 0 ? 1 : 2);
    }
    // מסילת גג שחורה: מוט רציף שנוגע בגג בשני הקצוות
    {
      const Pd = [1.98, 2.1, 2.4, 2.9, 3.4, 3.8, 3.945], lift = [0, 0.014, 0.029, 0.031, 0.029, 0.019, 0], q = Pd.map((d, i) => { const s = S.section(d * kl).pts[18]; return [sx * (s[0] - 0.015), s[1] + lift[i], z(d)]; });
      B.detail.sweep(q, q.map(() => [0.017, 0.014, 3]), A.black, { seg: 6 });
    }
  }
}
const K_MAIN = [0.758, 0.77, 0.306], K_DIP = [0.575, 0.692, 0.128];
// כמו run, אבל לפי מספר הנקודה — לשני קווים שמתאימים נקודה לנקודה
function run2(P) { const n = P.length - 1; return (u) => { const q = Math.min(n - 1e-6, u * n), i = Math.floor(q), t = q - i; return [0, 1, 2].map((k) => lerp(P[i][k], P[i + 1][k], t)); }; }

// צלחת גלגל כסופה: שמונה עלי כותרת רחבים, חריצים צרים וכהים ביניהם, מרכז קטן וכהה וחורים קטנים בשפה
const SILVER = { c: [0.62, 0.6, 0.565], mr: [0.3, 0.36] }, sh8 = (m) => ({ c: m.c.map((x) => x * 0.72), mr: m.mr }); // כסוף ניטרלי, מעט חם
export const OWN_RIMS = (FIN) => ({
  ...RIMS85(FIN),
  a_wagon: { dark: 0.42, ar: 0.69, lip: 0.8, tyre: 'road', cover: 'plate8', lipF: sh8(SILVER), lugs: 5, draw(k) {
    const { B, rIn, xl, seg, lv, lathe, quadF, P3, sh, ao, MET, TAU } = k, X = (r) => xl - 0.004 + 0.018 * (1 - (r / rIn) ** 2), s = sh(SILVER, 0.8);
    lathe(B, [[rIn, X(rIn) - 0.004], [rIn * 0.95, X(rIn * 0.95)], [rIn * 0.6, X(rIn * 0.6)], [rIn * 0.15, X(rIn * 0.15)], [rIn * 0.12, X(0) - 0.003], [0, X(0) - 0.002]], lv ? 12 : seg, [ao(s, 0.75, 1.05), s, sh(s, 1.05), MET.hole, sh(MET.hole, 2)]);
    if (lv === 2) return;
    const q4 = (P, m, e) => quadF(B, P.map(([r, w, a]) => P3(X(r * rIn) + e, r * rIn, a + w / r)), m, [1, 0, 0]);
    for (let i = 0; i < 8; i++) {
      const a = ((i + 0.5) / 8) * TAU;
      // חריץ צר בין שני עלים: שפה בהירה בצד אחד, מוצלת בשני, ובאמצע שחור
      if (!lv) { q4([[0.31, 0, a], [0.66, 0.1, a], [0.66, 0.185, a], [0.31, 0.055, a]], sh(s, 1.3), 0.0045); q4([[0.66, 0.1, a], [0.955, 0.08, a], [0.955, 0.15, a], [0.66, 0.185, a]], sh(s, 1.3), 0.0045); q4([[0.33, -0.045, a], [0.94, -0.13, a], [0.95, -0.07, a], [0.33, 0, a]], sh(s, 0.5), 0.0045); }
      q4([[0.34, -0.026, a], [0.34, 0.026, a], [0.68, 0.112, a], [0.68, -0.112, a]], MET.hole, 0.007); q4([[0.68, -0.112, a], [0.68, 0.112, a], [0.955, 0.085, a], [0.955, -0.085, a]], MET.hole, 0.007);
      if (!lv) q4([[0.885, -0.045, a + TAU / 16], [0.885, 0.045, a + TAU / 16], [0.925, 0.035, a + TAU / 16], [0.925, -0.035, a + TAU / 16]], MET.hole, 0.007); // חור קטן בראש העלה
    }
  } },
});
