#!/usr/bin/env node
// לפני ואחרי באותן נקודות (r8-light): אותו רגע בשתי בניות (או שני פרמטרים), פיקסל מול פיקסל, עם קריאות ומשולשים לפריים. ספירה ותמונה, לא זמן.
// node tests/perf/gpu/ab_spots.mjs <בנייה א> <בנייה ב> [--q low|medium|high] [--pa x=y] [--pb x=y] [--only square,mall] [--tod 12] [--turn 4] [--size 960x540] [--out dir]
// הרעש של הכלי: אותה בנייה פעמיים. הדפים נטענים יחד (הסימולציה זרועה), ובכל נקודה מצולמים --turn כיוונים.
import fs from 'node:fs'; import path from 'node:path';
import { chromium } from 'playwright'; import { serve } from '../../../tools/serve.mjs';
const [A, B, ...a] = process.argv.slice(2), arg = (k, d) => (a.includes(k) ? a[a.indexOf(k) + 1] : d);
export const SPOTS = { square: [1961, 1720.6, 6.224], market: [1335, 1832, 0.151], bridge: 'river_bridge_suspension', promenade: 'promenade', farm: [1880.2, 93, 3.07], palm: [285.9, 1557, 0], mall: [2260.1, 1142.8, 3.083], airport: 'airport_terminal', hills: 'hills_lookout', port: 'port_containers', gate: 'port_gate' };
const Q = arg('--q', 'low'), OUT = arg('--out', null), [w, h] = arg('--size', '640x360').split('x').map(Number), ids = arg('--only', Object.keys(SPOTS).join(',')).split(','), TURN = +arg('--turn', 4);
if (OUT) fs.mkdirSync(OUT, { recursive: true });
const br = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const open = async (dist, extra) => {
  const s = await serve(dist, 0), p = await br.newPage({ viewport: { width: w, height: h } }); p.setDefaultTimeout(300000); p.on('pageerror', (e) => console.log('שגיאה:', e.message));
  await p.goto(s.url + `?test&nosave&nomenu&rstill&seed=7&rq=${Q}&tod=${arg('--tod', '12')}${extra ? '&' + extra : ''}${process.env.TC3D_QS || ''}`);
  await p.waitForFunction(() => document.body.dataset.state === 'ready'); return { s, p };
};
const T0 = Date.now(), el = () => ((Date.now() - T0) / 1000).toFixed(0);
const P = await Promise.all([open(A, arg('--pa', '')), open(B, arg('--pb', ''))]);
console.log(`נטען אחרי ${el()} שנ'`);
const take = (p, id, at, TURN) => p.evaluate(async ({ at, TURN }) => {
  const T = window.__TC3D, R = T.api('render'), ren = R.renderer(), gl = ren.getContext(), out = [];
  if (typeof at === 'string') { const q = T.api('world').poi(at), n = T.api('city').nearestRoad(q.x, q.z, 400) || q; at = [n.x, n.z, n.heading || 0]; }
  T.input.clear();
  for (let k = 0; k < TURN; k++) {
    const yaw = at[2] + (k * 2 * Math.PI) / TURN, sx = Math.sin(yaw), sz = -Math.cos(yaw), y = T.api('world').heightAt(at[0], at[1]) || 0;
    if (!k) T.api('player').teleport(at[0], at[1], yaw);
    R.setCameraOverride({ x: at[0] - sx * 6, y: Math.max(y, 0) + 3, z: at[1] - sz * 6, lx: at[0] + sx * 20, ly: Math.max(y, 0) + 3, lz: at[1] + sz * 20, fov: 60 }); // מצלמה קבועה: זו של המשחק נעה לפי הקפיץ שלה
    for (let i = 0; i < (k ? 5 : 40); i++) { T.stepOnly(3); await new Promise((r) => setTimeout(r, 4)); }
    let calls = 0, tris = 0; for (let i = 0; i < 4; i++) { T.render(); const s = R.stats(); calls += s.calls / 4; tris += s.triangles / 4; } // 4 — מחזור העדכון של שכבות הצל
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); const W = gl.drawingBufferWidth, H = gl.drawingBufferHeight, d = new Uint8Array(W * H * 4); gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, d);
    const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'), I = g.createImageData(W, H); for (let y = 0; y < H; y++) I.data.set(d.subarray((H - 1 - y) * W * 4, (H - y) * W * 4), y * W * 4); g.putImageData(I, 0, 0);
    out.push({ calls, tris, url: c.toDataURL('image/png') });
  }
  return out;
}, { at, TURN });
const cmp = (x, y) => P[0].p.evaluate(async ([x, y]) => {
  const px = async (u) => { const i = new Image(); i.src = u; await i.decode(); const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const g = c.getContext('2d'); g.drawImage(i, 0, 0); return g.getImageData(0, 0, i.width, i.height).data; };
  const p = await px(x), q = await px(y); let n = 0, m = 0; for (let i = 0; i < p.length; i += 4) { const e = Math.max(Math.abs(p[i] - q[i]), Math.abs(p[i + 1] - q[i + 1]), Math.abs(p[i + 2] - q[i + 2])); if (e > 16) n++; if (e > m) m = e; } return [(400 * n) / p.length, m];
}, [x, y]);
let S = [0, 0, 0, 0], N = 0;
for (const id of ids) {
  const [x, y] = await Promise.all(P.map((e) => take(e.p, id, SPOTS[id], TURN)));
  const avg = (l, k) => l.reduce((s, v) => s + v[k], 0) / l.length, v = [avg(x, 'calls'), avg(y, 'calls'), avg(x, 'tris'), avg(y, 'tris')], d = []; for (let k = 0; k < TURN; k++) { d.push(await cmp(x[k].url, y[k].url)); if (OUT) for (const [t, e] of [['a', x], ['b', y]]) fs.writeFileSync(path.join(OUT, `${id}_${k}_${t}.png`), Buffer.from(e[k].url.split(',')[1], 'base64')); }
  S = S.map((s, i) => s + v[i]); N++;
  console.log(`${id.padEnd(10)} קריאות ${v[0].toFixed(0)} → ${v[1].toFixed(0)} · משולשים ${(v[2] / 1e3).toFixed(0)}k → ${(v[3] / 1e3).toFixed(0)}k · פיקסלים שונים (>16) ${d.map((e) => e[0].toFixed(3) + '%').join(' ')} · מרבי ${Math.max(...d.map((e) => e[1]))} [${el()}]`);
}
console.log(`ממוצע ${Q}: קריאות ${(S[0] / N).toFixed(1)} → ${(S[1] / N).toFixed(1)} · משולשים ${(S[2] / N / 1e3).toFixed(0)}k → ${(S[3] / N / 1e3).toFixed(0)}k`);
await br.close(); for (const e of P) await e.s.close();
