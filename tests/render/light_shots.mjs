#!/usr/bin/env node
// סבב 4 (r4-gfx-light): 10 נקודות × 8 מצבי אור — אותה מצלמה לפני ואחרי, ב-low וב-high. דף אחד לכל רמת איכות.
// שימוש: node tests/render/light_shots.mjs --dist <dir> --out <dir> [--q low,high] [--conds day,...] [--only p1,...] [--params skyq=low] [--w 960 --h 540] [--sheet]
// נשמר: <out>/<q>_<נקודה>_<מצב>.jpg, ו-<out>/stats_<q>.json (קריאות, משולשים, תוכניות, בהירות ורוויה ממוצעות).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
const DIST = path.resolve(arg('dist', path.join(ROOT, 'dist')));
const OUT = path.resolve(arg('out', '/tmp/tc3d_light'));
const W = +arg('w', 960), H = +arg('h', 540);
fs.mkdirSync(OUT, { recursive: true });
const list = (k, all) => { const v = arg(k, ''); return v ? v.split(',') : all; };

// הנקודות: from/to = POI + היסט (כמו tests/shots/shots.json)
export const POINTS = {
  skyline: { from: { poi: 'river_bridge_suspension', dx: -70, dy: 36, dz: 40 }, to: { poi: 'city_square', dy: 45 }, fov: 55 },
  promenade: { from: { poi: 'promenade', dx: -6, dy: 3, dz: 70 }, to: { poi: 'promenade', dx: -70, dy: 2, dz: -260 }, fov: 60 },
  seaside: { from: { poi: 'promenade', dx: -30, dy: 5, dz: 40 }, to: { poi: 'promenade', dx: -400, dy: 0, dz: 90 }, fov: 60 },
  beach: { from: { poi: 'promenade', dx: -49, y: 5, dz: -20 }, to: { poi: 'promenade', dx: -66, y: 1, dz: 10 }, fov: 60 }, // לאורך קו המים, מהחול
  opensea: { from: { poi: 'promenade', dx: -629, y: 5, dz: 1050 }, to: { poi: 'promenade', dx: -720, y: 2.5, dz: 1075 }, fov: 60 }, // מסירה: הים הפתוח
  moonsea: { from: { poi: 'promenade', dx: -500, y: 8, dz: 1000 }, to: { poi: 'promenade', dx: 0, y: 0, dz: 1330 }, fov: 60 }, // מהים אל החוף הדרומי, מול הירח
  oldtown: { from: { poi: 'old_town_market', dx: -35, dy: 1.7, dz: 123 }, to: { poi: 'old_town_market', dx: 20, dy: 5, dz: 96 }, fov: 62 },
  hills: { from: { poi: 'hills_lookout', dx: -25, dy: 30, dz: 20 }, to: { poi: 'city_square', dy: 30 }, fov: 36 },
  lighthouse: { from: { poi: 'island_bridge', dx: 100, y: 34, dz: -60 }, to: { poi: 'lighthouse', dx: 40, dy: 12, dz: 10 }, fov: 30 },
  port: { from: { poi: 'port_containers', dx: 60, dy: 30, dz: -80 }, to: { poi: 'port_containers', dx: -100, dy: 10, dz: 20 }, fov: 58 },
  chase: { chase: { poi: 'ring_road_north', heading: 1.5708, steps: 90 } },
  palm: { from: { poi: 'promenade', dx: -330, y: 60, dz: -230 }, to: { poi: 'promenade', dx: -600, y: 0, dz: -520 }, fov: 60 }, // אי הדקל
  downtown: { from: { poi: 'city_square', dx: 50, dy: 1.7, dz: 118 }, to: { poi: 'city_square', dx: 32, dy: 22, dz: 0 }, fov: 62 },
  square_drive: { chase: { poi: 'city_square', dx: 50, dz: 118, heading: 0, steps: 60 } },
};
export const CONDS = {
  sunrise: [6.35, 'clear'], morning: [8.5, 'clear'], noon: [12.5, 'clear'], golden: [17.7, 'clear'],
  sunset: [18.75, 'clear'], dusk: [19.6, 'clear'], night: [22, 'clear'], nightrain: [22, 'rain'], rain: [14, 'rain'], cloudy: [10, 'cloudy'], fog: [7.5, 'fog'], nightfog: [22, 'fog'],
  // סבב 4 (rain): סערה עם ברק (stormday / storm — לילה), ורגע אחרי הגשם — קשת מול השמש
  storm: [22, 'storm'], stormday: [14, 'storm'], rainbow: [8, 'clear', 'rainbow'], rainbowpm: [17.2, 'clear', 'rainbow'],
};
const EIGHT = ['sunrise', 'morning', 'noon', 'golden', 'sunset', 'dusk', 'night', 'nightrain'];
const conds = list('conds', EIGHT), only = list('only', Object.keys(POINTS)), qs = list('q', ['low', 'high']);

