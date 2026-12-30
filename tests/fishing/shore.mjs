#!/usr/bin/env node
// בדיקת הדיג מהמזח עם מקשי מקלדת אמיתיים: שחקן חדש הולך לעמדה, רואה את ההנחיה, ותופס דג ראשון תוך 90 שניות משחק;
// P פותח טלפון באמצע; דג שמשחררים; קנייה בחנות → ציוד; מכירה; רישיון אחרי תפיסות הניסיון; שמירה וטעינה; יציאה ב-E.
// TC3D_DIST=<בנייה> node tests/fishing/shore.mjs [--part=1|2|3]   (שלושה חלקים בלתי תלויים — אפשר להריץ במקביל)
import { launch, open } from './kit.mjs';
const part = (process.argv.find((a) => a.startsWith('--part=')) || '').slice(7), t0 = Date.now(), L = await launch();
let fail = 0;
const ok = (n, c, i = '') => { console.log(`${c ? '✓' : '✗'} ${n}${i ? ' — ' + i : ''}`); if (!c) fail++; };

async function part1() {
  const g = await open(L);
  await g.at(853, 1050); await g.step(1.2);
  g.time = 0;
  await g.down('KeyW'); await g.step(5); await g.up('KeyW'); await g.step(1.2);
  let s = await g.snap();
  ok('הולכים לקצה: ההנחיה "לדוג כאן"', s.place === 'לדוג כאן', JSON.stringify(s.place));
  await g.ready(); // הטעינה של הקובץ (בדיקה: מחכים לה)
  await g.press('KeyF'); await g.step(1); ok('F פותח את מסך הבחירה', await g.page.evaluate(() => { const e = document.querySelector('.fh-tackle'); return !!e && !e.classList.contains('fh-hide'); })); await g.menuOff(); s = await g.snap();
  ok('F מתחיל: חכה ולחם במתנה, והוראה על המסך', s.phase === 'aim' && s.state.rod === 'rod-l1' && s.state.bait === 'bait-bread' && /להחזיק — ולעזוב/.test(s.hud || ''), s.hud);
  await g.down('KeyF'); await g.step(0.8); s = await g.snap(); ok('מחזיקים: "עכשיו לעזוב"', /עכשיו לעזוב/.test(s.hud || '')); await g.up('KeyF');
  s = await g.until('wait', 5); ok('הקרס עף ונוחת במים', s.phase === 'wait' && s.state.dist > 2, `${s.state.dist.toFixed(1)} מ׳`);
  // P תמיד הטלפון; הדיג מחכה
  await g.press('KeyP'); await g.step(0.3); const ph = await g.page.evaluate(() => window.__TC3D.api('ui').isOpen()); const before = (await g.snap()).state.dist;
  await g.step(3); s = await g.snap(); ok('P פותח את הטלפון גם בזמן הדיג, והדיג מחכה', ph === 'phone' && s.phase === 'wait' && s.state.dist === before, String(ph));
  await g.press('KeyP'); await g.step(0.2);
  s = await g.until('bite', 20); ok('נשיכה, וההוראה ללחוץ', s.phase === 'bite' && /נשיכה/.test(s.hud || ''), s.hud);
  await g.press('KeyF'); s = await g.snap(); ok('F מכה — מאבק', s.phase === 'fight');
  await g.fight(); s = await g.until('show', 6); const T = g.time;
  ok('הדג הראשון ביד תוך 90 שניות', s.phase === 'show' && T < 90, `${T.toFixed(0)} שנ׳ · ${s.card}`);
  let f = await g.full(); ok('נכנס לצידנית וליומן', f.creel.length === 1 && f.log.total === 1 && f.log.water.shore === 1, JSON.stringify(f.creel[0]));
  await g.step(0.6); await g.press('KeyF'); s = await g.until('aim', 5); ok('F — לצידנית, וחזרה להטלה', s.phase === 'aim');
  ok('הלחם ירד באחד', (await g.full()).own['bait-bread'] === 9);
  // עוד דג, בלי שום סימולציה של "קל"
  let got = 1; for (let i = 0; i < 4 && got < 2; i++) { await g.cast(); s = await g.until('bite', 25); await g.press('KeyF'); await g.fight(); s = await g.until(['show', 'aim'], 6); if (s.phase === 'show') got++; await g.step(0.6); if (s.phase === 'show') await g.press('KeyF'); await g.until('aim', 5); }
  ok('תופסים עוד דג', got === 2);
  await g.press('KeyE'); await g.step(0.5); f = await g.full(); s = await g.snap();
  ok('E מסיים: השליטה חוזרת, המסך נקי', s.phase === 'idle' && !s.busy && f.control && !s.hud);
  const x0 = f.pos.x; await g.down('KeyS'); await g.step(1.2); await g.up('KeyS'); f = await g.full(); ok('ואפשר ללכת', Math.abs(f.pos.x - x0) > 0.8, (f.pos.x - x0).toFixed(1));
  // F לא נעזב מרגע שהתחילו: אחרי חצי שנייה המד עולה, ולא מחכים שיעזוב וילחץ שוב
  await g.at(853, 1050); await g.step(1.2); await g.down('KeyW'); await g.step(5); await g.up('KeyW'); await g.step(1.2); await g.press('KeyF'); await g.step(1); await g.down('KeyF'); await g.step(1.6);
  s = await g.snap(); ok('ממשיכים להחזיק את ה-F שהתחיל: ההטלה נטענת', s.phase === 'aim' && /עכשיו לעזוב/.test(s.hud || ''), `${s.phase} · ${s.hud}`); await g.up('KeyF'); s = await g.until('wait', 5); ok('ועוזבים — הקרס במים', s.phase === 'wait');
  ok('אין שגיאות', !g.errors.length, g.errors.slice(0, 3).join(' | '));
}
async function part2() {
  const g = await open(L); const ev = (fn, a) => g.page.evaluate(fn, a);
  await g.at(854, 1093.9, 0); await g.ready(); await g.step(0.5);
  // כל עמדה מסומנת: לא בתוך סירה ולא מולה, גם לא סירות ההשכרה
  const sp = await ev(() => { const T = window.__TC3D, R = T.api('traffic'), V = T.api('vehicles').list(); return T.api('fishing').spots().filter((s) => s.water !== 'sea').filter((s) => { for (let d = 1; d <= 9; d++) { const x = s.x + Math.sin(s.dir) * d, z = s.z - Math.cos(s.dir) * d; if (R.boatAt(x, z, 0.3) || V.some((v) => Math.hypot(v.x - x, v.z - z) < 3)) return true; } return false; }).map((s) => s.id); });
  ok('מול כל עמדה מסומנת המים פנויים', !sp.length, sp.join(' '));
  // לאורך כל המזחים: בשום מקום ההנחיה לא מציעה להטיל לתוך סירה קשורה, ויש מספיק מקומות פנויים
  const line = await ev(() => { const T = window.__TC3D, F = T.api('fishing'), R = T.api('traffic'); let free = 0, all = 0, bad = 0, boats = 0; for (const z of [1050, 1095, 1140, 1185]) for (let x = 842; x < 915; x += 1.5) for (const s of [-1.8, 1.8]) { all++; const p = F.freeAt(x, z + s, s < 0 ? 0 : Math.PI); if (R.boatAt(x, z + s * 4)) boats++; if (!p) continue; free++; for (let d = 2; d < 10; d++) if (R.boatAt(x + Math.sin(p.dir) * d, z + s - Math.cos(p.dir) * d)) { bad++; break; } } return { all, free, bad, boats }; });
  ok('צדי המזחים: מקומות פנויים, ואף אחד לא מול סירה', line.bad === 0 && line.free > 20 && line.boats > 20, JSON.stringify(line));
  // קנייה בשתי החנויות: האירועים שהחנויות שולחות
  await ev(() => { const T = window.__TC3D; T.emit('mall:bought', { shop: 'fishing', item: 'חכת מצוף · רמה 2', price: 450 }); T.emit('inside:bought', { shop: 'coastfishing', item: 'תולעת ים', price: 18 }); T.emit('inside:bought', { shop: 'coastfishing', item: 'תולעת ים', price: 18 }); T.emit('mall:bought', { shop: 'books', item: 'רומן מתח', price: 55 }); });
  let f = await g.full(); ok('קרס וחכה וחנות דיג החוף → הציוד', f.rod === 'rod-l2' && f.own['bait-sea-worm'] === 8 && Object.keys(f.own).length === 2, JSON.stringify(f.own));
  await g.press('KeyF'); await g.step(1); let s = await g.snap(); ok('החכה שקנינו היא החכה ביד', s.state.rod === 'rod-l2');
  await g.press('KeyC'); const b1 = (await g.snap()).state.bait; await g.press('KeyC'); const b2 = (await g.snap()).state.bait; ok('C מחליף פיתיון', b1 !== b2, `${b1} → ${b2}`);
  await g.press('KeyQ'); ok('Q מחליף חכה', (await g.snap()).state.rod === 'rod-l1'); await g.press('KeyQ');
  // דג שמשחררים (כאן המין נקבע; כל השאר אמיתי)
  await ev(() => { const E = window.__TC3D.api('fishing').engine(); window.__c = E.catchFish; E.catchFish = () => ({ id: 'FS-SE-14', name: 'דג נפוח', size: 1, sizeName: 'בינוני', len: 24, kg: 0.28, value: 26, keep: false }); });
  const m0 = (await g.full()).money; await g.cast(); await g.until('bite', 25); await g.press('KeyF'); await g.fight(); s = await g.until('show', 6);
  ok('דג נפוח: כרטיס "תפוס ושחרר"', s.phase === 'show' && /תפוס ושחרר/.test(s.card || ''), s.card); await g.step(0.6); await g.press('KeyF'); await g.until('aim', 6);
  f = await g.full(); ok('לא בצידנית, והמענק התקבל', f.creel.length === 0 && f.log.granted === 26 && f.money >= m0 + 26 && f.log.released === 1, `${m0} → ${f.money} (מענק ${f.log.granted}, והשאר פרסים על מין ראשון)`);
  // לא לוחצים בנשיכה — הדג עוזב, וממשיכים לחכות
  await g.cast(); await g.until('bite', 25); await g.step(9.5); s = await g.snap(); ok('לא לחצנו בזמן: הדג עזב, והקרס עדיין במים', ['wait', 'bite', 'aim'].includes(s.phase) && (await g.full()).log.lost >= 1, s.phase);
  await g.press('KeyE'); await g.step(0.3); await ev(() => { window.__TC3D.api('fishing').engine().catchFish = window.__c; });
  // מכירה, רישיון, שמירה
  const r = await ev(() => { const T = window.__TC3D, F = T.api('fishing'), E = F.engine(), q = (id) => ({ id, name: E.species(id).name, size: 1, len: E.species(id).base, kg: 1, value: E.valueOf(id, 1, E.species(id).base), keep: true }); for (const id of ['FS-SE-03', 'FS-SE-04', 'FS-SE-01', 'FS-SE-02']) F.land(q(id), { water: 'shore', spot: 'marina_1' }); const m = T.api('economy').money(), s = F.sell(0.95, 'test'); return { s: s.sum, n: s.count, d: T.api('economy').money() - m, left: F.creel().length, trial: F.trialLeft(), lic: F.licence('FISH-A'), deep: F.licence('FISH-OFF') }; });
  ok('מכירה ב-95%', r.n === 4 && r.s === Math.floor(58 * 0.95) + Math.floor(86 * 0.95) + Math.floor(22 * 0.95) + Math.floor(42 * 0.95) && r.d === r.s && r.left === 0, JSON.stringify(r));
  ok('אחרי 5 תפיסות ניסיון צריך רישיון', r.trial === 0 && r.lic === 'can' && r.deep === 'none');
  await g.step(1.2); await g.press('KeyF'); await g.step(0.6); s = await g.snap(); const m1 = (await g.full()).money; await g.press('Digit1'); await g.step(1.2);
  f = await g.full(); ok('F → הצעה לקנות רישיון; 1 — קונים וממשיכים לדוג', s.phase === 'idle' && f.money === m1 - 120 && (await g.snap()).phase === 'aim', `${m1} → ${f.money}`);
  await g.press('KeyE'); await g.step(0.3);
  const sv = await ev(() => { const T = window.__TC3D, F = T.api('fishing'); const a = JSON.stringify([F.log(), F.gear.list(), F.licence('FISH-A')]); T.save('fish'); F.gear.give('rod-l5'); F.grantLicence('FISH-OFF'); T.load('fish'); const b = JSON.stringify([F.log(), F.gear.list(), F.licence('FISH-A')]); return { same: a === b, off: F.licence('FISH-OFF') }; });
  ok('שמירה וטעינה מחזירות הכול', sv.same && sv.off === 'none', JSON.stringify(sv));
  // שמירות ישנות בלי דיג — tests/save/save.mjs, עם השמירות האמיתיות של הגרסאות הקודמות
  ok('אין שגיאות', !g.errors.length, g.errors.slice(0, 3).join(' | '));
}
// הבריכה, מזח הדיג בטיילת, ודיג מכל מקום על סיפון עץ
async function part3() {
  const g = await open(L); const ev = (fn, a) => g.page.evaluate(fn, a);
  const S = await ev(() => window.__TC3D.api('fishing').spots()); const n = (w) => S.filter((s) => s.water === w).length;
  ok('עמדות: 4 בבריכה, ומזח הדיג, המרינה, האי והחוף', n('pond') === 4 && n('shore') === 11, `${n('pond')} + ${n('shore')}`);
  const P = S.find((s) => s.id === 'pond_w'); await g.at(P.x - 2.5, P.z, Math.PI / 2); await g.ready(); await g.step(1.2);
  let s = await g.snap(); ok('בבריכה: "לדוג כאן"', s.place === 'לדוג כאן'); await g.press('KeyF'); await g.step(1); s = await g.cast(0.9); ok('הטלה בבריכה — עד הטווח של החכה באגם', s.phase === 'wait' && s.state.dist > 1.5 && s.state.dist < 6, `${s.state.dist.toFixed(1)} מ׳`);
  await g.until('bite', 20); await g.press('KeyF'); await g.fight(); s = await g.until('show', 6); let f = await g.full();
  const LK = f.log.species, id = Object.keys(LK)[0]; ok('תופסים דג של האגם', s.phase === 'show' && /^FS-LK/.test(id || '') && f.log.water.pond === 1, id); await g.step(0.6); await g.press('KeyF'); await g.until('aim', 5); await g.press('KeyE'); await g.step(0.4);
  // על מזח הדיג, בין העמדות: אין עמדה מסומנת, אבל דגים משם
  await g.at(860, 1590.9, Math.PI); await g.step(1.2); s = await g.snap(); const fr = await ev(() => { const p = window.__TC3D.api('player').position(); const q = window.__TC3D.api('fishing').freeAt(p.x, p.z, p.heading); return q && { ...q, y: p.y }; });
  ok('באמצע מזח העץ, בלי עמדה מסומנת: אפשר לדוג', s.place === 'לדוג כאן' && fr && fr.y > 1.9, JSON.stringify(fr)); await g.press('KeyF'); await g.step(1); s = await g.cast(0.8); ok('ומטילים משם', s.phase === 'wait' && s.state.spot === 'free', `${s.state.dist.toFixed(1)} מ׳`); await g.press('KeyE');
  // ביבשה, רחוק ממים — אין הצעה
  await g.at(1500, 1500); await g.step(1.5); ok('ברחוב: אין "לדוג כאן"', (await g.snap()).place !== 'לדוג כאן');
  // רחוק מכל עמדה — הדגמים משתחררים; חוזרים — נטענים שוב ודגים
  await g.at(3300, 3000); await g.step(3); const off = await ev(() => { const T = window.__TC3D; return { hud: !!T.api('fishing').hud(), scene: !!T.api('render').scene().getObjectByName('fishing-shore') }; });
  ok('רחוק: הכול משוחרר', !off.hud && !off.scene, JSON.stringify(off));
  await g.at(842, 1050); await g.ready(); await g.step(1.2); await g.press('KeyF'); await g.step(1); await g.cast(); await g.until('bite', 25); await g.press('KeyF'); await g.step(0.3, true); s = await g.snap();
  ok('חוזרים: נטען שוב ודגים', s.phase === 'fight' || s.phase === 'land', s.phase);
  ok('אין שגיאות', !g.errors.length, g.errors.slice(0, 3).join(' | '));
}
try { if (!part || part === '1') await part1(); if (!part || part === '2') await part2(); if (!part || part === '3') await part3(); } catch (e) { ok('הבדיקה רצה עד הסוף', false, e.message.slice(0, 300)); }
await L.close();
console.log(`${fail ? `נכשלו: ${fail}` : 'הכול עבר.'} (${((Date.now() - t0) / 1000).toFixed(0)} שנ׳)`);
process.exit(fail ? 1 : 0);
