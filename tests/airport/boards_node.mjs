#!/usr/bin/env node
// r10-flights: הלוחות מול המטוסים, בלי דפדפן. node tests/airport/boards_node.mjs [--min 30] [--seeds 3 | --seed 5] [--ideal] [--list]
// בכל 2 שנ' (האירוע 'airport:flights'): כל שורה — מטוס אמיתי או נחיתה מתוכננת: חברה = עטיפה, סוג, שער = עמדה, סטטוס = שלב;
// כל נחיתה שהוצגה נחתה בזמן או סומנה בעיכוב; השלט של כל שער ('airport:gate') = המטוס שבעמדה; אין שער עם שתי טיסות חונות;
// הלוח של הנוסעים: הקרוב תמיד נראה והישן לא ממלא; קפיצה של השעון (שינה) לא מבלבלת אותו; והנוסע (trip.js) תמיד מוצא טיסה ומספיק.
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..'), I = (p) => import(path.join(ROOT, 'src/systems/traffic/airport', p)), av = process.argv, opt = (k, d) => { const i = av.indexOf('--' + k); return i < 0 ? d : +av[i + 1]; };
const { airportLayout, PLANE_INFO, PASSENGER_AIRLINES } = await I('layout.js'), { createOps } = await I('ops.js'), { createGroundSim } = await I('ground/sim.js'), { createNoseSim } = await I('bigload_sim.js');
const { liveFlights, boardRows, gateFlight, pickFlight, STATUS, makePlan } = await import(path.join(ROOT, 'src/systems/city/airport/terminal/plan.js'));
const { ideal } = await import(path.join(ROOT, 'tests/airport/ideal_ground.mjs'));
const D = path.join(ROOT, 'data/world/'), w = JSON.parse(fs.readFileSync(D + 'world.json', 'utf8')); for (const f of w.parts) { const d = JSON.parse(fs.readFileSync(D + f, 'utf8')).data; for (const k in d) if (Array.isArray(d[k])) w[k] = (w[k] || []).concat(d[k]); }
const L = airportLayout(w), P = makePlan(L), mul = (a) => () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const LIV = ['aurelia:0', 'sunbeak:0', 'zebrano:0', 'coral:0', 'tidewind:1', 'skyline:0', 'crateway:0', 'boxline:0', 'mirage:0', 'confetti:0', 'swiftpak:0', 'pelicarga:0'];
const MIN = opt('min', 30), res = [], ok = (n, c, i = '') => { res.push(!!c); console.log(`${c ? '✓' : '✗'} ${n}${i ? ' — ' + i : ''}`); };
const ARR = { approach: ['ontime', 'approach', 'late'], flare: ['approach'], climb: ['late'], rollout: ['landed'], taxi_in: ['landed'], gatewait: ['landed'], docking: ['atgate'], parked: ['atgate'], undock: ['atgate'], pushback: ['atgate'], start: ['atgate'], tow_out: ['atgate'], ring_hold: ['atgate'] };
const DEP = { park_push: ['ontime'], park_start: ['ontime'], tow_in: ['ontime'], ring_hold: ['ontime'], approach: ['ontime'], flare: ['ontime'], rollout: ['ontime'], taxi_in: ['ontime'], docking: ['ontime'], parked: ['ontime', 'board', 'final', 'late'], undock: ['gone'], pushback: ['gone'], start: ['gone'], taxi_out: ['gone'], hold: ['gone'], lineup: ['gone'], roll: ['dep'], rotate: ['dep'], climb: ['dep'] };
const HERE = ['docking', 'parked', 'undock', 'pushback'], label = (s) => (s.gate ? String(s.gate) : s.cargo ? 'מטען' : s.ga ? 'פרטי' : (/\d+/.exec(s.name || '') || [s.id])[0]);
const pct = (a, p) => a.slice().sort((x, y) => x - y)[Math.floor((a.length - 1) * p)];

