#!/usr/bin/env node
// אוזניות (מכונה 92): הרדיו גם ברגל. מקלדת אמיתית (?test&run&keys) — כמו שחקן, ושעוני הנגנים עצמם מוכיחים שאין קטיעה.
//   node tests/audio/headphones.mjs [--no-build] [--part live|talk|places|pod|fish]     (TC3D_DIST=<dir> — הבנייה; בלי --part — כולם, שניים במקביל)
// live, talk: E החוצה מהרכב → שקט; P → רדיו → "שמע באוזניות" → נשמע בהליכה (dB); R ברגל; כניסה ויציאה מרכב בלי קטיעה (שידור חי + יוטיוב,
//         לפי השעון שלהם: לא חוזר, לא עומד, לא נטען מחדש); דיבור ושיחה מנמיכים; כיבוי; בלי אוזניות — R לא עושה כלום ובחירת תחנה מדליקה.
// places: בתוך הקניון (חנות) וברכבל; הדגם על הראש (בלי קריאת ציור ובלי שיידר נוספים); שמירה וטעינה, ושמירה ישנה — כבוי.
// pod:    "קול טורבו" (פודקאסט מוקלט, ‎&kt‎): ממשיך מאותה נקודה ברכב↔רגל, לפי המיקום בפודקאסט.
// fish:   דגים במזח עם רדיו דולק: האוזניות על הראש, הרדיו ממשיך בכל שלבי הדיג, ושורת סיפור (נחום) ושיחת טלפון מנמיכות אותו.
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';

const ME = fileURLToPath(import.meta.url), ROOT = path.resolve(path.dirname(ME), '..', '..');
const argv = process.argv.slice(2), DIST = path.resolve(process.env.TC3D_DIST || path.join(ROOT, 'dist'));
const PART = argv.includes('--part') ? argv[argv.indexOf('--part') + 1] : null;
if (!PART) {
  if (!argv.includes('--no-build')) {
    const b = spawnSync('npx', ['vite', 'build', '--logLevel', 'warn', '--outDir', DIST, '--emptyOutDir'], { cwd: ROOT, stdio: 'inherit' });
    if (b.status) { console.error('הבנייה נכשלה'); process.exit(1); }
  }
  const run = (p) => new Promise((r) => {
    let out = ''; const k = spawn(process.execPath, [ME, '--part', p], { env: { ...process.env, TC3D_DIST: DIST } });
    k.stdout.on('data', (d) => { out += d; }); k.stderr.on('data', (d) => { out += d; });
    k.on('close', (c) => { console.log(`--- ${p}\n${out.trimEnd()}`); r(c); });
  });
  const line = async (ps) => { const c = []; for (const p of ps) c.push(await run(p)); return c; };
  const codes = (await Promise.all([line(['live', 'pod']), line(['talk', 'places', 'fish'])])).flat();
  process.exit(codes.some(Boolean) ? 1 : 0);
}

