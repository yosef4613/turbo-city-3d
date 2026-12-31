#!/usr/bin/env node
// "הרכב שלי, אליי" (r9-mygarage): מקש T והטלפון מביאים את הרכב מכל מקום תוך שנייה־שתיים, לידך, על הכביש, לא על אנשים, לא בקיר ולא במים.
// בלי כסף חינם: הנזק והדלק נשארים, רכב מושבת עולה 150, השחקן לא זז. לא זמין: בתוך מבנה, באוויר, בים ובשלב שדורש רכב מסוים.
//   npx vite build && node tests/economy/summon.mjs [--part=city|money|rules|phone] [--n=5 --from=0] [--shots=<תיקייה>] · TC3D_DIST — בנייה אחרת. כל חלק לבד, כדקה; אפשר במקביל
import fs from 'node:fs';
import { start } from '../qa/world/lib.mjs';
const arg = (k) => (process.argv.find((a) => a.startsWith(`--${k}=`)) || '').split('=')[1], PART = arg('part'), FROM = Number(arg('from')) || 0, N = Number(arg('n')) || 5, on = (p) => !PART || PART === p, SH = arg('shots'); if (SH) fs.mkdirSync(SH, { recursive: true });
const g = await start({ view: SH ? [1366, 768] : [960, 540] }); let bad = 0, n = 0;
const ok = (name, c, info) => { n++; if (!c) bad++; console.log(`${c ? '✓' : '✗'} ${name}${info !== undefined ? ' — ' + (typeof info === 'string' ? info : JSON.stringify(info)) : ''}`); };
const A = (id, fn, ...a) => g.ev(([i, f, b]) => window.__TC3D.api(i)[f](...b), [id, fn, a]), E = (fn, ...a) => A('economy', fn, ...a);
const shot = async (name) => { if (SH) { await g.ev(() => window.__TC3D.render()); await g.page.screenshot({ path: `${SH}/${name}.jpg`, type: 'jpeg', quality: 86 }); } };
const toast = () => g.ev(() => [...document.querySelectorAll('.tcui .toast')].map((e) => e.textContent).pop() || '');
// מזמינים, ומודדים עד שהוא עומד
const bring = (id) => g.ev((id) => {
  const T = window.__TC3D, E = T.api('economy'), P = T.api('player'), p0 = P.position(), r = E.callCar(id); if (!r.ok) return { ok: false, reason: r.reason };
  let k = 0, D = 0, hid = null, seen = null; if (!r.near) for (; k < 400; k++) { T.stepOnly(1); const s = E.callState(); if (!s) break; if (s.phase === 'drive') { D = s.D; hid = s.hid; const v = T.api('vehicles').get(s.vid); if (seen == null) seen = Math.round(Math.hypot(v.x - p0.x, v.z - p0.z)); } }
  const v = E.ownedVehicles().find((q) => q.id === id), q = v && v.vid && T.api('vehicles').get(v.vid); T.stepOnly(40); const p1 = P.position(), q2 = q && T.api('vehicles').get(v.vid);
  return { ok: !!q, near: !!r.near, sec: Math.round(k / 6) / 10, D: Math.round(D), hid, seen, d: q && Math.round(Math.hypot(q.x - p1.x, q.z - p1.z) * 10) / 10, moved: Math.hypot(p1.x - p0.x, p1.z - p0.z) > 0.5, slid: q2 && Math.hypot(q2.x - q.x, q2.z - q.z) > 0.6, v: q2 };
}, id);
const go = async (x, z, h = 0) => { await g.ev(() => { const P = window.__TC3D.api('player'); if (P.vehicle()) P.exit(true); }); await A('player', 'teleport', x, z, h); await g.step(20); };
try {
  await g.ev(() => { const T = window.__TC3D; for (const id of ['m01', 'm02']) T.emit('mission:completed', { id }); T.emit('story:chapter', { chapter: 5 }); T.api('economy').unlock('garage_upgrades'); T.api('economy').add(60000, 'בדיקה'); T.api('economy').buyVehicle('sedan'); T.api('economy').buyVehicle('polo'); });
  // ---------- מקש T, רחוק מהמוסך ----------
  const spots = await g.ev((N) => { // נקודות על מדרכות בכל העיר
    const W = window.__TC3D.api('world'), d = W.data(), out = [], S = d.roads.edges.filter((e) => ['street', 'avenue', 'lane'].includes(e.cls)); for (let i = 0; i < N * 3 && out.length < N; i++) { const e = S[(i * 131 + 17) % S.length], k = Math.floor(e.pts.length / 2), a = e.pts[Math.max(0, k - 1)], b = e.pts[k], h = Math.atan2(b[0] - a[0], -(b[1] - a[1])), w = d.roads.classes[e.cls].width / 2 + 1.4, x = b[0] + Math.cos(h) * w, z = b[1] + Math.sin(h) * w; if (!W.isWater(x, z) && window.__TC3D.api('player').canStand(x, z)) out.push({ x, z, h, cls: e.cls }); }
    return out; }, FROM + N + 8);
  if (on('money')) {
  await go(spots[0].x, spots[0].z, spots[0].h); const m0 = await E('money'); await g.tap('KeyT', 1); const t1 = await toast(); let k = 0; for (; k < 40 && (await E('callState')); k++) await g.step(6);
  const fv = await E('favoriteCar'), own = (await E('ownedVehicles')).find((v) => v.id === fv), q0 = own.vid && await A('vehicles', 'get', own.vid), p0 = (await g.pos()).player;
  ok('T — הרכב האחרון לידי', q0 && Math.hypot(q0.x - p0.x, q0.z - p0.z) < 35, [fv, t1, q0 && Math.round(Math.hypot(q0.x - p0.x, q0.z - p0.z)), (k * 6 / 60).toFixed(1) + ' שנ׳']); ok('חינם', (await E('money')) === m0);
  }
  if (on('city')) {
  const R = []; for (const [i, s] of spots.entries()) { if (i < FROM || i >= FROM + N) continue; await go(s.x, s.z, s.h + (i % 4) * 1.57); const r = await bring(i % 2 ? 'sedan' : 'polo'); r.i = i; r.cls = s.cls;
    if (r.v) { r.wet = await g.ev((v) => { const W = window.__TC3D.api('world'); return W.isWater(v.x, v.z) && W.raycastGround(v.x, v.z) < 0.1; }, r.v); r.tilt = r.v.damage > 0; } R.push(r); console.log('   ', JSON.stringify([i, r.cls, r.reason || '', r.d, r.sec, r.D, r.hid])); if (SH && i % 4 === 0) await shot('city_' + i); }
  const good = R.filter((r) => r.ok), far = good.filter((r) => r.d > 30), slow = good.filter((r) => r.sec > 2.6), drove = good.filter((r) => r.D > 8);
  ok('הגיע בכל מקום', good.length === R.length, R.filter((r) => !r.ok).map((r) => [r.i, r.reason])); ok('עד 30 מ׳ ממני, כמעט תמיד', far.length <= R.length * 0.1, `חציון ${good.map((r) => r.d).sort((a, b) => a - b)[good.length >> 1]} מ׳, רחוקים: ${JSON.stringify(far.map((r) => [r.i, r.cls, r.d]))}`);
  ok('תוך 2.6 שניות', slow.length === 0, `חציון ${good.map((r) => r.sec).sort((a, b) => a - b)[good.length >> 1]}`); ok('ברוב המקומות הוא מגיע בנסיעה', drove.length > good.length * 0.7, `${drove.length}/${good.length}, מחוץ למסך ${good.filter((r) => r.hid).length}`);
  ok('לא במים, לא נפגע, לא נדחף, ואני לא זזתי', !good.some((r) => r.wet || r.tilt || r.slid || r.moved), good.filter((r) => r.wet || r.tilt || r.slid || r.moved).map((r) => [r.i, r.wet, r.tilt, r.slid, r.moved, r.d]));
  }
  if (on('money')) {
  // ---------- כסף: הנזק נשאר, רכב מושבת עולה 150 ----------
  const s2 = spots[3]; const vid = (await E('ownedVehicles')).find((v) => v.id === 'sedan').vid; await A('vehicles', 'setDamage', vid, 0.5); await g.step(300); await go(s2.x, s2.z); await bring('sedan'); const d1 = (await A('vehicles', 'get', (await E('ownedVehicles')).find((v) => v.id === 'sedan').vid)).damage;
  ok('הנזק נשאר', d1 > 0.4, d1); await A('vehicles', 'despawn', (await E('ownedVehicles')).find((v) => v.id === 'sedan').vid); await go(spots[5].x, spots[5].z); await bring('sedan'); ok('גם אחרי שחזר למוסך', (await A('vehicles', 'get', (await E('ownedVehicles')).find((v) => v.id === 'sedan').vid)).damage > 0.4);
  await A('vehicles', 'setDamage', (await E('ownedVehicles')).find((v) => v.id === 'sedan').vid, 1); await g.step(30); await go(spots[7].x, spots[7].z); const m1 = await E('money'), ti = await E('takeInfo', 'sedan'); const rb = await bring('sedan'); ok('רכב מושבת: המחיר מוצג, 150, מתוקן', ti.fee === 150 && m1 - (await E('money')) === 150 && rb.ok && rb.v.damage < 0.05, [ti.fee, rb.reason]);
  await bring('sedan'); ok('כבר לידי — רק מהבהב', (await bring('sedan')).near === true);
  }
  if (on('rules')) {
  await go(spots[1].x, spots[1].z); await bring('sedan'); await bring('polo'); // מתי לא
  await g.ev(() => { const T = window.__TC3D, E = T.api('economy'), v = E.ownedVehicles().find((q) => q.id === 'sedan').vid; T.api('player').enter(v); T.stepOnly(200); }); ok('נוהג בו', /כבר נוהג/.test((await E('callCar', 'sedan')).reason || ''), (await E('callCar', 'sedan')).reason);
  const r2 = await bring('polo'); ok('מתוך רכב שעומד — השני מגיע', r2.ok, r2); await go(spots[2].x, spots[2].z);
  const hi = await A('home', 'info'); await go(hi.door.x, hi.door.z); await A('home', 'enter'); await g.step(40); const rh = await E('callCar', 'sedan'); ok('בתוך הבית: הודעה', !rh.ok && /מבנה/.test(rh.reason), rh.reason); await A('home', 'exit'); await g.step(40);
  // שלב שדורש רכב מסוים (m05 — הניידת של קול טורבו): הודעה אחת, והרכב לא מגיע; במשימה עם "רכב" סתם — שלי עובד (m0X)
  const startM = (id) => g.ev((id) => { const T = window.__TC3D, M = T.api('missions'); if (M.active() && M.abort) M.abort(); M.start(id, { force: true }); for (let i = 0; i < 40; i++) { T.stepOnly(20); const a = M.active(); if (a && !a.intro && !a.scene) break; } const a = M.active(); return a && { id: a.id, step: a.stepId, need: a.need, rule: M.carRule(null) }; }, id);
  const m5 = await startM('m05'), c5 = await E('callCar', 'sedan'); ok('שלב שדורש רכב מסוים: הודעה', m5 && !c5.ok && /בשלב הזה של המשימה/.test(c5.reason), [m5, c5.reason]);
  // משימה עם "רכב" סתם (m03): אפשר להזמין, ולא נאמר "היכנס לרכב" כשאני בשלי
  const m3 = await startM('m03'), r3 = await bring('sedan'); const in3 = await g.ev(() => { const T = window.__TC3D, v = T.api('economy').ownedVehicles().find((q) => q.id === 'sedan').vid; T.api('player').enter(v); T.stepOnly(240); const a = T.api('missions').active(); return { in: T.api('player').vehicle() === v, id: a && a.id, need: (a && a.need) || null }; });
  ok('משימה עם רכב רגיל: שלי מגיע ומתקבל', m3 && r3.ok && in3.in && in3.id === 'm03' && in3.need !== 'vehicle' && in3.need !== 'role', [m3, r3.reason, in3]);
  }
  if (on('phone')) {
  await g.ev(() => { const M = window.__TC3D.api('missions'); if (M.active()) M.abort ? M.abort() : null; }); await go(spots[4].x, spots[4].z, spots[4].h); await g.step(30);
  await A('ui', 'openPhone', 'mycar'); await g.step(4); await g.page.waitForTimeout(3500); for (let i = 0; i < 30; i++) { await g.ev(() => window.__TC3D.render()); await g.page.waitForTimeout(60); }
  const cards = await g.ev(() => [...document.querySelectorAll('.mc-card')].map((e) => [e.querySelector('b').textContent, e.querySelector('.mc-go').textContent, e.querySelector('canvas').classList.contains('ready')])); ok('הטלפון: כל הרכבים שלי בתמונות', cards.length >= 3 && cards.every((c) => c[2]), cards); await shot('phone');
  await g.page.locator('[data-id="mc_star_polo"]').click(); ok('הכוכב קובע את T', (await E('favoriteCar')) === 'polo'); await g.page.locator('[data-id="mc_polo"]').click(); await g.step(4); ok('בחירה: הטלפון נסגר והרכב בדרך', !(await g.ev(() => window.__TC3D.state().ui.open || null)) && !!(await E('callState')), await toast());
  for (let i = 0; i < 40 && (await E('callState')); i++) { await g.step(6); if (i === 9) await shot('arriving'); } await shot('arrived');
  await A('core', 'save', 'x9'); await E('starCar', null); await A('core', 'load', 'x9'); ok('המועדף נשמר', (await E('starredCar')) === 'polo');
  }
  ok('אין שגיאות', !g.errors.length, g.errors.slice(0, 3));
} catch (e) { bad++; console.log('✗ נפל', e.stack); }
await g.end(); console.log(`\n${n - bad}/${n} עברו`); process.exit(bad ? 1 : 0);
