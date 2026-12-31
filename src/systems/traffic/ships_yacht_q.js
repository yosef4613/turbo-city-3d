// תנועה — ארבע סירות הפנאי של הים והמרינה (r9-planes): cruiser — קטנה, תא נמוך, שמשה עוטפת ותא נהיגה פתוח; yacht — ספורטיבית,
// חרטום חד, חלונות גוף גדולים וגשר עליון נמוך עם קשת משוכה לאחור; yachtL — שלושה סיפונים בקווים עגולים, ג'קוזי וסירת עזר;
// sloop — מפרשית רחבה מאחור עם שני הגאים, קשת וביתן נמוך. הפרופורציות לפי דגמי חנות הסירות (vehicles/mesh_boats5_yacht.js).
// אותו פלט ואותו חומר כמו שאר הצי (createSB של ships_q.js). שלוש רמות: det 2 — הרשת הקרובה (שמשות וסיפון מהאטלס),
// det 1 — הסירה הקשורה במרינה (בלי אטלס; המפרשית של המרינה, sail, היא סירה אחרת ונשארת ב-ships_q.js), det 0 — השכבה הרחוקה. אורך, רוחב, גובה סיפון וקו מים — BOAT_T.
// ציר הבנייה כאן: x לאורך (+ לחרטום), w לרוחב, y למעלה; ב-three: ‏[w, y, ‎−x].
import { BOAT_T, boatOutline } from '../../../quarry/vehicles/boats.js';

const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const smooth = (x, a, b) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const WHITE = '#f7f8f7', CREAM = '#efe7d8', TEAK = '#8c5426', CHROME = '#dfe5e8', DARK = '#262d34', TINT = '#2f4252';

// מידות לכל דגם. קווי מתאר: [x, חצי רוחב] מהירכתיים לחרטום
export const YACHTS = {
  cruiser: {
    bul: [0.02, 0.05], rakeA: 0.5, rake: 0.13, cock: [-6.15, 0.5, 1.0], deckC: '#eef0ee', two: 1,
    hullWin: [-1.2, 4.4, 0.98, 1.3, 4], vents: [-4.7, 1.25],
    tiers: [{ open: 1, y: 2.08, sill: 2.08, top: 3.02, lean: 1.0, tum: 0.1, P: [[-1.5, 1.74], [0.6, 1.72], [1.9, 1.42], [2.6, 0.8]], n: [2, 1, 1, 2] }],
    roofs: [],
  },
  yacht: {
    bul: [0.42, 0.3], rakeA: 0.8, rake: 0.15, deckC: TEAK, extra: 0.12, sl: 0.4,
    hullWin: [-4.6, 5.9, 0.98, 1.62, 6], vents: [-6.8, 1.55],
    tiers: [{ y: 1.8, sill: 2.36, top: 3.5, lean: 1.75, tum: 0.09, P: [[-4.9, 2.02], [-1.0, 2.08], [2.8, 1.84], [5.2, 1.18], [6.3, 0.55]], n: [3, 2, 1, 1, 2], door: 1 }],
    roofs: [{ y: 3.48, th: 0.2, P: [[-8.4, 1.6], [-7.9, 2.02], [-1.0, 2.14], [1.3, 1.84], [2.9, 1.18], [3.4, 0.58]], teak: [-8.0, 0.0] }],
  },
  yachtL: {
    bul: [0.55, 0.42], rakeA: 0.9, rake: 0.1, navy: 1, deckC: TEAK, extra: 0.3,
    hullWin: [-7.6, 9.0, 1.32, 1.98, 8], vents: [-10, 1.9],
    tiers: [{ y: 2.3, sill: 3.1, top: 4.62, lean: 0.8, tum: 0.03, P: [[-7.8, 2.66], [-1, 2.74], [3.8, 2.5], [6.2, 2.0], [7.5, 1.35], [8.0, 0.62]], n: [3, 2, 1, 1, 1, 1], door: 1 },
      { y: 4.86, sill: 5.42, top: 6.86, lean: 0.85, tum: 0.05, P: [[-5.4, 2.14], [-0.8, 2.2], [2.4, 2.0], [4.2, 1.56], [5.1, 1.02], [5.4, 0.5]], n: [2, 2, 1, 1, 1, 1], door: 1 }],
    roofs: [{ y: 4.6, th: 0.28, P: [[-12.4, 1.7], [-11.6, 2.62], [-1, 3.02], [3.8, 2.72], [6.0, 2.1], [6.9, 1.35], [7.1, 0.6]], teak: [-11.9, 4.8] },
      { y: 6.84, th: 0.26, P: [[-8.6, 1.3], [-7.9, 2.1], [-0.8, 2.4], [2.0, 2.12], [3.5, 1.5], [4.1, 0.9]], teak: [-8.1, 0.9] }],
  },
  sloop: {
    type: 'sail', L: 14, B: 4.2, fb: 1.15, dep: -0.8, bul: [0.02, 0.04], rakeA: 0.25, rake: 0.03, cock: [-6.25, -1.9, 0.62], deckC: TEAK, extra: 0.1, steps: 2,
    // רחבה מאחור: הרוחב המלא נשמר עד הירכתיים
    wide: (u) => (u < 0.62 ? lerp(0.9, 1, smooth(u, 0, 0.3)) : Math.pow(Math.max(0, 1 - Math.pow((u - 0.62) / 0.38, 1.75)), 0.72)),
    hullWin: [-2.6, 3.7, 0.64, 0.88, 4],
    tiers: [{ y: 1.14, sill: 1.32, top: 1.66, lean: 1.5, tum: 0.18, P: [[-1.9, 1.36], [0.6, 1.36], [2.7, 1.06], [4.1, 0.55]], n: [1, 1, 1, 0] }],
    roofs: [{ y: 1.65, th: 0.13, P: [[-2.0, 1.22], [0.6, 1.22], [2.1, 0.96], [3.4, 0.5]], crown: 0.1 }],
  },
};

/** sb — הבונה של ships_q.js (createSB) · t — cruiser | yacht | yachtL · lift — הבהרת צבע גוף כהה. מחזיר כמו smallBoat */
export function buildYachtQ(sb, t, liv, atlas, lift, lv0 = null) {
  const Y = YACHTS[t], T = BOAT_T[Y.type || t], lv = lv0 || T.lv[liv % T.lv.length], L = Y.L || T.real[0], B = Y.B || T.real[1], fb = Y.fb || T.fb;
  const o = { sb, t, Y, atlas, L, B, fb, lv, sheer: T.shape.sheer, st: boatOutline(Y.type || t, L, B).stations, hull: lift(lv.hull), stripe: lift(lv.stripe), boot: lift(lv.boot) };
  if (Y.navy && lv.hull === '#f6f8fa') Object.assign(o, { hull: lv.stripe, stripe: '#e9e4d6', boot: '#6e2a24', acc: lift(lv.stripe) }); // הגדולה: גוף כהה ומבנה לבן
  if (atlas) { sb.near(() => draw({ ...o, det: 2 })); sb.far(() => draw({ ...o, det: 0 })); } else sb.far(() => draw({ ...o, det: 1 }));
  const G = sb.build();
  return { merged: atlas ? G.merged : null, body: G.body, glass: G.glass, L, B, fb };
}

