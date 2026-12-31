// "שומר האור" · חדר הפנס: דלק ולחץ, העדשה המלוחה, להצית את האור · בונוס על המרפסת: אותות לספינה, סימני הסערה. מה שרואים: floors/f5_lamp.js, floors/f5_deck.js
// מקומות עם deck: true — על המרפסת האמיתית, בקואורדינטות עולם (G.deck מגיע מ-run.js רק כשעומדים שם).
import { PIECES, ORDER, SYM } from '../engine.js';
import { live } from '../live.js';
import { CZ } from '../plan.js';
const mod = (v, n) => ((v % n) + n) % n;
export const SHIP = { x: 40, z: 2010 }, AIM = 284; // ספינת הדואר, והכיוון שלה מהפנס (מעלות מהצפון, עם כיוון השעון)
export const STEP = { easy: 45, medium: 45, hard: 22.5 }, TURNS = { easy: 3, medium: 4, hard: 9 }, WIPE = 194; // מעלות בכל סיבוב מנוף · כמה סיבובים מההתחלה עד הספינה · איפה עומדים כשמנגבים
export const GREEN = { easy: [5, 9], medium: [6, 8], hard: [6, 8] }, GRACE = { easy: 0, medium: 2, hard: 1.5 }, LEAK = { easy: 0, medium: 1.5, hard: 1 };
export const CLEAN0 = { easy: [1, 3, 5, 7], medium: [], hard: [] };
export const SIGTXT = { easy: '●● ▬', medium: '●●● ▬ ●●●', hard: '●●● ▬▬ ●●● ▬' }, sigSeq = (m) => [...SIGTXT[m]].filter((q) => q !== ' ').map((q) => (q === '▬' ? 1 : 0));
export const CONES = ['▲', '▼', '●', '■'], CONE_NAME = ['חרוט למעלה', 'חרוט למטה', 'כדור', 'תוף'], WIND = 'מצפון';
export const BOOK = { easy: [['מצפון', [0, 2]]], medium: [['מצפון', [0, 2, 0]]], hard: [['מצפון', [0, 2, 0, 1]], ['ממזרח', [2, 0, 3, 1]], ['מדרום', [3, 1, 0, 2]]] }, coneAns = (m) => BOOK[m].find((e) => e[0] === WIND)[1];
export const SYMC = ['anchor', 'kettle', 'compass', 'gear'];
const RIDDLE = { gear: 'מה שמסובב', anchor: 'מה שמחזיק', compass: 'מה שמכוון', kettle: 'מה שמחמם' }, pc = (s) => Object.values(PIECES).find((p) => p.sym === s), nameOf = (s) => pc(s).name;
export const CODE = ORDER.map((s) => pc(s).d);
export const turnOf = (s, m) => AIM + ((s.lensK || 0) - TURNS[m]) * STEP[m], aimed = (s, m) => mod(turnOf(s, m) - AIM, 360) === 0, toAim = (s, m) => mod(TURNS[m] - (s.lensK || 0), 360 / STEP[m]);
export const facing = (s, m) => mod(Math.round((WIPE - turnOf(s, m)) / 45), 8);
export const wiped = (s, m) => (s.wiped ||= Array.from({ length: 8 }, (_, i) => CLEAN0[m].includes(i))), dirty = (s, m) => wiped(s, m).filter((w) => !w).length;
export const wheels = (s, m) => ({ sym: (s.sym ||= m === 'easy' ? ORDER.map((q) => SYMC.indexOf(q)) : [0, 0, 0, 0]), dig: (s.dig ||= [0, 0, 0, 0]) });
/** הלחץ דולף רק כשעומדים מול המשאבה (בינוני וקשה) */
export function leak(c, dt) { const s = c.st, h = c.h, m = c.mode; if (!s.filled || c.solved('fuel') || c.easy || !(s.pressure > 0) || !c.focused || c.focused.puzzle !== 'fuel') return; h.idle = (h.idle || 0) + dt; if (h.idle < GRACE[m]) return; h.leakT = (h.leakT || 0) + dt; if (h.leakT >= LEAK[m]) { h.leakT = 0; s.pressure = Math.max(0, s.pressure - 1); c.save(); } }

