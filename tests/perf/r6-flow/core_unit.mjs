#!/usr/bin/env node
// בדיקות יחידה (r6-flow) לליבה — בלי דפדפן: תקרת העבודה הדחויה (core/idle.js), מדד הזרימה והצעדים בלולאה
// (core/loop.js, עם requestAnimationFrame מדומה), וה-api המהיר של המערכות (בלי הקצאה בכל קריאה).
// node tests/perf/r6-flow/core_unit.mjs
import { createIdle, SLICE_MS } from '../../../src/core/idle.js';
import { createLoop, STEP } from '../../../src/core/loop.js';
import { createSystems } from '../../../src/core/systems.js';

let pass = 0, fail = 0;
const ok = (c, name, extra = '') => { if (c) { pass++; console.log('✓', name, extra); } else { fail++; console.log('✗', name, extra); } };

// ---- idle: עבודה של 0.4 מ"ש × 50 — בכל פריים לכל היותר ~SLICE_MS ----
{
  let clock = 0;
  const idle = createIdle({ now: () => clock });
  for (let i = 0; i < 50; i++) idle.defer(() => { clock += 0.4; }, { key: 'j' + i, maxWaitMs: 1e9 });
  let frames = 0, maxPer = 0;
  while (idle.pending && frames < 100) {
    const f0 = clock; idle.run(clock); maxPer = Math.max(maxPer, clock - f0); frames++; clock += 16;
  }
  ok(idle.pending === 0, 'idle: כל העבודה רצה', `(${frames} פריימים)`);
  ok(maxPer <= SLICE_MS + 0.4 + 1e-9, 'idle: לכל היותר ~2 מ"ש לפריים', `(מרבי ${maxPer.toFixed(2)})`);
  // משימה שחיכתה יותר מדי — רצה גם בפריים "מלא"
  const idle2 = createIdle({ now: () => clock });
  idle2.defer(() => { clock += 0.2; }, { key: 'late', maxWaitMs: 5 });
  clock += 10;
  idle2.run(clock - 20); // הפריים כבר "נגמר" (התחיל לפני 20 מ"ש)
  ok(idle2.pending === 0 && idle2.stats.forced === 1, 'idle: משימה מורעבת רצה בכוח');
  // משימה ארוכה מהתקרה נרשמת ב-slow
  const idle3 = createIdle({ now: () => clock });
  idle3.defer(() => { clock += 5; }, { key: 'heavy' });
  idle3.run(clock);
  ok(idle3.stats.slow === 'heavy' && idle3.stats.over === 1, 'idle: משימה כבדה מזוהה', `(${idle3.stats.slowMs} מ"ש)`);
}

// ---- loop: rAF מדומה ב-45 fps — צעדים 1/2 לסירוגין, alpha בטווח, ומדד הזרימה ----
{
  const rafQ = [];
  globalThis.requestAnimationFrame = (fn) => { rafQ.push(fn); return rafQ.length; };
  globalThis.cancelAnimationFrame = () => {};
  let steps = 0, frames = 0, alphaOk = true;
  const stepCounts = [];
  let lastSteps = 0;
  const lefts = [];
  const loop = createLoop({
    update() { steps++; lefts.push(loop.stats.stepLeft); },
    frame(alpha) { frames++; if (!(alpha >= 0 && alpha < 1)) alphaOk = false; stepCounts.push(steps - lastSteps); lastSteps = steps; },
  });
  loop.start();
  let t = 1000;
  const dts = [];
  for (let i = 0; i < 450; i++) dts.push(i % 50 === 25 ? 80 : 1000 / 45); // קפיצה של 80 מ"ש כל 50 פריימים
  for (const dt of dts) { const fn = rafQ.shift(); t += dt; fn(t); }
  const simT = steps * STEP, realT = dts.slice(1).reduce((a, b) => a + b, 0) / 1000;
  ok(Math.abs(simT - realT) < 2 * STEP, 'loop: זמן הסימולציה עוקב אחרי הזמן האמיתי', `(${simT.toFixed(3)} / ${realT.toFixed(3)})`);
  ok(alphaOk, 'loop: alpha תמיד בין 0 ל-1');
  const normal = stepCounts.slice(2, 20);
  ok(normal.every((n) => n === 1 || n === 2), 'loop: 1–2 צעדים לפריים ב-45 fps', `(${normal.join('')})`);
  // צעד השלמה (clock.catchUp): בפריים עם 2 צעדים — הראשון "נשאר עוד 1", האחרון 0; אחרי קפיצה של 80 מ"ש — 4,3,2,1,0
  ok(lefts.slice(0, 25).every((x) => x === 0 || x === 1) && lefts.includes(1) && lefts.join('').includes('43210'), 'loop: stepLeft (צעדי השלמה)', `(${lefts.slice(30, 50).join('')})`);
  const f = loop.flow();
  ok(f.frames === 449 && f.over50 === 9 && f.over33 === 9, 'loop: flow סופר פריימים חריגים', JSON.stringify({ frames: f.frames, over33: f.over33, over50: f.over50 }));
  ok(Math.abs(f.p50 - 22.2) < 0.2 && Math.abs(f.p99 - 80) < 0.5, 'loop: אחוזונים', `(p50 ${f.p50}, p95 ${f.p95}, p99 ${f.p99}, max ${f.max})`);
  loop.flowReset();
  ok(loop.flow().frames === 0, 'loop: flowReset מאפס');
  loop.stop();
}

// ---- systems: ctx.api(id) בלי הקצאה, ובלי איטרטור בכל צעד ----
{
  const registry = [
    { id: 'a', needs: [], primary: () => ({ id: 'a', needs: [], init() {}, update() {}, frame() {}, api: { f: (x) => x + 1 } }) },
    { id: 'b', needs: ['a'], primary: () => ({ id: 'b', needs: ['a'], late: true, init() {}, frame() { order.push('b'); }, api: {} }) },
    { id: 'c', needs: ['a'], primary: () => ({ id: 'c', needs: ['a'], init() {}, frame() { order.push('c'); }, api: {} }) },
  ];
  const order = [];
  const bus = { on() {}, off() {}, emit() {}, offOwner() {} };
  const S = createSystems({ registry, bus, makeCtx: (e, x) => ({ id: e.id, api: x.api }), params: new URLSearchParams('') });
  await S.initAll();
  const A = S.api('a');
  ok(A === S.api('a') && A.f(1) === 2, 'systems: החזית קבועה וה-api עובד');
  S.frame(0, STEP);
  ok(order.join('') === 'cb', 'systems: מערכת late מצוירת אחרי האחרות', order.join(''));
  if (typeof gc === 'function') {
    for (let i = 0; i < 1e5; i++) S.api('a');
    gc(); const m0 = process.memoryUsage().heapUsed;
    for (let i = 0; i < 1e6; i++) S.api('a');
    const per = (process.memoryUsage().heapUsed - m0) / 1e6;
    ok(per < 4, 'systems: api(id) בלי הקצאה', `(${per.toFixed(2)} בתים לקריאה)`);
  }
}

console.log(`\n${pass}/${pass + fail} עברו`);
process.exit(fail ? 1 : 0);
