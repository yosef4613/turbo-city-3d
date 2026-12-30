#!/usr/bin/env node
// מיפוי: נכנסים לכל מקום, מפעילים כל פעולה, ורושמים איזה תפריט נפתח (כותרת, אפשרויות, מראה). לא בודק כלום — רק רושם JSON.
//   TC3D_DIST=<בנייה> node tests/ui/menu_map.mjs --out=<קובץ> [--shard=0/2] [--shots=<תיקייה>] [--only=room:hotel,shop:cafe]
import fs from 'node:fs';
import { launch, open, drivers } from './lib/menus_kit.mjs';
const arg = (n) => (process.argv.find((a) => a.startsWith(`--${n}=`)) || '').split('=')[1], [S, N] = (arg('shard') || '0/1').split('/').map(Number), SHOTS = arg('shots'), only = (arg('only') || '').split(',').filter(Boolean);
if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
const L = await launch(), G = await open(L), out = []; await drivers(G);
const places = await G.ev(() => { const C = window.__TC3D.api('city'); return [...(C.rooms().places ? C.rooms().places() : []).map((p) => 'room:' + (p.id || p)), ...C.inside().kinds().map((k) => 'shop:' + k), 'terminal', 'mall', 'sky:lobby', 'sky:deck']; });
for (const w of (only.length ? only : places.filter((_, i) => i % N === S))) {
  const [k, id] = w.split(':'), t0 = Date.now(); let acts = [];
  try {
    if (!(await G.ev(([k, id]) => window.__DR.enter(k, id), [k, id]))) { out.push({ w, fail: 'לא נכנסים' }); continue; }
    acts = await G.ev((k) => window.__DR.acts(k), k);
    for (const a of acts) {
      if (!(await G.ev((k) => window.__DR.D[k].on(), k))) await G.ev(([k, id]) => window.__DR.enter(k, id), [k, id]);
      const p = await G.ev(([k, id]) => window.__DR.stand(k, id), [k, a.id]); if (!p) { out.push({ w, a: a.id, none: 1 }); continue; }
      await G.key('KeyF', 4); let c = null; for (let i = 0; i < 10 && !(c = await G.choice()); i++) await G.step(20, 10);
      if (!c) { out.push({ w, a: a.id, p, menu: 0 }); await G.ev(() => window.__TC3D.stepOnly(60)); continue; }
      out.push({ w, a: a.id, p, mode: c.mode, title: c.title, opts: c.opts }); if (SHOTS) { await G.wait(300); await G.shot(`${SHOTS}/${k}_${id || ''}_${a.id}.jpg`); }
      await G.key('KeyE', 4); await G.ev(() => window.__TC3D.api('ui').closeChoice());
    }
  } catch (e) { out.push({ w, fail: String(e).slice(0, 160) }); }
  console.log(w, acts.length, ((Date.now() - t0) / 1000).toFixed(0) + 's'); fs.writeFileSync(arg('out'), JSON.stringify(out, null, 1));
}
await L.close(); console.log('סוף');
