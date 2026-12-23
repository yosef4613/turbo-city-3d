#!/usr/bin/env node
// הכללים של "מי קוטע את מי" (סבב 4, מכונה 43) — בלי דפדפן, בשעון מדומה (שנייה אחת): voices.js, seq.js, stream.js.
// שימוש: node tests/audio/flow_rules.mjs
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const res = []; const ok = (n, c, i = '') => { res.push(!!c); console.log(`${c ? '✓' : '✗'} ${n}${i ? ' — ' + i : ''}`); };
const vite = await createServer({ root: ROOT, logLevel: 'error', server: { middlewareMode: true, hmr: false, ws: false }, optimizeDeps: { noDiscovery: true } });
const { createVoices, pausePoint } = await vite.ssrLoadModule('/src/systems/audio/voices.js');
const { createSeq } = await vite.ssrLoadModule('/src/systems/audio/seq.js');
const { createStream, DUCK } = await vite.ssrLoadModule('/src/systems/audio/stream.js');

/* הקלטה מדומה: משפטים של 2 שנ׳ (מילים של 0.4 שנ׳ עם 50 מ"ש ביניהן), 0.3 שנ׳ שקט בין משפטים */
const SR = 8000;
function speech(sec) {
  const d = new Float32Array(sec * SR);
  for (let i = 0; i < d.length; i++) { const t = (i / SR) % 2.3; d[i] = t < 2 && (t % 0.45) < 0.4 ? 0.3 * Math.sin(i * 0.7) : 0; }
  return { sampleRate: SR, duration: sec, getChannelData: () => d };
}
/* הקשר שמע מדומה: שעון ידני, מקורות שנגמרים בזמן */
function fakeAc() {
  const ac = { currentTime: 0, state: 'running', live: new Set() };
  const param = () => ({ value: 1, setTargetAtTime() {}, setValueAtTime() {}, linearRampToValueAtTime() {} });
  ac.createGain = () => ({ gain: param(), connect() {}, disconnect() {} });
  ac.createBufferSource = () => { const s = { connect() {}, disconnect() {}, start(at, off) { s.at = at; s.off = off || 0; s.end = at + s.buffer.duration - s.off; ac.live.add(s); }, stop(t) { s.end = Math.min(s.end, Math.max(t, ac.currentTime)); s.stopped = true; } }; return s; };
  ac.go = (dt) => { ac.currentTime += dt; for (const s of [...ac.live]) if (ac.currentTime >= s.end) { ac.live.delete(s); if (s.onended) s.onended(); } };
  return ac;
}
function world() {
  const ac = fakeAc(), W = { ac, ev: [], duck: [], max: 0 };
  W.v = createVoices({ emit: (t, p) => { const e = { t: ac.currentTime, type: t.slice(12), ...p }; W.ev.push(e); if (W.on) queueMicrotask(() => W.on(e)); }, data: { json: async () => null }, ac: () => ac, out: () => ({}), onSpeak: (on) => W.duck.push([Math.round(ac.currentTime * 10) / 10, on]) });
  W.run = (sec) => { for (let i = 0; i < sec * 50; i++) { ac.go(0.02); if (i % 5 === 0) { W.v.update(0.1); W.v.tick(); } W.max = Math.max(W.max, ac.live.size); W.full = Math.max(W.full || 0, [...ac.live].filter((s) => !s.stopped || ac.currentTime < s.end - 0.2).length); } };
  W.rad = (sec, o) => W.v.say({ char: 'mordechai', text: 'א' }, null, { channel: 'radio', buf: speech(sec), ...o });
  W.dlg = (sec) => W.v.say({ char: 'rivi', text: 'ב' }, null, { buf: speech(sec) });
  return W;
}
const gapAt = (t) => { const x = t % 2.3; return x >= 1.99 && x <= 2.31; };

