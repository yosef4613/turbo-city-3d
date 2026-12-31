#!/usr/bin/env node
// אריחי השטח ב-low אינם בסצנה (terrain_tiles.js: placeTiles), וחוזרים כשעולים באיכות: low → high → low, והקרקע מצוירת בכל שלב. --shot=<קידומת>
import { arg, ok, start } from '../safari/lib.mjs';
const T = await start({ query: 'realidle', viewport: { width: 480, height: 270 } }), { E, page } = T;
const st = () => E(() => { let g = null; __TC3D.api('render').scene().traverse((o) => { if (o.name === 'world-terrain') g = o; }); const L = g.children.filter((m) => /^terrain_-?\d+_-?\d+$/.test(m.name)); return { tiles: L.length, vis: L.filter((m) => m.visible).length, low: g.children.filter((m) => /^terrain_(low|far)$/.test(m.name)).map((m) => [m.name, m.visible]) }; });
const set = async (q) => { await E(async (q) => { __TC3D.settings.set('quality', q); for (let i = 0; i < 40; i++) { __S.draw(1); await new Promise((r) => setTimeout(r, 25)); } }, q); };
await E(() => { __S.out(); __S.A('player').teleport(1700, 420, 0); __S.st(30); });
const snap = async (n) => { if (arg('shot')) await page.screenshot({ path: `${arg('shot')}_${n}.png` }); };
await set('low'); let r = await st(); ok('low: האריחים מחוץ לסצנה, והרשת המאוחדת מצוירת', r.tiles === 0 && r.low.some((q) => q[0] === 'terrain_low' && q[1]), r); await snap('low1');
await set('high'); r = await st(); ok('high: האריחים חזרו, והקרובים מוצגים', r.tiles > 60 && r.vis > 0 && r.low.some((q) => q[0] === 'terrain_far' && q[1]), r); await snap('high');
await set('low'); r = await st(); ok('חזרה ל-low', r.tiles === 0 && r.low.some((q) => q[0] === 'terrain_low' && q[1]), r); await snap('low2');
await T.end();
