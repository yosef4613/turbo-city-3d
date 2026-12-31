// כלי רכב — ערכת הבנייה של הסירות (r5-boats: הוצאה מ-mesh_boat.js בלי לשנות אף קודקוד בסירות הקיימות): הגוף, הדפנות, הרצפה,
// סיפון החרטום, מעקות, קירות עוטפים, גגות, הגה, צינורות ופנסי הניווט. משתמשים בה mesh_boat.js (3 הסירות של הסיפור) ו-mesh_boats5*.js.
// ציר הסירה: x לאורך (+ לחרטום), y לרוחב (+ ימין), z למעלה מקו המים → three: (y, z, ‎-x).
//
// boatKit(info, lv, H) בונה את הגוף ומחזיר את הכלים. H — מה ששונה בין הדגמים:
//   hull {rake, flare} · topZ(x, sheer) גובה השפה · lev(k) רצועות הצבע בדופן · rimW רוחב השפה · xFore מכאן קדימה סיפון סגור ·
//   rub / inner / rim — צבעי מגן הצד, הדופן הפנימית והשפה · flat — רצפה ישרה (לא עולה עם הסיפון) · zf גובה הרצפה · mastUp — פנס התורן · v5 — תיקוני קצה החרטום של דגמי החנות
import * as THREE from 'three';
import { GeoBuilder, lin } from './geo.js';
import { LG, lightsGeo } from './mesh_car.js';

export const B3 = (x, y, z) => [y, z, -x];
export const lerp = (a, c, t) => a + (c - a) * t;
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export function boatOutline(b) {
  const L = b.L, B = b.B, S = b.shape;
  const bl = L * S.bow, sl = L * S.stern, xs = [];
  const nb = 12, ns = 4;
  for (let i = 0; i <= ns; i++) xs.push(-L / 2 + (sl * i) / ns);
  const mid = Math.max(2, Math.round((L - bl - sl) / (L * 0.12)));
  for (let i = 1; i < mid; i++) xs.push(-L / 2 + sl + ((L - bl - sl) * i) / mid);
  for (let i = 0; i < nb; i++) xs.push(L / 2 - bl + (bl * i) / nb);
  xs.push(L / 2 - bl * 0.02);
  const w = (x) => {
    if (x > L / 2 - bl) { const u = (x - (L / 2 - bl)) / bl; return (B / 2) * Math.pow(Math.max(0, 1 - Math.pow(u, S.bp || 1.9)), S.bq || 0.6); }
    if (x < -L / 2 + sl) { const u = (-L / 2 + sl - x) / sl; return (B / 2) * lerp(1, S.tr, u * u); }
    return B / 2;
  };
  const sheer = (x) => (x > L / 2 - bl * 1.6 ? S.sheer * Math.pow((x - (L / 2 - bl * 1.6)) / (bl * 1.6), 2) : 0);
  return xs.map((x) => [x, Math.max(0.02, w(x)), sheer(x)]);
}

