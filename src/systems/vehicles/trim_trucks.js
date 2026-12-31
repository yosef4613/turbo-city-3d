// כלי רכב — משאיות כבדות: פרטי הקבינה (גג גבוה / מסיט רוח, מגן שמש, מראות גדולות, מדרגות, ידיות אחיזה), ראש תורן (semi),
// מכלית דלק (tanker), מוביל רכבים (carrier — מלא וריק) ורמפת הרמה של משאית החלוקה.
// הכול צבע קודקודים והצללה אפויה באותן ארבע רשתות של trim.js (shell / glass / detail / lights) — בלי חומר, טקסטורה או קריאת ציור
// נוספת. מה שצריך להיראות מרחוק (גג, מכל, קומות, מכוניות) — ב-shell: ממנו נדגמת הצללית הרחוקה (traffic/farcars.js).
// סימוני הצד הענבריים — קבוצת LG.aux של רשת הפנסים (נדלקים עם הפנסים, index.js).
// specs: d.cabH — גובה הקבינה עצמה (בלי הגג הגבוה; d.H — הגובה המלא) · d.cabWin — סוף חלון הדלת (מהחרטום) ·
// ds.cab — { roof: [[d, תחתית, גובה, חצי רוחב], …] חתכי הגג הגבוה, visor, sleeper: פס העיצוב על תא השינה }
import * as THREE from 'three';
import { lin, LG } from './geo.js';
import { decalUV } from './plates.js';
import { mkInfo } from './specs.js';
import { makeShape, loft, surf as surfOf } from './body.js';
import { lampPlan, headShape, tailShape } from './lamps.js';
import { patch, edgeOf, sideQuad, backQuad, truckPlan, truckChassis, axlesOf, TK, SIDES } from './trim.js';

const lerp = (a, b, t) => a + (b - a) * t;
const paint = { c: [1, 1, 1], m: 1 }, paintD = { c: [1, 1, 1], m: 1, ao: 0.55 };
const fixed = (c) => ({ c: typeof c === 'string' ? lin(c) : c, m: 0 });
const mat = (c, m, r) => ({ c: lin(c), mr: [m, r] });
const M = {
  black: mat('#101214', 0.05, 0.42), plastic: mat('#1b1d20', 0, 0.62), void: mat('#050607', 0, 0.85), tread: mat('#8d9499', 0.75, 0.42), chrome: mat('#e2e6ea', 1, 0.12), mirror: mat('#a9b8c4', 0.55, 0.06),
  steel: mat('#6b7278', 0.7, 0.4), grease: mat('#3b3f43', 0.75, 0.28), red: mat('#c8281e', 0, 0.45), blue: mat('#2461b8', 0, 0.45), yellow: mat('#e8b51e', 0.1, 0.45), green: mat('#2f8a4c', 0, 0.45),
  hydro: mat('#23272c', 0.3, 0.4), checker: mat('#787f85', 0.7, 0.42), checkerD: mat('#4d5358', 0.65, 0.5),
};
const F = { black: fixed('#0d0f11'), dark: fixed('#1a1d20'), glass: fixed('#0b1016'), alu: fixed('#c5cbd1'), aluD: fixed('#7d848a'), rubber: fixed('#121315'), hub: fixed('#8f969c'), white: fixed('#f1f1ee'), red: fixed('#d5201f'), amber: fixed('#ef8f1c'), orange: fixed('#e2761b'), lampR: fixed('#8e1218'), lampW: fixed('#dfe5ea'), plate: fixed('#e3b41a') };
const AMBER = { c: lin('#e8931c'), mr: [0.05, 0.2], g: LG.aux };
const SIGN = { c: [1, 1, 1], mr: [0, 0.4], g: 10 };
const UP = [0, 1, 0], DN = [0, -1, 0], FW = [0, 0, -1];

// פנסי סימון צד ענבריים: עדשה קטנה בתושבת והילה (דולקים בלילה)
export function sideMarkers(B, glows, x, y, zs) {
  for (const sx of SIDES) for (const z of zs) {
    B.lights.box(sx * x, y, z, 0.022, 0.04, 0.1, AMBER);
    glows.push({ p: [sx * (x + 0.03), y, z], n: [sx, 0, 0], size: 0.2, g: LG.aux, col: '#ffa020' });
  }
}
// הגלגל הפנימי של זוג אחורי: גומי בלבד, לא מסתובב (גוף סיבוב כהה — אי אפשר לראות את ההבדל), ולכן בלי מופע נוסף לעדכן בכל פריים
export function innerTyres(D, info, r, seg = 14) {
  const tw = info.tw, w = tw - 0.03;
  for (const z of axlesOf(info)) for (const sx of SIDES) {
    const x = info.d.W / 2 - tw - 0.06 - w / 2, h = w / 2, R = r - 0.012;
    D.sweep([[sx * (x - h), r, z], [sx * (x - h + 0.045), r, z], [sx * (x + h - 0.045), r, z], [sx * (x + h), r, z]], [R - 0.05, R, R, R - 0.05], TK.rubber, { seg, ref: [0, 1, 0], cap0: 'flat', cap1: 'flat' });
  }
}

