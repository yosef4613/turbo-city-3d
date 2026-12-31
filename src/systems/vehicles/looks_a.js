// r9-cars-a (סבב שני לרכבים): פרטיים, משפחתיים, מיניוואנים, טנדרים ומוניות — כל דגם לבד, לפי רכב אמיתי אחד (הצורה בלבד: בלי סמלים ושמות).
// הדגמים עצמם בקבצים looks_a_*.js (קובץ לכל קבוצה). כאן: איך דגם נכנס לטבלה (applyA), והציור החופשי על הפח (drawA).
//
// דגם: { d, doors, tyre, name?, colors?, ds, nu, hl, tl, lamp, face, back, side, front, rear, top, draw }
//  d     — כל המידות במטרים (עד 8% מהמידה הקודמת). trunk מחושב לבד. hood/ws/roof/rw קובעים איפה מתחילה ונגמרת כל שמשה.
//  doors — ברירת המחדל null: הדלתות מחושבות מהצורה (trim.js · frontDoor / doorPlan).
//  ds    — tumble (נטיית החלונות פנימה), doors, rim (looks_a_rims.js / mesh_wheel.js), feat (מחליף את הרשימה), tone.
//  nu    — הגוף (body.js): כל הפרמטרים הקיימים, ובנוסף קווים חופשיים, כולם נקודות [x, y] במטרים, איבר שלישי 1 = פינה חדה:
//          top [d, y]  קו המרכז העליון מהחרטום עד הזנב: מכסה, שמשה, גג, שמשה אחורית, תא מטען — זו הצללית.
//          sh  [d, y]  קו הכתף: כנף, קו החלונות, צד תא המטען.
//          fr  [y, נסיגה]  פרופיל החזית מלמטה עד nose; 0 = הנקודה הכי בולטת. ממנה והלאה הנסיגה רק גדלה, לשני הכיוונים.
//          rr  [y, נסיגה]  פרופיל הזנב, אותו כלל.
//          mid 1 — הצללה נקייה בקו האמצע של קצה החרטום והזנב (body.js · loft).
//          clad — רוחב חיפוי הפלסטיק סביב הקשתות (ברירת מחדל 0.07, רק עם cladding).
//          cladOut — כמה החיפוי בולט מהפח (ברירת מחדל 0.02). sq: 1 — עם smooth: הזנב נשאר מרובע (דלת ארגז).
//          gap1, gap2 — המרחק המזערי בין תחנות הלופט ברמות 1 ו-2 (0.045, 0.13): חוסך משולשים מרחוק.
//          dlo         המרחק מהחרטום שבו נגמר החלון הצדדי האחרון.
//          smooth: 1   קצוות נקיים: חרטום וזנב עגולים בלי קפל V באמצע, תחתית הזנב בצבע הגוף, ופנסים / לוחית מורמים ברמות הרחוקות. קו הכתף ליד
//                      החרטום צריך להיות צמוד לקו top (כ-1 ס"מ מתחתיו), אחרת המכסה מתרומם שם.
//          fit: 1      מכסה חלק: sh על המכסה מחושב מ-top (ו-fend מבוטל).
//          hoodCut     מרחק קו המכסה מקצה החרטום (מ') — הקו עוקב אחרי העיגול. archP: 1 — גג כהה / זכוכית, אבל הקשת הצדדית בצבע הגוף
//          face.g.rib / back.rib / lamp.rib — הפס (bar בקוד הציור). face.logo: 0 — בלי עיגול כשאין גריל (g).
//  side / front / rear / top — צורות על הפח: { lo: [נקודות], hi: [נקודות], m, n: [לאורך, לגובה], off, offL (תוספת מרחוק), lod, one, idx }
//          side: [d, y] במטרים · top: [x, d] במטרים · front / rear: [x חלק מהרוחב, y חלק מהגובה (0 תחתית, 1 שפת המכסה / קו הזנב)]
//          idx: 1 — הנקודות של lo ו-hi מותאמות אחת לאחת (טבעות), ולא לפי האורך.
//          או טבעת / עיגול: { at: [x, y], r, r0, m }.  one: 1 — רק פעם אחת (באמצע), בלי שיקוף. lod — הרמה הרחוקה ביותר שבה זה מצויר (0–2).
//          m: paint · gloss · black · trim · chrome · silver · grille · head · drl · tail · led · amber · glass · '#rrggbb'
//  boot — מכסה תא המטען, משטח נפרד עם קו ציר (ברירת מחדל אוטומטית): d — הציר (מ' מהחרטום), w — חצי רוחב מאחור (חלק מהרוחב), y — השפה התחתונה
//          (0–1), t (או y1) — הראש של קווי הצד (0–1; למשל שפת הפנס התחתונה), gate: 1 — דלת ארגז של טנדר (ציר למטה, בגובה y). נשמר ב-info.ds.boot, כדי שמי שמניע את המכסה ידע איפה הציר.
//  draw(h) — ציור מיוחד בקוד (קופסאות, מסילות, כנפיים): h = כל הכלים של trim.js ובנוסף z(d), put(kind, shape), lod.
import { curve } from './body.js';
import { lin, LG } from './geo.js';
import { CITY_A } from './looks_a_city.js';
import { SEDAN_A } from './looks_a_sedan.js';
import { CAB_A } from './looks_a_cab.js';
import { WAGON_A } from './looks_a_wagon.js';
import { OWN_A } from './looks_a_own.js';
import { MPV_A } from './looks_a_mpv.js';
import { PICK_A } from './looks_a_pick.js';

