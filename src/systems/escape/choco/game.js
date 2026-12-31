// "המתכון האבוד" — המשחק: עשר חידות שכל אחת היא פעולה אחת בחדר עצמו, רמזים, קוביות מחייכות, נחי שהולך אחרי יוסף, והסיום.
// המצב S נשמר בזיכרון המבנה (R.mem.run), ולכן כל שמירה של המשחק שומרת גם אותו. sync() מציב את כל החפצים לפי S, ולכן טעינה באמצע חוזרת בדיוק לשם.
import { ESC } from '../../../shared/escape_state.js';
import { clamp, ease, lerp } from '../../city/rooms/make_parts.js';
import { PI, CUBE, SHAPES, SHAPE_NAME, TABLE, MOLDS, PEEK, KID, NET, WRAPS, ROW, CLAW, TAPS, HOP, BOIL, FOOD, NEED, FEATHER, CUBES, PUZZLES, PIECES, ENTRY, LOCKS, ROOM_OF, lineId } from './data.js';
import { dressChild } from './kippah.js';
import { createHud } from './hud.js';
import { createSound } from './sound.js';

export const fresh = () => ({ v: 1, t: 0, room: 'shop', solved: {}, found: [], hints: 0, cube: 0, placed: [], dir: NET.init.slice(), wrap: 0, fed: [], tick: 0, inside: true });

const GOAL = { cube: 'לסובב את הקובייה אל הדלת', steps: 'לעקוב אחרי עקבות השוקולד', molds: 'להניח כל תבנית בשקע שלה', belts: 'להעביר את הקופסה אל השער הירוק', wrap: 'להשלים את הצבעים בשורת החבילות', claw: 'לתפוס את הגליל עם הכוכב', taps: 'לפתוח את הברז של המשפך', hop: 'לקפוץ על העוגיות לפי השלט', feed: 'לתת לדוד את מה שבמתכון', tickle: 'לדגדג לדוד באף' };
const HINT = {
  cube: ['לקובייה יש פנים. לאן היא מסתכלת עכשיו?', 'היא רוצה לראות את הדלת. דוחפים אותה עם F.', 'שתי דחיפות, והיא מסתכלת ישר על הדלת.'],
  steps: ['מישהו דרך בשוקולד. תראה את הרצפה.', 'העקבות עוברות ליד הפס, עד סוף האולם.', 'הן נגמרות ליד הארגזים האדומים והכחולים, בפינה. תציץ מאחוריהם.'],
  molds: ['ארבע תבניות עומדות באולם, על דוכנים עם אור.', 'מביאים אותן אל השולחן שמתחת למסגרת האדומה. בכל שקע מצוירת צורה.', 'משמאל לימין: מכונית, פול, מפתח שוודי, קוביות.'],
  belts: ['הקופסה נוסעת לאן שהחץ מצביע. תסתכל איפה היא טועה.', 'השער הירוק נמצא רחוק, בצד ימין. מתחילים מהחץ האדום.', 'אדום: פנימה. צהוב: ימינה. כחול: פנימה. ירוק: ימינה.'],
  wrap: ['הצבעים בשורה חוזרים על עצמם. מתחילים מימין.', 'אדום, צהוב, כחול, ושוב אדום, צהוב, כחול.', 'חסרים: צהוב, אחריו צהוב, ואחריו כחול.'],
  claw: ['הגליל עם הכוכב נמצא בצד ימין של התא.', 'החצים מעבירים את הזרוע מדבר לדבר. מעל הגליל לוחצים F.', 'הוא הרביעי משמאל, בין הקופסה הסגולה לסוכרייה הוורודה.'],
  taps: ['רק צינור אחד מגיע למשפך הגדול, ליד הבריכה.', 'תתחיל מהמשפך, ותלך עם העיניים אחורה עד הברז.', 'הברז השני משמאל.'],
  hop: ['על הקיר תלוי שלט עם חמש עוגיות ומספרים.', 'מתחילים ב-1. מסתכלים על הצבע, וקופצים אליו.', ''],
  feed: ['המתכון השלם תלוי על הקיר, מימין לדלת.', 'בציור יש שלושה דברים. הם עומדים על הדוכנים.', 'קקאו, חלב ודבש. בלי הנעל.'],
  tickle: ['השורה האחרונה במתכון: לדגדג באף.', 'הנוצה הוורודה עומדת מימין לדוד.', 'לקחת את הנוצה, לעמוד מולו, ו-F שלוש פעמים.'],
};
HINT.hop[2] = 'הסדר: ' + HOP.seq.map((c) => WRAPS[c][0]).join(', ') + '.';
const LEFT = ['', 'שקע אחד', 'שני שקעים', 'שלושה שקעים'];
const SHE = ['אדומה', 'צהובה', 'כחולה'];
const FOUND = { cube: 'הקובייה קורצת, הדלת עולה, וחתיכה ראשונה של המתכון נופלת לך ליד.', molds: 'קנאק! ארבעה שוקולדים, וחתיכת מתכון שנדבקה לתבנית.', belts: 'הקופסה הגיעה! בפנים: חתיכת מתכון, ולא קופסה בתוך קופסה.', wrap: 'השורה שלמה. בתוך החבילה האחרונה מחכה חתיכה.', claw: 'יש! הגליל נפתח, והחתיכה השישית אצלך.', taps: 'השוקולד זורם! חתיכה שביעית צפה החוצה מהצינור.', hop: 'חמש עוגיות ברצף, ואף גרב רטובה. החתיכה האחרונה אצלך!', feed: 'שלוש נורות ירוקות. הוא אכל הכול, ועוד ישן.' };
const TAPSAY = { shower: 'המקלחת נפתחה על הברווז. הוא מרוצה. זה לא הברז.', horn: 'טוווווט! גם הדוד קפץ מתוך שינה. זה לא הברז.', bubbles: 'בועות סבון. יפה, אבל אי אפשר לאכול אותן. זה לא הברז.' };
const FOODSAY = { pickle: 'פויה! מלפפון חמוץ עם שוקולד? אפילו מתוך שינה הוא לא מסכים.', shoe: 'הוא לעס, חשב, והחזיר. נעל לא נכנסת למתכון.', broc: 'ברוקולי. הוא ירק את זה עד הקיר השני.' };
const KIDAT = { steps: [-11.6, -9.4], molds: [4.5, -12.2], belts: [20.2, -9.2], wrap: [17.9, -20.6], claw: [17.6, -20.4], taps: [-8.4, -33.6], hop: [-8.6, -28.2], feed: [6.6, -31.5], tickle: [6.8, -34.8] };

