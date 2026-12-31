// "שומר האור" · חדר המפות והרדיו: הקול מהים, המפה והספינה, הארון עם שושנת הרוחות · בונוס: מפת הכוכבים, הספינה שבבקבוק. מה שרואים: floors/f3_charts.js
import { face } from './geom.js';
export const MORSE = ['-----', '.----', '..---', '...--', '....-', '.....', '-....', '--...', '---..', '----.'], MSG = [4, 6]; // עמודה ואז שורה
export const STATION = { easy: 13, medium: 13, hard: 17 }, DECOY = { hard: 6 }, START = { easy: 9, medium: 3, hard: 3 }; // הסקאלה 0..20; ברמה הקשה יש גם תחנה מטעה
export const GRID = { easy: 8, medium: 8, hard: 10 }, TOWER = [2, 3], ROCKS = [[5, 6], [6, 6], [5, 7], [6, 7]], DEPTH = [[2, 7, 12], [7, 2, 18], [8, 5, 9], [1, 6, 15], [3, 8, 20], [7, 8, 14]];
export const DIR = ['צפון', 'צפון־מזרח', 'מזרח', 'דרום־מזרח', 'דרום', 'דרום־מערב', 'מערב', 'צפון־מערב'], NDIR = { easy: 8, medium: 8, hard: 16 }, ROSE0 = 1, SE = (m) => (3 * NDIR[m]) / 8;
export const STAR_POS = [[150, 40], [75, 100], [225, 100], [150, 100], [150, 235], [60, 190], [240, 190], [40, 40], [260, 40]];
export const STARS = { easy: [[0, 1], [0, 2], [1, 4], [2, 4]], medium: [[0, 3], [3, 4], [1, 3], [3, 2], [5, 4], [4, 6]], hard: [[0, 3], [3, 4], [1, 3], [3, 2], [5, 4], [4, 6], [1, 5], [2, 6]] }, SHAPE = { easy: 'עפיפון', medium: 'עוגן', hard: 'עוגן גדול' };
export const WORD = { easy: 'אור', medium: 'שחר', hard: 'אורה' }, VIEWS = { easy: 3, medium: 4, hard: 4 }, LETTERS = ['א', 'ב', 'ד', 'ה', 'ו', 'ח', 'ל', 'מ', 'ר', 'ש'];
/** סימני מורס: תמיד משמאל לימין, גם בתוך משפט בעברית (אחרת 4 נראה כמו 6) */
export const glyph = (d) => '\u2066' + MORSE[d].replace(/\./g, '●').replace(/-/g, '▬') + '\u2069';
const HEARD = `קודם ${glyph(MSG[0])} (עמודה), אחר כך ${glyph(MSG[1])} (שורה)`, TABLE = MORSE.map((_, d) => `${d} = ${glyph(d)}`).join(' · '), CLEAN = 'הכיוון מהמגדלור אל ספינת הדואר: דרום־מזרח.';
/** כמה הקליטה נקייה, 0..1 */
export function near(tune, m) { let c = Math.max(0, 1 - Math.abs(tune - STATION[m]) / 5); if (DECOY[m] != null) c = Math.max(c, 0.45 * Math.max(0, 1 - Math.abs(tune - DECOY[m]) / 3)); return c; }
export const tuneOf = (c) => c.st.tune ?? START[c.mode], roseOf = (c) => c.st.rose ?? ROSE0, viewOf = (c) => (c.st.turns || 0) % VIEWS[c.mode], wheelsOf = (c) => c.st.wheels || WORD[c.mode].split('').map(() => 2);
const HW = 4.3, at = (deg, out, u = 0) => { const p = face(HW, deg, out, u); return [p.x, p.z]; };
export const AT = { radio: at(0, 1.2, -0.4), morse: at(0, 1.2, 0.85), valve: at(315, 1.0, -0.2), baro: at(315, 0.95, 1.2), cabinet: at(45, 1.25), stars: at(90, 1.15), card: at(270, 1.2, -0.4), globe: at(270, 1.2, 0.5), bottle: at(180, 1.3), chart: [-0.4, -3.9], drawer: [0.65, -3.9] };
const names = (m) => STARS[m].map(([a, b]) => `\u2066${a + 1}-${b + 1}\u2069`).join(', ');

