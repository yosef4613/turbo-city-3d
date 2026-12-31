#!/usr/bin/env node
// צילום הקומות שמעל הלובי והגגות (r9-inside). עולים דרך המעלית מתוך הלובי.
//   TC3D_DIST=<בנייה> node tests/city/up_shots.mjs --shots <תיקייה> [arch news … clocks … roof_pigeons …] [--q high] [--tod 21] [--n 0]   (n — איזה בניין מהסוג)
import { open } from './places23_lib.mjs';
const av = process.argv.slice(2), opt = (k, d) => { const i = av.indexOf('--' + k); return i < 0 ? d : av[i + 1]; }, kinds = av.filter((a, i) => !a.startsWith('--') && !(av[i - 1] || '').startsWith('--')), n = +opt('n', 0);
const { ev, shot, errs, done } = await open(); const lap = (ms) => new Promise((r) => setTimeout(r, ms));
await ev(({ q, tod }) => { const T = window.__TC3D; T.setTime(tod); if (q !== 'low') T.settings.set('quality', q); T.api('traffic').setDensity(0); }, { q: opt('q', 'low'), tod: +opt('tod', 12) });
const all = await ev(() => { const RM = window.__H.RM, L = RM.places().filter((p) => /^lobby_/.test(p.id)).map((p) => RM.lobby(+p.id.slice(6))), o = {}, roofs = {}; let up = 0, rf = 0, none = 0; for (const p of L) { const F = p.floors(); for (const f of F) (o[f.kind] ||= []).push([p.bid, f.id, f.floor, f.name]); up += F.length; if (p.roof()) { rf++; (roofs.any ||= []).push(p.bid); } if (!F.length && p.type !== 'bank') none++; } return { o, roofs, up, rf, none, n: L.length }; });
console.log('לובאים', all.n, '· קומות', all.up, '· גגות', all.rf, '· בלי קומה', all.none, JSON.stringify(Object.fromEntries(Object.entries(all.o).map(([k, v]) => [k, v.length]))));
for (const k of kinds) {
  if (k.startsWith('roof')) {
    const want = k.slice(5); let hit = 0; for (const bid of all.roofs.any) { const r = await ev(async ({ bid, want }) => { const H = window.__H, D = H.T.api('city').decks(); H.T.api('player').teleport(H.RM.lobby(bid).x, H.RM.lobby(bid).z, 0); const ok = D.open('roof_' + bid); if (!ok) return 'x'; const n = D.name(); return n; }, { bid, want });
      const nm = { pigeons: 'גג היונים', garden: 'הגינה שעל הגג', lounge: 'גג ההפסקות', dish: 'גג הצלחת' }; if (want && r !== nm[want]) { await ev(() => window.__H.T.api('city').decks().close()); continue; } if (hit++ < n) { await ev(() => window.__H.T.api('city').decks().close()); continue; }
      console.log(k, bid, r); await ev(() => window.__H.T.step(40)); await shot(k + '_1'); await ev(() => { const H = window.__H, D = H.T.api('city').decks(), a = D.actions().find((q) => ['feed', 'water', 'rest', 'dish'].includes(q.id)); D.run(a.id); H.T.step(100); }); await shot(k + '_2'); if (want === 'lounge') await ev(() => { window.__H.T.input.tap('action'); window.__H.T.step(4); });
      await ev(() => { const H = window.__H, D = H.T.api('city').decks(); D.run('plane'); H.T.step(90); }); await shot(k + '_3'); await ev(() => window.__H.T.step(900)); await ev(() => window.__H.T.api('city').decks().close()); break; }
    continue;
  }
  const p = (all.o[k] || [])[n]; if (!p) { console.log('אין', k); continue; }
  const r = await ev(async (p) => { const H = window.__H, t = performance.now(); H.RM.ride(p[1], {}); for (let i = 0; i < 1500 && H.RM.state() !== 'in'; i++) await new Promise((r) => setTimeout(r, 10)); const ms = Math.round(performance.now() - t); H.T.stepOnly(20); return { ms, st: H.RM.state(), s: H.RM.stats(), err: H.RM.err() }; }, p);
  console.log(k, JSON.stringify(p), JSON.stringify(r).slice(0, 420)); await lap(300); await shot(k + '_1');
  await ev(() => { const H = window.__H; H.RM.walkTo(-3.6, -1.6, 0.5, 0); H.T.stepOnly(20); }); await shot(k + '_2'); await ev(() => { const H = window.__H; H.RM.walkTo(H.RM.plan()[0].rooms[1].x0 + 1.6, -1.6, 0.35, 0); H.T.stepOnly(20); }); await shot(k + '_3');
  await ev(() => { const H = window.__H; H.f('play'); H.T.stepOnly(40); }); await shot(k + '_4');
  console.log('  ', await ev(() => { const H = window.__H; H.T.input.tap('use'); H.T.stepOnly(4); return JSON.stringify({ g: !!H.R()._game, c: H.T.api('render').renderer().info.render.calls }); }));
}
console.log(errs.slice(0, 6).join('\n')); await done();
