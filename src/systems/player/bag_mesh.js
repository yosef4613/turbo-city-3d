// הצורה של התיקים והמזוודות (shared/belongings.js · BAGS): רשת אחת לכל תיק, באותו פורמט ובאותו חומר של הדמות (human_mat.js) —
// בלי תוכנית שיידר חדשה ובלי טקסטורה. עצם אחת (0) מזיזה את כל התיק.
// המערכת המקומית: 'hand' / 'roll' — המקור באמצע הידית, התיק תלוי למטה (‎-Y); z לאורך ההליכה (‎-Z קדימה), ‎+x אל הרגל (יד שמאל).
// 'back' — מרחב הדמות בתנוחת הבסיס (הגב ב-‎+Z), צמוד לעצם החזה.
import { Builder, loft, tube, lin, mulc, mixc, SEL } from './npc/mesh.js';

const W = [[0, 1]];
const BRASS = lin('#c9a458'), STEEL = lin('#b9bec4'), RUBBER = lin('#17181b');

// קופסה מעוגלת: טבעות לאורך Y. c — מרכז, s — [x, y, z], r — עיגול, n — ריבועיות הפינות
function rbox(B, c, s, r, col, o = {}) {
  const [x, y, z] = c, X = s[0] / 2, Y = s[1] / 2, Z = s[2] / 2, k = o.top ?? 1, R = [];
  const ring = (yy, e, q = 1) => R.push({ c: [x, y + yy, z], rx: Math.max(0.002, (X - e) * q), rf: Math.max(0.002, (Z - e) * q), rb: Math.max(0.002, (Z - e) * q), n: o.n || 7 });
  const f = o.fine; ring(-Y, f ? r : r * 0.6); if (f) ring(-Y + r * 0.3, r * 0.3); ring(-Y + (f ? r : r * 0.6), 0); if (o.mid) ring(0, -o.mid); ring(Y - (f ? r : r * 0.6), 0, k); if (f) ring(Y - r * 0.3, r * 0.3, k); ring(Y, f ? r : r * 0.6, k);
  const g = loft(R, o.seg || (o.fine ? 16 : 12), { capStart: true, capEnd: true });
  B.add({ p: g.p, i: g.i, color: o.flat ? col : (px, py) => mulc(col, 0.8 + 0.22 * Math.min(1, Math.max(0, (py - y + Y) / (2 * Y)) * 1.6)), rough: o.rough ?? 0.62, sel: SEL.PLAIN, w: W });
}
// קופסה חדה קטנה (אבזמים, פסים, כיסים שטוחים)
const FACE = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
function box(B, c, s, col, rough = 0.6, skip = '') {
  const p = [], n = [], i = [];
  FACE.forEach((f, q) => {
    if (skip.includes(String(q))) return;
    const a = f[0] ? [0, 1, 0] : f[1] ? [0, 0, 1] : [1, 0, 0], b = [f[1] * a[2] - f[2] * a[1], f[2] * a[0] - f[0] * a[2], f[0] * a[1] - f[1] * a[0]], v = p.length / 3;
    for (const [e, g] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { for (let d = 0; d < 3; d++) p.push(c[d] + (f[d] + a[d] * e + b[d] * g) * s[d] / 2); n.push(...f); }
    i.push(v, v + 1, v + 2, v, v + 2, v + 3);
  });
  B.add({ p, i, n, color: col, rough, sel: SEL.PLAIN, w: W });
}
// רצועה / ידית לאורך נקודות. rs — חצי רוחב לכיוון side, ru — חצי עובי
function strap(B, pts, side, rs, ru, col, rough = 0.6, seg = 6) {
  const g = tube(pts.map((c) => ({ c, rs, ru })), seg, side, { capEnd: true, bulge: 0.3, n: seg > 5 ? 2.6 : 2 });
  B.add({ p: g.p, i: g.i, color: col, rough, sel: SEL.PLAIN, w: W });
}
// ידית קשת: מ-‎-s עד ‎+s לאורך z, הראש במקור
const arch = (B, gap, s, col, r = 0.0085, x = 0) => strap(B, [[x, -gap, -s], [x, -gap * 0.35, -s * 0.94], [x, -0.003, -s * 0.66], [x, 0, 0], [x, -0.003, s * 0.66], [x, -gap * 0.35, s * 0.94], [x, -gap, s]], [1, 0, 0], r, r * 0.9, col);
function wheel(B, c, r, w, axis = 0) {
  const a = [0, 0, 0]; a[axis] = 1; const b = axis ? [1, 0, 0] : [0, 0, 1], d = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const at = (e) => ({ c: c.map((v, q) => v + a[q] * e * w / 2), rx: r, rf: r, rb: r, a: b, b: d, n: 2 }), g = loft([at(-1), at(1)], 10, { capStart: true, capEnd: true });
  B.add({ p: g.p, i: g.i, color: RUBBER, rough: 0.8, sel: SEL.PLAIN, w: W });
}

const KINDS = {
  // תיק עור: גוף רך, דש שיורד על החזית (הצד החיצוני), שתי רצועות עם אבזם
  satchel(B, [L, H, T], col, trim) {
    const g = 0.075, y = -g - H / 2;
    rbox(B, [0, y, 0], [T, H, L], 0.026, col, { mid: 0.004, fine: true });
    const fx = -T / 2 - 0.003, flap = mixc(col, [1, 0.75, 0.5], 0.06);
    rbox(B, [fx + 0.018, -g - 0.075, 0], [0.05, 0.16, L + 0.012], 0.014, flap, { seg: 12, n: 9 });
    box(B, [fx - 0.0085, -g - 0.151, 0], [0.004, 0.006, L - 0.02], trim, 0.6, '0');
    for (const s of [-1, 1]) { box(B, [fx - 0.0095, -g - 0.1, s * L * 0.27], [0.005, 0.17, 0.026], trim, 0.55, '0'); box(B, [fx - 0.013, -g - 0.158, s * L * 0.27], [0.004, 0.028, 0.034], BRASS, 0.3, '0'); box(B, [0, -g + 0.001, s * 0.075], [0.03, 0.014, 0.022], BRASS, 0.3, '3'); }
    arch(B, g, 0.075, trim, 0.0095);
  },
  // שקית קנייה של בית יפה: נייר עבה, פס בצבע החנות, סמל הקומקום, נייר עטיפה מציץ ושתי ידיות חבל
  shopbag(B, [L, H, T], col, trim) {
    const g = 0.12, y = -g - H / 2, wh = lin('#fbfaf6');
    box(B, [0, y, 0], [T, H, L], col, 0.8, '2'); box(B, [0, -g - 0.012, 0], [T - 0.012, 0.004, L - 0.012], mulc(col, 0.55), 0.9, '3');
    for (const s of [-1, 1]) { const f = s > 0 ? '1' : '0'; box(B, [s * (T / 2 + 0.001), y - H * 0.36, 0], [0.003, H * 0.2, L + 0.002], trim, 0.7, f); box(B, [s * (T / 2 + 0.001), y + 0.035, 0], [0.003, 0.085, 0.11], trim, 0.7, f); box(B, [s * (T / 2 + 0.003), y + 0.022, 0], [0.003, 0.042, 0.056], wh, 0.7, f); box(B, [s * (T / 2 + 0.003), y + 0.051, 0], [0.003, 0.01, 0.026], wh, 0.7, f); box(B, [s * (T / 2 + 0.003), y + 0.032, 0.038], [0.003, 0.012, 0.022], wh, 0.7, f); }
    for (const [z, h, c] of [[-0.085, 0.05, wh], [0.01, 0.075, trim], [0.09, 0.045, wh]]) rbox(B, [0, -g + h / 2 - 0.02, z], [T - 0.05, h + 0.03, 0.075], 0.012, c, { seg: 7, top: 0.55, rough: 0.9, flat: true });
    for (const s of [-1, 1]) strap(B, [[s * T * 0.42, -g - 0.02, -0.075], [s * T * 0.36, -0.05, -0.068], [s * 0.01, 0, -0.035], [s * 0.01, 0, 0.035], [s * T * 0.36, -0.05, 0.068], [s * T * 0.42, -g - 0.02, 0.075]], [1, 0, 0], 0.0065, 0.0065, trim, 0.8, 5);
  },
  // תיק מסמכים קשיח: שני חצאים, מסגרת מתכת, שני מנעולים
  case(B, [L, H, T], col, trim) {
    const g = 0.06, y = -g - H / 2;
    for (const s of [-1, 1]) rbox(B, [s * (T / 4 + 0.002), y, 0], [T / 2 - 0.002, H, L], 0.014, col, { n: 10, rough: 0.42 });
    rbox(B, [0, y, 0], [0.012, H + 0.006, L + 0.006], 0.004, STEEL, { n: 10, rough: 0.3, flat: true, seg: 12 });
    for (const s of [-1, 1]) { box(B, [-0.018, -g + 0.004, s * 0.135], [0.03, 0.012, 0.045], trim, 0.28, '3'); box(B, [-T / 2 - 0.002, -g - 0.022, s * 0.135], [0.006, 0.026, 0.036], trim, 0.28, '0'); box(B, [0, -g + 0.004, s * 0.062], [0.024, 0.016, 0.018], trim, 0.3, '3'); }
    arch(B, g, 0.062, mulc(col, 1.5), 0.0105);
  },
  // מזוודת עלייה למטוס: קליפה קשיחה עם צלעות, פינות, גלגלים בקצה האחורי
  suitcase(B, [L, H, T], col, trim) {
    const g = 0.055, y = -g - H / 2;
    rbox(B, [0, y, 0], [T, H, L], 0.032, col, { n: 6, rough: 0.4, fine: true });
    rbox(B, [0, y, 0], [0.01, H + 0.005, L + 0.005], 0.01, trim, { n: 6, flat: true }); // הרוכסן
    const lt = mulc(col, 1.12);
    for (const s of [-1, 1]) for (const k of [-1, 0, 1]) box(B, [s * (T / 2 + 0.003), y + k * 0.082, -0.01], [0.022, 0.034, L - 0.1], lt, 0.4, s > 0 ? '1' : '0');
    for (const s of [-1, 1]) for (const e of [-1, 1]) { wheel(B, [s * (T / 2 - 0.035), y + e * (H / 2 - 0.045), L / 2 + 0.012], 0.024, 0.02); }
    box(B, [0, y, -L / 2 - 0.006], [0.06, 0.13, 0.014], trim, 0.5, '4'); // הידית הנשלפת, סגורה
    for (const s of [-1, 1]) box(B, [0, -g + 0.004, s * 0.085], [0.034, 0.018, 0.03], trim, 0.5, '3');
    arch(B, g, 0.085, trim, 0.011);
  },
  // מזוודה גדולה: עומדת על שני גלגלים בקצה הקרוב, שני מוטות וידית רוחב. ‎-Z — אל יוסף
  trolley(B, [L, H, T], col, trim) {
    const top = -0.38, y = top - H / 2, zc = T / 2 - 0.03, bot = top - H;
    rbox(B, [0, y, zc], [L, H, T], 0.045, col, { n: 6, rough: 0.42, fine: true });
    rbox(B, [0, y, zc + 0.01], [L + 0.006, H + 0.006, 0.012], 0.02, trim, { n: 8, flat: true });
    const lt = mulc(col, 1.12);
    for (const k of [-1.5, -0.5, 0.5, 1.5]) box(B, [k * 0.088, y, zc + T / 2 + 0.003], [0.04, H - 0.13, 0.022], lt, 0.42, '5');
    for (const k of [-1.5, 1.5]) box(B, [k * 0.09, y, zc - T / 2 - 0.001], [0.034, H - 0.13, 0.022], lt, 0.42, '4');
    for (const s of [-1, 1]) { strap(B, [[s * 0.085, top - 0.02, 0], [s * 0.085, top + 0.19, 0], [s * 0.085, -0.002, 0]], [1, 0, 0], 0.0085, 0.0085, STEEL, 0.3, 5); wheel(B, [s * (L / 2 - 0.055), bot - 0.012, -0.01], 0.042, 0.032); box(B, [s * (L / 2 - 0.055), bot + 0.022, -0.012], [0.055, 0.05, 0.07], trim, 0.6, '2'); box(B, [s * (L / 2 - 0.06), bot - 0.018, zc + T / 2 - 0.05], [0.035, 0.045, 0.035], trim, 0.6, '2'); }
    rbox(B, [0, 0, 0], [0.215, 0.026, 0.03], 0.009, trim, { n: 4, seg: 10, flat: true });
    strap(B, [[-0.07, top, zc], [-0.06, top + 0.035, zc], [0, top + 0.042, zc], [0.06, top + 0.035, zc], [0.07, top, zc]], [0, 0, 1], 0.013, 0.007, trim, 0.6, 5);
  },
  // תיק נסיעות: גליל רך שוכב, שתי ידיות שנפגשות ביד, רצועות וכיס קצה
  duffel(B, [L, H, T], col, trim) {
    const g = 0.15, y = -g - H / 2, R = [], z0 = L / 2, ring = (z, k, d = 0) => R.push({ c: [0, y - d, z], rx: (T / 2) * k, rf: (H / 2) * k, rb: (H / 2) * k, a: [1, 0, 0], b: [0, 1, 0], n: 2.7 });
    ring(-z0, 0.72); ring(-z0 + 0.012, 0.88); ring(-z0 + 0.045, 0.985); ring(-L * 0.18, 1, 0.004); ring(0, 1.0, 0.007); ring(L * 0.18, 1, 0.004); ring(z0 - 0.045, 0.985); ring(z0 - 0.012, 0.88); ring(z0, 0.72);
    const b = loft(R, 14, { capStart: true, capEnd: true, capBulge: 0.05 });
    B.add({ p: b.p, i: b.i, color: (px, py) => mulc(col, 0.72 + 0.3 * Math.min(1, Math.max(0, (py - y + H / 2) / H) * 1.5)), rough: 0.85, sel: SEL.PLAIN, w: W });
    box(B, [0, y + H / 2 + 0.001, 0], [0.012, 0.004, L * 0.78], BRASS, 0.35, '3');
    for (const s of [-1, 1]) for (const e of [-1, 1]) { const x = (v) => s * (T / 2) * v; strap(B, [[x(1.02), y - 0.05, e * 0.115], [x(1.03), y + 0.03, e * 0.113], [x(0.86), y + H * 0.39, e * 0.108], [x(0.45), -0.06, e * 0.092], [s * 0.012, -0.008, e * 0.06], [s * 0.006, 0, 0]], [0, 0, 1], 0.0125, 0.0045, trim, 0.55, 5); }
    rbox(B, [0, 0, 0], [0.03, 0.024, 0.11], 0.008, mulc(trim, 0.8), { n: 3, seg: 8, flat: true });
  },
  // תרמיל: גוף, כיס קדמי, רוכסן, ושתי רצועות שעוברות מעל הכתפיים אל מתחת לזרועות
  pack(B, [L, H, T], col, trim) { backpack(B, L, H, T, col, trim, false); },
  hike(B, [L, H, T], col, trim) { backpack(B, L, H, T, col, trim, true); },
};
function backpack(B, L, H, T, col, trim, hike) {
  const zb = 0.137, y1 = hike ? 1.56 : 1.47, y = y1 - H / 2, z = zb + T / 2, lt = mulc(col, 1.18);
  rbox(B, [0, y, z], [L, H, T], 0.05, col, { n: 4.5, mid: 0.006, rough: 0.85, top: hike ? 0.92 : 0.95, fine: true, seg: 14 });
  rbox(B, [0, y, zb + 0.004], [L - 0.05, H - 0.07, 0.03], 0.01, trim, { n: 5, seg: 8, flat: true, rough: 0.9 }); // גב מרופד
  if (hike) {
    rbox(B, [0, y1 + 0.012, z], [L + 0.012, 0.085, T + 0.025], 0.036, trim, { n: 4, rough: 0.85, seg: 12 }); // המכסה
    rbox(B, [0, y - 0.09, z + T / 2 + 0.012], [L - 0.08, 0.24, 0.07], 0.028, lt, { n: 4, seg: 10, rough: 0.85 });
    for (const s of [-1, 1]) { rbox(B, [s * (L / 2 + 0.012), y - 0.12, z], [0.06, 0.2, T - 0.06], 0.022, lt, { n: 4, seg: 8, rough: 0.85 }); box(B, [s * 0.075, y + 0.13, z + T / 2 + 0.008], [0.018, 0.25, 0.006], trim, 0.7, '5'); box(B, [s * 0.075, y + 0.09, z + T / 2 + 0.013], [0.028, 0.026, 0.006], STEEL, 0.35, '5'); }
    const m = loft([-1, 1].map((e) => ({ c: [e * 0.2, y1 - H - 0.052, z - 0.01], rx: 0.062, rf: 0.062, rb: 0.062, a: [0, 0, 1], b: [0, 1, 0], n: 2 })), 10, { capStart: true, capEnd: true }); // מזרן מגולגל
    B.add({ p: m.p, i: m.i, color: (px) => (Math.abs(px) > 0.19 ? lin('#c9783a') : lin('#b5652c')), rough: 0.9, sel: SEL.PLAIN, w: W });
    for (const s of [-1, 1]) box(B, [s * 0.11, y1 - H - 0.052, z - 0.01], [0.018, 0.13, 0.13], trim, 0.7);
  } else {
    rbox(B, [0, y - 0.085, z + T / 2 + 0.01], [L - 0.06, 0.2, 0.06], 0.026, lt, { n: 4, seg: 10, rough: 0.85 });
    box(B, [0, y - 0.005, z + T / 2 + 0.034], [L - 0.11, 0.006, 0.012], STEEL, 0.4, '5');
    for (const s of [-1, 1]) box(B, [s * (L / 2 - 0.004), y + 0.03, z + 0.012], [0.008, H - 0.16, 0.008], trim, 0.5, s > 0 ? '1' : '0');
  }
  strap(B, [[-0.03, y1 - 0.01, zb + 0.02], [-0.026, y1 + 0.03, zb + 0.015], [0.026, y1 + 0.03, zb + 0.015], [0.03, y1 - 0.01, zb + 0.02]], [0, 0, 1], 0.011, 0.005, trim, 0.7, 5); // לולאת היד
  // הרצועות: מהגב, מעל הכתף, על החזה, ומתחת לזרוע אל תחתית התרמיל
  for (const s of [-1, 1]) {
    const P = [[0.085, 1.42, 0.145], [0.098, 1.49, 0.09], [0.102, 1.502, 0.02], [0.106, 1.462, -0.075], [0.112, 1.405, -0.116], [0.122, 1.31, -0.134], [0.142, 1.225, -0.112], [0.18, 1.16, -0.03], [0.176, 1.125, 0.07], [0.125, 1.09, 0.142]];
    strap(B, P.map((q) => [q[0] * s, q[1], q[2]]), [1, 0, 0], 0.024, 0.0065, trim, 0.85, 5);
  }
}

/** item — פריט מ-BAGS. מחזיר { geometry, triangles, drop (מהידית עד התחתית), size } */
export function bagGeometry(item) {
  const B = new Builder(), k = KINDS[item.kind] || KINDS.satchel;
  k(B, item.size, lin(item.color), lin(item.trim));
  const g = B.build(); let lo = 9, hi = -9;
  for (let i = 1; i < B.pos.length; i += 3) { if (B.pos[i] < lo) lo = B.pos[i]; if (B.pos[i] > hi) hi = B.pos[i]; }
  return { geometry: g, triangles: g.index.count / 3, lo, hi, size: item.size };
}
