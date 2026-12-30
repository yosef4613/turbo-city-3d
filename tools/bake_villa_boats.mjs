#!/usr/bin/env node
// r7-villas: איזו סירה קשורה בכל מזח של וילה ואיפה — לפי ערך הבית (shared/villa_value.js). כותב את src/shared/villa_boats.js.
// node tools/bake_villa_boats.mjs [--check|--search]
// ‏--check: רק בודק שהקובץ השמור מתאים (בלי לכתוב) · ‏--search: אילו מזחים לקצר כדי שמכולם ייצאו (palm.js DOCK_CUT)
// כללים: בית יקר יותר — סירה יקרה יותר (המאגרים לא חופפים במחיר) · כל סירה צירוף אחר של דגם וצבע · שכנים לא מאותו דגם ·
// הסירה כולה במים, לא נוגעת במזח או בסירה אחרת, ויש ממנה דרך פנויה לים הפתוח (מילוי הצפה ברוחב הסירה) · בארמון גם אופנוע ים.
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { palmPlan, palmDist, palmProfile } from '../src/shared/palm.js';
import { villaValues } from '../src/shared/villa_value.js';
import { lotFrame, frameXZ, dockLine, DOCK } from '../src/systems/city/island/decks.js';
import { mkInfo } from '../src/systems/vehicles/specs.js';
import { MODELS, BY_VTYPE } from '../src/systems/boats/catalog.js';

const OUT = fileURLToPath(new URL('../src/shared/villa_boats.js', import.meta.url));
// דרגה → דגמים, מהזול ליקר. כל דגם בדרגה יקר מכל דגם בדרגה שמתחתיה
export const POOL = {
  2: ['boat_r380', 'boat_j110', 'boat_j180', 'boat_f600', 'boat_m600'],
  3: ['boat_m650', 'boat_f740', 'boat_m800'],
  4: ['boat_s720', 'boat_f1100', 'boat_y46'],
  5: ['boat_y60'],
};
const SECOND = ['boat_j180', 'boat_j110']; // ליד היאכטה של הארמון
// צבעים נוספים על שלושת צבעי המפעל (catalog.js): [גוף, פס]
const EXTRA = [['#d8302a', '#f4f4f4'], ['#1d1f22', '#f2c230'], ['#16857a', '#f4f4f4'], ['#f2c230', '#2a2f35'], ['#7a2a2a', '#c9a77a'], ['#c9c9c4', '#1d6fa5'],
  ['#e0731d', '#f4f4f4'], ['#2a5a8a', '#f2c230'], ['#f6f6f2', '#16857a'], ['#f6f6f2', '#c43b2f'], ['#1f3f66', '#c9c9c4'], ['#2a3038', '#f2c230'], ['#f4f2ea', '#1f6a5a']];
const colorsOf = (type) => { const m = BY_VTYPE[type], out = m.liv.slice(); for (const c of EXTRA) if (!out.some((o) => o[0] === c[0])) out.push(c); return out; };

const plan = palmPlan(), values = villaValues();
const docks = plan.docks.map((d) => { const v = plan.lots[d.lot], F = lotFrame(v), D = dockLine(v, d); return { v, F, D, v1: D.v1, tier: values[v.id].tier, c: frameXZ(F, 0, D.v1) }; }).sort((a, b) => a.v.id - b.v.id);

// ---------- גאומטריה ----------
const rect = (F, u, v, hu, hv) => ({ c: frameXZ(F, u, v), F, hu, hv });
let piers = [];
const setPiers = () => {
  piers = [];
  for (const { v, F, D } of docks) {
    const end = D.v1 + (v.tip ? 3 : 0);
    piers.push(rect(F, 0, (D.v0 + end) / 2, DOCK.w, (end - D.v0) / 2));
    if (v.tip) piers.push(rect(F, 0, D.v1 + 1.5, 3, 1.5));
  }
  BASE.set(LAND);
  for (const p of piers) stamp(BASE, p);
};
const distR = (R, x, z) => { const dx = x - R.c[0], dz = z - R.c[1]; return Math.hypot(Math.max(0, Math.abs(dx * R.F.ux + dz * R.F.uz) - R.hu), Math.max(0, Math.abs(dx * R.F.dx + dz * R.F.dz) - R.hv)); };
const hit = (A, B, gap) => {
  const dx = B.c[0] - A.c[0], dz = B.c[1] - A.c[1];
  for (const [x, z] of [[A.F.ux, A.F.uz], [A.F.dx, A.F.dz], [B.F.ux, B.F.uz], [B.F.dx, B.F.dz]]) {
    const r = (R) => R.hu * Math.abs(R.F.ux * x + R.F.uz * z) + R.hv * Math.abs(R.F.dx * x + R.F.dz * z);
    if (Math.abs(dx * x + dz * z) > r(A) + r(B) + gap) return false;
  }
  return true;
};
const wet = (x, z) => palmDist(x, z) < -1 && palmProfile(palmDist(x, z)) < -0.9;

