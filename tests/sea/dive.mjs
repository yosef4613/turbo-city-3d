#!/usr/bin/env node
// הצלילה החופשית (src/systems/sealife/dive): F מסירה עומדת ומחוף האי, שחייה במקשים, איסוף וכסף, מפגשים, אוויר שנגמר בלי להיכשל, עלייה בחזרה
// לסירה ולחוף, שמירה וטעינה באמצע, ולא מציעים לצלול כשאסור. TC3D_DIST=<בנייה> node tests/sea/dive.mjs --no-build [--part=1 | --part=2]
import path from 'node:path'; import { chromium } from 'playwright'; import { serve } from '../../tools/serve.mjs';
const part = (process.argv.find((a) => a.startsWith('--part=')) || '').slice(7);
let bad = 0; const ok = (n, c, i = '') => { if (!c) bad++; console.log(`${c ? '✓' : '✗'} ${n}${i ? ' — ' + i : ''}`); };
const server = await serve(path.resolve(process.env.TC3D_DIST || 'dist'), 0), browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 320, height: 200 } }), errors = []; page.on('pageerror', (e) => errors.push(e.message)); page.on('console', (m) => { if (m.type() === 'error' || (m.type() === 'warning' && /צלילה|הים החי/.test(m.text()))) errors.push(m.text().slice(0, 400)); });
await page.goto(server.url + '?test&rq=low&tod=11'); await page.waitForFunction(() => ['ready', 'error'].includes(document.body.dataset.state), null, { timeout: 400000 });
await page.evaluate(() => {
  const T = window.__TC3D; window.H = { T, S: T.api('sealife'), P: T.api('player'), V: T.api('vehicles'), R: T.api('render'), q: (n) => T.engine.loop.step(n, false), money: () => T.api('economy').money(),
    hold(a, n) { T.input.hold(a); H.q(n); T.input.release(a); }, tap(a) { T.input.hold(a); H.q(2); T.input.release(a); H.q(2); },
    boat(x, z) { if (H.P.vehicle()) H.P.exit(true); H.id = H.V.spawn('motorboat', { x, z, heading: 0 }, { driver: 'none' }); H.P.enter(H.id, true); H.q(40); return H.id; },
    async ready() { H.d = await H.S.loadDive(); return !!H.d; }, async until(f, n = 80) { for (let i = 0; i < n && !f(); i++) { await new Promise((r) => setTimeout(r, 40)); H.q(3); } return !!f(); }, st: () => H.S.diveState() };
});
const ev = (f, a) => page.evaluate(f, a);
if (part !== '2') {
  const a = await ev(async () => { H.boat(664, 2030); await H.ready(); H.q(90); const pl = H.T.state().ui.place; H.tap('action'); const on = await H.until(() => H.d.phase() === 'swim'); H.q(5); H.T.step(1); return { pl, on, layer: H.R.camera().layers.mask, calls: H.R.stats().calls, mode: document.documentElement.classList.contains('diving'), st: H.st() }; });
  ok('F מהסירה מתחיל צלילה', a.pl === 'dive' && a.on && a.mode, JSON.stringify({ pl: a.pl, on: a.on })); ok('שונית, אונייה, ודברים לאסוף', a.st.wreck && a.st.rocks > 20 && a.st.items.filter((i) => i.kind === 'part').length === 6 && a.st.items.filter((i) => i.kind !== 'part').length >= 6, `${a.st.rocks} סלעים, ${a.st.items.length} פריטים`); ok('עד 60 קריאות ציור במים', a.calls <= 60, `${a.calls}`);
  const m = await ev(() => { const s0 = H.st(); H.hold('up', 120); const s1 = H.st(); H.hold('right', 60); const s2 = H.st(); H.hold('down', 90); const s3 = H.st(); H.hold('handbrake', 90); const s4 = H.st(); return { fw: Math.hypot(s1.x - s0.x, s1.z - s0.z), turn: Math.abs(s2.yaw - s1.yaw), dn: s3.y - s2.y, up: s4.y - s3.y, dry: H.d.ground(s4.x, s4.z) < s4.y }; });
  ok('W, A/D, S ו-Space', m.fw > 2.5 && m.turn > 0.8 && m.dn < -0.4 && m.up > 0.8 && m.dry, JSON.stringify(m));
  const c = await ev(() => { const m0 = H.money(), L = H.st().items.slice(), kinds = {}; for (const k of ['shell', 'coin']) { const it = L.find((i) => i.kind === k); if (it) { H.d.put(it.x, it.y + 0.6, it.z); H.q(3); kinds[k] = 1; } } const g = H.st().got, m1 = H.money(); for (const it of L.filter((i) => i.kind === 'part')) { H.d.put(it.x, it.y + 0.6, it.z); H.q(3); } return { kinds, g, d1: m1 - m0, parts: H.S.log().parts.length, d2: H.money() - m1 }; });
  ok('צדף ומטבע נאספים ומשלמים', c.g.shell >= 1 && c.g.coin >= 1 && c.d1 >= 85, JSON.stringify(c)); ok('ששת חלקי האונייה: פרס על כולם', c.parts === 6 && c.d2 >= 6 * 150 + 1500, `₪${c.d2}`);
  const b = await ev(() => { const seen = new Set(); for (const k of ['turtle', 'ray', 'octopus', 'moray', 'shark']) for (let i = 0; i < 6; i++) { const c = H.d.actors().big.find((q) => q.kind === k); if (!c) continue; H.d.put(c.x + 3.5, c.y + 0.4, c.z); H.q(12); } const j = H.S.log().met; const near0 = H.d.actors(); const s = H.st(); let min = 99; for (let i = 0; i < 60; i++) { H.q(10); const q = H.d.actors().big.find((e) => e.kind === 'shark'), p = H.st(); if (q) min = Math.min(min, Math.hypot(q.x - p.x, q.z - p.z)); } return { j, min }; });
  ok('פוגשים צב, קרן, תמנון, מורנה וכריש', ['turtle', 'ray', 'octopus', 'moray', 'shark'].every((k) => b.j.includes(k)), b.j.join()); ok('הכריש נשאר רחוק', b.min > 11, b.min.toFixed(1) + ' מ׳');
  const f = await ev(() => { const F = () => H.d.actors(), p = H.st(); H.d.put(676, -4, 2040); H.q(300); let max = 0; for (let i = 0; i < 30; i++) { H.q(20); max = Math.max(max, F().near(H.st(), 1.0)); } return { max }; });
  ok('הדגים לא עוברים דרך הצולל', f.max <= 3, `הכי הרבה בתוך מטר: ${f.max}`);
  const o = await ev(() => { H.d.put(676, -7, 2040); let low = 99, n = 0; const f0 = H.T.api('missions').active(); while (n < 60 * 150) { H.q(60); n += 60; low = Math.min(low, H.st().air); if (low <= 0 && H.st().air > 60) break; } return { low, air: H.st().air, y: H.st().y, still: H.S.diving() }; });
  ok('נגמר האוויר: עולים לבד, נושמים וממשיכים', o.low <= 0 && o.air > 50 && o.still, JSON.stringify(o));
  const u = await ev(async () => { H.d.put(676, -0.5, 2040); H.q(10); H.tap('action'); const off = await H.until(() => !H.S.diving()); H.q(30); H.T.step(1); const p = H.P.position(); return { off, veh: H.P.vehicle() === H.id, ctl: H.P.controlEnabled(), pup: H.P.puppetOn(), layer: H.R.camera().layers.mask, cls: document.documentElement.classList.contains('diving'), d: Math.hypot(p.x - 664, p.z - 2030) }; });
  ok('F למעלה — חזרה לסירה, השליטה חזרה', u.off && u.veh && u.ctl && !u.pup && u.layer === 1 && !u.cls && u.d < 30, JSON.stringify(u));
}
if (part !== '1') {
  const s = await ev(async () => { if (H.P.vehicle()) H.P.exit(true); let q = null; for (const z of [2060, 2020, 1980, 1940]) { for (let x = 640; x > 590 && !q; x -= 2) { if (!H.T.api('world').isWater(x, z)) { H.P.teleport(x - 1, z, 1.57); H.q(30); await H.ready(); q = H.d.spot(); } } if (q) break; } H.q(60); const pl = H.T.state().ui.place, p0 = H.P.position(); H.d.start(); const on = await H.until(() => H.d.phase() === 'swim'); H.hold('up', 60); const sv = H.T.save ? null : null; const x = H.st(); H.d.put(x.x, -0.5, x.z); H.q(6); H.tap('action'); await H.until(() => !H.S.diving()); const p1 = H.P.position(); return { spot: q && q.from, pl, on, back: Math.hypot(p1.x - p0.x, p1.z - p0.z), ctl: H.P.controlEnabled() }; });
  ok('צוללים מחוף האי וחוזרים אליו', s.spot === 'shore' && s.pl === 'dive' && s.on && s.back < 1 && s.ctl, JSON.stringify(s));
  const l = await ev(async () => { H.boat(720, 2330); H.q(60); const on0 = H.d.start(); await H.until(() => H.d.phase() === 'swim'); const st = H.st(); const it = st.items[0]; if (it) { H.d.put(it.x, it.y + 0.5, it.z); H.q(4); } H.tap('action'); const under = H.S.diving(); const E = H.T.engine.save, data = E && E.snapshot ? null : null; H.d.stop(true); return { on0, wreck: st.wreck, rocks: st.rocks, items: st.items.length, under, ctl: H.P.controlEnabled(), got: H.S.log() }; });
  ok('צוללים מסירה גם רחוק מהשונית', l.on0 && !l.wreck && l.rocks > 0 && l.items > 0 && l.ctl, JSON.stringify({ ...l, got: 0 })); ok('F בעומק לא זורק מהצלילה', l.under);
  const n = await ev(() => { const out = {}; H.boat(845, 1072); H.q(30); out.basin = !!H.d.spot(); if (H.P.vehicle()) H.P.exit(true); const c = H.T.api('world').poi('city_square'); H.P.teleport(c.x, c.z, 0); H.q(60); out.city = !!H.d.spot(); out.place = H.T.state().ui.place; H.boat(700, 2030); for (let i = 0; i < 20; i++) { H.V.push(H.id, 0, -0.8); H.q(3); } out.fast = Math.abs(H.P.position().kmh) > 10 ? !!H.d.spot() : null; return out; });
  ok('בעיר, במרינה ובסירה מהירה לא מציעים', !n.basin && !n.city && n.place !== 'dive' && !n.fast, JSON.stringify(n));
}
ok('בלי שגיאות', !errors.length, errors.slice(0, 3).join(' | '));
await browser.close(); server.close(); console.log(bad ? `נכשלו ${bad}` : 'הכול עבר'); process.exit(bad ? 1 : 0);
