#!/usr/bin/env node
// שיידר החזיתות אחרי הוצאת הנגזרות מהענפים (city/facade_lean.js · liftGrad) מול הקודם, על אותו פריים בדיוק: מחליפים חומר ומציירים שוב.
//   node tests/city/facade_same.mjs [תיקיית בנייה] [--q low] [--shot תיקייה]
import fs from 'node:fs'; import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';
const av = process.argv.slice(2), arg = (k, d) => (av.includes(k) ? av[av.indexOf(k) + 1] : d), dir = av[0] && !av[0].startsWith('--') ? av[0] : 'dist', SHOT = arg('--shot', '');
const br = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] }), srv = await serve(dir, 0);
const p = await br.newPage({ viewport: { width: 640, height: 360 } }); p.setDefaultTimeout(600000);
const errs = []; p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text().slice(0, 300)); });
await p.goto(`${srv.url}?test&rstill&nomenu&nosave&rq=${arg('--q', 'low')}&seed=3`); await p.waitForFunction(() => document.body.dataset.state === 'ready');
let bad = 0, tot = 0;
const SPOTS = ['city_square', 'old_town_market', 'mall', 'port_containers', 'airport_terminal', 'hospital', 'promenade', 'synagogue', 'fortress', 'clock_tower', 'marina', 'hills_lookout'];
for (const tod of [13, 22]) for (const s of SPOTS) for (const back of [24, 90]) {
  const a = await p.evaluate(({ s, tod, back }) => {
    const T = window.__TC3D, W = T.api('world'), R = T.api('render'), sc = R.scene(), ren = R.renderer(), syn = s === 'synagogue' && T.api('city').synagogue(), q = syn ? syn.door() : W.poi(s); if (!q) return null;
    T.setTime(tod); T.api('player').teleport(q.x, q.z, 0); T.step(20);
    const y = W.heightAt(q.x + back, q.z + back * 0.7); R.setCameraOverride({ x: q.x + back, y: Math.max(y, W.heightAt(q.x, q.z)) + 3 + back * 0.12, z: q.z + back * 0.7, lx: q.x, ly: W.heightAt(q.x, q.z) + 6, lz: q.z, fov: 65 });
    let F = null; const use = []; sc.traverse((o) => { if (o.isMesh && !Array.isArray(o.material) && o.material && o.material.name === 'city-facade') { use.push(o); F ||= o.material; } });
    const other = (window.__other ||= T.api('city').facadeOther());
    T.render(); T.render();
    const c = ren.domElement, gl = ren.getContext(), w = c.width, h = c.height, grab = () => { ren.render(sc, R.camera()); const px = new Uint8Array(w * h * 4); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px); return px; };
    const own = use.map((o) => o.material); grab(); const A = grab(), sa = c.toDataURL('image/jpeg', 0.9); use.forEach((o) => { o.material = other; }); grab(); const B = grab(), sb = c.toDataURL('image/jpeg', 0.9);
    // כמה מהתמונה הן חזיתות: אותו חומר עם פליטה חזקה (visible לא עוזר — רמות הפירוט של העיר מחזירות אותו בכל ציור)
    other.emissive.setRGB(3, 0, 3); grab(); const E = grab(); other.emissive.setRGB(0, 0, 0); use.forEach((o, i) => { o.material = own[i]; });
    let n = 0, m = 0, u = 0; for (let k = 0; k < A.length; k += 4) { let d = 0, e = 0; for (let j = 0; j < 3; j++) { d = Math.max(d, Math.abs(A[k + j] - B[k + j])); e = Math.max(e, Math.abs(A[k + j] - E[k + j])); } if (d > 2) n++; if (d > m) m = d; if (e > 6) u++; }
    return { n, m, u, total: w * h, sa, sb };
  }, { s, tod, back });
  if (!a) continue; tot += a.u; const ok = a.n <= a.total * 0.0002; if (!ok) bad++;
  console.log(`${ok ? '✓' : '✗'} ${s} ${tod}:00 ${back} מ' — ${a.n} פיקסלים שונים (מרבי ${a.m}); החזיתות מכסות ${a.u} מתוך ${a.total}`);
  if (SHOT) { fs.mkdirSync(SHOT, { recursive: true }); fs.writeFileSync(`${SHOT}/${s}_${tod}_${back}_a.jpg`, Buffer.from(a.sa.split(',')[1], 'base64')); fs.writeFileSync(`${SHOT}/${s}_${tod}_${back}_b.jpg`, Buffer.from(a.sb.split(',')[1], 'base64')); }
}
if (tot < 100000) { bad++; console.log('✗ כמעט אין חזיתות בתמונות'); }
if (errs.length) { bad++; console.log('✗ שגיאות', errs.slice(0, 3)); }
await br.close(); console.log(bad ? `נכשלו ${bad}` : 'הכול עבר'); process.exit(bad ? 1 : 0);
