#!/usr/bin/env node
// משרד התיווך: נכנסים, F על הדלפק, "בתים ווילות למכירה" → עשרה בתים עם צילום ומחיר; F מסמן במפה ולא גובה כסף.
//   TC3D_DIST=<בנייה> node tests/ui/homes_office.mjs [--shots=<תיקייה>]
import { SIZES, launch, open, drivers } from './lib/menus_kit.mjs';
const SHOTS = (process.argv.find((a) => a.startsWith('--shots=')) || '').split('=')[1];
let bad = 0; const ok = (n, c, i = '') => { if (!c) bad++; console.log(`${c ? '✓' : '✗'} ${n}${i !== '' ? ' — ' + i : ''}`); };
const L = await launch();
try {
  const G = await open(L, { size: SIZES.s, q: '&hide' }); await drivers(G);
  ok('נכנסים למשרד', await G.ev(() => window.__DR.enter('shop', 'tivuch')));
  const acts = await G.ev(() => window.__DR.acts('shop')); await G.ev((id) => window.__DR.stand('shop', id), acts[0].id);
  await G.ev(async () => { await window.__TC3D.api('ui').preloadShop(); }); await G.page.keyboard.press('KeyF');
  const pump = () => G.ev(() => { const T = window.__TC3D; T.stepOnly(1); for (let i = 0; i < 3; i++) T.render(); return T.state().ui.shop; });
  const settle = async () => { let s = null; for (let i = 0; i < 260; i++) { s = await pump(); const left = await G.ev(() => [...document.querySelectorAll('.sh-card canvas.pic')].filter((c) => c.dataset.seen === '1' && !c.classList.contains('ready')).length); if (s && !left && s.hero && s.hero.on && i > 6) break; await G.wait(40); } await G.wait(400); return pump(); };
  let s = await settle(); const row = s && s.items.find((q) => q.name === 'בתים ווילות למכירה'); ok('השורה במסך המשרד', !!row, s ? s.items.map((q) => q.name).join(', ') : 'אין מסך');
  if (SHOTS) await G.page.screenshot({ path: `${SHOTS}/office.jpg`, type: 'jpeg', quality: 82 });
  await G.page.click(`.sh-card[data-opt="${row.i}"]`); s = await pump(); if (s && s.items.length !== 10) await G.page.keyboard.press('KeyF'); s = await settle(); // לחיצה על שורה שכבר מסומנת עונה מיד
  ok('עשרה בתים, לכולם צילום מהעיר', s && s.items.length === 10 && s.items.every((q) => q.shot === 'city'), s && s.items.map((q) => q.name + ' ' + q.shot).join(', '));
  const txt = await G.ev(() => [...document.querySelectorAll('.sh-card')].map((c) => c.textContent)), list = await G.ev(() => window.__TC3D.api('economy').homes().list());
  ok('המחיר והאזור על כל כרטיס', list.every((b) => txt.some((t) => t.includes(b.name) && t.replace(/[^\d]/g, '').includes(String(b.price)) && t.includes(b.area))));
  const m = await G.scan('.tcui .choice.on'); ok('אין טקסט חתוך או קטן', !m.cut.length && !m.small.length, m.cut.concat(m.small).slice(0, 4).join(' ; '));
  const last = s.items.find((q) => q.name === 'הארמון'); await G.page.click(`.sh-card[data-opt="${last.i}"]`); s = await settle(); ok('הארמון מסומן', !!s);
  if (SHOTS) await G.page.screenshot({ path: `${SHOTS}/homes.jpg`, type: 'jpeg', quality: 82 });
  const r = await G.ev(async () => { const T = window.__TC3D; return { m: T.api('economy').money() }; }); await G.page.keyboard.press('KeyF'); await pump();
  const e = await G.ev(() => { const T = window.__TC3D, g = T.api('ui').gps(), h = T.api('economy').homes().list().find((b) => b.id === 'casa_palace'); return { m: T.api('economy').money(), d: g ? Math.hypot(g.x - h.x, g.z - h.z) : null, own: h.owned, open: !!document.querySelector('.tcui .choice.on') }; });
  ok('F מסמן במפה את הארמון, בלי לגבות ובלי לקנות', e.m === r.m && e.d != null && e.d < 1 && !e.own && !e.open, JSON.stringify({ ...e, before: r.m }));
  ok('אין שגיאות', !G.errors.length, G.errors.slice(0, 3).join(' | '));
} catch (e) { ok('הבדיקה רצה עד הסוף', false, String(e.stack || e).slice(0, 500)); }
await L.close(); console.log(bad ? `נכשלו ${bad}` : 'הכול עבר.'); process.exit(bad ? 1 : 0);
