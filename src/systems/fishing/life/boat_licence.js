// רישיון הסירה: מי שעבר את מבחן השיט (מערכת הדיג, BOAT-B) מקבל אותו גם בתיק הרישיונות (missions.license, LIC-09/10),
// ובלעדיו אי אפשר לעלות לבד לסירה שקנית בחנות הסירות (כמו במשחק הקודם, 074g_boatshop.js hBoard). הסירה לניסיון וההשכרה
// עם סקיפר לא נחסמות. כשחנות הסירות או תיק הרישיונות לא קיימים — הקובץ הזה לא עושה כלום.
export const BOAT_LOCK = 'כדי לשוט לבד צריך רישיון סירה. המבחן: בקצה המזח הרביעי במרינה (F), ₪120';

export function createBoatLicence({ api, call, toast }) {
  const book = () => { const m = api('missions'); return (m && m.license) || null; };
  const passed = () => call('fishing', 'licence', 'BOAT-B') === 'owned';
  const allowed = () => passed() || !!(book() && book().owned('LIC-10'));
  const hasExam = () => (call('fishing', 'licences') || []).some((L) => L.id === 'BOAT-B'); // בלי מבחן אין מה לחסום

  // how: 'exam' — עכשיו עברו את המבחן (כרטיס חגיגי) · 'history' — שמירה שכבר עברה אותו, בשקט
  function grant(how) {
    const L = book();
    if (!L || !passed() || L.owned('LIC-10')) return;
    L.grant('LIC-09', 'history'); // מי שעבר ים פתוח — גם סירה קטנה, בלי כרטיס נוסף
    L.grant('LIC-10', how);
  }
  // הנעילה היא של החבל (vehicles.moor): E ליד סירה נעולה מציג את הטקסט ולא עולים
  function locks() {
    const list = call('boats', 'owned');
    if (!list || !list.length || !hasExam()) return;
    const ok = allowed();
    for (const b of list) {
      const m = b.vid && call('vehicles', 'moored', b.vid);
      if (!m) continue;
      const lock = !ok && !m.lock ? BOAT_LOCK : ok && m.lock === BOAT_LOCK ? null : undefined;
      if (lock !== undefined) call('vehicles', 'moor', b.vid, { x: m.x, z: m.z, heading: m.heading, v: m.v, lock });
    }
  }
  // הקו במפה הקטנה מוביל אל קצה המזח של בית הספר (גם בפעם הבאה שלוחצים E ליד הסירה הנעולה)
  const mark = () => { const g = call('ui', 'gps'); if (!call('missions', 'active') && !g) call('ui', 'setGps', { x: 934, z: 1185, kind: 'user', label: 'בית הספר לשייט — המזח הרביעי' }); };
  return {
    sync(how = 'history') { grant(how); locks(); },
    bought() { if (hasExam() && !allowed()) { toast(BOAT_LOCK, { icon: 'anchor', ms: 6500 }); mark(); } },
    need: () => hasExam() && !allowed(), mark,
  };
}
