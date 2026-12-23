#!/usr/bin/env node
// בריאות השמע (src/systems/audio/health.js) — בלי דפדפן, שעון מדומה: node tests/audio/health.mjs
import { createHealth } from '../../src/systems/audio/health.js';
let bad = 0; const ok = (n, c, i = '') => { console.log(`${c ? '✓' : '✗'} ${n}${i ? ' — ' + i : ''}`); if (!c) bad++; };
let now = 0; Object.defineProperty(globalThis, 'performance', { value: { now: () => now }, configurable: true });
const timers = []; globalThis.setTimeout = (f, ms) => { timers.push([now + ms, f]); return timers.length; };
globalThis.document = { hidden: false };
function fakeAc() { const L = {}; return { state: 'running', baseLatency: 0.04, outputLatency: 0.05, resumes: 0, playbackStats: { underrunEvents: 0, underrunDuration: 0 }, addEventListener: (t, f) => { L[t] = f; }, resume() { this.resumes++; if (!this.stuck) this.go('running'); return Promise.resolve(); }, go(s) { this.state = s; L.statechange(); }, fire: (t) => L[t]({}) }; }
const run = (H, ms) => { for (const e = now + ms; now < e;) { now += 100; for (let i = timers.length - 1; i >= 0; i--) if (timers[i][0] <= now) timers.splice(i, 1)[0][1](); H.tick(); } };
const store = {}, mk = () => { const lv = []; const H = createHealth({ store: { get: (k) => store[k], set: (k, v) => { store[k] = v; } }, warn: (e) => ok('warn', false, String(e)), emit() {}, apply: (n) => lv.push(n) }); return { H, lv }; };

{ const { H, lv } = mk(), ac = fakeAc(); H.attach(ac); const h0 = H.hint(); run(H, 5000);
  ok('נקי — רמה 0', lv.length === 0);
  ac.playbackStats.underrunEvents = 4; run(H, 1100); ok('ריקון — יורדים רמה תוך שנייה', lv.join() === '1', lv.join());
  run(H, 15000); ok('עוד לא עולים אחרי 15 שנ׳', lv.join() === '1'); run(H, 7000); ok('20 שנ׳ נקיות — חוזרים', lv.join() === '1,0', lv.join());
  for (let i = 0; i < 6; i++) { ac.playbackStats.underrunEvents += 3; run(H, 1100); } ok('ריקון מתמשך — עד רמה 3, לא מעבר', H.state().level === 3, lv.join());
  run(H, 25000); ok('אחרי ירידות חוזרות — ההמתנה לעלייה ארוכה יותר', H.state().level === 3);
  run(H, 900000); ok('בסוף חוזרים לרמה 0', H.state().level === 0, lv.join());
  const B = mk(); ok('הביקור הבא — מאגר גדול יותר', B.H.hint() !== h0 && B.H.hint() > h0, `${h0} → ${B.H.hint()}`); }
{ const { H } = mk(), ac = fakeAc(); H.attach(ac); run(H, 2000);
  ac.go('interrupted'); run(H, 1000); ok('interrupted — חוזר לבד תוך שנייה', ac.state === 'running' && ac.resumes === 1);
  ac.stuck = true; ac.fire('error'); ac.go('suspended'); run(H, 9000); const n = ac.resumes; ok('ההתקן עוד לא חזר — מנסים שוב, לא בלי הפסקה', n >= 4 && n <= 8, `${n} ניסיונות ב-9 שנ׳`);
  ac.stuck = false; run(H, 3000); ok('ההתקן חזר — השמע חזר', ac.state === 'running');
  document.hidden = true; const m = ac.resumes; ac.go('suspended'); run(H, 10000); ok('חלון מוסתר — נשארים בהשהיה', ac.state === 'suspended' && ac.resumes === m);
  document.hidden = false; H.wake(); ok('חזרה לחלון — מיד', ac.state === 'running'); }
{ const { H, lv } = mk(), ac = fakeAc(); delete ac.playbackStats; H.attach(ac); run(H, 5000); ok('בלי playbackStats — לא נופל', lv.length === 0 && H.state().measured === false); }
console.log(bad ? `${bad} נכשלו` : 'הכול עבר'); process.exit(bad ? 1 : 0);
