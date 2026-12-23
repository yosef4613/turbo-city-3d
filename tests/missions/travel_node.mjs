#!/usr/bin/env node
// בדיקת הדיבור בנסיעה בלי דפדפן: src/systems/missions/travel.js (התזמון) ו-comms.js (התור, הקטיעה והחזרה), עם שמע ונהיגה מדומים.
//  א) התוכנית: שאלה ותשובה צמודות, ויתור על optional קודם, שמירה על keep.
//  ב) נסיעות של 200/800/3000 מ' בכמה מהירויות: הפסקות 0.35–6 שנ', הסדר נשמר, מסיימים לפני ההגעה, ולא מחכים אחריה מעל 6 שנ'.
//  ג) עצירה באמצע · תאונה (חזקה / קלה / רצופה) · יציאה וחזרה · משטרה · שורת חיבור.
//  ד) שורות אירוע: סדר ותפוגה · ביטול · שורה בלי הקלטה · שדה hold · התנהגות קיימת (play, skip, hold, מצב fast).
//  ה) הנתונים: durations.json מול index.json, וכל שורות הנסיעה של הסיפור עצמו.
// שימוש: node tests/missions/travel_node.mjs [-v]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createComms } from '../../src/systems/missions/comms.js';
import { TRAVEL, gapRange, lineSec, planTravel, sayHow, isHardHit } from '../../src/systems/missions/travel.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const J = (p) => JSON.parse(fs.readFileSync(path.join(ROOT, p), 'utf8'));
const V = process.argv.includes('-v');
let pass = 0, bad = 0;
const ok = (name, cond, info = '') => { if (cond) pass++; else bad++; if (!cond || V) console.log(`${cond ? '✓' : '✗'} ${name}${info !== '' ? ' — ' + info : ''}`); };
const near = (a, b, e) => Math.abs(a - b) <= e;
const DT = 1 / 60;

// ---------- עולם מדומה ----------
// recs: {id: שניות}. קול מוקלט נמשך כמו ההקלטה; בלי הקלטה — לפי הטקסט. delay — הטעינה מתעכבת
function world({ recs = {}, fast = false, delay = 0, hold } = {}) {
  const W = { t: 0, vid: 'car', rem: 1000, v: 0, log: [], said: [], stops: [], msgs: [], voice: null, n: 0 };
  const audio = {
    say(who, text, o) { const v = { id: 'v' + ++W.n, line: o.lineId, at: W.t + delay, dur: recs[o.lineId] || 0.9 + text.length * 0.06, on: false }; W.voice = v; W.said.push({ id: o.lineId, ask: W.t, hold: o.hold, kind: o.kind }); if (!delay) startV(v); return v.id; },
    stopVoice(id) { if (W.voice && W.voice.id === id) { const v = W.voice; W.voice = null; W.stops.push({ id: v.line, t: W.t }); mark(v, true); W.C.event('audio:voice-end', { id }); } },
    ticker() {},
  };
  const ui = { phoneMessage: (w, text, o) => W.msgs.push({ id: o.lineId, app: o.app, t: W.t }), toast() {} };
  function startV(v) { v.on = true; v.t0 = W.t; W.log.push({ id: v.line, a: W.t, b: null, cut: false }); W.C.event('audio:voice-start', { id: v.id, duration: v.dur }); }
  function mark(v, cut) { const l = W.log.findLast((x) => x.id === v.line); if (l && l.b == null) { l.b = W.t; l.cut = cut; } }
  W.C = createComms({ api: (id) => (id === 'audio' ? audio : ui), chars: new Map(), fast, dur: (id) => recs[id], vid: () => W.vid, hold });
  W.step = () => {
    W.t += DT;
    W.rem = Math.max(0, W.rem - W.v * DT);
    const v = W.voice;
    if (v && !v.on && W.t >= v.at) startV(v);
    else if (v && v.on && W.t - v.t0 >= v.dur) { W.voice = null; mark(v, false); W.C.event('audio:voice-end', { id: v.id }); }
    W.C.tick(DT);
  };
  W.run = (sec, each) => { const end = W.t + sec; while (W.t < end) { W.step(); if (each && each() === true) return true; } return false; };
  W.travel = (group, o = {}) => W.C.playTravel(group, { owner: 'm', remaining: () => W.rem, speed: () => W.v, ...o });
  W.hit = (impulse, o = {}) => W.C.event('vehicle:collision', { vid: 'car', other: 'building', impulse, ...o });
  W.ids = () => W.log.map((l) => l.id).join(' ');
  W.gaps = () => W.log.slice(1).map((l, i) => l.a - W.log[i].b);
  return W;
}
const L = (id, char, text, o = {}) => ({ id, char, text, ...o });
const TALK = [
  L('a1', 'zeev', 'הגז מימין, הבלם משמאל, ובאמצע סבלנות.'),
  L('a2', 'zeev', 'תסתכל שמאלה, זה המגדלור.'),
  L('a3', 'yosef', 'למה לא מתקנים אותו?'),
  L('a4', 'zeev', 'כולם אומרים בשנה הבאה.'),
  L('a5', 'zeev', 'תדליק את הרדיו.', { optional: true }),
  L('a6', 'zeev', 'בפנייה הבאה ימינה.', { keep: true }),
];
const REC = { a1: 5, a2: 5, a3: 2, a4: 4, a5: 3, a6: 3 };
// נסיעה עד ההגעה (המנוע קורא arrive), ואז עד שלא מחכים
function drive(W, m, v, o = {}) {
  W.rem = m; W.v = v;
  let done = 0; W.travel({ kind: 'scene', lines: o.lines || TALK }, { onDone: () => done++, ...o.opts });
  W.run(o.max || 900, () => { if (o.each) o.each(); return W.rem <= 0; });
  const at = W.t;
  W.C.arrive('m');
  let free = null;
  W.run(30, () => { if (free == null && !W.C.busy('m')) free = W.t - at; return free != null && !W.voice && !W.C.busy(); });
  return { at, free, done, end: W.log.length ? W.log.at(-1).b : 0 };
}

