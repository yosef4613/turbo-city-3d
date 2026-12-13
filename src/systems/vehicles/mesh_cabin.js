// כלי רכב — תא הנוסעים (סבב 7): נראה דרך הזכוכית הכהה־השקופה. מושבים קדמיים עם תמיכות צד ומשענות ראש, ספסל אחורי
// (ושורה שלישית ברכב של 7), לוח מחוונים עם גומחת שעונים ומסך מרכזי כהה, הגה (חישוק, זרועות, עמוד) בצד שמאל (הנהג ב-‎-x —
// בישראל נוהגים בימין), קונסולה מרכזית, לוחות דלת, רצפה, תקרה, מדף אחורי — ונהג: צללית פשוטה של גבר (ראש עם שיער קצר,
// צוואר, כתפיים, פלג גוף עליון, זרועות וידיים על ההגה). באוטובוס — גם שורות מושבים ומוטות אחיזה.
// buildCabin(S, info, B) — הכול לפי הצורה S (S.L, S.W, S.dA, S.dB, S.k0..k3, S.Hr, S.ytop; המרחב דרך surf(S): sideX/topY)
// והמידות info.d; לא תלוי באינדקסים של החתך. החלקים בתוך התא: ≥ 6 ס"מ פנימה מהצד בגובה קו החגורה, ≥ 5 ס"מ מתחת לגג
// (חוץ מאדן החלון: מדף צר 1.5 ס"מ מתחת לקו החגורה עד 2.5 ס"מ מהעור — סוגר את הרווח שדרכו היו רואים את הקרקע).
// הפנים → B.detail (צבע + aMR). הנהג → B.shell עם { c, m: 0, g: 3 } (aDoor = 3 — חומר הצבע מסתיר אותו כשאין נהג
// או כשיוסף יושב ברכב; look.js). כל אדם ברכב — גבר.
// מקום המושב — כמו seat() ב-index.js (ו-lookData ב-mesh_car.js): x = ‎-W·0.22, z לפי הדלת הקדמית, הרצפה gc+0.1 (גדול: ‎≥0.6).
// התקציב (כולל הנהג, ≤ 450): מכונית ≤ 1200 משולשים, אוטובוס ≤ 2000; משאית/אמבולנס — השורה הקדמית בלבד (ומחיצה).
// CABIN_RIG — לכל דגם: הירך, ההטיה, מרכז ההגה, הרדיוס והנטייה (למשל לידיים של יוסף על ההגה).
import { lin } from './geo.js';
import { surf } from './mesh_car.js';

export const CABIN_RIG = new Map();

const M = (hex, m, r) => ({ c: lin(hex), mr: [m, r] });
const P = (hex) => ({ c: lin(hex), m: 0, g: 3 }); // הנהג — ברשת הצבע

// ---------- פלטות הפנים ----------
// seat/seatC/bol — מושב, מרכז המושב, תמיכות הצד · dash/dashTop — לוח המחוונים · trim — לוחות הדלת · roof — תקרה
// floor — רצפה · acc — פס עיטור · wheel — ההגה · lea — עור (חספוס נמוך יותר)
const PALS = {
  def: { seat: '#2d2f33', seatC: '#3a3c41', bol: '#26282c', dash: '#1c1d20', dashTop: '#26282b', trim: '#2b2d31', roof: '#8f8c86', floor: '#1d1e20', acc: '#8a9097', wheel: '#151618' },
  light: { seat: '#cdc8be', seatC: '#dad5cb', bol: '#bdb7ac', dash: '#1f2023', dashTop: '#2b2d31', trim: '#cfcac1', roof: '#d4d0c8', floor: '#2a2b2e', acc: '#b0b6bc', wheel: '#151618', lea: true },
  lux: { seat: '#7c4e30', seatC: '#8c5b39', bol: '#6c4228', dash: '#1d1b1a', dashTop: '#2a2421', trim: '#7c4e30', roof: '#c9c1b3', floor: '#29231f', acc: '#5e3c23', wheel: '#1c1714', lea: true },
  sport: { seat: '#18191b', seatC: '#26272a', bol: '#8e201b', dash: '#141517', dashTop: '#1c1d1f', trim: '#1c1d1f', roof: '#232427', floor: '#131416', acc: '#a52a22', wheel: '#111213', lea: true },
  old: { seat: '#a68a62', seatC: '#b1956d', bol: '#977c56', dash: '#2a5590', dashTop: '#24476f', trim: '#2a5590', roof: '#d0cab8', floor: '#2a2521', acc: '#d9dde0', wheel: '#e6dfcc' },
  bus: { seat: '#2c4f86', seatC: '#355d9a', bol: '#8f979e', dash: '#2a2c30', dashTop: '#33363a', trim: '#aeb2b5', roof: '#d9dad7', floor: '#55595d', acc: '#e3b21c', wheel: '#18191b' },
  work: { seat: '#3a3d42', seatC: '#45484d', bol: '#32353a', dash: '#25272a', dashTop: '#2d3034', trim: '#5b5f65', roof: '#9a9790', floor: '#222325', acc: '#8a9097', wheel: '#151618' },
};
const PAL_OF = { luxury: 'lux', ev: 'light', sport: 'sport', wedge: 'sport', comet: 'sport', oldpickup: 'old', bus: 'bus', truck: 'work', firetruck: 'work', tow: 'work', ambulance: 'work', pickup: 'work' };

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
  if (info.kind !== 'car') return 1.0;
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
  const xs = -dm.W * 0.22;
  let hipY = ySeat + 0.42, rec = big ? 0.14 : 0.36;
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

