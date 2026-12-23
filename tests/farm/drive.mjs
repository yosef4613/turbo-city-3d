#!/usr/bin/env node
// החווה בטרקטור, במקשים אמיתיים: עולים ב-E, מורידים כלי ב-F, חורשים וזורעים ומשקים וקוצרים בנסיעה, והכלי מתחלף לבד. שימוש: --no-build
import path from 'node:path';
import fs from 'node:fs';
import os from 'node:os';
import { start, ok } from './lib.mjs';
const S = await start({ query: 'quality=low&tod=10' }), { page, step, key } = S, E = (f, a) => page.evaluate(f, a);
const prompt = () => E(() => { const e = document.querySelector('.actprompt'); return e && e.classList.contains('on') ? e.textContent : ''; });
const out = path.join(os.tmpdir(), 'tc3d_shots', 'farm'); fs.mkdirSync(out, { recursive: true });
const shot = async (n) => { await E(() => { for (let i = 0; i < 4; i++) __TC3D.render(); }); await page.screenshot({ path: path.join(out, n + '.png') }); };
await E(() => { __F.go(-4, 58); }); await step(page, 90);
const tr = await E(() => __F.A('farm').tractor()); ok('הטרקטור מחכה בחצר', !!tr, JSON.stringify(tr));
{ const c = await E((vid) => { let h = null; __F.A('vehicles').object3d(vid).traverse((o) => { if (h == null && o.material && o.material.color && o.material.color.getHexString() === '1c5a2b') h = 1; }); return h; }, tr.vid); ok('הטרקטור של החווה ירוק', c === 1); }
// הולכים אליו ועולים ב-E
await E((vid) => { const v = __F.A('vehicles').get(vid), h = v.heading; __F.A('player').teleport(v.x - Math.cos(h) * 1.9, v.z - Math.sin(h) * 1.9, h); }, tr.vid); await step(page, 30); await key(page, 'KeyE'); await step(page, 260);
ok('עולים ב-E', await E((vid) => __F.A('player').vehicle() === vid && __F.A('player').mode() === 'drive', tr.vid));
await step(page, 20); ok('הנחיה: להוריד את הכלי', /להוריד/.test(await prompt()), await prompt());
// נוסעים הלוך וחזור לאורך החלקה: הטרקטור מוצב בתחילת כל פס, והנסיעה עצמה ב-W
const said = new Set();
const lane = async (id, v, dir) => {
  await E(([pid, vv, d, vid]) => { const P = { 'D1-F4': [103, 147], 'C1-WHEAT': [-146, -102], 'A6-WHEAT': [-146, -102], 'D1-FIELD': [7, 47] }[pid], [x, z] = __F.W(d > 0 ? P[0] - 5 : P[1] + 5, vv); __F.A('vehicles').teleport(vid, { x, z, heading: (d > 0 ? Math.PI / 2 : -Math.PI / 2) - 0.0718 }); }, [id, v, dir, tr.vid]);
  await step(page, 10); await page.keyboard.down('KeyW');
  for (let k = 0; k < 24; k++) { await step(page, 30); if (k % 3 === 1) said.add(await prompt()); const u = await E((vid) => { const q = __F.A('vehicles').get(vid), a = 0.0718; return (q.x - 1880) * Math.cos(a) - (q.z - 93.6) * Math.sin(a); }, tr.vid); if (dir > 0 ? u > { 'D1-F4': 151, 'C1-WHEAT': -98, 'A6-WHEAT': -98, 'D1-FIELD': 51 }[id] : u < { 'D1-F4': 99, 'C1-WHEAT': -150, 'A6-WHEAT': -150, 'D1-FIELD': 3 }[id]) break; }
  await page.keyboard.up('KeyW'); await step(page, 5);
};
const field = async (id, vs) => { let d = 1; for (const v of vs) { await lane(id, v, d); d = -d; } };
const V = [97, 103, 109, 113.5], pl = (id) => E((k) => __F.pl(k), id);
// קציר החיטה המוכנה: יורד 40 ₪, ומקבלים 12
await lane('A6-WHEAT', 97, 1); ok('בלי להוריד כלי — כלום לא קורה', (await pl('A6-WHEAT')).phase === 'ready' && !(await pl('A6-WHEAT')).op);
await key(page, 'KeyF'); const m0 = await E(() => __F.A('economy').money());
await lane('A6-WHEAT', 97, 1); await shot('drive_harvest'); ok('קוצרים בנסיעה, ורואים כמה', (await pl('A6-WHEAT')).op && (await pl('A6-WHEAT')).op.done > 0.2, JSON.stringify((await pl('A6-WHEAT')).op) + ' ' + await prompt());
await field('A6-WHEAT', V.slice(1)); ok('הקציר נגמר: 12 שקי חיטה, 40 ₪ דלק', await E(() => __F.A('farm').info().bag.wheat) === 12 && await E(() => __F.A('economy').money()) === m0 - 40, JSON.stringify(await E(() => __F.A('farm').info().bag)));
// חרישה, זריעה והשקיה באותו שדה — הכלי מתחלף לבד
await field('A6-WHEAT', V); ok('חרשנו', (await pl('A6-WHEAT')).phase === 'plowed', JSON.stringify(await pl('A6-WHEAT')));
said.clear(); await field('A6-WHEAT', V.slice(0, 1)); ok('בלי זרעים — אומרים למה', [...said].some((t) => /אין זרעים/.test(t)), [...said].pop());
// קניית זרעים בחנות נבדקת ב-farm.mjs; כאן נותנים ישר
await E(() => __F.A('farm').debugSeeds('wheat', 1));
await field('A6-WHEAT', V); ok('זרענו חיטה (הגידול הקודם)', (await pl('A6-WHEAT')).phase === 'sown' && (await pl('A6-WHEAT')).crop === 'wheat', JSON.stringify(await pl('A6-WHEAT'))); await shot('drive_sown');
await field('A6-WHEAT', V); ok('השקינו', (await pl('A6-WHEAT')).phase === 'growing'); await shot('drive_water');
ok('F מרים את הכלי', (await key(page, 'KeyF'), await E(() => !__F.A('farm').tractor().down)));
await key(page, 'KeyE'); await step(page, 200); ok('יורדים ב-E', await E(() => __F.A('player').mode()) === 'foot');
ok('בלי שגיאות', !S.errors.length, S.errors.slice(0, 2).join('|')); ok('בלי גיבוי', await E(() => __TC3D.statuses().farm) === 'ok');
await S.end();
