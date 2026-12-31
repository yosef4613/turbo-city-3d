#!/usr/bin/env node
// מסך הרכבים (ui.carHall): נפתח על כל המסך, תמונה של המודל האמיתי בכל כרטיס, סינון ומיון, השוואה לרכב שלי, קנייה והוצאה — במקשים ובעכבר.
//   node tests/ui/carhall.mjs [--shots=<תיקייה>] · TC3D_DIST — בנייה אחרת · בערך דקה
import fs from 'node:fs';
import { SIZES, launch, open } from './lib/menus_kit.mjs';
const SHOTS = (process.argv.find((a) => a.startsWith('--shots=')) || '').split('=')[1]; if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
let bad = 0; const t0 = Date.now(), J = JSON.stringify, ok = (n, c, i = '') => { if (!c) bad++; console.log(`${c ? '✓' : '✗'} ${n}${i !== '' ? ' — ' + i : ''}`); };
const L = await launch();
try {
  const G = await open(L), ev = G.ev, hall = () => ev(() => window.__TC3D.state().ui.hall), money = () => ev(() => window.__TC3D.api('economy').money());
  await ev(() => { const T = window.__TC3D, E = T.api('economy'); E.unlock('garage'); E.unlock('garage_upgrades'); T.stepOnly(4); window.__bought = []; });
  const opened = (o = {}) => ev((o) => { const r = window.__TC3D.api('ui').carHall({ ...o, onBuy: (v, vid) => { window.__bought.push([v.id, vid]); } }); window.__TC3D.stepOnly(2); return r; }, o);
  const until = async (f, n = 60) => { let h; for (let i = 0; i < n; i++) { h = await hall(); if (h && f(h)) return h; await G.step(1, 60); } return h; };
  // הכסף: מספיק לזול, לא מספיק ליקר
  await ev(() => { const E = window.__TC3D.api('economy'); E.spend ? E.spend(E.money() - 5000, 'test') : E.add(5000 - E.money(), 'test'); }); const m0 = await money();
  ok('נפתח', await opened({ place: 'סוכנות הרכב' })); let h = await hall();
  ok('כל הקטלוג', h.all >= 60 && h.n === h.all, J([h.n, h.all])); ok('לפי המחיר, מהזול', await ev(() => { const v = Object.fromEntries(window.__TC3D.api('economy').garageView().vehicles.map((q) => [q.id, q])), L = window.__TC3D.state().ui.hall.ids.map((i) => v[i]).filter((q) => !q.owned); return L.every((q, i) => !i || q.price >= L[i - 1].price); }));
  ok('ui.isOpen אומר שהמסך פתוח', (await ev(() => window.__TC3D.api('ui').isOpen())) === 'hall');
  h = await until((q) => q.ready >= 10 && q.big); ok('הצילומים הגיעו: הכרטיסים שרואים והרכב הגדול', h.ready >= 10 && h.big, J([h.ready, h.big, h.photo]));
  // צילום אמיתי ולא משטח חלק: הרבה גוונים באמצע התמונה, ושני רכבים נראים אחרת
  const px = await ev(() => [...document.querySelectorAll('.ch-card.ready canvas')].slice(0, 6).map((c) => { const d = c.getContext('2d').getImageData(c.width * 0.25, c.height * 0.3, c.width * 0.5, c.height * 0.5).data, S = new Set(); let sum = 0; for (let i = 0; i < d.length; i += 16) { S.add((d[i] >> 4) * 256 + (d[i + 1] >> 4) * 16 + (d[i + 2] >> 4)); sum = (sum * 31 + d[i] + d[i + 1] * 3 + d[i + 2] * 7) % 1e9; } return [S.size, sum]; }));
  ok('בכל תמונה רכב, ולא אותה תמונה פעמיים', px.length === 6 && px.every((q) => q[0] > 40) && new Set(px.map((q) => q[1])).size === 6, J(px.map((q) => q[0])));
  if (SHOTS) await G.shot(SHOTS + '/hall_1366.jpg');
  // מקשים
  const id = async () => (await hall()).cur?.id, a0 = await id(); await G.key('ArrowLeft', 2); const a1 = await id(); await G.key('KeyS', 2); const a2 = await id(); await G.key('KeyW', 2); await G.key('KeyD', 2); ok('חצים ו-WASD מזיזים', a1 !== a0 && a2 !== a1 && (await id()) === a0, J([a0, a1, a2, await id()]));
  await G.key('Digit4', 2); h = await hall(); ok('4 — ספורט', h.cat === 'sport' && h.n > 8 && h.n < h.all, J([h.cat, h.n])); await G.key('KeyR', 2); h = await hall(); ok('R — מהיקר לזול', h.desc && h.cur.id === h.ids[0] && h.ids[0] === 'hyperev', J(h.ids.slice(0, 3)));
  await G.key('KeyF', 2); h = await hall(); ok('נעול: F לא קונה ואומר למה', h && !h.cur.owned && /נפתח/.test(h.msg), h.msg); await G.key('KeyR', 2); await G.key('Digit1', 2);
  await G.page.locator('.ch-chip.money').click(); await G.step(2); h = await hall(); const max = await ev(() => { const v = Object.fromEntries(window.__TC3D.api('economy').garageView().vehicles.map((q) => [q.id, q])); return Math.max(...window.__TC3D.state().ui.hall.ids.map((i) => v[i].price)); }); ok('"יש לי כסף אליו"', h.rich && h.n > 3 && h.n < h.all && max <= m0, J([h.n, max, m0]));
  // קנייה: עכבר מסמן ולא קונה, F קונה
  await G.page.locator('.ch-card[data-car="polo"]').click(); await G.step(2); h = await hall(); ok('לחיצת עכבר מסמנת ולא קונה', h.cur.id === 'polo' && !h.cur.owned && (await money()) === m0);
  const side = await ev(() => document.querySelector('.carhall aside').innerText); ok('בצד: ארבעה נתונים מול הרכב שלי, מחיר ומה יישאר', /מהירות/.test(side) && /תאוצה/.test(side) && /בלימה/.test(side) && /אחיזה/.test(side) && /מול/.test(side) && side.includes('1,600') && side.includes('3,400'), side.replace(/\s+/g, ' ').slice(0, 160));
  await until((q) => q.photo.big && q.photo.big.startsWith('polo') && q.big, 40); await G.page.keyboard.press('KeyF'); await G.page.keyboard.press('KeyF'); await G.step(2); h = await hall(); ok('F קונה (וגם לחיצה כפולה קונה פעם אחת ולא סוגרת): הכסף ירד, הרכב שלי, המסך נשאר', (await money()) === m0 - 1600 && h.cur.id === 'polo' && h.cur.owned, J([await money(), h.cur, h.buy]));
  ok('onBuy קיבל את הרכב ואת ה-vid', J((await ev(() => window.__bought)).map((q) => [q[0], !!q[1]])) === '[["polo",true]]', J(await ev(() => window.__bought)));
  ok('הכפתור: להוציא אותו', /להוציא|להזמין אותו/.test(h.buy), h.buy); const col = await ev(() => { const E = window.__TC3D.api('economy'), v = E.ownedVehicles().find((q) => q.id === 'polo'), c = E.vehicleCatalog().find((q) => q.id === 'polo'); return [c.color, (window.__TC3D.api('vehicles').saveState(v.vid) || {}).color]; }); ok('הרכב שקיבלתי באותו צבע כמו בתמונה', col[0] && String(col[0]).toLowerCase() === String(col[1]).toLowerCase(), J(col));
  await G.key('Digit9', 2); h = await hall(); ok('9 — שלי', h.cat === 'mine' && h.ids.includes('polo') && h.n === 2, J(h.ids));
  await G.key('KeyE', 2); ok('E סוגר', !(await hall()) && !(await ev(() => window.__TC3D.api('ui').isOpen())));
  // בעכבר עד הסוף, ובגודל הגדול
  await G.page.setViewportSize(SIZES.l); await opened({ filter: ['bike'], title: 'דו־גלגליים' }); h = await hall(); ok('filter מצמצם', h.ids.filter((q) => !['polo', 'oldpickup'].includes(q)).every((q) => /bicycle|scooter|motorbike/.test(q)), J(h.ids)); const m1 = await money(); await G.page.locator('.ch-card[data-car="bicycle"]').click(); await G.page.locator('.ch-buy').click(); await G.step(2); ok('קנייה בעכבר', (await money()) === m1 - 250 && (await hall()).cur.owned);
  await until((q) => q.big && q.ready >= q.n, 40); if (SHOTS) await G.shot(SHOTS + '/hall_1920_bikes.jpg'); await G.page.locator('.ch-exit').click(); await G.step(2); ok('כפתור היציאה סוגר', !(await hall()));
  // רשימה משלך: סירה מצולמת באותו מצלמה
  await ev(() => { window.__TC3D.api('ui').carHall({ place: 'הנמל', items: () => [{ id: 'b1', type: 'boat_m600', name: 'חופית 600', price: 9000, desc: 'סירת מנוע פתוחה', cat: 'boat', color: '#ffffff', stats: { speed: 40, accel: 30, brake: 20, grip: 20, kmh: 72 } }] }); window.__TC3D.stepOnly(2); }); h = await until((q) => q.ready === 1 && q.big, 50); ok('items: גם סירה מצולמת', h.ready === 1 && h.n === 1, J([h.ready, h.photo])); if (SHOTS) await G.shot(SHOTS + '/hall_boat.jpg'); await G.key('Escape', 3); ok('Esc סוגר בלי הפסקה', !(await hall()) && !(await ev(() => window.__TC3D.state().ui.menu)));
  // אחרי הסגירה העולם מצויר שוב, ובכניסה חוזרת התמונות מיד מהמטמון ובלי תוכניות שיידר חדשות
  const pr = await ev(() => window.__TC3D.api('render').renderer().info.programs.length); await opened({}); h = await until((q) => q.ready >= 10 && q.big, 40); const s = h.photo; ok('כניסה חוזרת: מהמטמון', s.cached >= 10, J(s)); await G.key('KeyE', 2); await G.step(6); const pr2 = await ev(() => window.__TC3D.api('render').renderer().info.programs.length); ok('בלי תוכניות שיידר חדשות', pr2 <= pr, J([pr, pr2]));
  ok('הולכים הלאה: העולם מצויר', await ev(() => { window.__TC3D.step(2); return window.__TC3D.api('render').renderer().info.render.calls > 20; })); ok('אין שגיאות', !G.errors.length, G.errors.slice(0, 3).join(' ; '));
} catch (e) { ok('הבדיקה רצה עד הסוף', false, String(e.stack || e).slice(0, 500)); }
await L.close(); console.log(`${bad ? `נכשלו ${bad}` : 'הכול עבר.'} (${((Date.now() - t0) / 1000).toFixed(0)} שנ׳)`); process.exit(bad ? 1 : 0);
