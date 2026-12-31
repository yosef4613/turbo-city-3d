// החיים בכפר הנשר אחרי פרק 8 (מכונה 136): שלושה רכבים שנוסעים הלוך ושוב בין כפר האגם לכפר, ותושבים ברחבה.
// הרכבים (אחרי m42): רכבים אמיתיים (vehicles) על קו סגור — מימין לדרך, סביב העץ הגדול שברחבה, חזרה, ופנייה ליד סוף הכביש הסלול.
//   עוצרים לפני השחקן, לפני הרכב שלו ואחד לפני השני. נבנים אחד אחד, רחוק מהשחקן, ונעלמים כשהוא מתרחק או כשמשימה של הפרק מתחילה.
// התושבים (אחרי m38): רשת אחת לכולם (peds/standers.js), רק ביום ובערב.
import { createDriver } from '../driver.js';
import { pointAlong, runLengths } from '../roadnet.js';
import { createStanders } from '../../peds/standers.js';
import { makeLook } from '../../peds/sim.js';
import { groundY, sceneGroup } from '../jobs/fx.js';
import { nroad } from '../../../shared/north.js';
import { VILLAGE, GATE } from '../../../shared/north8.js';

// ---------- הקו: ימין הדרך (1.6 מ'), עיגול סביב העץ, חזרה, ופנייה במזרח ----------
const WIDTH = 1.6, YIELD = 2.9, TREE = 6.2, TURN = 6.6, OVER = 70;
const line = (SIDE) => {
  const C = []; for (const id of ['n8a', 'n8b', 'n8c', 'n8d']) for (const p of nroad(id).pts) { const q = C[C.length - 1]; if (!q || Math.hypot(p[0] - q[0], p[1] - q[1]) > 0.5) C.push(p); }
  const L = runLengths(C), all = L[L.length - 1], go = [], back = [], O = pointAlong(C, 27);
  for (let s = 27; s < all - 15; s += 4) { const p = pointAlong(C, s), w = 0.25 + (SIDE - 0.25) * Math.max(0, Math.min(1, (Math.hypot(p.x - GATE.x, p.z - GATE.z) - 11) / 11)), c = Math.cos(p.heading) * w, z = Math.sin(p.heading) * w; // בשער: באמצע
     go.push([p.x + c, p.z + z]); back.push([p.x - c, p.z - z]); }
  const arc = (o, r, a0, a1, out) => { const n = Math.ceil(Math.abs(a1 - a0) / 15); for (let i = 0; i <= n; i++) { const a = (a0 + ((a1 - a0) * i) / n) * (Math.PI / 180); out.push([o.x + Math.sin(a) * r, o.z - Math.cos(a) * r]); } };
  const P = [...go], n0 = P.length; arc(VILLAGE, TREE, 40, -268, P); const n1 = P.length; P.push(...back.reverse().slice(0, -2)); const n2 = P.length; arc(O, TURN, 170, -30, P); P.push(P[0].slice());
  const S = runLengths(P), len = S[S.length - 1], ext = P.slice(); for (let i = 1; S[i] < OVER; i++) ext.push(P[i].slice());
  return { pts: ext, len, slow: [[S[n0 - 1] - 14, S[n1] + 6], [S[n2 - 1] - 6, len + 4]] }; // slow: ברחבה ובפנייה נוסעים לאט
};
export const LOOP = line(WIDTH), AWAY = line(YIELD); // AWAY — אותו קו, קרוב לשוליים: כשיוסף נוהג מולם באמצע הדרך. קודם שני הרכבים עצרו זה מול זה ונשארו שם
const CARS = [['oldpickup', '#4f7d5a', 7.4], ['citivan', '#eceae2', 7.8], ['wagon', '#2f6fa8', 8.2]];
const BUSY = /^m(3[7-9]|4[0-2])$/;
let gate = null; // בשער יש מקום לרכב אחד: מי שהגיע ראשון עובר, והשני מחכה לפניו
function gateTurn(V, c, v) {
  const d = Math.hypot(v.x - GATE.x, v.z - GATE.z), to = (GATE.x - v.x) * Math.sin(v.heading) - (GATE.z - v.z) * Math.cos(v.heading) > 0;
  if (gate) { const g = V.get(gate); if (!g || !cars.some((q) => q.vid === gate) || Math.hypot(g.x - GATE.x, g.z - GATE.z) > 40) gate = null; }
  if (gate === c.vid) { if (!to && d > 25) gate = null; return true; }
  if (!to || d > 33) return true; if (!gate) { gate = c.vid; return true; } return d < 21;
}
let cars = [], wait = 0, acc = 0, gone = false;

