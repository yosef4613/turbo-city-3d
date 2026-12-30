#!/usr/bin/env node
// הדגים שרואים מלמעלה (src/systems/sealife/surface.js): נמצאים במזחים, במעגן ובאגמים, רק המינים של העמדה, במים בלבד, קופצים, בורחים
// מסירה, צב ים ליד האי; ובעיר, בנסיעה מהירה ובתוך מבנה — הרשת כבויה (אפס קריאות ציור). TC3D_DIST=<בנייה> node tests/sea/life.mjs --no-build --part=1 (ואז --part=2: מתחיל ברכב)
import path from 'node:path'; import fs from 'node:fs'; import { chromium } from 'playwright'; import { serve } from '../../tools/serve.mjs';
const part = (process.argv.find((a) => a.startsWith('--part=')) || '').slice(7); // 1 — העמדות והאגמים · 2 — התנהגות, עיר, מעבד
let bad = 0; const ok = (n, c, i = '') => { if (!c) bad++; console.log(`${c ? '✓' : '✗'} ${n}${i ? ' — ' + i : ''}`); };
const SP = JSON.parse(fs.readFileSync('data/fishing/species.json')).species, water = Object.fromEntries(SP.map((s) => [s.id, s.water]));
const server = await serve(path.resolve(process.env.TC3D_DIST || 'dist'), 0), browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 320, height: 200 } }), errors = []; page.on('pageerror', (e) => errors.push(e.message)); page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 300)); });
await page.goto(server.url + '?test&rq=low&tod=11'); await page.waitForFunction(() => ['ready', 'error'].includes(document.body.dataset.state), null, { timeout: 400000 });
await page.evaluate(() => { const T = window.__TC3D; window.H = { T, S: T.api('sealife'), P: T.api('player'), W: T.api('world'), q: (n) => T.engine.loop.step(n, false),
  go(x, z, h = 0) { T.input.clear(); if (H.P.vehicle()) H.P.exit(true); H.P.teleport(x, z, h); T.step(2); H.q(75); T.step(1); return H.see(); }, see: () => ({ ...H.S.stats(), fish: H.S.fish(), tu: H.S.turtles() }) }; });