// ---------- המושבים ----------
// מושב דלי: כרית + תמיכות, משענת נטויה + תמיכות, משענת ראש. xc — המרכז, hipD/hipY — מפרק הירך, rec — ההטיה
function bucket(B, sp, pal, xc, hipD, hipY, rec, L, w = 0.25, head = true) {
  const A = { c: lin(pal.seat), mr: [0, pal.lea ? 0.55 : 0.85] };
  const C = { c: lin(pal.seatC), mr: [0, pal.lea ? 0.5 : 0.9] };
  const Bo = { c: lin(pal.bol), mr: [0, pal.lea ? 0.5 : 0.85] };
  const X = [1, 0, 0], Y = [0, 1, 0], Z = [0, 0, 1];
  const z0 = hipD - L / 2;
  const yc = hipY - 0.085; // ראש הכרית
  const th = Math.min(0.13, yc - (hipY - 0.42) - 0.02); // עובי הכרית (לא מתחת לרצפה)
  // הכרית: פרופיל (y, z) — הקצה הקדמי מעוגל ומורם מעט
  const zf = -0.34, zb = 0.14;
  const cushion = [[yc - th, zf + 0.02], [yc - 0.02, zf], [yc + 0.012, zf + 0.04], [yc, zb], [yc - th, zb]];
  slab(B, [0, 0, z0], X, Y, Z, cushion, xc - w + 0.06, xc + w - 0.06, C);
  for (const s of [-1, 1]) {
    const bol = [[yc - th, zf + 0.04], [yc + 0.03, zf + 0.06], [yc + 0.05, zb - 0.02], [yc - th, zb]];
    slab(B, [0, 0, z0], X, Y, Z, bol, xc + s * (w - 0.065), xc + s * w, Bo);
  }
  // המשענת: במסגרת נטויה (U לאורך הגב, F קדימה), מאחורי גב הנהג
  const U = [0, Math.cos(rec), Math.sin(rec)], F = [0, Math.sin(rec), -Math.cos(rec)];
  const H = [0, hipY, z0];
  const back = [[-0.06, -0.12], [0.55, -0.125], [0.615, -0.145], [0.625, -0.19], [0.59, -0.22], [-0.04, -0.23]];
  slab(B, H, X, U, F, back, xc - w + 0.06, xc + w - 0.06, A);
  for (const s of [-1, 1]) {
    const bol = [[-0.02, -0.08], [0.5, -0.09], [0.56, -0.2], [-0.02, -0.22]];
    slab(B, H, X, U, F, bol, xc + s * (w - 0.065), xc + s * w, Bo);
  }
  if (!head) return;
  // משענת הראש (מתחת לגג)
  let hb = 0.66, hh = 0.19;
  const topOf = () => at(H, X, U, F, xc, hb + hh, -0.15);
  for (let k = 0; k < 10; k++) { const p = topOf(); if (p[1] < sp.roof(p[2] + L / 2, xc) - 0.01) break; hh -= 0.012; hb -= 0.006; }
  const hr = [[hb, -0.1], [hb + hh * 0.85, -0.105], [hb + hh, -0.13], [hb + hh, -0.19], [hb + hh * 0.1, -0.215], [hb, -0.2]];
  slab(B, H, X, U, F, hr, xc - 0.13, xc + 0.13, C);
}

