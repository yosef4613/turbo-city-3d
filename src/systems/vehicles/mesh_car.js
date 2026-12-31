// כלי רכב — המרכב בקוד (סבב 7, "כמו אמיתי"): הגוף מלופט של חתכים (body.js) מהמידות האמיתיות של המחצבה, מסווג לחלקים:
// shell (צבע — כולל עמודים שחורים מבריקים, הנהג ב-aDoor = 3), glass (שמשות: aTint 1 — שקופות לתא הנוסעים, 2 — אטומות,
// 0 — כיסוי פנס), detail (תחתית, פלסטיק, כרום, תא הנוסעים), lights (פנסים + לוחיות) ו-glow; הפרטים — trim.js; הגלגל —
// mesh_wheel.js; תא הנוסעים — mesh_cabin.js. הצירים המקומיים: x ימינה, y למעלה, z אחורה (החרטום ב-‎-L/2).
// רמות פירוט: buildCar(info, lod) — false/0 מלא (עד ~40 מ', ורכב השחקן) · 1 קרוב (40–70 מ', מוחלף ב-look.js) ·
// true/2 פשוט (index.js, מעל 70 מ'). הבנייה של L0/L2 — ב-Worker של index.js (geo_worker.js); L1 — כאן, בזמן פנוי
// (ספק ל-look.js), ונתוני המראה לחומרים — ספק ל-geo.js (lookOf).
import * as THREE from 'three';
import { GeoBuilder, lin, roundRectShape, LOOK, LG, LIGHT_COLORS, setLookProvider } from './geo.js';
import { setL1Provider } from './look.js';
import { makeShape, stations, loft, surf, meshField } from './body.js';
import { measure } from './sticker_places.js';
import { buildWheel, calipers } from './wheels_shop.js'; // r9-mygarage: החישוקים של המוסך, מעל mesh_wheel.js
import { TYPES, mkInfo } from './specs.js';
import { buildCabin } from './mesh_cabin.js';
import { truckSigns, liveryBands, carTrim, truckBack, truckBackLod, lodTrim, doorLayout, doorPlan, nowAt, boxGaps, glassZones, frontDoor, patch, edgeOf } from './trim.js';
import { buildMoto } from './mesh_moto.js';
import { buildTractor } from './mesh_tractor.js';
import { heavyCab, cabGaps } from './trim_trucks.js';
import { extraB, backB, hullB } from './looks_b_2.js';
import { tuneParts } from './mesh_tune.js';
import { finishDoors, hingesOf } from './mesh_doors.js';
import { finishTrunk } from './mesh_trunk.js';
import { trunkInfo } from './trunk_plan.js';
import { LAMP_LOOK } from './tune.js';

export { buildWheel, LG, LIGHT_COLORS, surf, roundRectShape, frontDoor };

const C = {
  under: lin('#121315'), black: lin('#0c0d0f'), trim: lin('#16181b'), gloss: lin('#0a0b0d'), white: lin('#f1f1ee'),
  wood: lin('#8a6a45'), tonneau: lin('#232629'), clad: lin('#1d1f22'),
};
const A = {
  under: { c: C.under, mr: [0, 0.95] }, clad: { c: C.clad, mr: [0, 0.78] }, trim: { c: C.trim, mr: [0, 0.45] },
};
const paint = { c: [1, 1, 1], m: 1 };
const fixed = (c, extra) => ({ c: typeof c === 'string' ? lin(c) : c, m: 0, ...(extra || {}) });
// שחור מבריק (עמודים, אטמים) — בחומר הצבע (לכה), כך שהוא נפתח עם הדלת ונראה כמו "פסנתר"
const GLOSS = fixed(C.gloss);