const ev = (f, a) => page.evaluate(f, a);
ok('המערכת עלתה', (await ev(() => H.T.statuses().sealife)) === 'ok');
if (part !== '2') {
const spots = await ev(() => H.T.api('fishing').spots().filter((s) => s.water !== 'sea').map((s) => ({ id: s.id, x: s.x, z: s.z, dir: s.dir, water: s.water })));
for (const s of spots) {
  const r = await ev((s) => { const o = H.go(s.x, s.z, s.dir), f = o.fish.filter((e) => e.site === s.id); return { n: f.length, ids: [...new Set(f.map((e) => e.id))], wet: s.water === 'pond' || f.every((e) => H.W.isWater(e.x, e.z)), drawn: o.drawn }; }, s);
  ok(`דגים בעמדה ${s.id}`, r.n >= 1 && r.wet && r.drawn && r.ids.every((i) => water[i].includes(s.water)), `${r.n} · ${r.ids}${r.drawn ? '' : ' · לא מצויר'}`);
}
const lakes = await ev(() => H.S.sites().filter((s) => s.ring && !s.spot).map((s) => { const o = H.go(s.x + 14, s.z, -1.57); return [s.id, o.fish.filter((f) => f.site === s.id).length]; }));
ok('דגים בכל אגם', lakes.length >= 5 && lakes.every((l) => l[1] > 0), JSON.stringify(lakes));
}
if (part !== '1') {
const fast = await ev(() => { const V = H.T.api('vehicles'), id = H.P.vehicle(); H.P.teleport(853, 1050, 1.57); H.T.step(2); H.q(75); H.T.step(1); const slow = H.see().active; H.T.input.hold('up'); for (let i = 0; i < 110; i++) { if (V.get(id).speed < 17) V.push(id, 1, 0); H.q(1); } H.T.input.release('up'); const k = Math.abs(H.P.position().speed) * 3.6, a = H.see(); return { id, slow, k: Math.round(k), act: a.active }; });
ok('בנסיעה מהירה ליד הים — כבוי', !!fast.id && fast.slow > 0 && fast.k > 45 && !fast.act, JSON.stringify(fast));
const j = await ev(() => { const o = H.go(843, 1050, -1.57), a = o.jumps; const did = H.S.jump(); H.q(12); const air = H.see().fish.some((f) => f.air); H.q(60 * 40); return { did, air, n: H.S.stats().jumps - a }; });
ok('דג קופץ מהמים, וגם לבד מדי פעם', j.did && j.air && j.n >= 3, JSON.stringify(j));
const tu = await ev(() => { const o = H.go(606, 1950, 1.57); let hi = -9; for (let i = 0; i < 25; i++) { H.q(60); for (const t of H.S.turtles()) hi = Math.max(hi, t.y); } return { n: o.tu.length, hi, wet: H.S.turtles().every((t) => H.W.isWater(t.x, t.z)) }; });
ok('צב ים ליד חוף האי, עולה לנשום', tu.n >= 1 && tu.hi > -0.15 && tu.wet, JSON.stringify(tu));
const boat = await ev(() => { H.go(843, 1050, -1.57); H.q(200); const V = H.T.api('vehicles'), F = () => H.S.fish().filter((f) => f.site === 'marina_1'), a = F(), c = a.reduce((q, f) => [q[0] + f.x / a.length, q[1] + f.z / a.length], [0, 0]); const id = V.spawn('motorboat', { x: c[0] - 3, z: c[1] - 5, heading: 0 }, { driver: 'none' }); H.P.enter(id, true); V.setControls(id, { throttle: 0.4 }); H.T.input.set ? H.T.input.set('up', true) : 0; let d0 = 0, d1 = 0; const sp = () => { const f = F(), m = [f.reduce((q, e) => q + e.x / f.length, 0), f.reduce((q, e) => q + e.z / f.length, 0)]; return f.reduce((q, e) => q + Math.hypot(e.x - m[0], e.z - m[1]) / f.length, 0); }; d0 = sp(); for (let i = 0; i < 12; i++) { V.push && V.push(id, 0, 0.6); H.q(8); d1 = Math.max(d1, sp()); } H.P.exit(true); V.despawn(id); H.T.input.clear(); return { d0, d1, n: a.length }; });
ok('הלהקה מתפזרת כשעוברת סירה', boat.d1 > boat.d0 * 1.15, JSON.stringify(boat));
const ph = await ev(() => { H.go(843, 1050, -1.57); H.q(120); H.T.step(2); const L = H.S.photoList(843, 1050, 60), p = H.W.poi('city_square'); H.go(p.x, p.z); return { n: L.length, ids: [...new Set(L.map((q) => q.kind))], ok: L.every((q) => q.y < 0.6 && q.y > -3 && q.w > 0.1 && H.W.isWater(q.x, q.z)), city: H.S.photoList(p.x, p.z, 200).length }; });
ok('לאלבום: רק דגים שמצוירים עכשיו', ph.n > 0 && ph.ok && ph.city === 0, JSON.stringify(ph));
for (const [n, x, z] of [['כיכר העיר', 'city_square'], ['המוסך', 'garage_turbo'], ['השוק', 'old_town_market']].map(([n, k]) => [n, k])) { const r = await ev((k) => { const p = H.W.poi(k), o = H.go(p.x, p.z); return { a: o.active, d: o.drawn }; }, x); ok(`${n}: אפס קריאות ציור`, !r.d, JSON.stringify(r)); }
const cpu = await ev(() => { H.go(843, 1050, -1.57); H.T.timing(true); H.T.takeTiming(); H.T.step(200); const u = H.T.takeTiming(); for (let i = 0; i < 10; i++) H.T.render(); const f = H.T.takeTiming(); H.go(...Object.values(H.W.poi('city_square')).filter((v) => typeof v === 'number').slice(0, 2)); H.T.takeTiming(); H.T.step(200); const c = H.T.takeTiming(); H.T.timing(false); return { u: u.sealife.u / 200, f: ((f.sealife && f.sealife.f) || 0) / 10, city: ((c.sealife && c.sealife.u) || 0) / 200 }; });
ok('מעבד: עד 0.25 מ"ש לצעד ליד המים, כמעט אפס בעיר', cpu.u < 0.25 && cpu.city < 0.03, JSON.stringify(cpu));
}
ok('בלי שגיאות', !errors.length, errors.slice(0, 3).join(' | '));
await browser.close(); server.close(); console.log(bad ? `נכשלו ${bad}` : 'הכול עבר'); process.exit(bad ? 1 : 0);
