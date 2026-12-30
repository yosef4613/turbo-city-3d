// "המטרה הבאה" בדיג (חישוב טהור): לפי מה שהשחקן כבר עשה — משפט אחד ולאן ללכת. at: marina | sorting (למכור) | gear (לקנות) | mall | pond | boat
// בלי זה שחקן חדש לא יודע איפה מוכרים, מה קונים ואיך מגיעים לים.
export function nextGoal(q) {
  const { total, creel, sold, rod, money, water, deep, sea, albums, hasPond } = q;
  if (total === 0) return { id: 'first', at: 'marina', text: 'לדוג את הדג הראשון במזח הדיג הצפוני במרינה. חכה ולחם מקבלים שם במתנה' };
  if (creel >= 4 && sold === 0) return { id: 'sell', at: 'sorting', text: 'למכור את הדגים: בדוכנים של הדייגים (קצת פחות) או בחנות "קרס וחכה" בקניון (מחיר מלא). "לסמן במפה" מוביל לקרוב ביותר' };
  if (rod === 'rod-l1' && money >= 450 && total >= 8) return { id: 'rod', at: 'gear', text: 'לקנות חכת מצוף (₪450), בדוכן המזח, בביתן הבריכה או בחנות בקניון: מטילה רחוק יותר ומביאה מינים חדשים' };
  if (hasPond && total >= 8 && !water.pond) return { id: 'pond', at: 'pond', text: 'לנסות את בריכת הדיג בפארק: 9 מינים אחרים, ואלבום מלא נותן חכת אספן' };
  if (deep === 'none' && total >= 10) {
    const p = Math.max(0, 15 - water.pond), s = Math.max(0, 10 - water.shore);
    return { id: 'deep', at: p ? 'pond' : 'marina', text: 'לפתוח את הדיג בים: עוד ' + [p ? `${p} תפיסות בבריכה` : '', s ? `${s} מהחוף` : ''].filter(Boolean).join(' ו-') };
  }
  if (deep === 'can') return { id: 'lic', at: 'mall', text: 'לקנות רישיון דיג עמוק (₪250): ביומן, בלשונית "רישיונות", או בחנות הדיג' };
  if (deep === 'owned' && !sea) return { id: 'sea', at: 'boat', text: 'לשכור סירה עם סקיפר במרינה ולצאת אל השונית' };
  const open = (albums || []).filter((a) => !a.on && a.id !== 'all' && (a.id !== 'sea' || deep === 'owned') && (a.id !== 'pond' || hasPond)).sort((a, b) => b.have / b.need - a.have / a.need);
  const a = open[0] || (albums || []).find((x) => !x.on);
  if (a) return { id: 'album-' + a.id, at: a.id === 'pond' ? 'pond' : a.id === 'sea' ? 'boat' : 'marina', text: `להשלים את ${a.name} (${a.have}/${a.need}). מחליפים פיתיון וחכה כדי לפגוש עוד מינים. הפרס: ${a.prize}` };
  return { id: 'free', at: 'marina', text: 'להגיע ראשון בתחרות השבועית, ולתפוס את דג היום' };
}
