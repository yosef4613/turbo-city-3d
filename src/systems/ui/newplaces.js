// "נפתח מקום חדש": הודעה אחת מהטלפון לכל מקום גדול שאין אליו משימה בתחילת הסיפור (הפארק, האקווריום, הצלילה, הספארי, הצפון).
// נשלחת אחרי מספר משימות שהושלמו, רק כשפנויים, ולא יותר מאחת בארבע דקות משחק. מי שכבר היה במקום לא מקבל עליו הודעה.
const GAP = 240, NEAR = 130; // שניות, מטרים
export const NEW_PLACES = [
  { id: 'funpark', after: 1, text: 'פארק הטיילת פתוח! גלגל ענק, רכבת הרים ועוד מתקנים מעל הים. במפה (M) כותבים "גלגל" בחיפוש.' },
  { id: 'aquarium', after: 2, text: 'כבר היית באקווריום הגדול שליד הטיילת? הולכים במנהרה מתחת לדגים. במפה (M) כותבים "אקווריום".' },
  { id: 'dive', after: 3, text: 'מתחת למים יש שונית שלמה. עוצרים סירה במים עמוקים, או עומדים על חוף האי, ולוחצים F כדי לצלול. במפה (M) כותבים "צלילה".' },
  { id: 'safari', after: 4, text: 'ספארי טורבו פתוח: אריות, פילים וג\'ירפות, ונוסעים ביניהם ברכב. במפה (M) כותבים "ספארי".' },
  { id: 'sky_field', after: 3, text: 'ליד החווה נפתח שדה של כדורים פורחים! בבוקר ובשקיעה כולם באוויר. במפה (M) כותבים "כדור".' },
  { id: 'sky_mast', after: 4, text: 'ראית את הספינה הגדולה בשמיים? עולים אליה במגדל שעל חוף הטיילת. במפה (M) כותבים "ספינת אוויר".' },
  { id: 'north_village', after: 5, text: 'מצפון לעיר יש יער, כפר ליד האגם ומסלול ראלי. במפה (M) כותבים "כפר" או "יער".' },
];
/** done() — כמה משימות סיפור הושלמו · free() — אפשר להודיע עכשיו · at() → [{id, x, z}] · pos() · send(text) */
export function createNewPlaces({ done, free, at, pos, send }) {
  let told = new Set(), wait = 20, spots = null;
  return {
    /** פעם בשנייה */
    tick() {
      if (told.size >= NEW_PLACES.length) return; wait -= 1;
      const p = pos(); if (p) for (const q of NEW_PLACES) { if (told.has(q.id)) continue; spots = spots || new Map(at().map((s) => [s.id, s])); const s = spots.get(q.id); if (s && Math.hypot(s.x - p.x, s.z - p.z) < NEAR) told.add(q.id); }
      if (wait > 0) return; if (!free()) { wait = 5; return; }
      const n = done(), q = NEW_PLACES.find((x) => !told.has(x.id) && x.after <= n); if (!q) { wait = 10; return; }
      told.add(q.id); wait = GAP; send(q.text);
    },
    save: () => [...told],
    load(a) { told = new Set(Array.isArray(a) ? a.filter((x) => NEW_PLACES.some((q) => q.id === x)) : []); wait = 20; },
  };
}