export default {
  n: 3, id: 'charts', name: 'חדר המפות והרדיו', enterText: 'רחש של רדיו ישן, ועל השולחן מפה גדולה. אולי ספינת הדואר מנסה לדבר עם המגדלור?',
  next(c) {
    const s = c.st;
    if (!c.solved('radio')) return !s.valve ? (c.has('radioValve') ? 'להתקין את הנורה ברדיו' : 'הרדיו מת. ליד הרדיו יש מדף, ועליו קופסה אדומה מרופדת') : !s.heard ? 'לכוון את הרדיו עד שהרעש נעלם ונשמעים צלילים' : 'להקשיב עד סוף ההודעה';
    if (!s.marked) return 'ההודעה היא שני מספרים במורס. הטבלה תלויה מעל הרדיו. לסמן את הספינה על מפת השולחן'; if (!c.solved('chart')) return 'מגירה נפתחה בשולחן המפות. לקחת ממנה את המצפן';
    if (!s.compass) return 'להתקין את המצפן בשקע העגול של הארון הגבוה'; if (!c.solved('cabinet')) return 'לסובב את שושנת הרוחות לדרום־מזרח, וללחוץ על הכפתור האדום';
    const b = []; if (!c.solved('stars')) b.push('מפת הכוכבים'); if (!c.solved('bottle')) b.push('הספינה שבבקבוק'); return 'לעלות במדרגות אל חדר השעון' + (b.length ? '. נשאר גם בונוס: ' + b.join(' ו') : '');
  },
  items: {
    radioValve: { name: 'נורת רדיו', desc: 'שפופרת זכוכית עדינה, עטופה בצמר גפן', icon: '<rect x="24" y="8" width="16" height="36" rx="8" fill="#f1dca8" stroke="#8a6a1e" stroke-width="3"/><rect x="22" y="42" width="20" height="10" rx="2" fill="#b08a2a"/><path d="M28 50v8M36 50v8" stroke="#d8b060" stroke-width="3"/><path d="M32 36V18" stroke="#c9792a" stroke-width="3"/>' },
    brassCompass: { name: 'מצפן פליז', desc: 'המחט שלו תמיד מצביעה צפונה', icon: '<circle cx="32" cy="32" r="22" fill="#d9a74a" stroke="#6e4f12" stroke-width="4"/><circle cx="32" cy="32" r="16" fill="#1b2a44"/><path d="M32 18l5 14h-10z" fill="#d94a3a"/><path d="M32 46l5-14h-10z" fill="#f4efe0"/>' },
  },
  spots(c) {
    const s = c.st, L = [], add = (id, p, r, text, run, when, o) => L.push({ id, at: p, r, text, run, when, ...o });
    add('radio', AT.radio, 0.95, () => (c.solved('radio') ? 'לשמוע שוב את ההודעה' : s.valve ? 'לכוון את הרדיו' : c.has('radioValve') ? 'להתקין את הנורה ברדיו' : 'הרדיו מת'), () => radio(c));
    add('morse', AT.morse, 0.7, 'טבלת קוד מורס', () => { c.sfx('paper'); c.note('טבלת מורס לספרות: ' + TABLE); look(c, 'טבלת קוד מורס', 'morse', 'נקודה היא צליל קצר, קו הוא צליל ארוך. קוראים משמאל לימין'); });
    add('valveBox', AT.valve, 0.95, 'קופסה אדומה מרופדת', () => { s.box = true; c.sfx('creak'); if (s.valve) return c.say('הקופסה ריקה. הנורה כבר ברדיו.'); if (c.has('radioValve')) return c.say('הקופסה ריקה. הנורה כבר אצלך.'); c.give('radioValve', 'בתוך צמר גפן: נורת רדיו שלמה.'); c.progress('radio', 'שלב 1 מתוך 3: להתקין את הנורה ברדיו'); c.note('נורת הרדיו הייתה בקופסה האדומה שעל המדף.'); });
    add('seaChart', AT.chart, 0.75, () => (s.marked ? 'להסתכל על מפת הים' : c.solved('radio') ? 'לסמן את הספינה על המפה' : 'מפת הים הגדולה'), () => chart(c), () => !s.marked || c.solved('chart'));
    add('chartDrawer', AT.drawer, s.marked ? 1.3 : 0.7, () => (s.marked ? 'לקחת את המצפן מהמגירה' : 'לוח חלק מתחת לשולחן'), () => { if (!s.marked) { c.sfx('locked'); return c.say('לוח בלי ידית. משהו מחזיק אותו סגור, אולי מגנט שמחכה למשהו על המפה.'); } c.give('brassCompass', 'במגירה היה מצפן פליז קטן.'); c.note('המחט של המצפן מצביעה תמיד צפונה (האות צ).'); c.progress('cabinet', 'שלב 2 מתוך 3: להתקין את המצפן בארון'); c.solve('chart'); }, () => !c.solved('chart'));
    add('roseCabinet', AT.cabinet, 1.0, () => (c.solved('cabinet') ? 'ארון המפות' : !s.compass ? (c.has('brassCompass') ? 'להתקין את המצפן בארון' : 'ארון נעול, עם שושנת רוחות') : 'לכוון את שושנת הרוחות'), () => cabinet(c));
    add('starMap', AT.stars, 1.0, () => (s.stars && !c.solved('stars') ? 'לקחת את צדף הזהב' : 'מפת הכוכבים'), () => stars(c));
    add('starCard', AT.card, 0.65, 'הכרטיס של זלמן', () => { s.card = true; c.sync(); c.sfx('paper'); c.note(`הכרטיס של זלמן: ${SHAPE[c.mode]}, ${STARS[c.mode].length} קווים בין הכוכבים: ${names(c.mode)}.`); look(c, 'הכרטיס של זלמן', 'card', '"את הצורה הזאת אני מחפש בשמיים כל לילה." סבא זלמן'); });
    add('globe', AT.globe, 0.6, 'לסובב את הגלובוס', () => { c.h.spin = (c.h.spin || 0) + 1.6; c.sfx('slide'); c.say('הגלובוס מסתובב. האי שלנו קטן מכדי שיראו אותו.'); });
    add('baro', AT.baro, 0.6, 'הברומטר', () => c.say('המחט למטה: סערה חזקה. זלמן מביט בו כל ערב.'));
    add('bottle', AT.bottle, 1.0, () => (s.bottle && !c.solved('bottle') ? 'לקחת את צדף הזהב' : 'ספינה בבקבוק'), () => bottle(c));
    return L;
  },
  puzzles: {
    radio: { kind: 'main', title: 'הקול מהים', hints(c) {
      const s = c.st, m = c.mode, S = STATION[m], t = tuneOf(c), d = S - t;
      if (!s.valve) return c.has('radioValve') ? ['הנורה בתיק. לאיזה מכשיר בחדר חסרה נורה?', 'בראש הרדיו יש שקע עגול וריק.', 'גש לרדיו ולחץ F.'] : ['הרדיו מת. בדוק מה חסר לו, ומה יש על המדף שלידו.', 'חסרה לו נורה, שפופרת זכוכית. יש אחת בקופסה אדומה.', 'גש למדף שמשמאל לרדיו, וקח את הנורה מהקופסה האדומה.'];
      if (!s.heard) return ['לרדיו יש סקאלה עם מחוג, ושני כפתורים.', 'ככל שהרעש נחלש והעין הירוקה מתבהרת, התחנה קרובה.' + (c.easy ? ' יש גם סימן ירוק על הסקאלה.' : '') + (c.hard ? ' יש מקום אחד שמטעה: הרעש נחלש שם, אבל אין הודעה.' : ''), `התחנה על המספר ${S}. המחוג עכשיו על ${t}: ${Math.abs(d)} לחיצות ${d > 0 ? 'ימינה' : 'שמאלה'}.`];
      return ['אתה על התחנה. הקשב עד סוף ההודעה.', 'שתי קבוצות של צלילים, קצרים וארוכים. הן נרשמות בפנקס.', 'חכה כמה שניות, והחידה תיפתר כשההודעה תסתיים.']; },
      onSolve(c) { c.progress('chart', 'שלב 2 מתוך 3: לסמן על המפה את מקום הספינה'); c.say('ההודעה הסתיימה. הספינה שלחה את מקומה: עמודה, ואחריה שורה.'); } },
    chart: { kind: 'main', title: 'המפה והספינה', hints(c) {
      const s = c.st; if (!c.solved('radio')) return ['המפה עוד לא אומרת איפה הספינה. מי יכול לספר?', 'הספינה מדברת דרך הרדיו.', 'פתור קודם את "הקול מהים": הרדיו משמיע שני מספרים.'];
      if (!s.marked) return ['ההודעה רשומה בפנקס בנקודות וקווים. טבלת המורס תלויה מעל הרדיו.', 'כל קבוצה היא ספרה. הראשונה היא העמודה (המספרים בראש המפה), והשנייה היא השורה (המספרים בצד).', `${glyph(MSG[0])} היא ${MSG[0]}, ו־${glyph(MSG[1])} היא ${MSG[1]}. הזז את הספינה לעמודה ${MSG[0]}, שורה ${MSG[1]}, ולחץ "לסמן".`];
      return ['משהו זז בשולחן.', 'המגנט שחרר מגירה בלי ידית.', 'גש לצד ימין של השולחן, וקח את המצפן מהמגירה.']; }, onSolve(c) { c.say('מצפן פליז. בארון הגבוה יש שקע עגול בדיוק בגודל הזה.'); } },
    cabinet: { kind: 'main', title: 'הארון עם שושנת הרוחות', hints(c) {
      const s = c.st, n = NDIR[c.mode], need = (SE(c.mode) - roseOf(c) + n) % n;
      if (!s.compass) return ['באמצע שושנת הרוחות שעל הארון יש חור עגול וריק.', 'חסר שם מצפן. הוא במגירה של שולחן המפות.', c.solved('chart') ? 'המצפן בתיק. גש לארון ולחץ F.' : 'סמן את הספינה על המפה, קח את המצפן מהמגירה, וגש לארון.'];
      return ['הטבעת סביב המצפן מסתובבת, ויש עליה חץ אדום.', `האות צ היא צפון. החץ צריך להצביע לכיוון שרשום בפנקס: דרום־מזרח, באלכסון למטה וימינה. כל לחיצה היא ${n === 8 ? 'שמינית' : 'חלק אחד מ־16 של'} סיבוב.`, need ? `${need} לחיצות על "לסובב ימינה", ואז הכפתור האדום.` : 'החץ כבר על דרום־מזרח. לחץ על הכפתור האדום.']; }, onSolve(c) { c.say('בארון: המפות הישנות של זלמן, מגולגלות יפה. ובצד, דף קרוע.'); } },
    stars: { kind: 'bonus', title: 'מפת הכוכבים', hints(c) {
      const m = c.mode, n = STARS[m].length; if (c.st.stars) return ['המפה נפתחה כמו דלת.', 'מאחוריה יש מחבוא.', 'גש למפת הכוכבים ולחץ F.'];
      return c.st.card ? ['בוחרים כוכב, ואז כוכב שני, ונמתח ביניהם קו. שוב אותו דבר מוחק את הקו.', `הצורה: ${SHAPE[m]}, ${n} קווים בדיוק. ${c.hard ? 'יש כוכבים שלא שייכים לצורה. ' : ''}הסדר לא חשוב.`, `הקווים: ${names(m)}.`] : ['על שולחן הכתיבה שמתחת לחלון מונח כרטיס של זלמן.', `בכרטיס מצויר ${SHAPE[m]}: ${n} קווים בין כוכבים.`, `חבר את הכוכבים לפי המספרים: ${names(m)}.`]; } },
    bottle: { kind: 'bonus', title: 'הספינה שבבקבוק', hints(c) {
      const m = c.mode, w = WORD[m]; if (c.st.bottle) return ['מגירה קטנה נפתחה.', 'היא מתחת לבקבוק.', 'גש לבקבוק ולחץ F.'];
      return [`הבקבוק עומד על כן שמסתובב. מכל צד רואים מפרש אחר.`, `כל סיבוב הוא ${VIEWS[m] === 3 ? 'שליש' : 'רבע'}. המפרש הראשון הוא האות הראשונה, והגלגלת הראשונה היא הימנית.`, `המילה היא "${w}".`]; } },
  },
};
/** מסתכלים מקרוב על משהו בחדר */
const look = (c, title, pose, text) => c.focus({ title, ...c.h.pose[pose], status: () => text, buttons: () => [{ id: 'ok', label: 'הבנתי' }], press: () => c.unfocus() });