// איפה יוסף עומד: מעלות מהצפון ומרחק מהמרכז
const at = (deg, r, u = 0) => { const a = (deg * Math.PI) / 180; return [Math.sin(a) * r + Math.cos(a) * u, CZ - Math.cos(a) * r + Math.sin(a) * u]; };
export const AT = { deck: [0, -7.65], chest: at(45, 2.75), tank: at(90, 2.5, -0.8), pump: at(90, 2.5, 0.6), lens: at(212, 2.45), burner: at(315, 2.6), collar: at(296, 2.6), striker: at(334, 2.6), bench: at(262, 2.75) };
const FACE = { chest: 0.8, tank: 1.6, pump: 1.6, lens: 0.55, burner: 2.36, light: 2.36, collar: 2.0, striker: 2.7, bench: -1.6 }; // לאן מסתכלים כשעומדים שם
export const DECK = { can: 162, signal: 302, card: 319, mast: 339, vane: 355, book: 11 }; // מעלות על המרפסת
const NOTE = '"לפני שמסובבים את העדשה משחררים את הבלם, ואחרי הכיוון נועלים אותו."', sym = (s, px) => `<svg viewBox="0 0 64 64" width="${px}" height="${px}" style="color:#ffcf6a;vertical-align:middle">${SYM[s]}</svg>`;

