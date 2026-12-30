#!/usr/bin/env node
// פארק הטיילת: החלקים הנעים נבנים רק כשמתקרבים (core/far_region.js, ?realidle). מרחוק — שמירה, סיפור ורשימת הצילום עובדים; בהתקרבות — נבנה בצעדים קצרים.
import { ok, start } from '../safari/lib.mjs';
const T = await start({ query: 'realidle', viewport: { width: 480, height: 270 } }), { E, page } = T, reg = () => E(() => __TC3D.regions().funpark);
let r = await reg(); ok('בטעינה: החלקים הנעים לא נבנו', r.state === 'none', r);
const f = await E(() => { const P = (window.__P = __TC3D.api('city').landmarks ? null : null) || __TC3D.api('city').funpark(); P.load({ rides: { ship: 2 }, free: 3 }); P.story('stall'); P.story('release'); return { s: P.save(), rides: P.rides().length, n: P.photoList(838, 1440, 300).length, walls: !!P.meshes().walls, mv: !!P.meshes().movers }; }).catch((e) => ({ e: String(e) }));
ok('מרחוק: שמירה, סיפור ומתקנים עובדים בלי הרשת', f.s && f.s.rides.ship === 2 && f.s.free === 3 && f.rides >= 8 && f.n > 4 && f.walls && !f.mv, f);
await E(() => { __S.out(); __S.A('player').teleport(838 + 900, 1440, -1.57); __S.st(4); }); const t0 = Date.now(); for (;;) { r = await reg(); if (r.state === 'ready' || Date.now() - t0 > 40000) break; await E(() => new Promise((q) => { __S.st(2); setTimeout(q, 20); })); }
ok('בהתקרבות (900 מ׳): נבנה', r.state === 'ready', `${Date.now() - t0} מ"ש · עבודה ${Math.round(r.ms)} · ${r.steps} צעדים · הארוך ${Math.round(r.worst)} · ${JSON.stringify(r.slow || [])}`);
const g = await E(() => { __S.A('player').teleport(850, 1492, -1.57); __S.st(60); __S.draw(4); const P = __TC3D.api('city').funpark(), m = P.meshes().movers; return { vis: m.visible, tris: m.geometry.index.count / 3, st: P.state().dist }; }); ok('בפנים: החלקים הנעים מצוירים', g.vis && g.tris > 1000, g); await page.screenshot({ path: process.argv[2] || '/dev/null', type: 'png' }).catch(() => {});
await T.end();