export const LOOKS_A = { ...CITY_A, ...SEDAN_A, ...CAB_A, ...WAGON_A, ...OWN_A, ...MPV_A, ...PICK_A };

const lerp = (a, b, t) => a + (b - a) * t, r3 = (x) => Math.round(x * 1000) / 1000;
// בקבצי הדגמים פס הגריל / פס האור נקרא rib; ב-trim_face.js וב-lamps.js שמו bar
const ribs = (o) => (o && typeof o === 'object' && !Array.isArray(o) ? Object.fromEntries(Object.entries(o).map(([k, v]) => [k === 'rib' ? 'bar' : k, ribs(v)])) : o);
/** מוסיף לטבלת הדגמים את הצורות החדשות (specs.js, אחרי applyBodies ואחרי צי טורבו) */
export function applyA(T) {
  for (const [id, a] of Object.entries(LOOKS_A)) {
    const t = T[id]; if (!t) continue;
    const d = { ...t.d, ...a.d }, W = d.W;
    d.trunk = r3(d.L - d.hood - d.ws - d.roof - d.rw);
    const lamp = { ...ribs(a.lamp || {}) }, hF = (f) => d.gc + (d.nose - d.gc) * f, hR = (f) => d.gc + (Math.min(d.tail, d.belt + 0.04) - d.gc) * f;
    // פנסים: x — חלק מהרוחב (hx0, hx1, tx0, tx1, hc, tc), גובה — חלק מהגובה (hf: שפה עליונה או מרכז העיגול, tf: כנ"ל מאחור); hh, th, hr, tr — מטרים
    for (const k of ['hx0', 'hx1', 'tx0', 'tx1']) if (lamp[k] != null) lamp[k] = r3(lamp[k] * W);
    if (lamp.hc) { lamp.hc = lamp.hc.map((q) => r3(q * W)); lamp.hs = 'round'; lamp.hy = hF(lamp.hf); } else { lamp.hs = a.hl || 'slim'; if (lamp.hf != null) lamp.ht = hF(lamp.hf); }
    if (lamp.tc) { lamp.tc = lamp.tc.map((q) => r3(q * W)); lamp.ts = 'round'; lamp.ty = hR(lamp.tf); } else { lamp.ts = a.tl || 'L'; if (lamp.tf != null) lamp.tt = hR(lamp.tf); }
    const ds = { ...t.ds, ...a.ds, a: 1, hl: lamp.hs, tl: lamp.ts, nu: a.nu, face: ribs(a.face || {}), back: ribs(a.back || {}), lamp, boot: { d: d.rw < 0.06 || d.trunk < 0.45 ? d.hood + d.ws + d.roof - 0.02 : r3(d.L - d.trunk + 0.03), w: 0.36, y: 0.5, gate: 0, ...(a.boot || {}) } };
    T[id] = { ...t, ...(a.name ? { name: a.name } : {}), ...(a.colors ? { colors: a.colors } : {}), ...(a.tyre ? { tyre: a.tyre } : {}), doors: a.doors || undefined, d, ds };
  }
}

