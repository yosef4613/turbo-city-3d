#!/usr/bin/env node
// החווה ברגל, במקש W אמיתי: נכנסים למתבן, לחנות, לבית האריזה ולשתי החממות ויוצאים; הגדר והקירות עוצרים; נכנסים מהשער. --no-build
import { start, ok } from './lib.mjs';
const S = await start({ query: 'quality=low&tod=11' }), { page, step } = S, E = (f, a) => page.evaluate(f, a);
const uv = () => E(() => { const p = __F.A('player').position(), c = Math.cos(0.0718), s = Math.sin(0.0718), x = p.x - 1880, z = p.z - 93.6; return [x * c - z * s, x * s + z * c].map((v) => Math.round(v * 10) / 10); });
// הולכים מ-(u,v) בכיוון h (0 — צפון, אל הדרך) n צעדים
const walk = async (u, v, h, n) => { await E(([a, b, c]) => { __F.go(a, b, c); __F.A('player').view(c - 0.0718, 0); }, [u, v, h]); await step(page, 5); await page.keyboard.down('KeyW'); await step(page, n); await page.keyboard.up('KeyW'); await step(page, 10); return uv(); };
const N = 0, EAST = Math.PI / 2, SOUTH = Math.PI, WEST = -Math.PI / 2;
const near = (a, b, r = 3.2) => Math.hypot(a[0] - b[0], a[1] - b[1]) < r;
let p = await walk(0, 9, SOUTH, 300); ok('נכנסים מהשער ברגל', p[1] > 18, p.join());
p = await walk(-12, 54, WEST, 300); ok('נכנסים למתבן', p[0] < -20 && p[0] > -33.4, p.join());
p = await walk(-25, 54, EAST, 420); ok('יוצאים מהמתבן', p[0] > -14, p.join());
p = await walk(-25, 72, N, 240); ok('הקיר הדרומי של המתבן עוצר', p[1] > 66.5, p.join());
p = await walk(22, 34, N, 260); ok('נכנסים לחנות', p[1] < 28 && p[1] > 20, p.join());
p = await walk(22, 25.5, SOUTH, 260); ok('יוצאים מהחנות', p[1] > 30, p.join());
p = await walk(12, 58, EAST, 260); ok('נכנסים לבית האריזה', p[0] > 18 && p[0] < 35, p.join());
p = await walk(45, 50, EAST, 420); ok('נכנסים לחממה המערבית', p[0] > 52, p.join());
p = await walk(88, 50, EAST, 500); ok('עוברים לחממה המזרחית', p[0] > 104, p.join());
p = await walk(70, 9, SOUTH, 240); ok('הגדר עוצרת', p[1] < 15.2, p.join());
p = await walk(100, 10, SOUTH, 300); ok('הגדר עוצרת גם כאן', p[1] < 15.2, p.join());
void near; ok('בלי שגיאות', !S.errors.length, S.errors.slice(0, 2).join('|'));
await S.end();
