// מוזיאון המדע — המודלים של התצוגות, כרטיס החוקר ושמירה. קוד טהור: בלי three ובלי api, הזמן הוא פרמטר.
// לכל תצוגה: init() → s · act(s, op, arg) → {s, say?, sound?} · step(s, dt) → s · pose(s) → מה הבונה מציב · done(s) → הגיע לתוצאה.
// אף פונקציה לא משנה את המצב שקיבלה. s.flags — מה שהשחקן כבר גילה (נשמר).
import { EXHIBITS, EXHIBIT_IDS, PLANETS, STROKES, CARD, PRISM_NAMES } from './museum_text.js';
import { CENTER, RADIUS, OPENINGS } from './museum_data.js';

export const G = 9.81, TAU = Math.PI * 2;
export const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const approach = (x, to, d) => (x < to ? Math.min(to, x + d) : Math.max(to, x - d));
const flag = (s, ...k) => (k.every((q) => s.flags[q]) ? s : { ...s, flags: { ...s.flags, ...Object.fromEntries(k.map((q) => [q, true])) } });

/* ===================== 1. מנופים =====================
   קורה באורך 6 מ'. x נמדד מאמצע הקורה, חיובי לצד של "אתה". f — מקום המשען. θ חיובי = הצד שלך יורד (הארגז עולה). */
export const LEVER = { half: 3, loadX: -2.8, youX: 2.8, crateKg: 60, pivotH: 0.8, fMin: -2, fMax: 2, step: 0.2, kgMin: 10, kgMax: 80, kgStep: 10, beamKg: 0 };
export const leverTorque = (f, you, crate = LEVER.crateKg, beam = LEVER.beamKg) => G * (you * (LEVER.youX - f) + crate * (LEVER.loadX - f) + beam * (0 - f));
/** גבולות הזווית: קצה הקורה נוגע ברצפה */
export const leverLimits = (f) => ({ min: -Math.asin(clamp(LEVER.pivotH / (LEVER.half + f))), max: Math.asin(clamp(LEVER.pivotH / (LEVER.half - f))) });
export const levers = {
  init: () => ({ f: 0, kg: 20, th: leverLimits(0).min, w: 0, flags: {} }),
  act(s, op) {
    const L = LEVER, move = (d) => +clamp(s.f + d, L.fMin, L.fMax).toFixed(2);
    if (op === 'toCrate') return { s: { ...s, f: move(-L.step) }, sound: 'slide' };
    if (op === 'away') return { s: { ...s, f: move(L.step) }, sound: 'slide' };
    if (op === 'add') return { s: { ...s, kg: clamp(s.kg + L.kgStep, L.kgMin, L.kgMax) }, sound: 'thud' };
    if (op === 'remove') return { s: { ...s, kg: clamp(s.kg - L.kgStep, L.kgMin, L.kgMax) }, sound: 'thud' };
    return { s };
  },
  step(s, dt) {
    const L = LEVER, lim = leverLimits(s.f), tau = leverTorque(s.f, s.kg);
    let { th, w } = s;
    const I = s.kg * (L.youX - s.f) ** 2 + L.crateKg * (L.loadX - s.f) ** 2 + 20;
    for (let left = dt; left > 1e-9; left -= 1 / 120) {
      const h = Math.min(left, 1 / 120), bal = Math.abs(tau) < 1;          // בשיווי משקל הקורה חוזרת לאט לאופק
      const acc = (tau * Math.cos(th) - (bal ? I * 6 * Math.sin(th) : 0)) / I - 2.2 * w;
      w += acc * h; th += w * h;
      if (th > lim.max) { th = lim.max; w = w > 0.25 ? -w * 0.2 : 0; }
      if (th < lim.min) { th = lim.min; w = w < -0.25 ? -w * 0.2 : 0; }
    }
    let n = { ...s, th, w };
    if (s.kg < L.crateKg && tau > 1 && th > lim.max - 0.01) n = flag(n, 'lifted');
    return n;
  },
  pose(s) {
    const L = LEVER, at = (x) => ({ x: s.f + (x - s.f) * Math.cos(s.th), y: L.pivotH - (x - s.f) * Math.sin(s.th) });
    return { fulcrumX: s.f, angle: s.th, pivot: { x: s.f, y: L.pivotH }, endCrate: at(-L.half), endYou: at(L.half), crate: at(L.loadX), you: at(L.youX), weights: s.kg / L.kgStep, kg: s.kg, lifted: s.th > 0.05,
      momentCrate: L.crateKg * (s.f - L.loadX), momentYou: s.kg * (L.youX - s.f) };
  },
  done: (s) => !!s.flags.lifted,
};

/* ===================== 2. גלגלי שיניים =====================
   מודול אחיד; רדיוס החלוקה = m·N/2; מרחק מרכזים = m(N1+N2)/2. dir — כיוון אל הגלגל הבא (מעלות, 0 = +x של הקיר). */
