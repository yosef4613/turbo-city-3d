// דירות ומשרדים למכירה — השלד המשותף (r5-biz-inside): קומת הכניסה עם תיבות דואר ומעלית, קומה לכל נכס, ונקודת "לקנות / לנהל / לשדרג" ליד הדלת.
// קובץ של בניין (‎apt_n0.js …): export default (pl) => bizBuilding(pl, [A, B], {lobby}) — A, B לפי הסדר ב-biz_props.js (קומה 1 וקומה 2).
//
// נכס (A / B) — כמו קומה בערכת החדרים (docs/v2/rooms_kit.md), עם קידומת לכל id:
//   { h: 3, rooms(L) → [{id, name, r, …}], doors(L) → [...], furnish: { roomId(K, R, L) {…} }, people(L) → [...], actions(L) → [...], hall: 'id של החדר שבו עומדים כשיוצאים מהמעלית', at: [x, z, yaw], deal: [x, z] (נקודת הניהול), start?(R, L), step?(R, dt, L) }
//   L: { level: 0|1|2, owned, prop }. רמה 0 — מסודר ופשוט, 1 — שיפוץ, 2 — יוקרה. ההבדל חייב להיראות בצילום.
// הצירים: z שלילי = פנימה; החלון הגדול עם הנוף — תמיד בצלע 'n' (שם הצילום של העיר האמיתית; גם 'w' ו-'e' רואים אותו מהצד).
import { m } from './kit_mat.js';
import { propsOf, bizOf, levelOf, ownedOf } from './biz_props.js';

const PI = Math.PI, val = (v, ...a) => (typeof v === 'function' ? v(...a) : v);
const nis = (n) => '₪' + Math.round(n || 0).toLocaleString('he-IL');
const LV = ['כמו שקיבלת', 'אחרי שיפוץ', 'יוקרה'];

/** דלת מעלית בקיר: פנל מתכת, משקוף, חץ ולוח קומות */
export function liftDoor(K, side, u, label = '') {
  const p = K.wall(side, u, 0), f = m('metal', '#c9ced3', { gloss: 0.7 }), d = m('metal', '#8f979e', { gloss: 0.8 });
  K.put([p.x, p.z, p.yaw], 0, 0, 0, (g) => {
    g.box(0, 0, -0.02, 1.5, 2.45, 0.1, m('metal', '#5a636b', { gloss: 0.4 }), { bottom: true }); for (const s of [-1, 1]) g.box(s * 0.3, 0.02, -0.07, 0.585, 2.18, 0.03, f, { bottom: true });
    g.box(0, 0.02, -0.088, 0.012, 2.18, 0.01, d); g.box(0, 2.26, -0.075, 0.46, 0.13, 0.03, m('flat', '#ff9a3a', { glow: 0.9 }), { bottom: true });
    g.box(0.95, 1.05, -0.02, 0.11, 0.24, 0.05, d); g.cyl(0.95, 1.15, -0.05, 0.022, 0.022, 0.012, m('flat', '#ffe2a6', { glow: 1 }), 10);
  });
  if (label) K.sign({ text: label, x: p.x + Math.sin(p.yaw) * 0.12, z: p.z - Math.cos(p.yaw) * 0.12, y: 2.52, w: 1.5, h: 0.24, yaw: p.yaw, bg: '#22303c' });
  return p;
}

/** התפריט של הנכס: לקנות, לאסוף, לשדרג, למכור */
export function dealMenu(R, P) {
  const E = R.api('economy'), b = bizOf(R.ctx, P.id), opts = [];
  if (!E || !b) return 'הנכס הזה עוד לא עומד למכירה';
  const no = (why) => { R.toast(why || 'לא הצליח', 'coin'); return false; };
  if (!b.owned) {
    if (b.lock) return b.lock;
    opts.push({ label: `לקנות ב-${nis(b.price)} · מכניס ${nis(b.income)} לשעה`, run: () => { const r = E.buy(b.id); if (!r || !r.ok) return void no(r && r.reason); R.toast(P.name + ' — שלך! מזל טוב', 'shop'); R.sfx('ding'); refresh(R, P, 'חותמים על החוזה…'); } });
  } else {
    if (b.till >= 1) opts.push({ label: `לאסוף ${nis(b.till)}`, run: () => { const n = E.collect(b.id); R.toast(n ? `${nis(n)} נכנסו אליך` : 'הקופה ריקה', 'coin'); } });
    if (b.up) opts.push({ label: `לשדרג ל"${LV[b.level + 1]}" · ${nis(b.up.price)} · עוד ${nis(b.up.add)} לשעה`, run: () => { if (b.up.reason || !E.upgradeBusiness(b.id)) return void no(b.up.reason || 'אין מספיק כסף'); refresh(R, P, 'משפצים…'); } });
    opts.push({ label: `למכור ב-${nis(E.sellPrice ? E.sellPrice(b.id) : b.price * 0.75)}`, run: () => R.menu('למכור את ' + P.name + '?', [{ label: 'כן, למכור', run: () => { if (E.sellBusiness(b.id)) { R.toast('הנכס נמכר', 'coin'); refresh(R, P, 'מוסרים מפתחות…'); } } }]) });
  }
  R.menu(`${P.name}${b.owned ? ' · שלך · ' + LV[b.level] : ''}`, opts); return null;
}
// אחרי קנייה, שדרוג או מכירה: מסך קצר, וחוזרים לאותה נקודה — הדירה כבר נבנתה מחדש (variant ב-biz.place.js)
function refresh(R, P, sub) { const RM = R.api('city').rooms(), s = R.pos(); R.after(0.6, () => { R.exit('main'); setTimeout(() => RM.enter(P.place, { force: true, sub, at: [s.x, s.z], yaw: s.yaw, storey: P.storey }), 260); }); }

