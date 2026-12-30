// יומן רב־החובל — המידע לטלפון ורמז בקנייה (בקשת הבעלים, 04.12: "אי אפשר לדעת איפה הם… אופציה לקנות רמז לאחד הבא").
// status() — כמה נמצאו מתוך 40, ולכל דף: המקום (near), הרמז המילולי, ואם נמצא — הטקסט שלו.
// buy() — "רמז לדף הבא": הדף הקרוב שלא נמצא מסומן במפה ובמיני־מפה (סמן 'journal:hint') ויעד GPS; הכסף דרך economy.spend.
// הסימון נשמר (S.jhint) ונעלם כשהדף נאסף. בלי עבודה בכל פריים — רק בקנייה, בטעינה ובאיסוף.
// buyMap() — "המפה של רב־החובל" (הבעלים, 30.12: "אפשרות קלה למצוא את כל ה־40 דפים"): קנייה אחת, כל הדפים שנשארו על המפה,
// וה-GPS מוביל מדף לדף: next() לדף הקרוב, ואחרי כל דף שנאסף — לבא אחריו (לא באמצע משימה, ולא כשהשחקן בחר יעד אחר).
export const HINT_PRICE = 150, MAP_PRICE = 1000;
const MARK = 'journal:hint', ALL = 'journal:p:';

// דפים עם after (side.json) — מגלים סוד של הסיפור (m25), ולכן הם לא קיימים עד שהמשימה הושלמה: לא במפה, לא ברמז, לא ברשימה
// ולא במונה. דף כזה שכבר נאסף בשמירה ישנה — נשאר של השחקן.
export const pageOpen = (E, S, pg) => !pg.after || E.isDone(pg.after) || S.pages.includes(pg.id);

