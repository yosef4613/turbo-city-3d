// שירותי הקרקע — האנשים: איברים נפרדים (גו, ראש, זרוע, אמה, ירך, שוק) ותנוחות לפי תפקיד. כולם גברים.
// צוות האוויר (role: pilot | copilot | steward | loadmaster, עם airline) — במדים של החברה (uniforms.js): אותם איברים, והצבע מהמופע.
//   buildPeople(b) — הדגמים (נכנסים לערכה הקטנה) · drawPerson(w, put, far) — put(part, matrix, tint)
// התנוחות: stand walk wave slow stop bend hose lift carry guide radio clip push sit roll climb greet inspect. מקומי: ‎-Z קדימה.
import * as THREE from 'three';
import { C, M } from './kit.js';
import { uniform } from './uniforms.js';

const HIP = 0.92, SH = 0.5, TH = 0.45, SN = 0.45, UA = 0.29, FA = 0.27;
const SKIN = ['#c99873', '#a8774f', '#8a5d3c', '#d6a985', '#b98459'], VESTS = ['#f0701c', '#e4e02a'];
const lin = (h) => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; };
const SK = SKIN.map(lin), W1 = [1, 1, 1];
export const PAX = ['#23262c', '#3a4656', '#5b4a3a', '#1b1d21', '#4a5a50', '#6b6f76', '#2c3a55', '#7a6a55'].map(lin);

const oval = (b, st, color, mat, caps = 3, seg = 8) => b.loft(st.map(([y, rx, rz, z = 0]) => Array.from({ length: seg }, (_, s) => { const a = (s + 0.5) / seg * 6.28319; return [Math.cos(a) * rx, y, z + Math.sin(a) * rz]; })), color, caps, mat);

const strap = (b, x, w, y0, z0, y1, z1, c, m) => { b.grp(); b.face([[x + w, y0, z0], [x - w, y0, z0], [x - w, y1, z1], [x + w, y1, z1]], c, null, [0, 0, -1], null, m); };

