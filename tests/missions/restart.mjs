#!/usr/bin/env node
// "G — להתחיל את השלב מחדש" (goals.js, engine.restartStep, guard.restart): אתחול אמיתי (exit ואז enter) בכל שלבי הסיפור.
// שימוש: node tests/missions/restart.mjs --dist=<תיקייה> [--ids=m01,m02] [--g] [--json=<קובץ>]
//  לכל שלב: start(from) → מצב רגיל → אתחול מאותו מקום → אתחול מתחילת השלב ×2. בודקים: אין שגיאה, השלב אותו שלב, יש מטרה או
//  הנחיה, השליטה והמסך משוחררים, השחקן לא זז, והאתחול השני לא מוסיף דמויות / רכבים / חפצים / קבוצות בסצנה.
//  --g: הזרימה לשחקן — 3.5 דק' בלי התקדמות, ההצעה ברמז, G, ואז שוב.
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';
import { ROOT, readJson } from './world_node.mjs';

const argv = process.argv.slice(2);
const opt = (k) => (argv.find((a) => a.startsWith(`--${k}=`)) || '').slice(k.length + 3);
const IDS = opt('ids').split(',').filter(Boolean);
const STEPS = {};
for (const c of readJson('data/story/chapters.json').chapters) for (const m of readJson(c.file).missions) STEPS[m.id] = m.steps.map((s) => ({ id: s.id, type: s.type }));
let bad = 0, n = 0;
const ok = (name, cond, info = '') => { n++; if (!cond) bad++; console.log(`${cond ? '✓' : '✗'} ${name}${info ? ' — ' + info : ''}`); };
const server = await serve(path.resolve(opt('dist') || process.env.TC3D_DIST || path.join(ROOT, 'dist')), 0);
const browser = await chromium.launch({ headless: true, args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const rows = [];
try {
  const page = await browser.newPage({ viewport: { width: 192, height: 108 }, deviceScaleFactor: 1 });
  page.setDefaultTimeout(0);
  const logs = [];
  page.on('console', (m) => { if (m.type() === 'error' || (m.type() === 'warning' && /נכבתה|נכשל|missions/.test(m.text()))) logs.push(m.text().slice(0, 300)); });
  page.on('pageerror', (e) => logs.push('pageerror: ' + e.message));
  await page.goto(server.url + (argv.includes('--g') ? '?test&flow' : '?test=missions'));
  await page.waitForFunction(() => document.body.dataset.state === 'ready' || document.body.dataset.state === 'error', null, { timeout: 180000 });
  await page.evaluate(() => {
    const T = window.__TC3D, M = T.api('missions'), P = T.api('player'), V = T.api('vehicles'), N = T.api('npc'), U = T.api('ui');
    // ספירה: דמויות, רכבים שאינם תנועה ליד השחקן, קבוצות בסצנה לפי שם, חפצים בפעולות
    const count = () => {
      const p = P.position(), groups = {};
      for (const c of T.api('render').scene().children) { const k = c.name || c.type; groups[k] = (groups[k] || 0) + 1; }
      return { npcs: N.list().length, cars: V.list().filter((v) => v.driver !== 'ai' && Math.hypot(v.x - p.x, v.z - p.z) < 250).length, list: V.list().filter((v) => v.driver !== 'ai' && Math.hypot(v.x - p.x, v.z - p.z) < 250).map((v) => `${v.type}/${v.driver}@${Math.round(v.x)},${Math.round(v.z)}`), props: (M.realState().props || []).length, groups };
    };
    const see = () => { const a = M.active(); const p = P.position(); return a && { id: a.stepId, phase: a.phase || null, target: !!a.target, obj: a.objective || '', need: a.need || null, scene: !!a.scene, locked: !!a.locked, ctl: P.controlEnabled(), faded: !!(U.faded && U.faded()), x: p.x, z: p.z, count: count() }; };
    // עד שאפשר לאתחל: הפתיח, סצנות ודיבור נגמרים
    const free = (idx) => { for (let k = 0; k < 160; k++) { const a = M.active(); if (!a || a.index !== idx) return a ? 'moved' : 'over'; if (!a.scene && !a.intro && k > 5) return 'free'; if (a.intro) M.trigger('skip'); else if (a.scene && M._scenes && M._scenes.active()) M._scenes.skipAll(); T.step(5); } return 'busy'; };
    const rest = () => new Promise((r) => setTimeout(r, 30)); // ניקויים שנדחים ב-setTimeout
    window.RS = async (id, i) => {
      const out = { errs: [] };
      if (M.active()) M.abort();
      T.input.clear(); P.setControlEnabled(true); T.step(5);
      const e0 = JSON.stringify(T.errors());
      if (!M.start(id, { force: true, from: i, cut: true })) return { why: 'start' };
      T.step(60);
      out.free = free(i);
      // כמו שחקן: ברכב / בסירה שהשלב דורש, או ברגל
      for (let k = 0; k < 4; k++) { const a = M.active(); if (!a || a.index !== i || !a.need) break; if (a.need === 'foot') { P.exit(); T.step(50); continue; } const v = a.needVid && V.get(a.needVid); if (!v) { T.step(30); continue; } if (P.vehicle()) { P.exit(); T.step(50); } P.teleport(v.x + 1.4, v.z, v.heading); T.step(2); P.enter(a.needVid); T.step(60); }
      if (out.free === 'free') out.free = free(i);
      out.a = see();
      if (!out.a || out.free === 'moved' || out.free === 'over') { out.skip = out.free; return out; }
      const once = async (how) => {
        let r = M.trigger('restart', how);
        for (let k = 0; !r && k < 90 && M.active() && M.active().index === i; k++) { if (M._scenes && M._scenes.active()) M._scenes.skipAll(); T.step(20); if (!M.active() || M.active().index !== i) break; r = M.trigger('restart', how); } // עוד מדברים
        const at = see();
        T.step(60); await rest(); T.step(1);
        const t0 = T.state().t, f = free(i), b = see(), ev = f === 'moved' || f === 'over' ? T.events(300).filter((e) => /^(mission:(failed|completed|repair|step)|vehicle:destroyed)$/.test(e.type)).slice(-5).map((e) => e.type + ' ' + (e.payload.code || e.payload.action || e.payload.stepId || e.payload.id || '')).concat(['לפני: ' + (out.last || {}).obj, 'אחרי האתחול: ' + (at || {}).obj, Math.round(T.state().t - t0) + ' שנ׳']) : null;
        return { r, f, ev, at, b, mv: at && out.last ? Math.hypot(at.x - out.last.x, at.z - out.last.z) : 0 };
      };
      out.last = out.a; out.cp = await once(); if (out.cp.b) out.last = out.cp.b;
      if (out.cp.b && out.cp.f !== 'moved') { out.s1 = await once('start'); if (out.s1.b) out.last = out.s1.b; }
      if (out.s1 && out.s1.b && out.s1.f !== 'moved') out.s2 = await once('start');
      const e1 = JSON.stringify(T.errors()); if (e1 !== e0) out.errs.push(e1.slice(0, 400));
      return out;
    };
  });
  if (argv.includes('--g')) {
    const r = await page.evaluate(() => {
      const T = window.__TC3D, M = T.api('missions'), P = T.api('player'), out = { hints: [] };
      const run = (sec) => { for (let k = 0; k < sec; k++) T.step(60); };
      const seq0 = T.events(1)[0].seq; let seq = seq0;
      const pull = () => { for (const e of T.events(300)) if (e.seq > seq) { seq = e.seq; if (e.type === 'mission:hint') out.hints.push(e.payload.text); if (e.type === 'mission:repair') (out.reps || (out.reps = [])).push(e.payload.stepId + ' ' + e.payload.kind + ':' + e.payload.action); } };
      M.start('m10', { force: true, from: 4, cut: true }); run(5); // m10.s5 — נסיעה
      T.input.tap('mission'); T.step(2); pull(); out.early = (out.reps || []).length; // G לפני הזמן — לא מאתחל
      for (let k = 0; k < 26; k++) { run(10); pull(); if (T.state().missions.goals.offer) break; }
      out.offer = T.state().missions.goals; out.sec = T.state().t;
      const p0 = P.position(); T.input.tap('mission'); T.step(3); pull();
      const p1 = P.position(); out.moved = Math.hypot(p1.x - p0.x, p1.z - p0.z); out.a = M.active(); out.car = !!P.vehicle();
      out.after = T.state().missions.goals;
      for (let k = 0; k < 26; k++) { run(10); pull(); if (T.state().missions.goals.offer) break; }
      T.input.tap('mission'); T.step(3); pull(); out.b = M.active();
      return out;
    });
    ok('G לפני הזמן לא מאתחל', r.early === 0);
    ok('ההצעה מופיעה ברמז השלישי, ורק בו', r.hints.length >= 3 && !/להתחיל את השלב/.test(r.hints[0] + r.hints[1]) && /G — להתחיל את השלב מחדש/.test(r.hints[2]), JSON.stringify(r.hints));
    ok('G מאתחל: אותו שלב, השחקן במקומו, נרשם', r.a && r.a.stepId === 'm10.s5' && r.moved < 3 && (r.reps || [])[0] && /player-restart/.test(r.reps[0]), JSON.stringify([r.a && r.a.stepId, r.moved, r.reps]));
    ok('בפעם השנייה — מתחילת השלב', (r.reps || []).length === 2 && /player-restart:start/.test(r.reps[1]) && r.b && r.b.stepId === 'm10.s5', JSON.stringify(r.reps));
  } else {
    for (const id of IDS.length ? IDS : Object.keys(STEPS)) for (let i = 0; i < STEPS[id].length; i++) {
      logs.length = 0;
      const s = STEPS[id][i];
      const r = await page.evaluate(async ([id, i]) => { try { return await window.RS(id, i); } catch (e) { return { why: 'חריגה: ' + e.message }; } }, [id, i]);
      const w = [], talked = [];
      if (r.why) w.push(r.why);
      if (r.skip) { rows.push({ id: s.id, type: s.type, skip: r.skip }); console.log(`· ${s.id} ${s.type}: נגמר לבד לפני האתחול (${r.skip})`); continue; }
      for (const k of ['cp', 's1', 's2']) {
        const q = r[k];
        if (!q) { if (!r.why && k === 'cp') w.push('לא הגיע לאתחול'); continue; }
        if (!q.r) { if (s.type !== 'race') talked.push(k); continue; } // סורב: מדברים (או מירוץ)
        if (q.f === 'moved' || q.f === 'over') { w.push(`${k}: השלב נגמר לבד אחרי האתחול ${JSON.stringify(q.ev)}`); continue; }
        if (!q.b || q.b.id !== s.id) { w.push(`${k}: שלב אחר ${q.b && q.b.id}`); continue; }
        if (!q.b.target && !/^[A-Z] — /.test(q.b.obj) && !q.b.need && (r.a.target || !q.b.obj)) w.push(`${k}: אין מטרה ("${q.b.obj}")`);
        if (q.b.faded) w.push(`${k}: מסך שחור`);
        if (!q.b.ctl && r.a.ctl && !q.b.locked) w.push(`${k}: שליטה נעולה`);
        if (q.mv > 5) w.push(`${k}: השחקן זז ${Math.round(q.mv)} מ'`);
      }
      if (r.s1 && r.s2 && r.s1.b && r.s2.b) {
        const a = r.s1.b.count, b = r.s2.b.count;
        for (const k of ['npcs', 'cars', 'props']) if (b[k] > a[k]) w.push(`כפילות ${k}: ${a[k]}→${b[k]}${k === 'cars' ? ' (' + a.list.join(' ') + ' → ' + b.list.join(' ') + ')' : ''}`);
        for (const [k, v] of Object.entries(b.groups)) if (v > (a.groups[k] || 0)) w.push(`קבוצה נוספת "${k}": ${a.groups[k] || 0}→${v}`);
      }
      for (const e of (r.errs || []).concat(logs)) w.push('שגיאה: ' + e.replace(/\s+/g, ' ').slice(0, 220));
      rows.push({ id: s.id, type: s.type, w });
      ok(`${s.id} ${s.type}`, !w.length, w.join(' | ') + (talked.length ? ` · כל השלב דיבור, אין אתחול (${talked.join(',')})` : ''));
    }
  }
} finally { await browser.close(); await server.close(); }
if (opt('json')) fs.writeFileSync(opt('json'), JSON.stringify(rows, null, 1));
console.log(`\n${n - bad}/${n} עברו`);
process.exit(bad ? 1 : 0);
