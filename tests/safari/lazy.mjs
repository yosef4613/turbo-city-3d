#!/usr/bin/env node
// הספארי נבנה רק כשמתקרבים (core/far_region.js), בקצב של המשחק (?realidle): בטעינה — כלום, והרשימה, השמירה, המפה והמשימות עובדות;
// בהתקרבות — נבנה בצעדים קצרים לפני שהוא נראה; בקפיצה ישר פנימה — תוך כמה שניות; תמונה בטלפון מרחוק — מגיעה.
import { arg, ok, start } from './lib.mjs';
const T = await start({ query: 'realidle&' + (arg('query', '')), viewport: { width: 640, height: 360 } }), { E, page } = T;
const reg = () => E(() => __TC3D.regions().safari), until = async (st, ms = 40000) => { const t = Date.now(); for (;;) { const r = await reg(); if (r.state === st || Date.now() - t > ms) return r; await E(() => new Promise((q) => { __S.st(2); setTimeout(q, 20); })); } };
let r = await reg(); ok('אחרי הטעינה: שום דבר לא נבנה', r.state === 'none', r);
const far = await E(() => { const S = __S, sf = S.sf(), c = document.createElement('canvas'); c.width = 60; c.height = 40; S.st(60); return { status: !!sf.status(), list: sf.list().length, gate: sf.gate(), n: sf.animals().length, pic: sf.picture('nothing', c), info: sf.info().ready, dest: JSON.stringify(S.A('safari').save || null), mis: (S.A('missions').start('side_safari_cub', { force: true }), S.st(30), (S.A('missions').active() || {}).id) }; });
ok('מרחוק: הרשימה, השער, החיות והמשימה קיימים', far.status && far.list === 12 && far.gate && far.n > 50 && far.mis === 'side_safari_cub', far); await E(() => { __S.A('missions').abort && __S.A('missions').abort(); });
r = await reg(); ok('ועדיין לא נבנה', r.state === 'none', r.state);
const mode = arg('mode', 'drive');
if (mode === 'photo') { await E(() => { const c = (window.__cv = document.createElement('canvas')); c.width = 120; c.height = 80; __S.sf().picture('lion', c); }); await until('ready'); for (let i = 0; i < 60; i++) await E(() => new Promise((q) => { __S.draw(1); setTimeout(q, 20); })); const px = await E(() => { const d = __cv.getContext('2d').getImageData(60, 40, 1, 1).data; return [...d]; }); ok('תמונה מרחוק: הגיעה', px[3] === 255, px); }
else {
  const jump = mode === 'jump'; if (!jump) { await E(() => __S.go(0, -1350, Math.PI, 4)); r = await reg(); ok('ממרחק 1350 מ׳: התחילה הבנייה', r.state !== 'none', r); } else await E(() => __S.go(0, 40, Math.PI, 4));
  const t0 = Date.now(); r = await until('ready'); ok('נבנה', r.state === 'ready', `${Date.now() - t0} מ"ש · עבודה ${Math.round(r.ms)} · ${r.steps} צעדים · הארוך ${Math.round(r.worst)} (צעד ${r.worstAt}) · מעל 8: ${JSON.stringify(r.slow || [])}`);
}
await E(() => { __S.go(0, 40, Math.PI, 40); __S.A('player').view(Math.PI, 0); __S.draw(3); });
const inn = await E(() => { const i = __S.sf().info(); return { on: i.on, inside: i.inside, near: i.herds.near, tris: i.herds.farTris, vis: __S.sf().site().group.visible && __S.sf().herds().group.visible }; }); ok('בפנים: הפארק והחיות מצוירים', inn.on && inn.inside && inn.vis && inn.tris > 1000, inn);
if (arg('shot')) { for (const [i, [u, v, h]] of [[0, 40, Math.PI], [40, 46, 1.2], [80, 104, Math.PI]].entries()) { await E(([a, b, c]) => { __S.go(a, b, c, 30); __S.A('player').view(c, 0); __S.draw(3); }, [u, v, h]); await page.screenshot({ path: `${arg('shot')}_${i}.png` }); } }
await E(() => { __S.go(-1900, -900, 0, 10); __S.draw(36); }); r = await E(() => ({ v: __S.sf().site().group.visible, r: __TC3D.regions().safari.awake })); ok('חזרה העירה: ישן ולא מצויר', !r.v && !r.r, r);
await T.end();