const GAPC = fixed('#060708');
const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// ---------- סיווג הפאות של הלופט ----------
function makeClassifier(S, info, lod) {
  const dm = info.d, ds = info.ds, feat = new Set(ds.feat || []);
  const L = S.L, kind = info.kind, livery = info.livery;
  const Z = glassZones(S, info, lod);
  const tint = lod ? 2 : 1;
  const lowL = lod > 0;
  const under = lowL ? fixed(C.under) : A.under;
  const black = lowL ? fixed(C.trim) : A.trim;
  // שני גוונים (r6-luxury): מכסה המנוע, הגג ותא המטען בגוון השני — הדפנות, החזית והאחור בצבע הרכב
  const tone = feat.has('twoTone') ? fixed(ds.tone || '#C3C7CB') : null;
  const roofCol = feat.has('roofContrast') || feat.has('whiteRoof') ? fixed(feat.has('whiteRoof') ? '#f1efe6' : '#f1f1ee')
    : tone ? tone : feat.has('roofBlack') ? GLOSS : livery === 'bus' || livery === 'ambulance' ? fixed(C.white) : paint;
  const pillarCol = tone || (feat.has('blackPillars') ? GLOSS : paint);
  const inSide = (d) => { for (const [a, b] of Z.side) if (d > a && d < b) return true; return false; };
  const inBlack = (d) => { for (const [a, b] of Z.blackBands || []) if (d > a && d < b) return true; return false; };
  function busDoorAt(d, ym, right) {
    if (!Z.busDoors || !right) return null;
    for (const [a, b] of Z.busDoors) if (d > a && d < b && ym > 0.3) {
      if (d < a + 0.06 || d > b - 0.06 || Math.abs(d - (a + b) / 2) < 0.025) return { to: 'shell', a: GLOSS };
      return { to: 'glass', a: { t: tint } };
    }
    return null;
  }
  const lift = S.nu && S.nu.strip ? { ...paint, c: [1.36, 1.36, 1.37] } : paint; // strip: מעל הקפל הפח נוטה אל השמיים ובהיר יותר
  const open = feat.has('openTop'), k3e = S.k3 + (ds.a && S.nu ? 0.004 : 0.02); // r9-cars-a: העמוד נגמר בדיוק בשפת השמשה
  return function cls(d, i, ym, xm, right) {
    if (S.gap && d > S.gap[0] && d < S.gap[1]) return { to: 'shell', a: GAPC }; // טנדר: החריץ בין הקבינה לארגז
    if (ds.cut && d > ds.cut) return { skip: true }; // looks_b.js: מכאן ואחורה — מרכב משלו (EXTRA.car)
    // ג׳יפ פתוח: בלי גג, עמודים וחלונות צד מאחורי השמשה הקדמית — הדפנות נגמרות בקו החלונות
    // (רודסטר/קבריולט — רק התא פתוח; מכסה תא המטען והכתפיים שלו נשארים)
    const low = S.boxy && kind === 'car' && d > L - 0.2 && ym < dm.belt - 0.01; // הדופן האחורית מתחת לחלון: פח בצבע הרכב, גם כשהגג אחר או איננו
    if (low && i >= 11) return { to: 'shell', a: paint };
    if (open && i >= 11 && (i < 18 ? d > S.k0 + 0.03 : d > S.k1 + 0.02) && (S.boxy || d < S.k3 - 0.02)) return { skip: true };
    // תחתית ותוך הקשתות
    // (הדופן התחתונה של הפגושים — החזית והאחור עצמם — בצבע הרכב, לא תחתית שחורה)
    if (i < 4 && S.nu && S.nu.mid && (d < 0.075 || d > L - 0.12)) return { to: 'shell', a: paint }; // r9-cars-a: קו האמצע בקצוות — בלי משולש כהה
    if (i < 2 && S.nu && S.nu.smooth && (d < 0.075 || d > L - 0.2)) return { to: 'shell', a: ym < S.gc + (S.nu.sill || (feat.has('cladding') ? 0.15 : 0.075)) ? fixed(C.clad) : paint }; // r9-cars-a: גם תחתית הזנב — בלי פס שחור באמצע
    if (i < 2 && !info.cabOnly && kind === 'car' && (d < 0.075 || (ds.a && d > L - 0.09) || (S.nu && S.nu.bk && (d > L - S.nu.bk[0][1] || (d > S.AX[S.AX.length - 1] + S.ra && ym > S.gc + 0.14))))) return { to: 'shell', a: feat.has('cladding') ? fixed(C.clad) : paint };
    if (i < 2) return { to: lowL ? 'shell' : 'detail', a: under };
    // סף / חיפוי פלסטיק שחור (רכבי שטח)
    if (i < 4) {
      if (feat.has('cladding')) return { to: lowL ? 'shell' : 'detail', a: lowL ? fixed(C.clad) : A.clad };
      return { to: 'shell', a: paint };
    }
    // צד תחתון (4..9) ומדף קו החלונות (10)
    if (i < 11) {
      if (i === 10) return { to: 'shell', a: Z.any && !(S.nu && S.nu.strip) && (inSide(d) || (kind === 'car' && inBlack(d))) ? GLOSS : paint };
      const bd = busDoorAt(d, ym, right);
      if (bd) return bd;
      // פסי הצבע (משטרה, אמבולנס, מונית, כבאית, אוטובוס) והחיפוי סביב הקשתות — מדבקות מדויקות ב-trim.js
      return { to: 'shell', a: paint };
    }
    // רצועת החלונות (11..14)
    if (i < 15) {
      const bd = busDoorAt(d, ym, right);
      if (bd) return bd;
      if (i === 11 && S.nu && S.nu.strip && ym < S.ySh(d) + S.nu.strip * 0.8) return { to: 'shell', a: lift }; // רצועת הפח שמתחת לחלון (body.js · strip)
      if (inSide(d)) return { to: 'glass', a: { t: info.ds.privacy && d > info.ds.privacy ? 2 : tint } }; // privacy — מהמרחק הזה ואחורה חלונות כהים (looks_a_own.js)
      if (inBlack(d)) return { to: 'shell', a: GLOSS };
      return { to: 'shell', a: livery === 'bus' ? fixed(C.white) : (tone || (ds.a && S.nu)) && (d < S.k0 - 0.01 || (!S.boxy && d > k3e)) ? lift : ds.blackA && d < S.k1 ? GLOSS : pillarCol }; // מחוץ לתא הרצועה בגובה 0 — ובקצה הזנב היא נפתחת למשולש
    }
    // הפינה (15..17): אטם שחור דק מעל החלון, ועמודים / מסילת הגג
    if (i < 18) {
      if (Z.any && i === 15 && !(S.nu && S.nu.rail) && !(S.nu && S.nu.winTop && ym > S.nu.winTop + 0.03) && (inSide(d) || (kind === 'car' && inBlack(d)))) return { to: 'shell', a: GLOSS };
      if (livery === 'bus') return { to: 'shell', a: fixed(C.white) };
      if (kind === 'bus' && i >= 16) return { to: 'shell', a: paint }; // האוטובוס של טורבו: עמודים שחורים ושפת גג צהובה
      if (i >= 16 && d > S.k1 && (d < S.k2 || S.boxy) && roofCol !== paint && !(S.nu && S.nu.archP)) return { to: 'shell', a: roofCol };
      if (d > S.k0 - 0.01 && (d < k3e || S.boxy)) return { to: 'shell', a: ds.blackA && d < S.k1 + 0.05 ? GLOSS : lift !== paint ? lift : pillarCol }; // blackA — עמוד קדמי שחור (kit85)
      return { to: 'shell', a: lift };
    }
    // המשטח העליון (18..24): שמשה קדמית, גג, שמשה אחורית, מכסה מנוע, תא מטען
    const ws = Z.ws, rw = Z.rw;
    if (ws && d > ws[0] && d < ws[1]) {
      if (i === 18 || d < ws[0] + 0.05 || d > ws[1] - 0.025) return { to: 'shell', a: GLOSS }; // מסגרת כהה (frit)
      return { to: 'glass', a: { t: tint } };
    }
    if (rw && d > rw[0] && d < rw[1]) {
      if (ds.a && ym < S.ytop(rw[1]) - 0.012) return { to: 'shell', a: paint }; // r9-cars-a: הדופן שמתחת לשמשה, לא המסגרת שלה
      if (i === 18 || d < rw[0] + 0.03 || d > rw[1] - 0.04) return { to: 'shell', a: GLOSS };
      return { to: 'glass', a: { t: tint } };
    }
    // אזור המגבים (cowl): פלסטיק שחור בין מכסה המנוע לשמשה
    if (ws && d > ws[0] - 0.075 && d <= ws[0]) return { to: lowL ? 'shell' : 'detail', a: black };
    if (d >= S.k1 - 0.01 && (d <= S.k2 + 0.01 || S.boxy)) {
      if (kind === 'bus' && d > L - 0.25) return { to: 'shell', a: livery === 'bus' ? fixed(C.white) : paint };
      if ((feat.has('pano') || feat.has('glassRoof')) && i >= 20 && d > S.k1 + 0.1 && d < (S.boxy ? L - 0.35 : S.k2 - 0.12)) return { to: 'glass', a: { t: 2 } };
      return { to: 'shell', a: roofCol };
    }
    // ארגז פתוח (הטנדר של סבא, L0): בלי המשטח העליון — הדפנות, הרצפה והמטען ב-trim.js
    if ((feat.has('oldCargo') || feat.has('bed')) && !lowL && d > S.bed0 && d < S.bed1) return { skip: true };
    // (רק המשטח העליון של הארגז — לא הדלת האחורית הזקופה, שהשורות העליונות "נחתכות" אליה בסוף)
    if ((feat.has('tonneau') || feat.has('oldCargo') || feat.has('bed')) && d > S.k3 + 0.05 && ym > dm.tail - 0.035 && !(S.gap && d > S.bed1)) {
      if (feat.has('oldCargo')) return { to: lowL ? 'shell' : 'detail', a: lowL ? fixed(C.wood) : { c: C.wood, mr: [0, 0.8] } };
      return { to: lowL ? 'shell' : 'detail', a: lowL ? fixed(C.tonneau) : { c: C.tonneau, mr: [0, 0.7] } };
    }
    if (tone && (d < S.k0 ? d > S.recTopF + 0.05 : d < L - S.recTopR - 0.1 && ym > Math.min(dm.tail, S.topR) + 0.012)) return { to: 'shell', a: tone };
    return { to: 'shell', a: paint };
  };
}

