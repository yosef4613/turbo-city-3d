#!/usr/bin/env node
// סירות וכלי טיס נמכרים במסך הגדול של הרכבים (ui/shop/carhall.js): צילום של הדגם עצמו לכל פריט, סינון, צבעים, קנייה, ניסיון, והקטלוג בטלפון.
//   TC3D_DIST=<בנייה> node tests/ui/hall_sales.mjs [--part=boats|air] [--shots=<תיקייה>]     (בערך דקה לכל חלק)
import fs from 'node:fs';
import { launch, open } from './lib/menus_kit.mjs';
const arg = (k) => (process.argv.find((a) => a.startsWith(`--${k}=`)) || '').split('=')[1], SHOTS = arg('shots'), PART = arg('part'); if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
let bad = 0; const J = JSON.stringify, ok = (n, c, i = '') => { if (!c) bad++; console.log(`${c ? '✓' : '✗'} ${n}${i !== '' ? ' — ' + i : ''}`); };
const L = await launch();
try {
  const G = await open(L), ev = G.ev, hall = () => ev(() => window.__TC3D.state().ui.hall), money = () => ev(() => window.__TC3D.api('economy').money());
  const until = async (f, n = 90) => { let h; for (let i = 0; i < n; i++) { h = await hall(); if (h && f(h)) return h; await G.step(1, 60); } return h; };
  const pics = () => ev(() => [...document.querySelectorAll('.ch-card.ready .pic canvas')].map((c) => { const d = c.getContext('2d').getImageData(c.width * 0.2, c.height * 0.3, c.width * 0.6, c.height * 0.55).data, S = new Set(); let sum = 0; for (let i = 0; i < d.length; i += 28) { S.add((d[i] >> 4) + ',' + (d[i + 1] >> 4) + ',' + (d[i + 2] >> 4)); sum += d[i] * 3 + d[i + 1]; } return [S.size, sum]; }));
  const cash = (n) => ev((q) => { const E = window.__TC3D.api('economy'); if (E.money() > q) E.spend(E.money() - q, 'test'); else E.add(q - E.money(), 'test'); }, n);
  await ev(() => window.__TC3D.emit('story:chapter', { chapter: 6 }));
  if (PART !== 'air') {
    await cash(5000); await ev(() => { const T = window.__TC3D, P = T.api('player'); if (P.mode() !== 'foot') P.exit(true); P.teleport(868, 1050, -Math.PI / 2); T.stepOnly(60); }); for (let i = 0; i < 60 && !(await hall()); i++) { await ev(() => window.__TC3D.api('boats').openShop('M-650')); await G.step(4, 250); } // הסירות נטענות רק כשמתקרבים למרינה
    let h = await hall(); ok('סירות: המסך הגדול, 12 דגמים, והדגם שביקשו מסומן', h && h.all === 12 && h.cur.id === 'M-650', h && J([h.all, h.cur]));
    h = await until((q) => q.ready >= 6 && q.big); if (SHOTS) await G.shot(SHOTS + '/boats.jpg');
    const p = await pics(); ok('צילום אמיתי לכל סירה, וכל תמונה אחרת', p.length >= 6 && p.every((q) => q[0] > 25) && new Set(p.map((q) => q[1])).size === p.length, J(p.map((q) => q[0])));
    ok('בלי כסף — אי אפשר', /אין מספיק/.test(h.buy), h.buy); await G.key('KeyF', 2); ok('ו-F לא קונה', (await money()) === 5000);
    await G.key('KeyC', 2); h = await hall(); ok('C מחליף צבע', h.cur.look === 1, J(h.cur)); await until((q) => q.big, 30); if (SHOTS) await G.shot(SHOTS + '/boats_color.jpg');
    await G.key('Digit6', 2); h = await hall(); ok('6 — יאכטות', h.cat === 'yacht' && h.n === 2, J([h.cat, h.n])); await until((q) => q.ready >= 2 && q.big, 60); if (SHOTS) await G.shot(SHOTS + '/yachts.jpg');
    await G.key('Digit1', 2); await cash(150000); await G.step(2); await ev(() => document.querySelector('.ch-card[data-car="F-600"]').click()); await G.key('KeyC', 1); const m0 = await money(); await G.key('KeyF', 3); h = await hall(); ok('מעל ₪5,000: F ראשון רק שואל', !!h && /בטוח/.test(h.buy) && (await money()) === m0, h && h.buy); await G.step(2, 400); await G.key('KeyF', 3);
    const o = await ev(() => window.__TC3D.api('boats').owned()); ok('F קונה: המחיר של הקטלוג, בצבע השני, והמסך נסגר', m0 - (await money()) === 6800 && o.length === 1 && !(await hall()), J([m0 - (await money()), o[0] && [o[0].model, o[0].lv]]));
    await ev(() => window.__TC3D.api('boats').openShop('M-600')); await G.step(1, 400); await G.key('KeyT', 3); const s = await ev(() => { const P = window.__TC3D.api('player'), v = P.vehicle(); return [P.mode(), v && window.__TC3D.api('vehicles').get(v).type]; }); ok('T — ניסיון בים', s[0] === 'drive' && s[1] === 'boat_m600', J(s));
    await ev(() => { window.__TC3D.api('boats').endTry(); window.__TC3D.stepOnly(60); });
  }
  if (PART !== 'boats') {
    await cash(12000); const r = await ev(() => { const T = window.__TC3D; const q = T.api('air').openCatalog(); T.stepOnly(2); return q; }); let h = await hall();
    ok('כלי טיס: אותו מסך, עשרה כלים', r && h && h.all === 10 && h.place.includes('טורבו אוויר'), h && J([h.all, h.ids]));
    h = await until((q) => q.ready >= 10 && q.big, 60); if (SHOTS) await G.shot(SHOTS + '/air.jpg');
    const p = await pics(); ok('צילום אמיתי לכל כלי, וכל תמונה אחרת', p.length === 10 && p.every((q) => q[0] > 25) && new Set(p.map((q) => q[1])).size === 10, J(p.map((q) => q[0])));
    await G.key('Digit3', 2); h = await hall(); ok('3 — מטוסים', h.cat === 'plane' && h.n === 6, J([h.cat, h.n])); await G.key('KeyC', 2); await until((q) => q.big, 40); await G.step(3, 200); if (SHOTS) await G.shot(SHOTS + '/air_color.jpg');
    h = await hall(); const m0 = await money(); await G.key('KeyF', 3); await G.step(2, 400); await G.key('KeyF', 3); const o = await ev(() => window.__TC3D.api('air').owned()); ok('F קונה את "שחף" בצבע שנבחר', o.length === 1 && o[0].m === 'shachaf' && m0 - (await money()) === 11000 && !(await hall()), J([h.cur, o[0] && [o[0].color, o[0].accent]]));
    ok('הצבע שנקנה הוא הצבע שנבחר', o[0] && o[0].color.toUpperCase() === '#12293A', o[0] && o[0].color);
  }
  ok('העולם מצויר אחרי הסגירה', await ev(() => { window.__TC3D.step(2); return window.__TC3D.api('render').renderer().info.render.calls > 10; })); ok('אין שגיאות', !G.errors.length, G.errors.slice(0, 3).join(' ; '));
} catch (e) { ok('הבדיקה רצה עד הסוף', false, String(e.stack || e).slice(0, 500)); }
await L.close(); console.log(bad ? `נכשלו ${bad}` : 'הכול עבר.'); process.exit(bad ? 1 : 0);
