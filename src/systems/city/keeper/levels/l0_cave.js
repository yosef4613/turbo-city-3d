// "שומר האור" · מערת הצדפים, הקומה הסודית שמתחת למגדלור: הקריסטלים המזמרים, קרן הירח, התיבה של זלמן · בונוס: המדוזות, כוכבי הים. מה שרואים: floors/f0_cave.js
// כל רמז וכל בדיקה קוראים את אותם נתונים. הקריסטלים והחריצים נספרים מימין לשמאל, כמו הכפתורים.
export const NOTES = [72, 74, 76, 79, 81];
export const MEL = { easy: [[1, 3, 5], [2, 4, 3, 1]], medium: [[1, 3, 5], [2, 4, 3, 1], [5, 3, 4, 2, 1]], hard: [[2, 4, 1, 5], [3, 1, 4, 2, 5], [5, 2, 4, 1, 3, 2]] };
// שולחן הקרן: '.' ריק · '#' סלע · 'T' הדיסק · '/' או '\' מראה, והכיוון שלה בהתחלה
export const GRID = { easy: { start: 1, rows: ['.....', './#..', '..#..', './.T.'] }, medium: { start: 1, rows: ['...T.', './#..', '..#..', './.\\.'] }, hard: { start: 1, rows: ['..\\..', './#..', '..#\\T', './.\\.'] } };
export const SZ = [1.0, 0.6, 1.4, 0.8, 1.2], SH = { easy: [0, 1, 2], medium: [0, 1, 2, 3], hard: [0, 1, 2, 3, 4] }, SHELL = ['עגול', 'מפוספס', 'מסולסל', 'מצולע', 'ארוך'];
export const WHEEL = { easy: 2, medium: 4, hard: 5 }, JN = { easy: 4, medium: 6, hard: 8 }, SN = { easy: 5, medium: 5, hard: 7 };
export const CARVE = 'למי שאסף את כל הצדפים: הסוד שלי. זלמן, בן 10', LETTER = 'כשהייתי ילד מצאתי את המערה הזאת. עכשיו היא שלך, נתי. תדליק את האור בשבילי.';
export const JELLY = [['תכלת', '#5cecff'], ['ורודה', '#ff7ae0'], ['כחולה', '#7d90ff'], ['ירוקה', '#62ffb0'], ['צהובה', '#ffe45c'], ['אדומה', '#ff6f6f'], ['כתומה', '#ffa54a'], ['סגולה', '#c07cff']];
// איפה כל דבר. x ימינה, z — מהכניסה פנימה (שלילי). ‏[x, z, איפה עומדים x, z, הרמז]
export const SHELL_AT = [[-2.9, -2.9, -2.5, -2.4, 'משמאל לכניסה, לפני הבריכה הגדולה'], [-7.2, -8.4, -6.6, -8.3, 'מאחורי הבריכה הגדולה, ליד הקיר'], [3.6, -4.0, 3.1, -4.1, 'על החול שליד הפנס הישן'], [-2.2, -10.5, -2.3, -9.9, 'לרגלי הקריסטלים המזמרים'], [5.9, -2.9, 5.3, -3.1, 'בפינה שמימין לכניסה']];
export const STAR_AT = [[-6.6, -3.0, -5.5, -3.1, 'על הסלע שמשמאל לכניסה'], [2.2, -9.2, 1.0, -8.7, 'בתוך הבריכה הקטנה'], [4.0, -1.8, 3.1, -1.9, 'מאחורי הפנס הישן'], [-7.9, -9.9, -7.3, -9.4, 'על המדף הגבוה שמאחורי קרן הצדף'], [1.8, -1.35, 1.25, -1.7, 'ליד קשת הכניסה'], [-2.7, -13.2, -2.7, -12.6, 'מאחורי הקריסטלים המזמרים'], [-4.3, -1.7, -4.1, -2.3, 'בין השושנות הזוהרות, משמאל לכניסה']];
export const AT = { horn: [-5.3, -9.3], crystals: [0, -10.3], cleft: [-0.1, -6.3], table: [1.4, -3.8], disc: [4.2, -11.6], rock: [3.6, -7.4], wheel: [5.5, -6.3], chest: [5.5, -7.8], lagoon: [-1.9, -5.6], lantern: [2.75, -2.9], carve: [2.7, -10.8] };

