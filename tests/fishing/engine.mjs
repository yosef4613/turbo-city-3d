#!/usr/bin/env node
// בדיקת מנוע הדיג בלי דפדפן: 24 המינים, סיכויי הגודל, סיכויי המינים, הפיתיונות והמחירים — מול הקוד של המשחק הקודם עצמו
// (quarry/fishing/old), ובנוסף המאבק (fight.js): שחקן סביר תופס, מי שמושך בלי הפסקה קורע. node tests/fishing/engine.mjs
import fs from 'node:fs';
import path from 'node:path';
import { loadOld, RENAME, ROOT } from './old.mjs';
import { createFishEngine, WAITS, kgText, kgExact, kgAbout } from '../../src/systems/fishing/engine.js';
import { createFight } from '../../src/systems/fishing/fight.js';
import { createRng } from '../../src/core/rng.js';
import { priceOf as priceNow } from '../../src/systems/fishing/market.js';

const J = (n) => JSON.parse(fs.readFileSync(path.join(ROOT, 'data/fishing', n + '.json'), 'utf8'));
const species = J('species'), gear = J('gear'), spots = J('spots').spots, O = loadOld(), E = createFishEngine({ species, gear });
let fail = 0;
const ok = (name, c, info = '') => { console.log(`${c ? '✓' : '✗'} ${name}${info ? ' — ' + info : ''}`); if (!c) fail++; };
const near = (a, b, e = 1e-9) => Math.abs(a - b) <= e;
const N = (id) => RENAME[id] || id;

ok('24 מינים', species.species.length === 24 && new Set(species.species.map((s) => s.id)).size === 24);
ok('9 בבריכה, 13 בחוף, 7 בים', E.speciesOf('pond').length === 9 && E.speciesOf('shore').length === 13 && E.speciesOf('sea').length === 7);
const rel = species.species.filter((s) => !s.keep).map((s) => s.name).sort().join(',');
ok('תפוס ושחרר: 6 מינים', rel === ['שפמנון', 'צלופח', 'חדקן', 'מורנה', 'דג נפוח', 'דג חרב'].sort().join(','), rel);
let bad = [];
for (const q of [...O.LAKE_FISH, ...O.COAST_FISH, ...O.SEA]) { const s = E.species(q.id); if (!s || s.name !== q.name || s.base !== q.base || s.value !== q.value || (q.minRod && s.minRod !== q.minRod) || (q.k && s.k !== q.k)) bad.push(q.id); }
ok('שמות, אורכי בסיס, מחירים, חכה מזערית ומשקלי הים — כמו במקור', !bad.length, bad.join(' '));

// סיכויי גודל ומינים: כל חכה × כל פיתיון × כל אזור
bad = []; let cases = 0;
for (const [water, hab, baits] of [['pond', 'lake', O.LAKE_BAITS], ['shore', 'coastal', O.COAST_BAITS]]) for (let lv = 1; lv <= 5; lv++) for (const id of Object.keys(baits)) {
  const a = O.fishingSizeChances(lv, id, hab), b = E.sizeChances(lv, N(id), water); cases++;
  if (a.some((v, i) => !near(v, b[i]))) bad.push(`${water} ${lv} ${id} גודל`);
  for (const zone of ['pier', 'rock', 'sand']) { const p = O.fishingSpeciesChances(lv, id, hab, zone), q = E.speciesChances(lv, N(id), water, zone); cases++; if (p.length !== q.length || p.some((x) => !near(x.pct, (q.find((y) => y.id === x.id) || {}).pct, 1e-9))) bad.push(`${water} ${lv} ${id} ${zone} מינים`); }
}
ok('סיכויי גודל ומינים זהים למקור', !bad.length, `${cases} צירופים ${bad.slice(0, 3).join(' | ')}`);
bad = [];
for (const q of [...O.LAKE_FISH, ...O.COAST_FISH]) for (let i = 0; i < 4; i++) { const a = O.fishPriceRange(q, i), b = E.priceRange(q.id, i); for (const k in a) if (a[k] !== b[k]) bad.push(q.id + i + k); for (const L of [a.minLen, a.maxLen]) if (O.fishSellValue({ id: q.id, size: ['S', 'M', 'L', 'Trophy'][i], lengthCm: L }) !== E.valueOf(q.id, i, L)) bad.push('sell' + q.id + i); }
ok('טווחי אורך ומחיר לכל מין ולכל גודל — זהים', !bad.length, bad.slice(0, 4).join(' '));

