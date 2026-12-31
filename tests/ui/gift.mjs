#!/usr/bin/env node
// רכב שהסיפור נותן: אחרי שלט הסיום מופיע שלט עם צילום של הרכב עצמו. וב"הדברים שלי" — אותו צילום.   node tests/ui/gift.mjs [--shots=<תיקייה>]
import fs from 'node:fs';
import { launch, open } from './lib/menus_kit.mjs';
const SHOTS = (process.argv.find((a) => a.startsWith('--shots=')) || '').split('=')[1]; if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
let bad = 0; const ok = (n, c, i = '') => { if (!c) bad++; console.log(`${c ? '✓' : '✗'} ${n}${i !== '' ? ' — ' + i : ''}`); };
const L = await launch();
try {
  const G = await open(L), ev = G.ev, ban = () => ev(() => { const b = document.querySelector('.banner.on'), c = b && b.querySelector('canvas.gr-shot'); return b && { t: b.innerText.replace(/\s+/g, ' '), pic: !!c && c.classList.contains('ready') }; });
  await ev(() => { const T = window.__TC3D; T.api('economy').unlock('vehicle:boat_motor'); T.api('economy').unlock('vehicle:race_car'); T.emit('mission:completed', { id: 'x', reward: { money: 1500 } }); T.stepOnly(2); });
  let b = await ban(); ok('קודם שלט הסיום', b && /המשימה הושלמה/.test(b.t), JSON.stringify(b));
  for (let i = 0; i < 90; i++) { await G.step(4, 150); b = await ban(); if (b && /שלך מעכשיו/.test(b.t)) break; }
  ok('ואז הרכב, עם צילום שלו', b && /מכונית המירוץ/.test(b.t) && b.pic, JSON.stringify(b)); await G.wait(700);
  { const r = await ev(() => { window.__TC3D.api('ui').showObjective('היכנס לניידת של קול טורבו (E)'); window.__TC3D.stepOnly(2); const o = document.querySelector('.objective').getBoundingClientRect(), c = document.querySelector('.banner.on').getBoundingClientRect(); return [Math.round(o.bottom), Math.round(c.top), Math.round(c.bottom)]; }); ok('השלט מתחת לשורת המשימה, לא עליה', r[1] >= r[0], r.join(' / ')); }
  if (SHOTS) await G.page.screenshot({ path: SHOTS + '/gift.jpg', type: 'jpeg', quality: 72 });
  await ev(() => { window.__TC3D.api('ui').openPhone('stuff'); window.__TC3D.stepOnly(3); document.querySelector('.phone [data-id="st_vehicles"]').click(); window.__TC3D.stepOnly(3); });
  let n; for (let i = 0; i < 40; i++) { n = await ev(() => [document.querySelectorAll('.phone canvas.gr-shot').length, document.querySelectorAll('.phone canvas.gr-shot.ready').length]); if (n[0] && n[0] === n[1]) break; await G.step(1, 80); }
  ok('"הדברים שלי": צילום לכל רכב', n[0] >= 3 && n[0] === n[1], n.join('/')); if (SHOTS) await G.shot(SHOTS + '/stuff_cars.jpg'); ok('אין שגיאות', !G.errors.length, G.errors.join(' ; '));
} catch (e) { ok('הבדיקה רצה עד הסוף', false, String(e.stack || e).slice(0, 400)); }
await L.close(); console.log(bad ? 'נכשלו ' + bad : 'הכול עבר.'); process.exit(bad ? 1 : 0);
