#!/usr/bin/env node
// מוזיקה של מקום (audio.placeMusic — מופע המזרקות של מגדל הרקיע): קטעים מוכנים מראש, לא סינתזה חיה. גם: חזרה לבד מהשהיה בדפדפן אמיתי.
// שימוש: [TC3D_DIST=<dir>] node tests/audio/place.mjs [--kt]
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const server = await serve(process.env.TC3D_DIST || path.join(ROOT, 'dist'), 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
let CH = 'music'; const KT = process.argv.includes('--kt');   // "קול טורבו" בפודקאסטים (כמו במשחק) — ערוץ הקולות
let bad = 0; const ok = (n, c, i = '') => { console.log(`${c ? '✓' : '✗'} ${n}${i !== '' ? ' — ' + i : ''}`); if (!c) bad++; };
try {
  const page = await browser.newPage({ viewport: { width: 480, height: 270 } }), errs = [];
  page.on('pageerror', (e) => errs.push(e.message)); page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
  await page.addInitScript(() => { const A = window.AudioContext; window.__n = 0; window.AudioContext = class extends A { constructor(o) { super(o); window.__ac = this; } createOscillator() { window.__n++; return super.createOscillator(); } }; });
  await page.goto(server.url + '?test&nosave&nomenu&rq=low&seed=3' + (KT ? '&kt' : ''));
  await page.waitForFunction(() => document.body.dataset.state === 'ready', null, { timeout: 120000 });
  await page.evaluate(() => { const T = window.__TC3D; T.api('audio').setStation('off'); T.api('audio').unlock(); });
  await page.waitForFunction(() => window.__TC3D.state().audio.ctx === 'running', null, { timeout: 10000 });
  const lv = () => page.evaluate((k) => window.__TC3D.state().audio.level[k], CH);
  const peak = async (ms) => { let m = -200; for (const t = Date.now(); Date.now() - t < ms;) { m = Math.max(m, await lv()); await page.waitForTimeout(100); } return m; };
  const before = await peak(800);
  const r = await page.evaluate(() => { const n = window.__n; const h = window.__TC3D.api('audio').placeMusic('t', { volume: 1, spec: { len: 14, cues: [{ t0: 0, t1: 13, bpm: 84, ch: 'D G A D:2', cb: 1, pad: 'str', bass: 'cello', pulse: 'pizz', v: 0.85 }] } }); return { h, n }; });
  await page.waitForTimeout(2500);
  const on = await peak(3000), osc = await page.evaluate(() => window.__n);
  ok('המוזיקה של המקום נשמעת', r.h === 't' && on > -50 && before < -60, `${before} → ${on} dB`);
  ok('בלי מתנדים חיים על תהליכון השמע', osc === r.n, osc - r.n);
  await page.evaluate(() => window.__TC3D.api('audio').musicVolume('t', 0.2)); await page.waitForTimeout(1200);
  const low = await peak(1200); ok('העוצמה לפי המרחק', low < on - 6, `${low} dB`);
  await page.evaluate(() => window.__TC3D.api('audio').stopMusic('t')); await page.waitForTimeout(2500);
  const off = await peak(800); ok('נעצרת', off < -60, `${off} dB`);
  await page.evaluate(() => window.__ac.suspend()); await page.waitForTimeout(1500);
  ok('השמע נעצר מבחוץ — חוזר לבד', (await page.evaluate(() => window.__ac.state)) === 'running');
  const air = () => page.evaluate(() => { const T = window.__TC3D; T.step(20); return T.api('audio').onAir(); });
  const until = async (v) => { for (let i = 0; i < 60; i++) { if ((await air()) === v) return true; await page.waitForTimeout(150); } return false; };
  await page.evaluate(() => { const T = window.__TC3D; if (T.api('player').mode() === 'drive') T.api('player').exit(); T.step(240); T.api('audio').setStation('kol_turbo'); });
  if (KT) CH = 'voice';
  const mode = await page.evaluate(() => window.__TC3D.api('player').mode()), a0 = await air(); await page.waitForTimeout(700); const l0 = await peak(600);
  await page.evaluate(() => window.__TC3D.api('audio').roomRadio(true)); const a1 = await until(true); await page.waitForTimeout(600); const l1 = await peak(1500);
  await page.evaluate(() => window.__TC3D.api('audio').roomRadio(false)); await page.waitForTimeout(1200); const a2 = await air(), l2 = await peak(600);
  ok('רדיו בחדר: ברגל — שקט; roomRadio — נשמע והנורה דולקת; יציאה — שקט', mode === 'foot' && !a0 && l0 < -60 && a1 && l1 > -50 && !a2 && l2 < -60, `${mode} · ${l0} → ${l1} → ${l2} dB`);
  ok('אין שגיאות', !errs.length, errs.slice(0, 3).join(' | '));
} finally { await browser.close(); await server.close(); }
process.exit(bad ? 1 : 0);
