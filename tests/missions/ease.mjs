// "נסה שוב" קל יותר: שלב של הסיפור שנכשל בגלל נזק או זמן — בניסיון הבא יותר זמן והמטען סובל יותר מכות.
// שימוש: node tests/missions/ease.mjs --dist=<בנייה>
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';
const opt = (k, d) => { const a = process.argv.find((x) => x.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : d; };
const s = await serve(opt('dist', 'dist'), 0);
const b = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
let bad = 0;
const ok = (n, c, i = '') => { if (!c) bad++; console.log(`${c ? '✓' : '✗'} ${n}${i ? ' — ' + i : ''}`); };
try {
  const p = await b.newPage({ viewport: { width: 320, height: 180 } }), errs = [];
  p.on('pageerror', (e) => errs.push(e.message));
  await p.goto(s.url + '?test=missions&nosave&nomenu&quality=low');
  await p.waitForFunction(() => ['ready', 'error'].includes(document.body.dataset.state), null, { timeout: 180000 });
  const r = await p.evaluate(() => {
    const T = window.__TC3D, M = T.api('missions'), P = T.api('player'), V = T.api('vehicles'), out = [];
    const sec = (t) => { const m = /(\d+):(\d\d)/.exec(t || ''); return m ? +m[1] * 60 + +m[2] : 0; };
    M.start('m28', { force: true, from: 0 }); T.step(120);
    for (let n = 0; n < 5; n++) {
      // אל האיסוף, ומשם לשלב הנסיעה
      for (let k = 0; k < 60 && !/%|\d:\d\d/.test((M.active() || {}).objective || ''); k++) {
        const a = M.active(); if (!a) break;
        if (a.need === 'foot' && P.vehicle()) P.exit(true); else if (a.need && a.needVid) P.enter(a.needVid, true);
        else if (a.target) { const v = P.vehicle(); if (v) V.teleport(v, { x: a.target.x, z: a.target.z, heading: 0 }); else P.teleport(a.target.x, a.target.z, 0); }
        T.step(20); if (/^F — /.test((M.active() || {}).objective || '')) T.input.tap('action'); T.step(40);
      }
      const a = M.active(); if (!a) { out.push({ n, dead: true }); break; }
      const t0 = sec(a.objective), vid = P.vehicle(); let hits = 0;
      while (hits < 60 && M.active()) { T.emit('vehicle:collision', { vid, other: 'building', impulse: 11, x: 0, z: 0 }); hits++; T.step(2); }
      out.push({ n, obj: a.objective, time: t0, hits });
      if (M.active()) break;
      T.step(30); M.trigger('interact'); T.input.tap('mission'); T.step(120);
      if (!M.active()) { M.start('m28', { force: true, from: 0 }); T.step(120); }
    }
    return out;
  });
  for (const q of r) console.log('   ', JSON.stringify(q));
  const h = r.map((q) => q.hits), t = r.map((q) => q.time);
  ok('כל ניסיון סובל יותר מכות מהקודם (עד שלוש הקלות)', h.length >= 4 && h[1] > h[0] && h[2] > h[1] && h[3] > h[2], h.join(' → '));
  // בניסיון השני guard.js מחזיר את הזמן שנשאר (fairLeft) — לא פחות; משם והלאה הזמן גדל
  ok('הזמן לא יורד, ובניסיונות הבאים גדל', t[1] >= t[0] - 3 && t[2] > t[0] && t[3] > t[2], t.join(' → '));
  ok('ההקלה נעצרת אחרי שלוש', h.length < 5 || h[4] === h[3], h.join(' → '));
  ok('בלי שגיאות', !errs.length, errs.slice(0, 2).join(' | '));
} finally { await b.close(); s.close && s.close(); }
console.log(bad ? `נכשלו ${bad}` : 'הכול עבר'); process.exit(bad ? 1 : 0);
