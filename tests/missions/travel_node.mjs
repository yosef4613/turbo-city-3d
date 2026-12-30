#!/usr/bin/env node
// בדיקת הדיבור בנסיעה בלי דפדפן: src/systems/missions/travel.js (התזמון) ו-comms.js (התור, הקטיעה והחזרה), עם שמע ונהיגה מדומים.
//  א) התוכנית: שאלה ותשובה צמודות, ויתור על optional קודם, שמירה על keep.
//  ב) נסיעות של 200/800/3000 מ' בכמה מהירויות: הפסקות 0.35–6 שנ', הסדר נשמר, מסיימים לפני ההגעה, ולא מחכים אחריה מעל 6 שנ'.
//  ג) עצירה באמצע · תאונה (חזקה / קלה / רצופה) · יציאה וחזרה · משטרה · שורת חיבור.
//  ד) שורות אירוע: סדר ותפוגה · ביטול · שורה בלי הקלטה · שדה hold · התנהגות קיימת (play, skip, hold, מצב fast).
//  ו) שורת סיפור בלי הקלטה (כתובית בלבד) · רשת הביטחון מתחילת הקול · שורות של שלב קודם (m09) · הממשק של audio (43): at/offset, voiceAlive, preload.
//  ז) תגובות (react) · clip · sayAt · noRing.
//  ה) הנתונים: durations.json מול index.json, וכל שורות הנסיעה של הסיפור עצמו.
// שימוש: node tests/missions/travel_node.mjs [-v]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createComms } from '../../src/systems/missions/comms.js';
import { TRAVEL, gapRange, lineSec, planTravel, sayHow, isHardHit, createSayAt } from '../../src/systems/missions/travel.js';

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

TRAVEL.gapTopic = TRAVEL.gapMax; // ההפסקות הארוכות בין נושאים נבדקות לבד בסוף (ח); כל השאר — בלי תוספת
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
  // (הבעלים, 30.12) מישהו בטלפון, ויוצאים מהרכב באמצע המשפט: הוא ממשיך, והשיחה נשמעת עד הסוף גם ברגל
  const Z = world({ recs: REC }); Z.rem = 3000; Z.v = 14; Z.travel({ kind: 'call', lines: TALK });
  Z.run(1.5); Z.vid = null; Z.v = 1.5; Z.run(60);
  ok('ג: טלפון, ויצאנו מהרכב — אף משפט לא נקטע והשיחה נגמרת ברגל', Z.stops.length === 0 && Z.ids() === 'a1 a2 a3 a4 a5 a6' && Z.log.every((l) => !l.cut), Z.ids());
  const Z2 = world({ recs: REC }); Z2.rem = 3000; Z2.v = 14; Z2.travel({ kind: 'call', lines: TALK }); Z2.run(6.2);
  Z2.vid = null; Z2.v = 0; Z2.run(3); Z2.vid = 'car'; Z2.v = 14; Z2.run(60);
  ok('ג: טלפון, יצאנו וחזרנו — כל שורה פעם אחת', Z2.stops.length === 0 && Z2.ids() === 'a1 a2 a3 a4 a5 a6', Z2.ids());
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

