#!/usr/bin/env node
// לכל ציוד שנמכר יש תפקיד: רשת הרמה, משקל דגים, אפוד דייג — וההשפעה כתובה בחנות לפני הקנייה.
// TC3D_DIST=<בנייה> node tests/fishing/gear.mjs [תיקיית צילומים]
import { launch, open } from './kit.mjs';
const out = process.argv.slice(2).find((a) => !a.startsWith('--')), t0 = Date.now(), L = await launch(), g = await open(L, out ? { w: 1280, h: 720 } : {}), ev = (fn, a) => g.page.evaluate(fn, a); let fail = 0;
const ok = (n, c, i = '') => { console.log(`${c ? '✓' : '✗'} ${n}${i !== '' ? ' — ' + i : ''}`); if (!c) fail++; };
const I = (f, ...a) => ev(([k, x]) => { const q = window.__TC3D.api('city').inside(); return typeof q[k] === 'function' ? q[k](...x) : null; }, [f, a]);
const money = () => ev(() => window.__TC3D.api('economy').money());
try {
  // ---------- החנות ----------
  await ev(() => window.__TC3D.api('economy').add(3000, 'בדיקה'));
  const d = (await I('doors')).find((q) => q.brand === 'coastfishing');
  await g.at(d.x + d.nx * 3, d.z + d.nz * 3, Math.atan2(-d.nx, d.nz)); await g.step(0.5, true); await g.down('KeyW');
  for (let i = 0; i < 90 && !(await I('inside')); i++) { await g.step(0.1, true); await g.page.waitForTimeout(120); if (i === 40) await g.up('KeyW'); } await g.up('KeyW'); await g.step(0.5, true);
  const openShop = async () => { const a = (await I('actions'))[0]; await I('walkTo', a.x, a.z); await g.step(0.4, true); await g.press('KeyF'); await g.step(0.3, true); return I('menu'); };
  const find = async (re) => { await ev(() => window.__TC3D.api('ui').closeChoice()); await openShop(); const m = await I('menu'), i = m ? m.options.findIndex((t) => re.test(t)) : -1; return i < 0 ? null : { i, label: m.options[i] }; }; // הכול במסך אחד
  const buy = async (re) => { const q = await find(re); if (q) { if (q.i < 9) { await g.press('Digit' + (q.i + 1)); } else await ev((n) => { const c = document.querySelector(`.tcui .sh-card[data-opt="${n}"]`); if (!c.classList.contains('focus')) c.click(); c.click(); }, q.i); await g.step(0.3, true); } return q && q.label; };
  const close = async () => { await ev(() => { const m = window.__TC3D.api('city').inside().menu(); if (m) window.__TC3D.api('ui').closeChoice(m.id); }); await g.step(0.2, true); };
  const labels = [];
  for (const re of [/^רשת הרמה/, /^משקל דגים/, /^אפוד דייג/, /^קופסת ציוד/, /^צידנית לדגים/, /^חוט דיג/, /^חכת מצוף/, /^תולעת ים/]) { const q = await find(re); labels.push(q ? q.label : String(re)); if (out && /משקל/.test(String(re))) await g.shot(`${out}/shop.jpg`); await close(); }
  ok('בחנות כתוב מה כל דבר עושה, לפני הקנייה', labels.every((t) => /₪\d+ — .{6,}/.test(t)), '\n    ' + labels.join('\n    '));
  await ev(() => window.__TC3D.api('fishing').gear.give('bait-sea-worm', 5)); let m0 = await money(), q = await buy(/^תולעת ים/);
  ok('20 תולעים: התיק מלא, ולא גובים', /התיק מלא/.test(q || '') && (await money()) === m0, q);
  await buy(/^אפוד דייג/); m0 = await money(); q = await buy(/^תולעת ים/);
  ok('עם אפוד דייג יש מקום', (await money()) === m0 - 18 && (await g.full()).own['bait-sea-worm'] === 24, q);
  q = await buy(/^אפוד דייג/); ok('אפוד שני: בבעלותך', /בבעלותך/.test(q || '')); await close();
  await I('exit'); await g.step(1, true);
  // ---------- החלפת פיתיון באמצע ההמתנה ----------
  const vest = (n) => ev((v) => { const F = window.__TC3D.api('fishing'); if (v && !F.gear.own('vest')) F.gear.give('vest'); if (!v) { const o = F.gear.own; window.__own = o; F.gear.own = (id) => (id === 'vest' ? 0 : o(id)); } else if (window.__own) { F.gear.own = window.__own; } }, n);
  await ev(() => { const F = window.__TC3D.api('fishing'); F.gear.give('rod-l5'); F.gear.equip('rod-l5'); F.gear.give('bait-mackerel', 9); F.gear.give('FISH-A'); F.gear.equip('bait-sea-worm'); });
  await g.at(841.5, 1050); await g.ready(); await g.step(1); await g.press('KeyF'); await g.step(1);
  await vest(false); await g.cast(0.8); await g.step(0.3); await g.press('KeyC'); let s = await g.snap(); ok('בלי אפוד: C בהמתנה לא מחליף', s.phase === 'wait' && s.state.bait === 'bait-sea-worm', s.state.bait);
  await vest(true); await g.press('KeyC'); s = await g.snap(); ok('עם אפוד: C מחליף, והקרס נשאר במים', s.phase === 'wait' && s.state.bait !== 'bait-sea-worm', `${s.state.bait} · ${s.hud}`);
  // ---------- רשת הרמה: אותו דג של 9 ק"ג, 24 פעמים בלי ו-24 עם (קלט וירטואלי, מהיר) ----------
  const many = (net) => ev(([withNet, N]) => {
    const T = window.__TC3D, F = T.api('fishing'), In = T.input, E = F.engine(), st = (n) => T.engine.loop.step(n, false);
    if (!window.__cf) window.__cf = E.catchFish; E.catchFish = () => ({ id: 'FS-SE-05', name: 'לוקוס', size: 2, sizeName: 'גדול', len: 86, kg: 9.13, value: 200, keep: true });
    if (withNet) F.gear.give('net');
    const r = { land: 0, lost: 0, slips: 0 };
    for (let k = 0; k < N; k++) {
      F.gear.give('bait-mackerel', 2);
      for (let t = 0; t < 200 && F.state().phase !== 'aim'; t++) st(6);
      st(40); In.hold('action'); st(40); In.release('action');
      for (let t = 0; t < 900 && F.state().phase !== 'bite'; t++) st(4);
      if (F.state().phase !== 'bite') continue;
      In.hold('action'); st(6); let before = 99, ph = 'fight';
      for (let t = 0; t < 2400; t++) { const S = F.state(); ph = S.phase; if (ph !== 'fight') break; const f = S.fight; if (before < 2.2 && f.dist > 4) r.slips++; before = f.dist; In[f.T < 0.74 ? 'hold' : 'release']('action'); In[f.big && f.side > 0.4 ? 'hold' : 'release']('left'); In[f.big && f.side < -0.4 ? 'hold' : 'release']('right'); st(3); }
      In.clear(); if (ph === 'land') r.land++; else r.lost++;
      for (let t = 0; t < 200 && F.state().phase !== 'show' && F.state().phase !== 'aim'; t++) st(6);
      if (F.state().phase === 'show') { st(45); In.hold('action'); st(4); In.release('action'); }
    }
    return r;
  }, [net, 24]);
  await g.down('KeyF'); await g.step(0.1); await g.up('KeyF'); await g.step(0.1); await g.press('KeyE'); await g.step(0.6); await g.press('KeyF'); await g.step(0.8);
  const a = await many(false), b = await many(true);
  ok('בלי רשת הרמה דג גדול נשמט לפעמים, ועם רשת — אף פעם', a.slips > 0 && b.slips === 0 && b.land >= a.land && b.land >= 22, `בלי: ${JSON.stringify(a)} · עם: ${JSON.stringify(b)}`);
  // ---------- לסיפור (מכונה 68): דג ראשון בטוח, ותפיסה לבד אחרי שלושה כישלונות ----------
  await ev(() => { const F = window.__TC3D.api('fishing'); F.engine().catchFish = window.__cf; F.stop(); window.__ev = []; }); await g.step(0.6);
  const story = await ev(async () => { const T = window.__TC3D, F = T.api('fishing'), In = T.input, st = (n) => T.engine.loop.step(n, false), out = {}; const seen = () => T.events(300).filter((e) => /^fishing:(landed|lost)$/.test(e.type)).map((e) => [e.seq, e.type.slice(8), e.payload.id, e.payload.fails]);
    const cast = () => { st(60); In.hold('action'); st(45); In.release('action'); };
    F.gear.give('bait-bread', 12); let s0 = Math.max(0, ...seen().map((q) => q[0])); out.started = F.start('marina_1', { sure: true, assist: 3 }); await new Promise((r) => setTimeout(r, 300)); st(60); F.hold(null); out.kept = F.busy(); /* הסירה משחררת רק את מה שלה */ cast();
    let n = 0; for (; n < 1500 && F.state().phase !== 'show'; n++) { if (F.state().phase === 'aim' && n > 60) cast(); st(6); } out.log = seen().filter((q) => q[0] > s0); out.sec = n / 10; return out; });
  const lostN = story.log.filter((q) => q[1] === 'lost').length, got = story.log.find((q) => q[1] === 'landed');
  ok('דיג מהמזח נשאר תפוס כשהסירה משחררת את שלה', story.kept === true, String(story.kept));
  ok('סיפור: מי שלא נוגע אחרי ההטלה — אחרי 3 כישלונות הדג עולה לבד, ו-landed מגיע עם id', story.started && lostN === 3 && !!got && !!got[2], JSON.stringify(story));
  // ---------- משקל דגים ----------
  const w = await ev(() => { const F = window.__TC3D.api('fishing'); F.sell(0); const L = () => { for (const [v, kg] of [[100, 3.42], [58, 0.744]]) F.land({ id: 'FS-SE-03', name: 'דניס', size: 1, len: 40, kg, value: v, keep: true }, { water: 'shore' }); };
    L(); const r = { a: F.weightText(3.42), qa: F.quote(1), sa: F.sell(1).sum }; F.gear.give('scale'); L(); return { ...r, b: F.weightText(3.42), qb: F.quote(1), sb: F.sell(1).sum }; });
  ok('משקל דגים: מדויק במקום בערך, ו-5% יותר במכירה', w.a === 'כ-3.5 ק״ג' && w.b === '3.42 ק״ג' && w.sa === 158 && w.sb === 165 && w.qa === w.sa && w.qb === w.sb, JSON.stringify(w));
  ok('אין שגיאות', !g.errors.length, g.errors.slice(0, 3).join(' | '));
} catch (e) { ok('הבדיקה רצה עד הסוף', false, e.message.slice(0, 400)); }
await L.close(); console.log(`${fail ? `נכשלו: ${fail}` : 'הכול עבר.'} (${((Date.now() - t0) / 1000).toFixed(0)} שנ׳)`); process.exit(fail ? 1 : 0);