// ---------- המעטפת ----------
function skin(S, info, B, lod, extraSt) {
  const st = stations(S, lod, extraSt);
  S.setStations(st); // מכאן הפרטים יושבים על הרשת עצמה
  const cls = makeClassifier(S, info, lod);
  const fd = lod === 0 ? doorPlan(S, info) : null; // הפאות של הדלתות: סימון זמני (8), והחיתוך — cutDoors (mesh_doors.js)
  const inDoor = (d) => fd.list.some((q) => d > q.c0 - 0.05 && d < q.c1 + 0.05);
  const AOF = (y, i, d) => {
    // הסתרה אפויה: למטה כהה יותר, בתוך הקשתות
    if (i < 2) return y < S.gc + 0.05 ? 0.35 : 0.7;
    const k0 = S.nu && S.nu.hard ? 0.86 : 0.62; // פח שטוח — הצללה עדינה, בלי קו מדומה באמצע הדלת
    let ao = k0 + (1 - k0) * smooth(S.gc, S.gc + 0.42, y);
    const af = S.archFac(d);
    if (af > 0 && i < 7 && k0 < 0.8) ao *= 1 - 0.28 * af * (1 - smooth(S.r * 1.6, S.r * 2.4, y));
    return ao;
  };
  const ORD_R = [0, 1, 2, 1, 3, 2], ORD_L = [0, 2, 1, 1, 2, 3];
  const doorA = new Map();
  loft(S, st, lod, (s, i0, i1, side, q) => {
    const d = (st[s] + st[s + 1]) / 2;
    const ym = (q[1] + q[19]) / 2, xm = Math.abs((q[0] + q[18]) / 2);
    const c = cls(d, i0, ym, xm, side > 0);
    if (c.skip) return;
    const tgt = c.to === 'glass' ? B.glass : c.to === 'detail' ? B.detail : B.shell;
    let a = c.a || {};
    if (fd && i0 >= 2 && i0 <= (S.nu && S.nu.winTop ? 14 : 15) && tgt !== B.detail && inDoor(d)) {
      // מטמון של עותק עם g (הדלת) — בלי הקצאה לכל פאה
      let m = doorA.get(a); if (!m) { m = { ...a, g: 8 }; doorA.set(a, m); }
      a = m;
    }
    // a=(s,i) b=(s,i+1) c=(s+1,i) d=(s+1,i+1); ימין — a,b,c / b,d,c (נורמל החוצה), שמאל — הפוך
    const order = side > 0 ? ORD_R : ORD_L;
    const sh = tgt === B.shell;
    for (let t = 0; t < 6; t++) {
      const k = order[t], w = k * 6;
      const x = q[w], y = q[w + 1], z = q[w + 2];
      tgt.vert(x, y, z, q[w + 3], q[w + 4], q[w + 5], a, z * 6, y * 6 + x * 6, sh ? AOF(y, i0, st[s + (k >> 1)]) : undefined);
    }
  });
  // שדות הגובה (חצי ימני, מהמשולשים של המעטפת): חזית / אחור / צד / למעלה
  const parts = [B.shell, B.glass], n = parts.reduce((k, b) => k + b.n, 0), pos = new Float32Array(n * 9);
  let m = 0;
  for (const b of parts) for (let i = 0; i + 2 < b.n; i += 3) {
    const o = i * 3, p = b._pos;
    if (p[o] + p[o + 3] + p[o + 6] < 0) continue; // רק הצד הימני
    for (let k = 0; k < 9; k++) pos[m * 3 + k] = p[o + k];
    m += 3;
  }
  const zc = Math.min(0.9, S.L * 0.3), hz = S.L / 2;
  let ff, fr, fs2, ft;
  S.field = {
    front: (x, y) => (ff || (ff = meshField(pos, m, 0, 1, 2, -1, 0.08, (P, a) => Math.min(P[a + 2], P[a + 5], P[a + 8]) < -hz + zc)))(x, y),
    rear: (x, y) => (fr || (fr = meshField(pos, m, 0, 1, 2, 1, 0.08, (P, a) => Math.max(P[a + 2], P[a + 5], P[a + 8]) > hz - zc)))(x, y),
    side: (z, y) => (fs2 || (fs2 = meshField(pos, m, 2, 1, 0, 1, 0.12)))(z, y),
    top: (z, x) => (ft || (ft = meshField(pos, m, 2, 0, 1, 1, 0.12)))(z, x),
  };
  return st;
}