// ---------- מפת המים (מטר לתא) ----------
let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
for (const d of docks) { x0 = Math.min(x0, d.c[0]); x1 = Math.max(x1, d.c[0]); z0 = Math.min(z0, d.c[1]); z1 = Math.max(z1, d.c[1]); }
x0 = Math.floor(x0 - 70); z0 = Math.floor(z0 - 70);
const W = Math.ceil(x1 + 70 - x0), H = Math.ceil(z1 + 70 - z0), LAND = new Float32Array(W * H), BASE = new Float32Array(W * H);
for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) LAND[j * W + i] = Math.min(9, wet(x0 + i, z0 + j) ? -palmDist(x0 + i, z0 + j) : 0);
const stamp = (F, R) => {
  const r = Math.hypot(R.hu, R.hv) + 5;
  for (let j = Math.max(0, Math.floor(R.c[1] - r - z0)); j < Math.min(H, R.c[1] + r - z0); j++) for (let i = Math.max(0, Math.floor(R.c[0] - r - x0)); i < Math.min(W, R.c[0] + r - x0); i++) F[j * W + i] = Math.min(F[j * W + i], distR(R, x0 + i, z0 + j));
};
/** יש דרך מהסירה אל שפת המפה (ים פתוח) כשהאחרות קשורות? */
function exits(R, others, seen) {
  const F = BASE.slice();
  for (const o of others) if (o !== R && Math.hypot(o.c[0] - R.c[0], o.c[1] - R.c[1]) < 400) stamp(F, o);
  // סירה שפונה לאט (מפרשית, יאכטות — specs.turnK) צריכה מעבר רחב יותר, אחרת היא נתקעת בפנייה
  const need = Math.min(R.hu + (R.slow ? 1.3 : 0.75), 3.4), near = Math.min(need, Math.max(1.1, R.hu - 0.3));
  seen.fill(0);
  // סירה לא זזה הצידה: קודם יוצאים ישר, עם החרטום או עם הירכתיים, ורק משם פונים
  const q = [];
  for (const d of [1, -1]) {
    let k = -1, ok = true;
    for (let t = 1; ok && t <= R.hv + 3.5; t++) {
      const i = Math.round(R.c[0] + R.F.dx * t * d - x0), j = Math.round(R.c[1] + R.F.dz * t * d - z0);
      k = j * W + i; ok = F[k] >= near;
    }
    if (ok && !seen[k]) { seen[k] = 1; q.push(k); }
  }
  for (let h = 0; h < q.length; h++) {
    const k = q[h], i = k % W, j = (k / W) | 0;
    if (i <= 1 || j <= 1 || i >= W - 2 || j >= H - 2) return true;
    for (const n of [k - 1, k + 1, k - W, k + W]) {
      if (seen[n]) continue;
      const a = n % W, b = (n / W) | 0, close = distR(R, x0 + a, z0 + b) < R.hv * 2;
      if (F[n] >= (close ? near : need)) { seen[n] = 1; q.push(n); }
    }
  }
  return false;
}