function draw(o) {
  const { sb, t, Y, atlas, L, B, fb, lv, sheer, st, hull, stripe, boot, det } = o, acc = o.acc || stripe, fine = det > 0, V = (x, w, y) => [w, y, -x];
  const deckT = atlas && det === 2 ? atlas.trim('deck') : null;
  // ---------- חלקים ----------
  const nrm = (v) => { const l = Math.hypot(...v) || 1; return v.map((k) => k / l); };
  // הנורמל האופקי של קו מתאר בכל נקודה (צד ימין), ממוצע בין שני המקטעים — פינות עגולות
  const outN = (P) => P.map((_, i) => { const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)]; return nrm([Math.abs(b[0] - a[0]) + 1e-4, 0, -(a[1] - b[1])]); });
  // קיר בין שני קווי מתאר, שני הצדדים. up — כמה הנורמל פונה למעלה [למטה, למעלה]; inv — הפנים; front / back — סגירה
  const skirt = (A, ya, C, yc, c, q = {}) => {
    const n = outN(A), u = q.up || [0, 0], s = q.s || [0.8, 1], k = q.inv ? -1 : 1;
    for (const sd of [1, -1]) for (let i = q.from || 0; i + 1 < A.length; i++) {
      const N = (j, e) => nrm([k * sd * n[j][0], u[e], k * n[j][2]]);
      sb.f4([V(A[i][0], sd * A[i][1], ya), V(A[i + 1][0], sd * A[i + 1][1], ya), V(C[i + 1][0], sd * C[i + 1][1], yc), V(C[i][0], sd * C[i][1], yc)], N(i, 0).map((v, e) => v + N(i + 1, 0)[e]), { c, n: [N(i, 0), N(i + 1, 0), N(i + 1, 1), N(i, 1)], s: [s[0], s[0], s[1], s[1]] });
    }
    for (const [j, on] of [[A.length - 1, q.front], [0, q.back]]) if (on) { const h = nrm([0, (u[0] + u[1]) / 2, (j ? -1 : 1) * k]); sb.f4([V(A[j][0], -A[j][1], ya), V(A[j][0], A[j][1], ya), V(C[j][0], C[j][1], yc), V(C[j][0], -C[j][1], yc)], h, { c, s: [s[0], s[0], s[1], s[1]] }); }
  };
  // משטח אופקי בתוך קו מתאר. teak — לוחות מהאטלס בשני חצאים; dir ‎−1 — תחתית
  const cap = (A, y, c, q = {}) => {
    const cr = q.crown || 0, s = q.s || [1, 1], dir = q.dir || 1;
    for (let i = 0; i + 1 < A.length; i++) {
      const [xa, wa] = A[i], [xb, wb] = A[i + 1];
      if (cr || (q.teak && deckT)) for (const sd of [1, -1]) { const uv = q.teak && deckT ? [[xa / 11, deckT[0]], [xa / 11, deckT[1]], [xb / 11, deckT[1]], [xb / 11, deckT[0]]] : null; sb.f4([V(xa, 0, y + cr), V(xa, sd * wa, y), V(xb, sd * wb, y), V(xb, 0, y + cr)], [0, dir, 0], { c, uv, s: [s[0], s[1], s[1], s[0]] }); } else sb.f4([V(xa, -wa, y), V(xa, wa, y), V(xb, wb, y), V(xb, -wb, y)], [0, dir, 0], { c, s: [s[1], s[1], s[1], s[1]] });
    }
  };
  // לוח עם שפה מעוגלת (גג, סיפון עליון, משטח רחצה)
  const slab = (A, y, th, c, q = {}) => {
    const n = A.length - 1, d = q.d == null ? th * 0.55 : q.d, I = A.map(([x, w], i) => [x + (i === 0 ? d : i === n ? -d : 0), Math.max(0.05, w - d)]);
    skirt(A, y, I, y + th, c, { up: [-0.15, 1.1], s: [0.74, 1], front: 1, back: 1 });
    if (q.under !== 0 && (fine || q.under)) cap(A, y, c, { dir: -1, s: [0.55, 0.5] });
    cap(I, y + th, c, { crown: q.crown });
    return y + th;
  };
  // שמשה: בקרובה — תא מהאטלס (מסגרת, ברק, אור בלילה); במרינה וברחוקה — זכוכית בתוך קיר כהה, עם רווח שהוא העמוד
  let pn = 0;
  const pane = (a, b, b2, a2, hint, m = 0.04, inner = 0) => {
    pn++;
    if (det === 2) { const u = atlas.paneUV[pn % 3 === 1 ? 1 : 0], k = (0.84 + ((pn * 37) % 10) * 0.035) * (inner ? 1.5 : 1); sb.f4([a, b, b2, a2], hint, { uv: sb.rect(inner ? [u[0] + 0.0035, u[1] + 0.0016, u[2] - 0.0035, u[3] - 0.0016] : u), s: [k, k, k, k] }); return; }
    const h = nrm(hint), P = (e, g) => [0, 1, 2].map((i) => lerp(lerp(a[i], b[i], e), lerp(a2[i], b2[i], e), g) + h[i] * 0.03);
    sb.f4([P(m, 0.09), P(1 - m, 0.09), P(1 - m, 0.92), P(m, 0.92)], hint, { glass: true });
  };
  const glaze = (A, ya, C, yc, n, q = {}) => {
    const row = (a, b, b2, a2, k, h) => { for (let j = 0; j < k; j++) { const M = (p, r, e) => p.map((v, i) => lerp(v, r[i], e)); pane(M(a, b, j / k), M(a, b, (j + 1) / k), M(a2, b2, (j + 1) / k), M(a2, b2, j / k), h); } };
    const N = outN(A), last = A.length - 1;
    for (const sd of [1, -1]) for (let i = 0; i < last; i++) if (n[i]) row(V(A[i][0], sd * A[i][1], ya), V(A[i + 1][0], sd * A[i + 1][1], ya), V(C[i + 1][0], sd * C[i + 1][1], yc), V(C[i][0], sd * C[i][1], yc), fine ? n[i] : Math.min(n[i], 2), [sd * (N[i][0] + N[i + 1][0]), 0.3, N[i][2] + N[i + 1][2]]);
    if (n[last]) row(V(A[last][0], -A[last][1], ya), V(A[last][0], A[last][1], ya), V(C[last][0], C[last][1], yc), V(C[last][0], -C[last][1], yc), n[last], [0, 0.6, -1]);
    if (q.door) row(V(A[0][0], -A[0][1] * 0.94, ya), V(A[0][0], A[0][1] * 0.94, ya), V(C[0][0], C[0][1] * 0.94, yc), V(C[0][0], -C[0][1] * 0.94, yc), fine ? 3 : 1, [0, 0, 1]);
  };
  // קו המתאר בגובה dy מעל הבסיס: החזית נשענת אחורה, הצדדים נסגרים מעט
  const at = (P, dy, lean, tum) => { const w0 = Math.max(...P.map((p) => p[1])), wF = P[P.length - 1][1]; return P.map(([x, w], i) => { const k = i ? clamp((w0 - w) / (w0 - wF), 0, 1) : 0; return [x - lean * dy * Math.pow(k, 0.6), w * (1 - tum * dy * (1 - k * 0.4))]; }); };
  const box = (x, y, w, sx, sy, sw, c, q) => sb.box(w, y, -x, sw, sy, sx, c, { no: '', ao: 0.72, ...q });
  // כנף: לוח צד משופע (עמוד הגג) — שתי פאות ושפה אחורית. a, b — [x אחורי, x קדמי, w, y] למטה ולמעלה
  const wing = (a, b, c, d = 0.1) => { for (const sd of [1, -1]) { const p = (x, q, e) => V(x, sd * (q[2] - e), q[3]); sb.f4([p(a[0], a, 0), p(a[1], a, 0), p(b[1], b, 0), p(b[0], b, 0)], [sd, 0, 0], { c, s: [0.85, 0.85, 1, 1] }); if (fine) { sb.f4([p(a[0], a, d), p(a[1], a, d), p(b[1], b, d), p(b[0], b, d)], [-sd, 0, 0], { c, s: [0.6, 0.6, 0.75, 0.75] }); sb.f4([p(a[0], a, 0), p(a[0], a, d), p(b[0], b, d), p(b[0], b, 0)], [0, 0, 1], { c, s: [0.8, 0.8, 0.95, 0.95] }); sb.f4([p(a[1], a, 0), p(a[1], a, d), p(b[1], b, d), p(b[1], b, 0)], [0, 0, -1], { c }); } } };
  // מעקה דק לאורך נקודות [x, w, y]: צינור עליון, ועמוד בכל נקודה ובאמצע הקטע (להבים דקים משני הצדדים)
  const rail = (P, h) => {
    if (!fine) return;
    const post = (p) => { for (const s of [1, -1]) sb.f4([[p[0], p[1], p[2] - 0.028], [p[0], p[1], p[2] + 0.028], [p[0], p[1] + h, p[2] + 0.02], [p[0], p[1] + h, p[2] - 0.02]], [s, 0, 0], { c: CHROME, s: [0.75, 0.75, 1, 1] }); };
    for (let i = 0; i + 1 < P.length; i++) { const a = V(...P[i]), b = V(...P[i + 1]), up = (p) => [p[0], p[1] + h, p[2]], far = Math.hypot(b[0] - a[0], b[2] - a[2]) > 1.4; sb.beam(up(a), up(b), 0.05, CHROME); if (Math.abs(b[2] - a[2]) > 0.3) { post(a); if (far) post(a.map((v, k) => (v + b[k]) / 2)); if (i + 2 === P.length) post(b); } }
  };
  const rails = (P, h) => { rail(P, h); rail(P.map(([x, w, y]) => [x, -w, y]), h); };
  const disc = (x, w, y, r, uv, c, hh) => { if (det === 2) sb.decal(V(x, w, y), [0, 1, 0], [0, 0, -1], r * 2, r * 2, uv); else sb.cyl(w, y - hh / 2, -x, r * 0.9, hh, 'y', c, 8); };
  // ריהוט סיפון: ספה עם משענת, מיטת שיזוף כפולה עם כריות ראש, שולחן טיק
  const sofa = (x, y, w, sx, sw, back) => { if (!fine) return; box(x, y, w, sx, 0.42, sw, CREAM, { ao: 0.6 }); const lx = back[0], b = 0.16; box(x + lx * (sx / 2 - b / 2), y + 0.42, w + back[1] * (sw / 2 - b / 2), lx ? b : sx, 0.36, lx ? sw : b, acc, { ao: 0.8, tx: 0.03, tz: 0.03 }); };
  const pads = (x, y, w, sx, sw) => { if (!fine) { box(x, y, w, sx, 0.2, sw, CREAM, { tx: 0.08, tz: 0.08 }); return; } for (const sd of [1, -1]) { box(x, y, w + sd * sw * 0.255, sx, 0.2, sw * 0.48, CREAM, { tx: 0.05, tz: 0.05, no: sd > 0 ? 'l' : 'r' }); box(x - sx * 0.38, y + 0.2, w + sd * sw * 0.255, sx * 0.16, 0.1, sw * 0.38, acc, { tx: 0.04, tz: 0.04, no: 'f' }); } };
  const table = (x, y, w, sx, sw) => { if (!fine) return; box(x, y, w, 0.16, 0.66, 0.16, CHROME, { no: 't' }); box(x, y + 0.66, w, sx, 0.06, sw, TEAK, { ao: 0.7 }); };
  const chair = (x, y, w) => { if (!fine) return; box(x, y, w, 0.42, 0.5, 0.42, WHITE, { no: 't', ao: 0.55 }); box(x - 0.22, y + 0.5, w, 0.16, 0.55, 0.56, CREAM, { tx: 0.04 }); };

  // ---------- הגוף: חרטום נוטה ונפתח, קו סיפון קמור, ירכתיים משופעים קדימה ----------
  const stA = Y.wide ? (x) => Math.max(0.03, (B / 2) * Y.wide((x + L / 2) / L)) : (x) => { for (let i = 0; i + 1 < st.length; i++) if (x <= st[i + 1][0]) return lerp(st[i][1], st[i + 1][1], clamp((x - st[i][0]) / (st[i + 1][0] - st[i][0] || 1), 0, 1)); const l = st[st.length - 1]; return lerp(l[1], 0.03, clamp((x - l[0]) / (L / 2 - l[0]), 0, 1)); };
  const H = L / 2, bl = L * 0.36, top = (x) => fb + (Y.extra || 0) + sheer * Math.pow(clamp((x + H * 0.35) / (H * 1.35), 0, 1), 1.7) - 0.06 * smooth(-x, H * 0.2, H);
  const pt = (x, y, sd, out = 0) => {
    const h = clamp(y / top(x), -0.2, 1), k = 1 - h, f = clamp((x - (H - bl)) / bl, 0, 1), a = clamp((-H * 0.86 - x) / (H * 0.14), 0, 1);
    const w = stA(x) * (1 - 0.1 * k * k - 0.52 * Math.pow(f, 0.9) * Math.pow(Math.max(0, k), 1.25));
    return V(x - bl * Y.rake * f * f * Math.pow(Math.max(0, k), 1.25) + Y.rakeA * a * h, sd * (Math.max(0.012, w) + out), y);
  };
  const nAt = (x, y, sd) => { const e = L * 0.025, a = pt(Math.max(-H * 0.85, x - e), y, sd), b = pt(Math.min(H, x + e), y, sd), c = pt(x, y - 0.12, sd), d = pt(x, Math.min(top(x), y + 0.12), sd), u = b.map((v, i) => v - a[i]), w = d.map((v, i) => v - c[i]); const n = nrm([u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]]); return n[0] * sd < 0 ? n.map((v) => -v) : n; };
  const xs = (fine ? L > 25 ? [-0.5, -0.43, -0.2, 0.03, 0.19, 0.3, 0.39, 0.46, 0.5] : [-0.5, -0.43, -0.22, 0.02, 0.17, 0.27, 0.35, 0.42, 0.47, 0.5] : [-0.5, -0.2, 0.12, 0.28, 0.41, 0.5]).map((k) => k * L);
  const lev = [() => Y.dep || -0.18, () => 0.15, (h) => h * 0.42, (h) => h * 0.82, (h) => h * 0.86, (h) => h];
  const lo = Y.two ? stripe : hull, cs = [boot, lo, hull, stripe, Y.navy ? WHITE : hull], sh = [0.6, 0.74, 0.92, 1, 1, 1];
  for (let k = 0; k + 1 < lev.length; k++) {
    for (const sd of [1, -1]) for (let i = 0; i + 1 < xs.length; i++) { const q = [[i, k], [i + 1, k], [i + 1, k + 1], [i, k + 1]].map(([j, m]) => [xs[j], lev[m](top(xs[j]))]); sb.f4(q.map((p) => pt(p[0], p[1], sd)), [sd, 0, 0], { c: cs[k], n: q.map((p) => nAt(p[0], p[1], sd)), s: [sh[k], sh[k], sh[k + 1], sh[k + 1]] }); }
    const ta = top(-H), y0 = lev[k](ta), y1 = lev[k + 1](ta); sb.f4([pt(-H, y0, -1), pt(-H, y0, 1), pt(-H, y1, 1), pt(-H, y1, -1)], [0, 0, 1], { c: cs[k], s: [sh[k] * 0.9, sh[k] * 0.9, sh[k + 1] * 0.95, sh[k + 1] * 0.95] });
  }
  // הסיפון, דופן פנימית ושפה עליונה. cock — תא אחורי שקוע (הקרוזר)
  const bul = (x) => lerp(Y.bul[0], Y.bul[1], smooth(x, -H * 0.3, H * 0.6)), dY = (x) => top(x) - bul(x), rim = B * 0.032, C0 = Y.cock, T0 = Y.tiers[0].P, xB = T0[0][0], xF = T0[T0.length - 1][0];
  const dx = C0 ? [C0[1], ...xs.filter((x) => x > C0[1] + 0.3)] : xs, teakDeck = Y.deckC === TEAK, dW = (x) => Math.max(0.02, stA(x) - rim), sx = (x) => (x === -H ? -H + Y.rakeA : x), xR = Y.roofs.length ? Y.roofs[0].P[0][0] : xB;
  // שפת הסיפון על הדופן בגובה הסיפון (החרטום צר יותר למטה), בתוך עובי הדופן
  const dE = (x, sd) => { if (x < H * 0.3) return V(sx(x), sd * dW(x), dY(x)); const p = pt(x, dY(x), sd); return [sd * Math.max(0.01, Math.abs(p[0]) - rim), p[1], p[2] + (x > H - 0.01 ? rim : 0)]; };
  for (let i = 0; i + 1 < dx.length; i++) {
    const a = dx[i], b = dx[i + 1], ya = dY(a), yb = dY(b), cr = B * 0.022, ao = (x, c, e) => (x > xB - 0.5 && x < xF ? c : x > xR + 0.6 && x < xB ? 0.7 : e), uv = teakDeck && deckT ? [[a / 11, deckT[0]], [a / 11, deckT[1]], [b / 11, deckT[1]], [b / 11, deckT[0]]] : null;
    for (const sd of [1, -1]) {
      const ea = dE(a, sd), eb = dE(b, sd); sb.f4([[0, ya + cr, ea[2]], ea, eb, [0, yb + cr, eb[2]]], [0, 1, 0], { c: Y.deckC, uv, s: [ao(a, 0.55, 0.95), ao(a, 0.8, 0.88), ao(b, 0.8, 0.88), ao(b, 0.55, 0.95)] });
      if (fine && Y.bul[0] > 0.1) sb.f4([ea, eb, V(b, sd * dW(b), top(b)), V(sx(a), sd * dW(a), top(a))], [-sd, 0, 0], { c: WHITE, s: [0.62, 0.62, 0.95, 0.95] });
      if (fine) sb.f4([V(sx(a), sd * dW(a), top(a) + 0.012), V(b, sd * dW(b), top(b) + 0.012), V(b, sd * stA(b), top(b)), V(sx(a), sd * stA(a), top(a))], [0, 1, 0], { c: teakDeck ? '#7e4a20' : WHITE });
    }
  }
  if (!C0) { const x = -H + Y.rakeA, w = dW(-H), y = dY(-H); sb.f4([V(x, -w, y), V(x, w, y), V(x, w, top(-H)), V(x, -w, top(-H))], [0, 0, -1], { c: WHITE, s: [0.6, 0.6, 0.95, 0.95] }); } else {
    const [a, b, y] = C0, w0 = stA(a) - 0.3, w1 = stA(b) - 0.34, ya = top(a), yb = top(b), R = [[a, w0], [(a + b) / 2, w1 + 0.02], [b, w1]], out = R.map(([x]) => [x, stA(x)]);
    cap(R, y, TEAK, { teak: 1, s: [0.84, 0.7] }); skirt(R, y, R, (ya + yb) / 2, CREAM, { inv: 1, s: [0.55, 0.95], back: 1, front: 1 });
    for (const sd of [1, -1]) for (let i = 0; i < 2; i++) sb.f4([V(R[i][0], sd * R[i][1], ya), V(R[i + 1][0], sd * R[i + 1][1], ya), V(out[i + 1][0], sd * out[i + 1][1], top(out[i + 1][0])), V(out[i][0], sd * out[i][1], top(out[i][0]))], [0, 1, 0], { c: WHITE });
    sb.f4([V(-H + Y.rakeA, -stA(-H), ya), V(-H + Y.rakeA, stA(-H), ya), V(a, out[0][1], ya), V(a, -out[0][1], ya)], [0, 1, 0], { c: WHITE });
  }
  // משטח הרחצה (טיק), ושתי שורות מדרגות אל הסיפון
  { const w = stA(-H) * 0.97, y = 0.34, P = [[-H - 0.8, w * 0.84], [-H - 0.62, w], [-H + 0.4, w]]; skirt(P, y, P, y + 0.13, WHITE, { s: [0.6, 0.95], back: 1 }); cap(P, y + 0.13, TEAK, { teak: 1, s: [0.95, 0.95] });
    const yT = C0 ? top(-H) : dY(-H), n = fine ? Y.steps || 4 : 2, dh = (yT - y - 0.13) / n, sw = B * 0.17;
    for (const sd of [1, -1]) for (let k = 0; k < n; k++) { const x0 = -H - 0.42 + ((k + 0.2) / n) * (Y.rakeA + 0.34), x1 = -H + Y.rakeA * ((y + dh * (k + 1)) / top(-H)) + 0.12, y0 = y + 0.13 + dh * k; box((x0 + x1) / 2, y0, sd * (w - sw / 2), x1 - x0, dh, sw, WHITE, { top: TEAK, no: sd > 0 ? 'fr' : 'fl', ao: 0.7 }); }
    if (fine) { const yq = 0.6, yr = top(-H) * 0.82, q = B * 0.235, X = (yy) => pt(-H, yy, 1)[2] + 0.012; sb.f4([[-q, yq, X(yq)], [q, yq, X(yq)], [q, yr, X(yr)], [-q, yr, X(yr)]], [0, 0, 1], { c: hull, s: [0.62, 0.62, 0.8, 0.8] }); } }
  // חלון ארוך ורצוף בדופן (רק תפר דק בין השמשות; הקצה הקדמי מתחדד), ורשת האוויר של חדר המנועים
  for (const sd of [1, -1]) {
    { const [x0, x1, y0, y1, n] = Y.hullWin, m = fine ? n : 3, sl = Y.sl || 0.15, q = (e, g) => pt(lerp(x0, x1, e) + g * sl, lerp(y0 + (y1 - y0) * 0.5 * smooth(e, 0.7, 1), y1, g), sd, 0.035); for (let k = 0; k < m; k++) pane(q(k / m, 0), q((k + 1) / m, 0), q((k + 1) / m, 1), q(k / m, 1), [sd, 0, 0], 0, 1); }
    if (!fine) continue;
    if (Y.vents) { const [x, y] = Y.vents, s = L * 0.03; for (let k = 0; k < 2; k++) sb.f4([pt(x, y - 0.13 + k * 0.16, sd, 0.02), pt(x + s, y - 0.13 + k * 0.16, sd, 0.02), pt(x + s * 1.1, y - 0.04 + k * 0.16, sd, 0.02), pt(x + s * 0.1, y - 0.04 + k * 0.16, sd, 0.02)], [sd, 0, 0], { c: DARK }); }
  }
  // ---------- הסיפונים: קיר, שמשות נטויות, ומעליהם לוח עם צל מתחתיו ----------
  for (const q of Y.tiers) {
    if (q.open) { // שמשה עוטפת בלי גג: זכוכית, הצד הפנימי, ומסגרת כרום
      const A = q.P, S2 = at(A, q.top - q.y, q.lean, q.tum); S2[0] = [S2[0][0] - 0.25, S2[0][1]]; const hi = S2.map((p, i) => [p[0], p[1], i ? q.top : q.y + 0.35]);
      if (det !== 2) skirt(A, q.y, S2, q.top, TINT, { front: 1, from: 1 });
      glaze(A.slice(1), q.y, S2.slice(1), q.top, q.n.slice(1)); skirt(A.slice(1), q.y, S2.slice(1), q.top, '#41586a', { inv: 1, front: 1 });
      for (const sd of [1, -1]) { // האגף הצדדי יורד אחורה
        const v = [V(A[0][0], sd * A[0][1], q.y), V(A[1][0], sd * A[1][1], q.y), V(S2[1][0], sd * S2[1][1], q.top), V(S2[0][0], sd * S2[0][1], q.y + 0.35)];
        if (det === 2) pane(...v, [sd, 0, 0]); else sb.f4(v, [sd, 0, 0], { c: TINT }); sb.f4(v, [-sd, 0, 0], { c: '#41586a' });
        if (fine) for (let i = 0; i + 1 < hi.length; i++) sb.beam(V(hi[i][0], sd * hi[i][1], hi[i][2]), V(hi[i + 1][0], sd * hi[i + 1][1], hi[i + 1][2]), 0.06, CHROME);
      }
      if (fine) { const p = hi[hi.length - 1]; sb.beam(V(p[0], -p[1], p[2]), V(p[0], p[1], p[2]), 0.06, CHROME); }
      continue;
    }
    const A = q.P, S1 = at(A, q.sill - q.y, q.lean, q.tum), S2 = at(A, q.top - q.y, q.lean, q.tum);
    skirt(A, q.y - 0.12, S1, q.sill, WHITE, { s: [0.6, 1], front: 1 });
    if (det === 2) glaze(S1, q.sill, S2, q.top, q.n, q); else { skirt(S1, q.sill, S2, q.top, TINT, { front: 1, up: [0.1, 0.1], s: [1, 0.8] }); glaze(S1, q.sill, S2, q.top, q.n, q); }
    const D = q.y - (C0 ? 0.7 : 0.12); sb.f4([V(A[0][0], -A[0][1], D), V(A[0][0], A[0][1], D), V(S1[0][0], S1[0][1], q.sill), V(S1[0][0], -S1[0][1], q.sill)], [0, 0, 1], { c: WHITE, s: [0.5, 0.5, 0.8, 0.8] });
    if (!q.door || !fine) sb.f4([V(S1[0][0], -S1[0][1], q.sill), V(S1[0][0], S1[0][1], q.sill), V(S2[0][0], S2[0][1], q.top), V(S2[0][0], -S2[0][1], q.top)], [0, 0, 1], { c: TINT, s: [0.8, 0.8, 0.6, 0.6] });
    else if (det === 1) sb.f4([V(S1[0][0], -S1[0][1], q.sill), V(S1[0][0], S1[0][1], q.sill), V(S2[0][0], S2[0][1], q.top), V(S2[0][0], -S2[0][1], q.top)], [0, 0, 1], { c: TINT, s: [0.8, 0.8, 0.6, 0.6] });
  }
  for (const r of Y.roofs) { const y = slab(r.P, r.y, r.th, WHITE, r); if (r.teak) { const P = r.P.filter((p) => p[0] > r.teak[0] && p[0] < r.teak[1]).map(([x, w]) => [x, w - 0.24]), w0 = P[0][1], w1 = P[P.length - 1][1]; cap([[r.teak[0], w0 * 0.92], ...P, [r.teak[1], w1 * 0.93]], y + 0.012, TEAK, { teak: 1, s: [0.85, 0.95] }); } }
  const arch = (x, y, h, w0, w1, len, k = 0.45) => { // קשת מכ"ם: שתי רגליים רחבות שנוטות אחורה, קורה, כיפה, מכ"ם ואנטנות
    wing([x - len / 2, x + len / 2, w0, y], [x - len * 0.42 - h * k, x + len * 0.2 - h * k, w1, y + h], WHITE, 0.09); box(x - len * 0.11 - h * k, y + h, 0, len * 0.66, 0.13, w1 * 2 + 0.06, WHITE, { bot: fine, tz: 0.05 });
  };
  const radar = (x, y, r) => { if (!fine) { box(x, y, 0, r * 1.6, r * 1.3, r * 1.6, WHITE, { tx: r * 0.3, tz: r * 0.3 }); return; } sb.cyl(0, y + r * 0.3, -x, r, r * 0.6, 'y', WHITE, 6, r * 1.02, false); sb.cyl(0, y + r * 0.85, -x, r * 1.02, r * 0.5, 'y', WHITE, 6, r * 0.5); };
  const whip = (x, w, y, h) => { if (fine) sb.beam(V(x, w, y), V(x - h * 0.14, w, y + h), 0.028, WHITE); };
  const lamps = (x, w, y, ys) => { if (det === 2) { const U = atlas.lampUV; for (const [sd, c] of [[1, 'green'], [-1, 'red']]) sb.decal(V(x, sd * w, y), [sd, 0, 0], [0, 1, 0], 0.15, 0.15, U[c]); sb.decal(V(...ys), [0, 0, 1], [0, 1, 0], 0.14, 0.14, U.white); } };
  const helm = (x, y, w, s = 1) => { if (!fine) return; box(x, y, w, 0.6 * s, 0.85 * s, 1.0 * s, WHITE, { top: DARK, tf: 0.12, ao: 0.6 }); chair(x - 0.95 * s, y, w); };
  const bow = (xp, sl, sw, yp = 0) => { // סיפון החרטום: מיטת שיזוף, פתח וכננת עוגן
    const y = yp || dY(xp) + 0.02; pads(xp, y, 0, sl, sw); if (!fine) return; const xh = xp + sl * 0.5 + L * 0.035, xw = H * 0.86;
    if (L < 25) box(xh, dY(xh) + 0.03, 0, 0.55, 0.07, 0.55, DARK, { tx: 0.05, tz: 0.05 }); box(xw, dY(xw) + 0.02, 0, 0.5, 0.2, 0.34, '#b9c1c6', { tx: 0.05, tz: 0.08 }); sb.beam(V(xw, 0, dY(xw) + 0.12), V(H - 0.1, 0, top(H) + 0.06), 0.09, '#b9c1c6');
  };
  const edge = (xa, xb, n, dy = 0) => { const P = []; for (let i = 0; i <= n; i++) { const x = lerp(xa, xb, i / n); P.push([x, Math.max(0.05, stA(x) - rim), top(x) + dy]); } return P; };
  if (fine) { // מוט ודגל בירכתיים
    const x = -H + Y.rakeA, w = stA(-H) * 0.72, y = top(-H), k = 0.9 + L * 0.018, f = k * 0.62; sb.beam(V(x, w, y), V(x - k * 0.3, w, y + k), 0.045, TEAK);
    if (det === 2) for (const s of [1, -1]) sb.decal(V(x - k * 0.27 - f / 2, w, y + k * 0.76), [s, 0, 0], [0, 1, 0], f, f * 0.68, atlas.flagUV);
  }

  if (t === 'cruiser') {
    const y = C0[2], K = [[0.5, 1.74], [2.3, 1.6], [4.2, 1.05], [5.3, 0.45]], K1 = [[0.5, 1.68], [2.3, 1.48], [4.0, 0.92], [4.8, 0.4]];
    // התא הנמוך שבחרטום: בליטה מקומרת עם חלונות צרים, ועליה מיטת שיזוף
    skirt(K, 1.62, K1, 2.1, WHITE, { up: [0, 0.7], s: [0.66, 1], front: 1, back: 1 }); cap(K1, 2.1, WHITE, { crown: 0.08 });
    for (const sd of [1, -1]) for (const [a, b] of fine ? [[0.12, 0.5], [0.54, 0.92]] : [[0.12, 0.92]]) { const q = (e, g) => { const u = [lerp(K[1][0], K[2][0], e), lerp(K[1][1], K[2][1], e)], v = [lerp(K1[1][0], K1[2][0], e), lerp(K1[1][1], K1[2][1], e)]; return V(lerp(u[0], v[0], g) + 0.01, sd * (lerp(u[1], v[1], g) + 0.02), lerp(1.62, 2.1, g)); }; pane(q(a, 0.42), q(b, 0.42), q(b, 0.86), q(a, 0.86), [sd, 0.2, -0.3]); }
    for (const sd of [1, -1]) sb.f4([V(-1.5, sd * 1.76, 1.62), V(0.55, sd * 1.75, 1.62), V(0.6, sd * 1.72, 2.08), V(-1.5, sd * 1.74, 2.08)], [sd, 0, 0], { c: WHITE, s: [0.75, 0.75, 1, 1] }), sb.f4([V(-1.5, sd * 1.7, 1.62), V(0.55, sd * 1.7, 1.62), V(0.6, sd * 1.7, 2.08), V(-1.5, sd * 1.7, 2.08)], [-sd, 0, 0], { c: CREAM, s: [0.7, 0.7, 0.95, 0.95] });
    if (fine) sb.f4([V(-0.35, -1.6, 2.02), V(-0.35, 1.6, 2.02), V(0.75, 1.6, 2.12), V(0.75, -1.6, 2.12)], [0, 1, 0], { c: DARK }), sb.f4([V(-0.35, -1.6, y), V(-0.35, 1.6, y), V(-0.35, 1.6, 2.02), V(-0.35, -1.6, 2.02)], [0, 0, 1], { c: CREAM, s: [0.5, 0.5, 0.85, 0.85] });
    if (fine) { chair(-1.35, y + 0.25, 0.8); chair(-1.35, y + 0.25, -0.8); sb.beam(V(-0.42, 0.45, 2.0), V(-0.42, 1.15, 2.0), 0.09, DARK); } // לוח ההגה, הגה ושני מושבים
    arch(-3.7, 1.66, 1.55, 1.84, 1.42, 0.9, -0.42); radar(-3.15, 3.32, 0.27); whip(-3.15, 1.0, 3.3, 1.5); whip(-3.15, -1.0, 3.3, 1.2); // קשת נמוכה שנוטה קדימה
    sofa(-5.7, y, 0, 0.75, 3.0, [-1, 0]); sofa(-4.4, y, 1.15, 1.9, 0.65, [0, 1]); table(-4.5, y, 0.15, 1.0, 0.7); if (fine) box(-3.2, y, -1.15, 1.2, 0.8, 0.62, WHITE, { top: DARK, ao: 0.55 });
    bow(3.35, 1.3, 1.3, 2.14); rails(edge(1.0, 6.85, 4), 0.55); lamps(-3.15, 1.5, 3.1, [-3.46, 0, 3.27]);
  } else if (t === 'yacht') {
    const y = 3.68, F = [[-4.9, 1.86], [-1.2, 1.88], [0.8, 1.52], [1.9, 0.9], [2.2, 0.5]], F1 = at(F, 0.55, 0.9, 0.1), F2 = at(F, 0.9, 1.2, 0.1);
    wing([-6.9, -5.3, 2.18, 2.1], [-7.7, -6.7, 2.0, 3.5], WHITE);
    skirt(F, y, F1, y + 0.55, WHITE, { s: [0.75, 1], front: 1, up: [0.1, 0.5] }); if (fine) { skirt(F, y, F1, y + 0.55, CREAM, { inv: 1, s: [0.55, 0.9], front: 1 }); skirt(F1, y + 0.55, F2, y + 0.9, '#3b5264', { from: 1, front: 1, up: [0.3, 0.3] }); skirt(F1, y + 0.55, F2, y + 0.9, '#3b5264', { from: 1, front: 1, inv: 1 }); }
    // קשת מכ"ם רחבה ומשוכה לאחור, בלי גג
    arch(-3.9, y + 0.4, 1.75, 1.88, 1.5, 1.7, 0.75); radar(-5.4, y + 2.28, 0.34); if (fine) sb.cyl(0.85, y + 2.4, 5.4, 0.2, 0.26, 'y', WHITE, 6, 0.12); whip(-5.5, 1.2, y + 2.28, 1.3); whip(-5.5, -1.2, y + 2.28, 1.1);
    helm(0.5, y, -0.55); chair(-0.45, y, 0.35); sofa(-2.5, y, 1.2, 2.4, 0.75, [0, 1]); sofa(-2.5, y, -1.2, 1.6, 0.7, [0, -1]); table(-2.5, y, 0.1, 1.3, 0.75); pads(-6.7, y + 0.02, 0, 1.7, 2.3);
    const R = [[-4.9, 1.9, y], [-7.85, 1.82, y], [-8.1, 1.45, y]]; rails(R, 0.6); rail([[-8.1, -1.45, y], [-8.1, 1.45, y]], 0.6);
    const d = dY(-7); sofa(-8.7, d, 0, 0.8, 3.0, [-1, 0]); table(-7.4, d, 0, 0.9, 1.7);
    bow(7.35, 1.5, 1.7); rails(edge(-3.0, 9.7, 5), 0.5); lamps(1.0, 1.9, 3.42, [-8.43, 0, 3.58]);
  } else if (t === 'sloop') sloop(); else {
    const y = 4.86, y2 = 7.08, d = dY(-10);
    wing([-10.6, -8.8, 2.9, 2.75], [-11.3, -9.9, 2.72, 4.62], WHITE); wing([-7.3, -5.9, 2.26, y], [-7.9, -6.7, 2.12, 6.86], WHITE);
    const F = [[-4.4, 1.9], [0.2, 1.92], [1.9, 1.6], [2.7, 1.05], [2.95, 0.6]], F1 = at(F, 0.62, 0.45, 0.05), F2 = at(F, 1.0, 0.7, 0.06);
    skirt(F, y2, F1, y2 + 0.6, WHITE, { s: [0.75, 1], front: 1 }); if (fine) { skirt(F, y2, F1, y2 + 0.6, CREAM, { inv: 1, s: [0.55, 0.9], front: 1 }); skirt(F1, y2 + 0.6, F2, y2 + 0.95, '#50687a', { from: 1, front: 1, up: [0.3, 0.3] }); }
    wing([-4.2, -2.6, 1.84, y2 + 0.55], [-4.7, -3.6, 1.5, 9.0], WHITE); if (fine) for (const sd of [1, -1]) sb.beam(V(1.2, sd * 1.6, y2 + 0.6), V(0.6, sd * 1.25, 9.0), 0.08, CHROME);
    const yr = slab([[-5.0, 0.95], [-4.75, 1.42], [-0.6, 1.58], [0.7, 1.25], [1.1, 0.65]], 8.98, 0.18, WHITE, { under: 1, crown: 0.07 });
    arch(-3.4, yr, 0.6, 0.9, 0.55, 0.9); radar(-3.75, yr + 0.72, 0.36); 
    sofa(-1.6, y2, 1.2, 2.4, 0.75, [0, 1]);
    // ג'קוזי בסיפון השמש, עם שפת טיק
    if (fine) { sb.cyl(0, y2 + 0.24, 6.4, 1.15, 0.48, 'y', WHITE, 10, 1.1, false); disc(-6.4, 0, y2 + 0.485, 1.12, atlas ? atlas.spaUV : null, '#58c3d2', 0.05); } else box(-6.4, y2, 0, 1.9, 0.45, 1.9, '#58c3d2');
    { const R = [[-4.4, 2.0, y2], [-7.85, 1.98, y2], [-8.25, 1.6, y2]]; rails(R, 0.8); rail([[-8.25, -1.6, y2], [-8.25, 1.6, y2]], 0.8); }
    { const R = [[-5.0, 2.62, y], [-11.5, 2.52, y], [-12.0, 2.0, y]]; rails(R, 0.85); rail([[-12.0, -2.0, y], [-12.0, 2.0, y]], 0.85); }
    // סירת העזר על הסיפון העליון: שני צינורות, רצפה, שמשה ומנוע
    { const X = -9.6, Z = 1.15, g = '#7d878f', yy = y + 0.45; if (fine) { for (const s of [1, -1]) sb.beam(V(X - 1.55, Z + s * 0.55, yy), V(X + 0.95, Z + s * 0.55, yy), 0.42, g); for (const s of [1, -1]) sb.beam(V(X + 0.95, Z + s * 0.55, yy), V(X + 1.7, Z, yy + 0.14), 0.4, g); box(X - 0.3, y + 0.12, Z, 2.6, 0.3, 0.8, WHITE, { ao: 0.5 }); box(X, yy, Z, 0.4, 0.5, 0.45, WHITE, { top: DARK }); box(X - 1.6, yy - 0.05, Z, 0.35, 0.6, 0.34, DARK, { tz: 0.05 }); } else box(X, y + 0.1, Z, 3, 0.6, 1.4, g, { tx: 0.25 }); }
    pads(-10.2, y + 0.02, -1.2, 1.9, 1.7);
    sofa(-13.2, d, 0, 0.85, 4.0, [-1, 0]); table(-11.7, d, 0, 1.0, 2.2);
    bow(10.2, 2.4, 2.6); rails(edge(-4, 14.6, 4), 0.62); lamps(3.0, 2.72, 4.74, [-12.33, 0, 4.72]);
  }

  // ---------- המפרשית: ביתן נמוך עם חלונות ארוכים, שני הגאים, קשת, תורן, מנור ושני מפרשים נפוחים לצד הרוח (‎−w) ----------
  function sloop() {
    const xm = 1.25, hm = fb + 18, yb = 3.3, y = C0[2], alu = '#eef0ee', wire = '#cfd6d8', lee = -1, a0 = -2.35;
    for (const sd of [1, -1]) { box(-3.9, y, sd * 1.3, 3.3, 0.42, 0.55, WHITE, { top: TEAK, ao: 0.6 }); if (fine) box(-3.9, y + 0.42, sd * 1.5, 3.1, 0.12, 0.14, acc, { ao: 0.8 }); }
    if (fine) { box(-3.7, y, 0, 1.5, 0.62, 0.5, WHITE, { top: TEAK, ao: 0.55 });
      for (const sd of [1, -1]) { // הגה: עמוד, טבעת וחישורים
        const X = -5.45, w = sd * 1.0, yc = y + 0.95, N = 8, P = (i) => V(X, w + Math.cos((i / N) * Math.PI * 2) * 0.44, yc + Math.sin((i / N) * Math.PI * 2) * 0.44);
        box(X + 0.2, y, w, 0.24, 0.95, 0.26, WHITE, { top: DARK, ao: 0.6 }); for (let i = 0; i < N; i++) sb.beam(P(i), P(i + 1), 0.05, DARK); for (const i of [0, 1, 2]) sb.beam(P(i + (i > 1 ? 1 : 0)), P(i + 4 + (i > 1 ? 1 : 0)), 0.03, CHROME);
      }
      // גגון הבד שמעל פתח הביתן
      const H0 = [[-2.35, 1.08], [-1.5, 1.08], [-1.0, 0.8]], H1 = [[-2.45, 0.98], [-1.85, 0.98], [-1.55, 0.7]]; skirt(H0, 1.76, H1, 2.28, TINT, { front: 1, up: [0.2, 0.5] }); skirt(H0, 1.76, H1, 2.28, '#6b7a86', { front: 1, inv: 1 }); cap(H1, 2.28, acc, { crown: 0.08 }); cap(H1, 2.27, acc, { dir: -1, s: [0.5, 0.5] });
    }
    // הקשת שמעל תא ההגאים
    for (const sd of [1, -1]) sb.beam(V(a0 - 0.3, sd * 1.86, 1.2), V(a0 - 0.75, sd * 1.5, 2.95), 0.17, WHITE); sb.beam(V(a0 - 0.75, -1.55, 2.95), V(a0 - 0.75, 1.55, 2.95), 0.17, WHITE);
    const tip = V(xm, 0, hm), tack = V(6.55, 0, top(6.55) + 0.3);
    sb.cyl(0, (hm + 1.7) / 2, -xm, 0.11, hm - 1.7, 'y', alu, 6, 0.07, false);
    const sail = (A, E, C, belly, col, band, n, m) => { // A למטה בקדמה, E למטה מאחור, C למעלה; קימור לצד הרוח ופס צבע
      const P = (i, j) => { const e = i / n, u = j / m, w = 1 - e, k = 0.13 * Math.sin(e * Math.PI) * u, p = [0, 1, 2].map((q) => A[q] * w + C[q] * e + (E[q] - A[q]) * (w * u + k)); p[0] += lee * belly * Math.sin(Math.PI * Math.min(1, u * 0.9 + 0.05)) * (0.35 + Math.sin(Math.PI * Math.min(1, e * 0.8 + 0.2)) * 0.65) * (w * 0.8 + 0.2); return p; };
      const N = (i, j) => { const a = P(Math.max(0, i - 1), j), b = P(Math.min(n, i + 1), j), c = P(i, Math.max(0, j - 1)), d = P(i, Math.min(m, j + 1)), u = b.map((v, q) => v - a[q]), v = d.map((x, q) => x - c[q]); const r = nrm([u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]); return r[0] < 0 ? r.map((x) => -x) : r; };
      for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const q = [[i, j], [i, j + 1], [i + 1, j + 1], [i + 1, j]], c = band && (i === 1 || (n > 6 && i === 2)) ? band : col, k = 0.92 + 0.08 * (i % 2), v = q.map((e) => P(...e)), g = q.map((e) => N(...e)); sb.f4(v, [1, 0, 0], { c, n: g, s: [k * 0.94, k * 0.94, k, k] }); sb.f4(v, [-1, 0, 0], { c, n: g.map((e) => e.map((x) => -x)), s: [0.88, 0.88, 0.94, 0.94] }); }
    };
    const n = fine ? 8 : 4, m = fine ? 5 : 3, clew = V(-4.6, lee * 1.75, yb + 0.12);
    sb.beam(V(xm, 0, yb), V(-4.75, lee * 1.8, yb - 0.02), 0.19, alu); if (fine) { sb.beam(V(-3.1, lee * 1.2, yb - 0.05), V(a0 - 0.75, 0, 2.98), 0.05, '#e23b2e'); sb.beam(V(xm, 0, 2.1), V(-0.4, lee * 0.5, yb - 0.08), 0.07, alu); }
    sail(V(xm - 0.12, lee * 0.06, yb + 0.16), clew, V(xm - 0.1, 0, hm - 0.4), 0.8, lv.sail, lv.band, n, m);
    sail(tack, V(-0.3, lee * 1.9, 2.55), V(xm + 0.3, 0, fb + 16.2), 1.1, lv.jib, null, n, m);
    if (fine) {
      const s1 = fb + 9.6; sb.beam(V(-H + 0.3, 0, top(-H) + 0.1), tip, 0.035, wire); sb.beam(V(6.8, 0, top(6.8)), V(xm + 0.1, 0, fb + 16.8), 0.05, wire);
      for (const sd of [1, -1]) { sb.beam(V(xm - 0.3, sd * 1.95, top(xm)), V(xm, sd * 0.8, s1), 0.035, wire); sb.beam(V(xm, sd * 0.8, s1), tip, 0.035, wire); } for (const sd of [1, -1]) sb.beam(V(xm, 0, s1 - 1.1), V(xm, sd * 0.8, s1), 0.07, alu);
      box(5.2, dY(5.2) + 0.02, 0, 0.6, 0.07, 0.6, DARK, { tx: 0.05, tz: 0.05 }); box(1.9, 1.88, 0, 0.55, 0.06, 0.55, DARK, { tx: 0.05, tz: 0.05 });
      sb.beam(V(6.4, 0, top(6.4) + 0.05), V(7.35, 0, top(H) + 0.05), 0.13, '#b9c1c6'); // חרטום העוגן
    }
    rails(edge(-6.1, 6.7, 6), 0.55); rail([[-6.4, -1.55, top(-6.4)], [-6.4, -0.6, top(-6.4)]], 0.55); rail([[-6.4, 0.6, top(-6.4)], [-6.4, 1.55, top(-6.4)]], 0.55);
    lamps(4.5, 1.5, top(4.5) + 0.35, [-6.45, 0, 1.0]); if (det === 2) sb.lamp(0, hm + 0.2, -xm, 0.4, atlas.lampUV.white);
  }
}
