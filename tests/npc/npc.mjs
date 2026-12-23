#!/usr/bin/env node
// בדיקת דמויות הסיפור (npc): בונה עם tests/npc/vite.npc.config.mjs (מוסיף את המערכת ל-REGISTRY רק בבנייה הזו, הפלט מחוץ
// למאגר), מגיש, פותח ?test ובודק דרך __TC3D: 10 הדמויות (משולשים ב-LOD0 ≤ 8000), scene() לכל אחת (ליד ה-POI, על הקרקע,
// לא בתוך בניין), talk / lookAt / walkTo, שיחה מלאה (שורות m01 — זאב ויוסף) בצעדים דטרמיניסטיים עד הסוף (מצלמה חוזרת,
// שליטה חוזרת, npc:converse-end), ביטול, שיחה מתוך רכב, שתי ריצות זהות, ניקוי (despawn), גיבוי (?fallback=npc, ?failrun=npc),
// אין שגיאות בקונסול. אחר כך: tools/check_build.mjs על הפלט, ו-tests/smoke (עם הבנייה הרגילה).
// --shots: צילומים לתיקייה מחוץ למאגר (TC3D_SHOTS או <tmp>/tc3d_shots/npc) — כל דמות מקרוב (ראש וכתפיים + גוף מלא)
// ביום (11) ובערב (19.3) במקום שלה, 3 פריימים משיחה (כפול, מעל הכתף על הדמות, מעל הכתף על יוסף), מרדכי באולפן.
// שימוש: node tests/npc/npc.mjs [--no-build] [--shots | --only-shots] [--no-smoke]
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const DIST = path.resolve(process.env.TC3D_NPC_DIST || path.join(os.tmpdir(), 'tc3d_npc_dist'));
const SHOTS = path.resolve(process.env.TC3D_SHOTS || path.join(os.tmpdir(), 'tc3d_shots', 'npc'));
for (const d of [DIST, SHOTS]) if (d === ROOT || d.startsWith(ROOT + path.sep)) { console.error('התיקייה חייבת להיות מחוץ למאגר: ' + d); process.exit(1); }
const argv = process.argv.slice(2);
const WANT_SHOTS = argv.includes('--shots') || argv.includes('--only-shots');
const ONLY_SHOTS = argv.includes('--only-shots'); // רק צילומים (פיתוח)
if (!argv.includes('--no-build')) {
  const b = spawnSync('npx', ['vite', 'build', '--config', 'tests/npc/vite.npc.config.mjs', '--logLevel', 'warn'], { cwd: ROOT, stdio: 'inherit', env: { ...process.env, TC3D_NPC_DIST: DIST } });
  if (b.status !== 0) { console.error('הבנייה נכשלה'); process.exit(1); }
}

const IDS = ['zeev', 'mordechai', 'shuki', 'shmuel', 'shabtai', 'gideon', 'nahum', 'alon', 'mayor', 'yoni', 'menashe', 'yaakov'];
const NPC_API = ['spawn', 'despawn', 'scene', 'talk', 'lookAt', 'walkTo', 'converse', 'conversing', 'list', 'get'];
const m1 = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/story/missions_ch1.json'), 'utf8')).missions.find((m) => m.id === 'm01');
const LINES = m1.steps.find((s) => s.id === 'm01.s2').lines.slice(0, 4); // זאב, זאב, יוסף, זאב

const results = [];
const ok = (name, cond, info = '') => { results.push({ name, pass: !!cond }); console.log(`${cond ? '✓' : '✗'} ${name}${info ? ' — ' + info : ''}`); };
const server = await serve(DIST, 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });

