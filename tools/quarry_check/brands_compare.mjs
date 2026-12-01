// brands_compare.mjs — משווה את המודולים של quarry לקוד המקורי של המעצב, פיקסל-פיקסל:
//   עטיפות: makeAtlas של liveries.html (סבב 3; זברנו ב׳ — סבב 2) מול liveries.makeAtlas, ב-1024;
//   קבוצות: TC_SPORTS.draw(large) של sports.html מול teams.draw, ב-512;  מותגים באיכות מלאה: TC_REFINED_DRAWING.draw מול brands.draw, ב-512.
// usage: node tools/quarry_check/brands_compare.mjs [תיקיית צילומים]   — מדפיס לכל פריט את ההפרש הממוצע (0–255) ואת אחוז הפיקסלים השונים (>24).
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
const SET7 = '/home/user/turbo-city/work/deliver/2026-11-17/set7_watch/';
const OUT = path.resolve(process.argv[2] || 'shots');
fs.mkdirSync(OUT, { recursive: true });
const server = http.createServer((req, res) => {
  const u = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  const p = u.startsWith('/__set7/') ? path.join(SET7, u.slice(8)) : path.join(ROOT, u);
  if (!fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'content-type': p.endsWith('.js') ? 'text/javascript; charset=utf-8' : 'text/html; charset=utf-8' }); fs.createReadStream(p).pipe(res);
});
const PORT = 20000 + Math.floor(Math.random() * 20000);
await new Promise(r => server.listen(PORT, '127.0.0.1', r));
const base = `http://127.0.0.1:${PORT}`;
const browser = await chromium.launch();

// מצייר בדף ומחזיר פיקסלים (RGBA) מוקטנים ל-S×S' כ-base64
const GRAB = `(c, S, T) => { const o = document.createElement('canvas'); o.width = S; o.height = T; const g = o.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(c, 0, 0, S, T);
  const d = g.getImageData(0, 0, S, T).data; let s = ''; for (let i = 0; i < d.length; i += 8192) s += String.fromCharCode.apply(null, d.slice(i, i + 8192)); return btoa(s); }`;

