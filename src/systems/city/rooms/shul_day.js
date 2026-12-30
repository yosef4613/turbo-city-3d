// בתי הכנסת בשכונות והישיבה — היום עצמו (r8-shuls): מי נמצא ומה הוא עושה לפי השעון והשבת של המשחק (shared/shuls.js · phase), התפילה, השקט, ומה שיוסף יכול לעשות:
// לסדר ספרים, לעזור לשמש, לשים בקופת הצדקה, לשבת, ללמוד, להצטרף לתפילה, לקרוא את לוח הזמנים. בשבת — רק לשבת, לעמוד עם המתפללים ולדבר.
// אין ריצה (calm), אין משחקונים, הרדיו שותק ורעשי העיר יורדים.
import { phase, prayers, hhmm, SEDARIM, MEALS } from '../../../shared/shuls.js';
import { isShabbat } from '../../../shared/shabbat.js';
import { tallit } from './shul_parts.js';

/** שורות הלוח שבכניסה */
export function boardRows(key, day) {
  const L = prayers(key, day).map((p) => ({ name: p.name, at: p.at, len: p.len, time: hhmm(p.at) }));
  if (key === 'yeshiva' && ((day - 1) % 7) < 5) L.push(...SEDARIM.map(([n, a, b]) => ({ name: n, at: a, len: b - a, time: hhmm(a) + '–' + hhmm(b) })), { ...MEALS[1], name: MEALS[1][0], at: MEALS[1][1], len: 1, time: hhmm(MEALS[1][1]) });
  return L.sort((a, b) => a.at - b.at);
}
export const nextPrayer = (key, day, tod) => prayers(key, day).find((p) => p.at + p.len > tod) || null;
const NUM = ['אחת', 'שתיים', 'שלוש', 'ארבע', 'חמש'];

/**
 * key — המפתח ב-shared/shuls.js · pl — המקום · C — מה שנבנה ב-furnish (מתמלא שם):
 *   seats: [מקומות ישיבה ליוסף] · piles: [{id, at: {x, z}}] ערמות ספרים, shelf: [{x, z}] לאן מחזירים, put: [{x, y, z, yaw}] · box: {x, z} · board: {x, z} · pray: {x, z, yaw} · wash: {x, z}
 * folk — [{id, name, look, role, lines, pray, learn, meal, extra, lead}] — מקומות (או פונקציה שמחזירה מקום): {x, z, yaw, sit?, do?}; null — לא כאן בשעה הזאת
 */
