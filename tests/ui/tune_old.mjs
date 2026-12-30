#!/usr/bin/env node
// שמירה של גרסה 3 עם חישוקים וגג צבוע (economy/style.js) במסך השדרוגים של היום: הם עוברים אליו, מצולמים, נשמרים, ואפשר להוריד אותם.
//   TC3D_DIST=<בנייה> node tests/ui/tune_old.mjs
import { launch, open } from './lib/menus_kit.mjs';
let bad = 0; const J = JSON.stringify, ok = (n, c, i = '') => { if (!c) bad++; console.log(`${c ? '✓' : '✗'} ${n}${i !== '' ? ' — ' + i : ''}`); };
const L = await launch();
try {
  const G = await open(L, { q: '&persist' }), ev = G.ev;
  await ev(() => {
    window.look = () => { const T = window.__TC3D, V = T.api('vehicles'), P = T.api('player'), v = P.vehicle() || P.lastVehicle(), s = V.saveState(v); let w = 0; V.object3d(v).traverse((o) => { const U = o.material && o.material.userData && o.material.userData.U; if (U && U.uRoof) w = Math.max(w, U.uRoof.value.w); }); return { v, c: s.custom || null, rim: s.rim, roof: s.roof, w: +w.toFixed(2) }; };
    window.old = () => { const T = window.__TC3D, P = T.api('player'); T.api('vehicles').setStyle(P.vehicle(), { rim: 'chrome', roof: '#d3a02c' }); T.stepOnly(90); };
  });
  const v = await ev(() => { const T = window.__TC3D, E = T.api('economy'), P = T.api('player'); E.unlock('garage'); E.add(50000, 'test'); if (!E.ownedVehicles().some((q) => q.id === 'sedan')) E.buyVehicle('sedan'); if (P.vehicle()) { P.exit(true); T.stepOnly(60); } const id = E.takeOut ? E.takeOut('sedan') : null; T.stepOnly(30); const q = E.ownedVehicles().find((x) => x.id === 'sedan'); const vid = (q && q.vid) || (typeof id === 'string' ? id : null); if (vid) P.enter(vid, true); T.stepOnly(60); return { vid, me: P.vehicle(), own: E.ownedId(P.vehicle()) }; });
  ok('יושב ברכב שלי', v.own === 'sedan', J(v));
  await ev(() => window.old()); let r = await ev(() => window.look());
  ok('דיסק הכרום והגג הצבוע עברו למסך השדרוגים', r.c && r.c.rim === 'disc' && r.c.roofC === '#d3a02c' && !r.rim && !r.roof, J(r)); ok('הגג באמת צבוע', r.w > 0.8, r.w);
  // שמירה של גרסה 3: economy.style, בלי economy.tune
  r = await ev(() => { const T = window.__TC3D; T.save('v3'); const K = 'tc3d.save.v3'; if (!localStorage[K]) return { saved: null }; const D = JSON.parse(localStorage[K]), e = D.systems.economy; delete e.tune; e.style = { sedan: { rim: 'multi', roof: '#1f5a3a' } }; if (D.systems.player.car) delete D.systems.player.car.custom; localStorage[K] = JSON.stringify(D); T.load('v3'); T.stepOnly(150); return { ...window.look(), own: T.api('economy').ownedId(T.api('player').vehicle()) }; });
  ok('טעינת שמירה של גרסה 3: רשת וגג ירוק', r.c && r.c.rim === 'mesh' && r.c.roofC === '#1f5a3a' && r.w > 0.8, J(r));
  await ev(() => { const T = window.__TC3D, g = T.api('world').poi('garage_turbo'); T.api('vehicles').teleport(T.api('player').vehicle(), { x: g.x, z: g.z, heading: 0 }); T.stepOnly(60); }); const q = await ev(() => { const E = window.__TC3D.api('economy'), a = E.tuneQuote({ roof: null }), b = E.tuneQuote({ rim: 'mesh', rimC: 'silver' }); return { a: a && a.lines, ar: a && a.reason, b: b && b.lines }; });
  ok('הגג הצבוע יורד בחינם, והחישוק נחשב מותקן', q.a && q.a.length === 1 && q.a[0].price === 0 && q.b.length === 0, J(q));
  await ev(() => { window.__TC3D.api('economy').buyTune({ roof: null, rim: null }); window.__TC3D.stepOnly(90); }); r = await ev(() => window.look()); ok('אחרי ההורדה — הרכב של המפעל, והישן לא חוזר', !(r.c && (r.c.rim || r.c.roofC)) && !r.rim && !r.roof && r.w === 0, J(r));
  ok('אין שגיאות', !G.errors.length, G.errors.slice(0, 3).join(' ; '));
} catch (e) { ok('הבדיקה רצה עד הסוף', false, String(e.stack || e).slice(0, 500)); }
await L.close(); console.log(bad ? `נכשלו ${bad}` : 'הכול עבר.'); process.exit(bad ? 1 : 0);
