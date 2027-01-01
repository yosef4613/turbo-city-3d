// "תפריט המקום" — F ליד מקום שיש לו תפריט (בקשת הבעלים 13.12: "צריך שיהיה כפתור שפותח תפריטים של מקומות שאני לידם,
// כמו שהיה ה-F במשחק הקודם, ששם E היה כניסה ויציאה מרכב").
// מהמשחק הקודם: 074s interactNearbyPoi (F ליד מקום), 029 openPoiPhone / placeApply (מסך המקום בטלפון), 074v_places plcHtml.
// כאן: בלי שום פתיחה אוטומטית. ליד מקום — הנחיה קטנה אחת ("F — המוסך של טורבו"), לא חוסמת ולא תופסת מקשים;
// F פותח את התפריט (אפליקציה בטלפון), ו-E / Esc סוגרים; F בתוכו — בוחר (ui/index.js · phoneKeys). P — תמיד הטלפון: גם כשתפריט של מקום פתוח הוא עובר למסך הבית (keyPhone). מתרחקים מהמקום — התפריט שנפתח ב-F נסגר לבד.
// מקומות מובנים: המוסך של טורבו (אפליקציית המוסך) והעסקים (מסך העסק). מערכת אחרת מוסיפה מקום: ui.addPlace(def) —
//   def = { id, name, x, z, r?, sub?, open(), close?(), when?() } · ui.removePlace(id).
// הבית והטרמינל מטפלים ב-F בעצמם (home/index.js, city/airport/terminal) — ההנחיה שלהם (ui.prompt) גוברת על זו.
// סדר הטיפול ב-F בצעד אחד: city (הטרמינל) → missions (פעולה במשימה / דילוג על משפט — אם עשתה משהו, consume) → ui (כאן) → home.

const SHOW_KMH = 30;    // מעל זה — בלי הנחיה (נוסעים דרך, לא עוצרים)
const BIZ_R = 14;       // מ' מהדלת של הנכס (כמו economy canBuyHere)
const LEAVE_PAD = 12;   // מ' מעבר לרדיוס — התפריט שנפתח ב-F נסגר
const GARAGE_POI = 'garage_turbo';
const HUSH_R = 25;      // מ' מהמטרה של המשימה — המשימה קורית כאן, ההנחיה של המקום שותקת
const EVERY = 6;        // חישוב המקום הקרוב — כל 6 צעדים (0.1 שנ')