// ---------- א) התוכנית ----------
{
  const P = (lines, eta, prev = null, kind) => planTravel({ lines: lines.map((line) => ({ line, sec: REC[line.id] })), prev, eta, kind });
  ok('א: השורה הראשונה — מיד', P(TALK, 200).gap === 0);
  ok('א: אותו דובר והרבה זמן — 6 שנ׳', near(P(TALK.slice(1), 500, TALK[0]).gap, 6, 0.001));
  ok('א: תשובה לשאלה — צמודה גם כשיש הרבה זמן', P(TALK.slice(3), 500, TALK[2]).gap <= 0.6);
  ok('א: דובר מתחלף — עד 1.2 שנ׳', P(TALK.slice(2), 500, TALK[1]).gap <= 1.2);
  ok('א: שיחת טלפון — עד 1.3 שנ׳ (הכרטיס לא נסגר)', P(TALK.slice(1), 500, TALK[0], 'call').gap <= 1.3);
  ok('א: מעט זמן — 0.35', near(P(TALK.slice(1), 5, TALK[0]).gap, 0.35, 0.001));
  ok('א: לא ידוע כמה נשאר — הפסקה רגילה, בלי ויתור', near(P(TALK.slice(1), null, TALK[0]).gap, 1.4, 0.001) && !P(TALK, null).skip.length);
  ok('א: חסר מעט זמן — מוותרים רק על optional', P(TALK, 26).skip.join() === '4', P(TALK, 26).skip.join());
  ok('א: חסר הרבה זמן — keep נשארת', !P(TALK, 8).skip.includes(5) && P(TALK, 8).skip.length > 1, P(TALK, 8).skip.join());
  ok('א: בלי keep — שורות רגילות לא נזרקות מראש', !P(TALK.slice(0, 4), 5).skip.length);
  ok('א: תשובה לשאלה שנשאלה לא נזרקת', !P(TALK.slice(3), 3, TALK[2]).skip.includes(0));
  const r = gapRange(TALK[2], TALK[3]);
  ok('א: טווח תקין', r.min === TRAVEL.gapMin && r.max <= 0.6);
  ok('א: מכה חזקה / קלה / מדרכה', isHardHit({ impulse: 9 }) && !isHardHit({ impulse: 5 }) && !isHardHit({ impulse: 9, other: 'terrain' }));
  const say = { lines: [] }, on = { lines: [] };
  ok('א: sayHow', sayHow({ type: 'drive_to', say }, say) === 'travel' && sayHow({ type: 'deliver', onPickup: say, onMid: on }, say) === 'travel'
    && sayHow({ type: 'deliver', onMid: on }, on) === 'event' && sayHow({ type: 'race', say }, say) === null && sayHow({ type: 'talk' }, say) === null);
}

