#!/usr/bin/env node
// 12 המקומות של r8-rooms: נכנסים בהליכה, ומשחקים את הפעולה הראשית עד הסוף (לא רק מפעילים). עם ‎--shots — צילום מבחוץ, מבפנים ותוך כדי הפעולה.
//   TC3D_DIST=<בנייה> node tests/city/rooms_made.mjs [bakery library …] [--shots תיקייה] [--out — רק צילום מבחוץ]
import { open } from './places23_lib.mjs';
const only = process.argv.slice(2).filter((a, i, A) => !a.startsWith('--') && A[i - 1] !== '--shots');
const { ok, ev, shot: snap, done } = await open(), shot = async (n) => { await new Promise((r) => setTimeout(r, 260)); await snap(n); }; // רגע לדפים ולמעברים שעולים בזמן אמת
await ev(() => {
  const H = window.__H, T = H.T;
  // הולכים לפעולה (המסך הקרוב ביותר) ולוחצים F; near — מה שהמשחק הציע שם
  H.go = (id, si = 0) => { const a = H.RM.actions().find((q) => q.id === id); if (!a) return 'אין פעולה ' + id; H.RM.walkTo(a.x, a.z, 0, a.si ?? a.storey ?? si); T.stepOnly(3); const near = H.RM.near(); T.input.tap('action'); T.stepOnly(3); return near; };
  H.shut = () => { const R = H.R(); if (R && R.closeSheet) R.closeSheet(); T.stepOnly(2); };
  // בחירה בתפריט; במסך הקנייה הלחיצה הראשונה רק מסמנת, והשנייה קונה
  H.buy = (i) => { const m0 = H.RM.menu(), t = H.pick(i); if (m0 && H.RM.menu() && H.RM.menu().title === m0.title) H.pick(i); return t; };
  H.mem = (id) => H.RM.mem(id);
  // מבחוץ: ברחוב, 13 מ' מהדלת, המצלמה מאחורי יוסף
  H.outside = (id, far = 13, side = 0) => { const d = H.RM.places().find((p) => p.id === id).doors[0], P = T.api('player'); if (P.mode() === 'drive') P.exit(); P.teleport(d.x + d.out[0] * far - d.out[1] * side, d.z + d.out[1] * far + d.out[0] * side, d.heading + (side ? Math.atan2(side, far) * -1 : 0)); T.step(40); };
});
const PLAY = {
  bakery: async () => {
    const r = await ev(() => { const H = window.__H, L = []; L.push(H.go('dough')); H.s(60); return L; }); await shot('bakery_knead'); ok('לשים', r[0] === 'dough', r);
    const q = await ev(() => { const H = window.__H, L = []; H.s(260); L.push(H.go('dough')); H.s(260); L.push(H.go('dough')); H.s(300); L.push(H.go('oven')); H.s(90); return { L, step: H.R().bk.step }; }); await shot('bakery_oven'); ok('מגלגלים, קולעים ומכניסים לתנור', q.L.join() === 'dough,dough,oven', q);
    const z = await ev(() => { const H = window.__H; H.s(620); const s = H.R().bk.step, n = H.go('oven'); H.s(330); return { s, n, end: H.R().bk.step, loaves: H.mem('bakery').loaves }; }); await shot('bakery_done'); ok('מחכים, ומוציאים חלה', z.s === 5 && z.n === 'oven' && z.end === 6 && z.loaves === 1, z);
    const w = await ev(() => { const H = window.__H, m = H.money(), n = H.go('take'), t = H.pick(0); return { n, t, d: H.money() - m, step: H.R().bk.step }; }); ok('מוכרים אותה ב-18', w.d === 18 && w.step === 0, w);
  },
  printhouse: async () => {
    const r = await ev(() => { const H = window.__H; H.T.api('economy').add(200, 'test'); const m = H.money(), n = H.go('print'); H.buy(1); H.s(10); H.buy(1); const d = H.money() - m; H.s(210); return { n, d }; }); await shot('printhouse_print'); ok('בוחרים מילים וצבע, משלמים 30', r.n === 'print' && r.d === -30, r);
    const q = await ev(() => { const H = window.__H; H.s(260); const sheet = !!H.R()._sheet; H.shut(); return { sheet, sign: H.mem('printhouse').sign, job: H.R().pr.job, saved: H.RM.save().printhouse.sign }; }); ok('השלט נדפס ונשמר', q.sheet && q.sign && q.sign.pal === 1 && !q.job && q.saved, q);
    await ev(() => { window.__H.go('letter'); window.__H.s(70); }); await shot('printhouse_letter'); await ev(() => { window.__H.s(200); window.__H.shut(); }); ok('כרטיס מהמכבש', (await ev(() => window.__H.mem('printhouse').cards)) === 1);
  },
  library: async () => {
    const wrong = await ev(() => { const H = window.__H, n = H.go('quest'); H.go('shelf3'); H.s(200); return { n, held: H.R().lb.held }; }); ok('מדף לא נכון: הספר נשאר ביד', wrong.n === 'quest' && wrong.held, wrong);
    const r = await ev(() => { const H = window.__H; H.go('shelf0'); H.s(100); return H.R().lb.n; }); await shot('library_ladder'); void r;
    const q = await ev(() => { const H = window.__H, m = H.money(), L = []; H.s(260); for (let i = 1; i < 5; i++) { L.push(H.go('quest')); L.push(H.go('shelf' + i)); H.s(420); } const n = H.go('quest'); H.s(4); const card = !!H.R()._sheet; return { L, n, card, found: H.mem('library').found }; }); await shot('library_card'); ok('חמישה ספרים חזרו, וכרטיס מוזהב', q.found === 5 && q.card, q);
    await ev(() => { window.__H.shut(); window.__H.go('tale'); window.__H.s(80); }); await shot('library_tale');
  },
  busstation: async () => {
    const r = await ev(() => { const H = window.__H, m = H.money(), n = H.go('ticket'), menu = H.RM.menu(); H.buy(2); H.s(4); return { n, k: menu && menu.options.length, d: H.money() - m, to: H.mem('busstation').to }; }); ok('קונים כרטיס ב-6', r.n === 'ticket' && r.k >= 6 && r.d === -6 && !!r.to, r);
    await ev(() => { window.__H.go('dig'); window.__H.s(20); }); await shot('busstation_lost');
    const q = await ev(() => { const H = window.__H, T = H.T, n = H.go('board'); H.s(125); return { n, go: !!H.R().bs.go }; }); await shot('busstation_go'); ok('עולים, והאוטובוס זז', q.n === 'board' && q.go, q);
    const z = await ev(() => { const H = window.__H, T = H.T; H.s(160); const p = T.api('player').position(); return { st: H.RM.state(), p: [Math.round(p.x), Math.round(p.z)], ctl: true, m: H.mem('busstation') }; }); await ev(() => window.__H.T.step(20)); await shot('busstation_there'); ok('יורדים בעיר, ליד היעד', z.st === 'out' && z.m.rides === 1 && !z.m.to, z);
  },
  icefactory: async () => {
    const r = await ev(() => { const H = window.__H, n = H.go('mix'); H.buy(4); H.s(8); H.buy(1); H.s(8); H.buy(3); H.s(180); return { n, job: !!H.R().ic.job }; }); await shot('icefactory_mix'); ok('ממציאים טעם, והדוד מתערבל', r.n === 'mix' && r.job, r);
    const q = await ev(() => { const H = window.__H; H.s(260); return H.mem('icefactory').mix; }); ok('הטעם נשמר', q && q.b === 4 && q.a === 1 && q.n === 3, q); await ev(() => { window.__H.go('taste'); window.__H.s(4); }); await shot('icefactory_bar');
    const s = await ev(() => { const H = window.__H, m = H.money(); H.T.api('ui').closeChoice(); H.s(4); H.go('coat'); for (let i = 0; i < 3; i++) { H.go('snow'); H.s(170); } return { n: H.mem('icefactory').snow, d: H.money() - m, coat: H.R().ic.coat }; }); await shot('icefactory_snow'); ok('בונים איש שלג, ומקבלים 40', s.n === 3 && s.d === 40 && s.coat, s);
  },
  choco: async () => {
    const r = await ev(() => { const H = window.__H, n = H.go('cast'); H.buy(0); H.s(8); H.buy(2); H.s(8); H.buy(0); H.s(80); return { n, job: !!H.R().ch.job }; }); await shot('choco_pour'); await ev(() => window.__H.s(110)); await shot('choco_fill'); ok('יוצקים', r.n === 'cast' && r.job, r);
    const q = await ev(() => { const H = window.__H; H.s(260); return H.mem('choco').bar; }); ok('החפיסה נשמרת', q && q.s === 0 && q.f === 2 && q.w === 0, q);
    const z = await ev(() => { const H = window.__H, T = H.T, m = H.money(), n = H.go('game'); let shot = 0; for (let i = 0; i < 4000 && H.R().ch.game; i++) { const G = H.R().ch.game; if (G.live && !G.done && Math.abs(G.x) < 0.15) { T.input.tap('action'); shot++; } T.stepOnly(1); if (G.hit === 3 && !H.mid) { H.mid = 1; } } return { n, shot, d: H.money() - m, best: H.mem('choco').best }; }); ok('ביקורת: שש מתוך שש, ₪60', z.best === 6 && z.d === 60, z);
    await ev(() => { const H = window.__H; H.go('game'); for (let i = 0; i < 400; i++) { H.T.stepOnly(1); const G = H.R().ch.game; if (G && G.live && G.x > -0.4) break; } }); await shot('choco_qc');
  },
  carpentry: async () => {
    const r = await ev(() => { const H = window.__H, m = H.money(), n = H.go('build'); H.buy(0); H.s(6); const d = H.money() - m, a = H.go('saw'); H.s(110); return { n, a, d, st: H.R().cp.st }; }); await shot('carpentry_saw'); ok('בוחרים ארגז לחם ומנסרים', r.n === 'build' && r.a === 'saw' && r.d === -40, r);
    const q = await ev(() => { const H = window.__H; H.s(200); const n = H.go('lathe'); H.s(80); return { n, st: H.R().cp.st }; }); await shot('carpentry_lathe'); ok('חורטים', q.n === 'lathe' && q.st === 2, q);
    const z = await ev(() => { const H = window.__H; H.s(200); const n = H.go('build'); H.s(190); return { n, st: H.R().cp.st }; }); await shot('carpentry_build'); const y = await ev(() => { const H = window.__H; H.s(200); return { built: H.mem('carpentry').built, st: H.R().cp.st, home: H.T.api('player').belongings.has('home-bread') }; }); ok('מרכיבים, והחפץ שלו', z.st === 3 && y.built === 1 && y.st === 0 && y.home, { ...z, ...y });
  },
  pitstop: async () => {
    const r = await ev(() => { const H = window.__H, n = H.go('go'); H.s(20); const L = []; for (let i = 0; i < 4; i++) for (let k = 0; k < 2; k++) { L.push(H.go('w' + i)); if (i === 1 && k === 0) return { n, L }; H.s(50); } return { n, L }; }); await ev(() => window.__H.s(18)); await shot('pitstop_wheel');
    const q = await ev(() => { const H = window.__H, m = H.money(), L = []; H.s(40); L.push(H.go('w1')); H.s(50); for (let i = 2; i < 4; i++) for (let k = 0; k < 2; k++) { L.push(H.go('w' + i)); H.s(50); } H.s(60); return { L, best: H.mem('pitstop').best, cup: H.mem('pitstop').cup, d: H.money() - m }; }); await shot('pitstop_done'); ok('ארבעה גלגלים, שיא וגביע', r.n === 'go' && q.best < 24 && q.cup === 1 && q.d === 150, { ...r, ...q });
    await ev(() => { const H = window.__H; H.s(400); H.go('rev'); H.s(80); }); await shot('pitstop_rev');
  },
  squaretower: async () => {
    await ev(() => { window.__H.go('model'); window.__H.s(30); }); await shot('squaretower_model');
    const r = await ev(() => { const H = window.__H, n = H.go('lift'); H.pick(0); H.s(60); const si = H.RM.pos().storey, m = H.money(), L = []; L.push(H.go('pane0')); H.s(130); return { n, si, L, m }; }); await shot('squaretower_wash'); ok('המעלית עולה, ומנקים שמשה', r.n === 'lift' && r.si === 1 && r.L[0] === 'pane0', r);
    const q = await ev((m) => { const H = window.__H; H.s(150); for (let i = 1; i < 6; i++) { H.go('pane' + i); H.s(260); } return { n: H.mem('squaretower').clean.length, d: H.money() - m }; }, r.m); await ev(() => { window.__H.go('look'); window.__H.s(40); }); await shot('squaretower_view'); ok('שש שמשות נקיות, 72 ועוד 30', q.n === 6 && q.d === 102, q);
  },
  aircargo: async () => {
    const put = (i, b) => ev(({ i, b }) => { const H = window.__H, a = H.go('take' + i), c = H.go('bay' + b); H.s(70); return [a, c, +H.R().ac.tilt.toFixed(3)]; }, { i, b });
    const L = []; L.push(await put(4, 0)); await shot('aircargo_tilt'); const heavy = L[0][2]; L.push(await put(2, 2)); L.push(await put(0, 1)); L.push(await put(1, 1)); const m = await ev(() => window.__H.money()); L.push(await put(3, 2)); await ev(() => window.__H.s(150)); await shot('aircargo_done');
    const q = await ev((m) => { const H = window.__H; H.s(260); return { f: H.mem('aircargo').flights, d: H.money() - m }; }, m); ok('ארגז כבד באף מטה את המטוס', heavy > 0.1, L); ok('מאזנים, ומקבלים 120', q.f === 1 && q.d === 120, q); await ev(() => { window.__H.go('polly'); window.__H.s(20); }); await shot('aircargo_parrot');
  },
  power: async () => {
    await ev(() => { window.__H.go('coil'); window.__H.s(40); }); await shot('power_coil');
    const r = await ev(() => { const H = window.__H; H.go('sw0'); H.s(20); H.go('sw3'); H.s(20); const l = H.R().pw.load(); H.go('sw4'); H.s(30); return { l, dark: H.R().pw.dark }; }); await shot('power_trip'); ok('עומס יתר: הכול קופץ', r.l === 75 && r.dark > 0, r);
    const q = await ev(() => { const H = window.__H, m = H.money(); H.s(200); const L = [H.go('valve')]; H.s(200); for (let i = 0; i < 6; i++) { L.push(H.go('sw' + i)); H.s(30); } return { L, on: H.R().pw.on, d: H.money() - m }; }); await shot('power_all'); ok('הטורבינה עובדת, וכל העיר מוארת', q.on.every(Boolean) && q.d === 110, q);
  },
  community: async () => {
    const r = await ev(() => { const H = window.__H, n = H.go('wheel'); H.buy(0); H.s(8); H.buy(0); H.s(190); return { n, job: !!H.R().cm.job }; }); await shot('community_wheel'); ok('האובניים מסתובבים', r.n === 'wheel' && r.job, r); await ev(() => window.__H.s(110)); await shot('community_glaze');
    const q = await ev(() => { const H = window.__H; H.s(200); const a = H.R().props.car0.position.x, n = H.go('speed'); H.s(60); return { pots: H.mem('community').pots, n, gear: H.R().cm.gear, moved: Math.abs(H.R().props.car0.position.x - a) > 0.1, home: H.T.api('player').belongings.has('home-vase') }; }); await shot('community_train'); ok('האגרטל מוכן, והרכבת מאיצה', q.pots === 1 && q.gear === 2 && q.moved && q.home, q);
  },
};
for (const id of Object.keys(PLAY)) {
  if (only.length && !only.includes(id)) continue;
  await ev((id) => window.__H.outside(id), id); await ev(() => new Promise((r) => setTimeout(r, 1500))); await shot(id + '_out');
  // מקרוב: המבנה נבנה כשמתקרבים, ומבעד לדלת רואים את החדר האמיתי ולא ציור
  await ev((id) => window.__H.outside(id, 5.6), id); for (let i = 0; i < 8; i++) { await ev(() => window.__H.T.step(8)); await new Promise((r) => setTimeout(r, 350)); } await shot(id + '_near');
  if (process.argv.includes('--out')) continue;
  await ev((id) => { const P = window.__H.RM.places().find((p) => p.id === id).doors[0]; void P; window.__H.T.api('ui').closeChoice(); }, id);
  const b = await ev((id) => window.__H.walkIn(id), id); ok(id + ': נכנסים בהליכה', b === id, b); await ev(() => window.__H.s(40)); await shot(id + '_in');
  if (b === id) { await PLAY[id](); await ev(() => { window.__H.shut(); window.__H.RM.exit('main'); window.__H.T.step(5); }); }
}
await done();
