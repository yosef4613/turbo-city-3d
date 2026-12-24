#!/usr/bin/env node
// בדיקה (r6-flow): src/shared/terrain.js — (1) התוצאה זהה ביט-לביט לגרסה שלפני סבב 6 (גיבוב של כל הביטים של heightAt
// על רשת של ‎~2.3 מיליון נקודות, כולל ים, אי, נהר, גבעות ואזורים שטוחים — הקבוע GOLD חושב מהקוד המקורי), ו-(2) כמה
// בתים heightAt מקצה לקריאה (בלי איסוף זבל באמצע: semi-space גדול). node --expose-gc tests/perf/r6-flow/terrain_alloc.mjs
// (המחולל, worldgen, משתמש באותה פונקציה — אסור שהגובה ישתנה)
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const GOLD = process.env.TC3D_TERRAIN_GOLD || '1bb19664'; // 2.2: הגבעה בלי יישור דרך הגבעה, עם המגרש של בית השכן (homesite.js). לפניו: d19d8c75; ההבדל רק במגרש (x 3325–3360, z 810–852)
if (!process.env.__TA_CHILD) {
  const r = spawnSync(process.execPath, ['--expose-gc', '--min-semi-space-size=512', '--max-semi-space-size=512', fileURLToPath(import.meta.url)], { env: { ...process.env, __TA_CHILD: '1' }, stdio: 'inherit' });
  process.exit(r.status);
}
const { heightAt, fbm, noise2, setHillRoad } = await import('../../../src/shared/terrain.js');
let ok = 0, bad = 0;
const t = (c, name) => { if (c) { ok++; console.log('✓', name); } else { bad++; console.log('✗', name); } };
// (1) הקצאות לקריאה — קודם (לפני שהגיבוב משנה את המשוב של V8): נקודות שונות בכל קריאה (בלי המטמון)
{
  const N = 300000, P = new Float64Array(N * 2);
  for (let i = 0; i < N; i++) { P[2 * i] = -300 + ((i * 13.731) % 4600); P[2 * i + 1] = -300 + ((i * 29.417) % 4600); }
  const OUT = new Float64Array(1);
  const runH = (off) => { let s = 0; for (let i = 0; i < N; i++) s += heightAt(P[2 * i] + off, P[2 * i + 1]); OUT[0] += s; };
  runH(0.001); runH(0.002); runH(0.003);
  gc(); const m0 = process.memoryUsage().heapUsed; runH(0.004); const per = (process.memoryUsage().heapUsed - m0) / N;
  t(per < 150, `heightAt: ${per.toFixed(1)} בתים לקריאה (לפני סבב 6: ~245–290)`);
}
// (2) זהות: גיבוב FNV-1a על שני חצאי ה-32 ביט של כל ערך
// r5: דרך הגבעה מיושרת (src/shared/hillroad.js). הגיבוב נבדק בלי היישור; ועם היישור — שום דבר מחוץ לסביבת הדרך לא זז
function hashAll() {
  const f64 = new Float64Array(1), u32 = new Uint32Array(f64.buffer);
  let h = 0x811c9dc5 >>> 0, n = 0;
  const mix = (v) => { f64[0] = v; for (let k = 0; k < 2; k++) { h ^= u32[k]; h = Math.imul(h, 0x01000193) >>> 0; } n++; };
  for (let z = -400; z <= 4400; z += 3.17) for (let x = -400; x <= 4400; x += 3.17) mix(heightAt(x, z));
  for (let i = 0; i < 20000; i++) { const x = (i * 37.123) % 4800 - 400, z = (i * 91.77) % 4800 - 400; mix(fbm(x / 300, z / 300, 3)); mix(noise2(x / 50, z / 50)); }
  return [h.toString(16).padStart(8, '0'), n];
}
setHillRoad(false);
const [hex, n] = hashAll();
t(hex === GOLD, `הגובה זהה לגרסה המקורית (גיבוב ${hex}, צפוי ${GOLD}, ${n} ערכים)`);
{
  let out = 0, moved = 0;
  for (let z = -400; z <= 4400; z += 7.3) for (let x = -400; x <= 4400; x += 7.3) {
    setHillRoad(false); const a = heightAt(x, z); setHillRoad(true); const b = heightAt(x, z);
    if (a !== b) { moved++; if (x < 3150 || x > 3720 || z < 530 || z > 1040) out++; }
  }
  t(moved > 200 && !out, `היישור של דרך הגבעה מזיז רק את סביבתה (${moved} נקודות, ${out} מחוץ לה)`);
}
console.log(`\n${ok}/${ok + bad} עברו`);
process.exit(bad ? 1 : 0);