const DR = [-1, 0, 1, 0], DC = [0, 1, 0, -1], FS = [1, 0, 3, 2], BS = [3, 2, 1, 0]; // הכיוונים: 0 למעלה, 1 ימינה, 2 למטה, 3 שמאלה. FS — מראה '/', BS — מראה '\'
export const orderOf = (m) => SH[m].slice().sort((a, b) => SZ[a] - SZ[b]);
export function mirrorsOf(g) { const o = []; g.rows.forEach((row, r) => [...row].forEach((ch, c) => { if (ch === '/' || ch === '\\') o.push({ r, c, init: ch === '\\' }); })); return o; }
/** הקרן לאורך השולחן. rot[i] — true: '\'. segs: {r, c, in, out (‎-1: נעצרת), stop} */
export function sim(g, rot) {
  const R = g.rows.length, C = g.rows[0].length, mi = {}, segs = []; mirrorsOf(g).forEach((m, i) => { mi[m.r + ',' + m.c] = i; }); let r = g.start, c = 0, d = 1, hit = false;
  for (let n = 0; n < 40 && r >= 0 && r < R && c >= 0 && c < C; n++) {
    const ch = g.rows[r][c]; if (ch === '#') { segs.push({ r, c, in: d, out: -1, stop: 1 }); break; } if (ch === 'T') { segs.push({ r, c, in: d, out: -1 }); hit = true; break; }
    const k = mi[r + ',' + c], nd = k === undefined ? d : rot[k] ? BS[d] : FS[d]; segs.push({ r, c, in: d, out: nd }); d = nd; r += DR[d]; c += DC[d];
  }
  return { segs, hit };
}
export const SOL = {}; for (const m in GRID) { const g = GRID[m], n = mirrorsOf(g).length; for (let b = 0; b < 1 << n && !SOL[m]; b++) { const rot = Array.from({ length: n }, (_, i) => !!((b >> i) & 1)); if (sim(g, rot).hit) SOL[m] = rot; } }

const icon = (s, f) => `<g transform="translate(32 56) scale(${(s / 1.4).toFixed(2)}) translate(-32 -56)"><path d="M32 56L7 31Q8 11 32 9q24 2 25 22z" fill="${f}" stroke="#7d5a4a" stroke-width="3" stroke-linejoin="round"/><path d="M32 56L19 14M32 56V9M32 56l13-42" stroke="#7d5a4a" stroke-width="2" fill="none"/></g>`;
export const SHELL_COL = ['#ffd9c8', '#ff9a56', '#b98cff', '#4fe0d0', '#ff7f8e'];
const items = { letter0: { name: 'מכתב מסבא זלמן', desc: 'היה בתיבה שבמערה', icon: '<rect x="10" y="16" width="44" height="32" rx="3" fill="#f1e4c8" stroke="#8b6a3a" stroke-width="2"/><path d="M10 18l22 18 22-18" fill="none" stroke="#8b6a3a" stroke-width="2"/>', view: () => letter() } };
SHELL.forEach((n, i) => { items['cshell' + i] = { name: 'צדף ' + n, desc: 'מתאים לחריץ בתיבה. כדאי להשוות גדלים', icon: icon(SZ[i], SHELL_COL[i]) }; });
const letter = (then) => ({ title: 'מכתב מסבא זלמן', html: `<div style="background:#f3e6c6;color:#4a2f12;border-radius:10px;padding:26px 30px;font-size:25px;line-height:1.55">${LETTER}<p style="margin:14px 0 0;font-weight:800">סבא זלמן</p></div>`, note: `מכתב מסבא זלמן: "${LETTER}"`, then });
const freq = (m) => 440 * 2 ** ((m - 69) / 12), have = (c) => SH[c.mode].filter((i) => c.has('cshell' + i)), round = (c) => Math.min(c.st.echo || 0, MEL[c.mode].length - 1), RTL = (a) => a.join(' ← ');

