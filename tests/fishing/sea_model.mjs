#!/usr/bin/env node
// הים העמוק — החישוב הנקי (sea/model.js) ב-Node: הנקודות על המפה, הנתיבים, הסיכויים, המשקולות, ההשכרה ומבחן הסירה. שנייה אחת.
import fs from 'node:fs';
import { createModel, createExam, KNOT } from '../../src/systems/fishing/sea/model.js';
import { createFishEngine } from '../../src/systems/fishing/engine.js';
import { heightAt, isWater } from '../../src/shared/terrain.js';
const J = (p) => JSON.parse(fs.readFileSync(new URL('../../' + p, import.meta.url), 'utf8'));
const D = J('data/fishing/sea.json'), W = J('data/world/world.json');
const { PALM_BAY_PATH } = await import('../../src/shared/palm.js');
let bad = 0, n = 0;
const ok = (name, c, info = '') => { n++; if (!c) bad++; console.log(`${c ? '✔' : '✘'} ${name}${info !== '' ? ' — ' + info : ''}`); };
const eng = createFishEngine({ species: J('data/fishing/species.json'), gear: J('data/fishing/gear.json') });
const M = createModel(D, { heightAt, engine: eng });
let seed = 7; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

// ---------- המפה ----------
{ const near = J('data/fishing/spots.json').spots.filter((s) => D.boats.some((b) => Math.hypot(s.x - b.berth.deck[0] - 1, s.z - b.berth.deck[1]) < 8 + 3.4)).map((s) => s.id);
  ok('עמדות הדיג מהמזח לא נופלות על הסירות להשכרה', !near.length, near.join()); }
const lanes = [...W.paths.ships.map((s) => [s.id, s.pts]), ...W.paths.ferry.map((s) => [s.id, s.pts]), ['palm_bay', PALM_BAY_PATH]];
const segD = (x, z, a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz))); return Math.hypot(a[0] + dx * t - x, a[1] + dz * t - z); };
for (const s of D.spots) {
  let m = 1e9, who = ''; for (const [id, p] of lanes) for (let i = 0; i + 1 < p.length; i++) { const d = segD(s.x, s.z, p[i], p[i + 1]); if (d < m) { m = d; who = id; } }
  let sea = true; for (let a = 0; a < 6.28; a += 0.4) for (const r of [0, 15, 30]) if (!isWater(s.x + Math.cos(a) * r, s.z + Math.sin(a) * r) || heightAt(s.x + Math.cos(a) * r, s.z + Math.sin(a) * r) > -4) sea = false;
  ok(`${s.name}: ים פתוח, רחוק מנתיבי האוניות`, sea && m > 60, `${Math.round(m)} מ' מ-${who}`);
  ok(`${s.name}: עומק ${s.depth}`, Math.abs(M.depthAt(s.x, s.z) - s.depth) / s.depth < 0.12, M.depthAt(s.x, s.z).toFixed(1));
  // הדרך: מהפתח של המרינה דרך נקודות הדרך — מים עמוקים מספיק
  const way = [D.marina.mouth, D.marina.out, D.marina.sea, ...s.way, [s.x, s.z]]; let min = 99, at = null;
  for (let i = 0; i + 1 < way.length; i++) for (let k = 0; k <= 40; k++) { const x = way[i][0] + ((way[i + 1][0] - way[i][0]) * k) / 40, z = way[i][1] + ((way[i + 1][1] - way[i][1]) * k) / 40; for (const o of [-3, 0, 3]) { const d = -heightAt(x + o, z); if (d < min) { min = d; at = [Math.round(x), Math.round(z)]; } } }
  ok(`${s.name}: הדרך עמוקה מספיק`, min > 0.9, `${min.toFixed(1)} מ' ב-${at}`);
}
for (const b of D.boats) ok(`המעגן של ${b.name}: מים`, isWater(b.berth.x, b.berth.z) && heightAt(b.berth.x, b.berth.z) < -2);