// ---------- הקבינה ----------
// הגג: חצאי סופר־אליפסות לאורך הקבינה, מעל התקרה בלבד (פתוח מלמטה — מבפנים לא רואים אותו; רק החלק שבולט לפני השמשה, עד dIn, סגור)
export function roofCap(P, R, z, seg, dIn) {
  const G = R.map(([d, y0, y1, hw]) => { const r = []; for (let j = 0; j <= seg; j++) { const t = (j / seg) * Math.PI, c = Math.cos(t), s = Math.sin(t); r.push([Math.sign(c) * Math.abs(c) ** 0.42 * hw, y0 + (y1 - y0) * Math.max(0, s) ** 0.5, z(d)]); } return r; });
  const n = G.length, N = G.map((r, i) => r.map((_, j) => {
    const a = G[Math.max(0, i - 1)][j], b = G[Math.min(n - 1, i + 1)][j], c = r[Math.max(0, j - 1)], d = r[Math.min(seg, j + 1)], u = [d[0] - c[0], d[1] - c[1], d[2] - c[2]], v = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const q = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...q) || 1; return [q[0] / l, q[1] / l, q[2] / l];
  }));
  const V = (i, j) => { const p = G[i][j], m = N[i][j]; P.vert(p[0], p[1], p[2], m[0], m[1], m[2], paint); };
  for (let i = 0; i + 1 < n; i++) {
    for (let j = 0; j < seg; j++) { V(i, j); V(i, j + 1); V(i + 1, j + 1); V(i, j); V(i + 1, j + 1); V(i + 1, j); }
    if (R[i][0] < dIn) { const e = Math.min(1, (dIn - R[i][0]) / (R[i + 1][0] - R[i][0])), q = (a, b) => a.map((x, k) => lerp(x, b[k], e)), a = G[i][0], b = G[i][seg], c = q(b, G[i + 1][seg]), d = q(a, G[i + 1][0]); P.quad(a, d, c, b, paintD); }
  }
  for (const [i, s] of [[0, -1], [n - 1, 1]]) { const [, y0] = R[i]; for (let j = 0; j < seg; j++) { const a = G[i][j], b = G[i][j + 1], o = [0, y0, a[2]]; if (s > 0) P.tri(o, a, b, paint); else P.tri(o, b, a, paint); } }
}
// Sc — צורת הקבינה (מרחקים d מהחרטום), z(d) = d − L/2 במערכת של הקבינה; mesh_car.js מזיז אחר כך את הכול למקום
export function heavyCab(Sc, info, B, glows, sf, level) {
  if (info.ds.cab.own) return; // looks_b_2.js: כל פרטי הקבינה של הדגם נבנים שם
  const dm = info.d, cab = info.ds.cab, L = Sc.L, W = Sc.W, H = Sc.H, P = B.shell, D = B.detail, z = (d) => d - L / 2, full = level === 0;
  const win = dm.cabWin || L - 0.16;
  // הגג הגבוה / מסיט הרוח
  if (cab.roof) {
    const R = cab.roof;
    roofCap(P, R, z, full ? 20 : level === 1 ? 14 : 8, Sc.k1 + 0.06);
    if (full) { // פנסי סימון בחזית הגג
      const [d, , y1] = R[Math.min(2, R.length - 1)], [d0, , y0] = R[Math.min(1, R.length - 1)];
      for (const x of [-0.72, 0, 0.72]) {
        const y = (y0 + y1) / 2 - 0.02, zz = z((d + d0) / 2) - 0.02;
        B.lights.cbox(x, y, zz, 0.13, 0.05, 0.07, 0.014, AMBER, { rx: 0.5 });
        glows.push({ p: [x, y + 0.03, zz - 0.05], n: FW, size: 0.22, g: LG.aux, col: '#ffa020' });
      }
    }
  }
  // מגן שמש: לוח כהה מעוגל בראש השמשה
  if (cab.visor && level < 2) {
    const f = (o) => (u, v) => { const q = Math.abs(u * 2 - 1); return [(u - 0.5) * 2 * (W * 0.445), H + 0.03 - v * 0.16 - o * 0.4, z(Sc.k1 - 0.08 - v * 0.27 + 0.1 * q ** 5) + o]; };
    const nu = full ? 12 : 4, T = full ? D : P, a = full ? M.black : F.black;
    patch(T, f(0), nu, 1, 0, a, [0, 0.6, -1]); patch(T, f(0.02), nu, 1, 0, a, [0, -0.6, 1]);
  }
  for (const sx of SIDES) {
    // מראות: שני זרועות, מראה ראשית גבוהה ומראה רחבת זווית מתחתיה
    const dM = Sc.k0 + 0.06, xb = sf.sideX(dM + 0.1, dm.belt + 0.1), xm = sx * (W / 2 + 0.13), zm = z(dM - 0.06), yt = Math.min(H - 0.12, dm.belt + 0.98), yb = dm.belt + 0.08;
    if (full) {
      for (const y of [yt, yb + 0.04]) D.sweep([[sx * (xb - 0.06), y, zm + 0.16], [sx * (xb + 0.06), y, zm + 0.06], [xm, y, zm]], [0.017, 0.017, 0.017], M.black, { seg: 6 });
      const h1 = (yt - yb) * 0.62, y1 = yt - h1 / 2 - 0.02, h2 = (yt - yb) * 0.3, y2 = yb + h2 / 2;
      for (const [y, h] of [[y1, h1], [y2, h2]]) {
        D.cbox(xm, y, zm, 0.23, h, 0.12, 0.035, M.black, { ry: sx * 0.1 });
        const c = Math.cos(0.1), s = Math.sin(sx * 0.1), q = (x, yy) => [xm + x * c + 0.0615 * s, yy, zm - x * s + 0.0615 * c];
        D.quad(q(-0.095, y - h / 2 + 0.025), q(0.095, y - h / 2 + 0.025), q(0.095, y + h / 2 - 0.025), q(-0.095, y + h / 2 - 0.025), M.mirror);
      }
      B.lights.cbox(xm + sx * 0.02, y1 + h1 * 0.32, zm - 0.062, 0.13, 0.03, 0.02, 0.006, { c: lin('#e08a1a'), mr: [0.1, 0.2], g: sx < 0 ? LG.indL : LG.indR });
    } else if (level === 1) { P.box(xm, (yt + yb) / 2 + 0.03, zm, 0.22, (yt - yb) * 0.92, 0.12, F.black); P.box(sx * (xb + 0.03), yt - 0.03, zm + 0.05, 0.2, 0.04, 0.04, F.black); }
    else if (!cab.fire) P.box(xm, (yt + yb) / 2 + 0.03, zm, 0.22, (yt - yb) * 0.9, 0.1, F.black);
    // מדרגות לפני הגלגל: שקע כהה ושני מדרכים
    const a = 0.24, b = Sc.dA - Sc.ra - 0.045, y0 = Sc.gc + 0.07, y1 = Sc.r * 2 + 0.06;
    if (b - a > 0.25 && level < 2 && Sc.k0 < 0.5) {
      const T = full ? D : P;
      patch(T, (u, v) => sf.S(lerp(a, b, u), lerp(y0, y1, v), sx), full ? 6 : 3, full ? 4 : 2, full ? 0.006 : 0.012, full ? M.void : F.black, [sx, 0, 0]);
      const n = full ? 3 : 2;
      for (let k = 0; k < n; k++) {
        const y = lerp(y0 + 0.07, y1 - 0.1, k / Math.max(1, n - 1)), x = sf.sideX((a + b) / 2, y);
        if (full) { D.cbox(sx * (x - 0.02), y, z((a + b) / 2), 0.11, 0.05, b - a - 0.05, 0.012, M.checker, { bot: M.checkerD }); D.box(sx * (x + 0.036), y, z((a + b) / 2), 0.004, 0.02, b - a - 0.09, M.yellow); }
        else P.box(sx * x, y, z((a + b) / 2), 0.08, 0.05, b - a - 0.06, F.aluD);
      }
    }
    if (full) {
      // ידית הדלת, ידיות אחיזה משני צדי הדלת, וחיפוי הקשת
      const yh = dm.belt - 0.14, dh = win - 0.12;
      patch(D, (u, v) => sf.S(dh + (u - 0.5) * 0.24, yh + (v - 0.5) * 0.07, sx), 2, 1, 0.004, M.void, [sx, 0, 0]);
      const ph = sf.S(dh, yh, sx);
      D.cbox(ph[0] + sx * 0.018, yh + 0.012, ph[2], 0.02, 0.026, 0.2, 0.007, M.black);
      const dr = win + 0.075;
      if (dr < L - 0.1) {
        const y0g = Sc.r * 2 + 0.2, y1g = H - 0.22, g = (y, o) => { const q = sf.S(dr, y, sx); return [q[0] + sx * o, y, q[2]]; };
        D.sweep([g(y0g, -0.01), g(y0g + 0.03, 0.055), g((y0g + y1g) / 2, 0.055), g(y1g - 0.03, 0.055), g(y1g, -0.01)], [0.014, 0.014, 0.014, 0.014, 0.014], M.chrome, { seg: 6, ref: [0, 0, 1] });
      }
      const ra = Sc.ra + 0.035;
      patch(D, (u, v) => { const t = lerp(-0.1, Math.PI + 0.1, u), R = ra - 0.05 + v * 0.07, d = Sc.dA - Math.cos(t) * R, y = Math.max(Sc.gc + 0.04, Sc.r + Math.sin(t) * R); const x = sf.sideX(Math.max(0.05, Math.min(L - 0.05, Sc.dA - Math.cos(t) * (Sc.ra + 0.06))), Math.max(Sc.gc + 0.08, Sc.r + Math.sin(t) * (Sc.ra + 0.06))); return [sx * (x + (v < 0.5 ? 0.02 : 0.012)), y, z(d)]; }, 14, 1, 0, M.plastic, [sx, 0, 0]);
    }
    // תא השינה: שני פסים אלכסוניים בגוון כסף וגרפיט
    if (cab.sleeper && info.livery !== 'turbo') {
      const T = P, nu = full ? 3 : 1, nv = full ? 6 : 2, off = full ? 0.004 : 0.012;
      const y0 = dm.belt - 0.42, y1 = H - 0.16;
      for (const [d0, w, c] of [[win + 0.2, 0.2, cab.sleeper[0]], [win + 0.46, 0.07, cab.sleeper[1]]]) patch(T, (u, v) => sf.S(Math.min(L - 0.06, d0 + u * w + v * 0.24), lerp(y0, y1, v), sx), nu, nv, off, fixed(c), [sx, 0, 0]);
    }
  }
  if (cab.fire && level < 2) { // כבאית: פגוש פלדה לבן ורחב
    const e = sf.F(0, Sc.gc + 0.2), zb = e ? e[2] : -L / 2;
    if (full) P.cbox(0, Sc.gc + 0.13, zb + 0.02, W * 1.0, 0.24, 0.2, 0.03, fixed('#eceeef'), { bot: fixed('#8d9296') }); else P.box(0, Sc.gc + 0.13, zb + 0.02, W, 0.24, 0.2, fixed('#eceeef'));
  }
  if (!full) return;
  // פגוש תחתון כהה ופנסי ערפל
  for (const sx of SIDES) {
    const y = Sc.gc + 0.19, p = sf.F(sx * W * 0.37, y);
    if (p) { D.cbox(p[0], y, p[2] - 0.004, 0.2, 0.09, 0.02, 0.008, M.black); B.lights.cbox(p[0], y, p[2] - 0.014, 0.13, 0.055, 0.014, 0.006, { c: lin('#d9e0e6'), mr: [0.1, 0.12], g: LG.head }); }
  }
  // מגבים קצרים כבר ב-carTrim; כאן — פס כהה מתחת לשמשה עם סמל
  const yn = dm.nose - 0.03;
  if (cab.fire) { // השלט "כבאות והצלה" מתחת לשמשה, ושני הבזקים בגריל
    patch(B.lights, (u, v) => sf.F((u - 0.5) * 1.36, yn - 0.19 + v * 0.3), 6, 2, 0.012, SIGN, FW, (u, v) => decalUV('fire', 1 - u, v));
    for (const sx of SIDES) { const p = sf.F(sx * W * 0.2, Sc.gc + 0.62); if (!p) continue; B.lights.cbox(p[0], Sc.gc + 0.62, p[2] - 0.03, 0.2, 0.07, 0.05, 0.014, { c: lin(sx < 0 ? '#a01010' : '#1030a8'), mr: [0, 0.1], g: sx < 0 ? LG.sirA : LG.sirB }); glows.push({ p: [p[0], Sc.gc + 0.62, p[2] - 0.08], n: FW, size: 0.45, g: sx < 0 ? LG.sirA : LG.sirB, col: sx < 0 ? '#ff1010' : '#1a50ff' }); }
    return;
  }
  patch(D, (u, v) => sf.F((u - 0.5) * W * 0.68, yn - 0.1 + v * 0.12), 8, 2, 0.008, M.black, FW);
  const e = sf.F(0, yn - 0.04); if (e) { D.cyl(0, yn - 0.04, e[2] - 0.016, 0.052, 0.046, 0.016, 'z', M.chrome, 14); D.cyl(0, yn - 0.04, e[2] - 0.026, 0.03, 0.03, 0.006, 'z', M.black, 12); }
}
// מרווחי הפחים של הדלת (בשיידר הצבע — LOOK.gapsSide): במערכת הרכב השלם
export function cabGaps(info) {
  const dm = info.d, z = (d) => d - dm.L / 2, dv = info.ds.door || {}, d0 = dv.c0 || 0.2, d1 = dv.c1 || (dm.cabWin || 1.4) + 0.03, y0 = dv.y0 || dm.wd + 0.13, y1 = dm.belt + 0.01, yt = (dm.cabH || dm.H) - 0.1, back = dm.hood + dm.ws + dm.roof + 0.1;
  const G = [[z(d0), y0, z(d0), y1], [z(d1), y0, z(d1), yt], [z(d0), y0, z(d1), y0]];
  if (dv.yt) { G[0][3] = dv.yt; G[1][3] = dv.yt; G.push([z(d0), dv.yt, z(d1), dv.yt]); } // looks_b.js: הקו העליון של הדלת
  if (back - d1 > 0.5) G.push([z(d1 + 0.12), y0 + 0.02, z(back - 0.1), y0 + 0.02], [z(d1 + 0.12), y0 + 0.02, z(d1 + 0.12), y0 + 0.44], [z(d1 + 0.12), y0 + 0.44, z(back - 0.1), y0 + 0.44], [z(back - 0.1), y0 + 0.02, z(back - 0.1), y0 + 0.44]); // תא הציוד מתחת לדרגש
  return G;
}

// מיכל דלק מאלומיניום בין הסרנים, עם רצועות ומדרגה
export function fuelTank(D, x, y, z0, z1, ry = 0.29, rx = 0.31) {
  D.sweep([[x, y, z0], [x, y, z0 + 0.04], [x, y, z1 - 0.04], [x, y, z1]], [[rx - 0.04, ry - 0.04, 3.2], [rx, ry, 3.2], [rx, ry, 3.2], [rx - 0.04, ry - 0.04, 3.2]], TK.alu, { seg: 16, cap0: 'flat', cap1: 'flat' });
  const n = z1 - z0 > 1.2 ? 3 : 2;
  for (let k = 0; k < n; k++) { const q = lerp(z0 + 0.16, z1 - 0.16, k / (n - 1)); D.sweep([[x, y, q - 0.025], [x, y, q + 0.025]], [[rx + 0.008, ry + 0.008, 3.2], [rx + 0.008, ry + 0.008, 3.2]], TK.frameD, { seg: 16 }); }
  D.cyl(x + Math.sign(x) * 0.14, y + ry * 0.93, z0 + 0.3, 0.05, 0.045, 0.06, 'y', TK.frameD, 8);
}
// כבל אוויר/חשמל עם גל רפוי
function coil(D, p0, p1, sag, a) {
  const n = 12, pts = [];
  for (let i = 0; i <= n; i++) { const t = i / n, w = i % 2 ? 0.045 : -0.045; pts.push([lerp(p0[0], p1[0], t) + (i && i < n ? w : 0), lerp(p0[1], p1[1], t) - Math.sin(Math.PI * t) * sag + (i && i < n ? w * 0.4 : 0), lerp(p0[2], p1[2], t)]); }
  D.sweep(pts, 0.016, a, { seg: 5 });
}

