#!/usr/bin/env node
// מסך הבחירה של הדיג, במקשים אמיתיים: נפתח בתחילה, Q/C/חצים/עכבר בוחרים, האחוזים הם מה שהמשחק באמת מגריל, F מתחיל, C פותח שוב;
// ואחרי תפיסה: F שוב, E לסיים (הדג נשמר), C לציוד.   TC3D_DIST=<בנייה> node tests/fishing/choose.mjs [--shots <תיקייה>]
import { launch, open } from './kit.mjs';
const sh = process.argv.indexOf('--shots'), dir = sh > 0 ? process.argv[sh + 1] : null, L = await launch();
let fail = 0; const ok = (n, c, i = '') => { console.log(`${c ? '✓' : '✗'} ${n}${i ? ' — ' + i : ''}`); if (!c) fail++; };
try {
  const g = await open(L, dir ? { w: 1366, h: 768, tod: 15 } : {}), ev = (fn, a) => g.page.evaluate(fn, a), shot = async (n) => { if (dir) await g.shot(`${dir}/${n}.png`); };
  const st = () => ev(() => { const F = window.__TC3D.api('fishing'), P = document.querySelector('.fh-tackle'), O = document.querySelector('.fh-opts'), v = (e) => !!e && !e.classList.contains('fh-hide'); return { ...F.state(), panel: v(P) ? P.textContent : '', opts: v(O) ? O.textContent : '', creel: F.creel().length, total: F.log().total }; });
  await g.at(841.5, 1050); await g.ready(); await g.step(1); await g.press('KeyF'); await g.step(1.2); let s = await st();
  ok('שחקן חדש: המסך נפתח מעצמו, עם הוראות', s.phase === 'aim' && s.menu && /להתחיל לדוג/.test(s.panel) && /נשיכה/.test(s.panel) && /חכה טלסקופית/.test(s.panel), s.panel.slice(0, 60)); await shot('1_new');
  ok('הדג הראשון: בינוני ב-100%', /תמיד בינוני/.test(s.panel) && /בינוני 100%/.test(s.panel));
  await g.step(3); ok('הוא מחכה לבחירה', (await st()).menu);
  await g.press('KeyF'); s = await st(); ok('F מתחיל: המסך נסגר, והקרס עוד לא עף', !s.menu && !s.panel && s.phase === 'aim');
  await g.press('KeyC'); s = await st(); ok('C פותח אותו שוב, בלי להחליף', s.menu && s.bait === 'bait-bread');
  await g.press('KeyE'); await g.step(0.4); ok('E יוצא', (await st()).phase === 'idle');
  await ev(() => { const G = window.__TC3D.api('fishing').gear; for (const i of ['rod-l2', 'rod-l3', 'bait-sea-worm', 'bait-mackerel', 'lure-coast-plug']) G.give(i); G.equip('rod-l2'); G.equip('bait-bread'); });
  await g.press('KeyF'); await g.step(1); s = await st(); ok('עם עוד ציוד: החכה שביד מסומנת', s.menu && s.rod === 'rod-l2');
  await g.press('KeyC'); const b1 = (await st()).bait; await g.press('KeyC'); const b2 = (await st()).bait; ok('C מחליף פיתיון', b1 !== 'bait-bread' && b2 !== b1, `${b1} → ${b2}`); await shot('2_more');
  await g.press('KeyQ'); s = await st(); ok('Q מחליף חכה, והפיתיון מתאים לה', s.rod === 'rod-l3' && s.bait === 'lure-coast-plug', `${s.rod} · ${s.bait}`);
  ok('לפיתיון שצריך לזוז — ההוראה המתאימה', /כדי שהפיתיון יזוז/.test(s.panel)); await shot('3_lure');
  await g.press('ArrowUp'); s = await st(); ok('חץ למעלה: החכה הקודמת', s.rod === 'rod-l2');
  await g.press('ArrowLeft'); await g.press('ArrowDown'); const b3 = (await st()).bait; ok('חץ שמאלה ולמטה: הפיתיון הבא', b3 !== s.bait, `${s.bait} → ${b3}`);
  await ev(() => [...document.querySelectorAll('.ft-r')].find((e) => /רצועות מקרל/.test(e.textContent)).click()); await g.step(0.1); ok('עכבר: בוחרים פיתיון', (await st()).bait === 'bait-mackerel');
  await ev(() => [...document.querySelectorAll('.ft-r')].find((e) => /חכת חוף ארוכה/.test(e.textContent)).click()); await g.step(0.1); ok('עכבר: מה שאין — לא נבחר', (await st()).rod === 'rod-l2');
  // האחוזים על המסך מול 20,000 הגרלות אמיתיות
  const mc = await ev(() => {
    const T = window.__TC3D, E = T.api('fishing').engine(), out = []; let x = 7; const rnd = () => { x = (x * 1103515245 + 12345) % 2147483648; return x / 2147483648; };
    for (const q of [{ rod: 'rod-l2', bait: 'bait-mackerel', water: 'shore', zone: 'pier' }, { rod: 'rod-l5', bait: 'lure-spoon', water: 'pond' }, { rod: 'rod-l1', bait: 'bait-bread', water: 'shore', zone: 'sand', easy: true }]) {
      const o = E.odds(q), sp = {}, sz = [0, 0, 0, 0], N = 20000; for (let i = 0; i < N; i++) { const f = E.catchFish(q, rnd); sp[f.id] = (sp[f.id] || 0) + 100 / N; sz[f.size] += 100 / N; }
      out.push(Math.max(...o.species.map((r) => Math.abs(r.pct - (sp[r.id] || 0))), ...o.size.map((p, i) => Math.abs(p - sz[i]))));
    } return out;
  }); ok('האחוזים הם מה שבאמת עולה (עד נקודה וחצי מ-20,000 הגרלות)', mc.every((d) => d < 1.5), mc.map((d) => d.toFixed(2)).join(' · '));
  // תפיסות: E מסיים ושומר, C לציוד, F שוב
  const catchOne = async () => { for (let i = 0; i < 6; i++) { await g.cast(0.8); const b = await g.until('bite', 40); if (b.phase !== 'bite') continue; await g.press('KeyF'); await g.fight(); const q = await g.until(['show', 'aim'], 8); if (q.phase === 'show') return true; } return false; };
  await ev(() => window.__TC3D.api('fishing').gear.equip('bait-bread'));
  ok('דג ביד', await catchOne()); await g.step(0.7); s = await st(); ok('אחרי תפיסה: שלוש אפשרויות ברורות', /להטיל שוב/.test(s.opts) && /לסיים לדוג/.test(s.opts) && /להחליף חכה/.test(s.opts), s.opts); await shot('4_caught');
  let n = s.total, c = s.creel; await g.press('KeyE'); await g.step(1.4); s = await st(); ok('E מסיים, והדג נשמר', s.phase === 'idle' && s.total === n && s.creel === c && c >= 0 && !s.opts, `בצידנית ${s.creel}`);
  ok('השליטה חזרה', (await g.full()).control);
  await g.press('KeyF'); await g.step(1); await catchOne(); await g.step(0.7); await g.press('KeyC'); s = await g.until('aim', 5); await g.step(0.1); ok('C אחרי תפיסה: מסך הבחירה', (await st()).menu);
  await catchOne(); await g.step(0.7); await g.press('KeyF'); await g.until('aim', 5); await g.step(0.2); s = await st(); ok('F אחרי תפיסה: ישר להטלה, בלי המסך', s.phase === 'aim' && !s.menu); await shot('5_aim');
  ok('אין שגיאות', !g.errors.length, g.errors.slice(0, 3).join(' | '));
} finally { await L.close(); }
console.log(fail ? `${fail} נכשלו` : 'הכול עבר'); process.exit(fail ? 1 : 0);
