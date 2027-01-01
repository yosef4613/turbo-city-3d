#!/usr/bin/env node
// r10-airport (188): שעה של שדה תעופה חי, בלי דפדפן — כל המדדים של docs/v2/r10-airport/BRIEF.md בהרצה אחת.
//   node tests/airport/live60.mjs [--min 60] [--seed 3] [--dt 60] [--table] [--trace] [--json קובץ] [--only flights|svc|bags|pax] [--soft]
//   --dt    צעדים בשנייה (60 כמו במשחק; 20 להרצה מהירה)      --seed  כמו ?seed= בדפדפן (אותם זרמי מספרים)
//   --table כל הטיסות × כל השירותים (בלי הדגל — רק שורות עם חור)   --soft  תמיד מסיים ב-0 (נקודת השוואה)
// הבדיקה עצמאית: היא לא שואלת את הסדרן אם הכול בסדר. היא מסתכלת מבחוץ על מיקומים ומצבים (ops.atc.live, ground.debug)
// ומחליטה לבד. מה שהסדרן טוען (ground.turn, החוזה בתדריך) נבדק מול מה שנראה.
//   שירות "ניתן" = כלי מהסוג הזה עמד במצב עבודה ליד המטוס הזה (עד 45 מ') לפחות MIN_WORK שניות, בין העצירה לדחיפה.
//   מטוסים שחנו כבר בפתיחה: הסבב שלהם התחיל לפני הבדיקה — נבדק רק מי שנחת בזמן הבדיקה (במשחק הישן: אותו כלל).
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..'), A = 'src/systems/traffic/airport/', I = (p) => import(path.join(ROOT, p));
const av = process.argv, has = (k) => av.includes('--' + k), opt = (k, d) => { const i = av.indexOf('--' + k); return i < 0 ? d : av[i + 1]; };
const MIN = +opt('min', 60), SEED = +opt('seed', 3), HZ = +opt('dt', 60), ONLY = opt('only', '');
const { airportLayout } = await I(A + 'layout.js'), { createOps } = await I(A + 'ops.js'), { createGroundSim } = await I(A + 'ground/sim.js'), { createNoseSim } = await I(A + 'bigload_sim.js');
const { withPax, PAX_N } = await I(A + 'pax.js').catch(() => ({ withPax: (s) => s, PAX_N: {} }));
const { shapeOf, VEH } = await I(A + 'ground/plan.js'), { createRngHub } = await I('src/core/rng.js');

// ---------- מה כל מטוס צריך: 074zq_fieldcalc.js · NEED של המשחק הישן, ובתוספת "הכול, לכל מטוס" מהתדריך (מים גם לטורבו־פרופ) ----------
const PAX = ['marshal', 'chocks', 'unload', 'load', 'fuel', 'cater', 'water', 'lav', 'clean', 'push'], BELT = [...PAX, 'belt'], CARGO = ['marshal', 'chocks', 'fuel', 'gpu', 'loader', 'unload', 'load', 'push'];
const NEED = {
  'AC-NB-01': BELT, 'AC-MW-01': BELT, 'AC-LG-01': BELT, 'AC-XW-01': BELT, 'AC-XG-01': BELT, 'AC-RJ-01': PAX, 'AC-QJ-01': PAX, 'AC-TP-01': PAX,
  'AC-CG-01': CARGO, 'AC-TB-01': CARGO, 'AC-HC-01': ['marshal', 'chocks', 'fuel', 'gpu', 'nose', 'push'],   // המטען הכבד: המשאיות נכנסות דרך האף (bigload_sim.js)
  'AC-BJ-01': ['marshal', 'chocks', 'fuel', 'gpu', 'cater', 'lav', 'clean', 'push'], 'AC-CN-01': ['marshal', 'chocks', 'fuel', 'gpu', 'cater', 'lav', 'clean', 'push'], 'AC-LT-01': ['marshal', 'chocks', 'fuel'], 'AC-PR-01': ['marshal', 'chocks', 'fuel'],
};
const GA = new Set(['AC-BJ-01', 'AC-CN-01', 'AC-LT-01', 'AC-PR-01']);
// ביקור חלקי (p.visit): 'in' — פורקים וממשיכים לחניון; 'out' — בא מהחניון, מעלים וממריאים
const ONLY_IN = new Set(['unload', 'clean', 'lav', 'busIn']), ONLY_OUT = new Set(['load', 'fuel', 'cater', 'water', 'busOut']);
const needOf = (p, s) => needFull(p, s).filter((k) => (p.visit === 'in' ? !ONLY_OUT.has(k) : p.visit === 'out' ? !ONLY_IN.has(k) : true));
const needFull = (p, s) => { const n = NEED[p.type] || PAX; return s && !s.bridge && n.includes('cater') && !GA.has(p.type) ? [...n, 'gpu', 'stairs', 'busIn', 'busOut'] : n; };
const HE = { marshal: 'מכוון', chocks: 'סדים', unload: 'פריקה', load: 'העמסה', belt: 'מסוע', loader: 'מעמיס', fuel: 'דלק', cater: 'קייטר׳', water: 'מים', lav: 'שירות׳', clean: 'ניקיון', gpu: 'חשמל', stairs: 'מדרג׳', busIn: 'אוטו׳<', busOut: 'אוטו׳>', nose: 'אף', push: 'גורר' };
const MIN_WORK = { push: 1, def: 8 };
const LIMIT = { moves: 90 * (MIN / 60), air: 90, taxi: 120, clash: 3 * (MIN / 60), hold: 60, lot: 10 * (MIN / 60) };

