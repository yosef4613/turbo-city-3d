// r10-airport (188): צוותי האוויר — המדים של כל חברה וכמה אנשי צוות בכל סוג מטוס. נתונים בלבד, לטרמינל (crowd.js) ולרחבה (ground/).
// המקור: המשחק הישן, p671 (חליפת הטייס · ז'קט הדייל · הדגש: עניבה, סיכה, פס בכובע). גברים בלבד.
export const UNIFORM = {
  aurelia: ['#0a1b33', '#1f5aa6', '#caa250'], sunbeak: ['#17191e', '#f6c518', '#ee762e'], zebrano: ['#131b1d', '#eef2ee', '#9cdf24'], coral: ['#071e20', '#e2563f', '#76c9ca'],
  tidewind: ['#071d26', '#087c91', '#d9ac5d'], mirage: ['#19172a', '#56366d', '#ba7955'], confetti: ['#0c1c29', '#e6448b', '#f2b43b'], skyline: ['#0a1b2d', '#1d5a93', '#e7b943'],
  crateway: ['#141a1e', '#c66723', '#eabc77'], boxline: ['#081b2f', '#164f89', '#1db4d6'], swiftpak: ['#151a1e', '#ce293c', '#2b2f36'], pelicarga: ['#041e20', '#075a62', '#ec9677'],
  private: ['#14181d', '#2b3440', '#c9a24a'],
};
export const TURBO_UNIFORM = ['#14161a', '#f5b700', '#e8402a'];   // טורבו אוויר, אחרי שהשחקן קונה אותה
/** uniformOf('coral:0') או uniformOf('coral') → { pilot, cabin, accent } */
export const uniformOf = (airline, ours = false) => { const [pilot, cabin, accent] = ours ? TURBO_UNIFORM : UNIFORM[String(airline || '').split(':')[0]] || UNIFORM.skyline; return { pilot, cabin, accent }; };
const CABIN = { 'AC-TP-01': 2, 'AC-RJ-01': 3, 'AC-QJ-01': 3, 'AC-NB-01': 4, 'AC-MW-01': 6, 'AC-XW-01': 7, 'AC-XG-01': 8, 'AC-LG-01': 8, 'AC-BJ-01': 1, 'AC-PR-01': 0 };
/** הצוות לפי סדר ההליכה: קברניט, טייס משנה, ואז הדיילים (במטען — מפקח טעינה) */
export function crewOf(type) { const n = CABIN[type], a = ['captain']; if (type !== 'AC-PR-01') a.push('copilot'); if (n == null) a.push('loadmaster'); else for (let i = 0; i < n; i++) a.push('cabin'); return a; }
