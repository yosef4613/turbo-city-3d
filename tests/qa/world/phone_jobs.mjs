#!/usr/bin/env node
// עבודות: שם בעברית בהודעה לכל סוג · ביטול = "העבודה בוטלה" (לא "נכשלה / abort") · מספר הקריאות מהנתונים · רכבל: F של המשימה קודם · דריסת משבצת אחרת שואלת
import { start } from './lib.mjs';
let bad = 0; const ok = (n, c, i = '') => { if (!c) bad++; console.log((c ? '✓ ' : '✗ ') + n + (i !== '' ? ' — ' + i : '')); };
const g = await start({ query: 'seed=5', view: [960, 540] }); const { ev } = g; await g.step(30);
const toasts = () => ev(() => [...document.querySelectorAll('.toast')].map((e) => e.textContent));
for (const j of ['taxi', 'delivery', 'ambulance', 'tow', 'ground', 'photo', 'races']) {
  await ev((id) => { window.__TC3D.emit('job:started', { job: id, id: 'job:' + id }); window.__TC3D.step(1); }, j); let t = await toasts(); for (let i = 0; i < 40 && !t.some((x) => /עבודה חדשה/.test(x)); i++) { await g.page.waitForTimeout(250); t = await toasts(); }
  const m = t.filter((x) => /עבודה חדשה/.test(x)).pop() || ''; ok(j + ': ' + m, /עבודה חדשה: [א-ת]/.test(m) && !/[a-z]/i.test(m)); await g.page.waitForTimeout(3600);
}
const def = { id: 'job:taxi', kind: 'job', job: 'taxi', title: 'מונית', chapter: 0, start: {}, done: [], steps: [{ id: 'q.s1', type: 'manual', trigger: 'photo', interact: true, objective: 'F — צלם: הרכבל' }], reward: { money: 1 } };
await ev((d) => { const T = window.__TC3D; T.api('missions').start(d.id, { def: d, force: true }); T.step(10); }, def);
// רכבל: ליד הדלפק, עם משימה שצריכה את F
const cab = async () => { await ev(() => { const T = window.__TC3D, d = T.api('city').cablecar().platform('bottom', 12, 6.3); if (T.api('player').mode() === 'drive') T.api('player').exit(); T.step(60); T.setTime(10); T.api('player').teleport(d.x, d.z, d.heading || 0); T.step(12); }).catch((e) => console.log(e.message.slice(0, 200))); return ev(() => ({ p: document.querySelector('.actprompt.on')?.innerText || '', money: window.__TC3D.api('economy').money() })); };
const c1 = await cab(); await g.page.keyboard.press('KeyF'); await g.step(6); const c2 = await ev(() => ({ money: window.__TC3D.api('economy').money(), done: !window.__TC3D.api('missions').active() })); console.log(JSON.stringify([c1, c2])); ok('רכבל: F עם משימה — לא קונה כרטיס, המשימה מקבלת', !/כרטיס/.test(c1.p) && c2.money >= c1.money && c2.done);
const c3 = await cab(); ok('בלי משימה — הכרטיס מוצע', /כרטיס/.test(c3.p), c3.p);
await ev((d) => { const T = window.__TC3D; T.api('missions').start(d.id, { def: d, force: true }); T.step(5); T.api('missions').abort(); T.step(3); }, def);
const b = await ev(() => document.querySelector('.banner')?.innerText || ''); ok('ביטול עבודה', /העבודה בוטלה/.test(b) && !/נכשל|abort/.test(b), b.replace(/\n/g, ' | ')); await g.page.waitForTimeout(400); await g.shot('job_cancel');
await ev(() => { const T = window.__TC3D; try { T.api('economy').unlock('jobs:ambulance'); } catch { /* */ } T.api('ui').openPhone('team'); window.__TC3D.step(2); }); const n = await ev(() => document.querySelector('.jb-card[data-job="ambulance"]').innerText.replace(/\n/g, ' | ')); console.log('אמבולנס:', n);
// דריסת משבצת של משחק אחר: לחיצה ראשונה שואלת
const sv = await ev(() => { const T = window.__TC3D; T.api('core').save('slot3'); T.api('ui').openPhone('save'); T.step(2); const q = () => document.querySelector('[data-id="sv_slot3"] .btn'); q().click(); return q().textContent; }); ok('שמירה על משבצת תפוסה — שואלת קודם', /לדרוס/.test(sv), sv);
if (g.errors.length) console.log('שגיאות', g.errors.slice(0, 3)); await g.end(); process.exit(bad ? 1 : 0);
