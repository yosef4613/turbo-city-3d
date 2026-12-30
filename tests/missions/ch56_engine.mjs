#!/usr/bin/env node
// מה שפרקים 5–6 צריכים מהמנוע: בלי משטרה במשימות חירום (וחזרה בכל יציאה), מעבר ליום הבא, וסצנות שלא נחתכות.
// שימוש: node tests/missions/ch56_engine.mjs --dist=/tmp/x
import path from 'node:path';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';
const dist = (process.argv.find((a) => a.startsWith('--dist=')) || '--dist=' + (process.env.TC3D_DIST || 'dist')).slice(7);
const srv = await serve(path.resolve(dist), 0);
const b = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 192, height: 108 } });
await p.goto(srv.url + '?test&rstill&nosave');
await p.waitForFunction(() => ['ready', 'error'].includes(document.body.dataset.state), null, { timeout: 120000 });
const r = await p.evaluate(async () => {
  const T = window.__TC3D, M = T.api('missions'), P = T.api('player'), C = T.api('police'), o = {};
  const st = (n) => T.stepOnly(n);
  // משטרה: כוכבים מצטברים רק כשהיא פעילה
  const works = () => { C.setWanted(1, 'test'); st(3); const w = C.wanted(); C.clear('test'); st(3); return w > 0; };
  for (const id of ['m01', 'm02', 'm03']) { M.start(id, { force: true }); st(5); M.complete(); st(5); } // אחרי ההדרכה, כמו בפרקים 5–6
  o['המשטרה פעילה לפני'] = works();
  M.start('m23', { force: true }); st(20); o['m23: בלי משטרה'] = !works();
  M.abort(); st(5); o['אחרי הפסקה — חזרה'] = works();
  M.start('m26', { force: true }); st(20); const off = !works(); M.complete(); st(5); o['m26: כבויה, ואחרי סיום חזרה'] = off && works();
  M.start('m23', { force: true }); st(20); M.fail('time'); st(5); o['אחרי כישלון — חזרה'] = works();
  M.start('m24', { force: true }); st(20); await T.save('t'); await T.load('t'); st(10); o['אחרי טעינה באמצע — חזרה'] = works();
  M.abort(); st(5);
  // מחר
  T.setTime(21.6); const d0 = T.state().day; M.start('m30', { force: true }); st(60 * 6); const s = T.state(); o['m30: בלילה של מחר'] = s.day === d0 + 1 && (s.tod > 20 || s.tod < 5); M.abort(); st(5);
  // נעילה תקועה משתחררת
  P.setControlEnabled(false); st(60 * 9); o['נעילה תקועה משתחררת'] = P.controlEnabled();
  return o;
});
let bad = 0;
for (const [k, v] of Object.entries(r)) { if (!v) bad++; console.log(`${v ? '✓' : '✗'} ${k}`); }
await b.close(); srv.close?.();
process.exit(bad ? 1 : 0);