// ---------- העולם ----------
const D = path.join(ROOT, 'data/world/'), w = JSON.parse(fs.readFileSync(D + 'world.json', 'utf8'));
for (const f of w.parts || []) { const d = JSON.parse(fs.readFileSync(D + f, 'utf8')).data; for (const k in d) if (Array.isArray(d[k])) w[k] = (w[k] || []).concat(d[k]); }
const L = airportLayout(w), RW = L.runway;
const LIV = ['aurelia:0', 'sunbeak:0', 'zebrano:0', 'coral:0', 'tidewind:0', 'mirage:0', 'confetti:0', 'skyline:0', 'crateway:0', 'boxline:0', 'swiftpak:0', 'pelicarga:0'];

function build(seed, emit) {
  const hub = createRngHub(seed), ctx = { rng: (n) => hub('traffic:' + n), warn: (m) => { throw new Error(m); } }; let h = 0;
  const fleet = { add: () => ++h, remove() {}, set() {}, liveries: () => LIV, brand: () => false };
<<<<<<< HEAD
  const nose = createNoseSim(L), ground = withPax(createGroundSim({ layout: L, rng: ctx.rng('airport-ground'), emit }), { emit });
=======
  const nose = createNoseSim(L, { seed, emit }), ground = withPax(createGroundSim({ layout: L, rng: ctx.rng('airport-ground'), emit }), { emit });
>>>>>>> 0e2b72eab
  return { ops: createOps({ ctx, layout: L, fleet, emit, ground, nose }), ground, nose };
}

// ---------- גאומטריה: מצולעים קמורים (SAT) ----------
const _P = new Map();
function planePolys(type) {          // במערכת המטוס: x ימינה, z אחורה, גלגל האף ב-0. under — הכנף (גובה משתנה), body — מה שנוגעים בו בכל גובה
  let q = _P.get(type); if (q) return q;
  const S = shapeOf(type), R = S.R - 0.1, H = S.H, n = S.nz, E = S.nz + S.L, full = S.I.noseZ + S.I.L;
  const wing = (k) => [[k * S.R, S.LE(S.R)], [k * H, S.LE(H)], [k * H, S.TE(H)], [k * S.R, S.TE(S.R)]];
  q = { S, body: [[0, n + 0.3], [R, n + S.I.fw * 1.1], [R, E - S.L * 0.24], [R * 0.35, E - 0.4], [-R * 0.35, E - 0.4], [-R, E - S.L * 0.24], [-R, n + S.I.fw * 1.1]], wings: [wing(1), wing(-1)],
    tail: [[0, full - S.I.L * 0.1], [H * 0.34, full - S.I.L * 0.03], [H * 0.34, full], [-H * 0.34, full], [-H * 0.34, full - S.I.L * 0.03]], rad: Math.hypot(H, Math.max(-n, full)) };
  _P.set(type, q); return q;
}
const place = (poly, x, z, h) => { const c = Math.cos(h), s = Math.sin(h); return poly.map(([a, b]) => [x + a * c - b * s, z + a * s + b * c]); };
const rect = (x, z, h, L0, W0) => place([[W0 / 2, L0 / 2], [-W0 / 2, L0 / 2], [-W0 / 2, -L0 / 2], [W0 / 2, -L0 / 2]], x, z, h);
function depth(a, b) {               // עומק החדירה במ' (0 — לא נוגעים)
  let d = 1e9;
  for (const P of [a, b]) for (let i = 0; i < P.length; i++) {
    const p = P[i], q = P[(i + 1) % P.length], ex = q[1] - p[1], ez = p[0] - q[0], l = Math.hypot(ex, ez); if (l < 1e-6) continue;
    let a0 = 1e9, a1 = -1e9, b0 = 1e9, b1 = -1e9; for (const v of a) { const t = (v[0] * ex + v[1] * ez) / l; a0 = Math.min(a0, t); a1 = Math.max(a1, t); } for (const v of b) { const t = (v[0] * ex + v[1] * ez) / l; b0 = Math.min(b0, t); b1 = Math.max(b1, t); }
    const o = Math.min(a1, b1) - Math.max(a0, b0); if (o <= 0) return 0; d = Math.min(d, o);
  }
  return d;
}