export function createJournalHint(E, S, pages, src, isOn) {
  const open = (pg) => pageOpen(E, S, pg);
  const ui = () => E.api('ui');
  const poiName = (id) => { const p = E.api('world').poi(id); return p ? p.name : id; };
  const byId = (id) => pages.find((p) => p.id === id) || null;

  const marked = new Set();
  function syncAll() {
    for (const pg of pages) {
      const on = !!S.jmap && isOn() && open(pg) && !S.pages.includes(pg.id) && !(S.jhint && S.jhint.id === pg.id);
      if (on) { marked.add(pg.id); ui().setMarker(ALL + pg.id, { x: pg.x, z: pg.z, kind: 'item', icon: 'book', label: 'דף ' + pg.num + ' ביומן', color: '#e8b04a' }); } else if (marked.delete(pg.id)) ui().removeMarker(ALL + pg.id);
    }
  }
  const nearest = () => { const p = E.pos(); let b = null, bd = Infinity; for (const q of pages) { if (S.pages.includes(q.id) || !open(q)) continue; const d = (q.x - p.x) ** 2 + (q.z - p.z) ** 2; if (d < bd) { bd = d; b = q; } } return b; };
  // הדף הבא במסלול. לוקחים את הקרוב לשחקן עכשיו
  function next() {
    const pg = S.jmap && nearest(); if (!pg) { S.jgo = null; return { ok: false, reason: 'אין עוד דפים למצוא עכשיו' }; }
    S.jgo = pg.id; ui().setGps({ x: pg.x, z: pg.z, kind: 'user', label: 'דף ביומן · ' + poiName(pg.near) });
    return { ok: true, id: pg.id, num: pg.num, x: pg.x, z: pg.z, place: poiName(pg.near), paid: 0 };
  }
  function buyMap() {
    if (!isOn()) return { ok: false, reason: 'היומן ייפתח אחרי "הארכיון"' };
    if (S.jmap) return next();
    if (!nearest()) return { ok: false, reason: 'כל הדפים שאפשר למצוא עכשיו נמצאו' };
    if (!E.api('economy').spend(MAP_PRICE, 'hint:journal-map')) return { ok: false, reason: 'אין מספיק כסף — צריך ₪' + E.nf(MAP_PRICE) };
    S.jmap = true; S.jhint = null; sync();
    return { ...next(), paid: MAP_PRICE };
  }
  // דף נאסף: אם הוא היה היעד — ממשיכים לבא
  function collected(id) {
    if (S.jhint && S.jhint.id === id) S.jhint = null;
    sync();
    if (S.jmap && S.jgo === id) { const m = E.api('missions'); if (m && m.active && m.active()) S.jgo = null; else next(); }
  }

  function sync() {
    syncAll();
    const pg = S.jhint && byId(S.jhint.id);
    if (!pg || S.pages.includes(pg.id)) { S.jhint = null; ui().removeMarker(MARK); return; }
    if (!open(pg)) { ui().removeMarker(MARK); return; } // רמז משמירה ישנה לדף שעוד לא נפתח — נשמר, ויסומן כשייפתח
    ui().setMarker(MARK, { x: pg.x, z: pg.z, kind: 'item', icon: 'book', label: 'דף ביומן', color: '#e8b04a' });
  }

  function status() {
    const p = E.pos();
    const found = S.pages.length, list = pages.filter(open), locked = pages.length - list.length;
    return {
      on: !!isOn(), found, total: list.length, locked, author: src.author || 'רב־החובל שמעון',
      perPage: (src.reward && src.reward.perPage) || 100, all: locked ? 0 : (src.reward && src.reward.all) || 0, // הפרס הגדול — על כל הדפים, ולכן לא מבטיחים אותו כשחלק עוד סגורים
     
      price: HINT_PRICE, map: !!S.jmap, mapPrice: MAP_PRICE, money: E.api('economy').money() || 0,
      hint: S.jhint && byId(S.jhint.id) && open(byId(S.jhint.id)) ? { id: S.jhint.id, num: (byId(S.jhint.id) || {}).num } : null,
      pages: list.map((pg) => {
        const got = S.pages.includes(pg.id);
        return { id: pg.id, num: pg.num, found: got, near: pg.near, place: poiName(pg.near), hint: pg.hint || '', text: got ? pg.text || '' : null,
          dist: Math.round(Math.hypot(pg.x - p.x, pg.z - p.z)), hinted: !!(S.jhint && S.jhint.id === pg.id) };
      }),
    };
  }

  // הדף הקרוב שלא נמצא → סימון + GPS. כבר מסומן → רק GPS (בלי לשלם שוב)
  function buy() {
    if (!isOn()) return { ok: false, reason: 'היומן ייפתח אחרי "הארכיון"' };
    const p = E.pos();
    let pg = S.jhint && byId(S.jhint.id);
    if (pg && S.pages.includes(pg.id)) pg = null;
    let paid = 0;
    const credit = !!pg && !open(pg); // שילמו על דף שנסגר מאז — מקבלים דף אחר בלי לשלם שוב
    if (credit) pg = null;
    if (!pg) {
      let bd = Infinity;
      for (const q of pages) {
        if (S.pages.includes(q.id) || !open(q)) continue;
        const d = (q.x - p.x) ** 2 + (q.z - p.z) ** 2;
        if (d < bd) { bd = d; pg = q; }
      }
      if (!pg) return { ok: false, reason: pages.every((q) => S.pages.includes(q.id)) ? 'כל הדפים כבר נמצאו' : 'כל הדפים שאפשר למצוא עכשיו נמצאו — השאר ייפתחו בהמשך הסיפור' };
      if (!credit && !E.api('economy').spend(HINT_PRICE, 'hint:journal')) return { ok: false, reason: 'אין מספיק כסף — צריך ₪' + E.nf(HINT_PRICE) };
      paid = credit ? 0 : HINT_PRICE;
      S.jhint = { id: pg.id };
    }
    sync();
    ui().setGps({ x: pg.x, z: pg.z, kind: 'user', label: 'דף ביומן · ' + poiName(pg.near) });
    return { ok: true, id: pg.id, num: pg.num, x: pg.x, z: pg.z, place: poiName(pg.near), paid };
  }

  return { status, buy, sync, buyMap, collected };
}
