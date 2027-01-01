// שדה התעופה — ציוד הקרקע.
// (גרסה 2, שירותי קרקע: הציוד הסטטי — רכבות העגלות בשערים והמדרגות בעמדות המרוחקות — הוחלף בכלים חיים שנוסעים
// ועובדים: src/systems/traffic/airport/ground/. כאן רק הסימונים על האספלט של מגרשי הכלים (L.gse — shared/airfield_ext.js):
// מסגרת מקווקוות לכל מגרש, וקו בין כלי לכלי. השמות של השורות מצוירים בערכה של הכלים (ground/index.js: floorNames).)
import { col } from '../geo.js';
import { K } from '../materials.js';

const PL = [K.PLAIN, 0, 3, 0];

export function buildEquipment(L, env) {
  const G = L.ground;
  const white = col('#E9E9E4'), y = G + 0.135;   // כמו שאר הסימונים (ground.js: yMark)
  for (const lot of Array.isArray(L.gse) ? L.gse : []) {
    const g = env.geo(lot.x0, lot.z0, 'marks'), { x0, x1, z0, z1 } = lot;
    const dash = (ax, az, bx, bz) => {
      const len = Math.hypot(bx - ax, bz - az), n = Math.floor(len / 1.6), ang = Math.atan2(bz - az, bx - ax);
      for (let k = 0; k < n; k++) { const t = (k + 0.25) / n; g.box(ax + (bx - ax) * t, y, az + (bz - az) * t, 0.9, 0.14, 0.01, ang, white, PL); }
    };
    dash(x0, z0, x1, z0); dash(x0, z1, x1, z1); dash(x0, z0, x0, z1); dash(x1, z0, x1, z1);
    for (const r of lot.rows || []) { const q = r.slots || []; for (let i = 0; i + 1 < q.length; i++) g.box((q[i].x + q[i + 1].x) / 2, y, q[i].z, 0.1, 5, 0.01, 0, white, PL); }
  }
  return null;
}
