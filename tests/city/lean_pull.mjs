#!/usr/bin/env node
// השיידר הרזה של החפצים הקטנים (city/facade_lean.js) מול המלא, על אותו פריים בדיוק (מחליפים חומר ומציירים שוב), יום ולילה; ואף סוג
// משטח שלא ברשימה (pull.js · SURF).
//   node tests/city/lean_pull.mjs [תיקיית בנייה] [--q low] [--shot תיקייה]
import fs from 'node:fs'; import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';
const av = process.argv.slice(2), arg = (k, d) => (av.includes(k) ? av[av.indexOf(k) + 1] : d), dir = av[0] && !av[0].startsWith('--') ? av[0] : 'dist', SHOT = arg('--shot', '');
const br = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] }), srv = await serve(dir, 0);
const SPOTS = ['city_square', 'old_town_market', 'mall', 'gas_station_3', 'port_containers', 'airport_terminal', 'hospital', 'promenade'];
async function run() {
  const p = await br.newPage({ viewport: { width: 640, height: 360 } }); p.setDefaultTimeout(600000);
  const errs = []; p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text().slice(0, 300)); });
  await p.goto(`${srv.url}?test&rstill&nomenu&nosave&rq=${arg('--q', 'low')}&seed=3`); await p.waitForFunction(() => document.body.dataset.state === 'ready');
  await p.evaluate(() => window.__TC3D.step(60)); await p.waitForTimeout(6000); await p.evaluate(() => window.__TC3D.step(60)); // מה שנטען ברקע (האי הרחוק) — בשתי הריצות
  const out = [];
  for (const tod of [13, 22]) for (const s of SPOTS) out.push(await p.evaluate(({ s, tod }) => {
    const T = window.__TC3D, W = T.api('world'), R = T.api('render'), sc = R.scene(), q = W.poi(s); if (!q) return null;
    T.setTime(tod); T.api('player').teleport(q.x, q.z, 0); T.step(30);
    let P = null; sc.traverse((o) => { const u = o.userData && o.userData.pull; if (u && (!P || u.n > P.n)) P = u; });
    // המצלמה מול הפריטים הקרובים: 14 מ' מהחפץ הצפוף ביותר בסביבה
    let b = null, bn = -1; for (let i = 0; i < P.n; i++) { const d = Math.hypot(P.x[i] - q.x, P.z[i] - q.z); if (d > 120) continue; let n = 0; for (let k = i % 7; k < P.n; k += 7) if (Math.abs(P.x[k] - P.x[i]) < 15 && Math.abs(P.z[k] - P.z[i]) < 15) n++; if (n > bn) { bn = n; b = i; } }
    if (b == null) b = 0; const x = P.x[b], z = P.z[b], y = W.heightAt(x, z);
    const RE = /^(peds|npc|yosef|vehicle|traffic|transit|police)/; const hid = []; for (const c of sc.children) if (RE.test(c.name) && c.visible) { c.visible = false; hid.push(c); } sc.traverse((o) => { if (o.visible && /tree|veg|plant|grass|palm|flower|bush|shrub|leaf|cloud|sky|water|sea|river/i.test(o.name)) { o.visible = false; hid.push(o); } }); // מה שזז ברוח ובזמן
    const ov = { x: x + 11, y: y + 4.5, z: z + 9, lx: x, ly: y + 1, lz: z, fov: 60 }; R.setCameraOverride(ov);
    const c = R.renderer().domElement, gl = R.renderer().getContext(), w = c.width, h = c.height, shots = [];
    const D = P.deep, sets = [P, D].filter((q) => q && q.mesh), lean = sets.map((q) => q.mesh.material), full = (window.__full ||= sets.map((q) => q.fullMaterial()));
    const grab = () => { R.renderer().render(sc, R.camera()); const px = new Uint8Array(w * h * 4); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px); shots.push(c.toDataURL('image/jpeg', 0.9)); return px; };
    const use = (list) => sets.forEach((q, i) => { q.mesh.material = list[i]; });
    T.render(); T.render(); grab(); const a = grab(); use(full); grab(); const b2 = grab(); const none = sets.map((q) => q.mesh.visible); sets.forEach((q) => { q.mesh.visible = false; }); const e = grab(); sets.forEach((q, i) => { q.mesh.visible = none[i]; }); use(lean);
    let n = 0, m = 0, used = 0; for (let k = 0; k < a.length; k += 4) { let d = 0, u = 0; for (let j = 0; j < 3; j++) { d = Math.max(d, Math.abs(a[k + j] - b2[k + j])); u = Math.max(u, Math.abs(a[k + j] - e[k + j])); } if (d > 2) n++; if (d > m) m = d; if (u > 6) used++; }
    for (const o of hid) o.visible = true;
    return { s, tod, n, m, used, total: w * h, shots: [shots[3], shots[1]], cam: R.camera().position.toArray().map((v) => +v.toFixed(1)), surf: P.surfaces, extra: [...P.extra, ...(D ? D.extra || [] : [])] };
  }, { s, tod }));
  await p.close(); return { out: out.filter(Boolean), errs };
}
const { out, errs } = await run(); let bad = 0;
console.log('סוגי המשטח בחפצים:', out[0].surf.join(', '));
if (out[0].extra.length) { bad++; console.log('✗ סוגים שלא ברשימה (pull.js · SURF):', out[0].extra.join(', ')); }
for (const a of out) {
  const ok = a.n === 0; if (!ok) bad++;
  console.log(`${ok ? '✓' : '✗'} ${a.s} ${a.tod}:00 — ${a.n} פיקסלים שונים (מרבי ${a.m}); החפצים מכסים ${a.used} מתוך ${a.total}, מצלמה ${a.cam}`);
  if (SHOT) { fs.mkdirSync(SHOT, { recursive: true }); ['full', 'lean'].forEach((k, i) => fs.writeFileSync(`${SHOT}/${a.s}_${a.tod}_${k}.jpg`, Buffer.from(a.shots[i].split(',')[1], 'base64'))); }
}
if (out.reduce((q, a) => q + a.used, 0) < 5000) { bad++; console.log('✗ כמעט אין חפצים בתמונות — הבדיקה לא בודקת כלום'); }
if (errs.length) { bad++; console.log('✗ שגיאות', errs.slice(0, 3)); }
await br.close(); console.log(bad ? `נכשלו ${bad}` : 'הכול עבר'); process.exit(bad ? 1 : 0);
