// עמודי רמזור ושלטי חוצות מוצקים לרכב של השחקן (קודם נסעו דרכם). node tests/vehicles/poles.mjs [--no-build] · TC3D_DIST
import { spawnSync } from 'node:child_process';
import { start, ROOT } from '../qa/world/lib.mjs';
if (!process.argv.includes('--no-build')) spawnSync('npx', ['vite', 'build', '--logLevel', 'warn'], { cwd: ROOT, stdio: 'inherit' });
let n = 0, bad = 0;
const ok = (name, c, info) => { n++; if (!c) bad++; console.log(`${c ? '✓' : '✗'} ${name} — ${JSON.stringify(info)}`); };
const g = await start({ query: 'traffic=0', view: [320, 180] });
try {
  const poles = await g.ev(() => {
    const T = window.__TC3D, C = T.api('city'), W = T.api('world'), out = {};
    for (const nd of W.data().roads.nodes) { if (!nd.signal) continue; const l = C.solidsNear(nd.x, nd.z, 40, []).filter((p) => p.id.startsWith('signal')); if (l.length) { out.signal = l[0]; break; } }
    for (const p of W.data().roads.nodes) { const l = C.solidsNear(p.x, p.z, 80, []).filter((q) => q.id.startsWith('billboard')); if (l.length) { out.billboard = l[0]; break; } }
    return out;
  });
  for (const [kind, p] of Object.entries(poles)) {
    const r = await g.ev((p) => {
      const T = window.__TC3D, V = T.api('vehicles'), P = T.api('player'), W = T.api('world');
      T.api('traffic').setDensity(0); T.api('traffic').clearArea(p.x, p.z, 60);
      let best = null; // הכיוון הכי שטוח ופנוי ב-9 מ' לפני העמוד
      for (let k = 0; k < 16; k++) { const h = (k * Math.PI) / 8; let c = 0; for (let d = 2; d <= 9; d++) { const x = p.x - Math.sin(h) * d, z = p.z + Math.cos(h) * d; c += Math.abs(W.heightAt(x, z) - p.y) + (T.api('city').collidersNear(x, z, 1.5).length ? 9 : 0); } if (!best || c < best.c) best = { h, c }; }
      const h = best.h, at = { x: p.x - Math.sin(h) * 9, z: p.z + Math.cos(h) * 9 };
      const vid = P.vehicle(); V.teleport(vid, { ...at, heading: h }); T.step(30);
      const side = () => { const v = V.get(vid); return (v.x - p.x) * Math.sin(h) - (v.z - p.z) * Math.cos(h); };
      return { vid, h, d: side(), c: best.c };
    }, p);
    await g.hold('KeyW', 150);
    const e = await g.ev(({ p, r }) => { const v = window.__TC3D.api('vehicles').get(r.vid); return { d: (v.x - p.x) * Math.sin(r.h) - (v.z - p.z) * Math.cos(r.h), lat: Math.abs((v.x - p.x) * Math.cos(r.h) + (v.z - p.z) * Math.sin(r.h)), y: v.y - p.y }; }, { p, r });
    await g.shot('pole_' + kind);
    ok(`${kind}: הרכב לא עובר דרך העמוד`, r.d < -5 && (e.d < 0 || e.lat > 0.9), { id: p.id, before: +r.d.toFixed(1), after: +e.d.toFixed(1), lat: +e.lat.toFixed(1), cost: +r.c.toFixed(1) });
  }
  ok('נמצאו שני הסוגים', poles.signal && poles.billboard, Object.keys(poles));
  ok('אין שגיאות בקונסול', !g.errors.length, g.errors.slice(0, 2));
} catch (e) { bad++; console.log('✗ נפל', e.stack); }
await g.end();
console.log(`${n - bad}/${n} עברו`);
process.exit(bad ? 1 : 0);
