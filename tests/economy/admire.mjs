#!/usr/bin/env node
// אנשים ברחוב מגיבים לרכב מעוצב (r9-mygarage): נעצרים, מסתכלים על הרכב, מצלמים ואומרים מילה. לרכב רגיל — כלום; בנסיעה מהירה — כלום.
//   npx vite build && node tests/economy/admire.mjs [--shots=<תיקייה>] · TC3D_DIST — בנייה אחרת
import fs from 'node:fs';
import { start } from '../qa/world/lib.mjs';
const SH = (process.argv.find((a) => a.startsWith('--shots=')) || '').split('=')[1]; if (SH) fs.mkdirSync(SH, { recursive: true });
const g = await start({ view: SH ? [1366, 768] : [960, 540] }); let bad = 0; const ok = (name, c, info) => { if (!c) bad++; console.log(`${c ? '✓' : '✗'} ${name}${info !== undefined ? ' — ' + JSON.stringify(info) : ''}`); };
try {
  const r = await g.ev(() => {
    const T = window.__TC3D, E = T.api('economy'), P = T.api('player'), V = T.api('vehicles'), D = T.api('peds'); for (const id of ['m01', 'm02']) T.emit('mission:completed', { id }); T.emit('story:chapter', { chapter: 5 }); E.unlock('garage'); E.unlock('garage_upgrades'); E.add(60000, 'בדיקה'); if (!E.ownedVehicles().some((v) => v.id === 'sedan')) E.buyVehicle('sedan');
    // מקום עם אנשים: ליד המוסך
    const p = T.api('world').poi('garage_turbo'); if (P.vehicle()) P.exit(true); P.teleport(p.x, p.z, p.heading || 0); T.stepOnly(120); E.takeVehicle('sedan', { enter: true }); T.stepOnly(400);
    const vid = P.vehicle(), run = (n) => { const a = { ...E.admired() }; for (let i = 0; i < n; i++) T.stepOnly(1); const b = E.admired(); return { looks: b.looks - a.looks, words: b.words - a.words, snaps: b.snaps - a.snaps }; };
    const crowd = D.near(P.position().x, P.position().z, 15).length, plain = run(600);
    const L = { rim: 'mesh', rimC: 'gold', spoiler: 'wing', stk: [{ k: 'bolt1', p: 'doors', s: 2, c: '#f5b700' }] }, q = E.tuneQuote(L), b = E.buyTune(L); T.stepOnly(120);
    return { vid, crowd, plain, q: q && q.price, b, n: E.styledParts(vid) };
  });
  ok('רכב רגיל: אף אחד לא נעצר', r.plain.looks === 0, r); ok('הרכב מעוצב', r.n && (r.n.n || r.n) >= 4, r.n);
  const s = await g.ev(() => {
    const T = window.__TC3D, E = T.api('economy'), P = T.api('player'), D = T.api('peds'); const a = { ...E.admired() }, words = []; let near = null, k = 0; { const c = P.position(); for (let i = 0; i < 8; i++) D.place(c.x + Math.cos(i * 0.8) * (5 + i % 3), c.z + Math.sin(i * 0.8) * (5 + i % 3)); } E.admireNow();
    for (; k < 1500; k++) { if (k % 200 === 199) E.admireNow(); T.stepOnly(1); const s = document.querySelector('.tcui .subtitle, .tcui .sub'); if (s && s.textContent && !words.includes(s.textContent)) words.push(s.textContent.slice(0, 60)); if (E.admired().snaps > a.snaps && E.admired().looks > a.looks + 1 && E.admired().words > a.words && k > 60) break; }
    T.stepOnly(50); const p = P.position(); near = D.near(p.x, p.z, 16).filter((q) => q.state === 'look').length; const b = E.admired(); return { k, looks: b.looks - a.looks, words: b.words - a.words, snaps: b.snaps - a.snaps, near, said: words.slice(0, 4), sample: D.near(p.x, p.z, 16).slice(0, 2) };
  });
  ok('רכב מעוצב: אנשים נעצרים ומסתכלים', s.looks > 0, s); ok('מישהו אמר מילה', s.words > 0, s.said); ok('מישהו צילם', s.snaps > 0);
  if (SH) { await g.ev(() => window.__TC3D.render()); await g.page.screenshot({ path: SH + '/admire.jpg', type: 'jpeg', quality: 88 }); }
  const a0 = await g.ev(() => window.__TC3D.api('economy').admired().looks); await g.page.keyboard.down('KeyW'); await g.step(150); const f = await g.ev((a0) => { const T = window.__TC3D, E = T.api('economy'), l0 = E.admired().looks; for (let i = 0; i < 90; i++) { E.admireNow(); T.stepOnly(1); } return { d: E.admired().looks - l0, speed: Math.round(T.api('vehicles').get(T.api('player').vehicle()).speed) }; }, a0); await g.page.keyboard.up('KeyW');
  ok('בנסיעה — אנשים לא נעצרים', f.speed <= 9 || f.d === 0, f); ok('אין שגיאות', !g.errors.length, g.errors.slice(0, 3));
} catch (e) { ok('רצה עד הסוף', false, String(e.stack || e)); }
await g.end(); console.log(bad ? `נכשלו ${bad}` : 'הכול עבר'); process.exit(bad ? 1 : 0);
