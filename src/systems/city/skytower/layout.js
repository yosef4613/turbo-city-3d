// מגדל הרקיע — הפריסה המשותפת (בלי three): המחולל (tools/worldgen/skytower.mjs) והציור (skytower/index.js) קוראים
// מאותו מקום, כך שהנתונים בעולם (בניינים, כיכר, עצים, פנסים, POI) והגאומטריה תמיד תואמים.
// המגרש: גוש 191 במרכז העסקים (בין רחוב העמק, האומנים, הנחושת והירדן), דרומית־מזרחית לכיכר העיר.
// מערכת צירים מקומית של הגוש (הרשת נוטה ~3.2°): v — מזרחה לרוחב הגוש, s — דרומה לאורכו. (0,0) — מרכז הגוש.
//   צפון: המגדל (תוכנית Y, שלוש כנפיים סביב ליבה, נסיגות בספירלה, צריח)
//   דרום: אגם המזרקות, טיילת, גשר הולכי רגל, ומבני "השוק" הנמוכים משני צדי האגם; בקצה הדרומי — נקודת התצפית.

export const SKY = {
  block: 191,
  C: [2158.4, 1841.2],          // מרכז הגוש
  ang: 0.0555,                  // נטיית הרשת (רדיאנים)
  lotV: 38.5, lotS: 78,         // חצי רוחב / חצי אורך המגרש (בתוך המדרכות)
  // המגדל
  T: [0, -36],                  // מרכז המגדל (v, s)
  W: 14,                        // רוחב כנף
  L0: 34, Lmin: 11,             // אורך כנף (מהמרכז) בבסיס / בראש הנסיגות
  nose: 0.42,                   // עומק "האף" המעוגל של הכנף (חלק מ-W)
  tiers: 27,                    // מספר הנסיגות
  Hb: 312,                      // גובה ראש הנסיגות (מעל הקרקע)
  core: [[8.2, 40], [6.4, 30], [4.8, 24]], // גלילי הליבה מעל הנסיגות: [רדיוס, גובה]
  spire: [3.0, 0.25, 78],       // הצריח: רדיוס תחתון, עליון, גובה
  // האגם
  lake: { v: 22, s0: -8, s1: 70, r: 11 },
  bridgeS: 36,                  // גשר הולכי הרגל (לרוחב האגם)
  view: [0, 75],                // נקודת התצפית (קצה דרומי של הטיילת)
};
SKY.H = SKY.Hb + SKY.core.reduce((a, c) => a + c[1], 0) + SKY.spire[2]; // הגובה הכולל (~484 מ')

const ca = Math.cos(SKY.ang), sa = Math.sin(SKY.ang);
// (v, s) → [x, z]
export function toWorld(v, s) { return [SKY.C[0] + v * ca + s * sa, SKY.C[1] - v * sa + s * ca]; }
// [x, z] → (v, s)
export function toLocal(x, z) { const dx = x - SKY.C[0], dz = z - SKY.C[1]; return [dx * ca - dz * sa, dx * sa + dz * ca]; }
// כיוון מקומי (dv, ds) → heading של העולם (0 צפון, עם כיוון השעון)
export function headingOf(dv, ds) {
  const fx = dv * ca + ds * sa, fz = -dv * sa + ds * ca;
  let h = Math.atan2(fx, -fz) % (Math.PI * 2); if (h < 0) h += Math.PI * 2;
  return Math.round(h * 1000) / 1000;
}
const R1 = (p) => [Math.round(p[0] * 10) / 10, Math.round(p[1] * 10) / 10];
const rectL = (v0, v1, s0, s1) => [toWorld(v0, s0), toWorld(v1, s0), toWorld(v1, s1), toWorld(v0, s1)].map(R1);

