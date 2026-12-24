#!/usr/bin/env node
// בדיקת בית הכנסת הגדול (r4-synagogue). צריך dist בנוי (או TC3D_DIST).
//   node tests/city/synagogue.mjs [--data] [--only=a,b,…] [--headed]
//  א) Node: המגרש על נתוני העולם (applySite) — 4 בניינים, מזהים = מקום במערך, המקום ליד כביש, אין כביש / בניין אחר / נקודת
//     משימה בתוך המגרש, אידמפוטנטי; השבת והגובה של הדרך; אין שמות קודש ונוסחי תפילה בקבצים ובמשימות הצד.
//  ב) דפדפן (rq=low): map · foot (מהמדרכה עד הדלת) · car (סדאן ואופנוע) · radio · police · door (בהליכה) · taxi · shabbat.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';
import { mergeWorldPart } from '../../src/shared/worldload.js';
import { SYN, F, G0, DOOR, applySite, inLot, toWorld, toLocal, curbPoint, isShabbat } from '../../src/systems/city/synagogue/layout.js';
import { walkY, walkIn, ridesOff, GAP_V } from '../../src/systems/city/synagogue/rides.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const ONLY = (process.argv.find((a) => a.startsWith('--only=')) || '').slice(7).split(',').filter(Boolean);
const want = (k) => !ONLY.length || ONLY.includes(k);
let fails = 0, n = 0;
const ok = (name, cond, info = '') => { n++; if (!cond) fails++; console.log(`${cond ? '✔' : '✘'} ${name}${info !== '' ? ' — ' + info : ''}`); };
const readJson = (p) => JSON.parse(fs.readFileSync(path.join(ROOT, p), 'utf8'));