export function bizBuilding(pl, defs, o = {}) {
  const PR = propsOf(pl.id), ctx = pl.ctx, L = PR.map((p) => ({ level: levelOf(ctx, p.id), owned: ownedOf(ctx, p.id), prop: p }));
  const pre = (i, id) => PR[i].id + '_' + id, fixDoor = (d) => d, apt = pl.id.startsWith('apt');
  const lb = o.lobby || {}, W = lb.w || 6, D = lb.d || 6.4;
  const lobby = {
    id: 'g', y: 0, h: lb.h || 3, rooms: [{ id: 'lobby', name: pl.name, r: [-W / 2, -D, W / 2, 0], style: lb.style || (apt ? 'lobby' : 'lobby'), lamps: 'spot', ...(lb.room || {}) }],
    doors: [{ at: [0, 0], w: apt ? 1.8 : 2.4, h: 2.4, kind: 'slide' }],
  };
  const storeys = [lobby], furnish = {}, people = [], actions = [];
  furnish.lobby = (K, R) => {
    liftDoor(K, 'n', W / 2, 'מעלית');
    if (lb.furnish) { lb.furnish(K, R, L); return; }
    // תיבות דואר, לוח ועד הבית, ספסל ועציץ
    const p = K.wall('w', 2.2, 0.1);
    K.put([p.x, p.z, p.yaw], 1.5, 0.22, 1.7, (g) => { g.box(0, 0.75, 0, 1.5, 0.95, 0.2, m('veneer', '#7a5230'), { bottom: true, bev: 0.01 }); for (let i = 0; i < 5; i++) for (let j = 0; j < 3; j++) { g.box(-0.6 + i * 0.3, 0.8 + j * 0.3, -0.11, 0.27, 0.26, 0.02, m('metal', '#b98f45', { gloss: 0.6 }), { bottom: true }); g.box(-0.6 + i * 0.3, 0.98 + j * 0.3, -0.123, 0.17, 0.02, 0.01, m('flat', '#2a2118')); } });
    K.board(K.wall('e', 2.4, 0.03), { w: 1.3, h: 0.85 }); K.bench(K.wall('e', 4.3, 0.35), { n: 3 }); K.plant(K.wall('w', 4.6, 0.4), { s: 1.2 }); K.plant(K.wall('w', 0.8, 0.4), { s: 0.9 }); K.rug(0, -2, 1.6, 2.6, { color: '#8c4a3a' });
  };
  people.push(...(lb.people ? lb.people(L) : []));
  const liftStops = () => [{ storey: 0, label: 'קומת הכניסה', at: { x: 0, z: -D + 1.4, yaw: PI } }, ...PR.map((p, i) => ({ storey: i + 1, label: `קומה ${p.floor} — ${p.name.split(' — ').pop()}`, at: { x: defs[i].at[0], z: defs[i].at[1], yaw: defs[i].at[2] || 0 } }))];
  actions.push({ id: 'lift0', room: 'lobby', at: [0, -D + 1], r: 1.5, text: 'מעלית — לבחור קומה', run: (R) => { R.lift(liftStops()); } });
  if (lb.actions) actions.push(...lb.actions(L));
  let y = (lobby.h || 3) + 1;
  defs.forEach((A, i) => {
    const Li = L[i], S = { id: PR[i].id, name: PR[i].name, y, h: A.h || 3, horizon: 0.05, rooms: [], doors: [] }; y += S.h + 1;
    for (const r of val(A.rooms, Li)) { const r2 = { ...r, id: pre(i, r.id) }; if (r.link) r2.link = pre(i, r.link); S.rooms.push(r2); const f = A.furnish && A.furnish[r.id]; furnish[r2.id] = f ? (K, R) => f(K, R, Li) : () => {}; }
    for (const d of val(A.doors, Li) || []) S.doors.push(fixDoor(d));
    storeys.push(S);
    for (const p of val(A.people, Li) || []) people.push({ ...p, id: pre(i, p.id), room: p.room ? pre(i, p.room) : undefined });
    for (const a of val(A.actions, Li) || []) actions.push({ ...a, id: pre(i, a.id), room: a.room ? pre(i, a.room) : undefined });
    const hall = pre(i, A.hall);
    actions.push({ id: pre(i, 'lift'), room: hall, at: A.lift || [A.at[0], A.at[1]], r: 1.1, text: 'מעלית', run: (R) => { R.lift(liftStops()); } });
    actions.push({ id: pre(i, 'deal'), room: A.dealRoom ? pre(i, A.dealRoom) : hall, at: A.deal, r: 1.2, text: (R) => { const b = bizOf(R.ctx, PR[i].id); return !b ? 'פרטים על הנכס' : b.owned ? 'לנהל את הנכס' : `למכירה — ${nis(b.price)}`; }, run: (R) => dealMenu(R, PR[i]) });
  });
  return {
    style: apt ? 'wood' : 'office', storeys, furnish, people, actions,
    start(R) { defs.forEach((A, i) => { if (A.start) A.start(R, L[i], (id) => pre(i, id)); }); if (o.start) o.start(R, L); },
    step(R, dt) { const i = R.storey() - 1; if (i >= 0 && defs[i].step) defs[i].step(R, dt, L[i], (id) => pre(i, id)); },
    stop(R) { defs.forEach((A, i) => { if (A.stop) A.stop(R, L[i]); }); },
  };
}
