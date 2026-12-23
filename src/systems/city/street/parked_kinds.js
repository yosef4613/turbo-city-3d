// (r4-gfx-streets) דגמי המכוניות החונות: נבנים מהחתכים שנאפו מהרכבים האמיתיים (parked_data.js, tools/bake_parked.mjs), כך שהצללית
// זהה לרכב שמחליף אותם כשפוגעים בהם. קדימה = −z. גרסה קרובה (~250 משולשים: גוף, חלונות, קורות, דלתות, פנסים, לוחיות, גלגלים)
// ורחוקה (~70). הגוף — K.CARPAINT (צבע המופע), הזכוכית — K.CARGLASS (street/shader.js).
import { col } from '../geo.js';
import { K } from '../materials.js';
import { Fb } from './furniture_kinds.js';
import { CARS } from './parked_data.js';

const PAINT = [K.CARPAINT, 0, 3, 0], GLASS = [K.CARGLASS, 0, 3, 0], PL = [K.PLAIN, 0, 3, 0];
const g3 = (v) => [v, v, v];
const DARK = g3(0.012), RUB = g3(0.014), HUB = g3(0.34), PLATE = col('#F2C21B'), HEAD = g3(0.72), TAIL = col('#A3130F'), NAVY = col('#14305E'), GL = [0.010, 0.013, 0.017];

// חתכים נקיים: חלון אמיתי רק בתא הנוסעים; near — כל החתכים, far — רק נקודות השבירה
function sections(c, tol) {
  const S = c.sec.map(([z, b, be, w, t, x0, x1, x2]) => {
    const win = w - be > 0.14 && be > c.H * 0.42 && t > c.H * 0.72;
    return { z, b, be: win ? be : t, w: win ? w : t, t, x0: Math.max(x0, c.W * 0.4), x1: win ? x1 : x0, x2: win ? x2 : x0, win };
  });
  const keep = S.map((s, i) => i === 0 || i === S.length - 1 || s.win !== S[i - 1].win || s.win !== S[i + 1].win);
  const dp = (a, b) => {
    let m = -1, d = tol;
    for (let k = a + 1; k < b; k++) { const f = (S[k].z - S[a].z) / (S[b].z - S[a].z), e = Math.max(Math.abs(S[k].t - S[a].t - (S[b].t - S[a].t) * f), Math.abs(S[k].x0 - S[a].x0 - (S[b].x0 - S[a].x0) * f)); if (e > d) { d = e; m = k; } }
    if (m > 0) { keep[m] = true; dp(a, m); dp(m, b); }
  };
  dp(0, S.length - 1);
  return S.filter((s, i) => keep[i]);
}