export default {
  n: 5, id: 'lantern', name: 'חדר הפנס', enterText: 'חדר הפנס. בין הגלים, במערב, רואים את ספינת הדואר. עוד צעדים אחדים, והאור יחזור.',
  next(c) {
    const s = c.st, m = c.mode;
    if (!c.solved('fuel')) return !s.filled ? (c.has('paraffin') ? 'לשפוך את פח הנפט למיכל הנחושת שליד המשאבה' : 'המיכל ריק. פח הנפט קשור למעקה, בחוץ על המרפסת') : 'להעלות את הלחץ במשאבה עד הירוק, ולנעול';
    if (!c.solved('lens')) return !c.has('rag') ? 'העדשה מכוסה מלח. בשידת הכלים יש סמרטוט' : dirty(s, m) ? `לנקות את לוחות העדשה (נשארו ${dirty(s, m)})` : 'לכוון את העין הזהובה של העדשה אל הספינה, ולנעול את הבלם';
    if (!c.solved('ignite')) return !s.codeOk ? 'לפתוח את המבער: הסדר חרוט על הצווארון, והספרות בדפי היומן' : c.has('l5striker') ? 'להצית את המבער' : 'לקחת את הצור והמצת שתלוי ליד המבער';
    const b = []; if (!c.solved('signal')) b.push('אותות לספינה'); if (!c.solved('cones')) b.push('סימני הסערה'); return b.length ? `המבער בוער. אפשר להדליק את האור, ועל המרפסת נשאר בונוס: ${b.join(' ו')}` : 'הכול מוכן. להדליק את האור!';
  },
  items: {
    paraffin: { name: 'פח נפט', desc: 'פח אדום כבד, מלא נפט', icon: '<rect x="14" y="20" width="32" height="36" rx="4" fill="#c8402c"/><rect x="20" y="11" width="12" height="10" fill="#9aa1a8"/><path d="M40 20q12-2 10 12" fill="none" stroke="#9aa1a8" stroke-width="5"/><rect x="19" y="32" width="22" height="12" fill="#f4e6c8"/>' },
    rag: { name: 'סמרטוט', desc: 'בד רך לניקוי זכוכית', icon: '<path d="M8 22l26-8 22 10-7 26-30 5z" fill="#f0e2be"/><path d="M18 30l28 3M20 42l26 2" stroke="#b9a878" stroke-width="4"/>' },
    l5striker: { name: 'צור ומצת', desc: 'המצית הישן של שומרי המגדלור', icon: '<rect x="10" y="32" width="32" height="11" rx="4" fill="#9aa1a8"/><rect x="38" y="26" width="16" height="22" rx="3" fill="#c79a42"/><path d="M20 24l-5-9M29 22V10M38 22l6-10" stroke="#ffcf4a" stroke-width="4" stroke-linecap="round"/>' },
  },
  spots(c) {
    const s = c.st, m = c.mode, L = [], D = c.G && c.G.deck, add = (id, p, r, text, run, when) => L.push({ id, at: p, stand: [...p, FACE[id] ?? 0], r, text, run, when: () => !c.G.deck && (!when || when()) });
    add('deck', AT.deck, 0.95, 'לצאת אל המרפסת', () => live.run && live.run.toDeck());
    add('chest', AT.chest, 1.0, () => (c.has('rag') ? 'שידת הכלים' : 'לפתוח את שידת הכלים'), () => chest(c));
    add('tank', AT.tank, 0.8, () => (s.filled ? 'מיכל הדלק (מלא)' : c.has('paraffin') ? 'לשפוך את הנפט למיכל' : 'מיכל הדלק (ריק)'), () => tank(c));
    add('pump', AT.pump, 0.8, () => (c.solved('fuel') ? 'משאבת הדלק (נעולה)' : 'משאבת הדלק'), () => pump(c));
    add('lens', AT.lens, 1.0, () => (c.solved('lens') ? 'העדשה (מכוונת)' : 'העדשה הגדולה'), () => lens(c));
    add('burner', AT.burner, 0.8, () => (!s.codeOk ? 'המבער' : c.has('l5striker') ? 'להצית את המבער' : 'המבער (פתוח)'), () => burner(c), () => !c.solved('ignite'));
    add('collar', AT.collar, 0.72, 'לקרוא את החריטה על צווארון המבער', () => collar(c), () => !s.codeOk);
    add('striker', AT.striker, 0.72, 'לקחת את הצור והמצת', () => { c.give('l5striker', 'הצור והמצת של זלמן אצלך.'); if (s.codeOk) c.say('הצור והמצת אצלך. עכשיו אל המבער.'); }, () => !c.solved('ignite') && !c.has('l5striker'));
    add('light', AT.burner, 1.1, 'להדליק את האור', () => live.run && live.run.light(), () => !!(c.G && c.G.S.ready));
    add('bench', AT.bench, 0.8, 'הפינה של זלמן', () => c.say(c.solved('ignite') ? 'התרמוס עוד חם. מכאן זלמן מסתכל על הים כל לילה.' : 'תרמוס, כוס, ושמיכה. מכאן זלמן רואה את הים.'));
    if (!D) return L; const deck = (id, deg, r, text, run, when) => L.push({ id, deck: true, at: D.P(deg, 4.5), r, y: 1.3, text, run, when: () => !!c.G.deck && (!when || when()) });
    deck('can', DECK.can, 1.0, () => (s.filled ? 'פח הנפט (ריק)' : 'לקחת את פח הנפט'), () => { if (s.filled) return c.say('הפח ריק. הנפט כבר במיכל.'); c.give('paraffin', 'התרת את החבל. פח נפט כבד נכנס לתיק.'); c.progress('fuel', 'שלב 2 מתוך 3: למלא את מיכל הדלק'); c.note('פח הנפט היה קשור למעקה המרפסת. את הנפט שופכים למיכל הנחושת שליד המשאבה.'); }, () => !c.has('paraffin'));
    deck('signal', DECK.signal, 0.85, () => (c.solved('signal') ? 'פנס האותות' : 'פנס האותות'), () => signal(c));
    deck('card', DECK.card, 0.65, 'לקרוא את כרטיס האותות', () => { s.cardRead = true; c.progress('signal', 'שלב 2 מתוך 2: להבהב את הרצף בפנס'); c.view({ title: 'כרטיס האותות', html: `<p>ראית ספינה? אותת לה:</p><p style="font-size:44px;font-weight:900;text-align:center;letter-spacing:6px;direction:ltr;color:#ffe58a">${SIGTXT[m]}</p><p>● הבהוב קצר, הכפתור הירוק. ▬ הבהוב ארוך, הכפתור האדום. הרווחים רק מפרידים בין הקבוצות.</p><p class="muted">סבא זלמן</p>`, note: `כרטיס האותות שעל המרפסת: ${SIGTXT[m]} (● קצר, ▬ ארוך)` }); }, () => !c.solved('signal'));
    deck('mast', DECK.mast, 0.8, () => (c.solved('cones') ? 'תורן סימני הסערה' : 'להכין את סימני הסערה'), () => mast(c));
    deck('vane', DECK.vane, 0.6, 'להביט בשבשבת הרוח', () => { s.vane = true; c.focus({ title: 'שבשבת הרוח', puzzle: 'cones', cam: c.h.dpose.vane.cam, look: c.h.dpose.vane.look, status: () => `החץ מצביע אל המקום שממנו באה הרוח: ${WIND}`, buttons: () => [{ id: 'ok', label: 'הבנתי', on: true }], press: () => c.unfocus() }); c.note(`שבשבת הרוח בראש התורן: הרוח נושבת ${WIND}, והסערה באה ${WIND}.`); }, () => !c.solved('cones'));
    deck('book', DECK.book, 0.75, 'לקרוא בספר סימני הסערה', () => book(c), () => !c.solved('cones'));
    return L;
  },
  puzzles: {
    fuel: { kind: 'main', title: 'דלק ולחץ', hints(c) {
      const s = c.st, z = GREEN[c.mode]; if (!s.filled && !c.has('paraffin')) return ['המיכל שליד המשאבה ריק. מאיפה אפשר להביא נפט?', 'זלמן שומר את הנפט מחוץ לחדר. הדלת האדומה יוצאת אל המרפסת, ושם קשור למעקה פח אדום.', 'צא אל המרפסת, לך לצד הדרומי שלה וקח את הפח האדום. אחר כך חזור פנימה.'];
      if (!s.filled) return ['פח הנפט אצלך. לאן שופכים אותו?', 'ליד המשאבה, בקיר המזרחי, עומד מיכל נחושת ריק.', 'גש למיכל הנחושת ולחץ F. החלונית שבצדו תתמלא.'];
      return ['המיכל מלא. עכשיו צריך לחץ בצינור.', `כל תנועה של הידית מעלה את הלחץ באחת${c.easy ? ', והוא לא יורד מעצמו' : ', אבל כשמפסיקים הוא דולף לאט'}. הפס הירוק (${z[0]} עד ${z[1]}) הוא הלחץ הנכון.`, `גש למשאבה, הנע את הידית עד שהמחוג בירוק (${z[0]} עד ${z[1]}), ומיד סובב את הגלגל שנועל את הלחץ. עכשיו הלחץ ${s.pressure || 0}.`]; } },
    lens: { kind: 'main', title: 'העדשה המלוחה', hints(c) {
      const s = c.st, m = c.mode, d = dirty(s, m), n = toAim(s, m); if (!c.has('rag') && d) return ['הזכוכית מכוסה מלח עבה. צריך משהו רך לנגב בו.', 'שידת הכלים עומדת ליד הדלת של המרפסת.', 'גש לשידה ולחץ F. הסמרטוט נכנס לתיק.'];
      if (d) return ['העדשה בנויה משמונה לוחות זכוכית. חלק מהם לבנים ממלח.', 'מנגבים את הלוח שמולך. כדי להביא לוח אחר, משחררים את הבלם ומסובבים במנוף.', `נשארו ${d} לוחות מלוחים. נגב, סובב במנוף, ונגב שוב, עד שכולם נקיים.`];
      if (n) return [s.brakeOff ? 'הבלם משוחרר. עכשיו מסובבים את העדשה אל הספינה.' : 'העדשה נקייה. עכשיו מכוונים את העין הזהובה שלה אל הספינה.', c.hard ? 'רואים את הספינה מבעד לחלון המערבי. העין הזהובה צריכה לפנות אליה.' : 'החץ האדום על הרצפה מראה איפה הספינה. כשהעין מכוונת אליה, היא זוהרת ונורית ירוקה נדלקת.', `${s.brakeOff ? 'סובב' : 'שחרר את הבלם, סובב'} במנוף ${n === 1 ? 'פעם אחת' : n + ' פעמים'}, ואז נעל את הבלם.`];
      return ['העדשה נקייה ומכוונת אל הספינה. נשאר רק לקבע אותה.', 'הבלם נמצא ליד המנוף. כשהוא נעול, העדשה לא זזה.', 'לחץ על "לנעול את הבלם".']; } },
    ignite: { kind: 'main', title: 'להצית את האור', hints(c) {
      const s = c.st, f = c.solved('fuel'); if (!f || !c.solved('lens')) return ['המבער עוד לא מוכן להצתה.', f ? 'העדשה עוד מלוחה או לא מכוונת.' : 'אין לחץ בדלק.', f ? 'פתור קודם את "העדשה המלוחה": סמרטוט מהשידה, ניקוי, כיוון אל הספינה ונעילת הבלם.' : 'פתור קודם את "דלק ולחץ": נפט מהמרפסת, מילוי המיכל, ולחץ בירוק.'];
      if (!s.codeOk) return ['על המבער ארבעה גלגלי סמל, ומתחתם ארבעה גלגלי ספרה.', `על צווארון המבער ${c.hard ? 'חרוטה חידה שמסדרת את הסמלים' : 'חרוט הסדר של הסמלים'}. מתחת לכל סמל שמים את הספרה מדף היומן שלו. הדפים בפנקס, וגם על הלוח שליד המבער.`, `מימין לשמאל: ${ORDER.map((q) => nameOf(q) + ' ' + pc(q).d).join(', ')}.`];
      return ['המבער נפתח. עכשיו צריך אש.', 'על וו, בצד המבער, תלוי צור ומצת.', c.has('l5striker') ? 'גש למבער ולחץ F.' : 'קח את הצור והמצת, גש למבער ולחץ F.']; } },
    signal: { kind: 'bonus', title: 'אותות לספינה', hints: (c) => (!c.st.cardRead ? ['על המרפסת עומד פנס אותות. מישהו השאיר לידו הוראות.', 'על המעקה, מימין לפנס, מוצמד כרטיס קטן.', 'צא למרפסת, קרא את הכרטיס, ואז גש לפנס.'] : ['נקודה היא הבהוב קצר, וקו הוא הבהוב ארוך.', `הרצף שבכרטיס: ${SIGTXT[c.mode]}. הרווחים רק מפרידים בין הקבוצות.`, `לפי הסדר: ${sigSeq(c.mode).map((v) => (v ? 'ארוך' : 'קצר')).join(', ')}. אם טעית, מתחילים מחדש.`]) },
    cones: { kind: 'bonus', title: 'סימני הסערה', hints(c) {
      const a = coneAns(c.mode); if (!c.st.bookRead) return ['על התורן מניפים סימני סערה, אבל אילו?', 'על המרפסת, על מעמד קטן, מונח ספר הסימנים.' + (c.hard ? ' והשבשבת שבראש התורן מראה מאיפה הרוח.' : ''), 'צא למרפסת וקרא בספר שליד התורן.'];
      return [c.hard ? 'בספר שלוש סערות, ורק אחת מהן נכונה. השבשבת תגיד לך איזו.' : 'גש לתורן, והחלף כל צורה עד שהיא כמו בספר.', c.hard ? `הרוח נושבת ${WIND}. חפש בספר את הסערה ${WIND}.` : `בספר: סערה ${WIND}. הסדר הוא משמאל לימין.`, `משמאל לימין: ${a.map((q) => CONE_NAME[q]).join(', ')}. ואז "להניף".`]; } },
  },
};