export function createDay(key, pl, C, folk) {
  const clock = () => pl.ctx.clock || { day: 1, tod: 12 }, now = () => { const c = clock(); return phase(key, c.day || 1, c.tod ?? 12); }, shabbat = () => { const c = clock(); return isShabbat(c.day || 1, c.tod ?? 12); };
  const V = (f) => { try { return typeof f === 'function' ? f() : f; } catch { return null; } };
  const spot = (d, id) => (id === 'pray' || id === 'gather' ? V(id === 'gather' && d.gather !== undefined ? d.gather : d.pray) : id === 'meal' && d.meal !== undefined ? V(d.meal) : id === 'quiet' ? null : V(d.learn)) || null;
  let last = '', st = null, radio = null, D = null;

  const apply = (R, P, ph, quick) => {
    const d = P.d, q = spot(d, ph.id); P.shulPh = ph.id; P.sway = false; const act = q ? q.do || (q.sit ? 'sit' : 'stand') : null, door = C.door || { x: 0, z: -1.2 };
    const settle = () => { P.sway = ph.id === 'pray' && !q.sit; if (q.sit || q.do) R.people.place(P, { ...q }, act); wrap(P, ph); };
    if (!q) { wrap(P, null); if (quick || P.hidden) { R.people.hide(P, true); return; } if (!R.people.go(P, [door.x, door.z, PI], () => R.people.hide(P, true))) R.people.hide(P, true); return; }
    if (quick) { R.people.hide(P, false); R.people.place(P, { ...q }, act); settle(); return; }
    if (P.hidden) { R.people.place(P, { x: door.x, z: door.z, yaw: 0 }, 'stand'); R.people.hide(P, false); }
    const a = q.via || q; if (Math.hypot(P.x - a.x, P.z - a.z) < 0.6 || !R.people.go(P, { x: a.x, z: a.z, yaw: q.yaw }, settle, 1.45)) { R.people.place(P, { ...q }, act); settle(); }
  };
  /** שחרית: טלית. עד 6 ב-low, 9 בשאר */
  const wrap = (P, ph) => { const on = !!ph && ph.id === 'pray' && ph.prayer.id === 'shacharit' && P.d.tallit; if (on && !P.tal) { const n = D.n; if (n.tal >= (D.low ? 6 : 9)) return; n.tal++; P.tal = tallit(); const k = (P.b.height || 1.75) / 1.75; P.tal.scale.set(k, k, k); P.tal.layers.mask = P.holder.layers.mask; P.tal.castShadow = P.tal.receiveShadow = false; P.holder.add(P.tal); } else if (!on && P.tal) { P.tal.removeFromParent(); P.tal = null; D.n.tal--; } };
  const PI = Math.PI;

  const thanks = ['יישר כוח! ככה נראה בית כנסת מסודר.', 'חזק וברוך! חסכת לי חצי שעה.', 'תבוא על הברכה. תמיד טוב לראות אותך כאן.'];
  /** עזרה שהסתיימה: תודה מהשמש, ונשמר ביומן של המקום */
  const helped = (R, what) => { const n = (R.mem.helped = (R.mem.helped || 0) + 1); R.mem.day = Math.floor(clock().day || 1); R.mem.did = { ...(R.mem.did || {}), [what]: R.mem.day }; const P = R.people.get('shamash'); if (P && !P.hidden) R.say(P, thanks[n % thanks.length]); else R.toast(thanks[n % thanks.length]); R.sfx('ding', { volume: 0.25 }); R.emit && R.emit('shul:helped', { place: pl.id, what, total: n }); };
  const doneToday = (R, what) => !!(R.mem.did && R.mem.did[what] === Math.floor(clock().day || 1)), free = (R) => !shabbat() && now().id !== 'pray' && !R.carrying();

  const actions = [
    // לסדר ספרים: לוקחים ערמה מהשולחן ומניחים במדף — רואים אותה בידיים ואחר כך במדף
    ...[0, 1, 2].map((i) => ({ id: 'pile' + i, get room() { return C.piles && C.piles[i] ? C.piles[i].room : undefined; }, get at() { return C.piles && C.piles[i] ? C.piles[i].at : [900 + i, 900]; }, r: 1.25, text: 'לקחת את הספרים למדף', sub: 'השאירו אותם על השולחן', when: (R) => !!(C.piles && C.piles[i]) && free(R) && !D.put[i], run: (R) => { D.hand = i; R.carry('pile' + i); R.sfx('place', { volume: 0.3 }); return 'עכשיו אל ארון הספרים'; } })),
    ...[0, 1, 2].map((i) => ({ id: 'shelf' + i, get room() { return C.shelf && C.shelf[i] ? C.shelf[i].room : undefined; }, get at() { return C.shelf && C.shelf[i] ? C.shelf[i].at : [900 + i, 905]; }, r: 1.7, first: true, text: 'להחזיר למדף', when: (R) => R.carrying() && D.hand >= 0, run: (R) => {
      const k = D.hand; D.hand = -1; D.put[k] = true; const o = R.carry(null); if (o) o.hidden = true; const s = R.props['shelved' + k]; if (s) s.hidden = false; R.sfx('place', { volume: 0.35 });
      const left = C.piles.filter((q, j) => !D.put[j]).length; if (!left) { helped(R, 'books'); return null; } return `יפה. נשארו עוד ${left === 1 ? 'ערמה אחת' : NUM[left - 1] + ' ערמות'}`; } })),
    { id: 'tzedaka', get room() { return C.box && C.box.room; }, get at() { return C.box ? C.box.at : [900, 910]; }, r: 1.3, text: 'לשים בקופת הצדקה', when: () => !!C.box && !shabbat(), run: (R) => R.menu('קופת צדקה', [1, 5, 10, 50].map((n) => ({ label: `${n} ₪`, run: () => { if (!R.pay(n, 'tzedaka')) return null; const c = R.props.coin; if (c) { c.hidden = false; c.position.y = 1.42; R.slide(c, { x: c.position.x, y: 1.17, z: c.position.z }, 0.55, () => { c.hidden = true; }); } R.sfx('coin', { volume: 0.5 }); R.mem.tzedaka = (R.mem.tzedaka || 0) + n; return 'תזכה למצוות!'; } }))) },
    { id: 'board', get room() { return C.board && C.board.room; }, get at() { return C.board ? C.board.at : [900, 915]; }, r: 1.4, text: 'לוח הזמנים', run: () => { const c = clock(), n = nextPrayer(key, c.day, c.tod); return n ? (c.tod >= n.at ? `עכשיו ${n.name}` : `${n.name} ב-${hhmm(n.at)}`) : `להיום סיימנו. מחר ${prayers(key, (c.day || 1) + 1)[0].name} ב-${hhmm(prayers(key, (c.day || 1) + 1)[0].at)}`; } },
    { id: 'wash', get room() { return C.wash && C.wash.room; }, get at() { return C.wash ? C.wash.at : [900, 920]; }, r: 1.3, text: 'לשטוף ידיים', when: (R) => !!C.wash && !R.carrying(), run: (R) => { R.work(2.2, 'שוטפים ידיים', () => { R.toast('נקי ורענן'); }, { sfx: 'splashSmall' }); } },
    { id: 'tea', get room() { return C.tea && C.tea.room; }, get at() { return C.tea ? C.tea.at : [900, 922]; }, r: 1.35, text: 'כוס תה', sub: 'חופשי, לכולם', when: (R) => !!C.tea && !shabbat() && !R.carrying(), run: (R) => { R.work(2, 'מוזגים תה', () => R.toast('חם וטוב. שוטפים את הכוס ומחזירים למקום'), { sfx: 'pop' }); } },
    // בזמן תפילה: עומדים עם כולם כמה רגעים
    { id: 'pray', get room() { return C.pray && C.pray.room; }, get at() { return C.pray ? [C.pray.x, C.pray.z] : [900, 925]; }, r: 1.8, first: true, text: 'להצטרף לתפילה', sub: () => { const p = now(); return p.prayer ? p.prayer.name : ''; }, when: (R) => !!C.pray && now().id === 'pray' && !R.carrying() && D.prayed !== prayKey(), run: (R) => { if (now().id !== 'pray') return null; const nm = now().prayer.name; R.move({ x: C.pray.x, z: C.pray.z, yaw: C.pray.yaw || 0 }); R.st.pitch = -0.02; R.work(7, nm + ' במניין', () => { D.prayed = prayKey(); R.mem.minyan = (R.mem.minyan || 0) + 1; R.toast('התפללת במניין. אפשר להישאר, או להמשיך בדרך.'); }); } },
  ];
  const prayKey = () => { const c = clock(), p = now(); return p.prayer ? Math.floor(c.day) + ':' + p.prayer.id + p.prayer.at : ''; };
  /** מקומות לשבת, וספר ללמוד בו (רבע שעה עוברת) */
  function seatActions() {
    return (C.seats || []).map((s, i) => ({ id: 'sit' + i, room: s.room, at: [s.x, s.z], r: s.r || 1.05, text: () => (shabbat() || now().id === 'pray' || !s.learn ? 'לשבת' : 'לשבת וללמוד'), when: (R) => !R.st.seated && !R.carrying() && !R.people.list.some((p) => !p.hidden && Math.hypot(p.x - s.x, p.z - s.z) < 0.45), run: (R) => {
      R.sit(s); if (!s.learn || shabbat() || now().id === 'pray') return null; R.work(4, 'לומדים בנחת', () => { const c = clock(); let h = c.tod + 0.25, d = c.day; if (h >= 24) { h -= 24; d++; } R.call('core', 'setTime', h, d); R.mem.learned = (R.mem.learned || 0) + 1; R.emit && R.emit('shul:learned', { place: pl.id }); R.toast('למדת רבע שעה. W — לקום'); }); return null; } }));
  }

  return {
    now, shabbat, free, helped, doneToday, state: () => D,
    /** כל הפעולות של הבית (נקראת אחרי שהריהוט נבנה); more — הפעולות המיוחדות שלו */
    acts: (more = []) => () => [...actions.map((a) => ({ ...a })), ...seatActions(), ...(typeof more === 'function' ? more() : more)].filter((a) => a.at && a.at[0] < 900),
    people: () => { const ph = now(); return folk.map((d) => { const q = spot(d, ph.id) || spot(d, 'learn') || spot(d, 'pray') || { x: 0, z: -2, yaw: 0 }; return { role: 'other', ...d, room: q.room || d.room, at: { x: q.x, z: q.z, yaw: q.yaw || 0, sit: !!q.sit }, do: q.do }; }); },
    start(R) {
      const ph = now(); last = ph.id; D = { put: [false, false, false], hand: -1, n: { tal: 0 }, low: R.quality === 'low', prayed: '' }; st = R; const did = doneToday(R, 'books') || shabbat();
      for (let i = 0; i < 3; i++) { const a = R.props['pile' + i], b = R.props['shelved' + i]; if (a) a.hidden = did; if (b) b.hidden = !did; if (did) D.put[i] = true; } if (R.props.coin) R.props.coin.hidden = true;
      R.call('audio', 'quiet', 0.12); const s = R.call('audio', 'station'); if (s && s !== 'off') { radio = s; R.call('audio', 'setStation', 'off'); }
    },
    step(R) {
      const ph = now(); for (const P of R.people.list) if (P.d && !P.shulPh) apply(R, P, ph, true);
      if (ph.id !== last) { last = ph.id; if (ph.id === 'gather') R.toast(`${ph.prayer.name} מתחילה ב-${hhmm(ph.prayer.at)}. המתפללים מתאספים`, 'info'); else if (ph.id === 'pray') R.toast(`${ph.prayer.name}`, 'info'); for (const P of R.people.list) apply(R, P, ph, false); }
    },
    /** נענועים קלים בתפילה ובלימוד (אחרי שהדמויות הוצבו) */
    frame(R) { const t = R.t(); for (const P of R.people.list) if (P.holder.visible && !P.path && P.sway) P.holder.rotation.x = 0.045 * Math.sin(t * (1.7 + (P.x * 0.31) % 0.6) + P.z * 2.1); },
    stop(R) { R.call('audio', 'quiet', 1); if (radio) { if (R.call('audio', 'station') === 'off') R.call('audio', 'setStation', radio); radio = null; } for (const P of R.people.list) if (P.tal) { P.tal.removeFromParent(); P.tal = null; } st = null; },
  };
}
