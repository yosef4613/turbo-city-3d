// היכל התערוכות (מכונה 63) — הלוגיקה. פונקציות טהורות: מצב + קלט + זמן → מצב חדש. בלי three, בלי קנבס, בלי שעון פנימי.
// התוצאות (out) כמו ב-civic_build.effects: {type:'action', id} · {type:'say', text} · {type:'money', amount} · {type:'sound', id} · {type:'show', view}
import { THEMES, HOST, BOOTHS, MEGA_WINK, PRIZE, SPEC, CAFE, PEOPLE_LINES, TECH } from './expo_text.js';
import { STAGE } from './expo_data.js';
import { mkInfo } from '../../vehicles/specs.js';
import { FOODS, MEALS } from '../mall/plan.js';

export const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
const ease = (k) => { k = clamp(k); return k * k * (3 - 2 * k); };
const TAU = Math.PI * 2, num = (v, d) => (Number.isFinite(v) ? v : d);
const res = (s, ...out) => ({ s, out });
const act = (id, value) => ({ type: 'action', id, value });

/* ===================== התערוכה של היום ===================== */
export const themeOf = (day, force = null) => (Number.isInteger(force) && force >= 0 && force < THEMES.length ? force : ((Math.floor(num(day, 1)) - 1) % THEMES.length + THEMES.length) % THEMES.length);

/* ===================== מפרט והשוואה — הכול מנתוני המשחק (specs.js, ומחירים מקטלוג הכלכלה) ===================== */
export function specOf(id, catalog = []) {
  const i = mkInfo(id); if (!i) return null;
  const sale = catalog.find((v) => v.id === i.id || v.q === i.q);
  return {
    id: i.id, name: i.name, form: i.form || null, kw: i.power, hp: Math.round(i.power * 1.36), kmh: Math.round(i.vmax * 3.6), kg: i.mass, seats: i.seats,
    drive: i.drive, gears: i.gears, ev: !!i.ev && i.id !== 'bicycle', pedal: i.id === 'bicycle', len: i.d.L, wid: i.d.W, hei: i.d.H, wb: i.d.wb,
    price: sale && sale.price > 0 ? sale.price : null, ptw: (i.power * 1000) / i.mass,
  };
}
const m2 = (v) => (Math.round(v * 100) / 100).toFixed(2);
const fmt = (n) => Math.round(n).toLocaleString('en-US');
export function specRows(id, catalog) {
  const s = specOf(id, catalog);
  return [
    [SPEC.power, s.pedal ? SPEC.pedal : `${s.hp} ${SPEC.hp}`],
    [SPEC.vmax, `${s.kmh} ${SPEC.kmh}`],
    [SPEC.mass, `${fmt(s.kg)} ${SPEC.kg}`],
    [SPEC.seats, String(s.seats)],
    [SPEC.drive, SPEC.drives[s.drive]],
    [SPEC.gears, s.ev ? SPEC.ev : s.gears === 1 ? 'אוטומטית' : `${s.gears} הילוכים`],
    [SPEC.size, `${m2(s.len)} × ${m2(s.wid)} ${SPEC.m}`],
    [SPEC.price, s.price ? `₪${fmt(s.price)}` : SPEC.notSold],
  ];
}
/** mine — מזהה הדגם של השחקן (vehicles.get(player.vehicle()).type); אין רכב → הטנדר הישן של זאב */
export function compare(id, mine, catalog) {
  const a = specOf(id, catalog), b = specOf(mine, catalog) || specOf('pickup_old', catalog);
  const row = (key, label, va, vb, show, better) => ({ key, label, a: show(va), b: show(vb), win: Math.abs(va - vb) < 1e-9 ? 0 : (va > vb) === (better > 0) ? 1 : -1 });
  const rows = [
    row('kmh', SPEC.vmax, a.kmh, b.kmh, (v) => `${v} ${SPEC.kmh}`, 1),
    row('hp', SPEC.power, a.hp, b.hp, (v) => `${v} ${SPEC.hp}`, 1),
    row('ptw', 'כוח לטון', a.ptw * 1.36, b.ptw * 1.36, (v) => `${Math.round(v)} ${SPEC.hp}`, 1),
    row('kg', SPEC.mass, a.kg, b.kg, (v) => `${fmt(v)} ${SPEC.kg}`, -1),
    row('seats', SPEC.seats, a.seats, b.seats, String, 1),
    row('len', 'אורך', a.len, b.len, (v) => `${m2(v)} ${SPEC.m}`, -1),
  ];
  return { a, b, rows, verdict: verdict(a, b) };
}
function verdict(a, b) {
  if (a.id === b.id) return 'זה בדיוק הדגם שלך. בחרת טוב, או שלא בחרת.';
  const d = a.kmh - b.kmh;
  if (d > 30) return `מהיר משלך ב-${d} קמ״ש. רק על הנייר, עד שתקנה.`;
  if (d < -30) return `שלך מהיר ממנו ב-${-d} קמ״ש. תגיד תודה לשלך.`;
  if (a.seats > b.seats) return `יש בו ${a.seats} מקומות, ובשלך ${b.seats}.`;
  return 'קרובים מאוד. ההבדל האמיתי הוא בנהג.';
}

