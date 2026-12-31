#!/usr/bin/env node
// דלתות אמיתיות (r8-cardoors), בלי דפדפן: לכל דגם עם דלת — פח בחוץ, דיפון בפנים, עובי בשפות ומראה, וכולם זזים יחד; בגוף משקוף,
// ובלי שאריות של הדלת על הפתח. הדלת לא חותכת סף או כנף של המוסך, והתוספת של המשולשים קטנה.   node tests/vehicles/car_doors.mjs
import { TYPES, mkInfo } from '../../src/systems/vehicles/specs.js';
import { buildCar, buildL1 } from '../../src/systems/vehicles/mesh_car.js';
import { styled, fitsOf } from '../../src/systems/vehicles/tune.js';
let bad = 0; const ok = (n, c, i = '') => { if (!c) bad++; console.log(`${c ? '✓' : '✗'} ${n}${i !== '' ? ' — ' + i : ''}`); };
const tris = (G) => ['shell', 'glass', 'detail', 'lights'].reduce((n, k) => n + G[k].attributes.position.count / 3, 0);
// משולשים: { c מרכז, n נורמל, a שטח, door קוד הדלת, k הרשת, paint }
function* each(G) {
  for (const k of ['shell', 'glass', 'detail', 'lights']) {
    const A = G[k].attributes, P = A.position.array, D = k === 'shell' || k === 'glass' ? A.aDoor.array : A.aGrp.array.map((g) => Math.floor(g / 100 + 1e-3));
    for (let i = 0; i < D.length; i += 3) {
      const p = [0, 1, 2].map((j) => [P[(i + j) * 3], P[(i + j) * 3 + 1], P[(i + j) * 3 + 2]]), u = p[1].map((x, q) => x - p[0][q]), v = p[2].map((x, q) => x - p[0][q]);
      const c = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...c);
      if (l < 1e-9) continue;
      yield { k, p, c: [0, 1, 2].map((q) => (p[0][q] + p[1][q] + p[2][q]) / 3), n: c.map((x) => x / l), a: l / 2, door: D[i], mixed: D[i] !== D[i + 1] || D[i] !== D[i + 2] };
    }
  }
}
const no = { hinge: [], skin: [], card: [], edge: [], mirror: [], jamb: [], left: [], mix: [], size: [], nan: [], lod: [], glass: [] };
let n = 0, rear = 0, most = 0;
for (const t of TYPES) {
  const info = mkInfo(t); if (info.form || info.kind === 'boat' || info.kind === 'air') continue;
  const G = buildCar(info, 0), H = G.hinge; n++;
  if (!H || !H.f || !(H.f.z1 - H.f.z > 0.55) || !(H.f.z1 - H.f.z < 1.6) || !(H.f.x > Math.min(info.w, 2.4) * 0.36)) { no.hinge.push(t); continue; }
  const T = [...each(G)], gc = info.d.gc;
  if (T.some((q) => q.mixed)) no.mix.push(t);
  if (T.some((q) => q.p.flat().some((x) => !Number.isFinite(x)))) no.nan.push(t);
  for (const [h, base] of [[H.f, 1], [H.r, 4]]) for (const s of [0, 1]) {
    if (!h || (info.kind === 'bus' && s)) continue;
    if (base === 4 && !s) rear++;
    const code = base + s, sx = s ? 1 : -1, w = h.z1 - h.z, D = T.filter((q) => q.door === code), id = `${t}/${code}`;
    // השטח במבט מהצד: הפח והחלון בחוץ, והדיפון בפנים
    const out = D.filter((q) => q.k === 'shell' && q.n[0] * sx > 0.5).reduce((x, q) => x + q.a, 0), inn = D.filter((q) => q.k === 'detail' && q.n[0] * sx < -0.5), card = inn.reduce((x, q) => x + q.a, 0);
    if (out < w * 0.25) no.skin.push(`${id} ${out.toFixed(2)}`);
    const zs = inn.flatMap((q) => q.p.map((p) => p[2])); if (card < w * 0.22 || Math.max(...zs) - Math.min(...zs) < w * 0.8) no.card.push(`${id} ${card.toFixed(2)}`);
    // עובי: שפה אחורית שפונה אחורה, ותחתית
    const e = D.filter((q) => q.k === 'shell' && q.n[2] > 0.8 && Math.abs(q.c[2] - h.z1) < 0.02).reduce((x, q) => x + q.a, 0), b = D.filter((q) => q.k === 'shell' && q.n[1] < -0.8).reduce((x, q) => x + q.a, 0);
    if (e < 0.008 || b < 0.008) no.edge.push(`${id} ${e.toFixed(3)} ${b.toFixed(3)}`);
    if (base === 1 && !info.ds.noGap && info.kind !== 'bus' && !info.ds.cab && !D.some((q) => q.k === 'detail' && q.c[0] * sx > (info.w > 2.4 ? H.f.x + 0.05 : info.w / 2 + 0.02))) no.mirror.push(id);
    if (!(info.ds.feat || []).includes('openTop') && !D.some((q) => q.k === 'glass')) no.glass.push(id);
    // הגוף: משקוף שפונה אל הפתח, וסף
    const J = T.filter((q) => !q.door && q.k === 'shell' && q.c[0] * sx > 0.3), sill = J.filter((q) => q.n[1] > 0.7 && q.c[2] > h.z && q.c[2] < h.z1 && q.c[1] < info.d.belt - 0.2 && q.c[1] > gc).reduce((x, q) => x + q.a, 0);
    const jb = J.filter((q) => Math.abs(q.n[2]) > 0.8 && (Math.abs(q.c[2] - h.z) < 0.01 || Math.abs(q.c[2] - h.z1) < 0.01)).reduce((x, q) => x + q.a, 0);
    if (sill < w * 0.02 || jb < 0.015) no.jamb.push(`${id} ${sill.toFixed(3)} ${jb.toFixed(3)}`);
    // שארית: פח של הגוף שפונה החוצה באמצע הפתח, על פני הרכב
    const rest = J.filter((q) => q.n[0] * sx > 0.6 && q.c[0] * sx > h.x - 0.02 && q.c[2] > h.z + 0.02 && q.c[2] < Math.min(h.z1, h.z + w * 0.7) - 0.08 && Math.abs(q.c[1] - (info.d.belt + H.f.hy) / 2) < 0.12).reduce((x, q) => x + q.a, 0);
    if (rest > 0.004) no.left.push(`${id} ${rest.toFixed(3)}`);
  }
  most = Math.max(most, tris(G));
  const L = buildL1(t); if (L.shell.attributes.aDoor.array.some((d) => d && d !== 3) || L.detail.attributes.aGrp.array.some((g) => g > 99)) no.lod.push(t);
}
ok(`${n} דגמים, ${rear} מהם עם דלתות אחוריות: לכל אחד ציר ורוחב של דלת אמיתית`, n > 60 && rear > 30 && !no.hinge.length, no.hinge.join(' '));
for (const [k, name] of [['skin', 'פח בחוץ'], ['card', 'צד פנימי שזז עם הדלת, לכל רוחבה'], ['edge', 'עובי: שפה אחורית ותחתית'], ['mirror', 'המראה על הדלת הקדמית'], ['glass', 'החלון על הדלת'], ['jamb', 'משקוף וסף בגוף'], ['left', 'הפתח נקי — לא נשאר בו פח'], ['mix', 'אין משולש ש"נמתח" בין הדלת לגוף'], ['nan', 'בלי NaN'], ['lod', 'רק ברמת הפירוט הקרובה']]) ok(name, !no[k].length, no[k].slice(0, 8).join(' ; '));
// חלקי המוסך: סף ומדרגה נשארים בגוף, מתחת לקו הדלת — הדלת עוברת מעליהם
const hit = []; let m = 0;
for (const t of TYPES) {
  const info = mkInfo(t); if (info.form || info.kind !== 'car') continue; const F = fitsOf(info); if (!F) continue;
  for (const o of F.skirt) {
    m++; const G = buildCar(styled(info, { skirt: o }), 0), H = G.hinge, D = [...each(G)].filter((q) => (q.door === 1 || q.door === 4) && q.k !== 'glass'), low = Math.min(...D.map((q) => Math.min(...q.p.map((p) => p[1]))));
    const top = Math.max(...[...each(G)].filter((q) => !q.door && q.c[0] < -H.f.x - 0.012 && q.c[2] > H.f.z && q.c[2] < H.f.z1 && q.c[1] < info.d.belt - 0.2).map((q) => Math.max(...q.p.map((p) => p[1]))), -9);
    if (top > low + 0.004) hit.push(`${t} ${o} ${(top - low).toFixed(3)}`);
  }
}
ok(`${m} ספים ומדרגות של המוסך: הדלת עוברת מעליהם`, m > 40 && !hit.length, hit.length + ' ' + hit.slice(0, 12).join(' ; '));
ok('עד 16,000 משולשים ברמה הקרובה', most < 16000, most);
process.exit(bad ? 1 : 0);
