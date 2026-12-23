#!/usr/bin/env node
// מכונה 50: גל־העל של הסערה — אותו גובה במעבד (render.waveAt → swellHeight) ובשיידר (SWELL_GLSL).
// הטקסט של ה-GLSL עצמו מתורגם ל-JS ומורץ מול הפונקציה של המעבד; ועוד: מחזור 7 שנ', גובה 1.6–2.2 מ', כיוון, דעיכה בחוף ובנהר.
// שימוש: node tests/render/swell.mjs
import assert from 'node:assert/strict';
import { SWELL, SWELL_GLSL, swellHeight, swellGain } from '../../src/systems/render/water.js';
import { PRESETS } from '../../src/systems/render/weather.js';

const js = SWELL_GLSL.replace(/float (\w+)\( ([^)]*) \) \{/g, (_, f, a) => `function ${f}( ${a.replace(/float /g, '')} ) {`).replace(/\b(sin|cos)\(/g, 'Math.$1(');
const G = new Function(`${js}; return { tcSwellPh, tcSwellAmp, tcSwellY };`)();
const shader = (x, z, t) => G.tcSwellAmp(x, z) * G.tcSwellY(G.tcSwellPh(x, z, t % SWELL.T));

let worst = 0;
for (let i = 0; i < 20000; i++) {
  const x = -900 + (i * 37.31) % 1800, z = -300 + (i * 91.7) % 4600, t = (i * 0.717) % 5000;
  worst = Math.max(worst, Math.abs(shader(x, z, t) - swellHeight(x, z, t)));
}
assert.ok(worst < 0.005, `שיידר מול מעבד: ${worst}`);

for (const [x, z] of [[100, 1500], [-200, 2600], [700, 3300]]) {
  let lo = 9, hi = -9;
  for (let t = 0; t < 7; t += 0.01) { const h = swellHeight(x, z, t); lo = Math.min(lo, h); hi = Math.max(hi, h); assert.ok(Math.abs(h - swellHeight(x, z, t + 7)) < 1e-6, 'מחזור 7 שנ׳'); }
  assert.ok(hi - lo >= 1.3 && hi - lo <= 2.2, `גובה ${hi - lo}`);
}
{ // הכי גבוה בים — בטווח שביקשו; ורץ מזרחה: הפסגה ב-x+c·dt אחרי dt
  let H = 0;
  for (let x = -300; x < 900; x += 40) for (let z = 0; z < 4000; z += 90) { let lo = 9, hi = -9; for (let t = 0; t < 7; t += 0.05) { const h = swellHeight(x, z, t); lo = Math.min(lo, h); hi = Math.max(hi, h); } H = Math.max(H, hi - lo); }
  assert.ok(H > 1.6 && H <= 2.2, `גובה מרבי ${H}`);
  const peak = (t) => { let b = -9, bx = 0; for (let x = 100; x < 172; x += 0.1) { const h = swellHeight(x, 2000, t); if (h > b) { b = h; bx = x; } } return bx; };
  let d = peak(1.0) - peak(0.5); if (d < -20) d += SWELL.L / SWELL.dx;
  assert.ok(d > 3 && d < 7, `כיוון ומהירות: ${d} מ׳ בחצי שנייה`);
  console.log(`✓ גובה מרבי ${H.toFixed(2)} מ׳ · ${(d * 2).toFixed(1)} מ׳/שנ׳ מזרחה · סטייה מהשיידר ${worst.toExponential(1)} מ׳`);
}
assert.equal(swellGain(1, 0), 0); assert.equal(swellGain(22, 0), 1); assert.ok(swellGain(22, 1) < 0.05);
assert.deepEqual(['clear', 'cloudy', 'rain', 'storm'].map((k) => PRESETS[k].swell), [0, 0.1, 0.35, 1]);
console.log('✓ מחזור, דעיכה בחוף ובנהר, ערכי מזג האוויר');
