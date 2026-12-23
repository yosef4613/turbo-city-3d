// כלי רכב — 3 הסירות של השחקן (סבב 4 — המראה נבנה מחדש): סירת מנוע, יאכטה וסירת דייגים. המידות, גובה הסיפון, המושבים ומקומות
// הפנסים — כמו קודם (specs.js); כאן רק הצורה:
//  · גוף חלק מקו הסיפון של המחצבה (boatOutline): חרטום נוטה ונפתח, שדרת צד (chine), צבע תחתית, פס צבע ומגן צד.
//  · סירת מנוע — דופן פנימית, שמשה עוטפת במסגרת כרום, לוח מחוונים והגה, מושבים מרופדים, ספסל אחורי, מנוע חיצוני עם מדחף, מעקה.
//  · יאכטה — סלון עם חלונות משופעים לכל האורך, גשר עליון עם גג, קשת מכ"ם, מיטות שיזוף, סיפון טיק, פלטפורמת רחצה וסירת גומי.
//  · סירת דייגים — קיר סיפון, תא הגה עם משקופים וגג בולט, תורן עם כבלים, קשת, תוף רשת, ארגזים, מצופים וצמיגים.
// הצללה אפויה: בגוף — aAO, בפרטים — בצבע הקודקוד.
// ציר הסירה: x לאורך (+ לחרטום), y לרוחב (+ ימין), z למעלה מקו המים → three: (y, z, ‎-x). הראשית — על קו המים במרכז.
import * as THREE from 'three';
import { GeoBuilder, lin } from './geo.js';
import { LG, lightsGeo } from './mesh_car.js';
import { mkInfo } from './specs.js';

const B3 = (x, y, z) => [y, z, -x];
const lerp = (a, c, t) => a + (c - a) * t;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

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

// r5-boats: כניסה אחת לכל הסירות. custom — מה שהשחקן בחר לסירה שלו: {stripe, up: {engine, tank, fishing, elec, design}} (boats/catalog.js).
// דגם עם צורה משלו — mesh_boats5.js; אחרת הצורה של b.as (סירת הסיפור הקרובה), מתוחה למידות של הדגם.
const AS = new Map();
export function buildBoat(info, custom = null) {
  if (!custom && info.fish0) custom = { stripe: null, up: { engine: 0, tank: 0, fishing: info.fish0, elec: 0, design: 0 } }; // ציוד הדיג מהמפעל
  const lv = custom && custom.stripe ? { ...info.b.lv, stripe: custom.stripe } : info.b.lv;
  if (!info.b.as) return buildBase(info, lv);
  if (!AS.has(info.b.as)) AS.set(info.b.as, mkInfo(info.b.as));
  const base = AS.get(info.b.as), B0 = base.b, k = [info.b.B / B0.B, info.b.fb / B0.fb, info.b.L / B0.L];
  const G = buildBase({ ...base, b: { ...B0, lv } }, lv);
  if (k.some((v) => Math.abs(v - 1) > 1e-3)) {
    for (const g of [G.shell, G.glass, G.detail, G.lights]) if (g) g.scale(k[0], k[1], k[2]);
    for (const q of G.glows) q.p = [q.p[0] * k[0], q.p[1] * k[1], q.p[2] * k[2]];
  }
  return G;
}

