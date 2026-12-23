#!/usr/bin/env node
// ההגדרות במקלדת בלבד: כל שורה משתנה, נשמרת אחרי טעינה מחדש, ומשפיעה (מד מהירות, מונה פריימים, מיני־מפה, ערוצי שמע).
// השמירה בטלפון ← "טען משחק" במסך הפתיחה (אותן משבצות) · ההודעות מתחת לארנק, הכתובית מעל הפס השחור בסרט · לשונית "נחיתות".
import { start } from './lib.mjs';
let bad = 0; const ok = (n, c, i = '') => { if (!c) bad++; console.log((c ? '✓ ' : '✗ ') + n + (i !== '' ? ' — ' + i : '')); };
const g = await start({ query: 'seed=5', view: [1280, 585] }); let { ev } = g; const P = () => g.page;
const key = async (k, n = 1) => { for (let i = 0; i < n; i++) await P().keyboard.press(k); }; // התפריטים — DOM, בלי צעדי משחק (ציור בתוכנה איטי)
await g.step(20);
const S = () => ev(() => { const s = window.__TC3D.settings; const o = {}; for (const k of ['volumeMaster', 'volumeMusic', 'volumeSfx', 'volumeVoice', 'crewChatter', 'quality', 'showFps', 'minimapZoom', 'mouseSensitivity', 'invertY', 'speedUnit', 'interiorCam', 'tutorialTips', 'radioStation']) o[k] = s.get(k); return o; });
const s0 = await S();
await key('Escape'); await g.step(2); await key('ArrowDown', 2); await key('Enter');
// כל שורה: לנווט אליה (מיקוד בחצים) ולשנות בחץ / Enter
for (const tab of ['sound', 'gfx', 'ctl']) {
  for (let i = 0; i < 6 && !(await ev((t) => document.querySelector(`.set-nav [data-tab="${t}"]`).classList.contains('focus'), tab)); i++) await key(tab === 'sound' ? 'ArrowUp' : 'ArrowDown');
  await key('Enter'); await key('ArrowLeft');
  const inBody = await ev(() => !!document.querySelector('.set-body .row.focus')); ok(tab + ': חץ שמאלה עובר לשורות ההגדרה', inBody);
  for (let i = 0; i < 8 && !(await ev(() => document.querySelector('.set-body .row').classList.contains('focus'))); i++) await key('ArrowUp');
  const n = await ev(() => document.querySelectorAll('.set-body .row[data-nav]').length);
  for (let i = 0; i < n; i++) { const lab = await ev(() => { const r = document.querySelector('.set-body .row.focus'); return r && [r.querySelector('.lab').firstChild.textContent, !!r._adj]; }); if (lab) await key(lab[1] ? 'ArrowLeft' : 'Enter'); if (lab && lab[0] === 'איכות') await key('ArrowLeft', 2); await key('ArrowDown'); }
  // חזרה ללשוניות: דרך Backspace? אין — חץ ימינה על שורה משנה ערך; Tab-nav: סוגרים ופותחים
  await key('Backspace'); await key('ArrowDown', 2); await key('Enter');
}
const s1 = await S(); const same = Object.keys(s0).filter((k) => JSON.stringify(s0[k]) === JSON.stringify(s1[k])); ok('כל הגדרה השתנתה במקלדת', !same.length, 'לא השתנו: ' + same.join(',') + ' ' + JSON.stringify(s1));
await key('Escape'); await key('Escape'); await g.step(6);
ok('מונה פריימים ויחידות על המסך', await ev(() => getComputedStyle(document.querySelector('.fpsm')).display !== 'none' && /מייל/.test(document.querySelector('.speedo .unit').textContent)));
// הודעה מתחת לארנק, כתובית
const box = await ev(() => { const T = window.__TC3D; T.api('ui').toast('בדיקה של הודעה ארוכה למדי', { ms: 9000 }); T.step(3); return new Promise((res) => setTimeout(() => { const r = (s) => { const b = document.querySelector(s).getBoundingClientRect(); return [b.left, b.top, b.right, b.bottom].map(Math.round); }; res({ w: r('.wallet'), t: r('.toast') }); }, 700)); });
ok('ההודעה מתחת לארנק ולא עליו', box.t[1] >= box.w[3] - 1 && Math.abs(box.t[2] - box.w[2]) < 4 && box.w[2] > 1255, JSON.stringify(box));
const cine = await ev(() => { const T = window.__TC3D; T.api('core').setMode('cutscene'); T.api('ui').subtitle('זאב', 'כתובית בזמן סרט — שורה אחת.', 9000); T.step(2); return new Promise((res) => setTimeout(() => { const s = document.querySelector('.sub').getBoundingClientRect(), b = document.querySelector('.lbox.b').getBoundingClientRect(); T.api('core').setMode('play'); res([Math.round(s.bottom), Math.round(b.top)]); }, 1500)); });
ok('כתובית בסרט מעל הפס השחור', cine[0] <= cine[1], cine.join(' ≤ '));
// נחיתות
await ev(() => { const T = window.__TC3D; const r = (f, c) => ({ time: '10:00', flight: f, city: c, name: 'x', gate: 'A1', he: 'בזמן', c: '#fff' }); T.emit('airport:flights', { dep: [r('TC1', 'רומא')], arr: [r('TC2', 'פריז')] }); T.api('ui').openPhone('flights'); T.step(3); });
await key('ArrowLeft'); await key('Enter'); await P().waitForTimeout(200); ok('לשונית "נחיתות" במקלדת', await ev(() => /נחיתות · שדה/.test(document.querySelector('.phone .pbody').textContent)));
await ev(() => window.__TC3D.api('ui').closePhone()); await g.step(4);
// שמירה בטלפון למשבצת 2 → מסך הפתיחה
await ev(() => window.__TC3D.api('ui').openPhone('save')); await g.step(2); await g.shot('save_app');
await ev(() => document.querySelector('[data-id="sv_slot2"] .btn').click()); await g.step(2);
await P().waitForFunction(() => { window.__TC3D.emit('opening:query'); return window.__TC3D.events(4).some((e) => e.type === 'opening:status'); }, null, { polling: 400 });
await ev(() => { window.__TC3D.emit('opening:title', { on: true }); }); await P().waitForTimeout(1500); await ev(() => window.__TC3D.emit('opening:panel', { mode: 'load' })); await P().waitForTimeout(500);
ok('"טען משחק" מראה את מה שנשמר בטלפון במשבצת 2', await ev(() => { const b = document.querySelector('.tco-slot[data-slot="slot2"]'); return !!b && !b.classList.contains('dis') && /פרק/.test(b.textContent); })); await g.shot('title_load');
// נשמר באמת: בלי ?test (שם האחסון בזיכרון בלבד) — מסך הפתיחה ← הגדרות ← גרפיקה ← איכות, טעינה מחדש
{
  const pg = await g.browser.newPage({ viewport: { width: 640, height: 400 } }); const url = g.server.url + '?quality=low';
  const go = async () => { await pg.goto(url); await pg.waitForFunction(() => document.body.dataset.state === 'ready', null, { timeout: 90000 }); await pg.waitForFunction(() => document.querySelector('.tcui > .menu.on .ttl-menu .btn'), null, { timeout: 30000 }); await pg.waitForTimeout(1500); };
  await go(); await pg.evaluate(() => [...document.querySelectorAll('.ttl-menu .btn')].find((b) => /הגדרות/.test(b.textContent)).click()); await pg.waitForTimeout(500);
  for (const k of ['Enter', 'ArrowLeft', 'ArrowLeft', 'ArrowLeft']) { await pg.keyboard.press(k); await pg.waitForTimeout(150); }
  const read = () => pg.evaluate(() => { const v = JSON.parse(localStorage.getItem('tc3d.settings') || '{}'); return [v.volumeMaster, v.volumeMusic, v.volumeSfx, v.volumeVoice].join(); });
  const a = await read(); await go(); const b = await read(); ok('הגדרה ששונתה במסך הפתיחה נשמרת אחרי טעינה מחדש', a === b && a !== '0.8,0.6,0.8,0.9' && a.length > 6, a + ' → ' + b); await pg.close();
}
ok('בלי שגיאות', !g.errors.length, g.errors.slice(0, 3).join(' | ')); await g.end(); process.exit(bad ? 1 : 0);
