// בתי הכנסת בשכונות והישיבה (r8-shuls) — הפריסה המשותפת, בלי three: נתוני העולם (applyShuls), החוץ, הפנים, לוח הזמנים, המונית והבדיקות קוראים מכאן.
//   market — בשוק, מול הכיכר: אבן ישנה וצפוף · old — "הישן", בעיר העתיקה: כיפה וחלונות קשת · fresh — בשכונה שלאורך שדרות הנהר: לבן ובהיר · yeshiva — הישיבה, עם חצר
//
// צירים מקומיים, אותם צירים בחוץ ובפנים: (0,0) — אמצע הדלת על קו הקיר. x — ימינה כשמסתכלים פנימה, d — פנימה (שלילי: הרחבה, עד המדרכה). בערכת החדרים z = -d.
import { isShabbat } from './shabbat.js';

const site = (o) => { const l = Math.hypot(...o.V); o.V = [o.V[0] / l, o.V[1] / l]; o.U = [-o.V[1], o.V[0]]; return o; };
export const SHULS = [
  site({ id: 'market_shul', key: 'market', name: 'בית הכנסת בשוק', O: [1382.35, 1794.35], V: [0.34, -0.94],
    body: { x0: -9.4, x1: 9.4, d0: 0, d1: 13.2, h: 9.2 }, lot: { x0: -9.4, x1: 9.4, d0: -0.5, d1: 13.4 }, stop: [0, -2],
    ids: [[550, -9.4, 3, 0, 13.2], [551, 3, 9.4, 0, 13.2]] }),
  site({ id: 'old_shul', key: 'old', name: 'בית הכנסת הישן', O: [1438.9, 1889.6], V: [0.674, 0.738],
    body: { x0: -8.4, x1: 8.4, d0: 0, d1: 18, h: 8 }, lot: { x0: -8.6, x1: 8.6, d0: -6.5, d1: 18.6 }, stop: [0, -7.6],
    ids: [[4592, -8.4, 8.4, 0, 18]], trees: [[-13.4, -3.4, 'olive'], [-13.6, 5.5, 'cypress'], [-13.6, 11.5, 'cypress'], [-13.6, 17, 'cypress']] }),
  site({ id: 'new_shul', key: 'fresh', name: 'בית הכנסת החדש', O: [2142.4, 2249.5], V: [0.39, -0.92],
    body: { x0: -7, x1: 11, d0: 0, d1: 24, h: 10.4 }, lot: { x0: -17, x1: 16, d0: -11, d1: 26 }, stop: [0, -12.4],
    ids: [[1771, -7, 11, 0, 24]], trees: [[-13.4, -7.4, 'olive'], [13, -7.4, 'olive'], [-14, 3, 'olive'], [-14, 11, 'cypress'], [-14, 17, 'cypress'], [14, 5, 'cypress'], [14, 12, 'cypress'], [14, 19, 'cypress']] }),
  site({ id: 'yeshiva', key: 'yeshiva', name: 'הישיבה', O: [1948.2, 2312.9], V: [-0.163, -0.987],
    body: { x0: -12, x1: 12, d0: 0, d1: 17, h: 10 }, dining: { x0: 12.4, x1: 26, d0: -14, d1: 5, h: 5.2 }, dorm: { x0: -19.6, x1: -12.4, d0: -14, d1: 8, h: 7.2 },
    lot: { x0: -20, x1: 27, d0: -19.5, d1: 18 }, court: { x0: -12.4, x1: 12.4, d0: -19.2, d1: 0 }, gate: { half: 1.9, d: -19.2 }, stop: [0, -21],
    ids: [[3579, -12, 12, 0, 17], [3580, 12.4, 26, -14, 5]], trees: [[-6.6, -11.6, 'olive'], [6.6, -11.6, 'olive'], [-22.6, -4, 'cypress'], [-22.6, 3, 'cypress'], [23, 11, 'olive'], [17, 12.5, 'olive']] }),
];
export const shulOf = (id) => SHULS.find((s) => s.id === id || s.key === id) || null;