// ---------- תוכנית ה-Y ----------
// כנף i: כיוון מקומי — 0 צפונה (‎-s), 1 ו-2 ב-±120° (דרום־מזרח, דרום־מערב — פונות אל האגם)
export function wingDir(i) { const a = Math.PI + (i * Math.PI * 2) / 3; return [Math.sin(a), Math.cos(a)]; } // (dv, ds)
// אורכי הכנפיים בכל נסיגה: הכנף k%3 מתקצרת בנסיגה k (ספירלה כלפי מעלה)
export function wingLengths() {
  const out = [[SKY.L0, SKY.L0, SKY.L0]];
  const L = [SKY.L0, SKY.L0, SKY.L0];
  for (let k = 1; k < SKY.tiers; k++) {
    const x = k / (SKY.tiers - 1);
    L[k % 3] = SKY.Lmin + (SKY.L0 - SKY.Lmin) * Math.pow(1 - x, 1.1);
    out.push(L.slice());
  }
  return out;
}
export function tierY(k) { return (SKY.Hb * k) / SKY.tiers; }
// קצה הכנף בנקודה v' לרוחבה (‎-W/2..W/2): u = L − d + d·√(1−(2v'/W)²)
const NOSE_N = 8;
export function noseU(L, vv) { const d = SKY.W * SKY.nose, q = (2 * vv) / SKY.W; return L - d + d * Math.sqrt(Math.max(0, 1 - q * q)); }
// הנקודות של כנף אחת (u לאורכה, v' לרוחבה) → מקומי
function wingPt(i, u, vv) { const [dv, ds] = wingDir(i); return [SKY.T[0] + dv * u - ds * vv, SKY.T[1] + ds * u + dv * vv]; }
// קו המתאר של ה-Y (מקומי, נגד כיוון השעון במבט מלמעלה כשהוא עובר ל-[x,z]): לכל כנף — פינה פנימית, צד, אף (NOSE_N), צד
export function yOutline(L) {
  const W = SKY.W, uIn = W / (2 * Math.sqrt(3)), d = W * SKY.nose;
  const pts = [];
  // הצד ‎+W/2 של כנף i גובל בכנף i−1, והצד ‎−W/2 — בכנף i+1: לכן הסדר 0, 2, 1
  for (const i of [0, 2, 1]) {
    pts.push(wingPt(i, uIn, -W / 2));                // הפינה הפנימית (בין כנף i לכנף i+1)
    pts.push(wingPt(i, L[i] - d, -W / 2));
    for (let j = 1; j < NOSE_N; j++) { const vv = -W / 2 + (W * j) / NOSE_N; pts.push(wingPt(i, noseU(L[i], vv), vv)); }
    pts.push(wingPt(i, L[i] - d, W / 2));
  }
  return pts;
}
// המדף שנוצר כשכנף i מתקצרת מ-La ל-Lb: זוגות נקודות [חיצונית, פנימית] לרוחב הכנף (מקומי)
export function ledgePairs(i, La, Lb) {
  const W = SKY.W, d = W * SKY.nose, out = [];
  out.push([wingPt(i, La - d, -W / 2), wingPt(i, Lb - d, -W / 2)]);
  for (let j = 1; j < NOSE_N; j++) { const vv = -W / 2 + (W * j) / NOSE_N; out.push([wingPt(i, noseU(La, vv), vv), wingPt(i, noseU(Lb, vv), vv)]); }
  out.push([wingPt(i, La - d, W / 2), wingPt(i, Lb - d, W / 2)]);
  return out;
}

// ---------- האגם ----------
export function lakeRing(pad = 0, n = 6) {
  const { v, s0, s1, r } = SKY.lake;
  const V = v + pad, S0 = s0 - pad, S1 = s1 + pad, R = r + pad;
  const out = [];
  const corner = (cv, cs, a0) => { for (let j = 0; j <= n; j++) { const a = a0 + (j / n) * (Math.PI / 2); out.push([cv + Math.cos(a) * R, cs + Math.sin(a) * R]); } };
  corner(V - R, S1 - R, 0);               // דרום־מזרח
  corner(-V + R, S1 - R, Math.PI / 2);    // דרום־מערב
  corner(-V + R, S0 + R, Math.PI);        // צפון־מערב
  corner(V - R, S0 + R, Math.PI * 1.5);   // צפון־מזרח
  return out;
}
export function inLake(v, s, pad = 0) {
  const { v: V, s0, s1, r } = SKY.lake;
  const A = V + pad, B0 = s0 - pad, B1 = s1 + pad, R = r + pad;
  if (Math.abs(v) > A || s < B0 || s > B1) return false;
  const cv = Math.abs(v) - (A - R), cs = s < B0 + R ? B0 + R - s : s > B1 - R ? s - (B1 - R) : 0;
  return cv <= 0 || cs <= 0 || cv * cv + cs * cs <= R * R;
}

// ---------- הסילונים: שורה מרכזית, שתי קשתות, טבעת ----------
export function jets() {
  const out = [];
  const mid = (SKY.lake.s0 + SKY.lake.s1) / 2;
  for (let k = 0; k < 20; k++) out.push({ g: 0, v: 0, s: SKY.lake.s0 + 7 + k * 3.2, dir: [0, 0], i: k / 19 });
  for (const side of [-1, 1]) for (let k = 0; k < 16; k++) {
    const t = -1.25 + (2.5 * k) / 15;
    const v = side * 14 * Math.cos(t), s = mid + 30 * Math.sin(t);
    out.push({ g: 1, v, s, dir: [side * Math.cos(t), Math.sin(t) * 0.4], i: k / 15, side });
  }
  for (let k = 0; k < 12; k++) {
    const a = (k / 12) * Math.PI * 2;
    out.push({ g: 2, v: Math.cos(a) * 6.5, s: mid + Math.sin(a) * 6.5, dir: [Math.cos(a), Math.sin(a)], i: k / 12 });
  }
  return out;
}

