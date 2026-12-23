#!/usr/bin/env node
// מצלמת הנהיגה (סבב 4, משוב הבעלים: "המצלמה נמוכה מדי. אני לא רואה אם יש בכלל רכב לפניי"):
// הרכב של השחקן על כביש ישר, ורכב נוסף 25 מ' לפניו — כששניהם עומדים, וכששניהם נוסעים ב-50 קמ"ש.
// במצבי chase ו-far: מטילים את התיבות של שני הרכבים דרך המצלמה האמיתית (render.camera()) ובודקים:
//   · כמה מהרכב שלפנינו נראה (על המסך ולא מוסתר מאחורי הרכב שלנו — הערכה לפי מלבני ההטלה) — יעד ≥ 85%
//   · הרכב שלנו בחצי התחתון של המסך, והרכב שלפנינו מעליו
//   · גובה המצלמה מעל הקרקע (ברכב רגיל: chase ≈ 3 מ')
// צילומים — מחוץ למאגר (TC3D_SHOTS, או ‎<tmp>/tc3d_shots/chasecam). שימוש: node tests/player/chasecam.mjs [--no-build]
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const SHOTS = path.resolve(process.env.TC3D_SHOTS || path.join(os.tmpdir(), 'tc3d_shots', 'chasecam'));
if (SHOTS === ROOT || SHOTS.startsWith(ROOT + path.sep)) { console.error('תיקיית הצילומים חייבת להיות מחוץ למאגר'); process.exit(1); }
fs.mkdirSync(SHOTS, { recursive: true });
const argv = process.argv.slice(2);
if (!argv.includes('--no-build')) {
  const b = spawnSync('npx', ['vite', 'build', '--logLevel', 'warn'], { cwd: ROOT, stdio: 'inherit' });
  if (b.status !== 0) { console.error('הבנייה נכשלה'); process.exit(1); }
}
const results = [];
const ok = (name, cond, info = '') => { results.push({ name, pass: !!cond, info }); console.log(`${cond ? '✓' : '✗'} ${name}${info ? ' — ' + info : ''}`); };

