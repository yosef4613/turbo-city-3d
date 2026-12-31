#!/usr/bin/env node
// תא המטען הנפתח (r8-trunk), בלי דפדפן: לכל דגם שיש לו תא — המכסה בקו של המידות, צד חיצוני וצד פנימי שזזים יחד, הפתח נקי מפח,
// רצפה ודפנות מאחוריו, המטען נכנס בגובה, וגם רכב במידות אחרות (עיצוב מחדש) מקבל מכסה תקין.   node tests/vehicles/trunk.mjs
import { TYPES, mkInfo } from '../../src/systems/vehicles/specs.js';
import { buildCar, buildL1 } from '../../src/systems/vehicles/mesh_car.js';
import { trunkReach, trunkSweep, trunkLimit } from '../../src/systems/vehicles/trunk_plan.js';
import { bodyOf, styled, fitsOf } from '../../src/systems/vehicles/tune.js';
import { surf } from '../../src/systems/vehicles/body.js';
let bad = 0; const ok = (n, c, i = '') => { if (!c) bad++; console.log(`${c ? '✓' : '✗'} ${n}${i !== '' ? ' — ' + i : ''}`); };
const KEYS = ['shell', 'glass', 'detail', 'lights'];
function* each(G) {
  for (const k of KEYS) {
    const A = G[k].attributes, P = A.position.array, D = k === 'shell' || k === 'glass' ? A.aDoor.array : A.aGrp.array.map((g) => Math.floor(g / 100 + 1e-3) % 9); // 9 — חלל התא: לא זז
    for (let i = 0; i < D.length; i += 3) {
      const p = [0, 1, 2].map((j) => [P[(i + j) * 3], P[(i + j) * 3 + 1], P[(i + j) * 3 + 2]]), u = p[1].map((x, q) => x - p[0][q]), v = p[2].map((x, q) => x - p[0][q]);
      const c = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...c);
      if (!(l > 1e-9) && l === l) continue;
      yield { k, p, c: [0, 1, 2].map((q) => (p[0][q] + p[1][q] + p[2][q]) / 3), n: c.map((x) => x / l), a: l / 2, g: D[i], mixed: D[i] !== D[i + 1] || D[i] !== D[i + 2] };
    }
  }
}
const area = (l) => l.reduce((n, q) => n + q.a, 0);
const no = {}, add = (k, s) => (no[k] = no[k] || []).push(s);
const count = {}; let most = 0, who = '', n = 0;
function check(info, t) {
  const G = buildCar(info, 0), T = G.hinge && G.hinge.t, has = bodyOf(info) && info.kind !== 'bus';
  const N = KEYS.reduce((m, k) => m + G[k].attributes.position.count / 3, 0); if (N > most) { most = N; who = t; }
  if (!T) { if (has && info.kind !== 'truck' && !info.ds.noTrunk) add('hinge', t); return; }
  n++; count[T.kind] = (count[T.kind] || 0) + 1;
  const Q = [...each(G)], M = Q.filter((q) => q.g > 5), h = info.len / 2;
  if (Q.some((q) => q.mixed)) add('mix', t);
  if (Q.some((q) => q.p.flat().some((x) => !Number.isFinite(x)) || !Number.isFinite(q.a))) add('nan', t);
  const out = M.filter((q) => (q.k === 'shell' || q.k === 'detail') && (q.n[2] > 0.5 || (q.n[1] > 0.5 && T.kind !== 'down'))), inn = M.filter((q) => (q.k === 'shell' || q.k === 'detail') && (q.n[2] < -0.4 || q.n[1] < -0.5));
  const min = T.kind === 'down' ? 0.3 : T.kind === 'lid' ? 0.5 : 0.8;
  if (area(out) < min) add('skin', `${t} ${area(out).toFixed(2)}`);
  if (area(inn) < min * 0.6) add('inner', `${t} ${area(inn).toFixed(2)}`);
  if (T.kind === 'wings' && ![7, 8].every((c) => M.some((q) => q.g === c && q.n[2] > 0.8))) add('skin', t + ' כנף חסרה');
  // הפתח נקי: פח של הגוף שפונה אחורה או למעלה בתוך הפתח
  const mid = (T.lip + Math.min(T.top, info.d.belt)) / 2, rest = Q.filter((q) => !q.g && q.k === 'shell' && q.n[2] > 0.5 && Math.abs(q.c[0]) < T.hw - 0.05 && q.c[2] > h - 0.25 && q.c[1] > T.lip + 0.05 && q.c[1] < Math.max(mid, T.lip + 0.12));
  // תא קדמי: פח של הגוף שפונה למעלה בתוך האגן
  const top = T.front ? Q.filter((q) => !q.g && q.k === 'shell' && q.n[1] > 0.5 && Math.abs(q.c[0]) < T.hw - 0.05 && q.c[2] > T.z0 && q.c[2] < T.z1 && q.c[1] > T.floor + 0.05) : rest;
  if (area(top) > 0.004) add('left', `${t} ${area(top).toFixed(3)}`);
  // רצפה שטוחה מתחת למטען, לכל אורך התא
  const F = Q.filter((q) => !q.g && q.n[1] > 0.95 && Math.abs(q.c[1] - T.floor) < 0.06 && q.c[2] > T.z0 - 0.4 && q.c[2] < h);
  if (area(F) < 0.4) add('floor', `${t} ${area(F).toFixed(2)}`);
  if (T.z1 - T.z0 < 0.38 || T.hw < (T.front ? 0.29 : 0.42) || T.top - T.floor < 0.24) add('room', `${t} ${(T.z1 - T.z0).toFixed(2)}×${(T.hw * 2).toFixed(2)}×${(T.top - T.floor).toFixed(2)}`);
  if (T.lip < T.floor - 0.03) add('floor', t + ' רצפה מעל השפה');
  const L = buildL1(info.id); if (L && (L.shell.attributes.aDoor.array.some((d) => d > 5) || L.detail.attributes.aGrp.array.some((g) => g > 99))) add('lod', t);
  // קיר מאחור: המכסה לא עובר דרכו
  for (const free of [0.05, 0.3, 0.6]) { const k = trunkLimit(T, free); if (k > 0 && trunkReach(T, k) > free + 1e-6) add('wall', `${t} ${free}`); }
  // המכסה הפתוח לא נכנס בשמשה, בגג או בכנף שמעבר לציר — בכל זווית
  if (!T.mode && (T.kind === 'lid' || T.kind === 'hatch')) { const sf = surf(G.S), seen = new Set(); let w = 9; for (const q of M) for (const p of q.p) { const kk = p.map((x) => x.toFixed(2)).join(); if (seen.has(kk)) continue; seen.add(kk); for (const f of [0.4, 0.7, 1]) { const a = T.a * f, y0 = p[1] - T.p, z0 = p[2] - T.z, y = T.p + y0 * Math.cos(a) + z0 * Math.sin(a), z = T.z + z0 * Math.cos(a) - y0 * Math.sin(a), d = z + h; if ((T.front ? z - T.z : T.z - z) < 0.03 || d < 0.1 || d > info.len - 0.1) continue; const ty = sf.topY(d, Math.abs(p[0])); if (ty > 0) w = Math.min(w, y - ty); } } if (w < 0.005) add('clash', `${t} ${w.toFixed(3)}`); }
  if (trunkSweep(T) > 1.65) add('sweep', `${t} ${trunkSweep(T).toFixed(2)}`);
}
for (const t of TYPES) { const info = mkInfo(t); if (!info.form && info.kind !== 'boat' && info.kind !== 'air') check(info, t); }
ok(`${n} דגמים עם תא מטען נפתח`, n > 60 && count.lid > 15 && count.hatch > 15 && count.down > 5 && count.wings > 7 && count.roll > 1, JSON.stringify(count));
// רכבים במידות אחרות — כאילו עוצבו מחדש
const n0 = n;
for (const t of ['sedan', 'hatch', 'suv', 'jeep', 'cargovan', 'workpickup', 'wagon', 'muscle']) for (const [L, W, H] of [[1.06, 1.04, 0.95], [0.95, 0.96, 1.05]]) {
  const b = mkInfo(t), d = { ...b.d }; for (const k of ['L', 'hood', 'ws', 'roof', 'rw', 'wb', 'of']) if (d[k] > 0.06) d[k] *= L; d.W *= W; for (const k of ['H', 'belt', 'tail', 'nose']) d[k] *= H;
  check({ ...b, d, len: d.L, w: d.W, h: d.H, tune: b.tune || {} }, `${t}×${L}`);
}
ok('16 רכבים במידות שונות: אותו קוד, בלי שינוי', n === n0 + 16);
for (const t of ['sedan', 'hatch', 'cargovan', 'suv']) { const b = mkInfo(t), F = fitsOf(b); for (const spoiler of F.spoiler || []) check(styled(b, { spoiler }), `${t}+${spoiler}`); }
for (const [k, name] of [['hinge', 'ציר'], ['skin', 'פח בחוץ על המכסה'], ['inner', 'צד פנימי'], ['left', 'הפתח נקי מפח'], ['floor', 'רצפה שטוחה'], ['room', 'מקום לארגז'], ['mix', 'אין משולש שנמתח בין המכסה לגוף'], ['nan', 'בלי NaN'], ['lod', 'רק ברמת הפירוט הקרובה'], ['clash', 'המכסה הפתוח לא חותך את השמשה, הגג והכנפיים'], ['wall', 'קיר מאחור: נפתח עד אליו ולא דרכו'], ['sweep', 'המכסה לא עובר דרך מי שעומד בנקודת ההעמסה']]) ok(name, !no[k], (no[k] || []).slice(0, 14).join(' ; '));
ok('עד 16,000 משולשים ברמה הקרובה', most < 16000, `${most} ${who}`);
process.exit(bad ? 1 : 0);
