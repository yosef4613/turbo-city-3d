// שדה התעופה — ציוד הקרקע.
// (גרסה 2, שירותי קרקע: הציוד הסטטי — רכבות העגלות בשערים והמדרגות בעמדות המרוחקות — הוחלף בכלים חיים שנוסעים
// ועובדים: src/systems/traffic/airport/ground/. כשהם לא בעבודה הם חונים בחניון הכלים שבמערב הרחבה. כאן נשארו רק
// סימוני החניון על הבטון: מסגרת לבנה מקווקוות ושורות חנייה.)
import { col } from '../geo.js';
import { K } from '../materials.js';

const PL = [K.PLAIN, 0, 3, 0];

export function buildEquipment(L, env) {
  const G = L.ground;
  // החניון: בין עמדות המטען לפינה המערבית של הטרמינל (אותם מספרים כמו ב-traffic/airport/ground/sim.js)
  const x0 = L.terminal.x0 - 34 - 2.2, x1 = L.terminal.x0 - 34 + 9 * 3.3 + 1.0, z0 = L.terminal.zFace + 9, z1 = L.terminal.zFace + 9 + 40;
  const g = env.geo(L.terminal.x0, L.terminal.zFace, 'marks');
  const white = col('#E9E9E4'), y = G + 0.135;   // כמו שאר הסימונים (ground.js: yMark)
  const dash = (ax, az, bx, bz) => {
    const len = Math.hypot(bx - ax, bz - az), n = Math.floor(len / 1.6), ang = Math.atan2(bz - az, bx - ax);
    for (let k = 0; k < n; k++) { const t = (k + 0.25) / n; g.box(ax + (bx - ax) * t, y, az + (bz - az) * t, 0.9, 0.14, 0.01, ang, white, PL); }
  };
  dash(x0, z0, x1, z0); dash(x0, z1, x1, z1); dash(x0, z0, x0, z1); dash(x1, z0, x1, z1);
  return null;
}
