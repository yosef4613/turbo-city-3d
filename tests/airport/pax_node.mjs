#!/usr/bin/env node
// r10-airport (188): הנוסעים של הטיסות (terminal/crowd.js, traffic/airport/pax.js) בלי דפדפן. node tests/airport/pax_node.mjs [--list]
// בכל שמונת השערים, כל סוג מטוס, כל חצי שנייה: אף נוסע לא בתוך קיר, דלפק, ספסל או עציץ; לא זה בתוך זה בתור; לא "קופץ"; וכולם נכנסים ויוצאים.
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..'), T = (p) => import(path.join(ROOT, 'src/systems/city/airport', p));
const { buildTerminalAll } = await T('terminal/build.js'), { makePlan } = await T('terminal/plan.js'), { makeArrivals } = await T('terminal/arrivals/plan.js'), { createWalker } = await T('terminal/walker.js'), { airportLayout } = await T('layout.js');
const { gateWays, paxAt, crowdSeats } = await T('terminal/crowd.js'), { paxPlan, PAX_N, inspectPath } = await import(path.join(ROOT, 'src/systems/traffic/airport/pax.js'));
const D = path.join(ROOT, 'data/world/'), w = JSON.parse(fs.readFileSync(D + 'world.json', 'utf8')); for (const f of w.parts) { const d = JSON.parse(fs.readFileSync(D + f, 'utf8')).data; for (const k in d) if (Array.isArray(d[k])) w[k] = (w[k] || []).concat(d[k]); }
const L = airportLayout(w), P = makePlan(L), A = makeArrivals(P), G = buildTerminalAll(P, L, A), down = A.ramps.find((r) => r.id === 'A-down'), list = process.argv.includes('--list');
let bad = 0; const ok = (n, c, i = '') => { if (!c) bad++; console.log(`${c ? '✓' : '✗'} ${n}${i ? ' — ' + i : ''}`); };
const boxes = G.colliders.boxes, r = 0.16, inBox = (x, z) => boxes.some((b) => { const dx = x - b.x, dz = z - b.z, lx = dx * b.c + dz * b.s, lz = -dx * b.s + dz * b.c; return Math.abs(lx) < b.hw + r - 0.02 && Math.abs(lz) < b.hd + r - 0.02; });
const seats = crowdSeats(G.spots), hits = new Map(), jump = [], close = [], nan = []; let samples = 0, seated = 0, maxQ = 0, missing = 0; const o = {};
for (const g of P.gates.filter((q) => q.rot)) {
  const W = gateWays(g, down), S = seats.get(g.gate) || [], types = Object.keys(PAX_N).filter((t) => (g.cls === 'E' ? true : ['AC-NB-01', 'AC-RJ-01', 'AC-QJ-01', 'AC-TP-01'].includes(t)));
  for (const type of types) { const Q = paxPlan(type); for (const dir of ['in', 'crewOff', 'crewOn', 'out']) {
    const e = { dir, n: Q[dir].n || Q.n, gap: Q[dir].gap, t0: 0, h: g.gate * 977 + Q.n }, last = new Map(), seen = new Set(), step = 0.5;
    for (let t = dir === 'out' ? -330 : dir === 'crewOn' ? -190 : 0; t < e.n * e.gap + 200; t += step) { const q = []; for (let i = 0; i < e.n; i++) {
      if (!paxAt(e, i, t, W, S[i] || null, o)) { last.delete(i); continue; } samples++; seen.add(i); if (![o.x, o.z, o.y, o.yaw].every(Number.isFinite)) { nan.push(g.gate + dir + i); continue; }
      const k = last.get(i); if (k && Math.hypot(o.x - k[0], o.z - k[1]) > 1.9 * step + 0.25) jump.push(`${g.gate} ${dir} ${i} ${t}: ${Math.hypot(o.x - k[0], o.z - k[1]).toFixed(1)}`); last.set(i, [o.x, o.z]);
      if (o.pose) { seated++; continue; } const leaving = S[i] && Math.hypot(o.x - S[i].x, o.z - S[i].z) < 0.7;
      if (!leaving && !(o.z > 50.7 && Math.abs(o.x - W.x) < 1) && o.y === 0 && inBox(o.x, o.z)) { const key = `${g.gate} ${dir} ${Math.round(o.x - W.x)},${Math.round(o.z)}`; hits.set(key, (hits.get(key) || 0) + 1); }
      if (dir === 'out' && o.v === 0) q.push([o.x, o.z]);
    } maxQ = Math.max(maxQ, q.length); for (let i = 0; i < q.length; i++) for (let j = i + 1; j < q.length; j++) if (Math.hypot(q[i][0] - q[j][0], q[i][1] - q[j][1]) < 0.4) close.push(`${g.gate} ${t}`); }
    missing += e.n - seen.size;
  } }
}
ok('כל הנוסעים של כל הסוגים ובכל השערים מופיעים', missing === 0 && nan.length === 0, `${samples} דגימות, ${seated} יושבים, עד ${maxQ} עומדים בתור; חסרים ${missing}, שגויים ${nan.length}`);
ok('אף נוסע לא בתוך קיר, דלפק, ספסל או עציץ', !hits.size, `${hits.size} מקומות: ${[...hits].sort((a, b) => b[1] - a[1]).slice(0, list ? 99 : 8).map(([k, n]) => `${k} (${n})`).join(' | ')}`);
ok('אף נוסע לא קופץ ממקום למקום', !jump.length, `${jump.length} ${jump.slice(0, 5).join(' | ')}`); ok('בתור לא עומדים זה בתוך זה', !close.length, `${close.length} ${close.slice(0, 4).join(' | ')}`);
{ const all = Object.keys(PAX_N).map((t) => [t, paxPlan(t)]); ok('כל סוג, בסדר: נוסעים יורדים, הצוות יורד, צוות חדש עולה, נוסעים עולים', all.every(([, q]) => q.in.at + q.n * q.in.gap <= q.crewOff.at && q.crewOff.at + q.crewOff.n * q.crewOff.gap <= q.crewOn.at && q.crewOn.at + q.crewOn.n * q.crewOn.gap <= q.out.at), all.map(([t, q]) => `${t.slice(3, 5)} ${q.n}: ${Math.round(q.in.at + q.n * q.in.gap)}→${Math.round(q.out.at)}–${Math.round(q.done)}`).join(', ')); }
{ const { shapeOf } = await import(path.join(ROOT, 'src/systems/traffic/airport/ground/plan.js')), hit = []; for (const t of Object.keys(PAX_N)) { const q = shapeOf(t), I = inspectPath(t, 0, 0, { x: 7.5, z: q.nz - 5 }); for (let i = 1; i < I.length; i++) for (let k = 0; k <= 40; k++) { const x = I[i - 1][0] + (I[i][0] - I[i - 1][0]) * k / 40, z = I[i - 1][1] + (I[i][1] - I[i - 1][1]) * k / 40; if (Math.abs(x) < q.R && z > q.nz && z < q.nz + q.L) hit.push(t); } } ok('הסיבוב של הקברניט לא עובר דרך גוף המטוס', !hit.length, [...new Set(hit)].join(' ')); }
void createWalker; process.exitCode = bad ? 1 : 0;