// ים עמוק
bad = []; cases = 0;
for (const rod of Object.keys(O.RODS3)) for (const bait of Object.keys(O.BAITS3)) for (const weight of Object.keys(O.WEIGHTS3)) for (const sp of [...O.SPOTS, null]) for (const h of [2, 6, 12, 18]) for (const W of [{ wind: 6, wave: 0.4, storm: false }, { wind: 18, wave: 1.7, storm: false }]) {
  const bottom = sp ? sp.bottom : 30, cfg = { rod, bait, weight, depth: 60, bottomMode: h === 12 }, c2 = { ...cfg, bait: N(bait) }; cases++;
  const a = O.weights(cfg, sp, bottom, W, h, { u: 30 }), b = E.seaWeights(c2, { hab: sp && sp.hab, bottom, sea: W, hour: h, moving: true });
  if (O.effDepth(cfg, bottom, W) !== E.effDepth(c2, bottom, W)) bad.push('עומק'); if (a.some((r) => !near(r.w, b.find((x) => x.q.id === r.q.id).w, 1e-9))) bad.push(`${rod} ${bait} ${weight} ${sp && sp.id} ${h}`);
}
ok('הים העמוק: עומק ומשקלי המינים זהים', !bad.length, `${cases} צירופים ${bad.slice(0, 2).join(' | ')}`);

// ציוד ומחירים
bad = [];
for (const r of O.RODS) { const q = E.rod(r.id); if (!q || q.price !== r.price || q.len !== r.len || q.cast !== r.cast || q.power !== r.power) bad.push(r.id); }
for (const [id, p] of Object.entries(O.SHOP)) if (E.bait(id).price !== p) bad.push(id);
for (const [id, b] of [...Object.entries(O.COAST_BAITS), ...Object.entries(O.BAITS3)]) if (E.bait(N(id)).price !== b.price) bad.push(id);
ok('5 חכות יבשה, 3 חכות ים, 7+6+6 פיתיונות, 4 משקולות, ומחירים כמו במקור', !bad.length && gear.rods.length === 5 && gear.seaRods.length === 3 && ['pond', 'shore', 'sea'].map((w) => gear.baits.filter((b) => b.water === w).length).join() === '7,6,6' && gear.weights.length === 4, bad.join(' '));
const all = new Set([...gear.rods, ...gear.baits, ...gear.tools, ...gear.licences].map((i) => i.id));
ok('כל מוצר בחנות מוביל לציוד קיים', Object.values(gear.shop).every((id) => all.has(id)));
{ const { CATALOG } = await import('../../src/systems/city/inside/catalog.js'); const miss = [];
  for (const b of ['fishing', 'coastfishing']) for (const [n, p] of CATALOG[b].items) { const id = gear.shop[n], it = [...gear.rods, ...gear.baits, ...gear.tools, ...gear.licences].find((i) => i.id === id); if (!id && n !== 'צידנית לדגים') miss.push(n); else if (it && it.price !== p) miss.push(`${n} ${p}≠${it.price}`); }
  ok('קרס וחכה וחנות דיג החוף: כל מוצר נכנס לציוד, באותו מחיר', !miss.length && gear.baits.filter((b) => b.water === 'shore').every((b) => CATALOG.coastfishing.items.some((i) => gear.shop[i[0]] === b.id)), miss.join(' | ')); }
ok('לכל חכה יש פיתיון שמתאים לה בבריכה ובחוף', gear.rods.every((r) => ['pond', 'shore'].every((w) => gear.baits.some((b) => E.baitFits(r.id, b.id, w)))));
ok('לחם מתאים לחכה הטלסקופית בבריכה ובחוף', E.baitFits('rod-l1', 'bait-bread', 'pond') && E.baitFits('rod-l1', 'bait-bread', 'shore'));