// ספסל: כרית ומשענת לכל הרוחב, ומשענות ראש (n)
function bench(B, sp, pal, hipD, hipY, rec, L, hw, nHead) {
  const A = { c: lin(pal.seat), mr: [0, pal.lea ? 0.55 : 0.85] };
  const C = { c: lin(pal.seatC), mr: [0, pal.lea ? 0.5 : 0.9] };
  const X = [1, 0, 0], Y = [0, 1, 0], Z = [0, 0, 1];
  const z0 = hipD - L / 2, yc = hipY - 0.085, th = Math.min(0.14, yc - (hipY - 0.42) - 0.02);
  slab(B, [0, 0, z0], X, Y, Z, [[yc - th, -0.3], [yc - 0.02, -0.33], [yc + 0.015, -0.29], [yc, 0.14], [yc - th, 0.14]], -hw, hw, C);
  const U = [0, Math.cos(rec), Math.sin(rec)], F = [0, Math.sin(rec), -Math.cos(rec)];
  const H = [0, hipY, z0];
  // גובה המשענת — מתחת לגג/לשמשה האחורית
  let bh = 0.6;
  for (let k = 0; k < 20; k++) { const p = at(H, X, U, F, hw * 0.7, bh, -0.2); if (p[1] < sp.roof(p[2] + L / 2, hw * 0.7) - 0.02) break; bh -= 0.025; }
  const pt = at(H, X, U, F, 0, bh + 0.02, -0.21);
  const hwB = Math.min(hw, sp.side(pt[2] + L / 2, pt[1]) - 0.07);
  slab(B, H, X, U, F, [[-0.06, -0.12], [bh, -0.13], [bh + 0.02, -0.21], [-0.04, -0.23]], -hwB, hwB, A);
  if (!nHead) return;
  const xsH = nHead === 3 ? [-hwB * 0.66, 0, hwB * 0.66] : [-hwB * 0.6, hwB * 0.6];
  for (const x of xsH) {
    let hb = bh + 0.05, hh = 0.16;
    for (let k = 0; k < 10; k++) { const p = at(H, X, U, F, x, hb + hh, -0.16); if (p[1] < sp.roof(p[2] + L / 2, x) - 0.01) break; hh -= 0.015; }
    if (hh < 0.07) continue;
    slab(B, H, X, U, F, [[hb, -0.11], [hb + hh, -0.125], [hb + hh, -0.2], [hb, -0.2]], x - 0.12, x + 0.12, C);
  }
}

