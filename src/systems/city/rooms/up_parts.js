// חלקים משותפים לקומות שמעל הלובי (r9-inside): משחק קצר מול מצלמה קבועה, מעלית, ומסירת החבילה מהלובי.
import { m } from './kit_mat.js';
import { liftDoor } from './kit_lift.js';
import { liftMenu, parcelOf } from './upstairs.js';
export { PI, C, F, txt, fill, hider, ease, clamp, lerp, disc, drum, sack, setAt } from './make_parts.js';

const PI = Math.PI;
export const fl = (c, o) => m('flat', c, o), vn = (c, o) => m('veneer', c, o || { gloss: 0.25 });
/** משחק קצר: מצלמה קבועה, F עושה, E יוצא. o: {cam, look, text, sub, step(dt, G) → false לסיום, f(G), end(G)} */
export function game(R, o) {
  if (R._game) return R._game; const G = { o, t: 0, n: 0, live: true, txt: [o.text, o.sub] }; R._game = G; R.locked = true;
  R.shot(o.cam, o.look, 900); return G;
}
/** יוסף לא מסתיר את המשחק: הבובה שלו לא מצוירת, וחוזרת לבד כשהמצלמה חוזרת אליו */
const hide = (R) => { const p = R.call('player', 'puppetPos'); if (p) R.call('player', 'puppet', { ...p, visible: false }); };
export const gameSay = (R, text, sub) => { const G = R._game; if (!G) return; G.txt = [text, sub]; R.call('ui', 'prompt', { keys: G.o.keys || ['F'], text, sub: sub || 'E — לצאת' }); };
const leave = (R, G) => { R._game = null; G.live = false; R.locked = false; R.call('ui', 'prompt', null); };
export function endGame(R) { const G = R._game; if (!G) return; leave(R, G); R.shot(0, 0, 0); if (G.o.end) G.o.end(G); }
/** בתחילת step של המקום */
export function gameStep(R, dt) { const G = R._game; if (!G) return false; G.t += dt; if (++G.n === 3) gameSay(R, ...G.txt); hide(R); const I = R.ctx.input; if (G.o.step && G.o.step(dt, G) === false) { endGame(R); return true; } if (R._game !== G) return true; if (G.t > 0.25 && I.pressed('use')) { I.consume('use'); endGame(R); return true; } if (G.t > 0.25 && I.pressed('action')) { I.consume('action'); if (G.o.f) G.o.f(G); } return true; }
export const day = (R) => (R.ctx.clock && R.ctx.clock.day) || 1;
/** שכר פעם ביום לכל בניין ודבר: true — שולם עכשיו */
export function once(R, key, sum) { const M = R.mem; if (M.paidDay !== day(R)) { M.paidDay = day(R); M.paid = {}; } if (M.paid[key]) return false; M.paid[key] = 1; if (sum) { R.earn(sum, 'upstairs'); R.sfx('coin'); } return true; }
export const did = (R, key) => R.mem.paidDay === day(R) && !!(R.mem.paid || {})[key];

/** דלת המעלית והפעולה שלידה */
export function lift(K, side, u) { return liftDoor(K, side, u, 'מעלית'); }
export const liftAct = (place, room, at) => ({ id: 'lift', room, at, r: 1.35, text: 'מעלית', sub: 'ללובי ולשאר הבניין', run: (R) => { liftMenu(R, place.base, place.id); } });
/** החבילה שהגיעה מהלובי: ביד, ונמסרת לבעל הבית */
export const parcelProp = (K, at) => K.prop('parcel', at, (g) => { const c = fl('#c89a5e'), t = fl('#e9dcc0'); g.box(0, 0, 0, 0.42, 0.3, 0.32, c, { bev: 0.01, bottom: true }); g.box(0, 0.001, 0, 0.07, 0.302, 0.325, t); }, { y: 0.02 });
export function parcelStart(R, place) { const M = parcelOf(R, place.bid), p = R.props.parcel; if (!p) return; R.brought = M.parcel === place.bid; p.hidden = !R.brought; p.visible = R.brought; if (R.brought) R.carry('parcel'); }
export const giveAct = (place, room, at, who, thanks, spot) => ({ id: 'give', room, at, r: 1.9, first: true, when: (R) => !!R.brought, text: 'לתת את החבילה', sub: '₪18', run: (R) => { const M = parcelOf(R, place.bid); M.parcel = null; M.pDone.push(place.bid); R.brought = false; R.carry(null, { at: { x: spot[0], y: spot[1], z: spot[2], yaw: 0.3 } }); R.earn(18, 'parcel'); R.sfx('coin'); R.say(who, thanks, 5); } });

