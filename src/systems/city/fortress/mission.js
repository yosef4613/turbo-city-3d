// משימת הצד של המבצר (r4-fortress): "הכד מהארמון" — ד"ר אלקנה חופר בבית המפקד, וצריך עזרה: להביא את הפנס מהמחסן, להאיר בו את בור
// המים, למצוא את הכד המצויר במפלס התחתון ולהחזיר אותו. הכול ברגל, והכול רואים: הפנס והכד עוברים ליד של יוסף, נשארים במקום החדש.
// השלבים מתקדמים ב-F במקום הנכון ובמפלס הנכון (fort:*), כי למנוע המשימות אין גובה. מתחילים ב-F ליד ד"ר אלקנה או ב-G (אחרי משימה 6).
import { ESC } from '../../../shared/escape_state.js';
import { fortW, FORT, PALACE, CISTERN, STORES } from '../../../shared/fortress.js';

const L = (n, text, char = 'elkana') => ({ id: 'side.fort.' + n, char, text });
const P = (a, b, y) => { const p = fortW(a, b); return { x: p[0], z: p[1], y }; };
const dw = (STORES.a1 - STORES.a0) / STORES.n;
export const PLACES = {
  lamp0: P(STORES.a0 + 4.5 * dw, 27.4, FORT.top), lamp1: P(-9, CISTERN.pool.b1 + 0.8, CISTERN.y), jar0: P(102, 11, PALACE.low.y), jar1: P(26.1, 24.4, FORT.top + 0.84), man: P(25.2, 21.6, FORT.top),
};
export const LINES = {
  hello: [L('01', 'שלום! אני אלקנה, הארכיאולוג של המבצר. הגעת בדיוק בזמן, אני כאן לבד עם מכחול ועם הרבה אבק.'), L('02', 'במפלס התחתון של הארמון ראיתי כד מצויר, שלם לגמרי. אבל קודם אני חייב אור בבור המים. תעזור לי?'), L('03', 'בטח. מה מביאים, ומאיפה?', 'yosef')],
  lamp: [L('04', 'הפנס הגדול נמצא במחסן המקורה, בשורה הצפונית. קח אותו ותרד איתו אל הבור.')],
  down: [L('05', 'מצאתי. הוא כבד יותר ממה שהוא נראה.', 'yosef'), L('06', 'תשעים מדרגות למטה. תשים אותו על הרצפה, ליד המים.')],
  jar: [L('07', 'וואו. רואים את כל הבור, ואת התקרה בתוך המים.', 'yosef'), L('08', 'אלפיים שנה, והמים עוד עומדים בו. עכשיו הכד: שתי קומות מתחת למרפסת, בפינה שליד המעקה.')],
  back: [L('09', 'הכד אצלי. אני יורד לאט, בלי קפיצות.', 'yosef'), L('10', 'שתי ידיים, בבקשה! אני מחכה לך ליד השולחן.')],
  done: [L('11', 'תראה את הציור הזה, הצבע נשמר כאילו צבעו אותו אתמול. הכד יישאר כאן, שכל מטייל יראה אותו.'), L('12', 'קח, זה מתקציב החפירה. ותעלה פעם בשקיעה, אין מקום יפה ממנו בעיר.')],
  after: [L('13', 'הכד במקום של כבוד, על השולחן. ותודה על האור בבור, המטיילים לא מפסיקים לצלם.')],
};
const say = (k) => ({ kind: 'scene', lines: LINES[k] });
export const FORT_MISSION = {
  id: 'side_fort', title: 'הכד מהארמון', giver: 'elkana', kind: 'custom',
  start: { after: ['m06'], at: { x: PLACES.man.x, z: PLACES.man.z } },
  intro: say('hello'),
  steps: [
    { id: 'side_fort.s1', type: 'event', event: 'fort:lamp', say: say('lamp'), objective: 'קחו את הפנס מהמחסן המקורה' },
    { id: 'side_fort.s2', type: 'event', event: 'fort:lit', say: say('down'), objective: 'רדו לבור המים והניחו את הפנס ליד הבריכה' },
    { id: 'side_fort.s3', type: 'event', event: 'fort:jar', say: say('jar'), objective: 'מצאו את הכד המצויר במפלס התחתון של הארמון' },
    { id: 'side_fort.s4', type: 'event', event: 'fort:back', say: say('back'), objective: 'הביאו את הכד לד"ר אלקנה, בבית המפקד' },
  ],
  reward: { money: 900 },
  done: [{ do: 'call', lines: LINES.done }],
};
const STEP = [
  { ev: 'fort:lamp', at: 'lamp0', text: 'לקחת את הפנס' }, { ev: 'fort:lit', at: 'lamp1', text: 'להניח את הפנס' }, { ev: 'fort:jar', at: 'jar0', text: 'להרים את הכד' }, { ev: 'fort:back', at: 'man', text: 'לתת את הכד לד"ר אלקנה', r: 3.4 },
];

