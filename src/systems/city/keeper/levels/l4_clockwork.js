// "שומר האור" · חדר השעון: שמן למיסב החורק, רכבת גלגלי השיניים, למתוח את המשקולת · בונוס: לוח האותות, הלחץ הנכון. מה שרואים: floors/f4_clock.js
export const UNIT = 0.25; // מטרים ליחידת רדיוס: 10 שיניים ליחידה, אותה שן בדיוק כמו בגלגלים של חדר השעון
export const GK = { S: { item: 'gearS', r: 1, name: 'קטן', col: '#d9a74a' }, M: { item: 'gearM', r: 1.5, name: 'בינוני', col: '#c9783d' }, L: { item: 'gearL', r: 2, name: 'גדול', col: '#9aa3ad' }, XL: { item: 'gearXL', r: 2.5, name: 'ענק', col: '#5f8f7c' } };
const STD = { motor: 1.5, out: 1, d: [3.5, 3, 2.5, 2.5], ans: ['L', 'S', 'M'], avail: ['S', 'M', 'L'] };
export const TRAIN = { easy: STD, medium: STD, hard: { motor: 1.5, out: 1, d: [4, 3.5, 3, 3.5, 2.5], ans: ['XL', 'S', 'L', 'M'], avail: ['S', 'M', 'L', 'XL'] } };
const radii = (tr, q) => [tr.motor, ...q.map((k) => (k ? GK[k].r : null)), tr.out];
/** הרווח בכל חוליה: 0 — השיניים נפגשות, חיובי — רחוק, שלילי — חופף, null — חסר גלגל */
export const gaps = (tr, q) => { const R = radii(tr, q); return tr.d.map((d, i) => (R[i] == null || R[i + 1] == null ? null : Math.round((d - R[i] - R[i + 1]) * 1000) / 1000)); };
export const trainOk = (tr, q) => q.every(Boolean) && gaps(tr, q).every((g) => g === 0);
/** הגלגל הבא על פין: כל אחד מהגלגלים שעוד לא על פין אחר, ואז ריק. לחיצה לא לוקחת גלגל מפין אחר */
export const cycle = (q, i, own) => { const o = [null, ...own.filter((k) => k === q[i] || !q.includes(k))], n = q.slice(); n[i] = o[(o.indexOf(q[i]) + 1) % o.length]; return n; };

export const CAP = [8, 5, 3], OIL = { easy: { goal: 2, refill: true }, medium: { goal: 4, refill: true }, hard: { goal: 4, refill: false } };
export function oilApply(c, a) { const n = c.slice(); if (a.t === 'pour') { const q = Math.min(n[a.a], CAP[a.b] - n[a.b]); n[a.a] -= q; n[a.b] += q; } else if (a.t === 'empty') n[a.i] = 0; else if (a.t === 'fill') n[0] = 8; return n; }
/** הדרך הקצרה ביותר מכד 8 מלא אל המטרה בכד 5 */
export function oilSolve(mode, from = [8, 0, 0]) {
  const goal = OIL[mode].goal, A = [{ t: 'empty', i: 1 }, { t: 'empty', i: 2 }]; for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) if (a !== b) A.unshift({ t: 'pour', a, b }); if (OIL[mode].refill) A.push({ t: 'fill' });
  const seen = new Set([String(from)]); let q = [{ c: from, p: [] }]; while (q.length) { const nq = []; for (const s of q) for (const a of A) { const n = oilApply(s.c, a), k = String(n); if (seen.has(k)) continue; seen.add(k); const p = [...s.p, a]; if (n[1] === goal) return p; nq.push({ c: n, p }); } q = nq; } return [];
}
const words = (a) => (a.t === 'pour' ? `מכד ${CAP[a.a]} לכד ${CAP[a.b]}` : a.t === 'empty' ? `לרוקן את כד ${CAP[a.i]}` : 'למלא את כד 8 מהחבית');

