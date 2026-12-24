// צילומי הדוח של הנמל (r5-port): node tools/portphotos.mjs <dist> <תיקיית יעד> <low|high> <שעה> [שם,שם…]
// ship — עגורן מוריד מכולה מהאונייה · wagon — קרון נטען · street — משאית מכולות ברחוב בעיר · mall — פריקה בקניון · yard — מבט על
// רציף הנוסעים (r6-cruise): cruise — עלייה לאונייה · cgate — הכניסה מהטיילת · chall — אולם הנוסעים · cair — מלמעלה · cin — האונייה נכנסת
import path from 'node:path';
import fs from 'node:fs';
import { chromium } from 'playwright';
import { serve } from './serve.mjs';
const [, , dist, out, q = 'low', tod = '11', only = 'ship,yard,wagon,street,mall'] = process.argv;
fs.mkdirSync(out, { recursive: true });
const s = await serve(path.resolve(dist), 0);
const b = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 800, height: 450 }, deviceScaleFactor: 2 });
p.on('pageerror', (e) => console.log('ERR', e.message));
await p.goto(`${s.url}?test&tod=${tod}&rq=${q}`);
await p.waitForFunction(() => document.body.dataset.state === 'ready', null, { timeout: 300000 });
await p.addStyleTag({ content: '*{visibility:hidden!important} canvas.__big{visibility:visible!important}' });
await p.evaluate((q) => {
  window.__TC3D.api('render').renderer().domElement.classList.add('__big');
  const T = window.__TC3D; try { T.api('render').setQuality(q); } catch { /* */ }
  window.__cam = null;
  // מתקדמים עד שהרגע המבוקש קורה, ומחזירים מצלמה
  window.__find = {
    ship() { T.api('player').teleport(1199, 2742, 0); const P = T.api('traffic').port(); for (let i = 0; i < 1200; i++) { T.simOnly(15); const c = P.sim.sts.find((c) => c.cargo && c.k < 3 && c.b > 1183 && c.b < 1192 && c.y > 23); if (c) return { x: 1146, y: 33, z: c.z + 34, lx: 1196, ly: 17, lz: c.z - 2, fov: 58 }; } return null; },
    cruise() { T.api('player').teleport(909.4, 2231, 0); T.simOnly(60 * 28); return { x: 911, y: 4.6, z: 2226, lx: 901, ly: 3.6, lz: 2205, fov: 58 }; },
    cgate() { T.api('player').teleport(934, 2206.5, -Math.PI / 2); T.simOnly(60 * 24); return { x: 953, y: 5, z: 2205, lx: 900, ly: 2, lz: 2205, fov: 58 }; },
    chall() { T.api('player').teleport(909.4, 2190, Math.PI); T.simOnly(60 * 24); return { x: 907, y: 3.5, z: 2219, lx: 932, ly: 3, lz: 2219.8, fov: 65 }; },
    cair() { T.api('player').teleport(909, 2235, 0); T.simOnly(60 * 24); return { x: 846, y: 36, z: 2286, lx: 915, ly: 0, lz: 2196, fov: 58 }; },
    cin() { T.api('player').teleport(909, 2240, Math.PI); const C = T.api('city').cruise(); let out = false; for (let i = 0; i < 9000; i++) { T.simOnly(30); const q = C.info(); if (q.phase !== 'dock') out = true; if (out && q.phase === 'move' && q.x > 855 && q.z < 2350 && q.z > 2290) return { x: 911, y: 5.2, z: 2212, lx: 893, ly: 5, lz: 2262, fov: 62 }; } return null; },
    // המעבורת לאי: ferry — עולים במרינה, fsail — בהפלגה, fisl — יורדים באי
    ferry() { const F = () => T.api('traffic').port().ferry.state(); T.api('player').teleport(895, 1239, -Math.PI / 2); for (let i = 0; i < 1200; i++) { T.simOnly(30); const f = F(); if (f.dock === 'A' && f.phase === 'load' && f.t > 4 && f.cars.some((q) => q.st === 'in' && q.slot != null && q.x < 862 && q.x > 850)) break; } return { x: 851, y: 7.5, z: 1251, lx: 866, ly: 2.5, lz: 1231, fov: 60 }; },
    fsail() { const F = () => T.api('traffic').port().ferry.state(); T.api('player').teleport(895, 1239, -Math.PI / 2); for (let i = 0; i < 1200 && F().dock !== 'A'; i++) T.simOnly(30); for (let i = 0; i < 600 && F().dock; i++) T.simOnly(30); T.simOnly(60 * 22); const f = F(), c = Math.cos(f.h), n = Math.sin(f.h); const P = { x: f.x + c * 40 + n * 34, z: f.z + n * 40 - c * 34 }; T.api('player').teleport(P.x, P.z, Math.atan2(f.x - P.x, P.z - f.z)); T.simOnly(2); return { ...P, y: 15, lx: f.x, ly: 3, lz: f.z, fov: 56 }; },
    fisl() { const F = () => T.api('traffic').port().ferry.state(); T.api('player').teleport(512, 1841, 0.7); for (let i = 0; i < 1200; i++) { T.simOnly(30); const f = F(); if (f.dock === 'B' && f.t > 9) break; } return { x: 517, y: 6, z: 1839, lx: 545, ly: 3, lz: 1802, fov: 58 }; },
    yard() { T.api('player').teleport(1199, 2742, 0); T.simOnly(60 * 60); return { x: 1268, y: 36, z: 2806, lx: 1218, ly: 3, lz: 2700, fov: 58 }; },
    wagon() { T.api('player').teleport(1345, 3040, 3.6); const P = T.api('traffic').port(); for (let i = 0; i < 3600; i++) { T.simOnly(15); const c = P.sim.rail; if (c.cargo && c.ph === 5 && Math.abs(c.b) < 0.5 && c.y < 9.6 && c.y > 8) return { x: 1288, y: 9, z: 3052, lx: 1311, ly: 6, lz: 3071, fov: 55 }; } return null; },
    street() { const P = T.api('traffic').port(); for (let i = 0; i < 3000; i++) { T.simOnly(30); const t = P.road.trucks.find((t) => t.mode === 'go' && t.d.D.id === 'mall' && t.cargo && t.s > t.leg.s1 - 620 && t.s < t.leg.s1 - 420); if (!t) continue; T.api('player').teleport(t.x + 60, t.z + 60, 0); for (let k = 0; k < 400; k++) { T.simOnly(10); if (t.agent && t.v > 3) break; } if (!t.agent) continue; const f = [Math.sin(t.h), -Math.cos(t.h)]; return { x: t.x + f[0] * 11 - f[1] * 9, y: 4.2, z: t.z + f[1] * 11 + f[0] * 9, lx: t.x, ly: 2.4, lz: t.z, fov: 52, rel: 1 }; } return null; },
    mall() { /* הרכבים מצוירים לפי מבט השחקן: הוא חייב לפנות אל המשאית */ T.api('player').teleport(2318, 1150, -Math.PI / 2); const P = T.api('traffic').port(); for (let i = 0; i < 4000; i++) { T.simOnly(15); const d = P.road.dests.find((d) => d.D.id === 'mall'); if (d && d.leg.st.box && d.leg.st.t > 8.6 && d.leg.st.t < 9.2) return { x: 2290, y: 10, z: 1163, lx: 2278, ly: 8, lz: 1150, fov: 58 }; } return null; },
  };
}, q);
for (const n of only.split(',')) {
  const c = await p.evaluate(([n, tod]) => { const c = window.__find[n](); if (c) { const T = window.__TC3D; T.setTime(tod); const g = T.api('world').heightAt(c.x, c.z); if (n === 'street') { c.y += g; const l = Math.hypot(c.lx - c.x, c.lz - c.z), ux = (c.lx - c.x) / l, uz = (c.lz - c.z) / l; T.api('player').teleport(c.x - ux * 9, c.z - uz * 9, Math.atan2(ux, -uz)); } /* התנועה מחליטה קרוב או רחוק לפי מצלמת השחקן: הרכב שלו מאחורי המצלמה, לא בפריים */ T.step(1); T.api('render').setCameraOverride(c); T.render(); } return c; }, [n, +tod]);
  if (!c) { console.log(n + ': הרגע לא נמצא'); continue; }
  for (let i = 0; i < 16; i++) { await p.waitForTimeout(300); await p.evaluate(() => window.__TC3D.render()); }
  const f = path.join(out, `${n}_${q}_${+tod > 18 || +tod < 6 ? 'night' : 'day'}.jpg`);
  for (const quality of [74, 60, 46]) { await p.screenshot({ path: f, type: 'jpeg', quality }); if (fs.statSync(f).size < 250000) break; }
  console.log(f, Math.round(fs.statSync(f).size / 1024) + 'KB');
}
process.kill(process.pid, 'SIGKILL');