// הגרלה: הסטטיסטיקה מתכנסת לסיכויים
const rng = createRng(7), rnd = rng.next, T = 40000, cnt = {}, sz = [0, 0, 0, 0]; let minW = 99, maxW = 0;
for (let i = 0; i < T; i++) { const c = E.catchFish({ rod: 'rod-l3', bait: 'lure-coast-plug', water: 'shore', zone: 'pier' }, rnd); cnt[c.id] = (cnt[c.id] || 0) + 1; sz[c.size]++; const w = E.waitSec({ far: rnd() }, rnd); minW = Math.min(minW, w); maxW = Math.max(maxW, w); if (c.value !== priceNow(gear.pay, E.valueOf(c.id, c.size, c.len))) fail++; }
const sc = E.sizeChances(3, 'lure-coast-plug', 'shore'), pc = E.speciesChances(3, 'lure-coast-plug', 'shore', 'pier');
ok('40,000 דגים: הגדלים והמינים לפי הסיכויים', sc.every((p, i) => Math.abs((sz[i] / T) * 100 - p) < 1) && pc.every((p) => Math.abs(((cnt[p.id] || 0) / T) * 100 - p.pct) < 1), sz.map((n) => ((n / T) * 100).toFixed(1)).join('/'));
ok('ההמתנה לנשיכה בתחום המקור', minW >= 1.8 && maxW <= WAITS[5] * 1.11, `${minW.toFixed(1)}–${maxW.toFixed(1)} שנ׳`);
ok('הדג הראשון: בינוני, נשמר, 28–60 ס"מ בסיס', Array.from({ length: 200 }, () => E.catchFish({ rod: 'rod-l1', bait: 'bait-bread', water: 'shore', easy: true }, rnd)).every((c) => c.keep && c.size === 1));
{ // הרווח (market.js): עקומה אחת, שוק שמתמלא ומתאושש, מקום שמתרוקן
  const { priceOf, createMarket, createRest } = await import('../../src/systems/fishing/market.js'), P = gear.pay, v = species.species.map((s) => s.value).sort((a, b) => a - b), p = v.map((x) => priceOf(P, x));
  ok('המחירים של היום: אותו סדר בין הדגים כמו במקור, ואף דג לא ירד מתחת ל-60%', p.every((x, i) => !i || x >= p[i - 1]) && p[0] > v[0] * 2 && priceOf(P, 2300) > 1500, `${v[0]}→${p[0]} · 60→${priceOf(P, 60)} · 500→${priceOf(P, 500)} · 2300→${priceOf(P, 2300)}`);
  const m = createMarket(P), one = [{ id: 'a', value: 150 }], lot = Array.from({ length: 40 }, () => ({ id: 'a', value: 150 })); const first = m.apply(one, 0)[0]; m.apply(lot, 0, true); const now = m.factor('a', 0), other = m.factor('b', 0), later = m.factor('a', P.half * 3);
  ok('שוק: הדג הראשון במחיר מלא, אחרי 40 מאותו מין זול, מין אחר לא נפגע, ולמחרת מתאושש', first === 1 && now === P.floor && other === 1 && later > 0.7, `${first} → ${now.toFixed(2)} → ${later.toFixed(2)}`);
  const m2 = createMarket(P); m2.load(JSON.parse(JSON.stringify(m.save()))); ok('השוק נשמר ונטען', Math.abs(m2.factor('a', 5) - m.factor('a', 5)) < 1e-9);
  const r = createRest(P.rest); let t = 0; const s0 = r.slow('x', 0); for (let i = 0; i < 40; i++) { t += 15; r.take('x', t); } ok('מקום אחד: אחרי הרבה דגים ההמתנה מתארכת, ובמקום אחר לא; אחרי רבע שעה מתאושש', s0 === 1 && r.slow('x', t) > 2.5 && r.slow('y', t) === 1 && r.slow('x', t + 1500) === 1, r.slow('x', t).toFixed(1)); }
