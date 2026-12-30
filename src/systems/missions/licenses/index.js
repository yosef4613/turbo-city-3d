// הרישיונות (מהמשחק הקודם: 028 LICS · 039 LICENSE_TRIALS · 074e_lic570 · 074zv_flight). הטבלה, המצב והכללים — בלי ציור.
// המסלול, הבוחן והמבחן עצמו — center.js (מרכז הרישוי). רישיונות של מכונות אחרות (סירה, דיג, טיסה) נמצאים כאן בטבלה,
// והן מעניקות אותם ב-missions.license.grant(id).
//   owned(id) · status(id) → 'owned'|'open'|'locked' · list() · grant(id, how) · canStart(jobId) → true | 'סיבה'
// הסיפור לא נחסם לעולם: מונית, משלוחים, גרר ואמבולנס פתוחים גם בלי רישיון, ומי שעבר את המבחן מקבל תוספת קבועה לשכר (PRO_BONUS).
// שמירה ישנה: מי שכבר עבד במקצוע מקבל את הרישיון שלו במתנה (fromHistory).
export const LICENSES = [
  { id: 'LIC-01', code: 'B', name: 'רכב פרטי', need: [], owned: true, desc: 'בכיס מהיום הראשון' },
  { id: 'LIC-02', code: 'TAXI', name: 'מונית', need: ['LIC-01'], fee: 100, exam: 'taxi', job: 'taxi', desc: 'נסיעה חלקה עם נוסע, חנייה ליד המדרכה' },
  { id: 'LIC-03', code: 'C1', name: 'משאית קלה', need: ['LIC-01'], fee: 150, exam: 'truck', job: 'delivery', opens: ['logistics'], desc: 'סלאלום, רוורס לרציף ועצירה מדויקת' },
  { id: 'LIC-05', code: 'BUS', name: 'אוטובוס', need: ['LIC-01'], fee: 180, exam: 'bus', opens: ['bus'], desc: 'סיבוב רחב, תחנה וחנייה ארוכה' },
  { id: 'LIC-06', code: 'TOW', name: 'גרר וחילוץ', need: ['LIC-03'], fee: 160, exam: 'tow', job: 'tow', desc: 'תמרון אחורה אל רכב תקוע' },
  { id: 'LIC-07', code: 'SOS', name: 'חירום', need: ['LIC-01'], fee: 170, exam: 'emergency', job: 'ambulance', desc: 'מהר, אבל בעדינות' },
  { id: 'LIC-09', code: 'BOAT-A', name: 'סירה קטנה', need: [], at: 'marina', desc: 'נבחנים במרינה' },
  { id: 'LIC-10', code: 'BOAT-B', name: 'סירה — ים פתוח', need: ['LIC-09'], fee: 120, at: 'marina', desc: 'מבחן שיט, במרינה' },
  { id: 'LIC-11', code: 'FISH-A', name: 'דיג בסיסי', need: [], fee: 120, at: 'marina', desc: 'נקנה בחנות הדיג' },
  { id: 'LIC-12', code: 'FISH-OFF', name: 'דיג בים פתוח', need: ['LIC-11'], fee: 250, at: 'marina', desc: '15 תפיסות באגם ו-10 בחוף' },
  { id: 'LIC-14', code: 'PPL', name: 'טייס קל', need: [], fee: 400, at: 'airport_terminal', desc: 'בית הספר לטיסה בשדה התעופה' },
  { id: 'LIC-16', code: 'HELI', name: 'מסוק', need: ['LIC-14'], fee: 500, at: 'airport_terminal', desc: 'בית הספר לטיסה בשדה התעופה' },
];
export const PRO_BONUS = 0.1; // תוספת לשכר במקצוע שיש לו רישיון (מונית, משלוחים, גרר, אמבולנס)
const BY = Object.fromEntries(LICENSES.map((l) => [l.id, l]));

export function createLicenses(ctx) {
  let S = { own: { 'LIC-01': 1 }, tries: {}, best: {} };
  // רישיונות הטיסה (LIC-14/16) נשמרים ב-air (מכונה 75, r5-air-shop): קוראים משם, ומקשיבים לאותו אירוע license:granted
  const air = () => { try { const A = ctx.status('air') ? ctx.api('air') : null; return (A && A.licenses && A.licenses()) || null; } catch { return null; } };
  const owned = (id) => !!S.own[id] || ((id === 'LIC-14' || id === 'LIC-16') && !!(air() || {})[id]);
  ctx.on('license:granted', (e) => { if (e && BY[e.id]) S.own[e.id] = 1; });
  const status = (id) => { const l = BY[id]; return !l ? 'locked' : owned(id) ? 'owned' : l.need.every(owned) ? 'open' : 'locked'; };
  const nameOf = (id) => (BY[id] ? BY[id].name : id);
  function grant(id, how = 'exam') {
    if (!BY[id] || owned(id)) return false;
    S.own[id] = 1;
    ctx.emit('license:granted', { id, name: nameOf(id), how });
    return true;
  }
  // שמירה מלפני הרישיונות: כל מקצוע שכבר נפתח (לפי הסיפור) או שכבר עבדו בו — הרישיון שלו במתנה. s — השמירה של missions
  const OPENED = { taxi: 'm05', delivery: 'm05', tow: 'm04', ambulance: 'm07' }; // כמו JOB_AFTER ב-side.js
  function fromHistory(s) {
    const done = new Set((s && s.done) || []), jobs = (s && s.side && s.side.jobsDone) || {};
    const eco = (ctx.api('economy').jobs && ctx.api('economy').jobs()) || []; // economy נטענת לפני missions (needs)
    const worked = (j) => jobs[j] > 0 || eco.some((x) => x.id === j && x.count > 0);
    for (const l of LICENSES) if (l.job && (worked(l.job) || done.has(OPENED[l.job]))) S.own[l.id] = 1;
    if (S.own['LIC-06']) S.own['LIC-03'] = 1; // גרר דורש משאית קלה
  }
  return {
    owned, status, grant, nameOf, info: (id) => BY[id] || null,
    list: () => LICENSES.map((l) => ({ ...l, state: status(l.id), tries: S.tries[l.id] || 0, best: S.best[l.id] || 0, missing: l.need.filter((n) => !owned(n)).map(nameOf) })),
    forJob: (job) => LICENSES.find((l) => l.job === job) || null,
    tried(id, score) { S.tries[id] = (S.tries[id] || 0) + 1; if (score > (S.best[id] || 0)) S.best[id] = score; },
    center: null, // center.js (מרכז הרישוי): start(id) · canStart(id) · fee(id) — נטען עם הקריירות
    save() { const o = JSON.parse(JSON.stringify(S)), x = this.center && this.center.save(); if (x) o.exam = x; return o; },
    load(s, all) {
      S = { own: { 'LIC-01': 1 }, tries: {}, best: {} };
      if (s && s.own) S = { own: { 'LIC-01': 1, ...s.own }, tries: { ...(s.tries || {}) }, best: { ...(s.best || {}) } };
      else fromHistory(all); // שמירה מלפני הרישיונות
      if (this.center) this.center.load(s && s.exam); // נשמר באמצע מבחן
    },
  };
}
