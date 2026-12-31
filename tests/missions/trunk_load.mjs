#!/usr/bin/env node
// תא המטען בהעמסה אמיתית (r8-trunk): בכל אחד מששת סוגי המרכב — שלושה שקים (m21) נכנסים ויוצאים, במקש. המכסה נפתח כשמתקרבים, נשאר
// פתוח בין שק לשק, נסגר אחרי האחרון, כשמתרחקים 6 מ' וכשנכנסים לנהוג; השקים על הרצפה, בתוך התא. ועוד: קיר מאחור, וטעינה באמצע ההעמסה.
// שימוש: node tests/missions/trunk_load.mjs --dist=<בנייה> [--only=sedan,truck] [--shots=<תיקייה>]
import { openGame } from './human/human.mjs'; import { mkdirSync } from 'node:fs';
const arg = (k, d) => (process.argv.find((a) => a.startsWith('--' + k + '=')) || '').split('=')[1] || d, shots = arg('shots');
const TYPES = arg('only', 'sedan,suv,jeep,cargovan,workpickup,truck').split(','); if (shots) mkdirSync(shots, { recursive: true });
let h = null; const boot = async () => { if (h) { await h.ev(() => window.__U.fresh()); return; } h = await openGame({ dist: arg('dist', process.env.TC3D_DIST || 'dist'), quiet: true, params: '&flow&nosave&nomenu' }); if (shots) await h.page.setViewportSize({ width: 960, height: 540 }); await setup(); }; let bad = 0; 
const ok = (n, c, i = '') => { if (!c) bad++; console.log(`${c ? '✓' : '✗'} ${n}${i !== '' ? ' — ' + i : ''}`); };
const setup = () => h.ev(() => {
  const T = window.__TC3D, P = T.api('player'), V = T.api('vehicles'), M = T.api('missions');
  T.api('traffic').setDensity(0); if (M.active()) M.abort(); M._doneForTest(Array.from({ length: 20 }, (_, i) => 'm' + String(i + 1).padStart(2, '0')));
  T.save('trunk0');
  window.__U = {
    fresh() { if (M.active()) M.abort(); T.load('trunk0'); T.simOnly(40); T.api('traffic').setDensity(0); },
    sit() { for (let i = 0; i < 26; i++) T.simOnly(10); },
    at(v, r, b) { const q = V.get(v), c = Math.cos(q.heading), s = Math.sin(q.heading); return { x: q.x + c * r - s * b, z: q.z + s * r + c * b }; },
    go(p, f) { P.teleport(p.x, p.z, f ? Math.atan2(f.x - p.x, -(f.z - p.z)) : 0); T.simOnly(3); },
    // קבוצות שהיו ברכב מההתחלה (קישוטים של המונית הישנה) אינן מטען
    items(v) { const U0 = (v) => window.__U.own && window.__U.own[v]; const o = V.object3d(v), t = V.trunkOf(v), l = []; for (const g of o.children) if (g.type === 'Group' && g.userData.lay == null && g.children.length && !(U0(v) || []).includes(g.uuid)) { const q = g.position; l.push([q.x, q.y, q.z].map((n) => +n.toFixed(2)).concat(Math.abs(q.x) < t.hw + 0.02 && q.y > t.floor - 0.02 && q.y < Math.min(t.top, 3) && q.z > t.z0 - 0.02 && q.z < t.z1 + 0.02)); } return l; },
    s() { const a = M.active(), c = window.__U.car; return { ph: a && a.phase, i: a && a.index, k: +V.trunkAt(c).toFixed(2), tg: a && a.target, items: window.__U.items(c) }; },
  };
});
const S = () => h.ev(() => window.__U.s()), wait = (n) => h.ev((n) => { window.__TC3D.simOnly(n); }, n), F = async () => { await h.tap('action'); await wait(4); };
// ליד התא: מאחור, או מקדימה כשהמנוע מאחור (spec.frunk)
const rear = (b = 1.0) => h.ev((b) => { const U = window.__U, T = window.__TC3D, q = T.api('vehicles').spec(T.api('vehicles').get(U.car).type), k = q.frunk ? -1 : 1; U.go(U.at(U.car, 0, k * (q.len / 2 + b)), U.at(U.car, 0, 0)); }, b);
const frames = () => h.ev(() => { for (let i = 0; i < 26; i++) window.__TC3D.stepOnly(1); }); // ההחלקה לתא — לפי פריימים, בלי ציור
const near = (p) => h.ev((p) => window.__U.go({ x: p.x + 0.9, z: p.z + 0.9 }, p), p);
const shot = async (name) => { if (!shots) return; await h.ev(() => { const T = window.__TC3D; T.step(2); }); await h.page.screenshot({ path: `${shots}/${name}.jpg`, type: 'jpeg', quality: 78 }); };
let tA = 0;
for (const type of TYPES) {
  const t0 = Date.now(), n0 = bad, log = []; await boot();
  const say = (n, c, i) => { if (!c) { bad++; log.push(n + (i !== undefined ? ` (${i})` : '')); } };
  const kind = await h.ev((type) => {
    const T = window.__TC3D, P = T.api('player'), V = T.api('vehicles'), M = T.api('missions'), U = window.__U, f = T.api('world').poi('fire_station');
    if (M.active()) { M.abort(); T.simOnly(120); } if (P.vehicle()) P.exit(true); if (U.car && V.get(U.car)) V.despawn(U.car);
    P.teleport(f.x, f.z, 0); T.simOnly(4); const p0 = P.position(); M.start('m21', { force: true, cut: true, from: 1, pose: { x: p0.x, z: p0.z, heading: 0 } }); T.simOnly(20);
    // רכב על הכביש שליד התחנה, במקום פנוי; יוסף "הגיע" איתו
    const p = P.position(), E = T.api('world').nearestRoad ? T.api('world').nearestRoad(p.x, p.z) : null, r = E ? { x: E.x, z: E.z, h: E.heading || 0 } : { x: p.x + 9, z: p.z, h: 0 };
    U.car = V.spawn(type, { x: r.x, z: r.z, heading: r.h }, { driver: 'none' }); T.simOnly(20); P.enter(U.car); for (let i = 0; i < 26; i++) T.simOnly(10); P.exit(true); T.simOnly(10);
    U.own = { [U.car]: V.object3d(U.car).children.filter((g) => g.type === 'Group').map((g) => g.uuid) }; U.sack = P.position(); return V.trunkOf(U.car).kind;
  }, type);
  let s = await S(); say('שלב ההרמה', s.ph === 'pick', s.ph);
  for (let i = 0; i < 3; i++) {
    const p = await h.ev(() => { const R = []; window.__TC3D.api('render').scene().traverse((o) => { if (o.name === 'real-actions') for (const g of o.children) if (g.type === 'Group' && g.visible && g.children.length && g.position.y > -40) R.push({ x: g.position.x, z: g.position.z }); }); const a = window.__TC3D.api('missions').active(); return (a.target && { x: a.target.x, z: a.target.z }) || R.pop(); });
    await near(p); await F(); s = await S(); say(`שק ${i + 1} ביד`, s.ph === 'load', s.ph);
    if (!i) { await rear(1.6); await wait(18); const m = (await S()).k; say('נפתח בהדרגה', m > 0.1 && m < 1, m); await wait(40); } else { await rear(1.6); await wait(38); }
    s = await S(); say('פתוח לפני ההעמסה', s.k > 0.95, s.k); if (i === 1) await shot(`${type}_load`);
    await F(); await frames(); s = await S(); say('השקים בתא', s.items.length === i + 1 && s.items.every((q) => q[3]), JSON.stringify(s.items));
    if (i === 0) { await wait(60); s = await S(); say('נשאר פתוח בין שק לשק', s.k > 0.95, s.k); await rear(8); await wait(60); s = await S(); say('נסגר במרחק', s.k === 0, s.k + ' ' + (await h.ev(() => { const T = window.__TC3D, U = window.__U, q = U.at(U.car, 0, 2.4), p = T.api('player').position(); return Math.hypot(p.x - q.x, p.z - q.z).toFixed(1) + ' ' + p.mode; }))); }
  }
  await wait(76); s = await S(); say('נסגר אחרי האחרון', s.ph === 'drop' && s.k === 0, s.ph + ' ' + s.k);
  await h.ev(() => { const T = window.__TC3D, P = T.api('player'), V = T.api('vehicles'), U = window.__U, m = (P.enter(U.car), U.sit(), T.api('missions').active().target); V.teleport(U.car, { x: m.x, z: m.z, heading: V.get(U.car).heading }); T.simOnly(90); });
  s = await S(); say('הגיעו לפריקה', s.ph === 'unload', JSON.stringify(await h.ev(() => { const T = window.__TC3D, P = T.api('player'), a = T.api('missions').active(); return [a.phase, a.objective, a.target, P.mode && P.mode(), P.position(), P.vehicle(), window.__U.car, T.api('ui').isOpen && T.api('ui').isOpen()]; }))); await h.ev(() => { window.__TC3D.api('player').exit(true); window.__TC3D.simOnly(5); });
  for (let i = 0; i < 3; i++) {
    await rear(1.6); await wait(38); s = await S(); say('פתוח לפריקה', s.k > 0.95, s.k); if (!i) await shot(`${type}_unload`);
    await F(); s = await S(); say(`שק ${i + 1} יצא`, s.ph === 'place' && s.items.length === 2 - i, s.ph + ' ' + s.items.length);
    if (i === 2) { await wait(80); const e = await S(); say('נסגר אחרי שהאחרון יצא', e.k === 0, e.k); }
    if (s.tg) await h.ev((p) => window.__U.go(p, null), { x: s.tg.x, z: s.tg.z }); await F();
  }
  s = await S(); say('הכול הונח', s.i !== 1 || s.ph !== 'place', s.i + ' ' + s.ph);
  // נכנסים לנהוג עם מכסה פתוח: נסגר מיד
  const d = await h.ev(() => { const T = window.__TC3D, V = T.api('vehicles'), U = window.__U, P = T.api('player'); for (let i = 0; i < 50; i++) { const q = V.spec(V.get(U.car).type); if (i === 0) U.go(U.at(U.car, 0, (q.frunk ? -1 : 1) * (q.len / 2 + 1))); V.openTrunk(U.car); T.simOnly(1); } const a = V.trunkAt(U.car); P.enter(U.car); T.simOnly(16); for (let i = 0; i < 260 && P.position().mode !== 'drive' && !(P.mode && P.mode() === 'drive'); i++) T.simOnly(1); return [a, V.trunkAt(U.car)]; });
  say('נוסעים — סגור', d[0] > 0.95 && d[1] === 0, d.join(' → '));
  say('קונסול נקי', !h.errors.length, h.errors.slice(0, 2).join(' | '));
  console.log(`${bad === n0 ? '✓' : '✗'} ${type} (${kind}) · 3 שקים פנימה והחוצה, ${((Date.now() - t0) / 1000).toFixed(0)} שנ'${log.length ? ' — ' + log.join(' ; ') : ''}`);
}
{ // שמירה וטעינה באמצע ההעמסה: השק שבתא נשאר על הרצפה, והמכסה נפתח שוב כשחוזרים עם הבא
  const r = await h.ev(async () => {
    const T = window.__TC3D, P = T.api('player'), V = T.api('vehicles'), M = T.api('missions'), U = window.__U, f = T.api('world').poi('fire_station'), fr = () => { for (let i = 0; i < 26; i++) T.stepOnly(1); };
    U.fresh(); if (P.vehicle()) P.exit(true); P.teleport(f.x, f.z, 0); T.simOnly(4); M.start('m21', { force: true, cut: true, from: 1, pose: { x: f.x, z: f.z, heading: 0 } }); T.simOnly(20);
    const p = P.position(), E = T.api('world').nearestRoad(p.x, p.z); U.car = V.spawn('suv', { x: E.x, z: E.z, heading: E.heading || 0 }, { driver: 'none' }); T.simOnly(20); P.enter(U.car); U.sit(); P.exit(true); T.simOnly(10);
    U.pick = () => { const a = M.active(); if (a.target) U.go({ x: a.target.x + 0.9, z: a.target.z + 0.9 }, a.target); }; U.pick(); return M.active().phase;
  });
  await F(); await rear(1.6); await wait(40); await F(); await frames(); const a = await S();
  const b = await h.ev(() => { const T = window.__TC3D, P = T.api('player'), M = T.api('missions'); T.save('trunk1'); T.load('trunk1'); for (let i = 0; i < 40 && !M.active(); i++) T.simOnly(15); if (!M.active()) M.start('m21', { force: true, cut: true }); T.simOnly(60); const v = P.lastVehicle && P.lastVehicle(); if (v) window.__U.car = v; const c = T.api('vehicles').get(window.__U.car); return { car: !!c, s: c && window.__U.s() }; });
  const n = b.s ? b.s.items.filter((q) => q[3]).length : -1; let k = -1;
  if (b.car) { for (let i = 0; i < 6 && (await S()).ph !== 'load'; i++) { await h.ev(() => window.__U.pick()); await F(); await wait(20); } await rear(1.6); await wait(45); k = (await S()).k; }
  ok('שמירה וטעינה באמצע ההעמסה', a.items.length === 1 && n === 1 && k > 0.95, JSON.stringify([a.items, b.s && b.s.items, k]));
}
{ // רכב אחר צמוד מאחור: נפתח רק עד אליו
  const r = await h.ev(() => { const T = window.__TC3D, V = T.api('vehicles'), M = T.api('missions'), U = window.__U, P = T.api('player'); P.exit(true); V.closeTrunk(U.car, 0.01); U.go(U.at(U.car, 0, 12)); T.simOnly(90); const t = V.trunkOf(U.car); return { min: V.openTrunk(U.car, { free: 0.02 }), kind: t.kind }; });
  ok('קיר צמוד: המכסה לא נפתח דרכו', r.kind === 'roll' || r.min === 0, JSON.stringify(r));
}
await h.close(); console.log(bad ? `נכשלו ${bad}` : 'הכול עבר'); process.exit(bad ? 1 : 0);