{ const b = speech(20), p = pausePoint(b, 0.7, 3, 'sentence'), w = pausePoint(b, 0.7, 0.6, 'word'), e = pausePoint(b, 18, 3, 'sentence');
  ok('נקודת עצירה: סוף המשפט (עד 3 שנ׳), ממשיכים מהמשפט הבא', p.kind === 'sentence' && gapAt(p.at) && p.resume > p.at && p.resume <= 2.3, JSON.stringify(p));
  ok('נקודת עצירה: "מילה" — בין מילים, עד 0.6 שנ׳', w.kind === 'word' && w.at - 0.7 <= 0.62 && (w.at % 0.45) >= 0.39, JSON.stringify(w));
  ok('ההקלטה נגמרת תוך 3 שנ׳ — נותנים לה להיגמר', e.kind === 'end'); }
{ const W = world(), r = W.rad(40); W.run(5); const d = W.dlg(4); W.run(20);
  const ds = W.ev.find((e) => e.type === 'start' && e.id === d), de = W.ev.find((e) => e.type === 'end' && e.id === d);
  const hold = W.v.flow().find((f) => f.k === 'hold'), back = W.v.flow().find((f) => f.k === 'resume');
  ok('שיחה מחכה לסוף המשפט של השדרן (עד 3 שנ׳)', ds && ds.t > 5 && ds.t < 8.4 && hold && gapAt(hold.at), `${ds && ds.t.toFixed(1)} · ${JSON.stringify(hold)}`);
  ok('אף פעם לא שני דוברים יחד', W.max === 1, String(W.max));
  ok('השדרן ממשיך אחרי השיחה, מתחילת המשפט הבא, בלי voice-end באמצע', back && back.at >= hold.at && back.at - hold.at < 0.4 && de && !W.ev.some((e) => e.type === 'end' && e.id === r) && W.v.alive(r), JSON.stringify(back)); }
{ const W = world(); W.rad(60); W.run(3); for (let i = 0; i < 4; i++) { const d = W.dlg(3); while (W.v.alive(d)) W.run(0.1); W.run(0.6); } W.run(5);
  const f = W.v.flow();
  ok('שיחה של 4 שורות: הרדיו נעצר וחוזר פעם אחת (לא בין שורה לשורה)', f.filter((x) => x.k === 'hold').length === 1 && f.filter((x) => x.k === 'resume').length === 1, f.map((x) => x.k).join(','));
  ok('המוזיקה יורדת פעם אחת לכל השיחה (לא עולה ויורדת בין שורות)', W.duck.length === 1, JSON.stringify(W.duck)); }
{ const W = world(); W.rad(60); W.run(3); const d = W.v.say({ char: 'rivi', text: 'ב' }, null, { buf: speech(3), hold: 5 }); while (W.v.alive(d)) W.run(0.1); W.run(4.5); W.dlg(2); W.run(8);
  const f = W.v.flow(); ok('hold: הפסקה של 4.5 שנ׳ בין שורות משימה — הרדיו לא חוזר באמצע', f.filter((x) => x.k === 'resume').length === 1 && W.duck.length === 1, f.map((x) => x.k).join(',')); }
{ const W = world(), a = W.rad(30); W.run(4); const b = W.rad(3); W.run(8);
  const A = W.ev.find((e) => e.type === 'end' && e.id === a), B = W.ev.find((e) => e.type === 'start' && e.id === b);
  ok('קול רדיו חדש מחכה שהקודם יסיים משפט', A && A.cut === 'sentence' && A.why === 'replaced' && B.t >= A.t - 0.05 && W.max === 1, JSON.stringify(A)); }
{ const W = world(), end = [];
  const q = createSeq({ audio: () => true, now: () => W.ac.currentTime, load: async (p) => speech(p.sec), est: () => 1, onEnd: (w) => end.push(w), busy: () => W.v.engaged(),
    say: (p, off) => W.v.say({ char: 'mordechai', text: 'א' }, null, { channel: 'radio', buf: p.buf, offset: off }), stopVoice: (id, how) => W.v.stop(id, how), alive: W.v.alive, at: W.v.at });
  W.on = (e) => { if (e.type === 'start') q.voiceStart(e.id, e.duration); else q.voiceEnd(e.id, e); };
  const pump = async (sec) => { for (let i = 0; i < sec * 4; i++) { W.run(0.25); q.tick(); for (let k = 0; k < 8; k++) await null; } };
  q.play([{ key: 'a', sec: 12 }, { key: 'b', sec: 6 }], 0, 0); await pump(5); q.pause('word'); const p1 = q.pos().t; await pump(6); q.resume(); await pump(1); const p2 = q.pos().t;
  ok('תוכנית: עצירה והמשך — מאותו משפט, בלי לדלג ובלי לחזור יותר ממשפט', p1 > 3 && p2 - p1 >= 0 && p2 - p1 < 1.6, `${p1} → ${p2}`);
  W.dlg(8); await pump(30);
  ok('תוכנית: שיחה באמצע — ממשיכה לבד ונגמרת כרגיל', end.join() === 'done' && W.max === 1, end.join() + ' · ' + W.max); }
{ const W = world(); const r = W.rad(30); W.run(3); W.ac.state = 'suspended'; const a = W.dlg(3), b = W.dlg(3); W.ac.state = 'running'; W.run(12);
  const st = W.ev.filter((e) => e.type === 'start').map((e) => e.id), en = W.ev.filter((e) => e.type === 'end').map((e) => e.id);
  ok('לשונית מוסתרת: שיחה שמגיעה כשהשמע מושהה — כל שורה פעם אחת, אף פעם לא שתיים יחד', st.join() === [r, a, b].join() && en.includes(a) && en.includes(b) && W.full === 1, st.join() + ' · ' + W.full); }
{ const W = world(); const call = () => W.v.say({ char: 'rivi', text: 'ב' }, null, { buf: speech(10), kind: 'call' });
  const d = W.dlg(3); while (W.v.alive(d)) W.run(0.1); const other = !W.v.speaking() && !W.v.inCall();
  const c = call(); while (W.v.alive(c)) W.run(0.1); W.run(0.4); const same = W.v.inCall(); W.run(3);
  ok('צלצול: שיחה חדשה אחרי דיבור אחר — מצלצלת; שורה נוספת באותה שיחה — לא; אחרי הפסקה — שוב מצלצלת', other && same && !W.v.inCall(), [other, same, W.v.inCall()].join()); }
{ let fails = 0; const s = createStream({ volume: () => 0.8, fake: 'ok', linger: 700, onFail: () => fails++, store: null });
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  s.open('x'); s.setAudible(true); await wait(800); const v1 = s.state(); s.setDuck(true, false); const v2 = s.state(); s.setDuck(false, false);
  s.setAudible(false); await wait(300); const v3 = s.state(); s.setAudible(true); const v4 = s.state(); s.setAudible(false); await wait(900); const v5 = s.state(); s.setAudible(true); await wait(600); const v6 = s.state(); s.close();
  ok('שידור חי: בדיבור המוזיקה נשמעת (0.25–0.35)', DUCK >= 0.25 && DUCK <= 0.35 && Math.abs(v2.vol / v1.vol - DUCK) < 0.01, `${v1.vol} → ${v2.vol}`);
  ok('שידור חי: יציאה קצרה — שקט אבל מחובר, חזרה מיד', v3.phase === 'play' && v3.vol === 0 && v4.vol === v1.vol && v4.plays === 1, JSON.stringify([v3.phase, v3.vol, v4.plays]));
  ok('שידור חי: אחרי הזמן — מתנתק, ובחזרה מתחבר', v5.phase === 'idle' && v6.phase === 'play' && v6.plays === 2 && !fails, JSON.stringify([v5.phase, v6.phase, v6.plays])); }
await vite.close();
console.log(`\n${res.filter(Boolean).length}/${res.length} עברו`);
process.exit(res.every(Boolean) ? 0 : 1);
