#!/usr/bin/env node
// r9-planes: מסוקי העבודה (src/systems/air/work.js) בלי דפדפן, מול הבניינים והשטח האמיתיים. node tests/air/work_node.mjs [--trace] [--min 40]
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..'), av = process.argv, trace = av.includes('--trace'), MIN = av.includes('--min') ? +av[av.indexOf('--min') + 1] : 40;
const D = path.join(ROOT, 'data/world/'), w = JSON.parse(fs.readFileSync(D + 'world.json', 'utf8')); for (const f of w.parts) { const d = JSON.parse(fs.readFileSync(D + f, 'utf8')).data; for (const k in d) if (Array.isArray(d[k])) w[k] = (w[k] || []).concat(d[k]); }
const T = await import(path.join(ROOT, 'src/shared/terrain.js')), { createWork } = await import(path.join(ROOT, 'src/systems/air/work.js'));
const h = (x, z) => T.heightAt(x, z), wet = (x, z) => h(x, z) < -0.05;
const B = w.buildings.map((b) => { const X = b.poly.map((p) => p[0]), Z = b.poly.map((p) => p[1]), x0 = Math.min(...X), x1 = Math.max(...X), z0 = Math.min(...Z), z1 = Math.max(...Z); return { x0, x1, z0, z1, y: Math.max(0, h((x0 + x1) / 2, (z0 + z1) / 2)) + (b.h || 10), b }; }), cell = new Map(); for (const b of B) for (let i = Math.floor(b.x0 / 100); i <= Math.floor(b.x1 / 100); i++) for (let j = Math.floor(b.z0 / 100); j <= Math.floor(b.z1 / 100); j++) { const k = i * 1000 + j; if (!cell.has(k)) cell.set(k, []); cell.get(k).push(b); }
const inB = (x, z) => (cell.get(Math.floor(x / 100) * 1000 + Math.floor(z / 100)) || []).filter((b) => x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1), top = (x, z) => inB(x, z).reduce((m, b) => Math.max(m, b.y), -1e9);
const N = { x: 1, y: 0, z: 0 }, UP = { x: 0, y: 1, z: 0 };
function ray(o, d, far) { if (d.y < -0.5) { const y = top(o.x, o.z); return y > -1e8 && y < o.y ? { distance: o.y - y, point: { y }, normal: UP } : null; } for (let s = 0; s < far; s += 4) { const y = top(o.x + d.x * s, o.z + d.z * s); if (y > o.y) return { distance: s, normal: N, point: { y: o.y } }; } return null; }
const hosp = w.buildings.find((b) => b.poi === 'hospital'), hx = 2640, hz = 1310; let fireHeat = 0; const F = { hits: 0, spots9: () => (fireHeat > 0 ? [{ x: 1700, y: 25, z: 1500, heat: fireHeat }] : []), air: { spray() { F.sprayed = true; }, drop() { F.hits++; fireHeat -= 0.0012; } } };
const S = { world: { heightAt: h, isWater: wet, waterLevel: () => 0 }, city: { raycast: ray, onRoad: () => false, collidersNear: () => [] }, traffic: { fire: () => F }, render: { scene: () => ({ add() {} }), camera: () => null }, player: {}, audio: {}, vehicles: {} };
const api = (id) => (id === 'vehicles' ? { air: { actor: () => null, is: () => false, state: () => null, pad: () => ({ x: hx, y: (top(hx, hz) > 0 ? top(hx, hz) : 30), z: hz, heading: 0 }) } } : S[id]), call = (id, fn, ...a) => (S[id] && S[id][fn] ? S[id][fn](...a) : undefined), clock = { day: 2, tod: 11 };
const W = createWork({ ctx: { clock }, call, api }); let bad = 0; const ok = (n, c, i = '') => { if (!c) bad++; console.log(`${c ? '✓' : '✗'} ${n}${i ? ' — ' + i : ''}`); };
const last = {}, since = {}, seen = {}, hits = [], stuck = []; let air = 0, landed = {}, jump = 0; const pp = {};
const DT = 1 / 30; for (let t = 0; t < MIN * 60; t += DT) {
  if (Math.abs(t - 300) < DT / 2 || Math.abs(t - 1500) < DT / 2) fireHeat = 1;
  W.update(DT); if (Math.round(t / DT) % 6) continue; const L = W.state(); let up = 0;
  for (const s of L) {
    const k = s.mode + s.i; (seen[s.id] = seen[s.id] || new Set()).add(s.mode); if (last[s.id] !== k) { if (trace) console.log(Math.round(t), s.id, s.mode, s.i, s.x, s.y, s.z, s.load || ''); if (s.mode === 'rest' && last[s.id] && last[s.id] !== 'rest0') landed[s.id] = (landed[s.id] || 0) + 1; last[s.id] = k; since[s.id] = t; } else if (s.mode !== 'rest' && s.mode !== 'warm' && t - since[s.id] > 200) { stuck.push([s.id, k, s.x, s.y, s.z]); since[s.id] = t; }
    if (!['rest', 'warm'].includes(s.mode)) up++; const r = top(s.x, s.z); if (['go', 'drop'].includes(s.mode) && s.y < r - 1 && hits.length < 10) hits.push([s.id, s.x, s.y, s.z, Math.round(r)]);
    const q = pp[s.id]; if (q && s.n && Math.hypot(s.x - q.x, s.z - q.z) > 22) jump++; pp[s.id] = { x: s.x, z: s.z };
  } air = Math.max(air, up);
}
ok('כולם יצאו וחזרו למשטח', ['medevac', 'rescue', 'cargo', 'fire'].every((k) => landed[k] > 0), JSON.stringify(landed));
ok('אף מסוק לא עבר דרך בניין', !hits.length, JSON.stringify(hits.slice(0, 4))); ok('אף אחד לא נתקע', !stuck.length, JSON.stringify(stuck.slice(0, 4))); ok('עד שלושה באוויר, ובלי קפיצות', air <= 3 && !jump, `${air}, ${jump}`);
ok('מסוק הכיבוי שאב והטיל עד שהאש כבתה', F.sprayed && F.hits > 50 && fireHeat <= 0.03, `${F.hits}, ${fireHeat.toFixed(2)}`);
clock.day = 6; clock.tod = 19; const n0 = W.state().map((s) => s.n); W.reset(); for (let t = 0; t < 900; t += DT) W.update(DT); ok('גם ביום השישי בערב טסים', W.state().some((s, i) => s.n !== n0[i])); void hosp;
process.exitCode = bad ? 1 : 0;
