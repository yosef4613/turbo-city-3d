#!/usr/bin/env node
// החיים ברחוב (r8-life, src/systems/life): כל אירוע משוחק מההתחלה עד הסוף דרך ההנחיות האמיתיות (F), וגם נגמר לבד כשלא עוצרים.
// שימוש: TC3D_DIST=<בנייה> node tests/city/life.mjs --no-build [--only fall,push] [--shots <תיקייה>] [--skip-alone | --alone] [--q low|medium]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const DIST = path.resolve(process.env.TC3D_DIST || path.join(ROOT, 'dist')), SHOTS = arg('--shots', null), ONLY = (arg('--only', '') || '').split(',').filter(Boolean), Q = arg('--q', 'low');
if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
let bad = 0; const ok = (n, c, i = '') => { if (!c) bad++; console.log(`${c ? '✓' : '✗'} ${n}${i ? ' — ' + i : ''}`); return !!c; };
const server = await serve(DIST, 0);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const SMALL = { width: 480, height: 270 };
const page = await browser.newPage({ viewport: SMALL, deviceScaleFactor: 1 }); page.setDefaultTimeout(900000);
const errors = []; page.on('pageerror', (e) => errors.push('pageerror: ' + e.message.slice(0, 300))); page.on('console', (m) => { if (m.type() === 'error' || /אירוע ברחוב/.test(m.text())) errors.push(m.text().slice(0, 700)); });
await page.goto(`${server.url}?test&rq=${Q}&tod=11`);
await page.waitForFunction(() => document.body.dataset.state === 'ready' || document.body.dataset.state === 'error', null, { timeout: 600000 });
await page.evaluate(() => {
  const T = window.__TC3D, L = T.api('life'), P = T.api('player'), W = T.api('world');
  window.H = {
    ev: [], toasts: [],
    foot() { if (P.mode() !== 'foot') { P.exit(); T.stepOnly(120); } },
    /** שחקן ברגל ברחוב עם חניה; k — איזה רחוב */
    async go(k) { T.input.clear(); const s = T.api('city').parkedSlots().filter((o) => o.bay && ['downtown', 'marina', 'suburbs'].includes(W.district(o.x, o.z).id)); const q = s[(k * 397 + 31) % s.length]; const w = T.api('peds').sidewalk(q.x, q.z, 10) || q; this.foot(); P.teleport(w.x, w.z, 0); for (let i = 0; i < 6; i++) { T.stepOnly(12); T.step(1); await new Promise((r) => setTimeout(r, 4)); } },
    /** ליד נקודה: השחקן נעמד 1.2 מ' ממנה, על המדרכה */
    near(q, d = 1.3) { const w = T.api('peds').sidewalk(q.x, q.z, 9) || { x: q.x + 1, z: q.z }; const dx = w.x - q.x, dz = w.z - q.z, l = Math.hypot(dx, dz); const e = l > 0.4 ? Math.min(d, l) / l : 0; let x = q.x + dx * e, z = q.z + dz * e; if (l <= 0.4) { x = q.x + (w.tx || 1) * d; z = q.z + (w.tz || 0) * d; } P.teleport(x, z, Math.atan2(q.x - x, -(q.z - z))); },
    /** צופים בסצנה: מצלמה מהכביש אל נקודה */
    cam(q, d = 6.5, up = 2.1, side = 0.5) { const w = T.api('peds').sidewalk(q.x, q.z, 14); if (!w) return; const x = q.x - w.ox * d + w.tx * d * side, z = q.z - w.oz * d + w.tz * d * side, y = (W.heightAt(q.x, q.z) || 0) + 0.25; T.api('render').setCameraOverride({ x, y: y + up, z, lx: q.x, ly: y + 0.85, lz: q.z, fov: 52 }); T.api('peds').setCull(false); },
    uncam() { T.api('render').setCameraOverride(null); T.api('peds').setCull(true); },
  };
  for (const t of ['life:event', 'life:join']) { const o = T.api('core'); void o; }
});
const st = () => page.evaluate(() => ({ ...window.__TC3D.api('life').info(), stats: window.__TC3D.api('life').stats(), money: window.__TC3D.api('economy').money() }));
async function shot(name, q, d, up, side) {
  if (!SHOTS) return; await page.setViewportSize({ width: 1280, height: 720 });
  await page.evaluate(([q, d, up, side]) => { window.H.cam(q, d, up, side); window.__TC3D.step(1); window.__TC3D.step(1); }, [q, d, up, side]);
  await page.evaluate(() => { const e = document.querySelector('#app'); for (const c of e.children) if (c.id !== 'game' && !c.dataset.v) c.style.visibility = 'hidden'; });
  await page.screenshot({ path: path.join(SHOTS, name + '.jpg'), type: 'jpeg', quality: 84 });
  await page.evaluate(() => { for (const c of document.querySelector('#app').children) c.style.visibility = ''; window.H.uncam(); }); await page.setViewportSize(SMALL);
}
const roadClear = () => page.evaluate(() => { // רכב של אירוע (נעול, בלי נהג) עומד על נתיב נסיעה? ‏1.05 מ' מקו האמצע של מקום החניה
  const T = window.__TC3D, i = T.api('life').info(); if (!i.at) return []; const out = [];
  for (const v of T.api('vehicles').list()) { if (Math.hypot(v.x - i.at.x, v.z - i.at.z) > 30 || Math.abs(v.speed) > 0.15 || !T.api('vehicles').isLocked(v.id)) continue; const w = T.api('peds').sidewalk(v.x, v.z, 14); if (w) { const o = Math.abs((v.x - w.x) * w.ox + (v.z - w.z) * w.oz) - w.w / 2; if (o > 1.35) out.push([v.type, +o.toFixed(2)]); } } return out; });

