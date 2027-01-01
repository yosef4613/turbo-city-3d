#!/usr/bin/env node
// כל הסניפים של כל הרשתות בבעלות השחקן, על המפה: כל דלת מסומנת, הקניון מסומן גם בגלל סניף אחד בתוכו, והציור נשאר קצר.
// שימוש: node tests/ui/map_owned.mjs [--shots=תיקייה] · TC3D_DIST
import fs from 'node:fs';
import { launch, open } from './lib/menus_kit.mjs';
const SHOTS = (process.argv.find((a) => a.startsWith('--shots=')) || '').slice(8); let bad = 0; const ok = (n, c, i = '') => { if (!c) bad++; console.log(`${c ? '✓' : '✗'} ${n}${i !== '' ? ' — ' + i : ''}`); };
const L = await launch();
try {
  const G = await open(L, { size: { width: 1366, height: 768 } });
  const a = await G.ev(() => {
    const T = window.__TC3D, E = T.api('economy'), U = T.api('ui'), R = T.api('render').renderer(); window.real = R.render; R.render = () => {}; E.unlock('garage'); T.emit('story:chapter', { chapter: 8 }); E.add(9e9, 'test'); T.step(2);
    const mall = () => { U.closeMap && U.closeMap(); U.openMap(); T.step(1); const m = U.places().find((p) => p.id === 'mall'); return m && [m.mine, m.sign]; }, o = { m0: mall() }; E.buyBranch ? E.buyBranch('cafe', 'mall') : E.buyBusiness('cafe', 'mall'); T.step(1); o.m1 = mall(); return o;
  });
  ok('הקניון: בלי סניף — לא מסומן; סניף אחד בתוכו — מסומן, והקניון עצמו לא שלך', a.m0 && !a.m0[1] && a.m1 && a.m1[1] === 'סניף אחד שלך' && !a.m1[0], JSON.stringify(a));
  const r = await G.ev(() => {
    const T = window.__TC3D, E = T.api('economy'), U = T.api('ui'), no = [], own = []; for (const x of E.businesses()) { if (E.buyBusiness(x.id, 'all') !== true && E.buyBusiness(x.id) !== true && !(E.businesses().find((b) => b.id === x.id) || {}).full) no.push(x.id); }
    for (const x of E.businesses()) if (x.owned) for (const q of E.branches(x.id)) if (q.mine) own.push({ ...q, id2: x.id }); T.step(1); U.closeMap && U.closeMap(); const t0 = performance.now(); U.openMap(); const ms = performance.now() - t0; T.step(1);
    const M = U.places().filter((p) => p.mine || p.sign), out = own.filter((q) => q.bid !== 'mall'), at = { terminal: 'terminal', farm: 'farm', safari: 'safari', balloons: 'sky_field', trawler: 'net_pier' }, by = (q) => { const w = at[q.id2] ? q.id2 : E.asset(q.id2).walkin; return w && M.some((m) => m.ref === w || m.id === at[w]); }, miss = out.filter((q) => !M.some((m) => Math.hypot(m.x - q.x, m.z - q.z) < 4) && !by(q)); /* walkin — הסימון על המבנה שנכנסים דרכו */ return { no, own: own.length, street: out.length, marks: M.length, miss: miss.map((q) => q.bid), ms: Math.round(ms), mall: M.find((m) => m.id === 'mall')?.sign };
  });
  const pk = await G.ev(() => { const T = window.__TC3D, F = T.api('city').funpark(), U = T.api('ui'), see = () => { U.closeMap && U.closeMap(); U.openMap(); T.step(1); const m = U.places().find((p) => p.id === 'funpark'); return m && [m.sign, m.outdoor]; }, a = see(); F.manage.buyPark(); T.step(1); return { a, b: see(), own: F.own('park') }; });
  ok('פארק הטיילת: מקום פתוח ברשימה, ומסומן "שלך" רק אחרי הקנייה', pk.a && !pk.a[0] && pk.a[1] && pk.own && pk.b[0] === 'שלך', JSON.stringify(pk));
  ok('כל הסניפים נקנו', !r.no.length && r.own > 500, `${r.own} סניפים, ${r.street} מהם ברחוב ${r.no.join()}`); ok('לכל סניף ברחוב יש סימון במפה, וגם לקניון', !r.miss.length && r.mall === 'שלך', JSON.stringify(r));
  for (const [n, x, z, s, min] of [['far', 2000, 2000, 0.17, 450], ['mid', 2050, 1700, 0.6, 200], ['near', 1440, 1880, 1.5, 20]]) {
    await G.ev((v) => window.__TC3D.api('ui').mapView(...v), [x, z, s]); const t = Date.now(); let q; do { q = await G.ev(() => { window.__TC3D.step(1); return window.__TC3D.api('ui').mapTiles(); }); await G.wait(15); } while (Date.now() - t < 30000 && !(q.usable && q.miss === 0 && q.sprites >= 14));
    const d = []; for (let i = 0; i < 15; i++) d.push(await G.ev((v) => { window.__TC3D.api('ui').mapView(...v); window.__TC3D.step(1); return window.__TC3D.api('ui').mapTiles().drawMs; }, [x + i, z, s])); d.sort((p, k) => p - k);
    ok(`${n}: הסימונים בתצוגה, והציור עד 8 מ"ש`, q.owned >= min && d[7] < 8, `${q.owned} סימונים · חציון ${d[7]} · מרבי ${d[14]}`); if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await G.page.screenshot({ path: `${SHOTS}/owned_${n}.jpg`, type: 'jpeg', quality: 86 }); }
  }
  ok('אין שגיאות', !G.errors.length, G.errors.slice(0, 3).join(' | '));
} catch (e) { ok('הבדיקה רצה עד הסוף', false, String(e.stack || e).slice(0, 400)); }
await L.close(); console.log(bad ? `נכשלו ${bad}` : 'הכול עבר.'); process.exit(bad ? 1 : 0);
