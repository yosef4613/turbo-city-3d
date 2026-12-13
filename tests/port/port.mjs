#!/usr/bin/env node
// בדיקת הנמל החי (סבב 2 של גרסה 2): האוניות נוצרות (כל הצי — שמות וסוגים), אוניית המכולות עוגנת והעגורנים פורקים ממנה
// מכולות, היא יוצאת עם הגוררות ונכנסת שוב, המכלית נכנסת לרציף שלה, הסירות במרינה, ואין שגיאות.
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
const cam = (page, c, tp = [1210, 2640]) => page.evaluate(([c, tp]) => { const T = window.__TC3D; try { T.api('player').teleport(tp[0], tp[1], 0); } catch { /* */ } T.api('render').setCameraOverride(c); T.step(2); }, [c, tp]);
async function shot(page, name) { if (!SHOTS) return; await page.waitForTimeout(600); await page.screenshot({ path: path.join(SHOTS, name + '.jpg'), type: 'jpeg', quality: 82 }); }

// ---------- יום: הצי, העגורנים, יציאה וכניסה ----------
{
  const page = await open(11);
  await page.evaluate(() => window.__TC3D.step(2));
  let t = await tr(page);
  const fleet = t.fleet || [];
  console.log('הצי: ' + fleet.map((f) => `${f.name} (${f.kind})`).join(' · '));
  for (const k of ['container', 'tanker', 'cruise', 'roro', 'trawl', 'fish', 'ferry', 'tug', 'pilot']) ok(fleet.some((f) => f.kind === k), 'יש ' + k);
  ok(fleet.filter((f) => f.kind === 'tug').length === 3, '3 גוררות (עוז, איתן, גבור)');
  ok(fleet.every((f) => f.name), 'לכל אונייה יש שם');
  const cargo = () => t.fleet.find((f) => f.kind === 'container');
  ok(cargo().ph === 'dock' && t.port.docked, 'בתחילת המשחק "נשר הים" ברציף');
  ok(Math.abs(cargo().x - 1182) < 6, 'האונייה צמודה לרציף (x≈1182): ' + cargo().x);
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
  ok(t.trucks && t.trucks.stops >= 1, 'משאיות בנמל, עוצרות מתחת לעגורנים: ' + JSON.stringify(t.trucks));
  for (let k = 0; k < 8 && !(t.trucks && t.trucks.picked > 0); k++) { await sim(page, 20); t = await tr(page); }
  ok(t.trucks && t.trucks.picked > 0, 'משאית קיבלה מכולה מהעגורן ויצאה איתה: ' + JSON.stringify(t.trucks));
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
  // לחכות שתחזור (ים, 120 שנ' בחוץ, כניסה)
  let back = false;
  for (let k = 0; k < 40 && !back; k++) { await sim(page, 60); t = await tr(page); if (cargo().ph === 'dock') back = true; }
  ok(back, 'האונייה חזרה ועגנה שוב');
  const tk = t.fleet.find((f) => f.kind === 'tanker');
  ok(['move', 'dock', 'away'].includes(tk.ph), 'המכלית בתנועה: ' + tk.ph);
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
