// רמז כשאין התקדמות (docs/v2/story_tools.md §4, r8-clear): אחרי חצי דקה פעילה בלי להתקרב ובלי שום שינוי — שורה מתחת למטרה
// שאומרת מה עושים ואיפה, והיא נשארת עד שמתקדמים. אחרי דקה — "בולט": חץ גדול על המקום עצמו, גם דרך קירות ובקומה אחרת (ui/pointer.js).
// "התקדמות" = השלב / השלב הפנימי / מה שחסר השתנה, או שהתקרבנו למטרה (12 מ' ברכב, 5 ברגל, 3 בתוך מבנה) מהמרחק הטוב ביותר עד עכשיו.
// לא סופרים זמן כשמדברים, בתפריט או כשהשליטה נעולה (h.idle). בנסיעה הזמן רץ לאט יותר — עוקפים רחוב, לא נתקעו.
const T0 = 30, AGAIN = 75, MAX = 5; // עד 5 רמזים לאותו מצב — מי שעזב את המחשב לא מקבל הודעות בלי סוף

export const dist = (d) => (d >= 1000 ? (d / 1000).toFixed(1) + ' ק"מ' : d < 20 ? Math.max(1, Math.round(d)) + " מ'" : Math.round(d / 10) * 10 + " מ'");
const SIDES = ['ישר לפניך', 'קדימה מימין', 'מימין', 'מאחור מימין', 'מאחוריך', 'מאחור משמאל', 'משמאל', 'קדימה משמאל'];
export function sideOf(p, t) {
  const want = Math.atan2(t.x - p.x, -(t.z - p.z));
  const rel = Math.atan2(Math.sin(want - (p.heading || 0)), Math.cos(want - (p.heading || 0)));
  return SIDES[(Math.round(rel / (Math.PI / 4)) + 8) % 8];
}

// i: { step, target, need, pos, phase, where? } → טקסט הרמז
export function autoHelp(i) {
  const { step: s, target: t, pos: p, need } = i;
  const d = t ? Math.hypot(t.x - p.x, t.z - p.z) : 0;
  const where = i.where ?? (t && d > 8 ? `${t.label ? t.label + ' — ' : ''}${dist(d)}, ${sideOf(p, t)}` : '');
  if (need === 'foot') return 'הדבר הבא נעשה ברגל: E ליציאה מהרכב';
  if (need === 'ashore') return 'היעד ביבשה: מתקרבים לאט למזח, ו-E ליציאה מהסירה';
  if (need === 'role' || need === 'vehicle') return where ? `מסומן במפה: ${where}. עומדים ליד ולוחצים E` : 'עמוד קרוב ולחץ E'; // רכב או סירה
  if (s.type === 'race') return 'עוברים דרך השערים לפי הסדר. Shift — ניטרו בקטע ישר';
  if (s.type === 'chase' && s.mode === 'pursue') return where ? `אל תאבד אותו: ${where}. נצמדים אליו כמה שניות` : 'נצמדים אליו כמה שניות';
  if (s.type === 'chase') return 'מתרחקים מהניידות ונכנסים לרחוב צדדי, עד שהכוכבים נעלמים';
  if (s.type === 'follow') return 'שומרים מרחק: לא קרוב מדי, ולא לאבד אותו מהעין';
  if (s.type === 'stunt') return 'G מעביר לנקודת התנופה. משם גז מלא, ישר לאמצע הרמפה';
  if (where) return p.room ? `${where} · החץ הזהוב מראה את המקום` : d > 60 ? `${where}. המסלול מסומן במפה (M)` : `${where} · לך אל החץ הזהוב`;
  // "R — הדלק את הרדיו" בתוך הרכב: המקש של השלב עצמו, לא "עמוד מול הסימן ולחץ F"
  const k = /^([A-Z]) (?:— )?(.*)/.exec(i.objective || '');
  if (k) return `${/^החזק: /.test(k[2]) ? 'החזק' : 'לחץ'} ${k[1]}: ${k[2].replace(/^החזק: /, '')}`;
  // עומדים ממש ליד היעד (הדלת לפניך): אין מרחק לומר, ובלי זה הרמז יצא ריק
  return t && i.objective ? `זה כאן, ממש לידך: ${i.objective}` : '';
}

