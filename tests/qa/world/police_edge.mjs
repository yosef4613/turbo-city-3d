// ביקורת: מקרי קצה של מעצר ומרדף. שימוש: node tests/qa/world/police_edge.mjs foot car boat phone menu door load loadrel siren midnight
import { start } from './lib.mjs';
const A = process.argv.slice(2);
const g = await start({ query: 'nosave&tod=13&seed=1', view: [960, 540] });
const R = (n, o) => console.log(n + ': ' + JSON.stringify(o));
await g.step(60);
await g.ev(() => {
  const T = window.__TC3D; window.__toasts = [];
  const api = T.api('ui');
  new MutationObserver((ms) => { for (const m of ms) for (const n of m.addedNodes) { const s = (n.textContent || '').trim(); if (s && s.length < 200 && n.nodeType === 1 && /toast|banner/i.test(n.className + (n.parentNode && n.parentNode.className) + (n.id || ''))) window.__toasts.push(s); } }).observe(document.body, { childList: true, subtree: true });
  window.__E = {
    st() { const s = T.state(), v = s.player.vehicle && T.api('vehicles').get(s.player.vehicle); return { w: s.police.wanted, rel: s.police.releasing, bust: s.police.bust, seen: s.police.seen, u: s.police.list.map((q) => q.role[0] + Math.round(Math.hypot(q.x - s.player.x, q.z - s.player.z))).join(' '), mode: s.player.mode, x: Math.round(s.player.x), z: Math.round(s.player.z), ctl: T.api('player').controlEnabled(), money: T.api('economy').money(), dmg: v ? +(v.damage || 0).toFixed(2) : null, tod: s.tod, day: s.day, paused: s.paused }; },
    place(mode, p, car) { const P = T.api('player'), V = T.api('vehicles'); if (P.mode() === 'drive') { P.exit(); T.stepOnly(150); } T.api('police').clear('test'); P.teleport(p.x, p.z, p.heading || 0); T.stepOnly(300); if (mode !== 'foot') { const id = V.spawn(car || 'sedan', p, { driver: 'none' }); P.enter(id); T.stepOnly(200); } },
    until(fn, sec) { let t = 0; while (t < sec) { T.stepOnly(6); t += 0.1; if (fn(T.state())) return +t.toFixed(1); } return null; },
    road(poi) { const p = T.api('world').poi(poi); const r = T.api('city').nearestRoad(p.x, p.z); return { x: r.x, z: r.z, heading: r.heading || 0 }; },
  };
});
const st = () => g.ev(() => window.__E.st());
const bustAt = (sec = 60) => g.ev((s) => window.__E.until((q) => q.police.releasing || q.police.wanted === 0, s), sec);
const toasts = () => g.ev(() => window.__toasts.splice(0));
async function after(name) {
  R(name + ' — רגע המעצר', await st()); await g.shot('edge_' + name + '_bust');
  await g.step(150); await g.shot('edge_' + name + '_after');
  const a = await st(); await g.hold('KeyW', 120); const b = await st();
  R(name + ' — אחרי', a); console.log('  זז עם W: ' + Math.round(Math.hypot(b.x - a.x, b.z - a.z)) + " מ' · הודעות: " + JSON.stringify(await toasts()));
}
const S = {
  async foot() { await g.ev(() => { window.__E.place('foot', window.__E.road('city_square')); window.__TC3D.api('police').setWanted(1, 'test'); }); R('ברגל: זמן למעצר', await bustAt()); await after('foot'); },
  async car() { await g.ev(() => { window.__E.place('car', window.__E.road('city_square')); window.__TC3D.api('police').setWanted(3, 'test'); }); R('ברכב עומד ★3: זמן', await bustAt()); await after('car'); },
  async boat() {
    const b = await g.ev(() => { const T = window.__TC3D, W = T.api('world'); const all = T.api('vehicles').list().filter((v) => /boat|yacht/.test(v.type)).slice(0, 6).map((v) => [v.type, Math.round(v.x), Math.round(v.z)]);
      // מים ליד כביש: הנקודה הראשונה על רשת שרחוקה 25–45 מ' מכביש
      let best = null; for (let x = 100; x < 3950 && !best; x += 20) for (let z = 100; z < 3950; z += 20) { if (!W.isWater(x, z) || ![[15, 0], [-15, 0], [0, 15], [0, -15]].every(([a, c]) => W.isWater(x + a, z + c))) continue; const r = T.api('city').nearestRoad(x, z); const d = r && Math.hypot(r.x - x, r.z - z); if (d > 18 && d < 30) { best = { x, z, heading: 0, d }; break; } } return { all, best }; });
    R('סירות', b);
    await g.ev((p) => { window.__E.place('boat', p, 'motorboat'); window.__TC3D.api('police').setWanted(3, 'test'); }, b.best);
    for (let i = 0; i < 4; i++) { const t = await bustAt(15); R('בסירה עומדת ליד החוף', { t, ...(await st()) }); if (i === 1) await g.shot('edge_boat_wait'); if (t != null) break; }
    if ((await st()).rel) await after('boat');
  },
  async phone() { await S.phonedrive(); await g.ev(() => { window.__E.place('car', window.__E.road('city_square')); window.__TC3D.api('police').setWanted(2, 'test'); }); await g.step(600); await g.tap('KeyP', 20); R('טלפון פתוח', { open: await g.ev(() => window.__TC3D.api('ui').isOpen()), ...(await st()) }); await g.shot('edge_phone_open'); R('זמן', await bustAt()); await after('phone'); R('הטלפון', await g.ev(() => window.__TC3D.api('ui').isOpen())); await g.ev(() => window.__TC3D.api('ui').closePhone()); },
  async phonedrive() { await g.ev(() => { window.__E.place('car', window.__E.road('city_square')); }); await g.tap('KeyP', 40); const a = await st(); await g.hold('KeyW', 120); const b = await st(); R('נהיגה עם טלפון פתוח (בלי מעצר)', { open: await g.ev(() => window.__TC3D.api('ui').isOpen()), m: Math.hypot(b.x - a.x, b.z - a.z) }); await g.tap('KeyP', 40); },
  async menu() { await g.ev(() => { window.__E.place('car', window.__E.road('garage_turbo')); }); const p = await g.ev(() => window.__TC3D.api('world').poi('garage_turbo')); await g.ev((p) => { window.__TC3D.api('player').teleport(p.x, p.z, 0); window.__TC3D.api('police').setWanted(2, 'test'); }, p); await g.step(60); await g.tap('KeyF', 30); await g.shot('edge_menu_open'); R('תפריט המוסך במרדף', { open: await g.ev(() => window.__TC3D.api('ui').isOpen()), ...(await st()) }); R('זמן', await bustAt(45)); await after('menu'); await g.shot('edge_menu_end'); R('פתוח?', await g.ev(() => window.__TC3D.api('ui').isOpen())); await g.tap('Escape', 20); },
  async door() { // F בדלת הבית בזמן שהמסך כהה אחרי מעצר
    const d = await g.ev(() => { const T = window.__TC3D; const p = T.api('home').poi(); window.__E.place('foot', p); T.api('police').setWanted(1, 'test'); return p; });
    R('ליד הבית: זמן', await bustAt(70)); await g.step(6); const e = await g.ev(() => { try { return window.__TC3D.api('home').enter(); } catch (x) { return String(x); } }); await g.step(200); R('נכנס בזמן מעצר?', { d: d && d.id, e, inside: await g.ev(() => window.__TC3D.api('home').inside()), ...(await st()) }); await g.shot('edge_door'); await g.ev(() => window.__TC3D.api('home').exit()); await g.step(120); R('אחרי יציאה', await st()); },
  async load() { await g.ev(() => { window.__E.place('car', window.__E.road('mall')); window.__TC3D.save('t'); window.__E.place('car', window.__E.road('city_square')); window.__TC3D.api('police').setWanted(4, 'test'); }); await g.step(420); R('לפני טעינה', await st()); await g.ev(() => window.__TC3D.load('t')); await g.step(30); R('אחרי טעינה', await st()); await g.shot('edge_load'); await g.step(300); R('5 שנ\' אחרי', await st()); },
  async loadrel() { await g.ev(() => { window.__E.place('car', window.__E.road('mall')); window.__TC3D.save('t'); window.__E.place('foot', window.__E.road('city_square')); window.__TC3D.api('police').setWanted(1, 'test'); }); await bustAt(); await g.step(12); await g.ev(() => window.__TC3D.load('t')); await g.step(10); R('טעינה באמצע המסך הכהה', await st()); await g.step(200); R('אחרי', await st()); await g.shot('edge_loadrel'); },
  async siren() { await g.ev(() => { window.__E.place('car', window.__E.road('city_square')); window.__TC3D.api('police').setWanted(4, 'test'); }); await g.step(480); const sir = () => g.ev(() => { const T = window.__TC3D; return T.state().police.list.map((u) => { const v = T.api('vehicles').get(u.vid), t = T.api('vehicles').telemetry(u.vid) || {}; return [u.role, v && v.siren != null ? v.siren : t.siren]; }); }); R('במרדף', await sir()); await g.ev(() => window.__TC3D.api('police').clear('test')); await g.step(30); R('חצי שנ\' אחרי', { s: await sir(), ...(await st()) }); await g.shot('edge_siren_after'); await g.step(900); R('15 שנ\' אחרי', { s: await sir(), h: await g.ev(() => window.__TC3D.state().police.heli) }); console.log(JSON.stringify(await toasts())); },
  async midnight() { await g.ev(() => { window.__E.place('car', window.__E.road('city_square')); window.__TC3D.setTime(23.98); window.__TC3D.api('police').setWanted(2, 'test'); }); const a = await st(); await g.hold('KeyW', 60); await g.step(600); R('חצות', [a, await st()]); },
};
try { for (const k of A) { try { await S[k](); } catch (e) { console.log(k, 'נפל:', e.message.slice(0, 300)); } } } finally { if (g.errors.length) console.log('שגיאות', g.errors.slice(0, 5)); await g.end(); }
