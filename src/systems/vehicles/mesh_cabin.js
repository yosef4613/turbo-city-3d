// כלי רכב — תא הנוסעים (סבב 7; סבב 4 של גרסה 2 — "פנים לכל מה שאפשר"): נראה דרך הזכוכית הכהה־השקופה, וממצלמת הנהג (hood).
// מושבי דלי מרופדים (מרכז, תמיכות צד, צלעות תפורות, משענת ראש על מוטות), ספסל אחורי (ושורה שלישית ברכב של 7), לוח מחוונים
// קמור עם מצחייה, שני שעונים (לוח, שנתות, מחט), פתחי אוורור ומסך, הגה עם חישוק עבה, זרועות וכרית, קונסולה וידית הילוכים,
// דלתות עם משענת יד וידית, וציפוי פנימי לכל מה שמסביב לחלונות (עמודים, מסילות הגג, תקרה, מחיצת המנוע) — הגוף חד־צדדי,
// ובלי הציפוי רואים דרכו החוצה. הנהג בצד שמאל (‎-x). הנהג עצמו: צללית פשוטה של גבר (driver — בלי שינוי).
// שונות לפי הדגם: ספורט (הגה קטום, חגורות מירוץ), יוקרה (עץ ועור), חשמלית (מסך רחב, בלי שעונים), טנדר ישן (ספסל ויניל),
// מונית (מונה, עץ ריח), ניידת (מחשב וקשר), משאית/חירום (קשר עילי), אוטובוס (מכונת כרטיסים, לוח דלתות, שורות מושבים).
// buildCabin(S, info, B) — הכול לפי הצורה S (S.L, S.W, S.dA, S.dB, S.k0..k3, S.Hr, S.ytop; המרחב דרך surf(S): sideX/topY)
// והמידות info.d. הפנים → B.detail (צבע + aMR, קבוצה aGrp ≈ 1 = "בתוך התא": חומר הפרטים מוריד את השתקפות השמיים).
// השנתות והפסים המוארים → B.lights בקבוצת הלוחית (LG.plateR): צהוב ביום, מואר ברכות כשהפנסים דולקים — בלי חומר נוסף.
// הנהג → B.shell עם { c, m: 0, g: 3 } (aDoor = 3 — חומר הצבע מסתיר אותו כשאין נהג או כשיוסף ברכב; look.js). כל אדם ברכב — גבר.
// הצללה אפויה (bakeAO): בסוף הבנייה כל קודקוד של התא שולח 18 קרניים אל התא (רצפה, קירות, גג, חלונות, וקופסאות של המושבים,
// הלוח והקונסולה), והצבע שלו מוכהה לפי כמה מהן מגיעות לחלון — כך התא עמוק גם ב-low, בלי עלות בזמן ציור.
// מקום המושב — כמו seat() ב-index.js (ו-lookData ב-mesh_car.js): x = ‎-W·0.22, z לפי הדלת הקדמית, הרצפה gc+0.1 (גדול: ‎≥0.6).
// התקציב (כולל הנהג, ≤ 450): מכונית ≤ 1440 משולשים (מהם ~110 לדיפון של הדלתות הנפתחות), אוטובוס ≤ 1820; משאית/אמבולנס — השורה הקדמית בלבד (ומחיצה).
// חלקים שזזים (cockpit.js, רק ברכב של השחקן ובמבט הנהג) מסומנים ב-aGrp: CK — ההגה, המחטים, ומקום הספרות.
// CABIN_RIG — לכל דגם: הירך, ההטיה, מרכז ההגה, הרדיוס והנטייה (למשל לידיים של יוסף על ההגה).
import { cabSeatD } from './specs.js';
import { lin, LG } from './geo.js';
import { surf } from './mesh_car.js';
import { glassZones, doorPlan, markDoor } from './trim.js';
import { trunkPlan } from './trunk_plan.js';

export const CABIN_RIG = new Map();
// סימוני aGrp בתוך התא (כולם בין 0.5 ל-1.5 — "פנים" בחומר הפרטים)
export const CK = { in: 1, rim: 1.125, wheel: 1.1875, speed: 1.25, rpm: 1.3125, digits: 1.375, nav: 1.4375 }; // nav — המרובע של המסך: שם cockpit.js מציג את הניווט החי (r7-carnav)

// g: 0 — משטחים שרואים את החלונות (אור סביבה מלא); 1 (CK.in) — עומק התא (רצפה, חללים, לוחות השעונים): חומר הפרטים מוריד
// להם את אור השמיים וההשתקפות, כך שהם באמת כהים
const M = (hex, m, r, g = 0) => ({ c: lin(hex), mr: [m, r], g });
const P = (hex) => ({ c: lin(hex), m: 0, g: 3 }); // הנהג — ברשת הצבע
// הגברת הצבעים בתא סגור (lift): למשטחים הפתוחים, ולעומק התא (שם אור הסביבה חלש פי 2.6)
const GAIN = 3.4, GAIN_IN = 6;

// ---------- פלטות הפנים ----------
// seat/seatC/bol — מושב, מרכז המושב, תמיכות הצד · dash/dashTop/fas — לוח המחוונים, החלק העליון, הפנים · trim/trimC — לוחות הדלת ומרכזם
// roof — תקרה ועמודים · floor — רצפה · acc — פס עיטור · wheel — ההגה · spoke — הזרועות · lea — עור (חספוס נמוך יותר)
const PALS = {
  def: { seat: '#4b4e54', seatC: '#65696f', bol: '#3c3f44', dash: '#2a2c30', dashTop: '#33363a', fas: '#42454a', trim: '#3b3e43', trimC: '#5b5f65', roof: '#b2aea5', floor: '#26272a', acc: '#aab1b8', wheel: '#1d1f22', spoke: '#8b9198' },
  tan: { seat: '#8f7b60', seatC: '#a8926f', bol: '#6f5f4a', dash: '#2e2b28', dashTop: '#3a3531', fas: '#5a4c3d', trim: '#4a4138', trimC: '#97825f', roof: '#c3bba9', floor: '#2b2824', acc: '#b9b2a4', wheel: '#221f1c', spoke: '#8f8a80' },
  blue: { seat: '#3b4658', seatC: '#55647c', bol: '#2e3745', dash: '#26292e', dashTop: '#30343a', fas: '#3c434d', trim: '#343b46', trimC: '#4f5c70', roof: '#aeb0b2', floor: '#23252a', acc: '#a4adb8', wheel: '#1b1d21', spoke: '#89919b' },
  light: { seat: '#cdc8be', seatC: '#dfdad0', bol: '#aca69b', dash: '#33353a', dashTop: '#3d4046', fas: '#cfcac1', trim: '#8f8b84', trimC: '#d2cdc4', roof: '#d4d0c8', floor: '#37383c', acc: '#c5cbd1', wheel: '#24262a', spoke: '#b8bec4', lea: true },
  lux: { seat: '#8a5736', seatC: '#a56c45', bol: '#6c4228', dash: '#29231f', dashTop: '#352c27', fas: '#7a4a2c', trim: '#4c3325', trimC: '#96603c', roof: '#d2cabb', floor: '#33291f', acc: '#a8703e', wheel: '#271e19', spoke: '#b9b2a6', lea: true },
  sport: { seat: '#25272a', seatC: '#3b3e43', bol: '#a3261f', dash: '#1f2124', dashTop: '#2a2c30', fas: '#2f3236', trim: '#25272a', trimC: '#8e231d', roof: '#3b3d41', floor: '#1c1d20', acc: '#c0312a', wheel: '#1a1b1e', spoke: '#7b8086', lea: true },
  old: { seat: '#a68a62', seatC: '#bda076', bol: '#8a7049', dash: '#2f609f', dashTop: '#29527f', fas: '#3a6fb2', trim: '#2f609f', trimC: '#3f74b5', roof: '#d0cab8', floor: '#2a2521', acc: '#e4e8eb', wheel: '#e6dfcc', spoke: '#cfd3d6' },
  bus: { seat: '#2c4f86', seatC: '#4270b4', bol: '#8f979e', dash: '#34373c', dashTop: '#3e4247', fas: '#4d5157', trim: '#8f9396', trimC: '#b9bdc0', roof: '#d9dad7', floor: '#55595d', acc: '#e3b21c', wheel: '#1e2023', spoke: '#5b6067' },
  work: { seat: '#454a52', seatC: '#5f656e', bol: '#373b42', dash: '#33363a', dashTop: '#3e4146', fas: '#50545a', trim: '#4d5157', trimC: '#767b82', roof: '#aba79e', floor: '#2b2d30', acc: '#9aa1a8', wheel: '#1d1f22', spoke: '#6a7077' },
};
const PAL_OF = {
  luxury: 'lux', limo: 'lux', gt: 'lux', luxsuv: 'light', exec: 'tan', cabrio: 'tan', ev: 'light', evsuv: 'light', evhatch: 'light', sport: 'sport', wedge: 'sport', comet: 'sport', midengine: 'sport',
  rearsport: 'sport', superv8: 'sport', superv12: 'sport', superspider: 'tan', hyperev: 'sport', cyber: 'light', vision: 'sport', monster: 'work', sixsix: 'tan', buggy: 'sport', celest: 'light', evsport: 'light', sportsuv: 'sport', grandcoupe: 'tan', grandsuv: 'light', flagship: 'lux',
  muscle: 'sport', roadster: 'sport', hothatch: 'sport', sportsedan: 'sport', oldpickup: 'old', pickup_old: 'old', bus: 'bus', truck: 'work', firetruck: 'work', pumper: 'work', lighttruck: 'work', heavytow: 'work', tow: 'work',
  ambulance: 'work', boxamb: 'work', cargovan: 'work', delivan: 'work', servicevan: 'work', longvan: 'work', maint: 'work', workpickup: 'work', pickup: 'work', police: 'blue', policesuv: 'blue', taxi: 'def', taximpv: 'def',
  sedan: 'tan', suv: 'def', jeepopen: 'tan', jeep: 'tan',
};
const FAM = ['def', 'tan', 'blue'];

// ---------- הנהג: מראה לפי הדגם (קבוע לדגם — הגאומטריה משותפת) ----------
const SKIN = ['#e2b593', '#c99a76', '#b4835f', '#8e6045', '#d5a883', '#a87452'];
const HAIR = ['#2a221d', '#15120f', '#4a392a', '#2f2620', '#6d6862', '#1c1916'];
const SHIRT = ['#e8e6e0', '#9bbadf', '#2b3954', '#1b1c1f', '#7a7f86', '#5e6a49', '#6d2a31', '#d6c8ad', '#3d6f8e'];
const UNIFORM = { police: '#26365a', taxi: '#e8e6e0', bus: '#9cbbe0', ambulance: '#ecece8', firetruck: '#1f2a3a', truck: '#6b6f73', tow: '#e0782a', oldpickup: '#7b5b3b', luxury: '#22252b' };
const PANTS = ['#2a3140', '#3a4a63', '#2b2b2d', '#4a4740'];