/* ===================== בחינה מקרוב: מצלמה ודלתות =====================
   צירי הרכב (כמו mesh_car): x ימינה מהנהג, y למעלה, החרטום ב-‎-z. az = 0 — מול החרטום, π/2 — מצד +x */
export const STATIONS = ['orbit', 'front', 'wheel', 'interior', 'rear'];
export function carDims(id) { const i = mkInfo(id); return { len: i.len, wid: i.w, hei: i.h, r: i.r, zF: i.zF, zR: i.zR, form: i.form || null, door: hasDoor(id) }; }
/** רק מכוניות (לא דו־גלגלי, לא טרקטורון, לא משאית ואוטובוס) מקבלות דלת קדמית נפתחת. אין מכסה מנוע נפתח בשום דגם */
export function hasDoor(id) { const i = mkInfo(id); return !!i && i.kind === 'car' && !i.form; }
const fit = (d) => Math.max(d.len, d.wid * 1.9, d.hei * 2.2);
export function stationGoal(d, name) {
  const F = fit(d);
  switch (name) {
    case 'front': return { az: 0.32, el: 0.16, dist: F * 0.95 + 1, tx: 0, ty: d.hei * 0.45, tz: -d.len * 0.2 };
    case 'wheel': return { az: -Math.PI / 2 + 0.28, el: 0.1, dist: d.r * 3.4 + 0.5, tx: -(d.wid / 2), ty: d.r, tz: d.zF };
    case 'interior': return { az: -Math.PI / 2, el: 0.42, dist: 1.5 + (d.form ? 0.3 : 0), tx: -(d.wid / 2) * 0.4, ty: d.form ? d.hei * 0.6 : d.hei * 0.58, tz: d.form ? 0 : -d.len * 0.03 };
    case 'rear': return { az: Math.PI - 0.34, el: 0.2, dist: F * 0.95 + 1, tx: 0, ty: d.hei * 0.45, tz: d.len * 0.2 };
    default: return { az: 0.75, el: 0.24, dist: F * 1.15 + 1.4, tx: 0, ty: d.hei * 0.42, tz: 0 };
  }
}
/** המרחק המזערי מהמטרה בכיוון (az, el) כדי שהעין תישאר מחוץ לתיבת הרכב (עם מרווח) */
export function minDist(d, g) {
  const c = Math.cos(g.el), dir = [Math.sin(g.az) * c, Math.sin(g.el), -Math.cos(g.az) * c], t = [g.tx, g.ty, g.tz];
  const lo = [-d.wid / 2 - 0.22, -0.2, -d.len / 2 - 0.22], hi = [d.wid / 2 + 0.22, d.hei + 0.22, d.len / 2 + 0.22];
  let exit = Infinity;
  for (let k = 0; k < 3; k++) if (Math.abs(dir[k]) > 1e-9) exit = Math.min(exit, (((dir[k] > 0 ? hi[k] : lo[k]) - t[k]) / dir[k]));
  return Math.max(0.4, Number.isFinite(exit) ? exit : 0.4);
}
const lerpA = (a, b, k) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return a + d * k; };
export function camInit(id, name = 'orbit') { const dims = carDims(id); return { id, dims, station: name, ...stationGoal(dims, name), goal: null, zoom: 1, door: 0, doorWant: false }; }
export function camStation(s, name) { return STATIONS.includes(name) ? { ...s, station: name, goal: stationGoal(s.dims, name), zoom: 1, doorWant: name === 'interior' && s.dims.door ? true : s.doorWant } : s; }
export function camDoor(s, want) { return s.dims.door ? { ...s, doorWant: want == null ? !s.doorWant : !!want } : s; }
/** input: {yaw: ‎-1..1, pitch: ‎-1..1, zoom: ‎-1..1 (חיובי = קרוב)} */
export function camStep(s0, input = {}, dt = 1 / 60) {
  let s = { ...s0 };
  const manual = input.yaw || input.pitch;
  if (manual) { s.goal = null; if (s.station !== 'orbit') s.station = 'orbit'; s.az = s.az + (input.yaw || 0) * 1.7 * dt; s.el = clamp(s.el + (input.pitch || 0) * 0.9 * dt, 0.02, 1.1); s.tx *= 1 - clamp(dt * 3); s.tz *= 1 - clamp(dt * 3); }
  else if (s.goal) {
    const k = 1 - Math.exp(-dt * 5), g = s.goal;
    s.az = lerpA(s.az, g.az, k); for (const f of ['el', 'dist', 'tx', 'ty', 'tz']) s[f] += (g[f] - s[f]) * k;
    if (Math.abs(lerpA(s.az, g.az, 1) - s.az) < 0.002 && Math.abs(s.dist - g.dist) < 0.005) s = { ...s, ...g, goal: null };
  }
  if (input.zoom) s.zoom = clamp(s.zoom * (1 - input.zoom * 1.2 * dt), 0.6, 1.7);
  s.door = clamp(s.door + (s.doorWant ? 1 : -1) * dt / 0.8);
  return s;
}
export function camPose(s) {
  const dist = clamp(s.dist * s.zoom, minDist(s.dims, s), fit(s.dims) * 2.2 + 3), c = Math.cos(s.el);
  return { eye: [s.tx + Math.sin(s.az) * c * dist, Math.max(0.25, s.ty + Math.sin(s.el) * dist), s.tz - Math.cos(s.az) * c * dist], look: [s.tx, s.ty, s.tz], dist, door: ease(s.door) };
}

