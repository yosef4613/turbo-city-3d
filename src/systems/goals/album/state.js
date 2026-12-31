// מה נשמר מהאלבום בתוך השמירה של המשחק: קטן מאוד. התמונות עצמן — pics.js, בנפרד.
// pg: עמוד → [ציון 1–3, מזהה התמונה, היום] · prz: פרסים שניתנו · gid: המשחק שהתמונות שלו · hung: מה תלוי בבית, לפי מסגרת
export const freshAlbum = () => ({ pg: {}, prz: [], gid: '', hung: [] });
export function restoreAlbum(a) {
  const d = freshAlbum(); if (!a || typeof a !== 'object') return d;
  if (typeof a.gid === 'string') d.gid = a.gid; if (Array.isArray(a.prz)) d.prz = a.prz.filter((x) => typeof x === 'string'); if (Array.isArray(a.hung)) d.hung = a.hung.map((x) => (typeof x === 'string' ? x : '')).slice(0, 24);
  if (a.pg && typeof a.pg === 'object') for (const [k, v] of Object.entries(a.pg)) if (Array.isArray(v) && v[0] >= 1 && v[0] <= 3) d.pg[k] = [v[0] | 0, typeof v[1] === 'string' ? v[1] : '', Number(v[2]) || 1];
  return d;
}