// ---------- הכניסה: בונה הכול לדגם ----------
// מטמון לפי דגם ורמה: כל דגם נבנה פעם אחת ומשותף לכל המופעים (index.js מוסיף לו glowGeo/wheelGeo — גם הם פעם אחת)
const CACHE = new Map();
export function buildCar(info, lod = false) {
  const level = lod === true ? 2 : lod === false || lod == null ? 0 : Math.max(0, Math.min(2, lod | 0));
  if (info.tune) return buildCarNow(info, level); // רכב עם שדרוגים (tune.js · styled): שלו בלבד, בלי המטמון המשותף
  const key = info.id + ':' + level;
  const hit = CACHE.get(key);
  if (hit) return hit;
  const out = buildCarNow(info, level);
  CACHE.set(key, out);
  return out;
}
/** ב-Worker: המערכים הועברו לחוט הראשי, ולכן הדגם הבא באותו סוג נבנה מחדש (photo.js מבקש אותו רכב יותר מפעם אחת) */
export const forgetCar = (id, lod) => CACHE.delete(id + ':' + (lod === true ? 2 : lod | 0));
const buildForm = (info, level) => (info.form === 'tractor' ? buildTractor : buildMoto)(info, level);
function buildCarNow(info, level) {
  if (info.form) {
    // דו־גלגלי / טרקטורון (mesh_moto.js)
    const out = buildForm(info, level);
    if (!LOOK.has(info.id)) LOOK.set(info.id, motoLook(info, out.seat));
    return out;
  }
  const out = buildLevel(info, level);
  if (level === 0 && !LOOK.has(info.id)) LOOK.set(info.id, lookData(out.S, info, out.door));
  if (level === 0 && info.kind === 'car') { const lk = LOOK.get(info.id); if (lk && !lk.places) lk.places = measure(out.shell, out.glass, lk, out.lights); } // r9-mygarage: איפה יש מקום למדבקות, על הפח עצמו
  return out;
}