export default {
  n: 0, id: 'cave', name: 'מערת הצדפים', enterText: `השער נפתח. מערה זוהרת, וריח של מלח. על הקיר חרוט: "${CARVE}"`,
  next(c) {
    const s = c.st, m = c.mode, need = WHEEL[m], N = MEL[m].length;
    if (!c.solved('echo')) return !s.heard ? 'לתקוע בקרן הצדף הגדולה שמשמאל, בעומק המערה' : `לחזור על המנגינה בקריסטלים (סיבוב ${round(c) + 1} מתוך ${N})`;
    if (!c.solved('beam')) return 'קרן ירח יורדת מהתקרה אל שולחן האבן. לסובב את המראות עד שהיא מגיעה אל הדיסק הזהוב';
    if ((s.wheel || 0) < need) return 'הסלע שקע. בפנים יש גלגל אדום שמוריד את המים';
    if (!c.solved('chest')) { const k = have(c).length, n = SH[m].length; return k < n ? `לאסוף צדפים מהחול (${k} מתוך ${n})` : 'לסדר את הצדפים בחריצים של התיבה, מהקטן אל הגדול'; }
    const b = []; if (!c.solved('jelly')) b.push('המדוזות הזוהרות'); if (!c.solved('starfish')) b.push('כוכבי הים'); return b.length ? 'הסוד נמצא. נשאר גם בונוס: ' + b.join(' ו') : 'הסוד נמצא. אפשר לצאת בקשת, חזרה אל החוף';
  },
  items,
  spots(c) {
    const s = c.st, m = c.mode, L = [], add = (id, p, r, text, run, when) => L.push({ id: 'cv_' + id, at: [p[0], p[1]], r, text, run, when });
    add('horn', AT.horn, 1.0, 'לתקוע בקרן הצדף', () => playEcho(c));
    add('crystals', AT.crystals, 1.5, () => (c.solved('echo') ? 'לנגן בקריסטלים' : 'הקריסטלים המזמרים'), () => { if (!s.heard) { ring(c, 2, 0.05); return c.say('הקריסטל מצלצל חלש ושותק. הוא מחכה למנגינה. קרן הצדף הגדולה שמשמאל מנגנת אותה.'); } crystals(c); });
    add('cleft', AT.cleft, 0.9, 'להביט בסדק שבתקרה', () => { s.cleft = true; c.progress('beam', 'שלב 2 מתוך 3: לסובב את המראות על השולחן'); c.note('קרן הירח יורדת מהסדק אל שולחן האבן. מראות הצדפים שעל השולחן מכוונות אותה.'); c.say('סדק צר, ודרכו יורדת קרן ירח בדיוק אל שולחן האבן. על השולחן יש מראות צדפים שמסתובבות.'); }, () => !c.solved('beam'));
    add('table', AT.table, 1.05, () => (c.solved('beam') ? 'שולחן המראות' : 'לכוון את מראות הצדפים'), () => table(c));
    add('disc', AT.disc, 1.0, 'להסתכל על הדיסק', () => { if (c.solved('beam')) return c.say('הדיסק זוהר בזהב. הקרן פתחה את הסלע.'); s.disc = true; c.progress('beam', 'שלב 2 מתוך 3: לסובב את המראות על השולחן'); c.note('על דיסק האבן חרוט: "קרן שמגיעה אל הלב פותחת את הסלע".'); c.say('דיסק אבן עגול, ועליו חרוט: "קרן שמגיעה אל הלב פותחת את הסלע".'); });
    add('rock', AT.rock, 1.1, 'סלע גדול חוסם', () => { c.sfx('locked'); c.say('סלע ענק, בלי ידית ובלי חור מנעול. חרוטה עליו שמש. אולי אור פותח אותו.'); }, () => !c.solved('beam'));
    add('wheel', AT.wheel, 0.8, 'לסובב את הגלגל האדום', () => wheel(c), () => c.solved('beam') && (s.wheel || 0) < WHEEL[m]);
    add('chest', AT.chest, 0.95, () => (c.solved('chest') ? 'לקרוא את המכתב' : s.open ? 'לקחת את המכתב מהתיבה' : 'התיבה של זלמן'), () => chest(c), () => c.solved('beam'));
    SHELL_AT.forEach((q, i) => add('shell' + i, [q[2], q[3]], 0.85, 'להרים את הצדף', () => { c.give('cshell' + i, false); c.note(`צדף ${SHELL[i]} היה ${q[4]}.`); const k = have(c).length, n = SH[m].length; if (c.solved('beam')) c.progress('chest', `שלב 3 מתוך 4: צדפים (${k} מתוך ${n})`); c.say(k < n ? `צדף ${SHELL[i]}. הוא בתיק (${k} מתוך ${n}).` : `צדף ${SHELL[i]}. כל הצדפים אצלך! מקומם בתיבה של זלמן.`); }, () => SH[m].includes(i) && !c.has('cshell' + i) && !c.solved('chest') && !s.open));
    add('jelly', AT.lagoon, 1.2, () => (c.solved('jelly') ? 'הבריכה הזוהרת' : 'לאסוף אור מהמדוזות'), () => { if (c.solved('jelly')) return c.say('האורות של המדוזות זוהרים בתקרה, כמו כוכבים.'); jelly(c); });
    STAR_AT.forEach((q, i) => add('star' + i, [q[2], q[3]], 0.75, 'לגעת בכוכב ים', () => { const n = SN[m]; (s.stars ||= []).push(i); c.sfx('chime'); c.note(`כוכב ים: ${q[4]}.`); c.progress('starfish', `נמצאו ${s.stars.length} מתוך ${n}`); if (s.stars.length >= n) c.solve('starfish'); else c.say(`כוכב ים! הוא נדלק (${s.stars.length} מתוך ${n}).`); }, () => i < SN[m] && !(s.stars || []).includes(i)));
    add('lantern', AT.lantern, 0.85, 'הפנס הישן', () => c.say('הפנס של זלמן, ועדיין דולק. הוא השאיר אותו כאן כדי שמי שיבוא אחריו לא ילך בחושך.'));
    add('carve', AT.carve, 0.9, 'לקרוא את החריטה', () => { c.note(`חרוט על קיר המערה: "${CARVE}"`); c.say(`"${CARVE}"`); });
    return L;
  },
  puzzles: {
    echo: { kind: 'main', title: 'הקריסטלים המזמרים', hints(c) {
      if (!c.st.heard) return ['בעומק המערה עומדים חמישה קריסטלים, ומשמאל להם קרן צדף גדולה על סלע.', 'הקרן מנגנת, והקריסטלים נדלקים לפי הסדר. הם ממוספרים 1 עד 5, מימין לשמאל.', 'גש אל קרן הצדף ולחץ F. אחר כך נגן את אותו סדר.'];
      const r = round(c); return [`לחץ "לשמוע שוב" ושים לב לסדר. זה סיבוב ${r + 1} מתוך ${MEL[c.mode].length}.`, 'המנגינה כתובה גם בפנקס, במספרים. לכל קריסטל יש מספר.', `הסדר, מימין לשמאל: ${RTL(MEL[c.mode][r])}.`]; },
      onSolve(c) { c.say('כל הקריסטלים שרים יחד, והמערה מהדהדת. עכשיו רואים היטב את קרן הירח שיורדת אל השולחן.'); } },
    beam: { kind: 'main', title: 'קרן הירח', hints(c) {
      const s = c.st; if (!s.cleft && !s.disc && !s.table) return ['הסתכל על התקרה: יש שם סדק, ונכנס בו אור.', 'קרן הירח יורדת אל שולחן האבן. על השולחן מראות צדפים שמסתובבות.', 'גש אל שולחן האבן, וסובב את המראות עד שהקרן מגיעה אל הדיסק הזהוב.'];
      return ['הקרן נכנסת משמאל, והולכת ימינה עד המראה הראשונה.', 'כל מראה מחזירה את הקרן הצדה, וסלעים עוצרים אותה. עקוב אחרי הקרן מהכניסה, וסובב רק את המראה שבה היא טועה.', 'הכיוון הנכון: ' + SOL[c.mode].map((b, i) => `מראה ${i + 1} ${b ? 'יורדת ימינה' : 'עולה ימינה'}`).join(', ') + '.']; },
      onSolve(c) { c.say('הקרן פגעה בדיסק, והסלע הענק שקע באדמה! מאחוריו בריכת אבן וגלגל אדום.'); c.note('הקרן פתחה את הסלע. מאחוריו תיבה במים, וגלגל אדום שמוריד אותם.'); c.progress('chest', `שלב 2 מתוך 4: לסובב את הגלגל (0 מתוך ${WHEEL[c.mode]})`); } },
    chest: { kind: 'main', title: 'התיבה של סבא', hints(c) {
      const s = c.st, m = c.mode, need = WHEEL[m], n = SH[m].length, miss = SH[m].filter((i) => !c.has('cshell' + i));
      if (!c.solved('beam')) return ['התיבה מאחורי הסלע הגדול שמימין.', 'הסלע נפתח כשקרן הירח מגיעה אל הדיסק.', 'פתור קודם את "קרן הירח" על שולחן האבן.'];
      if ((s.wheel || 0) < need) return ['התיבה מתחת למים. צריך להוריד אותם.', 'הגלגל האדום פותח את הנקז.', `סובב את הגלגל ${need} פעמים. עד עכשיו: ${s.wheel || 0}.`];
      if (miss.length) return ['לתיבה חסרים צדפים. הם פזורים על החול, ונוצצים.', `צריך ${n} צדפים. חסרים עוד ${miss.length}.`, miss.map((i) => `צדף ${SHELL[i]}: ${SHELL_AT[i][4]}`).join('. ') + '.'];
      return ['על התיבה חרוט "מהקטן אל הגדול".', 'החריץ הראשון הוא הימני, ובו הצדף הכי קטן.', 'מימין לשמאל: ' + orderOf(m).map((i) => SHELL[i]).join(', ') + '.']; } },
    jelly: { kind: 'bonus', title: 'המדוזות הזוהרות', hints: (c) => ['מעל הבריכה הגדולה צפות מדוזות בצבעים.', `צריך לאסוף אור מ-${JN[c.mode]} מדוזות. כל כפתור הוא צבע.`, `נאספו ${(c.st.jelly || []).length} מתוך ${JN[c.mode]}. גש אל הבריכה, ולחץ על כל צבע שעוד לא נאסף.`], onSolve(c) { c.say('כל האורות עלו לתקרה, ונשארו שם כמו כוכבים.'); } },
    starfish: { kind: 'bonus', title: 'כוכבי הים', hints(c) { const n = SN[c.mode], f = c.st.stars || [], L = STAR_AT.slice(0, n).filter((_, i) => !f.includes(i)).map((q) => q[4]); return [`${n} כוכבי ים מתחבאים במערה: על סלעים, במים ובפינות.`, `נשארו ${L.length}. כדאי לבדוק: ${L.slice(0, 2).join(', ')}.`, 'כולם: ' + L.join('. ') + '.']; }, onSolve(c) { c.say('מצאת את כל כוכבי הים, והם זוהרים יחד.'); } },
  },
};

