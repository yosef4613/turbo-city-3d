#!/usr/bin/env node
// (r5-story-drives) הפתח בין המעקות בצומת שלפני גשר הנהר (g4: משאית השיירה נפלה למים ליד 1136,2262).
// משאית, אמבולנס ורכב רגיל לוקחים את הפנייה רחב, מ-12 נקודות ובשתי מהירויות. אף אחד לא מגיע למים. שימוש: node tests/city/gore_rails.mjs <dist>
import { open } from '../missions/probe_lib.mjs';
const h = await open(process.argv[2] || 'dist');
const r = await h.ev(() => {
  const T = window.__TC3D, V = T.api('vehicles'), P = T.api('player'); const out = { n: 0, wet: [] };
  T.api('traffic').setDensity(0); P.teleport(1110, 2215, 2.4); T.step(60);
  for (const type of ['truck', 'ambulance', 'sedan']) for (const v0 of [6, 12]) for (let x0 = 1124; x0 <= 1134; x0 += 2) for (const aim of [1130.5, 1133]) {
    const vid = V.spawn(type, { x: x0, z: 2228, heading: Math.PI }, { driver: 'ai' }); T.step(2); let wet = false;
    for (let n = 0; n < 400; n += 4) {
      const v = V.get(vid); if (!v) break;
      const south = v.z > 2246, tx = south ? 1139 : aim, tz = south ? 2280 : 2249, e = Math.atan2(tx - v.x, -(tz - v.z)) - v.heading, w = Math.atan2(Math.sin(e), Math.cos(e));
      V.setControls(vid, { steer: Math.max(-1, Math.min(1, w * 2)), throttle: v.speed < v0 ? 1 : 0, brake: 0 }); T.step(4);
      if (V.telemetry(vid).inWater) { wet = true; break; }
    }
    const v = V.get(vid); out.n++; if (wet && v) out.wet.push([type, v0, x0, aim, Math.round(v.x), Math.round(v.z)].join(' ')); V.despawn(vid); T.step(1);
  }
  return out;
});
console.log(r.wet.length ? '✗' : '✓', `${r.n} כניסות רחבות לצומת, ${r.wet.length} נפלו למים`, r.wet.slice(0, 12).join(' | '));
if (h.errors.length) console.log('קונסול:', h.errors.slice(0, 3).join(' | '));
await h.close(); process.exit(r.wet.length ? 1 : 0);
