#!/usr/bin/env node
// בדיקת תור הדיבור (comms.js) בלי דפדפן: שורה ארוכה נשמעת עד הסוף, שורה שמחכה בתור לא נזרקת, וקול שנתקע לא תוקע משימה.
import { createComms } from '../../src/systems/missions/comms.js';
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
process.exit(bad ? 1 : 0);
