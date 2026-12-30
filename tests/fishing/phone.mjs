#!/usr/bin/env node
// מהטלפון ועד הפרס, כמו שחקן: משחק חדש, P, חצים ו-Enter אל "יומן דגים", "לסמן במפה", נוסעים לסוף הדרך של ה-GPS, הולכים לעמדה, דגים, והפרס ביומן.
// TC3D_DIST=<בנייה> node tests/fishing/phone.mjs [תיקיית צילומים]   (כדקה)
import { openGame } from '../missions/human/human.mjs';
import fs from 'node:fs';
const out = process.argv[2] || null; if (out) fs.mkdirSync(out, { recursive: true }); const J = JSON.stringify, t0 = Date.now();
const h = await openGame({ quiet: true, params: '&nosave&nomenu&blur=0&seed=11&rq=low&tod=9' }), { page, ev } = h; let fail = 0, n = 0;
const ok = (t, c, i = '') => { console.log(`${c ? '✓' : '✗'} ${t}${i !== '' ? ' — ' + i : ''}`); if (!c) fail++; return c; };
const step = (k) => ev((a) => window.__H.step(a), k), st = () => ev(() => { const T = window.__TC3D, P = T.api('player'), p = P.position(), F = T.api('fishing'); return { x: +p.x.toFixed(1), z: +p.z.toFixed(1), y: +p.y.toFixed(1), mode: P.mode(), sec: Math.round(T.state().tick / 60), money: T.api('economy').money(), phase: F.state().phase, total: F.log().total, creel: F.creel().length }; });
const log = async (t) => { const s = await st(); console.log(`  · ${t} · ${Math.floor(s.sec / 60)}:${String(s.sec % 60).padStart(2, '0')} דק׳ משחק · ₪${s.money} · (${s.x}, ${s.z}) ${s.mode} · ${((Date.now() - t0) / 1000) | 0}s`); return s; };
const pic = async (name) => { if (!out) return; await page.setViewportSize({ width: 1280, height: 720 }); await page.waitForTimeout(200); await ev(() => { window.__H.draw(true); window.__TC3D.engine.loop.step(1, true); window.__TC3D.engine.loop.step(1, true); }); await page.screenshot({ path: `${out}/${String(++n).padStart(2, '0')}_${name}.jpg`, type: 'jpeg', quality: 82 }); await ev(() => window.__H.draw(false)); await page.setViewportSize({ width: 192, height: 108 }); };
const key = async (k) => { await page.keyboard.press(k); await step(4); await page.waitForTimeout(40); };
const foc = () => ev(() => { const a = document.querySelector('.tcui .focus'); return a ? (a.textContent || '').trim().slice(0, 60) + ' |' + a.className : null; });
const txt = () => ev(() => { const p = document.querySelector('.tcui .phone, .phone'); return p ? p.innerText : ''; });
// מנווטים בחצים עד שהפוקוס על הטקסט: שורה לרוחב, ואז שורה למטה
async function go(re, L, max = 24) { const seen = []; for (let i = 0; i < max; i++) { const f = await foc(); if (f && re.test(f)) return i; seen.push(f); const b = await key(L[0]); void b; if ((await foc()) === f) await key(L[1] || L[0]); } console.log('  לא הגענו בפוקוס אל', re.source, J([...new Set(seen)].slice(0, 12))); return -1; }
try {
  await step(300); await log('משחק חדש'); await key('KeyP'); await page.waitForTimeout(300); await step(30); await pic('phone');
  console.log('  מסך הטלפון:', (await txt()).replace(/\n+/g, ' | ').slice(0, 400)); console.log('  פוקוס:', await foc());
  const a = await go(/יומן דגים/, ['ArrowLeft', 'ArrowDown'], 30); ok('מגיעים ל"יומן דגים" בחצים', a >= 0, a + ' לחיצות'); if (a < 0) { await ev(() => [...document.querySelectorAll('.tcui button')].find((b) => /יומן דגים/.test(b.textContent))?.click()); await step(10); } else await key('Enter');
  await page.waitForTimeout(300); await step(20); await pic('journal'); console.log('  היומן:', (await txt()).replace(/\n+/g, ' | ').slice(0, 500));
  const b = await go(/לסמן במפה/, ['ArrowDown'], 3); /* ממש מתחת ללשונית: לחיצה אחת */ ok('מגיעים ל"לסמן במפה" בחצים', b >= 0, b + ' לחיצות'); if (b < 0) await ev(() => [...document.querySelectorAll('.tcui button')].find((q) => /לסמן במפה/.test(q.textContent))?.click()); else await key('Enter'); await step(20);
  const mk = await ev(() => { const L = window.__TC3D.api('fishing').spots().find((s) => s.id === 'marina_1'); const g = window.__TC3D.api('ui').gps(), e = g && g.pts[g.pts.length - 1]; return { spot: L, gps: g && { len: Math.round(g.len), end: e.map(Math.round) } }; }); console.log('  הסימון:', J(mk).slice(0, 300));
  await key('KeyP'); await page.waitForTimeout(200); await step(60); await pic('marked'); let s = await log('סגרנו את הטלפון');
  // נוסעים אל הסימון ועומדים היכן שאפשר לעצור
  const tx = mk.spot.x, tz = mk.spot.z, [dx, dz] = mk.gps.end; console.log('  סוף הדרך של ה-GPS', J(mk.gps), 'מרחק אווירי לעמדה', Math.round(Math.hypot(dx - tx, dz - tz))); let r; for (let i = 0; i < 12; i++) { r = await ev(([x, z]) => { const H = window.__H, p = window.__TC3D.api('player').position(); return H.drive(H.road({ x: p.x, z: p.z }, { x, z }), { speed: 17, stopShort: 5, max: 1800, until: 'none' }); }, [dx, dz]); s = await st(); if (r.why === 'end' || r.why === 'novehicle' || Math.hypot(s.x - dx, s.z - dz) < 40) break; }
  s = await log('סוף הנסיעה'); ok('ה-GPS מוביל לכניסה למזח ולא אל מעבר למים', mk.spot.gate && Math.hypot(dx - mk.spot.gate[0], dz - mk.spot.gate[1]) < 60, J(mk.gps)); console.log('  ', J(r), 'מרחק לסימון', Math.hypot(s.x - tx, s.z - tz).toFixed(0)); await pic('arrived');
  await ev(() => { window.__H.tap('use'); window.__H.step(90); }); s = await st(); ok('ירדנו מהרכב', s.mode === 'foot', s.mode); const w0 = s.sec;
  if (mk.spot.gate) await ev(([x, z]) => window.__H.walk(x, z, { near: 2, until: 'none', max: 900 }), mk.spot.gate);
  for (let i = 0; i < 8; i++) { r = await ev(([x, z]) => window.__H.walk(x, z, { near: 1.2, until: 'none', max: 900 }), [tx, tz]); s = await st(); if (r.why === 'there') break; } ok('הגענו ברגל לעמדה המסומנת', Math.hypot(s.x - tx, s.z - tz) < 3, `${s.sec - w0} שנ' הליכה · ${J(r)}`);
  await ev(() => { window.__H.off(); return window.__TC3D.api('fishing').load().then(() => 1); }); await step(60); await pic('spot'); console.log('  על המסך:', (await ev(() => document.body.innerText)).replace(/\n+/g, ' | ').slice(0, 500));
  const f0 = (await st()).sec; await ev(() => { window.__H.tap('action', 6); window.__H.step(60); }); await pic('aim'); console.log('  בהטלה:', (await ev(() => document.body.innerText)).replace(/\n+/g, ' | ').slice(-400));
  for (let i = 0; i < 6 && !(await st()).total; i++) await ev(() => { const H = window.__H, F = window.__TC3D.api('fishing'), ph = () => F.state().phase, until = (L, m) => { for (let t = 0; t < m && !L.includes(ph()); t += 4) H.step(4); return ph(); };
    until(['aim'], 600); H.step(40); H.hold('action'); H.step(44); H.release('action'); until(['wait'], 300); if (until(['bite', 'aim'], 2400) !== 'bite') return ph(); H.tap('action', 4); H.step(6); for (let t = 0; t < 4800; t += 3) { const q = F.state(), f = q.fight; if (q.phase !== 'fight' || !f) break; (f.T < 0.7 ? H.hold : H.release)('action'); H.step(3); } H.off(); return until(['show', 'aim', 'wait'], 400); });
  s = await st(); ok('הדג הראשון', s.total >= 1, `${s.sec - f0} שנ' מ-F`); await pic('first_fish'); await step(60); await ev(() => { window.__H.tap('action', 6); window.__H.step(150); }); await pic('prize_toast');
  await ev(() => { window.__H.tap('use'); window.__H.step(90); }); s = await log('סיימנו לדוג'); const E = (await ev(() => window.__H.takeEvents())).filter((e) => /prize|money:changed/.test(e.type)); console.log('  פרסים וכסף:', J(E.map((e) => [e.type, e.p.name || e.p.reason, e.p.money ?? e.p.delta])));
  ok('הגיע פרס', E.some((e) => e.type === 'fishing:prize'));
  await key('KeyP'); await page.waitForTimeout(300); await step(20); const c = await go(/יומן דגים/, ['ArrowLeft', 'ArrowDown'], 30); if (c >= 0) await key('Enter'); else await ev(() => [...document.querySelectorAll('.tcui button')].find((q) => /יומן דגים/.test(q.textContent))?.click()); await page.waitForTimeout(200); await step(10);
  const d = await go(/^פרסים/, ['ArrowLeft'], 4); ok('טאב "פרסים" בחצים', d >= 0, d); if (d >= 0) await key('Enter'); else await ev(() => [...document.querySelectorAll('.tcui button')].find((q) => /^פרסים/.test(q.textContent.trim()))?.click()); await page.waitForTimeout(200); await step(10); await pic('prizes'); console.log('  פרסים:', (await txt()).replace(/\n+/g, ' | ').slice(0, 600));
  await key('KeyP'); ok('אין שגיאות', !h.errors.length, h.errors.slice(0, 3).join(' | '));
} catch (e) { ok('רץ עד הסוף', false, String(e.stack).slice(0, 500)); await pic('fail').catch(() => 0); }
await page.context().browser().close(); console.log(fail ? `נכשלו: ${fail}` : 'הכול עבר'); process.exit(fail ? 1 : 0);
