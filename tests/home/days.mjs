#!/usr/bin/env node
// סיבה לחזור הביתה (home/mine/days.js): לילה בבית → יום טוב, מכתבים בתיבה, ציפור שבונה קן, צינור, נתיך והשכן. בלי תקלות, והכול נשמר.
//   node tests/home/days.mjs [--part=a|b] · TC3D_DIST       a — שינה, דואר, ציפור ושכן · b — צינור ונתיך בכל רמות הבית
import { launch, open } from '../ui/lib/menus_kit.mjs';
import { LETTERS } from '../../src/systems/home/mine/letters.js';
import { piece } from '../../src/shared/furnish.js';
const PART = (process.argv.find((a) => a.startsWith('--part=')) || '').slice(7), on = (p) => !PART || PART === p;
let bad = 0; const ok = (n, c, i = '') => { if (!c) bad++; console.log(`${c ? '✓' : '✗'} ${n}${i !== '' ? ' — ' + i : ''}`); };
const L = await launch();
try {
  const G = await open(L, { size: { width: 480, height: 270 } }), A = (f, a) => G.ev(f, a), nap = (ms) => A((ms) => new Promise((r) => setTimeout(r, ms)), ms), step = (n) => A((n) => window.__TC3D.stepOnly(n), n), tap = (a = 'action') => A((a) => { const T = window.__TC3D; T.input.tap(a); T.stepOnly(3); }, a), info = () => A(() => window.__TC3D.api('home').mine().days.info());
  await A(() => { const T = window.__TC3D, H = T.api('home'); if (T.api('player').mode() === 'drive') { T.api('player').exit(); T.stepOnly(80); } H.setLevels(4, 4); T.setTime(9.5, 3); const d = H.info().door; T.api('player').teleport(d.x, d.z + 6, 0); T.stepOnly(70); });
  if (on('a')) {
    ok('המכתבים: שמות ומתנות תקינים', LETTERS.every((q) => q.L.length > 1 && q.from && (!q.gift || !q.gift.piece || piece(q.gift.piece))) && new Set(LETTERS.map((q) => q.id)).size === LETTERS.length, LETTERS.length);
    let q = await info(); ok('בוקר ראשון: מכתב אחד בתיבה', q.mail.join() === 'welcome' && !!q.box, q.mail.join());
    await A(() => { const D = window.__TC3D.api('home').mine().days; D.state.ev = null; D.state.at = 1e9; D.redraw(); }); const box = (r = 1.3) => A((r) => { const T = window.__TC3D, b = T.api('home').mine().days.info().box; T.api('player').teleport(b[0] + 0.2, b[1] + r, 0); T.stepOnly(30); }, r);
    await box(); ok('ההנחיה ליד התיבה', /מכתב בשבילך/.test((await G.prompt()) || ''), await G.prompt()); await tap(); await nap(200); let m = await A(() => window.__TC3D.api('home').mine().info()); ok('F: המכתב על המסך', m.menu && /ועד הרחוב/.test(m.menu[0]), (m.menu || []).join());
    const f0 = await A(() => window.__TC3D.api('home').mine().days.facts() && window.__TC3D.api('home').life ? 1 : 0); void f0; const pick = (i) => A((i) => { const T = window.__TC3D, M = T.api('home').mine(), id = M.info().menuId; M.onChoice({ id, choice: i }); T.api('ui').closeChoice(id); T.stepOnly(3); }, i); await pick(0); q = await info(); ok('נקרא פעם אחת', !q.mail.length && q.had.join() === 'welcome', q.mail.join() + ' · ' + q.had.join());
    const gifts = await A(() => { const T = window.__TC3D, M = T.api('home').mine(), D = M.days, m0 = T.api('economy').money(); D.take({ id: 'aqua', gift: { money: 120 } }); D.take({ id: 'pinchas3', gift: { piece: 'lemon' } }); return [T.api('economy').money() - m0, M.orders().filter((q) => q.p === 'lemon' && q.s === 'door').length]; }); ok('מתנות: כסף, וארגז ליד הדלת', gifts[0] === 120 && gifts[1] === 1, gifts.join());
    // ציפור: ארבעה ימים עד הגוזלים
    for (let i = 1; i <= 4; i++) { await A(() => { const D = window.__TC3D.api('home').mine().days; D.start('bird'); D.redraw(); }); await A(() => { const T = window.__TC3D, b = T.api('home').mine().days.info().box; T.api('player').teleport(b[0] + 0.9, b[1] + 0.8, 0); T.stepOnly(10); }); await tap(); await nap(80); await step(6); } q = await info(); ok('ציפור: ארבע פעמים, ויש קן וגוזלים', q.nest === 4 && q.birds === 4 && !q.ev, JSON.stringify([q.nest, q.birds]));
    // השכן: כובע, ואז מצרך
    await A(() => { const D = window.__TC3D.api('home').mine().days; D.state.ask = 1; D.state.mail = []; D.start('neighbor'); window.__TC3D.stepOnly(60); }); q = await info(); ok('השכן בא', !!q.man, JSON.stringify(q.ev)); const man = () => A(() => { const T = window.__TC3D, m = T.api('home').mine().days.info().man; if (!m) return; T.api('player').teleport(m[0] + 0.2, m[1] + 1.4, 0); T.stepOnly(8); }); await man(); await tap(); q = await info(); ok('הכובע על העץ', !!q.hat && q.ev.met === 1);
    if (q.hat) { await A((h) => { const T = window.__TC3D; T.api('player').teleport(h[0] + 0.3, h[1] + 1.9, 0); T.stepOnly(8); }, q.hat); ok('ההנחיה ליד העץ', /הכובע/.test((await G.prompt()) || ''), await G.prompt()); await tap(); await man(); await tap(); q = await info(); ok('הוחזר, והוא מודה', q.helped === 1 && !q.ev); } await A(() => { for (let i = 0; i < 16; i++) window.__TC3D.stepOnly(120); }); ok('והולך לדרכו', !(await info()).man);
    await A(() => { const D = window.__TC3D.api('home').mine().days; D.start('neighbor'); window.__TC3D.stepOnly(60); }); await man(); await tap(); await tap(); q = await info(); ok('מצרך: נותנים מהמטבח', q.helped === 2 || (q.ev && q.ev.met), JSON.stringify([q.helped, q.ev]));
    // לילה טוב
    const s = await A(() => { const T = window.__TC3D, H = T.api('home'), E = T.api('economy'); T.setTime(22, 4); H.enter(); T.stepOnly(4); H.sleepFor('morning'); T.stepOnly(4); const m = E.money(); E.add(1000, 'job:taxi'); const a = E.money() - m; E.add(1000, 'mission:m05'); const b = E.money() - m - a; const r = H.mine().days.info().rest, v = H.mine().days.vigor(); T.setTime(0.5, 6); T.stepOnly(4); const m2 = E.money(); E.add(1000, 'job:taxi'); return [a, b, r && r.k, v, E.money() - m2]; });
    ok('לילה בבית: +9% על עבודה, לא על משימות, ורק עד חצות', s[0] === 1090 && s[1] === 1000 && s[2] === 9 && s[3] > 0 && s[4] === 1000, s.join());
    const n = await A(() => { const T = window.__TC3D, H = T.api('home'); T.setTime(13, 6); H.sleepFor('h2'); T.stepOnly(2); return !!H.mine().days.rest(); }); ok('מנוחה של שעתיים לא נותנת יום טוב', !n);
    const sv = await A(() => { const D = window.__TC3D.api('home').mine().days, a = JSON.stringify(D.save()); D.load(JSON.parse(a)); const b = JSON.stringify(D.save()); D.load(null); const c = D.save(); D.load({ ev: { k: 'לא קיים' }, mail: ['x', 'biz'], nest: 99 }); const d = D.save(); return [a === b, c.nest === 0 && !c.ev, !d.ev && d.mail.join() === 'biz' && d.nest === 4]; }); ok('שמירה: הלוך וחזור, ישנה, ופגומה', sv.every(Boolean), sv.join());
  }
  if (on('b')) {
    const r = await A(async () => { const T = window.__TC3D, H = T.api('home'), D = H.mine().days, out = []; for (let e = 1; e <= 8; e++) for (const i of [e, 9 - e]) for (const k of ['pipe', 'fuse']) { if (H.inside()) H.exit(); H.setLevels(e, i); T.setTime(20, 5); D.load(null); D.state.at = 1e9; D.start(k); H.enter(); T.stepOnly(4); const p = D.info().prop; if (!p) { out.push(`${e}/${i} ${k}: אין מקום`); continue; } H.walkTo(p.x, p.z, 0, p.f); T.stepOnly(4); const n = D.near(); if (!n) { out.push(`${e}/${i} ${k}: לא מגיעים`); continue; } T.input.tap('action'); T.stepOnly(3); if (!D.on) { out.push(`${e}/${i} ${k}: F לא עובד`); continue; } for (let q = 0; q < 8 && D.info().prop; q++) { T.stepOnly(14); T.input.tap('action'); T.stepOnly(3); } T.stepOnly(130); if (D.info().prop || D.info().ev || D.on) out.push(`${e}/${i} ${k}: לא נגמר`); } return out; });
    ok('צינור ונתיך: 16 בתים, מגיעים ומתקנים', !r.length, r.slice(0, 6).join(' · '));
  }
  const e = Object.keys(await A(() => window.__TC3D.errors())); ok('אין שגיאות', !G.errors.length && !e.length, G.errors.concat(e).slice(0, 3).join(' | '));
} catch (e) { bad++; console.log('✗ נעצר — ' + (e && e.stack)); }
await L.close(); console.log(bad ? `נכשלו ${bad}` : 'הכול עבר.'); process.exit(bad ? 1 : 0);