let bad = 0; const T0 = Date.now();
const ok = (n, c, i = '') => { console.log(`${c ? '✓' : '✗'} ${n}${i !== '' ? ' — ' + (typeof i === 'string' ? i : JSON.stringify(i)) : ''} [${Math.round((Date.now() - T0) / 1000)}s]`); if (!c) bad++; };
const server = await serve(DIST, 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const page = await browser.newPage({ viewport: { width: 640, height: 360 } }), errs = [];
page.on('pageerror', (e) => errs.push(e.message)); page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
const ev = (f, a) => page.evaluate(f, a), wait = (ms) => page.waitForTimeout(ms);
const until = async (f, a, ms = 15000) => { try { await page.waitForFunction(f, a, { timeout: ms, polling: 60 }); return true; } catch (e) { return false; } };
const open = async (q) => {
  await page.goto(server.url + q);
  await page.waitForFunction(() => document.body.dataset.state === 'ready', null, { timeout: 180000 });
};
const key = async (code, ms = 260) => { await page.keyboard.down(code); await wait(ms); await page.keyboard.up(code); await wait(160); };
const info = () => ev(() => { const T = window.__TC3D, A = T.api('audio'), r = document.querySelector('.tcui .radio'); return { mode: T.api('player').mode(), by: A.listening(), head: A.headphones(), st: A.station(), plate: !r.classList.contains('off'), badge: r.classList.contains('head') }; });
const peak = async (k, ms) => { let m = -200; for (const t = Date.now(); Date.now() - t < ms;) { m = Math.max(m, await ev((k) => window.__TC3D.state().audio.level[k], k)); await wait(70); } return m; };
/* הטלפון, בחיצים בלבד, עד הכפתור id: כל שורה — עד הקצה לשני הצדדים, ואז שורה למטה */
const focus = () => ev(() => { const f = document.querySelector('.tcui .phone-wrap .pbody .focus'); return f ? f.dataset.id || f.textContent : null; });
const goTo = async (id) => {
  let f = await focus();
  for (let row = 0; row < 12; row++) {
    for (const c of ['ArrowLeft', 'ArrowRight']) for (let i = 0; i < 5; i++) { if (f === id) return true; await key(c, 40); const g = await focus(); if (g === f) break; f = g; }
    if (f === id) return true;
    await key('ArrowDown', 40); f = await focus();
  }
  return false;
};
const radioApp = async () => {
  await key('KeyP'); await until(() => window.__TC3D.state().ui.open === 'phone');
  // הסמל של הרדיו בלוח הבית — שורה שנייה: למטה, ואז שמאלה
  await key('ArrowDown', 60);
  for (let i = 0; i < 4; i++) { if (await ev(() => /רדיו/.test((document.querySelector('.tcui .phone-wrap .pbody .focus') || {}).textContent || ''))) break; await key('ArrowLeft', 60); }
  await key('Enter', 80); return until(() => window.__TC3D.state().ui.phoneApp === 'radio', null, 5000);
};
/* שעון הנגן, כל 40 מ"ש — והבדיקה: רציף (לא חוזר ולא עומד), באותו קצב כמו השעון האמיתי, ובאותה טעינה */
const rec = (kind) => ev((kind) => {
  const T = window.__TC3D, sys = () => T.state().audio; window.__rec = [];
  const read = { stream: () => { const s = sys().stream; return [s.time, s.plays, s.audible && !s.paused]; }, yt: () => { const c = sys().choir || {}; return [c.time || 0, c.id + '/' + c.played, !!c.playing && c.driving]; },
    pod: () => { const k = sys().kt, p = k.pos || {}; return [(+p.i || 0) * 1000 + (+p.t || 0), k.cur ? k.cur.id : null, k.phase !== 'idle']; } }[kind];
  clearInterval(window.__recT); window.__recT = setInterval(() => { const r = read(); window.__rec.push([performance.now() / 1000, ...r]); }, 40);
}, kind);
const got = async (kind) => {
  const a = await ev(() => { clearInterval(window.__recT); return window.__rec; });
  let back = 0, still = 0, hush = 0, t0 = a[0]; const ids = new Set(a.map((x) => x[2]));
  for (let i = 1; i < a.length; i++) {
    if (a[i][1] < a[i - 1][1] - 0.01) back++;
    if (a[i][1] > t0[1]) t0 = a[i]; still = Math.max(still, a[i][0] - t0[0]);
    if (!a[i][3]) hush++;
  }
  const wall = a[a.length - 1][0] - a[0][0], ran = a[a.length - 1][1] - a[0][1];
  return { good: a.length > 5 && ids.size === 1 && !back && !hush && still < 0.6 && Math.abs(ran - wall) < 0.6, ids: [...ids], back, hush, still: +still.toFixed(2), wall: +wall.toFixed(1), ran: +ran.toFixed(1), n: a.length };
};
/* E אמיתי: החוצה ופנימה */
const exitCar = async () => { await key('KeyE'); return until(() => window.__TC3D.state().player.state !== 'exit' && window.__TC3D.api('player').mode() === 'foot', null, 25000); };
const enterCar = async () => { await key('KeyE'); return until(() => window.__TC3D.state().player.state === 'drive', null, 25000); };

/* דיבור: הרדיו יורד, ואחריו חוזר */
const dk = async (o) => { await ev((o) => { const T = window.__TC3D; T.api('audio').setStation('kol_turbo'); window.__v = T.api('audio').say({ char: 'mordechai', text: 'בדיקה של שיחה ארוכה מספיק כדי לשמוע שהרדיו יורד מתחתיה', ...o }); }, o);
  const lo = await until(() => window.__TC3D.state().audio.duck < 0.4, null, 9000); await ev(() => window.__TC3D.api('audio').stopVoice(window.__v)); const hi = await until(() => window.__TC3D.state().audio.duck > 0.9, null, 12000); return { lo, hi }; };

try {
  if (PART === 'live' || PART === 'talk') {
   const talk = PART === 'talk';
    await open('?test&run&keys&nosave&nomenu&rq=low&seed=3&stream=fail&tod=11');
    await page.mouse.click(320, 60);
    await until(() => window.__TC3D.state().audio.ctx === 'running');
    await ev(() => window.__TC3D.api('audio').setStation('kol_turbo')); await wait(2500);
   if (!talk) {
    const car = await peak('radio', 2500);
    ok('ברכב: הרדיו נשמע, הלוחית בלי סימן אוזניות', car > -50 && (await info()).plate && !(await info()).badge, `${car} dB`);
    await exitCar(); await wait(1600);
    const f0 = await info(), l0 = await peak('radio', 900);
    ok('יוצאים בלי אוזניות: שקט, והלוחית נעלמת (כמו היום)', f0.mode === 'foot' && f0.by === null && l0 < -60 && !f0.plate, `${l0} dB`);
    await key('KeyR'); ok('R ברגל בלי אוזניות — לא מחליף תחנה', (await info()).st === 'kol_turbo');
    const app = await radioApp(), at = await goTo('head');
    const txt = await ev(() => (document.querySelector('.tcui .rd-head b') || {}).textContent);
    await key('Enter', 80); await wait(1800);
    const f1 = await info(), l1 = await peak('radio', 2500), txt1 = await ev(() => (document.querySelector('.tcui .rd-head b') || {}).textContent);
    ok('P → רדיו → "שמע באוזניות" במקשים: נדלק, והכפתור מתחלף', app && at && txt === 'שמע באוזניות' && f1.by === 'headphones' && txt1 === 'הורד אוזניות', { app, at, txt, txt1 });
    ok('נשמע ברגל — באותה עוצמה כמו ברכב; הלוחית עם סימן אוזניות', l1 > -50 && Math.abs(l1 - car) < 14 && f1.plate && f1.badge, `${l1} dB`);
    await key('Escape'); await until(() => window.__TC3D.state().ui.open !== 'phone');
    const p0 = await ev(() => window.__TC3D.api('player').position()); await page.keyboard.down('KeyW'); await wait(2500); const lw = await peak('radio', 1200); await page.keyboard.up('KeyW');
    const p1 = await ev(() => window.__TC3D.api('player').position());
    ok('הולכים — ממשיך', lw > -50 && Math.hypot(p1.x - p0.x, p1.z - p0.z) > 1, `${lw} dB, ${Math.hypot(p1.x - p0.x, p1.z - p0.z).toFixed(1)} מ'`);
    await key('KeyR'); const r1 = await info(); ok('R ברגל באוזניות — מחליף תחנה', r1.st !== 'kol_turbo' && r1.by === 'headphones', r1.st);
   } else {
    await exitCar(); await ev(() => window.__TC3D.api('audio').headphones(true)); await wait(1800); const l1 = await peak('radio', 2000);
    // דיבור ושיחה מנמיכים
    const d1 = await dk({}), d2 = await dk({ kind: 'call' });
    ok('דיבור של דמות, ושיחת טלפון — מנמיכים את הרדיו באוזניות, והוא חוזר', d1.lo && d1.hi && d2.lo && d2.hi, { d1, d2 });
    await ev(() => window.__TC3D.api('core').pause()); await wait(1500); const pz = await ev(() => window.__TC3D.api('audio').headphones()); const lp = await peak('radio', 900); await ev(() => window.__TC3D.api('core').resume()); await wait(900); const lr = await peak('radio', 900); ok('חוזרים מההפסקה — הרדיו חוזר', lr > -50, `${lr} dB`);
    ok('הפסקה עוצרת, והאוזניות נשארות דלוקות', pz && lp < -60, `${lp} dB`);
    await radioApp(); await goTo('head'); await key('Enter', 80); await wait(1600);
    const f2 = await info(), l2 = await peak('radio', 900);
    ok('"הורד אוזניות" — שקט, והלוחית נעלמת', f2.by === null && !f2.head && l2 < -60 && !f2.plate, `${l2} dB`);
    await goTo('s_kol_turbo'); await key('Enter', 80); const f3 = await info();
    ok('בחירת תחנה בטלפון ברגל — מדליקה את האוזניות לבד', f3.head && f3.by === 'headphones' && f3.st === 'kol_turbo');
    await key('ArrowUp', 40); await key('ArrowUp', 40); await goTo('s_off'); await key('Enter', 80); const f4 = await info();
    ok('"כבוי" בטלפון ברגל — מוריד אותן', !f4.head && f4.st === 'off' && !f4.plate);
   }
  }
  if (PART === 'fish') {
    await open('?test&run&keys&nosave&nomenu&rq=low&seed=3&stream=fail&tod=11'); await page.mouse.click(320, 60);
    await until(() => window.__TC3D.state().audio.ctx === 'running');
    await exitCar(); await ev(async () => { const T = window.__TC3D; T.api('audio').pick('kol_turbo'); T.api('player').teleport(854.1, 1094, -Math.PI / 2); await T.api('fishing').load(); }); await wait(1500);
    let aim = false; for (let i = 0; i < 3 && !aim; i++) { await key('KeyF'); aim = await until(() => window.__TC3D.api('fishing').state().phase === 'aim', null, 5000); }
    await wait(700); if (await ev(() => window.__TC3D.api('fishing').state().menu)) await key('KeyF'); // מסך הבחירה
    const st = () => ev(() => { const T = window.__TC3D; return { phase: T.api('fishing').state().phase, on: T.state().player.phones, by: T.api('audio').listening() }; });
    const s1 = await st(), l1 = await peak('radio', 1500);
    ok('עומדים לדוג במזח: האוזניות על הראש והרדיו נשמע', aim && s1.on && s1.by === 'headphones' && l1 > -50, { ...s1, dB: l1 });
    await key('KeyF', 700); const w = await until(() => ['wait', 'bite'].includes(window.__TC3D.api('fishing').state().phase), null, 12000), s2 = await st(), l2 = await peak('radio', 1500);
    ok('השלכנו ומחכים לדג: הרדיו ממשיך', w && s2.on && l2 > -50, { ...s2, dB: l2 });
    const d1 = await dk({ char: 'nachum', lineId: 'm12.09' }), d2 = await dk({ kind: 'call', char: 'rivi' }), s3 = await st();
    ok('תוך כדי דיג: שורת סיפור של נחום ושיחת טלפון מנמיכות את הרדיו, והוא חוזר', d1.lo && d1.hi && d2.lo && d2.hi && s3.phase !== 'idle', { d1, d2, phase: s3.phase });
  }
  if (PART === 'places' || PART === 'pod') {
    const pod = PART === 'pod';
    await open('?test&run&keys&nomenu&persist&rq=low&seed=3&tod=11' + (pod ? '&kt' : ''));
    await page.mouse.click(320, 60); await until(() => window.__TC3D.state().audio.ctx === 'running');
    // רכב ↔ רגל, לפי שעון הנגן
    for (const [kind, st, name] of pod ? [['pod', 'kol_turbo', 'פודקאסט']] : [['stream', 'english', 'שידור חי'], ['yt', 'calm', 'יוטיוב']]) {
      await ev((st) => { const A = window.__TC3D.api('audio'); A.setStation(st); A.headphones(true); }, st);
      const up = await until((k) => { const a = window.__TC3D.state().audio; return k === 'stream' ? a.stream.ok : k === 'yt' ? a.choir && a.choir.playing : a.kt && a.kt.phase === 'item' && a.kt.pos && a.kt.pos.t > 0.5; }, kind, 60000);
      if (!up) { ok(name + ': התחנה עלתה', false, await ev(() => JSON.stringify(window.__TC3D.state().audio.kt || window.__TC3D.state().audio.choir).slice(0, 400))); continue; }
      await rec(kind); await wait(400);
      const a = await exitCar(); await wait(900); const i1 = await info(); const b = await enterCar(); await wait(900); const i2 = await info();
      const g = await got(kind);
      ok(`${name}: יציאה מהרכב וכניסה (E) — בלי קטיעה, בלי טעינה מחדש`, a && b && i1.by === 'headphones' && i2.by === 'car' && g.good, { by: [i1.by, i2.by], ...g });
      if (kind === 'yt') { await exitCar(); await wait(500); const c = await ev(() => { const c = window.__TC3D.state().audio.choir; const e = document.querySelector('.tc-yt'); return { vis: c.visible, dom: !!e && !e.classList.contains('hidden') }; }); ok('נגן היוטיוב גלוי גם ברגל', c.vis && c.dom, c); await enterCar(); }
    }
    if (!pod) {
      // הדגם: על הראש רק מחוץ לרכב, בלי קריאת ציור ובלי שיידר נוספים
      await exitCar(); await until(() => window.__TC3D.state().player.phones); const on = await ev(() => window.__TC3D.state().player.phones);
      const draw = await ev(() => { let m = null; window.__TC3D.api('render').scene().traverse((o) => { if (o.name === 'yosef') m = o; }); return { tris: (m.geometry.index.count - m.geometry.userData.bare) / 3, groups: m.geometry.groups.length, mats: [].concat(m.material).length, full: m.geometry.drawRange.count === Infinity }; });
      const pr = () => ev(() => window.__TC3D.api('render').renderer().info.programs.length);
      const p0 = await pr(); await ev(() => window.__TC3D.api('audio').headphones(false)); await until(() => !window.__TC3D.state().player.phones); await ev(() => window.__TC3D.api('audio').headphones(true)); await until(() => window.__TC3D.state().player.phones); const p1 = await pr();
      ok('הדגם על הראש ברגל: באותה רשת ובאותו חומר, עד 400 משולשים, אפס שיידרים חדשים', on && draw.groups === 0 && draw.mats === 1 && draw.full && draw.tris > 0 && draw.tris <= 400 && p1 === p0, { ...draw, programs: [p0, p1] });
      const wear = await ev(() => { const P = window.__TC3D.api('player'); return P.outfits().every((o) => P.setOutfit(o.id) && window.__TC3D.state().player.phones); }); ok('בכל הבגדים שבמלתחה', wear);
      const live = () => ev(() => { const a = window.__TC3D.state().audio; return a.listening === 'headphones' && !!a.choir && a.choir.driving && a.choir.playing; });
      // חנויות: הקניון; ורכבל
      const mall = await ev(async () => { const m = window.__TC3D.api('city').mall(); await m.enter(); return m.inside(); }); await wait(1500); const inM = await live(), pm = await ev(() => window.__TC3D.state().player.phones);
      await ev(() => window.__TC3D.api('city').mall().exit()); await wait(600);
      ok('בתוך הקניון — מתנגן, והאוזניות על הראש', mall && inM && pm);
      const home = await ev(async () => { const H = window.__TC3D.api('home'); await H.enter(); return true; }); const hin = await until(() => window.__TC3D.api('home').inside(), null, 15000); await wait(700); const inH = await live(), ph = await ev(() => window.__TC3D.state().player.phones);
      await ev(() => { try { window.__TC3D.api('home').exit(); } catch (e) { /* */ } }); await wait(600);
      ok('בתוך הבית — מתנגן, והאוזניות על הראש', home && hin && inH && ph, { hin, inH, ph });
      const cab = await ev(() => { const T = window.__TC3D, P = T.api('player'), C = T.api('city').cablecar(), s = C.platform('bottom', 12, 6.3); P.teleport(s.x, s.z, 0); for (let i = 0; i < 400; i++) { if (C.board('bottom')) return true; C.advance(0.5); } return false; });
      const rd = await until(() => window.__TC3D.api('city').cablecar().state().mode === 'riding', null, 20000), inC = await live(); await ev(() => window.__TC3D.api('city').cablecar().abort());
      ok('ברכבל — מתנגן', cab && rd && inC, { cab, rd, inC });
      // שמירה וטעינה
      const sv = await ev(() => { const T = window.__TC3D, A = T.api('audio'); A.headphones(true); T.save('hp1'); A.headphones(false); T.load('hp1'); const on = A.headphones();
        const k = Object.keys(localStorage).find((x) => x.endsWith('save.hp1')); const d = JSON.parse(localStorage.getItem(k)); const was = d.systems.audio.head; delete d.systems.audio.head; localStorage.setItem(k, JSON.stringify(d)); A.headphones(true); const loaded = T.load('hp1'); return { on, was, loaded, old: A.headphones(), st: A.station() }; });
      ok('נשמר ונטען; שמירה ישנה (בלי השדה) — כבוי', sv.on === true && sv.was === true && sv.loaded && sv.old === false, sv);
    }
  }
  ok('אין שגיאות', !errs.length, errs.slice(0, 3).join(' | '));
} catch (e) { ok('הבדיקה רצה עד הסוף', false, String(e && e.stack || e).slice(0, 600)); }
await browser.close(); await server.close();
process.exit(bad ? 1 : 0);
