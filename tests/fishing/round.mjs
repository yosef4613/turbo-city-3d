#!/usr/bin/env node
// סיבוב דיג אחד שלם, כמו שחקן חדש: מתחילים בנקודת ההתחלה עם ₪500, ונוהגים, הולכים ומשיטים במקשים אמיתיים. בלי קפיצות, בלי כסף ובלי רישיונות מהבדיקה.
// נוסעים לחנות → רישיון ולחם → 10 דגים במזח → 15 בבריכה → מוכרים וקונים רישיון עמוק → שוכרים סירה → שובר הגלים → השונית → חזרה → מוכרים.
// הנהג וההולך: tests/missions/human/inpage.js. TC3D_DIST=<בנייה> node tests/fishing/round.mjs [תיקיית צילומים]     (כ-5 דקות)
import { openGame } from '../missions/human/human.mjs';
const WORK = (process.argv.find((a) => a.startsWith('--work=')) || '').slice(7); // --work=1|2|3|sea — רק משמרת דיג אחת, כדי למדוד רווח לדקה במשחק עצמו
const out = process.argv[2] && !process.argv[2].startsWith('--') ? process.argv[2] : null, t0 = Date.now(), h = await openGame({ quiet: true, params: '&nosave&nomenu&blur=0&seed=7&rq=low&tod=9' }), { page, ev } = h; let fail = 0;
const ok = (n, c, i = '') => { console.log(`${c ? '✓' : '✗'} ${n}${i !== '' ? ' — ' + i : ''}`); if (!c) fail++; return !!c; };
const need = (n, c, i) => { if (!ok(n, c, i)) throw new Error('עצרנו ב: ' + n); };
await ev(() => {
  const T = window.__TC3D, H = window.__H, F = () => T.api('fishing'), P = T.api('player'), I = () => T.api('city').inside(), wrap = H.wrap;
  const phase = () => F().state().phase, until = (L, max) => { let t = 0; for (; t < max && !L.includes(phase()); t += 4) H.step(4); return phase(); };
  window.__R = {
    st() { const p = P.position(), v = P.vehicle() && T.api('vehicles').get(P.vehicle()), L = F().log(), s = F().sea() && F().sea().snapshot(); return { x: Math.round(p.x * 10) / 10, z: Math.round(p.z * 10) / 10, y: p.y, mode: P.mode(), car: v ? v.type : null, money: T.api('economy').money(), sec: Math.round(H.ticks() / 60), in: I().inside(), phase: phase(), n: L.water, total: L.total, lost: L.lost, creel: F().creel().length, own: Object.fromEntries(F().gear.list().map((i) => [i.id, i.count])), sea: s, lic: ['FISH-A', 'FISH-OFF'].map((k) => F().licence(k)) }; },
    // לאן הולכים: footPath של inpage.js רואה 60 מ'; כאן מפה רחבה (כמו מי שמכיר את האזור) → נקודות כל ~5 מ' (שלא יחתוך דרך המים הרדודים)
    far(tx, tz) {
      const p = P.position(), C = T.api('city'), W = T.api('world'), M = 70, x0 = Math.min(p.x, tx) - M, z0 = Math.min(p.z, tz) - M, NX = Math.ceil(Math.abs(p.x - tx) + 2 * M), NZ = Math.ceil(Math.abs(p.z - tz) + 2 * M), n = NX * NZ, blk = new Uint8Array(n), id = (x, z) => Math.round(z - z0) * NX + Math.round(x - x0);
      for (let cx = x0; cx <= x0 + NX; cx += 40) for (let cz = z0; cz <= z0 + NZ; cz += 40) for (const b of C.collidersNear(cx, cz, 30)) { if (b.y1 != null && b.y1 < p.y - 0.8) continue; for (let x = b.minX - 0.6; x <= b.maxX + 0.6; x += 0.5) for (let z = b.minZ - 0.6; z <= b.maxZ + 0.6; z += 0.5) if (x > x0 && z > z0 && x < x0 + NX - 1 && z < z0 + NZ - 1) blk[id(x, z)] = 1; }
      const wet1 = (x, z) => W.isWater(x, z) && !(W.deckAt && W.deckAt(x, z) != null) && W.heightAt(x, z) < -0.4, wet = (i, j) => { const x = x0 + i, z = z0 + j; return wet1(x, z) || (Math.hypot(x - tx, z - tz) > 4 && (wet1(x + 1.6, z) || wet1(x - 1.6, z) || wet1(x, z + 1.6) || wet1(x, z - 1.6))); }; // לא הולכים על השפה
      const s0 = id(p.x, p.z), goal = id(tx, tz), g = new Float32Array(n).fill(1e9), prev = new Int32Array(n).fill(-1), done = new Uint8Array(n), Q = []; g[s0] = 0; blk[s0] = 0; blk[goal] = 0; for (const d of [1, -1, NX, -NX]) { blk[s0 + d] = 0; }
      const push = (f, c) => { let i = Q.push([f, c]) - 1; while (i) { const q = (i - 1) >> 1; if (Q[q][0] <= Q[i][0]) break; [Q[q], Q[i]] = [Q[i], Q[q]]; i = q; } }, pop = () => { const r = Q[0], e = Q.pop(); if (Q.length) { Q[0] = e; let i = 0; for (;;) { let k = 2 * i + 1; if (k >= Q.length) break; if (k + 1 < Q.length && Q[k + 1][0] < Q[k][0]) k++; if (Q[i][0] <= Q[k][0]) break; [Q[k], Q[i]] = [Q[i], Q[k]]; i = k; } } return r; };
      const gi = goal % NX, gj = (goal / NX) | 0; push(0, s0);
      while (Q.length) { const c = pop()[1]; if (done[c]) continue; done[c] = 1; if (c === goal) break; const ci = c % NX, cj = (c / NX) | 0; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { if (!a && !b) continue; const i = ci + a, j = cj + b; if (i < 1 || j < 1 || i >= NX - 1 || j >= NZ - 1) continue; const q = j * NX + i; if (blk[q] || done[q] || (a && b && (blk[cj * NX + i] || blk[j * NX + ci])) || wet(i, j)) continue; const v = g[c] + Math.hypot(a, b); if (v < g[q]) { g[q] = v; prev[q] = c; push(v + Math.hypot(i - gi, j - gj), q); } } }
      if (!done[goal]) return null; const path = []; for (let c = goal; c !== -1; c = prev[c]) path.push([x0 + c % NX, z0 + ((c / NX) | 0)]); path.reverse(); const out = []; for (let i = 5; i < path.length - 2; i += 5) out.push(path[i]); return out;
    },
    // הולכים ישר אל נקודה, והמצלמה מכוונת אליה כל הזמן (דלת, סירה)
    push(x, z, n) { H.mouseHold(true); for (let t = 0; t < n; t += 3) { const p = P.position(), v = P.viewInto({}) || {}, dy = wrap(Math.atan2(x - p.x, -(z - p.z)) - (v.yaw ?? H.camYaw())); H.mouse(Math.max(-220, Math.min(220, dy / 0.0028 * 0.32)), 0); (Math.abs(dy) < 0.6 ? H.hold : H.release)('up'); H.step(3); if (I().inside() || I().state() !== 'out' || P.mode() !== 'foot') break; } H.off(); H.mouseHold(false); },
    drive(x, z) { const p = P.position(); return H.drive(H.road({ x: p.x, z: p.z }, { x, z }), { speed: 17, stopShort: 5, max: 1800, until: 'none' }); },
    // בתוך חנות: W הולך, A/D מסתובבים
    room(x, z, near = 0.7, max = 900) { let still = 0, lx = 0, lz = 0, side = 1; for (let t = 0; t < max; t += 3) { const q = I().pos(); if (!q) return 'out'; const dx = x - q.x, dz = z - q.z; if (Math.hypot(dx, dz) < near) break; const a = wrap(Math.atan2(dx, -dz) - q.yaw); (a > 0.12 ? H.hold : H.release)('right'); (a < -0.12 ? H.hold : H.release)('left'); (Math.abs(a) < 0.5 ? H.hold : H.release)('up'); H.step(3);
      if (Math.hypot(q.x - lx, q.z - lz) < 0.02 && Math.abs(a) < 0.5) still++; else still = 0; lx = q.x; lz = q.z; if (still > 8) { still = 0; H.release('up'); H.hold(side > 0 ? 'right' : 'left'); H.step(30); H.release(side > 0 ? 'right' : 'left'); H.hold('up'); H.step(30); side = -side; } } H.off(); const q = I().pos(); return q ? `${q.x.toFixed(1)},${q.z.toFixed(1)}` : 'out'; },
    // בוחרים בתפריט לפי הטקסט, במקש המספר
    pick(re) { const R = new RegExp(re), m = I().menu(), n = m ? m.options.findIndex((t) => R.test(t)) : -1; if (n < 0) return null; if (n < 9) { H.tap('Digit' + (n + 1)); } else { const c = document.querySelector(`.tcui .sh-card[data-opt="${n}"]`); if (!c.classList.contains('focus')) c.click(); c.click(); } H.step(12); return m.options[n]; },
    // דג אחד: הטלה, המתנה, הכאה, מאבק. מחזיר 'show' / 'lost' / מה שקרה
    one() { if (phase() !== 'aim') return phase(); if (F().state().menu) { H.step(20); H.tap('action', 6); H.step(10); } if (!F().state().bait) { H.tap('action', 6); H.step(20); } H.step(40); H.hold('action'); H.step(44); H.release('action'); if (until(['wait'], 300) !== 'wait') return phase(); if (F().gear.item(F().state().bait)?.lure) { H.step(20); H.hold('action'); if (until(['fight', 'aim'], 2400) !== 'fight') { H.off(); return phase(); } } /* נצנץ ופלאג: מגלגלים כל הזמן */ else { if (until(['bite', 'aim'], 2400) !== 'bite') return phase(); H.step(18); H.tap('action', 5); }
      for (let t = 0; t < 4800; t += 3) { const s = F().state(), f = s.fight; if (s.phase !== 'fight' || !f) break; (f.T < 0.7 ? H.hold : H.release)('action'); const sd = f.big && Math.abs(f.side) > 0.4 ? Math.sign(f.side) : 0; (sd > 0 ? H.hold : H.release)('left'); (sd < 0 ? H.hold : H.release)('right'); H.step(3); } H.off(); return until(['show', 'aim', 'wait'], 400); },
    // דגים עד שיש count תפיסות במים האלה
    fish(water, count, max = 5) { let tries = 0; while (F().log().water[water] < count && tries < max) { tries++; const r = this.one(); if (r === 'show') { H.step(60); H.tap('action', 6); until(['aim'], 500); } else if (r === 'wait') { H.hold('action'); until(['aim'], 900); H.release('action'); } else if (r !== 'aim') return { r, tries, n: F().log().water }; } return { tries, n: F().log().water }; },
  };
});
const st = () => ev(() => window.__R.st()), log = async (t) => { const s = await st(); console.log(`  · ${t} · ${Math.floor(s.sec / 60)}:${String(s.sec % 60).padStart(2, '0')} דק׳ משחק · ₪${s.money} · (${s.x}, ${s.z}) · ${((Date.now() - t0) / 1000).toFixed(0)}s`); return s; };
let nShot = 0; const pic = async (n) => { if (!out) return; await page.setViewportSize({ width: 1280, height: 720 }); await ev(() => { window.__H.draw(true); window.__TC3D.engine.loop.step(1, true); window.__TC3D.engine.loop.step(1, true); }); await page.screenshot({ path: `${out}/${String(++nShot).padStart(2, '0')}_${n}.jpg`, type: 'jpeg', quality: 80 }); await ev(() => window.__H.draw(false)); await page.setViewportSize({ width: 192, height: 108 }); };
const step = (n) => ev((k) => window.__H.step(k), n), tap = (k, n = 6) => ev(([a, b]) => { window.__H.tap(a, b); window.__H.step(10); }, [k, n]);
let car = null, drives = 0, hits = 0;
async function driveTo(x, z, name) { let r, legs = 0; for (; legs < 16; legs++) { r = await ev(([a, b]) => window.__R.drive(a, b), [x, z]); hits += r.hits || 0; const s = await st(); if (Math.hypot(s.x - x, s.z - z) < 9 || r.why === 'end') break; if (r.why === 'novehicle') break; } drives++; const s = await log(`נסענו אל ${name}`); need(`נסיעה אל ${name}`, Math.hypot(s.x - x, s.z - z) < 14 && s.mode === 'drive', J(r)); await tap('use'); for (let i = 0; i < 20 && (await st()).mode !== 'foot'; i++) await step(20); const c = await st(); car = { x: s.x, z: s.z }; need('יצאנו מהרכב', c.mode === 'foot'); }
async function walkTo(x, z, name, near = 0.9) {
  let r = null;
  for (let i = 0; i < 6; i++) {
    const c = await st(); if (c.in || c.sea?.at || c.mode !== 'foot') break;
    if (Math.hypot(c.x - x, c.z - z) > 8) { const W = await ev(([a, b]) => window.__R.far(a, b), [x, z]); if (!W) console.log(`  !! אין דרך ברגל אל ${name} מ-${c.x},${c.z}`);
      const bad = await ev((L) => { for (const [a, b] of L || []) { const q = window.__H.walk(a, b, { near: 1.5, until: 'none', max: 500 }); if (q.why !== 'there') return [a, b, q]; } return null; }, W); if (bad) { console.log(`  !! ${name}: ${J(bad)}`); continue; } }
    r = await ev(([a, b, n]) => window.__H.walk(a, b, { near: n, until: 'none', max: 900 }), [x, z, near]); if (r.why === 'there') break;
  }
  await ev(() => window.__H.off()); return r;
}
async function backToCar() { await walkTo(car.x, car.z, 'הרכב', 2.6); for (let k = 0; k < 6 && (await st()).mode !== 'drive'; k++) { await tap('use'); for (let i = 0; i < 12 && (await st()).mode !== 'drive'; i++) await step(20); if ((await st()).mode !== 'drive') await walkTo(car.x + (k % 2 ? 1 : -1), car.z + (k > 1 ? 1 : -1), 'הרכב', 1.6); } need('חזרנו לרכב', (await st()).mode === 'drive'); }
const J = JSON.stringify;
async function shopIn(x, z) { // הולכים דרך הדלת
  const d = (await ev(() => window.__TC3D.api('city').inside().doors().map((q) => ({ b: q.brand, x: q.x, z: q.z, nx: q.nx, nz: q.nz })))).filter((q) => /fishing/.test(q.b)).sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z))[0];
  for (let k = 0; k < 3 && !(await st()).in; k++) { await walkTo(d.x + d.nx * 2.5, d.z + d.nz * 2.5, 'הדלת'); await ev((q) => window.__R.push(q.x - q.nx * 1.5, q.z - q.nz * 1.5, 300), d); for (let i = 0; i < 60 && !(await st()).in; i++) { await step(6); await page.waitForTimeout(80); } } await step(40); return (await st()).in; }
