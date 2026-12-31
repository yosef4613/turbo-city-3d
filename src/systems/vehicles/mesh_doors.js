// כלי רכב — דלתות אמיתיות (r8-cardoors). הבעלים: "רק החלון נפתח ונסגר ולא רואים דלת".
// איפה הדלתות — doorPlan (trim.js). כאן, אחרי שהרכב כבר בנוי: (1) כל מה שיושב על הדלת — פח, חלון, פסים, מדבקות ודיפון — נחתך בדיוק
// בקווי הדלת ומסומן לה (aDoor / aGrp + 100·קוד), וזז איתה בשיידר (materials.js · tcDoor). (2) לדלת נוספים עובי ושפות, מסגרת חלון,
// מנעול, ולגוף — משקוף, סף ועמוד אמצעי. אותן רשתות: בלי קריאת ציור נוספת, ורק ברמה הקרובה.
import { lin } from './geo.js';
import { surf } from './body.js';
import { doorPlan } from './trim.js';
import { trunkInfo } from './trunk_plan.js';

const KEYS = [['pos', 3], ['nor', 3], ['uv', 2], ['col', 3], ['msk', 1], ['mr', 2], ['grp', 1], ['ao', 1], ['tint', 1]];
const N = 17; export const GRP = 14; // המקום של grp ברשומה
const EPS = 2e-4;

export function read(B, i) {
  const r = new Float64Array(N); let o = 0;
  for (const [k, w] of KEYS) { const a = B['_' + k]; for (let j = 0; j < w; j++) r[o++] = a[i * w + j]; }
  return r;
}
export function write(B, i, r) { let o = 0; for (const [k, w] of KEYS) { const a = B['_' + k]; for (let j = 0; j < w; j++) a[i * w + j] = r[o++]; } }
const mix = (a, b, t) => { const r = new Float64Array(N); for (let i = 0; i < N; i++) r[i] = i === GRP ? a[i] : a[i] + (b[i] - a[i]) * t; return r; };
// חיתוך מצולע במישור: [בפנים, בחוץ]
export function split(P, f) {
  const v = P.map(f);
  if (v.every((x) => x > -EPS)) return [P, null];
  if (v.every((x) => x < EPS)) return [null, P];
  const A = [], B = [];
  for (let i = 0; i < P.length; i++) {
    const j = (i + 1) % P.length, a = v[i], b = v[j];
    if (a >= 0) A.push(P[i]); if (a <= 0) B.push(P[i]);
    if ((a > 0 && b < 0) || (a < 0 && b > 0)) { const q = mix(P[i], P[j], a / (a - b)); A.push(q); B.push(q); }
  }
  return [A.length > 2 ? A : null, B.length > 2 ? B : null];
}
/** קודקודי from..to של B: מה שבתוך דלת מקבל את הקוד שלה (mark(code)), ומה שחוצה את הקו נחתך. want(x, y, d) — האם המשולש יושב על הצד */
function cutRange(B, from, to, list, half, want, mark, clear) {
  const same = (a, b) => { const p = B._pos; return Math.abs(p[a * 3] - p[b * 3]) + Math.abs(p[a * 3 + 1] - p[b * 3 + 1]) + Math.abs(p[a * 3 + 2] - p[b * 3 + 2]) < 1e-6; };
  const put = (P, grp, slot) => { // מניפה: המשולש הראשון במקום המקורי, השאר בסוף
    for (let k = 1; k < P.length - 1; k++) {
      let at = slot.length ? slot.shift() : -1;
      if (at < 0) { if (B.n + 3 > B.cap) B._grow(B.n + 3); at = B.n; B.n += 3; }
      [P[0], P[k], P[k + 1]].forEach((r, j) => { r[GRP] = grp; write(B, at + j, r); });
    }
  };
  for (let i = from, step = 3; i < to; i += step) {
    const g = B._grp[i]; step = 3;
    if (g !== clear && !(g < 3 || (g > 3 && g < 100))) continue;
    const p = B._pos, x = (p[i * 3] + p[i * 3 + 3] + p[i * 3 + 6]) / 3, y = (p[i * 3 + 1] + p[i * 3 + 4] + p[i * 3 + 7]) / 3, d = (p[i * 3 + 2] + p[i * 3 + 5] + p[i * 3 + 8]) / 3 + half;
    const base = g === clear ? 0 : g, right = x > 0 ? 1 : 0;
    if (g !== clear && !want(Math.abs(x), y, d)) continue;
    let rest = [[read(B, i), read(B, i + 1), read(B, i + 2)]];
    // פאה של הלופט: שני משולשים סמוכים נחתכים כמרובע אחד — חצי מהמשולשים
    if (g === clear && i + 6 <= to && B._grp[i + 3] === clear && same(i + 2, i + 3 + (same(i + 1, i + 3) ? 2 : 0))) {
      const far = same(i + 1, i + 3) ? 4 : same(i + 2, i + 3) && same(i + 1, i + 4) ? 5 : 0;
      if (far) { rest = [[read(B, i), read(B, i + 1), read(B, i + far), read(B, i + 2)]]; step = 6; }
    }
    const slot = step === 6 ? [i, i + 3] : [i]; let any = false;
    for (const q of list) {
      if (q.only && q.only !== (right ? 1 : -1)) continue;
      const next = [];
      for (let P of rest) {
        const outs = [];
        for (const f of [(r) => r[2] + half - q.c0, (r) => q.c1 - r[2] - half, (r) => r[1] - q.y0]) { const [a, b] = split(P, f); if (b) outs.push(b); P = a; if (!P) break; }
        if (!P) { next.push(...outs); continue; }
        const mine = []; let cur = P;
        if (q.arc) {
          for (const [c, s] of q.arc.pl) { const [a, b] = split(cur, (r) => q.arc.ra - (r[2] + half - q.arc.d) * c - (r[1] - q.arc.y) * s); if (b) mine.push(b); cur = a; if (!cur) break; }
          if (cur) outs.push(cur); else { mine.length = 0; mine.push(P); }
        } else mine.push(P);
        if (mine.length) { any = true; for (const m of mine) put(m, mark(q.code + right, base), slot); }
        next.push(...outs);
      }
      rest = next;
    }
    if (any) { for (const P of rest) put(P, base, slot); for (const k of slot) for (let j = 0; j < 9; j++) B._pos[k * 3 + j] = B._pos[k * 3 + (j % 3)]; } // מקום שנשאר ריק: משולש מנוון
    else if (g === clear) for (let j = 0; j < step; j++) B._grp[i + j] = 0;
  }
}