async function open(query, small = true) {
  const page = await browser.newPage({ viewport: small ? { width: 480, height: 270 } : { width: 1280, height: 720 }, deviceScaleFactor: 1 });
  page.setDefaultTimeout(120000);
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  await page.goto(server.url + query);
  await page.waitForFunction(() => document.body.dataset.state === 'ready' || document.body.dataset.state === 'error', null, { timeout: 90000 });
  await page.evaluate(() => {
    const T = window.__TC3D;
    // נקודה פתוחה ליד (x0,z0)
    window.__open = (x0, z0, r = 3) => {
      const city = T.api('city');
      for (let ring = 0; ring < 40; ring++) for (let k = 0; k < 12; k++) {
        const a = (k / 12) * Math.PI * 2, d = ring * 3;
        const x = x0 + Math.cos(a) * d, z = z0 + Math.sin(a) * d;
        if (!(city.collidersNear(x, z, r) || []).some((b) => x > b.minX - r && x < b.maxX + r && z > b.minZ - r && z < b.maxZ + r) && !T.api('world').isWater(x, z)) return { x, z };
      }
      return { x: x0, z: z0 };
    };
    window.__count = (o) => { let c = 0; o.traverse(() => c++); return c; };
    window.__npcRoot = () => T.api('render').scene().getObjectByName('npc');
  });
  return { page, errors };
}