// ---------- ראש תורן ----------
// החוזה: info.hitch = { y, z } — פין הגרירה (מרכז הרכב, חזית −Z). ראש הצלחת בגובה hitch.y; מאחורי הקבינה הכול נמוך ממנו
export function tractorBody(info, B, glows, tailLight) {
  const p = truckPlan(info), { z0, z1, W, r } = p, D = B.detail, P = B.shell, hy = info.hitch.y, hz = info.hitch.z, ax = axlesOf(info), fy = p.frameY, top = info.d.H;
  p.lid = hy - 0.06;
  truckChassis(p, info, B, { tanks: false });
  // קורות השלדה גם ב-shell — לצללית הרחוקה
  for (const sx of SIDES) P.cbox(sx * W * 0.2, fy + 0.13, (z0 + z1) / 2, 0.1, 0.05, z1 - z0 - 0.04, 0.01, F.dark);
  const za = z0 + 0.1, zb = ax[0] - r - 0.16;
  for (const sx of SIDES) {
    fuelTank(D, sx * (W / 2 - 0.34), 0.66, za, zb);
    // מדרך מעל המיכל, ומדרגה לתוך המשטח
    D.cbox(sx * (W / 2 - 0.34), 0.985, (za + zb) / 2, 0.5, 0.03, zb - za, 0.008, M.checker, { bot: M.checkerD });
    // כנפי צד של מסיט הרוח מאחורי הקבינה
    P.cbox(sx * (W / 2 - 0.062), (1.12 + top - 0.2) / 2, z0 + 0.07, 0.04, top - 0.2 - 1.12, 0.32, 0.015, paint, { bot: paintD, rz: sx * 0.036 });
  }
  // משטח הליכה בין הקבינה לצלחת
  D.cbox(0, fy + 0.17, z0 + 0.62, W * 0.42, 0.035, 1.1, 0.008, M.checker, { bot: M.checkerD });
  for (let k = 0; k < 8; k++) D.box(0, fy + 0.19, z0 + 0.16 + k * 0.13, W * 0.4, 0.006, 0.03, M.checkerD);
  // גב הקבינה: ארובה עם מגן חום (ימין), קנה יניקת אוויר (שמאל), לוח מחברים וכבלי אוויר
  const ex = 0.94, ez = z0 + 0.13;
  D.sweep([[ex, 0.95, ez], [ex, 1.35, ez], [ex, 1.4, ez], [ex, 2.75, ez], [ex, 2.8, ez], [ex, top - 0.18, ez], [ex, top - 0.05, ez + 0.07]], [0.055, 0.055, 0.1, 0.1, 0.06, 0.06, 0.06], [TK.frame, TK.frame, M.chrome, M.chrome, M.chrome, M.chrome, M.chrome], { seg: 12 });
  for (let k = 0; k < 6; k++) D.box(ex, 1.55 + k * 0.2, ez + 0.1, 0.09, 0.1, 0.008, M.void);
  D.cbox(-0.92, 2.0, z0 + 0.1, 0.34, 1.9, 0.24, 0.05, M.plastic);
  for (let k = 0; k < 7; k++) D.box(-0.92, 2.35 + k * 0.075, z0 + 0.222, 0.28, 0.035, 0.008, M.void);
  D.cbox(0, 1.62, z0 + 0.05, 0.62, 0.24, 0.12, 0.02, TK.frame);
  D.cyl(0, 1.5, z0 + 0.13, 0.02, 0.02, 1.3, 'x', M.chrome, 6);
  const hoses = [[-0.18, M.red], [0, mat('#22262b', 0, 0.6)], [0.18, M.yellow]];
  for (const [x, a] of hoses) { D.cyl(x, 1.62, z0 + 0.13, 0.03, 0.03, 0.06, 'z', M.steel, 8); coil(D, [x, 1.6, z0 + 0.15], [x * 1.5, fy + 0.24, z0 + 0.3], -0.02, a); }
  // הצלחת: מגש פלדה משומן עם חריץ כניסה לאחור, תושבות ומסילות
  const s = new THREE.Shape(), hw = 0.46;
  s.moveTo(-hw, -0.12); s.quadraticCurveTo(-hw, -0.42, -0.2, -0.45); s.lineTo(0.2, -0.45); s.quadraticCurveTo(hw, -0.42, hw, -0.12); s.lineTo(hw, 0.3); s.lineTo(0.36, 0.5); s.lineTo(0.22, 0.5); s.lineTo(0.05, 0.08); s.lineTo(-0.05, 0.08); s.lineTo(-0.22, 0.5); s.lineTo(-0.36, 0.5); s.lineTo(-hw, 0.3); s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.05, bevelEnabled: false, curveSegments: 6 });
  D.addGeom(g, new THREE.Matrix4().makeRotationX(Math.PI / 2).setPosition(0, hy, hz), M.grease);
  D.cyl(0, hy + 0.001, hz, 0.055, 0.055, 0.008, 'y', M.void, 14);
  for (const sx of SIDES) {
    D.cbox(sx * 0.4, (fy + 0.14 + hy - 0.05) / 2, hz, 0.12, hy - fy - 0.18, 0.4, 0.015, TK.frame, { top: [0.9, 0.6] });
    D.box(sx * 0.4, fy + 0.14, hz, 0.14, 0.03, 0.95, TK.frame);
    D.cbox(sx * 0.29, hy - 0.05, hz + 0.56, 0.13, 0.03, 0.26, 0.008, M.grease, { rx: 0.32 }); // רמפות הכניסה
  }
  D.cyl(-0.62, hy - 0.09, hz - 0.1, 0.014, 0.014, 0.42, 'x', M.yellow, 6); // ידית השחרור
  tailLight(0.72);
  sideMarkers(B, glows, W / 2 - 0.02, 1.02, [za + 0.14, zb - 0.14]);
}
function tractorLod(info, P, near) {
  const p = truckPlan(info), { z0, z1, W, r, frameY: fy } = p, hy = info.hitch.y, hz = info.hitch.z, zb = axlesOf(info)[0] - r - 0.16, top = info.d.H;
  for (const sx of SIDES) {
    P.box(sx * W * 0.2, fy + 0.05, (z0 + z1) / 2, 0.1, 0.24, z1 - z0, F.dark);
    if (near) P.sweep([[sx * (W / 2 - 0.34), 0.66, z0 + 0.1], [sx * (W / 2 - 0.34), 0.66, zb]], [[0.31, 0.29, 3.2], [0.31, 0.29, 3.2]], F.alu, { seg: 10, cap0: 'flat', cap1: 'flat' });
    else P.box(sx * (W / 2 - 0.34), 0.66, (z0 + 0.1 + zb) / 2, 0.6, 0.56, zb - z0 - 0.1, F.alu);
    if (near) P.box(sx * (W / 2 - 0.1), (1.2 + top - 0.28) / 2, z0 + 0.05, 0.05, top - 1.48, 0.3, paint);
  }
  P.box(0, hy - 0.03, hz + 0.02, 0.92, 0.06, 0.92, F.aluD);
  P.box(0.94, (1.2 + top - 0.1) / 2, z0 + 0.13, 0.17, top - 1.3, 0.17, F.alu);
  P.box(-0.92, 2.0, z0 + 0.1, 0.34, 1.9, 0.24, F.black);
}

// ---------- מכלית דלק ----------
const TANK = { y: 1.99, rx: 1.225, ry: 0.93 };
// שיקוף אפוי של שמיים/אופק/כביש לפי שיפוע הדופן — מכל מלוטש גם באיכות הנמוכה
const POLISH = [[-1, 0.3], [-0.72, 0.5], [-0.38, 0.72], [-0.12, 0.4], [0.02, 0.46], [0.2, 0.86], [0.45, 1.08], [0.8, 0.95], [1, 1.02]];
const polish = (ny) => { for (let i = 1; i < POLISH.length; i++) if (ny <= POLISH[i][0]) { const [a, u] = POLISH[i - 1], [b, v] = POLISH[i]; return lerp(u, v, (ny - a) / (b - a)); } return 1; };
function tankLoft(P, info, z0, z1, seg, rings) {
  const { y, rx, ry } = TANK, turbo = info.livery === 'turbo', base = lin('#dfe3e7'), n = 2.25;
  const at = (j, k) => { const t = (j / seg) * Math.PI * 2 + Math.PI / seg, c = Math.cos(t), s = Math.sin(t), px = Math.sign(c) * Math.abs(c) ** (2 / n) * rx * k, py = Math.sign(s) * Math.abs(s) ** (2 / n) * ry * k; let nx = Math.sign(c) * Math.abs(c) ** (2 - 2 / n) / rx, ny = Math.sign(s) * Math.abs(s) ** (2 - 2 / n) / ry; const l = Math.hypot(nx, ny); return [px, y + py, nx / l, ny / l]; };
  // הצבע לכל קודקוד (פעמיים: הגוף, והטבעות הבולטות — כהות יותר)
  const col = [];
  for (let j = 0; j <= seg; j++) { const f = polish(at(j, 1)[3]); col.push([{ c: turbo ? [f * 0.95, f * 0.95, f * 0.95] : base.map((q) => q * f), m: turbo ? 1 : 0 }, { c: base.map((q) => q * f * 0.62), m: 0 }]); }
  const strip = (za, ka, zb, kb, q) => {
    const tilt = (ka - kb) * 1.1 / Math.max(0.02, zb - za), nz = tilt / Math.hypot(1, tilt), nk = 1 / Math.hypot(1, tilt);
    for (let j = 0; j < seg; j++) {
      const a = at(j, ka), b = at(j + 1, ka), c = at(j, kb), d = at(j + 1, kb), A = col[j][q], C = col[j + 1][q];
      const V = (v, z, m) => P.vert(v[0], v[1], z, v[2] * nk, v[3] * nk, nz, m);
      V(a, za, A); V(b, za, C); V(d, zb, C); V(a, za, A); V(d, zb, C); V(c, zb, A);
    }
  };
  // הכיוון: j עולה נגד השעון במבט מאחור (+z אל הצופה) — הפאות פונות החוצה
  const prof = [[z0, 0.02], [z0 + 0.05, 0.55], [z0 + 0.12, 0.86], [z0 + 0.22, 1], [z1 - 0.22, 1], [z1 - 0.12, 0.86], [z1 - 0.05, 0.55], [z1, 0.02]];
  for (let i = 1; i < prof.length; i++) strip(prof[i - 1][0], prof[i - 1][1], prof[i][0], prof[i][1], 0);
  for (const [q, w] of rings) { strip(q - w, 1.0, q, 1.016, 1); strip(q, 1.016, q + w, 1.0, 1); } // ריתוך בולט
  return at;
}
// נקודה על דופן המכל: גובה y ו-z → [x, y, z] (שלטים ופסים צמודים לעיקול)
const tankSide = (yy, zz, sx, k = 1) => { const q = Math.min(1, Math.abs(yy - TANK.y) / TANK.ry); return [sx * TANK.rx * k * (1 - q ** 2.25) ** (1 / 2.25), yy, zz]; };

