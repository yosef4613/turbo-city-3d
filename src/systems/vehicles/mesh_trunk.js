// תא המטען הנפתח (r8-trunk): הפח, השמשה, הלוחית והפנסים שעל המכסה נחתכים בקו של trunk_plan.js ומסומנים לו — בדיוק כמו הדלתות
// (mesh_doors.js), ולמכסה נוספים צד פנימי ושפות. לתא עצמו: רצפה שטוחה, דפנות, בתי גלגלים וקיר קדמי, כהים. אותן רשתות, רק ברמה הקרובה.
import { ambulanceBay, isAmbulance, AMB_WALL, AMB_FLOOR } from './mesh_ambulance.js';
import { lin } from './geo.js';
import { surf } from './body.js';
import { read, write, split, GRP } from './mesh_doors.js';
import { trunkPlan, edgeX, TRUNK } from './trunk_plan.js';
import { finishFront } from './mesh_frunk.js';

// שטיח אפור פחם. g: 900 — קוד 9: מואר בלילה כשהתא פתוח (materials.js)
const WALL = { c: lin('#35322e'), mr: [0, 0.95], g: 900 }, FLOOR = { c: lin('#48443e'), mr: [0, 0.95], g: 900 }, LAMP = { c: lin('#f4efe4'), mr: [0, 0.4], g: 900 }, RUB = { c: lin('#141518'), mr: [0, 0.8] };
const BOX = { c: lin('#aeb4b8'), mr: [0.1, 0.6], g: 900 }, BOXF = { c: lin('#6f6250'), mr: [0, 0.85], g: 900 }, SLAT = { c: lin('#c9ced2'), mr: [0.7, 0.36] }, SLATD = { c: lin('#7c8389'), mr: [0.7, 0.45] };
const PAINT = { c: [1, 1, 1], m: 1 }, WHITE = { c: lin('#e9ebec'), m: 0 }, DARK = { c: lin('#0b0c0e'), m: 0 };
const shadeOf = (a, k) => ({ ...a, c: a.c.map((x) => x * k) });

// האזורים: רשימת מישורים (חיובי — בפנים) וקוד. r — רשומת קודקוד [x, y, z]
function regions(q, h) {
  const F = [(r) => r[2] + h - q.d0, (r) => r[1] - q.yL];
  if (q.yTop != null) F.push((r) => q.yTop - r[1]);
  const s = q.slant && q.slant.m ? q.slant : null;
  const side = (k) => { const l = [(r) => q.xb - k * r[0]]; if (s) l.push((r) => q.xb + (r[1] - s.y) * s.m - k * r[0]); return l; };
  const xm = q.xm || 0;
  if (q.kind === 'wings') return [-1, 1].map((k) => ({ code: k < 0 ? 7 : 8, F: [...F, (r) => k * (r[0] - xm), ...side(k)] }));
  return [{ code: TRUNK, F: [...F, ...side(1), ...side(-1)] }];
}
// חותך את from..to; free(g) — האם הקודקוד שייך לגוף; mark(code, g). מחזיר את הטווחים שסומנו (לצד הפנימי)
function cut(B, from, to, R, free, mark, out = null, skip = null) {
  const v = [0, 0, 0];
  for (let i = from; i < to; i += 3) {
    const g = B._grp[i], p = B._pos; // המאגר מוחלף כשהוא גדל
    if (!free(g) || (skip && skip(p, i * 3))) continue;
    for (const q of R) {
      let all = true, none = false;
      for (const f of q.F) {
        let lo = 1e9, hi = -1e9;
        for (let j = 0; j < 3; j++) { v[0] = p[(i + j) * 3]; v[1] = p[(i + j) * 3 + 1]; v[2] = p[(i + j) * 3 + 2]; const x = f(v); if (x < lo) lo = x; if (x > hi) hi = x; }
        if (hi < 2e-4) { none = true; break; }
        if (lo < -2e-4) all = false;
      }
      if (none) continue;
      if (all) { for (let j = 0; j < 3; j++) B._grp[i + j] = mark(q.code, g); if (out) out.push(i); break; }
      let P = [read(B, i), read(B, i + 1), read(B, i + 2)]; const rest = [];
      for (const f of q.F) { const [a, b] = split(P, f); if (b) rest.push(b); P = a; if (!P) break; }
      if (!P) continue;
      let slot = i;
      const put = (T, gg, keep) => { for (let k = 1; k < T.length - 1; k++) { let at = slot; if (at < 0) { if (B.n + 3 > B.cap) B._grow(B.n + 3); at = B.n; B.n += 3; } slot = -1; [T[0], T[k], T[k + 1]].forEach((r, j) => { r[GRP] = gg; write(B, at + j, r); }); if (keep && out) out.push(at); } };
      put(P, mark(q.code, g), true);
      const n0 = B.n; for (const T of rest) put(T, g, false);
      if (R.length > 1 && B.n > n0) cut(B, n0, B.n, R.filter((x) => x !== q), free, mark, out, skip);
      break;
    }
  }
}
const kill = (B, a, b) => { for (let i = a; i < b; i++) for (let j = 0; j < 3; j++) B._pos[i * 3 + j] = B._pos[a * 3 + j]; };

