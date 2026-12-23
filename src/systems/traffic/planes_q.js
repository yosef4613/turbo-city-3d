// המטוסים של turbo-city — הסוגים (מידות) ובניית הרשת (סבב 4: הצורה נבנתה מחדש; המידות, השערים, הדלתות והגלגלים — כמו שהיו).
// המקור של המידות: המשחק הקודם (quarry/vehicles/planes.js — שם גם שאר הסוגים וההסברים). כאן רק חמשת הסוגים שבשימוש.
//
// buildPlane(id, { lod, map, breaks, winGeo }) → { position, normal, color (ליניארי), uv, det, index, tris, tyres, legs, props, anchors, info }
//   מערכת three: גלגל האף ב-(0,0,0), האף ל-‎-Z, ימין ל-‎+X, ‏y=0 בקרקע.
//   map — מי צובע: { fus(u, v), fin(left, s, h), sw(k), none() } → [uvx, uvy, r, g, b] (צבע שמוכפל בצבע הקודקוד).
//     u: אף→זנב 0..1 ; ‏v: היקף — 0 שדרה, 0.25 שמאל, 0.5 בטן, 0.75 ימין ; ‏sw: ‏0 מנוע, 1 זנב, 2 בסיס, 3 בטן.
//   det (vec4: x, y, סוג, פרמטר) — פרטים שהשיידר של הצי מצייר חדים בכל מרחק, בלי משולשים ובלי טקסטורה (fleet.js):
//     1 חלונות נוסעים: x ביחידות חלון, y במטרים, הפסיעה ‏· 2 דלת: x,y במטרים, הפרמטר — חצי רוחב וחצי גובה (doorParam)
//     3 זכוכית תא הטייס ‏· 4 כנף: x שבר המוטה, y שבר המיתר, המיתר במטרים (שלילי — מלמטה) ‏· 5 סנפיר: y שבר הגובה (אור לוגו)
//     6 מאוורר: x,y בעיגול היחידה ‏· 7 מתכת מבריקה
//   knots — ערכי v שחייבים קודקוד (קפלי הפריסה של האטלס — livery_q.js) ;
//   breaks — זוויות (v) שבהן הצבע מתחלף בחדות (למטוס בלי אטלס) ; winGeo — חלונות כמשטחים כהים (לחומר בלי השיידר של הצי).
// ההצללה האפויה (AO) — בצבע הקודקודים: מתחת לכנף, שורש הכנף והזנב, מעל המנועים, הבטן.
import * as THREE from 'three';

