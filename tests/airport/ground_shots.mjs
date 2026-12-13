#!/usr/bin/env node
// צילומי שירותי הקרקע → docs/v2/airport_ground/.
//   node tests/airport/ground_shots.mjs [--dist dist] [--prefix after] [--replay meta.json]
// בלי --replay: מקדמים את השדה (?test&seed=3&tod=7) ומצלמים את הרגע הראשון של כל מצב: חניון הכלים, מכוון מול מטוס
// שנכנס, מסוע עם מזוודות, מכלית עם צינור, קייטרינג מורם, מדרגות ואוטובוס, גורר בדחיפה. נשמר גם meta.json (הצעדים
// והמצלמות), וכך אפשר לצלם "לפני" מבנייה אחרת באותם רגעים ובאותן זוויות (--replay).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const argv = process.argv.slice(2);
const arg = (k, d) => { const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : d; };
const DIST = path.resolve(ROOT, arg('--dist', 'dist')), PREFIX = arg('--prefix', 'after'), REPLAY = arg('--replay', null);
const OUT = path.join(ROOT, 'docs/v2/airport_ground');
fs.mkdirSync(OUT, { recursive: true });
const server = await serve(DIST, 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
await page.goto(server.url + '?test&seed=3&tod=7');
await page.waitForFunction(() => document.body.dataset.state === 'ready' || document.body.dataset.state === 'error', null, { timeout: 400000 });
await page.evaluate(() => { const h = document.querySelectorAll('#hud, .hud, [data-hud]'); h.forEach((e) => { e.style.visibility = 'hidden'; }); });

async function shoot(name, cam) {
  await page.evaluate((c) => {
    const T = window.__TC3D, R = T.api('render'); R.setCameraOverride(c);
    try { T.api('core').setTime(10.5); } catch { /* מתעלמים */ }   // אור יום בכל הצילומים
    const g = R.scene().getObjectByName('airport-ground'); if (g && g.userData.ground) g.userData.ground.setTestCamera(c);
    T.step(1); T.render();
  }, cam);
  const file = path.join(OUT, `${PREFIX}_${name}.jpg`);
  await page.screenshot({ path: file, type: 'jpeg', quality: 82 });
  console.log('צילום', path.relative(ROOT, file));
}
const camAt = (tx, tz, dx = 20, dz = 26, h = 14) => ({ x: tx + dx, y: 3 + h, z: tz + dz, lx: tx, ly: 3.5, lz: tz, fov: 50 });

if (REPLAY) {
  const meta = JSON.parse(fs.readFileSync(REPLAY, 'utf8'));
  let at = 0;
  for (const s of meta) {
    await page.evaluate((n) => { const T = window.__TC3D; for (let i = 0; i < n; i++) T.step(60); }, s.sec - at);
    at = s.sec;
    await shoot(s.name, s.cam);
  }
} else {
  const want = ['depot', 'marshal', 'belt', 'fuel', 'cater', 'remote', 'push'];
  const done = new Set(), meta = [];
  await shoot('depot', { x: 1712, y: 30, z: 3520, lx: 1676, ly: 2, lz: 3462, fov: 50 }); meta.push({ name: 'depot', sec: 0, cam: { x: 1712, y: 30, z: 3520, lx: 1676, ly: 2, lz: 3462, fov: 50 } }); done.add('depot');
  for (let sec = 2; sec < 960 && done.size < want.length; sec += 2) {
    const f = await page.evaluate(() => {
      const T = window.__TC3D; T.step(120);
      const G = T.api('render').scene().getObjectByName('airport-ground').userData.ground, d = G.sim.debug();
      const ap = T.state().traffic.transit.airport;
      const out = {};
      const m = d.workers.find((w) => w.role === 'marshal' && w.pose === 'wave');
      if (m) { const p = ap.planes.find((q) => q.phase === 'taxi_in' && Math.hypot(q.x - m.x, q.z - m.z) < 70); if (p) out.marshal = { x: m.x, z: m.z + 18 }; }
      // מזוודות בדרך (במסוע, או ביד באזוריים): המצלמה על הרכבת והבטן
      const tr = d.vehicles.find((v) => v.kind === 'train' && v.state === 'work' && v.flying > 0);
      if (tr) { const belt = d.vehicles.find((v) => v.kind === 'belt' && v.state === 'work' && v.stand === tr.stand); out.belt = belt ? { x: (belt.x + tr.x) / 2, z: belt.z + 1 } : { x: tr.x - 2, z: tr.z - 3 }; }
      const fu = d.vehicles.find((v) => v.kind === 'fuel' && v.anim.hose > 0.99); if (fu) out.fuel = { x: fu.x - 2, z: fu.z + 2 };
      const ca = d.vehicles.find((v) => v.kind === 'cater' && v.anim.lift > 0.95); if (ca) out.cater = { x: ca.x + 3, z: ca.z };
      const bu = d.vehicles.find((v) => v.kind === 'bus' && v.state === 'work'); const stv = d.vehicles.find((v) => v.kind === 'stairs' && v.state === 'work');
      if (bu && stv && d.workers.some((w) => w.role === 'pax')) out.remote = { x: (bu.x + stv.x) / 2, z: stv.z };
      const pu = d.vehicles.find((v) => v.kind === 'push' && v.state === 'push'); const pp = ap.planes.find((q) => q.phase === 'pushback');
      if (pu && pp) out.push = { x: pu.x, z: pu.z + 6 };
      return out;
    });
    for (const [k, p] of Object.entries(f)) {
      if (done.has(k)) continue;
      done.add(k);
      const cam = k === 'belt' ? camAt(p.x, p.z, 13, 15, 7) : k === 'marshal' ? camAt(p.x, p.z - 12, 9, 16, 5) : k === 'push' ? camAt(p.x, p.z, -26, 30, 16) : k === 'remote' ? camAt(p.x, p.z, -22, 26, 12) : camAt(p.x, p.z);
      meta.push({ name: k, sec, cam });
      await shoot(k, cam);
    }
  }
  fs.writeFileSync(path.join(OUT, 'shots_meta.json'), JSON.stringify(meta, null, 1));
  console.log('לא נמצאו:', want.filter((k) => !done.has(k)).join(', ') || '—');
}
await browser.close();
await server.close();
