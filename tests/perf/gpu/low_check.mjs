#!/usr/bin/env node
// הוכחה שהחיסכון ב-low (r4-low) לא משנה את התמונה: בכל נקודה אותו מצב בדיוק (אותו רגע, אותן דמויות) מצויר פעמיים ישר
// ב-renderer, בלי צעד סימולציה ביניהם — פעם הכול כמו קודם ופעם עם החיסכון — וכל הפיקסלים מושווים. הצפוי: 0 (עד TOL).
// מה מתחלף: הסתרה מאחורי בניינים, ציוני דרך ושלטים (city: occlusion, static_cull), תפאורה לפי טריז הראייה (גם
// בצל — המפה מצוירת מחדש בכל פעם; הצמחייה מסוננת ב-world/vegetation.js ולא נבדקת כאן), רשת המים והסדר שלה. ‏--only occl|water — רק אחד מהם; --only noise — אותו ציור פעמיים (הרעש של הכלי עצמו).
// node tests/perf/gpu/low_check.mjs [--n 200] [--seed 1] [--tod 12] [--size 1280x720] [--q high — בלי ההשתקפות במים: היא מתעדכנת לסירוגין] [--out dir] ‏· TC3D_DIST — בנייה אחרת
// ‏--box x0,z0,x1,z1 — רק באזור הזה (הנמל ושדה התעופה: 1000,2500,2300,3600).
// הנקודות: אקראיות (זרע קבוע) על כבישי העיר, בגובה של מצלמת מרדף (1.6–9 מ'), וחלק מגבוה (עד 45 מ'); כיוון, הטיה ושדה ראייה אקראיים.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../../tools/serve.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const argv = process.argv.slice(2);
const arg = (k, d) => { const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : d; };
const ONLY = arg('--only', '');
const N = Number(arg('--n', 200)), SEED = Number(arg('--seed', 1)), TOD = arg('--tod', '12'), OUT = arg('--out', null);
const [vw, vh] = arg('--size', '1280x720').split('x').map(Number);
if (OUT) fs.mkdirSync(OUT, { recursive: true });
const server = await serve(process.env.TC3D_DIST || path.join(ROOT, 'dist'), 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: vw, height: vh } });
page.setDefaultTimeout(1800000);
page.on('pageerror', (e) => console.log('שגיאה:', e.message));
await page.goto(`${server.url}?test&nosave&rstill&rweak=1&rsoft=0&tod=${TOD}${arg('--q', '') ? '&wrefl=off&rq=' + arg('--q', '') : ''}`);
await page.waitForFunction(() => document.body.dataset.state === 'ready');
const TOL = 6; // פיקסל בודד — סדק בתפר בין שני קירות של הבניין הקרוב (היה שם גם קודם: ראו דרכו מה שמאחור)
let over = 0, bad = 0, maxBad = 0, c0 = 0, c1 = 0, t0 = 0, t1 = 0, ms = 0, worst = [];
const BATCH = 10;
for (let b = 0; b < N; b += BATCH) {
  const rs = await page.evaluate(({ b, n, SEED, want, only, BOX }) => {
    const T = window.__TC3D, R = T.api('render'), W = T.api('world'), C = T.api('city'), step = T.stepOnly || T.step;
    const ren = R.renderer(), gl = ren.getContext(), sc = R.scene(), cam = R.camera(), root = sc.children.find((o) => o.name === 'city'), O = root.userData.occl;
    const w = ren.domElement.width, h = ren.domElement.height;
    let s = (SEED * 7919 + b * 104729) >>> 0; const rnd = () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
    const out = [];
    for (let i = 0; i < n; i++) {
      let p = null; for (let k = 0; k < 60 && !p; k++) p = C.nearestRoad(BOX[0] + rnd() * (BOX[2] - BOX[0]), BOX[1] + rnd() * (BOX[3] - BOX[1]), 60);
      if (!p) continue;
      const high = rnd() < 0.15, y = Math.max(0, W.raycastGround(p.x, p.z)) + (high ? 10 + rnd() * 35 : 1.6 + rnd() * rnd() * 7.4);
      const a = rnd() * 6.2832, dy = (rnd() - 0.6) * (high ? 40 : 25), x = p.x + (rnd() - 0.5) * 10, z = p.z + (rnd() - 0.5) * 10, fov = 50 + rnd() * 28;
      R.setCameraOverride({ x, y, z, lx: x + Math.sin(a) * 50, ly: y + dy, lz: z - Math.cos(a) * 50, fov });
      step(1); T.render();
      const au = ren.shadowMap.autoUpdate; ren.shadowMap.autoUpdate = false;
      const wm = sc.getObjectByName('render:water'), wr = { ...wm.geometry.drawRange }, wl = wm.layers.mask, full = wm.geometry.userData.full;
      const has = (k) => !only || only === k;
      const draw = (on) => {
        if (has('occl')) O.set(on);
        if (has('water')) { wm.userData.first = !on; if (on || !full) { wm.geometry.setDrawRange(wr.start, wr.count); wm.layers.mask = wl; } else { wm.geometry.setDrawRange(0, full); wm.layers.mask = wl | 1; } }
        ren.shadowMap.needsUpdate = true; ren.info.reset(); ren.render(sc, cam); const px = new Uint8Array(w * h * 4); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px); return { px, calls: ren.info.render.calls, tris: ren.info.render.triangles, url: null }; };
      draw(true); const A = draw(only === 'noise'), B = draw(true);
      let d = 0, m = 0; for (let k = 0; k < A.px.length; k += 4) { const q = Math.max(Math.abs(A.px[k] - B.px[k]), Math.abs(A.px[k + 1] - B.px[k + 1]), Math.abs(A.px[k + 2] - B.px[k + 2])); if (q) { d++; if (q > m) m = q; } }
      const rec = { x: +x.toFixed(1), y: +y.toFixed(1), z: +z.toFixed(1), a: +a.toFixed(3), dy: +dy.toFixed(1), fov: +fov.toFixed(1), d, m, c0: A.calls, c1: B.calls, t0: A.tris, t1: B.tris };
      if (d && want) { // תמונה בלי / עם
        const url = (px) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'), I = g.createImageData(w, h); for (let r = 0; r < h; r++) I.data.set(px.subarray((h - 1 - r) * w * 4, (h - r) * w * 4), r * w * 4); g.putImageData(I, 0, 0); return c.toDataURL('image/png'); };
        rec.a0 = url(A.px); rec.b0 = url(B.px);
      }
      ren.shadowMap.autoUpdate = au;
      out.push(rec);
    }
    return { out, st: O.stats };
  }, { b, n: Math.min(BATCH, N - b), SEED, want: !!OUT, only: ONLY, BOX: arg('--box', '200,200,3800,3800').split(',').map(Number) });
  for (const r of rs.out) {
    c0 += r.c0; c1 += r.c1; t0 += r.t0; t1 += r.t1; ms++;
    if (r.d) { bad++; if (r.d > TOL) over++; maxBad = Math.max(maxBad, r.d); worst.push(r); if (OUT) { const n = `bad_${ms}`; for (const k of ['a', 'b']) fs.writeFileSync(path.join(OUT, `${n}_${k}.png`), Buffer.from(r[k + '0'].split(',')[1], 'base64')); } delete r.a0; delete r.b0; console.log('שונה', ms, JSON.stringify(r)); }
  }
  if (!b) console.log('הקירות החוסמים:', JSON.stringify(rs.st));
}
console.log(`${ms} נקודות: עם הבדל ${bad}, מעל ${TOL} פיקסלים ${over} (הגרועה ${maxBad} פיקסלים) · קריאות ${(c0 / ms).toFixed(1)} → ${(c1 / ms).toFixed(1)} · משולשים ${(t0 / ms / 1000).toFixed(0)}k → ${(t1 / ms / 1000).toFixed(0)}k`);
await browser.close(); await server.close();
process.exitCode = over ? 1 : 0;