/* ===================== הבמה המסתובבת ===================== */
export const SWAP_T = 1.6;
export const stageInit = (v) => ({ pick: Number.isInteger(v?.pick) && v.pick >= 0 && v.pick <= 8 ? v.pick : 0, from: null, at: null });
export const stageSave = (s) => ({ pick: s.pick });
export function stageSelect(s, pick, t) {
  if (!Number.isInteger(pick) || pick < 0 || pick > 8 || pick === s.pick || (s.at !== null && t - s.at < SWAP_T)) return res(s);
  return res({ pick, from: s.pick, at: t }, act('stage', pick), { type: 'sound', id: 'turntable' });
}
/** {angle, car: מי נראה עכשיו, scale: 0..1 (יורד ועולה בהחלפה), busy} */
export function stagePose(s, t) {
  const k = s.at === null ? 1 : clamp((t - s.at) / SWAP_T);
  return { angle: (t * STAGE.spin) % TAU, car: k < 0.5 ? s.from : s.pick, drop: k >= 1 ? 0 : Math.sin(Math.PI * k), busy: k < 1 };
}
export const hostLine = (theme, i) => HOST[theme][((i % HOST[theme].length) + HOST[theme].length) % HOST[theme].length];

/* ===================== מנוע V8 בחתך =====================
   90°, גל ארכובה עם ארבעה פינים (0, 90, 270, 180) וסדר הצתה 1-8-4-3-6-5-7-2. גלילים 1,3,5,7 בשורה אחת, 2,4,6,8 בשנייה,
   כל זוג (1,2)(3,4)(5,6)(7,8) על פין משותף. θ — זווית הארכובה במעלות (מחזור שלם = 720). */