// ---------- לוח המחוונים, ההגה, הקונסולה ----------
function dashboard(B, sp, pal, rig, S, info, ev) {
  const L = S.L, dm = info.d;
  const z = (d) => d - L / 2;
  const X = [1, 0, 0], Y = [0, 1, 0], Z = [0, 0, 1];
  const Da = M(pal.dash, 0, 0.7), Dt = M(pal.dashTop, 0, 0.82);
  let dF = S.k0 + 0.02;
  for (let k = 0; k < 25 && sp.side(dF, dm.belt - 0.05) < dm.W / 2 - 0.08; k++) dF += 0.02;
  const dR = Math.max(dF + 0.1, Math.min(Math.max(dF + 0.18, rig.wD - (rig.big ? 0.2 : 0.15)), rig.wD - 0.08)); // פני הלוח (מול הברכיים)
  const hw = Math.min(sp.side(dF, dm.belt - 0.05), sp.side(dF + 0.05, dm.belt - 0.05), sp.side(dR, dm.belt - 0.05)) - 0.06;
  // החלק העליון: מתחת לשמשה בכל רוחבו
  const yAt = (d) => Math.min(sp.roof(d, 0), sp.roof(d, hw));
  const yA = Math.min(dm.belt + 0.03, yAt(dF));
  const yB = Math.min(rig.big ? Math.max(dm.belt + 0.12, rig.ySeat + 0.55) : dm.belt + 0.06, yAt(dR - 0.02));
  const yLow = Math.max(rig.ySeat + 0.3, yB - (rig.big ? 0.42 : 0.33));
  // פרופיל (y, z): קדמי עליון → (משטח שטוח בלוח עמוק) → אחורי עליון → שפה מעוגלת → פני הלוח (נוטים קדימה למטה) → תחתית קדמית
  const prof = [[yA, z(dF)]];
  if (dR - 0.35 > dF + 0.05) prof.push([yA, z(dR - 0.35)]);
  prof.push([yB, z(dR - 0.03)], [yB - 0.035, z(dR + 0.01)], [yLow, z(dR - 0.08)], [Math.min(yLow, yA - 0.12), z(dF)]);
  slab(B, [0, 0, 0], X, Y, Z, prof, -hw, hw, Da, Da);
  // משטח עליון רך (פס כהה מעט בהיר יותר)
  const k1 = prof.length > 5 ? 2 : 1;
  for (let k = 0; k < k1; k++) {
    const [ya0, za0] = prof[k], [ya1, za1] = prof[k + 1];
    quad(B, [-hw, ya0 + 0.002, za0], [hw, ya0 + 0.002, za0], [hw, ya1 + 0.002, za1], [-hw, ya1 + 0.002, za1], Dt, [0, 1, 0]);
  }
  // פס עיטור לרוחב הלוח (כסוף / עץ)
  const accA = { c: lin(pal.acc), mr: pal === PALS.lux ? [0, 0.35] : [0.85, 0.3] };
  const ya = yB - 0.06;
  const zA = z(dR + 0.01) - 0.09 * ((yB - 0.035 - ya) / Math.max(0.05, yB - 0.035 - yLow)) + 0.004;
  quad(B, [-hw + 0.03, ya + 0.012, zA + 0.012], [hw - 0.03, ya + 0.012, zA + 0.012], [hw - 0.03, ya - 0.012, zA + 0.014], [-hw + 0.03, ya - 0.012, zA + 0.014], accA, [0, 0, 1]);
  // גומחת השעונים מול הנהג
  const xs = rig.xs;
  const bF = Math.max(dR - 0.24, dF + 0.04), bT = Math.max(dR - 0.17, bF + 0.04);
  const hood = Math.min(0.07, yAt(bT) - yB, yAt(dR + 0.025) - yB);
  if (hood > 0.02 && !ev) {
    // מצחייה מעל השעונים: הפאה האחורית נוטה (למעלה — לכיוון הנהג)
    const bin = [[yB - 0.01, z(bF)], [yB + hood, z(bT)], [yB + hood, z(dR + 0.025)], [yB - 0.01, z(dR - 0.02)]];
    slab(B, [0, 0, 0], X, Y, Z, bin, xs - 0.19, xs + 0.19, Da);
    // פני השעונים (על הפאה הנוטה, 3 מ"מ לפניה): לוח כהה מבריק ושתי טבעות בהירות
    const fb = [yB - 0.004, z(dR - 0.016) + 0.003], ft = [yB + hood - 0.012, z(dR + 0.019) + 0.003];
    const fp = (x, v, e = 0) => [xs + x, fb[0] + (ft[0] - fb[0]) * v, fb[1] + (ft[1] - fb[1]) * v + e];
    const fn = norm([0, -(ft[1] - fb[1]), ft[0] - fb[0]]);
    quad(B, fp(-0.16, 0), fp(0.16, 0), fp(0.16, 1), fp(-0.16, 1), M('#08090a', 0.2, 0.25), fn);
    const ring = M('#9aa1a8', 0.8, 0.3);
    const fh = Math.hypot(ft[0] - fb[0], ft[1] - fb[1]);
    for (const dx of [-0.075, 0.075]) {
      const r = Math.min(0.045, fh * 0.42);
      for (let k = 0; k < 8; k++) {
        const a0 = (k / 8) * Math.PI * 2, a1 = ((k + 1) / 8) * Math.PI * 2;
        const p = (a, rr) => fp(dx + Math.cos(a) * rr, 0.5 + (Math.sin(a) * rr) / fh, 0.002);
        quad(B, p(a0, r), p(a1, r), p(a1, r * 0.8), p(a0, r * 0.8), ring, fn);
      }
    }
  }
  // המסך המרכזי: "טאבלט" כהה מבריק על הלוח, פונה אל הנהג
  if (pal !== PALS.old) {
    const sw = ev ? 0.17 : 0.12, sh = ev ? 0.11 : 0.085;
    const yS = Math.min(yB + 0.02 + sh, yAt(dR - 0.1) - 0.01, yAt(dR - 0.07 - sh * 0.35));
    if (yS - sh > yLow + 0.05) {
      const t = 0.35;
      const C0 = [ev ? 0 : -0.02, yS - sh, z(dR - 0.07)];
      const Up = [0, Math.cos(t), Math.sin(t)], Fw = [0, Math.sin(t), -Math.cos(t)];
      const scr = [[0, 0], [sh, 0], [sh, -0.018], [0, -0.018]];
      slab(B, C0, X, Up, Fw, scr, -sw, sw, M('#1a1b1d', 0.3, 0.5));
      const g = M('#050607', 0.4, 0.12);
      quad(B, at(C0, X, Up, Fw, -sw + 0.008, 0.008, -0.02), at(C0, X, Up, Fw, sw - 0.008, 0.008, -0.02), at(C0, X, Up, Fw, sw - 0.008, sh - 0.008, -0.02), at(C0, X, Up, Fw, -sw + 0.008, sh - 0.008, -0.02), g, Fw.map((v) => -v));
    }
  } else {
    // הטנדר הישן: רדיו קטן בפני הלוח (כרום וחלון כהה)
    const yR = (yB + yLow) / 2 + 0.03, zR = z(dR - 0.05) + 0.01;
    quad(B, [-0.12, yR - 0.03, zR], [0.08, yR - 0.03, zR], [0.08, yR + 0.03, zR], [-0.12, yR + 0.03, zR], M('#d9dde0', 1, 0.15), [0, 0, 1]);
    quad(B, [-0.1, yR - 0.015, zR + 0.002], [0.0, yR - 0.015, zR + 0.002], [0.0, yR + 0.015, zR + 0.002], [-0.1, yR + 0.015, zR + 0.002], M('#3a2a1a', 0.1, 0.4), [0, 0, 1]);
  }
  return { dF, dR, yB, yLow, hw };
}

