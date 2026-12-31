#!/usr/bin/env node
// אחרי m42 (מכונה 136): רכבים על הדרך לכפר הנשר, תושבים ברחבה, וטלפון אחד מהכפר למחרת.
// שימוש: node tests/missions/north_after.mjs --dist=<בנייה> [--shots --out=<תיקייה>]
import path from 'node:path'; import fs from 'node:fs';
import { chromium } from 'playwright';
import { serve } from '../../tools/serve.mjs';
import { ROOT } from './world_node.mjs';
const opt = (k, d) => { const a = process.argv.find((x) => x.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : d; }, SHOTS = process.argv.includes('--shots'), OUT = opt('out', '/tmp/tc3d_shots/north_after'); fs.mkdirSync(OUT, { recursive: true });
const res = [], ok = (n, c, i = '') => { res.push(!!c); console.log(`${c ? '✓' : '✗'} ${n}${i ? ' — ' + i : ''}`); };
const server = await serve(path.resolve(process.env.TC3D_DIST || opt('dist', path.join(ROOT, 'dist'))), 0), browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 192, height: 108 } }), errors = []; page.on('pageerror', (e) => errors.push(e.message)); page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
await page.goto(server.url + '?test&rstill&nosave&flow&q=low'); await page.waitForFunction(() => ['ready', 'error'].includes(document.body.dataset.state), null, { timeout: 240000 });
const ev = (f, a) => page.evaluate(f, a);
await ev(() => { window.nap = (t) => new Promise((r) => setTimeout(r, t)); window.mine = () => window.__TC3D.state().vehicles.list.filter((v) => v.driver === 'ai' && /^(oldpickup|citivan|wagon)$/.test(v.type) && v.x > 1290 && v.x < 1560 && v.z < -690 && v.z > -1000); });
const shot = async (n, hour, cam) => { if (!SHOTS) return; await ev(async ([h, c]) => { const T = window.__TC3D, P = T.api('player'); T.api('core').setTime(h); P.teleport(c.x + 1, c.z + 1, 0); for (let i = 0; i < 14; i++) { T.stepOnly(6); await window.nap(50); } for (let i = 0; i < 400 && !window.mine().some((v) => Math.hypot(v.x - c.lx, v.z - c.lz) < c.r); i++) T.stepOnly(10); P.cameraCut({ ...c, duration: 60, then: 'hold' }); T.stepOnly(6); }, [hour, cam]); await page.setViewportSize({ width: 1280, height: 720 }); await ev(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => { window.dispatchEvent(new Event('resize')); window.__TC3D.render(); window.__TC3D.render(); requestAnimationFrame(r); })))); await page.screenshot({ path: path.join(OUT, n + '.jpg'), type: 'jpeg', quality: 78, timeout: 90000 }); await page.setViewportSize({ width: 192, height: 108 }); };
// לפני m42 אין תנועה
const FL = ['north_road', 'village_lit', 'north_open', 'north_stoves', 'north_bridge', 'north_gifts', 'north_stall'];
const a = await ev(async (FL) => { const T = window.__TC3D, M = T.api('missions'), P = T.api('player'); if (M.active()) M.complete(); T.stepOnly(60); M._comms.reset(); T.api('ui').closePhone(); for (const f of FL) M.setFlag(f, true); T.api('core').setTime(10, 9); if (P.vehicle()) P.exit(true); P.teleport(1440, -990, 0); for (let i = 0; i < 20; i++) { T.stepOnly(30); await window.nap(40); } const n0 = window.mine().length; M.setFlag('north_bell', true); T.stepOnly(400); return { n0, n1: window.mine().length }; }, FL);
ok('לפני m42 הדרך ריקה, ואחריה נוסעים בה רכבים', a.n0 === 0 && a.n1 >= 2, JSON.stringify(a));
// שש דקות משחק: כל רכב עובר גם ליד העץ וגם ליד סוף הכביש, ואף אחד לא עומד
const b = await ev(async () => { const T = window.__TC3D, W = {}; for (let i = 0; i < 720; i++) { T.stepOnly(30); for (const v of window.mine()) { const q = W[v.id] || (W[v.id] = { type: v.type, n: 0, still: 0, max: 0, tree: 99, east: 99 }); q.n++; if (Math.abs(v.speed) < 0.4) q.max = Math.max(q.max, ++q.still); else q.still = 0; q.tree = Math.min(q.tree, Math.hypot(v.x - 1330, v.z + 912)); q.east = Math.min(q.east, 1560 - v.x); } if (i % 60 === 0) await window.nap(5); } return W; });
const L = Object.values(b).filter((q) => q.n > 300);
ok('כל רכב עושה את כל הדרך, ולא נתקע', L.length >= 2 && L.every((q) => q.tree < 9 && q.east < 30 && q.max < 60), JSON.stringify(L.map((q) => [q.type, +q.tree.toFixed(1), Math.round(q.east), q.max / 2 + ' שנ׳ בעמידה'])));
// השחקן עומד באמצע הדרך
const c = await ev(() => { const T = window.__TC3D, P = T.api('player'); P.teleport(1530, -788, 0); let near = 99, hurt = 0; const h0 = P.position(); for (let i = 0; i < 900; i++) { T.stepOnly(10); const p = P.position(); if (Math.hypot(p.x - h0.x, p.z - h0.z) > 2.5) hurt++; for (const v of window.mine()) near = Math.min(near, Math.hypot(v.x - p.x, v.z - p.z)); } return { near: +near.toFixed(1), hurt }; });
ok('רכב שמגיע אל השחקן עוצר לפניו', c.near > 2.4 && c.near < 14 && !c.hurt, JSON.stringify(c));
const d = await ev(() => { const T = window.__TC3D, P = T.api('player'); P.teleport(1961, 1700, 0); T.stepOnly(120); return window.mine().length; }); ok('כשעוזבים את הצפון הרכבים נעלמים', d === 0, String(d));
await ev((FL) => { const T = window.__TC3D; T.api('player').teleport(1440, -990, 0); T.stepOnly(300); }, FL);
await shot('village_day', 10.5, { x: 1368, y: 27, z: -940, lx: 1330, ly: 17, lz: -912, fov: 56, r: 20 }); await shot('village_night', 20.2, { x: 1356, y: 31, z: -938, lx: 1328, ly: 19, lz: -908, fov: 62, r: 20 }); await shot('road_day', 9.5, { x: 1428, y: 30, z: -728, lx: 1450, ly: 23, lz: -745, fov: 56, r: 16 });
// הטלפון למחרת: לא באותו ערב, לא בערב שבת מאוחר; פעם אחת, גם אחרי שמירה וטעינה
const e = await ev(async () => {
  const T = window.__TC3D, M = T.api('missions'), C = T.api('core'), P = T.api('player'), o = {}; P.teleport(1840, 1700, 0); T.stepOnly(60); let D = 9; while (D % 7 !== 4) D++; C.setTime(21, D);
  const heard = () => M.flag('ch8_called') === true, wait = (s) => { for (let i = 0; i < s && !heard(); i++) T.stepOnly(60); return heard(); };
  for (let g = 0; g < 70 && !M.isDone('m42'); g++) { C.setTime(9, Math.ceil(T.state().day / 7) * 7 + 2); T.stepOnly(60); if (M.active()) M.complete(); T.stepOnly(60); const q = M.storyNext(); if (!q) break; M.start(q.id, { force: true }); T.stepOnly(3); M.complete(); T.stepOnly(3); } T.stepOnly(60); M._comms.reset(); T.api('ui').closePhone(); let d0 = T.state().day; C.setTime(20, d0); d0 = T.state().day; o.done = M.isDone('m42'); T.stepOnly(150); M._comms.reset(); T.api('ui').closePhone();
  o.same = wait(30); let F = d0 + 1; while (F % 7 !== 6) F++; C.setTime(16.6, F); T.stepOnly(60); o.eve = wait(30); await T.save('n8t'); await T.load('n8t'); T.stepOnly(60); o.kept = Number.isFinite(M.flag('ch8_day'));
  C.setTime(10, F + 2); o.next = wait(60); T.stepOnly(200); o.line = (document.querySelector('.tcui .subs') || {}).textContent; M.setFlag('x', 1); await T.save('n8t'); await T.load('n8t'); T.stepOnly(60); o.once = M.flag('ch8_called') === true; return o;
});
ok('השיחה מגיעה למחרת ולא באותו ערב', e.done && !e.same && e.next, JSON.stringify(e)); ok('לא פחות משעתיים לפני שבת', !e.eve); ok('נשמר בשמירה, ופעם אחת בלבד', e.kept && e.once);
ok('בלי שגיאות', !errors.length, errors.slice(0, 3).join(' | ')); await browser.close(); server.close && server.close(); console.log(`${res.filter(Boolean).length}/${res.length}`); process.exit(res.every(Boolean) ? 0 : 1);
