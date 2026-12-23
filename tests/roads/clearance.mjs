#!/usr/bin/env node
// מרווח שיט מתחת לגשרים (סבב 5, "גשרים אמיתיים"): לכל גשר רטוב — הגובה של תחתית הקורה מעל המים לאורך הגשר
// (כמו שהיא מצוירת: bottomAt ב-bridges.js — קורה של 0.45 מ' בגדה שמתעבה עד D), המרווח בתעלת השיט (סביב הנקודה
// הרחוקה מהגדות: 24 מ', ובגשר קורות על הנהר 16 מ') ובשיא; והשוואה ל:
//  1. נתיבי האוניות והמעבורת (world.paths.ships / ferry): כל חצייה של נתיב עם קו של גשר (גשר + גישות + רציפים) —
//     הגובה של כלי השיט (מהמודל ב-traffic/transit.js) חייב להיות מתחת לתחתית הקורה בנקודת החצייה. בלי חציות — עובר.
//  2. הסירות של השחקן (vehicles/specs.js: סירת מנוע, יאכטה, סירת דייגים): הגובה מעל המים (התורן / האנטנה פחות השוקע)
//     מול המרווח בתעלה — טבלה; חובה: סירת המנוע ("הדולפין") וסירת הדייגים עוברות מתחת לגשר התלוי, לגשר האי ולגשר
//     הטבעת הצפוני (הגשרים עם מרווח שיט); גשר נמוך (תלוי בצמתים שבגדות) — מדווח.
// שימוש: node tests/roads/clearance.mjs   (קוד יציאה 1 אם יש כשל)
import { TB } from '../../src/shared/bigbridges.js';
import { buildNet, loadWorldSync } from './lib.mjs';
import { BRIDGE_REPORT } from '../../src/systems/city/bridges.js';
import { ROAD_LIFT } from '../../src/systems/city/roads.js';
import { isWater, inRiver, RIVER_LEVEL, SEA_LEVEL } from '../../src/shared/terrain.js';
import { mkInfo, BOATS } from '../../src/systems/vehicles/specs.js';

const world = loadWorldSync();
const B = buildNet(world);
let fails = 0;
const ok = (name, cond, info) => { console.log(`${cond ? '✓' : '✗'} ${name}${info ? ' — ' + info : ''}`); if (!cond) fails++; };

// עומק הקורה כמו בציור (bridges.js: bottomAt)
// golden (הגשר האדום): מתחת לסיפון יש מסבך עד 3.7 מ' (city/island/bridge.js) — תחתית המיתר התחתון ב-3.95
const D_OF = { beam: 1.2, suspension: 1.2, long: 2.2, approach: 1.6, golden: 3.95 };
const bottom = (y, wl, D) => y - Math.max(0.45, Math.min(D, y - wl - 0.35));

// ---- 1. פרופיל המרווח של כל גשר ----
const bridges = [];
for (const r of BRIDGE_REPORT) {
  const R = r.rec, D = D_OF[r.type] || 1.6;
  const pts = []; // [x, z, clearance] לאורך הקו של השרשרת, כל 1 מ'
  let chMin = Infinity, top = -Infinity;
  for (let i = 0; i <= R.N; i++) {
    if (!R.wet[i]) { pts.push(null); continue; }
    const u = i * R.h;
    let m = R.ch[0]; for (const c of R.ch) if (u >= c.off - 1e-6) m = c;
    const q = m.q, sl = m.dir > 0 ? u - m.off : q.L - (u - m.off);
    let k = 1; while (k < q.arcS.length - 1 && q.arcS[k] < sl) k++;
    const a = q.pts[k - 1], b = q.pts[k], t = (sl - q.arcS[k - 1]) / (q.arcS[k] - q.arcS[k - 1] || 1);
    const x = a[0] + (b[0] - a[0]) * t, z = a[1] + (b[1] - a[1]) * t;
    const wl = inRiver(x, z) ? RIVER_LEVEL : SEA_LEVEL;
    const y = R.Y[i] + ROAD_LIFT, c = bottom(y, wl, D) - wl;
    pts.push([x, z, c]);
    if (R.ic >= 0 && Math.abs(i - R.ic) <= Math.round(R.chHalf / R.h) && R.wet[i] === 2) chMin = Math.min(chMin, c);
    top = Math.max(top, c);
  }
  bridges.push({ edge: r.edge, type: r.type, chain: r.chain, pts, chMin, top, grade: r.grade });
}
console.log('הגשרים — מרווח מתחת לקורה מעל פני המים (מ\'):');
for (const b of bridges) console.log(`   e${b.edge} (${b.type}, שרשרת ${b.chain.map((id) => 'e' + id).join('+')}): בתעלה ≥ ${b.chMin.toFixed(1)}, בשיא ${b.top.toFixed(1)}, שיפוע מרבי ${b.grade}%`);