/** קיר חלונות שלם: מהרצפה כמעט עד התקרה */
export const wall3 = (L, h = 3) => { const n = Math.max(1, Math.round(L / 4.6)), w = L / n; return Array.from({ length: n }, (_, i) => ({ side: 'n', a: i * w + 0.18, b: (i + 1) * w - 0.18, y0: 0.32, y1: h })); };
/** מנורה תלויה */
export const pend = (x, z, y, color = '#fff0d2', w = 0.5) => ({ x, z, y, w, d: w, round: true, power: 1.5, range: 5.5, color });
/** סולם מתקפל (הפנים אל yaw) */
export const ladder = (g, h = 1.9, mt = m('metal', '#c9cfd4', { gloss: 0.6 })) => { for (const s of [-1, 1]) { g.rod([s * 0.24, 0, -0.42], [s * 0.17, h, 0], 0.022, mt, 5); g.rod([s * 0.24, 0, 0.42], [s * 0.17, h, 0], 0.018, mt, 5); } for (let i = 1; i < 7; i++) { const k = i / 7; g.box(0, h * k, -0.42 * (1 - k), 0.46 - k * 0.1, 0.025, 0.09, mt, { bottom: true }); } g.box(0, h, 0, 0.42, 0.04, 0.26, fl('#e0762c'), { bottom: true }); };
/** ספל */
export const mug = (g, x, y, z, c = '#ffffff') => { g.cyl(x, y, z, 0.034, 0.038, 0.085, fl(c, { gloss: 0.4 }), 10, { top: fl('#4a2c18') }); g.box(x + 0.047, y + 0.025, z, 0.02, 0.045, 0.012, fl(c)); };
/** ביציאה באמצע משחק */
export function dropGame(R) { const G = R._game; if (G) leave(R, G); }
/** מתלה מעילים וכובעים */
export const coats = (K, side, u, c = '#6a4226') => { const p = K.wall(side, u, 0.12); K.put(p, 1.3, 0.24, 1.2, (g) => { g.box(0, 1.6, 0.05, 1.3, 0.12, 0.05, vn(c), { bottom: true }); g.box(0, 1.9, -0.02, 1.3, 0.03, 0.26, vn(c), { bottom: true }); for (let i = 0; i < 4; i++) { const x = -0.48 + i * 0.32; g.rod([x, 1.66, 0.02], [x, 1.63, -0.08], 0.012, m('metal', '#c99b3f'), 5); if (i !== 2) { g.box(x, 0.95, -0.05, 0.26, 0.68, 0.12, m('fabric', ['#23262c', '#2f3f58', '', '#4a3a2c'][i]), { bev: 0.05, bottom: true }); } if (i !== 1) { g.cyl(x, 1.93, -0.02, 0.15, 0.15, 0.012, fl('#17181c'), 16); g.cyl(x, 1.94, -0.02, 0.085, 0.08, 0.1, fl('#17181c'), 14); } } g.box(0, 0.22, -0.02, 1.2, 0.03, 0.28, vn(c), { bottom: true }); for (const s of [-1, 1]) g.box(s * 0.58, 0, 0, 0.04, 0.24, 0.24, vn(c)); for (let i = 0; i < 6; i++) g.box(-0.42 + i * 0.16, 0.25, -0.04, 0.09, 0.08, 0.24, fl(i % 4 ? '#1c1a18' : '#5a3a22'), { bev: 0.03 }); }); };