function hash(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

// ---------- וקטורים ----------
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const len = (a) => Math.hypot(a[0], a[1], a[2]);
const norm = (a) => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
// a·X + b·U + c·F מנקודה O (מסגרת מקומית)
const at = (O, X, U, F, a, b, c) => [O[0] + X[0] * a + U[0] * b + F[0] * c, O[1] + X[1] * a + U[1] * b + F[1] * c, O[2] + X[2] * a + U[2] * b + F[2] * c];

// ---------- משולשים ----------
// משולש עם נורמלים; הסדר נקבע כך שהפנים פונות לכיוון הנורמלים
function triN(B, p0, p1, p2, n0, n1, n2, a) {
  const c = cross(sub(p1, p0), sub(p2, p0));
  if (dot(c, c) < 1e-14) return;
  const s = dot(c, add(add(n0, n1), n2));
  if (s >= 0) { B.vert(p0[0], p0[1], p0[2], n0[0], n0[1], n0[2], a); B.vert(p1[0], p1[1], p1[2], n1[0], n1[1], n1[2], a); B.vert(p2[0], p2[1], p2[2], n2[0], n2[1], n2[2], a); }
  else { B.vert(p0[0], p0[1], p0[2], n0[0], n0[1], n0[2], a); B.vert(p2[0], p2[1], p2[2], n2[0], n2[1], n2[2], a); B.vert(p1[0], p1[1], p1[2], n1[0], n1[1], n1[2], a); }
}
// מרובע שטוח, הנורמל לכיוון hint (או החוצה ממרכז c)
function quad(B, p0, p1, p2, p3, a, hint) {
  let n = norm(cross(sub(p1, p0), sub(p2, p0)));
  if (dot(n, n) < 0.5) n = norm(cross(sub(p2, p0), sub(p3, p0)));
  if (hint && dot(n, hint) < 0) n = mul(n, -1);
  triN(B, p0, p1, p2, n, n, n, a);
  triN(B, p0, p2, p3, n, n, n, a);
}
// מנסרה: שתי טבעות (אותו מספר נקודות, מצולע קמור), דפנות + שני מכסים, הכול החוצה מהמרכז
function prism(B, R0, R1, a, caps = true, aCap = null) {
  const n = R0.length;
  let c = [0, 0, 0];
  for (const p of R0.concat(R1)) c = add(c, p);
  c = mul(c, 1 / (2 * n));
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    const m = mul(add(add(R0[i], R0[j]), add(R1[i], R1[j])), 0.25);
    quad(B, R0[i], R0[j], R1[j], R1[i], a, sub(m, c));
  }
  if (!caps) return;
  for (const [R, o] of [[R0, R1], [R1, R0]]) {
    let rc = [0, 0, 0];
    for (const p of R) rc = add(rc, p);
    rc = mul(rc, 1 / n);
    let oc = [0, 0, 0];
    for (const p of o) oc = add(oc, p);
    oc = mul(oc, 1 / n);
    const hint = sub(rc, oc);
    let nn = norm(cross(sub(R[1], R[0]), sub(R[2], R[0])));
    if (dot(nn, hint) < 0) nn = mul(nn, -1);
    for (let i = 1; i < n - 1; i++) triN(B, R[0], R[i], R[i + 1], nn, nn, nn, aCap || a);
  }
}
// פרופיל דו־ממדי [[u,v],…] (במישור U–V) נמתח לאורך X מ-x0 עד x1 (במסגרת O,X,U,V)
function slab(B, O, X, U, V, prof, x0, x1, a, aCap) {
  const R0 = prof.map(([u, v]) => at(O, X, U, V, x0, u, v));
  const R1 = prof.map(([u, v]) => at(O, X, U, V, x1, u, v));
  prism(B, R0, R1, a, true, aCap);
}
// צינור (גליל מחודד) בין שתי נקודות, נורמלים חלקים; cap — מכסה בקצה p1
function tube(B, p0, p1, r0, r1, n, a, cap = false, cap0 = false) {
  const ax = norm(sub(p1, p0));
  const t = Math.abs(ax[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
  const u = norm(cross(ax, t)), v = cross(ax, u);
  const dirs = [];
  for (let k = 0; k <= n; k++) { const th = (k / n) * Math.PI * 2; dirs.push(add(mul(u, Math.cos(th)), mul(v, Math.sin(th)))); }
  for (let k = 0; k < n; k++) {
    const d0 = dirs[k], d1 = dirs[k + 1];
    const a0 = add(p0, mul(d0, r0)), a1 = add(p0, mul(d1, r0)), b0 = add(p1, mul(d0, r1)), b1 = add(p1, mul(d1, r1));
    triN(B, a0, b0, b1, d0, d0, d1, a);
    triN(B, a0, b1, a1, d0, d1, d1, a);
    if (cap) triN(B, p1, b0, b1, ax, ax, ax, a);
    if (cap0) { const na = mul(ax, -1); triN(B, p0, a0, a1, na, na, na, a); }
  }
}
// אליפסואיד (או חלק ממנו) במסגרת X,U,F: rx רוחב, ry גובה, rz עומק. lat — [מ, עד] ברדיאנים (‎-π/2 למטה)
function ellip(B, C, X, U, F, rx, ry, rz, nu, nv, a, lat = [-Math.PI / 2, Math.PI / 2]) {
  const pt = (ph, th) => {
    const cp = Math.cos(ph), sp = Math.sin(ph), ct = Math.cos(th), st = Math.sin(th);
    const p = at(C, X, U, F, rx * cp * st, ry * sp, rz * cp * ct);
    const n = norm(at([0, 0, 0], X, U, F, (cp * st) / rx, sp / ry, (cp * ct) / rz));
    return [p, n];
  };
  for (let j = 0; j < nv; j++) {
    const ph0 = lat[0] + ((lat[1] - lat[0]) * j) / nv, ph1 = lat[0] + ((lat[1] - lat[0]) * (j + 1)) / nv;
    for (let i = 0; i < nu; i++) {
      const th0 = (i / nu) * Math.PI * 2, th1 = ((i + 1) / nu) * Math.PI * 2;
      const [p00, n00] = pt(ph0, th0), [p01, n01] = pt(ph0, th1), [p10, n10] = pt(ph1, th0), [p11, n11] = pt(ph1, th1);
      triN(B, p00, p10, p11, n00, n10, n11, a);
      triN(B, p00, p11, p01, n00, n11, n01, a);
    }
  }
}

// ---------- המרחב ----------
function space(S, info) {
  const sf = surf(S);
  const dm = info.d;
  const W = dm.W;
  // חצי הרוחב החיצוני בגובה y (אם החתך לא מגיע לגובה — יורדים עד שנמצא)
  const side = (d, y) => {
    for (let k = 0; k < 8; k++) { const x = sf.sideX(d, y - k * 0.05); if (x > 0.05) return x; }
    return W * 0.45;
  };
  // הגג מבפנים: 5 ס"מ מתחת לגובה החיצוני (המינימום בין המרכז ל-|x|)
  const roof = (d, x = 0) => Math.min(sf.topY(d, Math.abs(x)), sf.topY(d, 0)) - 0.05;
  return { sf, side, roof };
}

// ---------- המושב והנהג: "שלד" ----------
function seatStation(S, info) {
  const dm = info.d, ds = info.ds, L = S.L;
  if (info.kind !== 'car') return cabSeatD(info); // כמו seat() ב-index.js
  let door;
  if (info.doors) door = [L - info.doors[0][1], L - info.doors[0][0]];
  else door = [S.k0 + (S.k1 - S.k0) * 0.55, (ds.doors || 4) >= 4 ? S.dA + dm.wb * 0.5 : S.dA + dm.wb * 0.62];
  return (door[0] + door[1]) / 2 + 0.1;
}

// גג "קופסה" (בלי שמשה אחורית משופעת — כמו makeShape: rw < 6 ס"מ) · סוף התא (מהחרטום): קופסה — עד הזנב; אחרת — סוף השמשה האחורית
const boxyOf = (info) => (info.d.rw || 0) < 0.06;
const cabinEnd = (S, info) => (boxyOf(info) ? S.L - 0.14 : S.k3 - 0.04);
// הנקודה האחורית ביותר של משענת (עם משענת הראש) — b לאורך הגב, c אחורה (שלילי)
const backRear = (hipD, rec, b = 0.85, c = -0.23) => hipD + b * Math.sin(rec) - c * Math.cos(rec);

// מידות אדם (גבר ממוצע, 1.78 מ'): מפרק הירך → קו הכתפיים 0.5, קו הכתפיים → קודקוד 0.355
const TORSO = 0.5, CROWN = 0.355;
function makeRig(S, info, sp) {
  const dm = info.d;
  const big = info.kind !== 'car' || info.h > 2.2;
  const bus = info.kind === 'bus';
  const ySeat = big ? Math.max(0.6, dm.gc + 0.75) : dm.gc + 0.1; // הרצפה מתחת לנהג (כמו index.js)
  const dS = seatStation(S, info);
  const xs = -(dm.cabW ? info.w : dm.W) * 0.22; // קבינה צרה מהמרכב: המושב כמו seat() ב-index.js
  let hipY = ySeat + (info.ds.sit || 0.42), rec = big ? 0.14 : 0.36;
  const hipD = dS + 0.02;
  const minHip = ySeat + (big ? 0.34 : 0.08);
  // המשענת לא עוברת את הקיר האחורי של התא (טנדר: הספסל צמוד לגב הקבינה) — תקרה להטיה
  let recMax = big ? 0.3 : 0.8;
  while (recMax > 0.08 && backRear(hipD, recMax, info.id === 'oldpickup' ? 0.64 : 0.85) > cabinEnd(S, info) - 0.03) recMax -= 0.02;
  rec = Math.min(rec, recMax);
  const frame = () => {
    const U = [0, Math.cos(rec), Math.sin(rec)], F = [0, Math.sin(rec), -Math.cos(rec)];
    const H = [xs, hipY, hipD - S.L / 2];
    const sh = at(H, [1, 0, 0], U, F, 0, TORSO, 0);
    return { U, F, H, sh };
  };
  // מנמיכים / מטים לאחור עד שהראש מתחת לגג (מכוניות נמוכות: כמעט שכיבה)
  for (let it = 0; it < 120; it++) {
    const { sh } = frame();
    const dHead = sh[2] + S.L / 2 - 0.02;
    const lim = Math.min(sp.roof(dHead - 0.08, xs), sp.roof(dHead + 0.1, xs), sp.roof(dHead, xs)) - 0.012;
    const over = sh[1] + CROWN - lim;
    if (over <= 0.003) break;
    if (hipY > ySeat + 0.26) hipY -= Math.min(over, 0.02);
    else if (rec < recMax) rec = Math.min(recMax, rec + 0.025);
    else if (hipY > minHip) hipY -= Math.min(over, 0.01);
    else break;
  }
  const fr = frame();
  // ההגה: מול הכתפיים, הידיים מעט מתחתיהן; מכונית — נטוי ~25° (החלק העליון קדימה), אוטובוס/משאית — כמעט שוכב
  const R = big ? 0.235 : 0.185;
  const tilt = bus ? 1.05 : big ? 0.72 : 0.45; // הזווית מהאנך
  let wD = fr.sh[2] + S.L / 2 - (big ? 0.42 : 0.47);
  let wY = fr.sh[1] - (big ? 0.2 : 0.11);
  // לפחות 30 ס"מ מאחורי בסיס השמשה, ולפחות 22 ס"מ לפני הכתפיים (מושב קדמי מאוד — גרר)
  wD = Math.min(Math.max(wD, S.k0 + 0.3), fr.sh[2] + S.L / 2 - 0.22);
  // החלק העליון של החישוק מתחת לשמשה (4 ס"מ מרווח)
  for (let it = 0; it < 120; it++) {
    const topD = wD - R * Math.sin(tilt), topY = wY + R * Math.cos(tilt);
    if (topY + 0.02 <= sp.roof(topD, xs)) break;
    if (wY > hipY + 0.12) wY -= 0.01;
    else if (wD < fr.sh[2] + S.L / 2 - 0.15) wD += 0.01; // מושב קדמי מאוד: ההגה זז אחורה
    else break;
  }
  const rig = { ySeat, dS, xs, hipY, hipD, rec, R, tilt, wD, wY, big, bus, ...fr };
  return rig;
}

// ---------- משטחים ----------
// רשת G[r][c] של נקודות → מרובעים, בצד אחד. a — תכונה, או (r, c) → תכונה (null — דילוג). hint — וקטור (או נקודה → וקטור) שאליו פונה
// המשטח. cosT — פאות שכנות שהזווית ביניהן קטנה מהסף מקבלות נורמל משותף (עיגול), אחרת קצה חד. sh(r, c) — הכהיה לקודקוד (צלעות)
function sheet(B, G, a, hint, cosT = 0.6, sh = null) {
  const R = G.length - 1, C = G[0].length - 1;
  const N = [];
  let sg = 0;
  for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) {
    const n = cross(sub(G[r][c + 1], G[r + 1][c]), sub(G[r + 1][c + 1], G[r][c]));
    const l = len(n);
    const mid = mul(add(add(G[r][c], G[r][c + 1]), add(G[r + 1][c], G[r + 1][c + 1])), 0.25);
    sg += dot(n, typeof hint === 'function' ? hint(mid) : hint);
    N.push(l > 1e-9 ? mul(n, 1 / l) : null);
  }
  const s = sg < 0 ? -1 : 1;
  for (let i = 0; i < N.length; i++) if (N[i]) N[i] = mul(N[i], s);
  const nAt = (r, c, n0) => {
    let n = n0;
    for (const [i, j] of [[r - 1, c - 1], [r - 1, c], [r, c - 1], [r, c]]) {
      if (i < 0 || j < 0 || i >= R || j >= C) continue;
      const q = N[i * C + j];
      if (q && q !== n0 && dot(q, n0) > cosT) n = add(n, q);
    }
    return norm(n);
  };
  const ord = s > 0 ? [[0, 0], [1, 1], [1, 0], [0, 0], [0, 1], [1, 1]] : [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]];
  for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) {
    const n0 = N[r * C + c], at0 = typeof a === 'function' ? a(r, c) : a;
    if (!n0 || !at0) continue;
    for (let t = 0; t < 2; t++) {
      const v = ord.slice(t * 3, t * 3 + 3).map(([i, j]) => [r + i, c + j]);
      const e = cross(sub(G[v[1][0]][v[1][1]], G[v[0][0]][v[0][1]]), sub(G[v[2][0]][v[2][1]], G[v[0][0]][v[0][1]]));
      if (dot(e, e) < 1e-13) continue;
      for (const [i, j] of v) {
        const p = G[i][j], n = nAt(i, j, n0);
        B.vert(p[0], p[1], p[2], n[0], n[1], n[2], at0);
        if (sh) dim(B, sh(r, c, i - r, j - c));
      }
    }
  }
}
// הכהיה/הבהרה של הקודקוד האחרון
function dim(B, k) { const i = (B.n - 1) * 3, c = B._col; c[i] *= k; c[i + 1] *= k; c[i + 2] *= k; }
// מצולע קמור שטוח (מניפה), לכיוון hint
function poly(B, P, a, hint) {
  let n = norm(cross(sub(P[1], P[0]), sub(P[2], P[0])));
  if (dot(n, hint) < 0) n = mul(n, -1);
  for (let i = 1; i < P.length - 1; i++) triN(B, P[0], P[i], P[i + 1], n, n, n, a);
}
// קופסה עם פאות נבחרות בלבד (f: 't' למעלה, 'b' למטה, 'l' ‎-x, 'r' ‎+x, 'n' אל הנהג ‎+z, 'f' קדימה ‎-z) — בלי הפאות הנסתרות
function boxF(B, x0, x1, y0, y1, z0, z1, a, f) {
  const q = (p0, p1, p2, p3, h) => quad(B, p0, p1, p2, p3, a, h);
  if (f.includes('t')) q([x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1], [0, 1, 0]);
  if (f.includes('b')) q([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], [0, -1, 0]);
  if (f.includes('l')) q([x0, y0, z0], [x0, y1, z0], [x0, y1, z1], [x0, y0, z1], [-1, 0, 0]);
  if (f.includes('r')) q([x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1], [1, 0, 0]);
  if (f.includes('n')) q([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1]);
  if (f.includes('f')) q([x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0], [0, 0, -1]);
}
// מואר (שנתות, ספרות): קבוצת הלוחית האחורית ברשת הפנסים — ה-UV קבוע בתוך הצהוב של הלוחית; מואר כשהפנסים דולקים
const GLOW = { c: [1, 1, 1], mr: [0, 0.38], g: LG.plateR };
const GU = 0.62, GV = 0.9;
function glowPoly(K, P, hint) {
  const B = K.G, n0 = B.n;
  poly(B, P, GLOW, hint);
  for (let i = n0; i < B.n; i++) { B._uv[i * 2] = GU; B._uv[i * 2 + 1] = GV; }
}

// ---------- הצללה אפויה ----------
// 18 כיוונים בחצי הכדור (משקל קוסינוס, ספירלת זהב) — קבועים
const RAYS = Array.from({ length: 18 }, (_, i) => {
  const u = (i + 0.5) / 18, r = Math.sqrt(u), th = i * 2.399963;
  return [r * Math.cos(th), r * Math.sin(th), Math.sqrt(1 - u)];
});
// K.occ — קופסאות [x0,x1,y0,y1,z0,z1] של הגושים; K.room — התא: hw, y0 (רצפה), belt, top, z0..z1, r0..r1 (הגג, null — פתוח)
function bakeAO(B, i0, K) {
  const P = B._pos, N = B._nor, C = B._col, O = K.occ, nO = O.length, R = K.room;
  const memo = new Map();
  const skip = K.noAO;
  let sk = 0;
  for (let i = i0; i < B.n; i++) {
    while (sk < skip.length && i >= skip[sk][1]) sk++;
    if (sk < skip.length && i >= skip[sk][0]) continue;
    const nx = N[i * 3], ny = N[i * 3 + 1], nz = N[i * 3 + 2];
    let px = P[i * 3], py = P[i * 3 + 1], pz = P[i * 3 + 2];
    const key = ((((Math.round((px + 2) * 250) * 2048 + Math.round((py + 0.5) * 250)) * 8192 + Math.round((pz + 7) * 250)) * 8 + Math.round((nx + 1) * 3)) * 8 + Math.round((ny + 1) * 3)) * 8 + Math.round((nz + 1) * 3);
    let k = memo.get(key);
    if (k === undefined) {
      px += nx * 0.02; py += ny * 0.02; pz += nz * 0.02;
      px = Math.max(-R.hw + 0.005, Math.min(R.hw - 0.005, px)); py = Math.max(R.y0 + 0.005, Math.min(R.top - 0.005, py)); pz = Math.max(R.z0 + 0.005, Math.min(R.z1 - 0.005, pz));
      // מסגרת סביב הנורמל
      let tx, ty, tz;
      if (Math.abs(ny) < 0.9) { const l = Math.hypot(nz, nx) || 1; tx = nz / l; ty = 0; tz = -nx / l; } else { const l = Math.hypot(ny, nz) || 1; tx = 0; ty = -nz / l; tz = ny / l; }
      const bx = ny * tz - nz * ty, by = nz * tx - nx * tz, bz = nx * ty - ny * tx;
      let sum = 0;
      for (let q = 0; q < RAYS.length; q++) {
        const r = RAYS[q];
        const dx = tx * r[0] + bx * r[1] + nx * r[2], dy = ty * r[0] + by * r[1] + ny * r[2], dz = tz * r[0] + bz * r[1] + nz * r[2];
        const ix = 1 / (dx || 1e-9), iy = 1 / (dy || 1e-9), iz = 1 / (dz || 1e-9);
        const exX = ((dx > 0 ? R.hw : -R.hw) - px) * ix, exY = ((dy > 0 ? R.top : R.y0) - py) * iy, exZ = ((dz > 0 ? R.z1 : R.z0) - pz) * iz;
        const te = Math.min(exX, exY, exZ);
        let hit = false;
        for (let o = 0; o < nO; o++) {
          const b = O[o];
          let a0 = (b[0] - px) * ix, a1 = (b[1] - px) * ix, t0 = Math.min(a0, a1), t1 = Math.max(a0, a1);
          a0 = (b[2] - py) * iy; a1 = (b[3] - py) * iy; t0 = Math.max(t0, Math.min(a0, a1)); t1 = Math.min(t1, Math.max(a0, a1));
          a0 = (b[4] - pz) * iz; a1 = (b[5] - pz) * iz; t0 = Math.max(t0, Math.min(a0, a1)); t1 = Math.min(t1, Math.max(a0, a1));
          if (t1 > t0 && t0 > 0.001 && t0 < te) { hit = true; break; }
        }
        if (hit) { sum += 0.05; continue; }
        if (te === exY) {
          if (dy < 0) sum += 0.1;
          else { const z = pz + dz * te; sum += R.r0 != null && z > R.r0 && z < R.r1 ? 0.42 : 1.1; }
        } else sum += py + dy * te > R.belt ? 0.95 : 0.12;
      }
      const m = sum / RAYS.length;
      k = 0.16 + 1.05 * Math.pow(m, 1.05);
      if (ny < -0.5) k *= 2.3; // תקרה: מוארת מהחזר של המושבים והרצפה
      memo.set(key, k);
    }
    const g = k * lift(C[i * 3], C[i * 3 + 1], C[i * 3 + 2], B._grp[i] % 100 > 0.5 ? K.gainIn : K.gain);
    // האור בתא מגיע מהשמיים (כחול) למעלה ומהקרקע (חום) למטה — איזון לבן, אחרת אפור נראה כחול כהה ותקרה בהירה נראית חומה
    const w = B._grp[i] % 100 > 0.5 || !K.warm ? 0 : ny < -0.5 ? -1 : 1;
    C[i * 3] *= g * (1 + 0.25 * w); C[i * 3 + 1] *= g; C[i * 3 + 2] *= g * (1 - 0.35 * w);
  }
}
// הגברה "רכה": התא מואר כמעט רק באור מוחזר (הגוף מסתיר את השמש), אז הצבעים הכהים מוגברים פי G; הבהירים נעצרים ב-0.8 —
// כדי שכתם שמש דרך החלון (ב-low הזכוכית לא מטילה צל) לא יישרף
function lift(r, g, b, G) { const m = Math.max(r, g, b, 1e-4); return (0.8 * (1 - Math.exp((-G * m) / 0.8))) / m; }