/** (x, d) → [X, Z] בעולם */
export const toWorld = (s, x, d) => [s.O[0] + s.U[0] * x + s.V[0] * d, s.O[1] + s.U[1] * x + s.V[1] * d];
/** [X, Z] → [x, d] */
export const toLocal = (s, X, Z) => { const a = X - s.O[0], b = Z - s.O[1]; return [a * s.U[0] + b * s.U[1], a * s.V[0] + b * s.V[1]]; };
/** כיוון מקומי (yaw כמו בערכת החדרים: 0 — פנימה, PI/2 — ימינה) → heading של העולם */
export const headingOf = (s, yaw) => { const x = Math.sin(yaw), d = Math.cos(yaw), X = s.U[0] * x + s.V[0] * d, Z = s.U[1] * x + s.V[1] * d; let h = Math.atan2(X, -Z); if (h < 0) h += Math.PI * 2; return h; };
export const inLot = (s, X, Z, pad = 0) => { const [x, d] = toLocal(s, X, Z), L = s.lot; return x > L.x0 - pad && x < L.x1 + pad && d > L.d0 - pad && d < L.d1 + pad; };
/** הדלת: הנקודה על הקיר (x, d), והכיוון המקומי שבו נכנסים */
export const doorAt = (s, x = 0, d = 0, yaw = 0, out = 2.1) => { const nx0 = -Math.sin(yaw), nd = -Math.cos(yaw), w = toWorld(s, x, d), p = toWorld(s, x + nx0 * out, d + nd * out); return { x: p[0], z: p[1], heading: headingOf(s, yaw), wx: w[0], wz: w[1], nx: (p[0] - w[0]) / out, nz: (p[1] - w[1]) / out }; };
/** רצפת הבית (גובה עולם): מעט מעל הקרקע שליד הדלת. gh(x, z) — גובה הקרקע */
export const floorY = (s, gh) => Math.max(gh(...toWorld(s, -1.3, -0.6)), gh(...toWorld(s, 1.3, -0.6)), gh(...toWorld(s, 0, 0))) + 0.17;

// ---------- לוח הזמנים (לפי השעון והשבת של המשחק) ----------
const T = (h, m = 0) => h + m / 60;
const NAMES = { shacharit: 'שחרית', mincha: 'מנחה', maariv: 'מעריב' };
const WEEK = {
  market: [['shacharit', T(6, 30)], ['shacharit', T(8)], ['mincha', T(13, 15)], ['mincha', T(17, 20)], ['maariv', T(19)], ['maariv', T(21)]],
  old: [['shacharit', T(7)], ['mincha', T(17, 15)], ['maariv', T(19, 15)]],
  fresh: [['shacharit', T(6, 45)], ['shacharit', T(8, 30)], ['mincha', T(13, 30)], ['mincha', T(17, 25)], ['maariv', T(19, 30)], ['maariv', T(21, 30)]],
  yeshiva: [['shacharit', T(7, 30)], ['mincha', T(15)], ['maariv', T(21, 45)]],
};
const LEN = { shacharit: 0.75, mincha: 0.35, maariv: 0.35 };
/** התפילות של היום: [{id, name, at, len}] */
export function prayers(key, day) {
  const w = ((Math.floor(day || 1) - 1) % 7 + 7) % 7;
  let L = WEEK[key] || WEEK.old;
  if (w === 5) L = L.filter((p) => p[1] < 14 && p[0] !== 'maariv').concat([['mincha', T(17, 40)]]);                // ערב שבת: מנחה סמוך לשבת
  if (w === 6) L = [['shacharit', T(8, 30)], ['mincha', T(17, 45)], ['maariv', T(19, 40)]];                         // שבת ומוצאי שבת
  return L.map(([id, at]) => ({ id, name: NAMES[id], at, len: w === 6 && id === 'shacharit' ? 2 : LEN[id] }));
}
/** מה קורה עכשיו: 'pray' (באמצע תפילה) · 'gather' (מתאספים) · 'meal' (הישיבה — חדר האוכל מלא) · 'learn' · 'quiet' (לילה) */
export function phase(key, day, tod) {
  const L = prayers(key, day), p = L.find((q) => tod >= q.at && tod < q.at + q.len); if (p) return { id: 'pray', prayer: p };
  const n = L.find((q) => tod >= q.at - 0.3 && tod < q.at); if (n) return { id: 'gather', prayer: n };
  if (key === 'yeshiva' && MEALS.some((m) => tod >= m[1] && tod < m[2])) return { id: 'meal' };
  if (tod < 5.5 || tod >= (key === 'yeshiva' ? 24 : 22.75)) return { id: 'quiet' };
  return { id: 'learn' };
}
export const MEALS = [['ארוחת בוקר', T(8, 30), T(9, 15)], ['ארוחת צהריים', T(13), T(14)], ['ארוחת ערב', T(19), T(20)]];
/** הסדרים של הישיבה, ללוח שבכניסה */
export const SEDARIM = [['סדר א׳', T(9, 30), T(13)], ['סדר ב׳', T(15, 30), T(19)], ['סדר ג׳', T(20), T(21, 45)]];
/** פתוח? בלילה נעול. true או הסיבה */
export const openNow = (key, day, tod) => (isShabbat(day, tod) || (tod >= 5.5 && tod < (key === 'yeshiva' ? 24 : 23)) ? true : 'סגור בלילה — פותחים ב-5:30');
export const hhmm = (t) => { const m = Math.round(t * 60); return Math.floor(m / 60) % 24 + ':' + String(m % 60).padStart(2, '0'); };

