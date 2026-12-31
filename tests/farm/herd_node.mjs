#!/usr/bin/env node
// חיות החווה בלי דפדפן: נשארות במכלאות, לא בתוך אבוס או סככה, זזות הצידה מרכב ומיוסף, ובלילה כולן בפנים ובבוקר יוצאות
import { createHerdSim, KINDS, KIND_IDS, MODE } from '../../src/systems/farm/herd_sim.js';
import { ANIMALS, createHerdRules, GIVES, EMPTY_SEC } from '../../src/systems/farm/herd_rules.js';
const START = Object.fromEntries(Object.entries(ANIMALS).map(([k, a]) => [k, a.start]));
import { heightAt } from '../../src/shared/terrain.js';
import { PENS } from '../../src/shared/farm.js';
let bad = 0; const ok = (n, c, i = '') => { if (!c) bad++; console.log(`${c ? '✓' : '✗'} ${n}${i ? ' — ' + i : ''}`); };
const S = createHerdSim({ ground: heightAt }); for (const k of KIND_IDS) { const g = (S.buildKind(k), S.group.children[S.group.children.length - 1].geometry); ok(`${k}: הדגם תקין`, g.attributes.position.array.every(Number.isFinite) && g.userData.tris < 3000, g.userData.tris + ' משולשים'); }
for (const full of [false, true]) {
  S.clear(); for (const k of KIND_IDS) for (let i = 0; i < (full ? KINDS[k].max : START[k]); i++) S.add(k, { id: k + i, look: i });
  S.wake(false, false); S.wake(true, false); let out = 0, inside = 0, nan = 0, seen = new Set(), wet = 0; const from = S.list.map((a) => [a.u, a.v]), moved = S.list.map(() => 0);
  for (let t = 0; t < 240; t += 1 / 20) { S.step(1 / 20, { u: 0, v: 100, foot: true, speed: 0, h: 0, hl: 2 }); S.list.forEach((a, i) => { const P = S.AREA[a.K.pen], b = P.box; if (![a.u, a.v, a.y, a.h, a.eat, a.hx, a.hy, a.m].every(Number.isFinite)) nan++; if (a.u < b[0] || a.u > b[2] || a.v < b[1] || a.v > b[3]) out++; for (const q of P.block) if (!a.hide && a.u > q[0] + 0.05 && a.u < q[2] - 0.05 && a.v > q[1] + 0.05 && a.v < q[3] - 0.05) inside++; seen.add(a.st); if (a.k === 'duck' && a.wet) wet++; moved[i] = Math.max(moved[i], Math.hypot(a.u - from[i][0], a.v - from[i][1])); }); }
  const N = full ? 'חווה מלאה' : 'התחלה';
  ok(`${N}: ארבע דקות ביום — כולן בתוך הגדר, אף אחת לא בתוך אבוס או קיר`, !out && !inside && !nan, `${S.list.length} חיות · מחוץ ${out} · בתוך ${inside} · nan ${nan}`);
  ok(`${N}: הולכות, אוכלות באבוס, נחות; והברווזים גם במים`, [MODE.STAND, MODE.WALK, MODE.REST, MODE.RACK].every((q) => seen.has(q)) && wet > 100 && moved.filter((q) => q > 0.8).length > moved.length * 0.8, `זזו ${moved.filter((q) => q > 0.8).length}/${moved.length}`);
  S.wake(true, true); for (let t = 0; t < 300; t += 1 / 20) S.step(1 / 20, null);
  const lost = S.list.filter((a) => (a.K.pen === 'hens' ? !a.hide : a.k === 'duck' ? Math.hypot(a.u - a.nu, a.v - a.nv) > 1 : !S.inShed(a)));
  ok(`${N}: לילה — כולן נכנסו למכלאות`, !lost.length, lost.map((a) => a.id + ' ' + a.u.toFixed(1) + ',' + a.v.toFixed(1) + ' st' + a.st).join(' | '));
  S.wake(true, false); for (let t = 0; t < 120; t += 1 / 20) S.step(1 / 20, null);
  const still = S.list.filter((a) => a.hide || (a.k !== 'duck' && S.inShed(a))); ok(`${N}: בוקר — כולן יצאו`, !still.length, still.map((a) => a.id).join());
}
// רכב: טרקטור עובר ישר דרך הפרות
{ const a = S.list.find((q) => q.k === 'cow'); let min = 9; const P = { u: a.u - 25, v: a.v, foot: false, speed: 6, h: Math.PI / 2, hl: 2.2 }; for (let t = 0; t < 8; t += 1 / 30) { P.u += 6 / 30; S.step(1 / 30, P); for (const b of S.list) if (b.K.pen === 'cows') { const al = Math.abs(b.u - P.u), la = Math.abs(b.v - P.v); if (al < 2.2) min = Math.min(min, la); } } ok('פרה זזה הצידה מרכב', min > 1.3, `${min.toFixed(2)} מ' מהמרכז`); }
// יוסף מתקרב: מרימים ראש ומסתכלים
{ const a = S.list.find((q) => q.k === 'horse'); S.place(a); a.st = MODE.STAND; a.t = 99; const P = { u: a.u + 4, v: a.v, foot: true, speed: 0, h: 0, hl: 2 }; for (let t = 0; t < 2.5; t += 1 / 30) S.step(1 / 30, P); ok('סוס מרים ראש כשיוסף מתקרב', a.eat < 0.35 && a.hx < -0.05, `${a.eat.toFixed(2)} ${a.hx.toFixed(2)}`); const d0 = 0.5; P.u = a.u + d0; for (let t = 0; t < 1.5; t += 1 / 30) S.step(1 / 30, P); ok('ונדחק הצידה כשנצמדים אליו', Math.hypot(a.u - P.u, a.v - P.v) > 0.95, Math.hypot(a.u - P.u, a.v - P.v).toFixed(2)); }
// הכללים: כמה נותנת חיה מטופלת, ומי שלא באו אליה
{ const R = createHerdRules(), c = R.of('cow')[1]; R.take(c); c.t = 0; c.care = 0; for (const p of Object.keys(R.S.pens)) R.S.pens[p] = { food: 0, water: 0 }; R.tick(1e6); const poor = R.units(c); ok('בלי טיפול: מוכנה, נותנת אחד, ואף חיה לא נעלמה', R.ready(c) && poor === 1 && R.S.list.length === Object.values(START).reduce((a, b) => a + b, 0), `${poor} · ${R.S.list.length}`);
  R.take(c); R.fill('cows', 'food'); R.fill('cows', 'water'); R.tick(GIVES.cow.sec); ok('אכלה ושתה: נותנת פי שלושה', R.ready(c) && R.units(c) === 3, String(R.units(c)));
  R.fill('cows', 'food'); R.tick(EMPTY_SEC * 0.5); ok('האבוס מתרוקן עם הזמן', Math.abs(R.S.pens.cows.food - 0.5) < 0.01);
  const s = R.save(), Q = createHerdRules(); Q.load(JSON.parse(JSON.stringify(s))); ok('שמירה וטעינה', JSON.stringify(Q.save()) === JSON.stringify(s)); for (const junk of [null, {}, { list: 'x' }, { list: [['pig', 0, 1], ['cow', -4], ['cow', 99, 5], 7, ['hen', 0, 'x']] }]) { Q.load(junk); if (!(Q.of('cow').length >= 3 && Q.of('hen').length >= 6 && Q.S.list.every((a) => Number.isFinite(a.t)))) ok('שמירה פגומה', false, JSON.stringify(junk)); } ok('שמירה ישנה או פגומה: כל החיות של ההתחלה קיימות', true);
  let n = 0; while (Q.add('sheep')) n++; ok('קונים עד המקסימום', Q.of('sheep').length === ANIMALS.sheep.max && n === ANIMALS.sheep.max - ANIMALS.sheep.start && new Set(Q.S.list.map((a) => a.id)).size === Q.S.list.length);
  { const Z = createHerdRules(), h = Z.of('horse').length; let d = 0; while (Z.add('draft')) d++; const a = Z.of('draft')[0]; a.look = 2; a.nm = 'ענק'; const W = createHerdRules(); W.load(JSON.parse(JSON.stringify(Z.save()))); const b = W.of('draft')[0]; ok('סוס עבודה: עד שניים, ארבעה תאים לכל הסוסים, צבע ושם נשמרים', d === 2 && h === 2 && !Z.add('horse') && W.of('draft').length === 2 && b.look === 2 && b.nm === 'ענק', `${h}+${d}`); }
  ok('כל מה שמחכה לטיפול', R.todo().every((q) => q.pen && q.what && q.n > 0) && R.todo().some((q) => q.what === 'eggs')); }
ok('בלי חזיר', !KIND_IDS.some((k) => /pig|hog/.test(k)) && Object.keys(PENS).length === 5);
process.exit(bad ? 1 : 0);
