#!/usr/bin/env node
// בדיקת לוח התנועה של הצי (r5-port), בלי דפדפן: מריצה את src/systems/port/fleet.js שעתיים של משחק (ברירת מחדל) עם מודל של
// גשר המגדלים, וכל חצי שנייה בודקת: אף אונייה לא נוגעת באחרת, ביבשה, ברציפים, בשובר הגלים או במגדלי הגשר; הגדולות עוברות
// בפתח רק כשהכנפיים למעלה; רציף העגורנים ריק עד ~3 דקות; שתי אוניות המכולות מתחלפות; שלוש הדרומיות עוגנות בתור; אוניית הנוסעים נצמדת לרציף שלה
// (city/cruisequay.js), עוגנת ~5 דקות ויוצאת, ולא נוגעת בפגושים; אף אחת לא נתקעת.
// ‎--tour — השחקן על אוניית הנוסעים בכל יציאה: היא עושה סיבוב מול העיר וחוזרת (r7-cruise), וההגה מוסט ימינה ושמאלה כל הדרך.
// שימוש: node tests/port/fleet.mjs [--hours 2] [--tour] [--v]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { TB, HARBOR, extendWorld } from '../../src/shared/bigbridges.js';
import { addPalm } from '../../src/shared/palm.js';
import { PORT } from '../../src/shared/portstate.js';
import { isWater } from '../../src/shared/terrain.js';
import { createFleet, hullGap } from '../../src/systems/port/fleet.js';
import { CRUISE_QUAY as CQ } from '../../src/systems/port/routes.js';
import { shipSize } from '../../src/systems/port/sizes.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const argv = process.argv, hours = argv.includes('--hours') ? +argv[argv.indexOf('--hours') + 1] : 2, V = argv.includes('--v'), TOUR = argv.includes('--tour');
const world = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/world/world.json')));
extendWorld(world); addPalm(world);
let fails = 0;
const ok = (c, m, i = '') => { console.log((c ? '✓ ' : '✗ ') + m + (i !== '' ? ' — ' + i : '')); if (!c) fails++; };
const DT = 1 / 20;
let T = 0;
const cfg = { ships: { cargo: 6.5, cruise: 7.5, fishing: 4.5, ferry: 6, ferryDwell: 35 } };
const F = createFleet({ cfg, world, now: () => T, isWater, mesh: (kind) => ({ ...shipSize(kind), obj: { userData: {}, position: { set() {} }, rotation: { set() {} } } }) });
for (const _ of F.build()) void _;