// ---------- הרצף הדטרמיניסטי ----------
const SCRIPT = ([IDS, LINES]) => {
  const T = window.__TC3D, N = T.api('npc'), P = T.api('player'), W = T.api('world'), C = T.api('city'), V = T.api('vehicles');
  const out = { scene: {}, ev: [] };
  const ground = (x, z) => { const g = W.raycastGround(x, z); return Number.isFinite(g) ? g : W.heightAt(x, z); };
  const inBox = (x, z) => (C.collidersNear(x, z, 2) || []).some((b) => x > b.minX && x < b.maxX && z > b.minZ && z < b.maxZ);
  T.step(2);
  T.input.tap('use'); T.step(90); // יציאה מהרכב (F — 'use'; E הוא פעולה במשימה)
  out.mode0 = P.mode();
  out.rootCount0 = window.__count(window.__npcRoot());
  // כל הדמויות במקום שלהן
  for (const id of IDS) {
    const r = N.scene(id);
    const g = N.get(id);
    const poiId = g && g.poi;
    const poi = poiId && W.poi(poiId);
    out.scene[id] = {
      ok: r, poi: poiId, dist: poi ? +Math.hypot(g.x - poi.x, g.z - poi.z).toFixed(2) : null,
      dy: g ? +(g.y - ground(g.x, g.z)).toFixed(3) : null, inBox: g ? inBox(g.x, g.z) : null, water: g ? W.isWater(g.x, g.z) : null,
      tris: g ? g.triangles[0] : null, tris1: g ? g.triangles[1] : null, state: g && g.state, prop: g && g.prop, vid: g && g.vid,
    };
  }
  out.list = N.list();
  out.airport = N.scene('zeev', { poi: 'airport_terminal' }) && N.get('zeev').poi;
  N.scene('zeev');
  // נראות ו-LOD: יוסף ליד שוקי
  const sh = N.get('shuki');
  const sp = window.__open(sh.x + 5, sh.z + 5, 0.8);
  P.teleport(sp.x, sp.z, 0);
  T.step(3);
  out.vis = { shuki: N.get('shuki').visible, shukiLod: N.get('shuki').lod, mayor: N.get('mayor').visible };
  P.teleport(sh.x + 25, sh.z, 0); T.step(3);
  out.vis.shukiFarLod = N.get('shuki').lod;
  P.teleport(sp.x, sp.z, 0); T.step(3);
  // talk
  out.talk = N.talk('shuki', true); T.step(30);
  out.talking = N.get('shuki').talking;
  N.talk('shuki', false);
  // lookAt: נקודה 90° ימינה → הגוף מסתובב
  const s1 = N.get('shuki');
  const tx = s1.x + Math.cos(s1.heading) * 6, tz = s1.z + Math.sin(s1.heading) * 6;
  out.look = N.lookAt('shuki', tx, s1.y + 1.6, tz);
  T.step(150);
  const s2 = N.get('shuki');
  const want = Math.atan2(tx - s2.x, -(tz - s2.z));
  out.lookErr = +Math.abs(((want - s2.heading + Math.PI * 3) % (Math.PI * 2)) - Math.PI).toFixed(3);
  out.lookClear = N.lookAt('shuki', null);
  // walkTo
  const y0 = N.get('yoni');
  const wp = { x: y0.x + Math.sin(y0.heading) * 2.5, z: y0.z - Math.cos(y0.heading) * 2.5 };
  const yp = window.__open(y0.x - 4, y0.z - 4, 0.8);
  P.teleport(yp.x, yp.z, 0);
  out.walk = N.walkTo('yoni', wp.x, wp.z);
  T.step(20);
  out.walkState = N.get('yoni').state;
  T.step(300);
  const y1 = N.get('yoni');
  out.walkEnd = { d: +Math.hypot(y1.x - wp.x, y1.z - wp.z).toFixed(3), state: y1.state };
  // שיחה מלאה עם זאב
  const z = N.get('zeev');
  const zp = window.__open(z.x + Math.sin(z.heading) * 6, z.z - Math.cos(z.heading) * 6, 0.6);
  P.teleport(zp.x, zp.z, 0);
  T.step(5);
  let lastSeq = (T.events(1)[0] || { seq: 0 }).seq;
  const evs = [];
  const grab = () => { for (const e of T.events(60)) if (e.seq > lastSeq) { lastSeq = e.seq; if (/^npc:/.test(e.type)) evs.push({ t: e.type, p: e.payload }); } };
  const h = N.converse('zeev', LINES);
  grab();
  out.handle = h && h.id;
  out.during = { conv: N.conversing(), ctl: P.controlEnabled(), cam: P.cameraMode() };
  const lines = [];
  let steps = 0, lastLine = -1;
  // צעדים בקבוצות של 5 (פריים אחד לכל קבוצה — הציור ב-swiftshader יקר)
  for (; steps < 6000 && N.conversing(); steps += 5) {
    const st = T.step(5);
    grab();
    const c = st.npc && st.npc.convo;
    if (c && c.index !== lastLine) { lastLine = c.index; lines.push({ i: c.index, step: steps, shot: c.shot, talking: st.npc.npcs.zeev.talking, ctl: P.controlEnabled(), cam: P.cameraMode() }); }
  }
  out.convSteps = steps;
  out.convLines = lines;
  out.handleDone = h && h.done;
  T.step(60);
  grab();
  out.after = { conv: N.conversing(), ctl: P.controlEnabled(), cam: P.cameraMode(), talking: N.get('zeev').talking };
  out.ev = evs;
  out.pz = N.get('zeev');
  // ביטול באמצע
  N.converse('zeev', LINES); T.step(40);
  out.cancel = N.converse(null);
  T.step(2);
  out.afterCancel = { conv: N.conversing(), ctl: P.controlEnabled(), cam: P.cameraMode() };
  // שיחה מתוך רכב (ליד שוקי)
  const s3 = N.get('shuki');
  const cp = window.__open(s3.x + Math.sin(s3.heading) * 6, s3.z - Math.cos(s3.heading) * 6, 2.5);
  const vid = V.spawn('van', { x: cp.x, z: cp.z, heading: s3.heading + Math.PI / 2 }, { driver: 'none' });
  T.step(2);
  out.entered = P.enter(vid);
  T.step(240);
  out.carMode = P.mode();
  const hc = N.converse('shuki', [{ id: 't.1', char: 'shuki', text: 'יאללה, עכשיו! אתה בא איתי לטיילת?' }, { id: 't.2', char: 'yosef', text: 'עוד מעט.' }]);
  let cs = 0;
  for (; cs < 3000 && N.conversing(); cs += 10) T.step(10);
  out.car = { steps: cs, done: hc && hc.done, ctl: P.controlEnabled(), cam: P.cameraMode(), mode: P.mode() };
  out.snap = T.state().npc;
  // מחוות בשם (גם יוסף) וחפץ ביד: שם לא מוכר — false; החפץ יורד בלי ששחררו לו את הגאומטריה
  P.exit(); T.step(120);
  out.gest = { npc: ['nod', 'shake', 'shrug', 'think', 'count', 'open', 'beckon', 'give', 'take', 'lift', 'work', 'connect', 'brace', 'watch', 'thanks'].map((k) => { const r = N.gesture('shuki', k, 1); T.step(5); return r; }),
    bad: N.gesture('shuki', 'xyz', 1), noone: N.gesture('nobody', 'nod', 1), me: P.gesture('nod', 1), meBad: P.gesture('xyz', 1) };
  {
    const o3 = window.__npcRoot().clone(false); let freed = 0; o3.geometry = { dispose() { freed++; } };
    out.gest.hold = N.hold('shuki', o3); out.gest.on = !!(o3.parent && o3.parent.parent && o3.parent.parent.isBone); T.step(5);
    out.gest.off = N.hold('shuki', null); out.gest.clean = !o3.parent && freed === 0; out.gest.holdBad = N.hold('nobody', o3);
    P.setAction('carry'); out.gest.meBusy = P.gesture('nod', 1); P.setAction('connect'); T.step(5); P.setAction(null);
  }
  // ניקוי
  for (const id of IDS) N.despawn(id);
  T.step(2);
  out.rootCount1 = window.__count(window.__npcRoot());
  out.listAfter = N.list();
  out.propVehicles = IDS.map((id) => out.scene[id].vid).filter(Boolean).map((v) => !!V.get(v));
  out.despawnAgain = N.despawn('zeev');
  out.tick = T.state().tick;
  return out;
};