export const ENGINE = { r: 0.044, rod: 0.15, bank: 45, order: [1, 8, 4, 3, 6, 5, 7, 2], pins: [0, 90, 270, 180], rpm: [0, 4, 12, 40] };
const D2R = Math.PI / 180, mod = (a, n) => ((a % n) + n) % n;
export const bankOf = (c) => (c % 2 ? ENGINE.bank : -ENGINE.bank);
export const pinOf = (c) => ENGINE.pins[Math.floor((c - 1) / 2)];
export const fireAt = (c) => mod(bankOf(1) - pinOf(1) + 90 * ENGINE.order.indexOf(c), 720);
export const STROKES = ['power', 'exhaust', 'intake', 'compression'];
/** s — מרחק ראש הטלטל ממרכז הגל לאורך הגליל; up — 0 בתחתית, 1 בנקודה העליונה */
export function cylinder(c, theta) {
  const { r, rod } = ENGINE, a = (theta + pinOf(c) - bankOf(c)) * D2R, s = r * Math.cos(a) + Math.sqrt(rod * rod - (r * Math.sin(a)) ** 2);
  const phase = mod(theta - fireAt(c), 720), k = Math.floor(phase / 180), stroke = STROKES[k], f = (phase % 180) / 180;
  const lift = Math.sin(Math.PI * f);
  return { c, s, up: (s - (rod - r)) / (2 * r), phase, stroke, intake: stroke === 'intake' ? lift : 0, exhaust: stroke === 'exhaust' ? lift : 0, spark: phase < 30 ? 1 - phase / 30 : 0, pin: (theta + pinOf(c)) * D2R };
}
export const engineInit = () => ({ speed: 0, rpm: 0, theta: 0 });
export function engineCycle(s) { const speed = (s.speed + 1) % ENGINE.rpm.length; return res({ ...s, speed }, act('engine', speed), { type: 'say', text: TECH.engine.title + ' · ' + TECH.engine.speeds[speed] }); }
export function engineStep(s, dt) { const rpm = s.rpm + (ENGINE.rpm[s.speed] - s.rpm) * clamp(dt * 2.5); return { ...s, rpm, theta: mod(s.theta + rpm * 6 * dt, 720) }; }

/* ===================== תיבת הילוכים =====================
   גל ראשי → גל ביניים (22:33) → חמישה זוגות במגע קבוע עם אותו מרחק צירים (סכום שיניים 55), רביעי ישיר, ואחורי דרך גלגל מתווך */
export const GEARS = {
  drive: [22, 33],
  pairs: { 1: [16, 39], 2: [23, 32], 3: [29, 26], 5: [36, 19], R: [15, 36] },
  order: ['N', '1', '2', '3', '4', '5', 'R'],
};
export const ratioOf = (g) => { if (g === 'N') return 0; if (g === '4') return 1; const [a, b] = GEARS.pairs[g]; return (g === 'R' ? -1 : 1) * (GEARS.drive[1] / GEARS.drive[0]) * (b / a); };
export const SHIFT = { clutch: 0.35, slide: 0.55, release: 0.4 };
export const SHIFT_T = SHIFT.clutch + SHIFT.slide + SHIFT.release;
export const gearInit = () => ({ gear: 'N', from: 'N', at: null, rpmIn: 90, angIn: 0, angOut: 0 });
export function gearShift(s, to, t) {
  const gear = to ?? GEARS.order[(GEARS.order.indexOf(s.gear) + 1) % GEARS.order.length];
  if (!GEARS.order.includes(gear) || gear === s.gear || (s.at !== null && t - s.at < SHIFT_T)) return res(s);
  return res({ ...s, from: s.gear, gear, at: t }, act('gearbox', gear), { type: 'sound', id: 'shift' });
}
export function gearPose(s, t) {
  const e = s.at === null ? SHIFT_T : clamp(t - s.at, 0, SHIFT_T);
  const clutch = e < SHIFT.clutch ? ease(e / SHIFT.clutch) : e < SHIFT.clutch + SHIFT.slide ? 1 : 1 - ease((e - SHIFT.clutch - SHIFT.slide) / SHIFT.release);
  const slide = ease((e - SHIFT.clutch) / SHIFT.slide);
  const engaged = slide < 0.5 ? s.from : s.gear;
  return { clutch, slide, engaged, lever: s.gear, ratio: ratioOf(engaged), counter: -GEARS.drive[0] / GEARS.drive[1] };
}
export function gearStep(s, t, dt) {
  const p = gearPose(s, t), w = (s.rpmIn / 60) * TAU, out = p.ratio ? w / p.ratio : 0;
  return { ...s, angIn: mod(s.angIn + w * dt, TAU * 64), angOut: mod(s.angOut + out * (1 - p.clutch) * dt, TAU * 64) };
}

