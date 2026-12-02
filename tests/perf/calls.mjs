// כלי: פירוק קריאות הציור בכל תחנה של שער הביצועים (low) — לפי מעבר (ראשי / צל) ולפי שם הרשת (2 רמות בעץ הסצנה).
// node tests/perf/calls.mjs [tod=12] [stops=city_square,...] [quality=low] · ‏TC3D_DIST — בנייה אחרת
// איכות medium/high: מעבר ההשתקפות של המים (הסצנה הראשית במצלמה אחרת) נספר בנפרד — 'refl'. נקודה: POI (נסיעה מהכביש
// הקרוב), או מזהה מ-tests/shots/shots.json (למשל s2_promenade — מצלמה קבועה כמו בצילום). ‏TC3D_URLQ — פרמטרים נוספים (rweak=1).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const tod = Number(process.argv[2] || 12);
const STOPS = (process.argv[3] || 'city_square,old_town_market,river_bridge_suspension,port_containers').split(',');
const Q = ['low', 'medium', 'high'].includes(process.argv[4]) ? process.argv[4] : 'low';
const SHOTS = JSON.parse(fs.readFileSync(path.join(ROOT, 'tests', 'shots', 'shots.json'), 'utf-8')).shots;
const server = await serve(process.env.TC3D_DIST || path.join(ROOT, 'dist'), 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 320, height: 180 } });
await page.goto(server.url + `?test&rq=${Q}&tod=${tod}${process.env.TC3D_URLQ ? '&' + process.env.TC3D_URLQ : ''}`);
await page.waitForFunction(() => document.body.dataset.state === 'ready', null, { timeout: 300000 });
const DBG = !!process.env.TC3D_REFLDBG; // מה נכנס להשתקפות (אריחים וציוני דרך)
const r = await page.evaluate(({ STOPS, SHOTS, DBG }) => {
  const T = window.__TC3D; const R = T.api('render'); const W = T.api('world'); const C = T.api('city');
  const ren = R.renderer(); const cam = R.camera(); const main = R.scene();
  const orig = ren.renderBufferDirect.bind(ren);
  let rec = null;
  const top = (o) => { let x = o; let path = []; while (x && x.parent && x.parent.type !== 'Scene') { path.push(x.name || x.type); x = x.parent; } path.push(x ? (x.name || x.type) : '?'); return path.reverse().slice(0, 2).join('/').replace(/[-_]?\d[\d_-]*$/, ''); };
  ren.renderBufferDirect = function (camera, scene, geometry, material, object, group) {
    if (rec) {
      const pass = !scene ? 'shadow' : scene === main && camera !== cam ? 'refl' : 'main';
      const k = pass + ' ' + top(object).replace(/-\d+.*$/, '');
      const e = rec[k] || (rec[k] = [0, 0]);
      e[0]++;
      const idx = geometry.index; const cnt = idx ? idx.count : geometry.attributes.position ? geometry.attributes.position.count : 0;
      const inst = object.isInstancedMesh ? object.count : 1;
      e[1] += Math.round((group ? group.count : Math.min(cnt, geometry.drawRange.count)) / 3) * inst;
    }
    return orig(camera, scene, geometry, material, object, group);
  };
  const out = {};
  for (const id of STOPS) {
    const shot = SHOTS.find((s) => s.id === id && s.from);
    if (shot) {
      const P = (a) => { const p = W.poi(a.poi); return { x: p.x + (a.dx || 0), y: a.y != null ? a.y : (W.heightAt(p.x, p.z) || 0) + (a.dy || 0), z: p.z + (a.dz || 0) }; };
      const a = P(shot.from), b = P(shot.to);
      R.setCameraOverride({ x: a.x, y: a.y, z: a.z, lx: b.x, ly: b.y, lz: b.z, fov: shot.fov });
      T.step(30);
    } else {
      R.setCameraOverride(null);
      const p = W.poi(id);
      const n = C.nearestRoad(p.x, p.z, 400) || { x: p.x, z: p.z, heading: 0 };
      T.input.clear();
      T.api('player').teleport(n.x, n.z, n.heading || 0);
      T.step(120); T.input.hold('up'); T.step(150);
    }
    let best = null;
    for (let i = 0; i < 4; i++) { rec = {}; T.render(); const c = Object.values(rec).reduce((a, b) => a + b[0], 0); if (!best || c > best.c) best = { c, rec }; }
    rec = null;
    const rows = Object.entries(best.rec).sort((a, b) => b[1][0] - a[1][0]);
    const sum = (p) => rows.filter(([k]) => k.startsWith(p)).reduce((a, [, v]) => [a[0] + v[0], a[1] + v[1]], [0, 0]);
    const wm = main.getObjectByName('render:water');
    const ws = wm && wm.userData.reflStats ? wm.userData.reflStats() : null;
    const wd = ws && DBG && wm.userData.reflDebug ? wm.userData.reflDebug().filter((e) => e.pass).map((e) => `${e.name}@${e.near}m/h${e.top}`) : null;
    const cp = cam.position;
    out[id] = { cam: [Math.round(cp.x), Math.round(cp.y), Math.round(cp.z)], ws, wd, total: best.c, main: sum('main'), shadow: sum('shadow'), refl: sum('refl'), rows: rows.map(([k, v]) => `${k}: ${v[0]} (${Math.round(v[1] / 1000)}k)`) };
  }
  T.input.clear();
  return out;
}, { STOPS, SHOTS, DBG });
for (const [id, v] of Object.entries(r)) {
  console.log(`\n== ${id} (${Q}) @${v.cam.join(',')}: ${v.total} קריאות · ראשי ${v.main[0]} (${Math.round(v.main[1] / 1000)}k) · צל ${v.shadow[0]} (${Math.round(v.shadow[1] / 1000)}k)` + (v.refl[0] ? ` · השתקפות ${v.refl[0]} (${Math.round(v.refl[1] / 1000)}k)` : ''));
  if (v.ws && v.ws.mode !== 'off') console.log(`  מים: ${v.ws.mode}, שער ${v.ws.gate ? 'פתוח' : 'סגור'}, נכנסו ${v.ws.objectsIn}/${v.ws.objects}, מוסתרים ${v.ws.hidden}, רזולוציה ×${v.ws.scale}, כל ${v.ws.every}` + (v.wd ? '\n  ' + v.wd.join(' ') : ''));
  console.log('  ' + v.rows.join('\n  '));
}
await browser.close(); await server.close();
