#!/usr/bin/env node
// הכלי שמאחורי הטרקטור נתקע בדברים (גדר, קיר, רכב), לא נתקע בשער ובמתבן, ומחליף צורה מרחוק. מקשים אמיתיים. --no-build
import { start, ok } from './lib.mjs';
import { createImplementFar, createImplement, IMPL } from '../../src/systems/farm/implements.js';
for (const k of Object.keys(IMPL)) { const n = createImplementFar(k).attributes.position.count / 3, f = createImplement(k).body.attributes.position.count / 3; ok(`רחוק: ${k} עד 120 משולשים`, n <= 120, `${f} → ${n}`); }
const S = await start({ query: 'quality=low&tod=10' }), { page, step, key } = S, E = (f, a) => page.evaluate(f, a);
await E(() => { __F.go(-4, 58); __F.st(90); const t = __F.A('farm').tractor(); window.__T = t.vid; __F.A('player').enter(t.vid); __F.st(300);
  window.__put = (u, v, h) => { const [x, z] = __F.W(u, v); __F.A('vehicles').teleport(__T, { x, z, heading: h - 0.0718 }); __F.st(20); };
  window.__uv = () => { const p = __F.A('vehicles').get(__T), c = Math.cos(0.0718), s = Math.sin(0.0718), x = p.x - 1880, z = p.z - 93.6; return [x * c - z * s, x * s + z * c]; }; });
ok('יושבים בטרקטור', await E(() => __F.A('player').vehicle() === __T));
const E90 = Math.PI / 2;
const drive = async (code, n) => { await page.keyboard.down(code); await step(page, n); await page.keyboard.up(code); await step(page, 5); return E(() => __uv()); };
// 1) רוורס אל הגדר המזרחית (u=158): הכלי (כ-4 מ' מאחור) עוצר לפני שהטרקטור מגיע
await E((h) => __put(147, 89.5, h), -E90); let q = await drive('KeyS', 240); ok('רוורס אל הגדר: הכלי עוצר, והטרקטור נשאר רחוק', q[0] > 149 && q[0] < 155.4, q.map((v) => v.toFixed(1)).join());
// 2) הכנף של הכלי בעמוד השער: עוברים באמצע בלי להיתקע
await E(() => __put(0, 26, 0)); q = await drive('KeyW', 200); ok('עוברים בשער עם הכלי', q[1] < 9, q.map((v) => v.toFixed(1)).join());
// 3) לתוך המתבן ובחזרה
await E((h) => __put(-6, 54, h), -E90); q = await drive('KeyW', 300); ok('נכנסים למתבן עם הכלי, עד שכל הכלי בפנים', q[0] < -21, q.map((v) => v.toFixed(1)).join());
q = await drive('KeyS', 330); ok('ויוצאים ברוורס', q[0] > -13, q.map((v) => v.toFixed(1)).join());
// 4) רוורס אל רכב חונה: הוא נדחף ולא נבלע
const r = await E((h) => { __put(-60, 89.5, h); const [x, z] = __F.W(-69, 89.5); window.__C = __F.A('vehicles').spawn('sedan', { x, z, heading: -0.0718 }, { driver: 'none' }); __F.st(30); const c = __F.A('vehicles').get(__C); return [c.x, c.z]; }, E90);
await drive('KeyS', 200); const gap = await E(() => { const a = __F.A('vehicles').get(__T), b = __F.A('vehicles').get(__C); return Math.hypot(a.x - b.x, a.z - b.z); }); ok('רכב מאחור: הכלי נוגע בו, ולא נכנס לתוכו', gap > 4.3 && gap < 9, 'מרחק ' + gap.toFixed(2)); void r;
// 5) רמת פירוט
const lod = async (d) => E((dd) => { const [x, z] = __F.W(-60, 89.5 - dd), g = __F.A('vehicles').get(__T); __F.A('render').setCameraOverride({ x, y: g.y + 6, z, lx: g.x, ly: g.y, lz: g.z, fov: 50 }); for (let i = 0; i < 3; i++) __TC3D.render(); let m = null; __F.A('render').scene().traverse((o) => { if (o.name === 'farm-implement') m = o; }); return m && m.visible ? m.geometry.attributes.position.count / 3 : 0; }, d);
const a = await lod(10), b = await lod(75); ok('מרחוק הכלי בצורה פשוטה', a > 800 && b <= 120, `${a} → ${b}`);
// 6) יוצאים לכביש: הכלי נשאר בחווה, הטרקטור נוסע חופשי ליד המעקה של כביש הטבעת; חוזרים — והוא מחובר
const has = () => E(() => { let n = 0; __F.A('vehicles').object3d(__T).traverse((o) => { if (o.name === 'farm-implement') n++; }); return n; });
await E(() => { __F.A('render').setCameraOverride(null); __F.A('vehicles').teleport(__T, { x: 1649, z: 423.5, heading: 1.75 }); __F.st(30); });
const n0 = await has(), k = await (async () => { await page.keyboard.down('KeyW'); await step(page, 300); const v = await E(() => __F.A('vehicles').get(__T).kmh); await page.keyboard.up('KeyW'); return v; })();
ok('בכביש: בלי הכלי, ולא נתקעים במעקה', n0 === 0 && k > 20, `${k} קמ"ש`);
await E((h) => __put(-60, 89.5, h), E90); ok('חוזרים לחווה: הכלי מחובר', await has() === 1);
void key; ok('בלי שגיאות', !S.errors.length, S.errors.slice(0, 2).join('|')); await S.end();
