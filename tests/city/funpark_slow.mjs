#!/usr/bin/env node
// מחוץ לשער הפארק מחושב רק 4 פעמים בשנייה, ומה שמצויר מוחלק (movers.blend, crowd.js). כאן: מה שבכרטיס, פריים אחרי פריים —
// בלי קפיצות, רכבת ההרים על המסילה, התאים על החישוק, והכניסה ברגל אל הפארק בלי קפיצה ועם מעבר לקצב מלא.
//   TC3D_DIST=<בנייה> node tests/city/funpark_slow.mjs
import { launch, open } from '../ui/lib/menus_kit.mjs';
let bad = 0; const ok = (n, c, i = '') => { if (!c) bad++; console.log(`${c ? '✓' : '✗'} ${n}${i !== '' ? ' — ' + i : ''}`); };
const L = await launch(), G = await open(L, { size: { width: 320, height: 200 } });
const r = await G.ev(async () => {
  for (const k of ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced', 'drawRangeElements']) WebGL2RenderingContext.prototype[k] = () => {}; // מודדים את המאגרים, לא את הפיקסלים
  const T = window.__TC3D, P = T.api('player'), C = T.api('city').funpark(), M = C.movers, live = M.tex.image.data, W = T.api('city').landmarks ? null : null; void W;
  if (P.vehicle()) P.exit(true); P.teleport(905, 1486, -1.57); for (let i = 0; i < 300; i++) { T.step(2); if (i % 20 === 0) await new Promise((q) => setTimeout(q, 0)); }
  const at = (k) => [live[k * 16 + 12], live[k * 16 + 13], live[k * 16 + 14]], N = M.count(), nm = (k) => { for (const [n, [f, c]] of M.names) if (k >= f && k < f + c) return n; return '?'; };
  const co = C.ride('coaster'), TR = co.track, cars = M.names.get([...M.names.keys()].find((n) => /coast|car/.test(n) && !/capsule|carousel/.test(n))), caps = M.names.get('capsule'), O = { slow: 0, jump: {}, off: 0, run: 0, rim: 0, ppl: 0, stop: 0 };
  const near = (p) => { let b = 1e9; for (let i = 0; i < TR.N; i++) { if (Math.abs(TR.x[i] - p[0]) + Math.abs(TR.z[i] - p[2]) > 6) continue; const j = (i + 1) % TR.N, ax = TR.x[i], ay = TR.y[i], az = TR.z[i], dx = TR.x[j] - ax, dy = TR.y[j] - ay, dz = TR.z[j] - az, u = Math.max(0, Math.min(1, ((p[0] - ax) * dx + (p[1] - ay) * dy + (p[2] - az) * dz) / (dx * dx + dy * dy + dz * dz || 1))); b = Math.min(b, Math.hypot(p[0] - ax - dx * u, p[1] - ay - dy * u, p[2] - az - dz * u)); } return b; };
  let last = null, lastV = null; const watch = (frames, key, step) => { for (let i = 0; i < frames; i++) { step(i); const now = []; for (let k = 0; k < N; k++) now.push(at(k)); if (last) now.forEach((p, k) => { const q = last[k]; if (p[1] === -50 || q[1] === -50 || /^(fw|splash|spray|foam)/.test(nm(k))) return; const d = Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]), n = nm(k); if (d > (O.jump[key + ':' + n] || 0)) O.jump[key + ':' + n] = +d.toFixed(2); }); if (key === 'out' && i % 4 === 0) { const p = at(cars[0]), v = last ? Math.hypot(...p.map((x, z) => x - last[cars[0]][z])) : 0; if (v > 0.05) { O.run++; O.off = Math.max(O.off, near(p)); } const w = C.wheelShown && C.wheelShown(); if (w != null) for (let c = 0; c < 24; c += 5) { const a = (c / 24) * Math.PI * 2 - w; O.rim = Math.max(O.rim, Math.abs(at(caps[0] + c)[1] - (C.wheelY() + Math.sin(a) * 32))); } } last = now; } }; void lastV;
  O.slow = C.state().slow ? 1 : 0; watch(4200, 'out', () => T.step(1)); O.ppl = C.crowd.stats().far + C.crowd.stats().near;
  // מסתובבים עם הגב לפארק ובחזרה: המתקנים לא קופאים
  const cars1 = () => at(cars[0]); void cars1; const moved = (n, step) => { let z = 0, run = 0; for (let i = 0; i < n; i++) { const a = at(caps[0]); step(); T.step(1); const b = at(caps[0]); const d = Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]); run = d < 1e-5 ? run + 1 : 0; z = Math.max(z, run); } return z; };
  P.view(Math.PI / 2, 0); T.step(90); P.view(-Math.PI / 2, 0); T.step(1); O.still = moved(60, () => {});
  // יוצאים מהשער ברגל
  P.teleport(884, 1494, Math.PI / 2); P.view(Math.PI / 2, 0); T.step(60); T.input.hold('up'); let k = 0; while (!C.state().slow && k++ < 400) T.step(1); T.input.clear(); P.view(-Math.PI / 2, 0); O.out = C.state().slow; O.stillOut = moved(90, () => {}); last = null; watch(90, 'exit', () => T.step(1));
  P.teleport(893, 1494, -Math.PI / 2); P.view && P.view(-Math.PI / 2, 0); T.input.hold('up'); last = null; let fine = 0; watch(420, 'in', () => { T.step(1); if (!C.state().slow) fine++; }); T.input.clear(); O.fine = fine; O.x = P.position().x;
  return O;
});
const big = (k) => Object.entries(r.jump).filter(([n]) => n.startsWith(k + ':')).sort((a, b) => b[1] - a[1]);
ok('מחוץ לשער: קצב נמוך, והאנשים מצוירים', r.slow && r.ppl > 60, `${r.ppl} אנשים`);
ok('בלי קפיצות: שום חלק לא זז יותר מ-0.9 מ\' בפריים (רכבת ההרים ב-90 קמ"ש: 0.42)', big('out').every(([, d]) => d < 0.9), big('out').slice(0, 5).map((q) => q.join(' ')).join(' · '));
ok('רכבת ההרים נשארת על המסילה', r.run > 100 && r.off < 0.25, `${r.run} דגימות · הסטייה הגדולה ${r.off.toFixed(3)} מ'`);
ok('התאים על החישוק המסתובב', r.rim < 0.12, `${r.rim.toFixed(3)} מ'`);
ok('פונים אל הפארק, או יוצאים ממנו: הגלגל והמתקנים לא קופאים', r.out && r.still <= 3 && r.stillOut <= 3 && big('exit').every(([, d]) => d < 0.9), `הכי הרבה פריימים בלי תזוזה: ${r.still}, ביציאה ${r.stillOut}`);
ok('נכנסים ברגל: עוברים לקצב מלא, בלי קפיצה', r.x < 886 && r.fine > 100 && big('in').every(([, d]) => d < 0.9), `x ${r.x.toFixed(1)} · ${r.fine} פריימים · ${big('in').slice(0, 5).map((q) => q.join(' ')).join(' · ')}`);
console.log(bad ? `נכשלו ${bad}` : 'הכול עבר'); process.exit(bad ? 1 : 0);