// ---------- א. נתונים (Node) ----------
const load = () => { const W = readJson('data/world/world.json'); for (const p of W.parts || []) mergeWorldPart(W, readJson('data/world/' + p)); return W; };
const W0 = load(), W = applySite(load());
const ids = Object.values(SYN.ids);
ok('נתונים: ארבעה בניינים של המקום, והמספר הכולל לא השתנה', W.buildings.filter((b) => b.style === 'synagogue').length === 4 && ids.every((i) => W.buildings[i].style === 'synagogue') && W.buildings.length === W0.buildings.length, ids.join(','));
ok('נתונים: המזהים נשמרו (id = מקום במערך)', W.buildings.every((b, i) => b.id === i), W.buildings.length);
const poi = W.poi.find((p) => p.id === SYN.id);
const segD = (p, a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], k = Math.max(0, Math.min(1, ((p.x - a[0]) * dx + (p.z - a[1]) * dz) / (dx * dx + dz * dz || 1))); return Math.hypot(p.x - a[0] - dx * k, p.z - a[1] - dz * k); };
let roadD = Infinity;
for (const e of W.roads.edges) for (let i = 1; i < e.pts.length; i++) roadD = Math.min(roadD, segD(poi, e.pts[i - 1], e.pts[i]));
ok('נתונים: המקום great_synagogue — על המדרכה, מחוץ למגרש וליד כביש', poi && poi.name === 'בית הכנסת הגדול' && !inLot(poi.x, poi.z) && roadD < 14 && roadD > 5.5 && W.roads.edges.some((e) => e.id === poi.edge), `${roadD.toFixed(1)} מ' מציר הכביש`);
let roadIn = 0;
for (const e of W.roads.edges) for (let i = 1; i < e.pts.length; i++) for (let k = 0; k <= 8; k++) if (inLot(e.pts[i - 1][0] + ((e.pts[i][0] - e.pts[i - 1][0]) * k) / 8, e.pts[i - 1][1] + ((e.pts[i][1] - e.pts[i - 1][1]) * k) / 8, 5)) roadIn++;
ok('נתונים: אין כביש בתוך המגרש (וגם לא 5 מ׳ ממנו)', roadIn === 0, String(roadIn));
const other = W.buildings.filter((b) => !ids.includes(b.id) && (b.poly || []).some((p) => inLot(p[0], p[1], -0.5)));
ok('נתונים: אין בניין אחר בתוך המגרש', other.length === 0, other.map((b) => b.id).join(','));
const hits = [];
const walk = (o, f) => {
  if (Array.isArray(o)) { if (o.length >= 2 && o.length <= 4 && o.every((v) => typeof v === 'number') && (inLot(o[0], o[1], 3) || (o.length === 3 && inLot(o[0], o[2], 3)))) hits.push(f); o.forEach((x) => walk(x, f)); } else if (o && typeof o === 'object') { if (typeof o.x === 'number' && typeof o.z === 'number' && inLot(o.x, o.z, 3)) hits.push(f); Object.values(o).forEach((x) => walk(x, f)); }
};
for (const d of ['story', 'activities', 'jobs']) for (const f of fs.readdirSync(path.join(ROOT, 'data', d))) if (f.endsWith('.json')) walk(readJson(`data/${d}/${f}`), d + '/' + f);
walk(W.parked || [], 'parked'); walk((W.poi || []).filter((p) => p.id !== SYN.id), 'poi');
ok('נתונים: אין נקודה של משימה / פעילות / חניה / מקום אחר בתוך המגרש', hits.length === 0, hits.slice(0, 5).join(' '));
const once = JSON.stringify([W.buildings.length, W.areas.length, W.poi.length, W.props.trees.length, W.buildings[SYN.ids.hall]]);
applySite(W);
ok('נתונים: החלה חוזרת לא משנה כלום', once === JSON.stringify([W.buildings.length, W.areas.length, W.poi.length, W.props.trees.length, W.buildings[SYN.ids.hall]]) && W.areas.filter((a) => a.id === 'synagogue_plaza').length === 1);
ok('שבת לפי הלוח: שישי בערב ושבת — כן; שישי בבוקר ומוצאי שבת — לא; ההסעות נפסקות עוד לפני', isShabbat(6, 19) && isShabbat(7, 11) && !isShabbat(6, 10) && !isShabbat(7, 21) && !isShabbat(1, 19) && isShabbat(14, 11) && ridesOff(6, 16) && !ridesOff(6, 12) && !ridesOff(7, 21));
let mono = true; for (let s = SYN.stairs.s1; s > SYN.stairs.s0; s -= 0.25) { const a = walkY(s - 0.25), b = walkY(s); if (b != null && a < b - 1e-9) mono = false; }
ok('הדרך של היורדים: עולה מהרחבה אל הפודיום', mono && walkY(90) === undefined && Math.abs(walkY(50) - F) < 1e-6 && Math.abs(walkY(SYN.stairs.s1 - 0.01) - G0) < 0.05);
{
  // משני צידי הכביש, רכב לאורך הכביש: הדרך לא עוברת דרך הרכב, ונכנסת לרחבה רק במרווח שבין העמודונים
  let bad = 0;
  for (const side of [1, -1]) for (const v0 of [-12, 0, 9]) {
    const [cx, cz] = toWorld(v0, SYN.street + 2), [fx, fz] = toWorld(v0 + 0.3, SYN.street + 2 + side * 1.5);
    const pts = walkIn({ x: fx, z: fz }, { x: cx, z: cz, heading: SYN.ang + Math.PI / 2, len: 4.8, w: 1.85 }).map((p) => toLocal(p.x, p.z));
    for (let i = 1; i < pts.length; i++) for (let k = 0; k <= 40; k++) {
      const v = pts[i - 1][0] + ((pts[i][0] - pts[i - 1][0]) * k) / 40, s = pts[i - 1][1] + ((pts[i][1] - pts[i - 1][1]) * k) / 40;
      if (Math.abs(v - v0) < 2.4 && Math.abs(s - SYN.street - 2) < 0.92) bad++;
      if (s < SYN.plaza.s1 + 0.4 && s > SYN.stairs.s1 && Math.abs(v - GAP_V) > 0.2) bad++;
    }
  }
  ok('הדרך של היורדים: עוקפת את הרכב, ונכנסת לרחבה במרווח שבין העמודונים', bad === 0, String(bad));
}
{
  const files = [], dir = (d) => { for (const f of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, f.name); if (f.isDirectory()) dir(p); else if (/\.js$/.test(f.name)) files.push([path.relative(ROOT, p), fs.readFileSync(p, 'utf8')]); } };
  dir(path.join(ROOT, 'src/systems/city/synagogue'));
  const gigs = readJson('data/jobs/gigs.json').gigs.filter((g) => /shul_|elder_/.test(g.id));
  files.push(['gigs.json', JSON.stringify(gigs)]);
  // שמות קודש, פתיחות של ברכות ותפילות, ופסוקים מוכרים — בכל צורה, גם עם ניקוד
  const BAD = [/י[־-]?הו[־-]?ה/, /אלו?[הק]ים/, /אלו?[הק]י(נו|ך|כם)/, /(^|[^א-ת])[בלוהמכ]?אדנ[־-]?י([^א-ת]|$)/, /(^|[^א-ת])שדי([^א-ת]|$)/, /ברוך אתה/, /שמע ישראל/, /שויתי/, /דע לפני מי/, /מה טובו/, /אשרי יושבי/, /קדוש קדוש/, /בשם ה['׳]/];
  const found = files.flatMap(([f, t]) => { const s = t.normalize('NFD').replace(/[\u0591-\u05c7]/g, (c) => (c === '\u05be' ? '-' : '')); return BAD.filter((r) => r.test(s)).map((r) => f + ':' + r); });
  ok('אין שמות קודש, ברכות או פסוקים בקבצים של המקום ובמשימות אליו', found.length === 0 && gigs.length === 2, found.join(' ') || files.length + ' קבצים');
}
if (process.argv.includes('--data')) { console.log(`${n - fails}/${n}`); process.exit(fails ? 1 : 0); }

// ---------- ב. בדפדפן ----------
const server = await serve(process.env.TC3D_DIST ? path.resolve(process.env.TC3D_DIST) : path.join(ROOT, 'dist'), 0);
const browser = await chromium.launch({ headless: !process.argv.includes('--headed'), args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const errs = [];
const G = { SYN, DOOR, F, G0, GAP_V, curb: curbPoint() };
try {
  const page = await browser.newPage({ viewport: { width: 480, height: 270 }, deviceScaleFactor: 1 });
  page.setDefaultTimeout(300000);
  page.on('console', (m) => { if (m.type() === 'error' || (m.type() === 'warning' && /בית הכנסת/.test(m.text()))) errs.push(m.text()); });
  page.on('pageerror', (e) => { errs.push(e.message); console.log('  pageerror:', e.message); });
  await page.goto(`${server.url}?test=missions&rq=low&tod=11`);
  await page.waitForFunction(() => ['ready', 'error'].includes(document.body.dataset.state), null, { timeout: 60000 });
  await page.addScriptTag({ content: fs.readFileSync(path.join(ROOT, 'tests/missions/solver.js'), 'utf8') });
  await page.evaluate((G) => {
    const T = window.__TC3D, P = T.api('player'), V = T.api('vehicles'), C = T.api('city');
    const S = C.synagogue(), H = (window.__syn = { G, S });
    H.rules = () => (S.rules() ? S.rules().state() : null);
    H.local = () => { const p = P.position(); const [v, s] = S.toLocal(p.x, p.z); return { v: +v.toFixed(2), s: +s.toFixed(2), y: +(p.y || 0).toFixed(2) }; };
    H.head = (dv, ds) => { const a = S.toWorld(0, 0), b = S.toWorld(dv, ds); return Math.atan2(b[0] - a[0], -(b[1] - a[1])); };
    H.foot = (v, s, dv = 0, ds = -1) => { T.input.clear(); if (P.vehicle()) { P.exit(); T.step(90); } const p = S.toWorld(v, s); P.teleport(p[0], p[1], H.head(dv, ds)); T.step(2); };
    H.drive = (type, v, s, dv, ds) => { H.foot(v + 3, s); const p = S.toWorld(v, s), h = H.head(dv, ds); T.api('traffic').clearArea(p[0], p[1], 90); const vid = V.spawn(type, { x: p[0], z: p[1], heading: h }, { driver: 'none' }); P.enter(vid); T.step(100); V.teleport(vid, { x: p[0], z: p[1], heading: h }); T.step(2); return vid; };
    H.last = () => (T.events(1)[0] || { seq: 0 }).seq;
    H.since = (q) => T.events(600).filter((e) => e.seq > q);
    T.step(30);
  }, G);

  if (want('map')) {
    const r = await page.evaluate(() => {
      const T = window.__TC3D, st = T.state();
      return { city: T.statuses().city, lm: String(st.city.landmarks || '').split(','), poi: T.api('world').poi('great_synagogue'), map: st.ui && st.ui.map && st.ui.map.shul, rules: window.__syn.rules(), info: window.__syn.S.info() };
    });
    ok('city פעיל, והמקום נבנה', r.city === 'ok' && r.lm.includes('synagogue') && !r.lm.includes('!synagogue'), r.city + ' · ' + r.lm.filter((x) => /syn/.test(x)).join(','));
    ok('המקום בעולם, במפה ובמיני־מפה', r.poi && r.poi.name === 'בית הכנסת הגדול' && r.map === true, JSON.stringify([r.poi && r.poi.name, r.map]));
    ok('הכללים נטענו', !!r.rules, JSON.stringify(r.rules));
    await page.keyboard.press('F4');
    const w = await page.evaluate(() => [...document.querySelectorAll('button')].map((b) => b.textContent).filter((t) => /בית הכנסת הגדול/.test(t)));
    await page.keyboard.press('F4');
    ok('F4: המקום, והמקום מבפנים', w.some((t) => /מבפנים/.test(t)) && w.some((t) => !/מבפנים/.test(t)), w.join(' | '));
  }

  if (want('foot')) {
    const r = await page.evaluate(() => {
      const T = window.__TC3D, H = window.__syn, P = T.api('player');
      H.foot(H.G.GAP_V, H.G.SYN.plaza.s1 + 3);
      const path = [H.local()];
      T.input.hold('up');
      let stuck = 0, far = 0;
      for (let i = 0; i < 260; i++) { T.step(20); const a = path[path.length - 1], b = H.local(); path.push(b); if (a.s - b.s < 0.05) { if (++stuck > 6) break; } else stuck = 0; far = Math.max(far, Math.abs(b.v)); if (b.s < H.G.DOOR.s + 1) break; }
      T.input.clear(); T.step(5);
      return { end: H.local(), n: path.length, far, y: [90, 70, 62.5, 50].map((s) => { const q = path.find((p) => p.s <= s); return q ? q.y : null; }), rules: H.rules(), mode: P.mode() };
    });
    ok('ברגל: מהמדרכה, ברחבה ובמדרגות עד הדלת — בלי להיתקע', r.end.s < DOOR.s + 2.5 && Math.abs(r.end.v) < 3, JSON.stringify(r.end));
    ok('ברגל: עולים אל הפודיום (6 מ׳)', Math.abs(r.end.y - F) < 0.5, `y ${r.end.y}, הפודיום ${F.toFixed(2)} · בדרך ${r.y.join(' → ')}`);
    ok('ברחבה: הכללים פעילים', r.rules && r.rules.zone === 'plaza' && r.rules.ward && r.rules.quiet < 1, JSON.stringify(r.rules));
  }

  if (want('car')) {
    for (const type of ['sedan', 'moto']) {
      const r = await page.evaluate((type) => {
        const T = window.__TC3D, H = window.__syn, V = T.api('vehicles'), P = T.api('player'), S = H.S;
        const t = type === 'moto' ? V.types().find((x) => (V.spec(x) || {}).form === 'bike') : type;
        const vid = H.drive(t, 0, 150, 0, -1), q = H.last(), e0 = H.rules() ? H.rules().evicted : 0;
        let deep = 0, inN = 0, min = 999;
        T.input.hold('up');
        for (let i = 0; i < 420; i++) { T.step(1); const p = P.position(); const [, s] = S.toLocal(p.x, p.z); min = Math.min(min, s); if (S.inLot(p.x, p.z)) { inN++; deep = Math.max(deep, H.G.SYN.lot.s1 - s); } }
        T.input.clear(); T.step(30);
        const v = V.get(vid), end = S.inLot(v.x, v.z);
        // קפיצה ישר פנימה (רשת הביטחון, גם כשיש חומה): חוזר החוצה ועומד
        const c = S.toWorld(0, 90); V.teleport(vid, { x: c[0], z: c[1], heading: 0 }); T.step(3);
        const v2 = V.get(vid), mode = P.mode(); H.foot(30, 118); V.despawn(vid);
        return { t, vid, min: +min.toFixed(1), inN, deep: +deep.toFixed(1), end, back: !S.inLot(v2.x, v2.z), kmh: v2.kmh, evicted: H.rules().evicted - e0, mode, toast: document.body.innerText.includes('לרחבה נכנסים ברגל'), q };
      }, type);
      ok(`רכב לא נכנס לרחבה (${r.t})`, !r.end && r.inN <= 1 && r.deep < 2, `הכי קרוב s=${r.min}, צעדים בפנים ${r.inN}`);
      ok(`רשת הביטחון (${r.t}): רכב שהגיע פנימה חוזר החוצה ועומד, והשחקן עדיין נוהג בו`, r.back && r.kmh < 3 && r.evicted >= 1 && r.mode === 'drive', JSON.stringify(r));
    }
    const r = await page.evaluate(() => {
      const T = window.__TC3D, H = window.__syn, V = T.api('vehicles'), S = H.S;
      H.foot(20, 118);
      const p = S.toWorld(8, 88), vid = V.spawn('sedan', { x: p[0], z: p[1], heading: 1 }, { driver: 'none' });
      T.step(80);
      const v = V.get(vid);
      return { gone: !v, out: v ? !S.inLot(v.x, v.z) : true, swept: H.rules().swept };
    });
    ok('רכב אחר שנמצא ברחבה — מפונה אל הכביש', r.out && r.swept >= 1, JSON.stringify(r));
  }

  if (want('radio')) {
    const r = await page.evaluate(async () => {
      const T = window.__TC3D, H = window.__syn, A = T.api('audio'), C = T.api('core');
      A.unlock(); await new Promise((r2) => setTimeout(r2, 800));
      const out = { ctx: A.ctxState() };
      H.drive('sedan', -20, 116.7, 1, 0); A.setStation('kol_turbo'); T.step(30);
      out.car = { st: A.station(), on: T.state().audio.driving };
      H.foot(0, 85); T.step(60);
      out.plaza = { st: A.station(), on: T.state().audio.driving, rules: H.rules() };
      // קטע מצולם ברחבה — שם הרדיו היה מתנגן גם ברגל
      C.setMode('cutscene'); for (let i = 0; i < 4; i++) T.step(30);
      out.cut = { st: A.station(), held: H.rules().held };
      C.setMode('play'); T.step(60); out.still = A.station();
      H.drive('sedan', -20, 116.7, 1, 0); T.step(30);
      out.back = { st: A.station(), on: T.state().audio.driving, rules: H.rules() };
      // בפנים: רחש רך — דרך הכללים עצמם (לא תלוי בקובץ של הפנים)
      H.foot(0, 40); const R = H.S.rules(); for (let i = 0; i < 40; i++) R.step(1 / 60, true);
      await new Promise((r2) => setTimeout(r2, 700));
      out.inside = { ...H.rules(), mixer: (T.state().audio.mixer || {}).loops, errs: (T.state().audio.mixer || {}).errs };
      T.step(3); out.after = H.rules();
      return out;
    });
    ok('רדיו: מתנגן ברכב, שקט ברחבה', r.car.on === true && r.car.st === 'kol_turbo' && r.plaza.on === false, JSON.stringify([r.car, r.plaza.on]));
    ok('רדיו: בקטע מצולם ברחבה — נעצר, ונשאר עצור עד שיוצאים', r.cut.st === 'off' && r.cut.held === 'kol_turbo' && r.still === 'off', JSON.stringify([r.cut, r.still]));
    ok('רדיו: חוזר לבד לאותה תחנה, ורעשי העיר חוזרים', r.back.st === 'kol_turbo' && r.back.on === true && r.back.rules.held === null && r.back.rules.quiet === 1, JSON.stringify(r.back));
    ok('בפנים: רחש רך (סינתזה) ורעשי העיר כמעט כבויים; ביציאה — נעצר', r.inside.quiet < 0.1 && (r.ctx !== 'running' || (r.inside.hush && !r.inside.errs)) && !r.after.hush, JSON.stringify([r.ctx, r.inside, r.after.hush]));
  }

  if (want('police')) {
    const r = await page.evaluate(() => {
      const T = window.__TC3D, H = window.__syn, V = T.api('vehicles'), POL = T.api('police'), S = H.S;
      H.drive('sedan', -30, 116.7, 1, 0);
      POL.clear('test'); POL.setWanted(2, 'test');
      for (let i = 0; i < 40 && POL.units() < 1; i++) T.step(30);
      const units0 = POL.units();
      H.foot(0, 84);
      const q = H.last(), cops = [];
      let inLot = 0, siren = 0, minD = 999, low = 5;
      for (let i = 0; i < 90; i++) {
        T.step(30);
        V.listInto(cops);
        for (const c of cops) if (c.type === 'police') {
          if (S.inLot(c.x, c.z)) inLot++;
          const [v, s] = S.toLocal(c.x, c.z); minD = Math.min(minD, Math.hypot(v, s - 84));
          if (i > 6 && V.telemetry(c.id).siren) siren++;
        }
        low = Math.min(low, POL.wanted());
      }
      const near = cops.filter((c) => c.type === 'police').map((c) => S.toLocal(c.x, c.z).map(Math.round)), ev = H.since(q).map((e) => e.type);
      const door = S.enter; void door;
      const plaza = { wanted: POL.wanted(), ward: POL.inSanctuary() };
      H.foot(-6, 108); T.step(60);
      const out = { wanted: POL.wanted(), ward: POL.inSanctuary(), units: POL.units() };
      POL.clear('test'); T.step(30);
      return { units0, inLot, siren, minD: Math.round(minD), low, near, busted: ev.includes('police:busted'), escaped: ev.includes('police:escaped'), plaza, out };
    });
    ok('משטרה: 45 שניות ברחבה עם 2 כוכבים — אף ניידת לא נכנסת ואין מעצר', r.units0 >= 1 && r.inLot === 0 && !r.busted, JSON.stringify(r));
    ok('משטרה: הכוכבים נשמרים (לא מקום מחבוא), והניידות מחכות בלי צפירה', r.low === 2 && !r.escaped && r.plaza.ward && r.siren === 0, `כוכבים ${r.low}, צפירות ${r.siren}, ממתינות ${JSON.stringify(r.near)}`);
    ok('משטרה: יוצאים — המרדף ממשיך', r.out.wanted === 2 && !r.out.ward, JSON.stringify(r.out));
  }

  if (want('door')) {
    const r = await page.evaluate(async () => {
      const T = window.__TC3D, H = window.__syn, S = H.S, wait = async (st) => { for (let i = 0; i < 200 && S.state() !== st; i++) { T.step(4); await new Promise((q) => setTimeout(q, 30)); } return S.state(); };
      T.api('police').clear('test');
      const d = S.door();
      const out = { door: d, before: S.state() };
      // הדלת מגיבה להליכה בלבד (core/walkdoor.js): חוצים את הסף עם 'up', בלי שום כפתור
      const push = async (k) => { T.input.hold('up'); for (let i = 0; i < k && S.state() === 'out'; i++) { T.step(3); await new Promise((q) => setTimeout(q, 15)); } T.input.clear(); return S.state(); };
      H.foot(0, H.G.DOOR.s + 3); T.api('police').setWanted(1, 'test'); out.wanted = await push(50); out.sign = document.body.innerText.includes('המשטרה מחפשת');
      H.foot(0, H.G.DOOR.s + 8); T.api('police').clear('test'); T.step(5); out.away = S.state(); // מתרחקים לפני שהכוכבים יורדים: מי שעדיין דוחף את הדלת נכנס מיד, וזה נכון
      H.foot(0, H.G.DOOR.s + 3); T.step(30); out.amount0 = Math.max(...S.doorAmount());
      T.input.hold('up'); for (let i = 0; i < 40 && H.local().s > H.G.DOOR.s + 0.5; i++) T.step(4); out.amount1 = Math.max(...S.doorAmount()); T.input.clear();
      out.enter = await push(80); out.in = await wait('in'); T.step(40); out.rules = H.rules();
      out.exit = S.exit(); out.out = await wait('out'); T.step(20); out.rules2 = H.rules(); out.pos = H.local();
      return out;
    });
    ok('הדלת: עם כוכבים לא נכנסים', r.before === 'out' && r.wanted === 'out' && r.sign, JSON.stringify([r.before, r.wanted, r.sign]));
    ok('הדלת: נפתחת לבד כשמתקרבים', r.away === 'out' && r.amount1 > 0.5, JSON.stringify([r.away, r.amount0, r.amount1]));
    ok('הדלת: נכנסים בהליכה, בלי כפתור (state = in), והכללים של הפנים פעילים', r.in === 'in' && r.rules && r.rules.zone === 'in', JSON.stringify([r.enter, r.in, r.rules]));
    ok('הדלת: יוצאים אל האכסדרה', r.in === 'in' && r.out === 'out' && Math.hypot(r.pos.v - DOOR.v, r.pos.s - DOOR.s) < 8 && !(r.rules2 && r.rules2.hush), JSON.stringify([r.exit, r.out, r.pos, r.rules2]));
  }

  if (want('taxi') || want('shabbat')) {
    await page.evaluate(() => { const T = window.__TC3D, M = T.api('missions'); for (const id of ['m01', 'm02', 'm03', 'm04', 'm05']) M.start(id, { force: true }) && M.complete(); T.api('economy').unlock('jobs:taxi'); T.api('economy').unlock('jobs:delivery'); T.step(120); });
  }
  if (want('taxi')) {
    const r = await page.evaluate(() => {
      const T = window.__TC3D, H = window.__syn, M = T.api('missions'), P = T.api('player'), V = T.api('vehicles'), S = H.S, N = T.api('npc');
      T.api('core').setTime(17.5, 9);
      if (M.active()) { M.abort(); T.step(5); }
      const def = window.__TC3D_GIGS.taxiDef('maariv', 'hospital');
      const s = def.steps[0], out = { dropoff: s.dropoff, board: s.taxi.lines.board.text, started: M.start(def.id, { def, force: true }) };
      const res = window.__solveMission(def.id, { noStart: true, untilPhase: 'drop' });
      out.pick = res.ok || res.why;
      // עוצרים על הכביש ליד המדרכה, בצד הרחוק מהרחבה (הנוסע יורד בצד הכביש ועוקף את הרכב)
      const c = S.toWorld(-4, 111.5), vid = P.vehicle();
      T.api('traffic').clearArea(c[0], c[1], 60);
      V.teleport(vid, { x: c[0], z: c[1], heading: H.head(1, 0) }); T.input.clear();
      const tr = [];
      let ended = 0;
      for (let i = 0; i < 260; i++) {
        T.step(20);
        if (!M.active() && !ended) ended = i;
        const p = N.get('taxi_pax'); if (!p) { if (tr.length) break; continue; }
        const [v, s2] = S.toLocal(p.x, p.z); tr.push([+v.toFixed(1), +s2.toFixed(1), +(p.y || 0).toFixed(1)]);
      }
      out.ended = ended; out.first = tr[0]; out.last = tr[tr.length - 1]; out.n = tr.length;
      out.maxY = Math.max(...tr.map((q) => q[2]));
      out.side = tr.filter((q) => q[1] < H.G.SYN.plaza.s1 && q[1] > H.G.SYN.stairs.s1 && Math.abs(q[0] - H.G.GAP_V) > 0.3).length;
      return out;
    });
    ok('מונית: נסיעת "maariv" מגיעה לבית הכנסת הגדול', r.dropoff === 'great_synagogue' && /בית הכנסת הגדול/.test(r.board) && !/כיכר/.test(r.board) && r.ended > 0, JSON.stringify([r.dropoff, r.board, r.pick, r.ended]));
    ok('מונית: הנוסע עובר בין העמודונים, עולה במדרגות ונכנס בדלת', r.last && r.last[1] < DOOR.s + 3 && r.side === 0 && Math.abs(r.maxY - F) < 0.4, JSON.stringify([r.first, r.last, r.n, r.maxY, r.side]));
  }
  if (want('shabbat')) {
    const r = await page.evaluate(() => {
      const T = window.__TC3D, M = T.api('missions'), C = T.api('core');
      window.__syn.foot(-30, 116);
      // בין כ-24 נסיעות, וחלק מהן מוחלפות בנסיעה מהשדה או לאי: ב-40 ניסיונות יוצאת בממוצע רק אחת לבית הכנסת. לכן ביום חול — עד הפעם הראשונה
      const tries = (tod, day, max = 40) => { let n = 0; for (let i = 0; i < max && !(max > 40 && n); i++) { C.setTime(tod, day, true); if (M.active()) { M.abort(); T.step(2); } if (!M.startJob('taxi')) continue; const o = JSON.stringify([M.active(), M.brief()]); if (/בית הכנסת הגדול/.test(o)) n++; } if (M.active()) { M.abort(); T.step(2); } return n; };
      return { week: tries(18.5, 9, 400), fri: tries(18.5, 13), late: tries(17.2, 13), sat: tries(18.5, 14) };
    });
    ok('בערב של יום חול — המונית מציעה גם נסיעה לבית הכנסת הגדול', r.week > 0, JSON.stringify(r));
    ok('בשבת, ולפני כניסתה — אין נסיעה לשם', r.fri === 0 && r.late === 0 && r.sat === 0, JSON.stringify(r));
  }
  const se = await page.evaluate(() => Object.entries(window.__TC3D.errors()).filter(([, v]) => v && v.length).map(([k, v]) => k + ': ' + v.map((x) => x.error).join('; ')));
  const bad = errs.concat(se).filter((e) => !/favicon|GPU stall/.test(e));
  ok('בלי שגיאות בקונסול', bad.length === 0, bad.slice(0, 4).join(' | '));
} finally {
  await browser.close();
  server.close();
}
console.log(`${n - fails}/${n}`);
process.exit(fails ? 1 : 0);