// ---------- השיבוץ ----------
let placed, used, usedColor;
const seen = new Uint8Array(W * H);
// מגרשים שבבדיקה (tests/sea/moored.mjs) הסירה נתקעה בהם למרות הדרך הפנויה — צד, דחיפה או דגם אחר שיוצאים ממנו
const OVER = { 44: { side: 1 }, 53: { side: -1 }, 97: { side: 1 }, /* r8-play: 53 יצאה מכיס צר ב-71 שנ', עכשיו 24 */ 62: { type: 'boat_s720' }, 119: { side: 1 }, 79: { side: 1, type: 'boat_m650' }, 108: { side: -1 }, 135: { type: 'boat_s720', side: 1 } };
function spot(d, type, sides, others) {
  const o1 = OVER[d.v.id] || {};
  if (o1.type && type !== o1.type && !d.v.tip) return null;
  const b = mkInfo(type).b, { v, F, D } = d;
  for (const push of [0, 1.5, 3, 5, 8, -2, -4]) for (const s of o1.side && !d.v.tip ? [o1.side] : sides) {
    const off = (v.tip ? 3 : DOCK.w) + b.B / 2 + 0.45;
    const vc = Math.max(D.v1 - b.L / 2 + (v.tip ? 2.5 : 1), 13.3 + b.L / 2 + (v.tip ? 5 : 0)) + push;
    const R = rect(F, s * off, vc, b.B / 2, b.L / 2);
    R.slow = (mkInfo(type).turnK ?? 1) < 0.5;
    if (vc - b.L / 2 > D.v1 - 2.5) continue; // לפחות 2.5 מ' מהסירה לצד המזח — אחרת אין מאיפה לעלות
    let ok = true;
    for (let t = -0.5; t <= 0.5 && ok; t += 0.25) for (const k of [-1, 1]) if (!wet(...frameXZ(F, s * off + k * b.B / 2, vc + t * b.L))) ok = false;
    if (!ok || piers.some((p) => hit(R, p, 0.3)) || others.some((o) => hit(R, o, 0.6))) continue;
    if (!exits(R, others, seen)) continue;
    // ולא סוגרת על אחת שכבר קשורה
    if (others.some((o) => Math.hypot(o.c[0] - R.c[0], o.c[1] - R.c[1]) < 45 && !exits(o, [...others, R], seen))) continue;
    return { R, u: s * off, v: vc, side: s };
  }
  return null;
}
const nearModels = (d) => new Set(placed.filter((p) => Math.hypot(p.d.c[0] - d.c[0], p.d.c[1] - d.c[1]) < 45).map((p) => p.type));
function put(d, id, models, sides) {
  const near = nearModels(d), order = models.slice().sort((a, b) => near.has(a) - near.has(b) || (used.get(a) || 0) - (used.get(b) || 0) || models.indexOf(a) - models.indexOf(b));
  for (const type of order) {
    const q = spot(d, type, sides, placed.map((p) => p.R));
    if (!q) continue;
    const n = used.get(type) || 0, list = colorsOf(type);
    let color = null;
    for (let k = 0; k < list.length && !color; k++) { const c = list[(n + k) % list.length]; if (!usedColor.has(type + c[0] + c[1])) color = c; }
    if (!color) continue;
    usedColor.add(type + color[0] + color[1]); used.set(type, n + 1);
    const m = BY_VTYPE[type], jet = m.type === 'jet';
    // design: 0 — כמו מהמפעל · 1 — פסי מרוץ · 2 — גג / גגון בצבע הפס ודגלון. engine: מנוע גדול. elec 2 — קשת מכ"ם
    const design = [0, 2, 1][n % 3], engine = jet ? 0 : (n >> 1) % 3, elec = !jet && n % 4 === 3 ? 2 : 0;
    placed.push({ id, d, lot: d.v.id, tier: d.tier, type, color: color[0], stripe: color[1], design, engine, elec, ...q });
    return q;
  }
  return null;
}
// מהיקר לזול: הסירות הגדולות צריכות הכי הרבה מקום. first — מזחים שמשבצים ראשונים (אחרת השכנים תופסים להם את המעבר)
function fill(first = [], narrow = false) {
  setPiers(); placed = []; used = new Map(); usedColor = new Set();
  const missed = [];
for (const d of docks.slice().sort((a, b) => first.includes(b.v.id) - first.includes(a.v.id) || b.tier - a.tier || a.v.id - b.v.id)) {
  const pref = ((d.v.id * 2654435761) >>> 7) & 1 ? 1 : -1;
  if (!put(d, 'villa' + d.v.id, POOL[d.tier], [pref, -pref])) missed.push(d);
}
// כיס צר שהמאגר של הדרגה לא עובר בו: הסירה היקרה ביותר שכן עוברת
if (narrow) for (const d of missed.slice()) for (const type of ['boat_m650', 'boat_m600', 'boat_f600', 'boat_j180', 'boat_j110', 'boat_r380']) if (put(d, 'villa' + d.v.id, [type], [1, -1])) { missed.splice(missed.indexOf(d), 1); break; }
for (const d of docks) if (d.v.tip) { const first = placed.find((p) => p.id === 'villa' + d.v.id); if (first) put(d, 'villa' + d.v.id + 'b', SECOND, [-first.side]); }
  return missed;
}
// קודם רק מהמאגרים (מי שלא נמצא לו מקום עולה לראש התור), ובסדר הטוב ביותר — גם החלופה הצרה
// הסדר משנה (מי שמשובץ קודם תופס את המעבר) — מנסים כמה נקודות פתיחה ולוקחים את הטובה
let order, missed, best = null;
for (const first of [Object.keys(OVER).map(Number), [], [...Object.keys(OVER).map(Number)].reverse()]) {
  order = first; missed = fill(order);
  for (let k = 0; k < 8; k++) {
    if (!best || missed.length < best.n) best = { order, n: missed.length };
    if (!missed.length) break;
    order = [...new Set([...missed.map((d) => d.v.id), ...order])]; missed = fill(order);
  }
  if (!best.n) break;
}
missed = fill(best.order, !process.argv.includes('--strict'));
if (process.argv.includes('--search')) {
  // אילו מזחים לקצר (palm.js DOCK_CUT) כדי שמכל מזח ייצאו: בחמדנות — כל פעם הקיצור הקטן ביותר שמוריד את מספר החסרים
  const cuts = {};
  const apply = () => { for (const d of docks) { d.D.v1 = d.v1 - (cuts[d.v.id] || 0); d.c = frameXZ(d.F, 0, d.D.v1); } };
  const run = () => { apply(); let o = [], m = fill(o); for (let k = 0; k < 5 && m.length; k++) { const more = m.map((d) => d.v.id).filter((id) => !o.includes(id)); if (!more.length) break; o = o.concat(more); m = fill(o); } return { m, o }; };
  let best = run();
  while (best.m.length) {
    let pick = null;
    const cand = new Set();
    for (const d of best.m) for (const o of docks) if (!o.v.tip && Math.hypot(o.c[0] - d.c[0], o.c[1] - d.c[1]) < 26) cand.add(o);
    for (const step of [2, 4, 6]) {
      for (const o of cand) {
        const was = cuts[o.v.id] || 0;
        if (o.v1 - was - step - o.D.v0 < 7.5) continue;
        cuts[o.v.id] = was + step; const r = run(); cuts[o.v.id] = was; if (!was) delete cuts[o.v.id];
        const gain = best.m.length - r.m.length;
        if (gain > 0 && (!pick || gain / step > pick.gain / pick.step)) pick = { id: o.v.id, step, gain, r };
      }
      if (pick) break;
    }
    if (!pick) { // שניים ביחד
      const L = [...cand];
      for (let a = 0; a < L.length && !pick; a++) for (let b = a + 1; b < L.length && !pick; b++) {
        const p = [L[a], L[b]], was = p.map((o) => cuts[o.v.id] || 0);
        if (p.some((o, i) => o.v1 - was[i] - 6 - o.D.v0 < 7.5)) continue;
        p.forEach((o, i) => { cuts[o.v.id] = was[i] + 6; }); const r = run(); p.forEach((o, i) => { cuts[o.v.id] = was[i]; if (!was[i]) delete cuts[o.v.id]; });
        if (r.m.length < best.m.length) pick = { pair: p.map((o) => o.v.id), step: 6, r };
      }
    }
    if (!pick) break;
    for (const id of pick.pair || [pick.id]) cuts[id] = (cuts[id] || 0) + pick.step;
    best = pick.r; apply();
    console.log('קיצור', JSON.stringify(pick.pair || pick.id), pick.step, '→ חסרים', best.m.length, best.m.map((d) => d.v.id).join(','));
  }
  console.log('DOCK_CUT', JSON.stringify(cuts));
  process.exit(0);
}
// בדיקה אחרונה: אף סירה לא סוגרת על אחרת
for (const p of placed) if (!exits(p.R, placed.map((q) => q.R), seen)) { console.error('✗ ' + p.id + ' ' + p.type + ' סגורה בכיס'); process.exitCode = 1; }

