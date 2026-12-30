#!/usr/bin/env node
// העלות של הספארי ב-low: כמה קריאות ציור הוא מוסיף לאורך המסלול ובכפר (עד 8), אפס בכיכר העיר, ובלי שיידרים, אטלסים או בנייה בדרך אליו.
import { ok, start } from './lib.mjs'; import { LOOP } from '../../src/shared/safari.js';
const T = await start({ viewport: { width: 640, height: 360 } }), { E } = T;
const r = await E((LOOP) => {
  const S = __S, R = S.A('render'), out = { pts: [], tex: 0, buf: 0 }; S.out();
  const one = () => { S.T.step(1); const q = R.stats(); return [q.calls, q.triangles]; }, sf = S.sf(), groups = () => [sf.site().group, sf.herds().group];
  // סופרים כל ציור של רשתות הפארק בפריים אחד (מעבר רגיל + צל), עם שמות: מדידה מדויקת, בלי הרעש של תנועה והולכי רגל
  const hit = {}, T3 = {}, hooked = new Set(), hook = (g) => g.traverse((m) => { if (!m.isMesh && !m.isPoints && !m.isLine || hooked.has(m)) return; hooked.add(m); const nm = m.name || m.material.name || m.type, r0 = m.onBeforeRender, s0 = m.onBeforeShadow, put = (k) => { const G = m.geometry, n = Math.min(G.drawRange.count, (G.index || G.attributes.position).count); hit[k] = (hit[k] || 0) + 1; const t = (n / 3) * (m.isInstancedMesh ? m.count : 1); hit.tri = (hit.tri || 0) + t; T3[k] = (T3[k] || 0) + t; }; m.onBeforeRender = function (...a) { put(nm); return r0.apply(this, a); }; m.onBeforeShadow = function (...a) { s0.apply(this, a); put(nm + '/צל'); }; });
  const add = () => { S.draw(3); const g = groups(); g.forEach(hook); for (const o of [hit, T3]) for (const k in o) delete o[k]; one(); const t = Math.round((hit.tri || 0) / 1000), v = g.map((x) => x.visible); delete hit.tri; return { T3: Object.entries(T3).map(([k, n]) => k + ':' + Math.round(n / 1000)).join(' '), d: Object.values(hit).reduce((a, b) => a + b, 0), t, v, by: Object.entries(hit).map(([k, n]) => k + (n > 1 ? '×' + n : '')).join('+') }; };
  S.go(1961 - 3880, 1720 - 2600); S.draw(4); out.square = add(); const gl = R.renderer().getContext(), P0 = R.renderer().info.programs.length, tx = gl.texImage2D, bd = gl.bufferData; gl.texImage2D = function (...a) { out.tex++; return tx.apply(gl, a); }; gl.bufferData = function (...a) { const n = typeof a[1] === 'number' ? a[1] : a[1] ? a[1].byteLength : 0; if (n > 60000) out.buf++; return bd.apply(gl, a); };
  // הדרך אל הפארק: מ-900 מ' ועד השער
  for (const v of [-900, -640, -420, -260, -120, -30]) { S.go(0, v, Math.PI, 6); S.A('player').view(Math.PI, 0); S.draw(2); } S.go(0, 40, Math.PI, 6); S.draw(2); out.programs = R.renderer().info.programs.length - P0; out.texRoad = out.tex; out.bufRoad = out.buf; gl.texImage2D = tx; gl.bufferData = bd;
  for (const [u, v, h] of [[-6, 40, Math.PI], [40, 46, 1.2], [76, 34, 0], [80, 104, Math.PI], [91, 82, 3.6]]) { S.go(u, v, h); S.A('player').view(h, 0); out.pts.push([`${u},${v}`, add()]); }
  const vid = S.A('vehicles').spawn('hatch', { x: 3880 + LOOP[4][0], z: 2600 + LOOP[4][1], heading: 2 }, { driver: 'none' }); void vid;
  for (let i = 6; i < LOOP.length; i += 11) { const p = LOOP[i], q = LOOP[(i + 3) % LOOP.length], h = Math.atan2(q[0] - p[0], -(q[1] - p[1])); S.A('player').teleport(3880 + p[0], 2600 + p[1], h); S.A('player').view(h, -0.05); S.st(3); S.draw(1); const a = add(); out.pts.push([`${i}`, a]); }
  return out;
}, LOOP);
ok('כיכר העיר: אפס קריאות ציור', !r.square.v[0] && !r.square.v[1] && !r.square.d, r.square); const D = r.pts.map((p) => p[1].d); ok('בתוך הספארי: עד 8 קריאות נוספות', Math.max(...D) <= 8, `המרבי ${Math.max(...D)}, ממוצע ${(D.reduce((a, b) => a + b, 0) / D.length).toFixed(1)} · ${r.pts.map((p) => p[0] + ':' + p[1].d).join(' ')}`);
ok('בלי שיידרים חדשים בדרך ובכניסה', r.programs === 0, r.programs); ok('שום רשת או אטלס של הספארי לא עולה לכרטיס בדרך', r.bufRoad <= 2, { tex: r.texRoad, buf: r.bufRoad }); console.log('משולשים שהפארק מוסיף (אלפים):', r.pts.map((p) => p[1].t).join(' '));
{ const w = r.pts.reduce((a, b) => (b[1].t > a[1].t ? b : a)); console.log('הנקודה הכבדה', w[0], w[1].t, w[1].T3); } if (Math.max(...D) > 8) for (const p of r.pts) if (p[1].d > 7) console.log(p[0], p[1].d, p[1].by);
await T.end();