// ---------- ההרצה ----------
const r0 = Math.round, stat = (a) => { if (!a.length) return { n: 0, med: 0, max: 0 }; const s = [...a].sort((x, y) => x - y); return { n: s.length, med: r0(s[s.length >> 1]), p90: r0(s[Math.floor(s.length * 0.9)]), max: r0(s[s.length - 1]) }; };
function run({ seed, min, hz, quiet = false }) {
  let t = 0; const bagEv = [], paxEv = [], cargoEv = [], visits = [], cross = new Map(), face = new Map(), lot = { to: 0, from: 0 }, holds = new Map(), emit = (type, e) => { if (type === 'airport:bags') bagEv.push({ t: r0(t), ...e }); else if (type === 'airport:pax') paxEv.push(e); else if (type === 'airport:cargo') cargoEv.push({ t: r0(t), ...e }); };
  const { ops, ground, nose } = build(seed, emit), R = new Map(), moves = [], hits = new Map(), depotBusy = new Map(), fids = { rows: 0, bad: [] };
  let cost = 0, steps = 0, occ = 0, rwBoth = 0, airWorst = 0; const rwPairs = new Set(), rwLine = new Set();
  const note = (kind, key, info) => { let H = hits.get(kind + '|' + key); if (!H) hits.set(kind + '|' + key, H = { kind, key, n: 0, s: 0, last: -9, d: 0, info, t: r0(t) }); if (t - H.last > 2) H.n++; else H.s += t - H.last; H.last = t; if (info.d > H.d) { H.d = info.d; H.info = info; H.t = r0(t); } };
  const N = r0(min * 60 * hz), dt = 1 / hz, every = Math.max(1, r0(hz / 4));
  for (let k = 0; k <= N; k++) {
    const c0 = process.hrtime.bigint(); ops.update(dt); const c = Number(process.hrtime.bigint() - c0) / 1e6; cost += c; steps++; t += dt;
    const P = ops.atc.live();
    for (const p of P) {
      let f = R.get(p.id);
      if (!f) { R.set(p.id, f = { id: p.id, type: p.type, he: p.info.he, livery: String(p.livery), init: p.phase === 'parked', t0: t, ph: null, log: {}, air: 0, taxi: {}, work: {}, seen: {}, stand: null }); if (!f.init) { f.d0 = RW.tdz - p.x; f.v = p.info.vapp + 6; } }
      if (f.ph !== p.phase) {
        if (!quiet && has('trace')) console.log(r0(t), p.id, p.type, p.stand ? p.stand.id : '-', p.phase);
        if (p.phase === 'rollout') { moves.push({ t, k: 'arr', id: p.id }); f.tIn = t; f.airWait = Math.max(0, t - f.t0 - f.d0 / f.v); }
        if (p.phase === 'climb' && !p.around) { moves.push({ t, k: 'dep', id: p.id }); f.tOut = t; }
        if (p.around && f.ph !== null && p.phase === 'climb') f.rounds = (f.rounds || 0) + 1;
        if (p.phase === 'docking') f.tDock = t;
        if (p.stand && (p.phase === 'docking' || p.phase === 'parked')) {   // ביקור בעמדה; חניון — רק ספירת מעברים
          const at = p.stand.park ? 'lot' : 'stand'; if (f.place && f.place !== at) lot[at === 'lot' ? 'to' : 'from']++; f.place = at;
          if (at === 'stand' && (!f.cur || f.cur.tUndock || f.cur.st !== p.stand)) { f.cur = { id: p.id, type: p.type, st: p.stand, stand: p.stand.id, visit: p.visit || 'full', tDock: p.phase === 'docking' || !f.init ? t : null, work: {}, seen: f.seen }; f.seen = {}; visits.push(f.cur); } }
        if (p.phase === 'undock') { f.tUndock = t; const c = f.cur && !f.cur.tUndock ? f.cur : null; if (c) { c.tUndock = t; c.pax = ground.pax ? ground.pax(p.id) : null; try { c.turn = ground.turn ? JSON.parse(JSON.stringify(ground.turn(p.id) || null)) : null; } catch { c.turn = null; } } }
        f.log[p.phase] = (f.log[p.phase] || 0) + 1; f.ph = p.phase;
      }
      if (p.stand) { f.stand = p.stand.id; f.st = p.stand; }
      if (['taxi_in', 'taxi_out', 'hold', 'gatewait', 'start'].includes(p.phase) && Math.abs(p.v) < 0.25) { const leg = p.phase === 'taxi_in' || p.phase === 'gatewait' ? 'in' : 'out'; if (p.phase !== 'start' || p.t > 30) f.taxi[leg] = (f.taxi[leg] || 0) + dt; }
      if (p.phase === 'undock' && p.t > 20) f.taxi.push = (f.taxi.push || 0) + dt;
      if (p.phase === 'pushback' && Math.abs(p.v) < 0.05 && p.t > 3) f.taxi.push = (f.taxi.push || 0) + dt;
      if (['approach', 'flare'].includes(p.phase) || p.around) { const wait = t - f.t0 - (f.d0 - Math.max(0, RW.tdz - p.x)) / f.v; airWorst = Math.max(airWorst, f.init ? 0 : wait); }
    }
    if (k % every) continue;
    // --- הדרך ההיקפית: אף מטוס לא חוצה את המסלול, אין שניים זה מול זה, ובנקודות העצירה עומדים עד דקה ---
    for (const p of P) {
      if (p.phase === 'gone' || p.y - L.ground > 4) continue; const f = R.get(p.id), side = p.z < RW.z - RW.w / 2 ? 'N' : p.z > RW.z + RW.w / 2 ? 'S' : '', on2 = p.x > RW.x0 && p.x < RW.x1;
      if (side) { if (f.side && f.side !== side && f.crossX) cross.set(p.id + '@' + r0(t), `${p.id} ${p.type} x=${r0(p.x)}`); f.side = side; f.crossX = false; } else if (on2) f.crossX = true;
      const edge = p.x < RW.x0 ? 'מערב' : p.x > RW.x1 ? 'מזרח' : ''; if (edge && Math.abs(p.v) < 0.25 && !['parked', 'docking', 'undock'].includes(p.phase)) { f.edgeT = (f.edgeT || 0) + every * dt; holds.set(edge, Math.max(holds.get(edge) || 0, f.edgeT)); } else f.edgeT = 0;
    }
    { const M = P.filter((p) => p.v > 1 && p.y - L.ground < 4 && !['rollout', 'roll', 'rotate', 'pushback', 'approach', 'flare', 'climb'].includes(p.phase));
      for (let i = 0; i < M.length; i++) for (let j = i + 1; j < M.length; j++) { const a = M[i], b = M[j], dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz); if (d > 220 || Math.cos(a.heading - b.heading) > -0.9) continue; const ah = (dx * Math.sin(a.heading) - dz * Math.cos(a.heading)) / d; if (ah > 0.97) face.set([a.id, b.id].sort().join('+'), `${a.type}(${a.phase}) ${b.type}(${b.phase}) ${r0(a.x)},${r0(a.z)}`); } }
    // --- המסלול (כלל הישן: תפוס כשמטוס עליו ונמוך מ-4 מ') ---
    const on = P.filter((p) => p.phase !== 'gone' && p.y - RW.y < 4 && Math.abs(p.z - RW.z) < RW.w / 2 && p.x > RW.x0 - 20 && p.x < RW.x1 + 20);
    if (on.length) occ += every * dt; if (on.length > 1) for (let i = 0; i < on.length; i++) for (let j = i + 1; j < on.length; j++) {
<<<<<<< HEAD
      // מותר כמו במגדל אמיתי ("עלה לקו והמתן"): האחורי עולה לקו לאט, והקדמי כבר 250 מ' לפניו ומתרחק. ריצת המראה או נחיתה כשמישהו עוד על המסלול — הפרה
      const a = on[i], b = on[j], lo = a.x < b.x ? a : b, hi = lo === a ? b : a, id = [a.id, b.id].sort().join('+');
      if (hi.x - lo.x >= 250 && lo.v < 10 && hi.phase !== 'lineup' && !['approach', 'flare'].includes(lo.phase)) { rwLine.add(id); continue; } rwBoth += every * dt; rwPairs.add(`${id} ${lo.phase}/${hi.phase} ${r0(hi.x - lo.x)}מ׳`);
=======
      // מותר כמו במגדל אמיתי: אחד עולה לקו הזינוק לאט, והקודם כבר מתפנה בקצה השני (600 מ' לפחות). כל השאר — הפרה
      const a = on[i], b = on[j], lo = a.x < b.x ? a : b, hi = lo === a ? b : a, id = [a.id, b.id].sort().join('+');
      if (hi.x - lo.x >= 600 && lo.v < 10 && hi.v < 25) { rwLine.add(id); continue; } rwBoth += every * dt; rwPairs.add(id);
>>>>>>> 0e2b72eab
    }
    // --- מטוס במטוס ---
    const G = P.filter((p) => p.phase !== 'gone' && p.y - L.ground < 4).map((p) => { const q = planePolys(p.type); return { p, q, body: place(q.body, p.nx, p.nz, p.heading), wings: q.wings.map((x) => place(x, p.nx, p.nz, p.heading)), tail: place(q.tail, p.nx, p.nz, p.heading) }; });
    for (let i = 0; i < G.length; i++) for (let j = i + 1; j < G.length; j++) {
      const a = G[i], b = G[j]; if (Math.hypot(a.p.nx - b.p.nx, a.p.nz - b.p.nz) > a.q.rad + b.q.rad) continue;
      if (a.p.v < 0.01 && b.p.v < 0.01 && k > every) continue;   // שניהם עומדים: נספר כשנכנסו לשם
      let d = 0; for (const x of [a.body, ...a.wings, a.tail]) for (const y of [b.body, ...b.wings, b.tail]) d = Math.max(d, depth(x, y));
      if (d > 0.05) note('מטוס במטוס', [a.p.id, b.p.id].join('+'), { d, who: `${a.p.type}(${a.p.phase}) ${b.p.type}(${b.p.phase})`, x: r0(a.p.nx), z: r0(a.p.nz) });
    }
    // --- הכלים ---
    const dbg = ground.debug(), V = [], byStand = new Map(), CART = new Map(); let tug = null;   // העגלות: visit נותן טרקטור ואחריו העגלות שלו
    if (ground.visit) ground.visit((type, q) => { if (type === 'veh') { tug = q.kind === 'tug' || q.kind === 'train' ? q.x.toFixed(2) + ',' + q.z.toFixed(2) : null; if (tug) CART.set(tug, []); } else if (type === 'cart' && tug) CART.get(tug).push({ x: q.x, z: q.z, h: q.h }); }); for (const g of G) if (g.p.stand) byStand.set(g.p.stand.id, g.p);
    for (const v of dbg.vehicles) {
      if (v.state === 'gone') continue; const S = VEH[v.kind === 'train' ? 'tug' : v.kind] || VEH.tug, ll = v.kind === 'train' ? VEH.tug.L : v.L || S.L;
      V.push({ v, id: v.id, x: v.x, z: v.z, H: S.H, r: ll / 2 + 2, poly: rect(v.x, v.z, v.h, ll - 0.3, (v.kind === 'train' ? VEH.tug.W : v.W || S.W) - 0.2) });
      const cs = CART.get(v.x.toFixed(2) + ',' + v.z.toFixed(2)) || []; for (const q of cs) if (q && Number.isFinite(q.x)) V.push({ v, id: v.id, cart: true, x: q.x, z: q.z, H: VEH.cart.H, r: 3, poly: rect(q.x, q.z, q.h, VEH.cart.L - 0.3, VEH.cart.W - 0.2) });
      const p = v.plane ? P.find((q) => q.id === v.plane) : byStand.get(v.stand), at = p && ['docking', 'parked', 'undock', 'pushback'].includes(p.phase);
      if (at && (v.state === 'work' || (v.kind === 'push' && (v.state === 'hooked' || v.state === 'push' || v.state === 'pivot'))) && Math.hypot(v.x - p.nx, v.z - (p.nz + p.info.L * 0.35)) < 45 + p.info.L * 0.3) { const f = R.get(p.id), key = String(v.name || v.kind).replace(/[\d_]+$/, ''); if (f.cur) f.cur.work[key] = (f.cur.work[key] || 0) + every * dt; }
    }
    const inDoor = (x, z) => z < L.terminal.zFace + 1.5;
    for (let i = 0; i < V.length; i++) {
      const a = V[i], tag = a.v.kind + (a.cart ? '(עגלה)' : '') + ':' + (a.v.name || '') + ':' + a.v.state;
      for (const g of G) {
        if (Math.hypot(a.x - g.p.nx, a.z - g.p.nz) > g.q.rad + a.r) continue;
        const d = depth(a.poly, g.body); if (d > 0.12 && !(a.v.kind === 'push' && a.v.stand === (g.p.stand && g.p.stand.id) && d < 0.6)) note('כלי בגוף מטוס', a.id + '+' + g.p.id, { d, who: `${tag} ↔ ${g.p.type}(${g.p.phase})`, x: r0(a.x), z: r0(a.z), stand: a.v.stand });
        for (const W of g.wings) { const e = depth(a.poly, W); if (e < 0.25) continue; const c = Math.cos(g.p.heading), s = Math.sin(g.p.heading), lx = Math.min(g.q.S.H, Math.abs((a.x - g.p.nx) * c + (a.z - g.p.nz) * s) + 1); if (a.H > g.q.S.wingY(lx) - 0.25) note('כלי בכנף', a.id + '+' + g.p.id, { d: e, who: `${tag} ↔ ${g.p.type}(${g.p.phase})`, x: r0(a.x), z: r0(a.z), stand: a.v.stand }); else note('מתחת לכנף בלי מגע', a.id + '+' + g.p.id, { d: e, who: `${tag} ↔ ${g.p.type}(${g.p.phase})`, x: r0(a.x), z: r0(a.z), stand: a.v.stand }); }
      }
      if (inDoor(a.x, a.z)) continue;
      for (let j = i + 1; j < V.length; j++) { const b = V[j]; if (b.id === a.id || Math.hypot(a.x - b.x, a.z - b.z) > a.r + b.r + 1 || inDoor(b.x, b.z)) continue; const d = depth(a.poly, b.poly); if (d > 0.1) note('כלי בכלי', [a.id, b.id].sort().join('+'), { d, who: `${tag} ↔ ${b.v.kind}${b.cart ? '(עגלה)' : ''}:${b.v.name || ''}:${b.v.state}`, x: r0(a.x), z: r0(a.z), stand: a.v.stand }); }
    }
    // --- מכוון וסדים ---
    for (const p of P) { if (p.phase !== 'taxi_in' && p.phase !== 'docking' && !(p.phase === 'parked' && p.t < 10)) continue; const f = R.get(p.id); if (!p.stand) continue; for (const m of dbg.workers) if (m.role === 'marshal' && Math.abs(m.x - p.stand.x) < 6 && (m.pose === 'wave' || m.pose === 'slow' || m.pose === 'stop')) (f.cur && !f.cur.tUndock ? f.cur.seen : f.seen).marshal = true; }
    const snap = k % (every * 8) ? null : ground.snapshot();
    if (snap) for (const s of snap.stands) { const f = (R.get(s.plane) || {}).cur; if (!f) continue; if (s.items >= 4) f.seen.chocks = true; if (s.bags) f.bags = { down: s.bags[0], up: s.bags[1], n: s.bags[2] }; }
    // --- לוח הטיסות: כל מטוס פעיל מופיע, והחברה היא של המטוס ---
    if (k % (hz * 30) === 0) { const F = ops.flights(); for (const r of [...F.arr, ...F.dep]) { fids.rows++; const p = P.find((q) => q.id === r.plane); if (p && String(p.livery).split(':')[0] !== r.airline && fids.bad.length < 5) fids.bad.push(`${r.flight} ${r.airline}≠${p.livery}`); } }
    for (const d of ground.depot || []) { const q = depotBusy.get(d.kind) || { n: 0, max: 0 }; depotBusy.set(d.kind, q); q.now = (q.now || 0) + (d.busy ? 1 : 0); q.cnt = (q.cnt || 0) + 1; }
    for (const q of depotBusy.values()) { q.max = Math.max(q.max, q.now || 0); q.n = q.cnt; q.now = q.cnt = 0; }
  }
  const sn = ops.snapshot();
