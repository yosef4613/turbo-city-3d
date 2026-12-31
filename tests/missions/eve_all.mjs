#!/usr/bin/env node
// כל הסיפור (m01–m42) מול שבת: כל משימה מתחילה ביום שישי ב-16:12, ב-17:12 וב-17:54, עוברים את כל השלבים שלה — ואף רגע לא בתוך שבת.
// עונה על השאלה אם צריך כלל שמשימה לא נפתחת בשעתיים שלפני שבת.
// שימוש: node tests/missions/eve_all.mjs --dist=<בנייה>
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
const ids = (process.argv.find((a) => a.startsWith('--only=')) || '--only=' + Array.from({ length: 42 }, (_, i) => 'm' + String(i + 1).padStart(2, '0')).join()).slice(7).split(','); let total = 0;
for (const id of ids) {
  const r = await ev((id) => {
    const T = window.__TC3D, M = T.api('missions'), C = T.api('core'), P = T.api('player'), out = [];
    for (const at of [16.2, 17.2, 17.9]) {
      if (M.active()) M.abort(); if (P.vehicle()) P.exit(true); P.teleport(1840, 1700, 0); T.stepOnly(30); M._comms.reset(); T.api('ui').closePhone();
      let d = T.state().day + 1; while (d % 7 !== 6) d++; C.setTime(at, d); M._comms.reset(); const o = { at, st: M.start(id, { force: true }), t: [], steps: 0 }, see = () => o.t.push([T.state().day, +T.state().tod.toFixed(3)]); see();
      for (let k = 0; k < 60 && !M.active(); k++) { T.stepOnly(10); see(); } /* מעבר מוחשך לפני המשימה (bridge.cut) */
      for (let k = 0; k < 400 && M.active() && M.active().id === id; k++) { const a = M.active().stepId; T.stepOnly(20); see(); if (k % 3 === 2) { M._comms.reset(); if (M.active() && M.active().stepId === a) { M.advance(); o.steps++; } T.stepOnly(5); see(); } }
      T.stepOnly(200); see(); o.done = M.isDone(id); out.push(o);
    } return out;
  }, id);
  const bad = r.flatMap((o) => o.t.filter(([d, t]) => isShabbat(d, t)).slice(0, 2).map((q) => [o.at, ...q])); total += r.reduce((n, o) => n + o.t.length, 0);
  ok(`${id}: אף רגע לא בתוך שבת`, r.every((o) => o.st && o.done && o.t.length > 3) && !bad.length, bad.length ? JSON.stringify(bad) : `${r.map((o) => `${o.steps} שלבים, עד יום ${o.t.at(-1)[0] % 7 || 7} ${o.t.at(-1)[1].toFixed(1)}`).join(' · ')}${r.every((o) => o.done) ? '' : ' — לא הושלמה'}`);
}
ok(`נדגמו ${total} רגעים`, total > ids.length * 20); ok('בלי שגיאות', !errors.length, errors.slice(0, 3).join(' | ')); await browser.close(); server.close && server.close(); console.log(`${res.filter(Boolean).length}/${res.length}`); process.exit(res.every(Boolean) ? 0 : 1);
