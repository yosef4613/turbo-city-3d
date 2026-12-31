// תא המטען הנפתח (r8-trunk) — איפה הקו, איפה הציר וכמה נפתח. הכול מהמידות (d) ומהצורה, בלי רשימת דגמים: רכב שמעוצב מחדש מקבל
// מכסה שמתאים לו. בלי three — רץ גם ב-Worker. החיתוך והפנים — mesh_trunk.js; התנועה — materials.js (uTrunk); ההתנהגות — index.js.
// kind: lid מכסה (סדאן, קופה) · hatch דלת אחורית עם החלון · down דופן שיורדת (טנדר) · wings שתי כנפיים (ואן, אמבולנס) · roll תריס (משאית).
// lid עם front — תא קדמי (r9-cars-c: המנוע מאחור, ds.frunk): המכסה הקדמי, ציר ליד השמשה, והתא בין הגלגלים הקדמיים (mesh_frunk.js).
// הקודים בגאומטריה (כמו הדלתות: aDoor, או 100·קוד ב-aGrp): 6 — מכסה, דלת, דופן ותריס · 7/8 — כנף שמאל / ימין.
import { bodyOf } from './tune.js';
import { lampPlan } from './lamps.js';

const RAD = Math.PI / 180;
export const TRUNK = 6;
// ציר מעט מעל הפח (הכי גבוה לרוחב המכסה): השפה של המכסה הנפתח מתרחקת מהשמשה ולא נכנסת בה
const pivotY = (S, d, x) => Math.max(S.ytop(d), ...S.section(d).pts.filter((p) => p[0] <= x + 0.02).map((p) => p[1])) + 0.018;
const quietSurf = { sideX: () => 1 }; // lampPlan צריך רוחב רק לפנסים; כאן רק הגובה של הלוחית