// ההגה: חישוק (טבעת), שלוש זרועות, טבור, ועמוד אל הלוח
function steering(B, pal, rig, L, dash) {
  const Wa = { c: lin(pal.wheel), mr: [0, pal === PALS.old ? 0.35 : 0.55] };
  const C = [rig.xs, rig.wY, rig.wD - L / 2];
  // מסגרת ההגה: X ימינה, V "למעלה" במישור ההגה (נוטה קדימה), N — הנורמל אל הנהג
  const t = rig.tilt;
  const X = [1, 0, 0], V = [0, Math.cos(t), -Math.sin(t)], N = [0, Math.sin(t), Math.cos(t)];
  const R = rig.R, rt = rig.big ? 0.018 : 0.016, nu = 16, nv = 4;
  for (let i = 0; i < nu; i++) {
    const a0 = (i / nu) * Math.PI * 2, a1 = ((i + 1) / nu) * Math.PI * 2;
    for (let j = 0; j < nv; j++) {
      const b0 = (j / nv) * Math.PI * 2 + Math.PI / 4, b1 = ((j + 1) / nv) * Math.PI * 2 + Math.PI / 4;
      const pt = (a, b) => {
        const rd = add(mul(X, Math.cos(a)), mul(V, Math.sin(a)));
        const n = add(mul(rd, Math.cos(b)), mul(N, Math.sin(b)));
        return [add(C, add(mul(rd, R), mul(n, rt))), n];
      };
      const [p00, n00] = pt(a0, b0), [p01, n01] = pt(a0, b1), [p10, n10] = pt(a1, b0), [p11, n11] = pt(a1, b1);
      triN(B, p00, p10, p11, n00, n10, n11, Wa);
      triN(B, p00, p11, p01, n00, n11, n01, Wa);
    }
  }
  // זרועות: 3 ו-9 ולמטה (6)
  const hubA = { c: lin(pal.wheel), mr: [0.2, 0.5] };
  const Cb = add(C, mul(N, -0.025));
  for (const ang of [0, Math.PI, -Math.PI / 2]) {
    const rd = add(mul(X, Math.cos(ang)), mul(V, Math.sin(ang)));
    const s = add(Cb, mul(rd, 0.05)), e = add(C, mul(rd, R - 0.01));
    const w = ang === -Math.PI / 2 ? 0.022 : 0.03;
    const side = norm(cross(N, rd));
    const q = (p, k) => [add(add(p, mul(side, w * k)), mul(N, 0.006)), add(add(p, mul(side, -w * k)), mul(N, 0.006)), add(add(p, mul(side, -w * k)), mul(N, -0.012)), add(add(p, mul(side, w * k)), mul(N, -0.012))];
    prism(B, q(s, 1.2), q(e, 0.8), hubA, false);
  }
  // הטבור (כרית האוויר) ועמוד ההגה
  tube(B, add(C, mul(N, -0.045)), add(C, mul(N, 0.004)), 0.06, 0.055, 8, hubA, true);
  const colEnd = [rig.xs, Math.min(dash.yB - 0.06, rig.wY - 0.06), dash.dR - 0.08 - L / 2];
  tube(B, add(C, mul(N, -0.04)), colEnd, 0.03, 0.04, 6, M('#151617', 0, 0.7));
}

// קונסולה מרכזית (מושבי דלי): "מפל" מהלוח אל בין המושבים, משענת יד וידית הילוכים
function consoleC(B, pal, rig, L, dash, dEnd) {
  const X = [1, 0, 0], Y = [0, 1, 0], Z = [0, 0, 1];
  const Ca = M(pal.dash, 0, 0.65);
  const z = (d) => d - L / 2;
  const yF = rig.ySeat, yT = Math.min(rig.hipY + 0.06, dash.yLow - 0.02);
  const d0 = dash.dR - 0.1, d1 = Math.min(rig.hipD + 0.15, dEnd);
  if (d1 - d0 < 0.3) return;
  slab(B, [0, 0, 0], Z, Y, X, [[yF, -0.1], [yT, -0.1], [yT + 0.02, -0.08], [yT + 0.02, 0.08], [yT, 0.1], [yF, 0.1]], z(d0 + 0.25), z(d1), Ca);
  // המפל: מהלוח אל הקונסולה
  slab(B, [0, 0, 0], X, Y, Z, [[yF, z(d0)], [dash.yLow, z(d0)], [yT + 0.02, z(d0 + 0.26)], [yF, z(d0 + 0.26)]], -0.1, 0.1, Ca);
  // ידית ההילוכים
  const gz = z(d0 + 0.4);
  tube(B, [0, yT + 0.02, gz], [0, yT + 0.09, gz + 0.01], 0.012, 0.018, 6, M(pal.wheel, 0.2, 0.5), true);
}

