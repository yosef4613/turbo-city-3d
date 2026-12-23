// r3-police-fair: הודעה ברורה כשעולה כוכב — למה, ואיך בורחים. ובכוכב הראשון במשימה — כרזה שמסבירה מה קורה אם נעצרים.
// (במשחק הקודם, 074x_citysvc: "עבירה: התנגשות בניידת — ניידת בדרך", "מרדף! עצור בצד — הניידת אחריך")

export const STAR_REASON = {
  hit: 'פגעת ברכב',
  hitPolice: 'נכנסת בניידת',
  prop: 'פגעת ברכוש העירייה',
  redLight: 'עברת באדום',
  speeding: 'נסעת מהר מדי מול ניידת',
  resist: 'המשכת לנסוע מול הניידת',
};

export const ESCAPE_HINT = 'התרחק מהניידות וצא מעיגול החיפוש';

// טקסט ההודעה לאירוע police:wanted (או null — אין מה להגיד: ירידה, משימה שהזעיקה בעצמה, אפס)
export function starText(e) {
  if (!e || !(e.level > (e.prev | 0))) return null;
  const why = STAR_REASON[e.reason];
  if (!why) return null;
  const kmh = e.kmh ? ` (${e.kmh} קמ"ש)` : '';
  return `${'★'.repeat(e.level)} ${why}${kmh} — ${ESCAPE_HINT}`;
}

// כרזה בכוכב הראשון של משימה (פעם אחת לכל משימה): מעצר מכשיל — או, במשטרה רכה, רק אזהרה
export function missionBanner(e, shown) {
  if (!e || !e.mission || !(e.level > 0) || (e.prev | 0) > 0) return null;
  if (String(e.reason || '').startsWith('mission')) return null; // המשימה עצמה היא מרדף — יש לה הסבר משלה
  if (shown.has(e.mission)) return null;
  shown.add(e.mission);
  if (e.soft) return { k: 'משטרת טורבו סיטי', t: 'ניידת אחריך', s: 'אם תיעצר — רק אזהרה וקנס קטן. ' + ESCAPE_HINT, kind: 'gold', ms: 4600 };
  return { k: 'משטרת טורבו סיטי', t: 'זהירות — משטרה', s: 'אם תיעצר, המשימה תיכשל. ' + ESCAPE_HINT, kind: 'fail', ms: 5200 };
}

// שורת ההסבר בכרזה "נתפסת": הקנס, ואיפה השחקן נמצא עכשיו
export function bustedText(e) {
  const fine = e && e.fine ? `קנס: ₪${new Intl.NumberFormat('he-IL').format(e.fine)} · ` : '';
  return fine + 'שוחררת ליד מטה המשטרה';
}
