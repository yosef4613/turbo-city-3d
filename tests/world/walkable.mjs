#!/usr/bin/env node
// "כל מה שנראה הליך — הליך". צריך dist בנוי (או TC3D_DIST). טעינת דף אחת, כ-2 דקות.
//   node tests/world/walkable.mjs [--shots <תיקייה>]
// א. סריקה (walk_scan.mjs): כל משטח אופקי שמצויר יותר מ-0.6 מ' מעל הקרקע של ההליכה, באזור של 3×3 מ' לפחות,
//    שמגיעים אליו ברגל (או שעומד מעל המים). ב. הליכה אמיתית במקש W על כל גשר ומזח, הלוך ושוב.
import fs from 'node:fs';
import path from 'node:path';
const shots = process.argv.indexOf('--shots');
if (shots > 0) process.env.TC3D_SHOTS = path.resolve(process.argv[shots + 1]);
const { start, ROOT } = await import('../qa/world/lib.mjs');
const { scanInPage, SKIP } = await import('./walk_scan.mjs');
const { mergeWorldPart } = await import('../../src/shared/worldload.js');
const { RAIL, railPath, railKind } = await import('../../src/shared/rail.js');
const { heightAt } = await import('../../src/shared/terrain.js');
const { SYN, rectL } = await import('../../src/systems/city/synagogue/layout.js');

const dir = path.join(ROOT, 'data', 'world');
const W = JSON.parse(fs.readFileSync(path.join(dir, 'world.json'), 'utf8'));
for (const p of W.parts || []) mergeWorldPart(W, JSON.parse(fs.readFileSync(path.join(dir, p), 'utf8')));

// ידוע ולא באחריות הבדיקה הזאת: [x0, z0, x1, z1, למה]
const KNOWN = [
  [1465, 2970, 1500, 3030, 'סוללת הרכבת (מסילה, לא מקום הליכה) — להעביר למכונה 58'],
  [1705, 3232, 1765, 3265, 'סוללת הרכבת — להעביר למכונה 58'],
  [3325, 790, 3372, 830, 'החצר המוגבהת של הבית ומשטח 3×3 בחצר (מאחורי חומה) — מכונה 55'],
  [1215, 3090, 1235, 3305, 'סוללת רכבת המשא: חצץ עד 0.9 מ\' מעל הקרקע, בלי התנגשות (city/rail.js — סוללה מתחת למטר)'],
];
let fails = 0, n = 0;
const ok = (name, cond, info = '') => { n++; if (!cond) fails++; console.log(`${cond ? '✔' : '✘'} ${name}${info !== '' ? ' — ' + info : ''}`); };
const t0 = Date.now();
const g = await start({});
await g.step(10);
await g.ev(() => window.__TC3D.api('player').exit());
await g.step(200);
ok('יוסף ברגל', (await g.ev(() => window.__TC3D.api('player').mode())) === 'foot');

// ---------- א. סריקה ----------
// רק במקום שהמסילה על גשר עמודים; סוללה ומסילה על הקרקע נשארות בסריקה
const rail = []; { const P = railPath(W.rail); for (let s = 0; s < P.L; s += 2) { const a = P.at(s); if (railKind(a.y, heightAt(a.x, a.z)) === 'v') rail.push([a.x, a.z, a.y]); } }
// גוף בית הכנסת: הריצוף נמשך מתחת לקירות. מה שמחוץ להם נבדק כל 25 ס"מ ב-synagogue_floor.mjs
const { hall: H, wing: G } = SYN;
// בית השכן: הקירות והרצפות שלו ב-shared/volumes.js (home/n7), והסריקה מכירה רק קופסאות. במקומה — הליכה אמיתית אל הבית מכל הצדדים (חלק ג)
const HOUSE7 = [3333, 829, 3353, 850], [hx0, hz0, hx1, hz1] = HOUSE7;
const inside = [rectL(-H.v - 1, H.v + 1, H.s0 - 1, H.s1 + 1), rectL(-G.v1 - 1, G.v1 + 1, G.s0 - 1, G.s1 + 1), [[hx0, hz0], [hx1, hz0], [hx1, hz1], [hx0, hz1]]];
const r = await g.ev(scanInPage, { skip: SKIP, rail, railHw: RAIL.hw + 1, inside });
const known = [], open = [];
for (const f of r.findings) {
  const k = KNOWN.find(([x0, z0, x1, z1]) => f.at[0] >= x0 && f.at[0] <= x1 && f.at[1] >= z0 && f.at[1] <= z1);
  (k ? known : open).push({ ...f, why: k && k[4] });
}
for (const f of known) console.log(`   ידוע: ${f.why} · ${f.n} מ"ר ב-${f.at}`);
for (const f of open.slice(0, 40)) console.log('   ' + JSON.stringify(f));
ok('אין משטח הליך שנופלים דרכו', open.length === 0, `${open.length} אזורים (${r.tris} משולשים)` + open.slice(0, 6).map((f) => ` · ${f.n} מ"ר סביב ${f.at}, ${f.box[2] - f.box[0]}×${f.box[3] - f.box[1]} מ', עד ${f.drop} מ' מעל הקרקע, ${f.mesh[0]}`).join(''));