export const GEAR = { m: 0.052, teeth: [36, 24, 48, 18, 36, 18], dir: [24, -22, 26, -20, 30], colors: ['#f5b700', '#3d7fd1', '#2f9a5a', '#e8e2d2', '#8a5fb0', '#d8432f'], pressure: (20 * Math.PI) / 180, backlash: 0.012 };
export const pitchR = (n) => (GEAR.m * n) / 2;
function gearTrain() {
  const list = [];
  GEAR.teeth.forEach((n, i) => {
    if (!i) { list.push({ i, n, x: 0, y: 0, theta0: 0, r: pitchR(n), sign: 1, ratio: 1, color: GEAR.colors[i] }); return; }
    const p = list[i - 1], phi = (GEAR.dir[i - 1] * Math.PI) / 180, C = pitchR(p.n) + pitchR(n);
    const u = (((phi - p.theta0) * p.n) / TAU % 1 + 1) % 1;                 // איפה השן של המניע מול נקודת המגע
    list.push({ i, n, x: p.x + C * Math.cos(phi), y: p.y + C * Math.sin(phi), theta0: phi + Math.PI - ((0.5 - u) * TAU) / n, r: pitchR(n), sign: -p.sign, ratio: GEAR.teeth[0] / n, color: GEAR.colors[i] });
  });
  const xs = list.flatMap((g) => [g.x - g.r, g.x + g.r]), ys = list.flatMap((g) => [g.y - g.r, g.y + g.r]);
  const cx = (Math.min(...xs) + Math.max(...xs)) / 2, cy = (Math.min(...ys) + Math.max(...ys)) / 2;
  return list.map((g) => ({ ...g, x: g.x - cx, y: g.y - cy }));
}
export const GEARS = gearTrain();
export const gearAngle = (i, drive) => GEARS[i].theta0 + GEARS[i].sign * GEARS[i].ratio * drive;
/** מתאר הגלגל (פרופיל אינוולוטה) סביב (0,0), שן ראשונה בזווית 0. לבונה ולבדיקת החדירה */
export function gearOutline(n, steps = 5) {
  const r = pitchR(n), rb = r * Math.cos(GEAR.pressure), ra = r + GEAR.m, rf = r - 1.25 * GEAR.m;
  const inv = (R) => { const a = Math.acos(clamp(rb / R, -1, 1)); return Math.tan(a) - a; };
  const half = Math.PI / (2 * n) - GEAR.backlash / (2 * r), at = (R) => Math.max(0.002, half + inv(r) - inv(Math.max(R, rb)));
  const pts = [], P = (R, a) => pts.push([R * Math.cos(a), R * Math.sin(a)]);
  for (let k = 0; k < n; k++) {
    const c = (k * TAU) / n, r0 = Math.max(rf, rb);
    P(rf, c - at(r0));
    for (let j = 0; j <= steps; j++) { const R = r0 + ((ra - r0) * j) / steps; P(R, c - at(R)); }
    for (let j = steps; j >= 0; j--) { const R = r0 + ((ra - r0) * j) / steps; P(R, c + at(R)); }
    P(rf, c + at(r0)); P(rf, c + Math.PI / n);
  }
  return pts;
}
const QUARTER = Math.PI / 2;
export const gears = {
  init: () => ({ a: 0, to: 0, motor: false, turned: 0, flags: {} }),
  act(s, op) {
    if (op === 'crank') return { s: { ...s, to: s.to + QUARTER, motor: false }, sound: 'click' };
    if (op === 'back') return { s: { ...s, to: s.to - QUARTER, motor: false }, sound: 'click' };
    if (op === 'motor') return { s: { ...s, motor: !s.motor, to: s.motor ? Math.ceil(s.a / QUARTER - 1e-6) * QUARTER : s.to }, sound: 'motor' };
    if (op === 'reset') return { s: { ...s, a: 0, to: 0, motor: false, turned: 0 } };
    return { s };
  },
  step(s, dt) {
    const a = s.motor ? s.a + 1.2 * dt : approach(s.a, s.to, 2.4 * dt);
    if (a === s.a) return s;
    const turned = s.turned + Math.abs(a - s.a), n = { ...s, a, to: s.motor ? a : s.to, turned };
    return turned >= TAU - 1e-6 ? flag(n, 'turn') : n;
  },
  pose(s) { return { drive: s.a, angles: GEARS.map((g) => gearAngle(g.i, s.a)), turns: GEARS.map((g) => (g.sign * g.ratio * s.a) / TAU), motor: s.motor }; },
  done: (s) => !!s.flags.turn,
};

/* ===================== 3. חשמל =====================
   סוללה 9 וולט. שלוש נורות (18 אום) בטור או במקביל, זמזם (36 אום) במקביל לכולן, ונתיך 3 אמפר. */