// מהרמז הרביעי (כ-3.5 דק' בלי התקדמות) יש גם יציאה: "G — להתחיל את השלב מחדש" (engine.restartStep), עד שמתקדמים.
const OFFER = 4;
export const RESTART_TEXT = 'G — להתחיל את השלב מחדש';

// h: { canRestart() → bool, info() → {key, step, target, need, pos, objective, own, where, at} | null, idle() → bool, slow() → bool,
//      say(text | '', loud) — מציג ('' מוחק), emit(type, e) }
export function createGoals(h, o = {}) {
  const FIRST = o.first || T0, LOUD = o.loud || T0;
  let key = '', best = Infinity, t = 0, next = FIRST, n = 0, offer = false, on = false, step = '', first = '', obj = '';
  const clear = () => { if (on) { on = false; h.say('', false); } };
  const reset = (k) => { key = k; best = Infinity; t = 0; next = FIRST; n = 0; offer = false; clear(); };
  const textOf = (i) => {
    // קודם ההסבר של השלב, ובפעם השנייה גם לאן; אם אין הסבר — לאן ומה לוחצים
    // help של השלב כתוב על תחילתו ("קח את הארגז"); בשלב פנימי מאוחר יותר קודם מה שנכון עכשיו
    const auto = autoHelp(i), mine = i.need ? '' : i.own || (i.key.split('|')[2] === first ? i.step.help : auto ? '' : i.step.help) || '', w = n % 2 === 0 && mine && i.where && !mine.includes(i.where) ? i.where : '';
    return [mine || auto, w, offer ? RESTART_TEXT : ''].filter(Boolean).join(' · ');
  };
  return {
    tick(dt) {
      const i = h.info();
      if (!i) { if (key) reset(''); return; }
      if (i.step.id !== step) { step = i.step.id; first = i.key.split('|')[2]; }
      if (i.key !== key) reset(i.key);
      if (on && i.objective !== obj && /\d+\/\d+/.test(i.objective || '')) h.say(textOf(i), n >= 2); // המונה התקדם (m27: "2/4"): הרמז על המסך מתעדכן איתו
      obj = i.objective;
      const g = i.at || i.target, p = i.pos;
      if (g) {
        const d = Math.hypot(g.x - p.x, g.z - p.z), closer = p.room ? 3 : p.vid ? 12 : 5;
        if (best === Infinity) best = d; // אחרי רמז סופרים מהמקום הנוכחי — זו עוד לא התקדמות
        else if (d < best - closer) { best = d; t = 0; next = FIRST; if (n) { n = offer ? OFFER - 2 : 0; offer = false; clear(); } } // מתקדמים — הרמז יורד; ההצעה חוזרת אם שוב נתקעים
      }
      if (n >= MAX || h.idle()) return;
      t += h.slow && h.slow() ? dt * 0.5 : p.vid && Math.abs(p.kmh || 0) > 15 ? dt * 0.4 : dt;
      if (t < next) return;
      t = 0; next = n ? AGAIN : LOUD; n++;
      best = Infinity; // הסתובבו ורחקו — התקרבות מהמקום הנוכחי שוב נספרת
      offer = n >= OFFER && !!(h.canRestart && h.canRestart());
      const text = textOf(i);
      if (text) { on = true; h.say(text, n >= 2); h.emit('mission:hint', { stepId: i.step.id, n, text, loud: n >= 2 }); }
    },
    offer: () => offer,
    loud: () => on && n >= 2,
    restarted() { reset(key); }, // אחרי אתחול: ההצעה הבאה אחרי 3.5 דקות
    resume() { reset(key); t = FIRST - 8; }, // נטענה שמירה: מזכירים מהר מה עושים
    state: () => ({ key, t: Math.round(t), n, offer, loud: on && n >= 2 }),
  };
}
