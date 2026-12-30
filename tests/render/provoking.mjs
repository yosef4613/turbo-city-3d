#!/usr/bin/env node
// r7-fast: משתני flat עם הקודקוד הראשון במקום האחרון (בלי שיידר גאומטריה ב-D3D11) — אותה תמונה רק אם הערך זהה בכל קודקודי המשולש.
// לכל משתנה flat נוסף עותק מוחלק, ופיקסל שבו הם שונים נצבע במגנטה (SwiftShader לא תומך בתוסף עצמו). במקומות של כל החומרים עם flat: הולכי רגל, חנות, בית השכן, בית הכנסת.
// ועוד: אף מאפיין של שלמים לא מנורמלים לא מגיע לכרטיס (הידור שני בציור הראשון).   node tests/render/provoking.mjs [--dist dir] [--shots dir]
import fs from 'node:fs';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';
const argv = process.argv.slice(2), arg = (k, d) => (argv.includes(k) ? argv[argv.indexOf(k) + 1] : d), SHOTS = arg('--shots', '');
const server = await serve(arg('--dist', process.env.TC3D_DIST || 'dist'), 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 640, height: 360 } }); page.setDefaultTimeout(240000);
let bad = 0; const ok = (n, c, d = '') => { console.log(`${c ? '✓' : '✗'} ${n}${d ? ' — ' + d : ''}`); if (!c) bad++; };
page.on('pageerror', (e) => ok('אין שגיאות', false, e.message));
// SABOTAGE=1 — הערך שונה בין קודקודים בכוונה: הבדיקה חייבת להיכשל
await page.addInitScript((SAB) => {
  const P = WebGL2RenderingContext.prototype, o = P.vertexAttribPointer; window.__ints = new Map();
  P.vertexAttribPointer = function (i, s, t, n, ...r) { if (!n && t !== 5126 && t !== 5131) window.__ints.set(`${t}x${s}`, (window.__ints.get(`${t}x${s}`) || 0) + 1); return o.call(this, i, s, t, n, ...r); };
  const u = P.useProgram; P.useProgram = function (p) { if (p) (window.__used || (window.__used = new Set())).add(p); return u.call(this, p); };
  const RX = /flat varying\s+(?:highp\s+)?(i?)vec(\d)\s+(\w+);/, ss = P.shaderSource;
  P.shaderSource = function (sh, src) {
    const m = RX.exec(src);
    if (m) {
      const [, , n, v] = m, i = src.lastIndexOf('}'), dec = `${m[0]}\nvarying highp vec${n} ${v}_sm;`;
      const end = this.getShaderParameter(sh, this.SHADER_TYPE) === this.VERTEX_SHADER ? `${v}_sm = vec${n}(${v})${SAB ? ' + float(gl_VertexID % 3)' : ''};` : `if (any(greaterThan(abs(${v}_sm - vec${n}(${v})), vec${n}(0.2)))) gl_FragColor = vec4(1.0, 0.0, 1.0, 1.0);`;
      src = src.slice(0, i).replace(m[0], dec) + end + '\n}' + src.slice(i + 1);
    }
    return ss.call(this, sh, src);
  };
}, !!process.env.SABOTAGE);
await page.goto(server.url + '?test&nosave&nomenu&rq=low&tod=12&seed=3');
await page.waitForFunction(() => document.body.dataset.state === 'ready');
// עד 5 פיקסלים: אינטרפולציה בקצה של משולש צר (בית הכנסת: 2 פיקסלים, ובנתונים עצמם אפס משולשים שונים מתוך 148 אלף).
// 0.2: ערכים שלמים עד ‎2^15 (הדגלים של ההולכים) מאבדים דיוק באינטרפולציה; הבדל אמיתי הוא לפחות 1
const cmp = async () => {
  const flat = await page.evaluate(() => { const T = window.__TC3D, gl = T.api('render').renderer().getContext(); window.__used = new Set(); T.stepOnly(1); return [...window.__used].filter((p) => gl.getAttachedShaders(p).some((s) => /_sm;/.test(gl.getShaderSource(s) || ''))).length; });
  const png = (await page.screenshot({ type: 'png' })).toString('base64');
  return page.evaluate(async ([png, flat]) => {
    const im = await createImageBitmap(await (await fetch('data:image/png;base64,' + png)).blob()), c = new OffscreenCanvas(im.width, im.height), g = c.getContext('2d'); g.drawImage(im, 0, 0);
    const b = g.getImageData(0, 0, im.width, im.height).data; let mag = 0, lit = 0; for (let i = 0; i < b.length; i += 4) { if (b[i] > 200 && b[i + 1] < 60 && b[i + 2] > 200) mag++; if (b[i] + b[i + 1] + b[i + 2] > 30) lit++; }
    return { mag, flat, lit: Math.round((400 * lit) / b.length) };
  }, [png, flat]);
};
const places = {
  'הולכי רגל במרכז': () => { const T = window.__TC3D; T.api('player').teleport(1874, 1767, 0); T.stepOnly(240); },
  'בית השכן מבחוץ': () => { const T = window.__TC3D, d = T.api('home').neighbor.poi().door; T.api('player').teleport(d.x + 6, d.z + 6, 0); T.stepOnly(200); },
  'בית השכן מבפנים': async () => { const T = window.__TC3D; await T.api('home').neighbor.enter(); for (let i = 0; i < 400 && !T.api('home').inside(); i++) { T.stepOnly(2); await new Promise((r) => setTimeout(r, 25)); } T.stepOnly(60); },
  'חנות מבפנים': async () => { const T = window.__TC3D; T.api('home').exit(); T.stepOnly(60); const I = T.api('city').inside(), d = I.doors().find((q) => q.brand === 'cafe'); T.api('player').teleport(d.x + d.nx * 2, d.z + d.nz * 2, 0); T.stepOnly(20); await I.enter('cafe'); for (let i = 0; i < 400 && I.state() !== 'in'; i++) { T.stepOnly(2); await new Promise((r) => setTimeout(r, 25)); } T.stepOnly(60); },
  'בית הכנסת מבפנים': async () => { const T = window.__TC3D, I = T.api('city').inside(); I.exit(); for (let i = 0; i < 300 && I.state() !== 'out'; i++) { T.stepOnly(2); await new Promise((r) => setTimeout(r, 15)); } const S = T.api('city').synagogue(), d = S.door(); T.api('player').teleport(d.x, d.z, 0); T.stepOnly(60); await S.enter(); for (let i = 0; i < 400 && S.state() !== 'in'; i++) { T.stepOnly(2); await new Promise((r) => setTimeout(r, 25)); } T.stepOnly(60); },
};
for (const [n, f] of Object.entries(places)) {
  try { await page.evaluate(f); const c = await cmp();
    ok(`${n}: הערך זהה בכל קודקודי המשולש`, c.flat > 0 && c.lit > 20 && c.mag <= 5, `${c.mag} פיקסלים שונים, ${c.flat} תוכניות flat, ${c.lit}% מואר`);
    if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await page.screenshot({ path: `${SHOTS}/${Object.keys(places).indexOf(n)}.jpg`, type: 'jpeg', quality: 70 }); }
  } catch (e) { ok(n, false, e.message.slice(0, 200)); }
}
const ints = await page.evaluate(() => [...window.__ints]);
ok('אין שלמים לא מנורמלים בקודקודים', !ints.length, ints.map((x) => x.join(' ×')).join(', '));
await browser.close(); await server.close();
console.log(bad ? `נכשלו ${bad}` : 'הכול עבר'); process.exit(bad ? 1 : 0);