/** הצירים לשיידר, והידית / הקצוות לתנועה של הדמויות: [z, x] לציר; at — [z הקצה הקדמי, z הקצה האחורי, גובה הידית, z הידית, x הידית] */
export function hingesOf(S, info, h = S.L / 2) {
  const P = doorPlan(S, info);
  if (!P) return null; // t — תא המטען (trunk_plan.js); במשאית — mesh_car.js, לפי הרכב השלם
  const sf = surf(S), dm = info.d, yH = dm.belt - (dm.H > 2.2 ? 0.2 : 0.085);
  const one = (q) => {
    let x = 0; for (let k = 0; k <= 6; k++) x = Math.max(x, sf.sideX(q.c0, q.y0 + (dm.belt - q.y0) * (k / 6)));
    const d = q.c1 - 0.2;
    return { z: q.c0 - h, x: x + 0.004, z1: q.c1 - h, hy: yH, hz: d - h, hx: sf.sideX(d, yH) + 0.02 };
  };
  return { f: one(P.front), r: P.rear ? one(P.rear) : null, t: info.cabOnly ? null : trunkInfo(S, info, h) };
}

const INK = { c: lin('#0b0c0e'), m: 0 }, RUB = { c: lin('#141518'), m: 0 }, STEEL = { c: lin('#a9b0b6'), m: 0 }, STEP = { c: lin('#24272b'), m: 0 };