<<<<<<< HEAD
  return { visits, cargoEv, cross: [...cross.values()], face: [...face.values()], lot, holds: Object.fromEntries(holds), R, moves, hits: [...hits.values()], bagEv, paxEv, occ, rwBoth, rwPairs: [...rwPairs].filter((q, i, A) => A.findIndex((z) => z.split(' ')[0] === q.split(' ')[0]) === i), rwLine: rwLine.size, airWorst, cost: cost / steps, stats: sn.ground ? sn.ground.stats : {}, landings: sn.landings, takeoffs: sn.takeoffs, depotBusy, fids, nose: nose.state ? nose.state() : {}, hash: JSON.stringify([sn.planes, sn.ground && sn.ground.active]), T: min * 60 };
=======
  return { visits, cargoEv, cross: [...cross.values()], face: [...face.values()], lot, holds: Object.fromEntries(holds), R, moves, hits: [...hits.values()], bagEv, paxEv, occ, rwBoth, rwPairs: [...rwPairs], rwLine: rwLine.size, airWorst, cost: cost / steps, stats: sn.ground ? sn.ground.stats : {}, landings: sn.landings, takeoffs: sn.takeoffs, depotBusy, fids, nose: nose.state ? nose.state() : {}, hash: JSON.stringify([sn.planes, sn.ground && sn.ground.active]), T: min * 60 };