// ---------- ו) בסיס: בלי קול ממוחשב, רשת הביטחון, שלב קודם, הממשק של 43 ----------
// שמע מדומה כמו של מכונה 43: תור אחד, עצירה בדעיכה (voice-end אחרי 0.3 שנ' עם at/left/cut/why), offset, voiceAlive, preload
function world43(recs, o = {}) {
  const W = world({ recs, ...o.w });
  const Q = [], calls = { stop: [], preload: [], say: [], sub: [], phone: [] };
  let n = 0;
  const audio = {
    say(who, text, p) { const off = p.offset || 0; const v = { id: 'q' + ++n, line: p.lineId, dur: (recs[p.lineId] || 3) - off, off, on: false, fade: null }; calls.say.push({ ...p, t: W.t }); Q.push(v); return v.id; },
    stopVoice(id, how, why) { calls.stop.push({ id, how, why }); const v = Q.find((x) => x.id === id); if (v && !v.fade) { v.at = v.on ? Math.floor((v.off + W.t - v.t0)) : 0; v.fade = W.t + 0.3; v.why = why; } },
    ticker() {},
    ...(o.bare ? {} : { voiceAlive: (id) => Q.some((v) => v.id === id), preload: (k) => calls.preload.push(k) }),
  };
  const ui = { phoneMessage: (w, text, p) => calls.phone.push({ id: p.lineId, app: p.app }), subtitle: (w, text, ms) => calls.sub.push({ text, ms, t: W.t }), toast() {} };
  W.C = createComms({ api: (id) => (id === 'audio' ? audio : ui), chars: new Map(), dur: o.noDur ? undefined : (id) => recs[id], vid: () => W.vid, recorded: o.recorded });
  W.step = () => {
    W.t += DT; W.rem = Math.max(0, W.rem - W.v * DT);
    const v = Q[0];
    if (v && !v.on && !v.fade) { v.on = true; v.t0 = W.t; W.log.push({ id: v.line, a: W.t, off: v.off }); W.C.event('audio:voice-start', { id: v.id, duration: v.dur }); }
    if (v && (v.fade ? W.t >= v.fade : W.t - v.t0 >= v.dur)) { Q.shift(); const l = W.log.findLast((x) => x.id === v.line); if (l) { l.b = W.t; l.cut = !!v.fade; } W.C.event('audio:voice-end', v.fade ? { id: v.id, cut: 'word', at: v.at, left: Math.max(0, v.off + v.dur - v.at), why: v.why } : { id: v.id, cut: null, at: null, left: 0, why: 'end' }); }
    W.C.tick(DT);
  };
  return Object.assign(W, { audio, calls });
}
{
  const S = [L('m50.01', 'rivi', 'שורה שעוד לא הוקלטה.'), L('m50.02', 'yosef', 'וגם זאת.'), L('m50.03', 'rivi', 'זאת מוקלטת.')];
  const W = world43({ 'm50.03': 2 }, { recorded: (k) => k === 'm50.03' }); W.rem = 2000; W.v = 14;
  W.travel({ kind: 'call', lines: S }); W.run(20);
  ok('ו: שורת סיפור בלי הקלטה — כתובית וכרטיס שיחה, בלי say; התור ממשיך', W.ids() === 'm50.03' && W.calls.sub.length === 2 && W.calls.phone.length === 3 && W.calls.say.length === 1 && !W.C.busy(), JSON.stringify(W.calls.say));
  ok('ו: הכתובית השנייה אחרי זמן קריאה', W.calls.sub[1].t - W.calls.sub[0].t >= W.calls.sub[0].ms / 1000);
  const X = world43({}, { recorded: () => false }); X.C.play({ lines: [L('crew.rivi.01', 'rivi', 'פטפוט')] }, { owner: 'crew' }); X.run(1);
  ok('ו: שורה שאינה של הסיפור — כרגיל', X.calls.say.length === 1);
}
for (const bare of [false, true]) {
  const tag = bare ? ' (audio בלי voiceAlive)' : '';
  const W = world43({ z1: 18, a1: 5, a3: 2 }, { bare });
  W.audio.say('rivi', 'דובר אחר, ארוך', { lineId: 'z1' }); W.C.play({ lines: [TALK[0], TALK[2]] }, { owner: 'm' }); W.run(40);
  ok('ו: שורה שחיכתה 18 שנ׳ מאחורי דובר אחר נשמעת במלואה' + tag, W.ids() === 'z1 a1 a3' && W.log.every((l) => !l.cut) && !W.calls.stop.length, JSON.stringify(W.log));
  const X = world43({ a1: 30, a3: 2 }, { bare, noDur: true }); X.C.play({ lines: [TALK[0], TALK[2]] }, { owner: 'm' }); X.run(45);
  ok('ו: הקלטה ארוכה מהטקסט (30 שנ׳, בלי טבלת אורכים) לא נחתכת' + tag, X.ids() === 'a1 a3' && !X.log[0].cut && near(X.log[0].b - X.log[0].a, 30, 0.1), JSON.stringify(X.log));
}
{
  // m09: ההזמנה של גדעון (הפתיח, בדרך) לא נאמרת אחרי שכבר הגיעו אליו
  const INTRO = [L('i1', 'gideon', 'גדעון ברק, מגה מוטורס.'), L('i2', 'gideon', 'קפוץ אליי לקפה.')], SAY = [L('s1', 'rivi', 'נו?'), L('s2', 'yosef', 'נוסע.', { keep: true })];
  const recs = { i1: 5, i2: 5, s1: 2, s2: 2, t1: 3 };
  const W = world43(recs); W.rem = 100; W.v = 20;
  W.travel({ kind: 'call', lines: INTRO }, { leg: 's1' }); W.travel({ kind: 'call', lines: SAY }, { leg: 's1' });
  W.run(2); W.C.arrive('m'); W.C.play({ lines: [L('t1', 'gideon', 'ברוך הבא.')] }, { owner: 'm' }); W.run(20);
  ok('ו: m09 — הגיעו: ההזמנה שלא נאמרה נזרקת, keep נשמעת, ואז השיחה של השלב הבא', W.ids() === 'i1 s2 t1', W.ids());
  const X = world43(recs); X.rem = 2000; X.v = 14; X.travel({ kind: 'call', lines: INTRO }, { leg: 's1' }); X.travel({ kind: 'call', lines: SAY }, { leg: 's1' }); X.run(40);
  ok('ו: דרך ארוכה — הפתיח ושורות השלב, שניהם', X.ids() === 'i1 i2 s1 s2', X.ids());
  const Y = world43(recs); Y.rem = 2000; Y.v = 14; Y.travel({ lines: INTRO }, { leg: 's1' }); Y.run(1); Y.travel({ lines: SAY }, { leg: 's1:drop' }); Y.run(20);
  ok('ו: קטע דרך חדש (אחרי האיסוף) זורק את מה שנשאר מהקודם', Y.ids() === 'i1 s1 s2', Y.ids());
  const def = { lines: INTRO };
  ok('ו: sayHow לפתיח', sayHow({ type: 'drive_to' }, def, def) === 'travel' && sayHow({ type: 'talk' }, def, def) === null && sayHow({ type: 'deliver' }, { kind: 'msg' }, null) === null);
}
{
  const W = world43(REC); W.rem = 3000; W.v = 14; W.travel({ lines: TALK }); W.run(2.6); W.hit(12); W.run(4);
  ok('ו: 43 — שורה שנקטעה ממשיכה מהמשפט (offset: at)', W.calls.say[1].lineId === 'a1' && W.calls.say[1].offset === 2, JSON.stringify(W.calls.say[1]));
  ok('ו: 43 — stopVoice עם word / crash, ו-preload לקבוצה', W.calls.stop[0].how === 'word' && W.calls.stop[0].why === 'crash' && W.calls.preload[0].length === 6);
  W.C.skip(); ok('ו: 43 — דילוג: skip', W.calls.stop.at(-1).why === 'skip');
  W.run(8); ok('ו: 43 — אחרי ההמשך, השורה הבאה', W.ids().startsWith('a1 a1 a2'), W.ids());
  const R = world43({ ...REC, r1: 1 }); R.rem = 3000; R.v = 14; R.travel({ lines: TALK, resume: [L('r1', 'zeev', 'איפה היינו?')] }); R.run(2.6); R.hit(12); R.run(8);
  ok('ו: 43 — גם אחרי שורת חיבור ממשיכים מ-at', R.ids().startsWith('a1 r1 a1') && R.log[2].off === 2, JSON.stringify(R.log));
  const X = world43(REC); X.C.play({ lines: [TALK[0]] }, { owner: 'crew' }); X.run(1); X.C.cancel('crew'); X.C.play({ lines: [TALK[1]] }, { owner: 'm' }); X.run(1); X.C.cancel('m');
  ok('ו: 43 — ביטול הצוות בסוף משפט, משימה בסוף מילה', X.calls.stop.map((c) => c.how).join() === 'sentence,word', JSON.stringify(X.calls.stop));
  ok('ו: 43 — hold עד 8', W.calls.say.every((c) => c.hold <= 8));
}