// ---------- המבנים בנתוני העולם (המזהים של 8 הבניינים בגוש נשמרים) ----------
// 1282 — המגדל; 1286 — ביתן המבקרים (צפון־מזרח); השאר — מבני השוק משני צדי האגם
export function siteBuildings() {
  const base = yOutline([SKY.L0, SKY.L0, SKY.L0]);
  // לנתונים: המתאר בלי נקודות האף הפנימיות (מצולע פשוט ~15 נקודות) — המפה, ההתנגשות של הדמויות והמסכות
  const simp = base.filter((_, j) => { const m = j % (NOSE_N + 2); return m === 0 || m === 1 || m === NOSE_N + 1 || m === (NOSE_N >> 1) + 1; });
  const souk = (side, s0, s1, h) => ({ poly: side < 0 ? rectL(-SKY.lotV + 0.5, -27, s0, s1) : rectL(27, SKY.lotV - 0.5, s0, s1), h, floors: Math.round(h / 4.2), style: 'souk', use: 'commercial', side });
  return {
    1282: { poly: simp.map((p) => R1(toWorld(p[0], p[1]))), h: SKY.H, floors: 163, style: 'skytower', use: 'landmark', poi: 'sky_tower' },
    1286: { poly: rectL(22, SKY.lotV - 0.5, -SKY.lotS + 1, -57), h: 9, floors: 2, style: 'skylobby', use: 'landmark' },
    1283: souk(-1, -6, 18, 12.5), 1284: souk(-1, 21, 45, 15.5), 1285: souk(-1, 48, 72, 12.5),
    1294: souk(1, -6, 18, 12.5), 1317: souk(1, 21, 45, 15.5), 1318: souk(1, 48, 72, 12.5),
  };
}
// הכיכר (אבן) — כל המגרש; האגם והמגדל מצוירים מעליה
export function plazaPoly() { return rectL(-SKY.lotV, SKY.lotV, -SKY.lotS, SKY.lotS + 1).map(R1); }
// הדקלים והפנסים (props) — על הטיילות
export function sitePalms() {
  const out = [];
  for (const side of [-1, 1]) for (let s = -2; s <= 68; s += 10) out.push(toWorld(side * 23.8, s));
  for (let v = -18; v <= 18; v += 9) out.push(toWorld(v, 77.5));
  for (const side of [-1, 1]) out.push(toWorld(side * 12, -14), toWorld(side * 30, -44));
  return out.map((p) => [...R1(p), 'palm']);
}
export function siteLamps() {
  const out = [];
  for (const side of [-1, 1]) for (let s = 3; s <= 63; s += 10) { const [x, z] = toWorld(side * 23.6, s); out.push([Math.round(x * 10) / 10, Math.round(z * 10) / 10, headingOf(-side, 0)]); }
  for (const v of [-13.5, 13.5]) { const [x, z] = toWorld(v, 72); out.push([Math.round(x * 10) / 10, Math.round(z * 10) / 10, headingOf(0, -1)]); }
  for (const v of [-16, 16]) { const [x, z] = toWorld(v, -11); out.push([Math.round(x * 10) / 10, Math.round(z * 10) / 10, headingOf(0, 1)]); }
  return out;
}
export function sitePoi() {
  const [x, z] = toWorld(SKY.view[0], SKY.view[1] + 4);
  return { id: 'sky_tower', kind: 'place', name: 'מגדל הרקיע', x: Math.round(x * 10) / 10, z: Math.round(z * 10) / 10, heading: headingOf(0, -1), building: 1282 };
}
// בתוך המגרש (מקומי, עם שוליים)
export function inLot(x, z, pad = 0) { const [v, s] = toLocal(x, z); return Math.abs(v) < SKY.lotV - pad && Math.abs(s) < SKY.lotS - pad; }