// ---------- ב) נסיעות ----------
const table = [];
for (const m of [200, 800, 3000]) for (const kmh of [30, 60, 110]) {
  const W = world({ recs: REC });
  const r = drive(W, m, kmh / 3.6);
  const name = `ב: ${m} מ׳ ב-${kmh} קמ״ש`;
  const ids = W.ids().split(' ');
  const gaps = W.gaps();
  table.push(`${name.slice(3)}: ${r.at.toFixed(0)} שנ׳ נסיעה · ${ids.join(' ')} · הפסקות ${gaps.map((g) => g.toFixed(1)).join(' ')} · סוף הדיבור ${(r.at - r.end).toFixed(1)} שנ׳ לפני ההגעה · שוחרר ${r.free.toFixed(1)} שנ׳ אחריה`);
  ok(name + ' — הסדר נשמר ובלי כפילויות', ids.join() === TALK.map((l) => l.id).filter((x) => ids.includes(x)).join(), W.ids());
  ok(name + ' — ההפסקות 0.35–6 שנ׳', gaps.every((g) => g >= 0.33 && g <= 6.1), gaps.map((g) => g.toFixed(2)).join(' '));
  ok(name + ' — שאלה ותשובה צמודות', !ids.includes('a4') || gaps[ids.indexOf('a4') - 1] <= 0.7);
  ok(name + ' — keep נשמעה', ids.includes('a6'), W.ids());
  ok(name + ' — אף שורה לא נחתכה', W.log.every((l) => !l.cut));
  ok(name + ' — אחרי ההגעה לא מחכים מעל 6 שנ׳', r.free <= 6.1, r.free);
  ok(name + ' — onDone פעם אחת', r.done === 1, r.done);
  if (r.at > 60) {
    ok(name + ' — הכול נאמר, ונגמר לפני ההגעה', ids.length === 6 && r.end <= r.at - 2, `${ids.length} · ${(r.at - r.end).toFixed(1)}`);
    ok(name + ' — הדיבור מתפזר (לא הכול בתחילה)', r.end - W.log[0].a > 22 + 8, (r.end - W.log[0].a).toFixed(1));
  }
}
{
  // ההגעה באמצע שורה רגילה: היא נגמרת, האמצע נזרק, keep ממשיכה
  const W = world({ recs: REC }); W.rem = 5000; W.v = 14;
  W.travel({ kind: 'scene', lines: TALK }); W.run(3); W.C.arrive('m'); W.run(20);
  ok('ב: הגיעו באמצע — השורה נגמרת, keep נשמעת, היתר נזרקות', W.ids() === 'a1 a6' && W.log.every((l) => !l.cut), W.ids());
  // שורה ארוכה מאוד בהגעה: לא מחכים לה מעל 6 שניות, והיא לא נחתכת
  const X = world({ recs: { b1: 15 } }); X.travel({ lines: [L('b1', 'zeev', 'שורה ארוכה מאוד')] }); X.run(1); X.C.arrive('m');
  X.run(5.5); const b5 = X.C.busy('m'); X.run(1); const b6 = X.C.busy('m'); X.run(12);
  ok('ב: שורה ארוכה — משחררים אחרי 6 שנ׳, והשורה נגמרת לבד', b5 && !b6 && !X.log[0].cut && near(X.log[0].b - X.log[0].a, 15, 0.1), JSON.stringify(X.log));
  // קטע חדש של אותה משימה מחליף את הקודם
  const Y = world({ recs: REC }); Y.rem = 5000; Y.v = 14; Y.travel({ lines: TALK.slice(0, 4) }); Y.run(1); Y.travel({ lines: [L('c1', 'rivi', 'קטע חדש')] }); Y.run(20);
  ok('ב: קטע נסיעה חדש מחליף את הקודם', Y.ids() === 'a1 c1', Y.ids());
}

