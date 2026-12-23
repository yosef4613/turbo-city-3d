#!/usr/bin/env node
// רשת מופעים בלי instanceColor שנולדת באמצע המשחק ומצוירת לראשונה לפני הסריקה — חייבת לצאת בצבע שלה ולא שחורה (דיווח של מכונה 52).
// גם אחרי עוד פריימים, וגם כשהציור הראשון שלה הוא במעבר הצל. צריך dist בנוי. node tests/render/late_instances.mjs
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';

const server = await serve(process.env.TC3D_DIST || 'dist', 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
let bad = 0;
for (const q of ['low', 'high']) {
  const page = await browser.newPage({ viewport: { width: 160, height: 90 } });
  page.setDefaultTimeout(300000);
  await page.goto(server.url + `?test&rstill&nosave&tod=12&rq=${q}`);
  await page.waitForFunction(() => document.body.dataset.state === 'ready');
  const r = await page.evaluate(() => {
    const T = window.__TC3D, R = T.api('render'), sc = R.scene(), cam = R.camera(), ren = R.renderer();
    // בלוק אדום מופעים בחזית המצלמה; מחוץ לזמן של הסריקה (כל 20 פריימים)
    let donor; sc.traverse((o) => { if (!donor && o.isInstancedMesh && o.instanceMatrix) donor = o; });
    let box; sc.traverse((o) => { if (!box && o.isMesh && !o.isInstancedMesh && !o.isSkinnedMesh && o.material.isMeshStandardMaterial) box = o; });
    T.render();
    const M4 = donor.matrixWorld.constructor, G = box.geometry.constructor, BA = box.geometry.attributes.position.constructor;
    const g = box.geometry.clone(); for (const k of Object.keys(g.attributes)) g.deleteAttribute(k); g.setIndex(null); g.clearGroups(); g.setDrawRange(0, Infinity);
    g.boundingBox = null; g.boundingSphere = null;
    g.setAttribute('position', donor.geometry.attributes.position.clone()); g.deleteAttribute('position');
    const P = new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, -1, 0, 1, 1, 0, -1, 1, 0]), N = new Float32Array(18); for (let i = 2; i < 18; i += 3) N[i] = 1;
    const proto = Object.getPrototypeOf(BA) === Object ? BA : BA;
    g.setAttribute('position', new proto(P, 3)); g.setAttribute('normal', new proto(N, 3));
    const Std = box.material.constructor, m = new Std({ color: 0x000000, emissive: 0xff0000, side: 2 });
    m.fog = false; m.color.set(0xff0000);
    const o = new donor.constructor(g, m, 1);
    o.setMatrixAt(0, new M4().makeScale(3, 3, 1)); o.frustumCulled = false; o.castShadow = true;
    o.position.copy(cam.position).add(cam.getWorldDirection(cam.position.clone()).multiplyScalar(4)); o.quaternion.copy(cam.quaternion);
    o.material.emissive.set(0x000000);
    sc.add(o);
    const px = () => { T.render(); const c = document.createElement('canvas'); c.width = 9; c.height = 9; const x = c.getContext('2d'); const s = R.canvas(); x.drawImage(s, s.width / 2 - 4, s.height / 2 - 4, 9, 9, 0, 0, 9, 9); return [...x.getImageData(4, 4, 1, 1).data].slice(0, 3); };
    const out = []; for (let i = 0; i < 5; i++) out.push(px());
    return { out, hasColor: !!o.instanceColor };
  });
  const last = r.out.at(-1), ok = last[0] > 60 && last[0] > last[1] * 2;
  if (!ok) bad++;
  console.log(`${ok ? '✓' : '✗'} ${q}: רשת מופעים שנולדה באמצע — אדומה (לא שחורה) — ${JSON.stringify(r)}`);
  await page.close();
}
await browser.close(); await server.close();
console.log(bad ? 'נכשל' : 'הכול עבר'); process.exit(bad ? 1 : 0);
