#!/usr/bin/env node
// מקשים מהר ולא לפי הסדר: רצפים אקראיים של P/M/Esc/F/F4/F1/J/G/Tab/חצים/Enter — גם בזמן שיחה, משימה, בחירה ומעצר.
// אחרי כל רצף: שני Esc-ים + בדיקה שהמשחק רץ, שום חלון לא נשאר, ו-W באמת מזיז. לא — "נתקע".
import { start } from './lib.mjs';
const N = +(process.argv[2] || 15); let seed = +(process.argv[3] || 11);
const rnd = (n) => { seed = (seed * 16807) % 2147483647; return seed % n; };
const g = await start({ query: 'seed=5', view: [640, 400] });
const { page, ev } = g;
const st = () => ev(() => { const T = window.__TC3D, u = T.state().ui, P = T.api('player'), p = P.position(); return { mode: T.api('core').mode(), open: u.open, menu: u.menu, help: u.help && u.help.screen, warp: !!document.querySelector('input[placeholder="חיפוש מקום…"]')?.offsetParent, x: p.x, z: p.z, veh: P.vehicle(), ctl: P.controlEnabled ? P.controlEnabled() : null, active: (T.api('missions').active() || {}).id, focus: document.activeElement && document.activeElement.tagName, paused: T.state().paused }; });
const KEYS = ['KeyP', 'KeyM', 'Escape', 'KeyF', 'F4', 'F1', 'KeyJ', 'KeyG', 'Tab', 'ArrowDown', 'ArrowUp', 'Enter', 'KeyC', 'KeyE', 'KeyR', 'Backspace', 'Space', 'KeyQ'];
await g.step(60);
const scen = {
  none: () => {}, call: () => window.__TC3D.api('ui').phoneMessage('zeev', 'יוסף? אתה שומע אותי? הכביש למוסך פתוח.', { app: 'call', ms: 6000 }),
  choice: () => window.__TC3D.api('ui').choice('fz', 'להמשיך?', ['כן', 'לא']),
  busted: () => window.__TC3D.emit('police:busted', { fine: 300 }),
  mission: () => window.__TC3D.api('missions').start('m01', { force: true }),
};
let stuck = 0; const names = Object.keys(scen);
for (let i = 0; i < N; i++) {
  const sc = names[i % names.length]; await ev(`(${scen[sc].toString()})()`); await g.step(5);
  const seq = Array.from({ length: 7 }, () => KEYS[rnd(KEYS.length)]);
  for (const k of seq) { await page.keyboard.press(k); if (rnd(3)) await g.step(1 + rnd(4)); }
  await page.waitForTimeout(30); await g.step(5);
  let s = await st(), esc = 0;
  while ((s.mode !== 'play' || s.open || s.help || s.warp) && esc < 5 && !(s.mode === 'menu')) { await page.keyboard.press('Escape'); await g.step(3); s = await st(); esc++; }
  if (s.mode === 'menu') { await ev(() => { const T = window.__TC3D; T.api('core').resume(); }); await g.step(10); s = await st(); }
  if (esc > 3 || s.mode !== 'play' || s.open || s.paused) { stuck++; console.log('נתקע', sc, seq.join(' '), JSON.stringify(s)); }
  // W מזיז?
  await ev(() => window.__TC3D.api('ui').closeChoice()); await g.step(2);
  process.stdout.write('.'); const a = await st(); await g.hold('KeyW', 30); let b = await st();
  if (Math.hypot(a.x - b.x, a.z - b.z) < 0.4) { await g.hold('KeyS', 40); const c = await st(); if (Math.hypot(b.x - c.x, b.z - c.z) < 0.4) { stuck++; console.log('לא זז', sc, seq.join(' '), JSON.stringify(c)); await g.shot('stuck_' + i); } }
}
// F4 כשגז לחוץ: השחרור הולך לשדה החיפוש — הרכב לא ממשיך לבד
await page.keyboard.down('KeyW'); await g.step(30); await page.keyboard.press('F4'); await page.waitForTimeout(60); await page.keyboard.up('KeyW'); await page.keyboard.press('Escape'); await g.step(120);
const q = await st(); await g.step(60); const q2 = await st(); console.log('אחרי F4 עם W לחוץ, תזוזה בשנייה:', Math.hypot(q.x - q2.x, q.z - q2.z).toFixed(2));
// בחירה פתוחה + הפסקה: Enter שייך להפסקה
await ev(() => { window.__CH = []; window.__TC3D.api('ui').choice('zz', 'לנסות שוב?', ['כן', 'לא']); }); await g.step(2);
await page.keyboard.press('Escape'); await g.step(2); await page.keyboard.press('Enter'); await g.step(2);
console.log('בחירה+הפסקה, Enter:', JSON.stringify(await ev(() => ({ mode: window.__TC3D.api('core').mode(), ans: window.__TC3D.events(12).filter((e) => e.type === 'ui:choice').map((e) => e.payload) }))));
console.log('סה"כ תקועים:', stuck, 'שגיאות:', g.errors.slice(0, 5)); await g.end(); process.exit(stuck ? 1 : 0);