function oncoming(ctx, v) { // יוסף נוהג ובא ממול, קרוב לדרך
  const P = ctx.api('player'); if (!P.vehicle || !P.vehicle()) return false; const q = P.position(), dx = q.x - v.x, dz = q.z - v.z, f = dx * Math.sin(v.heading) - dz * Math.cos(v.heading), r = Math.abs(dx * Math.cos(v.heading) + dz * Math.sin(v.heading));
  return Math.cos(q.heading - v.heading) < 0.5 && f > -5 && f < 60 && r < 28; // גם מעבר לעיקול
}
const slowAt = (s, L) => L.slow.some(([a, b]) => s > a && s < b);
function clearAhead(ctx, V, v, me) { // כמה מטרים פנויים לפני הרכב
  const sn = Math.sin(v.heading), cs = Math.cos(v.heading); let free = 99;
  const look = (x, z, half) => { const dx = x - v.x, dz = z - v.z, f = dx * sn - dz * cs, r = Math.abs(dx * cs + dz * sn); if (f > 0 && f < 24 && r < 1.5 + half) free = Math.min(free, f - 2.4 - half); };
  const p = ctx.api('player'), q = p.position(), mine = p.vehicle && p.vehicle(); look(q.x, q.z, mine ? 1.2 : 0.4);
  const last = !mine && p.lastVehicle && p.lastVehicle(), lv = last && V.get(last); if (lv && lv.id !== me) look(lv.x, lv.z, 1.2);
  for (const c of cars) if (c.vid !== me) { const o = V.get(c.vid); if (o) look(o.x, o.z, Math.cos(o.heading - v.heading) > 0 ? 1.2 : -0.4); } // מי שבא ממול נשאר בנתיב שלו
  return free;
}
function put(ctx, V, p) {
  const i = cars.length; let s = ((i + 0.35) * LOOP.len) / CARS.length;
  for (let k = 0; k < 40; k++, s += 25) { const q = pointAlong(LOOP.pts, s % LOOP.len); if (Math.hypot(q.x - p.x, q.z - p.z) > 130 && !cars.some((c) => { const o = V.get(c.vid); return o && Math.hypot(o.x - q.x, o.z - q.z) < 60; })) { const [type, color, speed] = CARS[i], vid = V.spawn(type, { x: q.x, z: q.z, heading: q.heading }, { driver: 'ai', color }); if (vid) cars.push({ vid, speed, line: LOOP, drv: createDriver(LOOP.pts, { speed, startS: s % LOOP.len }) }); return; } }
}
const nearS = (L, s0, v) => { let b = s0, bd = 1e9; for (let s = Math.max(0, s0 - 30); s < s0 + 30; s += 1.5) { const q = pointAlong(L.pts, s), d = Math.hypot(q.x - v.x, q.z - v.z); if (d < bd) { bd = d; b = s; } } return b; };
function drive(ctx, V, dt, p) {
  cars = cars.filter((c) => { const v = V.get(c.vid); return v && v.driver === 'ai'; }); // השחקן לקח אותו, או שנהרס: כבר לא שלנו
  for (const c of cars) {
    const v = V.get(c.vid); let s = c.drv.progress();
    const L = oncoming(ctx, v) ? AWAY : LOOP; if (L !== c.line) { s = nearS(L, (s / c.line.len) * L.len, v); c.line = L; c.drv = createDriver(L.pts, { speed: c.speed, startS: s }); }
    if (s > L.len + OVER * 0.4) { s -= L.len; c.drv = createDriver(L.pts, { speed: c.speed, startS: s }); }
    const free = gateTurn(V, c, v) ? clearAhead(ctx, V, v, c.vid) : 0, want = Math.min(slowAt(s, L) ? 3.4 : L === AWAY ? Math.min(5, c.speed) : c.speed, Math.max(0, (free - 2.5) * 0.8)), out = c.drv.control(v, dt, want);
    if (want < 0.6) { out.controls.throttle = 0; out.controls.brake = 1; }
    V.setControls(c.vid, out.controls); if (out.teleport && Math.hypot(v.x - p.x, v.z - p.z) > 70) V.teleport(c.vid, out.teleport);
  }
}
const unload = (ctx) => { const V = ctx.api('vehicles'); for (const c of cars) { const v = V.get(c.vid); if (v && v.driver === 'ai') V.despawn(c.vid); } cars = []; wait = 0; };

