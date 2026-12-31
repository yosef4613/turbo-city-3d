// r9-cars-a (3.6): ערכת הפרטים של קבוצה א — שכבות עומק על הפח: פנסים, סבכות, שקעים, קפלים, ידיות, מראות ומשקופים.
// השיטה של הסטיישן (looks_a_own.js), בנויה לשימוש חוזר. משתמשים בה בתוך draw(h) של דגם:  const K = fine(h); K.mouth({...}).
//
// נקודה על הפח: [x, y, d] במטרים — x מהאמצע (חיובי; השיקוף לבד), y מהקרקע, d מהחרטום. מותר לחסוך:
//   [x, y]         — על החזית (או על האחור, בפונקציות rear / עם at: 'R') · [null, y, d] — על הצד, ה-x מהפח עצמו
// כל נקודה מוצמדת לפח (מהצד או מהחזית, מה שקרוב), ולכן קו יכול לעטוף את הפינה ברצף.
// קו (P) — רשימת נקודות. off — כמה מעל הפח (מ'). חומר: 'paint' · 'gloss' · 'black' · 'trim' · 'grille' · 'chrome' · 'silver' · 'satin' · 'glass' ·
//   'head' (נורה) · 'drl' (פס יום) · 'tail' · 'led' (אדום בהיר) · 'rev' · 'amber' · 'lens' · '#rrggbb' · { c, mr, g } · K.tint(0.4) — גוון כהה של צבע הרכב
// הרמות: lod 0 קרוב. הפונקציות מוותרות לבד על פרטים מרחוק (far: 1 / 2 — הרמה הרחוקה ביותר שבה עוד מציירים; ברירת מחדל 0).
import { curve } from './body.js';
import { lin, LG } from './geo.js';
const lerp = (a, b, t) => a + (b - a) * t, SX = [-1, 1];
export const DRL_W = { c: [1, 1, 1], mr: [0, 0.3], g: LG.head };
/** נקודה על קו שבור לפי האורך */
export function run(P) {
  const s = [0]; for (let i = 1; i < P.length; i++) s.push(s[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1], P[i][2] - P[i - 1][2]) + 1e-6);
  const L = s[s.length - 1];
  return (u) => { const q = Math.min(1, Math.max(0, u)) * L; let i = 1; while (i < P.length - 1 && s[i] < q) i++; const t = Math.min(1, Math.max(0, (q - s[i - 1]) / (s[i] - s[i - 1]))); return [0, 1, 2].map((k) => lerp(P[i - 1][k], P[i][k], t)); };
}
export function fine(h) {
  const { S, info, B, F, R, SD, T, patch, disc, A, fixed, paint, lod, nowAt, markDoor, glows } = h, near = !lod, hL = S.L / 2, up = lod === 2 ? 0.03 : lod ? 0.014 : 0;
  const amber = (s) => ({ c: lin('#e08a1a'), mr: [0.1, 0.2], g: s < 0 ? LG.indL : LG.indR });
  const LAMP = { head: { c: lin('#f7f2e6'), mr: [0.2, 0.22], g: LG.head }, drl: DRL_W, tail: { c: lin(near ? '#8c0a12' : '#a0121a'), mr: [0, 0.12], g: LG.tail }, led: { c: lin('#ff4a4e'), mr: [0, 0.3], g: LG.tail }, rev: { c: lin('#ecebea'), mr: [0.2, 0.15], g: LG.rev } };
  const FAR = { gloss: '#0a0b0d', black: '#101214', trim: '#17191b', satin: '#17191b', grille: '#08090a', chrome: '#c9ced3', silver: '#b9bfc5', lens: '#74787a', metalD: '#4a4f55' };
  const shade = (k) => ({ ...paint, ao: k }), tint = shade; // צבע הרכב בצל (תפר, שקע, תחתית קפל): 1 בלי צל, 0 הכי כהה. הגוון עצמו לא משפיע — השיידר מתעלם ממנו כשזה צבע הרכב
  const mat = (m, s = 1) => {
    if (typeof m !== 'string') return [m.m ? B.shell : near && m.g == null ? B.detail : m.g == null ? B.shell : B.lights, !near && m.g == null && !m.m ? { c: m.c, m: 0 } : m];
    if (m === 'paint') return [B.shell, paint]; if (m === 'glass') return [B.glass, { t: 2 }]; if (m === 'cover') return [B.glass, { t: 0 }];
    if (m === 'amber') return [B.lights, amber(s)]; if (LAMP[m]) return [B.lights, LAMP[m]]; if (m[0] === '#') return [B.shell, fixed(m)];
    return near && A[m] ? m === 'gloss' ? [B.shell, fixed('#0a0b0d')] : [B.detail, A[m]] : [B.shell, fixed(FAR[m] || '#101214')];
  };
  const nF = [0, 0, -1], nR = [0, 0, 1], UP = [0, 1, 0], n1 = (s) => [s * 0.6, 0.1, -0.8], n2 = (s) => [s * 0.6, 0.1, 0.8], side = (s) => [s, 0, 0];
  // ---- נקודה → הפח ----
  const full = (p, at) => { // משלים x או d חסרים
    if (p[0] == null) { const q = SD(p[2], p[1], 1); return [q[0], p[1], p[2]]; }
    if (p[2] == null) { const q = (at === 'R' ? R : F)(p[0], p[1]); return [p[0], p[1], q ? q[2] + hL : at === 'R' ? S.L : 0]; }
    return p;
  };
  const snap = (p, s) => {
    const zz = p[2] - hL, c = [SD(p[2], p[1], s), (p[2] < S.L / 2 ? F : R)(s * p[0], p[1])]; let b = null, m = 1e9;
    for (const q of c) if (q) { const e = Math.hypot(q[0] - s * p[0], q[2] - zz); if (e < m) { m = e; b = q; } }
    return b || [s * p[0], p[1], zz];
  };
  const dirOf = (P) => { const d = P.reduce((a, p) => a + p[2], 0) / P.length, dx = P[P.length - 1][2] - P[0][2], x = Math.max(...P.map((p) => p[0])) - Math.min(...P.map((p) => p[0])); return Math.abs(dx) > x * 2.2 ? side : d < S.L / 2 ? (Math.abs(dx) > 0.12 ? n1 : () => nF) : Math.abs(dx) > 0.12 ? n2 : () => nR; };
  let lift = 0; // הרמה של שכבות הפנס מעל פרט אחר (headlamp · o.lift)
  const push = (p, w, k) => { const l = Math.hypot(...w); return p.map((x, i) => x + (w[i] / l) * (k + lift)); }; // היסט בכיוון אחיד: כל השכבות של אותו פנס נשארות מקבילות
  const grow = (P, k) => P.map(([x, y, z]) => [x, y + k, z]);
  const sides = (o) => (o.one ? [1] : SX), skip = (o) => lod > (o.far || 0), seg = (n) => (near ? n : Math.max(1, Math.round(n / (lod === 2 ? 4 : 2.2))));
  /** משטח בין שני קווים. o: { n: [לאורך, לרוחב], off, far, one, at, uv, idx: 1 — נקודה מול נקודה } */
  const ruled = (m, lo, hi, o = {}) => {
    if (skip(o)) return; const L0 = lo.map((p) => full(p, o.at)), H0 = hi.map((p) => full(p, o.at)), a = o.idx ? byIdx(L0) : run(L0), b = o.idx ? byIdx(H0) : run(H0), w = o.want || dirOf([...L0, ...H0]), n = o.n || [8, 1];
    for (const s of sides(o)) { const [t, at] = mat(m, s); patch(t, (u, v) => { const p = a(u), q = b(u); return push(snap([0, 1, 2].map((k) => lerp(p[k], q[k], v)), s), w(s), (o.off != null ? o.off : 0.006) + up - 0.001); }, seg(n[0]), near ? n[1] : 1, 0.001, at, w(s), o.uv ? (u, v) => [u, v] : null); }
  };
  /** פס ברוחב w (מ') לאורך קו */
  const line = (m, P, w, o = {}) => {
    if (skip(o)) return; const Q = P.map((p) => full(p, o.at)), a = run(Q), dir = o.want || dirOf(Q), n = o.n || Math.max(3, Q.length * 2);
    for (const s of sides(o)) { const [t, at] = mat(m, s); patch(t, (u, v) => { const p = a(u), q = a(Math.min(1, u + 0.02)), r = a(Math.max(0, u - 0.02)), dy = q[1] - r[1], dh = Math.hypot(q[0] - r[0], q[2] - r[2]), l = Math.hypot(dy, dh) || 1, k = (v - 0.5) * (typeof w === 'function' ? w(u) : w), kx = (q[0] - r[0]) / (dh || 1), kd = (q[2] - r[2]) / (dh || 1); return push(snap([p[0] - (k * dy / l) * kx, p[1] + (k * dh) / l, p[2] - (k * dy / l) * kd], s), dir(s), (o.off != null ? o.off : 0.004) + up - 0.001); }, seg(n), 1, 0.001, at, dir(s)); }
  };
  /** תפר: חריץ דק בגוון כהה של צבע הרכב */
  const seam = (P, o = {}) => line(tint(0.12), P, o.w || 0.006, { off: 0.0035, ...o });
  /** קפל בפח: רכס אחד רציף עם נורמלים חלקים. P — הקו; lo / hi — רוחב הפאה מתחת ומעל, o.out — הבליטה, o.f0 / o.f1 — כמה מהר הוא נמוג בקצוות (גדול = מהר), o.k — גוון.
   *  הרוחב קבוע ורק הבליטה נמוגה, לכן אין יתד שנחתכת בקו הדלת. */
  const fold = (P, lo, hi, o = {}) => {
    if (skip(o)) return; const Q = P.map((p) => full(p, o.at)), a = run(Q), out = o.out || 0.014, dir = o.want || dirOf(Q), n = o.n || 9, c = tint(o.k || 1), ez = (x) => { const t = Math.max(0, Math.min(1, x)); return t * t * (3 - 2 * t); };
    const Y = [-lo, 0, hi * 0.45, hi], D = [0, 1, 0.3, 0];
    for (const s of sides(o)) patch(B.shell, (u, v) => { const p = a(u), i = Math.round(v * 3), f = ez(u * (o.f0 || 3)) * ez((1 - u) * (o.f1 || 3)); return push(snap([p[0], p[1] + Y[i], p[2]], s), dir(s), out * D[i] * f); }, seg(n), 3, 0.0015 + up, c, dir(s));
  };
  /** צינור מעוגל לאורך קו על הפח (שפה בולטת, מסגרת). r — רדיוס או [רוחב, עובי] לכל נקודה */
  const lip = (m, P, r, o = {}) => {
    if (skip(o)) return; const Q = P.map((p) => full(p, o.at)), rr = Q.map((_, i) => (Array.isArray(r[0]) ? r[i] : Array.isArray(r) ? r : [r, r])), w = o.want || dirOf(Q);
    for (const s of sides(o)) { const [t, at] = mat(m, s), d = w(s), l = Math.hypot(...d), k = o.off != null ? o.off : 0.002, q = Q.map((p) => { const g = snap(p, s); return g.map((x, i) => x + (d[i] / l) * k); }); t.sweep(q, rr.map((x) => [x[0], x[1], 3]), at, { seg: o.seg || (near ? 6 : 4), ref: o.ref || UP, cap0: o.cap !== 0, cap1: o.cap !== 0 }); }
  };
  /** פתח עם עומק אמיתי לעין: שפה מעוגלת שבולטת מהפח ונופלת פנימה, דופן פנימית מוצלת ופנים כהים. lo / hi — השפה התחתונה והעליונה, מהאמצע (או מהקצה הפנימי) החוצה.
   *  o: { one: 1 — פתח אחד באמצע (lo/hi מ-x = -.. עד ..), rim: רוחב השפה (0.014), out: בליטה (0.012), m: חומר הפנים, rimM: חומר השפה, slats: n פסים, sm, st: עובי, vert: n, mesh: [שורות, עמודות], inset: כמה הרשת נעצרת לפני השפה (0), far } */
  const mouth = (lo, hi, o = {}) => {
    const n = o.n || [10, 3], far = o.far != null ? o.far : 2; if (lod > far) return;
    ruled(o.m || 'grille', lo, hi, { n, off: o.off || 0.003, far, one: o.one, at: o.at, want: o.want }); if (!near) return;
    const L0 = lo.map((p) => full(p, o.at)), H0 = hi.map((p) => full(p, o.at)), a = run(L0), b = run(H0), at = (u, v) => { const p = a(u), q = b(u); return [0, 1, 2].map((k) => lerp(p[k], q[k], v)); }, w = o.want || dirOf([...L0, ...H0]), rim = o.rim != null ? o.rim : 0.014, out = o.out != null ? o.out : 0.012;
    // הצללה בראש הפתח: שם הכי עמוק
    ruled('#030304', at4(at, 0.62), at4(at, 0.99), { n: [n[0], 1], off: (o.off || 0.003) + 0.002, one: o.one, want: w });
    for (const s of sides(o)) {
      const [t, am] = mat(o.sm || { c: lin('#2b2e32'), mr: [0.1, 0.55] }, s), d = w(s), th = o.st || 0.011;
      for (let k = 1; k <= (o.slats || 0); k++) { const v0 = k / (o.slats + 1); patch(t, (u, v) => { const p = at(0.02 + u * 0.96, v0); return push(snap([p[0], p[1] + (v - 0.5) * th, p[2]], s), d, 0.008); }, n[0], 1, 0.001, am, d); }
      for (let k = 1; k <= (o.vert || 0); k++) { const u0 = k / (o.vert + 1); patch(t, (u, v) => { const p = at(u0, 0.03 + v * 0.94); return snap([p[0] + (u - 0.5) * th, p[1], p[2]], s); }, 1, 2, 0.01, am, d); }
      if (o.mesh) { const [r, c] = o.mesh, q = o.mt || 0.006; for (const g of [1, -1]) for (let k = -r; k < c; k++) { // רשת מעוינים: שני כיווני אלכסון
        const u0 = Math.max(0, k / c), u1 = Math.min(1, (k + r) / c); if (u1 - u0 < 0.02) continue; const vOf = (u) => { const v = (u * c - k) / r; const w = o.inset ? lerp(o.inset, 1 - o.inset, v) : v; return g > 0 ? w : 1 - w; };
        patch(t, (u, v) => { const uu = lerp(u0, u1, u), p = at(uu, vOf(uu)); return snap([p[0], p[1] + (v - 0.5) * q * 1.5, p[2]], s); }, Math.max(1, Math.round((u1 - u0) * 5)), 1, g > 0 ? 0.008 : 0.0085, am, d); } }
      if (rim > 0) { // שפה: רצועה שעולה מהפח, ומשם נופלת פנימה
        const M = mat(o.rimM || 'paint', s), IN = o.rimM ? mat('black', s) : [B.shell, tint(0.3)], l = Math.hypot(...d);
        const loop = [[(u) => [u, 0], (p, q) => [p[0], p[1] - q, p[2]], n[0]], [(u) => [u, 1], (p, q) => [p[0], p[1] + q, p[2]], n[0]], ...(o.ends === 0 ? [] : [[(u) => [0, u], null, n[1], -1], [(u) => [1, u], null, n[1], 1]])];
        for (const [f, g, m, e] of loop) { const mv = g || ((p, q) => { const k = at(e > 0 ? 0.96 : 0.04, 0.5), c = at(e > 0 ? 1 : 0, 0.5), dx = c[0] - k[0], dd = c[2] - k[2], r = Math.hypot(dx, dd) || 1; return [p[0] + (dx / r) * q, p[1], p[2] + (dd / r) * q]; });
          const P = (u, q, k) => { const [x, y] = f(u), g2 = snap(mv(at(x, y), q), s); return g2.map((c, i) => c + (d[i] / l) * k); };
          patch(M[0], (u, v) => P(u, lerp(rim, 0.002, v), lerp(0, out, Math.sin(v * Math.PI / 2))), m, 2, 0.0015, M[1], d); patch(IN[0], (u, v) => P(u, lerp(0.002, -0.004, v), lerp(out, 0.002, v)), m, 1, 0.001, IN[1], d); }
      }
    }
  };
  /** שקע נקי: כמו mouth, אבל הדופן נבנית צלע אחר צלע עם פינות גרונג — הפח עולה בשיפוע אל שפה חדה ונופל פנימה אל גב כהה. lo / hi מהאמצע החוצה.
   *  o: { one, at, want, rim: 0.04 — רוחב השיפוע, out: 0.028 — בליטת השפה, inn: 0.012 — רוחב הדופן הפנימית, m: הגב, rimM, n, slats, st: [חצי עובי, חצי עומק], sm, so: עומק הלמלות, sl: [lo, hi] — קווי הלמלות כשהפתח מקומר, frame: חומר מסגרת, fr, off: גובה הגב מעל הפח, gap: חצי רוחב שבו אין למלות (לוחית), far } */
  const well = (lo, hi, o = {}) => {
    const far = o.far != null ? o.far : 2; if (lod > far) return; const L0 = lo.map((p) => full(p, o.at)), H0 = hi.map((p) => full(p, o.at)), w = o.want || dirOf([...L0, ...H0]);
    ruled(o.m || 'grille', L0, H0, { n: o.n || [12, 2], off: o.off || 0.003, far, one: o.one, at: o.at, want: w }); if (!near) return;
    const P = [...L0, ...H0.slice().reverse()].filter((p, i, a) => { const q = a[(i + 1) % a.length]; return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) > 1e-4; }), N = P.length, rim = o.rim != null ? o.rim : 0.04, out = o.out != null ? o.out : 0.028, inn = o.inn != null ? o.inn : 0.012;
    // במישור הפתח: על הצד — (d, y), אחרת (x, y)
    const ax = w === side ? 2 : 0, ar = Math.sign(P.reduce((a, p, i) => { const q = P[(i + 1) % N]; return a + p[ax] * q[1] - q[ax] * p[1]; }, 0)) || 1, en = P.map((p, i) => { const q = P[(i + 1) % N], a = q[ax] - p[ax], b = q[1] - p[1], l = Math.hypot(a, b) || 1; return [(b / l) * ar, (-a / l) * ar]; });
    const mt = P.map((_, i) => { const a = en[(i + N - 1) % N], b = en[i], k = Math.max(0.45, 1 + a[0] * b[0] + a[1] * b[1]); return [(a[0] + b[0]) / k, (a[1] + b[1]) / k]; });
    const D = [[1, 0], [0.42, 0.78], [0, 1]], IN = o.rimM ? mat('black') : null;
    for (const s of sides(o)) {
      const d = w(s), l = Math.hypot(...d), M = mat(o.rimM || 'paint', s), I = IN || [B.shell, tint(0.22)];
      for (let i = 0; i < N; i++) {
        const j = (i + 1) % N, p = P[i], q = P[j], len = Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]), n = Math.max(1, Math.min(6, Math.round(len / 0.16)));
        const at = (u, e, k) => { const c = [0, 1, 2].map((z) => lerp(p[z], q[z], u)); c[ax] += lerp(mt[i][0], mt[j][0], u) * e; c[1] += lerp(mt[i][1], mt[j][1], u) * e; return snap(c, s).map((x, z) => x + (d[z] / l) * k); };
        if (rim > 0) patch(M[0], (u, v) => { const g = D[Math.round(v * 2)]; return at(u, rim * g[0], 0.0012 + out * g[1]); }, n, 2, 0, M[1], d);
        patch(I[0], (u, v) => at(u, -inn * v, lerp(0.0012 + out, 0.003, v)), n, 1, 0, I[1], [0, 1, 2].map((z) => (z === ax ? -(en[i][0]) : z === 1 ? -en[i][1] : 0) + d[z] * 0.5));
      }
    }
    const [a, b] = (o.sl || [L0, H0]).map((q) => run(q.map((p) => full(p, o.at)))), [th, dp] = o.st || [0.0055, 0.009], so = o.so != null ? o.so : 0.011;
    for (let k = 1; k <= (o.slats || 0); k++) { const v = k / (o.slats + 1), pt = (u) => { const p = a(u), q = b(u); return [0, 1, 2].map((z) => lerp(p[z], q[z], v)); }, x0 = pt(0)[0], x1 = pt(1)[0], g = (x1 - x0 - 2 * (o.gap || 0)) / 2 / (x1 - x0);
      for (const [u0, u1] of o.gap ? [[0.005, g], [1 - g, 0.995]] : [[0.005, 0.995]]) lip(o.sm || 'gloss', Array.from({ length: o.gap ? 2 : 5 }, (_, i) => pt(lerp(u0, u1, i / (o.gap ? 1 : 4)))), [th, dp], { one: o.one, off: so, seg: 4, want: w, cap: 0 }); }
    if (o.frame) /* אותה חלוקה כמו הדופן, כדי שהמסגרת לא תשקע בה */ lip(o.frame, [...P.flatMap((p, i) => { const q = P[(i + 1) % N], n = Math.max(1, Math.min(6, Math.round(Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) / 0.16))); return Array.from({ length: n }, (_, k) => [0, 1, 2].map((z) => lerp(p[z], q[z], k / n))); }), P[0]], o.fr || [0.005, 0.008], { one: o.one, off: out, seg: 4, want: w, cap: 0, ref: ax ? [1, 0, 0] : [0, 0, 1] });
  };
  const at4 = (at, v) => Array.from({ length: 9 }, (_, i) => at(i / 8, v));
  /** פנס ראשי: בית כהה שקוע, שפה, פסי יום, עדשות (מקרנים עם טבעת), איתות וכיסוי שקוף מבריק.
   *  o: { house, rim: חומר השפה, drl: [[קו, רוחב, חומר?]…], eyes: [[נקודה, רדיוס, הרמה נוספת?, כיוון?]…], sq: [[lo, hi]…] — עדשות מרובעות, blades: [[lo, hi, חומר]…], amber: [lo, hi], cover: 0, n, glow: 0.4, lift: 0 — הרמת כל השכבות (פנס שיושב בתוך סבכה) } */
  const headlamp = (lo, hi, o = {}) => { lift = o.lift || 0; headlamp0(lo, hi, o); lift = 0; };
  const headlamp0 = (lo, hi, o) => {
    const n = o.n || [10, 2]; if (!near) { ruled(h.L_HEAD, lo, hi, { n: [10, 1], off: 0.005, far: 2, uv: 1 }); for (const [P, w, m] of o.drl || []) line(m || 'drl', P, w * 1.4, { off: 0.012, far: 1, n: 4 }); return; }
    const mid = [...lo, ...hi].map((p) => full(p)), w = dirOf(mid);
    ruled(o.house || { c: lin('#121417'), mr: [0.35, 0.22] }, lo, hi, { n, off: 0.006, want: w });
    line('#050506', hi, 0.008, { off: 0.0075, n: n[0], want: w }); line('#050506', lo, 0.008, { off: 0.0075, n: n[0], want: w }); if (o.rim) line(o.rim, hi, 0.004, { off: 0.0105, n: n[0], want: w });
    for (const [a, b, m] of o.blades || []) ruled(m || { c: lin('#7d8388'), mr: [0.8, 0.22] }, a, b, { n: [5, 1], off: 0.012, want: w });
    for (const [a, b] of o.sq || []) { ruled({ c: lin('#2a2d31'), mr: [0.6, 0.25] }, a, b, { n: [3, 1], off: 0.012, want: w }); const f = (P, Q, k) => P.map((p, i) => { const q = Q[Math.min(i, Q.length - 1)]; return [0, 1, 2].map((j) => (p[j] == null ? null : lerp(p[j], q[j], k))); }); ruled('head', f(a, b, 0.22), f(a, b, 0.78), { n: [3, 1], off: 0.0165, want: w }); }
    for (const s of SX) { const d = w(s), l = Math.hypot(...d);
      for (const [c, r, e = 0, dir] of o.eyes || []) { const p = snap(full(c), s), dn = dir ? [dir[0] * s, dir[1], dir[2]] : d, q = (k) => p.map((x, i) => x + (d[i] / l) * (k + lift + e)); disc(B.detail, q(0.012), dn, r * 1.22, { c: lin('#060708'), mr: [0.2, 0.3] }, 14); disc(B.detail, q(0.0165), dn, r * 1.1, { c: lin('#9aa1a7'), mr: [0.95, 0.16] }, 14, r * 0.86); disc(B.detail, q(0.014), dn, r * 0.9, { c: lin('#23262b'), mr: [0.7, 0.12] }, 14); disc(B.lights, q(0.018), dn, r * 0.62, LAMP.head, 12); }
      const g = o.glowAt ? snap(full(o.glowAt), s) : snap(full((o.eyes && o.eyes[0][0]) || run(mid)(0.5)), s); if (o.glow !== 0) glows.push({ p: g.map((x, i) => x + (d[i] / l) * 0.03), n: nF, size: o.glow || 0.4, g: LG.head, col: '#fff3dc' }); }
    for (const [P, wd, m] of o.drl || []) line(m || 'drl', P, wd, { off: 0.019, n: Math.max(4, P.length * 3), want: w });
    if (o.amber) ruled('amber', o.amber[0], o.amber[1], { n: [4, 1], off: 0.018, want: w });
    if (o.cover !== 0) ruled('cover', lo, hi, { n, off: 0.024, want: w });
  };
  /** פנס אחורי: מסגרת שחורה, חדר אדום כהה, מוליכי אור בהירים, איתות ורוורס, וכיסוי. o: { led: [[קו, רוחב]…], amber: [lo, hi], rev: [lo, hi], cells: [[lo, hi, חומר]…], house, far, glow, lift: 0 — הרמת כל השכבות (פינה קמורה) } */
  const taillamp = (lo, hi, o = {}) => { lift = o.lift || 0; taillamp0(lo, hi, o); lift = 0; };
  const taillamp0 = (lo, hi, o) => {
    const n = o.n || [10, 2], mid = [...lo, ...hi].map((p) => full(p, 'R')), w = dirOf(mid), q = { want: w, at: 'R' }; if (!near) { if (lod === 1) ruled('#0a0a0b', grow(lo, -0.02), grow(hi, 0.014), { ...q, n: [5, 1], off: 0.004, far: 1 }); ruled(h.L_TAIL, lo, hi, { ...q, n: [8, 1], off: 0.012, far: 2, uv: 1 }); for (const [P, wd] of o.led || []) line('led', P, wd * 1.5, { ...q, off: 0.018, far: 1, n: 4 }); return; }
    ruled('#060607', lo, hi, { ...q, n, off: 0.004 }); line('#050506', grow(hi, 0.004), 0.017, { ...q, off: 0.005, n: n[0] }); line('#050506', grow(lo, -0.004), 0.017, { ...q, off: 0.005, n: n[0] });
    ruled(o.house || 'tail', lo, hi, { ...q, n, off: 0.01 });
    for (const [a, b, m] of o.cells || []) ruled(m || { c: lin('#4a0408'), mr: [0, 0.1], g: LG.tail }, a, b, { ...q, n: [4, 1], off: 0.014 });
    if (o.rev) ruled('rev', o.rev[0], o.rev[1], { ...q, n: [3, 1], off: 0.017 }); if (o.amber) ruled('amber', o.amber[0], o.amber[1], { ...q, n: [3, 1], off: 0.017 });
    for (const [P, wd] of o.led || []) line('led', P, wd, { ...q, off: 0.019, n: Math.max(4, P.length * 3) });
    if (o.cover !== 0) ruled('cover', lo, hi, { ...q, n, off: 0.024 });
    if (o.glow !== 0) for (const s of SX) { const p = snap(run(mid)(0.4), s), d = w(s); glows.push({ p: p.map((x, i) => x + d[i] * 0.03), n: nR, size: o.glow || 0.32, g: LG.tail, col: '#ff2a20' }); }
  };
  /** שקע ללוחית: מסגרת משופעת סביב הלוחית. at: 'F' / 'R', y — תחתית הלוחית (כמו face.plate / lamp.pr במטרים), o: { w: 0.27, h: 0.11, e: 0.035, m } */
  const plateWell = (at, y, o = {}) => {
    if (!near) return; const G = at === 'R' ? R : F, nn = at === 'R' ? nR : nF, k = at === 'R' ? 1 : -1, w = o.w || 0.272, e = o.e || 0.035, y0 = y - 0.012, y1 = y + (o.h || 0.11) + 0.012, zc = G(0, (y0 + y1) / 2)[2] + k * 0.006;
    const inn = [[-w, y0], [w, y0], [w, y1], [-w, y1]], out = [[-w - e, y0 - e * 0.8], [w + e, y0 - e * 0.8], [w + e * 0.7, y1 + e * 0.8], [-w - e * 0.7, y1 + e * 0.8]], sh = [1.0, 0.72, 0.5, 0.72];
    for (let i = 0; i < 4; i++) { const j = (i + 1) % 4, M = o.m ? mat(o.m) : [B.shell, tint(sh[i])]; patch(M[0], (u, v) => { const a = [lerp(inn[i][0], inn[j][0], u), lerp(inn[i][1], inn[j][1], u)], b = [lerp(out[i][0], out[j][0], u), lerp(out[i][1], out[j][1], u)], g = G(b[0], b[1]) || [b[0], b[1], zc]; return [lerp(a[0], b[0], v), lerp(a[1], b[1], v), lerp(zc + k * 0.002, g[2] + k * 0.003, v)]; }, i % 2 ? 1 : 6, 1, 0, M[1], nn); }
  };
  /** ידית בולטת עם שקע. d — מרכז, y, code: 1 קדמית / 4 אחורית; o: { w: 0.17, m: 'paint', flush: 1 — שטוחה בתוך הפח } */
  const handle = (d, y, code, o = {}) => {
    if (!near) return; const w = o.w || 0.17;
    for (const s of SX) { const from = nowAt(B), f = (W, H, dy) => (u, v) => SD(d + (u - 0.5) * W, y + dy + (v - 0.5) * H, s), M = mat(o.m || 'paint', s);
      if (o.flush) { patch(B.shell, f(w + 0.012, 0.036, 0), 3, 1, 0.002, tint(0.35), side(s)); patch(M[0], f(w, 0.024, 0), 3, 1, 0.005, M[1], side(s)); }
      else { patch(B.shell, f(w * 0.6, 0.058, -0.006), 3, 2, 0.003, tint(0.62), side(s)); const a = SD(d - w / 2, y, s), b = SD(d + w / 2, y + 0.004, s); M[0].sweep([[a[0] + s * 0.01, a[1], a[2]], [(a[0] + b[0]) / 2 + s * 0.03, y + 0.003, (a[2] + b[2]) / 2], [b[0] + s * 0.012, b[1], b[2]]], [[0.011, 0.011, 3], [0.015, 0.012, 3], [0.013, 0.012, 3]], M[1], { seg: 8, cap0: true, cap1: true }); }
      markDoor(B, from, code + (s > 0 ? 1 : 0)); }
  };
  /** ידיות לכל הדלתות, ליד הקצה האחורי של כל דלת. dy — מתחת לקו הכתף */
  const handles = (dy, o = {}) => { for (const q of (S._doors && S._doors.list) || []) { const d = q.c1 - (o.in || 0.17); handle(d, S.ySh(d) - dy, q.code, o); } };
  /** מראה: כיפה מעוגלת על רגל, זכוכית, פס איתות. d — מקום, y — גובה הרגל; o: { m: 'paint', w: 0.17, h: 0.063, foot: 'black', seg: 12 } (ds.ownMirror: 1 בדגם) */
  const mirror = (d, y, o = {}) => {
    if (lod > 1) return; const w = o.w || 0.175, hh = o.h || 0.062;
    for (const s of SX) { const from = near ? nowAt(B) : null, p = SD(d, y, s), cy = y + hh + 0.012, x0 = p[0] + s * (o.gap || 0.05), c = d - hL + 0.065, M = mat(o.m || 'paint', s);
      if (!near) { B.shell.box(x0 + s * w / 2, cy, c, w, hh * 1.7, 0.1, M[1]); continue; }
      M[0].sweep([[x0, cy - 0.004, c], [x0 + s * w * 0.28, cy, c], [x0 + s * w * 0.78, cy + 0.002, c + 0.01], [x0 + s * w, cy, c + 0.024]], [[hh * 0.82, 0.06, 3], [hh, 0.072, 3], [hh * 0.95, 0.068, 3], [hh * 0.76, 0.052, 3]], M[1], { seg: o.seg || 12, cap0: 'flat', cap1: true, ref: UP });
      B.detail.sweep([[p[0] - s * 0.02, y - 0.012, c + 0.02], [x0 + s * 0.04, cy - hh * 0.8, c + 0.015], [x0 + s * w * 0.8, cy - hh * 0.82, c + 0.02]], [[0.03, 0.07, 3], [0.02, 0.055, 3], [0.011, 0.042, 3]], A.black, { seg: 6, ref: UP });
      patch(B.detail, (u, v) => [x0 + s * (0.006 + u * (w - 0.012)), cy - hh * 0.78 + v * hh * 1.56, c + 0.071 + u * 0.012], 1, 1, 0.003, { c: lin('#2c343b'), mr: [0.4, 0.08] }, nR);
      patch(B.lights, (u, v) => [x0 + s * w * (0.35 + u * 0.55), cy + hh * 0.08 + v * 0.01, c - 0.0735 + 0.016 * u], 3, 1, 0.002, amber(s), nF);
      markDoor(B, from, s < 0 ? 1 : 2); }
  };
  return { ...h, near, lod, up, hL, mat, tint, shade, amber, LAMP, full, snap, run, ruled, line, seam, fold, lip, mouth, well, headlamp, taillamp, plateWell, handle, handles, mirror, F, R, SD, T, SX, nF, nR, UP, n1, n2, side, lerp, curve, lin, LG };
}
// לפי מספר הנקודה — לשני קווים שמתאימים נקודה לנקודה
function byIdx(P) { const n = P.length - 1; return (u) => { const q = Math.min(n - 1e-6, Math.max(0, u) * n), i = Math.floor(q), t = q - i; return [0, 1, 2].map((k) => lerp(P[i][k], P[i + 1][k], t)); }; }
// קו שעוטף את הפינה: const P = wrapper(K, at); P(x0, d1, y0, y1) — מהנקודה x0 על החזית (at 'R' — על האחור) ועד המרחק d1 על הצד. הנקודות מהפח עצמו
export function wrapper(K, at) {
  const G = at === 'R' ? K.R : K.F, sg = at === 'R' ? -1 : 1, D = (q) => q[2] + K.hL, e = K.S.W / 2;
  return (x0, d1, y0, y1 = y0, n = 5) => {
    const P = []; let d = 0;
    for (let i = 0; i <= n; i++) { const x = x0 + (e * 0.85 - x0) * i / n; if (x < x0) break; const q = G(x, y0); d = D(q); P.push([x, y0, d]); }
    for (let i = 1; i <= n; i++) { const dd = d + (d1 - d) * i / n; if ((dd - d) * sg < 0) break; const q = K.SD(dd, y0, 1); P.push([q[0], y0, dd]); }
    const s = [0]; for (let i = 1; i < P.length; i++) s.push(s[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][2] - P[i - 1][2])); const l = s[s.length - 1] || 1;
    return P.map((p, i) => [p[0], y0 + (y1 - y0) * s[i] / l, p[2]]);
  };
}