export function createGame(R, S, place) {
  void place; const { call, props } = R, st = R.st, snd = createSound(call), tw = [], T = { ready: false, mode: '', busy: 0, idle: 0, hint: -1, said: 0, carry: null, t: 0, par: null, spin: [0, 0, 0, 0], sn: 0, tilt: 0, awake: !!S.done, kid: 0, look: 0 }, offs = [], boxes = {};
  const P = (id) => props[id], show = (id, on) => { const o = P(id); if (o) o.hidden = !on; }, ok = (k) => !!S.solved[k], pieces = () => PUZZLES.slice(0, PIECES).filter(ok).length, next = () => PUZZLES.find((k) => !ok(k)) || null;
  const sub = (text, who = null, ms) => { const id = who && who !== 'רמז' && lineId(who, text); return id && call('audio', 'recorded', id) ? call('audio', 'say', who, text, { lineId: id }) : call('ui', 'subtitle', who, text, ms || Math.max(3200, text.length * 74)); };
  /** תנועה: f(0..1) במשך sec שניות, ואז done */
  const anim = (sec, f, done) => { tw.push({ t: 0, sec, f, done }); f(0); };
  const later = (sec, f) => tw.push({ t: 0, sec, f: () => {}, done: f });
  const hud = createHud(call, { hint: () => hint(true), action: (k) => press(k) });
  const free = () => T.ready && !T.mode && !T.busy && !R.locked;
  const lock = (sec) => { T.busy = Math.max(T.busy, sec); };

  // ---------- מה רואים לפי המצב ----------
  function sync() {
    P('cube').rotation.y = PI - (S.cube * PI) / 2; P('gate').position.y = ok('cube') ? 2.75 : 0; show('gate', !ok('cube')); show('prints', ok('cube') && !ok('steps'));
    SHAPES.forEach((k, i) => { const m = P('mold_' + k), on = S.placed.includes(k); show('mold_' + k, !ok('molds')); if (on) m.position.set(TABLE.x + TABLE.xs[i], 0.94, TABLE.z); show('choc_' + k, ok('molds')); });
    NET.nodes.forEach((_, i) => { T.spin[i] = S.dir[i] * PI / 2; P('turn' + i).rotation.y = P('knob' + i).rotation.y = T.spin[i]; }); show('puff', false); show('pick', false);
    ROW.open.forEach((x, i) => { show('bare' + x, S.wrap <= i); show('pk' + x, S.wrap > i); });
    show('it_star', !ok('claw')); show('jet', ok('taps')); show('water', false); show('flood', ok('taps')); for (let i = 0; i < 6; i++) show('bub' + i, false); HOP.rows.forEach((q, r) => q.forEach((_, l) => show(`ck${r}${l}`, ok('taps')))); show('bridge', ok('hop'));
    FOOD.forEach(([k]) => show('fd_' + k, !S.fed.includes(k))); for (let i = 0; i < 3; i++) show('lamp' + i, S.fed.length > i); show('gcube', !!S.done); show('bits', false); awake(!!S.done);
    CUBES.forEach((_, i) => show('sm' + i, !S.found.includes(i))); locks(); draw();
  }
  function awake(on) { T.awake = on; for (const s of ['L', 'R']) { show('lid' + s, !on); show('pup' + s, on); } show('snot', !on); }
  function box(id, b, on) { let q = boxes[id]; if (!q) { q = boxes[id] = { c: 1, s: 0, top: 2.3, ...b, off: !on }; R.walker.addBox(0, q); } else if (q.off === on) { q.off = !on; R.walker.addBox(0, { ...q, off: true }); } }
  function locks() {
    box('gate', { x: 2.9, z: -7, hw: 1.4, hd: 0.14 }, !ok('cube'));
    for (const [id, key, x, z] of LOCKS) { const D = R.plan.storeys[0].doors.find((d) => d.id === id), on = !ok(key), h = id === 'toPipes'; if (D) D.lock = on; box(id, { x, z, hw: h ? 1.0 : 0.12, hd: h ? 0.12 : 1.05 }, on); }
    const x = -4.15, hw = 2.75; box('pool', { x, z: -30, hw, hd: 5.95, top: 0.3 }, !ok('hop')); box('poolN', { x, z: -33.3, hw, hd: 2.6, top: 0.3 }, ok('hop')); box('poolS', { x, z: -26.7, hw, hd: 2.6, top: 0.3 }, ok('hop'));
  }
  const draw = () => hud.set({ n: pieces(), goal: S.done ? 'הדוד ער! אפשר לטייל, או לצאת בדלת החנות' : GOAL[next()] || '', found: S.found.length, all: CUBES.length, keys: T.mode });

  // ---------- פתרון ----------
  function solve(k) {
    if (ok(k)) return; S.solved[k] = 1; T.idle = 0; T.hint = -1; T.said = 0; show2(null); snd.sfx('solve'); const n = pieces(); if (PUZZLES.indexOf(k) < PIECES) { later(0.35, () => { snd.sfx('paper'); hud.flash(n); }); if (n === PIECES) R.redraw('board'); }
    if (FOUND[k]) sub(FOUND[k]); locks(); draw(); R.redraw('board'); R.emit('escape:solved', { room: 'choco', key: k, n: Object.keys(S.solved).length }); kidTo(next(), 1.6);
    const L = { molds: 'הדלת לאריזה נפתחה.', claw: 'הדלת לצינורות נפתחה. היא מעבר למפל.', hop: 'גשר וופל עלה מהבריכה, והדלת לחדר הדוד פתוחה.' }[k]; if (L) later(4.6, () => sub(L));
  }

  // ---------- רמזים: H תמיד, ולבד אחרי 40 שניות בלי התקדמות ----------
  const target = () => { const k = next(), c = T.carry; return { cube: [CUBE.x, CUBE.z, 1.95], steps: [PEEK[0], PEEK[1], 1.4], molds: () => { if (c) return [TABLE.x, TABLE.z + 1.3, 1.5]; const q = SHAPES.find((s) => !S.placed.includes(s)); return q ? [...MOLDS[q], 1.4] : null; }, belts: () => { const i = Math.max(0, S.dir.findIndex((d, j) => d !== NET.want[j])); return [...NET.desk[i], 1.5]; }, wrap: () => S.wrap > 2 ? null : [...ROW.rolls[ROW.seq[ROW.open[Math.min(2, S.wrap)]]], 1.5], claw: [CLAW.stand[0], CLAW.stand[1], 1.3], taps: [TAPS.x[TAPS.map.indexOf('funnel')], -35.2, 1.8], hop: [HOP.start[0], HOP.start[1], 1.6], feed: () => { if (c) return [BOIL.mouth[0], BOIL.mouth[1], 2.1]; const f = FOOD.find(([q]) => NEED.includes(q) && !S.fed.includes(q)); return f ? [f[1], f[2], 1.8] : null; }, tickle: () => (c ? [BOIL.mouth[0], BOIL.mouth[1], 2.2] : [FEATHER[0], FEATHER[1], 3.0]) }[k]; };
  let arrowOn = null; function show2(v) { arrowOn = v; }
  // החץ: בין החדרים — מעל הדלת הנכונה. בחדר עצמו — עד שמתקרבים, ושוב אחרי הרמז השני
  const DOOR = { shop: [2.9, -6.6, 1.3], hall: [2.9, -7.4, 1.3], pack: [9.6, -9.6, 1.25], pipes: [-14.4, -23.5, 1.25], boiler: [-0.4, -30, 1.25] }, BACK = { pack: [10.4, -9.6, 1.25], pipes: [-14.4, -24.5, 1.25], boiler: [0.4, -30, 1.25] };
  function guide(id) {
    const k = next(), to = ROOM_OF[k], hint2 = arrowOn === k; if (!id || !DOOR[id]) return null; if (id !== to) { const L = ['shop', 'hall', 'pipes', 'boiler']; if (id === 'pack') return BACK.pack; if (to === 'pack') return id === 'hall' ? DOOR.pack : id === 'shop' ? DOOR.shop : BACK[id]; const a = L.indexOf(id), b = L.indexOf(to); return b > a ? (id === 'shop' ? DOOR.shop : DOOR[L[a + 1]]) : id === 'hall' ? DOOR.hall : BACK[id]; }
    if (k === 'cube' || k === 'steps') { if (!hint2) return null; } let q = target(); if (typeof q === 'function') q = q(); if (hint2 || !q) return q; T.got = T.got || {}; if (Math.hypot(st.x - q[0], st.z - q[1]) < 3.4) T.got[k] = 1; return T.got[k] ? null : q;
  }
  function hint(asked) {
    const k = next(); if (!k || S.done || T.mode === 'end') return; T.hint = Math.min(2, T.hint + 1); T.idle = 0; if (asked) S.hints++; snd.sfx('hint'); sub(HINT[k][T.hint], ok('steps') ? 'נחי' : 'רמז', 6200); hud.hint(T.hint + 1); if (T.hint >= 1) show2(k);
  }

  // ---------- נחי ----------
  function kidTo(k, wait = 0) { const q = KIDAT[k]; if (!q || !ok('steps')) return; later(wait, () => { const p = R.people.get('kid'); if (!p) return; const yaw = Math.atan2(st.x - q[0], -(st.z - q[1])); if (!R.people.go(p, [q[0], q[1], yaw])) T.kid = k; }); }
  function kidQuiet() { const p = R.people.get('kid'); if (p) dressChild(p); if (!p || !T.acts) return; const busy = T.mode || T.busy || T.carry || T.acts.some((a) => a.at && Math.hypot(st.x - a.at[0], st.z - a.at[1]) < a.r + 1.2 && a.when && a.when(R)); T.say = T.say || p.d.lines; p.d.lines = busy ? null : T.say; }
  function kidSays() { const k = next(); if (!k) return 'ראית אותו מתעטש? יש לי שוקולד באוזן!'; const L = { molds: 'אני הייתי מתחיל מהמכונית.', belts: 'פעם שלחתי בפס סנדוויץ׳. הוא עוד לא חזר.', wrap: 'אדום, צהוב, כחול. כמו הגרביים שלי, אם היו לי שלוש רגליים.', claw: 'בפעם הקודמת תפסתי מגף. גם מגף זה פרס.', taps: 'אם נרטבים, זה לא היה הברז.', hop: 'קפצתי פה פעם. הגרב נשארה.', feed: 'לא לתת לו את הנעל. היא שלי.', tickle: 'גם אני מתעורר ככה. אימא יודעת.' }; return L[k] || 'לכאן!'; }
  // ---------- כל הפעולות ----------
  function actions(act) {
    const L = [], on = (k, f) => () => free() && next() === k && (!f || f());
    L.push(act('cube', 'shop', CUBE.x, CUBE.z, 1.9, 'לדחוף את הקובייה', { when: on('cube'), run: push }));
    L.push(act('peek', 'hall', PEEK[0], PEEK[1], 1.3, 'להציץ מאחורי הארגזים', { when: on('steps'), run: peek }));
    for (const k of SHAPES) L.push(act('take_' + k, 'hall', ...MOLDS[k], 1.35, 'לקחת את התבנית', { sub: SHAPE_NAME[k], when: on('molds', () => !T.carry && !S.placed.includes(k)), run: () => take(k, 'mold_' + k) }));
    L.push(act('table', 'hall', TABLE.x, TABLE.z, 3.1, () => (T.carry ? 'להניח בשולחן' : S.placed.length ? `עוד ${LEFT[4 - S.placed.length]}` : 'ארבעה שקעים ריקים'), { sub: () => (T.carry ? 'ביד: ' + SHAPE_NAME[T.carry] : 'התבניות עומדות על דוכנים באולם'), when: on('molds'), run: () => (T.carry ? tableOn() : sub('הצורות שמחכות בשולחן: ' + SHAPES.filter((k) => !S.placed.includes(k)).map((k) => SHAPE_NAME[k]).join(', ') + '.')) }));
    NET.desk.forEach(([x, z], i) => L.push(act('desk' + i, 'pack', x, z + 0.55, 1.0, 'לסובב את החצים', { sub: 'ולראות לאן הקופסה נוסעת', when: on('belts'), run: beltsOn })));
    ROW.rolls.forEach(([x, z], c) => L.push(act('roll' + c, 'pack', x, z + 0.75, 0.85, 'לעטוף בנייר ' + WRAPS[c][0], { when: on('wrap'), run: () => wrap(c) })));
    L.push(act('claw', 'pack', CLAW.stand[0], CLAW.stand[1], 1.5, 'להפעיל את הזרוע', { when: on('claw'), run: clawOn }));
    TAPS.x.forEach((x, i) => L.push(act('tap' + i, 'pipes', x, -34.6, 0.85, 'לפתוח את הברז', { when: on('taps'), run: () => tap(i) })));
    L.push(act('hop', 'pipes', HOP.start[0] - 0.15, HOP.start[1], 1.8, 'לקפוץ על העוגיות', { sub: 'לפי הסדר שעל השלט', when: on('hop'), run: hopOn }));
    FOOD.forEach(([k, x, z, name]) => L.push(act('food_' + k, 'boiler', x, z, 1.45, 'לקחת ' + name, { when: on('feed', () => !T.carry && !S.fed.includes(k)), run: () => take(k, 'fd_' + k) })));
    L.push(act('mouth', 'boiler', BOIL.x, BOIL.z, 6.0, 'לתת לדוד', { sub: () => (FOOD.find((f) => f[0] === T.carry) || [])[3] || '', when: on('feed', () => !!T.carry), run: feed }));
    L.push(act('empty', 'boiler', BOIL.x, BOIL.z, 6.0, 'הדוד נוחר', { sub: 'הוא רעב, לפי המתכון', when: on('feed', () => !T.carry), run: () => sub('חררר... פשששש. אולי הוא יתעורר מאוכל. המתכון על הקיר, מימין לדלת.') }));
    L.push(act('feather', 'boiler', FEATHER[0], FEATHER[1], 1.4, 'לקחת את הנוצה', { when: on('tickle', () => !T.carry), run: () => take('feather', 'feather') }));
    L.push(act('nose', 'boiler', BOIL.x, BOIL.z, 6.0, () => ['לדגדג באף', 'לדגדג עוד', 'עוד פעם אחת!'][S.tick] || 'לדגדג', { when: on('tickle', () => T.carry === 'feather'), run: tickle }));
    L.push(act('cocoa', 'boiler', BOIL.x, BOIL.z, 6.0, 'לבקש כוס שוקו', { sub: 'הדוד ער, וזה על חשבונו', when: () => T.ready && !T.mode && S.done, run: () => { snd.sfx('gulp'); sub('הנה. חם, מתוק, ועם קצת נחירה בסוף.', 'הדוד הגדול'); } }));
    CUBES.forEach(([room, x, z, , name], i) => L.push(act('smile' + i, room, x, z, 1.05, 'קובייה מחייכת!', { sub: 'להרים אותה', when: () => T.ready && !T.mode && !T.busy && !S.found.includes(i), run: () => find(i, name) })));
    return (T.acts = L);
  }
  function find(i, name) { S.found.push(i); T.idle = 0; const o = P('sm' + i), y = o.position.y; snd.sfx('gold'); anim(0.9, (k) => { o.position.y = y + Math.sin(k * PI) * 1.1; o.rotation.y += 0.25; o.scale.setScalar(k > 0.7 ? Math.max(0.05, (1 - k) / 0.3) : 1); }, () => { show('sm' + i, false); o.scale.setScalar(1); }); sub(CUBES[i][5], name); draw(); hud.cube(); if (S.found.length === CUBES.length) later(3.6, () => sub('זהו, כולן כאן. שבע קוביות, אפס פירורים.', 'נחי')); }
  function take(k, id) { T.carry = k; R.carry(id); snd.sfx('pick'); T.idle = 0; const food = FOOD.find((f) => f[0] === k); if (food) sub(food[3] + ' אצלך. ועכשיו אל הפה של הדוד.'); else if (k === 'feather') sub('הנוצה אצלך. ועכשיו אל הדוד.'); if (SHAPE_NAME[k]) sub(SHAPE_NAME[k] + '. מביאים לשולחן שמתחת למסגרת האדומה.'); draw(); }
  function drop(x, y, z) { const o = R.carry(null); T.carry = null; if (o) { o.position.set(x, y, z); o.rotation.set(0, 0, 0); } return o; }

  // 1. הקובייה
  function push() { lock(0.75); snd.sfx('push'); const a = S.cube, o = P('cube'); S.cube = Math.min(CUBE.turns, a + 1); anim(0.7, (k) => { o.rotation.y = PI - (lerp(a, a + 1, ease(k)) * PI) / 2; }, () => { if (S.cube < CUBE.turns) { snd.sfx('squeak'); sub('כמעט! היא כבר מציצה הצידה.'); return; } anim(0.5, (k) => { o.position.y = 0.34 + Math.sin(k * PI) * 0.25; }); lock(2.6); R.shot({ x: 0.7, y: 1.9, z: -1.7, fov: 58 }, { x: 3.2, y: 1.4, z: -5.6 }, 2.4, () => {}); anim(1.9, (k) => { P('gate').position.y = ease(k) * 2.75; }, () => { show('gate', false); solve('cube'); show('prints', true); }); snd.sfx('door'); }); }
  // 2. העקבות
  function peek() {
    lock(3.2); const p = R.people.get('kid'); snd.sfx('boo'); if (p) { R.people.place(p, KID, 'stand'); R.shot({ x: -12.55, y: 1.5, z: -7.45, fov: 50 }, { x: -14.7, y: 1.0, z: -7.78 }, 3.2, () => {}); p.anim.wave(true); later(2.2, () => p.anim.wave(false)); }
    sub('בּוּ! מצאת אותי! חיפשתי את המתכון, ומצאתי שוקולד על הנעל.', 'נחי', 3600); later(3.4, () => { show('prints', false); solve('steps'); sub('וגם חתיכת מתכון! קח. אני בא איתך, אני יודע איפה הכול. כמעט.', 'נחי', 5200); later(5.6, () => sub('ואם תראה בפינה קובייה קטנה עם פרצוף, תרים אותה. יש שבע, ומי שנמצאה זוכה לעמוד על הדלפק בחנות.', 'נחי', 5600)); });
  }
  // 3. התבניות
  function tableOn() { T.sel = Math.max(0, SHAPES.findIndex((q) => !S.placed.includes(q))); R.move({ x: TABLE.x - 3.1, z: TABLE.z + 1.5, yaw: 1.2 }); const k = T.carry; R.carry(null); T.carry = k; mode('table', { x: TABLE.x, y: 2.85, z: TABLE.z + 2.75, fov: 62 }, { x: TABLE.x, y: 0.85, z: TABLE.z - 0.1 }); snd.sfx('click'); tableAt(true); }
  function tableAt(now) { const o = P('mold_' + T.carry), x0 = now ? TABLE.x + TABLE.xs[T.sel] : o.position.x, x1 = TABLE.x + TABLE.xs[T.sel]; o.rotation.set(0, 0, 0); const c = T.carry; P('pick').position.x = x1; show('pick', true); anim(now ? 0 : 0.18, (k) => { if (T.carry === c) o.position.set(lerp(x0, x1, ease(k)), 1.14, TABLE.z + 0.82); }); }
  function tableOff() { unmode(); if (T.carry) R.carry('mold_' + T.carry); }
  function put(i) {
    const k = T.carry, good = SHAPES[i] === k, o = P('mold_' + k); if (!k || T.busy) return; if (!good) { snd.sfx('no'); lock(0.55); anim(0.5, (q) => { o.position.x = TABLE.x + TABLE.xs[i] + Math.sin(q * PI * 6) * 0.07; }); sub(S.placed.includes(SHAPES[i]) ? 'השקע הזה כבר מלא.' : `${SHAPE_NAME[k]}? כאן מצוירת צורה אחרת.`); return; }
    if (S.placed.length < 3) unmode(); else { T.mode = ''; show('pick', false); R.locked = false; draw(); }
    drop(); o.position.set(TABLE.x + TABLE.xs[i], 0.94, TABLE.z); S.placed.push(k); snd.sfx('fit'); T.idle = 0; if (S.placed.length < 4) { sub(['נכנס בדיוק. עוד שלוש.', 'יפה. עוד שתיים.', 'עוד אחת אחרונה!'][S.placed.length - 1]); return; }
    lock(3.4); R.shot({ x: TABLE.x + 0.6, y: 2.25, z: TABLE.z + 3.3, fov: 58 }, { x: TABLE.x, y: 1.35, z: TABLE.z }, 3.4, () => {}); const pr = P('press'); snd.sfx('steam');
    anim(0.7, (q) => { pr.position.y = lerp(2.3, 1.04, ease(q)); }, () => { snd.sfx('press'); SHAPES.forEach((s) => { show('mold_' + s, false); show('choc_' + s, true); }); anim(0.8, (q) => { pr.position.y = lerp(1.04, 2.3, ease(q)); SHAPES.forEach((s, j) => { const o = P('choc_' + s); o.position.y = 0.95 + Math.max(0, Math.sin(clamp(q * 1.6 - j * 0.15) * PI)) * 0.55; }); }, () => solve('molds')); });
  }
  // 4. המסוע
  function beltsOn() { R.move({ x: 11.4, z: -9.0, yaw: 0.9 }); mode('belts', { x: 16.6, y: 3.95, z: -8.45, fov: 64 }, { x: 17.1, y: 0.4, z: -15.2 }); snd.sfx('click'); }
  function turn(i) { S.dir[i] = (S.dir[i] + 1) % 4; T.idle = 0; snd.sfx('turn'); const a = T.spin[i], b = (T.spin[i] = a + PI / 2); anim(0.28, (k) => { P('turn' + i).rotation.y = P('knob' + i).rotation.y = lerp(a, b, ease(k)); }); }
  const start = () => ({ x: NET.start[0], z: NET.start[1], to: 0, tx: NET.nodes[0][0], tz: NET.nodes[0][1], wait: 0.7, end: null, hop: 0 });
  function belts(dt) {
    const p = P('parcel'), b = T.par || (T.par = start()), v = 2.1 * dt; if (b.fly) { b.fly.t += dt / b.fly.sec; const k = Math.min(1, b.fly.t); p.position.set(lerp(b.fly.x, NET.start[0], k), NET.y + Math.sin(k * PI) * b.fly.h, lerp(b.fly.z, NET.start[1], k)); p.rotation.y += dt * 9; if (k >= 1) { p.rotation.y = 0; snd.near('plop'); T.par = start(); } return; }
    if (b.wait > 0) { b.wait -= dt; if (b.shake) p.position.x = b.x + Math.sin(T.t * 40) * 0.03; if (b.wait <= 0 && b.shake) { b.fly = { t: 0, sec: 1.0, x: b.x, z: b.z, h: 1.4 }; snd.near('whoosh'); } return; }
    const dx = b.tx - b.x, dz = b.tz - b.z, L = Math.hypot(dx, dz); if (L > v) { b.x += (dx / L) * v; b.z += (dz / L) * v; p.position.set(b.x, NET.y, b.z); return; } b.x = b.tx; b.z = b.tz; p.position.set(b.x, NET.y, b.z);
    if (b.end) { const e = b.end; if (e === 'jump') { b.fly = { t: 0, sec: 1.5, x: b.x, z: b.z, h: 3.0 }; snd.near('boing'); say4('jump'); } else if (e === 'feather') { const q = P('puff'); show('puff', true); snd.near('puff'); anim(1.4, (k) => { q.position.y = 0.8 + k * 1.3; q.scale.setScalar(0.6 + k); q.rotation.y = k * 2; }, () => { show('puff', false); }); b.fly = { t: 0, sec: 1.3, x: b.x, z: b.z, h: 2.4 }; say4('feather'); } else { if (!ok('belts')) { b.wait = 1.2; if (T.mode === 'belts') later(0.9, unmode); solve('belts'); } else { b.fly = { t: 0, sec: 1.6, x: b.x, z: b.z, h: 3.4 }; } } return; }
    const n = b.to, to = NET.next[n][S.dir[n]]; if (to === undefined) { b.shake = true; b.wait = 0.7; snd.near('no'); say4('stuck'); return; }
    b.wait = 0.25; if (Array.isArray(to)) { b.end = to[0]; b.tx = to[1]; b.tz = to[2]; } else { b.to = to; b.tx = NET.nodes[to][0]; b.tz = NET.nodes[to][1]; }
  }
  function say4(k) { if (ok('belts') || (T.s4 || (T.s4 = {}))[k]) return; T.s4[k] = 1; sub({ jump: 'בוינג! טרמפולינה. מי שם טרמפולינה במפעל?', feather: 'ארגז נוצות. הקופסה התעטשה וחזרה להתחלה.', stuck: 'החץ מצביע לשום מקום. הקופסה נעלבה וחזרה.' }[k]); }
  // 5. העטיפה
  function wrap(c) {
    const i = S.wrap, at = ROW.open[i], bare = P('bare' + at), good = ROW.seq[at] === c; T.idle = 0; lock(0.8); if (!good) { snd.sfx('no'); anim(0.6, (k) => { bare.rotation.y = Math.sin(k * PI * 6) * 0.35; bare.position.y = ROW.y + Math.abs(Math.sin(k * PI * 3)) * 0.12; }, () => { bare.rotation.y = 0; }); sub(`${WRAPS[c][0]}? הנייר החליק ונפל. מה הצבע שבא אחרי ${WRAPS[ROW.seq[at - 1]][0]}?`); return; }
    S.wrap++; const o = P('pk' + at); snd.sfx('paper'); show('pk' + at, true); anim(0.7, (k) => { o.position.y = ROW.y + (1 - ease(k)) * 1.3; o.rotation.y = (1 - k) * 5; }, () => { show('bare' + at, false); snd.sfx('fit'); if (S.wrap < 3) { sub(['נעטף. עוד שתיים.', 'עוד אחת, והשורה שלמה.'][S.wrap - 1]); return; } wave(); later(1.2, () => solve('wrap')); });
  }
  function wave() { lock(1.4); ROW.seq.forEach((_, i) => { const o = P('pk' + i); later(i * 0.09, () => { snd.near('pop'); anim(0.4, (k) => { o.position.y = ROW.y + Math.sin(k * PI) * 0.3; }); }); }); }
  // 6. הזרוע
  function mode(m, cam, look) { T.mode = m; R.locked = true; if (cam) R.shot(cam, look, 1e6, () => {}); draw(); }
  function unmode() { T.mode = ''; show('pick', false); R.shot({ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 0 }, 0); R.locked = false; draw(); }
  function clawOn() { T.ci = 1; T.cx = CLAW.items[1][1]; T.drop = false; mode('claw', { x: CLAW.x, y: 1.72, z: -20.55, fov: 56 }, { x: CLAW.x, y: 1.3, z: CLAW.z }); R.move({ x: 18.3, z: -21.9, yaw: 0.5 }); snd.sfx('click'); }
  function claw(dt) { const c = P('claw'); c.position.x += (T.cx - c.position.x) * Math.min(1, dt * 10); }
  function clawMove(d) { if (T.drop) return; T.ci = clamp(T.ci + d, 0, CLAW.items.length - 1); T.cx = CLAW.items[T.ci][1]; T.idle = 0; snd.sfx('tick'); }
  function clawDrop() {
    if (T.drop) return; T.drop = true; T.idle = 0; const c = P('claw'), it = CLAW.items.find((q) => !(q[0] === 'star' && ok('claw')) && Math.abs(q[1] - T.cx) < 0.27), o = it && P('it_' + it[0]), y0 = 0.68; snd.sfx('motor');
    anim(0.8, (k) => { c.position.y = lerp(1.78, 1.12, ease(k)); }, () => { snd.sfx(it ? 'grab' : 'no'); anim(1.0, (k) => { c.position.y = lerp(1.12, 1.78, ease(k)); if (o) { o.position.y = y0 + (c.position.y - 1.12); o.position.x = lerp(it[1], c.position.x, k); } }, () => {
      if (!it) { sub('הזרוע תפסה אוויר. אוויר טרי, אבל אוויר.'); T.drop = false; return; }
      if (it[0] === 'star') { anim(0.8, (k) => { o.position.z = CLAW.z + k * 1.7; o.rotation.y = k * 6; }, () => { show('it_star', false); o.position.z = CLAW.z; unmode(); T.drop = false; solve('claw'); }); return; }
      sub({ duck: 'ברווז גומי! הזרוע התביישה והחזירה אותו.', boot: 'מגף. רק אחד. גם הוא חוזר למקום.', gift: 'קופסה ריקה. עטופה יפה מאוד, וריקה.', ball: 'סוכריית ענק. כבדה מדי, ובלי כוכב.' }[it[0]]); anim(0.6, (k) => { o.position.y = y0 + (1 - ease(k)) * 0.66; o.position.x = lerp(c.position.x, it[1], k); }, () => { T.drop = false; });
    }); });
  }
  // 7. הברזים
  function tap(i) {
    const k = TAPS.map[i], o = P('tap' + i); lock(k === 'funnel' ? 4.4 : 2.6); T.idle = 0; snd.sfx('valve'); anim(0.7, (q) => { o.rotation.z = -ease(q) * PI; });
    if (k !== 'funnel') { later(0.8, () => { sub(TAPSAY[k]); if (k === 'shower') { show('water', true); snd.sfx('shower'); const d = P('ducky'); anim(2.4, (q) => { d.position.y = 0.34 + Math.abs(Math.sin(q * PI * 5)) * 0.16; d.rotation.y = -2.6 + q * PI * 2; }, () => show('water', false)); snd.sfx('quack'); } if (k === 'horn') { snd.sfx('horn'); } if (k === 'bubbles') { snd.sfx('bubbles'); for (let j = 0; j < 6; j++) { const b = P('bub' + j), a = j * 1.1; show('bub' + j, false); later(j * 0.22, () => { show('bub' + j, true); anim(2.6, (q) => { b.position.set(TAPS.dest.bubbles + Math.sin(a + q * 5) * (0.4 + q), TAPS.up + 0.3 - q * 1.9, -35.1 + q * (1.4 + (j % 3))); }, () => { show('bub' + j, false); snd.sfx('pop'); }); }); } } later(1.6, () => anim(0.5, (q) => { o.rotation.z = -PI * (1 - q); })); }); return; }
    later(0.8, () => { show('jet', true); show('flood', true); snd.sfx('pour'); const f = P('flood'), j = P('jet'); R.shot({ x: -11.4, y: 3.1, z: -29.4, fov: 60 }, { x: -4.4, y: 0.8, z: -32.4 }, 3.4, () => {}); anim(0.4, (q) => { j.scale.y = Math.max(0.02, q); j.position.y = TAPS.funnelY * (1 - q); }); anim(2.8, (q) => { f.scale.x = 0.04 + 0.96 * ease(q); }, () => { HOP.rows.forEach((w, r) => w.forEach((_, l) => { const c = P(`ck${r}${l}`); show(`ck${r}${l}`, true); later(r * 0.08 + l * 0.04, () => { snd.near('pop'); anim(0.35, (q) => { c.position.y = 0.03 + Math.sin(q * PI) * 0.2; c.scale.setScalar(Math.max(0.05, q)); }); }); })); solve('taps'); }); });
  }
  // 8. העוגיות
  function hopOn() { T.row = -1; T.lane = 1; T.hopping = false; R.move({ x: HOP.start[0], z: HOP.start[1], yaw: PI / 2 }); mode('hop', { x: -12.6, y: 3.95, z: -30, fov: 52 }, { x: -2.2, y: 0.55, z: -30 }); snd.sfx('click'); }
  function leap(x, z, done, h = 0.55) { const a = { x: st.x, z: st.z }; T.hopping = true; snd.sfx('hop'); anim(0.42, (k) => { st.x = lerp(a.x, x, k); st.z = lerp(a.z, z, k); st.y = Math.sin(k * PI) * h; }, () => { st.x = x; st.z = z; st.y = 0; T.hopping = false; done(); }); }
  function hop(lane) {
    if (T.hopping || T.mode !== 'hop') return; const r = T.row + 1, x = HOP.x[r], z = HOP.z[lane], good = HOP.rows[r][lane] === HOP.seq[r], ck = P(`ck${r}${lane}`); T.idle = 0;
    leap(x, z, () => { if (good) { T.row = r; T.lane = lane; snd.sfx('note', r); anim(0.25, (k) => { ck.position.y = 0.03 - Math.sin(k * PI) * 0.03; }); if (r < 4) return; T.hopping = true; later(0.3, () => leap(HOP.end[0], HOP.end[1], () => { unmode(); lock(1.0); const b = P('bridge'); show('bridge', true); anim(0.9, (k) => { b.position.y = -0.1 + ease(k) * 0.12; b.scale.x = Math.max(0.05, ease(k)); }); solve('hop'); }, 0.8)); return; }
      T.hopping = true; snd.sfx('plop'); sub(`פלוף! העוגייה ה${SHE[HOP.rows[r][lane]]} שקעה. מספר ${r + 1} בשלט: ${SHE[HOP.seq[r]]}.`); anim(0.5, (k) => { ck.position.y = 0.03 - ease(k) * 0.3; st.y = -ease(k) * 0.28; }, () => { const bx = T.row < 0 ? HOP.start[0] : HOP.x[T.row], bz = T.row < 0 ? HOP.start[1] : HOP.z[T.lane]; leap(bx, bz, () => {}, 0.9); anim(0.6, (k) => { ck.position.y = -0.27 + ease(k) * 0.3; }); }); });
  }
  // 9. האוכל
  function feed() {
    const k = T.carry, good = NEED.includes(k), o = P('fd_' + k), f = FOOD.find((q) => q[0] === k), m = { x: BOIL.x, y: 1.85, z: BOIL.z + BOIL.r + 0.1 }, a = { x: st.x, y: 1.0, z: st.z - 0.4 }; drop(a.x, a.y, a.z); lock(good ? 1.6 : 2.6); T.idle = 0; snd.sfx('whoosh');
    anim(0.6, (q) => { o.position.set(lerp(a.x, m.x, q), lerp(a.y, m.y, q) + Math.sin(q * PI) * 0.8, lerp(a.z, m.z, q)); o.scale.setScalar(1 - q * 0.45); }, () => { snd.sfx('gulp'); T.chew = 0.9;
      if (good) { S.fed.push(k); show('fd_' + k, false); show('lamp' + (S.fed.length - 1), true); o.scale.setScalar(1); if (S.fed.length < 3) { sub({ cocoa: 'גלופ. שק קקאו שלם, בביס אחד.', milk: 'גלופ. והשפם נהיה לבן.', honey: 'גלופ. הוא מלקק את השפם מתוך שינה.' }[k]); return; } later(0.8, () => solve('feed')); return; }
      later(0.7, () => { snd.sfx('spit'); sub(FOODSAY[k], 'נחי'); anim(1.2, (q) => { o.scale.setScalar(0.55 + q * 0.45); o.position.set(lerp(m.x, f[1], q), lerp(m.y, 0.73, q) + Math.sin(q * PI) * 3.0, lerp(m.z, f[2], q)); o.rotation.y = q * 12; o.rotation.x = (1 - q) * 8; }, () => { o.rotation.set(0, 0, 0); o.position.set(f[1], 0.73, f[2]); snd.sfx('plop'); }); }); });
  }
  // 10. הדגדוג
  function tickle() {
    const o = P('feather'), n = ++S.tick, N = P('nose'); T.idle = 0; if (n < 3) { drop(BOIL.x + 0.5, 1.2, BOIL.nose[2] + 1.0); lock(2.6); R.shot({ x: BOIL.x + 2.6, y: 2.2, z: -31.2, fov: 54 }, { x: BOIL.x, y: 3.0, z: -36.4 }, 2.5, () => {}); snd.sfx('tickle'); anim(1.4, (k) => { o.position.set(BOIL.x + 0.55 + Math.sin(k * 40) * 0.12, 0.75, BOIL.nose[2] + 0.75); o.rotation.z = 0.28 + Math.sin(k * 40) * 0.1; N.position.x = BOIL.x + Math.sin(k * 50) * 0.07; }, () => { o.rotation.z = 0; N.position.x = BOIL.x; T.carry = 'feather'; R.carry('feather'); T.hatHop = 1; snd.sfx(n === 1 ? 'mumble' : 'hiccup'); sub(['הממ... עוד חמש דקות, סבא...', 'א... אא... לא, עבר לי.'][n - 1], 'הדוד הגדול'); }); return; }
    drop(BOIL.x + 0.5, 0.75, BOIL.nose[2] + 0.75); finale(o, N);
  }
  // ---------- הסיום ----------
  function finale(o, N) {
    T.mode = 'end'; R.locked = true; S.solved.tickle = 1; draw(); const L = R.people.get('levi'), K2 = R.people.get('kid'), cam = (x, y, z, fov, lx, ly, lz, to) => R.shot({ x, y, z, fov, ...(to ? { to } : {}) }, { x: lx, y: ly, z: lz }, 1e6, () => {});
    cam(BOIL.x + 1.4, 2.6, -31.4, 52, BOIL.x, 3.2, -37, { x: BOIL.x + 0.6, y: 2.8, z: -32.6 }); snd.sfx('tickle'); sub('א... אא... אאאא...', 'הדוד הגדול', 2600); R.move({ x: BOIL.x - 3.4, z: -32.6, yaw: 0.6 }); if (K2) R.people.place(K2, { x: BOIL.x - 4.6, z: -31.9, yaw: 0.8 }, 'stand');
    anim(2.6, (k) => { o.position.x = BOIL.x + 0.55 + Math.sin(k * 60) * 0.12 * (1 - k); N.position.x = BOIL.x + Math.sin(k * 70) * 0.12; T.swell = ease(k) * 0.07; P('hat').position.y = 6.5 + ease(k) * 0.35; }, () => {
      S.done = true; T.swell = 0; snd.sfx('achoo'); awake(true); cam(BOIL.x, 3.4, -26.4, 66, BOIL.x, 3.2, -37); sub('אַפְּצ׳י!!!', 'הדוד הגדול', 2400); show('bits', true); show('feather', false); const b = P('bits');
      anim(2.4, (k) => { b.scale.setScalar(0.2 + k * 2.4); b.position.set(BOIL.x, 3 + Math.sin(k * PI) * 1.4 - k * 2.4, BOIL.z + BOIL.r + 1.2 + k * 5.5); b.rotation.y = k * 1.4; P('hat').position.y = 6.85 + Math.sin(k * PI) * 1.8 - k * 0.35; }, () => { show('bits', false); });
      later(2.0, () => { show('gcube', true); const g = P('gcube'); snd.sfx('gold'); cam(BOIL.x + 3.4, 2.4, -29.8, 56, BOIL.x, 2.2, -36); anim(1.3, (k) => { g.scale.setScalar(0.25 + ease(k) * 0.75); g.position.set(BOIL.x, 1.5 * (1 - k) + Math.sin(k * PI) * 1.6, lerp(BOIL.z + BOIL.r + 0.3, -34.4, k)); g.rotation.y = -PI + (1 - k) * 9; }, () => { snd.sfx('press'); }); });
      if (L) { R.people.hide(L, false); R.people.place(L, { x: 4.6, z: -29.6, yaw: 1.2 }, 'stand'); }
      const say = [['מי דגדג?! ישנתי רק ארבעים שנה!', 'הדוד הגדול'], ['סבא צדק! הוא רק חיכה שמישהו ידגדג אותו.', 'לוי השוקולטייר'], ['אפשר לאכול את הקובייה?', 'נחי'], ['לא. טוב, ביס אחד. טוב, שניים.', 'הדוד הגדול']]; say.forEach(([t, w], i) => later(4.4 + i * 3.0, () => { sub(t, w, 2900); if (w[0] === 'ל' && L) { L.anim.talk(true); L.talkT = 2.6; } if (w === 'נחי' && K2) { K2.anim.talk(true); K2.talkT = 2.2; } if (i === 0) cam(BOIL.x + 0.8, 3.2, -30.6, 50, BOIL.x, 3.7, -37); if (i === 1) { cam(7.4, 1.75, -28.4, 46, 4.6, 1.45, -29.6); snd.sfx('cheer'); } if (i === 2) cam(BOIL.x - 2.2, 1.5, -29.8, 48, BOIL.x - 4.2, 1.1, -32.2); if (i === 3) cam(BOIL.x + 1.6, 3.0, -29.6, 60, BOIL.x, 2.6, -36.5); })); later(4.4 + 4 * 3.0, prize);
    });
  }
  function prize() {
    const M = R.mem, first = !M.wins, n = S.found.length, stars = n >= CUBES.length ? 3 : n >= 3 ? 2 : 1, sum = (first ? 1500 : 300) + n * 50, best = M.best; M.wins = (M.wins || 0) + 1; if (first) M.paid = sum; M.cubes = [...new Set([...(M.cubes || []), ...S.found])]; M.best = { t: best ? Math.min(best.t, S.t) : S.t, stars: Math.max(stars, best ? best.stars : 0), cubes: M.cubes.length };
    S.inside = false; R.earn(sum, 'recipe'); call('goals', 'bump', 'chocoWins', 1); if (M.cubes.length === CUBES.length) call('goals', 'bump', 'chocoCubes', 1); R.emit('escape:done', { room: 'choco', t: S.t, stars }); snd.sfx('fanfare');
    hud.prize({ stars, n, all: CUBES.length, sum, t: S.t, first, out: () => { hud.close(); unmode(); R.exit('main'); }, stay: () => { hud.close(); unmode(); draw(); } });
  }
  // ---------- מקשים ----------
  function press(k) { // לחיצה על כפתור במסך
    if (T.mode === 'hop') { if (k === 'left') hop(0); if (k === 'up') hop(1); if (k === 'right') hop(2); } if (T.mode === 'claw') { if (k === 'left' || k === 'right') clawMove(k === 'left' ? -1 : 1); if (k === 'action') clawDrop(); } if (T.mode === 'table') { if (k === 'left' || k === 'right') { T.sel = clamp(T.sel + (k === 'left' ? -1 : 1), 0, 3); snd.sfx('tick'); tableAt(); T.idle = 0; } if (k === 'action') put(T.sel); } if (T.mode === 'belts' && /^[1-4]$/.test(k) && !ok('belts')) turn(+k - 1); if (k === 'out') leaveMode(); }
  function leaveMode() { if (T.mode === 'table') { if (!T.busy) tableOff(); } else if (T.mode === 'belts') unmode(); else if (T.mode === 'claw' && !T.drop) unmode(); else if (T.mode === 'hop' && !T.hopping) { R.move({ x: HOP.start[0] - 0.4, z: HOP.start[1], yaw: PI / 2 }); st.y = 0; unmode(); } }
  function keys(code, e) {
    if (!T.ready || (e && (e.ctrlKey || e.metaKey))) return false; if (hud.key(code, e)) return true; if (T.mode === 'end') return code !== 'Escape'; if (e && e.repeat) return !!T.mode && /^(KeyE|Escape)$/.test(code);
    if (T.mode === 'table' || T.mode === 'claw') { const d = { ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', KeyF: 'action', Enter: 'action', Space: 'action' }[code]; if (d) { press(d); return true; } }
    if (T.mode === 'hop') { const d = { ArrowLeft: 'left', KeyA: 'left', ArrowUp: 'up', KeyW: 'up', ArrowRight: 'right', KeyD: 'right' }[code]; if (d) { press(d); return true; } } // לא דרך input: החץ למעלה פותח את הטלפון
    if (T.mode && code === 'ArrowUp') return true; if (code === 'KeyH') { hint(true); return true; } { const d = /^(?:Digit|Numpad)([1-4])$/.exec(code); if (d && T.mode === 'belts') { press(d[1]); return true; } } if (T.mode && (code === 'KeyE' || code === 'Escape')) { leaveMode(); return true; } return false;
  }
  // ---------- בכל צעד ----------
  function step(dt) {
    T.t += dt; const id = R.room(); R.eye = id === 'boiler' ? { far: 1.5, up: 0.75 } : null; if (id && id !== S.room) { S.room = id; if (T.kid) { const q = KIDAT[T.kid]; if (q && R.people.get('kid')) { R.people.place('kid', { x: q[0], z: q[1], yaw: Math.atan2(st.x - q[0], -(st.z - q[1])) }, 'stand'); T.kid = 0; } } enter(id); }
    for (let i = tw.length - 1; i >= 0; i--) { const q = tw[i]; q.t += dt; const k = q.sec > 0 ? Math.min(1, q.t / q.sec) : 1; try { q.f(k); } catch (e) { R.ctx.warn('המתכון: ' + (e && e.message)); } if (k >= 1) { tw.splice(i, 1); if (q.done) q.done(); } }
    T.busy = Math.max(0, T.busy - dt); if (T.ready && !S.done && T.mode !== 'end' && !call('ui', 'isOpen')) { S.t += dt; if (!T.busy) T.idle += dt; if (T.idle > (T.hint < 0 ? 40 : 45) && T.hint < 2) hint(false); }
    if (T.mode === 'claw') claw(dt);
    kidQuiet(); if (id === 'pack' && P('parcel')) belts(dt); alive(dt, id);
  }
  function enter(id) { const L = { hall: ok('cube') && !ok('steps') && 'רצפה נקייה, חוץ מעקבות של שוקולד. למישהו יש נעליים מתוקות.', pack: next() === 'belts' && 'הקופסה הזאת כבר ראתה את הטרמפולינה שלוש פעמים. תסובב לה את החצים.', pipes: next() === 'taps' && 'ארבעה ברזים, משפך אחד. ואיך עוברים את הבריכה?', boiler: next() === 'feed' && 'הנה הוא. הדוד הגדול. ישן כמו תינוק, אם תינוק היה בגובה שתי קומות.' }[id]; if (L) sub(L, id === 'hall' ? null : 'נחי', 5400); }
  function alive(dt, id) { // נחירות, כובע, בועה, עיניים, חץ הרמז
    const k = (T.sn = (T.sn + dt / 4.4) % 1), br = Math.sin(k * 2 * PI), out = k > 0.5; if (!T.awake && !T.mode && (T.was || false) !== out) { T.was = out; snd.snore(out, id === 'boiler' ? 1 : id === 'pipes' ? 0.45 : id === 'shop' ? 0.16 : 0.25); }
    if (id === 'boiler' || T.mode === 'end') {
      const b = P('body'), s = 1 + (T.awake ? 0.006 : 0.018) * br + (T.swell || 0); b.scale.set(s, 1, s); if (T.mode !== 'end') { if (T.hatHop > 0) T.hatHop -= dt * 1.4; P('hat').position.y = 6.5 + Math.max(0, br) * 0.09 + (T.hatHop > 0 ? Math.sin(T.hatHop * PI) * 0.8 : 0); } if (T.awake) P('hat').rotation.y += dt * 0.6;
      const c = out ? (k - 0.5) * 2 : 1 - k * 2, q = P('snot'); q.scale.setScalar(Math.max(0.05, 0.25 + c * 0.85)); if (T.chew > 0) { T.chew -= dt; const m = P('mouth'); m.scale.y = 1 + Math.sin(T.t * 26) * 0.5; } else P('mouth').scale.y = T.awake ? 1.25 : 0.55 + Math.max(0, br) * 0.35;
      if (T.awake) { for (let i = 0; i < 3; i++) P('gear' + i).rotation.z += dt * (i % 2 ? -0.9 : 0.7); const ex = clamp((st.x - BOIL.x) / 9, -1, 1) * 0.24; T.blink = ((T.blink || 0) + dt) % 3.7; for (const [n, x] of [['pupL', -1.0], ['pupR', 1.0]]) { P(n).position.x = BOIL.x + x + ex; P(n).scale.y = T.blink < 0.12 ? 0.1 : 1; } }
    }
    for (const i of CUBES.keys()) if (!S.found.includes(i) && CUBES[i][0] === id && !tw.length) { const o = P('sm' + i); o.position.y = CUBES[i][3] + Math.max(0, Math.sin(T.t * 2.4 + i * 2)) * 0.05; }
    if (P('endStar')) P('endStar').position.y = 2.5 + Math.sin(T.t * 3) * 0.08;
    if (ok('claw') === false && T.mode !== 'claw' && P('claw')) P('claw').position.x = CLAW.x - 1.0 + Math.sin(T.t * 0.6) * 0.2;
    const a = P('hintArrow'); if (a) { let q = T.mode || S.done || !next() ? null : guide(id); a.hidden = !q; a.always = !!q; if (q) { a.position.set(q[0], q[2] + 0.35 + Math.abs(Math.sin(T.t * 3.4)) * 0.3, q[1]); a.rotation.y += dt * 2; } }
  }
  /** בזמן צילום הערכה לא מעדכנת את הדמות: מציבים את יוסף כאן (קפיצה על העוגיות, וזזים הצידה מהמצלמה) */
  function frame() { if (!T.mode || !T.ready) return; const w = R.world3(st.x, st.y, st.z); call('player', 'puppet', { x: w.x, y: w.y, z: w.z, heading: st.yaw, layer: 8, speed: 0, run: 0, seat: 0, seatH: 0.46, climb: 0, visible: T.mode !== 'table' && T.mode !== 'claw' }); }
  function begin() {
    ESC.on = 'choco'; const first = !Object.keys(S.solved).length && !S.cube; S.inside = true; sync(); if (!ok('steps')) R.people.place('kid', KID, 'stand'); else { const q = KIDAT[next()] || KIDAT.tickle; R.people.place('kid', { x: q[0], z: q[1], yaw: 0 }, 'stand'); } R.people.hide('levi', !S.done);
    offs.push(() => call('ui', 'onKeys', null)); call('ui', 'onKeys', keys); const e = ENTRY[S.room] || ENTRY.shop; if (!first) R.move({ ...e }, 0); T.par = null;
    R.after(0.15, () => { T.ready = true; draw(); if (first) { R.shot({ x: -3.2, y: 2.3, z: -1.0, fov: 62, to: { x: -0.6, y: 1.9, z: -1.3 } }, { x: 3.7, y: 0.9, z: -3.6 }, 4.2, () => {}); sub('המפעל ריק, ומאחור מישהו נוחר. ליד הקופה עומדת קובייה עם פרצוף, עם הגב לדלת.', null, 6200); } else sub('ממשיכים מאיפה שעצרת. ' + (GOAL[next()] || '') + '.', null, 4200); });
  }
  function stop() { T.ready = false; ESC.on = ''; S.inside = false; for (const f of offs) f(); hud.dispose(); snd.dispose(); tw.length = 0; }
  return { S, T, begin, step, frame, stop, actions, free, pieces, next, kidSays, solve, hint, hop, target: () => { const q = target(); return typeof q === 'function' ? q() : q; }, lockText: (k) => (k === 'molds' ? 'נפתחת אחרי התבניות' : k === 'claw' ? 'נפתחת אחרי הזרוע שבאריזה' : 'נפתחת אחרי העוגיות'), knock() { snd.sfx('no'); const k = next(); sub('עוד לא. קודם: ' + (GOAL[k] || '') + '.'); } };
}