// ---------- ג) עצירה, תאונה, יציאה, משטרה ----------
{
  const W = world({ recs: REC });
  const r = drive(W, 800, 14, { each: () => { W.v = W.t > 10 && W.t < 40 ? 0 : 14; } });
  ok('ג: עצירה של 30 שנ׳ באמצע — הכול נשמע, הפסקות עד 6 שנ׳', W.log.length === 6 && W.gaps().every((g) => g <= 6.1) && r.end < r.at, `${W.ids()} · ${W.gaps().map((g) => g.toFixed(1))}`);
}
{
  const W = world({ recs: REC }); W.rem = 3000; W.v = 14; W.travel({ lines: TALK });
  W.run(1.5); W.hit(12); const t0 = W.t;
  ok('ג: תאונה חזקה — הקול נעצר מיד', W.stops.length === 1 && W.stops[0].id === 'a1' && !W.voice);
  W.run(1); W.hit(5); W.run(60);
  ok('ג: שורה שנשמעה 30% חוזרת מההתחלה', W.ids().startsWith('a1 a1 a2'), W.ids());
  ok('ג: מחכים 2 שנ׳ מהמכה האחרונה (גם הקלה)', W.log[1].a - t0 >= 2.95 && W.log[1].a - t0 < 3.4, (W.log[1].a - t0).toFixed(2));
  ok('ג: הכול נשמע אחרי התאונה', W.log.length === 7, W.ids());
}
{
  const W = world({ recs: REC }); W.rem = 3000; W.v = 14; W.travel({ lines: TALK });
  W.run(4); W.hit(12); W.run(4);
  ok('ג: שורה שנשמעה 80% לא חוזרת — ממשיכים לבאה', W.ids() === 'a1 a2', W.ids());
  W.hit(12);
  ok('ג: מכה חזקה שנייה אחרי 4 שנ׳ — לא קוטעת שוב', W.stops.length === 1 && !!W.voice);
  W.run(9); W.hit(12, { vid: 'other' }); W.hit(5); W.hit(9, { other: 'terrain' });
  ok('ג: רכב אחר, מכה קלה ומדרכה — לא קוטעות', W.stops.length === 1);
}
{
  const W = world({ recs: REC }); W.rem = 3000; W.v = 14; W.travel({ lines: TALK });
  W.run(1.5); W.vid = null; W.v = 0; W.run(0.1);
  ok('ג: יציאה מהרכב — הקול נעצר', W.stops.length === 1);
  W.run(20);
  ok('ג: בחוץ — שקט', W.log.length === 1, W.ids());
  W.vid = 'car'; W.v = 14; const back = W.t; W.run(60);
  ok('ג: חזר לרכב — השורה חוזרת תוך כשנייה, והשיחה נגמרת', near(W.log[1].a - back, 0.8, 0.3) && W.ids().startsWith('a1 a1 a2') && W.log.length === 7, W.ids());
  const X = world({ recs: REC }); X.travel({ lines: TALK }); X.run(1.5); X.vid = null; X.run(5); X.C.arrive('m'); X.run(10);
  ok('ג: הגיעו ברגל אחרי יציאה — רק keep, ולא נתקעים', X.ids() === 'a1 a6' && !X.C.busy('m'), X.ids());
  const Y = world({ recs: REC }); Y.vid = null; Y.v = 3; Y.travel({ lines: TALK }, { foot: true }); Y.run(30);
  ok('ג: שלב ברגל — מדברים בלי רכב', Y.log.length > 3, Y.ids());
}
{
  const W = world({ recs: REC }); W.rem = 3000; W.v = 14; W.travel({ lines: TALK, resume: [L('r1', 'zeev', 'איפה היינו?'), { char: 'zeev', text: 'בלי מזהה' }] });
  W.run(1); W.C.event('police:wanted', { level: 1, prev: 0 }); W.run(6);
  ok('ג: משטרה — נעצר, ואז שורת החיבור מהנתונים והשורה מההתחלה', W.ids() === 'a1 r1 a1', W.ids());
  W.run(12); W.C.event('police:wanted', { level: 2, prev: 1 });
  ok('ג: כוכב נוסף — לא קוטע', W.stops.length === 1);
  W.C.interrupt('crash'); W.run(8);
  ok('ג: שורת חיבור — כל אחת פעם אחת, ובלי טקסט חסר מזהה', W.log.filter((l) => l.id === 'r1').length === 1 && W.log.every((l) => l.id));
}
{
  const W = world({ recs: REC, delay: 1.5 }); W.rem = 3000; W.v = 14; W.travel({ lines: TALK }); W.run(1); W.hit(12); W.run(6);
  ok('ג: תאונה בזמן שההקלטה עוד נטענת — השורה לא הולכת לאיבוד', W.ids() === 'a1', W.ids());
}

