// הדירות וקומות המשרדים שאפשר לקנות (r5-biz-inside; הכלכלה — מכונה 77). המזהים הישנים: 074v_econ.js ECON_PROPS ו-074v_places.js.
// הבניינים נבחרו לפי מה שבאמת רואים מהם. bid — הבניין ב-world.json, door — צלע הדלת, view — צלע הנוף, y — גובה העין מעל הקרקע.
export const BUILDINGS = [
  { id: 'apt_n0', kind: 'apt', bid: 1721, name: 'טיילת הדקלים 12', door: 0, view: 2, color: '#e9e4d8', accent: '#2f8e99', view2: 'המרינה והים' },
  { id: 'apt_n1', kind: 'apt', bid: 241, name: 'רחוב הגדה 4', door: 0, view: 2, color: '#8a6a4a', accent: '#c98a3a', view2: 'הנהר' },
  { id: 'apt_n2', kind: 'apt', bid: 278, name: 'שדרות העצמאות 6', door: 2, view: 0, color: '#4a5a48', accent: '#7aa36a', view2: 'השכונה והשדרה' },
  { id: 'apt_n3', kind: 'apt', bid: 198, name: 'שדרות הנביאים 10', door: 2, view: 0, color: '#4c4038', accent: '#b8653a', view2: 'הגבעות' },
  { id: 'off_hq', kind: 'office', bid: 1225, name: 'מגדל המטה', door: 3, view: 3, color: '#20303f', accent: '#ffe2a6', view2: 'העיר העתיקה והים' },
  { id: 'off_sq', kind: 'office', bid: 362, name: 'מגדל הכיכר', door: 2, view: 2, color: '#3a2a4a', accent: '#d9b56a', view2: 'כיכר העיר' },
];
// storey — הקומה בתוכנית (0 = הכניסה), floor — המספר במעלית
export const PROPS = [
  { id: 'apt_n0a', econ: 'apt_w12a', src: 'B4-N0-A', place: 'apt_n0', storey: 1, floor: 4, y: 14, name: 'דירה 8 — דירת המפרשים' },
  { id: 'apt_n0b', econ: 'apt_w12b', src: 'B4-N0-B', place: 'apt_n0', storey: 2, floor: 8, y: 27, name: 'דירה 16 — הפנטהאוז הלבן' },
  { id: 'apt_n1a', econ: 'apt_s4a', src: 'B4-N1-A', place: 'apt_n1', storey: 1, floor: 2, y: 7, name: 'דירה 3 — בית האבן' },
  { id: 'apt_n1b', econ: 'apt_s4b', src: 'B4-N1-B', place: 'apt_n1', storey: 2, floor: 3, y: 11, name: 'דירה 5 — דירת הסופר' },
  { id: 'apt_n2a', econ: 'apt_n6a', src: 'B4-N2-A', place: 'apt_n2', storey: 1, floor: 2, y: 8, name: 'דירה 4 — דירת המשפחה' },
  { id: 'apt_n2b', econ: 'apt_n6b', src: 'B4-N2-B', place: 'apt_n2', storey: 2, floor: 5, y: 17, name: 'דירה 10 — דירת הגינה' },
  { id: 'apt_n3a', econ: 'apt_n10a', src: 'B4-N3-A', place: 'apt_n3', storey: 1, floor: 3, y: 11, name: 'דירה 6 — דירת הנגר' },
  { id: 'apt_n3b', econ: 'apt_n10b', src: 'B4-N3-B', place: 'apt_n3', storey: 2, floor: 6, y: 20, name: 'דירה 12 — דירת הכוכבים' },
  { id: 'off_hq12', econ: 'off_hq5', src: 'D2-OFFICE-1-A', place: 'off_hq', storey: 1, floor: 12, y: 46, name: 'קומה 12 — משרד האדריכלים' },
  { id: 'off_hq18', econ: 'off_hq8', src: 'D2-OFFICE-1-B', place: 'off_hq', storey: 2, floor: 18, y: 68, name: 'קומה 18 — חברת הספנות' },
  { id: 'off_sq6', econ: 'off_sq6', src: 'A5-OFFICE-A', place: 'off_sq', storey: 1, floor: 6, y: 24, name: 'קומה 6 — מערכת העיתון' },
  { id: 'off_sq10', econ: 'off_sq10', src: 'A5-OFFICE-B', place: 'off_sq', storey: 2, floor: 10, y: 38, name: 'קומה 10 — משרד עורכי הדין' },
];
export const propsOf = (place) => PROPS.filter((p) => p.place === place);