/* ===================== קפיץ ובולם (רבע רכב) ===================== */
export const SUSP = { modes: { good: 0.38, worn: 0.05, stiff: 0.95 }, hz: 1.5, travel: 0.11, speed: 1.6, bumpEvery: 3.6, bumpLen: 0.55, bumpH: 0.075 };
export const bumpAt = (x) => { const u = mod(x, SUSP.bumpEvery); return u < SUSP.bumpLen ? SUSP.bumpH * (1 - Math.cos((u / SUSP.bumpLen) * TAU)) / 2 : 0; };
export const suspInit = () => ({ mode: 'good', t: 0, y: 0, v: 0 });
export function suspCycle(s) { const keys = Object.keys(SUSP.modes), mode = keys[(keys.indexOf(s.mode) + 1) % keys.length]; return res({ ...s, mode }, act('suspension', mode), { type: 'say', text: TECH.suspension.modes[mode] }); }
export function suspStep(s0, dt) {
  const s = { ...s0 }, w = TAU * SUSP.hz, z = SUSP.modes[s.mode], h = 1 / 240;
  let left = clamp(dt, 0, 0.1);
  while (left > 1e-9) {
    const d = Math.min(h, left); left -= d;
    const road = bumpAt(s.t * SUSP.speed), rv = (bumpAt((s.t + d) * SUSP.speed) - road) / d;
    s.v += (-w * w * (s.y - road) - 2 * z * w * (s.v - rv)) * d; s.y += s.v * d; s.t += d;
    if (s.y - road > SUSP.travel) { s.y = road + SUSP.travel; s.v = rv; } else if (s.y - road < -SUSP.travel) { s.y = road - SUSP.travel; s.v = rv; }
  }
  return s;
}
/** body — גובה המרכב, wheel — גובה הגלגל (הכביש), spring — אורך הקפיץ ביחס למנוחה */
export const suspPose = (s) => { const road = bumpAt(s.t * SUSP.speed); return { road, body: s.y, wheel: road, spring: s.y - road, phase: mod(s.t * SUSP.speed, SUSP.bumpEvery) }; };

/* ===================== שלדה: היגוי ודיפרנציאל ===================== */
export const CHASSIS = { wb: 2.8, track: 1.58, lock: 0.5 };
export const chassisInit = () => ({ dir: 0, steer: 0, roll: [0, 0, 0, 0] });
export function chassisCycle(s) { const dir = [0, 1, 0, -1], k = ((s.k || 0) + 1) % 4; return res({ ...s, k, dir: dir[k] }, act('chassis', dir[k])); }
/** אקרמן: cot(חיצוני) − cot(פנימי) = track / wb. steer חיובי = ימינה. מחזיר [שמאל, ימין] */
export function ackermann(steer) {
  if (Math.abs(steer) < 1e-4) return [0, 0];
  const R = CHASSIS.wb / Math.tan(Math.abs(steer)), inner = Math.atan(CHASSIS.wb / (R - CHASSIS.track / 2)), outer = Math.atan(CHASSIS.wb / (R + CHASSIS.track / 2));
  return steer > 0 ? [outer, inner] : [-inner, -outer];
}
/** מהירות כל אחד מהגלגלים האחוריים ביחס לממוצע [שמאל, ימין] */
export function diffSpeeds(steer) {
  if (Math.abs(steer) < 1e-4) return [1, 1];
  const R = CHASSIS.wb / Math.tan(Math.abs(steer)), o = 1 + CHASSIS.track / (2 * R), i = 1 - CHASSIS.track / (2 * R);
  return steer > 0 ? [o, i] : [i, o];
}
export function chassisStep(s, dt, w = 2.2) {
  const steer = s.steer + clamp(s.dir * CHASSIS.lock - s.steer, -0.8 * dt, 0.8 * dt), [l, r] = diffSpeeds(steer);
  const [a, b, c, d] = s.roll;
  return { ...s, steer, roll: [a + w * dt, b + w * dt, c + w * l * dt, d + w * r * dt] };
}

/* ===================== עלונים ופרס ===================== */
export const leafletInit = (v) => ({ got: [...new Set((v?.got || []).filter((i) => Number.isInteger(i) && i >= 0 && i < BOOTHS.length))], paid: !!v?.paid });
export const leafletSave = (s) => ({ got: s.got, paid: s.paid });
export function takeLeaflet(s0, i) {
  if (!BOOTHS[i]) return res(s0);
  const s = { got: s0.got.includes(i) ? s0.got : [...s0.got, i], paid: s0.paid }, out = [{ type: 'show', view: 'leaflet', booth: i }];
  if (s.got.length > s0.got.length) out.push(act('leaflet', i), { type: 'sound', id: 'paper' });
  if (s.got.length === BOOTHS.length && !s.paid) { s.paid = true; out.push({ type: 'money', amount: PRIZE.money, why: 'leaflets' }, { type: 'say', text: PRIZE.text }, act('all_leaflets')); }
  return res(s, ...out);
}
/** שורה של איש המכירות. מגה־מוטורס (1): השורה השנייה היא הקריצה לפי הפרק. prog — missions.progress() */
export function sellerLine(i, n, prog) {
  const B = BOOTHS[i];
  if (i === 1 && n % 2 === 1) {
    const done = (prog?.done || []), after = !!prog?.flags?.story_complete || done.includes('m30');
    return MEGA_WINK[after ? 'after' : clamp(Math.floor(num(prog?.chapter, 1)), 1, 6)];
  }
  return B.lines[n % B.lines.length];
}