export const LAMPS = { easy: { n: 3, moves: [3, 5] }, medium: { n: 3, moves: [1, 3, 5, 7] }, hard: { n: 4, moves: [0, 5, 6, 10, 15] } };
export function lampToggle(c, i, n) { const x = i % n, y = (i / n) | 0, r = c.slice(); for (const [dx, dy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) { const a = x + dx, b = y + dy; if (a >= 0 && a < n && b >= 0 && b < n) r[b * n + a] = !r[b * n + a]; } return r; }
export function lampStart(mode) { const L = LAMPS[mode]; let c = Array(L.n * L.n).fill(true); for (const m of L.moves) c = lampToggle(c, m, L.n); return c; }

export const STEAM = { easy: { v: [4, 2, -1], t: 6 }, medium: { v: [5, 3, -2], t: 12 }, hard: { v: [7, 4, -3], t: 13 } }, MAXP = 20, WIND = 5;
export function steamSolve(mode) { const S = STEAM[mode], from = new Map([[0, []]]); let q = [0]; while (q.length) { const nq = []; for (const p of q) for (let k = 0; k < 3; k++) { const n = Math.max(0, p + S.v[k]); if (n > MAXP || from.has(n)) continue; from.set(n, [...from.get(p), k]); if (n === S.t) return from.get(n); nq.push(n); } q = nq; } return []; }
const PLAQUE = { easy: ['1. נצרה (לנעול)', '2. ארכובה (לסובב)', '3. בלם (לשחרר)'], medium: ['1. נצ_ה', '2. אר___ה', '3. ב__'], hard: ['1. …', '2. …', '3. …'] };
export const plaque = (m) => PLAQUE[m];

export const AT = { bearing: [-0.1, -5.95], oil: [2.2, -5.15], bench: [1.72, -6.05], cab: [-1.1, -6.12], shelf: [-2.0, -5.98], rug: [0, -4.1], gears: [0.88, -6.25], wind: [0.5, -2.0], bell: [-0.62, -1.75], lamps: [-2.5, -3.95], steam: [-2.6, -5.12] };
const missing = (c) => TRAIN[c.mode].avail.filter((k) => !c.has(GK[k].item)), seq = (c) => { const n = TRAIN[c.mode].ans.length, s = c.st; if (!s.seq || s.seq.length !== n) s.seq = Array(n).fill(null); return s.seq; };
const gearIcon = (col, n) => { let d = ''; for (let i = 0; i < n; i++) for (const [r, f] of [[19, -0.3], [27, -0.17], [27, 0.17], [19, 0.3]]) { const a = ((i + f) * 2 * Math.PI) / n; d += (d ? 'L' : 'M') + (32 + Math.cos(a) * r).toFixed(1) + ' ' + (32 + Math.sin(a) * r).toFixed(1); } return `<path d="${d}Z" fill="${col}"/><circle cx="32" cy="32" r="6" fill="#241a0e"/>`; };
const WHERE = { S: 'הקטן מונח על שולחן העבודה', M: 'הבינוני בארון שמתחת למנגנון', L: 'הגדול תלוי על המדף, ליד הגלגלים הישנים', XL: 'הענק מתחת לשטיח העגול' };

export default {
  n: 4, id: 'clockwork', name: 'חדר השעון', enterText: 'שקט. הברק הפיל גלגלים מהמנגנון, והשעון הגדול עומד. בלי המנגנון, העדשה למעלה לא תסתובב.',
  next(c) {
    const s = c.st, m = c.mode;
    if (!c.solved('oil')) return c.has('oil4') ? 'לצקת את השמן לכוסית של המיסב הראשי, ליד גלגל היד' : `המיסב הראשי חורק. למדוד בדיוק ${OIL[m].goal} ליטר שמן ליד החבית`;
    if (!c.solved('gears')) { const k = missing(c).length; return k ? (k === 1 ? 'חסר עוד גלגל שיניים אחד. לחפש בחדר' : `חסרים ${k} גלגלי שיניים. לחפש בחדר`) : 'לשים את הגלגלים על המנגנון, כך שהשיניים נפגשות'; }
    if (!c.solved('wind')) return !s.pawl && !s.wind ? 'למתוח את המשקולת, ליד פעמון הערפל. הסדר כתוב על השלט' : (s.wind | 0) < WIND ? (s.pawl ? `לסובב את הארכובה. המשקולת על ${s.wind | 0} מתוך ${WIND}` : 'לנעול את הנצרה לפני שמסובבים') : 'המשקולת למעלה. לשחרר את הבלם';
    const b = []; if (!c.solved('lamps')) b.push('לוח האותות'); if (!c.solved('steam')) b.push('הלחץ הנכון'); return 'לעלות במדרגות אל חדר הפנס' + (b.length ? '. נשאר גם בונוס: ' + b.join(' ו') : '');
  },
  items: {
    oil4: { name: 'פח שמן', desc: 'השמן שמדדת, בדיוק הכמות של המיסב', icon: '<path d="M18 28h24l4 8v18H14V36z" fill="#ffcf5e"/><path d="M44 32l13-11" stroke="#ffcf5e" stroke-width="5"/><rect x="18" y="40" width="24" height="9" fill="#b07a18"/>' },
    gearS: { name: 'גלגל שיניים קטן', desc: 'רדיוס 1', icon: gearIcon(GK.S.col, 10) }, gearM: { name: 'גלגל שיניים בינוני', desc: 'רדיוס 1.5', icon: gearIcon(GK.M.col, 13) },
    gearL: { name: 'גלגל שיניים גדול', desc: 'רדיוס 2', icon: gearIcon(GK.L.col, 16) }, gearXL: { name: 'גלגל שיניים ענק', desc: 'רדיוס 2.5', icon: gearIcon(GK.XL.col, 20) },
  },
  spots(c) {
    const s = c.st, L = [], add = (id, p, r, text, run, when, o) => L.push({ id, at: p, r, text, run, when, ...o });
    const take = (k, text) => { const it = GK[k]; c.give(it.item, `גלגל שיניים ${it.name}, רדיוס ${it.r}. ${text}`); c.note(`גלגל שיניים ${it.name}: רדיוס ${it.r}.`); const n = missing(c).length, all = TRAIN[c.mode].avail.length; c.progress('gears', n ? `שלב 1 מתוך 2: ${all - n} מתוך ${all} גלגלים` : 'שלב 2 מתוך 2: לשים אותם על המנגנון'); };
    const free = (k) => !c.solved('gears') && !c.has(GK[k].item);
    add('bearing', AT.bearing, 0.85, () => (c.solved('wind') ? 'המיסב הראשי' : c.solved('oil') ? 'לסובב את המנגנון ביד' : c.has('oil4') ? 'לשמן את המיסב הראשי' : 'לסובב את גלגל היד'), () => bearing(c), null, { stand: [...AT.bearing, 0] });
    add('oilst', AT.oil, 0.85, () => (c.solved('oil') || c.has('oil4') ? 'החבית ושלושת הכדים' : 'למדוד שמן בשלושת הכדים'), () => oil(c), null, { stand: [...AT.oil, Math.PI / 2] });
    add('gearS', AT.bench, 0.75, 'לקחת את הגלגל הקטן מהשולחן', () => take('S', 'שן אחת קצת שרוטה, אבל הוא טוב.'), () => free('S'), { stand: [...AT.bench, Math.PI / 4] });
    add('cabinet', AT.cab, 0.8, () => (s.cab ? 'לקחת את הגלגל הבינוני' : 'לפתוח את הארון שמתחת למנגנון'), () => { if (!s.cab) { s.cab = true; c.sfx('door'); return c.say('הארון נפתח. בפנים עומד גלגל שיניים מנחושת.'); } take('M', 'כבד, אבל אפשר.'); }, () => !s.cab || free('M'));
    add('gearL', AT.shelf, 0.8, 'להוריד את הגלגל הגדול מהמדף', () => take('L', 'הוא היה תלוי בין הגלגלים הישנים.'), () => free('L'), { stand: [...AT.shelf, -Math.PI / 4] });
    add('rug', AT.rug, 0.75, () => (s.rug ? 'לקחת את הגלגל הענק' : c.hard ? 'משהו בולט מתחת לשטיח' : 'להציץ מתחת לשטיח'), () => { if (!s.rug) { if (!c.hard) return c.say('רק רצפה, ומטבע ישן שזלמן כבר מחפש שנה.'); s.rug = true; c.sfx('slide'); return c.say('השטיח מתגלגל הצידה. מתחתיו שוכב גלגל שיניים ענק!'); } take('XL', 'מי שם גלגל מתחת לשטיח?'); }, () => (c.hard ? free('XL') : !c.solved('gears')));
    add('gears', AT.gears, 0.75, () => (c.solved('gears') ? 'רכבת הגלגלים' : 'לשים גלגלים על המנגנון'), () => gears(c), null, { stand: [...AT.gears, 0] });
    add('wind', AT.wind, 0.95, () => (c.solved('wind') ? 'המשקולת' : 'למתוח את המשקולת'), () => wind(c), null, { stand: [...AT.wind, Math.PI] });
    add('bell4', AT.bell, 0.6, 'לצלצל בפעמון הערפל', () => { c.h.bell = 1; c.sfx('bell'); }, null, { stand: [...AT.bell, Math.PI] });
    add('lamps', AT.lamps, 0.85, () => (s.lampsOk && !c.solved('lamps') ? 'לקחת את צדף הזהב' : 'לוח האותות'), () => { if (c.solved('lamps')) return c.say('כל הנורות דולקות.'); if (s.lampsOk) return c.solve('lamps'); lamps(c); }, null, { stand: [...AT.lamps, -Math.PI / 2] });
    add('steam', AT.steam, 0.8, () => (s.steamOk && !c.solved('steam') ? 'לקחת את צדף הזהב' : 'צינורות הקיטור'), () => { if (c.solved('steam')) return c.say('הלחץ בדיוק על הירוק, והצינורות שקטים.'); if (s.steamOk) return c.solve('steam'); steam(c); }, null, { stand: [...AT.steam, -Math.PI / 2] });
    return L;
  },
  puzzles: {
    oil: { kind: 'main', title: 'שמן למיסב החורק', hints(c) {
      const g = OIL[c.mode].goal, q = c.st.cans; if (c.has('oil4')) return ['פח השמן בתיק. מה חורק כאן?', 'ליד גלגל היד, מול המנגנון, יש כוסית זכוכית ריקה.', 'גש אל גלגל היד ולחץ F.'];
      if (q && q[1] === g) return ['בכד 5 יש עכשיו בדיוק הכמות הנכונה.', 'ליד הכדים יש כפתור "לקחת".', 'גש לכדים, ובחר "לקחת". אחר כך אל המיסב.'];
      return ['המיסב הראשי חורק, והכוסית שלו ריקה. כתוב עליה כמה שמן היא צריכה. שמן יש ליד החבית.', `על הכוסית כתוב ${g} ל׳. יש שלושה כדים: 8, 5 ו־3. צריך שיישארו בדיוק ${g} ליטר בכד 5. מוזגים עד שהמקור ריק או שהיעד מלא.`, 'מכד 8 מלא ושניים ריקים: ' + oilSolve(c.mode).map(words).join(', אחר כך ') + '. ואז "לקחת".']; },
      onSolve(c) { c.say('השמן יורד לאט אל המיסב, והחריקה נגמרת. גלגל היד מסתובב חלק.'); c.progress('gears', 'שלב 1 מתוך 2: למצוא את הגלגלים שנפלו'); } },
    gears: { kind: 'main', title: 'רכבת גלגלי השיניים', hints(c) {
      const tr = TRAIN[c.mode], k = missing(c); if (k.length) return ['הברק הפיל גלגלים מהמנגנון. חפש בשולחן, בארון, על המדף' + (c.hard ? ', וגם במקום שדורכים עליו.' : '.'), 'עוד חסר: ' + k.map((q) => GK[q].name).join(', ') + '.', k.map((q) => WHERE[q]).join('. ') + '.'];
      return ['כל הגלגלים אצלך. הרכבת מתחילה בגלגל המנוע מימין, ונגמרת בגלגל היציאה.', `שיניים נפגשות כשהמרחק בין שני פינים שווה לרדיוס ועוד רדיוס. המרחקים: ${tr.d.join(', ')}. המנוע 1.5, והיציאה 1.`, `מהמנוע ליציאה: ${tr.ans.map((q) => GK[q].name).join(', ')}.`]; },
      onSolve(c) { c.h.demo = 6; for (const k of TRAIN[c.mode].avail) c.take(GK[k].item); c.say('שן פוגשת שן, וכל הרכבת זזה! עוד רגע היא תיעצר: חסר לה כוח. בשביל זה יש משקולת.', { long: true }); c.progress('wind', `שלב 1 מתוך 3: לנעול את הנצרה`); } },
    wind: { kind: 'main', title: 'למתוח את המשקולת', hints(c) {
      const s = c.st; if (!c.solved('oil')) return ['המנגנון חורק ותקוע.', 'המיסב הראשי יבש, וצריך לשמן אותו.', `ליד החבית מודדים ${OIL[c.mode].goal} ליטר, ומוזגים אל המיסב.`]; if (!c.solved('gears')) return ['חסרים גלגלים במנגנון.', 'בלי רכבת שלמה אין מה לסובב.', 'מצא את הגלגלים, ושים אותם על הפינים.'];
      if (!s.pawl && !s.wind) return ['ליד פעמון הערפל עומד תוף עם משקולת. השלט שעליו אומר באיזה סדר.', c.hard ? 'השלט נמחק, אבל אפשר לחשוב: קודם תופסים את הגלגל שלא יחזור, אחר כך מסובבים, ובסוף משחררים.' : 'הסדר: נצרה, ארכובה, בלם.', `נעל את הנצרה, סובב את הארכובה ${WIND} פעמים, ושחרר את הבלם.`];
      return (s.wind | 0) < WIND ? [`המשקולת על ${s.wind | 0} מתוך ${WIND}.`, s.pawl ? 'כל סיבוב של הארכובה מעלה אותה צעד אחד.' : 'הנצרה פתוחה. נעל אותה קודם.', `סובב את הארכובה עוד ${WIND - (s.wind | 0)} פעמים, ואז הבלם.`] : ['המשקולת למעלה.', 'נשאר הצעד האחרון שעל השלט.', 'שחרר את הבלם.']; },
      onSolve(c) { for (let i = 0; i < 3; i++) c.tone(196, 1.2, { vol: 0.12, at: i * 0.7 }); c.h.bell = 1; c.say('המשקולת מושכת, הגלגלים מסתובבים, והשעון הגדול התעורר. טיק. טק.', { long: true }); } },
    lamps: { kind: 'bonus', title: 'לוח האותות', hints: (c) => (c.st.lampsOk ? ['כל הנורות דולקות.', 'דלת קטנה נפתחה בלוח.', 'גש ללוח ולחץ F.'] : ['כל נורה מחליפה גם את השכנות שלה: למעלה, למטה, ימינה ושמאלה.', `אפשר לפתור ב־${LAMPS[c.mode].moves.length} לחיצות.`, 'מההתחלה: ' + LAMPS[c.mode].moves.map((i) => i + 1).join(', ') + '. הסדר לא משנה.']) },
    steam: { kind: 'bonus', title: 'הלחץ הנכון', hints: (c) => (c.st.steamOk ? ['המחוג על הירוק.', 'תא קטן נפתח ליד הצינורות.', 'גש לצינורות ולחץ F.'] : ['המחוג צריך לעמוד בדיוק על הסימן הירוק.', `הירוק הוא ${STEAM[c.mode].t}. כל שסתום מוסיף או מוריד תמיד אותה כמות. מעל ${MAXP} הלחץ בורח, ומתחילים מאפס.`, 'מאפס: ' + steamSolve(c.mode).map((k) => 'שסתום ' + (k + 1)).join(', ') + '.']) },
  },
};

function bearing(c) {
  const g = OIL[c.mode].goal; if (c.solved('oil')) { c.h.hand = 3; c.sfx('gear'); return c.say(c.solved('wind') ? 'המיסב משומן, והכול מסתובב לבד.' : c.solved('gears') ? 'הכול זז ביד. אבל בלי המשקולת, הוא נעצר.' : 'הגלגל הגדול זז חלק. אחריו חסרים גלגלים.'); }
  if (c.has('oil4')) { c.h.pourB = 1; c.take('oil4'); c.sfx('valve'); c.G.busy++; c.sleep(1700).then(() => { c.G.busy--; c.solve('oil'); }); return; }
  c.h.creak = 1; c.sfx('creak'); c.note(`המיסב הראשי חורק. על כוסית השמן שלו כתוב: ${g} ל׳.`); c.progress('oil', `שלב 1 מתוך 2: למדוד ${g} ליטר שמן`); c.say(`חריקה, והגלגל נתקע. כוסית השמן של המיסב ריקה, וכתוב עליה: ${g} ל׳.`);
}
function oil(c) {
  const s = c.st, h = c.h, g = OIL[c.mode].goal; if (c.solved('oil')) return c.say('המיסב כבר משומן. יש לו מספיק שמן.'); if (c.has('oil4')) return c.say('פח השמן כבר אצלך. עכשיו אל המיסב.'); s.cans ||= [8, 0, 0]; h.sel = -1; let msg = '';
  c.focus({ title: 'שלושת הכדים', puzzle: 'oil', ...h.pose.oil, onClose: () => { h.sel = -1; },
    status: () => msg || (s.cans[1] === g ? `בכד 5 יש בדיוק ${g} ליטר!` : h.sel >= 0 ? `מוזגים מכד ${CAP[h.sel]}. לאן?` : `צריך בדיוק ${g} ליטר בכד 5. בוחרים כד, ואז לאן למזוג`),
    buttons: () => [...CAP.map((k, i) => ({ id: 'c' + i, label: `כד ${k}: ${s.cans[i]}`, on: h.sel === i })), { id: 'e1', label: 'לרוקן 5', off: !s.cans[1] }, { id: 'e2', label: 'לרוקן 3', off: !s.cans[2] }, ...(OIL[c.mode].refill ? [{ id: 'fill', label: 'למלא 8', off: s.cans[0] === 8 }] : []), { id: 'reset', label: 'מהתחלה' }, ...(s.cans[1] === g ? [{ id: 'take', label: 'לקחת', on: true }] : [])],
    press(id) {
      msg = ''; if (c.has('oil4')) return;
      if (id[0] === 'c' && id.length === 2) { const i = +id[1]; if (h.sel < 0) { if (!s.cans[i]) { msg = `כד ${CAP[i]} ריק`; return; } h.sel = i; c.sfx('click'); return; } if (h.sel === i) { h.sel = -1; return; } const a = h.sel, n = oilApply(s.cans, { t: 'pour', a, b: i }); h.sel = -1; if (String(n) === String(s.cans)) { msg = `כד ${CAP[i]} כבר מלא`; c.sfx('error'); return; } s.cans = n; h.pour = { a, b: i, t: 0 }; c.sfx('splash'); }
      else if (id === 'e1' || id === 'e2') { s.cans = oilApply(s.cans, { t: 'empty', i: +id[1] }); h.sel = -1; c.sfx('splash'); } else if (id === 'fill') { s.cans = oilApply(s.cans, { t: 'fill' }); h.sel = -1; h.fill = 1; c.sfx('valve'); } else if (id === 'reset') { s.cans = [8, 0, 0]; h.sel = -1; c.sfx('click'); }
      else if (id === 'take' && s.cans[1] === g) { s.cans = [s.cans[0], 0, s.cans[2]]; c.unfocus(); c.give('oil4', `בפח יש בדיוק ${g} ליטר. עכשיו אל המיסב הראשי.`); c.progress('oil', 'שלב 2 מתוך 2: לשמן את המיסב הראשי'); } c.save();
    } });
}
function gears(c) {
  const s = c.st, tr = TRAIN[c.mode], k = missing(c), h = c.h; if (c.solved('gears')) return c.say(c.solved('wind') ? 'כל גלגל מסובב את הבא. הקטנים ממהרים, הגדולים לא.' : 'השיניים נפגשות. עכשיו צריך כוח: המשקולת.');
  c.note(`במנגנון, המרחקים בין הצירים מהמנוע ליציאה: ${tr.d.join(', ')}. מנוע: רדיוס 1.5. יציאה: רדיוס 1. שיניים נפגשות כשהמרחק = רדיוס + רדיוס.`); if (k.length) return c.say(`על המנגנון ${tr.ans.length} פינים ריקים. ${k.length === 1 ? 'חסר עוד גלגל אחד' : `חסרים ${k.length} גלגלים`}. הם נפלו איפשהו בחדר.`);
  h.train = true; seq(c); c.sync(); let done = false; const own = tr.avail.filter((q) => c.has(GK[q].item));
  c.focus({ title: 'רכבת הגלגלים', low: true, puzzle: 'gears', ...h.pose.gears, onClose: () => { h.train = false; },
    status: () => { const g = gaps(tr, s.seq); if (done || trainOk(tr, s.seq)) return 'כל השיניים נפגשות!'; const b = g.findIndex((v) => v !== null && v !== 0); return b >= 0 ? (g[b] > 0 ? 'יש רווח. השיניים לא מגיעות זו לזו' : 'צפוף מדי. הגלגלים עולים זה על זה') : 'המרחק בין פינים = רדיוס ועוד רדיוס. לוחצים כדי להחליף גלגל'; },
    buttons: () => s.seq.map((q, i) => ({ id: String(i), label: `פין ${i + 1}: ${q ? `${GK[q].name} (${GK[q].r})` : 'ריק'}`, on: !!q })),
    press(id) { if (done) return; s.seq = cycle(s.seq, +id, own); c.sfx('gear'); c.save(); c.sync(); if (trainOk(tr, s.seq)) { done = true; c.sfx('chime'); c.sleep(900).then(() => c.solve('gears')); } } });
}
function wind(c) {
  const s = c.st, h = c.h; if (c.solved('wind') || s.running) return c.say('המשקולת יורדת לאט לאט, וכל המנגנון עובד בזכותה.');
  if (!c.solved('oil')) { c.sfx('creak'); return c.say('התוף חורק ולא זז. משהו במנגנון יבש. חפש מיסב בלי שמן.'); } if (!c.solved('gears')) { c.sfx('locked'); return c.say('התוף מחובר למנגנון, ובמנגנון חסרים גלגלים. קודם הם.'); }
  let msg = ''; c.focus({ title: 'תוף המשקולת', low: true, puzzle: 'wind', ...h.pose.wind, status: () => msg || `המשקולת על ${s.wind | 0} מתוך ${WIND}`,
    buttons: () => [{ id: 'pawl', label: s.pawl ? 'נצרה: נעולה' : 'נצרה: פתוחה', on: !!s.pawl }, { id: 'crank', label: 'לסובב את הארכובה' }, { id: 'brake', label: s.running ? 'בלם: משוחרר' : 'בלם', on: !!s.running }, { id: 'sign', label: 'לקרוא את השלט' }],
    press(id) {
      if (s.running) return; msg = '';
      if (id === 'sign') return c.view({ title: 'השלט שעל התוף', html: `<div style="background:#2a2d31;color:#cdb98f;padding:18px 26px;border-radius:10px;font-size:28px;line-height:1.7">${PLAQUE[c.mode].map((l) => `<div>${l}</div>`).join('')}</div>${c.easy ? '' : '<p>החלודה אכלה חלק מהאותיות. על התוף יש נצרה, ארכובה ובלם.</p>'}`, note: c.hard ? 'השלט שעל התוף נמחק. יש שלושה צעדים, ושלושה דברים: נצרה, ארכובה, בלם.' : 'על השלט שליד התוף: ' + PLAQUE[c.mode].join('  ') });
      if (id === 'pawl') { s.pawl = !s.pawl; c.sfx('lever'); if (!s.pawl && s.wind) { s.wind = 0; msg = 'הנצרה נפתחה, והמשקולת ירדה בחזרה'; } else msg = s.pawl ? 'הנצרה תופסת את הגלגל. הוא לא יחזור אחורה' : 'הנצרה פתוחה'; c.progress('wind', s.pawl ? 'שלב 2 מתוך 3: לסובב את הארכובה' : 'שלב 1 מתוך 3: לנעול את הנצרה'); }
      if (id === 'crank') { if (!s.pawl) { h.slip = 1; c.sfx('gear'); msg = 'הגלגל חוזר אחורה! משהו צריך לתפוס אותו'; } else if ((s.wind | 0) >= WIND) msg = 'המשקולת כבר למעלה'; else { s.wind = (s.wind | 0) + 1; c.sfx('gear'); if (s.wind === WIND) { msg = 'המשקולת למעלה! נשאר הבלם'; c.progress('wind', 'שלב 3 מתוך 3: לשחרר את הבלם'); } } }
      if (id === 'brake') { if ((s.wind | 0) < WIND) { h.jam = 1; c.sfx('locked'); msg = 'המשקולת עוד נמוכה. מוקדם מדי לבלם'; } else { s.running = true; c.sfx('lever'); msg = 'הבלם משוחרר!'; c.note(`המנגנון עובד: נצרה, ארכובה ${WIND} פעמים, בלם.`); c.sleep(1300).then(() => c.solve('wind')); } } c.save();
    } });
}
function lamps(c) {
  const s = c.st, h = c.h, L = LAMPS[c.mode]; s.lamps ||= lampStart(c.mode); let done = false; h.board = true;
  c.focus({ title: 'לוח האותות', puzzle: 'lamps', ...h.pose.lamps, onClose: () => { h.board = false; }, status: () => { const n = s.lamps.filter((v) => !v).length; return n ? `להדליק את כולן. כבויות: ${n}` : 'כל הנורות דולקות!'; },
    buttons: () => [...s.lamps.map((v, i) => ({ id: String(i), label: '', on: v })), { id: 'again', label: L.n === 3 ? 'שוב' : '↺' }],
    press(id) { if (done) return; if (id === 'again') { s.lamps = lampStart(c.mode); c.sfx('click'); } else { s.lamps = lampToggle(s.lamps, +id, L.n); c.sfx('click'); } c.save(); c.sync(); if (s.lamps.every(Boolean)) { done = true; s.lampsOk = true; c.save(); c.sfx('chime'); c.sleep(900).then(() => { c.unfocus(); c.sfx('unlock'); c.say('כל הנורות דולקות, ודלת קטנה נפתחת בלוח. משהו נוצץ שם.'); }); } } });
}
function steam(c) {
  const s = c.st, h = c.h, S = STEAM[c.mode]; s.press ||= 0; let msg = '', done = false; c.note(`צינורות הקיטור: המחוג צריך לעמוד בדיוק על הירוק, ${S.t}.`);
  c.focus({ title: 'צינורות הקיטור', puzzle: 'steam', ...h.pose.steam, status: () => msg || `הלחץ: ${s.press}. הירוק: ${S.t}`,
    buttons: () => [...S.v.map((v, i) => ({ id: String(i), label: `שסתום ${i + 1}` + (c.easy ? ` (${v > 0 ? 'ועוד ' : 'פחות '}${Math.abs(v)})` : '') })), { id: 'rel', label: 'לשחרר את הלחץ' }],
    press(id) {
      if (done) return; if (id === 'rel') { s.press = 0; h.puff = 2; c.sfx('valve'); msg = 'הלחץ ירד לאפס'; return c.save(); } const i = +id, v = S.v[i], p = s.press + v; h.turn = i; c.sfx('valve');
      if (p > MAXP) { s.press = 0; h.puff = 6; c.hiss(1, { vol: 0.12 }); msg = 'יותר מדי! הקיטור ברח, ומתחילים מאפס'; return c.save(); }
      s.press = Math.max(0, p); c.note(`שסתום ${i + 1}: ${v > 0 ? 'מוסיף' : 'מוריד'} ${Math.abs(v)}.`); msg = s.press === S.t ? 'בדיוק על הירוק!' : `הלחץ: ${s.press}. ${s.press < S.t ? 'עוד לא הירוק' : 'עברנו את הירוק'}`;
      if (s.press === S.t) { done = true; s.steamOk = true; c.tone(1200, 0.9, { vol: 0.1, to: 1800 }); c.sleep(1000).then(() => { c.unfocus(); c.sfx('unlock'); c.say('שריקה נעימה, ותא קטן נפתח ליד הצינורות.'); }); } c.save();
    } });
}
