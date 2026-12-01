// צילום המפה (Playwright) — הצילומים נשמרים מחוץ למאגר.
// הרצה: node tools/mapview/shot.cjs <תיקיית-יעד> [name:cx,cz,mpp,w,h ...]
// ברירת מחדל: map_full + 3 תקריבים.
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const ROOT = path.resolve(__dirname, '../..');
const OUT = path.resolve(process.argv[2] || '/tmp/mapshots');
fs.mkdirSync(OUT, { recursive: true });
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json' };
const srv = http.createServer((req, res) => {
  const p = path.join(ROOT, decodeURIComponent(req.url.split('?')[0]));
  if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'content-type': TYPES[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(res);
});
let views = [
  'map_full:2000,2000,2.0,2000,2000',
  'close_downtown_oldtown:1650,1750,0.55,1600,1100',
  'close_suburbs_river:2750,2100,0.7,1600,1100',
  'close_hills_serpentine:3380,760,0.5,1400,1000',
];
if (process.argv.length > 3) views = process.argv.slice(3);
srv.listen(0, async () => {
  const port = srv.address().port;
  const browser = await chromium.launch();
  try {
    for (const v of views) {
      const [name, rest] = v.split(':');
      const [cx, cz, mpp, w, h, extra] = rest.split(',');
      const page = await browser.newPage({ viewport: { width: +w, height: +h } });
      page.on('console', m => { if (m.type() === 'error') console.log('console:', m.text()); });
      await page.goto(`http://127.0.0.1:${port}/tools/mapview/index.html?shot=1&cx=${cx}&cz=${cz}&mpp=${mpp}&w=${w}&h=${h}${extra ? '&' + extra.replace(/;/g, '&') : ''}`);
      await page.waitForFunction(() => window.__ready, null, { timeout: 120000 });
      const r = await page.evaluate(() => window.__ready);
      if (r !== true) console.log('שגיאה בדף:', r);
      await page.screenshot({ path: path.join(OUT, name + '.png') });
      console.log('צולם:', path.join(OUT, name + '.png'));
      await page.close();
    }
  } finally { await browser.close(); srv.close(); }
});