export const ELEC = { V: 9, rBatt: 0.5, rBulb: 18, rBuzz: 36, rShort: 0.1, fuseA: 3 };
export function solve(s) {
  const E = ELEC, zero = { I: 0, V: 0, bulbs: [0, 0, 0], power: [0, 0, 0], buzz: 0, short: 0, R: null };
  if (!s.main || !s.fuse) return zero;
  let g = 0; const par = s.mode === 'parallel', closed = s.sw.every(Boolean);
  if (par) s.sw.forEach((on) => { if (on) g += 1 / E.rBulb; }); else if (closed) g += 1 / (3 * E.rBulb);
  if (s.buzzer) g += 1 / E.rBuzz;
  if (s.short) g += 1 / E.rShort;
  if (!g) return zero;
  const R = 1 / g, I = E.V / (E.rBatt + R), V = E.V - I * E.rBatt;
  const bulbs = s.sw.map((on) => (par ? (on ? V / E.rBulb : 0) : closed ? V / (3 * E.rBulb) : 0));
  return { I, V, R, bulbs, power: bulbs.map((i) => i * i * E.rBulb), buzz: s.buzzer ? V / E.rBuzz : 0, short: s.short ? V / E.rShort : 0 };
}
export const P_REF = (ELEC.V ** 2) / ELEC.rBulb;
/** בהירות 0..1 לפי ההספק (שורש — כך העין רואה) */
export const brightness = (p) => clamp(Math.sqrt(p / P_REF));
function elecSettle(s) {
  let n = s;
  if (n.main && n.fuse && solve(n).I > ELEC.fuseA) n = { ...n, fuse: false };
  const lit = solve(n).bulbs.filter((i) => i > 0.01).length, open = n.sw.filter((x) => !x).length;
  if (n.main && n.fuse) {
    if (n.mode === 'series' && lit === 3) n = flag(n, 'seriesLit');
    if (n.mode === 'series' && open && !lit) n = flag(n, 'seriesOut');
    if (n.mode === 'parallel' && open && lit > 0) n = flag(n, 'parallelStay');
  }
  return n;
}
export const electric = {
  init: () => ({ mode: 'series', main: false, sw: [true, true, true], buzzer: false, short: false, fuse: true, t: 0, flags: {} }),
  act(s, op, arg) {
    let n = s;
    if (op === 'main') n = { ...s, main: !s.main };
    else if (op === 'mode') n = { ...s, mode: s.mode === 'series' ? 'parallel' : 'series', sw: [true, true, true] };
    else if (op === 'bulb') { const i = arg >= 0 && arg < 3 ? arg : s.sw.every(Boolean) ? 1 : s.sw.indexOf(false); n = { ...s, sw: s.sw.map((v, k) => (k === i ? !v : v)) }; }
    else if (op === 'buzzer') n = { ...s, buzzer: !s.buzzer };
    else if (op === 'short') n = { ...s, short: !s.short };
    else if (op === 'fuse') n = { ...s, fuse: true };
    else return { s };
    const out = elecSettle(n), blew = n.fuse && !out.fuse;
    return { s: out, sound: blew ? 'fuse' : 'switch', say: blew ? (op === 'fuse' ? EXHIBITS.electric.again : EXHIBITS.electric.blown) : undefined };
  },
  step: (s, dt) => ({ ...s, t: s.t + dt }),
  pose(s) {
    const v = solve(s);
    return { ...v, mode: s.mode, main: s.main, sw: s.sw, fuse: s.fuse, shorted: s.short, bright: v.power.map(brightness), buzzing: v.buzz > 0.05, buzzShake: v.buzz > 0.05 ? Math.sin(s.t * 90) * 0.008 : 0,
      meter: clamp(v.I / ELEC.fuseA), flow: s.t * v.I * 0.6 };   // flow — מרחק שנקודות הזרם עברו על החוטים
  },
  done: (s) => !!(s.flags.seriesOut && s.flags.parallelStay),
};

/* ===================== 4. מים וגלים =====================
   מים רדודים: מהירות הגל קבועה (√(g·עומק)), ולכן אורך הגל = מהירות ÷ תדר. הגל בנקודה x הוא מה שהמשוט עשה לפני x/v שניות. */
export const WATER = { depth: 0.15, len: 5.6, amp: 0.07, fMin: 0.4, fMax: 1.2, fStep: 0.2, corkX: 3.2, wheelR: 0.55, flow: [0, 0.8, 1.4, 2] };
export const WAVE_V = Math.sqrt(G * WATER.depth);
export const waveLength = (f) => WAVE_V / f;
const segAt = (segs, t) => { for (let i = segs.length - 1; i >= 0; i--) if (segs[i].t0 <= t) return segs[i]; return null; };
export function surface(s, x) { const t = s.t - x / WAVE_V, q = segAt(s.segs, t); return q && t >= 0 ? WATER.amp * Math.sin(q.p0 + TAU * q.f * (t - q.t0)) * clamp(t * 2) : 0; }
export const water = {
  init: () => ({ t: 0, f: 0.6, segs: [{ t0: 0, f: 0.6, p0: 0 }], cork: null, corkT: 0, valve: 0, wheel: 0, ww: 0, flags: {} }),
  act(s, op) {
    const W = WATER;
    if (op === 'faster' || op === 'slower') {
      const f = +clamp(s.f + (op === 'faster' ? W.fStep : -W.fStep), W.fMin, W.fMax).toFixed(2);
      if (f === s.f) return { s };
      const q = segAt(s.segs, s.t), p0 = (q.p0 + TAU * q.f * (s.t - q.t0)) % TAU;   // המופע רציף: בלי קפיצה במים
      const old = s.t - W.len / WAVE_V - 1;
      const segs = s.segs.filter((v, i, a) => i === a.length - 1 || a[i + 1].t0 > old).concat({ t0: s.t, f, p0 });
      return { s: { ...s, f, segs }, sound: 'splash' };
    }
    if (op === 'cork') return { s: { ...s, cork: s.cork === null ? W.corkX : null, corkT: 0 }, sound: 'plop' };
    if (op === 'valve') return { s: { ...s, valve: (s.valve + 1) % W.flow.length }, sound: 'water' };
    return { s };
  },
  step(s, dt) {
    const target = (WATER.flow[s.valve] * 0.7) / WATER.wheelR;           // שפת הגלגל קצת לאט מהמים
    const ww = s.ww + (target - s.ww) * clamp(dt * 1.2);
    let n = { ...s, t: s.t + dt, ww: ww < 0.005 && !target ? 0 : ww, wheel: s.wheel + ww * dt };
    if (s.cork !== null && s.t > s.cork / WAVE_V) { n.corkT = s.corkT + dt; if (n.corkT >= 4) n = flag(n, 'cork'); }
    return n;
  },
  pose(s) {
    const N = 57, L = WATER.len;
    return { surface: Array.from({ length: N }, (_, i) => surface(s, (i * L) / (N - 1))), paddle: surface(s, 0), cork: s.cork === null ? null : { x: s.cork, y: surface(s, s.cork) },
      wheel: s.wheel, wheelSpeed: s.ww, lamp: clamp(s.ww / 2.4), valve: s.valve, f: s.f, wavelength: waveLength(s.f), speed: WAVE_V };
  },
  done: (s) => !!s.flags.cork,
};