// ---- ספקים ל-geo.js / look.js (עובדים גם כשהגאומטריה הקרובה נבנתה ב-Worker) ----
// נתוני המראה לחומרים: צורה + פריסת דלתות בלבד (זול, בלי גאומטריה)
setLookProvider((type) => {
  const info = mkInfo(type);
  if (!info || info.kind === 'boat') return null;
  if (info.form) return motoLook(info, buildForm(info, 2).seat);
  if (info.kind === 'truck') {
    const S = makeShape(info.d, info.ds, info.kind);
    return lookData(S, info, null);
  }
  const S = makeShape(info.d, info.ds, info.kind);
  return lookData(S, info, frontDoor(S, info));
});
// רמת הביניים: נבנית בזמן פנוי בפעם הראשונה שצריך אותה (עד אז — null, והרכב נשאר בגאומטריה הקרובה)
const L1S = new Map(), L1Q = new Set();
// הגאומטריה של רמת הביניים (רצה גם ב-Worker — core/interior_jobs.js 'vehicle.l1'); null — לסירות אין
export function buildL1(type) {
  const info = mkInfo(type);
  if (!info || info.kind === 'boat') return null;
  const G = buildCar(info, 1);
  const style = info.ds.rim || (info.kind !== 'car' ? 'truck' : 'alloy');
  return { shell: G.shell, glass: G.glass, detail: G.detail, lights: G.lights, wheel: buildWheel(info.r, info.tw, style, 1, info) };
}
let l1Job = null; // (type) → הבטחה לתוצאה מה-Worker (vehicles/index.js); בלי — כאן, בזמן פנוי (עד 100 מ"ש במחשב חלש)
export function setL1Job(fn) { l1Job = fn; }
function takeL1(type, set) {
  if (!set) { L1S.set(type, null); return; }
  for (const k of Object.keys(set)) if (set[k]) set[k].userData.tcL1 = true;
  L1S.set(type, set);
}
setL1Provider((type) => {
  const hit = L1S.get(type);
  if (hit !== undefined) return hit;
  if (!L1Q.has(type)) {
    L1Q.add(type);
    const here = () => takeL1(type, buildL1(type));
    if (l1Job) l1Job(type).then((set) => takeL1(type, set), here);
    else if (typeof requestIdleCallback === 'function') requestIdleCallback(here, { timeout: 1500 });
    else here();
  }
  return null;
});

