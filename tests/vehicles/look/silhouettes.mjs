#!/usr/bin/env node
// r9-cars: מבחן הצללית — כל הדגמים מהצד בשחור, זה ליד זה, ומי דומה מדי למי. בלי בנייה.
// node tests/vehicles/look/silhouettes.mjs --m suv,crossover --out <file.jpg> [--max 0.95 — דמיון מותר בין שניים] [--cols 5]
// הדמיון: שתי הצלליות באותו קנה מידה אמיתי, מיושרות לפי מרכז הסרנים; חיתוך חלקי איחוד של הגוף מעל הסף (הגלגלים והתחתית דומים אצל כולם)
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';
import { mkInfo } from '../../../src/systems/vehicles/specs.js';
import { buildCar } from '../../../src/systems/vehicles/mesh_car.js';
const argv = process.argv.slice(2), arg = (k, d) => (argv.includes('--' + k) ? argv[argv.indexOf('--' + k) + 1] : d);
const M = arg('m', 'suv,crossover').split(','), OUT = path.resolve(arg('out', '/tmp/tc3d-look/sil.jpg')), MAX = +arg('max', 0.95), COLS = +arg('cols', 5), FRONT = argv.includes('--front'); // --front — מבט מלפנים
const cars = M.map((m) => {
  const i = mkInfo(m), G = buildCar(i, 0), T = [];
  for (const k of ['shell', 'glass', 'detail', 'lights']) { const p = G[k].attributes.position.array; for (let q = 0; q < p.length; q += 9) { const o = FRONT ? 0 : 2; T.push(p[q + o], p[q + 1], p[q + 3 + o], p[q + 4], p[q + 6 + o], p[q + 7]); } }
  return { m, T: T.map((v) => Math.round(v * 1000) / 1000), W: FRONT ? [] : G.wheels.map((w) => [w.z, w.y, w.r]), mid: FRONT ? 0 : (i.zF + i.zR) / 2, y0: i.d.belt * 0.55 };
});
const b = await chromium.launch(), pg = await b.newPage({ viewport: { width: COLS * 380, height: Math.ceil(M.length / COLS) * 170 } });
await pg.setContent(`<body style="margin:0;background:#fff;display:grid;grid-template-columns:repeat(${COLS},380px)"></body>`);
const R = await pg.evaluate((cars) => {
  const S = Math.min(66, 180 / Math.max(...cars.map((c) => c.T.reduce((m, v, k) => (k % 2 ? m : Math.max(m, Math.abs(v - c.mid))), 0))), 150 / Math.max(...cars.map((c) => c.T.reduce((m, v, k) => (k % 2 ? Math.max(m, v) : m), 0)))), masks = [];
  for (const c of cars) {
    const d = document.createElement('div'); d.style.cssText = 'height:170px;position:relative;font:700 16px sans-serif'; d.innerHTML = `<span style="position:absolute;left:8px;top:2px">${c.m}</span>`;
    const cv = document.createElement('canvas'); cv.width = 380; cv.height = 170; d.appendChild(cv); document.body.appendChild(d);
    const g = cv.getContext('2d', { willReadFrequently: true }); g.fillStyle = '#000'; g.strokeStyle = '#000'; g.lineWidth = 0.6;
    const X = (z) => 190 + (z - c.mid) * S, Y = (y) => 160 - y * S;
    for (let i = 0; i < c.T.length; i += 6) { g.beginPath(); g.moveTo(X(c.T[i]), Y(c.T[i + 1])); g.lineTo(X(c.T[i + 2]), Y(c.T[i + 3])); g.lineTo(X(c.T[i + 4]), Y(c.T[i + 5])); g.closePath(); g.fill(); g.stroke(); }
    for (const [z, y, r] of c.W) { g.beginPath(); g.arc(X(z), Y(y), r * S, 0, 7); g.fill(); }
    const a = g.getImageData(0, 0, 380, 170).data, m = new Uint8Array(380 * 170), cut = Y(c.y0) | 0; for (let i = 0; i < m.length; i++) m[i] = (i / 380 | 0) < cut && a[i * 4 + 3] > 127 ? 1 : 0;
    masks.push(m);
  }
  const out = [];
  for (let i = 0; i < cars.length; i++) for (let j = i + 1; j < cars.length; j++) { let n = 0, u = 0; for (let k = 0; k < masks[i].length; k++) { const s = masks[i][k] + masks[j][k]; if (s) u++; if (s === 2) n++; } out.push([cars[i].m, cars[j].m, n / u]); }
  return out.sort((a, b) => b[2] - a[2]);
}, cars);
fs.mkdirSync(path.dirname(OUT), { recursive: true });
await pg.screenshot({ path: OUT, type: 'jpeg', quality: 80 }); await b.close();
const bad = R.filter((r) => r[2] > MAX);
console.log('הכי דומים: ' + R.slice(0, +arg("top", 8)).map(([a, c, v]) => `${a}/${c} ${(v * 100).toFixed(1)}%`).join(' · '));
console.log(bad.length ? `✗ ${bad.length} זוגות מעל ${MAX * 100}%` : `✓ אין שני דגמים עם צללית דומה מ-${MAX * 100}%`);
process.exit(bad.length ? 1 : 0);
