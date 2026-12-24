// רמז כשאין התקדמות (docs/v2/story_tools.md §4): אחרי דקה פעילה בלי להתקרב ובלי שום שינוי — שורה אחת שאומרת מה עושים.
// "התקדמות" = השלב / השלב הפנימי / מה שחסר השתנה, או שהתקרבנו למטרה ב-12 מ' לפחות מהמרחק הטוב ביותר עד עכשיו.
// לא סופרים זמן כשמדברים, בתפריט או כשהשליטה נעולה (h.idle). הרמז מהנתונים (step.help), אחרת לפי סוג השלב.
const FIRST = 60, AGAIN = 75, CLOSER = 12, MAX = 4; // עד 4 רמזים לאותו מצב — מי שעזב את המחשב לא מקבל הודעות בלי סוף

const m = (d) => (d >= 1000 ? (d / 1000).toFixed(1) + ' ק"מ' : Math.round(d / 10) * 10 + " מ'");
const SIDES = ['ישר לפניך', 'קדימה מימין', 'מימין', 'מאחור מימין', 'מאחוריך', 'מאחור משמאל', 'משמאל', 'קדימה משמאל'];
export function sideOf(p, t) {
  const want = Math.atan2(t.x - p.x, -(t.z - p.z));
  const rel = Math.atan2(Math.sin(want - (p.heading || 0)), Math.cos(want - (p.heading || 0)));
  return SIDES[(Math.round(rel / (Math.PI / 4)) + 8) % 8];
}

// i: { step, target, need, pos, phase } → טקסט הרמז
export function autoHelp(i) {
  const { step: s, target: t, pos: p, need } = i;
  const d = t ? Math.hypot(t.x - p.x, t.z - p.z) : 0;
  const where = t && d > 8 ? `${t.label ? t.label + ' — ' : ''}${m(d)}, ${sideOf(p, t)}` : '';
  if (need === 'foot') return 'הדבר הבא נעשה ברגל: E ליציאה מהרכב';
  if (need === 'ashore') return 'היעד ביבשה: מתקרבים לאט למזח, ו-E ליציאה מהסירה';
  if (need === 'role' || need === 'vehicle') return where ? `הרכב שלך מסומן במפה: ${where}. E ליד הדלת` : 'עמוד ליד הדלת ולחץ E';
  if (s.type === 'race') return 'עוברים דרך השערים לפי הסדר. Shift — ניטרו בקטע ישר';
  if (s.type === 'chase' && s.mode === 'pursue') return where ? `אל תאבד אותו: ${where}. נצמדים אליו כמה שניות` : 'נצמדים אליו כמה שניות';
  if (s.type === 'chase') return 'מתרחקים מהניידות ונכנסים לרחוב צדדי, עד שהכוכבים נעלמים';
  if (s.type === 'follow') return 'שומרים מרחק: לא קרוב מדי, ולא לאבד אותו מהעין';
  if (s.type === 'stunt') return 'G מעביר לנקודת התנופה. משם גז מלא, ישר לאמצע הרמפה';
  if (where) return `${where}. המסלול מסומן במפה (M)`;
  // "R — הדלק את הרדיו" בתוך הרכב: המקש של השלב עצמו, לא "עמוד מול הסימן ולחץ F"
  const k = /^([A-Z]) (?:— )?(.*)/.exec(i.objective || '');
  if (k && (k[1] !== 'F' || p.vid)) return `לחץ ${k[1]}: ${k[2].replace(/^החזק: /, '')}`;
  if (k) return 'עמוד קרוב, מול הסימן הצהוב, ולחץ F';
  return '';
}

// מהרמז השלישי (כ-3.5 דק' בלי התקדמות) יש גם יציאה: "G — להתחיל את השלב מחדש" (engine.restartStep), עד שמתקדמים.
const OFFER = 3;
export const RESTART_TEXT = 'G — להתחיל את השלב מחדש';

// h: { canRestart() → bool, info() → {key, step, target, need, pos, objective} | null, idle() → bool, say(text), emit(type, e) }
export function createGoals(h) {
  let key = '', best = Infinity, t = 0, next = FIRST, n = 0, offer = false;
  const reset = (k) => { key = k; best = Infinity; t = 0; next = FIRST; n = 0; offer = false; };
  return {
    tick(dt) {
      const i = h.info();
      if (!i) { if (key) reset(''); return; }
      if (i.key !== key) reset(i.key);
      if (i.target) {
        const d = Math.hypot(i.target.x - i.pos.x, i.target.z - i.pos.z);
        if (best === Infinity) best = d; // אחרי רמז סופרים מהמקום הנוכחי — זו עוד לא התקדמות
        else if (d < best - CLOSER) { best = d; t = 0; next = FIRST; if (offer) { offer = false; n = OFFER - 1; } } // מתקדמים — ההצעה יורדת, וחוזרת אם שוב נתקעים
      }
      if (n >= MAX || h.idle()) return;
      t += dt;
      if (t < next) return;
      t = 0; next = AGAIN; n++;
      best = Infinity; // הסתובבו ורחקו — התקרבות מהמקום הנוכחי שוב נספרת
      offer = n >= OFFER && !!(h.canRestart && h.canRestart());
      const text = [(n % 2 && i.step.help) || autoHelp(i) || i.step.help || '', offer ? RESTART_TEXT : ''].filter(Boolean).join(' · ');
      if (text) { h.say(text); h.emit('mission:hint', { stepId: i.step.id, n, text }); }
    },
    offer: () => offer,
    restarted() { reset(key); t = 30; }, // אחרי אתחול: ההצעה הבאה אחרי 3 דקות
    state: () => ({ key, t: Math.round(t), n, offer }),
  };
}