const runs = [];
for (let r = 0; r < (ONLY_SHOTS ? 0 : 2); r++) {
  const { page, errors } = await open('?test&seed=5&tod=11');
  const o = await page.evaluate(SCRIPT, [IDS, LINES]);
  const extra = await page.evaluate((NPC_API) => {
    const T = window.__TC3D, N = T.api('npc');
    return { statuses: T.statuses(), contract: T.contract(), apiOk: NPC_API.every((k) => typeof N[k] === 'function'), stats: T.api('render').stats() };
  }, NPC_API);
  runs.push({ o, extra, errors });
  await page.close();
}
if (!ONLY_SHOTS) {
  const [A, Bv] = runs;
  const o = A.o;
  ok('המערכת npc במצב ok, ה-api מלא', A.extra.statuses.npc === 'ok' && A.extra.apiOk, JSON.stringify(A.extra.statuses.npc));
  ok('החוזה של כל המערכות מלא', Object.keys(A.extra.contract).length === 0, JSON.stringify(A.extra.contract));
  ok('יוסף ירד מהרכב', o.mode0 === 'foot');
  for (const id of IDS) {
    const s = o.scene[id];
    ok(`${id}: scene() · ליד ${s.poi} · על הקרקע · לא בבניין · LOD0 ≤ 8000`,
      s.ok && s.dist !== null && s.dist < 25 && Math.abs(s.dy - (s.prop === 'studio' ? 0.14 : 0)) < 0.06 && !s.inBox && !s.water && s.tris > 0 && s.tris <= 8000,
      `מרחק ${s.dist} מ' · dy ${s.dy} · ${s.tris}/${s.tris1} משולשים · ${s.state}${s.prop ? ' · ' + s.prop : ''}${s.vid ? ' ' + s.vid : ''}`);
  }
  ok('מרדכי יושב באולפן', o.scene.mordechai.state === 'sit' && o.scene.mordechai.prop === 'studio');
  ok('הטנדר של זאב והאמבולנס של שמואל', !!o.scene.zeev.vid && !!o.scene.shmuel.vid, `${o.scene.zeev.vid} ${o.scene.shmuel.vid}`);
  ok(`list() — ${IDS.length} דמויות`, o.list.length === IDS.length);
  ok('scene(zeev, {poi:airport_terminal})', o.airport === 'airport_terminal');
  ok('נראות: קרוב — נראה ו-LOD0, רחוק (>60 מ\') — מוסתר; 25 מ\' — LOD1', o.vis.shuki && o.vis.shukiLod === 0 && !o.vis.mayor && o.vis.shukiFarLod === 1, JSON.stringify(o.vis));
  ok('talk', o.talk && o.talking);
  ok('lookAt 90° → הגוף מסתובב אל המטרה', o.look && o.lookErr < 0.35 && o.lookClear, `שגיאה ${o.lookErr} רד'`);
  ok('walkTo — הולך ועוצר במטרה', o.walk && o.walkState === 'walk' && o.walkEnd.d < 0.2 && o.walkEnd.state === 'stand', JSON.stringify(o.walkEnd));
  ok('שיחה: מתחילה — שליטה כבויה, מצלמה cut', o.handle === 'zeev' && o.during.conv === 'zeev' && o.during.ctl === false && o.during.cam === 'cut', JSON.stringify(o.during));
  const ls = o.convLines;
  ok('שיחה: 4 שורות לפי הסדר, שוט כפול ואז מעל הכתף', ls.length === 4 && ls.map((l) => l.i).join() === '0,1,2,3' && ls[0].shot === 'two' && ls[1].shot === 'npc' && ls[2].shot === 'yosef' && ls[3].shot === 'npc',
    ls.map((l) => `${l.i}@${l.step}:${l.shot}`).join(' '));
  ok('שיחה: זאב מדבר בשורות שלו ומקשיב בשורה של יוסף', ls.length === 4 && ls[0].talking && ls[1].talking && !ls[2].talking && ls[3].talking);
  ok('שיחה: נגמרת — מצלמה חוזרת, שליטה חוזרת, handle.done', !o.after.conv && o.after.ctl === true && o.after.cam !== 'cut' && o.handleDone && !o.after.talking, `${o.convSteps} צעדים · ${JSON.stringify(o.after)}`);
  const types = o.ev.map((e) => e.t);
  const endEv = o.ev.find((e) => e.t === 'npc:converse-end');
  ok('אירועים: converse-start · 4×line · converse-end', types.filter((t) => t === 'npc:converse-start').length >= 1 && types.filter((t) => t === 'npc:line').length >= 4 && !!endEv && endEv.p && endEv.p.cancelled === false,
    types.slice(0, 8).join(' '));
  ok('ביטול: converse(null) — נגמר, שליטה ומצלמה חוזרות', !o.afterCancel.conv && o.afterCancel.ctl === true && o.afterCancel.cam !== 'cut', JSON.stringify(o.afterCancel));
  ok('שיחה מתוך רכב', o.entered && o.carMode === 'drive' && o.car.done && o.car.ctl && o.car.cam !== 'cut' && o.car.mode === 'drive', JSON.stringify(o.car));
  ok('מחוות בשם וחפץ ביד (npc.gesture / npc.hold / player.gesture)', o.gest.npc.every((x) => x === true) && o.gest.bad === false && o.gest.noone === false && o.gest.me === true && o.gest.meBad === false && o.gest.meBusy === false && o.gest.hold && o.gest.on && o.gest.off && o.gest.clean && o.gest.holdBad === false, JSON.stringify(o.gest));
  ok('despawn — הכול נוקה (קבוצת npc ריקה, רכבי התפאורה נמחקו)', o.rootCount1 === o.rootCount0 && o.listAfter.length === 0 && o.propVehicles.every((x) => !x) && o.despawnAgain === false, `${o.rootCount0}→${o.rootCount1}`);
  ok('שתי ריצות זהות (דטרמיניסטי)', JSON.stringify(A.o) === JSON.stringify(Bv.o), A.o.tick + ' צעדים');
  ok('אין שגיאות בקונסול', A.errors.length + Bv.errors.length === 0, A.errors.concat(Bv.errors).slice(0, 3).join(' | '));
  if (JSON.stringify(A.o) !== JSON.stringify(Bv.o)) {
    for (const k of Object.keys(A.o)) if (JSON.stringify(A.o[k]) !== JSON.stringify(Bv.o[k])) console.log('  הבדל ב-' + k + ':', JSON.stringify(A.o[k]).slice(0, 300), '≠', JSON.stringify(Bv.o[k]).slice(0, 300));
  }
}