/* ===================== 5. גשרים =====================
   שלושה דגמים באורך 2.4 מ' עם אותה משאית. load — יחידות משקל. הכפיפה מוגזמת (היחס בין הגשרים נשמר). */
export const BRIDGE = { L: 2.4, rise: 0.55, sag: 0.55, ids: ['beam', 'arch', 'suspension'], stiff: { beam: 1, suspension: 0.45, arch: 0.12 }, cap: { beam: 6, suspension: 8, arch: 10 }, maxLoad: 11, unit: 0.02, stops: [0.2, 0.35, 0.5, 0.65, 0.8], rebuild: 3 };
/** כפיפה במקום x כשהעומס ב-a (קורה על שני סמכים). unit = הכפיפה באמצע הקורה ליחידת משקל באמצע */
export function deflect(id, load, a, x) {
  const L = BRIDGE.L, P = load * BRIDGE.unit, raw = (b, xx) => (b * xx * (L * L - b * b - xx * xx)) / (6 * L);
  const v = x <= a ? raw(L - a, x) : raw(a, L - x);
  return (P * BRIDGE.stiff[id] * v * 48) / L ** 3;
}
/** כוחות: תגובות אנכיות R1,R2, ודחף (קשת, החוצה) או מתיחה (תלוי, פנימה) אופקית H = מומנט באמצע ÷ הגובה */
export function forces(id, load, a) {
  const L = BRIDGE.L, R2 = (load * a) / L, R1 = load - R2, mid = (load * Math.min(a, L - a)) / 2;
  return { R1, R2, H: id === 'arch' ? mid / BRIDGE.rise : id === 'suspension' ? mid / BRIDGE.sag : 0 };
}
export const bridgeA = (s) => BRIDGE.stops[s.stop] * BRIDGE.L;
function bridgeCheck(s) {
  const broke = { ...s.broke }, off = { ...s.off }; let say;
  for (const id of BRIDGE.ids) {
    if (s.load <= BRIDGE.cap[id]) delete off[id];                          // הקלו — המשאית חוזרת
    const spread = id === 'arch' && s.spread && s.load > 0;
    if (broke[id] === undefined && !off[id] && (s.load > BRIDGE.cap[id] || spread)) { broke[id] = 0; say = spread ? EXHIBITS.bridges.fell : EXHIBITS.bridges.broke; }
  }
  let n = { ...s, broke, off };
  if (s.stop === 2 && s.load >= 4 && !s.spread && !Object.keys(broke).length && !Object.keys(off).length) n = flag(n, 'compared');
  return { s: n, say };
}
export const bridges = {
  init: () => ({ load: 0, stop: 2, spread: false, broke: {}, off: {}, flags: {} }),
  act(s, op) {
    let n = s;
    if (op === 'add') n = { ...s, load: Math.min(BRIDGE.maxLoad, s.load + 1) };
    else if (op === 'remove') n = { ...s, load: Math.max(0, s.load - 1) };
    else if (op === 'drive') n = { ...s, stop: (s.stop + 1) % BRIDGE.stops.length };
    else if (op === 'spread') n = { ...s, spread: !s.spread };
    else return { s };
    const c = bridgeCheck(n);
    return { s: c.s, say: c.say, sound: c.say ? 'crack' : 'weight' };
  },
  step(s, dt) {
    if (!Object.keys(s.broke).length) return s;
    const broke = {}, off = { ...s.off }; let spread = s.spread;
    for (const id in s.broke) { const t = s.broke[id] + dt; if (t < BRIDGE.rebuild) broke[id] = t; else { if (s.load > BRIDGE.cap[id]) off[id] = true; if (id === 'arch') spread = false; } }
    return { ...s, broke, off, spread };
  },
  pose(s) {
    const L = BRIDGE.L, a = bridgeA(s);
    return Object.fromEntries(BRIDGE.ids.map((id) => {
      const t = s.broke[id], fall = t === undefined ? 0 : t < BRIDGE.rebuild - 0.8 ? clamp(t * 2.5) ** 2 : clamp((BRIDGE.rebuild - t) / 0.8);
      const load = s.off[id] ? 0 : s.load;
      return [id, { load, truckX: a, fall, gone: !!s.off[id], spread: id === 'arch' && s.spread, cap: BRIDGE.cap[id],
        deck: Array.from({ length: 13 }, (_, i) => { const x = (i * L) / 12; return -(t === undefined ? deflect(id, load, a, x) : deflect(id, BRIDGE.cap[id], a, x) * (1 - fall) + fall * 0.7 * Math.sin((Math.PI * i) / 12)); }),
        sagNow: deflect(id, load, a, a), ...forces(id, load, a) }];
    }));
  },
  done: (s) => !!s.flags.compared,
};