/** d — מהחרטום, y — גובה. d0 הקצה הקדמי של הפתח, yL השפה התחתונה, xb חצי הרוחב, floor הרצפה, dW הדופן הקדמית של התא, yC התקרה */
export function trunkPlan(S, info) {
  if (S._trunk !== undefined) return S._trunk;
  return (S._trunk = make(S, info));
}
function make(S, info) {
  const b = bodyOf(info), dm = info.d, feat = new Set(info.ds.feat || []), L = S.L, W = S.W;
  if (!b || info.form || info.cabOnly || info.ds.noTrunk) return null;
  if (b === 'truck') return truck(info, feat);
  if (info.ds.frunk) return front(S, info);
  const plate = lampPlan(S, info, quietSurf).plateR, rTop = S.recR(S.Hr);
  const q = { L, W, slant: null, yTop: null, ceil: null };
  if (b === 'van' || (S.boxy && S.big)) {
    const yFl = Math.max(0.6, dm.gc + 0.75);
    q.kind = 'wings'; q.d0 = L - 0.13; q.yL = info.ds.rearDoors && info.ds.rearDoors.cut ? info.ds.rearDoors.y0 + 0.005 : feat.has('vanBox') ? plate - 0.035 : yFl - 0.02; q.xb = W / 2 - 0.1; { const r = info.ds.rearDoors; if (r && r.cut) { q.xb = r.w + 0.008; q.d0 = L - (r.dp || 0.2); q.xm = r.x || 0; } } // cut — הפתח בדיוק בקו הצירים ובגובה הדלתות של הדגם ; xm — הקו שבין הכנפיים (looks_b.js)
    q.yTop = info.ds.rearDoors && info.ds.rearDoors.cut ? info.ds.rearDoors.y1 + 0.01 : S.ytop(L - 0.2) - 0.13; q.van = feat.has('vanBox');
    q.floor = q.yL - 0.012; q.dW = q.van ? null : L - 0.62; q.ceil = q.van ? q.yTop + 0.05 : null; if (!q.van) q.side = Math.max(dm.belt - 0.03, q.floor + 0.45);
    const cutR = info.ds.rearDoors && info.ds.rearDoors.cut; if (!cutR) slant(S, q, dm.belt + 0.02, L - 0.3);
    q.ax = { z: L - Math.max(rTop, 0.02, (cutR && info.ds.rearDoors.dp - 0.02) || 0) - 0.004, p: q.xb - (q.van ? Math.max(0, q.xb - edgeX(q, q.yTop)) / 2 : 0), a: 108 * RAD, mode: 1 }; // דופן נוטה: הציר באמצע הנטייה
    if (cutR && info.ds.rearDoors.kind === 'roll') { q.kind = 'roll'; q.ax = { z: L - 0.03, p: q.yTop + 0.03, a: q.yTop - q.yL, mode: 2 }; } // דלת גלילה אמיתית בוואן (רק עם cut)
  } else if (b === 'pickup') {
    q.kind = 'down'; q.d0 = L - 0.075; q.yL = feat.has('tonneau') ? Math.min(0.76, dm.tail - 0.42) : dm.floor || (feat.has('oldCargo') ? 0.78 : 0.85); q.xb = W / 2 - 0.1;
    q.cover = feat.has('tonneau'); q.floor = q.yL; q.dW = S.k3 + 0.12;
    if (q.cover) { q.yTop = dm.tail - 0.04; q.ceil = dm.tail - 0.06; }
    q.ax = { z: L - 0.004, p: q.yL, a: -90 * RAD, mode: 0 };
    if (S.gap) { q.d0 = S.bed1 - 0.012; q.dW = S.bed0; q.ax.z = L - S.recR(q.yL + 0.04) - 0.004; } // r9-cars-a: הדופן עומדת לפני הפגוש
    q.xb = Math.min(q.xb, S.section(L - 0.12).pts[10][0] - (S.gap ? 0.05 : 0.1)); // גוף צר מהגלגלים (טנדר מפלצת)
  } else if (b === 'jeepopen') {
    q.kind = 'down'; q.d0 = L - 0.11; q.yL = plate - 0.035; q.xb = W / 2 - 0.16; q.floor = q.yL; q.dW = L - 0.6; q.side = dm.belt - 0.06; q.back = true;
    q.ax = { z: L - 0.004, p: q.yL, a: -90 * RAD, mode: 0 };
  } else if (b === 'hatch' || (b === 'trunk' && (feat.has('hatchline') || info.ds.tailgate || (dm.H > 1.55 && L - S.k3 < 0.6)))) {
    q.kind = 'hatch'; q.d0 = S.boxy ? L - rTop - 0.1 : S.k2 - 0.03; q.yL = plate - 0.035; q.xb = W / 2 - 0.15;
    q.floor = q.yL - 0.015; q.dW = L - 0.8; q.side = dm.belt - 0.03; q.back = S.boxy;
    if (info.ds.hatch) { q.yL = info.ds.hatch.y; q.xb = info.ds.hatch.x; q.floor = q.yL - 0.015; } // הדלת האחורית לפי הדגם
    slant(S, q, dm.belt + 0.02, q.d0); if (info.ds.hatch && info.ds.hatch.m) q.slant = { y: info.ds.hatch.ym, m: info.ds.hatch.m };
    q.ax = { z: q.d0, p: pivotY(S, q.d0, q.slant ? 0.4 : q.xb) + 0.022, a: 80 * RAD, mode: 0 };
  } else {
    q.kind = 'lid'; q.d0 = Math.max(S.k3 + 0.035, L - 1.02); q.yL = plate - 0.035;
    const edge = Math.min(...[0, 0.5, 1].map((t) => S.section(q.d0 + (L - S.recTopR - 0.12 - q.d0) * t).pts[18][0]));
    q.xb = Math.min(W / 2 - 0.17, edge - 0.02);
    q.floor = Math.max(dm.gc + 0.15, q.yL - 0.2); q.dW = Math.max(L - 1.12, S.k3 - 0.3);
    q.ceil = Math.min(S.ytop(q.d0), dm.tail + 0.05) - 0.075;
    q.ax = { z: q.d0, p: pivotY(S, q.d0, q.xb), a: 70 * RAD, mode: 0 };
  }
  // הפנים צרים מהפתח ליד הגלגלים (בתי גלגלים): עד כאן
  q.hump = { x: W / 2 - info.tw - 0.075, y: S.r * 2 + 0.07, d0: S.dB - S.ra, d1: S.dB + S.ra };
  return q;
}
// תא קדמי. ds.frunk — { w: [חצי רוחב מלפנים, ליד השמשה], d0?: הקצה הקדמי, fl?: הרצפה }. xAt(d) — קו הצד של המכסה
function front(S, info) {
  const f = info.ds.frunk, dm = info.d, d0 = f.d0 || S.recF(dm.nose - 0.02) + 0.09, d1 = f.d1 || S.k0 - 0.1, xIn = S.W / 2 - info.tw - 0.13; // הגלגלים הקדמיים מסתובבים
  const xAt = (d) => f.w[0] + ((f.w[1] - f.w[0]) * (d - d0)) / (d1 - d0), y0 = S.ytop(d0), y1 = S.ytop(d1);
  return { L: S.L, W: S.W, kind: 'lid', front: true, d0, d1, xAt, xb: Math.max(...f.w), xIn, y0, y1, yL: y0 - 0.05, floor: f.fl || dm.gc + 0.13, dW: d0 + 0.07, ax: { z: d1, p: pivotY(S, d1, f.w[1]), a: -62 * RAD, mode: 0 } };
}
// מעל קו החלונות הדופן נוטה פנימה: הקו עובר בין השמשה האחורית לחלונות הצד
function slant(S, q, yB, d) {
  const p = S.section(d).pts[18], x = Math.min(q.xb, p[0] - 0.004), y = p[1];
  q.slant = { y: yB, m: y > yB + 0.1 ? (x - q.xb) / (y - yB) : 0 };
}
function truck(info, feat) {
  const dm = info.d, L = dm.L, W = dm.W, r = dm.wd / 2, z0 = dm.hood + dm.ws + dm.roof + 0.18, fb = Math.max(dm.gc + 0.62, r * 2 + 0.1), top = dm.box || 3.2;
  if (feat.has('cargoBox')) {
    const amb = info.livery === 'ambulance' || !!info.ds.boxDoors, q = { L, W, truck: true, slant: null, d0: L - 0.13, // גם הפח של הקופסה שמאחורי הדלת
       yL: fb + 0.1, yTop: top - 0.1, xb: W / 2 - 0.08, floor: fb + 0.085, ceil: top - 0.06, dW: z0 + 0.06, hump: null };
    q.kind = amb ? 'wings' : 'roll';
    q.ax = amb ? { z: L - 0.018, p: q.xb, a: 108 * RAD, mode: 1 } : { z: L - 0.03, p: q.yTop + 0.03, a: q.yTop - q.yL, mode: 2 };
    return q;
  }
  if (feat.has('dropside')) {
    const y = dm.gc + 0.98;
    return { L, W, truck: true, kind: 'down', bare: true, slant: null, d0: L - 0.06, yL: y, yTop: y + 0.45, xb: W / 2 - 0.05, floor: y + 0.015, ceil: null, dW: z0 + 0.1, hump: null, ax: { z: L - 0.018, p: y, a: -90 * RAD, mode: 0 } };
  }
  return null;
}
/** לאמבולנס טורבו אין livery משלו — הוא בצבעי הצי */
export const isAmbulance = (info) => info.livery === 'ambulance' || info.id === 'turbo_ambulance';
export const edgeX = (q, y) => (q.slant ? Math.min(q.xb, q.xb + (y - q.slant.y) * q.slant.m) : q.xb);

