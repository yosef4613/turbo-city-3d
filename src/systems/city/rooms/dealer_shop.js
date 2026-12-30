// סוכנות הרכב — המכירה (r7-dealer): מחיר ונתונים של רכב, קנייה, הקטלוג המלא אצל המוכר, הרכב שמחכה בסככת המסירה, ונסיעת מבחן קצרה.
// הכסף והבעלות — economy.buyVehicle; כאן רק מה שהשחקן רואה. קטן, נטען עם העיר (dealer.place.js), בלי three.
import { DEALER as D, LOT_CARS, PICKUP, toWorld, headingOf } from '../../../shared/dealer.js';

export const CLASS = { city: 'עירוניות ומשפחתיות', work: 'טנדרים ורכבי עבודה', offroad: 'שטח', sport: 'ספורט', luxury: 'יוקרה', super: 'מכוניות־על' };
const ORDER = Object.keys(CLASS), TEST_SEC = 75, TEST_FAR = 900, FIRST = 1000; // FIRST — אופניים וקטנוע לא נחשבים רכב ראשון
const nis = (n) => '₪' + Math.round(n).toLocaleString('he-IL');

export function createShop(ctx) {
  const call = (id, fn, ...a) => { try { const s = ctx.api(id); return s && typeof s[fn] === 'function' ? s[fn](...a) : undefined; } catch { return undefined; } };
  const toast = (t, o = {}) => call('ui', 'toast', t, { icon: 'car', ms: 4200, ...o });
  const catalog = () => call('economy', 'vehicleCatalog') || [], car = (id) => catalog().find((c) => c.id === id) || null;
  const stats = (id) => call('economy', 'vehicleStats', id) || null;
  const line = (id) => { const s = stats(id); return s ? `עד ${s.kmh} קמ"ש · תאוצה ${s.accel} · אחיזה ${s.grip} · בלימה ${s.brake}` : ''; };
  let test = null, menu = null, want = null;

  /** מקום פנוי לרכב: הסככה, ואחריה הרחבה */
  function pickup() {
    for (const p of PICKUP) { const [x, z] = toWorld(p.x, p.d); if (!call('vehicles', 'nearest', x, z, 3.1)) return { x, z, heading: headingOf(p.yaw), bay: p.x < D.hall.x0 }; }
    const p = PICKUP[0], [x, z] = toWorld(p.x, p.d); return { x, z, heading: headingOf(p.yaw), bay: true };
  }
  /** קונה. מחזיר {ok, text, pose} */
  function buy(id, color) {
    const c = car(id); if (!c) return { ok: false, text: 'הדגם הזה לא בקטלוג' };
    if (c.owned) return { ok: false, text: `${c.name} כבר שלך` };
    if (!c.available) return { ok: false, text: why(c) };
    const pose = pickup(); if (!call('economy', 'buyVehicle', id, { pose, color })) return { ok: false, text: 'הקנייה לא הצליחה, נסה שוב' };
    call('audio', 'play', 'cash', { volume: 0.7 }); ctx.emit('dealer:bought', { id, price: c.price });
    return { ok: true, pose, text: `מזל טוב! ${c.name} שלך. המפתחות אצלך, והרכב מחכה ${pose.bay ? 'בסככת המסירה, מהדלת הצדדית' : 'לפני הכניסה'}` };
  }
  const why = (c) => { const m = call('economy', 'money') || 0; return /מספיק כסף/.test(c.reason || '') ? `חסרים לך ${nis(c.price - m)}` : c.reason || 'עוד לא למכירה'; };

  // ---------- התפריטים ----------
  function open(id, title, options, o) { menu = { id: 'dealer:' + id, options }; call('ui', 'choice', menu.id, title, options.map((q, i) => ({ id: i, label: q.label, item: q.item })).concat([{ id: -1, label: 'לסגור' }]), o); }
  ctx.on('ui:choice', (e) => { if (!menu || !e || e.id !== menu.id) return; const q = menu.options[e.choice]; menu = null; if (q && q.run) q.run(); });
  /** רכב אחד: מחיר, נתונים, קנייה ונסיעת מבחן. done(r) — אחרי קנייה */
  function card(id, { color, done, leave } = {}) {
    const c = car(id); if (!c) return; const s = stats(id) || {}, art = call('ui', 'carPic', { ...c, color }, 0) || { kind: 'car', c: color || '#2f7fc4' };
    const L = [{ label: `לקנות את ${c.name}`, item: { name: c.owned ? 'כבר שלך' : 'לקנות עכשיו', price: c.price, state: c.owned ? 'כבר שלך' : null, note: c.owned ? 'מחכה לך במוסך של טורבו' : c.available ? line(id) : why(c), art, verb: c.owned ? 'כבר שלך' : c.available ? 'לקנות' : why(c) }, run: () => { const r = buy(id, color); toast(r.text, { kind: r.ok ? 'ok' : 'warn', icon: r.ok ? 'key' : 'coin', ms: r.ok ? 7000 : 4200 }); if (done) done(r); } }];
    if (!c.owned) L.push({ label: 'נסיעת מבחן', item: { name: 'נסיעת מבחן', note: `${TEST_SEC} שניות סביב הסוכנות, חינם. בסוף חוזרים לכאן`, art: { kind: 'go' }, verb: 'לצאת לנסיעה' }, run: () => { const no = testWhy(); if (no) { toast(no, { kind: 'warn' }); return; } want = { id, color }; if (leave) leave(); else startTest(); } });
    open('car', `${c.name} · ${s.kmh ? `עד ${s.kmh} קמ"ש` : ''} · ${c.desc || ''}`.replace(/ · $/, ''), L, { shop: 'side' });
  }
  /** הקטלוג המלא. המסך הגדול של מכונה 110 (ui.carShop), כשהוא קיים; אחרת — מסך הקנייה הרגיל, לפי סוגים */
  function openCatalog({ done, leave } = {}) {
    const onBuy = (id, color) => { const r = buy(id, color); toast(r.text, { kind: r.ok ? 'ok' : 'warn', icon: r.ok ? 'key' : 'coin', ms: r.ok ? 7000 : 4200 }); if (done) done(r); return r.ok; };
    if (call('ui', 'carShop', { buy: onBuy, can: true, testDrive: (id, color) => { const no = testWhy(); if (no) { toast(no, { kind: 'warn' }); return false; } want = { id, color }; if (leave) leave(); else startTest(); return true; } })) return;
    const L = catalog().slice().sort((a, b) => ORDER.indexOf(a.class) - ORDER.indexOf(b.class) || a.price - b.price).filter((c) => CLASS[c.class]);
    open('all', 'סוכנות הרכב — כל הרכבים', L.map((c, i) => ({ label: `${c.name} · ₪${c.price}`, item: { name: c.name, price: c.price, group: CLASS[c.class], state: c.owned ? 'כבר שלך' : null, note: c.owned || c.available ? line(c.id) : why(c), say: c.desc, art: call('ui', 'carPic', c, i) || { kind: 'car', c: COLORS[i % COLORS.length] }, verb: c.owned || c.available ? null : why(c) }, run: () => { if (c.owned) { openCatalog({ done, leave }); return; } card(c.id, { color: undefined, done, leave }); } })), { shop: true });
  }
  const COLORS = ['#2f7fc4', '#d8402f', '#3f8f4a', '#e8a23a', '#7a5fb0', '#39424a', '#2ea6b8', '#b0422c'];

  // ---------- נסיעת מבחן ----------
  function testWhy() {
    if (test) return 'כבר יצאת לנסיעת מבחן';
    if ((call('police', 'wanted') || 0) > 0) return 'קודם מסדרים את העניין עם המשטרה';
    const m = call('missions', 'active'); if (m) return 'באמצע משימה לא יוצאים לנסיעת מבחן';
    return '';
  }
  function startTest() {
    const w = want; want = null; if (!w || test) return false; const c = car(w.id); if (!c) return false;
    const pose = pickup(), vid = call('vehicles', 'spawn', c.type, pose, { driver: 'none', color: w.color }); if (!vid) return false;
    test = { vid, id: w.id, name: c.name, color: w.color, t: TEST_SEC, said: 0, x: pose.x, z: pose.z, in: false, dt: 0 };
    call('player', 'enter', vid); toast(`נסיעת מבחן ב${c.name}: ${TEST_SEC} שניות. רדיו יש, דלק מלא, סע בזהירות`, { icon: 'wheel', ms: 5200 }); ctx.emit('dealer:test', { id: w.id, vid }); return true;
  }
  function endTest(text) {
    const t = test; if (!t) return; test = null; const mine = call('player', 'vehicle') === t.vid;
    if (mine) call('player', 'exit'); call('vehicles', 'despawn', t.vid);
    if (mine) { const [x, z] = toWorld(0, -4.2); call('player', 'teleport', x, z, headingOf(0)); }
    if (text) toast(text, { ms: 5200 }); ctx.emit('dealer:test-end', { id: t.id });
  }
  // פעם אחת, כשיש מספיק כסף לרכב ראשון ועוד לא נקנה אחד: זאב שולח הודעה, והסוכנות מסומנת על המפה
  let hintT = 5;
  function hint() {
    const mem = call('city', 'rooms'), m = mem && mem.mem && mem.mem('dealer'); if (!m || m.hint) return;
    if (!call('economy', 'unlocked', 'garage') || call('missions', 'active') || (call('police', 'wanted') || 0) > 0) return;
    if ((call('economy', 'ownedVehicles') || []).some((v) => !v.story && v.id !== 'oldpickup')) { m.hint = true; return; }
    const first = catalog().filter((c) => !c.owned && c.price >= FIRST).sort((a, b) => a.price - b.price)[0]; if (!first || (call('economy', 'money') || 0) < first.price) return;
    m.hint = true; const [x, z] = toWorld(0, -10.8);
    call('ui', 'phoneMessage', 'zeev', `יש לך כבר כסף לרכב ראשון משלך. אני מתקן, לא מוכר: סע לסוכנות הרכב בשדרות הנהר, ותגיד לזלמן שזאב שלח אותך. סימנתי לך במפה.`, { app: 'team' });
    if (!call('ui', 'gps')) call('ui', 'setGps', { x, z, kind: 'user', label: D.name }); ctx.emit('dealer:hint', { price: first.price });
  }
  /** בכל צעד, בחוץ */
  function step(dt) {
    if ((hintT -= dt) <= 0) { hintT = 5; hint(); }
    if (!test) return; const t = test; t.t -= dt; if ((t.dt += dt) < 0.25) return; t.dt = 0;
    const v = call('vehicles', 'get', t.vid); if (!v) { test = null; return; }
    if (call('player', 'vehicle') === t.vid) t.in = true; else if (t.in) return endTest(`${t.name} חזר לסוכנות. אהבת? הוא מחכה לך באולם`);
    if (Math.hypot(v.x - t.x, v.z - t.z) > TEST_FAR) return endTest('רחוק מדי לנסיעת מבחן — חזרנו לסוכנות');
    if (v.damage > 0.6) return endTest('אוי. הרכב הזה הולך לפחח, וחזרנו לסוכנות');
    if (t.t <= 0) return endTest(`נסיעת המבחן נגמרה. ${t.name} עולה ${nis((car(t.id) || {}).price || 0)}`);
    if (t.t < 15 && t.said < 1) { t.said = 1; toast('עוד 15 שניות לנסיעת המבחן', { ms: 2600 }); }
  }
  // הרכבים שבמגרש: F ליד כל אחד, ברגל — אותו כרטיס כמו באולם
  ctx.on('core:ready', () => LOT_CARS.forEach((q, i) => {
    const [x, z] = toWorld(q.x, q.d), c = car(q.type); if (!c) return;
    call('ui', 'addPlace', { id: 'dealer:lot' + i, name: `${c.name} · ${nis(c.price)}`, sub: 'מחיר, נתונים, קנייה ונסיעת מבחן', x, z, r: 2.9, when: () => !test && call('player', 'mode') === 'foot', open: () => { card(q.type, { color: q.color }); return true; } });
  }));
  // הרכב של נסיעת המבחן לא נשמר עם המשחק ולא נשאר אחרי טעינה
  ctx.on('core:loaded', () => { test = null; want = null; menu = null; });
  ctx.on('mission:started', () => endTest(''));
  return { card, openCatalog, buy, car, stats, line, why, pickup, catalog, startTest, endTest, wants: () => !!want, forget: () => { want = null; }, testing: () => (test ? { ...test } : null), step };
}
