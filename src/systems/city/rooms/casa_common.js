// הבתים שקונים (r9-homes): מה שמשותף לכולם. house(pl, def) מוסיף לבית את לוח המחיר והקנייה, את השינה, הארון והמטבח, ואת "לוח הבית" אחרי הקנייה.
// def: { style, storeys, furnish: {חדר(K, R, L)}, people(L), actions(L), start(R, L), step(R, dt, L), stop,
//   deal: {room, at, wall: [x, z, yaw] — איפה הלוח}, wear / cook / eat: {room, at, storey?}, meal: [x, y, z, חדר] }
// L: { owned }. הבית נבנה מחדש אחרי קנייה (variant ב-homes.place.js), ולכן מותר לצייר לפי L.
import { m } from './kit_mat.js';
import * as Parts from './apt_parts_c.js';
import { HOME, ils } from '../../../shared/homes.js';

/** הערכה, ותמונה ב-[x, z, yaw] יוצאת אל פני הקיר: הקיר בולט 8 ס"מ מקו החדר, ובלי זה היא שקועה בו */
export const P = { ...Parts, art: (K, p, o) => Parts.art(K, Array.isArray(p) ? [p[0] + Math.sin(p[2] || 0) * 0.075, p[1] - Math.cos(p[2] || 0) * 0.075, p[2] || 0] : p, o) };
export { m };
export const PI = Math.PI, H2 = PI / 2, wood = (c, g = 0.3) => m('veneer', c, { gloss: g }), flat = (c, o) => m('flat', c, o), fab = (c) => m('fabric', c);
export const F = '"Rubik","Assistant","Arial Hebrew",Arial,sans-serif';
export const SLEEP = 'חדר השינה';
export const { spot, lit, show, tween } = P;
const homes = (R) => R.api('city').homes();
const txt = (g, t, x, y, px, w, c, wt = 700) => { g.direction = 'rtl'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = c; g.font = `${wt} ${px}px ${F}`; g.fillText(t, x, y, w); };