let all = await page.evaluate(() => window.__TC3D.api('life').scenes().map((s) => s.id)); const list = all.filter((id) => !ONLY.length || ONLY.includes(id));
ok('המערכת עלתה', all.length >= 8, all.length + ' אירועים');
let k = 0; const blocked = [];
if (!process.argv.includes('--alone')) for (const id of list) {
  let started = false; for (let a = 0; a < 9 && !started; a++) { await page.evaluate((k) => window.H.go(k), k++); if (id === 'cables') await page.evaluate(() => { const T = window.__TC3D, P = T.api('player'), p = P.position(), s = T.api('city').nearestRoad(p.x, p.z, 60), v = T.api('vehicles').spawn('sedan', { x: s.x, z: s.z, heading: s.heading || 0 }, { driver: 'none' }); P.enter(v); T.stepOnly(200); P.exit(); T.stepOnly(200); }); started = await page.evaluate((id) => window.__TC3D.api('life').startEvent(id), id); }
  if (!ok(`${id}: נמצא מקום והתחיל`, started)) continue;
  const m0 = (await st()).money, h0 = (await st()).stats.helped, seen = new Set(); let i, lastPrompt = '', shots = 0, tries = 0;
  for (let n = 0; n < 420; n++) {
    i = await st(); if (!i.id) break;
    if (n % 5 === 0) blocked.push(...(await roadClear()));
    if (i.choice) { await page.evaluate(([id, right]) => { const T = window.__TC3D; T.emit('ui:choice', { id: id, choice: right }); T.stepOnly(10); }, [i.choice, id === 'wallet' ? 'no' : (i.stage || '').slice(4)]); continue; }
    if (i.stage === 'bring') { await page.evaluate(() => { const T = window.__TC3D, P = T.api('player'), V = T.api('vehicles'), m = T.api('ui').markers().find((x) => x.id === 'life:event'); if (!m) return; const s = T.api('city').parkedSlots().reduce((b, o) => (Math.hypot(o.x - m.x, o.z - m.z) < Math.hypot(b.x - m.x, b.z - m.z) ? o : b)); V.teleport(P.lastVehicle(), { x: s.x, z: s.z, heading: s.h }); window.H.near(m); T.step(60); }); }
    if (i.stage === 'walk' || (i.stage === 'search' && !i.prompt)) { // הולכים לעבר הסמן
      await page.evaluate(() => { const T = window.__TC3D, P = T.api('player'), m = T.api('ui').markers().find((x) => x.id === 'life:event'), p = P.position(); if (!m) { T.step(30); return; } const w = T.api('peds').sidewalk(m.x, m.z, 9) || m, dx = w.x - p.x, dz = w.z - p.z, d = Math.hypot(dx, dz), s = Math.min(d, 0.75); if (d > 0.5) P.teleport(p.x + (dx / d) * s, p.z + (dz / d) * s, Math.atan2(dx, -dz)); T.stepOnly(32); });
    }
    if (i.prompt) {
      const key = i.prompt.name + Math.round(i.prompt.x) + ':' + Math.round(i.prompt.z); if (key !== lastPrompt) { lastPrompt = key; tries = 0; }
      if (!seen.has(i.prompt.name)) { seen.add(i.prompt.name); await page.evaluate((q) => { window.H.near(q, 1.5); window.__TC3D.stepOnly(50); }, i.prompt); if (shots < 5) await shot(`${id}_${++shots}`, i.prompt); }
      const got = await page.evaluate((q) => { const T = window.__TC3D; window.H.near(q); T.stepOnly(14); const p = T.api('ui').placeNear(); T.input.tap('action'); T.stepOnly(4); return p ? (p.name || p) : null; }, i.prompt);
      if (++tries > 12) { ok(`${id}: ההנחיה "${i.prompt.name}" נענית`, false, 'רואים: ' + JSON.stringify(got)); break; }
      continue;
    }
    const pr = await page.evaluate(() => { const T = window.__TC3D; T.stepOnly(59); T.step(1); return T.api('life').info().stage; });
    if (pr && !seen.has('st:' + pr) && ['coming', 'medics', 'load', 'spray', 'pushing', 'down', 'leaves'].includes(pr)) { seen.add('st:' + pr); if (SHOTS) { await page.evaluate((n) => window.__TC3D.stepOnly(n), pr === 'load' ? 90 : pr === 'spray' ? 200 : pr === 'pushing' ? 100 : pr === 'medics' ? 260 : 40); const q = await page.evaluate((s) => { const T = window.__TC3D, i = T.api('life').info(); if (s === 'pushing') { const p = T.api('player').position(); return { x: p.x, z: p.z }; } return i.at; }, pr); if (q) await shot(`${id}_${pr}`, q, pr === 'load' || pr === 'medics' ? -5.5 : 9, 2.6); } }
  }
  i = await st(); const dm = i.money - m0;
  ok(`${id}: שוחק עד הסוף, ותודה`, !i.id && i.stats.helped === h0 + 1, `כסף ${dm >= 0 ? '+' : ''}${dm}, נקודות ${i.stats.points}, סוף: ${i.stats.last}${i.id ? ', תקוע ב-' + i.stage : ''}`);
  if (i.id) await page.evaluate(() => window.__TC3D.api('life').endEvent());
  const left = await page.evaluate(() => { const T = window.__TC3D; T.step(5); return { people: T.api('life').people(), ctl: T.api('player').controlEnabled(), act: T.api('player').action(), held: T.api('city').parkedSlots().filter((s) => s.held).length, scene: (() => { let n = 0; T.api('render').scene && T.api('render').scene().traverse((o) => { if (/^life-/.test(o.name)) n++; }); return n; })() }; });
  ok(`${id}: הכול נוקה`, !left.people && left.ctl && !left.act && !left.held && !left.scene, JSON.stringify(left));
}
if (!process.argv.includes('--skip-alone')) for (const id of list) { // בלי לעצור: האירוע נגמר לבד
  let started = false; for (let a = 0; a < 9 && !started; a++) { await page.evaluate((k) => window.H.go(k), k++); started = await page.evaluate((id) => window.__TC3D.api('life').startEvent(id), id); }
  if (!started) { ok(`${id} (לא עוצרים): התחיל`, false); continue; }
  const r = await page.evaluate(async () => { const T = window.__TC3D; let n = 0; while (T.api('life').info().id && n < 330) { T.stepOnly(60); n++; if (n % 20 === 0) await new Promise((q) => setTimeout(q, 0)); } return { sec: n, id: T.api('life').info().id, last: T.api('life').stats().last }; });
  ok(`${id} (לא עוצרים): נגמר לבד`, !r.id && r.last !== 'error', `אחרי ${r.sec} שנ', ${r.last}`); if (r.id) await page.evaluate(() => window.__TC3D.api('life').endEvent());
}
if (!process.argv.includes('--alone') && (!ONLY.length || ONLY.includes('push'))) { // רכב של השחקן עומד במקום חניה — האירוע לא נבנה עליו
  const r = await page.evaluate(async () => { const T = window.__TC3D, V = T.api('vehicles'), L = T.api('life'), out = { tried: 0, on: 0 }; for (let k = 0; k < 6 && out.tried < 3; k++) { await window.H.go(k * 3 + 1); if (!L.startEvent('push')) continue; const at = L.info().at; L.endEvent(); T.stepOnly(5); const S = T.api('city').parkedSlots().filter((s) => s.bay && Math.hypot(s.x - at.x, s.z - at.z) < 22), mine = S.map((s) => V.spawn('sedan', { x: s.x, z: s.z, heading: s.h }, { driver: 'none' })); T.stepOnly(20); const n0 = new Set(V.list().map((v) => v.id)); for (let i = 0; i < 3; i++) if (L.startEvent('push')) { out.tried++; for (const v of V.list()) if (!n0.has(v.id) && mine.some((m) => { const g = V.get(m); return g && Math.hypot(g.x - v.x, g.z - v.z) < 3.5; })) out.on++; L.endEvent(); } for (const m of mine) V.despawn(m); } return out; });
  ok('אירוע לא נבנה על רכב שחונה', r.tried > 0 && !r.on, JSON.stringify(r));
}
ok('רכב של אירוע לא עומד על נתיב', !blocked.length, JSON.stringify(blocked.slice(0, 4)));
if ((!ONLY.length && !process.argv.includes('--alone')) || process.argv.includes('--auto')) {
  const w = await page.evaluate(() => { const T = window.__TC3D, L = T.api('life'); T.setTime(11); window.H.go(5); L.setGap(3); let n = 0, why0 = ''; while (!L.info().id && n < 60) { T.stepOnly(60); n++; why0 = L.info().why || why0; } const id = L.info().id; L.endEvent(); const gap = L.info().gap; T.api('missions').start && T.api('missions').start('m01'); T.stepOnly(120); L.setGap(1); T.stepOnly(900); return { id, n, gap, why0, mission: !!T.api('missions').active(), during: L.info().id, why: L.info().why }; });
  ok('מתחיל לבד ברחוב, והבא רק אחרי כמה דקות', !!w.id && w.gap >= 180, JSON.stringify(w)); ok('לא מתחיל באמצע משימה', !w.mission || !w.during, w.why);
}
ok('בלי שגיאות', !errors.length, errors.slice(0, 5).join(' | '));
await browser.close(); await server.close(); console.log(bad ? `נכשלו ${bad}` : 'הכול עבר'); process.exit(bad ? 1 : 0);
