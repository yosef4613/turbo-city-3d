// kit85: ערכת הציור של הסטיישן, לכל דגם. הכול כבוי עד שדגם קורא לה מתוך draw(h).
// נקודות: [x מהאמצע, y מהקרקע, d מהחרטום] במטרים, צד אחד — הערכה משקפת. במצב own.L/H הכול נמתח עם מידות הרכב.
//   const k = kit(h);
//   k.head({ lo, hi, base, layers: [[חומר, lo, hi, nu, nv, off]], dots: [[מרכז, r, חומר, off, קטעים]], drl, rim, rimLo, ink, far })   פנס קדמי עם עומק: בית, תאים, עדשות, פס יום ושפה
//   k.tail({ … אותו דבר … })                                             פנס אחורי
//   k.front(חומר, lo, hi, nu, nv, off, lod) · k.rear(…)                  צורה על החזית / האחור: lo ו-hi הם קווים של [x, y], משוקפת (one: כל הרוחב)
//   k.slats('front', חומר, [y…], (y) => [x0, x1], עובי, off)              פסי סבכה
//   k.side(חומר, lo, hi, nu, nv, off, lod)                               צורה על הדופן: קווים של [d, y]
//   k.line(חומר, נקודות, רוחב, nu, off) · k.fold(נקודות, {lo, hi, o, nu}) · k.pillar(d0, d1, t0, t1, y0, y1)
//   k.handle(d, y, code) · k.mirror({d, y, …}) · k.rail(…) · k.rod(d) · k.oval(…) · k.plateFrame(…)
// צבע: ds.own.mono (0..1) — השתקפות ניטרלית לדגם (שחור ואפור נקיים, בלי כחול). צלחות: cover8(…) בסוף הקובץ.
import { lin, LG } from './geo.js';
const lerp = (a, b, t) => a + (b - a) * t, SX = [-1, 1];
export function run(P) {
  const s = [0]; for (let i = 1; i < P.length; i++) s.push(s[i - 1] + Math.hypot(...P[i].map((v, k) => v - P[i - 1][k])) + 1e-6);
  const L = s[s.length - 1];
  return (u) => { const q = u * L; let i = 1; while (i < P.length - 1 && s[i] < q) i++; const t = Math.min(1, Math.max(0, (q - s[i - 1]) / (s[i] - s[i - 1]))); return P[i].map((v, k) => lerp(P[i - 1][k], v, t)); };
}
/** לפי מספר הנקודה ולא לפי האורך: לשני קווים שמתאימים נקודה לנקודה */
export function runI(P) { const n = P.length - 1; return (u) => { const q = Math.min(n - 1e-6, u * n), i = Math.floor(q), t = q - i; return P[i].map((v, k) => lerp(v, P[i + 1][k], t)); }; }
export const PLASTIC = { c: lin('#25272a'), mr: [0, 0.92] }, MATTE = { c: lin('#070809'), mr: [0, 1] }, CHROME = { c: lin('#d9dad8'), mr: [0, 0.35] };
export function kit(h) {
  const { S, info, B, lod, patch, disc, A, fixed, paint, markDoor, nowAt } = h, near = !lod, base = info.ds.own || {}, kl = base.L ? S.L / base.L : 1, kh = base.H ? info.d.H / base.H : 1, hL = S.L / 2;
  const F = (x, y) => h.F(x, y * kh), R = (x, y) => h.R(x, y * kh), SD = (d, y, sx) => h.SD(d * kl, y * kh, sx), T = (d, x) => h.T(d * kl, x), z = (d) => d * kl - hL;
  const LAMP = { head: { c: lin('#f7f2e6'), mr: [0.2, 0.22], g: LG.head }, drl: { c: lin('#ffffff'), mr: [0, 0.3], g: LG.head }, tail: { c: lin('#7a070d'), mr: [0, 0.1], g: LG.tail }, led: { c: lin('#c8161e'), mr: [0, 0.2], g: LG.tail }, rev: { c: lin('#ecebea'), mr: [0.2, 0.15], g: LG.rev } };
  const shade = (k) => ({ ...paint, c: [k, k, k] }), up = lod === 2 ? 0.03 : lod ? 0.014 : 0;
  const mat = (m, sx = 1) => {
    if (typeof m !== 'string') return [m.m ? B.shell : near && m.g == null ? B.detail : m.g == null ? B.shell : B.lights, m.m || m.g != null || near ? m : { c: m.c, m: 0 }];
    if (m === 'paint') return [B.shell, paint]; if (m === 'glass') return [B.glass, { t: 2 }]; if (m === 'ind') return [B.lights, { c: lin('#e08a1a'), mr: [0.1, 0.2], g: sx < 0 ? LG.indL : LG.indR }];
    if (LAMP[m]) return [B.lights, LAMP[m]]; if (m[0] === '#') return [B.shell, fixed(m)];
    return near ? [B.detail, A[m]] : [B.shell, fixed(m === 'chrome' || m === 'silver' ? '#c9ced3' : '#101214')];
  };
  const SEAM = { ...paint, c: [0.3, 0.31, 0.32] };
  const snap = (p, sx, again = 0) => { const zz = z(p[2]), c = [p[0] > 0.3 ? SD(p[2], p[1], sx) : null, (p[2] < 2 ? F : R)(sx * p[0], p[1])]; let b = null, m = 1e9; for (const q of c) if (q) { const e = Math.hypot(q[0] - sx * p[0], q[2] - zz); if (e < m) { m = e; b = q; } } if (!b && !again) for (let i = 1; i < 7 && !b; i++) { const q = snap([p[0], p[1] + i * 0.02, p[2]], sx, 1); if (q) b = [q[0], p[1] * kh, q[2]]; } return b || (again ? null : [sx * p[0], p[1] * kh, zz]); };
  const wantOf = (d, sx) => (d > 2 ? [sx * 0.6, 0.1, 0.8] : [sx * 0.6, 0.1, -0.8]), num = (n) => (near ? n : Math.max(1, Math.round(n / (lod === 1 ? 2.5 : 4))));
  // משטח בין שני קווים תלת־ממדיים, צמוד לפח
  const ruled = (m, lo, hi, nu, nv, off, o = {}) => { for (const sx of SX) { const a = (o.idx ? runI : run)(lo), b = (o.idx ? runI : run)(hi), [t, at] = mat(m, sx); patch(t, (u, v) => { const p = a(u), q = b(u); return snap([0, 1, 2].map((k) => lerp(p[k], q[k], v)), sx); }, num(nu), near ? nv : 1, off + up, at, o.want ? o.want(sx) : wantOf(lo[0][2], sx), o.uv ? (u, v) => [u, v] : null); } };
  const line = (m, P, w, nu, off, want) => { for (const sx of SX) { const a = run(P), [t, at] = mat(m, sx); patch(t, (u, v) => { const p = a(u), q = a(Math.min(1, u + 0.02)), r = a(Math.max(0, u - 0.02)), dy = q[1] - r[1], dh = Math.hypot(q[0] - r[0], q[2] - r[2]), l = Math.hypot(dy, dh) || 1, s = (v - 0.5) * w; return snap([p[0], p[1] + (s * dh) / l, p[2] + ((q[2] - r[2] >= 0 ? -1 : 1) * s * dy) / l], sx); }, num(nu), 1, off + up, at, want ? want(sx) : wantOf(P[0][2], sx)); } };
  const flatOn = (fn, n) => (m, lo, hi, nu, nv, off, o = {}) => { if (lod > (o.lod || 0)) return; for (const sx of o.one ? [1] : SX) { const a = (o.idx ? runI : run)(lo), b = (o.idx ? runI : run)(hi), [t, at] = mat(m, sx); patch(t, (u, v) => { const p = a(u), q = b(u), x = lerp(p[0], q[0], v), y = lerp(p[1], q[1], v), r = fn(sx * x, y); return o.push ? [r[0], r[1], r[2] + n[2] * (Array.isArray(o.push) ? lerp(o.push[0], o.push[1], v) : o.push)] : r; }, num(nu), near ? nv : 1, off + up, at, n, o.uv ? (u, v) => [u, v] : null); } };
  const front = flatOn(F, [0, 0, -1]), rear = flatOn(R, [0, 0, 1]);
  const slats = (where, m, ys, xs, w, off) => { if (near) for (const y of ys) { const [x0, x1] = xs(y); (where === 'front' ? front : rear)(m, [[x0, y - w / 2], [x1, y - w / 2]], [[x0, y + w / 2], [x1, y + w / 2]], x0 < 0 ? 8 : 4, 1, off, { one: x0 < 0 }); } };
  const side = (m, lo, hi, nu, nv, off, o = {}) => { if (lod > (o.lod || 0)) return; for (const sx of o.only ? [o.only] : SX) { const a = (o.idx ? runI : run)(lo), b = (o.idx ? runI : run)(hi), [t, at] = mat(m, sx); patch(t, (u, v) => { const p = a(u), q = b(u), r = SD(lerp(p[0], q[0], v), lerp(p[1], q[1], v), sx); if (o.push) r[0] += sx * (Array.isArray(o.push) ? lerp(o.push[0], o.push[1], v) : o.push); return r; }, num(nu), near ? nv : 1, off + up, at, [sx, 0, 0]); } };
  const dot = (c, r, m, off, seg, w) => { for (const sx of SX) { const p = snap(c, sx), [t, a] = mat(m, sx), n = w ? w(sx) : wantOf(c[2], sx), q = [n[0], 0.05, n[2]], l = Math.hypot(...q); disc(t, p.map((x, i) => x + (q[i] / l) * off), q, r, a, near ? seg : 6); } };
  // מלבן שטוח בין ארבע נקודות על הפח (lo, hi — שתי נקודות כל אחד): קצה ישר ונקי גם על פינה
  const quad = (m, lo, hi, nu, nv, off) => { for (const sx of SX) { const P = [lo[0], lo[1], hi[0], hi[1]].map((p) => snap(p, sx)), n = wantOf(lo[0][2], sx), l = Math.hypot(...n), [t, at] = mat(m, sx); patch(t, (u, v) => [0, 1, 2].map((k) => lerp(lerp(P[0][k], P[1][k], u), lerp(P[2][k], P[3][k], u), v) + (n[k] / l) * off), near ? nu : 1, near ? nv : 1, 0, at, n); } };
  const lamp = (K, g) => {
    if (!near) { ruled(K.far || (g === LG.head ? { c: lin('#4d5257'), mr: [0.3, 0.1], g } : 'tail'), K.lo, K.hi, lod === 1 ? 12 : 8, 1, 0.004, K); if (lod === 1) for (const q of K.farLayers || []) ruled(...q); return; }
    if (K.ink !== 0) { const n = K.nu || 12; line('#0a0b0c', K.lo.map(([x, y, d]) => [x, y - 0.004, d]), 0.013, n, 0.005); line('#0a0b0c', K.hi.map(([x, y, d]) => [x, y + 0.004, d]), 0.013, n, 0.005); } // השקע שסביב הפנס
    ruled(K.base || '#74787a', K.lo, K.hi, K.nu || 12, K.nv || 2, K.off || 0.012, K);
    for (const [m, lo, hi, nu, nv, off, o] of K.layers || []) (o && o.quad ? quad : ruled)(m, lo, hi, nu, nv, off + 0.006, o || {}); // הבית עצמו מורם 12 מ"מ
    if (K.rim) for (const [P, dy] of [[K.hi, -0.008], [K.lo, 0.007]]) line(CHROME, P.map(([x, y, d]) => [x, y + dy, d]), 0.005, 8, 0.015);
    for (const [c, rr, m, off, seg] of K.dots || []) dot(c, rr, m, off + 0.006, seg);
    if (K.glow) for (const sx of SX) { const p = snap(K.glow, sx), n = wantOf(K.glow[2], sx); h.glows.push({ p: [p[0] + n[0] * 0.03, p[1], p[2] + n[2] * 0.03], n: [0, 0, g === LG.head ? -1 : 1], size: g === LG.head ? 0.4 : 0.32, g, col: g === LG.head ? '#fff3dc' : '#ff2a20' }); }
  };
  // קפל עדין ורציף: רכס מעוגל אחד בצבע הרכב, בלי פאות. נקודות [x, y, d]; lo/hi — כמה הוא יורד ועולה מהקו, o — הבליטה, taper — אורך הדעיכה בקצוות (חלק מהאורך). top: 1 — על מכסה המנוע
  let hoodN = null; // smoothTop שומר כאן את הנורמל החלק, כדי שקפל על המכסה יישב עליו בלי תפר
  const fold = (P, { lo = 0.07, hi = 0.04, o = 0.008, nu = 10, taper = 0.3, top = 0 } = {}) => { if (!near) return; const a = run(P), S3 = (t) => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t); }, v0 = lo / (lo + hi), W = (u, v) => o * S3(Math.min(u, 1 - u) / taper) * (v < v0 ? S3(v / v0) : 1 - S3((v - v0) / (1 - v0)));
    for (const sx of SX) { const M = B.shell, i0 = M.n; patch(M, (u, v) => { const p = a(u), w = W(u, v), s = lerp(-lo, hi, v), q = top ? T(p[2], sx * (p[0] + s)) : SD(p[2], p[1] + s, sx); return top ? [q[0], q[1] + w, q[2]] : [q[0] + sx * w, q[1], q[2]]; }, nu, top && hoodN ? 6 : 4, 0.0012, paint, top ? [0, 1, 0] : [sx, 0, 0]);
      if (top && hoodN) for (let i = i0; i < M.n; i++) { const x = M._pos[i * 3], d = (M._pos[i * 3 + 2] + hL) / kl; let u0 = 0, u1 = 1; for (let j = 0; j < 14; j++) { const m = (u0 + u1) / 2; if (a(m)[2] < d) u0 = m; else u1 = m; } const v = (Math.abs(x) - a(u0)[0] + lo) / (lo + hi), e = 0.03, g = (W(u0, Math.min(1, v + e)) - W(u0, Math.max(0, v - e))) / (2 * e * (lo + hi)), n = hoodN(x, d), q = [n[0] - sx * g * 0.4, n[1], n[2]], l = Math.hypot(...q); const w = hoodN.w(Math.abs(x)), r = q.map((c, j) => lerp(M._nor[i * 3 + j], c / l, w)), m = Math.hypot(...r) || 1; for (let c = 0; c < 3; c++) M._nor[i * 3 + c] = r[c] / m; } } };
  // נורמלים חלקים על מכסה המנוע: בלי גלים וכתמים. d0..d1 האזור, x1 חצי הרוחב, k — קימור לרוחב
  const smoothTop = ({ d0, d1, x1, k = 0.5 }) => { if (!near) return; const M = B.shell, P = M._pos, N = M._nor, ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, sl = (d) => (S.ytop((d + 0.12) * kl) - S.ytop((d - 0.12) * kl)) / (0.24 * kl); hoodN = (x, d) => { const n = [x * k, 1, -sl(Math.max(0.2, Math.min(d, d1 - 0.12)))], l = Math.hypot(...n); return n.map((c) => c / l); }; hoodN.w = (a) => 1 - ss(x1 - 0.06, x1 + 0.06, a); for (let i = 0; i < M.n; i++) { if (!M._msk[i] || N[i * 3 + 1] < 0.5) continue; const x = P[i * 3], d = (P[i * 3 + 2] + hL) / kl, a = Math.abs(x); if (d < d0 || d > d1 || a > x1 + 0.12) continue; const w = (1 - ss(x1, x1 + 0.12, a)) * ss(d0, d0 + 0.12, d), n = [x * k, 1, -sl(Math.max(0.2, Math.min(d, d1 - 0.12)))], l = Math.hypot(...n), q = n.map((v, c) => lerp(N[i * 3 + c], v / l, w)), m = Math.hypot(...q) || 1; for (let c = 0; c < 3; c++) N[i * 3 + c] = q[c] / m; } };
  // שקע לוחית: שפה מעל, דפנות ותחתית שיורדות מהפח אל הלוחית. y — תחתית הלוחית, w — חצי רוחב השקע, up — הגובה מעליה
  const plateRecess = (y, { w = 0.36, up = 0.05, dn = 0.03, lip = 0.018 } = {}) => { if (!near) return; const md = shade(0.72), dk = shade(0.5), c = R(0, y + 0.055)[2], z0 = c - 0.002, out = (x, yy) => { const r = R(x, yy); return [r[0], r[1], r[2] + 0.003]; }, flat = (a, b, e, d, m, n) => patch(B.shell, (u, v) => [0, 1, 2].map((q) => lerp(lerp(a[q], b[q], u), lerp(e[q], d[q], u), v)), 1, 1, 0.002, m, n), yb = (y - 0.012) * kh, yt = (y + 0.122) * kh;
    patch(B.shell, (u, v) => { const x = lerp(-1, 1, u) * lerp(0.3, w, v), q = R(x, lerp(y + 0.122, y + 0.122 + up * 0.35, v)); return [q[0], q[1], q[2] + lerp(0.002, lip, v)]; }, 6, 1, 0.002, dk, [0, -0.5, 1]);
    patch(B.shell, (u, v) => { const x = lerp(-1, 1, u) * lerp(w, w + 0.03, v), q = R(x, lerp(y + 0.122 + up * 0.35, y + 0.122 + up, v)); return [q[0], q[1], q[2] + lerp(lip, 0, v)]; }, 6, 1, 0.002, paint, [0, 0.3, 1]);
    for (const sx of SX) flat([sx * 0.276, yb, z0], out(sx * w, y - 0.03), [sx * 0.276, yt, z0], out(sx * w, y + 0.13), md, [0, 0, 1]);
    flat(out(-w, y - 0.012 - dn), out(w, y - 0.012 - dn), [-0.276, yb, z0], [0.276, yb, z0], md, [0, 0, 1]); };
  const pillar = (b0, b1, t0, t1, y0, y1, m = MATTE) => { if (lod > 1) return; side(m, [[b0, y0], [b1, y0]], [[t0, y1], [t1, y1]], 1, 3, 0.011); };
  const handle = (d, y, code, { m = 'paint', w = 0.18, cup = 0.74, flush = 0 } = {}) => { if (!near) return; for (const sx of SX) {
    const from = nowAt(B), f = (ww, t, o) => (u, v) => SD(d + (u - 0.5) * ww, y + o + (v - 0.5) * t, sx);
    if (flush) { patch(B.shell, f(w + 0.02, 0.044, 0), 3, 1, 0.012, fixed('#0a0b0c'), [sx, 0, 0]); patch(...[mat(m, sx)[0], f(w, 0.028, 0), 3, 1, 0.016, mat(m, sx)[1], [sx, 0, 0]]); markDoor(B, from, code + (sx > 0 ? 1 : 0)); continue; }
    patch(B.shell, f(0.1, 0.06, -0.008), 3, 2, 0.003, shade(cup), [sx, 0, 0]);
    const a = SD(d - w / 2, y, sx), b = SD(d + w / 2 - 0.005, y + 0.004, sx), [t, at] = mat(m, sx); t.sweep([[a[0] + sx * 0.012, a[1], a[2]], [(a[0] + b[0]) / 2 + sx * 0.03, (a[1] + b[1]) / 2 + 0.002, (a[2] + b[2]) / 2], [b[0] + sx * 0.014, b[1], b[2]]], [[0.011, 0.011, 3], [0.015, 0.012, 3], [0.013, 0.012, 3]], at, { seg: 6, cap0: true, cap1: true });
    markDoor(B, from, code + (sx > 0 ? 1 : 0)); } };
  const mirror = ({ d, y, foot = d - 0.06, m = 'paint', s = 1, out = 0, box = 3 }) => { if (lod > 1) return; for (const sx of SX) {
    const from = nowAt && near ? nowAt(B) : null, p = SD(foot, y - 0.07, sx), x0 = p[0] + sx * (0.05 + out), c = z(d), [t, at] = mat(m, sx), k = [[0.052, 0.062, 3], [0.063, 0.074, 3], [0.06, 0.07, 3], [0.05, 0.056, 3]].map((q) => [q[0] * s, q[1] * s, box]);
    if (box > 3) { const x1 = x0 + sx * 0.21 * s, V = [[x0, y - 0.05 * s, c - 0.045], [x1, y - 0.035 * s, c + 0.01], [x0, y + 0.082 * s, c - 0.03], [x1, y + 0.05 * s, c + 0.02], [x0, y - 0.05 * s, c + 0.075], [x1, y - 0.035 * s, c + 0.075], [x0, y + 0.082 * s, c + 0.075], [x1, y + 0.05 * s, c + 0.075]]; // מראה זוויתית: פאות שטוחות
      for (const [a, b, d, e, w] of [[0, 1, 2, 3, [sx * 0.2, 0, -1]], [2, 3, 6, 7, [0, 1, 0]], [0, 1, 4, 5, [0, -1, 0]], [1, 5, 3, 7, [sx, 0, 0]], [4, 5, 6, 7, [0, 0, 1]], [0, 4, 2, 6, [-sx, 0, 0]]]) patch(t, (u, v) => [0, 1, 2].map((q) => lerp(lerp(V[a][q], V[b][q], u), lerp(V[d][q], V[e][q], u), v)), 1, 1, 0, at, w); }
    else t.sweep([[x0, y - 0.004, c], [x0 + sx * 0.05, y, c], [x0 + sx * 0.14, y + 0.002, c + 0.01], [x0 + sx * 0.18, y, c + 0.024]], k, at, { seg: near ? 10 : 5, cap0: near ? 'flat' : false, cap1: true, ref: [0, 1, 0] });
    if (!near) continue;
    B.detail.sweep([[p[0] - sx * 0.02, y - 0.075, c + 0.02], [x0 + sx * 0.04, y - 0.045, c + 0.015], [x0 + sx * 0.15, y - 0.046 * s, c + 0.02]], [[0.03, 0.085, 3], [0.022, 0.06, 3], [0.012, 0.045, 3]], A.black, { seg: 6, ref: [0, 1, 0] });
    patch(B.detail, (u, v) => [x0 + sx * (0.006 + u * 0.166), y - (box > 3 ? 0.034 : 0.05) * s + v * (box > 3 ? 0.08 : 0.1) * s, c + (box > 3 ? 0.077 : 0.072 * s + u * 0.012)], 1, 1, 0.004, { c: lin('#2c343b'), mr: [0.4, 0.08] }, [0, 0, 1]); markDoor(B, from, sx < 0 ? 1 : 2); } };
  const oval = (where, y, rx, ry, off, m1 = 'chrome', m2 = '#10161f', seg = 10, k2 = 0.85) => { const fn = where === 'front' ? F : R, p0 = fn(0, y), s = where === 'front' ? -1 : 1; for (const [m, k, o] of [[m1, 1, off], [m2, k2, off + 0.003]]) { const [t, a] = mat(m); patch(t, (u, v) => { const q = -Math.cos(u * Math.PI); return [q * rx * k, y * kh + (v * 2 - 1) * Math.sqrt(Math.max(0.004, 1 - q * q)) * ry * k, p0[2] + s * (o - Math.abs(q) * 0.006)]; }, near ? seg : 4, 1, 0, a, [0, 0, s]); } };
  const rod = (d, len = 0.165) => { if (!near) return; const y = S.ytop(d * kl), P = [[0, y - 0.005, z(d) - 0.01], [0, y + 0.014, z(d) + 0.005], [0, y + len, z(d) + 0.105]]; B.detail.sweep(P, [[0.014, 0.018, 3], [0.005, 0.005, 3], [0.0035, 0.0035, 3]], A.black, { seg: 5, ref: [0, 0, 1] }); };
  const fin = (d, m = 'gloss', s = 1) => { if (!near) return; const y = S.ytop(d * kl), [t, a] = mat(m); t.sweep([[0, y - 0.008, z(d) - 0.05 * s], [0, y + 0.02 * s, z(d) + 0.02 * s], [0, y + 0.052 * s, z(d) + 0.075 * s]], [[0.022, 0.05 * s, 3], [0.015, 0.032 * s, 3], [0.004, 0.008, 3]], a, { seg: 6, ref: [0, 0, 1] }); };
  // מסגרת שחורה דקה סביב הלוחית האחורית: y התחתית, o הבליטה מהפח; far — הבליטה ברמה הבינונית, כשפגוש בולט מכסה את הלוחית הרגילה
  const plateFrame = (y, o = 0.02, w = 0.015, far = 0) => { if (!near) { if (far && lod === 1) { const z1 = R(0, y + 0.055)[2] + far; patch(B.lights, (u, v) => [lerp(-0.26, 0.26, u), lerp(y, y + 0.11, v) * kh, z1], 1, 1, 0, { c: [1, 1, 1], mr: [0, 0.38], g: LG.plateR }, [0, 0, 1], (u, v) => [u, v]); } return; } const p = R(0, y + 0.055)[2] + o, q = (x0, x1, y0, y1) => patch(B.detail, (u, v) => [lerp(x0, x1, u), lerp(y0, y1, v) * kh, p], 1, 1, 0, A.black, [0, 0, 1]); q(-0.275, 0.275, y - w, y + 0.002); q(-0.275, 0.275, y + 0.108, y + 0.11 + w); q(-0.275, -0.259, y, y + 0.11); q(0.259, 0.275, y, y + 0.11); patch(B.lights, (u, v) => [lerp(-0.26, 0.26, u), lerp(y, y + 0.11, v) * kh, p + 0.002], 1, 1, 0, { c: [1, 1, 1], mr: [0, 0.38], g: LG.plateR }, [0, 0, 1], (u, v) => [u, v]); };
  // נורמלים רציפים על אזור בדלת האחורית, כדי שההשתקפות לא תישבר על הרשת. n = [kx, ny, nz]
  const smoothRear = ({ d0, y0, y1, x1, n = [0.85, 0.3, 0.92] }) => { if (!near) return; const M = B.shell, P = M._pos, N = M._nor, ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }; for (let i = 0; i < M.n; i++) { const x = P[i * 3], y = P[i * 3 + 1] / kh, d = (P[i * 3 + 2] + hL) / kl, a = Math.abs(x); if (!M._msk[i] || d < d0 || y < y0 || y > y1 || N[i * 3 + 2] < -0.2) continue; const w = (1 - ss(y1 - 0.06, y1, y)) * (1 - ss(x1, x1 + 0.08, a)), q0 = [x * n[0], n[1], n[2]], l = Math.hypot(...q0), q = q0.map((v, k) => lerp(N[i * 3 + k], v / l, w)), m = Math.hypot(...q) || 1; for (let k = 0; k < 3; k++) N[i * 3 + k] = q[k] / m; } };
  // שמשה אחורית רחבה ואטומה-כהה: edge התחתית ו-top הראש, מהאמצע החוצה, נקודה מול נקודה [x, y, d]
  const rearGlass = (edge, top, { m = '#070707', off = 0.012, wrap = 0.72, nu = 12, nv = 3, onTop = 0 } = {}) => { const E = runI(edge), P = runI(top), [t, a] = mat(m); patch(t, (u, v) => { const w = Math.abs(u - 0.5) * 2, sx = u < 0.5 ? -1 : 1, p = E(w), q = P(w), x = lerp(p[0], q[0], v), y = lerp(p[1], q[1], v); if (onTop) return T(lerp(p[2], q[2], v), sx * x); return w > wrap ? snap([x, y, lerp(p[2], q[2], v)], sx) : R(sx * x, y); }, near ? nu : 4, near ? nv : 1, off + up, a, onTop ? [0, 1, 0.3] : [0, 0, 1]); };
  // ספוילר גג: X חצי רוחב, y הגובה בקצה, d0 תחילתו על הגג, d1 הקצה באמצע, sw נסיגה בצדדים, t עובי; brake [חצי רוחב, גובה מתחת לשפה]
  const roofLip = ({ X, y, d0, d1, sw = 0.19, t: th = 0.05, m = 'paint', drop = 0.045, brake = [0.14, 0.02, 0.026], inX = X - 0.045 }) => { if (!near) return; const sp = (u) => (u - 0.5) * 2, top3 = (x) => y * kh - drop * Math.abs(x / X) ** 3, zE = (x) => d1 - sw * (x / X) ** 2, TX = (x) => T(d0, Math.max(-inX, Math.min(inX, x))), [ps, pa] = mat(m);
    patch(ps, (u, v) => { const x = sp(u) * X, a0 = TX(x); return [x, lerp(a0[1] + 0.004, top3(x), v * v), lerp(z(d0), z(zE(x)), v)]; }, 10, 3, 0, pa, [0, 1, 0]);
    patch(ps, (u, v) => { const x = sp(u) * X; return [x, top3(x) - th * v, z(zE(x)) - v * 0.008]; }, 10, 1, 0, pa, [0, 0, 1]);
    patch(B.detail, (u, v) => { const x = sp(u) * X; return [x, top3(x) - th + v * 0.004, z(zE(x)) - 0.008 - v * 0.08]; }, 6, 1, 0, A.black, [0, -1, 0]);
    for (const sx of SX) patch(ps, (u, v) => { const x = sx * X, y0 = lerp(TX(x)[1], top3(X), u); return [x, y0 - v * th, lerp(z(d0), z(zE(X)), u)]; }, 2, 1, 0, pa, [sx, 0, 0]);
    if (brake) patch(B.lights, (u, v) => { const x = sp(u) * brake[0]; return [x, top3(x) - brake[1] - brake[2] * (1 - v) + 0.004, z(zE(x)) + 0.004]; }, 6, 1, 0, LAMP.led, [0, 0, 1]); };
  // פגוש פלסטיק מקיף: השפה העליונה צמודה לפח, והבליטה o גדלה כלפי מטה. top — [x, y, d] מהאמצע אל הדופן; yb — תחתית
  const bumper = (top, { o = 0.026, m = PLASTIC, nu = 11, nv = 3, yb = null, pow = 3, maxX = S.W / 2 - 0.07, far = 0 } = {}) => { const s1 = top[0][2] > 2 ? 1 : -1, T0 = top, bot = T0.map(([x, , d]) => [Math.min(x, maxX), yb != null ? yb : Math.max(S.yb(Math.max(0.05, Math.min(d, S.L / kl - 0.05)) * kl) / kh + 0.004, 0.16), d]);
    if (!near) { ruled(m, bot, T0, lod === 1 ? Math.round(2.5 * (far ? 6 : 3)) : 8, far && lod === 1 ? 2 : 1, (lod === 1 ? 0.02 : 0.03) + far); return; }
    const lo = run(bot), hi = run(T0), [t, a] = mat(m); for (const sx of SX) { const at = (u, v) => { const p = lo(u), q = hi(u); return snap([0, 1, 2].map((k) => lerp(p[k], q[k], v)), sx); }; patch(t, (u, v) => { const s = at(u, v), a0 = at(Math.max(0, u - 0.05), 1), b0 = at(Math.min(1, u + 0.05), 1), tx = sx * (b0[0] - a0[0]), td = s1 * (b0[2] - a0[2]), l = Math.hypot(tx, td) || 1, q = o * (1 - v ** pow); return [s[0] - (sx * td * q) / l, s[1], s[2] + (s1 * tx * q) / l]; }, nu, nv, 0.004, a, wantOf(top[0][2], sx)); } };
  // יציאת אגזוז שלמה: צינור כרום, טבעת כרום מלאה מאחור, דופן פנימית כהה ופתח שחור. out — כמה הקצה בולט מהפח
  const tip = (x, y, r, out) => { if (!near) return; const c = R(x, y), z1 = c[2] + out, at = (m) => ({ c: lin(m), mr: [0, 0.6] }), n = [0, 0, 1]; B.detail.sweep([[c[0], c[1], c[2] - 0.1], [c[0], c[1], z1]], [[r, r, 2], [r, r, 2]], A.chrome, { seg: 12 });
    disc(B.detail, [c[0], c[1], z1], n, r, A.chrome, 12, r * 0.82); disc(B.detail, [c[0], c[1], z1 + 0.0004], n, r * 0.83, at('#26282a'), 12, r * 0.66); disc(B.detail, [c[0], c[1], z1 + 0.0008], n, r * 0.67, at('#020202'), 12); };
  return { tip, F, R, SD, T, z, near, lod, mat, snap, ruled, quad, line, front, rear, slats, side, dot, head: (K) => lamp(K, LG.head), tail: (K) => lamp(K, LG.tail), fold, pillar, handle, mirror, oval, rod, fin, shade, SEAM, smoothRear, smoothTop, plateRecess, rearGlass, roofLip, bumper, plateFrame, lid: h.onLid || ((f) => f()), SX, lerp, kh, kl };
}
/** חישוק / צלחת מצוירת: n עלים, חריצים כהים ביניהם. o: { n, w0, w1, r0, rm, r1, twist, face: {c, mr}, hub, bolts } — לשדה draw של חישוק */
export const coverRim = (o) => ({ ar: o.ar || 0.69, lip: o.lip || 0.8, dark: o.dark || 0.5, tyre: o.tyre || 'road', cover: 'plate8', lugs: 5, lipF: o.lipF || { c: o.face.c.map((x) => x * 0.72), mr: o.face.mr }, draw(k) {
  const { B, rIn, xl, seg, lv, lathe, quadF, P3, sh, ao, MET, TAU } = k, X = (r) => xl - 0.004 - (o.dish || 0) * (1 - r / rIn) + 0.018 * (o.dome == null ? 1 : o.dome) * (1 - (r / rIn) ** 2), s = o.face, hub = o.hub || 0.13;
  lathe(B, [[rIn, X(rIn) - 0.004], [rIn * 0.95, X(rIn * 0.95)], [rIn * 0.6, X(rIn * 0.6)], [rIn * (hub + 0.02), X(rIn * hub)], [rIn * hub, X(0) - 0.003], [0, X(0) - 0.002]], lv ? 12 : seg, [ao(s, 0.75, 1.05), s, sh(s, 1.05), MET.hole, sh(o.cap || MET.hole, 2)]);
  if (lv === 2) return;
  const q4 = (P, m, e) => quadF(B, P.map(([r, w, a]) => P3(X(r * rIn) + e, r * rIn, a + w / r)), m, [1, 0, 0]), tw = o.twist || 0, r0 = o.r0 || 0.34, rm = o.rm || 0.68, r1 = o.r1 || 0.95, w0 = o.w0 || 0.026, wm = o.wm || 0.11, w1 = o.w1 || 0.085, hot = o.edge || 1.3;
  for (let i = 0; i < o.n; i++) {
    const a = ((i + 0.5) / o.n) * TAU, a1 = a + tw * (rm - r0), a2 = a + tw * (r1 - r0);
    if (!lv) { q4([[r0 - 0.03, 0, a], [rm, wm - 0.01, a1], [rm, wm + 0.07, a1], [r0 - 0.03, w0 + 0.03, a]], sh(s, hot), 0.0045); q4([[rm, wm - 0.01, a1], [r1, w1, a2], [r1, w1 + 0.06, a2], [rm, wm + 0.07, a1]], sh(s, hot), 0.0045); }
    q4([[r0, -w0, a], [r0, w0, a], [rm, wm, a1], [rm, -wm, a1]], MET.hole, 0.007); q4([[rm, -wm, a1], [rm, wm, a1], [r1, w1, a2], [r1, -w1, a2]], MET.hole, 0.007);
    if (!lv && o.bolts && i < o.bolts) { const b = (i / o.bolts) * TAU, r = o.boltR || 0.22; q4([[r - 0.03, -0.03, b], [r - 0.03, 0.03, b], [r + 0.03, 0.03, b], [r + 0.03, -0.03, b]], MET.hole, 0.005); }
  }
} });