const server = await serve(path.resolve(ROOT, process.env.TC3D_DIST || 'dist'), 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
let code = 1;
try {
  const page = await browser.newPage({ viewport: { width: 480, height: 270 }, deviceScaleFactor: 1 });
  const errors = [];
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  await page.goto(`${server.url}?test&nosave&nomenu&seed=5&tod=12`);
  await page.waitForFunction(() => document.body.dataset.state === 'ready' || document.body.dataset.state === 'error', null, { timeout: 120000 });

  const setup = await page.evaluate(() => {
    const T = window.__TC3D, A = (id) => T.api(id), V = A('vehicles'), P = A('player'), C = A('city'), W = A('world'), R = A('render');
    // כביש ישר, שטוח וארוך
    const len = (p) => { let L = 0; for (let i = 1; i < p.length; i++) L += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); return L; };
    let road = null, bl = 0;
    for (const e of C.roadGraph().edges) {
      if (e.bridge) continue;
      const p = e.pts, L = len(p); if (L < 300) continue;
      const a = p[0], b = p[p.length - 1];
      if (Math.hypot(b[0] - a[0], b[1] - a[1]) / L > 0.995 && Math.abs(W.heightAt(b[0], b[1]) - W.heightAt(a[0], a[1])) / L < 0.01 && L > bl) { bl = L; road = e; }
    }
    const [a, b] = [road.pts[0], road.pts[road.pts.length - 1]];
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L;
    const heading = Math.atan2(ux, -uz);
    const rx = -uz, rz = ux; // ימינה
    const lane = 1.8; // נתיב ימני
    const H = (window.__CC = { ux, uz, rx, rz, heading, a, lane });
    H.pose = (s) => ({ x: a[0] + ux * s + rx * lane, z: a[1] + uz * s + rz * lane, heading });
    H.place = (s0, gap) => {
      if (H.me) { if (P.mode() === 'drive') P.exit(true); T.step(5); V.despawn(H.me); }
      if (H.other) V.despawn(H.other);
      const p0 = H.pose(s0), p1 = H.pose(s0 + gap);
      P.teleport(p0.x + rx * 3, p0.z + rz * 3, heading); T.step(3);
      H.me = V.spawn('sedan', p0, { driver: 'none' });
      H.other = V.spawn('sedan', p1, { driver: 'ai' });
      V.physicsMode(H.other, 'full');
      T.step(3); P.enter(H.me);
      // עד שהמצלמה של הנהיגה פעילה (באנימציית הכניסה cameraMode מחזיר 'foot', ו-C לא מחליף מצב)
      for (let i = 0; i < 90 && (P.mode() !== 'drive' || P.cameraMode() === 'foot'); i++) T.step(10);
      return P.cameraMode();
    };
    // כמה מהרכב שלפנינו נראה: מלבני ההטלה של שני הרכבים (תיבה לפי המידות) על המסך
    H.measure = () => {
      const cam = R.camera();
      cam.updateMatrixWorld();
      const rect = (vid) => {
        const g = V.get(vid), sp = V.spec(g.type);
        const fx = Math.sin(g.heading), fz = -Math.cos(g.heading), qx = Math.cos(g.heading), qz = Math.sin(g.heading);
        let x0 = 9, x1 = -9, y0 = 9, y1 = -9, behind = false;
        const v = cam.position.clone();
        for (const l of [-0.5, 0.5]) for (const w of [-0.5, 0.5]) for (const hh of [0, 1]) {
          v.set(g.x + fx * l * sp.len + qx * w * sp.w, g.y + hh * sp.h, g.z + fz * l * sp.len + qz * w * sp.w).project(cam);
          if (v.z > 1) behind = true;
          x0 = Math.min(x0, v.x); x1 = Math.max(x1, v.x); y0 = Math.min(y0, v.y); y1 = Math.max(y1, v.y);
        }
        return { x0, x1, y0, y1, behind };
      };
      const me = rect(H.me), ot = rect(H.other);
      const cl = (r) => ({ x0: Math.max(-1, r.x0), x1: Math.min(1, r.x1), y0: Math.max(-1, r.y0), y1: Math.min(1, r.y1) });
      const area = (r) => Math.max(0, r.x1 - r.x0) * Math.max(0, r.y1 - r.y0);
      const inter = (p, q) => ({ x0: Math.max(p.x0, q.x0), x1: Math.min(p.x1, q.x1), y0: Math.max(p.y0, q.y0), y1: Math.min(p.y1, q.y1) });
      const full = area(ot), onScreen = cl(ot), meS = cl(me);
      const vis = full > 0 ? (area(onScreen) - area(inter(onScreen, meS))) / full : 0;
      const gy = W.heightAt(cam.position.x, cam.position.z);
      const mg = V.get(H.me);
      const dist = Math.hypot(cam.position.x - mg.x, cam.position.z - mg.z);
      return { vis: Math.round(vis * 100), camH: Math.round((cam.position.y - gy) * 100) / 100, dist: Math.round(dist * 10) / 10, meCy: Math.round(((me.y0 + me.y1) / 2) * 100) / 100, meTop: Math.round(me.y1 * 100) / 100, otBot: Math.round(ot.y0 * 100) / 100, mode: P.cameraMode(), behind: ot.behind };
    };
    H.setMode = (m) => { for (let i = 0; i < 8 && P.cameraMode() !== m; i++) { T.input.tap('camera'); T.step(2); } return P.cameraMode(); };
    return { road: road.id, L: Math.round(bl) };
  });
  console.log('כביש:', JSON.stringify(setup));

  const scenarios = [];
  for (const mode of ['chase', 'far']) {
    // 1) שניהם עומדים, 25 מ' ביניהם; ואז רכב קרוב — 12 מ'
    for (const gap of [25, 12]) {
      const st = await page.evaluate(({ mode, gap }) => {
        const T = window.__TC3D, H = window.__CC;
        // (המצלמה מתעדכנת בכל פריים, ו-step(n) מצייר פריים אחד — מתייצבים בצעדים קטנים)
        H.place(40, gap); const m = H.setMode(mode); T.input.clear(); for (let i = 0; i < 90; i++) T.step(2);
        return { m, gap, ...H.measure() };
      }, { mode, gap });
      await page.screenshot({ path: path.join(SHOTS, `${mode}_stopped_${gap}.png`), timeout: 240000 });
      scenarios.push([`${mode}, עומדים, ${gap} מ'`, st]);
    }
    // 2) שניהם נוסעים ב-50 קמ"ש, 25 מ' ביניהם
    const mv = await page.evaluate((mode) => {
      const T = window.__TC3D, H = window.__CC, V = T.api('vehicles'), P = T.api('player'), I = T.input;
      H.place(20, 25); const m = H.setMode(mode);
      for (let i = 0; i < 60 * 9; i += 2) {
        const me = V.get(H.me), ot = V.get(H.other);
        I.clear(); if (me.kmh < 50) I.hold('up');
        // שמירה על הנתיב
        const off = (me.x - H.a[0]) * H.rx + (me.z - H.a[1]) * H.rz - H.lane, dh = Math.atan2(Math.sin(me.heading - H.heading), Math.cos(me.heading - H.heading));
        const steer = -(off * 0.15 + dh * 1.5);
        if (steer > 0.04) I.hold('right'); else if (steer < -0.04) I.hold('left');
        const gap = (ot.x - me.x) * H.ux + (ot.z - me.z) * H.uz;
        const vT = Math.max(0, 50 - (gap - 25) * 3) / 3.6;
        V.setControls(H.other, ot.speed < vT ? { throttle: 0.6 } : { brake: 0.3 });
        T.step(2);
      }
      const r = H.measure(); I.clear();
      const me = V.get(H.me), ot = V.get(H.other);
      return { m, ...r, kmh: me.kmh, gap: Math.round(((ot.x - me.x) * H.ux + (ot.z - me.z) * H.uz) * 10) / 10 };
    }, mode);
    await page.screenshot({ path: path.join(SHOTS, `${mode}_moving.png`), timeout: 240000 });
    scenarios.push([`${mode}, 50 קמ"ש, 25 מ'`, mv]);
  }
  for (const [name, r] of scenarios) {
    console.log(`  ${name}: ${JSON.stringify(r)}`);
    ok(`${name}: מצב המצלמה`, r.m === name.split(',')[0] && r.mode === r.m, `${r.m}/${r.mode}`);
    ok(`${name}: הרכב שלפנינו נראה בבירור (≥ 85%)`, r.vis >= 85 && !r.behind, `נראה ${r.vis}%, מצלמה ${r.camH} מ' מעל הקרקע, ${r.dist} מ' מאחור`);
    // הרכב שלנו בשליש התחתון, והרכב שלפנינו מופרד בבירור מעל הגג שלנו (לא "יושב" על קו הגג). ב-12 מ' — רק "נראה":
    // התיבה של הרכב שלנו (לכל האורך, בגובה הגג) מחמירה — בצילום הרכב הקרוב נראה כולו מעל הגג
    if (r.gap === 12) continue;
    ok(`${name}: הרכב שלנו בשליש התחתון, והרכב שלפנינו בבירור מעל הגג`, r.meCy < -0.3 && r.otBot - r.meTop >= 0.06, `מרכז הרכב שלנו ${r.meCy}, ראש הרכב שלנו ${r.meTop}, תחתית הרכב שלפנינו ${r.otBot} (‎-1..1; פער ${(r.otBot - r.meTop).toFixed(2)})`);
  }
  const chase = scenarios[0][1];
  ok(`chase: המצלמה ≈ 4 מ' מעל הקרקע וכ-8–8.5 מ' מאחור (בעמידה; הוגבהה והורחקה לבקשת הבעלים, 23.12)`, chase.camH >= 3.5 && chase.camH <= 4.3 && chase.dist >= 7.6 && chase.dist <= 9, `${chase.camH} מ', ${chase.dist} מ'`);
  ok('אין שגיאות', errors.length === 0, errors.slice(0, 3).join(' | '));
  console.log('צילומים: ' + SHOTS);
  code = results.every((r) => r.pass) ? 0 : 1;
} catch (e) {
  console.error(e);
} finally {
  await browser.close();
  server.close();
}
console.log(`\nמצלמת הנהיגה: ${results.filter((r) => r.pass).length}/${results.length} עברו`);
process.exit(code);