export function finishDoors(S, info, B, nTrim, K) {
  const P = doorPlan(S, info);
  if (!P) return;
  const sf = surf(S), h = S.L / 2, dm = info.d, list = P.list;
  const row = (d, i) => { const [a, b, t] = S.tableAt(d); if (i === 16 && S.nu && S.nu.winTop && S.nu.lip) { const p = row(d, 15); return [p[0], p[1] + 0.035]; } const low = i > 14 && info.ds.hull ? 0.14 : 0; return [a.pts[i][0] + (b.pts[i][0] - a.pts[i][0]) * t, a.pts[i][1] + (b.pts[i][1] - a.pts[i][1]) * t - low]; }; // hull: שפת הגג המעוגלת מתחילה נמוך יותר
  // רכב פתוח מ-looks_c: עמוד השמשה מעל הדלת נשאר בגוף
  const onSide = (x, y, d) => d > P.front.c0 - 0.5 && d < S.L - 0.2 && y > P.y0 - 0.1 && y < row(d, S.nu && S.nu.top && P.open ? 11 : S.nu && S.nu.winTop ? 15 : 16)[1] - 0.004 && x > sf.sideX(d, y) - 0.03 && x < sf.sideX(d, y) + 0.05;
  const far = (code, g) => g + 100 * code, own = (code) => code, all = () => true;
  const nD = B.detail.n;
  cutRange(B.shell, 0, nTrim.shell, list, h, onSide, own, 8);
  cutRange(B.glass, 0, nTrim.glass, list, h, () => false, own, 8);
  cutRange(B.detail, 0, nTrim.detail, list, h, onSide, far, -1);
  cutRange(B.lights, 0, nTrim.lights, list, h, onSide, far, -1);
  for (const [a, b] of (K && K.cut) || []) cutRange(B.detail, a, Math.min(b, nD), list, h, all, far, -1);

  // ---------- השפות, המסגרת והמשקוף ----------
  const M = B.shell, card = (d, y) => (K && K.cardX ? Math.min(sf.sideX(d, y) - 0.004, K.cardX(d, y)) : sf.sideX(d, y) - 0.055);
  let code = 0, s = 1, ao = 1;
  const q4 = (a, b, c, d, at, n) => {
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], w = [d[0] - a[0], d[1] - a[1], d[2] - a[2]];
    let m = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...m);
    if (l < 1e-8) { m = [v[1] * w[2] - v[2] * w[1], v[2] * w[0] - v[0] * w[2], v[0] * w[1] - v[1] * w[0]]; l = Math.hypot(...m); }
    if (l < 1e-8) return;
    const f = m[0] * n[0] + m[1] * n[1] + m[2] * n[2] < 0 ? -1 : 1, e = m.map((x) => (x / l) * f), A = { ...at, g: code };
    for (const p of f > 0 ? [a, b, c, a, c, d] : [a, c, b, a, d, c]) M.vert(p[0], p[1], p[2], e[0], e[1], e[2], A, p[2] * 6, p[1] * 6, ao);
  };
  const paint = { c: [1, 1, 1], m: 1 };
  const V = (x, y, d) => [s * x, y, d - h];
  const top = (d) => row(d, 10)[1]; // הכתף: עד כאן הפח של הדלת
  // פס בין הפח לדיפון לאורך קו (נקודות [d, y]); n — לאן הוא פונה. inset — מעט פנימה מהפח: בלי נקודות בהירות לאורך הקו כשהדלת סגורה
  const band = (pts, at, n, inset = 0.004) => { for (let i = 1; i < pts.length; i++) { const [d0, y0] = pts[i - 1], [d1, y1] = pts[i]; q4(V(sf.sideX(d0, y0) - inset, y0, d0), V(sf.sideX(d1, y1) - inset, y1, d1), V(card(d1, y1), y1, d1), V(card(d0, y0), y0, d0), at, n); } };
  const line = (d, a, b, k = 2) => Array.from({ length: k + 1 }, (_, i) => [d, a + (b - a) * (k === 2 && i === 1 ? 0.6 : i / k)]);
  const T = 0.024; // עובי מסגרת החלון
  for (s of [-1, 1]) for (const q of list) {
    if (q.only && q.only !== s) continue;
    const right = s > 0 ? 1 : 0, o = q.arc ? q.arc.out : [[q.c1, q.y0]], yB = o[o.length - 1][1], a = q.c0, b = q.c1, k0 = o[0][0];
    // רצועת הסף ישרה והפח מעוגל — מכניסים אותה עד שהיא לא מבצבצת (קו שחור מקווקו בתחתית הדלת). בכל דגם שבו הפח באמת בורח; own.flange: 0 — כבוי, 1 — תמיד
    const own = info.ds.own || {}; let fl = 0.004, gap = 0;
    if (own.flange !== 0) { const x0 = sf.sideX(a, q.y0), x1 = sf.sideX(k0, q.y0); for (let i = 1; i < 12; i++) gap = Math.max(gap, x0 + ((x1 - x0) * i) / 12 - sf.sideX(a + ((k0 - a) * i) / 12, q.y0)); }
    const fix = own.flange || gap > 0.003, fo = fix ? 0.014 : 0.004; if (fix) fl = Math.max(fl, gap + 0.006);
    // ---- הדלת ----
    code = q.code + right; ao = 0.8;
    band(line(a, q.y0, top(a)), paint, [0, 0, -1]); band(line(b, yB, top(b)), paint, [0, 0, 1]);
    ao = 0.55; band([[a, q.y0], [k0, q.y0]], paint, [0, -1, 0], fl); band(o, paint, [0, -1, 1], fo);
    // המנעול על השפה האחורית, ואטם שחור לאורכה
    ao = 1;
    { const y = yB + (top(b) - yB) * 0.62, x0 = sf.sideX(b, y), x1 = card(b, y), w = x0 - x1; if (w > 0.03) q4(V(x1 + w * 0.2, y - 0.045, b + 0.0015), V(x1 + w * 0.72, y - 0.045, b + 0.0015), V(x1 + w * 0.72, y + 0.045, b + 0.0015), V(x1 + w * 0.2, y + 0.045, b + 0.0015), STEEL, [0, 0, 1]); }
    // ואן גבוה: הדלת יורדת מתחת לרצפת הנהג — גם שם יש לה דיפון, ולגוף יש מדרגה
    const yF = K ? (K.rig.bus ? K.rig.ySeat : K.yFl) : q.y0;
    if (yF > q.y0 + 0.03) { const c = (d) => [V(card(d, yF), yF, d), V(card(d, q.y0), q.y0, d)]; const [p0, p1] = c(a), [p2, p3] = c(k0); q4(p0, p1, p3, p2, STEP, [-s, 0, 0]); if (q.arc) for (let i = 1; i < o.length; i++) if (o[i][1] < yF) { const [d0, y0] = o[i - 1], [d1, y1] = o[i]; q4(V(card(d0, yF), yF, d0), V(card(d1, yF), yF, d1), V(card(d1, y1), y1, d1), V(card(d0, y0), y0, d0), STEP, [-s, 0, 0]); } }
    // מסגרת החלון: פנים, תחתית ושפה — מעל החלון, בעמוד האחורי ובמשולש הקדמי
    if (!P.open) {
      const Z = K && K.zones ? K.zones.side.filter(([u, v]) => v > a + 0.02 && u < b - 0.02) : [], g0 = Z.length ? Math.max(a, Z[0][0]) : a, g1 = Z.length ? Math.min(b, Z[Z.length - 1][1]) : b;
      const ds = [a]; for (const d of [S.k1]) if (d > ds[ds.length - 1] + 0.03 && d < b - 0.01) ds.push(d); ds.push(b);
      const R = (d, i, t) => { const p = row(d, i); return V(p[0] - t, p[1], d); };
      for (let i = 1; i < ds.length; i++) {
        const u = ds[i - 1], v = ds[i];
        q4(R(u, 15, T), R(v, 15, T), R(v, 16, T), R(u, 16, T), INK, [-s, 0, 0]);
        q4(R(u, 15, 0), R(v, 15, 0), R(v, 15, T), R(u, 15, T), INK, [0, -1, 0]);
        q4(R(u, 16, 0), R(v, 16, 0), R(v, 16, T), R(u, 16, T), INK, [0, 1, 0]);
      }
      // העמודים דקים מהמסילה שבגוף (16 מ"מ): כשהדלת סגורה רואים מבפנים את הציפוי ולא אותם
      for (const [u, v] of [[a, g0], [g1, b]]) if (v - u > 0.012) {
        q4(R(u, 11, 0.014), R(v, 11, 0.014), R(v, 15, 0.014), R(u, 15, 0.014), INK, [-s, 0, 0]);
        for (const [d, n] of [[u, -1], [v, 1]]) q4(R(d, 11, 0), R(d, 11, 0.014), R(d, d === a || d === b ? 16 : 15, 0.014), R(d, d === a || d === b ? 16 : 15, 0), INK, [0, 0, n]);
      }
    }
    // ---- הגוף: משקוף ----
    code = 0; ao = 0.72;
    const e = 0.0015;
    band(line(a - e, q.y0, top(a)), paint, [0, 0, 1]); band(line(b + e, yB, top(b)), paint, [0, 0, -1]);
    ao = 0.62; band([[a, q.y0], [k0, q.y0]], paint, [0, 1, 0], fl); band(o, paint, [0, 1, -1], fo);
    // אטם הסף: פס גומי בולט לאורך הקצה הפנימי
    ao = 0.9;
    { const c = (d) => card(d, q.y0) + 0.004, y = q.y0; q4(V(c(a), y + 0.014, a), V(c(k0), y + 0.014, k0), V(c(k0) + 0.014, y + 0.001, k0), V(c(a) + 0.014, y + 0.001, a), RUB, [s, 1, 0]); }
    if (yF > q.y0 + 0.03) { const w = (d) => card(d, q.y0) - 0.008; q4(V(w(a), q.y0, a), V(w(b), q.y0, b), V(w(b), yF + 0.01, b), V(w(a), yF + 0.01, a), STEP, [s, 0, 0]); }
    // מעל הדלת: השפה שבין מסילת הגג לדיפון, ואטם
    if (!P.open) {
      const ds = [a, S.k1, b].filter((d, i, l) => d >= a && d <= b && (!i || d > l[i - 1] + 0.02)), R = (d, i, t, y) => { const p = row(d, i); return V(p[0] - t, p[1] - y, d); };
      for (let i = 1; i < ds.length; i++) q4(R(ds[i - 1], 16, 0.001, 0), R(ds[i], 16, 0.001, 0), R(ds[i], 15, 0.03, -0.004), R(ds[i - 1], 15, 0.03, -0.004), RUB, [s, -0.6, 0]);
    }
    // העמוד שמאחורי הדלת (B): לוח שנראה כשהיא פתוחה, מהסף עד הגג, ולשונית המנעול
    {
      const w = q.code === 1 && P.rear && P.rear.c0 - b < 0.05 ? [b - 0.055, b + 0.06] : [b - 0.05, b + 0.004], yb = Math.max(yB, q.y0), yt = top(b);
      const x = (d, y) => card(Math.min(d, b), y) - 0.007;
      for (const [y0, y1] of [[yb, (yb + yt) / 2], [(yb + yt) / 2, yt]]) q4(V(x(w[0], y0), y0, w[0]), V(x(w[1], y0), y0, w[1]), V(x(w[1], y1), y1, w[1]), V(x(w[0], y1), y1, w[0]), paint, [s, 0, 0]);
      if (!P.open) { const R = (d, i, t) => { const p = row(d, i); return V(p[0] - t, p[1], d); }; q4(R(w[0], 11, 0.03), R(w[1], 11, 0.03), R(w[1], 15, 0.03), R(w[0], 15, 0.03), RUB, [s, 0, 0]); q4(V(x(w[0], yt), yt, w[0]), V(x(w[1], yt), yt, w[1]), R(w[1], 11, 0.03), R(w[0], 11, 0.03), RUB, [s, 0, 0]); q4(R(b + e, 11, 0), R(b + e, 11, 0.03), R(b + e, 16, 0.03), R(b + e, 16, 0), INK, [0, 0, -1]); }
      ao = 1;
      const y = yb + (yt - yb) * 0.62, x0 = sf.sideX(b, y), x1 = card(b, y), t = x0 - x1; if (t > 0.03) q4(V(x1 + t * 0.3, y - 0.03, b), V(x1 + t * 0.75, y - 0.03, b), V(x1 + t * 0.75, y + 0.03, b), V(x1 + t * 0.3, y + 0.03, b), STEEL, [0, 0, -1]);
    }
  }
}