function chest(c) {
  const s = c.st; c.sfx('drawer'); if (c.has('rag')) return c.say(`בשידה נשארו מברשות ושמן. והפתק של זלמן: ${NOTE}`, { long: true }); s.chest = true;
  c.give('rag', `סמרטוט נקי, ופתק של זלמן: ${NOTE}`); c.note(`פתק בשידת הכלים: ${NOTE}`); if (!c.solved('lens')) c.progress('lens', 'שלב 2 מתוך 3: לנקות את שמונת הלוחות');
}
function tank(c) {
  const s = c.st, z = GREEN[c.mode]; if (s.filled) return c.say('המיכל מלא, והנפט מחכה בצינור. עכשיו המשאבה.'); if (!c.has('paraffin')) return c.say('המיכל ריק. זלמן שומר את הנפט בחוץ, על המרפסת, קשור למעקה.');
  s.filled = true; c.h.pour = 1.8; c.take('paraffin'); c.sfx('splash'); c.tone(180, 0.6, { vol: 0.08, to: 120 }); c.say('הנפט נשפך למיכל, והחלונית שבצדו מתמלאת. עכשיו המשאבה.'); c.progress('fuel', 'שלב 3 מתוך 3: להעלות לחץ עד הירוק ולנעול'); c.note(`משאבת הדלק: להעלות את המחוג לפס הירוק (${z[0]} עד ${z[1]}), ואז לנעול בגלגל.`);
}
function pump(c) {
  const s = c.st, h = c.h, z = GREEN[c.mode]; if (c.solved('fuel')) return c.say('הלחץ נעול, והדלק זורם אל המבער.'); if (!s.filled) return c.say(c.has('paraffin') ? 'המיכל עוד ריק. קודם שופכים אליו את הנפט.' : 'המשאבה שואבת אוויר. המיכל ריק, והנפט בחוץ על המרפסת.'); h.idle = h.leakT = 0;
  c.focus({ title: 'משאבת הדלק', puzzle: 'fuel', ...h.pose.pump, status: () => { const p = s.pressure || 0; return s.locked ? 'הלחץ נעול!' : `לחץ ${p} · ` + (p < z[0] ? 'נמוך מדי' : p > z[1] ? 'גבוה מדי' : 'בירוק! לנעול עכשיו'); }, buttons: () => [{ id: 'arm', label: 'להניע את הידית' }, { id: 'lock', label: 'לנעול את הלחץ בגלגל' }],
    press(id) {
      if (s.locked) return; const p = s.pressure || 0; if (id === 'lock') { if (p < z[0]) { c.sfx('locked'); return c.say(p ? 'הלחץ נמוך מדי. המחוג עוד לא בירוק.' : 'אין עדיין לחץ. הנע את הידית כמה פעמים.'); } if (p > z[1]) { c.sfx('locked'); return c.say('הלחץ גבוה מדי. עוד קצת, ושסתום הביטחון יוריד אותו.'); } s.locked = true; c.sfx('valve'); c.sfx('gear'); c.say('הגלגל ננעל. הלחץ יציב, והדלק זורם אל המבער.'); return c.solve('fuel'); }
      h.idle = h.leakT = 0; h.stroke = 1; s.pressure = p + 1; c.sfx('lever'); c.tone(110 + s.pressure * 18, 0.12, { type: 'triangle', vol: 0.08 }); if (s.pressure > 10) { s.pressure = 5; h.hissing = 5; c.sfx('valve'); c.say('שסתום הביטחון נפתח בשריקה, והלחץ ירד. זה בסדר, פשוט שוב.'); } else if (s.pressure === z[0]) c.say('המחוג נכנס לירוק! עכשיו לנעול.'); c.save(); } });
}
function lens(c) {
  const s = c.st, m = c.mode, h = c.h; if (c.solved('lens')) return c.say('העדשה נקייה, מכוונת אל הספינה ונעולה.'); if (!c.has('rag') && dirty(s, m)) return c.say('העדשה מכוסה מלח קשה, וביד זה לא יורד. בשידת הכלים יש סמרטוט.');
  c.focus({ title: 'העדשה הגדולה', puzzle: 'lens', ...h.pose.lens, status: () => { const d = dirty(s, m); return d ? `הלוח שמולך ${s.wiped[facing(s, m)] ? 'נקי' : 'מלוח'} · נשארו ${d} מלוחים` : aimed(s, m) && !c.hard ? 'מכוונת אל הספינה! לנעול את הבלם' : 'נקייה. לכוון את העין הזהובה אל הספינה'; },
    buttons: () => [{ id: 'wipe', label: 'לנגב את הלוח', off: !dirty(s, m) || s.wiped[facing(s, m)] }, { id: 'turn', label: 'לסובב במנוף' }, { id: 'brake', label: s.brakeOff ? 'לנעול את הבלם' : 'לשחרר את הבלם', on: !!s.brakeOff }],
    press(id) {
      if (c.solved('lens')) return; if (id === 'wipe') { const i = facing(s, m); if (s.wiped[i]) return; s.wiped[i] = true; h.wipe = 1; c.sfx('slide'); c.tone(1150, 0.14, { type: 'square', vol: 0.03, to: 800 }); const d = dirty(s, m); if (d) c.progress('lens', `שלב 2 מתוך 3: לנקות את הלוחות (נשארו ${d})`); else { c.sfx('chime'); c.progress('lens', 'שלב 3 מתוך 3: לכוון אל הספינה ולנעול'); c.say('כל הלוחות נקיים! עכשיו לכוון את העין הזהובה אל הספינה.'); c.note('העדשה נקייה. משחררים את הבלם, מסובבים במנוף עד שהעין הזהובה מול הספינה (במערב), ונועלים את הבלם.'); } c.save(); c.sync(); return; }
      if (id === 'turn') { if (!s.brakeOff) { c.sfx('locked'); return c.say('המנוף תקוע: הבלם נעול.'); } s.lensK = (s.lensK || 0) + 1; c.sfx('gear'); c.tone(150, 0.25, { type: 'triangle', vol: 0.05, to: 110 }); if (aimed(s, m) && !dirty(s, m) && !c.hard) { c.sfx('chime'); c.say('העין הזהובה זוהרת: היא מול הספינה! לנעול את הבלם.'); } c.save(); c.sync(); return; }
      if (!s.brakeOff) { s.brakeOff = true; c.sfx('lever'); c.say('הבלם משוחרר. המנוף מסובב את העדשה.'); c.save(); c.sync(); return; } const n = toAim(s, m);
      if (dirty(s, m)) { c.sfx('locked'); return c.say('עוד לא. על הלוחות נשאר מלח, והאור יתפזר.'); } if (n) { c.sfx('locked'); return c.say('העין הזהובה עוד לא מול הספינה. ' + (c.hard ? 'להמשיך לסובב.' : n === 1 ? 'עוד סיבוב אחד.' : `עוד ${n} סיבובים.`)); }
      s.brakeOff = false; c.sfx('gear'); c.sfx('lever'); c.save(); c.sync(); c.say('הבלם ננעל. העדשה נקייה, ומכוונת ישר אל הספינה.'); c.solve('lens'); } });
}
function collar(c) {
  c.progress('ignite', 'שלב 1 מתוך 2: לסדר סמלים וספרות במבער'); const w = (i) => (i ? 'אחר כך' : 'קודם');
  c.view({ title: 'צווארון המבער', html: c.hard ? `<p>על הפליז חרוטה חידה, והסמלים עצמם נמחקו:</p><p style="font-size:26px;line-height:1.8">${ORDER.map((s, i) => `${w(i)}: <b>${RIDDLE[s]}</b>`).join('<br>')}</p><p class="muted">הסמלים הם אלה שבדפי היומן: עוגן, קומקום, מצפן וגלגל שיניים.</p>` : `<p>על הפליז חרוטים ארבעה סמלים, מימין לשמאל:</p><div class="row" style="justify-content:center">${ORDER.map((s, i) => `<span style="text-align:center">${sym(s, 84)}<br>${nameOf(s)}</span>${i < 3 ? '<span style="font-size:32px">←</span>' : ''}`).join('')}</div><p class="muted">מתחת לכל סמל שמים את הספרה מדף היומן שלו.</p>`,
    note: c.hard ? `צווארון המבער: ${ORDER.map((s) => RIDDLE[s]).join(', אחר כך ')}. מתחת לכל סמל הספרה מדף היומן שלו.` : `צווארון המבער, מימין לשמאל: ${ORDER.map(nameOf).join(', ')}. מתחת לכל סמל הספרה מדף היומן שלו.` });
}
function burner(c) {
  const s = c.st, m = c.mode; if (!c.solved('fuel')) return c.say('המבער יבש. קודם צריך דלק ולחץ.'); if (!c.solved('lens')) return c.say('עוד מוקדם. העדשה מלוחה, ולא מכוונת אל הספינה.');
  if (s.codeOk) { if (!c.has('l5striker')) return c.say('המבער פתוח, ואין אש. על הוו, בצד המבער, תלוי צור ומצת.'); s.lit = true; c.h.spark = 1; c.take('l5striker'); c.sfx('spark'); c.sfx('ignite'); c.tone(220, 0.8, { vol: 0.08, to: 440 }); c.say('ניצוץ, להבה כחולה, ואז אור זהוב. העדשה מתמלאת באור!', { long: true }); return c.solve('ignite'); }
  const w = wheels(s, m); c.focus({ title: 'המבער', puzzle: 'ignite', ...c.h.pose.burner, status: () => (c.h.opened ? 'נפתח!' : c.easy ? 'הסמלים במקומם. מתחת לכל אחד, הספרה מדף היומן' : 'למעלה הסמלים לפי הצווארון, למטה הספרות מהדפים'),
    buttons: () => [...[0, 1, 2, 3].map((i) => ({ id: 's' + i, label: nameOf(SYMC[w.sym[i]]).split(' ')[0], off: c.easy })), ...[0, 1, 2, 3].map((i) => ({ id: 'd' + i, label: String(w.dig[i]) })), { id: 'try', label: 'לפתוח', on: true }],
    press(id) {
      if (s.codeOk) return; const i = +id[1]; if (id !== 'try') { if (id[0] === 's') w.sym[i] = (w.sym[i] + 1) % 4; else w.dig[i] = (w.dig[i] + 1) % 10; c.sfx('click'); c.save(); return; }
      if (!ORDER.every((q, k) => SYMC[w.sym[k]] === q)) return c.wrong('הסדר של הסמלים לא נכון. הסדר חרוט על צווארון המבער.'); if (!CODE.every((d, k) => w.dig[k] === d)) return c.wrong('הסמלים נכונים, אבל אחת הספרות שגויה. הספרות בדפי היומן.');
      s.codeOk = true; c.sfx('unlock'); c.tone(523, 0.5, { type: 'triangle', vol: 0.1 }); c.progress('ignite', 'שלב 2 מתוך 2: להצית את המבער'); c.note('המבער נפתח. מציתים אותו בצור ובמצת שתלוי בצדו.'); c.save(); c.sync(); c.sleep(900).then(() => { c.unfocus(); c.say(c.has('l5striker') ? 'נקישה, והמבער נפתח. עכשיו להצית.' : 'נקישה, והמבער נפתח. עכשיו צריך אש: בצדו תלוי צור ומצת.'); }); } });
}
function signal(c) {
  const s = c.st, h = c.h, want = sigSeq(c.mode); if (c.solved('signal')) return c.say('הספינה כבר ענתה. היא יודעת שיש כאן מישהו.'); s.sig ||= [];
  c.focus({ title: 'פנס האותות', puzzle: 'signal', ...h.dpose.signal, status: () => (s.sigOk ? 'הספינה עונה!' : !s.cardRead ? 'איזה רצף? הכרטיס מוצמד למעקה' : `${s.sig.length} מתוך ${want.length} · לפי הכרטיס`), buttons: () => [{ id: 's', label: 'הבהוב קצר' }, { id: 'l', label: 'הבהוב ארוך' }],
    press(id) {
      if (s.sigOk) return; const v = id === 'l' ? 1 : 0; h.flash = v ? 0.85 : 0.3; h.pressed = id; c.tone(v ? 330 : 440, h.flash, { type: 'square', vol: 0.05 }); if (want[s.sig.length] !== v) { s.sig = []; c.save(); return c.wrong('הספינה לא ענתה. הרצף התבלבל, ומתחילים מההתחלה.'); }
      s.sig.push(v); c.save(); if (s.sig.length < want.length) { c.progress('signal', `הבהובים: ${s.sig.length} מתוך ${want.length}`); return; } s.sigOk = true; h.answer = 2.6; c.sleep(900).then(() => { c.sfx('horn'); c.say('מעבר לגלים, הספינה מבהבת פעמיים: ראו אותך!', { long: true }); }); c.sleep(2700).then(() => c.solve('signal')); } }); if (s.sigOk) c.solve('signal');
}
function book(c) {
  const R = BOOK[c.mode], T = (a) => a.map((q) => CONES[q]).join(' '); c.st.bookRead = true; c.progress('cones', 'שלב 2 מתוך 2: להניף את הסימנים על התורן');
  c.view({ title: 'ספר סימני הסערה', html: `<table style="width:100%;font-size:30px;line-height:1.7">${R.map(([w, a]) => `<tr><td><b>סערה ${w}</b></td><td style="direction:ltr;text-align:left;letter-spacing:8px;color:#ffe58a">${T(a)}</td></tr>`).join('')}</table><p>הסדר משמאל לימין. ▲ חרוט למעלה · ▼ חרוט למטה · ● כדור · ■ תוף</p>${R.length > 1 ? '<p class="muted">איזו סערה מתקרבת? השבשבת שבראש התורן יודעת.</p>' : ''}`, note: `ספר סימני הסערה, משמאל לימין: ${R.map(([w, a]) => `סערה ${w}: ${a.map((q) => CONE_NAME[q]).join(', ')}`).join(' | ')}` });
}
function mast(c) {
  const s = c.st, a = coneAns(c.mode), n = a.length; if (c.solved('cones')) return c.say('הסימנים מתנופפים על התורן. כל סירה בסביבה יודעת שיש סערה.'); if (!s.hoisted || s.hoisted.length !== n) s.hoisted = Array(n).fill(0);
  c.focus({ title: 'תורן סימני הסערה', puzzle: 'cones', ...c.h.dpose.mast, status: () => (s.up ? 'מניפים!' : !s.bookRead ? 'אילו סימנים? הספר על המעמד, מימין' : 'הסדר משמאל לימין, לפי הספר'), buttons: () => [...s.hoisted.map((v, i) => ({ id: String(n - 1 - i), label: CONE_NAME[s.hoisted[n - 1 - i]] })), { id: 'up', label: 'להניף', on: true }],
    press(id) { if (s.up) return; if (id !== 'up') { s.hoisted[+id] = (s.hoisted[+id] + 1) % 4; c.sfx('click'); c.save(); c.sync(); return; } if (!s.hoisted.every((v, i) => v === a[i])) return c.wrong('הסימנים לא מתאימים לסערה שבספר.'); s.up = true; c.sfx('whoosh'); c.save(); c.sync(); c.sleep(1800).then(() => c.solve('cones')); } }); if (s.up) c.solve('cones');
}
