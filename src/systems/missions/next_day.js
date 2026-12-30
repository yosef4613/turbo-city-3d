// יום אחרי סוף פרק 8: שיחת טלפון אחת מכפר הנשר (מכונה 136). השורות: data/story/missions_ch8.json · nextDay.
// פעם אחת במשחק, בשעות היום, כשהשחקן פנוי 20 שניות. שום משימה לא מחכה לה, והיא לא מגיעה פחות משעתיים לפני שבת או חג.
import { hoursToRest, isShabbat, LEAD } from '../../shared/shabbat.js';
const QUIET = 20, FROM = 8.5, TO = 19;
export function createNextDay(ctx, eng, data) {
  const lines = data && data.nextDay && data.nextDay.lines; if (!lines || !lines.length) return null;
  let quiet = 0, acc = 0;
  return {
    tick(dt) {
      if ((acc += dt) < 1) return; const d = acc; acc = 0;
      const S = eng.api, C = ctx.clock; if (S.flag('ch8_called') || !S.isDone('m42')) return;
      const day = C.tod < 5 ? C.day - 1 : C.day, end = S.flag('ch8_day'); // אחרי חצות זה עדיין הלילה של השולחן
      if (!Number.isFinite(end)) { S.setFlag('ch8_day', day); return; }
      if (day <= end || C.tod < FROM || C.tod > TO || isShabbat(C.day, C.tod) || hoursToRest(C.day, C.tod) < LEAD || !eng.free()) { quiet = 0; return; }
      if ((quiet += d) < QUIET) return;
      S.setFlag('ch8_called', true); eng._debug.comms.play({ kind: 'call', lines }, { owner: 'north:next' });
    },
  };
}