// ---------- גיבוי ----------
for (const q of ONLY_SHOTS ? [] : ['?test&seed=5&fallback=npc', '?test&seed=5&failrun=npc']) {
  const { page, errors } = await open(q);
  await page.evaluate(() => window.__TC3D.step(40)); // המעבר לגיבוי (failrun) נגמר אחרי await
  const r = await page.evaluate(([LINES, NPC_API]) => {
    const T = window.__TC3D, N = T.api('npc');
    const st = T.statuses().npc;
    const apiOk = NPC_API.every((k) => typeof N[k] === 'function');
    const h = N.converse('zeev', LINES);
    let s = 0;
    for (; s < 6000 && N.conversing(); s += 10) T.step(10);
    const ev = T.events(300).map((e) => e.type).filter((t) => /^npc:/.test(t));
    return { st, apiOk, done: h && h.done, s, lines: ev.filter((t) => t === 'npc:line').length, end: ev.includes('npc:converse-end'), spawn: N.spawn('zeev', { x: 1, z: 1 }), list: N.list() };
  }, [LINES, NPC_API]);
  ok(`גיבוי (${q.split('&').pop()}): api מלא, שיחה בכתוביות עד הסוף`, r.st === 'fallback' && r.apiOk && r.done && r.lines === 4 && r.end && r.spawn === false && Array.isArray(r.list), JSON.stringify(r));
  ok(`גיבוי (${q.split('&').pop()}): אין שגיאות בקונסול`, errors.length === 0, errors.slice(0, 2).join(' | '));
  await page.close();
}

