// אוניית משא שהשחקן עוצר בסירה בתוך פתח גשר המגדלים: ממשיכה, הגשר לא יורד עליה, והתנועה חוזרת.
// node tests/vehicles/ship_bridge.mjs · TC3D_DIST
import { start } from '../qa/world/lib.mjs';
let bad = 0; const ok = (n, c, i) => { if (!c) bad++; console.log(`${c ? '✓' : '✗'} ${n} — ${JSON.stringify(i)}`); };
for (const mode of ['לא זז', 'חוסם דקה']) {
  const g = await start({ view: [160, 90] });
  try {
    const r = await g.ev((mode) => {
      const T = window.__TC3D, V = T.api('vehicles'), P = T.api('player'), Tr = T.api('traffic'), B = T.api('city').bigbridges().tower, gateOf = (ph) => (ph.path ? ph.path.gateS || 0 : 0), st = () => B.info();
      // הצי של הנמל (systems/port/fleet.js): מחכים לשיירה אמיתית — אונייה גדולה נכנסת, ולפניה 60 מ' עד הפתח
      let F = null, w = 0; for (; w < 700 && !F; w += 0.5) { T.stepOnly(30); F = Tr.fleet().find((s) => { const p = s.phases[s.ph]; return s.role === 'crane' && p.kind === 'move' && p.berth && gateOf(p) > 0 && gateOf(p) - s.s - s.L / 2 < 90 && gateOf(p) - s.s - s.L / 2 > 0; }) || null; }
      if (!F) throw new Error('שום אונייה לא נכנסה לנמל תוך 700 שנ׳');
      const i = F.ph, ph = { gateS: gateOf(F.phases[i]) };
      P.exit(true); P.teleport(F.x + 60, F.z, 0); const b = V.spawn('motorboat', { x: F.x + 60, z: F.z, heading: 0 }, { driver: 'none' }); P.enter(b, true); T.stepOnly(2);
      const bow = () => ph.gateS - F.s - F.L / 2, front = (d) => { const s = Math.sin(F.h), c = Math.cos(F.h); V.teleport(b, { x: F.x + s * (F.L / 2 + d), z: F.z - c * (F.L / 2 + d), heading: F.h + 1.3 }); };
      let t = 0; while (F.ph === i && bow() > -12 && t < 240) { T.stepOnly(4); t += 4 / 60; } // נכנסת לבד, עד שהחרטום עבר את הציר
      const o = { entered: +bow().toFixed(0), wait: Math.round(t), a0: +st().angle.toFixed(2), low: 9, stop: 9, stopT: 0, log: [] }; front(7); let u = 0, cross = null, freed = null, nb = 0;
      for (; u < 420; u += 4 / 60) {
        T.stepOnly(4); if (mode !== 'לא זז' && u < 60 && u - nb > 1) { nb = u; front(6); }
        const inside = F.ph === i && bow() > -(F.L + 4) && bow() < 4, q = st(); if (inside) o.low = Math.min(o.low, q.angle); o.stop = Math.min(o.stop, F.vs); if (F.vs < 0.3) o.stopT += 4 / 60;
        if (Math.floor(u) % 20 === 0 && (!o.log.length || o.log[o.log.length - 1][0] !== Math.floor(u))) o.log.push([Math.floor(u), +bow().toFixed(0), +F.vs.toFixed(1), q.state, +q.angle.toFixed(2)]);
        if (!inside && cross == null) cross = u; if (cross != null && !q.closed) { freed = u; break; }
      }
      o.stop = +o.stop.toFixed(2); o.stopT = Math.round(o.stopT); o.low = +o.low.toFixed(2); o.cross = cross && Math.round(cross); o.freed = freed && Math.round(freed); const v = V.get(b); o.boat = [Math.round(v.x), Math.round(v.z), +v.y.toFixed(1)]; o.wet = T.api('world').isWater(v.x, v.z); return o;
    }, mode);
    ok(mode + ': האונייה נעצרה בתוך הפתח', r.entered < 0 && r.stop < 1.6, r);
    ok(mode + ': ממשיכה ועוברת', r.cross != null, { sec: r.cross });
    ok(mode + ': הגשר לא יורד עליה', r.low > 0.9 && r.low >= r.a0 - 0.1, { low: r.low, a0: r.a0 });
    ok(mode + ': הגשר נסגר והתנועה חוזרת', r.freed != null, { sec: r.freed });
    ok(mode + ': הסירה במים, אין שגיאות', r.wet && r.boat[2] < 1.2 && !g.errors.length, { boat: r.boat, e: g.errors.slice(0, 1) });
  } catch (e) { bad++; console.log('✗ נפל ' + e.message.slice(0, 300)); }
  await g.end();
}
process.exit(bad ? 1 : 0);