async function orig(file, fnSrc, items) {
  const page = await browser.newPage();
  await page.goto(`${base}/__set7/${file}`, { timeout: 120000 });
  const out = {};
  for (const it of items) out[it.key] = await page.evaluate(`(${GRAB})((() => { ${fnSrc} })(), ${it.S}, ${it.T})`.replace(/__ID__/g, it.id).replace(/__V__/g, it.v ?? 0));
  await page.close(); return out;
}
async function mine(fnSrc, items, pre) {
  const page = await browser.newPage();
  await page.goto(`${base}/tools/quarry_check/brands.html?set=none`);
  await page.waitForFunction(() => window.__done === true);
  const out = {};
  await page.evaluate(`(async () => { window.L = await import('/quarry/liveries/index.js'); window.T = await import('/quarry/teams/index.js'); window.B = await import('/quarry/brands/index.js'); ${pre || ''} })()`);
  for (const it of items) out[it.key] = await page.evaluate(`(async () => (${GRAB})(await (async () => { ${fnSrc} })(), ${it.S}, ${it.T}))()`.replace(/__ID__/g, it.id).replace(/__V__/g, it.v ?? 0));
  await page.close(); return out;
}
function diff(a, b) {
  const x = Buffer.from(a, 'base64'), y = Buffer.from(b, 'base64'); let s = 0, n = 0, bad = 0;
  for (let i = 0; i < x.length; i += 4) { const d = (Math.abs(x[i] - y[i]) + Math.abs(x[i + 1] - y[i + 1]) + Math.abs(x[i + 2] - y[i + 2]) + Math.abs(x[i + 3] - y[i + 3])) / 4; s += d; n++; if (d > 24) bad++; }
  return { mean: +(s / n).toFixed(2), pct: +((100 * bad) / n).toFixed(2) };
}
const rows = [];
// --- עטיפות ---
const AIR = ['aurelia', 'sunbeak', 'zebrano', 'coral', 'tidewind', 'mirage', 'confetti', 'skyline', 'crateway', 'boxline', 'swiftpak', 'pelicarga'];
const items = []; for (const id of AIR) for (const v of [0, 1]) if (!(id === 'zebrano' && v === 1)) items.push({ key: id + ':' + v, id, v, S: 256, T: 320 });
const o7 = await orig('next_0730/liveries.html', `return TC_LIVERY_PAINT.makeAtlas('__ID__', __V__, { resolution: 1024 });`, items);
const o6 = await orig('next_0630/liveries.html', `return TC_LIVERY_PAINT.makeAtlas('__ID__', __V__, { resolution: 1024 });`, [{ key: 'zebrano:1', id: 'zebrano', v: 1, S: 256, T: 320 }]);
const all = items.concat([{ key: 'zebrano:1', id: 'zebrano', v: 1, S: 256, T: 320 }]);
const m = await mine(`return L.makeAtlas('__ID__:__V__', { resolution: 1024 });`, all, `await L.load();`);
for (const it of all) { const a = it.key === 'zebrano:1' ? o6[it.key] : o7[it.key]; rows.push(['livery ' + it.key, diff(a, m[it.key])]); if (process.env.DUMP) { fs.writeFileSync(path.join(OUT, 'cmp_' + it.key.replace(':', '_') + '_orig.rgba'), Buffer.from(a, 'base64')); fs.writeFileSync(path.join(OUT, 'cmp_' + it.key.replace(':', '_') + '_mine.rgba'), Buffer.from(m[it.key], 'base64')); } }
if (process.env.ONLY_LIV) { for (const [k, d] of rows) console.log(k, d); process.exit(0); }
// --- הפרטיים ---
const P6 = ['ga-pearl', 'ga-midnight', 'ga-orange', 'ga-lagoon', 'ga-silver', 'ga-sunset'].map(id => ({ key: id, id, S: 256, T: 320 }));
const op = await orig('next_0730/liveries.html', `return TC_PRIVATE_AIRCRAFT.makeAtlas('__ID__', undefined, { resolution: 1024 });`, P6);
const mp = await mine(`return L.makeAtlas('__ID__', { resolution: 1024 });`, P6);
for (const it of P6) rows.push(['private ' + it.key, diff(op[it.key], mp[it.key])]);
// --- קבוצות ---
const TEAMS = ['TRB', 'NML', 'HOF', 'MSL', 'SDE', 'GVA', 'MRK', 'HVA', 'TRB-BK', 'MGD', 'RKB', 'MRN', 'GSR', 'KFR', 'MNH', 'SNT'].map(id => ({ key: id, id, S: 256, T: 256 }));
const ot = await orig('next_0430/sports.html', `const c = document.createElement('canvas'); c.width = c.height = 512; TC_SPORTS.draw(c.getContext('2d'), '__ID__', 'large', 0, 0, 512, 512); return c;`, TEAMS);
const mt = await mine(`const c = document.createElement('canvas'); c.width = c.height = 512; T.draw(c.getContext('2d'), '__ID__', 'large', 0, 0, 512, 512); return c;`, TEAMS, `await T.load();`);
for (const it of TEAMS) rows.push(['team ' + it.key, diff(ot[it.key], mt[it.key])]);
// --- מותגים באיכות מלאה (לוגו ושלט) ---
const HQ = [['bakery', 'apt-bakery'], ['gifts', 'apt-gifts'], ['zebrano', 'zebrano'], ['aurelia', 'aurelia'], ['hotel', 'apt-hotel']];
for (const [sid, bid] of HQ) {
  const dir = fs.existsSync(SET7 + 'next_0030/refined/brands/' + sid + '.js') ? 'refined' : 'refined3';
  const its = ['logo', 'sign'].map(p => ({ key: p, id: p, S: 256, T: 128 }));
  const page = await browser.newPage(); await page.goto(`${base}/tools/quarry_check/brands.html?set=none`);
  await page.addScriptTag({ url: `/__set7/next_0030/${dir}/brands/${sid}.js` });
  const ob = {}; for (const it of its) ob[it.key] = await page.evaluate(`(${GRAB})((() => { const c = document.createElement('canvas'); c.width = 512; c.height = 256; TC_REFINED_BRANDS['${sid}'].draw(c.getContext('2d'), '${it.id}', 0, 0, 512, 256); return c; })(), 256, 128)`);
  await page.close();
  const mb = await mine(`const c = document.createElement('canvas'); c.width = 512; c.height = 256; B.draw(c.getContext('2d'), '${bid}', '__ID__', 0, 0, 512, 256); return c;`, its, `await B.load(['${bid}']);`);
  for (const it of its) rows.push(['brand ' + bid + '/' + it.key, diff(ob[it.key], mb[it.key])]);
}
let worst = 0;
for (const [k, d] of rows) { console.log(k.padEnd(28), 'הפרש ממוצע', String(d.mean).padStart(6), ' שונים', String(d.pct).padStart(6) + '%'); worst = Math.max(worst, d.mean); }
fs.writeFileSync(path.join(OUT, 'compare_report.json'), JSON.stringify(rows, null, 1));
console.log('המקסימום:', worst);
await browser.close(); server.close();
