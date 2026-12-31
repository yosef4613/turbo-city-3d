#!/usr/bin/env node
// r3-car-types — כל דגם נבנה (בלי דפדפן): לכל דגם כביש, בשלוש רמות הפירוט (L0 מלא, L1 קרוב, L2 רחוק):
//   · נבנה בלי שגיאה ובלי NaN · משולשים בגבולות (L0 4–17 אלף — דו־גלגלי/טרקטורון 2–8 אלף, L1 ≤ 4,500, L2 ≤ 1,800)
//   · ב-L0: פנסים ראשיים (קבוצה 0), אחוריים (1), איתותים (3/4), ולוחיות קדמית ואחורית (8/9) — מה שנדלק בלילה (לדו־גלגלי — רק אחורית; לאופניים — בלי לוחית ואיתותים, כמו באמת)
//   · כל דגם שונה מהאחרים: "חתימה" (מידות + מספר הקודקודים בכל חלק) — אין שני דגמים זהים
//   · כל דגם מופיע בתמהיל התנועה של אזור אחד לפחות (data/traffic/config.json), חוץ מרכבי חירום ואוטובוס (מערכות משלהם)
// שימוש: node tests/vehicles/models.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { TYPES, mkInfo, resolveType } from '../../src/systems/vehicles/specs.js';
import { buildCar } from '../../src/systems/vehicles/mesh_car.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
let fail = 0, n = 0;
const ok = (name, cond, info = '') => { n++; if (!cond) fail++; console.log(`${cond ? '✓' : '✗'} ${name}${info ? ' — ' + info : ''}`); };
const tri = (g) => (g ? (g.index ? g.index.count : g.attributes.position.count) / 3 : 0);
const LIM = [[4000, 17000], [0, 4500], [0, 1800]];
const road = TYPES.filter((t) => mkInfo(t).kind !== 'boat' && t !== 'horse'); // הסוס אינו רכב: בלי פנסים, ולא בתנועה
const errs = [], over = [], lamps = [], nan = [], sig = new Map(), rows = [];
for (const t of road) {
  const info = mkInfo(t);
  const row = [t];
  for (const l of [0, 1, 2]) {
    let G;
    try { G = buildCar(info, l); } catch (e) { errs.push(`${t}/L${l}: ${e.message}`); continue; }
    let k = 0;
    for (const p of ['shell', 'glass', 'detail', 'lights']) {
      k += tri(G[p]);
      const a = G[p] && G[p].attributes.position.array;
      if (a) for (let i = 0; i < a.length; i++) if (!Number.isFinite(a[i])) { nan.push(`${t}/L${l}/${p}`); break; }
    }
    row.push(Math.round(k));
    const lim = info.form && info.form !== 'tractor' && l === 0 ? [2000, 8000] : LIM[l];
    if (k < lim[0] || k > lim[1]) over.push(`${t}/L${l}: ${Math.round(k)}`);
    if (l === 0) {
      const g = G.lights.attributes.aGrp, c = new Map();
      for (let i = 0; i < g.count; i++) { const q = Math.round(g.getX(i)) % 100; /* המאות — החלק שזז (דלת, מכסה תא המטען): פנס שיושב על הדלת האחורית */ c.set(q, (c.get(q) || 0) + 1); }
      const miss = [[0, 'ראשי'], [1, 'אחורי'], [3, 'איתות'], [8, 'לוחית קדמית'], [9, 'לוחית אחורית']].filter(([q]) => !c.get(q) && !(info.form && q === 8) && !(info.ds.bk === 'bicycle' && (q === 3 || q === 9))).map((x) => x[1]);
      if (info.cabOnly) void 0;
      if (miss.length) lamps.push(`${t}: ${miss.join(', ')}`);
      const s = [info.len, info.w, info.h, ...['shell', 'glass', 'detail', 'lights'].map((p) => G[p].attributes.position.count)].join(':');
      if (sig.has(s)) errs.push(`${t} זהה ל-${sig.get(s)}`); else sig.set(s, t);
    }
  }
  rows.push(row);
}
ok(`כל ${road.length} דגמי הכביש נבנים בשלוש רמות הפירוט`, !errs.length && road.length >= 51, errs.join('; '));
ok('בלי NaN בגאומטריה', !nan.length, nan.join(', '));
ok('משולשים בגבולות (L0 4–17 אלף / דו־גלגלי 2–8 אלף, L1 ≤ 4,500, L2 ≤ 1,800)', !over.length, over.join(', '));
ok('ב-L0: פנסים ראשיים, אחוריים, איתותים ולוחיות בכל דגם', !lamps.length, lamps.join('; '));
ok('כל דגם שונה מהאחרים (מידות + גאומטריה)', sig.size === road.length, `${sig.size} חתימות שונות`);
// החוזה עם הנגרר (systems/port): פין הגרירה, גב הקבינה ≥ 1.75 מ' לפניו, ושום דבר גבוה מהצלחת במרחק הזה ומאחוריו
for (const t of ['semi', 'semi_turbo']) {
  const h = mkInfo(t).hitch, G = buildCar(mkInfo(t), 0); let top = 0;
  for (const p of ['shell', 'glass', 'detail', 'lights']) { const a = G[p].attributes.position; for (let i = 0; i < a.count; i++) if (a.getZ(i) > h.z - 1.75) top = Math.max(top, a.getY(i)); }
  ok(`${t}: ‏hitch, ומאחורי הקבינה הכול מתחת לצלחת`, h && h.y === 1.2 && top <= h.y + 0.01, `z ${h.z}, הכי גבוה ${top.toFixed(3)}`);
}
const heavy = rows.filter((r) => /^(semi|tanker|carrier|conttruck)/.test(r[0]) && r[1] > 14200); // 14,000 + הדלתות הנפתחות (r8-cardoors)
ok('המשאיות הכבדות: ≤ 14.2 אלף משולשים ברמה 0', !heavy.length, heavy.map((r) => r[0] + ' ' + r[1]).join(', '));
const cfg = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/traffic/config.json'), 'utf8'));
const inMix = new Set();
for (const m of Object.values(cfg.mix)) for (const [t] of m) inMix.add(resolveType(t));
const OWN = new Set(['police', 'policesuv', 'firetruck', 'pumper', 'bus', 'tractor', 'conttruck', 'oldtaxi', 'semi', 'tanker', 'carrier', 'carrier_empty', 'watertank', 'pickup_old', ...(await import('../../src/systems/vehicles/specs.js')).FLEET]); // משטרה, כבאות ואוטובוסים — במערכות שלהם; משאית המכולות והמשאיות הכבדות — systems/port; watertank — מכלית המים של משימה 45, pickup_old — הטנדר של זאב; oldtaxi — מונית 1, יחידה בעיר (סיפור הצד barn)
const notInMix = road.filter((t) => !inMix.has(t) && !OWN.has(t));
ok('כל דגם בתמהיל התנועה של אזור אחד לפחות', !notInMix.length, notInMix.join(', ') || `${inMix.size} דגמים בתמהיל`);
const bad = Object.entries(cfg.mix).flatMap(([k, m]) => m.filter(([t]) => !resolveType(t)).map(([t]) => `${k}:${t}`));
ok('אין בתמהיל דגם שלא קיים', !bad.length, bad.join(', '));
console.log('\nדגם        L0      L1     L2');
for (const r of rows) console.log(r[0].padEnd(11) + r.slice(1).map((x) => String(x).padStart(7)).join(''));
console.log(fail ? `נכשלו ${fail} מתוך ${n}` : `עברו ${n} מתוך ${n}`);
process.exit(fail ? 1 : 0);
