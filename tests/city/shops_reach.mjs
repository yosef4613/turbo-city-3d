#!/usr/bin/env node
// בכל חנות: עומדים חופשי במקום הכניסה, ומשם מגיעים ברגל לכל פעולה (מילוי של רשת הרצפה, עם אותן התנגשויות של ההולך).
//   TC3D_DIST=<בנייה> node tests/city/shops_reach.mjs [מותג…]
import { open } from './places23_lib.mjs';
const only = process.argv.slice(2), { ok, ev, done } = await open(); await ev(() => window.__H.T.api('traffic').setDensity(0));
const L = await ev(() => [...new Set(window.__H.T.api('city').inside().open().map((d) => d.brand))]);
for (const b of L.filter((q) => !only.length || only.includes(q))) {
  const r = await ev(async (b) => {
    const T = window.__TC3D, I = T.api('city').inside(); if (!(await I.enter(b))) return { err: 'לא נכנסים' }; T.stepOnly(6); const d = I.dims(), q = 0.15, sx = d.doorX, sz = 1.75, key = (i, j) => i * 1000 + j, seen = new Set([key(0, 0)]), Q = [[0, 0]], tight = [];
    for (const [x, z] of [[0, 0], [0.12, 0], [-0.12, 0], [0, -0.12], [0, 0.12]]) if (I.blocked(sx + x, sz + z)) tight.push([x, z]);
    while (Q.length) { const [i, j] = Q.pop(); for (const [a, c] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const n = i + a, m = j + c, k = key(n, m), x = sx + n * q, z = sz + m * q; if (seen.has(k) || Math.abs(x) > d.W / 2 || z < 0.2 || z > d.D || I.blocked(x, z)) continue; seen.add(k); Q.push([n, m]); } }
    const P = [...seen].map((k) => { const j = ((k % 1000) + 1500) % 1000 - 500, i = (k - j) / 1000; return [sx + i * q, sz + j * q]; }), acts = I.actions(), far = acts.filter((a) => !P.some(([x, z]) => Math.hypot(x - a.x, z - a.z) < (a.r || 1.2) * 0.95)).map((a) => a.id), out = P.some(([x, z]) => z < 0.45 && Math.abs(x - sx) < 0.5);
    I.exit(); T.step(4); return { tight, far, out, n: acts.length, cells: seen.size };
  }, b); ok(b, !r.err && !r.tight.length && !r.far.length && r.out, r);
}
await done();
