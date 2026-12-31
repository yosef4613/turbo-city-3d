#!/usr/bin/env node
// בדיקת תור הדיבור (comms.js) בלי דפדפן: שורה ארוכה נשמעת עד הסוף, שורה שמחכה בתור לא נזרקת, וקול שנתקע לא תוקע משימה.
import { createComms } from '../../src/systems/missions/comms.js';
import { autoHelp } from '../../src/systems/missions/goals.js';
let bad = 0;
const ok = (n, c, i = '') => { if (!c) bad++; console.log(`${c ? '✓' : '✗'} ${n}${i ? ' — ' + i : ''}`); };
function run({ dur, wait = 0, never = false, sync = false }) {
  let t = 0, id = null, startAt = null, stopped = null, ended = null, c;
  const start = () => { startAt = t; c.onVoiceStart?.(id, dur); };
  const audio = { say() { id = 'vo1'; if (sync) { startAt = t; c.onVoiceStart?.(id, dur); } return id; }, ticker() {}, voiceAlive: () => ended == null, stopVoice() { stopped = t; } };
  c = createComms({ api: (x) => (x === 'audio' ? audio : { phoneMessage() {}, toast() {} }), chars: new Map() });
  let done = null;
  c.play({ kind: 'scene', lines: [{ id: 'a', char: 'mayor', text: 'שורה קצרה בכתב' }] }, { onDone: () => { done = t; } });
  for (let i = 0; i < 60 * 90 && done == null; i++) {
    t += 1 / 60; c.tick(1 / 60);
    if (id && startAt == null && !never && t >= wait) start();
    if (startAt != null && ended == null && t >= startAt + dur) { ended = t; c.onVoiceEnd(id); }
  }
  return { done, stopped, startAt };
}
{ const r = run({ dur: 48 }); ok('הקלטה של 48 שנ׳ לשורה קצרה נשמעת עד הסוף', r.stopped == null && r.done >= 48, `נגמר ב-${r.done?.toFixed(1)}`); }
{ const r = run({ dur: 48, sync: true }); ok('כך גם כשהקול מתחיל בתוך say', r.stopped == null && r.done >= 48); }
{ const r = run({ dur: 5, wait: 20 }); ok('שורה שחיכתה 20 שנ׳ בתור נשמעת עד הסוף', r.stopped == null && r.done >= 25, `נגמר ב-${r.done?.toFixed(1)}`); }
{ const r = run({ dur: 5, never: true }); ok('קול שלא מתחיל — ממשיכים אחרי 30 שנ׳', r.done > 29 && r.done < 32, `${r.done?.toFixed(1)}`); }
// שיחה חדשה מחכה לסוף הקודמת (m09: ריבי דיברה בתוך כרטיס השיחה של גדעון, שנסגר 1.6 שנ׳ אחרי הקול)
{
  let t = 0, n = 0, end = 0; const at = [], c = createComms({
    api: (x) => (x === 'audio' ? { say: () => { end = t + 2; return 'v' + ++n; }, ticker() {}, preload() {}, stopVoice() {}, voiceAlive: () => t < end } : { phoneMessage: (who) => at.push([who, t]), toast() {}, phoneCall() {} }),
    chars: new Map(),
  });
  c.play({ kind: 'call', lines: [{ id: 'm09.01', char: 'gideon', text: 'א' }, { id: 'm09.x', char: 'yosef', text: 'ב' }, { id: 'm09.02', char: 'gideon', text: 'ג' }] });
  c.play({ kind: 'call', lines: [{ id: 'crew.rivi.24', char: 'rivi', text: 'ד' }, { id: 'crew.shuki.12', char: 'shuki', text: 'ה' }] });
  let started = 0;
  for (let i = 0; i < 60 * 60; i++) { t += 1 / 60; c.tick(1 / 60); if (n > started) { started = n; c.onVoiceStart('v' + n, 2); } else if (n && n === started && t >= end && c.current()) c.onVoiceEnd('v' + n); }
  const gap = (i) => at[i][1] - at[i - 1][1] - 2;
  ok('בתוך שיחה — בלי הפסקה ארוכה', at.length === 5 && gap(1) < 1 && gap(2) < 1, JSON.stringify(at.map(([w, x]) => [w, +x.toFixed(1)])));
  ok('שיחה עם מישהו אחר — רק אחרי שהקודמת נסגרה', at.length === 5 && gap(3) > 2.2 && gap(4) > 2.2);
}
{ const c = createComms({ api: () => ({}), chars: new Map([['yoni', { short: 'יוני' }]]) }); ok('דמות של במה בלי שם לא מוצגת כמזהה פנימי', c.charName('m21_t1') === 'האיש' && c.charName('yoni') === 'יוני' && c.charName('הסוחר') === 'הסוחר', c.charName('m21_t1')); }
// הרמז לפי המקש של השלב (m01: "R — הדלק את הרדיו", יושבים ברכב)
{
  ok('עומדים על היעד — הרמז לא ריק', /ממש לידך: היכנס/.test(autoHelp({ step: { type: 'home_hold' }, target: { x: 1, z: 1, label: 'הדלת' }, need: '', where: '', pos: { x: 0, z: 0, heading: 0 }, objective: 'היכנס הביתה בדלת' })));
  const h = (objective, vid) => autoHelp({ step: { type: 'radio_start' }, target: null, need: null, pos: { x: 0, z: 0, heading: 0, vid }, objective });
  ok('הרמז של הרדיו אומר R, ולא "עמוד מול הסימן ולחץ F"', /R/.test(h('R — הדלק את הרדיו', 'v1')) && !/F|עמוד/.test(h('R — הדלק את הרדיו', 'v1')), h('R — הדלק את הרדיו', 'v1'));
  ok('ברגל, "F — …" — אומר את המקש ומה הוא עושה', /לחץ F: פתח/.test(h('F — פתח את המנעול', null)) && /החזק F: הדק/.test(h('F — החזק: הדק', null)));
}
process.exit(bad ? 1 : 0);