function buildBase(info, lv) {
  const b = info.b, L = b.L, fb = b.fb, id = info.id;
  const Bd = { shell: new GeoBuilder(), glass: new GeoBuilder(), detail: new GeoBuilder(), lights: new GeoBuilder() };
  const glows = [];
  const st = boatOutline(b), bl = L * b.shape.bow;
  st.push([L / 2, 0.02, b.shape.sheer]); // החוד: בלי זה נשאר חריץ פתוח בין שני צדי החרטום

  // ---------- חומרים וכלי בנייה ----------
  const C = (hex, m = 0, r = 0.55) => ({ c: lin(hex), mr: [m, r] });
  const paint = { c: [1, 1, 1], m: 1 };
  const chrome = C('#dfe5ea', 1, 0.16), white = C('#f6f7f5', 0, 0.35), cream = C('#efe7d6', 0, 0.6), dark = C('#22272c', 0.1, 0.5), black = C('#15181b', 0, 0.7);
  const gel = { c: lin('#f7f8f6'), m: 0 }; // ג'לקוט לבן — בגוף (מבריק)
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
  const HP = { motorboat: { rake: 0.95, flare: 0.5, top: 0.32 }, yacht: { rake: 2.9, flare: 0.5, top: 0.5 }, fishboat: { rake: 1.0, flare: 0.5, top: 0.5 } }[id] || { rake: L * 0.12, flare: 0.45, top: 0.3 };
  // top — הדופן נמשכת מעל הסיפון (קיר סיפון): הרצפה נשארת ב-fb, ומסביבה שפה
  const topZ = (x, sh) => {
    if (id === 'yacht') return fb + sh + 0.12 + 0.34 * clamp((x - L * 0.08) / (L * 0.2), 0, 1);
    if (id === 'fishboat') return fb + sh * 1.5 + 0.42 + 0.12 * clamp((x - L * 0.1) / (L * 0.3), 0, 1);
    return fb + sh + 0.32 - 0.2 * clamp((x - L * 0.12) / (L * 0.38), 0, 1);
  };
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
  const boot = mk(lv.boot), stripe = mk(lv.stripe), top0 = id === 'motorboat' ? gel : paint;
  // הרמות: [גובה לפי x, חומר של הרצועה שמעליה, הצללה]
  const bootZ = Math.min(0.16, fb * 0.12) + 0.03;
  const lev = {
    motorboat: [[(x) => keel(x) * 0.98, boot], [(x) => keel(x) * 0.35, boot], [() => bootZ, gel], [() => bootZ + 0.05, paint], [(x, T) => T * 0.52, stripe], [(x, T) => T * 0.52 + 0.17 - 0.08 * fOf(x), gel], [(x, T) => T * 0.52 + 0.2 - 0.06 * fOf(x), paint], [(x, T) => T - 0.26, top0], [(x, T) => T, null]],
    yacht: [[(x) => keel(x) * 0.98, boot], [(x) => keel(x) * 0.3, boot], [() => bootZ, gel], [() => bootZ + 0.08, paint], [(x, T) => T * 0.45, paint], [(x, T) => T - 0.72, stripe], [(x, T) => T - 0.56, paint], [(x, T) => T, null]],
    fishboat: [[(x) => keel(x) * 0.98, boot], [(x) => keel(x) * 0.3, boot], [() => bootZ, gel], [() => bootZ + 0.05, paint], [(x, T) => T * 0.55, paint], [(x, T) => T - 0.46, stripe], [(x, T) => T - 0.3, paint], [(x, T) => T, null]],
  }[id] || [[(x) => keel(x), boot], [() => bootZ, paint], [(x, T) => T, null]];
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
  const rimW = id === 'motorboat' ? 0.2 : id === 'yacht' ? 0.16 : 0.18;
  const tp = (i, inn = 0, dz = 0) => (sd) => { const [x, w, sh] = st[i]; return B3(x, sd * Math.max(0.01, w - inn), topZ(x, sh) + dz); };
  const xFore = id === 'motorboat' ? 0.95 : id === 'yacht' ? 99 : L * 0.3; // מכאן קדימה — סיפון חרטום סגור (בלי דופן פנימית)
  const rub = id === 'motorboat' ? C('#2b3238', 0.2, 0.45) : id === 'yacht' ? chrome : C('#8a5a34', 0, 0.7);
  for (let i = 0; i + 1 < N; i++) for (const sd of [1, -1]) {
    const x0 = st[i][0], x1 = st[i + 1][0];
    f4(id === 'fishboat' ? D : Sh, [tp(i)(sd), tp(i + 1)(sd), tp(i + 1, rimW, 0.015)(sd), tp(i, rimW, 0.015)(sd)], [0, 1, 0], id === 'fishboat' ? C('#c08a55', 0, 0.65) : gel);
    if (x1 <= xFore + 0.3) { const q = (j, z) => { const [x, w, sh] = st[j]; if (z == null) return B3(x, sd * Math.max(0.01, w - rimW), topZ(x, sh) + 0.015); const zf = z + sh * (id === 'motorboat' ? 0 : 1), p = hp(x, zf, 1); return [sd * Math.max(0.01, p[0] - rimW), zf, p[2]]; }; f4(D, [q(i, fb), q(i + 1, fb), q(i + 1), q(i)], [-sd, 0, 0], id === 'fishboat' ? C('#e9e2d2', 0, 0.6) : cream, { s: [0.5, 0.5, 0.95, 0.95] }); }
    // מגן הצד: רצועה בולטת מתחת לשפה
    const r = (j, z, out) => { const [x, , sh] = st[j], p = hp(x, topZ(x, sh) - z, sd); return [p[0] + sd * out, p[1], p[2]]; };
    f4(D, [r(i, 0.13, 0.02), r(i + 1, 0.13, 0.02), r(i + 1, 0.06, 0.035), r(i, 0.06, 0.035)], [sd, 0, 0], rub); f4(D, [r(i, 0.06, 0.035), r(i + 1, 0.06, 0.035), r(i + 1, 0.02, 0), r(i, 0.02, 0)], [0, 1, 0], rub);
    void x0;
  }
  { const [x, w] = st[0], T = topZ(x, 0); f4(D, [B3(x + 0.12, -(w - rimW), fb), B3(x + 0.12, w - rimW, fb), B3(x + 0.12, w - rimW, T), B3(x + 0.12, -(w - rimW), T)], [0, 0, -1], cream, { s: [0.5, 0.5, 0.95, 0.95] }); f4(Sh, [B3(x, -w, T), B3(x, w, T), B3(x + 0.12, w - rimW, T + 0.015), B3(x + 0.12, -(w - rimW), T + 0.015)], [0, 1, 0], gel); }
  // רצפה: לוחות (פסים לאורך) — טיק ביאכטה ובסירת המנוע, עץ בסירת הדיג; כהה ליד הדפנות
  const floor = (x0, x1, a, a2, n, zz = fb, wMax = 99) => {
    const xs = [x0, ...st.map((s) => s[0]).filter((x) => x > x0 + 0.05 && x < x1 - 0.05), x1];
    for (let i = 0; i + 1 < xs.length; i++) { const s0 = at(xs[i])[1], s1 = at(xs[i + 1])[1], z = (s) => zz + (id === 'motorboat' ? 0 : s), pa = hp(xs[i], Math.min(z(s0), fb + s0), 1), pb = hp(xs[i + 1], Math.min(z(s1), fb + s1), 1), w0 = Math.min(wMax, Math.max(0.02, pa[0] - rimW)), w1 = Math.min(wMax, Math.max(0.02, pb[0] - rimW)), xa = -pa[2], xb = -pb[2]; for (let k = 0; k < n; k++) { const t0 = (k / n) * 2 - 1, t1 = ((k + 1) / n) * 2 - 1, e = (t) => (Math.abs(t) > 0.9 ? 0.6 : 1); f4(D, [B3(xa, t0 * w0, z(s0) + 0.004), B3(xa, t1 * w0, z(s0) + 0.004), B3(xb, t1 * w1, z(s1) + 0.004), B3(xb, t0 * w1, z(s1) + 0.004)], [0, 1, 0], k % 2 ? a : a2, { s: [e(t0), e(t1), e(t1), e(t0)] }); } }
  };
  // סיפון חרטום מקומר מ-x0 עד החוד
  const foredeck = (x0, crown, a, tgt = Sh) => {
    const xs = [x0, ...st.map((s) => s[0]).filter((x) => x > x0 + 0.05)];
    const p = (x, t) => { const [w, sh] = at(x), h = topZ(x, sh) + 0.015; return B3(x, t * (w - rimW * 0.9), h + crown * (1 - t * t) * clamp((w / b.B) * 2, 0, 1)); };
    const T = [-1, -0.6, -0.2, 0.2, 0.6, 1];
    const nn = (x, t) => { const n = [t * crown * 1.6 / (b.B / 2), 1, 0.06], l = Math.hypot(...n); return n.map((v) => v / l); };
    for (let i = 0; i + 1 < xs.length; i++) for (let k = 0; k < 5; k++) f4(tgt, [p(xs[i], T[k]), p(xs[i], T[k + 1]), p(xs[i + 1], T[k + 1]), p(xs[i + 1], T[k])], [0, 1, 0], a, { n: [nn(xs[i], T[k]), nn(xs[i], T[k + 1]), nn(xs[i + 1], T[k + 1]), nn(xs[i + 1], T[k])] });
    // הקיר שמתחת לסיפון החרטום (פונה אחורה — אל התא)
    for (let k = 0; k < 5; k++) { const lo = (t) => { const w = at(x0)[0] - rimW * 0.9; return B3(x0, t * w, fb); }; f4(D, [lo(T[k]), lo(T[k + 1]), p(x0, T[k + 1]), p(x0, T[k])], [0, 0, 1], cream, { s: [0.45, 0.45, 0.85, 0.85] }); }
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

  if (id === 'motorboat') {
    const vin = C(lv.stripe, 0, 0.5), vinW = C('#f3efe6', 0, 0.5);
    floor(-2.88, 0.95, C('#c9995f', 0, 0.6), C('#b98750', 0, 0.6), 9);
    const fz = foredeck(0.95, 0.12, gel);
    // פס צבע ופתח על סיפון החרטום
    for (const sd of [1, -1]) f4(D, [B3(1.15, sd * 0.36, fz(1.15, sd * 0.34) + 0.008), B3(1.15, sd * 0.52, fz(1.15, sd * 0.5) + 0.008), B3(2.62, sd * 0.13, fz(2.62, sd * 0.3) + 0.012), B3(2.62, sd * 0.07, fz(2.62, sd * 0.15) + 0.012)], [0, 1, 0], vin);
    box(D, 1.45, 1.95, -0.24, 0.24, fz(1.7) - 0.02, fz(1.7) + 0.03, C('#dfe6ea', 0, 0.3), { tf: 0.03, tb: 0.03, ty: 0.03, top: C('#31424f', 0.1, 0.12), s: 1 });
    // לוח מחוונים, מד, והגה (הנהג משמאל)
    box(D, 0.62, 0.98, -0.98, 0.98, fb + 0.02, fb + 0.46, vinW, { tb: 0.06, s: 0.5 });
    box(D, 0.66, 1.0, -0.84, -0.1, fb + 0.46, fb + 0.62, dark, { tb: 0.1, ty: 0.04, s: 0.9 });
    for (const [y, r] of [[-0.64, 0.055], [-0.45, 0.07], [-0.26, 0.055]]) cylB(0.665, y, fb + 0.55, r, r, 0.03, 'z', C('#e8edf0', 0.2, 0.2), 10);
    box(D, 0.655, 0.67, 0.2, 0.72, fb + 0.12, fb + 0.38, C('#b98750', 0, 0.45)); // תא כפפות מעץ
    wheel(0.5, -0.45, fb + 0.56, 0.19, 0.55);
    // שמשה עוטפת: חמש לוחות על קשת, מסגרת כרום
    { const base = [[0.42, -1.08], [0.86, -0.92], [1.08, -0.42], [1.08, 0.42], [0.86, 0.92], [0.42, 1.08]], zb = (x, y) => topZ(x, at(x)[1]) + (Math.abs(y) < 0.6 ? 0.1 : 0.03), h = 0.46;
      const up = base.map(([x, y], i) => [x - 0.32 + (i === 0 || i === 5 ? 0.1 : 0), y * 0.93, zb(x, y) + (i === 0 || i === 5 ? h * 0.55 : h)]);
      for (let i = 0; i < 5; i++) { const a = [...base[i], zb(...base[i])], c = [...base[i + 1], zb(...base[i + 1])]; pane([B3(...a), B3(...c), B3(...up[i + 1]), B3(...up[i])], [i === 0 ? -1 : i === 4 ? 1 : 0, 0.3, -1]); tube(up[i], up[i + 1], 0.018, chrome); tube(a, up[i], 0.015, chrome, 4); if (i === 4) tube(c, up[5], 0.015, chrome, 4); tube(a, c, 0.014, chrome, 4); } }
    // שני מושבים מרופדים (הישבן בגובה הסיפון + 0.42), ספסל אחורי עם משטח שיזוף
    for (const y of [-0.45, 0.45]) { cylB(0.24, y, fb + 0.15, 0.06, 0.06, 0.3, 'y', chrome, 8); pad(-0.02, 0.5, y - 0.28, y + 0.28, fb + 0.28, fb + 0.42, vinW); pad(0.02, 0.44, y - 0.17, y + 0.17, fb + 0.4, fb + 0.45, vin, 0.03); box(D, -0.14, 0.02, y - 0.28, y + 0.28, fb + 0.36, fb + 1.0, vinW, { tf: 0.06, ty: 0.05, s: 0.8 }); box(D, 0.0, 0.035, y - 0.17, y + 0.17, fb + 0.5, fb + 0.9, vin, { tf: 0.055, s: 1 }); }
    box(D, -2.05, -1.35, -0.98, 0.98, fb, fb + 0.28, vinW, { s: 0.45 }); for (const [a, c] of [[-0.96, -0.33], [-0.31, 0.31], [0.33, 0.96]]) { pad(-1.95, -1.32, a, c, fb + 0.28, fb + 0.42, a === -0.31 ? vin : vinW); box(D, -2.1, -1.95, a, c, fb + 0.34, fb + 0.8, a === -0.31 ? vin : vinW, { tf: 0.05, ty: 0.03, s: 0.8 }); }
    pad(-2.82, -2.1, -0.95, 0.95, fb + 0.02, fb + 0.36, vinW, 0.08); for (const y of [-0.5, 0.5]) box(D, -2.72, -2.2, y - 0.3, y + 0.3, fb + 0.36, fb + 0.4, vin, { tf: 0.04, tb: 0.04, ty: 0.04 });
    // קשת סקי מכרום מעל המושבים האחוריים (עליה פנס התורן)
    for (const sd of [1, -1]) { tube([-2.1, sd * 1.12, topZ(-2.1, 0)], [-2.45, sd * 0.85, 2.36], 0.028, chrome, 6); } tube([-2.45, -0.85, 2.36], [-2.45, 0.85, 2.36], 0.028, chrome, 6); tube([-2.45, 0, 2.36], [-2.52, 0, 2.6], 0.02, chrome, 4);
    // מנוע חיצוני: כיפה מעוגלת עם פס, רגל, לוח קוויטציה ומדחף
    { const cw = C('#f1f2f0', 0.05, 0.28), z = topZ(-3, 0) + 0.02, c = B3(-3.24, 0, z + 0.3);
      D.rbox(c[0], c[1], c[2], 0.46, 0.5, 0.62, 0.15, cw, 1); box(D, -3.5, -2.96, -0.235, 0.235, z + 0.13, z + 0.21, vin, { s: 1 }); D.rbox(c[0], c[1] - 0.26, c[2], 0.4, 0.14, 0.52, 0.05, dark, 1);
      box(D, -3.36, -3.1, -0.075, 0.075, -0.42, z + 0.08, dark, { s: 0.8 }); box(D, -3.52, -3.0, -0.14, 0.14, -0.05, -0.02, dark); cylB(-3.28, 0, -0.32, 0.075, 0.05, 0.42, 'z', dark, 8);
      box(D, -3.04, -2.94, -0.16, 0.16, fb - 0.35, z + 0.1, dark); for (let k = 0; k < 3; k++) { const a = (k / 3) * Math.PI * 2, y = Math.cos(a) * 0.11, zz = -0.32 + Math.sin(a) * 0.11; box(D, -3.54, -3.51, y - 0.05, y + 0.05, zz - 0.07, zz + 0.07, C('#b9c0c6', 0.9, 0.3)); } }
    box(D, -3.5, -3.02, 0.42, 1.02, 0.2, 0.25, C('#c9995f', 0, 0.6), { bot: true }); box(D, -3.5, -3.02, -1.02, -0.42, 0.2, 0.25, C('#c9995f', 0, 0.6), { bot: true }); // מדרגות רחצה
    rails(1.25, 2.86, 0.34, 4, false, 0.1, true); for (const sd of [1, -1]) { cleat(2.2, sd * (at(2.2)[0] - 0.1), topZ(2.2, at(2.2)[1]) + 0.02); cleat(-2.6, sd * (at(-2.6)[0] - 0.1), topZ(-2.6, 0) + 0.02); }
    for (const sd of [1, -1]) for (const x of [-1.6, 0.3]) { const p = hp(x, 0.62, sd); D.cyl(p[0] + sd * 0.1, p[1], p[2], 0.09, 0.09, 0.46, 'y', white, 8); tube([x, sd * (at(x)[0] - 0.05), topZ(x, 0)], [x, p[0] + sd * 0.1, 0.85], 0.012, dark, 3); } // מגני צד
    flag(-2.9, topZ(-3, 0) - 0.02, 0.72);
    headAt[0] = 2.35; headAt[1] = fz(2.35) + 0.07;
  } else if (id === 'yacht') {
    const teak = C('#c99a63', 0, 0.62), teak2 = C('#b98750', 0, 0.62), sofa = C('#f1ebdd', 0, 0.65), navy = C(lv.stripe, 0, 0.5);
    floor(-9.85, 9.93, teak, teak2, 12);
    // חלונות בגוף: פסי זכוכית כהה בצד
    for (const sd of [1, -1]) for (const [x0, x1] of [[-4.6, -1.4], [-0.9, 1.7], [2.2, 4.4]]) { const q = (x, z, e) => { const p = hp(x, z, sd); return [p[0] + sd * (0.07 + e), p[1], p[2]]; }; const n = 4; for (let k = 0; k < n; k++) { const a = lerp(x0, x1, k / n), c = lerp(x0, x1, (k + 1) / n), sl = 0.18; f4(Gl, [q(a + (k ? 0 : sl), 1.0, 0), q(c, 1.0, 0), q(c + (k === n - 1 ? sl : 0), 1.42, 0), q(a, 1.42, 0)], [sd, 0, 0], { t: 2 }); } }
    // סלון: קיר נמוך, פס חלונות משופע, עמודים וגג בולט שממשיך מעל הסיפון האחורי
    const P1 = [[-5.6, 1.92], [-2, 1.98], [1.4, 1.92], [3.2, 1.62], [4.3, 1.02], [4.75, 0.45], [4.85, 0.01]], zb = 2.1;
    wrap(Sh, P1, zb, 2.82, zb, 1.15, 0.05, gel, [0.6, 0.9]);
    wrap(Gl, P1, 2.82, 3.86, zb, 1.15, 0.05, { t: 1 });
    const post = (prof, i, t, z0, z1, lean, tum, w) => { for (const sd of [1, -1]) { const x = lerp(prof[i][0], prof[i + 1][0], t), y = lerp(prof[i][1], prof[i + 1][1], t), xa = prof[0][0], xm = prof[prof.length - 1][0], f = Math.pow(clamp((x - xa) / (xm - xa), 0, 1), 3); const p = (z, d) => B3(x - lean * (z - zb) * f + d - (z - z0) * 0.25, sd * (y - tum * (z - zb) + 0.02), z); f4(Sh, [p(z0, 0), p(z0, w), p(z1, w), p(z1, 0)], [sd, 0, 0], gel); } };
    for (const [i, t] of [[0, 0.03], [0, 0.55], [1, 0.25], [1, 0.95], [3, 0.1]]) post(P1, i, t, 2.8, 3.88, 1.15, 0.05, i ? 0.13 : 0.22);
    f4(Gl, [B3(-5.6, -1.7, zb + 0.05), B3(-5.6, 1.7, zb + 0.05), B3(-5.6, 1.7, 3.8), B3(-5.6, -1.7, 3.8)], [0, 0, 1], { t: 1 }); for (const y of [-1.75, -0.58, 0.58, 1.75]) box(D, -5.64, -5.58, y - 0.05, y + 0.05, zb, 3.9, chrome); // דלתות זכוכית לסיפון האחורי
    const R1 = [[-8.9, 1.95], [-5.6, 2.12], [-1, 2.14], [1.4, 2.0], [2.7, 1.55], [3.2, 0.9], [3.35, 0.01]];
    roof(R1, 3.88, 0.2, gel, gel, 1.0);
    for (const sd of [1, -1]) box(Sh, -8.75, -8.45, sd * 1.8 - 0.07, sd * 1.8 + 0.07, zb, 3.9, gel, { tb: 0, s: 0.75 }); // עמודי הגג האחורי
    // פנים הסלון: עמדת הגה ומושבים, ספה, מדרגות
    box(D, 1.7, 2.9, -1.35, 1.35, zb, 2.95, C('#6d4a30', 0, 0.45), { tb: 0.1, s: 0.5, top: dark }); wheel(1.55, -0.95, 3.02, 0.25, 0.4);
    for (const y of [-0.95, 0.95]) { pad(0.72, 1.28, y - 0.3, y + 0.3, zb + 0.24, zb + 0.42, sofa); box(D, 0.6, 0.76, y - 0.3, y + 0.3, zb + 0.3, zb + 1.15, sofa, { tf: 0.05, ty: 0.05, s: 0.8 }); box(D, 0.85, 1.15, y - 0.16, y + 0.16, zb, zb + 0.26, dark); }
    for (const sd of [1, -1]) { pad(-4.8, -1.6, sd * 1.4 - 0.32, sd * 1.4 + 0.32, zb, zb + 0.44, sofa); box(D, -4.8, -1.6, sd * 1.72 - 0.08, sd * 1.72 + 0.08, zb + 0.3, zb + 0.8, sofa); }
    // הגשר העליון: רצפת טיק, דופן נמוכה, שמשה, מושבים, גג קשיח על קשת, מכ"ם ותורן
    floor(-8.7, 0.6, teak, teak2, 8, 4.085, 1.86);
    const P2 = [[-5.0, 1.72], [-2.4, 1.76], [0.2, 1.62], [1.6, 1.15], [2.15, 0.5], [2.25, 0.01]];
    wrap(Sh, P2, 4.08, 4.62, 4.08, 0.5, 0.1, gel, [0.7, 1]); wrap(D, P2.map(([x, w]) => [x - 0.08, Math.max(0.01, w - 0.09)]), 4.1, 4.62, 4.08, 0.5, 0.1, cream, [0.5, 0.9]);
    wrap(Gl, P2.slice(1), 4.62, 5.12, 4.08, 0.9, 0.1, { t: 1 });
    box(D, 0.5, 1.15, -1.15, 0.15, 4.1, 4.72, white, { tb: 0.12, s: 0.6, top: dark }); wheel(0.4, -0.5, 4.86, 0.2, 0.5); pad(-0.5, 0, -1.1, 0.1, 4.1, 4.62, sofa); box(D, -0.62, -0.48, -1.1, 0.1, 4.4, 5.05, sofa, { ty: 0.05 });
    pad(-4.7, -4.1, -1.5, 1.5, 4.1, 4.5, sofa); box(D, -4.86, -4.68, -1.5, 1.5, 4.3, 4.85, sofa); for (const sd of [1, -1]) pad(-4.1, -2.4, sd * 1.25 - 0.3, sd * 1.25 + 0.3, 4.1, 4.5, sofa); box(D, -3.7, -2.7, -0.4, 0.4, 4.72, 4.78, teak, { bot: true }); box(D, -3.28, -3.12, -0.06, 0.06, 4.1, 4.72, chrome);
    for (const sd of [1, -1]) { f4(Sh, [B3(-3.9, sd * 1.66, 4.6), B3(-2.7, sd * 1.66, 4.6), B3(-1.9, sd * 1.46, 5.95), B3(-2.7, sd * 1.46, 5.95)], [sd, 0, 0], gel); f4(Sh, [B3(-3.9, sd * 1.58, 4.6), B3(-2.7, sd * 1.58, 4.6), B3(-1.9, sd * 1.38, 5.95), B3(-2.7, sd * 1.38, 5.95)], [-sd, 0, 0], gel, { s: [0.7, 0.7, 0.8, 0.8] }); tube([0.7, sd * 1.32, 5.05], [0.35, sd * 1.25, 5.95], 0.035, chrome, 5); }
    roof([[-3.9, 1.5], [-2, 1.62], [-0.2, 1.52], [0.85, 1.05], [1.15, 0.01]], 5.95, 0.16, gel, gel);
    box(D, -3.4, -2.3, -0.5, 0.5, 6.11, 6.5, white, { tf: 0.25, tb: 0.1, ty: 0.12, s: 0.85 }); cylB(-2.8, 0, 7.4, 0.05, 0.08, 1.9, 'y', white, 8);
    { const c = B3(-2.75, 0, 8.32); D.rbox(c[0], c[1], c[2], 1.5, 0.1, 0.2, 0.04, white, 1); } for (const y of [-0.95, 0.95]) { cylB(-3.2, y, 6.3, 0.26, 0.26, 0.28, 'y', white, 12); cylB(-3.2, y, 6.52, 0.18, 0.26, 0.18, 'y', white, 12); } box(D, -2.84, -2.76, -0.7, 0.7, 7.5, 7.55, white); for (const y of [-0.65, 0.65]) tube([-2.8, y, 7.55], [-2.95, y, 8.9], 0.012, dark, 3);
    // חרטום: מיטות שיזוף, פתח, כננת עוגן; ירכתיים: ספה ושולחן, סירת גומי, מדרגות ופלטפורמת רחצה
    pad(5.5, 7.4, -0.95, 0.95, zb + 0.18, zb + 0.5, sofa, 0.08); for (const y of [-0.5, 0.5]) box(D, 5.55, 5.95, y - 0.35, y + 0.35, zb + 0.5, zb + 0.66, navy, { tf: 0.1, ty: 0.05 }); box(D, 8.2, 8.7, -0.18, 0.18, zb + 0.3, zb + 0.62, C('#c9d0d5', 0.8, 0.3)); cylB(8.45, 0, zb + 0.66, 0.12, 0.12, 0.12, 'y', chrome, 10);
    pad(-9.5, -8.95, -1.5, 1.5, zb, zb + 0.44, sofa); box(D, -9.72, -9.5, -1.5, 1.5, zb + 0.2, zb + 0.85, navy, { ty: 0.05 }); box(D, -8.6, -7.6, -0.6, 0.6, zb + 0.68, zb + 0.74, teak, { bot: true }); box(D, -8.2, -8, -0.08, 0.08, zb, zb + 0.68, chrome); for (const y of [-0.95, 0.95]) pad(-8.5, -7.7, y - 0.22, y + 0.22, zb, zb + 0.44, sofa);
    box(D, -11.2, -9.95, -2.05, 2.05, 0.36, 0.45, teak, { bot: true }); for (let k = 0; k < 9; k++) box(D, -11.18, -9.97, -1.95 + k * 0.47, -1.92 + k * 0.47, 0.45, 0.456, C('#6d4a30', 0, 0.7)); box(Sh, -11.22, -9.95, -2.08, 2.08, 0.26, 0.36, gel, { s: 0.7 });
    for (const sd of [1, -1]) for (let k = 0; k < 4; k++) box(D, -10.02 - k * 0.24, -9.7 - k * 0.24, sd * 1.75 - 0.32, sd * 1.75 + 0.32, 0.45, fb - 0.2 - k * 0.4, white, { top: teak, s: 0.6 });
    { const gr = C('#8b949c', 0, 0.7), z = 0.75, x0 = -10.95, x1 = -10.2; for (const x of [x0, x1]) { const c = B3(x, 0, z); const m = new THREE.Matrix4().makeRotationZ(Math.PI / 2).setPosition(c[0], c[1], c[2]); D.addGeom(new THREE.CapsuleGeometry(0.17, 2.0, 3, 8), m, gr); } box(D, x0, x1, -1.0, 1.05, z - 0.1, z - 0.02, dark); box(D, x0 + 0.12, x1 - 0.12, 0.1, 0.32, z, z + 0.25, white); box(D, x0 + 0.22, x1 - 0.22, -1.3, -1.02, z - 0.1, z + 0.45, dark, { ty: 0.05 }); } // סירת גומי על הפלטפורמה
    rails(-4.6, 9.55, 0.78, 13, true, 0.1, true); ring(-9.0, 2.15, zb + 0.8, 0.27, 0.065, C('#f05a1a', 0, 0.5));
    flag(-9.85, fb + 0.2, 1.1);
    for (const sd of [1, -1]) { tube([4, sd * 2.12, fb + 0.1], [4, sd * 2.12, 3.82], 0.028, chrome); box(D, 3.72, 4.0, sd * 2.12 - 0.02, sd * 2.12 + 0.02, 3.8, 3.98, dark); } // עמודים לפנסי הצד
    headAt[0] = 3.2; headAt[1] = 4.2;
  } else {
    // סירת דייגים
    const wood = C('#c08a55', 0, 0.7), wood2 = C('#ad7a48', 0, 0.7), sup = { c: lin('#f5eedd'), m: 0 }, supD = C('#f5eedd', 0, 0.55), org = C('#ee7a1c', 0.1, 0.5), rope = C('#d9c79a', 0, 0.85);
    floor(-5.35, 3.35, wood, wood2, 9);
    foredeck(3.3, 0.06, C('#c08a55', 0, 0.65), D);
    // תא ההגה: קיר תחתון, חלונות סביב עם עמודים, גג בולט בצבע הגוף, דלת אחורית פתוחה
    const x0 = -0.35, x1 = 2.0, w = 1.08, zb = fb, z1 = 1.95, z2 = 2.75, tf = 0.24;
    for (const sd of [1, -1]) { f4(Sh, [B3(x0, sd * w, zb), B3(x1, sd * w, zb), B3(x1, sd * w, z1), B3(x0, sd * w, z1)], [sd, 0, 0], sup, { s: [0.55, 0.55, 0.95, 0.95] }); f4(D, [B3(x0, sd * (w - 0.05), zb), B3(x1, sd * (w - 0.05), zb), B3(x1, sd * (w - 0.05), z1), B3(x0, sd * (w - 0.05), z1)], [-sd, 0, 0], supD, { s: [0.4, 0.4, 0.7, 0.7] }); pane([B3(x0 + 0.1, sd * (w - 0.02), z1), B3(x1 - 0.02, sd * (w - 0.02), z1), B3(x1 - tf, sd * (w - 0.05), z2), B3(x0 + 0.1, sd * (w - 0.05), z2)], [sd, 0, 0]);
      for (const [xa, xb, k] of [[x0, x0 + 0.12, 0], [0.78, 0.88, 0], [x1 - 0.13, x1, 1]]) f4(Sh, [B3(xa, sd * w, z1), B3(xb, sd * w, z1), B3(xb - k * tf, sd * (w - 0.02), z2), B3(xa - k * tf, sd * (w - 0.02), z2)], [sd, 0, 0], sup); }
    f4(Sh, [B3(x1, -w, zb), B3(x1, w, zb), B3(x1, w, z1), B3(x1, -w, z1)], [0, 0, -1], sup, { s: [0.55, 0.55, 0.95, 0.95] }); pane([B3(x1, -w + 0.05, z1), B3(x1, w - 0.05, z1), B3(x1 - tf, w - 0.08, z2), B3(x1 - tf, -w + 0.08, z2)], [0, 0.2, -1]);
    for (const y of [-w + 0.05, -0.36, 0.36, w - 0.05]) f4(Sh, [B3(x1 + 0.012, y - 0.05, z1), B3(x1 + 0.012, y + 0.05, z1), B3(x1 - tf + 0.012, y + 0.05, z2), B3(x1 - tf + 0.012, y - 0.05, z2)], [0, 0, -1], sup);
    for (const [ya, yb] of [[-w, -0.35], [0.35, w]]) { f4(Sh, [B3(x0, ya, zb), B3(x0, yb, zb), B3(x0, yb, z2), B3(x0, ya, z2)], [0, 0, 1], sup, { s: [0.6, 0.6, 1, 1] }); f4(D, [B3(x0 + 0.04, ya, zb), B3(x0 + 0.04, yb, zb), B3(x0 + 0.04, yb, z2), B3(x0 + 0.04, ya, z2)], [0, 0, -1], supD, { s: [0.4, 0.4, 0.7, 0.7] }); }
    f4(Sh, [B3(x0, -0.35, z2 - 0.12), B3(x0, 0.35, z2 - 0.12), B3(x0, 0.35, z2), B3(x0, -0.35, z2)], [0, 0, 1], sup);
    roof([[x0 - 0.55, w + 0.02], [0.6, w + 0.14], [x1 - 0.1, w + 0.12], [x1 + 0.12, w - 0.1]], z2, 0.12, paint, gel); f4(Sh, [B3(x1 + 0.12, -(w - 0.1), z2), B3(x1 + 0.12, w - 0.1, z2), B3(x1 + 0.12, w - 0.1, z2 + 0.12), B3(x1 + 0.12, -(w - 0.1), z2 + 0.12)], [0, 0, -1], paint);
    f4(Sh, [B3(x0, -w - 0.006, z1 - 0.2), B3(x1, -w - 0.006, z1 - 0.2), B3(x1, -w - 0.006, z1 - 0.1), B3(x0, -w - 0.006, z1 - 0.1)], [-1, 0, 0], paint); f4(Sh, [B3(x0, w + 0.006, z1 - 0.2), B3(x1, w + 0.006, z1 - 0.2), B3(x1, w + 0.006, z1 - 0.1), B3(x0, w + 0.006, z1 - 0.1)], [1, 0, 0], paint); // פס בצבע הגוף
    box(D, 1.25, 1.92, -1.0, 1.0, zb, zb + 0.92, C('#7a5434', 0, 0.55), { tb: 0.08, s: 0.45, top: dark }); wheel(1.12, -0.6, zb + 0.98, 0.21, 0.4); // לוח ההגה מעץ
    for (const y of [-0.63, 0.63]) { box(D, 0.45, 0.65, y - 0.1, y + 0.1, zb, zb + 0.3, dark); pad(0.3, 0.82, y - 0.24, y + 0.24, zb + 0.28, zb + 0.42, C('#2f5f8f', 0, 0.6)); box(D, 0.2, 0.32, y - 0.24, y + 0.24, zb + 0.36, zb + 0.95, C('#2f5f8f', 0, 0.6), { ty: 0.04 }); }
    // הגג: תורן עם זרוע, כבלים, מכ"ם, זרקורים, צופר, ארובת פליטה
    cylB(1.1, 0, 4.45, 0.045, 0.075, 3.2, 'y', white, 8); for (const sd of [1, -1]) tube([1.1, 0, 4.35], [1.1, sd * 1.0, 4.95], 0.035, white, 6); { const c = B3(1.3, 0, 4.1); D.rbox(c[0], c[1], c[2], 0.95, 0.09, 0.16, 0.035, white, 1); }
    for (const sd of [1, -1]) { tube([1.1, 0, 5.75], [-0.6, sd * 1.05, 2.9], 0.011, dark, 3); tube([1.1, sd * 1.0, 4.95], [1.1, sd * 1.0, 5.9], 0.011, dark, 3); cylB(1.95, sd * 0.62, 2.96, 0.09, 0.09, 0.12, 'z', C('#e8edf0', 0.6, 0.2), 10); } tube([1.1, 0, 5.75], [5.0, 0, topZ(5, at(5)[1]) + 0.1], 0.011, dark, 3);
    cylB(-0.12, 0.78, 3.35, 0.07, 0.07, 1.0, 'y', C('#6b747b', 0.6, 0.4), 8); cylB(-0.18, 0.78, 3.9, 0.08, 0.07, 0.14, 'y', black, 8);
    for (const sd of [1, -1]) { tube([x0 - 0.3, sd * (w - 0.1), 3.05], [x1 - 0.2, sd * (w - 0.1), 3.05], 0.016, chrome, 4); for (const x of [x0 - 0.3, 0.75, x1 - 0.2]) tube([x, sd * (w - 0.1), z2 + 0.1], [x, sd * (w - 0.1), 3.05], 0.013, chrome, 3); }
    // קשת הדיג: צינורות כתומים, גלגלות, כבלים אל תוף הרשת
    for (const sd of [1, -1]) { tube([-4.18, sd * 1.26, fb], [-4.18, sd * 1.12, 3.9], 0.06, org, 7); tube([-4.18, sd * 1.12, 3.9], [-0.7, sd * 0.85, 2.85], 0.022, org, 4); cylB(-4.18, sd * 0.62, 3.62, 0.17, 0.17, 0.08, 'x', dark, 12); tube([-4.18, sd * 0.62, 3.46], [-3.0, sd * 0.5, 2.05], 0.012, rope, 3); } tube([-4.18, -1.14, 3.9], [-4.18, 1.14, 3.9], 0.065, org, 7);
    // תוף רשת: רשת ירוקה מלופפת בגבשושיות, צלחות אדומות, תמוכות
    { const nets = [C('#3f7d58', 0, 0.9), C('#2f6646', 0, 0.9)], z = 1.62; for (let k = 0; k < 5; k++) cylB(-2.75, -0.72 + k * 0.36, z, 0.5 + (k % 2) * 0.07, 0.5 + ((k + 1) % 2) * 0.07, 0.36, 'x', nets[k % 2], 12); for (const sd of [1, -1]) { cylB(-2.75, sd * 0.95, z, 0.66, 0.66, 0.05, 'x', C('#c43b2f', 0.1, 0.5), 16); cylB(-2.75, sd * 1.0, z, 0.12, 0.12, 0.08, 'x', chrome, 8); box(D, -3.0, -2.5, sd * 1.12 - 0.07, sd * 1.12 + 0.07, fb, 1.7, C('#5a6268', 0.3, 0.5), { tf: 0.14, tb: 0.14 }); } }
    // רשת ערומה עם מצופים, ארגזי דגים מוערמים, חביות, חבלים מגולגלים, עוגן
    box(D, -5.1, -4.4, -0.95, 0.95, fb, fb + 0.32, C('#3a7a58', 0, 0.95), { tf: 0.18, tb: 0.15, ty: 0.25, s: 0.5 }); for (let k = 0; k < 9; k++) { const c = B3(-4.75 + Math.sin(k * 2.4) * 0.22, -0.72 + k * 0.18, fb + 0.33); D.rbox(c[0], c[1], c[2], 0.15, 0.13, 0.13, 0.05, org, 1); }
    const crate = (x, y, z, hex) => { const m = C(hex, 0, 0.6); box(D, x - 0.21, x + 0.21, y - 0.31, y + 0.31, z, z + 0.25, m, { tf: -0.02, tb: -0.02, s: 0.6, top: C('#dfe9ee', 0, 0.35) }); }; // (קרח בפנים)
    [[-1.35, 0.72, 0, '#2f7fd1'], [-0.85, 0.72, 0, '#ee7a1c'], [-1.35, 0.72, 0.27, '#f2f0e8'], [-1.35, -0.72, 0, '#e2b32c'], [-0.87, -0.72, 0, '#2f7fd1'], [-1.12, -0.72, 0.27, '#ee7a1c']].forEach(([x, y, z, c]) => crate(x, y, fb + z, c));
    cylB(2.75, 0.62, fb + 0.36, 0.23, 0.23, 0.62, 'y', C('#2f5f8f', 0, 0.5), 12); for (const [x, y] of [[2.7, -0.55], [-3.7, 0]]) for (let k = 0; k < 3; k++) { const c = B3(x, y, fb + 0.06 + k * 0.08); D.addGeom(new THREE.TorusGeometry(0.24 - k * 0.02, 0.05, 5, 12), new THREE.Matrix4().makeRotationX(Math.PI / 2).setPosition(c[0], c[1], c[2]), rope); }
    { const z = topZ(3.8, at(3.8)[1]); box(D, 3.7, 4.1, -0.22, 0.22, z, z + 0.3, C('#5a6268', 0.4, 0.5)); cylB(3.9, 0, z + 0.34, 0.13, 0.13, 0.7, 'x', C('#8b949c', 0.6, 0.4), 10); tube([4.1, 0, z + 0.25], [5.2, 0, topZ(5.2, at(5.2)[1]) + 0.08], 0.03, dark, 4); }
    ring(0.2, w + 0.07, 1.42, 0.25, 0.065, C('#f05a1a', 0, 0.5)); ring(0.2, -w - 0.07, 1.42, 0.25, 0.065, C('#f05a1a', 0, 0.5));
    for (const sd of [1, -1]) for (const x of [-3.4, -1.1, 1.2]) { const p = hp(x, 0.72, sd); ring(-p[2], p[0] + sd * 0.1, 0.62, 0.23, 0.095, black, 'x', 12); tube([x, sd * at(x)[0], topZ(x, 0)], [x, p[0] + sd * 0.1, 0.85], 0.014, rope, 3); }
    rails(3.4, 5.2, 0.42, 3, false, 0.12, true); flag(-5.2, topZ(-5.4, 0), 0.85);
    headAt[0] = 2.05; headAt[1] = 3.0;
  }

  // פנסי ניווט: ירוק ימין, אדום שמאל, לבן בתורן ובירכתיים — במקומות הקבועים של specs.js
  const nav = info.nav;
  const navL = (x, y, z, col, n) => {
    const c = B3(x, y, z);
    box(D, x - 0.06, x + 0.06, y - 0.05, y + 0.05, z - 0.1, z - 0.03, dark);
    Bd.lights.rbox(c[0], c[1], c[2], 0.09, 0.07, 0.12, 0.02, { c: lin(col), mr: [0, 0.2], g: LG.aux }, 1);
    glows.push({ p: c, n, size: 0.55, g: LG.aux, col, omni: true });
  };
  navL(nav.side[0], nav.side[1], nav.side[2], '#20d050', [1, 0, 0]);
  navL(nav.side[0], -nav.side[1], nav.side[2], '#ff2020', [-1, 0, 0]);
  navL(nav.mast[0], nav.mast[1], nav.mast[2] + (id === 'motorboat' ? 0.05 : 0.25), '#fff4d8', [0, 1, 0]);
  navL(nav.stern[0], nav.stern[1], nav.stern[2], '#fff4d8', [0, 0, 1]);
  { // זרקור קדמי (head)
    const c = B3(headAt[0], 0, headAt[1]);
    Bd.lights.rbox(c[0], c[1], c[2], 0.16, 0.12, 0.08, 0.03, { c: lin('#cfd7de'), mr: [0.2, 0.1], g: LG.head }, 1);
    glows.push({ p: [c[0], c[1], c[2] - 0.06], n: [0, 0, -1], size: 0.9, g: LG.head, col: '#fff4e0' });
  }
  return {
    shell: Bd.shell.build('paint'), glass: Bd.glass.build('plain'), detail: Bd.detail.build('detail'), lights: lightsGeo(Bd.lights),
    glows, wheels: [],
  };
}
