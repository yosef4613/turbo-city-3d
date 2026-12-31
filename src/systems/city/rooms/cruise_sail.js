// "כוכב הים" — ההפלגה (r7-cruise): הכרטיס, מה שרב החובל אומר ברמקול, ההגה, המשקפות, והמזוודה שהלכה לאיבוד. הכול בכתוביות.
import * as SHIP from './cruise_sail_plan.js';

const P = Math.PI, CAP = 'רב החובל';
export const T = { st: '', said: null, helm: false, turn: 0, wheel: 0, sc: null, bagSi: -1, sign: '' };
const pa = (R, text, ms = 5200) => { if (R.hush) return; /* משימה מדברת עכשיו (m53) */ R.sfx('ding', { volume: 0.35 }); R.call('ui', 'subtitle', CAP + ' ברמקול', text, ms); };
const mins = (s) => (s < 50 ? 'פחות מדקה' : s < 95 ? 'כדקה' : `כ-${Math.round(s / 60)} דקות`);

// ---------- הכרטיס וההפלגה ----------
/** מוכר כרטיס (קבלה או רב החובל). כבר בים — הכרטיס תקף להפלגה הזאת */
export function book(R) {
  if (R.mem.ticket) return go(R);
  if (!R.pay(SHIP.FARE, 'cruise')) return undefined;
  R.mem.ticket = true; R.sfx('ding'); return go(R);
}
function go(R) {
  if (SHIP.state() === 'tour') return 'הכרטיס אצלך. ההגה, הארוחה והסיפון פתוחים בפניך';
  if (SHIP.state() !== 'quay') return 'הכרטיס אצלך, להפלגה הבאה';
  SHIP.depart(); T.said = { q75: 1, q35: 1 }; return `הכרטיס אצלך. מפליגים בעוד ${SHIP.CALL} שניות! הסיפון העליון הוא המקום הכי טוב לראות את היציאה`;
}
export function home(R) { R.travel({ x: R.st.x, z: R.st.z, yaw: R.st.yaw }, R.st.si, 'חוזרים לרציף…'); R.after(0.35, () => SHIP.skip()); }
export function menu(R, who = 'קבלה') {
  const st = SHIP.state(), o = [];
  if (st === 'tour') { if (!R.mem.ticket) o.push({ label: `כרטיס להפלגה הזאת · ₪${SHIP.FARE}`, run: () => book(R) }); o.push({ label: 'לחזור לרציף עכשיו', run: () => { home(R); } }); } else if (R.mem.ticket) o.push({ label: 'יש לי כרטיס: להפליג עכשיו', run: () => go(R) }); else o.push({ label: `כרטיס להפלגה קצרה מול העיר · ₪${SHIP.FARE}`, run: () => book(R) });
  o.push({ label: 'מה כולל הכרטיס?', run: () => 'סיבוב של כמה דקות מול העיר, תור בהגה בגשר הפיקוד, וארוחה בחדר האוכל' });
  o.push({ label: st === 'tour' ? 'מתי חוזרים?' : 'מתי מפליגים?', run: () => (SHIP.state() === 'tour' ? `חוזרים לרציף בעוד ${mins(SHIP.trip().sec)}` : `היציאה הבאה בעוד ${mins(SHIP.left())}. מי שנשאר על האונייה מצטרף לסיבוב קצר וחוזר לכאן`) });
  R.menu(who, o);
}
const LINES = [[0.1, 'נפרדים מהרציף. מי שרוצה לכוון את האונייה, שיעלה אליי לגשר הפיקוד'], [0.27, 'מימין האי, והבתים הלבנים שלו'], [0.42, 'לפנינו המגדלור. מסתובבים ימינה, לאט ובכבוד'], [0.6, 'והנה כל העיר, מהמגדל הגבוה ועד גשר המיתרים'], [0.86, 'מתקרבים לרציף. תודה שהפלגתם איתנו']];
/** בכל צעד: הכרזות לפי מצב האונייה */
function voyage(R) {
  const st = SHIP.state(); if (!T.said) T.said = {}; const S = T.said, once = (k, f) => { if (!S[k]) { S[k] = 1; f(); } };
  if (st !== T.st) {
    const was = T.st; T.st = st; T.said = {};
    if (st === 'tour' && was) { R.sfx('shipHorn', { volume: 0.55 }); pa(R, R.mem.ticket ? 'מפליגים! סיבוב קצר מול העיר, ובעוד כחמש דקות חוזרים לרציף' : 'מפליגים! נשארתם איתנו, אז בואו לסיבוב קצר על חשבון האונייה. חוזרים לרציף בעוד כחמש דקות', 6500); R.emit('cruise:depart', { ticket: !!R.mem.ticket }); }
    if (st === 'quay' && was === 'tour') { R.mem.ticket = false; R.mem.trips = (R.mem.trips || 0) + 1; pa(R, 'קשורים לרציף. הדלת בלובי נפתחת עוד רגע'); R.emit('cruise:back', { trips: R.mem.trips }); }
    return;
  }
  if (st === 'quay') { const l = SHIP.left(); if (l < 76 && l > 45) once('q75', () => pa(R, 'בעוד דקה מפליגים לסיבוב קצר מול העיר. מי שיורד, הדלת בלובי')); else if (l < 36 && l > 14) once('q35', () => pa(R, 'חצי דקה ליציאה. אפשר עוד לרדת, ואפשר להישאר וליהנות')); else if (l <= 0.05) once('wait', () => pa(R, 'רגע אחד, מחכים שהסירות יפנו לנו את הדרך')); } else if (st === 'tour') { const k = SHIP.trip().k; for (const [a, t] of LINES) if (k > a && k < a + 0.09) once('k' + a, () => pa(R, t)); }
}
// ---------- ההגה ----------
const prompt = (R, h) => { if (h) R.after(0.08, () => { if (T.helm || T.sc) R.call('ui', 'prompt', h); }); else R.call('ui', 'prompt', null); }; // אחרי שהערכה מחקה את ההנחיה של הפעולה
export function takeHelm(R) {
  const t = SHIP.trip(); if (!t) return SHIP.state() === 'quay' ? 'האונייה קשורה לרציף. מפליגים עם כרטיס מהקבלה, או מרב החובל' : 'עוד רגע';
  if (!R.mem.ticket) { R.menu('ההגה', [{ label: `כרטיס, כולל תור בהגה · ₪${SHIP.FARE}`, run: () => { const s = book(R); if (R.mem.ticket) takeHelm(R); return s; } }]); return undefined; }
  if (!t.wheel) return t.k < 0.5 ? 'רב החובל: רק נצא מהרציף, וההגה שלך' : 'רב החובל: את הכניסה לרציף אני עושה בעצמי';
  T.helm = true; T.turn = 0; R.locked = true; R.move({ x: 0, z: -29.6, yaw: 0 }); prompt(R, { keys: ['←', '→'], text: 'ההגה בידיים שלך', sub: 'F — להחזיר לרב החובל' }); R.call('ui', 'subtitle', CAP, 'ההגה שלך. בעדינות, היא כבדה ומגיבה לאט', 4200); return undefined;
}
export function leaveHelm(R, say) { if (!T.helm) return; T.helm = false; R.locked = false; SHIP.rudder(0); prompt(R, null); if (say) R.call('ui', 'subtitle', CAP, say, 3600); }
function helm(R, dt) {
  const I = R.ctx.input, t = SHIP.trip(), v = T.helm ? (I.down('right') ? 1 : 0) - (I.down('left') ? 1 : 0) : 0;
  if (T.helm) {
    if (I.pressed('action') || I.pressed('use')) { I.consume('action'); I.consume('use'); leaveHelm(R, 'יפה מאוד. יש לך יד של מלח'); } else if (!t || !t.wheel) leaveHelm(R, 'מכאן אני ממשיך. עבודה יפה!');
    else SHIP.rudder(v);
  }
  const s = SHIP.ship(), want = T.helm ? v * 2.4 : s && t ? -(s.psi || 0) * 4 : 0; T.wheel += (want - T.wheel) * Math.min(1, dt * 1.8); const w = R.props.cruise_wheel; if (w) w.rotation.z = -T.wheel;
}
// ---------- משקפת: מכוונים בחצים, F לסיום ----------
export function scope(R, x, y, z, yaw, o = {}) {
  T.sc = { x, y, z, yaw0: yaw, yaw, pitch: o.pitch ?? -0.03, lim: o.lim ?? 1.1, look: { x: 0, y: 0, z: 0 }, t: 0 }; aim(); R.shot({ x, y, z, fov: o.fov ?? 13 }, T.sc.look, 1e6); prompt(R, { keys: ['←', '→', '↑', '↓'], text: 'משקפת', sub: 'F — לסיים' });
}
const aim = () => { const s = T.sc, c = Math.cos(s.pitch) * 20; s.look.x = s.x + Math.sin(s.yaw) * c; s.look.y = s.y + Math.sin(s.pitch) * 20; s.look.z = s.z - Math.cos(s.yaw) * c; };
function scopeStep(R, dt) {
  const s = T.sc, I = R.ctx.input; if (!s) return; s.t += dt; const ax = (a, b) => (I.down(a) ? 1 : 0) - (I.down(b) ? 1 : 0);
  s.yaw = s.yaw0 + Math.max(-s.lim, Math.min(s.lim, s.yaw - s.yaw0 + ax('right', 'left') * 0.55 * dt)); s.pitch = Math.max(-0.5, Math.min(0.25, s.pitch + ax('up', 'down') * 0.35 * dt)); aim();
  if (s.t > 0.3 && (I.pressed('action') || I.pressed('use'))) { I.consume('action'); I.consume('use'); endScope(R); }
}
export function endScope(R) { if (!T.sc) return; T.sc = null; prompt(R, null); R.shot(null, null, 0); }