// ---------- הקירות הפנימיים: לוחות דלת, רצפה, תקרה, קיר אחורי ----------
// גוף המכונית חד־צדדי — בלי הקירות האלה רואים דרכו מבפנים
function shellIn(B, sp, pal, rig, S, info, dF, dEnd, yFl, opt = {}) {
  const L = S.L, dm = info.d, feat = new Set(info.ds.feat || []);
  const z = (d) => d - L / 2;
  const Tr = M(pal.trim, 0, pal.lea ? 0.6 : 0.8), Fl = M(pal.floor, 0, 0.95), Rf = M(pal.roof, 0, 0.9);
  const sill = M(pal.dash, 0, 0.6);
  const n = Math.max(2, Math.ceil((dEnd - dF) / 0.45));
  const ds = [];
  for (let i = 0; i <= n; i++) ds.push(dF + ((dEnd - dF) * i) / n);
  const inX = (d, y) => sp.side(d, y) - 0.06;
  // גובה האדן בכל תחנה: מתחת לקו החגורה ו-5 ס"מ מתחת לחלק העליון המקומי (בקצוות התא הגוף נמוך)
  const yTopAt = (d) => Math.min(dm.belt - 0.015, sp.roof(d, sp.side(d, dm.belt - 0.015)));
  for (const s of [-1, 1]) {
    for (let i = 0; i < n; i++) {
      const a = ds[i], b = ds[i + 1];
      const ya = yTopAt(a), yb = yTopAt(b);
      const xa = inX(a, ya), xb = inX(b, yb);
      const xa0 = inX(a, (yFl + ya) / 2), xb0 = inX(b, (yFl + yb) / 2);
      // הלוח: מהרצפה עד מתחת לקו החגורה
      quad(B, [s * xa0, yFl, z(a)], [s * xb0, yFl, z(b)], [s * xb, yb - 0.03, z(b)], [s * xa, ya - 0.03, z(a)], Tr, [-s, 0, 0]);
      // אדן החלון: מדף צר מהלוח אל 2.5 ס"מ מהעור — סוגר את הרווח (הגוף חד־צדדי: בלי זה רואים דרכו את הקרקע)
      const xao = sp.side(a, ya) - 0.025, xbo = sp.side(b, yb) - 0.025;
      quad(B, [s * xa, ya - 0.03, z(a)], [s * xb, yb - 0.03, z(b)], [s * xbo, yb, z(b)], [s * xao, ya, z(a)], sill, [-s * 0.3, 1, 0]);
    }
  }
  // רצפה
  const xf = Math.min(inX(dF + 0.2, yFl + 0.15), inX(dEnd - 0.05, yFl + 0.15));
  quad(B, [-xf, yFl, z(dF)], [xf, yFl, z(dF)], [xf, yFl, z(dEnd)], [-xf, yFl, z(dEnd)], Fl, [0, 1, 0]);
  // תקרה: עוקבת אחרי הגג (בלי — מתחת לגג זכוכית)
  if (!opt.noRoof && !feat.has('pano') && !feat.has('glassRoof') && !feat.has('openTop')) {
    const r0 = S.k1 + 0.04, r1 = Math.min(S.k2 - 0.02, dEnd);
    const m = Math.max(1, Math.ceil((r1 - r0) / 0.5));
    for (let i = 0; i < m; i++) {
      const a = r0 + ((r1 - r0) * i) / m, b = r0 + ((r1 - r0) * (i + 1)) / m;
      const ya = sp.roof(a, 0), yb = sp.roof(b, 0);
      const wa = Math.min(sp.side(a, ya - 0.12), sp.side(a, ya - 0.05)) - 0.1, wb = Math.min(sp.side(b, yb - 0.12), sp.side(b, yb - 0.05)) - 0.1;
      const ea = sp.roof(a, wa) - 0.03, eb = sp.roof(b, wb) - 0.03;
      for (const s of [-1, 1]) {
        quad(B, [0, ya, z(a)], [0, yb, z(b)], [s * wb, eb, z(b)], [s * wa, ea, z(a)], Rf, [0, -1, 0]);
      }
    }
  }
  // הקיר האחורי (מאחורי המושבים / בתא המטען / גב הקבינה)
  if (opt.back !== false) {
    let yb = opt.backTop != null ? opt.backTop : dm.belt;
    const xb = Math.min(inX(dEnd, Math.min(yb, dm.belt) - 0.1), inX(dEnd, yb), inX(dEnd, yFl + 0.1));
    yb = Math.min(yb, sp.roof(dEnd, xb));
    quad(B, [-xb, yFl, z(dEnd)], [xb, yFl, z(dEnd)], [xb, yb, z(dEnd)], [-xb, yb, z(dEnd)], Tr, [0, 0, -1]);
  }
}

