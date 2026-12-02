#!/usr/bin/env node
// [סבב 7, סוכן A — פרק 2] זמן אמת (?test&run&keys): הלולאה של המשחק רצה לבד (requestAnimationFrame, dt משתנה),
// המקלדת אמיתית, והנהג מחליט כל ~100 מ"ש אמת. בודקים ש-m06 (המירוץ מול שוקי) ו-m08 (הקפה, יעד 95 שנ') מתנהגים כמו
// בבוט הדטרמיניסטי: זמן המשחק, זמן אמת, כמה צעדי סימולציה בכל פריים (fps) — ב-SwiftShader הכול איטי, אבל השאלה
// היא אם הפיזיקה והשעון של המשימה עקביים כשהפריימים לא קבועים.
// קיצורי __TC3D רק כדי להגיע: פרק 1 בכוח, M.start(…, {from}) והרכב ליד קו הזינוק.
// שימוש: node tests/chapters/ch2/play/realtime.mjs [--which=m08,m06] [--style=reasonable] [--ms=100]
import { launch, toChapter2, STYLES, writeJson } from './lib.mjs';
import { courses } from './course.mjs';

const argv = process.argv.slice(2);
const arg = (k, d) => (argv.find((a) => a.startsWith('--' + k + '=')) || '').slice(k.length + 3) || d;
const WHICH = arg('which', 'm08,m06').split(',');
const STYLE = arg('style', 'reasonable');
const MS = +arg('ms', 100);
const CS = courses();
const out = {};
const G = await launch({ q: '?test&run&keys&nosave', w: 320, h: 180 });
const vid = await toChapter2(G);
for (const id of WHICH) {
  const C = CS[id];
  const from = id === 'm06' ? 2 : 3;
  await G.ev(([id, from]) => { const M = window.__TC3D.api('missions'); if (M.active()) M.abort(); if (id === 'm08') { M.start('m06', { force: true }); M.complete(); M.start('m07', { force: true }); M.complete(); } M.start(id, { force: true, from }); }, [id, from]);
  const h = C.start.heading, bx = C.start.x - Math.sin(h) * 40, bz = C.start.z + Math.cos(h) * 40;
  await G.ev(([vid, x, z, h]) => { const V = window.__TC3D.api('vehicles'); V.teleport(vid, { x, z, heading: h }); V.repair(vid); }, [vid, bx, bz, h]);
  await G.page.waitForTimeout(3000);
  await G.drive([[bx, bz], [C.start.x, C.start.z]], STYLES.careful, { stopShort: 1, realtime: MS, max: 60 * 60 });
  // מחכים לזינוק (ספירה של 3 שנ' משחק)
  let s;
  const w0 = Date.now();
  for (let k = 0; k < 200; k++) { s = await G.st(); if (s.a && s.a.phase === 'run') break; await G.page.waitForTimeout(250); }
  await G.events();
  const t0 = s.tick, wall0 = Date.now();
  const d = await G.drive(C.path, STYLES[STYLE], { race: true, realtime: MS, max: 60 * 300 });
  await G.page.waitForTimeout(1500);
  s = await G.st();
  const evs = await G.events();
  const fin = evs.find((e) => e.type === 'race:finished');
  const res = evs.find((e) => e.type === 'mission:completed' || e.type === 'mission:failed');
  const game = (s.tick - t0) / 60, wall = (Date.now() - wall0) / 1000;
  out[id] = { style: STYLE, time: fin ? fin.p.time : null, place: fin ? fin.p.place : null, result: res ? res.type + (res.p.reason ? ':' + res.p.reason : '') : 'none', gameS: +game.toFixed(1), wallS: +wall.toFixed(1), ratio: +(game / wall).toFixed(2), fps: await G.ev(() => window.__TC3D.fps()), maxK: d.maxK, countdownWall: +((wall0 - w0) / 1000).toFixed(1) };
  console.log(`${id} בזמן אמת (${STYLE}): ${out[id].time ?? '—'} שנ' משחק, מקום ${out[id].place ?? '—'} → ${out[id].result} · ${out[id].wallS} שנ' אמת (משחק/אמת ${out[id].ratio}, ${out[id].fps} fps), שיא ${d.maxK} קמ"ש`);
}
writeJson('realtime.json', out);
console.log('שגיאות:', G.errors.slice(0, 3));
await G.close();