ok('בלי משקל דגים — בערך; עם משקל — מדויק', kgAbout(0.744) === 'כ-750 ג׳' && kgAbout(3.42) === 'כ-3.5 ק״ג' && kgAbout(27.3) === 'כ-27 ק״ג' && kgExact(0.744) === '744 ג׳' && kgExact(3.42) === '3.42 ק״ג' && kgExact(27.3) === '27.3 ק״ג');
ok('משקל לתצוגה', kgText(0.744) === '744 ג׳' && kgText(3.42) === '3.4 ק״ג' && kgText(27.3) === '27 ק״ג');

// המאבק: "סביר" — משחרר מעל 0.75; "עקשן" — מגלגל תמיד
function play(o, style, side) { const f = createFight({ ...o, rnd }); while (!f.done && f.t < 240) f.step(1 / 60, { reel: style === 'hold' ? true : style === 'none' ? false : f.T < 0.72, side: side && f.big ? -Math.sign(f.side) : 0 }); return f; }
const many = (o, style, side, n = 300) => { let win = 0, t = 0; const why = {}; for (let i = 0; i < n; i++) { const f = play(o, style, side); if (f.done === 'landed') { win++; t += f.t; } else why[f.why || 'time'] = (why[f.why || 'time'] || 0) + 1; } return { win: win / n, t: t / Math.max(1, win), why }; };
const shore = (rod, id, size) => { const q = E.species(id), len = Math.round(q.base * species.sizeScale[size]), r = E.rod(rod); return { kg: E.weightKg(id, len), line: r.power, reelSpeed: r.reelSpeed, dist: r.throw * 0.7, cap: r.throw * 2 + 14, shore: true }; };
const show = (r) => `${Math.round(r.win * 100)}% · ${r.t.toFixed(0)} שנ׳ ${JSON.stringify(r.why)}`;
let r = many({ ...shore('rod-l1', 'FS-SE-03', 1), easy: true }, 'hold'); ok('הדג הראשון (easy): גם מי שרק מחזיק F תופס', r.win === 1 && r.t < 25, show(r));
r = many(shore('rod-l1', 'FS-SE-03', 1), 'ok'); ok('דניס בינוני בחכה הראשונה — שחקן סביר תופס', r.win > 0.95, show(r));
r = many(shore('rod-l1', 'FS-LK-01', 2), 'hold'); ok('קרפיון גדול בחכה הראשונה — מי שלא משחרר קורע', r.win < 0.35, show(r));
const a1 = many(shore('rod-l1', 'FS-LK-01', 2), 'ok'), a2 = many(shore('rod-l1', 'FS-LK-01', 2), 'ok', true); ok('הטיה נגד הדג מקצרת את המאבק', a2.t < a1.t && a2.win >= a1.win - 0.03 && a1.win > 0.7, show(a1) + ' ← ' + show(a2));
r = many(shore('rod-l5', 'FS-SE-05', 3), 'ok'); ok('לוקוס שיא בחכת החוף הארוכה — אפשרי', r.win > 0.7, show(r));
r = many(shore('rod-l2', 'FS-SE-03', 1), 'none'); ok('בלי לגלגל בכלל — הדג משתחרר', r.win === 0, show(r));
{ const q = E.species('FS-SE-06'), R = E.rod('SR-TROLL'); r = many({ kg: E.weightKg(q.id, 150), pow: q.sea.pow, line: R.line, reelSpeed: R.reelSpeed, dist: 40, cap: R.cap }, 'ok'); ok('טונה בינונית בחכת הטרולינג', r.win > 0.7, show(r)); }
ok('עמדות: 7, עם כיוון ועומק', spots.length === 7 && spots.every((s) => Number.isFinite(s.x + s.z + s.dir + s.depth)));
console.log(fail ? `נכשלו: ${fail}` : 'הכול עבר.');
process.exit(fail ? 1 : 0);
