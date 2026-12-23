// הילוך איטי (core.setSimRate ← loop.setRate): קצב הסימולציה 1 → 0.35 → חוזר לבד, ואיפוס בהשהיה / כישלון / טעינה. בלי דפדפן.
// שימוש: node tests/core/simrate.mjs
import { createLoop, STEP } from '../../src/core/loop.js';
import createCore from '../../src/systems/core/fallback.js';

let cb = null, now = 1000, pass = 0, fail = 0;
globalThis.requestAnimationFrame = (f) => { cb = f; return 1; };
globalThis.cancelAnimationFrame = () => { cb = null; };
const ok = (name, c, info = '') => { if (c) pass++; else fail++; console.log(`${c ? '✓' : '✗'} ${name}${info !== '' ? ' — ' + info : ''}`); };

const alphas = [];
const loop = createLoop({ update() {}, frame(a) { alphas.push(a); } });
const on = new Map();
const core = createCore();
await core.init({ engine: { loop, setPaused() {} }, on: (t, f) => on.set(t, f), emit() {}, clock: {}, input: { pressed: () => false } });
const run = (sec) => { const t0 = loop.ticks; for (let i = 0; i < Math.round(sec * 60); i++) { now += 1000 / 60; cb(now); } return loop.ticks - t0; };
const near = (a, b, e = 3) => Math.abs(a - b) <= e;

loop.start();
run(0.5);
ok('קצב רגיל: 60 צעדים בשנייה', near(run(1), 60), loop.ticks);
core.api.setSimRate(0.35, 2);
alphas.length = 0;
const slow = run(1);
ok('0.35: ‏21 צעדים בשנייה', near(slow, 21, 1), slow);
ok('alpha בין 0 ל-1, ומתקדם בין הצעדים', alphas.every((a) => a >= 0 && a < 1) && new Set(alphas.map((a) => a.toFixed(2))).size > 10);
run(1.05);
ok('אחרי 2 שניות — חוזר לבד ל-1', core.api.simRate() === 1 && near(run(1), 60));
ok('גבולות: 0.01 → 0.2, ‏5 → 1, לא מספר → 1', core.api.setSimRate(0.01) === 0.2 && core.api.setSimRate(5) === 1 && core.api.setSimRate('x') === 1);
core.api.setSimRate(0.35, 60);
run(6.05);
ok('לכל היותר 6 שניות', core.api.simRate() === 1);
for (const ev of ['mission:failed', 'core:loaded', 'opening:newgame']) { core.api.setSimRate(0.35); on.get(ev)({}); ok(`${ev} — מיד 1`, core.api.simRate() === 1); }
core.api.setSimRate(0.35); core.api.pause(); ok('השהיה — מיד 1', core.api.simRate() === 1); core.api.resume();
loop.manual = true;
core.api.setSimRate(0.35);
const t0 = loop.ticks; loop.step(30);
ok('צעד ידני לא מושפע', loop.ticks - t0 === 30 && STEP === 1 / 60);
console.log(`\n${pass}/${pass + fail}`);
process.exit(fail ? 1 : 0);