/** K — מה ש-buildCabin מחזיר (back: הקיר האחורי, shelf: המדף, rear: השורה האחורית) */
export function finishTrunk(S, info, B, K) {
  const q = trunkPlan(S, info);
  if (!q) return;
  const h = q.L / 2, D = B.detail, M = B.shell, dm = info.d, z = (d) => d - h;
  if (q.front) { finishFront(S, q, B, K, cut); return; }
  if (q.bare) return; // הדופן והמשטח כבר בנויים (trim.js מסמן אותם)
  if (K && K.back && (q.back || (q.kind === 'wings' && !q.van))) kill(D, K.back[0], K.back[1]);
  const R = regions(q, h), far = (c, g) => g + 100 * c, own = (c) => c, lid = [], low = (g) => g < 100;
  const kEnd = K ? K.from : D.n; // בלי תא הנוסעים, ובלי חלקי המוסך (הספוילר מסומן ב-onTrunk; צינורות הפליטה — של הגוף)
  cut(M, 0, M.n, R, (g) => g === 0, own, lid);
  cut(B.glass, 0, B.glass.n, R, (g) => g === 0, own);
  // קשתות הגלגלים (מלמטה ומבפנים) עולות מעל השפה — הן של הגוף
  const aD = z(S.dB + S.ra) + 0.03, aY = S.r + S.ra + 0.06, arch = q.truck ? null : (p, o) => p[o + 2] < aD && p[o + 5] < aD && p[o + 8] < aD && p[o + 1] < aY && p[o + 4] < aY && p[o + 7] < aY;
  cut(D, 0, kEnd, R, low, far, null, arch);
  if (K && K.shelf && q.kind === 'hatch') cut(D, K.shelf[0], K.shelf[1], R, low, far); // המדף עולה עם הדלת, חוץ מהשוליים שלו
  cut(B.lights, 0, B.lights.n, R, low, far);

  // ---------- כלי הבנייה ----------
  const face = (T, a, b, c, d, at, n, g = 0, ao = 1, flat = null) => { // flat — נורמל אחד לכל הפאות (לוח חלק, בלי ריבועים)
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], w = [d[0] - a[0], d[1] - a[1], d[2] - a[2]];
    let m = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...m);
    if (l < 1e-8) { m = [v[1] * w[2] - v[2] * w[1], v[2] * w[0] - v[0] * w[2], v[0] * w[1] - v[1] * w[0]]; l = Math.hypot(...m); }
    if (l < 1e-8) return;
    const f = m[0] * n[0] + m[1] * n[1] + m[2] * n[2] < 0 ? -1 : 1, A = { ...at, g: T === D ? (at.g || 0) + 100 * g : g };
    for (const p of f > 0 ? [a, b, c, a, c, d] : [a, c, b, a, d, c]) T.vert(p[0], p[1], p[2], flat ? flat[0] : (m[0] / l) * f, flat ? flat[1] : (m[1] / l) * f, flat ? flat[2] : (m[2] / l) * f, A, p[2] * 6, p[1] * 6, ao);
  };

  if (q.kind === 'roll') { // במקום הדלתות — תריס של פסים, שמתקפל מתחת לתקרה
    for (const i of lid) kill(M, i, i + 3);
    const n = 13, x = q.xb + 0.02, y0 = q.yL - 0.01, dy = (q.yTop + 0.03 - y0) / n, zs = z(q.L - 0.03), Y = (k) => y0 + dy * k;
    for (let k = 0; k < n; k++) {
      const a = Y(k), b = Y(k + 1), m = b - 0.016;
      face(D, [-x, a, zs], [x, a, zs], [x, m, zs + 0.004], [-x, m, zs + 0.004], SLAT, [0, 0, 1], TRUNK);
      face(D, [-x, m, zs + 0.004], [x, m, zs + 0.004], [x, b, zs], [-x, b, zs], SLATD, [0, 0, 1], TRUNK);
      face(D, [-x, a, zs - 0.012], [x, a, zs - 0.012], [x, b, zs - 0.012], [-x, b, zs - 0.012], SLATD, [0, 0, -1], TRUNK);
    }
    face(D, [-x, y0, zs - 0.03], [x, y0, zs - 0.03], [x, y0, zs + 0.012], [-x, y0, zs + 0.012], RUB, [0, -1, 0], TRUNK);
    face(D, [-x, y0, zs + 0.012], [x, y0, zs + 0.012], [x, y0 + 0.05, zs + 0.012], [-x, y0 + 0.05, zs + 0.012], RUB, [0, 0, 1], TRUNK);
    face(D, [-0.16, y0 + 0.11, zs + 0.012], [0.16, y0 + 0.11, zs + 0.012], [0.16, y0 + 0.15, zs + 0.012], [-0.16, y0 + 0.15, zs + 0.012], RUB, [0, 0, 1], TRUNK);
  }

  // ---------- קו הפתח (צד ימין): מהשפה התחתונה, במעלה הדופן האחורית, ולאורך המשטח העליון עד הציר ----------
  const line = [], xm = q.xm || 0; // xm — הקו שבין הכנפיים
  if (q.truck) for (const y of [q.yL, q.yTop]) line.push([edgeX(q, y), y, q.L - 0.02]);
  else {
    const sf = surf(S), dT = q.L - Math.max(S.recTopR, 0.03) - 0.06, yT = q.yTop != null ? q.yTop : q.kind === 'down' && q.back ? S.section(q.L - 0.1).yShoulder - 0.012 : sf.topY(dT, edgeX(q, dm.belt)) - 0.02;
    const n = Math.max(3, Math.ceil((yT - q.yL) / 0.13));
    for (let i = 0; i <= n; i++) { const y = q.yL + ((yT - q.yL) * i) / n, x = edgeX(q, y), d = sf.rearD(x, y); if (d != null && d > q.d0) line.push([x, y, d]); else if (q.kind === 'wings' && line.length) line.push([x, y, q.d0 + 0.006, 1]); } // כנף של ואן: גם בפינה המעוגלת למעלה
    if (!line.length) return;
    if (q.yTop == null && !(q.kind === 'down' && q.back)) {
      const dA = Math.min(dT, line[line.length - 1][2] - 0.015), m = Math.max(1, Math.ceil((dA - q.d0) / (info.ds.hatch ? 0.1 : 0.16)));
      for (let i = 0; i <= m; i++) { const d = dA + ((q.d0 - dA) * i) / m; let y = sf.topY(d, q.xb); for (let k = 0; k < 4; k++) y = sf.topY(d, edgeX(q, y)); if (y > q.yL) line.push([edgeX(q, y), y, d]); }
    }
  }
  if (info.ds.hatch) for (const p of line) if (p[1] > 0.95) { p[1] -= 0.006; p[2] -= 0.018; } // השפה נשארת מתחת לפח גם בקפל שמעל הפנס
  const inward = (a, b, t) => { let ny = -(b[2] - a[2]), nd = b[1] - a[1]; const l = Math.hypot(ny, nd) || 1; ny /= l; nd /= l; if (nd < 0 || (Math.abs(nd) < 0.1 && ny < 0)) { ny = -ny; nd = -nd; } return [-ny * t, -nd * t]; };
  const P3 = (s, p, o = [0, 0]) => [s * p[0], p[1] + o[0], z(p[2] + o[1])];
  const codeOf = (s) => (q.kind === 'wings' ? (s < 0 ? 7 : 8) : TRUNK);
  const amb = isAmbulance(info) && q.kind === 'wings', wall = amb ? AMB_WALL : q.truck ? BOX : WALL, floorA = amb ? AMB_FLOOR : q.truck ? BOXF : FLOOR;
  for (const s of [-1, 1]) for (let i = 1; i < line.length; i++) {
    const a = line[i - 1], b = line[i], o = inward(a, b, 0.024), g = inward(a, b, 0.045);
    if (q.kind !== 'roll' && !b[3]) face(M, P3(s, a), P3(s, b), P3(s, b, o), P3(s, a, o), PAINT, [s, 0, 0], codeOf(s), 0.6);
    face(M, P3(s, a, o.map((v) => v * 0.1)), P3(s, b, o.map((v) => v * 0.1)), P3(s, b, g), P3(s, a, g), q.truck ? WHITE : PAINT, [-s, 0, 0], 0, 0.7);
  }
  // ---------- הצד הפנימי של המכסה: רשת גסה בין שני קווי הצד, צמודה לפח מבפנים; בלי השטח של השמשה ----------
  if (q.kind !== 'roll' && !(q.kind === 'down' && !q.cover && !q.back)) {
    const sf = q.truck ? null : surf(S), E = 0.022, gy = [dm.belt + 0.08, dm.H - 0.12], gx = S.W / 2 - 0.3, boxG = q.kind === 'hatch' && S.boxy, gd = q.kind === 'hatch' && !S.boxy ? [S.k2 + 0.03, S.k3 - 0.04] : null;
    // שורות: [x בקצה, y, d או null לדופן האחורית]
    let rows = []; for (const [x, y, d] of line) { const top = q.yTop == null && !q.truck && d < q.L - Math.max(S.recTopR, 0.03) - 0.05; rows.push([x, y, top ? d : null]); }
    const thin = rows.filter((_, i) => i === 0 || i === rows.length - 1 || i % 2 === 0 || (rows[i][2] == null) !== (rows[i + 1][2] == null)); rows = thin;
    if (gd) for (const d of gd) if (d > q.d0 + 0.01) { let y = sf.topY(d, q.xb); for (let k = 0; k < 4; k++) y = sf.topY(d, edgeX(q, y)); rows.push([edgeX(q, y), y, d]); }
    if (boxG) for (const y of gy) rows.push([edgeX(q, y), y, null]);
    rows.sort((a, b) => (a[2] == null) !== (b[2] == null) ? (a[2] == null ? -1 : 1) : a[2] == null ? a[1] - b[1] : b[2] - a[2]);
    const at = (x, r) => (r[2] == null ? [x, r[1], z((sf ? Math.max(sf.rearD(Math.abs(x), r[1]) ?? q.L - 0.05, q.kind === 'wings' ? q.d0 + E : 0) : q.L - 0.02) - E)] : [x, sf.topY(r[2], Math.abs(x)) - E, z(r[2])]);
    for (let i = 1; i < rows.length; i++) {
      const a = rows[i - 1], b = rows[i], xs = (r) => (boxG ? [-r[0], -Math.min(gx, r[0] - 0.02), 0, Math.min(gx, r[0] - 0.02), r[0]] : gd ? [-r[0], -r[0] + 0.07, 0, r[0] - 0.07, r[0]] : [-r[0], (xm - r[0]) / 2, xm, (xm + r[0]) / 2, r[0]]), xa = xs(a), xb = xs(b);
      const glass = gd && a[2] != null && b[2] != null && a[2] <= gd[1] + 1e-6 && b[2] >= gd[0] - 1e-6, window = boxG && a[2] == null && b[2] == null && a[1] >= gy[0] - 1e-6 && b[1] <= gy[1] + 1e-6;
      for (let k = 1; k < 5; k++) if (!((glass || window) && (k === 2 || k === 3))) face(M, at(xa[k - 1], a), at(xa[k], a), at(xb[k], b), at(xb[k - 1], b), glass || window ? DARK : q.truck ? WHITE : PAINT, b[2] != null && a[2] != null ? [0, -1, 0] : [0, -0.2, -1], q.kind === 'wings' ? (k < 3 ? 7 : 8) : TRUNK, 0.62, q.kind === 'wings' ? [0, 0, -1] : null);
    }
  }
  // כנפיים: שפה שסוגרת בין הדלת לציר, צירים שחורים, פנל פנימי וידית — בשתי הדלתות אותו דבר, במראה
  if (q.kind === 'wings') {
    const dAt = (x, y) => (q.truck ? q.L - 0.02 : Math.max(surf(S).rearD(x, y) ?? q.L - 0.05, q.d0 + 0.022)), hz = q.ax.z - 0.012, yT = line[line.length - 1][1], H0 = yT - q.yL;
    for (const s of [-1, 1]) {
      const g = codeOf(s), n = [0, 0, -1], P = (x, y, e) => [s * x, y, z(dAt(x, y) - e)];
      if (!q.truck) for (let i = 1; i < line.length; i++) { const a = line[i - 1], b = line[i], w = (p) => [s * Math.min(q.xb + 0.012, p[0] + 0.075), p[1], z(hz)], e = (p) => [s * (p[0] - 0.004), p[1], z(Math.max(p[2], q.d0 + 0.006) - 0.024)]; for (const f of [n, [0, 0, 1]]) face(M, e(a), e(b), w(b), w(a), PAINT, f, g, 0.6); }
      for (const t of [0.12, 0.5, 0.86]) { const y = q.yL + H0 * t, x = edgeX(q, y); D.box(s * (x + 0.012), y, z(Math.min(hz, dAt(x, y)) - 0.034), 0.13, 0.07, 0.03, { ...RUB, g: 100 * g }); }
      // הפנל: מהקצה הפנימי עד הציר, שתי שורות (נוטה עם הדופן)
      const ya = q.yL + 0.09, yc = q.yL + H0 * 0.48, yb = yT - 0.24, X = (y) => edgeX(q, y) - 0.09, e = 0.036;
      for (const [y0, y1] of [[ya, yc - 0.02], [yc + 0.02, yb]]) face(D, P(s * xm + 0.09, y0, e), P(X(y0), y0, e), P(X(y1), y1, e), P(s * xm + 0.09, y1, e), q.truck ? { ...BOX, g: 0 } : { ...WALL, c: lin('#4a4742'), g: 0 }, n, g, 1, n);
      D.box(xm + s * 0.15, yc + 0.09, z(dAt(Math.abs(xm + s * 0.15), yc + 0.09) - e - 0.016), 0.05, 0.15, 0.028, { ...RUB, g: 100 * g });
    }
  }
  // השפה התחתונה: של המכסה, ושל הגוף עם אטם
  const e0 = line[0], ends = q.kind === 'wings' ? [[-e0[0], xm, 7], [xm, e0[0], 8]] : [[-e0[0], e0[0], TRUNK]], sf2 = q.truck ? null : surf(S);
  const rearAt = (x, y) => { if (!sf2) return q.L - 0.02; const d = sf2.rearD(Math.abs(x), y); return d == null ? e0[2] : d; };
  const across = (x0, x1, y, fn) => { const n = q.truck ? 1 : Math.max(2, Math.ceil((x1 - x0) / 0.32)); for (let i = 0; i < n; i++) { const a = x0 + ((x1 - x0) * i) / n, b = x0 + ((x1 - x0) * (i + 1)) / n; fn(a, b, rearAt(a, y), rearAt(b, y)); } };
  const inn = Math.min(e0[2] - 0.03, q.L - 0.09); // כאן מתחילה הרצפה
  for (const [x0, x1, g] of ends) {
    if (q.kind !== 'roll') across(x0, x1, q.yL, (a, b, da, db) => face(M, [a, q.yL, z(da)], [b, q.yL, z(db)], [b, q.yL, z(db - 0.024)], [a, q.yL, z(da - 0.024)], PAINT, [0, -1, 0], g, 0.5));
    if (q.kind === 'wings') { // השפה שבין הכנפיים, וראש הכנף
      const s = g === 7 ? 1 : -1, ys = [q.yL, (q.yL + q.yTop) / 2, q.yTop];
      for (let i = 1; i < 3; i++) face(M, [xm, ys[i - 1], z(rearAt(xm, ys[i - 1]))], [xm, ys[i], z(rearAt(xm, ys[i]))], [xm, ys[i], z(rearAt(xm, ys[i]) - 0.024)], [xm, ys[i - 1], z(rearAt(xm, ys[i - 1]) - 0.024)], PAINT, [s, 0, 0], g, 0.6);
      let xt = edgeX(q, q.yTop); while (!q.truck && xt > 0.3 && rearAt(xt, q.yTop) < q.d0 + 0.01) xt -= 0.02; across(g === 7 ? -xt : xm, g === 7 ? xm : xt, q.yTop, (a, b, da, db) => { face(M, [a, q.yTop, z(da)], [b, q.yTop, z(db)], [b, q.yTop, z(db - 0.024)], [a, q.yTop, z(da - 0.024)], PAINT, [0, 1, 0], g, 0.6); });
    }
  }
  across(-e0[0], e0[0], q.yL, (a, b, da, db) => {
    face(M, [a, q.yL, z(da)], [b, q.yL, z(db)], [b, q.yL, z(inn)], [a, q.yL, z(inn)], q.truck ? WHITE : PAINT, [0, 1, 0], 0, 0.75);
    if (!q.truck) face(D, [a, q.yL + 0.004, z(da - 0.03)], [b, q.yL + 0.004, z(db - 0.03)], [b, q.yL + 0.012, z(db - 0.042)], [a, q.yL + 0.012, z(da - 0.042)], RUB, [0, 1, 1]);
  });
  if (q.yTop != null) { const xt = edgeX(q, q.yTop), yc = q.ceil != null ? q.ceil : q.yTop + 0.04; across(-xt, xt, q.yTop, (a, b, da, db) => { face(M, [a, q.yTop, z(da)], [b, q.yTop, z(db)], [b, q.yTop, z(q.d0 - 0.01)], [a, q.yTop, z(q.d0 - 0.01)], q.truck ? WHITE : PAINT, [0, -1, 0], 0, 0.55); if (yc > q.yTop) face(D, [a, q.yTop, z(q.d0 - 0.01)], [b, q.yTop, z(q.d0 - 0.01)], [b, yc, z(q.d0 - 0.01)], [a, yc, z(q.d0 - 0.01)], wall, [0, 0, -1]); }); }
  else if (q.kind !== 'down') { // ליד הציר: שפת המכסה ושפת הגוף
    const l = line[line.length - 1];
    face(M, [-l[0], l[1], z(q.d0)], [l[0], l[1], z(q.d0)], [l[0], l[1] - 0.045, z(q.d0)], [-l[0], l[1] - 0.045, z(q.d0)], PAINT, [0, 0, 1], 0, 0.6);
  }

  // ---------- התא ----------
  if (q.kind === 'down' && !q.cover && !q.back) return; // ארגז פתוח: כבר בנוי (trim.js)
  let dW = q.dW == null ? K && K.dEnd ? K.dEnd + 0.03 : q.L - 2.4 : q.dW;
  if (K && K.rear && !q.truck && q.kind !== 'down') dW = Math.min(q.L - 0.48, Math.max(dW, K.rear.back + 0.03));
  const top = q.ceil != null ? q.ceil : q.side != null ? q.side : dm.belt - 0.03, fl = q.floor, H = q.hump && q.hump.y > fl + 0.03 && q.hump.x < q.xb - 0.02 && q.hump.d1 > dW + 0.05 ? q.hump : null;
  if (arch) { // תחתית הרכב קמורה מעל הסרן, לכל הרוחב, ונכנסה לתא: בתוך התא היא מיותרת (בין בתי הגלגלים, מעל הרצפה)
    const lx = H ? H.x - 0.004 : q.xb, gone = [];
    cut(D, 0, kEnd, [{ code: 0, F: [(r) => r[1] - fl + 0.02, (r) => r[2] - z(dW), (r) => z(inn) - r[2], (r) => lx - r[0], (r) => lx + r[0]] }], low, (c, g) => g, gone, (P, o) => !arch(P, o));
    for (const i of gone) kill(D, i, i + 3);
  }
  // תחנות לאורך: גובה הדופן בכל אחת
  const cols = [[dW, top]];
  const above = line.filter((p) => p[2] < inn - 0.01 && p[2] > dW + 0.02).map((p) => [p[2], Math.min(top, p[1] - 0.008)]).reverse();
  if (H) for (const d of [H.d0, H.d1]) if (d > dW + 0.02 && d < inn - 0.02) above.push([d, null]);
  above.push([inn, Math.min(top, line.reduce((m, p) => (p[2] > inn - 0.1 ? Math.max(m, p[1] - 0.03) : m), q.yL))]);
  above.sort((a, b) => a[0] - b[0]); for (const c of above) { if (c[1] == null) c[1] = cols[cols.length - 1][1]; if (c[0] > cols[cols.length - 1][0] + 0.008) cols.push(c); }
  if (q.kind === 'wings' || q.truck) for (const c of cols) c[1] = top;
  // לא רחוק יותר מהציפוי של תא הנוסעים (רכב "קופסה" — אותו חלל)
  const inX = (d, y) => (q.side != null && K && K.cardX ? Math.min(edgeX(q, y), K.cardX(Math.min(d, K.dEnd), y) - 0.012) : edgeX(q, y) + 0.003); // המשקוף הצבוע — מעט לפניה
  const ao = (d) => 0.5 + 0.5 * Math.min(1, Math.max(0, (d - dW) / Math.max(0.2, inn - dW)));
  // לא מעבר לפח, כשהאחור מתעגל בצדדים (דלת אחורית לפי הדגם)
  const sr = info.ds.hatch ? surf(S) : null, zi = (x, y, d) => z(sr ? Math.min(d, (sr.rearD(Math.abs(x), y) ?? d + 0.03) - 0.03) : d);
  for (const s of [-1, 1]) {
    for (let i = 1; i < cols.length; i++) {
      const [a, ya] = cols[i - 1], [b, yb] = cols[i], m = (a + b) / 2, k = shadeOf(wall, ao(m)), hot = H && m > H.d0 && m < H.d1, y0 = hot ? H.y : fl;
      const kink = q.slant ? Math.min(q.slant.y, ya, yb) : null, X = (y, d = m) => s * inX(d, y);
      if (hot) { // בית הגלגל
        face(D, [s * H.x, fl, z(a)], [s * H.x, fl, z(b)], [s * H.x, H.y, z(b)], [s * H.x, H.y, z(a)], k, [-s, 0, 0]);
        face(D, [s * H.x, H.y, z(a)], [s * H.x, H.y, z(b)], [s * q.xb, H.y, z(b)], [s * q.xb, H.y, z(a)], k, [0, 1, 0]);
      }
      if (kink != null && kink > y0 && Math.max(ya, yb) > kink + 0.02) {
        face(D, [X(y0, a), y0, zi(X(y0, a), y0, a)], [X(y0, b), y0, zi(X(y0, b), y0, b)], [X(kink, b), kink, zi(X(kink, b), kink, b)], [X(kink, a), kink, zi(X(kink, a), kink, a)], k, [-s, 0, 0]);
        face(D, [X(kink, a), kink, zi(X(kink, a), kink, a)], [X(kink, b), kink, zi(X(kink, b), kink, b)], [X(yb, b), yb, zi(X(yb, b), yb, b)], [X(ya, a), ya, zi(X(ya, a), ya, a)], k, [-s, 0, 0]);
      } else if (Math.max(ya, yb) > y0) face(D, [X(y0, a), y0, zi(X(y0, a), y0, a)], [X(y0, b), y0, zi(X(y0, b), y0, b)], [X(yb, b), Math.max(y0, yb), zi(X(yb, b), Math.max(y0, yb), b)], [X(ya, a), Math.max(y0, ya), zi(X(ya, a), Math.max(y0, ya), a)], k, [-s, 0, 0]);
    }
    if (H) { for (const [d, n] of [[H.d0, -1], [H.d1, 1]]) if (d > dW + 0.02 && d < inn - 0.02) face(D, [s * H.x, fl, z(d)], [s * q.xb, fl, z(d)], [s * q.xb, H.y, z(d)], [s * H.x, H.y, z(d)], shadeOf(wall, 0.9), [0, 0, n]); }
    // מהדופן עד הציפוי של התא (רכב "קופסה": התא והנוסעים — חלל אחד)
    if (q.side != null) { const o = (d) => Math.max(q.xb, Math.min(S.W / 2 - 0.07, surf(S).sideX(d, top) - 0.03)); face(D, [s * q.xb, top, z(dW)], [s * q.xb, top, zi(q.xb, top, inn)], [s * o(inn), top, zi(o(inn), top, inn)], [s * o(dW), top, z(dW)], wall, [0, 1, 0]); } // לא מעבר לפח, כשהזנב צר
  }
  const mid = (dW + inn) / 2;
  for (const [a, b] of [[dW, mid], [mid, inn]]) face(D, [-q.xb, fl, z(a)], [q.xb, fl, z(a)], [q.xb, fl, z(b)], [-q.xb, fl, z(b)], shadeOf(floorA, ao((a + b) / 2)), [0, 1, 0]);
  if (q.yL > fl + 0.02) face(D, [-q.xb, fl, z(inn)], [q.xb, fl, z(inn)], [q.xb, q.yL, z(inn)], [-q.xb, q.yL, z(inn)], shadeOf(wall, 0.8), [0, 0, -1]);
  // הקיר הקדמי, והתקרה (המדף / הגג)
  { const yk = q.slant ? Math.min(q.slant.y, top) : top, x1 = edgeX(q, top); face(D, [-q.xb, fl, z(dW)], [q.xb, fl, z(dW)], [q.xb, yk, z(dW)], [-q.xb, yk, z(dW)], shadeOf(wall, 0.55), [0, 0, 1]); if (top > yk + 0.02) face(D, [-q.xb, yk, z(dW)], [q.xb, yk, z(dW)], [x1, top, z(dW)], [-x1, top, z(dW)], shadeOf(wall, 0.55), [0, 0, 1]); }
  face(D, [-0.06, top - 0.075, z(dW + 0.006)], [0.06, top - 0.075, z(dW + 0.006)], [0.06, top - 0.045, z(dW + 0.006)], [-0.06, top - 0.045, z(dW + 0.006)], LAMP, [0, 0, 1]); // נורת התא
  if (q.ceil != null) { const x1 = edgeX(q, top) + 0.002, e = q.kind === 'lid' ? q.d0 : q.kind === 'down' ? inn : q.d0 - 0.008; if (e > dW + 0.02) face(D, [-x1, top, z(dW)], [x1, top, z(dW)], [x1, top, z(e)], [-x1, top, z(e)], shadeOf(wall, 0.6), [0, -1, 0]); }
  if (q.kind === 'lid') { const l = line[line.length - 1]; face(D, [-l[0], top, z(q.d0)], [l[0], top, z(q.d0)], [l[0], l[1] - 0.045, z(q.d0)], [-l[0], l[1] - 0.045, z(q.d0)], shadeOf(wall, 0.7), [0, 0, 1]); }
  if (amb) ambulanceBay({ face, D, lights: B.lights, q, dW, inn, fl, top, z, edgeX });
}
/** כל מה שנבנה מאז from שייך למכסה (ספוילר, גלגל רזרבי): זז איתו שלם ולא נחתך */
export function onTrunk(B, from, S, info) {
  const q = trunkPlan(S, info); if (!q || q.front || q.kind === 'wings' || q.kind === 'roll') return;
  for (const k of ['shell', 'detail', 'lights', 'glass']) { if (from[k] == null) continue; const g = B[k]._grp; for (let i = from[k]; i < B[k].n; i++) if (k === 'shell' || k === 'glass') g[i] = TRUNK; else if (g[i] < 100) g[i] += 100 * TRUNK; }
}
