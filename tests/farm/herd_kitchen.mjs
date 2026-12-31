#!/usr/bin/env node
// מהלול ומהרפת אל המטבח: אוספים ביצים וחולבים ב-F, המזווה של הבית (home.pantry) רואה אותם, ומתכון לוקח אותם מהתיק. --no-build
import { start, ok } from './lib.mjs';
const S = await start({ query: 'quality=low&tod=11', viewport: { width: 640, height: 360 } }), { page, step, key } = S, E = (f, a) => page.evaluate(f, a), bag = () => E(() => __F.A('farm').info().bag);
await E(() => { __F.go(10, 163.2); __F.st(60); __F.P = __F.A('home').pantry(); __F.P.load({ ing: { bread: 2 } }); });
ok('בבית אין ביצים וחלב, ואי אפשר להכין ארוחת בוקר', await E(() => !!__F.P && !__F.P.can('breakfast') && __F.P.farmCount('egg') === 0));
await key(page, 'KeyF'); await step(page, 520); await E(() => { const H = __F.A('farm').herd(), a = H.sim.byId.get('cow0'); a.st = 0; a.t = 60; __F.go(a.u + Math.cos(a.h) * 1.3, a.v - Math.sin(a.h) * 1.3); }); await step(page, 20); await key(page, 'KeyF'); await step(page, 560);
const b = await bag(); ok('הביצים והחלב בתיק', b.egg >= 1 && b.milk >= 1, JSON.stringify(b));
ok('המטבח סופר אותם', await E(([e, m]) => __F.P.farmCount('egg') === e && __F.P.farmCount('milk') === m && __F.P.can('breakfast') && __F.P.can('omelet'), [b.egg, b.milk]));
await E(() => __F.P.take('breakfast')); const c = await bag(); ok('ארוחת בוקר לוקחת ביצה וכד חלב מהתיק', (c.egg || 0) === b.egg - 1 && (c.milk || 0) === b.milk - 1, JSON.stringify(c));
ok('בלי שגיאות', !S.errors.length, S.errors.slice(0, 3).join(' | ')); await S.end();