// ---------- רהיטים שאין בערכה ----------
/** אח: ארובה עד התקרה, מדף, ובתוכה עצים; להבות — props ‏fire0, fire1. o: {m, trim, w} */
export function hearth(K, p, o = {}) {
  const w = o.w || 1.7, s = o.m || m('stone', '#cfc0a2'), h = K.R.h, q = K.put(p, w, 0.62, h, (g) => {
    for (const e of [-1, 1]) g.box(e * (w / 2 - 0.22), 0, 0, 0.44, 1.05, 0.6, s, { bev: 0.015 }); g.box(0, 0.72, 0, w, 0.36, 0.6, s, { bottom: true }); g.box(0, 0, 0.24, w - 0.8, 0.8, 0.1, flat('#2a211b')); g.box(0, 0, -0.02, w - 0.8, 0.07, 0.6, flat('#3a2f27')); g.box(0, 0, -0.42, w + 0.1, 0.06, 0.34, s);
    g.box(0, 1.08, -0.04, w + 0.22, 0.09, 0.74, o.trim || wood('#6b4327'), { bottom: true, bev: 0.015 }); g.box(0, 1.17, 0.1, w - 0.36, h - 1.17, 0.4, o.up || s);
    for (const [x, z, a] of [[-0.12, 0.02, 0.25], [0.12, 0.06, -0.3], [0, -0.05, 0.05]]) g.rod([x - 0.24, 0.12 + Math.abs(a) * 0.2, z], [x + 0.24, 0.15, z + a * 0.3], 0.055, wood('#5a3a22'), 8);
  });
  for (let i = 0; i < 2; i++) { const f = K.pt(q, i ? 0.13 : -0.1, 0.02); K.prop('fire' + i, [f.x, f.z, q.yaw], (g) => { for (let k = 0; k < 4; k++) { const a = k * 1.57, r = 0.13; P.face(g, [Math.cos(a) * r, 0, Math.sin(a) * r], [Math.cos(a + 1.57) * r, 0, Math.sin(a + 1.57) * r], [0.02, 0.42 - i * 0.12, 0], [-0.02, 0.42 - i * 0.12, 0], [Math.cos(a + 0.78), 0.2, Math.sin(a + 0.78)], flat(k % 2 ? '#ffb347' : '#ff8a2a', { glow: 1, kind: 3 })); } }, { y: 0.16 }); }
  return q;
}
export function fire(R, on, snd) { R._fire = on; for (const id of ['fire0', 'fire1']) show(R, id, on); if (snd) R.sfx('step', { volume: 0.3 }); }
/** אקווריום על ארון: דגים שזזים — props ‏fish0..3. o: {w, h, y, m} */
export function aquarium(K, p, o = {}) {
  const w = o.w || 1.8, d = 0.5, h = o.h || 0.75, y = o.y || 0.8, c = o.m || wood('#4a3626');
  const q = K.put(p, w, d, y + h, (g) => {
    g.box(0, 0, 0, w, y, d, c, { bev: 0.01 }); for (const s of [-1, 1]) g.box(s * w * 0.25, 0.08, -d / 2 - 0.008, w * 0.47, y - 0.16, 0.016, c, { bev: 0.005 }); g.box(0, y + h, 0, w + 0.03, 0.07, d + 0.03, c, { bottom: true });
    g.box(0, y, d / 2 - 0.03, w, h, 0.02, flat('#1f7fa6', { glow: 0.75 })); for (const s of [-1, 1]) g.box(s * (w / 2 - 0.01), y, 0, 0.015, h, d - 0.04, flat('#2f93b8', { glow: 0.5 })); g.box(0, y, 0, w - 0.04, 0.06, d - 0.06, flat('#ead9ac', { glow: 0.35 })); g.box(0, y + h - 0.03, 0, w - 0.04, 0.02, d - 0.06, flat('#a9ecf5', { glow: 0.8 }), { bottom: true });
    for (let i = 0; i < 8; i++) { const x = -w / 2 + 0.15 + (i * (w - 0.3)) / 7, z = ((i * 5) % 3 - 1) * 0.1; if (i % 3 === 1) g.ball(x, y + 0.1, z, 0.1, 0.09, 0.08, flat(['#e8694a', '#d4568c', '#8c6fd0'][i % 3], { glow: 0.4 }), 9, 6); else for (let k = 0; k < 3; k++) g.rod([x + k * 0.03, y + 0.05, z], [x + k * 0.05 - 0.05, y + 0.22 + ((i + k) % 3) * 0.1, z + 0.02], 0.012, flat('#3fae6a', { glow: 0.35 }), 4); }
  });
  const f = K.pt(q, 0, -d / 2 + 0.005); K.glass(f.x, y, f.z, w - 0.03, h, q.yaw);
  ['#ff8a2a', '#f7d23e', '#e8483a', '#f2f4f6'].forEach((cc, i) => K.prop('fish' + i, [q.x, q.z, q.yaw], (g) => { const b = flat(cc, { glow: 0.5 }), s = 1 - i * 0.12; g.ball(0, 0, 0, 0.085 * s, 0.05 * s, 0.024, b, 10, 6); P.face(g, [-0.07 * s, 0, 0], [-0.14 * s, 0.05 * s, 0], [-0.14 * s, -0.05 * s, 0], [-0.07 * s, 0, 0], [0, 0, 1], b); P.face(g, [-0.07 * s, 0, 0], [-0.14 * s, 0.05 * s, 0], [-0.14 * s, -0.05 * s, 0], [-0.07 * s, 0, 0], [0, 0, -1], b); for (const e of [-1, 1]) g.ball(0.05 * s, 0.012, e * 0.02, 0.008, 0.008, 0.006, flat('#1a1a1a'), 5, 4); }, { y: y + h * 0.5 }));
  K.home = K.home || {}; (K.S.casa || (K.S.casa = {})).tank = { x: q.x, z: q.z, yaw: q.yaw, w, y, h }; return q;
}
export function swim(R, T, dt) { // T — {x, z, yaw, w, y, h}
  R._sw = (R._sw || 0) + dt * (R._feed > 0 ? 2.4 : 1); if (R._feed > 0) R._feed -= dt;
  for (let i = 0; i < 4; i++) { const o = R.props['fish' + i]; if (!o || !o.visible) continue; const a = R._sw * (0.5 + i * 0.13) + i * 1.9, u = Math.sin(a) * (T.w / 2 - 0.22), v = Math.sin(a * 0.7 + i) * 0.09, dir = Math.cos(a) >= 0 ? 1 : -1, c = Math.cos(T.yaw), s = Math.sin(T.yaw), y = T.y + T.h * (R._feed > 0 ? 0.68 : 0.32 + 0.13 * i) + Math.sin(a * 1.7) * 0.05; o.position.set(T.x + u * c - v * s, y, T.z + u * s + v * c); o.rotation.y = -T.yaw + (dir > 0 ? 0 : PI); }
}
/** כיור נטילה וכלי: פח קטן, מגבת. מנורת קריאה וכורסה — P.lounge + P.floorLamp */
export function bath(K, p, o = {}) { // אמבט עומד
  const W = flat('#fbfaf6', { gloss: 0.7 }); return K.put(p, 1.75, 0.82, 0.6, (g) => { g.box(0, 0, 0, 1.6, 0.12, 0.68, W, { bev: 0.04 }); for (const s of [-1, 1]) { g.box(s * 0.82, 0.08, 0, 0.1, 0.52, 0.8, W, { bev: 0.04 }); g.box(0, 0.08, s * 0.36, 1.6, 0.52, 0.1, W, { bev: 0.04 }); } g.box(0, 0.42, 0, 1.56, 0.01, 0.64, flat('#9fdbe6', { gloss: 1, glow: 0.15 })); const k = o.k || P.BRASS; g.rod([0.72, 0.6, 0.3], [0.72, 0.86, 0.3], 0.016, k, 6); g.rod([0.72, 0.86, 0.3], [0.72, 0.84, 0.12], 0.014, k, 6); });
}
/** חדר רחצה קטן: אמבט, כיור כפול ומראה, מגבות */
export function bathroom(K, tub, sink, o = {}) { bath(K, tub, o); K.sink(sink, { w: o.w || 1.1, color: o.color || '#e9e2d2' }); }
/** פסנתר קיר ושרפרף. מוחזר seat */
export function piano(K, p, c = wood('#2b211b', 0.7)) {
  const q = K.put(p, 1.5, 0.62, 1.2, (g) => { g.box(0, 0, 0.12, 1.5, 1.2, 0.36, c, { bev: 0.015 }); g.box(0, 0.62, -0.18, 1.5, 0.1, 0.36, c, { bev: 0.012, bottom: true }); for (const s of [-1, 1]) g.box(s * 0.7, 0, -0.28, 0.08, 0.62, 0.08, c); g.box(0, 0.72, -0.24, 1.3, 0.02, 0.17, flat('#fffdf6')); for (let i = 0; i < 25; i++) if (i % 7 !== 2 && i % 7 !== 6) g.box(-0.62 + i * 0.052, 0.74, -0.2, 0.022, 0.014, 0.1, flat('#17181c')); g.box(0, 0.86, -0.08, 0.5, 0.26, 0.02, flat('#fbf6ea')); g.box(0.5, 1.2, 0.12, 0.2, 0.2, 0.05, P.BRASS); });
  const b = K.pt(p, 0, -0.78); K.put([b.x, b.z, q.yaw], 0.7, 0.34, 0.48, (g) => { g.box(0, 0.42, 0, 0.7, 0.07, 0.32, m('leather', '#7a3b2a'), { bev: 0.02, bottom: true }); for (const x of [-0.3, 0.3]) for (const z of [-0.12, 0.12]) g.box(x, 0, z, 0.045, 0.42, 0.045, c, { noTop: true }); }); return q;
}
/** כניסה של מעלית בקיר: משקוף מתכת וכפתור (הפעולה — lift ב-actions) */
export const liftWall = (K, p, c = '#c9a24a') => K.put(p, 0, 0, 0, (g) => { const k = m('metal', c, { gloss: 0.8 }), s = m('metal', '#aeb6bc', { gloss: 0.85 }); for (const e of [-1, 1]) { g.box(e * 0.72, 0, -0.03, 0.12, 2.35, 0.1, k); g.box(e * 0.33, 0.02, -0.02, 0.64, 2.24, 0.03, s); } g.box(0, 2.27, -0.03, 1.56, 0.12, 0.1, k, { bottom: true }); g.box(0, 2.46, -0.03, 0.4, 0.14, 0.03, flat('#ffcf7a', { glow: 0.9 }), { bottom: true }); g.box(0.98, 1.05, -0.03, 0.12, 0.22, 0.03, k, { bottom: true }); g.cyl(0.98, 1.14, -0.055, 0.025, 0.025, 0.02, flat('#ffe2a6', { glow: 1 }), 8); });
/** ציורים */
export const art = {
  sea: (g, w, h) => { const l = g.createLinearGradient(0, 0, 0, h); l.addColorStop(0, '#f6c98a'); l.addColorStop(0.5, '#fbe8c4'); l.addColorStop(0.51, '#4f9bb2'); l.addColorStop(1, '#1d5069'); g.fillStyle = l; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(w * 0.42, h * 0.16); g.lineTo(w * 0.42, h * 0.6); g.lineTo(w * 0.68, h * 0.6); g.fill(); g.fillStyle = '#7a3a24'; g.beginPath(); g.moveTo(w * 0.32, h * 0.63); g.lineTo(w * 0.72, h * 0.63); g.lineTo(w * 0.64, h * 0.71); g.lineTo(w * 0.38, h * 0.71); g.fill(); g.strokeStyle = 'rgba(255,255,255,.5)'; g.lineWidth = h * 0.008; for (let i = 0; i < 9; i++) { g.beginPath(); g.moveTo(w * ((i * 0.37) % 0.8), h * (0.75 + i * 0.025)); g.lineTo(w * (((i * 0.37) % 0.8) + 0.15), h * (0.75 + i * 0.025)); g.stroke(); } },
  hills: (g, w, h) => { const C = ['#f3d9ae', '#d9c08a', '#9fb07a', '#6f9160', '#46704a']; g.fillStyle = '#cfe4ea'; g.fillRect(0, 0, w, h); g.fillStyle = '#fff3cf'; g.beginPath(); g.arc(w * 0.74, h * 0.24, h * 0.1, 0, 7); g.fill(); C.forEach((c, i) => { g.fillStyle = c; g.beginPath(); g.moveTo(0, h); for (let x = 0; x <= 20; x++) g.lineTo((w * x) / 20, h * (0.36 + i * 0.13 + Math.sin(x * 0.45 + i * 1.7) * 0.06)); g.lineTo(w, h); g.fill(); }); for (let i = 0; i < 7; i++) { g.fillStyle = '#2f5538'; g.beginPath(); g.ellipse(w * (0.08 + i * 0.14), h * (0.8 + (i % 3) * 0.04), w * 0.012, h * 0.11, 0, 0, 7); g.fill(); } },
  lines: (c) => (g, w, h) => { g.fillStyle = c[0]; g.fillRect(0, 0, w, h); for (let i = 1; i < c.length; i++) { g.fillStyle = c[i]; g.beginPath(); g.moveTo(0, h * (0.18 + i * 0.16)); g.bezierCurveTo(w * 0.35, h * (i * 0.2 - 0.02), w * 0.6, h * (0.4 + i * 0.12), w, h * (0.12 + i * 0.17)); g.lineTo(w, h * (0.2 + i * 0.17)); g.bezierCurveTo(w * 0.6, h * (0.5 + i * 0.12), w * 0.35, h * (0.1 + i * 0.2), 0, h * (0.27 + i * 0.16)); g.fill(); } },
  boat: (g, w, h) => { g.fillStyle = '#f1e6c8'; g.fillRect(0, 0, w, h); g.strokeStyle = '#29506b'; g.lineWidth = h * 0.008; for (const [y, a] of [[0.3, 0.1], [0.68, 0.18]]) { g.beginPath(); g.moveTo(w * 0.12, h * y); g.quadraticCurveTo(w * 0.5, h * (y + a), w * 0.88, h * y); g.quadraticCurveTo(w * 0.5, h * (y - a), w * 0.12, h * y); g.stroke(); for (let i = 1; i < 9; i++) { g.beginPath(); g.moveTo(w * (0.12 + i * 0.084), h * (y - a * 0.42)); g.lineTo(w * (0.12 + i * 0.084), h * (y + a * 0.42)); g.stroke(); } } },
  tree: (g, w, h) => { g.fillStyle = '#f6efdf'; g.fillRect(0, 0, w, h); g.fillStyle = '#6b4a30'; g.fillRect(w * 0.47, h * 0.5, w * 0.06, h * 0.36); for (let i = 0; i < 40; i++) { const a = i * 2.4, r = Math.sqrt(i / 40); g.fillStyle = ['#5f8f4e', '#7fa95e', '#4b7a44', '#c9a24a'][i % 4]; g.beginPath(); g.ellipse(w * (0.5 + Math.cos(a) * r * 0.32), h * (0.38 + Math.sin(a) * r * 0.25), w * 0.05, h * 0.03, a, 0, 7); g.fill(); } },
};

