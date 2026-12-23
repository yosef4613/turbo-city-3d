#!/usr/bin/env node
// צילומי האוניות והסירות במשחק עצמו (סבב 4): אותן מצלמות תמיד — "לפני" ו"אחרי" מאותו מקום, באיכות low / high, ביום ובלילה.
// המצלמה צמודה לאונייה (לפי המיקום והכיוון שלה בסצנה), כך שגם אונייה בתנועה מצולמת מאותה זווית.
// node tests/vehicles/look/ships.mjs [--out <dir>] [--q low,high] [--t 10.5,21.5] [--s container,tug] [--stats] · TC3D_DIST — תיקיית הבנייה
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../../tools/serve.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const argv = process.argv.slice(2);
const arg = (k, d) => (argv.includes('--' + k) ? argv[argv.indexOf('--' + k) + 1] : d);
const OUT = path.resolve(arg('out', '/tmp/tc3d-look/ships'));
const QS = arg('q', 'low').split(','), TODS = arg('t', '10.5').split(',').map(Number);
const ONLY = arg('s', '') ? arg('s', '').split(',') : null;
fs.mkdirSync(OUT, { recursive: true });

// שם הצילום → האונייה, ומיקום המצלמה ביחס אליה: r — ימינה, f — קדימה (מהמרכז, מ'), y — גובה; lf/ly — הנקודה שמביטים אליה
const SHOTS = [
  { n: 'container', s: 'נשר הים', r: -62, f: 92, y: 11, lf: 14, ly: 9, fov: 50 },
  { n: 'container_side', s: 'נשר הים', r: -105, f: -8, y: 16, lf: -4, ly: 11, fov: 55 },
  { n: 'container_stern', s: 'נשר הים', r: -46, f: -88, y: 16, lf: -30, ly: 13, fov: 50 },
  { n: 'container_deck', s: 'נשר הים', r: -30, f: -20, y: 30, lf: -46, ly: 17, fov: 50 },
  { n: 'container_far', s: 'נשר הים', r: -330, f: 170, y: 22, lf: 0, ly: 8, fov: 24 },
  { n: 'tanker', s: 'אורה', r: -60, f: 84, y: 16, lf: 0, ly: 7, fov: 52 },
  { n: 'cruise', w: 1, s: 'כוכב הים', r: 74, f: 98, y: 14, lf: 8, ly: 11, fov: 52 },
  { n: 'cruise_side', s: 'כוכב הים', r: -92, f: -40, y: 18, lf: -10, ly: 14, fov: 55 },
  { n: 'roro', s: 'גלי הכרמל', r: -66, f: 84, y: 13, lf: 0, ly: 12, fov: 55 },
  { n: 'ferry', w: 1, s: 'מעבורת האי', r: 26, f: 36, y: 8, lf: -2, ly: 4, fov: 52 },
  { n: 'ferry_far', s: 'מעבורת האי', r: 150, f: 120, y: 14, lf: 0, ly: 4, fov: 22 },
  { n: 'trawl', s: 'הדולפין', r: -17, f: 22, y: 6, lf: -1, ly: 3, fov: 52 },
  { n: 'fish', w: 1, s: 'שושנת הים', r: 8, f: 9, y: 3.4, lf: -0.5, ly: 1.4, fov: 50 },
  { n: 'tug', s: 'עוז', r: -14, f: 18, y: 6, lf: -1, ly: 3, fov: 54 },
  { n: 'pilot', s: 'נתב 1', r: -9, f: 10, y: 3.6, lf: -0.5, ly: 1.6, fov: 50 },
  { n: 'port_wide', cam: { x: 1120, y: 38, z: 2600, lx: 1192, ly: 12, lz: 2700, fov: 55 } },
  { n: 'marina', cam: { x: 930, y: 7, z: 1092, lx: 890, ly: 0.5, lz: 1116, fov: 55 }, tp: [965, 1110] },
  { n: 'marina_high', cam: { x: 805, y: 22, z: 1010, lx: 880, ly: 0, lz: 1110, fov: 55 }, tp: [965, 1110] },
];
const server = await serve(process.env.TC3D_DIST ? path.resolve(process.env.TC3D_DIST) : path.join(ROOT, 'dist'), 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const errs = [];
try {
  for (const q of QS) for (const tod of TODS) {
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
    page.on('pageerror', (e) => errs.push(e.message));
    page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
    await page.goto(`${server.url}/?test&seed=7&rq=${q}&tod=${tod}`);
    await page.waitForFunction(() => ['ready', 'error'].includes(document.body.dataset.state), null, { timeout: 400000 });
    await page.addStyleTag({ content: '#hud{display:none!important}' }); // בלי הממשק — רק התמונה
    for (const S of SHOTS) {
      if (ONLY && !ONLY.includes(S.n)) continue;
      const r = await page.evaluate(async (S) => {
        const T = window.__TC3D, R = T.api('render'), P = T.api('player');
        const o = S.s ? R.scene().getObjectByName('ship:' + S.s) : null;
        if (S.s && !o) return 'אין אונייה';
        const place = () => {
          let c = S.cam;
          if (o) {
            const e = o.matrixWorld.elements, x = o.position.x, z = o.position.z; // קדימה = ‎−Z מקומי
            const fx = -e[8], fz = -e[10], rx = e[0], rz = e[2];
            c = { x: x + rx * S.r + fx * S.f, y: S.y, z: z + rz * S.r + fz * S.f, lx: x + fx * S.lf, ly: S.ly, lz: z + fz * S.lf, fov: S.fov };
          }
          return c;
        };
        // קודם רגע על היבשה: יותר מ-3 שנ' במים — פונית לבית החולים (player/rescue.js)
        P.teleport(1300, 2700, 0); T.step(30);
        // אונייה בתנועה: 9 שניות בצעדים של 0.2 — שהשובל ייבנה באמת (פריים אחד לכל צעד)
        if (S.w) for (let k = 0; k < 45; k++) T.step(12);
        const c = place();
        // השחקן ליד המצלמה (התנועה בוחרת "קרוב / רחוק" לפי המצלמה שלו); בים — נשארים על הרציף
        try { P.teleport(S.tp ? S.tp[0] : c.x, S.tp ? S.tp[1] : c.z, 0); } catch { /* */ }
        T.step(20);
        for (let k = 0; k < 6; k++) { R.setCameraOverride(place()); T.step(1); await new Promise((f) => setTimeout(f, 60)); }
        R.setCameraOverride(place()); T.render(); T.render();
        return o ? { x: Math.round(o.position.x), z: Math.round(o.position.z), vis: o.visible } : {};
      }, S);
      await page.waitForTimeout(250);
      const f = path.join(OUT, `${S.n}_${q}_${tod >= 19 || tod < 5 ? 'night' : 'day'}.jpg`);
      await page.screenshot({ path: f, type: 'jpeg', quality: 86 });
      console.log(path.basename(f) + ' ' + JSON.stringify(r));
    }
    if (argv.includes('--stats')) {
      // משולשים לכל אונייה (הרשת הקרובה) ולמרינה
      console.log(JSON.stringify(await page.evaluate(() => {
        const o = {}, sc = window.__TC3D.api('render').scene();
        sc.traverse((m) => { if (m.isMesh && (/^marina|^wakes/.test(m.name) || (m.parent && /^ship:/.test(m.parent.name)))) { const g = m.geometry, n = (g.index ? g.index.count : g.attributes.position.count) / 3; const k = /^ship:/.test(m.parent.name) ? m.parent.name : m.name || 'marina-glass'; o[k] = (o[k] || 0) + n; } });
        return o;
      })));
    }
    await page.close();
  }
} finally { await browser.close(); server.close && server.close(); }
if (errs.length) console.log('שגיאות: ' + [...new Set(errs)].slice(0, 6).join(' | '));
console.log('→ ' + OUT);
process.exit(errs.length ? 1 : 0);
