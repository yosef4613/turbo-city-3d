#!/usr/bin/env node
// צילומי הדיג: מריץ דיג שלם בתוך הדף (קלט וירטואלי, בלי ציור בדרך) ומצלם רק ברגעים שביקשו.
// node tests/fishing/look.mjs <תיקייה> [--q=low] [--tod=12] [--at=841,1140] [--moments=menu,aim,charge,fly,wait,shade,bite,fight,jump,net,lift,show,leave] [--rod=rod-l1] [--bait=] [--fish=FS-SE-03:1] [--ext=png]
import fs from 'node:fs';
import { launch, open } from './kit.mjs';
const out = process.argv[2], A = Object.fromEntries(process.argv.slice(3).map((a) => a.replace(/^--/, '').split('=')));
fs.mkdirSync(out, { recursive: true });
const t0 = Date.now(), [x, z] = (A.at || '841,1140').split(',').map(Number), L = await launch();
const g = await open(L, { quality: A.q || 'low', tod: A.tod || 12, w: +(A.w || 960), h: +(A.h || 540), query: A.query || '' });
await g.page.evaluate(([rod, bait, fish]) => {
  const T = window.__TC3D, F = T.api('fishing'), I = T.input;
  window.__fish = {
    step: (s, d = false) => T.engine.loop.step(Math.round(s * 60), d),
    prep() { F.gear.give('rod-l1'); if (rod) { F.gear.give(rod); F.gear.equip(rod); } if (bait) { F.gear.give(bait, 5); F.gear.equip(bait); }
      if (fish) { const E = F.engine(), [id, sz] = fish.split(':'); E.forced = true; const o = E.catchFish; E.catchFish = () => { const q = E.species(id), len = E.priceRange(id, +sz).maxLen; void o; return { id, name: q.name, size: +sz, sizeName: E.SIZES[+sz], len, kg: E.weightKg(id, len), value: E.valueOf(id, +sz, len), keep: q.keep }; }; } },
    until(ph, max = 40) { for (let t = 0; t < max; t += 0.05) { if (F.state().phase === ph) return true; this.step(0.05); } return F.state().phase; },
    // מאבק: dist — עד המרחק הזה, או סוף
    fight(stop) { let n = 0; while (F.state().phase === 'fight' && n++ < 1600) { const f = F.state().fight; if (stop && stop(f)) break; if (f.T < 0.74) I.hold('action'); else I.release('action'); I[f.big && f.side > 0.4 ? 'hold' : 'release']('left'); I[f.big && f.side < -0.4 ? 'hold' : 'release']('right'); this.step(0.05); } return F.state().phase; },
    clear: () => I.clear(), hold: (a) => I.hold(a), release: (a) => I.release(a),
  };
}, [A.rod, A.bait, A.fish]);
const run = (f, a) => g.page.evaluate(f, a), step = (s) => g.step(s, true);
const want = (A.moments || 'menu,aim,charge,fly,wait,shade,bite,fight,net,lift,show,leave').split(','), files = [];
const shot = async (n) => { if (!want.includes(n)) return; const f = `${out}/${n}.${A.ext || 'png'}`; await g.shot(f); files.push(f); console.log(n, JSON.stringify((await g.snap()).hud), ((Date.now() - t0) / 1000).toFixed(0) + 's'); };
await g.at(x + 1, z); await g.ready(); await run(() => window.__fish.prep()); await step(0.5);
await run(() => window.__fish.hold('action')); await step(0.1); await run(() => window.__fish.release('action')); await g.step(1.4); await shot('menu');
if (await run(() => !!window.__TC3D.api('fishing').state().menu)) { await run(() => window.__fish.hold('action')); await step(0.1); await run(() => window.__fish.release('action')); await g.step(0.4); } await shot('aim');
await run(() => window.__fish.hold('action')); await g.step(+(A.power || 0.85)); await shot('charge');
await run(() => window.__fish.release('action')); await g.step(0.34); await step(0.02); await g.step(0.4); await shot('fly');
await run(() => window.__fish.until('wait')); await g.step(1); await shot('wait');
if (A.lure) await run(() => window.__fish.hold('action'));
await run(() => { const F = window.__TC3D.api('fishing'); for (let i = 0; i < 600 && !document.querySelector('.fishhud.alert'); i++) { window.__fish.step(0.05); if (F.state().phase !== 'wait' || F.state().fishIn > 0.8) break; } }); await shot('shade');
await run(() => { for (let i = 0; i < 900 && !['bite', 'fight', 'aim'].includes(window.__TC3D.api('fishing').state().phase); i++) window.__fish.step(0.05); }); if ((await g.snap()).phase === 'bite') { await g.step(0.4); await shot('bite'); }
await run(() => { window.__fish.hold('action'); window.__fish.step(0.1); window.__fish.fight((f) => f.dist < f.from * 0.75); }); await step(0.05); await shot('fight');
await run(() => window.__fish.fight((f) => f.jump > 0.3 && f.jump < 0.6)); if ((await g.snap()).phase === 'fight') await shot('jump');
await run(() => { window.__fish.fight(); window.__fish.clear(); }); await step(0.05); await g.step(0.5); await shot('net');
await g.step(0.55); await shot('lift');
await run(() => window.__fish.until('show', 6)); await step(0.05); await g.step(1.6); await step(0.05); await shot('show');
await run(() => window.__fish.hold('action')); await step(0.1); await run(() => window.__fish.clear()); await g.step(0.4); await shot('leave'); await g.step(0.9); await shot('swim');
console.log('שגיאות:', g.errors.slice(0, 4).join(' | ') || 'אין', await run(() => window.__TC3D.statuses().fishing), 'סוף:', (await g.snap()).phase);
await L.close();