const FW = [0, 0, -1], RW = [0, 0, 1], UP = [0, 1, 0];
const DRL = { c: [1, 1, 1], mr: [0, 0.3], g: LG.head }, LED = { c: lin('#e0242c'), mr: [0, 0.22], g: LG.tail };
// נקודה על קו שבור לפי u (לפי האורך)
const along = (P, idx) => { const s = [0]; for (let i = 1; i < P.length; i++) s.push(s[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]) + 1e-6); if (idx) P.forEach((p, i) => { s[i] = i; }); const L = s[s.length - 1], X = P.map((p, i) => [s[i] / L, p[0]]), Y = P.map((p, i) => [s[i] / L, p[1]]); return (u) => [curve(X, u), curve(Y, u)]; };
/** הצורות החופשיות של הדגם. lod 0 — קרוב (carTrim), 1/2 — רחוק (lodTrim) */
export function drawA(S, info, B, lod, h) {
  const a = LOOKS_A[info.id]; if (!a || !S.nu || info.cabOnly) return;
  const { F, R, SD, T, patch, disc, A, fixed, paint } = h, W = S.W, dm = info.d;
  const yF = (f) => dm.gc + (dm.nose - dm.gc) * f, yR = (f) => S.gc + (Math.min(S.tail, S.belt + 0.04) - S.gc) * f;
  const mat = (m, sx) => {
    if (m === 'paint') return [B.shell, paint]; if (m === 'glass') return [B.glass, { t: 2 }];
    if (m === 'head') return [B.lights, h.L_HEAD, 1]; if (m === 'tail') return [B.lights, h.L_TAIL, 1]; if (m === 'drl') return [B.lights, DRL]; if (m === 'led') return [B.lights, LED];
    if (m === 'amber') return [B.lights, { c: lin('#e08a1a'), mr: [0.1, 0.2], g: sx < 0 ? LG.indL : LG.indR }];
    if (m[0] === '#') return [B.shell, fixed(m)];
    if (!lod && A[m]) return m === 'gloss' ? [B.shell, fixed('#0a0b0d')] : [B.detail, A[m]];
    return [B.shell, fixed(m === 'chrome' || m === 'silver' ? '#c9ced3' : '#101214')];
  };
  const put = (kind, q) => {
    if (lod > (q.lod || 0)) return;
    const at = kind === 'front' ? (x, y, s) => F(s * x * W, yF(y)) : kind === 'rear' ? (x, y, s) => R(s * x * W, yR(y)) : kind === 'side' ? (x, y, s) => SD(x, y, s) : (x, y, s) => T(y, s * x);
    for (const s of q.one ? [1] : [1, -1]) {
      const want = kind === 'front' ? FW : kind === 'rear' ? RW : kind === 'side' ? [s, 0, 0] : UP, [b, m, uv] = mat(q.m || 'gloss', s), off = q.off || 0.006;
      if (q.at) { const p = at(q.at[0], q.at[1], s); if (p) disc(b, [p[0] + want[0] * off, p[1] + want[1] * off, p[2] + want[2] * off], want, q.r, m, q.seg || (lod ? 8 : 18), q.r0 || 0); continue; }
      const lo = along(q.lo, q.idx), hi = along(q.hi, q.idx), n = q.n || [4, 1];
      patch(b, (u, v) => { const p = lo(u), g = hi(u); return at(lerp(p[0], g[0], v), lerp(p[1], g[1], v), s); }, lod ? Math.max(1, Math.round(n[0] / 2)) : n[0], lod ? 1 : n[1], off + (lod ? q.offL || 0.01 : 0), m, want, uv ? (u, v) => [u, v] : null);
    }
  };
  for (const k of ['side', 'front', 'rear', 'top']) for (const q of a[k] || []) put(k, q);
  if (!lod && info.ds.boot && !(info.ds.own && info.ds.own.seams)) bootLines(S, info, B, h, yR);
  if (S.gap && lod) { const g = S.gap, y0 = S.yb(g[0]) + 0.02, y1 = S.ySh(g[0]) - 0.01; put('side', { lo: [[g[0], y0], [g[1] + 0.01, y0]], hi: [[g[0], y1], [g[1] + 0.01, y1]], m: '#060708', n: [1, 1], lod: 2, off: 0.022 }); } // החריץ שבין הקבינה לארגז, מרחוק
  if (a.draw) a.draw({ ...h, S, info, B, lod, put, W, L: S.L, z: (d) => d - S.L / 2, yF, yR, lin, LG, lerp, FW, RW, UP });
}

// קווי מכסה תא המטען: ציר, שני צדדים ושפה תחתונה
function bootLines(S, info, B, h, yR) {
  const q = info.ds.boot, { R, T, patch, fixed } = h, W = S.W, ink = fixed('#0b0c0e'), e = 0.004, w = q.w * W;
  const strip = (f, n, want) => patch(B.shell, f, n, 1, want === UP && S.nu.smooth ? 0.007 : 0.003, ink, want), y0 = yR(q.y), y1 = q.t != null ? yR(q.t) : q.y1 != null ? yR(q.y1) : Math.min(S.topR, S.tail) - 0.015;
  for (const s of [1, -1]) strip((u, v) => R(s * w + (v - 0.5) * 2 * e, y0 + (y1 - y0) * u), 4, RW);
  strip((u, v) => R((u - 0.5) * 2 * w, y0 + (v - 0.5) * 2 * e), 6, RW);
  if (q.gate) return;
  let d1 = S.L - (S.nu.smooth ? Math.max(S.recR(S.topR), S.recR(S.tail) + 0.04) : S.recR(S.topR)) - 0.02; if (S.nu.mid) while (d1 > q.d && S.section(d1).pts[18][0] < w * 0.92) d1 -= 0.02; if (S.nu.mid && S.k3 < S.L - 0.06) d1 = Math.min(d1, S.k3 - 0.02); // לא נכנס אל קו האמצע בקצה הזנב
  if (q.d < S.k2) d1 = Math.min(d1, S.k3 - 0.01); // האצ'בק: הקווים נעצרים בתחתית השמשה
  const xAt = (d) => Math.min(w * 1.04, S.section(d).pts[18][0] - 0.012);
  strip((u, v) => T(q.d + (v - 0.5) * 2 * e, (u - 0.5) * 2 * xAt(q.d)), 6, UP);
  if (d1 > q.d + 0.05) for (const s of [1, -1]) strip((u, v) => { const d = q.d + (d1 - q.d) * u; return T(d, s * xAt(d) + (v - 0.5) * 2 * e); }, 5, UP);
}
