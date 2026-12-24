// השורות הגמורות של אטלס הצי (fleet.js) — מצוירות ב-Worker של הטעינה, עם הלוגואים (טעינת הנתונים, הפענוח, ההילות והציור:
// ‏~0.6–1 שנ' שהיו בחוט הראשי מאחורי מסך הטעינה). בחוט הראשי נשארת רק העתקת הפיקסלים לקנבס.
import { offload } from '../../../core/interior_offload.js';
import { finalRow } from './livery_q.js';
import { ROW } from './fleet_mesh.js';
import { TABLE, RH } from './fleet_job.js';

/** בתוך ה-Worker (core/interior_jobs.js · 'airport.row') */
export const buildRow = (r) => finalRow(TABLE[r].id, ROW.W, RH, ROW.FUS, ROW.TAIL, r * RH, TABLE.length * RH);

/** כל השורות → מערך של פיקסלים, או null אם אי אפשר / משהו חסר (ואז — טעינת הלוגואים והציור כמו קודם) */
export async function loadRows() {
  if (typeof Worker === 'undefined' || typeof OffscreenCanvas !== 'function') return null;
  const rows = await Promise.all(TABLE.map((e, r) => offload('airport.row', { r }).catch(() => null)));
  return rows.every((p) => p && p.length === ROW.W * RH * 4) ? rows : null;
}