const TAU = Math.PI * 2, D2R = Math.PI / 180;
const lerp = (a, b, t) => a + (b - a) * t, cl = (v, a, b) => Math.max(a, Math.min(b, v));
const sm = (x) => { x = cl(x, 0, 1); return x * x * (3 - 2 * x); };
const nrm = (v) => { const n = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / n, v[1] / n, v[2] / n]; };
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const crs = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const lin = (c) => (c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
const hex = (h) => [lin((h >> 16 & 255) / 255), lin((h >> 8 & 255) / 255), lin((h & 255) / 255)];

// L אורך, WS מוטה, fw/fh רוחב/גובה הפיוזלאז׳, wc/tc מיתר הכנף בשורש/בקצה, sw משיכת הקצה, zb תחתית הפיוזלאז׳, H גובה הזנב, wz שורש הכנף,
// dih דיהדרל, wt עובי הכנף [שורש, קצה], kink שבירת שפת הזרימה, eng/prop מיקום המנוע (שבר חצי המוטה), ed קוטר המעטפת, hs מוטת המייצב; fit — תיקון האורך/המוטה
const TYPES = {
  'AC-MW-01': { he: 'רחב-פיוזלז׳ דו-מנועי', mk: 'TD-789', fit: [1, 1], L: 62.81, WS: 60.12, fw: 5.77, fh: 5.97, wc: 9.6, tc: 1.9, sw: 14.5, nl: .085, tl: .22, zb: 1.95, H: 17.02, wz: 2.6, dih: 6, wt: [1.35, .28], kink: .34,
    winglet: 0, eng: [.32], ed: 3.3, elen: 1.3, hs: .33, gear: { main: [[4.9, 2]], tire: [.68, .45] }, doors: [.109, .40, .64, .86], win: [.13, .88, 48, [[.37, .42], [.62, .66]]], liv: 'sunbeak',
    src: 'Boeing 787-9 במקום התלת-מנועי (הבעלים 16:46, סעיף 3 — ברירת מחדל שממתינה לאישור; אותו תפקיד, בלי מטוס נוסף): אורך 62.81 מ׳, מוטה 60.12, גובה 17.02, פיוזלז׳ 5.77 × 5.97; כנף משוכה 32° עם קצה כנף נטוי (בלי כנפון), שני מנועים גדולים מתחת לכנף, זנב רגיל, 4 דלתות לצד, חלונות גדולים. לא בטוח: מוטת המייצב (≈19.8), קוטר המעטפת של המנוע (3.3)' },
  'AC-NB-01': { he: 'צר-פיוזלז׳', mk: 'TN-320', fit: [0.9911, 0.9666], L: 37.57, WS: 35.8, fw: 4, wc: 6.4, tc: 1.5, sw: 9, nl: .1, tl: .22, zb: 1.65, H: 11.76, wz: 2.1, dih: 6, wt: [.95, .22], kink: .34,
    winglet: 2.2, eng: [.34], ed: 2.2, elen: 1.15, hs: .36, gear: { main: [[3.8, 1]], tire: [.58, .38] }, doors: [.116, .88], win: [.17, .84, 28, [[.4, .46]]], liv: 'aurelia',
    src: 'Airbus A320ceo עם sharklets: אורך 37.57 מ׳, מוטה 35.80 מ׳, גובה 11.76 מ׳' },
  'AC-TP-01': { he: 'טורבו-פרופ אזורי', mk: 'TP-72', fit: [0.9854, 1], L: 27.17, WS: 27.05, fw: 2.8, wc: 2.6, tc: 1.7, sw: .5, nl: .12, tl: .26, zb: .95, H: 7.65, high: true, dih: 1.2, wt: [.5, .25], kink: 0,
    winglet: 0, prop: [.27], ttail: true, hs: .3, gear: { main: [[2.05, 1]], tire: [.45, .3], sponson: true }, doors: [.123, .86], win: [.22, .8, 18, []], liv: 'skyline',
    src: 'ATR 72-600: אורך 27.17 מ׳, מוטה 27.05 מ׳, גובה 7.65 מ׳; כנף עליונה, זנב T ומדחפים' },
  'AC-RJ-01': { he: 'סילון אזורי', mk: 'TR-75', fit: [0.9848, 0.9706], L: 31.68, WS: 26.0, fw: 3.01, fh: 3.35, wc: 4.7, tc: 1.25, sw: 5.6, nl: .1, tl: .24, zb: 1.15, H: 9.86, wz: 1.55, dih: 5, wt: [.6, .16], kink: .32,
    winglet: 1.3, eng: [.34], ed: 1.5, elen: 1.05, hs: .38, gear: { main: [[2.6, 1]], tire: [.5, .3] }, doors: [.109, .87], win: [.2, .83, 21, [[.43, .47]]], liv: 'aurelia',
    src: 'Embraer E175 (הבעלים 16:46, סעיף 2 — דגם אחד, כל הצורה ממנו): אורך 31.68 מ׳, מוטה 26.00 (כנף STD), גובה 9.86, פיוזלז׳ 3.01 × 3.35 (בועה כפולה); כנף נמוכה משוכה 23.5° עם כנפונים, שני CF34-8E מתחת לכנף, זנב רגיל עם מייצב על הפיוזלז׳, 21 חלונות. לא בטוח: מפשק הגלגלים (5.2), מוטת המייצב (≈9.9)' },
  'AC-CG-01': { he: 'מטוס מטען', mk: 'TF-76F', fit: [0.9876, 1], L: 54.94, WS: 47.57, fw: 5.03, wc: 8.6, tc: 2.0, sw: 12, nl: .09, tl: .22, zb: 1.6, H: 15.85, wz: 2.4, dih: 6, wt: [1.15, .28], kink: .34,
    winglet: 0, eng: [.34], ed: 2.9, elen: 1.25, hs: .39, cargo: true, gear: { main: [[4.65, 2]], tire: [.62, .42] }, doors: [.12], liv: 'aurelia', src: 'Boeing 767-300F: אורך 54.94 מ׳, מוטה 47.57 מ׳, גובה 15.85 מ׳; כנף נמוכה משוכה 31.5°, שני מנועים מתחת לכנף, זנב רגיל, בלי חלונות נוסעים (הבעלים 18:21: לא כנף עליונה וזנב T)' }
};
/** המטוסים לתפאורה */
export const PLANE_PICK = [
  { id: 'AC-NB-01', liv: 'aurelia', he: 'צר־פיוזלז׳', role: 'ממריא ונוחת במסלול הקבוע; חונה בטרמינל' },
  { id: 'AC-MW-01', liv: 'sunbeak', he: 'רחב־פיוזלז׳', role: 'חונה בטרמינל; נחיתה פעם בכמה דקות' },
  { id: 'AC-TP-01', liv: 'skyline', he: 'טורבו־פרופ אזורי', role: 'טיסה נמוכה מעל המפרץ אל האי (מדחפים מסתובבים)' },
];

// ---------------------------------------------------------------- הצורה ----------------------------------------------------------------
// החרטום: a מטרים מהקצה → השדרה, הסנטר וחצי הרוחב (מטרים מציר הפיוזלאז׳), ותא הטייס: גובה הסף והקצה העליון (zs, zh), והשמשות —
// קטעים לאורך קו החתך האופקי מהאמצע אחורה (b בסף, t למעלה). N2 — צר (רדיוס 2, שמשה תלולה מעט); W3 — רחב (רדיוס 2.985, קו רציף).
const N2 = { R: 2, W: 2, x: [0, .1, .3, .7, 1.2, 1.6, 2.1, 2.7, 3.3, 4.2, 5.4, 7.2],
  top: [-.45, .0, .28, .57, .82, .98, 1.26, 1.59, 1.79, 1.93, 1.985, 2], bot: [-.45, -.9, -1.13, -1.36, -1.53, -1.63, -1.71, -1.81, -1.88, -1.95, -1.99, -2],
  hw: [0, .56, .91, 1.23, 1.48, 1.61, 1.7, 1.82, 1.9, 1.96, 1.99, 2],
  cab: { zs: 1.0, zh: 1.57, b: [[.04, 1.1], [1.17, 1.9], [1.97, 2.42]], t: [[.04, .86], [.93, 1.5], [1.57, 1.86]] } };
const W3 = { R: 2.985, W: 2.885, x: [0, .15, .5, 1, 1.7, 2.4, 3.2, 4, 4.9, 6.2, 7.8, 9.2],
  top: [-.6, .07, .52, .92, 1.34, 1.75, 2.18, 2.49, 2.71, 2.88, 2.965, 2.985], bot: [-.6, -1.22, -1.56, -1.87, -2.16, -2.38, -2.57, -2.71, -2.82, -2.92, -2.975, -2.985],
  hw: [0, .7, 1.16, 1.54, 1.9, 2.15, 2.34, 2.53, 2.67, 2.8, 2.87, 2.885],
  cab: { zs: 1.42, zh: 2.2, b: [[.04, 1.62], [1.71, 3.05]], t: [[.04, 1.28], [1.37, 2.35]] } };
const NOSE = { 'AC-NB-01': [N2, 1], 'AC-RJ-01': [N2, .84], 'AC-TP-01': [N2, .86], 'AC-MW-01': [W3, 1], 'AC-CG-01': [N2, 1.27] };

// עקומה חלקה דרך טבלה (Hermite עם נגזרות לפי המרווחים האמיתיים — בלי "גלים"); הפרמטר √a: קצה החרטום יוצא עגול
function curve(X, Y) {
  const T = X.map(Math.sqrt), n = T.length, M = new Array(n);
  for (let i = 0; i < n; i++) {
    if (i === 0) M[i] = (Y[1] - Y[0]) / (T[1] - T[0]);
    else if (i === n - 1) M[i] = 0;
    else { const h0 = T[i] - T[i - 1], h1 = T[i + 1] - T[i]; M[i] = (((Y[i] - Y[i - 1]) / h0) * h1 + ((Y[i + 1] - Y[i]) / h1) * h0) / (h0 + h1); }
  }
  return (a) => {
    const t = Math.sqrt(Math.max(0, a)); if (t >= T[n - 1]) return Y[n - 1];
    let i = 0; while (t > T[i + 1]) i++;
    const h = T[i + 1] - T[i], u = (t - T[i]) / h, u2 = u * u, u3 = u2 * u;
    return (2 * u3 - 3 * u2 + 1) * Y[i] + (u3 - 2 * u2 + u) * h * M[i] + (3 * u2 - 2 * u3) * Y[i + 1] + (u3 - u2) * h * M[i + 1];
  };
}

/** חתך הפיוזלאז׳ במרחק a מהחרטום: {zm מרכז, rv חצי גובה, rs חצי רוחב} */
function fusShape(t) {
  const L = t.L, R = t.fw / 2, Rz = (t.fh || t.fw) / 2, zc = t.zb + Rz, [N, ka] = NOSE[t.id], kz = Rz / N.R, kx = R / N.W;
  const top = curve(N.x, N.top), bot = curve(N.x, N.bot), hw = curve(N.x, N.hw), xN = N.x[N.x.length - 1] * ka;
  const tlv = t.tl * L * 1.3, aT = L - tlv, ze = zc + .42 * Rz, re = .13 * R;
  const f = (a) => {
    let tp, bt, rs;
    if (a < xN) { tp = zc + kz * top(a / ka); bt = zc + kz * bot(a / ka); rs = kx * hw(a / ka); }
    else if (a <= aT) { tp = zc + Rz; bt = zc - Rz; rs = R; }
    else {   // החרוט האחורי: הבטן עולה ברצף (בלי קפל בתחילתו), השדרה יורדת מעט, והקצה מתעגל
      const s = Math.min(1, (a - aT) / tlv), up = lerp(s * s * (3 - 2 * s), Math.pow(s, 1.45), .55);
      const e = s > .955 ? Math.sqrt(Math.max(0, 1 - ((s - .955) / .045) ** 2)) * .55 + .45 : 1;
      tp = zc + Rz + (ze + re - zc - Rz) * Math.pow(s, 1.9); bt = zc - Rz + (ze - re - zc + Rz) * up; rs = lerp(R, re, Math.pow(s, 1.55));
      const m = (tp + bt) / 2, h = (tp - bt) / 2 * e; tp = m + h; bt = m - h; rs *= e;
    }
    return { zm: (tp + bt) / 2, rv: (tp - bt) / 2, rs };
  };
  return Object.assign(f, { R, Rz, zc, xN, aT, L, cab: N.cab, ck: [kx, ka, kz] });
}

/** פרמטר דלת: חצי רוחב (בצעדים של 5 ס"מ) וחצי גובה, ארוזים במספר אחד */
const doorParam = (hw, hh) => Math.round(hw / .05) + hh / 2;

// חתך הכנף: שברי המיתר ועובי מנורמל (שפת התקפה עגולה, שפת זרימה דקה)
const thick = (c) => 10 * (.2969 * Math.sqrt(c) - .126 * c - .3516 * c * c + .2843 * c ** 3 - .1036 * c ** 4);
const CH = [[0, .012, .05, .13, .28, .47, .72, 1], [0, .035, .16, .45, 1]];

export function buildPlane(id, opt) {
  const t0 = TYPES[id]; if (!t0) throw new Error('planes: אין סוג ' + id);
  const lod = !!(opt && opt.lod), map = opt.map, winGeo = !!opt.winGeo, breaks = opt.breaks || [], knots = opt.knots || [];
  const t = Object.assign({}, t0, { id, L: t0.L * t0.fit[0], WS: t0.WS * t0.fit[1] });
  const L = t.L, R = t.fw / 2, HS = t.WS / 2, yN = .17 * L, F = fusShape(t), Rz = F.Rz;
  const pos = [], nor = [], col = [], uv = [], det = [], idx = [];
  const NODET = [0, 0, 0, 0];

  // ---- רשת מלבנית: P(i,j) → { p, n, c?, m (מיפוי), d? } ; הכיוון נקבע לפי הנורמלים; משולשים מנוונים נזרקים ----
  function grid(rows, cols, at) {
    const b = pos.length / 3;
    for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) {
      const v = at(i, j), m = v.m, c = v.c || [1, 1, 1], d = v.d || NODET;
      pos.push(v.p[0], v.p[1], v.p[2]); nor.push(v.n[0], v.n[1], v.n[2]);
      uv.push(m[0], m[1]); col.push(c[0] * m[2], c[1] * m[3], c[2] * m[4]); det.push(d[0], d[1], d[2], d[3]);
    }
    const q = (k) => [pos[k * 3], pos[k * 3 + 1], pos[k * 3 + 2]], qn = (k) => [nor[k * 3], nor[k * 3 + 1], nor[k * 3 + 2]];
    const T = [];
    let s = 0;
    for (let i = 0; i + 1 < rows; i++) for (let j = 0; j + 1 < cols; j++) {
      const A = b + i * cols + j, B = A + 1, C = A + cols, D = C + 1;
      for (const tr of [[A, B, D], [A, D, C]]) {
        const g = crs(sub(q(tr[1]), q(tr[0])), sub(q(tr[2]), q(tr[0])));
        if (Math.hypot(...g) < 2e-6) continue;
        const nn = qn(tr[0]), n2 = qn(tr[1]), n3 = qn(tr[2]);
        s += dot(g, [nn[0] + n2[0] + n3[0], nn[1] + n2[1] + n3[1], nn[2] + n2[2] + n3[2]]);
        T.push(tr);
      }
    }
    for (const tr of T) { if (s >= 0) idx.push(tr[0], tr[1], tr[2]); else idx.push(tr[0], tr[2], tr[1]); }
  }

  // ---- משטח הפיוזלאז׳: phi = 2π·v (0 שדרה, π/2 שמאל, π בטן) ----
  const S = (a, ph) => { const r = F(a); return [-r.rs * Math.sin(ph), r.zm + r.rv * Math.cos(ph), a - yN]; };
  const N = (a, ph) => {
    if (a < 1e-4) return [0, 0, -1];
    const r = F(a), h = Math.min(.03, a * .5), dp = [-r.rs * Math.cos(ph), -r.rv * Math.sin(ph), 0];
    let n = nrm(crs(dp, sub(S(Math.min(L, a + h), ph), S(a - h, ph))));
    if (n[0] * -Math.sin(ph) * r.rv + n[1] * Math.cos(ph) * r.rs < 0) n = [-n[0], -n[1], -n[2]];
    return n;
  };
  const fusV = (ph) => { let v = ph / TAU; if (v < 0) v += 1; return v; };
  const off = (a, ph, o) => { const p = S(a, ph), n = N(a, ph); return { p: [p[0] + n[0] * o, p[1] + n[1] * o, p[2] + n[2] * o], n }; };

  // ---- הכנף: קווי המתאר (במרחק x מהציר) ----
  const cz = .33 * L;   // מרכז המטוס (z)
  const zR = cz - .06 * L, yr = .41 * t.fw, hs1 = HS - yr;
  const wLE = (x) => zR + t.sw * cl((x - yr) / hs1, 0, 1.2), wTE = (x) => { const f = (x - yr) / hs1; return f <= t.kink ? zR + t.wc : lerp(zR + t.wc, zR + t.sw + t.tc, (f - t.kink) / (1 - t.kink)); };
  const wY = (x) => (t.high ? t.zb + t.fw + .25 : t.wz) + Math.max(0, x - R) * Math.tan(t.dih * D2R);
  const wT = (x) => lerp(t.wt[0], t.wt[1], cl((x - R) / (HS - R), 0, 1));
  const engX = (t.eng || t.prop || []).map((f) => f * HS);

  // ---- הפיוזלאז׳ ----
  const st = [];
  { const n = lod ? 7 : 12; for (let i = 0; i < n; i++) st.push(F.xN * (i / n) ** 2);
    const nm = Math.max(3, Math.round((F.aT - F.xN) / (lod ? 7 : 2.6))); for (let i = 0; i < nm; i++) st.push(lerp(F.xN, F.aT, i / nm));
    const nt = lod ? 6 : 11; for (let i = 0; i < nt; i++) st.push(lerp(F.aT, L * .985, i / nt)); st.push(L * .985, L * .995, L); }
  const seg = lod ? 20 : t.fw > 5 ? 40 : 34;
  let phis = []; for (let j = 0; j <= seg; j++) phis.push(j / seg);
  for (const b of breaks) { phis = phis.filter((v) => Math.abs(v - b) > .008); phis.push(b - .0012, b + .0012); }
  for (const b of knots) { phis = phis.filter((v) => Math.abs(v - b) > .009); phis.push(b); }   // קפלי הפריסה של האטלס — על קודקודים
  phis.sort((a, b) => a - b);
  const fusVert = (a, v, o, d, c) => { const q = off(a, v * TAU, o); q.m = map.fus(a / L, v); q.d = d; q.c = c; return q; };
  grid(st.length, phis.length, (i, j) => fusVert(st[i], phis[j], 0));
  // הפתח של ה-APU בקצה הזנב
  { const r = F(L); grid(2, 9, (i, j) => { const p = S(L, j / 8 * TAU); return { p: i ? p : [0, r.zm, L - yN], n: [0, 0, 1], m: map.none(), c: hex(0x23282d) }; }); }
  // רצועה על הפיוזלאז׳: v0..v1, ‏a0..a1; דגימה בתחנות של הגוף (כדי שלא תשקע בו)
  const stations = (a0, a1, step) => { const o = [a0]; for (const a of st) if (a > a0 + .05 && a < a1 - .05) o.push(a); o.push(a1);
    const r = []; for (let i = 0; i + 1 < o.length; i++) { const n = a0 < F.xN || a1 > F.aT ? Math.max(1, Math.ceil((o[i + 1] - o[i]) / step)) : 1; for (let k = 0; k < n; k++) r.push(lerp(o[i], o[i + 1], k / n)); } r.push(a1); return r; };
  function strip(a0, a1, v0, v1, nv, o, dfn, cfn, step = 1.4) {
    const A = stations(a0, a1, step);
    grid(A.length, nv + 1, (i, j) => { const v = lerp(v0, v1, j / nv); return fusVert(A[i], v, o, dfn ? dfn(A[i], v) : null, cfn ? cfn(A[i], v) : null); });
  }
  // ---- חלונות הנוסעים ----
  if (t.win) {
    const [w0, w1, , skip] = t.win, big = t.fw > 5, pitch = big ? .8 : t.fw > 3.5 ? .72 : .78, vc = .25 - Math.asin(.36) / TAU, hv = .36 / Rz / TAU;
    const cuts = []; let p = w0; for (const [q0, q1] of skip) { cuts.push([p, q0]); p = q1; } cuts.push([p, w1]);
    for (const [q0, q1] of cuts) {
      const n = Math.max(1, Math.round((q1 - q0) * L / pitch)), a0 = q0 * L, a1 = a0 + n * pitch;
      for (const sd of [0, 1]) {
        const V = (v) => (sd ? 1 - v : v), id0 = Math.round(a0) * 7 + sd * 131;
        if (winGeo) { for (let k = 0; k < n; k++) { const a = a0 + (k + .5) * pitch; strip(a - .14, a + .14, V(vc - hv * .5), V(vc + hv * .5), 1, .02, null, () => hex(0x18222c), 9); } continue; }
        strip(a0, a1, V(vc - hv), V(vc + hv), 2, .014, (a, v) => [id0 + (a - a0) / pitch, ((sd ? 1 - v : v) - vc) / hv * -.36, 1, pitch]);
      }
    }
  }
  // ---- הדלתות (סף L1 = כמו layout.doorLocal) ----
  if (!lod && !winGeo) {
    const door = (ac, side, y0, y1, hw) => {   // side: ‏1 שמאל, ‎-1 ימין
      const r = F(ac), vAt = (y) => { const v = Math.acos(cl((y - r.zm) / r.rv, -1, 1)) / TAU; return side > 0 ? v : 1 - v; }, hh = (y1 - y0) / 2, yc = (y0 + y1) / 2, m = .07, nv = 5;
      const A = stations(ac - hw - m, ac + hw + m, .6);
      const ys = []; for (let j = 0; j <= nv; j++) ys.push(lerp(y0 - m, y1 + m, j / nv));
      for (const b of knots) { const y = r.zm + r.rv * Math.cos(b * TAU); let e = 1; for (let j = 1; j < nv; j++) if (Math.abs(ys[j] - y) < Math.abs(ys[e] - y)) e = j; if (y > ys[0] + .05 && y < ys[nv] - .05) ys[e] = y; }
      grid(A.length, nv + 1, (i, j) => fusVert(A[i], vAt(ys[j]), .011, [A[i] - ac, ys[j] - yc, 2, doorParam(hw, hh)]));
    };
    const sill = t.zb + .42 * Rz * 2, top = Math.min(sill + 1.86, F.zc + .9 * Rz), n = t.doors.length;
    t.doors.forEach((u) => { for (const s of [1, -1]) door(u * L, s, sill, top, t.fw > 3.5 ? .45 : .38); });
    if (t.win) for (const [q0, q1] of t.win[3]) if (n < 4) for (const s of [1, -1]) for (const k of q1 - q0 > .05 ? [-.55, .55] : [0]) door((q0 + q1) / 2 * L + k, s, sill + .5, sill + 1.42, .25);
    // דלתות המטען: בבטן מימין; במטוס המטען — הדלת הראשית הגדולה משמאל
    if (!t.high) for (const u of [.26, .72]) door(u * L, -1, t.zb + .16 * Rz, t.zb + .16 * Rz + Math.min(1.5, .55 * Rz), Math.min(1.25, .45 * Rz));
    if (t.cargo) door(.25 * L, 1, sill, F.zc + .9 * Rz, 1.7);
  }
  // ---- תא הטייס: מסגרת כהה ושמשות על המשטח עצמו; חתך אופקי בגובה z, לפי אורך הקשת מהאמצע ----
  {
    const C = F.cab, [kx, ka, kz] = F.ck, zs = F.zc + C.zs * kz, zh = F.zc + C.zh * kz, crown = (a) => { const r = F(a); return r.zm + r.rv; };
    const sect = new Map();
    const section = (z) => { let q = sect.get(z); if (q) return q;
      let lo = .02, hi = F.xN; for (let k = 0; k < 40; k++) { const m = (lo + hi) / 2; if (crown(m) < z) lo = m; else hi = m; }
      q = [{ a: hi, x: 0, w: 0 }]; let px = 0, pa = hi;
      for (let k = 1; k <= 90; k++) { const a = hi + (k / 90) ** 2 * 4.6 * ka, r = F(a), x = r.rs * Math.sqrt(Math.max(0, 1 - ((z - r.zm) / r.rv) ** 2)); q.push({ a, x, w: q[k - 1].w + Math.hypot(x - px, a - pa) }); px = x; pa = a; }
      sect.set(z, q); return q; };
    const pt = (z, w, sd, o) => { const q = section(z); let i = 0; while (i + 2 < q.length && q[i + 1].w < w) i++; const e = q[i], g = q[i + 1], f = cl((w - e.w) / (g.w - e.w || 1), 0, 1), a = lerp(e.a, g.a, f), r = F(a);
      const c = cl((z - r.zm) / r.rv, -1, 1), ph = Math.acos(c); return off(a, w <= 0 ? 0 : sd > 0 ? ph : -ph, o); };
    const kw = (kx + ka) / 2, pad = .075 * Math.min(1.15, kz), nz = lod ? 2 : 3;
    const pane = (b, tt, z0, z1, o, nw, c, d, sd) => grid(nz + 1, nw + 1, (i, j) => { const f = i / nz, z = lerp(z0, z1, f), q = pt(z, lerp(lerp(b[0], tt[0], f), lerp(b[1], tt[1], f), j / nw), sd, o); q.m = map.none(); q.c = c; q.d = d; return q; });
    const nP = C.b.length, black = hex(0x1b2127), gl = hex(0x0e151c);
    for (const sd of [1, -1]) {
      const bE = C.b[nP - 1][1] * kw + pad * 1.5, tE = C.t[nP - 1][1] * kw + pad * 1.5;
      pane([0, bE], [0, tE], zs - pad, zh + pad, lod ? .02 : .011, lod ? 5 : 12, black, null, sd);
      for (let k = 0; k < nP; k++) pane(C.b[k].map((v) => v * kw), C.t[k].map((v) => v * kw), zs, zh, lod ? .045 : .02, lod ? 2 : k ? 4 : 6, gl, [0, 0, 3, 0], sd);
    }
  }

  // ---- חיבור הכנף לגוף: הפיוזלאז׳ "מתנפח" ברכות סביב שורש הכנף (אותה עטיפה) ----
  function bulge(a0, a1, v0, v1, na, nv, h) {
    grid(na + 1, nv + 1, (i, j) => {
      const e0 = i / na, s = e0 - .11 * Math.sin(e0 * TAU), a = lerp(a0, a1, s), v = lerp(v0, v1, j / nv), H = (ss, vv) => -.025 + h(cl(ss, 0, 1), vv);
      const q = off(a, v * TAU, H(s, v)), e = .01;   // הנורמל — נומרי, כולל ההתנפחות
      const da = sub(off(cl(a + .05, 0, L), v * TAU, H(s + .05 / (a1 - a0), v)).p, off(a - .05, v * TAU, H(s - .05 / (a1 - a0), v)).p), dv = sub(off(a, (v + e) * TAU, H(s, v + e)).p, off(a, (v - e) * TAU, H(s, v - e)).p);
      let n = nrm(crs(da, dv)); if (dot(n, q.n) < 0) n = [-n[0], -n[1], -n[2]];
      const w = sm(H(s, v) / .14); n = nrm([0, 1, 2].map((k) => lerp(q.n[k], n[k], w)));   // בשוליים — הנורמל של הגוף: החיבור לא נראה
      return { p: q.p, n, m: map.fus(a / L, v) };
    });
  }
  const aW0 = wLE(R) + yN, aW1 = wTE(R) + yN, rise = (s, p, q) => sm(s / p) * sm((1 - s) / q);
  if (!t.high) {
    const vW = .25 + .02, amp = .15 * R;
    bulge(aW0 - 1.15 * R, aW1 + 1.35 * R, vW - .045, 1 - vW + .045, lod ? 7 : 18, lod ? 10 : 22, (s, v) => {
      const d = Math.abs(v - .5), side = sm((.5 - vW + .045 - d) / .05), corner = Math.exp(-(((d - .15) / .07) ** 2));
      return rise(s, .3, .42) * side * (amp * (.34 + .9 * corner) + .025); });
  } else {
    for (const o of [0, .83]) bulge(aW0 - .8 * R, aW1 + 1.2 * R, o, o + .17, lod ? 5 : 12, lod ? 3 : 6, (s, v) => rise(s, .3, .4) * sm((.17 - Math.min(Math.abs(v), Math.abs(1 - v))) / .09) * (.27 + t.wt[0] * .22 + .05));
  }

  // ---- כנף / מייצב / סנפיר: תחנות { x, y, z (שפת התקפה), ch, th, ux, uy (כיוון "למעלה" של החתך), s (שבר המוטה), m? } ----
  const cs = CH[lod ? 1 : 0], nc = cs.length;
  function foil(sts, o) {   // o: { top, bot (צבעים), kind, half: צד אחד בלבד (סנפיר), map(st, c, up) }
    const loop = []; for (let k = nc - 1; k >= 0; k--) loop.push([cs[k], 1]); for (let k = 1; k < nc; k++) loop.push([cs[k], -1]);
    const kT = o.kT || .5, kB = o.kB || .38;
    const P = (q, c, u) => { const h = u * (u > 0 ? kT : kB) * q.th * thick(c); const p = [q.x + q.ux * h, q.y + q.uy * h, q.z + c * q.ch]; return o.fix ? o.fix(p, q, c, u) : p; };
    const list = o.half ? loop.filter(([, u]) => u === o.half).concat(o.half > 0 ? [] : [[0, -1]]).sort((a, b) => a[0] - b[0]) : loop;
    grid(sts.length, list.length, (i, j) => {
      const q = sts[i], [c, u] = list[j], p = P(q, c, u), a = sts[Math.max(0, i - 1)], b = sts[Math.min(sts.length - 1, i + 1)];
      const span = sub(P(b, c, u), P(a, c, u)), e = .004, up = [q.ux, q.uy, 0];
      const tc = c < .002 ? up : sub(P(q, Math.min(1, c + e), u), P(q, Math.max(0, c - e), u));
      let n = nrm(crs(span, tc)); if (c < .002 ? n[2] > 0 : dot(n, up) * u < 0) n = [-n[0], -n[1], -n[2]];
      if (c > .99) n = nrm([n[0], n[1], n[2] * .5]);
      return { p, n, c: u > 0 ? o.top : o.bot, m: o.map ? o.map(q, c, u, p) : map.none(), d: o.kind ? [q.s, c, o.kind, q.ch * (u > 0 ? 1 : -1)] : null };
    });
  }
  const gTop = hex(0xe4e8eb), gBot = hex(0xc6cdd3);
  let tip = [0, 0, 0];
  for (const sd of [1, -1]) {
    const X = [], xk = yr + hs1 * t.kink, x0 = t.high ? .1 : R * .72, blend = t.winglet ? .42 * t.winglet : 0, xe = HS - blend;
    X.push(x0, R * 1.02); if (t.kink) X.push(lerp(R, xk, .5), xk); else if (lod) X.push(lerp(R, HS, .45));
    if (!lod) X.push(lerp(Math.max(xk, R), xe, .33), lerp(Math.max(xk, R), xe, .68)); X.push(xe);
    const mk = (x) => ({ x: sd * x, y: wY(x), z: wLE(x), ch: wTE(x) - wLE(x), th: wT(x), ux: 0, uy: 1, s: (x - R) / (HS - R) });
    let sts = X.map(mk);
    if (t.winglet) {   // הכנפון: עקומה רציפה מהכנף ולמעלה, בצבע הזנב
      foil(sts, { top: gTop, bot: gBot, kind: 4 });
      const h = t.winglet, e = mk(xe), lx = HS + h * Math.tan(14 * D2R), ly = wY(HS) + h, B = [[xe, e.y], [HS + .12 * h, wY(HS) - .02], [lx, ly]], n = lod ? 3 : 7;
      const zT = wLE(HS) + .12 * t.tc + .74 * h, wl = [];
      for (let i = 0; i <= n; i++) {
        const f = i / n, g = 1 - f, bx = g * g * B[0][0] + 2 * f * g * B[1][0] + f * f * B[2][0], by = g * g * B[0][1] + 2 * f * g * B[1][1] + f * f * B[2][1];
        const dx = g * (B[1][0] - B[0][0]) + f * (B[2][0] - B[1][0]), dy = g * (B[1][1] - B[0][1]) + f * (B[2][1] - B[1][1]), l = Math.hypot(dx, dy);
        wl.push({ x: sd * bx, y: by, z: lerp(e.z, zT, Math.pow(f, 1.25)), ch: lerp(e.ch, .36 * t.tc, Math.pow(f, .8)), th: lerp(e.th, .05, f), ux: -sd * dy / l, uy: dx / l, s: 1 });
      }
      foil(wl, { top: [1, 1, 1], bot: [.92, .92, .92], map: () => map.sw(1) });
      const w = wl[n]; tip = [Math.abs(w.x), w.y, w.z + w.ch];
    } else {   // קצה כנף נטוי לאחור (raked) ומעוגל
      sts.pop(); const rk = Math.min(t.tc * .75, 1.3);
      for (const f of lod ? [0, 1] : [0, .55, .85, 1]) { const x = lerp(HS - 1.6 * t.tc, HS, f), q = mk(x), k = f * f; q.z += rk * k; q.ch = Math.max(.3, q.ch - (rk + .25 * t.tc) * k); q.th *= 1 - .8 * k; q.y += .25 * k; sts.push(q); }
      foil(sts, { top: gTop, bot: gBot, kind: 4 });
      const w = sts[sts.length - 1]; tip = [Math.abs(w.x), w.y, w.z + w.ch];
    }
    // מסילות המדפים: גופים מחודדים מתחת לשפת הזרימה
    if (!lod) for (const f of t.high ? [.22, .5, .72] : t.WS > 45 ? [.13, .45, .6, .74] : [.16, .5, .7]) {
      const x = lerp(R, HS, f), ch = wTE(x) - wLE(x), z0 = wLE(x) + ch * .5, z1 = wTE(x) + ch * .13, r = cl(ch * .045, .1, .24), yb = wY(x) - .38 * wT(x) * .72;
      rev(sd * x, yb, [[z0, .01, .06], [lerp(z0, z1, .22), r * .9, -.02], [lerp(z0, z1, .55), r, -.06], [lerp(z0, z1, .85), r * .6, .0], [z1, .01, .04]].map(([z, r2, dy]) => ({ z, r: r2, ry: r2 * 1.35, dy })), 6, { c: gBot });
    }
  }
  // ---- גוף סיבוב לאורך z: טבעות { z, r, ry?, dy?, c? } ----
  function rev(x0, y0, rings, sg, o) {
    o = o || {};
    grid(rings.length, sg + 1, (i, j) => {
      const q = rings[i], a = rings[Math.max(0, i - 1)], b = rings[Math.min(rings.length - 1, i + 1)], th = j / sg * TAU, ry = q.ry || q.r;
      // הנורמל לפי כיוון ההתקדמות של הטבעות: קדימה→אחורה — כלפי חוץ (inside הופך)
      const s = o.inside ? -1 : 1, dz = (b.z - a.z) * s, dr = (b.r - a.r) * s, c = Math.cos(th), si = Math.sin(th);
      const n = nrm([c * dz, si * dz * (q.r / ry), -dr]);
      return { p: [x0 + q.r * c, y0 + (q.dy || 0) + ry * si, q.z], n, m: o.m ? o.m() : map.none(), c: q.c || o.c, d: o.d };
    });
  }
  function disc(x0, y0, z, r, sg, dir, c, d) { grid(2, sg + 1, (i, j) => { const th = j / sg * TAU, x = i * Math.cos(th), y = i * Math.sin(th); return { p: [x0 + r * x, y0 + r * y, z], n: [0, 0, dir], m: map.none(), c, d: d ? [x, y, 6, d] : null }; }); }

  // ---- המנועים: שפת כונס מבריקה, תעלה, מאוורר ומפוזר, מעטפת, פליטה, ליבה וחרוט, ופילון ----
  const props = [], steel = hex(0x7d858c), dark = hex(0x14181c), sg = lod ? 14 : 28;
  if (t.eng) for (const x of engX) for (const sd of [1, -1]) {
    const n = t.fw * t.elen, r = t.ed / 2, zc = cz - (.06 * L - t.sw * (x / HS) + t.fw * .45), y0 = wY(x) - wT(x) * .3 - r * .62, X = sd * x, z0 = zc - n / 2, Z = (s) => z0 + s * n, rr = (l) => l.map(([s, k, c]) => ({ z: Z(s), r: r * k, c }));
    const eng = () => map.sw(0);
    if (lod) {
      rev(X, y0, rr([[0, .9], [.05, .985], [.35, 1.01], [.82, .8]]), sg, { m: eng });
      rev(X, y0, rr([[.0, .9], [.02, .82], [.22, .8]]), sg, { inside: 1, c: steel });
      disc(X, y0, Z(.2), r * .8, sg, -1, hex(0x2b3036), 22);
      rev(X, y0, rr([[.76, .6], [1.0, .4], [1.12, .06]]), 10, { c: steel });
      disc(X, y0, Z(.8), r * .8, 14, 1, dark);
    } else {
      rev(X, y0, rr([[.05, .985], [.025, .965], [.006, .925], [.0, .885], [.01, .845], [.04, .81]]), sg, { inside: 1, c: hex(0xdfe4e8), d: [0, 0, 7, 0] });
      rev(X, y0, rr([[.05, .985], [.14, 1.005], [.3, 1.015], [.5, .99], [.68, .92], [.84, .81]]), sg, { m: eng });
      rev(X, y0, rr([[.04, .81], [.1, .795, hex(0xaab1b7)], [.24, .81, hex(0x596067)]]).map((q, i) => (i ? q : Object.assign(q, { c: hex(0xb9c0c5) }))), sg, { inside: 1 });
      disc(X, y0, Z(.235), r * .81, sg, -1, hex(0x3a4148), 22);
      rev(X, y0, rr([[.1, .015], [.14, .12], [.19, .2], [.24, .25]]), 12, { c: hex(0x2a3036) });
      rev(X, y0, rr([[.84, .81], [.84, .785], [.7, .8]]), sg, { c: hex(0x2a2f34) });
      disc(X, y0, Z(.72), r * .82, 20, 1, dark);
      rev(X, y0, rr([[.7, .62], [.84, .58], [.94, .5], [1.02, .42]]), 20, { c: hex(0x6d757c), d: [0, 0, 7, 0] });
      rev(X, y0, rr([[1.02, .42], [.97, .38]]), 20, { c: dark }); disc(X, y0, Z(.98), r * .4, 14, 1, dark);
      rev(X, y0, rr([[.96, .27], [1.06, .2], [1.16, .1], [1.22, .01]]), 12, { c: hex(0x555c63), d: [0, 0, 7, 0] });
    }
    // הפילון: קיר דק ומעוגל מגב המעטפת אל הכנף
    const ch = wTE(x) - wLE(x), yT = Math.max(wY(x) + .22 * wT(x), y0 + r * 1.12), P = [{ y: y0 + r * .86, z: Z(.3), ch: n * .8, th: .5 }, { y: y0 + r * 1.02, z: Z(.33), ch: n * .86, th: .46 }, { y: yT, z: Math.min(wLE(x) + .12 * ch, Z(.62)), ch: .62 * ch + Math.max(0, wLE(x) - Z(.62)), th: .42 }];
    foil(P.map((q) => ({ x: X, ux: 1, uy: 0, s: 0, ...q })), { top: [.9, .9, .9], bot: [.9, .9, .9], kB: .5, map: () => map.sw(2) });
  }
  if (t.prop) for (const x of engX) for (const sd of [1, -1]) {   // טורבו־פרופ: מעטפת ארוכה מתחת לכנף, כונס סנטר, צינור פליטה
    const r = .62, y0 = wY(x) - .3, X = sd * x, zF = wLE(x) - 2.3, zB = wTE(x) + 1.6, ns = lod ? 10 : 18, b2 = () => map.sw(2);
    const Q = (f, k, ky, dy) => ({ z: lerp(zF, zB, f), r: r * k, ry: r * ky, dy: dy * r });
    rev(X, y0, [Q(0, .56, .6, 0), Q(.03, .7, .78, -.03), Q(.1, .86, 1.02, -.1), Q(.25, .95, 1.16, -.16), Q(.5, .95, 1.12, -.1), Q(.75, .75, .8, .05), Q(.93, .4, .42, .25), Q(1, .1, .1, .32)], ns, { m: b2 });
    disc(X, y0, zF, r * .56, ns, -1, dark);
    if (!lod) { rev(X, y0 - .62 * r, [{ z: zF + .28, r: .27, ry: .13 }, { z: zF + .24, r: .3, ry: .16 }, { z: zF + .3, r: .33, ry: .19 }, { z: zF + 1.1, r: .3, ry: .2 }], 12, { m: b2 }); grid(2, 11, (i, j) => { const th = j / 10 * TAU; return { p: [X + i * .26 * Math.cos(th), y0 - .62 * r + i * .12 * Math.sin(th), zF + .275], n: [0, 0, -1], m: map.none(), c: dark }; }); }
    rev(X + sd * r * .8, y0 + .1, [{ z: lerp(zF, zB, .55), r: .1 }, { z: lerp(zF, zB, .62), r: .17 }, { z: lerp(zF, zB, .7), r: .15 }], 8, { c: hex(0x4c5359) });
    disc(X + sd * r * .8, y0 + .1, lerp(zF, zB, .69), .15, 8, 1, dark);
    const zP = zF - .35;   // חרוט המדחף; הלהבים — מופע נפרד מסתובב (fleet.js)
    rev(X, y0, [{ z: zP - .55, r: .015 }, { z: zP - .46, r: .13 }, { z: zP - .25, r: .24 }, { z: zP + .05, r: .315 }, { z: zF + .02, r: .33 }], lod ? 8 : 14, { m: b2 });
    props.push({ x: X, y: y0, z: zP - .05, r: 1.96 });
    if (winGeo) for (let k = 0; k < 6; k++) {   // בלי הצי — הלהבים חלק מהרשת (החומר דו־צדדי)
      const a = k / 6 * TAU + .3, C = Math.cos(a), D = Math.sin(a), B = [[.25, .1], [.95, .17], [1.8, .14], [1.96, .04]];
      grid(4, 2, (i, j) => { const [q, w] = B[i], e = (j - .5) * 2 * w; return { p: [X + C * q - D * e * .75, y0 + D * q + C * e * .75, zP - .05 + e * .6], n: [0, 0, -1], m: map.none(), c: hex(0x2a2e33) }; });
    }
  }

  // ---- הסנפיר (המיפוי לאטלס — כמו שהיה: s לאורך, h מלמעלה) והמייצבים ----
  const finY0 = F(.8 * L).zm + F(.8 * L).rv - .25, fz0 = cz + .30 * L, c0 = .20 * L, span = t.H - finY0, swp = Math.tan((t.ttail ? 30 : 36) * D2R), ct = c0 * (t.ttail ? .62 : .42);
  const finS = (f) => { const c = lerp(c0, ct, f); return { x: 0, y: finY0 + span * f, z: fz0 + span * f * swp, ch: c, th: c * .1, ux: 1, uy: 0, s: f }; };
  const fZ1 = Math.max(fz0 + c0, fz0 + span * swp + ct);
  const crownFix = (p, q) => { if (q.s <= 0) { const r = F(cl(p[2] + yN, 0, L)); p[1] = Math.min(p[1], r.zm + r.rv - .14); } return p; };
  const finMap = (sd) => (q, c, u, p) => map.fin(sd < 0, cl((p[2] - fz0) / (fZ1 - fz0), .004, .996), cl((t.H - p[1]) / span, .004, .996));
  for (const sd of [1, -1]) {
    const list = [finS(0), finS(.12), finS(.5), finS(.94), finS(1)]; if (lod) list.splice(1, 1);
    list[list.length - 1].th *= .35; list[list.length - 1].z += .12; list[list.length - 1].ch -= .12;
    // סנפירון שדרה: שפת ההתקפה נמשכת קדימה אל הגוף
    const d = finS(0); d.s = -.1; d.z -= .062 * L; d.ch += .062 * L; d.th *= .8; d.y -= .25; list[0] = d;
    foil(list, { top: [1, 1, 1], bot: [1, 1, 1], half: sd, kT: .5, kB: .5, fix: crownFix, kind: 5, map: finMap(sd) });
  }
  {
    const tt = t.ttail, hs = HS * t.hs;
    let zl, rc, tcc, sw, y0, xr, dih;
    if (tt) { zl = fz0 + span * swp - .4; rc = .07 * L; tcc = .04 * L; sw = .05 * L; y0 = t.H - .15; xr = .1; dih = 0; }
    else { zl = cz + .36 * L; rc = .1 * L; tcc = .045 * L; sw = .07 * L; const r = F(zl + yN); y0 = r.zm + r.rv * .15; xr = Math.max(.2, r.rs * .3); dih = 6; }
    const w1 = () => (tt ? map.sw(1) : map.none());
    for (const sd of [1, -1]) {
      const q = (f) => ({ x: sd * lerp(xr, hs, f), y: y0 + (hs - xr) * f * Math.tan(dih * D2R) + (tt ? .1 * f : 0), z: zl + sw * f, ch: lerp(rc, tcc, f), th: lerp(rc, tcc, f) * (tt ? .06 : .1), ux: 0, uy: 1, s: f });
      const L2 = (lod ? [0, .97] : [0, .5, .95]).map(q), e = q(1); e.z += .25 * tcc; e.ch *= .7; e.th *= .4; L2.push(e);
      foil(L2, { top: tt ? [1, 1, 1] : gTop, bot: tt ? [.9, .9, .9] : gBot, kind: 4, map: w1 });
    }
    if (tt) rev(0, y0, [{ z: zl - .5, r: .02 }, { z: zl - .2, r: .16 }, { z: zl + .5, r: .22, ry: .2 }, { z: zl + rc * .8, r: .17 }, { z: zl + rc + .5, r: .02 }], 8, { m: () => map.sw(1) });
  }

  // ---- כן הנסע: המיקומים כמו שהיו (tyres / legs — מצוירים כמופעים ב-fleet.js); בטורבו־פרופ — הגונדולות בצדי הגוף ----
  const tyres = [], legs = [], [tr, tw] = t.gear.tire, zg = cz - .06 * L + t.wc * .55;
  for (const [gx, nAx] of t.gear.main) for (const sd of [1, -1]) {
    for (let i = 0; i < nAx; i++) for (const dx of [-.42, .42]) tyres.push({ x: sd * gx + dx * tr * 1.25, y: tr, z: zg - (nAx > 1 ? (i - (nAx - 1) / 2) * tr * 2.3 : 0), r: tr, w: tw });
    legs.push({ x: sd * gx, z: zg, y0: tr * .9, y1: t.high ? t.zb + .6 : Math.min(wY(gx) - .2, t.zb + 1.4), r: .17 });
  }
  { const nr = tr * .72; for (const x of [.32, -.32]) tyres.push({ x, y: nr, z: 0, r: nr, w: tw * .9 }); legs.push({ x: 0, z: 0, y0: nr, y1: t.zb + .2, r: .1 }); }
  if (t.gear.sponson) for (const sd of [1, -1]) rev(sd * R * .82, t.zb + .62, [[-2.3, .02], [-1.9, .32], [-1.1, .56], [0, .66], [1.1, .58], [2.0, .3], [2.6, .02]].map(([z, r]) => ({ z: zg + z, r: r * 1.2, ry: r })), lod ? 8 : 16, { m: () => map.sw(2) });

  // ---- אנטנות: להבים קטנים על השדרה ובבטן, וכיפת תקשורת ----
  if (!lod) {
    const blade = (u, up, h, c) => { const r = F(u * L), y = up > 0 ? r.zm + r.rv - .05 : r.zm - r.rv + .05, z = u * L - yN;
      foil([0, 1].map((f) => ({ x: 0, y: y + up * h * f, z: z + f * h * .55, ch: c * (1 - .45 * f), th: .06, ux: 1, uy: 0, s: 0 })), { top: gTop, bot: gTop, kB: .5 }); };
    blade(.2, 1, .36, .4); blade(.56, 1, .36, .4); blade(.3, -1, .3, .36);
    if (t.fw > 3.5) { const a = .66 * L, k = t.fw / 4; bulge(a - 1.3 * k, a + 1.6 * k, -.045, .045, 7, 6, (s, v) => rise(s, .45, .5) * sm((.045 - Math.abs(v)) / .035) * (.26 * k) + .02); }
  }

  // ---- הצללה אפויה ----
  const nv = pos.length / 3, yW = wY(R), zW0 = wLE(R), zW1 = wTE(R);
  for (let k = 0; k < nv; k++) {
    const x = Math.abs(pos[k * 3]), y = pos[k * 3 + 1], z = pos[k * 3 + 2], ny = nor[k * 3 + 1], nx = Math.abs(nor[k * 3]);
    let ao = 1 - .16 * Math.max(0, -ny);
    const inW = sm((z - zW0 + 1.2) / 2.2) * sm((zW1 + 1.2 - z) / 2.2);
    if (x < R * 1.16 && z > zW0 - 2 && z < zW1 + 2) {   // דופן הגוף ליד הכנף: כהה מתחת, מגע רך מעל
      const dy = y - yW; ao *= 1 - inW * nx * (dy < 0 ? .42 * Math.exp(dy / 1.6) + .1 : .3 * Math.exp(-dy / .45));
    }
    const dt = det[k * 4 + 2];
    if (dt === 4 && Math.abs(y - yW) < 6 && z < fz0) {   // הכנף: ליד הגוף, ומעל המנוע (מלמטה)
      ao *= 1 - .34 * Math.exp(-Math.max(0, x - R) / (ny < 0 ? 1.5 : .55));
      if (ny < 0) for (const e of engX) ao *= 1 - .4 * Math.exp(-(((x - e) / (t.eng ? t.ed * .62 : .9)) ** 2));
    } else if (dt === 4) ao *= 1 - .28 * Math.exp(-x / .7);
    if (dt === 5) ao *= 1 - .3 * Math.exp(-Math.max(0, y - finY0 - .2) / .45);
    if (t.eng && y < yW + 2) for (const e of engX) { const d = Math.abs(x - e); if (d < t.ed * .6 && ny > .2 && y < wY(e) + .1 && dt !== 4) ao *= 1 - .38 * ny * sm((z - wLE(e) + 2.2) / 2.4); }
    col[k * 3] *= ao; col[k * 3 + 1] *= ao; col[k * 3 + 2] *= ao;
  }

  const rMid = F(.42 * L), rEnd = F(L - .3), lx = R + 1.2;
  const anchors = {
    navL: [-tip[0] - .08, tip[1] + .05, tip[2] + .1], navR: [tip[0] + .08, tip[1] + .05, tip[2] + .1],
    tail: [0, rEnd.zm, L - yN + .15],
    beaconTop: [0, rMid.zm + rMid.rv + (t.high ? .75 : .12), .42 * L - yN], beaconBot: [0, rMid.zm - rMid.rv - .25, .42 * L - yN + 2],
    strobeL: [-tip[0] - .08, tip[1] + .05, tip[2] + .4], strobeR: [tip[0] + .08, tip[1] + .05, tip[2] + .4],
    landL: [-lx, wY(lx) - .1, wLE(lx) - .05], landR: [lx, wY(lx) - .1, wLE(lx) - .05],
    nose: [0, legs[legs.length - 1].y1 * .7, -.35],
  };
  const A = (T, a) => new T(a);
  return {
    position: A(Float32Array, pos), normal: A(Float32Array, nor), color: A(Float32Array, col), uv: A(Float32Array, uv), det: A(Float32Array, det), index: A(nv > 65535 ? Uint32Array : Uint16Array, idx),
    tris: idx.length / 3, tyres, legs, props, anchors,
    info: { id, L, span: HS * 2, height: t.H, noseZ: -yN, tailZ: L - yN, wingY: wY, type: TYPES[id] },
  };
}

/** THREE.BufferGeometry מהתוצאה של buildPlane (withDet — עם uv ופרטי השיידר של הצי) */
export function planeGeometry(m, withDet = true) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(m.position, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(m.normal, 3));
  g.setAttribute('color', new THREE.BufferAttribute(m.color, 3));
  if (withDet) { g.setAttribute('uv', new THREE.BufferAttribute(m.uv, 2)); g.setAttribute('aDet', new THREE.BufferAttribute(m.det, 4)); }
  g.setIndex(new THREE.BufferAttribute(m.index, 1));
  g.computeBoundingSphere();
  return g;
}
export { TYPES, fusShape, doorParam };