// ---------- המזוודה שהלכה לאיבוד ----------
export const DAD = { id: 'lb_dad', role: 'visitor', v: 3, room: 'lobby', at: [7.4, 27.2, -P / 2 - 0.4], name: 'הנוסע המודאג' };
export const quest = [
  { id: 'bag-ask', room: 'lobby', at: [6.6, 27.0], r: 1.8, first: true, text: 'לדבר עם הנוסע המודאג', when: (R) => !R.mem.bag, run: (R) => { R.mem.bag = 1; R.say('lb_dad', 'המזוודה החומה שלי לא הגיעה לתא! יש עליה סרט צהוב. אולי היא מסתובבת בין התאים?', 6.5); R.after(3.5, () => R.toast('עוזרים לנוסע: למצוא בקומת התאים מזוודה חומה עם סרט צהוב', 'star', 6000)); } },
  { id: 'bag-again', room: 'lobby', at: [6.6, 27.0], r: 1.8, text: 'הנוסע מחכה למזוודה', sub: 'חומה, עם סרט צהוב. קומת התאים', when: (R) => R.mem.bag === 1, run: (R) => { R.say('lb_dad', 'חומה, עם סרט צהוב. בקומת התאים, אני כמעט בטוח'); } },
  { id: 'bag-a', room: 'cabhall', at: [2.2, -4.2], r: 1.3, text: 'לבדוק את המזוודה', when: (R) => R.mem.bag === 1, run: () => 'סרט צהוב יש, אבל המזוודה כחולה. זו לא היא' },
  { id: 'bag-b', room: 'corridor', at: [4.3, 16.6], r: 1.3, text: 'לבדוק את המזוודה', when: (R) => R.mem.bag === 1, run: () => 'חומה, אבל בלי סרט. כתוב עליה "שייך לתא 226"' },
  { id: 'bag-c', room: 'cabin2', at: [9.3, 11.1], r: 1.5, first: true, text: 'לבדוק את המזוודה', when: (R) => R.mem.bag === 1, run: (R) => { R.mem.bag = 2; R.carry('cruise_bag'); T.bagSi = R.st.si; R.sfx('ding'); R.say('cb_boy', 'זו לא שלנו? אמרתי לאבא שהיא כבדה מדי!', 4.5); R.after(3, () => R.toast('זו היא! להחזיר אותה לנוסע בלובי', 'star', 5000)); } },
  { id: 'bag-give', room: 'lobby', at: [6.6, 27.0], r: 1.9, first: true, text: 'להחזיר את המזוודה', when: (R) => R.mem.bag === 2, run: (R) => { R.mem.bag = 3; const m = R.carry(null, { at: { x: 6.75, y: 0, z: 27.75, yaw: 0.3 } }); if (m) m.always = true; R.mem.ticket = true; R.earn(60, 'bag'); R.sfx('ding'); R.say('lb_dad', 'איזה לב טוב! קניתי כרטיס הפלגה מיותר, קח אותו. וגם משהו קטן לדרך', 6); R.after(3.2, () => R.toast('קיבלת כרטיס הפלגה ו-₪60', 'star', 5000)); R.emit('cruise:bag', {}); } },
];
function bag(R) { // המזוודה ביד עוברת איתנו קומות
  const m = R.props.cruise_bag; if (!m) return; if (R.carrying() === m && R.st.si !== T.bagSi) { T.bagSi = R.st.si; R.add(m, { x: R.st.x, y: 0.9, z: R.st.z, storey: R.st.si }); }
}
export function start(R) {
  Object.assign(T, { st: '', said: null, helm: false, sc: null, wheel: 0, bagSi: -1 }); R.locked = false;
  const m = R.props.cruise_bag; if (m && R.mem.bag === 2) { R.add(m, { x: R.st.x, y: 0.9, z: R.st.z, storey: R.st.si }); R.carry('cruise_bag'); T.bagSi = R.st.si; } else if (m && R.mem.bag === 3) { m.hidden = true; }
}
export function step(R, dt) { voyage(R); helm(R, dt); scopeStep(R, dt); bag(R); }
export function stop(R) { leaveHelm(R); endScope(R); }
/** הדלת בדופן, כשהאונייה לא ברציף */
export const doorAct = { id: 'door-sea', room: 'lobby', at: [10.5, 23.9], r: 1.5, text: 'לחזור לרציף עכשיו', sub: 'אנחנו באמצע ההפלגה', when: () => SHIP.state() === 'tour', run: (R) => { home(R); } };
