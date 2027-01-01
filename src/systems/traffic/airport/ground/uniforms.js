// המדים של צוותי האוויר, לפי חברה (הטבלה מהמשחק הישן, p671): [חליפת הטייס, ז'קט הדייל, הדגש — עניבה, סיכה ופס בכובע].
// חברה שלא בטבלה (חדשה, או פרטית) — מהצבעים של העטיפה שלה. קוד טהור; הצבעים ליניאריים, כמו שהערכה מקבלת.
import { AIR } from '../livery_field.js';

export const UNIFORMS = {
  aurelia: ['#0a1b33', '#1f5aa6', '#caa250'], sunbeak: ['#17191e', '#f6c518', '#ee762e'], zebrano: ['#131b1d', '#eef2ee', '#9cdf24'],
  coral: ['#071e20', '#e2563f', '#76c9ca'], tidewind: ['#071d26', '#087c91', '#d9ac5d'], mirage: ['#19172a', '#56366d', '#ba7955'],
  confetti: ['#0c1c29', '#e6448b', '#f2b43b'], skyline: ['#0a1b2d', '#1d5a93', '#e7b943'], crateway: ['#141a1e', '#c66723', '#eabc77'],
  boxline: ['#081b2f', '#164f89', '#1db4d6'], swiftpak: ['#151a1e', '#ce293c', '#2b2f36'], pelicarga: ['#041e20', '#075a62', '#ec9677'],
  turbo: ['#14161a', '#f5b700', '#e8402a'],
};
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
