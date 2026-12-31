#!/usr/bin/env node
// אנשים ברחוב מגיבים לרכב מעוצב (r9-mygarage): נעצרים, מסתכלים על הרכב, מצלמים ואומרים מילה. לרכב רגיל — כלום; בנסיעה מהירה — כלום.
//   npx vite build && node tests/economy/admire.mjs [--shots=<תיקייה>] · TC3D_DIST — בנייה אחרת. כדקה
import fs from 'node:fs';
import { start } from '../qa/world/lib.mjs';
const SH = (process.argv.find((a) => a.startsWith('--shots=')) || '').split('=')[1]; if (SH) fs.mkdirSync(SH, { recursive: true });
const g = await start({ view: SH ? [1366, 768] : [640, 360] }); let bad = 0; const ok = (name, c, info) => { if (!c) bad++; console.log(`${c ? '✓' : '✗'} ${name}${info !== undefined ? ' — ' + JSON.stringify(info) : ''}`); };
try {
  const r = await g.ev(() => { // סדאן שלי מול המוסך, קהל קטן סביבה; קודם רגיל, אחר כך מעוצב
    const T = window.__TC3D, E = T.api('economy'), P = T.api('player'), D = T.api('peds'); T.emit('story:chapter', { chapter: 5 }); E.unlock('garage'); E.unlock('garage_upgrades'); E.add(60000, 'בדיקה'); if (!E.ownedVehicles().some((v) => v.id === 'sedan')) E.buyVehicle('sedan');
    const p = T.api('world').poi('garage_turbo'); if (P.vehicle()) P.exit(true); P.teleport(p.x, p.z, p.heading || 0); T.stepOnly(120); E.takeVehicle('sedan', { enter: true }); T.stepOnly(200);
    const crowd = () => { const c = P.position(); for (let i = 0; i < 7; i++) D.place(c.x + Math.cos(i * 0.9) * (5 + (i % 3)), c.z + Math.sin(i * 0.9) * (5 + (i % 3))); }, st = () => ({ ...E.admired() });
    crowd(); const a = st(); for (let i = 0; i < 3; i++) { E.admireNow(); T.stepOnly(60); } const b = st();
    const L = { rim: 'mesh', rimC: 'gold', spoiler: 'wing', skirt: 'sport', bumper: 'sport', stk: [{ k: 'bolt1', p: 'doors', s: 2, c: '#f5b700' }] }, m0 = E.money(), bought = E.buyTune(L); T.stepOnly(60);
    return { plain: b.looks - a.looks, bought, paid: m0 - E.money(), n: E.styledParts(P.vehicle()) };
  });
  ok('רכב רגיל: אף אחד לא נעצר', r.plain === 0, r.plain); ok('הרכב מעוצב', r.bought && r.n >= 4, r);
  const s = await g.ev(() => {
    const T = window.__TC3D, E = T.api('economy'), P = T.api('player'), D = T.api('peds'), a = { ...E.admired() }, said = new Set(); let now = 0, far = 0, b = a, k = 0;
    for (; k < 30; k++) { if (k % 5 === 0) { const c = P.position(); for (let i = 0; i < 5; i++) D.place(c.x + Math.cos(i * 1.3 + k) * 6, c.z + Math.sin(i * 1.3 + k) * 6); } E.admireNow(); T.stepOnly(35); const e = document.querySelector('.tcui .subs'); if (e && /עובר אורח|ילד ברחוב/.test(e.textContent)) said.add(e.textContent); const p = P.position(), n = D.near(p.x, p.z, 30).filter((q) => q.state === 'look'); now = n.length; far = Math.max(far, ...n.map((q) => Math.hypot(q.x - p.x, q.z - p.z))); b = E.admired(); if (b.words && b.snaps > a.snaps && now >= 2) break; }
    return { k, looks: b.looks - a.looks, words: b.words, snaps: b.snaps - a.snaps, now, far: Math.round(far), said: [...said] };
  });
  ok('רכב מעוצב: אנשים נעצרים ומסתכלים, רק מי שקרוב', s.looks > 1 && s.now > 0 && s.far <= 16, s); ok('מישהו אמר מילה, עם כתובית', s.words > 0 && s.said.length > 0, s.said); ok('מישהו צילם', s.snaps > 0, s.snaps);
  if (SH) { await g.ev(() => window.__TC3D.render()); await g.page.screenshot({ path: SH + '/admire.jpg', type: 'jpeg', quality: 88 }); }
  await g.page.keyboard.down('KeyW'); const f = await g.ev(() => { const T = window.__TC3D, E = T.api('economy'), V = T.api('vehicles'), id = T.api('player').vehicle(); let k = 0; for (; k < 400 && Math.abs(V.get(id).speed) < 11; k++) T.stepOnly(1); const l = E.admired().looks, D = T.api('peds'), c = T.api('player').position(); D.place(c.x + 6, c.z); D.place(c.x, c.z + 6); E.admireNow(); T.stepOnly(40); return { speed: Math.round(V.get(id).speed), d: E.admired().looks - l }; }); await g.page.keyboard.up('KeyW');
  ok('בנסיעה מהירה — אף אחד לא נעצר', f.speed > 9 && f.d === 0, f); ok('אין שגיאות', !g.errors.length, g.errors.slice(0, 3));
} catch (e) { ok('רצה עד הסוף', false, String(e.stack || e)); }
await g.end(); console.log(bad ? `נכשלו ${bad}` : 'הכול עבר'); process.exit(bad ? 1 : 0);
