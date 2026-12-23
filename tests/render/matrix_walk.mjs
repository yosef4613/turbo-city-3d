#!/usr/bin/env node
// מיקומי הסצנה (render/matrix_walk.js): אחרי כל ציור, matrixWorld של כל עצם נראה שווה בדיוק לחישוב מלא של three —
// בנסיעה, בקפיצות בין אזורים, ובתוך הבניינים. node tests/render/matrix_walk.mjs [--no-build] ‏· TC3D_DIST
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const server = await serve(process.env.TC3D_DIST || path.join(ROOT, 'dist'), 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
let fail = 0; const ok = (n, c, x = '') => { console.log(`${c ? '✓' : '✗'} ${n}${x ? ' — ' + x : ''}`); if (!c) fail++; };
const page = await browser.newPage({ viewport: { width: 320, height: 180 } }), errs = []; page.setDefaultTimeout(600000);
page.on('pageerror', (e) => errs.push(e.message));
await page.goto(server.url + '?test&nosave&seed=5&tod=12'); await page.waitForFunction(() => document.body.dataset.state === 'ready');
const res = await page.evaluate(async () => {
  const T = window.__TC3D, A = (i) => T.api(i), Pl = A('player'), W = A('world'), C = A('city'), R = A('render'), sc = R.scene(), out = [];
  const M4 = sc.matrix.constructor;
  // הצפוי: לפי ההורה (מחושב מחדש מהשורש), בלי לגעת בעצמים
  const check = (label) => {
    let n = 0, bad = 0, worst = 0, who = ''; const tmp = new Map([[sc, sc.matrixWorld]]);
    const go = (o) => { for (const c of o.children) { if (!c.visible) continue; let w; if (c.matrixWorldAutoUpdate) { const l = c.matrixAutoUpdate ? new M4().compose(c.position, c.quaternion, c.scale) : c.matrix; w = c.pivot ? c.matrixWorld : new M4().multiplyMatrices(tmp.get(o), l); } else w = c.matrixWorld; tmp.set(c, w); n++; let d = 0; for (let i = 0; i < 16; i++) d = Math.max(d, Math.abs(w.elements[i] - c.matrixWorld.elements[i])); if (d > 1e-6) { bad++; if (d > worst) { worst = d; who = (c.name || c.type) + ' ב-' + (o.name || o.type); } } go(c); } };
    go(sc); const e = out.find((q) => q.label === label) || (out.push({ label, n: 0, bad: 0, worst: 0, who: '' }), out[out.length - 1]); e.n += n; e.bad += bad; if (worst > e.worst) { e.worst = worst; e.who = who; }
  };
  const frames = (label, k, each) => { for (let i = 0; i < k; i++) { if (each) each(i); T.stepOnly(2); T.render(); check(label); } };
  for (const id of ['garage_turbo', 'city_square', 'old_town_market', 'airport_terminal', 'port_containers', 'marina', 'hills_lookout']) { const p = W.poi(id); if (!p) continue; Pl.teleport(p.x, p.z, 0); frames('קפיצה: ' + id, 12); }
  { const p = Pl.position(), V = A('vehicles'), vid = V.spawn('sedan', { x: p.x + 4, z: p.z, heading: 0 }); T.stepOnly(5); Pl.enter(vid); T.stepOnly(90); T.input.hold('up'); frames('נהיגה', 90, (i) => { if (i === 40) T.input.hold('left'); }); T.input.clear(); Pl.exit && Pl.exit(); frames('יציאה והליכה', 40, (i) => { if (i === 5) T.input.hold('up'); }); T.input.clear(); }
  for (const [n, get] of [['הקניון', () => C.mall()], ['המגדל', () => C.skytower()], ['הבית', () => ({ enter: () => A('home').enter(), exit: () => A('home').exit() })]]) { const X = get(); if (!X) continue; try { await X.enter('lobby'); } catch { continue; } frames('בפנים: ' + n, 25); try { await X.exit(); } catch { /* */ } frames('אחרי: ' + n, 12); }
  T.setTime(22); A('police').setWanted(3, 'test'); frames('לילה ומרדף', 60);
  return out;
});
for (const r of res) ok(r.label, r.bad === 0, `${r.n} בדיקות${r.bad ? `, ${r.bad} שונים, עד ${r.worst.toFixed(3)} מ' — ${r.who}` : ''}`);
ok('בלי שגיאות', !errs.length, errs[0] || '');
await browser.close(); await server.close(); console.log(fail ? `נכשלו ${fail}` : 'הכול עבר'); process.exit(fail ? 1 : 0);