/* ===================== 6. מנוע ארבע־פעימות =====================
   זווית הארכובה במעלות, 0 = הבוכנה למעלה בתחילת היניקה. מחזור = 720. מרחק פין הבוכנה ממרכז הציר: r·cosθ + √(l² − r²·sin²θ). */
export const ENGINE = { r: 0.35, l: 1.15, speed: { slow: 90, normal: 270 }, stepDeg: 90, spark: [350, 385] };
export function pistonX(deg) { const t = (deg * Math.PI) / 180, { r, l } = ENGINE; return r * Math.cos(t) + Math.sqrt(l * l - (r * Math.sin(t)) ** 2); }
export const strokeOf = (deg) => Math.floor((((deg % 720) + 720) % 720) / 180);
const lift = (d, from) => (d > from && d < from + 180 ? Math.sin(((d - from) / 180) * Math.PI) : 0);
export const engine = {
  init: () => ({ a: 0, run: false, slow: false, to: null, seen: [], flags: {} }),
  act(s, op) {
    if (op === 'start') return { s: { ...s, run: !s.run, to: null }, sound: 'engine' };
    if (op === 'slow') return { s: { ...s, slow: !s.slow }, sound: 'click' };
    if (op === 'step') { const d = ENGINE.stepDeg, from = s.to ?? s.a; return { s: { ...s, run: false, to: (Math.floor(from / d + 1e-6) + 1) * d }, sound: 'click' }; }
    return { s };
  },
  step(s, dt) {
    let a = s.a, to = s.to;
    if (s.run) a += (s.slow ? ENGINE.speed.slow : ENGINE.speed.normal) * dt; else if (to !== null) a = approach(a, to, 140 * dt);
    if (a === s.a && to === null) return s;
    let n = { ...s, a, to: to !== null && a >= to ? null : to };
    if (a !== s.a && (to !== null || (s.run && s.slow))) { const k = strokeOf((s.a + a) / 2); if (!n.seen.includes(k)) n.seen = n.seen.concat(k); if (n.seen.length === 4) n = flag(n, 'all'); }
    if (n.to === null && n.a >= 720 * 1000) n.a %= 720;
    return n;
  },
  pose(s) {
    const d = ((s.a % 720) + 720) % 720, t = (d * Math.PI) / 180, { r } = ENGINE, k = strokeOf(d);
    return { crank: t, crankPin: { x: r * Math.sin(t), y: r * Math.cos(t) }, piston: { x: 0, y: pistonX(d) }, cam: t / 2, turns: d / 360,
      intake: lift(d, 0), exhaust: lift(d, 540), spark: d >= ENGINE.spark[0] && d <= ENGINE.spark[1], stroke: k, id: STROKES[k].id, name: STROKES[k].name, say: STROKES[k].say,
      gas: ['#8fd0ff', '#4a86c8', '#ff8a2a', '#8d8d8d'][k], glow: k === 2 ? 1 - (d - 360) / 180 : 0, running: s.run, slow: s.slow };
  },
  done: (s) => !!s.flags.all,
};

/* ===================== 7. אור וצבע =====================
   ערבוב חיבורי. שלושה פנסים ב-x = ‎-0.9, 0, 0.9 במרחק 3 מ' מהמסך, ועמוד במרחק 1 מ' ממנו: כל פנס מטיל צל במקום אחר. */