// ---------- הרדיו ----------
function plan() { let t = 0.3; const ev = []; for (const d of MSG) { for (const ch of MORSE[d]) { const L = ch === '.' ? 0.13 : 0.39; ev.push([t, t + L]); t += L + 0.13; } t += 0.5; } return { ev, total: t + 0.3, t: 0 }; }
function play(c) { const p = (c.h.plan = plan()); for (const [a, b] of p.ev) c.tone(720, b - a, { vol: 0.14, at: a }); }
function radio(c) {
  const s = c.st; if (c.solved('radio')) { if (!c.h.plan) play(c); return c.say('הרדיו משמיע שוב: ' + HEARD); }
  if (!s.valve) { if (!c.has('radioValve')) return c.say('הרדיו מת. בראשו שקע ריק: חסרה נורת רדיו. אולי במדף?'); s.valve = true; s.tune ??= START[c.mode]; c.take('radioValve'); c.sfx('spark'); c.tone(220, 0.5, { type: 'triangle', vol: 0.12, to: 440 }); c.progress('radio', 'שלב 2 מתוך 3: לכוון את הרדיו על התחנה'); c.note('הרדיו עובד. מסובבים את הכפתורים עד שהרעש נעלם והעין הירוקה מאירה.'); return c.say('הנורה זוהרת בכתום, והרדיו מתעורר ברעש. עכשיו אפשר לכוון אותו.'); }
  c.focus({ title: 'הרדיו', puzzle: 'radio', ...c.h.pose.radio, status() { const k = near(tuneOf(c), c.mode); return c.h.plan ? 'הודעה! צלילים קצרים וארוכים…' : `המחוג על ${tuneOf(c)}. ${k >= 1 ? 'נקי לגמרי' : k > 0.7 ? 'הרעש כמעט נעלם' : k > 0.3 ? 'הרעש נחלש' : 'רעש חזק'}`; },
    buttons: () => [{ id: 'r', label: 'לסובב ימינה' }, { id: 'l', label: 'לסובב שמאלה' }], press: (id) => knob(c, id === 'r' ? 1 : -1) });
}
function knob(c, dir) {
  const s = c.st, m = c.mode, t = tuneOf(c), n = Math.max(0, Math.min(20, t + dir)); if (c.solved('radio') || s.heard) return; if (n === t) { c.sfx('locked'); return c.say(dir > 0 ? 'סוף הסקאלה.' : 'תחילת הסקאלה.'); }
  s.tune = n; c.sfx('click'); c.tone(500 + n * 30, 0.05, { type: 'square', vol: 0.04 }); c.sync();
  if (n === STATION[m]) { s.heard = true; c.progress('radio', 'שלב 3 מתוך 3: להקשיב להודעה עד הסוף'); play(c); c.say('הרעש נעלם, ונשמעים צלילים קצרים וארוכים: הודעה בקוד מורס!'); c.note('ספינת הדואר שידרה במורס (קוראים משמאל לימין): ' + HEARD + '.'); if (!c.hard) c.note('טבלת מורס לספרות: ' + TABLE); }
  else if (n === DECOY[m]) c.say('הרעש נחלש קצת, אבל אין הודעה. זה לא המקום.');
}
/** כל צעד (מ-floors/f3): סוף ההודעה, והרעש של הכוונון. מחזיר אם נשמע עכשיו צליל */
export function tick(c, dt) {
  const s = c.st, h = c.h, p = h.plan; let on = false; if (p) { p.t += dt; on = p.ev.some(([a, b]) => p.t >= a && p.t <= b); if (p.t > p.total) h.plan = null; }
  if (s.heard && !c.solved('radio') && !h.plan) { if (c.easy) c.note(`פענוח ההודעה: ${MSG[0]} ואז ${MSG[1]}.`); c.solve('radio'); }
  if (s.valve && !c.solved('radio') && !h.plan && c.focused && c.focused.puzzle === 'radio' && (h.stat = (h.stat || 0) - dt) <= 0) { h.stat = 0.3; const t = tuneOf(c); c.hiss(0.36, { f: 1300 + t * 90, q: 0.6, vol: 0.2 * (1 - 0.93 * near(t, c.mode)) + 0.01, att: 0.05 }); if (DECOY[c.mode] != null && Math.abs(t - DECOY[c.mode]) <= 1) c.tone(300 + Math.random() * 40, 0.25, { type: 'triangle', vol: 0.035 }); }
  return on;
}
// ---------- המפה ----------
function chart(c) {
  const s = c.st, N = GRID[c.mode]; if (s.marked) return look(c, 'מפת הים', 'chart', CLEAN); if (!c.solved('radio')) return look(c, 'מפת הים', 'chart', 'מגדלור, סלעים ורשת. אין סימן של ספינה. אולי הרדיו יגיד איפה היא?');
  s.cell ||= [1, 1]; c.sync();
  c.focus({ title: 'המפה', puzzle: 'chart', ...c.h.pose.chart, status: () => (s.marked ? CLEAN : `הספינה: עמודה ${s.cell[0]}, שורה ${s.cell[1]}${c.hard ? '' : ` · ההודעה: ${HEARD}`}${s.miss && c.easy ? ` · פענוח: ${MSG[0]} ואז ${MSG[1]}` : ''}`),
    buttons: () => [{ id: 'r', label: 'ימינה' }, { id: 'l', label: 'שמאלה' }, { id: 'u', label: 'למעלה' }, { id: 'd', label: 'למטה' }, { id: 'mark', label: 'לסמן' }],
    press(id) {
      if (s.marked) return; const q = s.cell, D = { r: [1, 0], l: [-1, 0], u: [0, -1], d: [0, 1] }[id]; if (D) { const x = q[0] + D[0], y = q[1] + D[1]; if (x < 1 || y < 1 || x > N || y > N) return c.sfx('locked'); s.cell = [x, y]; c.sfx('slide'); return; }
      if (q[0] !== MSG[0] || q[1] !== MSG[1]) { s.miss = (s.miss || 0) + 1; return c.wrong(q[0] === MSG[0] ? 'העמודה נכונה, השורה לא.' : q[1] === MSG[1] ? 'השורה נכונה, העמודה לא.' : 'זה לא המקום. העמודה קודם, ואז השורה.'); }
      s.marked = true; c.sfx('unlock'); c.sfx('drawer'); c.tone(180, 0.3, { type: 'triangle', vol: 0.2 }); c.note(`הספינה בעמודה ${MSG[0]}, שורה ${MSG[1]}. ${CLEAN}`); c.progress('chart', 'שלב 3 מתוך 3: לקחת את המצפן מהמגירה'); c.sync(); c.say('קליק! מגנט מתחת למפה שחרר מגירה. ' + CLEAN); c.sleep(2600).then(() => { if (c.focused && c.focused.puzzle === 'chart') c.unfocus(); });
    } });
}
// ---------- הארון ----------
function cabinet(c) {
  const s = c.st, n = NDIR[c.mode]; if (c.solved('cabinet')) return c.say('המפות הישנות של זלמן. לא נוגעים, הוא מכיר כל קיפול.');
  if (!s.compass) { if (!c.has('brassCompass')) { c.sfx('locked'); return c.say('נעול. במרכז שושנת הרוחות יש חור עגול, וחסר בו משהו.'); } s.compass = true; c.take('brassCompass'); c.sfx('click'); c.sfx('unlock'); c.progress('cabinet', 'שלב 3 מתוך 3: לכוון את החץ לדרום־מזרח'); c.note('המצפן בארון. מסובבים את הטבעת עד שהחץ האדום מצביע אל הספינה, ולוחצים על הכפתור האדום.'); return c.say('המצפן יושב בשקע בדיוק. המחט מצביעה צפונה, והטבעת סביבו משתחררת.'); }
  c.focus({ title: 'שושנת הרוחות', puzzle: 'cabinet', ...c.h.pose.rose, status() { const i = roseOf(c); return 'החץ האדום על: ' + (n === 8 ? DIR[i] : i % 2 ? 'בין שני כיוונים' : DIR[i / 2]); }, buttons: () => [{ id: 'r', label: 'לסובב ימינה' }, { id: 'l', label: 'לסובב שמאלה' }, { id: 'go', label: 'הכפתור האדום' }],
    press(id) { if (s.open) return; if (id !== 'go') { s.rose = (roseOf(c) + (id === 'r' ? 1 : n - 1)) % n; c.sfx('gear'); return c.sync(); } c.h.btn = 1; c.sfx('click'); if (roseOf(c) !== SE(c.mode)) return c.wrong('המנעול לא זז. לאיזה כיוון נמצאת הספינה? זה רשום בפנקס.'); s.open = true; c.sfx('unlock'); c.sfx('door'); c.sync(); c.say('קליק! הדלתות נפתחות לאט.'); c.sleep(900).then(() => c.solve('cabinet')); } });
}
// ---------- הכוכבים ----------
function stars(c) {
  const s = c.st, E = STARS[c.mode], key = (a, b) => (a < b ? a + '-' + b : b + '-' + a), T = new Set(E.map(([a, b]) => key(a, b))); if (c.solved('stars')) return c.say('המחבוא שמאחורי הכוכבים ריק.'); if (s.stars) return c.solve('stars');
  s.edges ||= []; s.sel = -1; const sync = () => c.sync();
  c.focus({ title: 'מפת הכוכבים', puzzle: 'stars', ...c.h.pose.stars, status: () => (s.sel >= 0 ? `כוכב ${s.sel + 1}, ואל איזה כוכב?` : `בוחרים שני כוכבים. קווים: ${s.edges.length} מתוך ${E.length}`), buttons: () => [...STAR_POS.map((_, i) => ({ id: String(i), label: 'כוכב', on: s.sel === i })), { id: 'x', label: 'נקה' }],
    press(id) {
      if (s.stars) return; if (id === 'x') { s.edges = []; s.sel = -1; c.sfx('click'); return sync(); } const i = +id; c.tone(523 * 2 ** (i / 12), 0.25, { vol: 0.09 }); if (s.sel < 0) { s.sel = i; return sync(); } if (s.sel === i) { s.sel = -1; return sync(); }
      const k = key(s.sel, i), at = s.edges.indexOf(k); if (at >= 0) s.edges.splice(at, 1); else s.edges.push(k); s.sel = -1; sync(); if (s.edges.length === T.size && s.edges.every((q) => T.has(q))) { s.stars = true; c.sfx('unlock'); c.say(`${SHAPE[c.mode]} של כוכבים! המפה נפתחת כמו דלת, ומשהו נוצץ מאחוריה.`); c.sleep(900).then(() => { c.unfocus(); c.sync(); }); }
    }, onClose: () => { s.sel = -1; } });
}
// ---------- הבקבוק ----------
function sail(c) { const v = viewOf(c), w = WORD[c.mode]; if (v < w.length) c.note(`מפרש ${v + 1} בספינה שבבקבוק: האות ${w[v]}.`); }
function bottle(c) {
  const s = c.st, w = WORD[c.mode]; if (c.solved('bottle')) return c.say('כמה סבלנות צריך כדי להכניס ספינה לבקבוק.'); if (s.bottle) return c.solve('bottle'); s.wheels ||= wheelsOf(c); sail(c);
  c.focus({ title: 'הספינה שבבקבוק', puzzle: 'bottle', ...c.h.pose.bottle, status: () => (s.bottle ? 'מגירה קטנה נפתחה!' : viewOf(c) < w.length ? `מפרש ${viewOf(c) + 1} מתוך ${w.length}. קוראים מימין לשמאל` : 'מפרש ריק. ממשיכים לסובב'), buttons: () => [{ id: 'turn', label: 'לסובב' }, ...s.wheels.map((v, i) => ({ id: 'w' + i, label: `גלגלת: ${LETTERS[v]}` }))],
    press(id) { if (s.bottle) return; if (id === 'turn') { s.turns = (s.turns || 0) + 1; c.sfx('slide'); sail(c); return; } const i = +id[1]; s.wheels[i] = (s.wheels[i] + 1) % LETTERS.length; c.sfx('click'); if (s.wheels.every((v, k) => LETTERS[v] === w[k])) { s.bottle = true; c.sfx('unlock'); c.sfx('drawer'); c.say(`"${w}"! מגירה קטנה נפתחת מתחת לבקבוק.`); c.sleep(1500).then(() => c.unfocus()); } c.sync(); } });
}