// ---------- הנהג (צללית) ----------
function driver(B, rig, info, S) {
  const id = info.id || '';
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
function busRows(B, sp, pal, S, info, yFl) {
  const L = S.L, dm = info.d;
  const z = (d) => d - L / 2;
  const X = [1, 0, 0], Y = [0, 1, 0], Z = [0, 0, 1];
  const Cu = M(pal.seat, 0, 0.85), Sh = M(pal.bol, 0.1, 0.5);
  const doors = [[L - 11.75, L - 10.55], [L - 6.8, L - 5.6], [L - 2.8, L - 1.6]];
  const inDoor = (d) => doors.some(([a, b]) => d > a - 0.45 && d < b + 0.25);
  const hw = sp.side(L / 2, dm.belt) - 0.08;
  const yC = yFl + 0.45;
  let n = 0;
  for (let d = 2.3; d < L - 0.9; d += 0.8) {
    for (const s of [-1, 1]) {
      if (s > 0 && inDoor(d)) continue;
      if (s < 0 && d > L - 6.9 && d < L - 5.5) continue; // מקום לכיסא גלגלים מול הדלת האמצעית
      const x0 = s < 0 ? -hw : hw - 0.9, x1 = s < 0 ? -hw + 0.9 : hw;
      slab(B, [0, 0, z(d)], X, Y, Z, [[yC - 0.08, -0.22], [yC, -0.24], [yC + 0.01, 0.18], [yC - 0.08, 0.2]], x0, x1, Cu, Sh);
      const U = [0, Math.cos(0.18), Math.sin(0.18)], F = [0, Math.sin(0.18), -Math.cos(0.18)];
      slab(B, [0, yC, z(d) + 0.16], X, U, F, [[0, 0.0], [0.5, 0.0], [0.52, -0.06], [0, -0.07]], x0, x1, Cu, Sh);
      n++;
    }
  }
  // מוטות אחיזה צהובים ליד הדלתות ומעקה בתקרה
  const Po = M(pal.acc, 0.3, 0.4);
  for (const [a, b] of doors) {
    for (const d of [a - 0.12, b + 0.12]) {
      if (d < 0.4) continue;
      const y1 = sp.roof(d, 0.6) - 0.02;
      tube(B, [0.62, yFl, z(d)], [0.62, y1, z(d)], 0.018, 0.018, 6, Po);
    }
  }
  for (const s of [-1, 1]) {
    const yR = sp.roof(L / 2, 0.75) - 0.12;
    tube(B, [s * (hw - 0.25), yR, z(2.0)], [s * (hw - 0.25), yR, z(L - 1.0)], 0.016, 0.016, 6, M('#c9ced2', 0.9, 0.3));
  }
  return n;
}

// ---------- הכניסה ----------
export function buildCabin(S, info, B) {
  if (!S || !info || !info.d || !B || !B.detail || !B.shell) return;
  const dm = info.d;
  const D = B.detail;
  const sp = space(S, info);
  const pal = PALS[PAL_OF[info.id] || 'def'];
  const rig = makeRig(S, info, sp);
  const L = S.L;
  const ev = !!info.ev;
  const bus = info.kind === 'bus';
  const truckish = info.kind === 'truck' || info.id === 'ambulance';
  const yFl = bus ? dm.gc + 0.08 : rig.ySeat;
  // סוף התא: גג "קופסה" — עד הזנב; אחרת — סוף השמשה האחורית
  const dEnd = cabinEnd(S, info);
  const boxy = boxyOf(info);
  const nSeat0 = D.n;
  // השורה הקדמית: הנהג והנוסע (בטנדר הישן — ספסל ויניל אחד לכל הרוחב, בלי משענות ראש)
  if (info.id === 'oldpickup') {
    bench(D, sp, { ...pal, lea: true }, rig.hipD, rig.hipY, rig.rec, L, sp.side(rig.hipD, dm.belt - 0.1) - 0.08, 0);
  } else {
    bucket(D, sp, pal, rig.xs, rig.hipD, rig.hipY, rig.rec, L);
    if (!bus) bucket(D, sp, pal, -rig.xs, rig.hipD, rig.hipY, rig.rec, L);
  }
  const dash = dashboard(D, sp, pal, rig, S, info, ev);
  steering(D, pal, rig, L, dash);
  if (!bus && info.id !== 'oldpickup' && !truckish) consoleC(D, pal, rig, L, dash, dEnd);
  // שורות אחוריות (מכוניות עם יותר משני מושבים)
  let backTop = dm.belt;
  if (!bus && !truckish && (info.seats || 4) > 2) {
    // מקום הספסל: 88 ס"מ מאחורי הנהג, או קדימה יותר (ופחות נטוי) כדי שהגב ומשענות הראש לא יעברו את הקיר האחורי
    let recR = 0.42, dR = rig.hipD + 0.88;
    for (let k = 0; k < 12 && backRear(dR, recR) > dEnd - 0.03; k++) {
      dR = Math.max(rig.hipD + 0.72, dEnd - 0.03 - (backRear(dR, recR) - dR));
      if (backRear(dR, recR) > dEnd - 0.03) recR = Math.max(0.18, recR - 0.04);
    }
    if (backRear(dR, recR) <= dEnd - 0.02) {
      const hw = sp.side(dR, dm.belt - 0.1) - 0.08;
      const hipR = Math.max(rig.hipY, rig.ySeat + 0.36);
      bench(D, sp, pal, dR, hipR, recR, L, hw, hw > 0.68 ? 3 : 2);
      // שורה שלישית
      const d3 = dR + 0.82;
      if ((info.seats || 0) >= 7 && backRear(d3, 0.36) <= dEnd - 0.03) bench(D, sp, pal, d3, hipR + 0.02, 0.36, L, hw - 0.04, 2);
    }
  }
  // מכוניות נמוכות (מכוניות־על): המושב השכוב יורד מתחת לרצפת הגוף — חותכים את התחתית מעל תחתית המרכב
  if (!bus) {
    const yMin = dm.gc + 0.04, P = D._pos;
    for (let i = nSeat0; i < D.n; i++) if (P[i * 3 + 1] < yMin) P[i * 3 + 1] = yMin;
  }
  if (bus) {
    busRows(D, sp, pal, S, info, yFl);
    // הבימה של הנהג (הרצפה שלו גבוהה מרצפת הנוסעים) ומחיצה נמוכה מאחוריו
    const X = [1, 0, 0], Y = [0, 1, 0], Z = [0, 0, 1];
    const p0 = dash.dF + 0.08;
    const hw = Math.min(sp.side(rig.hipD, dm.belt), sp.side(p0, rig.ySeat), sp.side(p0, yFl + 0.05)) - 0.08;
    slab(D, [0, 0, 0], X, Y, Z, [[yFl, p0 - L / 2], [rig.ySeat, p0 - L / 2], [rig.ySeat, rig.hipD + 0.4 - L / 2], [yFl, rig.hipD + 0.4 - L / 2]], -hw, -0.15, M(pal.floor, 0, 0.9));
    slab(D, [0, 0, 0], X, Y, Z, [[rig.ySeat, rig.hipD + 0.36 - L / 2], [rig.ySeat + 0.75, rig.hipD + 0.36 - L / 2], [rig.ySeat + 0.75, rig.hipD + 0.4 - L / 2], [rig.ySeat, rig.hipD + 0.4 - L / 2]], -hw, -0.2, M(pal.trim, 0.1, 0.5));
  }
  // הקירות הפנימיים
  if (!boxy && info.kind === 'car') {
    // סדאן/האצ'בק: מדף אחורי מתחת לשמשה האחורית
    const yS = Math.min(dm.tail, dm.belt + 0.06) - 0.02;
    const d0 = S.k2 + (S.k3 - S.k2) * 0.15;
    let d1 = S.k3 - 0.04;
    while (d1 > d0 && sp.roof(d1, sp.side(d1, yS) - 0.07) < yS + 0.005) d1 -= 0.02;
    if (d1 > d0 + 0.1) {
      const xa = sp.side(d0, yS) - 0.07, xb = sp.side(d1, yS) - 0.07;
      quad(D, [-xa, yS, d0 - L / 2], [xa, yS, d0 - L / 2], [xb, yS, d1 - L / 2], [-xb, yS, d1 - L / 2], M(pal.dash, 0, 0.85), [0, 1, 0]);
      backTop = yS;
    }
  }
  shellIn(D, sp, pal, rig, S, info, dash.dF + 0.05, dEnd, yFl, { backTop: boxy ? Math.min(dm.belt + 0.05, sp.roof(dEnd, 0) - 0.3) : backTop });
  // מחיצה מאחורי השורה הקדמית (משאית/אמבולנס — רק השורה הקדמית)
  if (truckish && dEnd > rig.hipD + 0.6) {
    const dB = rig.hipD + 0.4;
    let xb = sp.side(dB, dm.belt) - 0.06;
    const yT = Math.min(sp.roof(dB, 0), sp.roof(dB, xb), sp.roof(dB + 0.03, xb));
    xb = Math.min(xb, sp.side(dB, yT) - 0.06);
    const X = [1, 0, 0], Y = [0, 1, 0], Z = [0, 0, 1];
    slab(D, [0, 0, dB - L / 2], X, Y, Z, [[yFl, 0], [yT, 0], [yT, 0.03], [yFl, 0.03]], -xb, xb, M(PALS.work.trim, 0, 0.8));
  }
  // הנהג
  driver(B.shell, rig, info, S);
  CABIN_RIG.set(info.id, {
    hip: [rig.xs, rig.hipY, rig.hipD - L / 2], rec: rig.rec, floor: rig.ySeat,
    wheel: [rig.xs, rig.wY, rig.wD - L / 2], wheelR: rig.R, wheelTilt: rig.tilt,
  });
}