export const LIGHT = { lamps: [{ id: 'red', x: -0.9, rgb: [255, 0, 0] }, { id: 'green', x: 0, rgb: [0, 255, 0] }, { id: 'blue', x: 0.9, rgb: [0, 0, 255] }], lampZ: 3, postZ: 1, postW: 0.2, screenW: 3, apex: 60, incidence: 50, wavelengths: [680, 610, 575, 530, 470, 420] };
const hex = (c) => '#' + c.map((v) => Math.min(255, v).toString(16).padStart(2, '0')).join('');
export const mix = (ids) => hex(LIGHT.lamps.reduce((a, l) => (ids.includes(l.id) ? a.map((v, k) => v + l.rgb[k]) : a), [0, 0, 0]));
export const COLOR_NAMES = { '#000000': 'חושך', '#ff0000': 'אדום', '#00ff00': 'ירוק', '#0000ff': 'כחול', '#ffff00': 'צהוב', '#ff00ff': 'סגלגל ורדרד', '#00ffff': 'תכלת', '#ffffff': 'לבן' };
/** הצל של העמוד מפנס ב-lx: קטע על המסך */
export function shadowOf(lx) { const k = LIGHT.lampZ / (LIGHT.lampZ - LIGHT.postZ), mid = lx + (0 - lx) * k, w = LIGHT.postW * k; return { x0: mid - w / 2, x1: mid + w / 2 }; }
/** רצועות המסך משמאל לימין: {x0, x1, color} */
export function screenBands(on) {
  const sh = LIGHT.lamps.filter((l) => on[l.id]).map((l) => ({ id: l.id, ...shadowOf(l.x) })), half = LIGHT.screenW / 2;
  const cuts = [...new Set([-half, half, ...sh.flatMap((q) => [q.x0, q.x1])])].sort((a, b) => a - b), ids = LIGHT.lamps.filter((l) => on[l.id]).map((l) => l.id);
  return cuts.slice(1).map((x1, i) => { const x0 = cuts[i], m = (x0 + x1) / 2, lit = ids.filter((id) => !sh.some((q) => q.id === id && m > q.x0 && m < q.x1)); return { x0, x1, color: mix(lit), shadow: lit.length < ids.length }; });
}
/** מנסרה: n לפי נוסחת קושי, וסטייה לפי חוק סנל (מעלות). אדום סוטה הכי פחות */
export function deviation(nm) {
  const n = 1.5 + 8000 / (nm * nm), D = Math.PI / 180, i = LIGHT.incidence * D, A = LIGHT.apex * D;
  const t1 = Math.asin(Math.sin(i) / n), e = Math.asin(n * Math.sin(A - t1));
  return (i + e - A) / D;
}
export const SPECTRUM = LIGHT.wavelengths.map((nm, k) => ({ name: PRISM_NAMES[k], nm, dev: deviation(nm), color: ['#ff2a1a', '#ff8c1a', '#ffe21a', '#27c23c', '#2266ff', '#8b2be2'][k] }));
export const light = {
  init: () => ({ red: false, green: false, blue: false, prism: false, flags: {} }),
  act(s, op) {
    if (!['red', 'green', 'blue', 'prism'].includes(op)) return { s };
    let n = { ...s, [op]: !s[op] };
    if (n.red && n.green && !n.blue) n = flag(n, 'yellow');
    return { s: n, sound: 'switch' };
  },
  step: (s) => s,
  pose(s) {
    const ids = LIGHT.lamps.filter((l) => s[l.id]).map((l) => l.id), c = mix(ids);
    return { on: { red: s.red, green: s.green, blue: s.blue }, color: c, name: COLOR_NAMES[c], bands: screenBands(s), prism: s.prism ? SPECTRUM : null };
  },
  done: (s) => !!s.flags.yellow,
};

/* ===================== 8. סדנה: מגדל קוביות =====================
   x — מרכז הקובייה ביחידות של רוחב קובייה. משטח (i ≥ 1) יציב רק אם מרכז הכובד של כל מה שמעליו בתוך שטח המגע. */
export const BLOCK = { w: 0.5, h: 0.22, step: 0.1, max: 8, reach: 1.6, tableY: 0.8, goalN: 5, goalShift: 0.6, fallS: 1.1, clearS: 3 };
/** {k, dir} — המשטח הנמוך ביותר שנכשל (k = הקובייה הראשונה שנופלת, dir = ‎-1 שמאלה, 1 ימינה), או null */
export function unstable(xs) {
  for (let k = 1; k < xs.length; k++) {
    const above = xs.slice(k), com = above.reduce((a, b) => a + b, 0) / above.length;
    const lo = Math.max(xs[k - 1], xs[k]) - 0.5, hi = Math.min(xs[k - 1], xs[k]) + 0.5;
    if (com > hi + 1e-9) return { k, dir: 1, edge: xs[k - 1] + 0.5 };
    if (com < lo - 1e-9) return { k, dir: -1, edge: xs[k - 1] - 0.5 };
  }
  return null;
}
export const workshop = {
  init: () => ({ xs: [0], next: 0, fall: null, flags: {} }),
  act(s, op) {
    const B = BLOCK;
    if (op === 'clear') return { s: { ...s, xs: [0], next: 0, fall: null }, sound: 'blocks' };
    if (s.fall) return { s };
    if (op === 'left' || op === 'right') return { s: { ...s, next: +clamp(s.next + (op === 'right' ? B.step : -B.step), -B.reach, B.reach).toFixed(2) } };
    if (op !== 'place' || s.xs.length >= B.max) return { s };
    const xs = s.xs.concat(s.next), bad = unstable(xs);
    let n = { ...s, xs };
    if (bad) return { s: { ...flag(n, 'fell'), fall: { ...bad, t: 0 } }, sound: 'crash', say: EXHIBITS.workshop.fell };
    if (xs.length >= B.goalN && Math.abs(xs[xs.length - 1] - xs[0]) >= B.goalShift - 1e-9) n = flag(n, 'overhang');
    return { s: n, sound: 'block' };
  },
  step(s, dt) {
    if (!s.fall) return s;
    const t = s.fall.t + dt;
    if (t < BLOCK.clearS) return { ...s, fall: { ...s.fall, t } };
    const xs = s.xs.slice(0, s.fall.k);
    return { ...s, xs, next: xs[xs.length - 1], fall: null };
  },
  pose(s) {
    const B = BLOCK;
    const blocks = s.xs.map((x, i) => ({ x: x * B.w, y: B.tableY + (i + 0.5) * B.h, rot: 0 }));
    if (s.fall) {
      const { k, dir, edge, t } = s.fall, a = (clamp(t / B.fallS) ** 2 * Math.PI) / 2, px = edge * B.w, py = B.tableY + k * B.h;
      for (let i = k; i < blocks.length; i++) { const dx = blocks[i].x - px, dy = blocks[i].y - py, c = Math.cos(-dir * a), n = Math.sin(-dir * a); blocks[i] = { x: px + dx * c - dy * n, y: Math.max(B.w / 2, py + dx * n + dy * c - a * a * 0.25), rot: -dir * a }; }
    }
    return { blocks, ghost: s.fall || s.xs.length >= B.max ? null : { x: s.next * B.w, y: B.tableY + (s.xs.length + 0.9) * B.h }, count: s.xs.length, shift: s.xs[s.xs.length - 1] - s.xs[0], fallen: !!s.fall };
  },
  done: (s) => !!s.flags.overhang,
};