// גודל התחלתי לבונים לפי הרמה (קודקודים) — כמעט בלי הגדלות והעתקות
const CAPS = [[20000, 3600, 11000, 2400], [5600, 700, 64, 300], [2400, 300, 16, 120]];
const builders = (level) => { const c = CAPS[level]; return { shell: new GeoBuilder(c[0]), glass: new GeoBuilder(c[1]), detail: new GeoBuilder(c[2]), lights: new GeoBuilder(c[3]) }; };

const TRIM = { patch, edgeOf };
// הקבינה של משאית — צורה משלה; התיבה / המשטח בנפרד (trim.js)
function cabOf(info) {
  const dm = info.d, cabL = dm.hood + dm.ws + dm.roof + 0.1, cH = dm.cabH || dm.H; // קבינה נמוכה מהרכב: מעליה גג גבוה / מסיט רוח (trim_trucks.js)
  const pad = dm.pad || 0; // pad — פגוש ארוך לפני הקבינה (looks_b.js)
  const cd = { ...dm, W: dm.cabW || dm.W, of: dm.of - pad, seat: dm.seat && dm.seat - pad, H: cH, L: cabL, trunk: 0.05, rw: 0.02, tail: cH - 0.1, wb: 50 }, cds = { ...info.ds, zr: Math.min(0.08, 0.15 / cabL), pr: 6 };
  return { Sc: makeShape(cd, cds, info.kind), cab: { ...info, d: cd, ds: cds, doors: null, cabOnly: true }, cabL, pad };
}
function buildLevel(info, level) {
  const B = builders(level);
  const glows = [];
  const dm = info.d, ds = info.ds;
  let S, hinge = null;
  if (info.kind === 'truck') {
    // קבינה בלבד בלופט; התיבה/המשטח בנפרד (trim.js)
    const { Sc, cab, cabL, pad } = cabOf(info);
    const full = makeShape(dm, ds, info.kind);
    const offZ = (cabL - dm.L) / 2 + pad;
    const sub = builders(Math.max(1, level));
    const g0 = glows.length;
    const lay = level ? null : doorPlan(Sc, cab);
    const hull = hullB(Sc, cab, sub, glows, level); // ds.hull — קבינה שלמה משלה
    if (!hull) skin(Sc, cab, sub, level, [...(dm.cabWin ? [dm.cabWin] : []), ...(lay ? lay.list.flatMap((q) => [q.c0, q.c1]) : [])]);
    if (ds.cab) heavyCab(Sc, cab, sub, glows, surf(Sc), level);
    if (level === 0) { if (!hull) carTrim(Sc, cab, sub, glows, surf(Sc), 0); extraB('cab', Sc, cab, sub, glows, 0); const nTrim = nowAt(sub), K = buildCabin(Sc, cab, sub); tuneParts(Sc, cab, sub, glows, surf(Sc), TRIM); finishDoors(Sc, cab, sub, nTrim, K); } else if (!hull) { lodTrim(Sc, cab, sub, glows, level); extraB('cab', Sc, cab, sub, glows, level); }
    for (const k of Object.keys(sub)) sub[k].translate(0, 0, offZ);
    for (let i = g0; i < glows.length; i++) glows[i].p[2] += offZ;
    if (glows.ex) for (const e of glows.ex) e[2] += offZ;
    for (const k of Object.keys(sub)) { B[k].append(sub[k]); sub[k].release(); }
    S = full;
    hinge = hingesOf(Sc, cab, dm.L / 2 - pad);
    if (hinge) hinge.t = trunkInfo(full, info);
    if (backB(S, info, B, glows, level)) void 0; else if (level === 0) truckBack(S, info, B, glows); else truckBackLod(info, B, glows, level);
    extraB('body', S, info, B, glows, level);
    const n0 = B.lights.n;
    truckSigns(info, B, level);
    if (lay) for (let i = n0; i < B.lights.n; i += 3) { // הסמל שעל דלת הקבינה נפתח איתה
      const p = B.lights._pos, d = (p[i * 3 + 2] + p[i * 3 + 5] + p[i * 3 + 8]) / 3 + dm.L / 2 - pad, y = (p[i * 3 + 1] + p[i * 3 + 4] + p[i * 3 + 7]) / 3;
      if (d > lay.front.c0 && d < lay.front.c1 && y > lay.y0 && y < dm.belt) for (let j = 0; j < 3; j++) B.lights._grp[i + j] += p[i * 3] < 0 ? 100 : 200;
    }
    if (level === 0) finishTrunk(full, info, B, null);
  } else {
    S = makeShape(dm, ds, info.kind);
    const lay = doorLayout(S, info, level);
    const hull = hullB(S, info, B, glows, level); // looks_b.js: ds.hull — גוף משלו, במקום הלופט והפרטים
    if (!hull) skin(S, info, B, level, lay.stations);
    if (level === 0) {
      if (!hull) carTrim(S, info, B, glows, surf(S), 0);
      extraB('car', S, info, B, glows, 0);
      const nTrim = nowAt(B);
      const K = buildCabin(S, info, B);
      tuneParts(S, info, B, glows, surf(S), TRIM);
      finishDoors(S, info, B, nTrim, K);
      K.from = nTrim.detail; finishTrunk(S, info, B, K);
    } else if (!hull) { lodTrim(S, info, B, glows, level); extraB('car', S, info, B, glows, level); }
  }
  const r = dm.wd / 2;
  const wx = dm.W / 2 - info.tw / 2 - 0.02 + (ds.pt || 0.3) * 0.02;
  const wheels = [];
  const hb = (info.tandem || 0) / 2; // סרן אחורי כפול (משאית מכולות)
  for (const [z, front] of hb ? [[info.zF, true], [info.zR - hb, false], [info.zR + hb, false]] : [[info.zF, true], [info.zR, false]]) for (const sx of [-1, 1]) wheels.push({ x: sx * wx, y: r, z, r, front, left: sx < 0 });
  if (level === 0 && info.kind === 'car') calipers(B.detail, { ...info, xw: wx }, ds.rim || 'alloy', info.tune && info.tune.pf ? info.tune.pf.b : 0);
  S.field = null; // רק לבנייה: הפונקציות שלו מחזיקות את כל מאגרי הבנייה (~1.3 מ"ב לדגם), ו-S נשאר במטמון
  const out = {
    shell: B.shell.build('paint'), glass: B.glass.build('plain'), detail: B.detail.build('detail'), lights: lightsGeo(B.lights),
    glows, wheels, S, door: info.kind === 'car' ? frontDoor(S, info) : null, hinge: info.kind === 'truck' ? hinge : hingesOf(S, info),
    flame: level === 0 && glows.ex ? buildFlame(glows.ex) : null,
  };
  for (const k of Object.keys(B)) B[k].release();
  return out;
}