// ---------- העולם ----------
const R1 = (p) => [Math.round(p[0] * 10) / 10, Math.round(p[1] * 10) / 10];
export const rect = (s, x0, x1, d0, d1) => [toWorld(s, x0, d0), toWorld(s, x1, d0), toWorld(s, x1, d1), toWorld(s, x0, d1)];
/** מחיל את המגרשים על נתוני העולם שנטענו (בזיכרון, אידמפוטנטי) — בזמן ריצה ולא בקובצי data/world, כמו בית הכנסת הגדול וסוכנות הרכב. המזהים ומספר הבניינים נשמרים */
export function applyShuls(world) {
  const B = world && world.buildings; if (!Array.isArray(B) || !Array.isArray(world.areas) || world.areas.some((a) => a.id === 'market_shul_yard')) return world;
  const edges = (world.roads && world.roads.edges) || [], pr = world.props || (world.props = {});
  for (const s of SHULS) {
    if (!s.ids.every(([id]) => B[id] && B[id].id === id)) continue;
    s.ids.forEach(([id, x0, x1, d0, d1], i) => { Object.assign(B[id], { poly: rect(s, x0, x1, d0, d1).map(R1), h: i && s.dining ? s.dining.h : s.body.h, floors: 1, style: 'shul', use: 'landmark' }); delete B[id].brand; if (!i) B[id].poi = s.id; });
    const L = s.lot; world.areas.push({ id: s.id + '_yard', kind: 'shul', name: s.name, poly: rect(s, L.x0, L.x1, L.d0, L.d1).map(R1) });
    const free = (q) => { if (inLot(s, q[0], q[1], 1.2)) return false; const [x, d] = toLocal(s, q[0], q[1]); return !(Math.abs(x) < 7 && d < L.d0 + 1 && d > L.d0 - 6); }; // גם מול הכניסה פנוי, שרואים אותה מהרחוב
    if (Array.isArray(pr.trees)) pr.trees = pr.trees.filter(free).concat((s.trees || []).map(([x, d, t]) => [...R1(toWorld(s, x, d)), t]));
    if (Array.isArray(pr.lamps)) pr.lamps = pr.lamps.filter((q) => !inLot(s, q[0], q[1], 0.4));
    if (world.spawns && Array.isArray(world.spawns.parked)) world.spawns.parked = world.spawns.parked.filter((p) => !inLot(s, p.x, p.z, 1));
    const p = R1(toWorld(s, ...s.stop)); let edge, bd = 1e9; for (const e of edges) for (let i = 1; i < e.pts.length; i++) { const a = e.pts[i - 1], b = e.pts[i], x = b[0] - a[0], z = b[1] - a[1], t = Math.max(0, Math.min(1, ((p[0] - a[0]) * x + (p[1] - a[1]) * z) / (x * x + z * z || 1))), q = Math.hypot(a[0] + x * t - p[0], a[1] + z * t - p[1]); if (q < bd) { bd = q; edge = e.id; } }
    world.poi = (world.poi || []).filter((q) => q.id !== s.id); world.poi.push({ id: s.id, kind: 'place', name: s.name, x: p[0], z: p[1], heading: Math.round(headingOf(s, 0) * 1000) / 1000, building: s.ids[0][0], edge });
  }
  return world;
}

// ---------- העיטורים (קנבס) — אותם ציורים בשלטים שבחוץ, בפרוכת ובלוחות שבפנים ----------
/** מגן דוד: מרכז, רדיוס, עובי קו */
export function star(g, x, y, r, w = r * 0.16) { g.lineWidth = w; g.lineJoin = 'miter'; for (const k of [0, 1]) { g.beginPath(); for (let i = 0; i < 3; i++) { const a = -Math.PI / 2 + k * Math.PI + (i * Math.PI * 2) / 3; g[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * r, y + Math.sin(a) * r); } g.closePath(); g.stroke(); } }
/** מנורת שבעת הקנים: מרכז הבסיס (x, y), גובה h */
export function menorah(g, x, y, h, flame = null) {
  const R = h * 0.46, top = y - h * 0.9, w = h * 0.055; g.lineWidth = w; g.lineCap = 'round'; const c = g.strokeStyle;
  for (const k of [1, 2 / 3, 1 / 3]) { g.beginPath(); g.arc(x, top + 0.001, R * k, 0, Math.PI); g.stroke(); }
  g.beginPath(); g.moveTo(x, top); g.lineTo(x, y - h * 0.08); g.stroke(); g.fillStyle = c; g.beginPath(); g.moveTo(x - h * 0.2, y); g.lineTo(x + h * 0.2, y); g.lineTo(x + h * 0.06, y - h * 0.14); g.lineTo(x - h * 0.06, y - h * 0.14); g.fill();
  for (let i = -3; i <= 3; i++) { const q = x + (R * i) / 3; g.fillStyle = c; g.fillRect(q - w * 0.9, top - w * 0.6, w * 1.8, w * 0.8); if (flame) { g.fillStyle = flame; g.beginPath(); g.ellipse(q, top - h * 0.055, w * 0.55, h * 0.05, 0, 0, 6.3); g.fill(); } }
}
