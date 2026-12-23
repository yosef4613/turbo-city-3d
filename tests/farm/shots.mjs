#!/usr/bin/env node
// צילומי החווה: כל שלבי הצמיחה, מקרוב ומרחוק, ב-low / medium / high. שימוש: node tests/farm/shots.mjs --no-build --q=low [--only=stages,far,…] [--tod=10] [--out=<תיקייה>]
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { start, arg } from './lib.mjs';
const q = arg('q', 'low'), tod = arg('tod', '10'), only = arg('only', null), out = path.resolve(arg('out', path.join(os.tmpdir(), 'tc3d_shots', 'farm')));
fs.mkdirSync(out, { recursive: true });
const S = await start({ query: `quality=${q}&tod=${tod}`, viewport: { width: 1280, height: 720 } }), { page } = S;
await page.addStyleTag({ content: '#hud{display:none!important}' });
const E = (f, a) => page.evaluate(f, a);
const cam = async (name, from, to, h = 2.2, ty = 0.7) => {
  if (only && !only.split(',').some((k) => name.startsWith(k))) return;
  await E(([f, t, hh, tt]) => {
    const [x, z] = __F.W(f[0], f[1]), [a, b] = __F.W(t[0], t[1]), W = __F.A('world');
    __F.A('player').teleport(...__F.W(f[0] + (f[0] - t[0]) * 0.6, f[1] + (f[1] - t[1]) * 0.6 + 3), 0);
    __F.A('render').setCameraOverride({ pos: [x, W.heightAt(x, z) + hh, z], look: [a, W.heightAt(a, b) + tt, b], fov: 55 });
    __TC3D.stepOnly(8); for (let i = 0; i < 6; i++) __TC3D.render();
  }, [from, to, h, ty]);
  await page.screenshot({ path: path.join(out, `${name}_${q}_${tod}.png`) });
  console.log(name, JSON.stringify(await E(() => __F.A('farm').draw())));
};
// כל 11 הגידולים × 4 שלבים: כותבים מצב דרך השמירה
const F = { 'A6-WHEAT': 'wheat', 'A6-CORN': 'corn', 'D1-F2': 'melon', 'D1-F4': 'onion', 'D0-POTATO': 'potato', 'C1-SUNFL': 'sunflower', 'A6-VEG': 'veg', 'D1-F3': 'strawberry', 'C1-VEG': 'tomato', 'C0-TOMATO': 'cucumber', 'D1-GH-W-N': 'pepper' };
const set = (u) => E(([F2, uu]) => { const s = __F.A('farm'), d = __TC3D.save('x'); }, [F, u]);
void set;
await E(() => { __F.go(0, 95); __TC3D.stepOnly(90); });
await cam('far', [0, -14], [0, 90], 6, 1); await cam('air', [-30, -60], [0, 120], 75, 0); await cam('row', [-52, 116.5], [-80, 104], 2.4, 0.8);
await cam('wheat', [-103, 88], [-124, 104], 2.2, 0.6); await cam('gh', [70, 50], [80, 38], 1.9, 0.6); await cam('sun', [-52, 62], [-74, 50], 2.4, 0.8);
if (!only || only.includes('stages')) for (const st of [1, 2, 3, 4]) {
  const n = await E(([k]) => { const f = __F.A('farm'); return f.debugStage ? f.debugStage(k) : null; }, [st]);
  void n;
  await cam(`stages${st}_south`, [-100, 119], [-100, 100], 9, 0); await cam(`stages${st}_veg`, [-1, 119], [-22, 102], 2.6, 0.4);
}
await S.browser.close(); process.exit(0);
