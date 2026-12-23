#!/usr/bin/env node
// צילומי "לפני/אחרי" של הדמויות: יוסף (ברגל / ברכב), יוני, שיחה עם זאב ורחוב עם הולכי רגל — מאותן מצלמות ומקומות קבועים.
// שימוש: node tests/player/people_shots.mjs --dist <תיקיית בנייה> --out <תיקייה> [--q low|high] [--tod 12|22] [--only name,...]
// בכל קבוצה (יוסף / נהיגה / יוני / שיחה / רחוב) דף חדש ורצף צעדים זהה, גם כש---only מדלג על צילומים — כך התוצאה לא תלויה בבחירה.
// לכל צילום מודפס render info (calls, triangles, programs — הפריים הכבד מבין שניים) ונשמר ל-info.json בתיקיית הפלט.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const DIST = path.resolve(arg('--dist', path.join(ROOT, 'dist')));
const OUT = path.resolve(arg('--out', '/tmp/people_shots'));
const Q = arg('--q', 'low');
const TOD = Number(arg('--tod', '12'));
const LIFT = Number(arg('--lift', '0.13'));   // הדמויות מצוירות על הריצוף של הרחבה, 13 ס"מ מעל הגובה הפיזי (לגרסאות ישנות: --lift 0)
const ONLY = (arg('--only', '') || '').split(',').filter(Boolean);
fs.mkdirSync(OUT, { recursive: true });

// ---------- מקומות קבועים (מטרים; heading: קדימה = (sin h, -cos h)) ----------
const SPOT = { x: 1980, z: 1728, h: Math.PI };            // כיכר העיר: פתוח, מחוץ למזרקה; h=π — פנים לדרום (+z), אל השמש של הצהריים
const CAR = { x: 1413.32, z: 2177.93, h: 1.4794 };        // הכביש ליד מוסך טורבו
// רחוב: מצלמה על המדרכה, מבט לאורכה; peds — מרחקים (מ') לאורך המבט שבהם מציבים הולכי רגל נוספים
const STREET = { x: 1961, z: 1755.5, lx: 1990, lz: 1754.6, up: 1.65, lookUp: 1.2, fov: 55, peds: [[3.4, 1.4], [5.4, 1.6], [8, 1.2], [10.5, 1.8], [13, 1.0], [16.5, 1.5], [20, 1.4], [23, 1.6]] };
const LINES_M = 'm01', LINES_S = 'm01.s2';

const mission = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/story/missions_ch1.json'), 'utf8')).missions.find((m) => m.id === LINES_M);
const LINES = mission.steps.find((s) => s.id === LINES_S).lines.slice(0, 4); // זאב, זאב, יוסף, זאב

const want = (n) => !ONLY.length || ONLY.includes(n);
const server = await serve(DIST, 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const report = [];
const SMALL = { width: 320, height: 180 }, BIG = { width: 1280, height: 720 };
let bad = 0;

async function open() {
  // הצעדים רצים בקנבס קטן (ציור בתוכנה איטי); לצילום עוברים ל-1280x720 וחוזרים
  const page = await browser.newPage({ viewport: SMALL, deviceScaleFactor: 1 });
  page.setDefaultTimeout(600000);
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 200)); });
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message.slice(0, 200)));
  await page.goto(`${server.url}?test&rq=${Q}&tod=${TOD}`);
  await page.waitForFunction(() => document.body.dataset.state === 'ready' || document.body.dataset.state === 'error', null, { timeout: 400000 });
  await page.addStyleTag({ content: '#app > *:not(#game) { visibility: hidden !important }' });
  await page.evaluate(() => {
    const T = window.__TC3D;
    // התייצבות: צעדים עד שאין עבודה דחויה ואין גאומטריה בתור (3 פעמים ברצף)
    window.__settle = async (min = 30) => {
      let quiet = 0;
      for (let i = 0; i < 100 && (i * 6 < min || quiet < 3); i++) {
        T.step(6);
        await new Promise((r) => setTimeout(r, 20));
        const g = T.api('vehicles').perf().geo;
        quiet = !T.loopStats().pending && (!g || !g.queue) ? quiet + 1 : 0;
      }
    };
    window.__foot = async () => { if (T.api('player').mode() === 'drive') { T.input.tap('use'); T.step(150); } };
    window.__ground = (x, z) => { const W = T.api('world'); const g = W.raycastGround(x, z); return Number.isFinite(g) ? g : W.heightAt(x, z); };
  });
  return { page, errors };
}

