#!/usr/bin/env node
// עמידות הבמות של פרקים 5–6: כל שלב נכנס, רץ, ויוצא–נכנס שוב באמצע (שמירה וטעינה, ואז המשך) — בלי שגיאות, בלי שליטה נעולה ובלי עצמים שנשארים.
// שימוש: node tests/missions/ch56_restart.mjs --dist=/tmp/x [--ids=m21,m22]
import path from 'node:path';
import fs from 'node:fs';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';
const opt = (k, d) => (process.argv.find((a) => a.startsWith(`--${k}=`)) || `--${k}=${d}`).slice(k.length + 3);
const ids = opt('ids', 'm21,m22,m23,m24,m25,m26,m27,m28,m29,m30').split(',');
const N = {};
for (const f of ['ch5', 'ch6']) { const d = JSON.parse(fs.readFileSync(new URL(`../../data/story/missions_${f}.json`, import.meta.url), 'utf8')); for (const m of d.missions || d) N[m.id] = m.steps.length; }
const srv = await serve(path.resolve(opt('dist', process.env.TC3D_DIST || 'dist')), 0);
const b = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 192, height: 108 } });
const errors = [];
p.on('pageerror', (e) => errors.push(e.message));
p.on('console', (m) => { if (/\[missions\]|במה/.test(m.text()) && /warn|error/.test(m.type())) errors.push(m.text().slice(0, 200)); });
await p.goto(srv.url + '?test&rstill&nosave');
await p.waitForFunction(() => ['ready', 'error'].includes(document.body.dataset.state), null, { timeout: 120000 });
let bad = 0;
for (const id of ids) {
  const r = await p.evaluate(async ([id, n]) => {
    const T = window.__TC3D, M = T.api('missions'), P = T.api('player'), out = [];
    const count = () => { let n = 0; T.api('render').scene().traverse(() => n++); return n; };
    const go = (n) => { for (let i = 0; i < n; i += 30) { const a = M.active(); if (a && a.target && i % 60 === 0) { if (P.vehicle() && a.need === 'foot') P.exit(true); if (!P.vehicle()) P.teleport(a.target.x, a.target.z, 0); } if (a && /^F — /.test(a.objective || '')) M.trigger('interact'); T.stepOnly(30); } };
    for (let k = 0; k < n; k++) {
      if (!M.start(id, { force: true, cut: true, from: k })) break;
      T.stepOnly(10);
      const a0 = M.active();
      if (!a0 || a0.id !== id || (a0.index != null && a0.index !== k)) { M.abort(); T.stepOnly(10); break; }
      go(240);
      const mid = M.active(), one = [], left = [];
      const at = P.position();
      for (let q = 0; q < 3; q++) {
        await T.save('rs'); await T.load('rs'); T.stepOnly(20);
        if (!P.controlEnabled()) one.push('נעול אחרי טעינה');
        T.input.tap('mission'); T.stepOnly(20);
        if (!M.active()) M.start(id, { force: true, cut: true, from: k });
        go(120);
        // כמה נשאר אחרי הפסקה מלאה, תמיד מאותו מקום: סבב שלישי מול הראשון
        M.abort(); if (P.vehicle()) P.exit(true); P.teleport(at.x, at.z, 0); T.stepOnly(90);
        if (!P.controlEnabled()) one.push('נעול אחרי הפסקה');
        left.push(count());
        if (q < 2) { M.start(id, { force: true, cut: true, from: k }); T.stepOnly(30); }
      }
      const grow = left[2] - left[1];
      if (grow > 25 && left[1] - left[0] > 25) one.push('נשארו עצמים: ' + left.join('→'));
      out.push({ k, step: mid ? mid.stepId + '/' + (mid.phase || '') : '-', why: [...one], grow });
    }
    return { out, sys: Object.entries(T.errors()).filter(([, v]) => v && v.length).map(([k, v]) => k + ': ' + v.slice(-2).map((x) => x.phase + ' ' + x.error).join('; ')) };
  }, [id, N[id]]);
  for (const x of r.out) { if (x.why.length) bad++; console.log(`${x.why.length ? '✗' : '✓'} ${id}[${x.k}] ${x.step} · עצמים ${x.grow >= 0 ? '+' : ''}${x.grow} ${x.why.join(', ')}`); }
  if (r.sys.length) { bad++; console.log(`✗ ${id} שגיאות מערכת: ${r.sys.join(' | ')}`); }
}
if (errors.length) { bad++; console.log('✗ קונסול: ' + [...new Set(errors)].slice(0, 6).join(' | ')); }
console.log(bad ? `${bad} נכשלו` : 'הכול עבר');
await b.close(); srv.close?.();
process.exit(bad ? 1 : 0);