// ---------- צילומים ----------
if (WANT_SHOTS) {
  fs.mkdirSync(SHOTS, { recursive: true });
  // מצלמה במצב cut מההתחלה — כל cameraCut הבא מתחלף מיד (בלי המעבר הרך של 0.9 ש' מהמצלמה הרגילה)
  const prep = async (page) => page.evaluate(() => {
    const T = window.__TC3D, P = T.api('player');
    T.step(2); T.input.tap('use'); T.step(90);
    const p = P.position();
    P.cameraCut({ x: p.x + 5, y: p.y + 3, z: p.z + 5, lx: p.x, ly: p.y + 1, lz: p.z, duration: 0, then: 'hold' });
    for (let i = 0; i < 6; i++) T.step(10);
  });
  // מקרוב: ראש וכתפיים + גוף מלא
  for (const tod of [11, 19.3]) {
    const { page } = await open(`?test&seed=5&tod=${tod}`, false);
    await prep(page);
    for (const id of IDS) {
      await page.evaluate(([id, tod]) => {
        const T = window.__TC3D, N = T.api('npc'), P = T.api('player');
        for (const o of N.list()) if (o !== id) N.despawn(o);
        N.scene(id);
        T.setTime(tod);
        const g = N.get(id);
        // צד המצלמה — הרחק מרכב התפאורה
        const v = g.vid && T.api('vehicles').get(g.vid);
        window.__side = v && (v.x - g.x) * Math.cos(g.heading) + (v.z - g.z) * Math.sin(g.heading) > 0 ? -1 : 1;
        // יוסף מאחורי המצלמה (קרוב מספיק לנראות ו-LOD0)
        const a = g.heading + 0.42 * window.__side;
        const sp = window.__open(g.x + Math.sin(a) * 9, g.z - Math.cos(a) * 9, 0.5);
        P.teleport(sp.x, sp.z, 0);
        T.step(3);
      }, [id, tod]);
      for (const [kind, dist, dy, ly, fov] of [['head', 1.25, 0.0, -0.06, 30], ['body', 3.9, -0.55, -0.72, 38]]) {
        await page.evaluate(([id, dist, dy, ly, fov]) => {
          const T = window.__TC3D, N = T.api('npc'), P = T.api('player');
          const g = N.get(id);
          const k = g.state === 'sit' ? 1.2 : 1.66;
          const ey = g.y + k * (id === 'yoni' ? 0.955 : 1);
          const a = g.heading + 0.42 * window.__side;
          const cx = g.x + Math.sin(a) * dist, cz = g.z - Math.cos(a) * dist;
          P.cameraCut({ x: cx, y: ey + dy, z: cz, lx: g.x, ly: ey + ly, lz: g.z, fov, duration: 0, then: 'hold' });
          T.step(20);
        }, [id, dist, dy, ly, fov]);
        await page.screenshot({ path: path.join(SHOTS, `${id}_${kind}_${String(tod).replace('.', '')}.png`) });
      }
    }
    await page.close();
  }
  // שיחה עם זאב: שוט כפול, מעל הכתף על זאב, מעל הכתף על יוסף · ומרדכי באולפן
  for (const [id, lines, tag] of [
    ['zeev', LINES, 'zeev'],
    ['mordechai', [{ id: 's.1', char: 'mordechai', text: 'יוסף! ברוך הבא לקול טורבו. שב, שב, אנחנו באוויר בעוד דקה.' }, { id: 's.2', char: 'mordechai', text: 'כל העיר מדברת על הנהג החדש של זאב. אז מה, תספר למאזינים?' }, { id: 's.3', char: 'yosef', text: 'אני רק נוהג. הם יכולים לשמוע את המנוע.' }], 'mordechai'],
  ]) {
    const { page } = await open('?test&seed=5&tod=11', false);
    await prep(page);
    await page.evaluate((id) => { const T = window.__TC3D, N = T.api('npc'), P = T.api('player'); N.scene(id); const g = N.get(id); const sp = window.__open(g.x + Math.sin(g.heading) * 7, g.z - Math.cos(g.heading) * 7, 0.6); P.teleport(sp.x, sp.z, 0); T.step(30); }, id);
    if (id === 'mordechai') {
      // האולפן ממבט רחב
      await page.evaluate(() => {
        const T = window.__TC3D, N = T.api('npc'), P = T.api('player');
        const g = N.get('mordechai');
        const a = g.heading - 0.5;
        P.cameraCut({ x: g.x + Math.sin(a) * 4.6, y: g.y + 1.7, z: g.z - Math.cos(a) * 4.6, lx: g.x, ly: g.y + 1.05, lz: g.z, fov: 46, duration: 0, then: 'hold' });
        T.step(20);
      });
      await page.screenshot({ path: path.join(SHOTS, 'studio_wide.png') });
    }
    await page.evaluate(([id, lines]) => { window.__TC3D.api('npc').converse(id, lines); }, [id, lines]);
    for (let li = 0; li < 3; li++) {
      await page.evaluate((li) => {
        const T = window.__TC3D, N = T.api('npc');
        for (let s = 0; s < 4000; s += 5) { const c = T.state().npc.convo; if (!c || c.index >= li) break; T.step(5); }
        T.step(60); // אמצע השורה
      }, li);
      await page.screenshot({ path: path.join(SHOTS, `talk_${tag}_${li}.png`) });
    }
    await page.close();
  }
  console.log('צילומים: ' + SHOTS);
}

await browser.close();
await server.close();

// ---------- בדיקת הבנייה ובדיקת העלייה ----------
if (!ONLY_SHOTS) {
  const cb = spawnSync('node', [path.join(ROOT, 'tools/check_build.mjs'), DIST], { cwd: ROOT, encoding: 'utf8' });
  ok('check_build על הפלט של הבדיקה', cb.status === 0, (cb.stdout + cb.stderr).trim().split('\n').slice(-2).join(' | '));
}
if (!ONLY_SHOTS && !argv.includes('--no-smoke')) {
  const sm = spawnSync('node', [path.join(ROOT, 'tests/smoke/smoke.mjs')], { cwd: ROOT, encoding: 'utf8' });
  const lines = (sm.stdout + sm.stderr).trim().split('\n');
  ok('tests/smoke (הבנייה הרגילה)', sm.status === 0, lines.slice(-1).join(''));
}

const fails = results.filter((r) => !r.pass);
console.log(`\n${results.length - fails.length}/${results.length} עברו`);
process.exit(fails.length ? 1 : 0);