// ---------- המושבים ----------
// מושב: רשת אחת לכרית ורשת אחת למשענת — העמודות: דופן, תמיכה, תפר, מרכז, תפר, תמיכה, דופן; הצללת הצלעות התפורות בצבע (בלי משולשים)
function bucket(K, xc, hipD, hipY, rec, o = {}) {
  const { B, sp, pal, L } = K, w = o.w || 0.255;
  const A = M(pal.seat, 0, pal.lea ? 0.5 : 0.85), C = M(pal.seatC, 0, pal.lea ? 0.48 : 0.9), Bo = M(pal.bol, 0, pal.lea ? 0.5 : 0.85);
  const X = [1, 0, 0], z0 = hipD - L / 2, sport = !!o.sport;
  const yc = hipY - 0.085, yBot = Math.max(hipY - 0.42, yc - 0.17); // ראש הכרית ותחתיתה
  const bh = sport ? 0.05 : 0.03, w1 = w * 0.66;
  // הכרית: שורות — תחתית קדמית, שפה, אמצע, אחור
  const U = [0, Math.cos(rec), Math.sin(rec)], F = [0, Math.sin(rec), -Math.cos(rec)], H = [0, hipY, z0];
  const cols = [-w, -w * 0.94, -w1, w1, w * 0.94, w];
  const cy = [-0.05, bh, 0, 0, bh, -0.05];
  const rows = [[yBot, -0.31, 0], [yc - 0.03, -0.35, 0.3], [yc + 0.018, -0.3, 1], [yc - 0.012, 0.12, 1]];
  sheet(B, rows.map(([y, z, k]) => cols.map((x, j) => [xc + x, y + cy[j] * k, z0 + z])), (r, c) => (c === 2 ? C : Bo), [0, 1, -0.4], 0.5,
    (r, c, i, j) => (c === 2 && r === 2 ? (i ? 0.72 : 1.12) : c === 2 ? 1 : (j === (c < 2 ? 1 : 0)) === (c === 1 || c === 3) ? 0.8 : 1));
  for (const s of [xc < 0 ? -1 : 1]) quad(B, [xc + s * w, yBot, z0 - 0.3], [xc + s * w, yBot, z0 + 0.12], [xc + s * w, yc - 0.06, z0 + 0.12], [xc + s * w, yc - 0.03, z0 - 0.3], A, [s, 0, 0]);
  // המשענת
  const T = (x, b, c) => at(H, X, U, F, xc + x, b, c);
  const hs = sport ? 0.72 : 0.6; // ספורט: משענת גבוהה בחתיכה אחת
  let top = hs;
  for (let k = 0; k < 16; k++) { const p = T(0, top + 0.03, -0.17); if (p[1] < sp.roof(p[2] + L / 2, xc) - 0.012) break; top -= 0.015; }
  const br = [[-0.05, 1, 0.03], [top * 0.34, 1, 0.065], [top * 0.7, 0.97, 0.05], [top, sport ? 0.56 : 0.78, 0.012]];
  const G = br.map(([b, k, d]) => [T(-w * k, b, -0.17), T(-w * 0.93 * k, b, -0.125 + d), T(-w1 * k, b, -0.125), T(w1 * k, b, -0.125), T(w * 0.93 * k, b, -0.125 + d), T(w * k, b, -0.17)]);
  sheet(B, G, (r, c) => (c === 2 ? C : Bo), F, 0.5, (r, c, i, j) => (c === 2 ? (i ? 1.1 : 0.76) : (j === (c < 2 ? 1 : 0)) === (c === 1 || c === 3) ? 0.8 : 1));
  // הגב והדפנות (רואים מהמושב האחורי ומבחוץ), וסגירה למעלה
  const bk = (b, k, c1) => [T(-w * k, b, -0.17), T(-w * 0.86 * k, b, c1), T(w * 0.86 * k, b, c1), T(w * k, b, -0.17)];
  sheet(B, [bk(-0.05, 1, -0.225), bk(top * 0.7, 0.97, -0.23), bk(top + 0.012, sport ? 0.54 : 0.74, -0.2)], A, mul(F, -1), 0.5);
  const e = br[3][1] * w;
  quad(B, T(-e, top, -0.125), T(e, top, -0.125), T(e * 0.86, top + 0.012, -0.2), T(-e * 0.86, top + 0.012, -0.2), Bo, U);
  boxOcc(K, xc - w + 0.01, xc + w - 0.01, yBot, yc - 0.02, z0 - 0.3, z0 + 0.12);
  for (const [b0, b1] of [[0, 0.3], [0.3, top]]) { const p = T(0, b0, -0.2), q = T(0, b1, -0.17); boxOcc(K, xc - w * 0.9, xc + w * 0.9, p[1], q[1], Math.min(p[2], q[2]) - 0.02, Math.max(p[2], q[2]) + 0.01); }
  if (sport && !o.belts) return;
  if (sport) {
    // רצועות חגורת מירוץ
    for (const s of [-1, 1]) quad(B, T(s * 0.05, 0.02, -0.12), T(s * 0.095, 0.02, -0.12), T(s * 0.105, top - 0.12, -0.118), T(s * 0.06, top - 0.12, -0.118), M(pal.acc, 0, 0.7), F);
    return;
  }
  if (o.head !== false) headrest(K, H, U, F, xc, top + 0.035, 0.19, 0.125, Bo, C);
}
// משענת ראש: כרית מעוגלת (3×3) ושני מוטות; מתחת לגג
function headrest(K, H, U, F, x, hb, hh, w, A, C, back = true) {
  const { B, sp, L } = K, X = [1, 0, 0], T = (a, b, c) => at(H, X, U, F, x + a, b, c);
  for (let k = 0; k < 12; k++) { const p = T(0, hb + hh, -0.15); if (p[1] < sp.roof(p[2] + L / 2, x) - 0.012) break; hh -= 0.012; hb -= 0.004; }
  if (hh < 0.07) return;
  const row = (b, k, c) => [T(-w * k, b, -0.17), T(-w * 0.72 * k, b, c), T(w * 0.72 * k, b, c), T(w * k, b, -0.17)];
  sheet(B, [row(hb, 0.88, -0.125), row(hb + hh * 0.72, 1, -0.1), row(hb + hh, 0.84, -0.15)], (r, c) => (c === 1 ? C : A), F, 0.3);
  if (back) sheet(B, [[T(-w * 0.88, hb, -0.17), T(w * 0.88, hb, -0.17)], [T(-w, hb + hh * 0.72, -0.2), T(w, hb + hh * 0.72, -0.2)], [T(-w * 0.84, hb + hh, -0.15), T(w * 0.84, hb + hh, -0.15)]], A, mul(F, -1), 0.3);
  const St = M('#c3c8cd', 0.6, 0.35);
  for (const s of [-0.055, 0.055]) quad(B, T(s - 0.007, hb - 0.06, -0.158), T(s + 0.007, hb - 0.06, -0.158), T(s + 0.007, hb, -0.158), T(s - 0.007, hb, -0.158), St, F);
}

// ספסל: כרית ומשענת לכל הרוחב — שני שקעי ישיבה ומרכז, ומשענות ראש (n)
function bench(K, hipD, hipY, rec, hw, nHead) {
  const { B, sp, pal, L } = K;
  const A = M(pal.seat, 0, pal.lea ? 0.5 : 0.85), C = M(pal.seatC, 0, pal.lea ? 0.48 : 0.9), Bo = M(pal.bol, 0, pal.lea ? 0.5 : 0.85);
  const X = [1, 0, 0], z0 = hipD - L / 2, yc = hipY - 0.085, yBot = Math.max(hipY - 0.42, yc - 0.2);
  const u = [-1, -0.2, 0.2, 1], cu = [0.012, 0, 0.016, 0.0], at1 = (r, c) => (c === 1 ? A : C);
  const rib = (r, c, i, j) => (c === 1 ? 0.95 : (i ? 0.8 : 1.1) * (j === (c ? 0 : 1) ? 0.72 : 1));
  sheet(B, [[yBot, -0.29], [yc - 0.025, -0.34], [yc + 0.015, -0.28], [yc - 0.01, 0.12]].map(([y, z]) => u.map((k, j) => [k * hw, y + cu[j], z0 + z])), (r, c) => (r === 0 && hipD > K.rig.hipD + 0.1 ? null : at1(r, c)), // החזית של ספסל אחורי מוסתרת במושבים הקדמיים
    [0, 1, -0.4], 0.5, rib);
  const U = [0, Math.cos(rec), Math.sin(rec)], F = [0, Math.sin(rec), -Math.cos(rec)], H = [0, hipY, z0];
  let bh = 0.6;
  for (let k = 0; k < 20; k++) { const p = at(H, X, U, F, hw * 0.7, bh, -0.2); if (p[1] < sp.roof(p[2] + L / 2, hw * 0.7) - 0.02) break; bh -= 0.025; }
  const pt = at(H, X, U, F, 0, bh + 0.02, -0.21);
  const hwB = Math.min(hw, sp.side(pt[2] + L / 2, pt[1]) - 0.05);
  const T = (x, b, c) => at(H, X, U, F, x, b, c);
  sheet(B, [-0.05, bh * 0.55, bh].map((b, r) => u.map((k, j) => T(k * hwB, b, -0.125 + cu[j] * (r === 2 ? 0.3 : 1)))).concat([u.map((k) => T(k * hwB, bh + 0.018, -0.2))]), (r, c) => (r === 2 ? Bo : at1(r, c)), F, 0.5, rib);
  if (K.sp.rearOpen(z0 + L / 2)) quad(B, T(-hwB, -0.05, -0.22), T(hwB, -0.05, -0.22), T(hwB, bh + 0.018, -0.2), T(-hwB, bh + 0.018, -0.2), A, mul(F, -1));
  boxOcc(K, -hw, hw, yBot, yc - 0.02, z0 - 0.28, z0 + 0.12);
  { const p = T(0, 0, -0.2), q = T(0, bh, -0.17); boxOcc(K, -hwB, hwB, p[1], q[1], p[2], q[2] + 0.02); }
  if (!nHead) return;
  const xsH = nHead === 3 ? [-hwB * 0.6, 0, hwB * 0.6] : [-hwB * 0.56, hwB * 0.56];
  for (const x of xsH) {
    let hb = bh + 0.03, hh = 0.15;
    for (let k = 0; k < 12; k++) { const p = T(x, hb + hh, -0.16); if (p[1] < sp.roof(p[2] + L / 2, x) - 0.01) break; hh -= 0.015; }
    if (hh < 0.06) continue;
    const q = (b, k, c) => [T(x - 0.115 * k, b, c), T(x + 0.115 * k, b, c)];
    sheet(B, [q(hb, 0.9, -0.13), q(hb + hh * 0.75, 1, -0.115), q(hb + hh, 0.85, -0.16), q(hb, 0.9, -0.2)], (r) => (r === 0 ? C : A), (m) => sub(m, T(x, hb + hh * 0.4, -0.16)), 0.3);
  }
}
const boxOcc = (K, x0, x1, y0, y1, z0, z1) => { if (x1 > x0 && y1 > y0 && z1 > z0) K.occ.push([x0, x1, y0, y1, z0, z1]); };

// ---------- לוח המחוונים ----------
function dashboard(K) {
  const { B, sp, pal, rig, S, info, L, z, ev } = K, dm = info.d, big = rig.big;
  let dF = S.k0 + 0.02;
  for (let k = 0; k < 25 && sp.side(dF, dm.belt - 0.05) < dm.W / 2 - 0.08; k++) dF += 0.02;
  const dR = Math.max(dF + 0.1, Math.min(Math.max(dF + 0.18, rig.wD - (big ? 0.2 : 0.15)), rig.wD - 0.08)); // פני הלוח (מול הברכיים)
  let hw = Math.min(sp.side(dF, dm.belt - 0.05), sp.side(dF + 0.05, dm.belt - 0.05), sp.side(dR, dm.belt - 0.05)) - 0.02;
  // הלוח קמור לרוחב: גבוה במרכז ומול הנהג, ויורד בקצוות מתחת לשיפוע השמשה
  const under = (x) => Math.min(sp.sf.topY(dR - 0.06, Math.abs(x)) - 0.02, sp.sf.topY(dR + 0.02, Math.abs(x)) - 0.03);
  const yB = Math.min(big ? Math.max(dm.belt + 0.12, rig.ySeat + 0.55) : dm.belt + 0.065, under(0), under(Math.abs(rig.xs) + 0.18));
  // לוח גבוה מקו החלונות (משאית, ואן): שם הדופן כבר נוטה פנימה
  if (big) hw = Math.min(hw, sp.side(dR, yB) - 0.03, sp.side(dR + 0.1, yB) - 0.03);
  const yLow = Math.max(rig.ySeat + 0.3, yB - (big ? 0.42 : 0.33));
  const steep = big || (S.Hr - dm.belt) / (S.k1 - S.k0) > 0.9;
  // הבסיס של השמשה בכל x: הנקודה הקדמית ביותר שבה הגוף כבר רחב מספיק
  const base = (x) => {
    let d = S.k0 + 0.005;
    for (let k = 0; k < 40 && sp.sf.sideX(d, dm.belt - 0.03) < Math.abs(x) + 0.012; k++) d += 0.015;
    // רכב נמוך: הקצה עולה מעט על הזכוכית — סוגר את פס הדבק השחור (הפח חד־צדדי). בשמשה זקופה (משאית, ג'יפ) הפס גבוה,
    // ומבפנים משאירים אותו פתוח — כך רואים את הכביש עד הלוח
    const e = steep ? 0 : 0.062;
    return [d + e, Math.min(yB + 0.07, sp.sf.topY(d + e, Math.abs(x)) - 0.008)];
  };
  const wrap = big ? 0.16 : 0.06; // הלוח מתעקל אל הנהג בקצוות
  const us = [-1, -0.52, 0.06, 0.52, 1], xs = us.map((u) => u * hw);
  const dx = (x) => wrap * Math.pow(Math.abs(x) / hw, big ? 3 : 2) - (big ? 0 : 0.015);
  // חתך הלוח: [y, d ביחס לפנים] — החלק העליון, השפה המעוגלת, פני הלוח, פס העיטור, השקע שמתחתיו, התחתית
  const yF = yB - 0.028, yAc = Math.max(yLow + 0.1, yB - 0.1);
  const prof = [[yB, -0.055], [yF, 0], [yAc, -0.008], [yAc - 0.014, -0.004], [yLow, -0.075]];
  // הירידה של הלוח ב-x (מלאה למעלה, אפס בתחתית)
  const yx = (x, y) => y - Math.max(0, yB - Math.min(yB, under(x))) * Math.max(0, (y - yLow) / (yB - yLow));
  const face = (x, y) => { let k = 1; while (k < prof.length - 1 && y < prof[k][0]) k++; const [y0, d0] = prof[k - 1], [y1, d1] = prof[k]; return dR + dx(x) + d0 + ((d1 - d0) * (y - y0)) / (y1 - y0 || 1); };
  const Dt = M(pal.dashTop, 0, 0.82), Da = M(pal.dash, 0, 0.7, 1), Fa = M(pal.fas, 0, pal.lea ? 0.55 : 0.75);
  const Ac = M(pal.acc, pal === PALS.lux || pal === PALS.sport ? 0 : 0.5, 0.35);
  const G = [xs.map((x) => { const [d, y] = base(x); return [x, y, z(d)]; })].concat(prof.map(([y, d]) => xs.map((x) => [x, yx(x, y), z(dR + dx(x) + d)])));
  sheet(B, G, (r) => (r < 2 ? Dt : r === 2 ? Fa : r === 3 ? Ac : Da), (m) => [0, m[1] - yLow - 0.05, m[2] - z(dF)], 0.7);
  quad(B, [-hw, yLow, z(dR - 0.075)], [hw, yLow, z(dR - 0.075)], [hw, yLow - 0.01, z(K.dFire + 0.02)], [-hw, yLow - 0.01, z(K.dFire + 0.02)], Da, [0, -1, 0]);
  boxOcc(K, -hw, hw, yLow + 0.01, yB - 0.03, z(S.k0), z(dR - 0.05));
  const D = { dF, dR, yB, yLow, hw, face, yAc, yF };
  // מלבן על פני הלוח, e מ' לפניהם
  D.on = (x0, x1, y0, y1, a, e = 0.004) => quad(B, [x0, yx(x0, y0), z(face(x0, y0) + e)], [x1, yx(x1, y0), z(face(x1, y0) + e)], [x1, yx(x1, y1), z(face(x1, y1) + e)], [x0, yx(x0, y1), z(face(x0, y1) + e)], a, [0, 0, 1]);
  const old = pal === PALS.old;
  const bw = big ? 0.2 : old ? 0.11 : 0.175; // חצי רוחב גומחת השעונים
  // פתחי אוורור: שקע כהה ושלבים בהירים
  const Vd = M('#0b0c0d', 0, 0.8, 1), Vs = M(pal.spoke, 0.4, 0.4);
  const vy0 = yAc + 0.012, vy1 = yF - 0.006, vm = (vy0 + vy1) / 2;
  if (!old) for (const [x0, x1] of [[-hw + 0.03, -hw + 0.13], [hw - 0.15, hw - 0.04], [0.09, 0.19], ...(ev || K.lite ? [] : [[-0.05, 0.05]])]) {
    if (x0 < rig.xs + bw && x1 > rig.xs - bw) continue;
    D.on(x0, x1, vy0, vy1, Vd); D.on(x0 + 0.004, x1 - 0.004, vm - 0.004, vm + 0.004, Vs, 0.008);
  }
  if (!ev) binnacle(K, D, bw, old);
  if (old) radio(D);
  screen(K, D, old);
  return D;
}