const server = await serve(DIST, 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
let bad = 0;
for (const q of qs) {
  const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
  const errs = [];
  page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text().slice(0, 300)); });
  page.on('pageerror', (e) => errs.push(e.message));
  await page.goto(`${server.url}?test&rstill&nosave&rq=${q}&tod=12${arg('params', '') ? '&' + arg('params', '') : ''}`);
  await page.waitForFunction(() => document.body.dataset.state === 'ready', null, { timeout: 240000 });
  const stats = {};
  for (const id of only) {
    for (const c of conds) {
      const [tod, kind, after] = CONDS[c];
      const n0 = errs.length, t0 = Date.now();
      const res = await page.evaluate(({ s, tod, kind, after, bolt, first }) => {
        const T = window.__TC3D, w = T.api('world'), R = T.api('render');
        const P = (a) => { const p = w.poi(a.poi); return p && { x: p.x + (a.dx || 0), y: a.y != null ? a.y : (w.heightAt(p.x, p.z) || 0) + (a.dy || 0), z: p.z + (a.dz || 0) }; };
        T.setTime(tod); R.setWeather(kind, 0);
        if (s.chase) {
          R.setCameraOverride(null);
          if (first) { const p = P(s.chase); T.api('player').teleport(p.x, p.z, s.chase.heading || 0); T.input.hold('up'); T.step(s.chase.steps); T.input.clear(); T.setTime(tod); }
        } else {
          const a = P(s.from), b = P(s.to);
          if (!a || !b) return { err: 'אין POI' };
          R.setCameraOverride({ x: a.x, y: a.y, z: a.z, lx: b.x, ly: b.y, lz: b.z, fov: s.fov });
        }
        // הרטיבות מתמלאת בכ-20 שנ' של גשם — רצים צעדים בלי ציור (תקציב: עד שהכביש רטוב/יבש)
        if (after === 'rainbow') { // גשם עד שהכביש רטוב, ואז מתבהר: הקשת עולה בצעדי הסימולציה
          R.setWeather('rain', 0); T.stepOnly(1300); R.setWeather(kind, 0); T.stepOnly(900);
        } else if (kind === 'rain' || kind === 'storm') for (let i = 0; i < 40 && R.wetness() < 0.98; i++) T.stepOnly(60);
        else if (R.wetness() > 0.02) for (let i = 0; i < 90 && R.wetness() > 0.02; i++) T.stepOnly(60);
        T.setTime(tod);
        T.step(1); T.step(1);
        if (kind === 'storm' && bolt && R.strike) { R.strike(); T.step(1); }
        const p0 = R.renderer().info.programs.length;
        T.render();
        const cv = R.canvas(), url = cv.toDataURL('image/jpeg', 0.9);
        const k = document.createElement('canvas'); k.width = 96; k.height = 54;
        const g = k.getContext('2d'); g.drawImage(cv, 0, 0, 96, 54);
        const d = g.getImageData(0, 0, 96, 54).data;
        let lum = 0, sat = 0, clip = 0, black = 0; const n = d.length / 4;
        for (let i = 0; i < d.length; i += 4) {
          const mx = Math.max(d[i], d[i + 1], d[i + 2]), mn = Math.min(d[i], d[i + 1], d[i + 2]);
          const l = 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2];
          lum += l; sat += mx ? (mx - mn) / mx : 0; if (mn > 246) clip++; if (l < 10) black++;
        }
        const r = R.stats(), st = T.statuses();
        const down = Object.keys(st).filter((k) => st[k] === 'fallback');
        if (down.length) return { err: 'מערכות בגיבוי: ' + down.join(',') + ' ' + JSON.stringify(T.errors()).slice(0, 200) };
        return { url, calls: r.calls, tris: r.triangles, programs: R.renderer().info.programs.length, newProg: R.renderer().info.programs.length - p0, lum: Math.round(lum / n), sat: Math.round((sat / n) * 100), clip: Math.round((clip / n) * 1000) / 10, black: Math.round((black / n) * 1000) / 10 };
      }, { s: POINTS[id], tod, kind, after, bolt: arg('bolt', '1') !== '0', first: c === conds[0] });
      const e = errs.slice(n0);
      if (res.err || e.length) { bad++; console.log('✗', q, id, c, res.err || e[0]); }
      if (res.url) { fs.writeFileSync(path.join(OUT, `${q}_${id}_${c}.jpg`), Buffer.from(res.url.split(',')[1], 'base64')); delete res.url; }
      stats[`${id}_${c}`] = res;
      console.log(q, id, c, JSON.stringify(res), Date.now() - t0 + 'ms');
    }
  }
  fs.writeFileSync(path.join(OUT, `stats_${q}.json`), JSON.stringify(stats, null, 1));
  await page.close();
}
await browser.close();
await server.close();
process.exit(bad ? 1 : 0);