// ---------- הקריסטלים ----------
function ring(c, i, vol = 0.14) { (c.h.ring ||= [0, 0, 0, 0, 0])[i] = vol < 0.1 ? 0.45 : 1; c.tone(freq(NOTES[i]), 0.9, { vol }); if (vol > 0.1) c.tone(freq(NOTES[i]), 1, { vol: vol * 0.25, at: 0.28 }); }
function crystals(c) {
  const h = c.h, free = c.solved('echo'), seq = () => MEL[c.mode][round(c)]; h.buf = [];
  near(c, { title: 'הקריסטלים המזמרים', puzzle: free ? null : 'echo', ...h.pose.crystals, onClose() { h.tok = (h.tok || 0) + 1; h.buf = []; },
    status: () => (free || c.solved('echo') ? 'אפשר לנגן מה שרוצים' : h.playing ? 'להקשיב…' : `סיבוב ${round(c) + 1} מתוך ${MEL[c.mode].length} · ${h.buf.length} מתוך ${seq().length} צלילים`),
    buttons: () => [1, 2, 3, 4, 5].map((i) => ({ id: String(i), label: 'קריסטל' })).concat(free ? [] : [{ id: 'again', label: 'לשמוע שוב' }]),
    press(id) { if (id === 'again') { if (!c.solved('echo')) playEcho(c); } else crystal(c, +id - 1); } });
}
async function playEcho(c) {
  if (c.solved('echo')) { c.sfx('chime'); return c.say('הקרן מנגנת, והמערה עונה לה.'); }
  const s = c.st, h = c.h, N = MEL[c.mode].length, r = round(c), seq = MEL[c.mode][r]; s.heard = true; if (!c.focused) crystals(c); const tok = (h.tok = (h.tok || 0) + 1); h.buf = []; h.playing = true;
  c.tone(196, 0.9, { type: 'triangle', vol: 0.1, to: 170 }); c.sfx('whoosh'); c.note(`קרן הצדף, סיבוב ${r + 1} מתוך ${N}: הקריסטלים נדלקו בסדר ${RTL(seq)}.`); c.progress('echo', `סיבוב ${r + 1} מתוך ${N}: לחזור על המנגינה`); c.save();
  await c.sleep(800); for (const k of seq) { if (h.tok !== tok) return; ring(c, k - 1); await c.sleep(620); } if (h.tok === tok) h.playing = false;
}
async function crystal(c, i) {
  const s = c.st, h = c.h; ring(c, i); if (c.solved('echo')) return; h.tok = (h.tok || 0) + 1; h.playing = false; const N = MEL[c.mode].length, r = s.echo || 0, seq = MEL[c.mode][r]; if (!seq) return; h.buf.push(i + 1); const k = h.buf.length - 1;
  if (h.buf[k] !== seq[k]) { h.buf = []; c.tone(110, 0.4, { type: 'triangle', vol: 0.08, to: 90 }); c.say('הצליל לא מתאים. המנגינה חוזרת, הקשב לסדר.'); const tok = ++h.tok; await c.sleep(1200); if (h.tok === tok) playEcho(c); return; }
  if (h.buf.length < seq.length) return; h.buf = []; s.echo = r + 1; c.save(); const tok = ++h.tok;
  if (s.echo >= N) { for (let j = 0; j < 5; j++) c.sleep(250 + j * 110).then(() => ring(c, j)); c.solve('echo'); return; }
  c.sfx('chime'); c.say(`יפה! סיבוב ${s.echo} מתוך ${N}. הבא מתחיל.`); c.progress('echo', `סיבוב ${s.echo + 1} מתוך ${N}: להקשיב ולחזור`); await c.sleep(1700); if (h.tok === tok) playEcho(c);
}
// ---------- שולחן המראות ----------
/** מתקרבים לחפץ: המשפט הקודם יורד, כדי שלא יסתיר */
function near(c, o) { c.G.ui.hush(); c.focus(o); }
export const rotOf = (c) => { const M = mirrorsOf(GRID[c.mode]); if (!c.st.rot || c.st.rot.length !== M.length) c.st.rot = M.map((q) => q.init); return c.st.rot; };
function table(c) {
  const s = c.st, h = c.h, g = GRID[c.mode]; if (c.solved('beam')) return c.say('המראות מכוונות, והקרן עוברת עד הדיסק.'); if (s.hit) return reveal(c); s.table = true; const rot = rotOf(c);
  c.note('שולחן הקרן: הקרן נכנסת משמאל, וצריך להביא אותה אל הדיסק הזהוב. סלעים עוצרים אותה.');
  near(c, { title: 'קרן הירח', puzzle: 'beam', ...h.pose.table, status: () => (s.hit ? 'הקרן הגיעה אל הדיסק!' : 'לסובב מראות עד שהקרן מגיעה אל הדיסק הזהוב'), buttons: () => rot.map((_, i) => ({ id: String(i), label: 'מראה', off: !!s.hit })),
    press(id) { if (s.hit) return; rot[+id] = !rot[+id]; c.sfx('slide'); c.tone(freq(64 + id * 3), 0.2, { vol: 0.09 }); c.save(); c.sync(); if (sim(g, rot).hit) { s.hit = true; c.sfx('chime'); c.sync(); c.sleep(1100).then(() => reveal(c)); } } });
}
function reveal(c) { // הקרן יוצאת מהשולחן אל הדיסק, והסלע שוקע
  if (c.solved('beam')) return; c.unfocus(); c.h.fire = true; near(c, { title: 'קרן הירח', ...c.h.pose.reveal, status: () => 'הדיסק נדלק, והסלע זז', buttons: () => [], press() {} }); c.tone(freq(88), 1.2, { vol: 0.12 }); c.sleep(900).then(() => { c.sfx('door'); c.hiss(2, { ft: 'lowpass', f: 220, vol: 0.35, att: 0.3 }); }); c.sleep(2700).then(() => c.solve('beam'));
}
// ---------- הגלגל והתיבה ----------
function wheel(c) {
  const s = c.st, need = WHEEL[c.mode];
  near(c, { title: 'הגלגל האדום', puzzle: 'chest', ...c.h.pose.wheel, status: () => ((s.wheel || 0) >= need ? 'המים ירדו' : `המים יורדים: ${s.wheel || 0} מתוך ${need}`), buttons: () => [{ id: 'turn', label: 'לסובב', off: (s.wheel || 0) >= need }],
    press() { if ((s.wheel || 0) >= need) return; s.wheel = (s.wheel || 0) + 1; c.sfx('valve'); c.tone(180 + s.wheel * 30, 0.25, { type: 'triangle', vol: 0.08 }); c.save(); c.progress('chest', `שלב 2 מתוך 4: לסובב את הגלגל (${s.wheel} מתוך ${need})`);
      if (s.wheel >= need) { c.sfx('splash'); c.note(`הגלגל הוריד את המים. בתיבה ${SH[c.mode].length} חריצי צדף, וחרוט עליה "מהקטן אל הגדול".`); c.progress('chest', `שלב 3 מתוך 4: צדפים (${have(c).length} מתוך ${SH[c.mode].length})`); c.sleep(1500).then(() => { c.unfocus(); c.say('המים ירדו, ונחשפה תיבה עתיקה. מולה חריצים בצורת צדף.'); }); } } });
}
function chest(c) {
  const s = c.st, m = c.mode, ids = SH[m], n = ids.length; if (c.solved('chest')) return c.view(letter()); if (s.open) return finish(c);
  if ((s.wheel || 0) < WHEEL[m]) { c.sfx('locked'); return c.say('התיבה מתחת למים עמוקים. הגלגל האדום שליד הבריכה מוריד אותם.'); }
  const own = have(c); c.note(`בתיבה ${n} חריצי צדף, וחרוט עליה "מהקטן אל הגדול".`); if (!own.length) { c.sfx('locked'); return c.say(`חרוט כאן "מהקטן אל הגדול", ויש ${n} חריצים בצורת צדף. הצדפים פזורים על החול במערה.`); }
  if (!s.nooks || s.nooks.length !== n) s.nooks = Array(n).fill(-1); c.progress('chest', 'שלב 4 מתוך 4: מהקטן אל הגדול');
  near(c, { title: 'התיבה של סבא', puzzle: 'chest', ...c.h.pose.chest, status: () => (s.open ? 'התיבה נפתחת!' : s.nooks.every((v) => v >= 0) ? 'כל החריצים מלאים. לפתוח?' : `"מהקטן אל הגדול", מימין לשמאל · ${own.length < n ? `חסרים צדפים: ${n - own.length}` : 'לבחור את הצדף הבא'}`),
    buttons: () => own.map((i) => ({ id: String(i), label: SHELL[i], on: s.nooks.includes(i), off: !!s.open })).concat([{ id: 'open', label: 'לפתוח', off: !!s.open || s.nooks.some((v) => v < 0) }]),
    press(id) {
      if (s.open) return; if (id !== 'open') { const i = +id, k = s.nooks.indexOf(i); if (k >= 0) s.nooks[k] = -1; else { const f = s.nooks.indexOf(-1); if (f < 0) return; s.nooks[f] = i; } c.sfx('glass'); c.save(); c.sync(); return; }
      if (!s.nooks.every((v, i) => v === orderOf(m)[i])) { c.wrong('הצדפים לא מתאימים לחריצים. מהקטן אל הגדול, מימין לשמאל.'); s.nooks = Array(n).fill(-1); c.sync(); return; }
      s.open = true; c.sfx('unlock'); c.save(); c.sync(); c.sleep(700).then(() => { c.sfx('gold'); }); c.sleep(3000).then(() => finish(c)); } });
}
function finish(c) { if (c.solved('chest')) return; c.give('letter0', false); c.view(letter(() => { for (const i of SH[c.mode]) c.take('cshell' + i); c.solve('chest'); })); }
// ---------- המדוזות ----------
function jelly(c) {
  const s = c.st, n = JN[c.mode]; s.jelly ||= [];
  near(c, { title: 'המדוזות הזוהרות', puzzle: 'jelly', ...c.h.pose.lagoon, status: () => `נאספו ${s.jelly.length} מתוך ${n}`, buttons: () => [3, 0, 5, 1, 6, 4, 2, 7].filter((i) => i < n).map((i) => ({ id: String(i), label: JELLY[i][0], on: s.jelly.includes(i), off: s.jelly.includes(i) })),
    press(id) { const i = +id; if (s.jelly.includes(i)) return; s.jelly.push(i); c.sfx('chime'); c.tone(freq(70 + i * 2), 0.5, { vol: 0.1 }); c.save(); c.progress('jelly', `נאספו ${s.jelly.length} מתוך ${n}`); if (s.jelly.length >= n) c.sleep(1300).then(() => c.solve('jelly')); } });
}
