#!/usr/bin/env node
// המעברים בין משימות 20–30: אחרי כל משימה הבאה מגיעה לבד (chain / שיחה שעונים לה ב-G), במקום, בשעה וביום הנכונים.
// שימוש: node tests/missions/ch56_bridges.mjs --dist=/tmp/x
import path from 'node:path';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';
const dist = (process.argv.find((a) => a.startsWith('--dist=')) || '--dist=' + (process.env.TC3D_DIST || 'dist')).slice(7);
const srv = await serve(path.resolve(dist), 0);
const b = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 192, height: 108 } });
const errors = [];
p.on('pageerror', (e) => errors.push(e.message));
await p.goto(srv.url + '?test&rstill&nosave&flow');
await p.waitForFunction(() => ['ready', 'error'].includes(document.body.dataset.state), null, { timeout: 120000 });
await p.evaluate(async () => {
  const T = window.__TC3D, M = T.api('missions'), pad = (i) => 'm' + String(i).padStart(2, '0');
  for (let i = 1; i <= 20; i++) { M.start(pad(i), { force: true, cut: true }); T.stepOnly(2); M.complete(); T.stepOnly(2); }
  await T.save('br'); await T.load('br'); T.stepOnly(5); // מרוקן את תור הדיבור: שורות של משימות שדילגנו עליהן בשנייה
});
// משימות ביניים ברצף (הבית, המוסך) — לא שלנו
const EXPECT = { m21: [{ x: 2278, z: 1570 }, 13, 18, 'car'], m22: [null, 19, 24], m23: [null, 19, 24], m24: [null, 19, 24], m25: ['garage_turbo', 19, 24, 'car'], m26: ['archive', 11, 14, 'car'], m27: [{ x: 2703, z: 2669 }, 7, 11, 'car'], m28: ['airport_terminal', 20, 24, 'car'], m29: ['radio_station', 17, 20, 'car'], m30: ['city_square', 20, 24] };
let bad = 0;
for (let i = 21; i <= 30; i++) {
  const id = 'm' + i, [at, h0, h1, car] = EXPECT[id];
  const r = await p.evaluate(async ({ id, at }) => {
    const T = window.__TC3D, M = T.api('missions'), P = T.api('player'), W = T.api('world');
    let sec = 0, ans = 0; const between = [];
    for (; sec < 150; sec++) {
      T.stepOnly(60);
      const a = M.active();
      if (a && a.id === id) break;
      if (a) { between.push(a.id); M.complete(); continue; }
      const av = M.available().filter((x) => x.kind === 'story');
      if (av.length && !/^m\d\d$/.test(av[0].id)) { between.push(av[0].id); M.start(av[0].id, { force: true }); T.stepOnly(3); M.complete(); sec = 0; continue; }
      if (sec > 4 && sec % 8 === 0) { T.input.tap('mission'); ans++; T.stepOnly(2); }
    }
    T.stepOnly(200);
    const a = M.active(), q = P.position(), g = at && (typeof at === 'string' ? W.poi(at) : at), s = T.state();
    const o = { ok: !!a && a.id === id, sec, ans, between, tod: s.tod, day: s.day, d: g ? Math.round(Math.hypot(g.x - q.x, g.z - q.z)) : null, car: !!P.vehicle() };
    if (o.ok) { M.complete(); T.stepOnly(2); await T.save('br'); await T.load('br'); T.stepOnly(30); }
    return o;
  }, { id, at });
  const why = [];
  if (!r.ok) why.push('לא התחילה');
  if (!(r.tod >= h0 && r.tod <= h1)) why.push('שעה ' + (+r.tod).toFixed(1));
  if (at && r.d > 140) why.push('רחוק ' + r.d);
  if (car && !r.car) why.push('בלי רכב');
  if (why.length) bad++;
  console.log(`${why.length ? '✗' : '✓'} ${id}: אחרי ${r.sec} שנ' · יום ${r.day} ${(+r.tod).toFixed(1)}${r.d != null ? ` · ${r.d} מ' מ-${typeof at === 'string' ? at : 'נקודת ההתחלה'}` : ''}${r.car ? ' · ברכב' : ''}${r.between.length ? ' · לפניה: ' + r.between.join(',') : ''} ${why.join(', ')}`);
}
if (errors.length) { bad++; console.log('✗ שגיאות: ' + errors.slice(0, 3).join(' | ')); }
await b.close(); srv.close?.();
process.exit(bad ? 1 : 0);