export function tankerBody(info, B, glows, tailLight) {
  const p = truckPlan(info), { z0, z1, W, r } = p, D = B.detail, P = B.shell, ax = axlesOf(info), T0 = z0 + 0.14, T1 = z1 - 0.2, len = T1 - T0, turbo = info.livery === 'turbo', top = TANK.y + TANK.ry;
  p.lid = 1.12;
  truckChassis(p, info, B, { tanks: false });
  const rings = [0.055, 0.28, 0.5, 0.72, 0.945].map((k) => [T0 + len * k, 0.045]);
  tankLoft(P, info, T0, T1, 30, rings);
  // אוכפים: המכל יושב על השלדה
  for (const k of [0.1, 0.36, 0.64, 0.9]) D.cbox(0, 1.02, T0 + len * k, W * 0.6, 0.3, 0.12, 0.02, TK.frame, { bot: TK.frameD });
  for (const sx of SIDES) P.cbox(sx * W * 0.2, 0.93, (z0 + z1) / 2, 0.1, 0.16, z1 - z0 - 0.06, 0.012, F.dark);
  // פס המותג לאורך הדופן
  for (const sx of SIDES) for (const [y0, y1, c] of turbo ? [[1.36, 1.5, '#15171b'], [1.53, 1.565, '#f1f1ee']] : [[1.36, 1.5, '#0b2f63'], [1.53, 1.575, '#e65f0b']])
    patch(P, (u, v) => tankSide(lerp(y0, y1, v), lerp(T0 + 0.24, T1 - 0.24, u), sx, 1.016), 1, 2, 0.002, fixed(c), [sx, 0, 0]);
  // המעבר העליון: פח מחורץ, שפה, פתחי מילוי עם מכסים, ומעקה מתקפל (שכוב באלכסון נמוך)
  D.cbox(0, top + 0.02, (T0 + T1) / 2, 0.92, 0.035, len - 0.7, 0.008, M.checker, { bot: M.checkerD });
  for (const sx of SIDES) D.cbox(sx * 0.46, top + 0.05, (T0 + T1) / 2, 0.025, 0.1, len - 0.7, 0.008, TK.alu);
  for (let k = 0, n = 10; k < n; k++) D.box(0, top + 0.04, lerp(T0 + 0.5, T1 - 0.5, k / (n - 1)), 0.86, 0.006, 0.035, M.checkerD);
  for (const k of [0.17, 0.39, 0.61, 0.83]) {
    const z = T0 + len * k;
    D.cyl(0, top + 0.09, z, 0.26, 0.26, 0.12, 'y', TK.alu, 12, true); D.cyl(0, top + 0.165, z, 0.285, 0.27, 0.035, 'y', M.steel, 12); D.cyl(0, top + 0.19, z, 0.1, 0.07, 0.03, 'y', TK.frameD, 8);
    for (let q = 0; q < 2; q++) { const a = q * Math.PI + 0.4; D.box(Math.cos(a) * 0.27, top + 0.17, z + Math.sin(a) * 0.27, 0.05, 0.06, 0.05, TK.frame); }
    D.cyl(0.36, top + 0.1, z + 0.32, 0.045, 0.045, 0.14, 'y', M.red, 8); // שסתום אוורור
  }
  const ra = T0 + 0.5, rb = T1 - 0.45, hb = 0.3;
  for (const sx of SIDES) {
    const x0 = sx * 0.5, x1 = sx * 0.62, y0 = top - 0.03, y1 = top + hb;
    D.sweep([[x1, y1, ra], [x1, y1, rb]], [0.017, 0.017], TK.alu, { seg: 6 });
    D.sweep([[(x0 + x1) / 2, (y0 + y1) / 2 + 0.02, ra], [(x0 + x1) / 2, (y0 + y1) / 2 + 0.02, rb]], [0.012, 0.012], TK.alu, { seg: 5 });
    for (let k = 0; k < 6; k++) { const z = lerp(ra, rb, k / 5); D.sweep([[x0, y0, z], [x1, y1, z]], [0.016, 0.016], TK.alu, { seg: 5 }); }
  }
  // סולם אחורי: עולה על הפנים הקמורות ונאחז במעבר
  const lx = -0.62, zr = T1 + 0.1;
  for (const e of SIDES) D.sweep([[lx + e * 0.19, 0.85, zr], [lx + e * 0.19, 2.5, zr], [lx + e * 0.19, top + 0.12, zr - 0.12], [lx + e * 0.19, top + 0.26, T1 - 0.5]], [0.02, 0.02, 0.02, 0.02], TK.alu, { seg: 7 });
  for (let k = 0; k < 8; k++) D.cyl(lx, 0.95 + k * 0.25, zr, 0.015, 0.015, 0.38, 'x', TK.alu, 5);
  for (const y of [1.3, 2.3]) for (const e of SIDES) D.box(lx + e * 0.19, y, zr - 0.13, 0.03, 0.03, 0.26, TK.aluD);
  // ארון הברזים בצד ימין: מסגרת, פנים כהה, צינורות עם מכסים צבעוניים, מדים וידיות; ובצד שמאל — ארון סגור וצינור הזנה
  const c0 = ax[0] - r - 0.2, cz1 = c0 - 0.05, cz0 = cz1 - 1.55, cy0 = 0.5, cy1 = 1.14, xo = W / 2 - 0.03;
  for (const sx of SIDES) D.cbox(sx * (xo - 0.24), (cy0 + cy1) / 2, (cz0 + cz1) / 2, 0.44, cy1 - cy0, cz1 - cz0, 0.02, sx > 0 ? M.void : TK.alu, { bot: sx > 0 ? M.void : TK.aluD });
  {
    const xf = xo - 0.015;
    for (const [y0, y1, a, b] of [[cy1 - 0.05, cy1, cz0, cz1], [cy0, cy0 + 0.05, cz0, cz1], [cy0, cy1, cz0, cz0 + 0.05], [cy0, cy1, cz1 - 0.05, cz1]]) D.box(xf, (y0 + y1) / 2, (a + b) / 2, 0.05, y1 - y0, b - a, TK.alu);
    [M.red, M.green, M.yellow, M.blue].forEach((a, k) => {
      const z = lerp(cz0 + 0.22, cz1 - 0.22, k / 3);
      D.cyl(xo - 0.05, cy0 + 0.2, z, 0.085, 0.085, 0.16, 'x', M.steel, 8); D.cyl(xo + 0.035, cy0 + 0.2, z, 0.095, 0.08, 0.035, 'x', a, 8);
      D.sweep([[xo - 0.12, cy0 + 0.26, z], [xo - 0.12, cy1 - 0.06, z]], [0.05, 0.05], M.steel, { seg: 6 });
      D.cbox(xo - 0.04, cy1 - 0.17, z, 0.04, 0.03, 0.16, 0.008, a); // ידית הברז
      if (k < 3) D.cyl(xo - 0.05, cy1 - 0.12, z + 0.185, 0.045, 0.045, 0.03, 'x', M.chrome, 10);
    });
    // הארון השמאלי: תריס, ידית וסימן
    for (let k = 0; k < 8; k++) { const y = lerp(cy0 + 0.05, cy1 - 0.08, k / 7); sideQuad(D, -xo - 0.024, cz0 + 0.06, cz1 - 0.06, y - 0.025, y + 0.012, TK.slat); }
    // צינור הזנה עגול לאורך הצד (שמאל) וצינור ריקון (ימין), מטפים
    for (const sx of SIDES) { D.sweep([[sx * (xo - 0.1), 1.24, z0 + 0.35], [sx * (xo - 0.1), 1.24, ax[1] + 0.2]], [0.085, 0.085], sx < 0 ? M.black : TK.alu, { seg: 8, cap0: 'flat', cap1: 'flat' }); }
    for (const sx of SIDES) { D.sweep([[sx * (xo - 0.12), 0.52, z0 + 0.3], [sx * (xo - 0.12), 1.0, z0 + 0.3]], [0.09, 0.09], M.red, { seg: 8, cap0: true, cap1: true }); D.cyl(sx * (xo - 0.12), 1.12, z0 + 0.3, 0.02, 0.02, 0.1, 'y', M.black, 6); }
  }
  for (const sx of SIDES) fuelTank(D, sx * (W / 2 - 0.32), 0.7, z0 + 0.5, Math.min(cz0 - 0.1, z0 + 1.55), 0.24, 0.27);
  // סימוני אזהרה: "חומר דליק", מעוין להבה ולוח כתום — בצדדים ומאחור
  hazard(B, info, T0, T1, 1);
  // גריל אחורי: קורה, פנסים ולוח
  tailLight(0.74);
  sideMarkers(B, glows, W / 2 - 0.03, 1.2, [z0 + 0.6, (z0 + ax[0]) / 2, ax[1] + 0.62]);
  for (const sx of SIDES) { B.lights.cbox(sx * 0.86, 2.62, T1 - 0.04, 0.1, 0.06, 0.04, 0.01, { c: lin('#b3141c'), mr: [0.02, 0.26], g: LG.tail }); glows.push({ p: [sx * 0.86, 2.62, T1 + 0.02], n: [0, 0, 1], size: 0.24, g: LG.tail, col: '#ff1a12' }); }
}
// מעוין אדום עם להבה לבנה
function flame(P, at, s, n, off = 0.001) {
  const q = (poly, a, o) => { for (let i = 1; i + 1 < poly.length; i++) { const [p0, p1, p2] = [poly[0], poly[i], poly[i + 1]].map(([x, y]) => { const v = at(x * s, y * s); return [v[0] + n[0] * o, v[1], v[2] + n[2] * o]; }); const u = [p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]], w = [p2[0] - p0[0], p2[1] - p0[1], p2[2] - p0[2]], d = (u[1] * w[2] - u[2] * w[1]) * n[0] + (u[0] * w[1] - u[1] * w[0]) * n[2]; if (d >= 0) P.tri(p0, p1, p2, a); else P.tri(p0, p2, p1, a); } };
  q([[0, -1], [1, 0], [0, 1], [-1, 0]], F.white, off); q([[0, -0.92], [0.92, 0], [0, 0.92], [-0.92, 0]], F.red, off + 0.002);
  q([[0, -0.3], [0.3, -0.12], [0.3, 0.12], [0.1, 0.62], [-0.02, 0.3], [-0.2, 0.42], [-0.32, 0.05], [-0.26, -0.18]], F.white, off + 0.004); q([[-0.36, -0.46], [0.36, -0.46], [0.36, -0.38], [-0.36, -0.38]], F.white, off + 0.004);
}
function hazard(B, info, T0, T1, k) {
  if (((info.ds && info.ds.feat) || []).includes('water')) return; // מכלית מים (m45)
  const P = B.shell, len = T1 - T0, turbo = info.livery === 'turbo', nu = k ? 2 : 1, nv = k ? 4 : 2, off = k ? 0.006 : 0.016;
  const sign = (name, zc, yc, w, h) => { for (const sx of SIDES) patch(B.lights, (u, v) => tankSide(yc - h / 2 + v * h, zc + (u - 0.5) * w, sx, 1.012), nu, nv, off, SIGN, [sx, 0, 0], (u, v) => decalUV(name, sx > 0 ? 1 - u : u, v)); };
  if (turbo) { sign('turbo', T0 + len * 0.39, 2.12, 2.1, 1.05); sign('fuel', T0 + len * 0.648, 2.12, 1.16, 0.29); } else sign('fuel', T0 + len * 0.45, 2.12, 3.0, 0.75);
  sign('flam', T0 + len * 0.835 + 0.02, 1.86, 1.16, 0.29);
  for (const sx of SIDES) flame(P, (x, y) => tankSide(2.32 + y, T0 + len * 0.835 + x, sx, 1.03), 0.24, [sx, 0, 0], off);
  // מאחור: על לוחות שטוחים לפני הפנים הקמורות
  if (k) B.detail.cbox(0.28, 1.62, T1 + 0.06, 1.24, 0.36, 0.03, 0.01, TK.alu); else P.box(0.28, 1.62, T1 + 0.06, 1.24, 0.36, 0.03, F.alu);
  patch(B.lights, (u, v) => [0.28 + (u - 0.5) * 1.16, 1.475 + v * 0.29, T1 + 0.078], 1, 1, 0.001, SIGN, [0, 0, 1], (u, v) => decalUV('flam', u, v));
  P.box(0.42, 2.22, T1 + 0.05, 0.05, 0.05, 0.1, F.alu); flame(P, (x, y) => [0.42 + x, 2.22 + y, T1 + 0.11], 0.27, [0, 0, 1]);
  // לוח כתום (ADR) מאחור
  P.box(-0.1, 2.22, T1 + 0.09, 0.4, 0.3, 0.012, F.orange); P.box(-0.1, 2.22, T1 + 0.097, 0.4, 0.016, 0.006, F.black);
}
function tankerLod(info, B, level) {
  const p = truckPlan(info), { z0, z1, W, r } = p, P = B.shell, T0 = z0 + 0.14, T1 = z1 - 0.2, len = T1 - T0, near = level === 1, turbo = info.livery === 'turbo', top = TANK.y + TANK.ry, ax = axlesOf(info);
  tankLoft(P, info, T0, T1, near ? 20 : 12, near ? [0.055, 0.5, 0.945].map((k) => [T0 + len * k, 0.05]) : []);
  for (const sx of SIDES) for (const [y0, y1, c] of turbo ? [[1.36, 1.5, '#15171b']] : [[1.36, 1.5, '#0b2f63'], [1.53, 1.6, '#e65f0b']]) patch(P, (u, v) => tankSide(lerp(y0, y1, v), lerp(T0 + 0.24, T1 - 0.24, u), sx, 1.03), 1, 1, 0.012, fixed(c), [sx, 0, 0]);
  P.box(0, 0.94, (z0 + z1) / 2, W * 0.5, 0.26, z1 - z0, F.dark);
  P.box(0, top + 0.03, (T0 + T1) / 2, 0.94, 0.08, len - 0.7, F.aluD);
  if (near) for (const k of [0.17, 0.39, 0.61, 0.83]) P.box(0, top + 0.12, T0 + len * k, 0.46, 0.12, 0.46, F.alu);
  for (const sx of SIDES) {
    if (near) P.box(sx * 0.62, top + 0.3, (T0 + T1) / 2, 0.03, 0.03, len - 0.95, F.alu);
    P.box(sx * (W / 2 - 0.26), 0.82, ax[0] - r - 1.02, 0.44, 0.64, 1.55, sx > 0 ? F.black : F.alu);
    if (near) P.box(sx * (W / 2 - 0.32), 0.7, z0 + 1.0, 0.54, 0.48, 1.05, F.aluD);
  }
  P.box(-0.62, 1.8, T1 + 0.1, 0.4, 1.9, 0.03, F.aluD);
  if (near) hazard(B, info, T0, T1, 0);
  else if (!((info.ds && info.ds.feat) || []).includes('water')) for (const sx of SIDES) patch(B.lights, (u, v) => tankSide(1.78 + v * 0.7, T0 + len * 0.45 + (u - 0.5) * (turbo ? 1.4 : 2.8), sx, 1.03), 1, 2, 0.03, SIGN, [sx, 0, 0], (u, v) => decalUV(turbo ? 'turbo' : 'fuel', sx > 0 ? 1 - u : u, v));
}