// ---------- ד) אירועים, ביטול, בלי הקלטה, התנהגות קיימת ----------
{
  const ev = (id) => ({ kind: 'scene', lines: [L(id, 'rivi', 'חצי זמן!')] });
  const W = world({ recs: { ...REC, e1: 2, e2: 2 } }); W.rem = 3000; W.v = 14; W.travel({ lines: TALK });
  W.run(2); W.C.play(ev('e1'), { owner: 'm', urgent: true }); W.run(14);
  ok('ד: שורת אירוע — אחרי הנוכחית ולפני שאר הנסיעה', W.ids().startsWith('a1 e1 a2') && !W.log[0].cut, W.ids());
  const X = world({ recs: { a1: 12, e1: 2, a2: 5 } }); X.rem = 3000; X.v = 14; X.travel({ lines: TALK.slice(0, 2) }); X.run(1);
  X.C.play(ev('e1'), { owner: 'm', urgent: true }); X.run(40);
  ok('ד: שורת אירוע שלא הספיקה תוך 8 שנ׳ — פגה', X.ids() === 'a1 a2', X.ids());
  const Y = world({ recs: { ...REC, e1: 2 } }); Y.travel({ lines: TALK.slice(0, 4) }); Y.run(2); Y.C.play(ev('e1'), { owner: 'm', urgent: true }); Y.C.arrive('m'); Y.run(10);
  ok('ד: הגיעו — לא אומרים "חצי זמן"', Y.ids() === 'a1', Y.ids());
  const Z = world({ recs: { ...REC, e1: 1 } }); Z.rem = 3000; Z.v = 14; Z.travel({ lines: TALK }); Z.run(1); Z.hit(12); Z.C.play(ev('e1'), { owner: 'm', urgent: true }); Z.run(6);
  ok('ד: תאונה + onDamage — הנזק נאמר מיד, ואז השורה חוזרת', Z.ids() === 'a1 e1 a1', Z.ids());
}
{
  const W = world({ recs: REC }); let done = 0; W.travel({ lines: TALK }, { onDone: () => done++ }); W.run(2); W.C.cancel('m'); W.run(10);
  ok('ד: ביטול — הקול נעצר, אין המשך ואין onDone', W.stops.length === 1 && W.log.length === 1 && !W.C.busy() && W.C.pending() === 0 && !done);
  W.C.play({ lines: [L('p1', 'rivi', 'שלום')] }, { owner: 'x' }); W.run(5);
  ok('ד: אחרי ביטול התור עובד', W.ids() === 'a1 p1', W.ids());
}
{
  const N = [L('n1', 'zeev', 'שורה בלי הקלטה, באורך סביר לגמרי.'), L('n2', 'yosef', 'גם אני.')];
  const W = world(); const r = drive(W, 800, 14, { lines: N });
  ok('ד: בלי הקלטה — לפי הטקסט, ונגמר', W.ids() === 'n1 n2' && r.free === W.t - r.at && near(lineSec(N[0]), 0.9 + N[0].text.length * 0.06, 0.8), W.ids());
  ok('ד: בלי מידע על המרחק — עובד', (() => { const X = world(); X.C.playTravel({ lines: N }, { owner: 'm' }); X.run(20); return X.ids() === 'n1 n2' && !X.C.busy(); })());
  // קול שאף פעם לא מודיע שנגמר (תקלה בשמע) — רשת הביטחון
  const D = world({ delay: 1e9 }); D.travel({ lines: N }); D.run(60);
  ok('ד: הקול לא ענה — רשת הביטחון ממשיכה', D.said.length === 2 && !D.C.busy(), D.said.length);
}
{
  const W = world({ recs: REC }); W.rem = 3000; W.v = 14; W.travel({ lines: TALK }); W.run(90);
  const g = W.gaps();
  ok('ד: hold — קרוב להפסקה שהייתה בפועל, 0 בשורה האחרונה', W.said.slice(0, -1).every((s, i) => near(s.hold, g[i], 1)) && W.said.at(-1).hold === 0, W.said.map((s, i) => s.hold + '/' + (g[i] || 0).toFixed(1)).join(' '));
}
{
  // התנהגות קיימת: תור רגיל לפי הסדר, 0.35 בין שורות ו-0.8 בין קבוצות, skip, hold, הודעות
  let held = false;
  const W = world({ recs: REC, hold: () => held }); let done = 0;
  W.C.play({ lines: TALK.slice(0, 2) }, { owner: 'x', onDone: () => done++ }); W.C.play({ kind: 'msg', lines: [L('m1', 'rivi', 'הודעה')] }, { owner: 'y' }); W.C.play({ lines: [TALK[2]] }, { owner: 'x' });
  ok('ד: busy / pending', W.C.busy('x') && W.C.busy('y') && !W.C.busy('z') && W.C.pending() === 4);
  W.run(1); ok('ד: current', W.C.current().id === 'a1'); ok('ד: skip', W.C.skip() && W.stops.length === 1);
  W.run(0.5); held = true; W.run(8); const n = W.log.length; W.run(5);
  ok('ד: hold — השורה הבאה מחכה', n === 2 && W.log.length === 2 && !W.msgs.length && done === 1, `${n}`);
  held = false; W.run(8);
  ok('ד: התור נגמר לפי הסדר, ו-interrupt לא נוגע בשורות רגילות', W.ids() === 'a1 a2 a3' && W.msgs.length === 1 && !W.C.busy());
  W.C.play({ lines: [TALK[0]] }, { owner: 'x' }); W.run(1); ok('ד: interrupt על שורה רגילה — כלום', !W.C.interrupt('crash') && !!W.voice);
  const F = world({ recs: REC, fast: true }); F.travel({ lines: TALK }); F.run(1.5); F.hit(20); F.C.arrive('m'); F.run(8);
  ok('ד: מצב fast — כל השורות, מהר, בלי קטיעות אירוע', F.ids() === TALK.map((l) => l.id).join(' ') && !F.C.busy(), F.ids());
  const Q = world({ recs: REC }); Q.rem = 5000; Q.v = 14; Q.travel({ lines: TALK.slice(0, 2) }); Q.C.play({ lines: [L('q', 'rivi', 'רגיל')] }, { owner: 'x' }); Q.run(30);
  ok('ד: קבוצה רגילה אחרי נסיעה — לא מחכה להפסקות ארוכות', Q.ids() === 'a1 a2 q' && Q.gaps()[0] < 0.5, Q.gaps().join(' '));
}