async function shoot(page, errors, name) {
  if (!want(name)) return;
  await page.setViewportSize(BIG);
  await page.waitForTimeout(500);
  const info = await page.evaluate(() => {
    const T = window.__TC3D, R = T.api('render');
    let calls = 0, triangles = 0;
    for (let i = 0; i < 2; i++) { T.render(); const s = R.stats(); if (s.calls > calls) { calls = s.calls; triangles = s.triangles; } }
    const p = T.api('player').position();
    return { calls, triangles, programs: R.renderer().info.programs.length, quality: R.quality(), tod: +T.state().tod.toFixed(2), player: [+p.x.toFixed(2), +p.z.toFixed(2)] };
  });
  await page.screenshot({ path: path.join(OUT, `${name}.jpg`), type: 'jpeg', quality: 88 });
  await page.setViewportSize(SMALL);
  await page.waitForTimeout(100);
  report.push({ name, ...info, errors: errors.length });
  console.log(`✓ ${name} — calls ${info.calls} · triangles ${info.triangles} · programs ${info.programs} · ${info.quality} · ${info.tod}:00 · שחקן ${info.player}`);
}

const groups = {
  // ---- יוסף ברגל ----
  async yosef(page, errors) {
    const stand = () => page.evaluate(async (S) => {
      const T = window.__TC3D;
      T.input.clear();
      await window.__foot();
      T.api('player').teleport(S.x, S.z, S.h);
      await window.__settle(120);
    }, SPOT);
    await stand();
    await shoot(page, errors, 'yosef_back');
    for (const [name, keys] of [['yosef_walk', ['up']], ['yosef_run', ['up', 'boost']]]) {
      await stand();
      await page.evaluate(([S, keys]) => {
        const T = window.__TC3D;
        T.api('player').teleport(S.x, S.z - 4, S.h);   // מתחילים 4 מ' אחורה — מסיימים ליד המקום הקבוע
        T.step(30);
        for (const k of keys) T.input.hold(k);
        for (let i = 0; i < 40; i++) T.step(2);
      }, [SPOT, keys]);
      await shoot(page, errors, name);
    }
    await stand();
    // מצלמות מלפנים: [שם, מרחק, גובה המצלמה, גובה המבט, fov]
    for (const [name, d, cy, ly, fov] of [['yosef_face', 0.7, 1.66, 1.63, 36], ['yosef_half', 1.8, 1.5, 1.32, 40], ['yosef_full', 4, 1.3, 0.93, 32]]) {
      await page.evaluate(async ([d, cy, ly, fov, LIFT]) => {
        const T = window.__TC3D, p = T.api('player').position(), h = p.heading;
        T.api('render').setCameraOverride({ x: p.x + Math.sin(h) * d, y: p.y + LIFT + cy, z: p.z - Math.cos(h) * d, lx: p.x, ly: p.y + LIFT + ly, lz: p.z, fov });
        T.step(2);
      }, [d, cy, ly, fov, LIFT]);
      await shoot(page, errors, name);
    }
  },

  // ---- יוסף ברכב ----
  async drive(page, errors) {
    for (const [type, tag] of [['jeepopen', 'open'], ['sedan', 'sedan']]) {
      await page.evaluate(async ([C, type]) => {
        const T = window.__TC3D, P = T.api('player');
        T.input.clear();
        T.api('render').setCameraOverride(null);
        await window.__foot();
        const V = T.api('vehicles');
        for (const o of V.list()) if (Math.hypot(o.x - C.x, o.z - C.z) < 12) V.despawn(o.id);   // בלי שני רכבים זה בתוך זה
        // רכב חדש במקום הקבוע, יוסף ליד דלת הנהג (שמאל) ונכנס
        P.teleport(C.x - 30, C.z, C.h);
        const id = V.spawn(type, { x: C.x, z: C.z, heading: C.h }, { driver: 'none' });
        T.step(30);
        const v = V.get(id);
        P.teleport(v.x - Math.cos(v.heading) * 2.2, v.z - Math.sin(v.heading) * 2.2, v.heading);
        T.step(5);
        P.enter(id);
        for (let i = 0; i < 300 && !(P.mode() === 'drive' && P.vehicle() === id && P.cameraMode() !== 'foot'); i++) T.step(2);
        T.step(150);
        if (P.vehicle() !== id) throw new Error('לא נכנס לרכב ' + type);
        V.teleport(id, { x: C.x, z: C.z, heading: C.h });
        await window.__settle(150);
      }, [CAR, type]);
      if (tag === 'open') await shoot(page, errors, 'yosef_drive');
      // מהצד של הנהג (שמאל): jeepopen פתוח, sedan — דרך החלון
      await page.evaluate(() => {
        const T = window.__TC3D, v = T.api('vehicles').get(T.api('player').vehicle()), h = v.heading;
        const fx = Math.sin(h), fz = -Math.cos(h), lx = -Math.cos(h), lz = -Math.sin(h);
        T.api('render').setCameraOverride({ x: v.x + lx * 2.6 + fx * 0.5, y: v.y + 1.6, z: v.z + lz * 2.6 + fz * 0.5, lx: v.x, ly: v.y + 1.1, lz: v.z, fov: 40 });
        T.step(2);
      });
      await shoot(page, errors, tag === 'open' ? 'yosef_drive_open_side' : 'yosef_drive_window');
    }
  },

  // ---- יוני ----
  async yoni(page, errors) {
    await page.evaluate(async (S) => {
      const T = window.__TC3D;
      await window.__foot();
      T.api('player').teleport(S.x, S.z + 8, 0);   // יוסף מאחורי המצלמה
      await window.__settle(90);
      T.api('npc').spawn('yoni', { x: S.x, z: S.z, heading: S.h });
      T.step(90);
    }, SPOT);
    for (const [name, d, cy, ly, fov] of [['yoni_face', 0.7, 1.6, 1.57, 36], ['yoni_half', 1.8, 1.45, 1.27, 40], ['yoni_full', 4, 1.3, 0.9, 32]]) {
      await page.evaluate(([d, cy, ly, fov, LIFT]) => {
        const T = window.__TC3D, g = T.api('npc').get('yoni'), h = g.heading;
        T.api('render').setCameraOverride({ x: g.x + Math.sin(h) * d, y: g.y + LIFT + cy, z: g.z - Math.cos(h) * d, lx: g.x, ly: g.y + LIFT + ly, lz: g.z, fov });
        T.step(2);
      }, [d, cy, ly, fov, LIFT]);
      await shoot(page, errors, name);
    }
  },

  // ---- שלושת השוטים של שיחה עם זאב ----
  async talk(page, errors) {
    await page.evaluate(async ([S, LINES]) => {
      const T = window.__TC3D, N = T.api('npc');
      await window.__foot();
      T.api('player').teleport(S.x, S.z + 1.45, 0);
      await window.__settle(90);
      N.spawn('zeev', { x: S.x, z: S.z, heading: S.h });
      T.step(60);
      N.converse('zeev', LINES);
    }, [SPOT, LINES]);
    for (const [name, shot] of [['talk_two', 'two'], ['talk_npc', 'npc'], ['talk_yosef', 'yosef']]) {
      const got = await page.evaluate((shot) => {
        const T = window.__TC3D;
        for (let i = 0; i < 1200; i++) {
          const c = T.state().npc.convo;
          if (!c) return false;
          if (c.shot === shot) { for (let k = 0; k < 30; k++) T.step(2); return true; }
          T.step(3);
        }
        return false;
      }, shot);
      if (!got) { bad++; console.log(`✗ ${name} — השוט '${shot}' לא הגיע`); continue; }
      await shoot(page, errors, name);
    }
  },

  // ---- רחוב עם הולכי רגל ----
  async street(page, errors) {
    const r = await page.evaluate(async (s) => {
      const T = window.__TC3D, P = T.api('peds');
      await window.__foot();
      const dl = Math.hypot(s.lx - s.x, s.lz - s.z), ux = (s.lx - s.x) / dl, uz = (s.lz - s.z) / dl;
      T.api('player').teleport(s.x - ux * 6, s.z - uz * 6, Math.atan2(ux, -uz));   // יוסף מאחורי המצלמה
      T.api('render').setCameraOverride({ x: s.x, y: window.__ground(s.x, s.z) + s.up, z: s.z, lx: s.lx, ly: window.__ground(s.lx, s.lz) + s.lookUp, lz: s.lz, fov: s.fov });
      if (P.setCull) P.setCull(false, { x: s.x, z: s.z });
      await window.__settle(600);
      if (P.place) for (const [d, side] of s.peds) P.place(s.x + ux * d - uz * side, s.z + uz * d + ux * side);
      T.step(20);
      const ds = P.near(s.x, s.z, 40).map((p) => Math.hypot(p.x - s.x, p.z - s.z)).sort((a, b) => a - b);
      return { within7: ds.filter((d) => d < 7).length, within25: ds.filter((d) => d < 25).length };
    }, STREET);
    console.log(`  רחוב: ${r.within7} הולכי רגל עד 7 מ' · ${r.within25} עד 25 מ'`);
    await shoot(page, errors, 'street');
  },
};
const NAMES = {
  yosef: ['yosef_back', 'yosef_walk', 'yosef_run', 'yosef_face', 'yosef_half', 'yosef_full'],
  drive: ['yosef_drive', 'yosef_drive_open_side', 'yosef_drive_window'],
  yoni: ['yoni_face', 'yoni_half', 'yoni_full'],
  talk: ['talk_two', 'talk_npc', 'talk_yosef'],
  street: ['street'],
};

for (const [g, run] of Object.entries(groups)) {
  if (!NAMES[g].some(want)) continue;
  const { page, errors } = await open();
  try { await run(page, errors); } catch (e) { bad++; console.log(`✗ קבוצה ${g} — ${e.message.slice(0, 400)}`); }
  if (errors.length) { bad++; console.log(`✗ שגיאות בקונסול (${g}): ${errors.slice(0, 3).join(' | ')}`); }
  await page.close();
}
fs.writeFileSync(path.join(OUT, 'info.json'), JSON.stringify(report, null, 1));
await browser.close();
await server.close();
process.exit(bad ? 1 : 0);
