// הכניסות לקניון (הבעלים, 23.12: "אני לא מצליח להיכנס לקניון… באמצע משימה, ואין אפילו שילוט לכניסה"): דלת ושלט בכל צד של הבניין,
// והכניסה עובדת גם באמצע משימה. מכל צד: הולכים במקשים מ-12 מ' → הדלת נפתחת → בפנים → יוצאים → עומדים מול אותה דלת.
//   node tests/mall/gates.mjs [--no-build] [--shots=<תיקייה>]   (TC3D_DIST=<build>)
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';
const shots = (process.argv.find((a) => a.startsWith('--shots=')) || '').slice(8);
const server = await serve(process.env.TC3D_DIST || 'dist', 0);
const b = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 1280, height: 720 } }); p.setDefaultTimeout(240000);
let bad = 0; const errs = [];
const ok = (t, c, x = '') => { console.log((c ? '✓ ' : '✗ ') + t + (x ? ' — ' + x : '')); if (!c) bad++; };
p.on('pageerror', (e) => errs.push(e.message));
await p.goto(server.url + '?test&nosave&nomenu&quality=low&tod=12');
await p.waitForFunction(() => ['ready', 'error'].includes(document.body.dataset.state));
const shot = async (n) => { if (!shots) return; await p.evaluate(() => { const T = window.__TC3D; T.step(2); T.render && T.render(); }); await p.waitForTimeout(250); await p.screenshot({ path: `${shots}/${n}.png` }); };
const n = await p.evaluate(() => {
  const T = window.__TC3D, P = T.api('player'); T.api('traffic').setDensity(0);
  if (P.mode() === 'drive') { P.exit(); T.step(40); }
  T.api('missions').start('m03', { force: true }); T.step(60);
  return T.api('city').mall().gates().length;
});
ok('דלת בכל צד של הקניון', n === 4, String(n));
for (let i = 0; i < n; i++) {
  await p.evaluate((i) => {
    const T = window.__TC3D, P = T.api('player'), g = T.api('city').mall().gates()[i];
    let h = Math.atan2(-g.out[0], g.out[1]); if (h < 0) h += Math.PI * 2;
    P.teleport(g.x + g.out[0] * 12, g.z + g.out[1] * 12, h); T.step(40);
  }, i);
  await shot('gate' + i);
  const r = await p.evaluate((i) => {
    const T = window.__TC3D, m = T.api('city').mall(); let open = 0, k = 0;
    T.input.hold('up'); for (; k < 700 && m.state() === 'out'; k += 4) { T.step(4); open = Math.max(open, m.gates()[i].open || 0); } T.input.release('up');
    const a = T.api('missions').active(); return { state: m.state(), open, sec: +(k / 60).toFixed(1), mission: a && a.id };
  }, i);
  ok(`צד ${i}: נכנסים בהליכה באמצע משימה`, r.state !== 'out' && r.mission === 'm03' && r.open > 0.9, JSON.stringify(r));
  await p.waitForFunction(() => { const T = window.__TC3D; T.step(1); return T.api('city').mall().inside(); }, null, { timeout: 120000, polling: 200 });
  const out = await p.evaluate((i) => {
    const T = window.__TC3D, m = T.api('city').mall(), g = m.gates()[i], P = T.api('player');
    T.step(20); m.exit(); T.step(30); const q = P.position(); const f = (q.x - g.x) * g.out[0] + (q.z - g.z) * g.out[1];
    return { state: m.state(), front: +f.toFixed(1), d: +Math.hypot(q.x - g.x, q.z - g.z).toFixed(1), ctl: P.controlEnabled ? P.controlEnabled() : null };
  }, i);
  ok(`צד ${i}: יוצאים מאותה דלת`, out.state === 'out' && out.front > 0.5 && out.d < 4 && out.ctl !== false, JSON.stringify(out));
}
ok('אין שגיאות בדף', errs.length === 0, errs.slice(0, 3).join(' | '));
await b.close(); console.log(bad ? `✗ ${bad} נכשלו` : '✓ הכול עבר'); process.exit(bad ? 1 : 0);
