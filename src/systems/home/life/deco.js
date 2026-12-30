// סידור הבית (r8-homelife): מה אפשר להחליף ולהזיז, ואיזה צבע. נתונים בלבד (בלי three): plan8.js קורא מכאן בבנייה (גם ב-Worker),
// והתפריט — index.js. null בכל שדה — כמו שהרמה של הבית עוצבה. המחולל עצמו שומר שרהיטים לא חוסמים דלתות ומעברים.
export const DECO = {
  wall: { name: 'צבע הקירות', art: 'paint', opts: [['שמנת חמה', '#efe0c0'], ['לבן נקי', '#f6f5f0'], ['ירוק זית', '#c3cba4'], ['תכלת', '#bfd6e0'], ['אפרסק', '#f0cdb0'], ['אפור חם', '#d3cdc3'], ['צהוב חיטה', '#eed79a']] },
  fab: { name: 'הספה והווילונות', art: 'fabric', opts: [['כחול ים', '#3f6d94'], ['ירוק יער', '#4a6b4a'], ['בורדו', '#7a2a35'], ['חול', '#b99c74'], ['אפור פחם', '#454d55'], ['טורקיז', '#2f8288'], ['סגול ענבים', '#5a4a7a']] },
  acc: { name: 'הכריות והכורסה', art: 'cushion', opts: [['כתום', '#d9703a'], ['צהוב', '#e0b03a'], ['ירוק תפוח', '#8fb04a'], ['תכלת', '#6fa8c8'], ['ורד עתיק', '#c07a72'], ['פליז', '#c2a05a']] },
  rug: { name: 'השטיח', art: 'rug', opts: [['אדום חם', '#9b3a30'], ['כחול לילה', '#34496b'], ['ירוק טחב', '#5d7350'], ['חום קרמל', '#a8784a'], ['אפור', '#7d868c'], ['טורקיז', '#3f8a8e']] },
  floor: { name: 'הרצפה', art: 'floor', opts: [['אלון בהיר', '#d0ab7c'], ['אגוז', '#7d5233'], ['אפור מעושן', '#a39b90'], ['דבש', '#c08a4e'], ['כמעט לבן', '#e2dccf']] },
  plan: { name: 'הסידור של הסלון', art: 'plan', opts: [['הספה מול החלון', 1], ['הספה באמצע', 2]] },
  unit: { name: 'הרהיט הארוך בסלון', art: 'unit', opts: [['ספרייה', 'books'], ['ויטרינה', 'vitrine'], ['מדפים פתוחים', 'shelf']] },
};
export const KEYS = Object.keys(DECO);
const HEX = /^#[0-9a-f]{6}$/;
/** רק ערכים שקיימים ברשימה. ריק → null */
export function clean(d) { const o = {}; if (d && typeof d === 'object') for (const k of KEYS) if (DECO[k].opts.some((q) => q[1] === d[k])) o[k] = d[k]; return Object.keys(o).length ? o : null; }
export const keyOf = (d) => (d ? KEYS.map((k) => d[k] ?? '').join('|') : '');
/** הפלטה של הרמה עם הצבעים של השחקן */
export function paint(P, d) { if (d) for (const k of ['wall', 'fab', 'acc', 'rug', 'floor']) if (HEX.test(d[k] || '')) P[k] = d[k]; return P; }
/** רשימת הרהיטים של הסלון (plan8 · tpl) → לפי הסידור והרהיט שנבחרו */
// avoid — איפה הספה עומדת בסידורים האחרים (plan8 · gen): כל אפשרות חייבת להזיז אותה באמת
export function arrange(type, list, d, avoid = null) {
  if (!d || type !== 'living') return list;
  if (d.unit) { const i = list.findIndex((q) => q.k === 'cabinet'); if (i >= 0) list[i] = { ...list[i], k: d.unit, again: 1 }; }
  const so = list.find((q) => /^sofa/.test(q.k)), arm = list.find((q) => q.k === 'arm');
  if (so && d.plan === 1) { list.splice(list.indexOf(so), 1); list.unshift({ ...so, w: 'E', a: 'c', centre: undefined, back: ['W', 'N', 'S', 'C'], avoid }); if (arm) { arm.w = 'S'; arm.again = 1; } }
  if (so && d.plan === 2) { list.splice(list.indexOf(so), 1); list.unshift({ ...so, w: 'C', ...(so.centre || {}), centre: undefined, back: ['N', 'W', 'E', 'S'], avoid }); if (arm) { arm.w = 'W'; arm.again = 1; } }
  return list;
}