// ---------- מוביל רכבים ----------
// מכונית מטען: צללית מהמידות של הדגם האמיתי ב-specs (חרטום, שמשה, גג, זנב) — כ-190 משולשים (L0), ‏~60 רחוק
function cargoCar(P, type, x0, y0, zc, pitch, color, level, back, k = 1) { // k — קיצור קל, כדי ששתי מכוניות ייכנסו בקומה התחתונה
  const q = mkInfo(type).d, L = q.L, hw = q.W / 2 - 0.02, cp = Math.cos(pitch), sp = Math.sin(pitch), dir = back ? -1 : 1;
  // (d, y, x) → הרכב השלם: d לאורך המכונית, מוטה ב-pitch סביב האמצע
  const at = (x, y, d) => { const z = (d - L / 2) * dir * k; return [x0 + x, y0 + y * cp - z * sp, zc + y * sp + z * cp]; };
  const k1 = q.hood + q.ws, k2 = k1 + q.roof, k3 = k2 + q.rw, tail = Math.min(q.tail, q.belt + 0.04), body = fixed(color), low = { ...body, ao: 0.5 }, roofW = hw * 0.8;
  // [d, גובה, חצי רוחב למעלה, חלון]
  const S = [[0, q.nose * 0.74, hw * 0.86], [0.14, q.nose, hw * 0.96], [q.hood, q.belt + 0.01, hw * 0.95], [k1, q.H, roofW, 1], [k2, q.H - 0.02, roofW, 1], [Math.min(L - 0.16, k3), q.rw > 0.2 ? tail + 0.03 : tail, hw * 0.93], [L - 0.1, tail - 0.02, hw * 0.92], [L, tail * 0.8, hw * 0.84]];
  const quad = (a, b, c, d, m, o) => { // מסדר את הכיוון לפי נקודת פנים o
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], w = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
    if (n[0] * (a[0] - o[0]) + n[1] * (a[1] - o[1]) + n[2] * (a[2] - o[2]) >= 0) P.quad(a, b, c, d, m); else P.quad(a, d, c, b, m);
  };
  const O = at(0, q.belt * 0.7, L / 2), gb = q.gc + 0.04, bl = (s) => Math.min(q.belt, s[1]);
  for (let i = 0; i + 1 < S.length; i++) {
    const a = S[i], b = S[i + 1], wa = i ? hw : hw * 0.88, wb = i + 2 < S.length ? hw : hw * 0.88, glassTop = !!a[3] !== !!b[3], win = a[3] || b[3];
    for (const s of SIDES) {
      if (level < 2) { quad(at(s * wa, gb, a[0]), at(s * wb, gb, b[0]), at(s * wb, gb + 0.18, b[0]), at(s * wa, gb + 0.18, a[0]), F.black, O); quad(at(s * wa, gb + 0.18, a[0]), at(s * wb, gb + 0.18, b[0]), at(s * (b[3] ? hw * 0.97 : b[2]), bl(b), b[0]), at(s * (a[3] ? hw * 0.97 : a[2]), bl(a), a[0]), body, O); }
      else quad(at(s * wa, gb, a[0]), at(s * wb, gb, b[0]), at(s * (b[3] ? hw : b[2]), bl(b), b[0]), at(s * (a[3] ? hw : a[2]), bl(a), a[0]), low, O);
      if (win) quad(at(s * (a[3] ? hw * 0.97 : a[2]), bl(a), a[0]), at(s * (b[3] ? hw * 0.97 : b[2]), bl(b), b[0]), at(s * b[2], b[1] - (b[3] ? 0.06 : 0), b[0]), at(s * a[2], a[1] - (a[3] ? 0.06 : 0), a[0]), F.glass, O);
      if (win && level < 2 && a[3] && b[3]) quad(at(s * a[2], a[1] - 0.06, a[0]), at(s * b[2], b[1] - 0.06, b[0]), at(s * (b[2] - 0.05), b[1], b[0]), at(s * (a[2] - 0.05), a[1], a[0]), body, O);
    }
    if (level === 0 && a[3] && b[3]) for (const s of SIDES) { // עמוד אמצעי בין החלונות
      const m = lerp(a[0], b[0], 0.52), x = (y) => s * (lerp(hw * 0.97, roofW, (y - q.belt) / (q.H - 0.06 - q.belt)) + 0.006);
      quad(at(x(q.belt), q.belt, m - 0.05), at(x(q.belt), q.belt, m + 0.05), at(x(q.H - 0.06), q.H - 0.06, m + 0.03), at(x(q.H - 0.06), q.H - 0.06, m - 0.05), F.black, O);
    }
    const ta = a[2] - (a[3] ? 0.05 : 0), tb = b[2] - (b[3] ? 0.05 : 0);
    quad(at(-ta, a[1], a[0]), at(ta, a[1], a[0]), at(tb, b[1], b[0]), at(-tb, b[1], b[0]), glassTop && Math.abs(a[1] - b[1]) > 0.25 && Math.abs(b[0] - a[0]) < 1.3 ? F.glass : body, O);
  }
  for (const [s, e] of [[S[0], 0], [S[7], 1]]) {
    const d = s[0], h = hw * 0.88;
    quad(at(-h, gb, d), at(h, gb, d), at(s[2], s[1], d), at(-s[2], s[1], d), body, O);
    const dd = e ? L + 0.012 : -0.012, yl = s[1] - 0.16, c = e ? F.lampR : F.lampW;
    for (const x of SIDES) quad(at(x * (h - 0.42), yl, dd), at(x * (h - 0.02), yl, dd), at(x * (h - 0.02), yl + 0.13, dd), at(x * (h - 0.36), yl + 0.1, dd), c, O);
    if (level < 2) quad(at(-h * 0.9, gb, dd), at(h * 0.9, gb, dd), at(h * 0.9, gb + 0.16, dd), at(-h * 0.9, gb + 0.16, dd), F.black, O);
  }
  const r = q.wd / 2, n = level === 0 ? 10 : 8;
  for (const d of [q.of, q.of + q.wb]) for (const s of SIDES) {
    const fan = (R, x, a) => { const c = at(s * x, r, d), p = (k) => { const t = (k / n) * Math.PI * 2 + 0.3; return at(s * x, r + Math.sin(t) * R, d + Math.cos(t) * R); }; for (let k = 0; k < n; k++) { const u = p(k), w = p(k + 1), nx = (u[1] - c[1]) * (w[2] - c[2]) - (u[2] - c[2]) * (w[1] - c[1]); if (nx * s >= 0) P.tri(c, u, w, a); else P.tri(c, w, u, a); } };
    fan(r + (level < 2 ? 0.035 : 0), hw + 0.006, F.black); if (level < 2) fan(r * 0.62, hw + 0.014, F.hub);
    if (level === 0) for (let k = 0; k < 5; k++) { const t = (k / 5) * Math.PI * 2, w = 0.32, v = (R, u) => at(s * (hw + 0.018), r + Math.sin(u) * R, d + Math.cos(u) * R); quad(v(r * 0.18, t - 0.6), v(r * 0.56, t - w * 0.5), v(r * 0.56, t + w * 0.5), v(r * 0.18, t + 0.6), F.dark, O); }
  }
}
// r9-cars: המכוניות על המוביל הן הדגמים האמיתיים — אותה צורה של body.js (makeShape) בפחות חתכים ובהצללה רציפה, והפנסים, הגריל והפתח
// התחתון מאותן תוכניות של הדגם עצמו (lamps.js, ds.face): דגם שמשתנה — משתנה גם כאן. L0 ו-L1; ברמה הרחוקה — הצללית הפשוטה (cargoCar)
// הגוף ברמה 0: הלופט של body.js עצמו (אותם נורמלים של הרכב האמיתי) בין החרטום לזנב, והחזית והאחור — רשת על פני השטח של הדגם, בלי "מניפה"
// שמתכווצת אל קו האמצע. at(x, y, z) → במערכת של המוביל
function cargoBody0(P, S, info, at, body, k) {
  const q = info.d, L = S.L, ra = S.ra, low = { ...body, ao: 0.45 }, sf = surfOf(S), feat = info.ds.feat || [], clad = feat.includes('cladding') ? F.dark : low, roof = feat.includes('roofBlack') ? F.black : body;
  const d0 = Math.min(S.dA - ra - 0.12, Math.max(S.recTopF + 0.05, S.zfL * 0.4)), d1 = Math.max(S.dB + ra + 0.1, L - Math.max(S.recR(S.boxy ? S.Hr - 0.03 : S.topR) + 0.02, S.zrL * 0.4));
  const st = [d0, d1, S.k0, S.k1, (S.k1 + S.k2) / 2, S.k2, S.k3, ...[-1, -0.8, -0.3, 0.3, 0.8, 1].flatMap((u) => [S.dA + u * ra, S.dB + u * ra])].sort((a, b) => a - b).filter((d, i, l) => d >= d0 && d <= d1 && (!i || d - l[i - 1] > 0.012));
  const put = (x, y, z, n, a) => { const p = at(x, y, z), l = Math.hypot(n[0], n[1], n[2] / k) || 1; P.vert(p[0], p[1], p[2], n[0] / l, n[1] / l, n[2] / k / l, a); };
  loft(S, st, 2, (s, i0, i1, side, v) => {
    if (!i0) return;
    const d = (st[s] + st[s + 1]) / 2, g = d > S.k0 && (d < S.k3 || S.boxy), glassS = g && d < (S.boxy ? L - 0.22 : S.k3 - 0.05);
    const m = i0 === 11 ? (glassS ? F.glass : body) : i0 === 15 ? (glassS && d > S.k1 ? F.black : body) : i0 >= 18 ? (d > S.k0 && d < S.k1) || (!S.boxy && d > S.k2 && d < S.k3) ? F.glass : g ? roof : body : body;
    for (const c of side > 0 ? [0, 1, 2, 1, 3, 2] : [0, 2, 1, 1, 2, 3]) { const w = c * 6; put(v[w], v[w + 1], v[w + 2], [v[w + 3], v[w + 4], v[w + 5]], i0 === 4 && !(c & 1) ? low : m); }
  });
  for (const [de, f, sg] of [[st[0], sf.frontD, -1], [st[st.length - 1], sf.rearD, 1]]) {
    const pts = S.section(de).pts, back = sg > 0, top = back && S.boxy ? 15 : 11, yb = pts[4][1], ys = [yb, yb + 0.13, lerp(yb + 0.13, pts[top][1], 0.4), ...(top === 15 ? [pts[11][1]] : []), pts[top][1]], T = [0, 0.55, 0.86, 1];
    const z = (d) => d - L / 2;
    const G = ys.map((y, i) => { const w = i ? sf.sideX(de, y, [3, 18]) : pts[4][0]; return T.map((u) => { const x = w * u, d = u === 1 ? de : f(x, i ? y : y + 0.01); return [x, y, z(d == null ? de : back ? Math.max(de, d) : Math.min(de, d))]; }); });
    G.push([25, 22, 18, 15].map((r) => [pts[r][0], pts[r][1], z(de) + (S.shift ? S.shift(r, de, pts[r][0], pts[18][0]) : 0)])); // השורה העליונה — הקודקודים של הלופט עצמו
    const N = G.map((row, i) => row.map((_, j) => {
      const a = G[Math.max(0, i - 1)][j], b = G[Math.min(G.length - 1, i + 1)][j], c = j ? row[j - 1] : [-row[1][0], row[1][1], row[1][2]], e = row[Math.min(3, j + 1)], u = [e[0] - c[0], e[1] - c[1], e[2] - c[2]], v = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
      const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], o = n[2] * sg < 0 ? -1 : 1; return Math.hypot(...n) < 1e-6 ? [0, 0.7, 0.7 * sg] : n.map((x) => x * o); }));
    for (let i = 0; i + 1 < G.length; i++) for (let j = 0; j < 3; j++) {
      const m = !i ? clad : back && S.boxy && i === G.length - 3 && j < 2 ? F.glass : body;
      for (const s of SIDES) for (const [p, c] of s * sg > 0 ? [[i, j], [i, j + 1], [i + 1, j + 1], [i, j], [i + 1, j + 1], [i + 1, j]] : [[i, j], [i + 1, j + 1], [i, j + 1], [i, j], [i + 1, j], [i + 1, j + 1]]) { const e = G[p][c], n = N[p][c]; put(s * e[0], e[1], e[2], [s * n[0], n[1], n[2]], m); }
    }
  }
  const ry = Math.max(S.gc + 0.3, q.gc + (Math.min(q.tail, S.topR) - q.gc) * 0.4); // לוחית אחורית
  patch(P, (u, v) => { const x = (u - 0.5) * 0.5, d = sf.rearD(Math.abs(x) + 0.01, ry + 0.05); return at(x, ry + v * 0.11, (d == null ? L : d) - L / 2 + 0.03); }, 1, 1, 0, F.plate, [0, 0, 1]);
}
function realCar(P, type, y0, zc, color, level, k) {
  const info = mkInfo(type), q = info.d, S = makeShape(q, info.ds, info.kind), L = q.L, body = fixed(color), low = { ...body, ao: 0.45 }, near = level === 0;
  const J = [4, 11, 18, 25], ra = S.ra, z = (d) => zc + (d - L / 2) * k;
  if (near) cargoBody0(P, S, info, (x, y, zz) => [x, y + y0, zc + zz * k], body, k); else {
  const raw = [...[-1, -0.6, 0.6, 1].flatMap((u) => [S.dA + u * ra, S.dB + u * ra]), S.k0, S.k1, S.k2, S.k3, 0, S.recF(q.nose) + 0.03, L - S.recR(S.boxy ? S.Hr : S.topR) - 0.02, L];
  const st = raw.sort((a, b) => a - b).filter((d, i, l) => d >= 0 && d <= L && (!i || d - l[i - 1] > 0.1 || d === L)), n = st.length, m = J.length;
  const G = st.map((d) => {
    const p = S.section(d).pts;
    return J.map((j) => [p[j][0], p[j][1] + y0, z(d) + (S.shift ? S.shift(j, d, p[j][0], p[18][0]) : 0)]);
  });
  const N = G.map((r, i) => r.map((_, j) => {
    const a = G[Math.max(0, i - 1)][j], b = G[Math.min(n - 1, i + 1)][j], c = r[J[j] === 4 ? j : Math.max(0, j - 1)], d = r[Math.min(m - 1, j + 1)], u = [d[0] - c[0], d[1] - c[1], d[2] - c[2]], v = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const w = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...w);
    if (l < 1e-6) return i < n / 2 ? [0, 0, -1] : [0, 0, 1];
    const s = (w[0] * Math.max(0.01, r[j][0]) + w[1] * (r[j][1] - y0 - q.gc - 0.2)) < 0 ? -1 : 1; return w.map((x) => (x * s) / l);
  }));
  for (let i = 0; i + 1 < n; i++) for (let j = 0; j + 1 < m; j++) {
    const d = (st[i] + st[i + 1]) / 2, a = J[j], g = d > S.k0 && (d < S.k3 || S.boxy);
    const win = a === 11 ? g && d < (S.boxy ? L - 0.3 : S.k3 - 0.02) : a === 18 && ((d > S.k0 && d < S.k1) || (!S.boxy && d > S.k2 && d < S.k3));
    const mt = win ? F.glass : body, e = [G[i][j], G[i][j + 1], G[i + 1][j], G[i + 1][j + 1]], ne = [N[i][j], N[i][j + 1], N[i + 1][j], N[i + 1][j + 1]];
    if (Math.hypot(e[0][0] - e[1][0], e[0][1] - e[1][1]) + Math.hypot(e[2][0] - e[3][0], e[2][1] - e[3][1]) < 1e-4) continue;
    for (const s of SIDES) for (const o of s > 0 ? [0, 1, 2, 1, 3, 2] : [0, 2, 1, 1, 2, 3]) P.vert(s * e[o][0], e[o][1], e[o][2], s * ne[o][0], ne[o][1], ne[o][2], a === 4 && !(o & 1) ? low : mt);
  }
  }
  // הגלגלים: צמיג עגול בתוך קשת כהה, חישוק בהיר וחמישה מרווחים כהים בין החישורים
  const r = q.wd / 2, x0 = q.W / 2 - 0.02, nw = near ? 14 : 10, hub = /black|gun/.test(info.ds.rim || '') ? F.aluD : F.hub;
  const disc = (d, s, R, x, nn, a, t0 = 0, t1 = nn) => { const at = (h) => [s * x, y0 + r + Math.sin((h / nn) * Math.PI * 2) * R, z(d) + Math.cos((h / nn) * Math.PI * 2) * R * k], c = [s * x, y0 + r, z(d)]; for (let h = t0; h < t1; h++) if (s > 0) P.tri(c, at(h + 1), at(h), a); else P.tri(c, at(h), at(h + 1), a); };
  for (const d of [q.of, q.of + q.wb]) for (const s of SIDES) {
    if (near) disc(d, s, S.ra * (S.archN > 2.5 ? 1.3 : 1) + 0.07, x0 - 0.06, 10, F.black, 0, 5); // תוך הקשת — רק החצי העליון
    disc(d, s, r, x0 - (near ? 0.004 : 0), nw, F.rubber); if (!near) continue;
    disc(d, s, r * 0.69, x0 + 0.004, 12, hub);
    for (let h = 0; h < 5; h++) { const v = (R, u) => [s * (x0 + 0.01), y0 + r + Math.sin(u) * R, z(d) + Math.cos(u) * R * k], u = (h / 5) * Math.PI * 2 + 0.3, A = v(r * 0.2, u), Q = v(r * 0.6, u - 0.36), E = v(r * 0.6, u + 0.36); if (s > 0) P.tri(A, E, Q, F.black); else P.tri(A, Q, E, F.black); }
  }
  if (near) { // כמו ברכב עצמו: קווי הדלתות, ידיות, מראות
    const f = surfOf(S), Sd = (d, y, s) => { const p = f.S(d, y, s); return [p[0], p[1] + y0, zc + p[2] * k]; }, b0 = S.k0 + (S.k1 - S.k0) * 0.42, b1 = S.dA + q.wb * 0.52, b2 = Math.min(S.k3 - 0.1, S.dB - ra * 0.2), yl = q.gc + 0.2;
    for (const s of SIDES) {
      for (const [d, ya] of [[b0, yl], [b1, yl], [b2, Math.min(q.belt - 0.15, r + ra + 0.12)]]) patch(P, (u, v) => Sd(d + (u - 0.5) * 0.014, lerp(ya, S.ySh(d) - 0.015, v), s), 1, 2, 0.004, F.black, [s, 0, 0]);
      for (const d of [b1 - 0.17, b2 - 0.17]) patch(P, (u, v) => Sd(d + (u - 0.5) * 0.17, q.belt - 0.13 + v * 0.028, s), 1, 1, 0.01, F.black, [s, 0, 0]);
      const m = Sd(b0 + 0.12, q.belt + 0.03, s); P.box(m[0] + s * 0.07, m[1] + 0.03, m[2], 0.15, 0.1, 0.07, body);
    }
  }
  // חזית ואחור: פנסים, גריל ופתח תחתון לפי הדגם
  const sf = surfOf(S), LP = lampPlan(S, info, sf), fc = S.nu ? info.ds.face || {} : {}, Y = (f) => q.gc + (q.nose - q.gc) * f, FF = edgeOf(sf.F, -L / 2), RR = edgeOf(sf.R, L / 2), to = (f) => (x, y) => { const p = f(x, y); return [p[0], p[1] + y0, zc + p[2] * k]; }, fr = to(FF), re = to(RR);
  const lamps = (H, f, shape, a, w) => { for (const s of SIDES) {
    if (H.round) for (const [x, cy, R] of H.round.slice(0, near ? 2 : 1)) { const c = f(s * x, cy), nn = near ? 8 : 5, at = (h) => { const p = f(s * x + Math.cos((h / nn) * Math.PI * 2) * R, cy + Math.sin((h / nn) * Math.PI * 2) * R); return [p[0], p[1], Math.abs(p[2] - c[2]) > 0.08 ? c[2] : p[2]]; }, o = (p) => [p[0], p[1], p[2] + w[2] * 0.022]; for (let h = 0; h < nn; h++) if (w[2] < 0) P.tri(o(c), o(at(h + 1)), o(at(h)), a); else P.tri(o(c), o(at(h)), o(at(h + 1)), a); }
    else patch(P, (u, v) => f(s * lerp(H.x0, H.x1, u), shape(H, u, v)), near ? 3 : 1, 1, near ? 0.026 : 0.02, a, w);
  } };
  lamps(LP.head, fr, headShape, F.lampW, FW); lamps(LP.tail, re, tailShape, F.lampR, [0, 0, 1]);
  if (LP.grille.w) patch(P, (u, v) => fr((u - 0.5) * 2 * LP.grille.w * (LP.grille.pts ? lerp(LP.grille.pts[0][1], 1, v) : 1), lerp(LP.grille.y0, LP.grille.y1, v)), near ? 4 : 2, 1, 0.012, F.black, FW);
  if (near && fc.low) patch(P, (u, v) => fr((u - 0.5) * 2 * q.W * lerp(fc.low.w[0], fc.low.w[1], v), lerp(Y(fc.low.y[0]), Y(fc.low.y[1]), v)), 4, 1, 0.012, F.black, FW);
}
// הפריסה: הקומה התחתונה (מעל השלדה), העליונה (מעל הקבינה) והמכוניות — [דגם, קומה, מרכז z, צבע]. בכל מוביל ארבעה דגמים אחרים; למטה — רק
// נמוכות (עד 1.47 מ', מתחת לקורות; עד 1.56 — הגלגלים שקועים בשקעים של המסילה). המקום לאורך נגזר מהאורך של הדגם, כך שהוא נשאר נכון גם כשהדגם משתנה
const LOADS = [[['evhatch', '#e9ecee'], ['hatch', '#F5B700'], ['evsuv', '#2F7FD1'], ['minisuv', '#1F8A70']], [['polo', '#C8312B'], ['hothatch', '#e9ecee'], ['midsuv', '#2468b4'], ['crossover', '#1F8A70']]];
function carrierPlan(info) {
  const p = truckPlan(info), L = info.d.L, a = p.z0 + 0.12, b = L / 2 - 0.12, len = (t) => mkInfo(t).d.L;
  const row = (up, [f, r], z0, z1) => { const k = Math.min(up ? 1 : 0.98, (z1 - z0 - 0.08) / (len(f[0]) + len(r[0]))); return [[f[0], up, z0 + (len(f[0]) * k) / 2, f[1], k], [r[0], up, z1 - (len(r[0]) * k) / 2, r[1], k]]; };
  const C = LOADS[info.ds.frame === 2 ? 1 : 0];
  return { ...p, lo: 0.94, hi: 2.52, a, b, front: -L / 2 + 0.62, cars: [...row(0, C.slice(0, 2), a - 0.06, b - 0.03), ...row(1, C.slice(2), -L / 2 + 0.72, b - 0.02)] };
}
function carrierCars(info, P, level) {
  const q = carrierPlan(info);
  for (const [t, up, z, c, k] of q.cars) if (level < 2) realCar(P, t, up ? q.hi + 0.02 : q.lo + 0.02 - Math.max(0, Math.min(0.09, mkInfo(t).d.H - 1.47)), z, c, level, k); else cargoCar(P, t, 0, up ? q.hi + 0.02 : q.lo + 0.02, z, 0, c, level, false, k);
}
export function carrierBody(info, B, glows, tailLight, cars) {
  const q = carrierPlan(info), { z0, z1, W, r, a, b, lo, hi } = q, D = B.detail, P = B.shell, len = b - a, zm = (a + b) / 2, ax = axlesOf(info);
  q.lid = lo - 0.09;
  const F2 = info.ds.frame === 2; // המרכב השני (carrier_turbo): עמודים נטויים, קשת קדמית, קורת צד מחוררת ולוחות צד
  truckChassis(q, info, B, { guards: !F2 });
  // קומה תחתונה: שני פסי נסיעה מחוררים, קורות רוחב וקורת צד בצבע
  const deck = (y, za, zb) => {
    const l = zb - za, c = (za + zb) / 2;
    for (const sx of SIDES) {
      P.cbox(sx * (W / 2 - 0.05), y - 0.05, c, 0.1, 0.17, l, 0.018, paint, { bot: paintD });
      D.box(sx * 0.7, y - 0.012, c, 0.56, 0.03, l - 0.04, M.checker);
      for (const e of SIDES) D.box(sx * 0.7 + e * 0.27, y + 0.015, c, 0.025, 0.05, l - 0.04, TK.aluD);
      for (let k = 0, n = Math.round(l / 0.6); k < n; k++) { const zq = za + 0.2 + (k * (l - 0.4)) / (n - 1), xq = sx * 0.7, yq = y + 0.0065; D.quad([xq - 0.18, yq, zq + 0.065], [xq + 0.18, yq, zq + 0.065], [xq + 0.18, yq, zq - 0.065], [xq - 0.18, yq, zq - 0.065], M.void); } // חור — רק הפאה שרואים
    }
    for (let k = 0, n = Math.max(3, Math.round(l / 1.8)); k <= n; k++) D.box(0, y - 0.07, lerp(za + 0.08, zb - 0.08, k / n), W - 0.2, 0.08, 0.08, TK.frame);
  };
  deck(lo, a, b); deck(hi, q.front, b);
  for (const sx of SIDES) { // פסי סימון אדום־לבן על קורת הצד
    for (let k = 0; k < 10; k++) sideQuad(D, sx * (W / 2 + 0.002), lerp(a + 0.2, b - 0.4, k / 9), lerp(a + 0.2, b - 0.4, k / 9) + 0.22, lo - 0.085, lo - 0.045, k % 2 ? TK.redR : TK.whiteR);
  }
  // העמודים: שני זוגות זקופים (קדמי ואחורי), אלכסוני חיזוק, בוכנות הרמה עם מוט כרום, וקורת גשר מעל הקבינה
  const X = W / 2 - 0.06, zf = a + 0.06, zr = b - 0.62, zc = lerp(zf, zr, 0.5);
  if (F2) frame2(q, info, B, 0);
  for (const sx of SIDES) {
    if (!F2) {
    const post = (z, w = 0.13) => P.cbox(sx * X, (lo + hi) / 2 - 0.04, z, 0.1, hi - lo - 0.02, w, 0.02, paint, { bot: paintD });
    post(zf, 0.16); post(zr, 0.16);
    const arm = (za, ya, zb, yb, w = 0.06) => P.sweep([[sx * X, ya, za], [sx * X, yb, zb]], [[0.04, w, 4], [0.04, w, 4]], paint, { seg: 6, ref: [1, 0, 0] });
    arm(zf + 0.1, lo + 0.05, zf + 1.15, hi - 0.14); arm(zr - 0.1, lo + 0.05, zr - 1.15, hi - 0.14);
    // בוכנה: צילינדר כהה ומוט מבריק, מהשלדה אל הקומה העליונה
    for (const [z, k] of [[zc - 0.18, -1], [zc + 0.18, 1]]) {
      const p0 = [sx * (X + 0.005), lo + 0.02, z], p2 = [sx * (X + 0.005), hi - 0.12, z + k * 0.95], p1 = p0.map((v, i) => lerp(v, p2[i], 0.52));
      D.sweep([p0, p1], [0.052, 0.052], M.hydro, { seg: 9, cap0: 'flat', cap1: 'flat' }); D.sweep([p1, p2], [0.028, 0.028], M.chrome, { seg: 8 });
      D.box(p2[0], p2[1], p2[2], 0.09, 0.12, 0.12, TK.frame);
    }
    // תומך הקומה העליונה מעל הקבינה
    P.sweep([[sx * X, hi - 0.55, zf - 0.02], [sx * X, hi - 0.1, q.front + 0.9]], [[0.035, 0.05, 4], [0.035, 0.05, 4]], paint, { seg: 6 });
    }
    // מעקה בטיחות דק לאורך הקומה העליונה
    for (let k = 0; k <= 4; k++) D.box(sx * (W / 2 - 0.03), hi + 0.23, lerp(q.front + 0.1, b - 0.1, k / 4), 0.022, 0.42, 0.022, TK.alu);
    for (const y of [0.24, 0.43]) D.box(sx * (W / 2 - 0.03), hi + y, (q.front + b) / 2, 0.016, 0.016, b - q.front - 0.2, TK.alu);
    // רצועות קשירה צהובות ליד הגלגלים של הקומה התחתונה
    D.box(sx * (W / 2 - 0.17), 0.62, zc, 0.3, 0.36, 0.9, TK.frame); // ארגז שרשראות
    // רמפות מקופלות זקופות בקצה
    D.box(sx * 0.7, lo + 0.52, b + 0.06, 0.5, 1.06, 0.05, TK.slatD, 0, 0.07);
    for (let k = 0; k < 7; k++) D.box(sx * 0.7, lo + 0.08 + k * 0.145, b + 0.115 - k * 0.0102 + 0.0, 0.46, 0.05, 0.02, TK.slat, 0, 0.07);
    D.sweep([[sx * 1.0, lo + 0.05, b + 0.07], [sx * 1.0, lo + 0.75, b - 0.02]], [0.03, 0.03], M.chrome, { seg: 7 });
    D.box(sx * 0.7, lo, b + 0.05, 0.6, 0.08, 0.12, TK.frame);
  }
  // קורה אחורית עליונה ולוח בקרה
  D.box(0, hi - 0.06, b - 0.03, W - 0.12, 0.1, 0.06, TK.yellow);
  for (let k = 0; k < 10; k++) backQuad(D, b + 0.002, lerp(-W * 0.46, W * 0.46, k / 10), lerp(-W * 0.46, W * 0.46, (k + 0.5) / 10), hi - 0.1, hi - 0.02, TK.frameD);
  D.box(X - 0.02, lo - 0.28, ax[1] + r + 0.32, 0.12, 0.22, 0.3, TK.alu);
  for (let k = 0; k < 4; k++) D.cyl(X + 0.05, lo - 0.24, ax[1] + r + 0.22 + k * 0.065, 0.01, 0.01, 0.08, 'x', k % 2 ? M.red : M.black, 5);
  if (cars) carrierCars(info, P, 0);
  haulSign(B, q, F2 ? 0.13 : 0);
  tailLight(0.62);
  sideMarkers(B, glows, W / 2 + 0.002, lo - 0.01, [a + 0.12, lerp(a, b, 0.36), lerp(a, b, 0.66), b - 0.12]);
  for (const sx of SIDES) { B.lights.cbox(sx * (W / 2 - 0.1), hi - 0.05, b + 0.012, 0.1, 0.06, 0.03, 0.008, { c: lin('#b3141c'), mr: [0.02, 0.26], g: LG.tail }); glows.push({ p: [sx * (W / 2 - 0.1), hi - 0.05, b + 0.05], n: [0, 0, 1], size: 0.24, g: LG.tail, col: '#ff1a12' }); }
}
// לוח "הובלת רכב" בחזית הקומה העליונה, מעל השמשה
function haulSign(B, q, up = 0, far = 0) {
  if (far) patch(B.shell, (u, v) => [(u - 0.5) * 1.34, q.hi - 0.18 + up + v * 0.3, q.front - 0.025], 1, 1, 0, F.black, FW); else B.shell.box(0, q.hi - 0.03 + up, q.front - 0.02, 1.34, 0.3, 0.03, F.black);
  patch(B.lights, (u, v) => [(u - 0.5) * 1.28, q.hi - 0.17 + up + v * 0.28, q.front - 0.04], 1, 1, 0.001, SIGN, FW, (u, v) => decalUV('haul', 1 - u, v));
}
// המרכב של מובילית טורבו: קשת צינור אחת שעולה מאחורי הקבינה ונמשכת מעליה, שלושה עמודים נטויים לאחור בגרפיט עם בוכנה צמודה,
// קורת צד עמוקה עם חורי הקלה, ולוחות צד חלקים בין הגלגלים במקום המעקות
function frame2(q, info, B, level) {
  const { W, a, b, lo, hi, z0, r } = q, P = B.shell, D = B.detail, full = !level, X = W / 2 - 0.06, G = fixed('#2a2e33'), zr = b - 0.5, ga = z0 + 0.16, gb = axlesOf(info)[0] - r - 0.2;
  for (const sx of SIDES) {
    const bar = (pts, w, d, a2) => P.sweep(pts.map(([z, y]) => [sx * X, y, z]), pts.map(() => [w, d, 4]), a2, { seg: full ? 6 : 4, ref: [1, 0, 0] });
    // הקשת הקדמית
    bar(full ? [[a + 0.04, lo], [a + 0.04, lo + 0.75], [a - 0.02, lo + 1.12], [a - 0.24, hi - 0.24], [q.front + 0.5, hi - 0.12]] : [[a + 0.04, lo], [a, lo + 1.1], [q.front + 0.5, hi - 0.12]], 0.05, 0.075, paint);
    for (const z of level > 1 ? [zr] : [lerp(a, zr, 0.4), lerp(a, zr, 0.72), zr]) {
      bar([[z - 0.34, lo], [z, hi - 0.1]], 0.045, 0.08, G);
      if (full) { const u = (t) => [sx * (X + 0.005), lerp(lo + 0.06, hi - 0.16, t), lerp(z - 0.17, z + 0.12, t)]; D.sweep([u(0), u(0.55)], 0.04, M.hydro, { seg: 7, cap1: 'flat' }); D.sweep([u(0.55), u(1)], 0.022, M.chrome, { seg: 6 }); }
    }
    // קורת הצד העליונה: עמוקה, עם חורים
    P.box(sx * (W / 2 - 0.03), hi - 0.17, (a + b) / 2, 0.05, 0.12, b - a, paint);
    if (level < 2) for (let k = 0, n = full ? 13 : 5; k < n; k++) { const z = lerp(a + 0.35, b - 0.35, k / (n - 1)); sideQuad(P, sx * (W / 2 - (full ? 0.001 : -0.008)), z - 0.15, z + 0.15, hi - 0.2, hi - 0.135, G, 0.05); }
    // לוח צד חלק עם שפה כהה ושלט
    P.box(sx * (W / 2 - 0.05), 0.58, (ga + gb) / 2, 0.05, 0.44, gb - ga, paint); P.box(sx * (W / 2 - 0.05), 0.33, (ga + gb) / 2, 0.056, 0.07, gb - ga, F.black);
    if (level < 2) patch(B.lights, (u, v) => [sx * (W / 2 - 0.015), 0.385 + v * 0.4, (ga + gb) / 2 + (u - 0.5) * 0.8], 1, 1, 0.001, SIGN, [sx, 0, 0], (u, v) => decalUV('turbo', sx > 0 ? 1 - u : u, v));
  }
}
function carrierLod(info, B, level, cars) {
  const q = carrierPlan(info), { W, a, b, lo, hi, z0, z1 } = q, P = B.shell, zf = a + 0.06, zr = b - 0.62, near = level === 1;
  P.box(0, 0.7, (z0 + z1) / 2, W * 0.5, 0.24, z1 - z0, F.dark);
  for (const [y, za, zb] of [[lo, a, b], [hi, q.front, b]]) {
    for (const sx of SIDES) { P.box(sx * (W / 2 - 0.05), y - 0.05, (za + zb) / 2, 0.1, 0.17, zb - za, paint); if (near) P.box(sx * 0.7, y - 0.012, (za + zb) / 2, 0.56, 0.03, zb - za - 0.04, F.aluD); }
    if (!near) P.box(0, y - 0.02, (za + zb) / 2, W - 0.24, 0.05, zb - za - 0.04, F.aluD);
  }
  const F2 = info.ds.frame === 2;
  if (F2) frame2(q, info, B, level);
  for (const sx of SIDES) {
    if (!F2) {
    for (const z of [zf, zr]) P.box(sx * (W / 2 - 0.06), (lo + hi) / 2, z, 0.1, hi - lo, 0.15, paint);
    const X = W / 2 - 0.06, bar = (z, za, a2) => P.sweep([[sx * X, lo, z], [sx * X, hi - 0.1, za]], [[0.04, 0.055, 4], [0.04, 0.055, 4]], a2, { seg: 4 });
    if (near) { bar(zf + 0.1, zf + 1.15, paint); bar(zr - 0.1, zr - 1.15, paint); const c = lerp(zf, zr, 0.5); bar(c - 0.18, c - 1.13, F.alu); bar(c + 0.18, c + 1.13, F.alu); }
    }
    if (near && F2) { P.box(sx * (W / 2 - 0.03), hi + 0.43, (q.front + b) / 2, 0.025, 0.025, b - q.front - 0.2, F.alu); }
    P.box(sx * 0.7, lo + 0.52, b + 0.06, 0.5, 1.06, 0.05, F.aluD);
  }
  if (near) haulSign(B, q, F2 ? 0.13 : 0, 1);
  if (cars) carrierCars(info, P, near ? 1 : 2);
}