// ---------- ז) תוספות ----------
{
  const H = L('hey', 'zeev', 'אופס!');
  const W = world43({ ...REC, hey: 1 }); W.rem = 3000; W.v = 14; W.travel({ lines: TALK }); W.run(3.5);
  const r1 = W.C.react(H, { owner: 'm' }), r2 = W.C.react(H, { owner: 'm' }); W.run(5); const r3 = W.C.react(H); W.run(8); const r4 = W.C.react(H); W.run(60);
  ok('ז: react — בין שורות הנסיעה, בלי לבטל אף אחת, מרווח 10 שנ׳', r1 && !r2 && !r3 && r4 && W.ids().replace(/ ?hey/g, '').trim() === 'a1 a2 a3 a4 a5 a6' && W.log.filter((l) => l.id === 'hey').length <= 2 && W.log[1].id === 'hey', W.ids());
  const X = world43({ ...REC, hey: 1 }); X.rem = 3000; X.v = 14; X.travel({ lines: TALK }); X.run(0.5); X.C.react(H); X.run(20);
  ok('ז: react שלא הספיקה תוך 3 שנ׳ — נזרקת', !X.ids().includes('hey'), X.ids());
  X.run(60); X.C.react(H); X.run(0.5); ok('ז: react כששקט — מיד', X.log.at(-1).id === 'hey');
  const Y = world43(REC); Y.C.play({ lines: TALK }, { owner: 'm' }); Y.run(1); ok('ז: react באמצע שיחה רגילה — לא', !Y.C.react(H));
}
{
  const N = [L('c1', 'mayor', 'נאום ארוך מאוד.', { clip: 4 }), L('c2', 'rivi', 'ועוד ארבעים דקות.')];
  const W = world43({ c1: 48, c2: 2 }); W.C.play({ lines: N }, { owner: 'm' }); W.run(12);
  ok('ז: clip — ההקלטה נעצרת בנקודה, והבאה ממשיכה', W.log[0].b - W.log[0].a < 4.6 && W.log[0].b - W.log[0].a >= 4 && W.ids() === 'c1 c2', JSON.stringify(W.log));
  ok('ז: clip — התזמון לפיו', lineSec(N[0], () => 48) === 4 && lineSec(N[0], () => 3) === 3);
}
{
  const g = [L('x1', 'shuki', 'הנה הגשר')];
  const A = createSayAt([{ near: 'bridge', r: 50, lines: g }, { at: 0.5, lines: [L('x2', 'shuki', 'חצי דרך')], kind: 'radio' }, { at: 0.9, say: { kind: 'call', lines: [L('x3', 'shuki', 'כמעט')] } }], () => ({ x: 100, z: 0 }));
  const got = []; for (let d = 0; d <= 1000; d += 10) { const r = A.tick({ x: d, z: 0 }, 1000 - d); if (r) got.push(r.lines[0].id + '@' + d + '/' + r.kind); }
  ok('ז: sayAt — near לפי רדיוס, at לפי ההתקדמות, כל אחת פעם אחת', got.join(' ') === 'x1@50/scene x2@500/radio x3@900/call' && A.left() === 0, got.join(' '));
  const B = createSayAt([{ at: 0.5, lines: g }]); ok('ז: sayAt — יעד לא ידוע: at לא נאמר', B.tick({ x: 0, z: 0 }, null) === null && createSayAt(undefined).tick({ x: 0, z: 0 }, 5) === null);
}
{
  const N = [L('k1', 'rivi', 'הלו?'), L('k2', 'yosef', 'כן.')];
  const W = world43({}); W.C.play({ kind: 'call', lines: N }, { owner: 'm' }); W.run(10);
  const X = world43({}); X.C.play({ kind: 'call', lines: N, noRing: true }, { owner: 'm' }); X.run(10);
  ok('ז: noRing — כל שיחה מצלצלת פעם אחת, ושיחה שנענתה לא מצלצלת', W.calls.say.map((c) => c.kind).join() === 'call,scene' && X.calls.say.map((c) => c.kind).join() === 'scene,scene' && X.calls.phone.length === 2, JSON.stringify(X.calls.say));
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

// ---------- ח) דרך ארוכה: הפסקות ארוכות בין נושאים במקום דקות של שקט בסוף ----------
{
  TRAVEL.gapTopic = 22;
  const lines = [L('a1', 'zeev', 'משפט ראשון.'), L('a2', 'zeev', 'נושא שני.'), L('a3', 'zeev', 'מה אתה אומר?'), L('a4', 'yosef', 'אני אומר שכן.'), L('a5', 'yosef', 'ועוד משהו.'), L('a6', 'yosef', 'זהו.')];
  const run = (m, o = {}) => { const W = world({ recs: REC }); const r = drive(W, m, 14, { lines, ...o }); const g = W.log.slice(1).map((x, i) => x.a - W.log[i].b); return { W, r, g, tail: r.at - r.end }; };
  const far = run(3000), near2 = run(300);
  TRAVEL.gapTopic = TRAVEL.gapMax; const was = run(3000); TRAVEL.gapTopic = 22;
  // שש שורות קצרות לא ממלאות 3.5 דקות נסיעה — שם צריך עוד תוכן; כאן בודקים שהשקט בסוף התקצר
  ok('ח: 3 ק״מ — הכול נשמע, והשקט בסוף קצר לפחות בדקה', far.W.log.length === 6 && far.tail < was.tail - 60 && far.tail > 3, `שקט בסוף ${was.tail.toFixed(0)} → ${far.tail.toFixed(0)} · ${far.g.map((x) => x.toFixed(0))}`);
  ok('ח: לא יותר מ-22.5 שנ׳ בין שורות', Math.max(...far.g) <= 22.5, Math.max(...far.g));
  ok('ח: שאלה ותשובה נשארות צמודות', far.g[2] <= 1, far.g[2]);
  ok('ח: דרך קצרה — בלי הפסקות ארוכות', Math.max(...near2.g, 0) <= 6.5, near2.g.map((x) => x.toFixed(1)).join());
  const call = planTravel({ lines: lines.map((line) => ({ line, sec: 4 })), prev: L('p', 'zeev', 'שלום.'), kind: 'call', eta: 400 });
  ok('ח: בטלפון — אף פעם לא הפסקה ארוכה', call.gap <= TRAVEL.gapCall, call.gap);
}

console.log('\n' + table.join('\n'));
// ---------- ט) (הבעלים, 30.12) שיחת טלפון לא נפסקת בלי סיבה שהשחקן מבין ----------
{
  const CALL = [L('p1', 'gideon', 'ראיתי את הדגם.'), L('p2', 'gideon', 'יש לי שאלה אחת.'), L('p3', 'yosef', 'מה השאלה?'), L('p4', 'gideon', 'כמה זמן זה לקח.')], R = { p1: 4, p2: 4, p3: 2, p4: 4, n1: 3, u1: 2 };
  const go = (o = {}) => { const W = world({ recs: R, hold: () => !!W.scene }); W.rem = 5000; W.v = 14; W.travel({ kind: 'call', lines: CALL }, o); W.run(2); return W; };
  const clean = (W) => W.log.every((l) => !l.cut), all = 'p1 p2 p3 p4';
  let W = go(); W.C.arrive('m'); W.run(5); const held = W.C.busy('m'); W.run(25);
  ok('ט: הגיעו באמצע שיחה — היא נגמרת עד הסוף, והשלב לא מחכה לה', W.ids() === all && clean(W) && !held, W.ids() + ' ' + held);
  W = go(); W.C.arrive('m'); W.vid = null; W.run(30);
  ok('ט: הגיעו, ויצאו מהרכב', W.ids() === all && clean(W), W.ids());
  W = go(); W.C.arrive('m'); W.C.play({ lines: [L('n1', 'zeev', 'שלום יוסף.')] }, { owner: 'm' }); W.run(30);
  ok('ט: הגיעו, ומישהו צריך לדבר עכשיו — המשפט נגמר, ואז הוא', W.ids() === 'p1 n1' && clean(W), W.ids());
  W = go(); W.C.arrive('m'); W.scene = true; W.run(6); W.scene = false; W.run(25);
  ok('ט: סצנה שותקת — השיחה חוזרת אחריה', W.ids() === all && clean(W), W.ids());
  W = go(); W.travel({ kind: 'scene', lines: [L('n1', 'zeev', 'קדימה.')] }, { leg: 'b' }); W.run(40);
  ok('ט: שלב נסיעה חדש — קודם השיחה נגמרת', W.ids() === all + ' n1' && clean(W), W.ids());
  W = go(); W.C.event('police:wanted', { level: 1, prev: 0 }); W.run(60);
  ok('ט: משטרה לא מנתקת טלפון', W.ids() === all && clean(W), W.ids());
  W = go(); W.hit(4); W.run(60);
  ok('ט: מכה קלה לא נוגעת בשיחה', W.ids() === all && clean(W), W.ids());
  W = go(); W.hit(20); W.run(60); const once = all.split(' ').every((x) => W.log.some((l) => l.id === x && !l.cut));
  ok('ט: מכה חזקה — השיחה חוזרת, ונשמעת עד הסוף', once, W.ids());
  W = go(); W.vid = null; W.run(3); W.vid = 'other'; W.run(60);
  ok('ט: החליפו רכב באמצע', W.ids() === all && clean(W), W.ids());
  W = go(); W.C.cancel('m', true); W.C.play({ lines: [L('n1', 'rivi', 'משימה חדשה.')] }, { owner: 'side' }); W.run(20);
  ok('ט: עברו למשימת צד — המשפט נגמר, ואז היא', W.ids() === 'p1 n1' && clean(W), W.ids());
  W = go(); W.C.cancel('m'); W.run(5);
  ok('ט: כישלון — נעצרת מיד (הודעת הכישלון באה)', W.log[0].cut, JSON.stringify(W.log));
  W = world({ recs: R }); W.rem = 5000; W.v = 14; W.travel({ kind: 'scene', lines: [L('p3', 'yosef', 'מה השאלה?'), L('p4', 'gideon', 'כמה זמן זה לקח.'), L('p1', 'gideon', 'ועוד משהו.')] }); W.run(1); W.C.arrive('m'); W.run(20);
  ok('ט: ברכב, הגיעו מיד אחרי שאלה — התשובה נשמעת', W.ids() === 'p3 p4', W.ids());
}

console.log(`\n${pass}/${pass + bad} עברו`);
process.exit(bad ? 1 : 0);
