#!/usr/bin/env node
// (r7-trains) צלילי הרכבות מול צלילים קיימים: כל צליל מנוגן ב-OfflineAudioContext — לא שותק, לא חותך (שיא < 1), ונגמר. node tests/audio/rail_sfx.mjs
import fs from 'node:fs'; import http from 'node:http'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { chromium } from 'playwright';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..'); const srv = http.createServer((q, r) => { const f = path.join(ROOT, q.url.split('?')[0]); if (q.url === '/') { r.writeHead(200, { 'content-type': 'text/html' }); return r.end('<!doctype html>'); } if (!f.startsWith(ROOT) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': 'text/javascript' }); fs.createReadStream(f).pipe(r); }); await new Promise((r) => srv.listen(0, r));
const b = await chromium.launch(), p = await b.newPage(); await p.goto(`http://localhost:${srv.address().port}/`); let bad = 0;
const R = await p.evaluate(async () => {
  const { ONE, LOOP } = await import('/src/systems/audio/lib/sfxlib.js'), out = {}; const run = async (n, sec, f) => { const c = new OfflineAudioContext(1, 24000 * sec, 24000); const end = f(c); const d = (await c.startRendering()).getChannelData(0); let pk = 0, s = 0; for (const v of d) { pk = Math.max(pk, Math.abs(v)); s += v * v; } let tail = 0; for (let i = d.length - 2400; i < d.length; i++) tail = Math.max(tail, Math.abs(d[i])); out[n] = { peak: +pk.toFixed(3), rms: +Math.sqrt(s / d.length).toFixed(4), tail: +tail.toFixed(4), end }; };
  for (const n of ['trainBrake', 'trainOpen', 'trainClose', 'steamWhistle', 'dieselHorn', 'trainHorn', 'busDoor']) await run(n, 8, (c) => ONE[n](c, c.destination, 0.05, {}));
  for (const n of ['steam', 'diesel', 'train']) await run(n + ' (לולאה)', 6, (c) => { const L = LOOP[n](c, c.destination, {}); L.set({ v: 1, ms: 10, on: 1 }, 0.01); L.stop(5); return 5; }); return out;
});
for (const [n, q] of Object.entries(R)) { const ok = q.peak > 0.01 && q.peak < 1 && q.tail < 0.01; if (!ok) bad++; console.log(`${ok ? '✓' : '✗'} ${n} — ${JSON.stringify(q)}`); }
await b.close(); srv.close(); process.exit(bad ? 1 : 0);
