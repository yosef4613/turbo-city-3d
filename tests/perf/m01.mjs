#!/usr/bin/env node
// מסלול המשימה הראשונה (m01) — מה שהבעלים באמת משחק: יוסף ברגל ליד הטרמינל של שדה התעופה (מטוסים, שרוולים, שלטים,
// לוח יציאות, זאב והטנדר), ואחר כך נסיעה עד המוסך (garage_turbo) בעיר העתיקה. בגודל המסך של הבעלים: 1280×720 CSS
// ב-dpr 1.5 (מסך 1920×1080 בהגדלה של 150%), low (ברירת המחדל במחשב החלש), בוקר (08:00 — כמו המשימה).
// בכל נקודה: קריאות ציור ומשולשים (הפריים הכבד, כולל מעבר הצל) — סה"כ / ראשי / צל, ולפי קבוצה; גודל הקנבס.
// node tests/perf/m01.mjs [--json <file>] [--step <m>] [--groups] · ‏TC3D_DIST — בנייה אחרת (לפני/אחרי)
// משמש גם את שער הביצועים (gate.mjs --m01): runM01(browser, url) מחזיר את התוצאות.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
export const M01_VIEW = { width: 1280, height: 720, dpr: 1.5 };

export async function runM01(browser, url, { step = 150, groups = false, tod = 8 } = {}) {
  const page = await browser.newPage({ viewport: { width: M01_VIEW.width, height: M01_VIEW.height }, deviceScaleFactor: M01_VIEW.dpr });
  const errs = [];
  page.on('pageerror', (e) => errs.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text().slice(0, 200)); });
  await page.goto(url + `?test&rq=low&tod=${tod}`);
  await page.waitForFunction(() => document.body.dataset.state === 'ready', null, { timeout: 300000 });
  const r = await page.evaluate(async ({ step, groups }) => {
    const T = window.__TC3D; const R = T.api('render'); const W = T.api('world'); const C = T.api('city');
    const P = T.api('player'); const V = T.api('vehicles'); const M = T.api('missions');
    const ren = R.renderer();
    // מונה קריאות לפי מעבר וקבוצה (עטיפה של renderBufferDirect; בצל scene = null)
    const orig = ren.renderBufferDirect.bind(ren);
    let rec = null;
    const grp = (o) => { let x = o; const p = []; while (x && x.parent && x.parent.type !== 'Scene') { p.push(x.name || x.type); x = x.parent; } p.push(x ? (x.name || x.type) : '?'); return p.reverse().slice(0, 2).join('/').replace(/[-_]?\d[\d_-]*$/, ''); };
    ren.renderBufferDirect = function (camera, scene, geometry, material, object, group) {
      if (rec) {
        const k = (scene ? 'main ' : 'shadow ') + grp(object).replace(/-\d+.*$/, '');
        const e = rec[k] || (rec[k] = [0, 0]);
        e[0]++;
        const idx = geometry.index, cnt = idx ? idx.count : geometry.attributes.position ? geometry.attributes.position.count : 0;
        e[1] += Math.round((group ? group.count : Math.min(cnt, geometry.drawRange.count)) / 3) * (object.isInstancedMesh ? object.count : 1);
      }
      return orig(camera, scene, geometry, material, object, group);
    };
    const measure = () => {
      let best = null;
      for (let i = 0; i < 2; i++) {
        rec = {};
        T.render();
        const s = R.stats();
        if (!best || s.calls > best.calls) best = { calls: s.calls, tris: s.triangles, rec };
      }
      rec = null;
      const rows = Object.entries(best.rec);
      const sum = (p) => rows.filter(([k]) => k.startsWith(p)).reduce((a, [, v]) => [a[0] + v[0], a[1] + v[1]], [0, 0]);
      const out = { calls: best.calls, tris: best.tris, main: sum('main')[0], shadow: sum('shadow')[0] };
      if (groups) out.by = rows.sort((a, b) => b[1][0] - a[1][0]).slice(0, 14).map(([k, v]) => `${k}:${v[0]}`).join(' ');
      return out;
    };
    const canvas = { w: ren.domElement.width, h: ren.domElement.height, pr: ren.getPixelRatio() };
    const term = W.poi('airport_terminal'), gar = W.poi('garage_turbo');
    // המשימה עצמה: זאב, הטנדר, הסימונים (כמו במשחק)
    try { M.start('m01'); } catch (e) { /* בלי משימה — ממשיכים */ }
    T.step(30);
    if (P.mode() === 'drive') { P.exit(); T.step(150); }
    const points = [];
    // 1) ברגל ליד הטרמינל — 4 כיווני מבט (המצלמה מאחורי יוסף)
    const tn = C.nearestRoad(term.x, term.z, 200) || term;
    for (const [i, hd] of [0, Math.PI / 2, Math.PI, Math.PI * 1.5].entries()) {
      P.teleport(term.x + 0, term.z + 25, hd);
      T.step(45);
      points.push({ at: 'טרמינל ברגל ' + ['צפון', 'מזרח', 'דרום', 'מערב'][i], d: 0, ...measure() });
    }
    // 2) נכנסים לרכב ונוסעים במסלול עד המוסך
    const vid = V.spawn('pickup_old', { x: tn.x, z: tn.z, heading: tn.heading || 0 }, { driver: 'none' });
    if (vid) { P.teleport(tn.x + 2, tn.z + 2, 0); T.step(5); P.enter(vid); for (let k = 0; k < 20 && P.mode() !== 'drive'; k++) T.step(30); T.step(60); }
    const route = C.route({ x: tn.x, z: tn.z }, { x: gar.x, z: gar.z }) || [];
    let acc = 0, next = 0;
    T.input.hold('up');
    for (let i = 1; i < route.length; i++) {
      const [ax, az] = route[i - 1], [bx, bz] = route[i];
      const L = Math.hypot(bx - ax, bz - az);
      while (next <= acc + L) {
        const t = (next - acc) / Math.max(L, 1e-6);
        const x = ax + (bx - ax) * t, z = az + (bz - az) * t, hd = Math.atan2(bx - ax, -(bz - az));
        P.teleport(x, z, hd < 0 ? hd + Math.PI * 2 : hd);
        T.step(40);
        const dist = W.district ? W.district(x, z) : null;
        points.push({ at: dist ? dist.name : '', d: Math.round(next), ...measure() });
        next += step;
      }
      acc += L;
    }
    T.input.clear();
    return { canvas, route: Math.round(acc), mode: P.mode(), programs: ren.info.programs.length, points };
  }, { step, groups });
  await page.close();
  return { ...r, errors: errs.slice(0, 5) };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const argv = process.argv.slice(2);
  const jsonOut = argv.includes('--json') ? argv[argv.indexOf('--json') + 1] : null;
  const step = argv.includes('--step') ? Number(argv[argv.indexOf('--step') + 1]) : 150;
  const server = await serve(process.env.TC3D_DIST || path.join(ROOT, 'dist'), 0);
  const gpuArgs = process.env.TC3D_GPU
    ? ['--use-gl=angle', ...(process.platform === 'win32' ? ['--use-angle=d3d11'] : []), '--ignore-gpu-blocklist', '--enable-gpu-rasterization']
    : ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'];
  const browser = await chromium.launch({ args: gpuArgs });
  const r = await runM01(browser, server.url, { step, groups: argv.includes('--groups') });
  await browser.close(); await server.close();
  console.log(`m01 · 1280×720 ‏dpr 1.5 · low · קנבס ${r.canvas.w}×${r.canvas.h} (pixelRatio ${r.canvas.pr}) · מסלול ${r.route} מ' · מצב ${r.mode} · תוכניות ${r.programs}`);
  for (const p of r.points) console.log(`  ${String(p.d).padStart(5)} מ'  ${p.at.padEnd(18)} קריאות ${String(p.calls).padStart(4)} (ראשי ${p.main} / צל ${p.shadow}) · ${Math.round(p.tris / 1000)}k${p.by ? '\n         ' + p.by : ''}`);
  const w = r.points.reduce((a, p) => (p.calls > a.calls ? p : a), r.points[0] || { calls: 0 });
  const avg = Math.round(r.points.reduce((a, p) => a + p.calls, 0) / Math.max(1, r.points.length));
  console.log(`הגרוע: ${w.calls} קריאות (${w.at}, ${w.d} מ') · ממוצע ${avg} · משולשים מרבי ${Math.round(Math.max(...r.points.map((p) => p.tris)) / 1000)}k${r.errors.length ? ' · שגיאות: ' + r.errors.join(' | ') : ''}`);
  if (jsonOut) fs.writeFileSync(jsonOut, JSON.stringify(r, null, 1));
}
