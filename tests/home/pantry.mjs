#!/usr/bin/env node
// המזווה והמתכונים (shared/pantry.js) — בלי דפדפן: מה שנמכר בחנויות מגיע למטבח, כל מתכון אפשרי, אין ערבוב בשר וחלב, אכילה ואנרגיה, שמירה וטעינה.
import { createPantry, RECIPES, ING, fromShop, FARM } from '../../src/shared/pantry.js';
let bad = 0; const ok = (n, c, i = '') => { if (!c) bad++; console.log(`${c ? '✓' : '✗'} ${n}${i ? ' — ' + i : ''}`); };
let H = 10; const bag = { tomato: 2, apple: 1 };
const P = createPantry({ now: () => H, farm: { count: (k) => Object.keys(bag).filter((i) => FARM[i] === k).reduce((a, i) => a + bag[i], 0), use(k) { const i = Object.keys(bag).find((q) => FARM[q] === k && bag[q] > 0); if (i && !--bag[i]) delete bag[i]; } } });
ok('עשרה מתכונים, תשעה מהמשחק הקודם', RECIPES.length === 10);
ok('בלי בשר וחלב יחד', RECIPES.every((r) => !(r.need.chicken && (r.need.milk || r.need.cheese)) && (r.kind === 'meat') === !!(r.need.chicken || r.need.meal) && (r.kind === 'milk') === !!(r.need.milk || r.need.cheese)));
const shop = { 'לחם כפרי': 'bread', 'חלה טרייה': 'bread', 'לחם': 'bread', 'לחמניות — חבילה': 'bread', 'תבנית ביצים': 'egg', 'ביצים': 'egg', 'חלב': 'milk', 'חלב וקפה': 'milk', 'גבינה צהובה': 'cheese', 'חבילת פסטה': 'pasta', 'חזה עוף': 'chicken', 'שקית אורז': 'rice', 'סל פירות': 'fruit', 'ארגז ירקות': 'veg', 'פילה סלמון': 'fish', 'קרפיון שלם': 'fish', 'ארוחת טייק־אוויי': 'meal', 'ארוחת נהג ארוזה': 'meal' };
ok('מוצרי החנויות → מצרכים', Object.entries(shop).every(([n, k]) => (fromShop(n) || {}).ing === k), Object.entries(shop).filter(([n, k]) => (fromShop(n) || {}).ing !== k).map((q) => q[0]).join());
ok('מה שלא אוכל — לא נכנס', ['פיתיון לחם', 'ארגז לחם', 'מגש לחלות', 'סט סירים', 'סל קטיף', 'צידנית לדגים', 'קפה לדרך', 'פיתיון לחם/בצק', 'אוכל לברווזים', 'זרעים'].every((n) => !fromShop(n)));
ok('מוכן לאכול', ['רוגלך — מגש', 'בורקס', 'עוגת שמרים', 'ריבת תפוחים', 'סלט גדול'].every((n) => (fromShop(n) || {}).ready));
for (const r of RECIPES) { P.load({ ing: {} }); for (const k of Object.keys(r.need)) P.add(k, r.need[k]); ok('אפשר לבשל: ' + r.name, P.can(r.id) && P.take(r.id)); }
P.load({ ing: { pasta: 1 } }); ok('ירקות מהחווה נחשבים', P.can('pasta') && P.farmCount('veg') === 2); P.take('pasta'); ok('ונלקחים מהתיק', bag.tomato === 1);
bag.egg = 1; bag.goatmilk = 1; P.load({ ing: { bread: 1 } }); ok('ביצים וחלב מחיות החווה', P.can('breakfast') && P.take('breakfast') && !bag.egg && !bag.goatmilk);
P.load(null); ok('משחק חדש: יש ממה להתחיל', P.can('omelet') && P.can('salad') && P.can('breakfast') && P.count('chicken') === 0);
P.eat('chicken', 1); const f = P.fed(); ok('אכילה נותנת אנרגיה', f && f.k > 0.1 && f.left > 7, JSON.stringify(f)); ok('אחרי עוף אין גבינה, ויש סלט', P.whyNot('sandwich') && P.whyNot('גלידה') && !P.whyNot('salad'));
H += 7; ok('אחר כך אפשר', !P.whyNot('sandwich')); H += 6; ok('האנרגיה נגמרת', P.fed() === null);
P.store('fish', 1); P.bought('רוגלך — מגש'); const s = JSON.parse(JSON.stringify(P.save())); const Q = createPantry({ now: () => H }); Q.load(s); ok('שמירה וטעינה', (() => { const n = (o) => (o && typeof o === 'object' && !Array.isArray(o) ? Object.fromEntries(Object.keys(o).sort().map((k) => [k, n(o[k])])) : o); return JSON.stringify(n(Q.save())) === JSON.stringify(n(P.save())); })());
Q.load({ ing: { egg: -4, bread: 1e9, x: 3 }, ready: { 'סט סירים': 2 }, dishes: [{ id: 'nope' }], fed: { until: 'x' } }); ok('שמירה פגומה', Q.count('egg') === 0 && Q.count('bread') === 20 && !Object.keys(Q.ready()).length && !Q.dishes().length && !Q.fed());
ok('שמות בעברית', Object.values(ING).every((n) => /^[א-ת ]+$/.test(n)));
console.log(bad ? `${bad} נכשלו` : 'הכול עבר'); process.exit(bad ? 1 : 0);