// גומחת השעונים: מצחייה מקומרת, לוח כהה, שני שעונים עם שנתות מוארות, מחטים ותצוגה דיגיטלית
function binnacle(K, D, bw, old) {
  const { B, pal, rig, z } = K, xs = rig.xs, { yB, dR } = D;
  const big = rig.big, up = big ? 0.13 : 0.058, dn = big ? 0.05 : 0.075;
  const Da = M(pal.dashTop, 0, 0.8), In = M('#101113', 0, 0.8, 1);
  // המתאר (מהנהג): [x, y, האם שפה עליונה]
  const O = [[-bw, -dn], [-bw, 0.02], [-bw * 0.66, up], [bw * 0.66, up], [bw, 0.02], [bw, -dn]];
  // הלוח מתעקל אל הנהג בקצוות — השעונים לפני הנקודה הבולטת ביותר שלו
  const dG = Math.max(D.face(xs - bw, D.yF), D.face(xs + bw, D.yF), D.face(xs, D.yF)) + 0.004;
  const fd = (y) => dG + 0.01 - (y - (yB - dn)) * 0.12; // פני השעונים — נטויים אל העין
  const pt = (o, d, k = 1) => [xs + o[0] * k, yB + (o[1] < 0 ? o[1] : o[1] * k), z(d)];
  const lip = O.map((o) => pt(o, dG + (o[1] > 0 ? 0.048 : 0.02))), inn = O.map((o) => pt(o, dG + (o[1] > 0 ? 0.046 : 0.018), 0.94)), fc = O.map((o) => pt(o, fd(yB + o[1]), 0.93));
  // הגב של המצחייה יורד אל החלק העליון של הלוח
  sheet(B, [O.slice(1, 5).map((o) => [xs + o[0] * 1.04, yB - 0.004, z(dR - 0.17)]), lip.slice(1, 5)], Da, [0, 1, 0], 0.4);
  sheet(B, [lip, inn], Da, [0, 0, 1], 0.4);
  sheet(B, [inn, fc], In, (m) => [xs - m[0], yB - m[1], 0], 0.3);
  const fb = fc[0], ft = [fc[0][0], fc[2][1], fc[2][2]];
  const V = norm(sub(ft, fb)), N = [0, -V[2], V[1]], hgt = len(sub(ft, fb));
  const fp = (x, v, e = 0) => add([xs + x, fb[1], fb[2]], add(mul(V, v), mul(N, e)));
  poly(B, [fc[0], fc[5], fc[4], fc[3], fc[2], fc[1]], M(old ? '#d9d3c0' : '#0e0f11', 0, 0.5, 1), N);
  // השעונים קרובים זה לזה ומעט נמוכים — כדי שייראו שלמים דרך החלק העליון של ההגה
  const r = Math.min(hgt * 0.42, 0.054), dxG = old ? 0 : r * 1.36, cy = hgt * (big ? 0.58 : 0.46);
  const Dl = M(old ? '#f0ead8' : '#17191c', 0, 0.4, 1), nd = 9;
  for (const [s, tag] of old ? [[0, CK.speed]] : [[-1, CK.speed], [1, CK.rpm]]) {
    // הדיסקה: מרכז כהה, שפה בהירה (טבעת) — במניפה אחת
    const cp = (a, rr, e) => fp(s * dxG + Math.cos(a) * rr, cy + Math.sin(a) * rr, e);
    for (let k = 0; k < nd; k++) {
      const a0 = (k / nd) * Math.PI * 2, a1 = ((k + 1) / nd) * Math.PI * 2;
      triN(B, cp(0, 0, 0.003), cp(a0, r, 0.003), cp(a1, r, 0.003), N, N, N, Dl);
      for (const j of [1, 2]) { const c = (B.n - j) * 3; for (let q = 0; q < 3; q++) B._col[c + q] = old ? 0.35 : B._col[c + q] * 7; }
    }
    // שנתות: משולשים דקים פנימה
    for (let k = 0; k <= 6; k++) {
      const a = GAUGE.a0 - (GAUGE.sweep * k) / 6;
      glowPoly(K, [cp(a - 0.07, r * 0.93, 0.005), cp(a + 0.07, r * 0.93, 0.005), cp(a, r * 0.68, 0.005)], N);
    }
    // המחט (מנוחה): בסיס שמאל, בסיס ימין, קצה — הסדר קבוע (cockpit.js גוזר ממנו את המרכז והכיוון)
    const a = GAUGE.a0, q = 0.006, Nd = { ...M('#ff5a1e', 0, 0.5), g: tag };
    const c0 = [s * dxG, cy], rt = [Math.cos(a - Math.PI / 2), Math.sin(a - Math.PI / 2)];
    K.noAO.push([B.n, B.n + 3]);
    for (const [x, y] of [[c0[0] - rt[0] * q, c0[1] - rt[1] * q], [c0[0] + rt[0] * q, c0[1] + rt[1] * q], [c0[0] + Math.cos(a) * r * 0.86, c0[1] + Math.sin(a) * r * 0.86]]) {
      const p = fp(x, y, 0.007); B.vert(p[0], p[1], p[2], N[0], N[1], N[2], Nd);
    }
  }
  // התצוגה שבין השעונים — מקום הספרות (שמאל־למטה, ימין־למטה, ימין־למעלה)
  if (!old) digitsAt(K, fp(-0.027, cy - r * 0.98, 0.0045), fp(0.027, cy - r * 0.98, 0.0045), fp(0.027, cy - r * 0.4, 0.0045), N);
}
// שעון: הזווית ב-0 והטווח (עם כיוון השעון)
export const GAUGE = { a0: Math.PI * 1.22, sweep: Math.PI * 1.44 };
function digitsAt(K, p0, p1, p2, N) {
  const B = K.B, a = { ...M('#05070a', 0, 0.4), g: CK.digits }, p3 = add(p0, sub(p2, p1));
  K.noAO.push([B.n, B.n + 6]);
  for (const p of [p0, p1, p2, p0, p2, p3]) B.vert(p[0], p[1], p[2], N[0], N[1], N[2], a);
}

// הרדיו של הטנדר הישן: כרום
function radio(D) {
  const y = D.yAc - 0.13;
  D.on(-0.14, 0.1, y - 0.03, y + 0.03, M('#d9dde0', 0.7, 0.25)); D.on(-0.11, 0.0, y - 0.014, y + 0.014, M('#3a2a1a', 0.1, 0.4), 0.007); D.on(0.03, 0.06, y - 0.015, y + 0.015, M('#22201c', 0, 0.4), 0.007);
}

// המסך (r7-carnav): גדול, ליד ההגה, מוטה אל הנהג — כדי שהניווט החי (cockpit.js) ייקרא באמת. בטנדר הישן ובמונית — טלפון על מחזיק.
// הגודל והמקום נקבעים מהעין של הנהג (כמו cabinEye): ימינה מההגה, מתחת לקו הכביש, ומעל תחתית התמונה (משאית, אוטובוס, ג'יפ — הלוח
// נמוך מאוד, והמסך עומד מעליו על זרוע). ברשת עצמה — המפה הקבועה: זה מה שרואים ברכבים של אחרים ומבחוץ.
function screen(K, D, old) {
  const { B, pal, z, ev, rig } = K, { yB, dR } = D, phone = old || K.taxi, big = rig.big;
  const eyeD = rig.dS + 0.1 + (big ? 0.1 : Math.max(0.2, Math.min(0.26, rig.wD + 0.42 - rig.dS))), eyeY = K.yEye;
  const b = phone ? 0.006 : 0.008; // המסגרת
  const asp = ev ? 176 / 304 : 176 / 256; // הקנבס של ui/carnav.js
  const far = phone ? 0.66 : 0.76, out0 = phone ? 0.05 : 0.025; // המרחק מהעין: פני הלוח, ולא יותר מ-76 ס"מ (טלפון — 66)
  const wheelK = Math.min(0.4, (rig.R + 0.02) / Math.max(0.3, eyeD - rig.wD)); // ההגה, כפי שהוא נראה מהעין
  let dz = Math.max(0.45, Math.min(far, eyeD - (dR + out0))), sw, sh, xc, yLo, X, N, Up, dC;
  // כל המידות — ביחס למרחק (כך הגודל בתמונה אחיד בכל דגם); אם צריך להקדים את המסך כדי שלא ייכנס ללוח — מחשבים שוב מהמרחק החדש
  for (let it = 0; it < 4; it++) {
    sw = dz * (ev ? 0.254 : old ? 0.19 : phone ? 0.21 : 0.23); sh = 2 * (sw - b) * asp + 2 * b;
    xc = rig.xs + Math.max(0.33, wheelK) * dz + sw; // הקצה השמאלי — מימין להגה
    // לגובה: מעט מעל הלוח, אבל כולו מתחת לקו הכביש (בטנדר הישן הלוח גבוה — הטלפון עומד עליו, והרדיו נשאר גלוי מתחתיו); כשהלוח נמוך מאוד — גבוה יותר, שכל המסך יהיה בתמונה
    const y1 = Math.min(Math.max(yB + (phone ? 0.07 : 0.06), eyeY - 0.68 * dz + sh), eyeY - (old ? 0.04 : 0.21) * dz, K.yGlass(eyeD - dz - 0.02, Math.abs(xc) + sw) - 0.02);
    yLo = y1 - sh;
    const yaw = 0.13, t = Math.max(0.1, Math.min(0.3, Math.atan2(eyeY - y1 + sh / 2, dz) * 0.4)); // מוטה מעט אל הנהג; יותר מזה — הכיתוב נראה עקום
    // X — לאורך המסך, N — אל הנהג (שמאלה, למעלה ואחורה), Up
    X = [Math.cos(yaw), 0, Math.sin(yaw)]; N = [-Math.sin(yaw) * Math.cos(t), Math.sin(t), Math.cos(yaw) * Math.cos(t)]; Up = cross(N, X);
    dC = eyeD - dz;
    for (const x of [-sw, -sw / 2, 0, sw / 2, sw]) for (let k = 0; k <= 8; k++) {
      const y = (sh * k) / 8, Y = yLo + Up[1] * y; if (Y > yB + 0.01) continue;
      dC = Math.max(dC, D.face(Math.max(-D.hw, Math.min(D.hw, xc + X[0] * x)), Math.min(Y, yB)) + 0.024 - (X[2] * x + Up[2] * y));
    }
    const nz = Math.max(0.42, eyeD - dC); if (nz > dz - 0.004) break; dz = nz;
  }
  const C0 = [xc, yLo, z(dC)];
  const P = (x, y, e) => at(C0, X, Up, N, x, y, e);
  const q = (x0, x1, y0, y1, a, e) => quad(B, P(x0, y0, e), P(x1, y0, e), P(x1, y1, e), P(x0, y1, e), a, N);
  const Fr = M(phone ? '#101214' : '#1a1c1f', 0.1, 0.45);
  // הגוף: שפה עם פינות קטומות, ודפנות
  const c = phone ? 0.014 : 0.008, th = phone ? 0.01 : 0.018;
  const O = [[-sw + c, 0], [sw - c, 0], [sw, c], [sw, sh - c], [sw - c, sh], [-sw + c, sh], [-sw, sh - c], [-sw, c]];
  poly(B, O.map(([x, y]) => P(x, y, 0)), Fr, N);
  const ring = (e) => O.concat([O[0]]).map(([x, y]) => P(x, y, e));
  sheet(B, [ring(0), ring(-th)], Fr, (m) => sub(m, P(0, sh / 2, -th / 2)), 0.7);
  // הזרוע: מגב המסך אל הלוח (כשהמסך עומד מעליו), ובטלפון — שתי לשוניות שאוחזות אותו
  const foot = [xc, yB - 0.03, z(Math.min(dR - 0.05, dC - 0.03))];
  if (phone || yLo + sh * 0.3 > yB) tube(B, foot, P(0, sh * 0.3, -th), 0.017, 0.012, 4, Fr);
  if (phone) for (const s of [-1, 1]) quad(B, P(s * 0.03 - 0.012, -0.004, 0.003), P(s * 0.03 + 0.012, -0.004, 0.003), P(s * 0.03 + 0.012, 0.005, 0.003), P(s * 0.03 - 0.012, 0.005, 0.003), M(pal.spoke, 0.4, 0.4), N);
  const n0 = B.n, Em = (h) => { return M(h, 0, 0.6, 1); };
  // מפה במצב לילה: קרקע, פארק, נחל, רשת רחובות, כביש ראשי אלכסוני — והמסלול המואר עם חץ המיקום
  const st = (x0, y0, x1, y1, t, a, e) => { const dx = x1 - x0, dy = y1 - y0, l = Math.hypot(dx, dy) || 1, u = (-dy / l) * t, v = (dx / l) * t; quad(B, P(x0 + u, y0 + v, e), P(x0 - u, y0 - v, e), P(x1 - u, y1 - v, e), P(x1 + u, y1 + v, e), a, N); };
  const X0 = -sw + b, X1 = sw - b, Y0 = b, Y1 = sh - b, mx = (k) => X0 + (X1 - X0) * k, my = (k) => Y0 + (Y1 - Y0) * k, Rd = Em('#8f9aa6');
  // הקרקע — המרובע של הניווט החי: שמאל־למטה, ימין־למטה, ימין־למעלה (הסדר קבוע — cockpit.js)
  { const a = { ...Em('#3a434e'), g: CK.nav }; for (const [x, y] of [[X0, Y0], [X1, Y0], [X1, Y1], [X0, Y0], [X1, Y1], [X0, Y1]]) { const p = P(x, y, 0.002); B.vert(p[0], p[1], p[2], N[0], N[1], N[2], a); } }
  q(mx(0.06), mx(0.3), my(0.6), my(0.92), Em('#3c8a56'), 0.003);
  st(X1, my(0.18), mx(0.55), Y0 + 0.012, 0.0075, Em('#2f74b0'), 0.003);
  if (K.id !== 'micro') { st(X0, my(0.48), X1, my(0.48), 0.0022, Rd, 0.0036); st(mx(0.74), Y0, mx(0.74), Y1, 0.0022, Rd, 0.0036); }
  st(mx(0.28), Y0, mx(0.52), Y1, 0.0042, Em('#d8dee4'), 0.0042);
  K.noAO.push([n0, B.n]);
  for (let i = n0; i < B.n; i++) for (let k = 0; k < 3; k++) B._col[i * 3 + k] *= 1.6;
  // המסלול (צהוב מואר): לאורך הכביש הראשי ואז ימינה, וחץ המיקום
  const x48 = mx(0.28 + 0.24 * 0.48), y48 = my(0.48), gl = (p) => glowPoly(K, p.map(([x, y]) => P(x, y, 0.0052)), N), rw = 0.0021;
  gl([[mx(0.33) - rw, my(0.2)], [mx(0.33) + rw, my(0.2)], [x48 + rw, y48], [x48 - rw, y48]]); gl([[x48, y48 - rw], [mx(0.74), y48 - rw], [mx(0.74), y48 + rw], [x48, y48 + rw]]);
  gl([[mx(0.33) - 0.0085, my(0.1)], [mx(0.33) + 0.0085, my(0.1)], [mx(0.33) + 0.002, my(0.3)]]);
  // המהירות בחשמלית (אין לה שעונים): חלון קטן משמאל, מעל שורת היעד (ui/carnav.js — SPD)
  if (ev) digitsAt(K, P(mx(8 / 304), my(54 / 176), 0.005), P(mx(92 / 304), my(54 / 176), 0.005), P(mx(92 / 304), my(90 / 176), 0.005), N);
}