// ================= שלב 2: בנייני ציון נוספים (שמות בדויים) =================
// lm — מפתח יציב בנתונים (b.lm), כדי שהרצה חוזרת של המחולל תעדכן במקום ולא תוסיף שוב (מזהים חדשים — בסוף המערך).
const ring = (cx, cz, r, n, a0 = 0) => Array.from({ length: n }, (_, k) => { const a = a0 + (k / n) * Math.PI * 2; return R1([cx + Math.cos(a) * r, cz + Math.sin(a) * r]); });
export const EXTRA = {
  // מגדלי התאומים עם גשר השמיים — גוש 165 (מרכז העסקים, ליד קול טורבו): שני הבניינים שהיו בגוש מקבלים את הצורה
  twins: { block: 165, ids: [1118, 1126], M: [1650, 1316], ang: 0.06, gap: 21, R: 13, H: 262, bridgeY: 118, name: 'מגדלי התאומים' },
  // כיפת הזכוכית של מוזיאון המדע — בצפון פארק העיר
  dome: { lm: 'dome', C: [2700, 1566], R: 30, drum: 7, name: 'מוזיאון המדע' },
  // הגלגל הענק בטיילת — על רצועת החוף, המישור שלו לאורך החוף
  wheel: { lm: 'wheel', C: [880, 1452], D: 64, hub: 38, ang: 0.08, name: 'גלגל הטיילת' },
  // מלון המפרש — על אי קטן בים מול החוף, עם גשר אל הטיילת (לא בנתוני הבניינים: הוא במים)
  sail: { C: [778, 1700], islandR: 30, H: 168, shore: [905, 1704], name: 'מלון המפרש' },
};
export function twinCenters() {
  const { M, ang, gap } = EXTRA.twins, ca2 = Math.cos(ang), sa2 = Math.sin(ang);
  return [-1, 1].map((k) => [M[0] + k * gap * ca2, M[1] - k * gap * sa2]);
}
// תוכנית כוכב של 8 קצוות (שני ריבועים בזווית 45°) — לכל מגדל
export function starPlan(cx, cz, R, rot = 0) {
  const ri = R * Math.cos(Math.PI / 4) / Math.cos(Math.PI / 8);
  return Array.from({ length: 16 }, (_, k) => { const a = rot + (k * Math.PI) / 8, r = k % 2 ? ri : R; return [cx + Math.cos(a) * r, cz + Math.sin(a) * r]; });
}
export function extraBuildings() {
  const out = [];
  const [A, B] = twinCenters();
  EXTRA.twins.ids.forEach((id, i) => { const c = i ? B : A; out.push({ id, poly: ring(c[0], c[1], EXTRA.twins.R + 0.5, 8, Math.PI / 8), h: EXTRA.twins.H, floors: 88, style: 'twin', use: 'office' }); });
  const d = EXTRA.dome;
  out.push({ lm: 'dome', poly: ring(d.C[0], d.C[1], d.R + 1, 12), h: d.R + d.drum, floors: 3, style: 'dome', use: 'civic', district: 'suburbs' });
  const w = EXTRA.wheel, ca2 = Math.cos(w.ang), sa2 = Math.sin(w.ang);
  // הבסיס: 14 (לרוחב, מזרח־מערב) × 22 (לאורך החוף)
  const P = (u, v) => R1([w.C[0] + u * ca2 - v * sa2, w.C[1] + u * sa2 + v * ca2]);
  out.push({ lm: 'wheel', poly: [P(-7, -11), P(7, -11), P(7, 11), P(-7, 11)], h: w.hub + w.D / 2 + 2, floors: 1, style: 'wheel', use: 'landmark', district: 'marina' });
  return out;
}
// המקומות (מפה, מיני־מפה, טלפון): נקודה ליד כביש, מול בניין הציון
export const EXTRA_POI = [
  { id: 'twin_towers', name: 'מגדלי התאומים', at: [1649, 1268], face: [1650, 1316] },
  { id: 'science_museum', name: 'מוזיאון המדע', at: [2697, 1478], face: [2700, 1566] },
  { id: 'beach_wheel', name: 'גלגל הטיילת', at: [897, 1452], face: [880, 1452] },
  { id: 'sail_hotel', name: 'מלון המפרש', at: [918, 1704], face: [778, 1700] },
];

// ---------- מנחת המסוקים (r5-fly) ----------
// מנחת מגדל הרקיע: דיסק שבולט מהכנף הצפונית של המגדל (skytower/layout.js), בגובה נסיגה 13 (~150 מ'). בלי three — גם המנחתים וגם הציור קוראים מכאן.

const WING = 0, TIER = 13;
const [dv, ds] = wingDir(WING), L = wingLengths()[TIER][WING];
export const SKYPAD_R = 11;
const U = L + SKYPAD_R + 6;
const [X, Z] = toWorld(SKY.T[0] + dv * U, SKY.T[1] + ds * U);
const [WX, WZ] = toWorld(SKY.T[0] + dv * L, SKY.T[1] + ds * L); // קצה הכנף — משם המעבר אל המנחת
export const SKYPAD = { x: X, z: Z, r: SKYPAD_R, rise: tierY(TIER), wall: { x: WX, z: WZ }, heading: headingOf(dv, ds), dir: { x: (X - WX) / Math.hypot(X - WX, Z - WZ), z: (Z - WZ) / Math.hypot(X - WX, Z - WZ) } };
// הגובה בעולם: הקרקע במרכז המגרש (כמו G0 ב-skytower/index.js) ועוד הנסיגה
export const skypadY = (H) => (H(SKY.C[0], SKY.C[1]) || 0) + 0.05 + SKYPAD.rise;