// ---------- הדגים ----------
const calm = M.seaState({ kind: 'clear', wind: 0.35, swell: 0 }), storm = M.seaState({ kind: 'storm', wind: 1, swell: 1 });
ok('הים: רגוע ← סערה', !calm.storm && storm.storm && storm.wave > 2 && calm.wave < 0.8, `${calm.wave} / ${storm.wave} מ', ${calm.wind} / ${storm.wind} קשר`);
const [A, B] = D.boats;
const top = (boat, spot, hour) => { const cfg = M.advise(boat, spot, spot.depth, calm), o = M.odds(cfg, { spot, bottom: spot.depth, sea: calm, hour, knots: 0 }); return [cfg, o]; };
for (const b of D.boats) for (const k of Object.keys(b.baits)) if (!eng.bait(k)) ok('פיתיון לא מוכר ' + k, false);
{ const [c, o] = top(A, D.spots[0], 11); ok('השונית: לוקוס בראש, המשקולת מגיעה', o[0].id === 'FS-SE-05' && M.effDepth(c, 24, calm) === 24, `${o[0].name} ${o[0].pct.toFixed(0)}% · ${c.weight}`); }
{ const [, o] = top(A, D.spots[1], 6); ok('מדף החוף: מקרל בראש', o[0].id === 'FS-SE-02', `${o[0].name} ${o[0].pct.toFixed(0)}%`); }
{ const [c, o] = top(B, D.spots[4], 23); ok('קצה המדף בלילה: חכת עומק; דג חרב אפשרי', c.rod === 'SR-DEEP' && o.find((r) => r.id === 'FS-SE-08').pct > 3, `${c.weight} ${c.bait} · ${M.effDepth(c, 320, calm)} מ' · ${o.find((r) => r.id === 'FS-SE-08').pct.toFixed(0)}%`); }
ok('סערה: המשקולת מגיעה פחות', M.reach({ weight: 'w300', rod: 'SR-JIG', bait: 'sea-jig' }, storm) < M.reach({ weight: 'w300', rod: 'SR-JIG', bait: 'sea-jig' }, calm) * 0.75);
{ const jig = { rod: 'SR-JIG', bait: 'sea-jig', weight: 'w150', bottom: true }, c = { spot: D.spots[1], bottom: 38, sea: calm, hour: 6, knots: 0 }, av = (j) => { let t = 0; for (let i = 0; i < 500; i++) t += M.bite(jig, { ...c, jig: j }, rnd); return t / 500; }; ok('ג׳יג: מי שמקפיץ מקבל נשיכות מהר', av(1) < av(0) * 0.55 && av(1) < 8, `${av(1).toFixed(1)} מול ${av(0).toFixed(1)} שנ'`); }
{ const cfg = { rod: 'SR-TROLL', bait: 'sea-plug', weight: 'w0', bottom: true, depth: 4 }, c = { spot: D.spots[2], bottom: 66, sea: calm, hour: 18 }, av = (kn) => { let t = 0; for (let i = 0; i < 300; i++) t += M.bite(cfg, { ...c, knots: kn }, rnd); return t / 300; }; ok('טרולינג: נושכים בשיט איטי', av(4.5) <= av(0) && av(4.5) <= av(12), `${av(4.5).toFixed(1)} / ${av(0).toFixed(1)}`); }
{ const f = { kg: 90 }; ok('טונה גדולה: רשת לא מספיקה, גאף כן', !M.landing(A, f, rnd).good && M.landing(B, f, rnd).tool === 'gaff' && M.landing(A, { kg: 4 }, rnd).ok); ok('עם רשת הרמה משלך: 30 ק"ג גם בלי גאף, 90 לא', !M.landing(A, { kg: 30 }, rnd).good && M.landing(A, { kg: 30 }, rnd, true).good && !M.landing(A, f, rnd, true).good); }
{ let q = null; for (let i = 0; i < 50 && !q; i++) q = M.catchFish(M.advise(B, D.spots[3], 160, calm), { spot: D.spots[3], bottom: 160, sea: calm, hour: 6, knots: 0 }, rnd); ok('תפיסה בים: אורך, משקל ומחיר', q.len > 20 && q.kg > 0 && q.value > 0, `${q.name} ${q.len} ס"מ ${q.kg} ק"ג ₪${q.value}`); }

// ---------- השכרה ----------
{ const r = { from: 600, hours: 2 }; ok('השכרה: מחיר, שעה נוספת, החזרה בלי עגינה', M.price(A, 2) === 140 && M.settle(A, r, 700, 'berth').sum === 0 && M.settle(B, r, 725, 'berth').sum === 120 && M.settle(A, r, 700, 'left').sum === 60); }

// ---------- המבחן ----------
function drive(offset, kn = 9, basinKn = 4.6) {
  const X = createExam(D, M), m = D.marina, pts = [[m.lane, 1200], m.mouth, m.out, ...D.exam.gates.flatMap((g) => [[g.x - Math.sin(g.h) * 14 + Math.cos(g.h) * offset, g.z + Math.cos(g.h) * 14 + Math.sin(g.h) * offset], [g.x + Math.sin(g.h) * 6 + Math.cos(g.h) * offset, g.z - Math.cos(g.h) * 6 + Math.sin(g.h) * offset]]), [760, 1090], m.sea, m.out, m.mouth, [m.lane, 1190]];
  let [x, z] = [838, 1185]; const evs = [];
  for (const [tx, tz] of pts) for (let i = 0; i < 6000; i++) { const d = Math.hypot(tx - x, tz - z), v = (M.inBasin(x, z) ? basinKn : kn) * KNOT; if (d < v / 60) break; x += ((tx - x) / d) * (v / 60); z += ((tz - z) / d) * (v / 60); const e = X.step(1 / 60, { x, z, speed: v }); if (e) evs.push(e); }
  return { evs, fin: X.finish() };
}
{ const r = drive(0); ok('המבחן: ארבעה שערים וחזרה', r.fin.ok, `${r.fin.sec} שנ' · ${r.evs.map((e) => e.type)}`); }
{ const r = drive(0, 9, 8); ok('המבחן: מהר מדי במרינה — נכשל', !r.fin.ok && /קשר/.test(r.fin.why), r.fin.why); }
{ const r = drive(12); ok('המבחן: ליד השער — לא נספר', !r.fin.ok && r.evs.some((e) => e.type === 'missed'), r.fin.why); }
{ const X = createExam(D, M); X.step(1, { x: 838, z: 1185, speed: 0 }); X.hit('מזח'); ok('המבחן: פגיעה — נכשל', X.state.phase === 'failed', X.state.why); }
console.log(bad ? `\n${bad} מתוך ${n} נכשלו` : `\nהכול עבר (${n})`);
process.exit(bad ? 1 : 0);