// ההגה: חישוק עבה עם אחיזות, שלוש זרועות בעובי אמיתי, כרית קמורה עם סמל, גל וידיות איתות
function steering(K, dash) {
  const { B, pal, rig, L } = K, big = rig.big, old = pal === PALS.old, sport = pal === PALS.sport;
  const Wa = M(pal.wheel, 0, old ? 0.35 : 0.55, CK.rim), Wg = M(sport ? pal.acc : pal.wheel, 0, 0.6, CK.rim);
  const C = [rig.xs, rig.wY, rig.wD - L / 2];
  // מסגרת ההגה: X ימינה, V "למעלה" במישור ההגה (נוטה קדימה), N — הנורמל אל הנהג
  const t = rig.tilt, X = [1, 0, 0], V = [0, Math.cos(t), -Math.sin(t)], N = [0, Math.sin(t), Math.cos(t)];
  const R = rig.R, rt = old ? 0.012 : big ? 0.018 : 0.0175, nu = K.lite ? 16 : 18, nv = 3; // הפאה הרביעית (קדימה, אל הלוח) לא נראית — לא נבנית
  const rad = (a) => { const q = add(mul(X, Math.cos(a)), mul(V, Math.sin(a))); return q; };
  const flat = (a) => (sport ? Math.min(1, 0.84 / Math.max(0.01, -Math.sin(a))) : 1); // הגה קטום מלמטה
  const pr = (a, b) => { const rd = rad(a), n = add(mul(rd, Math.cos(b)), mul(N, Math.sin(b))); return [add(C, add(mul(rd, R * flat(a)), mul(n, rt))), n]; };
  for (let i = 0; i < nu; i++) {
    const a0 = (i / nu) * Math.PI * 2, a1 = ((i + 1) / nu) * Math.PI * 2;
    const a = i === (nu >> 2) || i === (nu >> 2) - 1 ? Wg : Wa; // סמן "12" אדום בספורט
    for (let j = 0; j < nv; j++) {
      const b0 = (j / 2 - 0.25) * Math.PI, b1 = (j / 2 + 0.25) * Math.PI;
      const [p00, n00] = pr(a0, b0), [p01, n01] = pr(a0, b1), [p10, n10] = pr(a1, b0), [p11, n11] = pr(a1, b1);
      triN(B, p00, p10, p11, n00, n10, n11, a); triN(B, p00, p11, p01, n00, n11, n01, a);
    }
  }
  // הזרועות (פנים, גב ושתי דפנות) — מתכת מוברשת; המקום מול הכרית
  const Sp = M(pal.spoke, old ? 0.6 : 0.35, 0.4, CK.wheel), Hub = M(pal.wheel, 0, 0.6, CK.wheel);
  const loc = (a, b, c) => at(C, X, V, N, a, b, c);
  for (const ang of old ? [0, Math.PI] : [0, Math.PI, -Math.PI / 2]) {
    const rd = [Math.cos(ang), Math.sin(ang)], sd = [-rd[1], rd[0]], dn = ang < 0;
    const w0 = dn ? 0.022 : 0.025, w1 = dn ? 0.017 : 0.014, e = R * flat(ang) - rt * 0.6;
    const q = (r, w, c) => loc(rd[0] * r + sd[0] * w, rd[1] * r + sd[1] * w, c);
    const ring = (r, w, c) => [q(r, -w, c - 0.012), q(r, -w, c), q(r, w, c), q(r, w, c - 0.012)];
    sheet(B, [ring(0.05, w0, -0.012), ring(e, w1, 0.004)], (r, c) => (c === 1 ? Sp : Hub), (m) => add(sub(m, loc(rd[0] * R * 0.5, rd[1] * R * 0.5, -0.01)), mul(N, 0.02)), 0.95);
  }
  // הכרית (כרית האוויר): מתאר מעוגל עם שיפוע, פנים קמורים וסמל
  const kp = big ? 1.15 : old ? 0.62 : 1;
  const oc = [[-0.07, 0.022], [-0.045, 0.052], [0.045, 0.052], [0.07, 0.022], [0.056, -0.042], [0, -0.062], [-0.056, -0.042]].map(([a, b]) => [a * kp, b * kp]);
  const lo = (k, c) => oc.concat([oc[0]]).map(([a, b]) => loc(a * k, b * k, c));
  sheet(B, [lo(1.02, -0.022), lo(0.76, 0.012)], Hub, (m) => add(sub(m, loc(0, 0, -0.03)), mul(N, 0.02)), 0.4);
  poly(B, lo(0.76, 0.012).slice(0, 7), Hub, N);
  // הסמל: ברק (טורבו)
  for (const q of [[[0.007, 0.021], [-0.013, -0.004], [0.004, -0.002]], [[-0.007, -0.025], [0.013, 0], [-0.004, -0.002]]]) poly(B, q.map(([a, b]) => loc(a * kp, b * kp, 0.0135)), Sp, N);
  // הגל (לא מסתובב) וידיות האיתות והמגבים
  const colEnd = [rig.xs, Math.min(dash.yB - 0.07, rig.wY - 0.05), dash.dR - 0.06 - L / 2];
  tube(B, loc(0, 0, -0.028), colEnd, 0.036, 0.05, 4, M(pal.dash, 0, 0.7));
  const St = M('#25272a', 0, 0.5);
  for (const s of [-1, 1]) { const a = loc(s * 0.03, 0, -0.05), b = loc(s * 0.15, 0.03, -0.045), u = mul(V, 0.009); quad(B, sub(a, u), sub(b, u), add(b, u), add(a, u), St, N); quad(B, sub(a, u), sub(b, u), add(b, u), add(a, u), St, mul(N, -1)); }
}

// קונסולה מרכזית: מפל מהלוח, משטח עם ידית הילוכים ושני בתי כוס, ומשענת יד מרופדת בין המושבים
function consoleC(K, dash) {
  const { B, pal, rig, z, dEnd, S } = K;
  const Ca = M(pal.dash, 0, 0.65), Ar = M(pal.seat, 0, pal.lea ? 0.5 : 0.8);
  const y0 = rig.ySeat, yT = Math.min(rig.hipY + 0.05, dash.yLow - 0.03), w = 0.095;
  const d0 = dash.dR - 0.09, d1 = Math.min(rig.hipD + 0.24, dEnd - 0.02), dA = rig.hipD - 0.1;
  if (d1 - d0 < 0.3) return;
  // שורות: מתחת ללוח → סוף המפל → לפני המשענת → המשענת (מוגבהת) → הקצה האחורי
  const row = (d, y) => [[-w, y0, z(d)], [-w * 0.8, y, z(d)], [w * 0.8, y, z(d)], [w, y0, z(d)]];
  const G = [row(d0, dash.yLow + 0.005), row(Math.min(d0 + 0.2, dA - 0.12), yT + 0.012), row(dA - 0.05, yT)];
  sheet(B, G, (r, c) => (c === 1 ? M(pal.fas, 0, 0.5) : Ca), (m) => [m[0], 0.05, 0], 0.7);
  const yA = Math.min(yT + 0.05, rig.hipY + 0.11);
  boxF(B, -w * 0.86, w * 0.86, y0, yA, z(dA - 0.05), z(d1), Ar, 'tlrn');
  boxOcc(K, -w, w, y0, yT - 0.01, z(d0), z(d1));
  // ידית ההילוכים: שרוול עור וידית (בחשמלית — בלי; שם מתג)
  const gz = z(Math.min(d0 + 0.26, dA - 0.1)), gx = 0.0;
  if (!K.ev) {
    tube(B, [gx, yT + 0.004, gz], [gx, yT + 0.055, gz + 0.006], 0.036, 0.012, 4, M(pal.bol, 0, 0.8));
    tube(B, [gx, yT + 0.055, gz + 0.006], [gx, yT + 0.105, gz + 0.012], 0.013, 0.021, 4, M(pal === PALS.lux ? pal.acc : pal.spoke, pal === PALS.lux ? 0 : 0.4, 0.35), true);
  }
  if (K.lite) return;
  const Hole = M('#0a0b0c', 0, 0.9, 1), cz = z(dA - 0.1);
  quad(B, [-0.06, yT + 0.006, cz - 0.035], [0.06, yT + 0.006, cz - 0.035], [0.06, yT + 0.004, cz + 0.035], [-0.06, yT + 0.004, cz + 0.035], Hole, [0, 1, 0]);
}

