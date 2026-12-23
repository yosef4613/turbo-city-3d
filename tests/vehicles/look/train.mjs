#!/usr/bin/env node
// צילומי הרכבת והתנועה הרחוקה ממצלמות קבועות — "לפני" ו"אחרי" מאותו מקום בדיוק (הסימולציה דטרמיניסטית: ?test&seed).
// node tests/vehicles/look/train.mjs --out <dir> [--q low,high] [--t day,night] [--only station,ride,under,freight,street,far] [--tod 12] [--shots station,front]
//   TC3D_DIST — תיקיית הבנייה · JPG 1280×720 · מדידה: קריאות ומשולשים (ראשי + צל) לכל תמונה → stats_<q>_<t>.json
// תמונות: station (רציף, דלתות פתוחות) · door (הפתח מקרוב) · front (¾ קדמי) · side · tail (¾ אחורי) · street (מהרחוב,
//   מתחת לגשר) · far (120 מ') · freight · road / roadzoom (רחוב ארוך, רכבים רחוקים) · near / swap (אותם רכבים: המלא
//   מול הגרסה הרחוקה, מאותה מצלמה — ‏?far=all), nearfar / swapfar — מ-50 מ' בזום
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../../tools/serve.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const OUT = path.resolve(arg('--out', '/tmp/tc3d-look-train'));
fs.mkdirSync(OUT, { recursive: true });
const QS = arg('--q', 'low,high').split(','), TS = arg('--t', 'day,night').split(','), ONLY = arg('--only', 'station,ride,under,freight,street,far').split(',');
const SHOTS = (arg('--shots', '') || '').split(',').filter(Boolean);
const TOD = { day: Number(arg('--tod', 12)), night: 21.5 };
const SMALL = { width: 320, height: 180 }, BIG = { width: 1280, height: 720 }; // קטן בזמן ההכנה (מהיר), גדול לצילום
const server = await serve(process.env.TC3D_DIST ? path.resolve(process.env.TC3D_DIST) : path.join(ROOT, 'dist'), 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const errors = [];

async function open(q, t, extra = '') {
  const page = await browser.newPage({ viewport: SMALL, deviceScaleFactor: 1 });
  page.setDefaultTimeout(600000);
  page.on('console', (m) => { if (m.type() === 'error') { errors.push(m.text()); console.log('  שגיאה: ' + m.text().slice(0, 300)); } });
  page.on('pageerror', (e) => { errors.push(e.message); console.log('  שגיאה: ' + e.message.slice(0, 300)); });
  await page.goto(`${server.url}/?test&seed=7&rq=${q}&tod=${TOD[t]}${extra}`);
  await page.waitForFunction(() => document.body.dataset.state === 'ready' || document.body.dataset.state === 'error');
  await page.evaluate(() => {
    const T = window.__TC3D, R = T.api('render'), ren = R.renderer(), main = R.scene(), cam = R.camera();
    const orig = ren.renderBufferDirect.bind(ren);
    window.__rec = null;
    ren.renderBufferDirect = function (camera, scene, geo, mat, obj, group) {
      const r = window.__rec;
      if (r) {
        const k = !scene ? 'shadow' : scene === main && camera !== cam ? 'refl' : 'main';
        const idx = geo.index, cnt = idx ? idx.count : geo.attributes.position ? geo.attributes.position.count : 0;
        let tr = Math.min(cnt, geo.drawRange.count) / 3 * (obj.isInstancedMesh ? obj.count : 1);
        if (obj.isBatchedMesh) { tr = 0; for (let i = 0; i < obj._multiDrawCount; i++) tr += obj._multiDrawCounts[i] / 3; }
        r[k + 'Calls'] = (r[k + 'Calls'] || 0) + 1; r[k + 'Tris'] = (r[k + 'Tris'] || 0) + tr;
        let p = obj; while (p && !/^(train|freight)-/.test(p.name)) p = p.parent;
        if (p) { r.trainCalls = (r.trainCalls || 0) + 1; r.trainTris = (r.trainTris || 0) + tr; }
        if (obj.name === 'traffic-far') r.farTris = (r.farTris || 0) + tr;
      }
      return orig(camera, scene, geo, mat, obj, group);
    };
    window.__settle = async (n = 6) => { for (let k = 0; k < n; k++) { T.step(1); await new Promise((r) => requestAnimationFrame(r)); } };
    window.__stat = () => { let best = null; for (let i = 0; i < 3; i++) { window.__rec = {}; T.render(); const r = window.__rec; if (!best || (r.mainCalls || 0) > (best.mainCalls || 0)) best = r; } window.__rec = null; for (const k in best) best[k] = Math.round(best[k]); return { ...best, programs: ren.info.programs.length }; };
  });
  return page;
}
async function shoot(page, stats, id, tag) {
  if (SHOTS.length && !SHOTS.includes(id)) return;
  await page.setViewportSize(BIG);
  await page.evaluate(() => window.__settle(3));
  await page.waitForTimeout(80);
  await page.screenshot({ path: path.join(OUT, `${id}_${tag}.jpg`), type: 'jpeg', quality: 88 });
  stats[id] = await page.evaluate(() => window.__stat());
  console.log(`  ${id}_${tag} ${JSON.stringify(stats[id])}`);
  await page.setViewportSize(SMALL);
}
// מצלמה ביחס לקרון: [לרוחב (ימין הנסיעה), גובה מעל ראש המסילה, קדימה] — מקום ומטרה
const carCam = (page, name, from, to, fov) => page.evaluate(({ name, from, to, fov }) => {
  const T = window.__TC3D; let o = null; T.api('render').scene().traverse((x) => { if (x.name === name) o = x; });
  o.updateMatrixWorld(true);
  const P = (v) => { const q = o.position.clone(); q.set(v[0], v[1], -v[2]); return q.applyMatrix4(o.matrixWorld); };
  const a = P(from), b = P(to);
  T.api('render').setCameraOverride({ x: a.x, y: a.y, z: a.z, lx: b.x, ly: b.y, lz: b.z, fov });
}, { name, from, to, fov });
// ב-low ההחלטה "קרוב / רחוק" היא לפי מצלמת השחקן (המצלמה המוחלפת חלה אחרי הפריים שלנו) — השחקן ליד הקרון, בצד השני
const nearTrain = (page, name, lat = 26) => page.evaluate(async ({ name, lat }) => {
  const T = window.__TC3D; let o = null; T.api('render').scene().traverse((x) => { if (x.name === name) o = x; });
  o.updateMatrixWorld(true);
  const p = o.position.clone().set(lat, 0, 0).applyMatrix4(o.matrixWorld);
  T.api('player').teleport(p.x, p.z, 0); await window.__settle(6);
}, { name, lat });

try {
  for (const q of QS) for (const t of TS) {
    const tag = `${q}_${t}`, stats = {};
    if (ONLY.includes('station') || ONLY.includes('ride')) {
      const page = await open(q, t);
      // התחנה הבאה של רכבת A: השחקן ליד היציאה, מחכים לעצירה ולדלתות
      await page.evaluate(async () => {
        const T = window.__TC3D, R = T.api('world').data().rail, tr = () => T.step(1).traffic.transit.trains[0];
        const st = R.stations.find((s) => s.id === tr().next), e = st.exit || st;
        T.api('player').teleport(e.x, e.z, 0);
        for (let k = 0; k < 400 && tr().at !== st.id; k++) { T.step(29); if (k % 8 === 0) await new Promise((r) => requestAnimationFrame(r)); }
        T.step(420);
      });
      if (ONLY.includes('station')) {
        await carCam(page, 'train-A-0', [5.6, 2.9, 13], [1.2, 1.9, -4], 55);
        await shoot(page, stats, 'station', tag);
        await carCam(page, 'train-A-1', [4.6, 2.5, 8.2], [0, 1.7, 3.6], 50);
        await shoot(page, stats, 'door', tag);
      }
      if (ONLY.includes('ride')) {
        // יוצאים מהתחנה: עד שהרכבת במהירות ובקטע פתוח
        await page.evaluate(async () => { const T = window.__TC3D; for (let k = 0; k < 120; k++) { T.step(15); if (T.step(1).traffic.transit.trains[0].v > 12) break; } T.step(620); await window.__settle(4); });
        await nearTrain(page, 'train-A-0');
        await carCam(page, 'train-A-0', [-9, 3.4, 20], [0, 1.9, 3], 40);
        await shoot(page, stats, 'front', tag);
        await nearTrain(page, 'train-A-1');
        await carCam(page, 'train-A-1', [-11, 3.4, 5], [0, 1.9, 1], 62);
        await shoot(page, stats, 'side', tag);
        await nearTrain(page, 'train-A-2');
        await carCam(page, 'train-A-2', [-8, 4.6, -20], [0, 1.9, -2], 42);
        await shoot(page, stats, 'tail', tag);
      }
      await page.close();
    }
    if (ONLY.includes('under')) {
      const page = await open(q, t);
      // מהרחוב, מתחת: הרכבת על הגשר (הקטע הגבוה הבא)
      const under = await page.evaluate(async () => {
        const T = window.__TC3D, W = T.api('world'); let o = null; T.api('render').scene().traverse((x) => { if (x.name === 'train-A-1') o = x; });
        for (let k = 0; k < 400; k++) { T.step(20); const g = W.heightAt(o.position.x, o.position.z); if (o.position.y - g > 5 && T.step(1).traffic.transit.trains[0].v > 8) break; }
        o.updateMatrixWorld(true);
        const q = o.position.clone().set(-24, 0, 10).applyMatrix4(o.matrixWorld), g = W.heightAt(q.x, q.z) || 0;
        T.api('player').teleport(q.x, q.z, 0); await window.__settle(8); o.updateMatrixWorld(true);
        const a = o.position.clone().set(-24, 0, 10).applyMatrix4(o.matrixWorld), b = o.position.clone().set(0, 1.4, -3).applyMatrix4(o.matrixWorld);
        T.api('render').setCameraOverride({ x: a.x, y: (W.heightAt(a.x, a.z) || g) + 1.7, z: a.z, lx: b.x, ly: b.y, lz: b.z, fov: 52 });
        return o.position.y - W.heightAt(o.position.x, o.position.z);
      });
      console.log('  גובה הגשר', under.toFixed(1));
      await shoot(page, stats, 'street', tag);
      await carCam(page, 'train-A-1', [-95, 26, 60], [0, 0, 0], 32);
      await shoot(page, stats, 'far', tag);
      await page.close();
    }
    if (ONLY.includes('freight')) {
      const page = await open(q, t);
      // רכבת המשא (עומדת בנמל / נוסעת)
      await page.evaluate(async () => { const T = window.__TC3D; let o = null; T.api('render').scene().traverse((x) => { if (x.name === 'freight-loco') o = x; }); T.api('player').teleport(o.position.x + 18, o.position.z + 18, 0); await window.__settle(20); });
      await nearTrain(page, 'freight-loco', 16);
      await carCam(page, 'freight-loco', [13, 4.2, 17], [0, 1.6, -6], 48);
      await shoot(page, stats, 'freight', tag);
      await page.close();
    }
    if (ONLY.includes('street')) {
      const page = await open(q, t);
      // רחוב ארוך: הכביש ליד כיכר העיר; מצלמה בגובה 5 מ' מעל המדרכה, לאורך הכביש
      await page.evaluate(async () => {
        const T = window.__TC3D, W = T.api('world'), C = T.api('city'), p = W.poi('city_square'), n = C.nearestRoad(p.x, p.z, 400);
        T.api('player').teleport(n.x, n.z, n.heading || 0);
        for (let k = 0; k < 40; k++) { T.step(30); await new Promise((r) => requestAnimationFrame(r)); }
        const h = n.heading || 0, f = [Math.sin(h), -Math.cos(h)], g = W.heightAt(n.x, n.z) || 0;
        window.__road = { n, h, f, g };
      });
      const cam = (up, d, fov) => page.evaluate(([up, d, fov]) => {
        // הכיוון שבו יש הכי הרבה רכבי תנועה במרחק 50–170 מ' בקו הכביש
        const T = window.__TC3D, { n, f, g } = window.__road, V = T.api('vehicles').list();
        const cnt = (s) => V.filter((v) => { const dx = v.x - n.x, dz = v.z - n.z, a = (dx * f[0] + dz * f[1]) * s, b = Math.abs(dx * f[1] - dz * f[0]); return v.driver !== 'player' && a > 45 && a < 170 && b < 14; }).length;
        const s = cnt(1) >= cnt(-1) ? 1 : -1;
        T.api('render').setCameraOverride({ x: n.x, y: g + up, z: n.z, lx: n.x + f[0] * s * d, ly: g + 1, lz: n.z + f[1] * s * d, fov });
        return [cnt(1), cnt(-1)];
      }, [up, d, fov]);
      console.log('  רכבים לאורך הכביש', await cam(4, 90, 50));
      await shoot(page, stats, 'road', tag);
      await cam(4, 90, 14);
      await shoot(page, stats, 'roadzoom', tag);
      await page.close();
    }
    if (ONLY.includes('far') && q === 'low') {
      // אותם רכבי תנועה, מסודרים בשתי שורות בכביש, אותה מצלמה: המלא (near) מול הגרסה הרחוקה (swap, ‏?far=all);
      // swapfar — מ-50 מ' בעדשה צרה (המרחק שבו מתחלפים)
      for (const id of ['near', 'swap']) {
        const page = await open(q, t, id === 'swap' ? '&far=all' : '');
        const types = await page.evaluate(async () => {
          const T = window.__TC3D, W = T.api('world'), C = T.api('city'), V = T.api('vehicles'), p = W.poi('city_square'), n = C.nearestRoad(p.x, p.z, 400);
          T.api('player').teleport(n.x, n.z, n.heading || 0);
          for (let k = 0; k < 40; k++) { T.step(30); await new Promise((r) => requestAnimationFrame(r)); }
          const h = n.heading || 0, f = [Math.sin(h), -Math.cos(h)], rt = [-f[1], f[0]], seen = new Set(), pick = [];
          for (const v of V.list().filter((v) => v.driver !== 'player').sort((a, b) => a.id - b.id)) if (!seen.has(v.type) && pick.length < 10) { seen.add(v.type); pick.push(v); }
          const lay = () => pick.forEach((v, i) => V.teleport(v.id, { x: n.x + f[0] * (12 + (i >> 1) * 9) + rt[0] * (i % 2 ? 2.2 : -2.2), z: n.z + f[1] * (12 + (i >> 1) * 9) + rt[1] * (i % 2 ? 2.2 : -2.2), heading: h + (i % 2 ? 0.45 : Math.PI + 0.45) }));
          window.__lay = async (N) => { for (let k = 0; k < N; k++) { lay(); T.step(1); await new Promise((r) => requestAnimationFrame(r)); } };
          await window.__lay(8);
          const g = W.heightAt(n.x, n.z) || 0;
          window.__cam = (back, up, d, fov, side) => T.api('render').setCameraOverride({ x: n.x - f[0] * back + rt[0] * side, y: g + up, z: n.z - f[1] * back + rt[1] * side, lx: n.x + f[0] * d, ly: g + 0.6, lz: n.z + f[1] * d, fov });
          return pick.map((v) => v.type);
        });
        console.log('  ' + types.join(' '));
        for (const [k, a] of [['', [2, 6, 20, 58, 2]], ['far', [40, 7, 22, 17, 4]]]) {
          await page.evaluate(async (a) => { window.__cam(...a); await window.__lay(3); }, a);
          await page.setViewportSize(BIG); await page.evaluate(() => window.__lay(2)); await page.waitForTimeout(80);
          await page.screenshot({ path: path.join(OUT, `${id}${k}_${tag}.jpg`), type: 'jpeg', quality: 88 });
          stats[id + k] = await page.evaluate(() => window.__stat());
          console.log(`  ${id}${k}_${tag} ${JSON.stringify(stats[id + k])}`);
        }
        await page.close();
      }
    }
    const f = path.join(OUT, `stats_${tag}.json`);
    const old = fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf-8')) : {};
    fs.writeFileSync(f, JSON.stringify({ ...old, ...stats }, null, 1));
  }
} finally { await browser.close(); server.close(); }
console.log(errors.length ? `✗ ${errors.length} שגיאות` : '✓ בלי שגיאות');
process.exitCode = errors.length ? 1 : 0;
