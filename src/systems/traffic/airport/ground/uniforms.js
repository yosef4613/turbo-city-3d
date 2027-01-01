// המדים של צוותי האוויר, לפי חברה (הטבלה מהמשחק הישן, p671): [חליפת הטייס, ז'קט הדייל, הדגש — עניבה, סיכה ופס בכובע].
// חברה שלא בטבלה (חדשה, או פרטית) — מהצבעים של העטיפה שלה. קוד טהור; הצבעים ליניאריים, כמו שהערכה מקבלת.
import { AIR } from '../livery_field.js';
import { UNIFORM, TURBO_UNIFORM } from '../../../../shared/aircrew.js';   // הטבלה — אחת, גם לטרמינל

export const UNIFORMS = { ...UNIFORM, turbo: TURBO_UNIFORM };
const ch = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const lin = (h, k = 1) => { const n = parseInt(String(h).slice(1), 16); return [16, 8, 0].map((s) => ch((n >> s & 255) / 255) * k); };
const memo = new Map();
/** uniform('aurelia' | 'aurelia:0' | 'turbo' | …) → { suit, coat, accent } (ליניארי) */
export function uniform(airline) {
  const id = String(airline || 'aurelia').split(':')[0]; let u = memo.get(id);
  if (!u) {
    let t = UNIFORMS[id], k = 1;
    if (!t) { const a = AIR[id], v = a && a.variants && a.variants[0]; t = v ? [v.t, v.s, v.m] : UNIFORMS.turbo; k = v ? 0.3 : 1; }
    memo.set(id, u = { suit: lin(t[0], k), coat: lin(t[1]), accent: lin(t[2]) });
  }
  return u;
}
