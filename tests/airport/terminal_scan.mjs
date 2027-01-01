#!/usr/bin/env node
// סריקה מחושבת של כל השטח שהולכים בו בטרמינל, בשתי הקומות — בלי דפדפן (שניות): אותו קוד התנגשות של השחקן (walker.js) מול הגאומטריה עצמה.
// בודק: מקומות פתוחים שאי אפשר להגיע אליהם · מעברים צרים מ-0.8 מ' · חפצים שהולכים דרכם · רצפה חסרה · תקרה חסרה · קירות בלתי נראים ·
// קיר שרואים רק מצד אחד · והליכה בפועל (walker.step) מכל נקודה ליד קיר ל-8 כיוונים. node tests/airport/terminal_scan.mjs [--map=קובץ.ppm] [--list]
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..'), T = (p) => import(path.join(ROOT, 'src/systems/city/airport', p));
const { buildTerminalAll } = await T('terminal/build.js'), { makePlan, HALL } = await T('terminal/plan.js'), { makeArrivals, LOW } = await T('terminal/arrivals/plan.js'), { createWalker, rampY, LOWER_Y } = await T('terminal/walker.js'), { airportLayout } = await T('layout.js');
const D = path.join(ROOT, 'data/world/'), w = JSON.parse(fs.readFileSync(D + 'world.json', 'utf8')); for (const f of w.parts) { const d = JSON.parse(fs.readFileSync(D + f, 'utf8')).data; for (const k in d) if (Array.isArray(d[k])) w[k] = (w[k] || []).concat(d[k]); }
const arg = (k) => { const a = process.argv.find((q) => q.startsWith('--' + k)); return a ? a.split('=')[1] || true : null; };
const L = airportLayout(w), P = makePlan(L), A = makeArrivals(P), G = buildTerminalAll(P, L, A), RAMPS = A.ramps;
const mk = () => createWalker({ segs: G.colliders.segs.concat(G.arr.colliders.segs), boxes: G.colliders.boxes.concat(G.arr.colliders.boxes), cams: [] }, [], null, { bounds: [HALL, LOW], ramps: RAMPS });
const W = mk(), C = 0.25, X0 = HALL.x0, Z0 = 0, NX = Math.ceil((HALL.x1 - HALL.x0) / C), NZ = Math.ceil(52 / C), id = (i, j) => j * NX + i, cx = (i) => X0 + (i + 0.5) * C, cz = (j) => Z0 + (j + 0.5) * C;
const res = [], ok = (n, c, i = '') => { res.push(!!c); console.log(`${c ? '✓' : '✗'} ${n}${i ? ' — ' + i : ''}`); };
// ---------- הגאומטריה על הרשת ----------
const { bagHallGeo } = await T('terminal/baghall/build.js'), mesh = [bagHallGeo().main, G.main, ...G.parts.map((p) => p.geo)], low = [G.arr.lower], both = [G.arr.esc], grid = () => new Uint8Array(NX * NZ), maps = [0, 1].map(() => ({ solid: grid(), floor: grid(), ceil: grid(), free: grid(), reach: grid() }));
function raster(geo, lv) {
  const p = geo.attributes.position.array, ix = geo.index ? geo.index.array : null, n = ix ? ix.length : p.length / 3, kind = geo.attributes.aPar && geo.attributes.aPar.array, M = maps[lv], y0 = lv ? LOWER_Y : 0;
  for (let t = 0; t < n; t += 3) {
    const leaf = kind && Math.round(kind[(ix ? ix[t] : t) * 4]) === 17; // עלים: עוברים לידם
    const v = [0, 1, 2].map((k) => { const i = (ix ? ix[t + k] : t + k) * 3; return [p[i], p[i + 1] - y0, p[i + 2]]; }), lo = Math.min(v[0][1], v[1][1], v[2][1]), hi = Math.max(v[0][1], v[1][1], v[2][1]); if (hi < -0.2 || lo > 17) continue;
    const xs = v.map((q) => q[0]), zs = v.map((q) => q[2]); if (Math.min(...xs) > HALL.x1 || Math.max(...xs) < HALL.x0 || Math.max(...zs) < 0 || Math.min(...zs) > 52) continue;
    const e = [[v[1][0] - v[0][0], v[1][1] - v[0][1], v[1][2] - v[0][2]], [v[2][0] - v[0][0], v[2][1] - v[0][1], v[2][2] - v[0][2]]], nx = e[0][1] * e[1][2] - e[0][2] * e[1][1], ny = e[0][2] * e[1][0] - e[0][0] * e[1][2], nz = e[0][0] * e[1][1] - e[0][1] * e[1][0], nl = Math.hypot(nx, ny, nz) || 1, flat = Math.abs(ny / nl) > 0.9;
    const na = Math.max(1, Math.ceil(Math.hypot(...e[0]) / 0.12)), nb = Math.max(1, Math.ceil(Math.hypot(...e[1]) / 0.12)), big = na * nb > 4e4; // רצפה ותקרה ענקיות — לפי תאים
    const mark = (x, y, z) => { const i = Math.floor((x - X0) / C), j = Math.floor((z - Z0) / C); if (i < 0 || j < 0 || i >= NX || j >= NZ) return; const o = id(i, j); if (y > 0.12 && y < 1.75 && !leaf) M.solid[o] = 1; if (flat && Math.abs(y) < 0.06) M.floor[o] = 1; if (y > 2.2 && flat) M.ceil[o] = 1; };
    if (big && flat) { const a = v[0], b = v[1], c = v[2], den = (b[2] - c[2]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[2] - c[2]); for (let j = Math.max(0, Math.floor(Math.min(...zs) / C)); j < NZ && cz(j) < Math.max(...zs); j++) for (let i = Math.max(0, Math.floor((Math.min(...xs) - X0) / C)); i < NX && cx(i) < Math.max(...xs); i++) { const u = ((b[2] - c[2]) * (cx(i) - c[0]) + (c[0] - b[0]) * (cz(j) - c[2])) / den, q = ((c[2] - a[2]) * (cx(i) - c[0]) + (a[0] - c[0]) * (cz(j) - c[2])) / den; if (u >= -1e-3 && q >= -1e-3 && u + q <= 1.001) mark(cx(i), a[1], cz(j)); } continue; }
    for (let a = 0; a <= na; a++) for (let b = 0; b <= nb * (1 - a / na) + 1e-6; b++) { const s = a / na, u = Math.min(1 - s, b / nb); mark(v[0][0] + e[0][0] * s + e[1][0] * u, v[0][1] + e[0][1] * s + e[1][1] * u, v[0][2] + e[0][2] * s + e[1][2] * u); }
  }
}
mesh.forEach((g) => raster(g, 0)); low.forEach((g) => raster(g, 1)); raster(G.glass, 0); raster(G.arr.lowerGlass, 1); both.forEach((g) => { raster(g, 0); raster(g, 1); }); raster(G.arr.escGlass, 0); raster(G.arr.escGlass, 1);
// ---------- איפה הולכים, ולאן מגיעים מהכניסה ----------
const onRamp = (x, z) => RAMPS.some((r) => x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1);
for (const lv of [0, 1]) for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) if (!onRamp(cx(i), cz(j)) && !W.blocked(cx(i), cz(j), lv)) maps[lv].free[id(i, j)] = 1;
function flood(lv, seeds, free, out) { const q = []; for (const [x, z] of seeds) { const o = id(Math.floor((x - X0) / C), Math.floor((z - Z0) / C)); if (free[o] && !out[o]) { out[o] = 1; q.push(o); } } while (q.length) { const o = q.pop(), i = o % NX, j = (o - i) / NX; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const I = i + a, J = j + b; if (I < 0 || J < 0 || I >= NX || J >= NZ) continue; const n = id(I, J); if (free[n] && !out[n]) { out[n] = 1; q.push(n); } } } return out; }
flood(0, [[0, 2.5]], maps[0].free, maps[0].reach); flood(1, [[44, 38], [106, 8.3]], maps[1].free, maps[1].reach);
const where = (x, z, lv) => { const R = lv ? A.rooms : P.rooms; for (const k in R) { const r = R[k]; if (x > r.x0 && x < r.x1 && z > r.z0 && z < r.z1) return k; } for (const s of [...P.shops, ...P.food]) if (!lv && Math.abs(x - s.x) < s.w / 2 && z > s.z0 && z < s.z1) return s.id; return ''; };
/** קבוצות של תאים צמודים: [{x, z, n, w, d}] */
function groups(test, min = 4) { const seen = grid(), out = []; for (let o = 0; o < NX * NZ; o++) { if (seen[o] || !test(o)) continue; const q = [o]; seen[o] = 1; let n = 0, a = 1e9, b = -1, c = 1e9, d = -1, sx = 0, sz = 0; while (q.length) { const k = q.pop(), i = k % NX, j = (k - i) / NX; n++; sx += cx(i); sz += cz(j); a = Math.min(a, i); b = Math.max(b, i); c = Math.min(c, j); d = Math.max(d, j); for (let p = -1; p <= 1; p++) for (let r = -1; r <= 1; r++) { const I = i + p, J = j + r; if (I < 0 || J < 0 || I >= NX || J >= NZ) continue; const m = id(I, J); if (!seen[m] && test(m)) { seen[m] = 1; q.push(m); } } } if (n >= min) out.push({ x: +(sx / n).toFixed(1), z: +(sz / n).toFixed(1), n, w: +((b - a + 1) * C).toFixed(2), d: +((d - c + 1) * C).toFixed(2) }); } return out.sort((p, q) => q.n - p.n); }
const show = (L2, lv) => L2.slice(0, arg('list') ? 60 : 6).map((g) => `(${g.x}, ${g.z}) ${g.w}×${g.d}${where(g.x, g.z, lv) ? ' ' + where(g.x, g.z, lv) : ''}`).join(' · ');
const REPORT = []; let pts = 0;
for (const lv of [0, 1]) {
  const M = maps[lv], N = lv ? 'נחיתות' : 'המראות', bd = lv ? LOW : HALL, inB = (o) => { const x = cx(o % NX), z = cz((o - o % NX) / NX); return x > bd.x0 + 0.6 && x < bd.x1 - 0.6 && z > bd.z0 + 0.8 && z < bd.z1 - 0.8 && (lv || z > 24.8 || Math.abs(x) < 149); };
  const reach = M.reach.reduce((a, b) => a + b, 0); pts += reach;
  const near = (o, map, r) => { const i = o % NX, j = (o - i) / NX; for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) { const I = i + a, J = j + b; if (I >= 0 && J >= 0 && I < NX && J < NZ && map[id(I, J)]) return true; } return false; };
  const lost = groups((o) => M.free[o] && !M.reach[o] && inB(o), 8);
  // מעבר צר: מגיעים אליו ברדיוס של השחקן (0.28), אבל לא ברדיוס 0.4 — הכיס שמאחוריו גדול ממטר
  const wide = grid(); for (let o = 0; o < NX * NZ; o++) if (M.reach[o]) { const i = o % NX, j = (o - i) / NX; const clear = (x, z) => { for (const [a, b] of [[0.12, 0], [-0.12, 0], [0, 0.12], [0, -0.12]]) if (W.blocked(x + a, z + b, lv) && !onRamp(x + a, z + b)) return false; return true; }; if ([[0, 0], [0.11, 0], [-0.11, 0], [0, 0.11], [0, -0.11]].some(([a, b]) => clear(cx(i) + a, cz(j) + b))) wide[o] = 1; }
  const wr = flood(lv, lv ? [[46, 38], [106, 8.3]] : [[0, 3]], wide, grid()), narrow = groups((o) => wide[o] && !wr[o], 8), tight = groups((o) => M.reach[o] && !near(o, wr, 2), 10);
  const through = groups((o) => M.reach[o] && M.solid[o] && !onRamp(cx(o % NX), cz((o - o % NX) / NX)), 4), hole = groups((o) => M.reach[o] && !M.floor[o] && !onRamp(cx(o % NX), cz((o - o % NX) / NX)) && (lv || cz((o - o % NX) / NX) > 0.8), 6), sky = groups((o) => M.reach[o] && !M.ceil[o] && inB(o), 4), ghost = groups((o) => inB(o) && !M.free[o] && near(o, M.reach, 1) && !near(o, M.solid, 2) && !onRamp(cx(o % NX), cz((o - o % NX) / NX)), 6);
  // הליכה בפועל: מכל נקודה ליד קיר, 8 כיוונים, חצי שנייה — כמה כיוונים פתוחים, והאם יוצאים מכל נקודה למרחק של מטר וחצי
  const q = mk(); let edge = 0, stuck = []; for (let o = 0; o < NX * NZ; o++) { if (!M.reach[o]) continue; const i = o % NX, j = (o - i) / NX; if ((i + j) % 2 || (M.reach[id(Math.min(NX - 1, i + 1), j)] && M.reach[id(Math.max(0, i - 1), j)] && M.reach[id(i, Math.min(NZ - 1, j + 1))] && M.reach[id(i, Math.max(0, j - 1))])) continue; edge++; let best = 0; for (let k = 0; k < 8 && best < 0.5; k++) { q.place(cx(i), cz(j), k * Math.PI / 4, lv); for (let s = 0; s < 20; s++) q.step(1, 0, 0, 0, 1 / 60); best = Math.max(best, Math.hypot(q.st.x - cx(i), q.st.z - cz(j))); } if (best < 0.5) stuck.push([cx(i), cz(j)]); }
  REPORT.push({ lv, reach, edge, lost, narrow, tight, through, hole, sky, ghost, stuck });
  console.log(`— מפלס ${N}: ${reach} נקודות שמגיעים אליהן (${Math.round(reach * C * C)} מ"ר), ${edge} נקודות ליד קיר`);
  ok(`${N}: אין מקום פתוח שאי אפשר להגיע אליו`, !lost.length, `${lost.length} ${show(lost, lv)}`);
  ok(`${N}: אין מעבר צר מ-0.8 מ'`, !narrow.length && !tight.length, `${narrow.length + tight.length} ${show(narrow, lv)} | ${show(tight, lv)}`);
  ok(`${N}: אין חפץ שהולכים דרכו`, !through.length, `${through.length} ${show(through, lv)}`);
  ok(`${N}: יש רצפה בכל מקום`, !hole.length, `${hole.length} ${show(hole, lv)}`);
  ok(`${N}: יש תקרה בכל מקום`, !sky.length, `${sky.length} ${show(sky, lv)}`);
  ok(`${N}: אין קיר בלתי נראה`, !ghost.length, `${ghost.length} ${show(ghost, lv)}`);
  ok(`${N}: לא נתקעים — מכל נקודה ליד קיר זזים חצי מטר לפחות`, !stuck.length, `${stuck.length} ${stuck.slice(0, 8).map((s) => s.map((v) => v.toFixed(1)).join(',')).join(' · ')}`);
}
if (arg('map')) { // מפה מלמעלה: אפור — הולכים, כהה — חפץ, אדום — דרכו, כתום — לא מגיעים, סגול — קיר לא נראה, כחול — רצפה חסרה, צהוב — צר
  const H = NZ * 2 + 12, px = Buffer.alloc(NX * H * 3, 20), put = (x, y, c) => { const o = (y * NX + x) * 3; px[o] = c[0]; px[o + 1] = c[1]; px[o + 2] = c[2]; };
  for (const lv of [0, 1]) { const M = maps[lv]; for (let o = 0; o < NX * NZ; o++) { const i = o % NX, j = (o - i) / NX, y = j + lv * (NZ + 12); put(i, y, M.reach[o] ? (M.solid[o] ? [230, 40, 40] : !M.floor[o] ? [40, 90, 255] : [196, 190, 178]) : M.free[o] && (lv || j * C > 24.8 || Math.abs(cx(i)) < 149) ? [255, 150, 30] : M.solid[o] ? [74, 82, 92] : [36, 40, 46]); }
    const R = REPORT[lv], paint = (L2, c) => { for (const g of L2) for (let a = Math.floor((g.x - g.w / 2 - X0) / C); a <= (g.x + g.w / 2 - X0) / C; a++) for (const b of [g.z - g.d / 2, g.z + g.d / 2]) { const y = Math.floor(b / C); if (a >= 0 && a < NX && y >= 0 && y < NZ) put(a, y + lv * (NZ + 12), c); } }; paint(R.ghost, [190, 80, 255]); paint(R.narrow, [255, 235, 60]); paint(R.tight, [255, 235, 60]); }
  fs.writeFileSync(arg('map'), Buffer.concat([Buffer.from(`P6 ${NX} ${H} 255\n`), px]));
}
// ---------- מסלול לאורך כל הקירות: תחנה צמודה לקיר כל gap מטר, והדרך ביניהן ----------
// (סף הדלתות לא במסלול: שם יוצאים מהבניין)
const exitAt = (x, z, lv) => (lv ? Math.abs(x - A.exitTaxi.x) < A.exitTaxi.w / 2 + 0.6 && z < A.exitTaxi.z + 1.8 : z < 1.8 && [0, -9, 9].some((d) => Math.abs(x - d) < 2.6));
function route(gap, pi = 1, pn = 1) {
  const plan = [];
  for (const lv of [0, 1]) {
    const M = maps[lv], safe = grid(); for (let o = 0; o < NX * NZ; o++) if (M.reach[o]) { const i = o % NX, j = (o - i) / NX; if (exitAt(cx(i), cz(j), lv)) continue; safe[o] = [[0.1, 0], [-0.1, 0], [0, 0.1], [0, -0.1]].every(([a, b]) => !W.blocked(cx(i) + a, cz(j) + b, lv)) ? 1 : 0; }
    // תחנות: נקודות צמודות לקיר, אחת לכל ~5 מ'; הסדר — הקרובה ביותר לאורך המסלול
    let st = []; for (let o = 0; o < NX * NZ; o++) { if (!safe[o]) continue; const i = o % NX, j = (o - i) / NX; if (safe[id(Math.min(NX - 1, i + 1), j)] && safe[id(Math.max(0, i - 1), j)] && safe[id(i, Math.min(NZ - 1, j + 1))] && safe[id(i, Math.max(0, j - 1))]) continue; if (!st.some((q) => Math.hypot(q[0] - i, q[1] - j) < gap / C)) st.push([i, j]); }
    st.sort((a, b) => a[0] - b[0] || a[1] - b[1]); st = st.slice(Math.floor(st.length * (pi - 1) / pn), Math.floor(st.length * pi / pn));
    const seen = new Set([0]), order = [st[0]]; while (seen.size < st.length) { const c = order[order.length - 1]; let b = -1, d = 1e9; st.forEach((q, k) => { if (!seen.has(k)) { const e = Math.hypot(q[0] - c[0], q[1] - c[1]); if (e < d) { d = e; b = k; } } }); seen.add(b); order.push(st[b]); }
    for (let k = 0; k + 1 < order.length; k++) { // הדרך בין שתי תחנות (חיפוש לרוחב), מקוצרת לפינות
      const s = id(...order[k]), t = id(...order[k + 1]), from = new Map([[s, -1]]); let q = [s], hit = false; while (q.length && !hit) { const nq = []; for (const o of q) { if (o === t) { hit = true; break; } const i = o % NX, j = (o - i) / NX; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) { const n = id(i + a, j + b); if (safe[n] && !from.has(n) && safe[id(i + a, j)] && safe[id(i, j + b)]) { from.set(n, o); nq.push(n); } } } q = nq; }
      if (!hit) continue; const path0 = []; for (let o = t; o >= 0; o = from.get(o)) path0.unshift([cx(o % NX), cz((o - o % NX) / NX)]); const p = [path0[0]]; for (let a = 1; a + 1 < path0.length; a++) { const u = path0[a - 1], v = path0[a], x = path0[a + 1]; if (Math.abs((v[0] - u[0]) * (x[1] - v[1]) - (v[1] - u[1]) * (x[0] - v[0])) > 1e-6) p.push(v); } p.push(path0[path0.length - 1]); plan.push({ lv, p });
    }
  }
  return plan;
}
// הליכה בקוד של השחקן (walker.step, ריצה) לאורך כל המסלול הצפוף
{ const q = mk(), plan = route(5); let m = 0; const bad = [];
  for (const L of plan) { q.place(L.p[0][0], L.p[0][1], 0, L.lv); for (let i = 1; i < L.p.length; i++) { const [x, z] = L.p[i], d0 = Math.hypot(x - q.st.x, z - q.st.z); let d = d0; for (let n = 0; n < d0 / 5.2 * 180 + 60 && d > 0.12; n++) { q.st.yaw = Math.atan2(x - q.st.x, -(z - q.st.z)); q.step(1, 0, d > 0.5 ? 1 : 0, 0, 1 / 60); d = Math.hypot(x - q.st.x, z - q.st.z); } m += d0; if (d > 0.4) { bad.push([q.st.x.toFixed(1), q.st.z.toFixed(1), L.lv]); break; } } }
  ok('הליכה לאורך כל הקירות, שתי הקומות: לא נתקעים', !bad.length, `${plan.length} קטעים, ${Math.round(m)} מ', תקיעות: ${bad.length} ${bad.slice(0, 8).map((b) => b.join(',')).join(' · ')}`); }
