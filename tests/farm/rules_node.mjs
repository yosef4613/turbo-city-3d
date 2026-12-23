#!/usr/bin/env node
// החווה — הכללים בלי דפדפן: הנתונים מול המשחק הקודם, המחזור המלא, צמיחה לפי הזמן, שמירה (גם באמצע עבודה), קלט פגום.
import fs from 'node:fs';
import { createRules, OPS } from '../../src/systems/farm/rules.js';
import { PLOTS, MARKETS, farmW, farmL, farmKeepOut, BOUNDS } from '../../src/shared/farm.js';
const cfg = JSON.parse(fs.readFileSync(new URL('../../data/farm/farm.json', import.meta.url), 'utf8'));
let bad = 0; const ok = (n, c, i = '') => { if (!c) bad++; console.log(`${c ? '✓' : '✗'} ${n}${i ? ' — ' + i : ''}`); };
const OLD = { wheat: [60, 240, 10, 26, 1], corn: [70, 270, 10, 30, 1], sunflower: [80, 300, 9, 38, 1], veg: [35, 150, 5, 32, 0], tomato: [50, 180, 6, 34, 0], cucumber: [40, 150, 6, 28, 0], strawberry: [90, 360, 8, 48, 0], pepper: [45, 180, 6, 36, 0], melon: [70, 270, 9, 34, 0], potato: [50, 240, 10, 24, 1], onion: [40, 210, 10, 22, 1] };
ok('11 גידולים במספרים של המשחק הקודם', cfg.crops.length === 11 && cfg.crops.every((c) => OLD[c.id] && [c.seed, c.grow, c.yield, c.price, +c.machine].join() === OLD[c.id].join()));
ok('20 חלקות, 4 בחממות, 3 נקודות מכירה', PLOTS.length === 20 && PLOTS.filter((p) => p.gh).length === 4 && MARKETS.length === 3);
ok('כל החלקות בתוך הגדר', PLOTS.every((p) => p.u0 > BOUNDS.u0 && p.u1 < BOUNDS.u1 && p.v0 > BOUNDS.v0 && p.v1 < BOUNDS.v1));
{ const [x, z] = farmW(37, 81), [u, v] = farmL(x, z); ok('מסגרת הלוך וחזור', Math.hypot(u - 37, v - 81) < 1e-6 && farmKeepOut().length === 3); }
const R = createRules(cfg);
ok('בהתחלה רואים את כל השלבים', [0, 1, 2, 3, 4].every((k) => [...R.plots.values()].some((s) => R.stage(s) === k)));
const s = R.get('D1-F4');
ok('שלף → חרישה', R.phase(s) === 'raw' && R.can(s, 'plow', 'hand') === true && R.can(s, 'sow', 'hand', 'onion') !== true);
const work = (q, kind, by, crop) => { R.begin(q, kind, by, crop); R.coverTo(q, 0.5); const half = R.done01(q); R.coverTo(q, 1); return [half, R.done01(q), R.finish(q)]; };
{ const r = work(s, 'plow', 'hand'); ok('החרישה מתקדמת על פני החלקה', Math.abs(r[0] - 0.5) < 0.01 && r[1] === 1 && R.phase(s) === 'plowed'); }
ok('בלי זרעים אי אפשר לזרוע', typeof R.can(s, 'sow', 'hand', 'onion') === 'string'); R.addSeeds('onion', 2); R.addSeeds('tomato');
ok('עגבניות לא בשדה פתוח', typeof R.can(s, 'sow', 'hand', 'tomato') === 'string');
work(s, 'sow', 'hand', 'onion'); ok('זרוע, זרעים ירדו', R.phase(s) === 'sown' && R.S.seeds.onion === 1);
R.tick(500); ok('בלי מים לא גדל', R.stage(s) === 1 && !R.isReady(s)); work(s, 'water', 'hand');
const seen = []; for (let t = 0; t <= 210; t += 5) { const k = R.stage(s); if (seen[seen.length - 1] !== k) seen.push(k); R.tick(5); }
ok('4 שלבי צמיחה ב-210 שניות', seen.join() === '1,2,3,4' && R.isReady(s), seen.join());
{ const r = work(s, 'harvest', 'tractor')[2]; ok('קציר בטרקטור: ‎10+2 שקים', r.units === 12 && R.S.bag.onion === 12 && R.phase(s) === 'raw' && OPS.raw === 'plow'); }
ok('מכירה', R.take('onion', false) === 1 && R.take('onion', true) === 11 && !R.S.bag.onion);
{ const p = R.get('D0-POTATO'); ok('ליד אורות הגישה רק נמוכים', R.cropsFor(p).map((c) => c.id).sort().join() === 'melon,onion,potato,wheat'); }
{ const g = R.get('D1-GH-W-S'); R.addSeeds('cucumber'); work(g, 'sow', 'hand', 'cucumber'); ok('בחממה יש טפטוף', R.phase(g) === 'growing'); ok('טרקטור לא נכנס לחממה', typeof R.can(R.get('D1-GH-E-S'), 'harvest', 'tractor') === 'string'); }
{ R.begin(s, 'plow', 'tractor'); R.coverTo(s, 0.3); const a = JSON.stringify(R.save()); const R2 = createRules(cfg); R2.load(JSON.parse(a)); ok('שמירה וטעינה באמצע חרישה', JSON.stringify(R2.save()) === a && Math.abs(R2.done01(R2.get('D1-F4')) - 0.3) < 0.01, a.length + ' תווים'); }
{ const R3 = createRules(cfg); for (const junk of [null, {}, { plots: {} }, { clock: 'x', plots: { 'A6-CORN': { f: 'growing', c: 'zzz' }, 'A6-VEG': 7, 'D1-F2': { f: 'growing', c: 'melon', p: null, r: 1e99 } }, seeds: { corn: -4, x: 9 }, bag: { apple: 'a' } }]) R3.load(junk); ok('שמירה פגומה לא מפילה', [...R3.plots.values()].every((q) => Number.isFinite(q.ready) && R3.stage(q) >= 0) && !Object.keys(R3.S.seeds).length); }
ok('תפוחים: 3 ארגזים, וגדלים מחדש אחרי 120 שנ׳', (() => { const a = R.pickApples(), b = R.pickApples(); R.tick(120); return a === 3 && b === 0 && R.applesRipe(); })());
{ const Q = createRules(cfg); Q.S.bag.wheat = 40; const one = Q.sellValue('wheat', 12), all = Q.sell('wheat', true); ok('ביקוש: חלקה אחת במחיר מלא, ערימה גדולה בפחות', one === 12 * 26 && all.n === 40 && all.sum < 40 * 26 && Q.priceOf('wheat') < 26, `${one} · ${all.sum} מתוך ${40 * 26}`); const a = JSON.stringify(Q.save()), Q2 = createRules(cfg); Q2.load(JSON.parse(a)); ok('הביקוש נשמר, וחוזר עם הזמן', Q2.priceOf('wheat') === Q.priceOf('wheat') && (Q2.tick(3600 * 3), Q2.priceOf('wheat') === 26)); }
for (const c of cfg.crops) { const pm = (c.yield * c.price - c.seed) / ((c.grow + c.yield * 0.6) / 60); if (pm < 40 || pm > 60) ok('איזון ' + c.id, false, pm.toFixed(0)); }
console.log(bad ? `נכשלו ${bad}` : 'הכול עבר'); process.exit(bad ? 1 : 0);