export function boatKit(info, lv, H) {
  const b = info.b, L = b.L, fb = b.fb, zf = H.zf ?? fb; // zf — גובה הרצפה (בסירות של החנות היא נמוכה מהסיפון)
  const Bd = { shell: new GeoBuilder(), glass: new GeoBuilder(), detail: new GeoBuilder(), lights: new GeoBuilder() };
  const glows = [];
  const st = boatOutline(b), bl = L * b.shape.bow;
  st.push([L / 2, 0.02, b.shape.sheer]); // החוד: בלי זה נשאר חריץ פתוח בין שני צדי החרטום

  // ---------- חומרים וכלי בנייה ----------
  const C = (hex, m = 0, r = 0.55) => ({ c: lin(hex), mr: [m, r] });
  const paint = { c: [1, 1, 1], m: 1 };
  const chrome = C('#dfe5ea', 1, 0.16), white = C('#f6f7f5', 0, 0.35), cream = C('#efe7d6', 0, 0.6), dark = C('#22272c', 0.1, 0.5), black = C('#15181b', 0, 0.7);
  const gel = { c: lin((lv && lv.gel) || '#f7f8f6'), m: 0 }; // ג'לקוט לבן — בגוף (מבריק)
  // פאה: ארבע נקודות (three), כיוון החוצה, חומר, נורמלים והצללה לכל קודקוד
  function f4(tgt, p, hint, a, o = {}) {
    const [q0, q1, q2, q3] = p;
    const ux = q2[0] - q0[0], uy = q2[1] - q0[1], uz = q2[2] - q0[2], wx = q3[0] - q1[0], wy = q3[1] - q1[1], wz = q3[2] - q1[2];
    let nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx;
    const l = Math.hypot(nx, ny, nz); if (l < 1e-9) return;
    nx /= l; ny /= l; nz /= l;
    let ord = [0, 1, 2, 0, 2, 3];
    if (nx * hint[0] + ny * hint[1] + nz * hint[2] < 0) { ord = [0, 2, 1, 0, 3, 2]; nx = -nx; ny = -ny; nz = -nz; }
    const shell = tgt === Bd.shell;
    for (const i of ord) {
      const v = p[i], n = o.n ? o.n[i] : null, k = o.s ? o.s[i] : 1;
      const aa = !shell && k !== 1 && a.c ? { ...a, c: [a.c[0] * k, a.c[1] * k, a.c[2] * k] } : a;
      tgt.vert(v[0], v[1], v[2], n ? n[0] : nx, n ? n[1] : ny, n ? n[2] : nz, aa, v[2] * 5, v[1] * 5, shell ? k : undefined);
    }
  }
  const D = Bd.detail, Sh = Bd.shell, Gl = Bd.glass;
  // תיבה בצירי הסירה, כהה למטה. o: tx/ty כיווץ הגג (לאורך / לרוחב), tf/tb כיווץ מהחזית / מאחור, s הצללת הבסיס, top חומר הגג, bot תחתית
  function box(tgt, x0, x1, y0, y1, z0, z1, a, o = {}) {
    const tf = o.tf || 0, tb = o.tb || 0, ty = o.ty || 0, s = o.s == null ? 0.72 : o.s;
    const p = (x, y, z) => B3(x, y, z);
    const lo = [p(x1, y0, z0), p(x1, y1, z0), p(x0, y1, z0), p(x0, y0, z0)], hi = [p(x1 - tf, y0 + ty, z1), p(x1 - tf, y1 - ty, z1), p(x0 + tb, y1 - ty, z1), p(x0 + tb, y0 + ty, z1)];
    const hs = [[0, 0, -1], [1, 0, 0], [0, 0, 1], [-1, 0, 0]], S4 = { s: [s, s, 1, 1] };
    for (let k = 0; k < 4; k++) f4(tgt, [lo[k], lo[(k + 1) % 4], hi[(k + 1) % 4], hi[k]], hs[k], a, S4);
    f4(tgt, hi, [0, 1, 0], o.top || a);
    if (o.bot) f4(tgt, lo, [0, -1, 0], a, { s: [0.5, 0.5, 0.5, 0.5] });
  }
  // כרית: תיבה עם שפה מעוגלת (פאזה) — ריפוד
  const pad = (x0, x1, y0, y1, z0, z1, a, e = 0.05) => { box(D, x0, x1, y0, y1, z0, z1 - e, a, { s: 0.7 }); box(D, x0, x1, y0, y1, z1 - e, z1, a, { tf: e, tb: e, ty: e, s: 1 }); };
  // צינור בין שתי נקודות (בצירי הסירה) — נורמלים עגולים
  function tube(a, c, r, m, seg = 5) {
    const p = B3(...a), q = B3(...c), d = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], l = Math.hypot(...d) || 1, e = d.map((v) => v / l);
    let s = Math.abs(e[1]) > 0.9 ? [1, 0, 0] : [-e[2], 0, e[0]]; const sl = Math.hypot(...s); s = s.map((v) => v / sl);
    const u = [e[1] * s[2] - e[2] * s[1], e[2] * s[0] - e[0] * s[2], e[0] * s[1] - e[1] * s[0]];
    const nn = (k) => { const t = (k * Math.PI * 2) / seg; return [0, 1, 2].map((i) => s[i] * Math.cos(t) + u[i] * Math.sin(t)); };
    for (let k = 0; k < seg; k++) { const n0 = nn(k), n1 = nn(k + 1), at = (o, n) => [o[0] + n[0] * r, o[1] + n[1] * r, o[2] + n[2] * r]; f4(D, [at(p, n0), at(q, n0), at(q, n1), at(p, n1)], nn(k + 0.5), m, { n: [n0, n0, n1, n1] }); }
  }
  const cylB = (x, y, z, r0, r1, len, axis, a, seg = 10) => { const c = B3(x, y, z); D.cyl(c[0], c[1], c[2], r0, r1, len, axis, a, seg); };
  const ring = (x, y, z, R, r, a, axis = 'x', seg = 14) => { // טבעת: axis x — ניצבת לרוחב (על דופן), z — פונה קדימה
    const c = B3(x, y, z), m = new THREE.Matrix4(); if (axis === 'x') m.makeRotationY(Math.PI / 2); m.setPosition(c[0], c[1], c[2]);
    D.addGeom(new THREE.TorusGeometry(R, r, 6, seg), m, a);
  };
  // דגל ישראל על מוט נטוי בירכתיים (מתנפנף — שלושה מקטעים)
  const flag = (x, z, s = 1) => {
    tube([x, 0, z], [x - 0.22 * s, 0, z + 1.15 * s], 0.016 * s, chrome);
    const wF = C('#f6f8fa', 0, 0.8), bl2 = C('#1f4fa8', 0, 0.8), pt = (k, h) => [x - 0.2 * s - k * 0.24 * s, Math.sin(k * 2.1) * 0.05 * s, z + h * s];
    for (let k = 0; k < 3; k++) for (const [h0, h1, m] of [[0.62, 0.67, wF], [0.67, 0.73, bl2], [0.73, 0.97, wF], [0.97, 1.03, bl2], [1.03, 1.08, wF]]) for (const sd of [1, -1]) f4(D, [B3(...pt(k, h0)), B3(...pt(k + 1, h0)), B3(...pt(k + 1, h1)), B3(...pt(k, h1))], [sd, 0, 0], m);
    for (const sd of [1, -1]) f4(D, [[sd * 0.012 + 0.03 * s, z + 0.8 * s, -x + 0.5 * s], [sd * 0.012 + 0.03 * s, z + 0.85 * s, -x + 0.44 * s], [sd * 0.012 + 0.03 * s, z + 0.9 * s, -x + 0.5 * s], [sd * 0.012 + 0.03 * s, z + 0.85 * s, -x + 0.56 * s]], [sd, 0, 0], bl2);
  };

  // ---------- הגוף ----------
  const HP = H.hull, topZ = H.topZ;
  const keel = (x) => { const u = (x + L / 2) / L; return -b.draft * (u > 0.7 ? Math.max(0.1, 1 - Math.pow((u - 0.7) / 0.3, 1.4) * 0.9) : 1); };
  const at = (x) => { if (x <= st[0][0]) return [st[0][1], st[0][2]]; for (let i = 0; i + 1 < st.length; i++) if (x <= st[i + 1][0]) { const k = (x - st[i][0]) / (st[i + 1][0] - st[i][0] || 1); return [lerp(st[i][1], st[i + 1][1], k), lerp(st[i][2], st[i + 1][2], k)]; } const e = st[st.length - 1]; return [e[1], e[2]]; };
  const fOf = (x) => clamp((x - (L / 2 - bl)) / bl, 0, 1);
  // נקודה על הדופן (x תחנה, גובה z, צד)
  const hp = (x, z, sd) => {
    const [w, sh] = at(x), T = topZ(x, sh), f = fOf(x), k = clamp(1 - z / T, 0, 1.5);
    if (z < 0) { // מתחת למים: V אל השדרית
      const kd = keel(x), q = clamp(z / kd, 0, 1), w0 = w * (0.93 - HP.flare * f * 0.95);
      return B3(x - HP.rake * f * f * (1 + 0.25 * q), sd * Math.max(0.012, w0 * (1 - Math.pow(q, 1.4) * 0.96)), z);
    }
    return B3(x - HP.rake * f * f * k, sd * Math.max(0.015, w * (1 - 0.07 * k - HP.flare * f * k)), z);
  };
  const mk = (hex, m = 0) => ({ c: lin(hex), m });
  const boot = mk(lv.boot), stripe = mk(lv.stripe);
  // הרמות: [גובה לפי x, חומר של הרצועה שמעליה, הצללה]
  const bootZ = Math.min(0.16, fb * 0.12) + 0.03;
  const lev = H.lev({ keel, fOf, bootZ, boot, stripe, paint, gel, mk });
  const N = st.length, K = lev.length, G = [];
  for (let i = 0; i < N; i++) { const x = st[i][0], T = topZ(x, st[i][2]); G.push(lev.map(([z]) => z(x, T))); }
  const PT = [1, -1].map((sd) => st.map((s, i) => G[i].map((z) => hp(s[0], z, sd))));
  [1, -1].forEach((sd, q) => {
    const P = PT[q], nr = [];
    for (let i = 0; i < N; i++) { nr.push([]); for (let k = 0; k < K; k++) {
      const a = P[Math.max(0, i - 1)][k], c = P[Math.min(N - 1, i + 1)][k], d = P[i][Math.max(0, k - 1)], e = P[i][Math.min(K - 1, k + 1)];
      const u = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], w = [e[0] - d[0], e[1] - d[1], e[2] - d[2]];
      let n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]]; const l = Math.hypot(...n) || 1; n = n.map((v) => v / l); if (n[0] * sd < 0) n = n.map((v) => -v);
      nr[i].push(n);
    } }
    for (let i = 0; i + 1 < N; i++) for (let k = 0; k + 1 < K; k++) {
      const ao = (kk) => { const z = G[i][kk]; return z < bootZ ? 0.6 : lerp(0.74, 1, clamp((z - bootZ) / (fb * 0.6), 0, 1)); };
      f4(Sh, [P[i][k], P[i + 1][k], P[i + 1][k + 1], P[i][k + 1]], [sd, 0, 0], lev[k][1], { n: [nr[i][k], nr[i + 1][k], nr[i + 1][k + 1], nr[i][k + 1]], s: [ao(k), ao(k), ao(k + 1), ao(k + 1)] });
    }
  });
  for (let k = 0; k + 1 < K; k++) f4(Sh, [PT[1][0][k], PT[0][0][k], PT[0][0][k + 1], PT[1][0][k + 1]], [0, 0, 1], lev[k][1], { s: [0.8, 0.8, 0.95, 0.95] });
  for (let k = 0; k + 1 < K; k++) f4(Sh, [PT[1][N - 1][k], PT[0][N - 1][k], PT[0][N - 1][k + 1], PT[1][N - 1][k + 1]], [0, 0, -1], lev[k][1]);
  // שפת הדופן (גלגל עליון), הצד הפנימי של קיר הסיפון, ומגן צד
  const rimW = H.rimW;
  const tp = (i, inn = 0, dz = 0) => (sd) => { const [x, w, sh] = st[i]; return B3(x, sd * Math.max(0.01, w - inn), topZ(x, sh) + dz); };
  const xFore = H.xFore; // מכאן קדימה — סיפון חרטום סגור (בלי דופן פנימית)
  const rub = H.rub ? C(...H.rub) : chrome, inner = H.inner ? C(...H.inner) : cream, rim = H.rim ? C(...H.rim) : null; // rim — שפה מעץ (בפרטים) במקום ג'לקוט
  for (let i = 0; i + 1 < N; i++) for (const sd of [1, -1]) {
    const x0 = st[i][0], x1 = st[i + 1][0];
    f4(rim ? D : Sh, [tp(i)(sd), tp(i + 1)(sd), tp(i + 1, rimW, 0.015)(sd), tp(i, rimW, 0.015)(sd)], [0, 1, 0], rim || gel);
    if (x1 <= xFore + 0.3) { const q = (j, z) => { const [x, w, sh] = st[j]; if (z == null) return B3(x, sd * Math.max(0.01, w - rimW), topZ(x, sh) + 0.015); const zi = z + (H.flat ? 0 : sh), p = hp(x, zi, 1); return [sd * Math.max(0.01, p[0] - rimW), zi, p[2]]; }; f4(D, [q(i, zf), q(i + 1, zf), q(i + 1), q(i)], [-sd, 0, 0], inner, { s: [0.5, 0.5, 0.95, 0.95] }); }
    // מגן הצד: רצועה בולטת מתחת לשפה
    const r = (j, z, out) => { const [x, , sh] = st[j], p = hp(x, topZ(x, sh) - z, sd); return [p[0] + sd * out, p[1], p[2] - (H.v5 ? out * fOf(x) * 0.9 : 0)]; }; // v5 — הבליטה גם קדימה, לאורך החרטום
    f4(D, [r(i, 0.13, 0.02), r(i + 1, 0.13, 0.02), r(i + 1, 0.06, 0.035), r(i, 0.06, 0.035)], [sd, 0, 0], rub); f4(D, [r(i, 0.06, 0.035), r(i + 1, 0.06, 0.035), r(i + 1, 0.02, 0), r(i, 0.02, 0)], [0, 1, 0], rub);
    void x0;
  }
  { const [x, w] = st[0], T = topZ(x, 0); f4(D, [B3(x + 0.12, -(w - rimW), zf), B3(x + 0.12, w - rimW, zf), B3(x + 0.12, w - rimW, T), B3(x + 0.12, -(w - rimW), T)], [0, 0, -1], cream, { s: [0.5, 0.5, 0.95, 0.95] }); f4(Sh, [B3(x, -w, T), B3(x, w, T), B3(x + 0.12, w - rimW, T + 0.015), B3(x + 0.12, -(w - rimW), T + 0.015)], [0, 1, 0], gel); }
  // רצפה: לוחות (פסים לאורך) — טיק ביאכטה ובסירת המנוע, עץ בסירת הדיג; כהה ליד הדפנות
  const floor = (x0, x1, a, a2, n, zz = zf, wMax = 99) => {
    const xs = [x0, ...st.map((s) => s[0]).filter((x) => x > x0 + 0.05 && x < x1 - 0.05), x1];
    for (let i = 0; i + 1 < xs.length; i++) { const s0 = at(xs[i])[1], s1 = at(xs[i + 1])[1], z = (s) => zz + (H.flat ? 0 : s), pa = hp(xs[i], Math.min(z(s0), fb + s0), 1), pb = hp(xs[i + 1], Math.min(z(s1), fb + s1), 1), w0 = Math.min(wMax, Math.max(0.02, pa[0] - rimW)), w1 = Math.min(wMax, Math.max(0.02, pb[0] - rimW)), xa = -pa[2], xb = -pb[2]; for (let k = 0; k < n; k++) { const t0 = (k / n) * 2 - 1, t1 = ((k + 1) / n) * 2 - 1, e = (t) => (Math.abs(t) > 0.9 ? 0.6 : 1); f4(D, [B3(xa, t0 * w0, z(s0) + 0.004), B3(xa, t1 * w0, z(s0) + 0.004), B3(xb, t1 * w1, z(s1) + 0.004), B3(xb, t0 * w1, z(s1) + 0.004)], [0, 1, 0], k % 2 ? a : a2, { s: [e(t0), e(t1), e(t1), e(t0)] }); } }
  };
  // סיפון חרטום מקומר מ-x0 עד החוד
  const foredeck = (x0, crown, a, tgt = Sh) => {
    const xs = [x0, ...st.map((s) => s[0]).filter((x) => x > x0 + 0.05)];
    const p = (x, t) => { const [w, sh] = at(x), h = topZ(x, sh) + 0.015; return B3(x, t * (H.v5 ? Math.max(0, w - rimW * 0.9) : w - rimW * 0.9), h + crown * (1 - t * t) * clamp((w / b.B) * 2, 0, 1)); };
    const T = [-1, -0.6, -0.2, 0.2, 0.6, 1];
    const nn = (x, t) => { const n = [t * crown * 1.6 / (b.B / 2), 1, 0.06], l = Math.hypot(...n); return n.map((v) => v / l); };
    for (let i = 0; i + 1 < xs.length; i++) for (let k = 0; k < 5; k++) f4(tgt, [p(xs[i], T[k]), p(xs[i], T[k + 1]), p(xs[i + 1], T[k + 1]), p(xs[i + 1], T[k])], [0, 1, 0], a, { n: [nn(xs[i], T[k]), nn(xs[i], T[k + 1]), nn(xs[i + 1], T[k + 1]), nn(xs[i + 1], T[k])] });
    // הקיר שמתחת לסיפון החרטום (פונה אחורה — אל התא)
    for (let k = 0; k < 5; k++) { const lo = (t) => { const w = at(x0)[0] - rimW * 0.9; return B3(x0, t * w, zf); }; f4(D, [lo(T[k]), lo(T[k + 1]), p(x0, T[k + 1]), p(x0, T[k])], [0, 0, 1], cream, { s: [0.45, 0.45, 0.85, 0.85] }); }
    return (x, t = 0) => { const q = p(x, t); return q[1]; };
  };
  // מעקה צינורות לאורך השפה מ-x0 עד x1 (קו עליון, קו אמצע ורגליים)
  const rails = (x0, x1, h, n, mid = true, inn = 0.08, close = false, r = 0.017) => {
    const P = []; for (let i = 0; i <= n; i++) { const x = lerp(x0, x1, i / n), [w, sh] = at(x); P.push([x, Math.max(0.05, w - inn), topZ(x, sh)]); }
    for (const sd of [1, -1]) for (let i = 0; i <= n; i++) {
      const p = P[i], u = [p[0] + (i === n ? 0.06 : 0), sd * p[1], p[2] + h];
      tube([p[0], sd * p[1], p[2]], u, r, chrome, 4);
      if (i < n) { const q = P[i + 1], v = [q[0] + (i + 1 === n ? 0.06 : 0), sd * q[1], q[2] + h]; tube(u, v, r * 1.25, chrome, 5); if (mid) tube([p[0], sd * p[1], p[2] + h * 0.5], [q[0], sd * q[1], q[2] + h * 0.5], r * 0.7, chrome, 3); }
    }
    if (close) { const p = P[n]; tube([p[0] + 0.06, -p[1], p[2] + h], [p[0] + 0.06, p[1], p[2] + h], r * 1.25, chrome, 5); }
  };
  // קיר עוטף לפי חצי־מתאר [[x, w]…] מאחור לחוד, מגובה z0 עד z1; lean — כמה x נסוג לכל מטר גובה (מקדימה), tum — כמה הוא צר
  const wrap = (tgt, prof, z0, z1, zb, lean, tum, a, s = [1, 1], out = 0) => {
    const xm = prof[prof.length - 1][0], xa = prof[0][0];
    const p = ([x, w], z, sd) => { const f = Math.pow(clamp((x - xa) / (xm - xa), 0, 1), 3); return B3(x - lean * (z - zb) * f + out * f, sd * Math.max(0, w - tum * (z - zb) + out), z); };
    const nr = (i, sd) => { const q0 = prof[Math.max(0, i - 1)], q1 = prof[Math.min(prof.length - 1, i + 1)], dx = q1[0] - q0[0], dw = q1[1] - q0[1], l = Math.hypot(dx, dw) || 1; const n = [(sd * dx) / l, tum * 0.7 + lean * 0.4 * Math.max(0, -dw / l), dw / l], q = Math.hypot(...n); return n.map((v) => v / q); };
    for (const sd of [1, -1]) for (let i = 0; i + 1 < prof.length; i++) { const n0 = nr(i, sd), n1 = i + 2 === prof.length && prof[i + 1][1] < 0.05 ? [0, lean * 0.4, -1] : nr(i + 1, sd); f4(tgt, [p(prof[i], z0, sd), p(prof[i + 1], z0, sd), p(prof[i + 1], z1, sd), p(prof[i], z1, sd)], [sd, 0, -0.5], a, { n: [n0, n1, n1, n0], s: [s[0], s[0], s[1], s[1]] }); }
    return p;
  };
  // גג לפי אותו מתאר (מניפה לרוחב), עם עובי
  const roof = (prof, z, th, a, top, grow = 1, tgt = Sh) => {
    const q = prof.map(([x, w]) => [x * 1, w * grow]);
    for (const sd of [1, -1]) for (let i = 0; i + 1 < q.length; i++) f4(tgt, [B3(q[i][0], sd * q[i][1], z), B3(q[i + 1][0], sd * q[i + 1][1], z), B3(q[i + 1][0], sd * q[i + 1][1], z + th), B3(q[i][0], sd * q[i][1], z + th)], [sd, 0, -0.5], a);
    f4(tgt, [B3(q[0][0], -q[0][1], z), B3(q[0][0], q[0][1], z), B3(q[0][0], q[0][1], z + th), B3(q[0][0], -q[0][1], z + th)], [0, 0, 1], a);
    for (let i = 0; i + 1 < q.length; i++) { const e = [B3(q[i][0], -q[i][1], z + th), B3(q[i][0], q[i][1], z + th), B3(q[i + 1][0], q[i + 1][1], z + th), B3(q[i + 1][0], -q[i + 1][1], z + th)]; f4(tgt, e, [0, 1, 0], top || a); f4(D, e.map((v) => [v[0], z, v[2]]), [0, -1, 0], C('#b9c0c4', 0, 0.7), { s: [0.6, 0.6, 0.6, 0.6] }); }
  };
  const pane = (p, hint, t = 1) => f4(Gl, p, hint, { t });
  // הגה: טבעת, שלושה חישורים וציר
  const wheel = (x, y, z, r, tilt = 0.5) => { const c = B3(x, y, z), m = new THREE.Matrix4().makeRotationX(-tilt).setPosition(c[0], c[1], c[2]); D.addGeom(new THREE.TorusGeometry(r, r * 0.11, 5, 14), m, black); for (let k = 0; k < 3; k++) { const a = (k / 3) * Math.PI * 2 + 0.5; D.addGeom(new THREE.BoxGeometry(r, r * 0.12, r * 0.06), new THREE.Matrix4().makeRotationX(-tilt).setPosition(c[0], c[1], c[2]).multiply(new THREE.Matrix4().makeRotationZ(a)).multiply(new THREE.Matrix4().makeTranslation(r / 2, 0, 0)), chrome); } tube([x, y, z], [x + 0.25, y, z - 0.1], 0.03, dark); };
  const cleat = (x, y, z) => { box(D, x - 0.11, x + 0.11, y - 0.018, y + 0.018, z + 0.035, z + 0.06, chrome); box(D, x - 0.035, x + 0.035, y - 0.018, y + 0.018, z, z + 0.04, chrome); };
  const headAt = [L * 0.3, fb + at(L * 0.3)[1] + 0.3];

  // גימור: פנסי הניווט והזרקור, והרכבת הגאומטריות. headAt — מקום הזרקור [x, z]
  const finish = (headAt) => {
    // פנסי ניווט: ירוק ימין, אדום שמאל, לבן בתורן ובירכתיים — במקומות הקבועים של specs.js
    const nav = info.nav, nk = H.navK || 1; // navK — גודל הפנסים (קטן באופנוע ים)
    const navL = (x, y, z, col, n) => {
      const c = B3(x, y, z);
      if (nk === 1) box(D, x - 0.06, x + 0.06, y - 0.05, y + 0.05, z - 0.1, z - 0.03, dark); else box(D, x - 0.06 * nk, x + 0.06 * nk, y - 0.05 * nk, y + 0.05 * nk, z - 0.1, z - 0.03 * nk, dark);
      Bd.lights.rbox(c[0], c[1], c[2], 0.09 * nk, 0.07 * nk, 0.12 * nk, 0.02 * nk, { c: lin(col), mr: [0, 0.2], g: LG.aux }, 1);
      glows.push({ p: c, n, size: 0.55 * nk, g: LG.aux, col, omni: true });
    };
    navL(nav.side[0], nav.side[1], nav.side[2], '#20d050', [1, 0, 0]);
    navL(nav.side[0], -nav.side[1], nav.side[2], '#ff2020', [-1, 0, 0]);
    navL(nav.mast[0], nav.mast[1], nav.mast[2] + H.mastUp, '#fff4d8', [0, 1, 0]);
    navL(nav.stern[0], nav.stern[1], nav.stern[2], '#fff4d8', [0, 0, 1]);
    { // זרקור קדמי (head)
      const c = B3(headAt[0], 0, headAt[1]);
      if (H.v5) { // בית כהה מעוגל ופנס שפונה קדימה: עם UV מלא (0..1) החומר של הפנסים מצייר קערות ועדשות
        const w = nk < 1 ? 0.075 : 0.14, h = nk < 1 ? 0.034 : 0.05, d = 0.1 * nk, z = c[2] - d / 2 - 0.004, a = { c: lin('#cfd7de'), mr: [0.2, 0.1], g: LG.head };
        D.cbox(c[0], c[1], c[2], w * 2 + 0.03 * nk, h * 2 + 0.03 * nk, d, 0.02 * nk, dark);
        for (const [u, v] of [[0, 0], [1, 1], [1, 0], [0, 0], [0, 1], [1, 1]]) Bd.lights.vert(c[0] - w + 2 * w * u, c[1] - h + 2 * h * v, z, 0, 0, -1, a, u, v);
      } else Bd.lights.rbox(c[0], c[1], c[2], 0.16 * nk, 0.12 * nk, 0.08 * nk, 0.03 * nk, { c: lin('#cfd7de'), mr: [0.2, 0.1], g: LG.head }, 1);
      glows.push({ p: [c[0], c[1], c[2] - 0.06], n: [0, 0, -1], size: 0.9, g: LG.head, col: '#fff4e0' });
    }
    return {
      shell: Bd.shell.build('paint'), glass: Bd.glass.build('plain'), detail: Bd.detail.build('detail'), lights: lightsGeo(Bd.lights),
      glows, wheels: [],
    };
  };
  return {
    Bd, D, Sh, Gl, Li: Bd.lights, glows, st, bl, L, B: b.B, fb, zf, C, mk, paint, chrome, white, cream, dark, black, gel, boot, stripe, rimW, bootZ,
    f4, box, pad, tube, cylB, ring, flag, topZ, keel, at, fOf, hp, floor, foredeck, rails, wrap, roof, pane, wheel, cleat, finish, headAt,
  };
}