// ---- 2. נתיבי האוניות והמעבורת ----
// גובה כלי השיט מעל המים (המודלים ב-traffic/transit.js: מטען — הגשר והמנוף עד ~31 מ', תענוגות ~37 מ', מעבורת ~12.5 מ')
// palm (מתחת לגשר האדום): הגבוה מהשלושה — אוניית המפרץ, 13.85 מ' לפי המודל (ships_q.js) + נדנוד
const SHIP_H = { cargo: 31, cruise: 37, ferry: 12.5, palm: 14.5 };
const segX = (a, b, c, d) => {
  const r = [b[0] - a[0], b[1] - a[1]], s = [d[0] - c[0], d[1] - c[1]], den = r[0] * s[1] - r[1] * s[0];
  if (Math.abs(den) < 1e-9) return null;
  const t = ((c[0] - a[0]) * s[1] - (c[1] - a[1]) * s[0]) / den, u = ((c[0] - a[0]) * r[1] - (c[1] - a[1]) * r[0]) / den;
  return t >= 0 && t <= 1 && u >= 0 && u <= 1 ? [a[0] + r[0] * t, a[1] + r[1] * t] : null;
};
// כל קו של כביש מוגבה מעל מים: הגשרים (עם הגישות) ומבני הרציף
const decks = [];
for (const q of B.net.E) if (q.struct && q.draw) decks.push({ q, pts: q.pts });
let crossings = 0;
for (const P of [...(world.paths.ships || []), ...(world.paths.ferry || [])]) {
  const H = SHIP_H[P.kind] || 37;
  for (let i = 1; i < P.pts.length; i++) for (const d of decks) for (let k = 1; k < d.pts.length; k++) {
    const X = segX(P.pts[i - 1], P.pts[i], d.pts[k - 1], d.pts[k]);
    if (!X || !isWater(X[0], X[1])) continue;
    crossings++;
    // תחתית הקורה בנקודה: מהגשר שהקו שלו עובר כאן (או הסיפון של הרציף)
    let c = null;
    for (const b of bridges) for (const p of b.pts) if (p && Math.hypot(p[0] - X[0], p[1] - X[1]) < 2) c = c == null ? p[2] : Math.min(c, p[2]);
    // (r4-bridges) גשר המגדלים נפתח לאוניות: הגובה הפנוי הוא עד גשרוני הראש, והנתיב בפועל (systems/port/routes.js) עובר בפתח
    if (d.q.e.bridgeType === 'bascule') { ok(`${P.id} (${P.kind}, ${H} מ') — e${d.q.e.id} נפתח לפניה`, TB.walkY > H + 8, `עד גשרוני הראש ${TB.walkY} מ'`); continue; }
    ok(`${P.id} (${P.kind}, ${H} מ') עובר מתחת ל-e${d.q.e.id}`, c != null && c > H + 1, `מרווח ${c == null ? '—' : c.toFixed(1)} מ' ב-(${X[0].toFixed(0)}, ${X[1].toFixed(0)})`);
  }
}
ok('נתיבי האוניות והמעבורת לא חוצים גשר נמוך', crossings === 0 || fails === 0, crossings ? `${crossings} חציות` : 'אף נתיב לא עובר מתחת לגשר (הנמל, המרינה והאי — מחוץ לנהר ולמצר שמתחת לגשרים)');

// ---- 3. הסירות של השחקן ----
const air = {};
for (const id of BOATS) {
  const t = mkInfo(id);
  let zt = t.b.fb;
  for (const p of t.parts || []) {
    for (const k of ['z1', 'z']) if (typeof p[k] === 'number') zt = Math.max(zt, p[k]);
    if (p.k === 'gantry' || p.k === 'rail') zt = Math.max(zt, t.b.fb + (p.h || 0));
  }
  for (const v of Object.values(t.nav || {})) zt = Math.max(zt, v[2]);
  air[id] = zt - t.b.draft;
}
console.log('הסירות — גובה מעל המים: ' + BOATS.map((id) => `${mkInfo(id).name} ${air[id].toFixed(1)} מ'`).join(' · '));
const MAIN = { 86: 'הגשר התלוי', 299: 'גשר האי', 13: 'גשר הטבעת הצפוני' };
for (const b of bridges) {
  const fit = BOATS.filter((id) => air[id] + 0.2 <= b.chMin).map((id) => mkInfo(id).name);
  const line = `בתעלה ${b.chMin.toFixed(1)} מ' — עוברות: ${fit.join(', ') || 'אף סירה'}`;
  if (MAIN[b.edge]) ok(`${MAIN[b.edge]} (e${b.edge}): סירת המנוע וסירת הדייגים עוברות`, air.motorboat + 0.2 <= b.chMin && air.fishboat + 0.2 <= b.chMin, line);
  else console.log(`   ⚠ e${b.edge} (${b.type}) — גשר נמוך (הצמתים שבשתי הגדות): ${line}`);
}
console.log(fails ? `\nמרווח שיט: ${fails} כשלים` : '\nמרווח שיט: הכל עבר');
process.exitCode = fails ? 1 : 0;