/* ===================== 9. כוכבי הלכת =====================
   זמני ההקפה ביחס הנכון. במהירות 1 שנת ארץ אחת = 20 שניות. */
export const YEAR_S = 20, SPEEDS = [1, 4, 0];
export const planetAngle = (i, years) => (i * 2.399963 + TAU * years * (PLANETS[2].days / PLANETS[i].days)) % TAU;
export function planetInfo(i) {
  const p = PLANETS[i], y = p.days / PLANETS[2].days, size = p.km / PLANETS[2].km;
  return { id: p.id, name: p.name, order: i + 1, days: p.days, earthYears: y, size, fact: p.fact, color: p.color };
}
export const planets = {
  init: () => ({ years: 0, speed: 0, sel: null, seen: [], flags: {} }),
  act(s, op, arg) {
    if (op === 'speed') return { s: { ...s, speed: (s.speed + 1) % SPEEDS.length }, sound: 'click' };
    let i = s.sel;
    if (op === 'next') i = i === null ? 0 : (i + 1) % 8; else if (op === 'prev') i = i === null ? 7 : (i + 7) % 8; else if (op === 'pick' && arg >= 0 && arg < 8) i = arg | 0; else return { s };
    let n = { ...s, sel: i, seen: s.seen.includes(i) ? s.seen : s.seen.concat(i) };
    if (n.seen.includes(0) && n.seen.includes(7)) n = flag(n, 'ends');
    return { s: n, sound: 'chime' };
  },
  step: (s, dt) => ({ ...s, years: s.years + (dt * SPEEDS[s.speed]) / YEAR_S }),
  pose(s) { return { angles: PLANETS.map((_, i) => planetAngle(i, s.years)), sel: s.sel, info: s.sel === null ? null : planetInfo(s.sel), speed: SPEEDS[s.speed] }; },
  done: (s) => !!s.flags.ends,
};

