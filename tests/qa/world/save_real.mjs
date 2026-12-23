// כמו שחקן אמיתי, בלי ?test: שמירה מ-v2.0.4 בדפדפן → מסך הפתיחה → "המשך" → נוסעים → רענון (F5) → "המשך". צילומים בכל שלב.
// ובסוף: שמירה אוטומטית חתוכה — מה השחקן רואה. node tests/qa/world/save_real.mjs [fixture]
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';
import { serve } from '../../../tools/serve.mjs';
import { DIST, SHOTS, ROOT } from './lib.mjs';
fs.mkdirSync(SHOTS, { recursive: true });
const fx = JSON.parse(fs.readFileSync(path.join(ROOT, 'tests/save/fixtures', process.argv[2] || 'v204_middle.json'), 'utf8'));
const server = await serve(DIST, 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 640, height: 360 } });
const errs = []; page.on('pageerror', (e) => errs.push(e.message)); page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
const t0 = Date.now(), L = (...a) => console.log(((Date.now() - t0) / 1000).toFixed(0), ...a);
const shot = (n) => page.screenshot({ path: path.join(SHOTS, n + '.png') });
const ls = (k) => page.evaluate((q) => localStorage.getItem('tc3d.' + q), k);
const ready = () => page.waitForFunction(() => document.body.dataset.state === 'ready', null, { timeout: 120000 });
const sum = (raw) => { const s = JSON.parse(raw).systems, p = s.player; return JSON.stringify({ money: s.economy.money, up: s.economy.up, done: s.missions.done.length, type: p.vtype, x: Math.round(p.x), z: Math.round(p.z), color: p.car && p.car.color }); };
await page.goto(server.url + 'showroom.html').catch(() => {});
await page.evaluate((r) => { localStorage.clear(); localStorage['tc3d.save.auto'] = r; localStorage['tc3d.settings'] = JSON.stringify({ quality: 'low' }); }, fx.raw);
L('לפני', sum(fx.raw), JSON.stringify(fx.expect.color));
await page.goto(server.url); await ready(); await page.waitForTimeout(2500); await shot('real1_title');
const cont = async () => { await page.locator('.ttl-menu button', { hasText: 'המשך' }).first().click(); await page.waitForTimeout(5000); };
await cont(); await shot('real2_continue');
await page.keyboard.down('KeyW'); await page.waitForTimeout(9000); await page.keyboard.up('KeyW'); await shot('real3_drive');
await page.reload(); await ready();
L('אחרי נסיעה ורענון (נשמר בסגירה)', sum(await ls('save.auto')), Object.keys(JSON.parse(await ls('opening.slots') || '{}')).join(','));
await page.waitForTimeout(1500); await cont(); await shot('real4_after_reload');
await page.evaluate(() => { for (const k of Object.keys(localStorage)) if (/^tc3d\.save\.(auto|slot\d)$/.test(k)) window.__cut = [...(window.__cut || []), [k, localStorage[k].slice(0, 200)]]; });
await page.evaluate(() => { window.addEventListener('pagehide', () => { for (const [k, v] of window.__cut) localStorage[k] = v; }); }); // קריסה באמצע כתיבה: כל השמירות נחתכות אחרי הסגירה
await page.reload(); await ready(); await page.waitForTimeout(1500); await shot('real5_cut_title');
await cont(); await page.waitForTimeout(3000); await shot('real6_cut_notice');
L('אחרי חיתוך', await page.evaluate(() => document.querySelector('.tcui').innerText.match(/.*נפגמ.*/)?.[0] || 'אין הודעה'));
L('שגיאות', errs.slice(0, 5).join(' | ') || '-');
await browser.close(); await server.close();
