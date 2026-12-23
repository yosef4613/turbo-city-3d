// עמודי רמזור, שלטי חוצות ומעקה הכביש המהיר מוצקים לרכב של השחקן (קודם נסעו דרכם). node tests/vehicles/poles.mjs [--no-build] · TC3D_DIST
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
  // מעקה הכביש המהיר: פונים אליו ב-35° ונשארים בצד של הכביש; ויוסף ברגל עובר מעליו
  const gd = await g.ev(() => {
    const T = window.__TC3D, C = T.api('city'), W = T.api('world'), V = T.api('vehicles'), P = T.api('player');
    for (const e of W.data().roads.edges) {
      if (e.cls !== 'highway' || e.bridge || e.pts.length < 9) continue;
      const m = e.pts.length >> 1, [x, z] = e.pts[m], [x2, z2] = e.pts[m + 1];
      const b = C.collidersNear(x, z, 30, 'rail').find((q) => String(q.id).startsWith('guard:'));
      if (!b) continue;
      const [ax, az, bx, bz] = b.seg, L = Math.hypot(bx - ax, bz - az), tx = (bx - ax) / L, tz = (bz - az) / L;
      const nx = -tz, nz = tx, side = Math.sign((x - ax) * nx + (z - az) * nz); // הצד של הכביש
      T.api('traffic').clearArea(x, z, 120);
      const h = Math.atan2(x2 - x, -(z2 - z)), out = Math.sin(h) * nx * side - Math.cos(h) * nz * side; // סיבוב אל המעקה
      const cands = [h + 0.6, h - 0.6].map((q) => ({ q, d: Math.sin(q) * nx * side - Math.cos(q) * nz * side })).sort((p, q) => p.d - q.d);
      const vid = P.vehicle(); V.teleport(vid, { x, z, heading: cands[0].q }); T.step(20);
      return { vid, ax, az, nx, nz, side, foot: C.collidersNear(x, z, 30).some((q) => String(q.id).startsWith('guard:')), out };
    }
    return null;
  });
  let minSide = 99; await g.page.keyboard.down('KeyW');
  for (let i = 0; i < 24 && gd; i++) { await g.step(8); minSide = Math.min(minSide, await g.ev((d) => { const v = window.__TC3D.api('vehicles').get(d.vid); let best = 1e9; for (const b of window.__TC3D.api('city').collidersNear(v.x, v.z, 14, 'rail')) if (String(b.id).startsWith('guard:')) { const [ax, az, bx, bz] = b.seg, L = Math.hypot(bx - ax, bz - az), t = ((v.x - ax) * (bx - ax) + (v.z - az) * (bz - az)) / L / L; if (t < 0 || t > 1) continue; const s = ((v.x - ax) * -(bz - az) + (v.z - az) * (bx - ax)) / L; const sg = Number(String(b.id).split(':')[2]); best = Math.min(best, -s * sg); } return best; }, gd)); }
  await g.page.keyboard.up('KeyW'); await g.shot('guard');
  ok('מעקה הכביש המהיר: הרכב נשאר בצד הכביש', gd && minSide > 0.5 && minSide < 12, { min: +minSide.toFixed(2) });
  ok('המעקה הנמוך לא חוסם הולך רגל', gd && !gd.foot, gd && gd.foot);
  ok('נמצאו שני הסוגים', poles.signal && poles.billboard, Object.keys(poles));
  ok('אין שגיאות בקונסול', !g.errors.length, g.errors.slice(0, 2));
} catch (e) { bad++; console.log('✗ נפל', e.stack); }
await g.end();
console.log(`${n - bad}/${n} עברו`);
process.exit(bad ? 1 : 0);
