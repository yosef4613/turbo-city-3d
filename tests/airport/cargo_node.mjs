// אזור התובלה (189): מסלול המכולות בלי דפדפן. node tests/airport/cargo_node.mjs [דקות]
import { createCargoSim, N_TR } from '../../src/systems/traffic/airport/cargo/sim.js';
import { createPortSim } from '../../src/systems/port/sim.js';
import { PLANE_INFO } from '../../src/systems/traffic/airport/layout.js';
import { CARGO_STANDS } from '../../src/shared/airfield_ext.js';
let bad = 0; const ok = (n, p, i = '') => { if (!p) bad++; console.log((p ? '✔ ' : '✘ ') + n + (i !== '' ? ' — ' + i : '')); };
const MIN = Number(process.argv[2] || 60);
// GAP — כמה שניות עמדה ריקה בין מטוס למטוס: 900 — כ-12 טיסות מטען בשעה; 150 — עומס שלא יקרה, רק כדי לראות שלא ננעלים
for (const [seed, GAP] of [[3, 900], [11, 900], [29, 900], [5, 150], [17, 150], [41, 300], [57, 150]]) {
  let a = seed; const rng = { next: () => { a = (a * 1664525 + 1013904223) >>> 0; return a / 4294967296; } };
  const P = createPortSim({ rng, groundAt: () => 2.6, rail: null });
  const stands = [{ id: 'K1', x: 1550, zNose: 3435, load: 'nose', types: ['AC-HC-01', 'AC-CG-01'] }, { id: 'K2', x: 1623, zNose: 3435, load: 'side', box: { z: 3449 }, types: ['AC-CG-01'] }, ...CARGO_STANDS.filter((s) => s.cls === 'E')];
  // רכבת: 4 מכולות כל 6 דקות
  const W = [null, null, null, null]; let trainT = 30, here = false, wait = 0;
  const rail = { x: 1560, z: 3393, top: 12.7, deck: 4.9, here: () => here, loaded: () => W.filter((u) => u && !u.back).length, next: () => W.findIndex((u) => u && !u.back), free: () => W.findIndex((u) => !u), open: (i) => !W[i], put: (i, u) => { u.back = true; W[i] = u; }, ready: () => true, take: (i) => { const u = W[i]; W[i] = null; return u; } };
  const C = createCargoSim({ ledger: P, rng, gY: 3.05, stands, rail });
  // מטוסים: כל עמדה מתמלאת מחדש. 90 שנ' בין אחד לשני
  const planes = []; let id = 0; const gone = [];
  const spawn = (s) => { const type = s.types[Math.floor(rng.next() * s.types.length)], big = type === 'AC-HC-01' && planes.some((p) => p.type === type); planes.push({ id: 'X' + ++id, type: big ? 'AC-CG-01' : type, info: PLANE_INFO[big ? 'AC-CG-01' : type], stand: s, phase: 'approach', t: 0, open: 0 }); };
  stands.forEach((s, i) => { spawn(s); planes[i].t = -i * GAP / 4; });
  const dt = 1 / 15; let dumped = false, close = 1e9, closeT = '', stuck = 0, maxStay = 0; const seenAll = new Map(), journeys = new Set();
  for (let T = 0; T < MIN * 60; T += dt) {
    if ((trainT -= dt) < 0) { if (!here) { here = true; for (let i = 0; i < 4; i++) { const u = P.makeUnit('40'); P.stage(u, 'train'); W[i] = u; } trainT = 1e9; } } wait = here ? wait + dt : 0; if (here && !rail.loaded() && wait > 20 && !C.wantRail()) { here = false; trainT = 240; W.forEach((u, i) => { if (u) P.kill(u); W[i] = null; }); }
    for (const p of planes) { p.t += dt; if (p.phase === 'approach' && p.t > 20) { p.phase = 'taxi_in'; p.t = 0; } else if (p.phase === 'taxi_in' && p.t > 130) { p.phase = 'parked'; p.t = 0; } else if (p.phase === 'parked') { if (p.info.visor) { const want = p.t > 8 && !p.dep; C.visor(p, want && p.open > 0.98); if (want) p.open = Math.min(1, p.open + dt / 10); else if (C.clear(p)) p.open = Math.max(0, p.open - dt / 10); } if (p.t > 300 && C.ready(p)) p.dep = true; if (p.dep && p.open <= 0) { maxStay = Math.max(maxStay, p.t); p.phase = 'climb'; p.t = 0; } } else if (p.phase === 'climb' && p.t > 60) { p.phase = 'gone'; gone.push(p); if (p.boxes) for (const u of p.boxes) journeys.add(u.boxes[0].hist.join('>')); } }
    C.step(dt, planes);
    for (let i = planes.length - 1; i >= 0; i--) if (planes[i].phase === 'gone') { const s = planes[i].stand; planes.splice(i, 1); spawn(s); planes[planes.length - 1].t = -GAP; }
    // מרחקים בין גוררים: שלוש נקודות על כל אחד
    if ((T * 15 | 0) % 5 === 0) { const pts = C.S.tr.map((t) => [-3, 3, 9].map((k) => (k < 0 ? [t.x - Math.sin(t.h) * k, t.z + Math.cos(t.h) * k] : [t.x - Math.sin(t.th) * k, t.z + Math.cos(t.th) * k]))); for (let i = 0; i < N_TR; i++) for (let j = i + 1; j < N_TR; j++) for (const p of pts[i]) for (const q of pts[j]) { const d = Math.hypot(p[0] - q[0], p[1] - q[1]); if (d < close) { close = d; closeT = `${T | 0}s ${p.map(Math.round)}`; } } }
    for (const t of C.S.tr) stuck = Math.max(stuck, t.wait);
    if (stuck > 185 && !dumped) { dumped = true; const q = C.snapshot(); console.log('נתקע', T | 0); for (const k of ['tr', 'stands']) for (const r of q[k]) console.log('  ', JSON.stringify(r)); console.log('  rtg', C.rtg.job ? C.rtg.ph : '-', C.rtg.queue.length, 'rail', C.rail.job ? C.rail.ph : '-', 'who', [...C.S.stands.values()].map((v) => v.s.id + ':' + (v.who ? v.who.i : '-')).join(' ')); }
    // מכולה אחת — מקום אחד, ובלי קפיצות
    if ((T * 15 | 0) % 3 === 0) for (const u of P.S.units) { if (u.hidden || u.wagon || u.stage === 'ship' || u.stage === 'stack' || u.stage === 'train') { seenAll.delete(u); continue; } const o = seenAll.get(u); if (o) { const d = Math.hypot(o[0] - u.x, o[2] - u.z) + Math.abs(o[1] - u.y); if (d > 3.2) { bad++; console.log('קפיצה', T | 0, u.stage, d.toFixed(1), o.map(Math.round), [u.x, u.y, u.z].map(Math.round)); seenAll.delete(u); if (bad > 12) process.exit(1); } o[0] = u.x; o[1] = u.y; o[2] = u.z; } else seenAll.set(u, [u.x, u.y, u.z]); }
  }
  const st = C.S.stats;
  const calm = GAP > 500;
  ok(`זרע ${seed}, רווח ${GAP}: מכולות למטוסים ומהם`, st.toPlane >= gone.length && st.fromPlane >= gone.length * 1.6, JSON.stringify(st) + ` בחצר ${C.count(true)}+${C.count(false)}`);
  if (calm) ok('  מכולות מהמטוסים חוזרות ברכבת', st.railBack >= 4, st.railBack);
  ok('  מהרכבת אל מטוס שהמריא', [...journeys].some((h) => /train>rail>tractor>rtg>airyard>rtg>tractor.*>plane$/.test(h)), [...journeys][0]);
  ok('  מטוס לא מחכה למטען מעל 11 דקות, ואין איחורים', !calm || (maxStay < 660 && !st.late), Math.round(maxStay) + ' שנ\', ' + gone.length + ' טיסות');
  ok('  גוררים לא נוגעים זה בזה', close > 3.2, close.toFixed(1) + ' מ\' ' + closeT);
  ok('  אף גורר לא עומד מעל 3 דקות', stuck < 180, Math.round(stuck));
}
process.exit(bad ? 1 : 0);