/* ===================== קפה טורבו — התפריט והמחירים כמו בקניון (mall/plan.js) ===================== */
export const CAFE_MENU = FOODS.find((f) => f.id === 'cafe').items.map(([name, price]) => ({ name, price, meal: MEALS.has(name) }));
export function cafeBuy(i, money) {
  const it = CAFE_MENU[i];
  if (!it) return { ok: false, out: [] };
  if (money < it.price) return { ok: false, out: [{ type: 'say', text: `אין מספיק כסף — ${it.name} עולה ₪${it.price}` }] };
  return { ok: true, price: it.price, out: [act('cafe', i), { type: 'sound', id: it.meal ? 'eat' : 'coin' }, { type: 'say', text: CAFE.yum[i % CAFE.yum.length] }] };
}

/* ===================== אנשים ===================== */
export const personLines = (id) => (id.startsWith('seller_') ? BOOTHS[+id.slice(7) - 1]?.lines : PEOPLE_LINES[id]) || [];
/** {act, yaw: סטייה מהכיוון הבסיסי, arm: 0..1} — תנועה קטנה לכל אדם, לפי הזמן */
export function personPose(id, t) {
  const h = [...id].reduce((a, c) => a + c.charCodeAt(0), 0), u = mod(t + (h % 17), 12);
  if (id === 'host') return u < 5 ? { act: 'point', yaw: 0.6, arm: ease(u / 0.6) * (1 - ease((u - 4.4) / 0.6)) } : { act: 'talk', yaw: -0.2, arm: 0.3 };
  if (id === 'photographer') return u < 7 ? { act: 'aim', yaw: Math.sin(h + Math.floor((t + h % 17) / 12)) * 0.5, arm: 1 } : { act: 'look', yaw: 0, arm: 0.2 };
  if (id === 'mechanic') return { act: u < 8 ? 'work' : 'stand', yaw: 0, arm: u < 8 ? 0.5 + 0.5 * Math.sin(t * 5) : 0 };
  if (id === 'kid') return { act: u < 6 ? 'point' : 'stand', yaw: u < 6 ? 0.3 : -0.4, arm: u < 6 ? 1 : 0 };
  return { act: u < 4 ? 'talk' : u < 7 ? 'sort' : 'stand', yaw: Math.sin((t + h) * 0.21) * 0.25, arm: u < 7 ? 0.5 : 0 };
}

/* ===================== שמירה ופקודות מבחוץ ===================== */
export const expoInit = (v) => ({
  day: num(v?.day, null), ticket: !!v?.ticket, leaflets: leafletInit(v?.leaflets), stage: stageInit(v?.stage),
  seen: [...new Set((v?.seen || []).filter((id) => typeof id === 'string' && mkInfo(id)))],
  // לא נשמרים: מתאפסים בכל כניסה
  force: null, host_hidden: false, host: 0, engine: engineInit(), gear: gearInit(), susp: suspInit(), chassis: chassisInit(),
});
export const expoSave = (s) => ({ day: s.day, ticket: s.ticket, leaflets: leafletSave(s.leaflets), stage: stageSave(s.stage), seen: s.seen });
/** בכניסה וכשמתחלף יום: תערוכה חדשה → הבמה חוזרת לרכב הדגל */
export function expoDay(s, day) { return s.day === day ? s : { ...s, day, stage: stageInit() }; }
export const themeNow = (s) => themeOf(s.day ?? 1, s.force);
export function expoCommand(s0, id, v, t = 0) {
  const s = { ...s0 };
  if (id === 'theme') { s.force = Number.isInteger(v) && v >= 0 && v < THEMES.length ? v : null; s.stage = stageInit(); }
  else if (id === 'stage') { const r = stageSelect(s.stage, v, t); s.stage = r.s; return res(s, ...r.out); }
  else if (id === 'host_hidden') s.host_hidden = !!v;
  else return res(s0);
  return res(s);
}
export function seeCar(s, id) { return s.seen.includes(id) ? res(s) : res({ ...s, seen: [...s.seen, id] }, act('inspect', id)); }
