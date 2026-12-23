#!/usr/bin/env node
// הבית בסיפור (h1–h3): השחקן האנושי משחק כל משימה מהשלב שליד הבית עד הסוף, במקשים בלבד (?test&keys). ההעברה הארוכה ברכב נבדקת ב-tests/missions/human.
// בודק: כל השלבים עוברים · שמירה וטעינה בכל שלב חוזרת לאותו שלב · כל שורה נשמעת · הבית גדל (2, 4, 7) בלי תשלום, ומי שקנה לבד מקבל החזר ·
// "נסה שוב" אחרי כישלון בפנסים · הערפל, השעון והחלונות חוזרים לרגיל · יוני חוזר להיות החבר לדרך · placeMenashe · שורה לקניית רמה · אין שגיאות.
// שימוש: node tests/missions/home_missions.mjs [--dist=…] [--no-build] [--only=h2]
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { ROOT } from './world_node.mjs';
import { openGame } from './human/human.mjs';
const arg = (k) => (process.argv.find((a) => a.startsWith('--' + k + '=')) || '').slice(k.length + 3);
if (!process.argv.includes('--no-build') && !arg('dist')) { const b = spawnSync('npx', ['vite', 'build', '--logLevel', 'warn'], { cwd: ROOT, stdio: 'inherit' }); if (b.status) process.exit(1); }
const J = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/story/missions_home.json'), 'utf8'));
let bad = 0;
const ok = (n, c, i = '') => { if (!c) bad++; console.log(`${c ? '✓' : '✗'} ${n}${i ? ' — ' + i : ''}`); };
const t0 = Date.now(), only = arg('only');
const h = await openGame({ dist: arg('dist') || undefined, quiet: !process.argv.includes('--log'), shots: arg('shots') || null });
const T = (fn, a) => h.ev(fn, a);
const at = { h1: { from: 2, lv: 1, to: 2 }, h2: { from: 1, lv: 2, to: 4 }, h3: { from: 1, lv: 4, to: 7 } };
await T(() => { const Q = window.__TC3D; Q.api('traffic').setDensity(0); Q.api('police').setEnabled(false); const M = Q.api('missions'); M.start('m02', { force: true }); window.__H.step(5); M.complete(); window.__H.step(300); });
// דג אחד ביומן: ב-h2 הדג על השולחן, ונחום מזכיר אותו (h2.20, need: fish)
await T(() => { const F = window.__TC3D.api('fishing'); if (F && F.land) F.land(F.engine().catchFish({ rod: 'rod-l1', bait: 'bait-bread', water: 'shore', zone: 'pier', easy: true }, Math.random), { water: 'shore' }); });
// שורה בלי הקלטה מוצגת ככתובית בלבד (comms.js) — רושמים גם את הכתוביות
await T(() => { const U = window.__TC3D.api('ui'), f = U.subtitle; window.__subs = []; U.subtitle = (who, text, ...r) => { window.__subs.push(text); return f.call(U, who, text, ...r); }; });
for (const m of J.missions) {
  if (only && only !== m.id) continue;
  const c = at[m.id];
  await T(([id, c]) => { const Q = window.__TC3D, H = Q.api('home'), P = Q.api('player'); if (H.inside()) H.exit(); if (P.vehicle()) { P.exit(); window.__H.step(120); } H.setLevels(c.lv, c.lv); window.__H.step(5); const d = H.info().door; P.teleport(d.x + 1.5, d.z + 1.5, 0); window.__H.step(20); Q.api('missions').start(id, { force: true, from: c.from }); window.__H.step(5); }, [m.id, c]);
  const money0 = await T(() => window.__TC3D.api('economy').money()), n0 = h.timeline.length, u0 = await T(() => window.__subs.length), seen = new Set(), reloads = [];
  const r = await h.play(m.id, { force: true, maxFails: 3, onStep: async (h2, s) => {
    const id = s.a.stepId;
    if (seen.has(id)) return false;
    seen.add(id);
    // שמירה וטעינה בתחילת כל שלב: אותו שלב ממשיך (G)
    await h2.save(); await h2.load(); await h2.step(10);
    await T((mid) => { const M = window.__TC3D.api('missions'); if (!M.active()) M.start(mid, { force: true }); window.__H.step(5); }, m.id);
    const q = await h2.status(); reloads.push([id, q.a && q.a.stepId]);
    if (id === 'h3.s4') { // נגמר הדלק באמצע הפנסים → "נסה שוב"
      await h2.act(await h2.status(), (await h2.status()).a, 0); await h2.step(60);
      await T(() => window.__TC3D.api('missions').fail('time')); await h2.step(400);
      const f = await T(() => ({ fog: window.__TC3D.api('render').scene().fog.density, kind: window.__TC3D.api('render').weather() }));
      ok('h3: אחרי כישלון — הערפל נעלם', f.kind === 'clear' && f.fog < 0.002, JSON.stringify(f));
    }
    return true;
  } });
  ok(`${m.id} "${m.name}": מתחילתה עד סופה`, r.ok, r.ok ? `${r.secs} שנ׳ משחק` : r.why + ' ' + r.notes.join(' | '));
  ok(`${m.id}: שמירה וטעינה בכל שלב`, reloads.every(([a, b]) => a === b) && reloads.length >= m.steps.length - c.from - 1, reloads.filter(([a, b]) => a !== b).join(' ') || reloads.map((x) => x[0]).join(' '));
  const said = new Set(h.timeline.slice(n0).filter((e) => e.type === 'audio:voice-start').map((e) => (e.info.match(/^\[([^\]]+)\]/) || [])[1]));
  const want = []; const walk = (o) => { if (Array.isArray(o)) o.forEach(walk); else if (o && typeof o === 'object') { if (o.id && o.text && o.char) want.push(o); else Object.values(o).forEach(walk); } }; walk(m.steps.slice(c.from));
  const subs = new Set(await T((n) => window.__subs.slice(n), u0)), miss = want.filter((x) => !said.has(x.id) && !subs.has(x.text)).map((x) => x.id);
  ok(`${m.id}: כל השורות נשמעו (${want.length})`, !miss.length, miss.join(','));
  await h.step(300);
  const e = await T(() => { const Q = window.__TC3D, N = Q.api('npc'), S = Q.api('render').scene(); return { lv: Q.api('home').levels(), cut: Q.api('player').cameraMode(), fog: S.fog.density, kind: Q.api('render').weather(), left: !!S.getObjectByName('ch8'), npcs: N.list(), yoni: N.companion(), hud: document.querySelector('.tcui').dataset.hud || '', ctl: Q.api('home').inside() || Q.api('player').controlEnabled(), money: Q.api('economy').money() }; });
  ok(`${m.id}: הבית ברמה ${c.to}, בלי תשלום`, e.lv.ext === c.to && e.lv.int === c.to && e.money >= money0, JSON.stringify(e.lv));
  ok(`${m.id}: הכול חזר לרגיל (מצלמה, שליטה, במה, ממשק, יוני)`, e.cut !== 'cut' && e.ctl && !e.left && !e.hud && e.yoni.want && e.fog < 0.002, JSON.stringify({ ...e, yoni: e.yoni.mode + '/' + e.yoni.want }));
}
// מי שקנה את הרמה לבד — הסרטון מדלג והכסף חוזר, פעם אחת
const rf = await T(() => { const Q = window.__TC3D, H = Q.api('home'), M = Q.api('missions'), E = Q.api('economy'); if (H.inside()) H.exit(); M.setFlag('home_gift_h1', false); H.setLevels(2, 2); const a = E.money(); const d = H.info().door; Q.api('player').teleport(d.x, d.z + 2, 0); M.start('h1', { force: true, from: 7 }); window.__H.step(30); const s = M.active(), b = E.money(); M.abort(); window.__H.step(10); M.start('h1', { force: true, from: 7 }); window.__H.step(30); const c2 = E.money(); M.abort(); window.__H.step(10); return { d: b - a, again: c2 - b, step: s && s.stepId }; });
ok('מי שקנה לבד: מדלגים על הבנייה ומחזירים את הכסף, פעם אחת', rf.d === 8400 && rf.again === 0 && rf.step === 'h1.s9', JSON.stringify(rf));
const bl = await T(async () => { const Q = window.__TC3D, H = Q.api('home'), E = Q.api('economy'); E.add(20000, 'test'); H.setLevels(2, 2); const n0 = window.__subs.length; H.buyLevel('ext'); window.__H.step(400); if (window.__subs.length > n0) return ['home.ext.3']; return window.__H.takeEvents ? window.__H.takeEvents().filter((e) => e.type === 'audio:voice-start').map((e) => (e.p || e.payload || {}).lineId) : []; });
ok('קניית רמה → שורה', JSON.stringify(bl).includes('home.ext.3') || h.timeline.some((e) => /home\.ext\.3/.test(e.info || '')), JSON.stringify(bl));
const sys = await T(() => Object.entries(window.__TC3D.errors()).filter(([, v]) => v && v.length).map(([k, v]) => k + ': ' + v.map((x) => x.phase + ' ' + x.error).join('; ')));
ok('אין שגיאות', !sys.length && !h.errors.length, [...sys, ...h.errors].slice(0, 4).join(' | '));
console.log(`${bad ? bad + ' נכשלו' : 'הכול עבר'} · ${Math.round((Date.now() - t0) / 1000)} שנ׳`);
await h.close(); process.exit(bad ? 1 : 0);
