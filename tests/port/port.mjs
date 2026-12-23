#!/usr/bin/env node
// בדיקת הנמל החי: האוניות נוצרות (כל הצי — שמות וסוגים), שתי אוניות המכולות מתחלפות ברציף והעגורנים פורקים משתיהן מכולות
// (הפנקס — snapshot().harbor), הגוררות מלוות, המכלית נכנסת לרציף הדרומי בתורה, הסירות במרינה, ואין שגיאות.
// לוח התנועה המלא (שעתיים, בלי דפדפן: אף אונייה לא נוגעת באחרת, ביבשה או בגשר) — tests/port/fleet.mjs.
// צריך dist בנוי (או TC3D_DIST). צילומים: --shots <dir> (מחוץ למאגר כברירת מחדל: <tmp>/tc3d_shots/port).
// שימוש: node tests/port/port.mjs [--shots <dir>] [--no-shots]
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const SHOTS = process.argv.includes('--no-shots') ? null : path.resolve(arg('--shots', path.join(os.tmpdir(), 'tc3d_shots', 'port')));
if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
const server = await serve(process.env.TC3D_DIST ? path.resolve(process.env.TC3D_DIST) : path.join(ROOT, 'dist'), 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
let fails = 0;
const ok = (c, msg) => { console.log((c ? '✓ ' : '✗ ') + msg); if (!c) fails++; };
const errs = [];

async function open(tod) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
  page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); else if (m.type() === 'warning' && !/GL Driver|KHR_/.test(m.text())) console.log('אזהרה: ' + m.text().slice(0, 300)); });
  page.on('pageerror', (e) => errs.push(e.message));
  await page.goto(`${server.url}?test&tod=${tod}`);
  await page.waitForFunction(() => document.body.dataset.state === 'ready', null, { timeout: 400000 });
  return page;
}
const tr = async (page) => { const r = await page.evaluate(() => { const s = window.__TC3D.state(); return s.traffic && s.traffic.transit; }); if (!r) { console.log('אין transit; שגיאות: ' + errs.slice(0, 4).join(' | ')); console.log(JSON.stringify(await page.evaluate(() => { const s = window.__TC3D.state(); return { keys: Object.keys(s), tr: s.traffic ? Object.keys(s.traffic) : null, sys: s.systems || s.status || null, log: (window.__TC3D.log && window.__TC3D.log()) || null }; })).slice(0, 1500)); } return r; };
// n שניות סימולציה (בצעדים של 10 שנ' — פריים אחד לכל צעד גדול)
const sim = (page, sec) => page.evaluate((sec) => { const T = window.__TC3D; for (let k = 0; k < Math.ceil(sec / 10); k++) T.step(600); }, sec);
// (השחקן עובר ליד המצלמה: traffic מחליט "קרוב/רחוק" לפי מצלמת השחקן, לפני שהעקיפה של הבדיקה חלה)
// (על שפת הרציף, לא על נתיב הגוררים x=1208: הם עוצרים לפני השחקן)
const cam = (page, c, tp = [1198.5, 2640]) => page.evaluate(([c, tp]) => { const T = window.__TC3D; try { T.api('player').teleport(tp[0], tp[1], 0); } catch { /* */ } T.api('render').setCameraOverride(c); T.step(2); }, [c, tp]);
async function shot(page, name) { if (!SHOTS) return; await page.waitForTimeout(600); await page.screenshot({ path: path.join(SHOTS, name + '.jpg'), type: 'jpeg', quality: 82 }); }