// ---------- ה) הנתונים ----------
{
  const dur = J('data/voices/durations.json'), idx = J('data/voices/index.json');
  const miss = Object.keys(idx).filter((k) => !(dur[k] > 0.1)), extra = Object.keys(dur).filter((k) => !idx[k]);
  ok('ה: לכל הקלטה יש אורך', !miss.length && !extra.length, `${miss.slice(0, 4)} ${extra.slice(0, 4)}`);
  let groups = 0;
  for (const f of fs.readdirSync(path.join(ROOT, 'data/story')).filter((x) => /^missions_ch\d+\.json$/.test(x))) for (const m of J('data/story/' + f).missions) for (const s of m.steps || []) for (const k of ['say', 'onPickup']) {
    const g = s[k];
    if (sayHow(s, g) !== 'travel' || g.kind === 'msg') continue;
    const lines = Array.isArray(g) ? g : g.lines || [g];
    if (!lines.length || !lines[0].id) continue;
    groups++;
    const W = world({ recs: dur });
    const r = drive(W, 1500, 14, { lines, opts: {} });
    const total = lines.reduce((a, l) => a + lineSec(l, (id) => dur[id]), 0);
    if (V) console.log(`   ${s.id} ${k}: ${lines.length} שורות, ${total.toFixed(0)} שנ׳ דיבור → נגמר ${(r.at - r.end).toFixed(0)} שנ׳ לפני ההגעה, הפסקות ${W.gaps().map((x) => x.toFixed(1)).join(' ')}`);
    ok(`ה: ${s.id}.${k} — 1.5 ק״מ: ${total < 90 ? 'הכול נשמע לפני ההגעה' : 'לא תוקע אחרי ההגעה'}`, r.free <= 6.1 && (total >= 90 || (W.log.length === lines.length && r.end < r.at)), `${W.ids()} · ${total.toFixed(0)} שנ׳`);
  }
  ok('ה: נמצאו שורות נסיעה בסיפור', groups > 10, groups);
}

console.log('\n' + table.join('\n'));
console.log(`\n${pass}/${pass + bad} עברו`);
process.exit(bad ? 1 : 0);