export function buildPeople(b) {
  const vest = (name, col) => { b.model(name);
    oval(b, [[-0.06, 0.16, 0.115], [0.08, 0.172, 0.125]], '#1d2838', M.cloth, 1); oval(b, [[0.05, 0.19, 0.14], [0.3, 0.222, 0.155], [0.44, 0.222, 0.138], [0.52, 0.15, 0.1], [0.555, 0.07, 0.068]], col, M.hivis, 2);
    for (const y of [0.1, 0.24]) oval(b, [[y, 0.19 + y * 0.13, 0.144 + y * 0.055], [y + 0.045, 0.196 + y * 0.13, 0.146 + y * 0.055]], '#eef2f2', M.hivis, 0);
    for (const sd of [-1, 1]) strap(b, sd * 0.1, 0.02, 0.28, -0.15, 0.45, -0.131, '#eef2f2', M.hivis); };
  vest('torsoW', VESTS[0]); vest('torsoY', VESTS[1]);
  b.model('torsoP'); oval(b, [[-0.16, 0.212, 0.16], [0.05, 0.19, 0.142], [0.3, 0.216, 0.15], [0.44, 0.216, 0.134], [0.52, 0.15, 0.1], [0.555, 0.07, 0.068]], '#ffffff', M.tint, 3); strap(b, 0, 0.05, 0.2, -0.149, 0.45, -0.135, '#f2f2ee', M.cloth); strap(b, 0, 0.016, 0.2, -0.153, 0.44, -0.14, '#1b1d21', M.cloth);
  // הראש: העור — גוון המופע; זקן, שיער וכיסוי ראש
  const head = (hair, cover) => { oval(b, [[0, 0.055, 0.06], [0.07, 0.075, 0.09, -0.01], [0.15, 0.088, 0.105, -0.01], [0.22, 0.085, 0.1, -0.005], [0.275, 0.05, 0.065]], '#ffffff', M.tint, 2); oval(b, [[0.055, 0.05, 0.055, -0.045], [0.085, 0.079, 0.07, -0.04], [0.125, 0.084, 0.066, -0.043]], hair, M.cloth, 1, 7); b.box(0, 0.145, -0.118, 0.026, 0.04, 0.03, '#ffffff', M.tint); for (const sd of [-1, 1]) b.quad('F', -0.108, sd * 0.034 - 0.011, sd * 0.034 + 0.011, 0.172, 0.186, '#1a1512', null, M.matte); cover(); };
  const back = (c) => oval(b, [[0.11, 0.09, 0.07, 0.035], [0.2, 0.093, 0.09, 0.02]], c, M.cloth, 0, 7);
  b.model('headC'); head('#35261b', () => { back('#35261b'); oval(b, [[0.19, 0.098, 0.113, -0.003], [0.25, 0.092, 0.105], [0.295, 0.05, 0.06]], '#173a63', M.cloth, 2); b.box(0, 0.19, -0.155, 0.13, 0.014, 0.09, '#173a63', M.cloth); });
  b.model('headE'); head('#54463a', () => { back('#54463a'); oval(b, [[0.225, 0.084, 0.095, 0.01], [0.285, 0.05, 0.06, 0.01]], '#15171b', M.cloth, 2); for (const sd of [-1, 1]) b.cyl(sd * 0.1, 0.15, 0, 0.045, 0.045, 'x', C.yellow, 8, 3, M.matte); b.rod([-0.1, 0.17, 0], [0, 0.305, 0], 0.022, C.dark, 3); b.rod([0.1, 0.17, 0], [0, 0.305, 0], 0.022, C.dark, 3); });
  b.model('headK'); head('#2a211a', () => { back('#2a211a'); oval(b, [[0.225, 0.084, 0.095, 0.01], [0.285, 0.05, 0.06, 0.01]], '#15171b', M.cloth, 2); });
  b.model('headH'); head('#8b857d', () => { back('#8b857d'); oval(b, [[0.2, 0.15, 0.165], [0.212, 0.15, 0.165]], '#15171b', M.cloth, 3, 9); oval(b, [[0.21, 0.096, 0.11], [0.31, 0.088, 0.1]], '#15171b', M.cloth, 2); });
  const tube = (n, l, r0, r1, col, mat, end) => { b.model(n); oval(b, [...(n[0] === 'u' ? [[0.06, r0 * 0.5, r0 * 0.5]] : []), [0.02, r0, r0], [-l, r1, r1]], col, mat, 3, 6); if (end) end(); };
  tube('uarmW', UA, 0.062, 0.05, '#22344e', M.cloth); tube('uarmP', UA, 0.064, 0.052, '#ffffff', M.tint);
  const hand = (mat, c) => { b.box(0, -FA - 0.09, -0.005, 0.045, 0.1, 0.075, c, mat); };
  tube('farmW', FA, 0.05, 0.04, '#22344e', M.cloth, () => hand(M.tint, '#ffffff')); tube('farmP', FA, 0.052, 0.042, '#ffffff', M.tint, () => hand(M.skin, '#b98a66'));
  tube('thigh', TH, 0.1, 0.07, '#1d2838', M.cloth); tube('shin', SN - 0.06, 0.07, 0.054, '#1d2838', M.cloth, () => b.box(0, -SN, -0.045, 0.095, 0.085, 0.27, '#121416', M.matte));
  // רחוק: איש שלם במנה אחת, וזרוע ורגל ישרות
  const far = (n, top, mat, cov) => { b.model(n); oval(b, [[-0.06, 0.16, 0.12], [0.3, 0.21, 0.14], [0.54, 0.09, 0.08]], top, mat, 0, 5); oval(b, [[0.54, 0.07, 0.08], [0.72, 0.09, 0.1]], '#b98a66', M.skin, 0, 4); oval(b, [[0.72, 0.095, 0.11], [0.82, 0.07, 0.08]], cov, M.cloth, 2, 4); };
  far('manW', VESTS[0], M.hivis, '#173a63'); far('manP', '#ffffff', M.tint, '#15171b');
  b.model('limbW'); b.box(0, -0.66, 0, 0.1, 0.68, 0.1, '#22344e', M.cloth); b.model('limbP'); b.box(0, -0.66, 0, 0.1, 0.68, 0.1, '#ffffff', M.tint); b.model('legF'); b.box(0, -HIP, 0, 0.14, HIP, 0.16, '#1d2838', M.cloth);
  // ---- צוות האוויר: ז'קט עם דשים וכפתורים, עניבה וסיכה (הדגש), כותפות וכנפיים, כובעים ומזוודת גלגלים ----
  const WH = '#f4f5f3', GD = '#e0b23c';
  b.model('torsoC'); oval(b, [[-0.13, 0.214, 0.16], [0.04, 0.19, 0.142], [0.3, 0.219, 0.152], [0.44, 0.22, 0.136], [0.52, 0.15, 0.1], [0.555, 0.07, 0.068]], '#ffffff', M.tint);
  b.grp(); b.face([[0, 0.17, -0.155], [-0.062, 0.45, -0.139], [-0.05, 0.515, -0.108], [0.05, 0.515, -0.108], [0.062, 0.45, -0.139]], WH, null, [0, 0, -1], null, M.cloth);   // החולצה
  for (const y of [0.13, 0.05]) for (const sd of [-1, 1]) b.quad('F', -0.15 + (0.13 - y) * 0.1, sd * 0.03 - 0.009, sd * 0.03 + 0.009, y - 0.009, y + 0.009, GD, null, M.chrome);
  oval(b, [[0.5, 0.072, 0.078], [0.56, 0.062, 0.068]], WH, M.cloth, 0);
  b.model('tieC'); b.grp(); b.face([[0, 0.19, -0.162], [-0.021, 0.24, -0.16], [-0.012, 0.46, -0.146], [0.012, 0.46, -0.146], [0.021, 0.24, -0.16]], '#ffffff', null, [0, 0, -1], null, M.tint); strap(b, 0, 0.018, 0.455, -0.148, 0.495, -0.127, '#ffffff', M.tint);
  strap(b, 0.13, 0.03, 0.37, -0.137, 0.39, -0.134, '#ffffff', M.tint);                                               // מטפחת הכיס
  // כותפות (n פסים), כנפיים על החזה ופסים בשרוול; לדייל — סיכה עגולה
  const gold = (name, n) => { b.model(name); for (const sd of [-1, 1]) for (let k = 0; k < n; k++) b.quad('T', 0.508 - k * 0.006, sd * (0.135 + k * 0.02) - 0.007, sd * (0.135 + k * 0.02) + 0.007, -0.035, 0.035, GD, null, M.chrome); b.grp(); b.face([[-0.165, 0.4, -0.13], [-0.115, 0.378, -0.143], [-0.065, 0.4, -0.144], [-0.115, 0.398, -0.143]], GD, null, [0, 0, -1], null, M.chrome); b.cyl(-0.115, 0.391, -0.144, 0.014, 0.01, 'z', GD, 6, 3, M.chrome); };
  gold('gold4', 4); gold('gold3', 3); b.model('pinC'); b.cyl(-0.115, 0.39, -0.143, 0.02, 0.012, 'z', GD, 8, 3, M.chrome);
  for (const n of [3, 4]) { b.model('cuff' + n); for (let k = 0; k < n; k++) { const y = -FA + 0.03 + k * 0.022; oval(b, [[y, 0.0455, 0.0455], [y + 0.011, 0.046, 0.046]], GD, M.chrome, 0, 6); } }
  b.model('headN'); head('#2f241b', () => { back('#2f241b'); oval(b, [[0.215, 0.09, 0.104, 0.002], [0.27, 0.07, 0.08, 0.006], [0.292, 0.03, 0.04, 0.006]], '#2f241b', M.cloth, 2); });
  // כובע המצחייה של הטייס (הגוון — של החליפה), מצחייה שחורה וסמל זהב ; הפס — בצבע הדגש
  b.model('capP'); oval(b, [[0.215, 0.098, 0.112], [0.262, 0.1, 0.114], [0.3, 0.132, 0.145, -0.006], [0.325, 0.122, 0.134, 0]], '#ffffff', M.tint, 2, 10); b.grp(); b.face([[-0.075, 0.222, -0.098], [0.075, 0.222, -0.098], [0.058, 0.2, -0.175], [-0.058, 0.2, -0.175]], C.black, null, [0, 1, -0.3], null, M.glass); b.face([[-0.075, 0.22, -0.098], [0.075, 0.22, -0.098], [0.058, 0.198, -0.175], [-0.058, 0.198, -0.175]], C.black, null, [0, -1, 0.3], null, M.matte); b.cyl(0, 0.275, -0.128, 0.018, 0.014, 'z', GD, 6, 3, M.chrome);
  b.model('bandP'); oval(b, [[0.223, 0.1005, 0.1145], [0.252, 0.102, 0.1165]], '#ffffff', M.tint, 0, 10);
  // כובע הסיכה של הדייל: נמוך, מאורך ומחודד ; הפס — שפה בצבע הדגש
  b.model('capS'); b.loft([[[-0.088, 0.225, 0], [-0.05, 0.225, -0.108], [0, 0.225, -0.13], [0.05, 0.225, -0.108], [0.088, 0.225, 0], [0.05, 0.225, 0.108], [0, 0.225, 0.122], [-0.05, 0.225, 0.108]], [[-0.07, 0.3, 0], [-0.03, 0.305, -0.1], [0, 0.308, -0.122], [0.03, 0.305, -0.1], [0.07, 0.3, 0], [0.03, 0.3, 0.1], [0, 0.3, 0.112], [-0.03, 0.3, 0.1]], [[-0.008, 0.325, 0], [-0.006, 0.322, -0.09], [0, 0.32, -0.115], [0.006, 0.322, -0.09], [0.008, 0.325, 0], [0.006, 0.322, 0.09], [0, 0.318, 0.105], [-0.006, 0.322, 0.09]]], '#ffffff', 2, M.tint); b.cyl(0.05, 0.268, -0.108, 0.014, 0.012, 'z', GD, 6, 3, M.chrome);
  b.model('bandS'); const bs = (y, k) => [[-0.089, y, 0], [-0.051, y, -0.109], [0, y, -0.1315], [0.051, y, -0.109], [0.089, y, 0], [0.051, y, 0.109], [0, y, 0.1235], [-0.051, y, 0.109]].map((q) => [q[0] * k, q[1], q[2] * k]); b.loft([bs(0.226, 1.006), bs(0.246, 0.975)], '#ffffff', 0, M.tint);
  b.model('thighC'); oval(b, [[0.02, 0.09, 0.095], [-TH, 0.07, 0.07]], '#ffffff', M.tint, 3, 6); b.model('shinC'); oval(b, [[0.02, 0.072, 0.072], [-SN + 0.06, 0.056, 0.056]], '#ffffff', M.tint, 3, 6); b.box(0, -SN, -0.045, 0.09, 0.08, 0.27, '#0c0d0f', M.glass);
  // מזוודת הגלגלים: הראשית — הידית; הגוף יורד ממנה
  b.model('trolley'); b.cbox(0, -0.98, 0, 0.36, 0.5, 0.22, '#1b1e23', 0.04, true, M.matte); for (const sd of [-1, 1]) { b.rod([sd * 0.1, -0.5, 0.06], [sd * 0.1, -0.02, 0.06], 0.016, C.chrome, 3); b.cyl(sd * 0.13, -1.0, 0.08, 0.035, 0.03, 'x', C.black, 6, 3, M.matte); } b.box(0, -0.03, 0.06, 0.23, 0.03, 0.03, C.black, M.matte); b.quad('F', -0.113, -0.12, 0.12, -0.9, -0.62, '#2a2e34', null, M.matte); b.quad('B', 0.113, -0.14, 0.14, -0.72, -0.69, '#ffffff', null, M.tint);
  const cf = (n, cov) => { b.model(n); oval(b, [[-0.13, 0.18, 0.14], [0.3, 0.21, 0.14], [0.54, 0.09, 0.08]], '#ffffff', M.tint, 0, 5); oval(b, [[0.54, 0.07, 0.08], [0.74, 0.09, 0.1]], '#b98a66', M.skin, 0, 4); cov(); };
  cf('manA', () => { oval(b, [[0.74, 0.1, 0.12], [0.84, 0.13, 0.14]], '#ffffff', M.tint, 2, 5); b.quad('F', -0.145, -0.03, 0.03, 0.2, 0.5, WH, null, M.cloth); }); cf('manS', () => { oval(b, [[0.74, 0.09, 0.12], [0.83, 0.03, 0.1]], '#ffffff', M.tint, 2, 5); b.quad('F', -0.145, -0.03, 0.03, 0.2, 0.5, WH, null, M.cloth); });
  b.model('legC'); b.box(0, -HIP, 0, 0.14, HIP, 0.16, '#ffffff', M.tint);
  // מה שהם מחזיקים
  b.model('clip'); b.box(0, 0, 0, 0.22, 0.3, 0.014, '#6b4a2c', M.matte); b.box(0, 0.02, -0.012, 0.19, 0.25, 0.008, '#f2f2ee', M.cloth); b.model('radio'); b.box(0, -0.06, 0, 0.055, 0.14, 0.035, C.black, M.matte); b.box(0.015, 0.08, 0, 0.012, 0.13, 0.012, C.black, M.matte);
}

