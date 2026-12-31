// יוצאים מהרכבת בדרכים לא צפויות, באמצע חידה פתוחה: קפיצה במפה וטעינת שמירה. החלון נסגר, השליטה חוזרת, ואף אחד לא מוחזר לרכבת בטעות.
import { launch } from './lib.mjs';
const T = await launch({ w: 640, h: 400 }), { page } = T; let bad = 0; const check = (n, v, x = '') => { if (!v) bad++; console.log(`${v ? '✓' : '✗'} ${n}${v ? '' : ' — ' + JSON.stringify(x)}`); };
const st = () => T.ev(() => { const G = window.__TC3D, R = G.api('city').rooms(), P = G.api('player'), p = P.position(); return { inside: R.inside(), b: R.building(), ctl: P.controlEnabled(), mask: G.api('render').camera().layers.mask, scr: !!document.querySelector('.uiscreen'), hud: !!document.querySelector('.esx-hud'), x: p.x, z: p.z, flag: (R.mem('express').run || {}).inside }; });
const wait = async () => { for (let i = 0; i < 6; i++) { await T.step(60); await page.waitForTimeout(150); } };
const RUN = { v: 1, mode: 'normal', car: 3, reach: 3, seen: { 1: 1, 2: 1, 3: 1 }, t: 700, pen: 0, coins: 2, lens: 1, gold: [], solved: { 'cargo.lamp': 1, 'cargo.suitcase': 1, 'cargo.fuses': 1, 'mail.sort': 1, 'mail.morse': 1, 'mail.scale': 1 }, hint: {}, hints: 0, inv: [], cs: { cargo: { lamp: true, power: true } }, ps: {}, notes: [], prog: {}, done: false, secret: false, brake: false, end: null, inside: false };
const puzzle = async () => { await T.enter(structuredClone(RUN)); await wait(); await T.step(420); await T.ev(() => { window.__TC3D.api('city').rooms().run('dining.register'); }); await T.step(10); return st(); };
try {
  await T.ev(() => { const P = window.__TC3D.api('player'); if (P.mode() === 'drive') P.exit(); window.__TC3D.stepOnly(140); });
  const a = await puzzle(); check('בקרון, והחידה פתוחה', a.b === 'express' && a.scr, a);
  await T.ev(() => { window.__TC3D.save('t162'); const P = window.__TC3D.api('player'), p = P.position(); P.teleport(p.x + 60, p.z + 60, 0); }); const at = await st(); await wait(); const b = await st();
  check('קפיצה במפה: בחוץ, החלון ולוח הקרון נסגרו, יש שליטה', !b.inside && !b.scr && !b.hud && b.ctl && b.mask === 1 && Math.hypot(b.x - at.x, b.z - at.z) < 8, b); check('לא מוחזרים לרכבת אחר כך', b.flag === false, b);
  await T.ev(() => window.__TC3D.load('t162')); let c = null; for (let i = 0; i < 10 && !(c && c.b === 'express'); i++) { await wait(); c = await st(); } check('שמירה מתוך הקרון מחזירה לקרון', c.b === 'express' && c.hud, c);
  const d = await puzzle(); await T.ev(() => window.__TC3D.load('t162')); let e = null; for (let i = 0; i < 10; i++) { await wait(); e = await st(); if (e.b === 'express' && !e.scr) break; } check('טעינה באמצע חידה: חוזרים לקרון, בלי חלון תקוע', d.scr && e.b === 'express' && !e.scr, { d, e });
  check('בלי שגיאות', !T.errors.length, T.errors.slice(0, 3));
} catch (e) { bad++; console.log('✗ נעצר', e.message.slice(0, 400)); } finally { await T.close(); console.log(bad ? 'נכשלו ' + bad : 'הכול עבר'); process.exit(bad ? 1 : 0); }
