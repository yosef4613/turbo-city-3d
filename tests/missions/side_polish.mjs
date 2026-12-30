#!/usr/bin/env node
// סיפורי הצד — מה שנמצא בסבב 7 (r8-story-c): ממשיכים סיפור שנעצר איפה שעצרו; הדמות שהולכים אליה עומדת שם; הדלי ביד;
// סבא הולך עם יוסף; השלטים שנשארים — קריאים (לא חתוכים) ועומדים על רגליים; שלט אחר לכל החלטה.
//   node tests/missions/side_polish.mjs [--no-build] [--shots=dir]      (TC3D_DIST — הבנייה)
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { ROOT } from './world_node.mjs';
import { openGame } from './human/human.mjs';
const arg = (k) => (process.argv.find((a) => a.startsWith('--' + k + '=')) || '').split('=')[1] || null;
const DIST = path.resolve(process.env.TC3D_DIST || path.join(ROOT, 'dist'));
if (!process.argv.includes('--no-build')) { const b = spawnSync('npx', ['vite', 'build', '--logLevel', 'warn', '--outDir', DIST, '--emptyOutDir'], { cwd: ROOT, stdio: 'inherit' }); if (b.status) process.exit(1); }
let bad = 0; const ok = (n, c, i = '') => { if (!c) bad++; console.log(`${c ? '✓' : '✗'} ${n}${c || !i ? '' : ' — ' + i}`); };
const h = await openGame({ dist: DIST, shots: arg('shots'), params: '&tod=6&nomenu&nosave', quiet: true });
const A = () => h.ev(() => { const a = window.__TC3D.api('missions').active(), N = window.__TC3D.api('npc').get('ss_fish_saba'), p = window.__TC3D.api('player').position(); return { id: a && a.id, step: a && a.stepId, target: a && a.target, saba: N && { x: N.x, z: N.z }, p: { x: p.x, z: p.z } }; });
const tp = (x, z, hd = 0, n = 150) => h.ev(([x, z, hd, n]) => { const P = window.__TC3D.api('player'); if (P.vehicle()) P.exit(); window.__H.step(5); P.teleport(x, z, hd); window.__H.step(n); }, [x, z, hd, n]);
const until = async (step, max = 90) => { for (let i = 0; i < max; i++) { const q = await A(); if (!q.id || String(q.step).endsWith('.' + step)) return q; await h.tap('action'); await h.step(40); } return A(); };
const D = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const shot = async (n) => { if (h.shotsDir) { await h.real(0.6); await h.shot(n); } };
try {
  await h.skipTo('m06'); await h.step(300);
  await h.ev(() => { window.__TC3D.api('police').setEnabled(false); window.__TC3D.api('missions').setFlag('fish_morning_ready', true); window.__TC3D.setTime(6); window.__H.step(60); window.__TC3D.api('missions').start('ss_fish_morning', { force: true }); window.__H.step(60); });
  await tp(1236, 1047); await until('s1');
  await h.ev(() => { for (let i = 0; i < 40 && !/s2$/.test((window.__TC3D.api('missions').active() || {}).stepId); i++) { window.__TC3D.api('missions').trigger('skip'); window.__TC3D.api('fishing').land({ id: 'FS-LK-01', name: 'דג', size: 1, len: 50, kg: 2, value: 50, keep: true }, { water: 'pond' }); window.__H.step(30); } });
  ok('תפסו דג — עכשיו מראים לאליהו', /\.s2$/.test((await A()).step), JSON.stringify(await A()));
  // עצירה בשיחה: הסמן נשאר אצל אליהו, לא אצל סבא
  const stop = await h.ev(() => { const M = window.__TC3D.api('missions'); M.abort(); window.__H.step(90); const o = M.available().find((x) => x.id === 'ss_fish_morning'); return o && { at: o.at || { x: o.x, z: o.z } }; });
  ok('ממשיכים סיפור שנעצר איפה שעצרו', stop && D(stop.at, { x: 1236, z: 1045 }) < 12, JSON.stringify(stop));
  await h.ev(() => { window.__TC3D.api('missions').start('ss_fish_morning', { force: true }); window.__H.step(60); });
  let q = await until('s2b'); ok('אחרי השיחה מרימים את הדלי', /\.s2b$/.test(q.step), q.step);
  if (q.target) await h.walkTo(q.target, { near: 1.2, max: 1200 });
  q = await until('s3'); ok('הדלי נלקח', /\.s3$/.test(q.step), q.step); await shot('bucket_hand');
  await tp(1262, 1052, 0.3, 120); q = await A();
  ok('סבא עומד במקום עוד לפני שמגיעים אליו', !!q.saba && D(q.saba, { x: 1268, z: 1040 }) < 3 && /\.s3$/.test(q.step), JSON.stringify(q)); await shot('saba_waits');
  await h.walkTo({ x: 1268, z: 1042 }, { near: 1.5, max: 1500 });
  q = await until('s5'); ok('דיברו עם סבא', /\.s5$/.test(q.step), q.step);
  const saba0 = (await A()).saba; await h.walkTo({ x: 1250, z: 1044 }, { near: 2, max: 1500 }); await h.step(60); q = await A(); await shot('saba_walks');
  ok('סבא הולך עם יוסף', !!q.saba && D(q.saba, q.p) < 6 && !!saba0 && D(q.saba, saba0) > 5, JSON.stringify({ saba0, q }));
  await h.walkTo({ x: 1236.5, z: 1046 }, { near: 1.5, max: 1500 }); q = await until('s5b', 5);
  ok('ליד המים מניחים את הדלי', /\.s5b$/.test(q.step), q.step);
  if (q.target) await h.walkTo(q.target, { near: 1.2, max: 900 });
  q = await until('s6'); await h.step(60); await shot('choice');
  ok('ההחלטה, וסבא כאן', /\.s6$/.test(q.step) && !!q.saba && D(q.saba, q.p) < 7, JSON.stringify(q));
  // השלטים: בכל החלטה שלט, והכתב לא נוגע במסגרת
  await h.ev(() => { const M = window.__TC3D.api('missions'); M.abort(); M._doneForTest(['ss_fish_kitchen', 'ss_fish_morning', 'ss_fish_nissim']); M.setFlag('ss_fish_nissim.book', 'teach'); window.__TC3D.setTime(12); });
  const signs = [];
  for (const [k, v, x, z, name] of [['ss_fish_kitchen.yankel', 'quiet', 1343.4, 1834.6, 'מטבח, בלי שם'], ['ss_fish_kitchen.yankel', 'drive', 1343.4, 1834.6, 'מטבח, הסעה'], ['ss_fish_nissim.book', 'teach', 958, 1179, 'נסים']]) {
    await h.ev(([k, v]) => window.__TC3D.api('missions').setFlag(k, v), [k, v]);
    await tp(x === 958 ? x - 5 : x, x === 958 ? z : z - 5, x === 958 ? Math.PI / 2 : Math.PI, 260); await shot('sign_' + signs.length);
    const r = await h.ev(([x, z]) => {
      let best = null; const V = {};
      window.__TC3D.api('render').scene().traverse((o) => { if (!o.isMesh || !o.material || !o.material.map || !o.geometry || !o.geometry.attributes.position || o.geometry.attributes.position.count > 400 || !o.material.map.image || !o.material.map.image.getContext) return; o.updateWorldMatrix(true, false); if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere(); const e = o.geometry.boundingSphere.center.clone().applyMatrix4(o.matrixWorld), d = Math.hypot(e.x - x, e.z - z); /* מרכז הלוח: החלקים ממוזגים לרשת אחת (static_prop.js) */ if (d < 0.6 && !best) best = o; });
      if (!best) return null;
      const c = best.material.map.image, g = c.getContext('2d'), W = c.width, H = c.height, px = g.getImageData(0, 0, W, H).data, bg = [px[(30 * W + 30) * 4], px[(30 * W + 30) * 4 + 1], px[(30 * W + 30) * 4 + 2]];
      const ink = (x0, x1) => { let n = 0; for (let y = 24; y < H - 24; y++) for (let x = x0; x < x1; x++) { const i = (y * W + x) * 4; if (Math.abs(px[i] - bg[0]) + Math.abs(px[i + 1] - bg[1]) + Math.abs(px[i + 2] - bg[2]) > 90) n++; } return n; };
      let hash = 0; for (let i = 0; i < px.length; i += 52) hash = (hash * 31 + px[i]) | 0;
      return { edge: ink(15, 20) + ink(W - 20, W - 15), mid: ink(40, W - 40), hash };
    }, [x, z]);
    signs.push(r); ok(`השלט קריא ולא חתוך: ${name}`, r && r.mid > 200 && r.edge === 0, JSON.stringify(r));
  }
  ok('שלט אחר לכל החלטה במטבח', signs[0] && signs[1] && signs[0].hash !== signs[1].hash);
  ok('בלי שגיאות', !h.errors.length, h.errors.slice(0, 3).join(' | '));
} catch (e) { ok('הבדיקה רצה עד הסוף', false, e.stack); }
await h.close(); console.log(bad ? `✗ ${bad} נכשלו` : '✓ הכול עבר'); process.exit(bad ? 1 : 0);