/** מה שהמשחק צריך (עובר עם hinge מה-Worker): הציר, איפה מניחים, כמה בולט בפתיחה. z — מקומי, אחורה מהמרכז */
export function trunkInfo(S, info, h = S.L / 2) {
  const q = trunkPlan(S, info);
  if (!q) return null;
  if (q.front) { const x = Math.min(q.xIn, q.xAt(q.d0 + 0.2)) - 0.03; return { kind: q.kind, front: true, z: q.ax.z - h, p: q.ax.p, a: q.ax.a, mode: 0, floor: q.floor, lip: q.yL, top: q.y0 + (q.y1 - q.y0) * 0.35 - 0.05, z0: q.dW - h, z1: q.d1 - 0.12 - h, hw: x, L: q.L, pts: [] }; }
  const top = q.ceil != null ? q.ceil : q.kind === 'down' ? 9 : q.side != null ? q.side : info.d.belt - 0.04, tail = q.d0 + (q.kind === 'down' ? 0 : -0.02);
  const back = q.kind === 'lid' || q.kind === 'hatch' ? q.L - 0.1 : tail, front = q.dW == null ? back - 2 : q.dW;
  const rim = Math.max(q.yL, q.yTop != null ? q.yTop : q.kind === 'down' ? info.d.tail : q.yL);
  return {
    kind: q.kind, z: q.ax.z - h, p: q.ax.p, a: q.ax.a, mode: q.ax.mode, floor: q.floor, lip: q.yL, top, z0: front - h, z1: back - h,
    hw: Math.min(q.xb, q.hump && q.floor < q.hump.y ? Math.max(q.xb - 0.25, q.hump.x) : q.xb) - 0.03, L: q.L, ...(isAmbulance(info) && { aisle: [-0.38, 0.6] }), // הרצפה הפנויה בין הספסל לארון (mesh_ambulance.js)
    pts: q.kind === 'roll' ? [] : q.kind === 'wings' ? [[q.xb, 0]] : q.kind === 'down' ? [[0, rim - q.yL]] : [[q.L - q.d0, q.yL - q.ax.p], [q.L - S.recTopR - q.d0, Math.min(info.d.tail, S.topR) - q.ax.p]],
  };
}
/** כמה המכסה בולט מאחורי הרכב כשהוא פתוח k (מטרים) */
export function trunkReach(t, k) {
  if (t.front) return 0;
  const a = t.a * k; let m = 0;
  if (t.mode === 1) return t.z + t.p * Math.sin(Math.min(a, Math.PI / 2)) - t.L / 2;
  if (t.mode === 2) return 0;
  for (const [dz, dy] of t.pts) m = Math.max(m, t.z + dz * Math.cos(a) - dy * Math.sin(a) - t.L / 2);
  return m;
}
/** הבליטה הכי גדולה לאורך הפתיחה, וכמה מותר לפתוח כשיש free מטרים עד הקיר */
export const trunkSweep = (t) => { let m = 0; for (let i = 1; i <= 12; i++) m = Math.max(m, trunkReach(t, i / 12)); return m; };
export function trunkLimit(t, free) { for (let i = 1; i <= 24; i++) if (trunkReach(t, i / 24) > free) return (i - 1) / 24; return 1; }