// ---------- ב. הליכה ----------
async function walk(name, pts) {
  await g.ev(([a, b]) => window.__TC3D.api('player').teleport(a[0], a[1], Math.atan2(b[0] - a[0], -(b[1] - a[1]))), pts);
  await g.step(2);
  await g.page.keyboard.down('ShiftLeft'); await g.page.keyboard.down('KeyW');
  const res = await g.ev((path) => {
    const T = window.__TC3D, P = T.api('player'), C = T.api('city'), Wd = T.api('world');
    let wp = 1, stuck = 0, last = P.position(), sink = 0, frames = 0;
    const aim = (p) => P.teleport(p.x, p.z, Math.atan2(path[wp][0] - p.x, -(path[wp][1] - p.z)));
    for (; frames < 12000 && wp < path.length && stuck < 120; frames += 20) {
      T.stepOnly(20);
      const p = P.position();
      const d = Math.max(C.heightOnRoad(p.x, p.z) ?? -99, Wd.deckAt(p.x, p.z) ?? -99);
      sink = Math.min(sink, p.y - d > -90 && d > -90 ? p.y - d : 0);
      if (Math.hypot(path[wp][0] - p.x, path[wp][1] - p.z) < 2.4) { wp++; if (wp < path.length) aim(p); }
      else if ((frames % 80) === 60) aim(p); // תיקון כיוון
      stuck = Math.hypot(p.x - last.x, p.z - last.z) < 0.05 ? stuck + 20 : 0; last = p;
    }
    const p = P.position();
    return { done: wp >= path.length, wp, of: path.length, x: +p.x.toFixed(1), y: +p.y.toFixed(2), z: +p.z.toFixed(1), sink: +sink.toFixed(2) };
  }, pts);
  await g.page.keyboard.up('KeyW'); await g.page.keyboard.up('ShiftLeft');
  await g.step(1);
  ok('הליכה: ' + name, res.done && res.sink > -0.6, res.done && res.sink > -0.6 ? '' : JSON.stringify(res));
}
const off = (pts, d) => pts.map((p, i) => {
  const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  return [p[0] - ((b[1] - a[1]) / L) * d, p[1] + ((b[0] - a[0]) / L) * d];
});
const edge = (id) => W.roads.edges.find((e) => e.id === id);
const chains = new Map([['גשר האי', [299]], ['שדרות העצמאות', [86]], ['הטבעת מזרח', [13]], ['הטבעת מערב', [38, 39]]]);
for (const e of W.roads.edges) if (e.bridge && ![...chains.values()].flat().includes(e.id)) chains.set('גשר ' + e.id, [e.id]);
for (const [name, ids] of chains) {
  const pts = [];
  for (const id of ids) pts.push(...edge(id).pts.slice(pts.length ? 1 : 0));
  const hw = W.roads.classes[edge(ids[0]).cls].width / 2;
  // הלוך על המדרכה, חזור באמצע הכביש
  await walk(name + ' (מדרכה)', off(pts, hw > 9 ? hw - 1.5 : hw + 1)); // בכביש מהיר אין מדרכה — בשוליים
  if (shots > 0) await g.shot('after-' + ids[0]);
  await walk(name + ' (חזרה)', [...pts].reverse());
}
for (const a of W.areas.filter((q) => q.kind === 'pier')) {
  // ציר המזח: אמצעי שתי הצלעות הקצרות; מתחילים 4 מ' לתוך היבשה
  const [p0, p1, p2, p3] = a.poly, mid = (u, v) => [(u[0] + v[0]) / 2, (u[1] + v[1]) / 2];
  const long01 = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]) > Math.hypot(p2[0] - p1[0], p2[1] - p1[1]);
  let e = long01 ? [mid(p3, p0), mid(p1, p2)] : [mid(p0, p1), mid(p2, p3)];
  const h = await g.ev((q) => q.map(([x, z]) => window.__TC3D.api('world').heightAt(x, z)), e);
  if (h[1] > h[0]) e = [e[1], e[0]];
  const L = Math.hypot(e[1][0] - e[0][0], e[1][1] - e[0][1]), u = [(e[1][0] - e[0][0]) / L, (e[1][1] - e[0][1]) / L];
  const land = [e[0][0] - u[0] * 4, e[0][1] - u[1] * 4], tip = [e[1][0] - u[0] * 3, e[1][1] - u[1] * 3];
  await walk('מזח ' + a.id, [land, e[0], tip, e[0], land]);
  if (shots > 0 && a.id === 'pier_1') await g.shot('after-pier');
}
{ // גשר הולכי הרגל באגם המזרקות
  const { toWorld, SKY } = await import('../../src/systems/city/skytower/layout.js');
  const P = (v) => toWorld(v, SKY.bridgeS), end = SKY.lake.v + 5;
  await walk('גשר אגם המזרקות', [P(-end), P(0), P(end), P(0), P(-end)]);
  if (shots > 0) {
    await g.ev(([x, z]) => { const P2 = window.__TC3D.api('player'); P2.teleport(x, z, 0); }, P(-end + 3));
    const c = P(-end - 9);
    await g.ev(([x, z, a, b]) => { const T = window.__TC3D; T.stepOnly(20); T.api('render').setCameraOverride({ x, y: T.api('world').heightAt(x, z) + 7, z: z + 6, lx: a, ly: T.api('world').heightAt(a, b) + 1, lz: b, fov: 55 }); }, [...c, ...P(0)]);
    await g.step(20);
    await g.shot('after-lake');
    await g.ev(() => window.__TC3D.api('render').setCameraOverride(null));
  }
}
// ---------- ג. בית השכן: הולכים אליו מכל הצדדים. לא עוברים דרך הקיר ולא נופלים דרך רצפת הקומה העליונה.
// בסוף: input.hold משתיק את המקלדת שהחלק הקודם משתמש בה ----------
{
  const q = await g.ev(([x0, z0, x1, z1]) => {
    const T = window.__TC3D, P = T.api('player'), N = T.api('home').neighbor, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, from = [], bad = []; let runs = 0;
    for (let x = x0 - 2; x <= x1 + 2; x += 2) for (const z of [z0 - 2, z1 + 2]) from.push([x, z, x + 0.01, cz]);
    for (let z = z0 - 2; z <= z1 + 2; z += 2) for (const x of [x0 - 2, x1 + 2]) from.push([x, z, cx, z + 0.01]);
    const inBox = (p, m) => p.x > x0 + m && p.x < x1 - m && p.z > z0 + m && p.z < z1 - m;
    for (const [x, z, ax, az] of from) {
      if (N.inside && N.inside()) { N.exit(); T.stepOnly(30); }
      P.teleport(x, z, Math.atan2(ax - x, -(az - z))); T.stepOnly(6); let p = P.position(); if (Math.hypot(p.x - x, p.z - z) > 1.5) continue; runs++;
      T.input.hold('up'); let fell = false, door = false;
      for (let i = 0; i < 40 && !fell && !door; i++) { T.stepOnly(5); const k = P.position(); door = !!N.info().inside; fell = !door && inBox(k, 0.5) && p.y - k.y > 0.75 && Math.hypot(k.x - p.x, k.z - p.z) < 3; p = { x: k.x, y: k.y, z: k.z }; }
      T.input.release('up'); T.stepOnly(2);
      if (!door && (fell || inBox(p, 1.5))) bad.push({ from: [x, z], at: [+p.x.toFixed(1), +p.y.toFixed(1), +p.z.toFixed(1)], fell });
    }
    return { runs, bad };
  }, HOUSE7);
  ok('בית השכן: מכל הצדדים לא עוברים דרך הקיר ולא נופלים', q.runs > 25 && !q.bad.length, `${q.runs} הליכות${q.bad.length ? ' ' + JSON.stringify(q.bad.slice(0, 5)) : ''}`);
}
ok('בלי שגיאות בדף', g.errors.length === 0, g.errors.slice(0, 3).join(' | '));
await g.end();
console.log(`\n${n - fails}/${n} עברו · ${Math.round((Date.now() - t0) / 1000)} שנ'`);
process.exit(fails ? 1 : 0);