// ---------- המצב בכלכלה (77 — docs/v2/r5-econ.md). econ — המזהה של הנכס ב-economy/assets.js; שם הרמה 1–3, וכאן 0–2 ----------
export const econId = (id) => (PROPS.find((p) => p.id === id) || {}).econ || id;
const eco = (ctx) => { try { return ctx.api('economy'); } catch { return null; } };
export function bizOf(ctx, id) {
  const E = eco(ctx), e = econId(id); if (!E || !E.asset || !E.asset(e)) return null;
  const owned = E.own(e), up = owned && E.nextUpgrade ? E.nextUpgrade(e) : null, a = (E.businesses() || []).find((b) => b.id === e) || {};
  return { id: e, name: a.name, owned, level: Math.max(0, (E.level ? E.level(e) : 1) - 1), price: E.price(e), income: a.income, till: E.till(e), up, lock: owned ? null : a.reason || null };
}
let force = null; // לבדיקות ולצילומים: forceLevel(1) — כל המקומות ברמה הזאת
export const forceLevel = (n) => { force = n; };
export const ownedOf = (ctx, id) => { const E = eco(ctx); return !!(E && E.own && E.own(econId(id))); };
export const levelOf = (ctx, id) => { if (force != null) return force; const E = eco(ctx); return ownedOf(ctx, id) && E.level ? Math.max(0, Math.min(2, (E.level(econId(id)) | 0) - 1)) : 0; };

// ---------- התפריט של נכס, לכל מקום (דירה, משרד, תחנת דלק, קניון) ----------
const nis = (n) => '₪' + Math.round(n || 0).toLocaleString('he-IL');
export const LV = ['כמו שקיבלת', 'אחרי שיפוץ', 'יוקרה'];
const seenText = { id: '', t: -1, v: '' }; // ההנחיה נקראת בכל צעד ליד הנקודה — מחשבים פעמיים בשנייה
export const dealText = (ctx, id) => { const now = performance.now(); if (seenText.id === id && now - seenText.t < 500) return seenText.v; seenText.id = id; seenText.t = now; const b = bizOf(ctx, id); return seenText.v = !b ? 'פרטים על הנכס' : b.owned ? 'לנהל את הנכס' : `${b.lock ? 'למכירה, עוד נעול' : /^off/.test(id) ? 'לקנות את הקומה' : 'לקנות את הדירה'} — ${nis(b.price)}`; };
/** מחזיר {title, opts: [{label, run}]} או טקסט (למה אי אפשר). o: {name, toast(t, icon), confirm(title, opts), changed(sub) — אחרי קנייה, שדרוג או מכירה} */
export function dealOptions(ctx, id, o) {
  const E = eco(ctx), b = bizOf(ctx, id), opts = [], no = (why) => { o.toast(why || 'לא הצליח', 'coin'); };
  if (!b) return 'הנכס הזה עוד לא עומד למכירה';
  if (!b.owned) {
    if (b.lock) return b.lock;
    opts.push({ label: `לקנות ב-${nis(b.price)} · מכניס ${nis(b.income)} לשעה`, run: () => { const r = E.buy(b.id); if (!r || !r.ok) return no(r && r.reason); o.toast(o.name + ' — שלך! מזל טוב', 'shop'); o.changed('חותמים על החוזה…'); } });
  } else {
    if (b.till >= 1) opts.push({ label: `לאסוף ${nis(b.till)}`, run: () => { const n = E.collect(b.id); o.toast(n ? `${nis(n)} נכנסו אליך` : 'הקופה ריקה', 'coin'); } });
    if (b.up) opts.push({ label: `לשדרג ל"${LV[b.level + 1]}" · ${nis(b.up.price)} · עוד ${nis(b.up.add)} לשעה`, run: () => { if (b.up.reason || !E.upgradeBusiness(b.id)) return no(b.up.reason || 'אין מספיק כסף'); o.changed('משפצים…'); } });
    opts.push({ label: `למכור ב-${nis(E.sellPrice(b.id))}`, run: () => o.confirm('למכור את ' + o.name + '?', [{ label: 'כן, למכור', run: () => { if (E.sellBusiness(b.id)) { o.toast('הנכס נמכר', 'coin'); o.changed('מוסרים מפתחות…'); } } }]) });
  }
  return { title: `${o.name}${b.owned ? ' · שלך · ' + LV[b.level] : ''}`, opts };
}
