// לצופה הדגמים (tools/planeview) בלבד
import { buildArmy } from './build.js';
export function showArmy(o) { const a = buildArmy(o.id); a.far(!!o.far); a.pose(o.pose || {}); return a; }