// מודל של גשר המגדלים (city/bigbridges/tower/index.js): פעמון, מחסומים, עלייה, פתוח, ירידה; לא יותר מפתיחה אחת ב-260 שנ'
HARBOR.built = true;
const B = { st: 'closed', t: 0, last: -1e9, ang: 0, opens: 0, open0: 0, longest: 0 };
function bridge(dt) {
  B.t += dt; const go = (s) => { B.st = s; B.t = 0; };
  if (B.st === 'closed') { if (HARBOR.req && T - B.last > 260) { B.open0 = T; go('bell'); } } else if (B.st === 'bell') { HARBOR.closed = true; if (B.t > 9) { B.opens++; go('raising'); } } else if (B.st === 'raising') { B.ang = Math.min(TB.maxAng, B.ang + 0.08 * dt); if (B.ang > TB.maxAng - 0.04) HARBOR.open = true; if (B.ang >= TB.maxAng) go('opened'); } else if (B.st === 'opened') { if (HARBOR.passing || (HARBOR.req && HARBOR.req.dist < 210)) B.t = Math.min(B.t, 4); if (B.t > 6) { HARBOR.open = false; go('lowering'); } } else if (B.st === 'lowering') { if (HARBOR.passing && B.ang > 0.9) { B.ang = Math.min(TB.maxAng, B.ang + 0.085 * dt); } else B.ang = Math.max(0, B.ang - 0.085 * dt); if (B.ang <= 0) { HARBOR.closed = false; B.last = T; B.longest = Math.max(B.longest, T - B.open0); go('closed'); } }
  HARBOR.ang = B.ang;
}
const areas = world.areas.filter((a) => a.kind === 'pier' || a.kind === 'breakwater').map((a) => a.poly);
// האוניות מול מצולע (רציף, שובר גלים): נקודות של כל צלע בתוך מלבן האונייה
const inHull = (s, x, z, m) => { const f = Math.sin(s.h), c = Math.cos(s.h), dx = x - s.x, dz = z - s.z; return Math.abs(dx * f - dz * c) < s.L / 2 - m && Math.abs(dx * c + dz * f) < s.B / 2 - m; };
const polyPts = areas.map((p) => { const o = []; p.forEach((a, i) => { const b = p[(i + 1) % p.length], n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 2); for (let k = 0; k < n; k++) o.push([a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]); }); return o; }).flat();
// מגדלי הגשר והבסיסים: [x0, x1, z0, z1]
const towers = []; for (const [z, s] of [[TB.towerN, -1], [TB.towerS, 1]]) towers.push([TB.x - 29.8, TB.x + 29.8, z + (s > 0 ? -8.75 : -12.2), z + (s > 0 ? 12.2 : 8.75)]);
const box = (s, [x0, x1, z0, z1]) => hullGap(s.x, s.z, s.h, s.L, s.B, (x0 + x1) / 2, (z0 + z1) / 2, 0, z1 - z0, x1 - x0) < 0;
// רציף הנוסעים, כולל הפגושים; וגם מה שקורה בו
const cruiseQuay = [CQ.face - CQ.fend, CQ.x1, CQ.z0, CQ.z1], CR = { in: 0, out: 0, gap: [1e9, -1e9], head: 0, off: -1e9, stay: [1e9, 0], t: 0, was: '', far: 0 };
const hits = new Map(), note = (k, i) => { const h = hits.get(k) || { n: 0, t: T, i, t1: T }; h.n++; h.t1 = T; hits.set(k, h); };
const st = new Map(F.ships.map((s) => [s, { docks: 0, still: 0, maxStill: 0, ph: s.ph, stillAt: null }]));
const arrivals = [];
let emptyT = 0, emptyMax = 0, southT = 0, anchored = 0, was = null, low = 9, n = 0, minBig = 1e9;
let act = {}, unsafe = 0;
const cz = F.ships.find((s) => s.kind === 'cruise'), TR = { t: 0, list: [], off: 0 };
while (T < hours * 3600) {
  T += DT; F.update(DT); bridge(DT); n++;
  if (TOUR) { const k = cz.phases[cz.ph]; if (k.kind === 'dock') { cz.tour = true; if (TR.t) { TR.list.push(Math.round(TR.t)); TR.t = 0; } } else if (k.tour) { TR.t += DT; cz.rud = Math.sin(T / 23) > 0 ? 1 : -1; TR.off = Math.max(TR.off, Math.abs(cz.off)); } }
  if (n % 10) continue;
  const vis = F.ships.filter((s) => s.phases[s.ph].kind !== 'away');
  for (const s of vis) {
    const q = st.get(s), k = s.phases[s.ph].kind;
    if (q.ph !== s.ph) { if (k === 'dock') { q.docks++; if (s.role) arrivals.push([Math.round(T), s.name]); } if (V && s.role) console.log(Math.round(T), s.name, s.ph, k, s.x.toFixed(0), s.z.toFixed(0), F.info().convoy, B.st); q.ph = s.ph; }
    if ((k === 'move' || k === 'patrol') && s.vs < 0.1 && !(s.demoT > 0)) { q.still += 0.5; if (q.still > q.maxStill) { q.maxStill = q.still; q.stillAt = [Math.round(T), Math.round(s.x), Math.round(s.z)]; } } else q.still = 0;
    // היבשה: קו המתאר, 1 מ' פנימה
    const f = Math.sin(s.h), c = Math.cos(s.h);
    for (let a = -1; a <= 1; a += 0.25) for (const r of [-1, 1]) { const u = a * (s.L / 2 - 1), w = r * (s.B / 2 - 0.6) * (Math.abs(a) > 0.8 ? 0.45 : 1), x = s.x + f * u + c * w, z = s.z - c * u + f * w; if (!isWater(x, z)) note(s.name + '|' + s.kind + ' × יבשה', [x.toFixed(0), z.toFixed(0), k, 's' + s.s.toFixed(0)]); }
    if (s.x < 1000 && s.x > 500) for (const [x, z] of polyPts) if (Math.abs(x - s.x) < 60 && Math.abs(z - s.z) < 60 && inHull(s, x, z, 0.3)) note(s.name + '|' + s.kind + ' × רציף', [x.toFixed(0), z.toFixed(0), k, 's' + s.s.toFixed(0)]);
    for (const b of towers) if (box(s, b)) note(s.name + '|' + s.kind + ' × מגדל הגשר', [s.x.toFixed(0), s.z.toFixed(0), k]);
    if (box(s, cruiseQuay)) note(s.name + '|' + s.kind + ' × רציף הנוסעים', [s.x.toFixed(1), s.z.toFixed(0), k, 's' + s.s.toFixed(0)]);
    if (s.kind === 'cruise') {
      if (k === 'dock') { // צמודה: המרווח בין הדופן לקיר, הכיוון, והאורך כולו מול הרציף
        const g = CQ.face - (s.x + s.B / 2); CR.gap = [Math.min(CR.gap[0], g), Math.max(CR.gap[1], g)]; CR.head = Math.max(CR.head, Math.abs(Math.atan2(Math.sin(s.h), Math.cos(s.h)))); CR.off = Math.max(CR.off, CQ.z0 - (s.z - s.L / 2), s.z + s.L / 2 - CQ.z1); CR.t += 0.5;
      }
      if (k !== CR.was) { if (k === 'dock' && CR.was) CR.in++; if (CR.was === 'dock') { CR.out++; if (CR.in) CR.stay = [Math.min(CR.stay[0], CR.t), Math.max(CR.stay[1], CR.t)]; CR.t = 0; } CR.was = k; }
      CR.far = Math.max(CR.far, Math.hypot(s.x - CQ.face, s.z - 2178));
    }
    if (s.L > 40 && Math.abs(s.x - TB.x) < s.L / 2 + 13 && s.z > TB.z0 && s.z < TB.z1) low = Math.min(low, B.ang);
  }
  for (let i = 0; i < vis.length; i++) for (let j = i + 1; j < vis.length; j++) { const a = vis[i], b = vis[j]; if (Math.hypot(a.x - b.x, a.z - b.z) > (a.L + b.L) / 2 + 12) continue; const g = hullGap(a.x, a.z, a.h, a.L, a.B, b.x, b.z, b.h, b.L, b.B); if (g < 0) note(a.name + '|' + a.kind + ' × ' + b.name + '|' + b.kind, [a.phases[a.ph].kind, b.phases[b.ph].kind, a.x.toFixed(0), a.z.toFixed(0), b.x.toFixed(0), b.z.toFixed(0), g.toFixed(1)]); if (a.role && b.role) minBig = Math.min(minBig, g); }
  if (PORT.ship) { if (T > 0 && emptyT > emptyMax) emptyMax = emptyT; emptyT = 0; } else emptyT += 0.5;
  if (F.ships.some((s) => s.role === 'south' && s.ph === 1)) southT += 0.5;
  if (F.ships.some((s) => s.role && s.phases[s.ph].kind === 'anchor')) anchored += 0.5;
}
const N = T;
console.log(`${hours} שעות, ${F.ships.length} כלי שיט, ${B.opens} פתיחות של הגשר (הארוכה ${B.longest.toFixed(0)} שנ')`);
if (V) console.log(arrivals.map((a) => a.join(' ')).join('\n'));
for (const [k, h] of hits) console.log(`   ✗ ${k}: ${(h.n / 2).toFixed(0)} שנ', מ-${h.t.toFixed(0)} עד ${h.t1.toFixed(0)}: ${h.i.join(' ')}`);
ok(hits.size === 0, 'אף אונייה לא עוברת דרך אחרת, דרך יבשה, רציף או מגדל', hits.size);
ok(low > 1.2, 'הגדולות בפתח רק כשהכנפיים למעלה', ((low * 180) / Math.PI).toFixed(0) + '°');
ok(emptyMax <= 185, 'רציף העגורנים ריק לכל היותר ~3 דקות', emptyMax + ' שנ\'');
const nm = arrivals.map((a) => a[1]), cr = nm.filter((x) => /נשר|כנף/.test(x));
ok(cr.length >= hours * 6 && cr.every((x, i) => !i || x !== cr[i - 1]), 'שתי אוניות המכולות מתחלפות ברציף', `${cr.length} עגינות`);
ok(F.ships.filter((s) => s.role === 'south').every((s) => st.get(s).docks >= (hours >= 2 ? 1 : 0)), 'המכלית, הצובר וספינת הרכבים עוגנות ברציף הדרומי בתור', nm.filter((x) => !/נשר|כנף/.test(x)).join(', ') + ` · תפוס ${((southT / N) * 100).toFixed(0)}%`);
ok(anchored / N > 0.6, 'רואים אונייה עוגנת בחוץ רוב הזמן', ((anchored / N) * 100).toFixed(0) + '%');
ok(B.longest < 240, 'פתיחה של הגשר — פחות מ-4 דקות', B.longest.toFixed(0) + ' שנ\'');
if (TOUR) ok(TR.list.length >= hours * 4 && Math.max(...TR.list) < 420 && CR.far < 900 && TR.off > 25, 'ההפלגה הקצרה: יוצאת, מסתובבת וחוזרת לרציף, בכל פעם', `${TR.list.length} פעמים, ${Math.min(...TR.list)}–${Math.max(...TR.list)} שנ', עד ${CR.far.toFixed(0)} מ', סטייה בהגה ${TR.off.toFixed(0)} מ'`);
else ok(CR.in >= Math.floor(hours * 2) && CR.out >= CR.in && CR.far > 1500, 'אוניית הנוסעים מגיעה לרציף שלה ויוצאת לים', `${CR.in} הגעות, ${CR.out} יציאות, עד ${CR.far.toFixed(0)} מ'`);
ok(CR.gap[0] > CQ.fend && CR.gap[1] < CQ.fend + 0.8 && CR.head < 0.01 && CR.off < 0, 'ברציף היא צמודה לפגושים ומקבילה לקיר, לכל אורכו', `מרווח מהקיר ${CR.gap.map((v) => v.toFixed(2)).join('–')} מ'`);
ok(CR.stay[0] >= 298 && CR.stay[1] <= 570, 'עוגנת כ-5 דקות (ולכל היותר ממתינה שהסיור יפנה את המים)', CR.stay.join('–') + ' שנ\'');
const stuck = F.ships.filter((s) => st.get(s).maxStill > 260);
ok(!stuck.length, 'אף אחת לא נתקעת בדרך', F.ships.filter((s) => st.get(s).maxStill > 60).map((s) => `${s.name || s.kind} ${st.get(s).maxStill} שנ' ${st.get(s).stillAt}`).join(' · '));
console.log(fails ? `✗ ${fails} כישלונות` : '✓ לוח התנועה תקין');
process.exit(fails ? 1 : 0);