// דו־גלגלי: המושב (לזיהוי יוסף על האוכף), בלי מרווחי פחים
function motoLook(info, seat) {
  const s = seat || [info.d.gc + 0.7, 0];
  return { seat: [0, s[0], s[1]], gapsSide: [], gapsTop: [], arches: [[info.zF, info.r + 0.03], [info.zR, info.r + 0.03]], L: info.len, W: info.w, H: info.h, belt: info.d.belt, gc: info.d.gc };
}

const cabLines = (info) => { const { Sc, cab, pad } = cabOf(info); return boxGaps(doorPlan(Sc, cab), (d) => d + pad - info.d.L / 2, info.d.belt); };

// נתוני המראה לחומרים (geo.js LOOK): מושב הנהג (כמו seat() ב-index.js), הקשתות, מרווחי הפחים
function lookData(S, info, door) {
  const dm = info.d, L = info.len;
  const d = door ? (door[0] + door[1]) / 2 + 0.1 : info.kind === 'car' ? dm.hood + dm.ws * 0.6 + 0.5 : dm.seat || 1.0;
  const big = info.kind !== 'car' || info.h > 2.2;
  const seat = [-info.w * 0.22, big ? Math.max(0.6, dm.gc + 0.75) : dm.gc + 0.1, d - L / 2];
  const lay = info.kind === 'truck' ? { gapsSide: info.ds.cab && dm.hood < 0.5 && !((info.ds.doors || 2) >= 4) ? cabGaps(info) : cabLines(info), gapsTop: [] } : doorLayout(S, info);
  return { seat, gapsSide: lay.gapsSide, gapsTop: lay.gapsTop, arches: S.AX.map((d) => [d - L / 2, S.ra]), L, W: info.w, H: info.h, belt: dm.belt, gc: dm.gc, bands: liveryBands(S, info), mono: (info.ds.own && info.ds.own.mono) || 0 };
}

// רשת הפנסים + UV (הלוחיות לוקחות את התא שלהן מהאטלס)
export function lightsGeo(b) {
  const g = b.build('detail');
  g.setAttribute('uv', new THREE.BufferAttribute(b.uv.slice(), 2));
  return g;
}