/* ===================== המוזיאון כולו: כרטיס חוקר, פרס ושמירה ===================== */
export const SIMS = { levers, gears, electric, water, bridges, engine, light, workshop, planets };
export const PRIZE = 250;
export const stateNew = () => ({ x: Object.fromEntries(EXHIBIT_IDS.map((id) => [id, SIMS[id].init()])), stamps: {}, prize: false });
export const stampCount = (st) => EXHIBIT_IDS.filter((id) => st.stamps[id]).length;
/** חותמת רק אחרי שהשחקן הפעיל את התצוגה והגיע לתוצאה (flags נקבעים רק מפעולות שלו) */
function award(st, id, out) {
  if (st.stamps[id] || !SIMS[id].done(st.x[id])) return st;
  const n = { ...st, stamps: { ...st.stamps, [id]: true } };
  out.push({ type: 'action', id: 'found_' + id }, { type: 'stamp', id }, { type: 'say', text: EXHIBITS[id].found }, { type: 'say', text: CARD.got.replace('{name}', EXHIBITS[id].name) });
  if (stampCount(n) === EXHIBIT_IDS.length) out.push({ type: 'action', id: 'all_stamps' }, { type: 'say', text: CARD.ready });
  return n;
}
/** פעולה של השחקן בתצוגה → {st, out} */
export function act(st, id, op, arg) {
  if (!SIMS[id]) return { st, out: [] };
  const r = SIMS[id].act(st.x[id], op, arg), out = [];
  if (r.sound) out.push({ type: 'sound', id: r.sound });
  if (r.say) out.push({ type: 'say', text: r.say });
  const n = award({ ...st, x: { ...st.x, [id]: r.s } }, id, out);
  return { st: n, out };
}
/** צעד בזמן → {st, out}. own — התצוגה שהשחקן מפעיל (או הפעיל זה עתה): רק היא נותנת חותמת, והאחרות (שהמבקרים מפעילים) לא. בלי own — כולן */
export function step(st, dt, own) {
  dt = clamp(Number.isFinite(dt) ? dt : 0, 0, 0.25);
  const x = {}, out = [];
  for (const id of EXHIBIT_IDS) { const q = st.x[id], r = SIMS[id].step(q, dt); x[id] = own === undefined || own === id || r.flags === q.flags ? r : { ...r, flags: q.flags }; }
  let n = { ...st, x };
  for (const id of EXHIBIT_IDS) if (own === undefined || own === id) n = award(n, id, out);
  return { st: n, out };
}
/** פעולה של מבקר (לא של השחקן): התצוגה זזה, אבל אין גילוי ואין חותמת */
export function demoAct(st, id, op, arg) { const q = st.x[id], r = SIMS[id].act(q, op, arg); return { ...st, x: { ...st.x, [id]: { ...r.s, flags: q.flags } } }; }
/** השחקן ניגש לתצוגה: מתחילים מנקודת הפתיחה שכתובה בשלט, ומה שכבר גילה נשמר. הקורה והגלגלים ממשיכים מאיפה שהם, בלי קפיצה */
export function begin(st, id) {
  const q = st.x[id], n = { ...SIMS[id].init(), flags: q.flags };
  if (id === 'levers') Object.assign(n, { th: q.th, w: q.w }); if (id === 'water') Object.assign(n, q, { cork: null, corkT: 0, valve: 0 }); if (id === 'engine') Object.assign(n, { a: q.a, seen: q.seen }); if (id === 'gears') { const a = Math.ceil(q.a / QUARTER - 1e-6) * QUARTER; Object.assign(n, { a: q.a, to: a, turned: q.a - a }); } if (id === 'planets') Object.assign(n, q);
  return { ...st, x: { ...st.x, [id]: n } };
}
export const pose = (st, id) => SIMS[id].pose(st.x[id]);
export function cardView(st) { return { list: EXHIBIT_IDS.map((id) => ({ id, name: EXHIBITS[id].name, got: !!st.stamps[id] })), n: stampCount(st), of: EXHIBIT_IDS.length, prize: st.prize }; }
export function claimPrize(st) {
  if (st.prize) return { st, out: [{ type: 'say', text: CARD.taken }] };
  const n = stampCount(st);
  if (n < EXHIBIT_IDS.length) return { st, out: [{ type: 'say', text: CARD.notYet.replace('{n}', EXHIBIT_IDS.length - n) }] };
  return { st: { ...st, prize: true }, out: [{ type: 'money', amount: PRIZE }, { type: 'action', id: 'prize' }, { type: 'view', art: 'certificate' }, { type: 'say', text: CARD.prize.replace('{money}', PRIZE) }] };
}
/** יציאה מהמבנה: מנועים נעצרים */
export function leave(st) { const x = st.x; return { ...st, x: { ...x, gears: { ...x.gears, motor: false, to: x.gears.a }, engine: { ...x.engine, run: false, to: null }, electric: { ...x.electric, main: false, short: false, buzzer: false } } }; }
export const save = (st) => ({ v: 1, stamps: EXHIBIT_IDS.filter((id) => st.stamps[id]), prize: st.prize, flags: Object.fromEntries(EXHIBIT_IDS.map((id) => [id, Object.keys(st.x[id].flags)]).filter(([, f]) => f.length)), seen: { engine: st.x.engine.seen, planets: st.x.planets.seen } });
export function load(raw) {
  const st = stateNew(), r = raw && typeof raw === 'object' ? raw : {}, list = (a) => (Array.isArray(a) ? a : []);
  const FLAGS = { levers: ['lifted'], gears: ['turn'], electric: ['seriesLit', 'seriesOut', 'parallelStay'], water: ['cork'], bridges: ['compared'], engine: ['all'], light: ['yellow'], workshop: ['overhang', 'fell'], planets: ['ends'] };
  for (const id of EXHIBIT_IDS) st.x[id].flags = Object.fromEntries(list(r.flags && r.flags[id]).filter((f) => FLAGS[id].includes(f)).map((f) => [f, true]));
  const nums = (a, n) => [...new Set(list(a).filter((k) => Number.isInteger(k) && k >= 0 && k < n))];
  st.x.engine.seen = nums(r.seen && r.seen.engine, 4); st.x.planets.seen = nums(r.seen && r.seen.planets, 8);
  for (const id of list(r.stamps)) if (EXHIBIT_IDS.includes(id)) st.stamps[id] = true;
  st.prize = r.prize === true && stampCount(st) === EXHIBIT_IDS.length;
  return st;
}

/** רצפה: 0 בתוך האולם העגול ובמעבר הדלת, אחרת null */
export function groundAt(x, z) {
  if (Math.hypot(x - CENTER.x, z - CENTER.z) <= RADIUS) return 0;
  const d = OPENINGS[0];
  return Math.abs(x - d.c) <= d.w / 2 && z >= d.at[0] && z <= d.at[1] + 0.5 ? 0 : null;
}