// ---------- יום: הצי, העגורנים, יציאה וכניסה ----------
{
  const page = await open(11);
  await page.evaluate(() => window.__TC3D.step(2));
  let t = await tr(page);
  const fleet = t.fleet || [];
  console.log('הצי: ' + fleet.map((f) => `${f.name} (${f.kind})`).join(' · '));
  for (const k of ['container', 'feeder', 'bulk', 'tanker', 'roro', 'cruise', 'police', 'fire', 'sloop', 'yacht', 'cruiser', 'mega', 'trawl', 'fish', 'ferry', 'tug', 'pilot']) ok(fleet.some((f) => f.kind === k), 'יש ' + k);
  ok(fleet.filter((f) => f.kind === 'tug').length === 3, '3 גוררות (עוז, איתן, גבור)');
  ok(fleet.every((f) => f.name || /sloop|cruiser/.test(f.kind)), 'לכל אונייה (חוץ מסירות פרטיות) יש שם');
  const cargo = () => t.fleet.find((f) => f.kind === 'container'), small = () => t.fleet.find((f) => f.kind === 'feeder');
  ok(cargo().ph === 'dock' && t.port.docked, 'בתחילת המשחק "נשר הים" ברציף');
  ok(Math.abs(cargo().x - 1182) < 6, 'האונייה צמודה לרציף (x≈1182): ' + cargo().x);
  ok(t.port.ship && t.port.ship.kind === 'container' && t.port.ship.dwell >= 240 && t.port.ship.slots === 12, 'PORT.ship: הגדולה ברציף, 12 מקומות חיים — ' + JSON.stringify(t.port.ship));
  // המקומות החיים: בקומה העליונה, מול העגורנים (z 2648/2674/2700/2726 ובקטנה 2674/2726), ואין בהם שום מכולה אפויה ברשת
  const slots = await page.evaluate(() => {
    const sc = window.__TC3D.api('render').scene(), out = {};
    for (const [kind, name] of [['container', 'ship:נשר הים'], ['feeder', 'ship:כנף השחר']]) {
      const o = sc.getObjectByName(name), S = o && o.userData.liveSlots, P = o && o.children[0].geometry.attributes.position;
      if (!S) { out[kind] = null; continue; }
      const F = o.userData.farBody.attributes.position, hit = (A) => S.filter((q) => { for (let i = 0; i < A.count; i += 3) { const x = (A.getX(i) + A.getX(i + 1) + A.getX(i + 2)) / 3 - q.x, y = (A.getY(i) + A.getY(i + 1) + A.getY(i + 2)) / 3 - q.y, z = (A.getZ(i) + A.getZ(i + 1) + A.getZ(i + 2)) / 3 - q.z; if (Math.abs(x) < 1.15 && y > 0.15 && y < 2.75 && Math.abs(z) < 5.9) return true; } return false; }).length;
      const below = S.filter((q) => { for (let i = 0; i < P.count; i += 3) { const y = (P.getY(i) + P.getY(i + 1) + P.getY(i + 2)) / 3 - q.y; if (y < 0.05 && y > -0.12 && Math.abs(P.getX(i) - q.x) < 1.4 && Math.abs(P.getZ(i) - q.z) < 6.3 && P.getY(i) === P.getY(i + 1)) return true; } return false; }).length;
      out[kind] = { n: S.length, z: [...new Set(S.map((q) => 2700 + q.z))], baked: hit(P), bakedFar: hit(F), below, y: S[0].y };
    }
    return out;
  });
  ok(slots.container && slots.container.n === 12 && slots.container.z.join() === '2648,2674,2700,2726' && !slots.container.baked && !slots.container.bakedFar && slots.container.below === 12, 'הגדולה: 12 מקומות מול ארבעת העגורנים, ריקים ברשת, ומתחתם מכולה — ' + JSON.stringify(slots.container));
  ok(slots.feeder && slots.feeder.n === 8 && slots.feeder.z.join() === '2674,2726' && !slots.feeder.baked && !slots.feeder.bakedFar && slots.feeder.below === 8, 'הקטנה: 8 מקומות — ' + JSON.stringify(slots.feeder));
  const south = t.fleet.filter((f) => /tanker|bulk|roro/.test(f.kind));
  ok(south.filter((f) => f.ph === 'dock').length === 1 && south.some((f) => f.ph === 'anchor' && f.x < 900), 'ברציף הדרומי אונייה אחת, ואחרת עוגנת בחוץ לפני הגשר: ' + south.map((f) => `${f.name} ${f.ph}`).join(', '));
  // המרינה
  ok(t.marina && t.marina.boats >= 30, 'סירות במרינה: ' + t.marina.boats);
  await cam(page, { x: 805, y: 22, z: 1010, lx: 880, ly: 0, lz: 1110, fov: 55 }, [965, 1110]);
  await sim(page, 2);
  await shot(page, 'marina_day');
  // עגורן: אחרי ~40 שנ' עגינה — מכולה עברה מהאונייה לרציף
  await sim(page, 30);
  await cam(page, { x: 1120, y: 38, z: 2600, lx: 1192, ly: 12, lz: 2700, fov: 55 });
  await page.evaluate(() => window.__TC3D.step(90));
  t = await tr(page);
  ok(t.port.craneMoves > 0, 'העגורנים זזים כשהאונייה עוגנת: ' + t.port.craneMoves);
  // רגע שבו העגורן נושא מכולה מעל המים — לצילום היום
  await shot(page, 'port_day');
  await sim(page, 40);
  t = await tr(page);
  ok(t.port.lifts > 0, 'מכולות הורדו מהאונייה לרציף: ' + t.port.lifts);
  // הפנקס החי של הנמל (systems/port — snapshot().harbor): המכולה שהעגורן הוריד ממשיכה אל הערימה, ומשאיות הכביש פעילות
  ok(t.harbor && t.harbor.stats.sts > 0, 'הפנקס סופר את המכולות שהורדו: ' + JSON.stringify(t.harbor && t.harbor.stats));
  for (let k = 0; k < 9 && !(t.harbor.stats.stackIn > 0); k++) { await sim(page, 20); t = await tr(page); }
  ok(t.harbor.stats.stackIn > 0, 'מכולה מהאונייה הגיעה לערימה: ' + JSON.stringify(t.harbor.stats));
  ok(t.harbor.tractors.length >= 2 && t.harbor.road && t.harbor.road.length >= 3, `גוררי רציף ומשאיות כביש פעילים: ${t.harbor.tractors.length}, ${t.harbor.road && t.harbor.road.length}`);
  await cam(page, { x: 1235, y: 22, z: 2610, lx: 1205, ly: 4, lz: 2690, fov: 55 });
  await sim(page, 4);
  await shot(page, 'port_trucks');
  // צילום מקרוב: שם ודגל, מכולות עם לוגו
  await cam(page, { x: 1150, y: 14, z: 2600, lx: 1182, ly: 9, lz: 2660, fov: 50 });
  await sim(page, 10);
  await shot(page, 'port_close');
  // יציאה: עד סוף העגינה (300 שנ') — הגוררות מלוות
  for (let k = 0; k < 60 && cargo().ph === 'dock'; k++) { await sim(page, 10); t = await tr(page); }
  await sim(page, 20);
  t = await tr(page);
  ok(cargo().ph === 'move', 'האונייה יוצאת מהרציף: ' + cargo().ph);
  const tugs = t.fleet.filter((f) => f.kind === 'tug' && f.busy).length;
  ok(tugs >= 1, 'גוררות מלוות ביציאה: ' + tugs);
  await cam(page, { x: 980, y: 70, z: 2520, lx: 1100, ly: 0, lz: 2680, fov: 55 });
  await sim(page, 20);
  await shot(page, 'port_depart');
  ok(!t.port.docked, 'העגורנים עוצרים כשאין אונייה');
  ok(t.wakes > 0, 'שובל מאחורי אוניות בתנועה: ' + t.wakes);
  // הקטנה, שעגנה בחוץ, נכנסת מיד אחריה; ואחר כך הגדולה חוזרת. הרציף ריק לכל היותר ~3 דקות
  ok(small().ph === 'anchor' || small().ph === 'move', 'הקטנה מחכה במעגן או כבר בדרך פנימה: ' + small().ph);
  let k2 = 0; for (; k2 < 40 && small().ph !== 'dock'; k2++) { await sim(page, 10); t = await tr(page); }
  ok(small().ph === 'dock' && Math.abs(small().x - 1182) < 1 && small().z === 2700, `הקטנה ברציף העגורנים: ${small().x}, ${small().z}`);
  await sim(page, 10); t = await tr(page);
  ok(t.port.docked && t.port.ship.kind === 'feeder' && t.port.ship.slots === 8, 'PORT.ship מתחלף לקטנה: ' + JSON.stringify(t.port.ship));
  ok(t.port.emptyMax > 60 && t.port.emptyMax <= 190, 'הרציף היה ריק ' + t.port.emptyMax + ' שנ\'');
  { const n0 = t.harbor.stats.sts; for (let k = 0; k < 12 && !(t.harbor.stats.sts > n0); k++) { await sim(page, 10); t = await tr(page); } ok(t.harbor.stats.sts > n0, `העגורנים פורקים גם את הקטנה: ${n0} ← ${t.harbor.stats.sts}`); }
  await cam(page, { x: 1090, y: 34, z: 2620, lx: 1186, ly: 8, lz: 2705, fov: 50 }, [1198.5, 2640]);
  await shot(page, 'port_feeder');
  let back = false, tankerIn = false;
  for (let k = 0; k < 60 && !(back && tankerIn); k++) { await sim(page, 30); t = await tr(page); if (cargo().ph === 'dock') back = true; if (t.fleet.find((f) => f.kind === 'tanker').ph === 'dock') tankerIn = true; }
  ok(back, 'האונייה הגדולה חזרה ועגנה שוב');
  ok(tankerIn, 'המכלית נכנסה לרציף הדרומי אחרי שספינת הרכבים פינתה אותו');
  ok(t.port.emptyMax <= 190, 'רציף העגורנים ריק לכל היותר ~3 דקות: ' + t.port.emptyMax);
  const pol = t.fleet.find((f) => f.kind === 'police'); await sim(page, 20); t = await tr(page); const pol2 = t.fleet.find((f) => f.kind === 'police');
  ok(Math.hypot(pol.x - pol2.x, pol.z - pol2.z) > 20, 'ספינת המשטרה מסיירת');
  await page.close();
}
// ---------- לילה: אורות ----------
{
  const page = await open(22);
  await sim(page, 40);
  await cam(page, { x: 1100, y: 40, z: 2580, lx: 1190, ly: 10, lz: 2710, fov: 55 });
  await page.evaluate(() => window.__TC3D.step(60));
  await shot(page, 'port_night');
  await page.close();
}
ok(errs.length === 0, 'אין שגיאות' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''));
await browser.close();
server.close && server.close();
console.log(fails ? `✗ ${fails} כישלונות` : '✓ הנמל עובד');
process.exit(fails ? 1 : 0);