// ---------- הציפוי הפנימי: רצפה, מחיצת המנוע, דלתות, עמודים, מסילות הגג, תקרה, קיר אחורי ----------
// גוף המכונית חד־צדדי — בלי הציפוי רואים דרכו מבפנים
function lining(K, opt) {
  const { B, sp, pal, rig, S, info, L, z, dEnd, dFire, yFl, zones, open } = K, dm = info.d, bus = info.kind === 'bus';
  const Tr = M(pal.trim, 0, pal.lea ? 0.6 : 0.8), Tc = M(pal.trimC, 0, pal.lea ? 0.55 : 0.85), Fl = M(pal.floor, 0, 0.95, 1), Rf = M(pal.roof, 0, 0.9), Sl = M(pal.dashTop, 0, 0.7);
  const pt = (d, i) => { const [a, b, t] = S.tableAt(Math.max(0, Math.min(L, d))); return [a.pts[i][0] * (1 - t) + b.pts[i][0] * t, a.pts[i][1] * (1 - t) + b.pts[i][1] * t]; };
  const inX = (d, y) => sp.side(d, y) - 0.055;
  // הדלתות: תחנות לאורך — מחיצת המנוע, אחרי הלוח, סוף הדלת הקדמית, (סוף האחורית), סוף התא
  const doors = K.doors = doorPlan(S, info), fd = doors && info.kind === 'car' ? doors.front.c1 : null;
  let st = [dFire, K.dash.dR + 0.02];
  if (S.big) st = [dFire, dFire + 0.13, Math.max(K.dash.dR, dFire + 0.3) + 0.02];
  if (bus) { const q = st[st.length - 1]; for (let i = 1; i <= 4; i++) st.push(q + ((dEnd - q) * i) / 5); } else if (fd && fd < dEnd - 0.4) st.push(fd);
  if (!bus && dEnd - st[st.length - 1] > 1.95) st.push((dEnd + st[st.length - 1]) / 2);
  st.push(dEnd);
  if (doors) {
    // תחנות בקצות הדלתות: שם הדיפון נחתך, וזז עם הדלת (mesh_doors.js)
    const s1 = st[1];
    for (const q of doors.list) for (const d of [q.c0, q.c1]) if (d > dFire + 0.04 && d < dEnd - 0.03 && !st.some((x) => Math.abs(x - d) < 0.012)) st.push(d);
    st.sort((a, b) => a - b); K.toe = s1;
  }
  K.cut = [];
  const yS = (d) => { const p = pt(d, 11); return Math.min(p[1], dm.belt + 0.06); };
  const arm = yFl + (dm.belt - yFl) * 0.52;
  const arch = S.dA + S.ra, flo = [];
  for (const s of [-1, 1]) {
    const col = (d) => {
      const y = yS(d), x1 = Math.min(inX(d, y - 0.05), inX(d, arm)), xg = pt(d, 11)[0];
      const xl = info.kind === 'car' && d < arch ? Math.min(x1, dm.W / 2 - 0.3) : Math.min(inX(d, yFl + 0.12), x1); // ליד הקשת — פנימה מהגלגל
      return [[s * xl, yFl, z(d)], [s * (Math.max(xl, x1 - 0.004)), arm, z(d)], [s * x1, y - 0.045, z(d)], [s * (x1 + 0.012), y - 0.008, z(d)], [s * Math.max(x1 + 0.014, xg - 0.006), y + 0.008, z(d)]];
    };
    flo.push(st.map((d) => col(d)[0]));
    const C = st.map(col), n0 = B.n;
    if (!K.cardX) K.cardX = (d, y) => { // חצי הרוחב של הדיפון בנקודה — לעובי הדלת
      let k = 0; while (k < st.length - 2 && st[k + 1] < d) k++;
      const at = (c) => { let i = 0; while (i < 3 && c[i + 1][1] < y) i++; const p = c[i], q = c[i + 1], t = Math.max(0, Math.min(1, (y - p[1]) / Math.max(1e-6, q[1] - p[1]))); return Math.abs(p[0] + (q[0] - p[0]) * t); };
      const t = Math.max(0, Math.min(1, (d - st[k]) / (st[k + 1] - st[k]))), a = at(C[k]);
      return a + (at(C[k + 1]) - a) * t;
    };
    sheet(B, C[0].map((_, r) => C.map((c) => c[r])), (r) => (r === 0 ? Tr : r === 1 ? Tc : Sl), (m) => [-s, m[1] > dm.belt - 0.02 ? 1 : 0, 0], 0.8);
    if (bus) { if (s < 0) K.cut.push([n0, B.n]); continue; }
    // משענת יד עם מגירה, ידית פתיחה ורמקול — בדלת הקדמית; משענת יד באחורית
    const ds = [[Math.max(K.dash.dR + 0.12, rig.hipD - 0.42), Math.min(rig.hipD + 0.2, (fd || dEnd) - 0.08)]];
    if (fd && K.rear && K.id !== 'police') ds.push([K.rear.hipD - 0.36, Math.min(K.rear.hipD + 0.08, dEnd - 0.15)]);
    ds.forEach(([a, b], k) => {
      if (b - a < 0.2) return;
      const xa = Math.min(inX(a, arm), inX(b, arm)) - 0.004, xi = xa - 0.055, y = arm + 0.035;
      quad(B, [s * xa, y, z(a)], [s * xi, y, z(a + 0.03)], [s * xi, y, z(b)], [s * xa, y, z(b)], M(pal.seat, 0, 0.7), [0, 1, 0]);
      quad(B, [s * xi, y, z(a + 0.03)], [s * xi, y, z(b)], [s * (xa - 0.01), y - 0.075, z(b)], [s * (xa - 0.01), y - 0.075, z(a)], Tr, [-s, -0.3, 0]);
      if (k) return;
      quad(B, [s * xa, y, z(a)], [s * xi, y, z(a + 0.03)], [s * (xa - 0.01), y - 0.075, z(a)], [s * (xa - 0.01), y - 0.075, z(a)], Tr, [0, 0, -1]);
      const xh = inX(a + 0.1, y + 0.08) - 0.008;
      quad(B, [s * xh, y + 0.07, z(a + 0.03)], [s * xh, y + 0.07, z(a + 0.16)], [s * xh, y + 0.095, z(a + 0.16)], [s * xh, y + 0.095, z(a + 0.03)], M(pal.spoke, 0.5, 0.35), [-s, 0, 0]);
    });
    if (doors && !info.ds.cab) doorCards(K, s, arm, ds); // תורן: הדלת גבוהה מהעין, ומספיקה משענת היד
    K.cut.push([n0, B.n]);
  }
  // רצפה, רצפת הרגליים המשופעת ומחיצת המנוע — רצועה אחת
  // הקצוות = תחתית לוחות הדלת בדיוק (בלי חריץ)
  const xF = inX(dFire, K.dash.yLow), fr = st.map((_, k) => [flo[0][k], flo[1][k]]).reverse();
  const f0 = fr.pop(), toe = Math.min(dFire + (S.big ? 0.1 : 0.3), (K.toe || st[1]) - 0.02);
  // תחנות שלפני רצפת הרגליים המשופעת — בגובה שלה
  const xAt = (k) => { let i = 0; while (i < st.length - 2 && st[i + 1] < toe) i++; const t = (toe - st[i]) / (st[i + 1] - st[i]); return flo[k][i][0] + (flo[k][i + 1][0] - flo[k][i][0]) * t; };
  const pre = []; while (st[st.length - 1 - (fr.length - 1)] < toe + 0.005 && fr.length > 1) { const q = fr.pop(), d = q[0][2] + L / 2; if (d < toe - 0.02) pre.push(q.map((p) => [p[0], yFl + 0.14 * (toe - d) / (toe - dFire - 0.02), p[2]])); }
  fr.push([0, 1].map((k) => [xAt(k), yFl, z(toe)]), ...pre, [0, 1].map((k) => [f0[k][0], yFl + 0.14, z(dFire + 0.02)]), [[-xF, K.dash.yLow, z(dFire + 0.02)], [xF, K.dash.yLow, z(dFire + 0.02)]]);
  sheet(B, fr, Fl, [0, 1, 0.1], 0.9);
  // דוושות
  if (!bus && pal !== PALS.old && dFire + 0.3 < rig.hipD - 0.4) for (const [x, w] of [[0.09, 0.022], [-0.02, 0.035]]) quad(B, [rig.xs + x - w, yFl + 0.06, z(dFire + 0.24)], [rig.xs + x + w, yFl + 0.06, z(dFire + 0.24)], [rig.xs + x + w, yFl + 0.17, z(dFire + 0.17)], [rig.xs + x - w, yFl + 0.17, z(dFire + 0.17)], M(pal === PALS.sport ? '#b9bfc5' : '#4a4d52', 0.3, 0.5), [0, 0.4, 1]);
  // מסילת הגג: מראש החלון אל שפת השמשה / התקרה (מיתר — תמיד בתוך הפח). בג'יפ פתוח — רק מסגרת השמשה
  const ry = (d, i) => { const p = pt(d, i); return [Math.max(0, p[0] - 0.012), p[1] - 0.012]; };
  // העמוד הקדמי: רצועה דקה לאורך קו הדלת (מהעין ~5°, כמו רכב אמיתי). הפח שמאחוריו רחב יותר (~20 ס"מ), אבל הוא חד־צדדי —
  // מבפנים רואים דרכו את הכביש כמו דרך השמשה
  const POST = S.big ? 0.075 : 0.06;
  const rl = []; // תחנות [d, הנקודה הפנימית]
  const dc0 = S.k1 - 0.025, dc1 = zones.bandsR ? dEnd - 0.25 : S.gap ? S.k2 - 0.01 : S.boxy ? dEnd + 0.02 : Math.min(S.k2 + 0.03, dEnd);
  const nW = S.big ? 3 : 2;
  for (const k of S.big ? [0, 0.25, 0.62, 1] : [0, 0.62, 1]) { const d = S.k0 + 0.01 + (dc0 - S.k0 - 0.01) * k, o = ry(d, 15), q = ry(d, 19), l = Math.hypot(q[0] - o[0], q[1] - o[1]) || 1, k1 = Math.min(1, POST / l); rl.push([d, [o[0] + (q[0] - o[0]) * k1, o[1] + (q[1] - o[1]) * k1]]); }
  if (!open) {
    const nR = bus ? 5 : Math.max(2, Math.min(3, Math.round((dc1 - dc0) / 0.8)));
    const aF = S.nu ? S.nu.arcFt || 0.3 : 0, RT = S.nu ? [aF * 0.35, aF, (1 + aF) / 2, 1] : Array.from({ length: nR }, (_, i) => (i + 1) / nR); // גג מקושת (r9-cars): התקרה עוקבת אחרי הקשת — מיתר ישר עבר מתחת לעין הנהג
    for (const t of RT) { const d = dc0 + (dc1 - dc0) * t; const p = pt(d, 18); rl.push([d, [p[0] - 0.045, p[1] - 0.03]]); }
    if (!S.boxy) for (const k of [0.5, 0.96]) { const d = S.k2 + (S.k3 - S.k2) * k; const q = ry(d, 19); rl.push([d, [q[0] - (k < 0.6 ? 0.1 : 0.06), q[1] - 0.004]]); }
  }
  const crease = nW; // מכאן הנקודה הפנימית היא קצה התקרה
  for (const s of [-1, 1]) {
    sheet(B, [rl.map(([d]) => { const p = ry(d, 15); return [s * p[0], p[1] - (d > S.k2 + 0.05 && !S.boxy ? 0.04 : 0.016), z(d)]; }), rl.map(([d, q]) => [s * q[0], q[1], z(d)])], Rf, (m) => [-s, -0.6, 0], 0.5);
    // עמודים בין החלונות: מראש הדלת אל המסילה
    if (open) continue;
    const bands = ((s > 0 && zones.bandsR) || zones.bands).filter(([a, b]) => b > a && a > S.k0 + 0.05 && b < dEnd + 0.02).concat(S.big ? [[S.k0 + 0.03, S.k0 + 0.07]] : []);
    const lastE = zones.side.length ? zones.side[zones.side.length - 1][1] : S.k1;
    if (bus && s > 0) for (const [a, b] of zones.busDoors) bands.push([a, a + 0.05], [b - 0.05, b], [(a + b) / 2 - 0.02, (a + b) / 2 + 0.02]);
    const tailC = zones.bandsR ? [lastE, dEnd - 0.3] : S.boxy ? [lastE, dEnd + 0.03] : [lastE, S.k3 - 0.02];
    if (tailC[1] > tailC[0] + 0.03) { if (S.boxy || tailC[1] - tailC[0] < 0.2) bands.push(tailC); else {
      // נקודות השבירה — כמו תחנות המסילה, כדי שלא יישאר חריץ ביניהן
      const cut = [tailC[0], ...[S.k2 + 0.03, S.k2 + (S.k3 - S.k2) * 0.5].filter((d) => d > tailC[0] + 0.12 && d < tailC[1] - 0.05), tailC[1]];
      for (let i = 1; i < cut.length; i++) bands.push([cut[i - 1], cut[i]]);
    } }
    const e0 = bus ? 0.03 : info.cabOnly ? 0.05 : 0.016;
    for (const [a, b] of bands) {
      const q = (d, i) => { const p = pt(d, i); return [s * (p[0] - 0.016), p[1] + (i === 11 ? -0.01 : 0.012), z(d)]; };
      quad(B, q(a - e0, 11), q(b + e0, 11), q(b + e0, 15), q(a - e0, 15), Rf, [-s, 0, 0]);
    }
  }
  // תקרה: בין המסילות, קמורה מעט; לוח זכוכית כהה בדגמי הגג הפנורמי; מגיני שמש
  if (!open) {
    const top = rl.slice(crease, S.boxy ? undefined : rl.length - 2);
        sheet(B, [-1, 0, 1].map((s) => top.map(([d, q]) => (s ? [s * q[0], q[1], z(d)] : [0, Math.max(q[1], sp.sf.topY(d, 0) - 0.03), z(d)]))), Rf, [0, -1, 0], 0.5);
    const feat = new Set(info.ds.feat || []);
    if (feat.has('pano') || feat.has('glassRoof') || feat.has('sun')) {
      const a = S.k1 + 0.22, b = feat.has('sun') ? a + 0.5 : Math.min(dEnd - 0.4, S.k2 - 0.15), x = dm.W * 0.24;
      const y = (d) => Math.min(sp.sf.topY(d, 0), sp.sf.topY(d, x)) - 0.05;
      quad(B, [-x, y(a), z(a)], [x, y(a), z(a)], [x, y(b), z(b)], [-x, y(b), z(b)], M('#1f2a36', 0, 0.2), [0, -1, 0]);
    }
    const dv = S.k1 + 0.02, yv = (x) => sp.sf.topY(dv, Math.abs(x)) - 0.045;
    if (!bus) for (const s of [-1, 1]) quad(B, [s * 0.13, yv(0.13), z(dv)], [s * dm.W * 0.31, yv(dm.W * 0.31) - 0.006, z(dv)], [s * dm.W * 0.31, yv(dm.W * 0.31) - 0.012, z(dv + 0.17)], [s * 0.13, yv(0.13) - 0.012, z(dv + 0.17)], M(pal.roof, 0, 0.9), [0, -1, 0]);
  }
  mirror(K, open);
  // הקיר האחורי (מאחורי המושבים / בתא המטען / גב הקבינה); בגג קופסה — גם מסגרת החלון האחורי
  let yb = opt.backTop != null ? opt.backTop : dm.belt;
  const xb = Math.max(0.2, Math.min(inX(dEnd, Math.min(yb, dm.belt) - 0.1), inX(dEnd, yb), inX(dEnd, yFl + 0.1)) + 0.03);
  const b0 = B.n;
  if (K.wall || K.full) {
    const p = pt(dEnd, 15), xt = p[0] - 0.02, y = p[1] - 0.01, W0 = Math.max(xb, pt(dEnd, 11)[0] - 0.02), kT = info.ds.ownRear ? (pt(dEnd, 18)[0] - 0.12) / xt : 0.93, q = (x, y1) => [x, y1, z(dEnd)];
    const xl = Math.abs(flo[1][st.length - 1][0]) + 0.01;
    quad(B, q(-xl, yFl), q(xl, yFl), q(W0, dm.belt), q(-W0, dm.belt), Tr, [0, 0, -1]);
    quad(B, q(-W0, dm.belt), q(W0, dm.belt), q(xt, y), q(-xt, y), Tr, [0, 0, -1]);
    quad(B, q(-xt, y), q(xt, y), q(xt * kT, yb + 0.02), q(-xt * kT, yb + 0.02), Tr, [0, 0, -1]);
  } else quad(B, [-xb, yFl, z(dEnd)], [xb, yFl, z(dEnd)], [xb, yb, z(dEnd)], [-xb, yb, z(dEnd)], Tr, [0, 0, -1]);
  if (!S.boxy && !open && S.k3 - S.k2 < 0.2) {
    // חלון אחורי זקוף (טנדר): לוח מתחתיו ופס מעליו
    const d1 = S.k3 - 0.04, d0 = S.k2 + 0.03, p1 = sp.sf.topY(d1, 0), p0 = sp.sf.topY(d0, 0), x1 = pt(d1, 15)[0], x0 = pt(d0, 15)[0], yr = sp.sf.topY(d0 - 0.03, x0 * 0.9) - 0.012;
    quad(B, [-xb, yb, z(dEnd)], [xb, yb, z(dEnd)], [x1, p1, z(d1 - 0.012)], [-x1, p1, z(d1 - 0.012)], Rf, [0, 0, -1]);
    quad(B, [-x0 - 0.02, p0, z(d0 - 0.012)], [x0 + 0.02, p0, z(d0 - 0.012)], [x0 * 0.9, yr, z(d0 - 0.03)], [-x0 * 0.9, yr, z(d0 - 0.03)], Rf, [0, 0, -1]);
  }
  if (S.boxy && !open && !K.wall && !K.full) {
    const yt = sp.sf.topY(dEnd, 0) - 0.04, xt = pt(dEnd, 15)[0] - 0.02, gy1 = dm.H - 0.1, gx = xb - 0.14;
    if (gy1 > yb + 0.1) {
      quad(B, [-xt, gy1, z(dEnd)], [xt, gy1, z(dEnd)], [xt * 0.94, yt, z(dEnd)], [-xt * 0.94, yt, z(dEnd)], Rf, [0, 0, -1]);
      for (const s of [-1, 1]) quad(B, [s * gx, yb, z(dEnd)], [s * xb, yb, z(dEnd)], [s * xt, gy1, z(dEnd)], [s * gx, gy1, z(dEnd)], Rf, [0, 0, -1]);
    }
  }
  K.back = [b0, B.n];
}

// הדיפון של הדלת: רמקול, כיס, ידית משיכה ופס קישוט. d — לאורך, y — גובה; הכול על הלוח עצמו (cardX). s — הצד
function doorCards(K, s, arm, arms) {
  const { B, pal, yFl, z } = K, rgb = M(pal.dashTop, 0, 0.8), deep = M('#0b0c0d', 0, 0.9), met = M(pal.spoke, 0.5, 0.35), card = M(pal.trimC, 0, 0.8);
  K.doors.list.forEach((q, k) => {
    const from = { detail: B.n }, y0 = Math.max(q.y0, yFl) + 0.035, X = (d, y, o) => [s * (K.cardX(d, y) - o), y, z(d)], back = q.arc ? Math.min(q.c1, q.arc.out[0][0]) : q.c1;
    const w = back - q.c0, h = arm - 0.06 - y0;
    if (w < 0.35 || h < 0.1) return;
    // רמקול: טבעת ורשת
    const r = Math.min(0.078, h * 0.42), dc = q.c0 + 0.09 + r, yc = y0 + r + 0.01, n = 8, P = (rr, o, j) => { const t = (j / n) * Math.PI * 2; return X(dc + Math.cos(t) * rr, yc + Math.sin(t) * rr, o); };
    for (let j = 0; j < n; j++) { if (!k) quad(B, P(r, 0.004, j), P(r, 0.004, j + 1), P(r * 0.84, 0.012, j + 1), P(r * 0.84, 0.012, j), rgb, [-s, 0, 0]); triN(B, X(dc, yc, 0.007), P(r * 0.84, 0.009, j), P(r * 0.84, 0.009, j + 1), ...Array(3).fill([-s, 0, 0]), deep); }
    // כיס: לוח שבולט 4 ס"מ, ופתח כהה מעליו
    const a = dc + r + 0.07, b = back - 0.07, yp = y0 + Math.min(0.15, h * 0.75);
    if (b - a > 0.18) {
      quad(B, X(a, y0, 0.018), X(b, y0, 0.018), X(b, yp, 0.042), X(a, yp, 0.042), card, [-s, 0, 0]);
      quad(B, X(a, yp, 0.042), X(b, yp, 0.042), X(b, yp - 0.012, 0.002), X(a, yp - 0.012, 0.002), deep, [0, 1, 0]);
      quad(B, X(a, y0, 0.018), X(a, yp, 0.042), X(a, yp, 0.001), X(a, y0, 0.001), card, [0, 0, -1]);
      quad(B, X(b, y0, 0.018), X(b, yp, 0.042), X(b, yp, 0.001), X(b, y0, 0.001), card, [0, 0, 1]);
    }
    // פס קישוט מעל משענת היד, לכל אורך הדלת
    const yk = arm + 0.135; if (yk < K.info.d.belt - 0.09) quad(B, X(q.c0 + 0.05, yk, 0.005), X(q.c1 - 0.05, yk, 0.005), X(q.c1 - 0.05, yk + 0.016, 0.005), X(q.c0 + 0.05, yk + 0.016, 0.005), met, [-s, 0, 0]);
    // ידית פתיחה גם מאחור
    const g = arms[k]; if (k && g) { const d = Math.max(q.c0 + 0.08, g[0] - 0.02), y = arm + 0.09; quad(B, X(d, y, 0.012), X(d + 0.12, y, 0.012), X(d + 0.12, y + 0.022, 0.012), X(d, y + 0.022, 0.012), met, [-s, 0, 0]); }
    markDoor({ detail: B }, from, q.code + (s > 0 ? 1 : 0));
  });
}