// ---------- הליכה ממשית במקשים, בדפדפן: מסלול לאורך כל הקירות בשתי הקומות ( --walk=<תיקיית בנייה> , ‏--part=1/2 ) ----------
if (arg('walk')) {
  const { chromium } = await import('playwright'), { serve } = await import('../../tools/serve.mjs'), [pi, pn] = String(arg('part') || '1/1').split('/').map(Number);
  const plan = route(Number(arg('gap')) || 13, pi, pn).filter((q) => q.p.some((c) => c[0] >= (Number(arg('from')) || -1e9)));
  console.log(`מסלול: ${plan.length} קטעים, ${Math.round(plan.reduce((a, L) => a + L.p.reduce((b, q, i) => b + (i ? Math.hypot(q[0] - L.p[i - 1][0], q[1] - L.p[i - 1][1]) : 0), 0), 0))} מ'`); if (arg('dry')) process.exit(0);
  const sv = await serve(arg('walk'), 0), br = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] }), page = await br.newPage({ viewport: { width: 320, height: 180 } }); page.setDefaultTimeout(90000);
  await page.goto(sv.url + '?test&nosave&nomenu&quality=low&tod=12'); await page.waitForFunction(() => document.body.dataset.state === 'ready');
  await page.evaluate(() => { const T = window.__TC3D, q = T.api('player'); T.step(5); if (q.mode() === 'drive') { q.exit(); T.step(40); } const tm = T.api('city').terminal(), d = tm.door(); q.teleport(d.x, d.z, Math.PI); T.step(5); tm.enter(); });
  await page.waitForFunction(() => { window.__TC3D.step(1); return window.__TC3D.api('city').terminal().inside(); }, null, { polling: 300 });
  // טרקלין העסקים נעול עד שמשלמים: קונים כניסה, כדי ללכת גם בו
  const R = P.rooms.lounge; await page.evaluate(([x, z]) => { const T = window.__TC3D; T.api('city').terminal().walkTo(x, z, 0, 0, 0); T.step(3); T.input.tap('action'); T.step(3); }, [R.door, R.z1 + 1.2]);
  await page.keyboard.press('Digit1'); if (await page.evaluate(() => window.__TC3D.state().ui.digitPicks)) await page.keyboard.press('KeyF'); await page.evaluate(() => window.__TC3D.step(5)); ok('כניסה לטרקלין נקנתה', await page.evaluate(() => window.__TC3D.api('city').terminal().loungePaid()));
  const T0 = Date.now(); let m = 0, bad = []; for (let k = 0; k < plan.length; k += 6) { const r = await page.evaluate((legs) => { const T = window.__TC3D, tm = T.api('city').terminal(), out = { m: 0, bad: [] }; T.input.hold('boost');
    for (const L of legs) { tm.walkTo(L.p[0][0], L.p[0][1], 0, 0, L.lv); for (let i = 1; i < L.p.length; i++) { const [x, z] = L.p[i], a0 = tm.pos(), d0 = Math.hypot(x - a0.x, z - a0.z); let d = d0, n = 0, still = 0, lx = a0.x, lz = a0.z; for (; n < d0 / 5.2 * 60 * 3 + 60; n += 2) { const p = tm.pos(); if (!tm.inside()) { out.bad.push(['יצא מהבניין', x, z, L.lv]); return out; } d = Math.hypot(x - p.x, z - p.z); if (d < 0.12) break; if (n && Math.hypot(p.x - lx, p.z - lz) < 0.01) still++; else still = 0; if (still > 12) break; lx = p.x; lz = p.z; tm.walkTo(p.x, p.z, Math.atan2(x - p.x, -(z - p.z)), 0, L.lv); T.input.hold('up'); T.step(d < 0.6 ? 1 : 2); } out.m += d0; if (d >= 0.45) { const p = tm.pos(); out.bad.push([L.p[i - 1].join('/') + '→', +p.x.toFixed(1), +p.z.toFixed(1), +x.toFixed(1), +z.toFixed(1), L.lv]); break; } } } T.input.release('up'); T.input.release('boost'); return out; }, plan.slice(k, k + 6)); m += r.m; bad.push(...r.bad); if (arg('v')) console.log(`${k}/${plan.length} ${Math.round(m)} מ' ${r.bad.map((b) => b.join(',')).join(' · ')} ${Math.round((Date.now() - T0) / 1000)} שנ'`); }
  ok(`הליכה במקשים לאורך הקירות (חלק ${pi}/${pn}): לא נתקעים`, !bad.length, `${plan.length} קטעים, ${Math.round(m)} מ', תקיעות: ${bad.length} ${bad.slice(0, 8).map((b) => b.join(',')).join(' · ')}`); await br.close(); await sv.close();
}
if (arg('json')) fs.writeFileSync(arg('json'), JSON.stringify(REPORT));
console.log(`\n${pts} נקודות נבדקו · ${res.filter(Boolean).length}/${res.length} עברו`); process.exit(res.every(Boolean) ? 0 : 1);
