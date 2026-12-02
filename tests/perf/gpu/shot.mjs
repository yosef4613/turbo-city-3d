#!/usr/bin/env node
// צילום של נקודת צילום אחת (tests/shots/shots.json) עם פרמטרים נוספים — לבידוד תקלות מראה (r6-gpu).
// node tests/perf/gpu/shot.mjs <id> <day|night> <out.png> [params] [--w 1600 --h 900] [--crop x,y,w,h] [--weak]
//   params — למשל "rdbg=nosun&shtight=0" · ‏--weak — כמו המחשב של הבעלים (‏?rweak=1&rsoft=0, low ‏80%, ‏1280×720 ‏dpr 1.5)
// הצילום — רק מחוץ למאגר.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../../tools/serve.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..', '..', '..');
const [id, when = 'day', out, params = ''] = process.argv.slice(2).filter((a, i, all) => !a.startsWith('--') && !(i > 0 && all[i - 1].startsWith('--')));
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const WEAK = process.argv.includes('--weak');
if (!id || !out) { console.log('שימוש: shot.mjs <id> <day|night> <out.png> [params]'); process.exit(1); }
if (path.resolve(out).startsWith(ROOT + path.sep)) throw new Error('צילומים רק מחוץ למאגר');
const W = Number(arg('--w', WEAK ? 1280 : 1600)), H = Number(arg('--h', WEAK ? 720 : 900));
const { shots } = JSON.parse(fs.readFileSync(path.join(ROOT, 'tests/shots/shots.json'), 'utf-8'));
const shot = shots.find((s) => s.id === id);
if (!shot) throw new Error('אין נקודה ' + id);
const server = await serve(process.env.TC3D_DIST || path.join(ROOT, 'dist'), 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: WEAK ? 1.5 : 1 });
const errs = [];
page.on('pageerror', (e) => errs.push(e.message));
page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
await page.goto(`${server.url}?test&tod=${shot[when]}${WEAK ? '&rweak=1&rsoft=0' : ''}${params ? '&' + params : ''}`);
await page.waitForFunction(() => document.body.dataset.state === 'ready', null, { timeout: 120000 });
await page.evaluate((s) => {
  // כמו tests/shots/shots.mjs
  const T = window.__TC3D;
  const P = (a) => {
    const p = T.api('world').poi(a.poi);
    if (!p) return null;
    const x = p.x + (a.dx || 0), z = p.z + (a.dz || 0);
    return { x, y: a.y != null ? a.y : (T.api('world').heightAt(x, z) || 0) + (a.dy || 0), z };
  };
  if (s.chase) {
    const p = T.api('world').poi(s.chase.poi);
    let x = p.x, z = p.z, h = s.chase.heading || 0;
    const nr = T.api('city').nearestRoad(x, z, 60);
    if (nr && s.chase.right != null) {
      let rh = nr.heading;
      const dd = Math.atan2(Math.sin(h - rh), Math.cos(h - rh));
      if (Math.abs(dd) > Math.PI / 2) rh += Math.PI;
      h = rh;
      x = nr.x + Math.cos(h) * s.chase.right; z = nr.z + Math.sin(h) * s.chase.right;
    }
    T.api('player').teleport(x, z, h);
    T.input.hold('up');
    T.step(s.chase.steps || 120);
    T.input.clear();
  } else {
    const a = P(s.from), b = P(s.to);
    T.api('render').setCameraOverride({ x: a.x, y: a.y, z: a.z, lx: b.x, ly: b.y, lz: b.z, fov: s.fov });
    T.step(2);
  }
}, shot);
// ‏--hide <regex> — הסתרת רשתות לפי "קבוצה/שם|חומר" (בידוד תקלות)
const hide = arg('--hide', null);
if (hide) {
  const hidden = await page.evaluate((re) => {
    const T = window.__TC3D; const sc = T.api('render').scene(); const rx = new RegExp(re, 'i'); const out = [];
    sc.traverse((o) => {
      if (!o.isMesh && !o.isLine && !o.isPoints && !o.isSprite) return;
      let top = o; while (top.parent && !top.parent.isScene) top = top.parent;
      const m = Array.isArray(o.material) ? o.material[0] : o.material;
      const k = (top.name || top.type) + '/' + (o.name || o.type) + '|' + ((m && (m.name || m.type)) || '') + (m && m.transparent ? '|T' : '');
      if (rx.test(k) && o.visible) { o.visible = false; out.push(k); }
    });
    T.render(); T.render();
    return out;
  }, hide);
  console.log('הוסתרו:', hidden.length, [...new Set(hidden)].slice(0, 12).join(' · '));
}
await page.waitForTimeout(150);
const crop = arg('--crop', null);
if (crop) { const [x, y, w, h] = crop.split(',').map(Number); await page.screenshot({ path: out, clip: { x, y, width: w, height: h } }); }
else await page.screenshot({ path: out });
console.log(out, errs.length ? 'שגיאות: ' + errs.slice(0, 3).join(' | ') : '');
await browser.close(); await server.close();
