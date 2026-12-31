#!/usr/bin/env node
// גיליון אחד של כל הלוגואים שבמשחק, הישנים והחדשים (r9-shops, לבעלים).   node tools/logo_sheet.mjs <out.jpg> [quality]
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { createServer } from 'vite'; import { chromium } from 'playwright';
import { rasterize } from '../quarry/brands/rects.js'; import { BRANDS } from '../quarry/brands/meta.js';
import { MORE } from '../src/systems/city/shops_more.js'; import { EXTRA } from '../src/systems/city/marks.js'; import { PLAN } from '../src/systems/city/shops_plan.js';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), OUT = process.argv[2] || '/tmp/logos.jpg';
const NO = new Set(['cinema', 'theatre', 'sportscenter']); // לא במשחק
const D = path.join(ROOT, 'quarry/brands/data'), hq = {};
for (const f of fs.readdirSync(D).filter((q) => q.startsWith('hq_') && !/_sign/.test(q))) { const id = f.slice(3, -3).replace(/_logo$/, ''), m = (await import(path.join(D, f))).default, p = m.logo || Object.values(m)[0]; try { const r = rasterize(p); hq[id] = { w: r.w, h: r.h, d: Buffer.from(r.data.buffer, r.data.byteOffset, r.data.byteLength).toString('base64') }; } catch (e) { console.log('לא פוענח', id, e.message); } }
const all = Object.values(BRANDS).filter((b) => !NO.has(b.id)), inPlan = (id) => !!PLAN[id];
const G = [
  ['חנויות מהמשחק הקודם שכבר היו ברחוב', [...all.filter((b) => b.group === 'city' && !MORE[b.id]), ...Object.values(EXTRA).filter((b) => b.src !== 'r9' && !BRANDS[b.id] && !NO.has(b.id))].map((b) => [b.id, b.name])],
  ['לוגואים מהמשחק הקודם שנכנסו לרחוב עכשיו', Object.values(MORE).filter((b) => b.full || BRANDS[b.id]).map((b) => [b.id, b.name])],
  ['חנויות חדשות', Object.values(MORE).filter((b) => !b.full && !BRANDS[b.id]).map((b) => [b.id, b.name])],
  ['שדה התעופה, המטענים והכפר', all.filter((b) => /airline|airport|cargo|local/.test(b.group) && hq[b.id]).map((b) => [b.id, b.name, 1])],
  ['מוסדות העיר', all.filter((b) => b.group === 'civic').map((b) => [b.id, b.name])],
]; void inPlan;
const used = new Set(G.flatMap((g) => g[1].filter((q) => q[2]).map((q) => q[0]))), sv = await createServer({ root: ROOT, logLevel: 'error', server: { port: 0 } }); await sv.listen();
const b = await chromium.launch(), N = 14, CW = 112, CH = 128, W = N * CW + 32, H = G.reduce((n, g) => n + 46 + Math.ceil(g[1].length / N) * CH, 74), p = await b.newPage({ viewport: { width: W, height: H } });
p.on('pageerror', (e) => console.log('ERR', e.message)); const base = sv.resolvedUrls.local[0];
await p.route('**/__sheet', (r) => r.fulfill({ contentType: 'text/html', body: '<body style="margin:0"><canvas id=c></canvas>' })); await p.goto(base + '__sheet');
const miss = await p.evaluate(async ([G, hq, N, CW, CH, W, H]) => {
  const B = await import('/src/systems/city/brands.js'); await B.loadFiles(['city_0.js', 'city_1.js', 'city_2.js', 'city_3.js', 'city_4.js', 'city_5.js', 'street.js']); const c = document.getElementById('c'); c.width = W; c.height = H; const g = c.getContext('2d'), miss = [];
  g.fillStyle = '#eef0f2'; g.fillRect(0, 0, W, H); g.fillStyle = '#17202a'; g.direction = 'rtl'; g.textAlign = 'right'; g.font = '700 30px Arial'; const total = G.reduce((n, q) => n + q[1].length, 0); g.fillText(`כל הלוגואים של טורבו סיטי · ${total}`, W - 18, 44); let y = 68;
  for (const [t, L] of G) { g.fillStyle = '#17202a'; g.textAlign = 'right'; g.font = '700 20px Arial'; g.fillText(`${t} (${L.length})`, W - 18, y + 26); y += 40;
    L.forEach(([id, name, q], i) => { const x = W - 16 - ((i % N) + 1) * CW, yy = y + Math.floor(i / N) * CH; g.fillStyle = '#fff'; g.beginPath(); g.roundRect(x + 3, yy + 2, CW - 6, CH - 6, 8); g.fill();
      let ok; if (q) { const r = hq[id], k = document.createElement('canvas'); k.width = r.w; k.height = r.h; k.getContext('2d').putImageData(new ImageData(Uint8ClampedArray.from(atob(r.d), (z) => z.charCodeAt(0)), r.w, r.h), 0, 0); const s = Math.min(96 / r.w, 86 / r.h); g.imageSmoothingQuality = 'high'; g.drawImage(k, x + (CW - r.w * s) / 2, yy + 8 + (86 - r.h * s) / 2, r.w * s, r.h * s); ok = true; } else ok = B.drawLogo(g, id, x + 8, yy + 8, CW - 16, 86);
      if (!ok) miss.push(id); g.fillStyle = '#26323e'; g.textAlign = 'center'; g.font = '600 12.5px Arial'; g.fillText(name, x + CW / 2, yy + CH - 13, CW - 10); });
    y += Math.ceil(L.length / N) * CH + 6; }
  return miss;
}, [G, Object.fromEntries(Object.entries(hq).filter(([k]) => used.has(k))), N, CW, CH, W, H]);
await p.locator('#c').screenshot({ path: OUT, type: 'jpeg', quality: +(process.argv[3] || 72) }); console.log(G.map((g) => `${g[0]}: ${g[1].length}`).join(' · '), '| חסרים:', miss.join() || 'אין', '|', fs.statSync(OUT).size);
await b.close(); await sv.close(); process.exit(0);