// מראה פנימית: זרוע, בית מעוגל ומראה כחלחלה אל הנהג
function mirror(K, open) {
  const { B, S, sp, z, info } = K;
  if (info.kind !== 'car' && info.kind !== 'bus') return;
  const bus = info.kind === 'bus';
  const d = S.k0 + (S.k1 - S.k0) * (bus ? 1 : 0.8) + (bus ? 0.12 : 0.05), yT = sp.sf.topY(d, 0) - 0.012;
  const w = bus ? 0.16 : 0.088, h = bus ? 0.03 : 0.025, y = Math.min(yT - 0.075, K.yEye + 0.13 < yT - 0.075 ? Math.max(yT - 0.11, K.yEye + 0.1) : yT - 0.075), c = [0, y, z(d + 0.05)];
  const F = norm([-0.35, 0, 1]), X = norm(cross([0, 1, 0], F)), U = [0, 1, 0];
  const o = [[-1, -0.5], [-0.86, -1], [0.86, -1], [1, -0.5], [1, 0.5], [0.86, 1], [-0.86, 1], [-1, 0.5]];
  const Hs = M('#1c1e21', 0, 0.5);
  sheet(B, [o.concat([o[0]]).map(([a, b]) => at(c, X, U, F, a * w * 0.8, b * h * 0.7, -0.03)), o.concat([o[0]]).map(([a, b]) => at(c, X, U, F, a * w, b * h, 0))].map((r) => r.filter((_, i) => i % 2 === 0)), Hs, (m) => add(sub(m, c), mul(F, -0.01)), 0.2);
  // הזכוכית: שמיים חיוורים למעלה, קו אופק בהיר, וכביש כהה למטה (מעבר בצבעי הקודקודים); מסגרת דקה כהה סביבה
  const n0 = B.n, Gl = M('#ffffff', 0, 0.5, 1), kx = w * 0.95, ky = h * 0.86, m = (a, b) => at(c, X, U, F, a * kx, b * ky, 0.001);
  const grad = (P, f) => { const i0 = B.n; poly(B, P.map(([a, b]) => m(a, b)), Gl, F); for (let i = i0; i < B.n; i++) { const t = Math.max(0, Math.min(1, f((B._pos[i * 3 + 1] - c[1]) / ky))), [c0, c1] = f.c; for (let k = 0; k < 3; k++) B._col[i * 3 + k] = c0[k] + (c1[k] - c0[k]) * t; } };
  const H0 = -0.1, sky = (v) => (v - H0) / (1 - H0), road = (v) => (v + 1) / (1 + H0);
  sky.c = [lin('#d9dcd8'), lin('#8296a6')]; road.c = [lin('#2c2e30'), lin('#6d6e6c')];
  poly(B, o.map(([a, b]) => at(c, X, U, F, a * w, b * h, 0)), Hs, F);
  grad([[-1, H0], [1, H0], [1, 0.5], [0.86, 1], [-0.86, 1], [-1, 0.5]], sky);
  grad([[-1, -0.5], [-0.86, -1], [0.86, -1], [1, -0.5], [1, H0], [-1, H0]], road);
  K.noAO.push([n0, B.n]);
  if (!open) quad(B, [-0.012, y + 0.01, z(d + 0.02)], [0.012, y + 0.01, z(d + 0.02)], [0.012, yT, z(d)], [-0.012, yT, z(d)], Hs, [0, 0, 1]);
}

// ---------- האביזרים לפי הדגם ----------
function extras(K, dash) {
  const { B, info, rig, S, sp, z } = K, id = info.base || info.id, { yB, dR, hw } = dash, feat = new Set(info.ds.feat || []);
  const Bk = M('#17191b', 0, 0.55);
  // קופסה על הלוח
  const onDash = (x, d, w, h, t, a, f = 'tlrn') => { const y = yB; boxF(B, x - w, x + w, y - 0.004, y + h, z(d) - t, z(d), a, f); return y; };
  const led = (x, y, zz, w, h, c, k = 2.2) => { const n0 = B.n; quad(B, [x - w, y, zz], [x + w, y, zz], [x + w, y + h, zz], [x - w, y + h, zz], M(c, 0, 0.6, 1), [0, 0, 1]); K.noAO.push([n0, B.n]); for (let i = n0 * 3; i < B.n * 3; i++) B._col[i] *= k; };
  if (feat.has('taxiSign')) {
    // מונה (ספרות אדומות + שורת סכום מוארת), תעודת נהג, ועץ ריח על המראה
    const x = 0.26, d = dR - 0.03, y = onDash(x, d, 0.075, 0.062, 0.07, Bk);
    led(x, y + 0.03, z(d) + 0.002, 0.062, 0.02, '#ff2a1a', 2.5); led(x - 0.03, y + 0.01, z(d) + 0.002, 0.03, 0.009, '#37d060');
    dash.on(hw * 0.5, hw * 0.72, dash.yLow + 0.12, dash.yAc - 0.02, M('#e9e6da', 0, 0.6), 0.006);
    const dm = S.k0 + (S.k1 - S.k0) * 0.8 + 0.1, ym = sp.sf.topY(dm, 0) - 0.15, G = M('#2f9a4a', 0, 0.8);
    for (const h of [[0, 0, 1], [0, 0, -1]]) poly(B, [[-0.028, ym - 0.085, z(dm)], [0.028, ym - 0.085, z(dm)], [0, ym, z(dm)]], G, h);
  }
  if (id === 'police' || id === 'policesuv') {
    // מחשב נייד על זרוע ליד הקונסולה, ומכשיר קשר עם נוריות
    const yb = Math.min(rig.hipY + 0.2, dash.yLow + 0.05), zb = z(dR + 0.2);
    boxF(B, 0.0, 0.27, yb - 0.018, yb, zb - 0.02, zb + 0.18, M('#3a3e44', 0.1, 0.5), 'tlrn');
    const P = (x, v) => [x, yb + v * 0.18, zb - 0.02 - v * 0.05];
    quad(B, P(0, 0), P(0.27, 0), P(0.27, 1), P(0, 1), Bk, [0, 0, 1]); quad(B, P(0, 0), P(0.27, 0), P(0.27, 1), P(0, 1), Bk, [0, 0, -1]);
    const n1 = B.n, Q = (x, v) => add(P(x, v), [0, 0, 0.003]);
    quad(B, Q(0.015, 0.1), Q(0.255, 0.1), Q(0.255, 0.92), Q(0.015, 0.92), M('#2d6fd0', 0, 0.5, 1), [0, 0, 1]); quad(B, add(Q(0.03, 0.62), [0, 0, 0.002]), add(Q(0.16, 0.62), [0, 0, 0.002]), add(Q(0.16, 0.8), [0, 0, 0.002]), add(Q(0.03, 0.8), [0, 0, 0.002]), M('#e8eef5', 0, 0.5, 1), [0, 0, 1]);
    K.noAO.push([n1, B.n]); for (let i = n1 * 3; i < B.n * 3; i++) B._col[i] *= 1.7;
    const y = onDash(0.33, dR - 0.03, 0.085, 0.045, 0.08, Bk);
    led(0.29, y + 0.016, z(dR - 0.03) + 0.002, 0.018, 0.014, '#ff3020'); led(0.345, y + 0.016, z(dR - 0.03) + 0.002, 0.018, 0.014, '#2a62ff', 3);
  }
  if (info.siren && info.id !== 'police' && info.id !== 'policesuv' || info.kind === 'truck') {
    // קשר עילי עם נוריות וכבל, וניירות על הלוח
    const d = S.k1 + 0.05, y = sp.sf.topY(d, 0.3) - 0.05;
    boxF(B, -0.2, 0.2, y - 0.07, y, z(d), z(d + 0.16), M('#2a2d31', 0, 0.6), 'blrn');
    led(-0.1, y - 0.05, z(d + 0.16) + 0.002, 0.05, 0.022, info.siren ? '#ff3020' : '#ffa62a'); led(0.08, y - 0.05, z(d + 0.16) + 0.002, 0.03, 0.022, info.siren ? '#2a62ff' : '#37d060', 2.6);
    const yp = yB + 0.006, x = hw * 0.55, zp = z(dR - 0.1);
    quad(B, [x - 0.1, yp, zp - 0.07], [x + 0.1, yp, zp - 0.09], [x + 0.11, yp, zp + 0.03], [x - 0.09, yp, zp + 0.04], M('#e6e4dc', 0, 0.8), [0, 1, 0]);
  }
  if (info.kind === 'bus') {
    // מכונת הכרטיסים לימין הנהג, ולוח לחצני הדלתות
    const x = rig.xs + 0.52, zt = z(dR + 0.12);
    boxF(B, x - 0.1, x + 0.1, yB - 0.2, yB + 0.14, zt - 0.14, zt, M('#e3b21c', 0, 0.5), 'tlrnb');
    led(x, yB + 0.03, zt + 0.002, 0.07, 0.07, '#3f9fd8', 1.8);
    for (const [k, c] of [[-0.09, '#36c25a'], [-0.05, '#e03a2a'], [-0.01, '#f0b52a']]) led(rig.xs - 0.3 + k, dash.yAc + 0.02, z(dash.face(rig.xs - 0.3, dash.yAc + 0.02)) + 0.006, 0.014, 0.022, c, 2);
  }
}

// ---------- הנהג (צללית) ----------
function driver(B, rig, info, S) {
  const id = info.base || info.id || '';
  const h = hash(id + ':drv');
  const skin = P(SKIN[h % SKIN.length]);
  const hair = P(id === 'oldpickup' ? '#8a857e' : HAIR[(h >>> 4) % HAIR.length]);
  const shirt = P(UNIFORM[id] || SHIRT[(h >>> 8) % SHIRT.length]);
  const pants = P(PANTS[(h >>> 12) % PANTS.length]);
  const L = S.L;
  const X = [1, 0, 0];
  const { U, F, H } = rig;
  const T = (a, b, c) => at(H, X, U, F, a, b, c);
  // ירכיים: מהירך קדימה (מעט למעלה) אל הברכיים
  const thigh = Math.max(0.2, Math.min(0.42, rig.hipD - (S.k0 + 0.12))); // לא קדימה מבסיס השמשה (מושב קדמי מאוד)
  for (const s of [-1, 1]) {
    const k = add(H, [s * 0.1, rig.big ? 0.0 : 0.07, -thigh]);
    tube(B, [H[0] + s * 0.095, H[1] - 0.01, H[2] + 0.02], k, 0.085, 0.06, 6, pants, true);
  }
  // פלג הגוף העליון: טבעות לאורך עמוד השדרה (רוחב, עומק, היסט קדימה)
  const rings = [[0.06, 0.165, 0.11, 0.0], [0.3, 0.19, 0.115, 0.01], [0.42, 0.2, 0.1, 0.0], [0.48, 0.158, 0.078, -0.005]];
  const nS = 10;
  const R = rings.map(([b, w, dpt, c0]) => {
    const pts = [], nrm = [];
    for (let k = 0; k < nS; k++) {
      const th = (k / nS) * Math.PI * 2 + Math.PI / nS;
      const cs = Math.cos(th), sn = Math.sin(th);
      const ex = 0.7;
      const x = w * Math.sign(cs) * Math.abs(cs) ** ex, y = c0 + dpt * Math.sign(sn) * Math.abs(sn) ** ex;
      pts.push(T(x, b, y));
      nrm.push(norm(at([0, 0, 0], X, U, F, x / (w * w), 0, (y - c0) / (dpt * dpt))));
    }
    return { pts, nrm, b };
  });
  for (let r = 0; r < R.length - 1; r++) {
    const A = R[r], Bq = R[r + 1];
    for (let k = 0; k < nS; k++) {
      const j = (k + 1) % nS;
      // הנורמל בטבעת העליונה של הכתפיים — נוטה למעלה
      const up = r === R.length - 2 ? 0.8 : 0;
      const nb = (i) => norm(add(Bq.nrm[i], mul(U, up)));
      triN(B, A.pts[k], Bq.pts[k], Bq.pts[j], A.nrm[k], nb(k), nb(j), shirt);
      triN(B, A.pts[k], Bq.pts[j], A.pts[j], A.nrm[k], nb(j), A.nrm[j], shirt);
    }
  }
  const top = R[R.length - 1], cTop = T(0, 0.5, -0.005);
  for (let k = 0; k < nS; k++) triN(B, cTop, top.pts[k], top.pts[(k + 1) % nS], U, U, U, shirt);
  // צוואר וראש (הראש זקוף — מסתכל קדימה גם כשהגב נטוי)
  const neck0 = T(0, 0.45, 0.0), neck1 = add(neck0, [0, 0.085, -0.025 - 0.05 * Math.sin(rig.rec)]);
  tube(B, neck0, neck1, 0.058, 0.052, 6, skin);
  const Uh = [0, 1, 0], Fh = [0, 0, -1];
  const hc = add(neck1, [0, 0.07, -0.022]);
  const hr = [0.079, 0.114, 0.1];
  ellip(B, hc, X, Uh, Fh, hr[0], hr[1], hr[2], 10, 6, skin);
  // שיער קצר: כיפה מעל ומאחור (מסגרת נטויה לאחור — קו השיער גבוה במצח, נמוך בעורף)
  const ta = 0.7;
  const Uk = [0, Math.cos(ta), Math.sin(ta)], Fk = [0, Math.sin(ta), -Math.cos(ta)];
  ellip(B, add(hc, [0, 0.01, 0.006]), X, Uk, Fk, hr[0] + 0.005, hr[1] + 0.003, hr[2] + 0.006, 10, 3, hair, [0.12, Math.PI / 2]);
  // אף (פירמידה קטנה) ואוזניים — נותנים כיוון לראש
  const nz = hc[2] - hr[2];
  const tip = [hc[0], hc[1] - 0.022, nz - 0.017], nt = [hc[0], hc[1] + 0.012, nz + 0.012];
  for (const sg of [-1, 1]) {
    const nb = [hc[0] + sg * 0.013, hc[1] - 0.034, nz + 0.01];
    triN(B, tip, nt, nb, [sg * 0.8, 0.1, -0.6], [sg * 0.8, 0.1, -0.6], [sg * 0.8, 0.1, -0.6], skin);
  }
  for (const sg of [-1, 1]) {
    const e0 = [hc[0] + sg * 0.076, hc[1] + 0.018, hc[2] + 0.004], e1 = [hc[0] + sg * 0.076, hc[1] - 0.034, hc[2] + 0.012], e2 = [hc[0] + sg * 0.085, hc[1] - 0.006, hc[2] + 0.03];
    triN(B, e0, e1, e2, [sg, 0, 0], [sg, 0, 0], [sg, 0, 0], skin);
  }
  // הזרועות: כתף → מרפק → יד על ההגה (ב-9 וב-3)
  const t = rig.tilt;
  const Cw = [rig.xs, rig.wY, rig.wD - L / 2];
  const V = [0, Math.cos(t), -Math.sin(t)], Nw = [0, Math.sin(t), Math.cos(t)];
  const LU = 0.29, LF = 0.27;
  const forearmSkin = !UNIFORM[id] || id === 'taxi' || id === 'bus' || id === 'tow' || id === 'truck' || id === 'oldpickup';
  for (const s of [-1, 1]) {
    const S0 = T(s * 0.175, 0.455, -0.01);
    // היד: על החישוק, מעט מעל 9/3 (כמו נהג אמיתי — "10 ו-2" רך)
    const ang = s < 0 ? Math.PI - 0.35 : 0.35;
    const Hd = add(add(Cw, mul(add(mul(X, Math.cos(ang)), mul(V, Math.sin(ang))), rig.R)), mul(Nw, 0.012));
    const d = sub(Hd, S0);
    const D = len(d);
    const dir = mul(d, 1 / D);
    // הזרוע מגיעה תמיד אל ההגה (אם רחוק — מעט ארוכה יותר, לא "מרחפת")
    const k = Math.max(1, D / ((LU + LF) * 0.97));
    const lu = LU * k, lf = LF * k;
    const xq = (lu * lu - lf * lf + D * D) / (2 * D);
    const hq = Math.sqrt(Math.max(0, lu * lu - xq * xq));
    let pole = [s * 0.55, -1, 0.15];
    pole = norm(sub(pole, mul(dir, dot(pole, dir))));
    const E = add(S0, add(mul(dir, xq), mul(pole, hq)));
    const Hw = add(S0, mul(dir, D));
    // הכתף (שריר הדלתא) מעוגלת, ואז הזרוע והאמה
    ellip(B, add(S0, mul(U, 0.004)), X, U, F, 0.05, 0.05, 0.054, 6, 3, shirt, [-0.3, Math.PI / 2]);
    tube(B, S0, E, 0.048, 0.04, 6, shirt);
    tube(B, E, Hw, 0.037, 0.03, 6, forearmSkin ? skin : shirt);
    // כף היד: קופסה קטנה סביב החישוק
    const hd = norm(sub(Hw, E));
    const hs = norm(cross(hd, Nw));
    const hn = norm(cross(hs, hd));
    const c = add(Hw, mul(hd, 0.03));
    const corner = (a, b, e) => add(add(add(c, mul(hd, a)), mul(hs, b)), mul(hn, e));
    const R0 = [corner(-0.045, -0.038, -0.022), corner(-0.045, 0.038, -0.022), corner(-0.045, 0.038, 0.022), corner(-0.045, -0.038, 0.022)];
    const R1 = [corner(0.045, -0.034, -0.02), corner(0.045, 0.034, -0.02), corner(0.045, 0.034, 0.02), corner(0.045, -0.034, 0.02)];
    prism(B, R0, R1, skin);
  }
}