// ---------- התנוחות ----------
const S = Math.sin, K = { lean: 0, twist: 0, drop: 0, hp: 0, hy: 0, aL: [0, 0, 0, 0], aR: [0, 0, 0, 0], lL: [0, 0], lR: [0, 0], prop: null };   // זרוע: [קדימה, הצידה, מרפק קדימה, מרפק פנימה/מעלה] ; רגל: [קדימה, ברך]
const arm = (a, f, s, e, u = 0) => { a[0] = f; a[1] = s; a[2] = e; a[3] = u; };
function pose(name, t) {
  const k = K; k.lean = 0.02; k.twist = 0; k.drop = 0; k.prop = null; k.hp = 0; k.hy = S(t * 0.37) * 0.5 * (S(t * 0.13) > 0 ? 1 : 0.2);
  const br = S(t * 1.6) * 0.02; arm(k.aL, br, 0.09, 0.18); arm(k.aR, -br, 0.09, 0.18); k.lL[0] = 0.02; k.lL[1] = 0.03; k.lR[0] = -0.03; k.lR[1] = 0.03;
  const step = (w, amp) => { const a = S(w), c = Math.cos(w); k.lL[0] = a * amp; k.lR[0] = -a * amp; k.lL[1] = 0.08 + Math.max(0, c) * amp * 1.7; k.lR[1] = 0.08 + Math.max(0, -c) * amp * 1.7; k.drop = Math.abs(a) * amp * 0.07; k.hy *= 0.3; return a; };
  const squat = (d) => { k.drop = d; const c = Math.acos(Math.max(0.1, 1 - d / (TH + SN))); k.lL[0] = k.lR[0] = c; k.lL[1] = k.lR[1] = 2 * c; };
  switch (name) {
    case 'walk': { const a = step(t * 6.6, 0.46); k.lean = 0.05; arm(k.aL, -a * 0.42, 0.08, 0.3); arm(k.aR, a * 0.42, 0.08, 0.3); k.twist = a * 0.08; break; }
    case 'carry': { const a = step(t * 6.2, 0.4); k.lean = -0.06; arm(k.aL, 0.62, 0.05, 0.95); arm(k.aR, 0.62, 0.05, 0.95); k.twist = a * 0.04; k.prop = 'bag'; break; }
    case 'push': { step(t * 5.4, 0.42); k.lean = 0.42; arm(k.aL, 1.5, 0.1, 0.25); arm(k.aR, 1.5, 0.1, 0.25); k.hp = -0.3; break; }
    case 'wave': { const a = S(t * 4.2) * 0.5; arm(k.aL, 0, 1.45, 0.15 + a, 1.35); arm(k.aR, 0, 1.45, 0.15 + a, 1.35); k.hy = 0; break; }      // "קדימה": אמות מורמות שמנופפות
    case 'slow': { const a = S(t * 4.6) * 0.3; arm(k.aL, 0.1, 0.95 + a, 0, 0.1); arm(k.aR, 0.1, 0.95 + a, 0, 0.1); k.hy = 0; break; }          // "לאט": ידיים לצדדים, טפיחה למטה
    case 'stop': arm(k.aL, 0.12, 2.38, 0, 1.12); arm(k.aR, 0.05, 2.38, 0, 1.12); k.hy = 0; break;                                            // "עצור": מוצלבות מעל הראש
    case 'bend': squat(0.34); k.lean = 0.72; k.hp = 0.2; arm(k.aL, 1.1, 0.05, 0.25 + S(t * 5) * 0.12); arm(k.aR, 1.1, 0.05, 0.3 - S(t * 5) * 0.12); break;
    case 'hose': { const a = S(t * 2.1) * 0.08; k.lean = 0.1; arm(k.aL, 1.75 + a, 0.02, 0.55); arm(k.aR, 1.35 - a, 0.02, 0.8); k.lL[0] = 0.25; k.lR[0] = -0.2; k.hp = -0.25; k.hy = 0; break; }
    case 'lift': { const u = (t % 2.2) / 2.2, s = u < 0.5 ? -Math.cos(u * 6.2832) : 1 - 2 * (u - 0.5) * 2, lo = Math.max(0, 1 - Math.abs(u - 0.06) * 8); k.twist = s * 0.95; squat(0.05 + lo * 0.16); k.lean = 0.14 + lo * 0.45; arm(k.aL, 0.95 - lo * 0.25, 0, 0.6); arm(k.aR, 0.95 - lo * 0.25, 0, 0.6); k.hy = 0; if (u > 0.06 && u < 0.5) k.prop = 'bag'; break; }   // מרים, מסתובב, מניח, וחוזר
    case 'guide': { const a = 0.5 + 0.5 * S(t * 3.4); arm(k.aL, 1.0, 0.25, 0.7 + a * 0.9); arm(k.aR, 1.0, 0.25, 0.7 + a * 0.9); k.hy = 0; break; }
    case 'radio': arm(k.aR, 0.75, 0.25, 2.0); arm(k.aL, 0.25, 0.12, 0.9); k.hy = S(t * 0.6) * 0.5; k.prop = 'radio'; break;
    case 'clip': arm(k.aL, 0.42, 0.05, 1.25); arm(k.aR, 0.5, 0.0, 1.2 + S(t * 7) * 0.05, 0.3); k.hp = 0.35 - Math.max(0, S(t * 0.5) - 0.6); k.prop = 'clip'; break;
    case 'roll': { const a = step(t * 6.4, 0.42); k.lean = 0.03; arm(k.aL, -a * 0.35, 0.08, 0.25); arm(k.aR, -0.42, 0.1, 0.05); k.twist = a * 0.05; k.prop = 'roll'; break; }       // הולך ומושך מזוודת גלגלים
    case 'climb': { const a = step(t * 5.6, 0.5); k.lean = 0.16; k.lL[0] += 0.28; k.lR[0] += 0.28; k.lL[1] += 0.35; k.lR[1] += 0.35; k.drop += 0.05; arm(k.aL, 0.55 - a * 0.25, 0.22, 0.5); arm(k.aR, 0.02, 0.14, 0.12); k.prop = 'case'; break; }   // עולה במדרגות, יד על המעקה והמזוודה ביד השנייה
    case 'greet': { const n = Math.max(0, S(t * 1.1)); k.lean = 0.03 + n * 0.1; k.hp = -0.05 + n * 0.16; arm(k.aR, 0.62 + n * 0.1, 0.15, 1.55, 0.75); arm(k.aL, 0.35, 0.35 + n * 0.25, 0.7); k.hy = S(t * 0.7) * 0.25; break; }   // ברכה בדלת: יד על הלב, קידה קלה, והיד השנייה מזמינה פנימה
    case 'inspect': { const c = (t * 0.12) % 1; k.hp = -0.55; k.hy = S(t * 0.5) * 0.6; if (c < 0.5) { arm(k.aR, 2.0, 0.15, 0.35); arm(k.aL, 0.1, 0.35, 1.1, 1.0); } else { arm(k.aL, 0.42, 0.05, 1.25); arm(k.aR, 0.5, 0, 1.2); k.prop = 'clip'; k.hp = 0.25; } break; }   // סיבוב בדיקה: מסתכל למעלה ומצביע, ורושם
    case 'sit': k.drop = HIP; k.lL[0] = k.lR[0] = 1.45; k.lL[1] = k.lR[1] = 1.35; arm(k.aL, 0.85, 0.05, 0.5); arm(k.aR, 0.85, 0.05, 0.5); k.hy = S(t * 0.5) * 0.25; break;
    default: k.lean = 0.02 + S(t * 0.5) * 0.015;
  }
  return k;
}