// הבקר: props = { lamp, jar } עם place(x,y,z) ו-carry(true/false)
export function createFortMission({ ctx, props, key }) {
  const call = (id, fn, ...a) => { try { const s = ctx.api(id); return s && typeof s[fn] === 'function' ? s[fn](...a) : undefined; } catch { return undefined; } };
  const S = { reg: false, step: -2, prompt: '', talk: 0 };
  const put = (k, at) => props[k].place(PLACES[at]);
  function arrange(i, done) { // איפה הפנס והכד עכשיו
    if (done) { put('lamp', 'lamp1'); put('jar', 'jar1'); return; }
    if (i === 1) props.lamp.carry(); else put('lamp', i > 1 ? 'lamp1' : 'lamp0');
    if (i === 3) props.jar.carry(); else put('jar', 'jar0');
  }
  const prompt = (h) => { const k = h ? h.text : ''; if (k === S.prompt) return; S.prompt = k; call('ui', 'prompt', h ? { keys: [key()], ...h } : null); };
  const close = (p, q, r = 2.3) => Math.hypot(p.x - q.x, p.z - q.z) < r && Math.abs(p.y - q.y) < 1.6;
  return {
    step(dt, p) {
      if (!S.reg) { let st = null; try { st = ctx.status('missions'); } catch { /* */ } if (st !== 'ok') return; S.reg = call('missions', 'register', FORT_MISSION) !== false; }
      if (ESC.on) { prompt(null); return; } // לילה של "סוד המבצר": המשימה מחכה
      const a = call('missions', 'active'), mine = a && a.id === FORT_MISSION.id, done = !!call('missions', 'isDone', FORT_MISSION.id), i = mine ? (a.intro ? -1 : a.index) : done ? 9 : -1;
      if (i !== S.step) { S.step = i; arrange(i, done); const st = STEP[i]; if (st) { const q = PLACES[st.at]; call('ui', 'setMarker', 'fort_side', { x: q.x, z: q.z, kind: 'mission', label: st.text }); } else call('ui', 'setMarker', 'fort_side', null); }
      if (S.talk > 0) S.talk -= dt;
      if (!p || call('player', 'mode') !== 'foot') { prompt(null); return; }
      const st = STEP[i];
      if (st) { if (close(p, PLACES[st.at], st.r)) { prompt({ text: st.text }); if (ctx.input.pressed('action')) { prompt(null); call('audio', 'play', 'place', { volume: 0.6 }); ctx.emit(st.ev, {}); } } else prompt(null); return; }
      if (!a && S.talk <= 0 && close(p, PLACES.man, 3.2)) {
        prompt({ text: done ? 'לדבר עם ד"ר אלקנה' : 'לעזור לד"ר אלקנה', sub: done ? '' : 'משימת צד · ₪900' });
        if (ctx.input.pressed('action')) { prompt(null); S.talk = 6; if (done) call('npc', 'converse', 'fort_elkana', LINES.after) || call('audio', 'say', 'elkana', LINES.after[0].text, { lineId: LINES.after[0].id, kind: 'scene' }); else call('missions', 'start', FORT_MISSION.id, { force: true }); }
      } else prompt(null);
    },
    state: () => ({ ...S }), places: () => PLACES, leave() { prompt(null); call('ui', 'setMarker', 'fort_side', null); },
  };
}
