#!/usr/bin/env node
// [סבב 7, סוכן A] בדיקת התשתית: עולה, "פרק 1" בכוח, טנדר ליד המוסך, m06 זמינה, G, מהירות הצעדים בדפדפן הזה.
import { launch, toChapter2, waitFor } from './lib.mjs';
const G = await launch();
console.log('עלה ב-', G.loadS, 'שנ׳');
const vid = await toChapter2(G);
let s = await G.st();
console.log('רכב', vid, s.vtype, 'ב-', Math.round(s.p.x), Math.round(s.p.z), 'זמינות', JSON.stringify(s.avail), 'פרק', s.chapter);
const n = await waitFor(G, `() => window.__TC3D.api('missions').available().some((a) => a.id === 'm06')`, 60 * 90, 60);
console.log('m06 זמינה אחרי', n / 60, 'שנ׳');
s = await G.st();
console.log('objective', s.ui.objective, 'gps', JSON.stringify(s.ui.gps), 'call', s.ui.call);
await G.tap('KeyG', 5);
s = await G.st();
console.log('אחרי G:', JSON.stringify(s.a), 'gps', JSON.stringify(s.ui.gps), 'marks3d', s.marks3d);
const t0 = Date.now();
await G.step(240);
console.log('240 צעדים ב-', (Date.now() - t0) / 1000, 'שנ׳ אמת');
s = await G.st();
console.log(JSON.stringify(s.a), 'gps', JSON.stringify(s.ui.gps));
console.log(JSON.stringify((await G.events()).map((e) => [e.tick, e.type, e.p && (e.p.lineId || e.p.id || e.p.text || e.p.name || '')]).slice(-40)));
console.log('errors', G.errors.slice(0, 5));
await G.close();