placed.sort((a, b) => a.lot - b.lot || a.id.localeCompare(b.id));
const rows = placed.map((p) => `  ['${p.id}', ${p.lot}, '${p.type}', '${p.color}', '${p.stripe}', ${p.design}, ${p.engine}, ${p.elec}, ${+p.u.toFixed(2)}, ${+p.v.toFixed(2)}],`);
const text = `// r7-villas: הסירה של כל מזח בווילות — נוצר ב-tools/bake_villa_boats.mjs (לא לערוך ביד). הדגם לפי ערך הבית.
// [מזהה המקום, מגרש, סוג הרכב, צבע גוף, צבע פס, עיצוב, מנוע, אלקטרוניקה, u, v] — u, v במסגרת המגרש (city/island/decks.js)
export const VILLA_BOATS = [
${rows.join('\n')}
];
`;
const combos = new Set(placed.map((p) => p.type + p.color + p.stripe)), byTier = {};
for (const p of placed) { const t = (byTier[p.tier] || (byTier[p.tier] = {})); t[p.type] = (t[p.type] || 0) + 1; }
console.log(`מזחים ${docks.length} · עם סירה ${new Set(placed.map((p) => p.lot)).size} · סירות ${placed.length} · צירופי דגם וצבע ${combos.size} · בלי מקום: ${missed.map((d) => d.v.id + ' (דרגה ' + d.tier + ')').join(', ') || 'אין'}`);
for (const [t, m] of Object.entries(byTier)) console.log('  דרגה ' + t + ':', Object.entries(m).map(([k, n]) => `${BY_VTYPE[k].name} ${n}`).join(' · '), '· מחירים', Math.min(...Object.keys(m).map((k) => BY_VTYPE[k].price)), '–', Math.max(...Object.keys(m).map((k) => BY_VTYPE[k].price)));
void MODELS;
if (process.argv.includes('--check')) { if (fs.readFileSync(OUT, 'utf8') !== text) { console.error('✗ src/shared/villa_boats.js לא מתאים — להריץ את הכלי'); process.exitCode = 1; } } else fs.writeFileSync(OUT, text);
