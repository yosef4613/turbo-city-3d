// r7-villas: מה נשמר ברישום של סירה מצוירת באי — הסוג, המידות, הצבעים והציוד. אותם ערכים בציור (boatdraw.js) ובסירה
// האמיתית (boats/moored.js). קובץ קטן ונפרד: resort.js נטען בעליית המשחק, וציור הסירות רק כשמתקרבים לאי.
import { BY_VTYPE } from '../../boats/catalog.js';

export function boatSpec({ type, L, B, color, stripe, design = 0, engine = 0, elec = 0 }) {
  const m = BY_VTYPE[type];
  return { type, L: L || m.len, B: B || m.beam, color, stripe, up: { engine, tank: 0, fishing: m.fish0 | 0, elec, design } };
}