>>>>>>> 0e2b72eab
}

// ---------- הדוח ----------
let bad = 0; const out = []; const ok = (n, c, i = '') => { if (!c) bad++; out.push({ name: n, pass: !!c, info: i }); console.log(`${c ? '✓' : '✗'} ${n}${i ? ' — ' + i : ''}`); };
const X = run({ seed: SEED, min: MIN, hz: HZ }), want = (k) => !ONLY || ONLY === k, half = (m) => m.filter((q) => q.t >= 300 && q.t < 2100).length;
const all = [...X.R.values()], done = X.visits.filter((f) => f.tUndock && f.tDock), ex = (list, n = 4) => list.sort((a, b) => b.d - a.d).slice(0, n).map((h) => `[${h.t}ש׳ ${h.info.stand || ''} ${h.info.who} ${h.info.x},${h.info.z} עומק ${h.d.toFixed(1)}]`).join(' ');
const J = { min: MIN, seed: SEED, hz: HZ, moves: X.moves.length, arr: X.moves.filter((m) => m.k === 'arr').length, dep: X.moves.filter((m) => m.k === 'dep').length, half: half(X.moves) };
console.log(`\n===== שעה בשדה: ${MIN} דק׳, זרע ${SEED}, ${HZ} צעדים בשנייה =====`);
if (want('flights')) {
  const gaps = X.moves.slice(1).map((m, i) => m.t - X.moves[i].t), air = all.filter((f) => f.airWait != null).map((f) => f.airWait), late = all.filter((f) => (f.taxi.in || 0) > LIMIT.taxi || (f.taxi.out || 0) > LIMIT.taxi);
  J.gaps = stat(gaps); J.air = stat(air); J.taxiIn = stat(all.filter((f) => f.tDock).map((f) => f.taxi.in || 0)); J.taxiOut = stat(all.filter((f) => f.tOut).map((f) => f.taxi.out || 0)); J.push = stat(all.filter((f) => f.tUndock).map((f) => f.taxi.push || 0)); J.runway = r0((X.occ / X.T) * 100);
  ok(`טיסות: ${r0(LIMIT.moves)} תנועות לפחות`, X.moves.length >= LIMIT.moves, `${J.moves} (${J.arr} נחיתות, ${J.dep} המראות); ב-30 דקות מתוכן ${J.half}; פער חציוני ${J.gaps.med}, הגדול ${J.gaps.max} שנ׳; המסלול תפוס ${J.runway}%`);
<<<<<<< HEAD
  ok('אף פעם לא שניים על המסלול (נמוך מ-4 מ׳)', !X.rwPairs.length, `${X.rwPairs.length} זוגות, ${r0(X.rwBoth)} שנ׳ ${X.rwPairs.slice(0, 4).join(' ')}; עלו לקו והמתינו: ${X.rwLine}`);
=======
  ok('אף פעם לא שניים על המסלול (נמוך מ-4 מ׳)', !X.rwPairs.length, `${X.rwPairs.length} זוגות, ${r0(X.rwBoth)} שנ׳ ${X.rwPairs.slice(0, 4).join(' ')}; עלו לקו כשהקודם מתפנה בקצה: ${X.rwLine}`);
>>>>>>> 0e2b72eab
  ok(`המתנה באוויר עד ${LIMIT.air} שנ׳`, Math.max(J.air.max, X.airWorst) <= LIMIT.air, `חציון ${J.air.med}, הגדולה ${r0(Math.max(J.air.max, X.airWorst))}`);
  ok(`עמידה בהסעה עד ${LIMIT.taxi} שנ׳ (סך הכול, לכל כיוון)`, !late.length, `פנימה: חציון ${J.taxiIn.med}, הגדולה ${J.taxiIn.max}; החוצה: ${J.taxiOut.med}, ${J.taxiOut.max}; אישור דחיפה: ${J.push.med}, ${J.push.max}${late.length ? '; חרגו: ' + late.slice(0, 5).map((f) => `${f.id} ${f.type} ${r0(f.taxi.in || 0)}/${r0(f.taxi.out || 0)}`).join(', ') : ''}`);
  const pp = X.hits.filter((h) => h.kind === 'מטוס במטוס'); J.planeHits = pp.length; ok('מטוסים לא נכנסים זה בזה (גוף, כנף, זנב)', !pp.length, `${pp.length} ${ex(pp)}`);
  J.cross = X.cross.length; J.face = X.face.length; J.holds = X.holds; J.lot = X.lot;
  ok('אף מטוס לא חוצה את המסלול', !X.cross.length, `${X.cross.length} ${X.cross.slice(0, 4).join(' | ')}`); ok('אין שני מטוסים נוסעים זה מול זה', !X.face.length, `${X.face.length} ${X.face.slice(0, 4).join(' | ')}`);
  ok(`בנקודות העצירה שבקצות המסלול: עד ${LIMIT.hold} שנ׳`, Math.max(0, ...Object.values(X.holds)) <= LIMIT.hold, Object.entries(X.holds).map(([k, v]) => `${k} ${r0(v)}`).join(', ') || 'אף אחד לא עמד שם');
  ok(`מעברים לחניון ובחזרה: ${r0(LIMIT.lot)} לכל כיוון`, X.lot.to >= LIMIT.lot && X.lot.from >= LIMIT.lot, `לחניון ${X.lot.to}, ממנו ${X.lot.from}`);
  const ty = {}; for (const m of X.moves) { const f = X.R.get(m.id); (ty[f.type] = ty[f.type] || [0, 0])[m.k === 'arr' ? 0 : 1]++; } J.types = ty; console.log('  סוגים (נחיתות/המראות): ' + Object.entries(ty).map(([k, v]) => `${k.slice(3, 5)} ${v[0]}/${v[1]}`).join(', '));
  const gates = {}; for (const f of all) if (f.st && f.st.gate) (gates[f.stand] = gates[f.stand] || new Set()).add(f.livery.split(':')[0]); J.airlinesPerGate = Object.fromEntries(Object.entries(gates).map(([k, v]) => [k, v.size]));
  ok('לוח הטיסות: החברה בלוח היא החברה של המטוס', X.fids.rows > 0 && !X.fids.bad.length, `${X.fids.rows} שורות ${X.fids.bad.join(' ')}`); console.log('  חברות שונות לכל שער: ' + Object.entries(J.airlinesPerGate).map(([k, v]) => `${k} ${v}`).join(', '));
}
if (want('svc')) {
  const KEYS = Object.keys(HE), rows = [], holes = {}; let full = 0, lies = [];
  for (const f of done) {
<<<<<<< HEAD
    const need = needOf(f, f.st), got = (k) => (k === 'marshal' || k === 'chocks' ? !!f.seen[k] : k === 'nose' ? (X.nose.n || 0) > 0 : (f.work[k] || (k === 'busIn' || k === 'busOut' ? f.work.bus : 0) || 0) >= (MIN_WORK[k] || MIN_WORK.def)), miss = need.filter((k) => !got(k));
=======
    const need = needOf(f, f.st), ext = f.turn && (f.turn.services || []).some((q) => q.key === 'loader' && q.ext), got = (k) => (k === 'loader' && ext ? X.cargoEv.some((e) => e.plane === f.id) /* המעמיס הקבוע של העמדה: airport/cargo */ : k === 'marshal' || k === 'chocks' ? !!f.seen[k] : k === 'nose' ? (X.nose.n || 0) > 0 : (f.work[k] || (k === 'busIn' || k === 'busOut' ? f.work.bus : 0) || 0) >= (MIN_WORK[k] || MIN_WORK.def)), miss = need.filter((k) => !got(k));
>>>>>>> 0e2b72eab
    for (const k of miss) holes[k] = (holes[k] || 0) + 1; if (!miss.length) full++;
    const claim = f.turn && Array.isArray(f.turn.services) ? f.turn.services : null; if (claim) for (const s of claim) { const k = String(s.key).replace(/[\d_]+$/, ''); if (s.state === 'done' && KEYS.includes(k) && !got(k) && k !== 'push') lies.push(`${f.id}:${k}`); if (s.state !== 'done' && !['push', 'gpu'].includes(k)) lies.push(`${f.id}:${k} יצא כש־${s.state}`); }
    rows.push({ f, need, got, miss, claim: !!claim });
  }
  { const cg = done.filter((f) => CARGO.includes('loader') && NEED[f.type] === CARGO && f.visit !== 'in'), by = new Set(X.cargoEv.filter((e) => e.n > 0 && (e.from === 'train' || e.from === 'truck')).map((e) => e.plane)); J.cargo = [cg.filter((f) => by.has(f.id)).length, cg.length];
    ok('מטוס מטען שיצא קיבל מכולות מהרכבת או ממשאית (airport:cargo)', J.cargo[0] > 0 && J.cargo[0] === J.cargo[1], `${J.cargo[0]} מתוך ${J.cargo[1]}`); }
  const line = (r) => `  ${r.f.id.padEnd(6)} ${r.f.type.slice(3, 5)} ${String(r.f.stand).padEnd(3)} ${String(r0(r.f.tUndock - r.f.tDock)).padStart(4)}ש׳ ` + KEYS.map((k) => (r.need.includes(k) ? (r.got(k) ? ' ✓' : ' ✗') : ' ·')).join('');
  const show = has('table') ? rows : rows.filter((r) => r.miss.length).slice(0, 12);
  if (show.length) { console.log(`\n  טיסה × שירות${has('table') ? '' : ' (רק עם חור, עד 12)'}: ` + KEYS.map((k) => HE[k]).join(' ')); for (const r of show) console.log(line(r)); }
  J.turns = rows.length; J.full = full; J.holes = holes; J.dwell = stat(rows.map((r) => r.f.tUndock - r.f.tDock));
  ok('כל מטוס שיצא קיבל את כל השירותים של הסוג שלו', rows.length > 0 && full === rows.length, `${full}/${rows.length} מלאים; עמידה: חציון ${J.dwell.med}, הארוכה ${J.dwell.max} שנ׳; חורים: ${Object.entries(holes).map(([k, n]) => `${HE[k]} ${n}`).join(', ') || 'אין'}`);
  if (rows.some((r) => r.claim)) ok('מה שהסדרן מדווח (ground.turn) הוא מה שנראה ברחבה', !lies.length, `${lies.length} ${lies.slice(0, 6).join(' ')}`); else console.log('  (ground.turn עוד לא קיים — הלוח של הסדרן לא נבדק)');
  for (const [kind, name, hard] of [['כלי בגוף מטוס', 'אף כלי לא נכנס לגוף של מטוס', 1], ['כלי בכנף', 'אף כלי לא פוגע בכנף', 1], ['כלי בכלי', 'כלים לא נכנסים זה בזה: פחות מ-3 בשעה', 0], ['מתחת לכנף בלי מגע', 'כלים לא נוסעים מתחת לכנף: פחות מ-3 בשעה', 0]]) { const h = X.hits.filter((q) => q.kind === kind); J[kind] = h.length; ok(name, hard ? !h.length : h.length < LIMIT.clash, `${h.length} זוגות${h.length ? ', ' + r0(h.reduce((s, q) => s + q.s, 0)) + ' שנ׳ ' : ''} ${ex(h)}`); }
  J.depot = Object.fromEntries([...X.depotBusy].map(([k, q]) => [k, `${q.max}/${q.n}`])); console.log('  כלים בשימוש בשיא: ' + Object.entries(J.depot).map(([k, v]) => `${k} ${v}`).join(', '));
}
if (want('bags')) {
  const outN = {}, inN = {}; for (const e of X.bagEv) { const o = e.dir === 'out' ? outN : inN; o[e.plane] = (o[e.plane] || 0) + (e.n || 0); } const some = done.filter((f) => f.bags && f.type !== 'AC-HC-01');
  const wUp = some.filter((f) => f.visit !== 'in' && f.bags.up !== f.bags.n), wIn = some.filter((f) => f.visit !== 'out' && f.bags.down !== f.bags.n), sum = (o) => Object.values(o).reduce((a, b) => a + b, 0);
  J.bags = { down: X.stats.bagsDown, up: X.stats.bagsUp, evIn: sum(inN), evOut: sum(outN) };
  ok('כל המזוודות של טיסה ירדו ועלו לפני הדחיפה', some.length > 0 && !wUp.length && !wIn.length, `${some.length} טיסות; ירדו ${J.bags.down}, עלו ${J.bags.up}${wUp.length ? '; לא עלו הכול: ' + wUp.slice(0, 5).map((f) => `${f.id} ${f.bags.up}/${f.bags.n}`).join(', ') : ''}`);
<<<<<<< HEAD
  const inBad = some.filter((f) => f.visit !== 'out' && f.st && !f.st.cargo && inN[f.id] !== f.bags.n && X.T - f.tDock > 400); ok('כל מה שנפרק הגיע לדלת הכבודה (airport:bags in)', !inBad.length, `${J.bags.evIn} מזוודות, חסרות טיסות: ${inBad.slice(0, 5).map((f) => `${f.id} ${inN[f.id] || 0}/${f.bags.n}`).join(', ') || 'אין'}`);
=======
  const inBad = some.filter((f) => f.visit !== 'out' && f.bags.n > 0 && f.st && !f.st.cargo && inN[f.id] !== f.bags.n && X.T - f.tDock > 400); ok('כל מה שנפרק הגיע לדלת הכבודה (airport:bags in)', !inBad.length, `${J.bags.evIn} מזוודות, חסרות טיסות: ${inBad.slice(0, 5).map((f) => `${f.id} ${inN[f.id] || 0}/${f.bags.n}`).join(', ') || 'אין'}`);
>>>>>>> 0e2b72eab
  const oBad = some.filter((f) => f.visit !== 'in' && f.st && !f.st.cargo && (outN[f.id] || 0) !== f.bags.n); ok('כל מה שעלה יצא מאולם המיון (airport:bags out)', some.some((f) => !f.st.cargo) && !oBad.length, `${J.bags.evOut} מזוודות; חסרות ${oBad.length} מתוך ${some.filter((f) => !f.st.cargo).length} טיסות נוסעים`);
}
if (!ONLY || ONLY === 'pax') {
  const jet = X.visits.filter((f) => f.tUndock && f.st.bridge && PAX_N[f.type] && f.pax), short = jet.filter((f) => (f.visit !== 'in' && f.pax.up < PAX_N[f.type]) || (f.visit !== 'out' && f.pax.down < PAX_N[f.type])); J.pax = { down: X.paxEv.filter((e) => e.dir === 'in').reduce((a, e) => a + e.n, 0), busDown: X.stats.paxDown || 0, busUp: X.stats.paxUp || 0 };
  ok('נוסעים: כל מטוס בשרוול יצא אחרי שכולם ירדו וכולם עלו', jet.length > 0 && !short.length, `${jet.length} טיסות, ${J.pax.down} יורדים; באוטובוס ${J.pax.busDown} ירדו, ${J.pax.busUp} עלו${short.length ? '; חסרים: ' + short.slice(0, 4).map((f) => `${f.id} ${f.pax.down}/${f.pax.up}/${PAX_N[f.type]}`).join(', ') : ''}`);
}
// --- דטרמיניזם ומהירות ---
if (!ONLY) { const m = Math.min(4, MIN), a = run({ seed: SEED, min: m, hz: HZ, quiet: true }).hash, b = run({ seed: SEED, min: m, hz: HZ, quiet: true }).hash; ok('דטרמיניזם: שתי הרצות זהות', a === b); }
J.ms = +X.cost.toFixed(4); J.pass = out.filter((o) => o.pass).length; J.total = out.length;
console.log(`  צעד של השדה (סימולציה בלבד): ${J.ms} מ"ש`); console.log(`\n${J.pass}/${J.total} עברו`);
const jf = opt('json', ''); if (jf) fs.writeFileSync(jf, JSON.stringify({ ...J, checks: out }, null, 1));
process.exitCode = bad && !has('soft') ? 1 : 0;
