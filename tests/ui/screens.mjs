#!/usr/bin/env node
// מסכי הבחירה הגדולים (src/systems/ui/shop): נכנסים למקום, F אמיתי, כל תמונה היא צילום מהמשחק (לא ציור שטוח), אין טקסט חתוך או קטן, והמסך נפתח מהר.
//   TC3D_DIST=<בנייה> node tests/ui/screens.mjs [--only=shop:cafe/0,room:hotel/eat] [--shots=<תיקייה>] [--size=s|l] [--quality=low|medium|high] [--no-build]
import fs from 'node:fs';
import { SIZES, launch, open, drivers } from './lib/menus_kit.mjs';
const arg = (n) => (process.argv.find((a) => a.startsWith(`--${n}=`)) || '').split('=')[1], SHOTS = arg('shots'), SZ = SIZES[arg('size') || 's'], only = (arg('only') || '').split(',').filter(Boolean);
const LIST = ['shop:cafe/0', 'shop:bakery/0', 'shop:hats/0', 'room:hotel/eat', 'room:hotel/lift_up', 'room:hospital/buyph', 'room:cityhall/ticket', 'shop:bay/0', 'terminal/gate-3', 'sky:lobby/shop', 'shop:tools/0', 'shop:toys/0'];
if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
let bad = 0; const t0 = Date.now(), ok = (n, c, i = '') => { if (!c) bad++; console.log(`${c ? '✓' : '✗'} ${n}${i !== '' ? ' — ' + i : ''}`); };
const L = await launch();
try {
  const G = await open(L, { size: SZ, q: '&hide' + (arg('quality') ? '&quality=' + arg('quality') : '') }); await drivers(G); let at = null;
  for (const w of only.length ? only : LIST) {
    const [pl, act] = w.split('/'), [k, id] = pl.split(':'); if (at !== pl || !(await G.ev((k) => window.__DR.D[k].on(), k))) { if (!(await G.ev(([k, id]) => window.__DR.enter(k, id), [k, id]))) { ok(w, false, 'לא נכנסים'); continue; } at = pl; }
    const acts = await G.ev((k) => window.__DR.acts(k), k), a = /^\d+$/.test(act) ? acts[Number(act)] : acts.find((q) => q.id === act) || acts.find((q) => q.id.startsWith(act)); if (!a || !(await G.ev(([k, id]) => window.__DR.stand(k, id), [k, a.id]))) { ok(w, false, 'אין פעולה: ' + acts.map((q) => q.id).join(',').slice(0, 200)); continue; }
    const t = await G.ev(async () => { await window.__TC3D.api('ui').preloadShop(); return 1; }); void t; await G.page.keyboard.press('KeyF'); let s = null;
    const pump = () => G.ev(() => { const T = window.__TC3D; T.stepOnly(1); for (let i = 0; i < 3; i++) T.render(); return T.state().ui.shop; });
    for (let i = 0; i < 40 && !(s = await pump()); i++) await G.wait(30); if (!s) { ok(w, false, 'לא נפתח מסך'); continue; }
    for (let i = 0; i < 160; i++) { s = await pump(); if (!s) break; const vis = await G.ev(() => [...document.querySelectorAll('.sh-card canvas.pic')].filter((c) => c.dataset.seen === '1' && !c.classList.contains('ready')).length); if (!vis && s.hero && s.hero.on && i > 6) break; await G.wait(40); }
    await G.wait(400); for (let i = 0; i < 4; i++) await pump(); await G.wait(250); const m = await G.scan('.tcui .choice.on'), shot = s.items.filter((q) => q.shot).length, flat = s.items.filter((q) => q.flat && q.shot !== 'flat' /* סניף, רשת ומקום במפה: ציור בכוונה */).map((q) => q.name);
    if (SHOTS) await G.page.screenshot({ path: `${SHOTS}/${k}_${id || ''}_${a.id}.jpg`, type: 'jpeg', quality: 80 });
    ok(`${w} · ${s.layout} · ${s.items.length} אפשרויות, ${shot} צילומים`, !flat.length && !m.cut.length && !m.small.length && s.hero.on, [flat.length && 'ציור שטוח: ' + flat.join(', '), !s.hero.on && 'אין תמונה גדולה', m.cut.length && 'חתוך: ' + m.cut.slice(0, 4).join(' ; '), m.small.length && 'קטן: ' + m.small.slice(0, 3).join(' ; ')].filter(Boolean).join(' | '));
    await G.key('KeyE', 4); if (await G.choice()) { ok(w + ': E יוצא', false); await G.ev(() => window.__TC3D.api('ui').closeChoice()); } await G.step(10);
  }
  ok('אין שגיאות', !G.errors.length, G.errors.slice(0, 3).join(' | '));
} catch (e) { ok('הבדיקה רצה עד הסוף', false, String(e.stack || e).slice(0, 500)); }
await L.close(); console.log(`${bad ? `נכשלו ${bad}` : 'הכול עבר.'} (${((Date.now() - t0) / 1000).toFixed(0)} שנ׳)`); process.exit(bad ? 1 : 0);