const R = new THREE.Matrix4(), T = new THREE.Matrix4(), A = new THREE.Matrix4(), B = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1);
const at = (out, par, x, y, z, rx, ry = 0, rz = 0, ord = 'XYZ') => { e.set(rx, ry, rz, ord); return out.compose(v.set(x, y, z), q.setFromEuler(e), one).premultiply(par); };

const CREW = { pilot: 4, captain: 4, copilot: 3, steward: 0, cabin: 0, loadmaster: 0 };
export const isCrew = (role) => role in CREW;
/** w: { x, y, z, h, pose, t, look, pax, role, airline?, vest? } (y בעולם). far — הדגם הפשוט */
export function drawPerson(w, put, far) {
  const k = pose(w.pose, w.t), L = w.look | 0, skin = SK[L % SK.length], hip = HIP - k.drop, cr = CREW[w.role], crew = cr !== undefined, uni = crew ? uniform(w.airline) : null, pilot = crew && cr > 0;
  const pax = !!w.pax, coat = crew ? (pilot ? uni.suit : uni.coat) : pax ? PAX[L % PAX.length] : W1, legs = crew ? uni.suit : W1, load = w.role === 'loadmaster', vest = crew && (w.vest || load);
  e.set(0, -w.h, 0); R.compose(v.set(w.x, w.y + hip, w.z), q.setFromEuler(e), one);
  at(T, R, 0, 0, 0, -k.lean, k.twist, 0, 'YXZ');
  const arms = crew || pax ? 'P' : 'W', acc = crew ? uni.accent : null;
  if (far) {
    put(vest ? 'manW' : pilot ? 'manA' : crew ? 'manS' : pax ? 'manP' : 'manW', T, coat);
    for (const sd of [-1, 1]) { const a = sd < 0 ? k.aL : k.aR, l = sd < 0 ? k.lL : k.lR; put('limb' + arms, at(A, T, sd * 0.24, SH, 0, a[0] + a[2] * 0.4, 0, sd * (a[1] + a[3] * 0.5)), coat); put(crew ? 'legC' : 'legF', at(A, R, sd * 0.09, 0, 0, l[0] - l[1] * 0.4), legs); }
    if (k.prop === 'roll') put('trolley', at(A, R, 0.28, -0.05, 0.26, -0.5), acc || W1);
    return;
  }
  put(vest ? (L % 2 ? 'torsoY' : 'torsoW') : crew ? 'torsoC' : pax ? 'torsoP' : L % 3 === 1 ? 'torsoY' : 'torsoW', T, coat);
  if (crew && !vest) { put('tieC', T, acc); put(cr === 4 ? 'gold4' : cr === 3 ? 'gold3' : 'pinC', T, W1); }
  at(A, T, 0, 0.53, -0.005, -k.hp + k.lean * 0.6, -k.hy);
  if (crew) { put('headN', A, skin); if (pilot) { put('capP', A, uni.suit); put('bandP', A, acc); } else if (!load) { put('capS', A, uni.coat); put('bandS', A, acc); } }
  else put(pax ? (L % 2 ? 'headH' : 'headK') : w.role === 'marshal' || L % 2 ? 'headE' : 'headC', A, skin);
  for (const sd of [-1, 1]) {
    const a = sd < 0 ? k.aL : k.aR, l = sd < 0 ? k.lL : k.lR;
    at(A, T, sd * 0.235, SH - 0.03, 0, a[0], 0, sd * a[1], 'ZXY'); put('uarm' + arms, A, coat);
    at(B, A, 0, -UA, 0, a[2], 0, sd * a[3], 'ZXY'); put('farm' + arms, B, crew || pax ? coat : skin);
    if (pilot) put('cuff' + cr, B, W1);
    if (w.role === 'marshal') put('wand', at(A, B, 0, -FA - 0.07, 0, 0), W1);
    else if (sd > 0 && k.prop === 'radio') put('radio', at(A, B, 0, -FA - 0.1, -0.03, 3.0), W1); else if (sd < 0 && k.prop === 'clip') put('clip', at(A, B, 0.05, -FA - 0.08, -0.06, -1.2), W1);
    at(A, R, sd * 0.095, 0, 0, l[0]); put(crew ? 'thighC' : 'thigh', A, legs); put(crew ? 'shinC' : 'shin', at(B, A, 0, -TH, 0, -l[1]), legs);
  }
  if (k.prop === 'bag') put('bag', at(A, T, 0, 0.0, -0.46, k.lean), w.bag || [0.32, 0.05, 0.05]);
  else if (k.prop === 'roll') put('trolley', at(A, R, 0.27, -0.07, 0.2, -0.5), acc || W1);        // נגררת מאחור, מוטה
  else if (k.prop === 'case') put('trolley', at(A, R, 0.34, 0.24, 0.02, 0), acc || W1);              // מורמת ביד
}