function car(b, type, near) {
  const c = CARS[type], S = sections(c, near ? 0.03 : 0.07), turbo = type.startsWith('turbo');
  const L2 = c.L / 2, sill = S[0].b + 0.16, W1 = g3(1), W8 = g3(0.72);
  const v = (s, x, y, z) => [s * x, y, z];
  for (let i = 0; i + 1 < S.length; i++) {
    const p = S[i], q = S[i + 1], win = p.win && q.win, half = !win && (p.win || q.win);
    for (const s of [1, -1]) {
      const n = [s, 0, 0];
      if (near) {
        b.q(v(s, p.x0 - 0.05, p.b, p.z), v(s, q.x0 - 0.05, q.b, q.z), v(s, q.x0, sill, q.z), v(s, p.x0, sill, p.z), [s, -0.35, 0], g3(0.03), null, PL);
        b.q(v(s, p.x0, sill, p.z), v(s, q.x0, sill, q.z), v(s, q.x0, Math.max(sill, q.be), q.z), v(s, p.x0, Math.max(sill, p.be), p.z), n, W1, null, PAINT);
      } else b.q(v(s, p.x0, p.b, p.z), v(s, q.x0, q.b, q.z), v(s, q.x0, q.be, q.z), v(s, p.x0, p.be, p.z), n, g3(0.9), null, PAINT);
      // פס החלונות (ובקצוות התא — משולש הקורה)
      if (win || half) b.q(v(s, p.x0, p.be, p.z), v(s, q.x0, q.be, q.z), v(s, q.x1, q.w, q.z), v(s, p.x1, p.w, p.z), [s, 0.4, 0], win ? GL : W8, null, win ? GLASS : PAINT);
      if (near && win) b.q(v(s, p.x1, p.w, p.z), v(s, q.x1, q.w, q.z), v(s, q.x2, q.t, q.z), v(s, p.x2, p.t, p.z), [s, 0.5, 0], W8, null, PAINT);
    }
    // למעלה: מכסה / גג / שמשה (משטח משופע ליד החלונות)
    const sl = Math.abs(q.t - p.t) / Math.max(0.05, q.z - p.z), ws = sl > 0.3 && Math.max(p.t, q.t) > c.H * 0.7 && Math.min(p.t, q.t) > c.H * 0.5;
    b.q(v(-1, p.x2, p.t, p.z), v(1, p.x2, p.t, p.z), v(1, q.x2, q.t, q.z), v(-1, q.x2, q.t, q.z), [0, 1, (p.t - q.t) * 0.6], ws ? GL : W1, null, ws ? GLASS : PAINT);
  }
  // חזית ואחור: פגוש כהה, גוף, ופנסים
  for (const e of [-1, 1]) {
    const p = e < 0 ? S[0] : S[S.length - 1], x = p.x0, z = p.z, n = [0, 0, e], m = Math.min(sill + 0.12, p.t - 0.1);
    const Q = (x0, x1, y0, y1, dz, k, par = PL) => b.q([x0, y0, z + e * dz], [x1, y0, z + e * dz], [x1, y1, z + e * dz], [x0, y1, z + e * dz], n, k, null, par);
    if (near) Q(-x, x, p.b, m, 0, g3(0.035));
    Q(-x, x, near ? m : p.b, p.t, 0, W1, PAINT);
    const tall = p.t > c.H * 0.7, yl = tall ? c.H * 0.42 : Math.max(m + 0.04, p.t - 0.26), yh = tall ? yl + 0.3 : Math.max(yl + 0.1, p.t - 0.08);
    if (tall) Q(-x + 0.12, x - 0.12, c.H * 0.6, p.t - 0.14, 0.008, GL, GLASS); // דופן אחורית זקופה — חלון
    for (const s of [1, -1]) Q(s * (x - 0.03), s * (x - 0.42), yl, yh, 0.012, e < 0 ? HEAD : TAIL);
    if (near) { Q(-0.26, 0.26, Math.max(p.b + 0.05, m - 0.06), Math.max(p.b + 0.16, m + 0.05), 0.02, PLATE); if (e < 0) Q(-x + 0.5, x - 0.5, yl - 0.01, yh - 0.03, 0.01, DARK); }
  }
  // גלגלים
  for (const [wx, r, z] of c.wh) {
    const s = Math.sign(wx), xo = Math.max(...S.filter((q) => Math.abs(q.z - z) < 0.9).map((q) => q.x0), Math.abs(wx) + 0.08) + 0.012, P = (k, R, X) => { const a = (k + 0.5) * Math.PI / 4; return [s * X, r - Math.cos(a) * R, z + Math.sin(a) * R]; };
    if (!near) { b.q([s * xo, 0.01, z - r * 0.85], [s * xo, 0.01, z + r * 0.85], [s * xo, r * 1.8, z + r * 0.7], [s * xo, r * 1.8, z - r * 0.7], [s, 0, 0], RUB); continue; }
    for (const [R, X, k, N] of [[r, xo, RUB, 8], [r * 0.6, xo + 0.008, HUB, 8]]) for (let j = 1; j < N - 2; j += 2) b.q(P(0, R, X), P(j, R, X), P(j + 1, R, X), P(j + 2, R, X), [s, 0, 0], k);
    for (const j of [6, 7, 0]) b.q(P(j, r, xo - 0.2), P(j + 1, r, xo - 0.2), P(j + 1, r, xo), P(j, r, xo), [0, -Math.cos((j + 1) * Math.PI / 4), Math.sin((j + 1) * Math.PI / 4)], RUB);
  }
  // צל מגע מתחת לרכב
  b.q([-c.W / 2 - 0.02, 0.025, -L2 + 0.1], [c.W / 2 + 0.02, 0.025, -L2 + 0.1], [c.W / 2 + 0.02, 0.025, L2 - 0.1], [-c.W / 2 - 0.02, 0.025, L2 - 0.1], [0, 1, 0], g3(0.012));
  const cab = S.filter((s) => s.win);
  if (near && cab.length > 1) {
    const at = (z, f) => { let i = 0; while (i < S.length - 2 && S[i + 1].z < z) i++; const p = S[i], q = S[i + 1], t = Math.max(0, Math.min(1, (z - p.z) / (q.z - p.z || 1))); return p[f] + (q[f] - p[f]) * t; };
    const z0 = cab[0].z, z1 = cab[cab.length - 1].z, zm = z0 + (z1 - z0) * 0.46;
    for (const s of [1, -1]) {
      const strip = (z, w, y0, y1, xb, xt, k, par, o) => b.q([s * (xb + o), y0, z - w], [s * (xb + o), y0, z + w], [s * (xt + o), y1, z + w], [s * (xt + o), y1, z - w], [s, 0, 0], k, null, par);
      strip(zm, 0.045, at(zm, 'be'), at(zm, 'w'), at(zm, 'x0'), at(zm, 'x1'), W8, PAINT, 0.006);           // קורה אמצעית
      for (const z of [zm, z0 + 0.12]) strip(z, 0.008, sill + 0.05, at(z, 'be'), at(z, 'x0'), at(z, 'x0'), DARK, PL, 0.004); // חריצי דלת
      strip(zm - 0.16, 0.09, at(zm, 'be') - 0.13, at(zm, 'be') - 0.09, at(zm, 'x0'), at(zm, 'x0'), g3(0.1), PL, 0.01);  // ידית
      // מראה
      const mz = z0 + 0.3, mx = at(mz, 'x0'), my = at(mz, 'be');
      b.q([s * mx, my - 0.02, mz], [s * (mx + 0.17), my, mz], [s * (mx + 0.17), my + 0.13, mz], [s * mx, my + 0.13, mz], [0, 0, 1], g3(0.05));
      b.q([s * mx, my - 0.02, mz - 0.06], [s * (mx + 0.17), my, mz - 0.03], [s * (mx + 0.17), my + 0.13, mz - 0.03], [s * mx, my + 0.13, mz - 0.06], [0, 0, -1], W1, null, PAINT);
    }
  }
  // צי טורבו: פס כחול לאורך הצד; במונית — שלט על הגג
  if (turbo) {
    for (const s of [1, -1]) { const y = sill + 0.16, x = c.W / 2 + 0.004; b.q([s * x, y, -L2 * 0.42], [s * x, y, L2 * 0.42], [s * x, y + 0.14, L2 * 0.42], [s * x, y + 0.14, -L2 * 0.42], [s, 0, 0], NAVY); }
    if (type === 'turbo_taxi') b.box(0, c.H - 0.01, 0.05, 0.62, 0.16, 0.2, col('#F6F1DC'), near ? 'fblrt' : 'fb');
  }
}
export const CAR_TYPES = Object.keys(CARS);
export const carPart = (type, near, P) => { let b = null, i = 0; return [P((g) => { b = new Fb(g); car(b, type, near); b._w(); }, () => b.uv[i++])]; };