export function createPlaces(U, env) {
  const safe = (id, fn, ...a) => { try { return U.api(id, fn, ...a); } catch { return undefined; } };
  const extra = new Map();
  const S = { garageNear: false, biz: null, bizT: 0, cur: null, open: null, tick: 0, prompt: null, hush: false };

  const on = env.on || ((t, fn) => U.ctx.on(t, fn));
  on('player:poi-enter', (e) => { if (e && e.poi === GARAGE_POI) S.garageNear = true; });
  on('player:poi-leave', (e) => { if (e && e.poi === GARAGE_POI) S.garageNear = false; });
  on('business:bought', () => { S.bizT = 0; });
  on('business:sold', () => { S.bizT = 0; });

  function garagePlace() {
    if (!S.garageNear) return null;
    if (!safe('economy', 'unlocked', 'garage')) return null;
    const poi = safe('world', 'poi', GARAGE_POI);
    return {
      id: 'garage', name: 'המוסך של טורבו', sub: 'תיקון, שדרוגים, צבע והרכבים שלי',
      x: poi ? poi.x : null, z: poi ? poi.z : null, r: (poi && poi.radius) || 40,
      open: () => env.phone.open('garage'),
      app: ['garage'],
    };
  }
  function bizList() {
    if (!S.biz || S.bizT <= 0) {
      S.biz = (safe('economy', 'businesses') || []).filter((b) => Number.isFinite(b.x) && Number.isFinite(b.z));
      S.bizT = 180; // רענון כל 3 שנ' (מיקום, בעלות)
    }
    S.bizT -= EVERY;
    return S.biz;
  }
  let doorBiz = null; // מזהי העסקים שיש להם דלת הליכה
  // ... וגם מבנה עם פנים אחרים (קניון, טרמינל, מחסן הנמל, תחנת דלק, בניין דירות): walkin ב-economy/assets.js, רק אם הפנים באמת קיימים
  let roomIds = null;
  function hasRoom(b) {
    const a = b.walkin;
    if (!a) return false;
    if (a === 'mall' || a === 'terminal') return !!safe('city', a);
    if (a === 'farm') return !!safe('farm', 'info'); // חנות התוצרת: נכנסים בהליכה, וקונים בדלפק (farm/shop.js)
    if (!roomIds) { const R = safe('city', 'rooms'), L = R && R.places ? R.places() : []; if (!L.length) return false; roomIds = new Set(L.map((q) => q.id)); }
    return roomIds.has(a);
  }
  function walkIn(id) {
    if (!doorBiz) { const I = safe('city', 'inside'), L = I && I.doors ? I.doors() : []; if (!L.length) return false; doorBiz = new Set(L.map((d) => d.biz).filter((x) => x != null)); }
    return doorBiz.has(id);
  }
  function bizPlace(p) {
    let best = null, bd = BIZ_R * BIZ_R;
    for (const b of bizList()) {
      const d = (b.x - p.x) ** 2 + (b.z - p.z) ** 2;
      // שני נכסים באותה דלת (דירות, קומות משרדים) — קודם זה שעוד לא שלך; השני מופיע באותו מסך
      if (d < bd || (best && d === bd && best.owned && !b.owned)) { bd = d; best = b; }
    }
    if (!best) return null;
    const b = best;
    // הכלל של הבעלים: למקום שיש לו פנים נכנסים בהליכה — בלי הנחיית F ברחוב (גם לא מהרכב), והקנייה בפנים
    if (hasRoom(b) || walkIn(b.id)) return null;
    return {
      id: 'biz:' + b.id, name: b.group === 'apt' || b.group === 'office' ? b.name.split(' — ')[1] || b.name : b.name, sub: b.owned ? (b.group === 'biz' ? 'העסק שלך' : 'בבעלותך') : b.available ? 'למכירה' : b.type, x: b.x, z: b.z, r: BIZ_R,
      open: () => { env.phone.open('business'); env.phone.openApp('bizinfo', { id: b.id, title: b.name }); return true; },
      app: ['business', 'bizinfo', 'bizbranches'],
    };
  }
  function extraPlace(p) {
    let best = null, bd = Infinity;
    for (const d of extra.values()) {
      if (!Number.isFinite(d.x) || !Number.isFinite(d.z)) continue;
      const r = d.r || 15;
      const q = (d.x - p.x) ** 2 + (d.z - p.z) ** 2;
      if (q > r * r || q >= bd) continue;
      if (d.shy && missionHere()) continue; // shy: לא נפתח כשהמשימה קורית ממש כאן (דיג ליד המזח של m12 ו-m20) — ההנחיה מוסתרת, ו-F היה פותח בהפתעה
      if (d.when) { let ok = false; try { ok = !!d.when(); } catch { ok = false; } if (!ok) continue; }
      bd = q; best = d;
    }
    return best;
  }

  // F עכשיו שייך למשימה? (המטרה אומרת "F — …": להרים, לצלם, לחבר; או שיחה של משימה) — אז בלי הנחיה של מקום
  function missionWantsF() {
    const a = safe('missions', 'active');
    if (!a) return false;
    // סצנה או שליטה נעולה: F מדלג על שורה. קודם F נוסף באמצע הסצנה על המזח (m12, m20) פתח דיג, והשחקן נשאר תקוע בו כשהמשימה נגמרה
    if (a.scene || a.locked || safe('player', 'controlEnabled') === false) return true;
    if (a.type === 'talk' || a.intro || a.quiet) return true; // quiet על השלב: רגע של סיפור — הצעות המקום מחכות (הבנייה ב-m27, השולחן ב-m25)
    // חפץ של המשימה בידיים ("סחוב אל…", התרופות של m23): F מיותר על המזח פתח דיג, והשחקן נעמד עם חכה באמצע ההצלה
    if (/^(load|place|carry)$/.test(a.phase || '') || /^סחוב /.test(a.objective || '')) return true;
    const o = typeof a.objective === 'string' ? a.objective : '';
    if (/^F — /.test(o)) return true;
    // גם "גש לכל עמוד ובדוק אותו (F)" כשהמקום כאן, ובאמצע מיני־משחק (mini_*): בלי זה F ליד עמוד על המזח ב-m12 פתח דיג. שלב דיג — ה-F של המקום
    const mini = /^mini_/.test(a.phase || '');
    if (a.type === 'fish_catch' || !(mini || /\(F\)/.test(o))) return false;
    const t = a.target, q = U.playerPose ? U.playerPose() : null, r = mini ? HUSH_R : 6;
    return !t || !q || !Number.isFinite(t.x) || (t.x - q.x) ** 2 + (t.z - q.z) ** 2 < r * r;
  }

  // המשימה קורית כאן ועכשיו (המטרה שלה לידנו, אין לה מטרה, או שהיא מבקשת E — רכב / ברגל): הנחיה אחת על המסך, של המשימה.
  // F עצמו ממשיך לפתוח את המקום; ברגע שהמשימה שולחת הלאה, או כשאין משימה — ההנחיה חוזרת. כלל אחד לכל המקומות
  function missionHere() {
    const a = safe('missions', 'active');
    if (!a) return false;
    if (a.type === 'fish_catch') return false; // r8-clear: השלב מבקש לדוג או לשכור סירה — "F — לדוג כאן" היא ההנחיה שהוא צריך (קודם היא הוסתרה דווקא בעמדה)
    if (a.need || env.state().sub) return true; // בזמן דיבור F עובר למשפט הבא — לא שני F על המסך
    const t = a.target, p = U.playerPose ? U.playerPose() : null;
    if (!t || !Number.isFinite(t.x) || !Number.isFinite(t.z) || !p) return true;
    return (t.x - p.x) ** 2 + (t.z - p.z) ** 2 < HUSH_R * HUSH_R;
  }

  function blocked() {
    const e = env.state();
    return e.mode !== 'play' || e.menu || e.map || e.choice || e.ext;
  }

  function compute() {
    if (blocked() || env.phone.isOpen) return null;
    const p = U.playerPose ? U.playerPose() : null;
    if (!p || !Number.isFinite(p.x)) return null;
    if (Math.abs(p.kmh || 0) > SHOW_KMH) return null;
    if (missionWantsF()) return null;
    if (safe('fishing', 'onTrawl')) return null; // r9-trawler: על ספינת הדיג ה-F שייך להפלגה
    if (safe('taxi', 'busy')) return null; // במונית: F הוא "להגיע עכשיו"
    if (safe('sky', 'busy')) return null; // r9-sky: באוויר — ה-F שייך למצנח, לסל או לסיפון
    { const a = safe('vehicles', 'airState'); if (a) return null; } // r5-fly: במסוק / במטוס — F לא פותח תפריט של מקום שמתחתיו
    // בפנים של המוסך (growth — הליכה ברגל): ה-F שייך לפעולות שבפנים
    { const gi = safe('growth', 'interior'); if (gi && typeof gi.state === 'function' && gi.state() !== 'out') return null; }
    // בפנים של הקניון, של חנות או של מבנה אחר בעיר: אותו דבר — ה-F של מה שבפנים
    for (const k of ['mall', 'inside', 'rooms', 'terminal']) { const m = safe('city', k); try { if (m && m.inside && m.inside()) return null; } catch { /* */ } }
    return extraPlace(p) || garagePlace() || bizPlace(p);
  }

  function setHint(pl) {
    const key = pl ? pl.id + '|' + pl.name + '|' + (pl.sub || '') : '';
    const old = S.cur ? S.cur.id + '|' + S.cur.name + '|' + (S.cur.sub || '') : '', hush = !!pl && missionHere();
    S.cur = pl;
    if (key === old && hush === S.hush) return;
    S.hush = hush;
    S.prompt = pl && !hush ? { keys: ['F'], text: pl.name, sub: pl.sub || '', small: true } : null;
    env.applyPrompt();
  }

  // התפריט שנפתח ב-F: מתרחקים מהמקום (או שהטלפון עבר לאפליקציה אחרת / נסגר) — שוכחים / סוגרים
  function watchOpen() {
    const o = S.open;
    if (!o) return;
    if (!env.phone.isOpen) { S.open = null; return; }
    const app = env.phone.app;
    if (o.app && app && !o.app.includes(app)) { S.open = null; return; }
    const p = U.playerPose ? U.playerPose() : null;
    if (p && Number.isFinite(o.x) && Number.isFinite(p.x)) {
      const r = (o.r || 20) + LEAVE_PAD;
      if ((o.x - p.x) ** 2 + (o.z - p.z) ** 2 > r * r) {
        S.open = null;
        if (o.close) { try { o.close(); } catch { /* */ } } else env.phone.close();
      }
    }
  }

  return {
    // כל צעד (ui.update). מחזיר true אם F נוצל כאן
    update(inp) {
      S.tick++;
      if (S.tick % EVERY === 0) { setHint(compute()); watchOpen(); }
      if (!inp.pressed('action')) return false;
      // F שוב — סוגר את התפריט שנפתח ב-F (גם Esc)
        if (env.phone.isOpen && S.open) { S.open = null; env.phone.close(); inp.consume('action'); setHint(compute()); return true; }
      if (!S.cur || env.phone.isOpen || blocked()) return false;
      const pl = S.cur;
      let ok = false;
      try { ok = pl.open() !== false; } catch (e) { U.ctx.warn('תפריט המקום: ' + (e && e.message)); }
      inp.consume('action');
      if (ok) {
        S.open = { id: pl.id, x: pl.x, z: pl.z, r: pl.r, app: pl.app || null, close: pl.close || null };
        U.emit('place:open', { id: pl.id, name: pl.name });
        setHint(null);
      }
      return true;
    },
    // לחיצת F אמיתית כשהטלפון פתוח (onKeyDown): סוגר את התפריט שנפתח ב-F
    keyClose() {
        if (!S.open || !env.phone.isOpen) return false;
      S.open = null;
      env.phone.close();
      setHint(compute()); // ההנחיה (ו-F הבא) חוזרים מיד — לא רק בחישוב הבא, עוד 0.1 שנ'
      return true;
    },
    // P כשתפריט של מקום פתוח (נפתח ב-F) — עוברים למסך הבית של הטלפון, במקום לסגור
    keyPhone() {
      if (!S.open || !env.phone.isOpen) return false;
      S.open = null;
      env.phone.open('home');
      return true;
    },
    near: () => (S.cur ? S.cur.name : null),
    nearId: () => (S.cur ? S.cur.id : null),
    hushed: () => !!S.cur && S.hush, // המקום כאן ו-F פותח אותו, אבל המסך של המשימה
    openId: () => (S.open ? S.open.id : null),
    prompt: () => S.prompt,
    add(def) { if (def && def.id && typeof def.open === 'function') { extra.set(def.id, { ...def }); return true; } return false; },
    remove(id) { return extra.delete(id); },
  };
}