for (let seed = opt('seed', 1); seed <= (av.includes('--seed') ? opt('seed', 1) : opt('seeds', 3)); seed++) {
  let n = 0, rows = null, sim = 0; const news = [], clock = { tod: 10, day: 1, scale: 1 };
  const F = { add: () => ++n, remove() {}, set() {}, liveries: () => LIV };
  const ops = createOps({ ctx: { rng: () => mul(seed), clock }, layout: L, fleet: F, emit: (t, e) => { if (t === 'airport:flights') rows = e; else if (t === 'airport:gate') news.push(e); }, ground: av.includes('--ideal') ? ideal() : createGroundSim({ layout: L, rng: mul(seed + 50), emit() {} }), nose: createNoseSim(L, { seed, emit() {} }) });
  const bad = {}, hit = (k, v) => { (bad[k] = bad[k] || []).push(v); }, seen = new Map(), sign = new Map(), kinds = {}, arrUp = [], depUp = [], oldN = [], lastGate = new Map(), sale = [], air = [], trips = [];
  let gateN = 0, same = 0, parked2 = 0, jumps = 0, offJump = 0, lateRows = 0, allRows = 0, rebook = 0, missed = 0;
  const dt = 1 / 20, now = () => (clock.day - 1) * 1440 + clock.tod * 60, jump = (m) => { clock.tod += m / 60; while (clock.tod >= 24) { clock.tod -= 24; clock.day++; } };
  let pax = null; const rnd = mul(seed + 99);
  const jumpAt = new Map([[9, 30], [14, 30], [19, 480], [24, 360]]);   // המתנה בשער, שינה במלון, טיסה הלוך
  for (let k = 0; k < MIN * 60 / dt; k++) {
    jump(dt); sim += dt; rows = null; ops.update(dt);
    if (k % (60 / dt) === 0 && jumpAt.has(k * dt / 60)) { jump(jumpAt.get(k * dt / 60)); jumps++; offJump = sim + 3; }
    if (!rows || sim < offJump) { if (rows) for (const e of news.splice(0)) sign.set(e.gate, e); continue; }
    const live = ops.atc.live(), plans = ops.schedule.plans;
    // ---------- כל שורה = מטוס ----------
    for (const kind of ['arr', 'dep']) for (const r of rows[kind]) {
      allRows++; kinds[r.st] = (kinds[r.st] || 0) + 1; if (r.late) lateRows++;
      const p = live.find((q) => q.id === r.plane), q = p ? null : plans.find((x) => x.key === r.plane);
      if (!/^\d\d:\d\d$/.test(r.time) || !r.city || !r.he || !r.name) hit('צורה', JSON.stringify(r).slice(0, 90));
      if (p) {
        const A = String(p.livery).split(':')[0];
        if (A !== r.airline || p.type !== r.type) hit('חברה וסוג', `${r.flight} ${r.airline}/${r.type} — ${p.livery}/${p.type}`);
        if (p.stand && label(p.stand) !== r.gate) hit('שער', `${r.flight} ${r.gate} — ${p.stand.id}`);
        const phase = p.phase === 'climb' && p.around && kind === 'dep' ? 'approach' : p.phase;
        if (!((kind === 'arr' ? ARR : DEP)[phase] || []).includes(r.st)) hit('סטטוס', `${kind} ${r.flight} ${r.st} — ${p.phase}`);
        if (kind === 'dep' && r.pos !== (['park_push', 'park_start', 'tow_in', 'ring_hold'].includes(phase) ? -1 : ['approach', 'flare'].includes(phase) ? 0 : ['rollout', 'taxi_in', 'gatewait'].includes(phase) ? 1 : ['docking', 'parked'].includes(phase) ? 2 : 3)) hit('pos', `${r.flight} ${r.pos} — ${phase}`);
      } else if (q) {
        if (kind !== 'arr' || q.liv.split(':')[0] !== r.airline || q.type !== r.type || label(q.s) !== r.gate) hit('מתוכננת', `${r.flight} ${r.airline} ${r.gate} — ${q.liv} ${q.s.id}`);
        if (Math.abs(r.estT - now() - (q.tt - sim)) > 4) hit('שעה', `${r.flight} ${Math.round(r.estT - now())} — ${Math.round(q.tt - sim)}`);
      } else if (!(kind === 'dep' ? r.st === 'dep' : r.st === 'atgate')) hit('אין מטוס', `${kind} ${r.flight} ${r.st}`);
      if (r.late ? r.estT < r.t : r.estT > r.t + 47 && ['ontime', 'late'].includes(r.st)) hit('עיכוב לא מסומן', `${r.flight} ${r.time} ${r.est} ${r.st}`);
    }
    // ---------- כל נחיתה שהוצגה ----------
    const ids = new Set(rows.arr.map((r) => r.flight));
    for (const r of rows.arr) { const q = seen.get(r.flight) || { first: sim }; if (r.late) q.late = true; if (['landed', 'atgate'].includes(r.st)) { if (!q.done) { q.done = sim; q.diff = q.t != null ? now() - q.t : 0; q.jump = jumps; } } else { q.t = r.t; q.j = jumps; } seen.set(r.flight, q); }
    for (const [f, q] of seen) if (!q.done && !ids.has(f) && !q.gone) { q.gone = true; hit('נעלמה', f); }
    // ---------- השערים ----------
    for (const e of news.splice(0)) { gateN++; const o = sign.get(e.gate); if (o && JSON.stringify(o) === JSON.stringify(e)) same++; sign.set(e.gate, e); if (Object.keys(e).filter((x) => !['gate', 'stand', 'kind', 'airline', 'name', 'code', 'num', 'flight', 'city', 'plane', 'type', 'st'].includes(x)).length) hit('שדות', Object.keys(e).join()); }
    for (const s of new Set([...L.stands, ...live.map((p) => p.stand).filter(Boolean)])) {
      const at = live.filter((p) => p.stand === s && HERE.includes(p.phase)); if (at.length > 1) parked2++;
      if (!s.gate) continue;
      const g = sign.get(s.gate), p = at[0]; if (!g) { hit('שלט', 'אין ' + s.gate); continue; }
      if (p ? g.kind !== (p.visit === 'in' ? 'arr' : 'dep') || g.plane !== p.id || g.airline !== String(p.livery).split(':')[0] : g.kind === 'dep') hit('שלט', `${s.gate} ${g.kind} ${g.plane} — ${p && p.id + ' ' + p.phase}`);
      const src = g.plane && rows[g.kind].find((r) => r.plane === g.plane); if (g.plane && !(p && p.visit === 'in' && !src) && (!src || src.flight !== g.flight || src.st !== g.st || src.city !== g.city || src.gate !== String(g.gate))) hit('שלט מול לוח', `${s.gate} ${g.flight} ${g.st} — ${src && src.flight + ' ' + src.st}`);
      P.gates.find((q) => q.gate === s.gate).now = g;
    }
    // ---------- הלוח של הנוסעים: 7 שורות בחזית ובמגדל, 8 בטרמינל ----------
    const list = liveFlights(rows, clock.tod), m = clock.tod * 60;
    for (const f of list) { const r = rows[f.kind].find((q) => q.id === f.id); if (r.cargo || r.ga || String(f.gate) !== r.gate || f.st !== r.st || f.late !== r.late || STATUS[f.st].he !== r.he || STATUS[f.st].c !== r.c || Math.round(f.t - m) !== Math.round(r.t - now())) hit('טרמינל מול שדה', `${f.code} ${f.num}`); }
    const A7 = boardRows(list, m, 'arr', 7), D7 = boardRows(list, m, 'dep', 7);
    for (const [k2, R] of [['arr', A7], ['dep', D7]]) if (R.map((r) => r.f.id).join() !== rows[k2].filter((r) => !r.cargo).slice(0, 7).map((r) => r.id).join()) hit('סדר', k2);
    arrUp.push(A7.filter((r) => !['landed', 'atgate'].includes(r.st)).length); depUp.push(D7.filter((r) => !['gone', 'dep'].includes(r.st)).length);
    oldN.push(Math.max(A7.filter((r) => r.st === 'atgate').length, D7.filter((r) => r.st === 'dep').length));
    for (const gt of P.gates) { const f = gateFlight(list, gt); if (gt.now.plane && (!f || f.plane !== gt.now.plane)) hit('מסך השער', String(gt.gate)); }
    // ---------- הנוסע: קונה, הולך (120 שנ', לפעמים משתהה 4 דק'), ועולה; פספס — לטיסה הבאה ----------
    const need = () => 130; sale.push(pickFlight(list, P.gates, m, need) ? 1 : 0); air.push(PASSENGER_AIRLINES.filter((a) => pickFlight(list, P.gates, m, need, a)).length);
    if (!pax) { const a = PASSENGER_AIRLINES[Math.floor(rnd() * 8)], f = pickFlight(list, P.gates, m, need, a); if (f) pax = { f, t0: sim, slow: rnd() < 0.35, at: 0, air: a }, pax.at = sim + (pax.slow ? 300 : 120); }
    else {
      const f = list.find((q) => q.kind === 'dep' && q.airline === pax.f.airline && q.num === pax.f.num);
      if (!f || f.pos > 2) { if (!pax.slow) missed++; const nx = pickFlight(list, P.gates, m, () => 90, pax.f.airline) || pickFlight(list, P.gates, m, () => 90); if (nx) { pax.f = nx; pax.at = Math.max(pax.at, sim + 70); pax.slow = true; rebook++; } }
      else if (sim >= pax.at && f.pos === 2) { trips.push(sim - pax.t0); pax = null; }
    }
  }
  const fl = [...seen.values()], done = fl.filter((q) => q.done && q.t != null && q.j === q.jump), off = done.filter((q) => Math.abs(q.diff) > 34 && !q.late), bads = Object.entries(bad).map(([k, v]) => `${k} ×${v.length}: ${v.slice(0, 3).join(' · ')}`);
  console.log(`--- זרע ${seed}: ${MIN} דק', ${allRows} שורות, ${JSON.stringify(kinds)}`);
  ok('כל שורה היא מטוס אמיתי: חברה = עטיפה, סוג, שער = עמדה, סטטוס = שלב; והשורות בטרמינל זהות', !bads.length, bads.join(' | '));
  ok("כל נחיתה שהוצגה נחתה בזמן או סומנה בעיכוב", done.length >= MIN * 0.5 && !off.length, `${done.length} נחתו, סטייה חציונית ${Math.round(pct(done.map((q) => Math.abs(q.diff)), 0.5))} דק', ${done.filter((q) => q.late).length} סומנו בעיכוב${off.length ? ' · לא סומנו: ' + off.map((q) => Math.round(q.diff)).join() : ''}`);
  ok('אין עמדה עם שתי טיסות חונות', !parked2, String(parked2));
  ok("'airport:gate' נשלח רק כשמשהו בשורה התחלף", gateN > 20 && !same, `${gateN} אירועים ב-${MIN} דק'`);
  ok('הקרוב תמיד על הלוח, והישן לא ממלא אותו', Math.min(...arrUp) >= 3 && Math.min(...depUp) >= 2 && Math.max(...oldN) <= 2, `מ-7 שורות: נחיתות קרובות לפחות ${Math.min(...arrUp)} (חציון ${pct(arrUp, 0.5)}), המראות לפחות ${Math.min(...depUp)} (חציון ${pct(depUp, 0.5)}), שורות ישנות עד ${Math.max(...oldN)}`);
  ok('קפיצה של השעון לא הופכת את הלוח ל"עיכוב"', lateRows / allRows < 0.3, `${Math.round(100 * lateRows / allRows)}% מהשורות בעיכוב`);
  ok('הנוסע: תמיד יש טיסה שאפשר לתפוס, ומי שלא משתהה מספיק', sale.filter((x) => !x).length / sale.length < 0.05 && trips.length >= 3 && !missed, `יש טיסה ב-${Math.round(100 * sale.filter((x) => x).length / sale.length)}% מהזמן, ${pct(air, 0.5)} חברות (חציון) · ${trips.length} עלו, מקסימום ${Math.round(Math.max(...trips))} שנ' מהכרטיס · ${rebook} עברו לטיסה הבאה · פספסו בלי להשתהות ${missed}`);
}
console.log(`\n${res.filter(Boolean).length}/${res.length} עברו`); process.exit(res.every(Boolean) ? 0 : 1);
