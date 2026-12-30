// m13: הרכב האפור לא נעלם מול העיניים כשהמשימה נגמרת — הוא חונה, ומוסר כשמתרחקים. ויוני לא עומד בתוך רכב.
// שימוש: node tests/missions/parked.mjs --dist=<בנייה> [--shots=<תיקייה>]
import fs from 'node:fs';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';
const opt = (k, d) => { const a = process.argv.find((x) => x.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : d; };
const SHOTS = opt('shots', null); if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
const s = await serve(opt('dist', process.env.TC3D_DIST || 'dist'), 0);
const b = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
let bad = 0;
const ok = (n, c, i = '') => { if (!c) bad++; console.log(`${c ? '✓' : '✗'} ${n}${i ? ' — ' + i : ''}`); };
try {
  const p = await b.newPage({ viewport: { width: 960, height: 540 } }), errs = [];
  p.on('pageerror', (e) => errs.push(e.message));
  await p.goto(s.url + '?test&nosave&nomenu&quality=low&tod=12');
  await p.waitForFunction(() => ['ready', 'error'].includes(document.body.dataset.state), null, { timeout: 180000 });
  const r = await p.evaluate(async () => {
    const T = window.__TC3D, M = T.api('missions'), P = T.api('player'), V = T.api('vehicles'), N = T.api('npc'), o = {};
    T.api('traffic').setDensity(0); T.api('police').setEnabled(false);
    M.start('m02', { force: true }); T.step(5); M.complete(); T.step(60);
    if (P.vehicle()) P.exit(true); T.step(20);
    const before = new Set(V.list().map((v) => v.id));
    M.start('m13', { force: true, from: 1 }); T.step(120);
    const mine = V.list().filter((v) => !before.has(v.id)); o.cars = mine.map((v) => v.type);
    const p0 = P.position(), g = mine.sort((a, c) => Math.hypot(a.x - p0.x, a.z - p0.z) - Math.hypot(c.x - p0.x, c.z - p0.z))[0]; if (!g) return { why: 'אין רכב' };
    // יוסף ליד דלת הנהג, מכל הצדדים; יוני בא אחריו
    N.companion({ with: true }); const inside = []; const sp = V.spec(g.type), c = Math.cos(g.heading), q = Math.sin(g.heading);
    for (const [a, l] of [[-1.5, 0.4], [1.5, 0.4], [0, 3], [0, -3]]) for (const h of [0, 1.57, 3.14, -1.57]) {
      P.teleport(g.x + c * a + q * l, g.z + q * a - c * l, g.heading + h); for (let i = 0; i < 30; i++) T.step(10); await new Promise((z) => setTimeout(z, 5));
      const y = N.get('yoni'), v = V.get(g.id); if (!y || !v) continue; const dx = y.x - v.x, dz = y.z - v.z, A = dx * Math.cos(v.heading) + dz * Math.sin(v.heading), L = dx * Math.sin(v.heading) - dz * Math.cos(v.heading); o.seen = (o.seen || 0) + 1;
      if (Math.abs(A) < sp.w / 2 && Math.abs(L) < sp.len / 2) inside.push([a, l, h, +A.toFixed(1), +L.toFixed(1)]);
    }
    o.inside = inside; const v1 = V.get(g.id); P.teleport(v1.x + 3, v1.z + 3, 0); T.step(20);
    M.complete(); T.step(120); o.stay = !!V.get(g.id); o.done = M.isDone('m13');
    P.teleport(v1.x + 170, v1.z, 0); T.step(120); o.gone = !V.get(g.id); return o;
  });
  console.log('   ', JSON.stringify(r));
  ok('בסיום המשימה הרכב נשאר במקום', r.done && r.stay);
  ok('כשמתרחקים — הוא מוסר', r.gone);
  ok('יוני לא עומד בתוך הרכב', r.seen > 8 && !r.inside.length, `${r.seen} מצבים, בתוך הרכב ${r.inside && r.inside.length}`);
  ok('בלי שגיאות', !errs.length, errs.slice(0, 2).join(' | '));
} finally { await b.close(); s.close && s.close(); }
console.log(bad ? `נכשלו ${bad}` : 'הכול עבר'); process.exit(bad ? 1 : 0);