// ---------- רמפת הרמה (tail lift) מקופלת מאחור — משאית החלוקה ----------
// בין הפנסים, מתחת לקו הדלתות: לוח אלומיניום מחורץ, צירים, זרועות ובוכנות אל השלדה
export const LIFT = { w: 1.5, y0: 0.42, y1: 1.16 };
export function tailLift(info, B, z1) {
  const D = B.detail, { w, y0, y1 } = LIFT, z = z1 + 0.085, h = y1 - y0;
  D.cbox(0, (y0 + y1) / 2, z, w, h, 0.055, 0.014, TK.alu, { bot: TK.aluD });
  D.cbox(0, (y0 + y1) / 2 + 0.05, z + 0.045, w - 0.06, h - 0.16, 0.035, 0.01, TK.alu, { bot: TK.aluD }); // החצי המתקפל
  for (let k = 0; k < 7; k++) D.box(0, lerp(y0 + 0.17, y1 - 0.1, k / 6), z + 0.0645, w - 0.14, 0.022, 0.006, TK.slatD);
  for (let k = 0; k < 10; k++) backQuad(D, z + 0.029, lerp(-w * 0.48, w * 0.48, k / 10), lerp(-w * 0.48, w * 0.48, (k + 1) / 10), y0 + 0.02, y0 + 0.075, k % 2 ? TK.redR : TK.whiteR);
  for (const sx of SIDES) {
    D.cbox(sx * w * 0.36, y0 + 0.03, z - 0.05, 0.1, 0.12, 0.12, 0.02, TK.frame);
    D.sweep([[sx * w * 0.36, y0 + 0.05, z - 0.03], [sx * w * 0.36, info.d.gc + 0.42, z1 - 0.75]], [[0.035, 0.06, 4], [0.035, 0.06, 4]], TK.frame, { seg: 8 });
    D.sweep([[sx * w * 0.24, y0 + 0.1, z - 0.04], [sx * w * 0.24, info.d.gc + 0.36, z1 - 0.55]], [0.024, 0.024], M.chrome, { seg: 7 });
    D.cbox(sx * w * 0.42, (y0 + y1) / 2 + 0.1, z + 0.07, 0.05, 0.12, 0.03, 0.008, M.yellow); // סגרים
  }
}

// הרמות הרחוקות
export function heavyLod(info, B, level) {
  const feat = new Set(info.ds.feat || []);
  if (feat.has('tractor')) tractorLod(info, B.shell, level === 1);
  else if (feat.has('tanker')) tankerLod(info, B, level);
  else if (feat.has('carrier')) carrierLod(info, B, level, feat.has('cars'));
}
export const isHeavy = (info) => { const f = info.ds && info.ds.feat; return !!f && (f.includes('tractor') || f.includes('tanker') || f.includes('carrier')); };
export { UP, DN };
