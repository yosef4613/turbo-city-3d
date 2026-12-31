#!/usr/bin/env node
// (r7-look) מה שהשחקן באמת רואה: המצלמה של המשחק מאחורי הרכב או מאחורי יוסף, בכל הרבעים; ועוד דמויות מקרוב.
// TC3D_DIST=<בנייה> node tests/render/look_shots.mjs <תיקייה> [--sets low12,low22,medium12,medium22] [--only id,id] [--png]
// טעינה אחת לכל איכות×שעה. הצעדים זהים בכל ריצה, כך ש"לפני" ו"אחרי" הם אותה תמונה.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const OUT = path.resolve(process.argv[2] || '/tmp/look_shots');
fs.mkdirSync(OUT, { recursive: true });
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const PNG = process.argv.includes('--png');
const only = arg('--only', '').split(',').filter(Boolean);
const SETS = arg('--sets', 'low12,low22,medium12,medium22').split(',').map((s) => { const m = /^([a-z]+)(\d+)$/.exec(s); return { q: m[1], tod: +m[2], id: s }; });

// drive/walk — ליד איזו נקודה בכביש; edge — מטרים מהשפה פנימה אל המדרכה; flip — הכיוון ההפוך; yaw — סיבוב נוסף (0.7 = אל החזיתות)
// face — דמות מקרוב; cam — [מרחק, גובה, גובה המבט, fov, זווית מלפנים]
export const SHOTS = [
  { id: 'd_downtown', drive: [2003, 1660] },
  { id: 'd_downtown2', drive: [2160, 1300] },
  { id: 'd_oldtown', drive: [1300, 1955] },
  { id: 'd_garage', drive: [1413, 2178] },
  { id: 'd_marina', drive: [937, 1600] },
  { id: 'd_port', drive: [1400, 2790] },
  { id: 'd_airport', drive: [1900, 3300] },
  { id: 'd_sports', drive: [3310, 3300] },
  { id: 'd_hills', drive: [3420, 600] },
  { id: 'd_suburbs', drive: [2105, 2290] },
  { id: 'd_highway', drive: [2200, 390] },
  { id: 'd_rural', drive: [600, 3000] },
  { id: 'w_downtown', walk: [2005, 1850], edge: 1.8 },
  { id: 'w_shops', walk: [2005, 1850], edge: 1.8, yaw: 0.75 },
  { id: 'w_oldtown', walk: [1335, 1832], edge: 1.4, yaw: 0.3 },
  { id: 'w_promenade', walk: [937, 1600], edge: 2.2 },
  { id: 'w_suburbs', walk: [2105, 2290], edge: 1.4, yaw: 0.6 },
  { id: 'w_square', at: [1975, 1735], h: 5.6 },
  { id: 'w_hills', walk: [3300, 640], edge: 1.4, yaw: 0.5 },
  { id: 'g_road', walk: [1640, 1850], edge: -3, pitch: 1 },
  { id: 'g_pave', walk: [2005, 1850], edge: 1.8, pitch: 1 },
  { id: 'f_yosef_back', face: 'yosef', cam: [2.1, 1.6, 1.15, 46, Math.PI * 0.92] },
  { id: 'f_yosef_legs', face: 'yosef', cam: [1.5, 1.0, 0.72, 46, 0.5] },
  { id: 'f_yosef_half', face: 'yosef', cam: [1.5, 1.55, 1.32, 42, 0.35] },
  { id: 'f_yosef_face', face: 'yosef', cam: [0.72, 1.66, 1.62, 36, 0.4] },
  { id: 'f_zeev', face: 'zeev', cam: [0.95, 1.62, 1.55, 36, 0.35] },
  { id: 'f_yoni', face: 'yoni', cam: [0.95, 1.6, 1.52, 36, -0.35] },
  { id: 'f_menashe', face: 'menashe', cam: [1.6, 1.55, 1.25, 42, 0.35] },
  { id: 'f_street', street: true },
  // (r8-beauty) מקומות שחסרו: גשרים, חווה, אי הדקל, פארק, מתוך הרכב, המוסך מבחוץ
  { id: 'e_bridge', drive: [2035, 2160] },
  { id: 'e_towerbridge', drive: [965, 2800], flip: true },
  { id: 'e_farm', at: [1880, 125], h: 0.3 },
  { id: 'e_island', drive: [500, 1851] },
  { id: 'e_palm', drive: [335, 1270] },
  { id: 'e_hood', drive: [2003, 1660], hood: true },
  { id: 'e_hood_sub', drive: [2105, 2290], hood: true },
  { id: 'e_glass1', drive: [2003, 1660], flip: true },
  { id: 'e_glass2', drive: [2160, 1300], flip: true },
  { id: 'e_garage', at: [1398, 2160], h: 2.6 },
  { id: 'e_park', at: [2700, 1640], h: 0.8 },
  { id: 'e_beach', at: [880, 1620], h: 5.6 },
  { id: 'e_fields', at: [3480, 2660], h: 4 },
  { id: 'e_suburb', at: [2650, 760], h: 1 },
];

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const server = await serve(process.env.TC3D_DIST || path.join(ROOT, 'dist'), 0);
  const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
  const SMALL = { width: 320, height: 180 }, BIG = { width: 1280, height: 720 };
  let bad = 0;
  const info = {};
  for (const set of SETS) {
    const page = await browser.newPage({ viewport: SMALL });
    page.setDefaultTimeout(600000);
    const errs = [];
    page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text().slice(0, 700)); });
    page.on('pageerror', (e) => errs.push(e.message.slice(0, 400)));
    await page.goto(`${server.url}?test&tod=${set.tod}&rq=${set.q}`);
    await page.waitForFunction(() => /ready|error/.test(document.body.dataset.state || ''), null, { timeout: 400000 });
    await page.addStyleTag({ content: '#app > *:not(#game) { visibility: hidden !important }' });
    await page.evaluate(() => {
      const T = window.__TC3D;
      window.__settle = async (n) => { let quiet = 0; for (let i = 0; i < 70 && (i * 6 < n || quiet < 3); i++) { T.step(6); await new Promise((r) => setTimeout(r, 12)); quiet = !T.loopStats().pending ? quiet + 1 : 0; } };
      window.__foot = () => { if (T.api('player').mode() === 'drive') { T.input.tap('use'); T.step(150); } };
      window.__ground = (x, z) => { const W = T.api('world'); const g = W.raycastGround(x, z); return Number.isFinite(g) ? g : W.heightAt(x, z); };
    });
    for (const s of SHOTS.filter((x) => !only.length || only.some((o) => x.id.includes(o)))) {
      const r = await page.evaluate(async (s) => {
        const T = window.__TC3D, P = T.api('player'), V = T.api('vehicles'), C = T.api('city'), R = T.api('render'), N = T.api('npc');
        T.input.clear(); R.setCameraOverride(null);
        const G = C.roadGraph(), wOf = (r) => { const e = r && G.edges.find((q) => q.id === r.edgeId); return (e && G.classes[e.cls] && G.classes[e.cls].width) || 10; };
        const place = (p, o, yaw = 0) => { const r = C.nearestRoad(p[0], p[1], 120), h = r.heading + (s.flip ? Math.PI : 0); return { x: r.x + Math.cos(h) * o, z: r.z + Math.sin(h) * o, h: h + yaw, w: wOf(r) }; };
        if (s.drive) {
          const w = place(s.drive, 0).w, p = place(s.drive, w / 4);
          if (P.mode() !== 'drive') {
            P.teleport(p.x - Math.sin(p.h) * 30, p.z + Math.cos(p.h) * 30, p.h);
            const id = V.spawn('sedan', { x: p.x, z: p.z, heading: p.h }, { driver: 'none' }); T.step(20);
            const v = V.get(id); P.teleport(v.x - Math.cos(v.heading) * 2.2, v.z - Math.sin(v.heading) * 2.2, v.heading); T.step(5); P.enter(id);
            for (let i = 0; i < 200 && P.mode() !== 'drive'; i++) T.step(2);
            T.step(90);
          }
          P.teleport(p.x, p.z, p.h); for (let i = 0; i < 8 && P.cameraMode && P.cameraMode() !== (s.hood ? 'hood' : 'chase'); i++) { T.input.tap('camera'); T.step(3); } await window.__settle(60);
          T.input.hold('up'); T.step(40); T.input.clear(); await window.__settle(12);
        } else if (s.walk || s.at) {
          window.__foot();
          const p = s.at ? { x: s.at[0], z: s.at[1], h: s.h } : place(s.walk, place(s.walk, 0).w / 2 + s.edge, s.yaw || 0);
          P.teleport(p.x, p.z, p.h); await window.__settle(100);
          if (s.pitch) { const y = window.__ground(p.x, p.z), fx = Math.sin(p.h), fz = -Math.cos(p.h); R.setCameraOverride({ x: p.x + fx * 1.2, y: y + 1.7, z: p.z + fz * 1.2, lx: p.x + fx * 4.2, ly: y + 0.1, lz: p.z + fz * 4.2, fov: 60 }); T.step(4); }
        } else if (s.street) {
          window.__foot();
          const c = { x: 1961, z: 1755.5, lx: 1990, lz: 1754.6 }, dl = Math.hypot(c.lx - c.x, c.lz - c.z), ux = (c.lx - c.x) / dl, uz = (c.lz - c.z) / dl;
          P.teleport(c.x - ux * 6, c.z - uz * 6, Math.atan2(ux, -uz));
          R.setCameraOverride({ x: c.x, y: window.__ground(c.x, c.z) + 1.65, z: c.z, lx: c.lx, ly: window.__ground(c.lx, c.lz) + 1.2, lz: c.lz, fov: 48 });
          const D = T.api('peds'); if (D.setCull) D.setCull(false, { x: c.x, z: c.z });
          await window.__settle(300);
          if (D.place) for (const [d, side] of [[2.4, 0.5], [3.4, 1.4], [5.4, 1.6], [8, 1.2], [10.5, 1.8], [13, 1]]) D.place(c.x + ux * d - uz * side, c.z + uz * d + ux * side);
          T.step(20);
        } else {
          window.__foot();
          const S = { x: 1980, z: 1728, h: Math.PI }, who = s.face;
          for (const k of ['zeev', 'yoni', 'menashe']) try { N.despawn(k); } catch { /* אין */ }
          let o = S;
          if (who === 'yosef') { P.teleport(S.x, S.z, S.h); await window.__settle(70); o = { ...P.position() }; o.h = P.position().heading; }
          else { P.teleport(S.x, S.z + 9, 0); await window.__settle(60); N.spawn(who, { x: S.x, z: S.z, heading: S.h }); T.step(80); const g = N.get(who); o = { x: g.x, y: g.y, z: g.z, h: g.heading }; }
          const [d, cy, ly, fov, a] = s.cam, h = o.h + a, y = o.y + 0.13;
          R.setCameraOverride({ x: o.x + Math.sin(h) * d, y: y + cy, z: o.z - Math.cos(h) * d, lx: o.x, ly: y + ly, lz: o.z, fov });
          T.step(3);
        }
        return P.mode();
      }, s).catch((e) => ({ err: e.message.slice(0, 300) }));
      await page.setViewportSize(BIG); await page.waitForTimeout(250);
      const st = await page.evaluate(() => { const T = window.__TC3D, R = T.api('render'); let c = 0, t = 0; for (let i = 0; i < 2; i++) { T.render(); const q = R.stats(); if (q.calls > c) { c = q.calls; t = q.triangles; } } return { calls: c, tris: t, programs: R.renderer().info.programs.length }; });
      await page.screenshot(PNG ? { path: path.join(OUT, `${s.id}_${set.id}.png`) } : { path: path.join(OUT, `${s.id}_${set.id}.jpg`), type: 'jpeg', quality: 88 });
      await page.setViewportSize(SMALL);
      if (r && r.err) { bad++; console.log('✗', s.id, r.err); }
      info[`${s.id}_${set.id}`] = st;
      console.log(s.id, set.id, JSON.stringify(st));
    }
    if (errs.length) { bad++; console.log('✗ שגיאות:', [...new Set(errs)].slice(0, 3).join('\n')); }
    await page.close();
  }
  fs.writeFileSync(path.join(OUT, `info_${SETS.map((s) => s.id).join('_')}.json`), JSON.stringify(info, null, 1));
  await browser.close(); await server.close();
  process.exit(bad ? 1 : 0);
}