// ---------- הקנייה ----------
function rebuild(R, id, sub, at) { const RM = R.api('city').rooms(), s = R.pos(); R.after(0.5, () => { R.exit('main'); setTimeout(() => RM.enter(id, { force: true, sub, at: at || [s.x, s.z], yaw: s.yaw, storey: s.storey }), 260); }); }
function buyMenu(R, h) {
  const why = R.call('economy', 'homes').why(h.id), money = R.call('economy', 'money') || 0;
  if (why) return why === 'אין מספיק כסף' ? `${h.name} עולה ${ils(h.price)}, וחסרים לך ${ils(h.price - money)}. הבית מחכה` : why;
  R.menu(`לקנות את ${h.name}?`, [{ label: `לקנות ב-${ils(h.price)}`, item: { name: h.name, note: `אחרי הקנייה יישארו לך ${ils(money - h.price)}`, price: h.price, verb: 'לקנות', art: { kind: 'home8' } }, run: () => { const r = homes(R).buy(h.id); if (!r.ok) return r.reason; R.sfx('fanfare'); R.toast(`מזל טוב! ${h.name} שלך. הבית של יוסף`, 'home', 5200); rebuild(R, h.id, 'המפתח שלך…'); return null; } }]);
  return null;
}
function panel(R, h) { // לוח הבית
  const X = homes(R), main = X.main() === h.id, cars = X.parked(h.id), back = R.call('economy', 'homes').list().find((q) => q.id === h.id).sell;
  R.menu(`${h.name} — לוח הבית`, [
    main ? { label: 'הבית המקורי יהיה הראשי', item: { name: 'להחזיר את הבית המקורי', note: 'אחרי טעינה קמים שוב איפה ששמרת', verb: 'לבחור', art: { kind: 'home8' } }, run: () => { X.setMain(null); R.call('core', 'save', 'auto'); return 'מעכשיו הבית המקורי הוא הראשי'; } }
      : { label: 'לקבוע כבית הראשי', item: { name: 'הבית הראשי שלי', note: 'כאן תקום אחרי שינה ואחרי טעינה', verb: 'לבחור', art: { kind: 'home8' } }, run: () => { X.setMain(h.id); R.call('core', 'save', 'auto'); return `${h.name} הוא עכשיו הבית הראשי שלך`; } },
    { label: 'לשמור את המשחק', item: { name: 'לשמור את המשחק', note: 'השעה לא משתנה', verb: 'לשמור', art: { kind: 'save' } }, run: () => { X.sleep('save'); } },
    { label: 'החנייה', item: { name: cars.length ? `${cars.length === 1 ? 'רכב אחד חונה' : cars.length + ' רכבים חונים'} כאן` : 'החנייה פנויה', note: 'כל רכב שמשאירים בחנייה מחכה כאן', verb: 'הבנתי', art: { kind: 'garage' } }, run: () => (cars.length ? 'הרכב מחכה לך בחוץ, בחנייה' : 'מחנים ליד הבית, והרכב נשמר גם אחרי טעינה') },
    { label: `למכור ב-${ils(back)}`, item: { name: 'למכור את הבית', note: `מקבלים ${ils(back)}, ‏75% מהמחיר`, verb: 'למכור', art: { kind: 'coins' } }, run: () => { R.menu(`בטוח? ${h.name} יחזור למכירה`, [{ label: `כן, למכור ב-${ils(back)}`, item: { name: 'כן, למכור', note: 'הרכבים שבחנייה חוזרים למוסך', price: -back, verb: 'למכור', art: { kind: 'coins' } }, run: () => { const n = homes(R).sell(h.id); if (n) { R.toast(`מכרת את ${h.name} ב-${ils(n)}`, 'coin'); rebuild(R, h.id, 'מוסרים את המפתח…'); } } }, { label: 'לא, להישאר', item: { name: 'לא, הבית נשאר שלי', verb: 'להישאר', art: { kind: 'home8' } }, run: () => null }]); } },
  ]);
}
function sleep(R, h) {
  const X = homes(R), L = X.sleepOptions().filter((o) => !['no', 'save'].includes(o.id)), t = R.tod(), at = (n) => { const v = Math.round((((t + n) % 24) * 60)) % 1440; return `${String(Math.floor(v / 60)).padStart(2, '0')}:${String(v % 60).padStart(2, '0')}`; };
  R.menu(`לישון — ${h.name}`, L.map((o) => ({ label: o.label, item: { ...o.item, note: o.item.art.h ? `קמים ב-${at(o.item.art.h)}` : o.item.note }, run: () => { const why = R.call('missions', 'noSleep'); if (why) return why; R.work(1.8, 'ישנים…', () => { X.sleep(o.id); }); return null; } })));
}
const DISH = [['שקשוקה ולחם חם', '#d8482a', 'shakshuka'], ['מרק ירקות', '#e39a3a', 'soup'], ['דג בתנור עם לימון', '#e8d9b0', 'fishdish']];
function cook(R, h, def) {
  if (R._meal) return 'יש כבר ארוחה מוכנה על השולחן';
  R.menu('מה מבשלים?', DISH.map(([n, c]) => ({ label: n, item: { name: n, note: 'מוגש חם לשולחן', verb: 'לבשל', art: { kind: 'pot' } }, run: () => { R.sfx('step', { volume: 0.3 }); R.work(3, 'מבשלים: ' + n, () => { R._meal = n; R._mealC = c; for (let i = 0; i < DISH.length; i++) show(R, 'dish' + i, DISH[i][0] === n); R.sfx('ding'); R.toast(n + ' על השולחן. בתיאבון!', 'home'); }); } })));
}
export function house(pl, def) {
  const h = HOME.get(pl.id), L = { owned: !!(pl.variant && pl.variant() === 'own') }, D = def.deal, furnish = {}, actions = [];
  for (const k in def.furnish) furnish[k] = (K, R) => def.furnish[k](K, R, L);
  // לוח המחיר ליד הדלת (לפני הקנייה), ולוח הבית (אחריה) — באותו מקום על הקיר
  const f0 = furnish[D.room] || (() => {}); furnish[D.room] = (K, R) => {
    f0(K, R); const [x, z, yaw] = D.wall, w = 0.92, H = 0.68, y = 1.22, q = K.pt(D.wall, 0, -0.055);
    K.put(D.wall, 0, 0, 0, (g) => { g.box(0, y - 0.05, -0.02, w + 0.1, H + 0.1, 0.05, L.owned ? flat('#23303a', { gloss: 0.5 }) : wood('#8a5a34'), { bottom: true, bev: 0.012 }); }); void x; void z;
    if (L.owned) K.sign({ x: q.x, z: q.z, y, w, h: H, yaw, key: 'casa-panel-' + h.id, draw: (g, W, V) => { g.fillStyle = '#12202a'; g.fillRect(0, 0, W, V); g.fillStyle = '#e2c27a'; g.fillRect(0, 0, W, V * 0.05); txt(g, 'הבית של יוסף', W / 2, V * 0.22, V * 0.15, W * 0.9, '#ffe9b8', 900); [['☀', 'שינה'], ['⌂', 'בית ראשי'], ['P', 'חנייה']].forEach(([a, b], i) => { const X = W * (0.82 - i * 0.32); g.fillStyle = '#1f3644'; g.fillRect(X - W * 0.13, V * 0.38, W * 0.26, V * 0.46); txt(g, a, X, V * 0.54, V * 0.18, W * 0.2, '#8fd0ea', 800); txt(g, b, X, V * 0.74, V * 0.085, W * 0.23, '#dfe9ee', 600); }); } });
    else K.sign({ x: q.x, z: q.z, y, w, h: H, yaw, key: 'casa-sale-' + h.id, draw: (g, W, V) => { g.fillStyle = '#fbf6e8'; g.fillRect(0, 0, W, V); g.fillStyle = '#1d4f73'; g.fillRect(0, 0, W, V * 0.25); txt(g, 'למכירה · ' + h.name, W / 2, V * 0.13, V * 0.13, W * 0.92, '#fff', 900); txt(g, ils(h.price), W / 2, V * 0.42, V * 0.24, W * 0.9, '#a8441f', 900); txt(g, h.feats.slice(0, 2).join(' · '), W / 2, V * 0.63, V * 0.085, W * 0.92, '#33434e', 600); txt(g, h.feats.slice(2).join(' · '), W / 2, V * 0.74, V * 0.085, W * 0.92, '#33434e', 600); txt(g, 'F — לקנייה', W / 2, V * 0.89, V * 0.1, W * 0.9, '#2f7d4f', 800); } });
  };
  if (def.meal) { const [mx, my, mz, room] = def.meal, f1 = furnish[room] || (() => {}); furnish[room] = (K, R) => { f1(K, R); DISH.forEach(([, c, kind], i) => K.prop('dish' + i, [mx, mz, 0], (g) => { g.cyl(0, 0, 0, 0.1, 0.17, 0.035, flat('#f7f4ec', { gloss: 0.5 }), 18, { top: flat(c, { gloss: 0.4 }) }); if (kind === 'shakshuka') for (const a of [0.4, 2.5, 4.4]) { g.cyl(Math.cos(a) * 0.075, 0.035, Math.sin(a) * 0.075, 0.042, 0.036, 0.008, flat('#fdfbf4'), 9); g.ball(Math.cos(a) * 0.075, 0.045, Math.sin(a) * 0.075, 0.018, 0.012, 0.018, flat('#f5b83c'), 7, 5); } if (kind === 'soup') for (let k = 0; k < 7; k++) g.box(Math.cos(k * 2.4) * 0.09, 0.034, Math.sin(k * 2.4) * 0.09, 0.028, 0.014, 0.028, flat(k % 2 ? '#d8632a' : '#5f9a48')); if (kind === 'fishdish') { g.ball(0, 0.055, 0, 0.12, 0.028, 0.045, flat('#c98f4e'), 10, 6); g.cyl(0.07, 0.036, 0.08, 0.035, 0.035, 0.012, flat('#f7d94a'), 10); } g.box(0.26, 0, 0, 0.02, 0.008, 0.18, m('metal', '#cfd6da', { gloss: 0.8 })); }, { y: my })); }; }
  if (L.owned) {
    actions.push({ id: 'panel', room: D.room, at: D.at, r: 1.05, text: 'לוח הבית', sub: 'בית ראשי, שמירה, חנייה ומכירה', run: (R) => panel(R, h) });
    actions.push({ id: 'sleep', room: h.wake.room, at: h.wake.at, storey: h.wake.storey, r: 1.25, text: 'לישון', sub: 'והמשחק נשמר', run: (R) => sleep(R, h) });
    if (def.wear) actions.push({ id: 'wear', r: 1.1, text: 'הארון — להחליף בגדים', run: (R) => { R.call('player', 'openWardrobe'); }, ...def.wear });
    if (def.cook) { actions.push({ id: 'cook', r: 1.15, text: 'לבשל ארוחה', run: (R) => cook(R, h, def), ...def.cook }); actions.push({ id: 'eat', r: 1.2, text: (R) => 'לאכול: ' + R._meal, when: (R) => !!R._meal, first: true, run: (R) => { const n = R._meal; R.work(2.2, 'אוכלים…', () => { R._meal = null; for (let i = 0; i < DISH.length; i++) show(R, 'dish' + i, false); R.toast(`${n} — היה טעים, ברוך ה׳`, 'home'); }); }, ...def.eat }); }
  } else {
    actions.push({ id: 'deal', room: D.room, at: D.at, r: 1.15, text: `לקנות את ${h.name} · ${ils(h.price)}`, sub: 'בית פתוח: אפשר להסתובב ולראות הכול', run: (R) => buyMenu(R, h) });
    actions.push({ id: 'trybed', room: h.wake.room, at: h.wake.at, storey: h.wake.storey, r: 1.1, text: 'לבדוק את המזרן', run: () => 'רך בדיוק במידה. ישנים כאן אחרי שקונים' });
  }
  const st = def.start, T = {};
  return {
    style: def.style || 'wood', storeys: typeof def.storeys === 'function' ? def.storeys(L) : def.storeys, furnish, ambience: def.ambience ?? null,
    people: () => (L.owned ? (def.people ? def.people(L) : []) : [{ id: 'agent', role: 'clerk', v: 2, room: D.room, at: D.agent, do: 'talk', name: 'המתווך, זלמן', lines: def.pitch || ['תסתובבו חופשי. הדלתות פתוחות.'] }]),
    actions: () => actions.concat(def.actions ? def.actions(L) : []),
    start(R) { P.clearMoves(); R._meal = null; R._feed = 0; for (let i = 0; i < DISH.length; i++) show(R, 'dish' + i, false); if (R.props.fire0) fire(R, L.owned && (R.tod() < 7 || R.tod() > 17), false); if (st) st(R, L); },
    step(R, dt) { P.tick(dt); if (R._fire) for (let i = 0; i < 2; i++) { const o = R.props['fire' + i]; if (o) o.scale.y = 0.85 + 0.2 * Math.sin(R.t() * (7 + i * 3)) + 0.1 * Math.sin(R.t() * 17 + i); } if (def.tank) swim(R, def.tank, dt); if (def.step) def.step(R, dt, L); void T; },
    stop(R) { if (def.stop) def.stop(R, L); },
  };
}
/** פעולות מוכנות */
export const act = {
  fire: (room, at, o = {}) => ({ id: 'fire', room, at, r: 1.2, text: (R) => (R._fire ? 'לכבות את האח' : 'להדליק את האח'), run: (R) => { fire(R, !R._fire, true); }, ...o }),
  feed: (room, at, o = {}) => ({ id: 'feed', room, at, r: 1.2, text: 'להאכיל את הדגים', run: (R) => { R._feed = 6; R.sfx('ding', { volume: 0.2 }); return 'הדגים עולים לאכול'; }, ...o }),
  sit: (id, room, at, seat, text, o = {}) => ({ id, room, at, r: 1, text, run: (R) => { R.sit({ ...seat, sit: true }); }, ...o }),
  lift: (id, room, at, to, storey, text, o = {}) => ({ id, room, at, r: 1.2, text, run: (R) => { R.travel({ x: to[0], z: to[1], yaw: to[2] || 0 }, storey, 'מעלית…'); }, ...o }),
  play: (room, at, o = {}) => ({ id: 'play', room, at, r: 1.1, text: 'לנגן בפסנתר', run: (R) => { let k = 0; const N = [0, 2, 4, 5, 4, 2, 0, 4]; R.work(3.2, 'מנגנים…', () => R.toast('ניגון יפה. השכנים מבקשים עוד', 'home')); for (const n of N) R.after(0.15 + k++ * 0.38, () => R.sfx('ding', { volume: 0.35, rate: Math.pow(2, n / 12) })); }, ...o }),
  deck: (home, room, at, o = {}) => ({ id: 'deck', room, at, r: 1.15, text: 'לצאת אל המרפסת', run: (R) => { const c = R.api('city'); R.exit('main'); setTimeout(() => { const d = c.decks(); if (d) d.open(home + '_deck'); }, 60); }, ...o }),
  read: (room, at, L, o = {}) => ({ id: 'read', room, at, r: 1.2, text: 'לקחת ספר מהמדף', run: (R) => { R._bk = ((R._bk ?? -1) + 1) % L.length; R.work(1.6, 'קוראים…', () => R.toast(L[R._bk], 'book', 6000)); }, ...o }),
};