// ---------- להבת ניטרו: שני חרוטים מקוננים לכל פליטה (חיצוני כתום, ליבה כחלחלה) ----------
// aT — 0 בפתח הפליטה, 1 בקצה; aL — 0 חיצוני, 1 ליבה. הצבע והדעיכה בשיידר (materials.flameMaterial).
export function buildFlame(ex0) {
  const ex = [];
  for (const e of [...ex0].sort((a, b) => a[0] - b[0])) {
    const last = ex[ex.length - 1];
    if (last && Math.abs(e[0] - last[0] / last[4]) < 0.12) { last[0] += e[0]; last[4]++; last[3] = 1; } else ex.push([e[0], e[1], e[2], e[3], 1]);
  }
  for (const e of ex) e[0] /= e[4];
  const P = [], T = [], Ly = [], I = [];
  for (const [x, y, z, k] of ex) {
    for (const [layer, r, len, seg] of [[0, 0.085 * k, 0.95 * k, 10], [1, 0.042 * k, 0.5 * k, 8]]) {
      const rings = 5, base = P.length / 3;
      for (let i = 0; i <= rings; i++) {
        const t = i / rings, rr = r * (1 - t) ** 0.8 * (0.7 + 0.6 * Math.sin(Math.min(1, t * 2.2 + 0.25) * Math.PI * 0.5));
        for (let j = 0; j < seg; j++) {
          const a = (j / seg) * Math.PI * 2;
          P.push(x + Math.cos(a) * rr, y + Math.sin(a) * rr, z + t * len); T.push(t); Ly.push(layer);
        }
      }
      for (let i = 0; i < rings; i++) for (let j = 0; j < seg; j++) {
        const a = base + i * seg + j, b = base + i * seg + ((j + 1) % seg), c = a + seg, d = b + seg;
        I.push(a, c, b, b, c, d);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('aT', new THREE.Float32BufferAttribute(T, 1));
  g.setAttribute('aL', new THREE.Float32BufferAttribute(Ly, 1));
  g.setIndex(I);
  g.computeBoundingSphere();
  return g;
}

// ---------- גאומטריית ההבזקים (glow) ----------
// כל הבזק: ריבוע שפונה למצלמה; ובנוסף שתי "אלומות" על הקרקע לפני הפנסים (aFlat=1)
export function buildGlow(glows, info) {
  const P = [], CR = [], G = [], SZ = [], CL = [], FL = [], DR = [];
  const quad = [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]];
  const col = new THREE.Color(), lamp = (info && info.tune && LAMP_LOOK[info.tune.lamps] && LAMP_LOOK[info.tune.lamps].glow) || null; // פנסים צבעוניים של המוסך
  for (const g of glows) {
    col.set(lamp && g.g === LG.head ? lamp : g.col);
    for (const [cx, cy] of quad) {
      P.push(g.p[0], g.p[1], g.p[2]); CR.push(cx, cy); G.push(g.g); SZ.push(g.size); CL.push(col.r, col.g, col.b); FL.push(g.omni ? 2 : 0); DR.push(g.n[0], g.n[1], g.n[2]);
    }
  }
  if (info && info.kind !== 'boat') {
    const L = info.len, W = info.w, bike = info.form === 'bike'; // bike — הצל והאלומה לא נוטים איתו (materials.js · onRoad)
    // צל מגע (ראשון — מתחת לאלומות): הרכב "יושב" על הכביש גם ב-low ובצל
    for (const [cx, cy] of quad) { P.push(0, 0.03, 0); CR.push(cx, cy); G.push(0); SZ.push(1); CL.push(0, 0, 0); FL.push(bike ? 4 : 3); DR.push(W * (info.form === 'bike' ? 0.42 : 0.62), L * 0.545, 0); }
    col.set(lamp || '#fff0d8');
    const len = info.kind === 'car' ? 16 : 18;
    for (const sx of [-0.28, 0.28]) {
      for (const [cx, cy] of [[-1, 0], [1, 0], [1, 1], [-1, 0], [1, 1], [-1, 1]]) {
        P.push(sx * W, 0.03, -L / 2 - 0.3); CR.push(cx, cy); G.push(LG.head); SZ.push(W * 0.55); CL.push(col.r, col.g, col.b); FL.push(bike ? 1.25 : 1); DR.push(sx * 1.5, 0, -len);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('aCorner', new THREE.Float32BufferAttribute(CR, 2));
  g.setAttribute('aGrp', new THREE.Float32BufferAttribute(G, 1));
  g.setAttribute('aSize', new THREE.Float32BufferAttribute(SZ, 1));
  g.setAttribute('aCol', new THREE.Float32BufferAttribute(CL, 3));
  g.setAttribute('aFlat', new THREE.Float32BufferAttribute(FL, 1));
  g.setAttribute('aDir', new THREE.Float32BufferAttribute(DR, 3));
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1, -4), 22);
  return g;
}