// ---------- התושבים ----------
const at = (deg, r) => { const a = (deg * Math.PI) / 180; return { x: VILLAGE.x + Math.sin(a) * r, z: VILLAGE.z - Math.cos(a) * r }; };
const WHO = [ // [כיוון מהעץ, מרחק, לאן מסתכלים (כיוון), מי]
  [318, 21, 80, 'man'], [321.5, 20.4, 262, 'old'], [285, 24, 100, 'man'], [12, 23, 190, 'teen'], [15, 22, 230, 'kid'], [230, 19, 60, 'kid'], [226, 20.4, 40, 'kid'], [118, 22, 300, 'man'],
];
let folk = null, night = 0, clock = 0;
function people(ctx) {
  const list = WHO.map(([deg, r, look, kind], i) => { const p = at(deg, r); return { x: p.x, z: p.z, y: groundY(ctx, p.x, p.z), yaw: Math.PI - (look * Math.PI) / 180, L: makeLook(8600 + i * 7919, false, kind) }; });
  const G = sceneGroup(ctx, 'st8-folk'), men = createStanders(list, 'st8-folk'); G.add(men.group); return { G, men };
}
const home = () => { if (!folk) return; folk.men.dispose(); folk.G.removeFromParent(); folk = null; };

// בכל צעד, כל זמן שהשחקן באזור (ch8_north.js)
export function lifeTick(ctx, dt) {
  const V = ctx.api('vehicles'), M = ctx.api('missions'), p = ctx.api('player').position(), flag = (f) => M.flag(f);
  if ((acc += dt) > 0.4) {
    acc = 0; const a = M.active(); gone = !!a && BUSY.test(a.id); const h = ctx.clock.tod; night = h > 18.5 || h < 6 ? 1 : 0;
    const out = !gone && flag('village_lit') && h > 6.5 && h < 21; if (out && !folk) folk = people(ctx); else if (!out && folk) home();
    if (gone || !flag('north_bell')) { if (cars.length) unload(ctx); }
    else if (cars.length < (ctx.settings.get('quality') === 'low' ? 2 : 3) && (wait += 0.4) > 1.2) { wait = 0; put(ctx, V, p); }
  }
  if (cars.length) drive(ctx, V, dt, p);
}
export function lifeFrame(ctx, dt) { if (!folk) return; clock += dt; const c = ctx.api('render').camera().position, near = Math.hypot(c.x - VILLAGE.x, c.z - VILLAGE.z) < 160; folk.men.group.visible = near; if (near) folk.men.frame(night, clock, c); }
export function lifeDrop(ctx) { if (cars.length) unload(ctx); home(); }
export const lifeInfo = (V) => ({ len: LOOP.len, cars: cars.map((c) => { const v = V.get(c.vid); return v && { vid: c.vid, x: v.x, z: v.z, h: v.heading, v: v.speed, s: c.drv.progress() }; }), folk: folk ? WHO.length : 0 });
