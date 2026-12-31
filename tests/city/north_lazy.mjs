#!/usr/bin/env node
// הצפון נבנה רק כשמתקרבים (north/late.js, ?realidle): בטעינה — כלום, וההתנגשות והדקים כבר שם; קו הרקיע מהעיר זהה; נסיעה או קפיצה אליו — נבנה.
// --shot=<קידומת> — תמונות של הרכס מהעיר, הכפר, האגם והראלי (להשוואה עם בנייה אחרת: --base מדלג על הבדיקות) · --q=high
import { arg, ok, start } from '../safari/lib.mjs';
const T = await start({ query: 'realidle' + (arg('q') ? `&rq=${arg('q')}` : ''), viewport: { width: 640, height: 360 } }), { E, page } = T, base = arg('base');
const reg = () => E(() => (__TC3D.regions ? __TC3D.regions().north : null)), shot = async (n, cam) => { if (!arg('shot')) return; await E((c) => { __S.A('render').setCameraOverride(c); __S.draw(20); }, cam); await page.addStyleTag({ content: '#hud,#ui{display:none!important}' }).catch(() => {}); await page.screenshot({ path: `${arg('shot')}_${n}.png` }); };
let r = await reg(); if (!base) ok('בטעינה: לא נבנה', r.state === 'none', r);
if (!base) { const w = await E(() => { const C = __S.A('city'), i = C.north ? C.north() : null; return i && i.info ? i.info() : i; }).catch((e) => String(e)); ok('בטעינה: קופסאות ודקים', w && w.boxes > 200 && w.decks >= 3, w && { boxes: w.boxes, decks: w.decks }); }
await E(() => { __S.out(); __S.A('player').teleport(1990, 1500, 0); __S.st(40); }); r = await reg(); if (!base) ok('בעיר: עדיין לא', r.state === 'none', r.gap);
await shot('ridge_square', { x: 1961, y: 60, z: 1720, lx: 1900, ly: 60, lz: -800, fov: 40 }); await shot('ridge_farm', { x: 1700, y: 70, z: 900, lx: 1900, ly: 60, lz: -800, fov: 40 });
const t0 = Date.now(); await E(() => { __S.A('player').teleport(2100, 60, 0); __S.st(4); }); for (let i = 0; i < 400; i++) { r = await reg(); if ((!r && i > 40) || (r && r.state !== 'building')) break; await E(() => new Promise((q) => { __S.st(1); setTimeout(q, 25); })); }
if (!base) ok('ליד הצפון: נבנה', r.state === 'ready', `${Date.now() - t0} מ"ש · עבודה ${Math.round(r.ms)} · ${r.steps} צעדים · הארוך ${Math.round(r.worst)} (${r.worstAt}) · ${JSON.stringify(r.slow || [])}`);
const go = async (x, z) => { await E(async ([x, z]) => { __S.A('player').teleport(x, z, 0); for (let i = 0; i < 50; i++) { __S.st(2); await new Promise((q) => setTimeout(q, 15)); } __S.draw(6); }, [x, z]); };
await go(1745, -690); await shot('village', { x: 1775, y: 45, z: -655, lx: 1745, ly: 24, lz: -716, fov: 60 }); await shot('yards', { x: 1690, y: 36, z: -700, lx: 1640, ly: 24, lz: -735, fov: 60 });
await go(1838, -440); await shot('lake', { x: 1862, y: 22, z: -420, lx: 1780, ly: 6, lz: -440, fov: 60 }); await go(2150, -340); await shot('rally', { x: 2130, y: 30, z: -325, lx: 2160, ly: 14, lz: -355, fov: 60 }); await go(2050, -757); await shot('lookout', { x: 2030, y: 92, z: -735, lx: 2050, ly: 80, lz: -755, fov: 60 });
if (!base) { const n = await E(() => { let a = 0, v = 0, s = 0; __TC3D.api('render').scene().traverse((m) => { if (/^city-(walls|ground)-late/.test(m.name)) { a++; if (m.visible || m.geometry.drawRange.count === 0) v++; } if (m.name === 'city-north-signs') s++; }); return [a, v, s]; }); ok('האריחים והשלטים בסצנה', n[0] > 3 && n[2] === 1, n); }
await T.end();
