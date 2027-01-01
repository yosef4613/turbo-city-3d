// הנתונים הכבדים של הצי (fleet.js) — חישוב טהור, בלי קנבס ובלי DOM: רץ ב-Worker בזמן מסך הטעינה (core/prebuild.js).
// ‏rows — הפיקסלים של שדה הצבע לכל שורה באטלס (livery_field.js) · kinds — הרשתות לכל סוג מטוס: [מלא, פשוט] (fleet_mesh.js)
import { rowPixels } from './livery_field.js';
import { buildType, ROW } from './fleet_mesh.js';

/** טבלת העטיפות (שורה באטלס לכל אחת) */
export const TABLE = [
  { id: 'aurelia:0', cargo: false }, { id: 'sunbeak:0', cargo: false }, { id: 'zebrano:0', cargo: false }, { id: 'coral:0', cargo: false },
  { id: 'tidewind:1', cargo: false }, { id: 'skyline:0', cargo: false }, { id: 'crateway:0', cargo: true }, { id: 'boxline:0', cargo: true },
  { id: 'mirage:0', cargo: false }, { id: 'confetti:0', cargo: false }, { id: 'swiftpak:0', cargo: true }, { id: 'pelicarga:0', cargo: true },
];
// 12 שורות של 192 פיקסלים = 2048×2304 (כל 12 החברות; השורה נמוכה מעט מ-256 — מספיק לגוף בגודל אמיתי)
export const RH = 192;
export const TYPES = ['AC-NB-01', 'AC-MW-01', 'AC-RJ-01', 'AC-TP-01', 'AC-CG-01', 'AC-LG-01', 'AC-HC-01', 'AC-QJ-01', 'AC-TB-01', 'AC-XW-01', 'AC-XG-01', 'AC-BJ-01', 'AC-PR-01'];

const GA = new Set(['AC-BJ-01', 'AC-PR-01']);
const part = (type, lod) => { const b = buildType(type, lod); return { geo: b.geo, tris: b.tris, gear: b.gear, props: b.props, eng: b.eng, anchors: b.anchors, visor: b.info.visor, fold: b.info.fold }; };
export function kindData(type) { return GA.has(type) ? [part(type, false), part(type, true)] : [part(type, false), part(type, true), part(type, 'far')]; } // הפרטיים לא חונים בחניון
export function buildFleetData() {
  const kinds = {};
  for (const t of TYPES) kinds[t] = kindData(t);
  return { rows: TABLE.map((e) => rowPixels(e.id, ROW.FUS, RH)), kinds };
}