/** טייס מאחורי השמשה: צללית שטוחה (ראש, כובע, חולצה לבנה) — הזכוכית של המטוס אטומה, ולכן היא מצוירת עליה */
export function buildCockpit(b) {
  b.model('cock'); const f = (pts, c, m, z) => { b.grp(); b.face(pts.map(([x, y]) => [x, y, z]), c, null, [0, 0, -1], null, m); };
  f([[-0.2, 0], [-0.19, 0.13], [-0.07, 0.19], [0.07, 0.19], [0.19, 0.13], [0.2, 0]], '#8d979f', M.cloth, 0); f([[-0.014, 0], [-0.014, 0.17], [0.014, 0.17], [0.014, 0]], '#1a1d22', M.cloth, -0.003);
  f(Array.from({ length: 8 }, (_, i) => [Math.cos(i * 0.785) * 0.068, 0.265 + Math.sin(i * 0.785) * 0.085]), '#6d5240', M.skin, -0.002); f([[-0.085, 0.3], [-0.095, 0.345], [0.095, 0.345], [0.085, 0.3]], '#141b28', M.cloth, -0.005); f([[-0.07, 0.292], [-0.07, 0.303], [0.07, 0.303], [0.07, 0.292]], '#07080a', M.cloth, -0.006);
}