// ---------- אוטובוס: שורות מושבים ומוטות ----------
function busRows(K) {
  const { B, sp, pal, S, info, L, z, yFl } = K, dm = info.d;
  const Cu = M(pal.seat, 0, 0.85), Cc = M(pal.seatC, 0, 0.85), Sh = M(pal.bol, 0.1, 0.5);
  const doors = [[L - 11.75, L - 10.55], [L - 6.8, L - 5.6], [L - 2.8, L - 1.6]];
  const inDoor = (d) => doors.some(([a, b]) => d > a - 0.45 && d < b + 0.25);
  const hw = sp.side(L / 2, dm.belt) - 0.08, yC = yFl + 0.45;
  for (let d = 2.3; d < L - 0.9; d += 0.8) {
    for (const s of [-1, 1]) {
      if (s > 0 && inDoor(d)) continue;
      if (s < 0 && d > L - 6.9 && d < L - 5.5) continue; // מקום לכיסא גלגלים מול הדלת האמצעית
      const x0 = s < 0 ? -hw : hw - 0.9, x1 = s < 0 ? -hw + 0.9 : hw, xm = (x0 + x1) / 2, zc = z(d);
      // כרית ומשענת ברשת אחת: שני מושבים עם תפר ביניהם; הגב — קליפת פלסטיק וידית
      const us = [x0, xm, x1], pr = [[yC - 0.09, -0.21], [yC, -0.24], [yC + 0.005, 0.15], [yC + 0.5, 0.245], [yC + 0.54, 0.285]];
      sheet(B, pr.map(([y, q]) => us.map((x) => [x, y, zc + q])), (r) => (r === 1 || r === 2 ? Cc : Cu), [0, 0.6, -1], 0.5, (r, c, i, j) => (j === (c ? 0 : 1) ? 0.72 : 1));
      quad(B, [x0, yC - 0.06, zc + 0.23], [x1, yC - 0.06, zc + 0.23], [x1, yC + 0.54, zc + 0.285], [x0, yC + 0.54, zc + 0.285], Sh, [0, 0, 1]);
      const xi = s < 0 ? x1 : x0;
      quad(B, [xi, yC - 0.06, zc + 0.15], [xi, yC - 0.06, zc + 0.23], [xi, yC + 0.54, zc + 0.285], [xi, yC + 0.5, zc + 0.245], Sh, [-s, 0, 0]);
      quad(B, [xi, yFl, zc + 0.0], [xi, yFl, zc + 0.08], [xi, yC - 0.08, zc + 0.08], [xi, yC - 0.08, zc + 0.0], Sh, [-s, 0, 0]);
      boxOcc(K, x0, x1, yFl + 0.1, yC - 0.03, zc - 0.2, zc + 0.15); boxOcc(K, x0, x1, yC, yC + 0.5, zc + 0.2, zc + 0.25);
    }
  }
  const Po = M(pal.acc, 0.2, 0.4);
  for (const [a, b] of doors) for (const d of [a - 0.12, b + 0.12]) if (d >= 0.4) tube(B, [0.62, yFl, z(d)], [0.62, sp.roof(d, 0.6) + 0.02, z(d)], 0.018, 0.018, 5, Po);
  for (const s of [-1, 1]) { const yR = sp.roof(L / 2, 0.75) - 0.12; tube(B, [s * (hw - 0.25), yR, z(2.0)], [s * (hw - 0.25), yR, z(L - 1.0)], 0.016, 0.016, 5, M('#c9ced2', 0.5, 0.3)); }
}

// ---------- הכניסה ----------
export function buildCabin(S, info, B) {
  if (!S || !info || !info.d || !B || !B.detail || !B.shell) return;
  const dm = info.d, D = B.detail, L = S.L, id = info.base || info.id;
  const sp = space(S, info);
  const fam = PAL_OF[info.id] || PAL_OF[id] || (info.kind === 'truck' ? 'work' : FAM[hash(id + ':int') % FAM.length]);
  const pal = PALS[fam];
  const rig = makeRig(S, info, sp);
  const bus = info.kind === 'bus', truckish = info.kind === 'truck' || id === 'ambulance' || id === 'boxamb';
  const feat = new Set(info.ds.feat || []);
  const yFl = bus ? dm.gc + 0.08 : rig.ySeat;
  const boxy = boxyOf(info);
  // סוף התא: גג "קופסה" — עד הזנב; אחרת — סוף השמשה האחורית. משאית/אמבולנס — מחיצה מאחורי השורה הקדמית
  let dEnd = cabinEnd(S, info), wall = false;
  const tk = trunkPlan(S, info); // תא המטען נפתח: ואן — מחיצה מאחורי המושבים, והשאר תא מטען אמיתי (mesh_trunk.js)
  const nSeat0 = D.n, nShell0 = B.shell.n, nLight0 = B.lights.n;
  const open = feat.has('openTop');
  if (info.cabOnly) wall = true; // קבינה: עד הקיר האחורי שלה (החלונות נמשכים עד אליו)
  else if ((truckish || (tk && tk.van)) && dEnd > rig.hipD + 0.6) { dEnd = rig.hipD + 0.42; wall = true; }
  sp.rearOpen = (d) => dEnd - d > 0.7;
  const K = {
    B: D, G: B.lights, sp, S, info, pal, rig, L, z: (d) => d - L / 2, yFl, dEnd, wall, open, ev: !!info.ev, lite: id === 'wagon' || id === 'comet' || id === 'micro' || id === 'luxury', taxi: feat.has('taxiSign'), zones: glassZones(S, info), occ: [], noAO: [], gain: open ? 1.3 : GAIN, gainIn: open ? 2 : GAIN_IN, warm: !open,
    id, dFire: Math.max(0.06, S.k0 - 0.02), yGlass: (d, x) => Math.min(sp.sf.topY(d, 0), sp.sf.topY(d, x)),
    yEye: Math.min(rig.ySeat + (rig.big ? 1.2 : 1.05) + Math.max(0, (info.ds.sit || 0.42) - 0.42), dm.H - 0.12), rear: null,
  };
  // השורה הקדמית: הנהג והנוסע (בטנדר הישן — ספסל ויניל אחד לכל הרוחב, בלי משענות ראש)
  if (id === 'oldpickup') bench(K, rig.hipD, rig.hipY, rig.rec, sp.side(rig.hipD, dm.belt - 0.1) - 0.08, 0);
  else {
    const o = { sport: (info.ds.doors || 4) === 2 && info.kind === 'car' && dm.H < 1.45, belts: pal === PALS.sport };
    bucket(K, rig.xs, rig.hipD, rig.hipY, rig.rec, o);
    if (!bus) bucket(K, -rig.xs, rig.hipD, rig.hipY, rig.rec, o);
  }
  const dash = K.dash = dashboard(K);
  steering(K, dash);
  if (!bus && id !== 'oldpickup' && !truckish) consoleC(K, dash);
  // שורות אחוריות (מכוניות עם יותר משני מושבים)
  let backTop = dm.belt;
  if (!bus && !truckish && (info.seats || 4) > 2 && !info.ds.ownRear) { // ownRear: ואן מטען (looks_b.js) — בלי ספסל בתא המטען
    // מקום הספסל: 88 ס"מ מאחורי הנהג, או קדימה יותר (ופחות נטוי) כדי שהגב ומשענות הראש לא יעברו את הקיר האחורי
    let recR = 0.42, dR = rig.hipD + 0.88;
    for (let k = 0; k < 12 && backRear(dR, recR) > dEnd - 0.03; k++) {
      dR = Math.max(rig.hipD + 0.72, dEnd - 0.03 - (backRear(dR, recR) - dR));
      if (backRear(dR, recR) > dEnd - 0.03) recR = Math.max(0.18, recR - 0.04);
    }
    if (backRear(dR, recR) <= dEnd - 0.02) {
      const hw = sp.side(dR, dm.belt - 0.1) - 0.08;
      const hipR = Math.max(rig.hipY, rig.ySeat + 0.36);
      K.rear = { hipD: dR, back: backRear(dR, recR, 0.5, -0.16) };
      bench(K, dR, hipR, recR, hw, K.id === 'police' || K.id === 'policesuv' ? 0 : 2);
      // שורה שלישית
      const d3 = dR + 0.82;
      if ((info.seats || 0) >= 7 && backRear(d3, 0.36) <= dEnd - (tk ? 0.45 : 0.03)) { bench(K, d3, hipR + 0.02, 0.36, hw - 0.04, 2); K.rear.back = backRear(d3, 0.36, 0.5, -0.16); } // אחרת השורה מקופלת: שם תא המטען
    }
  }
  if (info.cabOnly && dEnd > rig.hipD + 1.35) {
    // קבינה כפולה (כבאית, אמבולנס): ספסל צוות פשוט לאורך הקיר האחורי
    const hw = sp.side(dEnd - 0.3, dm.belt - 0.1) - 0.1, y = rig.hipY - 0.08, C = M(pal.seatC, 0, 0.85), A = M(pal.seat, 0, 0.85);
    boxF(D, -hw, hw, y - 0.12, y, K.z(dEnd - 0.6), K.z(dEnd - 0.13), C, 'tf');
    boxF(D, -hw, hw, y, y + 0.55, K.z(dEnd - 0.13), K.z(dEnd), A, 'tf');
    boxOcc(K, -hw, hw, yFl + 0.05, y - 0.02, K.z(dEnd - 0.57), K.z(dEnd - 0.1));
  }
  // מכוניות נמוכות (מכוניות־על): המושב השכוב יורד מתחת לרצפת הגוף — חותכים את התחתית מעל תחתית המרכב
  if (!bus) {
    const yMin = dm.gc + 0.04, P = D._pos;
    for (let i = nSeat0; i < D.n; i++) if (P[i * 3 + 1] < yMin) P[i * 3 + 1] = yMin;
  }
  if (bus) {
    busRows(K);
    // הבימה של הנהג (הרצפה שלו גבוהה מרצפת הנוסעים) ומחיצה נמוכה מאחוריו
    const p0 = dash.dF + 0.02, p1 = rig.hipD + 0.42;
    const hw = Math.min(sp.side(rig.hipD, dm.belt), sp.side(p0, rig.ySeat), sp.side(p0, yFl + 0.05)) - 0.06;
    boxF(D, -hw, -0.15, yFl, rig.ySeat, K.z(p0), K.z(p1), M(pal.floor, 0, 0.9), 'trn');
    boxF(D, -hw, -0.2, rig.ySeat, rig.ySeat + 0.95, K.z(p1 - 0.04), K.z(p1), M(pal.trimC, 0.05, 0.5), 'tnfr');
  }
  if (!boxy && info.kind === 'car') {
    // סדאן/האצ'בק: מדף אחורי מתחת לשמשה האחורית — עד הזכוכית
    const yS = Math.min(dm.tail, dm.belt + 0.06) - 0.02;
    const d0 = S.k2 + (S.k3 - S.k2) * 0.15;
    let d1 = S.k3 - 0.04;
    while (d1 > d0 && sp.roof(d1, sp.side(d1, yS) - 0.07) < yS + 0.005) d1 -= 0.02;
    if (d1 > d0 + 0.1 && !open) {
      const xa = sp.side(d0, yS) - 0.05, xb = sp.side(d1, yS) - 0.05;
      // והשפה עולה אל תחתית הזכוכית (אחרת רואים מתחתיה דרך הפח)
      const d2 = S.k3 - 0.06, xc = Math.min(xb, S.section(d2).pts[15][0] - 0.01), yc = (x) => sp.sf.topY(d2, x) - 0.006;
      const s0 = D.n;
      sheet(D, [[[-xa, yS, K.z(d0)], [0, yS, K.z(d0)], [xa, yS, K.z(d0)]], [[-xb, yS, K.z(d1 - 0.02)], [0, yS, K.z(d1 - 0.02)], [xb, yS, K.z(d1 - 0.02)]], [[-xc, yc(xc), K.z(d2)], [0, yc(0), K.z(d2)], [xc, yc(xc), K.z(d2)]]], M(pal.trim, 0, 0.85), [0, 1, -0.2], 0.5);
      K.shelf = [s0, D.n]; backTop = yS;
    }
  }
  const roofT = Math.min(sp.sf.topY(dEnd, 0), dm.H) - 0.04;
  if (bus || feat.has('vanBox')) K.full = true; // אין חלון אחורי — קיר עד התקרה
  lining(K, { backTop: wall || K.full ? roofT : boxy ? Math.min(dm.belt + 0.05, roofT - 0.25) : backTop });
  extras(K, dash);
  // ההצללה האפויה
  K.room = { hw: dm.W / 2 - 0.05, y0: yFl, belt: dm.belt + 0.01, top: dm.H - 0.05, z0: K.z(K.dFire), z1: K.z(dEnd) + (wall ? 0 : 0.02), r0: open ? null : K.z(S.k1), r1: K.z(boxy ? L : S.k2) };
  if (wall) K.occ.push([-2, 2, yFl, dm.H, K.z(dEnd) + 0.01, K.z(dEnd) + 0.05]);
  K.noAO.sort((a, b) => a[0] - b[0]);
  bakeAO(D, nSeat0, K);
  for (const [a, b] of K.noAO) for (let i = a * 3; i < b * 3; i++) D._col[i] = Math.min(2.5, D._col[i] * (open ? 1 : 1.6));
  // הנהג
  driver(B.shell, rig, info, S);
  CABIN_RIG.set(info.id, {
    hip: [rig.xs, rig.hipY, rig.hipD - L / 2], rec: rig.rec, floor: rig.ySeat,
    wheel: [rig.xs, rig.wY, rig.wD - L / 2], wheelR: rig.R, wheelTilt: rig.tilt,
    tris: (D.n - nSeat0 + B.shell.n - nShell0 + B.lights.n - nLight0) / 3,
  });
  return K;
}
