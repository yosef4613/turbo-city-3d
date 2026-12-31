#!/usr/bin/env node
// פרקים 7–8 מול שבת: משימה שמתחילה ביום שישי אחר הצהריים — אף רגע שלה לא בתוך שבת, גם כשהיא קובעת שעה (לילה, ערב, "למחרת").
// שימוש: node tests/missions/eve78.mjs --dist=<בנייה>
import path from 'node:path';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';
import { isShabbat } from '../../src/shared/shabbat.js';
import { ROOT } from './world_node.mjs';
const A = process.argv.find((a) => a.startsWith('--dist=')), DIST = path.resolve(process.env.TC3D_DIST || (A ? A.slice(7) : path.join(ROOT, 'dist')));
const res = [], ok = (n, c, i = '') => { res.push(!!c); console.log(`${c ? '✓' : '✗'} ${n}${i ? ' — ' + i : ''}`); };
const server = await serve(DIST, 0), browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 192, height: 108 } }), errors = []; page.on('pageerror', (e) => errors.push(e.message)); page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
await page.goto(server.url + '?test&rstill&nosave&flow&q=low'); await page.waitForFunction(() => ['ready', 'error'].includes(document.body.dataset.state), null, { timeout: 240000 });
const ev = (f, a) => page.evaluate(f, a);
// מקצרים עד סוף פרק 6
const pre = await ev(() => { const T = window.__TC3D, M = T.api('missions'), C = T.api('core'); for (let g = 0; g < 60; g++) { C.setTime(9, Math.ceil(T.state().day / 7) * 7 + 2); T.stepOnly(60); if (M.active()) M.complete(); T.stepOnly(60); const n = M.storyNext(); if (!n || n.id === 'm31') return n && n.id; M.start(n.id, { force: true }); T.stepOnly(3); M.complete(); T.stepOnly(3); } return M.storyNext(); });
ok('אחרי פרק 6 הבאה בתור היא m31', pre === 'm31', String(pre));
for (let i = 31; i <= 42; i++) {
  const id = 'm' + i;
  const r = await ev((id) => {
    const T = window.__TC3D, M = T.api('missions'), C = T.api('core'), P = T.api('player'), o = {}; if (P.vehicle()) P.exit(true); P.teleport(1840, 1700, 0); T.stepOnly(30); M._comms.reset(); T.api('ui').closePhone(); /* שורות של משימות שדילגנו עליהן */
    const fri = () => { let d = T.state().day + 1; for (;; d++) { if (d % 7 !== 6) continue; C.setTime(12, d); if (T.state().day === d) return d; } };
    // מתחילים אותה שוב בערב שבת בשעה שעוד מותר, ורואים אילו שעות היא עוברת
    const D = fri(); C.setTime(15.7, D); M._comms.reset(); o.st = M.start(id, { force: true }); o.t = []; for (let k = 0; k < 14; k++) { T.stepOnly(30); const q = [T.state().day, +T.state().tod.toFixed(2)]; o.t.push(q); } o.act = M.active() && M.active().id; M.complete(); T.stepOnly(120); o.done = M.isDone(id); return o;
  }, id);
  ok(`${id}: מתחילה בערב שבת — אף רגע לא בתוך שבת`, r.st && r.act === id && r.done && r.t.every(([d, t]) => !isShabbat(d, t)), JSON.stringify([r.st, r.act, r.t[0], r.t.at(-1)]));
}
ok('בלי שגיאות', !errors.length, errors.slice(0, 3).join(' | ')); await browser.close(); server.close && server.close(); console.log(`${res.filter(Boolean).length}/${res.length}`); process.exit(res.every(Boolean) ? 0 : 1);