async function counter() { const a = (await ev(() => window.__TC3D.api('city').inside().actions()))[0]; for (let i = 0; i < 3; i++) { await ev((q) => window.__R.room(q.x, q.z), a); if (await ev(() => window.__TC3D.api('city').inside().nearAction())) break; } }
const buy = async (re) => { await ev(() => window.__TC3D.api('ui').closeChoice()); await tap('action'); await step(15); const r = await ev((s) => window.__R.pick(s), re); await step(20); return r; };
async function shopOut() { await ev(() => { const m = window.__TC3D.api('city').inside().menu(); if (m) window.__TC3D.api('ui').closeChoice(); }); for (let i = 0; i < 6 && (await st()).in; i++) { await ev(() => window.__R.room(0, 1.2, 0.5)); await ev(() => window.__R.room(0, -3, 0.4, 240)); for (let k = 0; k < 20 && (await st()).in; k++) { await step(6); await page.waitForTimeout(60); } } await step(60); need('יצאנו מהחנות בהליכה', !(await st()).in); }
async function fishAt(x, z, water, count, name) { await walkTo(x, z, name, 0.8); await ev(() => window.__TC3D.api('fishing').load().then(() => 1)); await step(20); await tap('action'); await step(50); let s = await st(); need(`F — לדוג: ${name}`, s.phase === 'aim', J([s.phase, s.x, s.z])); let r; for (let i = 0; i < 14; i++) { r = await ev(([w, c]) => window.__R.fish(w, c), [water, count]); if (i === 0) await pic('fish_' + water + count); if (r.n[water] >= count || r.r) break; } s = await log(`${name}: ${J(r.n)}, ברחו ${(await st()).lost}`); need(`${count} דגים: ${name}`, r.n[water] >= count, J(r)); await tap('use'); await step(60); }
const once = {}; let sales = 0; const saleOf = (n) => { sales += n; };
async function sell() { const n = (await st()).creel, m = (await st()).money, l = await buy('^למכור את הדגים'), s = await st(); ok('מכרנו את הדגים', !!l && s.money > m && !s.creel, `${n} דגים · +₪${s.money - m}${(await ev(() => window.__TC3D.api('fishing').log())).granted ? ` · מענקים עד כה ₪${(await ev(() => window.__TC3D.api('fishing').log())).granted}` : ''}`); saleOf(s.money - m); await step(300); }
const until = async (f, max = 9000, k = 40) => { let s = await st(); for (let i = 0; i < max && !f(s); i += k) { await step(k); s = await st(); } return s; };
const choose = async (re) => { const a = (await st()).sea.asking || [], i = a.findIndex((t) => re.test(t)); need(`בתפריט: ${re.source}`, i >= 0, J(a)); await tap('Digit' + (i + 1)); };
// משמרת: יוצאים מהרכב במרינה, הולכים למזח, דגים 6 דקות בכל אחת משתי עמדות, הולכים לחנות שליד ומוכרים. הציוד ניתן מראש (הוא מה שמודדים); הזמן והכסף אמיתיים
const KIT = { 1: ['rod-l1', 'bait-bread', 20, []], 2: ['rod-l3', 'lure-coast-plug', 1, ['net', 'scale']], 3: ['rod-l5', 'bait-sea-chunk', 15, ['net', 'scale', 'line-strong', 'vest', 'box']], sea: ['rod-l5', 'sea-live', 10, ['net', 'scale', 'line-strong', 'vest', 'box']] };
if (WORK) try {
  const [rod, bait, n, tools] = KIT[WORK], deep = WORK === 'sea';
  await ev(([r, b, k, t, d]) => { const F = window.__TC3D.api('fishing'), P = window.__TC3D.api('player'), H = window.__H; F.start && F.gear.give('rod-l1'); for (const i of ['FISH-A', 'FISH-OFF']) F.grantLicence(i); F.gear.give(r); F.gear.equip(r); F.gear.give(b, k); F.gear.equip(b); for (const i of t) F.gear.give(i); if (d) window.__TC3D.api('economy').add(3000, 'בדיקה'); P.exit(); H.step(200); P.teleport(985, 1141, -Math.PI / 2); H.step(120); return d ? F.loadSea().then(() => 1) : 1; }, [rod, bait, n, tools, deep]);
  const a = await st(), own0 = a.own[bait] || 0, L0 = await ev(() => window.__TC3D.api('fishing').log());
  if (!deep) for (const [x, z, way] of [[862, 1139, []], [854, 1094, [[900, 1140], [930, 1140], [940, 1139], [943, 1120], [941, 1096], [930, 1095], [890, 1095]]]]) { for (const [p, q] of way) await ev(([a, b]) => window.__H.walk(a, b, { near: 1.5, until: 'none', max: 900 }), [p, q]); await walkTo(x, z, 'העמדה', 0.8); await ev(() => window.__TC3D.api('fishing').load().then(() => 1)); await step(20); await tap('action'); await step(50); const e = (await st()).sec + 360; while ((await st()).sec < e) { const q = await st(); if (q.phase === 'idle') break; await ev((c) => window.__R.fish('shore', c, 3), q.n.shore + 3); } await tap('use'); await step(60); await log(J((await st()).n)); }
  else {
    await walkTo(842, 1095, 'הסירה', 1); await step(60); await tap('action'); await choose(/₪960/); await ev(() => { const H = window.__H; H.look(830, 1095, 60); H.hold('up'); H.step(240); H.off(); }); await until((q) => q.sea.asking, 600); await choose(/המים הכחולים/); await step(1500); await tap('action'); await until((q) => q.sea.at === 'spot', 16000, 60); await log('הגענו');
    const e = (await st()).sec + 480; while ((await st()).sec < e) { await step(90); await tap('action'); await ev(() => { const S = window.__TC3D.api('fishing').sea(); S.S.cfg = { rod: 'SR-DEEP', bait: 'sea-live', weight: 'w600', bottom: true, depth: 140 }; if (S.S.cfg) { /* כמו לבחור בתפריט */ } }); await tap('action'); await until((q) => q.sea.phase === 'bite' || !q.sea.phase, 7000, 10); await tap('action'); await ev(() => { const H = window.__H, F = window.__TC3D.api('fishing').sea(); for (let t = 0; t < 7200; t += 3) { const q = F.snapshot(); if (q.phase !== 'fight') break; (q.side > 0.4 ? H.hold : H.release)('left'); (q.side < -0.4 ? H.hold : H.release)('right'); if (!F.S.elec && q.T < 0.6) H.tap('action', 2); H.step(3); } H.off(); }); await until((q) => ['show', 'lost'].includes(q.sea.phase) || !q.sea.phase, 400, 10); await step(70); await tap('action'); await until((q) => !q.sea.phase, 700, 10); }
    await log(J((await st()).n)); await step(90); await tap('use'); await choose(/חזרה למרינה/); await step(1500); await tap('action'); await until((q) => q.sea.at === 'done', 16000, 60); for (const k of ['left', 'down', 'right', 'up', 'left', 'down', 'right']) { await ev((q) => { const H = window.__H; H.hold(q); H.step(100); H.off(); }, k); if ((await st()).sea.at !== 'done') break; } await until((q) => !q.sea.at, 400);
  }
  if (!deep) for (const [p, q] of [[890, 1095], [930, 1095], [941, 1096], [944, 1120], [946, 1150], [960, 1157]]) await ev(([a, b]) => window.__H.walk(a, b, { near: 1.5, until: 'none', max: 900 }), [p, q]);
  await shopIn(973, 1137.8); await counter(); await sell(); const b = await st(), L1 = await ev(() => window.__TC3D.api('fishing').log()), min = (b.sec - a.sec) / 60, it = await ev((i) => { const q = window.__TC3D.api('fishing').gear.item(i); return { price: q.price, pack: q.pack || 1, reuse: q.reuse }; }, bait), cost = it.reuse ? 0 : ((own0 - (b.own[bait] || 0)) * it.price) / it.pack, inc = sales + L1.granted - L0.granted;
  console.log(`רמה ${WORK}: ${L1.total - L0.total} דגים (ברחו ${L1.lost - L0.lost}) ב-${min.toFixed(1)} דקות · הכנסה ₪${inc} (מכירות ${sales}, מענקים ${L1.granted - L0.granted}) · פיתיונות ₪${cost.toFixed(0)} · נטו ₪${((inc - cost) / min).toFixed(0)} לדקה${deep ? ` · אחרי שכירת הסירה ₪${((inc - cost - 960) / min).toFixed(0)}` : ''} · XP ${await ev(() => Math.round(window.__TC3D.state().economy.jobs?.fishing?.xp || 0))}`);
  await page.context().browser().close(); process.exit(0);
} catch (e) { console.log('המשמרת נעצרה: ' + String(e.message).slice(0, 300), J(await st())); process.exit(1); }
// --day: אחרי הסיבוב — הזמנה, דג היום ותחרות (במקשים, בלי תפיסות מוזרקות), וציר זמן של כל הפרסים (מכונה 87)
const DAY = process.argv.includes('--day'), seen = [];
const mm = (t) => `${Math.floor(t / 3600)}:${String(Math.floor(t / 60) % 60).padStart(2, '0')}`;
async function timeline() {
  seen.push(...(await ev(() => window.__H.takeEvents())));
  const P = seen.filter((e) => e.type === 'fishing:prize').sort((a, b) => a.t - b.t);
  console.log(`  ציר הפרסים (${P.length}): ` + P.map((e) => `${mm(e.t)} ${e.p.kind} ${e.p.name} ₪${e.p.money}`).join(' · '));
  const at = (i) => (P[i] ? mm(P[i].t) : '—');
  let gap = 0; for (let i = 1; i < P.length; i++) gap = Math.max(gap, P[i].t - P[i - 1].t);
  console.log(`  פרס ראשון ${at(0)} · שלישי ${at(2)} · עשירי ${at(9)} · ההפסקה הארוכה בין פרסים ${mm(gap)} דק׳`);
}
const pzNow = () => ev(() => { const F = window.__TC3D.api('fishing'), p = F.lifeTest.state.pz, j = F.journal().prizes; return { day: window.__TC3D.api('core').time().day, tod: window.__TC3D.api('core').time().tod, f: p.dayFish, orders: j.orders, spots: F.spots().map((q) => ({ id: q.id, x: q.x, z: q.z, water: q.water })), creel: F.creel().map((q) => q.id), names: Object.fromEntries(F.journal().species.map((q) => [q.name, q.id])) }; });
async function goNear(x, z, name) { const c = await st(); if (Math.hypot(c.x - x, c.z - z) > 160) { await backToCar(); await driveTo(x + 4, z + 4, name); await tap('use'); await step(60); } }
async function extraDay() {
  let d = await pzNow();
  // אם חלון התחרות עבר — "הולכים לישון" עד יום התחרות הבא (השעון בלבד; הדיג עצמו במקשים)
  if (!(d.tod >= 9 && d.tod < 14 && (await ev(() => !!window.__TC3D.api('fishing').lifeTest.rewards.journal().contest.today)))) {
    await ev(() => { const F = window.__TC3D.api('fishing'); window.__TC3D.api('core').setTime(10, F.lifeTest.rewards.journal().contest.next); }); await step(120); console.log('  (דילוג בזמן ליום התחרות)'); d = await pzNow(); }
  console.log(`  יום ${d.day}, ${d.tod.toFixed(1)} · הזמנות ${JSON.stringify(d.orders.map((o) => o.name))} · דג היום ${d.f && d.f.id}${d.f && d.f.caught ? ' (נתפס)' : ''} בעמדה ${d.f && d.f.spot}`);
  // תחרות (יום 2, 9:00–17:00): נרשמים בלוח, דגים במזח, שוקלים
  if (d.tod >= 9 && d.tod < 16.5 && (await ev(() => !!window.__TC3D.api('fishing').lifeTest.rewards.journal().contest.today))) {
    const s0 = d.spots.find((q) => q.id === 'marina_4');
    await goNear(s0.x, s0.z, 'תחרות'); await walkTo(866, 1183.9, 'לוח התחרות', 1.2); await step(90); await tap('action'); await step(20);
    const reg = await ev(() => [...document.querySelectorAll('.tcui .choice.on .opts button')].map((b) => b.textContent)), i = reg.findIndex((t) => /להירשם/.test(t));
    ok('תחרות: לוח והרשמה במקשים', i >= 0, JSON.stringify(reg)); if (i >= 0) { await tap('Digit' + (i + 1)); await step(30); }
    const n0 = await ev(() => window.__TC3D.api('fishing').log().water.shore);
    await fishAt(s0.x, s0.z, 'shore', n0 + 3, 'מזח התחרות'); await tap('use'); await step(60);
    await walkTo(866, 1183.9, 'לוח התחרות', 1.2); await step(60); await tap('action'); await step(20);
    const end = await ev(() => [...document.querySelectorAll('.tcui .choice.on .opts button')].map((b) => b.textContent)), k = end.findIndex((t) => /לשקול/.test(t));
    if (k >= 0) { await tap('Digit' + (k + 1)); await step(60); }
    ok('תחרות: שקילה ומקום', k >= 0, JSON.stringify(await ev(() => window.__TC3D.api('fishing').lifeTest.state.pz.contest)));
    await log('אחרי התחרות');
  }
  // דג היום: הולכים לעמדה שלו ודגים עד שהוא עולה
  d = await pzNow();
  if (d.f && !d.f.caught) {
    const s1 = d.spots.find((q) => q.id === d.f.spot);
    if (s1) { await goNear(s1.x, s1.z, 'דג היום'); const w = s1.water === 'pond' ? 'pond' : 'shore';
      for (let i = 0; i < 4 && !(await pzNow()).f.caught; i++) { const n0 = await ev((k) => window.__TC3D.api('fishing').log().water[k], w); await fishAt(s1.x, s1.z, w, n0 + 1, 'דג היום'); await tap('use'); await step(60); }
      ok('דג היום נתפס', (await pzNow()).f.caught, d.f.spot); await log('אחרי דג היום'); }
  }
  // הזמנה: דגים במזח עד שהמין בצידנית (עד 20 ניסיונות), ומוסרים בדוכן
  d = await pzNow();
  const o = d.orders.find((q) => !q.done);
  if (o && d.tod < 19) {
    const id = d.names[o.name], s2 = d.spots.find((q) => q.id === 'marina_1');
    await goNear(s2.x, s2.z, 'הזמנה');
    for (let i = 0; i < 6 && !(await pzNow()).creel.includes(id); i++) { const n0 = await ev(() => window.__TC3D.api('fishing').log().water.shore); await fishAt(s2.x, s2.z, 'shore', n0 + 3, 'להזמנה'); await tap('use'); await step(60); }
    const has = (await pzNow()).creel.includes(id);
    console.log(`  ההזמנה (${o.name}): ${has ? 'בצידנית' : 'לא עלה בעשרות ניסיונות'}`);
    if (has) { const q = await ev((k) => window.__TC3D.api('fishing').lifeTest.standSpots().find((x) => x.id === k), o.counter); await goNear(q.fx, q.fz, 'הקונה'); await walkTo(q.fx, q.fz, 'הקונה', 0.9); await step(60); await tap('action'); await step(20);
      const L = await ev(() => [...document.querySelectorAll('.tcui .choice.on .opts button')].map((b) => b.textContent)), i = L.findIndex((t) => /למסור/.test(t)); if (i >= 0) await tap('Digit' + (i + 1)); await step(60); ok('מסרנו הזמנה', i >= 0, JSON.stringify(L)); }
  }
  await log('סוף היום');
}
try {
  let s = await log('מתחילים'); const m0 = s.money;
  // דוכן המזח: רישיון, לחם ומכירה במקום אחד. שחקן חדש לא צריך לנסוע לחנות
  const stall = async (which) => { const q = await ev((k) => window.__TC3D.api('fishing').lifeTest.standSpots().find((x) => x.id === k), which); await walkTo(q.fx, q.fz, 'הדוכן', 0.9); await step(20); };
  const pick = async (re) => { const L = await ev(() => [...document.querySelectorAll('.tcui .choice.on [data-opt], .tcui .choice.on .opts button')].sort((a, b) => a.dataset.opt - b.dataset.opt).map((b) => b.textContent)), i = L.findIndex((t) => re.test(t)); if (i < 0) return null; if (i < 9) { await tap('Digit' + (i + 1)); } else await ev((n) => { const c = document.querySelector(`.tcui .sh-card[data-opt="${n}"]`); if (!c.classList.contains('focus')) c.click(); c.click(); }, i); await step(12); return L[i]; };
  const close = async () => { await ev(() => window.__TC3D.api('ui').closeChoice()); await step(10); }, sellAt = async (which) => { await stall(which); const n = (await st()).creel, m = (await st()).money; await tap('action'); await step(12); if (out) await pic('stall_' + which); const l = await pick(/למכור את הדגים/); await step(300); const q = await st(); ok(`מכרנו: ${which}`, !!l && !q.creel, `${n} דגים · +₪${q.money - m}`); };
  await driveTo(986, 1105, 'המרינה'); // הולכים ישר למים: חכה ולחם במתנה, חמש תפיסות ניסיון, והרישיון מוצע במקום
  await fishAt(854, 1094, 'shore', 5, 'המזח, ניסיון'); await tap('action'); await step(20); need('אחרי 5 דגים: רישיון במקום', /לקנות/.test((await pick(/לקנות עכשיו/)) || '')); s = await log('קנינו רישיון'); ok('הרישיון ₪120', s.lic[0] === 'owned'); await step(60); if ((await st()).phase !== 'idle') { await tap('use'); await step(60); }
  await fishAt(854, 1094, 'shore', 10, 'המזח'); await sellAt('pier'); await log('אחרי המכירה במזח');
  await backToCar(); await driveTo(1149.5, 1140.2, 'גן הרכבת'); await fishAt(1221.6, 1017, 'pond', 15, 'הבריכה'); s = await st(); ok('נפתח רישיון הדיג העמוק', s.lic[1] === 'can', J(s.lic)); await sellAt('booth'); await close(); await tap('action'); await step(12); ok('רישיון עמוק בביתן', /עמוק/.test((await pick(/עמוק/)) || '')); await close(); await tap('action'); await step(12); ok('רשת הרמה בביתן', /רשת/.test((await pick(/^\d*\s*רשת/)) || '')); await close(); await log('אחרי המכירה בבריכה');
  await backToCar(); await driveTo(986, 1137, 'המרינה');
  await walkTo(842, 1140, 'הסירה', 1); await ev(() => window.__TC3D.api('fishing').loadSea().then(() => 1)); await step(60); await tap('action'); s = await st(); if (/250/.test((s.sea.asking || [])[0] || '')) { await choose(/250/); s = await st(); } need('מציעים את "שחף"', !!s.sea.asking, J(s.sea.asking)); await choose(/140/); s = await st(); need('שכרנו', !!s.sea.rental); await ev(() => { const H = window.__H; H.look(830, 1140, 60); H.hold('up'); H.step(240); H.off(); }); s = await until((q) => q.sea.asking, 600);
  await choose(/שובר הגלים/); s = await until((q) => q.sea.at === 'land', 5000); need('נקשרנו לשובר הגלים', s.sea.at === 'land'); await step(60); for (const k of ['left', 'down', 'right', 'up', 'left', 'down', 'right']) { await ev((q) => { const H = window.__H; H.hold(q); H.step(100); H.off(); }, k); if ((await st()).sea.at !== 'land') break; } s = await until((q) => !q.sea.at, 400); need('ירדנו אל האבנים', !s.sea.at && s.y > 1, J([s.x, s.y, s.z]));
  await fishAt(799.6, 1120, 'shore', 12, 'שובר הגלים'); await pic('rocks'); await walkTo(802, 1113, 'הסירה', 0.8); await ev(() => { const H = window.__H; H.look(810, 1113, 60); H.hold('up'); H.step(150); H.off(); }); s = await until((q) => q.sea.at === 'land', 300, 10); need('חזרנו לסירה', s.sea.at === 'land'); await step(80);
  if (!(await st()).sea.asking) await tap('action'); /* התפריט נפתח מעצמו בחזרה לסירה, ו-F בוחר בו */ await choose(/השונית/); s = await until((q) => q.sea.at === 'spot', 16000, 60); need('הפלגנו לשונית (בלי לדלג)', s.sea.at === 'spot'); await log('בשונית'); await pic('reef');
  for (let i = 0; i < 9 && (await st()).n.sea < 4 && (i < 2 || !(await ev(() => { const G = window.__TC3D.api('fishing').sea().G.rental; return G && G.warned; }))); i++) { /* דגים כל זמן שהסירה ששילמנו עליה שלנו */ await step(90); await tap('action'); await tap('action'); await until((q) => q.sea.phase === 'bite' || !q.sea.phase, 7000, 10); await tap('action'); await ev(() => { const H = window.__H, F = window.__TC3D.api('fishing').sea(); for (let t = 0; t < 7200; t += 3) { const q = F.snapshot(); if (q.phase !== 'fight') break; (q.T < 0.72 ? H.hold : H.release)('action'); (q.side > 0.4 ? H.hold : H.release)('left'); (q.side < -0.4 ? H.hold : H.release)('right'); H.step(3); } H.off(); }); await until((q) => q.sea.phase === 'show' || !q.sea.phase, 400, 10); await step(100); await pic('sea_fish'); await until((q) => !q.sea.phase, 700, 20); }
  s = await st(); ok('דג מהים העמוק', s.n.sea >= 1, J(s.n)); await step(90); await tap('use'); await choose(/חזרה למרינה/); s = await until((q) => q.sea.at === 'done', 16000, 60); need('חזרנו ונקשרנו', s.sea.at === 'done' && !s.sea.rental); for (const k of ['left', 'down', 'right', 'up', 'left', 'down', 'right']) { await ev((q) => { const H = window.__H; H.hold(q); H.step(100); H.off(); }, k); if ((await st()).sea.at !== 'done') break; } s = await until((q) => !q.sea.at, 400); need('ירדנו למזח', !s.sea.at); await log('חזרה במרינה');
  await sellAt('pier'); s = await log('סוף הסיבוב'); const EV = await ev(() => window.__H.takeEvents()); seen.push(...EV); const F1 = seen.filter((e) => e.type === 'money:changed').map((e) => [e.p.delta, e.p.reason]), sum = (re, sg) => F1.filter((q) => re.test(q[1]) && Math.sign(q[0]) === sg).reduce((a, q) => a + q[0], 0), min = s.sec / 60, inc = F1.filter((q) => q[0] > 0).reduce((a, q) => a + q[0], 0), once2 = -sum(/רישיון|רשת הרמה/, -1), boat = -sum(/השכרת/, -1);
  console.log(`  סיכום: הכנסה ₪${inc} (מכירות ₪${sum(/מכירת/, 1)}, פרסים ₪${sum(/פרס/, 1)}, מענקים ₪${sum(/מענק/, 1)}) ב-${min.toFixed(1)} דקות = ₪${(inc / min).toFixed(0)} לדקה · חד־פעמי ₪${once2} · סירה ₪${boat} · השאר ₪${m0 + inc - s.money - once2 - boat} (${Object.entries(F1.filter((q) => q[0] < 0 && !/רישיון|רשת|השכרת/.test(q[1])).reduce((o, q) => { o[q[1]] = (o[q[1]] || 0) - q[0]; return o; }, {})).map((q) => q.join(' ')).join(', ')})`);
  if (DAY) { await timeline(); await extraDay(); await timeline(); }
  ok('הרווחנו ביום דיג', s.money > m0, `₪${m0} → ₪${s.money}, ${s.total} דגים, ${drives} נסיעות, ${hits} פגיעות`);
  ok('אין שגיאות', !h.errors.length, h.errors.slice(0, 3).join(' | '));
} catch (e) { ok('הסיבוב רץ עד הסוף', false, String(e.message).slice(0, 300)); await pic('fail'); console.log(J(await st().catch(() => null))); }
await page.context().browser().close(); console.log(`${fail ? `נכשלו: ${fail}` : 'הכול עבר.'} (${((Date.now() - t0) / 1000).toFixed(0)} שנ׳)`); process.exit(fail ? 1 : 0);
